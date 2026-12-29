// The lie of the land south of the map, where the railway runs on to London: a tunnel out of
// the Highlands, a loch, a gorge, farmland, the terraces and King's Cross. Plain arithmetic,
// so the ground, the scenery and the walker all agree.
import { stationPlatform } from "./layout";
import { alleyGround, alleyPlace, BEYOND } from "./AlleyLand";
import { atBurrow, burrowGround, burrowPlace } from "./BurrowLand";

const { abs, min, max, sin, exp, hypot } = Math;
export const EDGE = 1250; // Where the map of Hogwarts ends.
export const TRACK = -765, BED = 22.86, FLOOR = 24.4; // The line, the ballast, and King's Cross's platforms.
export const END = 5000; // The buffers. (u, v) are metres east of the Express's track and south of them.
export const HOGSMEADE = { x: stationPlatform.x, z: -83 };
const smooth = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;

// Tunnels, and the iron bridge over the gorge.
export const TUNNELS = [[1253, 1416], [4600, 4696]], BRIDGE = [2064, 2200];
export const FARMS = [2288, 3960], TOWN = [3990, 4600];
// How far inside a tunnel a point on the line is, from 0 to 1.
export const buried = (z) => max(smooth(1228, 1237, z) * (1 - smooth(1416, 1422, z)), smooth(4594, 4600, z) * (1 - smooth(4696, 4702, z)));
// Where nothing may hang over the side of the train.
export const narrow = (z) => max(smooth(1205, 1232, z) * (1 - smooth(1418, 1440, z)), smooth(4574, 4598, z) * (1 - smooth(4698, 4720, z)), smooth(BRIDGE[0] - 24, BRIDGE[0] - 4, z) * (1 - smooth(BRIDGE[1] + 4, BRIDGE[1] + 24, z)));

const hash = (i, j) => { const q = sin(i * 127.1 + j * 311.7) * 43758.5453; return q - Math.floor(q); };
export function rough(x, z) {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
export const LOCH = { y: 15.6, from: 1470, to: 1985 }, RIVER = { y: 3.2 };
export const riverAt = (u) => 2132 + 16 * sin(u * 0.013) + u * 0.06;
// The country as it would be with no railway through it.
export function country(u, z) {
  const far = abs(u), n = rough(u * 0.011 + 40, z * 0.011) - 0.5, m = rough(u * 0.035, z * 0.035 + 9) - 0.5;
  const wild = 1 - smooth(2210, 2420, z), town = smooth(3900, 4010, z);
  // Bare hills that climb away from the line.
  const calm = 1 - 0.72 * exp(-(((z - 2132) / 105) ** 2)); // Lower hills about the gorge.
  let h = BED + 1 + wild * calm * (smooth(14, 300, far) * (74 + 90 * n) + 13 * m + 9 * n) + (1 - wild) * (1 - town) * (smooth(20, 420, far) * 17 * (1 + 1.4 * n) + 5 * n + 1.3 * m);
  // Over the first tunnel.
  h += 12 * smooth(1452, 1410, z) + 44 * smooth(1410, 1330, z);
  // The loch lies west of the line.
  if (u < 0) { const k = smooth(LOCH.from, LOCH.from + 70, z) * (1 - smooth(LOCH.to - 60, LOCH.to, z)); h = mix(h, 11 - 7 * smooth(30, 90, far) + 90 * smooth(255, 420, far + 26 * sin(z * 0.011)), k * smooth(13, 34, far)); }
  // The gorge.
  const g = abs(z - riverAt(u)); if (z > 1990 && z < 2290) h = mix(-1.4, h, smooth(9, 62, g + 9 * m));
  // London lies a little below the line, and then level with it.
  h = mix(h, BED - 4.6, town * (1 - smooth(4500, 4590, z)));
  if (z > 4500) h = mix(h, 35.5, smooth(4505, 4596, z) * (1 - smooth(4696, 4697, z)));
  if (z > 4696) h = BED;
  return h;
}
export function lineHeight(x, z) {
  if (atBurrow(z)) return burrowGround(x, z);
  if (z > BEYOND) return alleyGround(x, z);
  const u = x - TRACK, far = abs(u), h = country(u, z);
  if ((z > TUNNELS[0][0] && z < TUNNELS[0][1]) || (z > TUNNELS[1][0] && z < TUNNELS[1][1]) || z >= END - 300) return h;
  if (z > BRIDGE[0] && z < BRIDGE[1]) return h;
  // Cuttings and embankments.
  return mix(BED, h, smooth(5, 7 + max(5, abs(h - BED) * 1.7), far));
}

// ---- where you can walk at King's Cross: [u from, u to, v from, v to]
export const HALL = { west: 38, east: 82, mid: 60, north: -112, front: 34 }, WIZARD = { west: -14, east: 8, north: -112, south: 16 };
const FLOORS = [
  [39, 81, 3.4, 33.4], [54.1, 65.9, -106, 3.5], [39, 50.1, -106, 3.5], [69.9, 81, -106, 3.5], // The hall and its platforms.
  [47, 51, 33, 36], [58, 62, 33, 36], [69, 73, 33, 36], [31, 91, 35.4, 68.8], // The doors, and the street before them.
  [-13.4, -2, -106, 2.4], [-13.4, 7.4, 1.9, 15.4], // Platform Nine and Three-Quarters.
];
export const walkable = (x, z, r = 0.29) => { const u = x - TRACK, v = z - END; return FLOORS.some(([a, b, c, d]) => u > a + r * (a % 1 ? 1 : 0) && u < b - r * (b % 1 ? 1 : 0) && v > c && v < d); };
export const south = (z) => z > EDGE + 40;
export const lineGround = (x, z) => (atBurrow(z) ? burrowGround(x, z) : z > BEYOND ? alleyGround(x, z) : z > END - 116 ? FLOOR : lineHeight(x, z));
export function station(x, z) {
  if (atBurrow(z)) return burrowPlace(x, z);
  if (z > BEYOND) return alleyPlace(x, z);
  const u = x - TRACK, v = z - END;
  if (v < -114 || v > 80) return null;
  return u < 24 ? "Platform 9¾" : v > 34.4 ? "King’s Cross" : u > 53 && u < 67 && v < 3 ? "Platforms 9 and 10" : "King’s Cross Station";
}
// Under one of the two roofs.
export const sheltered = (x, z) => { const u = x - TRACK, v = z - END; return v > -112 && v < 40 && ((u > 38 && u < 82 && v < 35) || (u > -14 && u < 8 && v < 16)); };
