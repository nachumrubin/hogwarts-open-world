// Where everything is, worked out once a frame. Three does this for every object every time,
// though nearly all of them have not moved. Here only what has changed is done again, and
// nothing that is hidden: it is caught up with when it is shown.
import { Object3D } from "three";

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
  if (!o.visible) { if (force) o.matrixWorldNeedsUpdate = true; return; }
  if (o.updateMatrixWorld !== usual) { o.updateMatrixWorld(force); return; }
  if (moved(o) || o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate !== false) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
    o.matrixWorldNeedsUpdate = false; force = true;
  }
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) place(kids[i], force);
}
