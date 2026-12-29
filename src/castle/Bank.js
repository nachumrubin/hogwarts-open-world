// Gringotts within: a marble hall as long as a street. Down both sides run the goblins' desks, so high that
// everybody has to look up to be looked down on. They write, weigh, count and stamp, and half of London waits.
import * as T from "three";
import { light as phone } from "../light";
import { clock } from "../kit";
import { Room, WARM } from "./Room";
import { drum, flat, shell } from "./Frame";
import { chandelier, rug, solidAt } from "./Props";
import { member, post } from "./Staff";
import { apply, work } from "./Lessons";
import { throng } from "../world/Throng";
import { linesOf, speak } from "../voices";

const { PI, sin, cos, abs, floor, hypot, atan2, max, min, exp, random } = Math, V = (x, y, z) => new T.Vector3(x, y, z), BRASS = 0xb98a34, OAK = 0xb8824e, DARK = 0x94623c;
export const H = { x: -400, y: 30, z: -143, W: 10.5, D: 21, top: 15 };
const FRONT = 6.5, SPAN = 5.4, SEATS = [-3, -2, -1, 0, 1, 2, 3], TOP = 1.72, BOOK = 2.42, OUT = 1.05;
const SIGNS = ["Deposits", "Withdrawals", "Exchange", "Rubies by weight", "Lost keys", "Loans", "Foreign gold", "Enquiries", "Old curses", "Inheritance", "Dragon levy", "Counterfeits", "Ledgers", "Complaints"];
let seed = 611; const chance = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function hall() {
  const { x: X, y: Y, z: Z, W, D, top } = H, x0 = X - W, x1 = X + W, z0 = Z - D, z1 = Z + D;
  const r = new Room("Gringotts", { place: "Gringotts Bank", lo: [x0, Y, z0], hi: [x1, Y + top, z1], sees: [], open: () => false, gloom: [0.24, 0.215, 0.18] }), { m } = r;
  Object.assign(r, { free: true, shop: "bank", sit: [] });
  const side = SEATS.map((k) => k * SPAN), pane = (at) => ({ at, y: Y + 7, w: 2, h: 5.6, deep: 0.5, arch: true });
  m.chamber("marble", 0xeceef2, x0, x1, z0, z1, Y, Y + top, { s: [{ at: X, y: Y, w: 2.2, h: 3.6, deep: 0.5, arch: false }], n: [{ at: X, y: Y, w: 2, h: 3, deep: 0.5, arch: true }], e: side.map((a) => pane(Z + a)), w: side.map((a) => pane(Z + a)) });
  m.slab("plain", 0x1c1a1a, x0 - 0.5, x1 + 0.5, Y - 0.24, Y - 0.02, z0 - 0.6, z1 + 0.6, "dlrbf");
  // Black and white, and a long carpet down the middle.
  const n = 16, k = 32, a = (W * 2) / n, b = (D * 2) / k; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) m.quad("marble", (i + j) % 2 ? 0xf4efe6 : 0x4a4648, V(x0 + i * a, Y, z0 + (j + 1) * b), V(x0 + (i + 1) * a, Y, z0 + (j + 1) * b), V(x0 + (i + 1) * a, Y, z0 + j * b), V(x0 + i * a, Y, z0 + j * b));
  for (const z of [z0 - 0.3, z1 + 0.3]) m.slab("marble", 0xd8d0c4, X - 1.2, X + 1.2, Y - 0.1, Y, z - 0.4, z + 0.4, "dlrbf");
  // A coffered ceiling, with gilding where nobody can reach it.
  m.slab("marble", 0xf4ece0, x0, x1, Y + top, Y + top + 0.2, z0, z1, "ulrbf"); for (let i = 0; i <= 7; i++) m.box("marble", 0xe4dccc, X, Y + top - 0.35, z0 + 0.3 + i * (D * 2 - 0.6) / 7, W * 2, 0.7, 0.6).box("gilt", BRASS, X, Y + top - 0.71, z0 + 0.3 + i * (D * 2 - 0.6) / 7, W * 2, 0.03, 0.3); for (const e of [-1, 0, 1]) m.box("marble", 0xe4dccc, X + e * 5.3, Y + top - 0.3, Z, 0.6, 0.6, D * 2).box("gilt", BRASS, X + e * 5.3, Y + top - 0.61, Z, 0.3, 0.03, D * 2);
  m.at(X, Y, Z, 0, () => rug(m, 2.6, D * 2 - 3, 0x6a1c1c, BRASS));
  for (const e of [-1, 1]) for (const z of side) m.quad("glass", 0xffffff, ...(() => { const x = X + e * (W + 0.42), s = -e; return [V(x, Y + 7, Z + z + s), V(x, Y + 7, Z + z - s), V(x, Y + 12.6, Z + z - s), V(x, Y + 12.6, Z + z + s)]; })(), [[0.2, 0.1], [0.36, 0.1], [0.36, 0.52], [0.2, 0.52]]);
  for (const e of [-1, 1]) for (const z of side) r.sun(X + e * (W - 2), Y + 9, Z + z, 22);
  // Columns, with arches from one to the next.
  const posts = [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5].map((q) => Z + q * SPAN);
  for (const e of [-1, 1]) { posts.forEach((z, i) => { m.lathe("marble", 0xfaf6ee, X + e * 5.3, Y, z, [[0.7, 0], [0.7, 0.3], [0.58, 0.42], [0.5, 0.7], [0.44, 9.2], [0.5, 9.4], [0.74, 10], [0.74, 10.4]], 18); m.lathe("gilt", BRASS, X + e * 5.3, Y + 9.25, z, [[0.47, 0], [0.56, 0.1], [0.5, 0.2]], 18); drum(X + e * 5.3, z, 0.6, Y, Y + top);
    if (i) { const w = SPAN / 2, m0 = z - w; for (let j = 0; j < 8; j++) { const p = (q) => { const c = PI * q / 8; return [m0 + cos(c) * (w - 0.42), Y + 10.4 + sin(c) * 2.3]; }, [za, ya] = p(j), [zb, yb] = p(j + 1); for (const s of [-1, 1]) { const x = X + e * 5.3 + s * 0.34, q = [V(x, ya, za), V(x, yb, zb), V(x, Y + top - 0.6, zb), V(x, Y + top - 0.6, za)]; m.quad("marble", 0xf2ece2, ...(s > 0 ? q : q.reverse())); } m.quad("marble", 0xe8e0d4, V(X + e * 5.3 - 0.34, ya, za), V(X + e * 5.3 - 0.34, yb, zb), V(X + e * 5.3 + 0.34, yb, zb), V(X + e * 5.3 + 0.34, ya, za)); } } }); }
  // The desks.
  SEATS.forEach((q, i) => { for (const e of [-1, 1]) m.at(X + e * FRONT, Y, Z + q * SPAN, -e * PI / 2, () => desk(r, m, X + e * FRONT, Z + q * SPAN, e, i * 2 + (e > 0))); });
  for (const { e, x, z } of STANDS) { m.at(x, Y, z, -e * PI / 2, () => { m.stand("writing-stand"); m.at(0, 1.135, 0.01, 0.05 * e, () => { m.quad("plain", 0xe8dcb8, V(-0.2, 0, 0.17), V(0.2, 0, 0.17), V(0.2, 0, -0.17), V(-0.2, 0, -0.17)); for (let j = 0; j < 7; j++) m.quad("plain", 0x4a3a2c, V(-0.16, 0.003, -0.12 + j * 0.04), V(0.1 + 0.05 * sin(j * 3), 0.003, -0.12 + j * 0.04), V(0.1 + 0.05 * sin(j * 3), 0.003, -0.128 + j * 0.04), V(-0.16, 0.003, -0.128 + j * 0.04)); }, 1, 0.51); }); solidAt(x, Y, z, 0.6, 1.3, 0.75); }
  for (const e of [-1, 1]) solidAt(X + e * (FRONT + 2), Y, Z, 4.05, 2.3, SPAN * 7 + 0.5); for (const e of [-1, 1]) for (const q of SEATS) solidAt(X + e * (FRONT - OUT / 2), Y, Z + q * SPAN, OUT + 0.1, 2.6, 2.2);
  for (const z of [-15, -5, 5, 15]) chandelier(r, X, Y + 8.2, Z + z, 1.6, top - 8.2, 16);
  // Bronze doors to the street, and a plain iron one that is much more interesting.
  for (const e of [-1, 1]) m.box("gilt", 0x9a6a34, X + e * 0.56, Y + 1.8, z1 + 0.42, 1.1, 3.6, 0.1).box("gilt", 0xb8823c, X + e * 0.56, Y + 2.6, z1 + 0.36, 0.76, 1.4, 0.05).box("gilt", 0xb8823c, X + e * 0.56, Y + 1, z1 + 0.36, 0.76, 1.2, 0.05);
  m.at(X, Y, z0 - 0.4, 0, () => { m.box("plain", 0x33302e, 0, 1.6, 0, 2, 3.2, 0.1); for (const y of [0.3, 1.2, 2.1]) m.box("plain", 0x1f1c1b, 0, y, 0.07, 1.96, 0.14, 0.05); for (let i = 0; i < 18; i++) m.ball("gilt", 0x6a5a48, -0.85 + (i % 6) * 0.34, [0.3, 1.2, 2.1][floor(i / 6)], 0.1, 0.07); });
  m.at(X, Y + 4.1, z0 + 0.04, 0, () => { m.box("gilt", 0x8a6428, 0, 0, 0, 3.4, 0.86, 0.06).box("cloth", 0x24201c, 0, 0, 0.03, 3.2, 0.7, 0.03); });
  // Cashiers behind bars at the far end, to either side of it.
  for (const e of [-1, 1]) { m.at(X + e * 4.1, Y, z0 + 2.2, 0, () => m.stand("bank-counter")); solidAt(X + e * 4.1, Y, z0 + 2.2, 3.9, 2, 1.2); m.box("oak", OAK, X + e * 4.1, Y + 0.25, z0 + 1.1, 3.6, 0.5, 1); r.lamp(X + e * 4.1, Y + 2.8, z0 + 2.6, 7, WARM); post(r, "teller", { x: X + e * 4.1, y: Y + 0.5, z: z0 + 1.2, yaw: 0, reach: 2.8 }); m.at(X + e * 1.9, Y, z0 + 0.5, 0, () => m.stand("knight")); drum(X + e * 1.9, z0 + 0.6, 0.4, Y, Y + 2); }
  for (const e of [-1, 1]) { m.at(X + e * 8.4, Y, z0 + 1.2, e * -0.4, () => m.stand("money-bag"), 1.3).at(X + e * 7.7, Y, z0 + 0.9, 0.3, () => m.stand("gold-bars")).at(X + e * 8.9, Y, z0 + 2, 1.2, () => m.stand("silver-ingots"), 1.2); }
  post(r, "griphook", { x: X + 1.5, y: Y, z: z0 + 3.4, yaw: -0.6, reach: 3 });
  r.after = [() => { signs(r); }];
  const people = crowd(r); r.updates.push(people); clerks(r);
  flat(x0 - 0.5, x1 + 0.5, z0 - 0.9, z1 + 0.9, Y); shell(x0, x1, z0, z1, Y, Y + top);
  Object.assign(r, { door: [X, z1 - 0.62], under: [X, z0 + 0.62] });
  return r;
}
// One goblin's place, seen from the front: +z is the hall, and the floor he sits on is at the height of a man's chest.
function desk(r, m, wx, wz, e, i) {
  const h = SPAN / 2;
  m.box("marble", 0x3c3836, 0, 0.14, -0.06, SPAN, 0.28, 0.5, "bd").box("oak", OAK, 0, 0.97, -0.12, SPAN, 1.38, 0.24, "bd").box("oak", DARK, 0, 1.6, 0, SPAN, 0.14, 0.2, "b").box("gilt", BRASS, 0, 1.51, 0.03, SPAN, 0.035, 0.05, "b").box("gilt", BRASS, 0, 0.34, 0.03, SPAN, 0.04, 0.06, "b");
  for (const x of [-1.86, 1.86]) { m.box("oak", DARK, x, 0.92, 0.015, 1.36, 1.1, 0.03, "b").box("oak", 0xc08a54, x, 0.92, 0.045, 1.1, 0.84, 0.05, "b"); for (const s of [-1, 1]) m.box("gilt", BRASS, x + s * 0.6, 0.92, 0.04, 0.03, 0.96, 0.03, "b").box("gilt", BRASS, x, 0.92 + s * 0.47, 0.04, 1.2, 0.03, 0.03, "b"); }
  // The top, with a rail along the front to keep people's elbows off it.
  m.box("oak", OAK, 0, TOP - 0.03, -0.36, SPAN, 0.06, 0.96, "b").box("cloth", 0x1f3a2c, 0, TOP + 0.003, -0.52, 1.7, 0.012, 0.62, "db"); for (const s of [-1, 1]) { for (let x = 1.1; x <= 2.3; x += 0.4) m.box("gilt", BRASS, s * x, TOP + 0.05, 0.07, 0.025, 0.1, 0.025); m.box("gilt", BRASS, s * 1.7, TOP + 0.11, 0.07, 1.3, 0.03, 0.035); }
  // A pillar at each side, with a green lamp.
  m.box("oak", DARK, -h, 1.2, -0.05, 0.36, 2.4, 0.5, "bd").box("gilt", BRASS, -h, 2.43, -0.05, 0.42, 0.05, 0.56); m.at(-h, 2.45, -0.05, 0, () => m.lathe("gilt", BRASS, 0, 0, 0, [[0.1, 0], [0.03, 0.06], [0.025, 0.42], [0.05, 0.46]], 10).lathe("plain", 0x3a9a62, 0, 0.42, 0, [[0.24, 0], [0.2, 0.12], [0.07, 0.2], [0, 0.21]], 14));
  { const c = -e * PI / 2, at = (x, z) => [wx + cos(c) * x + sin(c) * z, wz - sin(c) * x + cos(c) * z], [lx, lz] = at(-h, 0.12); r.flame(lx, H.y + 2.8, lz, 0.1, 5, WARM); const [bx, bz] = at(0.72, OUT - 0.2); r.candle(bx, H.y + BOOK + 0.33, bz, 0, 0.075); r.lamp(bx, H.y + BOOK + 0.6, bz, 7, WARM); const [dx, dz] = at(0, OUT + 1.2); r.lamp(dx, H.y + 3.7, dz, 9, WARM); }
  m.lathe("gilt", BRASS, 0.72, BOOK - 0.03, OUT - 0.2, [[0.07, 0], [0.02, 0.03], [0.02, 0.08], [0.05, 0.1]], 10);
  // His floor and his stool.
  m.box("planks", 0x8a6a4c, 0, TOP - 0.4, -2.1, SPAN, 0.08, 3.6, "d");
  // The pulpit he sits in, well out over the customers, and a pale board behind him to be seen against.
  m.at(0, 0, OUT, 0, () => {
    const hw = 0.98, t = BOOK - 0.06;
    m.box("marble", 0x3c3836, 0, 0.16, -0.72, hw * 2 + 0.24, 0.32, 1.7, "bd").box("oak", OAK, 0, t / 2 + 0.1, -0.12, hw * 2, t - 0.2, 0.2, "bd"); for (const q of [-1, 1]) m.box("oak", OAK, q * (hw - 0.08), t / 2 + 0.1, -0.82, 0.16, t - 0.2, 1.5, "bd").box("oak", DARK, q * hw, t / 2, 0, 0.17, t, 0.17, "bd").ball("gilt", BRASS, q * hw, t + 0.14, 0, 0.09).box("gilt", BRASS, q * hw, 0.42, 0, 0.2, 0.05, 0.2).box("gilt", BRASS, q * hw, t - 0.12, 0, 0.2, 0.05, 0.2);
    for (const [y, h2] of [[0.82, 0.86], [1.72, 0.66]]) { m.box("oak", DARK, 0, y, -0.01, 1.6, h2, 0.03, "b").box("oak", 0xc89258, 0, y, 0.015, 1.36, h2 - 0.2, 0.05, "b"); for (const q of [-1, 1]) m.box("gilt", BRASS, q * 0.73, y, 0.02, 0.03, h2 - 0.1, 0.03, "b").box("gilt", BRASS, 0, y + q * (h2 / 2 - 0.05), 0.02, 1.46, 0.03, 0.03, "b"); }
    m.box("oak", DARK, 0, t, -0.2, hw * 2 + 0.2, 0.09, 0.62, "b").box("gilt", BRASS, 0, t - 0.08, 0.02, hw * 2 + 0.1, 0.04, 0.12, "b").box("gilt", 0x8a6428, 0, t - 0.24, 0.03, 1.56, 0.27, 0.05, "b");
    m.box("planks", 0x8a6a4c, 0, 1.5, -0.95, hw * 2 - 0.3, 0.06, 1.4, "d").tube("oak", DARK, 0, 1.53, -0.94, 0.17, 0.38, 8).box("cloth", 0x5a1a1a, 0, 1.93, -0.94, 0.36, 0.05, 0.36);
    const w = 0.86; m.box("oak", DARK, 0, 2.75, -1.72, w * 2 + 0.2, 2.5, 0.1).box("plaster", 0xe6dcc4, 0, 2.7, -1.665, w * 2 - 0.1, 2.2, 0.02).box("gilt", BRASS, 0, 4.02, -1.66, w * 2 + 0.34, 0.08, 0.26).box("oak", DARK, 0, 4.14, -1.62, w * 2 + 0.44, 0.16, 0.36); for (const e2 of [-1, 1]) m.box("gilt", BRASS, e2 * w, 2.75, -1.65, 0.05, 2.4, 0.04).ball("gilt", BRASS, e2 * w, 4.32, -1.6, 0.11);
    m.lathe("gilt", BRASS, 0, 4.22, -1.6, [[0.2, 0], [0.24, 0.08], [0.1, 0.22], [0.14, 0.3], [0, 0.42]], 12);
  });
  m.quad("books", 0xffffff, V(-h, 1.36, -3.86), V(h, 1.36, -3.86), V(h, 6.2, -3.86), V(-h, 6.2, -3.86)); for (let x = -h; x < h - 0.1; x += SPAN / 3) m.box("oak", DARK, x, 3.9, -3.72, 0.12, 4.8, 0.36, "bd"); for (let y = 1.96; y < 6.4; y += 0.6) m.box("oak", OAK, 0, y, -3.74, SPAN, 0.05, 0.32, "b"); m.box("oak", DARK, 0, 6.3, -3.64, SPAN, 0.24, 0.5, "b").box("gilt", BRASS, 0, 6.44, -3.6, SPAN, 0.05, 0.56, "b"); if (i % 3 === 1) m.at(1.9, 1.36, -3.2, 0, () => m.stand("ladder"), 1.3, -0.14);
  // The open ledger on the ledge: two leaves with their writing.
  m.at(0, 0, OUT + 0.14, 0, () => {
  const page = (s) => { m.quad("plain", 0xe8dcb8, ...(s < 0 ? [V(-0.3, BOOK + 0.05, -0.36), V(0, BOOK + 0.035, -0.36), V(0, BOOK + 0.035, -0.74), V(-0.3, BOOK + 0.05, -0.74)] : [V(0, BOOK + 0.035, -0.36), V(0.3, BOOK + 0.05, -0.36), V(0.3, BOOK + 0.05, -0.74), V(0, BOOK + 0.035, -0.74)])); for (let j = 0; j < 9; j++) { const z = -0.7 + j * 0.037, l = chance(0.14, 0.23); m.quad("plain", 0x4a3a2c, V(s < 0 ? -0.27 : 0.04, BOOK + 0.053, z + 0.01), V(s < 0 ? -0.27 + l : 0.04 + l, BOOK + 0.053, z + 0.01), V(s < 0 ? -0.27 + l : 0.04 + l, BOOK + 0.053, z), V(s < 0 ? -0.27 : 0.04, BOOK + 0.053, z)); } }; m.box("cloth", [0x5a1a1a, 0x1e3350, 0x274430][i % 3], 0, BOOK + 0.02, -0.55, 0.66, 0.025, 0.42); page(-1); page(1); });
  const put = (kind, x, z, a = 0, k = 1, y = 0) => m.at(x, TOP + y, z, a, () => m.stand(kind), k);
  m.at(-0.42, BOOK - 0.015, OUT - 0.24, 0, () => m.stand("ink")); m.at(-0.7, BOOK - 0.015, OUT - 0.25, 0.3 * i, () => m.stand("coin-heap"), 0.13); put("book-pile", -1.85, -0.45, 0.4 * i, 0.72); if (i % 2) put("scales", 1.5, -0.4, 0.2, 1.1); else put("money-bag", 1.5, -0.42, 0.4, 0.5); if (i % 2) put("coin-heap", 1.95, -0.36, i, 0.17); else put("coin-heap", -1.4, -0.32, i * 2, 0.15); if (i % 3 === 0) put("gold-bars", -1.4, -0.62, 0.3, 0.45); if (i % 3 === 1) put("silver-ingots", 1.9, -0.65, 0.5, 0.5); if (i % 4 === 2) { m.at(1.5, TOP + 0.02, -0.68, 0, () => { m.box("cloth", 0x2a2030, 0, 0, 0, 0.34, 0.02, 0.24); for (let j = 0; j < 6; j++) m.at(-0.12 + (j % 3) * 0.12, 0.05, -0.05 + floor(j / 3) * 0.1, j, () => m.lathe("gilt", 0xd02038, 0, 0, 0, [[0, -0.04], [0.045, 0], [0.03, 0.03], [0, 0.035]], 6, { flat: true })); }); }
}
// What each desk is for, on a brass plate, all from one picture.
function signs(r) {
  const c = document.createElement("canvas"), n = SIGNS.length; c.width = 512; c.height = 1024; const g = c.getContext("2d"), row = 1024 / (n + 2); g.fillStyle = "#24201c"; g.fillRect(0, 0, 512, 1024); g.fillStyle = "#e6bd66"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "44px Georgia"; SIGNS.forEach((s, i) => g.fillText(s, 256, row * (i + 0.54))); g.font = "76px Georgia"; g.fillText("To the Vaults", 256, row * (n + 1));
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; const pos = [], uv = [], add = (at, yaw, w, h, y0, y1) => { const s = [cos(yaw) * w / 2, -sin(yaw) * w / 2]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(at[0] + s[0] * a, at[1] + h / 2 * b, at[2] + s[1] * a); uv.push((a + 1) / 2, 1 - (b < 0 ? y1 : y0) / 1024); } };
  SEATS.forEach((q, i) => { for (const e of [-1, 1]) { const j = i * 2 + (e > 0); add([H.x + e * (FRONT - OUT - 0.062), H.y + BOOK - 0.3, H.z + q * SPAN], -e * PI / 2, 1.48, 0.2, row * j + 6, row * (j + 1) - 6); } }); add([H.x, H.y + 4.1, H.z - H.D + 0.12], 0, 3.2, 0.7, row * n + 8, row * (n + 2) - 8);
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); const o = new T.Mesh(geo, new T.MeshBasicMaterial({ map, color: 0xb0a090 })); o.name = "Bank signs"; o.layers.enable(1); r.group.add(o);
}
// The goblins at the desks. Each has his own page to finish, and looks up from it only to be displeased.
function clerks(r) {
  const seats = []; SEATS.forEach((q, i) => { for (const e of [-1, 1]) seats.push({ x: H.x + e * (FRONT - OUT + 0.8), z: H.z + q * SPAN, yaw: -e * PI / 2, e, id: i * 2 + (e > 0) }); });
  // On a phone the farthest corners are left to a couple fewer.
  const all = phone ? seats.filter((s) => s.id % 7 !== 6 || s.id === 6) : seats; let next = 0, busy = false, said = -9, coin = 6;
  r.updates.push((dt, p, t) => {
    if (!busy && next < all.length) { busy = true; const s = all[next]; member("clerk" + (1 + s.id % 4)).then((g) => { next++; busy = false; s.who = g; g.actor.name = "Goblin clerk"; g.actor.position.set(s.x, H.y + BOOK + 0.02 - 0.9 * g.actor.scale.y, s.z); g.actor.rotation.y = s.yaw; r.group.add(g.actor); r.admit?.(g.actor); s.parts = []; g.actor.traverse((o) => { if (o.isMesh) s.parts.push(o); }); }).catch(() => { busy = false; }); }
    for (const s of all) {
      if (!s.who) continue; const dx = p.x - s.x, dz = p.z - s.z, front = -s.e * dx, near = front > 0.6 && front < 3.9 && abs(dz) < 1.6, u = ((t + s.id * 4.3) % 23) / 23;
      if (near && t - said > 9 && t - (s.told ?? -99) > 26) { const line = speak("teller", linesOf("teller", "desk") ? "desk" : "hello", { x: s.x, y: H.y + 2.5, z: s.z }, 1.1); s.told = said = t; s.until = t + (line?.long ?? 2); if (line) r.say = `The goblin at the desk  ·  “${line.text}”`; }
      const talk = t < (s.until ?? 0), down = near || u > 0.72, w = work("write", s.id * 3 + 2, t, true);
      s.look = (s.look ?? 0) + ((down ? 1 : 0) - (s.look ?? 0)) * (1 - exp(-dt * 4)); s.who.pose(dt, false, false, t + s.id, 1, talk || (!near && u > 0.8) ? "Sit talk" : "Sit");
      for (const o of s.parts) o.castShadow = false;
      if (down) { s.who.nod(0.42 * s.look); if (near) { const a = atan2(dx, dz) - s.yaw; s.turn = max(-0.7, min(0.7, atan2(sin(a), cos(a)))); } } else apply(s.who, { ...w, clip: "Sit" }, dt);
    }
    if ((coin -= dt) < 0) { coin = 3 + random() * 5; const s = all[floor(random() * all.length)]; r.sounds?.push({ kind: random() < 0.5 ? "tinkle" : "scribble", x: s.x, y: H.y + 2, z: s.z }); }
  });
}
// Where customers stand to fill in their slips, between the goblins' desks.
const STANDS = [[-1, -2], [1, -1], [-1, 1], [1, 2]].map(([e, q]) => ({ e, x: H.x + e * (FRONT - 0.42), z: H.z + q * SPAN + 1.72 }));
// Everybody with business at the bank: queues at the desks, and others on their way between them.
const CAST = ["villager", "shopkeeper", "granny", "hedgewitch", "boy", "girl", "burly", "goblin"];
function crowd(r) {
  const list = []; let press, word = 4, seen = 0;
  SEATS.forEach((q, i) => { for (const e of [-1, 1]) { const long = phone ? [2, 1, 2, 3][(i * 2 + (e > 0)) % 4] : [2, 3, 1, 3, 2][(i * 2 + (e > 0)) % 5]; for (let j = 0; j < long; j++) list.push({ still: true, x: H.x + e * (FRONT - OUT - 0.75 - j * 0.8) + chance(-0.08, 0.08), z: H.z + q * SPAN + chance(-0.25, 0.25) + (j ? 0.12 * j : 0), look: e * PI / 2 + chance(-0.25, 0.25), first: !j }); } });
  for (const { e, x, z } of STANDS) list.push({ still: true, first: true, x: x - e * 0.62, z, look: e * PI / 2 });
  // Knots of people who have met somebody they know.
  for (const [x, z] of [[2.6, 7.9], [-2.7, -8.2], [2.8, -13.4], [-2.6, 13.2]].slice(0, phone ? 3 : 4)) for (const s of [-1, 1]) list.push({ still: true, x: H.x + x + s * 0.08, z: H.z + z + s * 0.5, look: s > 0 ? PI : 0 });
  for (let i = 0; i < (phone ? 16 : 26); i++) list.push({ way: i % 2 ? 1 : -1, x: 0, z: H.z - 16 + ((i * 0.618) % 1) * 34, lane: (i % 2 ? 1 : -1) * chance(0.4, 2.3), pace: chance(0.75, 1.25), face: 0, push: 0 });
  list.forEach((q, i) => { const pick = i % 9 === 4 && !q.still ? 7 : floor(chance(0, 6.99)); Object.assign(q, { who: pick, n: floor(chance(0, 9973)), dye: i * 5 + floor(chance(0, 4)), y: H.y, face: q.look ?? 0, time: chance(0, 20), size: (pick === 7 ? 0.68 : pick === 4 || pick === 5 ? chance(0.86, 0.95) : chance(0.95, 1.05)), push: 0 }); });
  return (dt, p, t) => {
    if (!press) press = throng(r.group, CAST, list.length); if (!press.begin(p)) return;
    if (seen < 4) { seen++; r.group.traverse((o) => { if (o.name === "Person crowd") o.layers.enable(1); }); }
    const turn = (a) => atan2(sin(a), cos(a)); let close = [];
    list.forEach((q, i) => {
      let hold = 1; const dx = q.x + q.push - p.x, dz = q.z - p.z, d = hypot(dx, dz); if (d < 1.1) q.push += (dx >= 0 ? 1 : -1) * dt * 2.4 * (1.1 - d); else q.push *= exp(-dt * 0.8); q.push = max(-0.8, min(0.8, q.push));
      if (!q.still) { for (const o of list) if (o !== q) { const ahead = (o.z - q.z) * q.way, u = o.x - q.x; if (ahead > 0 && ahead < 1.5 && abs(u) < 0.55) { q.lane += (u > 0 ? -1 : 1) * dt * 0.9; if (ahead < 0.7) hold = 0.3; } } if (d < 0.8) hold = 0.1; q.lane = max(0.35, min(2.5, abs(q.lane))) * (q.lane < 0 ? -1 : 1);
        q.z += q.way * q.pace * hold * dt; q.x += (H.x + q.lane - q.x) * (1 - exp(-dt * 2)); if (q.z > H.z + 18.6 || q.z < H.z - 16) { q.z = max(H.z - 16, min(H.z + 18.6, q.z)); q.way *= -1; q.lane *= -1; } }
      const want = q.still ? (d < 1.7 && !q.first ? atan2(p.x - q.x, p.z - q.z) : q.look) : q.way > 0 ? 0 : PI; q.face += turn(want - q.face) * (1 - exp(-dt * 4)); q.clip = q.still ? ((t + q.n) % (q.first ? 17 : 23) < 8 ? "Talk" : "Idle") : "Walk"; q.time += dt * (q.still ? 1 : q.pace * hold / (1.02 * q.size));
      press.put({ ...q, x: q.x + q.push }); if (d < 9 && CAST[q.who] !== "goblin") close.push(q);
    });
    press.end();
    if ((word -= dt) < 0) { word = 2 + random() * 4; const q = close[floor(random() * close.length)]; if (q) { const who = { hedgewitch: "villager", burly: "shopkeeper" }[CAST[q.who]] ?? CAST[q.who], s = speak(who, "chat", { x: q.x, y: H.y + 1.5, z: q.z }, 0.75); if (s) word += s.long; } }
  };
}
