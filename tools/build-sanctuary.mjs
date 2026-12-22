// Packs the CC0 Poly Haven models used by the unicorn sanctuary into one GLB.
//
//   node tools/build-sanctuary.mjs /path/to/polyhaven src/assets/sanctuary/sanctuary.glb
//
// The source folder holds one folder per model, each with the 1k glTF download,
// plus bark/ with jolcham_oak_bark_01 as Diffuse.jpg and nor_gl.jpg. Python 3 with
// Pillow converts the textures.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { MeshoptSimplifier } from "meshoptimizer";
await MeshoptSimplifier.ready;
const [source, output] = process.argv.slice(2);
if (!source || !output) throw Error("Give the Poly Haven folder and the output GLB");

let seed = 90210;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

function open(name) {
  const file = join(source, name, name + ".gltf");
  const json = JSON.parse(readFileSync(file, "utf8"));
  const buffers = json.buffers.map((b) => readFileSync(join(dirname(file), b.uri)));
  const read = (index) => {
    const a = json.accessors[index], v = json.bufferViews[a.bufferView];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const Type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
    if (v.byteStride && v.byteStride !== size * Type.BYTES_PER_ELEMENT) throw Error("Interleaved");
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const bytes = buffers[v.buffer].subarray(start, start + a.count * size * Type.BYTES_PER_ELEMENT);
    return new Type(Uint8Array.from(bytes).buffer);
  };
  const part = (p) => ({
    position: read(p.attributes.POSITION),
    normal: read(p.attributes.NORMAL),
    uv: read(p.attributes.TEXCOORD_0),
    index: Uint32Array.from(read(p.indices)),
  });
  return {
    json,
    parts: json.meshes.map((m) => m.primitives.map(part)),
    image: (kind) => {
      const found = json.images.find((i) => i.uri.includes(kind));
      return join(dirname(file), found.uri);
    },
  };
}
function compact({ position, normal, uv, index }) {
  const map = new Map(), out = { position: [], normal: [], uv: [], index: [] };
  for (const v of index) {
    if (!map.has(v)) {
      map.set(v, map.size);
      out.position.push(...position.subarray(v * 3, v * 3 + 3));
      out.normal.push(...normal.subarray(v * 3, v * 3 + 3));
      out.uv.push(...uv.subarray(v * 2, v * 2 + 2));
    }
    out.index.push(map.get(v));
  }
  return out;
}
function simplify(part, triangles, error = 1) {
  if (part.index.length <= triangles * 3) return compact(part);
  const count = part.position.length / 3, surface = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) {
    surface.set(part.normal.subarray(i * 3, i * 3 + 3), i * 5);
    surface.set(part.uv.subarray(i * 2, i * 2 + 2), i * 5 + 3);
  }
  const [index] = MeshoptSimplifier.simplifyWithAttributes(
    part.index, part.position, 3, surface, 5, [0.05, 0.05, 0.05, 0.2, 0.2], null,
    triangles * 3, error, ["Permissive", "Prune"]);
  return compact({ ...part, index });
}
// Groups triangles that share a position.
function islands({ position, index }) {
  const same = MeshoptSimplifier.generatePositionRemap(position, 3);
  const root = Uint32Array.from(same);
  const find = (v) => {
    while (root[v] !== v) v = root[v] = root[root[v]];
    return v;
  };
  for (let i = 0; i < index.length; i += 3) {
    const a = find(index[i]);
    root[find(index[i + 1])] = a;
    root[find(index[i + 2])] = a;
  }
  const groups = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const k = find(index[i]);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(index[i], index[i + 1], index[i + 2]);
  }
  return [...groups.values()];
}
const merge = (parts) => {
  const out = { position: [], normal: [], uv: [], index: [] };
  for (const p of parts) {
    const base = out.position.length / 3;
    for (const k of ["position", "normal", "uv"]) for (const v of p[k]) out[k].push(v);
    for (const v of p.index) out.index.push(v + base);
  }
  return out;
};

const meshes = [];
const put = (name, material, part) => {
  meshes.push({ name, material, ...part });
  console.log(name.padEnd(18), part.index.length / 3, "triangles");
};

// The tree. Its leaves become flat cards: fewer and larger at each level.
{
  const tree = open("jacaranda_tree");
  const [branches, trunk, leaves] = tree.parts[0];
  const extent = (list, p) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const v of list) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p[v * 3 + k]);
      hi[k] = Math.max(hi[k], p[v * 3 + k]);
    }
    return Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  };
  const limbs = islands(branches).map((g) => [extent(g, branches.position), g])
    .sort((a, b) => b[0] - a[0]);
  const fronds = islands(leaves).filter((g) => g.length > 30);
  console.log(limbs.length, "limbs,", fronds.length, "fronds");
  const cards = [];
  for (const g of fronds) {
    if (cards.length > 14000) break;
    if (rand() > 16000 / fronds.length) continue;
    // Fit position = o + u*U + v*V to recover the plane of the frond.
    const M = [0, 0, 0, 0, 0, 0], R = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const box = [1, 1, 0, 0], ids = [...new Set(g)];
    for (const i of ids) {
      const u = leaves.uv[i * 2], v = leaves.uv[i * 2 + 1];
      box[0] = Math.min(box[0], u); box[1] = Math.min(box[1], v);
      box[2] = Math.max(box[2], u); box[3] = Math.max(box[3], v);
      M[0] += 1; M[1] += u; M[2] += v; M[3] += u * u; M[4] += u * v; M[5] += v * v;
      for (let k = 0; k < 3; k++) {
        const p = leaves.position[i * 3 + k];
        R[k] += p; R[3 + k] += p * u; R[6 + k] += p * v;
      }
    }
    const [a, b, c, d, e, f] = M;
    const det = a * (d * f - e * e) - b * (b * f - c * e) + c * (b * e - c * d);
    if (Math.abs(det) < 1e-9) continue;
    const inverse = [
      [d * f - e * e, c * e - b * f, b * e - c * d],
      [c * e - b * f, a * f - c * c, b * c - a * e],
      [b * e - c * d, b * c - a * e, a * d - b * b],
    ].map((row) => row.map((v) => v / det));
    const [O, U, V] = inverse.map((row) =>
      [0, 1, 2].map((k) => row[0] * R[k] + row[1] * R[3 + k] + row[2] * R[6 + k]));
    const at = (u, v) => O.map((o, k) => o + u * U[k] + v * V[k]);
    const area = (box[2] - box[0]) * (box[3] - box[1]);
    if (area < 0.02 || area > 0.4) continue;
    cards.push({ box, corners: [
      at(box[0], box[1]), at(box[2], box[1]), at(box[2], box[3]), at(box[0], box[3])] });
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  const center = [0, 0, 0];
  for (const c of cards) for (const p of c.corners) for (let k = 0; k < 3; k++)
    center[k] += p[k] / cards.length / 4;
  center[1] -= 3;
  console.log(cards.length, "cards, crown centre", center.map((v) => v.toFixed(1)));
  const crown = (count, size) => merge(cards.slice(0, count).map(({ box, corners }) => {
    const mid = [0, 1, 2].map((k) => corners.reduce((s, p) => s + p[k] / 4, 0));
    // Tilt each card about its stem so the crown is not a stack of flat layers.
    const [p0, p1] = corners, stem = p1.map((v, k) => v - p0[k]);
    const reach = Math.hypot(...stem) || 1, axis = stem.map((v) => v / reach);
    const angle = (rand() - 0.5) * 2.2, c0 = Math.cos(angle), s0 = Math.sin(angle);
    const position = corners.flatMap((p) => {
      const r = p.map((v, k) => (v - mid[k]) * size);
      const along = (1 - c0) * r.reduce((sum, v, k) => sum + v * axis[k], 0);
      return [0, 1, 2].map((k) => mid[k] + r[k] * c0 + axis[k] * along +
        s0 * (axis[(k + 1) % 3] * r[(k + 2) % 3] - axis[(k + 2) % 3] * r[(k + 1) % 3]));
    });
    // Shade the crown as one rounded mass instead of thousands of flat cards.
    const normal = corners.flatMap((_, i) => {
      const n = [0, 1, 2].map((k) => position[i * 3 + k] - center[k]);
      const l = Math.hypot(...n);
      return n.map((v) => v / l);
    });
    const [a, b, c, d] = box;
    return { position, normal, uv: [a, b, c, b, c, d, a, d], index: [0, 1, 2, 0, 2, 3] };
  }));
  for (const [level, wood, sticks, count, size] of [
    [0, 3600, 5200, 6400, 3.1], [1, 1000, 1300, 2300, 4.7], [2, 220, 260, 700, 8]]) {
    const kept = limbs.slice(0, [900, 300, 60][level]).flatMap(([, g]) => g);
    put("tree" + level + "_trunk", "trunk", simplify(trunk, wood));
    put("tree" + level + "_limbs", "limbs",
      simplify({ ...branches, index: Uint32Array.from(kept) }, sticks));
    put("tree" + level + "_leaves", "leaves", crown(count, size));
  }
}
for (const [name, budget] of [["fern_02", 700], ["shrub_sorrel_01", 420]]) {
  const model = open(name);
  model.parts.forEach(([part], i) => put(name + "_" + i, name, simplify(part, budget, 0.2)));
}
for (const [name, budget] of [
  ["rock_moss_set_01", 900], ["rock_moss_set_02", 700], ["rock_face_01", 3200], ["rock_face_02", 3600]]) {
  const model = open(name);
  model.parts.forEach(([part], i) => put(name + "_" + i, name, simplify(part, budget)));
}

const work = mkdtempSync(join(tmpdir(), "sanctuary-"));
// Background pixels outside the leaves are black. Turn them into alpha and
// spread the leaf colour outward so the edges stay clean.
const convert = `
import sys
from PIL import Image, ImageFilter
mode, src, dst, size = sys.argv[1:5]
im = Image.open(src).convert("RGB").resize((int(size),) * 2, Image.LANCZOS)
if mode == "cut":
    alpha = im.convert("L").point(lambda v: 255 if v > 22 else max(0, (v - 10) * 21))
    out = im.convert("RGBA"); out.putalpha(alpha)
    base = Image.new("RGBA", im.size, (92, 104, 58, 255))
    for r in (24, 8, 3):
        base.alpha_composite(out.filter(ImageFilter.GaussianBlur(r)))
    base.alpha_composite(out)
    rgb = base.convert("RGB"); rgb.putalpha(alpha); im = rgb
im.save(dst, "WEBP", quality=84, method=6, exact=True)
`;
const images = [], materials = [], textures = [];
const texture = (mode, file, size) => {
  const out = join(work, images.length + ".webp");
  execFileSync("python3", ["-I", "-c", convert, mode, file, out, String(size)]);
  images.push(readFileSync(out));
  textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source: images.length - 1 } } });
  return { index: textures.length - 1 };
};
const material = (name, diffuse, normal, cut, size = 1024) => materials.push({
  name,
  pbrMetallicRoughness: {
    baseColorTexture: texture(cut ? "cut" : "plain", diffuse, size),
    metallicFactor: 0, roughnessFactor: 1,
  },
  ...(normal && { normalTexture: texture("plain", normal, size) }),
  ...(cut && { alphaMode: "MASK", alphaCutoff: 0.4, doubleSided: true }),
});
const jacaranda = open("jacaranda_tree");
material("trunk", jacaranda.image("trunk_diff"), jacaranda.image("trunk_nor"));
material("limbs", jacaranda.image("branches_diff"), null, false, 512);
material("leaves", jacaranda.image("leaves_diff"), null, true);
for (const name of ["fern_02", "shrub_sorrel_01"])
  material(name, open(name).image("_diff"), null, true, 512);
for (const name of ["rock_moss_set_01", "rock_moss_set_02", "rock_face_01", "rock_face_02"])
  material(name, open(name).image("_diff"), open(name).image("_nor"));
material("bark", join(source, "bark/Diffuse.jpg"), join(source, "bark/nor_gl.jpg"));
rmSync(work, { recursive: true });

const chunks = [], bufferViews = [], accessors = [];
let length = 0;
const view = (bytes) => {
  bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length });
  const pad = (4 - (bytes.length % 4)) % 4;
  chunks.push(bytes, Buffer.alloc(pad));
  length += bytes.length + pad;
  return bufferViews.length - 1;
};
const accessor = (array, type, size, extra = {}) => {
  accessors.push({
    bufferView: view(Buffer.from(array.buffer)), type, count: array.length / size,
    componentType: { Float32Array: 5126, Uint16Array: 5123, Uint32Array: 5125, Int8Array: 5120 }[array.constructor.name],
    ...extra,
  });
  return accessors.length - 1;
};
const json = {
  asset: { version: "2.0", generator: "build-sanctuary", copyright: "CC0 1.0, Poly Haven" },
  extensionsUsed: ["EXT_texture_webp"], extensionsRequired: ["EXT_texture_webp"],
  scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }],
  nodes: meshes.map((m, i) => ({ name: m.name, mesh: i })),
  meshes: meshes.map((m) => {
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    m.position.forEach((v, i) => {
      min[i % 3] = Math.min(min[i % 3], Math.fround(v));
      max[i % 3] = Math.max(max[i % 3], Math.fround(v));
    });
    const Index = m.position.length / 3 > 65535 ? Uint32Array : Uint16Array;
    return { name: m.name, primitives: [{
      attributes: {
        POSITION: accessor(Float32Array.from(m.position), "VEC3", 3, { min, max }),
        NORMAL: accessor(Float32Array.from(m.normal), "VEC3", 3),
        TEXCOORD_0: accessor(Float32Array.from(m.uv), "VEC2", 2),
      },
      indices: accessor(Index.from(m.index), "SCALAR", 1),
      material: materials.findIndex((x) => x.name === m.material),
    }] };
  }),
  materials, textures, samplers: [{ wrapS: 10497, wrapT: 10497, magFilter: 9729, minFilter: 9987 }],
  images: images.map((bytes) => ({ mimeType: "image/webp", bufferView: view(bytes) })),
  bufferViews, accessors, buffers: [{ byteLength: 0 }],
};
json.buffers[0].byteLength = length;
let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
const head = Buffer.alloc(20), bin = Buffer.alloc(8);
head.write("glTF"); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + length, 8);
head.writeUInt32LE(text.length, 12); head.write("JSON", 16);
bin.writeUInt32LE(length, 0); bin.write("BIN\0", 4);
writeFileSync(output, Buffer.concat([head, text, bin, ...chunks]));
console.log(output, ((28 + text.length + length) / 1e6).toFixed(2), "MB");
