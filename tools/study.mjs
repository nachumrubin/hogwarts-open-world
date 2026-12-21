// Standalone turntable with embedded animated GLBs for review without a dev server.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
if (process.argv.includes("--assets")) {
  await import("./lab/build.mjs");
} else {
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
  const resources = Object.fromEntries(
    Object.keys(species).map((id) => [
      id,
      readFileSync("public/creatures/" + id + ".glb.gz").toString("base64"),
    ]),
  );
  const { outputFiles } = await build({
    entryPoints: ["tools/turntable.js"],
    loader: { ".png": "dataurl" },
    format: "iife",
    bundle: true,
    write: false,
    minify: true,
  });
  const template = readFileSync("tools/study.html", "utf8")
    .replace("/* styles */", readFileSync("tools/study.css", "utf8"))
    .replace(
      "<!-- species -->",
      Object.entries(species)
        .map(([id, n]) => '<option value="' + id + '">' + n + "</option>")
        .join(""),
    );
  writeFileSync(
    process.env.VIEWER_OUTPUT || "Creature-Viewer.html",
    `${template}
<script>globalThis.assets=${JSON.stringify(resources)};${outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>
<!-- ${readFileSync("public/licenses/three.txt", "utf8")} --></html>`,
  );
}
