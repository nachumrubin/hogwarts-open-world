// Phones. A tab there may hold a fraction of what a computer allows before the browser stops it,
// so pictures come in at half their size, and no second copy of them is kept once the graphics
// chip has its own. Add ?full or ?light to the address to choose by hand.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "meshoptimizer/decoder";
import packed from "./phone.json";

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
// Where a picture came from: a piece of a model's file, or an address of its own.
const origin = new WeakMap(), file = async (from) => (typeof from === "string" ? (await fetch(from)).blob() : from);
let decode, plain;
if (light) {
  plain = globalThis.createImageBitmap.bind(globalThis);
  // Two at a time. Each is unpacked at full size first, and many at once would be the worst moment.
  let busy = 0; const queue = [];
  const turn = () => (busy < 2 ? (busy++, null) : new Promise((go) => queue.push(go)));
  const next = () => (queue.length ? queue.shift()() : busy--);
  decode = async (source, how) => {
    await turn();
    try {
      const from = await file(source);
      const known = await measure(from);
      if (known && Math.max(...known) >= BIG) {
        const [resizeWidth, resizeHeight] = smaller(...known), b = await plain(from, { ...how, resizeWidth, resizeHeight, resizeQuality: "medium" });
        origin.set(b, [source, how]);
        return b;
      }
      let b = await plain(from, how);
      if (Math.max(b.width, b.height) >= BIG) {
        const [resizeWidth, resizeHeight] = smaller(b.width, b.height), whole = b;
        b = await plain(whole, { resizeWidth, resizeHeight, resizeQuality: "medium", premultiplyAlpha: "none", colorSpaceConversion: "none" });
        whole.close();
      }
      origin.set(b, [source, how]);
      return b;
    } finally { next(); }
  };
  globalThis.createImageBitmap = (from, ...how) => (from instanceof Blob && how.length < 2 ? decode(from, how[0]) : plain(from, ...how));

  const load = T.ImageLoader.prototype.load;
  T.ImageLoader.prototype.load = function (url, done, ...rest) {
    return load.call(this, url, (image) => {
      if (Math.max(image.width, image.height) < BIG) { origin.set(image, [url]); return done?.(image); }
      const c = document.createElement("canvas"); [c.width, c.height] = smaller(image.width, image.height);
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(image, 0, 0, c.width, c.height);
      origin.set(c, [url]); done?.(c);
    }, ...rest);
  };
}

// Phones have models of their own, made by tools/phone.mjs. Their pictures stay compressed on the
// graphics chip: at full size they take half the room that the others took at half their size.
if (light) MeshoptDecoder.useWorkers(1);
const own = new Set(packed), base = import.meta.env.BASE_URL;
export function lighter(url) {
  if (!light || globalThis.highlandSport || typeof url !== "string" || /^(blob|data):/.test(url)) return url;
  const [folder, name] = url.split(/[?#]/)[0].split("/").slice(-2);
  for (const f of [`${folder}/${name}`, `assets/${name}`, `assets/${name?.replace(/-[\w-]{8}\.glb$/, ".glb")}`]) if (own.has(f)) return base + "phone/" + f;
  return url;
}
let ready; const chip = new Promise((go) => { ready = go; });
const press = light && new KTX2Loader(new T.LoadingManager()).setTranscoderPath(base + "basis/").setWorkerLimit(2);
const unpress = (by, data) => new Promise((done, fail) => by.parse(data, done, fail));
const opened = async (blob) => { await chip; return unpress(press, await blob.arrayBuffer()); };
const SMALL = 256, tiny = (l) => Math.max(l.width, l.height) <= SMALL;
export const pressing = light && {
  load(url, done, _, fail) {
    fetch(url).then((r) => r.blob()).then(async (blob) => {
      const t = await opened(blob);
      Object.assign(t.image, { from: [blob], levels: t.mipmaps, bytes: t.mipmaps.reduce((n, l) => n + l.data.byteLength, 0) });
      done(t);
    }).catch(fail);
  },
};
// The same for a picture by itself. It can be used at once, and shows as soon as it is there.
export function pressedArt(key) {
  if (!own.has(`art/${key}.ktx2`)) return null;
  const t = new T.CompressedTexture([], 1, 1), url = `${base}phone/art/${key}.ktx2`, all = T.DefaultLoadingManager;
  t.minFilter = T.LinearMipmapLinearFilter; all.itemStart(url);
  pressing.load(url, (x) => { t.source.data = x.source.data; t.mipmaps = x.mipmaps; t.format = x.format; t.type = x.type; t.needsUpdate = true; all.itemEnd(url); }, null, () => { all.itemError(url); all.itemEnd(url); });
  return t;
}
const refill = async (i) => { const t = await opened(i.from[0]); t.mipmaps.forEach((l, n) => { i.levels[n].data = l.data; }); i.complete = true; };
// For a canvas they have to be unpacked altogether, which is seldom wanted.
let spare, idle;
async function unpacked(blob) {
  if (!spare) { spare = new KTX2Loader(new T.LoadingManager()).setTranscoderPath(base + "basis/").setWorkerLimit(1); spare.workerConfig = {}; }
  clearTimeout(idle);
  const { data, width, height } = (await unpress(spare, await blob.arrayBuffer())).mipmaps[0], c = document.createElement("canvas"); c.width = width; c.height = height;
  c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data.buffer, data.byteOffset, width * height * 4), width, height), 0, 0);
  clearTimeout(idle); idle = setTimeout(() => { spare.dispose(); spare = null; }, 9000);
  return c;
}

// Lets go of the pictures and shapes that the graphics chip has taken. If one is wanted again,
// for a copy with other settings, it is unpacked afresh from the file.
// What a texture shows, for drawing on a canvas, even after it has been let go.
export const pictured = async (t) => (t.image?.levels ? unpacked(t.image.from[0]) : t.image?.from ? decode(...t.image.from) : t.image);
let users = new Map(), todo = [], rest = 0;
// The chip itself has no end of room either, and a walk round the whole map would fill it. What has
// not been looked at for a while gives up its picture for a very small one, once there are too many.
// As soon as it is seen again the full picture comes back, unpacked beside the game.
const ROOM = (careful ? 130 : 210) * 1048576, minis = new Map(), back = [], bound = [];
let now = 0, turns = 0;
export function watch(renderer) {
  // Until its picture has come a surface shows a plain stone colour, where it would otherwise be black.
  { const gl = renderer.getContext(); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, null); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([64, 58, 52, 255])); }
  if (!light) return;
  press.detectSupport(renderer);
  // Of the kinds this chip takes, the smallest: the loader would rather have one of twice the size.
  if (press.workerConfig.etc2Supported) press.workerConfig.bptcSupported = false;
  ready();
  const gl = renderer.getContext(), { bindTexture, activeTexture } = gl; let unit = gl.TEXTURE0;
  gl.activeTexture = (u) => { unit = u; activeTexture.call(gl, u); };
  gl.bindTexture = (kind, t) => { bound[unit - gl.TEXTURE0] = t; if (t) t.seen = now; bindTexture.call(gl, kind, t); };
}
const bytes = (i, t) => i.bytes ?? i.width * i.height * (t.isCompressedTexture ? 1.33 : 5.33);
const seenAt = (renderer, all) => { let s = 0; for (const t of all) s = Math.max(s, renderer.properties.get(t).__webglTexture?.seen ?? 0); return s; };
async function shrink(renderer, source, all) {
  if (source.data.levels) {
    // The small sizes that come with it are kept, and will do.
    const i = source.data; minis.set(source, { from: i.from, all, at: now }); i.complete = true;
    for (const t of all) { t.mipmaps = i.levels.filter(tiny); t.dispose(); t.needsUpdate = true; }
    return;
  }
  const held = source.data, { from, width, height } = held, k = 96 / Math.max(width, height); held.busy = true;
  try {
    const b = await plain(await file(from[0]), { ...from[1], resizeWidth: Math.max(1, Math.round(width * k)), resizeHeight: Math.max(1, Math.round(height * k)), resizeQuality: "medium" });
    // Looked at meanwhile, or asked for by somebody else.
    if (source.data !== held || now - seenAt(renderer, all) < 8000) { b.close(); return; }
    source.data = b; minis.set(source, { from, all, at: now });
    for (const t of all) { t.dispose(); t.needsUpdate = true; }
  } catch { /* It keeps the picture it has. */ } finally { held.busy = false; }
}
function restore(renderer) {
  if (back.length) {
    const [source, all, b] = back.shift(), mini = source.data;
    if (b) source.data = b; minis.delete(source); for (const t of all) { if (!b) t.mipmaps = [...mini.levels]; t.dispose(); t.needsUpdate = true; } if (b) mini.close?.();
    return;
  }
  if (++turns % 5) return;
  for (const [source, m] of minis) if (!m.busy && seenAt(renderer, m.all) > m.at) {
    m.busy = true;
    if (source.data.levels) refill(source.data).then(() => back.push([source, m.all, null]), () => { m.busy = false; });
    else decode(...m.from).then((b) => back.push([source, m.all, b]), () => { m.busy = false; });
  }
}
function makeRoom(renderer) {
  for (const t of bound) if (t) t.seen = now;
  let sum = 0; const old = [];
  for (const [source, all] of users) {
    if (minis.has(source)) { for (const t of all) minis.get(source).all.add(t); continue; }
    if (!seenAt(renderer, all) && ![...all].some((t) => renderer.properties.get(t).__webglTexture)) continue;
    const i = source.data; if (!i?.width) continue;
    sum += bytes(i, [...all][0]); if (i.from && !i.busy && Math.max(i.width, i.height) > (i.levels ? SMALL : 200)) old.push([seenAt(renderer, all), source, all]);
  }
  store.pictures = sum;
  old.sort((a, b) => a[0] - b[0]);
  for (const [seen, source, all] of old.slice(0, 30)) { if (sum < ROOM || now - seen < 20000) break; sum -= bytes(source.data, [...all][0]); shrink(renderer, source, all); }
}
export const store = { pictures: 0, users: () => users, minis, get small() { return minis.size; } };
export function forget(renderer, scene) {
  if (!light) return;
  now = performance.now(); restore(renderer);
  if (!todo.length) {
    if (users.size) { settle(renderer); makeRoom(renderer); users = new Map(); rest = performance.now() + 2500; }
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
    if (minis.has(source)) continue;
    const held = source.data, current = (t) => renderer.properties.get(t).__version === t.version;
    if (held.levels) {
      const taken = [...all].every((t) => t.version > 0 && current(t));
      if (held.busy) continue;
      if (!taken && held.complete !== false && ![...all].some((t) => renderer.properties.get(t).__webglTexture)) {
        // Fetched, but nobody has been near it. It waits at half its size, and is whole a moment after it is first seen.
        held.since ??= now;
        if (now - held.since > 15000 && held.levels.length > 3 && held.width >= 512) { held.levels[0].data = null; for (const t of all) t.mipmaps = held.levels.slice(1); minis.set(source, { from: held.from, all, at: now }); }
        continue;
      }
      if (taken === (held.complete === false)) continue;
      if (taken) { held.complete = false; for (const l of held.levels) if (!tiny(l)) l.data = null; }
      else { held.busy = true; refill(held).then(() => { for (const t of all) if (!current(t)) t.needsUpdate = true; }).finally(() => { held.busy = false; }); }
    } else if (held.from) {
      if (held.busy || [...all].every((t) => t.version === 0 || current(t))) continue;
      held.busy = true;
      decode(...held.from).then((b) => { source.data = b; for (const t of all) if (!current(t)) t.needsUpdate = true; });
    } else if (held && origin.has(held) && [...all].every((t) => t.version > 0 && current(t))) {
      source.data = { width: held.width, height: held.height, complete: false, from: origin.get(held) };
      // An address of its own is unpacked by the browser the other way up.
      const [one] = all; if (source.data.from.length < 2) source.data.from = [source.data.from[0], { imageOrientation: one.flipY ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" }];
      held.close?.();
    }
  }
}
// For stacks of pictures and still shapes that nothing reads again.
export const drop = (texture) => { if (light) texture.onUpdate = () => { texture.onUpdate = null; texture.image.data = null; }; return texture; };
export const spend = (g) => { if (light) for (const a of [...Object.values(g.attributes), g.index]) a?.onUpload(function () { if (!g.boundingSphere) g.computeBoundingSphere(); g.computeBoundingSphere = () => {}; this.array = new this.array.constructor(0); }); return g; };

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
export const emptied = (gltf) => { if (light) setTimeout(() => { for (const e of Object.values(gltf.parser.extensions)) if (e?.body) e.body = null; gltf.parser.cache.removeAll(); }, 12000); return gltf; };
if (light) {
  const { parse, load } = GLTFLoader.prototype;
  GLTFLoader.prototype.load = function (url, ...rest) { return load.call(this, lighter(url), ...rest); };
  GLTFLoader.prototype.parse = function (data, path, done, fail) { if (!this.ktx2Loader) this.setKTX2Loader(pressing); if (!this.meshoptDecoder) this.setMeshoptDecoder(MeshoptDecoder); return parse.call(this, data, path, (g) => { emptied(g); done(g); }, fail); };
}

// In the forest the mist hides everything beyond a certain distance. A phone is not made to draw
// what is lost in it: trees, rocks and growth, that is, for the land itself still shows as mist.
export const haze = { far: Infinity };
// The sun looks straight, without perspective, and what throws a shadow is still wanted.
const { Frustum } = T, look = Frustum.prototype.setFromProjectionMatrix;
Frustum.prototype.setFromProjectionMatrix = function (m, ...more) { const e = m.elements; this.eye = Math.abs(e[3]) + Math.abs(e[7]) + Math.abs(e[11]) > 0.5; return look.call(this, m, ...more); };
if (light) {
  const usual = Frustum.prototype.intersectsObject, ball = new T.Sphere();
  Frustum.prototype.intersectsObject = function (o) {
    if (!usual.call(this, o)) return false;
    if (!o.isInstancedMesh || !this.eye || haze.far > 1000 || !o.boundingSphere) return true;
    ball.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
    return ball.center.distanceTo(haze.eye) - ball.radius < haze.far;
  };
}
