// The owner's models that stand about the castle in numbers: suits of armour and plates of
// food. A mason notes where each one goes; they are drawn together, plainer the farther off they are.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clock } from "../kit";

const files = new Map();
export function fetchModel(kind) {
  if (!files.has(kind)) {
    const url = globalThis.highlandSport?.["castle." + kind] || import.meta.env.BASE_URL + "castle/" + kind + ".glb";
    files.set(kind, new GLTFLoader(new T.LoadingManager()).loadAsync(url).catch((e) => { files.delete(kind); throw e; }));
  }
  return files.get(kind);
}
// How far each level of detail is good for, in metres.
const REACH = { knight: [7, 18], platter: [3.4, 10], breakfast: [3.4, 10], pancakes: [3.4, 10] };
const cooked = new Map();
async function parts(kind) {
  const { scene } = await fetchModel(kind);
  if (!cooked.has(kind)) {
    const levels = []; let map;
    scene.traverse((o) => { if (o.isMesh) { levels[+o.name.slice(1)] = o.geometry; map = o.material.map; } });
    map.anisotropy = 6;
    const gloss = kind === "knight" ? { side: T.DoubleSide, specular: 0x5c6066, shininess: 30 } : { specular: 0x1c1a18, shininess: 40 };
    cooked.set(kind, { levels, near: new T.MeshPhongMaterial({ map, ...gloss }), far: new T.MeshPhongMaterial({ vertexColors: true, ...gloss, specular: 0x111111 }) });
  }
  return cooked.get(kind);
}
// `spots`: a matrix for each one.
export function serve(room, kind, spots) {
  let state = 0, retry = 0, meshes, next = 0;
  const at = spots.map((m) => new T.Vector3().setFromMatrixPosition(m));
  room.updates.push((dt, p) => {
    const t = clock.value;
    if (!meshes) {
      if (state || t < retry) return;
      state = 1;
      parts(kind).then(({ levels, near, far }) => {
        meshes = levels.map((g, l) => { const o = new T.InstancedMesh(g, l < 2 ? near : far, spots.length); o.name = kind; o.count = 0; o.frustumCulled = false; o.layers.enable(1); room.group.add(o); return o; });
      }).catch((e) => { state = 0; retry = t + 8; console.warn("Not served", kind, e); });
      return;
    }
    // Sorted again a few times a second.
    if (t < next && next - t < 1) return;
    next = t + 0.2;
    const full = [0, 0, 0], [near, far] = REACH[kind];
    spots.forEach((m, i) => { const d = Math.hypot(at[i].x - p.x, at[i].y - p.y, at[i].z - p.z), l = d < near ? 0 : d < far ? 1 : 2; meshes[l].setMatrixAt(full[l]++, m); });
    meshes.forEach((o, l) => { o.count = full[l]; o.instanceMatrix.needsUpdate = true; });
  });
}
