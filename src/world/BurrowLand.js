// The lie of the land about the Burrow: a hollow among low hills, somewhere outside Ottery St Catchpole.
// It stands by itself, far south of everything else. Plain arithmetic, so that the ground, what grows
// on it and the walker agree. u is metres east of the house, v metres south of it.
const { sin, cos, max, min, hypot, atan2, PI } = Math;
export const HOMEWARD = 5900; // South of here is the Weasleys'.
export const HOME = { x: -705, z: 6600, y: 27 };
export const REACH = 235, POND = { u: -25, v: 17, r: 7.5 }, LANE = { v: 43 }, GARDEN = { u: 26, v: 17 };
const step = (a, b, v) => { v = max(0, min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export const atBurrow = (z) => z > HOMEWARD;
// The path from the gate to the door wanders.
export const path = (v) => 1.6 + 1.5 * sin((v - 6) / 6.5) * step(5, 12, v);
export const lane = (u) => LANE.v + 2.6 * sin(u / 27) + 1.2 * sin(u / 11);
export function lie(u, v) {
  const r = hypot(u, v), a = atan2(u, v), far = step(58, 330, r), flat = step(7, 15, hypot(u * 0.8, v));
  let y = far * (30 + 13 * sin(a * 3 + 0.7) + 7 * sin(a * 7 + r * 0.011)) + step(30, 90, r) * (1.8 * sin(u * 0.041 + 1) * cos(v * 0.037) + 1.1 * sin(u * 0.09 - v * 0.06));
  y += flat * (0.22 * sin(u * 0.23) * cos(v * 0.19) + 0.1 * sin(u * 0.61 + v * 0.47)) + 0.6 * step(10, 40, -v);
  const q = hypot(u - POND.u, (v - POND.v) * 1.25); if (q < POND.r + 3) y = y * step(POND.r, POND.r + 3, q) - 1.15 * (1 - step(POND.r * 0.35, POND.r + 1.2, q));
  return y;
}
export const WATER = -0.42;
export const burrowGround = (x, z) => HOME.y + lie(x - HOME.x, z - HOME.z);
export const burrowPlace = (x, z) => (hypot(x - HOME.x, z - HOME.z) < 75 ? "The Burrow" : "Ottery St Catchpole");
