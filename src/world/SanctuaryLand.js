// The lie of the land around the hidden unicorn sanctuary. It sits in a natural
// hollow under the ridge east of the Unicorn Glades, well away from the trail.
// Nothing here may import other game modules: terrain, trees and fog all use it.
const { abs, atan2, cos, exp, hypot, max, min, sin, sqrt } = Math;
export const hollow = { x: 588, y: 46.3, z: -154 };
export const pool = { x: 570.5, y: 45.9, z: -167.5, width: 27, length: 23 };
// A trodden deer track leaves the glade, climbs the ridge, and drops through the
// hollow trunk of a fallen giant into the meadow.
export const track = [
  [503, -247, 48], [517, -238, 48], [527, -231, 50.4], [538, -221, 53.2], [549, -207, 55.2],
  [561, -196, 55], [574, -190, 54.8], [588, -190, 53.6], [600, -190, 51.4],
  [609, -185, 49.2], [611, -181, 48.4], [602, -161, 46.7], [596, -154, 46.4],
];
// The fallen giant, from its roots to its shattered end.
export const giant = {
  from: [611, 48.4, -181], to: [602, 46.7, -161],
  radius: 2.55, inner: 2.1, axis: 1.3,
};
export const elder = { x: 601, z: -135 };
// Where the herd sleeps: grass pressed flat under the old tree.
export const beds = [[596, -139, 1.7], [599.5, -141, 1.5], [595, -134.5, 1.6], [604, -141.5, 1.3]];

export const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// 0 at the centre of the meadow, 1 at its natural edge.
export function meadow(x, z) {
  const dx = x - hollow.x, dz = z - hollow.z, a = atan2(dz, dx);
  return hypot(dx, dz) / (30.5 + 3.4 * sin(2 * a + 0.8) + 2.2 * sin(3 * a - 1) + 1.1 * sin(7 * a));
}
// 0 at the middle of the spring pool, 1 at the waterline.
export function shore(x, z) {
  const dx = x - pool.x, dz = z - pool.z, a = atan2(dz, dx);
  return hypot(dx / 1.18, dz) / (7.2 + 1.1 * sin(2 * a + 2.1) + 0.7 * sin(3 * a) + 0.3 * sin(5 * a + 1));
}
export function alongTrack(x, z) {
  let best = 1e9, y = 0;
  for (let i = 1; i < track.length; i++) {
    const [u, v, h] = track[i - 1], a = track[i][0] - u, b = track[i][1] - v;
    const t = max(0, min(1, ((x - u) * a + (z - v) * b) / (a * a + b * b)));
    const d = hypot(x - u - a * t, z - v - b * t);
    if (d < best) [best, y] = [d, h + (track[i][2] - h) * t];
  }
  return [best, y];
}
// Position along the fallen giant (0 to 1) and signed distance from its axis.
export function alongGiant(x, z) {
  const [u, , v] = giant.from, a = giant.to[0] - u, b = giant.to[2] - v, l = hypot(a, b);
  return [((x - u) * a + (z - v) * b) / (l * l), ((x - u) * b - (z - v) * a) / l];
}
// The player can stand on the trunk after coming down from above.
export function giantTop(x, z) {
  const [t, side] = alongGiant(x, z);
  if (t < 0 || t > 0.96 || abs(side) > giant.radius * 0.8) return -Infinity;
  return giant.from[1] + (giant.to[1] - giant.from[1]) * t + giant.axis +
    sqrt(giant.radius ** 2 - side * side);
}
const near = (x, z) => x > 495 && x < 650 && z > -262 && z < -95;
export function sculpt(x, z, h) {
  if (!near(x, z)) return h;
  const m = meadow(x, z);
  if (m < 2) {
    const a = atan2(z - hollow.z, x - hollow.x);
    // The bank is steep under the ridge, where rock breaks through, and gentle elsewhere.
    const scarp = smooth(0.95, 0.35, abs(a + 2.42));
    const lie = hollow.y + 0.3 * sin(x * 0.13) * cos(z * 0.17) + 0.16 * sin(x * 0.31 + z * 0.23) +
      1.5 * smooth(0.5, 1.05, m) * (1 - scarp);
    h += (lie - h) * smooth(1.75 - 0.6 * scarp, 1 - 0.05 * scarp, m);
    const s = shore(x, z);
    if (s < 1.6) {
      const bed = pool.y + (s < 1 ? -1.25 * (1 - s * s) ** 0.8 : 0.34 * smooth(1, 1.6, s));
      h += (bed - h) * smooth(1.6, 1.12, s);
    }
  }
  const [d, y] = alongTrack(x, z);
  return h + (y - h) * smooth(6.5, 1.9, d) * (m < 0.8 ? smooth(0.5, 0.8, m) : 1);
}
// How open and bright the canopy is here. Mist and gloom give way to it.
export const openness = (x, z) => (near(x, z) ? smooth(1.45, 0.75, meadow(x, z)) : 0);
// Trees of the world forest stay out of the hollow and off the track.
export const cleared = (x, z) =>
  near(x, z) && (meadow(x, z) < 1.55 || alongTrack(x, z)[0] < 7);

// Ground cover for the terrain shader: worn track, lush growth, damp shore, bare earth.
export const cover = { x: 556, z: -180, size: 200, texels: 512 };
// The main trail crosses the glade where the deer track begins.
const trail = [[375, -105], [500, -250], [604, -397]];
function fromTrail(x, z) {
  let best = 1e9;
  for (let i = 1; i < 3; i++) {
    const [u, v] = trail[i - 1], a = trail[i][0] - u, b = trail[i][1] - v;
    const t = max(0, min(1, ((x - u) * a + (z - v) * b) / (a * a + b * b)));
    best = min(best, hypot(x - u - a * t, z - v - b * t));
  }
  return best;
}
export function paintCover() {
  const { x: X, z: Z, size, texels: n } = cover, data = new Uint8Array(n * n * 4);
  const wander = (x, z) => sin(x * 0.9 + 2 * sin(z * 0.37)) * cos(z * 0.8 + sin(x * 0.51));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = X + ((i + 0.5) / n - 0.5) * size, z = Z + ((j + 0.5) / n - 0.5) * size;
      const m = meadow(x, z), s = shore(x, z), w = wander(x, z), k = (j * n + i) * 4;
      const d = alongTrack(x, z)[0];
      // The track fades where the herd fans out over the meadow.
      const fades = smooth(6.5, 13, hypot(x - 592, z + 147));
      let worn = smooth(1.35 + 0.4 * w, 0.3, d) * (0.25 + 0.75 * fades);
      // The path the herd has worn from its beds to the water, round the pool.
      const ring = abs(hypot(x - 588, z + 151) - 15 - 1.6 * sin(atan2(z + 151, x - 588) * 3));
      worn = max(worn, 0.62 * smooth(0.85, 0.2, ring + 0.2 * w) * smooth(0.95, 0.8, m) * smooth(1, 1.2, s));
      let bed = 0;
      for (const [u, v, r] of beds) bed = max(bed, smooth(r * 1.15, r * 0.6, hypot(x - u, z - v)));
      const lush = smooth(1.42 + 0.09 * w, 0.98 + 0.06 * w, m);
      data[k] = 255 * worn;
      data[k + 1] = 255 * max(lush, 0.55 * smooth(6 + w, 2, d),
        0.62 * smooth(30 + 2 * w, 21 + 2 * w, hypot(x - 500, z + 250)) * smooth(2.4 + 0.7 * w, 4.6 + 0.7 * w, fromTrail(x, z)));
      data[k + 2] = 255 * smooth(1.36 + 0.07 * w, 1.02, s);
      data[k + 3] = 255 * bed;
    }
  return data;
}
export const gauss = (x, w) => exp(-((x / w) ** 2));
