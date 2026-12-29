// The houses of Diagon Alley, cut like the castle's stonework into one mesh for each material.
// Every house is drawn facing +z with its door sill at the origin, and then stood on its lot.
import * as T from "three";
import { clock, lampPower, paint, texture } from "../kit";
import { relief } from "../castle/Stone";
import { ALLEY } from "./AlleyLand";

const { sin, cos, PI, abs, min, max, floor, round, hypot, atan2 } = Math;
const V = (x, y, z) => new T.Vector3(x, y, z);
export const SCALE = { plaster: 3.2, brick: 1.9, timber: 1.7, planks: 2.6, tiles: 2.3, marble: 3.4, snow: 4.2, rock: 3, flags: 2.6, oak: 2.2, plain: 1, cloth: 1 };
export const IRON = 0x24221f, BRASS = 0xb98a34, WOOD = 0x8d7a68, SOOT = 0x74675a;
let seed = 77;
export const chance = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const reseed = (n) => { seed = n; };
export const one = (list) => list[floor(chance() * list.length * 0.9999)];

// ---- What the signs say --------------------------------------------------
// Boards over the windows: two columns of sixteen. Hanging signs: sixteen pictures.
const boards = [], pictures = ["cauldron", "mortar", "owl", "robe", "book", "joker", "cone", "wand", "broom", "cat", "quill", "skull", "scales", "teapot", "bottle", "star"];
function boardUv(text, field, ink) {
  let i = boards.findIndex((b) => b[0] === text); if (i < 0) i = boards.push([text, field, ink]) - 1;
  const c = i % 2, r = floor(i / 2); return [c / 2, 1 - (r + 1) / 20, (c + 1) / 2, 1 - r / 20];
}
export const register = (o) => { boardUv(o.name, o.field ?? "#" + new T.Color(o.colour).multiplyScalar(0.55).getHexString(), o.ink ?? "#e3c274"); };
const drawBoards = () => paint(1024, 1280, (g) => boards.forEach(([text, field, ink], i) => {
  const x = (i % 2) * 512, y = floor(i / 2) * 64; g.save(); g.beginPath(); g.rect(x, y, 512, 64); g.clip(); g.fillStyle = field; g.fillRect(x, y, 512, 64);
  // Old paint, brushed on in strokes.
  for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${k % 2 ? "255,235,200" : "0,0,0"},${0.02 + 0.03 * chance()})`; g.fillRect(x + chance(-40, 512), y + chance(0, 64), chance(40, 260), chance(1, 3)); }
  g.strokeStyle = ink; g.globalAlpha = 0.65; g.lineWidth = 2; g.strokeRect(x + 7, y + 7, 498, 50); g.globalAlpha = 1;
  g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${text.length > 30 ? 25 : text.length > 21 ? 31 : 38}px Georgia, serif`; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowOffsetX = g.shadowOffsetY = 2; g.fillText(text, x + 256, y + 34, 470); g.restore();
}));
const drawPictures = () => paint(1024, 1024, (g) => pictures.forEach((name, i) => {
  g.save(); g.translate((i % 4) * 256 + 128, floor(i / 4) * 256 + 128);
  g.fillStyle = ["#1f3a30", "#3b1f24", "#22304c", "#3a2446", "#4a2c18", "#6a2a6a", "#7c3b52", "#191713"][i % 8]; g.fillRect(-128, -128, 256, 256);
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${0.12 * chance()})`; g.fillRect(chance(-128, 128), chance(-128, 128), chance(10, 90), 2); }
  g.strokeStyle = g.fillStyle = "#d9b25c"; g.lineWidth = 7; g.strokeRect(-116, -116, 232, 232); g.lineWidth = 10; g.lineCap = g.lineJoin = "round";
  const path = (...q) => { g.beginPath(); q.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); }, blob = (x, y, a, b = a) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  ({
    cauldron() { blob(0, 18, 66, 56); g.fillRect(-74, -42, 148, 16); g.fillRect(-52, 60, 12, 26); g.fillRect(40, 60, 12, 26); g.globalAlpha = 0.8; blob(-22, -62, 13); blob(12, -76, 17); blob(36, -58, 9); },
    mortar() { path([-62, -14], [62, -14], [44, 56], [-44, 56]); g.fill(); g.fillRect(-56, 62, 112, 14); path([12, -22], [58, -92]); g.lineWidth = 18; g.stroke(); },
    owl() { blob(0, 12, 48, 70); path([-46, -40], [-52, -92], [-10, -62]); g.fill(); path([46, -40], [52, -92], [10, -62]); g.fill(); g.fillStyle = "#1a2236"; blob(-20, -30, 18); blob(20, -30, 18); g.fillStyle = "#f4e6bb"; blob(-20, -30, 8); blob(20, -30, 8); },
    robe() { path([-22, -84], [22, -84], [84, -34], [62, -6], [40, -24], [60, 86], [-60, 86], [-40, -24], [-62, -6], [-84, -34]); g.fill(); g.fillStyle = "#3a2446"; path([-22, -84], [0, -44], [22, -84]); g.fill(); },
    book() { path([-6, -56], [-88, -72], [-88, 48], [-6, 66]); g.fill(); path([6, -56], [88, -72], [88, 48], [6, 66]); g.fill(); g.fillRect(-88, 62, 176, 10); },
    joker() { path([-80, 34], [-96, -50], [-40, -14], [0, -92], [40, -14], [96, -50], [80, 34]); g.fill(); g.fillRect(-80, 42, 160, 18); blob(-96, -58, 13); blob(0, -96, 13); blob(96, -58, 13); },
    cone() { path([-40, 0], [40, 0], [0, 92]); g.fill(); g.fillStyle = "#f3d6dc"; blob(-24, -18, 32); g.fillStyle = "#f6ecd0"; blob(26, -20, 32); g.fillStyle = "#c98b7c"; blob(0, -56, 32); },
    wand() { g.lineWidth = 13; path([-78, 78], [62, -58]); g.stroke(); g.lineWidth = 22; path([-78, 78], [-44, 45]); g.stroke(); for (let k = 0; k < 8; k++) { const a = k * PI / 4; g.lineWidth = 6; path([66 + 16 * cos(a), -62 + 16 * sin(a)], [66 + (k % 2 ? 26 : 38) * cos(a), -62 + (k % 2 ? 26 : 38) * sin(a)]); g.stroke(); } },
    broom() { g.lineWidth = 11; path([-30, 26], [88, -88]); g.stroke(); path([-20, 12], [-40, 34], [-96, 62], [-62, 98], [-30, 42], [-12, 24]); g.fill(); },
    cat() { blob(4, 34, 46, 52); blob(0, -36, 34, 30); path([-32, -46], [-36, -90], [-6, -62]); g.fill(); path([32, -46], [36, -90], [6, -62]); g.fill(); g.beginPath(); g.arc(66, 38, 36, 0.6, 3.6); g.stroke(); },
    quill() { g.beginPath(); g.moveTo(-70, 88); g.quadraticCurveTo(-30, -60, 84, -92); g.quadraticCurveTo(66, 20, -40, 44); g.fill(); g.lineWidth = 6; path([-80, 96], [-50, 40]); g.stroke(); },
    skull() { blob(0, -18, 62, 58); g.fillRect(-34, 26, 68, 44); g.fillStyle = "#191713"; blob(-25, -14, 17, 20); blob(25, -14, 17, 20); path([0, 8], [-9, 26], [9, 26]); g.fill(); for (const x of [-18, 0, 18]) g.fillRect(x - 2, 44, 5, 26); },
    scales() { path([0, -84], [0, 76]); g.stroke(); path([-76, -60], [76, -60]); g.stroke(); g.fillRect(-44, 74, 88, 13); for (const x of [-76, 76]) { g.lineWidth = 4; path([x, -58], [x - 28, 16]); g.stroke(); path([x, -58], [x + 28, 16]); g.stroke(); g.beginPath(); g.arc(x, 16, 32, 0, PI); g.fill(); } },
    teapot() { blob(0, 18, 58, 48); blob(0, -34, 22, 10); blob(0, -50, 9); path([50, 24], [100, -26]); g.lineWidth = 17; g.stroke(); g.lineWidth = 11; g.beginPath(); g.arc(-62, 14, 28, 1.4, 4.9); g.stroke(); },
    bottle() { blob(0, 32, 50, 54); g.fillRect(-17, -72, 34, 70); g.fillRect(-26, -90, 52, 18); g.fillStyle = "#3a1f2c"; g.fillRect(-34, 18, 68, 30); },
    star() { g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * PI / 5 - PI / 2, r = k % 2 ? 36 : 88; g.lineTo(r * cos(a), r * sin(a)); } g.fill(); },
  })[name](); g.restore();
}));
// Small leaded panes that hold a little of the sky, and lamplight in the evening.
function drawPanes(lit) {
  return paint(256, 512, (g) => {
    for (let c = 0; c < 2; c++) for (let r = 0; r < 4; r++) {
      const x = c * 128, y = r * 128, n = c + r * 2; g.save(); g.beginPath(); g.rect(x, y, 128, 128); g.clip();
      if (lit) { g.fillStyle = n % 5 === 1 || n % 5 === 4 ? "#0a0806" : one(["#d98a3a", "#e6a04c", "#c97a34"]); g.fillRect(x, y, 128, 128); g.fillStyle = "rgba(60,24,8,.55)"; g.fillRect(x + 14, y, 24, 128); g.fillRect(x + 92, y, 22, 128); }
      else { const s = g.createLinearGradient(x, y, x + 60, y + 128); s.addColorStop(0, "#8b9aa3"); s.addColorStop(0.45, "#4d5a63"); s.addColorStop(1, "#22272b"); g.fillStyle = s; g.fillRect(x, y, 128, 128); g.fillStyle = "rgba(225,215,190,.22)"; g.fillRect(x + 10, y, 20, 128); g.fillRect(x + 98, y, 20, 128); for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${k % 2 ? "200,215,225" : "10,12,14"},${0.1 + 0.16 * chance()})`; g.fillRect(x + floor(chance(0, 5)) * 25.6, y + floor(chance(0, 5)) * 25.6, 25.6, 25.6); } }
      g.strokeStyle = lit ? "#000" : "#23211f"; g.lineWidth = 3; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 25.6, y); g.lineTo(x + k * 25.6, y + 128); g.stroke(); g.beginPath(); g.moveTo(x, y + k * 25.6); g.lineTo(x + 128, y + k * 25.6); g.stroke(); }
      g.restore();
    }
  });
}

// ---- What they are made of -----------------------------------------------
// Between tall houses the foot of a wall sees little sky. Weather streaks everything.
const deep = (m, { sway = false, worn = false, key = "" } = {}) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader = "varying vec3 vStreet;uniform float clock;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 ${sway ? "{float hang=1.-fract(uv.y*4.+.002);transformed+=normal*sin(clock*1.3+floor(position.z*.4)*2.1)*.045*hang;}" : ""}
 vStreet=(modelMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader = "varying vec3 vStreet;\n" + s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
 {float up_=vStreet.y-${ALLEY.y.toFixed(1)}-4.4*smoothstep(${ALLEY.z.toFixed(1)},${(ALLEY.z - 112).toFixed(1)},vStreet.z);
 float drip_=.5+.5*sin(vStreet.x*3.1+vStreet.z*2.7+1.6*sin(vStreet.x*.9-vStreet.z*1.3));
 diffuseColor.rgb*=mix(.8,1.,smoothstep(-.4,6.,up_))*mix(.84+.16*smoothstep(0.,1.1,up_+drip_*.6),1.,.35)*(.93+.1*drip_);}
${worn ? WORN : ""}`);
  };
  m.customProgramCacheKey = () => "alley " + key + sway;
  return m;
};
// Gloss paint that has seen many winters: brush marks down the grain, chalky patches, and chips where hands and trolleys go.
const WORN = `{vec2 g_=vec2((vStreet.x+vStreet.z)*2.3,vStreet.y);vec2 a_=floor(g_*vec2(26.,5.));float s_=fract(sin(dot(a_,vec2(12.9898,78.233)))*43758.5453);
 float n_=sin(g_.x*3.1+2.*sin(g_.y*2.3))*sin(g_.y*4.7+1.7*sin(g_.x*1.9)),c_=smoothstep(.55,.9,n_*.6+.55*sin(g_.x*17.+3.*n_)*sin(g_.y*21.+2.*n_));
 float l_=dot(diffuseColor.rgb,vec3(.3,.5,.2));diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.16*s_+.1*n_),vec3(l_)*vec3(1.08,1.,.88),.14+.12*n_);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.155,.115),c_*.5);}`;
let made;
export function materials() {
  if (made) return made;
  const pic = (k) => { const t = texture(k); t.anisotropy = 6; return t; };
  const bump = (k) => { const t = new T.TextureLoader().load(import.meta.env.BASE_URL + "art/alley/" + k + ".jpg"); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
  const of = (map, gain, normalMap, strength = 1) => deep(new T.MeshLambertMaterial({ map: pic(map), ...(normalMap && { normalMap, normalScale: new T.Vector2(strength, strength) }), vertexColors: true, color: new T.Color(gain, gain, gain) }), { key: normalMap ? "n" : "" });
  const board = drawBoards(), panes = [drawPanes(false), drawPanes(true)], sign = drawPictures(); board.anisotropy = sign.anisotropy = 8;
  // White marble: the same stone with the honey taken out of it.
  const snow = deep(new T.MeshLambertMaterial({ map: pic("castle/marble"), normalMap: relief("marble"), normalScale: new T.Vector2(0.3, 0.3), vertexColors: true }), { key: "n" }); snow.color.setRGB(1.75, 2.24, 3.7);
  made = { snow,
    plaster: of("alley/plaster", 2.1), brick: of("alley/brick", 2, bump("brick_n"), 0.9), cobbles: of("alley/cobbles", 1.55, bump("cobbles_n"), 1.1), tiles: of("alley/tiles", 2), rock: of("alley/rock", 2.6),
    timber: of("castle/timber", 3.1, relief("timber"), 0.8), planks: of("castle/planks", 2, relief("planks"), 0.7), oak: of("castle/oak", 1.8), marble: of("castle/marble", 1.5, relief("marble"), 0.3), flags: of("castle/flags", 1.5, relief("flags"), 0.9),
    plain: deep(new T.MeshLambertMaterial({ vertexColors: true })), cloth: deep(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })),
    // Gloss paint, brass, and things behind glass.
    paint: deep(new T.MeshPhongMaterial({ vertexColors: true, specular: 0x2a2a28, shininess: 30 }), { worn: true, key: "paint" }), gilt: deep(new T.MeshPhongMaterial({ vertexColors: true, specular: 0xb89a5a, shininess: 34 })),
    crystal: new T.MeshPhongMaterial({ color: 0xdfe8ea, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.25, depthWrite: false }),
    glass: new T.MeshPhongMaterial({ color: 0x8fa3ab, specular: 0xdfe6ea, shininess: 120, transparent: true, opacity: 0.17, depthWrite: false, side: T.DoubleSide }),
    inside: new T.MeshLambertMaterial({ map: pic("castle/planks"), vertexColors: true, emissiveMap: pic("castle/planks"), emissive: 0xff9a48 }),
    pane: deep(new T.MeshPhongMaterial({ map: panes[0], specular: 0x9fb0ba, shininess: 60, emissiveMap: panes[1], emissive: 0xffffff }), { key: "pane" }),
    board: deep(new T.MeshLambertMaterial({ map: board, emissiveMap: board, emissive: 0xffffff }), { key: "board" }), sign: deep(new T.MeshLambertMaterial({ map: sign, side: T.DoubleSide, emissiveMap: sign, emissive: 0xffffff }), { sway: true, key: "sign" }),
    lamp: new T.MeshBasicMaterial({ vertexColors: true }),
  };
  made.trim = made.plain;
  return made;
}
export function lamplight() {
  if (!made) return;
  const k = lampPower.value;
  made.pane.emissiveIntensity = k * 1.15; made.board.emissiveIntensity = 0.1 + k * 0.3; made.sign.emissiveIntensity = 0.06 + k * 0.22; made.inside.emissiveIntensity = 0.42 + k * 1.1; made.lamp.color.setRGB(0.45 + k * 0.9, 0.42 + k * 0.62, 0.4 + k * 0.2);
}

// ---- Parts of a house ----------------------------------------------------
const tone = (c, k) => new T.Color(c).multiplyScalar(k).getHex();
function pane(m, x0, x1, y0, y1, z) { const c = floor(chance(0, 2)) / 2, r = floor(chance(0, 4)) / 4; m.quad("pane", 0xffffff, V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), [[c, r], [c + 0.5, r], [c + 0.5, r + 0.25], [c, r + 0.25]]); }
export function casement(m, x, y, w, h, z, paintwork, { flowers = false, shutters = 0 } = {}) {
  pane(m, x - w / 2, x + w / 2, y, y + h, z - 0.13);
  for (const e of [-1, 0, 1]) m.box("paint", paintwork, x + e * (w / 2 - 0.03), y + h / 2, z - 0.07, e ? 0.07 : 0.05, h, 0.1);
  for (const k of [0.02, 0.66, 0.98]) m.box("paint", paintwork, x, y + h * k, z - 0.07, w, 0.06, 0.1);
  m.box("timber", WOOD, x, y - 0.05, z + 0.05, w + 0.26, 0.1, 0.24); m.box("timber", WOOD, x, y + h + 0.05, z + 0.03, w + 0.22, 0.12, 0.12);
  if (shutters) for (const e of [-1, 1]) { m.box("paint", shutters, x + e * (w / 2 + 0.22), y + h / 2, z + 0.03, 0.36, h, 0.05); for (let i = 0; i < 7; i++) m.box("paint", tone(shutters, 0.75), x + e * (w / 2 + 0.22), y + h * (i + 0.7) / 7.4, z + 0.058, 0.27, 0.03, 0.02); }
  if (flowers) { m.box("planks", 0x8a6a50, x, y + 0.02, z + 0.2, w + 0.1, 0.2, 0.22); for (let i = 0; i < 16; i++) { const X = x + chance(-w / 2, w / 2), d = chance(-0.05, 0.16); m.ball("cloth", one([0x3f5e2c, 0x4d7034, 0x35502a]), X, y + chance(0.08, 0.26), z + 0.2 + d, chance(0.12, 0.2), chance(0.1, 0.18), 0.14, 5); if (i % 2) m.ball("cloth", one([0xc23a40, 0xd8607a, 0xe8d8d0, 0x8a4aa8]), X, y + chance(0.16, 0.34), z + 0.24 + d, 0.08, 0.07, 0.08, 5); } }
}
export function lantern(m, x, y, z, s = 1) {
  m.at(x, y, z, 0, () => {
    m.beam("plain", IRON, [0, 0.62, -0.62], [0, 0.62, 0.04], 0.035).beam("plain", IRON, [0, 0.2, -0.62], [0, 0.6, -0.2], 0.026).beam("plain", IRON, [0, 0.62, 0], [0, 0.44, 0], 0.02);
    m.lathe("plain", IRON, 0, 0.3, 0, [[0.17, 0], [0.13, 0.07], [0.05, 0.13], [0.02, 0.18]], 6).lathe("plain", IRON, 0, -0.06, 0, [[0.03, -0.04], [0.1, 0], [0.12, 0.04]], 6).lathe("lamp", 0xffd08a, 0, -0.02, 0, [[0.09, 0], [0.125, 0.32]], 6);
    for (let i = 0; i < 6; i++) { const a = i * PI / 3; m.beam("plain", IRON, [sin(a) * 0.1, -0.02, cos(a) * 0.1], [sin(a) * 0.14, 0.32, cos(a) * 0.14], 0.014); }
  }, s);
}
export function hanging(m, x, y, z, kind, s = 0.86) {
  const i = max(0, pictures.indexOf(kind)), u = (i % 4) / 4, v = 1 - (floor(i / 4) + 1) / 4, h = s / 2, e = 0.004;
  m.beam("plain", IRON, [x, y + s + 0.2, z], [x, y + s + 0.2, z + s + 0.45], 0.045).beam("plain", IRON, [x, y + s - 0.25, z], [x, y + s + 0.18, z + 0.62], 0.028).ball("gilt", BRASS, x, y + s + 0.2, z + s + 0.47, 0.09);
  const c = z + 0.3 + h; for (const k of [-1, 1]) m.beam("plain", IRON, [x, y + s, c + k * h * 0.8], [x, y + s + 0.2, c + k * h * 0.8], 0.014);
  m.quad("sign", 0xffffff, V(x, y, c + h), V(x, y, c - h), V(x, y + s, c - h), V(x, y + s, c + h), [[u, v + e], [u + 0.25, v + e], [u + 0.25, v + 0.25 - e], [u, v + 0.25 - e]]);
}
export function chimney(m, x, y, z, h, pots = 2) {
  m.at(x, y, z, chance(-0.1, 0.1), () => {
    m.box("brick", 0xe8d8cc, 0, h / 2 - 1, 0, 0.42 + pots * 0.36, h + 2, 0.75).box("brick", 0xcabbb0, 0, h - 0.2, 0, 0.56 + pots * 0.36, 0.22, 0.9).box("brick", 0xe8d8cc, 0, h, 0, 0.48 + pots * 0.36, 0.2, 0.82);
    for (let i = 0; i < pots; i++) m.lathe("plain", one([0xa8603c, 0x98583a, 0xb87850]), (i - (pots - 1) / 2) * 0.4, h + 0.08, 0, [[0.15, 0], [0.12, 0.1], [0.11, 0.46], [0.14, 0.5], [0.13, 0.58], [0.08, 0.58], [0.07, 0.3]], 9);
  }, 1, chance(-0.02, 0.02), chance(-0.035, 0.035));
}
// What stands in a shop window: `fill(m, i, n)` sets down one thing at the origin.
function showcase(m, a, b, sill, top, fill) {
  const D = 0.95, dark = 0x9a7c5e, n = max(1, round((b - a) / 0.42));
  m.quad("inside", dark, V(a, sill, -D), V(b, sill, -D), V(b, top, -D), V(a, top, -D)).quad("inside", dark, V(a, sill, 0), V(a, sill, -D), V(a, top, -D), V(a, top, 0)).quad("inside", dark, V(b, sill, -D), V(b, sill, 0), V(b, top, 0), V(b, top, -D)).quad("inside", tone(dark, 1.2), V(a, sill, 0.4), V(b, sill, 0.4), V(b, sill, -D), V(a, sill, -D)).quad("inside", tone(dark, 0.6), V(a, top, -D), V(b, top, -D), V(b, top, 0.1), V(a, top, 0.1));
  if (!fill) return;
  // Low things in front, a shelf of more behind.
  const shelf = sill + (top - sill) * 0.52; m.box("oak", 0xd8b890, (a + b) / 2, shelf - 0.02, -D + 0.2, b - a, 0.035, 0.36);
  for (let i = 0; i < n; i++) { const x = a + (i + 0.5) * (b - a) / n; m.at(x, sill, -0.16 - 0.14 * (i % 2), chance(-0.4, 0.4), () => fill(m, i, 0)); m.at(x, shelf, -D + 0.2, chance(-0.4, 0.4), () => fill(m, i + 3, 1)); }
}
// The painted front of a shop, `H` high. Gives back where its door is.
function front(m, w, H, o) {
  const c = o.colour, dark = tone(c, 0.72), sill = o.sill ?? 0.72, head = H - 0.74, door = o.door ?? 1, dw = o.enter ? 1.16 : 1.02, out = o.bow === false ? 0.1 : min(0.42, w * 0.07);
  const dx = door ? door * (w / 2 - dw / 2 - 0.34) : 0;
  // Fascia with its name, cornice above, posts at either end.
  m.box("paint", c, 0, H - 0.4, 0.02, w - 0.04, 0.66, 0.34).box("paint", dark, 0, H - 0.05, 0.14, w + 0.04, 0.1, 0.6).box("paint", c, 0, H + 0.02, 0.18, w + 0.1, 0.07, 0.72).box("tiles", 0x8f9296, 0, H + 0.08, 0.1, w, 0.06, 0.6);
  const n = min(w - 0.7, o.name.length > 20 ? w - 0.7 : 0.26 * o.name.length + 1), [u0, v0, u1, v1] = boardUv(o.name, o.field ?? "#" + new T.Color(tone(c, 0.55)).getHexString(), o.ink ?? "#e3c274");
  m.quad("board", 0xffffff, V(-n / 2, H - 0.67, 0.2), V(n / 2, H - 0.67, 0.2), V(n / 2, H - 0.15, 0.2), V(-n / 2, H - 0.15, 0.2), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  for (const e of [-1, 1]) { m.box("paint", c, e * (w / 2 - 0.15), (H - 0.7) / 2 - 0.4, 0.1, 0.3, H + 0.1, 0.26).box("paint", dark, e * (w / 2 - 0.15), 0.15, 0.13, 0.34, 0.34, 0.3).box("paint", dark, e * (w / 2 - 0.15), H - 0.4, 0.24, 0.24, 0.62, 0.2).box("paint", dark, e * (w / 2 - 0.15), (head + 0.3) / 2, 0.235, 0.12, head - 0.7, 0.02); }
  // The door, set back, with glass in the upper half and a step worn hollow.
  m.box("flags", 0xc8c0b4, dx, -0.07, 0.24, dw + 0.4, 0.16, 0.9); for (const e of [-1, 1]) m.box("paint", c, dx + e * (dw / 2 + 0.08), head / 2, -0.05, 0.16, head, 0.42);
  m.box("paint", o.leaf ?? dark, dx, 1.05, -0.28, dw, 2.1, 0.07); for (const y of [0.42, 0.72]) m.box("paint", tone(o.leaf ?? dark, 1.35), dx, y, -0.24, dw - 0.3, 0.2, 0.03);
  pane(m, dx - dw / 2 + 0.16, dx + dw / 2 - 0.16, 1, 1.92, -0.235); pane(m, dx - dw / 2, dx + dw / 2, 2.14, head, -0.27); m.box("paint", c, dx, 2.12, -0.24, dw, 0.08, 0.12).ball("gilt", BRASS, dx + dw / 2 - 0.12, 1, -0.2, 0.075); for (const e of [-1, 0, 1]) m.box("paint", dark, dx + e * (dw / 2 - 0.16), 1.46, -0.23, 0.035, 0.94, 0.03);
  // The windows: a bow of small panes, or flat ones with old glass.
  const runs = door ? [door > 0 ? [-w / 2 + 0.3, dx - dw / 2 - 0.16] : [dx + dw / 2 + 0.16, w / 2 - 0.3]] : [[-w / 2 + 0.3, -dw / 2 - 0.16], [dw / 2 + 0.16, w / 2 - 0.3]];
  for (const [a, b] of runs) {
    if (b - a < 0.5) continue;
    showcase(m, a, b, sill, head, o.goods);
    const N = max(3, round((b - a) / 0.46)), P = (i) => { const t = i / N; return [a + (b - a) * t, 0.08 + out * sin(PI * min(1, max(0, t))) ** 0.65]; }, rows = 4;
    for (let i = 0; i < N; i++) {
      const [x0, z0] = P(i), [x1, z1] = P(i + 1), l = hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, wall = (y0, y1, mat, col, k = 0) => m.quad(mat, col, V(x0 + nx * k, y0, z0 + nz * k), V(x1 + nx * k, y0, z1 + nz * k), V(x1 + nx * k, y1, z1 + nz * k), V(x0 + nx * k, y1, z0 + nz * k));
      wall(-0.5, sill, "paint", c); wall(0.14, sill - 0.14, "paint", dark, 0.012); wall(sill, head, "glass", 0xffffff);
      m.quad("paint", c, V(x0, sill, z0 + 0.06), V(x1, sill, z1 + 0.06), V(x1, sill, 0), V(x0, sill, 0)).quad("paint", dark, V(x0, head, 0), V(x1, head, 0), V(x1, head, z1 + 0.04), V(x0, head, z0 + 0.04));
      for (let r = 0; r <= rows; r++) { const y = sill + (head - sill) * r / rows; m.beam("paint", c, [x0, y, z0], [x1, y, z1], r % rows ? 0.026 : 0.09, r % rows ? 0.026 : 0.08); }
      m.beam("paint", c, [x0, sill, z0], [x0, head, z0], i ? 0.03 : 0.09); if (i === N - 1) m.beam("paint", c, [x1, sill, z1], [x1, head, z1], 0.09);
    }
  }
  if (o.awning) {
    const [a, b] = runs[0], N = round((b - a) / 0.3); for (let i = 0; i < N; i++) { const x0 = a + (b - a) * i / N, x1 = a + (b - a) * (i + 1) / N, col = i % 2 ? 0xe8e0cc : o.awning; m.quad("cloth", col, V(x0, H - 0.98, 0.98), V(x1, H - 0.98, 0.98), V(x1, H - 0.62, 0.22), V(x0, H - 0.62, 0.22)).poly("cloth", col, [V(x0, H - 0.98, 0.98), V((x0 + x1) / 2, H - 1.2, 0.99), V(x1, H - 0.98, 0.98)]); }
  }
  if (o.sign) hanging(m, -door * (w / 2 - 0.35) || w / 2 - 0.3, H + (o.pent ? 0.95 : 0.45), 0.3, o.sign, 0.95);
  lantern(m, dx - (door || 1) * (dw / 2 + 0.3), o.pent ? H - 0.42 : H + 0.35, o.pent ? 1.2 : 0.72);
  return dx;
}
// ---- What has been added to it since ---------------------------------------
const COPPER_ROOF = 0x9cc4b4;
const cell = () => { const c = floor(chance(0, 2)) / 2, r = floor(chance(0, 4)) / 4; return [[c, r], [c + 0.5, r], [c + 0.5, r + 0.25], [c, r + 0.25]]; };
const leaves = (m, x, y, z, n, w, d = 0.16) => { for (let i = 0; i < n; i++) m.ball("cloth", one([0x4a6e30, 0x5c8038, 0x3c5a2a, 0x6a8a3e]), x + chance(-w / 2, w / 2), y + chance(-0.16, 0.24), z + chance(-d, d), chance(0.16, 0.34), chance(0.16, 0.36), chance(0.14, 0.26), 5); };
// A window that leans out over the street in three faces, on a tapering foot, with a roof of its own.
function oriel(m, x, y, z, W, h, d, c, roof) {
  const dark = tone(c, 0.68), k = min(0.42, W * 0.24), P = [[-W / 2, z - 0.02], [-W / 2 + k, z + d], [W / 2 - k, z + d], [W / 2, z - 0.02]];
  m.at(x, 0, 0, 0, () => {
    for (let i = 0; i < 3; i++) {
      const [a, za] = P[i], [b, zb] = P[i + 1], n = i === 1 ? max(2, round((b - a) / 0.55)) : 1, face = (y0, y1, mat, col, s = 1, uv) => m.quad(mat, col, V(a * s, y0, z + (za - z) * s), V(b * s, y0, z + (zb - z) * s), V(b, y1, zb), V(a, y1, za), uv);
      face(y, y + 0.5, "paint", c); m.quad("paint", dark, V(a * 0.3, y - 0.75, z), V(b * 0.3, y - 0.75, z), V(b, y, zb), V(a, y, za)); face(y + h - 0.2, y + h, "paint", dark);
      for (let j = 0; j < n; j++) { const L = (t, Y) => V(a + (b - a) * t, Y, za + (zb - za) * t); m.quad("pane", 0xffffff, L(j / n, y + 0.5), L((j + 1) / n, y + 0.5), L((j + 1) / n, y + h - 0.2), L(j / n, y + h - 0.2), cell()); const e = L(j / n, 0); m.beam("paint", c, [e.x, y, e.z], [e.x, y + h, e.z], 0.09); }
      for (const q of [0.03, 0.5, h - 0.2, h]) m.beam("paint", q === 0.5 ? dark : c, [a, y + q, za + 0.02], [b, y + q, zb + 0.02], 0.1, 0.09);
      m.quad("tiles", roof, V(a * 1.12, y + h, z + (za - z) * 1.18), V(b * 1.12, y + h, z + (zb - z) * 1.18), V(b * 0.45, y + h + 0.62, z), V(a * 0.45, y + h + 0.62, z));
    }
    m.beam("paint", c, [P[3][0], y, P[3][1]], [P[3][0], y + h, P[3][1]], 0.09);
  });
}
function balcony(m, w, y, z, c) {
  const d = 0.72, W = w - 0.7; m.box("planks", SOOT, 0, y, z + d / 2, W, 0.1, d); for (const e of [-0.42, 0, 0.42]) m.beam("timber", SOOT, [e * W, y - 0.62, z], [e * W, y - 0.05, z + d - 0.08], 0.1);
  const n = round(W / 0.24); for (let i = 0; i <= n; i++) m.beam("plain", IRON, [-W / 2 + i * W / n, y + 0.05, z + d - 0.04], [-W / 2 + i * W / n, y + 0.92, z + d - 0.04], 0.022);
  for (const q of [0.14, 0.92]) m.beam("plain", IRON, [-W / 2, y + q, z + d - 0.04], [W / 2, y + q, z + d - 0.04], 0.045); for (const e of [-1, 1]) m.beam("plain", IRON, [e * W / 2, y + 0.92, z], [e * W / 2, y + 0.92, z + d - 0.04], 0.04);
  for (const e of [-0.33, 0.3]) { m.box("planks", c, e * W, y + 0.2, z + d - 0.2, 0.7, 0.26, 0.24); leaves(m, e * W, y + 0.45, z + d - 0.16, 9, 0.8); }
  leaves(m, W * 0.42, y - 0.12, z + d, 6, 0.5, 0.06);
}
function turret(m, x, y0, y1, z, r, mat, col, trim, roof) {
  const h = y1 - y0; m.lathe(mat, col, x, y0, z, [[0.05, -1], [r * 0.7, -0.45], [r, 0], [r, h]], 14); for (const q of [0, h * 0.5, h]) m.tube("timber", SOOT, x, y0 + q - 0.06, z, r + 0.07, 0.14, 14);
  for (const q of [0.12, 0.62]) if (h > 1.8) for (const a of [-0.9, 0, 0.9]) m.at(x + sin(a) * (r + 0.01), y0 + h * q, z + cos(a) * (r + 0.01), a, () => { pane(m, -0.24, 0.24, 0, h * 0.3, 0.03); for (const e of [-1, 0, 1]) m.box("paint", trim, e * 0.25, h * 0.15, 0.04, 0.05, h * 0.32, 0.05); for (const e of [0, 0.15, 0.3]) m.box("paint", trim, 0, h * e, 0.04, 0.54, 0.05, 0.05); });
  m.lathe("tiles", roof, x, y1 + 0.06, z, [[r + 0.3, 0], [r * 0.8, 0.5], [r * 0.36, 1.5], [0.05, 2.7]], 14).lathe("gilt", BRASS, x, y1 + 2.7, z, [[0.05, 0], [0.13, 0.12], [0.03, 0.26], [0.02, 0.7], [0, 0.72]], 8);
}
// What the house sells, a good deal larger than life, on an iron arm.
const big = {
  scissors(m) { for (const e of [-1, 1]) m.at(0, 0, e * 0.02, 0, () => { m.beam("gilt", BRASS, [0, 0, 0], [e * 0.34, 1.02, 0], 0.13, 0.04).beam("gilt", BRASS, [0, 0, 0], [-e * 0.2, -0.36, 0], 0.09, 0.05); for (let i = 0; i < 10; i++) { const a = i * PI / 5, b = a + PI / 5; m.beam("gilt", BRASS, [-e * 0.31 + 0.2 * sin(a), -0.58 + 0.25 * cos(a), 0], [-e * 0.31 + 0.2 * sin(b), -0.58 + 0.25 * cos(b), 0], 0.07); } }); },
  cauldrons(m) { for (const [x, y, r, c] of [[-0.34, -0.5, 0.34, 0xa02a24], [0.36, -0.42, 0.3, 0xb8683c], [0.04, -1.06, 0.38, 0x8c2420]]) { m.beam("plain", IRON, [x, y + r * 1.6, 0], [x * 0.3, 0.72, 0], 0.03); m.at(x, y, 0, 0.6, () => m.lathe("gilt", c, 0, 0, 0, [[0, 0], [0.6 * r, 0.05 * r], [r, 0.7 * r], [0.84 * r, 1.35 * r], [r, 1.5 * r], [r, 1.62 * r], [0.8 * r, 1.6 * r], [0, 1.2 * r]], 16), 1, 0, x * 0.5); } },
  quill(m) { m.beam("oak", 0xe8dcc0, [-0.3, -1.1, 0], [0.06, 0.2, 0], 0.05); for (let i = 0; i < 12; i++) { const t = i / 12, x = -0.12 + 0.36 * t + 0.16 * t * t, y = -0.4 + 1.6 * t, l = 0.34 * sin(PI * (0.14 + 0.8 * t)); for (const e of [-1, 1]) m.quad("cloth", i % 2 ? 0x2a5a8a : 0x3a78a8, V(x, y, 0), V(x + e * l, y + 0.2, 0.03), V(x + e * l * 0.9, y + 0.36, 0.03), V(x + 0.03, y + 0.15, 0)); } },
  broom(m) { m.beam("oak", 0xb8845a, [-0.6, 0.62, 0], [0.5, -0.3, 0], 0.075); m.at(0.45, -0.26, 0, 0, () => m.lathe("cloth", 0xb89a58, 0, 0, 0, [[0.05, 0], [0.2, 0.3], [0.2, 0.62], [0.08, 1.1], [0, 1.12]], 10).tube("gilt", BRASS, 0, 0.02, 0, 0.09, 0.1, 10), 1, 0, 2.27); },
  book(m) { m.at(0, 0, 0, 0, () => { for (const e of [-1, 1]) m.at(0, 0, 0, e * 0.35, () => m.box("paint", 0x8a2420, e * 0.45, 0, 0, 0.9, 1.25, 0.07).box("cloth", 0xeadfc4, e * 0.43, 0, 0.09, 0.8, 1.14, 0.12)); }); },
  mortar(m) { m.lathe("gilt", BRASS, 0, -0.75, 0, [[0.34, 0], [0.32, 0.12], [0.14, 0.24], [0.4, 0.5], [0.5, 1], [0.56, 1.04], [0.46, 1.04], [0.3, 0.5]], 18).beam("gilt", 0xd0a850, [0.06, 0, 0], [0.55, 0.85, 0], 0.13); },
  teapot(m) { m.ball("paint", 0xb85a78, 0, -0.35, 0, 1.15, 0.95, 1.15, 16).ball("paint", 0x7a3550, 0, 0.13, 0, 0.5, 0.2, 0.5, 12).ball("gilt", BRASS, 0, 0.27, 0, 0.16).beam("paint", 0xb85a78, [0.45, -0.4, 0], [0.95, 0.05, 0], 0.16); for (let i = 0; i < 7; i++) { const a = PI + 0.4 + i * 0.36, b = a + 0.36; m.beam("paint", 0x7a3550, [-0.55 + 0.32 * sin(a), -0.32 + 0.32 * cos(a), 0], [-0.55 + 0.32 * sin(b), -0.32 + 0.32 * cos(b), 0], 0.09); } },
  bottle(m, c = 0x5a3a8a) { m.lathe("gilt", c, 0, -0.95, 0, [[0, 0], [0.48, 0.02], [0.56, 0.4], [0.4, 0.8], [0.14, 1.02], [0.14, 1.36], [0.2, 1.4], [0.2, 1.46], [0, 1.46]], 18).lathe("oak", 0xa87c50, 0, 0.5, 0, [[0.13, 0], [0.15, 0.24], [0, 0.26]], 10).box("cloth", 0xeadfc4, 0, -0.5, 0.5, 0.5, 0.34, 0.04); },
  cone(m) { m.lathe("oak", 0xd8a05a, 0, -1.15, 0, [[0, 0], [0.4, 1.05], [0.3, 1.05]], 14); for (const [x, y, c] of [[-0.18, 0.05, 0xe89ab0], [0.2, 0.05, 0xb8e0c0], [0, 0.42, 0xf4e8c0]]) m.ball("cloth", c, x, y, 0, 0.56, 0.52, 0.56, 12); m.ball("paint", 0xc02030, 0, 0.74, 0, 0.16); },
  star(m) { for (let i = 0; i < 5; i++) { const a = i * PI * 0.4; for (const e of [-1, 1]) m.poly("gilt", 0xd8b050, e > 0 ? [V(0, 0, 0.16), V(0.3 * sin(a + PI / 5), 0.3 * cos(a + PI / 5), 0), V(0.75 * sin(a), 0.75 * cos(a), 0), V(0.3 * sin(a - PI / 5), 0.3 * cos(a - PI / 5), 0)].reverse() : [V(0, 0, -0.16), V(0.3 * sin(a + PI / 5), 0.3 * cos(a + PI / 5), 0), V(0.75 * sin(a), 0.75 * cos(a), 0), V(0.3 * sin(a - PI / 5), 0.3 * cos(a - PI / 5), 0)]); } },
  key(m) { m.beam("gilt", BRASS, [0, -0.9, 0], [0, 0.25, 0], 0.11); for (const [y, l] of [[-0.86, 0.36], [-0.62, 0.26]]) m.box("gilt", BRASS, l / 2, y, 0, l, 0.12, 0.08); for (let i = 0; i < 12; i++) { const a = i * PI / 6, b = a + PI / 6; m.beam("gilt", BRASS, [0.28 * sin(a), 0.52 + 0.28 * cos(a), 0], [0.28 * sin(b), 0.52 + 0.28 * cos(b), 0], 0.1); } },
  hat(m) { m.lathe("paint", 0x4a2a6a, 0, -0.55, 0, [[0, 0], [0.8, 0.02], [0.82, 0.07], [0.42, 0.14], [0.3, 0.7], [0.12, 1.2], [0, 1.45]], 18).tube("gilt", BRASS, 0, -0.4, 0, 0.435, 0.12, 18); },
};
function emblem(m, kind, x, y, z) {
  m.beam("plain", IRON, [x, y + 0.92, z - 0.2], [x, y + 0.92, z + 1.5], 0.06).beam("plain", IRON, [x, y + 0.2, z - 0.1], [x, y + 0.9, z + 0.8], 0.04).ball("gilt", BRASS, x, y + 0.92, z + 1.52, 0.13); m.beam("plain", IRON, [x, y + 0.92, z + 0.95], [x, y + 0.6, z + 0.95], 0.03);
  m.at(x, y - 0.1, z + 0.95, PI / 2 - 0.5 * (x < 0 ? -1 : 1), () => big[kind](m), 0.92);
}
function extras(m, w, o, levels, H, top, out) {
  const roof = o.tin ? COPPER_ROOF : o.tiles ?? 0x8d9094, [y0, z0] = levels[0] ?? [H, 0], mat = o.wall ?? "plaster", col = o.tone ?? 0xf0e4cc, trim = o.trim ?? 0xe4dcc8;
  // A low roof of old shingles or green copper right over the window, where one could nearly touch it.
  if (o.pent) { const lo = H + 0.08, hi = H + 0.72, n = round(w / 0.5); for (let i = 0; i < n; i++) { const a = -w / 2 + i * w / n, b = a + w / n, d = chance(-0.05, 0.05); m.quad(o.tin ? "plain" : "tiles", new T.Color(roof).multiplyScalar(chance(0.86, 1.1)).getHex(), V(a, lo + d, 1.08), V(b, lo + d, 1.08), V(b, hi, z0 - 0.02), V(a, hi, z0 - 0.02)); if (o.tin) m.beam("plain", tone(roof, 0.8), [a, lo + d + 0.03, 1.08], [a, hi + 0.03, z0], 0.05); } m.box("timber", SOOT, 0, lo - 0.05, 1.02, w, 0.1, 0.1).quad("planks", SOOT, V(-w / 2, lo - 0.04, 0.1), V(w / 2, lo - 0.04, 0.1), V(w / 2, lo - 0.04, 1.06), V(-w / 2, lo - 0.04, 1.06)); for (const e of [-1, 1]) { m.poly("planks", SOOT, e > 0 ? [V(w / 2, lo, 0), V(w / 2, lo, 1.08), V(w / 2, hi, z0)].reverse() : [V(-w / 2, lo, 0), V(-w / 2, lo, 1.08), V(-w / 2, hi, z0)]); m.beam("timber", SOOT, [e * (w / 2 - 0.12), H - 0.72, 0.24], [e * (w / 2 - 0.12), lo - 0.06, 0.98], 0.1); } }
  for (const [x, f, W, c] of o.bays ?? []) { const l = levels[f]; if (l) oriel(m, x * w, l[0] + 0.5, l[1], W, min(2, l[2] - 0.55), 0.62, c, roof); }
  if (o.balcony != null && levels[o.balcony]) balcony(m, w, levels[o.balcony][0] + 0.04, levels[o.balcony][1], o.colour ?? WOOD);
  if (o.turret) turret(m, o.turret * (w / 2 - 0.8), (levels[1] ?? levels[0])[0] + 0.5, top + 0.4, out + 0.05, 0.72, mat, col, trim, o.tiles ?? 0x7c8490);
  if (o.big) emblem(m, o.big, (o.hung ?? 0.05) * w, (levels[1] ?? [top])[0] + (levels[1] ? 0.4 : -1.1), levels[1]?.[1] ?? out);
}
function gable(m, w, z, y, h, mat, col, frame) {
  m.poly(mat, col, [V(-w / 2, y, z), V(w / 2, y, z), V(0, y + h, z)]);
  if (!frame) return;
  m.beam("timber", frame, [0, y, z + 0.03], [0, y + h, z + 0.03], 0.16, 0.1); for (const e of [-1, 1]) m.beam("timber", frame, [e * w * 0.25, y, z + 0.03], [e * w * 0.25, y + h * 0.48, z + 0.03], 0.14, 0.08).beam("timber", frame, [e * w * 0.42, y + 0.05, z + 0.03], [0, y + h * 0.62, z + 0.03], 0.12, 0.08);
}
function tiled(m, a, b, c, d, col, thick = 0.1) { // Four corners of a slope, anticlockwise from outside.
  const n = V(0, 0, 0).crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize().multiplyScalar(thick), q = [a, b, c, d], t = q.map((p) => p.clone().add(n));
  m.quad("tiles", col, ...t); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad("timber", SOOT, q[i], q[j], t[j], t[i]); } m.quad("timber", SOOT, q[3], q[2], q[1], q[0]);
}
const ROOFS = [0xb09a8c, 0x8d9094, 0xb08468, 0x9a8a80, 0x7f868c, 0xa8785c];
// One of the owner's models needs only its name, its sign, a light and a step.
function board(m, w, o) {
  const y = o.board ?? 3, n = min(w - 0.5, o.name.length > 20 ? w - 0.5 : 0.26 * o.name.length + 1), [u0, v0, u1, v1] = boardUv(o.name, o.field ?? "#" + new T.Color(tone(o.colour, 0.55)).getHexString(), o.ink ?? "#e3c274"), z = o.face ?? 0.1;
  m.box("paint", tone(o.colour, 0.72), 0, y, z, n + 0.16, 0.62, 0.1).quad("board", 0xffffff, V(-n / 2, y - 0.26, z + 0.055), V(n / 2, y - 0.26, z + 0.055), V(n / 2, y + 0.26, z + 0.055), V(-n / 2, y + 0.26, z + 0.055), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  if (o.sign) hanging(m, o.hang ?? w / 2 - 0.25, y + 0.5, z - 0.05, o.sign);
  lantern(m, o.lamp ?? -0.95, y - 1.15, z + 0.62, 0.9);
}
function named(m, w, o) {
  if (o.name) board(m, w, o);
  // Walls and stones either side, where the model is narrower than its plot.
  if (o.set) m.box("brick", 0xa89a90, 0, 3.4, -(o.back ?? 1.1), w + 0.1, 8, 0.4).slab("flags", 0xa89f94, -w / 2, w / 2, -1.2, -0.02, -(o.back ?? 1.1) - 0.1, 0.5, "d");
  if (o.back) for (const e of [-1, 1]) m.box("brick", 0xa89a90, e * (w / 2 + 0.02), 3.4, -o.back / 2 - 0.1, 0.24, 8, o.back);
}
// A whole house. `o`: shop front, floors, how far each leans out, what it is built of.
export function house(m, w, o) {
  const H = o.high ?? 3.35, D = o.deep ?? 7, floors = o.floors ?? 2, frame = o.frame, mat = o.wall ?? "plaster", col = o.tone ?? 0xf0e4cc, lean = o.lean ?? 0.34, trim = o.trim ?? 0xe4dcc8;
  if (o.model) return named(m, w, o);
  // Footings, and what can be seen of the sides.
  m.box("flags", 0xa89f94, 0, -1.2, -0.06, w, 2.4, 0.2, "udb").slab(mat, col, -w / 2, w / 2, -0.4, H, -D, -0.02, "udf");
  m.box(mat, col, 0, H - 0.2, -0.1, w, 0.8, 0.14, "udlrb");
  const door = o.name ? front(m, w, H, o) : plainFront(m, w, H, o);
  let y = H, z = 0; const levels = [];
  for (let f = 0; f < floors; f++) {
    const h = (o.storey ?? 2.65) * (1 - f * 0.05); z += lean * (f || 1.0) * (f ? 0.8 : 1); levels.push([y, z, h]);
    m.at(0, 0, 0, 0, () => {
      const n = max(1, floor((w - 0.5) / (o.every ?? 1.75))), ww = o.wide ?? 0.98, wh = min(1.42, h - 1.12), holes = [];
      for (let i = 0; i < n; i++) holes.push({ x: ((i + 0.5) / n - 0.5) * (w - 0.5), i });
      m.wall(mat, col, [w / 2, z], [-w / 2, z], y, y + h, holes.map(({ x }) => ({ at: w / 2 - x, y: y + 0.72, w: ww, h: wh, deep: 0.14, arch: false })));
      m.slab(mat, col, -w / 2, w / 2, y, y + h, -D, z, "udfb").quad("planks", SOOT, V(-w / 2, y, 0), V(w / 2, y, 0), V(w / 2, y, z), V(-w / 2, y, z)).quad(mat, col, V(w / 2, y, -D), V(-w / 2, y, -D), V(-w / 2, y + h, -D), V(w / 2, y + h, -D));
      for (const { x, i } of holes) casement(m, x, y + 0.72, ww, wh, z, trim, { flowers: !!o.flowers && (i + f) % 2 === 0, shutters: o.shutters });
      if (z > 0.05) { m.box("timber", frame ?? SOOT, 0, y + 0.02, z - 0.04, w + 0.04, 0.24, 0.24); const k = round(w / 0.52); for (let i = 0; i <= k; i++) m.box("timber", frame ?? SOOT, -w / 2 + 0.08 + i * (w - 0.16) / k, y - 0.14, z - 0.2, 0.13, 0.15, 0.44); }
      if (frame) {
        const T_ = 0.05; m.box("timber", frame, 0, y + h - 0.08, z + 0.01, w, 0.17, 0.1).box("timber", frame, 0, y + 0.6, z + 0.01, w, 0.12, 0.09);
        for (const e of [-1, 1]) { m.box("timber", frame, e * (w / 2 - 0.09), y + h / 2, z + 0.02, 0.2, h, 0.12); m.box("timber", frame, e * w / 2, y + h / 2, z - 0.1, 0.06, h, 0.2); }
        for (const { x, i } of holes) { for (const e of [-1, 1]) m.box("timber", frame, x + e * (ww / 2 + 0.12), y + h / 2, z + 0.01, 0.13, h, 0.09); const next = holes[i + 1]; if (next && next.x - x > ww + 0.7) { const a = x + ww / 2 + 0.2, b = next.x - ww / 2 - 0.2; m.beam("timber", frame, [i % 2 ? a : b, y + 0.66, z + T_ - 0.01], [i % 2 ? b : a, y + h - 0.16, z + T_ - 0.01], 0.12, 0.07); } }
        const gap = (w - ww) / 2 - holes[n - 1].x; for (const e of [-1, 1]) if (gap > 0.5) m.beam("timber", frame, [e * (w / 2 - 0.2), y + 0.66, z + 0.04], [e * (w / 2 - gap + 0.1), y + h - 0.16, z + 0.04], 0.12, 0.07);
      } else if (mat === "brick") { for (const { x } of holes) m.box("flags", 0xd8d0c2, x, y + 0.72 + wh + 0.13, z + 0.02, ww + 0.3, 0.2, 0.08); m.box("flags", 0xcfc6b8, 0, y + 0.04, z + 0.03, w, 0.16, 0.12); }
    });
    y += h;
  }
  extras(m, w, o, levels, H, y, z);
  // The roof: its gable to the street, or its eaves, with a dormer.
  const r = o.roof ?? "gable", rt = o.tiles ?? one(ROOFS), over = 0.3;
  if (r === "gable") {
    const h = w * (o.pitch ?? 0.72); gable(m, w, z, y, h, mat, col, frame);
    if (w > 4.4) { m.at(0, 0, 0, 0, () => { m.box("timber", frame ?? SOOT, 0, y + h * 0.33, z + 0.02, 0.9, 1.06, 0.08); pane(m, -0.36, 0.36, y + h * 0.33 - 0.44, y + h * 0.33 + 0.44, z + 0.07); m.box("paint", trim, 0, y + h * 0.33, z + 0.08, 0.04, 0.88, 0.03).box("paint", trim, 0, y + h * 0.33, z + 0.08, 0.72, 0.04, 0.03); }); }
    const k = over / (w / 2), low = y - h * k; for (const e of [-1, 1]) { const A = V(e * (w / 2 + over), low, z + over), B = V(e * (w / 2 + over), low, -D), C = V(0, y + h, -D), Q = V(0, y + h, z + over); e > 0 ? tiled(m, A, B, C, Q, rt) : tiled(m, B, A, Q, C, rt); m.beam("timber", frame ?? 0x9a8a78, [e * (w / 2 + over), low + 0.02, z + over + 0.03], [0, y + h + 0.02, z + over + 0.03], 0.24, 0.06); }
    gable(m, w, -D, y, h, mat, col); m.beam("timber", SOOT, [0, y + h + 0.1, z + over], [0, y + h + 0.1, -D], 0.2, 0.14);
    if (o.stack !== 0) chimney(m, (o.stack ?? 1) * w * 0.3, y + h * 0.35, -D * 0.45, h * 0.65 + 1.5, o.pots ?? 2);
  } else {
    const h = (D + z) * 0.5 * (o.pitch ?? 0.95), mid = (z - D) / 2, k = 0.36 / ((D + z) / 2), low = y - h * k; tiled(m, V(-w / 2 - 0.1, low, z + 0.36), V(w / 2 + 0.1, low, z + 0.36), V(w / 2 + 0.1, y + h, mid), V(-w / 2 - 0.1, y + h, mid), rt); tiled(m, V(w / 2 + 0.1, low, -D - 0.36), V(-w / 2 - 0.1, low, -D - 0.36), V(-w / 2 - 0.1, y + h, mid), V(w / 2 + 0.1, y + h, mid), rt);
    for (const e of [-1, 1]) m.poly(mat, col, e > 0 ? [V(w / 2, y, z), V(w / 2, y, -D), V(w / 2, y + h, mid)] : [V(-w / 2, y, -D), V(-w / 2, y, z), V(-w / 2, y + h, mid)]);
    m.box("timber", frame ?? SOOT, 0, y - 0.05, z + 0.2, w, 0.16, 0.36);
    const n = w > 6.4 ? 2 : 1; for (let i = 0; i < n; i++) {
      const x = n > 1 ? (i - 0.5) * w * 0.5 : 0, W = 1.35, zf = z - 0.5, yb = y + h * 0.16, zb = mid + 0.4;
      m.slab(mat, col, x - W / 2, x + W / 2, yb - 0.4, yb + 1.35, zb, zf, "udfb").box(mat, col, x, yb + 0.4, zf - 0.03, W, 1.9, 0.06, "udlrb"); pane(m, x - 0.42, x + 0.42, yb + 0.2, yb + 1.15, zf + 0.02); for (const e of [-1, 0, 1]) m.box("paint", trim, x + e * 0.44, yb + 0.68, zf + 0.03, 0.06, 1, 0.05); for (const q of [0.2, 0.7, 1.16]) m.box("paint", trim, x, yb + q, zf + 0.03, 0.9, 0.06, 0.05);
      m.at(x, 0, 0, 0, () => { m.poly(mat, col, [V(-W / 2, yb + 1.35, zf), V(W / 2, yb + 1.35, zf), V(0, yb + 2.1, zf)]); for (const e of [-1, 1]) { const A = V(e * (W / 2 + 0.16), yb + 1.18, zf + 0.2), B = V(e * (W / 2 + 0.16), yb + 1.18, zb - 1), C = V(0, yb + 2.12, zb - 1), Q = V(0, yb + 2.12, zf + 0.2); e > 0 ? tiled(m, A, B, C, Q, rt, 0.07) : tiled(m, B, A, Q, C, rt, 0.07); } });
    }
    if (o.stack !== 0) chimney(m, (o.stack ?? 1) * (w / 2 - 0.6), y + h * 0.55, mid, h * 0.45 + 1.6, o.pots ?? 3);
  }
  return { door, top: y, out: z };
}
function plainFront(m, w, H, o) {
  const mat = o.wall ?? "plaster", col = o.tone ?? 0xf0e4cc, dx = (o.door ?? 1) * (w / 2 - 0.95); m.wall(mat, col, [w / 2, 0], [-w / 2, 0], -0.4, H, w > 3.6 ? [{ at: w / 2 + (o.door ?? 1) * 0.7, y: 1, w: 1.2, h: 1.3, deep: 0.14, arch: false }] : []);
  if (w > 3.6) casement(m, -(o.door ?? 1) * 0.7, 1, 1.2, 1.3, 0, o.trim ?? 0xd8d0bc, { shutters: o.shutters });
  m.box("planks", o.leaf ?? 0x6a5a4a, dx, 1.02, 0.03, 0.98, 2.08, 0.08).box("timber", WOOD, dx, 2.14, 0.06, 1.3, 0.16, 0.14); for (const e of [-1, 1]) m.box("timber", WOOD, dx + e * 0.57, 1.05, 0.05, 0.15, 2.14, 0.13); for (const y of [0.4, 1.7]) m.box("plain", IRON, dx, y, 0.08, 0.9, 0.06, 0.02); m.ball("gilt", BRASS, dx + 0.36, 1, 0.11, 0.07).box("flags", 0xc0b8ac, dx, -0.06, 0.3, 1.3, 0.14, 0.6);
  return dx;
}
// Stands a house with its front on the line from a to b, both [x, z], the street to its left hand side
// walking from a to b. Gives back the middle, the way it faces, and its width.
export const lot = (a, b) => { const w = hypot(b[0] - a[0], b[1] - a[1]), yaw = atan2(b[1] - a[1], -(b[0] - a[0])); return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w, yaw }; };
