// Brings the broom down. It picks open, level, dry ground a little way ahead,
// flies there over whatever stands between, then sinks to the grass.
import * as T from "three";
import { hit } from "../kit";
import { deckUnder } from "../castle/Frame";
import { clamp, hypot } from "../land";
import { nearTree } from "../world/WorldPopulator";
import { waterLevelAt } from "../world/layout";
import { floorAt } from "./PlayerController";

const { sin, cos, atan2, max, min, abs, PI, sqrt, exp } = Math;
const EYE = 1.72, turn = (a) => atan2(sin(a), cos(a));

// The lowest height from which nothing solid stands below a point.
function clearance(x, z, y, room = 0.9) {
  let top = floorAt(x, z, y);
  nearTree(x, z, (t, d) => { if (d < (t.r + room) ** 2) top = max(top, t.y + t.h); return false; });
  for (let h = top + 0.4; h < y; h += 1.2) if (hit(x, h, z, room)) top = h + 1.7;
  return top;
}
function suits(x, z, y) {
  if (abs(x) > 1235 || abs(z) > 1235) return false;
  const floor = floorAt(x, z, y);
  if (floor < 0.45 || floor < waterLevelAt(x, z) + 0.1) return false;
  for (let i = 0; i < 6; i++) if (abs(floorAt(x + sin(i * 1.05) * 0.9, z + cos(i * 1.05) * 0.9, y) - floor) > 0.5) return false;
  if (nearTree(x, z, (t, d) => d < (t.r + 1.3) ** 2)) return false;
  // Not on, under or against a roof or wall.
  for (let h = floor + 0.5; h < max(y, floor + 4) + 1; h += 1.2) if (hit(x, h, z, 1)) return false;
  return deckUnder(x, z, 999) === -Infinity;
}
export function chooseSpot(p, speed) {
  const up = max(0, p.y - EYE - floorAt(p.x, p.z, p.y)), lead = clamp(up * 0.55 + abs(speed) * 0.7, 3, 70);
  const cx = p.x + sin(p.yaw) * lead, cz = p.z - cos(p.yaw) * lead;
  for (let r = 0; r < 900; r += r < 40 ? 3 : r < 160 ? 8 : 20) {
    const n = r ? Math.ceil(min(48, 6 + r * 0.6)) : 1;
    let best = null;
    for (let i = 0; i < n; i++) {
      const a = p.yaw + (i / n) * 2 * PI, x = cx + sin(a) * r, z = cz - cos(a) * r;
      if (!suits(x, z, p.y)) continue;
      const far = hypot(x - p.x, z - p.z);
      if (!best || far < best.far) best = { x, z, far };
    }
    if (best) return { ...best, floor: floorAt(best.x, best.z, p.y) };
  }
  return null;
}
export function plan(p, speed) {
  const spot = chooseSpot(p, speed);
  if (!spot) return null;
  // What the way there must rise over, measured in steps back from the landing.
  const steps = Math.ceil(spot.far / 1.5) + 1, over = [];
  for (let i = 0; i <= steps; i++) {
    const k = steps ? i / steps : 0, x = spot.x + (p.x - spot.x) * k, z = spot.z + (p.z - spot.z) * k;
    over.push(max(clearance(x, z, p.y), waterLevelAt(x, z)));
  }
  return { ...spot, over, steps, long: max(spot.far, 0.01), v: new T.Vector3(sin(p.yaw) * speed, 0, -cos(p.yaw) * speed), time: 0, stuck: 0, ready: false };
}
// Returns the wanted movement for this step, or null once the boots are down.
export function steer(land, p, dt) {
  const dx = land.x - p.x, dz = land.z - p.z, d = hypot(dx, dz), drop = p.y - EYE - land.floor;
  land.time += dt;
  // Keep above everything on the next stretch of the way.
  const at = (d / land.long) * land.steps, ahead = 9 / (land.long / land.steps);
  let need = -99;
  for (let i = max(0, Math.floor(at - ahead)); i <= min(land.steps, Math.ceil(at) + 1); i++) need = max(need, land.over[i]);
  const blocked = d > 1.3 && p.y < need + EYE + 1;
  const goal = d < 1.3 ? land.floor + EYE - 0.02 : max(need + EYE + 2, land.floor + EYE + min(drop, 1.6 + d * 0.5));
  const gap = goal - p.y;
  // The last metre is slow. High up it comes down fast.
  let climb = d < 1.3 ? -clamp(drop * 0.95, 0.55, 14) : clamp(gap * 1.1, -15, 9);
  if (land.stuck > 1.2) climb = 7;
  let pace = min(21, sqrt(2 * 4 * d) * 0.95, 2.2 + d * 0.9);
  // Hold back while there is still height to gain or lose.
  if (blocked) pace *= clamp(1 - (need + EYE + 1 - p.y) / 3, 0, 0.6);
  const want = new T.Vector3(d > 0.02 ? (dx / d) * pace : 0, 0, d > 0.02 ? (dz / d) * pace : 0);
  land.v.lerp(want, 1 - exp(-dt * 2.6));
  let spin = 0;
  if (d > 4) spin = clamp(turn(atan2(dx, -dz) - p.yaw) * 1.5, -1.25, 1.25);
  if (d < 1.4 && drop < 0.05) return null;
  return { dx: land.v.x * dt, dz: land.v.z * dt, climb, spin, pace: hypot(land.v.x, land.v.z), d };
}
