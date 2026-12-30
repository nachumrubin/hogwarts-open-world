// Where everything is, worked out once a frame. Three does this for every object every time,
// though nearly all of them have not moved. Here only what has changed is done again, and
// nothing that is hidden: it is caught up with when it is shown.
import { Bone, Object3D } from "three";

// Counts the pictures, so that a thing can be marked as done, or as not needed, for this one.
export const drawn = { n: 0 };

const usual = Object3D.prototype.updateMatrixWorld, seen = new WeakMap();
function moved(o) {
  let k = seen.get(o);
  if (!k) { seen.set(o, (k = new Float64Array(o.matrixAutoUpdate ? 10 : 16))); k[0] = NaN; }
  if (o.matrixAutoUpdate && k.length === 10) {
    const p = o.position, q = o.quaternion, s = o.scale;
    if (k[0] === p.x && k[1] === p.y && k[2] === p.z && k[3] === q._x && k[4] === q._y && k[5] === q._z && k[6] === q._w && k[7] === s.x && k[8] === s.y && k[9] === s.z) return false;
    k[0] = p.x; k[1] = p.y; k[2] = p.z; k[3] = q._x; k[4] = q._y; k[5] = q._z; k[6] = q._w; k[7] = s.x; k[8] = s.y; k[9] = s.z;
    o.updateMatrix();
    return true;
  }
  if (o.matrixAutoUpdate) { seen.delete(o); return moved(o); }
  if (k.length === 10) { seen.delete(o); return moved(o); }
  const e = o.matrix.elements; let same = true;
  for (let i = 0; i < 16; i++) if (k[i] !== e[i]) { k[i] = e[i]; same = false; }
  return !same;
}
export function place(o, force = false) {
  if (!o.visible && !o.isBone) { if (force) o.matrixWorldNeedsUpdate = true; return; }
  // Things that are never tested for being in view go through the test once, so that they too can
  // wait until they are ready. See quiet.js.
  if (o.frustumCulled === false && o.material && o.gated !== o.material) { o.always = true; o.frustumCulled = true; }
  // Somebody far off who has not taken a step in this picture is left as he was, joints and all.
  if (o.still === drawn.n) { if (force) o.matrixWorldNeedsUpdate = true; return; }
  if (o.updateMatrixWorld !== usual) { o.updateMatrixWorld(force); return; }
  if (moved(o) || o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate !== false) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
    o.matrixWorldNeedsUpdate = false; force = true;
  }
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) place(kids[i], force);
}

// A joint is nothing to look at, but whoever draws the picture or its shadows asks every one of
// them, fifty to a person. Those with nothing hung on them are marked as not to be asked.
const bare = (o) => { let has = !o.isBone && (o.isMesh || o.isSprite || o.isPoints || o.isLine || o.isLight); for (const c of o.children) if (bare(c)) has = true; if (o.isBone) o.visible = !!has; return has; };
const add = Object3D.prototype.add;
Bone.prototype.add = function (...all) { add.apply(this, all); if (all.some((o) => o && !o.isBone)) for (let o = this; o?.isBone; o = o.parent) o.visible = true; return this; };
let todo = [];
export function strip(scene) {
  if (!todo.length) todo = [...scene.children];
  for (let n = 0; n < 160 && todo.length; n++) {
    const o = todo.pop();
    if (o.isBone) { bare(o); n += 12; } else for (const c of o.children) todo.push(c);
  }
}
