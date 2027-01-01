// Photographs the trees of the open hills for those that stand far off:
//   node tools/hillcards.mjs            (the development server must be running)
// Reads public/creatures/hilltrees.glb.gz, writes public/art/hill/leafy.jpg and needled.jpg, three
// trees on each. Red: how bright the leaves are; green: where there is wood, and how bright;
// blue: where there are leaves. So the same picture serves green, yellow and bare trees.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import sharp from "sharp";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? execSync("npm root -g").toString().trim() + "/playwright");
const SETS = [["leafy", ["oak2", "lime", "birch"], 332, 400, 0.96], ["needled", ["spruce", "fir", "scots"], 300, 500, 0.6]], FINE = 4;
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage();
p.on("pageerror", (e) => console.log(e.message));
await p.route("**/hillcards.html", (r) => r.fulfill({ contentType: "text/html", body: "<body></body>" }));
await p.goto((process.env.GAME_URL ?? "http://localhost:3000/") + "hillcards.html");
mkdirSync("public/art/hill", { recursive: true });
for (const [name, trees, w, h, wide] of SETS) {
  const shots = await p.evaluate(async ([trees, W, H, wide]) => {
    const T = await import("/node_modules/three/build/three.module.js").catch(() => import("/@id/three")), { GLTFLoader } = await import("/@id/three/addons/loaders/GLTFLoader.js");
    const raw = await fetch("/creatures/hilltrees.glb.gz").then((r) => r.arrayBuffer());
    const data = new Uint8Array(raw)[0] === 31 ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : raw;
    const { scene, parser } = await new GLTFLoader().parseAsync(data, ""), facts = parser.json.extras.trees;
    const R = new T.WebGLRenderer({ preserveDrawingBuffer: true }); R.setSize(W, H, false); R.outputColorSpace = T.LinearSRGBColorSpace;
    const out = [];
    for (const t of trees) {
      const high = facts[t].high, top = high * 1.0, foot = -high * 0.03, half = (top - foot) * wide / 2;
      const cam = new T.OrthographicCamera(-half, half, top, foot, 0.1, 100); cam.position.set(0, 0, 50);
      for (const part of ["leaf", "bark"]) {
        const m = scene.getObjectByName(`${t}_0_${part}`), map = m.material.map; map.colorSpace = T.SRGBColorSpace;
        const mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { map: { value: map } },
          vertexShader: "attribute vec4 color;varying vec2 u;varying vec4 c;varying vec3 n;void main(){u=uv;c=color;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: part === "leaf" ? "uniform sampler2D map;varying vec2 u;varying vec4 c;void main(){vec4 t=texture2D(map,u);if(t.a<.45||c.b>.5)discard;gl_FragColor=vec4(vec3(sqrt(dot(t.rgb,vec3(.3,.6,.1))*c.r)),1.);}"
            // Round trunks are paler towards the light and darker at their edges.
            : "uniform sampler2D map;varying vec2 u;varying vec4 c;varying vec3 n;void main(){vec4 t=texture2D(map,u);gl_FragColor=vec4(vec3(sqrt(dot(t.rgb,vec3(.3,.6,.1))*(.55+.45*abs(normalize(n).z)))),1.);}" });
        const s = new T.Scene(), copy = new T.Mesh(m.geometry, mat); s.add(copy); R.setClearColor(0, 0); R.clear(); R.render(s, cam);
        out.push(R.domElement.toDataURL("image/png"));
      }
    }
    return out;
  }, [trees, w * FINE, h * FINE, wide]);
  const sheet = Buffer.alloc(w * 3 * h * 3);
  for (let k = 0; k < 3; k++) {
    const read = (i) => sharp(Buffer.from(shots[i].split(",")[1], "base64")).ensureAlpha().raw().toBuffer();
    const [leaf, wood] = [await read(k * 2), await read(k * 2 + 1)];
    const cells = [leaf, wood].map((src) => { const v = new Float32Array(w * h), a = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const q = ((y * FINE + j) * w * FINE + x * FINE + i) * 4; if (src[q + 3] > 128) { s += src[q]; n++; } } v[y * w + x] = n ? s / n : -1; a[y * w + x] = n / FINE / FINE; } return [v, a]; });
    // Past their edge the leaves keep the brightness of the nearest one, so none gets a dark rim.
    const v = cells[0][0]; for (let pass = 0; pass < 40; pass++) { const old = v.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const q = y * w + x; if (old[q] >= 0) continue; let s = 0, n = 0; for (const d of [1, -1, w, -w]) if (old[q + d] >= 0) { s += old[q + d]; n++; } if (n) v[q] = s / n; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = y * w + x, o = (y * w * 3 + k * w + x) * 3; sheet[o] = v[q] < 0 ? 110 : v[q]; sheet[o + 1] = cells[1][1][q] * (110 + 145 * Math.max(0, cells[1][0][q]) / 255); sheet[o + 2] = cells[0][1][q] * 255; }
  }
  await sharp(sheet, { raw: { width: w * 3, height: h, channels: 3 } }).jpeg({ quality: 93, chromaSubsampling: "4:4:4" }).toFile(`public/art/hill/${name}.jpg`);
  console.log(name);
}
await b.close();
