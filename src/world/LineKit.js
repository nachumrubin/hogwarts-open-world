// Materials and drawing tools shared by the railway's country and King's Cross.
import * as T from "three";
import { camera, clock, box as kitBox, ball as kitBall, cyl as kitCyl, rod as kitRod, plane as kitPlane, add, paint, surface, plain, lit, lampPower } from "../kit";
import { fetchModel } from "../castle/Served";
import { rand, range, seeded } from "../land";
import { TRACK, END } from "./LineLand";

const { sin, cos, hypot, PI } = Math;
export { plain, lit };
// Models that have arrived. Each takes the place of the drawing of the same name.
export const MODELS = new Set(["luggage-cart", "platform-bench", "platform-lamp", "ticket-booth", "buffer-stop", "phone-box", "post-box", "london-taxi", "london-bus"]);
const tiled = (w, h, draw) => { const t = seeded(733, () => paint(w, h, draw)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
const speckle = (g, w, h, n, k = 14) => { for (let i = 0; i < n; i++) { g.fillStyle = rand() < 0.5 ? `rgba(0,0,0,${rand() * k / 100})` : `rgba(255,255,255,${rand() * k / 140})`; g.fillRect(rand() * w, rand() * h, range(1, 4), range(1, 3)); } };
const bricks = (hue, spread) => (g, w, h) => {
  g.fillStyle = "#8d8272"; g.fillRect(0, 0, w, h);
  const rows = 16, H = h / rows, W = w / 6;
  for (let j = 0; j < rows; j++) for (let i = -1; i < 7; i++) {
    const [r, a, b] = hue, k = range(-spread, spread) - (rand() < 0.09 ? 34 : 0);
    g.fillStyle = `rgb(${r + k},${a + k * 0.95},${b + k * 0.8})`; g.fillRect(i * W + (j % 2 ? W / 2 : 0) + 2, j * H + 2, W - 4, H - 4);
  }
  speckle(g, w, h, 2600);
};
// London stock brick is yellow under its soot.
export const stock = surface("stock brick", 1.45, tiled(512, 512, bricks([199, 172, 126], 15)));
export const redbrick = surface("red brick", 1.45, tiled(512, 512, bricks([136, 72, 54], 14)));
export const tiles = surface("station floor", 2.4, tiled(256, 256, (g, w, h) => { g.fillStyle = "#877f73"; g.fillRect(0, 0, w, h); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const k = range(-7, 7); g.fillStyle = `rgb(${187 + k},${179 + k},${165 + k})`; g.fillRect(i * 128 + 1.5, j * 128 + 1.5, 125, 125); } speckle(g, w, h, 1500, 9); }));
export const paving = surface("station paving", 2.6, tiled(256, 256, (g, w, h) => { g.fillStyle = "#55514c"; g.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const k = range(-10, 10); g.fillStyle = `rgb(${137 + k},${132 + k},${124 + k})`; g.fillRect(i * 128 + (j % 2) * 64 + 1, j * 64 + 1, 126, 62); } speckle(g, w, h, 1800, 12); }));
export const tarmac = surface("tarmac", 5, tiled(256, 256, (g, w, h) => { g.fillStyle = "#55555a"; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, 20); }));
export const ballast = surface("ballast", 3, tiled(256, 256, (g, w, h) => { g.fillStyle = "#57504a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const k = range(70, 150); g.fillStyle = `rgb(${k},${k * 0.95},${k * 0.88})`; g.fillRect(rand() * w, rand() * h, range(3, 9), range(3, 8)); } }));
export const both = new T.MeshLambertMaterial({ side: T.DoubleSide });

// A roof of glass between iron bars, sooty, with boards at the bottom of the curve. One repeat is five metres along.
const panes = tiled(256, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = "rgba(214,226,226,.40)"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(70,64,52,${rand() * 0.1})`; g.fillRect(rand() * w, rand() * h, range(6, 50), range(10, 120)); }
  g.fillStyle = "#3c4142"; for (let i = 0; i <= 8; i++) g.fillRect(i * 32 - 2, 0, 4, h);
  for (let j = 0; j <= 4; j++) g.fillRect(0, j * 128 - 3, w, 6);
});
export const glazing = new T.MeshLambertMaterial({ map: panes, transparent: true, side: T.DoubleSide, depthWrite: false });
glazing.userData.dry = true;

// Fronts of houses, one house to a picture, with a second picture of which windows are lit.
function front(w, h, draw) {
  const spots = []; const map = seeded(911, () => paint(w, h, (g) => draw(g, w, h, spots)));
  const light = seeded(912, () => paint(w, h, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); for (const [x, y, a, b] of spots) { if (rand() < 0.45) continue; g.fillStyle = ["#ffce7a", "#ffb95c", "#ffe2ab", "#f0c890"][Math.floor(rand() * 4)]; g.fillRect(x, y, a, b); g.fillStyle = "#000"; g.fillRect(x + a / 2 - 1, y, 2, b); g.fillRect(x, y + b / 2 - 1, a, 2); } }));
  const m = new T.MeshLambertMaterial({ map, emissiveMap: light, emissive: 0xffffff, emissiveIntensity: 0 });
  lights.push(m); return m;
}
const lights = [];
export const lightUp = () => { for (const m of lights) m.emissiveIntensity = lampPower.value * 0.9; };
const sash = (g, spots, x, y, a, b, trim = "#e2ddcd") => {
  g.fillStyle = trim; g.fillRect(x - 5, y - 5, a + 10, b + 10); g.fillStyle = "#cfc8b6"; g.fillRect(x - 9, y + b + 5, a + 18, 6); g.fillStyle = "#2b3238"; g.fillRect(x, y, a, b);
  const s = g.createLinearGradient(x, y, x + a, y + b); s.addColorStop(0, "rgba(150,170,180,.55)"); s.addColorStop(0.6, "rgba(60,70,80,.2)"); g.fillStyle = s; g.fillRect(x, y, a, b);
  g.fillStyle = trim; g.fillRect(x + a / 2 - 1.5, y, 3, b); g.fillRect(x, y + b / 2 - 2, a, 4); spots.push([x, y, a, b]);
};
const wash = (g, w, h, hue) => { g.save(); g.scale(w / 512 * 0.42, h / 512 * 0.42); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.save(); g.translate(i * 512, j * 512); bricks(hue, 13)(g, 512, 512); g.restore(); } g.restore(); };
// Two houses side by side. The back shows sculleries and drainpipes, which is what a train sees.
export const backs = front(512, 512, (g, w, h, s) => {
  wash(g, w, h, [150, 122, 86]);
  for (const x of [0, 256]) { sash(g, s, x + 38, 70, 62, 96); sash(g, s, x + 154, 96, 48, 74); sash(g, s, x + 40, 300, 70, 100); g.fillStyle = ["#38513f", "#5a3030"][+!!x]; g.fillRect(x + 158, 306, 56, 150); g.fillStyle = "#2a2e30"; g.fillRect(x + 126, 20, 7, 470); g.fillRect(x + 126, 190, 40, 6); }
  g.fillStyle = "rgba(30,24,18,.25)"; g.fillRect(0, 0, w, 24);
});
export const fronts = front(512, 512, (g, w, h, s) => {
  wash(g, w, h, [158, 132, 96]);
  g.fillStyle = "#d8d0bc"; g.fillRect(0, 262, w, 250); g.strokeStyle = "rgba(90,84,70,.5)"; g.lineWidth = 2; for (let y = 300; y < 512; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = "#e8e2d0"; g.fillRect(0, 246, w, 18); g.fillRect(0, 0, w, 14);
  for (const x of [0, 256]) { for (const X of [40, 158]) { sash(g, s, x + X, 60, 58, 126); g.fillStyle = "#e8e2d0"; g.fillRect(x + X - 12, 42, 82, 10); } sash(g, s, x + 44, 306, 74, 118); g.fillStyle = "#e8e2d0"; g.fillRect(x + 154, 292, 74, 220); g.fillStyle = ["#20364f", "#1c1c1f"][+!!x]; g.fillRect(x + 164, 330, 54, 182); g.fillStyle = "#4b5a60"; g.fillRect(x + 164, 302, 54, 22); s.push([x + 164, 302, 54, 22]); g.fillStyle = "#c79a4c"; g.fillRect(x + 206, 416, 6, 6); }
});
export const warehouse = front(512, 512, (g, w, h, s) => {
  wash(g, w, h, [128, 88, 66]);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const x = 24 + i * 100, y = 30 + j * 122; g.fillStyle = "#8a7458"; g.beginPath(); g.arc(x + 32, y + 14, 38, PI, 0); g.fill(); g.fillStyle = "#23292c"; g.beginPath(); g.arc(x + 32, y + 14, 32, PI, 0); g.fill(); g.fillRect(x, y + 14, 64, 62); g.fillStyle = "#6c7370"; for (let k = 1; k < 4; k++) g.fillRect(x + k * 16, y - 14, 2, 90); g.fillRect(x, y + 40, 64, 2); if (rand() < 0.4) s.push([x, y + 14, 64, 62]); }
});
export const station = front(512, 256, (g, w, h, s) => {
  wash(g, w, h, [142, 80, 60]);
  for (const x of [40, 150, 330, 436]) { sash(g, s, x, 78, 44, 96); g.fillStyle = "#d9cfb6"; g.fillRect(x - 10, 58, 64, 12); }
  g.fillStyle = "#e6dfcc"; g.fillRect(226, 56, 72, 200); g.fillStyle = "#23493a"; g.fillRect(236, 78, 52, 178); g.fillStyle = "#d9cfb6"; g.fillRect(0, 226, w, 30); g.fillRect(0, 0, w, 14);
});

const names = new Map();
export function board(text, w, h, { ink = "#f3efe2", field = "#173a5e", edge = ink, font = "bold 74px Arial, Helvetica, sans-serif" } = {}) {
  const key = [text, w, h, ink, field, font].join();
  if (!names.has(key)) {
    const W = 512, H = Math.round((512 * h) / w), lines = text.split("\n");
    const map = paint(W, H, (g) => { g.fillStyle = field; g.fillRect(0, 0, W, H); if (edge) { g.strokeStyle = edge; g.lineWidth = 6; g.strokeRect(9, 9, W - 18, H - 18); } g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font; lines.forEach((l, i) => g.fillText(l, W / 2, H * (i + 1) / (lines.length + 1) + 3, W - 50)); });
    const m = new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0 }); m.userData.dry = true; lights.push(m); names.set(key, m);
  }
  return names.get(key);
}

// A floor, laid in nearly square pieces so its pattern is not stretched.
export function floorOf(m, c, x0, x1, z0, z1, top, thick) {
  const size = Math.min(12, x1 - x0, z1 - z0), a = Math.max(1, Math.round((x1 - x0) / size)), b = Math.max(1, Math.round((z1 - z0) / size)), w = (x1 - x0) / a, d = (z1 - z0) / b;
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) kitBox(m, c, x0 + (i + 0.5) * w, top - thick / 2, z0 + (j + 0.5) * d, w, thick, d);
}
// Draws in metres from a spot that faces its own way: x to its left, z ahead of it.
export function easel(x, y, z, yaw = 0) {
  const c = cos(yaw), s = sin(yaw), X = (a, b) => x + a * c + b * s, Z = (a, b) => z - a * s + b * c;
  return {
    box: (m, k, a, h, b, w, t, d, ry = 0, rx = 0, rz = 0) => kitBox(m, k, X(a, b), y + h, Z(a, b), w, t, d, yaw + ry, rx, rz),
    plane: (m, k, a, h, b, w, t, ry = 0, rx = 0, rz = 0) => kitPlane(m, k, X(a, b), y + h, Z(a, b), w, t, yaw + ry, rx, rz),
    ball: (m, k, a, h, b, w, t = w, d = w, ry = 0) => kitBall(m, k, X(a, b), y + h, Z(a, b), w, t, d, yaw + ry),
    cyl: (m, k, a, h, b, r, t, ratio = 1, n = 12) => kitCyl(m, k, X(a, b), y + h, Z(a, b), r, t, ratio, n, yaw),
    rod: (m, k, a, h, b, A, H, B, r, ratio = 1, n = 7) => kitRod(m, k, X(a, b), y + h, Z(a, b), X(A, B), y + H, Z(A, B), r, ratio, n),
    add: (g, m, k, a, h, b, w = 1, t = 1, d = 1, ry = 0, rx = 0, rz = 0) => add(g, m, k, X(a, b), y + h, Z(a, b), w, t, d, yaw + ry, rx, rz),
  };
}
// Real models, set down where they are listed. All of a kind are drawn together, plainer the
// farther off they are, and are fetched when somebody first comes near. `s`: a size, or three.
const spot = new T.Object3D();
export function stage(root) {
  const kinds = new Map(); let next = 0;
  async function fetch(k, kind) {
    const levels = []; let near, far;
    (await fetchModel(kind)).scene.traverse((m) => { if (m.isMesh) levels[+m.name.slice(1)] = m; });
    near = dress(levels[0], kind, "near"); far = levels[2] ? dress(levels[2], kind, "far") : near;
    levels[0].geometry.computeBoundingSphere(); k.r = levels[0].geometry.boundingSphere.radius; k.levels = levels.map((m, l) => [m.geometry, l < 2 ? near : far]);
  }
  function make(k, kind) {
    for (const o of k.meshes ?? []) { root.remove(o); o.dispose(); }
    k.room = k.items.length;
    k.meshes = k.levels.map(([g, m], l) => { const o = new T.InstancedMesh(g, m, k.room); o.name = kind; o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = l < 2; root.add(o); return o; });
  }
  return {
    place(kind, x, y, z, yaw = 0, s = 1) {
      if (!kinds.has(kind)) kinds.set(kind, { items: [], state: 0 });
      spot.position.set(x, y, z); spot.rotation.set(0, yaw, 0); if (s.length) spot.scale.set(...s); else spot.scale.setScalar(s); spot.updateMatrix();
      kinds.get(kind).items.push({ x, y, z, size: s.length ? Math.max(...s) : s, m: spot.matrix.clone() });
    },
    update() {
      const t = performance.now(); if (t < next && next - t < 1000) return; next = t + 180;
      const eye = camera.position, ox = root.position.x, oz = root.position.z;
      for (const [kind, k] of kinds) {
        const r = k.r ?? 6, sees = Math.min(1000, Math.max(130, 110 * r)), full = [0, 0, 0];
        if (k.levels && k.room !== k.items.length) make(k, kind);
        for (const a of k.items) {
          const d = hypot(eye.x - a.x - ox, eye.y - a.y, eye.z - a.z - oz); if (d > sees * a.size) continue;
          if (!k.levels) { if (!k.state && t > (k.retry ?? 0)) { k.state = 1; fetch(k, kind).catch((e) => { k.state = 0; k.retry = t + 8000; console.warn("Left out", kind, e); }); } break; }
          const R = r * a.size, l = Math.min(k.levels.length - 1, d < Math.min(8 * R, 18 + R) ? 0 : d < Math.min(24 * R, 50 + 4 * R) ? (WHOLE.has(kind) ? 0 : 1) : 2);
          k.meshes[l].setMatrixAt(full[l]++, a.m);
        }
        k.meshes?.forEach((o, l) => { o.count = full[l]; o.visible = full[l] > 0; o.instanceMatrix.needsUpdate = true; });
      }
    },
  };
}
// Plain walls show it when they are simplified, so these keep their full shape until they are far away.
const WHOLE = new Set(["signal-box", "barn", "farmhouse", "ruined-tower", "warehouse", "shed", "country-station"]);
// Some came out of the workshop too dark for the open air.
const LIGHTER = { windmill: 2.1, "hay-bale": 1.7, warehouse: 1.6, "signal-box": [0.62, 0.72, 0.85], barn: 1.5, "corner-shop": [0.62, 0.6, 0.6], "green-house": [0.9, 0.86, 0.78], "telegraph-pole": 1.2 };
// Beasts at grass put their heads down now and then: where the neck starts (up, ahead), and how far it goes.
const GRAZE = { cow: [1.1, 0.62, 1.05], sheep: [0.72, 0.26, 1], "highland-cow": [0.85, 0.42, 0.6] };
const wardrobe = new Map();
function dress(o, kind, which) {
  const key = kind + which;
  if (!wardrobe.has(key)) {
    const m = new T.MeshStandardMaterial({ map: o.geometry.attributes.color ? null : o.material.map, vertexColors: !!o.geometry.attributes.color, roughness: 0.8, side: kind === "owlcage" ? T.DoubleSide : T.FrontSide });
    if (m.map) m.map.anisotropy = 4;
    m.color.set(...[LIGHTER[kind] ?? 1].flat().concat(LIGHTER[kind] ?? 1, LIGHTER[kind] ?? 1).slice(0, 3));
    if (kind.startsWith("commuter")) {
      // Somebody standing about is never quite still.
      m.onBeforeCompile = (s) => {
        s.uniforms.waiting = clock;
        s.vertexShader = "uniform float waiting;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 {float who=instanceMatrix[3].x*2.3+instanceMatrix[3].z,k=position.y*position.y;transformed.x+=.008*k*sin(waiting*.6+who);transformed.z+=.005*k*sin(waiting*.9+who*1.7);
 float a=smoothstep(1.42,1.56,position.y)*(.3*smoothstep(-.2,.5,sin(waiting*.31+who))-.15);transformed.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*transformed.xz;}`);
      };
      m.customProgramCacheKey = () => "waiting";
    }
    const g = GRAZE[kind];
    if (g) {
      m.onBeforeCompile = (s) => {
        s.uniforms.grazing = clock;
        s.vertexShader = "uniform float grazing;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 {float who=instanceMatrix[3].x*1.7+instanceMatrix[3].z*.9,down=smoothstep(-.35,.15,sin(grazing*.13+who)),a=(${g[2].toFixed(2)}*down+.05*sin(grazing*2.3+who)*down+.06*sin(grazing*.5+who))*smoothstep(${g[1].toFixed(2)},${(g[1] * 1.7).toFixed(2)},position.z);
 vec2 q=position.yz-vec2(${g[0].toFixed(2)},${g[1].toFixed(2)});float c=cos(a),n=sin(a);transformed.yz=vec2(${g[0].toFixed(2)},${g[1].toFixed(2)})+vec2(q.x*c-q.y*n,q.x*n+q.y*c);}`);
      };
      m.customProgramCacheKey = () => "grazing " + kind;
    }
    wardrobe.set(key, m);
  }
  return wardrobe.get(key);
}
// The windmill, with its sails cut free of it so the wind can have them. Gives back what turns.
export async function mill(root, x, y, z, yaw) {
  const o = new T.Group(), sails = new T.Group(), hub = [0, 10]; o.position.set(x, y, z); o.rotation.y = yaw; root.add(o); sails.position.set(hub[0], hub[1], 0); o.add(sails);
  let part; (await fetchModel("windmill")).scene.traverse((m) => { if (m.name === "L0") part = m; });
  const g = part.geometry, at = g.attributes.position, body = [], vanes = [], ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; (t.every((v) => at.getZ(v) > 2.85 && at.getY(v) > 3.4) ? vanes : body).push(...t); }
  for (const [to, index, off] of [[o, body, [0, 0]], [sails, vanes, hub]]) { const own = g.clone(); own.setIndex(index); if (off[1]) own.translate(-off[0], -off[1], 0); const m = new T.Mesh(own, dress(part, "windmill", "near")); m.castShadow = true; to.add(m); }
  return sails;
}
