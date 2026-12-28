// The way under the Whomping Willow: a long low tunnel through the roots, and the rooms of
// the Shrieking Shack at the far end. They are drawn as rooms of the castle are, a long way
// below it, and are only ever reached by stepping through.
import * as T from "three";
import { Room, PALE } from "./Room";
import { clock } from "../kit";
import { fullMoon } from "../season";
import { shell, flat, deck, wall, add } from "./Frame";
import { bench, chair, solidAt, table } from "./Props";
import { shack, willow } from "../world/layout";
import { porch } from "../world/Shack";
import { warp } from "./Doorway";
import { height } from "../land";

const { sin, cos, PI, abs, hypot, atan2, min, max, random } = Math, V = (x, y, z) => new T.Vector3(x, y, z), Y = 30;
export const calls = [];
let seed = 5; const chance = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
const EARTH = [0xb89a80, 0xa88a72, 0xc2a48a, 0x9c8068];

const curve = new T.CatmullRomCurve3([[-190, -118], [-201, -119.5], [-211, -127], [-216, -139], [-227, -147], [-240, -146], [-250, -138], [-263, -137], [-272, -145], [-275, -156]].map(([x, z], i) => V(x, Y - 1.1 * sin(i * 0.9), z)));
const N = 92, line = curve.getSpacedPoints(N);
export function burrow() {
  const lo = [-282, Y - 3, -166], hi = [-184, Y + 5, -110];
  const room = new Room("Tunnel", { place: "Beneath the Whomping Willow", lo, hi, sees: [], open: () => false, gloom: [0.15, 0.12, 0.095] }); room.free = true;
  const { m } = room, rings = line.map((p, i) => {
    const q = line[min(N, i + 1)], o = line[max(0, i - 1)], a = atan2(q.x - o.x, q.z - o.z), wide = 2.05 + 0.2 * sin(i * 0.7) + 0.22 * sin(i * 0.31 + 2), tall = 3.05 + 0.3 * sin(i * 0.53 + 1);
    // From the floor on one side, over the top, to the floor on the other, and back underfoot.
    const row = Array.from({ length: 10 }, (_, k) => { const b = (k / 9) * PI, w = k % 9 ? chance(-0.14, 0.14) : 0, u = -cos(b) * (wide + w), y = sin(b) ** 0.7 * (tall + w) - (k % 9 ? 0 : 0.12); return V(p.x + cos(a) * u, p.y + y, p.z - sin(a) * u); });
    for (const u of [0.55, 0, -0.55]) row.push(V(p.x + cos(a) * u * wide, p.y + chance(-0.03, 0.02) - 0.02, p.z - sin(a) * u * wide)); row.push(row[0]);
    return { row, a, p, wide, tall };
  });
  for (let i = 0; i < N; i++) for (let k = 0; k < 13; k++) { const a = rings[i].row, b = rings[i + 1].row; m.quad("earth", EARTH[Math.floor(chance(0, 4))], a[k], a[k + 1], b[k + 1], b[k]); }
  for (const e of [0, N]) { const { row, p } = rings[e], pts = row.slice(0, 10); m.poly("earth", 0x5a4636, e ? pts.reverse() : pts, V(0, 0, 0).subVectors(line[e ? N - 1 : 1], p).normalize()); }
  // Roots: along the walls, across the roof and hanging down, thickest under the tree.
  for (let i = 0; i < 150; i++) {
    const k = Math.floor(chance() ** 1.7 * (N - 2)), { row } = rings[k], j = Math.floor(chance(1, 9)), n = 2 + Math.floor(chance(0, 4)), r = chance(0.025, 0.1) * (1.4 - k / N); let from = row[j].clone();
    for (let s = 1; s <= n && k + s < N; s++) { const to = rings[k + s].row[max(1, min(8, j + Math.round(chance(-1, 1))))].clone().lerp(rings[k + s].p.clone().setY(rings[k + s].p.y + 1.3), chance(0.02, 0.1)); m.beam("timber", 0x8a7360, from.toArray(), to.toArray(), r * (1 - s / (n + 2)) * 2); from = to; }
    if (i % 2) { const top = row[Math.floor(chance(3, 7))], a = top.clone(); let b = a.clone(); const long = chance(0.25, 0.8); for (let s = 0; s < 3; s++) { const c = b.clone().add(V(chance(-0.1, 0.1), -long / 3, chance(-0.1, 0.1))); m.beam("timber", 0x75604e, b.toArray(), c.toArray(), 0.028 * (1 - s * 0.28)); b = c; } }
  }
  // Props to hold the roof, lanterns on some, stones, and scratches that no root made.
  for (let i = 9; i < N - 4; i += 11) {
    const { p, a, wide, tall } = rings[i], c = cos(a), s = sin(a), q = (u, y, f = 0) => [p.x + c * u + s * f, p.y + y, p.z - s * u + c * f], w = wide - 0.16, h = tall - 0.42;
    for (const e of [-1, 1]) m.beam("timber", 0xa08a74, q(e * w, -0.1), q(e * (w - 0.12), h), 0.17); m.beam("timber", 0xa08a74, q(-w - 0.1, h + 0.06), q(w + 0.1, h + 0.1), 0.2);
    if ((i - 9) % 22 === 0 || i > 80) { const [x, y, z] = q(w - 0.42, h - 0.42, 0.05); m.beam("plain", 0x1d1b1c, [x, y + 0.2, z], [x, h + p.y, z], 0.015).lathe("gilt", 0x6a4a28, x, y - 0.16, z, [[0.1, 0], [0.11, 0.03], [0.03, 0.05]], 8).lathe("gilt", 0x6a4a28, x, y + 0.14, z, [[0.12, 0], [0.03, 0.09]], 8); room.flame(x, y, z, 0.1, 13, [1, 0.6, 0.3]); }
  }
  for (let i = 0; i < 70; i++) { const { p, a, wide } = rings[Math.floor(chance(1, N))], u = (chance() < 0.5 ? -1 : 1) * wide * chance(0.72, 0.98), r = chance(0.06, 0.26); m.at(p.x + cos(a) * u, p.y + r * 0.2, p.z - sin(a) * u, chance(0, 6), () => m.ball("rubble", 0x9a8c80, 0, 0, 0, r * 2, r * 1.3, r * 1.7, 6)); }
  for (let i = 60; i < N - 3; i += 7) { const { row } = rings[i], b = rings[i + 1].row, j = i % 2 ? 1 : 7; for (let k = 0; k < 4; k++) { const f = k * 0.22, A = row[j].clone().lerp(b[j], f), B = row[j + 1].clone().lerp(b[j + 1], f + 0.25), c = rings[i].p.clone().setY(rings[i].p.y + 1.2); m.beam("cloth", 0x1c130e, A.lerp(c, 0.045).toArray(), B.lerp(c, 0.045).toArray(), 0.03, 0.02); } }
  // Light from above at the first end; a few steps up to a trapdoor at the last.
  const first = line[0], last = line[N]; room.sun(first.x + 1, first.y + 2.4, first.z, 7);
  for (let i = 0; i < 5; i++) { const p = line[N - 6 + i], a = rings[N - 6 + i].a; m.at(p.x, p.y + 0.02, p.z, a, () => m.box("planks", 0xb09a84, 0, 0.03, 0, 1.5, 0.07, 0.5)); } room.flame(last.x + 0.9, last.y + 1.6, last.z + 1.6, 0.1, 5, [1, 0.6, 0.3]);
  // Its floor follows the line, and its sides hold.
  const near = (x, z) => { let best = 1e9, y = 0, i = 0; line.forEach((p, k) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; i = k; } }); const p = line[i], q = line[min(N, i + 1)], o = line[max(0, i - 1)], r = rings[i], f = max(-1, min(1, ((x - p.x) * (q.x - o.x) + (z - p.z) * (q.z - o.z)) / ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 + (p.x - o.x) ** 2 + (p.z - o.z) ** 2 || 1))); y = p.y + (f > 0 ? (q.y - p.y) * f : (p.y - o.y) * f); return [Math.sqrt(best), y, r]; };
  deck([lo[0], hi[0], lo[2], hi[2]], (x, z) => { const [d, y] = near(x, z); return d < 2.6 ? y : -Infinity; });
  // The higher up, the narrower.
  add({ y0: Y - 4, y1: Y + 7, hit(x, z, r, h) { const [d, y, q] = near(x, z), k = max(0, min(1, (h - y + 0.12) / (q.tall - 0.1))); return d > (q.wide - 0.12) * Math.sqrt(1 - k ** 2.86) - r; } }, [lo[0], hi[0], lo[2], hi[2]]);
  for (const e of [0, N]) { const { p, a } = rings[e], s = e ? 1 : -1; wall(p.x + sin(a) * s * 0.75, p.z + cos(a) * s * 0.75, 5, 0.6, Y - 4, Y + 5, a); }
  let drip = 0;
  room.updates.push((dt, p, t) => { if (t > drip) { drip = t + 1.6 + random() * 5; const q = line[Math.floor(random() * N)]; calls.push({ x: q.x, y: q.y, z: q.z, kind: "drip" }); } });
  return room;
}

// Inside the house: one big room, wrecked, under a gallery nobody can reach any more.
const SX = -322, SZ = -196, W = 4.6, D = 3.9, TOP = 5.6;
export function shackRoom() {
  const x0 = SX - W, x1 = SX + W, z0 = SZ - D, z1 = SZ + D, GREY = 0x9a8f84;
  const room = new Room("Shack", { place: "Inside the Shrieking Shack", lo: [x0, Y, z0], hi: [x1, Y + TOP, z1], sees: [], open: () => false, gloom: [0.13, 0.12, 0.125] }); room.free = true;
  const { m } = room, holes = [["w", -1.6, 1.1, 1.1, 1.5], ["w", 1.7, 1.1, 1.1, 1.5], ["n", -2.6, 1.1, 1.2, 1.5], ["n", 2.4, 1.1, 1.2, 1.5], ["e", 0.6, 1.1, 1.1, 1.5]];
  const by = (s) => holes.filter((h) => h[0] === s).map(([, at, y, w, h]) => ({ at: (s === "n" ? SX : SZ) + at, y: Y + y, w, h, deep: 0.25 }));
  m.chamber("planks", 0x8d8078, x0, x1, z0, z1, Y, Y + TOP, { n: by("n"), w: by("w"), e: by("e"), s: [{ at: SX - 1.6, y: Y, w: 1.3, h: 2.3, deep: 0.3 }] });
  m.slab("planks", 0xa09488, x0 - 0.3, x1 + 0.3, Y - 0.2, Y, z0 - 0.3, z1 + 0.3, "dlrbf").slab("planks", 0x5f564e, x0, x1, Y + TOP, Y + TOP + 0.1, z0, z1, "ulrbf");
  for (let i = 0; i < 6; i++) m.beam("timber", 0x82756a, [x0 + 0.8 + i * 1.6, Y + TOP - 0.14, z0], [x0 + 0.8 + i * 1.6, Y + TOP - 0.2 - (i === 3 ? 0.35 : 0), z1], 0.2, 0.24);
  // Panels to the height of the elbow, wallpaper gone to ribbons.
  for (const [ax, az, bx, bz] of [[x0, z0 + 0.04, x1, z0 + 0.04], [x0 + 0.04, z0, x0 + 0.04, z1], [x1 - 0.04, z0, x1 - 0.04, z1]]) m.beam("timber", 0x6e6259, [ax, Y + 0.98, az], [bx, Y + 0.98, bz], 0.09, 0.09);
  for (let i = 0; i < 26; i++) { const side = i % 3, a = chance(-0.94, 0.94), w = chance(0.25, 0.6), h = chance(0.5, 1.9), y = Y + TOP - chance(0.1, 0.7), c = [0x5a6a5c, 0x4e5f56, 0x66705c][i % 3], lean = chance(0.02, 0.22); const place = side === 0 ? [SX + a * W, z0 + 0.03, 0] : side === 1 ? [x0 + 0.03, SZ + a * D, PI / 2] : [x1 - 0.03, SZ + a * D, -PI / 2]; if (holes.some(([s, q, , ww]) => s === ["n", "w", "e"][side] && abs(q - a * (side ? D : W)) < ww / 2 + w / 2)) continue; m.at(place[0], y, place[1], place[2], () => m.poly("cloth", c, [V(-w / 2, 0, 0), V(-w / 2 + chance(0, 0.1), -h, lean), V(w / 2 - chance(0, 0.15), -h * chance(0.7, 1), lean * 0.6), V(w / 2, 0, 0)])); }
  // Boards over the windows, with the light in blades between them.
  for (const [s, at, y, w, h] of holes) {
    const [x, z, yaw] = s === "n" ? [SX + at, z0 - 0.06, 0] : s === "w" ? [x0 - 0.06, SZ + at, PI / 2] : [x1 + 0.06, SZ + at, -PI / 2];
    m.at(x, Y + y, z, yaw, () => { m.at(0, 0, -0.16, 0, () => m.pane("glass", 0xffffff, w, h, 0, false)); for (let i = 0; i < 4; i++) m.at(chance(-0.06, 0.06), 0.18 + i * 0.38, 0.05, 0, () => m.box("planks", 0x8d8074, 0, 0, 0, w + 0.3, 0.27, 0.04), 1, 0, chance(-0.14, 0.14)); });
    room.sun(x + sin(yaw) * 0.8, Y + y + 0.7, z + cos(yaw) * 0.8, 6);
  }
  // Four-poster, slashed; the piano; what is left of the chairs.
  m.at(x1 - 1.35, Y, z0 + 1.5, 0, () => {
    m.box("timber", 0x8a6a50, 0, 0.36, 0, 1.75, 0.2, 2.3).box("timber", 0x7a5c44, 0, 0.8, -1.12, 1.75, 1.2, 0.09).at(0, 0.58, 0.05, 0, () => m.box("cloth", 0x6a5a56, 0, 0, 0, 1.62, 0.24, 2.1), 1, 0.03, 0.02);
    for (const [u, v, h] of [[-0.84, -1.1, 2.5], [0.84, -1.1, 2.45], [-0.84, 1.1, 1.35], [0.84, 1.1, 2.4]]) m.box("timber", 0x8a6a50, u, h / 2, v, 0.12, h, 0.12);
    m.beam("timber", 0x8a6a50, [0.84, 2.4, 1.1], [0.84, 2.45, -1.1], 0.08).beam("timber", 0x8a6a50, [0.84, 2.45, -1.1], [-0.84, 2.5, -1.1], 0.08).beam("timber", 0x8a6a50, [-0.84, 2.5, -1.1], [-0.6, 0.75, 0.9], 0.08);
    for (let i = 0; i < 7; i++) { const u = -0.8 + i * 0.27, l = 0.5 + 1.1 * abs(sin(i * 2.3)); m.poly("cloth", 0x5c2226, [V(u, 2.42, -1.03), V(u + 0.02, 2.42 - l, -0.98 + 0.05 * sin(i)), V(u + 0.17, 2.42 - l * 0.8, -1), V(u + 0.24, 2.42, -1.03)]); }
    for (let i = 0; i < 4; i++) m.box("cloth", 0x2a1f1d, -0.4 + i * 0.13, 0.712, 0.2 + 0.05 * i, 0.03, 0.012, 1);
  });
  solidAt(x1 - 1.35, Y, z0 + 1.5, 1.9, 1, 2.4);
  m.at(x0 + 1, Y, z1 - 1.6, PI / 2, () => { m.box("timber", 0x5a4234, 0, 0.62, 0, 1.6, 1.24, 0.55).box("timber", 0x4a362a, 0, 0.72, 0.4, 1.6, 0.08, 0.34); for (let i = 0; i < 21; i++) if (i % 7 !== 4 && i !== 12) m.box("cloth", 0xd8ccb0, -0.72 + i * 0.072, 0.775, 0.42, 0.062, 0.03, 0.26); for (let i = 0; i < 4; i++) m.beam("cloth", 0x1a100c, [-0.5 + i * 0.12, 1.12, 0.285], [-0.2 + i * 0.12, 0.85, 0.285], 0.025, 0.02); });
  solidAt(x0 + 1, Y, z1 - 1.6, 0.9, 1.3, 1.7);
  m.at(SX - 0.6, Y + 0.32, SZ - 1.6, 0.8, () => chair(m), 1, 1.35, 0.3).at(SX + 1.2, Y + 0.02, SZ + 2.3, 2.2, () => table(m, 1.5, 0.9, 0.5), 1, 0.42, 0.1); solidAt(SX + 1.2, Y, SZ + 2.3, 1.3, 0.8, 0.9, 2.2);
  for (let i = 0; i < 46; i++) m.at(SX + chance(-0.92, 0.92) * W, Y + 0.02, SZ + chance(-0.92, 0.92) * D, chance(0, 6), () => m.box(i % 3 ? "planks" : "cloth", [0x8a7a6a, 0x6a5c50, 0xb8ac98][i % 3], 0, 0, 0, chance(0.1, 0.7), 0.025, chance(0.05, 0.13)), 1, 0, chance(-0.05, 0.05));
  // Four long lines, again and again: walls, door, floor.
  for (const [x, y, z, yaw, s] of [[SX + 0.2, 1.7, z0 + 0.05, 0, 1.2], [x0 + 0.05, 2.1, SZ, PI / 2, 1], [x1 - 0.05, 1.5, SZ + 2.6, -PI / 2, 1.1], [SX + 0.5, 1.6, z1 - 0.05, PI, 1.3]]) m.at(x, Y + y, z, yaw, () => { for (let i = 0; i < 4; i++) m.beam("cloth", 0x140d0a, [-0.42 * s + i * 0.17, 0.55 * s - i * 0.04, 0], [0.05 + i * 0.17, -0.6 * s + i * 0.06, 0], 0.035, 0.02); });
  // The hatch to the tunnel, and a candle somebody left.
  const hatch = [x0 + 1.7, SZ - 2.5]; m.at(hatch[0], Y, hatch[1], 0, () => { m.box("cloth", 0x050404, 0, 0.012, 0, 1.2, 0.02, 1.2); for (const s of [-1, 1]) { m.box("timber", 0x6e6259, s * 0.65, 0.04, 0, 0.1, 0.08, 1.4); m.box("timber", 0x6e6259, 0, 0.04, s * 0.65, 1.4, 0.08, 0.1); } m.at(-0.72, 0.6, 0, 0, () => m.box("planks", 0x9a8c7e, 0, 0, 0, 0.06, 1.2, 1.15), 1, 0, 0.16); });
  m.at(SX - 0.2, Y, SZ + 0.9, 0, () => { m.tube("cloth", 0xd8d0c0, 0, 0.02, 0, 0.04, 0.13, 8); m.lathe("gilt", 0x6a4a28, 0, 0, 0, [[0.11, 0], [0.12, 0.02], [0.04, 0.03]], 10); }); room.flame(SX - 0.2, Y + 0.24, SZ + 0.9, 0.09, 11, PALE); room.flame(x1 - 0.35, Y + 1.5, SZ + 0.9 + 1.2, 0.09, 5, [1, 0.62, 0.32]);
  m.at(x1 - 0.35, Y + 1.26, SZ + 2.1, 0, () => m.box("timber", 0x6e6259, 0, -0.03, 0, 0.5, 0.05, 0.3).tube("cloth", 0xd8d0c0, 0, 0, 0, 0.035, 0.12, 8));
  // The front door, shut but for a crack.
  m.at(SX - 1.6, Y, z1 + 0.12, PI, () => { for (let i = 0; i < 4; i++) m.box("planks", 0x7a6e64, -0.49 + i * 0.325, 1.14, 0, 0.31, 2.28, 0.05); for (const y of [0.45, 1.75]) m.box("timber", 0x5a4f46, 0, y, 0.05, 1.2, 0.14, 0.05); });
  flat(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, Y); shell(x0, x1, z0, z1, Y, Y + TOP);
  // Dust, and something overhead.
  const dust = new T.InstancedMesh(new T.PlaneGeometry(0.012, 0.012), new T.MeshBasicMaterial({ color: 0xcbbfae, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }), 120), o = new T.Object3D(); room.extras.push(dust); let next = 5, shake = -9;
  room.updates.push((dt, p, t) => {
    if (t > next) { const wild = fullMoon(); next = t + (wild ? 3.5 : 7) + random() * 7; shake = t; calls.push({ x: SX + (random() - 0.5) * 7, y: Y + TOP + 1, z: SZ + (random() - 0.5) * 6, kind: wild ? (random() < 0.3 ? "snarl" : random() < 0.6 ? "scratch" : "thud") : random() < 0.75 ? "creak" : "thud" }); }
    const s = max(0, 1 - (t - shake) / 4); for (let i = 0; i < 120; i++) { const a = i * 2.399, fall = i % 2 ? ((t * 0.05 + i * 0.137) % 1) : ((t - shake) * 0.3 + i * 0.008) % 1; o.position.set(SX + W * 0.95 * sin(a * 1.7 + 0.03 * t), Y + TOP * (1 - fall), SZ + D * 0.95 * cos(a) + 0.1 * sin(t * 0.5 + i)); o.rotation.set(t + i, t * 0.7 + i, 0); o.scale.setScalar(i % 2 ? 1 : 1.7 * s + 0.001); o.updateMatrix(); dust.setMatrixAt(i, o.matrix); } dust.instanceMatrix.needsUpdate = true;
  });
  room.hatch = hatch; room.door = [SX - 1.6, z1 - 0.6];
  return room;
}
export { line as tunnel };
export const still = { until: -99 };
export function ways(inside) {
  const a = line[0], b = line[N], d0 = atan2(line[2].x - a.x, line[2].z - a.z), d1 = atan2(line[N - 2].x - b.x, line[N - 2].z - b.z);
  const root = [willow.x + 1.1, height(willow.x + 1.1, willow.z + 2.9), willow.z + 2.9, 0];
  warp(root, [a.x + sin(d0) * 0.5, a.y, a.z + cos(d0) * 0.5, d0], "Down between the roots  ·  A tunnel, going west", "Out from under the Willow", (end) => { if (end) still.until = max(still.until, clock.value + 18); return clock.value < still.until; });
  warp([b.x + sin(d1) * 0.6, b.y, b.z + cos(d1) * 0.6, d1], [inside.hatch[0] + 0.1, Y, inside.hatch[1], 0.9], "Up through a trapdoor  ·  The Shrieking Shack", "Back down into the tunnel");
  warp([inside.door[0], Y, inside.door[1], PI], [porch[0], height(...porch), porch[1], shack.yaw], "The front door gives, a little  ·  Above Hogsmeade", "Inside the Shrieking Shack");
}
