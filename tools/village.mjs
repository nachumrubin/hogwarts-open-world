// Packs the Hogsmeade kit: node tools/village.mjs KIT_DIR PICTURES_DIR public/village
// Run tools/village.py first for the pictures. Needs, beside the game's own packages:
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions sharp ktx2-encoder
// A fourth argument packs only the models whose names contain it.
// Each model gets four levels of detail, quantised and meshopt-packed, and one
// KTX2 picture that stays compressed on the graphics card.
import { readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { NodeIO, Document } from "@gltf-transform/core";
import { KHRTextureBasisu, KHRMeshQuantization, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { encodeToKTX2 } from "ktx2-encoder";
const [kit, pictures, out, only = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions([KHRTextureBasisu, KHRMeshQuantization, EXTMeshoptCompression])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const imageDecoder = async (buffer) => {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};
MeshoptSimplifier.useExperimentalFeatures = true;
// Shares of the triangles to keep, and the error allowed, as a part of the size.
const LEVELS = { building: [[1, 0], [0.34, 0.01], [0.15, 0.02], [0.05, 0.08]], prop: [[1, 0], [0.4, 0.02], [0.14, 0.08]] };
for (const file of readdirSync(kit).filter((f) => f.endsWith(".glb") && f.includes(only)).sort()) {
  const name = file.slice(3, -4), source = (await io.read(`${kit}/${file}`)).getRoot().listMeshes()[0].listPrimitives()[0];
  const get = (k) => source.getAttribute(k).getArray(), position = get("POSITION"), normal = get("NORMAL"), uv = get("TEXCOORD_0");
  let index = Uint32Array.from(source.getIndices().getArray());
  // The bridge came with a slab walling off each end of its deck: two large upright triangles.
  if (name === "stone_arch_bridge") index = index.filter((_, i) => {
    const [a, b, c] = [0, 1, 2].map((k) => index[i - (i % 3) + k] * 3), across = (k) => Math.max(position[a + k], position[b + k], position[c + k]) - Math.min(position[a + k], position[b + k], position[c + k]);
    return !(across(0) < 0.1 && across(1) > 1.5 && across(2) > 3);
  });
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const png = await sharp(`${pictures}/${name}.png`).png().toBuffer();
  const glass = !(await sharp(png).stats()).isOpaque;
  const ktx = await encodeToKTX2(new Uint8Array(png), { isUASTC: false, qualityLevel: 235, compressionLevel: 3, generateMipmap: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true, imageDecoder });
  const picture = doc.createTexture(name).setMimeType("image/ktx2").setImage(ktx);
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  const material = doc.createMaterial(name).setBaseColorTexture(picture).setRoughnessFactor(0.92).setMetallicFactor(0).setDoubleSided(true);
  const size = Math.max(...source.getAttribute("POSITION").getMax([]).map((v, i) => v - source.getAttribute("POSITION").getMin([])[i])), counts = [];
  // Whole metres divided by this fit a signed 16-bit range.
  const unit = Math.ceil(size) + 1;
  const attributes = new Float32Array((position.length / 3) * 5);
  for (let i = 0; i < position.length / 3; i++) attributes.set([normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
  for (const [level, [share, error]] of LEVELS[name.match(/shop$|inn|house|cottage|bridge/) ? "building" : "prop"].entries()) {
    // Permissive: the kit's seams would otherwise stop it long before the target.
    let kept = share === 1 ? index : MeshoptSimplifier.simplifyWithAttributes(index, position, 3, attributes, 5, [0.3, 0.3, 0.3, 0.6, 0.6], null, Math.floor((index.length * share) / 3) * 3, error, share < 0.3 ? ["Permissive"] : [])[0];
    kept = Uint32Array.from(kept);
    const [remap, count] = MeshoptEncoder.reorderMesh(kept, true, true);
    const P = new Int16Array(count * 4), N = new Int8Array(count * 4), U = new Uint16Array(count * 2);
    for (let i = 0; i < position.length / 3; i++) {
      const k = remap[i];
      if (k === 0xffffffff) continue;
      for (let c = 0; c < 3; c++) { P[k * 4 + c] = Math.round((position[i * 3 + c] / unit) * 32767); N[k * 4 + c] = Math.round(normal[i * 3 + c] * 127); }
      for (let c = 0; c < 2; c++) U[k * 2 + c] = Math.round(Math.min(1, Math.max(0, uv[i * 2 + c])) * 65535);
    }
    const three = (a, Type) => { const o = new Type(count * 3); for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = a[i * 4 + c]; return o; };
    const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setNormalized(true).setBuffer(buffer);
    const part = doc.createPrimitive().setMaterial(material)
      .setAttribute("POSITION", accessor("VEC3", three(P, Int16Array))).setAttribute("NORMAL", accessor("VEC3", three(N, Int8Array))).setAttribute("TEXCOORD_0", accessor("VEC2", U))
      .setIndices(doc.createAccessor().setType("SCALAR").setArray(count < 65536 ? Uint16Array.from(kept) : kept).setBuffer(buffer));
    counts.push(kept.length / 3);
    scene.addChild(doc.createNode(`lod${level}`).setMesh(doc.createMesh(`lod${level}`).addPrimitive(part)).setScale([unit, unit, unit]));
  }
  const glb = await io.writeBinary(doc);
  writeFileSync(`${out}/${name}.glb`, glb);
  console.log(name, glass ? "glass" : "", counts.join(" / "), "triangles,", Math.round(ktx.length / 1024), "KB picture,", Math.round(glb.length / 1024), "KB");
}
