// Under Gringotts: a cavern as deep as a cathedral is long, with the goblins' railway wound all about it,
// a ride down through the whole of it, a dragon, and one vault that belongs to the visitor.
import * as T from "three";
import { light as phone } from "../light";
import { camera, clock, glowTexture } from "../kit";
import { FIRE, Room, WARM } from "./Room";
import { flat, gate, shell, wall, drum } from "./Frame";
import { Mason } from "./Mason";
import { SCALE } from "./Stone";
import { figure } from "./Served";
import { goods } from "./Shops";
import { warp } from "./Doorway";
import { member } from "./Staff";
import { hall, H } from "./Bank";
import { speak } from "../voices";
import { acting, flock, play } from "../world/Flock";
import { puffs, turnHead, wisp } from "../world/Dragon";
import { X as east, Z as street, TOP, alleyGround } from "../world/AlleyLand";
import { AWAY, BURST, C, DEN, DOTS, FALL, GAP, GAPE, HEAT, LONG, OTHERS, PILLARS, POOL, START, STOP, VAULT, at as along, line, others } from "./Line";

const { sin, cos, PI, abs, min, max, hypot, atan2, floor, random, exp, sqrt, sign } = Math, V = (x, y, z) => new T.Vector3(x, y, z), IRON = 0x2a2626, GOLD = 0xe0a830;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
let seed = 23; const chance = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const calls = [];

const HUE = [0xb8b2aa, 0xb0aaa2, 0xbeb7ad, 0xaca8a2], BLUE = [0.36, 0.62, 0.95];
const lumps = (a, y) => sin(a * 7 + sin(y * 0.07) * 2.1) * cos(y * 0.11 + a * 3) + 0.55 * sin(a * 19 + y * 0.19) + 0.4 * sin(y * 0.31 - a * 11);
const bumps = (x, z) => sin(x * 0.21 + sin(z * 0.17) * 1.4) * cos(z * 0.19) + 0.5 * sin(x * 0.53 + z * 0.31) + 0.35 * sin(z * 0.71 - x * 0.24);
// The parts of the line that run through solid rock: from, to, and how wide the hole is.
const SLEEVES = [[along(-331, 440, -111), BURST, 2.7], [along(-286, 437.6, -111), along(-298, 439.8, -111), 2.8], [along(-271, 322.8, -209), along(-297, 320.8, -197), 2.8], [along(-400, 314.4, -228), along(-374, 320.4, -251), 2.8], [along(-211, 409, -128), along(-240, 422, -113), 2.9]];
const inRock = (k, slack = 0) => SLEEVES.some(([a, b]) => k > a - slack / LONG && k < b + slack / LONG);
const ride = { k: 0, v: 0, on: 0, armed: true, yaw: PI / 2, wet: 0, tip: 0, lean: 0, shake: 0, home: true };
let cart, room, blast;

// Everything the rock has to leave clear, with how much room each wants.
let clear;
const CELL = 12, tidy = () => { const map = new Map(), put = (x, y, z, r) => { const k = floor(x / CELL) * 4e4 + floor(y / CELL) * 200 + floor(z / CELL) + 60; (map.get(k) ?? map.set(k, []).get(k)).push([x, y, z, r]); };
  for (let i = 0; i < DOTS.length; i += 2) put(DOTS[i].x, DOTS[i].y + 0.8, DOTS[i].z, 4.4); for (const o of OTHERS) for (const q of o.dots) put(q.x, q.y + 0.8, q.z, 3);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = 0; k < 3; k++) if (i * i + j * j < 6) put(DEN.x + i * 4.5, DEN.y + 3 + k * 5, DEN.z + j * 4.5, 4); for (let z = -8; z <= 8; z += 4) for (let y = 1; y < 12; y += 4) put(-408, VAULT.y + y, VAULT.z + z, 5.5);
  clear = (x, y, z) => { let b = CELL; const i = floor(x / CELL), j = floor(y / CELL), k = floor(z / CELL); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) for (const q of map.get((i + a) * 4e4 + (j + c) * 200 + k + e + 60) ?? []) b = min(b, hypot(q[0] - x, q[1] - y, q[2] - z) - q[3]); return b; }; };
const MID = { x: (C.x0 + C.x1) / 2, z: (C.z0 + C.z1) / 2, a: (C.x1 - C.x0) / 2, b: (C.z1 - C.z0) / 2 }, pow = (v, k) => sign(v) * abs(v) ** k;
// The wall of the cavern, by the way it lies from the middle and how high.
function side(a, y) {
  const x = MID.a * pow(sin(a), 0.56), z = MID.b * pow(cos(a), 0.56), l = hypot(x, z), top = y > 430 && abs(MID.x + x - START.x) < 24 && z > 0;
  let d = top ? 0 : 5 + 3.2 * lumps(a, y) + 16 * step(418, C.hi, y) ** 2 + 9 * step(322, C.lo, y); d = max(0, d);
  for (; d > 0 && clear(MID.x + x * (1 - d / l), y, MID.z + z * (1 - d / l)) < 1; d -= 1.6); d = max(0, d);
  return V(MID.x + x * (1 - d / l), y, MID.z + z * (1 - d / l));
}
const under = (x, z) => { let y = 302.4 + 2.2 * bumps(x * 0.5, z * 0.5) + 0.8 * bumps(x, z) + 7 * step(0.72, 1, max(abs(x - MID.x) / MID.a, abs(z - MID.z) / MID.b)); y += (DEN.y - y) * step(19, 12, hypot(x - DEN.x, z - DEN.z)); return min(y, 309); };
const over = (x, z) => 451 + 2.6 * bumps(x + 40, z - 17);

function cavern() {
  const r = (room = new Room("Vaults", { place: "Deep under Gringotts", lo: [C.x0, C.lo - 6, C.z0], hi: [C.x1, C.hi, C.z1], sees: [], open: () => false, gloom: [0.34, 0.37, 0.46] }));
  Object.assign(r, { ride, free: true, shop: "vaults", fine: phone ? 6.4 : 5.2, many: true, haze: new T.Vector4(0.016, 0.034, 0.058, 1 / 165), blaze: (blast = new T.Vector4(DEN.x, DEN.y + 6, DEN.z, 0)) });
  // What stops and carries people is known from the start. The rest is only cut when somebody goes down.
  const s = START, v = VAULT, cx = v.x - 4.4, cz = v.z;
  flat(-322, -306, s.z - 2.3, s.z + 4.2, s.y); wall(-314, s.z + 5, 18, 1, s.y - 1, s.y + 5); for (const e of [-1, 1]) wall(-314 + e * 8.6, s.z + 1, 1, 8, s.y - 1, s.y + 4); drum(-319.8, s.z + 2.8, 0.4, s.y, s.y + 1);
  flat(-414.4, -403.4, cz - 7, cz + 7, v.y); for (const z of [cz - 7.5, cz + 7.5]) wall(-408.7, z, 11, 1, v.y - 2, v.y + 3);
  flat(cx - 3.8, cx + 4.8, cz - 3.6, cz + 3.6, v.y); shell(cx - 3.4, cx + 3.4, cz - 3.2, cz + 3.2, v.y, v.y + 4, [["e", cz, 1.2, 2.8]], 0.6); for (const e of [-1, 1]) wall(-414.6, cz + e * 4.2, 0.6, 5.8, v.y - 1, v.y + 6);
  for (const [x, z, R] of [[-2.2, -1.9, 1.05], [-2.2, 1.9, 1], [-2.6, 0, 0.9], [-0.2, -2.5, 0.65], [-0.1, 2.5, 0.65]]) drum(cx + x, cz + z, R, v.y, v.y + 1.2);
  const raise = r.raise; r.raise = function () { carve(this); return raise.call(this); };
  return r;
}

function carve(r) {
  const { m } = r; others(phone ? 8 : 12); tidy();
  // Rock all round, overhead and at the bottom.
  { const U = 96, W = 30, y = (j) => C.lo - 4 + (C.hi + 4 - C.lo) * j / W, rows = Array.from({ length: W + 1 }, (_, j) => Array.from({ length: U }, (_, i) => side((i + 0.3 * sin(j * 5 + i)) / U * PI * 2, y(j) + (j && j < W ? cos(i * 7 + j) * 1.3 : 0))));
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const k = (i + 1) % U; m.quad("rock", HUE[floor(chance(0, 4))], rows[j][k], rows[j][i], rows[j + 1][i], rows[j + 1][k]); }
    const nx = 42, nz = 30, P = (f, i, j) => { const x = C.x0 + (C.x1 - C.x0) * i / nx + sin(j * 5 + i * 3) * 1.2, z = C.z0 + (C.z1 - C.z0) * j / nz + cos(i * 7 + j) * 1.2; return V(x, f(x, z), z); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = HUE[floor(chance(0, 4))]; m.quad("rock", c, P(under, i, j + 1), P(under, i + 1, j + 1), P(under, i + 1, j), P(under, i, j)).quad("rock", c, P(over, i, j), P(over, i + 1, j), P(over, i + 1, j + 1), P(over, i, j + 1)); } }
  // The columns that hold it up.
  for (const [x, z, R] of PILLARS) { const n = R > 8 ? 16 : 11, W = 26, y = (j) => C.lo - 4 + (C.hi + 2 - C.lo) * j / W, ring = (j) => Array.from({ length: n }, (_, i) => { const a = (i + 0.35 * sin(j * 3 + x)) / n * PI * 2, h = y(j) + (j && j < W ? cos(i * 5 + j * 3) * 1.2 : 0); let q = R * (0.9 + 0.14 * lumps(a + x, h) + 0.75 * step(334, C.lo, h) + 0.95 * step(424, C.hi, h)); while (q > R * 0.62 && clear(x + sin(a) * q, h, z + cos(a) * q) < 0.4) q -= 0.8; return V(x + sin(a) * q, h, z + cos(a) * q); });
    let low = ring(0); for (let j = 1; j <= W; j++) { const up = ring(j); for (let i = 0; i < n; i++) { const k = (i + 1) % n; m.quad("rock", HUE[floor(chance(0, 4))], low[i], low[k], up[k], up[i]); } low = up; } }
  // Teeth, above and below, some as long as a church tower.
  const tooth = (x, z, R, h, y, way) => { for (let j = 0; j <= h; j += 4) if (clear(x, y + way * j, z) < R * (1 - j / h) + 0.5) return; if (PILLARS.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + R * 1.6)) return;
    m.at(x, y - way * 1.5, z, chance(0, 6), () => m.lathe("rock", HUE[floor(chance(0, 4))], 0, 0, 0, way < 0 ? [[0, -h], [R * 0.24, -h * 0.7], [R * 0.55, -h * 0.36], [R, -h * 0.1], [R * 1.9, 0.6]] : [[R * 2, 0], [R, h * 0.12], [R * 0.55, h * 0.4], [R * 0.25, h * 0.74], [0, h]], 8, { flat: true })); };
  for (let i = 0; i < 230; i++) { const x = chance(C.x0 + 14, C.x1 - 14), z = chance(C.z0 + 12, C.z1 - 12), big = i % 4 === 0; tooth(x, z, big ? chance(1.6, 4) : chance(0.5, 1.5), big ? chance(16, 58) : chance(4, 16), over(x, z), -1); if (i % 2) tooth(x + 5, z + 3, chance(0.7, 3), chance(3, 22), under(x + 5, z + 3), 1); }
  // Bridges the rock has left between one column and the next.
  for (const [a, b, y, sag] of [[0, 3, 414, 5], [3, 2, 398, 7], [2, 7, 384, 6], [7, 4, 408, 4], [0, 4, 432, 9], [2, 5, 374, 5], [1, 4, 372, 5]]) { const [x0, z0] = PILLARS[a], [x1, z1] = PILLARS[b], n = 14, q = (k) => V(x0 + (x1 - x0) * k, y - sag * (1 - (2 * k - 1) ** 2) * -1 - sag, z0 + (z1 - z0) * k); if (Array.from({ length: n + 1 }, (_, i) => q(i / n)).some((p) => clear(p.x, p.y, p.z) < 2.6)) continue; tube(m, Array.from({ length: n + 1 }, (_, i) => q(i / n)), (i) => 1.5 + 2.6 * (2 * i / n - 1) ** 2 + 0.35 * sin(i * 2.6), 8); }
  // Great bowls of fire on the walls and columns, so that anybody can see how far down it goes.
  for (let i = 0; i < 54; i++) { const y = 312 + 122 * ((i * 0.618034) % 1), a = i * 2.39996, post = i % 3 === 2 && PILLARS[floor(i / 3) % PILLARS.length]; let x, z, dx, dz; if (post) { const b = a * 1.7; dx = sin(b); dz = cos(b); x = post[0] + dx * (post[2] * 1.12 + 1.4); z = post[1] + dz * (post[2] * 1.12 + 1.4); } else { const q = side(a, y), l = hypot(q.x - MID.x, q.z - MID.z); dx = (MID.x - q.x) / l; dz = (MID.z - q.z) / l; x = q.x + dx * 2.6; z = q.z + dz * 2.6; }
    if (clear(x, y, z) < -0.5) continue; m.beam("rock", HUE[3], [x - dx * 6, y - 2.6, z - dz * 6], [x, y - 0.7, z], 1.5, 0.9).lathe("plain", IRON, x, y - 0.4, z, [[0.2, 0], [0.75, 0.35], [0.85, 0.5], [0.7, 0.45], [0, 0.4]], 10); r.flame(x, y + 0.75, z, 0.72, 0); r.lamp(x + dx * 3.5, y + 2, z + dz * 3.5, i % 5 === 4 ? 420 : 520, i % 5 === 4 ? [0.3, 0.75, 0.95] : [1, 0.6, 0.3]); }
  // Holes bored for the line.
  for (const [a, b, R] of SLEEVES) bore(m, a, b, R);
  for (const o of OTHERS) for (const e of [0, 1]) { const p = o.curve.getPointAt(e), t = o.curve.getTangentAt(e).multiplyScalar(e ? 1 : -1), q = p.clone().addScaledVector(t, 9); m.at(p.x, p.y - 0.7, p.z, atan2(-t.x, -t.z), () => { m.lathe("plain", 0x060505, 0, 0, 0, [[0, 0], [1.7, 0]], 4); for (const k of [-1, 1]) m.beam("timber", 0x7a6450, [k * 1.5, 0, 0], [k * 1.3, 3, 0], 0.3); m.beam("timber", 0x7a6450, [-1.7, 3, 0], [1.7, 3, 0], 0.34); m.quad("plain", 0x040404, V(-1.5, 0, -0.6), V(1.5, 0, -0.6), V(1.4, 3, -0.6), V(-1.4, 3, -0.6)); }); }
  const lampAt = (p, a, e, y, w, c = WARM) => { const x = p.x + cos(a) * e, z = p.z - sin(a) * e; m.beam("plain", IRON, [x, p.y - 0.4, z], [x, p.y + y, z], 0.07); m.box("gilt", 0x6a5a3a, x, p.y + y + 0.02, z, 0.24, 0.05, 0.24); r.flame(x, p.y + y + 0.2, z, 0.26, w, c); };
  // The line itself: two rails on sleepers, on trestles that go down into the dark.
  rails(m, line, 0, 1, floor(LONG / 1.35), true, (k) => abs(k - GAP) < GAPE); const step_ = 14 / LONG;
  for (let k = 0.012, i = 0; k < 1; k += step_, i++) { if (inRock(k, -3)) { const p = line.getPointAt(k), t = line.getTangentAt(k), a = atan2(t.x, t.z), e = i % 2 ? 1 : -1; m.at(p.x + cos(a) * e * 2.2, p.y + 1.3, p.z - sin(a) * e * 2.2, a - e * PI / 2, () => m.stand("torch")); r.flame(p.x + cos(a) * e * 1.78, p.y + 2.1, p.z - sin(a) * e * 1.78, 0.24, 34, WARM); continue; } const p = line.getPointAt(k), t = line.getTangentAt(k); if (abs(k - GAP) * LONG > 9) trestle(m, p, atan2(t.x, t.z), true); if (i % 3 === 1 && abs(k - STOP) * LONG > 9 && k > BURST) lampAt(p, atan2(t.x, t.z), i % 2 ? 0.95 : -0.95, 1.5, 22); }
  for (const o of OTHERS) { rails(m, o.curve, 0, 1, floor(o.long / (phone ? 3.4 : 2.6)), false); for (let d = 9, i = 0; d < o.long - 6; d += phone ? 22 : 17, i++) { const p = o.curve.getPointAt(d / o.long), t = o.curve.getTangentAt(d / o.long), a = atan2(t.x, t.z); if (hypot(p.x - DEN.x, p.z - DEN.z) > 52) trestle(m, p, a, false); lampAt(p, a, i % 2 ? 0.95 : -0.95, 1.5, i % 2 ? 20 : 0, i % 7 === 3 ? BLUE : WARM); } }
  doors(r, m);
  platform(r, m); vault(r, m); lair(r, m);
  // Pale light from crystal, and from the water at the bottom.
  for (const [x, z, R] of PILLARS) for (const y of [318, 352, 386, 416]) { const a = chance(0, 6.28), q = R * 1.35 + 0.6; r.lamp(x + sin(a) * (q + 2), y, z + cos(a) * (q + 2), 120, BLUE); m.at(x + sin(a) * R * 0.85, y, z + cos(a) * R * 0.85, a, () => cluster(m, 1.5), 1, 1.1); }
  for (let i = 0; i < 16; i++) { const x = chance(C.x0 + 25, C.x1 - 25), z = chance(C.z0 + 20, C.z1 - 20), y = max(POOL, under(x, z)); r.lamp(x, y + 3, z, 90, [0.2, 0.62, 0.8]); m.at(x, y - 0.4, z, 0, () => cluster(m, 1.8)); }
  machinery(r);
}
const cluster = (m, k) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.18 * sqrt(i) * 1.6 * k, h = chance(0.7, 2.3) * (1 - i * 0.05) * k; m.at(sin(a) * q, 0, cos(a) * q, a, () => m.lathe("gilt", [0x5a9ad8, 0x7ab8f0, 0x4a7ac0][i % 3], 0, 0, 0, [[0.16 * k, 0], [0.18 * k, h * 0.75], [0, h]], 6, { flat: true }), 1, 0.12 * sqrt(i)); } };
// A crooked pipe of rock along some points, seen from without.
function tube(m, points, size, n) { let was; points.forEach((p, i) => { const t = (points[i + 1] ?? p).clone().sub(points[i - 1] ?? p).normalize(), s = V(t.z, 0, -t.x).normalize(), u = V(0, 1, 0), now = Array.from({ length: n }, (_, j) => { const a = j / n * PI * 2, q = size(i) * (1 + 0.18 * sin(j * 2.3 + i * 1.7)); return p.clone().addScaledVector(s, cos(a) * q).addScaledVector(u, sin(a) * q); }); if (was) for (let j = 0; j < n; j++) { const k = (j + 1) % n; m.quad("rock", HUE[(i + j) % 4], was[j], now[j], now[k], was[k]); } was = now; }); }
// A tunnel: rock inside and out, with timbers every so often.
function bore(m, from, to, R) {
  const n = max(4, Math.round((to - from) * LONG / 3)), w = 11; let was;
  for (let i = 0; i <= n; i++) {
    const k = from + (to - from) * i / n, p = line.getPointAt(k), t = line.getTangentAt(k), s = V(t.z, 0, -t.x).normalize(), end = i === 0 || i === n, ring = (q, low) => Array.from({ length: w }, (_, j) => { const a = j / w * PI * 2, l = q * (1 + 0.13 * sin(j * 2.9 + i * 2.1) + 0.07 * sin(i * 4.3 + j)); return p.clone().addScaledVector(s, cos(a) * l).add(V(0, max(low, 1.35 + sin(a) * l * 1.02), 0)).addScaledVector(t, end ? 0.7 * sin(j * 3.1) : 0); });
    const now = [ring(R, -0.5), ring(R + 1.3 + 0.7 * sin(i * 1.9) ** 2, -9)];
    if (was) for (let j = 0; j < w; j++) { const l = (j + 1) % w; m.quad("rock", HUE[(i * 3 + j) % 4], was[0][l], now[0][l], now[0][j], was[0][j]).quad("rock", HUE[(i + j) % 4], was[1][j], now[1][j], now[1][l], was[1][l]); }
    if (end) for (let j = 0; j < w; j++) { const l = (j + 1) % w, q = [now[0][j], now[1][j], now[1][l], now[0][l]]; m.quad("rock", HUE[j % 4], ...(i ? q : q.reverse())); }
    if (i % 4 === 2) { const q = (e, y) => [p.x + s.x * e, p.y + y, p.z + s.z * e]; for (const e of [-1, 1]) m.beam("timber", 0x7a6450, q(e * R * 0.8, -0.5), q(e * R * 0.72, 3.1), 0.24); m.beam("timber", 0x7a6450, q(-R * 0.85, 3.1), q(R * 0.85, 3.1), 0.28); }
    was = now;
  }
}
// Two rails, what they lie on, and sleepers. `gap` tells where there are none.
function rails(m, curve, from, to, n, fine, gap) {
  let was; for (let i = 0; i <= n; i++) {
    const k = from + (to - from) * i / n, p = curve.getPointAt(min(k, 1)), t = curve.getTangentAt(min(k, 1)), a = atan2(t.x, t.z), sx = cos(a), sz = -sin(a), q = (e, y) => V(p.x + sx * e, p.y + y, p.z + sz * e), now = [];
    for (const [e, w, y, h] of [[-0.36, 0.035, -0.02, 0.1], [0.36, 0.035, -0.02, 0.1], [-0.52, 0.07, -0.21, 0.2], [0.52, 0.07, -0.21, 0.2]]) now.push([q(e - w, y - h), q(e - w, y), q(e + w, y), q(e + w, y - h)]);
    if (was && !gap?.(k)) { now.forEach((b, j) => { const c = was[j], mat = j < 2 ? "gilt" : "timber", hue = j < 2 ? 0x9a948e : 0x8a7058; for (let l = 0; l < 3; l++) m.quad(mat, hue, c[l], b[l], b[l + 1], c[l + 1]); if (j > 1) m.quad(mat, hue, c[3], b[3], b[0], c[0]); });
      const pitch = -Math.asin(clamp(t.y, -1, 1)); for (let j = fine ? 0 : 1; j < 2; j++) m.at(p.x - t.x * j * 0.66, p.y - 0.13 - t.y * j * 0.66, p.z - t.z * j * 0.66, a, () => m.box("timber", (i + j) % 5 ? 0x9a8068 : 0x7a6450, 0, 0, 0, 1.4, 0.09, 0.2, "d"), 1, pitch, (i * 7 % 5 - 2) * 0.012); }
    was = now;
  }
}
// Legs down to the floor, unless something runs beneath; then only what will hold for now.
function trestle(m, p, a, main) {
  const sx = cos(a), sz = -sin(a), q = (e, y) => [p.x + sx * e, y, p.z + sz * e], top = p.y - 0.4, wood = [0x7a6450, 0x6a5644, 0x84705a]; let low = max(under(p.x, p.z) - 1, POOL - 2), y = top - 3;
  const inside = PILLARS.find(([x, z, R]) => hypot(p.x - x, p.z - z) < R + 10), other = (y) => clear(p.x, y, p.z) < -0.6; for (; y > low; y -= 2.2) if (other(y)) break;
  if (inside) { const [x, z, R] = inside, d = hypot(x - p.x, z - p.z), ux = (x - p.x) / d, uz = (z - p.z) / d, far = d - R * 0.72; for (const e of [-0.45, 0.45]) { const ox = -uz * e * 1.4, oz = ux * e * 1.4; m.beam("timber", wood[0], [p.x - ux * 0.7 + ox, top, p.z - uz * 0.7 + oz], [p.x + ux * far + ox, top, p.z + uz * far + oz], 0.26); m.beam("timber", wood[1], [p.x + ox, top - 0.1, p.z + oz], [p.x + ux * far + ox, top - far * 0.85, p.z + uz * far + oz], 0.22); } return; }
  if (y > low) { for (const e of [-1, 1]) m.beam("timber", wood[1], q(e * 0.5, top), q(-e * 0.5, top - 1.5), 0.16); m.beam("timber", wood[0], q(-0.8, top - 1.5), q(0.8, top - 1.5), 0.18); return; }
  const h = top - low, wide = (d) => 0.5 + d * (main ? 0.055 : 0.04), n = max(1, Math.round(h / (main ? 5.5 : 8))); for (const e of [-1, 1]) m.beam("timber", wood[2], q(e * 0.5, top), q(e * wide(h), low), main ? 0.3 : 0.24);
  for (let i = 1; i <= n; i++) { const d = h * i / n, b = h * (i - 1) / n; m.beam("timber", wood[0], q(-wide(d), top - d), q(wide(d), top - d), 0.18); m.beam("timber", wood[1], q((i % 2 ? -1 : 1) * wide(d), top - d), q((i % 2 ? 1 : -1) * wide(b), top - b), 0.13); }
}
// Other people's vaults: doors of iron in the columns and the walls, wherever the line comes by.
function doors(r, m) {
  let n = 0, last = -99; const put = (p, dx, dz, back, k) => { const face = atan2(-dx, -dz), x = p.x + dx * 4.1, z = p.z + dz * 4.1; if (clear(x + dx * 1.5, p.y + 1.2, z + dz * 1.5) < 0.2) return false;
    m.at(x, p.y - 0.2, z, face, () => { m.slab("rubble", 0x9a958c, -1.9, 1.9, -1.4, 3.8, -0.8, 0, "b").slab("rock", 0x8a8682, -1.7, 1.7, -2.2, 3.5, -back, -0.8, "b").slab("wall", 0xb0a89c, -1.6, 1.6, -0.25, 0, 0, 1.7, "b").slab("wall", 0xb0a89c, -2.05, 2.05, 3.5, 3.8, 0, 0.25, "b"); for (const e of [-1, 1]) { m.slab("wall", 0xa8a094, e * 1.72 - 0.22, e * 1.72 + 0.22, 0, 3.5, 0, 0.22, "db"); m.beam("timber", 0x7a6450, [e * 1.4, -0.3, 1.5], [e * 1.4, -2.6, -0.2], 0.2); } m.at(0, 0.05, 0.02, 0, () => vaultDoor(m, 1)); m.at(1.72, 1.5, 0.24, 0, () => m.stand("torch")); });
    const fx = x + cos(face) * 1.72 + sin(face) * 0.66, fz = z - sin(face) * 1.72 + cos(face) * 0.66; r.flame(fx, p.y + 2.05, fz, 0.24, 60, n % 6 === 5 ? [0.55, 0.8, 1] : WARM); n++; return true; };
  for (let i = 90; i < DOTS.length; i += 3) { const k = i / 1200, p = DOTS[i], t = line.getTangentAt(k), d = i / 1200 * LONG; if (d - last < 12 || inRock(k, 4) || abs(k - STOP) * LONG < 16 || abs(k - GAP) * LONG < 10 || hypot(p.x - DEN.x, p.z - DEN.z) < 26) continue;
    const post = PILLARS.find(([x, z, R]) => hypot(p.x - x, p.z - z) < R + 11); if (post) { const l = hypot(post[0] - p.x, post[1] - p.z), dx = (post[0] - p.x) / l, dz = (post[1] - p.z) / l; if (abs(dx * t.x + dz * t.z) < 0.35 && put(p, dx, dz, l - 4.1 - post[2] * 0.6)) last = d + 3; continue; }
    const a = atan2(pow((p.x - MID.x) / MID.a, 1 / 0.56), pow((p.z - MID.z) / MID.b, 1 / 0.56)), q = side(a, p.y), l = hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / l, dz = (q.z - p.z) / l; if (l > 5 && l < 17 && abs(dx * t.x + dz * t.z) < 0.4 && put(p, dx, dz, l - 2)) last = d; }
}
function vaultDoor(m, s = 1) {
  m.at(0, 0, 0.12, 0, () => m.stand("vault-door"), s);
}
// Where the carts wait, in a room of its own cut out of the rock, and the way back up.
function platform(r, m) {
  const s = START, z = s.z, way = { at: -111, y: s.y - 0.9, w: 3.8, h: 4.6, deep: 0.9, arch: true };
  m.chamber("rock", 0x8a8682, -330, -299, -115.5, z + 4.1, s.y - 0.9, s.y + 6.4, { w: [way], e: [way] }); m.slab("rock", 0x7a7672, -330, -299, s.y - 1.1, s.y - 0.55, -115.5, z + 4.1, "dlrbf").slab("rock", 0x7a7672, -330, -299, s.y + 6.2, s.y + 6.6, -115.5, z + 4.1, "ulrbf");
  m.slab("rock", 0x8a8682, -331, -298, s.y - 5, s.y + 8, -117, -116.4, "f").slab("rock", 0x7a7672, -331, -298, s.y - 5, s.y - 4.9, -117, z + 5, "ulrbf").slab("rock", 0x8a8682, -331, -298, s.y + 7.9, s.y + 8, -117, z + 5, "dlrbf");
  m.slab("floor", 0xb0a89c, -322, -306, s.y - 0.5, s.y, z - 2.3, z + 4.1, "").slab("rubble", 0x9a948a, -323, -305, s.y - 1, s.y + 5.4, z + 4.1, z + 5.1, "u");
  m.at(s.x, s.y, z + 4.1, PI, () => { m.box("plain", 0x33302e, 0, 1.5, 0.05, 1.8, 3, 0.1); for (const y of [0.3, 1.2, 2.1]) m.box("plain", 0x1f1c1b, 0, y, 0.12, 1.76, 0.14, 0.05); for (const e of [-1, 1]) m.box("wall", 0xc8c0b4, e * 1.15, 1.6, 0.08, 0.5, 3.2, 0.3); m.box("wall", 0xc8c0b4, 0, 3.3, 0.08, 2.9, 0.5, 0.34); });
  for (const x of [s.x - 2.6, s.x + 2.6, s.x - 7, s.x + 7]) { m.at(x, s.y + 1.5, z + 4.05, PI, () => m.stand("torch")); r.flame(x, s.y + 2.3, z + 3.63, 0.24, 20, WARM); }
  for (let i = 0; i < 9; i++) m.beam("plain", IRON, [-321.6, s.y, z + 3.7 - i * 0.7], [-321.6, s.y + 1.05, z + 3.7 - i * 0.7], 0.05); m.beam("plain", IRON, [-321.6, s.y + 1.05, z + 3.9], [-321.6, s.y + 1.05, z - 2.1], 0.06); m.at(-308.4, s.y, z + 2.6, 0.4, () => m.stand("money-bag")).at(-307.6, s.y, z + 3.1, 2, () => m.stand("money-bag"), 0.9).at(-309.3, s.y, z + 3.3, 0.1, () => m.stand("silver-ingots")).at(-319.8, s.y, z + 2.8, 0.4, () => goods.barrel(m));
}
// The far end of the visit: a ledge beside the line, and one vault.
function vault(r, m) {
  const v = VAULT, cx = v.x - 4.4, cz = v.z; m.slab("floor", 0xb0a89c, -414, -403.4, v.y - 0.6, v.y, cz - 7, cz + 7, "l").slab("rock", 0x7a7672, -416, -404, v.y - 12, v.y - 0.6, cz - 6.6, cz + 6.6, "ul"); for (const z of [cz - 7.5, cz + 7.5]) m.slab("rubble", 0x8a857c, -414.2, -403.2, v.y - 1.6, v.y + 0.7, z - 0.5, z + 0.5, "d");
  const open = [{ at: cz, y: v.y, w: 2.6, h: 2.9, deep: 0.6, arch: true }]; m.chamber("wall", 0xb8a88c, cx - 3.4, cx + 3.4, cz - 3.2, cz + 3.2, v.y, v.y + 4, { e: open }); m.slab("floor", 0xa89c88, cx - 3.6, cx + 4.6, v.y - 0.3, v.y, cz - 3.4, cz + 3.4, "dlrbf").slab("wall", 0x9a8c78, cx - 3.4, cx + 3.4, v.y + 4, v.y + 4.2, cz - 3.2, cz + 3.2, "ulrbf");
  m.wall("rubble", 0xa09a90, [-414.2, cz - 7], [-414.2, cz + 7], v.y - 1.5, v.y + 6.5, [{ at: 7, y: v.y, w: 2.6, h: 2.9, deep: 0.4, arch: true }]); m.slab("rock", 0x7a7672, -429, -414.3, v.y - 12, v.y + 7.4, cz - 7.4, cz + 7.4, "lr"); for (let i = 0; i < 16; i++) m.at(-415 - chance(0, 2), v.y + chance(4.5, 8), cz - 8 + i * 1.07, chance(0, 6), () => m.lathe("rock", HUE[i % 4], 0, 0, 0, [[0, -1.6], [chance(0.9, 1.5), -0.5], [chance(1, 1.7), 0.7], [0, 2]], 7, { flat: true }));
  for (const e of [-1, 1]) { const z = cz + e * 2.7; m.at(-414.15, v.y + 1.5, z, PI / 2, () => m.stand("torch")); r.flame(-413.73, v.y + 2.3, z, 0.24, 26, WARM); for (const k of [4.6, 6.2]) m.at(-414.1, v.y, cz + e * k, PI / 2, () => m.slab("wall", 0xb8b0a4, -0.3, 0.3, 0, 5.6, 0, 0.3, "b")); m.at(-409, v.y, cz + e * 6.2, e, () => m.stand("knight")); drum(-409, cz + e * 6.2, 0.4, v.y, v.y + 2); }
  m.at(-414.1, v.y + 4.6, cz, PI / 2, () => m.box("gilt", 0x8a6428, 0, 0, 0.04, 1.5, 0.62, 0.08).box("cloth", 0x24201c, 0, 0, 0.09, 1.36, 0.5, 0.02));
  // Galleons in heaps, gold in bars, silver, and sacks that would not close.
  const put = (kind, x, y, z, a, k = 1) => m.at(cx + x, v.y + y, cz + z, a, () => m.stand(kind), k);
  put("coin-heap", -2.2, 0, -1.9, 0.4, 1.35); put("coin-heap", -2.2, 0, 1.9, 2.2, 1.28); put("coin-heap", -2.6, 0, 0, 4, 1.15); put("coin-heap", -0.2, 0, -2.55, 1, 0.72); put("coin-heap", 0.9, 0, 2.6, 3, 0.55); put("coin-heap", -3, 0, -0.95, 5, 0.9); put("coin-heap", -3, 0, 1, 0.9, 0.85);
  for (const [x, z, a, k] of [[-0.9, 2.6, 0.1, 1], [0.05, 2.75, 0.06, 1], [-0.5, 2.7, 0.08, 1], [-1.15, -2.7, 3.1, 1]]) put("gold-bars", x, x === -0.5 ? 0.39 : 0, z, a, k); put("gold-bars", 1.5, 0, -2.7, 0.2, 0.9);
  for (const [x, z, a, k] of [[-1, -0.95, 1.4, 1], [-0.95, 1.05, 1.9, 1.05], [0.75, -2.5, 0.5, 0.9], [2.1, 2.6, 2.9, 0.85], [-1.5, 0.25, 1.6, 0.8]]) put("money-bag", x, 0, z, a, k);
  for (const [x, y, z, a] of [[2.2, 0, -2.6, 0.1], [2.2, 0.21, -2.62, 0.25], [2.85, 0, -2.65, -0.15], [2.5, 0.21, -2.6, 0.02], [1.5, 0, 2.75, 0.3], [2.5, 0.42, -2.6, 1.3]]) put("silver-ingots", x, y, z, a);
  // Shelves along the back, sagging under more of the same.
  for (const y of [1.75, 2.75]) { m.slab("timber", 0x8a7058, cx - 3.35, cx - 2.75, v.y + y, v.y + y + 0.08, cz - 3.1, cz + 3.1, "l"); for (const z of [-3, -1, 1, 3]) m.beam("timber", 0x7a6450, [cx - 3.38, v.y + y - 0.4, cz + z], [cx - 2.8, v.y + y, cz + z], 0.09); for (let i = 0; i < 7; i++) put(["gold-bars", "silver-ingots", "coin-heap", "goblet", "money-bag", "gold-bars", "coin-heap"][(i + (y > 2 ? 3 : 0)) % 7], -3.05, y + 0.08, -2.7 + i * 0.9, PI / 2 + chance(-0.2, 0.2), { goblet: 1.7, "coin-heap": 0.32, "gold-bars": 0.62, "money-bag": 0.62, "silver-ingots": 1 }[["gold-bars", "silver-ingots", "coin-heap", "goblet", "money-bag", "gold-bars", "coin-heap"][(i + (y > 2 ? 3 : 0)) % 7]]); }
  // What has rolled away over the flags.
  for (let i = 0; i < 260; i++) { const x = chance(-3.2, 2.6), z = chance(-3, 3); if (abs(z) < 0.7 && x > -0.6 && i % 5) continue; m.at(cx + x, v.y + 0.008, cz + z, chance(0, 6), () => m.tube("gilt", new T.Color(i % 5 ? GOLD : 0xc8ccd0).multiplyScalar(chance(0.7, 1.25)).getHex(), 0, 0, 0, 0.042, 0.01, 7), 1, chance(-0.12, 0.12)); }
  r.lamp(cx + 0.6, v.y + 3, cz, 17, [1, 0.76, 0.42]).lamp(cx - 1.4, v.y + 2.2, cz, 9, [1, 0.74, 0.36]).lamp(-409, v.y + 4, cz, 24, WARM); m.at(cx + 0.6, v.y + 4, cz, 0, () => m.beam("plain", IRON, [0, 0, 0], [0, -0.9, 0], 0.04)); r.flame(cx + 0.6, v.y + 3, cz, 0.2);
}
// Where the dragon is kept: burnt rock, bones, chains as thick as a leg.
function lair(r, m) {
  const link = (x, y, z, a, k) => m.at(x, y, z, a, () => { for (const [u, w, h, d] of [[-0.13, 0.07, 0.07, 0.5], [0.13, 0.07, 0.07, 0.5]]) m.box("plain", 0x3a3634, u, 0, 0, w, h, d); for (const e of [-1, 1]) m.box("plain", 0x3a3634, 0, 0, e * 0.24, 0.3, 0.07, 0.07); }, 1.4, 0, k ? PI / 2 : 0.1);
  for (const [a, b] of [[[-416, 313, -128], [-404.5, 309.3, -133.6]], [[-409, 312, -118], [-403, 309.3, -132]]]) { const n = 26, p = V(...a), q = V(...b), f = atan2(q.x - p.x, q.z - p.z); for (let i = 0; i <= n; i++) { const t = i / n, w = p.clone().lerp(q, t); link(w.x, max(under(w.x, w.z) + 0.12, w.y - 5 * t * (1 - t)), w.z, f, i % 2); } m.at(...a, f, () => m.lathe("plain", 0x33302e, 0, 0, 0, [[0.7, -4.5], [0.5, 0.4], [0, 0.5]], 8)); }
  for (let i = 0; i < 26; i++) { const a = chance(0, 6.28), q = chance(8, 13), x = DEN.x + sin(a) * q, z = DEN.z + cos(a) * q, l = chance(0.5, 1.5), b = chance(0, 6.28), y = DEN.y + 0.1; m.beam("wall", 0xd8ccb0, [x, y, z], [x + sin(b) * l, y + chance(0, 0.3), z + cos(b) * l], 0.1); if (i % 5 === 0) m.ball("wall", 0xd8ccb0, x + 0.6, y + 0.14, z, 0.36, 0.3, 0.44); }
  r.lamp(DEN.x + 8, DEN.y + 9, DEN.z - 4, 150, FIRE).lamp(DEN.x - 6, DEN.y + 6, DEN.z + 8, 60, FIRE);
}

function machinery(r) {
  const extra = (o) => (r.extras.push(o), o), solid = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
  // The cart, built by goblins for goblins.
  cart = extra(new T.Group()); cart.name = "Goblin cart"; { const iron = solid(0x4a4642, { metalness: 0.35 }), wood = solid(0x6a4630), brass = solid(0xb98a34, { metalness: 0.6, roughness: 0.35 }), box = (mat, x, y, z, w, h, d, rx = 0, rz = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); cart.add(o); return o; };
    box(wood, 0, 0.3, 0, 0.92, 0.07, 1.9); for (const e of [-1, 1]) { for (let j = 0; j < 3; j++) box(wood, e * (0.47 + j * 0.03), 0.42 + j * 0.17, 0, 0.05, 0.16, 1.9, 0, -e * 0.16); box(iron, e * 0.55, 0.88, 0, 0.06, 0.05, 1.98); for (const z of [-0.8, 0, 0.8]) box(iron, e * 0.53, 0.58, z, 0.05, 0.6, 0.08, 0, -e * 0.16); }
    for (const e of [-1, 1]) { for (let j = 0; j < 3; j++) box(wood, 0, 0.42 + j * 0.17, e * (0.95 + j * 0.03), 0.98 + j * 0.05, 0.16, 0.05, e * 0.16); box(iron, 0, 0.88, e * 1.03, 1.14, 0.05, 0.06); } box(wood, 0, 0.55, -0.35, 0.86, 0.06, 0.34); box(wood, 0, 0.5, 0.55, 0.8, 0.06, 0.3); box(brass, 0, 0.72, 1.08, 0.24, 0.24, 0.05);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const w = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.08, 16).rotateZ(PI / 2), iron); w.position.set(a * 0.36, 0.15, b * 0.62); cart.add(w); (cart.wheels ??= []).push(w); }
    const lamp = new T.Mesh(new T.CylinderGeometry(0.035, 0.045, 0.11, 8), new T.MeshBasicMaterial({ color: 0xffc070 })); lamp.position.set(0.42, 1.17, 1); cart.add(lamp); box(iron, 0.42, 1, 1.02, 0.03, 0.26, 0.03); box(brass, 0.42, 1.1, 1, 0.13, 0.02, 0.13); box(brass, 0.42, 1.25, 1, 0.14, 0.025, 0.14); for (const a of [-1, 1]) for (const b of [-1, 1]) box(brass, 0.42 + a * 0.055, 1.17, 1 + b * 0.055, 0.012, 0.14, 0.012); }
  // The owner's own models, once they have come, in place of the drawings.
  const wears = (to, kind, y, turn = 0) => { const rough = [...to.children], whole = figure(r, kind, 0, y, 0, -1), stand = whole.parent; r.extras.splice(r.extras.indexOf(stand), 1); stand.rotation.y = turn; to.add(stand); let on = false; r.updates.push(() => { if (!on && whole.children.length) { on = true; for (const o of rough) if (!o.keep) o.visible = false; } }); return stand; };
  for (const o of cart.children) if (o.position.x > 0.35 && o.position.y > 0.95) o.keep = true; wears(cart, "mine-cart", 0);
  let driver, asked = false;
  // The door of the vault. It has no lock and no handle: it knows a goblin's finger, and melts from under it.
  const leaf = extra(new T.Group()), bar = gate(wall(-414.6, VAULT.z, 0.5, 2.6, VAULT.y - 1, VAULT.y + 3, 0)), melt = { value: 0 }, trace = { value: 0 }, touch = { value: V(-414, VAULT.y + 1.3, VAULT.z) };
  leaf.position.set(-414.15, VAULT.y, VAULT.z - 1.3); leaf.name = "Vault leaf"; const face = wears(leaf, "vault-door", 0.02, PI / 2); face.position.z = 1.3; let spelled = false;
  const enchant = () => face.traverse((o) => { if (!o.isMesh || !o.material.isShaderMaterial) return; spelled = true; const was = o.material; o.material = new T.ShaderMaterial({ name: "Vault door", defines: was.defines, uniforms: { ...was.uniforms, melt, trace, touch }, vertexShader: was.vertexShader, side: T.DoubleSide, fragmentShader: "uniform float melt,trace;uniform vec3 touch;float h_(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n_(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h_(i),h_(i+vec2(1,0)),f.x),mix(h_(i+vec2(0,1)),h_(i+vec2(1,1)),f.x),f.y);}\n" + was.fragmentShader.replace(" gl_FragColor=vec4(o,1.);", ` vec2 q_=vAt.zy-touch.zy;float r_=length(q_)+.34*(n_(q_*5.)-.5)+.16*(n_(q_*17.)-.5),e_=r_-melt*2.3;if(melt>0.&&e_<0.)discard;
 float a_=atan(q_.y,q_.x),line_=0.;
 // Down the middle where the finger has been, then out along the bolts, and round.
 line_+=smoothstep(.06,.0,abs(q_.x+.03*sin(q_.y*9.)))*step(-trace*1.3+.55,q_.y)*step(q_.y,.62);
 float s_=clamp(trace*2.-1.,0.,1.);line_+=smoothstep(.055,0.,abs(fract(a_/6.2832*8.)-.5)*r_*.8)*step(r_,s_*1.3)*step(.3,r_);line_+=smoothstep(.05,0.,abs(length(q_)-.82))*step(abs(a_)/3.1416,s_);
 float glow_=line_*(.75+.25*sin(clock*22.+r_*20.))+(melt>0.?exp(-e_*9.)*1.5:0.);o=o*(1.-.68*smoothstep(0.,.5,trace))+vec3(1.,.66,.2)*glow_*step(.001,trace);
 gl_FragColor=vec4(o,1.);`) }); });
  // Iron behind it, to the edges of the arch, which goes the same way.
  { const w = 1.42, s = new T.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, 1.1); s.quadraticCurveTo(w, 2.3, 0, 3); s.quadraticCurveTo(-w, 2.3, -w, 1.1); const o = extra(new T.Mesh(new T.ShapeGeometry(s, 8), new T.ShaderMaterial({ uniforms: { melt, touch }, vertexShader: "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}", fragmentShader: `uniform float melt;uniform vec3 touch;varying vec3 w;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 q=w.zy-touch.zy;float e=length(q)+.34*(n(q*5.)-.5)+.16*(n(q*17.)-.5)-melt*2.3;if(melt>0.&&e<0.)discard;vec2 r=fract(w.zy*2.5)-.5;vec3 c=vec3(.052,.046,.042)*(.8+.4*n(w.zy*9.))+.05*smoothstep(.13,.1,length(r))*(1.+r.y*4.);gl_FragColor=vec4(c+vec3(1.,.66,.2)*(melt>0.?exp(-e*9.)*1.5:0.),1.);
    #include <colorspace_fragment>
    }` }))); o.position.set(-414.32, VAULT.y, VAULT.z); o.rotation.y = PI / 2; r.updates.push(() => { o.visible = melt.value < 1; }); }
  // Water that comes down across the line and washes away every enchantment.
  const f = line.getPointAt(FALL), t = line.getTangentAt(FALL), sheet = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { clock }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `uniform float clock;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){float a=n(vec2(u.x*46.,u.y*5.+clock*3.2)),b=n(vec2(u.x*17.+3.,u.y*3.+clock*2.4));float k=smoothstep(.35,.95,a*.6+b*.55);float e=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);gl_FragColor=vec4(mix(vec3(.12,.24,.34),vec3(.72,.86,.95),k),(.3+.55*k)*e);
    #include <colorspace_fragment>
    }` }), fall = extra(new T.Mesh(new T.CylinderGeometry(3.4, 4.2, 64, 24, 1, true, -0.9, 1.8), sheet)); fall.position.set(f.x + t.x * 3.4, 334, f.z + t.z * 3.4); fall.rotation.y = atan2(-t.x, -t.z); fall.renderOrder = 6; fall.name = "Thief’s Downfall";
  { const far = extra(new T.Mesh(new T.CylinderGeometry(5, 8, 110, 20, 1, true, -0.8, 1.6), sheet)); far.position.set(-216, 358, -236); far.rotation.y = -0.9; far.renderOrder = 5; }
  // Still water in the low places.
  const pool = extra(new T.Mesh(new T.PlaneGeometry(C.x1 - C.x0, C.z1 - C.z0).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { clock }, vertexShader: "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}", fragmentShader: `uniform float clock;varying vec3 w;void main(){float l=distance(cameraPosition,w);vec3 v=(cameraPosition-w)/l;vec2 q=w.xz;float a=sin(q.x*3.1+clock*1.1)+sin(q.y*4.3-clock*.9)+sin((q.x+q.y)*2.2+clock*.7);float g=pow(max(0.,a*.33),6.)*exp(-l*.02);float f=pow(1.-max(0.,v.y),3.);vec3 c=vec3(.004,.02,.028)+vec3(.014,.05,.066)*f+vec3(.3,.42,.45)*g*(.06+.5*f);gl_FragColor=vec4(mix(c,vec3(.03,.075,.11),1.-exp(-l/165.)),1.);
    #include <colorspace_fragment>
    }` }))); pool.position.set(MID.x, POOL, MID.z);
  // Other carts, on other errands.
  const glow = new T.SpriteMaterial({ map: glowTexture(), color: 0xffa04a, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), wood = solid(0x4a3222), lit = new T.MeshBasicMaterial({ color: 0xffc070 }), traffic = OTHERS.slice(0, phone ? 3 : 5).map((o, i) => { const g = extra(new T.Group()), put = (mat, x, y, z, w, h, d) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); g.add(b); }; put(wood, 0, 0.55, 0, 1.1, 0.62, 2); put(wood, 0, 1.05, 0.3, 0.42, 0.55, 0.36); put(wood, 0, 1.45, 0.3, 0.26, 0.28, 0.26); put(lit, 0, 1.15, 1, 0.12, 0.2, 0.12); const s = new T.Sprite(glow); s.scale.setScalar(3.2); s.position.set(0, 1.15, 1.1); g.add(s); return { g, o, at: o.long * (0.2 + 0.23 * i), way: i % 2 ? 1 : -1, v: 9 + i }; });
  // Bats, asleep over the mouth of the first tunnel until something comes out of it.
  const N = phone ? 46 : 90, wing = new T.BufferGeometry(); wing.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.14, 0.52, 0, -0.1, 0, 0, 0.16, 0.52, 0, -0.1, 0.34, 0, 0.16, 0, 0, 0.16, -0.52, 0, -0.1, 0, 0, -0.14, 0, 0, 0.16, -0.34, 0, 0.16, -0.52, 0, -0.1], 3));
  const bats = extra(new T.InstancedMesh(wing, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { clock }, vertexShader: "uniform float clock;void main(){vec3 p=position;float i=float(gl_InstanceID);p.y+=abs(p.x)*sin(clock*(19.+mod(i,5.))+i*2.4)*1.1;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}", fragmentShader: "void main(){gl_FragColor=vec4(.012,.01,.013,1.);}" }), N)); bats.frustumCulled = false; bats.visible = false; const wild = Array.from({ length: N }, () => ({ o: V(random() * 5 - 2.5, random() * 3, random() * 4 - 2), v: V(random() - 0.5, random() * 0.6 - 0.1, random() - 0.5), s: random() * 6 })), lift = new T.Object3D(); let flown = -99;
  // The rail that goes, and what takes it.
  const stones = Array.from({ length: 7 }, (_, i) => { const o = extra(new T.Mesh(new T.IcosahedronGeometry(i ? 0.5 + 0.12 * i : 1.5, 0).scale(1, 0.8 + 0.1 * (i % 3), 1.2), solid(0x3a3632, { flatShading: true, roughness: 0.95 }))); o.visible = false; return o; }), span = extra(new T.Group()), broke = line.getPointAt(GAP); span.name = "Broken rail"; let fell = -99;
  // The dragon at the bottom: scales like old bronze and embers, half blind from the dark, chained by the leg, and not asleep.
  const regard = { value: V(0, 0, 0) }, hot = { value: 0 }, beast = flock("dragon", { room: 1, key: "vault dragon", own: true, near: [40], far: 140, dark: 1, material: { side: T.DoubleSide, roughness: 0.5, metalness: 0.15 }, uniforms: { regard, bow: { value: 0 } }, vertex: "attribute float jaw;attribute float turn;uniform vec3 regard;uniform float bow;\n", rest: turnHead,
    fragment: "float grey_=dot(diffuseColor.rgb,vec3(.33)),k_=smoothstep(.0,.34,grey_);diffuseColor.rgb=mix(vec3(.035,.013,.012),vec3(.27,.105,.05),k_)*(.55+.75*k_)+vec3(.006,.002,.001);",
    prepare({ meta, shapes }) { const { rig } = meta, jaw = [], turn = []; rig.forEach((_, i) => { let k = i, mouth = 0, hold = 0; while (k >= 0) { const n = rig[k][0]; if (n.startsWith("Bone_024")) mouth = 1; hold = max(hold, n.startsWith("head_022") || n.startsWith("IK_Auge") ? 1 : n.startsWith("ACT_neck_1") ? 0.72 : n.startsWith("ACT_neck_2") ? 0.4 : n.startsWith("ACT_neck_3") ? 0.12 : 0); k = rig[k][1]; } jaw[i] = mouth; turn[i] = hold; }); for (const g of shapes) { const { joint, weight } = g.attributes, out = [new Float32Array(joint.count), new Float32Array(joint.count)]; for (let i = 0; i < joint.count; i++) for (let k = 0; k < 4; k++) { const j = joint.getComponent(i, k), w = weight.getComponent(i, k); out[0][i] += jaw[j] * w; out[1][i] += turn[j] * w; } g.setAttribute("jaw", new T.BufferAttribute(out[0], 1)); g.setAttribute("turn", new T.BufferAttribute(out[1], 1)); } } });
  const act = acting("Idle", 2), den = V(DEN.x, DEN.y, DEN.z), box = extra(new T.Group()), flame = wisp(), fire = puffs(box, phone ? 220 : 420, true, flame, "a"), spray = puffs(box, 90, false, flame, "a"), sparks = puffs(box, 130, true, glowTexture()), mouth = V(0, 0, 0), aim = V(0, 0, 0), from = V(0, 0, 0), push = V(0, 0, 0), goal = V(0, 0, 0), light = new T.PointLight(0xff8a3a, 0, 90, 1.1); light.position.copy(mouth); box.add(light); light.layers.enable(1);
  let until = -9, wait = 0, heat = 0, drip = 0, clank = 0, seen = false, roared = false;
  r.wear = () => { r.group.add(beast.root); { const c = document.createElement("canvas"); c.width = 256; c.height = 96; const g = c.getContext("2d"); g.fillStyle = "#24201c"; g.fillRect(0, 0, 256, 96); g.fillStyle = "#e0b45c"; g.font = "64px Georgia"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("687", 128, 52); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const o = new T.Mesh(new T.PlaneGeometry(1.36, 0.5), new T.MeshBasicMaterial({ map, color: 0xb0a090 })); o.position.set(-413.98, VAULT.y + 4.6, VAULT.z); o.rotation.y = PI / 2; r.group.add(o); } const k = new Mason(SCALE); k.at(-broke.x, -broke.y, -broke.z, 0, () => rails(k, line, GAP - GAPE * 1.02, GAP + GAPE * 1.02, 7, true)); span.add(k.build(r.mats)); span.position.copy(broke); span.traverse((o) => o.layers.enable(1)); };
  // ---- The goblin, once he is out of the cart ----
  const gob = { mode: "seat", t: 0, at: V(0, 0, 0), face: 0, said: false }, HAND = [-412.75, VAULT.z + 0.28], SEAT = [0.06, 0.16, 0.66];
  const stepTo = (x, z, pace, dt) => { const dx = x - gob.at.x, dz = z - gob.at.z, d = hypot(dx, dz); if (d < 0.08) return false; const k = min(d, pace * dt); gob.at.x += dx / d * k; gob.at.z += dz / d * k; const w = atan2(dx, dz) - gob.face; gob.face += atan2(sin(w), cos(w)) * (1 - exp(-dt * 8)); return true; };
  r.seated = () => gob.mode === "seat" || !driver; r.alight = () => { if (!driver) { gob.mode = "gone"; gob.t = 0; return; } cart.updateMatrixWorld(true); driver.actor.getWorldPosition(gob.at); gob.from = gob.at.clone(); gob.face = cart.rotation.y; r.group.add(driver.actor); gob.mode = "out"; gob.t = 0; gob.said = false; }; r.climb = () => { if (gob.mode !== "seat") { gob.mode = "climb"; gob.t = 0; gob.from = gob.at.clone(); } };
  const servant = (dt, p, t) => {
    gob.t += dt; let moving = false, clip = "Idle", hand = 0; const far = hypot(p.x + 413, p.z - VAULT.z);
    if (gob.mode === "seat") { if (driver) { if (driver.actor.parent !== cart) { cart.add(driver.actor); driver.actor.position.set(...SEAT); driver.actor.rotation.set(0, 0, 0); } driver.pose(dt, false, false, t, 1, "Sit"); } return; }
    if (gob.mode === "gone") { if (far < 4.4 && gob.t > 1) { trace.value = min(1, trace.value + dt * 0.7); if (trace.value === 1) melt.value = min(1, melt.value + dt * 0.42); } return; }
    if (gob.mode === "out") { const k = min(1, gob.t / 0.8); gob.at.lerpVectors(gob.from, goal.set(-404.5, VAULT.y, VAULT.z - 1.1), k); gob.at.y += 0.45 * sin(k * PI); gob.face += (-PI / 2 - gob.face) * k * 0.3; if (k === 1) gob.mode = "walk"; }
    else if (gob.mode === "walk") { moving = stepTo(...HAND, 1.5, dt); if (!moving) { gob.mode = "wait"; gob.t = 0; } }
    else if (gob.mode === "wait") { const w = (far < 5.6 ? -PI / 2 : atan2(p.x - gob.at.x, p.z - gob.at.z)) - gob.face; gob.face += atan2(sin(w), cos(w)) * (1 - exp(-dt * 5)); if (melt.value === 0 && far < 5.6 && gob.t > 0.4) { gob.mode = "open"; gob.t = 0; room.say = "“Stand back.”"; } else if (p.x > -409 && gob.said) gob.mode = "back"; if (p.x < -415) gob.said = true; }
    else if (gob.mode === "open") {
      const w = -PI / 2 - gob.face; gob.face += atan2(sin(w), cos(w)) * (1 - exp(-dt * 8)); hand = step(0, 0.5, gob.t) * step(5, 4.3, gob.t); const was = trace.value; trace.value = clamp((gob.t - 0.7) / 2.4); if (was < 0.02 && trace.value >= 0.02) calls.push({ kind: "tinkle", x: -414, y: VAULT.y + 1, z: VAULT.z }); if (was < 0.55 && trace.value >= 0.55) calls.push({ kind: "clang", x: -414, y: VAULT.y + 1, z: VAULT.z }); if (was < 0.8 && trace.value >= 0.8) calls.push({ kind: "clang", x: -414, y: VAULT.y + 1, z: VAULT.z });
      const old = melt.value; melt.value = clamp((gob.t - 3.2) / 2.1); if (old === 0 && melt.value > 0) { calls.push({ kind: "chill", x: -414, y: VAULT.y + 1, z: VAULT.z }); room.say = "The door melts away  ·  All of it, yours"; } if (melt.value > 0 && melt.value < 1) for (let i = 0; i < 2; i++) { const a = random() * 6.28, q = min(1.35, melt.value * 2.1); sparks.emit(from.set(-413.9, touch.value.y + sin(a) * q, VAULT.z + cos(a) * q), push.set(0.5 + random(), random() * 1.4 - 0.2, random() - 0.5), 0.7 + random() * 0.5, 0.1, 0.02); }
      if (gob.t > 5.4) { gob.mode = "wait"; gob.t = 0; } }
    else if (gob.mode === "back") { moving = stepTo(-404.6, VAULT.z - 2.1, 2.3, dt); if (p.x < -411) gob.mode = "home"; if (!moving) { const w = atan2(p.x - gob.at.x, p.z - gob.at.z) - gob.face; gob.face += atan2(sin(w), cos(w)) * (1 - exp(-dt * 5)); } }
    else if (gob.mode === "home") { moving = stepTo(...HAND, 1.8, dt); if (!moving) gob.mode = "wait"; }
    else if (gob.mode === "climb") { const k = min(1, gob.t / 0.7); cart.updateMatrixWorld(true); gob.at.lerpVectors(gob.from, cart.localToWorld(goal.set(...SEAT)), k); gob.at.y += 0.5 * sin(k * PI); if (k === 1) { gob.mode = "seat"; return; } }
    if (!driver) return; driver.actor.position.copy(gob.at); driver.actor.rotation.set(0, gob.face, 0); driver.pose(dt, moving, false, t, moving ? 1.3 : 1, moving ? "Walk" : clip);
    // One finger, down the middle of the iron.
    if (hand > 0) { const y = 1.86 - 0.9 * clamp((gob.t - 0.7) / 1.7); driver.reach(-1, -0.16, y, 0.62, hand, -0.2); }
  };
  r.updates.push((dt, p, t) => {
    if (!asked) { asked = true; beast.wake(); member("griphook").then((g) => { driver = g; cart.add(g.actor); g.actor.position.set(...SEAT); r.admit?.(g.actor); }).catch(() => { asked = false; }); }
    if (!seen && beast.data) { seen = true; beast.root.traverse((o) => o.layers.enable(1)); } if (!spelled) enchant();
    servant(dt, p, t); ride.melted = bar.open = melt.value > 0.7; leaf.visible = melt.value < 1; if (gob.mode === "seat" && ride.on && melt.value > 0 && abs(ride.k - STOP) * LONG > 25) { melt.value = trace.value = 0; }
    if (t > drip) { drip = t + 1 + random() * 3.5; calls.push({ kind: "drip", x: p.x + random() * 20 - 10, y: p.y, z: p.z + random() * 20 - 10 }); }
    for (const c of traffic) { c.at += c.way * c.v * dt; if (c.at < 0 || c.at > c.o.long) { c.way *= -1; c.at = clamp(c.at, 0, c.o.long); } const k = c.at / c.o.long, tt = c.o.curve.getTangentAt(k, goal); c.g.rotation.set(-Math.asin(tt.y) * c.way, atan2(tt.x, tt.z) + (c.way < 0 ? PI : 0), 0, "YXZ"); c.g.position.copy(c.o.curve.getPointAt(k, goal)); }
    const s = (ride.k - 0) * LONG, down = ride.on === 1, gone = (k, before) => down && s > k * LONG - before && s < k * LONG + 40;
    // Out of the tunnel, and into the bats.
    if (gone(BURST, 5) && t - flown > 12) { flown = t; calls.push({ kind: "bats", x: p.x, y: p.y, z: p.z }, { kind: "howl", x: p.x, y: p.y - 30, z: p.z - 20 }); room.say = "“Mind the drop.”"; }
    const air = t - flown; bats.visible = air < 5; if (bats.visible) { const q = line.getPointAt(BURST, goal); wild.forEach((b, i) => { lift.position.set(q.x + b.o.x + b.v.x * 9 * air + sin(air * 3 + b.s) * 1.4, q.y + 1.4 + b.o.y + (b.v.y * 7 + 2) * air + cos(air * 4 + b.s), q.z + b.o.z - 7 * air + b.v.z * 10 * air); lift.rotation.set(0.2 * sin(b.s + air * 5), PI + b.v.x * 1.5 + sin(air * 2 + b.s) * 0.6, 0.4 * sin(air * 3 + b.s)); lift.updateMatrix(); bats.setMatrixAt(i, lift.matrix); }); bats.instanceMatrix.needsUpdate = true; }
    // Rock comes down on the line just ahead, and takes a length of it away.
    if (gone(GAP, 33) && t - fell > 20) { fell = t; calls.push({ kind: "stones", x: broke.x, y: broke.y, z: broke.z }); room.say = "“The rail’s out! Hold on!”"; }
    const drop = t - fell; if (!down && drop > 9) { span.visible = true; span.position.copy(broke); span.rotation.set(0, 0, 0); } stones.forEach((o, i) => { const late = i * 0.12, a = drop - late; o.visible = a > 0 && drop < 6; if (o.visible) { o.position.set(broke.x + (i % 3 - 1) * 1.1 * (i ? 1 : 0), broke.y + 26 - 11 * a * a, broke.z + ((i * 5) % 7 - 3) * 0.5 * (i ? 1 : 0)); o.rotation.set(a * 2 + i, a * 1.4, i); } }); if (drop > 1.5 && drop < 8) { const a = drop - 1.5; span.position.y = broke.y - 9 * a * a; span.rotation.set(a * 0.9, a * 0.3, a * 1.3); span.visible = a < 3.5; if (a < 0.1 && dt) for (let i = 0; i < 6; i++) sparks.emit(from.copy(broke), push.set(random() * 8 - 4, random() * 5, random() * 8 - 4), 0.8, 0.3, 0.05); }
    // It hears the cart long before it comes, and has its breath ready.
    const d = hypot(p.x - DEN.x, p.z - DEN.z), low = p.y < 350, bearing = atan2(p.x - DEN.x, p.z - DEN.z) - DEN.yaw, turn = atan2(sin(bearing), cos(bearing)), e = regard.value, burn = t < until, near = low && d < 75; e.x += (clamp(turn, -1.15, 1.15) * (near ? 1 : 0.25) - e.x) * (1 - exp(-dt * 2.6)); e.y += ((burn ? -0.2 : 0.05) - e.y) * (1 - exp(-dt * 4)); e.z += ((burn ? 0.6 : near ? 0.12 + 0.08 * sin(t * 1.3) : 0.03) - e.z) * (1 - exp(-dt * 7));
    if (gone(HEAT, 62) && !roared) { roared = true; calls.push({ kind: "roar", x: p.x - 20, y: p.y, z: p.z + 6 }); } if (!down) roared = false;
    if (down && s > HEAT * LONG - 14 && s < AWAY * LONG && t > wait) { until = t + 5; wait = t + 6.5; room.say = "A dragon! They have a dragon down here!"; calls.push({ kind: "roar", x: DEN.x, y: DEN.y + 6, z: DEN.z }, { kind: "flames", x: p.x - 4, y: p.y, z: p.z }); }
    if (!down && near && d < 46 && t > wait) { until = t + 2.6; wait = t + 10 + random() * 5; calls.push({ kind: "roar", x: DEN.x, y: DEN.y + 6, z: DEN.z }, { kind: "flames", x: DEN.x, y: DEN.y + 4, z: DEN.z }); }
    if (low && d < 135) { play(act, "Idle", dt, 1, 0.6); beast.clear(); beast.put(den, 0, DEN.yaw, 0, DEN.size, act); beast.done(); } else beast.clear(), beast.done();
    const h = DEN.yaw + e.x * 0.85, z = DEN.size; mouth.set(DEN.x + z * (sin(DEN.yaw) * 5 + sin(h) * 1.7), DEN.y + z * (2.7 - e.y * 1.6), DEN.z + z * (cos(DEN.yaw) * 5 + cos(h) * 1.7));
    // Over their heads, by the breadth of a hand.
    goal.set(p.x, p.y + 2.6, p.z); if (down) goal.addScaledVector(line.getTangentAt(clamp(ride.k), from), 13); aim.copy(goal).sub(mouth); const reach = aim.length(); aim.normalize(); push.set(sin(h), 0.1, cos(h)); aim.lerp(push, 0.35).normalize(); if (aim.y < -0.1) aim.y = -0.1;
    heat += ((burn ? 1 : 0) - heat) * (1 - exp(-dt * 7)); light.position.copy(mouth).addScaledVector(aim, 7); light.intensity = 420 * heat * (0.85 + 0.15 * sin(t * 31)); blast.set(light.position.x, light.position.y, light.position.z, 7.5 * heat * (0.85 + 0.15 * sin(t * 27)));
    if (burn && dt > 0) for (let i = 0; i < (phone ? 4 : 7); i++) fire.emit(from.copy(mouth).addScaledVector(aim, random() * 0.8), push.copy(aim).multiplyScalar(17 + random() * 7 + min(6, reach * 0.12)).add(V(random() * 3 - 1.5, random() * 2 - 0.8, random() * 3 - 1.5)), 0.8 + random() * 0.7, 0.6, 4 + random() * 3.4);
    fire.update(dt, (q, c, i, o) => { o.v.y += dt * 2.6; o.v.multiplyScalar(1 - dt * 0.5); c[i] = 1.25 - 0.45 * q; c[i + 1] = 0.66 * (1 - q) ** 1.5 + 0.06; c[i + 2] = 0.3 * (1 - q) ** 5; c[i + 3] = 0.46 * (1 - q) ** 1.1 * min(1, q * 12 + 0.3); });
    if (low && random() < dt * 14) spray.emit(from.set(f.x + 3 * (random() - 0.5), f.y - 1, f.z + 3 * (random() - 0.5)), push.set(random() - 0.5, 0.7, random() - 0.5), 2.4, 1.2, 3.6); spray.update(dt, (q, c, i) => { c[i] = 0.34; c[i + 1] = 0.44; c[i + 2] = 0.52; c[i + 3] = 0.16 * min(1, q * 5) * (1 - q); });
    // Iron on iron.
    if (ride.on && dt > 0) { const grind = ride.brake ? 5 : ride.landed > t - 0.35 ? 5 : abs(ride.lean) > 0.17 && ride.v > 11 ? 1 : 0; for (let i = 0; i < grind; i++) { const w = i % 2 ? 1 : ride.brake ? -1 : sign(ride.lean); cart.updateMatrixWorld(true); cart.localToWorld(from.set(w * 0.42, 0.05, random() * 1.6 - 0.8)); push.copy(dir).multiplyScalar(ride.v * (ride.brake ? 0.5 : 0.75)).add(V(random() * 3 - 1.5, random() * 2.4, random() * 3 - 1.5)); sparks.emit(from, push, 0.3 + random() * 0.4, 0.13, 0.03); } }
    sparks.update(dt, (q, c, i, o) => { o.v.y -= dt * 7; c[i] = 1.4; c[i + 1] = 0.85 - 0.5 * q; c[i + 2] = 0.35 * (1 - q); c[i + 3] = 1 - q; });
    if (ride.on && ride.v > 2 && t > clank) { clank = t + max(0.07, 1.5 / ride.v); calls.push({ kind: "rail", x: p.x, y: p.y - 1, z: p.z }); }
    if (ride.wet > 0) ride.wet -= dt;
  });
  place();
}
const seatAt = V(0, 0, 0), spot = V(0, 0, 0), dir = V(0, 0, 0);
function place() {
  const k = ((ride.k % 1) + 1) % 1; line.getPointAt(k, spot); line.getTangentAt(k, dir); if (!cart) return;
  // Over the broken place there is nothing under the wheels at all.
  const u = (k - GAP) * LONG / 5.4; if (abs(u) < 1 && ride.on === 1) spot.y += 1.15 * (1 - u * u);
  cart.position.copy(spot); cart.position.y += 0.02; cart.rotation.set(-Math.asin(dir.y) + (abs(u) < 1 && ride.on === 1 ? 0.3 * u : 0), atan2(dir.x, dir.z), ride.lean, "YXZ");
}
// Moves whoever is in the cart. Called before the view is set, so that the two never part.
export function cartRide(dt, p) {
  if (!room?.group || !cart || p.y < C.lo - 10 || p.y > C.hi) { if (p.cart && room) p.cart = false; return; }
  const low = p.y < 330; if (!ride.on) {
    const out = hypot(p.x - cart.position.x, p.z - cart.position.z); if (out > 3.2) ride.armed = true;
    // It comes round to wherever somebody is waiting.
    if (low === ride.home && !p.cart) { ride.home = !low; ride.k = low ? STOP : 0; place(); ride.armed = false; }
    if (ride.armed && out < 2.35 && !p.fly) { ride.on = low ? 2 : 1; ride.v = 0; ride.wait = low ? 0.9 : 1.4; ride.brake = false; p.cart = true; room.climb(); place(); p.yaw = PI - cart.rotation.y; p.pitch = -0.04; ride.yaw = cart.rotation.y; ride.tip = ride.lean = 0; room.say = low ? "“Up is slower. Usually.”" : "“Sit down. Keep your arms in.”"; speak("griphook", "talk", cart.position, 1, 0); }
  }
  if (!ride.on) return;
  const down = ride.on === 1, end = down ? STOP : 1; if (!room.seated()) ride.wait = max(ride.wait, 0.3);
  if ((ride.wait -= dt) < 0) {
    // As fast as the drop makes it. Going down, nobody thinks of the brake until the very last moment.
    const left = (end - ride.k) * LONG, gone = (ride.k - (down ? 0 : STOP)) * LONG, slope = dir.y, want = min(down ? clamp(11.8 - slope * 17, 7.5, 20.5) : clamp(14.5 - slope * 9, 9, 16), 1.6 + gone * (down ? 0.2 : 0.5), down ? (gone < 84 ? 6.5 : 99) : 0.5 + left * 0.42), stop = down && left < ride.v * ride.v / 26 + 0.4;
    if (stop) { if (!ride.brake) { ride.brake = true; ride.shake = 1; calls.push({ kind: "scratch", x: p.x, y: p.y, z: p.z }, { kind: "clang", x: p.x, y: p.y, z: p.z }); room.say = "“Whoa!”"; } ride.v = max(0.35, ride.v - 13 * dt); } else ride.v += (want - ride.v) * (1 - exp(-dt * 1.5));
    const was = ride.k; ride.k = min(end, ride.k + ride.v * dt / LONG);
    if (down) { const over = (k) => (was - k) * (ride.k - k) < 0; if (over(FALL)) { ride.wet = 1.6; room.say = "The Thief’s Downfall  ·  Washes away every enchantment"; calls.push({ kind: "splash", x: spot.x, y: spot.y, z: spot.z }); } if (over(GAP + 5.4 / LONG)) { ride.landed = clock.value; ride.shake = 1; calls.push({ kind: "thud", x: spot.x, y: spot.y, z: spot.z }, { kind: "clang", x: spot.x, y: spot.y, z: spot.z }); } }
  }
  place(); const yaw = cart.rotation.y, turn = atan2(sin(yaw - ride.yaw), cos(yaw - ride.yaw)); ride.yaw = yaw; p.yaw -= turn;
  // It leans out of every bend on two wheels, and looks down every drop.
  if (dt > 0) { ride.lean += (clamp(turn / dt * ride.v * 0.026, -0.34, 0.34) - ride.lean) * (1 - exp(-dt * 4)); const tip = Math.asin(clamp(dir.y, -1, 1)) * 0.72 - (ride.brake ? 0.16 * min(1, ride.v / 5) : 0), was = ride.tip; ride.tip += (tip - ride.tip) * (1 - exp(-dt * 3.4)); p.pitch = clamp(p.pitch + ride.tip - was, -1.4, 1.4); ride.shake *= exp(-dt * 3.2); }
  const jolt = min(1, ride.v / 9) * 0.02 + 0.09 * ride.shake; cart.updateMatrixWorld(true); cart.localToWorld(seatAt.set(0, 1.62, -0.55)); p.x = seatAt.x; p.z = seatAt.z; p.y = seatAt.y + 0.12 + jolt * sin(clock.value * 23) + jolt * 0.6 * sin(clock.value * 41); for (const w of cart.wheels) w.rotation.x += ride.v * dt / 0.17;
  if (ride.k >= end - 0.02 / LONG) {
    ride.on = 0; ride.armed = false; ride.v = 0; ride.brake = false; p.cart = false; p.pitch -= ride.tip; ride.lean = ride.tip = 0;
    if (down) { ride.k = STOP; place(); p.x = -404.5; p.z = spot.z + 0.7; p.y = VAULT.y + 1.72; p.yaw = -PI / 2; room.say = "“Vault 687. Out you get.”"; room.alight(); }
    else { ride.k = 0; place(); p.x = spot.x + 1; p.z = START.z - 0.8; p.y = START.y + 1.72; p.yaw = PI * 0.85; room.say = "The surface, more or less"; }
  }
}
export const vaultRooms = () => { const bank = hall(); bank.sounds = calls; return [bank, cavern()]; };
export function vaultDoors(rooms) {
  const [bank] = rooms, Y = H.y, x = east(0), z = street(TOP + 3.85); bank.porch = [x, z, 0, alleyGround(x, z)];
  warp([x, alleyGround(x, z), z, 0], [bank.door[0], Y, bank.door[1], PI, 3], "Gringotts  ·  Goblins, a hundred of them, all busy", "Diagon Alley  ·  The steps of Gringotts", (near, p) => near === 1 || cos(p.yaw) > 0.5);
  warp([bank.under[0], Y, bank.under[1], 0], [START.x, START.y, START.z + 3.5, PI, 1.5], "A narrow stone passage, and down  ·  The carts", "Back up into the marble hall");
}
