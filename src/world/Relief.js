// The roughness of open ground: hummocks and hollows, knolls, stepped ledges on the hillsides,
// ribbed mountains, and the little gorge that the Highland Stream has cut. It is added to the
// height map before anything is built on it, and leaves alone whatever has to stay level.
import { clearings } from "../refuges";
import { lair } from "./Lair";
import { den } from "./HollowLand";
import { pool } from "./SanctuaryLand";
import { ford, hut, island, shack, streamChannel, streamX, streamY, trails, willow } from "./layout";

const { floor, hypot, min, max, abs, sin } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// One square of noise that repeats, read at several scales. Asking for real noise four
// million times over would be felt by everyone who waits for the game to open.
const N = 256, table = new Float32Array(N * N);
{
  let s = 77123;
  const dice = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let step = 32, k = 1; step >= 1; step /= 2, k *= 0.55) {
    const n = N / step, grid = Float32Array.from({ length: n * n }, () => dice() * 2 - 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i / step, v = j / step, a = floor(u), b = floor(v), x = smooth(0, 1, u - a), y = smooth(0, 1, v - b), at = (p, q) => grid[((b + q) % n) * n + ((a + p) % n)];
      table[j * N + i] += k * ((at(0, 0) * (1 - x) + at(1, 0) * x) * (1 - y) + (at(0, 1) * (1 - x) + at(1, 1) * x) * y);
    }
  }
}
// `size`: metres to one lump.
function lumps(x, z, size) {
  const u = (x / size) * 32 + 65536, v = (z / size) * 32 + 65536, i = floor(u), j = floor(v), a = u - i, b = v - j;
  const p = (j & 255) * N, q = ((j + 1) & 255) * N, l = i & 255, r = (i + 1) & 255;
  return (table[p + l] * (1 - a) + table[p + r] * a) * (1 - b) + (table[q + l] * (1 - a) + table[q + r] * a) * b;
}
// Round places that stay as they are: middle, radius, and how far the change takes.
const level = [
  ...clearings.map(([x, z, , r]) => [x, z, r + 4, 26]), [lair.x, lair.z, lair.r + 6, 26], [den.x, den.z, den.rim + 10, 30], [pool.x, pool.z, 72, 40],
  [hut.x, hut.z, 34, 30], [willow.x, willow.z, 34, 26], [shack.x, shack.z, 42, 40], [island.x, island.z, 26, 10],
];
// The same for boxes: middle, half sides, and how far the change takes.
const boxes = [[-300, -165, 150, 112, 50], [-121, -125, 150, 24, 22], [-580, 50, 112, 66, 30], [-320, -45, 52, 44, 25], [-915, -42, 158, 246, 45], [-765, 325, 26, 960, 26], [-792, 883, 24, 370, 30], [-250, 673, 24, 34, 20]];
export function keep(x, z) {
  let k = 1;
  for (const [u, v, r, w] of level) { const d = hypot(x - u, z - v); if (d < r + w) k = min(k, smooth(r, r + w, d)); if (!k) return 0; }
  for (const [u, v, a, b, w] of boxes) { const d = hypot(max(0, abs(x - u) - a), max(0, abs(z - v) - b)); if (d < w) k = min(k, smooth(0, w, d)); if (!k) return 0; }
  return k;
}
// How deep the stream lies between its walls at each place along it. It opens out where a trail comes near.
const crossings = trails.flat().filter(([x, z]) => z < 160 && z > -660 && abs(x - streamX(z)) < 70);
export function gorge(z) {
  if (z < streamChannel.start || z > 96) return 0;
  let k = smooth(-650, -606, z) * smooth(96, 40, z) * (0.42 + 0.58 * smooth(-0.35, 0.4, sin(z * 0.031) + 0.5 * sin(z * 0.083 + 1)));
  for (const [x, v] of crossings) k *= smooth(16, 52, hypot(z - v, (streamX(z) - x) * 0.6));
  return k;
}

export function roughen(heights, masks, side = 2048) {
  const metre = 2500 / (side - 1);
  // Most of the country is either wholly free or wholly protected. Only along the borders
  // between the two does every point have to be asked about.
  const C = 8, wide = Math.ceil(side / C) + 1, rough = new Float32Array(wide * wide);
  for (let b = 0; b < wide; b++) for (let a = 0; a < wide; a++) rough[b * wide + a] = keep(a * C * metre - 1250, b * C * metre - 1250);
  for (let j = 1; j < side - 1; j++) {
    const z = j * metre - 1250, line = min(1023, Math.round(((z + 1250) * 1023) / 2500)) * 1024;
    const inGorge = z > streamChannel.start - 10 && z < streamChannel.end + 14, sx = inGorge ? streamX(z) : 0, deep = inGorge ? gorge(z) : 0, water = inGorge ? streamY(z) : 0;
    for (let i = 1; i < side - 1; i++) {
      const at = j * side + i, h = heights[at];
      if (h < 1.2) continue;
      const x = i * metre - 1250, m = (line + min(1023, Math.round(((x + 1250) * 1023) / 2500))) * 4;
      const way = masks[m] / 255;
      if (way > 0.62) continue;
      const c = (j >> 3) * wide + (i >> 3), near = rough[c] + rough[c + 1] + rough[c + wide] + rough[c + wide + 1];
      let k = near === 0 ? 0 : near === 4 ? 1 : keep(x, z);
      if (!k) continue;
      // The mask is the path's own softness: nothing on the path, everything ten paces off.
      k *= smooth(0.62, 0.05, way) * smooth(1.2, 5, h);
      const forest = max(masks[m + 1], masks[m + 2], masks[m + 3]) / 255, open = 1 - 0.62 * forest;
      let more = 0, bank = 1;
      if (inGorge) {
        const d = abs(x - sx);
        bank = smooth(6, 20, d);
        if (deep && d < 60) {
          // Rock walls, broken into buttresses, with the lip falling back to the moor behind.
          const out = d + 2.6 * lumps(x, z, 11), wall = smooth(4.8, 10.5, out) * smooth(58, 20, d);
          more += k * deep * wall * max(0, 9.5 + 4.5 * lumps(x, z, 30) - max(0, h - water) * 0.55);
        }
      }
      const slope = hypot(heights[at + 1] - heights[at - 1], heights[at + side] - heights[at - side]) / (2 * metre);
      const steep = smooth(0.16, 0.5, slope), high = smooth(46, 120, h);
      const broad = lumps(x, z, 74), mid = lumps(x + 31, z, 27), fine = lumps(x, z + 17, 9.5);
      // Knolls and hollows, hummocks, and tussocky unevenness underfoot.
      more += k * bank * open * (3.6 * broad * (1 - 0.5 * steep) + (1.7 + 0.8 * steep) * mid + (0.42 + 0.3 * steep) * fine);
      // Hillsides are stepped: turf on the treads, bare rock on the risers.
      if (steep) {
        const rise = 4.6 + 1.6 * broad, q = (h + 3.4 * mid) / rise, f = q - floor(q), step = (floor(q) + smooth(0.32, 0.72, f)) * rise - 3.4 * mid;
        more += k * bank * steep * (1 - 0.8 * forest) * (0.72 + 0.28 * mid) * (step - h) * 0.85;
      }
      if (high) {
        // Mountains are ribbed with buttresses and cut by gullies.
        const rib = 1 - abs(lumps(x + z * 0.24, z, 150)) * 2.1, gully = 1 - abs(lumps(x, z + 60, 52)) * 2.2;
        more += k * high * (13 * (rib - 0.45) + 5.5 * (gully - 0.45)) * (0.35 + 0.65 * smooth(0.12, 0.45, slope));
      }
      heights[at] = max(0.9, h + more);
    }
  }
  bed(heights, side, metre);
}
// On the high ground the stream is given a bed to run in, with banks that hold it. Hollows are
// filled under it and humps cut through, and both run out into the hillside.
function bed(heights, side, metre) {
  const from = -668, to = -306;
  for (let j = Math.ceil((from + 1250) / metre); j * metre - 1250 < to; j++) {
    const z = j * metre - 1250, sx = streamX(z), water = streamY(z);
    const part = smooth(to, -338, z), top = max(0, streamChannel.start + 1 - z), deep = 0.45 + 1.55 * smooth(3, 12, abs(z - ford));
    for (let i = max(1, floor((sx - 62 + 1250) / metre)); i * metre - 1250 < sx + 62; i++) {
      const x = i * metre - 1250, at = j * side + i, d = hypot(abs(x - sx), top * 1.6), h = heights[at];
      const own = part * (1 - smooth(5.2, 36, d) ** 0.7) * smooth(from, from + 12, z);
      if (own <= 0) continue;
      const rim = 0.9 + 0.5 * lumps(x, z, 9.5) + max(0, d - 4.8) * (0.09 + 0.05 * lumps(x, z, 27));
      heights[at] = h + (water - deep + (deep + rim) * smooth(0.7, 4.7, d) - h) * own;
    }
  }
}
