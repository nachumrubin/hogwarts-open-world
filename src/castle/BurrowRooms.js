// The Burrow within: four floors, no two the same shape, round an oak that was there first. The stairs go up
// round the trunk. Halfway, where it forks, somebody has put cushions, a lamp and all the best books.
import * as T from "three";
import { light as phone } from "../light";
import { day } from "../kit";
import { Room, FIRE, PALE, WARM } from "./Room";
import { drum, flat, deck, ring, shell, slab, spiral, wall } from "./Frame";
import { rug, solidAt } from "./Props";
import { goods } from "./Shops";
import { member, post } from "./Staff";
import { apply, work } from "./Lessons";
import { warp } from "./Doorway";
import { linesOf, speak } from "../voices";
import { puffs, wisp } from "../world/Dragon";
import { DOOR } from "../world/TheBurrow";
import { HOME, lie } from "../world/BurrowLand";

const { sin, cos, PI, abs, min, max, hypot, atan2, floor, random, exp, round } = Math, V = (x, y, z) => new T.Vector3(x, y, z), TAU = PI * 2;
export const B = { x: -300, y: 480, z: -230, rise: 3.5 };
const TREE = [0.35, -0.9], R0 = 0.92, R1 = 2.3, START = 0.25, REST = 0.11;
// Half width, half depth, tallness of each floor, and how far it has slid from the one below.
const FLOORS = [[6.6, 5.4, 3.3], [6.2, 5, 3.3], [5.6, 4.7, 3.3], [5, 4.4, 1.5]];
const BARK = 0xb8aa96, BEAM = 0xa89c88, BRASS = 0xb98a34;
const KNIT = [0xa82a2a, 0xd8a030, 0x3a6a4a, 0x7a3a8a, 0x2a5a8a, 0xd86a2a, 0xe8dcc0, 0x8a4a5a];
const views = [];
let seed = 88; const chance = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647), one = (l) => l[floor(chance() * l.length * 0.9999)];
export const calls = [];

export function burrowRooms() {
  const { x: X, y: Y, z: Z } = B, [tx, tz] = [X + TREE[0], Z + TREE[1]], F = (n) => Y + n * B.rise, top = F(3) + 4.6;
  const r = new Room("Weasleys", { place: "Inside the Burrow", lo: [X - 6.6, Y, Z - 5.4], hi: [X + 6.6, top, Z + 5.4], sees: [], open: () => false, gloom: [0.2, 0.15, 0.1] }), { m } = r;
  Object.assign(r, { free: true, shop: "burrow", sit: [], sounds: calls });
  const WALLS = [["plaster", 0xcdb88e], ["plaster", 0x9fb296], ["planks", 0xf0d0b8], ["planks", 0xffa850]], BOARDS = [0xffe8c8, 0xf4d8b4, 0xf0ccaa, 0xffd8b0];
  const holes = [
    { s: [[-2.9, 1.0, 1.9, 1.35]], w: [[1.6, 1.05, 1.3, 1.25]], e: [[2.4, 1.05, 1.3, 1.25]], n: [[-3.1, 1.15, 1.5, 1.15]] },
    { s: [[-3.2, 0.95, 1.4, 1.4], [2.8, 0.95, 1.8, 1.4]], w: [[-0.4, 0.95, 1.5, 1.4]], e: [[0.8, 1, 1.2, 1.3]], n: [] },
    { s: [[-2.6, 1, 1.3, 1.3], [2.6, 1, 1.3, 1.3]], w: [[1, 1, 1.2, 1.2]], e: [[-1.6, 1, 1.2, 1.2]], n: [] },
    { s: [[-2.2, 0.35, 1.2, 0.95], [2, 0.35, 1.2, 0.95]], w: [], e: [], n: [[-2.5, 0.35, 1.1, 0.95]] },
  ];
  FLOORS.forEach(([w, d, h], n) => {
    const y = F(n), x0 = X - w, x1 = X + w, z0 = Z - d, z1 = Z + d, H = holes[n], [mat, tint] = WALLS[n], of = (side) => H[side].map(([a, b, c, e]) => ({ at: (side === "s" || side === "n" ? X : Z) + a, y: y + b, w: c, h: e, deep: 0.3, arch: false }));
    const south = of("s"); if (!n) south.push({ at: X + 1.7, y, w: 1.2, h: 2.2, deep: 0.3, arch: false });
    m.chamber(mat === "plaster" ? "plain" : mat, tint, x0, x1, z0, z1, y, y + h, { n: of("n"), s: south, e: of("e"), w: of("w") });
    // Windows with small panes, a deep sill with something on it, and curtains that were once a dress.
    for (const [side, list] of Object.entries(H)) for (const [i, [a, b, c, e]] of list.entries()) {
      const [x, z, yaw] = side === "s" ? [X + a, z1, PI] : side === "n" ? [X + a, z0, 0] : side === "e" ? [x1, Z + a, -PI / 2] : [x0, Z + a, PI / 2], cloth = [0xa84a3a, 0x4a6a8a, 0xb88a2a, 0xd8702a][n];
      m.at(x, y + b, z, yaw, () => {
        views.push([x, y + b + e / 2, z, yaw, c, e, n]); for (const k of [-1, 1]) m.box("timber", BEAM, k * (c / 2 + 0.05), e / 2, 0.03, 0.12, e + 0.2, 0.1); m.box("timber", BEAM, 0, e + 0.07, 0.04, c + 0.34, 0.14, 0.12).box("oak", 0xb08a68, 0, -0.03, 0.08, c + 0.3, 0.05, 0.42);
        for (let j = 1; j < 3; j++) m.box("timber", 0x8a7460, (j / 3 - 0.5) * c, e / 2, -0.24, 0.035, e, 0.03); m.box("timber", 0x8a7460, 0, e * 0.55, -0.24, c, 0.035, 0.03);
        m.beam("gilt", BRASS, [-c / 2 - 0.3, e + 0.18, 0.13], [c / 2 + 0.3, e + 0.18, 0.13], 0.025); for (const k of [-1, 1]) for (let j = 0; j < 4; j++) { const u = k * (c / 2 + 0.24 - j * 0.09), v = 0.13 + (j % 2) * 0.05; m.quad("cloth", j % 2 ? cloth : new T.Color(cloth).multiplyScalar(1.25).getHex(), V(u - 0.05, -0.16, v), V(u + 0.05, -0.16, v + 0.03 * (j % 2 ? -1 : 1)), V(u + 0.05, e + 0.17, v + 0.03 * (j % 2 ? -1 : 1)), V(u - 0.05, e + 0.17, v)); }
        if (i % 2 === 0) m.at(-c * 0.25, 0, 0.12, 0, () => pot(m)); else m.at(c * 0.2, 0, 0.1, 0.4, () => goods.books(m), 0.8);
      });
      r.sun(x + sin(yaw) * 0.9, y + b + e * 0.6, z + cos(yaw) * 0.9, c * e * 1.7);
    }
    // Corner posts and beams that have settled where they liked.
    for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) m.at(a, y, b, 0, () => m.box("timber", BEAM, 0, h / 2, 0, 0.36, h, 0.36), 1, 0, chance(-0.012, 0.012));
    for (const [a, b, yaw, l] of [[X, z0, 0, w], [X, z1, PI, w], [x0, Z, PI / 2, d], [x1, Z, -PI / 2, d]]) m.at(a, y, b, yaw, () => { m.box("oak", 0xa07c60, 0, 0.09, 0.025, l * 2, 0.18, 0.05); if (n < 3) m.at(0, h - 0.12, 0.05, 0, () => m.box("timber", BEAM, 0, 0, 0, l * 2, 0.24, 0.16), 1, 0, 0.008); });
    // Studs in the plaster wherever there is not a window, and a rail with whatever nobody has a cupboard for.
    if (mat === "plaster") for (const [side, yaw, l] of [["n", 0, w], ["s", PI, w], ["w", PI / 2, d], ["e", -PI / 2, d]]) m.at(side === "w" ? x0 : side === "e" ? x1 : X, y, side === "n" ? z0 : side === "s" ? z1 : Z, yaw, () => { const e = side === "s" || side === "w" ? -1 : 1, open = H[side].map(([a, , c]) => [a * e, c / 2 + 0.3]).concat(!n && side === "s" ? [[-1.7, 0.95]] : []); for (let u = -l + 1.1; u < l - 0.6; u += 1.35) if (!open.some(([a, c]) => abs(u - a) < c)) { m.beam("timber", BEAM, [u, 0, 0.02], [u + chance(-0.09, 0.09), h, 0.02], chance(0.15, 0.22), 0.1); if (n && !open.some(([a, c]) => abs(u + 0.67 - a) < c + 0.3)) for (let i = 0; i < 18; i++) { const a = u + 0.3 + (i % 3) * 0.38, b = 0.45 + floor(i / 3) * 0.48 + (i % 2) * 0.24; for (const [k, c, s] of [[0, 0xc8605a, 0.05], [1, 0x5a7a44, 0.035], [2, 0x5a7a44, 0.035]]) { const q = a + (k ? (k * 2 - 3) * 0.045 : 0), t = b - (k ? 0.045 : 0); m.quad("cloth", c, V(q - s, t, 0.006), V(q, t - s, 0.006), V(q + s, t, 0.006), V(q, t + s, 0.006)); } } if (chance() < 0.4) m.beam("timber", BEAM, [u, h * 0.5, 0.015], [u + 1.25, h, 0.015], 0.13, 0.07); } });
    // The floor, with the stairs coming up through a round hole in it, and the beams under it.
    storey(m, n, X, Z, w, d, y, tx, tz, BOARDS[n]);
    if (n) deck([x0, x1, z0, z1], (x, z) => (x > x0 && x < x1 && z > z0 && z < z1 && hypot(x - tx, z - tz) > R1 - 0.05 ? y : -Infinity)); else flat(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.6, y);
    if (n) { const q = R1 + 0.02; slab(x0, x1, z0, tz - q, y - 0.3, y - 0.02); slab(x0, x1, tz + q, z1, y - 0.3, y - 0.02); slab(x0, tx - q, tz - q, tz + q, y - 0.3, y - 0.02); slab(tx + q, x1, tz - q, tz + q, y - 0.3, y - 0.02); }
    shell(x0, x1, z0, z1, y, y + (n === 3 ? 4.6 : h));
  });
  // The roof, close over Ron's head: boards, rafters, and a ridge.
  { const [w, d, h] = FLOORS[3], y = F(3) + h, up = 3, x0 = X - w, x1 = X + w; for (const s of [-1, 1]) { const q = [V(x0, y, Z + s * d), V(x1, y, Z + s * d), V(x1, y + up, Z), V(x0, y + up, Z)]; m.poly("planks", 0xd08a4c, s > 0 ? q.reverse() : q); for (let i = 0; i <= 6; i++) { const x = x0 + 0.15 + i * (w * 2 - 0.3) / 6; m.beam("timber", BEAM, [x, y - 0.08, Z + s * d], [x, y + up - 0.08, Z], 0.14, 0.18); } } for (const x of [x0, x1]) { const e = x > X ? -1 : 1, t = [V(x, y, Z + d), V(x, y, Z - d), V(x, y + up, Z)]; m.poly("planks", 0xe08a3c, e > 0 ? t : t.reverse()); } m.beam("timber", BEAM, [x0, y + up - 0.12, Z], [x1, y + up - 0.12, Z], 0.2); slab(x0, x1, Z - d, Z + d, y + 1.9, y + up); }

  // ---- The oak, and the stairs round it
  m.lathe("timber", BARK, tx, Y - 0.1, tz, [[1.5, 0], [1.05, 0.35], [0.88, 1.1], [0.8, 3], [0.78, 6], [0.66, 10], [0.5, 15]], 20);
  for (let i = 0; i < 26; i++) { const a = chance(0, TAU), y = chance(0.2, 12), l = chance(0.8, 2.2), q = 0.8 - y * 0.02; m.beam("timber", 0x9a8470, [tx + sin(a) * q, Y + y, tz + cos(a) * q], [tx + sin(a + 0.25) * q, Y + y + l, tz + cos(a + 0.25) * q], 0.1); }
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.5; if (abs(atan2(sin(a - START), cos(a - START))) < 0.7) continue; m.beam("timber", BARK, [tx + sin(a) * 0.9, Y + 0.3, tz + cos(a) * 0.9], [tx + sin(a) * 1.7, Y - 0.08, tz + cos(a) * 1.7], 0.26); }
  const per = 17;
  for (let n = 0; n < 3; n++) for (let i = 0; i < per; i++) {
    const g = (i + 1) / per, a0 = START + TAU * (REST + (1 - 2 * REST) * i / per), a1 = START + TAU * (REST + (1 - 2 * REST) * (i + 1) / per), y = F(n) + g * B.rise, q = (a, d, h) => V(tx + sin(a) * d, h, tz + cos(a) * d), c = [0xd0a880, 0xc09870, 0xd8b490][i % 3], o = R1 - 0.06 + 0.05 * sin(i * 5);
    const A = [q(a0, 0.72, y), q(a0, o, y), q(a1 + 0.05, o, y), q(a1 + 0.05, 0.72, y)], L = A.map((p) => p.clone().setY(y - 0.09)); m.poly("planks", c, A); m.poly("planks", 0x8a6c54, L.slice().reverse()); m.quad("planks", c, L[0], L[1], A[1], A[0]); m.quad("planks", c, L[1], L[2], A[2], A[1]);
    if (i % 2 === 0) m.beam("timber", BEAM, [tx + sin(a0) * 0.7, y - 0.7, tz + cos(a0) * 0.7], [tx + sin(a0 + 0.1) * (o - 0.2), y - 0.1, tz + cos(a0 + 0.1) * (o - 0.2)], 0.09);
    // A rail made of the tree's own prunings.
    m.beam("timber", 0xb89a80, q(a1, o - 0.05, y).toArray(), q(a1 + 0.03 * sin(i * 3), o - 0.05, y + 0.92).toArray(), 0.05); if (i < per - 1) m.beam("timber", 0xb89a80, q(a1, o - 0.05, y + 0.92).toArray(), q(a1 + TAU * (1 - 2 * REST) / per, o - 0.05, y + 0.92 + B.rise / per).toArray(), 0.065);
  }
  for (let n = 1; n < 4; n++) { for (let i = 0; i < 6; i++) { const a = (k) => START + TAU * REST * (k / 3 - 1), q = (k, d) => V(tx + sin(a(k)) * d, F(n), tz + cos(a(k)) * d); m.quad("planks", BOARDS[n], q(i, 0.7), q(i, R1 + 0.02), q(i + 1, R1 + 0.02), q(i + 1, 0.7)).quad("planks", 0x8a6c54, ...[q(i + 1, 0.7), q(i + 1, R1), q(i, R1), q(i, 0.7)].map((p) => p.setY(F(n) - 0.12))); } }
  // Rails round the hole on each floor.
  for (let n = 1; n < 4; n++) for (let i = 0; i < 22; i++) { const a = START + TAU * (REST + 0.012 + (1 - 2 * REST - 0.024) * i / 21), b = START + TAU * (REST + 0.012 + (1 - 2 * REST - 0.024) * (i + 1) / 21), q = R1 + 0.08, p = (t, y) => [tx + sin(t) * q, F(n) + y, tz + cos(t) * q]; m.beam("timber", 0xb89a80, p(a, 0), p(a + 0.02 * sin(i * 4), 0.95), 0.05); if (i < 21) m.beam("timber", 0xb89a80, p(a, 0.95), p(b, 0.95 + 0.02 * sin(i)), 0.07); }
  drum(tx, tz, 0.86, Y - 1, top); spiral(tx, tz, R0 - 0.1, R1 + 0.02, START, 1, Y, B.rise, 3, REST); ring(tx, tz, R1 - 0.02, R1 + 0.12, Y - 1, top, [[START, 1.12, Y - 9, top + 9]]);
  // Under the lowest steps nobody can stand; past the last landing there is nowhere to go.
  { const a = START - TAU * REST * 0.0; wall(tx + sin(a - 1.0) * 1.6, tz + cos(a - 1.0) * 1.6, 0.12, 1.4, Y - 0.5, Y + 1.2, a - 1.0); wall(tx + sin(a + 1.0) * 1.6, tz + cos(a + 1.0) * 1.6, 0.12, 1.4, F(3) - 0.5, F(3) + 2.5, a + 1.0); }
  for (const [n, a] of [[0, START], [1, START], [2, START]]) { const x = tx + sin(a) * 0.95, z = tz + cos(a) * 0.95; lampOn(r, x, F(n) + 2.3, z, 9); }

  // ---- The ground floor: kitchen one side, everybody the other
  const put = (kind, u, v, yaw = 0, k = 1, n = 0, up = 0) => m.at(X + u, F(n) + up, Z + v, yaw, () => m.stand(kind), k), hard = (u, v, w, h, d, yaw = 0, n = 0) => solidAt(X + u, F(n), Z + v, w, h, d, yaw);
  // The hearth: big enough to stand in, which is the point.
  put("fireplace", 4.1, -4.95, 0, 0.72); solidAt(X + 4.1, Y, Z - 5, 2.6, 3, 0.9); for (const [u, s] of [[-0.35, 0.2], [0.05, 0.28], [0.36, 0.2]]) r.flame(X + 4.1 + u, Y + 0.42, Z - 4.85, s); r.lamp(X + 4.1, Y + 1, Z - 3.6, 17, FIRE);
  m.at(X + 5.25, Y + 1.35, Z - 5.2, 0, () => m.box("oak", 0xb08a68, 0, 0, 0, 0.6, 0.05, 0.3).lathe("cloth", 0x4a7a5a, 0, 0.03, 0.02, [[0.09, 0], [0.12, 0.12], [0.08, 0.2], [0.1, 0.24]], 12).ball("cloth", 0x7ad89a, 0, 0.26, 0.02, 0.17, 0.05, 0.17));
  put("oven", -5.6, -3.2, PI / 2, 0.86); hard(-5.6, -3.2, 2.5, 2.7, 1.75, PI / 2); r.flame(X - 4.95, Y + 0.45, Z - 3.2, 0.14, 6, FIRE);
  // Under the north window, the sink, where the washing-up does itself.
  m.at(X - 3.1, Y, Z - 5, 0, () => { m.box("oak", 0xb8906c, 0, 0.44, 0, 2.3, 0.88, 0.72).box("rock", 0xe8e4dc, 0, 0.84, 0.05, 0.95, 0.24, 0.66).box("plain", 0x6a8a94, 0, 0.93, 0.05, 0.8, 0.07, 0.5).box("oak", 0xc8a07c, -0.82, 0.9, 0, 0.66, 0.05, 0.76).box("oak", 0xc8a07c, 0.82, 0.9, 0, 0.66, 0.05, 0.76).beam("gilt", BRASS, [0, 0.9, -0.3], [0, 1.24, -0.3], 0.035).beam("gilt", BRASS, [0, 1.24, -0.3], [0, 1.22, -0.06], 0.035); for (let i = 0; i < 9; i++) m.lathe("cloth", [0xe8e4d8, 0xb8c8d8, 0xe0c8a0][i % 3], 0.85, 0.93 + i * 0.022, 0, [[0.09, 0], [0.15, 0.018], [0, 0.012]], 16); }); solidAt(X - 3.1, Y, Z - 5, 2.4, 1.1, 0.8);
  put("jar-dresser", -6.22, -0.6, PI / 2); hard(-6.22, -0.6, 1.5, 2.2, 0.6, PI / 2); put("pantry", -0.95, -5.12, 0); hard(-0.95, -5.12, 1.45, 2.2, 0.5);
  // The table: three tables, really, and not one chair like another.
  m.at(X - 3.2, Y, Z + 1.7, 0, () => { m.box("oak", 0xd8b088, -0.75, 0.76, 0, 1.55, 0.07, 1.08).box("oak", 0xc09870, 0.72, 0.745, 0.02, 1.42, 0.07, 1.0); for (const [a, b] of [[-1.42, 0.42], [-1.42, -0.42], [-0.1, 0.42], [-0.1, -0.42], [1.32, 0.42], [1.32, -0.42]]) m.lathe("oak", 0xa8805c, a, 0, b, [[0.03, 0], [0.05, 0.1], [0.035, 0.3], [0.055, 0.6], [0.05, 0.72]], 8); m.quad("cloth", 0xb84a3a, V(-0.9, 0.802, 0.4), V(0.5, 0.802, 0.4), V(0.5, 0.802, -0.4), V(-0.9, 0.802, -0.4)); }); solidAt(X - 3.2, Y, Z + 1.7, 3, 0.9, 1.1);
  for (const [u, v, k, s, a] of [[-4.2, 1.7, "platter", 1.3, 0], [-3.5, 1.75, "jug", 1, 1], [-3, 1.4, "breakfast", 1, 0], [-2.4, 2, "breakfast", 1, 1], [-3.9, 2.05, "breakfast", 1, 2], [-2.7, 1.8, "teapot", 1, 0.5], [-2.3, 1.42, "teacup", 1, 0], [-4.4, 1.35, "teacup", 1, 2], [-3.2, 2.1, "macarons", 1, 0]]) put(k, u, v, a, s, 0, 0.8);
  [["pub-chair", -4.2, 2.65, PI], ["stool", -3.2, 2.6, 0], ["pub-chair", -2.2, 2.65, PI], ["stool", -4.0, 0.78, 0], ["pub-chair", -2.6, 0.75, 0], ["pub-chair", -5.25, 1.8, PI / 2]].forEach(([k, u, v, a], i) => { put(k, u, v, a + 0.2 * sin(i * 3)); drum(X + u, Z + v, 0.24, Y, Y + 0.9); });
  // Things that hang: pans, onions, herbs, and a clock that has never once told the time.
  for (let i = 0; i < 7; i++) m.at(X - 5 + i * 0.52, Y + 2.95, Z - 2.5, 0, () => { const c = one([0xb8683c, 0x8c9196, 0x3a3836]); m.beam("plain", 0x24221f, [0, 0.2, 0], [0, -0.1, 0], 0.012); if (i % 3 === 2) for (let j = 0; j < 7; j++) m.ball("cloth", one([0xc88a4a, 0xb8703a]), 0.05 * sin(j * 2.4), -0.15 - j * 0.075, 0.05 * cos(j * 2.4), 0.11); else m.beam("gilt", c, [0, -0.1, 0], [0, -0.38, 0], 0.025).at(0, -0.5, 0, 0, () => m.tube("gilt", c, 0, -0.03, 0, 0.15 + 0.02 * (i % 4), 0.06, 14), 1, PI / 2); }); m.beam("timber", BEAM, [X - 5.4, Y + 3.16, Z - 2.5], [X - 1.6, Y + 3.16, Z - 2.5], 0.07);
  for (const [u, v, yaw, l] of [[-6.5, 1.6, PI / 2, 0], [-1.0, 5.38, PI, 1.5], [6.5, -1.4, -PI / 2, 1.7]]) if (l) m.at(X + u, Y + 2.05, Z + v, yaw, () => { m.box("oak", 0xb08a68, 0, 0, 0.13, l, 0.05, 0.26); for (let i = 0; i < l / 0.2 - 1; i++) m.at(-l / 2 + 0.16 + i * 0.2, 0.03, 0.12, i, () => [() => goods.jar(m, one([0xd8a030, 0x8a3a3a, 0x5a7a3c])), () => m.lathe("gilt", one([0xb8683c, 0xb98a34]), 0, 0, 0, [[0.05, 0], [0.07, 0.1], [0.05, 0.16], [0, 0.16]], 10), () => goods.bottle(m, one([0x3a6a5a, 0x8a5a2a]))][i % 3]()); });
  // Herbs and somebody's socks, drying over the table.
  for (const [a, b, h] of [[[-6.4, 3.4], [-0.6, 3.9], 2.85]]) { m.beam("cloth", 0xd8c8a0, [X + a[0], Y + h, Z + a[1]], [X + b[0], Y + h, Z + b[1]], 0.014); for (let i = 0; i < 13; i++) { const k = (i + 0.7) / 13.4, x = X + a[0] + (b[0] - a[0]) * k, z = Z + a[1] + (b[1] - a[1]) * k; m.at(x, Y + h, z, 0.1, () => { if (i % 3 === 1) { const c = KNIT[i % 8], q = [V(-0.05, 0, 0), V(-0.05, -0.3, 0), V(0.12, -0.36, 0), V(0.13, -0.28, 0), V(0.05, -0.22, 0), V(0.05, 0, 0)]; m.quad("cloth", c, q[1], q[4], q[5], q[0]).quad("cloth", c, q[0], q[5], q[4], q[1]).quad("cloth", 0xe8dcc0, q[1], q[2], q[3], q[4]).quad("cloth", 0xe8dcc0, q[4], q[3], q[2], q[1]); } else for (let j = 0; j < 9; j++) m.beam("cloth", one([0x6a7a44, 0x8a8a54, 0x7a6a9a]), [0, 0, 0], [chance(-0.12, 0.12), -chance(0.22, 0.4), chance(-0.1, 0.1)], 0.022); }); } }
  // The sitting end: a sofa that has had seven children on it, a wireless, and a basket of wool.
  m.at(X + 3.7, Y, Z + 0.2, 0.1, () => rug(m, 3.4, 2.8, 0x7a3a2a, 0xc89a4a)); put("sofa", 5.75, 0.4, -PI / 2, 1.05); hard(5.75, 0.4, 2.3, 0.9, 0.95, -PI / 2); put("armchair", 5.0, -2.5, -0.75); hard(5.0, -2.5, 0.9, 1, 0.9, -0.75);
  put("pub-table", 3.9, 0.4, 0, 0.62); solidAt(X + 3.9, Y, Z + 0.4, 0.6, 0.5, 0.6); put("teacup", 3.8, 0.3, 0, 1, 0, 0.48); put("book-pile", 6.1, 2.5, 0.5, 0.8); hard(6.1, 2.5, 0.5, 0.8, 0.5); put("drawers", 3.6, 5.12, PI, 0.6); hard(3.6, 5.12, 1.6, 1.6, 0.4); put("radio", 3.6, 5.05, PI, 1.1, 0, 1.56); put("gramophone", 5.9, 4.7, -2.4, 1, 0, 0.6); m.box("oak", 0xb08a68, X + 5.9, Y + 0.3, Z + 4.7, 0.7, 0.6, 0.7); solidAt(X + 5.9, Y, Z + 4.7, 0.7, 1, 0.7);
  patchwork(m, X + 5.62, Y + 0.5, Z + 0.95, 0.8, 1.05); m.at(X + 4.35, Y, Z + 1.75, 0, () => { m.lathe("oak", 0xc89a60, 0, 0, 0, [[0.2, 0], [0.28, 0.22], [0.26, 0.24], [0, 0.12]], 14); for (let j = 0; j < 6; j++) m.ball("cloth", [0xa82a2a, 0xd8a030, 0x3a6a4a, 0x7a3a8a, 0x2a5a8a, 0xd86a2a][j], 0.12 * sin(j * 2.4), 0.24, 0.12 * cos(j * 2.4), 0.16); }); drum(X + 4.35, Z + 1.75, 0.25, Y, Y + 0.4);
  // By the door: every coat, scarf and boot the family owns.
  for (let i = 0; i < 6; i++) m.at(X + 0.72 - i * 0.24, Y + 1.72, Z + 5.3, PI, () => { m.ball("gilt", BRASS, 0, 0, 0.05, 0.05); m.quad("cloth", [0x3a5a48, 0x6a2a2a, 0x4a4a5a, 0x8a5a2a, 0x2a3a5a, 0x7a3a5a][i], V(-0.15, -0.9 + 0.1 * (i % 3), 0.1), V(0.17, -0.94 + 0.1 * (i % 3), 0.07), V(0.07, 0, 0.05), V(-0.06, 0, 0.06)); }); m.box("oak", 0xa88464, X + 0.12, Y + 1.72, Z + 5.36, 1.6, 0.12, 0.04); put("socks", 0, 4.95, 0.4, 0.8); put("broom", 0.85, 4.9, 1.2, 0.9);
  m.at(X + 1.7, Y, Z + 5.66, PI, () => { for (let i = 0; i < 4; i++) m.box("oak", 0x9a6a44, -0.45 + i * 0.3, 1.1, 0, 0.29, 2.2, 0.06); for (const y of [0.45, 1.75]) m.box("gilt", 0x4a3a2c, 0, y, 0.05, 1.1, 0.07, 0.03); m.ball("gilt", BRASS, 0.42, 1.05, 0.07, 0.09); }); m.at(X + 1.7, Y, Z + 4.6, 0, () => rug(m, 1.2, 0.8, 0x6a5a3a, 0x8a7a4a));
  lampOn(r, X - 3.2, Y + 2.35, Z + 1.7, 11, 0.9); lampOn(r, X + 4.2, Y + 2.5, Z + 1.2, 8, 0.75);

  // ---- One: the reading nook, in the branches; and Percy, being quiet at people
  nook(r, m, tx, tz, F(1), X, Z);
  m.at(X + 3.9, F(1), Z + 1.2, 0, () => rug(m, 2.6, 2, 0x2f4a6a, 0x9a8a4a)); put("writingdesk", 5.7, 2.6, -PI / 2, 1, 1); hard(5.7, 2.6, 1.2, 0.9, 0.75, -PI / 2, 1); put("pub-chair", 5.05, 2.6, PI / 2, 1, 1); for (const [k, u, v, up] of [["ink", 5.6, 2.3, 0.87], ["scrolls", 5.8, 2.95, 0.87]]) put(k, u, v, 0, 1, 1, up); r.candle(X + 5.75, F(1) + 1.18, Z + 2.62, 0, 0.07); r.lamp(X + 5.5, F(1) + 1.4, Z + 2.6, 6, WARM);
  put("bed", 5.3, -3.6, 0, 0.9, 1); hard(5.3, -3.6, 1.5, 1.1, 2.3, 0, 1); put("trunk", 5.3, -1.85, 0, 1, 1); hard(5.3, -1.85, 1.1, 0.6, 0.6, 0, 1); put("drawers", 2.9, -4.74, 0, 0.62, 1); hard(2.9, -4.74, 1.6, 1.6, 0.4, 0, 1); put("bookcase", 5.75, -0.5, -PI / 2, 1.5, 1);
  // ---- Two: the twins
  for (const [u, a] of [[-4.6, 0], [4.6, 0]]) { put("bed", u, -3.3, a, 0.9, 2); hard(u, -3.3, 1.5, 1.1, 2.3, 0, 2); } m.at(X + 3.4, F(2), Z + 1.5, 0.3, () => rug(m, 2.4, 1.8, 0x6a2a6a, 0xd8902a));
  for (const [k, u, v, a, s] of [["rocket", 4.9, 2.2, 0.3, 1], ["rocket", 5, 1.5, 1, 0.9], ["bombs", 4.4, 3.6, 0, 1.2], ["box_", 3.6, 3.9, 0.4, 1], ["toychest", -5, 1.9, PI / 2, 1.2], ["armillary", -5.1, 3.4, 1.2, 1], ["gadget", -3.7, 3.9, 0, 1], ["phials", 1.9, 4, 0, 1], ["trunk", -4.6, -1.65, 0, 1], ["crates", 3.0, -4.0, 0.2, 0.7]]) put(k, u, v, a, s, 2); m.at(X + 2.6, F(2), Z + 3.9, 0, () => { m.box("planks", 0xb08a68, 0, 0.72, 0, 2.6, 0.07, 0.8); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box("planks", 0x9a7a5c, e * 1.2, 0.35, f * 0.32, 0.08, 0.7, 0.08); for (let i = 0; i < 6; i++) m.at(-1 + i * 0.4, 0.755, 0, i, () => (i % 2 ? goods.bottle(m, one([0x8a3aa8, 0x3aa86a, 0xd8702a])) : goods.jar(m, one([0xe0a030, 0xc03a5a])))); }); hard(2.6, 3.9, 2.6, 1, 0.8, 0, 2);
  hard(5, 1.85, 0.8, 1, 1.3, 0, 2); hard(-5, 1.9, 0.9, 0.8, 0.9, 0, 2); hard(-5.1, 3.4, 0.9, 1.3, 0.6, 0, 2); hard(-4.6, -1.65, 1.1, 0.6, 0.6, 0, 2); hard(3.0, -4.0, 1, 0.9, 0.7, 0, 2); for (let i = 0; i < 7; i++) m.at(X - 1.5 + chance(-3, 4), F(2) + 0.006, Z + chance(1.7, 4.2), 0, () => m.lathe("cloth", 0x3c2a20, 0, 0, 0, [[chance(0.15, 0.45), 0], [0, 0.002]], 11)); lampOn(r, X + 3.2, F(2) + 2.4, Z + 1.4, 9, 0.8); lampOn(r, X - 3.8, F(2) + 2.4, Z + 1.2, 8, 0.8);
  // ---- Three: the top of the house, and orange
  put("bed", -3.9, -2.4, 0, 0.88, 3); hard(-3.9, -2.4, 1.4, 1.1, 2.2, 0, 3); patchwork(m, X - 3.9, F(3) + 0.66, Z - 1.9, 1.3, 1.3, true); put("nightstand", -2.8, -3.2, 0, 1, 3); hard(-2.8, -3.2, 0.55, 0.7, 0.5, 0, 3); put("trunk", -4, 0.1, PI / 2, 1, 3); hard(-4, 0.1, 0.6, 0.6, 1.1, 0, 3); put("owlcage", -4.4, 1.6, 0.4, 1.2, 3, 0.5); m.box("oak", 0xb08a68, X - 4.4, F(3) + 0.25, Z + 1.6, 0.5, 0.5, 0.5); hard(-4.4, 1.6, 0.5, 1, 0.5, 0, 3); put("book-pile", 4.2, 2.6, 0.3, 0.8, 3); hard(4.2, 2.6, 0.5, 0.8, 0.5, 0, 3); put("broom", 4.4, 0.6, 0.1, 1, 3); put("cushion", 2.9, 2.6, 0.6, 1.1, 3);
  m.at(X + 3.6, F(3), Z + 1, 0, () => { m.box("oak", 0xb08a68, 0, 0.42, 0, 0.7, 0.05, 0.7); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box("oak", 0x9a7a5c, e * 0.3, 0.2, f * 0.3, 0.05, 0.4, 0.05); for (let i = 0; i < 64; i++) m.box("cloth", (i + floor(i / 8)) % 2 ? 0xe8dcc0 : 0x3a2a1e, -0.23 + (i % 8) * 0.065, 0.45, -0.23 + floor(i / 8) * 0.065, 0.064, 0.012, 0.064); for (let i = 0; i < 14; i++) m.lathe("cloth", i % 2 ? 0xf0e4c8 : 0x2a1e16, -0.23 + floor(chance(0, 8)) * 0.065, 0.455, -0.23 + floor(chance(0, 8)) * 0.065, [[0.022, 0], [0.012, 0.03], [0.018, 0.06], [0, 0.08]], 7); }); hard(3.6, 1, 0.7, 0.6, 0.7, 0, 3);
  lampOn(r, X - 2.6, F(3) + 2.4, Z + 0.6, 10, 1.2); lampOn(r, X + 3, F(3) + 2.3, Z + 0.2, 8, 1.3); m.beam("gilt", 0x8a6a44, [X + 4.6, F(3) - 0.2, Z - 3.9], [X + 4.6, top - 1.5, Z - 3.1], 0.12).beam("gilt", 0x8a6a44, [X + 4.6, F(3) + 1.1, Z - 3.9], [X + 1.2, F(3) + 1.3, Z - 4.1], 0.1);
  r.after = [() => { pictures(r, F, X, Z, tx, tz); }]; alive(r, m, F, X, Y, Z, tx, tz, top);
  Object.assign(r, { door: [X + 1.7, Z + 4.78], hearth: [X + 4.1, Z - 3.95], porch: [HOME.x + DOOR[0], HOME.z + DOOR[1]] });
  return r;
}
const pot = (m) => { m.lathe("cloth", 0xb8643c, 0, 0, 0, [[0.06, 0], [0.09, 0.13], [0.1, 0.15], [0, 0.13]], 10); for (let i = 0; i < 7; i++) m.beam("cloth", [0x5a7a3c, 0x6a8a44][i % 2], [0, 0.13, 0], [0.15 * sin(i * 0.9), 0.24 + 0.05 * (i % 3), 0.15 * cos(i * 0.9)], 0.024).ball("cloth", i % 2 ? 0xd84a5a : 0x5a7a3c, 0.15 * sin(i * 0.9), 0.26 + 0.05 * (i % 3), 0.15 * cos(i * 0.9), 0.06, 0.05, 0.06, 5); };
// A lantern on a string from the beam above.
function lampOn(r, x, y, z, power, drop = 0.6) { r.m.at(x, y, z, 0, (m) => { m.lathe("gilt", BRASS, 0, 0, 0, [[0.11, 0], [0.13, 0.03], [0.05, 0.06]], 8).lathe("gilt", BRASS, 0, 0.34, 0, [[0.14, 0], [0.1, 0.07], [0.02, 0.15]], 8).beam("plain", 0x2a2420, [0, 0.48, 0], [0, drop, 0], 0.014); for (let i = 0; i < 6; i++) { const a = i * PI / 3; m.beam("gilt", BRASS, [sin(a) * 0.115, 0.03, cos(a) * 0.115], [sin(a) * 0.125, 0.35, cos(a) * 0.125], 0.011); } }); r.flame(x, y + 0.18, z, 0.09, power, WARM); }
// Wools.
// Squares of knitting sewn together, over the back of something.
function patchwork(m, x, y, z, w, l, bed) { m.at(x, y, z, bed ? 0 : -PI / 2, () => { const n = 5, k = 6; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const p = (a, b) => { const u = (a / n - 0.5) * w * 1.15, t = b / k * l; return bed ? V(u, 0.03 - 0.3 * max(0, abs(u) / w * 2 - 0.92) * 6, t - l / 2) : V(u, t < 0.45 ? 0.02 : 0.02 + min(0.42, (t - 0.45) * 1.2), t < 0.45 ? 0.3 - t : -0.17 - (t - 0.45) * 0.12); }, c = bed ? [0xe87a28, 0xf0a040, 0x3a2a24, 0xe8dcc0][(i * 3 + j * 5) % 4] : KNIT[(i * 3 + j * 5) % 8]; const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]; m.quad("cloth", c, ...q).quad("cloth", c, ...q.slice().reverse()); } }); }
// Boards out to the walls from the round hole, and what is seen of them from below.
function storey(m, n, X, Z, w, d, y, tx, tz, tint) {
  if (!n) { m.slab("planks", tint, X - w - 0.3, X + w + 0.3, y - 0.2, y, Z - d - 0.3, Z + d + 0.6, "dlrbf"); return; }
  const as = [...Array.from({ length: 40 }, (_, i) => i / 40 * TAU - PI), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => atan2(X + a * w - tx, Z + b * d - tz))].sort((a, b) => a - b), [lw, ld] = FLOORS[n - 1];
  const rim = (a, W, D) => { const s = sin(a), c = cos(a), k = min(s > 0 ? (X + W - tx) / s : s < 0 ? (X - W - tx) / s : 1e9, c > 0 ? (Z + D - tz) / c : c < 0 ? (Z - D - tz) / c : 1e9); return [tx + s * k, tz + c * k]; };
  for (let i = 0; i < as.length; i++) { const a = as[i], b = as[(i + 1) % as.length] + (i === as.length - 1 ? TAU : 0), q = (t, h) => V(tx + sin(t) * R1, h, tz + cos(t) * R1), [ax, az] = rim(a, w, d), [bx, bz] = rim(b, w, d), [cx, cz] = rim(a, lw, ld), [ex, ez] = rim(b, lw, ld); m.quad("planks", tint, q(a, y), V(ax, y, az), V(bx, y, bz), q(b, y)); m.quad("planks", 0xf4dcbc, q(b, y - 0.2), V(ex, y - 0.2, ez), V(cx, y - 0.2, cz), q(a, y - 0.2)); }
  m.lathe("timber", 0xb09478, tx, y - 0.2, tz, [[R1, 0], [R1, 0.2]], 40, { inside: true });
  for (let i = 0; i < 9; i++) { const z = Z - ld + 0.6 + i * (ld * 2 - 1.2) / 8, e = R1 + 0.1, k = abs(z - tz) < e ? Math.sqrt(e * e - (z - tz) ** 2) : 0, h = y - 0.3 + 0.03 * sin(i * 7); if (k) { m.beam("timber", BEAM, [X - lw, h, z], [tx - k, h, z], 0.18, 0.2); m.beam("timber", BEAM, [tx + k, h, z], [X + lw, h, z], 0.18, 0.2); } else m.beam("timber", BEAM, [X - lw, h, z], [X + lw, h + 0.03, z], 0.18, 0.2); }
}
// Where the oak forks. Books in the crook of every branch.
function nook(r, m, tx, tz, y, X, Z) {
  const limb = (list, w) => { for (let i = 1; i < list.length; i++) m.beam("timber", BARK, list[i - 1], list[i], w * (1 - i * 0.14)); }, P = (u, h, v) => [X + u, y + h, Z + v];
  limb([[tx - 0.5, y + 1.65, tz + 0.1], P(-2.4, 1.95, -1.4), P(-4.1, 2.2, -2.4), P(-6.1, 2.9, -3.2)], 0.5); limb([[tx - 0.4, y + 1.55, tz + 0.3], P(-2.6, 2.05, 0.7), P(-4.2, 2.5, 1.2), P(-6.0, 3.1, 2.4)], 0.4); limb([P(-4.1, 2.2, -2.4), P(-4.7, 2.7, -3.9), P(-4.4, 3.2, -4.9)], 0.26); limb([P(-4.2, 2.5, 1.2), P(-4, 3.1, 3), P(-3.6, 3.2, 4.8)], 0.22);
  // Leaves, still green, that pay no attention to the season.
  for (let i = 0; i < (phone ? 150 : 260); i++) { const c = [[-4.4, 2.5, -2.9], [-5.4, 2.8, -3.2], [-4.5, 2.9, -4.3], [-4.6, 2.75, 1.6], [-5.6, 3, 2.3], [-3.8, 3, 3.6]][i % 6], x = X + c[0] + chance(-0.75, 0.75), h = min(3.2, c[1] + chance(-0.45, 0.5)), z = Z + c[2] + chance(-0.65, 0.65), a = chance(0, 6), s = chance(0.1, 0.19); m.at(x, y + h, z, a, () => { const g = one([0x6f9a3c, 0x86ac48, 0x5a8434, 0x9ab84e]), q = [V(0, 0, 0), V(-s * 0.5, 0.02, s * 0.8), V(0, 0, s * 1.8), V(s * 0.5, 0.02, s * 0.8)]; m.poly("cloth", g, q).poly("cloth", g, q.slice().reverse()); }, 1, chance(-0.6, 0.9), chance(-0.5, 0.5)); }
  // A platform of boughs with everything soft in the house on it.
  const cx = X - 4.4, cz = Z - 0.6; m.lathe("planks", 0xc8a07c, cx, y, cz, [[1.55, 0], [1.5, 0.24], [0, 0.26]], 14); for (let i = 0; i < 22; i++) { const a = i * TAU / 22; m.beam("timber", BARK, [cx + sin(a) * 1.55, y, cz + cos(a) * 1.55], [cx + sin(a + 0.3) * 1.55, y + 0.24, cz + cos(a + 0.3) * 1.55], 0.07); }
  for (const [u, v, a, s] of [[-0.9, -0.5, 0.3, 1.1], [-0.95, 0.4, 1.2, 1], [-0.5, -1, 2, 1], [0, 0.95, 0.5, 0.95], [-0.2, -0.1, 0.9, 1.15]]) m.at(cx + u, y + 0.25, cz + v, a, () => m.stand("cushion"), s); solidAt(cx - 0.55, y, cz, 1.9, 0.6, 2.4);
  patchwork(m, cx - 0.1, y + 0.32, cz + 0.45, 1.1, 0.9, false); for (const [u, h, v, k] of [[-0.3, 0.26, 1.15, 0.6], [0.9, 0.24, -0.75, 0.55]]) m.at(cx + u, y + h, cz + v, u, () => m.stand("book-pile"), k);
  // Shelves let into the wall between the branches, and lamps like fruit.
  for (let j = 0; j < 4; j++) { const z = Z - 1.6 + 0.02 * j, h = 0.5 + j * 0.52; m.at(X - 6.05, y + h, z - 1.6, PI / 2, () => { m.box("oak", 0xb8906c, 0, 0, 0.05, 1.7, 0.045, 0.32); for (let i = 0; i < 21; i++) { const q = chance(0.2, 0.34); m.at(-0.78 + i * 0.077, 0.02, 0.06, 0, () => m.box("cloth", one([0x7a1f24, 0x1f4a3a, 0x24366e, 0x6b4420, 0x4a2660, 0x8a7440, 0xb86a2a]), 0, q / 2, 0, chance(0.045, 0.07), q, 0.21), 1, 0, chance() < 0.12 ? 0.18 : 0); } }); } solidAt(X - 6, y, Z - 3.2, 0.5, 2.4, 1.8);
  for (const [u, h, v, k] of [[-3.4, 2.05, -1.9, 7], [-5.3, 2.35, -1.2, 7], [-3.9, 2.0, 1.1, 7], [-5.2, 2.2, 1.9, 5]]) lampOn(r, X + u, y + h - 0.35, Z + v, k, 0.75);
  m.at(X - 3.6, y, Z + 3.4, 0.4, () => rug(m, 2.2, 1.7, 0x4a6a3a, 0xd8b060)); m.at(X - 5, y, Z + 3.7, 2.4, () => m.stand("armchair")); solidAt(X - 5, y, Z + 3.7, 0.9, 1, 0.9, 2.4); m.at(X - 3, y, Z + 4.4, 0, () => m.stand("trunk")); solidAt(X - 3, y, Z + 4.4, 1.1, 0.6, 0.6);
}
// Pictures, posters, a letter or two, and the clock.
const PLACES = ["Home", "School", "Work", "Travelling", "Lost", "Hospital", "Prison", "Mortal peril", "Quidditch"], KIN = ["Arthur", "Molly", "Bill", "Charlie", "Percy", "Fred", "George", "Ron", "Ginny"];
function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; return map; }
function pictures(r, F, X, Z, tx, tz) {
  const add = (map, w, h, x, y, z, yaw, roll = 0, k = 0x9a8a74) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, color: k, transparent: true })); o.position.set(x, y, z); o.rotation.set(0, yaw, roll, "YXZ"); o.layers.enable(1); r.group.add(o); return o; };
  const cannons = (i) => canvas(200, 280, (g) => { g.fillStyle = i % 2 ? "#e8761c" : "#1c1814"; g.fillRect(0, 0, 200, 280); g.fillStyle = i % 2 ? "#1c1814" : "#f08a28"; g.beginPath(); g.arc(100, 118, 58, 0, 7); g.fill(); g.fillStyle = i % 2 ? "#f0a040" : "#1c1814"; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * PI / 5, q = k % 2 ? 22 : 48; g.lineTo(100 + q * cos(a), 118 + q * sin(a)); } g.fill(); g.fillStyle = i % 2 ? "#1c1814" : "#f08a28"; g.font = "bold 28px Georgia"; g.textAlign = "center"; g.fillText(["CHUDLEY", "UP THE"][i % 2], 100, 36); g.fillText("CANNONS", 100, 222); g.font = "15px Georgia"; g.fillText(["Let us all just hope", "for the best"][i % 2], 100, 254); });
  const P = [cannons(0), cannons(1)]; for (const [i, u, h, yaw] of [[0, -4.94, 0.95, PI / 2], [1, -4.94, 0.95, PI / 2]]) add(P[i], 0.62, 0.86, X + u, F(3) + h + 0.02, Z + [-0.9, 2.6][i], yaw, 0.04 - i * 0.09); add(P[1], 0.62, 0.86, X + 4.94, F(3) + 0.98, Z - 1.4, -PI / 2, -0.05); add(P[0], 0.62, 0.86, X + 4.94, F(3) + 0.98, Z + 1.9, -PI / 2, 0.03); add(P[1], 0.6, 0.84, X + 0.4, F(3) + 0.98, Z + 4.34, PI, 0.06); add(P[0], 0.6, 0.84, X + 1.2, F(3) + 0.92, Z - 4.34, 0, -0.04);
  // Nine hands, one for each of them, and nowhere on it to find out what time it is.
  const face = canvas(512, 512, (g) => { g.translate(256, 256); g.fillStyle = "#5a3a22"; g.beginPath(); g.arc(0, 0, 254, 0, 7); g.fill(); g.fillStyle = "#c89a44"; g.beginPath(); g.arc(0, 0, 238, 0, 7); g.fill(); g.fillStyle = "#efe2c0"; g.beginPath(); g.arc(0, 0, 226, 0, 7); g.fill(); g.fillStyle = "#4a2a18"; g.textAlign = "center"; g.textBaseline = "middle"; PLACES.forEach((s, i) => { g.save(); g.rotate(i * TAU / 9); g.font = `bold ${s.length > 9 ? 25 : 30}px Georgia`; g.fillText(s, 0, -196); g.fillStyle = "#c89a44"; g.fillRect(-2, -170, 4, 24); g.restore(); }); });
  const clock = add(face, 1.2, 1.2, X - 6.56, F(0) + 2.35, Z + 3.7, PI / 2, 0, 0xb09a7a), hands = KIN.map((n, i) => { const o = new T.Mesh(new T.PlaneGeometry(0.2, 0.46), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0xb09a7a, map: canvas(96, 220, (g) => { g.fillStyle = "#8a5a1a"; g.fillRect(44, 60, 8, 160); g.beginPath(); g.moveTo(48, 0); g.lineTo(62, 26); g.lineTo(34, 26); g.fill(); g.fillStyle = "#d8a848"; g.beginPath(); g.arc(48, 62, 32, 0, 7); g.fill(); g.fillStyle = "#e8b890"; g.beginPath(); g.arc(48, 66, 20, 0, 7); g.fill(); g.fillStyle = "#c8481c"; g.beginPath(); g.arc(48, 56, 21, PI, TAU); g.fill(); g.fillStyle = "#3a1e0c"; g.font = "bold 21px Georgia"; g.textAlign = "center"; g.fillText(n, 48, 118); }) })); o.geometry.translate(0, 0.23, 0); o.position.z = 0.012 + i * 0.004; o.renderOrder = 2 + i; o.layers.enable(1); clock.add(o); return o; });
  const at = [2, 0, 3, 3, 0, 0, 0, 0, 0], jit = KIN.map((_, i) => (i - 4) * 0.075), now = at.map((a, i) => -(a * TAU / 9 + jit[i])); let next = 9;
  r.updates.push((dt, p, t) => { if (t > next) { next = t + 11 + random() * 9; const i = [0, 2, 3, 5, 6, 7][floor(random() * 6)]; at[i] = [0, 1, 2, 3, 8, 4][floor(random() * 6)]; calls.push({ kind: "tinkle", x: X - 6.4, y: F(0) + 2.3, z: Z + 3.7 }); } hands.forEach((o, i) => { const w = -(at[i] * TAU / 9 + jit[i]) - now[i]; now[i] += atan2(sin(w), cos(w)) * (1 - exp(-dt * 1.4)); o.rotation.z = now[i] + 0.012 * sin(t * 6 + i); }); });
  // Out of the windows, the garden, from as high up as you are.
  const land = canvas(1024, 512, (g) => { const s = g.createLinearGradient(0, 0, 0, 300); s.addColorStop(0, "#7fb0dc"); s.addColorStop(1, "#dcebf2"); g.fillStyle = s; g.fillRect(0, 0, 1024, 512); g.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse((i * 173) % 1024, 60 + (i * 37) % 120, 30 + (i * 7) % 40, 8 + i % 9, 0, 0, 7); g.fill(); } [["#8fae8a", 250, 26, 170], ["#9aa85a", 285, 24, 120], ["#6f9244", 325, 20, 90], ["#5f8a38", 372, 10, 60]].forEach(([c, y, h, w], k) => { const f = (x) => y + h * Math.sin(x / w + k * 2) + h * 0.4 * Math.sin(x / w * 2.7); g.fillStyle = c; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 1024; x += 8) g.lineTo(x, f(x)); g.lineTo(1024, 512); g.fill(); g.fillStyle = ["#7a9a78", "#4f6e34", "#436428", "#3f6424"][k]; for (let i = 0; i < 70; i++) { const x = (i * 97 + k * 31) % 1024, q = (3 + (i * 13) % 7) * (1 + k * 0.7); g.beginPath(); g.ellipse(x, f(x) - q * 0.6, q * 1.2, q, 0, 0, 7); g.fill(); } }); for (let i = 0; i < 160; i++) { g.fillStyle = ["#e05a7a", "#f0c040", "#f4f0e8", "#d03a3a"][i % 4]; g.fillRect((i * 151) % 1024, 410 + (i * 29) % 100, 3, 3); } });
  const out = new T.MeshBasicMaterial({ map: land }); views.forEach(([x, y, z, yaw, w, h, n], i) => { const geo = new T.PlaneGeometry(w + 0.5, h + 0.5), uv = geo.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (i * 0.23) % 0.7 + uv.getX(k) * 0.27, 0.14 + n * 0.07 + uv.getY(k) * 0.44); const o = new T.Mesh(geo, out); o.position.set(x - sin(yaw) * 0.42, y, z - cos(yaw) * 0.42); o.rotation.y = yaw; o.layers.enable(1); r.group.add(o); });
  r.updates.push(() => out.color.setRGB(0.05 + day.value * 1.25, 0.07 + day.value * 1.2, 0.13 + day.value * 1.05));
  const portrait = canvas(256, 200, (g) => { g.fillStyle = "#7a5a34"; g.fillRect(0, 0, 256, 200); const s = g.createLinearGradient(0, 10, 0, 190); s.addColorStop(0, "#e8c890"); s.addColorStop(1, "#a87a48"); g.fillStyle = s; g.fillRect(12, 12, 232, 176); g.beginPath(); g.moveTo(60, 160); g.lineTo(128, 50); g.lineTo(196, 160); g.fillStyle = "#c8a060"; g.fill(); [[50, 118, 1], [78, 104, 1.1], [104, 110, 1], [130, 100, 1.1], [156, 112, 1], [180, 122, 0.9], [206, 132, 0.8], [92, 140, 0.8], [140, 144, 0.75]].forEach(([x, y, k], i) => { g.fillStyle = ["#4a5a3a", "#6a2a2a", "#3a4a6a", "#8a5a2a"][i % 4]; g.fillRect(x - 11 * k, y + 8, 22 * k, 60); g.fillStyle = "#e8b890"; g.beginPath(); g.arc(x, y, 10 * k, 0, 7); g.fill(); g.fillStyle = "#c04a1c"; g.beginPath(); g.arc(x, y - 3, 10.5 * k, PI, TAU); g.fill(); }); });
  add(portrait, 0.9, 0.7, X + 2.0, F(0) + 1.75, Z - 5.35, 0, 0.03); add(portrait, 0.6, 0.47, X + 6.55, F(0) + 1.95, Z + 0.4, -PI / 2, -0.04);
}

// ---- Everything that does not keep still -----------------------------------------
function alive(r, m, F, X, Y, Z, tx, tz, top) {
  const lam = (c) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide }), loose = (draw) => { const g = new T.Group(); g.name = "Held"; draw(g); r.extras.push(g); return g; }, mesh = (g, geo, mat, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  // The washing-up: a brush at a pan, and plates that see themselves to the rack.
  const pan = loose((g) => { mesh(g, new T.CylinderGeometry(0.17, 0.14, 0.05, 18), lam(0x4a4a4e)); mesh(g, new T.CylinderGeometry(0.012, 0.016, 0.26, 6).rotateZ(PI / 2), lam(0x2a2a2c), 0.29, 0.01); }), brush = loose((g) => { mesh(g, new T.CylinderGeometry(0.014, 0.014, 0.24, 6).rotateZ(PI / 2), lam(0xc89a60), 0.1); mesh(g, new T.CylinderGeometry(0.035, 0.05, 0.05, 10), lam(0xe8dcc0), -0.04, -0.03); }), plates = Array.from({ length: 4 }, (_, i) => loose((g) => mesh(g, new T.LatheGeometry([[0, 0], [0.09, 0], [0.15, 0.022]].map((p) => new T.Vector2(...p)), 20), lam([0xe8e4d8, 0xb8c8d8, 0xe0c8a0, 0xd8b0a0][i]))));
  // Knitting that is nearly a sleeve; a spoon in a pot; a broom that sweeps where you have just been.
  const knit = loose((g) => { for (const e of [-1, 1]) g["n" + e] = mesh(g, new T.CylinderGeometry(0.007, 0.004, 0.36, 5), lam(0xd8c8a0)); g.work = mesh(g, new T.PlaneGeometry(0.24, 0.42, 1, 3), lam(0x9a2a34), 0, -0.24); mesh(g, new T.SphereGeometry(0.07, 10, 8), lam(0x9a2a34), 0.16, -0.62, 0.05); }), sweep = loose((g) => { mesh(g, new T.CylinderGeometry(0.014, 0.018, 1.2, 7), lam(0xb08a5a), 0, 0.85); mesh(g, new T.CylinderGeometry(0.035, 0.13, 0.36, 10), lam(0xa8854a), 0, 0.18); }), broom = { x: X + 2.4, z: Z + 3.4, goal: 0, face: 0 }, SPOTS = [[2.4, 3.4], [4.6, 3.6], [2.9, 2.2], [-0.6, 3.6], [0.7, 2.6]];
  const green = puffs(r.extras[r.extras.push(new T.Group()) - 1], 70, true, wisp(), "a"), sparks = puffs(r.extras[r.extras.push(new T.Group()) - 1], 60, true), at = V(0, 0, 0), go = V(0, 0, 0), HUES = [[1, 0.5, 0.15], [0.5, 1, 0.4], [0.45, 0.6, 1], [1, 0.4, 0.9]]; let bang = 5, thump = 6, flue = 0;
  r.updates.push((dt, p, t) => {
    const s = t * 1.5, sx = X - 3.1, sy = Y + 1.32, sz = Z - 4.75, level = floor((p.y - 1.4 - Y) / B.rise + 0.05);
    pan.position.set(sx, sy + 0.05 * sin(s), sz); pan.rotation.set(1.1 + 0.12 * sin(s * 1.3), 0, 0.2 * sin(s * 0.7)); brush.position.set(sx + 0.09 * cos(t * 7), sy + 0.05 * sin(s) + 0.05 * sin(t * 7), sz + 0.12); brush.rotation.set(1.1, 0, 0.5 + 0.2 * sin(t * 3.3));
    plates.forEach((o, i) => { const k = (t * 0.11 + i / 4) % 1, e = min(1, k * 1.5), a = e * e * (3 - 2 * e); o.position.set(sx - 0.1 + 0.95 * a, Y + 1.02 + 0.55 * sin(a * PI) + 0.12 * (1 - a), sz + 0.05 - 0.15 * a); o.rotation.set(0.4 * sin(a * PI), t * 2 * (1 - a), 1.3 * sin(a * PI)); o.visible = k < 0.96; });
    knit.position.set(X + 5.05, Y + 1.28 + 0.04 * sin(t * 1.2), Z - 2.35); knit.rotation.y = -0.75; for (const e of [-1, 1]) { knit["n" + e].position.set(e * 0.1, 0.05 + 0.02 * sin(t * 11 + e), 0.02); knit["n" + e].rotation.z = e * (0.95 + 0.22 * sin(t * 11 + e * 1.5)); } knit.work.rotation.x = 0.1 * sin(t * 1.3);
    if (level <= 0) { let [gx, gz] = SPOTS[broom.goal]; gx += X; gz += Z; const dx = gx - broom.x, dz = gz - broom.z, l = hypot(dx, dz); if (l < 0.2) broom.goal = (broom.goal + 1) % 5; else { broom.x += dx / l * dt * 0.5; broom.z += dz / l * dt * 0.5; } const near = hypot(p.x - broom.x, p.z - broom.z); if (near < 1) { broom.x += (broom.x - p.x) * dt * 2; broom.z += (broom.z - p.z) * dt * 2; broom.x = max(X + 0.2, min(X + 5, broom.x)); broom.z = max(Z + 2, min(Z + 4.4, broom.z)); } }
    sweep.position.set(broom.x, Y + 0.02, broom.z); sweep.rotation.set(0.28 * sin(t * 4.2), broom.goal, 0.3 * cos(t * 4.2));
    // Green in the grate for whoever is about to use it.
    const d = hypot(p.x - X - 4.1, p.z - Z + 4.4); if (level <= 0 && d < 3.4 && (flue -= dt) < 0) { flue = 0.05; at.set(X + 4.1 + (random() - 0.5) * 0.9, Y + 0.3, Z - 4.8 + random() * 0.2); go.set((random() - 0.5) * 0.2, 1 + random() * 0.9, 0.05); green.emit(at, go, 0.7 + random() * 0.5, 0.75, 0.2); } green.update(dt, (f, tone, i) => { tone[i] = 0.12; tone[i + 1] = 0.85; tone[i + 2] = 0.35; tone[i + 3] = 0.5 * min(1, f * 6) * (1 - f); });
    // Something goes off on the second floor.
    if (level === 2 && (bang -= dt) < 0) { bang = 4 + random() * 6; const h = HUES[floor(random() * 4)], ox = X + 1.8 + random() * 1.8, oy = F(2) + 1.5 + random() * 0.6, oz = Z + 3.7; for (let i = 0; i < 34; i++) { const a = random() * TAU, b = random() * PI, v = 0.7 + random() * 1.2; at.set(ox, oy, oz); go.set(sin(a) * sin(b) * v, cos(b) * v, cos(a) * sin(b) * v); sparks.emit(at, go, 0.9 + random() * 0.6, 0.12, 0.03); } sparks.hue = h; calls.push({ kind: "tinkle", x: ox, y: oy, z: oz }, { kind: "thud", x: ox, y: oy, z: oz }); } const h = sparks.hue ?? HUES[0]; sparks.update(dt, (f, tone, i) => { tone[i] = h[0]; tone[i + 1] = h[1]; tone[i + 2] = h[2]; tone[i + 3] = 1 - f; });
    // And in the attic above the attic, the ghoul would like it known that it is too quiet.
    if (level >= 2 && t > thump) { thump = t + 7 + random() * 9; for (let i = 0; i < 3; i++) calls.push({ kind: ["clang", "thud", "creak"][floor(random() * 3)], x: X + 3 * random(), y: top + 0.5, z: Z - 2 + random() * 3 }); if (level === 3 && random() < 0.5) r.say = "The ghoul in the attic drops a pipe  ·  It has been quiet for too long"; }
  });
  // ---- Who is in
  post(r, "molly", { x: X - 4.35, y: Y, z: Z - 2.15, yaw: -PI * 0.72, reach: 2.7 }); post(r, "arthur", { x: X + 5.6, y: Y, z: Z - 0.2, yaw: -PI / 2, sit: 0.46, reach: 2.8 }); post(r, "ron", { x: X - 2.6, y: F(3), z: Z + 1.9, yaw: 0.9, reach: 2.6 });
  const PLUG = V(0, 0, 0), plug = loose((g) => { mesh(g, new T.BoxGeometry(0.06, 0.05, 0.05), lam(0xf0ece0)); for (const e of [-1, 0, 1]) mesh(g, new T.BoxGeometry(0.008, 0.008, 0.03), lam(0xb8902a), e * 0.017, e ? -0.008 : 0.012, 0.04); mesh(g, new T.TorusGeometry(0.07, 0.007, 6, 14, 4.6), lam(0x2a2420), 0, -0.07, -0.03); }); plug.position.set(X + 5.13, Y + 1.02, Z - 0.28); r.updates.push((dt, p, t) => { plug.rotation.set(0.3 * sin(t * 0.9), t * 0.7, 0); plug.position.y = Y + 1.02 + 0.03 * sin(t * 1.7); });
  sitter(r, "ginny", X - 4.75, F(1), Z - 0.35, 1.25, 0.5, "read"); sitter(r, "percy", X + 5.05, F(1), Z + 2.6, PI / 2, 0.46, "write");
}
// Somebody with something of their own to do, who looks up if you stand there long enough.
function sitter(r, id, x, y, z, yaw, seat, habit) {
  let who, asked = false, next = 0, until = 0, line = 0;
  r.updates.push((dt, p, t) => {
    if (!who) { if (!asked) { asked = true; member(id).then((g) => { g.actor.position.set(x, y + seat - 0.455 * g.actor.scale.y, z); g.actor.rotation.y = yaw; r.group.add(g.actor); r.admit?.(g.actor); who = g; }).catch(() => { asked = false; }); } return; }
    const near = hypot(p.x - x, p.z - z) < 2.7 && abs(p.y - 1.72 - y) < 1.4; if (near && t > next) { next = t + 24; const s = speak(id, line++ % 2 && linesOf(id, "talk") ? "talk" : "hello", { x, y: y + 1.2, z }); until = t + (s?.long ?? 3); if (s) r.say = `${who.title}  ·  “${s.text}”`; }
    const talk = t < until; if (habit === "write" && !talk) { who.habit = "write"; who.pose(dt, false, false, t, 1, "Sit"); } else { who.habit = talk ? null : habit; who.pose(dt, false, false, t, 1, talk ? "Sit talk" : "Sit"); }
  });
}
export function burrowDoors(r, all) {
  const Y = B.y, facing = (yaw) => (near, p) => near === 1 || sin(p.yaw) * sin(yaw) - cos(p.yaw) * cos(yaw) < -0.5, pub = all.find((q) => q.shop === "pub");
  warp([...((q) => [q[0], HOME.y + lie(...DOOR), q[1]])(r.porch), 0, 2], [r.door[0], Y, r.door[1], PI, 2], "Come in, come in  ·  Mind the boots", "The garden  ·  Mind the gnomes", facing(0));
  // By way of the chimney.
  const u = pub.X + 5.0, v = pub.Z - 0.4; warp([u, 30, v, -PI / 2, 1.6], [r.hearth[0], Y, r.hearth[1], 0, 1.6], "A pinch of Floo powder  ·  “The Burrow!”", "A pinch of Floo powder  ·  “The Leaky Cauldron!”", (near, p) => (near === 0 ? sin(p.yaw) > 0.75 : cos(p.yaw) > 0.75));
}
