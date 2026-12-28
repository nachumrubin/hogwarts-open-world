// The hidden unicorn sanctuary: trees, rock, water and meadow. The land itself
// is shaped in SanctuaryLand.js. Models are CC0 Poly Haven scans, packed by
// tools/build-sanctuary.mjs. Everything else is grown here.
import { light } from "../light";
import { breathe, early, finished } from "../quiet";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { scene, camera, clock, day, paint } from "../kit";
import { height, noise, path, rand, range, seeded, seededSlowly, pick } from "../land";
import { sweep } from "../sculpt";
import { nearTree, register } from "./WorldPopulator";
import { sketch, blade } from "./BogFloor";
import {
  alongGiant, alongTrack, beds, cover, elder, giant, hollow, meadow, paintCover, pool, shore, smooth,
} from "./SanctuaryLand";

const pack = Object.values(
  import.meta.glob("../assets/sanctuary/*.glb", { eager: true, query: "?url", import: "default" }),
)[0];
const { PI, sin, cos, hypot, abs, max, min } = Math;
const wear = paintCover();
export function coverAt(x, z, channel) {
  const i = Math.floor(((x - cover.x) / cover.size + 0.5) * cover.texels);
  const j = Math.floor(((z - cover.z) / cover.size + 0.5) * cover.texels);
  if (i < 0 || j < 0 || i >= cover.texels || j >= cover.texels) return 0;
  return wear[(j * cover.texels + i) * 4 + channel] / 255;
}
// Circles the herd steers around.
export const obstacles = [];
function collide(x, z, r, y, h, type = "sanctuary") {
  register({ x, z, r, y, h, type });
  obstacles.push([x, z, r]);
}

// Trees set by hand: position, height scale, turn, leaf colour.
const green = [1.5, 1.45, 0.8], moss = [1.15, 1.25, 0.75], gold = [2.9, 1.75, 0.45], amber = [3.5, 1.3, 0.42];
const stands = [
  [elder.x, elder.z, 1.42, 2.1, [1.95, 1.65, 0.7]],
  [562, -143, 1.02, 0.4, green], [569, -129, 0.84, 3.9, gold],
  [585, -119, 0.96, 1.2, moss], [617, -128, 0.9, 5.1, amber],
  [621, -147, 1.05, 2.7, green], [619, -166, 0.82, 0.9, moss],
  [586, -196, 0.98, 4.4, gold], [571, -184, 0.62, 2.2, green],
  [557, -167, 0.86, 5.6, moss], [598, -180, 0.7, 3.2, green],
];
function placeTrees() {
  const trees = [];
  const add = (x, z, s, turn, color, wide = 1) => {
    const y = height(x, z) - 0.25 * s, r = 1.05 * s;
    trees.push({ x, y, z, s, turn, wide, color: new T.Color(...color) });
    collide(x, z, r, y, 19 * s);
  };
  for (const stand of stands) add(...stand);
  // Younger growth thickens the wood round the hollow and along the track.
  for (let i = 0; i < 1400 && trees.length < 92; i++) {
    const x = range(505, 640), z = range(-262, -98), m = meadow(x, z), [d] = alongTrack(x, z);
    if (m < 1.13 || (m > 2.1 && d > 22) || d < (hypot(x - 510, z + 242) < 26 ? 7.5 : 4.2) || path(x, z) < 5.5) continue;
    if (hypot(x - giant.from[0] - 3, z - giant.from[2] + 9) < 13.5) continue; // Keep the way into the giant in view.
    if (nearTree(x, z, (t, q) => q < (t.r + 3) ** 2)) continue;
    if (trees.some((t) => hypot(t.x - x, t.z - z) < 6.6 * (t.s + 0.35))) continue;
    add(x, z, range(0.34, 0.8), range(0, 6.28), pick([green, moss, moss, gold, amber]), range(0.85, 1.1));
  }
  return trees;
}

// Wind that moves whole boughs, with a flutter in the leaves.
function windy(material, amount, flutter, key) {
  material.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.vertexShader = "uniform float time;\n" + s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float gust=time*.8+instanceMatrix[3].x*.31+instanceMatrix[3].z*.17;
      #else
      float gust=time*.8;
      #endif
      float bough=smoothstep(2.,16.,position.y);
      transformed.xz+=bough*${amount.toFixed(3)}*vec2(sin(gust)+.5*sin(gust*2.3+position.x*.4),cos(gust*.8+position.z*.3));
      transformed+=${flutter.toFixed(3)}*bough*sin(time*2.6+position.yzx*4.);`,
    );
    // Cards are lit as one rounded crown, whichever side faces the camera.
    // Sunlight from behind glows through the leaves.
    if (flutter) s.fragmentShader = s.fragmentShader
      .replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;")
      .replace("#include <opaque_fragment>", `
      float under=1.-smoothstep(-.6,.5,inverseTransformDirection(normal,viewMatrix).y);
      outgoingLight+=diffuseColor.rgb*diffuseColor.rgb*vec3(.95,1.05,.35)*under*glow;
      #include <opaque_fragment>`)
      .replace("#include <common>", "#include <common>\nuniform float glow;");
    s.uniforms.glow = day;
  };
  material.customProgramCacheKey = () => key;
  return material;
}

function growTrees(models, group) {
  const trees = placed.trees, parts = ["trunk", "limbs", "leaves"];
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking, map: models.tree0_leaves.material.map, alphaTest: 0.4, side: T.DoubleSide });
  const materials = {
    trunk: windy(models.tree0_trunk.material, 0.05, 0, "glen trunk"),
    limbs: windy(new T.MeshLambertMaterial({ map: models.tree0_limbs.material.map }), 0.05, 0, "glen limbs"),
    leaves: windy(new T.MeshLambertMaterial({
      map: models.tree0_leaves.material.map, alphaTest: 0.36, side: T.DoubleSide }), 0.05, 0.03, "glen leaves"),
  };
  const levels = [0, 1, 2].map((level) => parts.map((part) => {
    const mesh = new T.InstancedMesh(models["tree" + level + "_" + part].geometry, materials[part], trees.length);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(trees.length * 3), 3);
    mesh.castShadow = level < 2;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    if (part === "leaves") mesh.customDepthMaterial = depth;
    group.add(mesh);
    return mesh;
  }));
  const pose = new T.Object3D(), bark = new T.Color(0xcfc4b0);
  for (const t of trees) {
    pose.position.set(t.x, t.y, t.z);
    pose.rotation.set(0, t.turn, 0);
    pose.scale.set(t.s * t.wide, t.s, t.s * t.wide);
    pose.updateMatrix();
    t.matrix = pose.matrix.clone();
  }
  const frustum = new T.Frustum(), ball = new T.Sphere(), view = new T.Matrix4();
  return () => {
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const l of levels) for (const mesh of l) mesh.count = 0;
    for (const t of trees) {
      const d = hypot(t.x - camera.position.x, t.z - camera.position.z, t.y + 9 - camera.position.y);
      ball.center.set(t.x, t.y + 10 * t.s, t.z);
      ball.radius = 17 * t.s;
      // Nearby trees out of view still cast shadows into it.
      if (d > 55 && !frustum.intersectsSphere(ball)) continue;
      const level = levels[d / t.s < 27 ? 0 : d / t.s < 85 ? 1 : 2];
      level.forEach((mesh, i) => {
        mesh.setMatrixAt(mesh.count, t.matrix);
        mesh.setColorAt(mesh.count++, i === 2 ? t.color : bark);
      });
    }
    for (const l of levels) for (const mesh of l) {
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      mesh.visible = mesh.count > 0;
    }
  };
}

// Moss gathers on every upward face of old bark and stone.
function mossy(material, amount, key) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 mp;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
      mp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #else
      mp=(modelMatrix*vec4(position,1.)).xyz;
      #endif`);
    s.fragmentShader = "varying vec3 mp;\n" + s.fragmentShader.replace("#include <normal_fragment_maps>", `
      vec3 smoothN=normal;
      #include <normal_fragment_maps>
      float grain=dot(diffuseColor.rgb,vec3(.5));
      float patchy=sin(mp.x*1.7+sin(mp.z*2.3))*sin(mp.z*1.9+sin(mp.y*2.7+mp.x))*.22;
      float cap=smoothstep(.12,.62,inverseTransformDirection(smoothN,viewMatrix).y*${amount.toFixed(2)}+patchy+(grain-.15)*.7);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.155,.032)*(.55+2.6*grain),cap*.92);`);
  };
  material.customProgramCacheKey = () => "mossy " + key;
  return material;
}

// The fallen giant: a hollow shell with weathered windows in its roof.
function fallGiant(bark, group) {
  const from = new T.Vector3(...giant.from), to = new T.Vector3(...giant.to);
  const axis = to.clone().sub(from), length = axis.length();
  axis.normalize();
  const side = new T.Vector3(-axis.z, 0, axis.x).normalize(), up = new T.Vector3().crossVectors(side, axis);
  if (up.y < 0) up.negate();
  const rows = 46, around = 40;
  const open = (i, k) => {
    const u = i / rows, a = ((k + 0.5) / around) * 2 * PI;
    return [[0.36, 1.15, 0.055, 0.42], [0.68, 1.95, 0.07, 0.36], [0.87, 1.0, 0.035, 0.24]]
      .some(([U, A, w, h]) => ((u - U) / w) ** 2 + ((a - A) / h) ** 2 < 1);
  };
  const positions = [], uv = [], index = [];
  const point = (i, k, inner) => {
    const a = (k / around) * 2 * PI, u = i / rows, wrap = k % around;
    const jag = 0.9 * noise(wrap * 0.83 + 7, 3) + 0.55 * noise(wrap * 2.1, 9);
    const along = u * length + (i === rows ? jag * 1.5 + 0.5 : i === rows - 1 ? jag * 0.6 : 0) - (i ? 0 : 0.15);
    const flare = 0.6 * Math.exp(-u * 12);
    const ridge = 0.1 * sin(a * 9 + u * 5) + 0.16 * noise(cos(a) * 2 + 20, u * 13 + sin(a) * 2) + 0.05 * sin(a * 21 + u * 17);
    const r = inner ? giant.inner + ridge * 0.7 + flare * 0.5 : giant.radius * (1 - 0.07 * u) + ridge + flare * (1 + 0.45 * sin(a * 5));
    const p = from.clone().addScaledVector(axis, along).addScaledVector(up, giant.axis + sin(a) * r).addScaledVector(side, cos(a) * r);
    positions.push(p.x, p.y, p.z);
    uv.push((k / around) * 5, along * 0.31 + (r - giant.radius) * 0.3);
    return positions.length / 3 - 1;
  };
  const grid = [false, true].map((inner) =>
    Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: around + 1 }, (_, k) => point(i, k, inner))));
  const [skin, core] = grid;
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < around; k++) {
      if (open(i, k)) continue;
      quad(skin[i][k], skin[i][k + 1], skin[i + 1][k + 1], skin[i + 1][k]);
      quad(core[i][k], core[i + 1][k], core[i + 1][k + 1], core[i][k + 1]);
      // Close the thickness of the shell round every opening.
      if (i === 0 || open(i - 1, k)) quad(skin[i][k], core[i][k], core[i][k + 1], skin[i][k + 1]);
      if (i === rows - 1 || open(i + 1, k)) quad(skin[i + 1][k + 1], core[i + 1][k + 1], core[i + 1][k], skin[i + 1][k]);
      if (open(i, (k + around - 1) % around)) quad(skin[i + 1][k], core[i + 1][k], core[i][k], skin[i][k]);
      if (open(i, (k + 1) % around)) quad(skin[i][k + 1], core[i][k + 1], core[i + 1][k + 1], skin[i + 1][k + 1]);
    }
  const shell = new T.BufferGeometry();
  shell.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  shell.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  shell.setIndex(index);
  shell.computeVertexNormals();
  const at = (along, s, h) =>
    from.clone().addScaledVector(axis, along).addScaledVector(side, s).addScaledVector(up, h).toArray();
  // The torn root plate frames the way in. Its upper roots still reach skyward.
  const limbs = [];
  seeded(733, () => {
    // Each root wanders, sags under its own weight and forks before it ends.
    const wander = (a, w, reach, start, depth) => {
      const line = [], droop = range(0.02, 0.12), curl = range(-0.5, 0.5), out = range(-0.55, 0.2);
      const n = 6;
      for (let k = 0; k <= n; k++) {
        const u = k / n, q = a + curl * u * u * 0.55 + 0.1 * noise(k * 0.9 + a * 5, depth * 3 + 11) * u;
        const r = start + reach * u, x = cos(q) * r, h = sin(q) * r - droop * reach * u * u * (1.2 + abs(cos(q)));
        line.push([...at((depth ? 0 : 1) * (1 - u) ** 2 * 1.3 + out * u * reach * 0.6 + 0.16 * noise(k * 1.3, a * 7), x, giant.axis + h),
          max(0.022, w * (1 - u) ** 0.8 * (1 + 0.24 * noise(k * 2.1, a * 9)))]);
      }
      limbs.push(sweep(0xffffff, line, 16, 8)[0]);
      if (depth < 2 && w > 0.1)
        for (let f = 0; f < 2; f++)
          if (rand() < 0.85) wander(a + curl * 0.12 + range(-0.3, 0.3), w * range(0.32, 0.5), reach * range(0.35, 0.6), start + reach * range(0.25, 0.6), depth + 1);
    };
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * 2 * PI + range(-0.15, 0.15);
      if (sin(a) < -0.55) continue;
      wander(a, range(0.22, 0.5), range(1, 3.1), giant.radius + 0.05, 0);
    }
    // Snapped boughs along the trunk.
    for (const [t, a, l, w] of [[8.6, 0.35, 2.3, 0.42], [14.5, 2.65, 3.1, 0.5], [18.2, 1.35, 2.4, 0.36], [11.8, 2.2, 1.3, 0.3]])
      limbs.push(sweep(0xffffff, [
        [...at(t - 0.35, cos(a) * 2, giant.axis + sin(a) * 2), w * 1.35],
        [...at(t, cos(a) * 2.9, giant.axis + sin(a) * 2.9), w],
        [...at(t + 0.4, cos(a) * (2.6 + l * 0.6), giant.axis + sin(a) * (2.6 + l * 0.6) + 0.15), w * 0.7],
        [...at(t + 0.5, cos(a + 0.12) * (2.6 + l), giant.axis + sin(a + 0.12) * (2.6 + l) + 0.5), 0.05],
      ], 8, 8)[0]);
  });
  for (const g of limbs) {
    const map = g.attributes.uv;
    for (let i = 0; i < map.count; i++) map.setXY(i, map.getX(i) * 1.2, map.getY(i) * 1.1);
  }
  const mesh = new T.Mesh(mergeGeometries([shell, ...limbs]), bark);
  mesh.name = "Fallen giant";
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}
function wallGiant() {
  const [x0, y0, z0] = giant.from, [x1, y1, z1] = giant.to, l = hypot(x1 - x0, z1 - z0);
  const sx = -(z1 - z0) / l, sz = (x1 - x0) / l;
  for (let t = 0; t <= 1.001; t += 0.8 / l)
    for (const s of [-1, 1])
      collide(x0 + (x1 - x0) * t + sx * 2.22 * s, z0 + (z1 - z0) * t + sz * 2.22 * s, 0.42, y0 + (y1 - y0) * t - 1, 3.4);
  // Roots either side of the way in.
  for (const s of [-1, 1]) for (const w of [3, 3.8])
    collide(x0 - (x1 - x0) * 0.012 + sx * w * s, z0 - (z1 - z0) * 0.012 + sz * w * s, 0.5, y0 - 1, 3);
}

// Scanned rock: the face under the ridge, boulders round the spring, and
// a few in the meadow left where they rolled. Model, x, z, scale, turn, sink, tilt.
const scarp = [
  ["rock_face_02_0", -2.42, 2.35, -0.16, -0.5], ["rock_face_01_0", -2.17, 1.6, -0.1, -1.1], ["rock_face_01_0", -2.66, 1.5, -0.08, -1],
  ["rock_face_02_0", -1.97, 2, -0.2, -0.4], ["rock_face_02_0", -2.88, 1.9, -0.2, -0.5], ["rock_face_01_0", -1.78, 1.1, -0.12, -0.8],
];
// Find the foot of the bank in one direction from the middle of the meadow.
function bankFoot(a) {
  for (let r = 18; r < 44; r += 0.25) {
    const x = hollow.x + r * cos(a), z = hollow.z + r * sin(a);
    if (height(x, z) > 47.6) return [x, z];
  }
  return [hollow.x + 30 * cos(a), hollow.z + 30 * sin(a)];
}
const boulders = [
  [0, 563.6, -174.0, 1.15, 0.6, 0.15], [3, 561.4, -171.8, 1.35, 2.4, 0.25], [4, 566.6, -176.2, 1.1, 4, 0.2],
  [1, 569.6, -177.2, 0.95, 1.1, 0.2], [5, 560.9, -167.0, 0.95, 5.2, 0.25], [2, 573.8, -177.1, 0.7, 2.8, 0.15],
  [1, 579.4, -163.2, 0.72, 3.4, 0.28], [3, 577.6, -174.6, 0.55, 0.3, 0.2], [4, 565.1, -159.1, 0.6, 1.9, 0.25],
  [0, 593.8, -128.7, 0.95, 2.2, 0.3], [5, 566.8, -138.2, 1.05, 0.7, 0.35], [2, 610.4, -147.4, 0.9, 4.6, 0.3],
];
function placeRocks() {
  for (const [, x, z, s] of boulders) if (s > 0.6) collide(x, z, s * 1.02, height(x, z) - 1, 1 + s * 0.6, "sanctuary");
}
const pebbles = [];

function setRocks(models, group) {
  const material = {};
  const lists = new Map();
  const add = (name, x, y, z, s, turn, tilt = 0, roll = 0) => {
    if (!lists.has(name)) lists.set(name, []);
    lists.get(name).push(new T.Matrix4().compose(new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(tilt, turn, roll, "YXZ")), new T.Vector3(s, s, s)));
  };
  for (const [name, a, s, tilt, back] of scarp) {
    const [x, z] = bankFoot(a);
    add(name, x + cos(a) * back, pool.y - 0.5, z + sin(a) * back, s, Math.atan2(-cos(a), -sin(a)), tilt);
  }
  for (const [k, x, z, s, turn, sink] of boulders) add("rock_moss_set_01_" + k, x, height(x, z) + (0.45 - sink) * s, z, s, turn);
  seeded(3407, () => {
    // Water-worn stones ring the pool and spill down from the spring.
    for (let i = 0; i < 190; i++) {
      const a = range(0, 2 * PI), west = 0.5 + 0.5 * cos(a + 2.5);
      if (rand() > 0.18 + 0.82 * west ** 2) continue;
      const r = range(0.78, 1.28) * 8, x = pool.x + 1.18 * r * cos(a), z = pool.z + r * sin(a);
      const s = range(0.12, 0.42) * (0.7 + west * 0.6);
      add("rock_moss_set_02_" + Math.floor(rand() * 7), x, height(x, z) - s * 0.1, z, s, range(0, 6.28), range(-0.3, 0.3), range(-0.3, 0.3));
    }
    for (let i = 0; i < 34; i++) {
      const x = range(556, 626), z = range(-198, -120), m = meadow(x, z);
      if (m < 0.85 || m > 1.5 || alongTrack(x, z)[0] < 1.8 || abs(alongGiant(x, z)[1]) < 3.6) continue;
      const s = range(0.25, 0.8);
      add("rock_moss_set_01_" + Math.floor(rand() * 6), x, height(x, z) + s * 0.05, z, s, range(0, 6.28));
    }
  });
  for (const [name, matrices] of lists) {
    const key = name.replace(/_\d+$/, "");
    if (!material[key]) {
      material[key] = mossy(models[name].material, key.startsWith("rock_face") ? 0.75 : 1, key);
      material[key].color.set(key.startsWith("rock_face") ? 0xb9b8ae : 0xc3c4bc);
      material[key].side = T.DoubleSide;
    }
    const mesh = new T.InstancedMesh(models[name].geometry, material[key], matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = name;
    mesh.computeBoundingSphere();
    group.add(mesh);
    pebbles.push(mesh);
  }
}

// The spring slips over the lip of the bank and down the rock into the pool.
function pourSpring(group) {
  const a = scarp[0][1], out = new T.Vector3(-cos(a), 0, -sin(a)), [fx, fz] = bankFoot(a), ray = new T.Raycaster();
  const rocks = pebbles.filter((m) => m.name.startsWith("rock_face"));
  for (const m of rocks) m.updateMatrixWorld();
  const falls = [];
  // Reach from the pool back to the face at each height. Water never runs uphill or inward.
  const at = (r, y, w) => falls.push([fx + out.x * r, y, fz + out.z * r, w]);
  let front = -9, lip = 0;
  for (let r = -9; r < 0; r += 0.25) lip = max(lip, height(fx + out.x * r, fz + out.z * r));
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const y = lip + 0.05 - (i / steps) * (lip - pool.y);
    let r = 7;
    while (r > -8 && height(fx + out.x * r, fz + out.z * r) < y) r -= 0.1;
    ray.set(new T.Vector3(fx + out.x * 9, y, fz + out.z * 9), out.clone().negate());
    const hits = ray.intersectObjects(rocks);
    if (hits.length) r = max(r, 9 - hits[0].distance);
    front = max(front, r);
    if (!i) at(front - 2.6, lip - 0.02, 0.35), at(front - 1.2, lip + 0.06, 0.5);
    if (y > pool.y + 0.5) at(front + 0.1 + 0.012 * i, y, 0.6 + 0.022 * i);
  }
  at(front + 0.5, pool.y + 0.03, 1.35);
  at(front + 1.6, pool.y + 0.03, 1.8);
  const curve = new T.CatmullRomCurve3(falls.map(([x, y, z]) => new T.Vector3(x, y, z)), false, "centripetal");
  const across = new T.Vector3(-out.z, 0, out.x), n = 110, w = 8, points = [], uv = [], steep = [], index = [];
  const length = curve.getLength(), tangent = new T.Vector3(), p = new T.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPoint(i / n, p);
    curve.getTangent(i / n, tangent);
    const f = (i / n) * (falls.length - 1), a = Math.min(Math.floor(f), falls.length - 2);
    const width = T.MathUtils.lerp(falls[a][3], falls[a + 1][3], f - a);
    for (let k = 0; k <= w; k++) {
      const s = k / w - 0.5;
      points.push(p.x + across.x * s * width, p.y - 0.12 * (2 * s) ** 2 + 0.03 * sin(k * 2.4 + i), p.z + across.z * s * width);
      uv.push(k / w, (i / n) * length);
      steep.push(max(0, -tangent.y));
      if (i < n && k < w) {
        const q = i * (w + 1) + k;
        index.push(q, q + w + 1, q + 1, q + 1, q + w + 1, q + w + 2);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("steep", new T.Float32BufferAttribute(steep, 1));
  g.setIndex(index);
  const noiseLib = `
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
  const water = new T.Mesh(g, new T.ShaderMaterial({
    uniforms: { clock, day }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: "attribute float steep;varying float st;varying vec2 u;void main(){st=steep;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float clock,day;varying float st;varying vec2 u;${noiseLib}
      void main(){
      float run=u.y-clock*(1.5+st);
      float strands=vn(vec2(u.x*9.,run*1.1))*.6+vn(vec2(u.x*23.,run*2.6))*.4;
      float foam=smoothstep(.42,.85,strands+st*.26);
      float edge=smoothstep(0.,.16,u.x+.1*vn(vec2(run,3.)))*smoothstep(1.,.84,u.x-.1*vn(vec2(run,8.)));
      vec3 c=mix(vec3(.2,.31,.29),vec3(.82,.9,.9),foam)*(.1+.9*day);
      gl_FragColor=vec4(c,edge*mix(.3+.2*st,.86,foam)*smoothstep(0.,1.2,u.y));
      #include <colorspace_fragment>
      }`,
  }));
  water.name = "Sanctuary spring";
  water.renderOrder = 2;
  // Rings spread from where the fall meets the pool.
  const rings = new T.Mesh(new T.PlaneGeometry(6, 6).rotateX(-PI / 2), new T.ShaderMaterial({
    uniforms: { clock, day }, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float clock,day;varying vec2 u;${noiseLib}
      void main(){float r=length(u);
      float w=sin(r*26.-clock*5.+vn(u*4.)*2.);
      float foam=smoothstep(.36,.05,r+.2*vn(u*9.+clock*.7));
      float a=max(foam*.75,smoothstep(.55,1.,w)*.17*smoothstep(1.,.2,r));
      gl_FragColor=vec4(vec3(.8,.89,.88)*(.1+.9*day),a);
      #include <colorspace_fragment>
      }`,
  }));
  rings.position.set(fx + out.x * (front + 0.9), pool.y + 0.03, fz + out.z * (front + 0.9));
  rings.renderOrder = 3;
  group.add(water, rings);
}

// Low plants, planted in cells so distant ones cost nothing.
const petals = (tri, x, y, z, r, count, color, lift, heart) => {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 2 * PI, w = PI / count, p = (q, d, h) => [x + cos(q) * d, y + h, z + sin(q) * d];
    tri([p(a, r * 0.15, 0), p(a - w * 0.85, r * 0.75, lift), p(a, r, lift * 0.9)], color, [0.72, 1, 1.05], [1, 1, 1]);
    tri([p(a, r * 0.15, 0), p(a, r, lift * 0.9), p(a + w * 0.85, r * 0.75, lift)], color, [0.72, 1.05, 0.95], [1, 1, 1]);
  }
  tri([[x - r * 0.18, y + 0.006, z - r * 0.1], [x, y + 0.012, z + r * 0.2], [x + r * 0.18, y + 0.006, z - r * 0.1]], heart, [1, 1, 1], [1, 1, 1]);
};
const stem = (tri, x, z, X, y, Z, color) =>
  tri([[x - 0.004, 0, z], [x + 0.004, 0, z], [X, y, Z]], color, [0.4, 0.4, 0.9], [0, 0, 1]);
const plants = {
  turf: { reach: 25, make: () => sketch((tri) => {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 16) * 0.34, x = cos(a) * r, z = sin(a) * r;
      blade((p, ...rest) => tri(p.map(([u, y, v]) => [u + x, y, v + z]), ...rest),
        range(0, 6.28), 0, range(0.05, 0.2), range(0.15, 0.36), 0.0088, pick([0x5f7a30, 0x4f6b2a, 0x7c8b43, 0x43602a, 0x8f9150]), 0.25);
    }
  }) },
  tussock: { reach: 82, make: () => sketch((tri) => {
    for (let i = 0; i < 17; i++)
      blade(tri, i * 2.4 + range(-0.3, 0.3), range(0, 0.13), range(0.12, 0.44), range(0.34, 0.68), range(0.009, 0.015),
        pick([0x6c833a, 0x587232, 0x8f9650, 0x4c6630, 0xaca468]), range(0.15, 0.45));
  }) },
  anemone: { reach: 48, make: () => sketch((tri) => {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, r = 0.06 + i * 0.045, x = cos(a) * r, z = sin(a) * r, y = range(0.13, 0.24);
      stem(tri, x, z, x * 1.1, y, z * 1.1, 0x64803a);
      petals(tri, x * 1.1, y, z * 1.1, range(0.034, 0.046), 6, pick([0xffffff, 0xf4eef8, 0xfff8ec]), 0.012, 0xe8c944);
      blade(tri, a + 1, r, 0.1, 0.12, 0.017, 0x567a35, 0.5);
    }
  }) },
  bluebell: { reach: 48, make: () => sketch((tri) => {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, r = 0.05 + i * 0.045, x = cos(a) * r, z = sin(a) * r, y = range(0.26, 0.42), lean = range(0, 6.28);
      const X = x + cos(lean) * 0.09, Z = z + sin(lean) * 0.09;
      stem(tri, x, z, X, y, Z, 0x5d7440);
      for (let k = 0; k < 5; k++) {
        const t = 0.55 + k * 0.11, u = x + (X - x) * t + cos(lean + k * 2) * 0.022, v = z + (Z - z) * t + sin(lean + k * 2) * 0.022, h = y * (t + 0.04);
        const color = pick([0x6a69c9, 0x5b5dbb, 0x8580d8]);
        for (let q = 0; q < 3; q++) {
          const b = q * 2.09, c = b + 2.09;
          tri([[u, h, v], [u + cos(b) * 0.014, h - 0.036, v + sin(b) * 0.014], [u + cos(c) * 0.014, h - 0.036, v + sin(c) * 0.014]], color, [0.8, 1.1, 1.1], [0.8, 0.8, 0.8]);
        }
      }
      blade(tri, a, r, 0.12, 0.24, 0.009, 0x4f7034, 0.4);
    }
  }) },
  buttercup: { reach: 40, make: () => sketch((tri) => {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + 1, r = 0.05 + i * 0.05, x = cos(a) * r, z = sin(a) * r, y = range(0.18, 0.36);
      stem(tri, x, z, x * 1.2, y, z * 1.2, 0x6b8538);
      petals(tri, x * 1.2, y, z * 1.2, 0.024, 5, 0xf2cf3e, 0.014, 0xc99a1c);
    }
  }) },
  foxglove: { reach: 80, make: () => sketch((tri) => {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1, x = cos(a) * 0.16, z = sin(a) * 0.16, h = range(0.85, 1.45), color = pick([0xd9b3d6, 0xefe3ee, 0xc48fc0]);
      tri([[x - 0.01, 0, z], [x + 0.01, 0, z], [x, h, z]], 0x66793f, [0.4, 0.4, 1], [0, 0, 1]);
      tri([[x, 0, z - 0.01], [x, 0, z + 0.01], [x, h, z]], 0x66793f, [0.4, 0.4, 1], [0, 0, 1]);
      for (let k = 0; k < 13; k++) {
        const t = 0.42 + k * 0.043, y = h * t, b = k * 1.9, s = 0.058 * (1.25 - t), u = cos(b), v = sin(b);
        const base = [x, y, z], w = [-v * s * 0.55, 0, u * s * 0.55], tip = [x + u * s * 1.6, y - s * 0.8, z + v * s * 1.6];
        tri([base, [tip[0] + w[0], tip[1], tip[2] + w[2]], [tip[0], tip[1] + s * 0.5, tip[2]]], color, [0.8, 1, 1.05], [t, t, t]);
        tri([base, [tip[0], tip[1] + s * 0.5, tip[2]], [tip[0] - w[0], tip[1], tip[2] - w[2]]], color, [0.8, 1.05, 1], [t, t, t]);
        tri([base, [tip[0] - w[0], tip[1], tip[2] - w[2]], [tip[0] + w[0], tip[1], tip[2] + w[2]]], color, [0.7, 0.75, 0.75], [t, t, t]);
      }
      for (let k = 0; k < 4; k++)
        blade((p, ...rest) => tri(p.map(([q, y, w]) => [q + x, y, w + z]), ...rest), a + k * 1.6, 0.02, 0.24, 0.2, 0.036, 0x54703a, 0.7);
    }
  }) },
  rush: { reach: 70, make: () => sketch((tri) => {
    for (let i = 0; i < 15; i++)
      blade(tri, i * 2.4, range(0, 0.14), range(0.05, 0.3), range(0.55, 1.15), 0.0085, pick([0x55703a, 0x46602f, 0x7b8a4c]), 0.1);
  }) },
  leaves: { reach: 34, make: () => sketch((tri) => {
    for (let i = 0; i < 15; i++) {
      const r = Math.sqrt(rand()), a = range(0, 6.28), q = range(0, 6.28), l = range(0.04, 0.075);
      const x = cos(a) * r, z = sin(a) * r, y = 0.02 + rand() * 0.03, c = cos(q) * l, s = sin(q) * l, up = range(0, 0.02);
      const color = pick([0xc07b2c, 0x9c4f26, 0xc9a040, 0x7d5a30]);
      tri([[x - c, y, z - s], [x - s * 0.55, y + up, z + c * 0.55], [x + c, y + 0.006, z + s]], color, [0.8, 1, 1]);
      tri([[x - c, y, z - s], [x + c, y + 0.006, z + s], [x + s * 0.55, y + up, z - c * 0.55]], color, [0.8, 1, 0.9]);
    }
  }) },
  pads: { reach: 70, make: () => sketch((tri) => {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4, r = 0.2 + i * 0.16, x = cos(a) * r, z = sin(a) * r, w = range(0.11, 0.19), color = pick([0x4d7038, 0x5d7c3c, 0x7a7d40]);
      for (let k = 0; k < 9; k++) {
        const b = 0.3 + k * 0.63, c = b + 0.63;
        tri([[x, 0.02, z], [x + cos(c) * w, 0.028, z + sin(c) * w], [x + cos(b) * w, 0.028, z + sin(b) * w]], color, [0.75, 1, 1]);
      }
      if (i === 2) petals(tri, x, 0.05, z, 0.085, 8, 0xfaf3ee, 0.05, 0xe3b93c);
    }
  }) },
  fern: { reach: 75 }, sorrel: { reach: 24 },
};
function foliage(reach, map) {
  const m = new T.MeshLambertMaterial({ vertexColors: !map, map, side: T.DoubleSide, alphaTest: map ? 0.4 : 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.vertexShader = (map ? "" : "attribute float sway;") + "uniform float time;\n" + s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float bend=${map ? "smoothstep(.05,.5,position.y)*.4" : "sway"};
      float gust=.6+.4*sin(time*.37+root.x*.09+root.z*.06);
      transformed.xz+=bend*.06*gust*vec2(sin(time*1.7+root.x*.8+root.z*.3),cos(time*1.3+root.z*.7));
      transformed*=1.-smoothstep(${(reach * 0.66).toFixed(1)},${reach.toFixed(1)},distance(root.xz,cameraPosition.xz));`);
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>",
      "normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.8));");
  };
  m.customProgramCacheKey = () => "glen plant " + reach + !!map;
  return m;
}
const CELL = 14;
async function growMeadow(models, group) {
  const cells = new Map(), pose = new T.Object3D(), color = new T.Color(), normal = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const put = (kind, x, z, size, tint = 0xffffff, stretch = 1, lie = 0) => {
    const key = Math.floor(x / CELL) + "," + Math.floor(z / CELL);
    if (!cells.has(key)) cells.set(key, { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, kinds: {} });
    const { kinds } = cells.get(key), y = kind === "pads" ? pool.y : height(x, z);
    pose.position.set(x, y - (kind === "pads" ? 0 : 0.02), z);
    pose.quaternion.identity();
    if (lie) {
      normal.set(height(x - 0.5, z) - height(x + 0.5, z), 1, height(x, z - 0.5) - height(x, z + 0.5)).normalize();
      pose.quaternion.setFromUnitVectors(up, normal);
    }
    pose.rotateY(range(0, 6.28));
    pose.scale.set(size, size * stretch, size);
    pose.updateMatrix();
    const l = range(0.78, 1.16);
    (kinds[kind] ??= []).push([pose.matrix.clone(), color.set(tint).multiplyScalar(l).clone()]);
  };
  const trees = placed.trees;
  const shadeAt = (x, z) => {
    let s = 0;
    for (const t of trees) s = max(s, 1 - hypot(t.x - x, t.z - z) / (9 * t.s));
    return s;
  };
  const inGiant = (x, z, w) => { const [t, s] = alongGiant(x, z); return t > -0.03 && t < 1.03 && abs(s) < w; };
  await seededSlowly(5077, breathe, function* () {
    // Meadow. Drifts of one flower at a time, as they seed in the wild.
    for (let i = 0; i < 36000; i++) {
      if (i % 200 === 199) yield;
      const x = range(546, 632), z = range(-204, -112), roll = rand(), m = meadow(x, z);
      if (m > 1.5) continue;
      const s = shore(x, z), worn = coverAt(x, z, 0), bed = coverAt(x, z, 3), lush = coverAt(x, z, 1);
      if (s < 1.03 || inGiant(x, z, 2.7) || rand() < worn * 1.6) continue;
      if (nearTree(x, z, (t, q) => q < (t.r * 0.9) ** 2)) continue;
      const wild = noise(x * 0.11, z * 0.11) * 0.5 + 0.5, drift = noise(x * 0.085 + 31, z * 0.085 + 7) * 0.5 + 0.5, shade = shadeAt(x, z);
      if (roll < 0.63) {
        if (rand() < lush) put("turf", x, z, range(0.75, 1.25) * (1 - bed * 0.4), shade > 0.3 ? 0xc6d6b0 : 0xffffff, 1 - bed * 0.75, 1);
      } else if (roll < 0.775) {
        // Taller grass grows where the herd grazes least.
        if (rand() < (0.3 + smooth(0.45, 0.95, m) * 0.7 + smooth(0.48, 0.68, wild) * 0.8) * lush * (1 - bed))
          put("tussock", x, z, range(0.65, 1.15), 0xffffff, range(0.8, 1.15));
      } else if (bed > 0.2) continue;
      else if (roll < 0.86) {
        if (drift > 0.5 && m < 1.12) put("anemone", x, z, range(1, 1.6));
        else if (drift < 0.44 && (shade > 0.12 || m > 0.8) && m < 1.35) put("bluebell", x, z, range(0.95, 1.5));
      } else if (roll < 0.9) {
        if (wild > 0.46 && shade < 0.2 && m < 0.95) put("buttercup", x, z, range(0.8, 1.2));
      } else if (roll < 0.915) {
        if (m > 0.78 && m < 1.15 && drift < 0.52 && shade < 0.6) put("foxglove", x, z, range(0.75, 1.1));
      } else if (roll < 0.95) {
        if (shade > 0.1 || m > 0.95) put("leaves", x, z, range(0.7, 1.1), 0xffffff, 1, 1);
      } else if (shade > 0.35 || (m > 0.9 && wild > 0.55)) {
        if (rand() < 0.4) put("sorrel", x, z, range(1.7, 2.6), 0xffffff, 1, 1);
      }
    }
    for (let i = 0; i < 420; i++) {
      const a = range(0, 2 * PI), r = range(0.93, 1.2) * 8.2, x = pool.x + 1.18 * r * cos(a), z = pool.z + r * sin(a), s = shore(x, z);
      // The herd keeps its drinking place on the east bank clear.
      if (s < 0.94 || s > 1.2 || abs(a - 0.55) < 0.75 || coverAt(x, z, 0) > 0.4 || noise(a * 5, 4) < -0.12) continue;
      put("rush", x, z, range(0.7, 1.15));
    }
    for (let i = 0; i < 60; i++) {
      const a = range(0.9, 3.4), r = range(0.3, 0.88) * 7.2, x = pool.x + 1.18 * r * cos(a), z = pool.z + r * sin(a);
      if (noise(x * 0.3, z * 0.3) > 0.02) put("pads", x, z, range(0.8, 1.4));
    }
    // Ferns crowd the shade, the fallen giant and the way in.
    for (let i = 0; i < 12500; i++) {
      if (i % 200 === 0) yield;
      const x = range(474, 640), z = range(-276, -100), m = meadow(x, z), [d] = alongTrack(x, z);
      if (m < 0.86 || coverAt(x, z, 0) > 0.25 || inGiant(x, z, 2.9) || path(x, z) < 4.2 || shore(x, z) < 1.15) continue;
      const rim = smooth(0.92, 1.12, m) * smooth(1.75, 1.3, m), way = max(smooth(9, 2.5, d), 0.85 * smooth(13, 17, hypot(x - 500, z + 250)) * smooth(27, 23, hypot(x - 500, z + 250))), log = inGiant(x, z, 5.5) ? 0.9 : 0;
      const clump = noise(x * 0.2 + 50, z * 0.2) * 0.5 + 0.5;
      if (rand() > max(rim * 0.62, way * 0.75, log, 0.07) * smooth(0.3, 0.62, clump)) continue;
      if (nearTree(x, z, (t, q) => q < (t.r + 0.15) ** 2)) continue;
      put("fern", x, z, range(1.1, 2.5), pick([0xe2ecc0, 0xc9dba6, 0xe8dc9c]), range(0.9, 1.3));
      if (rand() < 0.5) put("leaves", x + range(-1, 1), z + range(-1, 1), range(0.7, 1.2), 0xffffff, 1, 1);
    }
  });
  const kinds = {};
  for (const [name, plant] of Object.entries(plants)) {
    kinds[name] = plant.make
      ? [seeded(name.length * 971 + name.charCodeAt(0), plant.make)]
      : name === "fern"
        ? [0, 1, 2, 3].map((i) => models["fern_02_" + i].geometry)
        : [mergeGeometries([1, 3, 4, 6, 2].map((i, k) => models["shrub_sorrel_01_" + i].geometry.clone()
            .rotateY(k * 1.7).translate(cos(k * 2.4) * 0.05 * k * 0.6, 0, sin(k * 2.4) * 0.05 * k * 0.6)))];
    await breathe();
    plant.material = foliage(plant.reach, plant.make ? null : models[name === "fern" ? "fern_02_0" : "shrub_sorrel_01_0"].material.map);
  }
  const list = [];
  let turn = 0;
  for (const cell of cells.values()) {
    if (++turn % 6 === 0) await breathe();
    for (const name in cell.kinds) {
      const shapes = kinds[name];
      shapes.forEach((geometry, variant) => {
        const items = cell.kinds[name].filter((_, i) => i % shapes.length === variant);
        if (!items.length) return;
        const mesh = new T.InstancedMesh(geometry, plants[name].material, items.length);
        items.forEach(([matrix, tint], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, tint);
        });
        mesh.name = "Sanctuary " + name;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
        list.push([mesh, cell.x, cell.z, plants[name].reach + CELL * 0.71]);
      });
    }
  }
  return () => {
    const { x, y, z } = camera.position;
    for (const [mesh, X, Z, reach] of list) mesh.visible = hypot(X - x, Z - z, max(0, y - 58)) < reach;
  };
}

// Plants that have taken root on the fallen giant, and old stubs of life in it.
function nurse(models, group) {
  const ferns = [], pose = new T.Object3D(), [x0, y0, z0] = giant.from, [x1, y1, z1] = giant.to, l = hypot(x1 - x0, z1 - z0);
  seeded(611, () => {
    for (let i = 0; i < 46; i++) {
      const t = range(0.05, 0.96), a = range(0.75, 2.4), r = giant.radius * (1 - 0.07 * t) - 0.02;
      const s = cos(a) * r, y = y0 + (y1 - y0) * t + giant.axis + sin(a) * r;
      if ([[0.36, 1.15], [0.68, 1.95], [0.87, 1]].some(([u, w]) => abs(t - u) < 0.09 && abs(a - w) < 0.55)) continue;
      pose.position.set(x0 + (x1 - x0) * t - ((z1 - z0) / l) * s, y - 0.04, z0 + (z1 - z0) * t + ((x1 - x0) / l) * s);
      pose.rotation.set(0, range(0, 6.28), 0);
      pose.scale.setScalar(range(0.8, 1.9));
      pose.updateMatrix();
      ferns.push(pose.matrix.clone());
    }
  });
  const mesh = new T.InstancedMesh(models.fern_02_1.geometry, plants.fern.material, ferns.length);
  ferns.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = false;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

// Soft light: slanting shafts by day, a breath of mist on the pool near dawn and dusk.
function lightAir(group) {
  const beam = paint(64, 256, (g) => {
    const across = g.createLinearGradient(0, 0, 64, 0);
    for (const [t, a] of [[0, 0], [0.3, 0.5], [0.5, 1], [0.72, 0.4], [1, 0]]) across.addColorStop(t, `rgba(255,255,255,${a})`);
    g.fillStyle = across;
    g.fillRect(0, 0, 64, 256);
    const down = g.createLinearGradient(0, 0, 0, 256);
    for (const [t, a] of [[0, 0], [0.25, 1], [0.7, 0.55], [1, 0]]) down.addColorStop(t, `rgba(0,0,0,${a})`);
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = down;
    g.fillRect(0, 0, 64, 256);
  });
  const shaft = new T.MeshBasicMaterial({ map: beam, color: 0xffe9b8, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });
  const shafts = [[592, -140, 3.6], [585, -148, 2.4], [598, -147, 2.8], [577, -157, 3.2], [604, -171, 1.5], [590, -162, 2], [612, -152, 2.6]].map(([x, z, w], i) => {
    const g = new T.Group();
    const mesh = new T.Mesh(new T.PlaneGeometry(w, 20), shaft.clone());
    g.add(mesh);
    g.position.set(x, height(x, z) + 8.4, z);
    g.userData.phase = i * 1.7;
    group.add(g);
    return g;
  });
  const wisp = paint(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, "#ffffff66"); r.addColorStop(0.5, "#ffffff22"); r.addColorStop(1, "#ffffff00");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const vapour = seeded(88, () => Array.from({ length: 11 }, (_, i) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisp, transparent: true, depthWrite: false, opacity: 0 }));
    const a = i * 2.4, r = 2 + i * 0.9;
    s.userData = { x: pool.x + cos(a) * r * 1.2, z: pool.z + sin(a) * r };
    s.position.set(s.userData.x, pool.y + range(0.5, 1), s.userData.z);
    s.scale.set(range(7, 11), range(1.8, 2.8), 1);
    group.add(s);
    return s;
  }));
  return (hour, weather) => {
    const t = clock.value, sun = ((hour - 6) * PI) / 12, clear = weather === "Clear" ? 1 : weather === "Mist" ? 0.35 : 0;
    const strength = smooth(0.08, 0.4, sin(sun)) * clear;
    for (const g of shafts) {
      g.visible = strength > 0.01;
      // Lean with the sun and turn about that axis to face the viewer.
      g.rotation.set(0, Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z), 0);
      const lean = cos(sun) * cos(g.rotation.y);
      g.children[0].rotation.z = -lean * 0.75;
      const d = hypot(camera.position.x - g.position.x, camera.position.z - g.position.z);
      g.children[0].material.opacity = strength * smooth(2, 9, d) * smooth(63, 54, camera.position.y) * (0.085 + 0.035 * sin(t * 0.23 + g.userData.phase));
    }
    const damp = max(smooth(9.5, 6.5, hour) * smooth(3.5, 5.5, hour), smooth(17.5, 20, hour) * smooth(24.5, 21, hour), weather === "Mist" ? 0.8 : 0);
    vapour.forEach((s, i) => {
      s.visible = damp > 0.01;
      s.position.x = s.userData.x + 1.6 * sin(t * 0.05 + i);
      s.position.z = s.userData.z + 1.2 * cos(t * 0.043 + i * 2);
      s.material.color.setScalar(0.16 + 0.74 * day.value);
      s.material.opacity = damp * (0.36 + 0.1 * sin(t * 0.2 + i));
    });
  };
}

const placed = {};
export function sanctuary() {
  const root = new T.Group();
  root.name = "Unicorn sanctuary";
  scene.add(root);
  // Collision is known from the start. The models arrive as the player nears.
  wallGiant();
  placeRocks();
  placed.trees = seeded(20261, placeTrees);
  let state, arrange, meadowCells, air;
  const far = new T.Group(), near = new T.Group();
  root.add(far, near);
  async function load() {
    const gltf = await new GLTFLoader(new T.LoadingManager()).loadAsync(pack);
    const models = Object.fromEntries(gltf.scene.children.map((o) => [o.name, o]));
    const bark = mossy(gltf.parser.json.materials && await gltf.parser.getDependency("material",
      gltf.parser.json.materials.findIndex((m) => m.name === "bark")), 0.95, "bark");
    bark.map.wrapS = bark.map.wrapT = bark.normalMap.wrapS = bark.normalMap.wrapT = T.RepeatWrapping;
    bark.color.set(0xb7aa98);
    bark.side = T.DoubleSide;
    const pause = breathe;
    await pause();
    const trees = growTrees(models, far);
    await pause();
    setRocks(models, far);
    await pause();
    fallGiant(bark, far);
    await pause();
    pourSpring(far);
    await pause();
    meadowCells = await growMeadow(models, near);
    await pause();
    nurse(models, near);
    await pause();
    air = lightAir(near);
    arrange = trees;
    root.userData.ready = true;
  }
  const last = { at: new T.Vector3(1e9), turn: new T.Quaternion() };
  return {
    root,
    update(p) {
      const d = hypot(p.x - hollow.x, p.z - hollow.z);
      if (!state && (d < 520 || early("sanctuary"))) state = load().catch((e) => console.warn("Sanctuary", e)).then(() => finished("sanctuary"));
      root.visible = d < 640;
      near.visible = d < (light ? 95 : 170);
      if (!arrange || !root.visible) return;
      if (near.visible) air(p.hour, p.weather);
      if (last.at.distanceToSquared(camera.position) < 1 && last.turn.angleTo(camera.quaternion) < 0.05) return;
      last.at.copy(camera.position);
      last.turn.copy(camera.quaternion);
      camera.updateMatrixWorld();
      arrange();
      if (near.visible) meadowCells();
    },
  };
}
export { beds };
