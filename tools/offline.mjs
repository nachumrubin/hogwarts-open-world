// Package an already-built production bundle for direct use from a local file.
import { closeSync, openSync, readFileSync, readdirSync, writeSync } from "node:fs";
import { gzipSync } from "node:zlib";
const read = (f) => readFileSync("dist/" + f, "utf8");
const uri = (f, m) =>
  "data:" + m + ";base64," + readFileSync("dist/" + f).toString("base64");
// Models, voices and the like each go into the page as a block of their own, compressed when that helps, and are
// unpacked the first time somebody asks. A browser cannot hold half a gigabyte in one piece of text.
const blocks = [];
const pack = (f, m) => {
  const raw = readFileSync("dist/" + f), small = gzipSync(raw, { level: 9 }), zip = small.length < raw.length * 0.95;
  blocks.push(`<script type="text/plain" id="kept${blocks.length}">${(zip ? small : raw).toString("base64")}</script>\n`);
  return [blocks.length - 1, m, zip ? 1 : 0];
};
const art = Object.fromEntries(
  readdirSync("dist/art", { recursive: true }).filter((f) => f.endsWith(".jpg")).map((f) => [f, uri("art/" + f, "image/jpeg")]),
);
const wildlife = Object.fromEntries(
  readdirSync("dist/creatures").map((f) => [
    f,
    pack("creatures/" + f, "application/octet-stream"),
  ]),
);
const sport = Object.fromEntries(
  readdirSync("dist/quidditch")
    .filter((f) => f.endsWith(".glb") && f !== "bat.glb")
    .map((f) => [f, pack("quidditch/" + f, "model/gltf-binary")]),
);
sport["student.glb"] = pack("player/student.glb", "model/gltf-binary");
sport["solids.json"] = pack("solids.json", "application/json");
sport["people.eye"] = pack("people/eye.jpg", "image/jpeg");
for (const f of readdirSync("dist/people").filter((f) => f.endsWith(".glb"))) sport[f.replace(".glb", ".person")] = pack("people/" + f, "model/gltf-binary");
for (const f of readdirSync("dist/voices")) sport[f.replace(".mp3", ".voice")] = pack("voices/" + f, "audio/mpeg");
for (const f of readdirSync("dist/castle")) sport["castle." + f.replace(".glb", "")] = pack("castle/" + f, "model/gltf-binary");
const village = Object.fromEntries([
  ...readdirSync("dist/village").map((f) => [f, pack("village/" + f, "model/gltf-binary")]),
  ["basis_transcoder.js", pack("basis/basis_transcoder.js", "text/javascript")],
  ["basis_transcoder.wasm", pack("basis/basis_transcoder.wasm", "application/wasm")],
]);
// Hands out an address for each: made from its block when first wanted, after which the text is thrown away.
const unpack = `(list)=>new Proxy(list,{get(all,name){const it=all[name];if(!Array.isArray(it))return it;const el=document.getElementById("kept"+it[0]),text=atob(el.textContent),raw=new Uint8Array(text.length);for(let i=0;i<raw.length;i++)raw[i]=text.charCodeAt(i);el.remove();return all[name]=URL.createObjectURL(new Blob([it[2]?gunzip_(raw):raw],{type:it[1]}))}})`;
const inflate = "const gunzip_=(()=>{" + readFileSync("node_modules/three/examples/jsm/libs/fflate.module.js", "utf8").replace(/^import .*$/gm, "").replace(/export\s*\{[^}]*\};?/g, "").replace(/^export /gm, "") + ";return gunzipSync})()";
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
      '<!--kept--><script type="module">' + inflate +
      ";const kept_=" + unpack +
      ";globalThis.highlandWildlife=kept_(" +
      JSON.stringify(wildlife) +
      ");globalThis.highlandSport=kept_(" +
      JSON.stringify(sport) +
      ");globalThis.highlandVillage=kept_(" +
      JSON.stringify(village) +
      ");const embeddedArt=" +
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
const [front, back] = page.split("<!--kept-->"), out = openSync("Hogwarts.html", "w");
for (const part of [front, ...blocks, back]) writeSync(out, part);
closeSync(out);
