import * as T from "three";
import { faces, fitScalp, styles } from "./studentLooks";
const { smoothstep, lerp } = T.MathUtils;

// Measured landmarks in thousandths of each source mesh's height.
// Neck base, neck centre (depth), wrist (x,y,z), knee and shin (x,z).
const landmarks = {
  a: [815, -9, 375, 757, -10, 43, -13, 49, -17],
  b: [849, -26, 382, 795, -30, 71, -29, 80, -39],
  c: [841, -17, 348, 794, -29, 69, -7, 75, -19],
  d: [824, -18, 366, 766, -21, 62, -22, 68, -34],
};

export function wardrobeFields(student, houses) {
  const outfits = ["Pleated skirt", "Trousers"];
  if ("bd".includes(student)) outfits.reverse();
  return { outfit: [...outfits, "Base model"], tie: true, house: houses };
}

const houseColors = {
  Gryffindor: [
    [154, 47, 51],
    [210, 158, 69],
  ],
  Slytherin: [
    [14, 77, 54],
    [200, 210, 207],
  ],
  Ravenclaw: [
    [22, 50, 103],
    [194, 135, 78],
  ],
  Hufflepuff: [
    [217, 157, 30],
    [37, 32, 29],
  ],
};

// The GLB mask follows the original knit UVs. Red marks the main stripe
// and green marks the fine borders. Bake the dye into the exported texture.
export function dyeSweater(material, mask, house, textures) {
  const map = material.map;
  const [main, border] = houseColors[house] || houseColors.Gryffindor;
  const canvas = document.createElement("canvas");
  const { width, height } = map.image;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(mask.image, 0, 0, width, height);
  const stripes = ctx.getImageData(0, 0, width, height).data;
  ctx.drawImage(map.image, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!stripes[i] && !stripes[i + 1]) continue;
    const strength = 0.64 + (data[i] + data[i + 1] + data[i + 2]) / 375;
    for (let c = 0; c < 3; c++) {
      const dyed = T.MathUtils.lerp(
        data[i + c],
        main[c] * strength,
        stripes[i] / 255,
      );
      data[i + c] = T.MathUtils.lerp(
        dyed,
        border[c] * strength,
        stripes[i + 1] / 255,
      );
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const dyed = map.clone();
  dyed.source = new T.Source(canvas);
  dyed.needsUpdate = true;
  material.map = dyed;
  textures.add(dyed);
}

// Keep the UVs of the original fabric, including its weave and highlights.
export function dyeTie(map, house) {
  const colors = houseColors[house];
  if (!colors || house === "Gryffindor") return map;
  const canvas = document.createElement("canvas");
  canvas.width = map.image.width;
  canvas.height = map.image.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(map.image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const gold = T.MathUtils.smoothstep(d[i + 1] / (d[i] + 1), 0.33, 0.69);
    const light = d[i] / (92 + 116 * gold);
    for (let c = 0; c < 3; c++)
      d[i + c] = light * T.MathUtils.lerp(colors[0][c], colors[1][c], gold);
  }
  ctx.putImageData(pixels, 0, 0);
  const copy = new T.CanvasTexture(canvas);
  copy.colorSpace = map.colorSpace;
  copy.flipY = map.flipY;
  return copy;
}

// Extract only exposed triangles. Compact the attributes too so hidden limbs
// cannot affect camera bounds, exported files or the geometry inspector.
function cut(source, keep, fit) {
  const g = source.geometry,
    pos = g.attributes.position,
    uv = g.attributes.uv;
  const box = g.boundingBox;
  const center = box.getCenter(new T.Vector3());
  const scale = 1000 / (box.max.y - box.min.y);
  const points = Array.from({ length: pos.count }, (_, i) =>
    new T.Vector3()
      .fromBufferAttribute(pos, i)
      .sub(center)
      .multiplyScalar(scale),
  );
  for (const v of points) v.y += 500;
  const indices = [],
    coords = [],
    normals = [],
    tex = [],
    lookup = new Map();
  const tri = new T.Vector3();
  for (let i = 0; i < g.index.count; i += 3) {
    const ids = [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)];
    tri
      .copy(points[ids[0]])
      .add(points[ids[1]])
      .add(points[ids[2]])
      .divideScalar(3);
    if (!keep(tri)) continue;
    for (const j of ids) {
      if (!lookup.has(j)) {
        lookup.set(j, coords.length / 3);
        coords.push(...fit(points[j]));
        tex.push(uv.getX(j), uv.getY(j));
        const n = g.attributes.normal;
        normals.push(n.getX(j), n.getY(j), n.getZ(j));
      }
      indices.push(lookup.get(j));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  return geometry;
}

export function dress(
  subject,
  credit,
  p,
  garments,
  materials,
  textures,
  geometries,
) {
  const body = subject.getObjectByProperty("isMesh", true);
  const [neck, nz, wx, wy, wz, kx, kz, shinX, shinZ] =
    landmarks[credit.student];
  const [eye, bridge] = faces[credit.student];
  const replace = styles[p.hairstyle];
  const keepHead = (v) => !replace || v.y > eye - 17 || Math.abs(v.x) < 36;
  if (!p.outfit || p.outfit === "Base model") {
    const unit = credit.height / 1000;
    if (replace) {
      body.geometry = cut(
        body,
        (v) => v.y < neck || Math.abs(v.x) > 108 || keepHead(v),
        ({ x, y, z }) =>
          y >= neck && Math.abs(x) < 108
            ? fitScalp(credit.student, x, y, z)
            : [x, y, z],
      );
      geometries.add(body.geometry);
      body.scale.setScalar(unit);
      body.position.set(0, 0, 0);
    }
    return { eye, bridge, unit };
  }
  const skirt = p.outfit === "Pleated skirt";
  const base = skirt ? 0 : 43,
    span = 1000 - base;
  const { mesh: clothes, stripeMask } =
    garments[skirt ? "uniform-skirt" : "uniform-trousers"];
  const suit = new T.Group();
  const collar = skirt ? 966 : 974;
  const size = 1000 / (base + (collar * span) / 1000 + (1000 - neck) * 1.04);
  suit.scale.setScalar((size * credit.height) / 1000);
  subject.add(suit);
  body.removeFromParent();
  function part(mesh, name, keep, fit) {
    const geometry = cut(mesh, keep, fit);
    if (name === "Hands" || name === "House tie")
      geometry.computeVertexNormals();
    geometries.add(geometry);
    const m = mesh.material.clone();
    materials.add(m);
    const piece = new T.Mesh(geometry, m);
    piece.name = name;
    piece.userData = mesh.userData;
    suit.add(piece);
    return piece;
  }
  const [cx, cy, cz] = skirt ? [277, 616, 34] : [309, 625, 50];
  const outfit = part(
    clothes,
    p.outfit,
    () => true,
    ({ x, y, z }) => {
      const a = Math.abs(x),
        side = Math.sign(x);
      // Draw the stand in around the neck, leaving the V and shoulders alone.
      const stand = smoothstep(y, 911, 974) * (1 - smoothstep(a, 48, 85));
      x *= 1 - stand * (skirt ? 0.26 : 0.18);
      z -= stand * (z + 3) * (skirt ? 0.23 : 0.15);

      // Ease the fold over the waistband without pinching the pleats.
      const waist =
        smoothstep(y, 550, 630) *
        (1 - smoothstep(y, 669, 772)) *
        (1 - smoothstep(a, 117, 150));
      x *= 1 - waist * 0.055;
      z *= 1 - waist * 0.085;

      if (a > 210 && y < 705) {
        // Shape the cuff across the forearm, squaring its slanted opening
        // with the hand. Keep its centre on the existing wrist joint.
        const u = (a - cx) * 0.56 - (y - cy) * 0.83;
        const v = (a - cx) * 0.83 + (y - cy) * 0.56;
        const cuff = smoothstep(u, -56, -15);
        const shift = cuff * (2 + (z - cz) * 0.39);
        const taper = cuff * v * (skirt ? 0.13 : 0.16);
        x += side * (0.56 * shift - 0.83 * taper);
        y -= 0.83 * shift + 0.56 * taper;
        z -= cuff * (z - cz) * (skirt ? 0.13 : 0.03);
      }
      if (skirt && y < 310) {
        const sock = smoothstep(y, 206, 292);
        x -= side * sock * (a - 58) * 0.14;
        z -= sock * (z + 12) * 0.16;
      }
      return [x, base + (y * span) / 1000, z];
    },
  );
  if (stripeMask && p.house)
    dyeSweater(outfit.material, stripeMask, p.house, textures);
  const neckY = base + (collar * span) / 1000;
  part(
    body,
    "Head",
    (v) => v.y > neck && Math.abs(v.x) < 108 && keepHead(v),
    ({ x, y, z }) => {
      if (replace) [x, y, z] = fitScalp(credit.student, x, y, z);
      // Extend the irregular cut edge inside the shirt. Preserve the jaw
      // and the hair above the nape, including the shorter male necks.
      const t = smoothstep(y, neck + 5, neck + 24);
      const depth = z - nz;
      const front = smoothstep(depth, 40, 48);
      const drop = (1 - t) * (1 - front);
      const throat = Math.min(depth * (skirt ? 1.16 : 0.94), skirt ? 23 : 15);
      const jaw = Math.max(front, smoothstep(y, neck + 9, neck + 27));
      const width = x * lerp(skirt ? 1.12 : 0.91, 1.04, t);
      const back = lerp(throat, depth * 1.04 - 8, jaw);
      // Keep the nape inside the back of the collar through head turns.
      const nape =
        (1 - smoothstep(y, neck + 25, neck + 48)) *
        (1 - smoothstep(depth, -14, 4));
      const fit = lerp(1, Math.min(1, 29 / Math.hypot(width, back)), nape);
      return [width * fit, neckY + (y - neck) * 1.04 - 56 * drop, back * fit];
    },
  );
  part(
    body,
    "Hands",
    (v) => Math.abs(v.x) > wx - 15,
    ({ x, y, z }) => {
      const a = Math.abs(x) - wx;
      const radius = Math.hypot(y - wy, z - wz);
      const cuff = lerp(Math.min(0.93, 12 / radius), 1, smoothstep(a, 2, 25));
      const b = (y - wy) * cuff;
      return [
        Math.sign(x) * (cx + 0.56 * a + 0.83 * b),
        base + (span * cy) / 1000 - 0.83 * a + 0.56 * b,
        cz + (z - wz) * cuff + Math.min(0, a) * 0.3,
      ];
    },
  );
  if (skirt) {
    part(
      body,
      "Knees",
      (v) => v.y > 203 && v.y < 348,
      ({ x, y, z }) => {
        const t = smoothstep(y, 244, 312);
        return [
          Math.sign(x) *
            (58 + (Math.abs(x) - lerp(shinX, kx, t)) * (0.92 + 0.28 * t)),
          266 + (y - 220) * 1.32,
          -12 + (z - lerp(shinZ, kz, t)) * (0.92 + 0.28 * t),
        ];
      },
    );
  } else {
    part(
      garments["uniform-skirt"].mesh,
      "Shoes",
      (v) => v.y < 93,
      ({ x, y, z }) => [x + Math.sign(x) * 10, y, z + 6],
    );
  }
  if (p.tie) {
    const tie = part(
      garments["school-tie"].mesh,
      "House tie",
      (v) => v.y > 505 && v.y < 850 && v.z > 41 && Math.abs(v.x) < 61,
      ({ x, y, z }) => {
        const h = collar - 9 + (Math.min(821, y) - 860) * 0.29;
        // Seat the knot between the collar points, then tuck the blade
        // against the shirt behind the ribbing at the bottom of the V.
        const depth = (skirt ? 51 : 48) - 5 * smoothstep(h, 918, 950);
        const tuck = (skirt ? 11 : 7) - 0.21 * Math.abs(x);
        const blade =
          tuck * (1 - smoothstep(h, 881, 912)) + Math.min(0, h - 881) * 0.95;
        return [
          x * 0.25,
          base + (h * span) / 1000,
          depth + 0.18 * (z - 125) + blade,
        ];
      },
    );
    const map = dyeTie(tie.material.map, p.house);
    if (map !== tie.material.map) textures.add(map);
    tie.material.map = map;
  }
  return {
    unit: suit.scale.y,
    eye: neckY + (eye - neck) * 1.04,
    bridge: (bridge - nz) * 1.04 - 8,
  };
}
