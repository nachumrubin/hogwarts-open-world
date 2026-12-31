// The goblins' railway: one great loop. It leaves the platform under the bank, goes down through the whole
// depth of the cavern by tunnels, spirals and hairpins, passes the dragon and the vaults, and climbs home.
// Other lines, which go to other people's vaults, cross and wind about it.
import * as T from "three";

const { sin, cos, PI, min, max, hypot, floor, abs } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
export const C = { x0: -428, x1: -190, z0: -268, z1: -102, lo: 300, hi: 456 };
export const POOL = 304, START = { x: -314, y: 440, z: -107.6 }, VAULT = { x: -414, y: 314, z: -200 }, DEN = { x: -401, y: 308.6, z: -136, yaw: 1.9, size: 2.3 };
// Columns of rock that hold the roof up. The line winds down round the first two.
export const PILLARS = [[-356, -216, 12], [-240, -190, 11], [-296, -150, 7.5], [-340, -178, 4.5], [-262, -238, 6], [-238, -139, 6], [-406, -258, 6.5], [-284, -212, 4]];
const turns = ([x, z], r, from, n, way, y0, y1) => Array.from({ length: n + 1 }, (_, i) => { const a = from + way * i * PI / 4; return [x + sin(a) * r, y0 + (y1 - y0) * i / n, z + cos(a) * r]; });
const PATH = [
  [-314, 440, -111], [-332, 440, -111], [-350, 439, -113], [-367, 436.6, -119], [-381, 433, -130], [-390, 429, -145],
  // Out of the tunnel, and down.
  [-392.5, 420, -160], [-391, 409, -175], [-386, 402.5, -192],
  ...turns(PILLARS[0], 20.5, -PI / 2, 18, -1, 399, 368.6),
  // Over the middle, and back, and back again.
  [-336, 367.4, -235], [-318, 366, -231.5], [-300, 364.4, -231], [-283, 362.4, -227], [-275, 359.6, -215], [-283, 356.4, -203.5], [-300, 353.6, -200], [-313, 350.4, -191], [-310, 347, -178], [-295, 344.6, -171.5], [-277, 342.6, -170],
  [-258, 341.4, -170.2], ...turns(PILLARS[1], 20.5, 0, 13, 1, 340.6, 324),
  // Down through the rock, across the broken place, and under the water.
  [-269, 322.8, -210], [-284, 321.6, -203], [-299, 320.6, -196], [-315, 320, -190], [-327, 319.4, -178], [-329, 318.4, -163], [-339, 317.4, -152], [-354, 316.6, -149],
  [-371, 316, -151.5], [-386, 315.4, -160], [-396.5, 314.6, -172], [-402, 314, -186], [-402.4, 314, -200], [-402.4, 314, -213],
  // On into the dark, and up.
  [-399, 314.6, -229], [-388, 317, -244], [-368, 322, -253], [-342, 329, -256], [-314, 336.6, -256], [-284, 344.8, -255], [-254, 353, -250], [-226, 361.6, -241], [-206, 370.6, -224], [-201.5, 380, -200], [-203, 389.6, -176], [-204, 399, -152], [-210, 408, -130],
  [-227, 417, -116], [-250, 425.6, -111], [-272, 433.4, -110.4], [-292, 439, -111], [-303, 440, -111],
];
export const line = new T.CatmullRomCurve3(PATH.map((p) => V(...p)), true, "centripetal"); line.arcLengthDivisions = 2600;
export const LONG = line.getLength(), DOTS = Array.from({ length: 1201 }, (_, i) => line.getPointAt(i / 1200));
// How far round the loop the nearest point to a place is.
export const at = (x, y, z) => { let b = 1e9, k = 0; DOTS.forEach((q, i) => { const d = hypot(q.x - x, q.y - y, q.z - z); if (d < b) { b = d; k = i / 1200; } }); return k; };
export const STOP = at(-402.4, 314, -200), BURST = at(-390.6, 428, -147), GAP = at(-306, 320.4, -192), FALL = at(-329, 318.6, -166), HEAT = at(-339, 317.4, -152), AWAY = at(-396, 314.6, -171);
export const GAPE = 4.2 / LONG;
export const near = (x, y, z, list = DOTS) => list.reduce((b, q) => min(b, (q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2), 1e9) ** 0.5;
export const beside = (x, z) => DOTS.reduce((b, q) => min(b, hypot(q.x - x, q.z - z)), 1e9);
let seed = 4177; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
// The other lines. Each goes from one hole in the wall to another, by way of the open middle.
export const OTHERS = [];
export function others(n) {
  const all = [...DOTS], rim = (u) => { const w = C.x1 - C.x0 - 16, d = C.z1 - C.z0 - 16, q = ((u % 1) + 1) % 1 * 2 * (w + d); return q < w ? [C.x0 + 8 + q, C.z0 + 8] : q < w + d ? [C.x1 - 8, C.z0 + 8 + q - w] : q < 2 * w + d ? [C.x1 - 8 - (q - w - d), C.z1 - 8] : [C.x0 + 8, C.z1 - 8 - (q - 2 * w - d)]; };
  for (let i = 0; i < 1500 && OTHERS.length < n; i++) {
    const y = 322 + ((OTHERS.length * 0.618034 + 0.1) % 1) * 104 + rnd(-4, 4), u = rnd(), a = rim(u), b = rim(u + rnd(0.3, 0.7)), lean = rnd(-16, 16), k = 3 + floor(rnd(0, 2.99)), list = [V(a[0], y + lean, a[1])];
    for (let j = 1; j <= k; j++) { const f = j / (k + 1); list.push(V(a[0] + (b[0] - a[0]) * f + rnd(-34, 34), y + lean * (1 - 2 * f) + rnd(-2, 2), a[1] + (b[1] - a[1]) * f + rnd(-34, 34))); }
    list.push(V(b[0], y - lean, b[1]));
    const curve = new T.CatmullRomCurve3(list, false, "centripetal"); curve.arcLengthDivisions = 300; const long = curve.getLength(), dots = Array.from({ length: Math.ceil(long / 2) }, (_, j, q) => curve.getPointAt(j / Math.ceil(long / 2 - 1 + 1e-9) > 1 ? 1 : j / Math.ceil(long / 2)));
    if (dots.some((q) => q.x < C.x0 + 6 || q.x > C.x1 - 6 || q.z < C.z0 + 6 || q.z > C.z1 - 6 || near(q.x, q.y, q.z, all) < 4.6 || PILLARS.some(([x, z, r]) => hypot(q.x - x, q.z - z) < r + 3) || (q.y < 334 && hypot(q.x - DEN.x, q.z - DEN.z) < 24) || (hypot(q.x - VAULT.x, q.z - VAULT.z) < 16 && q.y < 330))) continue;
    OTHERS.push({ curve, long, dots }); all.push(...dots);
  }
  return OTHERS;
}
