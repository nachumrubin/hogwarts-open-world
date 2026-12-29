// "There were a hundred and forty-two staircases at Hogwarts: wide, sweeping ones; narrow,
// rickety ones; some that led somewhere different on a Friday." Six great flights cross the
// well of this tower, one above the other, and swing round to other landings as they please.
import * as T from "three";
import { Room, PALE } from "./Room";
import { Mason } from "./Mason";
import { SCALE } from "./Stone";
import { level, flat, wall, slab, deck } from "./Frame";
import { STONE, torch, door, banner, rail, chandelier, armour, solidAt } from "./Props";
import { clock } from "../kit";

const { sin, cos, PI, floor, abs, hypot, atan2 } = Math;
export const GS = { x: -300, z: -195.5, well: 9, half: 12.5, top: 8.6 };
const WIDE = 1.55, RISE = 6, FLIGHTS = 6, REST = 46, SWING = 6.5, LAST = 7;
const ease = (k) => k * k * k * (k * (k * 6 - 15) + 10);
// The top flight goes first and the rest follow down the tower, so no two ever meet.
function turned(k, t) {
  const s = t + 400 - (FLIGHTS - 1 - k) * SWING * 0.9, n = floor(s / REST), f = Math.min(1, (s - n * REST) / SWING);
  return { quarter: n - 1 + ease(f), moving: f < 1 };
}
// Each flight begins a quarter turn on from where the one below it ends.
const angle = (k, t) => PI / 2 * (turned(k, t).quarter - k) + PI;
export const flights = Array.from({ length: FLIGHTS }, (_, k) => ({ y: level(k + 1), a: 0, was: 0, moving: false }));
export function swing(t) {
  flights.forEach((f, k) => { f.was = f.a; f.a = angle(k, t); f.moving = turned(k, t).moving; if (f.group) f.group.rotation.y = f.a; });
}
const along = (f, x, z) => { const p = x - GS.x, q = z - GS.z; return [p * sin(f.a) + q * cos(f.a), p * cos(f.a) - q * sin(f.a)]; };
// The flight under someone's feet, if any.
export function flightUnder(p) {
  if (hypot(p.x - GS.x, p.z - GS.z) > GS.well + 0.3) return null;
  return flights.find((f) => { const [u, v] = along(f, p.x, p.z); return abs(v) < WIDE && abs(p.y - 1.72 - f.y - RISE * (u / GS.well + 1) / 2) < 0.75; });
}
// Those who stand on a staircase go where it goes. Returns how far they were turned.
export function carry(p) {
  const f = flightUnder(p);
  if (!f || f.a === f.was || abs(f.a - f.was) > 0.5) return 0;
  const d = f.a - f.was, r = hypot(p.x - GS.x, p.z - GS.z), a = atan2(p.x - GS.x, p.z - GS.z) + d;
  p.x = GS.x + sin(a) * r; p.z = GS.z + cos(a) * r;
  return d;
}

function flightGeometry() {
  const m = new Mason(SCALE), W = GS.well, N = 30, run = (W * 2) / N, slope = atan2(RISE, W * 2), long = hypot(RISE, W * 2);
  for (let i = 0; i < N; i++) {
    const z0 = -W + i * run, h = ((i + 1) * RISE) / N;
    m.slab("marble", STONE, -WIDE, WIDE, h - RISE / N - 0.1, h, z0, z0 + run, "bd");
    m.slab("cloth", 0x55101a, -0.85, 0.85, h, h + 0.012, z0, z0 + run, "dlr").slab("cloth", 0x3f0b12, -0.85, 0.85, h - RISE / N, h, z0 - 0.012, z0, "dflru");
  }
  // A bridge of stone beneath, cut to a shallow arch.
  const P = (k) => [-W + k * W * 2, k * RISE - 0.1 - 0.45 - 0.9 * (abs(k * 2 - 1) ** 2.2)], M = 18;
  for (let i = 0; i < M; i++) {
    const [za, ya] = P(i / M), [zb, yb] = P((i + 1) / M), ta = (i / M) * RISE, tb = ((i + 1) / M) * RISE, V = (x, y, z) => new T.Vector3(x, y, z);
    m.quad("trim", STONE, V(-WIDE, ya, za), V(WIDE, ya, za), V(WIDE, yb, zb), V(-WIDE, yb, zb));
    for (const s of [-1, 1]) { const q = [V(s * WIDE, ya, za), V(s * WIDE, yb, zb), V(s * WIDE, tb, zb), V(s * WIDE, ta, za)]; m.quad("trim", STONE, ...(s < 0 ? q : q.reverse())); }
  }
  for (const s of [-1, 1]) {
    m.at(s * (WIDE - 0.14), RISE / 2, 0, 0, () => { m.box("marble", STONE, 0, 1.12, 0, 0.3, 0.14, long - 0.4).box("marble", STONE, 0, 0.18, 0, 0.3, 0.16, long - 0.3); }, 1, -slope);
    for (let i = 0; i < 38; i++) { const k = (i + 0.7) / 38.4; m.lathe("marble", STONE, s * (WIDE - 0.14), k * RISE + 0.24, -W + k * W * 2, [[0.055, 0], [0.045, 0.1], [0.095, 0.28], [0.04, 0.54], [0.06, 0.82]], 5); }
    for (const e of [0, 1]) m.box("marble", STONE, s * (WIDE - 0.14), e * RISE + 0.55, (e * 2 - 1) * (W - 0.2), 0.36, 1.5, 0.36).ball("marble", STONE, s * (WIDE - 0.14), e * RISE + 1.44, (e * 2 - 1) * (W - 0.2), 0.36);
  }
  return m;
}

// The classrooms' doors, by the side of the tower they are on, and three that are not what they seem.
const CLASS = { w: [2, 3, 4, 5, 6], e: [2, 3, 6] }, open_ = (side, n) => CLASS[side]?.includes(n);
const ODD = { "1w": "tapestry", "6s": "tapestry", "5n": "door" };
export function grandStaircase(hang) {
  const { x, z, well: W, half: H } = GS, F0 = level(0), F1 = level(1), top = level(LAST) + GS.top, V = (a, b, c) => new T.Vector3(a, b, c);
  const x0 = x - H, x1 = x + H, z0 = z - H, z1 = z + H;
  const room = new Room("Grand Staircase", { place: "The Grand Staircase", lo: [x0, F0, z0], hi: [x1, top, z1], sees: ["Entrance Hall", "Seventh Floor", "Library"], open: (p) => p.y < level(2) + 1, gloom: [0.13, 0.095, 0.066] });
  const { m } = room;
  const light = (n, at) => ({ at, y: level(n) + 0.9, w: 1.7, h: 4, deep: 0.6 });
  const north = [], west = [], windows = [];
  for (let n = 2; n <= LAST; n++) for (const s of [-1, 1]) { north.push(light(n, x + s * 10.7)); windows.push([x + s * 10.7, n, z0, 0]); if (n > 4) { west.push(light(n, z + s * 10.7)); windows.push([z + s * 10.7, n, x0, 1]); } }
  m.chamber("wall", STONE, x0, x1, z0, z1, F0, top, {
    s: [{ at: x, y: F1, w: 6.4, h: 7.6, deep: 0 }],
    e: [4, ...CLASS.e].map((n) => ({ at: z, y: level(n), w: 2.4, h: 4, deep: 2 })),
    w: [...west, ...[7, ...CLASS.w].map((n) => ({ at: z, y: level(n), w: 2.4, h: 4, deep: 1.5 }))],
    n: north,
  });
  for (const [u, n, side, way] of windows) {
    m.at(way ? side - 0.5 : u, level(n) + 0.9, way ? u : side - 0.5, way ? PI / 2 : 0, () => m.pane("glass", 0xffffff, 1.7, 4));
    m.at(way ? side : u, level(n) + 0.9, way ? u : side, way ? PI / 2 : 0, () => m.frame("trim", STONE, 1.7, 4, 0.22, 0.12));
    room.sun(way ? side + 1.5 : u, level(n) + 3, way ? u : side + 1.5, 9);
  }
  m.slab("floor", STONE, x0, x1, F0 - 0.3, F0, z0, z1, "dlrbf");
  m.vault("trim", 0xe9e2d6, x0, x1, z0, z1, top - 6.4, 6, 1, 1, 0xd8cfc0, 0.42);
  // Four great shafts run the whole height, with lesser ones between.
  for (const i of [-1, 1]) for (const j of [-1, 1]) m.pillar(STONE, x + i * (W + 0.35), F0, z + j * (W + 0.35), 0.44, top - 6.2 - F0, 12);
  for (let n = 1; n <= LAST; n++) {
    const y = level(n);
    // The landing: a ring of floor round the well.
    for (const s of [-1, 1]) {
      m.slab("floor", STONE, x0, x1, y - 0.4, y, s < 0 ? z0 : z + W, s < 0 ? z - W : z1, "du").slab("floor", STONE, s < 0 ? x0 : x + W, s < 0 ? x - W : x1, y - 0.4, y, z - W, z + W, "du");
      const a = s < 0 ? z0 : z + W, b = s < 0 ? z - W : z1, c = s < 0 ? x0 : x + W, d = s < 0 ? x - W : x1;
      m.quad("floor", STONE, V(x0, y, b), V(x1, y, b), V(x1, y, a), V(x0, y, a)).quad("floor", STONE, V(c, y, z + W), V(d, y, z + W), V(d, y, z - W), V(c, y, z - W));
      m.quad("trim", STONE, V(x0, y - 0.4, a), V(x1, y - 0.4, a), V(x1, y - 0.4, b), V(x0, y - 0.4, b)).quad("trim", STONE, V(c, y - 0.4, z - W), V(d, y - 0.4, z - W), V(d, y - 0.4, z + W), V(c, y - 0.4, z + W));
      flat(x0, x1, a, b, y); flat(c, d, z - W, z + W, y);
      slab(x0, x1, a, b, y - 0.45, y - 0.05); slab(c, d, z - W, z + W, y - 0.45, y - 0.05);
      // Edge moulding, rails with a gap where the stairs land, and arches under the edge.
      for (const [px, pz, yaw] of [[x, z + s * W, 0], [x + s * W, z, PI / 2]]) m.at(px, y, pz, yaw, () => {
        m.box("trim", STONE, 0, -0.32, 0, W * 2, 0.62, 0.34);
        for (const e of [-1, 1]) m.at(e * (WIDE + 0.45 + (W - WIDE - 0.9) / 2), 0, 0, 0, () => rail(m, W - WIDE - 0.9));
        for (const e of [-1, 1]) m.box("marble", STONE, e * (WIDE + 0.3), 0.62, 0, 0.42, 1.24, 0.42, "d").ball("marble", STONE, e * (WIDE + 0.3), 1.42, 0, 0.38);
        const span = (W * 2) / 3;
        if (n > 1) for (let k = -1; k <= 1; k++) for (let i = 0; i < 12; i++) {
          // The spandrels of three arches carry each side.
          const g = (q) => { const e = 1 - abs(q * 2 - 1); return -2.1 + 1.6 * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2 * 0.95)); }, q0 = i / 12, q1 = (i + 1) / 12, X = (q) => (k - 0.5 + q) * span;
          for (const f of [-1, 1]) { const q = [V(X(q0), g(q0), f * 0.12), V(X(q1), g(q1), f * 0.12), V(X(q1), -0.6, f * 0.12), V(X(q0), -0.6, f * 0.12)]; m.quad("trim", STONE, ...(f > 0 ? q : q.reverse())); }
          m.quad("trim", STONE, V(X(q0), g(q0), -0.12), V(X(q1), g(q1), -0.12), V(X(q1), g(q1), 0.12), V(X(q0), g(q0), 0.12));
        }
      });
      if (n > 1) for (const e of [-1, 1]) for (const [px, pz] of [[x + e * W / 3, z + s * W], [x + s * W, z + e * W / 3]]) m.lathe("trim", STONE, px, y - RISE, pz, [[0.2, 0], [0.2, 0.2], [0.13, 0.3], [0.13, 3.6], [0.24, 3.95]], 8);
    }
    // Torches, and what hangs or stands along the four walls.
    for (const [side, yaw] of [["s", PI], ["e", -PI / 2], ["n", 0], ["w", PI / 2]]) {
      const P = (u, out = 0) => (side === "s" ? [x - u, z1 - out] : side === "n" ? [x + u, z0 + out] : side === "e" ? [x1 - out, z + u] : [x0 + out, z - u]);
      const way = (side === "s" && n <= 2) || (side === "e" && n === 4) || (side === "w" && n === 7) || open_(side, n), odd = ODD[n + side];
      const lit = (side === "n" && n > 1) || (side === "w" && n > 4);
      for (const u of [-8.2, 8.2]) { const [a, b] = P(u); if ((n + (u > 0 ? 1 : 0)) % 2 || way) torch(room, a, y + 2.5, b, yaw, 8.5); }
      const [dx, dz] = P(0);
      if (odd) m.at(dx, y, dz, yaw, () => { if (odd === "door") door(m, 2.1, 3.5, { colour: 0x8fb0b0 }); else m.at(0, 3.75, 0.12, 0, () => banner(m, 2.5, 3.9, [0x1f5a56, 0xd8a04a], 0.09)); });
      else if (side !== "s" && way) m.at(dx, y, dz, yaw, () => m.frame("trim", STONE, 2.4, 4, 0.34, 0.16, true, false));
      else if (!way && (n * 3 + side.charCodeAt(0)) % 5 < 2) m.at(dx, y, dz, yaw, () => door(m, 2.1, 3.5));
      else if (!way) hang(room, dx, y + 2.6, dz, yaw, 2.5, 3.2);
      if (!way && (n + side.charCodeAt(0)) % 3 === 0) for (const u of [-1.9, 1.9]) { const [a, b] = P(u, 0.6); m.at(a, y, b, yaw, () => armour(m)); solidAt(a, y, b, 0.7, 2, 0.7); }
      // Pictures, hung close, in all sizes, and one row above another.
      for (const s of [-1, 1]) {
        const spots = way && side === "s" ? [[6.4, 2.1, 1.3, 1.65], [6.4, 4.1, 1.1, 1.3], [9.9, 2.2, 1.5, 1.95], [9.9, 4.35, 1.2, 1.5]] : [[4.05, 1.95, 1.45, 1.9], [4.05, 4.1, 1.25, 1.55], [6.2, 2.2, 1.35, 1.75], [6.2, 4.3, 1.15, 1.45], ...(lit ? [] : [[10.3, 2.1, 1.5, 1.95], [10.3, 4.3, 1.2, 1.5]]), [8.2, 4.35, 0.95, 1.2]];
        for (const [u, h, w, tall] of spots) { const [a, b] = P(s * u); hang(room, a, y + h, b, yaw, w, tall); }
      }
    }
    room.lamp(x, y + 3, z, 7, PALE);
  }
  chandelier(room, x, top - 7.5, z, 2.6, 5, 24);
  // Below the first landing the well goes down to the ground floor.
  for (const [px, pz, yaw] of [[x, z0, 0], [x0, z, PI / 2], [x1, z, -PI / 2]]) m.at(px, F0, pz, yaw, () => door(m, 2.6, 4));
  room.lamp(x, F0 + 3, z, 10);

  // The flights share one set of meshes.
  const made = flightGeometry();
  room.ready = () => {
    const mould = made.build(room.mats);
    for (const f of flights) {
      f.group = mould.clone(); f.group.name = "Swinging stairs";
      f.group.traverse((o) => { o.matrixAutoUpdate = o === f.group; });
      f.group.position.set(x, f.y, z);
      room.group.add(f.group);
    }
    swing(clock.value);
  };
  deck([x - W - 0.2, x + W + 0.2, z - W - 0.2, z + W + 0.2], (X, Z, limit) => {
    let best = -Infinity;
    for (const f of flights) {
      const [u, v] = along(f, X, Z);
      if (abs(v) > WIDE - 0.05 || abs(u) > W + 0.2) continue;
      const h = f.y + (RISE * Math.max(0, Math.min(1, (u / W + 1) / 2)));
      if (h <= limit && h > best) best = h;
    }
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
