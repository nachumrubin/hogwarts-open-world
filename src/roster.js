import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mountRider, uniform, splitBroom } from "./quidditch";
import { houses } from "./skyLife";

// Names, school appearance presets, stature and shoulder width in shirt order.
const teams = [
  [
    ["Elin Vale", 14, 0.98, 0.95],
    ["Kit Fenwick", 12, 1.09, 1],
    ["Nia Brooks", 7, 1.03, 0.94],
    ["Owen Bell", 30, 1.16, 1.07],
    ["Joss Hale", 26, 1.13, 1.09],
    ["Ada Swift", 28, 1.04, 1.02],
    ["Finn Wren", 5, 0.97, 0.95],
  ],
  [
    ["Leif March", 19, 1.05, 1],
    ["Mae Penn", 10, 1, 0.92],
    ["Rhys Gale", 23, 1.09, 1.07],
    ["Ida Frost", 3, 1.12, 1.02],
    ["Otis Moss", 37, 1.14, 1.1],
    ["Blair Finch", 33, 1.07, 0.98],
    ["Orla Reed", 35, 0.96, 0.94],
  ],
];
const roles = [
  "Chaser",
  "Chaser",
  "Chaser",
  "Keeper",
  "Beater",
  "Beater",
  "Seeker",
];

// Keep the fitted face, hair and eyewear together in bind space. The rider's
// original animated Head bone supplies the gaze, including during a tumble.
function portrait(create, preset, bone) {
  const { actor, anchor } = create(preset);
  actor.scale.setScalar(1);
  actor.updateMatrixWorld(true);
  const skull = actor.getObjectByName("Skull");
  const source = actor.getObjectByName("Head");
  const { unit, eye, bridge } = anchor;
  const scale = 0.00218 / unit;
  const group = new T.Group();
  const geometry = source.geometry.clone();
  geometry.deleteAttribute("skinIndex");
  geometry.deleteAttribute("skinWeight");
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    // Tuck the base of the neck back into the leaning rider's collar.
    const h = pos.getY(i) / unit - eye;
    const tuck = T.MathUtils.smoothstep(-h, 42, 98);
    pos.setY(i, (eye + Math.max(h, -96)) * unit);
    pos.setZ(i, pos.getZ(i) - unit * 32 * tuck);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  group.add(new T.Mesh(geometry, source.material));
  for (const item of skull.children.filter((o) => o.isMesh)) group.attach(item);
  group.scale.setScalar(scale);
  group.position.set(
    0,
    0.107 - eye * unit * scale,
    0.146 - bridge * unit * scale,
  );
  bone.add(group);
  return group;
}

export function fieldTeams(pitch, template, create) {
  // Partition once. All 14 riders share buffers and the original skin weights.
  const base = clone(template);
  const mounts = splitBroom(base);
  const shirt = base.getObjectByName("Rider");
  const g = shirt.geometry;
  const p = g.attributes.position,
    index = g.index.array,
    keep = [];
  const centre = new T.Vector3(),
    point = new T.Vector3();
  for (let i = 0; i < index.length; i += 3) {
    centre.set(0, 0, 0);
    for (let j = 0; j < 3; j++)
      centre.add(point.fromBufferAttribute(p, index[i + j]));
    centre.divideScalar(3);
    const y = centre.y - 0.447,
      z = centre.z - 0.184,
      x = centre.x + 0.176;
    if (
      Math.abs(x * 0.943 + z * 0.333) < 0.155 &&
      y >
        Math.max(-0.105, Math.min(0.06, 0.019 - (z * 0.943 - x * 0.333) * 1.34))
    )
      continue;
    keep.push(index[i], index[i + 1], index[i + 2]);
  }
  g.setIndex(keep);
  return teams.map((team, i) => {
    const material = shirt.material.clone();
    material.map = uniform(material.map, houses[i].name);
    return team.map(([name, preset, scale, width], k) => {
      const root = new T.Group(),
        body = new T.Group(),
        person = clone(base),
        broom = mounts.clone();
      root.name = name;
      root.rotation.order = "YXZ";
      pitch.add(root);
      root.add(body, broom);
      body.add(person);
      person.getObjectByName("Rider").material = material;
      person.rotation.y = broom.rotation.y = 0.34;
      person.scale.setScalar(scale);
      broom.scale.copy(person.scale);
      root.scale.x = width;
      const role = roles[k];
      const rig = mountRider(person, role);
      const head = person.getObjectByName("Head");
      const face = portrait(create, preset, head);
      const eye = new T.Object3D();
      eye.position.set(0, 0.119, 0.155);
      head.add(eye);
      return {
        root,
        body,
        person,
        broom,
        face,
        eye,
        role,
        name,
        number: k + 1,
        ...rig,
      };
    });
  });
}
