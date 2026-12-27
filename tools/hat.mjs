// The witch's hat, slimmed for wearing: node tools/hat.mjs MODEL.glb public/people/hat.glb
// It is laid in metres with the middle of the brim's opening at the origin.
import { Document, NodeIO } from "@gltf-transform/core";
import { MeshoptSimplifier as simplify } from "meshoptimizer";
import sharp from "sharp";
const [source, target] = process.argv.slice(2), io = new NodeIO(), from = await io.read(source), SIZE = 0.235, WANT = 4500;
const prim = from.getRoot().listMeshes()[0].listPrimitives()[0], from_ = prim.getMaterial();
const P = Float32Array.from(prim.getAttribute("POSITION").getArray()), N = prim.getAttribute("NORMAL").getArray(), U = prim.getAttribute("TEXCOORD_0").getArray(), count = P.length / 3;
const index = Uint32Array.from(prim.getIndices()?.getArray() ?? Array.from({ length: count }, (_, i) => i)), look = new Float32Array(count * 5);
for (let i = 0; i < count; i++) { look.set(N.subarray(i * 3, i * 3 + 3), i * 5); look.set(U.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
await simplify.ready;
const [kept] = simplify.simplifyWithAttributes(index, P, 3, look, 5, [0.2, 0.2, 0.2, 0.8, 0.8], null, WANT * 3, 1), place = new Map();
const pick = Uint16Array.from(kept, (i) => { if (!place.has(i)) place.set(i, place.size); return place.get(i); }), own = [...place.keys()];
const p = new Float32Array(own.flatMap((i) => [P[i * 3] * SIZE, (P[i * 3 + 1] + 0.62) * SIZE, P[i * 3 + 2] * SIZE])), n = new Float32Array(own.flatMap((i) => [...N.subarray(i * 3, i * 3 + 3)])), u = new Float32Array(own.flatMap((i) => [...U.subarray(i * 2, i * 2 + 2)]));
const doc = new Document(), buffer = doc.createBuffer(), data = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const image = async (t, quality) => doc.createTexture().setMimeType("image/jpeg").setImage(await sharp(t.getImage()).resize(1024, 1024).jpeg({ quality }).toBuffer());
const material = doc.createMaterial("Hat").setDoubleSided(true).setMetallicFactor(0).setRoughnessFactor(0.95).setBaseColorTexture(await image(from_.getBaseColorTexture(), 84));
const mesh = doc.createMesh("Hat").addPrimitive(doc.createPrimitive().setMaterial(material).setIndices(data("SCALAR", pick)).setAttribute("POSITION", data("VEC3", p)).setAttribute("NORMAL", data("VEC3", n)).setAttribute("TEXCOORD_0", data("VEC2", u)));
doc.createScene().addChild(doc.createNode("Hat").setMesh(mesh));
await io.write(target, doc);
console.log("hat", kept.length / 3, "triangles");
