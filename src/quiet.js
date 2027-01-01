// Heavy preparation, done in small pieces between frames so that nobody feels it.
import { light } from "./light";
import * as T from "three";
import { camera, clock, MIRROR, scene } from "./kit";

// One waiting piece of work goes ahead after each frame. A frame may also be long in coming,
// for a page in the background, so nobody waits for ever.
const waiting = [];
export const breathe = () => new Promise((go) => {
  const turn = { go }; waiting.push(turn);
  turn.timer = setTimeout(() => { const i = waiting.indexOf(turn); if (i >= 0) { waiting.splice(i, 1); go(); } }, 250);
});
// Areas far from the start are made ready one after another, once the game is running, and
// long before he can get to them.
const order = ["wilds", "flora", "hills", "ancients", "grove", "hollow", "sanctuary"], done = new Set();
export const quiet = { on: false, since: 0 };
export const early = (name) => quiet.on && clock.value - quiet.since > 2 && order.slice(0, order.indexOf(name)).every((n) => done.has(n));
export const finished = (name) => done.add(name);

// Every new surface needs a program built for it by the graphics driver. Left alone, that
// happens at the moment it first comes into view, and the picture stands still meanwhile.
const known = new WeakMap();
const glass = new T.WebGLRenderTarget(1, 1), below = new T.PerspectiveCamera();
below.layers.set(MIRROR);
let list = [], pictures = [], rest = 0, last = 0;
const live = (m) => (Array.isArray(m) ? m : [m]);
export const before = { building() {} };
function build(renderer, o) {
  before.building(o);
  const kids = o.children; o.children = [];
  try {
    renderer.compile(o, camera, scene);
    if (o.layers.mask & (1 << MIRROR)) { renderer.setRenderTarget(glass); renderer.compile(o, below, scene); renderer.setRenderTarget(null); }
  } finally { o.children = kids; }
}

// Whatever comes into view for the first time waits, unseen, until its programs are built and its
// pictures are on the graphics chip. The driver builds them beside the game, which goes on moving.
// What stands in the first pictures is made ready behind the opening screen instead.
const gate = { on: false, jobs: new Map(), eye: new T.Vector3(), hurry: 0 };
export const openGate = () => { gate.on = true; };
const pass = (o) => { o.gated = o.material; if (o.always) { o.always = false; o.frustumCulled = false; } };
const { Frustum } = T, inside = Frustum.prototype.intersectsObject;
Frustum.prototype.intersectsObject = function (o) {
  if (!o.always && !inside.call(this, o)) return false;
  if (o.gated === o.material || !this.eye) return true;
  if (!gate.on || !outdoors(o)) { pass(o); return true; }
  if (!gate.jobs.has(o)) gate.jobs.set(o, { stage: 0, since: performance.now() });
  return false;
};
const missing = (renderer, o) => {
  for (const m of live(o.material)) for (const k in m) {
    const t = m[k];
    if (!t?.isTexture || t.isRenderTargetTexture || t.version === 0 || renderer.properties.get(t).__version === t.version) continue;
    const i = t.image; if (i && (i.complete ?? true) && (i.width || i.videoWidth)) return t;
  }
};
function admit(renderer) {
  if (!gate.jobs.size) return;
  const now = performance.now();
  // Set down somewhere else altogether: then it is better to be quick than to be even.
  if (gate.eye.distanceToSquared(camera.position) > 3600) gate.hurry = now + 2500;
  gate.eye.copy(camera.position);
  const until = now + (now < gate.hurry ? 45 : light ? 5 : 4);
  for (const [o, job] of gate.jobs) {
    if (job.stage === 0) {
      if (!o.parent) { gate.jobs.delete(o); continue; }
      build(renderer, o); job.stage = 1;
      job.programs = live(o.material).flatMap((m) => [...(renderer.properties.get(m).programs?.values() ?? [])]);
    }
    if (job.stage === 1) { if (now - job.since < 4000 && !job.programs.every((p) => p.isReady())) { if (performance.now() > until) return; continue; } job.stage = 2; }
    // One thing at a time, for as long as this picture can spare.
    while (job.programs.length) { const p = job.programs.pop(); p.getUniforms(); p.getAttributes(); if (performance.now() > until) return; }
    for (let t; (t = missing(renderer, o));) { renderer.initTexture(t); if (performance.now() > until) return; }
    pass(o); gate.jobs.delete(o);
    if (performance.now() > until) return;
  }
}
const outdoors = (o) => { for (let q = o; q; q = q.parent) if (q.userData.indoors) return false; return true; };
function look(renderer) {
  list = [];
  scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine) || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      let seen = known.get(m); if (!seen) known.set(m, (seen = new Set()));
      const way = `${+!!o.isInstancedMesh}${+!!o.instanceColor}${+!!o.isSkinnedMesh}${+!!o.receiveShadow}${m.version}${+!!o.geometry?.attributes.tangent}${+!!o.morphTargetInfluences}`;
      if (seen.has(way)) continue;
      seen.add(way);
      if (!seen.fresh && renderer.properties.get(m).currentProgram) { seen.fresh = true; continue; }
      seen.fresh = true; list.push(o);
      if (!light && outdoors(o)) for (const v of Object.values(m)) if (v?.isTexture && !known.has(v)) { known.set(v, true); pictures.push(v); }
    }
  });
}
export function tend(renderer) {
  admit(renderer);
  if (waiting.length) { const turn = waiting.shift(); clearTimeout(turn.timer); turn.go(); return; }
  if (!quiet.on || done.size < 1) return;
  const now = performance.now();
  if (gate.jobs.size || now - last < (light ? 110 : 45)) return;
  last = now;
  if (list.length) {
    const o = list.shift();
    if (o.parent) build(renderer, o);
    return;
  }
  if (pictures.length) { const t = pictures.shift(), image = t.image; if (image && (image.complete ?? true) && (image.width || image.videoWidth) && t.version > 0 && !t.isRenderTargetTexture) renderer.initTexture(t); return; }
  if (now > rest) { rest = now + 4000; look(renderer); }
}
