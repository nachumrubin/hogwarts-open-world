// Package an already-built production bundle for direct use from a local file.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync("dist/" + f, "utf8");
const uri = (f, m) =>
  "data:" + m + ";base64," + readFileSync("dist/" + f).toString("base64");
const art = Object.fromEntries(
  readdirSync("dist/art", { recursive: true }).filter((f) => f.endsWith(".jpg")).map((f) => [f, uri("art/" + f, "image/jpeg")]),
);
const wildlife = Object.fromEntries(
  readdirSync("dist/creatures").map((f) => [
    f,
    uri("creatures/" + f, "application/octet-stream"),
  ]),
);
const sport = Object.fromEntries(
  readdirSync("dist/quidditch")
    .filter((f) => f.endsWith(".glb") && f !== "bat.glb")
    .map((f) => [f, uri("quidditch/" + f, "model/gltf-binary")]),
);
sport["student.glb"] = uri("player/student.glb", "model/gltf-binary");
sport["solids.json"] = uri("solids.json", "application/json");
sport["people.eye"] = uri("people/eye.jpg", "image/jpeg");
for (const f of readdirSync("dist/people").filter((f) => f.endsWith(".glb"))) sport[f.replace(".glb", ".person")] = uri("people/" + f, "model/gltf-binary");
for (const f of readdirSync("dist/voices")) sport[f.replace(".mp3", ".voice")] = uri("voices/" + f, "audio/mpeg");
for (const f of readdirSync("dist/castle")) sport["castle." + f.replace(".glb", "")] = uri("castle/" + f, "model/gltf-binary");
const village = Object.fromEntries([
  ...readdirSync("dist/village").map((f) => [f, uri("village/" + f, "model/gltf-binary")]),
  ["basis_transcoder.js", uri("basis/basis_transcoder.js", "text/javascript")],
  ["basis_transcoder.wasm", uri("basis/basis_transcoder.wasm", "application/wasm")],
]);
let page = read("index.html");
const js = page.match(/src="\/(assets\/index-.*?js)"/)[1];
let code = read(js)
  .replace(/"\/(assets\/[^"]+\.glb)"/g, (_, path) =>
    JSON.stringify(uri(path, "model/gltf-binary")),
  )
  .replace(/"\.\/(three-.*?\.js)"/, (_, path) =>
    JSON.stringify(uri("assets/" + path, "text/javascript")),
  )
  .replace(
    /"\/art\/"\+(\w+)\+"\.jpg"/,
    (_, key) => "embeddedArt[" + key + '+".jpg"]',
  );
if (code.includes('"/art/"'))
  throw Error("Check asset imports before exporting.");
page = page
  .replace(/<link rel="modulepreload".*?>/g, "")
  .replace(
    /<link rel="stylesheet".*?href="\/(.*?)">/,
    (_, path) =>
      "<style>" +
      read(path).replace(
        /url\(\/(assets\/.*?\.(woff2?))\)/g,
        (_, font, m) => "url(" + uri(font, "font/" + m) + ")",
      ) +
      "</style>",
  )
  .replace(
    /<script type="module".*?<\/script>/,
    () =>
      '<script type="module">globalThis.highlandWildlife=' +
      JSON.stringify(wildlife) +
      ";globalThis.highlandSport=" +
      JSON.stringify(sport) +
      ";globalThis.highlandVillage=" +
      JSON.stringify(village) +
      ";const embeddedArt=" +
      JSON.stringify(art) +
      ";\n" +
      code.replaceAll("</script", "<\\/script") +
      "</script>",
  );
const notices = readdirSync("dist/licenses")
  .map((f) => read("licenses/" + f))
  .join("\n\n");
page +=
  "\n<!--\nPhotographic textures and sky from Poly Haven, CC0.\n" +
  notices +
  "\n-->";
writeFileSync("Hogwarts.html", page);
