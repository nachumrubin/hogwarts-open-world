// The hippogriff. Nothing about him is a recording: he puts each foot down where the
// ground is, bends every joint to suit, looks at what interests him, folds his wings
// when he has finished with them, and flies by beating the air.
import * as T from "three";
import { clock } from "../kit";
import { height } from "../land";
import { hit } from "../kit";
import { nearTree } from "./WorldPopulator";

const { sin, cos, PI, min, max, abs, hypot, atan2, exp, sqrt, random } = Math, TAU = PI * 2;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - exp(-rate * dt));
const wrap = (a) => atan2(sin(a), cos(a));

// How his wings lie in the model, which was sculpted with one swept farther back than the other.
const WINGS = [
  { span: V(-0.575, 0.704, -0.417), chord: V(-0.389, -0.683, -0.618), long: 1.71 },
  { span: V(0.69, 0.705, 0.167), chord: V(0.721, -0.648, -0.246), long: 1.84 },
];
// Extra joints for the neck, the wing tips and the toes. Each takes over part of an old bone's skin.
function graft(a) {
  const mesh = a.mesh, bones = mesh.skeleton.bones, by = Object.fromEntries(bones.map((b) => [b.name, b])), at = {};
  const rest = (b) => { const v = V(); for (let o = b; o.isBone; o = o.parent) v.add(o.position); return v; };
  for (const b of bones) at[b.name] = rest(b);
  const plan = [];
  const add = (name, from, place, share) => plan.push({ name, from, place, share });
  add("Nape", "Neck", at.Neck.clone().lerp(at.Head, 0.52), (x, y) => ramp(at.Neck.y + 0.12, at.Neck.y + 0.56, y));
  for (const i of [0, 1]) { const w = WINGS[i], r = at["Wing" + i]; add("Tip" + i, "Wrist" + i, r.clone().addScaledVector(w.span, w.long * 0.74), (x, y, z) => ramp(w.long * 0.6, w.long * 0.9, (x - r.x) * w.span.x + (y - r.y) * w.span.y + (z - r.z) * w.span.z)); }
  for (const i of [0, 1, 2, 3]) {
    const f = at["Hoof" + i];
    if (i < 2) add("Toes" + i, "Hoof" + i, V(f.x, 0.075, f.z + 0.13), (x, y, z) => ramp(0.07, 0.19, z - f.z) * ramp(0.24, 0.14, y));
    else add("Toes" + i, "Hoof" + i, V(f.x, 0.13, f.z + 0.07), (x, y) => ramp(0.2, 0.09, y));
  }
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i])), all = [...bones], inverse = [...mesh.skeleton.boneInverses];
  for (const q of plan) {
    const b = new T.Bone(), up = by[q.from];
    b.name = q.name; b.position.copy(q.place).sub(at[q.from]);
    if (q.name === "Nape") { const h = by.Head; h.position.copy(at.Head).sub(q.place); up.remove(h); b.add(h); }
    up.add(b); by[q.name] = b; at[q.name] = q.place; index[q.name] = all.length; all.push(b);
    // The model's own bind matrix carries over; only the pivot differs.
    inverse.push(inverse[index[q.from]].clone().premultiply(new T.Matrix4().makeTranslation(-b.position.x, -b.position.y, -b.position.z)));
  }
  mesh.bind(new T.Skeleton(all, inverse), mesh.bindMatrix);
  const share = (g) => {
    if (g.userData.grafted) return;
    g.userData.grafted = true;
    const p = g.attributes.position, j = g.attributes.skinIndex, w = g.attributes.skinWeight;
    for (let i = 0; i < p.count; i++) for (const q of plan) for (let k = 0; k < 4; k++) {
      if (j.getComponent(i, k) !== index[q.from]) continue;
      const have = w.getComponent(i, k), part = have * q.share(p.getX(i), p.getY(i), p.getZ(i));
      if (part < 0.004) continue;
      let spare = -1;
      for (let n = 0; n < 4; n++) if (n !== k && (spare < 0 || w.getComponent(i, n) < w.getComponent(i, spare))) spare = n;
      if (part > have * 0.98) { j.setComponent(i, k, index[q.name]); continue; }
      if (w.getComponent(i, spare) > 0.03) { if (part > have / 2) j.setComponent(i, k, index[q.name]); continue; }
      j.setComponent(i, spare, index[q.name]); w.setComponent(i, spare, part); w.setComponent(i, k, have - part);
    }
    j.needsUpdate = w.needsUpdate = true;
  };
  return { by, at, share };
}

export function buckbeak(actor, field) {
  const home = V(field.position.x, 0, field.position.z);
  const me = { x: home.x, z: home.z, y: height(home.x, home.z), yaw: 0.2, speed: 0, want: 0, turn: 0, pitch: 0, roll: 0, climb: 0, air: 0, fold: 1, mode: "stand", since: 0, until: 5, goal: null, bow: 0, preen: 0, peck: 0, shake: 0, stamp: 0, beat: 0, flap: 0, spread: 0, tail: 0, tailV: 0, trust: false, leg: 0, flare: 0, slope: 0 };
  const look = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, next: 0 };
  let rig = null, bones, at, feet, calls = [];
  const ground = (x, z) => height(x, z);
  const clear = (x, z) => hypot(x - home.x, z - home.z) < 13 && abs(ground(x, z) - ground(me.x, me.z)) < 2.6 && !hit(x, ground(x, z) + 1, z, 1.2) && !nearTree(x, z, (t, d) => d < (t.r + 1.3) ** 2);
  // Once he has bowed back he will take a rider, and he remembers it for a while.
  let friend = -1, rider = false, gone = 0;
  const seat = { at: V(), turn: Q() }, SADDLE = V(0.03, 1.75, -0.2);
  const set = (mode, until = 4) => { me.mode = mode; me.since = 0; me.until = until; };

  function ready() {
    if (rig || !actor.rig || !actor.mesh) return !!rig;
    actor.mixer.stopAllAction(); actor.own = true;
    rig = graft(actor); bones = rig.by; at = rig.at;
    for (const n of ["Wing0", "Wing1"]) bones[n].matrixAutoUpdate = false;
    feet = [0, 1, 2, 3].map((i) => {
      const hip = at["Leg" + i], sole = at["Hoof" + i];
      return { i, hind: i > 1, s: i % 2 ? 1 : -1, hip, home: V(sole.x, 0, sole.z), lift: sole.y, now: V(), from: V(), to: V(), t: -1, roll: 0, curl: 0,
        u: at["Knee" + i].clone().sub(hip), w: sole.clone().sub(at["Knee" + i]) };
    });
    // Wings: rest frames, turned later onto whatever frame is wanted.
    WINGS.forEach((w) => { const m = new T.Matrix4(), d = V().crossVectors(w.span, w.chord).normalize(); w.chord.crossVectors(d, w.span).normalize(); w.rest = m.makeBasis(w.span, w.chord, d).clone().invert(); w.dorsal = d; });
    for (const f of feet) plant(f, 0);
    return true;
  }
  // Where a foot belongs under the body, in the world.
  const spot = V();
  function under(f, ahead = 0, out = spot) {
    const c = cos(me.yaw), s = sin(me.yaw), x = f.home.x, z = f.home.z + ahead;
    out.set(me.x + x * c + z * s, 0, me.z - x * s + z * c); out.y = ground(out.x, out.z);
    return out;
  }
  const plant = (f, ahead) => { under(f, ahead, f.now); f.from.copy(f.now); f.to.copy(f.now); f.t = -1; };

  // ---- what he does
  function decide(dt, p, d) {
    me.since += dt;
    const done = me.since > me.until, player = atan2(p.x - me.x, p.z - me.z), near = d < 11 && p.y - me.y < 5;
    me.want = 0;
    const bowTo = me.mode === "bow" ? ramp(0.2, 1.1, me.since) * ramp(me.until, me.until - 0.9, me.since) : 0;
    me.bow = ease(me.bow, bowTo, 9, dt);
    me.preen = ease(me.preen, me.mode === "preen" ? 1 : 0, 3, dt);
    me.peck = ease(me.peck, me.mode === "peck" ? 1 : 0, 3.4, dt);
    me.spread = ease(me.spread, me.mode === "stretch" ? ramp(0, 0.8, me.since) * ramp(me.until, me.until - 1, me.since) : 0, 6, dt);
    me.stamp = me.mode === "stamp" ? me.since : -1;
    me.shake = me.mode === "shake" ? sin(clamp(me.since / 1.1, 0, 1) * PI) : 0;
    if (me.mode === "walk" || me.mode === "run") {
      const g = me.goal, dx = g.x - me.x, dz = g.z - me.z, far = hypot(dx, dz), aim = wrap(atan2(dx, dz) - me.yaw);
      me.turn = clamp(aim * 2.2, -1.3, 1.3);
      me.want = (me.mode === "run" ? 6.6 : 1.25) * (abs(aim) > 1 ? 0.35 : 1);
      if (me.mode === "walk" && (hypot(me.x + sin(me.yaw) * 2 - p.x, me.z + cos(me.yaw) * 2 - p.z) < 1.7)) { me.want = 0; if (me.since > 3) set("stand", 4); }
      if (me.mode === "walk" && (far < 0.7 || done)) set("stand", 2 + random() * 4);
      if (me.mode === "run" && me.speed > 5.2 && me.since > 1) leap();
      if (me.mode === "run" && me.since > 5) leap();
    } else if (me.mode === "bow") {
      me.turn = clamp(wrap(player - me.yaw) * 2, -1.2, 1.2) * (me.since < 1 ? 1 : 0.2);
      if (done) { set("stand", 16); me.trust = true; friend = clock.value + 90; }
    } else if (done) {
      // Set down far from his paddock, he goes home by himself.
      if (hypot(me.x - home.x, me.z - home.z) > 16) me.trust = true;
      if (me.trust) { me.trust = false; const a = runway(); if (a !== null) { me.goal = { x: me.x + sin(a) * 40, z: me.z + cos(a) * 40 }; set("run", 9); return; } }
      const r = random();
      if (near) { me.turn = clamp(wrap(player - me.yaw) * 1.6, -0.9, 0.9); if (r < 0.3) set("stamp", 2.4); else if (r < 0.5) set("shake", 1.2); else if (r < 0.62) set("stretch", 3.4); else set("stand", 3 + random() * 3); }
      else if (r < 0.42) { for (let i = 0; i < 12; i++) { const a = random() * TAU, q = 3 + random() * 6, x = me.x + sin(a) * q, z = me.z + cos(a) * q; if (clear(x, z)) { me.goal = { x, z }; set("walk", 11); break; } } }
      else if (r < 0.58) set("peck", 4.5 + random() * 3); else if (r < 0.7) set("preen", 4.5); else if (r < 0.8) set("stretch", 3.6); else if (r < 0.88) set("shake", 1.2);
      else if (r < 0.95 && me.leg++ > 0) { me.trust = true; set("stretch", 3); } else set("stand", 3 + random() * 4);
    } else if (near && me.mode === "stand") me.turn = clamp(wrap(player - me.yaw) * 1.2, -0.6, 0.6) * (abs(wrap(player - me.yaw)) > 0.5 ? 1 : 0);
    else me.turn = 0;
  }
  // The clearest way to run and take off.
  function runway() {
    let best = null, most = -1e9;
    for (let i = 0; i < 16; i++) {
      const a = me.yaw + (i / 16) * TAU; let ok = 0;
      for (let d = 1; d < 30; d += 1.5) { const x = me.x + sin(a) * d, z = me.z + cos(a) * d, up = ground(x, z) - me.y; if (up > d * 0.16 + 0.6 || hit(x, ground(x, z) + 1 + d * 0.15, z, 1) || nearTree(x, z, (t, q) => q < (t.r + 1.6) ** 2 && d < 24)) break; ok = d; }
      const score = ok - abs(wrap(a - me.yaw)) * 2;
      if (score > most) { most = score; best = a; }
    }
    return best;
  }
  function leap() {
    set("fly", 90); me.air = 1; me.climb = 3.4; me.flown = 0; me.flap = 1;
    calls.push({ x: me.x, y: me.y + 2, z: me.z, kind: "wings" });
    // A wide round over the forest edge and the hills, never twice the same.
    const side = random() < 0.5 ? 1 : -1, a = me.yaw, away = hypot(me.x - home.x, me.z - home.z) > 60;
    me.limit = away ? 1e9 : 80;
    me.way = away ? [V(me.x + (home.x - me.x) * 0.5, 34, me.z + (home.z - me.z) * 0.5)] : [[0.5, 46, 13], [1.4, 74, 24], [2.5, 84, 32], [3.7, 80, 27], [4.8, 62, 17]].map(([w, r, h]) => { const q = a + side * w, k = r * (0.85 + random() * 0.35); return V(home.x + sin(q) * k, h * (0.8 + random() * 0.5), home.z + cos(q) * k); });
    // Then a straight way in, low over the grass, to the place he left.
    const last = me.way.at(-1), b = atan2(last.x - home.x, last.z - home.z);
    me.way.push(V(home.x + sin(b) * 34, 9, home.z + cos(b) * 34));
  }
  function fly(dt) {
    me.since += dt;
    const landing = !me.way.length, g = landing ? home : me.way[0], dx = g.x - me.x, dz = g.z - me.z, far = hypot(dx, dz), floor = ground(me.x, me.z), over = me.y - floor;
    if (!landing && far < (me.way.length === 1 ? 9 : 14)) me.way.shift();
    // Look ahead for rising ground and trees.
    let top = -1e9;
    for (const d of [6, 16, 28]) { const x = me.x + sin(me.yaw) * d, z = me.z + cos(me.yaw) * d; let h = ground(x, z) + (landing ? 0 : 6); if (!landing) nearTree(x, z, (t, q) => { if (q < 60) h = max(h, t.y + min(t.h, 40) + 2); return false; }); top = max(top, h); }
    const steer = clamp(wrap(atan2(dx, dz) - me.yaw) * (landing ? 2.2 : 0.9), landing ? -1.6 : -0.75, landing ? 1.6 : 0.75) * ramp(0, 1.6, me.since);
    me.turn = ease(me.turn, steer, 2.2, dt);
    const alt = landing ? home.y + clamp(far - 4, 0, 99) * 0.27 + 0.02 : max(home.y + g.y, top);
    const wish = clamp((alt - me.y) * (landing ? 1.6 : 0.6), landing ? -4.4 : -3.6, 4.2), flare = landing ? ramp(15, 3, far) : 0;
    me.climb = ease(me.climb, me.since < 1 ? 3.6 : wish, 1.8, dt);
    const pace = landing ? mix(10.5, 3.2, flare) : 12.5 - me.climb * 0.5;
    me.speed = ease(me.speed, pace, 1.5, dt);
    me.flare = ease(me.flare ?? 0, flare, 4, dt);
    // He works on the climb and rides the air on the way down.
    me.flap = ease(me.flap, clamp(0.32 + me.climb * 0.24 + flare * 0.75 + (sin(clock.value * 0.7) > 0.55 ? 0.35 : 0) + (me.since < 3 ? 0.6 : 0), 0, 1), 2.4, dt);
    if (landing && over < 0.12 && far < 14 || me.since > (me.limit ?? 80)) {
      me.y = floor; me.air = 0; set("run-out", 3); me.climb = 0; me.flare = 0;
      for (const f of feet) plant(f, 0.2);
      calls.push({ x: me.x, y: me.y, z: me.z, kind: "tread" });
    }
  }

  function step(dt, p) {
    const d = hypot(p.x - me.x, p.y - 1.72 - me.y, p.z - me.z);
    if (rider) return ridden(dt, p);
    if (me.mode === "fly") fly(dt);
    else if (me.mode === "run-out") { me.since += dt; me.want = 0; me.turn = 0; if (me.since > 2) set("shake", 1.2); }
    else decide(dt, p, d);
    const flying = me.mode === "fly";
    if (!flying) me.speed = ease(me.speed, me.want, me.want > me.speed ? 1.9 : 2.4, dt);
    if (!flying && me.want === 0 && me.speed < 0.05) me.speed = 0;
    me.yaw += me.turn * dt;
    me.x += sin(me.yaw) * me.speed * dt; me.z += cos(me.yaw) * me.speed * dt;
    if (flying) me.y += me.climb * dt;
    else {
      const c = cos(me.yaw), s = sin(me.yaw), a = ground(me.x + s * 0.5, me.z + c * 0.5), b = ground(me.x - s * 0.75, me.z - c * 0.75);
      me.y = ease(me.y, (a + b) / 2, 14, dt); me.slope = ease(me.slope ?? 0, clamp(atan2(b - a, 1.25), -0.45, 0.45), 6, dt);
    }
    settle(dt, p, d, flying);
  }
  // With somebody on his back he goes where they are taken by the controls, and makes it look
  // like his own idea.
  function ridden(dt, p) {
    const flying = p.fly;
    if (flying && me.mode !== "fly") { set("fly", 1e9); me.flap = 1; calls.push({ x: me.x, y: me.y + 2, z: me.z, kind: "wings" }); }
    else if (!flying && me.mode !== "ridden") {
      if (me.mode === "fly") { for (const f of feet) plant(f, 0.2); calls.push({ x: me.x, y: me.y, z: me.z, kind: "tread" }); }
      set("ridden", 1e9);
    }
    me.since += dt; me.want = 0; me.stamp = -1; me.shake = 0;
    for (const k of ["bow", "preen", "peck", "spread"]) me[k] = ease(me[k], 0, 6, dt);
    const heading = PI - p.yaw, aim = wrap(heading - me.yaw), was = me.y;
    if (p.climb) me.turn = ease(me.turn, 0, 6, dt), me.speed = ease(me.speed, 0, 6, dt);
    else {
      const go = hypot(p.x - me.x, p.z - me.z) / dt;
      // Standing, he only comes round once the rider has looked well to one side.
      const turning = flying || go > 0.3 || abs(aim) > (abs(me.turn) > 0.15 ? 0.08 : 0.6);
      me.turn = ease(me.turn, turning ? clamp(aim * (flying ? 7 : 4), flying ? -2.6 : -2.1, flying ? 2.6 : 2.1) : 0, 9, dt);
      me.speed = ease(me.speed, min(go, 45), 10, dt); if (me.speed < 0.05) me.speed = 0;
      me.x = p.x; me.z = p.z;
    }
    me.yaw += me.turn * dt;
    if (flying) me.y = p.y - 1.72;
    else {
      const c = cos(me.yaw), s = sin(me.yaw), a = ground(me.x + s * 0.5, me.z + c * 0.5), b = ground(me.x - s * 0.75, me.z - c * 0.75);
      const low = p.climb ? (a + b) / 2 : max((a + b) / 2, p.y - 1.72 - 0.3);
      me.y = ease(me.y, low, 14, dt); me.slope = ease(me.slope ?? 0, clamp(atan2(b - a, 1.25), -0.45, 0.45), 6, dt);
    }
    me.climb = flying ? ease(me.climb, clamp((me.y - was) / dt, -14, 14), 5, dt) : 0;
    const near = me.y - ground(me.x, me.z);
    me.flare = ease(me.flare ?? 0, flying && p.landing && near < 6 ? ramp(6, 1.5, near) * ramp(9, 4, me.speed) : 0, 4, dt);
    // Slow or climbing he beats the air. Fast and level, or on the way down, he glides between a few strokes.
    if (flying) me.flap = ease(me.flap, clamp(0.3 + me.climb * 0.1 + ramp(9, 2, me.speed) * 0.45 + ramp(20, 32, me.speed) * 0.5 + me.flare * 0.5 + (sin(clock.value * 0.8) > 0.4 ? 0.3 : 0) + (me.since < 2 ? 0.7 : 0), 0, 1), 3, dt);
    settle(dt, p, 0, flying);
  }
  function settle(dt, p, d, flying) {
    me.air = ease(me.air, flying ? 1 : 0, flying ? 7 : 6, dt);
    me.fold = ease(me.fold, flying || me.mode === "run" ? 0 : me.mode === "run-out" && me.since < 0.7 ? 0.15 : 1 - me.spread, flying ? 6 : 2.6, dt);
    me.roll = ease(me.roll, flying ? clamp(-me.turn * 0.75, -0.6, 0.6) : 0, 3, dt);
    me.pitch = ease(me.pitch, flying ? clamp(-me.climb * (rider ? 0.035 : 0.075), -0.4, 0.3) - 0.75 * me.flare * ramp(8, 1, me.y - ground(me.x, me.z)) : me.slope, 4, dt);
    me.beat = (me.beat + dt * (0.95 + 0.55 * me.flap)) % 1;
    if (me.beat < (me.beatWas ?? 0) && flying && me.flap > 0.35) calls.push({ x: me.x, y: me.y + 2, z: me.z, kind: "swish" });
    me.beatWas = me.beat;
    // The tail lags behind every turn, and flicks at flies.
    me.tailV += (-me.tail * 26 - me.tailV * 4 - me.turn * 9 + (random() < dt * 0.25 ? 26 * (random() - 0.5) * (random() < 0.5 ? 2 : 1) : 0)) * dt + 0; me.tail += me.tailV * dt;
    gaze(dt, p, d);
  }
  function gaze(dt, p, d) {
    const t = clock.value;
    look.next -= dt;
    if (me.mode === "fly") { look.toYaw = clamp(me.turn * 0.9, -0.7, 0.7); look.toPitch = 0.12 - me.pitch * 0.7; }
    else if (rider) { if (look.next < 0 || abs(me.turn) > 0.4) { look.toYaw = clamp(me.turn * 0.6 + (random() - 0.5) * 0.7, -0.8, 0.8); look.toPitch = (random() - 0.5) * 0.25; look.next = 0.8 + random() * 2; } }
    else if (d < 14 && me.mode !== "walk" || me.mode === "bow") { if (look.next < 0) { look.toYaw = clamp(wrap(atan2(p.x - me.x, p.z - me.z) - me.yaw) + (random() - 0.5) * 0.35, -1.5, 1.5); look.toPitch = clamp(atan2(me.y + 2.5 - p.y, max(1, d)) + (random() - 0.5) * 0.1, -0.3, 0.6); look.next = 0.5 + random() * 1.4; } }
    else if (look.next < 0) { look.toYaw = (random() - 0.5) * 2.2; look.toPitch = (random() - 0.5) * 0.5; look.next = 0.7 + random() * 2.6; }
    // Birds move their heads in quick, separate looks.
    look.yaw = ease(look.yaw, look.toYaw, me.mode === "fly" ? 3 : 11, dt); look.pitch = ease(look.pitch, look.toPitch, me.mode === "fly" ? 3 : 11, dt);
  }

  // ---- how his body does it
  const PHASE = [0.25, 0.75, 0, 0.5], TROT = [0, 0.5, 0.5, 0];
  let clockwork = 0;
  function walk(dt) {
    const v = me.speed, fast = ramp(2.2, 4.4, v), spin = abs(me.turn) * 0.9, going = v > 0.15 || spin > 0.25;
    const period = mix(mix(1.5, 1.0, ramp(0.3, 1.8, v)), 0.5, fast), duty = mix(0.68, 0.42, fast);
    if (going) clockwork = (clockwork + dt / period) % 1;
    for (const f of feet) {
      const phase = (clockwork + mix(PHASE[f.i], TROT[f.i], fast > 0.5 ? 1 : 0)) % 1, away = (phase - duty) / (1 - duty);
      const reach = v * period * duty * 0.5;
      if (f.t < 0) {
        const due = going ? phase > duty && away < 0.45 : under(f).distanceTo(f.now) > 0.13 && !feet.some((g) => g.t >= 0);
        const left = under(f).distanceTo(f.now);
        if (due || left > max(0.95, reach * 2.2)) { f.from.copy(f.now); f.t = 0; f.long = going ? (1 - duty) * period * (1 - max(0, away)) : 0.42; f.high = mix(0.13, 0.3, fast); }
        else if (me.stamp > 0 && f.i === 0 && me.stamp % 0.8 < 0.05 && me.stamp < 1.9) { f.from.copy(f.now); f.t = 0; f.long = 0.6; f.high = 0.34; f.paw = 1; }
      }
      if (f.t >= 0) {
        f.t = min(1, f.t + dt / max(0.12, f.long));
        under(f, reach, f.to);
        // A little of the coming turn is allowed for.
        const k = f.t, s = k * k * (3 - 2 * k);
        f.now.lerpVectors(f.from, f.to, s);
        if (f.paw) f.now.addScaledVector(spot.set(sin(me.yaw), 0, cos(me.yaw)), 0.3 * sin(k * PI));
        f.now.y = mix(f.from.y, f.to.y, s) + f.high * sin(PI * k ** 0.8);
        f.roll = 0.75 * sin(PI * min(1, k * 1.25)) * (f.hind ? 0.8 : 1); f.curl = 0.9 * sin(PI * k);
        if (k >= 1) { f.t = -1; f.paw = 0; f.now.y = ground(f.now.x, f.now.z); if (v > 0.4 || f.high > 0.3) calls.push({ x: f.now.x, y: f.now.y, z: f.now.z, kind: "hoof", foot: true }); }
      } else {
        // Heel first off the ground, the toes last.
        const push = going ? ramp(duty * 0.72, duty, phase) * min(1, v) : 0;
        f.roll = 0.4 * push; f.curl = -0.4 * push;
      }
    }
  }
  let ground_ = null;
  function shade() { if (!ground_) return; const g = ground(me.x, me.z); ground_.position.set(me.x - field.position.x, g - field.position.y + 0.04, me.z - field.position.z); ground_.material.opacity = 0.75 * clamp(1 - (me.y - g) / 14, 0, 1); }
  const m = new T.Matrix4(), n = new T.Matrix4(), q1 = Q(), q2 = Q(), a = V(), b = V(), c = V(), d_ = V(), e = V(), pole = V(), euler = new T.Euler(), body = new T.Matrix4(), toBody = new T.Matrix4(), pelvis = V();
  function limb(f, target, foot) {
    // `target` is the ankle in the pelvis' own space.
    const L = f.u.length(), M = f.w.length(), hip = a.copy(f.hip).sub(at.Pelvis), d = b.copy(target).sub(hip), D = clamp(d.length(), abs(L - M) * 1.02, (L + M) * 0.999);
    d.normalize(); pole.set(f.s * 0.12, 0, -1).addScaledVector(d, -pole.dot(d)).normalize();
    const along = (L * L + D * D - M * M) / (2 * D), knee = c.copy(d).multiplyScalar(along).addScaledVector(pole, sqrt(max(0, L * L - along * along))), shin = d_.copy(d).multiplyScalar(D).sub(knee);
    const turned = (from, to) => { // the hinge stays across him
      const o = new T.Matrix4(), frame = (y) => { const x = e.set(1, 0, 0).addScaledVector(y, -y.x).normalize(); return new T.Matrix4().makeBasis(x.clone(), y.clone(), V().crossVectors(x, y)); };
      return o.multiplyMatrices(frame(to.clone().normalize()), frame(from.clone().normalize()).transpose());
    };
    q1.setFromRotationMatrix(turned(f.u, knee)); q2.setFromRotationMatrix(turned(f.w, shin));
    bones["Leg" + f.i].quaternion.copy(q1);
    bones["Knee" + f.i].quaternion.copy(q1).invert().multiply(q2);
    bones["Hoof" + f.i].quaternion.copy(q2).invert().multiply(foot);
  }
  const bend = (name, x, y = 0, z = 0) => bones[name].quaternion.setFromEuler(euler.set(x, y, z, "YXZ"));
  function wing(i, t) {
    const w = WINGS[i], s = i ? 1 : -1, bone = bones["Wing" + i], air = 1 - me.fold, root = at["Wing" + i];
    // Down quickly, up slowly.
    const k = me.beat < 0.42 ? me.beat / 0.42 * 0.5 : 0.5 + (me.beat - 0.42) / 0.58 * 0.5, stroke = cos(k * TAU), rising = max(0, -sin(k * TAU)), power = max(me.air, me.mode === "run" ? 0.7 : 0) * me.flap;
    const lift = 0.16 + stroke * 0.72 * power + me.spread * (0.35 + 0.18 * sin(t * 5)) + 0.04 * sin(t * 1.1 + i), sweep = -0.1 - 0.25 * rising * power - 0.3 * (me.flare ?? 0), twist = (0.1 - 0.42 * sin(k * TAU) * power + 0.5 * (me.flare ?? 0) * me.air);
    // Spread: out, and back along the chord.
    const out = a.set(s * cos(lift) * cos(sweep), sin(lift), sin(sweep) * cos(lift)).normalize(), back = b.set(0, -sin(twist) , -cos(twist)).addScaledVector(out, -(-sin(twist) * out.y - cos(twist) * out.z)).normalize();
    // Folded: laid back along his flank, the leading edge low.
    const ruffle = me.shake * 0.22 * sin(t * 34 + i), breath = 0.012 * sin(t * 1.7);
    const shut = c.set(s * (0.2 + breath + ruffle), -0.16 + 0.16 * me.preen * (i ? 0 : 1), -1).normalize(), upward = d_.set(s * -0.32, 1, 0.1).addScaledVector(shut, 0).normalize(); upward.addScaledVector(shut, -upward.dot(shut)).normalize();
    // Turned from one to the other as frames, so that it swings rather than melts.
    const fr = (x, y) => new T.Quaternion().setFromRotationMatrix(n.makeBasis(x, y, e.crossVectors(x, y)));
    const qa = fr(out, back), qb = fr(shut, upward), q = qa.slerp(qb, me.fold), f = me.fold, long = mix(1 - 0.16 * rising * power, 0.72, f), wide = mix(1, 0.6, f);
    m.makeRotationFromQuaternion(q).multiply(n.makeScale(long, wide, 1)).multiply(w.rest);
    m.setPosition(bone.position.x, bone.position.y, bone.position.z);
    // Folded wings sit a little lower and closer.
    m.elements[12] -= s * 0.03 * f; m.elements[13] -= 0.16 * f;
    bone.matrix.copy(m); bone.matrixWorldNeedsUpdate = true;
    // The rest of the wing follows the shoulder a moment late, and gives on the way up.
    const late = cos((k - 0.13) * TAU) * power, later = cos((k - 0.24) * TAU) * power, hinge = w.chord;
    // About the chord, a positive turn lowers the tip.
    bones["Wrist" + i].quaternion.setFromAxisAngle(hinge, (0.34 * rising * power - 0.2 * (stroke - late) + 0.1 * air * (1 - power)));
    bones["Tip" + i].quaternion.setFromAxisAngle(hinge, (-0.34 * (late - later) * 1 + 0.12 * rising * power - 0.14 * air * (1 - power) - 0.05 * f));
  }
  function shape(dt) {
    const t = clock.value, root = actor.root, v = me.speed, fast = ramp(2.2, 4.4, v), land = 1 - me.air;
    walk(me.air > 0.6 ? 0 : dt);
    root.position.set(me.x - field.position.x, me.y - field.position.y, me.z - field.position.z);
    root.rotation.set(0, me.yaw, 0);
    // Weight goes from side to side as he stands, and up and down as he goes.
    const bob = land * (fast * 0.075 * sin(clockwork * 2 * TAU) + (1 - fast) * min(1, v) * 0.028 * sin(clockwork * 2 * TAU + 0.8)) - 0.07 * me.air * me.flap * cos((me.beat - 0.2) * TAU), idle = sin(t * 0.45), sway = land * (1 - min(1, v)) * 0.035 * idle;
    pelvis.copy(at.Pelvis); pelvis.x += sway; pelvis.y += bob - land * (0.03 + 0.09 * fast) - me.bow * 0.1 - me.peck * 0.2; pelvis.z -= me.bow * 0.14;
    const pitch = me.pitch + me.bow * 0.3 + me.peck * 0.42 + land * fast * 0.05 * cos(clockwork * 2 * TAU), roll = me.roll + sway * 0.7 + me.shake * 0.07 * sin(t * 30);
    bones.Pelvis.position.copy(pelvis); bones.Pelvis.quaternion.setFromEuler(euler.set(pitch, 0, roll, "YXZ"));
    const breathe = 1 + 0.011 * sin(t * 1.7);
    bones.Back.scale.setScalar(breathe);
    bend("Back", me.bow * 0.1 + me.air * 0.05 * sin(me.beat * TAU), clamp(me.turn * 0.12, -0.14, 0.14) + land * min(1, v) * 0.04 * sin(clockwork * TAU), me.shake * 0.1 * sin(t * 30 + 0.8));
    // Neck and head share each look.
    const reach = me.peck * (1.55 + 0.14 * sin(t * 1.3) + 0.12 * max(0, sin(t * 9)) * ramp(0.1, 0.5, sin(t * 1.1))), nod = land * min(1, v) * (1 - fast) * 0.09 * sin(clockwork * 2 * TAU + 1.6);
    const stretch = max(me.air * 0.62 * (1 - (me.flare ?? 0)), fast * 0.42), y = look.yaw * (1 - me.peck * 0.8) * (1 - me.preen), dip = me.bow * 1.25 + reach + stretch + nod;
    const tuck = me.preen;
    bend("Neck", dip * 0.42 - pitch * 0.5 + tuck * 0.15, y * 0.3 - tuck * 0.75, -roll * 0.4);
    bend("Nape", dip * 0.36 + look.pitch * 0.2 - pitch * 0.2 + tuck * 0.5, y * 0.32 - tuck * 0.95, -roll * 0.3 + me.shake * 0.2 * sin(t * 30 + 1.4));
    bend("Head", -dip * 0.5 + look.pitch * 0.75 + me.bow * 0.55 + reach * 0.42 + tuck * (0.55 + 0.1 * sin(t * 13)), y * 0.42 - tuck * 0.4, -roll * 0.25 + 0.1 * sin(look.toYaw * 7) * land + me.shake * 0.35 * sin(t * 30 + 2));
    bend("Tail", 0.05 * sin(t * 1.2) + me.air * 0.95 + fast * land * 0.5 + 0.1 * me.shake * sin(t * 28), me.tail * 0.8, me.tail * 0.5);
    bend("TailTip", 0.1 * sin(t * 1.5 - 0.8) + me.air * (0.15 + 0.12 * sin(me.beat * TAU)) + fast * land * 0.3, me.tail * 0.9, me.tail * 0.8 + 0.06 * sin(t * 0.9));
    bones.Pelvis.updateMatrix(); body.compose(root.position, root.quaternion, root.scale).multiply(n.makeTranslation(0, 0, 0)).multiply(m.compose(pelvis, bones.Pelvis.quaternion, V(1, 1, 1)));
    toBody.copy(body).invert();
    const upright = Q().setFromEuler(euler.set(pitch, 0, roll, "YXZ")).invert();
    for (const f of feet) {
      // On the ground: from the footprint up. In the air: tucked, the hind legs trailing.
      const foot = Q().setFromEuler(euler.set((f.roll + (me.slope ?? 0) * (f.t < 0 ? 1 : 0.5)) * 1, 0, 0)), heel = f.lift, down = V(0, heel, 0);
      // As the heel comes up, the foot turns about its toes.
      down.z = -heel * sin(f.roll) * 0.4; down.y = heel * cos(f.roll * 0.4) + 0.12 * sin(f.roll);
      const c0 = cos(me.yaw), s0 = sin(me.yaw), ankle = V(f.now.x - field.position.x + down.z * s0, f.now.y - field.position.y + down.y, f.now.z - field.position.z + down.z * c0).applyMatrix4(toBody);
      const swing = 0.05 * sin(t * 1.9 + f.i * 1.7) + 0.05 * sin(me.beat * TAU), reachDown = ramp(5, 0.6, me.y - ground(me.x, me.z)) * (me.flare ?? 0) + ramp(1.2, 0, me.since) * (me.mode === "fly" ? 1 : 0);
      const tucked = f.hind ? V(f.hip.x * 0.9, mix(0.98, 0.42, reachDown), f.hip.z - mix(0.62, -0.1, reachDown) + swing) : V(f.hip.x * 0.8, mix(1.02, 0.45, reachDown), f.hip.z + mix(0.2, 0.3, reachDown) + swing);
      tucked.sub(at.Pelvis); ankle.lerp(tucked, me.air);
      const flat = upright.clone().multiply(foot), hang = Q().setFromEuler(euler.set(mix(f.hind ? 1.25 : 1.0, 0.1, reachDown), 0, 0));
      limb(f, ankle, flat.slerp(hang, me.air));
      const curl = mix(f.curl, f.hind ? 0.3 : 0.9 * (1 - reachDown) - 0.35 * reachDown, me.air);
      bend("Toes" + f.i, (f.hind ? 0.55 : 1) * (f.t >= 0 || me.air > 0.5 ? curl : -f.roll + f.curl * 0.1));
    }
    wing(0, t); wing(1, t);
    seat.at.copy(SADDLE).sub(at.Pelvis).applyMatrix4(body).add(field.position);
    seat.turn.setFromRotationMatrix(body);
  }
  return {
    me, calls, seat,
    get willing() { return clock.value < friend && me.mode !== "fly" && me.mode !== "run"; },
    get abroad() { return rider || gone; },
    // Called before the player is drawn, so that the two of them never part.
    carry(dt, p) {
      if (!ready()) return;
      if (!rider) { rider = true; me.trust = false; gone = 1; }
      for (const g of actor.meshes) rig.share(g);
      if (dt > 0) step(dt, p);
      field.visible = actor.root.visible = true;
      shape(dt); shade();
    },
    get position() { return a.set(me.x, me.y, me.z); },
    bow() { if (me.mode !== "fly" && me.mode !== "run") { set("bow", 4.2); look.next = 0; } },
    send(mode, until = 9, goal) { me.goal = goal; set(mode, until); }, leap,
    update(dt, p, shadow) {
      const d = hypot(p.x - me.x, p.z - me.z);
      if (!ready()) return d;
      for (const g of actor.meshes) rig.share(g);
      home.y = ground(home.x, home.z);
      ground_ = shadow ?? ground_;
      if (p.beak) return 0;
      const back = () => { me.x = home.x; me.z = home.z; me.y = home.y; me.air = me.climb = me.speed = me.turn = me.roll = 0; me.fold = 1; set("stand", 5); for (const f of feet) plant(f, 0); gone = 0; };
      if (rider) { rider = false; friend = clock.value + 60; me.climb = 0; set("stand", 14); if (d > 30) back(); }
      if (gone) { const far = hypot(me.x - home.x, me.z - home.z); if (far < 14 && me.mode !== "fly") gone = 0; else if (d > 320) back(); }
      const n = clamp(Math.ceil(dt / 0.034), 1, 4);
      for (let i = 0; i < n; i++) step(dt / n, p);
      if (d < actor.range) shape(dt);
      shade();
      return d;
    },
  };
}
