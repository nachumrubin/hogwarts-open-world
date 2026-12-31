// Bakes the owner's animated GLBs into light files the game can draw in flocks.
//   node tools/menagerie.mjs <folder of GLBs> [animal ...]
// Each output holds up to three detail levels, one texture atlas and the bone
// matrices of every frame. src/world/Flock.js plays them back on the GPU.
import { chromium } from "playwright-core";
import { build } from "esbuild";
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const [folder, ...only] = process.argv.slice(2);
// size: metres along `measure` (x, y or z). face: turn that brings the nose to +Z.
const animals = {
  butterfly: { file: "butterfly.glb", size: 0.13, measure: "x", face: -90, base: "middle", tris: [2400, 420], atlas: 512,
    clips: { Fly: [0, 30], Rest: [3, 10] } },
  rabbit: { file: "rabbit.glb", size: 0.46, measure: "z", face: 0, base: "ground", tris: [7000, 1700, 420], atlas: 1024,
    clips: { Idle: [0, 12], Hop: [1, 30] } },
  bat: { file: "bat.glb", size: 0.62, measure: "x", face: -90, base: "middle", tris: [2600, 620], atlas: 512, clips: { Fly: [0, 26] } },
  goose: { file: "goose.glb", size: 0.86, measure: "z", face: 0, base: "ground", tris: [8000, 2000, 520], atlas: 1024,
    clips: { Idle: [0, 12], Graze: [1, 14], Fly: [2, 24, 0.2] } },
  roach: { file: "fish.glb", size: 0.5, measure: "z", face: 45, base: "middle", tris: [534, 180], atlas: 512, clips: { Swim: [0, 20] } },
  turtle: { file: "turtle.glb", size: 1.3, measure: "z", face: 180, base: "middle", tris: [6800, 1600], atlas: 1024, normal: true, clips: { Swim: [0, 14] } },
  lanternjaw: { file: "alien.glb", size: 2.6, measure: "z", face: 0, base: "middle", tris: [15000, 3600], atlas: 1024, normal: true, clips: { Swim: [0, 14] } },
  dragon: { file: "dragon.glb", size: 13.5, measure: "z", face: 0, base: "ground", tris: [30000, 9000], atlas: 2048, normal: true, skip: "Plane", exact: true, bones: true, dim: true, gait: true,
    clips: { Idle: [0, 12] } },
  // Made ready by tools/hound.py.
  hound: { file: "hound.glb", size: 1.36, measure: "y", face: 0, base: "ground", tris: [14000, 3600, 900], atlas: 1024,
    clips: { Stand: [0, 12], Walk: [1, 32], Lie: [2, 8], Doze: [3, 7], Sit: [4, 10] } },
  // Painted and given bones by tools/cerberus.py.
  cerberus: { file: "cerberus.glb", size: 4.1, measure: "y", face: 0, base: "ground", tris: [30000], atlas: 2048, // Where his eyes are, for the lids.
    spots: [[-.043, .468, .796], [.085, .468, .8], [-.425, .4154, .739], [-.33, .4261, .789], [.34, .4247, .7806], [.43, .417, .7373]],
    clips: { Stand: [0, 10], Snarl: [1, 24], Doze: [2, 6] } },
  // Given bones by tools/werewolf.py.
  werewolf: { file: "werewolf.glb", size: 2.15, measure: "y", face: 0, base: "ground", tris: [30000, 11000, 2600], atlas: 1024,
    clips: { Stand: [0, 10], Walk: [1, 30], Run: [2, 40], Howl: [3, 14], Snarl: [4, 24] } },
  // These two take most of their movements from tools/motions.js.
  cat: { file: "cat.glb", size: 0.4, measure: "y", face: -90, base: "ground", tris: [7300, 2200, 620], atlas: 1024, motion: "cat", skip: "Object_16", // Its whiskers, too fine to draw at this size.
    clips: { Stand: ["Stand", 8], Walk: ["Walk", 36], Trot: ["Trot", 56], Sit: ["Sit", 10], Wash: ["Wash", 14], Loaf: ["Loaf", 6], Doze: ["Doze", 6] } },
  dove: { file: "dove.glb", size: 0.36, measure: "z", face: 0, base: "ground", tris: [2462, 760, 260], atlas: 512, motion: "bird",
    clips: { Stand: ["Stand", 14], Peck: ["Peck", 24], Walk: ["Walk", 36], Fly: ["Fly", 32] } },
};
const page = `
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptSimplifier as simplify } from "meshoptimizer";
import { motions } from "./tools/motions.js";
const M4 = T.Matrix4, V3 = T.Vector3;
window.bake = async (name, spec) => {
  const gltf = await new GLTFLoader().loadAsync("/raw/" + spec.file), { scene, parser } = gltf;
  await simplify.ready;
  const meshes = [];
  scene.traverse((m) => m.isMesh && !(spec.skip && m.name.startsWith(spec.skip)) && meshes.push(m));
  // Sketchfab's older exports keep their colour in an extension three.js dropped.
  for (const m of meshes) {
    const at = parser.associations.get(m.material), old = parser.json.materials[at?.materials]?.extensions?.KHR_materials_pbrSpecularGlossiness;
    if (old?.diffuseTexture) m.material.map = await parser.getDependency("texture", old.diffuseTexture.index);
  }
  const mixer = new T.AnimationMixer(scene), made = spec.motion && motions(spec.motion, gltf);
  const lasting = (clip) => (made ? made.clips[clip].length : gltf.animations[clip].duration);
  const pose = (clip, time) => {
    if (made) return made.pose(clip, time);
    mixer.stopAllAction();
    mixer.clipAction(gltf.animations[clip]).reset().play();
    mixer.setTime(time);
    scene.updateMatrixWorld(true);
  };
  // Every bone that carries weight, plus one stand-in for each rigid mesh.
  const bones = [], index = new Map();
  const slot = (key, matrix, node) => { if (!index.has(key)) { index.set(key, bones.length); bones.push({ matrix, node }); } return index.get(key); };
  const parts = meshes.map((m, part) => {
    const g = m.geometry, n = g.attributes.position.count, joints = new Uint16Array(n * 4), weights = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      if (!m.isSkinnedMesh) { joints[i * 4] = slot(m.uuid, () => m.matrixWorld.clone(), m); weights[i * 4] = 1; continue; }
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        const w = g.attributes.skinWeight.getComponent(i, k);
        if (w < 0.004) continue;
        const b = g.attributes.skinIndex.getComponent(i, k), bone = m.skeleton.bones[b];
        joints[i * 4 + k] = slot(bone.uuid + part, () => new M4().multiplyMatrices(bone.matrixWorld, m.skeleton.boneInverses[b]).multiply(m.bindMatrix), bone);
        weights[i * 4 + k] = w;
        sum += w;
      }
      for (let k = 0; k < 4; k++) weights[i * 4 + k] /= sum || 1;
    }
    return { m, g, n, joints, weights, part };
  });
  if (bones.length > 255) throw Error("Too many bones: " + bones.length);
  const first = Object.values(spec.clips)[0][0];
  pose(first, 0);
  const point = new V3(), sum = new V3();
  const skinned = (p, i, mats) => {
    sum.set(0, 0, 0);
    for (let k = 0; k < 4; k++) if (p.weights[i * 4 + k]) sum.addScaledVector(point.fromBufferAttribute(p.g.attributes.position, i).applyMatrix4(mats[p.joints[i * 4 + k]]), p.weights[i * 4 + k]);
    return sum;
  };
  const extent = (mats) => { const b = new T.Box3(); for (const p of parts) for (let i = 0; i < p.n; i += 3) b.expandByPoint(skinned(p, i, mats)); return b; };
  // Turn, scale and seat the animal: nose to +Z, metres, feet or middle at zero.
  const now = () => bones.map((b) => b.matrix());
  let fit = new M4().makeRotationY(spec.face * Math.PI / 180);
  let box = extent(now().map((m) => m.premultiply(fit)));
  // Wings may start folded, so measure over the first clip.
  if (spec.measure === "x") for (let k = 1; k < 12; k++) { pose(first, lasting(first) * k / 12); const b = extent(now().map((m) => m.premultiply(fit))); if (b.max.x - b.min.x > box.max.x - box.min.x) box = b; }
  pose(first, 0);
  const s = spec.size / (box.max[spec.measure] - box.min[spec.measure]);
  fit = new M4().makeScale(s, s, s).multiply(fit);
  box = extent(now().map((m) => m.premultiply(fit)));
  const c = box.getCenter(new V3());
  fit = new M4().makeTranslation(-c.x, spec.base === "ground" ? -box.min.y : -c.y, -c.z).multiply(fit);
  // Rest coordinates: one fixed matrix for each mesh, so skinning stays exact.
  const start = now().map((m) => m.premultiply(fit)), rest = parts.map((p) => start[p.joints[0]].clone());
  const back = bones.map((_, b) => { const p = parts.find((q) => q.joints.some((j, i) => j === b && q.weights[i])); return rest[p.part].clone().invert(); });
  const clips = [], rows = [];
  for (const [clip, [at, fps, trim = 0]] of Object.entries(spec.clips)) {
    const length = lasting(at) * (trim || 1), count = Math.max(8, Math.round(length * fps));
    const middle = () => { const v = new V3(); bones.forEach((b) => v.add(new V3().setFromMatrixPosition(fit.clone().multiply(b.node.matrixWorld)))); return v.divideScalar(bones.length); };
    pose(at, 0); const a = middle(); pose(at, length * 0.9999); const drift = middle().sub(a);
    // Travelling clips run in place. The game moves the animal.
    if (drift.length() < 0.04 * spec.size) drift.set(0, 0, 0);
    let seat = null;
    clips.push({ name: clip, start: rows.length, count, length, speed: +(drift.length() / length).toFixed(3) });
    for (let f = 0; f < count; f++) {
      pose(at, length * f / count);
      const move = new M4().makeTranslation(-drift.x * f / count, -drift.y * f / count, -drift.z * f / count).multiply(fit);
      const mats = now().map((m) => m.premultiply(move));
      if (f === 0 && clips.length > 1 && spec.base === "ground") { const b = extent(mats); seat = clip === "Fly" ? -(b.min.y + b.max.y) / 2 : /Sit|Wash|Loaf|Doze/.test(clip) ? -b.min.y - 0.004 : 0; }
      if (seat) mats.forEach((m) => m.premultiply(new M4().makeTranslation(0, seat, 0)));
      rows.push(mats.map((m, b) => m.multiply(back[b])));
    }
  }
  if (spec.gait) gait({ bones, back, rows, clips, base: () => { pose(first, 0); return now().map((m) => m.premultiply(fit)); } });
  const wide = bones.length * 12, matrices = new Float32Array(rows.length * wide);
  rows.forEach((mats, f) => mats.forEach((m, b) => { const e = m.elements; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) matrices[f * wide + b * 12 + r * 4 + k] = e[k * 4 + r]; }));
  // One atlas for all materials. A single material keeps the full sheet.
  const maps = [], cells = parts.map((p) => {
    const mat = p.m.material, id = mat.map ?? mat.emissiveMap ? (mat.map ?? mat.emissiveMap).image : "#" + mat.color.getHexString();
    let k = maps.findIndex((q) => q.id === id);
    if (k < 0) { k = maps.length; maps.push({ id, mat }); }
    return k;
  });
  const grid = maps.length < 2 ? 1 : maps.length < 5 ? 2 : 3, sheet = async (key, quality) => {
    const cv = new OffscreenCanvas(spec.atlas, spec.atlas), x = cv.getContext("2d", { willReadFrequently: true }), u = spec.atlas / grid;
    maps.forEach(({ mat, id }, k) => {
      const X = k % grid * u, Y = Math.floor(k / grid) * u, im = mat[key]?.image ?? (key === "normalMap" ? meshes.find((m) => m.material.map?.image === id && m.material[key])?.material[key].image : null);
      x.fillStyle = key === "map" ? "#" + mat.color.getHexString() : key === "emissiveMap" ? "#000" : "#8080ff";
      x.fillRect(X, Y, u, u);
      if (im) { if (key === "map") x.clearRect(X, Y, u, u); x.drawImage(im, X, Y, u, u); }
    });
    let clear = 0;
    const d = x.getImageData(0, 0, spec.atlas, spec.atlas).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++;
    return { clear: clear / (d.length / 4), bytes: new Uint8Array(await (await cv.convertToBlob({ type: "image/webp", quality })).arrayBuffer()) };
  };
  const colour = await sheet("map", 0.88), bump = spec.normal ? await sheet("normalMap", 0.86) : null, glow = !spec.dim && maps.some(({ mat }) => mat.emissiveMap) ? await sheet("emissiveMap", 0.86) : null;
  // Merge, then weld what decimation should treat as one surface.
  const total = parts.reduce((a, p) => a + p.n, 0);
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), U = new Float32Array(total * 2), J = new Uint8Array(total * 4), W = new Float32Array(total * 4), K = new Float32Array(total), I = [];
  let o = 0;
  for (const p of parts) {
    const nm = new T.Matrix3().getNormalMatrix(rest[p.part]), cell = cells[p.part];
    for (let i = 0; i < p.n; i++) {
      point.fromBufferAttribute(p.g.attributes.position, i).applyMatrix4(rest[p.part]).toArray(P, (o + i) * 3);
      point.fromBufferAttribute(p.g.attributes.normal, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3);
      let u = 0.5, v = 0.5;
      if ((p.m.material.map || p.m.material.emissiveMap) && p.g.attributes.uv) { u = p.g.attributes.uv.getX(i); v = p.g.attributes.uv.getY(i); if (grid > 1) { u -= Math.floor(u === 1 ? 0 : u); v -= Math.floor(v === 1 ? 0 : v); } }
      const e = grid > 1 ? 0.004 : 0; 
      U[(o + i) * 2] = (cell % grid + e + u * (1 - 2 * e)) / grid; U[(o + i) * 2 + 1] = (Math.floor(cell / grid) + e + v * (1 - 2 * e)) / grid;
      for (let k = 0; k < 4; k++) { J[(o + i) * 4 + k] = p.joints[i * 4 + k]; W[(o + i) * 4 + k] = p.weights[i * 4 + k]; }
      K[o + i] = p.part;
    }
    const ix = p.g.index; for (let i = 0; i < (ix ? ix.count : p.n); i++) I.push(o + (ix ? ix.getX(i) : i));
    o += p.n;
  }
  const flip = rest[0].determinant() < 0;
  if (flip) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  const attrs = new Float32Array(total * 5);
  for (let i = 0; i < total; i++) { attrs.set(N.subarray(i * 3, i * 3 + 3), i * 5); attrs.set(U.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
  const levels = spec.tris.map((want) => {
    let idx = new Uint32Array(I);
    if (want * 3 < idx.length) idx = simplify.simplifyWithAttributes(idx, P, 3, attrs, 5, [0.25, 0.25, 0.25, 0.7, 0.7], null, want * 3, 1)[0];
    if (idx.length > want * 3 * 1.15) idx = simplify.simplifySloppy(idx, P, 3, null, want * 3, 1)[0];
    const map = new Map(), list = []; const f = idx.map((i) => { if (!map.has(i)) { map.set(i, list.length); list.push(i); } return map.get(i); });
    const take = (a, n, A) => { const r = new A(list.length * n); list.forEach((i, k) => { for (let q = 0; q < n; q++) r[k * n + q] = a[i * n + q]; }); return r; };
    return { n: list.length, count: f.length, data: [take(P, 3, Float32Array), take(N, 3, Float32Array), take(U, 2, Float32Array), take(W, 4, Float32Array), take(K, 1, Float32Array), new Uint32Array(f), take(J, 4, Uint8Array)] };
  });
  const half = spec.exact ? matrices : Uint16Array.from(matrices, (v) => T.DataUtils.toHalfFloat(v));
  const meta = { name, bones: bones.length, frames: rows.length, half: !spec.exact, clips, cut: colour.clear > 0.002, parts: parts.map((p) => p.m.material.name || p.m.name),
    credit: parser.json.asset.extras, levels: levels.map((l) => [l.n, l.count]), textures: [colour.bytes.length, bump?.bytes.length ?? 0, glow?.bytes.length ?? 0],
    stuff: maps.map(({ mat }) => [mat.name, mat.color.getHexString(), !!mat.map, mat.emissive?.getHexString(), !!mat.emissiveMap, mat.transparent, mat.alphaTest]) };
  if (spec.spots) meta.spots = spec.spots.map((v) => new V3(...v).applyMatrix4(rest[0]).toArray().map((c) => +c.toFixed(4)));
  if (spec.bones) meta.rig = bones.map((b) => { let up = b.node.parent, k = -1; const part = [...index.keys()][bones.indexOf(b)].slice(36);
    while (up && k < 0) { k = index.get(up.uuid + part) ?? -1; up = up.parent; }
    pose(first, 0); const at = new V3().setFromMatrixPosition(fit.clone().multiply(b.node.matrixWorld)); 
    return [b.node.name, k, ...at.applyMatrix4(rows[0][bones.indexOf(b)].clone().invert()).toArray().map((v) => +v.toFixed(4)), +part]; });
  const b0 = extent(start); meta.box = [...b0.min.toArray(), ...b0.max.toArray()].map((v) => +v.toFixed(3));
  const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), head = new TextEncoder().encode(JSON.stringify(meta)), pad = (b) => { const r = new Uint8Array(Math.ceil(b.length / 4) * 4); r.set(b); return r; };
  const text = new Uint8Array(Math.ceil(head.length / 4) * 4).fill(32); text.set(head);
  if (meta.stuff) delete meta.credit;
  const out = [bytes(new Uint32Array([text.length])), text, pad(bytes(half)), ...levels.flatMap((l) => l.data.map((d) => pad(bytes(d)))), pad(colour.bytes), ...[bump, glow].filter(Boolean).map((t) => pad(t.bytes))];
  const blob = new Blob(out), url = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
  return { meta: { ...meta, rig: meta.rig?.length }, data: url.slice(url.indexOf(",") + 1) };
};
// The dragon came with a standing clip only. Its walk and the folding of its
// wings are worked out here, as movements added to the first standing frame.
function gait({ bones, back, rows, clips, base }) {
  const stand = base(), up = (b, f) => { for (let n = b.node; n; n = n.parent) if (f(n.name)) return n.name; return ""; };
  const at = (name) => { const i = bones.findLastIndex((b) => b.node.name.startsWith(name)); if (i < 0) throw Error("No bone " + name); return new V3().setFromMatrixPosition(new M4().multiplyMatrices(FIT, bones[i].node.matrixWorld)); };
  const FIT = stand[0].clone().multiply(bones[0].matrix().invert()), smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const legs = ["L", "R"].flatMap((s, i) => [
    { s, front: false, phase: i * 0.5, names: ["Oberschenkel_", "lowerleg_", "back_food_"], shift: 0.12 },
    { s, front: true, phase: i * 0.5 + 0.25, names: ["upper_arm_", "ik_underarm_", "Hand_"], shift: -0.24 },
  ]).map((l) => ({ ...l, names: l.names.map((n) => n + l.s), j: l.names.map((n) => at(n + l.s)) }));
  const rays = ["L", "R"].flatMap((s) => [["w1_", "w2_", "w3_", [0.2, 0.42, -1]], ["w4_", "w5_", "w6_", [0.24, 0.16, -1]], ["w7_", "w8_", "w9_", [0.3, -0.16, -0.9]]].map(([a, b, c, d]) => {
    const root = at(a + s), tip = at(c + s), m = s === "L" ? 1 : -1;
    return { names: [a + s, b + s, c + s], root, turn: new T.Quaternion().setFromUnitVectors(tip.sub(root).normalize(), new V3(d[0] * m, d[1], d[2]).normalize()) };
  }));
  // Which moving part each bone belongs to.
  const owner = bones.map((b) => {
    for (const r of rays) if (r.names.some((n) => b.node.name.startsWith(n))) return { ray: r };
    for (const l of legs) for (const k of [2, 1, 0]) if (up(b, (n) => n.startsWith(l.names[k]))) return { leg: l, k };
    const tail = up(b, (n) => /tail_\\d/.test(n)).match(/tail_(\\d)/);
    return tail ? { tail: +tail[1] } : {};
  });
  const tailAt = [1, 2, 3].map((k) => at("tail_" + k)), hips = new V3(0, 2.3, 3.4);
  const about = (p, q) => new M4().makeTranslation(p.x, p.y, p.z).multiply(new M4().makeRotationFromQuaternion(q)).multiply(new M4().makeTranslation(-p.x, -p.y, -p.z));
  const spin = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "YXZ"));
  const frame = (d, n, p) => { const x = d.clone().normalize(), z = n.clone().normalize(), y = z.clone().cross(x); return new M4().makeBasis(x, y, z).setPosition(p); };
  const carry = (d0, n0, p0, d1, n1, p1) => frame(d1, n1, p1).multiply(frame(d0, n0, p0).invert());
  // fold: 0 spread, 1 shut. t: the walk's phase, or null to stand.
  function compose(fold, t) {
    const w = t === null ? 0 : 2 * Math.PI * t, go = t === null ? 0 : 1;
    const body = new M4().makeTranslation(go * 0.05 * Math.sin(w), go * (-0.13 + 0.04 * Math.cos(2 * w)), 0).multiply(about(hips, spin(go * 0.02 * Math.sin(2 * w + 0.6), go * 0.035 * Math.sin(w), go * 0.04 * Math.sin(w))));
    const parts = new Map();
    for (const l of legs) {
      const [H, K, A] = l.j, f = go ? (((t + l.phase) % 1) + 1) % 1 : 0, duty = 0.66, reach = 0.6;
      let z = 0, y = 0, tip = 0;
      if (go && f < duty) { z = reach - 2 * reach * f / duty; tip = 0.5 * smooth((f / duty - 0.72) / 0.28); y = tip * (l.front ? 0.1 : 0.34); }
      else if (go) { const q = (f - duty) / (1 - duty); z = -reach + 2 * reach * smooth(q); y = 0.34 * Math.sin(Math.PI * q) + 0.5 * (1 - smooth(q * 2)) * (l.front ? 0.1 : 0.34); tip = 0.5 * (1 - smooth(q * 1.4)); }
      const h = H.clone().applyMatrix4(body), a = A.clone().add(new V3(0, y, go * l.shift + z));
      const d0 = A.clone().sub(H), d1 = a.clone().sub(h), L1 = K.distanceTo(H), L2 = A.distanceTo(K), most = (L1 + L2) * 0.995;
      if (d1.length() > most) worst = Math.max(worst, d1.length() - most);
      const D = Math.min(d1.length(), most), n0 = d0.clone().cross(K.clone().sub(H)).normalize(), swing = new T.Quaternion().setFromUnitVectors(d0.clone().normalize(), d1.clone().normalize()), n1 = n0.clone().applyQuaternion(swing);
      const c = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), u = d1.clone().normalize(), v = n1.clone().cross(u);
      const k = h.clone().addScaledVector(u, L1 * c).addScaledVector(v, L1 * Math.sqrt(Math.max(0, 1 - c * c)));
      parts.set(l, [carry(K.clone().sub(H), n0, H, k.clone().sub(h), n1, h), carry(A.clone().sub(K), n0, K, a.clone().sub(k), n1, k),
        new M4().makeTranslation(a.x - A.x, a.y - A.y, a.z - A.z).multiply(about(A, spin(tip, 0, 0)))]);
    }
    const tails = [body.clone()];
    tailAt.forEach((p, i) => tails.push(tails[i].clone().multiply(about(p, spin(0, go * 0.09 * Math.sin(w - 0.9 * (i + 1)), 0)))));
    return bones.map((_, i) => {
      const o = owner[i];
      let D = body;
      if (o.leg) D = parts.get(o.leg)[o.k];
      else if (o.ray) D = body.clone().multiply(about(o.ray.root, new T.Quaternion().slerp(o.ray.turn, fold)));
      else if (o.tail) D = tails[Math.min(3, o.tail)];
      return D.clone().multiply(stand[i]).multiply(back[i]);
    });
  }
  let worst = 0;
  const add = (name, count, length, f) => { clips.push({ name, start: rows.length, count, length, speed: name === "Walk" ? 1.2 / 0.66 / length : 0 }); for (let i = 0; i < count; i++) rows.push(f(i, count)); };
  add("Fold", 34, 1.7, (i, n) => compose(smooth(i / (n - 1)), null));
  add("Walk", 40, 1.7, (i, n) => compose(1, i / n));
  window.reach = worst;
}
window.ready = 1;`;
const { outputFiles } = await build({ stdin: { contents: page, resolveDir: process.cwd() }, bundle: true, format: "esm", write: false });
const server = createServer((q, r) => {
  const raw = q.url.startsWith("/raw/") && join(folder, q.url.slice(5));
  if (q.url === "/") r.setHeader("content-type", "text/html").end("<script type=module src=/b.js></script>");
  else if (q.url === "/b.js") r.setHeader("content-type", "text/javascript").end(outputFiles[0].contents);
  else if (raw && existsSync(raw)) r.end(readFileSync(raw));
  else r.writeHead(404).end();
}).listen(0);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium", args: ["--no-sandbox"] });
try {
  const tab = await browser.newPage();
  tab.on("pageerror", (e) => console.log(e.stack));
  await tab.goto(`http://localhost:${server.address().port}/`);
  await tab.waitForFunction("window.ready");
  for (const [name, spec] of Object.entries(animals)) {
    if (only.length && !only.includes(name)) continue;
    const { meta, data } = await tab.evaluate(([n, s]) => bake(n, s), [name, spec]);
    const file = gzipSync(Buffer.from(data, "base64"), { level: 9 });
    writeFileSync(`public/creatures/${name}.flock.gz`, file);
    console.log(name, (file.length / 1e6).toFixed(2) + " MB", "bones", meta.bones, "frames", meta.frames, "levels", JSON.stringify(meta.levels), "cut", meta.cut, "box", meta.box.join(" "), JSON.stringify(meta.clips), JSON.stringify(meta.stuff), meta.textures.join());
  }
} finally {
  await browser.close();
  server.close();
}
