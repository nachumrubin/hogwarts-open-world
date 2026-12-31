// The rooms behind the shop doors of Hogsmeade. Like the inside of the Shrieking Shack they
// are rooms of the castle that lie far below it, and are only reached by stepping through a door.
import * as T from "three";
import { Room, FIRE, PALE, WARM } from "./Room";
import { shell, flat, drum } from "./Frame";
import { armchair, bookcase, candles, chair, chandelier, rug, solidAt } from "./Props";
import { warp } from "./Doorway";
import { post } from "./Staff";
import { figure } from "./Served";
import { creature } from "../creatures";
import { height } from "../land";
import { clock } from "../kit";
import { SHOPS, doormat } from "../world/VillageLand";

const { sin, cos, PI, abs, hypot, min, max } = Math, V = (x, y, z) => new T.Vector3(x, y, z), Y = 30, IRON = 0x2a2626, BRASS = 0xb98a34, OAK = 0xffe8d0;
let seed = 11; const chance = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647), one = (list) => list[Math.floor(chance() * list.length * 0.9999)];
const BRIGHT = [0xc8283c, 0xe0a020, 0x2f9a4c, 0x2f6cc4, 0xd0589c, 0xdc6a1c, 0x8044b8];

// ---- Goods ---------------------------------------------------------------
// Everything stands at the origin of the mason's place. `c` is a colour, `i` which one it is.
// When a model of a thing arrives its name goes in MODELS, and it is served instead.
const MODELS = new Set("jar lollipops frog fudge bottle butterbeer cask stool round teatable teapot teacup quill ink scrolls robe cloth parcel letters perch armillary top radio gadget box_ rocket bombs till scales books".split(" "));
// How wide a place a model needs on a shelf, where that is not what its drawing needed.
const WIDE = { lollipops: 0.42, bottle: 0.4, cloth: 0.5, parcel: 0.62, radio: 0.36, gadget: 0.64, armillary: 0.42, top: 0.21, box_: 0.32, rocket: 0.42, bombs: 0.17, books: 0.38, scales: 0.52, teacup: 0.16, quill: 0.28, letters: 0.22, hat: 0.46 };
export const goods = {
  jar(m, c = one(BRIGHT)) { m.tube("cloth", c, 0, 0.01, 0, 0.07, 0.17, 9).lathe("crystal", 0xffffff, 0, 0, 0, [[0.08, 0], [0.086, 0.03], [0.086, 0.18], [0.06, 0.215]], 10).tube("gilt", BRASS, 0, 0.215, 0, 0.066, 0.03, 10); for (let i = 0; i < 7; i++) m.ball("cloth", c, 0.045 * sin(i * 2.4), 0.18, 0.045 * cos(i * 2.4), 0.045, 0.045, 0.045, 5); },
  lollipops(m) { m.tube("cloth", 0xe8dcc8, 0, 0, 0, 0.09, 0.2, 10, 0.11); for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 0.09 : 0, x = sin(a) * r, z = cos(a) * r; m.beam("cloth", 0xf2ead8, [x * 0.5, 0.1, z * 0.5], [x * 1.5, 0.46, z * 1.5], 0.012); m.at(x * 1.5, 0.5, z * 1.5, a * 0.3, () => m.ball("cloth", BRIGHT[i], 0, 0, 0, 0.12, 0.12, 0.035, 10).ball("cloth", 0xf6ead8, 0, 0, 0, 0.06, 0.06, 0.042, 8)); } },
  frog(m) { const c = 0x5a2d14; m.ball("gilt", c, 0, 0.045, 0, 0.08, 0.075, 0.11).ball("gilt", c, 0, 0.075, 0.045, 0.07, 0.055, 0.07); for (const e of [-1, 1]) m.ball("gilt", c, e * 0.022, 0.1, 0.05, 0.024).ball("gilt", c, e * 0.045, 0.03, -0.03, 0.035, 0.05, 0.085); },
  carton(m, c = one(BRIGHT)) { const h = chance(0.12, 0.2); m.box("cloth", c, 0, h / 2, 0, 0.17, h, 0.13).box("gilt", BRASS, 0, h / 2, 0, 0.175, 0.025, 0.135); },
  fudge(m) { for (let j = 0; j < 3; j++) { const r = 0.24 - j * 0.065, y = 0.04 + j * 0.17; m.tube("gilt", 0xd8d0c0, 0, y, 0, r, 0.014, 16); if (j < 2) m.tube("gilt", BRASS, 0, y, 0, 0.012, 0.17, 6); const n = 11 - j * 3; for (let i = 0; i < n; i++) m.at(sin(i / n * 2 * PI) * (r - 0.05), y + 0.035, cos(i / n * 2 * PI) * (r - 0.05), i, () => m.box("cloth", [0x8a4a22, 0xe8c4a0, 0xd88098, 0x5a2d14][(i + j) % 4], 0, 0, 0, 0.06, 0.05, 0.05)); } m.tube("gilt", BRASS, 0, 0, 0, 0.09, 0.04, 12); },
  sack(m, c) { m.lathe("cloth", 0xa88a5c, 0, 0, 0, [[0.2, 0], [0.27, 0.12], [0.25, 0.36], [0.27, 0.42], [0.22, 0.42]], 12); if (c === undefined) return m.at(0, 0.33, 0, 0, () => m.stand("sweets"), 1.02); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.2 * Math.sqrt(i / 26); m.ball("cloth", c ?? BRIGHT[i % 7], sin(a) * r, 0.42 + 0.05 * (1 - r / 0.2), cos(a) * r, 0.075, 0.06, 0.075, 6); } },
  bottle(m, c = one([0x2d4a2a, 0x5a3416, 0x3a2a4a, 0x6a1f1a, 0x2a3a4a])) { const h = chance(0.2, 0.28); m.lathe("gilt", c, 0, 0, 0, [[0, 0], [0.042, 0], [0.045, h * 0.55], [0.016, h * 0.74], [0.016, h], [0, h]], 9).box("cloth", 0xd8c8a0, 0, h * 0.3, 0.04, 0.05, 0.06, 0.014); },
  butterbeer(m) { m.tube("oak", 0xd8a878, 0, 0, 0, 0.055, 0.15, 10, 0.05); for (const y of [0.02, 0.11]) m.tube("gilt", IRON, 0, y, 0, 0.0575, 0.015, 10); m.ball("cloth", 0xf4e6c0, 0, 0.15, 0, 0.11, 0.06, 0.11, 8); for (const [a, b] of [[[0.05, 0.12, 0], [0.1, 0.11, 0]], [[0.1, 0.115, 0], [0.1, 0.045, 0]], [[0.1, 0.05, 0], [0.05, 0.04, 0]]]) m.beam("oak", 0xc89868, a, b, 0.016); },
  barrel(m) { m.lathe("oak", 0xffd8b0, 0, 0, 0, [[0, 0], [0.27, 0], [0.33, 0.22], [0.345, 0.45], [0.33, 0.68], [0.27, 0.9], [0.25, 0.88], [0, 0.88]], 14); for (const [y, r] of [[0.07, 0.295], [0.26, 0.342], [0.6, 0.345], [0.8, 0.303]]) m.tube("plain", IRON, 0, y, 0, r, 0.045, 14); },
  cask(m) { m.at(0, 0.34, -0.45, 0, () => goods.barrel(m), 0.72, PI / 2); m.beam("gilt", BRASS, [0, 0.16, 0.18], [0, 0.16, 0.3], 0.03).beam("gilt", BRASS, [0, 0.15, 0.28], [0, 0.09, 0.28], 0.024).beam("gilt", BRASS, [-0.035, 0.2, 0.25], [0.035, 0.2, 0.25], 0.016); for (const z of [-0.32, 0.05]) for (const e of [-1, 1]) m.box("oak", 0x9a7858, e * 0.17, 0.06, z, 0.12, 0.12, 0.1); },
  stool(m, c = 0xffe0c0) { m.tube("oak", c, 0, 0.62, 0, 0.19, 0.05, 12); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.78; m.beam("oak", c, [sin(a) * 0.11, 0.62, cos(a) * 0.11], [sin(a) * 0.19, 0, cos(a) * 0.19], 0.035); m.beam("oak", c, [sin(a) * 0.17, 0.2, cos(a) * 0.17], [sin(a + PI / 2) * 0.17, 0.2, cos(a + PI / 2) * 0.17], 0.02); } },
  round(m, r = 0.62) { m.lathe("oak", 0xffe4c8, 0, 0, 0, [[0.3, 0], [0.3, 0.04], [0.1, 0.12], [0.07, 0.4], [0.12, 0.7], [r, 0.71], [r, 0.77], [0, 0.77]], 18); },
  teatable(m, cloth = 0xe8a0b4) { m.lathe("cloth", cloth, 0, 0, 0, [[0.5, 0.1], [0.46, 0.4], [0.44, 0.74], [0.42, 0.76], [0, 0.765]], 20); for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI; m.ball("cloth", 0xf8ecec, sin(a) * 0.5, 0.1, cos(a) * 0.5, 0.15, 0.1, 0.05, 5); } m.lathe("cloth", 0xf6eef0, 0, 0.766, 0, [[0.3, 0], [0.29, 0.004], [0, 0.004]], 14); },
  teapot(m, c = 0xe8d4dc) { m.lathe("gilt", c, 0, 0, 0, [[0, 0], [0.05, 0], [0.085, 0.05], [0.08, 0.1], [0.045, 0.135], [0.015, 0.15], [0.014, 0.17], [0, 0.17]], 12).beam("gilt", c, [0.07, 0.06, 0], [0.14, 0.125, 0], 0.026).beam("gilt", c, [-0.07, 0.11, 0], [-0.13, 0.1, 0], 0.014).beam("gilt", c, [-0.13, 0.1, 0], [-0.08, 0.04, 0], 0.014).tube("gilt", 0xc05078, 0, 0.065, 0, 0.0865, 0.014, 12); },
  teacup(m, c = 0xf0e0e4) { m.lathe("gilt", c, 0, 0, 0, [[0, 0], [0.065, 0.006], [0.07, 0.014], [0.03, 0.012], [0.025, 0.02], [0.042, 0.07], [0.036, 0.07], [0, 0.058]], 10); },
  quill(m, c = one([0xe8e0d0, 0x9c2434, 0x2d5fa8, 0x2d7a52, 0x6a3d96, 0x4a3a2c])) { goods.ink(m, 0x1c1c26); m.at(0, 0.06, 0, chance(0, 6), () => { m.beam("cloth", 0xe8e0d0, [0, 0, 0], [0.07, 0.2, 0], 0.008); m.poly("cloth", c, [V(0.045, 0.12, 0), V(0.12, 0.2, 0.01), V(0.19, 0.42, 0), V(0.1, 0.34, -0.01), V(0.05, 0.22, 0)]); }); },
  ink(m, c = one([0x2d5fa8, 0x9c2434, 0x2d9a62, 0x7a3fc0, 0xc98a2c, 0x1c1c26])) { m.lathe("gilt", c, 0, 0, 0, [[0, 0], [0.04, 0], [0.043, 0.05], [0.018, 0.066], [0.018, 0.085], [0, 0.085]], 9); },
  scrolls(m) { for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) m.at((i - (3 - j) / 2) * 0.062, 0.03 + j * 0.054, -0.15, 0, () => m.tube("cloth", [0xe4d4a8, 0xd8c490, 0xeadcb8][(i + j) % 3], 0, 0, 0, 0.03, chance(0.27, 0.33), 8), 1, PI / 2); },
  robe(m, c = one([0x26242e, 0x4a1d5c, 0x174a3c, 0x5c1c26, 0x1d2f55]), trim = BRASS) { m.tube("oak", OAK, 0, 0, 0, 0.17, 0.03, 12).tube("oak", OAK, 0, 0, 0, 0.022, 0.3, 8); m.lathe("cloth", c, 0, 0, 0, [[0.3, 0.13], [0.24, 0.6], [0.165, 0.98], [0.2, 1.3], [0.215, 1.38], [0.09, 1.47], [0.06, 1.52]], 16); m.tube("cloth", trim, 0, 0.13, 0, 0.306, 0.04, 16).tube("cloth", trim, 0, 0.97, 0, 0.172, 0.035, 16).box("cloth", trim, 0, 0.55, 0.245, 0.03, 0.85, 0.02).ball("cloth", 0xd8c4a0, 0, 1.6, 0, 0.13, 0.17, 0.14); for (const e of [-1, 1]) m.at(e * 0.2, 1.38, 0, 0, () => m.lathe("cloth", c, 0, 0, 0, [[0.12, -0.66], [0.06, -0.2], [0.06, 0]], 8), 1, 0, e * 0.16); },
  hat(m, c = one([0x24222c, 0x3a1a4a, 0x14402f, 0x4c1820])) { m.lathe("cloth", c, 0, 0, 0, [[0.21, 0], [0.2, 0.012], [0.105, 0.02], [0.075, 0.16], [0.03, 0.31], [0, 0.35]], 14).tube("cloth", BRASS, 0, 0.022, 0, 0.107, 0.03, 14); },
  cloth(m, c = one(BRIGHT)) { m.at(0, 0.07, -0.18, 0, () => m.tube("cloth", c, 0, 0, 0, 0.07, 0.36, 10).tube("oak", OAK, 0, -0.03, 0, 0.018, 0.42, 6), 1, PI / 2); },
  parcel(m) { const w = chance(0.16, 0.34), h = chance(0.1, 0.24), d = chance(0.14, 0.26); m.box("cloth", one([0xa8824e, 0x9a7440, 0xb89460]), 0, h / 2, 0, w, h, d).box("cloth", 0xe8dcc0, 0, h / 2, 0, w + 0.004, h + 0.004, 0.012).box("cloth", 0xe8dcc0, 0, h / 2, 0, 0.012, h + 0.004, d + 0.004); },
  letters(m) { for (let i = 0; i < 6; i++) m.at(chance(-0.01, 0.01), 0.008 + i * 0.013, 0, chance(-0.15, 0.15), () => m.box("cloth", i % 2 ? 0xf0e4c6 : 0xe4d4b0, 0, 0, 0, 0.17, 0.01, 0.11)); m.ball("cloth", 0xa3201c, 0, 0.082, 0, 0.03, 0.012, 0.03, 6); },
  perch(m) { m.tube("oak", OAK, 0, 0, 0, 0.2, 0.04, 12).tube("oak", OAK, 0, 0, 0, 0.025, 1.4, 8).beam("oak", OAK, [-0.36, 1.4, 0], [0.36, 1.4, 0], 0.045); },
  armillary(m) { m.lathe("gilt", BRASS, 0, 0, 0, [[0.13, 0], [0.12, 0.025], [0.025, 0.05], [0.02, 0.16]], 12).ball("gilt", 0x3a6a8a, 0, 0.36, 0, 0.1); for (let i = 0; i < 4; i++) for (let k = 0; k < 22; k++) { const P = (a) => V(sin(a) * 0.2, cos(a) * 0.2, 0).applyEuler(new T.Euler(i * 0.55, i * 0.9, 0)).add(V(0, 0.36, 0)).toArray(); m.beam("gilt", BRASS, P(k / 22 * 2 * PI), P((k + 1) / 22 * 2 * PI), 0.012); } },
  top(m) { m.at(0, 0.015, 0, 0, () => m.lathe("gilt", 0xc8b070, 0, 0, 0, [[0, 0], [0.02, 0.02], [0.09, 0.09], [0.075, 0.12], [0.015, 0.14], [0.012, 0.2], [0, 0.2]], 12).tube("gilt", 0x9c2434, 0, 0.082, 0, 0.0925, 0.014, 12), 1, 0, 0.24); },
  radio(m) { m.box("oak", 0xa06a40, 0, 0.16, 0, 0.4, 0.32, 0.2).box("cloth", 0xc8a868, -0.07, 0.18, 0.101, 0.2, 0.2, 0.01).box("cloth", 0xffd890, 0.12, 0.23, 0.101, 0.1, 0.06, 0.01); for (const y of [0.07, 0.15]) m.ball("gilt", BRASS, 0.12, y, 0.11, 0.045, 0.045, 0.03); for (let i = 0; i < 4; i++) m.box("oak", 0x805030, -0.145 + i * 0.05, 0.18, 0.108, 0.012, 0.2, 0.01); },
  gadget(m) { m.box("oak", OAK, 0, 0.04, 0, 0.3, 0.08, 0.22); m.lathe("gilt", BRASS, -0.06, 0.08, 0, [[0.07, 0], [0.07, 0.16], [0.03, 0.2], [0.03, 0.28], [0.05, 0.3]], 10); for (const [x, y, r] of [[0.08, 0.16, 0.07], [0.12, 0.26, 0.045]]) m.at(x, y, 0.03, 0, () => { m.lathe("gilt", 0x9a7a3a, 0, 0, 0, [[0, 0], [r, 0], [r, 0.025], [0, 0.025]], 12); for (let i = 0; i < 10; i++) m.box("gilt", 0x9a7a3a, sin(i * 0.628) * r, 0.012, cos(i * 0.628) * r, 0.02, 0.022, 0.02); }, 1, PI / 2); },
  box_(m) { m.at(0, 0, 0, 0, () => { m.box("cloth", 0xc22a3a, 0, 0.12, 0, 0.24, 0.24, 0.24).box("cloth", 0xf0c040, 0, 0.12, 0, 0.246, 0.05, 0.246).at(0, 0.24, -0.12, 0, () => m.box("cloth", 0x2f6cc4, 0, 0.12, 0, 0.24, 0.24, 0.015), 1, -0.4); for (let i = 0; i < 6; i++) m.tube("gilt", BRASS, 0.012 * sin(i * 2), 0.24 + i * 0.04, 0, 0.05, 0.012, 8); m.ball("cloth", 0xf2d6b8, 0, 0.56, 0, 0.16).ball("cloth", 0xe23b4e, 0, 0.55, 0.08, 0.045); for (const e of [-1, 1]) m.beam("cloth", e > 0 ? 0x2f9a4c : 0x8044b8, [e * 0.05, 0.62, 0], [e * 0.16, 0.71, 0], 0.05).ball("gilt", BRASS, e * 0.17, 0.71, 0, 0.04); }); },
  rocket(m, c = one(BRIGHT)) { m.at(0, 0, 0, chance(0, 6), () => m.tube("cloth", c, 0, 0.3, 0, 0.034, 0.24, 8).lathe("cloth", one(BRIGHT), 0, 0.54, 0, [[0.046, 0], [0, 0.1]], 8).beam("oak", OAK, [0.03, 0, 0], [0.03, 0.5, 0], 0.01), 1, 0, chance(-0.12, 0.12)); },
  bombs(m) { for (const [x, y, z] of [[-0.075, 0.07, 0], [0.075, 0.07, 0.01], [0, 0.07, 0.13], [0, 0.18, 0.05]]) m.ball("gilt", 0x2a2a32, x, y, z, 0.14).beam("cloth", 0xd8c8a0, [x, y + 0.06, z], [x + 0.03, y + 0.12, z], 0.01); },
  till(m) { m.box("gilt", BRASS, 0, 0.1, 0, 0.4, 0.2, 0.36).at(0, 0.2, -0.03, 0, () => m.box("gilt", BRASS, 0, 0.12, -0.04, 0.38, 0.24, 0.14), 1, -0.25); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) m.ball("cloth", 0xf0e8d8, -0.14 + i * 0.056, 0.22 + j * 0.04, 0.14 - j * 0.05, 0.034, 0.02, 0.034, 6); m.box("cloth", 0xf0e8d8, 0, 0.45, -0.06, 0.26, 0.08, 0.02).beam("gilt", BRASS, [0.2, 0.16, 0.05], [0.3, 0.24, 0.05], 0.018).ball("oak", OAK, 0.31, 0.25, 0.05, 0.045); },
  scales(m) { m.lathe("gilt", BRASS, 0, 0, 0, [[0.1, 0], [0.09, 0.03], [0.015, 0.05], [0.012, 0.36]], 10).beam("gilt", BRASS, [-0.2, 0.36, 0], [0.2, 0.33, 0], 0.014); for (const [x, y] of [[-0.2, 0.36], [0.2, 0.33]]) { m.lathe("gilt", BRASS, x, y - 0.24, 0, [[0, 0], [0.05, 0.004], [0.08, 0.03]], 10); for (const e of [-1, 1]) m.beam("gilt", BRASS, [x, y, 0], [x + e * 0.075, y - 0.21, 0], 0.005); } },
  books(m) { let y = 0; for (let i = 0; i < 5; i++) { const h = chance(0.03, 0.06); m.at(0, y + h / 2, 0, chance(-0.3, 0.3), () => m.box("cloth", one([0x7a1f24, 0x1f4a3a, 0x24366e, 0x6b4420, 0x4a2660]), 0, 0, 0, 0.26, h, 0.19).box("cloth", 0xe0d2ac, 0.005, 0, 0.004, 0.255, h * 0.7, 0.19)); y += h; } },
};
export const put = (m, kind, ...more) => {
  if (kind === "tavern") { const k = (more[0] ?? 0.62) / 0.53; return m.at(0, 0, 0, 0, () => m.stand("pub-table"), V(k, 1, k)); }
  if (!goods[kind]) return m.stand(kind);
  if (!MODELS.has(kind) || (kind === "jar" && more[0])) return goods[kind](m, ...more);
  if (kind === "round") { const k = (more[0] ?? 0.62) / 0.47; return m.at(0, 0, 0, 0, () => m.stand(kind), V(k, 0.99, k)); }
  if (kind === "teatable") return m.at(0, 0, 0, 0, () => m.stand(kind), V(1.12, 1.18, 1.12));
  if (kind === "robe") return m.stand(kind, more[0] ? [more[0], 0.8] : undefined);
  return m.stand(kind);
};

// ---- Fittings ------------------------------------------------------------
// Shelves against a wall, w wide and h high, with something on every one. `fill(m, row, i)`
// sets one thing down, and says how wide a place it needs.
const tone = (c, k) => new T.Color(c).multiplyScalar(k).getHex();
function shelves(m, w, h, rows, fill, { d = 0.36, y0 = 0.12, wood } = {}) {
  // Tall ones that nobody has painted are the old dresser, two or three in a row.
  if (!wood && h > 2.4) {
    const n = Math.round(w / 1.35), a = w / n, k = h / 2.1;
    for (let j = 0; j < n; j++) m.at((j + 0.5) * a - w / 2, 0, 0.03, 0, () => {
      m.at(0, 0, 0, 0, () => m.stand("shelf"), V(a / 1.5, k, (d + 0.08) / 0.8));
      [0.13, 0.49, 0.84, 1.19, 1.5].forEach((y, r) => { for (let x = -a / 2 + 0.12, i = j; x < a / 2 - 0.12; i++) { const wide = fill(null, r, i); if (x + wide > a / 2 - 0.06) { if (x > -a / 2 + 0.13) break; } m.at(x + wide / 2, y * k, 0.03, chance(-0.12, 0.12), () => fill(m, r, i)); x += wide; } });
    });
    return;
  }
  const mat = wood ? "plain" : "oak", dark = wood ? tone(wood, 0.45) : 0xc0a890; wood ??= 0xffe4c8;
  m.box(mat, dark, 0, h / 2, -d / 2 + 0.015, w, h, 0.03, "b");
  for (const e of [-1, 1]) m.box(mat, wood, e * (w / 2 - 0.03), h / 2, 0, 0.06, h, d);
  m.box(mat, wood, 0, h + 0.03, 0.01, w + 0.1, 0.07, d + 0.06);
  const step = (h - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * step;
    m.box(mat, wood, 0, y - 0.02, 0, w - 0.1, 0.04, d);
    for (let x = -w / 2 + 0.1, i = 0; x < w / 2 - 0.12; i++) { const wide = fill(null, r, i); if (x + wide > w / 2 - 0.05) break; m.at(x + wide / 2, y, chance(-0.03, 0.05), chance(-0.12, 0.12), () => fill(m, r, i)); x += wide; }
  }
}
// The filler for a list of kinds: [kind, room it takes, ...more].
const stock = (...rows) => (m, r, i) => { const row = rows[r % rows.length], [kind, wide, ...more] = Array.isArray(row[0]) ? row[i % row.length] : row; if (m) put(m, kind, ...more.map((f) => (typeof f === "function" ? f(i) : f))); return (MODELS.has(kind) && WIDE[kind]) || wide; };
function counter(room, x, z, yaw, w, d = 0.7, wood) {
  const { m } = room;
  m.at(x, Y, z, yaw, () => { 
    if (wood) { m.box("plain", wood, 0, 0.5, 0, w, 1, d, "b"); const n = Math.round(w / 0.7); for (let i = 0; i < n; i++) m.box("plain", tone(wood, 0.78), ((i + 0.5) / n - 0.5) * w, 0.54, d / 2 + 0.004, w / n - 0.16, 0.66, 0.012).box("plain", wood, ((i + 0.5) / n - 0.5) * w, 0.54, d / 2 + 0.012, w / n - 0.26, 0.56, 0.012); }
    else { const n = max(1, Math.round(w / 1.9)); for (let i = 0; i < n; i++) m.at(((i + 0.5) / n - 0.5) * w, 0, 0, 0, () => m.stand("counter"), V(w / n, 1.065, d + 0.08)); return; }
    m.box("oak", 0xffe8d0, 0, 1.03, 0, w + 0.12, 0.07, d + 0.14).box("oak", 0xb09880, 0, 0.06, 0, w + 0.05, 0.12, d + 0.05);
  });
  solidAt(x, Y, z, w, 1.1, d, yaw);
}
function lantern(room, x, y, z, drop, power = 6, colour) {
  room.m.at(x, y, z, 0, (m) => {
    m.lathe("gilt", BRASS, 0, 0, 0, [[0.13, 0], [0.15, 0.03], [0.13, 0.06]], 8).lathe("gilt", BRASS, 0, 0.36, 0, [[0.16, 0], [0.13, 0.06], [0.03, 0.17]], 8).beam("plain", IRON, [0, 0.5, 0], [0, drop, 0], 0.018);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; m.beam("gilt", BRASS, [sin(a) * 0.13, 0.04, cos(a) * 0.13], [sin(a) * 0.14, 0.38, cos(a) * 0.14], 0.014); }
  });
  room.flame(x, y + 0.19, z, 0.1, power, colour);
}
function hearth(room, x, z, yaw, scale = 0.62) {
  const { m } = room;
  m.at(x, Y, z, yaw, () => m.stand("fireplace"), scale);
  for (const [u, s] of [[-0.3, 0.22], [0.05, 0.3], [0.34, 0.2]]) room.flame(x + (u * cos(yaw) + 0.1 * sin(yaw)) * scale / 0.62, Y + 0.42, z + (-u * sin(yaw) + 0.1 * cos(yaw)) * scale / 0.62, s);
  room.lamp(x + sin(yaw) * 1.1, Y + 0.9, z + cos(yaw) * 1.1, 15, FIRE);
  solidAt(x, Y, z, 3.6 * scale, 2.6, 1.3 * scale, yaw);
}
function framed(m, w, h, back, draw) { m.box("gilt", 0x8a6428, 0, 0, 0, w + 0.12, h + 0.12, 0.05).box("cloth", back, 0, 0, 0.02, w, h, 0.02); draw?.(); }

// ---- A room --------------------------------------------------------------
// The door is in the south wall at `door`, the shop window beside it at `win`.
const all = [];
function premises(id, place, W, D, H, { door = -1, win = 1.5, wide = 2.4, walls = ["plain", 0xe0cca8], studs = true, painted = false, dado, floor = ["planks", 0xfff0e0], beams = 0xe8d0b8, ceiling = 0xf0dcc4, gloom = [0.17, 0.125, 0.085], light = 7, title = SHOPS[id].title, at = [-415 + 24 * all.length, -238], north = null, list = all } = {}) {
  const [X, Z] = at, x0 = X - W, x1 = X + W, z0 = Z - D, z1 = Z + D;
  const room = new Room(title, { place, lo: [x0, Y, z0], hi: [x1, Y + H, z1], sees: [], open: () => false, gloom });
  Object.assign(room, { free: true, shop: id, X, Z, W, D, H, x0, x1, z0, z1, u: (a) => X + a, v: (a) => Z + a, door: [X + door, z1 - 0.62] });
  const { m } = room, sill = 0.85, tall = 1.55, holes = [{ at: X + door, y: Y, w: 1.16, h: 2.2, deep: 0.3, arch: false }];
  if (wide) holes.push({ at: X + win, y: Y + sill, w: wide, h: tall, deep: 0.45, arch: false });
  m.chamber(...walls, x0, x1, z0, z1, Y, Y + H, { s: holes, ...(north !== null && { n: [{ at: X + north, y: Y, w: 1.16, h: 2.2, deep: 0.3, arch: false }] }) });
  m.slab(...floor, x0 - 0.5, x1 + 0.5, Y - 0.2, Y, z0 - 0.3, z1 + 0.5, "dlrbf").slab("planks", ceiling, x0, x1, Y + H, Y + H + 0.1, z0, z1, "ulrbf");
  if (beams) { const n = Math.round(W * 2 / 1.5); for (let i = 0; i <= n; i++) m.beam("timber", beams, [x0 + 0.1 + (i / n) * (W * 2 - 0.2), Y + H - 0.12, z0], [x0 + 0.1 + (i / n) * (W * 2 - 0.2), Y + H - 0.12, z1], 0.19, 0.24); m.beam("timber", beams, [x0, Y + H - 0.3, Z], [x1, Y + H - 0.3, Z], 0.24, 0.26); }
  // Posts in the plaster, clear of the door and window.
  if (studs) {
    const post = (x, z, nx, nz) => m.box(beams === false ? "oak" : "timber", beams, x + nx * 0.03, Y + H / 2, z + nz * 0.03, nx ? 0.1 : 0.17, H, nx ? 0.17 : 0.1, "du");
    const a = Math.round(W * 2 / 2.1), b = Math.round(D * 2 / 2.1);
    for (let i = 0; i <= a; i++) { const x = -W + (i / a) * W * 2; if (north === null || abs(x - north) > 0.9) post(X + x, z0, 0, 1); if (abs(x - door) > 0.9 && (!wide || abs(x - win) > wide / 2 + 0.2)) post(X + x, z1, 0, -1); }
    for (let i = 0; i <= b; i++) for (const e of [-1, 1]) post(X + e * W, z0 + (i / b) * D * 2, -e, 0);
    for (const y of [H * 0.62]) for (const e of [-1, 1]) m.box("timber", beams, X + e * (W - 0.02), Y + y, Z, 0.09, 0.14, D * 2).box("timber", beams, X, Y + y, z0 + 0.02, e > 0 ? W * 2 : 0.01, 0.14, 0.09);
  }
  // Panels to the elbow.
  if (dado) {
    const strip = (ax, az, bx, bz, nx, nz) => m.slab(painted ? "plain" : "panel", dado, min(ax, bx) - 0.03 * abs(nx), max(ax, bx) + 0.03 * abs(nx), Y, Y + 0.95, min(az, bz) - 0.03 * abs(nz), max(az, bz) + 0.03 * abs(nz), "d").beam(painted ? "plain" : "oak", dado, [ax + nx * 0.03, Y + 0.97, az + nz * 0.03], [bx + nx * 0.03, Y + 0.97, bz + nz * 0.03], 0.1, 0.06);
    if (north === null) strip(x0, z0, x1, z0, 0, 1); else { strip(x0, z0, X + north - 0.7, z0, 0, 1); strip(X + north + 0.7, z0, x1, z0, 0, 1); } strip(x0, z0, x0, z1, 1, 0); strip(x1, z0, x1, z1, -1, 0);
  }
  for (const [dx, z, yaw] of [[door, z1, PI], ...(north === null ? [] : [[north, z0, 0]])]) m.at(X + dx, Y, z, yaw, () => {
    m.at(0, 0, -0.22, 0, () => { for (let i = 0; i < 4; i++) m.box("planks", 0xa07c60, -0.435 + i * 0.29, 1.1, 0, 0.28, 2.2, 0.06); for (const y of [0.4, 1.75]) m.box("plain", IRON, 0, y, 0.04, 1, 0.07, 0.02); m.ball("gilt", BRASS, 0.44, 1.05, 0.07, 0.07); });
    for (const e of [-1, 1]) m.box("timber", beams || OAK, e * 0.66, 1.1, 0.02, 0.16, 2.2, 0.12); m.box("timber", beams || OAK, 0, 2.29, 0.02, 1.5, 0.2, 0.14);
  });
  m.at(X + door, Y, z1 - 0.8, 0, () => rug(m, 1.1, 0.7, 0x5a4630, 0x3a2c1e));
  if (wide) m.at(X + win, Y + sill, z1 + 0.4, PI, () => {
    // The bay: panes between bars, and a deep sill.
    const n = 4, a = wide / n, b = tall / 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const x = -wide / 2 + i * a, y = j * b, u = 0.55 + 0.1 * (i % 3), v = 0.04 + 0.02 * j; m.quad("glass", 0xffffff, V(x, y, 0), V(x + a, y, 0), V(x + a, y + b, 0), V(x, y + b, 0), [[u, v], [u + 0.12, v], [u + 0.12, v + 0.05], [u, v + 0.05]]); }
    for (let i = 0; i <= n; i++) m.box("timber", beams || OAK, -wide / 2 + i * a, tall / 2, 0.02, 0.055, tall, 0.06); for (let j = 1; j < 3; j++) m.box("timber", beams || OAK, 0, j * b, 0.02, wide, 0.045, 0.05);
    m.box("oak", 0xffe4c8, 0, -0.03, 0.26, wide + 0.2, 0.06, 0.62);
  });
  if (wide) room.sun(X + win, Y + 1.7, z1 - 0.7, light).sun(X + win * 0.6, Y + 1.5, z1 - 2, light * 0.5);
  flat(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.9, Y); shell(x0, x1, z0, z1, Y, Y + H);
  room.sit = [];
  const r_ = room; room.seats = [0x8a5a34, 0.75];
  // Someone on a chair beside a table at (x, z), `a` round it.
  room.guest = (id, x, z, a, r = 0.86, house = "Gryffindor") => { const X = x + sin(a) * r, Z = z + cos(a) * r; m.at(X, Y, Z, a + PI, () => chair(m, 1.05, r_.chairs ? "tavern" : r_.seats)); solidAt(X, Y, Z, 0.45, 0.9, 0.45, a + PI); if (id !== null) room.sit.push({ id, house, x: X, y: Y - 0.01, z: Z, yaw: a + PI }); };
  room.shopper = (id, x, z, yaw, house = "Hufflepuff") => room.sit.push({ id, house, x, y: Y, z, yaw, stand: true });
  list.push(room);
  return room;
}

// ---- The Three Broomsticks -----------------------------------------------
function broomsticks() {
  const r = premises("broomsticks", "The Three Broomsticks", 7.4, 6, 4.7, { door: 0, win: 4, wide: 3, dado: 0xffe0c4, walls: ["plain", 0xf0dcb8], beams: 0xf0d4b4, gloom: [0.2, 0.14, 0.085] }), { m, u, v } = r; r.chairs = true;
  // The bar, along the west wall, with the good bottles behind it.
  counter(r, u(-4.9), v(-1.6), PI / 2, 5.4, 0.7); counter(r, u(-6.05), v(1.35), 0, 1.6, 0.55);
  for (const z of [-3.3, -1.6, 0.1]) m.at(u(-7.18), Y + 0.95, v(z), PI / 2, () => shelves(m, 1.6, 1.9, 4, stock(["bottle", 0.12], [["bottle", 0.13], ["butterbeer", 0.17]], ["bottle", 0.12], [["jar", 0.22], ["bottle", 0.13]]), { d: 0.3 }));
  m.at(u(-7.1), Y, v(-1.6), PI / 2, () => m.box("panel", 0xffe0c4, 0, 0.46, 0, 5.2, 0.92, 0.5).box("oak", 0xb88c68, 0, 0.94, 0, 5.3, 0.05, 0.56));
  for (const z of [-3.9, -3.1]) { m.at(u(-4.95), Y + 1.07, v(z), PI / 2, () => put(m, "cask"), 0.8); }
  for (const [z, k] of [[-2, "butterbeer"], [-1.8, "butterbeer"], [-1.55, "butterbeer"], [-0.2, "till"], [0.5, "bottle"]]) m.at(u(-4.85), Y + 1.07, v(z), PI / 2, () => put(m, k));
  m.at(u(-4.8), Y + 1.07, v(-0.85), PI / 2, () => m.stand("jug"));
  for (const z of [-3, -2, -1, 0]) { m.at(u(-4.05), Y, v(z), z, () => put(m, "stool")); drum(u(-4.05), v(z), 0.2, Y, Y + 0.6); }
  // A fire with three old brooms over it.
  hearth(r, u(6.75), v(-1.2), -PI / 2, 0.78);
  for (let i = 0; i < 3; i++) m.at(u(7.18), Y + 3.55 + i * 0.32, v(-1.2), -PI / 2, () => m.at(0, 0, 0, PI / 2, () => m.stand("broom"), 1.05), 1, 0, (i - 1) * 0.12);
  for (const [z, a] of [[0.3, -2.2], [-2.7, -1]]) { m.at(u(4.7), Y, v(z), a, () => armchair(m, 0.95, 0x6a2a1c)); solidAt(u(4.7), Y, v(z), 0.9, 1, 0.9, a); }
  m.at(u(4.4), Y, v(-1.2), 0, () => rug(m, 2.6, 3.4, 0x6a1f1a, BRASS));
  // Tables, and who is at them.
  const T_ = [[-1.6, -3.6, [[140, 0.6], [143, 2.6], [149, 4.6]]], [1.7, -3.9, [[152, 1.1], [155, 3.6]]], [0.4, -0.6, [[158, 0.2], [161, 2.2], [null, 4.2]]], [-2.6, 2.9, [[164, 1.8], [167, 4.7]]], [2.6, 2.6, [[170, 0.3], [173, 3.4], [null, 1.8]]], [5.7, 3.4, [[176, 2.6], [null, 5.2]]]];
  T_.forEach(([x, z, who], i) => {
    m.at(u(x), Y, v(z), i, () => put(m, "tavern")); drum(u(x), v(z), 0.55, Y, Y + 0.8);
    who.forEach(([id, a], k) => { r.guest(id, u(x), v(z), a, 0.98, ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"][(i + k) % 4]); if (id !== null) m.at(u(x) + sin(a + 0.3) * 0.4, Y + 0.77, v(z) + cos(a + 0.3) * 0.4, a, () => put(m, "butterbeer")); });
    m.tube("gilt", BRASS, u(x), Y + 0.77, v(z), 0.06, 0.015, 10); r.candle(u(x), Y + 1.12, v(z)); if (i % 2) m.at(u(x) - 0.16, Y + 0.77, v(z) + 0.1, i, () => m.stand(i % 4 === 1 ? "platter" : "pancakes"), 0.8);
  });
  chandelier(r, u(0), Y + 3.1, v(-1.9), 0.95, 1.5, 9); chandelier(r, u(1.6), Y + 3.1, v(2.6), 0.85, 1.5, 6); lantern(r, u(-5), Y + 2.9, v(-0.6), 1.7, 6); lantern(r, u(-5), Y + 2.9, v(-3.2), 1.7, 5);
  // Barrels, and a stair going up to the rooms.
  for (const [x, z] of [[-3.2, -5.4], [-2.4, -5.5], [6.8, 5.3]]) { m.at(u(x), Y, v(z), x, () => put(m, "barrel")); drum(u(x), v(z), 0.33, Y, Y + 0.9); }
  for (let i = 0; i < 13; i++) m.box("oak", 0xffe4c8, u(3.2 + i * 0.27), Y + 0.13 + i * 0.26, v(-5.5), 0.3, 0.07, 1).box("oak", 0xc8ac90, u(3.2 + i * 0.27 - 0.13), Y + i * 0.26, v(-5.5), 0.03, 0.26, 1);
  m.beam("oak", 0x8a6a4c, [u(3), Y + 1, v(-4.95)], [u(6.6), Y + 4.4, v(-4.95)], 0.09); for (let i = 0; i < 13; i += 1) m.beam("oak", 0x8a6a4c, [u(3.2 + i * 0.27), Y + 0.15 + i * 0.26, v(-4.95)], [u(3.2 + i * 0.27), Y + 1.18 + i * 0.255, v(-4.95)], 0.035); m.slab("panel", 0xffe0c4, u(4.6), u(7.4), Y, Y + 1.4, v(-5.02), v(-4.99)); solidAt(u(5.1), Y, v(-5.5), 4.5, 3, 1.1);
  post(r, "rosmerta", { x: u(-6), y: Y, z: v(-1), yaw: PI / 2, reach: 3.4 });
  m.at(u(-1.6), Y, v(5.4), 2.6, () => m.stand("hatstand")); drum(u(-1.6), v(5.4), 0.25, Y, Y + 1.8);
  m.at(u(-6.05), Y + 1.07, v(1.35), 0.4, () => m.stand("gramophone"));
  r.drinks = true;
}

// ---- Honeydukes ----------------------------------------------------------
function honeydukes() {
  const r = premises("honeydukes", "Honeydukes", 5, 4.4, 3.8, { door: -1.9, win: 1.7, wide: 3, walls: ["plain", 0xf4d8b8], painted: true, dado: 0x5a9a80, floor: ["planks", 0xfff4e4], beams: 0xffe8cc, ceiling: 0xe8d0a8, gloom: [0.27, 0.2, 0.14], light: 9 }), { m, u, v } = r, MINT = 0x86b8a0;
  const sweets = stock([["jar", 0.21], ["jar", 0.21], ["carton", 0.21]], ["jar", 0.21], [["lollipops", 0.36], ["jar", 0.21], ["jar", 0.21]], [["carton", 0.2], ["carton", 0.2], ["jar", 0.21]], ["jar", 0.21], [["sack", 0.6], ["carton", 0.2]]);
  for (const x of [-3.4, -1.1, 1.2, 3.5]) m.at(u(x), Y, v(-4.18), 0, () => shelves(m, 2.2, 2.75, 6, sweets, { wood: MINT })); solidAt(u(0), Y, v(-4.2), 10, 2.7, 0.45);
  for (const z of [-2.2, 0.1]) m.at(u(-4.78), Y, v(z), PI / 2, () => shelves(m, 2.2, 2.75, 6, sweets, { wood: MINT })); solidAt(u(-4.8), Y, v(-1), 0.45, 2.7, 4.6);
  counter(r, u(3.1), v(-1.5), -PI / 2, 3.6, 0.65, MINT);
  for (const [z, k] of [[-2.9, "lollipops"], [-2.3, "scales"], [-1.5, "till"], [-0.75, "chocbox"], [-0.3, "macarons"], [0.1, "jar"]]) m.at(u(3.05), Y + 1.07, v(z), -PI / 2, () => put(m, k));
  m.at(u(4.78), Y, v(-1.4), -PI / 2, () => shelves(m, 3.4, 2.4, 5, sweets, { wood: MINT }));
  // Tables heaped with the best of it, and frogs trying to leave.
  for (const [x, z] of [[-1.5, -1.3], [0.7, 0.7]]) { m.at(u(x), Y, v(z), 0, () => { put(m, "round", 0.75); m.at(0, 0.77, 0, 0, () => put(m, "fudge"), 1.35); for (let i = 0; i < 9; i++) m.at(sin(i * 0.7) * 0.56, 0.77, cos(i * 0.7) * 0.56, i, () => put(m, ["chocbox", "jar", "carton"][i % 3]), 0.85); }); drum(u(x), v(z), 0.7, Y, Y + 0.9); }
  for (const [x, z, c] of [[-4.3, 1.9], [-3.7, 2.4], [-4.4, 2.7, 0xe0a020], [4.4, 1.1], [4.3, 1.8]]) { m.at(u(x), Y, v(z), x, () => put(m, "sack", c)); drum(u(x), v(z), 0.27, Y, Y + 0.5); }
  for (let i = 0; i < 5; i++) m.at(u(0.6 + i * 0.5), Y + 0.88, v(4.6), PI + i, () => put(m, i % 2 ? "lollipops" : "jar"));
  // Wreaths of sugar canes, and more to eat by the window.
  for (const x of [-2.25, 0.05, 2.35]) m.at(u(x), Y + 2.82, v(-4.24), 0, () => m.stand("wreath"), 0.86); m.at(u(-1.9), Y + 2.42, v(4.2), PI, () => m.stand("wreath"), 1.1);
  m.at(u(3.6), Y, v(3), 0, () => { put(m, "round", 0.6); m.at(0, 0.77, 0, 0.3, () => m.stand("macarons"), 1.5); for (let i = 0; i < 4; i++) m.at(sin(i * 1.57) * 0.43, 0.77, cos(i * 1.57) * 0.43, i * 1.57, () => m.stand(i % 2 ? "chocbox" : "frog")); }); drum(u(3.6), v(3), 0.55, Y, Y + 0.9);
  frogs(r, [[u(0.7), Y + 0.79, v(0.7), 0.42], [u(-1.5), Y + 0.79, v(-1.3), 0.42], [u(-0.4), Y, v(2.4), 0.8]]);
  floating(r, u(-0.4), Y + 2.7, v(-0.4), 1.7);
  chandelier(r, u(-0.4), Y + 2.55, v(-0.4), 0.8, 1.2, 9); lantern(r, u(3.5), Y + 2.5, v(-1.5), 1.2, 6); lantern(r, u(-3.4), Y + 2.5, v(1.4), 1.2, 6); r.lamp(u(0), Y + 2.4, v(-3), 6);
  r.shopper(181, u(-3.7), v(-1.9), -PI / 2 + 0.2, "Hufflepuff"); r.shopper(184, u(0.4), v(-3.1), PI, "Gryffindor"); r.shopper(190, u(-0.5), v(-3.05), PI + 0.3, "Ravenclaw");
  post(r, "flume", { x: u(4), y: Y, z: v(-1.5), yaw: -PI / 2, reach: 3.2 });
}
// Chocolate frogs, which will not stay where they are put.
function frogs(r, spots) {
  const list = spots.map(([x, y, z, far], i) => {
    const g = figure(r, "frog", 0, 0, 0, -1);
    return { g, x, y, z, far, from: [x, z], to: [x, z], next: i, start: -9, a: 0 };
  });
  r.updates.push((dt, p, t) => { for (const f of list) {
    if (t > f.next || f.next - t > 9) { f.from = f.to; const a = chance(0, 6.28), q = f.far * Math.sqrt(chance()); f.to = [f.x + sin(a) * q, f.z + cos(a) * q]; f.a = Math.atan2(f.to[0] - f.from[0], f.to[1] - f.from[1]); f.start = t; f.next = t + chance(1.2, 5); }
    const k = min(1, (t - f.start) / 0.42);
    f.g.position.set(f.from[0] + (f.to[0] - f.from[0]) * k, f.y + 0.9 * k * (1 - k), f.from[1] + (f.to[1] - f.from[1]) * k); f.g.rotation.y = f.a; f.g.scale.y = k < 1 ? 1.12 : 1 + 0.04 * sin(t * 7); f.g.rotation.x = k < 1 ? 0.5 * (2 * k - 1) : 0;
  } });
}
// Wrapped sweets, or anything small, going round overhead.
function floating(r, x, y, z, R, colours = BRIGHT, n = 26) {
  const o = new T.InstancedMesh(new T.OctahedronGeometry(0.05, 1).scale(1.5, 0.8, 0.8), new T.MeshStandardMaterial({ roughness: 0.4 }), n), at = new T.Object3D(), c = new T.Color(); o.frustumCulled = false;
  for (let i = 0; i < n; i++) o.setColorAt(i, c.set(colours[i % colours.length]));
  r.extras.push(o);
  r.updates.push((dt, p, t) => { for (let i = 0; i < n; i++) { const a = t * 0.24 * (i % 2 ? 1 : 0.8) + i * 2.399, q = R * (0.6 + 0.4 * sin(i * 5.1)); at.position.set(x + sin(a) * q, y + 0.2 * sin(t * 0.8 + i) + 0.1 * (i % 4), z + cos(a) * q); at.rotation.set(t + i, a, t * 0.7 + i); at.updateMatrix(); o.setMatrixAt(i, at.matrix); } o.instanceMatrix.needsUpdate = true; });
}

// ---- Zonko's -------------------------------------------------------------
function zonkos() {
  const r = premises("zonkos", "Zonko’s Joke Shop", 4.6, 4.2, 3.9, { door: 1.7, win: -1.3, wide: 2.8, walls: ["plain", 0xd8a8d8], painted: true, dado: 0x7a4a9a, floor: ["planks", 0xffe8d8], beams: 0xffd080, ceiling: 0x7a5490, gloom: [0.2, 0.15, 0.17], light: 8 }), { m, u, v } = r, GOLD = 0xe0a83c, PURPLE = 0x9a68b8;
  const jokes = stock(["rocket", 0.13], [["box_", 0.36], ["carton", 0.21], ["carton", 0.21]], [["bombs", 0.36], ["jar", 0.22]], [["carton", 0.21], ["biter", 0.2], ["biter", 0.2]], [["jar", 0.21], ["top", 0.24]]);
  for (const [x, w] of [[-2.9, PURPLE], [-0.5, GOLD], [1.9, PURPLE]]) m.at(u(x), Y, v(-3.98), 0, () => shelves(m, 2.3, 2.85, 5, jokes, { wood: w })); solidAt(u(-0.5), Y, v(-4), 7.4, 2.8, 0.45);
  m.at(u(-4.38), Y, v(-0.6), PI / 2, () => shelves(m, 3.2, 2.85, 5, jokes, { wood: GOLD })); solidAt(u(-4.4), Y, v(-0.6), 0.45, 2.8, 3.3);
  counter(r, u(3), v(-1.6), -PI / 2, 2.8, 0.65, PURPLE);
  for (const [z, k] of [[-2.7, "box_"], [-2, "bombs"], [-1.3, "till"], [-0.75, "biter"], [-0.5, "top"]]) m.at(u(2.95), Y + 1.07, v(z), -PI / 2, () => put(m, k));
  // A chequered table with the loud things on it, and rockets by the barrel.
  m.at(u(-0.9), Y, v(-0.5), 0.3, () => { m.box("oak", 0xb88c68, 0, 0.72, 0, 2, 0.06, 1.05); for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) m.box("cloth", (i + j) % 2 ? 0xe0a83c : 0x5a2470, -0.9 + i * 0.2, 0.755, -0.42 + j * 0.21, 0.2, 0.012, 0.21, "d"); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box("oak", 0xb88c68, a * 0.92, 0.35, b * 0.44, 0.08, 0.7, 0.08); [["box_", -0.65, 0], ["bombs", 0, 0.15], ["box_", 0.66, 0.05], ["top", 0.3, -0.3], ["biter", -0.25, -0.3], ["biter", 0.05, -0.22]].forEach(([k, x, z]) => m.at(x, 0.762, z, x * 2, () => put(m, k), k === "box_" ? 1.2 : 1)); }); solidAt(u(-0.9), Y, v(-0.5), 2, 0.9, 1.1, 0.3);
  for (const [x, z] of [[-4, 2.3], [-3.9, 3.2], [4, 1]]) { m.at(u(x), Y, v(z), 0, () => { put(m, "barrel"); for (let i = 0; i < 9; i++) m.at(sin(i * 2.4) * 0.16, 0.7, cos(i * 2.4) * 0.16, i, () => goods.rocket(m), 1.25); }); drum(u(x), v(z), 0.34, Y, Y + 0.9); }
  for (const [x, z, a] of [[-3.7, 1.2, 1.4], [1.1, 1.5, -0.6]]) { m.at(u(x), Y, v(z), a, () => m.stand("toychest"), 1.15); solidAt(u(x), Y, v(z), 0.75, 0.7, 0.8, a); }
  // Bunting from beam to beam.
  for (const [ax, az, bx, bz] of [[-4.5, -3.4, 4.5, 0.4], [-4.5, 2.6, 4.5, -2.4], [-4.5, 0.4, 4.5, 3.9]]) for (let i = 0; i < 22; i++) { const k = (i + 0.5) / 22, y = Y + 3.4 - 0.55 * sin(k * PI); m.at(u(ax + (bx - ax) * k), y, v(az + (bz - az) * k), -Math.atan2(bz - az, bx - ax), () => m.poly("cloth", BRIGHT[i % 7], [V(-0.14, 0, 0), V(0, -0.27, 0), V(0.14, 0, 0)])); }
  floating(r, u(-0.6), Y + 2.35, v(-0.4), 1.5, BRIGHT, 12);
  for (const [x, z, c] of [[-2.4, -2.1, [1, 0.5, 0.75]], [1.4, -2.4, WARM], [-2.6, 2, WARM], [2.3, 1.6, [0.7, 0.62, 1]]]) lantern(r, u(x), Y + 2.6, v(z), 1.2, 7, c);
  m.box("oak", 0xffe0c0, u(3.85), Y + 0.17, v(-1.7), 0.7, 0.34, 1.8);
  r.shopper(203, u(-3.6), v(-1), -PI / 2, "Gryffindor"); r.shopper(206, u(0.6), v(-3), PI - 0.2, "Gryffindor");
  post(r, "zonko", { x: u(3.8), y: Y + 0.34, z: v(-1.7), yaw: -PI / 2, reach: 3.2 });
}

// ---- Scrivenshaft's ------------------------------------------------------
function scrivenshafts() {
  const r = premises("scrivenshafts", "Scrivenshaft’s Quill Shop", 4.2, 4.2, 3.6, { door: 1.6, win: -1.2, wide: 2.6, dado: 0xffe0c4, walls: ["plain", 0xd8dcd8], gloom: [0.17, 0.14, 0.11] }), { m, u, v } = r;
  const paper = stock(["scrolls", 0.32], [["quill", 0.24], ["ink", 0.12], ["ink", 0.12]], ["scrolls", 0.32], [["ink", 0.12], ["ink", 0.12], ["quill", 0.26]], [["books", 0.32], ["scrolls", 0.32]]);
  for (const x of [-2.75, 0, 2.75]) m.at(u(x), Y, v(-3.98), 0, () => shelves(m, 2.6, 2.7, 6, paper)); solidAt(u(0), Y, v(-4), 8.4, 2.7, 0.45);
  m.at(u(3.98), Y, v(-0.6), -PI / 2, () => shelves(m, 3, 2.7, 6, paper)); solidAt(u(4), Y, v(-0.6), 0.45, 2.7, 3.1);
  counter(r, u(-0.4), v(-2.3), 0, 3.6, 0.6);
  for (const [x, k] of [[-1.7, "books"], [-1, "quill"], [-0.7, "quill"], [-0.2, "spellbook"], [0.4, "scales"], [1, "till"]]) m.at(u(x), Y + 1.07, v(-2.3), 0, () => put(m, k));
  // A desk to try them at, where a quill goes on by itself.
  m.at(u(-3.4), Y, v(0.6), PI / 2, () => m.stand("writingdesk"), V(1.42, 0.9, 1.15)); solidAt(u(-3.4), Y, v(0.6), 0.9, 0.9, 1.7); m.at(u(-2.6), Y, v(0.6), -PI / 2, () => chair(m));
  m.at(u(-3.4), Y + 0.79, v(0.6), PI / 2, () => { m.box("cloth", 0xeadcb8, 0, 0.004, 0.05, 0.5, 0.006, 0.36).at(-0.62, 0, 0, 0, () => put(m, "ink")).at(0.6, 0, -0.1, 0, () => put(m, "scrolls")); });
  writing(r, u(-3.35), Y + 0.8, v(0.6));
  m.at(u(0.3), Y, v(0.4), 0, () => { put(m, "round", 0.7); for (let i = 0; i < 9; i++) m.at(sin(i * 0.7) * 0.5, 0.77, cos(i * 0.7) * 0.5, i, () => put(m, "quill"), 1.15); m.at(0, 0.77, 0, 0.4, () => put(m, "scrolls"), 1.2); }); drum(u(0.3), v(0.4), 0.65, Y, Y + 0.9);
  floating(r, u(0.3), Y + 2.2, v(0.3), 1.1, [0xe8dcc0, 0xd8c8a0], 7);
  lantern(r, u(-2.4), Y + 2.4, v(-1), 1.1, 7); lantern(r, u(1.6), Y + 2.4, v(-1.2), 1.1, 7); lantern(r, u(-1.8), Y + 2.4, v(2.2), 1.1, 6); candles(r, u(-3.7), Y, v(3.3), 0.5); candles(r, u(3.6), Y, v(3.4), -0.5);
  m.at(u(0.4), Y, v(1), 0, () => rug(m, 4.4, 3.4, 0x1d2f55, BRASS));
  r.shopper(215, u(3), v(-0.9), PI / 2, "Ravenclaw");
  post(r, "quillfeather", { x: u(-0.4), y: Y, z: v(-3.15), yaw: 0, reach: 3 });
}
function writing(r, x, y, z) {
  const g = new T.Group(), s = new T.Shape([[0, 0.1], [0.035, 0.2], [0.03, 0.34], [0, 0.42], [-0.025, 0.32], [-0.02, 0.18]].map((q) => new T.Vector2(...q))), vane = new T.Mesh(new T.ShapeGeometry(s), new T.MeshStandardMaterial({ color: 0x9c2434, side: T.DoubleSide, roughness: 0.8 })), rib = new T.Mesh(new T.CylinderGeometry(0.004, 0.002, 0.4, 6).translate(0, 0.2, 0), new T.MeshStandardMaterial({ color: 0xe8e0d0 }));
  g.add(vane, rib); g.rotation.set(0.2, 1.1, -0.5, "YXZ"); r.extras.push(g);
  r.updates.push((dt, p, t) => { const k = (t * 0.18) % 1, row = Math.floor(t * 0.18) % 4; g.position.set(x - 0.1 + row * 0.06 + 0.006 * sin(t * 23), y + 0.006 * abs(sin(t * 17)), z + 0.2 - 0.4 * k); });
}

// ---- Dervish and Banges --------------------------------------------------
function dervish() {
  const r = premises("dervish", "Dervish and Banges", 4.4, 4.2, 3.7, { door: 1.6, win: -1.3, wide: 2.6, dado: 0xffe0c4, walls: ["plain", 0xb8c0a8], floor: ["planks", 0xf0e0cc], gloom: [0.15, 0.125, 0.085] }), { m, u, v } = r;
  const kit = stock([["radio", 0.5], ["gadget", 0.36]], [["gadget", 0.36], ["top", 0.26], ["armillary", 0.46]], [["scales", 0.46], ["books", 0.32]], [["top", 0.24], ["gadget", 0.36], ["jar", 0.22, 0x5a7a6a]], [["radio", 0.5], ["carton", 0.2, 0x6a5040]]);
  for (const x of [-2.9, -0.2]) m.at(u(x), Y, v(-3.98), 0, () => shelves(m, 2.6, 2.75, 5, kit)); solidAt(u(-1.5), Y, v(-4), 5.4, 2.7, 0.45);
  m.at(u(-4.18), Y, v(-0.7), PI / 2, () => shelves(m, 3.4, 2.75, 5, kit)); solidAt(u(-4.2), Y, v(-0.7), 0.45, 2.7, 3.5);
  counter(r, u(1.4), v(-2.2), 0, 3, 0.65);
  for (const [x, k] of [[0.3, "gadget"], [1, "top"], [1.6, "till"], [2.4, "gramophone"]]) m.at(u(x), Y + 1.07, v(-2.2), 0, () => put(m, k));
  // The bench where things get mended, more or less.
  m.at(u(3.8), Y, v(0.2), -PI / 2, () => m.stand("desk"), V(2.2, 0.85, 0.9)); solidAt(u(3.8), Y, v(0.2), 0.9, 1, 2.2);
  for (const [z, k] of [[-0.6, "radio"], [0.1, "gadget"], [0.8, "scales"]]) m.at(u(3.8), Y + 0.86, v(z), -PI / 2, () => put(m, k));
  m.at(u(4.36), Y + 1.9, v(0.2), -PI / 2, () => { m.box("oak", 0x8a6a4c, 0, 0, 0, 2.2, 1, 0.04); for (let i = 0; i < 9; i++) m.beam(i % 2 ? "gilt" : "oak", i % 2 ? BRASS : OAK, [-0.95 + i * 0.24, 0.36, 0.04], [-0.95 + i * 0.24, 0.36 - 0.25 - 0.14 * (i % 3), 0.04], 0.035).ball("gilt", 0x7a7a80, -0.95 + i * 0.24, 0.02 - 0.13 * (i % 3), 0.05, 0.1, 0.08, 0.04); });
  m.at(u(-1.2), Y, v(0.3), 0.6, () => m.stand("telescope")); drum(u(-1.2), v(0.3), 0.65, Y, Y + 1.6);
  m.at(u(0.9), Y, v(0.9), 0, () => { put(m, "round", 0.6); m.at(0, 0.77, 0, 0, () => put(m, "armillary"), 1.7); for (let i = 0; i < 4; i++) m.at(sin(i * 1.6 + 1) * 0.42, 0.77, cos(i * 1.6 + 1) * 0.42, i, () => put(m, i % 2 ? "gadget" : "top"), 0.9); }); drum(u(0.9), v(0.9), 0.6, Y, Y + 1.4);
  m.at(u(-3.2), Y, v(2.9), 2, () => m.stand("balls"), 1.1); solidAt(u(-3.2), Y, v(2.9), 0.6, 0.5, 0.6);
  // Clocks, no two agreeing.
  const hands = [];
  for (const [x, y, s] of [[1.7, 2.5, 0.42], [2.6, 2.9, 0.3], [2.7, 2.1, 0.34], [3.6, 2.5, 0.38], [1.75, 3.2, 0.24]]) { m.at(u(x), Y + y, v(-4.14), 0, () => m.at(0, 0, 0, 0, () => m.lathe("gilt", BRASS, 0, 0, 0, [[s, 0], [s, 0.08], [s * 0.88, 0.08]], 20).lathe("cloth", 0xf0e6cc, 0, 0.05, 0, [[s * 0.9, 0], [0, 0.001]], 20), 1, PI / 2).at(0, 0, 0.075, 0, () => { for (let i = 0; i < 12; i++) m.box("cloth", 0x1a1614, sin(i * PI / 6) * s * 0.74, cos(i * PI / 6) * s * 0.74, 0, 0.018, 0.018, 0.006); })); for (const [l, sp] of [[0.6, 1], [0.4, 0.083]]) { const h = new T.Mesh(new T.BoxGeometry(0.02, s * l, 0.008).translate(0, s * l / 2, 0), new T.MeshBasicMaterial({ color: 0x1a1412 })); h.position.set(u(x), Y + y, v(-4.04) + sp * 0.006); hands.push([h, sp * (x > 2.5 ? -1 : 1) * (0.4 + y * 0.3), x * 3]); r.extras.push(h); } }
  r.updates.push((dt, p, t) => { for (const [h, sp, a] of hands) h.rotation.z = -a - t * sp * 0.5; });
  lantern(r, u(-2.4), Y + 2.5, v(-1.4), 1.1, 8); lantern(r, u(1.6), Y + 2.5, v(-0.7), 1.1, 7); lantern(r, u(-2.2), Y + 2.5, v(2), 1.1, 6); r.lamp(u(3), Y + 2, v(0.4), 5);
  post(r, "bange", { x: u(1.3), y: Y, z: v(-3.1), yaw: 0, reach: 3 });
}

// ---- Gladrags ------------------------------------------------------------
function gladrags() {
  const r = premises("gladrags", "Gladrags Wizardwear", 4.6, 4.2, 3.8, { door: 1.7, win: -1.3, wide: 2.8, painted: true, dado: 0xc08a94, walls: ["plain", 0xe8b8c4], floor: ["planks", 0xfff0e4], beams: 0xf8dcc8, ceiling: 0xe8d0c0, gloom: [0.24, 0.18, 0.15], light: 9 }), { m, u, v } = r;
  const rolls = stock(["cloth", 0.17], [["hat", 0.46]], ["cloth", 0.17], ["cloth", 0.17], [["hat", 0.46]]);
  for (const x of [-3.2, -0.8]) m.at(u(x), Y, v(-3.96), 0, () => shelves(m, 2.3, 2.7, 5, rolls, { d: 0.42 })); solidAt(u(-2), Y, v(-4), 4.8, 2.7, 0.5);
  // A rail of robes down the west side.
  m.beam("gilt", BRASS, [u(-4.1), Y + 1.95, v(-2.6)], [u(-4.1), Y + 1.95, v(1.6)], 0.04); for (const z of [-2.6, -0.5, 1.6]) m.beam("gilt", BRASS, [u(-4.1), Y + 1.95, v(z)], [u(-4.6), Y + 1.95, v(z)], 0.03);
  for (let i = 0; i < 20; i++) { const c = [0x26242e, 0x4a1d5c, 0x174a3c, 0x5c1c26, 0x1d2f55, 0x6a4a1c][i % 6]; m.at(u(-4.1), Y + 1.9, v(-2.45 + i * 0.2), chance(-0.1, 0.1), () => m.poly("cloth", c, [V(-0.05, 0, 0), V(-0.26, -0.12, 0.02), V(-0.36, -1.45, 0.04), V(0.36, -1.45, -0.04), V(0.26, -0.12, -0.02), V(0.05, 0, 0)]).box("cloth", BRASS, 0, -1.42, 0, 0.7, 0.03, 0.06)); }
  solidAt(u(-4.1), Y, v(-0.5), 0.8, 2, 4.3);
  // Finished ones on stands.
  for (const [x, z, c, h] of [[-1.9, -0.4, 0x4a1d5c, 0x3a1a4a], [-0.6, 0.5, 0x174a3c, 0x14402f], [-2.1, 1.7, 0x7a1c28, 0x4c1820]]) { m.at(u(x), Y, v(z), 0.4 + x * 0.2, () => { put(m, "robe", c); if (!MODELS.has("robe")) m.at(0, 1.67, 0, 0, () => put(m, "hat", h)); }); drum(u(x), v(z), 0.28, Y, Y + 1.7); }
  counter(r, u(2.6), v(-2.1), 0, 3.2, 0.75);
  for (const [x, k] of [[1.5, "cloth"], [2.7, "till"], [3.6, "hat"]]) m.at(u(x), Y + 1.07, v(-2.1), 0, () => put(m, k));
  // Odd socks by the heap, and somewhere to hang a hat.
  m.at(u(0.9), Y, v(-0.7), 0, () => { put(m, "round", 0.6); m.at(0, 0.77, 0, 0.4, () => m.stand("socks"), 1.35); }); drum(u(0.9), v(-0.7), 0.55, Y, Y + 0.9);
  for (const [x, z] of [[4.1, -3.7], [2.9, 3.8]]) { m.at(u(x), Y, v(z), x, () => m.stand("hatstand")); drum(u(x), v(z), 0.25, Y, Y + 1.8); }
  // Two looking glasses and a stool to be pinned on.
  m.at(u(4.5), Y + 1.25, v(0.6), -PI / 2, () => m.box("gilt", BRASS, 0, 0, 0, 1, 2.1, 0.08).box("gilt", 0xb8c8d0, 0, 0, 0.03, 0.84, 1.94, 0.05)); m.tube("cloth", 0x8a3050, u(3.2), Y, v(0.6), 0.42, 0.16, 16); drum(u(3.2), v(0.6), 0.4, Y, Y + 0.16);
  tape(r, u(3.2), Y + 1.3, v(0.6));
  m.at(u(0.2), Y, v(1), 0, () => rug(m, 4.6, 3.2, 0x7a2c48, BRASS)); m.at(u(0.9), Y, v(3.3), PI, () => armchair(m, 0.95, 0x8a3050)); solidAt(u(0.9 - 0.3), Y, v(3.4), 0.9, 1, 0.8);
  chandelier(r, u(-0.4), Y + 2.6, v(0), 0.75, 1.15, 8); lantern(r, u(2.6), Y + 2.5, v(-2.6), 1.2, 7); lantern(r, u(-2.4), Y + 2.5, v(-2.6), 1.2, 6); lantern(r, u(3), Y + 2.5, v(2), 1.2, 6);
  r.shopper(222, u(-3.1), v(-1), -PI / 2, "Slytherin");
  post(r, "tuck", { x: u(2.5), y: Y, z: v(-3.1), yaw: 0, reach: 3 });
}
// A tape measure that measures whatever it likes.
function tape(r, x, y, z) {
  const n = 26, o = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.032, 0.004), new T.MeshStandardMaterial({ roughness: 0.7 }), n), at = new T.Object3D(), c = new T.Color(); o.frustumCulled = false; for (let i = 0; i < n; i++) o.setColorAt(i, c.set(i % 2 ? 0xe8c84c : 0xf4dc80)); r.extras.push(o);
  r.updates.push((dt, p, t) => { for (let i = 0; i < n; i++) { const a = t * 0.7 + i * 0.11, q = 0.55; at.position.set(x + sin(a) * q, y + 0.35 * sin(t * 0.5 + i * 0.09) + 0.05 * sin(i * 0.5 + t * 3), z + cos(a) * q); at.rotation.set(0, a, 0.3 * cos(i * 0.5 + t * 3)); at.updateMatrix(); o.setMatrixAt(i, at.matrix); } o.instanceMatrix.needsUpdate = true; });
}

// ---- Post Office ---------------------------------------------------------
function postOffice() {
  const r = premises("post", "Hogsmeade Post Office", 4.8, 4.4, 4.4, { door: 1.6, win: -1.4, wide: 2.8, dado: 0xffe0c4, walls: ["plain", 0xe0d0b0], gloom: [0.19, 0.15, 0.1], light: 9 }), { m, u, v } = r;
  // Pigeonholes for owls: a wall of nests, and some of them in.
  m.at(u(-0.6), Y, v(-4.2), 0, () => { m.box("oak", 0xb8a088, 0, 2, -0.16, 7.2, 3.7, 0.05); for (let j = 0; j <= 5; j++) m.box("oak", 0xffe4c8, 0, 1 + j * 0.56, 0.06, 7.2, 0.05, 0.46); for (let i = 0; i <= 12; i++) m.box("oak", 0xffe4c8, -3.6 + i * 0.6, 2.4, 0.06, 0.05, 2.8, 0.46); for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) { if ((i * 5 + j * 3) % 4 === 0) continue; m.at(-3.3 + i * 0.6, 1.03 + j * 0.56, 0.08, chance(0, 6), () => { if ((i + j) % 3) put(m, one(["parcel", "letters", "letters"]), ); else m.lathe("cloth", 0xb89a5c, 0, 0, 0, [[0.2, 0], [0.22, 0.06], [0.16, 0.05], [0, 0.03]], 9); }, 0.85); } m.box("panel", 0xffe0c4, 0, 0.5, 0.06, 7.2, 1, 0.46); }); solidAt(u(-0.6), Y, v(-4.2), 7.3, 3.8, 0.6);
  counter(r, u(-0.6), v(-1.9), 0, 5.6, 0.7);
  // Brass bars, with a gap to push things through.
  for (let i = 0; i <= 28; i++) if (i % 9 < 6) m.beam("gilt", BRASS, [u(-3.4 + i * 0.2), Y + 1.07, v(-1.75)], [u(-3.4 + i * 0.2), Y + 2.2, v(-1.75)], 0.018); m.beam("oak", 0xffe4c8, [u(-3.45), Y + 2.24, v(-1.75)], [u(2.25), Y + 2.24, v(-1.75)], 0.1, 0.08);
  for (const [x, k] of [[-2.8, "parcel"], [-2.3, "letters"], [-1.2, "scales"], [0, "letters"], [0.6, "till"], [1.8, "parcel"]]) m.at(u(x), Y + 1.07, v(-2), 0, () => put(m, k), k === "parcel" ? 0.8 : 1);
  const heap = (x, z, n) => { for (let i = 0; i < n / 3; i++) m.at(u(x + (i ? 0.42 * sin(i * 2.6) : 0)), Y, v(z + (i ? 0.42 * cos(i * 2.6) : 0)), x + i * 2.2, () => put(m, "parcel"), i ? 1.1 : 1.7); solidAt(u(x), Y, v(z), 0.9, 0.7, 0.9); };
  heap(4.1, -2.9, 9); heap(-4.1, 3.4, 8); heap(4.1, 1.4, 6);
  m.at(u(3), Y, v(-0.5), 0.6, () => m.stand("suitcases")); solidAt(u(3), Y, v(-0.5), 0.8, 1, 0.8);
  // A desk for writing at.
  m.at(u(-4.2), Y, v(0.8), PI / 2, () => m.stand("desk"), V(1.8, 0.95, 0.8)); solidAt(u(-4.2), Y, v(0.8), 0.8, 1, 1.8); for (const [z, k] of [[0.3, "quill"], [0.9, "letters"], [1.3, "ink"]]) m.at(u(-4.2), Y + 0.96, v(z), 1, () => put(m, k));
  m.at(u(4.74), Y + 2.3, v(-0.6), -PI / 2, () => framed(m, 1.8, 1.2, 0xd8c8a0, () => { for (let i = 0; i < 16; i++) m.box("cloth", [0x8a9a6a, 0x6a8a9a, 0xb87a4a][i % 3], chance(-0.75, 0.75), chance(-0.45, 0.45), 0.035, chance(0.1, 0.4), chance(0.08, 0.26), 0.008); }));
  // Owls: on perches, on the counter, and one on the lamp.
  const owls = [];
  for (const [x, z] of [[2.9, 2.4], [-3.4, -0.2 + 2.6]]) { m.at(u(x), Y, v(z), x, () => put(m, "perch"), 1.4); drum(u(x), v(z), 0.3, Y, Y + 1.4); owls.push([u(x), Y + 1.33, v(z), x + PI, 0.95]); }
  owls.push([u(-3.1), Y + 1.07, v(-2), 0.5, 0.75], [u(-2.1), Y + 2.17, v(-4.02), 0.2, 0.8], [u(0.3), Y + 2.73, v(-4.02), -0.3, 0.75], [u(2.1), Y + 1.6, v(-4.02), -0.5, 0.8]);
  const box = new T.Group(); r.extras.push(box);
  owls.map(([x, y, z, yaw, s], i) => { const o = creature(box, "owl", s, i * 1.9); o.range = 30; o.root.position.set(x, y, z); o.root.rotation.y = yaw; return o; });
  r.updates.push((dt, p, t) => { if (t % 1 < dt) box.traverse((o) => o.layers.enable(1)); });
  lantern(r, u(-2.6), Y + 2.9, v(-0.8), 1.4, 8); lantern(r, u(1.4), Y + 2.9, v(-0.8), 1.4, 8); lantern(r, u(-1.6), Y + 2.9, v(2.4), 1.4, 7); lantern(r, u(-0.6), Y + 2.9, v(-3), 1.4, 7);
  r.shopper(231, u(1.6), v(-1), PI, "Hufflepuff");
  post(r, "wickens", { x: u(-0.4), y: Y, z: v(-2.9), yaw: 0, reach: 3 });
}

// ---- Madam Puddifoot's ---------------------------------------------------
function puddifoots() {
  const r = premises("puddifoots", "Madam Puddifoot’s Tea Shop", 4.4, 4.2, 3.3, { door: 1.6, win: -1.3, wide: 2.6, painted: true, dado: 0xf0c8d0, walls: ["plain", 0xf8c8d4], floor: ["planks", 0xfff0e8], beams: 0xffe0d8, ceiling: 0xf8dce0, gloom: [0.28, 0.19, 0.17], light: 9 }), { m, u, v } = r, ROSE = 0xd86a90; r.seats = [0xf4dce0, 0.9];
  const T_ = [[-2.9, -2.6, 240, 243], [-0.5, -2.2, 246, 249], [2.6, -0.2, 252, 255], [-2.7, 1.2, 258, null], [0.2, 1.1, null, null]];
  T_.forEach(([x, z, a, b], i) => {
    m.at(u(x), Y, v(z), i, () => put(m, "teatable", i % 2 ? 0xf0b4c4 : 0xe894ac)); drum(u(x), v(z), 0.45, Y, Y + 0.8);
    const t = 0.5 + i * 0.9; r.guest(a, u(x), v(z), t, 0.84, ["Hufflepuff", "Gryffindor"][i % 2]); r.guest(b, u(x), v(z), t + PI, 0.84, ["Ravenclaw", "Hufflepuff"][i % 2]);
    m.at(u(x), Y + 0.77, v(z), i, () => { m.at(0, 0, 0, 0, () => m.at(0.24, 0, 0, 0, () => put(m, i % 2 ? "macarons" : "teapot"), i % 2 ? 0.7 : 0.9)); for (const e of [0, PI]) m.at(sin(t - i + e) * 0.26, 0, cos(t - i + e) * 0.3, 0, () => put(m, "teacup")); }); r.candle(u(x) + 0.16, Y + 1.05, v(z) - 0.12, 0, 0.05);
  });
  counter(r, u(2.9), v(-3.2), 0, 2.9, 0.6, 0xf0c0cc);
  for (const [x, k] of [[1.8, "fudge"], [2.4, "teapot"], [2.75, "teacup"], [2.95, "teacup"], [3.2, "macarons"], [3.8, "till"]]) m.at(u(x), Y + 1.07, v(-3.2), 0, () => put(m, k));
  m.at(u(4.2), Y, v(1.9), -PI / 2, () => shelves(m, 2.6, 2.2, 5, stock([["teapot", 0.32, 0xf0dce4], ["teapot", 0.32, 0xc8dce8]], ["teacup", 0.17], ["jar", 0.22, 0x6a4a2c], ["teacup", 0.17], [["teapot", 0.32, 0xe8d8b8]]), { wood: 0xf0c8d0 })); solidAt(u(4.2), Y, v(1.9), 0.45, 2.2, 2.7);
  // Frills on everything. Bows, swags, doilies.
  for (const [ax, az, bx, bz, n] of [[-4.36, -4.14, 4.36, -4.14, 9], [-4.34, -4.1, -4.34, 4.1, 8], [4.34, -4.1, 4.34, 4.1, 8]]) for (let i = 0; i < n; i++) for (let k = 0; k < 7; k++) { const f = (q) => { const w = (i + q / 7) / n; return [u(ax + (bx - ax) * w), Y + 2.95 - 0.34 * sin((q / 7) * PI), v(az + (bz - az) * w)]; }; m.beam("cloth", k % 2 ? 0xf8a8c0 : 0xe88aa8, f(k), f(k + 1), 0.05, 0.16); if (!k) m.ball("cloth", ROSE, ...f(0), 0.14, 0.2, 0.14); }
  m.at(u(-0.2), Y, v(-0.4), 0, () => rug(m, 5.6, 4.6, 0xc8607e, 0xf4d8dc));
  // Golden cherubs over each table, dropping confetti.
  const cherubs = T_.slice(0, 4).map(([x, z], i) => { const g = figure(r, "cherub", 0, 0, 0, -1); g.scale.setScalar(0.72); return [g, u(x), v(z), i]; });
  const bits = new T.InstancedMesh(new T.PlaneGeometry(0.022, 0.022), new T.MeshBasicMaterial({ side: T.DoubleSide }), 100), o = new T.Object3D(), c = new T.Color(); for (let i = 0; i < 100; i++) bits.setColorAt(i, c.set([0xf080a4, 0xf8d0dc, 0xe8b84c][i % 3])); bits.frustumCulled = false; r.extras.push(bits);
  r.updates.push((dt, p, t) => {
    for (const [g, x, z, i] of cherubs) { g.position.set(x + 0.3 * sin(t * 0.5 + i), Y + 1.98 + 0.07 * sin(t * 1.7 + i), z + 0.3 * cos(t * 0.5 + i)); g.rotation.y = t * 0.5 + i + PI / 2; }
    for (let i = 0; i < 100; i++) { const [, x, z] = cherubs[i % 4], k = (t * 0.16 + i * 0.0618) % 1; o.position.set(x + 0.45 * sin(i * 2.4) * (0.4 + k), Y + 2.05 - k * 2.02, z + 0.45 * cos(i * 2.4) * (0.4 + k)); o.rotation.set(t * 3 + i, t * 2 + i, 0); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); } bits.instanceMatrix.needsUpdate = true;
  });
  for (const [x, z] of [[-2.6, -0.8], [0.6, -0.8], [2.6, -2.4], [-1, 2.6]]) lantern(r, u(x), Y + 2.4, v(z), 0.8, 6, [1, 0.62, 0.5]);
  post(r, "puddifoot", { x: u(2.6), y: Y, z: v(-3.85), yaw: 0, reach: 3 });
  r.drinks = true;
}

// Aberforth's goat. It has the run of the place, and stands looking at whoever comes in.
function goats(r, x, y, z) {
  const g = figure(r, "goat", x, y, z, -1); let face = 1.2;
  drum(x, z, 0.4, y, y + 0.9);
  r.updates.push((dt, p, t) => {
    const d = hypot(p.x - x, p.z - z), want = d < 4 ? Math.atan2(p.x - x, p.z - z) : 1.2 + 0.7 * sin(t * 0.11); let turn = want - face; turn -= 2 * PI * Math.round(turn / (2 * PI)); const step = turn * (1 - Math.exp(-dt * 1.4)); face += step;
    g.rotation.y = face; g.rotation.x = 0.02 * sin(t * 0.7); g.position.y = abs(step) > 0.002 ? 0.015 * abs(sin(t * 9)) : 0; g.scale.set(1 + 0.012 * sin(t * 2.1), 1, 1);
  });
}
// ---- The Hog's Head ------------------------------------------------------
function hogshead() {
  const r = premises("hogshead", "The Hog’s Head", 5, 4.4, 3, { door: 2, win: -1.6, wide: 1.8, studs: false, walls: ["rubble", 0x9a8c7c], floor: ["planks", 0x6a5c50], beams: 0x5a4a3c, ceiling: 0x5a4c42, gloom: [0.12, 0.098, 0.075], light: 2.4 }), { m, u, v } = r; r.chairs = true;
  // Centuries of dirt, and sawdust to hide it.
  for (let i = 0; i < 90; i++) m.at(u(chance(-4.8, 4.8)), Y + 0.004 + i * 0.00005, v(chance(-4.2, 4.2)), chance(0, 6), () => m.box("cloth", one([0x5a4a34, 0x6a583c, 0x3a3026]), 0, 0, 0, chance(0.1, 0.5), 0.004, chance(0.05, 0.3), "d"));
  for (const x of [-2.1, 0.5]) m.at(u(x), Y, v(-2.3), 0, () => m.stand("pub-bar"), V(1, 1.34, 0.86)); solidAt(u(-0.8), Y, v(-2.3), 5.2, 1.1, 0.8);
  m.at(u(-0.8), Y + 0.9, v(-4.2), 0, () => shelves(m, 5, 1.7, 4, stock([["bottle", 0.13], ["bottle", 0.15], ["jar", 0.23, 0x4a4030]], ["bottle", 0.14], [["bottle", 0.17], ["butterbeer", 0.2]], ["bottle", 0.13]), { d: 0.3, }));
  for (const [x, k] of [[-2.9, "cask"], [-1.5, "butterbeer"], [-0.4, "bottle"], [0.8, "till"]]) m.at(u(x), Y + 1.07, v(-2.3), 0, () => put(m, k), k === "cask" ? 0.8 : 1);
  for (const x of [-2.4, -1.2, 0, 1.2]) { m.at(u(x), Y, v(-1.5), x, () => put(m, "stool", 0x6a5444)); drum(u(x), v(-1.5), 0.2, Y, Y + 0.6); }
  // The head itself, over the bar.
  m.at(u(-0.8), Y + 2.13, v(-3.76), 0, () => m.stand("boar")); goats(r, u(-3.1), Y, v(-0.4));
  hearth(r, u(-4.5), v(0.6), PI / 2, 0.52);
  const T_ = [[-2.5, 1.6, [[300, 0.7], [303, 3.5]]], [2.6, -0.6, [[306, 2.2], [null, 5]]], [0.1, 1.9, [[null, 1], [null, 3.6]]], [4, 2.6, []]];
  T_.forEach(([x, z, who], i) => { m.at(u(x), Y, v(z), i, () => put(m, "tavern", 0.55), V(1, 1, 1), 0, i === 2 ? 0.03 : 0); drum(u(x), v(z), 0.5, Y, Y + 0.8); who.forEach(([id, a], k) => { r.guest(id, u(x), v(z), a, 0.92, "Slytherin"); if (id !== null) m.at(u(x) + sin(a) * 0.3, Y + 0.77, v(z) + cos(a) * 0.3, k, () => m.stand("goblet")); }); m.tube("cloth", 0xd8c8a0, u(x), Y + 0.77, v(z), 0.035, 0.06, 8); r.flame(u(x), Y + 0.88, v(z), 0.07, i < 3 ? 3 : 0, WARM); });
  for (const [x, z] of [[4.3, -3.6], [4.4, -2.8], [3.6, -3.9], [-4.5, 3.8]]) { m.at(u(x), Y, v(z), x, () => put(m, "barrel")); drum(u(x), v(z), 0.33, Y, Y + 0.9); }
  // A portrait of a girl, who is not always in it.
  m.at(u(1.9), Y + 1.85, v(-4.36), 0, () => framed(m, 0.7, 0.9, 0x2a3a34, () => m.ball("cloth", 0xe0c0a0, 0, 0.1, 0.03, 0.17, 0.22, 0.02, 10).ball("cloth", 0xd8b060, 0, 0.16, 0.025, 0.26, 0.26, 0.02, 10).ball("cloth", 0x6a8ab0, 0, -0.28, 0.03, 0.4, 0.5, 0.02, 10)));
  lantern(r, u(-2.2), Y + 2, v(-2.8), 0.8, 4, [1, 0.62, 0.3]); lantern(r, u(0.7), Y + 2, v(-2.8), 0.8, 4, [1, 0.62, 0.3]); lantern(r, u(3), Y + 2, v(1.6), 0.8, 3, [1, 0.62, 0.3]);
  post(r, "aberforth", { x: u(-0.5), y: Y, z: v(-3.2), yaw: 0, reach: 3 });
  r.drinks = true;
}

// Builds the lot, and opens the doors in the village.
const LINES = { broomsticks: "Warmth, noise and butterbeer", honeydukes: "The smell of hot sugar", zonkos: "Something goes off as you open the door", scrivenshafts: "Ink, parchment and a hundred quills", dervish: "Everything ticks", gladrags: "Mind the pins", post: "Feathers, string and sealing wax", puddifoots: "Steam, lace and confetti", hogshead: "It smells strongly of goats" };
export function shops() {
  for (const f of [broomsticks, honeydukes, zonkos, scrivenshafts, dervish, gladrags, postOffice, puddifoots, hogshead]) f();
  return all;
}
export function shopDoors() {
  for (const r of all) {
    const { lot, title } = SHOPS[r.shop], [x, z] = doormat(lot);
    r.porch = [x, z, lot.yaw, height(x, z)];
    warp([x, height(x, z), z, lot.yaw], [r.door[0], Y, r.door[1], PI], `${title}  ·  ${LINES[r.shop]}`, "Hogsmeade");
  }
}
export { Y, one, chance, tone, shelves, stock, counter, lantern, hearth, framed, premises, frogs, floating, writing, tape };
