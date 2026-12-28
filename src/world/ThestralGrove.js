import { light } from "../light";
import { breathe, early, finished } from "../quiet";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { simplified } from "../simplify";
import { plain, scene, camera, plane, flush } from "../kit";
import { height, path, rand, range, seeded, seededSlowly } from "../land";
import { peatBasin } from "./layout";
import { updateFloor } from "./BogFloor";

const trees = Object.entries(
  import.meta.glob("../assets/trees/thestral/*.glb", {
    eager: true,
    query: "?url",
    import: "default",
  }),
);

// How each model is used in the wider bog. Anything unlisted takes the defaults.
// share: how readily it is chosen. stature: height against the original trees.
// tone: base tint. The Sentinel's bark is nearly white and needs muting.
// fallen: how readily it is used as a log. Upright models are laid on their side.
// form: "log" and "stump" models never stand among the trees.
const character = {
  "elderwood-hollow": { share: 0.62, stature: 0.78, tone: 0xe6dfd2 },
  "twisted-ancient": { share: 1, stature: 0.95, tone: 0xe4dcd2 },
  "twisted-ash": { share: 1.1, stature: 0.9, tone: 0xffffff },
  "bleakwood-sentinel": { share: 0.85, stature: 1.12, tone: 0xc0b7a8 },
  "majestic-tree": { share: 0.9, stature: 1, tone: 0xffffff },
  "weathered-sentinel": { share: 1, stature: 1.05, tone: 0xc4bcb0 },
  "slender-dead-tree": { share: 1, stature: 1.05, tone: 0xffffff },
  // Broken snags from one set. They share bark, so each is used less.
  "weathered-trunk-1": { share: 0.6, stature: 0.62, tone: 0xb5aca0, fallen: 0.55 },
  "weathered-trunk-2": { share: 0.6, stature: 0.7, tone: 0xb5aca0, fallen: 0.55 },
  "weathered-trunk-3": { share: 0.6, stature: 0.55, tone: 0xb5aca0, fallen: 0.55 },
  "weathered-fallen-log": { form: "log", tone: 0xc8c0b0, fallen: 1.5 },
  "tree-stump": { form: "stump", tone: 0xa9ada0 },
};

// Offsets from the grazing patch, height in metres, yaw, trunk rank (broad to thin).
// Both arms of the trail enter from the west. Leave the southern arrival
// and the gap directly behind the pair open.
const stands = [
  // Broad, exposed roots on the high bank, with smaller trees at its feet.
  [9, -5, 14, -28, 0],
  [13, 1, 8, 85, 13],
  [11, 9, 12, 150, 6],
  [9, -14, 10, 68, 8],
  [14, -17, 7, -75, 17],
  // A gate between the two paths, set back from the herd's wings.
  [-10, -4, 12, 205, 5],
  [-13, 2, 8, 64, 12],
  [-16, -12, 16, 120, 1],
  // Drowned stands across the open water, separated by channels.
  [-24, -16, 11, 54, 15],
  [-21, -25, 15, 153, 7],
  [-7, -29, 9, 55, 10],
  [12, -30, 10, 76, 16],
  [24, -9, 17, 272, 9],
  [28, -2, 10, 38, 14],
  [17, 20, 16, -112, 2],
  [6, 19, 10, 33, 11],
  [-2, 26, 14, 119, 4],
  [-25, 11, 13, -19, 3],
];

// Deadfall composed around the herd: offset, length or height, yaw, form.
const props = [
  [5.2, -10.6, 0.75, 40, "stump"],
  [7.5, 11.5, 6, -35, "log"],
  [-7.5, 9.5, 0.9, 200, "stump"],
];

// Tufts on the damp side of the high bank tie the roots into the ground.
// Avoid the grazed centre, both path entrances and the submerged bog bed.
export function dressBank(blade, boulder) {
  if (!trees.length) return;
  seeded(451, () => {
    for (const [dx, dz] of stands) {
      if (Math.hypot(dx, dz) > 18) continue;
      for (let i = 0; i < 95; i++) {
        const x = peatBasin.x + dx + range(-4, 4);
        const z = peatBasin.z + dz + range(-4, 4);
        const y = height(x, z);
        if (
          y < peatBasin.y - 0.1 ||
          path(x, z) < 3.5 ||
          Math.hypot(x - peatBasin.x, z - peatBasin.z) < 7.4
        )
          continue;
        const h = range(0.25, 0.84);
        if (i % 9 === 0) boulder(x, y - 0.12, z, h * 1.5, h * 0.78, h);
        else
          plane(
            blade,
            i % 2 ? 0x858658 : 0x576855,
            x,
            y + 0.34 * h,
            z,
            h * 1.7,
            h,
            range(0, Math.PI),
          );
      }
    }
    flush();
  });
}

// Every original bog tree uses this material, so all of them can be hidden at
// once. Each reports its position here and gives it up to a model later.
const distant = plain.clone();
const sites = [];
export function bogLayer(x, z, h) {
  if (!trees.length) return;
  const dx = x - peatBasin.x, dz = z - peatBasin.z;
  // The composed stands fill the clearing. The northern inlet runs beyond them.
  // Keep open water there so the approaching herd reads against the mist.
  if (Math.hypot(dx, dz) >= 39 && Math.hypot(dx / 32, (dz + 34) / 49) >= 1)
    sites.push([x, z, h]);
  return distant;
}

// Detail levels: triangle target and the distance at which the next takes over.
const levels = [
  [Infinity, 26],
  [3000, 48],
  [1200, 85],
  [500, Infinity],
];

// Each tree is reshaped in the vertex shader, from the roots up. The geometry is
// one unit tall with the foot of the trunk at the origin.
//   treeBend: twist in radians, lean x and z, sinuous sway
//   treeCrown: lopsided x and z, overall spread
const shape = `
attribute vec4 treeBend;
attribute vec3 treeCrown;
void shapeTree(inout vec3 p, inout vec3 n) {
  float t = clamp(p.y, 0., 1.), rise = smoothstep(.1, 1., t);
  p.xz *= 1. + rise * (treeCrown.z + clamp(dot(p.xz, treeCrown.xy) * 2.5, -.45, .45));
  float a = treeBend.x * rise, c = cos(a), s = sin(a);
  mat2 turn = mat2(c, s, -s, c);
  p.xz = turn * p.xz;
  n.xz = turn * n.xz;
  float phase = treeBend.x * 9.;
  p.xz += treeBend.yz * t * t
    + treeBend.w * rise * vec2(sin(t * 6. + phase), cos(t * 5. + phase));
  n.y -= dot(n.xz, treeBend.yz) * 2. * t;
}
`;
function reshape(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>" + shape)
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vec3 shaped = position;
        shapeTree(shaped, objectNormal);`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 unused = vec3(0., 1., 0.);
        shapeTree(transformed, unused);`,
      );
  };
  material.customProgramCacheKey = () => "bog tree " + material.type;
  return material;
}

// Centre on a cross-section just above the roots. Asymmetric crowns can
// extend well beyond the trunk, making the full bounds a poor pivot.
function measure(root, form) {
  const { min, max } = new T.Box3().setFromObject(root, true);
  const h = max.y - min.y;
  let triangles = 0;
  const trunk = new T.Box3(),
    point = new T.Vector3();
  const meshes = [];
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const vertices = mesh.geometry.attributes.position;
    triangles += (mesh.geometry.index?.count ?? vertices.count) / 3;
    if (triangles >= 60000 || mesh.isInstancedMesh || mesh.isSkinnedMesh)
      throw Error("Expected a static tree below 60,000 triangles");
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      const level = (point.y - min.y) / h;
      if (level > 0.09 && level < 0.16) trunk.expandByPoint(point);
    }
    meshes.push(mesh);
  });
  if (form === "log") {
    // Lying models run along x. Centre them so they can roll to any side.
    const size = new T.Vector3(max.x - min.x, h, max.z - min.z);
    if (size.x < Math.max(size.y, size.z)) throw Error("Expected a log along x");
    const unit = new T.Matrix4()
      .makeScale(1 / size.x, 1 / size.x, 1 / size.x)
      .multiply(new T.Matrix4().makeTranslation(
        -(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2));
    // Snapped branches stand proud of the bark, so take a little off the bounds.
    const body = ((size.y + size.z) / (4 * size.x)) * 0.72;
    return { meshes, unit, radius: body, body };
  }
  if (trunk.isEmpty()) throw Error("Cannot locate tree trunk");
  const base = trunk.getCenter(new T.Vector3());
  const size = trunk.getSize(new T.Vector3());
  const unit = new T.Matrix4()
    .makeScale(1 / h, 1 / h, 1 / h)
    .multiply(new T.Matrix4().makeTranslation(-base.x, -min.y, -base.z));
  const radius = (size.x + size.z) / (4 * h);
  // Above the root flare the trunk is about half as wide.
  return { meshes, unit, radius, body: radius * 0.52 };
}

const flat = (attribute, size) => {
  const out = new Float32Array(attribute.count * size);
  for (let i = 0; i < attribute.count; i++)
    for (let k = 0; k < size; k++)
      out[i * size + k] = attribute.getComponent(i, k);
  return out;
};

// Index lists for each detail level. They all share the original vertices.
async function simplify(geometry) {
  const { position, normal, uv } = geometry.attributes;
  const points = flat(position, 3);
  const source = geometry.index
    ? Uint32Array.from(geometry.index.array)
    : Uint32Array.from({ length: position.count }, (_, i) => i);
  const surface = new Float32Array(position.count * 5);
  for (let i = 0; i < position.count; i++) {
    for (let k = 0; k < 3; k++) surface[i * 5 + k] = normal.getComponent(i, k);
    for (let k = 0; k < 2; k++) surface[i * 5 + 3 + k] = uv.getComponent(i, k);
  }
  const out = [];
  for (const [target] of levels) {
    await breathe();
    out.push(target * 3 >= source.length
      ? source
      : await simplified(
          source, points, 3,
          surface, 5, [0.02, 0.02, 0.02, 0.05, 0.05], null,
          target * 3, 100, ["Permissive"],
        ));
  }
  return out;
}

// Build the drawable sets for one model, plain and mirrored.
async function prepare(model) {
  model.sets = [[], []];
  for (const mesh of model.meshes) {
    const plainShape = mesh.geometry.clone();
    plainShape.deleteAttribute("tangent");
    plainShape.applyMatrix4(
      new T.Matrix4().multiplyMatrices(model.unit, mesh.matrixWorld),
    );
    const lists = await simplify(plainShape);
    await breathe();
    const material = reshape(mesh.material.clone());
    const depth = reshape(
      new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        side: T.DoubleSide,
      }),
    );
    for (const flip of [0, 1]) {
      const position = flat(plainShape.attributes.position, 3);
      const normal = flat(plainShape.attributes.normal, 3);
      if (flip)
        for (let i = 0; i < position.length; i += 3) {
          position[i] *= -1;
          normal[i] *= -1;
        }
      const shared = {
        position: new T.BufferAttribute(position, 3),
        normal: new T.BufferAttribute(normal, 3),
        uv: plainShape.attributes.uv,
      };
      model.sets[flip].push({ shared, lists, material, depth, flip });
    }
  }
}

function drawable({ shared, lists, material, depth, flip }, level, count) {
  const geometry = new T.BufferGeometry();
  for (const key in shared) geometry.setAttribute(key, shared[key]);
  const index = lists[level].slice();
  // Mirroring turns the faces inside out. Restore their winding.
  if (flip)
    for (let i = 0; i < index.length; i += 3)
      [index[i], index[i + 1]] = [index[i + 1], index[i]];
  geometry.setIndex(new T.BufferAttribute(index, 1));
  const dynamic = (size) =>
    new T.InstancedBufferAttribute(new Float32Array(count * size), size)
      .setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("treeBend", dynamic(4));
  geometry.setAttribute("treeCrown", dynamic(3));
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor = dynamic(3);
  mesh.customDepthMaterial = depth;
  // Beyond the nearer levels the mist hides them.
  mesh.castShadow = level < levels.length - 1;
  mesh.receiveShadow = true;
  // The visible trees are chosen one by one in arrange().
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

// Choose a model for every site. Prefer the one whose nearest twin is furthest
// away, then mirror and turn it against that twin.
function plant(models) {
  const planted = [];
  const nearest = (x, z, model) => {
    let best, d = Infinity;
    for (const t of planted) {
      if (t.model !== model) continue;
      const q = (t.x - x) ** 2 + (t.z - z) ** 2;
      if (q < d) [best, d] = [t, q];
    }
    return [best, Math.sqrt(d)];
  };
  function add(x, z, h, model, yaw, wild) {
    const [twin] = nearest(x, z, model);
    const width = range(0.84, 1.2);
    const lean = range(0, Math.PI * 2), heavy = range(0, Math.PI * 2);
    const tilt = range(0.02, 0.15) * wild, lop = range(0.15, 0.5) * wild;
    // Weathering: brightness, then a slight drift toward moss or rust.
    const tone = range(0.66, 1.06), drift = range(-0.07, 0.07);
    planted.push({
      model, x, z, h, width,
      y: height(x, z) - h * 0.055,
      r: h * width * model.radius,
      flip: twin ? 1 - twin.flip : 0,
      yaw: yaw ?? (twin ? twin.yaw + range(1.2, 5) : range(0, 6.28)),
      bend: [
        range(-1.15, 1.15) * wild,
        Math.cos(lean) * tilt,
        Math.sin(lean) * tilt,
        range(0, 0.035) * wild,
      ],
      crown: [Math.cos(heavy) * lop, Math.sin(heavy) * lop, range(-0.16, 0.16)],
      tint: new T.Color(model.tone).multiply(
        new T.Color().setRGB(tone + drift, tone, tone - Math.abs(drift)),
      ),
    });
  }
  seeded(7703, () => {
    for (const [dx, dz, h, degrees, rank] of stands)
      add(
        peatBasin.x + dx, peatBasin.z + dz, h,
        models[Math.floor((rank * models.length) / stands.length)],
        (degrees * Math.PI) / 180, 0.6,
      );
    for (const [x, z, original] of sites) {
      const size = original * range(0.5, 1.18);
      // These crowns are far wider than the bare poles they replace.
      if (planted.some((t) =>
        (t.x - x) ** 2 + (t.z - z) ** 2 < ((t.h + size) * 0.31) ** 2))
        continue;
      let model, best = 0;
      for (const m of models) {
        // Keep broad trunks clear of the trails.
        if (path(x, z) - size * m.stature * m.radius * 1.2 < 2.2) continue;
        const score =
          Math.min(nearest(x, z, m)[1], 60) * m.share * range(0.75, 1.25);
        if (score > best) [model, best] = [m, score];
      }
      if (model) add(x, z, size * model.stature, model, undefined, 1);
    }
  });
  return planted;
}

// Scatter fallen logs and stumps on the banks and in the shallows.
async function scatter(models, planted) {
  const logs = models.filter((m) => m.fallen);
  const stumps = models.filter((m) => m.form === "stump");
  const down = [];
  if (!logs.length || !stumps.length) return down;
  const at = new T.Vector3(), along = new T.Vector3(), side = new T.Vector3();
  const lay = new T.Quaternion(), roll = new T.Quaternion();
  const axisX = new T.Vector3(1, 0, 0), axisY = new T.Vector3(0, 1, 0);
  // Every point must be clear of trails, the herd, trunks and other deadfall.
  const clear = (x, z, r) => {
    const ground = height(x, z) - peatBasin.y;
    return ground > -0.75 && path(x, z) - r > 2.5 &&
      Math.hypot(x - peatBasin.x, z - peatBasin.z) - r > 8.3 &&
      !planted.some((t) => Math.hypot(t.x - x, t.z - z) < t.r * 0.8 + r + 0.3) &&
      !down.some((d) => d.trunks.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r + 1.1));
  };
  const pick = (list, x, z) => {
    let model, best = 0, twin;
    for (const m of list) {
      let d = 80, near;
      for (const t of down) {
        const q = t.model === m ? Math.hypot(t.x - x, t.z - z) : 80;
        if (q < d) [d, near] = [q, t];
      }
      const score = d * (m.fallen ?? 1) * range(0.75, 1.25);
      if (score > best) [model, best, twin] = [m, score, near];
    }
    return [model, twin];
  };
  function finish(model, twin, x, y, z, span, matrix, trunks) {
    const tone = range(0.6, 1.02), drift = range(-0.08, 0.08);
    down.push({
      model, x, z, y: y - span / 2, h: span, matrix, trunks, small: true,
      flip: twin ? 1 - twin.flip : rand() < 0.5 ? 0 : 1,
      bend: [range(-0.35, 0.35), range(-0.05, 0.05), range(-0.05, 0.05), range(0, 0.02)],
      crown: [range(-0.25, 0.25), range(-0.25, 0.25), range(-0.1, 0.1)],
      // A cooler, greener drift than the standing trees.
      tint: new T.Color(model.tone).multiply(
        new T.Color().setRGB(tone + drift * 0.6, tone + Math.abs(drift) * 0.4, tone - drift),
      ),
    });
  }
  function log(x, z, length, yaw) {
    const [model, twin] = pick(logs, x, z);
    const thick = range(0.8, 1.25), r = length * model.body * thick;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const points = Math.max(3, Math.ceil(length / (r * 1.5)));
    const floor = [];
    for (let i = 0; i < points; i++) {
      const t = ((i + 0.5) / points - 0.5) * length;
      if (!clear(x + c * t, z + s * t, r)) return;
      floor.push([t, height(x + c * t, z + s * t)]);
    }
    const first = floor[0], final = floor[points - 1];
    const slope = (final[1] - first[1]) / (final[0] - first[0]);
    const middle = (first[1] + final[1]) / 2;
    // It should rest on the ground, not bridge a hollow or cut through a rise.
    if (Math.abs(slope) > 0.35 ||
      floor.some(([t, y]) => Math.abs(y - middle - slope * t) > r * 0.6)) return;
    const y = middle + r * range(0.3, 0.75);
    along.set(c, slope, s).normalize();
    at.set(x, y, z);
    const upright = model.form !== "log";
    lay.setFromUnitVectors(upright ? axisY : axisX, along);
    lay.multiply(roll.setFromAxisAngle(upright ? axisY : axisX, range(0, 6.28)));
    if (upright) at.addScaledVector(along, -length / 2);
    side.set(length * thick, length * thick, length * thick);
    if (upright) side.y = length;
    else side.x = length;
    const trunks = floor.map(([t]) => ({
      x: x + c * t, z: z + s * t, y: y + slope * t - r, h: r * 2, r,
    }));
    finish(model, twin, x, y, z, length, new T.Matrix4().compose(at, lay, side), trunks);
  }
  function stump(x, z, h, yaw) {
    const [model, twin] = pick(stumps, x, z);
    const width = range(0.75, 1.15), r = h * width * model.body * 1.25;
    if (!clear(x, z, r * 1.3)) return;
    const y = height(x, z) - h * range(0.08, 0.2);
    lay.setFromAxisAngle(axisY, yaw);
    roll.setFromAxisAngle(axisX, range(-0.1, 0.1));
    side.set(h * width, h, h * width);
    finish(model, twin, x, y + h / 2, z, h * 1.6,
      new T.Matrix4().compose(at.set(x, y, z), lay.multiply(roll), side),
      [{ x, y, z, h, r }]);
  }
  await seededSlowly(5519, breathe, function* () {
    for (const [dx, dz, size, degrees, form] of props)
      // Shift and turn each prop a little further until it sits on the ground.
      for (let i = 0, count = down.length; i < 60 && down.length === count; i++) {
        yield;
        (form === "log" ? log : stump)(
          peatBasin.x + dx + range(-0.06, 0.06) * i,
          peatBasin.z + dz + range(-0.06, 0.06) * i,
          size * (1 - i * 0.005), (degrees * Math.PI) / 180 + range(-0.03, 0.03) * i);
      }
    for (let i = 0; i < 1300; i++) {
      if (i % 4 === 0) yield;
      const x = peatBasin.x + range(-240, 240), z = peatBasin.z + range(-215, 215);
      if (i % 7) log(x, z, range(2.6, 8.5), range(0, 6.28));
      else stump(x, z, range(0.5, 1.5), range(0, 6.28));
    }
  });
  return down;
}

async function loadGrove(register) {
  const loader = new GLTFLoader(new T.LoadingManager());
  const [models] = await Promise.all([
    Promise.all(
      trees.map(async ([file, url]) => {
        const traits = character[file.match(/([^/]+)\.glb$/)[1]];
        return {
          share: 1, stature: 1, tone: 0xffffff, ...traits,
          ...measure((await loader.loadAsync(url)).scene, traits?.form),
        };
      }),
    ),
  ]);
  // Reserve the broadest trunks for the bank and the thinnest for snags.
  models.sort((a, b) => b.radius - a.radius);
  for (const model of models) {
    await prepare(model);
    await breathe();
  }
  const planted = plant(models.filter((m) => !m.form));
  await breathe();
  const down = await scatter(models, planted);
  await breathe();
  const everything = [...planted, ...down];
  const group = new T.Group();
  group.name = "Thestral grove";
  group.visible = false;
  const up = new T.Vector3(0, 1, 0);
  for (const model of models)
    for (const flip of [0, 1]) {
      const own = everything.filter((t) => t.model === model && t.flip === flip);
      if (!own.length) continue;
      const meshes = levels.map((_, level) =>
        model.sets[flip].map((part) => drawable(part, level, own.length)),
      );
      group.add(...meshes.flat());
      for (const tree of own) tree.meshes = meshes;
      await breathe();
    }
  for (const tree of planted) {
    const { x, y, z, h, r, width } = tree;
    tree.matrix = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromAxisAngle(up, tree.yaw),
      new T.Vector3(h * width, h, h * width),
    );
    register({ x, y, z, h, r, type: "deadwood", layer: group });
  }
  const trunks = down.flatMap((d) => d.trunks);
  for (const trunk of trunks) register({ ...trunk, type: "deadfall", layer: group });
  group.userData.trees = everything;
  // Footprints, for the ground cover and the player.
  group.userData.trunks = [...planted, ...trunks];
  scene.add(group);
  return group;
}

const frustum = new T.Frustum(), bounds = new T.Sphere();
const view = new T.Matrix4(), last = { at: new T.Vector3(1e9), turn: new T.Quaternion() };
// Sort the trees into detail levels around the camera. Skip those out of view
// or lost in the fog, but keep near ones whose shadows can fall into view.
function arrange(group) {
  const density = scene.fog.density;
  if (
    last.at.distanceToSquared(camera.position) < (light ? 16 : 1.5) &&
    last.turn.angleTo(camera.quaternion) < (light ? 0.09 : 0.05) &&
    last.fov === camera.fov && last.aspect === camera.aspect &&
    Math.abs(density / last.density - 1) < 0.03
  )
    return;
  last.at.copy(camera.position);
  last.turn.copy(camera.quaternion);
  Object.assign(last, { density, fov: camera.fov, aspect: camera.aspect });
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  // Fog leaves about half a percent of the colour at this range.
  const reach = 2.3 / density;
  for (const mesh of group.children) mesh.count = 0;
  for (const tree of group.userData.trees) {
    bounds.center.set(tree.x, tree.y + tree.h / 2, tree.z);
    const d = bounds.center.distanceTo(camera.position);
    if (d - tree.h > reach) continue;
    // The margin covers small turns made before the next update.
    bounds.radius = tree.h * 0.85 + d * (light ? 0.14 : 0.08);
    if (d > 45 && !frustum.intersectsSphere(bounds)) continue;
    // Low deadfall loses its detail sooner and is dropped in the distance.
    if (tree.small && d > 170) continue;
    const seen = tree.small ? d * 1.5 : d;
    const level = levels.findIndex(([, far]) => seen < far);
    for (const mesh of tree.meshes[level]) {
      const i = mesh.count++;
      mesh.setMatrixAt(i, tree.matrix);
      mesh.setColorAt(i, tree.tint);
      mesh.geometry.attributes.treeBend.set(tree.bend, i * 4);
      mesh.geometry.attributes.treeCrown.set(tree.crown, i * 3);
    }
  }
  for (const mesh of group.children) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) continue;
    const { treeBend, treeCrown } = mesh.geometry.attributes;
    for (const a of [mesh.instanceMatrix, mesh.instanceColor, treeBend, treeCrown]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, mesh.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

let grove, requested;
export function updateGrove(distance, register) {
  if (!trees.length) return;
  if ((distance < 620 || early("grove")) && !requested) {
    requested = loadGrove(register)
      .then((group) => { grove = group; })
      .catch((error) => console.warn("Keeping the original bog trees", error)).then(() => finished("grove"));
  }
  if (!grove) return;
  // Never let a trunk appear around the player.
  const { x, z } = camera.position;
  if (
    !grove.visible &&
    grove.userData.trunks.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.5)
  )
    return;
  grove.visible = distance < (light ? 420 : 700);
  distant.visible = !grove.visible;
  if (grove.visible) arrange(grove);
  updateFloor(grove.visible, grove.userData.trunks);
}
