// The library, on the fourth floor: "tens of thousands of books; thousands of shelves;
// hundreds of narrow rows". The Restricted Section lies behind a rope at the far end.
import { Room, PALE } from "./Room";
import { level, flat, wall, slab } from "./Frame";
import { STONE, DARK, GOLD, IRON, torch, bookcase, table, chair, chandelier, solidAt } from "./Props";

const { PI } = Math;
export const LB = { x0: -285.5, x1: -236, z0: -213, z1: -182.5, h: 9.6 };
const F4 = level(4);
export const looking = [-238.2, -188, F4]; // the mirror in the Restricted Section
export function libraryHall(hang) {
  const { x0, x1, z0, z1, h: H } = LB, door = -195.5;
  const room = new Room("Library", { place: "The Library", lo: [x0, F4, z0], hi: [x1, F4 + H, z1], sees: ["Grand Staircase"], open: () => false, gloom: [0.19, 0.145, 0.1] });
  const { m } = room, xs = [-278, -269.5, -261, -252.5, -242].map((at) => ({ at, y: F4 + 1.8, w: 2.4, h: 6.4, deep: 0.8 }));
  m.slab("planks", 0xe0c8ac, x0, x1, F4 - 0.3, F4, z0, z1, "dlrbf");
  m.chamber("wall", STONE, x0, x1, z0, z1, F4, F4 + H, { n: xs, w: [{ at: door, y: F4, w: 2.4, h: 4, deep: 0 }] });
  for (const o of xs) { m.at(o.at, o.y, z0 - 0.6, 0, () => m.pane("glass", 0xffffff, o.w, o.h)); m.at(o.at, o.y, z0, 0, () => m.frame("trim", STONE, o.w, o.h, 0.26, 0.14)); room.sun(o.at, F4 + 5, z0 + 2.4, 20); }
  m.at(x0, F4, door, PI / 2, () => m.frame("trim", STONE, 2.4, 4, 0.34, 0.16, true, false));
  m.vault("trim", 0xe9e2d6, x0, x1, z0, z1, F4 + 5.6, 3.8, 5, 3, 0xd8cfc0, 0.2);
  const W = (x1 - x0) / 5, D = (z1 - z0) / 3;
  for (let i = 1; i < 5; i++) for (const j of [1, 2]) { const x = x0 + i * W, z = z0 + j * D; m.pillar(STONE, x, F4, z, 0.36, 5.7, 10); wall(x, z, 0.9, 0.9, F4, F4 + 5.6); }
  // A broad way runs from the door. Shelves stand in rows on the south side and tables under the windows.
  const row = (x, z, long, h = 4.4) => { m.at(x + 0.24, F4, z, PI / 2, () => bookcase(m, long, h)).at(x - 0.24, F4, z, -PI / 2, () => bookcase(m, long, h)); solidAt(x, F4, z, 0.95, h, long); };
  for (let x = -281; x < -250; x += 3.1) row(x, -187.4, 8.6);
  for (let x = -283.2; x < -251; x += 5.35) m.at(x, F4, z1 - 0.25, PI, () => bookcase(m, 3, 4.9));
  for (const x of [-282, -273.7, -265.2, -256.7]) { m.at(x, F4, z0 + 0.26, 0, () => bookcase(m, 2.6, 4.9)); solidAt(x, F4, z0 + 0.26, 2.6, 4.9, 0.6); }
  for (const x of [-277.4, -268.9, -260.4]) for (const z of [-207.8, -201.6]) {
    m.at(x, F4, z, 0, () => {
      table(m, 3.6, 1.3);
      for (const s of [-1, 1]) for (const u of [-1.1, 0, 1.1]) m.at(u, 0, s * 0.95, s > 0 ? PI : 0, () => chair(m));
      let n = Math.round(Math.abs(x * 31 + z * 17));
      for (let i = 0; i < 6; i++) { n = (n * 7621 + 1) % 32768; m.at(-1.5 + (n % 100) / 33, 0.8 + (i % 2) * 0.05, ((n >> 5) % 100) / 100 - 0.5, n % 7, () => m.box("cloth", [0x4a1414, 0x1b2f4a, 0x23402a, 0x5a3c18][n % 4], 0, 0, 0, 0.26, 0.055, 0.36)); }
      m.lathe("gilt", GOLD, 0, 0.78, 0, [[0.13, 0], [0.12, 0.02], [0.03, 0.05], [0.03, 0.3], [0.06, 0.32]], 9);
    });
    solidAt(x, F4, z, 3.6, 0.75, 1.3); room.candle(x, F4 + 1.42, z); room.lamp(x, F4 + 1.8, z, 5, PALE);
  }
  // Madam Pince's desk watches the door.
  m.at(-281.6, F4, -200.6, PI / 2, () => { table(m, 2.4, 1); m.box("panel", STONE, 0, 0.4, 0.4, 2.2, 0.75, 0.08).at(0, 0, -0.8, 0, () => chair(m, 1.5)); m.lathe("gilt", GOLD, 0.8, 0.78, 0, [[0.1, 0], [0.03, 0.03], [0.03, 0.22]], 8); });
  solidAt(-281.6, F4, -200.6, 1, 0.75, 2.4); room.candle(-281.6, F4 + 1.32, -201.4);
  // The Restricted Section.
  const line = -248.4;
  for (let z = z0 + 0.6; z < z1; z += 2.35) if (Math.abs(z - door) > 1.6) { m.lathe("gilt", 0x8c6a2c, line, F4, z, [[0.2, 0], [0.18, 0.04], [0.035, 0.08], [0.035, 0.95], [0.08, 1], [0, 1.08]], 9); if (Math.abs(z + 2.35 - door) > 1.6 && z + 2.35 < z1) for (let i = 0; i < 6; i++) { const g = (k) => F4 + 0.92 - 0.9 * k * (1 - k); m.beam("cloth", 0x5a0d14, [line, g(i / 6), z + (i / 6) * 2.35], [line, g((i + 1) / 6), z + ((i + 1) / 6) * 2.35], 0.055); } }
  for (const [a, b] of [[z0, door - 1.5], [door + 1.5, z1]]) wall(line, (a + b) / 2, 0.2, b - a, F4, F4 + 0.95);
  for (const z of [-208.5, -203.2]) row(-242, z, 4, 5);
  row(-244.8, -187, 7, 5);
  for (let z = -211; z < -189; z += 3.4) if (Math.abs(z - looking[1]) > 2.4) m.at(x1 - 0.25, F4, z, -PI / 2, () => bookcase(m, 3, 5));
  for (const z of [-210.4, -200, -192.4]) torch(room, x1, F4 + 5.3, z, -PI / 2, 3.4);
  // Books too heavy to hold lie open on stands.
  for (const [x, z, yaw] of [[-250.1, door + 2.7, -PI / 2], [-250.1, door - 2.7, -PI / 2], [-284.6, door + 3, PI / 2]]) { m.at(x, F4, z, yaw, () => m.stand("readstand")); solidAt(x, F4, z, 0.8, 1.2, 0.9); }
  // Chains on the books that bite.
  for (const z of [-207.5, -204, -188]) m.beam("plain", IRON, [-242.9, F4 + 3, z - 1], [-242.9, F4 + 2.6, z + 1], 0.04);
  for (const x of [-276, -266, -256]) chandelier(room, x, F4 + 4.6, door, 0.85, 3.5, 10);
  chandelier(room, -243, F4 + 4.8, door, 0.7, 3.5, 6);
  room.lamp(-242, F4 + 2.6, -188, 3.2, PALE);
  hang(room, x0, F4 + 2.7, -207, PI / 2, 1.7, 2.2); hang(room, x0, F4 + 5.4, door, PI / 2, 1.6, 2); hang(room, x0, F4 + 2.7, -189, PI / 2, 1.7, 2.2);
  flat(-287.6, x1, z0, z1, F4);
  // The west wall north of the staircase tower, which has walls of its own.
  wall(x0 - 0.7, (z0 - 209.5) / 2 - 0.35, 1.4, -209.5 - z0 + 0.7, F4 - 0.5, F4 + H);
  wall((x0 + x1) / 2, z0 - 0.7, x1 - x0 + 2, 1.4, F4 - 0.5, F4 + H); wall((x0 + x1) / 2, z1 + 0.2, x1 - x0 + 2, 1.4, F4 - 0.5, F4 + H); wall(x1 + 0.4, (z0 + z1) / 2, 1.4, 32, F4 - 0.5, F4 + H);
  slab(x0, x1, z0, z1, F4 + 8.2, F4 + H);
  return room;
}
