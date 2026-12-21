import { releaseModel, modelBytes } from "./resources";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { categories, imports, bundled } from "./catalog";
export function encodeFiles(files) {
  return Promise.all(
    files.map(
      (file) =>
        new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve({ name: file.name, data: r.result });
          r.onerror = reject;
          r.readAsDataURL(file);
        }),
    ),
  );
}
export async function readModel(
  files,
  cat,
  id = "local-" + T.MathUtils.generateUUID(),
) {
  if (
    !categories[cat] ||
    !Object.hasOwn(categories, cat) ||
    !/^local-[\da-f-]{36}$/.test(id)
  )
    throw Error("Unknown asset reference");
  const main = files.find((f) => /\.gl(tf|b)$/i.test(f.name));
  if (
    !main ||
    files.some(
      (f) => !f.data.startsWith("data:") && f.data !== bundled[id]?.data,
    )
  )
    throw Error("Select a GLB or glTF with its textures and buffers");
  const manager = new T.LoadingManager();
  manager.setURLModifier((path) => {
    if (/^(data:|blob:)/.test(path)) return path;
    const file = files.find(
      (f) => f.name === decodeURIComponent(path.split("/").pop()),
    );
    if (!file) throw Error("Include local file " + path.split("/").pop());
    return file.data;
  });
  const raw = await modelBytes(main.data);
  const model = await new GLTFLoader(manager).parseAsync(raw, "");
  const materials = new Set(),
    morphs = new Set();
  model.scene.traverse((o) => {
    if (o.material) for (const m of [o.material].flat()) materials.add(m);
    for (const name of Object.keys(o.morphTargetDictionary || {}))
      morphs.add(name);
  });
  if (!materials.size) throw Error("No renderable geometry found");
  const maskIndex = model.asset.extras?.houseStripeTexture;
  let stripeMask;
  try {
    if (Number.isInteger(maskIndex))
      stripeMask = await model.parser.getDependency("texture", maskIndex);
  } catch (error) {
    releaseModel(model.scene);
    throw error;
  }
  const list = [...materials];
  unloadModel(id);
  imports.set(id, {
    model,
    stripeMask,
    files,
    materials: list,
    morphs,
    names: list.map((m) => m.name || "Surface"),
    colors: list.map((m) => "#" + (m.color?.getHexString() || "ffffff")),
  });
  categories[cat][id] = main.name.replace(/\.[^.]+$/, "");
  return id;
}
export function unloadModel(id) {
  const entry = imports.get(id);
  if (!entry) return;
  releaseModel(entry.model.scene);
  entry.stripeMask?.dispose();
  entry.stripeMask?.image?.close?.();
  imports.delete(id);
}
// Bake instanced colours and the production triplanar UV scale for portable GLB viewers.
export async function exportModel(item) {
  const root = item.root,
    meshes = [];
  root.traverse((o) => {
    if (o.isInstancedMesh) meshes.push(o);
  });
  if (!meshes.length)
    return new GLTFExporter().parseAsync(root, {
      binary: true,
      animations: item.clips,
    });
  const copy = new T.Group();
  copy.rotation.copy(root.rotation);
  for (const o of meshes) {
    const matrix = new T.Matrix4(),
      color = new T.Color(),
      dim = new T.Vector3();
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix);
      o.getColorAt(i, color);
      dim.setFromMatrixScale(matrix);
      const material = o.material.clone();
      material.color.multiply(color);
      const g = o.geometry.clone(),
        uv = g.attributes.uv,
        n = g.attributes.normal;
      const unit = {
        castle_brick_01: 4.7,
        castle_wall_slates: 3.2,
        roof_slates_02: 3.3,
        rock_face_03: 5.5,
      }[o.material.customProgramCacheKey()];
      if (unit && uv)
        for (let j = 0; j < uv.count; j++) {
          const x = dim.x * (1 - Math.abs(n.getX(j))),
            z = dim.z * (1 - Math.abs(n.getZ(j)));
          uv.setXY(
            j,
            (uv.getX(j) * Math.max(x, z)) / unit + matrix.elements[12] * 0.817,
            (uv.getY(j) *
              (n.getY(j) ** 2 > 0.8 ? z : dim.y * (1 - Math.abs(n.getY(j))))) /
              unit +
              matrix.elements[14] * 0.817,
          );
        }
      const m = new T.Mesh(g, material);
      m.applyMatrix4(matrix);
      copy.add(m);
    }
  }
  try {
    return await new GLTFExporter().parseAsync(copy, { binary: true });
  } finally {
    copy.traverse((node) => {
      node.geometry?.dispose();
      node.material?.dispose();
    });
  }
}
