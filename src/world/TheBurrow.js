// The Burrow out of doors. Once it was a stone pigsty; since then rooms have been put on wherever there was
// room for them, and all of it is held up by magic and by the oak that grows through the middle.
import * as T from "three";
import { stage } from "./LineKit";
import { light as phone } from "../light";
import { barriers, block, clock, day, flush, lampPower, plain, plane, scene, artPath } from "../kit";
import { burning } from "../air";
import { rand, range, seeded, pick } from "../land";
import { oakCrown, meadowGrass } from "../nature";
import { Mason } from "../castle/Mason";
import { fetchModel } from "../castle/Served";
import { member } from "../castle/Staff";
import { linesOf, speak } from "../voices";
import { blade, sketch } from "./BogFloor";
import { SCALE, casement, chance, chimney, lamplight, lantern, materials, one, reseed } from "./AlleyHouses";
import { puffs, wisp } from "./Dragon";
import { gardening, stakes, strings } from "./BurrowGarden";
import { GARDEN, HOME, LANE, POND, REACH, WATER, atBurrow, burrowGround, lane, lie, path } from "./BurrowLand";

const { sin, cos, PI, abs, min, max, hypot, atan2, floor, random, exp, round } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const X = (u) => HOME.x + u, Z = (v) => HOME.z + v, Y = (u, v) => HOME.y + lie(u, v), WOOD = 0xa08a74, TILE = [0xe0a890, 0xd89a80, 0xc88c74, 0xe8b498];
export const DOOR = [1.6, 4.05];

// ---- One room, put down on whatever was there ------------------------------
// Drawn with the middle of its floor at the origin. `win`: which windows are on which side.
function room(m, w, h, d, { mat = "plaster", tint = 0xf0e2c8, frame = true, trim = 0x7a5a3c, win = {}, flowers = -1, shutters = 0, roof, rise = 2, over = 0.42, tiles = one(TILE), skirt = 0 }) {
  m.box(mat, tint, 0, h / 2, 0, w, h, d);
  for (const [side, yaw, wide, deep] of [["s", 0, w, d], ["n", PI, w, d], ["e", PI / 2, d, w], ["w", -PI / 2, d, w]]) m.at(0, 0, 0, yaw, () => {
    const z = deep / 2;
    if (frame) {
      for (const e of [-1, 1]) m.box("timber", WOOD, e * (wide / 2 - 0.1), h / 2, z + 0.02, 0.24, h + 0.1, 0.1, "b"); for (const y of [0.09, h - 0.09, h * 0.42]) m.box("timber", WOOD, 0, y, z + 0.015, wide, y === h * 0.42 ? 0.13 : 0.2, 0.09, "b");
      const n = round(wide / 1.15); for (let i = 1; i < n; i++) m.box("timber", WOOD, (i / n - 0.5) * wide, h / 2, z + 0.01, 0.13, h, 0.07, "b"); for (const e of [-1, 1]) m.beam("timber", WOOD, [e * (wide / 2 - 0.16), 0.12, z + 0.02], [e * (wide / 2 - 1.05), h * 0.42, z + 0.02], 0.13, 0.07);
    }
    for (const [i, [x, y, a, b]] of (win[side] ?? []).entries()) casement(m, x, y, a, b, z + 0.16, trim, { flowers: side === "s" && i === flowers, shutters: side === "s" ? shutters : 0 }), m.box("plain", 0x120e0a, x, y + b / 2, z + 0.02, a, b, 0.02);
  });
  if (skirt) m.at(0, h, 0, 0, () => hip(m, w + skirt * 2, d + skirt * 2, skirt * 0.62, tiles, skirt));
  if (roof) m.at(0, h, 0, roof === "x" ? 0 : PI / 2, () => gable(m, roof === "x" ? w : d, roof === "x" ? d : w, rise, over, tiles, mat, tint, frame));
  if (roof === "tent") m.at(0, h, 0, 0, () => hip(m, w + over * 2, d + over * 2, rise, tiles, 99));
}
// Courses of old tiles over a slope with these corners: along the eaves, then along the ridge.
function slope(m, a, b, c, d, tint) {
  const n = max(2, round(a.distanceTo(d) / 0.42)); for (let i = 0; i < n; i++) { const k0 = i / n, k1 = (i + 1) / n, up = V(0, 0.05, 0), q = [a.clone().lerp(d, k0).add(up), b.clone().lerp(c, k0).add(up), b.clone().lerp(c, k1), a.clone().lerp(d, k1)]; m.quad("tiles", new T.Color(tint).multiplyScalar(chance(0.84, 1.1)).getHex(), ...q); m.quad("tiles", 0x8a6a5c, q[0].clone().setY(q[0].y - 0.07), q[1].clone().setY(q[1].y - 0.07), q[1], q[0]); }
}
// A ridge along x. It sags, as they do.
function gable(m, w, d, rise, over, tiles, mat, tint, frame) {
  const L = w / 2 + over, D = d / 2 + over, low = -rise * over / (d / 2), N = 4, dip = (k) => -0.16 * sin(k * PI);
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const p = (k) => (k * 2 - 1) * L * s, k0 = i / N, k1 = (i + 1) / N; slope(m, V(p(k0), low + dip(k0) * 0.5, s * D), V(p(k1), low + dip(k1) * 0.5, s * D), V(p(k1), rise + dip(k1), 0), V(p(k0), rise + dip(k0), 0), tiles); }
  for (let i = 0; i < 9; i++) m.at(((i + 0.5) / 9 * 2 - 1) * L, rise + 0.03 + dip((i + 0.5) / 9), 0, 0, () => m.box("tiles", 0xc08a74, 0, 0, 0, L * 2 / 9 - 0.03, 0.14, 0.26));
  for (const e of [-1, 1]) {
    m.poly(mat, tint, e > 0 ? [V(w / 2, 0, d / 2), V(w / 2, 0, -d / 2), V(w / 2, rise, 0)] : [V(-w / 2, 0, -d / 2), V(-w / 2, 0, d / 2), V(-w / 2, rise, 0)]);
    for (const s of [-1, 1]) m.beam("timber", WOOD, [e * L, low - 0.04, s * D], [e * L, rise - 0.05, 0], 0.09, 0.2);
    if (frame) m.beam("timber", WOOD, [e * (w / 2 + 0.03), 0, 0], [e * (w / 2 + 0.03), rise, 0], 0.13, 0.08);
    m.quad("timber", 0x6a5a4c, V(-L, low - 0.09, e * D), V(L, low - 0.09, e * D), V(L, rise - 0.14, 0), V(-L, rise - 0.14, 0)).quad("timber", 0x6a5a4c, V(L, low - 0.09, e * D), V(-L, low - 0.09, e * D), V(-L, rise - 0.14, 0), V(L, rise - 0.14, 0));
  }
}
// Four slopes to a point, or, if `skirt` is small, a lean-to roof all the way round.
function hip(m, w, d, rise, tiles, skirt) {
  const a = w / 2, b = d / 2, c = max(0, a - skirt), e = max(0, b - skirt), y = -0.22;
  slope(m, V(-a, y, b), V(a, y, b), V(c, rise, e), V(-c, rise, e), tiles); slope(m, V(a, y, b), V(a, y, -b), V(c, rise, -e), V(c, rise, e), tiles); slope(m, V(a, y, -b), V(-a, y, -b), V(-c, rise, -e), V(c, rise, -e), tiles); slope(m, V(-a, y, -b), V(-a, y, b), V(-c, rise, e), V(-c, rise, -e), tiles);
  m.quad("timber", 0x6a5a4c, V(-a, y - 0.02, -b), V(a, y - 0.02, -b), V(a, y - 0.02, b), V(-a, y - 0.02, b)); if (skirt > 9) m.ball("gilt", 0x8a6a34, 0, rise + 0.1, 0, 0.22, 0.4, 0.22);
}
const strut = (m, a, b, t = 0.2) => m.beam("timber", 0x8f7a66, a, b, t);

function house(m) {
  reseed(5150);
  const W = (x, y = 0.95, w = 1.1, h = 1.2) => [x, y, w, h];
  // The pigsty: thick, low, and the only part that is straight.
  m.at(0, -0.5, 0, 0, () => { m.box("rock", 0xe0d6c6, 0, 1.75, 0, 9.4, 3.5, 7); m.box("rock", 0xb8ada0, 0, 0.3, 0, 9.8, 0.6, 7.4); });
  for (let i = 0; i < 46; i++) { const s = i % 4, a = chance(-1, 1), y = chance(0.2, 2.9), w = chance(0.35, 0.8), h = chance(0.2, 0.38), p = s < 2 ? [a * 4.3, y, (s ? -1 : 1) * 3.5] : [(s === 2 ? 1 : -1) * 4.7, y, a * 3.1]; if (s === 0 && abs(p[0] - DOOR[0]) < 1.3) continue; m.box("rock", one([0xf0e6d4, 0xc8bcac, 0xb0a494, 0xd8ccb8]), ...p, s < 2 ? w : 0.12, h, s < 2 ? 0.12 : w); }
  for (const [x, w] of [[-2.7, 1.5], [3.75, 0.9]]) { casement(m, x, 1.05, w, 1.15, 3.66, 0x8a5a34, { flowers: x < 0 }); m.box("plain", 0x120e0a, x, 1.62, 3.52, w, 1.15, 0.02); }
  m.at(4.72, 0, 0.8, PI / 2, () => { casement(m, 0, 1.1, 1.1, 1.1, 0.12, 0x8a5a34); }); m.at(-1, 0, -3.5, PI, () => casement(m, 0, 1.1, 1.3, 1.1, 0.14, 0x8a5a34));
  // The way in: a porch of its own, a round-topped door, and everybody's boots.
  m.at(DOOR[0], 0, 3.5, 0, () => {
    m.box("oak", 0xb87a4a, 0, 1.12, 0.03, 1.15, 2.24, 0.1); for (let i = 0; i < 4; i++) m.box("oak", 0x9a5c34, -0.42 + i * 0.28, 1.12, 0.09, 0.24, 2.2, 0.03); for (const y of [0.45, 1.8]) m.box("gilt", 0x4a3a2c, -0.12, y, 0.12, 0.86, 0.07, 0.03); m.ball("gilt", 0xc89a44, 0.42, 1.08, 0.16, 0.1);
    for (const e of [-1, 1]) { m.box("timber", WOOD, e * 0.72, 1.2, 0.06, 0.2, 2.5, 0.24); strut(m, [e * 1.12, -0.4, 1.35], [e * (1 + 0.1 * e), 2.35, 1.3], 0.16); m.box("timber", WOOD, e * 1.05, 2.32, 0.7, 0.13, 0.13, 1.5); } m.box("timber", WOOD, 0, 2.4, 0.06, 1.7, 0.2, 0.26);
    m.at(0, 2.42, 0.72, 0.03, () => m.at(0, 0, 0, PI / 2, () => gable(m, 1.5, 2.1, 0.8, 0.24, 0xd89a80, "planks", 0xb09a80, true)), 1, 0, 0.04); m.box("rock", 0xc8bcac, 0, -0.06, 0.95, 2.1, 0.2, 1.5).box("rock", 0xb8ada0, 0, -0.14, 1.85, 1.6, 0.2, 0.5); lantern(m, -0.86, 1.5, 0.95, 0.7);
    for (let i = 0; i < 9; i++) m.at((i % 2 ? 1 : -1) * chance(0.82, 1.25), 0.02, chance(0.3, 1.2), chance(-0.6, 0.6), () => { const c = one([0x2f4a34, 0x22282c, 0x7a2a24, 0x2f4a34, 0x3a3f58, 0xa8862a]), k = i % 3 === 0 ? 0.72 : 1; for (const e of [-1, 1]) m.at(e * 0.075, 0, 0, 0, () => m.tube("paint", c, 0, 0.03, 0, 0.055, 0.32, 8, 0.065).box("paint", c, 0, 0.04, 0.07, 0.1, 0.085, 0.2), k); });
  });
  // A scullery leaning on one side of it, a coal hole on the other.
  m.at(-6.1, -0.4, 0.5, 0.05, () => { m.box("brick", 0xe4d2c4, 0, 1.3, 0, 3.2, 2.6, 4.4); m.quad("tiles", 0xd89a80, V(-1.95, 2.35, 2.5), V(1.7, 3.6, 2.5), V(1.7, 3.6, -2.5), V(-1.95, 2.35, -2.5)).quad("timber", 0x6a5a4c, V(1.7, 3.5, 2.5), V(-1.95, 2.25, 2.5), V(-1.95, 2.25, -2.5), V(1.7, 3.5, -2.5)); m.poly("brick", 0xe4d2c4, [V(-1.6, 2.6, 2.2), V(1.6, 2.6, 2.2), V(1.6, 3.55, 2.2)]); casement(m, -0.2, 1.05, 1, 1, 2.36, 0x3f6a58); m.at(-1.6, 0, 0, -PI / 2, () => casement(m, 0.4, 1.1, 0.8, 0.9, 0.14, 0x3f6a58)); });
  // One: plaster and beams, wider than what is under it.
  m.at(0.5, 3.0, 0.1, 0.035, () => { for (let i = 0; i < 9; i++) m.box("timber", 0x8f7a66, -4.4 + i * 1.1, -0.1, 0, 0.2, 0.22, 8.5); room(m, 9.4, 2.7, 7.6, { win: { s: [W(-3.3), W(-0.6, 0.8, 1.7, 1.4), W(2.9)], n: [W(-2.4), W(2.2)], e: [W(1.4)], w: [W(-1.6)] }, flowers: 1, shutters: 0x3f6a58, skirt: 0.8, tiles: 0xd89a80 }); }, 1, 0.006, -0.018);
  // Two, on the left: brick, turned a little to see the garden.
  m.at(-1.7, 5.9, -0.2, -0.1, () => room(m, 6.4, 2.7, 6, { mat: "brick", tint: 0xf0dccc, frame: false, trim: 0xe8dcc0, win: { s: [W(-1.8), W(1.1, 0.85, 1.5, 1.3)], n: [W(0)], w: [W(-0.5, 0.9, 1.4, 1.25)] }, skirt: 0.6, flowers: 0, tiles: 0xc88c74 }), 1, -0.012, 0.03);
  // Beside it, somebody's bedroom, hung out over nothing on two props.
  m.at(5.0, 5.35, 0.7, 0.16, () => { room(m, 3.9, 2.5, 4.4, { mat: "planks", tint: 0xb4e8cc, frame: true, trim: 0xf0e4c8, win: { s: [W(0, 0.75, 1.7, 1.25)], e: [W(-0.6, 0.85, 1.2, 1.2)], n: [W(0)] }, flowers: 0, roof: "z", rise: 1.9, tiles: 0xe0a890 }); }, 1, 0.01, -0.05);
  strut(m, [4.7, 1.9, 2.4], [6.6, 5.3, 2.3], 0.24); strut(m, [4.7, 1.9, -0.6], [6.6, 5.3, -0.8], 0.24); strut(m, [4.7, 0.4, 0.9], [6.2, 5.3, 0.8], 0.2);
  // A narrow tower that was going to be a staircase.
  m.at(-6.1, 3.1, -1.3, 0.12, () => { room(m, 2.7, 6.9, 2.9, { mat: "planks", tint: 0xffd8a8, trim: 0x9a3a2c, win: { s: [W(0, 1.1, 0.8, 1.1), W(0.1, 4.4, 1, 1.3)], w: [W(0, 2.8, 0.8, 1.1), W(0, 5, 0.9, 1)] }, roof: "tent", rise: 3.1, over: 0.45, tiles: 0xd8a48c }); }, 1, 0.01, 0.045); strut(m, [-5, 0.5, -0.4], [-7.2, 3.2, -0.3]); strut(m, [-5, 0.5, -2.2], [-7.2, 3.2, -2.4]);
  // Three: yellow, and leaning the other way.
  m.at(-0.5, 8.6, 0.05, 0.13, () => { for (let i = 0; i < 6; i++) m.box("timber", 0x8f7a66, -2.8 + i * 1.12, -0.08, 0, 0.18, 0.2, 6.6); room(m, 6.2, 2.5, 5.7, { tint: 0xecc88a, win: { s: [W(-1.6, 0.85, 1.2, 1.2), W(1.5, 0.85, 1.2, 1.2)], e: [W(0)], w: [W(0.8)], n: [W(0)] }, shutters: 0x9a3a2c, skirt: 0.55, tiles: 0xe0a890 }); }, 1, 0.014, -0.04);
  // A privy, or a study, stuck to the front of that by its own brackets.
  m.at(3.3, 8.1, 1.6, -0.14, () => room(m, 2.5, 2.2, 2.7, { mat: "planks", tint: 0xffa880, trim: 0xf0e4c8, win: { s: [W(0, 0.75, 1, 1.05)], e: [W(0, 0.8, 0.8, 1)] }, roof: "z", rise: 1.3, over: 0.32, tiles: 0xc88c74 }), 1, 0, -0.07); strut(m, [2.6, 6.4, 1.6], [4.2, 8.1, 1.9], 0.16); strut(m, [2.6, 6.4, 0.8], [4.1, 8.1, 0.7], 0.16);
  // Four: the attic, and on its shoulder the smallest room, which is Ron's, with the ghoul above it.
  m.at(-0.2, 11.15, 0, -0.05, () => { room(m, 5, 1.5, 4.8, { mat: "plaster", tint: 0xe8dcc4, win: { s: [W(-1.2, 0.35, 0.9, 0.95)], e: [W(0, 0.4, 0.9, 0.95)] }, roof: "x", rise: 2.9, over: 0.5, tiles: 0xd89a80 }); m.at(1.1, 1.2, 1.5, 0, () => room(m, 1.5, 1.35, 1.9, { mat: "planks", tint: 0xb09a80, trim: 0x3f6a58, win: { s: [W(0, 0.3, 0.8, 0.85)] }, roof: "z", rise: 0.8, over: 0.2, tiles: 0xe0a890 })); }, 1, -0.01, 0.05);
  m.at(-2.9, 11.7, 0.7, 0.3, () => { room(m, 2.4, 2.3, 2.4, { mat: "planks", tint: 0xffb858, trim: 0xf0e4c8, win: { s: [W(0, 0.75, 1, 1.05)], w: [W(0, 0.8, 0.8, 1)] }, roof: "tent", rise: 2.1, over: 0.36, tiles: 0xe8b498 }); }, 1, 0.02, 0.09); strut(m, [-2.6, 9.4, 1.6], [-3.8, 11.7, 1.5], 0.16); strut(m, [-2.6, 9.4, 0], [-3.8, 11.7, 0], 0.16);
  // Five chimneys, none of which agree.
  for (const [x, y, z, h, n, lean] of [[3.4, 7.4, -2.3, 3.6, 2, 0.06], [-4, 8, -2.2, 4.6, 1, -0.05], [1.9, 11.4, -1.4, 5.2, 2, -0.045], [-6.4, 2.6, 1.7, 2.6, 1, 0.1], [2.6, 10.6, 1.4, 1.7, 1, 0.12]]) m.at(x, y, z, 0, () => chimney(m, 0, 0, 0, h, n), 1, 0, lean);
  // Outside stairs up to the first floor, for whoever has been locked out; a pipe or two, and a weathercock that is a broom.
  for (let i = 0; i < 12; i++) m.box("planks", 0xa08c78, 5.55, 0.2 + i * 0.25, -3.6 + i * 0.3 - 0.0, 0.95, 0.06, 0.3); for (const e of [-1, 1]) m.beam("timber", WOOD, [5.55 + e * 0.5, 0.0, -3.8], [5.55 + e * 0.5, 3.05, 0], 0.09, 0.2); m.beam("timber", WOOD, [6.05, 1, -3.8], [6.05, 4.05, 0], 0.07);
  m.beam("gilt", 0x7a5a3a, [-4.55, 0, 3.62], [-4.35, 5.6, 4.05], 0.1).beam("gilt", 0x7a5a3a, [1.7, 5.7, 3.3], [1.55, 8.4, 3.1], 0.09); m.beam("plain", 0x24221f, [-0.2, 15.4, 0], [-0.2, 17.3, 0], 0.05).at(-0.2, 17, 0, 0.7, () => { m.beam("oak", 0xb08050, [-0.7, 0, 0], [0.6, 0.08, 0], 0.05); m.at(-0.95, -0.02, 0, 0, () => m.lathe("cloth", 0xa8854a, 0, 0, 0, [[0.02, 0], [0.12, 0.16], [0.04, 0.42]], 7), 1, 0, -1.5); });
}
// The oak. It was here before the pigs.
const LIMBS = [[2.7, 9.5, -3.2, 5.2, 13.2, -4.6], [-2.4, 9, -3.4, -5.6, 13.6, -4.8], [0.4, 11, -3.4, 0.6, 17.4, -4.4], [1.8, 11.5, -2.8, 5.4, 16.2, -1.6], [-1.6, 12.4, -3, -4.8, 17, -2.2]];
function oak(m) {
  const BARK = 0x8a7664; m.lathe("timber", BARK, -0.2, -0.6, -4.3, [[1.9, 0], [1.25, 0.7], [0.98, 2], [0.9, 5], [0.84, 9], [0.6, 12]], 14);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.3; m.beam("timber", BARK, [-0.2 + sin(a) * 0.8, 0.7, -4.3 + cos(a) * 0.8], [-0.2 + sin(a) * 2.7, -0.35, -4.3 + cos(a) * 2.6], 0.42); }
  for (const [x, y, z, a, b, c] of LIMBS) { const mid = [(x + a) / 2 + 0.3, (y + b) / 2 - 0.5, (z + c) / 2]; m.beam("timber", BARK, [-0.2, y - 2.4, -4.1], [x, y, z], 0.55).beam("timber", BARK, [x, y, z], mid, 0.42).beam("timber", BARK, mid, [a, b, c], 0.3); for (let k = 0; k < 4; k++) m.beam("timber", BARK, [a, b, c], [a + chance(-2, 2), b + chance(0.6, 2.2), c + chance(-1.6, 1.6)], 0.13); }
  // Where it comes out through the walls.
  m.beam("timber", BARK, [-3.6, 6.7, 2.2], [-4.9, 7.6, 4.4], 0.36).beam("timber", BARK, [-4.9, 7.6, 4.4], [-5.3, 9, 5.4], 0.24).beam("timber", BARK, [3.2, 9.2, -1.4], [5.6, 10.6, -1.8], 0.34);
}
// Leaves in heaps: cut from the tops of the painted oaks, and crossed.
function crowns(root) {
  const xyz = [], uv = [], nor = [], index = []; for (let k = 0; k < 7; k++) { const q = new T.Matrix4().makeRotationFromEuler(new T.Euler(k < 4 ? 0 : 1.05, k * 0.79 + (k > 3 ? 1.3 * k : 0), k * 1.9, "YXZ")), n = xyz.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = V(a * 0.5, b * 0.42, 0.06 * (k % 3 - 1)).applyMatrix4(q); xyz.push(p.x, p.y, p.z); const o = p.clone().normalize().add(V(0, 0.55, 0)).normalize(); nor.push(o.x, o.y, o.z); uv.push(0.5 + a * 0.4, 0.68 + b * 0.27); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.setIndex(index);
  const leaf = [0x8f9a45, 0x7c8a3c, 0x9a9a48, 0x6f8238, 0x86984a], at = new T.Object3D(), list = [], put = (u, y, v, s) => list.push([u, y, v, s]);
  for (const [, , , a, b, c] of LIMBS) for (let i = 0; i < 9; i++) { const q = i * 2.4, r = i ? range(1.2, 2.5) : 0; put(a + sin(q) * r, b + range(0.2, 2.6), c + cos(q) * r * 0.9, range(3, 4.3)); }
  for (let i = 0; i < 9; i++) { const q = i * 2.4, r = i ? range(1.4, 3.4) : 0; put(sin(q) * r, 19.4 + range(-1, 1.6), -3.6 + cos(q) * r, range(3.2, 4.4)); }
  for (const [u, y, v, n, s] of [[-5.3, 9.5, 5.4, 6, 1.7], [5.9, 11, -1.9, 6, 2], [-7.6, 8.5, 1.4, 0, 2]]) for (let i = 0; i < n; i++) put(u + range(-0.9, 0.9), y + range(-0.5, 0.9), v + range(-0.9, 0.9), s * range(0.8, 1.25));
  const o = new T.InstancedMesh(geo, oakCrown, list.length), tint = new T.Color(); list.forEach(([u, y, v, s], i) => { at.position.set(X(u), HOME.y + y, Z(v)); at.rotation.set(range(-0.4, 0.4), rand() * 6.3, range(-0.4, 0.4)); at.scale.setScalar(s); at.updateMatrix(); o.setMatrixAt(i, at.matrix); o.setColorAt(i, tint.set(pick(leaf)).multiplyScalar(range(0.85, 1.2))); });
  o.castShadow = o.receiveShadow = true; o.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: oakCrown.map, alphaTest: oakCrown.alphaTest, side: T.DoubleSide }); o.computeBoundingSphere(); root.add(o);
}

// ---- The garden --------------------------------------------------------------
const BEDS = [[13, 4, 5, 1.5], [13, 7.4, 5, 1.5], [13.4, 10.8, 5, 1.5]], SHED = [-19, -7, 0.35];
function garden(m, stock, soft) {
  const on = (u, v, yaw, draw, k = 1) => { const y = lie(u, v); m.at(u, y, v, yaw, draw, k); }, bed = (u, v, yaw, draw) => soft.at(u, lie(u, v), v, yaw, draw);
  // Stepping stones up to the door.
  for (let v = 5.9; v < 39; v += 0.82) on(path(v) + chance(-0.1, 0.1), v, chance(0, 3), () => m.lathe("rock", one([0xc8bcac, 0xb0a494, 0xd8ccb8]), 0, 0.0, 0, [[chance(0.38, 0.52), -0.1], [0.42, 0.035], [0, 0.045]], 7));
  // A wall of field stones round the front, a gate that hangs by one hinge, and a sign.
  const wallTo = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]), n = round(l / 0.62); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, u = a[0] + (b[0] - a[0]) * k, v = a[1] + (b[1] - a[1]) * k; for (let j = 0; j < 3; j++) on(u + chance(-0.12, 0.12), v + chance(-0.05, 0.05), atan2(-(b[1] - a[1]), b[0] - a[0]) + chance(-0.12, 0.12), () => m.box("rock", one([0xc8bcac, 0xa89c8c, 0xd0c4b0, 0x98a07c]), 0, 0.05 + j * 0.27, 0, chance(0.5, 0.74), 0.3, 0.5 - j * 0.07)); } };
  const g = path(38); wallTo([-30, 37], [g - 1.1, 38]); wallTo([g + 1.1, 38], [27, 36]); wallTo([27, 36], [30, 6]);
  for (const e of [-1, 1]) on(g + e * 1.1, 38, 0, () => m.box("timber", WOOD, 0, 0.75, 0, 0.2, 1.7, 0.2).ball("rock", 0xc8bcac, 0, 1.66, 0, 0.3)); on(g - 0.95, 38, -1.05, () => { for (let i = 0; i < 6; i++) m.box("planks", 0xb8a48c, 0.18 + i * 0.29, 0.6, 0, 0.12, 0.95 + 0.12 * sin(i), 0.04); for (const y of [0.3, 0.85]) m.box("planks", 0xa08c78, 0.9, y, 0.04, 1.75, 0.1, 0.04); m.beam("planks", 0xa08c78, [0.1, 0.28, 0.05], [1.7, 0.88, 0.05], 0.09, 0.04); });
  on(g + 2.4, 38.9, -0.12, () => m.beam("timber", WOOD, [0, -0.3, 0], [0.12, 1.75, 0], 0.13).at(0.12, 1.5, 0.09, 0, () => m.box("planks", 0xb09070, 0, 0, 0, 1.9, 0.56, 0.05), 1, 0, 0.1));
  const FL = [0xe05a7a, 0xf0c040, 0xf4f0e8, 0x8a5ac0, 0xe8803a, 0xd03a3a, 0x7aa0e0], leafy = (n, r0, h0, greens, m = soft) => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = chance(0.5, 1) * r0, h = chance(0.5, 1) * h0, w = 0.32 * r0, p = (d, l, y) => V(sin(a) * l + cos(a) * d, y, cos(a) * l - sin(a) * d), q = [p(0, 0, 0), p(w, r * 0.55, h), p(0, r, h * 0.75), p(-w, r * 0.55, h)], g = one(greens); soft.poly("cloth", g, q).poly("cloth", g, q.slice().reverse()); } }, clump = (u, v, k = 1) => bed(u, v, chance(0, 6), () => { const c = one(FL), tall = chance(0.4, 0.95) * k, n = phone ? 6 : 9; leafy(n + 6, 0.36, 0.34, [0x4d7034, 0x5a7a3c, 0x6a8a44]); for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.05 + 0.2 * i / n, h = tall * chance(0.62, 1), x = sin(a) * r, z = cos(a) * r; soft.beam("cloth", 0x5a7a3c, [x * 0.3, 0, z * 0.3], [x, h, z], 0.012); const s = chance(0.05, 0.08), d = new T.Color(c).multiplyScalar(chance(0.8, 1.15)).getHex(); soft.at(x, h, z, a, () => { for (let j = 0; j < 5; j++) { const b = j * 1.257, w = 0.5, q = [V(0, 0, 0), V(sin(b - w) * s, s * 0.3, cos(b - w) * s), V(sin(b) * s * 1.35, s * 0.35, cos(b) * s * 1.35), V(sin(b + w) * s, s * 0.3, cos(b + w) * s)]; soft.poly("cloth", d, q); soft.poly("cloth", d, q.slice().reverse()); } soft.ball("cloth", 0xe8c040, 0, s * 0.2, 0, s * 0.5, s * 0.4, s * 0.5, 5); }, 1, 0.6); } });
  // Cabbages, beans on poles, and a rusty cauldron.
  BEDS.forEach(([u, v, w, d], j) => { on(u, v, 0, () => m.box("rock", 0x6a4e3a, 0, 0.03, 0, w, 0.18, d)); for (let i = 0; i < 10; i++) { const x = u - w / 2 + 0.3 + i * (w - 0.6) / 9; if (j < 2) for (const e of [-1, 1]) on(x, v + e * 0.38, i, () => { for (let k = 0; k < 6; k++) { const a = k * 1.05, c = j ? 0x7a5a86 : one([0x7a9a5a, 0x8aa868]); m.at(sin(a) * 0.09, 0.16, cos(a) * 0.09, a, () => m.ball("cloth", c, 0, 0, 0.06, 0.24, 0.17, 0.07, 6), 1, -0.5); } m.ball("cloth", j ? 0x8a6a94 : 0xa8c084, 0, 0.17, 0, 0.18, 0.17, 0.18, 7); }); else if (i % 2 === 0) on(x, v, 0, () => { for (const e of [-1, 1]) m.beam("timber", WOOD, [0, 0, e * 0.5], [0, 2, e * -0.06], 0.035); for (let k = 0; k < 9; k++) m.at(chance(-0.08, 0.08), 0.2 + k * 0.19, (k % 2 ? 1 : -1) * (0.42 - k * 0.045), chance(0, 6), () => leafy(4, 0.24, 0.1, [0x5a7a3c, 0x6a8a44], m)).ball("cloth", 0xd8482c, chance(-0.1, 0.1), 0.4 + k * 0.18, (k % 2 ? 1 : -1) * (0.45 - k * 0.045), 0.06); }); } });
  // Beds under the windows and along the path, all out at once and none of them weeded.
  for (let i = 0; i < (phone ? 60 : 110); i++) { const v = 7 + i * 30 / (phone ? 60 : 110), e = i % 2 ? 1 : -1; if (i % 4 < 3) clump(path(v) + e * chance(0.95, 1.7), v); if (i % 4 === floor(i / 8) % 4 || i % 7 === 3) stock.place("foxglove", X(path(v) + e * 1.75), Y(path(v) + e * 1.75, v) - 0.03, Z(v), i, chance(0.75, 1.15)); } for (let i = 0; i < 14; i++) if (abs(-4.6 + i * 0.72 - DOOR[0]) > 1.6) { clump(-4.6 + i * 0.72, 4.05 + chance(0, 0.4), 1.2); if (i % 3 !== 1) stock.place("foxglove", X(-4.4 + i * 0.72), Y(-4.4 + i * 0.72, 4) - 0.03, Z(4.02), i * 2, chance(0.9, 1.25)); }
  // Reeds round the pond.
  for (let i = 0; i < 70; i++) { const a = i * 2.4, r = POND.r * chance(0.72, 0.98), u = POND.u + sin(a) * r, v = POND.v + cos(a) * r / 1.25; if (a % 6.283 < 0.9) continue; bed(u, v, a, () => { const h = chance(0.8, 1.7); soft.beam("cloth", 0x6a8044, [0, -0.1, 0], [0.12, h, 0], 0.028); if (i % 3 === 0) soft.beam("cloth", 0x6a4428, [0.12, h, 0], [0.13, h + 0.2, 0], 0.05); }); }
  // Washing line posts, chopping block, a tyre swing that nobody admits to.
  for (const u of [-13, -5.4]) on(u, 9, 0, () => m.beam("timber", WOOD, [0, -0.3, 0], [0, 2.3, 0], 0.11).box("timber", WOOD, 0, 2.2, 0, 0.09, 0.09, 0.8));
  on(9, -3, 0.3, () => { m.tube("timber", 0xa08a74, 0, 0, 0, 0.36, 0.5, 12); m.beam("oak", 0xb08050, [0.1, 0.55, 0], [0.75, 1, 0.1], 0.045).box("gilt", 0x8a9094, 0.08, 0.56, 0, 0.3, 0.2, 0.05); for (let i = 0; i < 22; i++) m.at(1.6 + (i % 6) * 0.26, 0.14 + floor(i / 6) * 0.24, 0, 0, () => m.tube("timber", one([0xa08a74, 0x8a7460]), 0, 0, -0.35, 0.12, 0.7, 7), 1, PI / 2); });
  const place = (k, u, v, yaw = 0, s = 1, up = 0) => stock.place(k, X(u), Y(u, v) + up, Z(v), yaw, s);
  place("cauldron", DOOR[0] + 2.0, 5.2, 0.4, 0.95, -0.04); place("shed", ...SHED, 0.92); place("barrel-goods", -13.6, -5, 0.5); place("hay-bale", -13, -9.5, 0.7); place("crates", -4.7, 5.1, 0.2, 0.8); place("broom", 3.3, 4.4, 0.4, 1, 0.05); place("snowy-owl", 7.4, -1.6, 0.4, 0.8, 1.1);
  for (const [u, v, s, a] of [[24, -14, 1, 0], [33, -20, 1.1, 1], [22, -26, 0.9, 2.2], [36, -8, 1.05, 3], [31, -33, 1.15, 4.1], [43, -24, 1, 5], [-30, -18, 1, 1.4], [-37, -8, 1.1, 2.6], [20, 24, 0.85, 0.6]]) { place("appletree", u, v, a, s); block(X(u), Z(v), 0.6, 0.6, Y(u, v) - 1, 5); }
  for (const [k, u, v] of [["cow", 78, 6], ["cow", 84, 12], ["cow", 74, 17], ["sheep", -70, -34], ["sheep", -75, -29], ["sheep", -66, -40], ["sheep", -80, -38], ["sheep", -72, -46], ["hay-bale", 62, 62], ["hay-bale", 72, 70], ["hay-bale", 58, 76]]) place(k, u, v, u * 1.7, 1); place("barn", -108, 62, 1.1); place("farmhouse", -130, 40, 1.3);
}

// ---- The ground ---------------------------------------------------------------
function turf() {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#75613f"; g.fillRect(0, 0, 512, 512);
  const map = new T.CanvasTexture(c), img = new Image(); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 4; img.onload = () => { g.drawImage(img, 0, 0, img.width, img.height / 2, 0, 0, 512, 512); map.needsUpdate = true; }; img.src = artPath("ground/grass_ground");
  const line = [0]; let q = 0; while (q < 560) line.push((q += q < 48 ? 1.2 : max(1.2, (q - 40) * 0.13 + 1))); const L = [...line.slice(1).reverse().map((v) => -v), ...line], n = L.length, xyz = [], hue = [], uv = [], index = [];
  const FIELD = [[0.62, 1.12, 0.42], [2.0, 1.66, 0.78], [0.72, 1.2, 0.46], [1.5, 1.4, 0.8], [0.9, 0.68, 0.52], [0.6, 1.0, 0.4]];
  for (const v of L) for (const u of L) {
    const r = hypot(u, v); xyz.push(X(u), HOME.y + lie(u, v), Z(v)); uv.push(u / 4.6, v / 4.6);
    let a = [0.74, 1.16, 0.44]; const k = 0.86 + 0.13 * sin(u * 0.31 + 1.7 * sin(v * 0.23)) + 0.08 * sin(u * 0.9 - v * 1.1);
    if (r > 66) { const w = sin(u * 0.013) * 9; a = FIELD[abs(floor((u + w) / 74) * 3 + floor((v + sin(v * 0.02) * 8) / 58) * 5) % 6]; }
    const worn = max(v > 4 && v < 38 ? 1 - abs(u - path(v)) / 1.7 : 0, 1.15 - abs(v - lane(u)) / 2.6, 1.3 - hypot(u - 8, v + 3) / 3.4, 1.2 - hypot(u - DOOR[0], v - 5.5) / 3, 1.1 - hypot(u + 14, v + 7) / 6), q2 = min(1, max(0, worn * 1.6)); a = a.map((c, i) => c + ([1.45, 1.05, 0.82][i] - c) * q2);
    if (hypot(u - POND.u, (v - POND.v) * 1.25) < POND.r + 0.8) a = [0.75, 0.62, 0.5]; hue.push(...a.map((c) => c * k));
  }
  for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) { const e = j * n + i; index.push(e - n - 1, e - 1, e - n, e - n, e - 1, e); }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(hue, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.setIndex(index); geo.computeVertexNormals();
  const o = new T.Mesh(geo, new T.MeshLambertMaterial({ map, vertexColors: true })); o.receiveShadow = true; o.name = "Burrow ground"; return o;
}
// Long grass where nobody mows, which is everywhere but the path.
function grass(root) {
  const green = [0x6f7f34, 0x7d8a40, 0x5d7030, 0x8a9448], geo = sketch((tri) => { for (let i = 0; i < 9; i++) blade(tri, i * 2.4, 0.02 + 0.42 * Math.sqrt(rand()), range(0.05, 0.22), range(0.2, 0.5), range(0.02, 0.034), pick(green), range(0.15, 0.45)); });
  const wild = sketch((tri) => { for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.05 + 0.5 * Math.sqrt(rand()), h = range(0.3, 0.62), c = pick([0xf4ece0, 0xf4ece0, 0xe8b830, 0xd83a2a, 0x7a86d8, 0xc86ab0]), x = Math.cos(a) * (r + 0.05), z = Math.sin(a) * (r + 0.05), s = range(0.035, 0.055); blade(tri, a, r, 0.05, h, 0.009, 0x6f7f34, 0); for (let k = 0; k < 5; k++) { const b = k * 1.257, p = (q, l, u) => [x + Math.cos(q) * l, h + u, z + Math.sin(q) * l]; tri([[x, h - 0.004, z], p(b - 0.5, s, 0.012), p(b + 0.5, s, 0.012)], c); } blade(tri, a + 1, r * 0.6, 0.12, h * 0.7, 0.02, 0x5d7030, 0.3); } });
  const N = phone ? 7600 : 17000, mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), at = new T.Object3D(), tint = new T.Color(), sorted = [];
  mat.onBeforeCompile = (s) => { s.uniforms.clock = clock; s.vertexShader = "uniform float clock;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n{vec4 w_=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);transformed.xz+=vec2(.07,.04)*transformed.y*(sin(clock*1.6+w_.x*.35+w_.z*.2)+.4*sin(clock*3.7+w_.x*1.3));}").replace("#include <beginnormal_vertex>", "vec3 objectNormal=vec3(0.,1.,0.);"); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;"); };
  for (let i = 0; i < N * 3 && sorted.length < N; i++) { const a = rand() * 6.283, r = 4 + 50 * rand() ** 0.72, u = sin(a) * r, v = cos(a) * r; if ((v > 4 && v < 39 && abs(u - path(v)) < 1) || (abs(u) < 6.6 && abs(v) < 5) || abs(v - lane(u)) < 1.9 || hypot(u - POND.u, (v - POND.v) * 1.25) < POND.r || hypot(u - 8, v + 3) < 2.4 || BEDS.some(([x, y, w, d]) => abs(u - x) < w / 2 && abs(v - y) < d / 2)) continue; sorted.push([u, v]); }
  // In sixteen pieces, so that what is behind is not drawn.
  const cells = Array.from({ length: 16 }, () => []); for (const p of sorted) cells[floor((atan2(p[0], p[1]) + PI) / 6.2832 * 8) % 8 + (hypot(...p) > 30 ? 8 : 0)].push(p);
  for (const c of cells) for (const [g, list] of [[geo, c.filter((_, i) => i % 5)], [wild, c.filter((_, i) => i % 5 === 0)]]) if (list.length) { const o = new T.InstancedMesh(g, mat, list.length); o.name = "Grass"; list.forEach(([u, v], i) => { const near = v > -6 && v < 36 && abs(u) < 26, k = range(0.7, 1.25) * (near ? 0.66 : 1.05); at.position.set(X(u), Y(u, v) - 0.02, Z(v)); at.rotation.y = rand() * 6; at.scale.set(k, k * range(0.8, 1.35), k); at.updateMatrix(); o.setMatrixAt(i, at.matrix); o.setColorAt(i, tint.setRGB(range(0.85, 1.15), range(0.9, 1.15), range(0.75, 1))); }); o.receiveShadow = true; o.computeBoundingSphere(); root.add(o); }
}
function countryside() {
  const OAK = [0x8f9a45, 0xa3963c, 0x77883c, 0x6d8040], tree = (u, v, h) => { const y = Y(u, v); plane(oakCrown, pick(OAK), X(u), y + h * 0.5 - 0.3, Z(v), h * 0.84, h, rand() * PI); plane(oakCrown, pick(OAK), X(u), y + h * 0.5 - 0.3, Z(v), h * 0.84, h, rand() * PI); };
  // Hedges between the fields, with a tree in them now and then.
  const hedge = (u, v, du, dv, n) => { for (let i = 0; i < n; i++) { const a = u + du * i, b = v + dv * i; if (hypot(a, b) < 60 || abs(b - lane(a)) < 4 || rand() < 0.04) continue; for (let k = 0; k < 2; k++) plane(oakCrown, pick([0x5f7a34, 0x6d8040, 0x77883c]), X(a) + range(-0.5, 0.5), Y(a, b) + 0.9, Z(b) + range(-0.5, 0.5), 4.4, 3, k * 1.5 + rand()); if (rand() < 0.13) tree(a, b, range(8, 14)); } };
  for (let k = -4; k <= 4; k++) { hedge(-300, k * 58 - 4, 3.1, 0, 195); hedge(k * 74 - 6, -270, 0, 3.1, 175); }
  for (let i = 0; i < 90; i++) { const a = rand() * 6.283, r = range(240, 420); tree(sin(a) * r, cos(a) * r, range(9, 16)); } for (const [u, v, h] of [[-42, 30, 11], [-48, 8, 13], [48, 34, 12], [44, 8, 10], [-14, -34, 13], [3, -44, 14], [-46, -32, 12], [14, 62, 12], [-22, 58, 13], [54, -44, 13]]) { tree(u, v, h); block(X(u), Z(v), 0.7, 0.7, Y(u, v) - 1, 5); }
  for (let i = 0; i < 90; i++) { const u = range(-60, 60), v = lane(u) + (i % 2 ? 1 : -1) * range(2.6, 4.4); if (abs(u - path(38)) < 3) continue; plane(meadowGrass, pick([0x8a9448, 0x96994b]), X(u), Y(u, v) + 0.4, Z(v), 1.7, 0.9, rand() * PI); }
}

// ---- A Ford Anglia, turquoise, which is only a car ------------------------------
function anglia(mats) {
  const m = new Mason(SCALE), C = 0x5fb8c4, W = 0xe8ece4, K = 0x16181a, CH = 0xc4c8cc;
  m.box("paint", C, 0, 0.58, 0, 1.44, 0.42, 3.8).box("paint", C, 0, 0.84, 1.18, 1.34, 0.2, 1.36).box("paint", C, 0, 0.82, -1.42, 1.34, 0.2, 0.9); for (const e of [-1, 1]) { m.box("paint", W, e * 0.725, 0.68, -0.1, 0.02, 0.1, 3.5); for (const z of [1.25, -1.2]) { m.at(e * 0.66, 0.31, z, 0, () => m.at(0, 0, 0, 0, () => m.tube("paint", K, 0, -0.09, 0, 0.31, 0.18, 16).tube("gilt", CH, 0, -0.1, 0, 0.17, 0.2, 12), 1, 0, PI / 2)); m.box("paint", K, e * 0.7, 0.44, z, 0.06, 0.3, 0.74); } m.ball("lamp", 0xfff0c0, e * 0.52, 0.76, 1.9, 0.24, 0.24, 0.12, 12).box("paint", 0xb02a20, e * 0.6, 0.72, -1.91, 0.1, 0.22, 0.04); }
  // The cabin, with the back window that slopes the wrong way.
  const S = (e, y, z, w) => V(e * w, y, z), lo = 0.93, hi = 1.4, f0 = 0.62, f1 = 0.28, b0 = -0.98, b1 = -1.16; const glass = 0x24343c; m.quad("paint", glass, S(-1, lo, f0, 0.62), S(1, lo, f0, 0.62), S(1, hi, f1, 0.54), S(-1, hi, f1, 0.54)).quad("paint", glass, S(1, lo, b0, 0.62), S(-1, lo, b0, 0.62), S(-1, hi, b1, 0.54), S(1, hi, b1, 0.54)); for (const e of [-1, 1]) { const q = [S(e, lo, f0, 0.62), S(e, lo, b0, 0.62), S(e, hi, b1, 0.54), S(e, hi, f1, 0.54)]; m.poly("paint", glass, e > 0 ? q : q.reverse()); for (const [z0, z1] of [[f0, f1], [-0.25, -0.3], [b0, b1]]) m.beam("paint", C, [e * 0.63, lo, z0], [e * 0.55, hi, z1], 0.05); m.beam("gilt", CH, [e * 0.735, 0.92, 0.7], [e * 0.735, 0.92, -1.6], 0.025); } m.box("paint", W, 0, 1.43, -0.45, 1.14, 0.07, 1.62);
  m.box("gilt", CH, 0, 0.42, 1.95, 1.5, 0.11, 0.08).box("gilt", CH, 0, 0.42, -1.95, 1.5, 0.11, 0.08).box("gilt", 0x8a9094, 0, 0.6, 1.91, 0.76, 0.16, 0.03).box("paint", 0xf4f0e0, 0, 0.36, 2.0, 0.5, 0.12, 0.02); return m.build(mats);
}
// A gnome: mostly potato.
function gnome(mats) { const m = new Mason(SCALE), S = 0xb08a68; m.ball("cloth", S, 0, 0.27, 0, 0.21, 0.22, 0.2, 9).ball("cloth", 0x8a6a4e, 0, 0.11, 0, 0.17, 0.2, 0.15, 7).ball("cloth", S, 0, 0.25, 0.11, 0.06, 0.07, 0.07, 6); for (const e of [-1, 1]) m.ball("plain", 0x14100c, e * 0.045, 0.3, 0.09, 0.03).ball("cloth", 0x7a5c44, e * 0.05, 0.02, 0.03, 0.08, 0.05, 0.13, 6).beam("cloth", S, [e * 0.08, 0.16, 0], [e * 0.15, 0.08, 0.04], 0.035); return m.build(mats); }
// A hen that puts one foot before the other and stoops for what she finds.
const PLUMAGE = [0xffffff, 0xb87848, 0xfff4e4, 0x8a6a5a, 0xd89a68];
function hen(i) {
  const g = new T.Group(), own = { peck: { value: 0 }, gait: { value: 0 } };
  fetchModel("hen").then(({ scene }) => scene.traverse((o) => {
    if (!/^L[01]$/.test(o.name)) return;
    const m = new T.MeshLambertMaterial({ map: o.material.map, color: PLUMAGE[i % 5] });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, own); s.vertexShader = "uniform float peck,gait;vec2 turn_(vec2 v,vec2 c,float a){v-=c;return c+vec2(v.x*cos(a)+v.y*sin(a),v.y*cos(a)-v.x*sin(a));}\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      {float leg_=1.-smoothstep(.08,.12,position.y),bow_=smoothstep(-.02,.08,dot(position.zy-vec2(.108,.278),vec2(.5,.86)));
      vec2 q_=turn_(position.zy,vec2(.108,.278),peck*1.6*bow_);q_=turn_(q_,vec2(0.,.1),peck*.5*(1.-leg_)+gait*.6*sign(position.x)*leg_);transformed.zy=q_;}`); };
    m.customProgramCacheKey = () => "hen"; const b = new T.Mesh(o.geometry, m); b.name = o.name; b.castShadow = b.receiveShadow = true; g.add(b);
  })).catch((e) => console.warn("No hens", e));
  return { g, own };
}
// A jumper with a letter on it.
function jumper(letter, field, ink) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.fillStyle = field; g.beginPath(); [[34, 10], [50, 18], [78, 18], [94, 10], [126, 66], [104, 80], [94, 54], [94, 122], [34, 122], [34, 54], [24, 80], [2, 66]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); g.globalCompositeOperation = "source-atop"; for (let i = 0; i < 128; i += 5) { g.fillStyle = `rgba(0,0,0,${i % 2 ? 0.1 : 0.05})`; g.fillRect(0, i, 128, 2); g.fillRect(i, 0, 1, 128); } g.fillStyle = ink; g.font = "bold 58px Georgia"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(letter, 64, 76);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const o = new T.Mesh(new T.PlaneGeometry(0.92, 0.92, 1, 4), new T.MeshLambertMaterial({ map, alphaTest: 0.5, side: T.DoubleSide })); o.geometry.translate(0, -0.42, 0); o.castShadow = true; return o;
}

export function theBurrow() {
  const root = new T.Group(), calls = []; root.name = "The Burrow"; scene.add(root); root.visible = false;
  let up = false, moving = [], stock, say = null;
  // The house is solid, and the hills are as far as anybody goes on foot.
  for (const [u, v, w, d, h, yaw = 0] of [[0, 0, 9.8, 7.4, 16], [-6.1, 0.5, 3.4, 4.6, 12, 0.05], [5.55, -2, 1.1, 3.8, 6], [-0.2, -4.3, 2.4, 2.4, 14], [...SHED.slice(0, 2), 9.6, 4.9, 6, SHED[2]], [9.4, -3, 3, 0.9, 1.6], [DOOR[0] - 1.15, 4.8, 0.3, 0.3, 3], [DOOR[0] + 1.15, 4.8, 0.3, 0.3, 3], [DOOR[0] + 2, 5.2, 0.9, 0.9, 1], [-13, 9, 0.2, 0.2, 2.6], [-5.4, 9, 0.2, 0.2, 2.6]]) block(X(u), Z(v), w, d, Y(u, v) - 1, h + 1, yaw);
  for (const [a, b] of [[[-30, 37], [path(38) - 1.1, 38]], [[path(38) + 1.1, 38], [27, 36]], [[27, 36], [30, 6]]]) { const l = hypot(b[0] - a[0], b[1] - a[1]), u = (a[0] + b[0]) / 2, v = (a[1] + b[1]) / 2; block(X(u), Z(v), l, 0.5, HOME.y - 2, 3.1, atan2(-(b[1] - a[1]), b[0] - a[0])); }
  barriers.push((x, y, z, r) => atBurrow(z) && (hypot(x - HOME.x, z - HOME.z) > REACH + (y > HOME.y + 40 ? 60 : 0) || (y < HOME.y + 1.6 && hypot(x - X(POND.u), (z - Z(POND.v)) * 1.25) < POND.r - 1.2 + r)));

  stakes();
  function raise() {
    up = true; const mats = materials();
    seeded(4711, () => {
      root.add(turf()); stock = stage(root); crowns(root); countryside(); const cards = new T.Group(); flush(true, cards); root.add(cards);
      const m = new Mason(SCALE), soft = new Mason(SCALE); m.at(HOME.x, HOME.y, HOME.z, 0, () => soft.at(HOME.x, HOME.y, HOME.z, 0, () => { house(m); oak(m); garden(m, stock, soft); strings(m); })); const g = m.build(mats), beds = soft.build(mats); beds.traverse((o) => { o.name = "Grass"; o.castShadow = !phone; o.receiveShadow = true; }); root.add(beds); g.traverse((o) => { o.castShadow = o.receiveShadow = !/lamp|pane/.test(o.name); }); root.add(g); grass(root);
    });
    const water = new T.Mesh(new T.CircleGeometry(POND.r, 32).rotateX(-PI / 2).scale(1, 1, 0.8), new T.MeshPhongMaterial({ color: 0x3f5648, specular: 0x9ab0b8, shininess: 80, transparent: true, opacity: 0.86 })); water.position.set(X(POND.u), HOME.y + WATER, Z(POND.v)); root.add(water);
    // What the board says.
    { const c = document.createElement("canvas"); c.width = 256; c.height = 76; const q = c.getContext("2d"); q.fillStyle = "#3a2412"; q.font = "bold 44px Georgia"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText("The Burrow", 128, 40); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const g = path(38), o = new T.Mesh(new T.PlaneGeometry(1.75, 0.5), new T.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(X(g + 2.4), Y(g + 2.4, 38.9) + 1.5, Z(38.9)); o.rotation.set(0, -0.12, 0.1, "YXZ"); o.translateX(0.12); o.translateZ(0.13); root.add(o); }
    // ---- What moves
    const smoke = puffs(root, 70, false, wisp(), "a"), POTS = [[3.2, 11.2, -2.3], [-3.9, 12.8, -2.2], [2.1, 16.8, -1.4], [-6.7, 5.4, 1.7]], from = V(0, 0, 0), go = V(0, 0, 0); let puff = 0;
    moving.push((dt, p, t) => { if ((puff -= dt) < 0) { puff = 0.28; const q = POTS[floor(random() * 4)]; smoke.emit(from.set(X(q[0]), HOME.y + q[1], Z(q[2])), go.set(0.5 + random() * 0.3, 0.9 + random() * 0.4, 0.2), 5.5, 0.7, 3.6); } const k = 0.28 + 0.45 * day.value; smoke.update(dt, (f, tone, i) => { tone[i] = 0.74 * k; tone[i + 1] = 0.74 * k; tone[i + 2] = 0.77 * k; tone[i + 3] = 0.42 * min(1, f * 6) * (1 - f); }); });
    const loose = (o) => { o.name = "Held"; root.add(o); return o; }, wash = [["R", "#7a2030", "#e0b040"], ["G", "#2a4a8a", "#e0b040"], ["F", "#2a4a8a", "#e0b040"], ["P", "#2a5a3a", "#e8dcc0"], ["H", "#3a7a4a", "#e0c050"]].map(([a, b, c], i) => { const o = jumper(a, b, c); o.position.set(X(-12 + i * 1.42), Y(-9, 9) + 2.12 - 0.12 * sin((i + 0.6) / 5 * PI), Z(9)); return loose(o); }), line = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 7.6, 4).rotateZ(PI / 2), plain); line.material = new T.MeshLambertMaterial({ color: 0xd8d0c0 }); line.position.set(X(-9.2), Y(-9, 9) + 2.12, Z(9)); root.add(line);
    moving.push((dt, p, t) => wash.forEach((o, i) => { o.rotation.x = -0.18 + 0.22 * sin(t * 1.9 + i * 1.1) + 0.1 * sin(t * 4.3 + i * 2); o.rotation.y = 0.08 * sin(t * 1.3 + i); }));
    moving.push(gardening(root, calls, (line) => { say ??= line; }));
    // The hens go where they like, and never where you are.
    const hens = Array.from({ length: phone ? 6 : 9 }, (_, i) => { const { g: o, own } = hen(i), a = i * 2.4; loose(o); return { o, own, size: 0.92 + 0.05 * (i % 4), u: 5 + sin(a) * 3, v: 11 + cos(a) * 4, a, goal: null, t: i, peck: 0 }; });
    moving.push((dt, p, t) => hens.forEach((h, i) => {
      const du = X(h.u) - p.x, dv = Z(h.v) - p.z, d = hypot(du, dv), scared = d < 2.2 && !p.fly; h.t -= dt; if (scared && !h.fled) { h.fled = true; if (random() < 0.5) calls.push({ kind: "cluck", x: X(h.u), y: Y(h.u, h.v) + 0.4, z: Z(h.v) }); } if (d > 4) h.fled = false;
      if (scared) h.goal = [h.u + du / d * 3, h.v + dv / d * 3]; else if (h.t < 0) { h.t = 2 + random() * 6; h.goal = random() < 0.6 ? [5 + (random() - 0.5) * 13, 12 + (random() - 0.5) * 13] : null; }
      let walk = 0; if (h.goal) { const x = h.goal[0] - h.u, z = h.goal[1] - h.v, l = hypot(x, z); if (l < 0.15) h.goal = null; else { const want = atan2(x, z) - h.a; h.a += atan2(sin(want), cos(want)) * (1 - exp(-dt * 7)); walk = scared ? 2.6 : 0.6; const u = h.u + sin(h.a) * walk * dt, v = h.v + cos(h.a) * walk * dt; if (v < 6 && abs(u) < 7) h.goal = null; else { h.u = u; h.v = v; } } }
      h.o.position.set(X(h.u), Y(h.u, h.v) + (walk ? abs(sin(t * 14 + i)) * 0.02 : 0), Z(h.v)); h.o.rotation.y = h.a; h.o.scale.setScalar(h.size); h.own.gait.value = walk ? sin(t * (walk > 1 ? 24 : 11) + i) : 0; const stoop = walk ? 0 : max(0, min(1, sin(t * 1.1 + i * 2) * 2.4)) * (0.86 + 0.14 * sin(t * 9 + i)); h.own.peck.value += (stoop - h.own.peck.value) * (1 - exp(-dt * 9)); for (const b of h.o.children) b.visible = b.name === (d < 6 ? "L0" : "L1");
    }));
    // The car. It rises a hand off the grass when it thinks itself unobserved.
    const car = anglia(mats); car.position.set(X(-12), Y(-12, 1.5) + 0.02, Z(1.5)); car.rotation.y = 0.7; car.traverse((o) => { o.castShadow = true; }); root.add(car); block(X(-12), Z(1.5), 1.6, 4, HOME.y - 1, 2.6, 0.7); let lift = 0;
    moving.push((dt, p, t) => { const d = hypot(p.x - car.position.x, p.z - car.position.z), want = d > 9 && d < 60 ? 0.35 + 0.1 * sin(t * 1.4) : 0; lift += (want - lift) * (1 - exp(-dt * (want ? 0.7 : 4))); car.position.y = Y(-12, 1.5) + 0.02 + lift; car.rotation.z = lift * 0.12 * sin(t * 0.9); if (d < 3 && !car.told) { car.told = true; say = "A Ford Anglia  ·  It was not on the ground a moment ago"; calls.push({ kind: "clang", x: car.position.x, y: car.position.y, z: car.position.z }); } });
    // Gnomes: up out of their holes to look, and back; and over the hedge, by way of the twins.
    const HOLES = [[8.5, 13], [9.6, 16.5], [7, 19], [-6, 14.5], [-8, 19], [10.6, 1.2], [-3, 22]].map(([u, v], i) => { const o = loose(gnome(mats)); const mound = new T.Mesh(new T.ConeGeometry(0.34, 0.2, 9), new T.MeshLambertMaterial({ color: 0x5a4230 })); mound.position.set(X(u), Y(u, v) + 0.03, Z(v)); mound.receiveShadow = true; root.add(mound); return { o, u, v, t: i * 1.3, k: 0 }; });
    moving.push((dt, p, t) => HOLES.forEach((h, i) => { const dx = p.x - X(h.u), dz = p.z - Z(h.v), d = hypot(dx, dz), want = d > 2.6 && sin(t * 0.55 + i * 1.9) > -0.1 ? 1 : 0; h.k += (want - h.k) * (1 - exp(-dt * (want ? 3 : 12))); h.o.position.set(X(h.u), Y(h.u, h.v) - 0.36 + 0.42 * h.k, Z(h.v)); h.o.rotation.y = d < 14 ? atan2(dx, dz) : sin(t * 0.8 + i) * 2; h.o.visible = h.k > 0.05; if (d < 3 && !h.told && h.k > 0.3) { h.told = true; calls.push({ kind: "gnome", x: X(h.u), y: HOME.y + 0.4, z: Z(h.v) }); } }));
    const thrown = loose(gnome(mats)); thrown.visible = false; const lads = [["fred", 17.5, 17.5, 1.9], ["george", 20, 14.4, 1.4]].map(([id, u, v, a], i) => { const l = { u, v, a, t: 3 + i * 5, at: -9, face: a, id }; member(id).then((g) => { l.who = g; g.actor.position.set(X(u), Y(u, v), Z(v)); root.add(g.actor); }).catch(() => {}); return l; });
    moving.push((dt, p, t) => {
      for (const l of lads) if (l.who) {
        const d = hypot(p.x - X(l.u), p.z - Z(l.v)), near = d < 3.4 && !p.fly; if (near && t > (l.next ?? 0)) { l.next = t + 16; const s = speak(l.id, linesOf(l.id, "home") ? "home" : "hello", { x: X(l.u), y: Y(l.u, l.v) + 1.5, z: Z(l.v) }); l.talk = t + (s?.long ?? 3); say = s ? `${l.who.title}  ·  “${s.text}”` : say; }
        const talking = t < (l.talk ?? 0); if (!near && !talking && t > l.t) { l.t = t + 9 + random() * 5; l.at = t; }
        const w = t - l.at, want = (near ? atan2(p.x - X(l.u), p.z - Z(l.v)) : l.a) - l.face; l.face += atan2(sin(want), cos(want)) * (1 - exp(-dt * 4)); l.who.actor.rotation.y = l.face; l.who.pose(dt, false, false, t + l.u, 1, talking ? "Talk" : "Idle");
        // Round and round, and let go.
        if (w < 2.4) { const a = w * 7.5, hold = w < 1.7, y = 1.5 + 0.35 * sin(a), z = 0.35 + 0.25 * cos(a); l.who.reach(-1, -0.25, hold ? y : 1.7, hold ? z : 0.55, min(1, w * 4, (2.4 - w) * 4)); thrown.visible = true; if (hold) { l.who.palm(thrown.position); thrown.position.y -= 0.12; thrown.rotation.set(a, 0, 0); } else if (!l.gone) { l.gone = true; l.fly = { t, x: thrown.position.x, y: thrown.position.y, z: thrown.position.z }; calls.push({ kind: "gnome", x: thrown.position.x, y: thrown.position.y, z: thrown.position.z }); } } else l.gone = false;
        if (l.fly) { const f = (t - l.fly.t) / 1.9; if (f > 1) { l.fly = null; thrown.visible = false; } else { thrown.visible = true; thrown.position.set(l.fly.x + sin(l.a) * 24 * f, l.fly.y + 15 * f - 16.5 * f * f, l.fly.z + cos(l.a) * 24 * f); thrown.rotation.set(t * 9, t * 5, 0); } }
      }
    });
    // The rest of the ground, as far as cards and crowns go, throws no shadow on a phone.
    if (phone) root.traverse((o) => { if (o.parent?.parent === root && o.geometry?.attributes.position.count > 60000) o.castShadow = false; });
  }
  return {
    root, calls, get ready() { return up; },
    update(dt, p, toast) {
      const here = atBurrow(p.z); root.visible = here; if (!here) return; if (!up) raise();
      lampPower.value = burning(); lamplight(); stock.update(); const t = clock.value; for (const f of moving) f(min(dt, 0.1), p, t); if (say) { toast(say); say = null; }
    },
  };
}
