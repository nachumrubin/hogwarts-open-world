// Levels of detail for tools/cast.py: node tools/lods.mjs FOLDER TRIANGLES...
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier as simplify } from "meshoptimizer";
const [folder, ...wants] = process.argv.slice(2), get = (n, A) => { const b = readFileSync(`${folder}/${n}`); return new A(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
await simplify.ready;
const P = get("p", Float32Array), A = get("a", Float32Array), F = get("i", Uint32Array);
// A number with a "p" after it may also close up the seams.
wants.forEach((asked, i) => {
  const want = Math.min(parseInt(asked), F.length / 3), free = /[pqs]$/.test(asked), true_ = /q$/.test(asked); // and with a "q", keeps its picture straight; with an "s" only the shape counts
  let kept = simplify.simplifyWithAttributes(F, P, 3, A, 5, /s$/.test(asked) ? [0.05, 0.05, 0.05, 0, 0] : true_ ? [0.6, 0.6, 0.6, 40, 40] : free ? [0.3, 0.3, 0.3, 4, 4] : [0.2, 0.2, 0.2, 0.8, 0.8], null, want * 3, 1, free ? ["Permissive"] : [])[0];
  // Seams between patches of the picture can hold it back. What is only seen from afar can do without them.
  if (want <= 1100 && kept.length > want * 3.6) kept = simplify.simplifySloppy(F, P, 3, null, want * 3, 1)[0];
  writeFileSync(`${folder}/o${i}`, new Uint8Array(kept.buffer, kept.byteOffset, kept.byteLength));
});
