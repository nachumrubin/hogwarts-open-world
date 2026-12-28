import { pool } from "./SanctuaryLand";
import { brookLevel, streets } from "./VillageLand";
// Where the keeper's hut stands. Its floor is level, whatever the hill does.
export const hut = { x: 139, z: 60.5, y: 27.5, yaw: 0.515 };
export const willow = { x: -96, z: -12 };
// On the bluff west of Hogsmeade, looking down on it.
export const shack = { x: -968, z: -38, yaw: 1.45 };
export const island = { x: -405, z: 458 };
export const stationPlatform = {
  x: -773,
  z: -82,
  width: 9,
  length: 76,
  bottom: 22.765,
  top: 23.235,
};
export const railwayBridge = { start: 640, span: 24, count: 15 };
railwayBridge.end = railwayBridge.start + railwayBridge.span * railwayBridge.count;

export const streamX = (z) =>
  804 -
  (z + 650) * 1.04 +
  32 * Math.sin((z + 650) * 0.015) -
  76 * Math.exp(-(((z + 54) / 67) ** 2));
export const streamY = (z) => Math.max(0, 110 * ((110 - z) / 760));
export const lakeBasin = { x: -250, y: 0, z: 305, width: 880, length: 760 };
export const peatBasin = { x: 600, y: 22, z: 450, width: 486, length: 422 };
export const streamChannel = { start: -650, end: 145, width: 9.6 };
const basins = [peatBasin, lakeBasin, pool];
export function waterLevelAt(x, z) {
  const { start, end, width } = streamChannel;
  if (z >= start && z <= end && Math.abs(x - streamX(z)) <= width / 2)
    return streamY(z);
  const brook = brookLevel(x, z);
  if (brook > 0) return brook;
  for (const basin of basins) {
    if (Math.abs(x - basin.x) <= basin.width / 2 && Math.abs(z - basin.z) <= basin.length / 2)
      return basin.y;
  }
  return -Infinity;
}
export const ramp = [
  [-300, -111, 75],
  [-300, -102, 73],
  [-390, -90, 44],
  [-393, -84, 43],
  [-390, -78, 42],
  [-298, -68, 12],
  [-295, -65, 11],
  [-298, -62, 10],
  [-320, -55, 1],
];
export const trails = [
  ramp,
  [
    // From the viaduct across the courtyard, inside the curtain wall.
    [-235, -125, 75],
    [-248, -125, 75],
    [-263, -135, 75],
    [-300, -135, 75],
    [-357, -135, 75],
    [-384, -132, 75],
    [-397, -123, 75],
    [-457, -110, 36],
    [-535, -32, 20],
    [-580, 50, 10],
    [-701, 14],
    [-776, -56],
    [-851, -56],
  ],
  [[-300, -146, 75], [-300, -111, 75]],
  [
    [5, -125, 75],
    [89, -65, 32],
    [101, -35, 20],
    [140, 74, 28],
    [285, 12, 26],
    [375, -105, 36],
    [500, -250, 48],
    [604, -397, 72],
    [805, -490, 94],
    [663, -545, 96],
    [750, -650, 105],
  ],
  [
    [285, 12, 26],
    [465, 109, 26],
    [650, 52, 27],
    [768, 100, 38],
    [800, 100, 42],
    [842, 100, 20],
    [880, 100, 20],
  ],
  [
    [465, 109],
    [530, 295],
    [600, 450],
    [459, 615],
    [221, 684],
    [-250, 672],
  ],
  // Hogsmeade's High Street, every ten metres or so.
  streets[0].line.filter((_, i, all) => i % 9 === 0 || i === all.length - 1).map((p) => [p.x, p.z]),
  [
    [285, 12],
    [326, -322],
    [300, -590],
  ],
  [
    [285, 12],
    [318, 339],
    [300, 694],
  ],
];
export function zone(x, z) {
  if (Math.hypot(x - 880, z - 100) < 80) return 5;
  if (Math.abs(x - 750) < 275 && Math.abs(z + 650) < 250) return 3;
  if (Math.abs(x - 600) < 250 && Math.abs(z - 450) < 225) return 4;
  if (Math.abs(x - 500) < 200 && Math.abs(z + 250) < 225) return 2;
  return x >= 250 && x <= 450 && z >= -600 && z <= 700 ? 1 : 0;
}
