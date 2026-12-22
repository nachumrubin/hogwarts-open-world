// Usage: node tools/import-trees.mjs thestral file.glb [file.glb ...]
// Check the original export before copying anything into the game's asset tree.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const [habitat, ...files] = process.argv.slice(2);
if (!["thestral", "unicorn", "centaur"].includes(habitat) || !files.length)
  throw Error("Specify thestral, unicorn or centaur followed by the tree GLBs");
const folder = fileURLToPath(
  new URL("../src/assets/trees/" + habitat, import.meta.url),
);

function triangles(bytes) {
  if (
    bytes.toString("ascii", 0, 4) !== "glTF" ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length ||
    bytes.toString("ascii", 16, 20) !== "JSON"
  )
    throw Error("Expected a glTF 2.0 binary");
  const doc = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  if (
    [...doc.buffers, ...(doc.images || [])].some(
      (a) => a.uri && !a.uri.startsWith("data:"),
    )
  )
    throw Error("Textures and buffers must be embedded");
  if (doc.skins?.length) throw Error("Expected a static tree");
  // A single exported mesh can be used by multiple nodes, e.g. repeated limbs.
  const copies = doc.meshes.map(() => 0);
  for (const node of doc.nodes) {
    if (node.mesh == null) continue;
    const instances = node.extensions?.EXT_mesh_gpu_instancing;
    if (instances) throw Error("Bake GPU instances before importing");
    copies[node.mesh]++;
  }
  let total = 0;
  for (const [i, mesh] of doc.meshes.entries()) {
    for (const p of mesh.primitives) {
      const mode = p.mode ?? 4;
      const n = doc.accessors[p.indices ?? p.attributes.POSITION].count;
      if (
        ![4, 5, 6].includes(mode) ||
        !Number.isSafeInteger(n) ||
        n < 3 ||
        (mode === 4 && n % 3)
      )
        throw Error("Invalid triangle geometry");
      total += (mode === 4 ? n / 3 : n - 2) * Math.max(1, copies[i]);
    }
  }
  if (!total) throw Error("Empty tree");
  return total;
}

for (const file of files) {
  try {
    const bytes = readFileSync(file);
    const count = triangles(bytes);
    if (count >= 60000) {
      console.log("Skipped", file, count, "triangles");
      continue;
    }
    const name = basename(file)
      .replace(/\.glb$/i, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, name + ".glb"), bytes, { flag: "wx" });
    console.log("Imported", name, count, "triangles");
  } catch (error) {
    console.error(file, error.message);
    process.exitCode = 1;
  }
}
