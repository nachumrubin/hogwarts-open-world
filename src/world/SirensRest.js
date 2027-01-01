import * as T from "three";
import { add, flush, plain, rock, rod } from "../kit";
import { cos, sin, height, range, seeded, tau, pick } from "../land";
import { island } from "./layout";
import { treeCards } from "./specimens";
import { hill, WIDE } from "./HillTrees";

export const perches = [
  { x: -4.3, z: -5.6, yaw: 0.5 },
  { x: 0, z: -7, yaw: -0.29 },
  { x: 4.7, z: -5.2, yaw: -0.56 },
].map(({ x, z, yaw }) => ({
  x: x + island.x,
  z: z + island.z,
  yaw,
  y: height(island.x + x, island.z + z) + 0.91,
}));

export function sirensRest(oak, heather, blade, boulder) {
  seeded(4893, () => {
    const slab = new T.DodecahedronGeometry(1, 1);
    for (const seat of perches) {
      add(
        slab,
        rock,
        0xc5c4b7,
        seat.x,
        seat.y - 0.79,
        seat.z,
        1.85,
        0.79,
        1.43,
        seat.yaw,
      );
      boulder(seat.x - 0.94, seat.y - 0.85, seat.z - 0.8, 2, 1.65, 2);
    }
    for (let i = 0; i < 55; i++) {
      const a = (tau * i) / 55;
      const x = island.x + cos(a) * range(12, 14),
        z = island.z + sin(a) * range(9, 11);
      if (sin(a) > 0.76) continue;
      boulder(
        x,
        height(x, z) - 0.38,
        z,
        range(0.8, 3),
        range(1.1, 2.9),
        range(1, 2.8),
      );
    }
    for (const [dx, dz, h] of [
      [-8, -2, 8],
      [8, 1, 6.7],
      [-6, 5, 5.1],
    ]) {
      const x = island.x + dx,
        z = island.z + dz,
        y = height(x, z) - 0.26;
      treeCards(oak, hill({ x, y, z }, h, false, false, dx, 0xe6a262), x, y, z, h, h * WIDE.leafy, dx, 3);
    }
    for (let i = 0; i < 430; i++) {
      const x = island.x + range(-12, 12),
        z = island.z + range(-9, 9),
        y = height(x, z);
      if (y < 0.1 || (Math.abs(x - island.x) < 2 && z > island.z - 5)) continue;
      const flower = i % 3 === 0;
      treeCards(
        flower ? heather : blade,
        flower ? pick([0xffadea, 0xffebe0, 0xc7baff]) : 0xadc56a,
        x,
        y - 0.13,
        z,
        range(0.42, 0.91),
        0.83,
        range(0, tau),
        2,
      );
    }
    for (let i = 0; i < 62; i++) {
      const x = island.x + range(-3.3, 3.3),
        z = island.z + range(-4, 2);
      if (Math.abs(x - island.x - 0.58 * sin(z)) < 0.98) continue;
      const y = height(x, z);
      if (i % 4 === 0) boulder(x, y - 0.04, z, 0.42, 0.36, 0.47);
      else
        treeCards(
          i % 3 ? blade : heather,
          i % 3 ? 0xadc56a : 0xffc1ce,
          x,
          y - 0.08,
          z,
          range(0.26, 0.59),
          0.53,
          range(0, tau),
          2,
        );
    }
    flush();
  });
}
