// Packs the models for phones: node tools/phone.mjs [PART] [SHARE/OF]
// Needs, beside the game's own packages: npm i --no-save sharp ktx2-encoder
// Reads public/ and src/assets/, writes public/phone/ and src/phone.json. PART packs only the files whose
// path contains it, "art" the ground and walls; 2/4 the second quarter of them; "list" only writes the list.
// The pictures become KTX2, which stays compressed on the graphics chip: colours at full size, bumps
// at half. The shapes are packed without any loss. Computers go on using the originals.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { encodeToKTX2 } from "ktx2-encoder";
await MeshoptEncoder.ready;
const [part = "", share = "1/1"] = process.argv.slice(2), [one, of] = share.split("/").map(Number);
const under = (d) => readdirSync(d, { recursive: true }).map((f) => d + "/" + f).filter((f) => /\.glb(\.gz)?$/.test(f));
// The village has been packed this way from the start.
const files = [...under("public"), ...under("src/assets")].filter((f) => !/public\/(village|phone)\//.test(f));
const place = (f) => (f.startsWith("public/") ? f.slice(7) : "assets/" + f.split("/").pop());
// Their colours are changed on a canvas, which needs the picture itself.
const PLAIN = /quidditch\/rider/;
const decoded = async (b) => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
const four = (n) => Math.max(4, Math.round(n / 4) * 4);
async function press(bytes, bumps, over) {
  const { width, height, hasAlpha } = await sharp(bytes).metadata(), k = bumps && Math.max(width, height) >= 1000 ? 0.5 : 1;
  const clear = hasAlpha && !(await sharp(bytes).stats()).isOpaque; let p = sharp(bytes); if (!clear) p = p.removeAlpha(); if (over) p = p.flip();
  const W = four(width * k), H = four(height * k); if (W !== width || H !== height) p = p.resize(W, H, { kernel: "lanczos3", fit: "fill" });
  // The small kind smears faint colours into patches, which shows on grey stone.
  const how = bumps || over ? { isUASTC: true, uastcLDRQualityLevel: 2, enableRDO: true, rdoQualityLevel: over ? 8 : 1, needSupercompression: true } : { isUASTC: false, qualityLevel: 255, compressionLevel: 2 };
  return Buffer.from(await encodeToKTX2(new Uint8Array(await p.png({ compressionLevel: 1 }).toBuffer()), { ...how, generateMipmap: true, isPerceptual: !bumps, isNormalMap: bumps, isSetKTX2SRGBTransferFunc: !bumps, imageDecoder: decoded }));
}
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, MANY = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
async function pack(file) {
  const zip = file.endsWith(".gz"), b = zip ? gunzipSync(readFileSync(file)) : readFileSync(file), n = b.readUInt32LE(12), doc = JSON.parse(b.subarray(20, 20 + n)), body = b.subarray(28 + n);
  const view = (v) => body.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), out = []; let at = 0;
  const put = (x) => { const o = at; out.push(x); at += x.length; if (at % 4) { out.push(Buffer.alloc(4 - (at % 4))); at += 4 - (at % 4); } return o; };
  const source = (t) => t.extensions?.EXT_texture_webp?.source ?? t.source, bumps = new Set(), colours = new Set(), pictures = new Map();
  const look = (o) => { for (const [k, v] of Object.entries(o ?? {})) if (v && typeof v === "object") { if ("index" in v && /texture$/i.test(k)) (/normal|roughness|occlusion/i.test(k) ? bumps : colours).add(source(doc.textures[v.index])); look(v); } };
  (doc.materials ?? []).forEach(look);
  const plain = PLAIN.test(file);
  for (const [i, im] of (doc.images ?? []).entries()) if (!plain && (colours.has(i) || bumps.has(i))) pictures.set(im.bufferView, [i, await press(view(doc.bufferViews[im.bufferView]), !colours.has(i))]);
  const users = doc.bufferViews.map(() => []); for (const a of doc.accessors) if (a.bufferView !== undefined) users[a.bufferView].push(a);
  const index = new Set(doc.meshes?.flatMap((m) => m.primitives.map((p) => p.indices))), extra = new Set(); let whole = 0;
  doc.bufferViews = doc.bufferViews.map((v, i) => {
    if (pictures.has(i)) { const [k, x] = pictures.get(i); doc.images[k] = { ...doc.images[k], mimeType: "image/ktx2" }; return { buffer: 0, byteOffset: put(x), byteLength: x.length }; }
    const raw = view(v), sizes = new Set(users[i].map((a) => v.byteStride ?? SIZE[a.componentType] * MANY[a.type])), [stride] = sizes, isIndex = users[i].some((a) => index.has(doc.accessors.indexOf(a)));
    if (users[i].length && sizes.size === 1 && raw.length % stride === 0 && raw.length > 512) {
      const count = raw.length / stride; let x, mode;
      if (isIndex && (stride === 2 || stride === 4)) { x = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(raw), count, stride, "INDICES"); mode = "INDICES"; }
      else if (!isIndex && stride % 4 === 0 && stride <= 256) { x = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(raw), count, stride, "ATTRIBUTES"); mode = "ATTRIBUTES"; }
      if (x && x.length < raw.length * 0.95) {
        extra.add("EXT_meshopt_compression"); const o = whole; whole += Math.ceil(raw.length / 4) * 4;
        return { ...v, buffer: 1, byteOffset: o, byteLength: raw.length, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: put(Buffer.from(x)), byteLength: x.length, byteStride: stride, count, mode } } };
      }
    }
    return { ...v, buffer: 0, byteOffset: put(raw) };
  });
  if (pictures.size) {
    extra.add("KHR_texture_basisu"); const done = new Set([...pictures.values()].map(([i]) => i));
    doc.textures = doc.textures.map((t) => { const s = source(t); if (!done.has(s)) return t; const { source: _, extensions: __, ...rest } = t; return { ...rest, extensions: { KHR_texture_basisu: { source: s } } }; });
  }
  for (const k of ["extensionsUsed", "extensionsRequired"]) doc[k] = [...new Set([...(doc[k] ?? []).filter((e) => e !== "EXT_texture_webp" || JSON.stringify(doc.textures ?? []).includes("EXT_texture_webp")), ...extra])];
  for (const k of ["extensionsUsed", "extensionsRequired"]) if (!doc[k].length) delete doc[k];
  doc.buffers = [{ byteLength: at }]; if (whole) doc.buffers.push({ byteLength: whole, extensions: { EXT_meshopt_compression: { fallback: true } } });
  let head = Buffer.from(JSON.stringify(doc)); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
  const top = Buffer.alloc(20), mid = Buffer.alloc(8); top.write("glTF"); top.writeUInt32LE(2, 4); top.writeUInt32LE(28 + head.length + at, 8); top.writeUInt32LE(head.length, 12); top.write("JSON", 16); mid.writeUInt32LE(at, 0); mid.writeUInt32LE(0x004e4942, 4);
  const glb = Buffer.concat([top, head, mid, ...out]), to = "public/phone/" + place(file); mkdirSync(dirname(to), { recursive: true });
  const ready = zip ? gzipSync(glb, { level: 9 }) : glb; writeFileSync(to, ready);
  console.log(place(file), (statSync(file).size / 1024) | 0, "KB >", (ready.length / 1024) | 0, "KB", pictures.size, "pictures");
}
// Stone, wood, grass and paths, the other way up, as compressed pictures cannot be turned over later.
const ART = ["", "castle", "alley"].flatMap((d) => readdirSync("public/art/" + d).filter((f) => f.endsWith(".jpg") && !/_n\.jpg|bark|sky|^hill/.test(f)).map((f) => (d ? d + "/" : "") + f.slice(0, -4)));
if (part === "art") for (const k of ART.filter((_, i) => i % of === one - 1)) {
  const to = `public/phone/art/${k}.ktx2`, x = await press(readFileSync(`public/art/${k}.jpg`), false, true); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, x); console.log(k, (x.length / 1024) | 0, "KB");
} else if (part !== "list") for (const f of files.filter((f) => f.includes(part)).filter((_, i) => i % of === one - 1)) await pack(f);
writeFileSync("src/phone.json", JSON.stringify(readdirSync("public/phone", { recursive: true }).filter((f) => /\.(glb|gz|ktx2)$/.test(f)).sort()) + "\n");
