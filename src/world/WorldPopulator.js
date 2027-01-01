import { bogLayer, dressBank, updateGrove } from "./ThestralGrove";
import {approved} from "./approved";
import {treeCards,specimen} from "./specimens";
import { Color } from "three";
import { hill, WIDE } from "./HillTrees";
import { plain, plane, rod, flush } from "../kit";
import { height, rand, range, pick, noise, PI, seeded } from "../land";
import { clearing } from "../refuges";
import { zone, streamX, island, willow, shack } from "./layout";
import { channel } from "./TerrainManager";
import { townland } from "./VillageLand";
import { cleared, meadow } from "./SanctuaryLand";
import { wood, glades, bog } from "./WoodLand";
const grid = new Map(),
  cell = (x) => Math.floor(x / 25);
export function register(tree) {
  const key = cell(tree.x) * 128 + cell(tree.z);
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(tree);
}
export function updateBog(distance) {
  updateGrove(distance, register);
}
export function nearTree(x, z, test) {
  for (let i = cell(x) - 1; i <= cell(x) + 1; i++)
    for (let j = cell(z) - 1; j <= cell(z) + 1; j++) {
      const list = grid.get(i * 128 + j);
      if (list)
        for (const t of list)
          if (t.layer?.visible !== false && test(t, (x - t.x) ** 2 + (z - t.z) ** 2)) return true;
    }
  return false;
}
export function reserved(x, z) {
  const rect = (a, b, w, d) => Math.abs(x - a) < w && Math.abs(z - b) < d;
  return (
    rect(-300, -180, 126, 88) ||
    rect(-121, -125, 140, 17) ||
    rect(-580, 50, 109, 61) ||
    rect(-320, -45, 45, 37) ||
    rect(-851, -94, 86, 115) ||
    Math.hypot(x - shack.x, z - shack.z) < 29 ||
    rect(-765, 325, 17, 930) ||
    rect(island.x, island.z, 16, 14) ||
    rect(-792, 883, 15, 370) ||
    rect(140, 60, 35, 32) ||
    rect(-399, -292, 26, 26) ||
    rect(-250, 673, 13, 22) ||
    (z >= -650 && z < 145 && Math.abs(x - streamX(z)) < 5)
  );
}
export function populate(fir, oak, blade, heather, boulder) {
  grid.clear();
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const left = -1250 + i * 312.5,
        top = -1250 + j * 312.5;
      for (const [count, types] of [
        [25, [0, 1, 2, 3]],
        [42, [4]],
        [69, [5]],
      ]) {
        const size = 312.5 / count;
        for (let a = 0; a < count; a++)
          for (let b = 0; b < count; b++) {
            const x = left + (a + range(0.24, 0.76)) * size,
              z = top + (b + range(0.24, 0.76)) * size,
              id = zone(x, z);
            if (
              !types.includes(id) ||
              channel(x, z, 0) > 0.12 ||
              reserved(x, z) ||
              clearing(x, z)
            )
              continue;
            const y = height(x, z) - 0.42;
            if (
              y < 0.65 ||
              y > 150 ||
              (id && channel(x, z, id < 3 ? 1 : id < 5 ? 2 : 3) < 0.5)
            )
              continue;
            if (id === 0 && rand() > 0.19 + 0.49 * noise(x * 0.009, z * 0.009))
              continue;
            if (id === 3 && rand() < 0.82) {
              if (rand() < 0.17)
                boulder(x, y, z, range(1, 5), range(2, 7), range(1, 4));
              continue;
            }
            const h =
              id === 5
                ? range(8, 12)
                : id === 4
                  ? range(12, 20)
                  : id === 3
                    ? range(10, 15)
                    : id
                      ? range(25, 35)
                      : range(9, 24);
            const pine = id === 1 || id === 3 || (!id && rand() < 0.72),
              angle = rand() * PI,
              r = h * (id >= 4 ? 0.037 : 0.021);
            const type =
              id === 5
                ? "web"
                : id === 4
                  ? "deadwood"
                  : pine
                    ? "pine"
                    : id === 2
                      ? "birch"
                      : "oak";
            const design = approved(type,x*31+z);
            // Leave room for the willow and a clear view from the arrival point.
            // Keep the usual canopy colour draw so distant trees stay in place.
            if (Math.hypot(x - willow.x - 6, z - willow.z - 10) < 37) {
              if (!design) rand();
              continue;
            }
            if (cleared(x, z) || townland(x, z)) {
              if (!design) rand();
              continue;
            }
            // The Forbidden Forest itself is planted in Wildwood.js. Birches stay in
            // the glades, and the bog's own stand-ins stay near the herd.
            if (id === 5) continue;
            if (id !== 4 && wood(x, z) > 0.25 && !(id === 2 && glades(x, z) > 0.5)) {
              if (!design) rand();
              continue;
            }
            if(design){
              const scale = h/30;
              register({x,z,y,h:design.height*scale,r:design.radius*scale,type});
              specimen({...design,trunk:true},pine?fir:oak,x,y,z,scale,angle);
              continue;
            }
            // Dead timber thins out raggedly where the bog meets the living forest.
            if (id === 4 && bog(x, z) < 0.3 + 0.3 * noise(x * 0.31, z * 0.31)) continue;
            const layer = id === 4 ? bogLayer(x, z, h) : undefined;
            const tree = { x, z, y, h, r, type, layer };
            register(tree);
            const bark = 0x403936;
            if (id >= 4) rod(
              layer || plain,
              bark,
              x,
              y,
              z,
              x,
              y + h,
              z,
              r,
              0.27,
              5,
            );
            if (id >= 4) {
              for (let k = 0; k < 4; k++) {
                const ang = angle + k * 2.39,
                  X = x + Math.cos(ang) * h * 0.25,
                  Z = z + Math.sin(ang) * h * 0.25,
                  Y = y + h * (0.53 + k * 0.105);
                rod(
                  layer || plain,
                  bark,
                  x,
                  Y - h * 0.18,
                  z,
                  X,
                  Y,
                  Z,
                  r * 0.45,
                  0.13,
                  5,
                );
              }
            } else {
              const c = pine
                ? pick([0x537364, 0x627660, 0x485d51, 0x797f5f])
                : pick([0xe29531, 0xc3682f, 0xb89938, 0xa2a248]);
              // The birches in the glades glow softly against the dark wood.
              const leaf = id === 2 && wood(x, z) > 0.25
                ? new Color(c).lerp(new Color(0x6d6a3c), 0.42).multiplyScalar(0.8) : c;
              treeCards(pine ? fir : oak, hill(tree, h, pine, id === 2, angle, leaf), x, y, z, h, h * (pine ? WIDE.needled : WIDE.leafy), angle);
            }
          }
      }
      for (let k = 0; k < 3100; k++) {
        const x = left + 312.5 * rand(),
          z = top + 312.5 * rand(),
          y = height(x, z);
        if (
          y < 0.3 ||
          y > 132 ||
          channel(x, z, 0) > 0.6 ||
          reserved(x, z) ||
          zone(x, z) >= 4
        )
          continue;
        const h = range(0.3, 0.96);
        const material=rand()<.09?heather:blade;
        const design=approved(material===heather?"heather":"meadow",k);
        if (townland(x, z) || (cleared(x, z) && meadow(x, z) < 1.12) || (wood(x, z) > 0.4 && glades(x, z) < 0.4)) {
          if (!design) rand();
          rand();
          continue;
        }
        if(design){specimen(design,material,x,y,z,h/.6,PI*rand());continue}
        plane(
          material,
          pick([0x939453, 0x96994b, 0x737843]),
          x,
          y + 0.35 * h,
          z,
          h * 2,
          h,
          PI * rand(),
        );
      }
      flush();
    }

  dressBank(blade, boulder);

  // Low stones and clumps of heather around the churned ground.
  seeded(1961, () => {
    for (let i = 0; i < 138; i++) {
      const a = range(0, PI * 2);
      const r = i < 38 ? range(2.4, 6) : range(11, 20);
      const x = willow.x + Math.cos(a) * r;
      const z = willow.z + Math.sin(a) * r;
      const size = range(.16, .83);
      if (i % 3 === 0) boulder(x, height(x,z) - .08, z, size, size*.68, size*.8);
      for (let j = 0; j < 4; j++) {
        const X = x + range(-.62,.62), Z = z + range(-.62,.62);
        const h = range(.33,.87);
        plane(j===0 ? heather : blade, 0xaaa567, X, height(X,Z) + h*.38, Z, h*1.6, h, range(0,PI));
      }
    }
    flush();
  });
}
