// "There were a hundred and forty-two staircases at Hogwarts: wide, sweeping ones; narrow,
// rickety ones; some that led somewhere different on a Friday." Six climb this tower, no two
// alike, and each begins where the one below it lets you off. Three stand still. The other three
// are hinged at the foot, so there is always a way up, but the head swings from one side to the other.
import * as T from "three";
import { Room, PALE } from "./Room";
import { Mason } from "./Mason";
import { SCALE } from "./Stone";
import { level, wall, slab, deck, add } from "./Frame";
import { STONE, GOLD, IRON, torch, door, banner, rail, chandelier, armour, solidAt } from "./Props";
import { SITTERS } from "./Portraits";
import { clock } from "../kit";

const { sin, cos, PI, floor, abs, hypot, atan2, max, min } = Math, EYE = 1.72, RED = 0x702428;
export const GS = { x: -300, z: -195.5, well: 9, half: 12.5, top: 8.6 };
const WIDE = 1.55, RISE = 6, REST = 54, SWING = 7, LAST = 7, SLANT = 0.66;
const ease = (k) => k * k * k * (k * (k * 6 - 15) + 10), V = (x, y, z) => new T.Vector3(x, y, z);

// ---- The moving ones ----
// `px`, `pz`: the hinge. `from`, `long`: where the steps begin and end, measured from it. `ways`: the two headings.
export const flights = [
  { n: 2, px: 0, pz: -4.2, from: 1.2, long: 12.25, ways: [-SLANT, SLANT], late: 0 },
  { n: 4, px: 0, pz: 0, from: 1.1, long: 9.3, ways: [PI * 1.25, PI * 0.75], late: 18 },
  { n: 6, px: 0, pz: 4.2, from: 1.2, long: 12.25, ways: [PI + SLANT, PI - SLANT], late: 36 },
].map((f) => ({ ...f, y: level(f.n), a: f.ways[0], was: f.ways[0], moving: false }));
// Their turns fall well apart, so no two are ever on the move together.
export function swing(t) {
  for (const f of flights) {
    const s = t + 400 - f.late, n = floor(s / REST), k = min(1, (s - n * REST) / SWING), [a, b] = n % 2 ? f.ways : [f.ways[1], f.ways[0]];
    f.was = f.a; f.a = a + (b - a) * ease(k); f.moving = k < 1;
    if (f.group) f.group.rotation.y = f.a;
  }
}
// How far out along a flight, and how far to the side of its middle.
export const along = (f, x, z, a = f.a) => { const p = x - GS.x - f.px, q = z - GS.z - f.pz; return [p * sin(a) + q * cos(a), p * cos(a) - q * sin(a)]; };
const tread = (f, x, z, a) => { const [u, v] = along(f, x, z, a); if (hypot(u, v) < 1.6 && u < f.from) return f.y; return abs(v) > WIDE - 0.05 || u < f.from - 0.3 || u > f.long + 0.35 ? -Infinity : f.y + RISE * max(0, min(1, (u - f.from) / (f.long - f.from))); };
// The flight under someone's feet, if any.
export const flightUnder = (p) => flights.find((f) => abs(p.y - EYE - tread(f, p.x, p.z)) < 0.75) ?? null;
// Those who stand on a staircase go where it goes. Returns how far they were turned.
export function carry(p) {
  // Whoever stood on it a moment ago goes with it, even at the very edge.
  const f = flights.find((f) => f.a !== f.was && abs(f.a - f.was) < 0.5 && abs(p.y - EYE - tread(f, p.x, p.z, f.was)) < 0.75);
  if (!f) return 0;
  const X = GS.x + f.px, Z = GS.z + f.pz, d = f.a - f.was, r = hypot(p.x - X, p.z - Z), a = atan2(p.x - X, p.z - Z) + d;
  p.x = X + sin(a) * r; p.z = Z + cos(a) * r;
  return d;
}

// ---- The ones that stay ----
// Each is a strip: where its left and right edges are, `k` of the way up it.
const curve = (s, n, r0, r1, a0, a1, foot) => { // round the well, from beside the south wall (foot 1) or the north (-1)
  const P = (r, a) => [s * r * sin(a), foot * r * cos(a)];
  return { n, rise: RISE, steps: 30, edges: (k) => { const a = a0 + (a1 - a0) * k; return [P(r0, a), P(r1, a)]; }, height: (p, q) => { const r = hypot(p, q); if (r < r0 || r > r1) return -1; const k = (atan2(p * s, q * foot) - a0) / (a1 - a0); return k < -0.03 || k > 1.03 ? -1 : RISE * max(0, min(1, k)); } };
};
const DEG = PI / 180, ARM = [9, 2.2, 9.3, 12.2], NAVE = [9, 3, 1.9];
const fixed = [
  ...[-1, 1].map((s) => curve(s, 1, 5.2, 8.4, 28 * DEG, 139 * DEG, 1)),
  ...[-1, 1].map((s) => ({ n: 3, rise: 3, steps: 15, edges: (k) => { const p = s * (ARM[0] + (ARM[1] - ARM[0]) * k); return [[p, ARM[2]], [p, ARM[3]]]; }, height: (p, q) => { const k = (ARM[0] - p * s) / (ARM[0] - ARM[1]); return q < ARM[2] || q > ARM[3] || k < -0.03 || k > 1.03 ? -1 : 3 * max(0, min(1, k)); } })),
  { n: 3, lift: 3, rise: 3, steps: 15, edges: (k) => { const q = NAVE[0] + (NAVE[1] - NAVE[0]) * k; return [[-NAVE[2], q], [NAVE[2], q]]; }, height: (p, q) => { const k = (NAVE[0] - q) / (NAVE[0] - NAVE[1]); return abs(p) > NAVE[2] || k < -0.03 || k > 1.05 ? -1 : 3 + 3 * max(0, min(1, k)); } },
  ...[-1, 1].map((s) => curve(s, 5, 5.8, 8.6, 74 * DEG, 152 * DEG, -1)),
];
// Whether somebody is on any stair, still or moving.
export const climbing = (p) => fixed.some((s) => { const h = s.height(p.x - GS.x, p.z - GS.z); return h >= 0 && abs(p.y - EYE - level(s.n) - h) < 0.5; });

// Cuts one flight: treads, carpet, a stone arch beneath and a balustrade on either hand.
function cut(m, { rise, steps: N, edges, lift = 0 }, y, { step = "marble", under = "trim", carpet = RED, deep = 0.45, arch = 0.5, rails = "marble", tone = STONE } = {}) {
  const at = (k, e, h) => { const [a, b] = edges(k); return V(a[0] + (b[0] - a[0]) * e, h, a[1] + (b[1] - a[1]) * e); };
  const face = (mat, colour, pts, want, shade) => { const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])), all = n.dot(want) < 0 ? pts.slice().reverse() : pts; if (shade) m.shaded((p) => shade[pts.indexOf(p)] ?? 1, () => m.poly(mat, colour, all)); else m.poly(mat, colour, all); };
  const up = V(0, 1, 0), down = V(0, -1, 0), base = y + lift, low = (k) => base + k * rise - deep - arch * abs(k * 2 - 1) ** 2.2 * (k > 0.5 ? 0.3 : 1);
  for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N, h = base + b * rise, was = base + a * rise, back = at(a, 0.5, 0).sub(at(b, 0.5, 0));
    face(step, tone, [at(a, 0, h), at(a, 1, h), at(b, 1, h), at(b, 0, h)], up, [1, 1, 0.55, 0.55]);
    face(step, tone, [at(a, 0, was), at(a, 1, was), at(a, 1, h), at(a, 0, h)], back, [0.5, 0.5, 0.9, 0.9]);
    if (carpet) {
      const e = back.clone().setLength(0.012), c = (q) => q.add(e);
      face("cloth", carpet, [c(at(a, 0.22, h + 0.012)), c(at(a, 0.78, h + 0.012)), at(b, 0.78, h + 0.012), at(b, 0.22, h + 0.012)], up, [1.06, 1.06, 0.6, 0.6]);
      face("cloth", 0x561b1e, [c(at(a, 0.22, was)), c(at(a, 0.78, was)), c(at(a, 0.78, h + 0.012)), c(at(a, 0.22, h + 0.012))], back, [0.6, 0.6, 1, 1]);
    }
    face(under, tone, [at(a, 0, low(a)), at(a, 1, low(a)), at(b, 1, low(b)), at(b, 0, low(b))], down);
    for (const s of [0, 1]) face(under, tone, [at(a, s, low(a)), at(b, s, low(b)), at(b, s, h), at(a, s, h)], at(a, s, 0).sub(at(a, 1 - s, 0)));
  }
  // Ribs across the underside.
  if (arch > 0.2) for (let i = 1; i < 6; i++) { const k = i / 6; m.beam(under, 0xe6dccb, at(k, 0.04, low(k) - 0.02).toArray(), at(k, 0.96, low(k) - 0.02).toArray(), 0.34, 0.26); }
  for (const s of [0, 1]) {
    const wide = at(0, 0, 0).distanceTo(at(0, 1, 0)), e = s ? 1 - 0.14 / wide : 0.14 / wide, P = (k, h) => at(k, e, base + k * rise + h).toArray(), M = Math.ceil(N / 3);
    for (let i = 0; i < M; i++) m.beam(rails, tone, P(i / M, 1.12), P((i + 1) / M, 1.12), 0.26, 0.13);
    for (let i = 0; i < N; i++) { const k = (i + 0.5) / N, q = at(k, e, 0), foot = base + (i + 1) / N * rise; m.shaded((p) => 1 - 0.5 * Math.exp((foot - p.y) * 7) - 0.4 * Math.exp((p.y - foot - 1) * 9), () => m.lathe(rails, tone, q.x, foot, q.z, [[0.06, 0], [0.045, 0.1], [0.095, 0.3], [0.04, 0.6], [0.06, 1.0]], 5)); }
    for (const k of [0, 1]) { const q = at(k, e, 0); m.box(rails, tone, q.x, base + k * rise + 0.6, q.z, 0.34, 1.3, 0.34).ball(rails, tone, q.x, base + k * rise + 1.42, q.z, 0.34); }
  }
}
// A moving flight, drawn from its hinge along +z, with the turntable it swings on.
function swinging(f, look) {
  const m = new Mason(SCALE), tone = look.tone ?? STONE;
  cut(m, { rise: RISE, steps: 30, edges: (k) => { const z = f.from + (f.long - f.from) * k; return [[-WIDE, z], [WIDE, z]]; } }, 0, look);
  m.lathe(look.under ?? "trim", tone, 0, 0, 0, [[0.02, -1.15], [0.45, -0.95], [0.6, -0.7], [1.5, -0.36], [1.62, -0.3], [1.62, 0.012], [0.02, 0.012]], 28);
  m.lathe("gilt", GOLD, 0, 0, 0, [[1.34, 0.013], [1.34, 0.018], [1.2, 0.018], [1.2, 0.013]], 28);
  return m;
}

// ---- The floors ----
const mirror = (list) => [...list, ...list.map((o) => o.map(([p, q]) => [-p, q]))], flip = (list) => list.map((o) => o.map(([p, q]) => [p, -q])), box = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
const B = 12.5, SIDE = box(9, B, -B, B), PROW = [[9, 4.4], [6.2, 6.68], [6.9, 7.9], [9, 7.9]];
const circle = Array.from({ length: 24 }, (_, i) => [3.1 * sin(i / 12 * PI), 3.1 * cos(i / 12 * PI)]);
// Seen from above, about the middle of the tower: x to the east, z to the south.
const FLOORS = {
  1: [box(-B, B, -B, B)],
  2: [...mirror([SIDE]), box(-9, 9, -B, -9), [[-9, -9], [9, -9], [5.51, -6.34], [3.41, -3.92], [-3.41, -3.92], [-5.51, -6.34]]],
  3: [...mirror([SIDE, PROW])],
  4: [...mirror([SIDE, box(2.9, 9, -1.4, 1.4)]), circle],
  5: [...mirror([SIDE, [[9, -9.6], [3.69, -9.6], [9, -4.29]], [[9, -4.29], [7.8, -3.63], [5.26, -2.45], [5.58, -1.6], [8.27, -2.37], [9, -2.37]]]), box(-9, 9, -B, -9.6)],
  6: [...mirror([SIDE]), box(-9, 9, 9, B), [[-9, 9], [9, 9], [4.04, 7.59], [2.72, 5.12], [2.3, 3.92], [-2.3, 3.92], [-2.72, 5.12], [-4.04, 7.59]]],
  7: [...mirror([SIDE, ...flip([PROW])]), box(-9, 9, -B, -9)],
};
// Where the edge has a balustrade: x, z to x, z.
const both = (list) => [...list, ...list.map(([a, b, c, d]) => [-a, b, -c, d])];
const RAILS = {
  2: both([[9, -8.8, 9, 12.3], [8.6, -8.7, 5.75, -6.5], [3.3, -3.92, 2.5, -3.92]]),
  3: both([[9, -12.3, 9, 4.2], [9, 8.1, 9, 9.1], [8.8, 7.9, 7, 7.9]]),
  4: both([[9, -12.3, 9, -1.6], [9, 1.6, 9, 12.3], [3.2, 1.4, 8.8, 1.4], [3.4, -1.4, 8.8, -1.4]]),
  5: both([[9, -2.2, 9, 12.3], [3.8, -9.5, 5, -8.3], [7.7, -5.6, 8.9, -4.4], [7.7, -3.55, 5.35, -2.45]]).concat([[-3.5, -9.6, 3.5, -9.6]]),
  6: both([[9, -12.3, 9, 8.8], [8.8, 8.95, 4.3, 7.7]]),
  7: both([[9, -4.2, 9, 12.3], [9, -9, 9, -8.1], [8.8, -7.9, 7, -7.9]]).concat([[-8.8, -9, 8.8, -9]]),
};
const inside = (o, p, q) => { let c = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const [a, b] = o[i], [d, e] = o[j]; if (b > q !== e > q && p < ((d - a) * (q - b)) / (e - b) + a) c = !c; } return c; };
// Whether a floor lies at a spot on level n, kept as a grid of half metres.
const CELLS = 50, laid = {};
for (const n in FLOORS) laid[n] = Uint8Array.from({ length: CELLS * CELLS }, (_, i) => { const p = ((i % CELLS) + 0.5) / 2 - B, q = (floor(i / CELLS) + 0.5) / 2 - B; return FLOORS[n].some((o) => inside(o, p, q)) ? 1 : 0; });
// How much of a lamp's light gets past the floors that lie between it and a spot.
function between(X, Y, Z, x, y, z) {
  let k = 1;
  const lo = min(Y, y), hi = max(Y, y);
  for (let n = 2; n <= LAST; n++) {
    const h = level(n) - 0.2; if (h < lo || h > hi) continue;
    const e = (h - y) / (Y - y), i = floor((x + (X - x) * e - GS.x + B) * 2), j = floor((z + (Z - z) * e - GS.z + B) * 2);
    if (i >= 0 && j >= 0 && i < CELLS && j < CELLS && laid[n][j * CELLS + i]) k *= 0.16;
  }
  return k;
}
function plate(m, o, y) {
  const { x, z } = GS, X = o.map((q) => q[0]), Z = o.map((q) => q[1]), area = [x + min(...X), x + max(...X), z + min(...Z), z + max(...Z)];
  const hub = [X.reduce((a, b) => a + b) / o.length, Z.reduce((a, b) => a + b) / o.length], clockwise = o.reduce((s, [a, b], i) => { const [c, d] = o[(i + 1) % o.length]; return s + a * d - b * c; }, 0) > 0;
  o.forEach((a, i) => {
    let b = o[(i + 1) % o.length], c = a; if (!clockwise) [c, b] = [b, c];
    const P = ([p, q], h) => V(x + p, y + h, z + q);
    m.poly("floor", STONE, [P(b, 0), P(c, 0), P(hub, 0)]).poly("trim", STONE, [P(c, -0.4), P(b, -0.4), P(hub, -0.4)]).poly("trim", STONE, [P(b, -0.4), P(c, -0.4), P(c, 0), P(b, 0)]);
  });
  const near = o.map(([p, q]) => [p + (hub[0] - p) * -0.02, q + (hub[1] - q) * -0.02]); // so that neighbours leave no crack to fall in
  deck(area, (a, b) => (inside(near, a - x, b - z) ? y : -Infinity));
  add({ y0: y - 0.45, y1: y - 0.05, slim: true, hit: (a, b) => inside(o, a - x, b - z) }, area);
}

// The classrooms' doors, by the side of the tower they are on, and three that are not what they seem.
const CLASS = { w: [2, 3, 4, 5, 6], e: [2, 3, 6] }, open_ = (side, n) => CLASS[side]?.includes(n);
const ODD = { "1w": "tapestry", "6s": "tapestry", "5n": "door" };
// Which walls have a floor in front of them.
const reached = (side, n) => n === 1 || side === "w" || side === "e" || (side === "n" ? [2, 5, 7] : [6]).includes(n);
export function grandStaircase(hang) {
  const { x, z, well: W, half: H } = GS, F0 = level(0), F1 = level(1), top = level(LAST) + GS.top;
  const x0 = x - H, x1 = x + H, z0 = z - H, z1 = z + H;
  const room = new Room("Grand Staircase", { place: "The Grand Staircase", lo: [x0, F1, z0], hi: [x1, top, z1], sees: ["Entrance Hall", "Seventh Floor", "Library"], open: (p) => p.y < level(2) + 1, gloom: [0.088, 0.078, 0.074] });
  room.finished = true;
  const { m } = room;
  room.between = between;
  const light = (n, at) => ({ at, y: level(n) + 0.9, w: 1.7, h: 4, deep: 0.6 });
  const north = [], west = [], windows = [];
  for (let n = 2; n <= LAST; n++) for (const s of [-1, 1]) { north.push(light(n, x + s * 10.7)); windows.push([x + s * 10.7, n, z0, 0]); if (n > 4) { west.push(light(n, z + s * 10.7)); windows.push([z + s * 10.7, n, x0, 1]); } }
  m.chamber("wall", STONE, x0, x1, z0, z1, F1 - 0.4, top, {
    s: [{ at: x, y: F1, w: 6.4, h: 7.6, deep: 0 }],
    e: [4, ...CLASS.e].map((n) => ({ at: z, y: level(n), w: 2.4, h: 4, deep: 2 })),
    w: [...west, ...[7, ...CLASS.w].map((n) => ({ at: z, y: level(n), w: 2.4, h: 4, deep: 1.5 }))],
    n: north,
  });
  for (const [u, n, side, way] of windows) {
    m.at(way ? side - 0.5 : u, level(n) + 0.9, way ? u : side - 0.5, way ? PI / 2 : 0, () => m.pane("glass", 0xffffff, 1.7, 4));
    m.at(way ? side : u, level(n) + 0.9, way ? u : side, way ? PI / 2 : 0, () => m.frame("trim", STONE, 1.7, 4, 0.22, 0.12));
    room.sun(way ? side + 1.5 : u, level(n) + 3, way ? u : side + 1.5, 6);
  }
  m.vault("trim", 0xe9e2d6, x0, x1, z0, z1, top - 6.4, 6, 1, 1, 0xd8cfc0, 0.42);
  // Four great shafts run the whole height.
  for (const i of [-1, 1]) for (const j of [-1, 1]) m.pillar(STONE, x + i * (W + 0.35), F1, z + j * (W + 0.35), 0.44, top - 6.2 - F1, 10, { shafts: 4, bands: [2, 3, 4, 5, 6, 7].map((n) => level(n) - F1 - 0.32) });
  // A star of brass and marble lies in the middle of the first floor, under everything.
  m.lathe("marble", 0xe8dcc8, x, F1, z, [[4.3, 0.006], [0.02, 0.006]], 40).lathe("gilt", GOLD, x, F1, z, [[4.3, 0.012], [4.1, 0.012]], 40);
  for (let i = 0; i < 8; i++) { const a = i / 4 * PI, r = i % 2 ? 2.4 : 3.8, P = (b, q) => V(x + sin(b) * q, F1 + 0.014, z + cos(b) * q); m.poly("gilt", GOLD, [P(0, 0), P(a - PI / 8, 0.95), P(a, r)]).poly("marble", 0x6a5a50, [P(0, 0), P(a, r), P(a + PI / 8, 0.95)]); }
  m.slab("cloth", RED, x - 1.5, x + 1.5, F1, F1 + 0.014, z + 4.4, z1, "dlrbf");
  for (let n = 1; n <= LAST; n++) {
    const y = level(n);
    for (const o of FLOORS[n]) plate(m, o, y);
    for (const [a, b, c, d] of RAILS[n] ?? []) m.at(x + (a + c) / 2, y, z + (b + d) / 2, atan2(b - d, c - a), () => rail(m, hypot(c - a, d - b), undefined, undefined, undefined, (p, q) => FLOORS[n].some((o) => inside(o, p - x, q - z))));
    // Arches carry the galleries, on slim shafts where there is a floor to stand them on.
    if (n > 1) for (const [side, px, pz, yaw] of [["w", x - W, z, PI / 2], ["e", x + W, z, PI / 2], ["n", x, z - (n === 5 ? 9.6 : W), 0], ["s", x, z + W, 0]]) {
      if (!reached(side, n)) continue;
      m.at(px, y, pz, yaw, () => {
        m.box("trim", STONE, 0, -0.32, 0, W * 2, 0.62, 0.34);
        // Two moulded courses break the edge.
        m.box("trim", 0xe6dccb, 0, -0.08, 0, W * 2, 0.13, 0.5).box("trim", 0xe6dccb, 0, -0.58, 0, W * 2, 0.1, 0.44);
        const span = (W * 2) / 3;
        for (let k = -1; k <= 1; k++) for (let i = 0; i < 12; i++) {
          const g = (q) => { const e = 1 - abs(q * 2 - 1); return -2.1 + 1.6 * Math.sqrt(max(0, 1 - (1 - e) ** 2 * 0.95)); }, q0 = i / 12, q1 = (i + 1) / 12, X = (q) => (k - 0.5 + q) * span;
          for (const f of [-1, 1]) { const q = [V(X(q0), g(q0), f * 0.12), V(X(q1), g(q1), f * 0.12), V(X(q1), -0.6, f * 0.12), V(X(q0), -0.6, f * 0.12)]; m.quad("trim", STONE, ...(f > 0 ? q : q.reverse())); }
          m.quad("trim", STONE, V(X(q0), g(q0), -0.12), V(X(q1), g(q1), -0.12), V(X(q1), g(q1), 0.12), V(X(q0), g(q0), 0.12));
        }
      });
      if (reached(side, n - 1)) for (const e of [-1, 1]) m.lathe("trim", STONE, side === "w" || side === "e" ? px : px + e * W / 3, y - RISE, side === "w" || side === "e" ? pz + e * W / 3 : pz, [[0.2, 0], [0.2, 0.2], [0.13, 0.3], [0.13, 3.6], [0.24, 3.95]], 8);
    }
    // Torches, and what hangs or stands along the four walls.
    for (const [side, yaw] of [["s", PI], ["e", -PI / 2], ["n", 0], ["w", PI / 2]]) {
      const P = (u, out = 0) => (side === "s" ? [x - u, z1 - out] : side === "n" ? [x + u, z0 + out] : side === "e" ? [x1 - out, z + u] : [x0 + out, z - u]);
      const way = (side === "s" && n <= 2) || (side === "e" && n === 4) || (side === "w" && n === 7) || open_(side, n), odd = ODD[n + side], stands = reached(side, n);
      const lit = (side === "n" && n > 1) || (side === "w" && n > 4);
      // Beside the third floor's stair everything hangs as high as the steps have climbed.
      const lift = (u) => (side === "s" && n === 3 ? min(2.7, 3 * max(0, (ARM[0] - abs(u)) / (ARM[0] - ARM[1]))) : 0);
      for (const u of [-8.2, 8.2]) { const [a, b] = P(u); if ((n + (u > 0 ? 1 : 0)) % 2 || way) torch(room, a, y + 2.5 + lift(u), b, yaw, 17); }
      const [dx, dz] = P(0);
      if (odd) m.at(dx, y, dz, yaw, () => { if (odd === "door") door(m, 2.1, 3.5, { colour: 0x8fb0b0 }); else m.at(0, 3.75, 0.12, 0, () => banner(m, 2.5, 3.9, [0x1f5a56, 0xd8a04a], 0.09)); });
      else if (side !== "s" && way) m.at(dx, y, dz, yaw, () => m.frame("trim", STONE, 2.4, 4, 0.34, 0.16, true, false));
      else if (!way && stands && (n * 3 + side.charCodeAt(0)) % 5 < 2) m.at(dx, y, dz, yaw, () => door(m, 2.1, 3.5));
      else if (!way) hang(room, dx, y + 2.6 + lift(0), dz, yaw, 2.5, 3.2, SITTERS[(n * 4 + "nesw".indexOf(side) * 3) % 11]);
      if (!way && stands && (n + side.charCodeAt(0)) % 3 === 0) for (const u of [-1.9, 1.9]) { const [a, b] = P(u, 0.6); m.at(a, y, b, yaw, () => { armour(m); m.foot(0.7, 0.6, { reach: 0.5, y: 0.011 }); }); solidAt(a, y, b, 0.7, 2, 0.7); }
      // Pictures, hung close, in all sizes, and one row above another.
      for (const s of [-1, 1]) {
        const spots = way && side === "s" ? [[6.4, 2.1, 1.3, 1.65], [6.4, 4.1, 1.1, 1.3], [9.9, 2.2, 1.5, 1.95], [9.9, 4.35, 1.2, 1.5]] : [[4.05, 1.95, 1.45, 1.9], [4.05, 4.1, 1.25, 1.55], [6.2, 2.2, 1.35, 1.75], [6.2, 4.3, 1.15, 1.45], ...(lit ? [] : [[10.3, 2.1, 1.5, 1.95], [10.3, 4.3, 1.2, 1.5]]), [8.2, 4.35, 0.95, 1.2]];
        for (const [u, h, w, tall] of spots) { if (n === 3 && side === "s" && s < 0 && u > 9.5) continue; const [a, b] = P(s * u); hang(room, a, y + h + lift(u), b, yaw, w, tall); }
      }
    }
    // In the south-east corner of the third floor is a door with more bolts than the others.
    if (n === 3) m.at(x + 10.75, y, z1, PI, () => { door(m, 2.1, 3.5, { colour: 0x7a5a48 }); for (const h of [0.7, 1.5, 2.2]) m.box("plain", IRON, 0, h, 0.17, 0.62, 0.07, 0.05).box("plain", IRON, -0.2, h, 0.19, 0.08, 0.16, 0.06).box("plain", IRON, 0.2, h, 0.19, 0.08, 0.16, 0.06); });
    // Shade gathers along the foot of every wall, about the pillars and beneath the armour.
    const deep = { reach: 1.1, deep: 0.7 };
    for (const [side, yaw] of [["w", PI / 2], ["e", -PI / 2], ["n", 0], ["s", PI]]) if (reached(side, n)) {
      const X = side === "w" ? x0 : side === "e" ? x1 : x, Z = side === "n" ? z0 : side === "s" ? z1 : z, gap = side === "s" && n === 1 ? 3.3 : open_(side, n) || (side === "e" && n === 4) || (side === "w" && n === 7) ? 1.3 : 0;
      const inn = (p, q) => abs(p - x) < H + 0.01 && abs(q - z) < H + 0.01;
      m.at(X, y, Z, yaw, () => { if (gap) for (const s of [-1, 1]) m.at(s * (gap + H) / 2, 0, 0, 0, () => m.foot(H - gap, 0.02, { ...deep, on: inn })); else m.foot(H * 2, 0.02, { ...deep, on: (p, q) => abs(p - x) < H + 0.8 && abs(q - z) < H + 0.8 && (side === "w" ? p > X : side === "e" ? p < X : side === "n" ? q > Z : q < Z) }); });
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) m.at(x + i * (W + 0.35), y, z + j * (W + 0.35), 0, () => m.foot(n === 1 ? 1.5 : 0.92, 0, { reach: 0.8, on: (p, q) => FLOORS[n].some((o) => inside(o, p - x, q - z)) }));
    room.lamp(x, y + 3, z, 2.2, PALE);
  }
  chandelier(room, x, top - 7.5, z, 2.6, 5, 24);

  // The stairs that stay where they are.
  m.at(x, 0, z, 0, () => {
    for (const s of fixed) cut(m, s, level(s.n), { deep: s.n === 3 ? 0.4 : 0.5, arch: s.n === 3 ? 0.15 : 0.6, carpet: s.n === 5 ? 0x24324c : RED });
    // Beneath the platform that hangs in the middle: a corbel, coming down to a boss.
    m.lathe("trim", STONE, 0, level(4), 0, [[0.02, -2.7], [0.3, -2.55], [0.42, -2.25], [0.3, -2.05], [0.7, -1.7], [1.7, -1.0], [2.9, -0.62], [3.15, -0.5], [3.15, -0.05]], 24);
  });
  plate(m, box(-2.2, 2.2, 9, B), level(3) + 3);
  for (const s of [-1, 1]) m.at(x + s * 2.05, level(3) + 3, z + 9.1, PI / 2, () => rail(m, 0.3));
  // Where the two halves of the platform's edge are safe to lean on.
  for (const s of [-1, 1]) m.at(x + s * 2.32, level(4), z + 1.98, s * 0.86, () => rail(m, 0.9));
  for (const s of fixed) {
    const y = level(s.n), h = (a, b) => { const k = s.height(a - x, b - z); return k < 0 ? -Infinity : y + k; }, pts = Array.from({ length: 13 }, (_, i) => s.edges(i / 12)).flat(), X = pts.map((q) => q[0]), Z = pts.map((q) => q[1]);
    const area = [x + min(...X) - 0.3, x + max(...X) + 0.3, z + min(...Z) - 0.3, z + max(...Z) + 0.3];
    deck(area, h);
    // Nobody walks through one from the side or stands up inside it.
    add({ y0: y - 1, y1: y + 9, slim: true, hit: (a, b, r, eye) => { const t = h(a, b); return eye < t + EYE - 0.75 && eye > t - 0.8; } }, area);
  }

  // Marble to begin with, then boards that have seen better days, then old dark oak and blue carpet.
  const LOOKS = [{}, { step: "planks", under: "timber", rails: "timber", carpet: 0, deep: 0.3, arch: 0.12, tone: 0xd8c4a8 }, { step: "marble", carpet: 0x24324c }];
  const made = flights.map((f, i) => swinging(f, LOOKS[i]));
  room.ready = () => {
    flights.forEach((f, i) => {
      f.group = made[i].build(room.mats); f.group.name = "Swinging stairs";
      f.group.traverse((o) => { o.matrixAutoUpdate = o === f.group; });
      f.group.position.set(x + f.px, f.y, z + f.pz);
      room.group.add(f.group);
    });
    swing(clock.value);
  };
  deck([x0, x1, z0, z1], (X, Z, limit) => {
    let best = -Infinity;
    for (const f of flights) { const h = tread(f, X, Z); if (h <= limit && h > best) best = h; }
    return best;
  });
  const out = (side, y0, y1, gap, lo, hi) => { // an outer wall, with one way through it
    const long = H * 2 + 3, a = side === "s" || side === "n", c = side === "s" ? z1 + 0.75 : side === "n" ? z0 - 0.75 : side === "e" ? x1 + 0.75 : x0 - 0.75;
    const put = (u, w, p, q) => (a ? wall(x + u, c, w, 1.5, p, q) : wall(c, z + u, 1.5, w, p, q));
    if (!gap) return put(0, long, y0, y1);
    put(-(long / 2 + gap) / 2, long / 2 - gap, y0, y1); put((long / 2 + gap) / 2, long / 2 - gap, y0, y1);
    if (Array.isArray(lo)) { let from = y0; for (const n of lo) { put(0, gap * 2, from, level(n) - 1.7); from = level(n) + 3.9; } return put(0, gap * 2, from, y1); }
    if (lo > y0) put(0, gap * 2, y0, lo - 1.7);
    put(0, gap * 2, hi, y1);
  };
  out("n", F0, top); out("s", F0, top, 3.2, F1, F1 + 7.4); out("e", F0, top, 1.2, [2, 3, 4, 6]); out("w", F0, top, 1.2, [2, 3, 4, 5, 6, 7]);
  slab(x0, x1, z0, z1, top - 1.4, top);
  return room;
}
