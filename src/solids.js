// What cannot be walked through, besides the plain boxes of the walls. First everything that
// tools/solids.mjs found by comparing a body with the real shapes all over the world: chairs,
// posts, buttresses, rocks. Then whoever happens to be standing or walking about.
import { clock } from "./kit";

const { round, floor, abs, hypot, min } = Math;
const cells = new Map(), turf = new Map();
const key = (i, j) => (i + 8192) * 65536 + j + 32768;
let ready = false;
// Both are kept as runs along x: z, first x, how many, height.
function read({ solid, floors }) {
  for (let n = 0; n < solid.length; n += 4) for (let i = 0; i < solid[n + 2]; i++) {
    const k = key(solid[n + 1] + i, solid[n]), have = cells.get(k), y = solid[n + 3] / 2;
    if (have === undefined) cells.set(k, y); else if (typeof have === "number") cells.set(k, [have, y]); else have.push(y);
  }
  for (let n = 0; n < floors.length; n += 4) for (let i = 0; i < floors[n + 2]; i++) turf.set(key(floors[n + 1] + i, floors[n]), floors[n + 3] / 20);
  ready = true;
}
export function loadSolids() {
  const kept = globalThis.highlandSport?.["solids.json"];
  fetch(kept || import.meta.env.BASE_URL + "solids.json").then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then(read).catch((e) => console.warn("No solids", e));
}
export const settledSolids = () => ready;
// For the tool that makes the list.
export const forget = () => { cells.clear(); crowd.clear(); };

// Whether something solid stands here, for one whose feet are at y.
export function solidAt(x, y, z) {
  const have = cells.get(key(round(x * 4), round(z * 4)));
  if (have === undefined) return false;
  if (typeof have === "number") return abs(have - y) < 0.9;
  for (const h of have) if (abs(h - y) < 0.9) return true;
  return false;
}
// The turf and the gate steps of the Quidditch pitch lie on top of the ground there.
export const turfAt = (x, z) => (x > -650 && x < -510 && z > -20 && z < 120 ? turf.get(key(round(x * 2), round(z * 2))) ?? -Infinity : -Infinity);

// Everybody with a body tells us where it is, whenever they move.
const crowd = new Map();
export function stand(who, x, y, z, r) {
  const one = crowd.get(who);
  if (one) { one.x = x; one.y = y; one.z = z; one.r = r; one.t = clock.value; } else crowd.set(who, { x, y, z, r, t: clock.value });
}
const ME = 0.2, gone = (o) => abs(clock.value - o.t) > 0.6;
const level = (o, y) => abs(o.y - y) < 1.2 + (o.r > 1 ? o.r : 0);
// Somebody in the way. One may always step back from them.
export function someone(p, x, z) {
  const y = p.y - 1.72;
  for (const o of crowd.values()) {
    const u = x - o.x, v = z - o.z, r = o.r + ME;
    if (abs(u) > r || abs(v) > r || gone(o) || !level(o, y)) continue;
    const d = u * u + v * v;
    if (d < r * r && d < (p.x - o.x) ** 2 + (p.z - o.z) ** 2) return true;
  }
  return false;
}
// Those who walk into the player edge him aside. How far, this moment.
const aside = { x: 0, z: 0 };
export function jostled(p, dt) {
  aside.x = aside.z = 0;
  const y = p.y - 1.72;
  for (const [who, o] of crowd) {
    if (gone(o)) { crowd.delete(who); continue; }
    const u = p.x - o.x, v = p.z - o.z, d = hypot(u, v), r = o.r + ME - 0.04;
    if (d >= r || !level(o, y)) continue;
    const k = min(r - d, 1.9 * dt) / (d || 1), a = d ? u : 1;
    // A little to one side as well, so that he comes off the path of whoever it is.
    aside.x += (a + v * 0.6) * k; aside.z += (v - a * 0.6) * k;
  }
  return aside.x || aside.z ? aside : null;
}
