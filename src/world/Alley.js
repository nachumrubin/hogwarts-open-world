// Diagon Alley out of doors: the yard behind the Leaky Cauldron, the crooked street, Gringotts at
// the top of it and Knockturn Alley down the side. Nothing here is made until somebody goes
// into the pub, and then a piece at a time.
import * as T from "three";
import { stage } from "./LineKit";
import { light as phone } from "../light";
import { barriers, block, camera, clock, lampPower, scene } from "../kit";
import { burning } from "../air";
import { roomAt } from "../castle/Frame";
import { Mason } from "../castle/Mason";
import { goods } from "../castle/Shops";
import { creature } from "../creatures";
import { ALLEY, BEYOND, LINE_END, KNOCK, PUB, SQUARE, TOP, X, YARD, Z, alleyGround, arch, clear, crook, edge, middle, mouth, rise } from "./AlleyLand";
import { LOTS } from "./AlleyLots";
import { BRASS, IRON, SCALE, chance, hanging, house, lamplight, lantern, materials, one, register, reseed } from "./AlleyHouses";
import { speak } from "../voices";
import { brickArch } from "./BrickArch";
import { shoppers } from "./AlleyFolk";
import { fetchModel } from "../castle/Served";
import { orrery, towards, watcher } from "../castle/Watcher";

const { sin, cos, PI, abs, min, max, hypot, floor, round, atan2, random } = Math;
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---- Wares ---------------------------------------------------------------
const COPPER = 0xb8683c, PEWTER = 0x8c9196, SILVER = 0xc4c8cc;
export function cauldron(m, r, metal = 0x3a3836) {
  m.lathe("gilt", metal, 0, 0, 0, [[0, 0.12 * r], [0.55 * r, 0.14 * r], [0.92 * r, 0.5 * r], [r, 0.95 * r], [0.86 * r, 1.45 * r], [0.98 * r, 1.55 * r], [0.98 * r, 1.64 * r], [0.84 * r, 1.62 * r], [0.8 * r, 1.3 * r], [0, 1.22 * r]], 18);
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; m.beam("gilt", metal, [sin(a) * r * 0.6, r * 0.32, cos(a) * r * 0.6], [sin(a) * r * 0.78, 0, cos(a) * r * 0.78], 0.13 * r); }
  for (const e of [-1, 1]) m.beam("gilt", metal, [e * r * 0.98, r * 1.42, -0.1 * r], [e * r * 1.14, r * 1.24, 0], 0.07 * r).beam("gilt", metal, [e * r * 1.14, r * 1.24, 0], [e * r * 0.98, r * 1.42, 0.1 * r], 0.07 * r);
}
const METALS = [0x3a3836, 0x3a3836, COPPER, BRASS, PEWTER, SILVER];
const birdcage = (m, r = 0.17) => { m.tube("gilt", BRASS, 0, 0, 0, r, 0.03, 12); for (let i = 0; i < 10; i++) { const a = i * PI / 5, x = sin(a) * r, z = cos(a) * r; m.beam("gilt", BRASS, [x, 0.02, z], [x, r * 1.7, z], 0.008).beam("gilt", BRASS, [x, r * 1.7, z], [0, r * 2.6, 0], 0.008); } m.ball("cloth", one([0xe8e2d4, 0x7a5a3c, 0xa89a86, 0x3c3632]), 0, r * 0.75, 0, r * 0.75, r * 1.2, r * 0.75, 8); m.ball("gilt", BRASS, 0, r * 2.7, 0, 0.03); };
const skull = (m) => m.ball("cloth", 0xcfc4a4, 0, 0.11, 0, 0.17, 0.19, 0.2, 10).box("cloth", 0xc4b896, 0, 0.03, 0.05, 0.1, 0.06, 0.1).ball("plain", 0x14110e, -0.04, 0.1, 0.09, 0.05).ball("plain", 0x14110e, 0.04, 0.1, 0.09, 0.05);
const spines = (m) => { for (let i = 0; i < 6; i++) { const h = chance(0.2, 0.3); m.box("cloth", one([0x7a1f24, 0x1f4a3a, 0x24366e, 0x6b4420, 0x4a2660, 0x8a7440]), -0.15 + i * 0.058, h / 2, 0, chance(0.035, 0.054), h, 0.2).box("gilt", BRASS, -0.15 + i * 0.058, h * 0.8, 0.101, 0.03, 0.012, 0.004); } };
const candle = (m, h = chance(0.12, 0.34), c = one([0xd8d0b0, 0x4c5a34, 0x3a2a3c, 0x7a2a24])) => m.tube("cloth", c, 0, 0, 0, 0.035, h, 8).ball("lamp", 0xffc070, 0, h + 0.03, 0, 0.03, 0.06, 0.03, 6);
const FILL = {
  cauldrons: (m, i, up) => cauldron(m, up ? 0.12 : 0.17, METALS[(i * 5 + up) % 6]),
  jars: (m, i) => (i % 3 ? goods.jar(m, one([0x5a7a3a, 0x8a5a2a, 0x6a3a5a, 0x3a5a6a, 0xa8882a])) : goods.bottle(m)),
  cages: (m) => birdcage(m, 0.15), books: (m, i, up) => (up || i % 2 ? spines(m) : goods.books(m)),
  robes: (m, i, up) => (up ? goods.hat(m) : i % 2 ? m.at(0, 0, 0, 0, () => goods.robe(m), 0.78) : goods.cloth(m)),
  jokes: (m, i, up) => goods[up ? one(["bombs", "top", "carton"]) : one(["rocket", "box_", "bombs"])](m), tea: (m, i, up) => goods[up ? "teacup" : i % 2 ? "teapot" : "teacup"](m),
  ices: (m, i, up) => { m.lathe("gilt", SILVER, 0, 0, 0, [[0.07, 0], [0.02, 0.03], [0.02, 0.1], [0.1, 0.2]], 12); for (const [x, y, c] of [[-0.04, 0.22, 0xf0d0d4], [0.04, 0.22, 0xf2e6c4], [0, 0.29, 0xb88a70]]) m.ball("cloth", c, x, y, 0, 0.11); },
  brass: (m, i) => goods[["armillary", "scales", "gadget", "top"][i % 4]](m), papers: (m, i) => goods[i % 2 ? "letters" : "scrolls"](m), quills: (m, i, up) => goods[up ? "ink" : "quill"](m),
  quidditch: (m, i, up) => (up ? m.ball(i % 2 ? "gilt" : "cloth", i % 2 ? 0xe0b030 : 0x7a2a18, 0, 0.1, 0, i % 2 ? 0.1 : 0.2) : m.at(0, 0, 0, 0, () => m.beam("oak", 0xb8845a, [0, 0.02, 0.1], [0, 1.2, -0.5], 0.03).lathe("cloth", 0xa8854a, 0, 0, 0.12, [[0.02, 0], [0.09, 0.14], [0.05, 0.34], [0.02, 0.4]], 9))),
  wand: (m, i, up) => { if (up) for (let k = 0; k < 4; k++) m.box("cloth", one([0x4a3a2c, 0x5a2a24, 0x2c3a34, 0x3a3044]), 0, 0.025 + k * 0.05, 0, 0.36, 0.045, 0.1); else if (i === 1) m.box("cloth", 0x5a2a5a, 0, 0.05, 0, 0.42, 0.1, 0.26).beam("oak", 0x8a5a34, [-0.16, 0.12, 0.05], [0.17, 0.12, -0.04], 0.014); },
  sweets: (m, i) => goods[["jar", "lollipops", "fudge"][i % 3]](m), skulls: skull, candles: (m) => candle(m), bottles: (m) => goods.bottle(m),
  dark: (m, i, up) => (i % 3 === 0 ? skull(m) : i % 3 === 1 ? goods.bottle(m, 0x2a3a2a) : candle(m)),
};
export { FILL, birdcage, skull, spines, candle, METALS };

// ---- What stands about ---------------------------------------------------
const crate = (m, w = 0.7, h = 0.5, d = 0.55) => { m.box("planks", 0x8a7460, 0, h / 2, 0, w - 0.06, h - 0.04, d - 0.06); for (const y of [0.06, h * 0.5, h - 0.06]) for (const e of [-1, 1]) m.box("planks", 0xb09a80, 0, y, e * d / 2, w, h * 0.24, 0.03).box("planks", 0xb09a80, e * w / 2, y, 0, 0.03, h * 0.24, d); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box("planks", 0x9a846c, a * (w / 2 - 0.03), h / 2, b * (d / 2 + 0.02), 0.07, h, 0.03); };
const wheel = (m, x, y, z, r) => { for (let i = 0; i < 14; i++) { const a = i * PI / 7, b = a + PI / 7; m.beam("timber", 0x9a7a5c, [x, y + r * sin(a), z + r * cos(a)], [x, y + r * sin(b), z + r * cos(b)], 0.06, 0.05); if (i % 2) m.beam("timber", 0x9a7a5c, [x, y, z], [x, y + r * sin(a), z + r * cos(a)], 0.035); } m.ball("timber", 0x7a5c44, x, y, z, 0.16); };
const PROPS = {
  "cauldron-stack": [1.5, 1.2, 1.5, (m) => { for (const [x, y, z, r, k] of [[-0.36, 0, 0, 0.36, 0], [0.4, 0, 0.06, 0.34, 2], [0.02, 0.52, 0, 0.31, 3], [0.06, 0.98, 0.02, 0.22, 4], [0.66, 0, 0.52, 0.2, 5], [-0.62, 0, 0.5, 0.17, 2], [-0.1, 0, 0.52, 0.23, 0]]) m.at(x, y, z, x * 3, () => cauldron(m, r, METALS[k])); }],
  barrow: [1.3, 2.2, 1.6, (m) => { m.box("planks", 0xb09a80, 0, 0.72, 0, 1.15, 0.06, 1.7); for (const e of [-1, 1]) { m.box("planks", 0xa08a70, e * 0.56, 0.86, 0, 0.05, 0.26, 1.7); wheel(m, e * 0.66, 0.42, 0.24, 0.42); m.beam("timber", 0x9a7a5c, [e * 0.42, 0.7, -0.7], [e * 0.4, 0.86, -1.5], 0.055).beam("timber", 0x9a7a5c, [e * 0.45, 0.7, -0.62], [e * 0.45, 0, -0.62], 0.07); } for (const z of [-0.84, 0.84]) m.box("planks", 0xa08a70, 0, 0.86, z, 1.15, 0.26, 0.05); for (let i = 0; i < 46; i++) m.ball("cloth", one([0xb8402c, 0xd89a2c, 0x7a9a34, 0x8a3a5a]), chance(-0.46, 0.46), 0.86 + chance(0, 0.16), chance(-0.74, 0.74), 0.14, 0.13, 0.14, 7); for (const a of [-0.5, 0.5]) for (const z of [-0.8, 0.8]) m.beam("timber", 0x9a7a5c, [a, 0.8, z], [a, 2.05, z], 0.05); for (let i = 0; i < 8; i++) { const z0 = -0.95 + i * 0.2375, z1 = z0 + 0.2375, c = i % 2 ? 0xe8dcc0 : 0x7a2c34; m.quad("cloth", c, V(0, 2.4, z0), V(0, 2.4, z1), V(0.72, 1.98, z1), V(0.72, 1.98, z0)).quad("cloth", c, V(-0.72, 1.98, z0), V(-0.72, 1.98, z1), V(0, 2.4, z1), V(0, 2.4, z0)); } }],
  "book-cart": [1.3, 0.85, 2],
  crates: [1.45, 1.05, 0.9, , 0.82],
  "owl-cages": [1.2, 0.9, 1.5, (m) => { m.at(-0.32, 0, 0, 0, () => crate(m, 0.6, 0.5, 0.5)); m.at(-0.32, 0.5, 0, 0, () => birdcage(m, 0.24)); m.at(0.3, 0, 0.05, 0, () => birdcage(m, 0.28)); m.at(0.02, 0, 0.44, 0, () => birdcage(m, 0.18)); m.at(0.36, 0.76, 0.02, 0, () => birdcage(m, 0.17)); }],
  "barrel-goods": [1.2, 1.05, 0.95, , 0.88],
  "spice-stall": [2.7, 1.45, 2.5],
  "cafe-set": [2.2, 1.1, 0.9, (m) => {
    m.tube("timber", 0xd8c0a0, 0, 0, 0, 0.022, 2.4, 8);
    for (let i = 0; i < 12; i++) { const a = i * PI / 6, b = a + PI / 6, R = 1.35, c = i % 2 ? 0xf0ead8 : 0xd98a94, P = (q, r, y) => V(sin(q) * r, y, cos(q) * r); m.poly("cloth", c, [P(a, R, 2.02), P(b, R, 2.02), V(0, 2.46, 0)]).poly("cloth", c, [P(a, R, 2.02), P((a + b) / 2, R, 1.86), P(b, R, 2.02)]); }
    m.at(0.18, 0.735, 0.12, 0, () => FILL.ices(m)); m.at(-0.2, 0.735, -0.08, 0, () => FILL.ices(m));
  }],
  "flower-stall": [1.8, 1, 1.2, (m) => { for (let j = 0; j < 3; j++) { m.box("planks", 0xa08a70, 0, 0.16 + j * 0.26, 0.3 - j * 0.3, 1.7, 0.05, 0.32); for (let i = 0; i < 5; i++) m.at(-0.66 + i * 0.33, 0.19 + j * 0.26, 0.3 - j * 0.3, 0, () => { m.lathe("gilt", 0x8a9094, 0, 0, 0, [[0.07, 0], [0.1, 0.2], [0.09, 0.2], [0, 0.16]], 10); const c = one([0xd8607a, 0xe8d8d0, 0xe0b040, 0x8a5ab8, 0xc8402c, 0x5a7ac8]); for (let k = 0; k < 12; k++) { const x = chance(-0.13, 0.13), z = chance(-0.13, 0.13), y = 0.3 + chance(0, 0.14); m.ball("cloth", k % 3 ? c : 0x4c7034, x, y, z, 0.09, 0.08, 0.09, 5); } m.lathe("cloth", 0x3f5e2c, 0, 0.18, 0, [[0.06, 0], [0.15, 0.14], [0.05, 0.2]], 8); }); } }],
  dustbin: [0.6, 0.6, 0.9, (m) => { m.lathe("gilt", 0x7a8084, 0, 0, 0, [[0, 0], [0.25, 0], [0.28, 0.72], [0.31, 0.74], [0.3, 0.8], [0.1, 0.88], [0, 0.88]], 16).beam("gilt", 0x6a7074, [-0.07, 0.9, 0], [0.07, 0.9, 0], 0.03); for (const y of [0.2, 0.45]) m.tube("gilt", 0x6a7074, 0, y, 0, 0.275, 0.025, 16); }],
  barrel: [0.7, 0.7, 0.9, (m) => goods.barrel(m)],
};
// Those the owner has models of. A parasol and two sundaes are added to the table.
const MADE = new Set(["book-cart", "crates", "barrel-goods", "cafe-set", "spice-stall"]);
// kind, u from the middle of the street (or `null` for the edge), s, turn. `e`: which side it stands against.
const OUT = [
  ["cauldron-stack", -1, 2.4], ["cauldron-stack", -1, 5.4], ["barrel-goods", -1, 9.2], ["owl-cages", -1, 14.6], ["owl-cages", -1, 17.2], ["book-cart", -1, 27.4], ["book-cart", -1, 30.4], ["crates", -1, 37], ["barrel", -1, 47.8], ["flower-stall", 1, 36], ["crates", 1, 10.4], ["owl-cages", 1, 18.6], ["barrel-goods", 1, 45.4], ["crates", 1, 50.6], ["cauldron-stack", 1, 50], ["barrel", 1, 58.4], ["barrel-goods", 1, 70.6], ["crates", 1, 85], ["barrel", 1, 86], ["barrel-goods", -1, 75.4], ["crates", -1, 92.6], ["book-cart", 1, 97], ["barrel", -1, 97.4],
];
const FREE = [["cafe-set", -4.6, 57.6, 0.4], ["cafe-set", -5, 61.4, 1.3], ["cafe-set", -3.4, 64.2, 2.2], ["barrow", 2.65, 46.4, 0.25], ["spice-stall", -7.6, 116.6, 1.2], ["flower-stall", 8.2, 126, -1.3], ["barrow", 7.4, 116, -2.1], ["crates", -8.4, 126.4, 1.4], ["dustbin", 2.15, -0.75, 0], ["barrel", -2.3, -1, 0], ["crates", -2.05, -5.2, 1.4], ["barrel", 2.35, -5.9, 0]];

// ---- The bank ------------------------------------------------------------
// Snow-white, taller than anything near it, and not one of its storeys quite above the last.
function bank(m) {
  const W = 0xffffff, D = 0xe4e0da, y0 = alleyGround(X(0), Z(TOP + 3.6));
  m.at(X(0), y0, Z(TOP + 4.4), 0, () => {
    // Steps, and the wall behind the columns.
    for (let i = 0; i < 5; i++) m.box("snow", D, 0, -0.085 - i * 0.17, 2.45 + i * 0.42, 17.4 - (4 - i) * 0.5, 0.17, 0.44 + 0.02).box("snow", D, 0, -0.6 - i * 0.17, 1.2 + i * 0.2, 17, 1, 2.6);
    m.box("snow", D, 0, -0.1, 1, 17.8, 0.2, 2.8);
    const front = (w, h, z, holes, y = 0) => m.wall("snow", W, [w / 2, z], [-w / 2, z], y, y + h, holes);
    front(16.6, 9.6, 0, [{ at: 8.3, y: 0, w: 3.6, h: 5.4, deep: 0.9, arch: false }, ...[-5.8, 5.8].map((x) => ({ at: 8.3 - x, y: 1.6, w: 1.5, h: 4.6, deep: 0.5, arch: false }))]);
    for (const x of [-5.8, 5.8]) { m.quad("pane", 0xffffff, V(x - 0.75, 1.6, -0.45), V(x + 0.75, 1.6, -0.45), V(x + 0.75, 6.2, -0.45), V(x - 0.75, 6.2, -0.45), [[0, 0], [1, 0], [1, 1], [0, 1]]); for (let i = 0; i < 5; i++) m.beam("plain", 0x5a4a2c, [x - 0.6 + i * 0.3, 1.6, -0.3], [x - 0.6 + i * 0.3, 6.2, -0.3], 0.05); }
    // The Alley ends on either hand in old garden walls, with roofs behind.
    for (const e of [-1, 1]) { m.box("brick", 0xd8ccc4, e * 12, 2.4, 1.2, 7, 7.2, 0.6).box("snow", D, e * 12, 6.1, 1.2, 7.2, 0.24, 0.9); m.at(e * 13.2, 0, -7, e * 0.05, () => m.box("brick", 0xc8b4a8, 0, 4, 0, 10.5, 10, 7).quad("tiles", 0xd8c8bc, V(-5.6, 8.7, 4), V(5.6, 8.7, 4), V(5.6, 12.8, 0), V(-5.6, 12.8, 0)).box("brick", 0xb8a498, e * 3, 12.6, -0.4, 1.1, 3, 0.8)); }
    // Burnished bronze doors.
    for (const e of [-1, 1]) { m.box("gilt", 0xa87434, e * 0.9, 2.7, -0.86, 1.76, 5.4, 0.12); for (let j = 0; j < 4; j++) { m.box("gilt", 0xc89048, e * 0.9, 0.75 + j * 1.3, -0.78, 1.3, 1.02, 0.05).box("gilt", 0x8c5c28, e * 0.9, 0.75 + j * 1.3, -0.75, 1.06, 0.8, 0.05); m.ball("gilt", 0xd8a858, e * 0.9, 0.75 + j * 1.3, -0.72, 0.36, 0.36, 0.1, 10); } m.ball("gilt", 0xe0b868, e * 0.2, 2.2, -0.72, 0.18); }
    // Columns, in three tiers that lean this way and that.
    const order = (n, w, z, h, r, y) => { for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * w; if (n === 6 && abs(x) < 1) continue; m.box("snow", D, x, y + 0.12, z, r * 2.7, 0.24, r * 2.7).lathe("snow", W, x, y + 0.24, z, [[r * 1.25, 0], [r * 1.25, 0.12], [r, 0.26], [r * 1.02, h * 0.35], [r * 0.84, h - 0.75], [r * 1.05, h - 0.62], [r * 1.3, h - 0.42], [r * 1.3, h - 0.3]], 16).box("snow", D, x, y + h - 0.1, z, r * 2.8, 0.22, r * 2.8); } };
    const slab = (w, d, z, y, h = 0.9) => m.box("snow", W, 0, y + h / 2, z, w, h, d).box("snow", D, 0, y + h + 0.1, z, w + 0.5, 0.2, d + 0.5).box("snow", W, 0, y + h + 0.3, z, w + 0.8, 0.22, d + 0.8);
    order(6, 14.8, 1.35, 7.6, 0.56, 0); slab(16.4, 2.6, 0.9, 7.6, 1.5);
    m.poly("snow", W, [V(-8.3, 9.6, 2.1), V(8.3, 9.6, 2.1), V(0, 12, 2.1)]).beam("snow", D, [-8.6, 9.6, 2.2], [0, 12.15, 2.2], 0.36, 0.5).beam("snow", D, [8.6, 9.6, 2.2], [0, 12.15, 2.2], 0.36, 0.5);
    m.slab("snow", W, -8.3, 8.3, 0, 10.4, -13, -0.02, "fdb").box("snow", D, 0, 10.3, -6.5, 16.8, 0.3, 13.6);
    m.at(0, 9.8, -1.6, 0.03, () => { m.box("snow", W, 0, 4, -4, 13.4, 8, 8); order(5, 11.6, 0.55, 6.2, 0.42, 0.8); slab(12.8, 1.8, 0.2, 7, 0.9); for (const x of [-4.35, -1.45, 1.45, 4.35]) m.box("plain", 0x2c3238, x, 3.9, 0.02, 1.2, 3.6, 0.06).box("snow", D, x, 5.8, 0.08, 1.6, 0.24, 0.2).box("snow", D, x, 1.98, 0.1, 1.5, 0.2, 0.24); }, 1, 0, 0.018);
    m.at(0.3, 18, -2.6, -0.05, () => { m.box("snow", W, 0, 3, -3, 10, 6, 6); order(4, 8.6, 0.4, 5, 0.34, 0.5); slab(9.4, 1.4, 0.1, 5.6, 0.7); for (const x of [-2.87, 0, 2.87]) m.box("plain", 0x2c3238, x, 3, 0.02, 0.95, 2.8, 0.06).box("snow", D, x, 4.5, 0.08, 1.3, 0.2, 0.18); m.poly("snow", W, [V(-4.9, 6.5, 0.8), V(4.9, 6.5, 0.8), V(0, 8.2, 0.8)]); m.poly("snow", D, [V(5.1, 6.5, 0.9), V(5.1, 6.5, -6), V(0, 8.3, -6), V(0, 8.3, 0.9)]).poly("snow", D, [V(-5.1, 6.5, -6), V(-5.1, 6.5, 0.9), V(0, 8.3, 0.9), V(0, 8.3, -6)]); }, 1, 0, -0.026);
    m.at(-0.2, 25.6, -5.4, 0, () => { m.lathe("snow", W, 0, 0, 0, [[2.5, 0], [2.5, 0.4], [2.2, 0.5], [2.2, 2.6], [2.6, 2.7], [2.6, 3]], 20).lathe("gilt", 0xb8a068, 0, 3, 0, [[2.4, 0], [2.15, 0.9], [1.5, 1.7], [0.6, 2.2], [0.14, 2.35], [0.1, 3.4], [0, 3.6]], 20); }, 1, 0, 0.03);
    for (const e of [-1, 1]) m.at(e * 3.2, 0, 1.5, 0, () => m.lathe("gilt", 0x8a6a3a, 0, 0, 0, [[0.34, 0], [0.3, 0.1], [0.07, 0.2], [0.06, 2.5], [0.2, 2.6], [0.26, 2.7]], 10).lathe("lamp", 0xffd08a, 0, 2.7, 0, [[0.16, 0], [0.24, 0.3], [0.1, 0.5], [0, 0.55]], 10));
  });
}
// What it says over the doors.
function motto(root) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 96; const g = c.getContext("2d"); g.clearRect(0, 0, 1024, 96); g.fillStyle = "#6a5a3a"; g.font = "74px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.letterSpacing = "16px"; g.fillText("GRINGOTTS BANK", 520, 50);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const o = new T.Mesh(new T.PlaneGeometry(9.6, 0.9), new T.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(X(0), alleyGround(X(0), Z(TOP + 3.6)) + 8.4, Z(TOP + 4.4) + 2.22); root.add(o);
}

// ---- The ground ----------------------------------------------------------
// Setts down the middle, worn flags along the fronts.
function paving(m, s0, s1) {
  const N = phone ? 1.6 : 1.1, n = Math.ceil((s1 - s0) / N), strips = [[0, 0.13, "flags"], [0.13, 0.3, "cobbles"], [0.3, 0.5, "cobbles"], [0.5, 0.7, "cobbles"], [0.7, 0.87, "cobbles"], [0.87, 1, "flags"]];
  const P = (s, k) => { const a = edge(-1, s) - 0.35, b = edge(1, s) + 0.35, u = a + (b - a) * k, mid = abs(k - 0.5) * 2; return V(X(u), ALLEY.y + rise(min(u, u > mouth ? mouth : u), s) - 0.035 * (1 - mid ** 2) - (k > 0.12 && k < 0.88 ? 0.02 : 0), Z(s)); };
  for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n; for (const [j, k, mat] of strips) { const w = 0.82 + 0.16 * sin(a * 1.7 + j * 9) * sin(a * 0.61), c = new T.Color(w * (mat === "flags" ? 1.02 : 1), w * (mat === "flags" ? 0.98 : 0.985), w * (mat === "flags" ? 0.92 : 0.97)).getHex(); m.quad(mat, c, P(a, j), P(a, k), P(b, k), P(b, j)); } }
}
function yard(m) {
  const { half, deep } = YARD, y = ALLEY.y, z0 = Z(0), z1 = Z(-deep);
  m.slab("cobbles", 0xc8c0b8, X(-half - 0.3), X(half + 0.3), y - 0.3, y, z0 - 1.2, z1, "dlrbf");
  for (const e of [-1, 1]) { m.box("brick", 0xd0c0b4, X(e * (half + 0.2)), y + 1.85, (z0 + z1) / 2, 0.4, 3.7, deep + 0.2, "d").box("flags", 0xc0b8ac, X(e * (half + 0.2)), y + 3.76, (z0 + z1) / 2, 0.52, 0.12, deep + 0.3); m.box("brick", 0xd0c0b4, X(e * (half + 0.62)), y + 1.6, z0 - 0.3, 0.9, 3.8, 0.5); }
  m.box("flags", 0xc0b8ac, X(0), y + 3.78, z0, half * 2 + 1.2, 0.12, 0.42);
  // The back of the pub, and what London keeps behind it.
  m.at(X(0), y, z1, PI, () => {
    m.wall("brick", 0xb8a89c, [5, 0], [-5, 0], 0, 9, [{ at: 5, y: 0, w: 1.2, h: 2.2, deep: 0.3, arch: false }]).box("planks", 0x6a5848, 0, 1.1, -0.24, 1.2, 2.2, 0.08).box("flags", 0xb8b0a4, 0, 2.32, 0.03, 1.6, 0.24, 0.12); for (const q of [0.4, 1.75]) m.box("plain", IRON, 0, q, -0.18, 1, 0.06, 0.03);
    for (const [x, h] of [[-1.7, 1], [1.8, 1.1], [-1.5, 4.2], [1.5, 4.2], [0, 6.9], [-3.6, 4.2], [3.6, 6.6]]) { m.quad("pane", 0xffffff, V(x - 0.45, h, 0.03), V(x + 0.45, h, 0.03), V(x + 0.45, h + 1.2, 0.03), V(x - 0.45, h + 1.2, 0.03), [[0, 0], [0.5, 0], [0.5, 0.25], [0, 0.25]]); for (const e of [-1, 0, 1]) m.box("paint", 0x8a8070, x + e * 0.45, h + 0.6, 0.05, 0.07, 1.26, 0.06); m.box("flags", 0xb8b0a4, x, h - 0.06, 0.07, 1.1, 0.12, 0.16); }
    m.beam("plain", 0x2c2e30, [2.7, 0, 0.1], [2.7, 9, 0.1], 0.1); lantern(m, 0.95, 2, 0.62, 0.9);
    m.poly("brick", 0xb8a89c, [V(-5, 9, 0), V(5, 9, 0), V(0, 12.4, 0)]).quad("tiles", 0x8a8078, V(-5.3, 8.8, 0.3), V(0, 12.6, 0.3), V(0, 12.6, -8), V(-5.3, 8.8, -8)).quad("tiles", 0x8a8078, V(0, 12.6, 0.3), V(5.3, 8.8, 0.3), V(5.3, 8.8, -8), V(0, 12.6, -8));
    for (const [x, w, h, c] of [[-11, 11, 11, 0xa09084], [11, 11, 12.5, 0xb0a090]]) { m.slab("brick", c, x - w / 2, x + w / 2, 0, h, -7, -1, "db"); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) m.quad("pane", 0xffffff, V(x - 4.4 + i * 2.6, 2 + j * 3.2, -0.97), V(x - 3.4 + i * 2.6, 2 + j * 3.2, -0.97), V(x - 3.4 + i * 2.6, 3.7 + j * 3.2, -0.97), V(x - 4.4 + i * 2.6, 3.7 + j * 3.2, -0.97), [[0, 0], [0.5, 0], [0.5, 0.25], [0, 0.25]]); }
  });
  for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1; m.at(X(e * chance(half - 0.35, half - 0.02)), y, Z(-chance(0.3, deep - 0.6)), chance(0, 6), () => m.poly("cloth", one([0x5a7034, 0x4a5e2c, 0x6a7a3c]), [V(-0.03, 0, 0), V(0.03, 0, 0), V(chance(-0.12, 0.12), chance(0.12, 0.34), 0.05)]).poly("cloth", 0x55692f, [V(0, 0, -0.03), V(0, 0, 0.03), V(0.06, chance(0.1, 0.26), 0.02)])); }
}
function knockturn(m) {
  const N = 40; for (let i = 0; i < N; i++) { const a = -0.6 + (KNOCK.long + 2) * i / N, b = -0.6 + (KNOCK.long + 2) * (i + 1) / N, P = (q, e) => V(X(mouth + q), alleyGround(X(mouth + max(0.05, q)), Z(crook(max(0, q)))) + 0.004, Z(crook(max(0, q)) + e * (KNOCK.half + 0.7))), w = 0.5 + 0.1 * sin(a * 2.1); for (const [j, k] of [[-1, 0], [0, 1]]) m.quad("cobbles", new T.Color(w, w * 0.96, w * 0.9).getHex(), P(a, j), P(b, j), P(b, k), P(a, k)); }
  // Where it ends: a wall, and steps to a door nobody answers.
  const q = KNOCK.long + 0.4, x = X(mouth + q), z = Z(crook(q)), y = alleyGround(x - 0.5, z);
  m.at(x + 0.2, y, z, -PI / 2, () => { m.box("brick", 0x7a6e66, 0, 5, -0.3, 6, 11, 0.6); for (let i = 0; i < 3; i++) m.box("flags", 0x8a8278, 0, 0.09 + i * 0.18, 0.62 - i * 0.3, 1.8, 0.18, 0.32); m.box("planks", 0x4a3e34, 0, 1.65, 0.04, 1.1, 2.2, 0.08); lantern(m, 0.95, 2.4, 0.6, 0.9); });
  // Old rags and lines between the walls.
  for (const k of [5, 12.5, 21, 29, 37]) { const Y = alleyGround(X(mouth + k), Z(crook(k))), a = [X(mouth + k - 0.6), Y + 5.2, Z(crook(k) + 2.7)], b = [X(mouth + k + 0.8), Y + 4.8, Z(crook(k) - 2.7)]; m.beam("plain", 0x3a342c, a, b, 0.02); for (let i = 1; i < 5; i++) { const t = i / 5, P = (h, w) => V(a[0] + (b[0] - a[0]) * (t + w), a[1] + (b[1] - a[1]) * t - h, a[2] + (b[2] - a[2]) * (t + w)); m.quad("cloth", one([0x4a443c, 0x3a3a34, 0x54483c, 0x2e2c30]), P(chance(0.5, 1), -0.05), P(chance(0.6, 1.1), 0.05), P(0, 0.06), P(0, -0.06)); } }
}

// ---- All of it -----------------------------------------------------------
export function alley(audioCalls) {
  const root = new T.Group(); root.name = "Diagon Alley"; root.visible = false; scene.add(root);
  barriers.push((x, y, z, r) => z > BEYOND && !clear(x, z, r));
  for (const o of LOTS) if (o.name) register(o);
  const INN = { name: "The Leaky Cauldron", colour: 0x1d1a18, ink: "#c9a04c", goods: "bottles", sign: "cauldron", model: "pub-front", board: 3.35, hang: -2.3, door: 0 }; register(INN);
  const updates = [], calls = [], pools = [];
  let wall, folk, ready = false, was = false, said = 0;
  // Wares behind glass: no shadows of their own, and nothing to see from down the street.
  const FINE = new Set(["cloth", "gilt", "oak", "plain", "crystal", "sign", "inside", "glass", "board"]), small = [], SEEN = phone ? 42 : 75;
  const piece = (draw, houses) => () => { const m = new Mason(SCALE); draw(m); const g = m.build(materials(), (o, k) => { const thin = ["glass", "crystal"].includes(k); o.castShadow = !thin && k !== "lamp" && k !== "inside" && k !== "board" && !(houses && FINE.has(k)) && !(phone && ["cobbles", "flags", "gilt", "cloth", "planks", "sign", "paint"].includes(k)); o.receiveShadow = k !== "lamp"; o.geometry.computeBoundingSphere(); if (houses && ["cloth", "gilt", "oak", "crystal"].includes(k)) small.push(o); if (thin) o.renderOrder = 4; }); root.add(g); };
  const build = (m, o, i) => { reseed(1000 + i * 37); m.at(o.x, o.y, o.z, o.yaw, () => house(m, o.w, { ...o, goods: o.goods && FILL[o.goods] }), 1, 0, (chance() - 0.5) * 0.012); };
  const prop = (m, kind, x, z, yaw) => { const [w, d, h, draw, size = 1] = PROPS[kind], y = alleyGround(x, z); if (MADE.has(kind)) models.place(kind, x, y - 0.01, z, yaw, size); if (draw) m.at(x, y, z, yaw, () => draw(m)); block(x, z, w * 0.86, d * 0.86, y - 0.3, h, yaw); };
  const CHUNKS = phone ? [[-9, 41], [41, 89], [89, 140]] : [[-9, 20], [20, 41], [41, 66], [66, 89], [89, 107], [107, 140]];
  const street = LOTS.filter((o) => !o.dark), dark = LOTS.filter((o) => o.dark);
  const models = stage(root); for (const o of LOTS) if (o.model) { const [x, z] = o.out(0, -o.set); models.place(o.model, x, o.y - 0.03, z, o.yaw); }
  const STEPS = [
    piece((m) => { reseed(3); yard(m); }), () => { wall = brickArch(root); },
    ...CHUNKS.flatMap(([a, b], n) => [-1, 1].map((side) => piece((m) => { street.forEach((o, i) => { if (o.side === side && o.at >= a && o.at < b) build(m, o, i); }); if (side < 0) paving(m, max(0.6, a), min(b, TOP + 1)); }, true))),
    ...CHUNKS.map(([a, b], n) => piece((m) => { reseed(50 + n); for (const [kind, e, s] of OUT) if (s >= a && s < b) { const u = edge(e, s) - e * 1.15; prop(m, kind, X(u), Z(s), e < 0 ? PI / 2 + chance(-0.15, 0.15) : -PI / 2 + chance(-0.15, 0.15)); } for (const [kind, u, s, yaw] of FREE) if (s >= a && s < b) prop(m, kind, X(u), Z(s), yaw); })),
    piece((m) => { reseed(9); knockturn(m); dark.forEach((o, i) => { if (i % 2) build(m, o, 60 + i); }); }, true), piece((m) => { dark.forEach((o, i) => { if (!(i % 2)) build(m, o, 60 + i); }); }, true),
    piece((m) => { reseed(12); bank(m); motto(root); }),
    () => { lamps(); charms(); folk = shoppers(root); },
  ];
  // Lamplight on the stones at night.
  function lamps() {
    const spots = []; for (const o of LOTS) if (o.name) { const [x, z] = o.out(o.dx - (o.door || 1) * 0.9, 1.1); spots.push([x, alleyGround(x, z) + 0.05, z, 2.6], [...((q) => [q[0], alleyGround(q[0], q[1]) + 0.05, q[1]])(o.out(o.dx ? -o.dx * 0.5 : 0, 1)), 3]); }
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, "rgba(255,170,80,.75)"); f.addColorStop(0.5, "rgba(255,140,60,.22)"); f.addColorStop(1, "rgba(255,130,50,0)"); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    const mat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, blending: T.AdditiveBlending, depthWrite: false }), o = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), mat, spots.length), at = new T.Object3D(); spots.forEach(([x, y, z, r], i) => { at.position.set(x, y, z); at.scale.setScalar(r); at.updateMatrix(); o.setMatrixAt(i, at.matrix); }); o.frustumCulled = false; o.renderOrder = 3; root.add(o);
    updates.push(() => { mat.opacity = lampPower.value * 0.6; o.visible = mat.opacity > 0.03; });
  }
  // Small magic: a hat that lifts itself, brews that stir themselves, a broom nobody is holding, owls with the post.
  function charms() {
    const by = (id) => LOTS.find((o) => o.enter === id), mats = materials();
    const thing = (draw) => { const m = new Mason(SCALE), g = new T.Group(); draw(m); g.add(m.build(mats, (o) => { o.castShadow = true; })); root.add(g); return g; };
    { const o = by("wheezes"), [x, z] = o.out(0, 1.1), y = o.y + 11.2, hat = thing((m) => { m.lathe("paint", 0x5a1f7a, 0, 0, 0, [[0, 0], [1.5, 0], [1.55, 0.08], [0.95, 0.14], [0.92, 0.5], [1.05, 1.9], [0, 1.95]], 24).tube("paint", 0xffc030, 0, 0.14, 0, 0.98, 0.34, 24); }), rabbit = thing((m) => { m.ball("cloth", 0xf0ece4, 0, 0.3, 0, 0.8, 0.8, 0.8, 12); for (const e of [-1, 1]) m.at(e * 0.18, 0.62, 0, 0, () => m.ball("cloth", 0xf0ece4, 0, 0.4, 0, 0.2, 0.9, 0.12, 8).ball("cloth", 0xe0a8a8, 0, 0.38, 0.04, 0.11, 0.7, 0.08, 8), 1, 0, -e * 0.18).ball("plain", 0x18120e, e * 0.16, 0.38, 0.35, 0.11); m.ball("cloth", 0xd88a90, 0, 0.26, 0.4, 0.12, 0.09, 0.09); });
      hat.position.set(x, y, z); rabbit.position.set(x, y + 0.05, z); rabbit.rotation.y = o.yaw; hat.rotation.y = o.yaw; updates.push((dt, p, t) => { const k = max(0, sin(t * 0.55)) ** 0.7; hat.position.y = y + 1.35 * k; hat.rotation.z = 0.16 * k; rabbit.scale.y = 0.35 + 0.65 * k; rabbit.rotation.y = o.yaw + 0.5 * sin(t * 1.9) * k; }); }
    { const o = by("cauldrons"), [x, z] = o.out(-o.dx * 0.75, 1.15), y = alleyGround(x, z), brew = new T.Mesh(new T.CircleGeometry(0.4, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0x6adf7a })), pot = thing((m) => cauldron(m, 0.5, COPPER)), spoon = thing((m) => m.beam("timber", 0xe0c8a8, [0, 0, 0], [0.22, 0.95, 0], 0.045)); pot.position.set(x, y, z); brew.position.set(x, y + 0.7, z); root.add(brew); block(x, z, 1, 1, y - 0.2, 1.1);
      const N = 26, puff = new T.InstancedMesh(new T.SphereGeometry(0.05, 6, 5), new T.MeshBasicMaterial({ color: 0x9cf0a0, transparent: true, opacity: 0.5, depthWrite: false }), N), at = new T.Object3D(); puff.frustumCulled = false; root.add(puff);
      updates.push((dt, p, t) => { const a = t * 1.7; spoon.position.set(x + 0.2 * sin(a), y + 0.62, z + 0.2 * cos(a)); spoon.rotation.y = a - PI / 2; brew.material.color.setHSL(0.36 + 0.05 * sin(t * 0.7), 0.55, 0.5); for (let i = 0; i < N; i++) { const k = (t * 0.32 + i / N) % 1; at.position.set(x + 0.28 * sin(i * 2.4) * (1 + 0.5 * k), y + 0.72 + k * 1.1, z + 0.28 * cos(i * 2.4) * (1 + 0.5 * k)); at.scale.setScalar((1 - k) * (0.5 + (i % 4) * 0.35)); at.updateMatrix(); puff.setMatrixAt(i, at.matrix); } puff.instanceMatrix.needsUpdate = true; }); }
    { const o = by("quidditch"), [x, z] = o.out(-o.dx * 0.35, 1.0), y = o.y, broom = thing((m) => { m.beam("oak", 0xd09a64, [0, 0.03, 0.95], [0, 0, -0.45], 0.036).lathe("gilt", BRASS, 0, 0, 0, [[0, 0]], 6); m.at(0, 0, -0.42, 0, () => m.lathe("cloth", 0xb08c50, 0, 0, 0, [[0.03, 0], [0.1, 0.16], [0.085, 0.4], [0.03, 0.66], [0, 0.68]], 12).tube("gilt", BRASS, 0, 0.02, 0, 0.045, 0.05, 10), 1, -PI / 2); }); updates.push((dt, p, t) => { broom.position.set(x, y + 2.05 + 0.06 * sin(t * 1.2), z); broom.rotation.set(0.05 * sin(t * 0.9), o.yaw + PI / 2 + 0.12 * sin(t * 0.4), 0.06 * sin(t * 1.4), "YXZ"); }); }
    // Lanterns that hang on nothing, over the café tables.
    { const N = 14, o = new T.InstancedMesh(new T.SphereGeometry(0.13, 10, 8), new T.MeshLambertMaterial({ color: 0xffffff }), N), at = new T.Object3D(), c = new T.Color(); o.geometry.scale(1, 1.25, 1); updates.push(() => { o.material.emissive.setRGB(1, 0.6, 0.3).multiplyScalar(0.12 + 1.5 * lampPower.value); }); o.frustumCulled = false; root.add(o); updates.push((dt, p, t) => { for (let i = 0; i < N; i++) { const s = 55.5 + (i % 7) * 1.7, u = (i < 7 ? -4.4 : -1.8) + 0.4 * sin(i * 3); at.position.set(X(u + 0.1 * sin(t * 0.5 + i)), ALLEY.y + rise(0, s) + 3.4 + 0.5 * sin(i * 1.9) + 0.12 * sin(t * 0.8 + i * 1.3), Z(s)); at.updateMatrix(); o.setMatrixAt(i, at.matrix); if (floor(t * 10) !== floor((t - dt) * 10)) o.setColorAt(i, c.set([0xf0d8a8, 0xe8b0a0, 0xc8d8b8][i % 3])); } o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }); }
    // One of the models by itself, made when somebody comes near enough to see it move.
    const alone = (kind, x, z, far, make) => { let state = 0, o; updates.push((dt, p) => { const d = hypot(x - p.x, z - p.z); if (o) o.object.visible = d < far; if (d > far) return; if (!state) { state = 1; fetchModel(kind).then(({ scene: s }) => { let l; s.traverse((q) => { if (q.name === "L0") l = q; }); l.material.map.anisotropy = 4; const mesh = new T.Mesh(l.geometry, new T.MeshStandardMaterial({ map: l.material.map, roughness: 0.75 })); mesh.castShadow = mesh.receiveShadow = true; o = make(mesh); o.object.name = kind; root.add(o.object); }).catch((e) => { state = 0; console.warn("Left out", kind, e); }); } o?.update(dt, p, d); }); };
    // The hag of Knockturn Alley. She does not move off, and does not take her eyes off you either.
    { const q = 20.5, x = X(mouth + q), z = Z(crook(q) - 1.2), y = alleyGround(x, z), yaw = PI + 0.25; let word = 0; block(x, z, 0.75, 0.6, y - 0.2, 1.7, yaw); alone("hag", x, z, phone ? 40 : 60, (mesh) => { mesh.position.set(x, y - 0.01, z); mesh.rotation.y = yaw; mesh.material.color.setScalar(1.25); const watch = watcher(mesh, { neck: [1.2, 1.36, 0.1], turn: 0.85, sway: 0.022, rest: 0.25 }); return { object: mesh, update(dt, p, d) { watch(dt, towards({ x, z }, yaw, p, 12)); const t = clock.value; if (d < 4 && (t > word || word - t > 60)) word = t + (speak("granny", "chat", { x, y: y + 1.4, z }, 0.8)?.long ?? 2) + 9; } }; }); }
    // An orrery outside the instrument shop, whose planets have let go of their arms.
    { const o = LOTS.find((o) => o.name === "Magical Instruments"), [x, z] = o.out(o.dx * 0.25, 1.35), y = alleyGround(x, z), stand = thing((m) => m.tube("plain", 0x3a2a24, 0, 0, 0, 0.42, 0.06, 20).tube("oak", 0x8a6448, 0, 0.06, 0, 0.2, 0.62, 14).tube("oak", 0x9a7050, 0, 0.68, 0, 0.46, 0.06, 24).tube("gilt", BRASS, 0, 0.695, 0, 0.475, 0.03, 24)); stand.position.set(x, y, z); block(x, z, 0.8, 0.8, y - 0.2, 1.9); alone("orrery", x, z, phone ? 30 : 50, (mesh) => { mesh.material.roughness = 0.4; mesh.material.color.setScalar(1.35); const { group, update } = orrery(mesh); group.position.set(x, y + 0.735, z); return { object: group, update }; }); }
    const owls = []; for (let i = 0; i < (phone ? 2 : 4); i++) { const a = creature(root, "owl", 0.9, i * 1.7); a.range = 60; owls.push(a); }
    updates.push((dt, p, t) => owls.forEach((a, i) => { const lap = 34 + i * 7, k = ((t + i * 13) % lap) / lap, s = i % 2 ? 128 - k * 126 : 2 + k * 126, w = 1.6 * sin(t * 0.4 + i * 2); a.root.position.set(X(middle(s) + w), ALLEY.y + rise(0, s) + 6.6 + i * 0.8 + 0.7 * sin(t * 0.7 + i), Z(s)); a.root.rotation.y = i % 2 ? 0 : PI; a.pose("Fly", 1); }));
  }
  // The front of the pub on the London side. Most people's eyes slide from the big bookshop to the record shop.
  let front; function inn(p) {
    const near = p.z > LINE_END - 40 && p.z < BEYOND && p.y < 60;
    if (near && !front) { front = new T.Group(); scene.add(front); const m = new Mason(SCALE); reseed(77); m.at(PUB.x, PUB.y, PUB.z + 0.5, PUB.yaw, () => house(m, 5.7, INN)); front.models = stage(front); front.models.place("pub-front", PUB.x, PUB.y - 0.04, PUB.z + 0.42 + 2.8, PUB.yaw); front.add(m.build(materials(), (o, k) => { o.castShadow = !["glass", "crystal", "lamp", "inside", "board"].includes(k); o.receiveShadow = k !== "lamp"; })); }
    if (front) { front.visible = near; if (near) { front.models.update(); lamplight(); } }
  }
  let made = 0;
  function next() { if (made === STEPS.length) return false; STEPS[made++](); ready = made === STEPS.length; return true; }
  return {
    root, calls, get wall() { return wall; }, get ready() { return ready; }, all() { while (next()); },
    // A tap at a place on the screen. True if it struck the wall.
    tap(ray, p) {
      if (!wall || p.z < BEYOND || abs(p.z - ALLEY.z) > 7.6 || wall.state) return false;
      const k = (ALLEY.z - ray.origin.z) / ray.direction.z; if (!(k > 0)) return false; const u = ray.origin.x + k * ray.direction.x - ALLEY.x, y = ray.origin.y + k * ray.direction.y - ALLEY.y;
      return abs(u) < YARD.half && y > 0 && y < 3.7 && wall.strike(u, y);
    },
    strike: (p) => p.z > BEYOND && p.z > ALLEY.z && !!wall?.strike(1, 1.46),
    update(dt, p, say) {
      const here = p.z > BEYOND; inn(p); const pub = roomAt(p.x, p.y, p.z)?.diagon;
      // The first of it is made while the visitor is still in the pub. Whoever is in the yard already waits for nothing.
      if (!ready && (here || pub)) { if (here) { while (made < 2) next(); } next(); }
      root.visible = here; if (!here) { if (wall?.state === 2) wall.update(dt, 99, false); else if (wall?.state === 3) wall.update(dt, 99, false); was = false; return; }
      lampPower.value = burning(); lamplight(); const t = clock.value, back = p.z > ALLEY.z;
      if (wall) { const d = hypot(p.x - ALLEY.x, p.z - ALLEY.z); wall.update(dt, d, back && d < 6.5); calls.push(...wall.calls.splice(0)); if (back && !wall.state && !was) { was = true; say(phone ? "Three up, two across  ·  Tap the brick" : "Three up, two across  ·  Click the brick, or press Q"); } if (wall.state === 2 && !said) { said = 1; say("Welcome to Diagon Alley"); } if (!wall.state) said = 0; }
      for (const o of small) { const c = o.geometry.boundingSphere; o.visible = hypot(c.center.x - p.x, c.center.z - p.z) < c.radius + SEEN; }
      models.update(); for (const f of updates) f(dt, p, t);
      folk?.update(dt, p, say);
    },
  };
}
