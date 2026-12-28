import { light, spend } from "../light";
import * as T from "three";
import { island, railwayBridge } from "./layout";
import { sculpt } from "./SanctuaryLand";
import { carve, settle } from "./VillageLand";
import { roughen } from "./Relief";
import { decode } from "fast-png";
import elevations from "../assets/heightmap_2048.png?inline";
import splat from "../assets/splatmap_1024.png?inline";
function read(url) {
  const raw = atob(url.split(",")[1]),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
  return decode(bytes).data;
}
const heights = Float32Array.from(
  read(elevations),
  (v) => (v * 290) / 65535 - 50,
);
// Sculpt the submerged samples before building terrain, collision and water depth.
// The southern and eastern banks have sand flats. The western shelf drops into a trench.
for (let j = 1050; j < 1580; j++) {
  for (let i = 480; i < 1170; i++) {
    const k = j * 2048 + i;
    if (heights[k] >= 0) continue;
    const x = i * 2500 / 2047 + 250 - 1250;
    const z = j * 2500 / 2047 - 350 - 1250;
    const radius = Math.hypot(x / 400, z / 300);
    if (radius > 1.05) continue;
    const ripple = Math.sin(x * 0.045 + Math.sin(z * 0.061)) + Math.cos(z * 0.079);
    const bank = radius + ripple * 0.028 + 0.09 * Math.sin((x + z) * 0.015);
    const { smoothstep, lerp } = T.MathUtils;
    const shelf = 1.9 + ripple * 0.54 + 9 * (1 - smoothstep(bank, 0.68, 0.84));
    const trench = 23 * (1 - smoothstep(Math.hypot((x + 129) / 88, (z - 18) / 118), 0.25, 1));
    const bed = lerp(-50 - trench, -shelf, smoothstep(bank, 0.32, 0.66));
    // A channel through the sand flats follows the squid's orbit.
    const orbit = Math.hypot(x / 89, (z - 121) / 118);
    const channelDepth = 15 * (1 - smoothstep(Math.abs(orbit - 1), 0.08, 0.36));
    heights[k] = lerp(heights[k], Math.min(bed, -channelDepth), smoothstep(-heights[k], 0, 5));
  }
}
// A shallow apron joins the islet to the deeper bed without a vertical seam.
for (let j = 1365; j < 1435; j++) {
  for (let i = 655; i < 730; i++) {
    const x = i * 2500 / 2047 - 1250 - island.x;
    const z = j * 2500 / 2047 - 1250 - island.z;
    const k = j * 2048 + i;
    const r = Math.hypot(x / 1.27, z) + 0.5 * Math.sin(x * .45 + z * .23);
    const shore = 2.65 - 0.025 * r * r + .24 * Math.sin(z * .46);
    heights[k] = T.MathUtils.lerp(shore, heights[k], T.MathUtils.smoothstep(r, 15, 26));
  }
}
// Cut a pass into the southern mountains and open a valley under the arches.
for (let j = 1470; j < 2048; j++) {
  for (let i = 240; i < 555; i++) {
    const x = Math.abs(i * 2500 / 2047 - 485);
    const z = j * 2500 / 2047 - 1250;
    const k = j * 2048 + i;
    const { smoothstep, lerp } = T.MathUtils;
    const valley = smoothstep(z, railwayBridge.start, 699) * (1 - smoothstep(z, 941, railwayBridge.end));
    const floor = 23 - valley * (21 + 1.4 * Math.sin(z * .052));
    const width = 13 + valley * 45;
    const pass = lerp(floor, heights[k], smoothstep(x, width, width + 99));
    heights[k] = lerp(heights[k], pass, smoothstep(z, 548, 580));
  }
}
// Keep the entire stadium foundation level, including the trail up to the stands.
for (let j = 980; j < 1150; j++) {
  for (let i = 460; i < 650; i++) {
    const x = i * 2500 / 2047 - 670, z = j * 2500 / 2047 - 1300;
    const edge = Math.max(Math.abs(x) - 70, Math.abs(z) - 55);
    const k = j * 2048 + i;
    heights[k] = T.MathUtils.lerp(10, heights[k], T.MathUtils.smoothstep(edge, 0, 17));
  }
}
const masks = read(splat);
// Knolls, ledges and the stream's gorge. See Relief.js.
roughen(heights, masks);
// Open the hidden hollow under the ridge and grade the deer track that leads to it.
for (let j = 800; j < 950; j++)
  for (let i = 1425; i < 1560; i++) {
    const k = j * 2048 + i;
    heights[k] = sculpt(i * 2500 / 2047 - 1250, j * 2500 / 2047 - 1250, heights[k]);
  }
// Hogsmeade's streets, plots and stream bed. See VillageLand.js.
settle(getHeightAt);
for (let j = 786; j < 1180; j++)
  for (let i = 147; i < 398; i++) {
    const k = j * 2048 + i;
    heights[k] = carve(i * 2500 / 2047 - 1250, j * 2500 / 2047 - 1250, heights[k]);
  }
export const biome = new T.DataTexture(masks, 1024, 1024);
biome.magFilter = biome.minFilter = T.LinearFilter;
biome.needsUpdate = true;
export function channel(x, z, c) {
  return (
    masks[
      (Math.round(((z + 1250) * 1023) / 2500) * 1024 +
        Math.round(((x + 1250) * 1023) / 2500)) *
        4 +
        c
    ] / 255
  );
}
export function getHeightAt(x, z) {
  const u = T.MathUtils.clamp(((x + 1250) * 2047) / 2500, 0, 2047),
    v = T.MathUtils.clamp(((z + 1250) * 2047) / 2500, 0, 2047);
  const i = Math.min(2046, Math.floor(u)),
    j = Math.min(2046, Math.floor(v)),
    k = i + j * 2048;
  return (
    (1 - v + j) * (heights[k] * (1 - u + i) + heights[k + 1] * (u - i)) +
    (v - j) * (heights[k + 2048] * (1 - u + i) + heights[k + 2049] * (u - i))
  );
}
export function getNormalAt(x, z, target = new T.Vector3()) {
  return target
    .set(
      getHeightAt(x - 1, z) - getHeightAt(x + 1, z),
      2,
      getHeightAt(x, z - 1) - getHeightAt(x, z + 1),
    )
    .normalize();
}
const tile = 312.5;
function patch(cx, cz, n) {
  const xyz = [],
    norm = [],
    idx = [],
    normal = new T.Vector3(),
    edge = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * tile,
        z = (j / n - 0.5) * tile,
        k = j * (n + 1) + i;
      xyz.push(x, getHeightAt(x + cx, z + cz), z);
      getNormalAt(x + cx, z + cz, normal);
      norm.push(normal.x, normal.y, normal.z);
      if (i < n && j < n)
        idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
  for (let i = 0; i < n; i++) edge.push(i);
  for (let i = 0; i < n; i++) edge.push(i * (n + 1) + n);
  for (let i = 0; i < n; i++) edge.push((n + 1) ** 2 - 1 - i);
  for (let i = n; i > 0; i--) edge.push(i * (n + 1));
  const start = xyz.length / 3;
  edge.forEach((k, i) => {
    const j = (i + 1) % edge.length;
    xyz.push(xyz[k * 3], xyz[k * 3 + 1] - 2, xyz[k * 3 + 2]);
    norm.push(...norm.slice(k * 3, k * 3 + 3));
    idx.push(k, edge[j], start + i, edge[j], start + j, start + i);
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
  g.setIndex(idx);
  return g;
}
export function chunks(scene, material) {
  for (let i = -4; i < 4; i++)
    for (let j = -4; j < 4; j++) {
      const x = (i + 0.5) * tile,
        z = (j + 0.5) * tile,
        lod = new T.LOD();
      lod.position.set(x, 0, z);
      // So do the village streets and stream, but only from close by.
      const town = (i === -3 && (j === -1 || j === 0)) || (i === -4 && j === -1);
      for (const [n, d] of [
        ...(town ? [[256, 0]] : []),
        [128, town ? (light ? 130 : 235) : 0],
        [64, light ? 250 : 400],
        [32, light ? 560 : 900],
      ]) {
        // The sanctuary's pool and banks need the full height map resolution.
        const fine = n === 128 && i === 1 && j === -1;
        const mesh = new T.Mesh(spend(patch(x, z, fine ? 256 : n)), material);
        mesh.receiveShadow = true;
        // The village ground is all but level. Its finest level need not cast.
        mesh.castShadow = !(town && n === 256);
        mesh.renderOrder = -2;
        lod.addLevel(mesh, d);
      }
      scene.add(lod);
    }
}
