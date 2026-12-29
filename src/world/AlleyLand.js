// The lie of Diagon Alley. It stands by itself far south of King's Cross, where nothing else is,
// and is only reached through the Leaky Cauldron. Plain arithmetic, so that the houses, the paving
// and the walker agree. `s` is how many metres up the street from the brick arch, `u` how far to the right.
const { sin, cos, max, min, abs, hypot } = Math;
export const LINE_END = 5000; // The buffers of King's Cross, as LineLand has them.
export const BEYOND = LINE_END + 150; // South of here the Muggles have nothing.
export const ALLEY = { x: -705, z: LINE_END + 420, y: 24.4 };
export const YARD = { half: 2.9, deep: 7.4 };
// Its other front door: on the street before King's Cross, between a bookshop and a record shop.
export const PUB = { x: -699, z: LINE_END + 67.9, y: 24.4, yaw: Math.PI };
export const SQUARE = [111, 131], TOP = 131; // The open place before the bank, and the foot of its steps.
export const KNOCK = { s: 102.5, half: 1.9, long: 44 };
const step = (a, b, v) => { v = max(0, min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export const X = (u) => ALLEY.x + u, Z = (s) => ALLEY.z - s, inAlley = (z) => z > BEYOND && z < BEYOND + 700;

// The middle of the street wanders, and the houses crowd in and draw back.
export const middle = (s) => 3.5 * sin(s / 18.5) * step(4, 24, s) * (1 - step(104, 122, s)) + 1.1 * sin(s / 8.5 + 1) * step(6, 30, s) * (1 - step(96, 112, s));
export function edge(side, s) {
  const place = side < 0 ? 3.9 * step(50, 55, s) * (1 - step(66, 71, s)) : 1.1 * step(24, 30, s) * (1 - step(38, 44, s));
  const wide = 2.95 + 0.38 * sin(s / 7 + side) + place - 0.1 * (1 - step(2, 9, s)) + 8.15 * step(SQUARE[0] - 4.6, SQUARE[0], s);
  return middle(s) + side * wide;
}
// It climbs, gently and then less gently, to the bank.
// Pavements along both sides stand a hand above the setts.
export const PATH = 1.05, kerb = (s) => 0.1 * step(2, 5, s) * (1 - step(94, 98, s));
const climb = (s) => 4.6 * step(6, 112, s) + 0.16 * sin(s / 5.2) * step(8, 20, s) * (1 - step(100, 110, s));
// Knockturn Alley goes down to the right. `q`: how far along it.
export const crook = (q) => KNOCK.s - 0.3 - 3.2 * step(9, 27, q) + 0.7 * sin(q / 4.6) * step(5, 14, q);
export const drop = (q) => climb(KNOCK.s) - 0.085 * max(0, q - 1.5);
export const mouth = edge(1, KNOCK.s);
export function rise(u, s) {
  const q = u - mouth;
  if (q > 0 && q < KNOCK.long + 8 && s > 90 && s < SQUARE[0] - 0.4) return drop(q);
  const k = kerb(s); if (!k) return climb(max(0, s));
  return climb(s) + k * (1 - step(PATH - 0.05, PATH + 0.05, min(u - edge(-1, s), edge(1, s) - u)));
}
export const alleyGround = (x, z) => {
  const u = x - ALLEY.x, s = ALLEY.z - z;
  // Three broad steps up to the doors of Gringotts.
  if (s > TOP && abs(u) < 9) return ALLEY.y + climb(TOP) + min(5, Math.ceil((s - TOP) / 0.42)) * 0.17;
  return ALLEY.y + rise(u, s);
};
export const arch = { open: 0, half: 1.42 };
// Where somebody `r` wide can stand.
export function clear(x, z, r = 0.29) {
  const u = x - ALLEY.x, s = ALLEY.z - z;
  if (s < 0.3) return s > -YARD.deep + r && ((s < -0.3 - r && abs(u) < YARD.half - r) || (arch.open > 0.8 && s > -0.9 && abs(u) < arch.half - r * 0.8));
  if (s < 1.4) return arch.open > 0.8 || s > 0.6 ? abs(u) < (s < 0.9 ? arch.half - r * 0.8 : 3) : false;
  if (s > TOP) return s < TOP + 4.1 - r && abs(u) < 7.4 - r;
  const q = u - mouth;
  if (q > -1.2 && q < KNOCK.long && abs(s - crook(max(0, q))) < KNOCK.half - r) return true;
  return u > edge(-1, s) + 0.62 + r && u < edge(1, s) - 0.62 - r && s < TOP + 0.5;
}
export function alleyPlace(x, z) {
  const u = x - ALLEY.x, s = ALLEY.z - z;
  if (s < 0) return "The Pub Yard";
  if (u > mouth + 1 && s < SQUARE[0]) return "Knockturn Alley";
  return s > SQUARE[0] ? "Gringotts" : "Diagon Alley";
}
