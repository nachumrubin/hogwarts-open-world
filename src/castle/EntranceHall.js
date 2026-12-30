// Through the oak front doors: "so big you could have fitted the whole of the Dursleys'
// house in it". Torches on stone walls, the marble staircase, and the four hourglasses
// that keep the house points. The Great Hall is on the right.
import { Vector3 } from "three";
import { Room } from "./Room";
import { HALL as F, STOREY, flat, stairs, wall, slab } from "./Frame";
import { STONE, HOUSE, torch, door, armour, banner, rail, chandelier, solidAt } from "./Props";

export const EH = { x0: -314, x1: -286, z0: -181, z1: -149 };
export function entranceHall() {
  const { x0, x1, z0, z1 } = EH, H = 8.4, RISE = 6.4, U = F + STOREY;
  const room = new Room("Entrance Hall", { place: "The Entrance Hall", lo: [x0, F, z0], hi: [x1, F + H + RISE, z1], sees: ["Great Hall", "Grand Staircase", "Undercroft Stair"], open: () => true, gloom: [0.05, 0.046, 0.048] });
  room.finished = true;
  const { m } = room;
  m.slab("floor", STONE, x0 - 1, x1 + 1, F - 0.3, F, z0, z1 + 1.6, "dlrbf");
  // Doors: the grounds to the south, the Great Hall to the east, and the stair to the north.
  const high = [-307.5, -292.5].map((at) => ({ at, y: F + 6.2, w: 2.6, h: 6.6, deep: 0.8 }));
  m.chamber("wall", STONE, x0, x1, z0, z1, F, F + H + RISE, {
    s: [{ at: -300, y: F, w: 5, h: 7.2, deep: 0.8 }, ...high],
    n: [{ at: -300, y: U, w: 6.4, h: 7.6, deep: 2 }],
    e: [{ at: -165, y: F, w: 4.6, h: 6.8, deep: 1.5 }],
    w: [{ at: -173.5, y: F, w: 2.4, h: 4, deep: 1.5 }, { at: -165, y: F + 5.4, w: 2.6, h: 7, deep: 0.8 }, { at: -173.5, y: F + 5.4, w: 2.6, h: 7, deep: 0.8 }, { at: -156.5, y: F + 5.4, w: 2.6, h: 7, deep: 0.8 }],
  });
  for (const o of high) { m.at(o.at, o.y, z1 + 0.6, Math.PI, () => m.pane("glass", 0xffffff, o.w, o.h)); room.sun(o.at, o.y + 3, z1 - 2.5, 16); }
  for (const z of [-165, -173.5, -156.5]) { m.at(x0 - 0.6, F + 5.4, z, Math.PI / 2, () => m.pane("glass", 0xffffff, 2.6, 7)); room.sun(x0 + 2.5, F + 8.5, z, 16); }
  room.sun(-300, F + 3, z1 + 1, 26);
  for (const [z, w, h, yaw, x, y] of [[z1, 5, 7.2, Math.PI, -300, F], [z0, 6.4, 7.6, 0, -300, U]]) m.at(x, y, z, yaw, () => m.frame("trim", STONE, w, h, 0.4, 0.2, true, false));
  m.at(x1, F, -165, -Math.PI / 2, () => m.frame("trim", STONE, 4.6, 6.8, 0.4, 0.2, true, false));
  // Vaults on four pillars, with the door to the Great Hall in the middle bay.
  m.vault("trim", 0xe9e2d6, x0, x1, z0, z1, F + H, RISE, 3, 3, 0xd8cfc0, 0.26);
  const W = (x1 - x0) / 3, D = (z1 - z0) / 3;
  for (const i of [1, 2]) for (const j of [1, 2]) {
    const x = x0 + i * W, z = z0 + j * D;
    m.pillar(STONE, x, F, z, 0.62, H + 0.1, 12, { shafts: 4, bands: [4.4] });
    m.at(x, F, z, 0, () => m.foot(2.05, 0, { reach: 1.2 }));
    wall(x, z, 1.5, 1.5, F, F + H);
    for (const s of [Math.PI / 2, -Math.PI / 2]) torch(room, x + Math.sin(s) * 0.62, F + 3.1, z + Math.cos(s) * 0.62, s, 16);
  }
  // Shade along the foot of the walls, but not across the doorways.
  for (const [x, z, yaw, w] of [[x0, z0 + 4, Math.PI / 2, 5], [x0, -161.5, Math.PI / 2, 20], [x1, -174, -Math.PI / 2, 13], [x1, -156, -Math.PI / 2, 13], [-308.4, z1, Math.PI, 11.2], [-291.6, z1, Math.PI, 11.2]]) m.at(x, F, z, yaw, () => m.foot(w, 0.02, { reach: 1.3, deep: 0.65, on: (p, q) => p > x0 - 1.4 && p < x1 + 1.4 && q < z1 + 1.4 && (yaw === Math.PI ? q < z1 : x === x0 ? p > x0 : p < x1) }));
  for (const z of [1, 2].map((j) => z0 + j * D)) for (const s of [-1, 1]) m.at(s < 0 ? x0 : x1, F, z, 0, () => { m.box("trim", STONE, 0, H / 2, 0, 0.7, H, 1.1); m.box("trim", STONE, 0, H - 0.2, 0, 1, 0.4, 1.4); });

  // The marble staircase, wide at the foot.
  const foot = -166.4, head = -179.4, N = 30, half = 3.7;
  for (let i = 0; i < N; i++) {
    const h = ((i + 1) / N) * STOREY, a = foot + ((head - foot) * i) / N, b = foot + ((head - foot) * (i + 1)) / N, w = half + Math.max(0, 5 - i) * 0.16;
    m.slab("marble", STONE, -300 - w, -300 + w, F, F + h, b, a, "dbuf");
    // Each tread darkens towards the next, and each riser towards its foot.
    const y1 = F + h, y0 = y1 - STOREY / N, P = (x, y, z) => new Vector3(-300 + x, y, z);
    m.shaded((p) => (p.z < a - 0.01 ? 0.55 : 1), () => m.quad("marble", STONE, P(-w, y1, a), P(w, y1, a), P(w, y1, b), P(-w, y1, b)));
    m.shaded((p) => (p.y < y1 - 0.01 ? 0.5 : 0.92), () => m.quad("marble", STONE, P(-w, y0, a), P(w, y0, a), P(w, y1, a), P(-w, y1, a)));
    m.shaded((p) => (p.z < a - 0.01 ? 0.6 : 1.06), () => m.slab("cloth", 0x702428, -301.5, -298.5, F + h, F + h + 0.012, b, a + 0.005, "dblr"));
    m.shaded((p) => (p.y < y1 - 0.01 ? 0.6 : 1), () => m.slab("cloth", 0x561b1e, -301.5, -298.5, F + h - STOREY / N, F + h, a, a + 0.012, "dblru"));
  }
  m.slab("marble", STONE, -300 - half, -300 + half, F, U, z0 - 2, head, "db");
  m.slab("cloth", 0x702428, -301.5, -298.5, U, U + 0.012, z0 - 2, head, "dblr");
  stairs(-300 - half, -300 + half, head, foot, "z", U, F);
  flat(-300 - half, -300 + half, z0 - 2.3, head, U);
  // Solid underneath, but well below the treads, so nobody stubs a toe going up.
  for (let z = head; z < foot - 2.6; z += 0.65) wall(-300, z + 0.32, half * 2, 0.65, F, F + STOREY * (1 - (z + 0.65 - head) / (foot - head)) - 0.95);
  wall(-300, (z0 + head) / 2 - 1, half * 2, 3.6, F, U - 0.6);
  for (const s of [-1, 1]) {
    const X = -300 + s * (half - 0.17), slope = Math.atan2(STOREY, foot - head), long = Math.hypot(STOREY, foot - head);
    m.at(X, (F + U) / 2 + 0.1, (foot + head) / 2, 0, () => { m.box("marble", STONE, 0, 0.96, 0, 0.32, 0.15, long).box("marble", STONE, 0, 0.12, 0, 0.32, 0.2, long); }, 1, slope);
    for (let i = 0; i < 28; i++) { const k = (i + 0.5) / 28; const y = F + k * STOREY + 0.25; m.shaded((p) => 1 - 0.5 * Math.exp((y - p.y) * 7) - 0.4 * Math.exp((p.y - y - 0.78) * 9), () => m.lathe("marble", STONE, X, y, foot + (head - foot) * k, [[0.06, 0], [0.05, 0.1], [0.11, 0.28], [0.045, 0.54], [0.065, 0.78]], 6)); }
    m.box("marble", STONE, X, F + 0.75, foot + 0.35, 0.62, 1.5, 0.62).ball("marble", STONE, X, F + 1.75, foot + 0.35, 0.6);
    wall(X, foot + 0.35, 0.62, 0.62, F, F + 1.5);
    wall(X, (foot + head) / 2, 0.34, foot - head, F, U + 0.9, 0, true);
    m.box("marble", STONE, X, U + 0.75, head - 0.1, 0.5, 1.5, 0.5).ball("marble", STONE, X, U + 1.72, head - 0.1, 0.48);
  }
  // The shade it all casts on the flags.
  m.at(-300, F, (foot + z0) / 2, 0, () => m.foot(half * 2, foot - z0, { reach: 1.6 }));
  // House points: rubies, topaz, sapphires and emeralds in four great glasses.
  Object.entries(HOUSE).forEach(([house], i) => {
    const x = [-311.6, -307.4, -292.6, -288.4][i], fill = [0.62, 0.42, 0.55, 0.5][i], gem = [0xa80e18, 0xd08a12, 0x1746b8, 0x0c8a45][i], dark = [0x5a060c, 0x7a4a06, 0x0a2468, 0x064a24][i];
    m.at(x, F, z0 + 1.45, 0, () => {
      m.box("trim", STONE, 0, 0.2, 0, 3.1, 0.4, 2.6).box("trim", 0xe6dccb, 0, 0.43, 0, 2.9, 0.08, 2.4).foot(3.1, 2.6, { reach: 1 });
      m.at(0, 0.4, 0, 0, () => m.stand("hourglass"));
      // The glass inside its frame, pinched at the waist.
      const bulb = (y) => 0.05 + 0.72 * Math.sin(Math.min(1, Math.abs(y - 1.86) / 1.86) ** 0.8 * Math.PI * 0.6);
      // The gems lie heaped in the lower half; the rest wait above.
      const heap = [], store = [];
      for (let k = 0; k <= 10; k++) { const y = (k / 10) * fill * 1.7; heap.push([bulb(y) * 0.94, y]); }
      heap.push([0, fill * 1.7 + 0.25]);
      for (let k = 0; k <= 10; k++) { const y = 1.92 + (k / 10) * (1 - fill) * 1.6; store.push([bulb(y) * 0.94, y]); }
      store.push([0, 1.92 + (1 - fill) * 1.6 - 0.12]);
      m.lathe("gilt", dark, 0, 1.31, 0, heap, 11, { flat: true }).lathe("gilt", dark, 0, 1.31, 0, store, 11, { flat: true });
      // Gilt collars where the glass meets the wood.
      m.lathe("gilt", 0xa67c30, 0, 0, 0, [[0.93, 1.16], [0.93, 1.36], [0.84, 1.42], [0.74, 1.36]], 22).lathe("gilt", 0xa67c30, 0, 0, 0, [[0.74, 5.02], [0.84, 4.9], [0.93, 4.96], [0.93, 5.2], [0, 5.2]], 22);
      // Loose stones on top of each heap, every one cut.
      let n = 7 + i * 31; const r = () => (n = (n * 16807) % 2147483647) / 2147483647, light = [0xf04050, 0xffc040, 0x5a8cff, 0x40d888][i];
      for (const [list, count] of [[heap, 230], [store, 110]]) for (let k = 0; k < count; k++) {
        const j = list === heap && k < 90 ? 10 : (r() * 10) | 0, e = r(), a = r() * Math.PI * 2, R = list[j][0] + (list[j + 1][0] - list[j][0]) * e, y = list[j][1] + (list[j + 1][1] - list[j][1]) * e, q = 0.06 + r() * 0.055;
        m.at(Math.sin(a) * R, 1.31 + y, Math.cos(a) * R, r() * 6, () => m.lathe("gilt", k % 3 ? gem : light, 0, 0, 0, [[0, -q], [q, 0], [0, q]], 5, { flat: true }), 1, r() * 3);
      }
      const glass = [];
      for (let k = 0; k <= 22; k++) glass.push([bulb((k / 22) * 3.78), (k / 22) * 3.78]);
      m.lathe("crystal", 0xffffff, 0, 1.31, 0, glass, 18);
    });
    solidAt(x, F, z0 + 1.45, 3.1, 5, 2.6);
  });
  // Closed doors to parts of the castle that are still shut, and the way down.
  m.at(x0, F, -173.5, Math.PI / 2, () => m.frame("trim", STONE, 2.4, 4, 0.3, 0.14, true, false));
  for (const z of [-156.5]) m.at(x0 + 0.05, F, z, Math.PI / 2, () => door(m, 2.6, 4.2));
  for (const [x, z, yaw] of [[x0 + 0.9, -169.2, 1.57], [x0 + 0.9, -160.8, 1.57], [x1 - 0.9, -160, -1.57], [x1 - 0.9, -170, -1.57]]) { m.at(x, F, z, yaw, () => { armour(m); m.foot(0.8, 0.7, { reach: 0.6 }); }); solidAt(x, F, z, 0.8, 2, 0.8); }
  ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"].forEach((h, i) => m.at([-304.67, -295.33][i % 2], F + 7.6, [-157, -173][i >> 1] + 0.68, 0, () => banner(m, 1.15, 3.1, h)));
  for (const [x, z] of [[-309.3, -153], [-290.7, -153], [-309.3, -177], [-290.7, -177]]) chandelier(room, x, F + 7.2, z, 0.95, 5.5, 10);
  chandelier(room, -300, F + 8, -157, 1.3, 5, 16);

  // Walls and doorways that stop you. The front doors stand open.
  flat(x0, x1, z0, z1 + 1.6, F);
  flat(x1, x1 + 1.6, -167.3, -162.7, F);
  const T1 = F + H + RISE, side = (a, b, z, w = 1.6) => wall((a + b) / 2, z, b - a, w, F - 1, T1);
  side(x0 - 1.5, -302.5, z1 + 0.8); side(-297.5, x1 + 1.5, z1 + 0.8); wall(-300, z1 + 0.8, 5, 1.6, F + 7.1, T1);
  side(x0 - 1.5, -303.2, z0 - 0.9); side(-296.8, x1 + 1.5, z0 - 0.9); wall(-300, z0 - 0.9, 7, 1.6, U + 7.5, T1);
  wall(x0 - 0.75, -161.3, 1.5, 22, F - 1, T1); wall(x0 - 0.75, -178.35, 1.5, 7.3, F - 1, T1); wall(x0 - 0.75, -173.5, 1.5, 2.6, F + 3.9, T1);
  flat(x0 - 1.6, x0, -174.7, -172.3, F);
  wall(x1 + 0.75, -174.2, 1.5, 13.8, F - 1, T1); wall(x1 + 0.75, -155.7, 1.5, 14, F - 1, T1); wall(x1 + 0.75, -165, 1.5, 5, F + 6.8, T1);
  slab(x0, x1, z0, z1, F + H + 4.4, T1);
  return room;
}
