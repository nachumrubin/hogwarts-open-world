// Levels of detail for tools/cast.py: node tools/lods.mjs FOLDER TRIANGLES...
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier as simplify } from "meshoptimizer";
const [folder, ...wants] = process.argv.slice(2), get = (n, A) => { const b = readFileSync(`${folder}/${n}`); return new A(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
await simplify.ready;
const P = get("p", Float32Array), A = get("a", Float32Array), F = get("i", Uint32Array);
wants.forEach((want, i) => {
  const kept = simplify.simplifyWithAttributes(F, P, 3, A, 5, [0.2, 0.2, 0.2, 0.8, 0.8], null, want * 3, 1)[0];
  writeFileSync(`${folder}/o${i}`, new Uint8Array(kept.buffer, kept.byteOffset, kept.byteLength));
});
