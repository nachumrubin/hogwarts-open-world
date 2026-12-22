import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { plain, scene, plane, flush } from "../kit";
import { height, path, range, seeded } from "../land";
import { peatBasin } from "./layout";

const trees = Object.values(
  import.meta.glob("../assets/trees/thestral/*.glb", {
    eager: true,
    query: "?url",
    import: "default",
  }),
);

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

const distant = plain.clone();
export function bogLayer(x, z) {
  if (!trees.length) return;
  const dx = x - peatBasin.x, dz = z - peatBasin.z;
  // The northern inlet runs beyond the two drowned stands. Keep open water
  // between them so the approaching herd reads against the mist.
  if (Math.hypot(dx, dz) < 39 || Math.hypot(dx / 32, (dz + 34) / 49) < 1)
    return distant;
}

// Centre on a cross-section just above the roots. Asymmetric crowns can
// extend well beyond the trunk, making the full bounds a poor pivot.
function measure(root) {
  const { min, max } = new T.Box3().setFromObject(root, true);
  const h = max.y - min.y;
  let triangles = 0;
  const trunk = new T.Box3(),
    point = new T.Vector3();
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
  });
  if (trunk.isEmpty()) throw Error("Cannot locate tree trunk");
  const base = trunk.getCenter(new T.Vector3());
  base.y = min.y;
  const size = trunk.getSize(new T.Vector3());
  return { root, base, h, radius: (size.x + size.z) / (4 * h) };
}

async function loadStand(register) {
  const loader = new GLTFLoader(new T.LoadingManager());
  const models = await Promise.all(
    trees.map(async (url) => measure((await loader.loadAsync(url)).scene)),
  );
  // Reserve the broadest trunks for the bank and the thinnest for snags.
  models.sort((a, b) => b.radius - a.radius);
  const group = new T.Group();
  group.name = "Thestral grove";
  const trunks = [];
  for (const [dx, dz, h, degrees, rank] of stands) {
    const model = models[Math.floor((rank * models.length) / stands.length)];
    const x = peatBasin.x + dx,
      z = peatBasin.z + dz;
    const y = height(x, z) - h * 0.055;
    const tree = new T.Group();
    tree.position.set(x, y, z);
    tree.rotation.y = (degrees * Math.PI) / 180;
    tree.scale.setScalar(h / model.h);
    const root = model.root.clone();
    root.position.sub(model.base);
    root.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    tree.add(root);
    group.add(tree);
    trunks.push({
      x,
      y,
      z,
      h,
      r: h * model.radius,
      type: "deadwood",
      layer: group,
    });
  }
  trunks.forEach(register);
  scene.add(group);
  return group;
}

let grove, requested;
export function updateGrove(distance, register) {
  if (!trees.length) return;
  if (distance < 260 && !requested) {
    requested = loadStand(register)
      .then((group) => {
        grove = group;
        grove.visible = false;
      })
      .catch((error) => console.warn("Keeping the distant bog trees", error));
  }
  if (grove) {
    grove.visible = distance < 185;
    distant.visible = !grove.visible;
  }
}
