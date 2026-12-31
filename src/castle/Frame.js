// What holds the player up and what stops them inside the castle: floors at any
// height, stairs, landings that move, walls, round walls and ceilings.
import { barriers } from "../kit";
import { height as earth } from "../land";

const { floor, abs, hypot, atan2, max, min, PI } = Math, tau = PI * 2;
// Ground is 75 m. The front steps rise to the entrance hall, and each storey is 6 m.
export const GROUND = 75, STOREY = 6, HALL = 76.2;
export const level = (n) => HALL + n * STOREY;
const EYE = 1.72, STEP = 0.62;

const CELL = 8, AREA = [-430, -270, -160, -96];
const decks = new Map(), walls = new Map();
const within = (x, z) => x > AREA[0] && x < AREA[2] && z > AREA[1] && z < AREA[3];
const key = (x, z) => floor(x / CELL) * 1000 + floor(z / CELL);
function file(map, item, [x0, x1, z0, z1]) {
  for (let i = floor((x0 - 0.7) / CELL); i <= floor((x1 + 0.7) / CELL); i++)
    for (let j = floor((z0 - 0.7) / CELL); j <= floor((z1 + 0.7) / CELL); j++) {
      const k = i * 1000 + j;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(item);
    }
  return item;
}

// A deck answers with the highest of its surfaces that is no higher than `limit`.
export const deck = (bounds, height) => file(decks, { bounds, height }, bounds);
export const flat = (x0, x1, z0, z1, y) => deck([x0, x1, z0, z1], (x, z) => (x >= x0 && x <= x1 && z >= z0 && z <= z1 ? y : -Infinity));
// Stairs: height runs from y0 to y1 along one axis.
export const stairs = (x0, x1, z0, z1, axis, y0, y1) => deck([x0, x1, z0, z1], (x, z) => {
  if (x < x0 || x > x1 || z < z0 || z > z1) return -Infinity;
  const k = axis === "x" ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0);
  return y0 + (y1 - y0) * k;
});
export const disc = (cx, cz, r, y) => deck([cx - r, cx + r, cz - r, cz + r], (x, z) => (hypot(x - cx, z - cz) <= r ? y : -Infinity));
// A spiral: starts at angle a0, height y0, and climbs `rise` for every turn, for `turns` turns.
// Each turn has a level stretch, `rest` of a turn either side of where it began, for a doorway.
export function spiral(cx, cz, r0, r1, a0, dir, y0, rise, turns, rest = 0) {
  return deck([cx - r1, cx + r1, cz - r1, cz + r1], (x, z, limit) => {
    const r = hypot(x - cx, z - cz);
    if (r < r0 || r > r1) return -Infinity;
    let a = ((atan2(x - cx, z - cz) - a0) * dir) / tau;
    a -= floor(a);
    const g = max(0, min(1, (a - rest) / (1 - rest * 2)));
    // The highest turn of the stair below the limit.
    const n = min(floor((limit - y0) / rise - g + 1e-6), turns - (a > rest ? 1 : 0));
    return n < (a > 1 - rest ? -1 : 0) ? -Infinity : y0 + (n + g) * rise;
  });
}

// Walls stop a body whose eye is at y. `slim` ones, such as ceilings, only count where they are.
// What the outside of the castle is made of does not count in rooms marked `free`, which lie within it.
export const outer = { on: false };
export const add = (o, b) => { o.outer = outer.on; return file(walls, o, b); };
export function wall(x, z, w, d, y0, y1, yaw = 0, slim = false) {
  const c = Math.cos(yaw), s = Math.sin(yaw), a = w / 2, b = d / 2, u = abs(a * c) + abs(b * s), v = abs(a * s) + abs(b * c);
  return add({ y0, y1: slim ? y1 : y1 + 1.6, slim, hit: (X, Z, r) => { const p = X - x, q = Z - z; return abs(p * c - q * s) < a + r && abs(p * s + q * c) < b + r; } }, [x - u, x + u, z - v, z + v]);
}
export const slab = (x0, x1, z0, z1, y0, y1) => wall((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1, 0, true);
export const drum = (x, z, R, y0, y1, slim = false) => add({ y0, y1: slim ? y1 : y1 + 1.6, slim, hit: (X, Z, r) => hypot(X - x, Z - z) < R + r }, [x - R, x + R, z - R, z + R]);
// A round wall. `gaps`: [angle, half width in metres, bottom, top] for each doorway.
export const ring = (x, z, r0, r1, y0, y1, gaps = []) => add({ y0, y1, hit(X, Z, r, Y) {
  const p = X - x, q = Z - z, d = hypot(p, q);
  if (d < r0 - r || d > r1 + r) return false;
  const a = atan2(p, q);
  for (const [g, half, lo, hi] of gaps) {
    let e = a - g;
    e -= tau * Math.round(e / tau);
    if (Y > lo && Y < hi && abs(e) * d < half - r) return false;
  }
  return true;
} }, [x - r1, x + r1, z - r1, z + r1]);
// Something that can open.
export const gate = (o) => { o.open = false; const was = o.hit; o.hit = (...a) => !o.open && was(...a); return o; };

function blocked(x, y, z, r, over = 1.6) {
  if (!within(x, z)) return false;
  const list = walls.get(key(x, z));
  let free;
  if (list) for (const o of list) if (y > o.y0 && y < (o.slim === false ? o.y1 - 1.6 + over : o.y1) && o.hit(x, z, r, y) && !(o.outer && (free ??= !!roomAt(x, y, z)?.free))) return true;
  return false;
}
barriers.push(blocked);

// The castle floor under someone whose eye is at y, or -Infinity where there is none.
export function deckUnder(x, z, y) {
  if (!within(x, z)) return -Infinity;
  const list = decks.get(key(x, z)), limit = y - EYE + STEP;
  let best = -Infinity;
  if (list) for (const o of list) { const h = o.height(x, z, limit); if (h <= limit && h > best) best = h; }
  // The cellars, and the insides of the shops, lie deep under open country. Whoever is out on
  // the grass above them stands on the grass.
  if (best > -Infinity) { const lawn = earth(x, z); if (best < lawn - 1 && y - EYE > lawn - 1.2 && !roomAt(x, y, z)) return -Infinity; }
  return best;
}

// Rooms. The first that holds a point is where that point is.
export const rooms = [];
export const roomAt = (x, y, z) => (within(x, z) ? rooms.find((r) => r.holds(x, y, z)) : undefined);
export const boxRoom = (x0, x1, y0, y1, z0, z1) => (x, y, z) => x > x0 && x < x1 && z > z0 && z < z1 && y > y0 && y < y1;
export const roundRoom = (cx, cz, r, y0, y1) => (x, y, z) => y > y0 && y < y1 && hypot(x - cx, z - cz) < r;

// Indoors nobody steps off an edge, and nothing is higher than a stair.
export function sound(p, x, z) {
  const here = p.y - EYE, there = deckUnder(x, z, p.y);
  if (there === -Infinity) return !roomAt(p.x, p.y, p.z);
  const edge = deckUnder(p.x, p.z, p.y);
  return edge === -Infinity || abs(there - max(here, edge)) < STEP || abs(there - edge) < STEP;
}

// The four walls of a square room, `thick` metres deep. Ways through are [side, middle, half width, height].
export function shell(x0, x1, z0, z1, y0, y1, ways = [], thick = 1.4) {
  for (const side of "nsew") {
    const a = side === "n" || side === "s", c = { n: z0 - thick / 2, s: z1 + thick / 2, w: x0 - thick / 2, e: x1 + thick / 2 }[side], lo = (a ? x0 : z0) - thick, hi = (a ? x1 : z1) + thick;
    const put = (p, q, b, t) => q > p && (a ? wall((p + q) / 2, c, q - p, thick, b, t) : wall(c, (p + q) / 2, thick, q - p, b, t));
    let from = lo;
    for (const [, at, half, h] of ways.filter((w) => w[0] === side).sort((p, q) => p[1] - q[1])) { put(from, at - half, y0 - 0.5, y1); put(at - half, at + half, y0 + h - 0.1, y1); from = at + half; }
    put(from, hi, y0 - 0.5, y1);
  }
}
