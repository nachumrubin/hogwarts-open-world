// Peeves, the castle's resident nuisance: a floating jester in a patchwork coat, made from
// the owner's model. He keeps his loot spinning round him, and throws it.
import * as T from "three";
import { scene, clock } from "../kit";
import { roomAt, deckUnder } from "./Frame";
import { fetchModel } from "./Served";
import { eyeMaterial, face } from "../face";
import { enlist } from "../bewitched";

const { sin, cos, PI, min, max, exp, hypot, atan2 } = Math, EYE = 1.72;
const HAUNTS = new Set(["Grand Staircase", "Seventh Floor", "Entrance Hall", "Undercroft", "Great Hall", "Charms", "Potions", "History"]);
const JEERS = ["“Finders, keepers! Losers, clangers!”", "“Is that your walk, or are you falling slowly?”", "“Grubb smells of soup! Tell him I said so!”", "“I have forty-one left socks. Ask me how!”", "“Duck! No? Suit yourself!”", "“This staircase goes to Tuesday! Hee hee!”"];

// He is a rare sight. Minutes spent in the castle bring him a little nearer, and are remembered from one visit
// to the next, so that nobody meets him merely by walking in. The first time comes sooner than the rest.
const KEY = "peeves-due", minutes = (a, b) => (a + Math.random() * (b - a)) * 60;
const due = () => { try { const v = parseFloat(localStorage.getItem(KEY)); return v >= 0 ? v : minutes(14, 26); } catch { return minutes(14, 26); } };
const note = (v) => { try { localStorage.setItem(KEY, v.toFixed(0)); } catch { /* Then he forgets. */ } };
export function peeves() {
  const group = new T.Group(), body = new T.Group(), calls = [];
  group.name = "Peeves"; group.visible = false; group.add(body); scene.add(group);
  const mat = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.8, ...more }), tin = mat(0x9aa6ad, { metalness: 0.55, roughness: 0.38 });
  const put = (geo, m, x, y, z, to = body) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  // His bones are moved by hand below. At rest his arms hang out from his sides.
  const bones = {};
  let live, skin, mouth;
  function dress({ scene: model }) {
    model.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; skin = o; o.material.normalMap.anisotropy = o.material.map.anisotropy = 6; } o.layers.enable(1); });
    const eyes = model.getObjectByName("Eyes");
    mouth = model.getObjectByName("Mouth");
    eyes.material = eyeMaterial("brown");
    live = face({ skin, eyes, mouth, head: bones.Head, number: 5 });
    model.position.y = -0.62;
    body.add(model);
  }
  const pose = (name, x, y, z) => bones[name].rotation.set(x, y, z);
  // Loot.
  const spoon = () => { const g = new T.Group(); put(new T.CylinderGeometry(0.01, 0.014, 0.26, 6), tin, 0, 0, 0, g); put(new T.SphereGeometry(0.045, 10, 7).scale(1, 1.4, 0.4), tin, 0, 0.17, 0, g); return g; };
  const cup = () => { const g = new T.Group(); put(new T.LatheGeometry([[0.001, 0], [0.05, 0], [0.085, 0.13], [0.078, 0.13], [0.045, 0.02], [0.001, 0.02]].map((q) => new T.Vector2(...q)), 14), mat(0xe8dcc4), 0, 0, 0, g); put(new T.TorusGeometry(0.04, 0.012, 6, 12), mat(0xb8623a), 0.09, 0.07, 0, g); return g; };
  const book = () => { const g = new T.Group(); put(new T.BoxGeometry(0.2, 0.27, 0.055), mat(0x5a2a5a), 0, 0, 0, g); put(new T.BoxGeometry(0.185, 0.25, 0.062), mat(0xe8dcc0), 0.012, 0, 0, g); return g; };
  const ball = () => { const g = new T.Group(); put(new T.SphereGeometry(0.075, 12, 9), mat(0xd8a02a), 0, 0, 0, g); return g; };
  const loot = [spoon(), cup(), book(), ball(), spoon(), cup()].map((g, i) => { group.add(g); return { g, i, free: 0, v: new T.Vector3(), at: new T.Vector3() }; });
  group.traverse((o) => { o.layers.enable(1); if (o.isMesh) o.castShadow = false; });

  const at = new T.Vector3(), want = new T.Vector3();
  let made = false, retry = 0, tumble = -9, state = "away", until = due(), noted = until, hinted = false, bearing = 0, home = { x: 0, z: 0 }, next = 0, yaw = 0, near = 0, line = Math.floor(performance.now() / 1000) % JEERS.length, laugh = 0, threw = -9;
  // Spells find him too, though he makes light of most of them.
  let reel = -9;
  const me = { title: "Peeves", seen: -9, sits: false, spot: (v) => v.copy(at).setY(at.y - 0.9), strike(name) {
    const drop = () => { for (const l of loot) if (!l.free) { l.free = 2.6; l.at.copy(l.g.position); l.v.set(Math.random() * 3 - 1.5, 2 + Math.random() * 2, Math.random() * 3 - 1.5); l.floor = ground; } };
    calls.push({ x: at.x, y: at.y, z: at.z, kind: "cackle" }); reel = clock.value;
    if (name === "Stupefy") { drop(); until = 1.6; return "Peeves goes tumbling away  ·  “Spoilsport! Spoilsport!”"; }
    if (name === "Expelliarmus") { drop(); laugh = 0; next = clock.value + 9; return "Peeves drops everything  ·  “My spoons! My lovely spoons!”"; }
    if (name === "Aguamenti") return "Peeves  ·  “Bath night! Bath night!”";
    laugh = 1.6; return "Peeves  ·  “Missed me! Do it again!”";
  } };
  let ground = 0;
  enlist(me);
  return {
    calls, group,
    get out() { return state === "out"; },
    summon() { until = 0; },
    update(dt, p, say) {
      const t = clock.value, room = roomAt(p.x, p.y, p.z), here = !!room && HAUNTS.has(room.name) && !p.fly;
      dt = min(0.1, dt);
      if (!made && here && until < 40 && t > retry) { made = true; fetchModel("clatter").then(dress).catch((e) => { made = false; retry = t + 8; console.warn("Peeves is late", e); }); }
      if (state === "away") {
        if (here) until -= dt;
        if (noted - until > 20) { noted = until; note(max(0, until)); }
        // Those who listen have a moment's warning.
        if (here && !hinted && until < 25) { hinted = true; say("Somewhere along the passages, a faint jingle of bells"); calls.push({ x: p.x + 9, y: p.y + 2, z: p.z - 9, kind: "clang" }); }
        if (!body.children.length) return;
        if (!here || until > 0) return;
        state = "out"; until = 17; bearing = p.yaw; home.x = p.x; home.z = p.z; next = t + 3.5; near = 0;
        at.set(p.x + sin(p.yaw) * 5, p.y + 3, p.z - cos(p.yaw) * 5);
        group.visible = true; laugh = 1.6; calls.push({ x: at.x, y: at.y, z: at.z, kind: "cackle" });
        say("A jingle of bells  ·  Peeves is loose!");
      }
      me.seen = t;
      until -= dt;
      // He keeps to the patch of air where he turned up. Nobody who walks off is followed.
      if (hypot(p.x - home.x, p.z - home.z) > 7) until = min(until, 0);
      const leaving = !here || until < 0, floor = deckUnder(p.x, p.z, p.y);
      ground = (floor > -1e9 ? floor : p.y - EYE) + 0.08;
      near += ((leaving ? 0 : 1) - near) * (1 - exp(-dt * (leaving ? 3 : 2.4)));
      if (leaving && near < 0.03) { state = "away"; until = noted = minutes(40, 80); note(until); hinted = false; group.visible = false; for (const l of loot) l.free = 0; return; }
      // There he swoops to and fro, never quite within reach.
      const a = bearing + 0.62 * sin(t * 0.55) + 0.2 * sin(t * 1.7), r = 3 + 0.8 * sin(t * 0.8);
      want.set(home.x + sin(a) * r, (floor > -1e9 ? floor : p.y - EYE) + 1.55 + 0.4 * sin(t * 1.15) + (leaving ? 3 : 0), home.z - cos(a) * r);
      at.lerp(want, 1 - exp(-dt * 2.6));
      const to = atan2(p.x - at.x, p.z - at.z); let turn = to - yaw; turn -= 2 * PI * Math.round(turn / (2 * PI)); yaw += turn * (1 - exp(-dt * 5));
      laugh = max(0, laugh - dt);
      body.position.copy(at); body.rotation.set(0.1 * sin(t * 1.3), yaw, 0.22 * sin(t * 0.9) + (laugh > 0 ? 0.12 * sin(t * 26) : 0)); body.scale.setScalar(max(0.01, near));
      // Now and then he turns head over heels.
      if (t > next - 2.4 && t < next - 2.3 && line % 3 === 0 && t - tumble > 5) tumble = t;
      const roll = min(1, max(0, (t - tumble) / 1.1)), spin = roll * roll * (3 - 2 * roll) * PI * 2, ha = laugh > 0 ? min(1, laugh * 2) : 0, shake = ha * sin(t * 24);
      const daze = t - reel < 1.8 ? (1 - (t - reel) / 1.8) ** 2 : 0; body.rotation.z += daze * 14;
      body.rotation.x += spin; body.rotation.order = "YXZ";
      const wind = max(0, 1 - Math.abs(next - t - 0.25) * 2.4), fling = max(0, 1 - Math.abs(t - threw - 0.12) * 5), idle = 1 - max(wind, fling);
      pose("Hips", -0.12 + 0.06 * sin(t * 1.1), 0, 0.05 * sin(t * 1.6));
      pose("Spine", 0.1 - 0.16 * ha + 0.03 * shake, 0.1 * sin(t * 0.7) - 0.35 * wind + 0.4 * fling, 0.06 * sin(t * 1.3)); pose("Chest", 0.06 - 0.12 * ha + 0.03 * shake, 0, 0.04 * sin(t * 1.3 + 1));
      pose("Neck", -0.05 - 0.1 * ha, 0, 0.1 * sin(t * 0.9)); pose("Head", -0.02 - 0.28 * ha + 0.04 * shake, 0.16 * sin(t * 0.8), 0.2 * sin(t * 0.9 + 0.4));
      // He blinks and glances about, jabbers as he throws, and laughs with his mouth wide open.
      live(dt, t, true, t - threw < 2.6);
      if (ha > 0) {
        const wide = ha * (0.5 + 0.32 * sin(t * 19)), { open } = skin.morphTargetDictionary, m = mouth.morphTargetDictionary;
        skin.morphTargetInfluences[open] = mouth.morphTargetInfluences[m.open] = wide; mouth.morphTargetInfluences[m.tongue] = 0.3 * wide; mouth.visible = true;
        skin.morphTargetInfluences[skin.morphTargetDictionary.blink] = max(skin.morphTargetInfluences[skin.morphTargetDictionary.blink], 0.3 * ha);
      }
      // The left hand beckons, or holds his belly when he laughs. The right one throws.
      pose("ArmL", -0.35 - 0.35 * ha, 0, 0.35 + 0.25 * sin(t * 1.4) - 0.35 * ha); pose("ForearmL", -0.75 - 0.6 * ha, -0.3 - 0.9 * ha, 0.35 + 0.3 * sin(t * 2.1)); pose("HandL", 0, 0, 0.3 * sin(t * 4.2));
      pose("ArmR", -0.3 * idle - 0.9 * fling + 0.3 * wind, 0, -(0.3 + 0.2 * sin(t * 1.4 + 2)) * idle - 1.5 * wind - 0.7 * fling); pose("ForearmR", -0.7 * idle - 1.1 * wind - 0.15 * fling, 0.3, -0.3 * idle); pose("HandR", -0.4 * wind + 0.5 * fling, 0, 0.25 * sin(t * 3.3));
      // His legs pedal lazily at nothing.
      for (const [e, s] of [["L", 1], ["R", -1]]) { const q = t * 1.7 + (s > 0 ? 0 : PI), kick = ha * 0.35 * sin(t * 13 + (s > 0 ? 0 : PI)); pose("Thigh" + e, -0.45 - 0.35 * sin(q) + kick, 0, s * 0.1); pose("Shin" + e, 0.7 + 0.35 * sin(q - 1.1), 0, 0); pose("Foot" + e, 0.25 + 0.2 * sin(q), 0, 0); }
      if (t > next && !leaving) {
        const l = loot.find((q) => !q.free);
        next = t + 4.5 + 3 * Math.abs(sin(t));
        if (l) { // thrown to land just beside the player, never at them
          const side = line % 2 ? 1 : -1, tx = p.x + cos(p.yaw) * side * 1.1, tz = p.z + sin(p.yaw) * side * 1.1, T0 = 0.85;
          threw = t; l.free = 2.6; l.at.copy(l.g.position); l.v.set((tx - l.at.x) / T0, (floor + 0.1 - l.at.y) / T0 + 4.9 * T0, (tz - l.at.z) / T0); l.floor = floor + 0.08;
          say("Peeves  ·  " + JEERS[line++ % JEERS.length]); laugh = 1.3; calls.push({ x: at.x, y: at.y, z: at.z, kind: "cackle" });
        }
      }
      for (const l of loot) {
        const a = t * 1.7 + l.i * PI / 3;
        if (l.free) {
          l.free = max(0, l.free - dt); l.v.y -= 9.8 * dt; l.at.addScaledVector(l.v, dt);
          if (l.at.y < l.floor) { l.at.y = l.floor; if (l.v.y < -1.2) calls.push({ x: l.at.x, y: l.at.y, z: l.at.z, kind: "clang" }); l.v.y *= -0.42; l.v.x *= 0.5; l.v.z *= 0.5; }
          l.g.position.copy(l.at); l.g.rotation.x += dt * hypot(l.v.x, l.v.z) * 3; l.g.rotation.z += dt * 4 * min(1, hypot(l.v.x, l.v.z)); l.g.scale.setScalar(min(1, l.free * 3) + 0.001);
        } else { l.g.position.set(at.x + sin(a) * 0.95 * near, at.y + 0.1 + 0.22 * sin(a * 2 + l.i), at.z + cos(a) * 0.95 * near); l.g.rotation.set(t * 2 + l.i, a, t + l.i * 2); l.g.scale.setScalar(near + 0.001); }
      }
    },
  };
}
