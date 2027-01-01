import { EDGE, END, TRACK, lineHeight, lineGround, station } from "./world/LineLand";
import { HOME } from "./world/BurrowLand";
import { scorched } from "./world/Lair";
import { clearings } from "./refuges";
import { wood, glades, bog } from "./world/WoodLand";
import { openness } from "./world/SanctuaryLand";
import * as T from "three";
export const { sin, cos, PI, hypot, abs, min, max, pow, floor } = Math,
  tau = 2 * PI;
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
  mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  let t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
let seed = 16723;
// Variant generation must not consume the world's random sequence.
export function seeded(value, build) {
  const saved = seed;
  seed = value >>> 0;
  try { return build(); } finally { seed = saved; }
}
// The same, for a long job written as a generator: a few milliseconds at a time.
export async function seededSlowly(value, breathe, job) {
  let own = value >>> 0;
  const work = job();
  for (let over = false; !over; ) {
    const saved = seed, start = performance.now();
    seed = own;
    try { do over = work.next().done; while (!over && performance.now() - start < 3); } finally { own = seed; seed = saved; }
    if (!over) await breathe();
  }
}
export const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export const skip = (n) => { for (; n > 0; n--) seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; };
export const range = (a, b) => mix(a, b, rand()),
  pick = (a) => a[floor(rand() * a.length)];
const table = Float32Array.from({ length: 65536 }, () => rand() * 2 - 1);
export function noise(x, z) {
  const i = floor(x),
    j = floor(z),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j),
    k = (i + Math.imul(j, 317)) & 65535;
  return mix(
    mix(table[k], table[(k + 1) & 65535], u),
    mix(table[(k + 317) & 65535], table[(k + 318) & 65535], u),
    v,
  );
}
import { trails, zone, streamX, island, willow, shack, hut, railwayBridge, stationPlatform } from "./world/layout";
import { getHeightAt } from "./world/TerrainManager";
import { deckAt, inVillage, streets } from "./world/VillageLand";
export const roads = trails.map((line) =>
  line.map(([x, z]) => new T.Vector3(x, 0, z)),
);
const grid = new Map();
for (let road of roads)
  for (let i = 1; i < road.length; i++) {
    const { x, z } = road[i - 1],
      a = road[i].x - x,
      b = road[i].z - z,
      d = 1 / (a * a + b * b);
    for (
      let u = floor((min(x, x + a) - 12) / 32);
      u <= floor((max(x, x + a) + 12) / 32);
      u++
    )
      for (
        let v = floor((min(z, z + b) - 12) / 32);
        v <= floor((max(z, z + b) + 12) / 32);
        v++
      ) {
        const k = u * 1000 + v;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push([x, z, a, b, d]);
      }
  }
export function path(x, z) {
  let dist = 144,
    segments = grid.get(floor(x / 32) * 1000 + floor(z / 32));
  if (segments)
    for (let [u, v, a, b, d] of segments) {
      const m = x - u,
        n = z - v,
        t = clamp((m * a + n * b) * d);
      dist = min(dist, (m - a * t) ** 2 + (n - b * t) ** 2);
    }
  return Math.sqrt(dist);
}
// Other places can name themselves: (x, y, z) => name.
export const locators = [];
export const bridge = (x, z) => x >= -235 && x <= 5 && abs(z + 125) < 4.3;
// South of the map the railway has a country of its own.
export const height = (x, z) => (z > EDGE + 1 ? lineHeight(x, z) : getHeightAt(x, z)),
  river = streamX;
export const railDeck = (x, z) =>
  abs(x + 765) < 3.35 && z > railwayBridge.start && z < railwayBridge.end;
export function onStationPlatform(x, z) {
  const { x: centerX, z: centerZ, width, length } = stationPlatform;
  return abs(x - centerX) <= width / 2 && abs(z - centerZ) <= length / 2;
}
export function ground(x, z) {
  if (z > EDGE + 1) return lineGround(x, z);
  if (onStationPlatform(x, z)) return max(height(x, z), stationPlatform.top);
  if (railDeck(x, z)) return 23;
  if (bridge(x, z)) return 75;
  // The entrance hall and the Great Hall stand a few steps above the court.
  if (z > -181 && z < -147.4 && x > -314 && x < -286) return 76.2;
  if (z >= -147.4 && z < -144.3 && abs(x + 300) < 5.6) return 75 + (1.2 * (-144.3 - z)) / 3.1;
  if (z > -178 && z < -152 && x >= -286 && x < -222) return x > -233 ? 76.7 : 76.2;
  if (abs(x - hut.x) < 5 && abs(z - hut.z) < 5.6) {
    const u = x - hut.x, v = z - hut.z, r = hypot(u, v);
    if (r < 4.2) return hut.y + 0.07;
    // One broad step at the door.
    if (r < 5.1 && abs(Math.atan2(u, v) - hut.yaw + 0.34) < 0.24) return hut.y + 0.06;
  }
  return max(height(x, z), deckAt(x, z));
}
export const places = [
  ["The Great Lake", -250, 673, 0, 0.11],
  ["Hogwarts Castle", -300, -127, 0, 0.24],
  ["The Great Hall", -281, -165, PI / 2, 0.1],
  ["Hagrid’s Hut", 148, 74, -0.48, 0.04],
  ["Unicorn Glades", 503, -243, 1.35, -0.02],
  ["Quidditch Pitch", -580, 79, 0, 0.36],
  ["Hogsmeade", -856.8, -30.5, 0.13, 0.04],
  ["Hogsmeade Station", -769.6, -56, 0.29, 0.195],
  ["The Viaduct", -129, -125, -1.57, 0.13],
  ["Boathouse Cove", -320, -28, 0, 0.04],
  ["Highland Stream", streamX(-540) - 4.2, -540, -2.33, 0.02],
  ["Sunken Circle", -250, 377, 0, 0.09],
  ["Aragog’s Hollow", 880, 109, 0, 0.01],
  ["Hippogriff Rise", 198, -45, 0, 0.03],
  ["Centaur Highlands", 750, -642, 0, 0],
  ["Thestral Bog", 600, 458, 0, 0],
  ["Forbidden Forest", 285, 12, 0, 0],
  ["Siren’s Rest", island.x, island.z + 3, 0, -0.25],
  ["Whomping Willow", willow.x + 13, willow.z + 28, -0.433, 0.36],
  ["The Shrieking Shack", shack.x + 24, shack.z + 5, -1.45, 0.12],
  ["King’s Cross", TRACK + 60, END + 66.5, 0, 0.16],
  ["The Leaky Cauldron", TRACK + 65, END + 60, Math.PI, 0.12],
  ["The Burrow", HOME.x + 3.5, HOME.z + 35, -0.02, 0.2],
];
export function location(x, y, z) {
  if (z > EDGE + 1) return station(x, z) ?? "The Line South";
  for (const name of locators) { const found = name(x, y, z); if (found) return found; }
  if (scorched(x, z, 4) && y < height(x, z) + 40) return "Dragon’s Lair";
  if (hypot(x - willow.x, z - willow.z) < 34) return "Whomping Willow";
  if (hypot(x - shack.x, z - shack.z) < 30) return "The Shrieking Shack";
  if (openness(x, z) > 0.45 && y < height(x, z) + 40) return "Unicorn Sanctuary";
  if (hypot(x - island.x, z - island.z) < 17 && y > -2) return "Siren’s Rest";
  if (y < -20 && hypot(x+215,z-337)<23) return "Durmstrang Ship";
  if (y < -25 && hypot(x+250,z-355)<30) return "Sunken Circle";
  if (y < -15 && hypot(x+250,z-337)<60) return "The Pearl Court";
  if (y < -55) return "The Western Trench";
  if (y < 0 && height(x, z) > -12) return "The Shallows";
  if (y < 0) return "The Black Depths";
  if (bridge(x, z)) return "The Viaduct";
  if (hypot(x + 399, z + 292) < 18) return "The Crystal Hollow";
  if (hypot(x - 198, z + 52) < 19) return "Hippogriff Rise";
  if (abs(x + 773) < 25 && abs(z + 80) < 145) return "Hogsmeade Station";
  if (x < -795 && inVillage(x, z)) {
    if (hypot(x + 853, z + 62) < 13) return "Hogsmeade Square";
    return streets.slice(2, 6).find((s) => (s.near(x, z)?.d ?? 99) < s.width + 1)?.name ?? "Hogsmeade";
  }
  if (abs(x + 580) < 95 && abs(z - 50) < 53) return "Quidditch Pitch";
  if (hypot(x - 140, z - 60) < 50) return "Hagrid’s Hut";
  if (hypot(x + 320, z + 40) < 36) return "Boathouse Cove";
  if (abs(x + 300) < 112 && abs(z + 180) < 75) return "Hogwarts Castle";
  if (hypot((x + 250) / 400, (z - 350) / 300) < 1.15) return "The Great Lake";
  // The forest names its own places by their borders, wherever those wander.
  const area = zone(x, z);
  if (area !== 5 && y < height(x, z) + 60 && wood(x, z) > 0.4) {
    if (glades(x, z) > 0.5) return "Unicorn Glades";
    return bog(x, z) > 0.5 ? "Thestral Bog" : "Forbidden Forest";
  }
  if (area === 1 || area === 2 || area === 4) return "The Highlands";
  return [
    "The Highlands",
    "Forbidden Forest",
    "Unicorn Glades",
    "Centaur Highlands",
    "Thestral Bog",
    "Aragog’s Hollow",
  ][area];
}
