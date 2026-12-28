import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { sin, cos, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
// Ear muffs: a padded band, and a ball of fluff over each ear.
let fluff;
const wool = new Map();
export function muffs(colour) {
  if (!fluff) {
    const band = new T.TorusGeometry(0.108, 0.011, 7, 18, PI), all = [band], tuft = new T.ConeGeometry(0.0095, 0.017, 5, 1, true).translate(0, 0.004, 0), up = V(0, 1, 0), m = new T.Matrix4(), q = new T.Quaternion(), d = V();
    const shade = (g, k) => { const n = g.attributes.position.count; g.setAttribute("color", new T.Float32BufferAttribute(Array(n * 3).fill(k), 3)); g.deleteAttribute("uv"); return g; };
    shade(band, 0.32);
    for (const s of [-1, 1]) {
      all.push(shade(new T.SphereGeometry(1, 10, 8).scale(0.03, 0.042, 0.042).translate(s * 0.108, -0.004, 0), 0.8));
      for (let i = 0; i < 150; i++) { const y = 1 - (2 * i + 1) / 150, a = i * 2.39996, r = Math.sqrt(1 - y * y); d.set(r * cos(a), y, r * sin(a)); q.setFromUnitVectors(up, d); m.compose(V(s * 0.108 + d.x * 0.03, -0.004 + d.y * 0.042, d.z * 0.042), q, V(1, 1, 1)); const f = shade(tuft.clone().applyMatrix4(m), 0.86 + 0.16 * ((i * 7) % 5) / 5), N = f.attributes.normal; for (let k = 0; k < N.count; k++) N.setXYZ(k, d.x, d.y, d.z); all.push(f); }
    }
    fluff = mergeGeometries(all);
  }
  if (!wool.has(colour)) wool.set(colour, new T.MeshLambertMaterial({ color: colour, vertexColors: true }));
  const o = new T.Mesh(fluff, wool.get(colour)); o.name = "Ear muffs"; o.castShadow = false;
  return o;
}
