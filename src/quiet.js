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
const order = ["wilds", "flora", "ancients", "grove", "hollow", "sanctuary"], done = new Set();
export const quiet = { on: false, since: 0 };
export const early = (name) => quiet.on && clock.value - quiet.since > 2 && order.slice(0, order.indexOf(name)).every((n) => done.has(n));
export const finished = (name) => done.add(name);

// Every new surface needs a program built for it by the graphics driver. Left alone, that
// happens at the moment it first comes into view, and the picture stands still meanwhile.
const known = new WeakMap();
const glass = new T.WebGLRenderTarget(1, 1), below = new T.PerspectiveCamera();
below.layers.set(MIRROR);
let list = [], pictures = [], rest = 0, last = 0;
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
      if (outdoors(o)) for (const v of Object.values(m)) if (v?.isTexture && !known.has(v)) { known.set(v, true); pictures.push(v); }
    }
  });
}
export function tend(renderer) {
  if (waiting.length) { const turn = waiting.shift(); clearTimeout(turn.timer); turn.go(); return; }
  if (!quiet.on || done.size < 1) return;
  const now = performance.now();
  if (now - last < (light ? 110 : 45)) return;
  last = now;
  if (list.length) {
    const o = list.shift();
    if (o.parent) { const kids = o.children; o.children = []; try {
      renderer.compile(o, camera, scene);
      if (o.layers.mask & (1 << MIRROR)) { renderer.setRenderTarget(glass); renderer.compile(o, below, scene); renderer.setRenderTarget(null); }
    } finally { o.children = kids; } }
    return;
  }
  if (pictures.length) { const t = pictures.shift(), image = t.image; if (image && (image.complete ?? true) && (image.width || image.videoWidth) && t.version > 0 && !t.isRenderTargetTexture) renderer.initTexture(t); return; }
  if (now > rest) { rest = now + 4000; look(renderer); }
}
