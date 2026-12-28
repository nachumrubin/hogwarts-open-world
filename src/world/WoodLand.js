// The lie of the Forbidden Forest. It is one wood, from Hagrid's fence to the
// foot of the eastern mountains. The glades, the bog, the hollow and the
// centaurs' moor are openings and changes within it, never separate plots.
// Terrain, light, mist, sound, map and trees all read their shape from here.
import { getHeightAt } from "./TerrainManager";
import { clearings } from "../refuges";
import { openness } from "./SanctuaryLand";
import { den, gloom } from "./HollowLand";
import { streamX } from "./layout";

const { sin, hypot, min, max } = Math;
export const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Slow wandering lines, so that no border runs straight.
const drift = (x, z) => 0.5 * sin(x * 0.021 + 1.3 * sin(z * 0.013)) + 0.5 * sin(z * 0.027 + 1.1 * sin(x * 0.017));
const fray = (x, z) => 0.5 * sin(x * 0.083 + 1.7 * sin(z * 0.061)) + 0.5 * sin(z * 0.097 + 1.3 * sin(x * 0.071));
export const bounds = { left: 205, right: 1090, top: -960, bottom: 805 };
// Metres in from the forest's outer edge.
export function depth(x, z) {
  return min(x - 250, 1052 - x, z + 922, 762 - z) + 24 * drift(x, z) + 8 * fray(x, z);
}
// The centaurs keep a high moor open in the north.
export const moor = (x, z) => 1 - smooth(66, 96, hypot((x - 748) / 1.3, z + 648) + 13 * drift(x * 1.7, z * 1.7) + 5 * fray(x, z));
// Pale birches and turning leaves mark the unicorns' country.
export const glades = (x, z) => 1 - smooth(74, 116, hypot((x - 540) / 1.12, z + 206) + 15 * drift(x * 1.6, z * 1.6) + 6 * fray(x, z));
// Drowned, dead timber round the thestrals' clearing.
export const bog = (x, z) => 1 - smooth(84, 128, hypot((x - 600) / 1.2, z - 450) + 16 * drift(x * 1.5, z * 1.5) + 7 * fray(x, z));
export function wood(x, z) {
  if (x < bounds.left || x > bounds.right || z < bounds.top || z > bounds.bottom) return 0;
  return smooth(-8, 14, depth(x, z)) * (1 - moor(x, z));
}
const near = (x, z) => {
  let open = 0;
  for (const [u, v, , r] of clearings) if (u !== den.x) open = max(open, 1 - smooth(r * 0.5, r + 9, hypot(x - u, z - v)));
  return open;
};
// How much of the sky the canopy shuts out over a spot: 0 in the open.
export function canopy(x, z) {
  const w = wood(x, z);
  if (!w) return 0;
  // The stream keeps a way open to the sky.
  const cut = z > -650 && z < 145 ? 1 - 0.62 * smooth(20, 7, Math.abs(x - streamX(z))) : 1;
  return cut * w * smooth(2, 38, depth(x, z)) * (1 - 0.94 * openness(x, z)) * (1 - 0.52 * glades(x, z)) *
    (1 - 0.34 * bog(x, z)) * (1 - 0.45 * near(x, z)) * 0.86;
}
// The gloom at a point: the hollow is darkest, and it lifts above the treetops.
export function shadeAt(x, y, z) {
  const pit = gloom(x, y, z), c = canopy(x, z);
  if (!c) return pit;
  const h = getHeightAt(x, z);
  return max(pit, c * smooth(31, 17, y - h));
}
// One texel is about 2.4 m. Red is forest floor, green the glades, blue the bog,
// alpha the moor.
export function paintWood(n = 1024) {
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * 2500, z = ((j + 0.5) / n - 0.5) * 2500, w = wood(x, z);
    const k = (j * n + i) * 4;
    if (x > bounds.left && x < bounds.right && z > bounds.top && z < bounds.bottom) data[k + 3] = 255 * moor(x, z);
    if (!w) continue;
    data[k] = 255 * w;
    data[k + 1] = 255 * glades(x, z);
    data[k + 2] = 255 * bog(x, z);
  }
  return data;
}
