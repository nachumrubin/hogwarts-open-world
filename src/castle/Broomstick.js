// A plain school broom, a little the worse for wear, lying along z.
import * as T from "three";
import { fetchModel } from "./Served";
let wood;
export function broom() {
  const g = new T.Group();
  const fetch = () => fetchModel("broom").then(({ scene }) => {
    const mesh = scene.getObjectByName("L1");
    wood ??= new T.MeshLambertMaterial({ map: mesh.material.map });
    const o = new T.Mesh(mesh.geometry, wood);
    o.position.y = -0.1; o.castShadow = o.receiveShadow = true;
    g.add(o);
  }).catch((e) => { console.warn("No broom yet", e); setTimeout(fetch, 8000); });
  fetch();
  return g;
}
