// Hogsmeade: sets out the houses, walls, lamps, trees and guests that
// VillageLand.js has planned, and keeps the place alive.
import * as T from "three";
import { yearly } from "../season";
import { burning } from "../air";
import { shack } from "./layout";
import { scene, add, box, block, resort, cyl, plane, plain, lit, stone, flush, paint, texture, day, lampPower, clock, camera, landmark } from "../kit";
import { height, seeded, rand, range, pick, clamp, smooth, hypot, abs, min, max, sin, cos, PI } from "../land";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { leaves } from "../nature";
import { villageKit } from "./VillageKit";
import { villageAir } from "./VillageAir";
import { villagers } from "./Villagers";
import { errands, choppingBlock } from "../Errands";
import { loadVillagers } from "../students";
import { LIGHT, villageEvening } from "./VillageEvening";
import { assignTrades, shopWindows } from "./ShopWindows";
import { shopNames } from "./ShopNames";
import { leftAbout } from "./Left";
import { villageLife } from "./VillageLife";
import { highlands } from "./Highlands";
import { lampposts } from "../lumen";
import { KINDS, lots, inn, lamps, streets, bridges, brook, tarn, square, yard, terrace, centre, brookDistance, brookWidth, pavedDistance, lotDistance, winter, deckAt, vista } from "./VillageLand";

// Chimney pots, in each model's own metres.
const POTS = {
  narrow_shop: [[3.36, 10, -0.55], [-3.27, 9.9, -0.79]], corner_inn: [[4.68, 11, -0.6], [-2.01, 10.6, -0.68]],
  tall_townhouse: [[0.58, 12, 2.73], [0.51, 12, -2.75]], small_cottage: [[-0.2, 6, -2.1]], hillside_tower_house: [],
};
const STONES = [0xffffff, 0xefe9df, 0xdfe3ea, 0xf5e8d6, 0xe2dccf, 0xcfd3d8, 0xf0ddcb, 0xd9e0d6];
// Level places where a cat or a small bird might settle.
const tops = [];
// From a plot's own frame (u along the front, v towards the street) to the world.
export const inPlot = (l, u, v) => [l.x + u * cos(l.yaw) + v * sin(l.yaw), l.z - u * sin(l.yaw) + v * cos(l.yaw)];

// Leaves with snow on them, and the same leaves without.
const laid = [];
// Snow settles on the upper edge of every spray of leaves in the picture.
function laden(source, heavy) {
  const image = source.map.image, w = image.width, h = image.height;
  const map = paint(w, h, (g) => {
    g.drawImage(image, 0, 0);
    const d = g.getImageData(0, 0, w, h), a = d.data, alpha = (x, y) => (y < 0 ? 0 : a[(y * w + x) * 4 + 3]), step = max(2, round(h / 90));
    const out = new Uint8ClampedArray(a);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      if (a[k + 3] < 40) continue;
      const open = 1 - alpha(x, y - step) / 255, patch = 0.5 + 0.5 * sin(x * 0.11 + 3 * sin(y * 0.07)) * sin(y * 0.13 + 2 * sin(x * 0.05));
      const s = clamp(open * 0.9 + heavy * smooth(0.42, 0.8, patch), 0, 0.94), dark = 0.62;
      out[k] = a[k] * dark * (1 - s) + 226 * s;
      out[k + 1] = a[k + 1] * dark * (1 - s) + 232 * s;
      out[k + 2] = a[k + 2] * dark * (1 - s) + 243 * s;
    }
    g.putImageData(new ImageData(out, w, h), 0, 0);
  });
  const m = source.clone();
  m.map = map;
  m.userData = { season: "laden" };
  // The picture itself is pale, to be tinted by the forest that uses it.
  laid.push([m, map, paint(w, h, (g) => { g.drawImage(image, 0, 0); g.globalCompositeOperation = "multiply"; g.fillStyle = "#54704f"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "destination-in"; g.drawImage(image, 0, 0); })]);
  m.onBeforeCompile = source.onBeforeCompile;
  m.customProgramCacheKey = source.customProgramCacheKey;
  return m;
}
const { round } = Math;

// Boulders of the stream: grey, wet at the foot, white on top.
function boulders(items) {
  const map = texture("rock_face_03"), shapes = [0, 1, 2].map((n) => {
    // Joined corners give rounded, water-worn faces.
    const ball = new T.IcosahedronGeometry(1, 2);
    ball.deleteAttribute("normal");
    ball.deleteAttribute("uv");
    const g = mergeVertices(ball), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = 1 + 0.17 * sin(x * 2.3 + n * 2) * sin(z * 2.9 + n) + 0.12 * sin(y * 4.1 + x * 3 + n * 5) + 0.05 * sin(z * 9 + x * 7);
      p.setXYZ(i, x * r, y * r * 0.72, z * r);
    }
    g.computeVertexNormals();
    return g;
  });
  const m = new T.MeshStandardMaterial({ map, roughness: 0.75 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 vPlace,vUpward;varying float vFoot;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 vPlace=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vUpward=normalize(mat3(instanceMatrix)*normal);vFoot=position.y;`);
    s.fragmentShader = "uniform vec4 yearly;varying vec3 vPlace,vUpward;varying float vFoot;\n" + s.fragmentShader.replace("#include <map_fragment>", `
 vec3 face=pow(abs(vUpward),vec3(3.));face/=face.x+face.y+face.z;
 vec3 skin=texture2D(map,vPlace.zy*.45).rgb*face.x+texture2D(map,vPlace.xz*.45).rgb*face.y+texture2D(map,vPlace.xy*.45).rgb*face.z;
 skin=mix(vec3(dot(skin,vec3(.35))),skin,.4)*vec3(.92,.95,.96)*mix(.42,1.,smoothstep(-.35,.25,vFoot));
 skin=mix(skin,skin*vec3(.62,.85,.4),.6*smoothstep(.1,.5,vUpward.y)*smoothstep(.45,.0,vFoot));
 diffuseColor.rgb*=mix(skin,vec3(.66,.7,.78),smoothstep(.68,.92,vUpward.y+.12*sin(vPlace.x*5.)+(skin.g-.2)*.5)*smoothstep(.12,.4,vFoot)*yearly.x);`);
    s.uniforms.yearly = yearly;
  };
  m.userData.dry = true;
  m.customProgramCacheKey = () => "millrace stones";
  for (const it of items) add(shapes[it.n], m, 0xffffff, it.x, it.y, it.z, it.r * it.w, it.r, it.r, it.a);
  return m;
}

function buildings(kit, chimneys) {
  assignTrades(lots);
  lots.forEach((l, n) => {
    const k = KINDS[l.type], s = l.size, flip = l.flip, turned = flip && k.front ? l.yaw - k.front : l.yaw + k.front;
    const tint = new T.Color(STONES[n % STONES.length]).lerp(new T.Color(0xffffff), l === inn ? 0.8 : 0.25);
    kit.put(l.type, l.x, l.y - 0.06, l.z, turned, [s, s * l.rise, s], { flip, tint });
    // Footings carry each house down to the slope below it.
    const [fx, fz] = inPlot(l, 0, -0.35 * s), tower = l.type === "hillside_tower_house";
    if (!tower) {
      box(stone, 0x8b8a88, fx, l.y - 1.75, fz, l.w * 0.9, 3.7, l.d * (k.front ? 0.6 : 0.78), l.yaw);
      const [sx, sz] = inPlot(l, k.front ? 0 : (flip ? -1.9 : 1.9) * s, (k.front ? 1.7 : 1.85) * s + 0.3);
      if (l !== inn) box(stone, 0xa5a19a, sx, l.y - 0.18, sz, 1.5, 0.56, 0.75, l.yaw);
    }
    const deep = k.front ? 0.62 : l === inn ? 0.86 : 0.82;
    const [bx, bz] = inPlot(l, 0, tower ? 0 : k.front ? 0 : -0.1 * s);
    block(bx, bz, l.w * 0.93, l.d * (tower ? 0.92 : deep), l.y - 4, k.body * s * l.rise + 4, l.yaw);
    POTS[l.type].forEach(([x, y, z], i) => {
      // Not every hearth is lit.
      if ((n * 7 + i * 3) % 5 > 2 && l !== inn) return;
      const mx = flip ? -x : x;
      chimneys.push({ x: l.x + (mx * cos(turned) + z * sin(turned)) * s, y: l.y + y * s * l.rise, z: l.z + (-mx * sin(turned) + z * cos(turned)) * s });
    });
    // Emblems hang square to the wall, over the pavement.
    if (!l.shop && (l.type === "narrow_shop" || (l.type === "tall_townhouse" && l.road === "High Street" && n % 3 === 0))) {
      const size = 1.5, wall = (l.type === "narrow_shop" ? 1.72 : 1.68) * s, [x, z] = inPlot(l, (flip ? -1 : 1) * (l.type === "narrow_shop" ? 0.5 : -1.1) * s, wall + 0.31 * size);
      kit.put("hanging_shop_sign", x, l.y + 3.05 * s * l.rise, z, l.yaw - PI / 2, size, { cell: l.sign ?? (n * 3 + (n >> 2)) % 8 });
    }
  });
}

function crossings(kit) {
  for (const b of bridges) {
    kit.put("stone_arch_bridge", b.x, b.base, b.z, b.yaw, [b.long, b.high, b.wide], { tint: 0xe4e2dc });
    const on = (u, v) => [b.x + u * cos(b.yaw) + v * sin(b.yaw), b.z - u * sin(b.yaw) + v * cos(b.yaw)];
    for (const e of [-1, 1]) {
      // Footings under the piers, and wing walls holding back the approach.
      let [x, z] = on(e * 5.35 * b.long, 0);
      box(stone, 0x7d7c79, x, b.base - 1.35, z, 2.7 * b.long, 3.1, 4.1 * b.wide, b.yaw);
      for (const w of [-1, 1]) {
        [x, z] = on(e * 3.1 * b.long, w * 2.02 * b.wide);
        block(x, z, 6.8 * b.long, 0.4, b.base + 0.7, 3 * b.high, b.yaw);
        [x, z] = on(e * 8.7 * b.long, w * 2.02 * b.wide);
        wall(kit, x, z, b.yaw, 1);
      }
    }
  }
}
// In the yard somebody splits the winter's logs by day: three strokes, and the log falls in two.
function woodcutter() {
  const root = new T.Group(), x = yard.x + 2.6, z = yard.z - 2.2, yaw = 0.5, bx = x + 0.95 * sin(yaw), bz = z + 0.95 * cos(yaw); root.name = "Woodcutter"; scene.add(root);
  const split = choppingBlock(root, bx, height(bx, bz), bz, yaw); block(bx, bz, 0.6, 0.6, height(bx, bz) - 0.5, 1.2);
  let apart = 0;
  const work = errands(root, [{ x, y: height(x, z), z, yaw, far: 45, make: () => loadVillagers().then((create) => create(4, { house: "Gryffindor" })), open: (p) => p.hour > 7 && p.hour < 18.5, does: [["Chop", 0.967 * 4], ["Gather", 2.5], ["Idle", 1.2], ["Chop", 0.967 * 3], ["Gather", 2.5], ["Fold", 6]],
    each: (clip, u, dt) => { const on = clip === "Chop" ? u > 0.967 * 2.5 : clip === "Gather" && u < 1.2; apart = on ? min(1, apart + dt * 3.2) : clip === "Gather" || clip === "Chop" ? 0 : apart; split(apart, clip !== "Chop"); } }]);
  return (dt, p) => { const near = hypot(p.x - x, p.z - z) < 160; root.visible = near; if (near) work(dt, p); };
}

// One length of parapet, following the lie of the ground.
function wall(kit, x, z, yaw, size = 1, clear = 0) {
  const half = 2 * size, ax = x - cos(yaw) * half, az = z + sin(yaw) * half, bx = x + cos(yaw) * half, bz = z - sin(yaw) * half;
  if (clear && [[ax, az], [x, z], [bx, bz]].some(([a, b]) => pavedDistance(a, b) < clear || lotDistance(a, b) < 0.5 || deckAt(a, b) > 0)) return;
  const a = height(ax, az), b = height(bx, bz), low = (a + b) / 2;
  if (abs(a - b) > 2.4) return;
  kit.put("stone_parapet", x, low - 0.08, z, yaw, [size * 1.02, 1.08, 1.15], { roll: Math.atan2(b - a, half * 2), tint: pick([0xffffff, 0xe6e6e6, 0xf1ebe0]) });
  tops.push({ kind: "wall", x, y: low - 0.08 + 0.81 * 1.08, z, yaw, roll: Math.atan2(b - a, half * 2) });
  block(x, z, half * 2, 0.5, min(a, b) - 0.5, abs(a - b) / 2 + 1.35, yaw);
}
function wallAlong(kit, road, side, from, to, off = 0.45, test = () => true) {
  const line = road.line, total = line.at(-1).s;
  for (let s = from * total + 2; s < to * total; s += 4.06) {
    const i = line.findIndex((p) => p.s >= s), a = line[max(0, i - 2)], b = line[min(line.length - 1, i + 2)], l = hypot(b.x - a.x, b.z - a.z), e = road.width + off;
    const x = line[i].x - ((b.z - a.z) / l) * e * side, z = line[i].z + ((b.x - a.x) / l) * e * side;
    if (test(x, z)) wall(kit, x, z, -Math.atan2(b.z - a.z, b.x - a.x), 1, 0.12);
  }
}
function walls(kit) {
  const [high, bridge, wynd, tower, , , lane, tarnRoad, race] = streets;
  // The river side of the lower High Street, open above the water.
  wallAlong(kit, high, 1, 0.02, 0.4);
  wallAlong(kit, high, 1, 0.9, 1);
  wallAlong(kit, bridge, 1, 0.12, 0.3);
  wallAlong(kit, bridge, -1, 0.62, 0.86);
  wallAlong(kit, bridge, 1, 0.56, 0.96);
  wallAlong(kit, tower, -1, 0.1, 0.85, 0.5);
  wallAlong(kit, race, 1, 0.8, 0.98, 0.5);
  wallAlong(kit, race, -1, 0.35, 0.55, 0.5);
  wallAlong(kit, lane, -1, 0.02, 0.98, 0.6, (x, z) => lotDistance(x, z) < 3.2);
  wallAlong(kit, wynd, -1, 0.5, 1, 0.5);
  wallAlong(kit, tarnRoad, 1, 0.12, 0.4, 0.6);
  // The square looks over the stream beside the bridge.
  for (const a of [0.62, 0.92, 1.22]) wall(kit, square.x + sin(a + PI / 2) * (square.r + 0.5), square.z - cos(a + PI / 2) * (square.r + 0.5), -a - PI / 2 + PI / 2 - PI / 2, 1, 0.12);
  for (let a = -0.7; a < 1.5; a += 0.68) wall(kit, terrace.x + cos(a) * (terrace.r + 0.6), terrace.z + sin(a) * (terrace.r + 0.6), -a - PI / 2, 1, 0.1);
}

function furniture(kit) {
  const seats = [], place = (name, l, u, v, turn = 0, size = 1, more) => { const [x, z] = inPlot(l, u, v); kit.put(name, x, height(x, z) - 0.02, z, l.yaw + turn, size, more); if (name !== "outdoor_table") tops.push({ kind: name.slice(7), x, y: height(x, z) - 0.02 + (name === "wooden_bench" ? 0.44 : 0.83) * size, z, yaw: l.yaw + turn }); return [x, z]; };
  // The inn's terrace. Long tables, benches both sides, casks by the porch.
  for (const [u, v, turn] of [[-4.6, 9.3, 0.5], [-0.6, 9.9, 0.1], [3.4, 9, -0.35], [1.4, 13.2, 0.2]]) {
    const [x, z] = place("outdoor_table", inn, u, v, turn, 1.04), yaw = inn.yaw + turn;
    block(x, z, 1.9, 2, height(x, z) - 1, 1.85, yaw);
    for (const e of [-1, 1]) {
      const bx = x + e * 0.82 * cos(yaw), bz = z - e * 0.82 * sin(yaw);
      kit.put("wooden_bench", bx, height(bx, bz) - 0.02, bz, yaw, 1.05);
      for (const q of [-0.42, 0.42]) seats.push({ x: bx + q * sin(yaw), z: bz + q * cos(yaw), yaw: yaw - (e * PI) / 2 });
    }
  }
  for (const [u, v] of [[-5.6, 4.9], [-6.2, 5.5], [-5.2, 5.8], [5.6, 4.2], [6.3, 4.7]]) place("wooden_barrel", inn, u, v, u, range(0.95, 1.15), { tint: pick([0xffffff, 0xe6d8c8]) });
  const [ox, oz] = inPlot(inn, -5.7, 5.4);
  block(ox, oz, 1.9, 1.8, inn.y - 1, 2.2, inn.yaw);
  // Goods and seats by the shop fronts, out of the way of the doors.
  lots.forEach((l, n) => {
    if (l === inn || l.type === "hillside_tower_house" || l.road === "Outlying" || l.wing) return;
    const front = (l.type === "small_cottage" ? 1.6 : 1.7) * l.size, e = l.flip ? -1 : 1;
    if (l.type === "narrow_shop" && n % 2) for (let i = 0; i < 1 + (n % 3); i++) place("wooden_barrel", l, e * (3 - i * 0.05) * l.size * (i === 1 ? 0.78 : 1), front + 0.45 + (i === 2 ? 0.55 : 0), n, range(0.72, 1), { tint: pick([0xffffff, 0xd8c8b8]) });
    if (l.type !== "narrow_shop" && n % 3 === 0) place("wooden_bench", l, (l.type === "small_cottage" ? -1.5 : 1.5) * e * l.size, front + 0.4, PI / 2, 1.05);
  });
  for (const [x, z, yaw] of [[-843.6, -48.8, 0.9], [-884, -101.5, 1.2], [-893.8, -99.6, 0.2], [-986.5, -147.6, 0.5]]) if (brookDistance(x, z) > 4) {
    kit.put("wooden_bench", x, height(x, z) - 0.02, z, yaw, 1.1);
    tops.push({ kind: "bench", x, y: height(x, z) + 0.46, z, yaw });
  }
  // Stacked logs against the cottages.
  for (const l of lots) if (l.type === "small_cottage" && !l.wing && l.seed > 0.45) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 7 - i; j++) {
      const [x, z] = inPlot(l, l.w * 0.47 + 0.28, -0.9 + (j + i / 2) * 0.23);
      add(log, plain, pick([0x5a4432, 0x6b5140, 0x4c3b2e]), x, l.y + 0.1 + i * 0.2, z, 0.22, 0.75, 0.22, l.yaw, 0, PI / 2);
    }
  }
  return seats;
}
const log = new T.CylinderGeometry(0.5, 0.5, 1, 7);

function planting() {
  const fir = laden(leaves(true), 0.5), leaf = holly(), stones = [];
  // Rocks in the stream: the big ones at the edges, small ones making it break.
  for (const p of brook) {
    if (hypot(p.x - tarn.x, p.z - tarn.z) < tarn.r) continue;
    for (let i = 0; i < 2; i++) {
      if (rand() > 0.62) continue;
      const mid = rand() < 0.3, a = range(0, 6.28), off = mid ? range(0, brookWidth(p.s) * 0.7) : brookWidth(p.s) + range(-0.4, 1.5), r = mid ? range(0.22, 0.6) : range(0.3, 1.15);
      const x = p.x + cos(a) * off, z = p.z + sin(a) * off;
      if (bridges.some((b) => hypot(b.x - x, b.z - z) < 4.5) || pavedDistance(x, z) < r + 0.3) continue;
      stones.push({ n: floor(range(0, 2.99)), x, z, y: height(x, z) + r * 0.12, r, w: range(0.9, 1.5), a: range(0, 6.28) });
    }
  }
  const gritty = boulders(stones);
  const cards = (m, tint, x, y, z, h, w, n = 3) => { const a = range(0, 3); for (let i = 0; i < n; i++) plane(m, tint, x, y + h * 0.5 - 0.12, z, w, h, a + (i * PI) / n); };
  // Pines close the village in on the west and north, and stand singly in the gardens.
  let grown = 0;
  for (let i = 0; i < 5200 && grown < 430; i++) {
    const x = range(-1050, -775), z = range(-272, 186), paved = pavedDistance(x, z), lot = lotDistance(x, z), wet = brookDistance(x, z);
    const inner = clamp(1.25 - hypot((x - centre.x) / 62, (z - centre.z) / 135));
    if (vista(x, z) || paved < 5 + inner * 2 || lot < 4.4 || wet < 6 || rand() < inner * 1.06 || x > -800 && z > -120 && z < -40) continue;
    // The hill is thickly wooded, the country by the railway open.
    if (rand() > (x < -925 ? 1 : 0.4)) continue;
    const h = range(6.5, 15) * (inner > 0.3 ? 0.7 : 1), y = height(x, z);
    if (abs(height(x + 1.5, z) - height(x - 1.5, z)) > 3.4) continue;
    cyl(plain, 0x40352e, x, y + h * 0.1, z, 0.16 + h * 0.012, h * 0.34, 0.75, 7);
    if (hypot(x - shack.x, z - shack.z) < 24) continue;
    cards(fir, pick([0xc9d2cc, 0xb4c2bc, 0xdde2e2, 0xa7b7ad]), x, y + 0.2, z, h, h * range(0.5, 0.6));
    block(x, z, 0.5, 0.5, y - 1, 5);
    grown++;
  }
  // Holly and laurel along walls and the stream, with a few red berries.
  for (let i = 0, n = 0; i < 9000 && n < 620; i++) {
    const x = range(-945, -785), z = range(-262, 130), paved = pavedDistance(x, z), lot = lotDistance(x, z), wet = brookDistance(x, z);
    if (paved < 0.9 || lot < 0.5 || wet < 3.7 || !(lot < 2.2 || wet < 7 || paved < 2.4)) continue;
    const h = range(0.55, 1.5), y = height(x, z);
    const w = h * range(1.15, 1.8);
    add(bush, leaf[i % 3 ? 0 : 1], pick([0xffffff, 0xe6e4c8, 0xcfc4a0, 0xd5e2d0, 0xb9c7b4]), x, y - 0.08, z, w, h, w, range(0, 6.28));
    n++;
  }
  return [gritty, ...leaf];
}
const { floor } = Math;
// Sprays of holly, painted once with berries and once without.
function holly() {
  return [0, 1].map((berries) => {
    // Drawn twice over: once with snow on the leaves and once, leaf for leaf, without.
    const strokes = [];
    const map = paint(256, 256, (g, w) => {
      g.clearRect(0, 0, w, w);
      for (let i = 0; i < 620; i++) {
        const a = range(0, 6.28), r = 118 * Math.sqrt(rand()) * (0.8 + 0.2 * sin(a * 5 + 1)), x = 128 + cos(a) * r, y = 132 + sin(a) * r * 0.94, light = i / 620, top = clamp(0.62 - y / 256 + 0.25 * light);
        const white = rand() < top * 1.15 * light;
        g.save();
        g.translate(x, y);
        g.rotate(range(0, 6.28));
        const v = 20 + 62 * light;
        g.fillStyle = white ? `rgb(${205 + v * 0.4},${212 + v * 0.4},${226 + v * 0.3})` : `rgb(${v * 0.62},${v * 0.98},${v * 0.5})`;
        g.beginPath();
        const long = range(7, 13), broad = range(3, 5.4);
        g.ellipse(0, 0, long, broad, 0, 0, 6.3);
        g.fill();
        strokes.push([g.getTransform(), `rgb(${v * 0.62},${v * 0.98},${v * 0.5})`, long, broad]);
        g.restore();
        if (berries && light > 0.5 && i % 9 === 0) { g.fillStyle = "#a3141b"; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + range(-6, 6), y + range(-6, 6), 3.4, 0, 6.3); g.fill(); } }
      }
    });
    const m = new T.MeshLambertMaterial({ map, alphaTest: 0.45, side: T.DoubleSide });
    m.userData.season = "laden";
    laid.push([m, map, paint(256, 256, (g) => {
      strokes.forEach(([at, colour, long, broad], i) => {
        g.setTransform(at); g.fillStyle = colour; g.beginPath(); g.ellipse(0, 0, long, broad, 0, 0, 6.3); g.fill();
        if (berries && i > 310 && i % 9 === 0) { g.fillStyle = "#a3141b"; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(k * 6 - 6, (k % 2) * 6 - 3, 3.4, 0, 6.3); g.fill(); } }
      });
      g.resetTransform();
    })]);
    return m;
  });
}
// Upright and leaning sprays, so a bush has body from above as well.
const bush = mergeGeometries([0, 1, 2, 3, 4, 5, 6].map((i) => {
  const g = new T.PlaneGeometry(1, 1), up = i < 3;
  if (!up) g.rotateX(-1.05);
  g.translate(0, up ? 0.5 : 0.62, up ? 0 : 0.2);
  g.rotateY(up ? (i * PI) / 3 : (i * PI) / 2 + 0.4);
  const n = g.attributes.normal, p = g.attributes.position;
  // Lit as a rounded mass, not as flat cards.
  for (let k = 0; k < n.count; k++) { const v = new T.Vector3(p.getX(k), p.getY(k) + 0.1, p.getZ(k)).normalize(); n.setXYZ(k, v.x, v.y, v.z); }
  return g;
}));

export function village(renderer) {
  const kit = villageKit(renderer), chimneys = [];
  let seats;
  seeded(1692, () => {
    buildings(kit, chimneys);
    crossings(kit);
    walls(kit);
    seats = furniture(kit);
    lamps.forEach((l, i) => {
      l.y = height(l.x, l.z);
      kit.put("street_lantern", l.x, l.y - 0.05, l.z, i * 0.9, 1.22); lampposts.push([l.x, l.y + LIGHT, l.z, 0.45]);
      block(l.x, l.z, 0.3, 0.3, l.y - 1, 4);
    });
    const first = scene.children.length, small = planting();
    flush();
    // Stones and holly are too low for their shadows to be missed.
    for (const o of scene.children.slice(first)) if (small.includes(o.material)) o.castShadow = false;
  });
  const glows = [
    ...lamps.map((l) => ({ x: l.x, y: l.y + LIGHT, z: l.z, size: 2.6, lamp: true })),
    ...lots.filter((l) => l.type !== "small_cottage").map((l) => { const [x, z] = inPlot(l, 0, l.d / 2 + 0.2); return { x, y: l.y + 2, z, size: 3.4 }; }),
  ];
  const doors = lots.filter((l) => l.trade && l.type === "narrow_shop").filter((_, i) => i % 3 === 0).slice(0, 5).map((l) => { const [x, z] = inPlot(l, 0.62 * (l.flip ? -1 : 1) * l.size, 1.7 * l.size + 0.75); return { x, z, yaw: l.yaw }; });
  const mists = Array.from({ length: 34 }, (_, i) => {
    const p = brook[floor((i / 34) * brook.length)], off = i % 3 ? 5 : 22 * sin(i * 2.4);
    return { x: p.x + off, y: p.y + 2.2 + (i % 4) * 0.5, z: p.z + 6 * sin(i * 1.7), phase: (i * 0.618) % 1, trait: [17 + 9 * ((i * 0.37) % 1), 0.1 + 0.05 * (i % 3), 0, 0] };
  });
  const air = villageAir(chimneys, glows, mists), people = villagers(seats, doors), splitting = woodcutter(), beasts = villageLife(tops), windows = shopWindows(lots.filter((l) => l.trade)), peaks = highlands(), evening = villageEvening(air.halo);
  const sweet = lots.find((l) => l.trade === "sweets"), [cx, cz] = inPlot(sweet, -2.1 * (sweet.flip ? -1 : 1), sweet.d / 2 + 1.5), left = leftAbout({ x: cx, z: cz, yaw: sweet.yaw });
  shopNames();
  // The models arrive after the first picture is on the screen.
  setTimeout(() => kit.load().catch((error) => console.warn("Hogsmeade models unavailable", error)), 0);
  return {
    root: kit.root, things: { near: kit.near, resort },
    beasts,
    cart: { x: cx, z: cz, yaw: sweet.yaw },
    windows,
    evening,
    update(dt, p, t, speed = 0) {
      left.update(p);
      const distance = hypot(p.x - centre.x, p.z - centre.z), cold = winter(p.x, p.z) * smooth(95, 45, p.y - max(18, height(p.x, p.z)));
      for (const [m, white, green] of laid) { const map = yearly.value.x > 0.3 ? white : green; if (m.map !== map) m.map = map; }
      lampPower.value = burning();
      kit.update(distance);
      air(distance);
      people(dt, p, t); splitting(dt, p);
      beasts.update(dt, p, speed);
      windows.update(dt, p);
      evening.update(dt, p, distance);
      peaks(smooth(620, 260, distance));
      return { cold: cold * yearly.value.x, near: smooth(620, 260, distance) };
    },
  };
}
