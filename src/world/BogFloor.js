// Low plants and debris on the floor of Thestral Bog. Everything is modelled
// geometry in one material. Cells are planted the first time the player nears
// them, from a seed based on their position, so the bog is the same each visit.
import * as T from "three";
import { bog } from "./WoodLand";
import { scene, camera, clock } from "../kit";
import { height, path, range, rand, noise, seeded } from "../land";
import { peatBasin, zone } from "./layout";

const { sin, cos, PI } = Math;
const SIZE = 24; // Cell width in metres.
const REACH = 72; // Plants shrink into the ground before this distance.
const water = peatBasin.y;

// Collects coloured triangles. Colours darken toward the ground.
export function sketch(build) {
  const points = [], colors = [], sway = [];
  const tint = new T.Color();
  build((corners, color, shade = [1, 1, 1], move = [0, 0, 0]) => {
    tint.set(color);
    corners.forEach((p, i) => {
      points.push(...p);
      colors.push(tint.r * shade[i], tint.g * shade[i], tint.b * shade[i]);
      sway.push(move[i]);
    });
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("sway", new T.Float32BufferAttribute(sway, 1));
  g.computeVertexNormals();
  return g;
}

// A tapering blade that arches over. Two segments and a point.
export function blade(tri, a, foot, reach, h, w, color, droop = 0.25) {
  const c = cos(a), s = sin(a);
  const at = (t, side) => {
    const out = foot + reach * t * t;
    const y = h * (t - droop * t * t * t);
    const half = side * w * (1 - t * 0.55);
    return [c * out - s * half, y, s * out + c * half];
  };
  const [l0, r0, l1, r1, tip] = [
    at(0, -1), at(0, 1), at(0.55, -1), at(0.55, 1), at(1, 0),
  ];
  tri([l0, r0, r1], color, [0.35, 0.35, 0.85], [0, 0, 0.35]);
  tri([l0, r1, l1], color, [0.35, 0.85, 0.85], [0, 0.35, 0.35]);
  tri([l1, r1, tip], color, [0.85, 0.85, 1.15], [0.35, 0.35, 1]);
}

const sedge = () => sketch((tri) => {
  const colors = [0x6f6a4a, 0x565c3c, 0x7d7350, 0x474f33];
  for (let i = 0; i < 17; i++)
    blade(tri, i * 2.4 + range(-0.3, 0.3), range(0, 0.07), range(0.1, 0.42),
      range(0.35, 0.8), range(0.008, 0.016), colors[i % 4], range(0.1, 0.4));
});

const reeds = () => sketch((tri) => {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = range(0.03, 0.3), h = range(1.1, 1.9);
    const x = cos(a) * r, z = sin(a) * r;
    blade((p, ...rest) => tri(p.map(([X, y, Z]) => [X + x, y, Z + z]), ...rest),
      range(0, 6), 0, range(0.1, 0.45), h, 0.014,
      [0x6b6546, 0x565b3d, 0x7f7450][i % 3], 0.12);
    // Some stems carry an old seed head.
    if (i % 3) continue;
    for (let k = 0; k < 4; k++) {
      const u = (k * PI) / 2, v = u + PI / 2, w = 0.015;
      const p = (q, y) => [x + cos(q) * w, y, z + sin(q) * w];
      const top = h * 0.98, low = h * 0.8;
      tri([p(u, low), p(v, low), p(v, top)], 0x3a2c20, undefined, [0.6, 0.6, 0.9]);
      tri([p(u, low), p(v, top), p(u, top)], 0x3a2c20, undefined, [0.6, 0.9, 0.9]);
      tri([[x, 0, z], [x + 0.008, 0, z], [x, low, z]], 0x6b6546, [0.4, 0.4, 1], [0, 0, 0.6]);
    }
  }
});

// Bracken that has browned and collapsed outward.
const bracken = () => sketch((tri) => {
  for (let f = 0; f < 6; f++) {
    const a = f * 1.05 + range(-0.25, 0.25), len = range(0.55, 0.95);
    const rise = range(0.3, 0.55), c = cos(a), s = sin(a);
    const color = [0x4a3c2b, 0x55452f, 0x413628, 0x474630][f % 4];
    const at = (t, side = 0, drop = 0) => {
      const out = len * t, y = rise * sin(t * 2.6) - drop;
      return [c * out - s * side, y, s * out + c * side];
    };
    for (let k = 1; k < 13; k++) {
      const t = k / 13, w = 0.25 * len * sin(PI * Math.min(1, t * 0.86 + 0.14));
      for (const side of [-1, 1])
        tri([at(t - 0.035), at(t + 0.03), at(t + 0.09, side * w, 0.05)],
          color, [0.6, 0.7, 1.1], [t * 0.4, t * 0.4, t * 0.6]);
    }
    tri([at(0, -0.008), at(0, 0.008), at(0.98)], 0x4c3822, [0.5, 0.5, 1], [0, 0, 0.4]);
  }
});

// A drift of curled leaves lying almost flat.
const litter = () => sketch((tri) => {
  const colors = [0x4c3626, 0x5a432c, 0x3e3226, 0x66523a, 0x352b22];
  for (let i = 0; i < 24; i++) {
    const r = 0.85 * Math.sqrt(rand()), a = range(0, 6.28), q = range(0, 6.28);
    const x = cos(a) * r, z = sin(a) * r, l = range(0.045, 0.085), w = l * 0.55;
    const y = 0.012 + rand() * 0.02, curl = range(0.005, 0.035);
    const p = (u, v, up) => [x + cos(q) * u - sin(q) * v, y + up, z + sin(q) * u + cos(q) * v];
    const color = colors[i % 5];
    const stem = p(-l, 0, 0), tip = p(l, 0, curl * 0.4);
    const [a1, a2] = [p(-l * 0.4, w * 0.9, curl), p(l * 0.35, w * 0.75, curl)];
    const [b1, b2] = [p(-l * 0.4, -w * 0.9, curl), p(l * 0.35, -w * 0.75, curl)];
    tri([stem, a1, a2], color, [0.75, 1.05, 1]);
    tri([stem, a2, tip], color, [0.75, 1, 0.9]);
    tri([stem, tip, b2], color, [0.7, 0.85, 0.85]);
    tri([stem, b2, b1], color, [0.7, 0.85, 0.8]);
  }
});

const twigs = () => sketch((tri) => {
  function stick(x, z, y, a, len, w, lift) {
    const c = cos(a), s = sin(a);
    const p = (t, q) => [
      x + c * len * t - s * cos(q) * w * (1 - t * 0.75),
      y + lift * t + sin(q) * w * (1 - t * 0.75),
      z + s * len * t + c * cos(q) * w * (1 - t * 0.75),
    ];
    for (let k = 0; k < 4; k++) {
      const u = (k * PI) / 2, v = u + PI / 2, l = sin(u + 0.8) > 0 ? 1.05 : 0.5;
      tri([p(0, u), p(1, u), p(1, v)], 0x4a4239, [l, l, l]);
      tri([p(0, u), p(1, v), p(0, v)], 0x4a4239, [l, l, l]);
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = range(0, 6.28), x = range(-0.5, 0.5), z = range(-0.5, 0.5);
    const len = range(0.5, 1.25), w = range(0.012, 0.026);
    stick(x, z, w, a, len, w, range(0, 0.09));
    for (const t of [0.4, 0.68])
      stick(x + cos(a) * len * t, z + sin(a) * len * t, w * 1.2,
        a + range(0.4, 0.9) * (rand() < 0.5 ? -1 : 1), len * 0.36, w * 0.5, range(0.02, 0.13));
  }
});

const mushrooms = () => sketch((tri) => {
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, r = 0.05 + i * 0.03, x = cos(a) * r, z = sin(a) * r;
    const h = range(0.05, 0.14), w = range(0.025, 0.055);
    for (let k = 0; k < 6; k++) {
      const u = (k * PI) / 3, v = u + PI / 3;
      const p = (q, R, y) => [x + cos(q) * R, y, z + sin(q) * R];
      tri([[x, h + w * 0.6, z], p(v, w, h), p(u, w, h)], 0x8b8069, [1.1, 0.75, 0.75]);
      if (k % 2) tri([p(u, 0.009, 0), p(v, 0.009, 0), p(u, 0.008, h)], 0x7f7564, [0.5, 0.5, 0.9]);
    }
  }
});

const material = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
material.onBeforeCompile = (s) => {
  s.uniforms.time = clock;
  s.vertexShader =
    "attribute float sway;uniform float time;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      transformed.xz += sway * .07 * vec2(
        sin(time * 1.3 + root.x * .7 + root.z * .3), cos(time * 1.1 + root.z * .6));
      transformed *= 1. - smoothstep(${(REACH * 0.68).toFixed(1)}, ${REACH.toFixed(1)},
        distance(root.xz, cameraPosition.xz));`,
    );
  // Light thin leaves from above, whichever side faces the camera.
  s.fragmentShader = s.fragmentShader.replace(
    "#include <normal_fragment_maps>",
    "normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.7));",
  );
};
material.customProgramCacheKey = () => "bog floor";

let kinds;
const cells = new Map();
const pose = new T.Object3D(), tint = new T.Color(), normal = new T.Vector3();
const up = new T.Vector3(0, 1, 0);

function plantCell(i, j, trees) {
  const left = i * SIZE, top = j * SIZE;
  const near = trees.filter(
    (t) => Math.abs(t.x - left - SIZE / 2) < SIZE && Math.abs(t.z - top - SIZE / 2) < SIZE,
  );
  const lists = Object.fromEntries(Object.keys(kinds).map((k) => [k, []]));
  const put = (kind, x, z, size, flat = false, stretch = 1) => {
    const y = height(x, z);
    pose.position.set(x, y - 0.015, z);
    pose.quaternion.identity();
    if (flat) {
      normal.set(height(x - 0.5, z) - height(x + 0.5, z), 1, height(x, z - 0.5) - height(x, z + 0.5));
      pose.quaternion.setFromUnitVectors(up, normal.normalize());
    }
    pose.rotateY(range(0, 2 * PI));
    pose.scale.set(size, size * stretch, size);
    pose.updateMatrix();
    const light = range(0.72, 1.18), warm = range(-0.09, 0.09);
    lists[kind].push([
      pose.matrix.clone(),
      tint.setRGB(light + warm, light, light - warm * 0.6).clone(),
    ]);
  };
  seeded((i * 7919 + j * 104729 + 17) >>> 0, () => {
    for (let n = 0; n < 1300; n++) {
      const x = left + rand() * SIZE, z = top + rand() * SIZE, roll = rand();
      if (zone(x, z) !== 4 || bog(x, z) < 0.2 + 0.5 * rand()) continue;
      const wet = height(x, z) - water;
      if (wet < -0.55) continue;
      const trail = path(x, z);
      const herd = Math.hypot(x - peatBasin.x, z - peatBasin.z);
      // Trodden ground: bare in the middle, a few stray leaves at its edge.
      const worn = trail < 1.7 || herd < 3;
      const edge = trail < 3 || herd < 9.5;
      // The herd crops the sedge around it. It grows back toward the bank.
      const grazed = 0.45 + 0.55 * Math.min(1, Math.max(0, herd - 3) / 7);
      let trunk = 9;
      for (const t of near)
        trunk = Math.min(trunk, Math.hypot(t.x - x, t.z - z) - t.r);
      if (trunk < -0.15) continue;
      const shelter = 1 - Math.min(1, Math.max(0, trunk) / 5);
      const clump = noise(x * 0.16, z * 0.16) * 0.5 + 0.5;
      const patch = noise(x * 0.07 + 40, z * 0.07) * 0.5 + 0.5;

      if (wet < 0.12) {
        if (worn || edge) continue;
        if (roll < 0.34 * clump * clump) put("reeds", x, z, range(0.65, 1.1));
        else if (roll > 0.72 && wet > -0.25) put("sedge", x, z, range(0.7, 1.2));
        continue;
      }
      if (roll < 0.17 + 0.3 * shelter) {
        if (!worn || rand() < 0.16) put("litter", x, z, range(0.75, 1.35), true);
      } else if (worn) continue;
      else if (roll < 0.52 + 0.3 * clump) {
        if (clump > 0.36 && !(edge && rand() < 0.6))
          put("sedge", x, z, range(0.5, 1.15) * (0.7 + clump * 0.5) * grazed, false, range(0.8, 1.2));
      } else if (roll < 0.87) {
        if (patch > 0.52 && !edge) put("bracken", x, z, range(0.6, 1.15));
      } else if (roll < 0.93) {
        if (rand() < 0.3 + shelter * 0.5) put("twigs", x, z, range(0.7, 1.5), true);
      } else if (shelter > 0.45) put("mushrooms", x, z, range(0.8, 1.6));
    }
  });
  const meshes = [];
  for (const kind in lists) {
    const items = lists[kind];
    if (!items.length) continue;
    const mesh = new T.InstancedMesh(kinds[kind], material, items.length);
    items.forEach(([matrix, color], n) => {
      mesh.setMatrixAt(n, matrix);
      mesh.setColorAt(n, color);
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.name = kind;
    meshes.push(mesh);
  }
  return meshes;
}

let floor;
// Show the cells around the camera. One new cell is planted per frame, nearest first.
export function updateFloor(visible, trees) {
  if (!floor) {
    if (!visible) return;
    kinds = seeded(8821, () => ({
      sedge: sedge(), reeds: reeds(), bracken: bracken(), litter: litter(),
      twigs: twigs(), mushrooms: mushrooms(),
    }));
    floor = new T.Group();
    floor.name = "Bog floor";
    scene.add(floor);
  }
  const { x, z } = camera.position;
  // Nothing this small reads from high above the canopy.
  floor.visible = visible && camera.position.y < water + REACH;
  if (!floor.visible) return;
  const wanted = [];
  const span = Math.ceil(REACH / SIZE);
  const u = Math.floor(x / SIZE), v = Math.floor(z / SIZE);
  for (const cell of cells.values()) cell.visible = false;
  for (let i = u - span; i <= u + span; i++)
    for (let j = v - span; j <= v + span; j++) {
      const dx = Math.max(0, Math.abs((i + 0.5) * SIZE - x) - SIZE / 2);
      const dz = Math.max(0, Math.abs((j + 0.5) * SIZE - z) - SIZE / 2);
      const d = Math.hypot(dx, dz);
      if (d > REACH) continue;
      const cell = cells.get(i + "," + j);
      if (cell) cell.visible = true;
      else wanted.push([d, i, j]);
    }
  if (wanted.length) {
    const [, i, j] = wanted.reduce((a, b) => (b[0] < a[0] ? b : a));
    const cell = new T.Group();
    const meshes = plantCell(i, j, trees);
    if (meshes.length) cell.add(...meshes);
    cells.set(i + "," + j, cell);
    floor.add(cell);
  }
}
