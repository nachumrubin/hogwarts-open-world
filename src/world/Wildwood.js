// Plants the Forbidden Forest: ancient trees shoulder to shoulder over the whole
// shape drawn in WoodLand.js, with the hollow's own trees among them.
import { height, noise, path, rand, range, seeded, pick } from "../land";
import { clearing } from "../refuges";
import { hillTrees } from "./HillTrees";
import { register, nearTree, reserved } from "./WorldPopulator";
import { ancients, TALL } from "./AncientTrees";
import { thicket } from "./Thicket";
import { sward } from "./Sward";
import { wilds } from "./Wild";
import { witchflora } from "./Witchflora";
import { scorched } from "./Lair";
import { cleared } from "./SanctuaryLand";
import { den } from "./HollowLand";
import { streamX, waterLevelAt } from "./layout";
import { bounds, wood, depth, glades, bog, moor, smooth } from "./WoodLand";

const { hypot, abs, floor, min } = Math;
const STEP = 10.4;
function plant() {
  return seeded(90210, () => {
    const trees = [], e = 2.2;
    for (let i = 0, a = bounds.left; a < bounds.right; a += STEP, i++)
      for (let b = bounds.top + (i % 2) * STEP * 0.5; b < bounds.bottom; b += STEP) {
        const x = a + range(-3.4, 3.4), z = b + range(-3.4, 3.4), roll = rand(), kind = rand(), v = range(0.72, 1.14), turn = range(0, 6.28);
        const size = range(-0.1, 0.12), wide = range(0.78, 1.12), warm = rand(), odd = rand(), shape = rand();
        const w = wood(x, z);
        if (roll > w * 1.15 || hypot(x - den.x, z - den.z) < 85) continue;
        if (clearing(x, z) || cleared(x, z) || reserved(x, z)) continue;
        const fen = bog(x, z), pale = glades(x, z), h = height(x, z), wet = h - waterLevelAt(x, z);
        if (h < 1.5 || h > 126) continue;
        const slope = [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)], steep = hypot(...slope);
        if (steep > 0.95) continue;
        // Birches hold the glades. The bog keeps only its dead, and none near the herd.
        if (pale > 0.5 && roll > 0.16) continue;
        if (fen > 0.55) continue;
        const dead = fen > 0.2 ? kind > 0.5 : kind > 0.955;
        if (wet < (dead ? -0.9 : 0.35)) continue;
        // Young growth crowds the border. Farther in the trees are old and tall.
        const old = smooth(-4, 52, depth(x, z)) * (1 - 0.7 * moor(x * 1, z * 1));
        // Long roots need fairly even ground. Broken edges get firs, or nothing.
        const uneven = (far) => {
          let worst = 0;
          for (let k = 0; k < 8; k++) {
            const u = Math.cos(k * 0.785) * far, v = Math.sin(k * 0.785) * far;
            worst = Math.max(worst, abs(height(x + u, z + v) - h - slope[0] * u - slope[1] * v));
          }
          return worst;
        };
        const broken = uneven(6) > 1.6;
        if (broken && (dead || uneven(3.4) > 1.4)) continue;
        const fir = broken || !dead && kind < 0.2 + 0.24 * smooth(-0.15, 0.4, noise(x * 0.011, z * 0.011)) + 0.25 * smooth(60, 95, h);
        const s = (0.56 + 0.44 * old + size) * (fir ? 1.22 : dead ? 0.86 : 1) * (1 + 0.12 * noise(x * 0.02 + 9, z * 0.02));
        const r = (fir ? 1.08 : 1.75) * s * wide;
        // On a steep bank the roots would reach across the trail below.
        const way = path(x, z);
        if (way < r + 1.9 || (steep > 0.45 && way < r + 9) || (z > -655 && z < 150 && abs(x - streamX(z)) < r + 10)) continue;
        if (nearTree(x, z, (t, q) => q < (t.r + r + (t.type === "ancient" ? 2.6 : 3.2)) ** 2)) continue;
        // Mostly sombre greens. A few old crowns have turned, more of them near the glades.
        const turned = !fir && odd < 0.025 + 0.4 * smooth(0.02, 0.5, pale) + 0.06 * smooth(0.1, 0.5, noise(x * 0.009 + 4, z * 0.009));
        const tint = turned ? [v * range(1.7, 2.3), v * range(0.85, 1.15), v * 0.55] : [v * (0.86 + 0.42 * warm), v, v * (1.08 - 0.3 * warm)];
        const t = { x, z, y: h - 0.25 - min(1, steep) * 0.5, s, wide, slope, r, turn, tint,
          shape: fir ? 7 + floor(shape * 2) : dead ? 5 + floor(shape * 2) : floor(shape * 5) };
        trees.push(t);
        register((t.site = { x, z, r, y: t.y, h: TALL * s, type: "ancient" }));
      }
    return trees;
  });
}
export function wildwood(others) {
  const all = plant(), flora = witchflora();
  // Trees make way for the rune gates, and none stand in the dragon's lair.
  const trees = all.filter((t) => {
    if (!scorched(t.x, t.z, t.r - 1) && !flora.gate.some((g) => hypot(g.x - t.x, g.z - t.z) < 5.4 + t.r)) return true;
    t.site.layer = { visible: false };
    return false;
  });
  const stand = ancients([...others, ...trees]), hills = hillTrees(), floorGrowth = thicket(flora.patches), turf = sward(), wild = wilds();
  return {
    trees, stand, hills, flora, floor: floorGrowth, turf, wild,
    get ready() { return stand.ready; },
    update(dt, p) {
      stand.update();
      hills.update();
      flora.update(dt, p);
      floorGrowth.update(p);
      turf.update(p);
      wild.update();
    },
  };
}
