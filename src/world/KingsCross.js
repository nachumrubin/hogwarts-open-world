// King's Cross: the pavement and the brick front, the hall, platforms 9 and 10 with a row of
// arches between them, and on the far side of the last arch the platform that is not on the board.
import * as T from "three";
import { clock, flush, paint, slate, stone, brick, cobbles, box, cyl, rod, plain, lit, block, barriers } from "../kit";
import { seeded, range, pick } from "../land";
import { warp } from "../castle/Doorway";
import { BED, END, FLOOR, HALL, TRACK, WIZARD, sheltered, walkable } from "./LineLand";
import { ballast, board, easel, floorOf, fronts, glazing, MODELS, paving, redbrick, stage, stock, tarmac, tiles } from "./LineKit";
import { coach, terrace } from "./Line";
import { travellers } from "./Travellers";

const { sin, cos, abs, min, max, floor, PI, hypot } = Math;
const X = (u) => TRACK + u, Z = (v) => END + v, spot = (u, v, yaw = 0, y = FLOOR) => easel(X(u), y, Z(v), yaw);
const IRON = 0x2f4a43, CREAM = 0xe6dfca, STONE = 0xd8ccb2, DARK = 0x2a2d2e, SPRING = 9.4;
export const BARRIER = -12; // v of the brick you walk into.
const WARP = [[X(60), FLOOR, Z(BARRIER + 0.55), 0], [X(-6), FLOOR, Z(WIZARD.south - 1.05), PI]];

// ---- larger shapes
// A brick wall along the line with a blind arch in every bay. `s`: the side that is looked at.
function sideWall(u, from, to, s, high, thick = 1) {
  const l = to - from, n = Math.round(l / 10);
  box(stock, 0xe6d8bc, X(u), FLOOR + high / 2 - 1.6, Z((from + to) / 2), thick, high + 3.2, l);
  for (let i = 0; i <= n; i++) { const v = from + (i * l) / n; box(stock, 0xf0e4ca, X(u + s * (thick / 2 + 0.18)), FLOOR + high / 2 - 0.4, Z(v), 0.42, high + 0.8, 1.3); box(stone, STONE, X(u + s * (thick / 2 + 0.24)), FLOOR + high - 0.5, Z(v), 0.6, 0.5, 1.6); }
  for (let i = 0; i < n; i++) { const v = from + ((i + 0.5) * l) / n; for (let k = 0; k < 15; k++) { const a = ((k + 0.5) * PI) / 15; box(redbrick, 0xffffff, X(u + s * (thick / 2 + 0.06)), FLOOR + high - 4.6 + 3.3 * sin(a), Z(v) + 3.3 * cos(a), 0.16, 0.5, 0.72, 0, -a + PI / 2); } }
  box(stone, STONE, X(u + s * (thick / 2 + 0.1)), FLOOR + high - 0.1, Z((from + to) / 2), 0.7, 0.4, l); box(stone, 0xb9ae97, X(u + s * (thick / 2 + 0.05)), FLOOR + 0.3, Z((from + to) / 2), 0.4, 0.7, l);
}
// A roof of glass on iron hoops.
function vault(root, u, r, from, to, high) {
  const l = to - from, g = new T.CylinderGeometry(r, r, l, 28, 1, true, 0, PI); g.rotateZ(PI / 2).rotateY(PI / 2);
  const uv = g.attributes.uv, xyz = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, xyz.getZ(i) / 5, Math.atan2(xyz.getY(i), xyz.getX(i)) * r / 7.7);
  // Whichever way it was turned, the hoop must stand up.
  g.computeBoundingBox(); if (g.boundingBox.min.y < -0.1) g.rotateZ(PI);
  const o = new T.Mesh(g, glazing); o.position.set(X(u), FLOOR + high, Z((from + to) / 2)); o.renderOrder = 6; root.add(o);
  const hoop = new T.TorusGeometry(r - 0.2, 0.16, 5, 30, PI), n = Math.round(l / 5);
  const hoops = new T.InstancedMesh(hoop, new T.MeshLambertMaterial({ color: 0x6d827a }), n + 1), m = new T.Matrix4();
  for (let i = 0; i <= n; i++) { m.makeScale(1, 1, i % 2 ? 0.7 : 1.7); m.setPosition(X(u), FLOOR + high, Z(from + (i * l) / n)); hoops.setMatrixAt(i, m); }
  hoops.castShadow = true; root.add(hoops);
  for (let k = 1; k < 8; k++) { const a = (k * PI) / 8; rod(plain, 0x5d716a, X(u) + (r - 0.3) * cos(a), FLOOR + high + (r - 0.3) * sin(a), Z(from), X(u) + (r - 0.3) * cos(a), FLOOR + high + (r - 0.3) * sin(a), Z(to), 0.07, 1, 5); }
  // Boards where the roof meets the wall, and a gutter.
  for (const s of [-1, 1]) { for (let k = 0; k < 2; k++) { const a = 0.1 + k * 0.2; box(plain, 0x72695a, X(u) + s * (r + 0.05) * cos(a), FLOOR + high + (r + 0.05) * sin(a), Z((from + to) / 2), 0.1, r * 0.21, l, 0, 0, s * a); } }
}
// The end of a hoop, glazed like a fan.
function fan(u, r, v, high, tint = 0x6d827a) {
  const y = FLOOR + high;
  for (let k = 0; k <= 12; k++) { const a = (k * PI) / 12; rod(plain, tint, X(u), y, Z(v), X(u) + (r - 0.2) * cos(a), y + (r - 0.2) * sin(a), Z(v), 0.07, 1, 5); }
  for (const q of [0.35, 0.68, 1]) for (let k = 0; k < 24; k++) { const a = (k * PI) / 24, b = ((k + 1) * PI) / 24, R = (r - 0.2) * q; rod(plain, tint, X(u) + R * cos(a), y + R * sin(a), Z(v), X(u) + R * cos(b), y + R * sin(b), Z(v), q === 1 ? 0.2 : 0.07, 1, 5); }
  box(plain, tint, X(u), y, Z(v), r * 2, 0.4, 0.4);
}
const disc = new T.CircleGeometry(1, 30, 0, PI);

// ---- things that will give way to models, each drawn where it stands
const DRAW = {
  "luggage-cart"(e, i = 0) {
    for (const s of [-1, 1]) { e.box(plain, 0x8f9496, s * 0.32, 0.3, 0, 0.04, 0.05, 1.1); e.rod(plain, 0x8f9496, s * 0.32, 0.3, -0.52, s * 0.32, 1.05, -0.72, 0.022); for (const q of [-0.42, 0.42]) e.rod(plain, DARK, s * 0.3, 0.1, q, s * 0.36, 0.1, q, 0.1, 1, 10); }
    e.box(plain, 0x7b8082, 0, 0.3, 0, 0.62, 0.03, 1.08); e.rod(plain, 0x7a3326, -0.34, 1.05, -0.72, 0.34, 1.05, -0.72, 0.028);
    const c = [0x5a3420, 0x3f4a35, 0x6b2f26, 0x40352c][i % 4]; e.box(plain, c, 0, 0.53, 0, 0.56, 0.42, 0.98); for (const s of [-0.33, 0.33]) e.box(plain, 0xb08a4a, 0, 0.53, s, 0.58, 0.44, 0.05); if (i % 2) { e.box(plain, 0x6e4c2f, 0, 0.88, -0.1, 0.5, 0.26, 0.62, 0.1); e.box(plain, 0x2a201a, 0, 1.03, -0.1, 0.12, 0.04, 0.06, 0.1); }
  },
  "iron-column"(e, h = SPRING) { e.cyl(plain, IRON, 0, 0.35, 0, 0.34, 0.7, 0.8, 8); e.cyl(plain, IRON, 0, h / 2, 0, 0.17, h, 0.86, 12); e.cyl(plain, 0xb99a55, 0, h - 1.5, 0, 0.26, 0.12, 1, 12); e.cyl(plain, IRON, 0, h - 0.5, 0, 0.4, 0.9, 0.55, 12); for (const a of [0, 1, 2, 3]) { const s = sin(a * PI / 2), c = cos(a * PI / 2); e.rod(plain, IRON, s * 0.15, h - 1.9, c * 0.15, s * 1.4, h - 0.1, c * 1.4, 0.055); } },
  "platform-bench"(e) { for (let k = 0; k < 4; k++) e.box(plain, 0x7a4e2c, 0, 0.46, -0.18 + k * 0.13, 1.9, 0.04, 0.1); for (let k = 0; k < 3; k++) e.box(plain, 0x7a4e2c, 0, 0.62 + k * 0.14, -0.29 - k * 0.03, 1.9, 0.1, 0.035); for (const s of [-0.85, 0, 0.85]) { e.box(plain, IRON, s, 0.23, 0.16, 0.06, 0.46, 0.06); e.box(plain, IRON, s, 0.48, -0.28, 0.06, 0.96, 0.06, 0, -0.08); e.box(plain, IRON, s, 0.42, -0.04, 0.05, 0.05, 0.46); } },
  "platform-lamp"(e) { e.cyl(plain, IRON, 0, 0.25, 0, 0.16, 0.5, 0.7, 8); e.cyl(plain, IRON, 0, 1.8, 0, 0.065, 3.5, 0.7, 8); e.box(plain, IRON, 0, 3.35, 0, 1, 0.06, 0.06); for (const s of [-0.48, 0.48]) { e.cyl(plain, IRON, s, 3.5, 0, 0.12, 0.1, 0.6, 8); e.ball(lit, 0xffe2a6, s, 3.72, 0, 0.36); } },
  "newsstand"(e) {
    e.box(plain, 0x1f4a3a, 0, 0.5, 0.5, 3.4, 1, 0.7); e.box(plain, 0x1f4a3a, 0, 1.3, -0.9, 3.4, 2.6, 0.14); for (const s of [-1, 1]) e.box(plain, 0x1f4a3a, s * 1.66, 1.3, -0.2, 0.12, 2.6, 1.5); e.box(plain, 0x16382c, 0, 2.62, 0, 3.8, 0.12, 2.3, 0, 0.05); e.plane(board("NEWS & BOOKS", 3.4, 0.5, { field: "#1f4a3a", ink: "#ecd9a2", font: "bold 62px Georgia" }), 0xffffff, 0, 2.38, 0.86, 3.4, 0.5);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) e.box(plain, pick([0xc9473b, 0x3f6fa5, 0xe0c25a, 0xe9e4d6, 0x4c8a5c, 0x9a5c94]), -1.4 + i * 0.35, 1.05 + j * 0.36, -0.79, 0.26, 0.3, 0.03, 0, -0.1); for (let i = 0; i < 6; i++) { e.box(plain, 0xe7e2d4, -1.35 + i * 0.54, 1.1, 0.5, 0.42, range(0.12, 0.3), 0.5); e.box(plain, 0x33302c, -1.35 + i * 0.54, 1.27, 0.42, 0.34, 0.01, 0.06); }
  },
  "ticket-booth"(e, label = "TICKETS") {
    e.box(plain, 0x6b4429, 0, 0.55, 0, 3.2, 1.1, 2.4); e.box(plain, 0x7c5434, 0, 1.12, 0.2, 3.5, 0.08, 2.5); for (const s of [-1.55, -0.5, 0.5, 1.55]) e.box(plain, 0x6b4429, s, 1.9, 1.15, 0.12, 1.6, 0.1); e.box(plain, 0x52331e, 0, 1.9, -1.1, 3.2, 1.6, 0.1); for (const s of [-1, 1]) e.box(plain, 0x6b4429, s * 1.55, 1.9, 0, 0.1, 1.6, 2.3); e.box(plain, 0x6b4429, 0, 2.95, 0, 3.6, 0.6, 2.7); e.box(plain, 0x8a6340, 0, 3.3, 0, 3.9, 0.12, 3);
    e.plane(board(label, 2.6, 0.44, { field: "#173a5e" }), 0xffffff, 0, 2.95, 1.37, 2.6, 0.44); for (const s of [-1.02, 0, 1.02]) { e.box(plain, 0xb08a4a, s, 1.2, 0.95, 0.5, 0.06, 0.24); for (let k = -2; k <= 2; k++) e.box(plain, 0xb08a4a, s + k * 0.15, 1.7, 1.14, 0.018, 1, 0.018); } e.ball(lit, 0xffe2a6, 0, 2.5, 0, 0.3);
  },
  "buffer-stop"(e) { for (const s of [-0.9, 0.9]) { e.box(plain, 0x8c2a22, s, 0.9, 0, 0.26, 1.8, 0.26); e.rod(plain, 0x8c2a22, s, 1.4, 0, s, 0.2, 1.3, 0.1); e.rod(plain, 0x2a2d2e, s, 1.06, -0.1, s, 1.06, -0.55, 0.1, 1, 12); e.rod(plain, 0x3a3d40, s, 1.06, -0.52, s, 1.06, -0.6, 0.24, 1, 14); } e.box(plain, 0x8c2a22, 0, 1.06, 0, 2.6, 0.4, 0.3); e.box(plain, 0xe6e0d2, 0, 1.06, -0.16, 0.5, 0.34, 0.03); e.ball(lit, 0xff4a30, 0, 1.52, 0, 0.24); },
  "phone-box"(e) { const r = 0xb01f1c; e.box(plain, r, 0, 0.08, 0, 1, 0.16, 1); e.box(plain, r, 0, 2.35, 0, 1, 0.34, 1); e.ball(plain, r, 0, 2.5, 0, 1, 0.36, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) e.box(plain, r, a * 0.45, 1.2, b * 0.45, 0.1, 2.2, 0.1); for (let k = 0; k < 4; k++) { const a = (k * PI) / 2, s = sin(a), c = cos(a); e.box(lit, 0x9db0ae, s * 0.42, 1.25, c * 0.42, 0.78, 1.8, 0.02, a); for (let j = 0; j < 8; j++) e.box(plain, r, s * 0.44, 0.38 + j * 0.25, c * 0.44, 0.8, 0.03, 0.03, a); for (const q of [-0.26, 0.26]) e.box(plain, r, s * 0.44 + c * q, 1.25, c * 0.44 - s * q, 0.03, 1.8, 0.03, a); e.box(lit, 0xf5efdd, s * 0.505, 2.35, c * 0.505, 0.66, 0.16, 0.01, a); } },
  "post-box"(e) { const r = 0xb01f1c; e.cyl(plain, 0x1b1b1c, 0, 0.09, 0, 0.27, 0.18, 1, 18); e.cyl(plain, r, 0, 0.8, 0, 0.235, 1.3, 1, 18); e.cyl(plain, r, 0, 1.49, 0, 0.28, 0.1, 1, 18); e.ball(plain, r, 0, 1.53, 0, 0.5, 0.18); e.box(plain, 0x141414, 0, 1.26, 0.225, 0.26, 0.05, 0.04); e.box(plain, 0xf0ece0, 0, 0.96, 0.232, 0.17, 0.22, 0.02); },
  "london-taxi"(e) { const k = 0x17181b; e.box(plain, k, 0, 0.66, 0, 1.7, 0.62, 4.5); e.box(plain, k, 0, 1.32, -0.35, 1.5, 0.78, 2.7); e.box(plain, k, 0, 1.72, -0.35, 1.36, 0.1, 2.4); e.ball(plain, k, 0, 0.92, 1.7, 1.5, 0.5, 1.6); for (const s of [-1, 1]) { for (const q of [-0.95, 0.2]) e.box(lit, 0x59666c, s * 0.755, 1.36, q, 0.02, 0.5, 0.98); for (const q of [-1.38, 1.42]) { e.rod(plain, 0x141414, s * 0.62, 0.33, q, s * 0.87, 0.33, q, 0.33, 1, 18); e.rod(plain, 0xb9bcbe, s * 0.86, 0.33, q, s * 0.885, 0.33, q, 0.17, 1, 14); e.ball(plain, k, s * 0.74, 0.62, q, 0.34, 0.56, 0.98); } e.ball(lit, 0xfff1c4, s * 0.55, 0.78, 2.27, 0.25, 0.25, 0.1); e.box(lit, 0xc92a1e, s * 0.7, 0.72, -2.27, 0.14, 0.2, 0.03); } e.box(lit, 0x59666c, 0, 1.36, 1.02, 1.3, 0.52, 0.04, 0, -0.24); e.box(lit, 0x59666c, 0, 1.36, -1.71, 1.2, 0.44, 0.04); e.box(plain, 0xb9bcbe, 0, 0.72, 2.27, 0.6, 0.42, 0.04); e.box(plain, 0xb9bcbe, 0, 0.42, 2.34, 1.66, 0.12, 0.12); e.box(plain, 0xb9bcbe, 0, 0.42, -2.32, 1.66, 0.12, 0.12); e.box(lit, 0xffb03a, 0, 1.86, 0.4, 0.62, 0.19, 0.2); },
  "london-bus"(e) { const r = 0xb3211c; e.box(plain, r, 0, 2.35, 0, 2.5, 3.7, 9); e.box(plain, 0x8a8d8e, 0, 4.24, 0, 2.3, 0.12, 8.8); e.box(plain, 0xe9e2cf, 0, 2.42, 0, 2.54, 0.12, 9.04); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) for (const h of [1.72, 3.32]) e.box(lit, 0x55636a, s * 1.255, h, -3.6 + i * 1.42, 0.02, 0.84, 1.24); e.plane(board("BUTTONS & BOWS · THE FINEST IN LONDON", 5, 0.52, { field: "#ead9a8", ink: "#5a1d18", font: "bold 24px Georgia" }), 0xffffff, s * 1.265, 2.72, 0, 5, 0.42, (s * PI) / 2); for (const q of [-2.7, 2.9]) { e.rod(plain, 0x141414, s * 0.9, 0.5, q, s * 1.27, 0.5, q, 0.5, 1, 20); e.rod(plain, r, s * 1.26, 0.5, q, s * 1.29, 0.5, q, 0.24, 1, 14); } e.ball(lit, 0xfff1c4, s * 0.85, 0.95, 4.5, 0.28, 0.28, 0.12); } e.box(lit, 0x55636a, 0, 3.32, 4.51, 2.2, 0.84, 0.03); e.box(lit, 0x55636a, 0, 1.75, 4.51, 2.2, 0.9, 0.03); e.plane(board("73  KING’S CROSS", 1.7, 0.34, { field: "#141414", ink: "#f4e9b8", edge: "", font: "bold 58px Arial" }), 0xffffff, 0, 2.62, 4.52, 1.7, 0.34); e.box(plain, 0x2a2d2e, 0, 0.42, 0, 2.4, 0.3, 8.6); },
};
// The shape each takes up: across, through, up.
const ROOM = { "london-taxi": [1.9, 4.7, 1.9], "london-bus": [2.7, 9.3, 4.3], "luggage-cart": [0.8, 1.3, 1.1], "platform-bench": [2, 0.7, 0.9], "platform-lamp": [0.3, 0.3, 3.4], "iron-column": [0.6, 0.6, 6], newsstand: [3.6, 2, 2.6], "ticket-booth": [3.6, 2.7, 3.2], "phone-box": [1, 1, 2.4], "post-box": [0.6, 0.6, 1.5], suitcases: [1, 0.65, 0.9], trunk: [1.15, 0.65, 0.6], owlcage: [0.5, 0.5, 0.7] };

// ---- clocks that tell the time
const face = paint(256, 256, (g) => { g.fillStyle = "#f3ecd8"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = "#1b1a18"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 28px Georgia"; ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => { const a = (i * PI) / 6; g.save(); g.translate(128 + 92 * sin(a), 128 - 92 * cos(a)); g.rotate(a); g.fillText(n, 0, 0); g.restore(); }); for (let i = 0; i < 60; i++) { const a = (i * PI) / 30; g.save(); g.translate(128, 128); g.rotate(a); g.fillRect(-1, -121, i % 5 ? 1.5 : 4, i % 5 ? 6 : 10); g.restore(); } });
const dial = new T.MeshBasicMaterial({ map: face }), hand = new T.MeshBasicMaterial({ color: 0x1b1a18 });
function clockFace(root, x, y, z, yaw, r) {
  const g = new T.Group(), hands = [[0.55, 0.075], [0.84, 0.05]].map(([l, w]) => { const b = new T.BoxGeometry(w * r, l * r, 0.02); b.translate(0, l * r * 0.42, 0); const o = new T.Mesh(b, hand); o.position.z = 0.05; return o; });
  g.add(new T.Mesh(new T.CircleGeometry(r, 36), dial), new T.Mesh(new T.TorusGeometry(r, r * 0.07, 8, 40), new T.MeshLambertMaterial({ color: 0x3a3126 })), ...hands); g.position.set(x, y, z); g.rotation.y = yaw; root.add(g);
  return (hour) => { hands[0].rotation.z = (-hour * PI) / 6; hands[1].rotation.z = -hour * 2 * PI; };
}
// The departure board, written afresh each game minute. One train is never on it.
const CALLS = ["Cambridge", "Peterborough", "Leeds", "York", "Edinburgh", "Hull", "Stevenage", "Newcastle", "King’s Lynn"];
function departures(root) {
  const c = document.createElement("canvas"); c.width = 768; c.height = 320; const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const o = new T.Mesh(new T.PlaneGeometry(9.6, 4), new T.MeshBasicMaterial({ map })); o.position.set(X(60), FLOOR + 6.6, Z(3.05)); root.add(o);
  let last = -1;
  return (hour) => {
    const now = floor(hour * 60); if (now === last) return; last = now;
    const g = c.getContext("2d"); g.fillStyle = "#0d0f10"; g.fillRect(0, 0, 768, 320); g.fillStyle = "#f2efe4"; g.font = "bold 30px Arial"; g.fillText("Departures", 24, 40); g.textAlign = "right"; g.fillText(`${String(floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`, 744, 40); g.textAlign = "left"; g.fillRect(24, 54, 720, 2); g.font = "26px 'Courier New', monospace";
    const slot = floor(now / 14) + 1;
    for (let i = 0; i < 7; i++) { const t = ((slot + i) * 14) % 1440, y = 90 + i * 34, s = slot + i; g.fillStyle = "#ffc24a"; g.fillText(`${String(floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`, 24, y); g.fillText(CALLS[(s * 5) % CALLS.length], 150, y); g.fillText(String([4, 9, 2, 10, 7, 1, 8, 5][s % 8]), 480, y); g.fillStyle = s % 5 === 3 ? "#ff6a4a" : "#8fe08a"; g.fillText(s % 5 === 3 ? "Delayed" : "On time", 570, y); }
    map.needsUpdate = true;
  };
}

export function kingsCross(root) {
  const all = new T.Group(); all.name = "Kings Cross"; root.add(all);
  const models = stage(all), ticks = [], people = travellers(all); let local, late;
  const put = (kind, u, v, yaw = 0, s = 1, y = 0, more) => {
    if (MODELS.has(kind) || !DRAW[kind]) models.place(kind, X(u), FLOOR + y, Z(v), yaw, s); else DRAW[kind](spot(u, v, yaw, FLOOR + y), more);
    const r = ROOM[kind]; if (r && abs(y) < 0.2) block(X(u), Z(v), r[0] * s, r[1] * s, FLOOR - 0.5, r[2] * s - 1, yaw);
  };
  const wall = (u, v, w, d, h = 5) => block(X(u), Z(v), w, d, FLOOR - 0.5, h);
  const sign = (text, u, y, v, yaw, w, h, look) => { const e = spot(u, v, yaw); e.plane(board(text, w, h, look), 0xffffff, 0, y, 0.04, w, h); return e; };
  const hang = (text, u, y, v, w, h, look, top = 1.4) => { for (const s of [0, PI]) sign(text, u, y, v, s, w, h, look); for (const s of [-1, 1]) rod(plain, DARK, X(u + s * w * 0.4), FLOOR + y + h / 2, Z(v), X(u + s * w * 0.4), FLOOR + y + h / 2 + top, Z(v), 0.03, 1, 5); };

  const STEPS = [
    // ---- the hall
    () => {
      const { west, east, north, front } = HALL, back = 3;
      const plat = (a, b, from, to) => { floorOf(paving, 0xffffff, X(a), X(b), Z(from), Z(to), FLOOR, 1.7); };
      const lane = (u, from, to) => { box(ballast, 0xffffff, X(u), BED - 0.1, Z((from + to) / 2), 3.6, 0.2, to - from); for (const x of [-0.9, 0.9]) box(plain, 0x887f75, X(u) + x, BED + 0.4, Z((from + to) / 2), 0.14, 0.3, to - from); for (let v = from; v < to; v += 0.85) box(plain, 0x412c25, X(u), BED + 0.14, Z(v), 2.8, 0.18, 0.31); };
      plat(west, 50.2, north, back); plat(53.8, 66.2, north, back); plat(69.8, east, north, back); lane(52, north, back); lane(68, north, back);
      floorOf(tiles, 0xffffff, X(west), X(east), Z(back), Z(front), FLOOR, 1.7);
      // The edge you must stand behind.
      for (const [u, s] of [[50.2, -1], [53.8, 1], [66.2, -1], [69.8, 1]]) { box(plain, 0xe2d9bf, X(u + s * 0.16), FLOOR + 0.004, Z((north + back) / 2), 0.32, 0.02, back - north); box(plain, 0xdab33a, X(u + s * 0.85), FLOOR + 0.004, Z((north + back) / 2), 0.12, 0.02, back - north); }
      for (const u of [52, 68]) { DRAW["buffer-stop"](spot(u, 1.6, 0, BED + 0.4)); box(stock, 0xd8c9ab, X(u), FLOOR - 0.6, Z(back - 0.1), 3.6, 1.6, 0.4); box(plain, IRON, X(u), FLOOR + 0.95, Z(back - 0.1), 3.6, 0.08, 0.08); for (let k = -4; k <= 4; k++) box(plain, IRON, X(u) + k * 0.4, FLOOR + 0.45, Z(back - 0.1), 0.05, 1, 0.05); }
      sideWall(west, north, front, 1, SPRING); sideWall(east, north, front, -1, SPRING); flush(true, all);
      vault(all, 49, 11, north, front, SPRING); vault(all, 71, 11, north, front, SPRING); fan(49, 11, north, SPRING); fan(71, 11, north, SPRING);
    },
    // The row of arches between nine and ten, and the pier that is not quite what it seems.
    () => {
      const bays = 9, L = 10.4, first = BARRIER - 0.8;
      for (let i = 0; i <= bays; i++) {
        const v = first - i * L, w = i ? 1.7 : 2.9; box(stock, 0xf0e3c8, X(60), FLOOR + SPRING / 2, Z(v), w, SPRING, 1.6); box(stone, STONE, X(60), FLOOR + 0.22, Z(v), w + 0.24, 0.44, 1.84); box(stone, STONE, X(60), FLOOR + 5.1, Z(v), w + 0.2, 0.36, 1.8); wall(60, v, w, 1.6);
        if (i === bays) break;
        for (let k = 0; k < 17; k++) { const a = ((k + 0.5) * PI) / 17; box(redbrick, 0xffffff, X(60), FLOOR + 5.2 + 4.1 * sin(a), Z(v - L / 2) + 4.1 * cos(a), 1.5, 0.62, 0.8, 0, -a + PI / 2); }
        // What is above the arch.
        for (let k = 0; k < 12; k++) { const x = -4.4 + (k + 0.5) * (8.8 / 12), y = 5.2 + Math.sqrt(max(0, 4.4 * 4.4 - x * x)); if (SPRING > y) box(stock, 0xe6d8bc, X(60), FLOOR + (SPRING + y) / 2, Z(v - L / 2 + x), 1.3, SPRING - y, 8.8 / 12); }
        put("platform-bench", 60, v - L / 2, i % 2 ? PI / 2 : -PI / 2);
      }
      box(stone, STONE, X(60), FLOOR + SPRING, Z((HALL.north + BARRIER) / 2), 1.8, 0.5, BARRIER - HALL.north);
      // Over the hall the two roofs meet on a girder and iron columns.
      box(plain, IRON, X(60), FLOOR + SPRING - 0.1, Z((BARRIER + HALL.front) / 2), 0.7, 0.9, HALL.front - BARRIER);
      for (const v of [-2.6, 8.5, 21]) put("iron-column", 60, v, 0, 1, 0, SPRING - 0.4);
      for (const [n, s] of [["9", -1], ["10", 1]]) { sign(n, 60 + s * 0.82, 3.1, BARRIER, 0, 0.86, 0.86, { field: "#1b3f66", font: "bold 300px Arial" }); hang(`Platform ${n}`, 60 + s * 3.6, 4.1, -1, 3, 0.7, { font: "bold 78px Arial" }, 5); hang(`Platform ${n}`, 60 + s * 3.6, 4.1, -48, 3, 0.7, { font: "bold 78px Arial" }, 5); }
      for (const v of [-20, -41, -62, -83]) for (const s of [-1, 1]) put("platform-lamp", 60 + s * 1.9, v - 2, PI / 2);
      for (const v of [-10, -34, -58, -82]) { put("platform-bench", 39.2, v, PI / 2); put("platform-bench", 80.8, v, -PI / 2); }
    },
    // The concourse.
    () => {
      ticks.push(departures(all), clockFace(all, X(60), FLOOR + 10.2, Z(3.12), 0, 1.15)); box(plain, 0x16181a, X(60), FLOOR + 6.6, Z(2.8), 10, 4.4, 0.4); for (const s of [-1, 1]) rod(plain, DARK, X(60 + s * 4), FLOOR + 8.8, Z(2.8), X(60 + s * 4), FLOOR + 14, Z(2.8), 0.05); box(plain, IRON, X(60), FLOOR + 13.6, Z(2.8), 9, 0.3, 0.3);
      put("ticket-booth", 43, 12, PI / 2, 1, 0, "TICKETS"); put("ticket-booth", 43, 19, PI / 2, 1, 0, "ENQUIRIES"); put("newsstand", 78.6, 14, -PI / 2);
      for (const [u, v] of [[52, 14], [68, 14], [52, 24], [68, 24]]) { put("platform-bench", u, v - 0.4, PI); put("platform-bench", u, v + 0.4, 0); }
      // A row of trolleys nobody has claimed, and one somebody has.
      for (let i = 0; i < 5; i++) put("luggage-cart", 78.6, 21 + i * 0.95, -PI / 2, 1, 0, i); put("luggage-cart", 57.2, -6, PI + 0.3, 1, 0, 1); put("luggage-cart", 47.5, -18, 2.8, 1, 0, 2);
      put("suitcases", 53.6, 13, 0.4); put("suitcases", 69.4, 24.4, 2.2, 0.95); put("suitcases", 63.2, -33, 1.2);
      // Posters.
      const ads = [["VISIT\nTHE SEASIDE", "#2d6f8e"], ["MIND\nTHE GAP", "#8c2a22"], ["TEA\nANY TIME", "#5b4a2a"], ["TRAVEL\nBY NIGHT", "#22264a"], ["LOST\nPROPERTY →", "#2c5a3c"]];
      for (let i = 0; i < 10; i++) { const [t, f] = ads[i % 5]; sign(t, HALL.west + 0.75, 2.3, -7 - i * 10.4, PI / 2, 1.5, 2.1, { field: f, font: "bold 92px Georgia" }); sign(t, HALL.east - 0.75, 2.3, -12 - i * 9.6, -PI / 2, 1.5, 2.1, { field: ads[(i + 2) % 5][1], font: "bold 92px Georgia" }); }
      hang("← Platforms 1 – 8", 48, 4.3, 5, 4.4, 0.7, { font: "bold 58px Arial" }, 6); hang("Platforms 9 – 11 →", 72, 4.3, 5, 4.4, 0.7, { font: "bold 58px Arial" }, 6);
      for (const v of [10, 26]) for (const u of [47, 73]) put("platform-lamp", u, v);
    },
    // The front: two great windows, one for each roof, with the clock between them.
    () => {
      const v = HALL.front + 0.5, H = SPRING + 13.5, y = FLOOR, wide = 48, doors = [49, 60, 71];
      const pier = (a, b, from, to, m = stock, c = 0xf2e6cc, d = 2) => box(m, c, X((a + b) / 2), y + (from + to) / 2, Z(v), b - a, to - from, d);
      const cuts = [36, 47, 51, 58, 62, 69, 73, 84]; for (let i = 0; i < cuts.length; i += 2) { pier(cuts[i], cuts[i + 1], -1, 4.2); wall((cuts[i] + cuts[i + 1]) / 2, v, cuts[i + 1] - cuts[i], 1.8); }
      pier(36, 84, 4.2, SPRING - 1.6); pier(36, 39.4, SPRING - 1.6, H); pier(80.6, 84, SPRING - 1.6, H); pier(57.6, 62.4, SPRING - 1.6, H + 8);
      for (const u of [48.5, 71.5]) {
        // Brick above the curve, in steps too small to see behind the ring.
        const R = 9.1; for (let k = 0; k < 26; k++) { const a = -R + (k + 0.5) * (2 * R / 26), h = SPRING - 1.4 + Math.sqrt(R * R - a * a); box(stock, 0xf2e6cc, X(u) + a, y + (h + H) / 2, Z(v), 2 * R / 26 + 0.01, H - h, 2); }
        for (const s of [-1, 1]) for (let k = 0; k < 27; k++) { const a = ((k + 0.5) * PI) / 27; box(k % 2 ? stone : redbrick, k % 2 ? STONE : 0xffffff, X(u) + (R - 0.2) * cos(a), y + SPRING - 1.4 + (R - 0.2) * sin(a), Z(v + s * 0.95), 1.3, 1.1, 0.4, 0, 0, a); }
        const g = new T.Mesh(disc, new T.MeshLambertMaterial({ color: 0xaebfc4, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false })); g.scale.setScalar(R); g.position.set(X(u), y + SPRING - 1.4, Z(v)); g.renderOrder = 6; all.add(g); fan(u, R + 0.1, v, SPRING - 1.4, 0x47545a);
      }
      for (const [h, d] of [[4.4, 2.5], [SPRING - 1.8, 2.5], [H, 2.9]]) box(stone, STONE, X(60), y + h, Z(v), wide + 0.8, 0.5, d);
      // The clock tower.
      box(stock, 0xf2e6cc, X(60), y + H + 5, Z(v), 5.4, 10, 5.4); box(stone, STONE, X(60), y + H + 10.2, Z(v), 6.4, 0.6, 6.4); box(stone, STONE, X(60), y + H + 1, Z(v), 6, 0.5, 6); cyl(slate, 0x5a5f66, X(60), y + H + 13, Z(v), 4.3, 5.2, 0.12, 4, PI / 4); rod(plain, 0xb99a55, X(60), y + H + 15, Z(v), X(60), y + H + 18, Z(v), 0.07);
      for (const a of [0, PI / 2, PI, -PI / 2]) ticks.push(clockFace(all, X(60) + 2.76 * sin(a), y + H + 6, Z(v) + 2.76 * cos(a), a, 1.8));
      sign("KING’S CROSS", 60, 5.75, v + 5.56, 0, 13, 1.5, { field: "#ddd2b8", ink: "#2b2a26", edge: "", font: "bold 62px Georgia" });
      // A canopy over the doors.
      box(plain, IRON, X(60), y + 4.7, Z(v + 3), 46, 0.16, 5); box(plain, 0x9fb1b4, X(60), y + 4.8, Z(v + 3), 45, 0.05, 4.6); for (let i = 0; i <= 90; i++) box(plain, CREAM, X(37.2 + i * 0.507), y + 4.42, Z(v + 5.5), 0.34, 0.5, 0.04);
      for (const u of [38, 45.3, 54.6, 65.4, 74.7, 82]) { cyl(plain, IRON, X(u), y + 2.3, Z(v + 5.2), 0.1, 4.6, 1, 10); wall(u, v + 5.2, 0.3, 0.3); }
      for (const u of doors) for (const s of [-1, 1]) { box(plain, 0x5a3a24, X(u + s * 2.05), y + 2, Z(v + 0.4), 0.18, 4.2, 2.6); box(plain, 0x5a3a24, X(u + s * 1.95), y + 1.6, Z(v - 1.9), 0.08, 3.2, 1.7); box(lit, 0x7f8f92, X(u + s * 1.95), y + 2, Z(v - 1.9), 0.1, 1.8, 1.2); }
    },
    // The street.
    () => {
      floorOf(paving, 0xffffff, X(24), X(100), Z(35.4), Z(50), FLOOR, 0.7); box(plain, 0xb5ad9d, X(62), FLOOR - 0.3, Z(50.1), 76, 0.62, 0.3); floorOf(tarmac, 0xffffff, X(-3), X(127), Z(50.2), Z(63.8), FLOOR - 0.15, 0.6); for (let i = 0; i < 16; i++) box(plain, 0xd9d6cb, X(4 + i * 8), FLOOR - 0.14, Z(57), 3, 0.02, 0.16); floorOf(paving, 0xffffff, X(-3), X(127), Z(63.7), Z(70.3), FLOOR, 0.7);
      for (let i = 0; i < 2; i++) terrace(X(30 + i * 60), FLOOR, Z(74), PI, 6, fronts, { high: 11, deep: 9 }); terrace(X(8), FLOOR, Z(37), 0, 5, fronts, { high: 11, deep: 10 }); terrace(X(113), FLOOR, Z(37), 0, 6, fronts, { high: 11, deep: 10 });
      // Shops under the houses across the way.
      const shops = [["CROSS KEYS CAFÉ", "#6e2b25"], ["A. PENROSE · HATS", "#23493a"], ["LUGGAGE REPAIRED", "#2b3f66"], ["THE PORTER’S REST", "#4a3320"], ["TOBACCO", "#33302c"], ["FLOWERS", "#5b6d3c"]];
      shops.forEach(([t, f], i) => { const u = 12 + i * 18, e = spot(u, 69.4, PI); e.box(plain, 0x2a2a2a, 0, 1.7, 0, 8.6, 3.4, 0.2); e.box(lit, 0xd9b777, -1.6, 1.7, 0.12, 4.6, 2.2, 0.05); e.box(plain, 0x3a2a1e, 2.6, 1.4, 0.14, 1.3, 2.7, 0.08); e.plane(board(t, 8.4, 0.9, { field: f, font: "bold 40px Georgia" }), 0xffffff, 0, 3.7, 0.24, 8.4, 0.9); });
      put("london-bus", 84, 53.4, -PI / 2, 1, -0.14); put("london-taxi", 44, 52.2, PI / 2, 1, -0.14); put("london-taxi", 51, 52.2, PI / 2, 1, -0.14); put("london-taxi", 27, 60.6, -PI / 2, 1, -0.14);
      put("phone-box", 40.5, 47.6, PI); put("phone-box", 41.7, 47.6, PI); put("post-box", 73.2, 48.4, 0); for (const u of [33, 47, 62, 77, 90]) put("platform-lamp", u, 49.2); put("platform-bench", 55, 48.4, 0); put("platform-bench", 67.5, 48.4, 0); put("luggage-cart", 65, 40.6, 1.2, 1, 0, 3); put("suitcases", 43.4, 48.6, 0.2);
    },
    // ---- Platform Nine and Three-Quarters
    () => {
      const { west, east, north, south } = WIZARD, back = 1.4, edge = -1.86, high = 7.2;
      floorOf(paving, 0xe6dcc6, X(west), X(edge), Z(north), Z(south), FLOOR, 1.7); floorOf(paving, 0xe6dcc6, X(edge), X(east), Z(back), Z(south), FLOOR, 1.7);
      box(plain, 0xe2d9bf, X(edge - 0.2), FLOOR + 0.006, Z((north + back) / 2), 0.4, 0.02, back - north); box(stock, 0xd8c9ab, X(3), FLOOR - 0.8, Z(back), 9.7, 1.6, 0.3);
      box(ballast, 0xffffff, X(0), BED - 0.1, Z((north + back) / 2), 3.7, 0.2, back - north); box(cobbles, 0xa39a89, X(4.9), BED - 0.1, Z((north + back) / 2), 6.2, 0.3, back - north); for (const x of [-0.9, 0.9]) { box(plain, 0x423637, X(x), BED + 0.32, Z((north + back) / 2), 0.13, 0.3, back - north); box(plain, 0x887f75, X(x), BED + 0.49, Z((north + back) / 2), 0.16, 0.05, back - north); } for (let v = north; v < back; v += 0.85) box(plain, 0x412c25, X(0), BED + 0.14, Z(v), 3, 0.18, 0.31);
      DRAW["buffer-stop"](spot(0, 0.5, 0, BED + 0.5)); for (let k = 0; k < 23; k++) box(plain, IRON, X(edge + k * 0.44), FLOOR + 0.45, Z(back + 0.1), 0.05, 0.95, 0.05); box(plain, IRON, X(3), FLOOR + 0.95, Z(back + 0.1), 9.8, 0.08, 0.08);
      sideWall(west, north, south, 1, high); sideWall(east, north, south, -1, high);
      // The far wall, and the arch you step out of.
      box(stock, 0xe6d8bc, X((west + east) / 2), FLOOR + 9, Z(south + 0.5), east - west + 1, 21, 1); wall(-3, south + 0.5, 24, 0.9);
      for (let k = 0; k < 13; k++) { const a = ((k + 0.5) * PI) / 13; box(redbrick, 0xffffff, X(-6) + 1.5 * cos(a), FLOOR + 2.7 + 1.5 * sin(a), Z(south - 0.1), 0.6, 0.4, 0.3, 0, 0, a); } for (const s of [-1, 1]) box(redbrick, 0xffffff, X(-6 + s * 1.5), FLOOR + 1.35, Z(south - 0.1), 0.6, 2.7, 0.3); box(stock, 0xa8977a, X(-6), FLOOR + 1.9, Z(south - 0.02), 2.7, 3.8, 0.08);
      sign("9¾", -6, 5.6, south - 0.04, PI, 1.9, 1.3, { field: "#7d1f1a", ink: "#f4e3ae", font: "bold 190px Georgia" });
      flush(true, all); vault(all, (west + east) / 2, 11, north, south, high); fan(-3, 11, north, high);
      hang("Platform\nNine and Three-Quarters", -7.4, 4.5, -6, 4.6, 1.25, { field: "#7d1f1a", ink: "#f4e3ae", font: "bold 40px Georgia" }, 9); hang("Hogwarts Express · 11 o’clock", -7.4, 4.4, -46, 4.8, 0.7, { field: "#7d1f1a", ink: "#f4e3ae", font: "bold 32px Georgia" }, 9);
      for (let v = -98; v < 0; v += 14) { put("iron-column", -11.4, v, 0, 1, 0, high - 0.4); put("platform-lamp", -7.4, v + 7, PI / 2); if (v % 4) put("platform-bench", -12.5, v + 7, PI / 2); }
      ticks.push(clockFace(all, X(-1), FLOOR + 6.4, Z(south - 0.12), PI, 0.95));
      // Everything a first-year has been told to bring.
      put("trunk", -11.8, -10.5, 1.45); put("owlcage", -11.8, -10.5, 1.2, 1, 0.5); put("suitcases", -9.8, -20.4, 0.5); put("trunk", -4.4, -31.5, 0.2, 0.95); put("suitcases", -5.7, -31.2, 1.1, 0.9); put("owlcage", -9.4, 7.5, 2, 1); put("suitcases", -11.4, -52.4, 1.8); put("trunk", -11.6, -66, 1.5); put("owlcage", -11.4, -64.7, 0.4); put("suitcases", 3.2, 11.6, 2.6);
      put("luggage-cart", -8.6, 6, 2.6, 1, 0, 0); put("luggage-cart", -10.2, -34, 0.4, 1, 0, 1); put("luggage-cart", -4.8, -12.6, 2.9, 1, 0, 2); put("trolley", 1.4, 5.6, PI);
    },
    // ---- trains that go to ordinary places
    () => {
      for (let i = 0; i < 4; i++) coach(easel(X(52), BED, Z(-10.6 - i * 20.6)), i ? (i === 3 ? -1 : 0) : 1); flush(true, all);
      local = new T.Group(); for (let i = 0; i < 4; i++) coach(easel(X(68), BED, Z(-10.6 - i * 20.6)), i ? (i === 3 ? -1 : 0) : 1); flush(true, local); all.add(local);
      warp(...WARP, "Straight at the wall  ·  Platform Nine and Three-Quarters", "Back among the Muggles");
      barriers.push((x, y, z, r) => z > END - 200 && !walkable(x, z, r));
    },
  ];
  let made = 0;
  return {
    // The next step of the building. False when nothing is left.
    build() { if (made === STEPS.length) return false; seeded(8100 + made, () => { STEPS[made++](); flush(true, all); }); return true; },
    update(dt, p) {
      const near = p.z > END - 1100; all.visible = near; if (!near) return;
      for (const t of ticks) t(p.hour);
      if (p.z < END - 260) return;
      models.update(p); people.update(dt, p);
      // The ten-past goes, and by and by comes back.
      if (local) { const t = clock.value % 170, away = t < 60 ? 0 : t < 84 ? (t - 60) ** 2 * 0.55 : t < 118 ? 320 : t < 142 ? (142 - t) ** 2 * 0.55 : 0; local.position.z = -away; local.visible = away < 235; }
    },
    calls: people.calls,
  };
}
