// Things the castle is furnished with. Each is drawn at the origin of the mason's place,
// facing +z, unless it says otherwise.
import * as T from "three";
import { drum, wall } from "./Frame";

const { sin, cos, PI, max, min, round } = Math;
export const STONE = 0xffffff, WOOD = 0xffffff, DARK = 0x9a8d80, IRON = 0x1d1b1c, GOLD = 0xb98a34, BRASS = 0x8c6a2c;
export const HOUSE = { Gryffindor: [0x6d0f16, 0xb9832a], Hufflepuff: [0xb98a18, 0x17130f], Ravenclaw: [0x14285e, 0x8a6a3c], Slytherin: [0x0d4028, 0x9aa4a6] };
const V = (x, y, z) => new T.Vector3(x, y, z);

export function torch(room, x, y, z, yaw, power = 7) {
  const X = x + sin(yaw) * 0.42, Z = z + cos(yaw) * 0.42;
  room.m.at(x, y - 0.55, z, yaw, (m) => m.stand("torch"));
  room.flame(X, y + 0.27, Z, 0.2, power);
}
// A tall iron candelabrum with a candle on either side of the third.
export function candles(room, x, y, z, yaw = 0, power = 3) {
  room.m.at(x, y, z, yaw, () => room.m.stand("candlestand"));
  for (const [u, h] of [[-0.215, 1.86], [0, 2.01], [0.215, 1.86]]) room.candle(x + u * Math.cos(yaw), y + h, z - u * Math.sin(yaw));
  if (power) room.lamp(x, y + 2.1, z, power);
  solidAt(x, y, z, 0.36, 1.7, 0.36);
}
// A standing iron candelabrum.
export function branch(room, x, y, z, h = 1.7, arms = 5) {
  room.m.at(x, y, z, 0, (m) => {
    m.lathe("gilt", BRASS, 0, 0, 0, [[0.24, 0], [0.22, 0.05], [0.05, 0.12], [0.03, 0.3], [0.05, h * 0.5], [0.028, h * 0.55], [0.03, h - 0.3], [0.06, h - 0.25]], 8);
    for (let i = 0; i < arms; i++) { const a = (i / arms) * PI * 2; m.beam("gilt", BRASS, [0, h - 0.3, 0], [sin(a) * 0.3, h - 0.06, cos(a) * 0.3], 0.03); room.candle(x + sin(a) * 0.3, y + h + 0.28, z + cos(a) * 0.3, 0); }
  });
  room.lamp(x, y + h + 0.4, z, 4);
}
// A ring of oak on chains, with four thick candles of its own and thinner ones between.
const THICK = [-157, -86, 17.6, 108].map((a) => (a * PI) / 180);
export function chandelier(room, x, y, z, r, drop, count = 12) {
  // Nobody reaches it, but the view keeps out of it.
  drum(x, z, r, y - 0.15, y + drop, true);
  if (r >= 1.2 || room.chairs) great(room, x, y, z, r, drop);
  else if (r > 1.6) for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.4; ring(room, x + sin(a) * r * 0.62, y + i * 0.75, z + cos(a) * r * 0.62, r * 0.52, drop - i * 0.75); }
  else ring(room, x, y, z, r, drop);
  room.lamp(x, y + 0.4, z, 5 + count * 0.8);
}
// The great one: a wheel of oak and iron with candles all round it, and more round its hub.
function great(room, x, y, z, r, drop) {
  const tall = min(1, drop / (r * 1.75)), top = r * 1.73 * tall;
  room.m.at(x, y, z, 0, (m) => m.stand("candle-ring"), V(r, r * tall, r));
  if (drop - top > 0.05) room.m.beam("plain", IRON, [x, y + top, z], [x, y + drop, z], 0.05);
  for (let i = 0; i < 24; i++) { const outer = i < 16, a = outer ? (i / 8) * PI : ((i + 0.5) / 4) * PI, q = outer ? 0.93 : 0.35; room.flame(x + sin(a) * r * q, y + (outer ? 0.76 : 0.94) * r * tall, z + cos(a) * r * q, 0.035 + 0.022 * r); }
}
function ring(room, x, y, z, r, drop) {
  const tall = min(1, drop / (r * 1.86)), top = r * 1.84 * tall;
  room.m.at(x, y, z, 0, (m) => { m.stand("chandelier"); }, V(r, r * tall, r));
  if (drop - top > 0.05) room.m.beam("plain", IRON, [x, y + top, z], [x, y + drop, z], 0.05);
  for (const [i, a] of THICK.entries()) {
    room.flame(x + sin(a) * r * 0.98, y + 0.76 * r * tall + 0.05, z + cos(a) * r * 0.98, 0.085);
    const next = THICK[(i + 1) % 4] + (i === 3 ? PI * 2 : 0);
    for (const k of [1 / 3, 2 / 3]) { const b = a + (next - a) * k; room.candle(x + sin(b) * r * 0.96, y + 0.24 * r * tall + 0.3, z + cos(b) * r * 0.96); }
  }
}
const OAK = 0xd8c8b8;
// A pair of oak doors, or one, studded and strapped with iron. `ajar` swings the leaves inwards.
export function door(m, w, h, { ajar = 0, frame = true, colour = OAK } = {}) {
  if (frame) m.frame("trim", STONE, w, h, 0.34, 0.16, true, false);
  for (const s of [-1, 1]) m.at((s * w) / 2, 0, ajar ? -0.12 : 0.05, s * ajar, () => {
    if (ajar) leaf(m, s, w, h, colour);
    else m.at(0, 0, 0, s > 0 ? 0 : PI, () => m.stand("leaf", colour === OAK ? undefined : [colour, 0.4]), new T.Vector3(w / 2, h, 1));
  });
}
// One leaf, hung from its hinge at the origin.
function leaf(m, s, w, h, colour) {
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
// An empty suit of armour, leaning on its sword.
export function armour(m, lean = 0) {
  m.box("trim", STONE, 0, 0.15, 0, 0.9, 0.3, 0.8);
  m.at(0, 0.3, 0, lean, () => m.stand("knight"));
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
export function rail(m, w, mat = "marble", h = 1.02, posts = true, on) {
  const n = Math.max(1, Math.round(w / 0.44));
  if (on) m.foot(w, 0.3, { on, reach: 0.6 });
  m.box(mat, 0xe4dccf, 0, 0.07, 0, w, 0.14, 0.3, "d").box(mat, STONE, 0, h - 0.07, 0, w, 0.14, 0.32);
  // The balusters are dim at the foot and under the hand rail, where dust lies and light does not.
  m.shaded((p) => 1 - 0.5 * Math.exp(-(p.y - 0.14) * 7) - 0.45 * Math.exp((p.y - h + 0.14) * 9), () => { for (let i = 0; i < n; i++) m.lathe(mat, STONE, ((i + 0.5) / n - 0.5) * w, 0.14, 0, [[0.06, 0], [0.05, 0.1], [0.105, 0.28], [0.045, 0.56], [0.065, h - 0.28]], 5); });
  if (posts) for (const s of [-1, 1]) m.box(mat, STONE, (s * w) / 2, h * 0.55, 0, 0.42, h * 1.1, 0.42, "d").ball(mat, STONE, (s * w) / 2, h * 1.1 + 0.16, 0, 0.36);
}
// Benches and tables are set end to end to make up the length.
export function bench(m, w) { const n = max(1, round(w / 1.9)); for (let i = 0; i < n; i++) m.at(((i + 0.5) / n - 0.5) * w, 0, 0, i % 2 ? PI : 0, () => m.stand("bench"), V(w / n, 0.475, 0.42)); }
// `high`: a plain chair, or one of the taller ones for the staff.
export function chair(m, high = 1.15, dye) {
  if (dye === "tavern") return m.stand("pub-chair");
  const s = high > 2 ? V(1.22, 1.16, 1.05) : high > 1.3 ? V(1, 1.12, 1) : V(0.84, 0.86, 0.84);
  m.at(0, 0, 0.02, 0, () => m.stand("chair", dye), s);
}
// A buttoned leather armchair, or a sofa when wide.
export function armchair(m, w = 0.95, colour) {
  const dye = colour === undefined ? undefined : [colour, 0.8];
  if (w > 1.6) m.at(0, 0, 0, 0, () => m.stand("sofa", dye), V(w / 2.2, 1, 1)); else m.at(0, 0, 0, 0, () => m.stand("armchair", dye), V(w / 1.02, 1, 1));
}
export function table(m, w, d, h = 0.78) { const n = max(1, round(w / 2.2)); for (let i = 0; i < n; i++) m.at(((i + 0.5) / n - 0.5) * w, 0, 0, i % 2 ? PI : 0, () => m.stand("desk"), V(w / n, h, d)); }
export function bookcase(m, w, h, d = 0.42) {
  m.box("oak", DARK, 0, h / 2, -d / 2 + 0.03, w, h, 0.06, "b");
  m.box("oak", DARK, 0, h - 0.05, 0, w + 0.12, 0.16, d + 0.1).box("oak", DARK, 0, 0.09, 0, w + 0.06, 0.18, d + 0.06);
  for (let i = 0; i <= max(1, round(w / 2)); i++) m.box("oak", DARK, (i / max(1, round(w / 2)) - 0.5) * w, h / 2, 0, 0.08, h, d);
  // Shelves full of books, stacked and set side by side to fill the frame.
  const cols = max(1, round(w / 2)), rows = max(1, round((h - 0.3) / 1.55)), a = (w - 0.06) / cols, b = (h - 0.3) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) m.at(((i + 0.5) / cols - 0.5) * (w - 0.06), 0.18 + j * b, -0.02, 0, () => m.stand("bookcase"), V(a - 0.03, b - 0.02, d * 0.78));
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
export function rug(m, w, d, main = 0x5c1015, trim = GOLD, y = 0.015, mat = "cloth") {
  const f = (a, b, c, k) => m.quad(mat, c, V(-a, y + k, b), V(a, y + k, b), V(a, y + k, -b), V(-a, y + k, -b));
  f(w / 2, d / 2, main, 0); f(w / 2 - 0.12, d / 2 - 0.12, trim, 0.004); f(w / 2 - 0.2, d / 2 - 0.2, main, 0.008);
}
