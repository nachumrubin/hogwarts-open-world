import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { block, scene } from "../kit";
import { clamp, height, smooth } from "../land";
import { willow } from "./layout";
import { struck as spell } from "../player/glim";
import { still } from "../castle/Burrow";
import { clock as world } from "../kit";

const up = new T.Vector3(0, 1, 0);
const angle = (v) => Math.atan2(v.x, v.z);
const horizontal = (v) => Math.hypot(v.x, v.z);
const elevation = (v) => Math.atan2(v.y, horizontal(v));
const rotation = (axis, a) => new T.Quaternion().setFromAxisAngle(axis, a);

function branch(root, index) {
  const arm = root.getObjectByName("Bough" + index);
  const fan = root.getObjectByName("Fan" + index);
  const twig = root.getObjectByName(fan.userData.switch);
  const end = new T.Vector3().fromArray(fan.userData.end);
  const switchVector = twig.position.clone().add(end);
  const hinge = fan.position.clone().cross(up).normalize();
  const straighten = new T.Quaternion().setFromUnitVectors(
    switchVector.clone().normalize(),
    up,
  );
  const upper = fan.position.length();
  const lower = switchVector.length();
  const rest = elevation(fan.position);
  const direction = fan.position.clone().setY(0).normalize();

  function score(goal) {
    const delta = goal.clone().sub(arm.position);
    const excess = Math.max(0, delta.length() - upper - lower);
    return direction.dot(delta.setY(0).normalize()) - excess * 0.82;
  }

  // Solve shoulder and fork as two fixed-length links in the vertical plane
  // of the target. Use signed bend angles so the crown always sweeps down.
  function pose(goal, t) {
    const delta = goal.clone().sub(arm.position);
    const dist = delta.length();
    const reach = clamp(
      dist,
      Math.abs(upper - lower) + 0.01,
      upper + lower - 0.01,
    );
    const shoulder =
      elevation(delta) +
      Math.acos(
        clamp(
          (upper * upper + reach * reach - lower * lower) / (2 * upper * reach),
          -1,
          1,
        ),
      );
    const bend = Math.acos(
      clamp(
        (reach * reach - upper * upper - lower * lower) / (2 * upper * lower),
        -1,
        1,
      ),
    );
    const yaw = angle(delta) - angle(fan.position);
    const turn = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const raise = smooth(0, 0.57, t);
    const swing = smooth(0.57, 1, t);
    const follow = Math.sin(Math.PI * smooth(1, 1.23, t));
    const settle = 1 - smooth(1.17, 2.04, t);
    const lift =
      (0.53 * raise * (1 - swing) + (shoulder - rest) * swing - 0.06 * follow) *
      settle;
    const aim = (0.75 * raise + 0.25 * swing) * settle;
    const fold =
      ((rest - Math.PI / 2 - bend) * swing +
        0.3 * raise * (1 - swing) -
        0.08 * follow) *
      settle;
    const push = swing * settle;
    arm.quaternion
      .premultiply(rotation(hinge, lift))
      .premultiply(rotation(up, turn * aim));
    fan.quaternion.slerp(straighten, push).premultiply(rotation(hinge, fold));
    // The smaller shoots trail the heavy fork and spring back after contact.
    const flick = 0.24 * Math.sin(Math.PI * swing) - 0.23 * follow;
    for (const shoot of fan.children) {
      if (shoot === twig) shoot.quaternion.slerp(new T.Quaternion(), push);
      shoot.quaternion.premultiply(rotation(hinge, flick));
    }
  }

  const line = new T.Line3(),
    nearest = new T.Vector3();
  function contact(point) {
    // Check the actual switch, not a damage radius centred on the trunk.
    fan.getWorldPosition(line.start);
    twig.getWorldPosition(line.end);
    line.closestPointToPoint(point, true, nearest);
    if (nearest.distanceToSquared(point) < 1.22) return true;
    line.start.copy(line.end);
    twig.localToWorld(line.end.copy(end));
    line.closestPointToPoint(point, true, nearest);
    return nearest.distanceToSquared(point) < 0.94;
  }
  return { score, pose, contact, tip: () => twig.localToWorld(end.clone()) };
}

// The same small pool scatters splinters in the air and clods at ground level.
function debris() {
  const count = 44;
  const chips = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial(),
    count,
  );
  chips.frustumCulled = false;
  chips.visible = false;
  chips.name = "Willow debris";
  scene.add(chips);
  const chip = new T.Object3D();
  const pieces = Array.from({ length: count }, (_, i) => {
    const a = i * 2.4,
      r = 2 + (i % 7);
    chips.setColorAt(
      i,
      new T.Color([0x593619, 0xb48c50, 0x48311c, 0x936233][i % 4]),
    );
    return new T.Vector3(
      r * Math.cos(a),
      1.7 + (i % 9) * 0.59,
      r * Math.sin(a),
    );
  });
  let age = 1,
    ground = 0;
  function burst(point) {
    chips.position.copy(point);
    ground = height(point.x, point.z) - point.y;
    age = 0;
    update(0);
  }
  function update(dt) {
    if (age >= 1) return;
    age += dt;
    chips.visible = age < 1;
    const size = 1 - smooth(0.48, 1, age);
    pieces.forEach((v, i) => {
      chip.position.copy(v).multiplyScalar(age);
      chip.position.y = Math.max(
        ground + 0.02,
        chip.position.y - 8 * age * age,
      );
      chip.rotation.set(i + age * 7, i * 11 + age * 16, age * 9);
      chip.scale.set(0.042, 0.04, 0.078 + (i % 4) * 0.045).multiplyScalar(size);
      chip.updateMatrix();
      chips.setMatrixAt(i, chip.matrix);
    });
    chips.instanceMatrix.needsUpdate = true;
  }
  return { burst, update };
}

export function createWillow(audio) {
  const chips = debris();
  const { x, z } = willow;
  const y = height(x, z);
  const origin = new T.Vector3(x, y, z);
  const loader = new GLTFLoader(new T.LoadingManager());
  let root,
    trunk,
    mixer,
    arms,
    loading = false,
    solid = false,
    retry = 0;
  let attack,
    cooldown = 0,
    clock = 0;
  const last = new T.Vector3(),
    current = new T.Vector3(),
    sample = new T.Vector3();
  const target = new T.Vector3(),
    velocity = new T.Vector3();
  const state = { phase: "idle", hits: 0, swings: 0, say: null };
  let seen = spell.t, told = -999;
  // The way in: a dark gap among the roots.
  const gap = new T.Group();
  gap.name = "Willow gap";
  gap.position.set(x + 1.1, height(x + 1.1, z + 2.2), z + 2.2);
  const hollow = new T.Mesh(new T.CircleGeometry(0.62, 18).scale(1, 1.35, 1), new T.MeshBasicMaterial({ color: 0x040303 })), rim = new T.Mesh(new T.TorusGeometry(0.7, 0.13, 7, 20).scale(1, 1.3, 1.2), new T.MeshStandardMaterial({ color: 0x3d2f22, roughness: 1 }));
  hollow.position.set(0, 0.5, 0.12); rim.position.set(0, 0.5, 0.1); rim.castShadow = rim.receiveShadow = true;
  gap.add(hollow, rim); scene.add(gap);

  async function load() {
    loading = true;
    try {
      const model = await loader.loadAsync(
        globalThis.highlandWildlife?.["willow.glb"] ||
          import.meta.env.BASE_URL + "creatures/willow.glb",
      );
      const tree = model.scene;
      tree.name = "Whomping Willow";
      tree.position.copy(origin);
      const bark = tree.getObjectByName("WillowBark");
      bark.castShadow = bark.receiveShadow = true;
      // The bent silhouette can extend well beyond the rest-pose bounds.
      bark.boundingSphere = new T.Sphere(new T.Vector3(0, 9, 0), 22);
      trunk = tree.getObjectByName("Trunk");
      arms = [0, 1, 2, 3].map((i) => branch(tree, i));
      mixer = new T.AnimationMixer(tree);
      mixer
        .clipAction(T.AnimationClip.findByName(model.animations, "Wind"))
        .play();
      scene.add(tree);
      root = tree;
    } catch (error) {
      console.warn("Willow model unavailable", error);
      retry = clock + 6;
    } finally {
      loading = false;
    }
  }
  function reset() {
    attack = null;
    chips.update(1);
    cooldown = 0;
    state.phase = "idle";
    last.set(Infinity, 0, 0);
  }
  reset();
  function update(p, dt) {
    clock += dt;
    chips.update(dt);
    current.set(p.x, p.y - (p.fly ? 0.54 : 0.77), p.z);
    const distance = origin.distanceTo(current);
    if (!root) {
      if (!loading && clock >= retry && distance < 440) load();
      last.copy(current);
      return false;
    }
    // A fast broom can get here before a slow download completes. Never
    // install the trunk collider around a player who is already inside it.
    if (!solid && (Math.abs(p.z - z) > 2.2 || Math.abs(p.x - x) > 5.8)) {
      block(x, z, 4.8, 3.6, y - 1, 9.9);
      block(x + 1.1, z, 8.6, 3.4, y - 1, 3.8);
      solid = true;
    }
    root.visible = distance < 600;
    if (distance > 90 || p.ride || p.watch || p.swimming) {
      if (attack) reset();
      last.copy(current);
      return false;
    }
    if (dt <= 0) return false;
    // A spell that lands on it finds the knot, and it stands quite still for a while.
    if (spell.t !== seen) {
      seen = spell.t;
      if (Math.hypot(spell.x - x, spell.z - z) < 7.5) { still.until = world.value + 45; if (attack) reset(); state.phase = "still"; state.say = "The Willow freezes  ·  There is a gap among the roots"; }
    }
    if (world.value < still.until) { last.copy(current); return false; }
    if (state.phase === "still") { state.phase = "idle"; state.say = distance < 40 ? "The Willow stirs again" : null; }
    if (!p.fly && distance < 24 && world.value - told > 120) { told = world.value; state.say = "The Whomping Willow  ·  A spell at its trunk would quiet it"; }
    if (last.distanceTo(current) > 9) last.copy(current);
    velocity.subVectors(current, last).divideScalar(dt).clampLength(0, 56);
    cooldown = Math.max(0, cooldown - dt);
    const pace = p.fly
      ? clamp(0.78 - horizontal(velocity) * 0.008, 0.35, 0.78)
      : 1;
    // Begin the wind-up early enough to intercept a fast incoming broom.
    const lead = current.clone().addScaledVector(velocity, pace * 0.8);
    const nearby = (v) => Math.hypot(v.x - x, v.z - z) < 12.4 && v.y - y < 19.5;
    if (!attack && !cooldown && (nearby(current) || (p.fly && nearby(lead)))) {
      const goal = trunk.worldToLocal(lead.clone());
      const arm = arms.reduce((a, b) =>
        a.score(goal) > b.score(goal) ? a : b,
      );
      attack = { arm, pace, t: 0, hit: false };
      state.phase = "windup";
      state.swings++;
      audio.event("willow");
    }
    if (!attack) {
      mixer.update(dt);
      last.copy(current);
      return false;
    }

    // Sample fast sweeps between rendered frames, including the instant
    // of full extension. Once released, the swing cannot track a dodge.
    let struck = false;
    const a = attack;
    const steps = Math.ceil(dt / (a.pace / 80));
    for (let i = 1; i <= steps; i++) {
      const prev = a.t;
      a.t += dt / (steps * a.pace);
      const t = prev < 1 && a.t >= 1 ? 1 : a.t;
      mixer.update(dt / steps);
      sample.lerpVectors(last, current, i / steps);
      if (prev < 0.57)
        target.copy(sample).addScaledVector(velocity, (1 - t) * a.pace);
      if (prev < 0.57 && a.t >= 0.57) {
        state.phase = "swing";
        audio.event("whip");
      }
      const goal = trunk.worldToLocal(target.clone());
      a.arm.pose(goal, t);
      if (!a.hit && t > 0.68 && t <= 1.09 && a.arm.contact(sample)) {
        a.hit = struck = true;
        state.hits++;
        chips.burst(sample);
        audio.event("impact");
      }
      if (prev < 1 && a.t >= 1) {
        state.phase = "recover";
        const tip = a.arm.tip();
        if (!a.hit && tip.y < height(tip.x, tip.z) + 1.35) {
          tip.y = height(tip.x, tip.z) + 0.04;
          chips.burst(tip);
          audio.event("impact");
        }
      }
    }
    last.copy(current);
    if (a.t >= 2.04) {
      attack = null;
      cooldown = 0.85;
      state.phase = "idle";
    }
    return struck;
  }
  return { update, reset, state };
}
