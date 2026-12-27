// The classrooms. Eight open off the landings of the grand staircase; each has benches,
// a platform with the teacher on it, and something going on that suits the subject.
import * as T from "three";
import { Room, PALE, FIRE } from "./Room";
import { level, flat, shell } from "./Frame";
import { STONE, WOOD, DARK, GOLD, BRASS, IRON, torch, bench, table, chair, bookcase, chandelier, solidAt, rug, armour } from "./Props";
import { post } from "./Staff";

const { sin, cos, PI, abs, floor, hypot } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const MID = -195.5, LONG = 17.6, HALF = 7.3;
export const doors = []; // [room, floor, side] for the staircase

const basic = (color, more) => new T.MeshBasicMaterial({ color, ...more });
export const lambert = (color, more) => new T.MeshLambertMaterial({ color, ...more });

function classroom({ name, place, n, side, wall = "wall", tone = STONE, gloom = [0.17, 0.135, 0.1], desks = true, windows = true, teacher, house, high = 5.3 }, furnish) {
  const F = level(n), w = side === "w", x0 = w ? -314.1 - LONG : -285.5, x1 = x0 + LONG, z0 = MID - HALF, z1 = MID + HALF, H = high;
  const X = (u) => (w ? x1 - u : x0 + u), ahead = w ? -PI / 2 : PI / 2, back = -ahead;
  gloom = gloom.map((v) => v * 1.5);
  const room = new Room(name, { place, lo: [x0, F, z0], hi: [x1, F + H, z1], sees: ["Grand Staircase"], open: () => false, gloom });
  room.free = true;
  const { m } = room, door = { at: MID, y: F, w: 2.4, h: 4, deep: w ? 0 : 0 }, lights = windows ? [3.4, 8.2, 13].map((u) => ({ at: X(u), y: F + 1.3, w: 1.7, h: 3.3, deep: 0.7 })) : [];
  m.slab("planks", 0xd8c2a6, x0, x1, F - 0.3, F, z0, z1, "dlrbf");
  m.slab("floor", STONE, w ? x1 : x0 - 2, w ? x1 + 1.6 : x0, F - 0.3, F, MID - 1.2, MID + 1.2, "dlrbf");
  m.chamber(wall, tone, x0, x1, z0, z1, F, F + H, { n: lights, s: lights, [side === "w" ? "e" : "w"]: [door] });
  m.poly("planks", 0x8a7460, [V(x0, F + H, z0), V(x1, F + H, z0), V(x1, F + H, z1), V(x0, F + H, z1)]);
  for (let u = 1.5; u < LONG; u += 2.4) m.beam("oak", DARK, [X(u), F + H - 0.18, z0], [X(u), F + H - 0.18, z1], 0.26, 0.36);
  m.at(X(0), F, MID, ahead, () => m.frame("trim", STONE, 2.4, 4, 0.3, 0.14, true, false));
  for (const o of lights) for (const s of [-1, 1]) {
    const z = s < 0 ? z0 : z1, yaw = s < 0 ? 0 : PI;
    m.at(o.at, o.y, z + s * 0.5, yaw, () => m.pane("glass", 0xffffff, o.w, o.h)).at(o.at, o.y, z, yaw, () => m.frame("trim", STONE, o.w, o.h, 0.2, 0.1));
    room.sun(o.at, F + 2.8, z - s * 1.4, 8);
  }
  for (const u of [5.8, 10.6]) for (const s of [-1, 1]) torch(room, X(u), F + 2.5, s < 0 ? z0 : z1, s < 0 ? 0 : PI, 5.5);
  if (windows) for (const u of [4.4, 10]) chandelier(room, X(u), F + 3.75, MID, 0.75, 1.2, 8);
  else for (const u of [3.5, 11.5]) for (const s of [-1, 1]) room.lamp(X(u), F + 2.6, MID + s * 3.4, 7, PALE);
  room.lamp(X(13), F + 3, MID, 10, PALE);
  // The platform, the desk on it and the board behind.
  const P = F + 0.22, px = [X(13.6), X(LONG)].sort((a, b) => a - b);
  m.slab("planks", 0xb89c7c, px[0], px[1], F, P, MID - 4.6, MID + 4.6, "d"); flat(px[0], px[1], MID - 4.6, MID + 4.6, P);
  m.at(X(LONG), F, MID, back, () => { m.box("oak", DARK, 0, 2.5, 0.05, 5.4, 2.2, 0.1).box("plain", 0x101a16, 0, 2.5, 0.11, 5.1, 1.9, 0.03).box("oak", DARK, 0, 1.36, 0.16, 5.4, 0.06, 0.2); });
  m.at(X(14.6), P, MID + 2.1, back, () => { table(m, 2.2, 0.9); m.box("panel", STONE, 0, 0.4, 0.36, 2, 0.74, 0.06); });
  solidAt(X(14.6), P, MID + 2.1, 0.9, 0.75, 2.2); room.candle(X(14.6), P + 1.1, MID + 2.9); room.lamp(X(14.4), P + 1.7, MID + 1, 6, PALE);
  flat(w ? x0 : x0 - 2.2, w ? x1 + 1.8 : x1, z0, z1, F);
  shell(x0, x1, z0, z1, F, F + H, [[side === "w" ? "e" : "w", MID, 1.15, 3.9]]);
  room.sit = [];
  if (desks) for (const [i, u] of [4.6, 7.4, 10.2].entries()) for (const s of [-1, 1]) {
    const z = MID + s * 3.3;
    m.at(X(u), F, z, ahead, () => { table(m, 3.6, 0.75, 0.78, 0xd8c0a4); m.at(0, 0, -0.85, 0, () => bench(m, 3.4)); });
    solidAt(X(u), F, z, 0.75, 0.75, 3.6); solidAt(X(u - 0.85), F, z, 0.4, 0.45, 3.4);
    for (const k of [-1, 1]) {
      const seat = z + k * (0.75 + 0.15 * ((i + n) % 3));
      m.at(X(u), F + 0.79, seat, ahead + 0.2 * k, () => { m.box("plain", 0xe0d2ac, 0, 0, 0, 0.42, 0.012, 0.3).box("cloth", [0x4a1414, 0x1b2f4a, 0x23402a, 0x5a3c18][(i * 2 + n + (k > 0)) % 4], 0.42, 0.02, 0.02, 0.24, 0.05, 0.32); });
      if ((i * 5 + (s > 0) * 3 + (k > 0) + n) % 5 < 2) room.sit.push({ id: 60 + n * 20 + room.sit.length * 3 + (w ? 7 : 0), house: ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"][(n + room.sit.length) % 4], x: X(u - 0.83), y: F, z: seat, yaw: ahead });
    }
  }
  if (teacher) post(room, teacher, { x: X(14.9), y: P, z: MID - 0.9, yaw: back });
  furnish({ room, m, F, P, X, z0, z1, x0, x1, H, ahead, back, w });
  doors.push([room, n, side]);
  return room;
}

// Chalk on the board: lines and curves given as strokes in metres from its middle.
function chalk({ m, X, F, back }, strokes, colour = 0xd8dcd4) {
  m.at(X(LONG), F + 2.5, MID, back, () => { for (const s of strokes) for (let i = 1; i < s.length; i++) m.beam("plain", colour, [s[i - 1][0], s[i - 1][1], 0.13], [s[i][0], s[i][1], 0.13], 0.022, 0.006); });
}
const curl = (x, y, r, turns = 1, a = 0, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const q = a + (i / n) * turns * PI * 2; return [x + sin(q) * r, y + cos(q) * r]; });
const scrawl = (x, y, w, k = 1) => Array.from({ length: 22 }, (_, i) => [x + (i / 21) * w, y + 0.045 * sin(i * 2.1 * k + x * 9) * (0.5 + 0.5 * sin(i * 0.9 + y * 7))]);

const at = new T.Object3D();
function swarm(room, geometry, material, count, move) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  room.extras.push(mesh);
  room.updates.push((dt, p, t) => { for (let i = 0; i < count; i++) { at.scale.setScalar(1); move(at, i, t, p); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); } mesh.instanceMatrix.needsUpdate = true; });
  return mesh;
}
const paintEach = (mesh, colours) => { const c = new T.Color(); for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.set(colours[i % colours.length])); return mesh; };

export function classrooms(hang) {
  return [
    // Cushions, books and feathers drift about over everybody's heads.
    classroom({ name: "Charms", place: "The Charms Classroom", n: 2, side: "w", teacher: "wrenfield", wall: "wall" }, (c) => {
      const { room, m, F, X, z0, z1, back } = c;
      chalk(c, [curl(-1.4, 0.1, 0.55, 1.7), [[-0.85, 0.1], [-0.2, 0.62]], scrawl(0.3, 0.5, 1.8), scrawl(0.3, 0.15, 1.5, 1.3), scrawl(0.3, -0.2, 1.7, 0.8)]);
      for (const s of [-1, 1]) m.at(X(16.9), F, MID + s * 5.9, back, () => bookcase(m, 2, 3.4));
      paintEach(swarm(room, new T.BoxGeometry(0.5, 0.16, 0.5, 2, 1, 2), lambert(0xffffff), 12, (o, i, t) => { const u = 3 + ((i * 3.7) % 10), v = ((i * 2.9) % 10) - 5; o.position.set(X(u), F + 2.7 + 0.6 * sin(t * 0.5 + i * 1.9), MID + v + 0.5 * cos(t * 0.3 + i)); o.rotation.set(0.3 * sin(t * 0.7 + i), t * 0.2 + i, 0.25 * cos(t * 0.6 + i)); }), [0xb5562c, 0x2f7a7c, 0xc79a3a, 0x7a3f6a]);
      const quill = new T.ConeGeometry(0.05, 0.42, 4).scale(1, 1, 0.12);
      paintEach(swarm(room, quill, lambert(0xffffff), 46, (o, i, t) => { const k = (t * 0.06 + i * 0.137) % 1; o.position.set(X(2 + ((i * 1.31) % 13)) + 0.4 * sin(t + i), F + 1.2 + k * 3.6, MID + ((i * 2.17) % 12) - 6 + 0.4 * cos(t * 0.8 + i)); o.rotation.set(1.2 + 0.5 * sin(t * 1.4 + i), i, 0.6 * cos(t * 1.1 + i)); o.scale.setScalar(Math.min(1, 8 * k, 8 * (1 - k))); }), [0xf2ede0, 0xdfe6ea, 0xe8c9a0]);
      for (const s of [-1, 1]) hang(room, X(1.6), F + 2.4, s < 0 ? z0 : z1, s < 0 ? 0 : PI, 1, 1.3);
    }),
    // Things on the front desks cannot settle on being one thing or another.
    classroom({ name: "Transfiguration", place: "The Transfiguration Classroom", n: 2, side: "e", teacher: "ashgrove", wall: "rubble" }, (c) => {
      const { room, m, F, X, back } = c;
      chalk(c, [curl(-1.9, 0, 0.4), [[-1.35, 0], [-0.7, 0], [-0.85, 0.12]], [[-0.7, 0], [-0.85, -0.12]], [[-0.35, -0.4], [0.05, 0.42], [0.45, -0.4], [-0.35, -0.4]], [[0.65, 0], [1.2, 0], [1.05, 0.12]], [[1.2, 0], [1.05, -0.12]], ...[0, 1, 2, 3].map((i) => [[1.9, 0], [1.9 + 0.42 * sin(i * PI / 2 + 0.4), 0.42 * cos(i * PI / 2 + 0.4)]])]);
      const shapes = [
        [new T.LatheGeometry([[0.001, 0], [0.13, 0.01], [0.17, 0.1], [0.12, 0.2], [0.03, 0.23], [0.04, 0.27], [0.001, 0.28]].map((q) => new T.Vector2(...q)), 14), 0x8aa7b8], // a teapot, more or less
        [new T.SphereGeometry(0.19, 12, 6, 0, PI * 2, 0, PI / 2), 0x5d6b2e], // a tortoise
        [new T.OctahedronGeometry(0.17).translate(0, 0.18, 0), 0xc46a3a],
        [new T.TorusKnotGeometry(0.1, 0.035, 40, 8).translate(0, 0.17, 0), 0x9a6fb0],
      ];
      const spots = [[4.6, -3], [4.6, 3.6], [7.4, -3.7], [7.4, 2.9], [10.2, -3.1], [10.2, 3.5]];
      shapes.forEach(([g, colour], k) => swarm(room, g, lambert(colour), spots.length, (o, i, t) => {
        const q = (t * 0.22 + i * 0.61) % 4, near = 1 - Math.min(1, abs(((q - k + 6) % 4) - 2) * 2.6);
        o.position.set(X(spots[i][0]), F + 0.79, MID + spots[i][1]); o.rotation.set(0, t * 0.5 + i, 0); o.scale.setScalar(Math.max(0.001, near) * 1.25);
      }));
      swarm(room, new T.SphereGeometry(0.02, 5, 4), basic(0xffd98a), 60, (o, i, t) => { const s = spots[i % 6], q = (t * 0.22 + (i % 6) * 0.61) % 1, burst = 1 - Math.min(1, abs(q - 0.5) * 4), a = i * 2.4; o.position.set(X(s[0]) + sin(a) * 0.32, F + 0.95 + (i % 7) * 0.05 + 0.1 * sin(t * 3 + i), MID + s[1] + cos(a) * 0.32); o.scale.setScalar(Math.max(0.001, burst)); });
      for (const s of [-1, 1]) m.at(X(16.9), F, MID + s * 5.9, back, () => bookcase(m, 2, 3.4));
      // Cages, for homework that got away.
      for (const u of [1.4, 2.5]) m.at(X(u), F, c.z1 - 0.6, PI, () => { m.box("oak", DARK, 0, 0.45, 0, 0.9, 0.9, 0.7); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; m.beam("gilt", BRASS, [sin(a) * 0.3, 0.9, cos(a) * 0.3], [sin(a) * 0.3, 1.4, cos(a) * 0.3], 0.02).beam("gilt", BRASS, [sin(a) * 0.3, 1.4, cos(a) * 0.3], [0, 1.62, 0], 0.02); } });
    }),
    // The desks are pushed back. Straw dummies turn on their posts, and swing.
    classroom({ name: "Defence", place: "The Defence Classroom", n: 3, side: "w", teacher: "brandt", wall: "rubble", desks: false, gloom: [0.15, 0.11, 0.08] }, (c) => {
      const { room, m, F, X, z0, z1 } = c;
      chalk(c, [curl(-1.5, 0, 0.7, 1, 0, 6), curl(-1.5, 0, 0.35), scrawl(0, 0.45, 2), scrawl(0, 0.05, 1.7, 1.4), scrawl(0, -0.35, 1.9, 0.7)], 0xe0c890);
      m.at(X(7.6), F, MID, 0, () => { rug(m, 8.6, 5.4, 0x233c54, 0xc0742c); });
      for (const [i, [u, v]] of [[4.6, -4.4], [8, 4.4], [10.9, -4.4]].entries()) {
        const g = new T.Group(), straw = lambert(0xb7913f), sack = lambert(0x8a6f4a), wood = lambert(0x4a3220), red = lambert(0xa13a22);
        const put = (geo, mat, x, y, z, rx = 0, rz = 0) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); };
        put(new T.CylinderGeometry(0.06, 0.08, 2, 8), wood, 0, 1, 0); put(new T.CylinderGeometry(0.27, 0.22, 0.75, 12), sack, 0, 1.25, 0); put(new T.SphereGeometry(0.2, 12, 9), sack, 0, 1.86, 0);
        put(new T.CylinderGeometry(0.045, 0.045, 1.7, 8), wood, 0, 1.5, 0, 0, PI / 2); for (const s of [-1, 1]) { put(new T.ConeGeometry(0.13, 0.3, 8), straw, s * 0.86, 1.5, 0, 0, s * PI / 2); }
        put(new T.ConeGeometry(0.3, 0.3, 10), straw, 0, 0.82, 0); put(new T.TorusGeometry(0.13, 0.025, 6, 18), red, 0, 1.3, 0.25);
        g.position.set(X(u), F, MID + v); room.extras.push(g);
        room.updates.push((dt, p, t) => { const near = hypot(p.x - g.position.x, p.z - g.position.z) < 2.4; g.rotation.y += dt * (near ? 7 : (t + i * 5) % 9 < 1.6 ? 5 : 0.3); });
        solidAt(X(u), F, MID + v, 0.6, 1.8, 0.6);
      }
      for (const [u, s] of [[1.5, -1], [1.5, 1], [12.4, 1]]) { m.at(X(u), F, s < 0 ? z0 + 0.6 : z1 - 0.6, s < 0 ? 0 : PI, () => armour(m)); solidAt(X(u), F, s < 0 ? z0 + 0.6 : z1 - 0.6, 0.7, 2, 0.7); }
      // A ring of light that hangs in the air, for aiming at.
      const ring = new T.Mesh(new T.TorusGeometry(0.6, 0.03, 6, 40), basic(0x7fd6e0)); ring.position.set(X(12.2), F + 2.4, MID - 2.6); room.extras.push(ring);
      room.updates.push((dt, p, t) => { ring.rotation.y = t * 0.7; ring.position.y = F + 2.4 + 0.25 * sin(t * 0.9); });
    }),
    // Maps, busts and a very long scroll. Nobody has been known to stay awake past the second row.
    classroom({ name: "History", place: "The History Classroom", n: 3, side: "e", teacher: "penhallow", wall: "panel", gloom: [0.2, 0.15, 0.1] }, (c) => {
      const { room, m, F, X, z0, z1, back } = c;
      chalk(c, [...[0, 1, 2, 3, 4].map((i) => scrawl(-2.3, 0.65 - i * 0.32, 2.1, 0.7 + i * 0.2)), [[0.3, -0.55], [2.3, -0.55]], ...[0, 1, 2, 3, 4].map((i) => [[0.5 + i * 0.4, -0.55], [0.5 + i * 0.4, -0.3 + 0.2 * (i % 3)]])]);
      for (const s of [-1, 1]) for (const u of [1.5, 5.8, 10.6]) hang(room, X(u), F + (u === 1.5 ? 2.2 : 4), s < 0 ? z0 : z1, s < 0 ? 0 : PI, u === 1.5 ? 1.3 : 0.9, u === 1.5 ? 1.7 : 1.1);
      for (const s of [-1, 1]) { m.at(X(16.9), F, MID + s * 5.9, back, () => bookcase(m, 2, 3.8)); m.lathe("marble", STONE, X(12.9), F, MID + s * 5.6, [[0.3, 0], [0.3, 0.1], [0.2, 0.2], [0.2, 1], [0.28, 1.1]], 12).lathe("marble", STONE, X(12.9), F + 1.1, MID + s * 5.6, [[0.16, 0], [0.26, 0.16], [0.09, 0.28], [0.15, 0.44], [0.14, 0.58], [0.02, 0.7]], 12); solidAt(X(12.9), F, MID + s * 5.6, 0.6, 1.8, 0.6); }
      for (let i = 0; i < 9; i++) m.box("plain", 0xd9c79c, X(12.6 - i * 0.7), F + 0.02 + 0.015 * (i % 2), MID + 0.12 * sin(i), 0.72, 0.012, 0.7);
      m.at(X(13), F + 0.12, MID, 0, () => m.lathe("plain", 0xc9b586, 0, 0, 0, [[0.11, -0.4], [0.11, 0.4]], 10), 1, PI / 2);
    }),
    // Beasts and plants share a room full of tanks and tubs.
    classroom({ name: "Herb Lore", place: "The Herb Lore Classroom", n: 4, side: "w", teacher: "mossop", gloom: [0.17, 0.17, 0.1] }, (c) => {
      const { room, m, F, X, z0, z1, back } = c;
      chalk(c, [[[-1.5, -0.7], [-1.45, 0], [-1.5, 0.6]], ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => [[-1.47, -0.4 + i * 0.35], [-1.47 + s * 0.45, -0.15 + i * 0.35], [-1.47 + s * 0.15, -0.02 + i * 0.3]])), scrawl(0, 0.4, 2), scrawl(0, 0, 1.6, 1.2)], 0xbfe0a0);
      // Tubs along the windows, each with its own sort of plant.
      for (const s of [-1, 1]) for (const [i, u] of [2, 4.7, 7, 9.4, 11.8].entries()) {
        const z = MID + s * 6.5, G = [0x3f6b2a, 0x5c7f2c, 0x2c5a3c, 0x7a6a2a, 0x4b3f6e][(i + (s > 0) * 2) % 5];
        m.lathe("plain", 0x8a4b2c, X(u), F, z, [[0.24, 0], [0.34, 0.5], [0.39, 0.52], [0.39, 0.6], [0.3, 0.6], [0.28, 0.54], [0, 0.54]], 12); solidAt(X(u), F, z, 0.75, 1.4, 0.75);
        for (let k = 0; k < 11; k++) { const a = k * 2.4, h = 0.5 + 0.09 * k, r = 0.5 - k * 0.025, B = V(X(u), F + 0.55, z), T1 = V(X(u) + sin(a) * r * 0.55, F + 0.55 + h, z + cos(a) * r * 0.55), T2 = V(X(u) + sin(a) * r, F + 0.4 + h * 0.8, z + cos(a) * r), side = V(cos(a) * 0.09, 0, -sin(a) * 0.09); m.poly("cloth", G, [B, T1.clone().sub(side), T2, T1.clone().add(side)]); }
        if (i % 2 === 0) for (let k = 0; k < 4; k++) m.ball("cloth", [0xd06a8a, 0xe0a83a, 0x7fb6d8][(i + k) % 3], X(u) + 0.3 * sin(k * 1.7), F + 1.35 + 0.1 * k, z + 0.3 * cos(k * 1.7), 0.17, 0.13, 0.17);
      }
      // The friendly creeper waves from the beams.
      const leaf = new T.ConeGeometry(0.09, 0.3, 5).scale(1, 1, 0.3).rotateX(PI);
      paintEach(swarm(room, leaf, lambert(0xffffff), 150, (o, i, t) => { const strand = i % 10, k = floor(i / 10) / 15, u = 2 + strand * 1.15; o.position.set(X(u) + k * 0.35 * sin(t * 0.8 + strand), F + 5 - k * (1 + (strand % 4) * 0.35), MID + ((strand * 37) % 11) - 5 + k * 0.35 * cos(t * 0.7 + strand * 2)); o.rotation.set(0.5 * sin(i), i * 2.1, 0.5 * cos(i * 3)); }), [0x466f2b, 0x5f8a34, 0x37592c]);
      m.at(X(16.7), F, MID - 5.6, back, () => bookcase(m, 2, 3)); 
    }),
    // Stones with runes on them turn slowly in the air, and rearrange themselves into sums.
    classroom({ name: "Runes", place: "Runes and Reckoning", n: 5, side: "w", teacher: "okonjo", wall: "wall", gloom: [0.14, 0.12, 0.14] }, (c) => {
      const { room, m, F, X, back } = c;
      const R = [[[0, -0.3], [0, 0.3], [0.2, 0.1]], [[-0.15, -0.3], [0, 0.3], [0.15, -0.3]], [[-0.15, 0.3], [0.15, 0], [-0.15, -0.3]], [[0, -0.3], [0, 0.3], [-0.2, 0.1], [0.2, -0.1]], [[-0.15, -0.3], [-0.15, 0.3], [0.15, -0.3], [0.15, 0.3]]];
      chalk(c, [0, 1, 2, 3, 4, 5].flatMap((i) => [0.4, -0.4].map((y, j) => R[(i * 2 + j) % 5].map(([a, b]) => [a - 2.1 + i * 0.84, b + y]))), 0x9fd8d0);
      swarm(room, new T.BoxGeometry(0.3, 0.42, 0.09), lambert(0x77736e), 14, (o, i, t) => { const set = floor(t / 9), k = Math.min(1, (t / 9 - set) * 4), e = k * k * (3 - 2 * k), spot = (n) => { const j = (i * 5 + n * 3) % 14; return [4 + (j % 7) * 1.2, 3 + floor(j / 7) * 0.75]; }, a = spot(set), b = spot(set + 1); o.position.set(X(a[0] + (b[0] - a[0]) * e), F + a[1] + (b[1] - a[1]) * e + 0.05 * sin(t + i), MID + 1.4 * sin(e * PI) * (i % 2 ? 1 : -1)); o.rotation.set(0, back + 0.2 * sin(t * 0.6 + i), 0); });
      swarm(room, new T.OctahedronGeometry(0.05), basic(0x6fe0cf), 14, (o, i, t) => { const a = i / 14 * PI * 2 + t * 0.15; o.position.set(X(8) + sin(a) * 4.5, F + 3.9 + 0.15 * sin(t + i), MID + cos(a) * 4.5); });
      for (const s of [-1, 1]) m.at(X(16.9), F, MID + s * 5.9, back, () => bookcase(m, 2, 3.6));
    }),
    // By day a dark room, with the whole sky on its ceiling.
    classroom({ name: "Stargazing", place: "The Star Chamber", n: 6, side: "w", teacher: "larkspur", windows: false, wall: "panel", gloom: [0.05, 0.05, 0.085] }, (c) => {
      const { room, m, F, X, H } = c;
      chalk(c, [curl(0, 0, 0.18), curl(0, 0, 0.45), curl(0, 0, 0.75), curl(0.45, 0.02, 0.05), curl(-0.5, 0.55, 0.07), scrawl(1.1, 0.4, 1.2), scrawl(-2.4, 0.4, 1.2)], 0xf0d890);
      const stars = swarm(room, new T.OctahedronGeometry(0.028), basic(0xffffff), 320, (o, i, t) => { const u = (i * 7.77) % LONG, v = (i * 4.31) % (HALF * 2); o.position.set(X(u), F + H - 0.45 - 0.25 * ((i * 0.37) % 1), MID - HALF + v); o.scale.setScalar(0.5 + ((i * 13) % 7) * 0.16 + 0.3 * sin(t * 1.3 + i * 5)); });
      paintEach(stars, [0xffffff, 0xcfe0ff, 0xffe2b0, 0xffffff]);
      m.box("plain", 0x04060f, X(LONG / 2), F + H - 0.4, MID, LONG, 0.02, HALF * 2);
      // Planets go round a lamp above the aisle.
      const sun = new T.Mesh(new T.SphereGeometry(0.28, 18, 12), basic(0xffc860)); sun.position.set(X(7.4), F + 3.3, MID); room.extras.push(sun); room.lamp(X(7.4), F + 3.3, MID, 7, PALE);
      paintEach(swarm(room, new T.SphereGeometry(1, 14, 10), lambert(0xffffff), 6, (o, i, t) => { const r = 0.65 + i * 0.42, a = t * (0.6 / (1 + i * 0.6)) + i * 2; o.position.set(X(7.4) + sin(a) * r, F + 3.3 + 0.12 * sin(a + i), MID + cos(a) * r); o.scale.setScalar([0.06, 0.09, 0.1, 0.075, 0.17, 0.14][i]); }), [0xb0a090, 0xe0b878, 0x4d8fc0, 0xc0583a, 0xd0a070, 0x8fc0c8]);
      for (const s of [-1, 1]) { m.at(X(16.2), F, MID + s * 5.9, s * 0.6, () => { for (let i = 0; i < 3; i++) { const a = i * 2.1; m.beam("oak", WOOD, [sin(a) * 0.45, 0, cos(a) * 0.45], [0, 1.25, 0], 0.05); } m.at(0, 1.35, 0, 0, () => m.lathe("gilt", BRASS, 0, 0, 0, [[0.06, -0.7], [0.07, 0], [0.1, 0.02], [0.1, 0.9], [0.12, 0.92], [0.12, 1]], 14), 1, 0.8); }); solidAt(X(16.2), F, MID + s * 5.9, 0.9, 1.6, 0.9); }
    }),
    // Low tables, shawls over the lamps and far too many cushions.
    classroom({ name: "Foretelling", place: "The Foretelling Parlour", n: 6, side: "e", teacher: "vesper", desks: false, windows: false, wall: "panel", gloom: [0.17, 0.08, 0.1] }, (c) => {
      const { room, m, F, X, z0, z1, ahead } = c, SILK = [0x6a2a52, 0x9a4a2a, 0x2f5a62, 0x8a6a2c];
      chalk(c, [curl(0, 0, 0.7), curl(0, 0.05, 0.25), [[-1.1, 0], [0, 0.75], [1.1, 0], [0, -0.75], [-1.1, 0]]], 0xe0a8c8);
      m.at(X(7), F, MID, ahead, () => rug(m, 11.5, 11, 0x4a1f3c, 0xb0702c));
      const orbs = [];
      for (const [i, [u, v]] of [[3.6, -4], [3.6, 4], [7, -4.6], [7, 4.6], [10.4, -4], [10.4, 4], [7, 0]].entries()) {
        const x = X(u), z = MID + v;
        m.lathe("oak", DARK, x, F, z, [[0.35, 0], [0.12, 0.08], [0.1, 0.45], [0.75, 0.5], [0.75, 0.56], [0, 0.56]], 16).lathe("cloth", SILK[i % 4], x, F, z, [[0.92, 0.2], [0.79, 0.45], [0.78, 0.575], [0, 0.578]], 18);
        solidAt(x, F, z, 1.4, 0.55, 1.4); orbs.push([x, F + 0.76, z]);
        for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.7; m.lathe("cloth", SILK[(i + k + 1) % 4], x + sin(a) * 1.25, F, z + cos(a) * 1.25, [[0, 0], [0.36, 0.03], [0.4, 0.13], [0.33, 0.23], [0, 0.25]], 14); }
        room.lamp(x, F + 1.2, z, 3, [1, 0.55, 0.6]);
      }
      // Something stirs inside each ball of glass.
      paintEach(swarm(room, new T.SphereGeometry(0.17, 20, 14), basic(0xffffff, { transparent: true, opacity: 0.55, depthWrite: false }), orbs.length, (o, i) => o.position.set(...orbs[i])), [0xd8c8f0, 0xf0c8d8, 0xc8e8f0]);
      paintEach(swarm(room, new T.SphereGeometry(0.05, 8, 6), basic(0xffffff, { transparent: true, opacity: 0.8 }), orbs.length * 3, (o, i, t) => { const q = orbs[i % orbs.length], a = t * (0.7 + (i % 3) * 0.3) + i * 2; o.position.set(q[0] + sin(a) * 0.07, q[1] + 0.05 * sin(a * 1.7), q[2] + cos(a) * 0.07); }), [0xffffff, 0xb08af0, 0xf08ab0]);
      // Swags of silk from beam to beam.
      for (let u = 1.5; u < 13; u += 2.4) for (let k = 0; k < 6; k++) { const z = z0 + k * 2.43, g = (q) => F + 4.9 - 1.6 * q * (1 - q); for (let j = 0; j < 6; j++) m.quad("cloth", SILK[(k + floor(u)) % 4], V(X(u), g(j / 6), z + j * 0.405), V(X(u), g((j + 1) / 6), z + (j + 1) * 0.405), V(X(u) + 1.5, g((j + 1) / 6), z + (j + 1) * 0.405), V(X(u) + 1.5, g(j / 6), z + j * 0.405)); }
      for (const s of [-1, 1]) m.at(X(16.9), F, MID + s * 5.9, c.back, () => bookcase(m, 2, 3.2));
      room.sit.push(...[[3.6, -4], [7, 4.6], [10.4, -4]].map(([u, v], i) => ({ id: 201 + i * 7, house: ["Ravenclaw", "Hufflepuff", "Gryffindor"][i], x: X(u - 1.25), y: F - 0.18, z: MID + v, yaw: ahead })));
    }),
  ];
}
