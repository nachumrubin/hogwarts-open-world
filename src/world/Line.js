// The country between Hogsmeade and London, as seen from the train. It is put together a
// piece at a time while the train is still in the first tunnel, and only drawn from there on.
import * as T from "three";
import { burning } from "../air";
import { scene, camera, clock, day, lampPower, artPath, flush, rock, slate, stone, brick, ball, cyl, box, rod, plane, plain, lit } from "../kit";
import { seeded, rand, range, pick } from "../land";
import { firCrown, oakCrown, heath, meadowGrass, boulder } from "../nature";
import { treeCards } from "./specimens";
import { BED, BRIDGE, END, FARMS, LOCH, RIVER, TOWN, TRACK, EDGE, country, lineHeight, riverAt, rough } from "./LineLand";
import { ballast, backs, board, coachSide, easel, fronts, lightUp, redbrick, station, stock, tarmac, warehouse } from "./LineKit";
import { kingsCross } from "./KingsCross";

const { sin, cos, abs, min, max, hypot, floor, PI, round } = Math;
const X = (u) => TRACK + u, soil = (u, z) => lineHeight(X(u), z);
const FIR = [0x537364, 0x627660, 0x485d51, 0x5d6b52], OAK = [0x8f9a45, 0xa3963c, 0x77883c, 0xb08a38, 0x6d8040];

// ---- the ground itself
const across = [0, 3, 5.5, 8, 12, 17, 24, 33, 44, 58, 76, 98, 122, 150, 184, 224, 270, 324, 390, 470], rail = [...across.slice(1).reverse().map((u) => -u), ...across];
const FIELDS = [24, 122, 224, 390], LONG = 112; // Hedges run along these, and every so many metres across.
const crop = (u, z) => { const a = abs(u); if (a < 24 || z < FARMS[0] || z > FARMS[1]) return null; const i = FIELDS.findIndex((f, k) => a >= f && a < (FIELDS[k + 1] ?? 999)), j = floor((z - FARMS[0]) / LONG), k = rough((i + 2) * 7.7 + Math.sign(u) * 31, j * 5.3 + 0.5); return { i, j, kind: k < 0.4 ? "pasture" : k < 0.56 ? "wheat" : k < 0.68 ? "earth" : k < 0.86 ? "meadow" : "stubble" }; };
const HUE = { pasture: [0.62, 1.12, 0.42], wheat: [2.1, 1.75, 0.8], earth: [0.8, 0.6, 0.5], meadow: [0.86, 1.2, 0.5], stubble: [1.6, 1.45, 0.9] };
let turf;
function land(from, to, bore) {
  turf ??= (() => {
    // The upper half of the picture is the grass. The lower half, its relief, is not wanted here.
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#75613f"; g.fillRect(0, 0, 512, 512);
    const map = new T.CanvasTexture(c), img = new Image(); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 4;
    img.onload = () => { g.drawImage(img, 0, 0, img.width, img.height / 2, 0, 0, 512, 512); map.needsUpdate = true; }; img.src = artPath("ground/grass_ground");
    return new T.MeshLambertMaterial({ map, vertexColors: true }); })();
  const rows = round((to - from) / 8), n = rail.length, xyz = [], hue = [], uv = [], index = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) {
    const z = from + ((to - from) * j) / rows, u = rail[i];
    // The end of a tunnel is a cliff, so the ground on this side of it knows nothing of the other.
    let y = bore ? country(u, min(max(z, from + 0.1), to - 0.1)) : soil(u, min(max(z, from + 0.1), to - 0.1));
    if (j === 0 && from === EDGE) y = lineHeight(X(u), EDGE);
    xyz.push(X(u), y - (abs(u) < 4 && !bore ? 0.12 : 0), z); uv.push(X(u) / 5, z / 5);
    const field = crop(u + (u > 0 ? 0.1 : -0.1), z + 0.1), wild = 1 - min(1, max(0, (z - 2200) / 160)), k = 0.86 + 0.3 * rough(u * 0.05, z * 0.05), high = min(1, max(0, (y - 52) / 40));
    let c = field ? HUE[field.kind] : z > 4690 ? [0.5, 0.6, 0.95] : z > TOWN[0] ? [0.62, 0.78, 0.62] : [0.72, 1.12, 0.45];
    if (wild) { const h = rough(u * 0.02, z * 0.02 + 50); const w = h > 0.55 ? [0.95, 0.68, 0.72] : [0.9, 1.02, 0.5]; c = c.map((v, a) => v + (w[a] * (1 - 0.4 * high) + 0.1 * high - v) * wild); }
    if (y < 14.6 && z < 2300) c = [0.7, 0.66, 0.6];
    hue.push(...c.map((v) => v * k));
    if (j && i) { const q = j * n + i; if (bore && abs(rail[i] + rail[i - 1]) < 0) continue; index.push(q - n - 1, q - 1, q - n, q - n, q - 1, q); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3)); g.setAttribute("color", new T.Float32BufferAttribute(hue, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals();
  const o = new T.Mesh(g, turf); o.receiveShadow = true; o.matrixAutoUpdate = false; return o;
}
// ---- the railway
function track(u, from, to, parent) {
  const c = X(u);
  for (let z = from; z < to; z += 25) {
    const l = min(25, to - z), m = z + l / 2;
    box(ballast, 0xd8d2c8, c, BED + 0.096, m, 3.97, 0.202, l);
    for (const x of [-0.9, 0.9]) { box(plain, 0x423637, c + x, BED + 0.4, m, 0.13, 0.21, l); box(plain, 0x887f75, c + x, BED + 0.49, m, 0.16, 0.05, l); }
  }
  for (let z = from; z < to; z += 0.85) box(plain, 0x412c25, c, BED + 0.21, z, 3, 0.19, 0.31);
}
function poles(from, to) {
  for (let z = from; z < to; z += 40) {
    const y = soil(-7.6, z);
    cyl(plain, 0x3f3027, X(-7.6), y + 3.6, z, 0.13, 7.6, 0.7, 6);
    for (const h of [6.4, 7]) { box(plain, 0x3f3027, X(-7.6), y + h, z, 1.7, 0.12, 0.12); for (const a of [-0.7, 0.7]) { cyl(plain, 0xaaa188, X(-7.6) + a, y + h + 0.13, z, 0.06, 0.18, 1, 5); if (z + 40 < to) rod(plain, 0x242123, X(-7.6) + a, y + h + 0.2, z, X(-7.6) + a, soil(-7.6, z + 40) + h + 0.2, z + 40, 0.022, 1, 3); } }
  }
}
function fence(u, from, to) {
  for (let z = from; z < to; z += 4) { const y = soil(u, z), Y = soil(u, z + 4); cyl(plain, 0x6b5b48, X(u), y + 0.5, z, 0.06, 1.3, 1, 5); for (const h of [0.45, 0.95]) rod(plain, 0x7b6a55, X(u), y + h, z, X(u), Y + h, z + 4, 0.03, 1, 4); }
}
function signal(u, z, s = 1, off = false) {
  const e = easel(X(u), BED, z, s > 0 ? PI : 0);
  e.cyl(plain, 0xe5e1d6, 0, 3.4, 0, 0.12, 6.8, 0.7, 8); e.cyl(plain, 0x23262a, 0, 0.6, 0, 0.19, 1.2, 1, 8); e.cyl(plain, 0x23262a, 0, 6.95, 0, 0.11, 0.3, 0, 6);
  const a = off ? 0.7 : 0, L = 1.5;
  e.box(plain, 0xb3261f, -0.1 - (L / 2) * cos(a), 6.2 + (L / 2) * sin(a), 0.12, L, 0.32, 0.04, 0, 0, -a); e.box(plain, 0xf2eee2, -0.1 - L * 0.74 * cos(a), 6.2 + L * 0.74 * sin(a), 0.125, 0.16, 0.325, 0.045, 0, 0, -a);
  e.box(plain, 0x23262a, 0.22, 6.2, 0.1, 0.3, 0.55, 0.12); e.ball(lit, off ? 0x59ff9a : 0xff4a30, 0.22, 6.2, 0.2, 0.17);
  for (let h = 1.4; h < 6; h += 0.45) e.box(plain, 0x3a3d40, 0, h, -0.22, 0.34, 0.04, 0.04);
}
function signalBox(u, z) {
  const y = BED, e = easel(X(u), y, z, u < 0 ? PI / 2 : -PI / 2);
  e.box(redbrick, 0xffffff, 0, 1.3, 0, 7, 3, 3.6); e.box(plain, 0xe6dfca, 0, 3.55, 0, 7.1, 1.6, 3.7);
  for (let i = -3; i <= 3; i++) { e.plane(lit, 0x59676c, i * 0.98, 3.75, 1.87, 0.84, 1.05); }
  for (const s of [-1, 1]) for (const i of [-0.9, 0.9]) e.plane(lit, 0x59676c, s * 3.57, 3.75, i, 1.5, 1.05, s * PI / 2);
  for (const s of [-1, 1]) e.box(slate, 0x777a80, 0, 4.95, s * 1.05, 8, 0.14, 2.5, 0, s * 0.42);
  e.plane(board("Thistledown", 2.6, 0.5, { field: "#26452f", font: "bold 60px Georgia" }), 0xffffff, 0, 2.92, 1.88, 2.6, 0.5);
  for (let i = 0; i < 9; i++) e.box(plain, 0x7a5c40, 4 + i * 0.3, 2.5 - i * 0.3, -1, 0.34, 0.08, 1);
}
// The mouth of a tunnel, looking out along `s`. `bores`: where the tracks go in. `top`: how high the wall stands.
function portal(z, s, bores, left, right, top) {
  const H = top - BED, cuts = [left, ...bores.flatMap((b) => [b - 3.75, b + 3.75]), right];
  for (let i = 0; i < cuts.length; i += 2) box(brick, 0xb0a596, X((cuts[i] + cuts[i + 1]) / 2), BED + H / 2 - 0.5, z, cuts[i + 1] - cuts[i], H + 1, 2);
  for (const b of bores) {
    box(brick, 0xb0a596, X(b), BED + 9.6 + (H - 9.6) / 2, z, 7.5, H - 9.6, 2);
    for (let j = 0; j < 17; j++) { const a = ((j + 0.5) * PI) / 17; box(stone, 0xcbb995, X(b) + 4.05 * cos(a), BED + 5.6 + 4.05 * sin(a), z + s * 0.75, 0.95, 0.76, 1, 0, 0, a); }
    for (const q of [-1, 1]) { box(stone, 0xcbb995, X(b + q * 4.05), BED + 2.8, z + s * 0.75, 0.9, 5.6, 1); for (let j = 0; j < 6; j++) box(brick, 0x8f8678, X(b + q * (3.75 - 0.16 * j * j * 0.33)), BED + 6.2 + j * 0.62, z, 0.7 + j * 0.34, 0.68, 1.9); }
  }
  box(stone, 0xc6b79c, X((left + right) / 2), BED + H, z, right - left + 0.8, 0.6, 2.6);
}
function bore(u, from, to) {
  const c = X(u), l = to - from, m = (from + to) / 2;
  for (let z = from; z < to; z += 24) { const L = min(24, to - z), M = z + L / 2; for (const s of [-1, 1]) box(brick, 0x4a4139, c + s * 4.1, BED + 4, M, 1, 10, L + 0.1); box(plain, 0x15120f, c, BED + 9.7, M, 9, 0.5, L + 0.1); box(ballast, 0x6a625a, c, BED - 0.14, M, 8, 0.3, L + 0.1); }
  // A lamp now and then, so the dark goes by.
  for (let z = from + 15; z < to - 4; z += 26) { box(lit, 0xffb257, c - 3.55, BED + 4.6, z, 0.08, 0.2, 0.3); box(plain, 0x2a2521, c - 3.55, BED + 4.75, z, 0.24, 0.08, 0.4); }
}
// ---- what grows and what grazes
const tree = (u, z, h, pine) => { const y = soil(u, z); cyl(plain, pine ? 0x493928 : 0x5a4b3a, X(u), y + h * 0.28, z, h * 0.019, h * 0.6, 0.5, 6); treeCards(pine ? firCrown : oakCrown, pick(pine ? FIR : OAK), X(u), y - 0.3, z, h, h * (pine ? 0.58 : 0.82), rand() * PI); };
const wet = (u, z) => soil(u, z) < 16.4 && z < 2300;
function heather(from, to, n) {
  for (let i = 0; i < n; i++) { const s = rand() < 0.5 ? -1 : 1, u = s * (5.5 + 70 * rand() ** 1.6), z = range(from, to), h = range(0.4, 1); if (wet(u, z)) continue; plane(rand() < 0.3 ? heath : meadowGrass, pick([0x939453, 0x96994b, 0x737843]), X(u), soil(u, z) + 0.35 * h, z, h * 2.4, h, rand() * PI); }
}
function beast(u, z, kind) {
  const e = easel(X(u), soil(u, z), z, rand() * 2 * PI), graze = rand() < 0.6;
  if (kind === "sheep") { const c = pick([0xe4ddcb, 0xd8d0bd]); e.ball(plain, c, 0, 0.72, 0, 0.66, 0.66, 1.05); e.ball(plain, c, 0, 0.8, -0.2, 0.7, 0.6, 0.7); e.ball(plain, 0x2c2724, 0, graze ? 0.32 : 0.98, 0.66, 0.24, 0.28, 0.38); for (const a of [-0.18, 0.18]) for (const b of [-0.3, 0.3]) e.cyl(plain, 0x2c2724, a, 0.24, b, 0.045, 0.5, 1, 5); return; }
  const shaggy = kind === "highland", c = shaggy ? pick([0xa9622c, 0x8c4d22, 0xc08a4e]) : pick([0x3b2a22, 0xe6e0d2, 0x6d3a22, 0x2a2523]);
  e.ball(plain, c, 0, 1.05, 0, 0.86, 0.95, 1.9); e.ball(plain, c, 0, 1.15, 0.5, 0.8, 0.95, 0.9); e.ball(plain, c, 0, 1.05, -0.6, 0.8, 0.95, 0.8);
  if (!shaggy && c !== 0x2a2523) e.ball(plain, 0xf0ebe0, 0.08, 1.05, -0.1, 0.84, 0.7, 0.8);
  const hy = graze ? 0.5 : 1.45; e.rod(plain, c, 0, 1.25, 0.8, 0, hy, 1.3, 0.2, 0.7); e.ball(plain, c, 0, hy, 1.42, 0.34, 0.42, 0.62);
  if (shaggy) for (const s of [-1, 1]) { e.rod(plain, 0xd8ccae, s * 0.14, hy + 0.14, 1.3, s * 0.55, hy + 0.2, 1.36, 0.035); e.rod(plain, 0xd8ccae, s * 0.55, hy + 0.2, 1.36, s * 0.72, hy + 0.5, 1.4, 0.028, 0.3); }
  for (const a of [-0.26, 0.26]) for (const b of [-0.62, 0.6]) e.cyl(plain, c, a, 0.36, b, 0.085, 0.76, 0.8, 6);
}
const herd = (u, z, n, kind, r = 14) => { for (let i = 0; i < n; i++) { const a = rand() * 6.28, q = r * Math.sqrt(rand()); beast(u + cos(a) * q, z + sin(a) * q * 1.3, kind); } };
function stag(u, z, yaw) {
  const e = easel(X(u), soil(u, z), z, yaw), c = 0x7a4a2c;
  e.ball(plain, c, 0, 1.12, 0, 0.5, 0.6, 1.35); e.rod(plain, c, 0, 1.2, 0.5, 0, 1.95, 0.86, 0.17, 0.6); e.ball(plain, c, 0, 2.02, 1, 0.2, 0.24, 0.46); e.ball(plain, 0xd8c8ae, 0, 1.22, -0.66, 0.26, 0.3, 0.16);
  for (const a of [-0.15, 0.15]) for (const b of [-0.48, 0.44]) e.cyl(plain, c, a, 0.5, b, 0.055, 1.02, 0.7, 5);
  for (const s of [-1, 1]) { e.rod(plain, 0x6b5138, s * 0.06, 2.1, 0.92, s * 0.36, 2.55, 0.78, 0.028); e.rod(plain, 0x6b5138, s * 0.36, 2.55, 0.78, s * 0.3, 3, 0.86, 0.022, 0.4); e.rod(plain, 0x6b5138, s * 0.2, 2.32, 0.85, s * 0.26, 2.55, 1.06, 0.018, 0.4); e.rod(plain, 0x6b5138, s * 0.34, 2.65, 0.8, s * 0.52, 2.85, 0.84, 0.018, 0.4); }
}
// ---- buildings
function roof(e, y, w, d, h, tint, over = 0.5, m = slate) { for (const s of [-1, 1]) e.box(m, tint, 0, y + h / 2, (s * d) / 4 + s * over * 0.3, w + over * 2, 0.22, hypot(h, d / 2) + over, 0, s * Math.atan2(h, d / 2)); }
// A row of small houses, backs to the line if `yaw` turns them so.
export function terrace(x, y, z, yaw, n, front, { deep = 8, high = 6.4, tint = 0xffffff, ends = stock } = {}) {
  const e = easel(x, y, z, yaw), W = 9.6, L = n * W;
  e.box(ends, 0xc9bda8, 0, high / 2 - 0.6, 0, L, high + 1.2, deep);
  for (let i = 0; i < n; i++) { const a = (i + 0.5) * W - L / 2; e.plane(front, tint, a, high / 2, deep / 2 + 0.03, W, high); e.plane(front === fronts ? backs : fronts, tint, a, high / 2, -deep / 2 - 0.03, W, high, PI); e.box(ends, 0xb7a88f, a + W / 2 - 0.1, high + deep * 0.3, 0, 0.7, 2.6, 2.3); for (let k = -1; k <= 1; k++) e.cyl(plain, 0xb0683f, a + W / 2 - 0.1, high + deep * 0.3 + 1.6, k * 0.62, 0.15, 0.62, 0.8, 8); }
  roof(e, high, L, deep, deep * 0.3, pick([0x5d6068, 0x54575f, 0x666468]));
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) e.box(ends, 0xc9bda8, (s * (L - 0.5)) / 2, high + (k + 0.5) * deep * 0.075, 0, 0.5, deep * 0.075, deep * (0.87 - k * 0.25));
}
function gasholder(u, z, r, h) {
  const y = soil(u, z), c = 0x4d5a54;
  cyl(plain, 0x6b7468, X(u), y + h * 0.32, z, r * 0.94, h * 0.64, 1, 40); cyl(plain, 0x7b8478, X(u), y + h * 0.66, z, r * 0.94, h * 0.05, 0.8, 40);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * PI, b = ((i + 1) / 18) * 2 * PI, q = (t, k) => [X(u) + r * cos(t), y + k, z + r * sin(t)]; cyl(plain, c, X(u) + r * cos(a), y + h / 2, z + r * sin(a), 0.24, h, 0.8, 7); for (const k of [h * 0.36, h * 0.68, h]) rod(plain, c, ...q(a, k), ...q(b, k), 0.16, 1, 5); rod(plain, c, ...q(a, h * 0.36), ...q(b, h * 0.68), 0.05, 1, 4); rod(plain, c, ...q(b, h * 0.36), ...q(a, h * 0.68), 0.05, 1, 4); }
}
function factory(u, z, yaw, w, d, h) {
  const y = soil(u, z), e = easel(X(u), y, z, yaw);
  e.box(redbrick, 0xd2bcae, 0, h / 2 - 0.5, 0, w, h + 1, d);
  for (let i = 0; i < round(w / 13); i++) for (const s of [-1, 1]) e.plane(warehouse, 0xffffff, -w / 2 + 6.5 + (i * (w - 13)) / max(1, round(w / 13) - 1), h / 2, s * (d / 2 + 0.03), 13, h, s > 0 ? 0 : PI);
  for (let i = 0; i < 3; i++) { const Z = -d / 2 + ((i + 0.5) * d) / 3; e.box(slate, 0x6a6c72, 0, h + 1.1, Z - d * 0.06, w + 0.3, 0.2, d * 0.27, 0, 0.52); e.box(lit, 0x8fa0a6, 0, h + 1.1, Z + d * 0.11, w, 2.3, 0.1); }
  e.box(stock, 0xd9c9ae, 0, h + 0.2, 0, w + 0.6, 0.5, d + 0.6);
}
function chimney(u, z, h) { const y = soil(u, z); cyl(redbrick, 0xc4a594, X(u), y + h / 2, z, 1.7, h, 0.62, 14); cyl(stock, 0xd9c9ae, X(u), y + h - 0.8, z, 1.25, 1, 1, 14); }
function farm(u, z, s) {
  const y = soil(u, z) - 0.1, yaw = s > 0 ? -PI / 2 : PI / 2, e = easel(X(u), y, z, yaw);
  e.box(stone, 0xd8c8aa, 0, 2.7, 0, 13, 6, 7); roof(e, 5.7, 13, 7, 3.2, 0x7b6c5c);
  for (const a of [-5.6, 5.6]) { e.box(stone, 0xc4b294, a, 8.6, 0, 1.2, 2.6, 1.6); e.cyl(plain, 0xb0683f, a, 10.2, 0, 0.17, 0.6, 0.8, 8); }
  for (const h of [1.7, 4.3]) for (const a of [-4.6, -2, 2, 4.6]) { e.box(plain, 0xeae4d4, a, h, 3.52, 1.3, 1.35, 0.08); e.box(plain, 0x38444a, a, h, 3.57, 1.04, 1.1, 0.06); e.box(plain, 0xeae4d4, a, h, 3.6, 0.06, 1.1, 0.06); }
  e.box(plain, 0x35543f, 0, 1.1, 3.55, 1.1, 2.2, 0.12);
  // The barn.
  const b = easel(X(u + s * 3), soil(u + s * 3, z + 24), z + 24, yaw + PI / 2);
  b.box(plain, 0x7a3a2a, 0, 2.6, 0, 15, 5.6, 9); roof(b, 5.4, 15, 9, 3.6, 0x6d6257); for (let i = -7; i <= 7; i++) b.box(plain, 0x6a3123, i, 2.6, 4.53, 0.07, 5.4, 0.05); b.box(plain, 0x241c18, 0, 2, 4.54, 4, 4, 0.06);
  for (let k = 0; k < 3; k++) for (const q of [-1, 1]) b.box(plain, 0x7a3a2a, q * 7.4, 5.8 + k * 1.1, 0, 0.3, 1.2, 7 - k * 2.4);
  for (let i = 0; i < 5; i++) tree(u + range(-6, 14) * s, z - range(10, 22), range(9, 14), false);
  boxWall(u - s * 9, z - 14, z + 34);
}
function boxWall(u, from, to) { for (let z = from; z < to; z += 4) box(stone, 0xb5ab98, X(u), soil(u, z + 2) + 0.35, z + 2, 0.45, 1.3, 4.1); }
let sails;
function windmill(u, z, root) {
  const y = soil(u, z);
  cyl(plain, 0xe9e4d6, X(u), y + 6, z, 3.6, 13, 0.68, 14); cyl(plain, 0x3a3431, X(u), y + 13.4, z, 2.8, 2.2, 0.35, 14); cyl(plain, 0x6a5240, X(u), y + 4.6, z, 4.4, 0.2, 1, 16);
  for (const [a, h] of [[0, 2], [0.5, 7], [-0.5, 10]]) box(plain, 0x31393d, X(u) + (u > 0 ? -1 : 1) * (3.2 - h * 0.09), y + h, z + a, 0.3, 1.4, 0.9);
  const s = new T.Group(), side = u > 0 ? -1 : 1; s.position.set(X(u) + side * 3.1, y + 13.2, z); s.rotation.y = (side * PI) / 2;
  return () => { for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; box(plain, 0x57483a, -sin(a) * 4.2, cos(a) * 4.2, 0, 0.18, 8.6, 0.14, 0, 0, a); for (let k = 0; k < 8; k++) box(plain, 0xf0ebdd, -sin(a) * (1.7 + k * 0.85) + cos(a) * 0.68, cos(a) * (1.7 + k * 0.85) + sin(a) * 0.68, 0, 1.2, 0.72, 0.05, 0, 0, a); } flush(true, s); root.add(s); sails = s; };
}
function ruin(u, z) {
  const y = soil(u, z);
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 2 * PI, h = 9 + 6 * sin(a * 1.0 + 1) + 2 * sin(a * 3.1); box(stone, 0x9d9789, X(u) + 5 * cos(a), y + h / 2 - 1, z + 5 * sin(a), 1.7, h, 1.5, -a + PI / 2); if (i % 5 === 1) box(plain, 0x1a1816, X(u) + 5.05 * cos(a), y + 4.5, z + 5.05 * sin(a), 0.5, 1.7, 1.6, -a + PI / 2); }
  box(stone, 0x9d9789, X(u) + 13, y + 1.6, z + 2, 16, 5, 1.6, 0.2); box(stone, 0x8f8a7e, X(u) + 21, y + 2.6, z + 6, 1.6, 7, 9, 0.2);
  for (let i = 0; i < 16; i++) { const a = rand() * 6.28, r = range(6, 18), s = range(0.6, 1.9); boulder(X(u) + r * cos(a), soil(u + r * cos(a), z + r * sin(a)), z + r * sin(a), s, s * 0.7, s); }
}
function halt(z) {
  const name = "Thistledown";
  for (const s of [-1, 1]) {
    box(stone, 0xb8ab95, X(s * 5.1), BED + 0.45, z, 6, 1.2, 64); box(plain, 0xf0ebdd, X(s * 2.3), BED + 1.06, z, 0.35, 0.03, 64);
    for (const k of [-24, 0, 24]) { const e = easel(X(s * 7.2), BED + 1.05, z + k, s > 0 ? -PI / 2 : PI / 2); e.plane(board(name, 3.6, 0.9, { field: "#26452f", font: "bold 72px Georgia" }), 0xffffff, 0, 2, 0.05, 3.6, 0.9); for (const a of [-1.9, 1.9]) e.cyl(plain, 0xe9e4d6, a, 1.3, 0, 0.07, 2.6, 1, 6); }
    for (const k of [-12, 12]) { const e = easel(X(s * 6.6), BED + 1.05, z + k, s > 0 ? -PI / 2 : PI / 2); e.box(plain, 0x35543f, 0, 0.45, 0, 2.4, 0.08, 0.5); e.box(plain, 0x35543f, 0, 0.85, -0.28, 2.4, 0.5, 0.07); for (const a of [-1, 1]) e.box(plain, 0x2a2d2c, a, 0.22, 0, 0.09, 0.45, 0.5); e.cyl(plain, 0x26452f, 3, 1.7, 0, 0.06, 3.4, 0.7, 7); e.ball(lit, 0xffdf9c, 3, 3.5, 0, 0.42); }
    fence(s * 8.3, z - 32, z + 32);
  }
  const e = easel(X(14.4), soil(14.4, z) + 0.7, z, -PI / 2);
  e.box(redbrick, 0xffffff, 0, 2, 0, 20, 4.6, 7); for (const s of [-1, 1]) for (const a of [-5, 5]) e.plane(station, 0xffffff, a, 2.1, s * 3.54, 10, 4.4, s > 0 ? 0 : PI);
  roof(e, 4.3, 20, 7, 2.8, 0x62656c); for (const a of [-8, 8]) { e.box(redbrick, 0xffffff, a, 7, 0, 1, 2.4, 1.4); }
  e.box(slate, 0x70737a, 0, 3.7, 5, 20, 0.12, 3.4, 0, 0.14); for (let i = 0; i < 40; i++) e.box(plain, 0xf0ebdd, -9.75 + i * 0.5, 3.3, 6.68, 0.32, 0.5, 0.04); for (const a of [-9, -3, 3, 9]) e.cyl(plain, 0x26452f, a, 1.7, 6.4, 0.08, 3.4, 1, 8);
  // The footbridge.
  const f = z + 26; for (const s of [-1, 1]) for (const q of [-1, 1]) box(plain, 0x35543f, X(s * 6.6), BED + 3.9, f + q * 0.9, 0.24, 6, 0.24); box(plain, 0x4c5d52, X(0), BED + 6.8, f, 14.4, 0.2, 2); for (const q of [-1, 1]) box(plain, 0x35543f, X(0), BED + 7.5, f + q, 14.4, 1.2, 0.08);
}

// ---- piece by piece, from north to south
const PIECES = [
  [EDGE, 1416, (root) => {
    root.add(land(EDGE, 1416, true)); track(0, EDGE, 1422, root); bore(0, 1253, 1414);
  }],
  [1416, 1740, (root) => {
    portal(1416, 1, [0], -22, 22, 41); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) boulder(X(s * range(17, 34)), soil(s * 24, 1420) + range(0, 5), 1416 + range(-3, 7), range(7, 15), range(6, 13), range(7, 12));
    root.add(land(1416, 1740)); track(0, 1422, 1740); poles(1440, 1741);
    for (let i = 0; i < 300; i++) { const s = rand() < 0.45 ? -1 : 1, u = s * range(20, 330), z = range(1425, 1740); if (wet(u, z) || rough(u * 0.012, z * 0.012 + 5) < 0.42) continue; tree(u, z, range(9, 19), rand() < 0.85); }
    for (let i = 0; i < 70; i++) { const u = (rand() < 0.4 ? -1 : 1) * range(9, 160), z = range(1425, 1740), k = range(0.8, 4.4); boulder(X(u), soil(u, z), z, k, k * 0.7, k); }
    heather(1424, 1740, 1500); stag(36, 1600, -1.3); stag(41, 1606, -0.6); herd(30, 1690, 7, "highland", 11);
  }],
  [1740, 2064, (root) => {
    root.add(land(1740, 2064)); track(0, 1740, 2064); poles(1761, 2050); ruin(-31, 1822);
    for (let i = 0; i < 260; i++) { const s = rand() < 0.4 ? -1 : 1, u = s * range(18, 330), z = range(1745, 2060); if (wet(u, z) || soil(u, z) < 12 || hypot(u + 31, z - 1822) < 32 || rough(u * 0.012, z * 0.012 + 5) < 0.42) continue; tree(u, z, range(9, 18), rand() < 0.75); }
    for (let i = 0; i < 60; i++) { const u = (rand() < 0.4 ? -1 : 1) * range(9, 160), z = range(1745, 2060), k = range(0.8, 4); boulder(X(u), soil(u, z), z, k, k * 0.7, k); }
    heather(1740, 2060, 1500); herd(34, 1900, 6, "highland", 12); stag(27, 1985, 2.2); signal(-3.6, 2040, 1, true);
  }],
  [2064, 2288, (root) => {
    root.add(land(2064, 2288)); track(0, 2064, 2288);
    // The iron bridge: two girders on stone piers.
    const [a, b] = BRIDGE, n = 14, step = (b - a) / n, red = 0x8f3f2c, S = 3.35;
    for (const s of [-1, 1]) {
      for (const h of [-1.6, 5]) box(plain, red, X(s * S), BED + h, (a + b) / 2, 0.4, 0.45, b - a);
      for (let i = 0; i <= n; i++) { const z = a + i * step; box(plain, red, X(s * S), BED + 1.7, z, 0.3, 6.6, 0.3); if (i < n) { const up = i < n / 2; rod(plain, red, X(s * S), BED + (up ? 5 : -1.6), z, X(s * S), BED + (up ? -1.6 : 5), z + step, 0.12, 1, 5); } }
    }
    for (let i = 0; i <= n; i++) box(plain, 0x6f3222, X(0), BED - 1.4, a + i * step, 7, 0.5, 0.4); box(plain, 0x4a4540, X(0), BED - 0.4, (a + b) / 2, 6.6, 0.7, b - a);
    for (const z of [a + 1, a + 45, b - 45, b - 1]) { const y = soil(0, min(max(z, a + 2), b - 2)); box(stone, 0xb7aa92, X(0), (y + BED - 1.8) / 2 - 1, z, 8.4, BED - y + 0.4, z === a + 1 || z === b - 1 ? 5 : 3.4); box(stone, 0xcbbd9f, X(0), BED - 2.1, z, 9, 0.6, 4); }
    for (let i = 0; i < 190; i++) { const u = (rand() < 0.5 ? -1 : 1) * range(10, 260), z = range(2070, 2285), y = soil(u, z); if (y < RIVER.y + 1.4) continue; tree(u, z, range(8, 17), rand() < 0.35); }
    for (let i = 0; i < 60; i++) { const u = range(-120, 120), z = riverAt(u) + (rand() < 0.5 ? -1 : 1) * range(9, 17), k = range(0.7, 3); boulder(X(u), soil(u, z), z, k, k * 0.7, k); }
    heather(2200, 2288, 300);
  }],
  ...[0, 1, 2, 3].map((k) => { const L = 1702 / 4, from = 2288 + k * L, to = from + L; return [from, to, (root) => {
    root.add(land(from, to)); track(0, from, to); poles(from + (k ? 14 : 20), to + 14);
    for (const s of [-1, 1]) if (k !== 1) fence(s * 11, from, to); else { fence(s * 11, from, 2850); fence(s * 11, 2918, to); }
    const near = (z) => z >= from && z < to;
    // Hedges, thinner in the distance, with an oak standing in them here and there.
    for (const s of [-1, 1]) {
      const bush = (u, z) => { const h = range(1.7, 2.9); treeCards(oakCrown, pick([0x5f7238, 0x6d7a3a, 0x7d8240, 0x566a36]), X(u), soil(u, z) - h * 0.34, z, h * 1.35, h * 2.2, rand() * PI, 2); if (rand() < 0.045) tree(u, z, range(9, 15), false); };
      for (const u of FIELDS.slice(0, 3)) for (let z = from; z < to; z += u > 200 ? 6 : 3.4) if (abs(z - 2884) > 40 || u > 30) bush(s * u, z);
      for (let z = FARMS[0]; z <= FARMS[1]; z += LONG) if (near(z)) for (let u = 26; u < 300; u += u > 130 ? 6 : 3.4) bush(s * u, z);
      for (let z = FARMS[0] + LONG / 2; z < FARMS[1]; z += LONG) if (near(z)) for (const u of [68, 170]) {
        const f = crop(s * u, z).kind;
        if (f === "pasture") herd(s * (u - 14), z, 9, rand() < 0.62 ? "sheep" : "cow", 30);
        if (f === "stubble") for (let i = 0; i < 16; i++) { const a = s * (u + range(-40, 40)), b = z + range(-46, 46), q = rand() * PI; const e = easel(X(a), soil(a, b), b, q); e.rod(plain, 0xc9a552, -0.65, 0.72, 0, 0.65, 0.72, 0, 0.74, 1, 14); }
        if (f === "wheat" || f === "meadow") for (let i = 0; i < 260; i++) { const a = s * (u + range(-48, 48)), b = z + range(-54, 54), h = range(0.6, 0.95); plane(meadowGrass, f === "wheat" ? 0xe0bd62 : 0xa7ae55, X(a), soil(a, b) + 0.3 * h, b, h * 2.6, h, rand() * PI); }
      }
      // Copses on the hills.
      for (let i = 0; i < 90; i++) { const u = s * range(232, 420), z = range(from, to); if (rough(u * 0.02, z * 0.02) > 0.55) tree(u, z, range(10, 17), rand() < 0.25); }
    }
    if (near(2560)) farm(62, 2520, 1);
    if (near(2400)) farm(-88, 2402, -1);
    if (near(2884)) { halt(2884); signalBox(-8.6, 2952); signal(3.7, 2830, 1, true); signal(-3.7, 2960, -1, true); }
    if (near(3180)) { const s = windmill(76, 3172, root); flush(true, root); s(); farm(-70, 3090, -1); }
    if (near(3700)) { farm(74, 3690, 1); for (let i = 0; i < 9; i++) cottage(range(-105, -52), 3560 + i * 21); church(-88, 3640); signal(3.7, 3800, 1, true); }
  }]; }),
  [3990, 4300, (root) => town(root, 3990, 4300)],
  [4300, 4600, (root) => town(root, 4300, 4600)],
  [4600, 4696, (root) => {
    root.add(land(4600, 4696, true)); track(0, 4600, 4700); bore(0, 4601, 4695);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) terrace(X(s * 60 + i * 52 * s), 35.4, 4664, PI, 5, fronts, { high: 9 });
    portal(4600, -1, [0], -30, 30, 35.8); portal(4696, 1, [0, 52, 68], -34, 100, 35.8);
    for (const u of [52, 68]) { bore(u, 4640, 4695); box(plain, 0x050505, X(u), BED + 4, 4642, 8, 10, 0.3); }
  }],
  [4696, END - 112, (root) => {
    const to = END - 112;
    root.add(land(4696, END + 90));
    for (const [u, a] of [[0, 4690], [14, 4760], [27, 4760], [52, 4642], [68, 4642]]) track(u, a, u === 14 || u === 27 ? to - 14 : to, root);
    for (const [u, w] of [[-34, -1], [100, 1]]) for (let z = 4697; z < to + 6; z += 12) { box(stock, 0xcdbfa6, X(u), BED + 6, z + 6, 1.4, 12.6, 12); box(stock, 0xb7a88c, X(u) - w * 0.9, BED + 6, z, 0.9, 12.6, 1.6); box(stone, 0xcfc2a6, X(u), BED + 12.4, z + 6, 2, 0.5, 12); }
    for (const [u, w] of [[-44, 1], [110, -1]]) for (let i = 0; i < 3; i++) terrace(X(u), BED + 11.4, 4732 + i * 56, (w * PI) / 2, 5, i % 2 ? fronts : backs, { high: 9 });
    for (const [u, w] of [[-44, 1], [110, -1]]) box(plain, 0x6a645a, X(u - w * 2), BED + 5, 4790, 18, 12.6, 190);
    // Two spare trains, and a gantry of signals.
    coaches(14, 4790, 3); coaches(27, 4774, 4);
    for (const z of [4742, 4860]) { for (const u of [-5.5, 45.5, 60, 74.5]) cyl(plain, 0x3a3f42, X(u), BED + 4, z, 0.2, 8, 1, 8); box(plain, 0x3a3f42, X(34.5), BED + 7.7, z, 80, 0.5, 0.5); for (const u of [0, 14, 27, 52, 68]) { box(plain, 0x17191b, X(u), BED + 6.8, z + 0.3, 0.6, 1.5, 0.2); ball(lit, u === 0 ? 0x59ff9a : 0xff4a30, X(u), BED + 6.8 + (u === 0 ? 0.3 : -0.3), z + 0.42, 0.24); } }
    signalBox(-21, 4830);
  }],
];
export function coaches(u, z, n) { for (let i = 0; i < n; i++) coach(easel(X(u), BED, z + i * 20.6), i === 0 ? -1 : i === n - 1 ? 1 : 0); }
// One coach of an ordinary train. `end`: which end, if either, the driver sits in.
export function coach(e, end) {
  e.box(plain, 0x2b2e31, 0, 0.85, 0, 2.7, 0.5, 19); for (const s of [-1, 1]) e.plane(coachSide, 0xffffff, s * 1.42, 2.45, 0, 20, 2.55, (s * PI) / 2);
  e.box(plain, 0xb9b8b2, 0, 2.45, 0, 2.8, 2.5, 19.96); e.box(plain, 0x8f9193, 0, 3.78, 0, 2.6, 0.24, 19.9); e.box(plain, 0x7e8082, 0, 3.94, 0, 1.9, 0.14, 19.8);
  for (const q of [-6.6, 6.6]) for (const k of [-1, 1]) { e.rod(plain, 0x1d1f21, -1, 0.56, q + k * 1.1, 1, 0.56, q + k * 1.1, 0.42, 1, 14); }
  if (end) { const z = end * 10; e.box(plain, 0xd9b22c, 0, 2, z, 2.8, 1.6, 0.14); e.box(plain, 0xd9d7cf, 0, 3.3, z, 2.8, 0.9, 0.12); e.box(plain, 0x20262a, 0, 3.05, z + end * 0.08, 2.4, 0.85, 0.06); e.box(plain, 0xd9d7cf, 0, 3.05, z + end * 0.1, 0.1, 0.85, 0.06); for (const s of [-1, 1]) { e.ball(lit, 0xfff1c4, s * 0.95, 1.7, z + end * 0.08, 0.26, 0.26, 0.14); e.rod(plain, 0x222426, s * 0.86, 1.05, z, s * 0.86, 1.05, z + end * 0.6, 0.12, 1, 10); e.rod(plain, 0x3a3d40, s * 0.86, 1.05, z + end * 0.56, s * 0.86, 1.05, z + end * 0.62, 0.25, 1, 14); } }
}
function cottage(u, z) { const e = easel(X(u), soil(u, z), z, rand() < 0.5 ? PI / 2 : PI / 2 + range(-0.5, 0.5)); const w = range(8, 11); e.box(plain, pick([0xe6dcc4, 0xd9cdb4, 0xcfb995]), 0, 1.8, 0, w, 5, 6); roof(e, 4.2, w, 6, 3, pick([0x7b5a42, 0x6f6257, 0x8a5038])); e.box(redbrick, 0xffffff, w * 0.36, 7, 0, 0.9, 2.4, 0.9); for (const s of [-1, 1]) for (const a of [-0.3, 0.3]) e.box(plain, 0x39454b, a * w, 2.2, s * 3.02, 1.2, 1.2, 0.08); e.box(plain, 0x35543f, 0, 1.1, 3.03, 1, 2.1, 0.08); tree(u + range(9, 14), z + 4, range(7, 12), false); }
function church(u, z) { const y = soil(u, z), e = easel(X(u), y, z, 0.2); e.box(stone, 0xbfb5a0, 0, 4, 0, 9, 10, 20); for (const s of [-1, 1]) e.box(slate, 0x666a70, s * 2.5, 10.4, 0, 6.6, 0.3, 21, 0, 0, -s * 0.72); e.box(stone, 0xc6bca6, 0, 9, 13, 7, 19, 7); for (let i = 0; i < 4; i++) e.box(stone, 0xc6bca6, [-3, 3, -3, 3][i], 19.2, 13 + [-3, -3, 3, 3][i], 1, 1.8, 1); e.cyl(slate, 0x5f646a, 0, 23.4, 13, 3.4, 10, 0, 8); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) e.box(plain, 0x2a3036, s * 4.52, 4.4, i * 3.6, 0.1, 4, 1.2); }
function town(root, from, to) {
  root.add(land(from, to)); track(0, from, to); poles(from + 20, to);
  for (const s of [-1, 1]) {
    box(stock, 0xc3b498, X(s * 10.5), BED - 2, (from + to) / 2, 0.6, 7, to - from);
    // Streets run away from the line and along it by turns.
    for (let z = from + 26; z < min(to, 4590); z += 56) {
      const y = soil(s * 40, z);
      if (rough(z * 0.31, s * 7) < 0.24) { factory(s * 40, z, PI / 2, 40, 24, 15); if (z % 3 < 2) chimney(s * 26, z + 24, range(26, 36)); }
      else { terrace(X(s * 24), y, z, (s < 0 ? 1 : -1) * PI / 2, 5, backs); for (let k = 0; k < 6; k++) { const a = z - 24 + k * 9.6; box(stock, 0xb7a88c, X(s * 15.6), y + 0.8, a, 8.6, 1.9, 0.24); if (rand() < 0.5) box(plain, pick([0x5b4a3a, 0x43544a, 0x6b5540]), X(s * 13.4), y + 1, a + 2, 2.2, 2.2, 2); if (rand() < 0.6) { const l = pick([0xe8e4da, 0xb7c7d6, 0xd9a7a0]); box(plain, l, X(s * 16.4), y + 1.6, a + 4, 0.04, 0.9, 1.4); box(plain, 0xf0ece2, X(s * 16.4), y + 1.7, a + 6, 0.04, 0.7, 0.9); rod(plain, 0xdddddd, X(s * 16.4), y + 2.1, a, X(s * 16.4), y + 2.1, a + 9, 0.012, 1, 3); } if (rand() < 0.35) tree(s * 17.5, a + 6, range(5, 8), false); } }
      box(tarmac, 0xffffff, X(s * 36), y - 0.05, z, 7, 0.3, 57);
      for (let k = 0; k < 4; k++) terrace(X(s * (48 + k * 26)), y, z + (k % 2) * 6, ((k % 2 ? 1 : -1) * s * -PI) / 2, 5, k % 2 ? backs : fronts, { high: k === 3 ? 9 : 6.4 });
      if (rand() < 0.4) chimney(s * range(130, 170), z, range(24, 40));
    }
  }
  if (from < 4200) gasholder(-46, 4168, 15, 24); else { gasholder(64, 4470, 17, 28); church(150, 4380); }
}

export function line() {
  const root = new T.Group(); root.name = "Highland Railway south"; scene.add(root);
  const made = [], king = kingsCross(root);
  // Water: the loch and the river, calm and dark, with the sky's colour in them.
  const pond = new T.MeshPhongMaterial({ color: 0x33464f, specular: 0x9fb4bf, shininess: 70, transparent: true, opacity: 0.9 }); pond.userData.dry = true;
  const pool = (w, l, x, y, z) => { const o = new T.Mesh(new T.PlaneGeometry(w, l), pond); o.rotation.x = -PI / 2; o.position.set(x, y, z); root.add(o); return o; };
  const loch = pool(480, 640, X(-252), LOCH.y, 1720), river = pool(960, 130, X(0), RIVER.y, 2132);
  root.visible = false;
  function next() {
    const piece = PIECES[made.length]; if (!piece) return king.build();
    const [from, to, draw] = piece, g = new T.Group(); g.name = "Line " + from; g.matrixAutoUpdate = false; root.add(g);
    seeded(5000 + made.length, () => { draw(g); flush(true, g); });
    for (const o of g.children) if (o.material?.userData?.grass || o.material === meadowGrass) o.castShadow = false;
    made.push({ g, from, to });
    return true;
  }
  let whole = false;
  return {
    root, king, get ready() { return whole; },
    // A piece each frame while there is time. All of them at once for somebody who arrives by magic.
    build(all) { if (whole) return; do if (!next()) { whole = true; break; } while (all); },
    update(dt, p) {
      const z = camera.position.z;
      root.visible = z > 1232;
      if (!root.visible) return;
      lampPower.value = burning(); lightUp();
      for (const { g, from, to } of made) g.visible = z > from - 1150 && z < to + 1150;
      loch.visible = abs(z - 1720) < 1300; river.visible = abs(z - 2132) < 1200;
      if (sails) sails.rotation.z += dt * 0.5;
      king.update(dt, p);
    },
  };
}
