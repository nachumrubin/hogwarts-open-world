import { solidAt } from "./solids";
import { plainly } from "./light";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { scene, camera, clock, hit } from "./kit";
import { sin, cos, clamp, smooth, height, onStationPlatform } from "./land";
import { waterLevelAt } from "./world/layout";
import { deckUnder, roomAt } from "./castle/Frame";
import { floorAt } from "./player/PlayerController";
import { student } from "./player/Student";
import { nearTree } from "./world/WorldPopulator";
import { broomSpray } from "./player/BroomSpray";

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
  const [figure, model] = await Promise.all([
    student(),
    loader.loadAsync(
      globalThis.highlandSport?.["nimbus.glb"] ||
        import.meta.env.BASE_URL + "quidditch/nimbus.glb",
    ),
  ]);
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
  wood.position.set(0, -0.012, 0.61);
  wood.rotation.x = -0.107;
  wood.updateMatrix();
  // The height of the wood along its length, for his hands, seat and robe.
  const cells = Array.from({ length: 64 }, () => [9, -9]), points = wood.geometry.getAttribute("position"), v = new T.Vector3();
  for (const i of new Set(wood.geometry.getIndex().array)) {
    v.fromBufferAttribute(points, i).applyMatrix4(wood.matrix);
    const c = cells[Math.floor((v.z + 1.6) * 20)];
    if (c) { c[0] = Math.min(c[0], v.y); c[1] = Math.max(c[1], v.y); }
  }
  for (let i = 1; i < 64; i++) if (cells[i][0] > cells[i][1]) cells[i] = cells[i - 1];
  for (let i = 62; i >= 0; i--) if (cells[i][0] > cells[i][1]) cells[i] = cells[i + 1];
  const shaft = (z, out, top) => {
    const at = clamp((z + 1.6) * 20 - 0.5, 0, 62.99), i = Math.floor(at), k = at - i, y = (c) => (top ? c[1] : (c[0] + c[1]) / 2);
    return out.set(0, y(cells[i]) * (1 - k) + y(cells[i + 1]) * k, z);
  };
  plainly(wood, 9000, 0.01);
  const root = new T.Group();
  root.name = "Player";
  root.add(figure.body, wood);
  root.traverse((o) => o.layers.enable(1));
  scene.add(root);
  return { root, figure, wood, probes, shaft };
}

const EYE = 1.72;
export function broom() {
  scene.add(camera);
  let player = null, loading = false, retry = 0;
  let seat = 0, astride = 0, swim = 0, arm = 1, shift = 0, heading = null, depth = 0;
  const spray = broomSpray();
  const eye = new T.Vector3(),
    boom = new T.Vector3(),
    probe = new T.Vector3(),
    contact = new T.Vector3(),
    onBroom = new T.Quaternion(), onFoot = new T.Quaternion(), spin = new T.Euler(),
    here = new T.Vector3(), saddle = new T.Vector3();
  function load() {
    loading = true;
    return loadFlight()
      .then((result) => (player = result))
      .catch((e) => {
        console.warn("Player model unavailable", e);
        retry = clock.value + 6;
      })
      .finally(() => (loading = false));
  }
  // The opening view waits for the player, who is always in it.
  T.DefaultLoadingManager.itemStart("player");
  load().finally(() => T.DefaultLoadingManager.itemEnd("player"));

  // How much of the camera's arm is free, as a share of its length. Rising
  // ground lifts the camera instead of stopping it.
  function reach(p, offset, move) {
    boom.copy(offset).applyQuaternion(camera.quaternion);
    const wet = p.swimming, n = 26, indoors = roomAt(p.x, p.y, p.z);
    let t = 0;
    for (let i = 1; i <= n; i++) {
      probe.copy(eye).addScaledVector(boom, i / n);
      const { x, z } = probe;
      if (indoors && (deckUnder(x, z, p.y) === -Infinity || (indoors.shop && probe.y > indoors.hi.y - 0.45))) break;
      let low = (p.fly ? Math.max(floorAt(x, z, p.y), waterLevelAt(x, z)) : floorAt(x, z, p.y)) + 0.28;
      if (wet) low = floorAt(x, z, p.y) + 0.28;
      if (probe.y < low) {
        // A bank steeper than this is a wall.
        if (low - probe.y > 1.6 + (i / n) * 2.2) break;
        probe.y = low;
      }
      // The view stays on the same side of the water as the swimmer.
      if (wet) probe.y = depth < 0.5 ? Math.max(probe.y, 0.3) : Math.min(probe.y, -0.22);
      if (hit(x, probe.y, z, 0.23, indoors?.shop ? 0.2 : 1.6)) break;     // in a shop it looks over tables and chairs
      // Nor does it look out from inside a buttress. Over the benches of the greenhouses it may pass.
      if (!indoors && !p.fly && p.y > 74 && !(x > -307 && x < -271 && z < -224) && solidAt(x, p.y - 1.72, z)) break;
      // In the air a trunk is past before the view could dodge it.
      // The shops lie under open country, and its trees are nothing to them.
      if (!p.fly && !indoors && nearTree(x, z, (q, d) => q.type !== "deadfall" && d < (q.r + 0.16) ** 2 && probe.y < q.y + q.h)) break;
      t = i / n;
      if (move) contact.copy(probe);
    }
    return t;
  }
  // Whatever moved the view, it never ends up inside a wall, where the wall could not be seen.
  function clear(inside) {
    boom.copy(contact).sub(eye);
    const n = Math.ceil(boom.length() / 0.12);
    for (let i = 1; i <= n; i++) {
      probe.copy(eye).addScaledVector(boom, i / n);
      if (hit(probe.x, probe.y, probe.z, 0.2, inside ? 0.2 : 1.6)) { contact.copy(eye).addScaledVector(boom, Math.max(0.05, (i - 1) / n)); shift = 0; return; }
    }
  }
  const arms = [0, 1, 2, 3, 4].map(() => new T.Vector3());
  let using = 0, lean = 0.3, reachOut = 0.5;
  function follow(p, dt) {
    const f = seat, w = swim;
    const b = smooth(0, 1, astride);
    // Through his own eyes. On the broom they are a little ahead of the saddle, over his hands.
    if (p.pov && !p.watch) {
      // The eyes go where his head goes as he leans into his speed, and looking down they
      // are held out over his own collar, or he would see where his head should be.
      const up = 0.1 * f + 0.55 * b, down = smooth(0.1, 1, -p.pitch);
      let ahead = 0.5;
      if (player?.head && f > 0.5 && dt > 0) {
        player.head.getWorldPosition(probe).sub(player.root.position);
        const now = probe.x * sin(p.yaw) - probe.z * Math.cos(p.yaw);
        if (Math.abs(now) < 1.5) lean += (now - lean) * (1 - Math.exp(-dt * 5));
        ahead = Math.max(0.5, lean + 0.12 + 0.26 * down);
      }
      reachOut += (ahead - reachOut) * (1 - Math.exp(-dt * 9));
      const on = reachOut * f;
      camera.position.set(p.x + sin(p.yaw) * on, camera.position.y + up, p.z - Math.cos(p.yaw) * on);
      arm = 1; using = 0; shift = 0; glide.copy(camera.position);
      return f > 0.5 && !p.beak ? 0.7 : 0;
    }
    eye.set(p.x, (p.level ?? p.y) - 0.18 * f - 0.3 * (1 - f) + 0.25 * w + 0.85 * b, p.z);
    const back = 3.65 + 0.4 * f + 0.7 * w + 3 * b, up = 0.62 + 0.03 * f + 0.25 * w + 0.65 * b, side = 0.43 * (1 - f) * (1 - w) * (1 - b);
    // Over the right shoulder, the left, straight behind, from high up, or
    // from right above him when his back is against a wall.
    arms[0].set(side, up, back);
    arms[1].set(-side - 0.05, up, back);
    arms[2].set(0, up + 0.5, back * 0.92);
    arms[3].set(0, up + 1.5, back * 0.6);
    // This one is given in the world's own upright axes.
    arms[4].set(0, 2.7, 0.12).applyQuaternion(upright.setFromAxisAngle(camera.up, -p.yaw)).applyQuaternion(away.copy(camera.quaternion).invert());
    let free = reach(p, arms[using]);
    const long = (i) => arms[i].length();
    if (using || free * long(0) < 1.7) {
      let best = using, most = free * long(using) + 0.5;
      arms.forEach((a, i) => {
        if (i === using) return;
        const r = reach(p, a) * long(i) + (i ? (i === 4 ? -1.2 : 0) : 0.45);
        if (r > most) { most = r; best = i; }
      });
      if (best !== using) { using = best; free = arm = reach(p, arms[using]); shift = 1; }
    }
    // Pull in at once when something is in the way, or quickly but smoothly in the air. Ease back out.
    arm = free < arm ? (p.fly ? arm + (free - arm) * (1 - Math.exp(-dt * 9)) : free) : arm + (free - arm) * (1 - Math.exp(-dt * 3.2));
    contact.copy(eye);
    boom.copy(arms[using]).applyQuaternion(camera.quaternion);
    reach(p, probeArm.copy(arms[using]).multiplyScalar(Math.max(arm, 0.05)), true);
    // Changing shoulder glides rather than jumps.
    if (shift > 0) {
      shift = Math.max(0, shift - dt * 2.4);
      const k = smooth(0, 1, shift);
      glide.lerp(contact, 1 - k);
      if (glide.distanceTo(eye) < 8) { contact.copy(glide); clear(roomAt(p.x, p.y, p.z)?.shop); }
    }
    glide.copy(contact);
    camera.position.copy(contact);
    camera.rotateX(-0.164 + 0.05 * w);
    // Close above him, look down far enough to keep him in the picture.
    boom.copy(eye).sub(contact).applyQuaternion(away.copy(camera.quaternion).invert());
    const under = Math.atan2(-boom.y, Math.max(0.01, -boom.z)) - 0.33;
    if (boom.y < 0 && under > 0) camera.rotateX(-under);
    return camera.position.distanceTo(eye);
  }
  const upright = new T.Quaternion(), away = new T.Quaternion(), probeArm = new T.Vector3(), glide = new T.Vector3();
  let last = new T.Vector3(1e9, 0, 0);
  return (p, side, speed, dt, wand, saddled) => {
    const active = !p.watch && !p.aboard, t = clock.value;
    if (!player && !loading && t >= retry) load();
    // Travel by map should not glide, fade or finish a half-made dismount.
    const jumped = Math.hypot(p.x - last.x, p.z - last.z) > 12 + Math.abs(speed) * dt * 2;
    last.set(p.x, p.y, p.z);
    const to = p.fly && !p.beak ? 1 : 0, on = p.beak ? 1 : 0, wet = p.swimming ? 1 : 0;
    if (jumped || !active) { seat = to; astride = p.climb ? astride : on; swim = wet; arm = 1; shift = 0; using = 0; heading = null; }
    seat += clamp(to - seat, -dt / 0.75, dt / 0.6);
    astride += clamp(on - astride, -dt / 0.6, dt / 0.9);
    swim += (wet - swim) * (1 - Math.exp(-dt * 4));
    depth += ((p.y < -0.35 ? 1 : 0) - depth) * (dt > 0 ? 1 - Math.exp(-dt * 14) : 1);
    let skim = null;
    const near = active ? follow(p, dt) : 9;
    if (player) {
      const { root, figure, wood, probes, shaft } = player;
      root.visible = active && near > 0.62;
      // Seen from inside it, a head is only in the way.
      (player.head ??= root.getObjectByName("Head"))?.scale.setScalar(p.pov && !p.watch ? 0.001 : 1);
      const sit = smooth(0, 1, seat), pace = Math.hypot(speed, side);
      // On foot he turns to face the way he walks.
      let want = Math.PI - p.yaw;
      if (wand?.state.aiming) want += 0;
      else if (pace > 0.12 && !p.fly && !p.beak) want -= Math.atan2(side, speed);
      else if ((p.bowTo ?? p.hands?.at) && !p.fly && !p.beak) want = Math.atan2((p.bowTo ?? p.hands.at).x - p.x, (p.bowTo ?? p.hands.at).z - p.z);
      if (heading === null || p.fly) heading = want;
      const turn = Math.atan2(sin(want - heading), cos(want - heading));
      heading += turn * (1 - Math.exp(-dt * 11));
      let foot = p.y - EYE;
      if (onStationPlatform(p.x, p.z)) foot = Math.max(foot, floorAt(p.x, p.z, p.y));
      // The holder's origin is his hips on foot, and the shaft on the broom.
      here.set(p.x, foot + figure.HEIGHT, p.z);
      onFoot.setFromEuler(spin.set(0, heading, 0, "YXZ"));
      if (swim > 0.01) {
        // He treads water upright and stretches out flat to swim.
        const flat = smooth(0.3, 1.8, pace), under = p.y < -0.05;
        onFoot.setFromEuler(spin.set(under ? -clamp(p.pitch, -1.2, 1.2) * flat * swim : 0, heading, 0, "YXZ"));
        const level = p.y - (under ? 0.6 - 0.35 * flat : 1.05 - 0.45 * flat + 0.04 * sin(t * 1.9));
        here.lerp(contact.set(p.x - sin(heading) * 0.35 * flat, level, p.z - cos(heading) * 0.35 * flat), swim);
      }
      onBroom.setFromEuler(spin.set(-p.flightPitch - 0.4 * (p.falling ?? 0), Math.PI - p.yaw, p.flightBank + (p.flightRoll ?? 0), "YXZ"));
      saddle.set(p.x, p.y - 0.54 + 0.06 * sin(t * 2) * (p.landing ? 0.3 : 1), p.z);
      root.position.lerpVectors(here, saddle, sit);
      root.quaternion.slerpQuaternions(onFoot, onBroom, sit);
      const up = smooth(0, 1, astride);
      if (up > 0 && saddled) {
        // Up he goes in an arc, not through the flank.
        root.position.lerp(contact.copy(saddled.at), up); root.position.y += 0.5 * sin(up * Math.PI);
        root.quaternion.slerp(saddled.turn, up);
      }
      figure.body.position.copy(figure.offset).multiplyScalar((1 - sit) * (1 - up));
      // The broom shrinks away under him as he steps off.
      wood.visible = seat > 0.02;
      wood.scale.setScalar(Math.max(0.001, smooth(0.05, 0.6, seat)));
      if (root.visible) figure.pose(dt, t, { astride: up, going: p.fly ? 0 : pace, pace: p.fly || p.beak ? 0 : pace, swimming: swim, seat: sit, bow: p.bowing ?? 0, busy: p.hands, muffled: p.muffled, shaft, bank: p.flightBank, dive: clamp(-p.flightPitch, 0, 1), jump: jumped });
      if (root.visible) wand?.arm(figure, dt, Math.max(sit, up));
      if (active && p.fly && !p.beak) {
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
  };
}
