// The inside of the Leaky Cauldron, and of the shops of Diagon Alley and Knockturn Alley.
// Rooms like those of Hogsmeade, in two rows of their own.
import * as T from "three";
import { PALE, WARM } from "./Room";
import { drum, flat } from "./Frame";
import { armchair, bookcase, candles, chair, chandelier, rug, solidAt } from "./Props";
import { warp } from "./Doorway";
import { post } from "./Staff";
import { creature } from "../creatures";
import { parts } from "./Served";
import { towards, watcher } from "./Watcher";
import { ALLEY, PUB, YARD, Z as street, alleyGround } from "../world/AlleyLand";
import { doors } from "../world/AlleyLots";
import { birdcage } from "../world/Alley";
import { Y, chance, counter, floating, framed, frogs, goods, hearth, lantern, one, premises, put, shelves, stock, tape, tone, writing } from "./Shops";

const { sin, cos, PI, abs, min, max, hypot } = Math, V = (x, y, z) => new T.Vector3(x, y, z), IRON = 0x2a2626, BRASS = 0xb98a34;
export const list = [];
const space = (i) => (i < 10 ? [-415 + 24 * i, -214] : [-415 + 24 * (i - 10), -188]);
const shop = (id, title, place, W, D, H, o) => Object.assign(premises(id, place, W, D, H, { ...o, title, at: space(list.length), list }), { diagon: true });
// Owls and cats that sit about. `spots`: [x, y, z, yaw, size].
function birds(r, spots) {
  const box = new T.Group(); r.extras.push(box);
  spots.forEach(([x, y, z, yaw, s], i) => { const o = creature(box, "owl", s, i * 1.9); o.range = 30; o.root.position.set(x, y, z); o.root.rotation.y = yaw; });
  r.updates.push((dt, p, t) => { if (t % 1 < dt) box.traverse((o) => o.layers.enable(1)); });
}
// What the bar has to be stretched by for its top to be at elbow height.
const BAR = 1.34;
const loose = (r, draw) => { const g = new T.Group(); draw(g); r.extras.push(g); return g; };
const lit = (colour, extra) => new T.MeshStandardMaterial({ color: colour, roughness: 0.5, ...extra });
const cauldron = (m, s = 1) => m.at(0, 0, 0, 0, () => m.stand("cauldron"), s);
// A snowy owl with opinions: its head goes round after whoever comes in.
function snowy(r, x, y, z, yaw) {
  let state = 0, watch; const o = { x, z };
  r.updates.push((dt, p) => { if (!state) { state = 1; parts("snowy-owl", r).then(({ levels: [g], near }) => { const mesh = new T.Mesh(g, near); mesh.layers.enable(1); mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.name = "snowy owl"; watch = watcher(mesh, { neck: [0.4, 0.45, 0.02], turn: 1.5, nod: 0.25 }); r.extras.push(mesh); r.group.add(mesh); }).catch((e) => { state = 0; console.warn("Not served", e); }); } watch?.(dt, towards(o, yaw, p, 9)); });
}
let hung = 0; const cage = (m, s = 1) => (hung % 5 === 3 ? (hung++, m.at(0, 0, 0, hung, () => m.stand("iron-cage"), 0.92 * s)) : hung++ % 5 ? m.at(0, 0, 0, 0, () => birdcage(m, 0.24), s) : m.at(0, 0, 0, 0, () => m.stand("owlcage"), s));

// ---- The Leaky Cauldron --------------------------------------------------
// Dark, low and shabby. In from London at the south, out to the yard at the north.
function pub() {
  const r = shop("pub", "The Leaky Cauldron", "The Leaky Cauldron", 6.6, 5.8, 3.5, { door: -2.6, win: 2.6, wide: 2.6, north: -2, walls: ["plain", 0xc8a878], dado: 0xb08a6c, beams: 0x7a5f4a, ceiling: 0xa88a68, floor: ["planks", 0xb09a88], gloom: [0.15, 0.108, 0.066], light: 5 }), { m, u, v } = r;
  for (const z of [-3.1, -0.5]) m.at(u(-4.1), Y, v(z), PI / 2, () => m.stand("pub-bar"), V(1, BAR, 0.9)); solidAt(u(-4.1), Y, v(-1.8), 5.2, 1.1, 0.86, PI / 2);
  // A larder of pickles, for whoever dares to order food.
  m.at(u(-4.5), Y, v(-5.52), 0, () => m.stand("pantry")); solidAt(u(-4.5), Y, v(-5.52), 1.44, 2.2, 0.5);
  m.at(u(-6.38), Y + 0.9, v(-1.8), PI / 2, () => shelves(m, 5.2, 2.1, 5, stock(["bottle", 0.13], [["bottle", 0.13], ["butterbeer", 0.17]], ["bottle", 0.12], [["jar", 0.22, 0x5a4030], ["bottle", 0.13]], ["bottle", 0.13]), { d: 0.32 }));
  m.at(u(-6.3), Y, v(-1.8), PI / 2, () => m.box("panel", 0xb08a6c, 0, 0.45, 0, 5.2, 0.9, 0.55));
  for (const z of [-3.9, -3.1]) m.at(u(-4.15), Y + 1.07, v(z), PI / 2, () => put(m, "cask"), 0.82);
  for (const [z, k] of [[-2.3, "butterbeer"], [-2.05, "butterbeer"], [-1.2, "till"], [-0.4, "bottle"], [-0.2, "bottle"], [0.4, "jug"]]) m.at(u(-4.05), Y + 1.07, v(z), PI / 2, () => put(m, k));
  for (const z of [-3.2, -2.2, -1.1, 0]) { m.at(u(-3.2), Y, v(z), z, () => put(m, "stool")); drum(u(-3.2), v(z), 0.2, Y, Y + 0.6); }
  hearth(r, u(6), v(-0.4), -PI / 2, 0.68);
  for (const [z, a] of [[1.1, -2.2], [-2, -1]]) { m.at(u(4.3), Y, v(z), a, () => armchair(m, 0.92, 0x5a2a20)); solidAt(u(4.3), Y, v(z), 0.85, 1, 0.85, a); }
  // The pot the place is named for, in the hearth corner, dripping.
  m.at(u(5.6), Y, v(2.4), 0.4, () => cauldron(m, 1.25)); drum(u(5.6), v(2.4), 0.55, Y, Y + 1); m.at(u(5.1), Y + 0.004, v(2.8), 0, () => m.lathe("gilt", 0x2a3a26, 0, 0, 0, [[0.36, 0], [0.3, 0.006], [0, 0.008]], 16));
  const T_ = [[1.5, -3, [[320, 0.7], [323, 3.4]]], [1.6, -0.3, [[326, 1.4], [329, 3.9], [null, 5.4]]], [3.4, 3.6, [[332, 2.4], [null, 4.6]]], [0.4, 2.7, [[335, 0.2], [338, 2.5]]], [-5, 3.4, [[341, 1.2]]]];
  T_.forEach(([x, z, who], i) => {
    m.at(u(x), Y, v(z), i, () => put(m, "round", 0.56)); drum(u(x), v(z), 0.5, Y, Y + 0.8); r.candle(u(x), Y + 1.1, v(z)); m.tube("gilt", BRASS, u(x), Y + 0.77, v(z), 0.055, 0.015, 10);
    who.forEach(([id, a], k) => { r.guest(id, u(x), v(z), a, 0.94, ["Slytherin", "Ravenclaw", "Hufflepuff"][(i + k) % 3]); if (id !== null) m.at(u(x) + sin(a + 0.3) * 0.36, Y + 0.77, v(z) + cos(a + 0.3) * 0.36, a, () => put(m, k ? "teacup" : "butterbeer")); });
    if (i % 2) m.at(u(x) - 0.12, Y + 0.77, v(z) + 0.1, i, () => m.stand("platter"), 0.7);
  });
  // Stairs up to the rooms, a chessboard, hats, and trunks of somebody who is stopping the night.
  for (let i = 0; i < 9; i++) m.box("oak", 0xc8a484, u(2.4 + i * 0.28), Y + 0.13 + i * 0.27, v(-5.2), 0.31, 0.07, 1.1).box("oak", 0x9a7a60, u(2.27 + i * 0.28), Y + i * 0.27, v(-5.2), 0.03, 0.27, 1.1); m.slab("panel", 0xa07c60, u(2.25), u(4.9), Y, Y + 1.5, v(-4.66), v(-4.62)); solidAt(u(3.55), Y, v(-5.2), 2.7, 3, 1.15); m.beam("oak", 0x6a4c38, [u(2.2), Y + 1, v(-4.62)], [u(4.9), Y + 3.4, v(-4.62)], 0.08);
  m.at(u(5.6), Y, v(-3.6), 0.4, () => m.stand("suitcases")); solidAt(u(5.6), Y, v(-3.6), 0.8, 1, 0.8); m.at(u(-1), Y, v(5), 2.6, () => m.stand("hatstand")); drum(u(-1), v(5), 0.25, Y, Y + 1.8);
  m.at(u(1.6), Y, v(0.6), 0, () => rug(m, 4, 3, 0x4a1f1a, 0x7a5a2a));
  m.at(u(-2), Y, v(-5), 0, () => rug(m, 1, 0.7, 0x5a4630, 0x3a2c1e));
  for (const [x, z, k] of [[-0.8, -1.6, 7], [-4.8, -0.3, 5], [-4.8, -3.2, 5], [3.2, -3.2, 5], [2.6, 2, 6]]) lantern(r, u(x), Y + 2.35, v(z), 1, k);
  // A spoon that stirs with nobody at it.
  const spoon = loose(r, (g) => { const a = new T.Mesh(new T.CylinderGeometry(0.016, 0.022, 0.8, 7), lit(0xb08a60)); a.position.y = 0.36; g.add(a); }); r.updates.push((dt, p, t) => { spoon.position.set(u(5.6) + 0.14 * sin(t * 1.5), Y + 0.62, v(2.4) + 0.14 * cos(t * 1.5)); spoon.rotation.set(0.24 * cos(t * 1.5), 0, -0.24 * sin(t * 1.5)); });
  post(r, "tom", { x: u(-5.2), y: Y, z: v(-1.6), yaw: PI / 2, reach: 3.4 });
  r.drinks = true; r.back = [u(-2), r.z0 + 0.62];
}
// ---- Ollivanders ---------------------------------------------------------
// Thousands of narrow boxes, right up to the ceiling, and a single spindly chair.
function ollivanders() {
  const r = shop("ollivander", "Ollivanders", "Ollivanders: Makers of Fine Wands since 382 B.C.", 3.8, 5.2, 4.8, { door: -1.6, win: 1.2, wide: 2, studs: false, walls: ["plain", 0x9a8468], floor: ["planks", 0xa8917c], beams: 0x6a5444, ceiling: 0x8a745c, gloom: [0.12, 0.09, 0.06], light: 6 }), { m, u, v } = r;
  const INK = [0x5a2a24, 0x2f4438, 0x3a3450, 0x6a5030, 0x7a6a54, 0x26303c, 0x4a3a2c, 0x5c1f30];
  const wall = (x, z, yaw, w) => m.at(u(x), Y, v(z), yaw, () => {
    m.box("oak", 0x8a6c54, 0, 2.3, -0.2, w, 4.6, 0.04); for (const e of [-1, 1]) m.box("oak", 0xb08c70, e * (w / 2 - 0.03), 2.3, 0, 0.06, 4.6, 0.42); for (let j = 0; j < 9; j++) m.box("oak", 0xb08c70, 0, 0.12 + j * 0.51, 0, w - 0.1, 0.035, 0.42);
    // Stacks of boxes, end on, not one of them square to the next.
    for (let j = 0; j < 9; j++) for (let a = -w / 2 + 0.12; a < w / 2 - 0.12; a += 0.118) { const n = 4 + Math.floor(chance(0, 6)); for (let k = 0; k < n; k++) m.box("cloth", one(INK), a + chance(-0.006, 0.006), 0.162 + j * 0.51 + k * 0.047, 0.03 + chance(-0.03, 0.05), 0.105, 0.042, 0.34, "b"); }
  });
  wall(0, -4.96, 0, 7.4); solidAt(u(0), Y, v(-5), 7.6, 4, 0.5); for (const z of [-3.2, -0.4]) { wall(-3.56, z, PI / 2, 2.7); wall(3.56, z, -PI / 2, 2.7); } solidAt(u(-3.6), Y, v(-1.8), 0.5, 4, 5.6); solidAt(u(3.6), Y, v(-1.8), 0.5, 4, 5.6);
  counter(r, u(0.4), v(-2.6), 0, 3.6, 0.7);
  for (const [x, k] of [[-0.9, "scales"], [1.9, "till"], [1.4, "books"]]) m.at(u(x), Y + 1.07, v(-2.6), 0, () => put(m, k));
  // Wands out of their boxes, and a heap of those that did not choose anybody.
  for (let i = 0; i < 5; i++) m.at(u(-0.4 + i * 0.36), Y + 1.07, v(-2.5), chance(-0.4, 0.4), () => { m.box("cloth", one(INK), 0, 0.02, 0, 0.1, 0.04, 0.36).box("cloth", 0x8a1f34, 0, 0.042, 0, 0.08, 0.004, 0.34).beam("oak", one([0xb8885c, 0x6a4430, 0xd0a878, 0x3a2a22]), [0, 0.056, -0.15], [0, 0.056, 0.15], 0.014); });
  for (let i = 0; i < 34; i++) m.at(u(2.5 + chance(-0.5, 0.5)), Y + 0.03 + (i % 7) * 0.045, v(-1.4 + chance(-0.4, 0.4)), chance(0, 6), () => m.box("cloth", one(INK), 0, 0, 0, 0.105, 0.042, 0.36)); solidAt(u(2.5), Y, v(-1.4), 0.9, 0.4, 0.8);
  m.at(u(-2.3), Y, v(2.2), 1.9, () => chair(m, 1.05, [0x6a4a34, 0.7])); solidAt(u(-2.3), Y, v(2.2), 0.45, 0.9, 0.45);
  // The ladder that runs on a rail.
  m.at(u(-2.2), Y, v(-4.12), 0, () => m.stand("ladder"), 1.14, -0.15);
  // The one wand in the window, on its faded purple cushion.
  m.at(u(1.2), Y + 0.88, v(5.4), PI, () => m.box("cloth", 0x5a3a64, 0, 0.05, 0, 0.5, 0.1, 0.3).beam("oak", 0x9a6a40, [-0.17, 0.11, 0.03], [0.17, 0.11, -0.03], 0.014));
  for (let i = 0; i < 60; i++) m.at(u(chance(-3.4, 3.4)), Y + 0.003, v(chance(-4.6, 4.8)), chance(0, 6), () => m.box("cloth", 0x6a5c4a, 0, 0, 0, chance(0.1, 0.4), 0.003, chance(0.06, 0.2), "d"));
  lantern(r, u(-0.8), Y + 2.7, v(-1.6), 2, 8, PALE); lantern(r, u(1.6), Y + 2.7, v(-3.4), 2, 6); lantern(r, u(0), Y + 2.7, v(2), 2, 6); candles(r, u(-3.1), Y, v(3.9), 0.5);
  // The wand chooses the wizard: step up to the counter, and one box after another comes down to be tried.
  const wands = [], N = 5, cloth = INK.map((c) => lit(c)), wood = lit(0xc09058), spark = new T.InstancedMesh(new T.IcosahedronGeometry(0.03, 0), new T.MeshBasicMaterial({ color: 0xffd070 }), 60), at = new T.Object3D(); spark.frustumCulled = false; spark.visible = false; r.extras.push(spark);
  for (let i = 0; i < N; i++) wands.push(loose(r, (g) => { const a = new T.Mesh(new T.BoxGeometry(0.105, 0.042, 0.36), cloth[i]), b = new T.Mesh(new T.CylinderGeometry(0.004, 0.009, 0.32, 7).rotateX(PI / 2), wood); b.position.y = 0.05; g.add(a, b); g.visible = false; g.stick = b; }));
  const SAYS = ["“Beechwood and dragon heartstring. Nine inches. Give it a wave.”", "“No, no. Not at all. Try this one.”", "“Maple and phoenix feather. Seven inches, whippy. No …”", "“Ebony and unicorn hair. Tricky customer, eh? Not to worry.”", "“Holly and phoenix feather, eleven inches, nice and supple …”"], HOLLOW = "“Curious … very curious. The wand chooses the wizard.”";
  let trial = -1, start = 0, done = -99, told = -1;
  r.updates.push((dt, p, t) => {
    const x = u(0.4), z = v(-1.9), d = hypot(p.x - x, p.z - z - 0.3); if (trial < 0 && d < 1.7 && (done < 0 || t - done > 60)) { trial = 0; start = t; told = -1; } if (trial >= 0 && d > 4) { trial = -1; done = t - 45; }
    const k = trial < 0 ? -1 : (t - start) / 4.6, n = Math.floor(k); if (n > told && trial >= 0 && n < N) { told = n; r.say = "Mr Ollivander  ·  " + SAYS[n]; } if (trial >= 0 && k > N + 0.15 && told < N) { told = N; r.say = "Mr Ollivander  ·  " + HOLLOW; } if (k > N + 1.6) { trial = -1; done = t; }
    wands.forEach((g, i) => {
      const f = k - i, on = trial >= 0 && f > 0 && (i === N - 1 ? f < 2.6 : f < 1); g.visible = on; if (!on) return;
      // Down off the shelf, a turn in front of the visitor, and away again on to the heap.
      const down = min(1, f / 0.3), away = i === N - 1 ? 0 : max(0, (f - 0.72) / 0.28), e = down * down * (3 - 2 * down), a = away * away, from = V(u(-2.6 + i * 1.3), Y + 3 + (i % 3) * 0.5, v(-4.6)), hold = V(p.x * 0.35 + x * 0.65, Y + 1.38, z + 0.05), heap = V(u(2.5), Y + 0.4, v(-1.4)); g.position.lerpVectors(from, hold, e).lerp(heap, a); g.position.y += 0.5 * sin(PI * e) + 0.4 * sin(PI * min(1, away)); g.rotation.set(0.2 * sin(t * 3 + i), t * (i === N - 1 ? 0.7 : 1.4), 0.4 * a); g.stick.position.y = 0.05 + 0.12 * min(1, max(0, (f - 0.3) * 6)) * (1 - min(1, away * 2));
    });
    // Red and gold sparks when it is the right one.
    const f = k - (N - 1) - 0.45; spark.visible = trial >= 0 && f > 0 && f < 2; if (spark.visible) { for (let i = 0; i < 60; i++) { const q = (f * 0.9 + i / 60) % 1, a = i * 2.4 + f * 2, R = 0.15 + q * 0.9; at.position.set(p.x * 0.35 + x * 0.65 + sin(a) * R, Y + 1.5 + q * 1.1 - q * q * 0.8 + 0.1 * sin(i), z + cos(a) * R); at.scale.setScalar((1 - q) * 1.2); at.updateMatrix(); spark.setMatrixAt(i, at.matrix); } spark.instanceMatrix.needsUpdate = true; }
  });
  r.lamp(u(0.4), Y + 2, v(-1.4), 4); post(r, "ollivander", { x: u(0.4), y: Y, z: v(-3.5), yaw: 0, reach: 3.2 });
}
// ---- Flourish and Blotts -------------------------------------------------
function flourish() {
  const r = shop("flourish", "Flourish & Blotts", "Flourish & Blotts", 6, 5.4, 5.4, { door: -2.2, win: 2, wide: 3.2, dado: 0xffe0c4, walls: ["plain", 0xe8d8b8], gloom: [0.19, 0.14, 0.09], light: 9 }), { m, u, v } = r;
  for (const x of [-4.6, -1.55, 1.55, 4.6]) m.at(u(x), Y, v(-5.16), 0, () => bookcase(m, 2.9, 4.6)); solidAt(u(0), Y, v(-5.2), 12, 4, 0.5);
  for (const z of [-3.2, -0.2]) for (const e of [-1, 1]) m.at(u(e * 5.76), Y, v(z), -e * PI / 2, () => bookcase(m, 2.9, 4.2)); for (const e of [-1, 1]) solidAt(u(e * 5.8), Y, v(-1.7), 0.5, 4, 6.2);
  for (const [x, z] of [[-2.4, -1.4], [2.2, -2.2]]) { m.at(u(x), Y, v(z), PI / 2, () => { m.at(0, 0, 0.22, 0, () => bookcase(m, 2.4, 2.2)).at(0, 0, -0.22, PI, () => bookcase(m, 2.4, 2.2)); }); solidAt(u(x), Y, v(z), 0.95, 2.2, 2.5); }
  counter(r, u(3.6), v(1.7), -PI / 2, 2.4, 0.7); for (const [z, k] of [[0.9, "books"], [1.7, "till"], [2.4, "spellbook"]]) m.at(u(3.6), Y + 1.07, v(z), -PI / 2, () => put(m, k));
  // Paving stones bound in leather, postage stamps in silk, and stacks of them wherever there was room.
  const heap = (x, z, n) => { if (n > 3) { m.at(u(x), Y, v(z), x * 2 + z, () => m.stand("book-pile"), n * 0.22); solidAt(u(x), Y, v(z), 0.6, n * 0.2, 0.6); return; } for (let i = 0; i < n; i++) m.at(u(x), Y + i * 0.22, v(z), i * 0.7 + x, () => put(m, "books"), 1.15); solidAt(u(x), Y, v(z), 0.45, n * 0.22, 0.45); };
  heap(-4.7, 2.2, 5); heap(-4.1, 2.7, 3); heap(-4.9, 3.1, 6); heap(0.2, -3.9, 4); heap(5, 3.9, 5); heap(0.5, 0.2, 3); heap(4.4, -3.8, 5);
  m.at(u(-1), Y, v(2.4), 0, () => { put(m, "round", 0.72); for (let i = 0; i < 6; i++) m.at(sin(i) * 0.42, 0.77, cos(i) * 0.42, i, () => put(m, i % 2 ? "books" : "spellbook"), 0.9); m.at(0, 0.77, 0, 0.3, () => put(m, "books"), 1.3); }); drum(u(-1), v(2.4), 0.66, Y, Y + 0.9);
  m.at(u(1.2), Y, v(-4.1), 0, () => m.stand("ladder"), 1.16, -0.2);
  // The Monster Book, caged, and books that cannot keep still.
  m.at(u(5), Y, v(2.9), 0, () => m.stand("cage"), 1.1); drum(u(5), v(2.9), 0.4, Y, Y + 1); m.at(u(5), Y + 0.18, v(2.9), 0.6, () => m.stand("biter"), 1.4);
  const flock = []; for (let i = 0; i < 7; i++) flock.push(loose(r, (g) => { const cover = lit(one([0x7a1f24, 0x1f4a3a, 0x24366e, 0x6b4420]), { side: T.DoubleSide }), page = lit(0xeadcb8, { side: T.DoubleSide }); g.wings = [-1, 1].map((e) => { const w = new T.Group(); for (const [mat, y, s] of [[cover, 0, 1], [page, 0.012, 0.92]]) { const q = new T.Mesh(new T.PlaneGeometry(0.17 * s, 0.24 * s).rotateX(-PI / 2), mat); q.position.set(e * 0.085, y, 0); w.add(q); } g.add(w); return w; }); }));
  r.updates.push((dt, p, t) => flock.forEach((g, i) => { const a = t * 0.3 * (i % 2 ? 1 : -1) + i * 0.9, R = 1.6 + 0.5 * sin(i * 3); g.position.set(u(-0.2) + sin(a) * R * 1.5, Y + 3.1 + 0.4 * sin(t * 0.7 + i * 2) + i * 0.07, v(0) + cos(a) * R); g.rotation.y = a + (i % 2 ? PI / 2 : -PI / 2); const f = 0.35 + 0.55 * sin(t * 7 + i); g.wings[0].rotation.z = -f; g.wings[1].rotation.z = f; }));
  chandelier(r, u(0), Y + 3.7, v(0.4), 0.9, 1.6, 10); lantern(r, u(-3.9), Y + 2.9, v(-3), 2.4, 7); lantern(r, u(3.9), Y + 2.9, v(-2), 2.4, 7); lantern(r, u(0.2), Y + 2.9, v(-3.4), 2.4, 6); lantern(r, u(-3.6), Y + 2.7, v(2.6), 2.6, 6);
  m.at(u(-0.2), Y, v(1.2), 0, () => rug(m, 5.4, 4, 0x5a1a20, BRASS));
  r.shopper(350, u(-4.6), v(-1.4), -PI / 2, "Ravenclaw"); r.shopper(353, u(-0.6), v(-4.1), PI, "Gryffindor"); r.shopper(356, u(4.6), v(-1.2), PI / 2, "Hufflepuff");
  post(r, "blotts", { x: u(4.6), y: Y, z: v(1.6), yaw: -PI / 2, reach: 3.2 });
}
// ---- Madam Malkin's ------------------------------------------------------
function malkins() {
  const r = shop("malkin", "Madam Malkin’s", "Madam Malkin’s Robes for All Occasions", 5, 4.4, 3.9, { door: 1.8, win: -1.5, wide: 3, painted: true, dado: 0x8a6a9a, walls: ["plain", 0xe4d0dc], floor: ["planks", 0xfff0e4], beams: 0xe8d0c0, ceiling: 0xe8dcd4, gloom: [0.23, 0.18, 0.15], light: 9 }), { m, u, v } = r;
  const rolls = stock(["cloth", 0.17], ["cloth", 0.17], [["hat", 0.46]], ["cloth", 0.17], ["cloth", 0.17]);
  for (const x of [-3.7, -1.3]) m.at(u(x), Y, v(-4.16), 0, () => shelves(m, 2.3, 2.8, 5, rolls, { d: 0.42 })); solidAt(u(-2.5), Y, v(-4.2), 4.9, 2.7, 0.5);
  // School robes, all black, all alike, on two rails.
  for (const e of [-1, 1]) { const x = e < 0 ? -4.55 : 4.55, z0 = -2.4, z1 = e < 0 ? 2.4 : 0.4; m.beam("gilt", BRASS, [u(x), Y + 1.95, v(z0)], [u(x), Y + 1.95, v(z1)], 0.04); for (const z of [z0, z1]) m.beam("gilt", BRASS, [u(x), Y + 1.95, v(z)], [u(x + e * 0.45), Y + 1.95, v(z)], 0.03); for (let z = z0 + 0.12; z < z1 - 0.05; z += 0.17) m.at(u(x), Y + 1.9, v(z), chance(-0.1, 0.1), () => { const c = e < 0 ? one([0x201e26, 0x26242c, 0x1c1c22]) : one([0x4a1d5c, 0x174a3c, 0x5c1c26, 0x1d2f55, 0x6a4a1c]); for (const s of [-1, 1]) m.poly("cloth", c, [V(s * 0.04, 0, 0), V(s * 0.25, -0.12, 0.02), V(s * 0.34, -1.45, 0.05), V(0, -1.5, 0.06)], V(0, 0, 1)).poly("cloth", c, [V(s * 0.04, 0, -0.03), V(s * 0.25, -0.12, -0.03), V(s * 0.34, -1.45, -0.05), V(0, -1.5, -0.06)], V(0, 0, -1)); }); solidAt(u(x), Y, v((z0 + z1) / 2), 0.7, 2, z1 - z0); }
  counter(r, u(1.9), v(-2.7), 0, 3, 0.75, 0x7a5a8a); for (const [x, k] of [[0.9, "cloth"], [1.8, "till"], [2.7, "cloth"]]) m.at(u(x), Y + 1.07, v(-2.7), 0, () => put(m, k));
  // Footstools for standing on while the hem goes up, one of them taken.
  for (const x of [-1.6, 0.2]) { m.tube("cloth", 0x6a3a7a, u(x), Y, v(-0.6), 0.42, 0.24, 16); drum(u(x), v(-0.6), 0.4, Y, Y + 0.24); } m.at(u(-0.7), Y, v(-2), 0, () => { for (const e of [-1, 0, 1]) m.at(e * 0.86, 1.25, e * e * 0.18, -e * 0.42, () => m.box("gilt", BRASS, 0, 0, 0, 0.84, 2.2, 0.07).box("gilt", 0xb8c8d0, 0, 0, 0.03, 0.72, 2.06, 0.05)); }); solidAt(u(-0.7), Y, v(-2), 2.5, 2.2, 0.3);
  tape(r, u(-1.6), Y + 1.4, v(-0.6)); r.sit.push({ id: 362, house: "Gryffindor", x: u(-1.6), y: Y + 0.24, z: v(-0.6), yaw: 0.2, stand: true });
  for (const [x, z, c] of [[-2.9, 2.6, 0x4a1d5c], [-1.9, 3, 0x174a3c], [-0.9, 2.7, 0x7a1c28]]) { m.at(u(x), Y, v(z), PI + x * 0.1, () => put(m, "robe", c)); drum(u(x), v(z), 0.28, Y, Y + 1.7); }
  m.at(u(3.4), Y, v(2.9), PI + 0.5, () => armchair(m, 0.95, 0x6a3a7a)); solidAt(u(3.4), Y, v(2.9), 0.9, 1, 0.8, 0.5); m.at(u(-0.4), Y, v(0.6), 0, () => rug(m, 5, 3.4, 0x4a2a5c, BRASS)); m.at(u(4.3), Y, v(-3.7), 1, () => m.stand("hatstand")); drum(u(4.3), v(-3.7), 0.25, Y, Y + 1.8);
  // Pins and scissors at work by themselves.
  const cut = loose(r, (g) => { const steel = lit(0xc0c8cc, { metalness: 0.6, roughness: 0.3 }); g.a = [-1, 1].map((e) => { const o = new T.Group(), b = new T.Mesh(new T.ConeGeometry(0.022, 0.2, 4), steel), h = new T.Mesh(new T.TorusGeometry(0.035, 0.009, 6, 12), steel); b.position.y = 0.1; h.position.set(e * 0.03, -0.07, 0); o.add(b, h); g.add(o); return o; }); }); r.updates.push((dt, p, t) => { cut.position.set(u(0.9) + 0.3 * sin(t * 0.6), Y + 1.35 + 0.05 * sin(t * 2), v(-2.5)); cut.rotation.set(0, 0, -PI / 2); const k = 0.18 + 0.16 * sin(t * 9); cut.a[0].rotation.z = k; cut.a[1].rotation.z = -k; });
  chandelier(r, u(-0.4), Y + 2.65, v(0.4), 0.78, 1.2, 10); lantern(r, u(2), Y + 2.6, v(-2.9), 1.2, 7); lantern(r, u(-2.8), Y + 2.6, v(-2.7), 1.2, 6); lantern(r, u(3), Y + 2.6, v(1.6), 1.2, 6);
  post(r, "malkin", { x: u(0.9), y: Y, z: v(-0.4), yaw: -0.6, reach: 3 });
}
// ---- Eeylops Owl Emporium ------------------------------------------------
// Dim, full of rustling and flickering, jewel-bright eyes.
function eeylops() {
  const r = shop("eeylops", "Eeylops Owl Emporium", "Eeylops Owl Emporium", 4.4, 4.8, 4.2, { door: 1.8, win: -1.3, wide: 2.6, walls: ["plain", 0x8a8a86], dado: 0x8a7060, beams: 0x6a5648, ceiling: 0x6a6058, floor: ["planks", 0xa89888], gloom: [0.1, 0.095, 0.085], light: 4 }), { m, u, v } = r, owls = [];
  const rack = (x, z, yaw, n) => m.at(u(x), Y, v(z), yaw, () => { for (const y of [0.3, 1.3, 2.3]) { m.box("oak", 0xa08468, 0, y - 0.03, 0, n * 0.72, 0.05, 0.6); for (let i = 0; i < n; i++) m.at((i - (n - 1) / 2) * 0.72, y, 0, chance(-0.2, 0.2), () => cage(m, 0.95)); } for (const e of [-1, 1]) m.box("oak", 0x8a6c54, e * n * 0.36, 1.5, 0, 0.06, 3, 0.6); });
  rack(-1.2, -4.4, 0, 6); solidAt(u(-1.2), Y, v(-4.4), 4.5, 3, 0.7); rack(-4, -1, PI / 2, 5); solidAt(u(-4), Y, v(-1), 0.7, 3, 3.8);
  for (const [i, y] of [[0, 1.3], [2, 0.3], [3, 2.3], [5, 1.3]]) owls.push([u(-1.2 + (i - 2.5) * 0.72), Y + y + 0.1, v(-4.4), chance(-0.4, 0.4), 0.55]);
  for (const [i, y] of [[0, 2.3], [2, 1.3], [4, 1.3]]) owls.push([u(-4), Y + y + 0.1, v(-1 - (i - 2) * 0.72), PI / 2, 0.55]);
  for (const [x, z] of [[-1.7, 0.4], [0.2, -1.4], [3.4, 1.8]]) { m.at(u(x), Y, v(z), x, () => put(m, "perch"), 1.4); drum(u(x), v(z), 0.3, Y, Y + 1.4); owls.push([u(x), Y + 1.33, v(z), x + 1, 0.95]); }
  birds(r, owls);
  counter(r, u(2.6), v(-2.4), 0, 2.8, 0.7); for (const [x, k] of [[1.7, "scales"], [2.6, "till"], [3.4, "jar"]]) m.at(u(x), Y + 1.07, v(-2.4), 0, () => put(m, k)); m.at(u(3), Y, v(-4.5), 0, () => shelves(m, 2.4, 2.3, 4, stock([["jar", 0.22, 0x8a6a3a], ["carton", 0.21]], [["sack", 0.6, 0x9a7a4a]], ["jar", 0.22], [["carton", 0.21]]))); solidAt(u(3), Y, v(-4.5), 2.4, 2.3, 0.4);
  for (const [x, z] of [[-3.6, 2.9], [-3.1, 3.5]]) { m.at(u(x), Y, v(z), x, () => put(m, "sack", 0xa07840)); drum(u(x), v(z), 0.27, Y, Y + 0.5); } m.at(u(3.6), Y, v(3.4), 0.4, () => m.stand("cage"), 1.2); drum(u(3.6), v(3.4), 0.4, Y, Y + 1);
  for (let i = 0; i < 80; i++) m.at(u(chance(-4, 4)), Y + 0.004, v(chance(-4.2, 4.4)), chance(0, 6), () => (i % 3 ? m.beam("cloth", 0xc0a060, [0, 0, 0], [chance(0.05, 0.16), 0.006, 0], 0.008) : m.poly("cloth", one([0xd8d0c0, 0x8a7a68, 0xb09a80]), [V(0, 0, 0), V(0.03, 0.004, 0.05), V(0, 0.01, 0.15), V(-0.03, 0.004, 0.05)], V(0, 1, 0))));
  // A feather or two always on its way down.
  const fall = Array.from({ length: 6 }, () => loose(r, (g) => { const s = new T.Shape([[0, -0.07], [0.018, -0.01], [0.012, 0.05], [0, 0.07], [-0.012, 0.05], [-0.018, -0.01]].map((q) => new T.Vector2(...q))); g.add(new T.Mesh(new T.ShapeGeometry(s), lit(0xe0d8c8, { side: T.DoubleSide }))); })); r.updates.push((dt, p, t) => fall.forEach((g, i) => { const k = (t * 0.09 + i / 6) % 1, a = t * 1.4 + i * 2; g.position.set(u(-2.4 + i * 1.05) + 0.3 * sin(a), Y + 3.4 * (1 - k), v(-1.6 + (i % 3) * 1.4) + 0.16 * cos(a)); g.rotation.set(-1.2 + 0.5 * sin(a), a * 0.3, 0.7 * cos(a)); }));
  lantern(r, u(-1.4), Y + 2.8, v(-1.8), 1.3, 5); lantern(r, u(2.4), Y + 2.8, v(-1.2), 1.3, 5); lantern(r, u(-1.6), Y + 2.8, v(2.4), 1.3, 4);
  snowy(r, u(2.1), Y + 1.07, v(-2.4), 0.15);
  r.shopper(371, u(-1.9), v(-3.4), PI, "Ravenclaw"); post(r, "eeylop", { x: u(2.4), y: Y, z: v(-3.4), yaw: 0, reach: 3 });
}
// ---- The Magical Menagerie -----------------------------------------------
function menagerie() {
  const r = shop("menagerie", "Magical Menagerie", "The Magical Menagerie", 4.4, 4.6, 3.6, { door: -1.7, win: 1.4, wide: 2.6, walls: ["plain", 0xc8c890], dado: 0x9a8a5a, beams: 0xa08a68, ceiling: 0xc8b890, gloom: [0.17, 0.15, 0.09], light: 7 }), { m, u, v } = r;
  for (const [x, z, yaw, n] of [[0.4, -4.2, 0, 6], [-4, -1.4, PI / 2, 5], [4, -1.8, -PI / 2, 4]]) { m.at(u(x), Y, v(z), yaw, () => { for (const y of [0.1, 0.95, 1.8]) { m.box("oak", 0xc0a078, 0, y - 0.03, 0, n * 0.8, 0.05, 0.62); for (let i = 0; i < n; i++) m.at((i - (n - 1) / 2) * 0.8, y, 0, chance(-0.15, 0.15), () => { const k = (i * 3 + y * 7) % 5 | 0; k < 2 ? m.at(0, 0, 0, 0, () => m.stand("cage"), 0.72) : k === 2 ? cage(m, 0.8) : tank(m, k); }); } for (const e of [-1, 1]) m.box("oak", 0xa08058, e * n * 0.4, 1.25, 0, 0.06, 2.5, 0.62); }); solidAt(u(x), Y, v(z), yaw ? 0.7 : n * 0.8, 2.4, yaw ? n * 0.8 : 0.7); }
  function tank(m, k) { const c = [0x4a7a3a, 0x8a3a2a, 0x3a5a8a][Math.floor(chance(0, 3))]; m.box("cloth", 0x8a7a54, 0, 0.04, 0, 0.6, 0.08, 0.4).box("crystal", 0xffffff, 0, 0.26, 0, 0.6, 0.48, 0.42, "du"); if (k === 3) for (let i = 0; i < 9; i++) m.ball("cloth", c, 0.17 * sin(i * 0.9), 0.1 + i * 0.012, 0.11 * cos(i * 0.9), 0.075, 0.06, 0.075, 7); else for (const x of [-0.14, 0.13]) m.at(x, 0.08, 0.03, x * 3, () => m.stand("toad"), 0.8); }
  counter(r, u(1.9), v(-1.5), 0, 2.6, 0.7); for (const [x, k] of [[1, "jar"], [1.9, "till"], [2.7, "bottle"]]) m.at(u(x), Y + 1.07, v(-1.5), 0, () => put(m, k)); m.at(u(1.4), Y + 1.07, v(-1.42), 0.4, () => m.stand("toad"));
  // Fat puffs of custard and pink fur, humming, bouncing in their pen; and toads that would rather not stay.
  m.at(u(-1.4), Y, v(-0.4), 0, () => { m.box("oak", 0xb89468, 0, 0.35, 0, 1.6, 0.7, 1.1, "u"); m.box("cloth", 0xc8b070, 0, 0.5, 0, 1.5, 0.02, 1); }); solidAt(u(-1.4), Y, v(-0.4), 1.6, 0.8, 1.1);
  const fluff = Array.from({ length: 9 }, (_, i) => loose(r, (g) => { const b = new T.Mesh(new T.IcosahedronGeometry(0.1, 2), lit([0xe8c860, 0xf0a0b8, 0xb890d8][i % 3], { roughness: 1 })), q = b.geometry.attributes.position; for (let k = 0; k < q.count; k++) { const s = 1 + 0.13 * sin(k * 7.1); q.setXYZ(k, q.getX(k) * s, q.getY(k) * s, q.getZ(k) * s); } g.add(b); for (const e of [-1, 1]) { const o = new T.Mesh(new T.SphereGeometry(0.014, 6, 6), lit(0x18120e)); o.position.set(e * 0.035, 0.03, 0.105); g.add(o); } })); r.updates.push((dt, p, t) => fluff.forEach((g, i) => { const h = abs(sin(t * (2.2 + 0.3 * (i % 4)) + i)); g.position.set(u(-1.95 + (i % 3) * 0.55), Y + 0.6 + 0.22 * h, v(-0.72 + Math.floor(i / 3) * 0.32)); g.scale.set(1.05 - 0.1 * h, 0.9 + 0.2 * h, 1.05 - 0.1 * h); g.rotation.y = i + 0.6 * sin(t * 0.7 + i); }));
  for (const [x, z] of [[3.6, 2.4], [3, 3.2]]) { m.at(u(x), Y, v(z), x, () => put(m, "sack", 0x8a7040)); drum(u(x), v(z), 0.27, Y, Y + 0.5); } m.at(u(0.9), Y, v(1.6), 0, () => put(m, "perch"), 1.3); drum(u(0.9), v(1.6), 0.3, Y, Y + 1.4); birds(r, [[u(0.9), Y + 1.23, v(1.6), 0.6, 0.8]]);
  // Three sleek black rats in the tall cage, forever on their way round it.
  m.at(u(2.9), Y, v(0.6), 0, () => { put(m, "round", 0.6); m.at(0, 0.77, 0, 0.5, () => m.stand("rat-cage"), 1.15); }); drum(u(2.9), v(0.6), 0.36, Y, Y + 1.7);
  const fur = lit(0x0c0a09, { roughness: 0.7 }), pink = lit(0xc08a84), rats = Array.from({ length: 3 }, () => loose(r, (g) => { const body = new T.Mesh(new T.LatheGeometry([[0, -0.075], [0.03, -0.06], [0.04, -0.02], [0.033, 0.03], [0.022, 0.06], [0.014, 0.085], [0, 0.098]].map((q) => new T.Vector2(...q)), 14).rotateX(PI / 2), fur); g.add(body); for (const e of [-1, 1]) { const ear = new T.Mesh(new T.SphereGeometry(0.012, 8, 6), pink); ear.scale.z = 0.4; ear.position.set(e * 0.018, 0.024, 0.052); const eye = new T.Mesh(new T.SphereGeometry(0.004, 6, 6), lit(0x050505, { roughness: 0.1 })); eye.position.set(e * 0.013, 0.01, 0.078); g.add(ear, eye); } const tail = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0, -0.07), V(0.01, -0.018, -0.11), V(-0.02, -0.024, -0.16), V(0.03, -0.022, -0.2)]), 14, 0.0045, 5), pink); g.add(tail); }));
  rats[0].name = "rat"; for (const g of rats) g.scale.setScalar(0.72);
  r.updates.push((dt, p, t) => rats.forEach((g, i) => { const w = t * 0.5 + i * 2.1, run = w + 0.5 * sin(w * 1.7 + i), still = abs(cos(w * 1.7 + i)); g.position.set(u(2.9) + 0.07 * sin(run), Y + 0.77 + 0.15 + 0.006 * abs(sin(t * 14)) * still, v(0.6) + 0.07 * cos(run)); g.rotation.set(-0.35 * max(0, 0.4 - still), run + PI / 2, 0); }));
  lantern(r, u(-1.4), Y + 2.4, v(-1.4), 1.1, 7); lantern(r, u(2), Y + 2.4, v(-2), 1.1, 7); lantern(r, u(0.4), Y + 2.4, v(2.4), 1.1, 6); r.lamp(u(0), Y + 1.6, v(-3), 5, [0.6, 1, 0.5]);
  r.shopper(380, u(-3), v(-0.4), -PI / 2, "Hufflepuff"); r.shopper(383, u(-0.9), v(0.6), PI, "Gryffindor"); post(r, "scales", { x: u(1.8), y: Y, z: v(-2.6), yaw: 0, reach: 3 });
}
// ---- Quality Quidditch Supplies ------------------------------------------
function quidditch() {
  const r = shop("quidditch", "Quality Quidditch Supplies", "Quality Quidditch Supplies", 5.2, 4.6, 4.2, { door: 2, win: -1.4, wide: 3, painted: true, dado: 0x2a4c74, walls: ["plain", 0xe0dcc8], floor: ["planks", 0xffeedc], beams: 0xd8b890, ceiling: 0xe8dcc8, gloom: [0.22, 0.18, 0.13], light: 9 }), { m, u, v } = r, BLUE = 0x3a5c86;
  // Racing brooms on the wall, and the new one in the middle of the floor where everybody can want it.
  for (let i = 0; i < 6; i++) m.at(u(-4 + i * 1.05), Y + 1.5, v(-4.4), 0, () => m.at(0, 0, 0, 0, () => m.stand("broom"), 1.05), 1, 0, 0.18); m.box("oak", 0xb88c68, u(-1.3), Y + 1.9, v(-4.52), 6.6, 0.12, 0.08).box("oak", 0xb88c68, u(-1.3), Y + 0.9, v(-4.52), 6.6, 0.12, 0.08); solidAt(u(-1.3), Y, v(-4.4), 6.6, 2, 0.5);
  m.at(u(-1.2), Y, v(-0.2), 0, () => { m.tube("plain", 0x24406a, 0, 0, 0, 0.95, 0.4, 24).tube("gilt", BRASS, 0, 0.4, 0, 0.97, 0.04, 24); }); drum(u(-1.2), v(-0.2), 0.95, Y, Y + 0.45);
  const star = loose(r, (g) => { const shaft = new T.Mesh(new T.CylinderGeometry(0.018, 0.024, 1.35, 10).rotateX(PI / 2), lit(0x8a4a24, { roughness: 0.25 })); shaft.position.z = 0.35; const tail = new T.Mesh(new T.LatheGeometry([[0.02, 0], [0.09, 0.16], [0.075, 0.42], [0.012, 0.66]].map((q) => new T.Vector2(...q)), 14).rotateX(-PI / 2), lit(0xb08a4c, { roughness: 0.9 })); tail.position.z = -0.3; const band = new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.07, 12).rotateX(PI / 2), lit(0xe0b050, { metalness: 0.7, roughness: 0.3 })); band.position.z = -0.3; g.add(shaft, tail, band); }); r.updates.push((dt, p, t) => { star.position.set(u(-1.2), Y + 1.45 + 0.05 * sin(t * 1.3), v(-0.2)); star.rotation.set(-0.12, t * 0.35, 0); }); r.lamp(u(-1.2), Y + 2.6, v(-0.2), 7, PALE);
  m.at(u(4.94), Y, v(-1.6), -PI / 2, () => shelves(m, 3.6, 2.8, 5, stock([["balls", 0.7]], [["carton", 0.21, 0x7a2a18], ["books", 0.38]], [["carton", 0.21, 0x24406a], ["jar", 0.22, 0xb08a4c]], [["books", 0.38], ["top", 0.24]], [["parcel", 0.5]]), { wood: BLUE, d: 0.42 })); solidAt(u(4.95), Y, v(-1.6), 0.5, 2.8, 3.7);
  counter(r, u(2.6), v(-2.3), 0, 2.8, 0.7, BLUE); for (const [x, k] of [[1.7, "books"], [2.6, "till"], [3.4, "parcel"]]) m.at(u(x), Y + 1.07, v(-2.3), 0, () => put(m, k), 0.9);
  for (const [z, c] of [[-2.8, 0x8a1c24], [-1.9, 0x1e5a34], [-1, 0xb8901c], [-0.1, 0x24407a]]) { m.at(u(-4.7), Y, v(z), PI / 2, () => put(m, "robe", c)); drum(u(-4.7), v(z), 0.28, Y, Y + 1.7); }
  for (const [x, z] of [[-4.3, 1.8], [-3.8, 2.7]]) { m.at(u(x), Y, v(z), x, () => m.stand("balls"), 1.15); solidAt(u(x), Y, v(z), 0.65, 0.5, 0.65); }
  for (const [z, a] of [[1.5, -1.9], [2.9, -1.3]]) { m.at(u(4.4), Y, v(z), a, () => m.stand("quidditch-gear")); drum(u(4.4), v(z), 0.42, Y, Y + 1.7); }
  // Pennants of the league, and a Snitch nobody has shut in properly.
  const FLAGS = [0x8a1c24, 0xe8e0d0, 0x1e5a34, 0xe07a1c, 0x24407a, 0xd8b020, 0x4a2a6a]; for (const z of [-3, 0.4, 3.2]) for (let i = 0; i < 16; i++) { const k = (i + 0.5) / 16, y = Y + 3.65 - 0.5 * sin(k * PI), x = u(-5 + 10 * k); m.poly("cloth", FLAGS[(i + z * 5 | 0) % 7] ?? 0xe8e0d0, [V(x - 0.17, y, v(z)), V(x + 0.17, y, v(z)), V(x, y - 0.42, v(z))], V(0, 0, 1)); }
  m.at(u(3.6), Y + 2.3, v(-4.54), 0, () => framed(m, 1.7, 1.2, 0x2a4a3a, () => { for (const [x, h] of [[-0.45, 0.5], [0, 0.66], [0.45, 0.5]]) m.beam("gilt", 0xd8a840, [x, -0.5, 0.035], [x, h - 0.4, 0.035], 0.025).lathe("gilt", 0xd8a840, x, h - 0.28, 0.035, [[0.12, 0], [0.12, 0.012]], 16); }));
  const snitch = loose(r, (g) => { g.add(new T.Mesh(new T.SphereGeometry(0.042, 14, 10), lit(0xf0b830, { metalness: 0.8, roughness: 0.25, emissive: 0x6a4808 }))); g.w = [-1, 1].map((e) => { const w = new T.Mesh(new T.PlaneGeometry(0.17, 0.045).translate(e * 0.1, 0, 0), new T.MeshBasicMaterial({ color: 0xf4ecd8, side: T.DoubleSide, transparent: true, opacity: 0.6 })); g.add(w); return w; }); }); r.updates.push((dt, p, t) => { snitch.position.set(u(0.4) + 2.6 * sin(t * 0.9) * cos(t * 0.31), Y + 2.4 + 0.7 * sin(t * 1.7), v(0.6) + 2.4 * cos(t * 0.73)); snitch.w[0].rotation.y = 0.9 * sin(t * 60); snitch.w[1].rotation.y = -0.9 * sin(t * 60); });
  lantern(r, u(-3), Y + 2.9, v(-2.4), 1.2, 7); lantern(r, u(2.8), Y + 2.9, v(-1.4), 1.2, 7); lantern(r, u(1.6), Y + 2.9, v(2.2), 1.2, 6);
  for (const [id, x, z, a, h] of [[390, -2.1, 1.1, 2.6, "Gryffindor"], [393, -0.3, 1.2, 3.6, "Hufflepuff"], [396, -1.1, 1.5, PI, "Ravenclaw"]]) r.shopper(id, u(x), v(z), a, h); post(r, "keen", { x: u(2.6), y: Y, z: v(-3.2), yaw: 0, reach: 3 });
}
// ---- The Apothecary ------------------------------------------------------
// It smells of bad eggs and rotted cabbages, and is worth it.
function apothecary() {
  const r = shop("apothecary", "Slug & Jiggers Apothecary", "Slug & Jiggers Apothecary", 4.2, 4.6, 3.7, { door: -1.7, win: 1.3, wide: 2.4, walls: ["plain", 0xa8a478], dado: 0x8a7050, beams: 0x6a5844, ceiling: 0x8a8060, floor: ["floor", 0xb8b0a0], gloom: [0.13, 0.12, 0.07], light: 5 }), { m, u, v } = r;
  const drugs = stock([["jar", 0.22, 0x5a7a3a], ["jar", 0.22, 0x8a5a2a], ["bottle", 0.13]], [["phials", 0.4], ["jar", 0.22, 0x6a3a5a]], [["jar", 0.22, 0x3a5a6a], ["bottle", 0.13], ["bottle", 0.13]], [["potions", 0.5], ["jar", 0.22, 0xa8882a]], [["bottle", 0.13], ["jar", 0.22, 0x4a3a34]]);
  for (const x of [-2.7, 0, 2.7]) m.at(u(x), Y, v(-4.36), 0, () => shelves(m, 2.6, 3, 6, drugs)); solidAt(u(0), Y, v(-4.4), 8.3, 3, 0.45); for (const z of [-1.95, -0.35]) m.at(u(-3.9), Y, v(z), PI / 2, () => m.stand("jar-dresser"), 1.05); solidAt(u(-4), Y, v(-0.8), 0.45, 2.8, 4);
  // A hundred little drawers.
  for (const z of [-1.9, 0.44]) m.at(u(3.98), Y, v(z), -PI / 2, () => m.stand("drawers"), 0.9); solidAt(u(4), Y, v(-0.73), 0.5, 2.4, 4.7);
  counter(r, u(0.4), v(-2.2), 0, 4, 0.7, 0x5a4a34); for (const [x, k] of [[-1.1, "scales"], [-0.4, "phials"], [0.4, "jar"], [1.2, "till"], [2, "potions"]]) m.at(u(x), Y + 1.07, v(-2.2), 0, () => put(m, k));
  for (const [x, z, c] of [[-3.3, 2.2, 0x3a4a2a], [-2.7, 3, 0x6a2a24], [3.4, 2, 0x2a2a30], [3.5, 2.9, 0x8a7a4a], [0.1, 1.1, 0x4a5a34], [0.8, 1.5, 0x5a3a2a]]) { m.at(u(x), Y, v(z), x, () => { put(m, "barrel"); for (let i = 0; i < 14; i++) m.ball("gilt", tone(c, chance(0.7, 1.4)), sin(i * 2.4) * 0.2, 0.9, cos(i * 2.4) * 0.2, 0.12, 0.07, 0.12, 6); }); drum(u(x), v(z), 0.33, Y, Y + 0.9); }
  // Hanging from the ceiling: feathers, strings of fangs, snarled claws and bunches of dried things.
  for (let i = 0; i < 34; i++) { const x = chance(-3.6, 3.6), z = chance(-3.8, 3.4), y = Y + 3.5, l = chance(0.3, 0.7); m.beam("plain", 0x5a4a34, [u(x), y, v(z)], [u(x), y - l, v(z)], 0.01); if (i % 4 === 1) m.at(u(x), y - l - 0.54, v(z), i, () => m.stand("mistletoe")); else if (i % 3) for (let k = 0; k < 7; k++) m.beam("cloth", one([0x6a7a3a, 0x8a7a4a, 0x7a4a5a, 0x4a5a30]), [u(x), y - l, v(z)], [u(x) + 0.12 * sin(k), y - l - chance(0.25, 0.42), v(z) + 0.12 * cos(k)], 0.022); else for (let k = 0; k < 6; k++) m.beam("cloth", 0xe0d4b4, [u(x) + 0.02 * sin(k), y - l + k * 0.05 - 0.2, v(z)], [u(x) + 0.09 * sin(k * 2), y - l + k * 0.05 - 0.27, v(z) + 0.05], 0.016); }
  m.at(u(2.4), Y, v(0.4), 0.5, () => cauldron(m, 1.1)); drum(u(2.4), v(0.4), 0.5, Y, Y + 0.9); r.lamp(u(2.4), Y + 1.2, v(0.4), 6, [0.4, 1, 0.45]);
  const N = 16, mist = new T.InstancedMesh(new T.SphereGeometry(0.05, 7, 6), new T.MeshBasicMaterial({ color: 0x8af07a, transparent: true, opacity: 0.45 }), N), at = new T.Object3D(); mist.frustumCulled = false; r.extras.push(mist); r.updates.push((dt, p, t) => { for (let i = 0; i < N; i++) { const k = (t * 0.3 + i / N) % 1; at.position.set(u(2.4) + 0.2 * sin(i * 2.4), Y + 0.75 + k * 0.9, v(0.4) + 0.2 * cos(i * 2.4)); at.scale.setScalar((1 - k) * (0.6 + (i % 3) * 0.4)); at.updateMatrix(); mist.setMatrixAt(i, at.matrix); } mist.instanceMatrix.needsUpdate = true; });
  lantern(r, u(-1.6), Y + 2.4, v(-1), 1.1, 6); lantern(r, u(1.8), Y + 2.4, v(-1.8), 1.1, 6); lantern(r, u(-0.6), Y + 2.4, v(2.4), 1.1, 5); r.shopper(401, u(-2.9), v(-0.6), -PI / 2, "Slytherin"); post(r, "slug", { x: u(0.4), y: Y, z: v(-3.2), yaw: 0, reach: 3 });
}
// ---- Potage's Cauldron Shop ----------------------------------------------
function potage() {
  const r = shop("cauldrons", "Potage’s Cauldron Shop", "Potage’s Cauldron Shop", 4.6, 4.2, 3.8, { door: 1.7, win: -1.3, wide: 2.8, walls: ["rubble", 0xd0b8a0], studs: false, beams: 0x8a6c54, ceiling: 0xb09478, floor: ["floor", 0xc8bcb0], gloom: [0.17, 0.125, 0.08], light: 7 }), { m, u, v } = r, DYE = [undefined, [0xb8683c, 0.75], [0xc89a3c, 0.75], [0x9aa0a4, 0.7]];
  const pot = (x, y, z, s, i) => m.at(u(x), Y + y, v(z), x * 3 + z, () => m.stand("cauldron", DYE[i % 4]), s);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 3 - (i % 2); j++) pot(-3.8 + i * 0.98, j * 0.62, -3.6, 1 - j * 0.14, i + j); solidAt(u(-0.9), Y, v(-3.6), 6.8, 2, 0.9);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) pot(-4.1, j * 0.6, -2.3 + i * 0.95, 0.95 - j * 0.15, i * 2 + j); solidAt(u(-4.1), Y, v(-0.9), 0.95, 2, 3.8);
  for (let i = 0; i < 9; i++) { const x = -3.4 + (i % 5) * 1.5, z = -1.8 + Math.floor(i / 5) * 2.4, l = 0.7 + (i % 3) * 0.24; m.beam("plain", IRON, [u(x), Y + 3.7, v(z)], [u(x), Y + 3.7 - l + 0.45, v(z)], 0.02); pot(x, 3.7 - l - 0.2, z, 0.62, i); }
  counter(r, u(2.6), v(-1.9), 0, 2.6, 0.7); for (const [x, k] of [[1.8, "scales"], [2.6, "till"], [3.3, "cauldron"]]) m.at(u(x), Y + 1.07, v(-1.9), 0, () => put(m, k), k === "cauldron" ? 0.42 : 1);
  // Self-stirring, and one that folds.
  pot(-1.2, 0, 0.6, 1.5, 1); drum(u(-1.2), v(0.6), 0.65, Y, Y + 1.1); const stir = loose(r, (g) => { const a = new T.Mesh(new T.CylinderGeometry(0.02, 0.028, 1.2, 8), lit(0xc09868)); a.position.y = 0.5; g.add(a); }); r.updates.push((dt, p, t) => { stir.position.set(u(-1.2) + 0.2 * sin(t * 1.8), Y + 0.7, v(0.6) + 0.2 * cos(t * 1.8)); stir.rotation.set(0.24 * cos(t * 1.8), 0, -0.24 * sin(t * 1.8)); });
  for (const [x, z, s, i] of [[3.9, 1.4, 1.1, 2], [3.3, 2.4, 0.9, 0], [4, 2.9, 0.8, 3], [-3.6, 2.8, 1.2, 0], [-2.6, 3.2, 0.8, 1]]) { pot(x, 0, z, s, i); drum(u(x), v(z), 0.44 * s, Y, Y + 0.7); }
  lantern(r, u(-1.4), Y + 2.5, v(-1), 1.2, 7); lantern(r, u(2.4), Y + 2.5, v(-1), 1.2, 7); lantern(r, u(0.2), Y + 2.5, v(2.2), 1.2, 6); r.shopper(410, u(-2.6), v(-1.6), -PI / 2, "Gryffindor"); post(r, "potage", { x: u(2.6), y: Y, z: v(-2.8), yaw: 0, reach: 3 });
}
// ---- Florean Fortescue's -------------------------------------------------
function fortescue() {
  const r = shop("fortescue", "Florean Fortescue’s", "Florean Fortescue’s Ice-Cream Parlour", 5, 4.2, 3.7, { door: 0, win: 3, wide: 2.6, painted: true, dado: 0x9ac8b4, walls: ["plain", 0xf8ecdc], floor: ["marble", 0xf4ece4], beams: 0xfff0e0, ceiling: 0xfff4e8, gloom: [0.32, 0.26, 0.2], light: 11 }), { m, u, v } = r, MINT = 0x9ac8b4, FLAVOUR = [0xf4e8c8, 0xf0b8c4, 0x7a4a30, 0xb8d8a0, 0xf8d078, 0xb890c8, 0xf0e0d0, 0xd86a5a];
  for (const x of [-2, 1.2]) m.at(u(x), Y, v(-2), 0, () => m.stand("ice-counter"), V(1, 1.07 / 1.4, 0.74)); solidAt(u(-0.4), Y, v(-2), 6.4, 1.1, 0.88);
  // Tubs of it, under glass.
  m.at(u(-1.6), Y + 1.07, v(-2), 0, () => { m.box("gilt", 0xd8dcdc, 0, 0.1, 0, 3.4, 0.2, 0.6); for (let i = 0; i < 12; i++) { const x = -1.42 + (i % 6) * 0.57, z = i < 6 ? -0.13 : 0.15; m.lathe("cloth", FLAVOUR[i % 8], x, 0.19, z, [[0.125, 0], [0.1, 0.05], [0, 0.09]], 12); for (let k = 0; k < 4; k++) m.ball("cloth", tone(FLAVOUR[i % 8], 1.05), x + 0.05 * sin(k * 2), 0.25, z + 0.05 * cos(k * 2), 0.09); } m.box("crystal", 0xffffff, 0, 0.42, 0.28, 3.4, 0.46, 0.02); });
  const sundae = () => m.at(0, 0, 0, 0, () => m.stand("sundae"), 0.8);
  for (const [x, k] of [[1, "till"], [2.2, "jar"], [2.5, "jar"]]) m.at(u(x), Y + 1.07, v(-2), 0, () => put(m, k)); m.at(u(1.6), Y + 1.07, v(-1.9), 0, () => sundae(1));
  m.at(u(0), Y, v(-3.98), 0, () => shelves(m, 8, 2.4, 4, stock([["jar", 0.21]], [["teacup", 0.17], ["jar", 0.21]], [["jar", 0.21], ["bottle", 0.13]], ["jar", 0.21]), { wood: 0xe8f0e8 })); solidAt(u(0), Y, v(-4), 8, 2.4, 0.4);
  const T_ = [[-3.6, 0.9, 420, 423], [-1.4, 2.4, null, 426], [3.4, 0.6, 429, 432]]; T_.forEach(([x, z, a, b], i) => { m.at(u(x), Y, v(z), i, () => { m.lathe("plain", IRON, 0, 0, 0, [[0.24, 0], [0.22, 0.03], [0.035, 0.06], [0.03, 0.72]], 12).lathe("marble", 0xffffff, 0, 0.72, 0, [[0, 0], [0.42, 0], [0.42, 0.04], [0, 0.04]], 20); }); drum(u(x), v(z), 0.42, Y, Y + 0.8); r.guest(a, u(x), v(z), 0.8 + i, 0.84, "Gryffindor"); r.guest(b, u(x), v(z), 0.8 + i + PI, 0.84, "Ravenclaw"); for (const e of [0, PI]) m.at(u(x) + 0.2 * sin(0.8 + i + e), Y + 0.76, v(z) + 0.2 * cos(0.8 + i + e), i, () => sundae(i + e | 0)); });
  // Stripes, and scoops that serve themselves.
  for (let i = 0; i < 20; i++) m.box("cloth", i % 2 ? 0xffffff : 0xe89aa8, u(-3.4 + i * 0.315), Y + 2.86, v(-1.62), 0.315, 0.26, 0.02); m.beam("gilt", BRASS, [u(-3.55), Y + 3, v(-1.62)], [u(2.75), Y + 3, v(-1.62)], 0.05); for (const x of [-3.55, 2.75]) m.beam("gilt", BRASS, [u(x), Y + 1.07, v(-1.7)], [u(x), Y + 3, v(-1.62)], 0.05);
  const scoop = loose(r, (g) => { const a = new T.Mesh(new T.SphereGeometry(0.055, 12, 8), lit(0xf0b8c4)), b = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.2, 8), lit(0xd0d4d8, { metalness: 0.6 })); b.position.set(0, 0.1, 0.05); b.rotation.x = 0.5; g.add(a, b); g.ball = a; }); r.updates.push((dt, p, t) => { const k = (t * 0.22) % 1, n = Math.floor(t * 0.22), from = -2.9 + (n * 5 % 6) * 0.57, q = k < 0.5 ? k * 2 : 2 - 2 * k, e = q * q * (3 - 2 * q); scoop.position.set(u(from + (1.6 - from) * e), Y + 1.38 + 0.5 * sin(PI * e), v(-1.95)); scoop.ball.visible = k < 0.5; scoop.ball.material.color.setHex(FLAVOUR[n % 8]); });
  floating(r, u(3.2), Y + 2.7, v(0.8), 0.8, [0xf8c8d0, 0xf8f0d8, 0xb8e0d0], 10); lantern(r, u(-2.4), Y + 2.6, v(1), 1, 8, PALE); lantern(r, u(2.4), Y + 2.6, v(1.2), 1, 8, PALE); lantern(r, u(-0.4), Y + 2.6, v(-2.8), 1, 8, PALE); r.shopper(435, u(-1.2), v(-1.1), PI, "Hufflepuff"); post(r, "fortescue", { x: u(0.6), y: Y, z: v(-3), yaw: 0, reach: 3.2 });
}
// ---- Two joke shops ------------------------------------------------------
const jokes = stock(["rocket", 0.13], [["box_", 0.36], ["carton", 0.21], ["carton", 0.21]], [["bombs", 0.36], ["jar", 0.22]], [["carton", 0.21], ["biter", 0.2], ["biter", 0.2]], [["jar", 0.21], ["top", 0.24]]);
function gambol() {
  const r = shop("gambol", "Gambol & Japes", "Gambol & Japes Wizarding Joke Shop", 4.4, 4, 3.6, { door: -1.8, win: 1.3, wide: 2.8, painted: true, dado: 0xb05a24, walls: ["plain", 0xf0d8a0], floor: ["planks", 0xffe8d0], beams: 0xb88850, ceiling: 0xe0c088, gloom: [0.22, 0.16, 0.1], light: 8 }), { m, u, v } = r;
  for (const [x, w] of [[-2.7, 0xb05a24], [0, 0x3a6a5a], [2.7, 0xb05a24]]) m.at(u(x), Y, v(-3.78), 0, () => shelves(m, 2.5, 2.7, 5, jokes, { wood: w })); solidAt(u(0), Y, v(-3.8), 8.4, 2.7, 0.45); m.at(u(4.18), Y, v(-0.4), -PI / 2, () => shelves(m, 3.4, 2.6, 5, jokes, { wood: 0x3a6a5a })); solidAt(u(4.2), Y, v(-0.4), 0.45, 2.6, 3.5);
  counter(r, u(-2.8), v(-1.2), PI / 2, 2.6, 0.65, 0xb05a24); for (const [z, k] of [[-2, "box_"], [-1.2, "till"], [-0.5, "bombs"]]) m.at(u(-2.8), Y + 1.07, v(z), PI / 2, () => put(m, k));
  // Dr Filibuster's Fabulous Wet-Start, No-Heat Fireworks.
  for (const [x, z] of [[1, -0.6], [2, 0.4], [0.4, 0.8]]) { m.at(u(x), Y, v(z), 0, () => { put(m, "barrel"); for (let i = 0; i < 10; i++) m.at(sin(i * 2.4) * 0.17, 0.7, cos(i * 2.4) * 0.17, i, () => goods.rocket(m), 1.25); }); drum(u(x), v(z), 0.34, Y, Y + 0.9); }
  const sparks = new T.InstancedMesh(new T.IcosahedronGeometry(0.02, 0), new T.MeshBasicMaterial(), 70), at = new T.Object3D(), c = new T.Color(); sparks.frustumCulled = false; for (let i = 0; i < 70; i++) sparks.setColorAt(i, c.set([0xffd060, 0x70e0ff, 0xff80b0][i % 3])); r.extras.push(sparks); r.updates.push((dt, p, t) => { for (let i = 0; i < 70; i++) { const k = (t * 0.7 + i / 70) % 1, a = i * 2.4 + Math.floor(t * 0.7 + i / 70), R = 0.7 * k; at.position.set(u(1) + sin(a) * R, Y + 1.5 + 0.9 * k - 1.1 * k * k + 0.3 * sin(i * 7) * k, v(-0.6) + cos(a) * R); at.scale.setScalar(1.3 * (1 - k)); at.updateMatrix(); sparks.setMatrixAt(i, at.matrix); } sparks.instanceMatrix.needsUpdate = true; });
  floating(r, u(0.6), Y + 2.4, v(1.4), 1.2, undefined, 10); for (const [x, z, col] of [[-1.6, -1.8, WARM], [1.8, -1.8, WARM], [0, 1.8, WARM]]) lantern(r, u(x), Y + 2.4, v(z), 1.1, 7, col); r.shopper(440, u(2.9), v(-0.8), PI / 2, "Gryffindor"); r.shopper(443, u(0.6), v(-2.8), PI, "Gryffindor"); post(r, "japes", { x: u(-3.6), y: Y, z: v(-1.2), yaw: PI / 2, reach: 3 });
}
function wheezes() {
  const PURPLE = 0x6a2f8a, ORANGE = 0xe07a1c, r = shop("wheezes", "Weasleys’ Wizard Wheezes", "Weasleys’ Wizard Wheezes", 6, 5.2, 5.6, { door: 0, win: 3.6, wide: 3.2, painted: true, dado: ORANGE, walls: ["plain", 0xb87ac8], floor: ["planks", 0xffe0d0], beams: 0xffc040, ceiling: 0x8a4aa0, gloom: [0.26, 0.19, 0.18], light: 10 }), { m, u, v } = r;
  for (const [x, w] of [[-4.5, PURPLE], [-1.5, ORANGE], [1.5, PURPLE], [4.5, ORANGE]]) { m.at(u(x), Y, v(-4.98), 0, () => shelves(m, 2.8, 2.6, 5, jokes, { wood: w })); m.at(u(x), Y + 2.95, v(-4.98), 0, () => shelves(m, 2.8, 2.2, 4, jokes, { wood: x % 2 ? ORANGE : PURPLE })); } solidAt(u(0), Y, v(-5), 12, 2.6, 0.45);
  for (const e of [-1, 1]) { m.at(u(e * 5.78), Y, v(-1.2), -e * PI / 2, () => shelves(m, 5, 2.7, 5, jokes, { wood: e < 0 ? ORANGE : PURPLE })); solidAt(u(e * 5.8), Y, v(-1.2), 0.45, 2.7, 5.1); }
  // A gallery with a twisting stair nobody can quite see the top of.
  m.slab("planks", 0xc090d0, u(-6), u(6), Y + 2.78, Y + 2.9, v(-5.2), v(-3.9)); for (let i = 0; i <= 24; i++) m.beam("gilt", i % 2 ? 0xe0a030 : 0xc05030, [u(-5.9 + i * 0.49), Y + 2.9, v(-3.94)], [u(-5.9 + i * 0.49), Y + 3.75, v(-3.94)], 0.04); m.beam("plain", ORANGE, [u(-6), Y + 3.78, v(-3.94)], [u(6), Y + 3.78, v(-3.94)], 0.09); for (const x of [-3, 0, 3]) { m.beam("plain", PURPLE, [u(x), Y, v(-4)], [u(x), Y + 2.8, v(-4)], 0.14); drum(u(x), v(-4), 0.1, Y, Y + 2.7); }
  counter(r, u(-3.2), v(2.2), PI / 2, 2.4, 0.7, PURPLE); for (const [z, k] of [[1.4, "biter"], [2.2, "till"], [3, "box_"]]) m.at(u(-3.2), Y + 1.07, v(z), PI / 2, () => put(m, k));
  // Pygmy Puffs in a cage, Skiving Snackboxes in pyramids, the Fanged Flyers and a barrel of the loud ones.
  for (const [x, z, c1, c2] of [[-2.4, -1.4, 0xe07a1c, 0x6a2f8a], [2.4, -1.6, 0x2f8a5a, 0xe8c030]]) { m.at(u(x), Y, v(z), 0.3, () => { m.tube("plain", PURPLE, 0, 0, 0, 0.9, 0.5, 20); for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - j; i++) for (let k = 0; k < 5 - j; k++) m.box("cloth", (i + k + j) % 2 ? c1 : c2, (i - (4 - j) / 2) * 0.25, 0.6 + j * 0.2, (k - (4 - j) / 2) * 0.25, 0.23, 0.19, 0.23, "d"); }); drum(u(x), v(z), 0.88, Y, Y + 1.5); }
  for (const [x, z] of [[4.4, 2.4], [3.6, 3.4], [-5, 4]]) { m.at(u(x), Y, v(z), 0, () => { put(m, "barrel"); for (let i = 0; i < 10; i++) m.at(sin(i * 2.4) * 0.17, 0.7, cos(i * 2.4) * 0.17, i, () => goods.rocket(m), 1.4); }); drum(u(x), v(z), 0.34, Y, Y + 0.9); }
  m.at(u(0.2), Y, v(-2.4), 0, () => m.stand("cage"), 1.3); drum(u(0.2), v(-2.4), 0.45, Y, Y + 1.1); const puffs = Array.from({ length: 5 }, (_, i) => loose(r, (g) => { g.add(new T.Mesh(new T.IcosahedronGeometry(0.085, 2), lit(i % 2 ? 0xe870b0 : 0x9a60d8, { roughness: 1 }))); for (const e of [-1, 1]) { const o = new T.Mesh(new T.SphereGeometry(0.013, 6, 6), lit(0x18120e)); o.position.set(e * 0.03, 0.02, 0.08); g.add(o); } })); r.updates.push((dt, p, t) => puffs.forEach((g, i) => g.position.set(u(0.2) + 0.2 * sin(i * 1.26 + t * 0.4), Y + 0.32 + 0.16 * abs(sin(t * 3 + i)), v(-2.4) + 0.2 * cos(i * 1.26 + t * 0.4))));
  // Fireworks that go round and round: a wheel of light, and a dragon of sparks overhead.
  const N = 220, wheel = new T.InstancedMesh(new T.IcosahedronGeometry(0.03, 0), new T.MeshBasicMaterial(), N), at = new T.Object3D(), c = new T.Color(); wheel.frustumCulled = false; for (let i = 0; i < N; i++) wheel.setColorAt(i, i < 110 ? c.setHSL((i % 5) * 0.2, 0.9, 0.62) : c.set([0xffc040, 0xff6a30, 0xffe890][i % 3])); r.extras.push(wheel);
  r.updates.push((dt, p, t) => { for (let i = 0; i < N; i++) { if (i < 110) { const arm = i % 5, k = Math.floor(i / 5) / 22, a = t * 3 - k * 2.2 + arm * 1.257; at.position.set(u(0) + sin(a) * k * 0.95, Y + 4.2 + cos(a) * k * 0.95, v(-0.6)); at.scale.setScalar(1.4 - k * 0.8); } else { const k = (i - 110) / 110, a = t * 0.9 - k * 2.6, R = 3.3 + 0.5 * sin(a * 2); at.position.set(u(0) + sin(a) * R, Y + 3.5 + 0.35 * sin(a * 3 + t) + 0.12 * sin(i * 9), v(0.4) + cos(a) * R * 0.85 + 0.1 * cos(i * 7)); at.scale.setScalar((1 - k) * 2 + 0.2); } at.updateMatrix(); wheel.setMatrixAt(i, at.matrix); } wheel.instanceMatrix.needsUpdate = true; });
  floating(r, u(0), Y + 2.5, v(2), 2.4, undefined, 24);
  for (const [x, z, col] of [[-3.6, -2.2, [1, 0.55, 0.8]], [3.6, -2.2, [0.75, 0.62, 1]], [-3.4, 3, WARM], [2.4, 2.4, WARM]]) lantern(r, u(x), Y + 2.9, v(z), 2.6, 8, col); r.lamp(u(0), Y + 4.2, v(0), 8, [1, 0.7, 0.5]);
  for (const [id, x, z, a] of [[450, -4.7, -1.6, -PI / 2], [453, 4.7, -0.4, PI / 2], [456, 1.3, -0.4, 2.4], [459, -1, -3.2, 2.9], [462, 1.6, 3, 0.4]]) r.shopper(id, u(x), v(z), a, id % 2 ? "Gryffindor" : "Hufflepuff");
  post(r, "fred", { x: u(-4.2), y: Y, z: v(2.2), yaw: PI / 2, reach: 3 }); post(r, "george", { x: u(1.1), y: Y, z: v(1.3), yaw: 0.6, reach: 2.2 });
}
// ---- Borgin and Burkes ---------------------------------------------------
function borgin() {
  const r = shop("borgin", "Borgin and Burkes", "Borgin and Burkes", 4.8, 4.8, 3.8, { door: 1.9, win: -1.3, wide: 2, studs: false, walls: ["plain", 0x5a6054], dado: 0x6a5648, beams: 0x453a32, ceiling: 0x4a463e, floor: ["planks", 0x7a6c60], gloom: [0.075, 0.08, 0.075], light: 2 }), { m, u, v } = r, GREEN = [0.55, 0.9, 0.6];
  const skull = () => m.ball("cloth", 0xc8bc9c, 0, 0.11, 0, 0.17, 0.19, 0.2, 10).box("cloth", 0xb8ac8c, 0, 0.03, 0.05, 0.1, 0.06, 0.1).ball("plain", 0x14110e, -0.04, 0.1, 0.09, 0.05).ball("plain", 0x14110e, 0.04, 0.1, 0.09, 0.05);
  // The big black cabinet.
  m.at(u(-3.6), Y, v(-3.9), 0.35, () => m.stand("dark-cabinet")); solidAt(u(-3.6), Y, v(-3.9), 1.4, 2.4, 0.95, 0.35);
  // The glass case: a withered hand on a cushion, a bloodstained pack of cards, a staring glass eye.
  const kase = (x, z, yaw, w, draw) => { m.at(u(x), Y, v(z), yaw, () => { const k = w / 2.2; m.at(0, 0, 0, 0, () => m.stand("glass-case"), k); m.box("crystal", 0xffffff, 0, 0.945 * k, 0, w * 0.95, 0.44 * k, 0.68 * k, "d"); m.at(0, 0.715 * k, 0, 0, draw); }); solidAt(u(x), Y, v(z), w, 1.4, 0.7, yaw); };
  kase(-0.8, -1, 0, 2.2, () => { m.box("cloth", 0x5a2a34, -0.6, 0.04, 0, 0.42, 0.08, 0.32); m.at(-0.6, 0.075, 0, 0.25, () => m.stand("withered-hand")); for (let i = 0; i < 6; i++) m.at(0 + i * 0.04, 0.005 + i * 0.004, 0.02, i * 0.2, () => m.box("cloth", i % 2 ? 0xd8cca8 : 0x7a2a24, 0, 0, 0, 0.09, 0.004, 0.13)); m.ball("gilt", 0xe8e4d8, 0.6, 0.09, 0, 0.16).ball("gilt", 0x2a6a8a, 0.6, 0.1, 0.045, 0.08).ball("plain", 0x101010, 0.6, 0.1, 0.072, 0.04); });
  kase(3.4, 0.6, -PI / 2, 1.8, () => { m.lathe("gilt", 0x9aa49a, 0, 0.02, 0, [[0.2, 0], [0.18, 0.05], [0.2, 0.09]], 20); for (let i = 0; i < 14; i++) { const a = i * PI / 7; m.ball("crystal", 0x9ad0b0, 0.19 * sin(a), 0.1, 0.19 * cos(a), 0.045).ball("gilt", 0x7ab8a0, 0.19 * sin(a), 0.1, 0.19 * cos(a), 0.03); } m.at(-0.6, 0, 0, 0.4, skull).at(0.6, 0, 0, -0.4, () => goods.bottle(m, 0x2a4a3a)); });
  const odd = (mm, row, i) => { if (mm) (i + row) % 4 === 0 ? skull() : (i + row) % 4 === 1 ? put(mm, "bottle") : (i + row) % 4 === 2 ? put(mm, "books") : goods.jar(mm, one([0x4a5a34, 0x5a3a4a, 0x7a7040])); return [0.24, 0.13, 0.38, 0.22][(i + row) % 4]; };
  for (const x of [-1.4, 1.2]) m.at(u(x), Y, v(-4.56), 0, () => shelves(m, 2.5, 2.7, 5, odd, { wood: 0x5a4a3e })); m.at(u(3.7), Y, v(-4.56), 0, () => shelves(m, 2, 2.7, 5, odd, { wood: 0x5a4a3e })); solidAt(u(1.2), Y, v(-4.6), 7.4, 2.7, 0.45);
  counter(r, u(2.2), v(-2.7), 0, 2.8, 0.7, 0x4a3c32); for (const [x, k] of [[1.4, "scales"], [2.2, "till"]]) m.at(u(x), Y + 1.07, v(-2.7), 0, () => put(m, k)); m.at(u(3.1), Y + 1.07, v(-2.7), 0.4, skull);
  // Masks that leer from the walls, bones on the counter, rusty spiked things hanging from the roof.
  for (let i = 0; i < 6; i++) m.at(u(-4.72), Y + 1.7 + (i % 2) * 0.6, v(-2.2 + i * 0.62), PI / 2, () => { const c = one([0x6a5a44, 0x5a3a30, 0x8a8468, 0x3a4a3e]); m.ball("cloth", c, 0, 0, 0, 0.3, 0.42, 0.14, 10); for (const e of [-1, 1]) m.ball("plain", 0x0c0a08, e * 0.07, 0.06, 0.055, 0.08, 0.05, 0.05).beam("cloth", c, [e * 0.1, 0.16, 0.02], [e * 0.2, 0.34, 0.04], 0.04); m.box("plain", 0x0c0a08, 0, -0.1, 0.055, 0.13, 0.035, 0.04); });
  for (let i = 0; i < 12; i++) { const x = u(chance(-3.4, 3.6)), z = v(chance(-3.4, 2.6)), l = chance(0.5, 0.95); m.beam("plain", 0x3a342e, [x, Y + 3.7, z], [x, Y + 3.7 - l, z], 0.016); if (i % 2) for (let k = 0; k < 8; k++) m.beam("gilt", 0x6a4a34, [x, Y + 3.6 - l, z], [x + 0.17 * sin(k * 2.4) * cos(k), Y + 3.6 - l + 0.17 * sin(k), z + 0.17 * cos(k * 2.4) * cos(k)], 0.02); else m.lathe("gilt", 0x5a4a3a, x, Y + 3.4 - l, z, [[0.13, 0], [0.13, 0.05], [0.12, 0.05]], 14).beam("gilt", 0x5a4a3a, [x, Y + 3.45 - l, z], [x, Y + 3.75 - l, z], 0.02); }
  // Iron cages on chains, one of them still let.
  for (const [x, z, l] of [[-2.9, -1.9, 0.9], [2.6, 2.6, 0.7]]) { m.at(u(x), Y + 3.7 - l - 1.14, v(z), x, () => m.stand("iron-cage"), 1.2); m.beam("plain", 0x2a2622, [u(x), Y + 3.7 - l, v(z)], [u(x), Y + 3.75, v(z)], 0.03); } m.at(u(-2.9), Y + 1.76, v(-1.9), 0.4, skull);
  m.at(u(-3.9), Y, v(2.4), 1, () => m.stand("bust")); drum(u(-3.9), v(2.4), 0.35, Y, Y + 1.7); m.at(u(-2.4), Y, v(1.6), 0.7, () => m.stand("trunk")); solidAt(u(-2.4), Y, v(1.6), 1, 0.6, 0.6, 0.7); m.at(u(4.1), Y, v(3), 0.4, () => m.stand("cage"), 1.2); drum(u(4.1), v(3), 0.4, Y, Y + 1); m.at(u(4.1), Y + 0.2, v(3), 0, skull);
  for (const [x, y, z] of [[-0.1, 1.18, -1], [1.7, 1.12, -2.55], [-1.4, 1.18, -1.1]]) { m.at(u(x), Y + y, v(z), 0, () => m.tube("cloth", 0xb8b090, 0, 0, 0, 0.03, 0.12, 8)); r.candle(u(x), Y + y + 0.16, v(z)); }
  lantern(r, u(0.4), Y + 2.4, v(-3.2), 1.3, 5, GREEN); lantern(r, u(-2.4), Y + 2.4, v(0.2), 1.3, 4, GREEN); lantern(r, u(2.4), Y + 2.4, v(2), 1.3, 4, [1, 0.6, 0.3]); r.lamp(u(-0.8), Y + 1.7, v(-1), 3);
  post(r, "borgin", { x: u(2.2), y: Y, z: v(-3.6), yaw: 0, reach: 3 });
}

const LINES = { cauldrons: "Copper, brass, pewter, silver", apothecary: "Bad eggs and rotted cabbages", eeylops: "Rustling, and jewel-bright eyes", flourish: "Books to the ceiling", gambol: "Wet-Start, No-Heat Fireworks", fortescue: "Try the raspberry and chopped nuts", wheezes: "The noise hits you first", malkin: "Hogwarts, dear?", menagerie: "Squeaking, squawking and gibbering", quidditch: "Everybody is looking at one broom", ollivander: "A tinkling bell, somewhere far inside", borgin: "You should not be in here" };
export function alleyShops() {
  for (const f of [pub, ollivanders, flourish, malkins, eeylops, menagerie, quidditch, apothecary, potage, fortescue, gambol, wheezes, borgin]) f();
  return list;
}
// A shop door only opens for somebody who is facing it, or nobody could walk up the street close to the windows.
const facing = (yaw) => (near, p) => near === 1 || sin(p.yaw) * sin(yaw) - cos(p.yaw) * cos(yaw) < -0.5;
export function alleyDoors() {
  for (const r of list) {
    const inside = [r.door[0], Y, r.door[1], PI, 2.7];
    if (r.shop === "pub") {
      r.porch = [PUB.x, PUB.z, PUB.yaw, PUB.y];
      warp([PUB.x, PUB.y, PUB.z, PUB.yaw], inside, "The Leaky Cauldron  ·  Nobody else in the street seems to see it", "London  ·  Outside King’s Cross", facing(PUB.yaw));
      warp([ALLEY.x, ALLEY.y, street(-YARD.deep) - 0.25, PI, 3], [r.back[0], Y, r.back[1], 0, 2], "Back into the Leaky Cauldron", "The yard behind the pub  ·  A dustbin, a few weeds, and a brick wall", facing(PI));
      continue;
    }
    const d = doors[r.shop]; r.porch = [d.x, d.z, d.yaw, d.y];
    warp([d.x, d.y, d.z, d.yaw], inside, `${r.name}  ·  ${LINES[r.shop]}`, r.shop === "borgin" ? "Knockturn Alley" : "Diagon Alley", facing(d.yaw));
  }
}
