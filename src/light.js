// Phones. A tab there may hold a fraction of what a computer allows before the browser stops it,
// so pictures come in at half their size, and no second copy of them is kept once the graphics
// chip has its own. Add ?full or ?light to the address to choose by hand.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const asked = new URLSearchParams(location.search);
export const light = asked.has("light") || (!asked.has("full") && matchMedia("(pointer: coarse)").matches);

// Whether the browser stopped the game last time. Then it starts with less.
export const careful = (() => {
  if (!light) return false;
  try {
    const key = "highlands-running", fell = Date.now() - +(localStorage.getItem(key) || 0) < 36e5;
    const mark = () => localStorage.setItem(key, document.hidden ? 0 : Date.now());
    mark(); setInterval(mark, 20000);
    addEventListener("visibilitychange", mark);
    addEventListener("pagehide", () => localStorage.setItem(key, 0));
    return fell;
  } catch { return false; }
})();

const BIG = 1000;
// The sky fills the whole view, so it keeps more of its detail than the rest.
const smaller = (w, h) => { const k = Math.max(w, h) > 3500 ? 0.75 : careful && Math.max(w, h) > 2000 ? 0.25 : 0.5; return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };
// The size of a picture, from the first bytes of its file. Told that beforehand, the browser can
// unpack and shrink it in one go, away from the game's own thread.
async function measure(file) {
  const d = new DataView(await file.slice(0, 65536).arrayBuffer()), n = d.byteLength;
  if (n < 32) return null;
  if (d.getUint32(0) === 0x89504e47) return [d.getUint32(16), d.getUint32(20)];
  if (d.getUint32(0) === 0x52494646 && d.getUint32(8) === 0x57454250) {
    const kind = d.getUint32(12), three = (i) => d.getUint16(i, true) | (d.getUint8(i + 2) << 16);
    if (kind === 0x56503858) return [three(24) + 1, three(27) + 1];
    if (kind === 0x56503820) return [d.getUint16(26, true) & 0x3fff, d.getUint16(28, true) & 0x3fff];
    if (kind === 0x5650384c) { const b = d.getUint32(21, true); return [(b & 0x3fff) + 1, ((b >>> 14) & 0x3fff) + 1]; }
  }
  if (d.getUint16(0) === 0xffd8) for (let i = 2; i < n - 9;) {
    if (d.getUint8(i) !== 0xff) return null;
    const m = d.getUint8(i + 1);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [d.getUint16(i + 7), d.getUint16(i + 5)];
    i += 2 + d.getUint16(i + 2);
  }
  return null;
}
const origin = new WeakMap();
let decode;
if (light) {
  const plain = globalThis.createImageBitmap.bind(globalThis);
  // Two at a time. Each is unpacked at full size first, and many at once would be the worst moment.
  let busy = 0; const queue = [];
  const turn = () => (busy < 2 ? (busy++, null) : new Promise((go) => queue.push(go)));
  const next = () => (queue.length ? queue.shift()() : busy--);
  decode = async (from, how) => {
    await turn();
    try {
      const known = await measure(from);
      if (known && Math.max(...known) >= BIG) {
        const [resizeWidth, resizeHeight] = smaller(...known), b = await plain(from, { ...how, resizeWidth, resizeHeight, resizeQuality: "medium" });
        origin.set(b, [from, how]);
        return b;
      }
      let b = await plain(from, how);
      if (Math.max(b.width, b.height) >= BIG) {
        const [resizeWidth, resizeHeight] = smaller(b.width, b.height), whole = b;
        b = await plain(whole, { resizeWidth, resizeHeight, resizeQuality: "medium", premultiplyAlpha: "none", colorSpaceConversion: "none" });
        whole.close();
      }
      origin.set(b, [from, how]);
      return b;
    } finally { next(); }
  };
  globalThis.createImageBitmap = (from, ...how) => (from instanceof Blob && how.length < 2 ? decode(from, how[0]) : plain(from, ...how));

  const load = T.ImageLoader.prototype.load;
  T.ImageLoader.prototype.load = function (url, done, ...rest) {
    return load.call(this, url, (image) => {
      if (Math.max(image.width, image.height) < BIG) return done?.(image);
      const c = document.createElement("canvas"); [c.width, c.height] = smaller(image.width, image.height);
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(image, 0, 0, c.width, c.height);
      done?.(c);
    }, ...rest);
  };
}

// Lets go of the pictures and shapes that the graphics chip has taken. If one is wanted again,
// for a copy with other settings, it is unpacked afresh from the file.
// What a texture shows, for drawing on a canvas, even after it has been let go.
export const pictured = async (t) => (t.image?.from ? decode(...t.image.from) : t.image);
let users = new Map(), todo = [], rest = 0;
export function forget(renderer, scene) {
  if (!light) return;
  if (!todo.length) {
    if (users.size) { settle(renderer); users = new Map(); rest = performance.now() + 2500; }
    if (performance.now() < rest) return;
    todo = [...scene.children];
  }
  // A little on every frame. Looking through everything at once would be felt.
  for (let n = 0; n < 70 && todo.length; n++) {
    const o = todo.pop(); for (const c of o.children) todo.push(c);
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) for (const k in m) {
      const v = m[k];
      if (v?.isTexture && !v.isRenderTargetTexture && v.image) { let s = users.get(v.source); if (!s) users.set(v.source, (s = new Set())); s.add(v); }
    }
  }
}
function settle(renderer) {
  for (const [source, all] of users) {
    const held = source.data, current = (t) => renderer.properties.get(t).__version === t.version;
    if (held.from) {
      if (held.busy || [...all].every((t) => t.version === 0 || current(t))) continue;
      held.busy = true;
      decode(...held.from).then((b) => { source.data = b; for (const t of all) if (!current(t)) t.needsUpdate = true; });
    } else if (held instanceof ImageBitmap && origin.has(held) && [...all].every((t) => t.version > 0 && current(t))) {
      source.data = { width: held.width, height: held.height, complete: false, from: origin.get(held) };
      held.close();
    }
  }
}
// For stacks of pictures and still shapes that nothing reads again.
export const drop = (texture) => { if (light) texture.onUpdate = () => { texture.onUpdate = null; texture.image.data = null; }; return texture; };
export const spend = (g) => { if (light) for (const a of [...Object.values(g.attributes), g.index]) a?.onUpload(function () { this.array = new this.array.constructor(0); }); return g; };

// Reeds, undergrowth and waterweed: nobody sees them from high on a broom.
const low = [];
export const lowly = (o, above, deep = false) => { if (light) o.traverse((m) => { if (m.isMesh) low.push({ m, above, deep }); }); return o; };
// Rods, taps and handles, each of them a call to the graphics chip, only from nearby.
const fine = [], spot = new T.Vector3();
export const finely = (root, size, far) => { if (light) fine.push({ root, size, far }); };
let beat = 0;
export function stoop(over, y, eye) {
  if (++beat % 12 === 0) for (const f of fine) {
    f.parts ??= (() => {
      const out = []; f.root.updateMatrixWorld(true);
      f.root.traverse((m) => { if (!m.isMesh) return; const o = m.isInstancedMesh ? m : m.geometry; if (!o.boundingSphere) o.computeBoundingSphere(); if (o.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis() < f.size) out.push([m, m.layers.mask]); });
      return out;
    })();
    const close = f.root.getWorldPosition(spot).distanceTo(eye) < f.far;
    if (close !== f.close) { f.close = close; for (const [m, mask] of f.parts) m.layers.mask = close ? mask : 0; }
  }
  for (const q of low) { q.mask ??= q.m.layers.mask; q.m.layers.mask = (q.deep ? y : over) < q.above ? q.mask : 0; }
}
// A plainer copy of a very fine model, made on the other thread and then used in its place.
export async function plainly(mesh, triangles, error = 0.02) {
  if (!light) return;
  const { simplified } = await import("./simplify"), g = mesh.geometry, { position: p, normal: n, uv: u } = g.attributes, N = p.count;
  if (!g.index || !n || g.index.count <= triangles * 3) return;
  const at = new Float32Array(N * 3), more = new Float32Array(N * 5);
  for (let i = 0; i < N; i++) { at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); more.set([n.getX(i), n.getY(i), n.getZ(i), u ? u.getX(i) : 0, u ? u.getY(i) : 0], i * 5); }
  const index = await simplified(Uint32Array.from(g.index.array), at, 3, more, 5, [0.3, 0.3, 0.3, 0.5, 0.5], null, triangles * 3, error, []);
  if (index.length > 300) g.setIndex(new T.BufferAttribute(N < 65536 ? Uint16Array.from(index) : index, 1));
}
// The downloaded file itself is of no use once everything has been taken out of it.
export const emptied = (gltf) => { if (light) setTimeout(() => { for (const e of Object.values(gltf.parser.extensions)) if (e?.body) e.body = null; }, 30000); return gltf; };
if (light) {
  const parse = GLTFLoader.prototype.parse;
  GLTFLoader.prototype.parse = function (data, path, done, fail) { return parse.call(this, data, path, (g) => { emptied(g); done(g); }, fail); };
}

// In the forest the mist hides everything beyond a certain distance. A phone is not made to draw
// what is lost in it: trees, rocks and growth, that is, for the land itself still shows as mist.
export const haze = { far: Infinity };
if (light) {
  const { Frustum } = T, usual = Frustum.prototype.intersectsObject, look = Frustum.prototype.setFromProjectionMatrix, ball = new T.Sphere();
  // The sun looks straight, without perspective, and what throws a shadow is still wanted.
  Frustum.prototype.setFromProjectionMatrix = function (m, ...more) { const e = m.elements; this.eye = Math.abs(e[3]) + Math.abs(e[7]) + Math.abs(e[11]) > 0.5; return look.call(this, m, ...more); };
  Frustum.prototype.intersectsObject = function (o) {
    if (!usual.call(this, o)) return false;
    if (!o.isInstancedMesh || !this.eye || haze.far > 1000 || !o.boundingSphere) return true;
    ball.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
    return ball.center.distanceTo(haze.eye) - ball.radius < haze.far;
  };
}
