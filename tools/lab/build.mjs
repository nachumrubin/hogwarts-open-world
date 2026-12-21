import { build } from "esbuild";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";

const out = "dist-lab";
const species = {
  griff: "Hippogriff",
  unicorn: "Unicorn",
  night: "Thestral",
  centaur: "Centaur",
  twig: "Bowtruckle",
  owl: "Barn owl",
  mer: "Merperson",
  weaver: "Hairy spider",
  spider: "Wood spider",
};
const models = JSON.parse(
  await readFile("tools/lab/meshy/catalog.json", "utf8"),
);
const thumbnails = JSON.parse(await readFile("tools/lab/thumbs.json", "utf8"));
await Promise.all(
  ["models", "thumbs", "art"].map((dir) =>
    mkdir(out + "/" + dir, { recursive: true }),
  ),
);
const metadata = {
  assets: {},
  distances: {},
  labModels: {},
  labThumbs: {},
  labArt: {},
};
for (const id of Object.keys(species)) {
  metadata.assets[id] = "./models/" + id + ".glb.gz";
  metadata.distances[id] = "./models/" + id + ".lod.gz";
  await Promise.all(
    ["glb", "lod"].map((ext) =>
      cp(
        "public/creatures/" + id + "." + ext + ".gz",
        out + "/models/" + id + "." + ext + ".gz",
      ),
    ),
  );
}
Object.assign(
  models,
  JSON.parse(await readFile("public/quidditch/catalog.json", "utf8")),
);
for (const [slug, asset] of Object.entries(models)) {
  metadata.labModels["local-" + asset.task] = {
    ...asset,
    data: "./models/" + slug + ".glb",
  };
  await cp(
    (asset.sport ? "public/quidditch/" : "tools/lab/meshy/") + slug + ".glb",
    out + "/models/" + slug + ".glb",
  );
}
for (const [id, data] of Object.entries(thumbnails)) {
  if (!/^data:image\/jpeg;base64,/.test(data)) continue;
  metadata.labThumbs[id] = "./thumbs/" + id + ".jpg";
  await writeFile(
    out + "/thumbs/" + id + ".jpg",
    Buffer.from(data.split(",")[1], "base64"),
  );
}
for (const name of [
  "castle_brick_01",
  "castle_wall_slates",
  "roof_slates_02",
  "rock_face_03",
  "mossy_cobblestone",
  "forest_ground_04",
  "sparse_grass",
  "sky",
]) {
  metadata.labArt[name] = "./art/" + name + ".jpg";
  await cp("public/art/" + name + ".jpg", out + "/art/" + name + ".jpg");
}
await Promise.all([
  cp("public/licenses", out + "/licenses", { recursive: true }),
  writeFile(out + "/catalog.json", JSON.stringify(metadata)),
  writeFile(
    out + "/lab.css",
    (await readFile("tools/study.css", "utf8")) +
      "\n" +
      (await readFile("tools/lab/lab.css", "utf8")),
  ),
  writeFile(
    out + "/index.html",
    (await readFile("tools/study.html", "utf8"))
      .replace("Highlands • Creature Rig Lab", "Highlands • Asset Lab")
      .replace(
        "<style>/* styles */</style>",
        '<link rel="stylesheet" href="./lab.css"><link rel="icon" href="data:,">',
      )
      .replace(
        "<!-- species -->",
        Object.entries(species)
          .map(
            ([id, name]) => '<option value="' + id + '">' + name + "</option>",
          )
          .join(""),
      ) + '\n<script type="module" src="./start.js"></script></body></html>',
  ),
  writeFile(
    out + "/start.js",
    `try {
  const response = await fetch("./catalog.json");
  if (!response.ok) throw new Error("The asset catalog could not be loaded.");
  Object.assign(globalThis, await response.json(), { hostedLab: true });
  const pending = [];
  globalThis.queueLabArt = (path, loader) => {
    const texture = loader.load(transparentPixel);
    pending.push(() => loader.load(path, image => {
      texture.image = image.image;
      texture.needsUpdate = true;
      image.dispose();
    }));
    return texture;
  };
  const transparentPixel = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  globalThis.activateLabArt = () => {
    delete globalThis.queueLabArt;
    delete globalThis.activateLabArt;
    for (const load of pending.splice(0)) load();
  };
  await import("./lab.js");
} catch (error) {
  document.querySelector("output").textContent =
    "Asset Lab could not start. Check your connection and WebGL support, then reload.";
  console.error(error);
}
`,
  ),
]);
await build({
  entryPoints: ["tools/lab/app.js"],
  bundle: true,
  format: "esm",
  outfile: out + "/lab.js",
  minify: true,
  plugins: [
    {
      name: "lab-floor",
      setup(builder) {
        // The lab uses its own flat stage. World terrain is only used by game placements.
        builder.onResolve({ filter: /TerrainManager$/ }, () => ({
          path: "floor",
          namespace: "lab",
        }));
        builder.onLoad({ filter: /^floor$/, namespace: "lab" }, () => ({
          contents:
            "export const getHeightAt = () => 0; export const channel = () => 0;",
        }));
      },
    },
  ],
});
