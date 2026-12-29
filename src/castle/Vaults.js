// Gringotts within: the marble hall with goblins at its counters, and what lies hundreds of feet
// under London: a cavern, a rail that drops through it, a cart, a dragon, and one open vault.
import * as T from "three";
import { light as phone } from "../light";
import { clock } from "../kit";
import { FIRE, PALE, Room, WARM } from "./Room";
import { deck, drum, flat, gate, shell, wall } from "./Frame";
import { chandelier, rug, solidAt } from "./Props";
import { goods } from "./Shops";
import { warp } from "./Doorway";
import { member, post } from "./Staff";
import { speak } from "../voices";
import { acting, flock, play } from "../world/Flock";
import { puffs, turnHead, wisp } from "../world/Dragon";
import { X as east, Z as street, TOP, alleyGround } from "../world/AlleyLand";

const { sin, cos, PI, abs, min, max, hypot, atan2, floor, random, exp } = Math, V = (x, y, z) => new T.Vector3(x, y, z), IRON = 0x2a2626, BRASS = 0xb98a34, GOLD = 0xe0a830;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
let seed = 23; const chance = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const calls = [];

// ---- The hall ------------------------------------------------------------
const H = { x: -400, y: 30, z: -146, W: 8.6, D: 13.4, top: 11.5 };
function hall() {
  const { x: X, y: Y, z: Z, W, D, top } = H, x0 = X - W, x1 = X + W, z0 = Z - D, z1 = Z + D;
  const r = new Room("Gringotts", { place: "Gringotts Bank", lo: [x0, Y, z0], hi: [x1, Y + top, z1], sees: [], open: () => false, gloom: [0.27, 0.235, 0.19] }), { m } = r;
  Object.assign(r, { free: true, shop: "bank", sit: [] });
  const pane = (at) => ({ at, y: Y + 5.4, w: 1.5, h: 3.6, deep: 0.5, arch: true }), side = [-9.6, -4.8, 0, 4.8, 9.6];
  m.chamber("marble", 0xf6f2ea, x0, x1, z0, z1, Y, Y + top, { s: [{ at: X, y: Y, w: 2.2, h: 3.6, deep: 0.5, arch: false }], n: [{ at: X, y: Y, w: 2, h: 3, deep: 0.5, arch: true }], e: side.map((a) => pane(Z + a)), w: side.map((a) => pane(Z + a)) });
  m.slab("plain", 0x1c1a1a, x0 - 0.5, x1 + 0.5, Y - 0.24, Y - 0.02, z0 - 0.6, z1 + 0.6, "dlrbf");
  // Black and white, and a long carpet down the middle.
  const n = 14, k = 22, a = (W * 2) / n, b = (D * 2) / k; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) m.quad("marble", (i + j) % 2 ? 0xf4efe6 : 0x4a4648, V(x0 + i * a, Y, z0 + (j + 1) * b), V(x0 + (i + 1) * a, Y, z0 + (j + 1) * b), V(x0 + (i + 1) * a, Y, z0 + j * b), V(x0 + i * a, Y, z0 + j * b));
  for (const z of [z0 - 0.3, z1 + 0.3]) m.slab("marble", 0xd8d0c4, X - 1.2, X + 1.2, Y - 0.1, Y, z - 0.4, z + 0.4, "dlrbf");
  m.slab("marble", 0xf4ece0, x0, x1, Y + top, Y + top + 0.2, z0, z1, "ulrbf"); for (let i = 0; i <= 5; i++) m.box("marble", 0xe4dccc, X, Y + top - 0.2, z0 + 0.2 + i * (D * 2 - 0.4) / 5, W * 2, 0.4, 0.5); for (const e of [-1, 0, 1]) m.box("marble", 0xe4dccc, X + e * 4.6, Y + top - 0.16, Z, 0.4, 0.32, D * 2);
  m.at(X, Y, Z, 0, () => rug(m, 2.4, D * 2 - 3, 0x6a1c1c, BRASS));
  for (const e of [-1, 1]) for (const z of side) m.quad("glass", 0xffffff, ...(() => { const x = X + e * (W + 0.42), s = e; return [V(x, Y + 5.4, Z + z + s * 0.75), V(x, Y + 5.4, Z + z - s * 0.75), V(x, Y + 9, Z + z - s * 0.75), V(x, Y + 9, Z + z + s * 0.75)]; })(), [[0.2, 0.1], [0.32, 0.1], [0.32, 0.4], [0.2, 0.4]]);
  for (const e of [-1, 1]) for (const z of side) r.sun(X + e * (W - 1.6), Y + 6.6, Z + z, 13);
  // Two rows of columns, with the counters behind them.
  for (const e of [-1, 1]) for (const z of [-7.2, -2.4, 2.4, 7.2]) { m.round ? m.lathe("marble", 0xfaf6ee, X + e * 3.9, Y, Z + z, [[0.62, 0], [0.62, 0.25], [0.52, 0.35], [0.46, 0.6], [0.42, top - 1.6], [0.5, top - 1.4], [0.68, top - 0.8], [0.68, top - 0.3]], 20) : 0; drum(X + e * 3.9, Z + z, 0.55, Y, Y + top); }
  for (const e of [-1, 1]) {
    m.at(X + e * 5.6, Y, Z, 0, () => {
      m.box("oak", 0xa87c58, 0, 0.72, 0, 0.9, 1.44, 23, "db").box("oak", 0xd8ac84, 0, 1.48, 0, 1.12, 0.1, 23.3).box("gilt", BRASS, -e * 0.57, 1.4, 0, 0.03, 0.05, 23.2);
      for (let i = 0; i < 24; i++) m.box("oak", 0xc49870, -e * 0.455, 0.76, -11.02 + i * 0.958, 0.03, 1.06, 0.72).box("oak", 0x9a7250, -e * 0.475, 0.76, -11.02 + i * 0.958, 0.02, 0.86, 0.52);
    }); solidAt(X + e * 5.6, Y, Z, 1, 1.6, 23.2);
    // What they are at: scales, ledgers, heaps of coin, stones as big as glowing coals.
    for (let i = 0; i < 6; i++) { const z = Z - 9.6 + i * 3.84; m.at(X + e * 5.55, Y + 1.53, z, -e * PI / 2, () => {
      m.at(-0.75, 0, 0, 0, () => m.stand("scales")).at(0.62, 0, 0.1, 0.2, () => m.box("cloth", 0x5a2a20, 0, 0.03, 0, 0.5, 0.05, 0.36).box("cloth", 0xeadfc0, 0, 0.06, 0, 0.47, 0.03, 0.33));
      for (let j = 0; j < 9; j++) m.tube("gilt", [GOLD, 0xc8ccd0, 0xb8683c][j % 3], -0.25 + (j % 5) * 0.09, 0, 0.12 + 0.1 * (j > 4), 0.035, chance(0.04, 0.2), 10);
      m.stand && m.at(1.05, 0, -0.05, 0, () => m.stand("ink")); if (i % 2) for (let j = 0; j < 7; j++) m.ball("gilt", 0xc01828, 0.1 + 0.07 * sin(j * 2.4), 0.04, -0.14 + 0.07 * cos(j * 2.4), 0.06, 0.05, 0.06, 6);
      m.lathe("gilt", BRASS, 0.25, 0, -0.2, [[0.08, 0], [0.02, 0.03], [0.015, 0.36]], 10).lathe("gilt", 0x2c6a3c, 0.25, 0.34, -0.2, [[0.15, 0], [0.05, 0.13], [0, 0.14]], 12); });
      r.lamp(X + e * 5.6, Y + 2, z, 2.6, WARM); m.at(X + e * 6.9, Y, z, 0, () => m.at(0, 0, 0, 0, () => { m.box("oak", 0x9a7250, 0, 0.5, 0, 0.62, 1, 0.62).box("cloth", 0x5a1a1a, 0, 1.02, 0, 0.58, 0.06, 0.58); })); }
    for (let i = 0; i < (phone ? 2 : 4); i++) post(r, "teller", { x: X + e * 6.85, y: Y + 1.05, z: Z - 9.6 + 3.84 * (phone ? 1 + i * 2 + (e > 0) : i + (i > 1) + (e > 0 ? 0 : 0)), yaw: -e * PI / 2, reach: 2.6 });
  }
  for (const z of [-6, 0, 6]) chandelier(r, X, Y + 6.6, Z + z, 1.15, top - 6.6, 14);
  // Bronze doors to the street, and a plain iron one that is much more interesting.
  for (const e of [-1, 1]) m.box("gilt", 0x9a6a34, X + e * 0.56, Y + 1.8, z1 + 0.42, 1.1, 3.6, 0.1).box("gilt", 0xb8823c, X + e * 0.56, Y + 2.6, z1 + 0.36, 0.76, 1.4, 0.05).box("gilt", 0xb8823c, X + e * 0.56, Y + 1, z1 + 0.36, 0.76, 1.2, 0.05);
  m.at(X, Y, z0 - 0.4, 0, () => { m.box("plain", 0x33302e, 0, 1.6, 0, 2, 3.2, 0.1); for (const y of [0.3, 1.2, 2.1]) m.box("plain", 0x1f1c1b, 0, y, 0.07, 1.96, 0.14, 0.05); for (let i = 0; i < 18; i++) m.ball("gilt", 0x6a5a48, -0.85 + (i % 6) * 0.34, [0.3, 1.2, 2.1][floor(i / 6)], 0.1, 0.07); });
  m.at(X, Y + 4.1, z0 + 0.04, 0, () => { m.box("gilt", 0x8a6428, 0, 0, 0, 3.4, 0.86, 0.06).box("cloth", 0x24201c, 0, 0, 0.03, 3.2, 0.7, 0.03); });
  r.after = [() => { const c = document.createElement("canvas"); c.width = 512; c.height = 112; const g = c.getContext("2d"); g.fillStyle = "#24201c"; g.fillRect(0, 0, 512, 112); g.fillStyle = "#e0b45c"; g.font = "46px Georgia"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("To the Vaults", 256, 58); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const o = new T.Mesh(new T.PlaneGeometry(3.2, 0.7), new T.MeshBasicMaterial({ map, color: 0xb0a090 })); o.position.set(X, Y + 4.1, z0 + 0.1); r.group.add(o); }];
  for (const e of [-1, 1]) { m.at(X + e * 1.9, Y, z0 + 0.5, 0, () => m.stand("knight")); drum(X + e * 1.9, z0 + 0.6, 0.4, Y, Y + 2); }
  post(r, "griphook", { x: X + 1.35, y: Y, z: z0 + 2.2, yaw: -0.6, reach: 3 });
  r.shopper = (id, x, z, yaw, house) => r.sit.push({ id, house, x, y: Y, z, yaw, stand: true }); r.shopper(470, X - 4.7, Z - 1.6, -PI / 2, "Slytherin"); r.shopper(473, X + 4.7, Z + 5.6, PI / 2, "Ravenclaw"); r.shopper(476, X + 4.7, Z - 5.9, PI / 2, "Hufflepuff");
  flat(x0 - 0.5, x1 + 0.5, z0 - 0.9, z1 + 0.9, Y); shell(x0, x1, z0, z1, Y, Y + top);
  Object.assign(r, { door: [X, z1 - 0.62], under: [X, z0 + 0.62] });
  return r;
}

// ---- Under London --------------------------------------------------------
const C = { x0: -426, x1: -300, z0: -266, z1: -158, lo: 3, hi: 28 };
const PATH = [[-317, 20.5, -178], [-327, 20.4, -178], [-338, 19.4, -180], [-353, 15.6, -177], [-372, 15.2, -183], [-390, 12.6, -178], [-407, 11.2, -190], [-403, 9, -208], [-385, 11.4, -207], [-367, 12.6, -199], [-347, 8.6, -204], [-330, 9.4, -198], [-317, 6.8, -211], [-321, 6.4, -231], [-340, 7.2, -240], [-358, 6.6, -231], [-374, 7.4, -224], [-391, 6.4, -227], [-401.6, 6.5, -236], [-402.4, 6.5, -245], [-402.4, 6.5, -250.5]];
const rail = new T.CatmullRomCurve3(PATH.map(([x, y, z]) => V(x, y, z)), false, "centripetal"); rail.arcLengthDivisions = 900;
const LONG = rail.getLength(), DOTS = Array.from({ length: 401 }, (_, i) => rail.getPointAt(i / 400)), FALL = 0.63;
const START = { x: -314, z: -174.6, y: 20.5 }, VAULT = { x: -414, z: -248.5, y: 6.5 }, DEN = { x: -362, y: 4.5, z: -249, yaw: 0.35 };
const nearRail = (x, z) => DOTS.reduce((b, p) => min(b, hypot(p.x - x, p.z - z)), 1e9);
const bumps = (x, z) => sin(x * 0.21 + sin(z * 0.17) * 1.4) * cos(z * 0.19) + 0.5 * sin(x * 0.53 + z * 0.31) + 0.35 * sin(z * 0.71 - x * 0.24);
const rim = (x, z) => clamp((min(x - C.x0, C.x1 - x, z - C.z0, C.z1 - z) + bumps(x * 1.7, z * 1.7) * 1.6) / 11);
const under = (x, z) => { let y = 4.4 + 0.9 * bumps(x, z) + 12.5 * (1 - rim(x, z)) ** 2; const pit = hypot(x - DEN.x, z - DEN.z); y += (DEN.y - y) * step(13, 8, pit); if (x < -398 && z < -238) y = min(y, 5.8); if (x > -326 && z > -181) y = min(y, 19.4); return y; };
const over = (x, z) => { let y = 25.6 + 1.6 * bumps(x + 40, z - 17) - 12.5 * (1 - rim(x, z)) ** 2; if (x > -330 && z > -184) y = max(y, 24.6); if (x < -396 && z < -236) y = max(y, 13); return max(y, under(x, z)); };
const ride = { k: 0, v: 0, on: 0, from: 0, armed: true, yaw: PI / 2, wet: 0 };
let cart, room;
function cavern() {
  const r = (room = new Room("Vaults", { place: "Deep under Gringotts", lo: [C.x0, C.lo, C.z0], hi: [C.x1, C.hi, C.z1], sees: [], open: () => false, gloom: [0.24, 0.27, 0.33] })), { m } = r;
  Object.assign(r, { free: true, shop: "vaults" });
  // Rock below and rock above, meeting at the sides.
  const nx = 50, nz = 43, P = (f, i, j) => { const x = C.x0 + (C.x1 - C.x0) * i / nx, z = C.z0 + (C.z1 - C.z0) * j / nz; return V(x + (i && i < nx ? sin(j * 5 + i * 3) * 0.6 : 0), f(x, z), z + (j && j < nz ? cos(i * 7 + j) * 0.6 : 0)); };
  const HUE = [0x8a8682, 0x7a7672, 0x969088, 0x6e6c6a]; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = HUE[floor(chance(0, 4))]; m.quad("rock", c, P(under, i, j + 1), P(under, i + 1, j + 1), P(under, i + 1, j), P(under, i, j)).quad("rock", c, P(over, i, j), P(over, i + 1, j), P(over, i + 1, j + 1), P(over, i, j + 1)); }
  for (const [n, at_] of [[nx, (i, j) => [i, j ? nz : 0]], [nz, (i, j) => [j ? nx : 0, i]]]) for (let i = 0; i < n; i++) for (const j of [0, 1]) { const a = at_(i, j), b = at_(i + 1, j), q = [P(under, ...a), P(under, ...b), P(over, ...b), P(over, ...a)]; m.quad("rock", HUE[i % 4], ...q).quad("rock", HUE[i % 4], q[1], q[0], q[3], q[2]); }
  // Pillars of it, with vault doors in those that stand by the line; teeth above and below.
  const stones = []; for (let i = 0; i < 900 && stones.length < 34; i++) { const x = chance(C.x0 + 9, C.x1 - 9), z = chance(C.z0 + 9, C.z1 - 9), R = chance(1.6, 3.4), d = nearRail(x, z); if (d < R + 2.6 || hypot(x - DEN.x, z - DEN.z) < R + 13 || hypot(x - START.x, z - START.z) < R + 9 || hypot(x - VAULT.x, z - VAULT.z) < R + 11 || stones.some((q) => hypot(q.x - x, q.z - z) < q.R + R + 2)) continue; stones.push({ x, z, R, d }); }
  for (const { x, z, R } of stones) { const a = under(x, z) - 1, b = over(x, z) + 1, h = b - a; m.at(x, a, z, chance(0, 6), () => m.lathe("rock", HUE[floor(chance(0, 4))], 0, 0, 0, [[R * 1.7, 0], [R * 1.15, h * 0.12], [R * chance(0.8, 1), h * 0.32], [R * chance(0.62, 0.9), h * 0.55], [R * chance(0.85, 1.05), h * 0.78], [R * 1.3, h * 0.92], [R * 2, h]], 9, { flat: true })); }
  let doors = 0; for (let i = 16; i < 392; i += 8) { const p = DOTS[i], q = DOTS[i + 1], a = atan2(q.x - p.x, q.z - p.z); for (const e of [-1, 1]) { const nxx = cos(a) * e, nzz = -sin(a) * e, x = p.x + nxx * 4.4, z = p.z + nzz * 4.4; if (nearRail(x, z) < 3.9 || (i + (e > 0 ? 8 : 0)) % 24 || hypot(x - DEN.x, z - DEN.z) < 16 || i > 372) continue;
    // A stub of masonry standing up out of the dark, with a door and a number.
    const base = under(x, z) - 1, face = a + (e > 0 ? -PI / 2 : PI / 2); m.at(x, p.y - 0.4, z, face, () => { m.slab("rubble", 0x9a958c, -1.9, 1.9, base - p.y, 3.6, -2.4, 0, "d").slab("wall", 0xb0a89c, -1.5, 1.5, 0, 0.2, 0, 1.1, "b").slab("rubble", 0x8a857c, -1.3, 1.3, -1.4, 0, 0, 0.8, "u"); m.at(0, 0.2, 0.02, 0, () => vaultDoor(m, 0.95)); }); doors++;
    m.at(x + nxx * -0.1, 0, z + nzz * -0.1, 0, () => 0); const tx = x + cos(face) * 1.45 + sin(face) * 0.05, tz = z - sin(face) * 1.45 + cos(face) * 0.05; m.at(tx, p.y + 1.4, tz, face, () => m.stand("torch")); r.flame(tx + sin(face) * 0.42, p.y + 2.2, tz + cos(face) * 0.42, 0.24, 44, i % 48 ? WARM : [0.55, 0.8, 1]); } }
  for (let i = 0; i < 150; i++) { const x = chance(C.x0 + 6, C.x1 - 6), z = chance(C.z0 + 6, C.z1 - 6), d = nearRail(x, z), R = chance(0.18, 0.7); if (hypot(x - START.x, z - START.z) < 7 || hypot(x - VAULT.x, z - VAULT.z) < 9) continue; const y = over(x, z), h = min(chance(1.4, 6), d < 2.4 ? 2 : 9, (y - under(x, z)) * 0.5); m.at(x, y + 0.5, z, 0, () => m.lathe("rock", HUE[i % 4], 0, -h, 0, [[0.02, 0], [R * 0.4, h * 0.4], [R, h * 0.86], [R * 2, h]], 7, { flat: true })); if (i % 2 && d > 2.4 && hypot(x - DEN.x, z - DEN.z) > 10) m.lathe("rock", HUE[(i + 1) % 4], x + 0.5, under(x + 0.5, z) - 0.2, z, [[R * 1.8, 0], [R * 0.8, h * 0.2], [R * 0.3, h * 0.55], [0, h * 0.75]], 7, { flat: true }); }
  // The line: two rails, sleepers, and trestles going down into the dark.
  const N = 300, at = Array.from({ length: N + 1 }, (_, i) => { const k = i / N, p = rail.getPointAt(k), t = rail.getTangentAt(k); return { p, a: atan2(t.x, t.z), s: V(cos(atan2(t.x, t.z)), 0, -sin(atan2(t.x, t.z))) }; });
  for (let i = 0; i < N; i++) { const a = at[i], b = at[i + 1], q = (o, e, y) => [o.p.x + o.s.x * e, o.p.y + y, o.p.z + o.s.z * e]; for (const e of [-0.36, 0.36]) m.beam("gilt", 0x8a8480, q(a, e, -0.06), q(b, e, -0.06), 0.06, 0.09); for (const e of [-0.52, 0.52]) m.beam("timber", 0x8a7058, q(a, e, -0.3), q(b, e, -0.3), 0.13, 0.18); m.at(a.p.x, a.p.y - 0.15, a.p.z, a.a, () => m.box("timber", 0x9a8068, 0, 0, 0, 1.35, 0.1, 0.2));
    if (i % 7 === 3) { const y = under(a.p.x, a.p.z) - 0.5, h = a.p.y - 0.4 - y; if (h > 0.6) { for (const e of [-1, 1]) m.beam("timber", 0x7a6450, q(a, e * 0.5, -0.4), q(a, e * (0.5 + h * 0.09), -0.4 - h), 0.2); for (let j = 1; j * 2.6 < h; j++) { const w = 0.5 + j * 2.6 * 0.09; m.beam("timber", 0x7a6450, q(a, -w, -0.4 - j * 2.6), q(a, w, -0.4 - j * 2.6), 0.13).beam("timber", 0x7a6450, q(a, -w, -0.4 - j * 2.6), q(a, w - 0.23, -0.4 - (j - 1) * 2.6), 0.09); } } } }
  // Where the carts wait, and the way back up.
  const s = START; m.slab("floor", 0xb0a89c, -322, -306, s.y - 0.5, s.y, -176.9, -170.5, "").slab("rubble", 0x8a857c, -321.6, -306.4, 8, s.y - 0.5, -176.4, -170.5, "ud"); flat(-322, -306, -176.9, -170.4, s.y); m.slab("rubble", 0x9a948a, -323, -305, s.y - 1, s.y + 5, -170.5, -169.5, "u"); wall(-314, -169.6, 18, 1, s.y - 1, s.y + 5); for (const e of [-1, 1]) wall(-314 + e * 8.6, -173.6, 1, 8, s.y - 1, s.y + 4);
  m.at(s.x, s.y, -170.5, PI, () => { m.box("plain", 0x33302e, 0, 1.5, 0.05, 1.8, 3, 0.1); for (const y of [0.3, 1.2, 2.1]) m.box("plain", 0x1f1c1b, 0, y, 0.12, 1.76, 0.14, 0.05); for (const e of [-1, 1]) m.box("wall", 0xc8c0b4, e * 1.15, 1.6, 0.08, 0.5, 3.2, 0.3); m.box("wall", 0xc8c0b4, 0, 3.3, 0.08, 2.9, 0.5, 0.34); });
  for (const e of [-1, 1]) { const x = s.x + e * 2.6; m.at(x, s.y + 1.5, -170.55, PI, () => m.stand("torch")); r.flame(x, s.y + 2.3, -170.97, 0.24, 22, WARM); } for (let i = 0; i < 9; i++) m.beam("plain", IRON, [-321.6 + i * 0.02, s.y, -170.9 - i * 0.7], [-321.6, s.y + 1.05, -170.9 - i * 0.7], 0.05); m.beam("plain", IRON, [-321.6, s.y + 1.05, -170.7], [-321.6, s.y + 1.05, -176.7], 0.06); m.at(-308.4, s.y, -172, 0.4, () => m.stand("trunk")); m.at(-319.8, s.y, -171.8, 0.4, () => goods.barrel(m)); drum(-319.8, -171.8, 0.4, s.y, s.y + 1);
  // The far end: one vault, open to its owner.
  const v = VAULT; m.slab("floor", 0xb0a89c, -414, -403.4, v.y - 1.6, v.y, -255.5, -241.5, ""); flat(-414.4, -403.4, -255.5, -241.5, v.y); for (const [x, z, w, d] of [[-408.7, -256, 11, 1], [-408.7, -241, 11, 1]]) { m.slab("rubble", 0x8a857c, x - w / 2, x + w / 2, v.y - 1.6, v.y + 0.7, z - d / 2, z + d / 2, "d"); wall(x, z, w, d, v.y - 2, v.y + 3); }
  const cx = -418.4, cz = v.z, open = [{ at: cz, y: v.y, w: 2.6, h: 2.9, deep: 0.6, arch: true }]; m.chamber("wall", 0xb8a88c, cx - 3.4, cx + 3.4, cz - 3.2, cz + 3.2, v.y, v.y + 4, { e: open }); m.slab("floor", 0xa89c88, cx - 3.6, cx + 4.6, v.y - 0.3, v.y, cz - 3.4, cz + 3.4, "dlrbf").slab("wall", 0x9a8c78, cx - 3.4, cx + 3.4, v.y + 4, v.y + 4.2, cz - 3.2, cz + 3.2, "ulrbf"); flat(cx - 3.8, cx + 4.8, cz - 3.6, cz + 3.6, v.y); shell(cx - 3.4, cx + 3.4, cz - 3.2, cz + 3.2, v.y, v.y + 4, [["e", cz, 1.2, 2.8]], 0.6);
  // Its front, with a round-headed way in.
  m.wall("rubble", 0xa09a90, [-414.2, cz - 7], [-414.2, cz + 7], v.y - 1.5, v.y + 6.5, [{ at: 7, y: 1.5 + v.y - 1.5, w: 2.6, h: 2.9, deep: 0.4, arch: true }]); wall(-414.6, cz - 4.2, 0.6, 5.8, v.y - 1, v.y + 6); wall(-414.6, cz + 4.2, 0.6, 5.8, v.y - 1, v.y + 6);
  for (const e of [-1, 1]) { const z = cz + e * 2.7; m.at(-414.15, v.y + 1.5, z, PI / 2, () => m.stand("torch")); r.flame(-413.73, v.y + 2.3, z, 0.24, 22, WARM); }
  // Mounds of gold, columns of silver, heaps of little bronze.
  const mound = (x, z, R, h, c) => { m.lathe("gilt", c, x, v.y, z, [[R, 0], [R * 0.8, h * 0.3], [R * 0.45, h * 0.75], [0, h]], 14); for (let i = 0; i < R * 260; i++) { const q = Math.sqrt(chance()) * R * 1.12, a = chance(0, 6.283), y = v.y + h * max(0, 1 - q / R) ** 0.9 + 0.01; m.at(x + sin(a) * q, y, z + cos(a) * q, a, () => m.tube("gilt", new T.Color(c).multiplyScalar(chance(0.7, 1.25)).getHex(), 0, 0, 0, 0.045, 0.012, 7), 1, chance(-0.5, 0.5), chance(-0.5, 0.5)); } };
  mound(cx - 1.6, cz - 1.4, 1.5, 1.25, GOLD); mound(cx - 1.5, cz + 1.7, 1.25, 0.95, GOLD); mound(cx - 2.4, cz + 0.2, 1, 1.5, GOLD); mound(cx + 0.7, cz + 2.3, 0.75, 0.42, 0xb8683c); mound(cx + 0.6, cz - 2.3, 0.7, 0.5, 0xc8ccd0); for (const [x, z, R] of [[-1.6, -1.4, 1.2], [-1.5, 1.7, 1], [-2.4, 0.2, 1]]) drum(cx + x, cz + z, R, v.y, v.y + 1.2);
  for (let i = 0; i < 22; i++) m.at(cx + 1.3 + (i % 5) * 0.17, v.y, cz + 2.5 - floor(i / 5) * 0.17, 0, () => { const n = floor(chance(5, 24)); m.tube("gilt", i % 3 ? 0xc8ccd0 : GOLD, 0, 0, 0, 0.055, n * 0.02, 10); });
  m.at(cx - 0.6, v.y, cz - 0.3, 0.9, () => m.stand("trunk")).at(cx - 2.6, v.y + 1.35, cz + 0.2, 0.3, () => m.stand("goblet"), 1.4); r.lamp(cx + 0.4, v.y + 3, cz, 13, [1, 0.72, 0.36]).lamp(cx - 1.6, v.y + 1.9, cz, 6, [1, 0.7, 0.3]);
  // A glow on the den, and pale light where the water comes in.
  r.lamp(DEN.x, 9, DEN.z + 7, 70, FIRE); for (const [x, y, z, w] of [[-342, 9, -184, 22], [-378, 8, -196, 20], [-352, 9, -214, 22], [-334, 8, -222, 20], [-392, 8, -216, 20], [-412, 9, -210, 16], [-318, 10, -194, 18], [-376, 19, -176, 16]]) r.lamp(x, y, z, w * 5, [0.36, 0.62, 0.95]);
  crystals(m, r); machinery(r);
  return r;
}
function vaultDoor(m, s = 1) {
  m.at(0, 0, 0, 0, () => { m.box("plain", 0x3c3a38, 0, 1.35, 0, 2.2, 2.7, 0.16).lathe("gilt", 0x7a746c, 0, 1.4, 0, [[0, 0]], 4); m.at(0, 1.4, 0.08, 0, () => m.lathe("gilt", 0x8a8070, 0, 0, 0, [[0.95, 0], [0.95, 0.06], [0.8, 0.09], [0.8, 0.05], [0.3, 0.05], [0.26, 0.14], [0, 0.16]], 24), 1, PI / 2); for (let i = 0; i < 8; i++) { const a = i * PI / 4; m.beam("gilt", 0x9a8a68, [sin(a) * 0.24, 1.4 + cos(a) * 0.24, 0.17], [sin(a) * 0.72, 1.4 + cos(a) * 0.72, 0.17], 0.06); m.ball("gilt", BRASS, sin(a + 0.39) * 0.87, 1.4 + cos(a + 0.39) * 0.87, 0.17, 0.09); } for (const y of [0.4, 2.4]) m.box("plain", 0x24211f, -0.95, y, 0.12, 0.3, 0.24, 0.12); }, s);
}
// Clusters of crystal that hold a little light of their own.
function crystals(m, r) { for (const [x, z] of [[-342, -184], [-378, -196], [-352, -214], [-334, -222], [-392, -216], [-412, -210], [-318, -194]]) { const y = under(x, z); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = 0.18 * Math.sqrt(i) * 1.6, h = chance(0.7, 2.3) * (1 - i * 0.045); m.at(x + sin(a) * q, y - 0.3, z + cos(a) * q, a, () => m.lathe("gilt", [0x5a9ad8, 0x7ab8f0, 0x4a7ac0][i % 3], 0, 0, 0, [[0.16, 0], [0.18, h * 0.75], [0, h]], 6, { flat: true }), 1, 0.12 * Math.sqrt(i), 0); } } }

function machinery(r) {
  const extra = (o) => (r.extras.push(o), o), solid = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
  // The cart, built by goblins for goblins.
  cart = extra(new T.Group()); cart.name = "Goblin cart"; { const iron = solid(0x4a4642, { metalness: 0.35 }), wood = solid(0x6a4630), brass = solid(0xb98a34, { metalness: 0.6, roughness: 0.35 }), box = (mat, x, y, z, w, h, d, rx = 0, rz = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); cart.add(o); return o; };
    box(wood, 0, 0.3, 0, 0.92, 0.07, 1.9); for (const e of [-1, 1]) { for (let j = 0; j < 3; j++) box(wood, e * (0.47 + j * 0.03), 0.42 + j * 0.17, 0, 0.05, 0.16, 1.9, 0, -e * 0.16); box(iron, e * 0.55, 0.88, 0, 0.06, 0.05, 1.98); for (const z of [-0.8, 0, 0.8]) box(iron, e * 0.53, 0.58, z, 0.05, 0.6, 0.08, 0, -e * 0.16); }
    for (const e of [-1, 1]) { for (let j = 0; j < 3; j++) box(wood, 0, 0.42 + j * 0.17, e * (0.95 + j * 0.03), 0.98 + j * 0.05, 0.16, 0.05, e * 0.16); box(iron, 0, 0.88, e * 1.03, 1.14, 0.05, 0.06); } box(wood, 0, 0.55, -0.35, 0.86, 0.06, 0.34); box(wood, 0, 0.5, 0.55, 0.8, 0.06, 0.3); box(brass, 0, 0.72, 1.08, 0.24, 0.24, 0.05);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const w = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.08, 16).rotateZ(PI / 2), iron); w.position.set(a * 0.36, 0.15, b * 0.62); cart.add(w); (cart.wheels ??= []).push(w); }
    const lamp = new T.Mesh(new T.CylinderGeometry(0.035, 0.045, 0.11, 8), new T.MeshBasicMaterial({ color: 0xffc070 })); lamp.position.set(0.42, 1.17, 1); cart.add(lamp); box(iron, 0.42, 1, 1.02, 0.03, 0.26, 0.03); box(brass, 0.42, 1.1, 1, 0.13, 0.02, 0.13); box(brass, 0.42, 1.25, 1, 0.14, 0.025, 0.14); for (const a of [-1, 1]) for (const b of [-1, 1]) box(brass, 0.42 + a * 0.055, 1.17, 1 + b * 0.055, 0.012, 0.14, 0.012); }
  let driver, asked = false;
  // The door of the vault: it swings when a goblin has stroked it, or near enough.
  const leaf = extra(new T.Group()), bar = gate(wall(-414.6, VAULT.z, 0.5, 2.6, VAULT.y - 1, VAULT.y + 3, 0)); { const a = solid(0x4a4744, { metalness: 0.4 }), b = solid(0xa88a50, { metalness: 0.6, roughness: 0.35 }), disc = new T.Mesh(new T.CylinderGeometry(1.36, 1.36, 0.2, 40).rotateZ(PI / 2), a), ring = new T.Mesh(new T.TorusGeometry(1.1, 0.07, 8, 40).rotateY(PI / 2), b), hub = new T.Mesh(new T.CylinderGeometry(0.3, 0.36, 0.2, 20).rotateZ(PI / 2), b); disc.position.set(0, 1.42, 1.3); ring.position.set(0.12, 1.42, 1.3); hub.position.set(0.16, 1.42, 1.3); leaf.add(disc, ring, hub); for (let i = 0; i < 6; i++) { const o = new T.Mesh(new T.BoxGeometry(0.08, 1.9, 0.09), b); o.position.set(0.12, 1.42, 1.3); o.rotation.x = i * PI / 6; leaf.add(o); } leaf.position.set(-414.15, VAULT.y, VAULT.z - 1.3); }
  leaf.name = "Vault leaf"; let swing = 0;
  // Water that comes down across the line and washes away every enchantment.
  const f = rail.getPointAt(FALL), t = rail.getTangentAt(FALL), fall = extra(new T.Mesh(new T.CylinderGeometry(3.2, 3.6, 20, 24, 1, true, -0.9, 1.8), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { clock }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `uniform float clock;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){float a=n(vec2(u.x*46.,u.y*5.+clock*3.2)),b=n(vec2(u.x*17.+3.,u.y*3.+clock*2.4));float k=smoothstep(.35,.95,a*.6+b*.55);float e=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);gl_FragColor=vec4(mix(vec3(.12,.24,.34),vec3(.72,.86,.95),k),(.3+.55*k)*e);
    #include <colorspace_fragment>
    }` }))); fall.position.set(f.x + t.x * 3.2, 14, f.z + t.z * 3.2); fall.rotation.y = atan2(-t.x, -t.z); fall.renderOrder = 6; fall.name = "Thief’s Downfall";
  // Still water in the low places.
  const pool = extra(new T.Mesh(new T.PlaneGeometry(C.x1 - C.x0, C.z1 - C.z0).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { clock }, vertexShader: "varying vec3 w;void main(){w=position+vec3(-363.,0.,-212.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `uniform float clock;varying vec3 w;void main(){vec3 v=normalize(cameraPosition-vec3(w.x,4.1,w.z));vec2 q=w.xz;float a=sin(q.x*3.1+clock*1.1)+sin(q.y*4.3-clock*.9)+sin((q.x+q.y)*2.2+clock*.7);float g=pow(max(0.,a*.33),6.);float f=pow(1.-max(0.,v.y),3.);gl_FragColor=vec4(vec3(.002,.006,.009)+vec3(.014,.034,.048)*f+vec3(.3,.42,.45)*g*(.06+.5*f),1.);
    #include <colorspace_fragment>
    }` }))); pool.position.set((C.x0 + C.x1) / 2, 4.1, (C.z0 + C.z1) / 2);
  // The dragon at the bottom: old, pale and half blind from the dark, chained by the leg, and not asleep.
  const regard = { value: V(0, 0, 0) }, beast = flock("dragon", { room: 1, key: "vault dragon", own: true, near: [30], far: 90, dark: 1, material: { side: T.DoubleSide, roughness: 0.6, metalness: 0.05 }, uniforms: { regard, bow: { value: 0 } }, vertex: "attribute float jaw;attribute float turn;uniform vec3 regard;uniform float bow;\n", rest: turnHead,
    fragment: "float grey_=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(vec3(grey_),diffuseColor.rgb,.25)*vec3(1.15,1.08,1.02)+vec3(.02);",
    prepare({ meta, shapes }) { const { rig } = meta, jaw = [], turn = []; rig.forEach((_, i) => { let k = i, mouth = 0, hold = 0; while (k >= 0) { const n = rig[k][0]; if (n.startsWith("Bone_024")) mouth = 1; hold = max(hold, n.startsWith("head_022") || n.startsWith("IK_Auge") ? 1 : n.startsWith("ACT_neck_1") ? 0.72 : n.startsWith("ACT_neck_2") ? 0.4 : n.startsWith("ACT_neck_3") ? 0.12 : 0); k = rig[k][1]; } jaw[i] = mouth; turn[i] = hold; }); for (const g of shapes) { const { joint, weight } = g.attributes, out = [new Float32Array(joint.count), new Float32Array(joint.count)]; for (let i = 0; i < joint.count; i++) for (let k = 0; k < 4; k++) { const j = joint.getComponent(i, k), w = weight.getComponent(i, k); out[0][i] += jaw[j] * w; out[1][i] += turn[j] * w; } g.setAttribute("jaw", new T.BufferAttribute(out[0], 1)); g.setAttribute("turn", new T.BufferAttribute(out[1], 1)); } } });
  const act = acting("Idle", 2), den = V(DEN.x, DEN.y, DEN.z), box = extra(new T.Group()), flame = wisp(), fire = puffs(box, phone ? 140 : 260, true, flame, "a"), spray = puffs(box, 90, false, flame, "a"), mouth = V(), aim = V(), from = V(), push = V(), glow = new T.PointLight(0xff8a3a, 0, 60, 1.2); glow.position.set(DEN.x, 10, DEN.z + 8); box.add(glow); glow.layers.enable(1);
  let until = -9, wait = 0, heat = 0, drip = 0, clank = 0, seen = false;
  r.wear = () => { r.group.add(beast.root); };
  r.updates.push((dt, p, t) => {
    if (!asked) { asked = true; beast.wake(); member("griphook").then((g) => { driver = g; cart.add(g.actor); g.actor.position.set(0.06, 0.16, 0.66); r.admit?.(g.actor); }).catch(() => { asked = false; }); }
    driver?.pose(dt, false, false, t, 1, "Sit"); if (!seen && beast.data) { seen = true; beast.root.traverse((o) => o.layers.enable(1)); }
    // The vault opens for whoever stands before it.
    const near = hypot(p.x + 413, p.z - VAULT.z) < 4.2 || (p.x < -414 && p.z < -243), was = swing; swing += ((near ? 1 : 0) - swing) * (1 - exp(-dt * 1.3)); leaf.rotation.y = swing * 1.75; bar.open = swing > 0.5; if (was < 0.06 && swing >= 0.06 && near) { calls.push({ kind: "creak", x: -414, y: VAULT.y + 1, z: VAULT.z }); room.say = "The door melts out of the way  ·  All of it, yours"; }
    if (t > drip) { drip = t + 1 + random() * 3.5; const q = DOTS[floor(random() * 400)]; calls.push({ kind: "drip", x: q.x, y: 5, z: q.z }); }
    // It follows the sound of the cart, and breathes over it as it goes by.
    const d = hypot(p.x - DEN.x, p.z - DEN.z), bearing = atan2(p.x - DEN.x, p.z - DEN.z) - DEN.yaw, turn = atan2(sin(bearing), cos(bearing)), e = regard.value, burn = t < until; e.x += (clamp(turn, -1.1, 1.1) * (d < 45 ? 1 : 0.25) - e.x) * (1 - exp(-dt * 2.4)); e.y += ((burn ? -0.32 : 0.05) - e.y) * (1 - exp(-dt * 4)); e.z += ((burn ? 0.55 : 0.05) - e.z) * (1 - exp(-dt * 7));
    if (d < 24 && t > wait && abs(turn) < 1.5) { until = t + 2.4; wait = t + 9 + random() * 4; calls.push({ kind: "roar", x: DEN.x, y: 9, z: DEN.z + 5 }); if (ride.on) room.say = "A dragon! They have a dragon down here!"; }
    if (d < 85) { play(act, "Idle", dt, 1, 0.6); beast.clear(); beast.put(den, 0, DEN.yaw, 0, 1, act); beast.done(); }
    const h = DEN.yaw + e.x * 0.85; mouth.set(DEN.x + sin(DEN.yaw) * 5 + sin(h) * 1.7, DEN.y + 2.7 - e.y * 1.6, DEN.z + cos(DEN.yaw) * 5 + cos(h) * 1.7); aim.set(sin(h), 0.42, cos(h)).normalize(); heat += ((burn ? 1 : 0) - heat) * (1 - exp(-dt * 6)); glow.intensity = 260 * heat * (0.85 + 0.15 * sin(t * 31));
    if (burn && dt > 0) for (let i = 0; i < (phone ? 3 : 6); i++) fire.emit(from.copy(mouth), push.copy(aim).multiplyScalar(10 + random() * 5).add(V(random() * 2 - 1, random() * 1.6 - 0.6, random() * 2 - 1)), 0.6 + random() * 0.6, 0.35, 2.4 + random() * 2);
    fire.update(dt, (q, c, i, o) => { o.v.y += dt * 2.2; c[i] = 1.15 - 0.5 * q; c[i + 1] = 0.62 * (1 - q) ** 1.6 + 0.06; c[i + 2] = 0.26 * (1 - q) ** 5; c[i + 3] = 0.42 * (1 - q) ** 1.1 * min(1, q * 12 + 0.3); });
    if (random() < dt * 14) spray.emit(from.set(f.x + 3 * (random() - 0.5), 4.6, f.z + 3 * (random() - 0.5)), push.set(random() - 0.5, 0.7, random() - 0.5), 2.4, 1.2, 3.6); spray.update(dt, (q, c, i) => { c[i] = 0.34; c[i + 1] = 0.44; c[i + 2] = 0.52; c[i + 3] = 0.16 * min(1, q * 5) * (1 - q); });
    if (ride.on && ride.v > 2 && t > clank) { clank = t + max(0.09, 1.5 / ride.v); calls.push({ kind: "rail", x: p.x, y: p.y - 1, z: p.z }); }
    if (ride.wet > 0) ride.wet -= dt;
  });
  place();
}
const spot = V(0, 0, 0), dir = V(0, 0, 0);
function place() {
  rail.getPointAt(clamp(ride.k), spot); rail.getTangentAt(clamp(ride.k), dir); if (!cart) return;
  cart.position.copy(spot); cart.position.y += 0.02; const yaw = atan2(dir.x, dir.z) + (ride.back ? PI : 0); cart.rotation.set(-Math.asin(dir.y) * (ride.back ? -1 : 1), yaw, 0, "YXZ");
}
// Moves whoever is in the cart. Called before the view is set, so that the two never part.
export function cartRide(dt, p) {
  if (!room?.group || p.y > 29) { if (p.cart && p.y > 29) p.cart = false; return; }
  const end = ride.k > 0.5; if (!ride.on) {
    const out = hypot(p.x - cart.position.x, p.z - cart.position.z); if (out > 3.2) ride.armed = true;
    // It comes round to wherever somebody is waiting.
    const wantEnd = p.y < 12; if (wantEnd !== end && !p.cart) { ride.k = wantEnd ? 1 : 0; ride.back = wantEnd; place(); ride.armed = false; }
    if (ride.armed && out < 2.35 && !p.fly) { ride.on = 1; ride.v = 0; ride.back = end; ride.wait = 1.4; ride.fell = ride.k; p.cart = true; place(); p.yaw = PI - cart.rotation.y; p.pitch = -0.04; ride.yaw = cart.rotation.y; room.say = end ? "Hold tight  ·  Back to the surface" : "“Sit down. Keep your arms in.”  ·  Look about you as you go"; speak("griphook", "talk", cart.position, 1, 0); }
  }
  if (!ride.on) return;
  if ((ride.wait -= dt) < 0) {
    // As fast as the drop has made it, eased in at one end and out at the other.
    const left = (ride.back ? ride.k : 1 - ride.k) * LONG, gone = LONG - left, want = min(ride.back ? 13 : 7 + 0.55 * Math.sqrt(max(0, 19.6 * (20.5 - spot.y))), 1.6 + gone * 0.55, 0.5 + left * 0.42); ride.v += (want - ride.v) * (1 - exp(-dt * 1.6)); const was = ride.k; ride.k = clamp(ride.k + (ride.back ? -1 : 1) * ride.v * dt / LONG);
    if ((was - FALL) * (ride.k - FALL) < 0) { ride.wet = 1.6; room.say = "The Thief’s Downfall  ·  Washes away every enchantment"; calls.push({ kind: "splash", x: spot.x, y: spot.y, z: spot.z }); }
  }
  place(); const yaw = cart.rotation.y, turn = atan2(sin(yaw - ride.yaw), cos(yaw - ride.yaw)); ride.yaw = yaw; p.yaw -= turn;
  const jolt = min(1, ride.v / 9) * 0.018; p.x = spot.x - sin(yaw) * 0.62; p.z = spot.z - cos(yaw) * 0.62; p.y = spot.y + 1.78 + jolt * sin(clock.value * 23) + jolt * 0.6 * sin(clock.value * 41); for (const w of cart.wheels) w.rotation.x += ride.v * dt / 0.17;
  if (ride.back ? ride.k <= 0.0005 : ride.k >= 0.9995) {
    ride.on = 0; ride.armed = false; p.cart = false; ride.k = ride.back ? 0 : 1;
    if (ride.back) { p.x = spot.x + 1; p.z = -175.4; p.y = START.y + 1.72; p.yaw = PI * 0.85; room.say = "The surface, more or less"; } else { p.x = -404.6; p.z = spot.z + 0.6; p.y = VAULT.y + 1.72; p.yaw = -PI / 2; room.say = "The deepest vaults"; }
  }
}
export const vaultRooms = () => [hall(), cavern()];
export function vaultDoors(rooms) {
  const [bank] = rooms, Y = H.y, x = east(0), z = street(TOP + 3.85); bank.porch = [x, z];
  warp([x, alleyGround(x, z), z, 0], [bank.door[0], Y, bank.door[1], PI, 3], "Gringotts  ·  Goblins, a hundred of them, all busy", "Diagon Alley  ·  The steps of Gringotts", (near, p) => near === 1 || cos(p.yaw) > 0.5);
  warp([bank.under[0], Y, bank.under[1], 0], [START.x, START.y, -171.1, PI, 1.5], "A narrow stone passage, and down  ·  The carts", "Back up into the marble hall");
}
