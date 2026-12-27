// The Orrery Loft, a common room at the top of the west tower: windows all round, a brass
// model of the heavens turning in the middle, and kites hung up to dry in the dome.
import * as T from "three";
import { Room, PALE, FIRE } from "./Room";
import { level, disc, ring, drum } from "./Frame";
import { STONE, WOOD, DARK, GOLD, BRASS, IRON, armchair, table, chair, bookcase, banner, solidAt, door } from "./Props";
import { lambert } from "./Classrooms";

const { sin, cos, PI, hypot, abs } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
export const LOFT = { x: -393, z: -238, r: 9, y: 131, door: PI / 2 };
const COLOURS = [0x1f5560, 0xe0885a];
const wallAt = (a, r = LOFT.r) => [LOFT.x + sin(a) * r, LOFT.z + cos(a) * r, a + PI];

export function orreryLoft(hang) {
  const { x, z, r, y: F, door: DOOR } = LOFT, H = 5.4;
  const room = new Room("Orrery Loft", { place: "The Orrery Loft", lo: [x - r, F, z - r], hi: [x + r, F + H + 7, z + r], round: [x, z, r], sees: [], open: () => false, gloom: [0.17, 0.15, 0.15] });
  room.free = true;
  const { m } = room, wins = [0, 2, 4, 8, 10, 12, 14, 16, 18, 20, 22].map((i) => (i * PI) / 12);
  m.round("wall", 0xf4ece0, x, z, r, F, F + H, wins.map((a) => ({ a, y: F + 0.9, w: 1.7, h: 3.9, deep: 0.8 })));
  m.poly("planks", 0xe0c8a8, Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * PI * 2; return V(x + sin(a) * (r + 0.1), F, z + cos(a) * (r + 0.1)); }));
  for (const a of wins) { const [X, Z, yaw] = wallAt(a, r + 0.6), [fx, fz] = wallAt(a), [lx, lz] = wallAt(a, r - 1.5); m.at(X, F + 0.9, Z, yaw, () => m.pane("glass", 0xffffff, 1.7, 3.9)).at(fx, F + 0.9, fz, yaw, () => m.frame("trim", STONE, 1.7, 3.9, 0.18, 0.1)); room.sun(lx, F + 2.8, lz, 7); }
  // The dome is painted as an evening sky, light at the rim and deep blue at the crown.
  for (const [k, c] of [0x3f7f86, 0x2c6474, 0x1f4a62, 0x17344f, 0x10233c].entries()) { const P = (q) => [(r + 0.15) * cos(q * PI / 10), 6.6 * sin(q * PI / 10)]; m.lathe("plain", c, x, F + H, z, [P(k), P(k + 0.5), P(k + 1)], 28, { inside: true }); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2 + 0.13; for (let k = 0; k < 8; k++) { const P = (q) => { const b = q * PI / 16, R = (r + 0.02) * cos(b); return [x + sin(a) * R, F + H + 6.5 * sin(b), z + cos(a) * R]; }; m.beam("gilt", BRASS, P(k), P(k + 1), 0.12, 0.16); } }
  let n = 3; const q_ = () => (n = (n * 16807) % 2147483647) / 2147483647, o = new T.Object3D(), c = new T.Color();
  const stars = new T.InstancedMesh(new T.OctahedronGeometry(0.045), new T.MeshBasicMaterial({ color: 0xffdf9a }), 150);
  for (let i = 0; i < 150; i++) { const a = q_() * PI * 2, b = 0.35 + q_() * 1.1; o.position.set(x + sin(a) * r * 0.97 * cos(b), F + H + 6.35 * sin(b), z + cos(a) * r * 0.97 * cos(b)); o.scale.setScalar(0.5 + q_() * 1.1); o.updateMatrix(); stars.setMatrixAt(i, o.matrix); }
  room.extras.push(stars);
  // The floor is laid as a compass.
  m.lathe("cloth", COLOURS[0], x, F + 0.012, z, [[5.4, 0], [0, 0.002]], 40).lathe("cloth", 0xe8dcc0, x, F + 0.018, z, [[5.1, 0], [4.9, 0.001]], 40);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2, R = i % 4 === 0 ? 4.8 : i % 2 ? 2.2 : 3.4, w = i % 4 === 0 ? 0.17 : 0.13, P = (b, d) => V(x + sin(b) * d, F + 0.026 + (i % 2 ? 0 : 0.004), z + cos(b) * d); m.poly("cloth", i % 2 ? 0x8fb8b4 : COLOURS[1], [P(a, R), P(a + w * 2.4, 0.9), P(a, 0.2), P(a - w * 2.4, 0.9)], V(0, 1, 0)); }
  // The orrery. Arms of brass carry the worlds round, each at its own pace.
  m.lathe("gilt", BRASS, x, F, z, [[1.1, 0], [1.1, 0.12], [0.5, 0.3], [0.2, 0.6], [0.16, 2.2], [0.26, 2.35], [0.1, 2.5], [0.1, 3.6]], 20); drum(x, z, 1, F, F + 1);
  const heart = new T.Mesh(new T.SphereGeometry(0.42, 24, 16), new T.MeshBasicMaterial({ color: 0xffc45a })); heart.position.set(x, F + 3.9, z); room.extras.push(heart); room.lamp(x, F + 3.9, z, 20, PALE);
  const metal = lambert(0xc08f3c), rings = [];
  for (const [i, R] of [1.1, 1.7, 2.35, 3.1, 3.9].entries()) {
    const g = new T.Group(); g.position.set(x, F + 3.9 - i * 0.12, z);
    const arm = new T.Mesh(new T.CylinderGeometry(0.018, 0.028, R, 6).rotateZ(PI / 2).translate(R / 2, 0, 0), metal), world = new T.Mesh(new T.SphereGeometry([0.1, 0.14, 0.17, 0.3, 0.24][i], 18, 12), lambert([0xb8a890, 0xe0a860, 0x3f8fb8, 0xd07a50, 0x8fc8c0][i])); world.position.x = R; g.add(arm, world);
    if (i === 4) { const t = new T.Mesh(new T.TorusGeometry(0.42, 0.045, 4, 36).scale(1, 1, 0.3).rotateX(1.2), metal); t.position.x = R; g.add(t); }
    if (i === 2) { const t = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), lambert(0xe8e4da)); world.add(t); t.position.set(0.32, 0.08, 0); }
    const track = new T.Mesh(new T.TorusGeometry(R, 0.014, 4, 72).rotateX(PI / 2), metal); track.position.copy(g.position); room.extras.push(track, g); rings.push([g, 0.5 / (1 + i * 0.7)]);
  }
  room.updates.push((dt, p, t) => { rings.forEach(([g, s], i) => { g.rotation.y = t * s + i * 1.9; }); });
  // Kites, tails and all, nodding in the draught.
  for (let i = 0; i < 7; i++) {
    const g = new T.Group(), a = i * 0.9 + 0.3, R = 3.5 + (i % 3) * 1.5, hue = [0xe0885a, 0x3f8f96, 0xf0d080, 0xb84a4a, 0x5a6ab0, 0xe8dcc0, 0x6a9a5a], s = 0.8 + 0.15 * (i % 3);
    const sail = new T.BufferGeometry(); sail.setAttribute("position", new T.Float32BufferAttribute([0, 0.8, 0, -0.55, 0.15, 0.08, 0, 0.1, 0, 0, 0.8, 0, 0, 0.1, 0, 0.55, 0.15, 0.08, -0.55, 0.15, 0.08, 0, -0.9, 0, 0, 0.1, 0, 0.55, 0.15, 0.08, 0, 0.1, 0, 0, -0.9, 0], 3)); sail.setAttribute("color", new T.Float32BufferAttribute([hue[i], hue[(i + 2) % 7], hue[(i + 2) % 7], hue[i]].flatMap((h) => { c.set(h); return [c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b]; }), 3)); sail.computeVertexNormals();
    g.add(new T.Mesh(sail, lambert(0xffffff, { vertexColors: true, side: T.DoubleSide })));
    for (let k = 0; k < 6; k++) { const b = new T.Mesh(new T.OctahedronGeometry(0.07).scale(1.5, 0.6, 0.3), lambert(hue[(i + k) % 7])); b.position.set(0.1 * sin(k), -1.05 - k * 0.2, 0.05 * k); g.add(b); }
    g.position.set(x + sin(a) * R, F + 6.7 + (i % 2) * 1.1, z + cos(a) * R); g.scale.setScalar(s); room.extras.push(g);
    room.updates.push((dt, p, t) => { g.rotation.set(-0.7 + 0.12 * sin(t * 0.8 + i), a + 0.3 * sin(t * 0.3 + i), 0.15 * sin(t * 0.6 + i * 2)); });
  }
  // Window seats, map tables, telescopes, and chairs for reading in.
  for (const i of [6, 7, 5]) if (i !== 6) { const [X, Z, yaw] = wallAt((i * PI) / 12 + (i === 7 ? 0.09 : -0.09), r - 0.35); m.at(X, F, Z, yaw, () => bookcase(m, 1.7, 3.6)); solidAt(X, F, Z, 1.8, 3.6, 0.5, yaw); }
  for (const a of [PI / 12 * 9, PI / 12 * 15, PI / 12 * 21, PI / 12 * 3]) { const [X, Z, yaw] = wallAt(a, r - 0.35); m.at(X, F, Z, yaw, () => bookcase(m, 1.5, 2.6)); solidAt(X, F, Z, 1.6, 2.6, 0.5, yaw); }
  for (const a of [0, 4, 8, 12, 16, 20].map((i) => (i * PI) / 12)) { const [X, Z, yaw] = wallAt(a, r - 0.4); m.at(X, F, Z, yaw, () => m.box("oak", WOOD, 0, 0.22, 0, 1.9, 0.44, 0.7).box("cloth", COLOURS[0], 0, 0.48, 0, 1.85, 0.12, 0.68)); solidAt(X, F, Z, 1.9, 0.5, 0.7, yaw); }
  for (const [k, a] of [2, 10, 14, 22].map((i) => (i * PI) / 12).entries()) { const [X, Z, yaw] = wallAt(a, r - 1.3); m.at(X, F, Z, yaw + PI, () => { for (let i = 0; i < 3; i++) { const b = i * 2.1; m.beam("oak", WOOD, [sin(b) * 0.42, 0, cos(b) * 0.42], [0, 1.25, 0], 0.045); } m.at(0, 1.35, 0, 0, () => m.lathe("gilt", BRASS, 0, 0, 0, [[0.05, -0.6], [0.06, 0], [0.09, 0.02], [0.09, 0.8], [0.11, 0.9]], 12), 1, 1.1 - k * 0.1); }); solidAt(X, F, Z, 0.7, 1.4, 0.7); }
  for (const [a, w, t] of [[0.75, 1.05, 0], [2.4, 2.2, 0], [3.9, 1.05, 0], [5.5, 2.2, 0]]) { const X = x + sin(a) * 4.9, Z = z + cos(a) * 4.9; m.at(X, F, Z, a + PI, () => armchair(m, w, w > 2 ? COLOURS[0] : 0xb8623a)); solidAt(X, F, Z, w, 0.7, 0.85, a); }
  for (const a of [3.15, 4.7]) { const X = x + sin(a) * 5.6, Z = z + cos(a) * 5.6; m.at(X, F, Z, a, () => { table(m, 1.7, 1.1); m.box("plain", 0xe0cc98, 0, 0.792, 0, 1.4, 0.008, 0.85); for (let i = 0; i < 9; i++) m.beam("plain", 0x7a4a2a, [-0.6 + i * 0.14, 0.8, 0.2 * sin(i * 1.3)], [-0.46 + i * 0.14, 0.8, 0.2 * sin(i * 1.3 + 1.3)], 0.014, 0.004); m.at(0, 0, 0.9, PI, () => chair(m, 1.1, WOOD, COLOURS[0])); }); solidAt(X, F, Z, 1.7, 0.75, 1.1, a); room.lamp(X, F + 1.7, Z, 3, PALE); room.candle(X, F + 1.1, Z); }
  { const [X, Z, yaw] = wallAt(DOOR); m.at(X, F, Z, yaw, () => door(m, 1.7, 3.2)); }
  disc(x, z, r - 0.05, F); ring(x, z, r - 0.1, r + 1.2, F - 1, F + H);
  room.sit = [[2.4, 0.5], [5.5, -0.5], [5.5, 0.5]].map(([a, s], i) => ({ id: 251 + i * 8, house: "Ravenclaw", x: x + sin(a) * 4.82 + cos(a) * s, y: F - 0.02, z: z + cos(a) * 4.82 - sin(a) * s, yaw: a + PI }));
  return room;
}
