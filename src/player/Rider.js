// Puts one of the modelled players on a broom. The rig in quidditch.js still
// decides where the hands go, how the body winds up and where the eyes look.
// This body follows it: the seat rests on the shaft, the arms reach for the
// rig's wrists, the boots tuck in behind and the robe streams out at the back.
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { frame, STRIPS } from "./Student";
import { splitBroom } from "../quidditch";
import { loadPerson } from "../people";

const { sin, sqrt, min, max } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
const FORWARD = V(0, 0, 1), SIDE = V(1, 0, 0);
// The robe's colour and braid in each house. Red and gold is how it came.
export const KIT = { Gryffindor: {}, Slytherin: { coat: 0x0b4a30, trim: 0xb9c2c4 }, Ravenclaw: { coat: 0x17356f, trim: 0xb08a5a }, Hufflepuff: { coat: 0xc08a17, trim: 0x2a2422 } };

// The old rider's bones and props without the old rider, and the broom apart.
export function mounts(template) {
  const rig = clone(template), broom = splitBroom(rig);
  for (const name of ["Rider", "Gauntlets"]) rig.getObjectByName(name).removeFromParent();
  return { rig, broom };
}

// The way each part of the robe streams, from the belt to the hem, on the left.
const STREAM = {
  Back: [[0, -0.35, -1], [0, -0.2, -1], [0, -0.28, -1]],
  BackL: [[0.12, -0.4, -1], [0.05, -0.24, -1], [0.02, -0.32, -1]],
  SideL: [[0.4, -0.75, -0.75], [0.1, -0.42, -1], [0, -0.38, -1]],
  FrontL: [[0.85, -0.5, -0.45], [0.2, -0.6, -0.9], [0, -0.45, -1]],
};

export const loadPlayers = () => Promise.all([loadPerson("player1"), loadPerson("player2")]);

export function rider(person, rig, number) {
  const { actor, bones } = person, old = Object.fromEntries(["Chest", "Neck", "Head", "Glove", "Grip"].map((n) => [n, rig.getObjectByName(n)]));
  actor.updateMatrixWorld(true);
  const place = {}, still = actor.matrixWorld.clone().invert(), size = actor.scale.x;
  for (const [n, b] of Object.entries(bones)) place[n] = b.getWorldPosition(V()).applyMatrix4(still);
  const home = place.Hips;
  rig.add(actor);
  const face = new T.Object3D(), eye = new T.Object3D();
  // The view from the saddle hides this, and with it the head.
  eye.position.set(0, 0.119, 0.155);
  old.Head.add(eye);
  const world = {}, where = {}, q1 = Q(), q2 = Q(), q3 = Q(), m = new T.Matrix4(), spin = new T.Euler();
  const set = (n, q) => { (world[n] ??= Q()).copy(q); const up = world[bones[n].parent.name]; bones[n].quaternion.copy(up ? q1.copy(up).invert().multiply(q) : q); };
  const locate = (n) => { const up = bones[n].parent.name; return (where[n] ??= V()).copy(place[n]).sub(place[up]).multiplyScalar(size).applyQuaternion(world[up]).add(where[up]); };
  const turn = (x, y = 0, z = 0) => q2.setFromEuler(spin.set(x, y, z, "YXZ"));
  function limb([a, b, c], goal, pole, was, now, end) {
    const l1 = place[a].distanceTo(place[b]) * size, l2 = place[b].distanceTo(place[c]) * size;
    const d = V().copy(goal).sub(locate(a)), D = min(d.length(), (l1 + l2) * 0.998);
    d.normalize();
    const bend = V().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), along = (l1 * l1 + D * D - l2 * l2) / (2 * D);
    const u = V().copy(d).multiplyScalar(along).addScaledVector(bend, sqrt(max(0, l1 * l1 - along * along))), w = d.multiplyScalar(D).sub(u);
    const lay = (n, next, dir) => frame(Q(), dir, now).multiply(frame(q3, V().copy(place[next]).sub(place[n]), was).invert());
    set(a, lay(a, b, u)); locate(b); set(b, lay(b, c, w)); locate(c); set(c, end);
  }
  const hold = Object.fromEntries([["L", "Glove"], ["R", "Grip"]].map(([n, from]) => [n, { from: old[from], palm: frame(Q(), V().copy(place["Fingers" + n]).sub(place["Hand" + n]), FORWARD).invert() }]));
  const at = V(), dir = V(), rest = V(), lean = Q(), hips = V(), way = Q();
  const inside = (o) => m.copy(rig.matrixWorld).invert().multiply(o.matrixWorld);
  return {
    face, eye, person,
    // Once a frame, after the rig has been posed for good.
    follow(dt, t) {
      rig.updateWorldMatrix(true, true);
      const chest = Q().setFromRotationMatrix(inside(old.Chest)), look = Q().setFromRotationMatrix(inside(old.Head));
      // He sits on the shaft and half turned the way it points.
      hips.set(0.02, -0.075, -0.2);
      actor.position.copy(hips).addScaledVector(home, -size);
      (where.Hips ??= V()).copy(hips);
      set("Hips", turn(0.34, -0.3, 0));
      const from = Q().copy(world.Hips);
      lean.copy(chest).multiply(turn(0.86, -0.2, 0.1));
      for (const [n, k] of [["Spine1", 0.35], ["Spine2", 0.7], ["Chest", 1]]) { locate(n); set(n, way.slerpQuaternions(from, lean, k)); }
      locate("Neck"); set("Neck", way.slerpQuaternions(lean, look, 0.5)); locate("Head"); set("Head", look);
      bones.Head.scale.setScalar(face.visible ? 1 : 0.001);
      for (const [n, s] of [["L", 1], ["R", -1]]) {
        const { from: wrist, palm } = hold[n];
        inside(wrist);
        at.setFromMatrixPosition(m);
        const q = Q().setFromRotationMatrix(m), knuckles = V(0, 0, 1).applyQuaternion(q), thumb = V(0, 1, 0).applyQuaternion(q);
        // The shoulder goes a little way with the hand.
        locate("Clavicle" + n);
        dir.copy(at).sub(where["Clavicle" + n]).normalize();
        set("Clavicle" + n, way.copy(lean).premultiply(q3.setFromAxisAngle(rest.crossVectors(V(s, 0, 0).applyQuaternion(lean), dir).normalize(), 0.16)));
        // The thumb side of the arm turns with the hand.
        limb(["Arm" + n, "Forearm" + n, "Hand" + n], at, V(s * 0.79, -0.98, -0.53), FORWARD, thumb, frame(Q(), knuckles, thumb).multiply(palm));
        // The rig's fingers say how far to close the hand.
        const curl = Math.abs(wrist.children.find((o) => o.name.endsWith("Finger1")).rotation.y);
        bones["Fingers" + n].quaternion.setFromAxisAngle(FORWARD, -s * curl * 1.05);
        bones["Tips" + n].quaternion.setFromAxisAngle(FORWARD, -s * curl * 1.3);
        const foot = V(s * 0.19, -0.5, -0.27).applyAxisAngle(V(0, 1, 0), -0.25).add(hips);
        foot.y += 0.012 * sin(t * 2.3 + number + s);
        limb(["Thigh" + n, "Shin" + n, "Foot" + n], foot, V(s * 0.35 - 0.2, -0.1, 1), SIDE, V(1, 0, 0.25 - s * 0.25), turn(0.75, -0.25 + s * 0.16, 0).clone());
      }
      for (const name of STRIPS) {
        const s = name.endsWith("R") ? -1 : 1, lines = STREAM[name.replace(/R$/, "L")];
        let above = world.Hips;
        for (let k = 0; k < 3; k++) {
          const j = bones[name + (k + 1)], [x, y, z] = lines[k], phase = t * 7.5 - k * 1.1 + number * 1.7;
          dir.set(s * x + 0.05 * (k + 1) * sin(phase * 0.6), y + 0.07 * (k + 1) * sin(phase + s * 0.5), z).applyAxisAngle(V(0, 1, 0), -0.12).normalize();
          rest.copy(place[name + min(3, k + 2)]).sub(place[name + min(2, k + 1)]).applyQuaternion(world.Hips).normalize();
          const q = (j.userData.turn ??= Q()).setFromUnitVectors(rest, dir).multiply(world.Hips);
          j.quaternion.copy(q3.copy(above).invert()).multiply(q);
          above = q;
        }
      }
      person.show(dt, t, false);
    },
  };
}
