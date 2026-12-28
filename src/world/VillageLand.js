// The lie of Hogsmeade: its stream, streets, plots, snow and lamplight.
// Terrain, collision, planting, people, the map and the models all read their
// positions from here, so nothing in this file may import other game modules.
const { sin, cos, abs, min, max, hypot, atan2, sqrt, floor, round, PI, exp } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const wander = (x, z) => 0.5 + 0.25 * sin(x + 1.7 * sin(z * 0.73)) + 0.25 * sin(z * 1.17 + 1.5 * sin(x * 0.61));

// A curve through the given points, about one point a metre: x, z, then whatever else each carries.
function curve(points, step = 1.2) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[max(0, i - 1)], b = points[i], c = points[i + 1], d = points[min(points.length - 1, i + 2)];
    const n = max(1, round(hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
    }
  }
  out.push([...points.at(-1)]);
  let s = 0;
  return out.map((p, i) => { if (i) s += hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); return { x: p[0], z: p[1], y: p[2], s }; });
}
// The nearest point of a curve, with a coarse box so that distant asks are cheap.
function measured(line, reach) {
  const box = line.reduce((b, p) => [min(b[0], p.x), max(b[1], p.x), min(b[2], p.z), max(b[3], p.z)], [1e9, -1e9, 1e9, -1e9]);
  const runs = [];
  for (let i = 0; i < line.length - 1; i += 12) {
    const part = line.slice(i, i + 13), x = (part[0].x + part.at(-1).x) / 2, z = (part[0].z + part.at(-1).z) / 2;
    runs.push({ i, n: part.length - 1, x, z, r: max(...part.map((p) => hypot(p.x - x, p.z - z))) });
  }
  return (x, z) => {
    if (x < box[0] - reach || x > box[1] + reach || z < box[2] - reach || z > box[3] + reach) return null;
    let best = reach * reach, at = null, t = 0;
    for (const run of runs) {
      if (hypot(x - run.x, z - run.z) - run.r > sqrt(best)) continue;
      for (let i = run.i; i < run.i + run.n; i++) {
        const a = line[i], b = line[i + 1], u = b.x - a.x, v = b.z - a.z, k = clamp(((x - a.x) * u + (z - a.z) * v) / (u * u + v * v || 1));
        const d = (x - a.x - u * k) ** 2 + (z - a.z - v * k) ** 2;
        if (d < best) { best = d; at = i; t = k; }
      }
    }
    if (at === null) return null;
    const a = line[at], b = line[at + 1];
    return { d: sqrt(best), s: mix(a.s, b.s, t), y: mix(a.y, b.y, t), side: (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x) };
  };
}

// The stream comes off the western mountain, passes between the village and the
// station, and ends in a small tarn. Third number: height of the water.
export const tarn = { x: -876, z: 150, y: 18.6, r: 24 };
export const brook = curve([
  [-1046, -232, 47.5], [-1010, -246, 39], [-975, -258, 33.4], [-938, -259, 30.6], [-900, -252, 28.4], [-862, -243, 26.9], [-832, -225, 25.6],
  [-817, -196, 24.4], [-816, -165, 23.2], [-822, -135, 22.3], [-821, -105, 21.5], [-819, -80, 21], [-824, -57, 20.7], [-834, -36, 20.4],
  [-842, -12, 20.1], [-844, 14, 19.9], [-850, 40, 19.6], [-862, 66, 19.3], [-870, 94, 19], [-874, 120, 18.75], [-876, 140, 18.6],
]);
const nearBrook = measured(brook, 24);
export const brookWidth = (s) => 2.9 + 0.55 * sin(s * 0.09) + 0.3 * sin(s * 0.23 + 1);

// Streets, from the south. Width is half the paving.
const road = (name, width, kind, points) => { const line = curve(points); return { name, width, kind, line, near: measured(line, 14) }; };
export const streets = [
  road("High Street", 3.9, "stone", [[-870, 46], [-866, 30], [-861, 10], [-858, -14], [-854, -38], [-852, -58], [-856, -82], [-864, -106], [-874, -128], [-879, -150], [-876, -172], [-867, -192], [-857, -213]]),
  road("Bridge Street", 2.7, "stone", [[-852, -56], [-838, -57], [-824, -57], [-808, -57], [-792, -56], [-776, -56]]),
  road("Tower Wynd", 2.3, "stone", [[-858, -64], [-872, -63], [-886, -67], [-899, -77], [-908, -94], [-914, -114], [-919, -136]]),
  road("Tower Path", 1.6, "stone", [[-919, -136, 26.6], [-927, -152, 28.4], [-940, -163, 30.8], [-955, -166, 33], [-969, -161, 35], [-980, -153, 36.2]]),
  road("Quill Close", 1.9, "stone", [[-874, -127], [-888, -125], [-902, -128], [-917, -134]]),
  road("Cooper’s Yard", 1.5, "stone", [[-862, -101], [-876, -97], [-890, -96], [-909, -96]]),
  road("Cottage Lane", 2, "earth", [[-859, -8], [-874, -5], [-890, -11], [-903, -25], [-908, -44], [-902, -64], [-898, -75]]),
  road("Tarn Road", 1.7, "earth", [[-870, 44], [-881, 60], [-896, 84], [-903, 112], [-901, 138]]),
  road("Millrace Walk", 1.4, "earth", [[-857, -213], [-857, -220], [-854.0, -228.5], [-851.7, -232.9], [-847.1, -241.8], [-844.7, -246.2], [-834, -254], [-820, -243], [-807, -216], [-804, -184], [-808, -148], [-808, -112], [-807, -84], [-809, -58]]),
];
const [high, , , tower] = streets;
export const square = { x: -853, z: -62, r: 12.5 }, yard = { x: -888, z: -96, r: 7.5 }, terrace = { x: -983, z: -152, r: 6 };
const open = [square, yard, terrace];
// Where the ground keeps the shape of the country beyond.
export const centre = { x: -868, z: -88 };
export const settled = (x, z) => smooth(-940, -918, x) * (1 - smooth(-822, -808, x)) * smooth(-236, -214, z) * (1 - smooth(14, 42, z));
const street = (x, z) => 23.05 + 4.6 * smooth(-72, -214, z) + 2.6 * smooth(-868, -922, x) * smooth(20, -60, z);

// The kit's two crossings. half: from the middle to the end of the deck.
export const bridges = [
  { x: -824, z: -57, yaw: 0, base: 22.02, long: 1.2, wide: 1.2, high: 1 },
  { x: -849.37, z: -237.32, yaw: 1.0893, base: 27.05, long: 0.92, wide: 0.76, high: 0.8 },
];
const DECK = [2.76, 2.76, 2.7, 2.54, 2.34, 2.08, 1.8, 1.48, 1.22, 0.75, 0.13, 0, 0];
export function deckAt(x, z) {
  for (const b of bridges) {
    const u = ((x - b.x) * cos(b.yaw) - (z - b.z) * sin(b.yaw)) / b.long, v = ((x - b.x) * sin(b.yaw) + (z - b.z) * cos(b.yaw)) / b.wide;
    if (abs(u) > 6.5 || abs(v) > 1.75) continue;
    const i = abs(u) / 0.6, k = floor(i);
    return b.base + b.high * mix(DECK[k], DECK[k + 1], i - k);
  }
  return -Infinity;
}

// Plots. A type's front is the side of the model that faces the street.
export const KINDS = {
  narrow_shop: { w: 7.24, d: 5.83, h: 10, front: 0, body: 8.2 },
  corner_inn: { w: 12.1, d: 9.12, h: 11, front: 0, body: 8.6 },
  tall_townhouse: { w: 6.09, d: 5.63, h: 12, front: PI / 2, body: 9.6 },
  small_cottage: { w: 5.14, d: 3.75, h: 6, front: PI / 2, body: 4.6 },
  hillside_tower_house: { w: 8.75, d: 10.24, h: 18, front: 0, body: 10.5 },
};
const S = "narrow_shop", H = "tall_townhouse", C = "small_cottage";
const corners = (l, grow = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
  const u = a * (l.w / 2 + grow), v = b * (l.d / 2 + grow);
  return [l.x + u * cos(l.yaw) + v * sin(l.yaw), l.z - u * sin(l.yaw) + v * cos(l.yaw)];
});
function overlap(a, b, gap) {
  if (hypot(a.x - b.x, a.z - b.z) > hypot(a.w, a.d) / 2 + hypot(b.w, b.d) / 2 + gap) return false;
  const p = corners(a, gap / 2), q = corners(b, gap / 2);
  return [a.yaw, a.yaw + PI / 2, b.yaw, b.yaw + PI / 2].every((t) => {
    const f = ([x, z]) => x * cos(t) - z * sin(t), A = p.map(f), B = q.map(f);
    return min(...A) < max(...B) && min(...B) < max(...A);
  });
}
export const lots = [];
let turn = 7;
const chance = () => ((turn = (Math.imul(turn, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
function lot(type, x, z, yaw, size, more = {}) {
  const k = KINDS[type];
  return { type, x, z, yaw, size, w: k.w * size, d: k.d * size, h: k.h * size, seed: chance(), flip: chance() < 0.5, rise: 0.94 + chance() * 0.18, ...more };
}
const free = (l, own, gap) => !lots.some((o) => overlap(l, o, gap)) && corners(l, 0.1).concat([[l.x, l.z]]).every(([x, z]) => {
  const w = nearBrook(x, z);
  if (w && w.d < 7.4) return false;
  if (open.some((o) => hypot(x - o.x, z - o.z) < o.r + 0.4)) return false;
  return streets.every((r) => { const n = r.near(x, z); return !n || n.d > r.width + (r === own ? 0.15 : 0.5); });
});
// Fills one side of a street with houses shoulder to shoulder, following its bends.
function terraceRow(road, side, from, to, types, gap, back = 0.35) {
  const total = road.line.at(-1).s;
  let i = 0, s = from * total;
  while (s < to * total) {
    const type = types[i % types.length], size = type === C ? 1.06 + chance() * 0.16 : 1.02 + chance() * 0.13, setback = back + chance() * 0.5;
    let placed = null;
    for (let tries = 0; tries < 70 && !placed && s < to * total; tries++, s += 0.3) {
      const n = road.line.findIndex((p) => p.s >= s), a = road.line[max(0, n - 3)], b = road.line[min(road.line.length - 1, n + 3)], p = road.line[n];
      const l = hypot(b.x - a.x, b.z - a.z), nx = (-(b.z - a.z) / l) * side, nz = ((b.x - a.x) / l) * side, off = road.width + setback + (KINDS[type].d * size) / 2;
      const c = lot(type, p.x + nx * off, p.z + nz * off, atan2(-nx, -nz), size, { road: road.name });
      if (free(c, road, gap)) placed = c;
    }
    if (!placed) continue;
    lots.push(placed);
    s += placed.w * 0.5;
    i++;
  }
}
lots.push(lot("corner_inn", -838.6, -84.5, -0.86, 1.14, { road: "The Three Broomsticks", flip: false }));
lots.push(lot("hillside_tower_house", -996, -159.4, 1.02, 1.42, { road: "The Tower House", flip: false }));
export const inn = lots[0], towerHouse = lots[1];
// Right of someone walking north is side 1.
terraceRow(high, -1, 0.1, 0.985, [S, H, S, C, H, S, S, H, S, S, H], 0.12);
terraceRow(high, 1, 0.49, 0.985, [H, S, S, H, S, C, H, S], 0.12);
terraceRow(streets[2], 1, 0.1, 0.96, [H, S, C, H, C, S], 0.3);
terraceRow(streets[2], -1, 0.22, 0.98, [C, H, C, S, H, C], 0.5);
terraceRow(streets[4], 1, 0.1, 0.9, [C, H, C], 0.5);
terraceRow(streets[4], -1, 0.1, 0.9, [H, C], 0.5);
terraceRow(streets[6], -1, 0.12, 0.8, [C, C, H, C, C], 2.6, 1);
terraceRow(streets[6], 1, 0.12, 0.8, [C, S, C, C], 3.4, 1.2);
terraceRow(streets[1], -1, 0.62, 0.78, [C], 2, 0.8);
for (const [x, z, yaw, size] of [[-882.5, 40, 1.4, 1.2], [-893, 60, 1.1, 1.12], [-885, 94, -1.2, 1.15], [-913, 104, 1.5, 1.2], [-800, -236, -0.6, 1.2], [-793, -196, -1.5, 1.1], [-797.5, -162, -1.5, 1.18], [-832, -256, 0.4, 1.14], [-936, -140, 1.1, 1.1], [-946, -178, 0.4, 1.12], [-934, -98, 1.4, 1.2], [-930, -62, 1.35, 1.12], [-926, -30, 1.3, 1.18]]) {
  const c = lot(C, x, z, yaw, size, { road: "Outlying" });
  if (free(c, null, 1.5)) lots.push(c);
}
// Back wings: a cottage built on behind, so no row shows a bare back wall.
for (const host of [...lots]) {
  if (host.type !== S && host.type !== H || chance() < 0.3) continue;
  const v = -(host.d / 2 + 1.1), u = (chance() - 0.5) * 2.4, quarter = chance() < 0.5 ? PI / 2 : -PI / 2;
  const w = lot(C, host.x + u * cos(host.yaw) + v * sin(host.yaw), host.z - u * sin(host.yaw) + v * cos(host.yaw), host.yaw + quarter, 0.98 + chance() * 0.2, { road: host.road, wing: true, host });
  lots.splice(lots.indexOf(host), 1);
  if (free(w, null, 0.1)) lots.push(w);
  lots.push(host);
}
// The shops with names over their doors. Each has a room behind it, in castle/Shops.js.
export const SHOPS = {
  broomsticks: { title: "The Three Broomsticks", ink: "#f0c674", board: "#4a1c14", at: [-838.6, -84.5] },
  honeydukes: { title: "Honeydukes", ink: "#ffe3a0", board: "#1f5a4c", at: [-855.7, -105.3], trade: "sweets" },
  zonkos: { title: "Zonko’s Joke Shop", ink: "#ffd23c", board: "#5a2470", at: [-872.1, -105.2], trade: "jokes" },
  scrivenshafts: { title: "Scrivenshaft’s Quills", ink: "#e9dcb8", board: "#1d2f55", at: [-862.7, -77.8], trade: "quills" },
  dervish: { title: "Dervish & Banges", ink: "#e8b45a", board: "#26302c", at: [-861.8, -38], trade: "stars" },
  gladrags: { title: "Gladrags Wizardwear", ink: "#f3d9e6", board: "#5a1f3c", at: [-852.5, -97.2], trade: "robes" },
  post: { title: "Hogsmeade Post Office", ink: "#f4e6c4", board: "#7a1d1a", at: [-865.8, -15.1], trade: "post" },
  puddifoots: { title: "Madam Puddifoot’s", ink: "#8a2f56", board: "#f0c4cf", at: [-890.9, -77.2], trade: "tea" },
  hogshead: { title: "The Hog’s Head", ink: "#a89a80", board: "#241d18", at: [-904.7, -102.5] },
};
for (const [id, s] of Object.entries(SHOPS)) {
  s.lot = lots.filter((l) => !l.wing).reduce((a, b) => (hypot(a.x - s.at[0], a.z - s.at[1]) < hypot(b.x - s.at[0], b.z - s.at[1]) ? a : b));
  s.lot.shop = id;
  if (s.trade) s.lot.trade = s.trade;
}
// Where the doormat lies, and which way out is.
export function doormat(l) {
  const k = l.flip ? -1 : 1, [u, v] = l === inn ? [0, 5.35] : l.type === "narrow_shop" ? [1.9 * k * l.size, 2.29 * l.size + 0.55] : [0.25 * k * l.size, 1.75 * l.size + 0.75];
  return [l.x + u * cos(l.yaw) + v * sin(l.yaw), l.z - u * sin(l.yaw) + v * cos(l.yaw)];
}
// The inn's paved terrace, where its tables stand.
export const apron = { x: inn.x + sin(inn.yaw) * 10.4, z: inn.z + cos(inn.yaw) * 10.4, r: 7.4 };
open.push(apron);
const plain = (x, z, h) => mix(h, street(x, z), settled(x, z));
// Shapes the bare height map into terraces, lanes and stream banks.
export function carve(x, z, h) {
  if (x < -1070 || x > -765 || z < -290 || z > 190) return h;
  let y = plain(x, z, h);
  const path = tower.near(x, z);
  if (path) y = mix(path.y, y, smooth(tower.width + 0.4, tower.width + 6.5, path.d));
  y = mix(36.3, y, smooth(terrace.r + 6, terrace.r + 14, hypot(x - (terrace.x - 5), z - terrace.z + 2)));
  for (const l of lots) {
    const dx = x - l.x, dz = z - l.z;
    if (abs(dx) > 14 || abs(dz) > 14 || l.y === undefined) continue;
    const u = abs(dx * cos(l.yaw) - dz * sin(l.yaw)) - l.w / 2, v = abs(dx * sin(l.yaw) + dz * cos(l.yaw)) - l.d / 2;
    y = mix(l.y, y, smooth(0.7, 3.4, hypot(max(0, u), max(0, v))));
  }
  const w = nearBrook(x, z), pool = hypot(x - tarn.x, z - tarn.z);
  if (w && pool > tarn.r - 6) {
    const half = brookWidth(w.s), out = w.d - half, bed = w.y - 0.62 * (1 - 0.6 * min(1, w.d / half) ** 2) - 0.1 * sin(w.s * 1.3);
    // A cut bank, a little steeper on the village side, and no lower than the water.
    const bank = out < 0 ? bed : w.y - 0.25 + 0.55 * min(out, 1.1) + max(0, out - 1.1) * 0.62 + 0.16 * sin(x * 0.9) * sin(z * 0.8);
    y = min(y, bank);
    if (w.d < half + 5) y = max(y, out < 0 ? bed : min(bank, w.y + 0.3 - max(0, out - 3) * 0.6));
  }
  if (pool < tarn.r + 26) {
    const edge = tarn.r * (1 + 0.16 * sin(atan2(z - tarn.z, x - tarn.x) * 3 + 1)), out = pool - edge;
    y = out < 0 ? tarn.y - 0.2 - 2.1 * smooth(0, -13, out) : max(tarn.y - 0.2 + min(out * 0.28, 1), min(y, tarn.y + 0.1 + out * 0.3));
  }
  for (const b of bridges) for (const e of [-1, 1]) {
    const mx = b.x + cos(b.yaw) * e * 7.7 * b.long, mz = b.z - sin(b.yaw) * e * 7.7 * b.long, dx = x - mx, dz = z - mz;
    const u = abs(dx * cos(b.yaw) - dz * sin(b.yaw)) - 2.75 * b.long, v = abs(dx * sin(b.yaw) + dz * cos(b.yaw)) - 2.4 * b.wide;
    y = mix(b.base + b.high, y, smooth(0, e * ((x - b.x) * cos(b.yaw) - (z - b.z) * sin(b.yaw)) < 7.7 * b.long ? 1.5 : 3.2, hypot(max(0, u), max(0, v))));
  }
  return y;
}
// Each house stands level with the paving at its own door.
export function settle(heightAt) {
  for (const l of lots) {
    if (l.wing) continue;
    const x = l.x + sin(l.yaw) * (l.d / 2 + 0.9), z = l.z + cos(l.yaw) * (l.d / 2 + 0.9);
    l.y = l.road === "The Tower House" ? 36.3 : carve(x, z, heightAt(x, z));
  }
  for (const l of lots) if (l.wing) l.y = l.host.y;
}

// Water level of the stream and tarn here, or −∞ away from them.
export function brookLevel(x, z) {
  if (x < -1050 || x > -805 || z < -270 || z > 185) return -Infinity;
  if (hypot(x - tarn.x, z - tarn.z) < tarn.r * 1.1) return tarn.y;
  const w = nearBrook(x, z);
  return w && w.d < brookWidth(w.s) + 0.5 ? w.y : -Infinity;
}
export const brookDistance = (x, z) => min(nearBrook(x, z)?.d ?? 99, max(0, hypot(x - tarn.x, z - tarn.z) - tarn.r));
export function pavedDistance(x, z) {
  let d = 99;
  for (const r of streets) { const n = r.near(x, z); if (n) d = min(d, n.d - r.width); }
  for (const o of open) d = min(d, hypot(x - o.x, z - o.z) - o.r);
  return d;
}
export const lotDistance = (x, z) => lots.reduce((m, l) => {
  const dx = x - l.x, dz = z - l.z;
  if (abs(dx) > 40 || abs(dz) > 40) return m;
  return min(m, hypot(max(0, abs(dx * cos(l.yaw) - dz * sin(l.yaw)) - l.w / 2), max(0, abs(dx * sin(l.yaw) + dz * cos(l.yaw)) - l.d / 2)));
}, 99);
// How wintry it is: full in the village, thinning raggedly into the autumn country.
export const winter = (x, z) => 1 - smooth(108, 205, hypot((x - centre.x - 12) * 1.06, (z - centre.z - 10) * 0.92) + 26 * (wander(x * 0.045, z * 0.045) - 0.5));
// The slope below the tower house is kept open, so it stands clear above the roofs.
export function vista(x, z) {
  const ax = towerHouse.x - 6, az = towerHouse.z - 3, ux = -905 - ax, uz = -112 - az, k = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz));
  return hypot(x - ax - ux * k, z - az - uz * k) < 14 + 9 * k;
}
// Ground that belongs to the village, which the wild planting leaves alone.
export function townland(x, z) {
  if (x < -1060 || x > -770 || z < -275 || z > 190) return false;
  return vista(x, z) || brookDistance(x, z) < 6 || pavedDistance(x, z) < 4 || lotDistance(x, z) < 4 || settled(x, z) > 0.6;
}
export const inVillage = (x, z) => settled(x, z) > 0.3 || pavedDistance(x, z) < 12 || lotDistance(x, z) < 9;

// Lamp posts along the streets, clear of doors and junctions.
export const lamps = [];
for (const [r, step, from] of [[high, 17, 6], [streets[1], 15, 9], [streets[2], 19, 14], [streets[4], 22, 11], [streets[6], 27, 14], [tower, 24, 14]]) {
  let side = 1;
  for (let s = from; s < r.line.at(-1).s - 3; s += step) {
    const n = r.line.findIndex((p) => p.s >= s), a = r.line[max(0, n - 2)], b = r.line[min(r.line.length - 1, n + 2)], p = r.line[n], l = hypot(b.x - a.x, b.z - a.z);
    side = -side;
    for (const e of [side, -side]) {
      const off = r.width - 0.28, x = p.x - ((b.z - a.z) / l) * off * e, z = p.z + ((b.x - a.x) / l) * off * e;
      if (streets.some((q) => q !== r && (q.near(x, z)?.d ?? 99) < q.width + 0.2) || deckAt(x, z) > 0 || brookDistance(x, z) < 5.2 || lamps.some((o) => hypot(o.x - x, o.z - z) < 9)) continue;
      if (open.some((o) => hypot(x - o.x, z - o.z) < o.r - 1.5)) continue;
      lamps.push({ x, z });
      break;
    }
  }
}
lamps.push({ x: -859.5, z: -52.5 }, { x: -846.4, z: -70.6 }, { x: -847, z: -50.3 }, { x: -893.5, z: -91 }, { x: -977, z: -147 });

// What the terrain shader is told: paving, water near by, trodden earth, lamplight.
export const sheet = { x: -890, z: -60, size: 460, texels: 768 };
export const lampShine = { r: 4.6, power: 0.5 };
export function paintSheet() {
  const n = sheet.texels, out = new Uint8Array(n * n * 4), step = sheet.size / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = sheet.x + (i + 0.5) * step - sheet.size / 2, z = sheet.z + (j + 0.5) * step - sheet.size / 2, k = (j * n + i) * 4;
    const water = brookDistance(x, z);
    out[k + 1] = 255 * clamp(1 - water / 16);
    let stone = 99, earth = 99;
    for (const r of streets) { const q = r.near(x, z); if (q) r.kind === "stone" ? (stone = min(stone, q.d - r.width)) : (earth = min(earth, q.d - r.width)); }
    for (const o of open) stone = min(stone, hypot(x - o.x, z - o.z) - o.r);
    // Edges are kept as distances, so they stay crisp under magnification.
    out[k] = 255 * clamp(0.5 - stone / 5);
    out[k + 2] = 255 * clamp(0.5 - earth / 5);
  }
  const shine = (x, z, r, power) => {
    const reach = r * 2.6, a = floor((x - reach - sheet.x) / step + n / 2), b = floor((z - reach - sheet.z) / step + n / 2), m = Math.ceil((2 * reach) / step);
    for (let j = b; j <= b + m; j++) for (let i = a; i <= a + m; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const d = hypot(sheet.x + (i + 0.5) * step - sheet.size / 2 - x, sheet.z + (j + 0.5) * step - sheet.size / 2 - z) / r, k = (j * n + i) * 4 + 3;
      out[k] = min(255, out[k] + 255 * power * exp(-d * d * 1.5) );
    }
  };
  // Street lamps come and go with the hour: VillageEvening.js adds theirs.
  for (const l of lots) if (!l.wing) shine(l.x + sin(l.yaw) * (l.d / 2 + 1.2), l.z + cos(l.yaw) * (l.d / 2 + 1.2), l.type === C ? 2.2 : l === inn ? 6 : 3.2, l.type === C ? 0.25 : 0.42);
  return out;
}
// Where people walk: along the streets, a little to one side.
export function walk(name, from = 0, to = 1, off = 0) {
  const { line } = streets.find((r) => r.name === name), total = line.at(-1).s, out = [];
  for (let s = from * total; ; s += 9) {
    const last = s >= to * total, n = line.findIndex((p) => p.s >= min(s, to * total - 0.01)), a = line[max(0, n - 2)], b = line[min(line.length - 1, n + 2)], l = hypot(b.x - a.x, b.z - a.z), p = line[max(0, n)];
    out.push([p.x - ((b.z - a.z) / l) * off, p.z + ((b.x - a.x) / l) * off]);
    if (last) return out;
  }
}
