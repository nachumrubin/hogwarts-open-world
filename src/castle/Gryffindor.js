// The seventh-floor corridor with the Fat Lady at its end, and what she guards: the
// common room, the two stairs, and the boys' dormitory at the top of the tower.
import * as T from "three";
import { Room, FIRE, PALE } from "./Room";
import { level, flat, disc, wall, slab, ring, drum, spiral, gate, deck } from "./Frame";
import { STONE, WOOD, DARK, GOLD, IRON, torch, armour, banner, chandelier, armchair, table, chair, bookcase, rug, solidAt } from "./Props";
import { clock } from "../kit";

const { sin, cos, PI, hypot, min, max } = Math;
export const GT = { x: -350, z: -195.5, r: 10, wall: 1.4 };
const F7 = level(7), LOW = 7.5, UP = 9, DORM = F7 + UP, V = (x, y, z) => new T.Vector3(x, y, z);
// Stair turrets, by the way they lie from the middle of the tower.
const REACH = 13.2, TURRET = 2.4, BOYS = -PI / 4, GIRLS = (-3 * PI) / 4;
const turret = (a) => [GT.x + sin(a) * REACH, GT.z + cos(a) * REACH];
export const turrets = [BOYS, GIRLS].map((a) => ({ a, at: turret(a), r: TURRET + 0.6 }));
export const lady = { open: 0, want: 0, spoke: -99, gate: null };

export function corridor(hang, portrait) {
  const x0 = GT.x + GT.r + GT.wall + 0.1, x1 = -314, z0 = GT.z - 2.1, z1 = GT.z + 2.1, H = 5.4;
  const room = new Room("Seventh Floor", { place: "The Seventh-Floor Corridor", lo: [x0, F7, z0], hi: [x1, F7 + H, z1], sees: ["Grand Staircase", "Gryffindor Common Room"], open: () => false });
  const { m } = room, ways = [-319.2, -324.4, -329.6, -334.8];
  m.slab("floor", STONE, x0, x1 + 1.6, F7 - 0.3, F7, z0, z1, "dlrbf").slab("cloth", 0x55101a, x0 + 0.4, x1 + 1, F7, F7 + 0.014, GT.z - 0.9, GT.z + 0.9, "dlrbf");
  const lights = ways.map((at) => ({ at, y: F7 + 1, w: 1.3, h: 3, deep: 0.5 }));
  m.chamber("wall", STONE, x0, x1, z0, z1, F7, F7 + H, { n: lights.filter((_, i) => i % 2 === 0), s: lights.filter((_, i) => i % 2), e: [{ at: GT.z, y: F7, w: 2.4, h: 4, deep: 0 }], w: [{ at: GT.z, y: F7 + 0.25, w: 1.7, h: 2.35, deep: 1.5 }] });
  ways.forEach((at, i) => { const s = i % 2 ? 1 : -1, z = s < 0 ? z0 : z1; m.at(at, F7 + 1, z + s * 0.4, s < 0 ? 0 : PI, () => m.pane("glass", 0xffffff, 1.3, 3)); m.at(at, F7 + 1, z, s < 0 ? 0 : PI, () => m.frame("trim", STONE, 1.3, 3, 0.2, 0.1)); room.sun(at, F7 + 2.5, z - s, 9); hang(room, at, F7 + 2.1, s < 0 ? z1 : z0, s < 0 ? PI : 0, 1.25, 1.65); });
  m.vault("trim", 0xe9e2d6, x0, x1, z0, z1, F7 + 3.4, 1.8, 5, 1, 0xd8cfc0, 0.16);
  for (const at of [-316.6, -321.8, -327, -332.2]) for (const s of [-1, 1]) { const z = s < 0 ? z0 : z1; if ((at * 10) % 4 === 0 ? s > 0 : s < 0) torch(room, at, F7 + 2.3, z, s < 0 ? 0 : PI, 5); else { m.at(at, F7, z - s * 0.5, s < 0 ? 0 : PI, () => armour(m)); solidAt(at, F7, z - s * 0.5, 0.7, 2, 0.7); } }
  torch(room, x0, F7 + 2.5, GT.z - 1.6, PI / 2, 4); torch(room, x0, F7 + 2.5, GT.z + 1.6, PI / 2, 4);
  // The Fat Lady's picture is the door. It is hung on the south side and swings out into the corridor.
  const hinge = new T.Group(), leaf = portrait(room, "lady", 2, 2.65);
  hinge.position.set(x0 + 0.2, F7 + 0.12, GT.z + 1);
  leaf.position.set(1, 1.325, 0.02);
  hinge.rotation.y = PI / 2;
  hinge.add(leaf);
  room.extras.push(hinge);
  room.updates.push((dt, p) => {
    const d = hypot(p.x - x0, p.z - GT.z), level_ = Math.abs(p.y - 1.72 - F7) < 1.5, inside = p.x < x0;
    // She asks, and it is not a hard question for a Gryffindor.
    const near = level_ && d < (inside ? 3.4 : 4.8);
    if (near && !lady.want && !lady.asked) { lady.asked = clock.value; if (!inside) lady.say = "“Password?”"; }
    if (lady.asked && !lady.want && clock.value - lady.asked > (inside ? 0 : 1.2)) { lady.want = 1; if (!inside) lady.say = "“Fortuna Major”  ·  The portrait swings forward"; }
    if (d > 7 && lady.want) { lady.want = 0; lady.asked = 0; }
    if (d > 7) lady.asked = 0;
    lady.open += (lady.want - lady.open) * (1 - Math.exp(-dt * 2.6));
    hinge.rotation.y = PI / 2 + 1.95 * lady.open;
    lady.gate.open = lady.open > 0.45;
  });
  flat(x0, x1 + 1.6, z0, z1, F7);
  flat(GT.x + GT.r - 0.4, x0 + 0.2, GT.z - 0.95, GT.z + 0.95, F7 + 0.12);
  for (const s of [-1, 1]) wall((x0 + x1) / 2, GT.z + s * 2.8, x1 - x0 + 1, 1.4, F7 - 0.5, F7 + H + 1);
  for (const s of [-1, 1]) wall(x0 - 0.7, GT.z + s * 2, 1.4, 2.3, F7 - 0.5, F7 + H);
  wall(x0 - 0.7, GT.z, 1.4, 2, F7 + 2.6, F7 + H, 0, true);
  lady.gate = gate(wall(x0, GT.z, 0.3, 2.4, F7 - 0.5, F7 + 4));
  slab(x0, x1, z0, z1, F7 + 4.3, F7 + H);
  return room;
}

const facing = (a) => a + PI; // things on the round wall look to the middle
function onWall(a, r = GT.r) { return [GT.x + sin(a) * r, GT.z + cos(a) * r, facing(a)]; }

export function commonRoom(hang) {
  const { x, z, r } = GT, H = LOW;
  const room = new Room("Gryffindor Common Room", { place: "Gryffindor Common Room", lo: [x - r, F7, z - r], hi: [x + r, F7 + H, z + r], round: [x, z, r], sees: ["Seventh Floor", "Boys’ Staircase", "Girls’ Staircase"], open: () => false, gloom: [0.17, 0.095, 0.06] });
  const { m } = room, seats = [0, -PI / 2];
  const holes = [{ a: PI / 2, y: F7 + 0.1, w: 1.7, h: 2.4, deep: 0.3 }, { a: BOYS, y: F7, w: 1.5, h: 2.7, deep: 1 }, { a: GIRLS, y: F7, w: 1.5, h: 2.7, deep: 1 }, ...seats.map((a) => ({ a, y: F7 + 1, w: 1.9, h: 4, deep: 0.9 }))];
  m.round("wall", STONE, x, z, r, F7, F7 + H, holes);
  // Scarlet hangings and dark panelling soften the stone.
  m.round("panel", STONE, x, z, r - 0.06, F7, F7 + 1.25, holes.map((h) => ({ ...h, y: F7, h: 3, arch: false, deep: 0 })).filter((h) => h.a !== 0 && h.a !== -PI / 2));
  m.poly("planks", 0xd8c0a4, Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * PI * 2; return V(x + sin(a) * (r + 0.1), F7, z + cos(a) * (r + 0.1)); }));
  m.poly("planks", 0x8a7460, Array.from({ length: 32 }, (_, i) => { const a = (-i / 32) * PI * 2; return V(x + sin(a) * (r + 0.1), F7 + H, z + cos(a) * (r + 0.1)); }));
  for (let i = -3; i <= 3; i++) { const u = i * 2.6, half = Math.sqrt(r * r - u * u); m.beam("oak", DARK, [x + u, F7 + H - 0.25, z - half], [x + u, F7 + H - 0.25, z + half], 0.32, 0.5); }
  m.at(x, F7, z, 0, () => rug(m, 7.4, 6, 0x5e0f16, GOLD));
  for (const a of seats) {
    const [X, Z, yaw] = onWall(a, r + 0.75), [sx, sz] = onWall(a, r - 0.32);
    m.at(X, F7 + 1, Z, yaw, () => m.pane("glass", 0xffffff, 1.9, 4));
    m.at(sx, F7, sz, yaw, () => { m.box("oak", DARK, 0, 0.26, 0, 2.3, 0.5, 0.6).box("cloth", 0x6f1a1c, 0, 0.55, 0, 2.2, 0.1, 0.56); });
    solidAt(sx, F7, sz, 2.3, 0.5, 0.7, yaw);
    const [lx, lz] = onWall(a, r - 1.4); room.sun(lx, F7 + 3, lz, 14);
  }
  // The fire.
  const FY = PI, [fx, fz] = onWall(FY, r - 0.45);
  m.at(fx, F7, fz, 0, () => {
    m.box("trim", STONE, -1.35, 1.1, 0, 0.7, 2.2, 1).box("trim", STONE, 1.35, 1.1, 0, 0.7, 2.2, 1).box("trim", STONE, 0, 2.35, 0.05, 3.7, 0.36, 1.2).box("wall", STONE, 0, 4.9, -0.12, 2.8, 4.9, 0.8);
    m.box("plain", 0x0b0807, 0, 1.05, -0.36, 2, 2.1, 0.12).box("trim", 0xb0a79a, 0, 0.06, 0.5, 3.4, 0.12, 1.7);
    m.beam("oak", 0x3a2a20, [-0.6, 0.28, 0.05], [0.55, 0.24, -0.1], 0.2).beam("oak", 0x3a2a20, [-0.5, 0.25, -0.15], [0.6, 0.34, 0.12], 0.17).beam("oak", 0x2c211a, [-0.3, 0.44, 0.1], [0.35, 0.5, -0.12], 0.15);
    for (const s of [-1, 1]) { m.beam("plain", IRON, [s * 0.75, 0, 0.35], [s * 0.75, 0.62, 0.35], 0.06).ball("gilt", GOLD, s * 0.75, 0.68, 0.35, 0.13); m.lathe("gilt", GOLD, s * 1.5, 2.53, 0.3, [[0.09, 0], [0.03, 0.06], [0.03, 0.3], [0.07, 0.34]], 8); room.candle(fx + s * 1.5, F7 + 3.16, fz + 0.3); }
  });
  solidAt(fx, F7, fz, 3.7, 6, 1.1);
  [[0, 0.42, 0.62], [-0.38, 0.34, 0.5], [0.36, 0.36, 0.52], [-0.14, 0.6, 0.36], [0.18, 0.3, 0.42]].forEach(([a, b, s]) => room.fires.push({ x: fx + a, y: F7 + b + 0.1, z: fz + 0.05, size: s }));
  room.lamp(fx, F7 + 0.9, fz + 0.7, 22, FIRE).lamp(fx, F7 + 1.8, fz + 2.6, 5, FIRE);
  hang(room, fx, F7 + 4.35, fz + 0.3, 0, 1.7, 2.1, "lion");
  // Squashy armchairs drawn up to it.
  for (const [a, b, yaw, w] of [[-2.7, -5.6, 0.9, 1.05], [2.7, -5.6, -0.9, 1.05], [0, -3.4, PI, 2.3], [-3.3, -3.4, 1.35, 1.05], [3.4, -3.2, -1.3, 1.05]]) { m.at(x + a, F7, z + b, yaw, () => armchair(m, w)); solidAt(x + a, F7, z + b, w, 0.7, 0.85, yaw); }
  m.at(x, F7, z - 5.3, 0, () => table(m, 1.2, 0.7, 0.45)); solidAt(x, F7, z - 5.3, 1.2, 0.45, 0.7);
  // Tables for homework, one with a game of wizard chess on it.
  for (const [a, b, yaw, chess] of [[4.6, 3.6, 0.5, 1], [-1.2, 4.6, 0.1, 0], [-5.2, 1.6, 1.3, 0]]) {
    m.at(x + a, F7, z + b, yaw, () => {
      table(m, 1.6, 1);
      for (const s of [-1, 1]) m.at(0, 0, s * 0.85, s > 0 ? PI : 0, () => chair(m, 1.1));
      if (chess) { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const X = (i - 3.5) * 0.075, Z = (j - 3.5) * 0.075; m.box("plain", (i + j) % 2 ? 0xc9b088 : 0x2a1710, X, 0.795, Z, 0.074, 0.02, 0.074, "d"); if (j < 2 || j > 5) m.lathe("gilt", j < 2 ? 0xd9cdb2 : 0x3a1512, X, 0.805, Z, [[0.025, 0], [0.012, 0.03], [0.02, 0.06], [0.006, j === 0 || j === 7 ? 0.115 : 0.08]], 6); } }
      else { m.at(-0.3, 0.8, 0.1, 0.3, () => m.box("cloth", 0x4d1a14, 0, 0, 0, 0.3, 0.06, 0.4)).at(-0.28, 0.86, 0.1, 0.05, () => m.box("cloth", 0x1a3050, 0, 0, 0, 0.26, 0.05, 0.36)); m.at(0.2, 0.79, -0.05, -0.2, () => m.box("plain", 0xd9c9a2, 0, 0, 0, 0.3, 0.006, 0.44)); m.lathe("plain", 0x14161f, 0.5, 0.78, 0.2, [[0.05, 0], [0.05, 0.06], [0.02, 0.08]], 7); }
    });
    solidAt(x + a, F7, z + b, 1.7, 0.75, 1.5, yaw);
    room.candle(x + a + 0.55 * cos(yaw), F7 + 1.12, z + b - 0.55 * sin(yaw)); room.lamp(x + a, F7 + 1.6, z + b, 3.4, PALE);
  }
  for (const a of [PI / 6, (3 * PI) / 4]) { const [X, Z, yaw] = onWall(a, r - 0.35); m.at(X, F7, Z, yaw, () => bookcase(m, 2.3, 2.7)); solidAt(X, F7, Z, 2.4, 2.7, 0.5, yaw); }
  { const [X, Z, yaw] = onWall(PI / 3, r - 0.1); m.at(X, F7 + 1.95, Z, yaw, () => { // the notice board
    m.box("oak", DARK, 0, 0, 0.02, 1.7, 1.15, 0.07).box("cloth", 0x7c5a36, 0, 0, 0.06, 1.56, 1.01, 0.02);
    [[-0.5, 0.2, 0.34, 0.42, 0.05], [-0.1, 0.25, 0.28, 0.3, -0.08], [0.35, 0.12, 0.4, 0.5, 0.03], [-0.3, -0.26, 0.4, 0.26, -0.03], [0.1, -0.22, 0.24, 0.32, 0.1], [0.55, -0.32, 0.26, 0.22, -0.1]].forEach(([a, b, w, h, q], i) => m.at(a, b, 0.075 + i * 0.002, 0, () => m.box("plain", [0xe0d2ac, 0xd6c08c, 0xe8dfc6][i % 3], 0, 0, 0, w, h, 0.004), 1, 0, q));
  }); }
  for (const a of [PI / 12 * 5, PI / 12 * 7, -PI / 3, -PI / 6, -PI / 1.5, -PI / 1.2, (5 * PI) / 6]) { const [X, Z, yaw] = onWall(a, r - 0.02); if (Math.abs(a) > 2.5 || a === -PI / 3) m.at(X, F7 + 5.9, Z, yaw, () => banner(m, 1.5, 3.4, "Gryffindor")); else torch(room, X, F7 + 2.5, Z, yaw, 4.5); }
  for (const [a, h, w, t] of [[PI / 4, 4.6, 1.3, 1.65], [PI / 2, 4.6, 1.5, 1.9], [(2 * PI) / 3, 3.3, 1.4, 1.8], [PI / 12, 4, 1.2, 1.5], [BOYS, 4.7, 1.3, 1.6], [GIRLS, 4.7, 1.3, 1.6], [-PI / 12 * 5, 3.5, 1.2, 1.5]]) { const [X, Z, yaw] = onWall(a, r - 0.02); hang(room, X, F7 + h, Z, yaw, w, t); }
  chandelier(room, x, F7 + 4.4, z, 1.3, 2.8, 14);
  for (const a of [BOYS, GIRLS]) { const [X, Z, yaw] = onWall(a, r); m.at(X, F7, Z, yaw, () => m.frame("trim", STONE, 1.5, 2.7, 0.24, 0.12, true, false)); }

  disc(x, z, r - 0.05, F7);
  ring(x, z, r - 0.1, r + GT.wall, F7 - 1, F7 + H, [[PI / 2, 0.95, F7, F7 + 2.5], [BOYS, 0.8, F7, F7 + 2.8], [GIRLS, 0.8, F7, F7 + 2.8]]);
  drum(x, z, r + 1.2, F7 + H - 0.5, DORM - 0.1, true);
  return room;
}

// A turret with a stone stair winding up round a pillar.
export function spiralRoom(which) {
  const boys = which === "Boys", a = boys ? BOYS : GIRLS, [X, Z] = turret(a), TURN = 4.5, turns = 2, back = a + PI, dir = 1, top = F7 + TURN * turns;
  const room = new Room(which + "’ Staircase", { place: which + "’ Staircase", lo: [X - TURRET, F7, Z - TURRET], hi: [X + TURRET, top + 3.6, Z + TURRET], round: [X, Z, TURRET], sees: ["Gryffindor Common Room", ...(boys ? ["Boys’ Dormitory"] : [])], open: () => false });
  const { m } = room, holes = [{ a: back, y: F7, w: 1.5, h: 2.7, deep: 1.1 }, ...(boys ? [{ a: back, y: top, w: 1.5, h: 2.7, deep: 1.1 }] : [])];
  // Facets are narrow here, so the doorway is cut from one wide side of an octagon turned to face the tower.
  m.round("wall", STONE, X, Z, TURRET, F7, top + 3.6, holes, true, 8, back);
  m.lathe("trim", STONE, X, F7, Z, [[0.34, 0], [0.34, top + 3.6 - F7]], 10);
  m.poly("floor", 0xb8aea2, Array.from({ length: 16 }, (_, i) => V(X + sin(i * PI / 8) * TURRET * 1.12, F7 - 0.12, Z + cos(i * PI / 8) * TURRET * 1.12)));
  const N = 22, flat_ = 0.08, G = (k) => min(1, max(0, (k - flat_) / (1 - flat_ * 2)));
  const step = (y0, y1, k0, k1, y0b = y0) => {
    const p0 = back + dir * k0 * PI * 2, p1 = back + dir * k1 * PI * 2, P = (p, r, y) => V(X + sin(p) * r, y, Z + cos(p) * r), R = TURRET + 0.16;
    m.poly("floor", 0xece2d4, [P(p0, 0.3, y1), P(p0, R, y1), P(p1, R, y1), P(p1, 0.3, y1)]);
    m.quad("trim", STONE, P(p0, R, y0), P(p0, R, y1), P(p0, 0.3, y1), P(p0, 0.3, y0));
    m.poly("trim", 0xcfc6b8, [P(p1, 0.3, y0b - 0.24), P(p1, R, y0b - 0.24), P(p0, R, y0 - 0.3), P(p0, 0.3, y0 - 0.3)]);
  };
  for (let t = 0; t < turns; t++) for (let i = 0; i < N; i++) { const h0 = G(i / N), h1 = G((i + 1) / N), y = (h) => F7 + (t + h) * TURN; step(y(h0), y(h1), i / N, (i + 1) / N, y(h1)); }
  for (let i = 0; i < 2; i++) step(F7 - 0.1, F7, 1 - flat_ + (i * flat_) / 2, 1 - flat_ + ((i + 1) * flat_) / 2);
  if (boys) for (let i = 0; i < 2; i++) step(top - 0.1, top, (i * flat_) / 2, ((i + 1) * flat_) / 2);
  for (let i = 0; i < turns * 2 + 1; i++) { const q = a + (i % 2 ? 0.9 : -0.9), y = F7 + 2.4 + i * 2.1; if (y < top + 2.6) torch(room, X + sin(q) * TURRET, y, Z + cos(q) * TURRET, q + PI, 3.2); }
  for (let y = F7 + 2; y < top + 3; y += 3) room.lamp(X, y, Z, 1.6);
  spiral(X, Z, 0.4, TURRET, back, dir, F7, TURN, turns, flat_);
  ring(X, Z, TURRET - 0.12, TURRET + 0.5, F7 - 1, top + 4, [[back, 0.72, F7, F7 + 2.6], ...(boys ? [[back, 0.72, top, top + 2.6]] : [])]);
  drum(X, Z, 0.34, F7, top + 4);
  // The thickness of the wall between the turret and the tower.
  const pass = (y) => { const c = cos(a), s = sin(a), r0 = GT.r - 0.2, r1 = REACH - TURRET + 0.3; deck([X - 5, X + 5, Z - 5, Z + 5], (px, pz) => { const u = (px - GT.x) * s + (pz - GT.z) * c, v = (px - GT.x) * c - (pz - GT.z) * s; return u > r0 && u < r1 && Math.abs(v) < 0.72 ? y : -Infinity; }); m.at(GT.x + s * 10.4, y, GT.z + c * 10.4, a, () => m.box("floor", STONE, 0, -0.05, 0, 1.5, 0.1, 1.9, "d")); };
  pass(F7); if (boys) pass(top);
  if (boys) return room;
  // "The stairs will turn into a slide": no boy has ever got more than six steps up.
  room.updates.push((dt, p) => {
    const d = hypot(p.x - X, p.z - Z), up = p.y - 1.72 - F7;
    if (d < TURRET && up > 1.15 && !room.slide) { room.slide = 1; room.say = "A wail like a klaxon  ·  The stairs melt into a slide"; }
    if (!room.slide) return;
    const q = Math.atan2(p.x - X, p.z - Z) - dir * dt * 3.1 * (0.3 + room.slide), r = max(1.2, d);
    room.slide = min(1, room.slide + dt);
    p.x = X + sin(q) * r; p.z = Z + cos(q) * r;
    if (up < 0.12 || d > TURRET) { room.slide = 0; const [bx, bz] = [GT.x + sin(a) * 9, GT.z + cos(a) * 9]; p.x = bx; p.z = bz; }
  });
  return room;
}

export function dormitory() {
  const { x, z, r } = GT, D = DORM, H = 4.2;
  const room = new Room("Boys’ Dormitory", { place: "The Boys’ Dormitory", lo: [x - r, D, z - r], hi: [x + r, D + H + 5, z + r], round: [x, z, r], sees: ["Boys’ Staircase"], open: () => false, gloom: [0.12, 0.075, 0.055] });
  const { m } = room, beds = [0.12, 1.32, 2.52, -2.52, -1.62].map((a) => Math.round(a / (PI / 12)) * (PI / 12)), sills = [beds[0] + PI / 6, beds[1] + PI / 6, beds[2] + PI / 6, beds[3] + PI / 6, -PI / 12 * 5].map((a) => Math.round(a / (PI / 12)) * (PI / 12));
  const panes = [...new Set(sills.map((a) => +a.toFixed(4)))].filter((a) => Math.abs(a - BOYS) > 0.3);
  m.round("wall", STONE, x, z, r, D, D + H, [{ a: BOYS, y: D, w: 1.5, h: 2.7, deep: 1 }, ...panes.map((a) => ({ a, y: D + 1.1, w: 1.15, h: 2.6, deep: 0.9 }))]);
  m.poly("planks", 0xc8ae90, Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * PI * 2; return V(x + sin(a) * (r + 0.1), D, z + cos(a) * (r + 0.1)); }));
  // The cone of the tower roof, with its rafters.
  m.lathe("planks", 0x8a7460, x, D + H, z, [[r + 0.2, 0], [1, 5]], 24, { inside: true }).lathe("planks", 0x6a5848, x, D + H + 5, z, [[1, 0], [0, 0.02]], 12, { inside: true });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2 + 0.13; m.beam("oak", DARK, [x + sin(a) * r, D + H - 0.05, z + cos(a) * r], [x + sin(a) * 0.9, D + H + 4.75, z + cos(a) * 0.9], 0.24, 0.34); }
  for (const a of panes) { const [X, Z, yaw] = onWall(a, r + 0.7), [lx, lz] = onWall(a, r - 1.2); m.at(X, D + 1.1, Z, yaw, () => m.pane("glass", 0xffffff, 1.15, 2.6)); room.sun(lx, D + 2.6, lz, 7); }
  { const [X, Z, yaw] = onWall(BOYS, r); m.at(X, D, Z, yaw, () => m.frame("trim", STONE, 1.5, 2.7, 0.24, 0.12, true, false)); }
  // Five four-posters hung with deep red velvet, a trunk at each foot.
  beds.forEach((a, i) => {
    const [X, Z, yaw] = onWall(a, r - 1.55), RED = 0x5a0c14;
    m.at(X, D, Z, yaw, () => {
      m.box("oak", DARK, 0, 0.36, 0, 1.5, 0.3, 2.3).box("cloth", 0xcfc4ae, 0, 0.6, 0, 1.4, 0.22, 2.2).box("cloth", 0x7a1218, 0, 0.7, 0.35, 1.52, 0.1, 1.6).box("cloth", GOLD, 0, 0.715, -0.4, 1.53, 0.1, 0.14).box("cloth", 0xe6dfd0, 0, 0.8, -0.82, 0.86, 0.17, 0.45);
      for (const s of [-1, 1]) for (const e of [-1, 1]) m.lathe("oak", DARK, s * 0.78, 0, e * 1.15, [[0.075, 0], [0.075, 0.5], [0.045, 0.6], [0.065, 1.1], [0.04, 1.9], [0.07, 2.42]], 7);
      m.box("oak", DARK, 0, 2.46, 0, 1.75, 0.13, 2.5).box("oak", DARK, 0, 1.3, -1.18, 1.5, 1.6, 0.07);
      for (const s of [-1, 1]) m.box("cloth", RED, s * 0.86, 2.3, 0, 0.03, 0.34, 2.42);
      m.box("cloth", RED, 0, 2.3, 1.2, 1.7, 0.34, 0.03).box("cloth", GOLD, 0, 2.13, 1.205, 1.7, 0.035, 0.04);
      // Curtains gathered at the posts, one bed's drawn closed.
      const fold = (s, e, w, long) => { for (let k = 0; k < 6; k++) m.lathe("cloth", k % 2 ? RED : 0x470910, s * (0.83 + 0.03 * (k % 2)), 0.3, e * (1.1 - (k + 0.5) * w * long), [[0.055, 0], [0.05, 0.9], [0.06, 1.95]], 6); };
      for (const s of [-1, 1]) { fold(s, 1, 0.09, i === 3 && s > 0 ? 2.4 : 1); fold(s, -1, 0.09, i === 3 && s > 0 ? 2.1 : 1); }
      m.at(0, 0, 1.62, 0, () => { m.box("oak", [0xb08a68, 0x8a5a3a, 0x705040, 0xa0825c, 0x7c4a34][i], 0, 0.27, 0, 1.05, 0.46, 0.55).box("oak", DARK, 0, 0.52, 0, 1.09, 0.1, 0.59); for (const s of [-1, 1]) m.box("gilt", 0x6a5630, s * 0.36, 0.3, 0, 0.06, 0.56, 0.6); m.box("gilt", GOLD, 0, 0.42, 0.29, 0.12, 0.14, 0.03); });
      m.at(1.15, 0, -0.95, 0, () => { m.box("oak", WOOD, 0, 0.3, 0, 0.5, 0.6, 0.45).box("oak", DARK, 0, 0.62, 0, 0.56, 0.05, 0.5).lathe("gilt", GOLD, 0, 0.645, 0, [[0.09, 0], [0.09, 0.015], [0.025, 0.03], [0.025, 0.07]], 9); });
    });
    const c = cos(yaw), s = sin(yaw);
    room.candle(X + 1.15 * c - 0.95 * s, D + 1.06, Z - 1.15 * s - 0.95 * c); room.lamp(X + 1.15 * c - 0.6 * s, D + 1.35, Z - 1.15 * s - 0.6 * c, 2.6, PALE);
    solidAt(X, D, Z, 1.7, 1.1, 2.4, yaw); solidAt(X + 1.62 * s, D, Z + 1.62 * c, 1.1, 0.5, 0.6, yaw);
    const [bx, bz, by] = onWall(a, r - 0.1); m.at(bx, D + 3.95, bz, by, () => banner(m, 0.9, 1.2, "Gryffindor"));
  });
  // The stove in the middle keeps the room warm.
  m.lathe("plain", 0x2a2526, x, D, z, [[0.62, 0], [0.62, 0.12], [0.5, 0.18], [0.5, 1.1], [0.58, 1.18], [0.3, 1.45], [0.14, 1.5]], 14).lathe("plain", 0x201c1d, x, D + 1.45, z, [[0.13, 0], [0.13, H + 3.6]], 10);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; room.fires.push({ x: x + sin(a) * 0.52, y: D + 0.62, z: z + cos(a) * 0.52, size: 0.17 }); m.at(x + sin(a) * 0.5, D + 0.62, z + cos(a) * 0.5, a, () => m.frame("plain", 0x3a3233, 0.3, 0.34, 0.05, 0.05, true, false)); room.lamp(x + sin(a) * 0.9, D + 0.7, z + cos(a) * 0.9, 3.6, FIRE); }
  drum(x, z, 0.66, D, D + 1.5);
  m.at(x, D, z, 0, () => m.lathe("cloth", 0x5a0d14, 0, 0.012, 0, [[2.6, 0], [2.5, 0.004], [0.6, 0.006]], 28).lathe("cloth", GOLD, 0, 0.018, 0, [[2.35, 0], [2.25, 0.003]], 28));
  for (const a of [BOYS + 0.8, -PI / 2]) { const [X, Z, yaw] = onWall(a, r); if (!panes.some((q) => Math.abs(q - a) < 0.2)) torch(room, X, D + 2.4, Z, yaw, 4); }
  disc(x, z, r - 0.05, D);
  ring(x, z, r - 0.1, r + GT.wall, D - 1, D + H + 1, [[BOYS, 0.8, D, D + 2.8]]);
  drum(x, z, r, D + H + 0.6, D + H + 5, true);
  return room;
}
