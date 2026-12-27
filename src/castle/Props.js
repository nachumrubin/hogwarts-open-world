// Things the castle is furnished with. Each is drawn at the origin of the mason's place,
// facing +z, unless it says otherwise.
import * as T from "three";
import { wall } from "./Frame";

const { sin, cos, PI } = Math;
export const STONE = 0xffffff, WOOD = 0xffffff, DARK = 0x9a8d80, IRON = 0x1d1b1c, GOLD = 0xb98a34, BRASS = 0x8c6a2c;
export const HOUSE = { Gryffindor: [0x6d0f16, 0xb9832a], Hufflepuff: [0xb98a18, 0x17130f], Ravenclaw: [0x14285e, 0x8a6a3c], Slytherin: [0x0d4028, 0x9aa4a6] };
const V = (x, y, z) => new T.Vector3(x, y, z);

export function torch(room, x, y, z, yaw, power = 7) {
  const X = x + sin(yaw) * 0.42, Z = z + cos(yaw) * 0.42;
  room.m.at(x, y, z, yaw, (m) => {
    m.box("plain", IRON, 0, -0.1, 0.03, 0.16, 0.5, 0.05).beam("plain", IRON, [0, -0.22, 0.04], [0, 0.02, 0.4], 0.045);
    m.lathe("plain", IRON, 0, 0, 0.42, [[0.02, -0.3], [0.06, -0.05], [0.15, 0.1], [0.17, 0.14], [0.12, 0.12]], 8);
  });
  room.flame(X, y + 0.27, Z, 0.2, power);
}
// A standing iron candelabrum.
export function branch(room, x, y, z, h = 1.7, arms = 5) {
  room.m.at(x, y, z, 0, (m) => {
    m.lathe("gilt", BRASS, 0, 0, 0, [[0.24, 0], [0.22, 0.05], [0.05, 0.12], [0.03, 0.3], [0.05, h * 0.5], [0.028, h * 0.55], [0.03, h - 0.3], [0.06, h - 0.25]], 8);
    for (let i = 0; i < arms; i++) { const a = (i / arms) * PI * 2; m.beam("gilt", BRASS, [0, h - 0.3, 0], [sin(a) * 0.3, h - 0.06, cos(a) * 0.3], 0.03); room.candle(x + sin(a) * 0.3, y + h + 0.28, z + cos(a) * 0.3, 0); }
  });
  room.lamp(x, y + h + 0.4, z, 4);
}
export function chandelier(room, x, y, z, r, drop, count = 12) {
  room.m.at(x, y, z, 0, (m) => {
    m.lathe("plain", IRON, 0, 0, 0, [[r, 0], [r + 0.05, 0.06], [r, 0.12], [r - 0.05, 0.06], [r, 0]], 24);
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; m.beam("plain", IRON, [sin(a) * r, 0.06, cos(a) * r], [0, r * 0.9, 0], 0.035); }
    m.beam("plain", IRON, [0, r * 0.9, 0], [0, drop, 0], 0.05);
  });
  for (let i = 0; i < count; i++) { const a = (i / count) * PI * 2; room.candle(x + sin(a) * r, y + 0.45, z + cos(a) * r); }
  room.lamp(x, y + 0.4, z, 5 + count * 0.8);
}
// A pair of oak doors, or one, studded and strapped with iron. `ajar` swings the leaves inwards.
export function door(m, w, h, { ajar = 0, frame = true, colour = 0xd8c8b8 } = {}) {
  if (frame) m.frame("trim", STONE, w, h, 0.34, 0.16, true, false);
  for (const s of [-1, 1]) m.at((s * w) / 2, 0, -0.12, s * ajar, () => leaf(m, s, w, h, colour));
}
// One leaf, hung from its hinge at the origin.
export function leaf(m, s, w, h, colour = 0xd8c8b8) {
  // The top of each leaf follows the arch.
  const n = 7, a = w / 2;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = -s * a * u, k = 1 - (1 - u) ** 2, top = h - 0.86 * w * (1 - Math.sqrt(k)) - 0.03;
    m.box("oak", i % 2 ? colour : 0xc4b2a0, x, top / 2, 0, a / n - 0.012, top, 0.13);
  }
  for (const y of [0.16, 0.5, 0.8]) m.box("plain", IRON, -s * a * 0.46, h * y * 0.75, 0, a * 0.88, 0.1, 0.17);
  for (const y of [0.16, 0.5, 0.8]) for (let i = 0; i < 4; i++) m.ball("plain", 0x343032, -s * a * (0.12 + i * 0.23), h * y * 0.75, 0.09, 0.07, 0.07, 0.05, 5);
  m.lathe("plain", IRON, -s * a * 0.86, h * 0.3, 0.1, [[0.09, -0.02], [0.11, 0], [0.09, 0.02], [0.07, 0]], 10);
}
// An empty suit of armour with a halberd.
export function armour(m, lean = 0) {
  const S = 0x8f959c, D = 0x4b4f55;
  m.box("trim", STONE, 0, 0.15, 0, 0.8, 0.3, 0.8);
  m.at(0, 0.3, 0, lean, () => {
    for (const s of [-1, 1]) {
      m.lathe("gilt", S, s * 0.13, 0, 0, [[0.07, 0], [0.075, 0.1], [0.065, 0.16], [0.085, 0.36], [0.07, 0.48], [0.095, 0.52], [0.08, 0.57], [0.11, 0.85]], 8);
      m.box("gilt", S, s * 0.13, 0.05, 0.09, 0.11, 0.09, 0.28);
      m.ball("gilt", S, s * 0.29, 1.4, 0, 0.23, 0.2, 0.24);
      m.beam("gilt", S, [s * 0.3, 1.34, 0], [s * 0.34, 1.05, 0.02], 0.1).beam("gilt", S, [s * 0.34, 1.05, 0.02], [s * 0.3, 0.92, 0.22], 0.085).ball("gilt", D, s * 0.3, 0.92, 0.24, 0.13);
    }
    m.lathe("gilt", S, 0, 0.78, 0, [[0.21, 0], [0.24, 0.05], [0.16, 0.18], [0.2, 0.34], [0.23, 0.5], [0.17, 0.66], [0.09, 0.7]], 12);
    m.lathe("gilt", S, 0, 1.47, 0, [[0.085, 0], [0.12, 0.05], [0.125, 0.18], [0.1, 0.27], [0.03, 0.32]], 12);
    m.box("plain", 0x050505, 0, 1.63, 0.115, 0.16, 0.022, 0.03);
    m.beam("gilt", S, [0, 1.76, -0.09], [0, 1.72, 0.1], 0.02, 0.05);
    m.beam("oak", WOOD, [0.31, 0, 0.27], [0.31, 2.1, 0.27], 0.035).beam("gilt", S, [0.31, 2.05, 0.27], [0.31, 2.45, 0.27], 0.03);
    m.quad("gilt", S, V(0.33, 1.85, 0.27), V(0.55, 1.78, 0.27), V(0.55, 2.12, 0.27), V(0.33, 2.02, 0.27)).quad("gilt", S, V(0.55, 1.78, 0.265), V(0.33, 1.85, 0.265), V(0.33, 2.02, 0.265), V(0.55, 2.12, 0.265));
  });
}
// A hanging with a forked foot, a gold border and a plain device.
export function banner(m, w, h, house, folds = 0.05) {
  const [main, trim] = HOUSE[house] ?? house, N = 12, z = (x, y) => folds * sin((x / w) * 15 + y * 0.4) * (0.4 + 0.6 * (-y / h));
  const P = (i, j) => { const u = i / N - 0.5, x = u * w, foot = h * (1 - 0.13 * (1 - Math.abs(u) * 2)), y = -foot * (j / 6); return V(x, y, z(x, y)); };
  for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) {
    const edge = i === 0 || i === N - 1, c = edge ? trim : main;
    m.quad("cloth", c, P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j));
  }
  m.at(0, -h * 0.4, 0.07, 0, () => {
    const S = w * 0.3, line = [[-S, S * 0.9], [-S, 0], [0, -S * 1.25], [S, 0], [S, S * 0.9]];
    m.poly("cloth", trim, line.map(([x, y]) => V(x, y, 0))).poly("cloth", main, line.map(([x, y]) => V(x * 0.84, y * 0.86 + S * 0.02, 0.012)));
    m.poly("cloth", trim, [V(-S * 0.86, S * 0.05, 0.02), V(-S * 0.5, -S * 0.42, 0.02), V(S * 0.86, S * 0.28, 0.02), V(S * 0.84, S * 0.72, 0.02)]);
  });
  m.beam("gilt", GOLD, [-w * 0.56, 0.03, 0], [w * 0.56, 0.03, 0], 0.07);
  for (const s of [-1, 1]) m.ball("gilt", GOLD, s * w * 0.58, 0.03, 0, 0.14);
}
// Turned stone rail along x from -w/2 to w/2, with a post at either end.
export function rail(m, w, mat = "marble", h = 1.02, posts = true) {
  const n = Math.max(1, Math.round(w / 0.44));
  m.box(mat, STONE, 0, 0.07, 0, w, 0.14, 0.3, "d").box(mat, STONE, 0, h - 0.07, 0, w, 0.14, 0.32);
  for (let i = 0; i < n; i++) m.lathe(mat, STONE, ((i + 0.5) / n - 0.5) * w, 0.14, 0, [[0.06, 0], [0.05, 0.1], [0.105, 0.28], [0.045, 0.56], [0.065, h - 0.28]], 5);
  if (posts) for (const s of [-1, 1]) m.box(mat, STONE, (s * w) / 2, h * 0.55, 0, 0.42, h * 1.1, 0.42, "d").ball(mat, STONE, (s * w) / 2, h * 1.1 + 0.16, 0, 0.36);
}
export function bench(m, w) { m.box("oak", DARK, 0, 0.44, 0, w, 0.07, 0.36); for (const s of [-0.47, -0.16, 0.16, 0.47]) m.box("oak", DARK, s * w, 0.2, 0, 0.1, 0.41, 0.3); }
export function chair(m, high = 1.15, colour = WOOD, seat = 0x5b1218) {
  m.box("oak", colour, 0, 0.45, 0, 0.56, 0.06, 0.52).box("cloth", seat, 0, 0.5, 0, 0.5, 0.07, 0.46);
  for (const x of [-1, 1]) { m.box("oak", colour, x * 0.25, 0.22, 0.22, 0.06, 0.44, 0.06).box("oak", colour, x * 0.25, high / 2, -0.24, 0.065, high, 0.06); m.ball("oak", colour, x * 0.25, high + 0.04, -0.24, 0.1); }
  m.box("oak", colour, 0, high - 0.16, -0.24, 0.46, 0.22, 0.045).box("oak", colour, 0, 0.8, -0.24, 0.46, 0.09, 0.04).box("cloth", seat, 0, high * 0.5 + 0.2, -0.21, 0.4, high * 0.32, 0.04);
}
// A squashy armchair, or a sofa when wide.
export function armchair(m, w = 0.95, colour = 0x6f1a1c) {
  m.box("cloth", colour, 0, 0.25, 0.02, w, 0.3, 0.8).box("cloth", colour, 0, 0.46, 0.08, w - 0.32, 0.16, 0.66);
  m.at(0, 0.38, -0.36, 0, () => { m.box("cloth", colour, 0, 0.38, 0, w - 0.06, 0.82, 0.2); m.lathe("cloth", colour, 0, 0, 0, [[0, 0]], 4); }, 1, -0.16);
  for (const s of [-1, 1]) { m.box("cloth", colour, s * (w / 2 - 0.08), 0.48, 0.04, 0.2, 0.34, 0.8); m.at(s * (w / 2 - 0.08), 0.66, -0.36, 0, () => m.lathe("cloth", colour, 0, 0, 0, [[0, 0], [0.13, 0], [0.13, 0.8], [0, 0.8]], 10), 1, PI / 2); }
  for (const x of [-1, 1]) for (const z of [-0.3, 0.34]) m.box("oak", DARK, x * (w / 2 - 0.1), 0.06, z, 0.08, 0.12, 0.08);
}
export function table(m, w, d, h = 0.78, colour = WOOD) {
  m.box("oak", colour, 0, h - 0.035, 0, w, 0.07, d);
  m.box("oak", colour, 0, h - 0.13, 0, w - 0.2, 0.12, d - 0.2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.lathe("oak", colour, x * (w / 2 - 0.13), 0, z * (d / 2 - 0.13), [[0.06, 0], [0.045, 0.08], [0.075, 0.25], [0.04, 0.45], [0.06, h - 0.1]], 7);
}
export function bookcase(m, w, h, d = 0.42, bays = Math.max(1, Math.round(w / 1.3))) {
  m.box("oak", DARK, 0, h / 2, -d / 2 + 0.03, w, h, 0.06, "b");
  m.box("oak", DARK, 0, h - 0.05, 0, w + 0.12, 0.16, d + 0.1).box("oak", DARK, 0, 0.09, 0, w + 0.06, 0.18, d + 0.06);
  for (let i = 0; i <= bays; i++) m.box("oak", DARK, (i / bays - 0.5) * w, h / 2, 0, 0.08, h, d);
  const rows = Math.floor((h - 0.3) / 0.4), up = (h - 0.3) / rows;
  for (let j = 0; j < rows; j++) {
    const y = 0.18 + j * up;
    m.box("oak", DARK, 0, y, 0, w, 0.045, d);
    // One painted strip of spines for each shelf.
    const k = (Math.abs(sin(j * 12.9 + w * 78 + h)) * 43758.5) % 1, r = Math.floor(k * 8) / 8, l = w / 5.2;
    m.quad("books", 0xffffff, V(-w / 2, y + 0.02, d * 0.3), V(w / 2, y + 0.02, d * 0.3), V(w / 2, y + up * 0.9, d * 0.3), V(-w / 2, y + up * 0.9, d * 0.3), [[k, r], [k + l, r], [k + l, r + 0.122], [k, r + 0.122]]);
  }
}
let spines;
export function bookSpines() {
  if (spines) return spines;
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#0b0706"; g.fillRect(0, 0, 1024, 1024);
  let n = 991;
  const r = (a = 1) => ((n = (n * 16807) % 2147483647) / 2147483647) * a;
  for (let j = 0; j < 8; j++) for (let x = 0; x < 1024;) {
    const w = 9 + r(15), h = 78 + r(40), y = (j + 1) * 128, hue = [8, 18, 28, 120, 215, 350, 35, 260][Math.floor(r(8))], lean = r() < 0.05 ? 0.09 : 0;
    if (r() < 0.03) { x += 14; continue; }
    g.save(); g.translate(x, y); g.rotate(-lean);
    const f = g.createLinearGradient(0, 0, w, 0), l = 13 + r(20), s = 25 + r(35);
    f.addColorStop(0, `hsl(${hue},${s}%,${l * 0.5}%)`); f.addColorStop(0.4, `hsl(${hue},${s}%,${l * 1.25}%)`); f.addColorStop(1, `hsl(${hue},${s}%,${l * 0.4}%)`);
    g.fillStyle = f; g.fillRect(0, -h, w - 1, h);
    g.fillStyle = `rgba(214,170,90,${0.25 + r(0.5)})`;
    for (const k of [0.1, 0.2, 0.82, 0.9]) if (r() < 0.7) g.fillRect(1, -h * k, w - 3, 1.6);
    if (r() < 0.5) g.fillRect(w * 0.3, -h * 0.66, w * 0.35, h * 0.3);
    g.restore(); x += w;
  }
  spines = new T.CanvasTexture(c);
  spines.colorSpace = T.SRGBColorSpace; spines.wrapS = spines.wrapT = T.RepeatWrapping; spines.anisotropy = 6;
  return spines;
}
// Solid furniture, turned with the thing it belongs to.
export const solidAt = (x, y, z, w, h, d, yaw = 0) => wall(x, z, w, d, y, y + h, yaw);
export function rug(m, w, d, main = 0x5c1015, trim = GOLD, y = 0.015) {
  const f = (a, b, c, k) => m.quad("cloth", c, V(-a, y + k, b), V(a, y + k, b), V(a, y + k, -b), V(-a, y + k, -b));
  f(w / 2, d / 2, main, 0); f(w / 2 - 0.12, d / 2 - 0.12, trim, 0.004); f(w / 2 - 0.2, d / 2 - 0.2, main, 0.008);
}
