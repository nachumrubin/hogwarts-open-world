// Movements everybody can share, from one small file made by tools/moves.py. They are written for a
// plain skeleton. Each is fitted to a person's own build the first time that kind of person needs it,
// and laid over their own way of standing and walking, so that feet stay where they were.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const ARMS = /^(Clavicle|Arm|Forearm|Hand|Fingers|Tips|Thumb|Neck|Head)/, FACE = /^(Neck|Head)/, RIGHT = /^(Clavicle|Arm|Forearm|Hand|Fingers|Tips|Thumb)R/;
// What each is laid over, and with which joints. Without `over`, the whole body is the library's.
// `once`: played through and held. `ease`: seconds to come out of the stance beneath and go back to it.
// `begin`: always from its first moment. `hands`: they are wanted, so nothing else is held. `prop`: what is held instead (handheld.js).
// `lift`: how high the right hand is kept, for what stands on a bench.
export const MOVES = {
  Fold: { over: "Idle", with: ARMS, hands: true }, Yes: { over: "Idle", with: FACE, begin: true }, No: { over: "Idle", with: FACE, begin: true },
  Carry: { over: "Walk", with: ARMS, prop: "parcel" }, Hold: { from: "Carry", over: "Idle", with: ARMS, prop: "parcel" }, Formal: { over: "Walk", with: ARMS },
  Lantern: { over: "Idle", with: RIGHT, prop: "lantern" }, "Lantern walk": { from: "Lantern", over: "Walk", with: RIGHT, prop: "lantern" },
  Take: { begin: true, over: "Idle", with: ARMS, ease: 0.2, hands: true }, Handle: { begin: true, over: "Idle", with: ARMS, ease: 0.3, hands: true },
  Cast: { begin: true, over: "Idle", with: ARMS, once: true, ease: 0.15, hands: true },
  Shout: { from: "Call", begin: true, over: "Idle", with: RIGHT, hands: true },
  Lean: { hands: true }, Call: { begin: true, hands: true }, Plant: { begin: true, hands: true }, Gather: { begin: true, hands: true }, Sprinkle: { begin: true, prop: "can" }, Pour: { from: "Sprinkle", begin: true, over: "Idle", with: RIGHT, prop: "can", lift: 1.26 }, Chop: { begin: true, prop: "axe" },
  Blown: { once: true, begin: true, falls: true, hands: true }, Rise: { once: true, begin: true, falls: true, hands: true },
};

let file, library = null;
export const loaded = () => !!library;
export function loadMoves() {
  return (file ??= new GLTFLoader(new T.LoadingManager()).loadAsync(globalThis.highlandSport?.["moves.person"] || import.meta.env.BASE_URL + "people/moves.glb").then(({ scene, animations }) => {
    const rest = {}, parent = {};
    scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (animations[0].tracks.some((k) => k.name === o.name + ".quaternion")) { rest[o.name] = new T.Vector3().setFromMatrixPosition(o.matrixWorld); parent[o.name] = rest[o.parent.name] ? o.parent.name : null; } });
    library = { rest, parent, names: Object.keys(rest), clips: Object.fromEntries(animations.map((c) => [c.name, c])) };
  }).catch((error) => { file = null; console.warn("No shared movements", error); }));
}

// What somebody does who stands among others and is not the one talking.
export function listening(t, id) {
  const k = (t * 0.07 + id * 0.37) % 1;
  return k < 0.36 ? "Fold" : k < 0.54 ? "Yes" : k < 0.72 ? "Idle" : k < 0.8 ? "No" : "Idle";
}

const NEXT = { Arm: "Forearm", Forearm: "Hand", Hand: "Fingers", Fingers: "Tips", Thigh: "Shin", Shin: "Foot" };
const a = new T.Quaternion(), b = new T.Quaternion(), d1 = new T.Vector3(), d2 = new T.Vector3();
function sample(track, t, out) {
  const { times, values } = track, n = times.length; let i = 0;
  while (i < n - 2 && times[i + 1] <= t) i++;
  const k = n > 1 ? Math.min(1, Math.max(0, (t - times[i]) / (times[i + 1] - times[i]))) : 0, j = Math.min(n - 1, i + 1);
  return out.isQuaternion ? out.fromArray(values, 4 * i).slerp(b.fromArray(values, 4 * j), k) : out.fromArray(values, 3 * i).lerp(d2.fromArray(values, 3 * j), k);
}
const fitted = new Map();
// The clip `name` for everybody made from the model `id`, or nothing if the file is not here yet.
export function fit(id, name, model, animations) {
  const key = id + " " + name; if (fitted.has(key)) return fitted.get(key);
  const how = MOVES[name]; if (!how) return null;
  if (!library) { loadMoves(); return null; }
  const { rest, parent, names, clips } = library, source = clips[how.from ?? name], under = how.over && animations.find((c) => c.name === how.over);
  if (!source) return null;
  // Where his own joints stand.
  const own = {}, place = (o, at) => { const p = at.clone().add(o.position); if (o.isBone) own[o.name] = p; for (const c of o.children) if (c.isBone) place(c, p); };
  model.traverse((o) => { if (o.isBone && !o.parent?.isBone) place(o, new T.Vector3()); });
  const fix = {}, legs = (p) => p.ThighL.distanceTo(p.ShinL) + p.ShinL.distanceTo(p.FootL), size = legs(own) / legs(rest);
  for (const n of names) {
    const side = n.slice(-1), part = n.slice(0, -1), from = part === "Tips" ? "Fingers" : part === "Thumb" ? "Hand" : part, to = NEXT[from];
    fix[n] = new T.Quaternion(); if (to && own[to + side]) fix[n].setFromUnitVectors(d1.subVectors(own[to + side], own[from + side]).normalize(), d2.subVectors(rest[to + side], rest[from + side]).normalize());
  }
  const track = (c, n, what) => c.tracks.find((k) => k.name === n + "." + what), mine = {}, his = {}, lay = {};
  for (const n of names) { lay[n] = track(source, n, "quaternion"); if (under) mine[n] = track(under, n, "quaternion"); }
  // One laid over a loop keeps that loop's length, and so the step.
  const long = under && !how.ease && !how.once ? under.duration : source.duration, frames = Math.max(2, Math.round(long * 20)), times = Float32Array.from({ length: frames + 1 }, (_, i) => (long * i) / frames);
  const turns = Object.fromEntries(names.map((n) => [n, new Float32Array(4 * (frames + 1))])), hips = new Float32Array(3 * (frames + 1)), world = {}, sole = ["FootL", "ToeL", "FootR", "ToeR"];
  for (const n of names) { world[n] = new T.Quaternion(); his[n] = new T.Quaternion(); }
  for (let f = 0; f <= frames; f++) {
    const t = times[f], s = (t / long) * source.duration, ease = how.ease ? Math.min(1, t / how.ease, (long - t) / how.ease) : 1;
    for (const n of names) {
      const up = parent[n]; sample(lay[n], s, a); world[n].copy(a); if (up) world[n].premultiply(his[up]);
      his[n].copy(world[n]); world[n].multiply(fix[n]);
    }
    for (const n of names) {
      const up = parent[n]; a.copy(world[n]); if (up) a.premultiply(b.copy(world[up]).invert());
      if (under && mine[n]) { const q = sample(mine[n], t % under.duration, new T.Quaternion()); a.copy(how.with.test(n) ? q.slerp(a, ease) : q); }
      a.toArray(turns[n], 4 * f);
    }
    if (under) sample(track(under, "Hips", "position"), t % under.duration, d1);
    else {
      sample(track(source, "Hips", "position"), s, d1).sub(rest.Hips).multiplyScalar(size).add(own.Hips);
      // Boots on the ground: his shins may be longer or shorter than the library's.
      let low = 9; for (const n of sole) { const p = new T.Vector3(); for (let m = n; parent[m]; m = parent[m]) p.add(d2.subVectors(own[m], own[parent[m]]).applyQuaternion(world[parent[m]])); low = Math.min(low, p.y + d1.y - own[n].y); }
      d1.y -= how.falls ? Math.min(0, low) : low;
    }
    d1.toArray(hips, 3 * f);
  }
  const clip = new T.AnimationClip(name, long, [...names.map((n) => new T.QuaternionKeyframeTrack(n + ".quaternion", times, turns[n])), new T.VectorKeyframeTrack("Hips.position", times, hips)]);
  fitted.set(key, clip); return clip;
}
