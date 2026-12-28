// The Shrieking Shack, alone on its rise above the village, and what walks round it when
// the moon is full. The rooms inside are in src/castle/Burrow.js.
import * as T from "three";
import { scene, clock, block, texture } from "../kit";
import { height, seeded, range } from "../land";
import { Mason } from "../castle/Mason";
import { SCALE } from "../castle/Stone";
import { fullMoon } from "../season";
import { struck } from "../player/glim";
import { flock, acting, play } from "./Flock";
import { shack } from "./layout";

const { sin, cos, PI, hypot, atan2, max, min, exp, random, sign } = Math, TAU = PI * 2, V = (...q) => new T.Vector3(...q);
const { x: X, z: Z, yaw: YAW } = shack;
// From the house's own ground to the world's.
const out = (u, v) => [X + u * cos(YAW) + v * sin(YAW), Z - u * sin(YAW) + v * cos(YAW)];
export const porch = [...out(0.35, 5.6)];

// Everything above the sill leans, twists and sags; it has been a hard hundred years.
function crooked(p) {
  const h = max(0, p.y - 0.4), a = 0.011 * h * sin(h * 0.5 + 0.6), x = p.x * cos(a) - p.z * sin(a), z = p.x * sin(a) + p.z * cos(a);
  p.x = x + 0.055 * h + 0.16 * sin(h * 0.75) + 0.03 * sin(p.z * 2.1 + h); p.z = z - 0.03 * h + 0.1 * sin(h * 0.9 + 1) + 0.03 * sin(p.x * 1.7 + h * 0.6);
  p.y -= h > 5.4 ? 0.34 * exp(-((p.z / 2.6) ** 2)) * min(1, (h - 5.4) / 2) : 0.05 * sin(p.x * 0.9) * min(1, h);
  return p;
}
const GREY = [0x8f8a80, 0x7d776c, 0x99938a, 0x6e685f, 0x88817a];
function house() {
  const m = new Mason(SCALE), grey = () => GREY[Math.floor(range(0, 5))];
  // Boards, one above another, some of them slipped and a few gone.
  function clad(ax, az, bx, bz, y0, y1, holes = [], peak) {
    const dx = bx - ax, dz = bz - az, L = hypot(dx, dz), yaw = atan2(-dz, dx), tall = 0.27;
    m.at(ax, 0, az, yaw, () => {
      for (let y = y0; y < y1 - 0.05; y += tall) {
        const k = peak ? max(0, 1 - (y + tall * 0.5 - peak) / (y1 - peak)) : 1, a = peak && y > peak ? L / 2 - (L / 2) * k : 0, b = L - a;
        let from = a;
        const cuts = holes.filter((h) => y + tall * 0.6 > h[1] && y + tall * 0.4 < h[1] + h[3]).sort((p, q) => p[0] - q[0]);
        for (const c of [...cuts, [b, 0, 0]]) {
          let s = from; const to = min(b, c[0]);
          while (s < to - 0.05) { const e = to - s < 3.2 ? to : s + range(1.6, 3); if (range(0, 1) > 0.035) m.at((s + e) / 2, y + tall / 2, 0.03, 0, () => m.box("planks", grey(), 0, 0, 0, e - s - 0.012, tall + 0.05, 0.045), 1, -0.09, range(-1, 1) * (range(0, 1) < 0.12 ? 0.06 : 0.008)); s = e; }
          from = c[0] + c[2];
        }
      }
      // Dark behind the gaps.
      for (let y = y0; y < y1 - 0.01; y += 0.6) for (let i = 0; i < 6; i++) {
        const e = min(y1, y + 0.6), half = (h) => (peak && h > peak ? max(0, 1 - (h - peak) / (y1 - peak)) : 1) * L / 2, q = (h, k) => V(L / 2 + half(h) * (k / 3 - 1), h, -0.1);
        m.poly("cloth", 0x0b0a0b, [q(y, i), q(y, i + 1), q(e, i + 1), q(e, i)], V(0, 0, 1));
      }
      for (const [u, y, w, h, kind] of holes) {
        for (const [p, q, a, b] of [[u - 0.06, y + h / 2, 0.14, h + 0.3], [u + w + 0.06, y + h / 2, 0.14, h + 0.3]]) m.box("timber", 0x5c5349, p, q, 0.07, a, b, 0.12);
        m.box("timber", 0x5c5349, u + w / 2, y + h + 0.08, 0.08, w + 0.4, 0.16, 0.16);
        if (kind === "door") continue;
        m.box("timber", 0x5c5349, u + w / 2, y - 0.06, 0.1, w + 0.36, 0.11, 0.2);
        m.poly("cloth", 0x17130d, [V(u, y, 0), V(u + w, y, 0), V(u + w, y + h, 0), V(u, y + h, 0)]);
        // A little light gets out between the boards at some of them.
        if (kind === "lit") m.poly("lamp", 0xd88a3a, [V(u + 0.05, y + 0.05, 0.01), V(u + w - 0.05, y + 0.05, 0.01), V(u + w - 0.05, y + h - 0.05, 0.01), V(u + 0.05, y + h - 0.05, 0.01)]);
        m.box("timber", 0x4a433b, u + w / 2, y + h / 2, 0.03, 0.05, h, 0.04);
        const n = 3 + Math.floor(range(0, 1.9)); for (let i = 0; i < n; i++) m.at(u + w / 2 + range(-0.05, 0.05), y + ((i + 0.5) / n) * h, 0.12 + i * 0.012, 0, () => m.box("planks", grey(), 0, 0, 0, w + range(0.25, 0.6), 0.2, 0.035), 1, 0, range(-0.32, 0.32));
      }
    });
  }
  // A roof of old slates, laid in courses, with some missing.
  function roof(x0, x1, z0, z1, eaves, ridge, alongX = true) {
    const over = 0.45, half = (alongX ? z1 - z0 : x1 - x0) / 2 + over, mid = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, a0 = (alongX ? x0 : z0) - over, a1 = (alongX ? x1 : z1) + over, drop = ((ridge - eaves) / (half - over)) * over;
    const P = (a, k, s, up = 0) => { const q = s * half * (1 - k), y = eaves - drop + (ridge - eaves + drop) * k + up; return alongX ? V(a, y, mid + q) : V(mid + q, y, a); };
    for (const s of [-1, 1]) {
      const rows = 11;
      for (let i = 0; i < rows; i++) for (let a = a0 + (i % 2) * -0.4; a < a1; a += 0.82) {
        if (range(0, 1) < 0.05) continue;
        const l = max(a0, a), r = min(a1, a + 0.8), k0 = i / rows, k1 = min(1, (i + 1.18) / rows), up = range(0.02, 0.07); if (r - l < 0.1) continue;
        const q = [P(l, k0, s, up + 0.05), P(r, k0, s, up + 0.05), P(r, k1, s, 0.02), P(l, k1, s, 0.02)];
        m.poly("slates", [0x5d6068, 0x4f5058, 0x6a6a6c, 0x55584f][Math.floor(range(0, 4))], (s > 0) === alongX ? q : q.reverse());
      }
      const under = [P(a0, 0, s, -0.02), P(a1, 0, s, -0.02), P(a1, 1, s, -0.02), P(a0, 1, s, -0.02)]; m.poly("cloth", 0x141216, under); m.poly("timber", 0x3e372f, [...under].reverse());
      for (const a of [a0 + 0.02, a1 - 0.02]) m.beam("timber", 0x5c5349, P(a, 0, s, 0.02).toArray(), P(a, 1, s, 0.02).toArray(), 0.07, 0.24);
    }
    m.beam("timber", 0x3e372f, P(a0, 1, 1, 0.05).toArray(), P(a1, 1, 1, 0.05).toArray(), 0.16);
  }
  const chimney = (x, z, y0, y1, w = 0.85) => { m.box("rubble", 0x8a7f78, x, (y0 + y1) / 2, z, w, y1 - y0, w * 0.8).box("rubble", 0x6f6661, x, y1 + 0.08, z, w + 0.2, 0.18, w * 0.8 + 0.2); for (const s of [-0.18, 0.18]) m.tube("plain", 0x6a4636, x + s, y1 + 0.15, z, 0.12, 0.42, 8, 0.1); };
  // The main house, two floors and an attic; a tall narrow wing; a lean-to.
  const a = 4.2, b = 3.4, s = 0.35;
  m.slab("rubble", 0x8a8580, -a - 0.12, a + 0.12, -1.6, s, -b - 0.12, b + 0.12, "d");
  clad(-a, b, a, b, s, 6, [[1, 1.25, 1.1, 1.35], [3.95, s, 1.25, 2.3, "door"], [6.3, 1.25, 1.2, 1.35, "lit"], [1.2, 4.05, 0.95, 1.3], [4, 4.05, 1, 1.35, "lit"], [6.6, 4, 0.95, 1.3]]);
  clad(a, -b, -a, -b, s, 6, [[1.4, 1.2, 1.1, 1.3], [5.4, 1.2, 1.2, 1.3], [3.4, 4, 1, 1.3]]);
  clad(a, b, a, -b, s, 9.4, [[1.1, 1.2, 1.1, 1.35], [4.2, 1.2, 1.1, 1.35], [2.9, 4, 1, 1.3, "lit"], [3, 6.6, 0.8, 0.95]], 6); clad(-a, -b, -a, b, s, 9.4, [[2.8, 4, 1, 1.3], [3, 6.6, 0.8, 0.95]], 6);
  roof(-a, a, -b, b, 6, 9.4);
  const w0 = -6.9, w1 = -a + 0.1, v0 = -2.2, v1 = 1.1, t = 7.6;
  m.slab("rubble", 0x8a8580, w0 - 0.1, w1, -1.6, s, v0 - 0.1, v1 + 0.1, "d");
  clad(w0, v1, w1, v1, s, 10.6, [[0.85, 1.2, 0.95, 1.3], [0.9, 5.7, 0.9, 1.25, "lit"]], t); clad(w1, v0, w0, v0, s, 10.6, [[0.9, 5.7, 0.9, 1.2]], t); clad(w0, v0, w0, v1, s, t, [[1.1, 1.3, 1, 1.2], [1.1, 4.4, 1, 1.2]]); clad(w1, v1, w1, v0, 5, t);
  roof(w0, w1, v0, v1, t, 10.6, false);
  chimney(2.7, -1.4, 6.6, 10.6); chimney(-5.6, -2.55, -1, 11.4, 0.95); m.at(-1.6, 8.2, 1.4, 0, () => chimney(0, 0, -0.8, 2.2, 0.7), 1, 0.1, -0.14);
  // Corner posts, and shutters hanging by a hinge.
  for (const [x, z, h] of [[-a, b, 6], [a, b, 6], [a, -b, 6], [-a, -b, 6], [w0, v0, t], [w0, v1, t]]) m.box("timber", 0x5c5349, x, h / 2 + 0.1, z, 0.2, h, 0.2);
  for (const [x, y, z, q] of [[-3.5, 1.95, b + 0.13, 0.3], [-2.75, 4.7, b + 0.13, -0.42], [3.35, 4.6, b + 0.12, 0.5], [2.0, 1.9, b + 0.13, -0.16]]) m.at(x, y, z, 0, () => m.box("planks", 0x4e5a52, 0, 0, 0, 0.52, 1.4, 0.05), 1, 0, q);
  // The porch, down on one knee.
  m.at(0.35, 0, b + 1.05, 0, () => {
    for (let i = 0; i < 9; i++) m.box("planks", grey(), -1.5 + i * 0.375, 0.27, 0, 0.35, 0.06, 2.1 + range(-0.1, 0.1));
    for (const [x, h] of [[-1.55, 2.7], [1.55, 2.3]]) m.box("timber", 0x5c5349, x, h / 2, 0.9, 0.15, h, 0.15);
    m.at(0, 2.66, 0.05, 0, () => { for (let i = 0; i < 9; i++) if (i !== 6) m.box("planks", grey(), -1.68 + i * 0.42, 0, 0, 0.4, 0.05, 2.45); }, 1, 0.24, -0.13);
    m.box("timber", 0x5c5349, 0, 2.5, 0.92, 3.4, 0.13, 0.13); for (const [k, y] of [[0, 0.13], [1, -0.02]]) m.box("planks", grey(), 0, y, 1.25 + k * 0.32, 1.9, 0.07, 0.36);
    m.beam("timber", 0x5c5349, [-1.55, 1.05, 0.9], [-0.7, 0.45, 1], 0.08);
  });
  // The door stands a hand's breadth open.
  m.at(-0.25, s, b + 0.02, -0.42, () => { for (let i = 0; i < 4; i++) m.box("planks", 0x5a5048, 0.16 + i * 0.3, 1.13, 0, 0.29, 2.24, 0.06); for (const y of [0.4, 1.8]) m.box("timber", 0x453e36, 0.6, y, 0.05, 1.1, 0.14, 0.05); m.ball("plain", 0x5a4a30, 1.08, 1.05, 0.07, 0.07); });
  for (const [y, q] of [[1.5, 0.28], [2.1, -0.2]]) m.at(0.4, y, b + 0.34, 0, () => m.box("planks", 0x857e74, 0, 0, 0, 2, 0.2, 0.04), 1, 0, q);
  const look = (k, tone) => new T.MeshStandardMaterial({ map: texture("castle/" + k), vertexColors: true, roughness: 0.94, color: new T.Color(tone, tone, tone * 1.03) });
  const plain = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), lamp = new T.MeshBasicMaterial({ vertexColors: true });
  const group = m.build({ planks: look("planks", 3.4), timber: look("timber", 2.6), slates: look("slates", 1.7), rubble: look("rubble", 1.3), cloth: plain, plain, trim: plain, lamp }, (mesh) => {
    const at = mesh.geometry.attributes.position, p = V(); for (let i = 0; i < at.count; i++) { crooked(p.fromBufferAttribute(at, i)); at.setXYZ(i, p.x, p.y, p.z); }
    mesh.castShadow = mesh.receiveShadow = mesh.name !== "lamp"; mesh.matrixAutoUpdate = true; mesh.updateMatrix();
  });
  return { group, lamp };
}
// What is left of the fence, a warning, and trees that did not live.
function yard(m) {
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU, r = 12.5 + 1.2 * sin(a * 3), u = sin(a) * r, v = cos(a) * r; if (Math.abs(a - 0.03) < 0.16 || a > TAU - 0.12 || range(0, 1) < 0.16) continue;
    const [x, z] = out(u, v), y = height(x, z); m.at(x, y, z, YAW + a, () => { m.box("timber", 0x6a6258, 0, 0.55, 0, 0.11, 1.5, 0.11); if (range(0, 1) > 0.2) m.at(0.8, range(0.55, 0.95), 0.05, 0, () => m.box("planks", 0x7d776c, 0, 0, 0, 1.85, 0.14, 0.04), 1, 0, range(-0.3, 0.3)); if (range(0, 1) > 0.4) m.at(0.8, 0.35, 0.05, 0, () => m.box("planks", 0x6e685f, 0, 0, 0, 1.8, 0.13, 0.04), 1, 0, range(-0.2, 0.2)); }, 1, range(-0.2, 0.2), range(-0.16, 0.16));
  }
  const [x, z] = out(2.6, 13); m.at(x, height(x, z), z, YAW, () => { m.box("timber", 0x6a6258, 0, 0.8, 0, 0.12, 1.9, 0.12); m.at(0, 1.45, 0.09, 0, () => m.box("planks", 0x8f8a80, 0, 0, 0, 1.5, 0.62, 0.05), 1, 0, -0.12); }, 1, -0.05, 0.08);
  for (const [u, v, s] of [[-9.5, 6, 1], [8.4, -7.5, 1.25], [-10.5, -6.5, 0.85], [10.4, 5.4, 0.8]]) {
    const [x, z] = out(u, v);
    const grow = (a, d, l, r, n) => { const e = a.clone().addScaledVector(d, l), q = d.clone().add(V(range(-0.25, 0.25), range(-0.1, 0.2), range(-0.25, 0.25))).normalize(), f = e.clone().addScaledVector(q, l * 0.8); m.beam("timber", 0x4c4640, a.toArray(), e.toArray(), r * 2); m.beam("timber", 0x4c4640, e.toArray(), f.toArray(), r * 1.5); if (n) for (let i = 0; i < 3; i++) grow(i ? e : f, q.clone().multiplyScalar(0.6).add(V(range(-1, 1), range(0.05, 0.75), range(-1, 1))).normalize(), l * range(0.55, 0.8), r * 0.62, n - 1); };
    grow(V(x, height(x, z) - 0.2, z), V(0.1, 1, 0.05).normalize(), 1.7 * s, 0.17 * s, 3);
    block(x, z, 0.4, 0.4, height(x, z) - 1, 5);
  }
}
const sign_ = () => { const c = document.createElement("canvas"); c.width = 256; c.height = 100; const g = c.getContext("2d"); g.fillStyle = "#3a0f0c"; g.font = "bold 58px Georgia,serif"; g.textAlign = "center"; g.fillText("KEEP OUT", 128, 48); g.font = "italic 26px Georgia,serif"; g.fillText("it is not empty", 128, 84); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

export function shriekingShack() {
  const root = new T.Group(), calls = []; root.name = "Shrieking Shack"; scene.add(root); root.visible = false;
  let lamp = null;
  function raise() {
    seeded(3313, () => {
      const base = Math.min(...[[-4, -3], [4, -3], [4, 3], [-4, 3], [-6.8, -2], [0, 5.5]].map(([u, v]) => height(...out(u, v)))) + 0.25, made = house(); lamp = made.lamp;
      made.group.position.set(X, base, Z); made.group.rotation.y = YAW; root.add(made.group);
      const m = new Mason(SCALE); yard(m); const mats = Object.fromEntries(made.group.children.map((o) => [o.name, o.material])), rest = m.build(mats); rest.traverse((o) => { o.castShadow = o.receiveShadow = true; }); root.add(rest);
      const board = new T.Mesh(new T.PlaneGeometry(1.36, 0.53), new T.MeshLambertMaterial({ map: sign_(), transparent: true })), [x, z] = out(2.6, 13); board.position.set(x - 0.02, height(x, z) + 1.44, z); board.rotation.set(0, YAW, -0.12, "YXZ"); board.translateZ(0.13); board.translateX(0.06); root.add(board);
    });
  }
  const base = height(X, Z);
  for (const [u, v, w, d, h] of [[0, 0, 8.6, 7, 9], [-5.6, -0.5, 2.9, 3.5, 10]]) block(...out(u, v), w, d, base - 2, h + 2, YAW);
  for (const s of [-1.55, 1.55]) block(...out(0.35 + s, 5.35), 0.25, 0.25, base - 1, 4, YAW);

  // ---- the werewolf
  const wolf = flock("werewolf", { room: 1, shadow: true, near: [18, 46], far: 170, dark: 0.75, material: { roughness: 0.95, emissiveIntensity: 1.6 } });
  const act = acting("Stand"), at = V(), me = { x: 0, z: 0, yaw: 0, pace: 0, mode: "gone", until: 0, away: 0, a: 0, howled: 0, shot: -99 };
  const facing = (want, dt, k) => { const d = want - me.yaw; me.yaw += atan2(sin(d), cos(d)) * (1 - exp(-dt * k)); };
  function mode(name, secs) { me.mode = name; me.until = clock.value + secs; }
  function goTo(x, z, pace, dt, turn = 3) {
    // Round the house, never through it.
    let dx = x - me.x, dz = z - me.z; const d = hypot(dx, dz) || 1, hx = me.x - X, hz = me.z - Z, r = hypot(hx, hz) || 1;
    dx /= d; dz /= d; const press = max(0, 1 - (r - 7.5) / 3.5); if (press > 0) { const side = sign(hx * dz - hz * dx) || 1; dx += (hx / r) * press * 1.4 + (hz / r) * -side * press; dz += (hz / r) * press * 1.4 + (hx / r) * side * press; }
    me.pace += (pace - me.pace) * (1 - exp(-dt * 3)); facing(atan2(dx, dz), dt, turn);
    me.x += sin(me.yaw) * me.pace * dt; me.z += cos(me.yaw) * me.pace * dt; return d;
  }
  function prowl(dt, p, t) {
    const d = hypot(p.x - me.x, p.z - me.z), low = p.y - height(p.x, p.z) < 9 && !p.ride;
    const left = me.until - t;
    if (me.mode === "gone") {
      if (left > 0) return;
      // Out of the dark behind the house, away from the visitor.
      const a = atan2(X - p.x, Z - p.z) + (random() - 0.5); me.a = a; me.x = X + sin(a) * 24; me.z = Z + cos(a) * 24; me.yaw = a + PI; me.pace = 1.4; mode("walk", 14 + random() * 8);
    } else if (me.mode === "walk") {
      me.a += dt * 0.11; const r = 15 + 3 * sin(t * 0.13); goTo(X + sin(me.a) * r, Z + cos(me.a) * r, 1.45, dt); play(act, "Walk", dt, me.pace / 1.33, 0.4);
      if (low && d < 17) { mode("snarl", 2.6); calls.push({ x: me.x, y: base + 1.6, z: me.z, kind: "snarl" }); }
      else if (left < 0) { mode("howl", 5); me.howled = 0; }
    } else if (me.mode === "howl") {
      me.pace = 0; play(act, "Howl", dt, 1, 0.5); if (!me.howled && left < 4.1) { me.howled = 1; calls.push({ x: me.x, y: base + 2, z: me.z, kind: "howl" }); }
      if (left < 0) mode(random() < 0.4 ? "stand" : "walk", 6 + random() * 14);
    } else if (me.mode === "stand") {
      me.pace = 0; play(act, "Stand", dt, 1, 0.5); if (d < 60) facing(atan2(p.x - me.x, p.z - me.z), dt, 1.4);
      if (low && d < 17) { mode("snarl", 2.6); calls.push({ x: me.x, y: base + 1.6, z: me.z, kind: "snarl" }); } else if (left < 0) mode("walk", 16);
    } else if (me.mode === "snarl") {
      me.pace = 0; facing(atan2(p.x - me.x, p.z - me.z), dt, 5); play(act, "Snarl", dt, 1, 0.2);
      if (left < 0) { me.went = { x: p.x, z: p.z }; me.miss = random() < 0.5 ? -1 : 1; mode("rush", 5); }
    } else if (me.mode === "rush") {
      // Straight at the visitor and, at the last, past them.
      const a = atan2(me.went.x - me.x, me.went.z - me.z); if (hypot(me.went.x - me.x, me.went.z - me.z) > 3 && left > 2.5) goTo(me.went.x + cos(a) * 1.9 * me.miss, me.went.z - sin(a) * 1.9 * me.miss, 8, dt, 6);
      else { if (left > 2.5) { me.until = t + 2.4; calls.push({ x: me.x, y: base + 1.5, z: me.z, kind: "snarl" }); } goTo(me.x + sin(me.yaw) * 9, me.z + cos(me.yaw) * 9, 9, dt, 1); }
      play(act, "Run", dt, max(0.7, me.pace / 7.6), 0.2); if (left < 0) flee(p, t);
    } else if (me.mode === "flee") {
      goTo(me.far[0], me.far[1], 9.5, dt, 4); play(act, "Run", dt, max(0.7, me.pace / 7.6), 0.2);
      if (left < 0 || d > 75) mode("gone", 25 + random() * 20);
    }
    // A spell that lands close by sends it off.
    if (struck.t !== me.shot) { me.shot = struck.t; if (hypot(struck.x - me.x, struck.z - me.z) < 4 && me.mode !== "gone") { calls.push({ x: me.x, y: base + 1.5, z: me.z, kind: "snarl" }); flee(p, t); } }
    if (me.mode === "gone") return;
    // The slope is felt over the length of its stride.
    const c = me.mode === "rush" || me.mode === "flee" ? 0.55 : 0, slope = c ? atan2(height(me.x - sin(me.yaw), me.z - cos(me.yaw)) - height(me.x + sin(me.yaw), me.z + cos(me.yaw)), 2) : 0;
    wolf.put(at.set(me.x, height(me.x, me.z), me.z), slope * c * 1.8, me.yaw, 0, 1, act);
  }
  function flee(p, t) { const a = atan2(me.x - p.x, me.z - p.z); me.far = [me.x + sin(a) * 90, me.z + cos(a) * 90]; mode("flee", 9); }
  let creak = 4;
  return {
    root, calls, me, mode, porch,
    update(dt, p) {
      const t = clock.value, d = hypot(p.x - X, p.z - Z), moon = fullMoon();
      root.visible = d < 620;
      if (d < 700 && !lamp) raise();
      if (lamp) { const f = 0.75 + 0.18 * sin(t * 7.3) * sin(t * 3.1) + 0.1 * sin(t * 17); lamp.color.setScalar((p.hour > 18 || p.hour < 7 ? 1.1 : 0.32) * f); }
      wolf.clear();
      if (d < 190 && moon && p.y > 0) { if (wolf.wake()) prowl(min(dt, 0.1), p, t); } else if (me.mode !== "gone") mode("gone", 4);
      wolf.done();
      // The old house is never quite quiet.
      if (d < 45 && t > creak) { creak = t + 4 + random() * 9; const [x, z] = out((random() - 0.5) * 7, (random() - 0.5) * 6); calls.push({ x, y: base + 2 + random() * 4, z, kind: moon && random() < 0.5 ? "scratch" : "creak" }); }
    },
  };
}
