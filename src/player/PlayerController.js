import { clear, inAlley } from "../world/AlleyLand";
import { nearTree } from "../world/WorldPopulator";
import { zone } from "../world/layout";
import { giantTop } from "../world/SanctuaryLand";
import { canopy } from "../world/HollowLand";
import { deckAt } from "../world/VillageLand";
import { hit } from "../kit";
import { solidAt, someone, turfAt } from "../solids";
import { deckUnder, roomAt, sound } from "../castle/Frame";
import { ground, bridge, railDeck, height, onStationPlatform } from "../land";
export function floorAt(x, z, y) {
  // Inside the castle there are floors above floors.
  const storey = deckUnder(x, z, y);
  if (storey > -Infinity) return storey;
  if (railDeck(x, z) && y < 22) return height(x, z);
  // The sanctuary's fallen giant can be landed on. Lower down, you walk inside it.
  const bark = giantTop(x, z);
  if (Number.isFinite(bark) && bark > height(x, z) && y > bark + 1) return bark;
  // Under a village bridge the stream bed is the floor.
  const deck = deckAt(x, z);
  if (deck > 0 && y < deck + 0.8) return height(x, z);
  const turf = turfAt(x, z);
  if (turf > height(x, z)) return turf;
  return bridge(x, z) && y < 70 && height(x, z) < 67
    ? height(x, z)
    : ground(x, z);
}
// Landing can leave the player inside a log or stump. It should not hold them.
const inDeadfall = (p) =>
  nearTree(p.x, p.z, (t, d) => t.type === "deadfall" && d < (t.r + 0.25) ** 2);
function blocks(t, p) {
  if (t.type !== "deadfall" || p.fly) return p.y < t.y + t.h + 1.4;
  // On foot, step over whatever barely clears the ground.
  return t.y + t.h - height(t.x, t.z) > 0.35;
}
export function canStep(p, x, z) {
  if (
    hit(x, p.y, z) ||
    nearTree(x, z, (t, d) =>
      d < (t.r + 0.29) ** 2 && blocks(t, p) &&
      // Coming down through the canopy can end inside a trunk. Let the player out.
      !(d > (p.x - t.x) ** 2 + (p.z - t.z) ** 2) &&
      !(t.type === "deadfall" && inDeadfall(p)))
  )
    return false;
  // Furniture, stones and people. Whoever has ended up inside something can still walk out of it.
  const feet = p.y - 1.72;
  if (!p.fly && (solidAt(x, feet, z) || solidAt((x + p.x) / 2, feet, (z + p.z) / 2)) && !solidAt(p.x, feet, p.z)) return false;
  if (!p.fly && !p.beak && someone(p, x, z)) return false;
  // Buckbeak is broader than a boy, and keeps out of doors and out of the water.
  if (p.beak && !p.fly && (hit(x, p.y, z, 0.75) || deckUnder(x, z, p.y) > -Infinity || roomAt(x, p.y, z) || height(x, z) < 0.15)) return false;
  // Nobody flies in at the front door.
  if (p.fly) { const r = roomAt(x, p.y, z); if (r && !r.airy) return false; }
  // Nor does anybody walk off a floor of the castle into thin air.
  if (!p.fly && p.y > 70 && deckUnder(x, z, p.y) === -Infinity) { const floor = deckUnder(p.x, p.z, p.y), earth = height(x, z); if (floor > earth + 1.6 && p.y - 1.72 > earth + 1.6) return false; }
  if (!p.fly && (deckUnder(x, z, p.y) > -Infinity || roomAt(p.x, p.y, p.z))) return sound(p, x, z);
  if (p.fly || (p.y < 1 && height(x, z) < p.y - 0.65)) return true;
  // Use the terrain gradient, allowing the hall threshold and bridge deck.
  if (bridge(x, z) && bridge(p.x, p.z) && p.y > 70) return true;
  if (railDeck(x, z) && p.y > 22) return true;
  if (inAlley(z)) return clear(x, z);
  if (onStationPlatform(x, z) || onStationPlatform(p.x, p.z))
    return floorAt(x, z, p.y) <= floorAt(p.x, p.z, p.y) + 0.45;
  if (deckAt(x, z) > 0 || deckAt(p.x, p.z) > 0) return floorAt(x, z, p.y) <= floorAt(p.x, p.z, p.y) + 0.5;
  if (turfAt(x, z) > 0 || turfAt(p.x, p.z) > 0) return floorAt(x, z, p.y) <= floorAt(p.x, p.z, p.y) + 0.5;
  const rise = height(x, z) - height(p.x, p.z);
  return (
    rise <= Math.tan((38 * Math.PI) / 180) * Math.hypot(x - p.x, z - p.z) + 1e-5
  );
}
export function grounded(x, y, z) {
  const id = zone(x, z);
  return (
    (id === 5 && y < canopy) ||
    (id === 4 &&
      nearTree(
        x,
        z,
        (t, d) =>
          t.type === "deadwood" &&
          d < (t.h * 0.22) ** 2 &&
          y < t.y + t.h &&
          y > t.y + t.h * 0.32,
      ))
  );
}
