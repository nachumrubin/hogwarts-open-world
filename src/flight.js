import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { scene, camera, clock, hit } from "./kit";
import { sin, clamp, height } from "./land";
import { loadSchool } from "./students";
import { loadRider } from "./skyLife";
import { mountRider, splitBroom } from "./quidditch";

// Bake the steering glove in handle space once, so first person can
// bank the whole assembly without drawing a second skinned character.
function steeringGlove(rider, wood) {
  const glove = rider.getObjectByName("Gauntlets");
  const source = glove.geometry;
  rider.updateMatrixWorld(true);
  const toHandle = wood.matrixWorld
    .clone()
    .invert()
    .multiply(glove.matrixWorld);
  const g = new T.BufferGeometry();
  const position = source.attributes.position.clone(),
    point = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    glove.getVertexPosition(i, point).applyMatrix4(toHandle);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  g.setAttribute("position", position);
  g.setAttribute("uv", source.attributes.uv);
  const right = glove.skeleton.bones.map((b) => {
    for (; b; b = b.parent) if (b.name === "RightArm") return true;
    return false;
  });
  const keep = [];
  for (let i = 0; i < source.index.count; i += 3) {
    const id = source.index.getX(i);
    if (right[source.attributes.skinIndex.getX(id)])
      keep.push(id, source.index.getX(i + 1), source.index.getX(i + 2));
  }
  g.setIndex(keep);
  g.computeVertexNormals();
  return new T.Mesh(g, glove.material);
}
async function loadFlight() {
  const loader = new GLTFLoader(new T.LoadingManager());
  const [template, model] = await Promise.all([
    loadRider(),
    loader.loadAsync(
      globalThis.highlandSport?.["nimbus.glb"] || import.meta.env.BASE_URL + "quidditch/nimbus.glb",
    ),
  ]);
  const rider = clone(template);
  splitBroom(rider);
  const rig = mountRider(rider, "Seeker");
  // Map the source's diagonal shaft to +Z, with the footrests below it.
  const wood = model.scene.getObjectByProperty("isMesh", true);
  wood.geometry
    .translate(0.501207, 0.431487, -0.000456)
    .applyMatrix4(
      new T.Matrix4().set(
        0.003171,
        -0.004,
        -0.999987,
        0,
        -0.511405,
        0.859325,
        -0.005059,
        0,
        0.859334,
        0.511414,
        0.000679,
        0,
        0,
        0,
        0,
        1,
      ),
    )
    .translate(0, -0.126, -1.19);
  wood.name = "Nimbus";
  wood.rotation.set(-0.107, -Math.atan(0.58), 0, "YXZ");
  wood.position.set(-0.381, -0.012, 0.515);
  rider.add(wood);
  const root = new T.Group();
  root.name = "Player on Nimbus";
  root.add(rider);
  rider.rotation.y = 0.34;
  const grip = wood.clone();
  rig.pose(0);
  grip.add(steeringGlove(rider, wood));
  grip.rotation.set(-0.048, Math.PI + 0.4, 0, "YXZ");
  grip.position.set(0.185, -0.289, -0.79);
  grip.visible = root.visible = false;
  camera.add(grip);
  scene.add(root);
  return { root, rig, grip };
}

export function broom() {
  scene.add(camera);
  let flight, walker;
  // Switching modes while the other model downloads must not block the camera.
  const loading = new Set(),
    retry = { flight: 0, walk: 0 };
  const eye = new T.Vector3(),
    boom = new T.Vector3(),
    probe = new T.Vector3();
  // Shorten the camera arm at walls, roofs and cliff faces.
  function follow(p) {
    eye.set(p.x, p.y - (p.fly ? 0.18 : 0.4), p.z);
    boom
      .set(0.43, 0.65, p.fly ? 4.05 : 3.65)
      .applyQuaternion(camera.quaternion);
    let t = 0;
    for (let i = 1; i <= 24; i++) {
      probe.copy(eye).addScaledVector(boom, i / 24);
      const { x, y, z } = probe;
      if (hit(x, y, z, 0.23) || y < height(x, z) + 0.26) break;
      t = i / 24;
    }
    if (t * boom.length() < (p.fly ? 1.55 : 0.72)) return false;
    camera.position.copy(eye).addScaledVector(boom, t);
    camera.rotateX(-0.164);
    return true;
  }
  return (p, side, speed, dt) => {
    const active = !p.watch && !p.ride && !p.swimming;
    const t = clock.value,
      mode = p.fly ? "flight" : "walk";
    if (
      active &&
      !loading.has(mode) &&
      t >= retry[mode] &&
      ((p.fly && !flight) || (!p.fly && p.thirdPerson && !walker))
    ) {
      loading.add(mode);
      const load = p.fly
        ? loadFlight().then((result) => (flight = result))
        : loadSchool().then((create) => {
            walker = create(1, { height: 1.8, house: "Gryffindor" });
            walker.actor.name = "Player on foot";
            walker.actor.visible = false;
            scene.add(walker.actor);
          });
      load
        .catch((e) => {
          console.warn("Player model unavailable", e);
          retry[mode] = clock.value + 6;
        })
        .finally(() => loading.delete(mode));
    }
    const third =
      active && p.thirdPerson && (p.fly ? flight : walker) && follow(p);
    if (flight) {
      const { root, grip, rig } = flight;
      grip.visible = active && p.fly && !third;
      grip.position.y = -0.289 + 0.009 * sin(t * 3);
      grip.rotation.z = 0.94 + clamp(side * 0.008, -0.16, 0.16);
      root.visible = !!third && p.fly;
      if (root.visible) {
        root.position.set(p.x, p.y - 0.54 + 0.06 * sin(t * 2), p.z);
        root.rotation.set(
          -0.53 * p.pitch,
          Math.PI - p.yaw,
          clamp(-0.016 * side, -0.54, 0.54),
          "YXZ",
        );
        rig.pose(t, {}, clamp(side * 0.04, -0.6, 0.6));
      }
    }
    if (walker) {
      walker.actor.visible = !!third && !p.fly;
      if (walker.actor.visible) {
        const pace = Math.hypot(speed, side);
        walker.actor.position.set(p.x, p.y - 1.72, p.z);
        walker.actor.rotation.y =
          Math.PI - p.yaw - (pace > 0.12 ? Math.atan2(side, speed) : 0);
        walker.pose(
          dt,
          pace > 0.12,
          false,
          t,
          Math.min(pace, 2.35),
          pace > 0.12 ? "Walk" : "Idle",
        );
      }
    }
  };
}
