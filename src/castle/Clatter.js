// Clatter, the castle's resident nuisance: a spirit who has put himself together from a
// stolen bucket, a pair of mittens and somebody's scarf. He keeps his loot spinning
// round him, and throws it.
import * as T from "three";
import { scene, clock } from "../kit";
import { roomAt, deckUnder } from "./Frame";

const { sin, cos, PI, min, max, exp, hypot, atan2 } = Math, EYE = 1.72;
const HAUNTS = new Set(["Grand Staircase", "Seventh Floor", "Entrance Hall", "Undercroft", "Great Hall", "Charms", "Potions", "History"]);
const JEERS = ["“Bucket’s mine now! Finders, clangers!”", "“Is that your walk, or are you falling slowly?”", "“Grubb smells of soup! Tell him I said so!”", "“I have forty-one left socks. Ask me how!”", "“Duck! No? Suit yourself!”", "“This staircase goes to Tuesday! Hee hee!”"];

export function clatter() {
  const group = new T.Group(), body = new T.Group(), calls = [];
  group.name = "Clatter"; group.visible = false; group.add(body); scene.add(group);
  const mat = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.8, ...more }), glow = new T.MeshBasicMaterial({ color: 0xffb23a }), tin = mat(0x9aa6ad, { metalness: 0.55, roughness: 0.38 }), dark = new T.MeshBasicMaterial({ color: 0x140c08 });
  const put = (geo, m, x, y, z, to = body) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  // His head: a dented bucket, upside down, with a lantern grin cut in it.
  const head = new T.Group(); head.position.y = 0.52; body.add(head);
  put(new T.LatheGeometry([[0.001, 0.36], [0.2, 0.36], [0.215, 0.34], [0.27, 0.02], [0.295, 0], [0.27, -0.01], [0.001, 0.05]].map((q) => new T.Vector2(...q)), 22), tin, 0, 0, 0, head);
  for (const y of [0.09, 0.27]) put(new T.TorusGeometry(0.275 - y * 0.18, 0.009, 5, 26).rotateX(PI / 2), tin, 0, y, 0, head);
  const handle = put(new T.TorusGeometry(0.27, 0.01, 5, 20, PI), tin, 0, 0.06, 0, head); handle.rotation.x = -2.3;
  const eyes = [-1, 1].map((s) => { const g = new T.Group(); g.position.set(s * 0.095, 0.235, 0.2); head.add(g); put(new T.CircleGeometry(0.056, 18), dark, 0, 0, 0.018, g); const e = put(new T.CircleGeometry(0.04, 16), glow, 0, 0, 0.026, g); g.rotation.set(-0.16, s * 0.4, 0); return e; });
  const grin = new T.Shape(); for (let i = 0; i <= 14; i++) { const a = (i / 14 - 0.5) * 2.1; grin[i ? "lineTo" : "moveTo"](sin(a) * 0.17, -cos(a) * 0.13 + 0.05); } for (let i = 14; i >= 0; i--) { const a = (i / 14 - 0.5) * 2.1; grin.lineTo(sin(a) * 0.155, -cos(a) * (i % 2 ? 0.045 : 0.075) + 0.045); }
  const mouth = put(new T.ShapeGeometry(grin), glow, 0, 0.13, 0.262, head); mouth.rotation.x = -0.18;
  // The scarf is all the body he has: a long knitted ribbon, wound once and trailing.
  const N = 26, ribbon = new T.BufferGeometry(), P = new Float32Array(N * 6), C = new Float32Array(N * 6), I = [], c = new T.Color();
  for (let i = 0; i < N; i++) { c.set([0x2f8a7c, 0xe8c25a, 0x8a3f7a, 0xe0703a][Math.floor(i / 2) % 4]); for (const k of [0, 3]) C.set([c.r, c.g, c.b], i * 6 + k); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  ribbon.setAttribute("position", new T.BufferAttribute(P, 3)); ribbon.setAttribute("color", new T.BufferAttribute(C, 3)); ribbon.setIndex(I);
  const scarf = put(ribbon, mat(0xffffff, { vertexColors: true, side: T.DoubleSide, roughness: 1 }), 0, 0, 0); scarf.frustumCulled = false;
  const mitts = [-1, 1].map((s) => { const g = new T.Group(); body.add(g); put(new T.SphereGeometry(0.1, 14, 10).scale(0.8, 1.15, 0.55), mat(s < 0 ? 0xd0522f : 0x3a6ab0), 0, 0, 0, g); put(new T.SphereGeometry(0.045, 10, 8).scale(1, 1.4, 0.8), mat(s < 0 ? 0xd0522f : 0x3a6ab0), -s * 0.09, 0.02, 0.01, g); put(new T.TorusGeometry(0.066, 0.028, 7, 16).rotateX(PI / 2).scale(1, 1, 0.75), mat(0xf0e4c8), 0, -0.11, 0, g); return g; });
  // Loot.
  const spoon = () => { const g = new T.Group(); put(new T.CylinderGeometry(0.01, 0.014, 0.26, 6), tin, 0, 0, 0, g); put(new T.SphereGeometry(0.045, 10, 7).scale(1, 1.4, 0.4), tin, 0, 0.17, 0, g); return g; };
  const cup = () => { const g = new T.Group(); put(new T.LatheGeometry([[0.001, 0], [0.05, 0], [0.085, 0.13], [0.078, 0.13], [0.045, 0.02], [0.001, 0.02]].map((q) => new T.Vector2(...q)), 14), mat(0xe8dcc4), 0, 0, 0, g); put(new T.TorusGeometry(0.04, 0.012, 6, 12), mat(0xb8623a), 0.09, 0.07, 0, g); return g; };
  const book = () => { const g = new T.Group(); put(new T.BoxGeometry(0.2, 0.27, 0.055), mat(0x5a2a5a), 0, 0, 0, g); put(new T.BoxGeometry(0.185, 0.25, 0.062), mat(0xe8dcc0), 0.012, 0, 0, g); return g; };
  const ball = () => { const g = new T.Group(); put(new T.SphereGeometry(0.075, 12, 9), mat(0xd8a02a), 0, 0, 0, g); return g; };
  const loot = [spoon(), cup(), book(), ball(), spoon(), cup()].map((g, i) => { group.add(g); return { g, i, free: 0, v: new T.Vector3(), at: new T.Vector3() }; });
  group.traverse((o) => { o.layers.enable(1); if (o.isMesh) o.castShadow = false; });

  const at = new T.Vector3(), want = new T.Vector3();
  let state = "away", until = 6, next = 0, yaw = 0, near = 0, line = Math.floor(performance.now() / 1000) % JEERS.length, laugh = 0;
  return {
    calls, group,
    get out() { return state === "out"; },
    summon() { until = 0; },
    update(dt, p, say) {
      const t = clock.value, room = roomAt(p.x, p.y, p.z), here = !!room && HAUNTS.has(room.name) && !p.fly;
      dt = min(0.1, dt);
      if (state === "away") {
        if (here) until -= dt;
        if (!here || until > 0) return;
        state = "out"; until = 34; next = t + 3.5; near = 0;
        at.set(p.x + sin(p.yaw) * 5, p.y + 3, p.z - cos(p.yaw) * 5);
        group.visible = true; laugh = 1.6; calls.push({ x: at.x, y: at.y, z: at.z, kind: "cackle" });
        say("A crash of tin  ·  Clatter is loose!");
      }
      until -= dt;
      const leaving = !here || until < 0, floor = deckUnder(p.x, p.z, p.y);
      near += ((leaving ? 0 : 1) - near) * (1 - exp(-dt * (leaving ? 3 : 2.4)));
      if (leaving && near < 0.03) { state = "away"; until = 38; group.visible = false; for (const l of loot) l.free = 0; return; }
      // He swoops to and fro in front of whoever he is plaguing, never quite within reach.
      const a = p.yaw + 0.62 * sin(t * 0.55) + 0.2 * sin(t * 1.7), r = 3 + 0.8 * sin(t * 0.8);
      want.set(p.x + sin(a) * r, (floor > -1e9 ? floor : p.y - EYE) + 1.55 + 0.4 * sin(t * 1.15) + (leaving ? 3 : 0), p.z - cos(a) * r);
      at.lerp(want, 1 - exp(-dt * 2.6));
      const to = atan2(p.x - at.x, p.z - at.z); let turn = to - yaw; turn -= 2 * PI * Math.round(turn / (2 * PI)); yaw += turn * (1 - exp(-dt * 5));
      laugh = max(0, laugh - dt);
      body.position.copy(at); body.rotation.set(0.1 * sin(t * 1.3), yaw, 0.22 * sin(t * 0.9) + (laugh > 0 ? 0.12 * sin(t * 26) : 0)); body.scale.setScalar(max(0.01, near) * 1.15);
      head.rotation.z = 0.16 * sin(t * 1.9); head.position.y = 0.52 + (laugh > 0 ? 0.04 * Math.abs(sin(t * 18)) : 0);
      mouth.scale.y = laugh > 0 ? 1.25 + 0.4 * sin(t * 22) : 1;
      for (const e of eyes) e.scale.y = (t % 4.3) < 0.13 ? 0.1 : 1;
      const wind = max(0, 1 - Math.abs(next - t - 0.1) * 2.2);
      mitts.forEach((g, i) => { const s = i ? 1 : -1; g.position.set(s * (0.44 + 0.05 * sin(t * 2 + i)), 0.22 + 0.12 * sin(t * 2.3 + i * 2) + (i ? wind * 0.4 : 0), 0.14 + (i ? wind * 0.2 : 0)); g.rotation.set(-0.4 - (i ? wind : 0), 0, -s * 0.4 + 0.3 * sin(t * 3 + i)); });
      for (let i = 0; i < N; i++) { // once round the neck, then down in a ragged spiral
        const k = i / (N - 1), q = k * 9 + t * 0.9, R = i < 9 ? 0.2 : 0.19 * (1 - k) + 0.05, y = i < 9 ? 0.46 - k * 0.16 : 0.42 - (k - 0.3) * 1.35 + 0.03 * sin(t * 3 + k * 9), X = sin(q) * R + 0.12 * k * sin(t * 1.6 + k * 4), Z = cos(q) * R + 0.1 * k * cos(t * 1.3 + k * 4), h = 0.075 * (1 - k * 0.35);
        P.set([X, y + h, Z, X * 1.12, y - h, Z * 1.12], i * 6);
      }
      ribbon.attributes.position.needsUpdate = true; ribbon.computeVertexNormals();
      if (t > next && !leaving) {
        const l = loot.find((q) => !q.free);
        next = t + 4.5 + 3 * Math.abs(sin(t));
        if (l) { // thrown to land just beside the player, never at them
          const side = line % 2 ? 1 : -1, tx = p.x + cos(p.yaw) * side * 1.1, tz = p.z + sin(p.yaw) * side * 1.1, T0 = 0.85;
          l.free = 2.6; l.at.copy(l.g.position); l.v.set((tx - l.at.x) / T0, (floor + 0.1 - l.at.y) / T0 + 4.9 * T0, (tz - l.at.z) / T0); l.floor = floor + 0.08;
          say("Clatter  ·  " + JEERS[line++ % JEERS.length]); laugh = 1.3; calls.push({ x: at.x, y: at.y, z: at.z, kind: "cackle" });
        }
      }
      for (const l of loot) {
        const a = t * 1.7 + l.i * PI / 3;
        if (l.free) {
          l.free = max(0, l.free - dt); l.v.y -= 9.8 * dt; l.at.addScaledVector(l.v, dt);
          if (l.at.y < l.floor) { l.at.y = l.floor; if (l.v.y < -1.2) calls.push({ x: l.at.x, y: l.at.y, z: l.at.z, kind: "clang" }); l.v.y *= -0.42; l.v.x *= 0.5; l.v.z *= 0.5; }
          l.g.position.copy(l.at); l.g.rotation.x += dt * hypot(l.v.x, l.v.z) * 3; l.g.rotation.z += dt * 4 * min(1, hypot(l.v.x, l.v.z)); l.g.scale.setScalar(min(1, l.free * 3) + 0.001);
        } else { l.g.position.set(at.x + sin(a) * 0.78 * near, at.y + 0.32 + 0.22 * sin(a * 2 + l.i), at.z + cos(a) * 0.78 * near); l.g.rotation.set(t * 2 + l.i, a, t + l.i * 2); l.g.scale.setScalar(near + 0.001); }
      }
    },
  };
}
