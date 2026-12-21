import * as T from "three";
import { houses } from "../../src/world/approved";

export const styles = {
  Original: null,
  "Layered fringe": "hair-bun",
  "Tousled shag": "hair-shag",
  "Centre-parted waves": "hair-medieval",
};
const shades = {
  Natural: null,
  Espresso: "#392723",
  Chestnut: "#77422e",
  Copper: "#a65b34",
  Honey: "#c59662",
};
export const appearance = {
  hairstyle: Object.keys(styles),
  hairColour: Object.keys(shades),
  glasses: false,
};

// Four combinations per face, shared by the lab and the school population.
export function studentLook(student, index) {
  const face = "abcd".indexOf(student);
  const style = index % 4;
  return {
    hairstyle: Object.keys(styles)[style],
    hairColour: style
      ? Object.keys(shades)[1 + ((face + style + Math.floor(index / 4)) % 4)]
      : "Natural",
    glasses: (face + 2 * style + Math.floor(index / 4)) % 3 === 0,
    house: houses[(face + style + Math.floor(index / 4)) % 4],
    scale: 0.95 + ((face * 5 + index * 3) % 11) * 0.01,
    width: 0.96 + ((face * 3 + index * 5) % 9) * 0.01,
  };
}

// Eye line and bridge of the nose, in the same units as the wardrobe.
export const faces = {
  a: [896, 55],
  b: [923, 36],
  c: [918, 49],
  d: [905, 54],
};

// Tuck the baked hairstyle inside the cap, retaining the brow and cheeks.
export function fitScalp(student, x, y, z) {
  const [eye, bridge] = faces[student];
  const h = y - eye;
  // On B and D the original forelock folds over a separate brow surface.
  if ((student === "b" || student === "d") && h > 10) {
    z -=
      T.MathUtils.smoothstep(z - bridge, -5, 0) *
      (Math.max(0, z - bridge) + 21);
  }
  const side = T.MathUtils.smoothstep(Math.abs(x), 31, 49);
  const crown = T.MathUtils.smoothstep(h, 12, 47);
  const tuck = Math.max(
    side,
    crown,
    1 - T.MathUtils.smoothstep(z - bridge, -54, -23),
  );
  const radius = Math.hypot(x / 40, (z - bridge + 49) / 52, (h - 2) / 52);
  const s = T.MathUtils.lerp(1, Math.min(1, 1 / radius), tuck);
  return [
    x * s,
    h > 2 ? eye + 2 + (h - 2) * s : y,
    bridge - 49 + (z - bridge + 49) * s,
  ];
}

// Offsets from the eye line. The four GLBs have different origins and scales.
const fits = {
  "hair-bun": [0.83, 18, 52, "#372822"],
  "hair-shag": [0.82, 21, 46, "#d9baae"],
  "hair-medieval": [0.78, -2, 40, "#472e19"],
  "round-glasses": [0.485, -4, 38],
};

// Lift long locks away from the eyes. Work in the fitted hairstyle's
// local coordinates so the original prop stays available for inspection.
function sweep(item, id, unit, up) {
  const g = item.geometry.clone();
  const pos = g.attributes.position;
  const point = new T.Vector3();
  const origin = g.boundingBox.getCenter(new T.Vector3());
  const ratio = item.scale.x / unit;
  const { smoothstep } = T.MathUtils;
  const inverse = item.quaternion.clone().invert();
  for (let i = 0; i < pos.count; i++) {
    point
      .fromBufferAttribute(pos, i)
      .sub(origin)
      .multiplyScalar(ratio)
      .applyQuaternion(item.quaternion);
    const { x, y, z } = point;
    const h = y + up;
    const fringe = smoothstep(z, 14, 41) * (1 - smoothstep(h, 5, 36));
    if (fringe) {
      const middle = 1 - smoothstep(Math.abs(x), 17, 36);
      point.y += fringe * middle * (3 + Math.max(0, 6 - h) * 0.86);
      point.x += fringe * Math.tanh(x / 14) * (id === "hair-shag" ? 9 : 5);
      point.applyQuaternion(inverse).divideScalar(ratio).add(origin);
      pos.setXYZ(i, point.x, point.y, point.z);
    }
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Bake the colour for portable GLB export. Use the original strand luminance
// so the pale and dark source textures respond to the same swatches.
function colourHair(map, base, shade) {
  const canvas = document.createElement("canvas");
  canvas.width = map.image.width;
  canvas.height = map.image.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(map.image, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const rgb = [1, 3, 5].map((i) => parseInt(shade.slice(i, i + 2), 16));
  const mean = parseInt(base.slice(3, 5), 16);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const light = (data[i + 1] - mean) * (mean > 120 ? 1.12 : 0.8);
    for (let c = 0; c < 3; c++)
      data[i + c] =
        rgb[c] + light * (light < 0 ? rgb[c] / Math.max(mean, 80) : 1);
  }
  ctx.putImageData(image, 0, 0);
  const dyed = map.clone();
  dyed.source = new T.Source(canvas);
  dyed.needsUpdate = true;
  return dyed;
}

export function accessories(
  subject,
  anchor,
  p,
  sources,
  materials,
  geometries,
  textures,
) {
  const skull = subject.getObjectByName("Skull");
  const { unit, eye, bridge } = anchor;
  for (const id of [styles[p.hairstyle], p.glasses && "round-glasses"]) {
    if (!id) continue;
    const item = sources[id].mesh.clone();
    const [scale, up, back, base] = fits[id];
    const bounds = item.geometry.boundingBox;
    const factor =
      (196 * scale * unit) /
      Math.max(...bounds.getSize(new T.Vector3()).toArray());
    item.scale.setScalar(factor);
    item.rotation.x = id === "hair-shag" ? -0.2 : id === "hair-bun" ? -0.08 : 0;
    item.position
      .set(0, (eye + up) * unit, (bridge - back) * unit)
      .sub(
        bounds
          .getCenter(new T.Vector3())
          .multiplyScalar(factor)
          .applyQuaternion(item.quaternion),
      )
      .sub(skull.getWorldPosition(new T.Vector3()));
    item.name = id;
    if (base) {
      item.geometry = sources[id].combed ??= sweep(item, id, unit, up);
      geometries.add(item.geometry);
    }
    item.material = item.material.clone();
    materials.add(item.material);
    if (base && shades[p.hairColour]) {
      const swatches = (sources[id].swatches ??= new Map());
      if (!swatches.has(p.hairColour))
        swatches.set(
          p.hairColour,
          colourHair(item.material.map, base, shades[p.hairColour]),
        );
      item.material.map = swatches.get(p.hairColour);
      textures.add(item.material.map);
    }
    skull.add(item);
  }
}
