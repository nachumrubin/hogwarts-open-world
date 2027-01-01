// What a spell does to people. Whoever is on their feet somewhere signs on here; a spell that
// finds them takes them over for a while, and then they hurry back to what they were doing.
import * as T from "three";
import { clock, scene, hit } from "./kit";
import { floorAt } from "./player/PlayerController";
import { speak, linesOf } from "./voices";
import { plume } from "./handheld";
import { loaded } from "./moves";

const { sin, cos, PI, min, max, exp, abs, hypot, atan2, random } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const folk = [], loose = [];
export const enlist = (person) => folk.push(person);
export const sounds = [];
const v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion(), tilt = new T.Quaternion(), e = new T.Euler(), world = new T.Matrix4(), size = new T.Vector3(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);
const LONG = { stun: 5.4, disarm: 2.9, lift: 5.2, wet: 2.8, hot: 2.6, changed: 9.3 };

// Whoever is nearest the line of sight. A thumb is not a fine tool, so it need only be near.
export function aimedAt(from, dir, far) {
  let best = null, least = 1e9;
  for (const one of folk) {
    if (clock.value - one.seen > 0.3) continue;
    const at = one.spot(v), low = one.hex?.kind === "stun" && !one.sits; at.y += low ? 0.25 : one.sits ? 0.95 : 1.1;
    w.copy(at).sub(from); const along = w.dot(dir); if (along < 0.7 || along > far) continue;
    w.addScaledVector(dir, -along);
    const wide = hypot(w.x, w.z), score = along + wide * 6;
    if (wide < 0.36 + along * 0.03 && abs(w.y) < (low ? 0.5 : 0.85) + along * 0.02 && score < least) { least = score; best = { one, along, at: at.clone() }; }
  }
  return best;
}
const KINDS = { Stupefy: "stun", Expelliarmus: "disarm", "Wingardium Leviosa": "lift", Aguamenti: "wet", Incendio: "hot", Transfiguration: "changed" };
const LINES = {
  stun: (n) => `${n} is out cold. It will pass in a moment`, disarm: (n) => `${n} is disarmed!`, lift: (n) => `${n} is off the ground, and not pleased`,
  wet: (n) => `${n} is soaked to the skin`, hot: (n) => `${n} is hopping about with a smoking hem`,
};
// Returns what to tell the player. `become` turns them into something for a while.
export function strike(one, name, from, dust, become) {
  if (one.strike) return one.strike(name);
  const kind = KINDS[name]; if (!kind) return null;
  if (one.ghost) return `Straight through ${one.title ?? "the ghost"}, who pretends not to notice`;
  const t = clock.value, at = one.spot(new T.Vector3()), old = one.hex, yaw = old?.yaw ?? atan2(one.actor.matrixWorld.elements[8], one.actor.matrixWorld.elements[10]);
  if (old?.kind === "changed" && !old.back) return null;
  if (old?.prize && kind === "disarm" && !old.back) return `${one.title ?? "They"} has nothing left to take`;
  const to = atan2(from.x - at.x, from.z - at.z), h = one.hex = { kind, born: t, last: t, at, yaw, to: one.sits ? yaw : to, sits: one.sits, long: LONG[kind], said: false, back: false, prize: old?.prize };
  if (kind === "stun") {
    // Backwards, unless there is a wall there.
    const fx = sin(to), fz = cos(to), room = (s) => { for (const d of [0.6, 1.1, 1.7]) if (hit(at.x + fx * d * s, at.y + 0.6, at.z + fz * d * s, 0.12)) return false; return true; };
    h.way = room(-1) || !room(1) ? -1 : 1;
    const head = floorAt(at.x + fx * 1.5 * h.way, at.z + fz * 1.5 * h.way, at.y + 1.9) - at.y; h.slope = max(-0.5, min(0.5, Math.atan2(abs(head) > 1.2 ? 0 : head, 1.5)));
    sounds.push({ kind: "thud", x: at.x, y: at.y, z: at.z, after: t + 0.42 });
  }
  if (kind === "disarm") take(one, h, from);
  if (kind === "changed") become(at, yaw, 9);
  if (kind === "lift") sounds.push({ kind: "swish", x: at.x, y: at.y + 1, z: at.z, after: t });
  h.dust = dust;
  return LINES[kind]?.(one.title ?? "Your target") ?? "";
}
const stick = new T.CylinderGeometry(0.0045, 0.009, 0.33, 7), wood = new T.MeshStandardMaterial({ color: 0x4a2d18, roughness: 0.6 });
// Whatever is in their hands goes spinning through the air. Everybody has at least a wand.
function take(one, h, from) {
  const from_ = one.held(), mesh = from_ ? new T.Mesh(from_.geometry, from_.material) : new T.Mesh(stick, wood), at = one.palm(new T.Vector3());
  mesh.position.copy(at); mesh.castShadow = true; mesh.layers.enable(1); mesh.name = "Disarmed"; if (from_?.geometry === plume()) mesh.scale.setScalar(0.72); if (!from_) mesh.scale.setScalar(1.25);
  scene.add(mesh);
  // Up and over towards whoever cast it, but a little to one side.
  const dx = from.x - at.x, dz = from.z - at.z, l = hypot(dx, dz) || 1, go = min(2.6, l * 0.5), s = random() < 0.5 ? 0.8 : -0.8, T0 = 1.15;
  const o = { mesh, one, state: "fly", v: new T.Vector3((dx / l * go + dz / l * s) / T0, 4.6, (dz / l * go - dx / l * s) / T0), spin: 9 + random() * 5, t: 0 };
  loose.push(o); h.prize = o;
}
// Moves what is flying about. Called once a frame.
export function drift(dt) {
  const t = clock.value;
  for (let i = loose.length; i--;) {
    const o = loose[i], m = o.mesh.position; o.t += dt;
    if (o.state === "fly") {
      o.v.y -= 9.8 * dt; const x = m.x + o.v.x * dt, z = m.z + o.v.z * dt; if (hit(x, m.y, z, 0.08)) { o.v.x *= -0.2; o.v.z *= -0.2; } else { m.x = x; m.z = z; } m.y += o.v.y * dt;
      o.mesh.rotation.x += o.spin * dt; o.mesh.rotation.z += o.spin * 0.4 * dt;
      const low = floorAt(m.x, m.z, m.y + 1.7) + 0.03;
      if (m.y < low) { m.y = low; if (o.v.y > -1.6) { o.state = "lie"; o.mesh.rotation.set(PI / 2, 0, o.mesh.rotation.z); } else { o.v.y *= -0.3; o.v.x *= 0.45; o.v.z *= 0.45; o.spin *= 0.4; } }
    } else if (o.state === "home" || o.t > 40) {
      // They call it back.
      o.one.palm(v); const d = v.distanceTo(m); m.lerp(v, 1 - exp(-dt * 9)); o.mesh.rotation.x += dt * 12;
      if (d < 0.25 || o.t > 40 || (o.home += dt) > 1.2) { scene.remove(o.mesh); loose.splice(i, 1); o.gone = true; }
    }
  }
}
// One frame of being under a spell. Moves `one.body` within the actor, whom somebody else is
// moving about meanwhile, and returns the clip to play.
export function under(one, dt, t) {
  const h = one.hex, c = t - h.born, a = one.actor.matrixWorld;
  dt = min(0.1, t - h.last); h.last = t;
  one.actor.updateWorldMatrix(true, false);
  v.setFromMatrixPosition(a); const away = hypot(v.x - h.at.x, v.z - h.at.z), home = atan2(a.elements[8], a.elements[10]);
  const done = () => { if (h.prize && !h.prize.gone) h.prize.state = "home", h.prize.home = 0; one.hex = null; one.body.position.set(0, 0, 0); one.body.quaternion.identity(); one.body.visible = true; return null; };
  if (away > 30 || abs(v.y - h.at.y) > 5 || dt < 0 || c > h.long + 25) return done();
  let clip = h.sits ? "Sit" : "Idle", moving = false, pace = 1, lean = 0, roll = 0, up = 0, back = 0, talk = false;
  const turn = (to, rate) => { const d = to - h.yaw; h.yaw += atan2(sin(d), cos(d)) * (1 - exp(-dt * rate)); };
  if (h.back) {
    // Off to where they should have been by now, at a run if need be.
    if (away < 0.14 && abs(atan2(sin(home - h.yaw), cos(home - h.yaw))) < 0.25) return done();
    if (away < 0.14 || h.sits) { h.at.lerp(v, 1 - exp(-dt * 8)); turn(home, 9); }
    else { const s = min(away, dt * (away > 2.2 ? 4.4 : 2.2)); h.at.x += ((v.x - h.at.x) / away) * s; h.at.z += ((v.z - h.at.z) / away) * s; h.at.y += (floorAt(h.at.x, h.at.z, h.at.y + 1.72) - h.at.y) * (1 - exp(-dt * 12)); turn(atan2(v.x - h.at.x, v.z - h.at.z), 8); moving = true; pace = away > 2.2 ? 4.4 : 2.2; clip = pace > 3 ? "Run" : "Walk"; }
  } else {
    if (c > h.long) h.back = true;
    const speakUp = (when) => { if (!h.said && c > when) { h.said = true; const who = one.voice; if (linesOf(who, "hexed")) speak(who, "hexed", { x: h.at.x, y: h.at.y + 1.5, z: h.at.z }, 1.15); } return c > when && c < when + 2; };
    if (h.kind === "stun") {
      const k = smooth(0.06, 0.5, c) ** 1.4 * (1 - smooth(3.3, 4.3, c)); turn(h.to, 16);
      if (h.sits) one.slump = k;
      // Off their feet and on to their back, and up again a little later. Towards a wall they go down stiff as a board.
      else if (h.way < 0 && loaded()) { clip = c < 3.1 ? "Blown" : c < 4.75 ? "Rise" : "Idle"; const flat = smooth(0.1, 0.45, c) * (1 - smooth(3.5, 4.3, c)); lean = h.slope * flat; up = 0.03 * flat; }
      else { lean = h.way * (PI / 2) * k - h.slope * h.way * k; up = 0.13 * k + 0.12 * sin(k * PI); back = 0.35 * k * h.way; }
      talk = speakUp(4.8); if (talk) clip = h.sits ? "Sit talk" : "Talk";
    } else if (h.kind === "disarm") {
      const k = smooth(0, 0.18, c) * (1 - smooth(0.5, 1.1, c)); turn(h.to, 9); if (!h.sits) { back = -0.4 * smooth(0, 0.25, c); lean = -0.24 * k; } one.startle = k;
      talk = speakUp(0.9); if (talk) clip = h.sits ? "Sit talk" : "Talk";
      if (back) h.slid = back;
    } else if (h.kind === "lift") {
      const k = smooth(0, 1.1, c) * (1 - smooth(4.2, 5.1, c)); up = (1.45 + 0.14 * sin(t * 2.3)) * k; h.yaw += dt * 0.9 * k; lean = 0.32 * sin(t * 1.3) * k; roll = 0.36 * sin(t * 0.9 + 1) * k;
      if (k > 0.25 && !h.sits) { clip = "Run"; moving = true; pace = 1.9; } speakUp(1);
      if (random() < dt * 24) { const b = random() * 6.28; h.dust?.add(w.set(h.at.x + cos(b) * 0.45, h.at.y + up + random() * 1.5, h.at.z + sin(b) * 0.45), size.set(0, -0.5, 0), { hue: 0xffe08a, life: 0.8, s: 0.09 }); }
    } else if (h.kind === "wet") {
      const k = smooth(0, 0.15, c) * (1 - smooth(0.4, 0.9, c)), shiver = smooth(1.5, 1.8, c) * (1 - smooth(2.3, 2.7, c)); turn(h.to, 7); lean = -0.16 * k; roll = 0.07 * sin(t * 34) * shiver; one.startle = k;
      if (speakUp(0.8)) clip = h.sits ? "Sit talk" : "Talk";
      for (let i = 0; i < 2 + shiver * 5; i++) { const b = random() * 6.28, r = 0.28; h.dust?.add(w.set(h.at.x + cos(b) * r, h.at.y + 0.3 + random() * 1.3, h.at.z + sin(b) * r), size.set(cos(b) * shiver * 2.4, shiver * 1.2, sin(b) * shiver * 2.4), { hue: 0x6aa8d6, life: 0.7, s: 0.05, fall: 9.8, drag: 0.2, floor: h.at.y + 0.03 }); }
    } else if (h.kind === "hot") {
      const k = 1 - smooth(2.1, 2.5, c); h.yaw += dt * 5 * k; if (!h.sits) { up = 0.13 * abs(sin(t * 9)) * k; clip = "Run"; moving = true; pace = 3.2; } speakUp(0.5);
      if (random() < dt * 40 * k) { const b = random() * 6.28; h.dust?.add(w.set(h.at.x + cos(b) * 0.24, h.at.y + 0.15 + random() * 0.4, h.at.z + sin(b) * 0.24), size.set(0, 0.9, 0), { hue: random() < 0.5 ? 0xff7a28 : 0x9a8a80, life: 0.7, s: 0.12, grow: 1.5 }); }
    } else if (h.kind === "changed") { one.body.visible = c < 0.12 || c > 9.05; if (c > 9.05) speakUp(9.06); }
    if (h.back) { one.body.visible = true; if (h.slid) { h.at.x += sin(h.yaw) * h.slid; h.at.z += cos(h.yaw) * h.slid; h.slid = back = 0; } if (h.prize && !h.prize.gone) { h.prize.state = "home"; h.prize.home = 0; } h.prize = null; }
  }
  // Where he should be in the world, seen from where the actor is.
  size.setFromMatrixScale(a);
  q.setFromAxisAngle(Y, h.yaw).multiply(tilt.setFromEuler(e.set(lean, 0, roll)));
  w.set(h.at.x + sin(h.yaw) * back, h.at.y + up, h.at.z + cos(h.yaw) * back);
  world.compose(w, q, size).premultiply(inverse.copy(a).invert());
  world.decompose(one.body.position, one.body.quaternion, one.body.scale);
  one.body.updateWorldMatrix(false, true);
  return { clip, moving, pace };
}
const inverse = new T.Matrix4();
