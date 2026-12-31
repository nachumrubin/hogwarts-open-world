import { stand } from "./solids";
import {approved} from "./world/approved";
import {Coat} from "../tools/variants";
import * as T from "three";
import { lighter } from "./light";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

// Each habitat asks for its residents independently. A missing asset must not
// interrupt travel, open dialogs, or the initial terrain loading manager.
const loader = new GLTFLoader(new T.LoadingManager());
const assets = new Map();
export const residents = [];
export async function read(name) {
  const embedded = globalThis.highlandWildlife?.[name];
  const response = await fetch(embedded || lighter(import.meta.env.BASE_URL + "creatures/" + name));
  if (!response.ok) throw Error("Could not load " + name);
  const bytes = await response.arrayBuffer();
  if (new Uint8Array(bytes)[0] !== 31) return bytes;
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

export function levels(data) {
  let offset = 0;
  const take = (type, n) => {
    const a = new type(data, offset, n);
    offset += a.byteLength;
    return a;
  };
  return [0, 1].map(() => {
    const [n, count] = take(Uint32Array, 2);
    const g = new T.BufferGeometry();
    for (const [name, size] of [
      ["position", 3],
      ["normal", 3],
      ["uv", 2],
      ["skinIndex", 4],
      ["skinWeight", 4],
    ])
      g.setAttribute(
        name,
        new T.BufferAttribute(
          take(name === "skinIndex" ? Uint8Array : Float32Array, size * n),
          size,
        ),
      );
    g.setIndex(new T.BufferAttribute(take(Uint32Array, count), 1));
    return g;
  });
}

export function loadCreature(id) {
  if (!assets.has(id))
    assets.set(
      id,
      (async () => {
        const gltf = await loader.parseAsync(await read(id + ".glb.gz"), "");
        const skin = gltf.scene.getObjectByProperty("isSkinnedMesh", true);
        skin.frustumCulled = false;
        skin.castShadow = true;
        skin.receiveShadow = true;
        skin.material.normalScale.setScalar(0.68);
        const meshes = [skin.geometry];
        const lod = read(id + ".lod.gz")
          .then((data) => meshes.push(...levels(data)))
          .catch((e) => console.warn("Using original remesh", e));
        return { gltf, meshes, lod };
      })(),
    );
  return assets.get(id);
}
export function creature(parent, id, scale = 1, offset = 0) {
  const root = new T.Group();
  root.name = id + "-habitat";
  root.scale.setScalar(scale);
  parent.add(root);
  const actor = {
    root,
    id,
    offset,
    state: "Idle",
    rate: 1,
    elapsed: null,
    range: 120,
    radius: 16,
    detail: -1,
    pose(name, rate = 1, elapsed = null) {
      this.state = name;
      this.rate = rate;
      this.elapsed = elapsed;
    },
  };
  residents.push(actor);
  return actor;
}
// Metres covered by one cycle of each gait at full size.
const strides = { unicorn: { Walk: 1.32, Trot: 2.25, Gallop: 2.95 } };
export const paceLength = (id, gait) => (strides[id] ?? { Walk: 0.888, Trot: 1.56 })[gait];
const temp = new T.Vector3();
function attach(a) {
  a.pending = loadCreature(a.id)
    .then(({ gltf, meshes, lod }) => {
      a.rig = clone(gltf.scene);
      a.root.add(a.rig);
      a.meshes = meshes;
      a.mesh = a.rig.getObjectByProperty("isSkinnedMesh", true);
      a.mixer = new T.AnimationMixer(a.rig);
      if (a.id === "owl") {
        a.head = a.rig.getObjectByName("Head");
        a.headPose = a.head.quaternion.clone();
      }
      if (a.id === "mer") {
        a.fins = [-0.94, -0.59, 0.26, 0.46].map((bend, i) => {
          const bone = a.rig.getObjectByName("Fin" + i);
          return { bone, bend, original: bone.quaternion.clone() };
        });
      }
      a.actions = Object.fromEntries(
        gltf.animations.map((clip) => [clip.name, a.mixer.clipAction(clip)]),
      );
      if (a.offset && ["centaur", "unicorn", "night"].includes(a.id)) {
        a.mesh.material = a.mesh.material.clone();
        a.mesh.material.color.set(
          { centaur: 0xc4af99, unicorn: 0xffe4c6, night: 0xb0c3e4 }[a.id],
        );
      }
      if (a.tint !== undefined) {
        a.mesh.material = a.mesh.material.clone();
        a.mesh.material.color.set(a.tint);
      }
      if (a.id === "twig") {
        a.mesh.material.emissiveMap = a.mesh.material.map;
        a.mesh.material.emissive.set(0x8d9135);
      }
      const p=approved(a.id,a.offset);
      if(p){
        a.rig.scale.set(p.scale*p.width,p.scale,p.scale*p.depth);
        const material=a.mesh.material=a.mesh.material.clone();
        material.color.set(p.tint);
        if(p.surfaceEdited){material.roughness=p.roughness;material.metalness=p.metalness}
        if(p.glow)material.emissive.copy(material.color).multiplyScalar(p.glow);
        if(p.patternSeed){
          const size=Math.max(...new T.Box3().setFromObject(gltf.scene,true).getSize(new T.Vector3()).toArray());
          const coat=new Coat({id:a.id,material,size,original:meshes[0],initial:{bones:a.mesh.skeleton.bones}});
          coat.apply({seed:p.patternSeed,body:p.body,accent:p.accent,pattern:p.pattern,amount:p.intensity});
        }
      }
      // Young animals are more than small adults. Scale single bones to suit.
      for (const [name, size] of Object.entries(a.build ?? {}))
        a.rig.getObjectByName(name)?.scale.setScalar(size);
      // Never leave the newly loaded animal visible in its rest pose.
      a.rig.visible = false;
      return lod;
    })
    .catch((e) => {
      a.failed = true;
      console.warn(a.id, e);
    });
}
function sound(a, p, where, audio, phase) {
  const name = a.state;
  let beats = 1,
    voice = "breath";
  if (["Walk", "Trot", "Gallop"].includes(name)) {
    beats = name === "Trot" ? 2 : 4;
    voice = "hoof";
  } else if (
    ["Fly", "Takeoff", "Land", "Spread", "Deliver", "Preen"].includes(name)
  )
    voice = "plume";
  else if (a.id === "mer") voice = name === "Investigate" ? "call" : "fin";
  else if (["weaver", "spider"].includes(a.id)) {
    voice = "silk";
    beats = 2;
  } else if (a.id === "twig") voice = "leaf";
  else if (a.id === "owl") return;
  const index = Math.floor(phase * beats);
  // A single cue falls halfway through the cycle. Its beat index alone
  // would always be zero, including when the clip loops.
  const crossed = beats === 1
    ? phase >= 0.5 && a.lastPhase < 0.5
    : index !== a.lastBeat;
  if (crossed && a.lastBeat !== undefined)
    audio.creature(p, where, voice);
  a.lastBeat = index;
  a.lastPhase = phase;
}
// How much room the larger ones take up.
const GIRTH = { unicorn: 0.6, centaur: 0.6, night: 0.6, griff: 0.8, weaver: 1.1, spider: 0.5, twig: 0.2 };
export function animateCreatures(p, dt, t, q, audio) {
  for (const a of residents) {
    const where = a.root.getWorldPosition(temp);
    const d = Math.hypot(where.x - p.x, where.z - p.z, where.y - p.y);
    if (d < a.range + 24 && !a.pending)
      attach(a);
    if (!a.rig) continue;
    let visible = d < a.range;
    for (let g = a.root; g && visible; g = g.parent) visible = g.visible;
    a.rig.visible = visible;
    if (!visible) continue;
    if (d < 14 && GIRTH[a.id]) stand(a, where.x, where.y, where.z, GIRTH[a.id] * a.root.scale.x);
    const r = a.radius * (q === "Performance" ? 0.52 : q === "High" ? 1.5 : 1);
    const level = Math.min(
      a.meshes.length - 1,
      d < r ? 0 : d < r * 2.6 ? 1 : 2,
    );
    if (level !== a.detail) {
      a.mesh.geometry = a.meshes[level];
      a.detail = level;
    }
    // Some move every joint for themselves.
    if (a.own) continue;
    const action = a.actions[a.state] || a.actions.Idle;
    if (action !== a.current) {
      const old = a.current;
      action.reset().play();
      if (old) {
        old.fadeOut(0.24);
        action.fadeIn(0.24);
      }
      a.current = action;
      a.lastBeat = undefined;
      a.start = t - a.offset;
    }
    const length = action.getClip().duration;
    if (a.elapsed !== null)
      action.time = Math.min(length - 0.001, Math.max(0, a.elapsed));
    else if (a.last === undefined || Math.abs(t - a.last) > 0.35)
      action.time = ((t - a.start) * a.rate) % length;
    else action.time = (action.time + (t - a.last) * a.rate) % length;
    action.paused = true;
    // The mixer skips identical samples. Remove last frame's gaze first.
    if (a.head) a.head.quaternion.copy(a.headPose);
    if (a.fins) for (const fin of a.fins) fin.bone.quaternion.copy(fin.original);
    a.mixer.update(Math.max(dt, Math.min(0.3, t - (a.last ?? t))));
    // Bend the tail over the ledge, leaving the tip free to flutter.
    if (a.fins) for (const {bone, bend, original} of a.fins) {
      original.copy(bone.quaternion);
      if (a.rest) bone.rotation.x = T.MathUtils.lerp(bone.rotation.x, bend, a.rest);
    }
    a.last = t;
    if (a.head) {
      a.headPose.copy(a.head.quaternion);
      if (a.track) a.head.rotateY(a.track);
    }
    if (d < 22) sound(a, p, where, audio, action.time / length);
  }
}
export async function settled() {
  await Promise.all(residents.map((a) => a.pending));
}
// The actor moves only during the stride portion of a route. The idle period
// at each end gives the animal time to turn before its next crossing.
export function onFoot(actor, dt, x, z, yaw, rest, pace = 1) {
  const pos = actor.root.position;
  if (!actor.placed) {
    pos.set(x, 0, z);
    actor.root.rotation.y = yaw;
    actor.placed = true;
  }
  const dx = x - pos.x,
    dz = z - pos.z,
    dist = Math.hypot(dx, dz);
  const moving = dist > 0.058;
  const aim = moving ? Math.atan2(dx, dz) : yaw;
  const diff = aim - actor.root.rotation.y;
  const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
  actor.root.rotation.y += T.MathUtils.clamp(turn, -dt * 3.3, dt * 3.3);
  const velocity = moving
    ? Math.min(dist / Math.max(0.001, dt), pace * Math.max(0, Math.cos(turn)))
    : 0;
  const step = Math.min(dist, velocity * dt);
  if (step > 0) {
    pos.x += (step * dx) / dist;
    pos.z += (step * dz) / dist;
  }
  const trot = velocity > 1.35 && actor.actions?.Trot;
  const stride = paceLength(actor.id, trot ? "Trot" : "Walk") * actor.root.scale.x;
  const duration = actor.actions?.[trot ? "Trot" : "Walk"]?.getClip().duration ?? 1.49;
  if (moving || Math.abs(turn) > 0.43)
    actor.pose(
      trot ? "Trot" : "Walk",
      T.MathUtils.clamp((velocity * duration) / stride, 0.45, 1.95),
    );
  else actor.pose(rest);
}
