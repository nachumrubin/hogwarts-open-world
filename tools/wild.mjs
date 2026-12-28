// Packs CC0 Poly Haven rocks and wild plants for the open country, each kind at
// several levels of detail, into one GLB of rocks and one of plants.
//
//   node tools/wild.mjs /path/to/polyhaven public/castle [SET]
//
// The source folder holds one folder per model with its 1k glTF download, and
// for plants the 1k alpha picture saved as alpha.png. Needs Python 3 with Pillow.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { MeshoptSimplifier } from "meshoptimizer";
await MeshoptSimplifier.ready;
const [source, output, only] = process.argv.slice(2);
// name: [model, which of its meshes (null: only one), triangles at each level]
const SETS = {
  "wild-rocks": {
    crag1: ["rock_face_01", 0, [3200, 900, 260]], crag2: ["rock_face_02", 0, [3400, 900, 260]],
    block1: ["namaqualand_boulder_02", 0, [2600, 700, 180]], block2: ["namaqualand_boulder_03", 0, [2600, 700, 180]], block3: ["namaqualand_boulder_04", 0, [2600, 700, 180]],
    round1: ["boulder_01", 0, [2200, 600, 150]],
    slab1: ["rock_moss_set_01", 0, [1100, 360, 110]], slab2: ["rock_moss_set_01", 1, [1100, 360, 110]], slab3: ["rock_moss_set_01", 4, [1300, 400, 120]],
    slab4: ["rock_moss_set_02", 0, [900, 300, 100]], slab5: ["rock_moss_set_02", 3, [900, 300, 100]], slab6: ["rock_moss_set_02", 6, [900, 300, 100]],
  },
  ukulele: { ukulele: ["Ukulele_01", 0, [2600, 700]] },
  "wild-plants": {
    fern1: ["fern_02", 0, [820, 260]], fern2: ["fern_02", 1, [820, 260]],
    nettle1: ["nettle_plant", 0, [1100, 300]], nettle2: ["nettle_plant", 4, [1300, 340]],
    weed1: ["weed_plant_02", 0, [900, 240]], weed2: ["weed_plant_02", 2, [800, 220]],
    dandelion2: ["dandelion_01", 4, [800, 220]],
    herb1: ["shrub_03", 0, [900, 260]], herb2: ["shrub_03", 2, [800, 240]],
    gorse1: ["wild_rooibos_bush", 1, [2400, 800, 280]], gorse2: ["wild_rooibos_bush", 2, [2000, 700, 260]],
  },
};
const SIZE = { rock_face_01: 1024, rock_face_02: 1024 };

function open(name) {
  const file = join(source, name, name + ".gltf"), json = JSON.parse(readFileSync(file, "utf8"));
  const buffers = json.buffers.map((b) => readFileSync(join(dirname(file), b.uri)));
  const read = (index) => {
    const a = json.accessors[index], v = json.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const Type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new Type(Uint8Array.from(buffers[v.buffer].subarray(start, start + a.count * size * Type.BYTES_PER_ELEMENT)).buffer);
  };
  const meshes = json.nodes.filter((n) => n.mesh !== undefined).map((n) => {
    const out = { position: [], normal: [], uv: [], index: [] };
    for (const p of json.meshes[n.mesh].primitives) {
      const base = out.position.length / 3;
      for (const [k, a] of [["position", "POSITION"], ["normal", "NORMAL"], ["uv", "TEXCOORD_0"]]) for (const v of read(p.attributes[a])) out[k].push(v);
      for (const v of read(p.indices)) out.index.push(v + base);
    }
    return { position: Float32Array.from(out.position), normal: Float32Array.from(out.normal), uv: Float32Array.from(out.uv), index: Uint32Array.from(out.index) };
  });
  const image = (kind) => { const found = json.images.find((i) => i.uri.includes(kind)); return found && join(dirname(file), found.uri); };
  return { meshes, image };
}
function compact({ position, normal, uv, index }) {
  const map = new Map(), out = { position: [], normal: [], uv: [], index: [] };
  for (const v of index) {
    if (!map.has(v)) { map.set(v, map.size); out.position.push(...position.subarray(v * 3, v * 3 + 3)); out.normal.push(...normal.subarray(v * 3, v * 3 + 3)); out.uv.push(...uv.subarray(v * 2, v * 2 + 2)); }
    out.index.push(map.get(v));
  }
  return out;
}
// A clump is made of many loose leaves. The plainer levels keep fewer of them, each a little larger.
function thinned(part, triangles) {
  const same = MeshoptSimplifier.generatePositionRemap(part.position, 3), root = Uint32Array.from(same);
  const find = (v) => { while (root[v] !== v) v = root[v] = root[root[v]]; return v; };
  const { index } = part;
  for (let i = 0; i < index.length; i += 3) { const a = find(index[i]); root[find(index[i + 1])] = a; root[find(index[i + 2])] = a; }
  const groups = new Map();
  for (let i = 0; i < index.length; i += 3) { const k = find(index[i]); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(index[i], index[i + 1], index[i + 2]); }
  const list = [...groups.values()], want = triangles * 3 * 1.6;
  if (list.length < 24 || index.length < want) return part;
  const keep = want / index.length, size = Math.min(1.7, 1 / Math.sqrt(keep)), position = Float32Array.from(part.position), chosen = [];
  list.forEach((g, i) => {
    if (((i * 0.618034) % 1) > keep) return;
    chosen.push(...g);
    const ids = [...new Set(g)], low = ids.reduce((a, b) => (part.position[a * 3 + 1] < part.position[b * 3 + 1] ? a : b));
    for (const v of ids) for (let k = 0; k < 3; k++) { const o = part.position[low * 3 + k]; position[v * 3 + k] = o + (part.position[v * 3 + k] - o) * size; }
  });
  return { ...part, position, index: Uint32Array.from(chosen) };
}
function simplify(whole, triangles, plant) {
  const part = plant ? thinned(whole, triangles) : whole;
  if (part.index.length <= triangles * 3) return compact(part);
  const count = part.position.length / 3, surface = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) { surface.set(part.normal.subarray(i * 3, i * 3 + 3), i * 5); surface.set(part.uv.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
  const [index] = MeshoptSimplifier.simplifyWithAttributes(part.index, part.position, 3, surface, 5, [0.05, 0.05, 0.05, 0.2, 0.2], null, triangles * 3, plant ? 0.25 : 1, ["Permissive", "Prune"]);
  return compact({ ...part, index });
}
const convert = `
import sys
from PIL import Image, ImageFilter, ImageChops
mode, src, dst, size, other = sys.argv[1:6]
s = (int(size),) * 2
im = Image.open(src).convert("RGB").resize(s, Image.LANCZOS)
if mode == "cut":
    alpha = Image.open(other).convert("L").resize(s, Image.LANCZOS)
    out = im.convert("RGBA"); out.putalpha(alpha)
    base = Image.new("RGBA", s, (84, 96, 52, 255))
    for r in (24, 8, 3): base.alpha_composite(out.filter(ImageFilter.GaussianBlur(r)))
    base.alpha_composite(out)
    im = base.convert("RGB"); im.putalpha(alpha)
elif other != "-":
    # The scan's own shading in its cracks goes into the colour.
    ao = Image.open(other).convert("RGB").split()[0].resize(s, Image.LANCZOS).point(lambda v: min(255, 60 + v * 200 // 255))
    im = ImageChops.multiply(im, Image.merge("RGB", (ao,) * 3))
im.save(dst, "WEBP", quality=80, method=6, exact=True)
`;
for (const [file, kinds] of Object.entries(SETS)) {
  if (only && only !== file) continue;
  const plants = file.endsWith("plants"), work = mkdtempSync(join(tmpdir(), "wild-")), images = [], materials = [], textures = [], meshes = [], models = new Map();
  const texture = (mode, src, size, other = "-") => {
    const out = join(work, images.length + ".webp");
    execFileSync("python3", ["-I", "-c", convert, mode, src, out, String(size), other]);
    images.push(readFileSync(out)); textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source: images.length - 1 } } });
    return { index: textures.length - 1 };
  };
  for (const [kind, [name, which, budgets]] of Object.entries(kinds)) {
    if (!models.has(name)) {
      const m = open(name), size = SIZE[name] ?? (plants ? 512 : 1024), alpha = join(source, name, "alpha.png"), ao = name.startsWith("rock_moss") ? undefined : m.image("_arm");
      materials.push({ name, pbrMetallicRoughness: { baseColorTexture: texture(plants ? "cut" : "plain", m.image("_diff"), size, plants ? alpha : ao), metallicFactor: 0, roughnessFactor: 1 },
        ...(plants ? { alphaMode: "MASK", alphaCutoff: 0.4, doubleSided: true } : { normalTexture: texture("plain", m.image("_nor"), 512) }) });
      models.set(name, m);
    }
    const whole = models.get(name).meshes[which];
    // Stood on its own middle, with its foot at nought.
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const v of new Set(whole.index)) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], whole.position[v * 3 + k]); hi[k] = Math.max(hi[k], whole.position[v * 3 + k]); }
    const mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], part = { ...whole, position: whole.position.map((v, i) => v - mid[i % 3]) };
    budgets.forEach((n, l) => { const m = simplify(part, n, plants); meshes.push({ name: kind + "_" + l, material: name, ...m }); if (!l || l === budgets.length - 1) console.log(kind, l, m.index.length / 3, l ? "" : hi.map((v, k) => (v - lo[k]).toFixed(2)).join(" x ")); });
  }
  rmSync(work, { recursive: true });
  const chunks = [], bufferViews = [], accessors = []; let length = 0;
  const view = (bytes) => { bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length }); const pad = (4 - (bytes.length % 4)) % 4; chunks.push(bytes, Buffer.alloc(pad)); length += bytes.length + pad; return bufferViews.length - 1; };
  const accessor = (array, type, size, extra = {}) => { accessors.push({ bufferView: view(Buffer.from(array.buffer)), type, count: array.length / size, componentType: { Float32Array: 5126, Uint16Array: 5123, Int8Array: 5120 }[array.constructor.name], ...extra }); return accessors.length - 1; };
  const json = {
    asset: { version: "2.0", generator: "tools/wild.mjs", copyright: "CC0 1.0, Poly Haven" }, extensionsUsed: ["EXT_texture_webp"], extensionsRequired: ["EXT_texture_webp"],
    scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }], nodes: meshes.map((m, i) => ({ name: m.name, mesh: i })),
    meshes: meshes.map((m) => {
      const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
      m.position.forEach((v, i) => { min[i % 3] = Math.min(min[i % 3], Math.fround(v)); max[i % 3] = Math.max(max[i % 3], Math.fround(v)); });
      return { name: m.name, primitives: [{ attributes: { POSITION: accessor(Float32Array.from(m.position), "VEC3", 3, { min, max }), NORMAL: accessor(Float32Array.from(m.normal), "VEC3", 3), TEXCOORD_0: accessor(Float32Array.from(m.uv), "VEC2", 2) }, indices: accessor(Uint16Array.from(m.index), "SCALAR", 1), material: materials.findIndex((x) => x.name === m.material) }] };
    }),
    materials, textures, samplers: [{ wrapS: 10497, wrapT: 10497, magFilter: 9729, minFilter: 9987 }], images: images.map((bytes) => ({ mimeType: "image/webp", bufferView: view(bytes) })), bufferViews, accessors, buffers: [{ byteLength: 0 }],
  };
  json.buffers[0].byteLength = length;
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20), bin = Buffer.alloc(8);
  head.write("glTF"); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + length, 8); head.writeUInt32LE(text.length, 12); head.write("JSON", 16); bin.writeUInt32LE(length, 0); bin.write("BIN\0", 4);
  writeFileSync(join(output, file + ".glb"), Buffer.concat([head, text, bin, ...chunks]));
  console.log(file, ((28 + text.length + length) / 1e6).toFixed(2), "MB");
}
