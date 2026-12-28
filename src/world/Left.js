// Things of the owner's that stand out of doors: luggage and an owl on the station platform,
// and a sweets cart in the village street.
import * as T from "three";
import { scene, block } from "../kit";
import { height } from "../land";
import { fetchModel } from "../castle/Served";
import { creature } from "../creatures";
import { stationPlatform } from "./layout";

const { hypot } = Math, TOP = stationPlatform.top;
// kind, x, height (nothing means the ground), z, turn, scale, and the space it takes up: across, through, up.
const PLACES = [
  ["suitcases", -776, TOP, -90, 1.45, 1, [0.6, 0.95, 0.95]], ["suitcases", -776.1, TOP, -62.3, 1.75, 0.92, [0.6, 0.9, 0.9]], ["suitcases", -775.7, TOP, -104.4, 1.2, 1.06, [0.65, 1, 1]],
  ["trunk", -775.9, TOP, -91.5, 1.5, 1, [0.65, 1.2, 0.6]], ["owlcage", -775.9, TOP + 0.5, -91.5, 1.2, 1], ["owlcage", -775.8, TOP, -61.2, 0.6, 1],
];
export function leftAbout(cart) {
  const root = new T.Group(); root.name = "Luggage and cart"; scene.add(root);
  if (cart) PLACES.push(["trolley", cart.x, undefined, cart.z, cart.yaw, 1.12, [1.55, 0.9, 1.9]]);
  const made = PLACES.map(([kind, x, y = height(x, cart.z), z, yaw, s, room]) => { if (room) block(x, z, room[0] === 1.55 ? room[0] : room[1], room[0] === 1.55 ? room[1] : room[0], y - 0.2, room[2] + 0.2, yaw); return { kind, x, y, z, yaw, s, state: 0 }; });
  // One of the cages has somebody in it.
  const owl = creature(root, "owl", 0.62, 2.3); owl.range = 45; owl.root.position.set(-775.9, TOP + 0.6, -91.5); owl.root.rotation.y = 1.4;
  return {
    root,
    update(p) {
      for (const a of made) {
        const d = hypot(p.x - a.x, p.z - a.z);
        if (!a.state && d < 130) {
          a.state = 1;
          fetchModel(a.kind).then(({ scene: model }) => {
            const o = (a.object = new T.LOD()), far = [0, 9, 26];
            model.traverse((m) => { if (!m.isMesh) return; const l = +m.name.slice(1), copy = new T.Mesh(m.geometry, new T.MeshStandardMaterial({ map: m.geometry.attributes.color ? null : m.material.map, vertexColors: !!m.geometry.attributes.color, roughness: 0.8, side: a.kind === "owlcage" ? T.DoubleSide : T.FrontSide })); copy.castShadow = copy.receiveShadow = true; o.addLevel(copy, far[l]); });
            o.position.set(a.x, a.y, a.z); o.rotation.y = a.yaw; o.scale.setScalar(a.s); root.add(o);
          }).catch((e) => { a.state = 0; console.warn("Left out", a.kind, e); });
        }
        if (a.object) a.object.visible = d < 150;
      }
    },
  };
}
