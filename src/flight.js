import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { scene, camera, clock, hit } from "./kit";
import { sin, clamp, height, onStationPlatform } from "./land";
import { waterLevelAt } from "./world/layout";
import { floorAt } from "./player/PlayerController";
import { broomSpray } from "./player/BroomSpray";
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
function removeFootrests(geometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const keep = [];
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    // In shaft space the stirrups hang below the collar, ahead of the bristles.
    const z = triangle.reduce((sum, v) => sum + position.getZ(v), 0) / 3;
    const y = triangle.reduce((sum, v) => sum + position.getY(v), 0) / 3;
    if (z > -0.99 && z < -0.74 && y < -0.212) continue;
    keep.push(...triangle);
  }
  geometry.setIndex(keep);

  // Sample the underside at intervals along the shaft, including both sides
  // of the bristles so a banked broom can still find the water.
  const probes = new Map();
  for (const i of new Set(keep)) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const cell = Math.floor(z * 12) * 4 + Math.floor((x + 0.18) * 10);
    const lower = probes.get(cell);
    if (!lower || y < lower.y) probes.set(cell, new T.Vector3(x, y, z));
  }
  return [...probes.values()];
}

async function loadFlight() {
  const loader = new GLTFLoader(new T.LoadingManager());
  const [template, model] = await Promise.all([
    loadRider(),
    loader.loadAsync(
      globalThis.highlandSport?.["nimbus.glb"] ||
        import.meta.env.BASE_URL + "quidditch/nimbus.glb",
    ),
  ]);
  const rider = clone(template);
  splitBroom(rider);
  // Map the source's diagonal shaft to +Z before removing the stirrups.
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
  const probes = removeFootrests(wood.geometry);
  wood.name = "Nimbus";
  // The original racing pose is side-on. Centre the boots and head on the
  // flight axis, then express the straight shaft and grip in rider space.
  rider.rotation.y = 0.2;
  rider.position.x = 0.125;
  wood.position.copy(rider.worldToLocal(new T.Vector3(0, -0.012, 0.61)));
  wood.rotation.set(-0.107, -rider.rotation.y, 0, "YXZ");
  rider.add(wood);
  const root = new T.Group();
  root.name = "Player on Nimbus";
  root.add(rider);
  const rig = mountRider(rider, "Seeker", wood);
  const grip = wood.clone();
  rig.pose(0);
  grip.add(steeringGlove(rider, wood));
  grip.position.set(0, -0.37, -0.79);
  grip.visible = root.visible = false;
  camera.add(grip);
  scene.add(root);
  return { root, rig, grip, wood, probes };
}

export function broom() {
  scene.add(camera);
  let flight, walker;
  const spray = broomSpray();
  // Switching modes while the other model downloads must not block the camera.
  const loading = new Set(),
    retry = { flight: 0, walk: 0 };
  const eye = new T.Vector3(),
    boom = new T.Vector3(),
    probe = new T.Vector3(),
    contact = new T.Vector3();
  // Shorten the camera arm at walls, roofs and cliff faces.
  function follow(p) {
    eye.set(p.x, p.y - (p.fly ? 0.18 : 0.4), p.z);
    boom
      .set(p.fly ? 0 : 0.43, 0.65, p.fly ? 4.05 : 3.65)
      .applyQuaternion(camera.quaternion);
    let t = 0;
    for (let i = 1; i <= 24; i++) {
      probe.copy(eye).addScaledVector(boom, i / 24);
      const { x, y, z } = probe;
      const surface = p.fly
        ? Math.max(floorAt(x, z, y), waterLevelAt(x, z))
        : floorAt(x, z, y);
      if (hit(x, y, z, 0.23) || y < surface + 0.26) break;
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
    let skim = null;
    if (flight) {
      const { root, grip, rig, wood, probes } = flight;
      grip.visible = active && p.fly && !third;
      grip.position.y = -0.37 + 0.009 * sin(t * 3);
      grip.rotation.set(
        -0.048 + clamp(p.pitch - p.flightPitch, -0.54, 0.54),
        Math.PI - p.flightBank * 0.19,
        p.flightBank * 0.58,
        "YXZ",
      );
      root.visible = !!third && p.fly;
      if (active && p.fly) {
        root.position.set(p.x, p.y - 0.54 + 0.06 * sin(t * 2), p.z);
        root.rotation.set(-p.flightPitch, Math.PI - p.yaw, p.flightBank, "YXZ");
        if (root.visible) rig.pose(t, {}, -p.flightBank);
        const surface = waterLevelAt(p.x, p.z);
        if (p.y < surface + 2.4) {
          wood.updateWorldMatrix(true, false);
          let lowest = 0.14;
          for (const point of probes) {
            probe.copy(point).applyMatrix4(wood.matrixWorld);
            const level = waterLevelAt(probe.x, probe.z);
            const clearance = probe.y - level;
            if (clearance < lowest && level > height(probe.x, probe.z) + 0.08) {
              lowest = clearance;
              contact.set(probe.x, level, probe.z);
              skim = contact;
            }
          }
        }
      }
    }
    spray(dt, skim, p.yaw, speed, Math.max(0, -p.flightPitch * 12));
    if (walker) {
      walker.actor.visible = !!third && !p.fly;
      if (walker.actor.visible) {
        const pace = Math.hypot(speed, side);
        let footY = p.y - 1.72;
        if (onStationPlatform(p.x, p.z))
          footY = Math.max(footY, floorAt(p.x, p.z, p.y));
        walker.actor.position.set(p.x, footY, p.z);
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
