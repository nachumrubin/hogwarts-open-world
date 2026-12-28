// The greenhouses behind the castle. "They all went out of the castle by a back door" to the
// long glass houses, each with a door standing open at either end, benches of growing things
// down both sides, and ferns hung from the ridge.
import * as T from "three";
import { camera, clock, day, lampPower, scene } from "../kit";
import { locators, rand, range, seeded } from "../land";
import { fetchModel } from "./Served";
import { GROUND as G, slab } from "./Frame";

const { abs, sin, cos, PI, hypot, min } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const W = 14, D = 7, H = 3, RISE = 2.4, DOOR = 1.15, LINTEL = 2.75, SILL = 0.75;
export const houses = [
  { x: -298, z: -228, name: "Greenhouse One" }, { x: -298, z: -239, name: "Greenhouse Two" }, { x: -280, z: -239, name: "Greenhouse Three" },
];
export const underGlass = (x, z) => houses.find((h) => abs(x - h.x) < W / 2 && abs(z - h.z) < D / 2);
const roof = (z) => H + RISE * (1 - abs(z) / (D / 2));

// Old glass: clear in the middle of each pane, green and grimy by the bars, bright where it catches the sky.
export const paneMaterial = () => new T.ShaderMaterial({
  name: "Greenhouse glass", fog: true, transparent: true, depthWrite: false, side: T.DoubleSide,
  uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), day, lampPower },
  vertexShader: `#include <fog_pars_vertex>
varying vec2 q;varying vec3 n,at;void main(){q=uv;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);at=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader: `#include <fog_pars_fragment>
varying vec2 q;varying vec3 n,at;uniform float day,lampPower;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*437.5);}
void main(){vec2 c=floor(q),f=fract(q),e=min(f,1.-f);float edge=min(e.x,e.y),own=h(c);
 vec3 v=normalize(cameraPosition-at),k=n*sign(dot(v,n)),r=reflect(-v,k);
 float glint=pow(1.-max(0.,dot(v,k)),3.),dirt=smoothstep(.16,.0,edge)*.5+.12*smoothstep(.35,0.,f.y)+.1*own;
 vec3 sky=mix(vec3(.02,.03,.055),mix(vec3(.2,.23,.2),vec3(.62,.74,.84),smoothstep(-.1,.5,r.y)),day);
 vec3 col=mix(sky,vec3(.2,.27,.14)*(.12+.88*day),clamp(dirt*1.4,0.,.85))+vec3(1.,.62,.25)*lampPower*.05;
 gl_FragColor=vec4(col,clamp(.1+.05*own+.62*glint+dirt*.55,0.,.9));
 #include <colorspace_fragment>
 #include <fog_fragment>
}`,
});

// The frame, the glass and the benches, drawn with the rest of the castle.
export function raiseGreenhouses(m, stone) {
  const IRONWORK = 0xb8c0b4, WOOD = 0x8a7a66;
  const bar = (a, b, w = 0.09) => m.beam("plain", IRONWORK, a, b, w);
  for (const { x, z } of houses) m.at(x, G, z, 0, () => {
    const w = W / 2, d = D / 2, top = H + RISE;
    m.slab("floor", 0xb9b2a4, -w - 0.5, w + 0.5, 0.01, 0.06, -d, d, "d");
    // A low wall all round, parted at the doors.
    for (const s of [-1, 1]) {
      m.box("rubble", stone, 0, SILL / 2, s * d, W + 0.36, SILL, 0.36);
      for (const e of [-1, 1]) m.box("rubble", stone, e * w, SILL / 2, (s * (DOOR + d)) / 2, 0.36, SILL, d - DOOR);
    }
    for (const s of [-1, 1]) {
      const z0 = s * d;
      m.poly("pane", 0xffffff, [V(-w, SILL, z0), V(w, SILL, z0), V(w, H, z0), V(-w, H, z0)], undefined, [[0, 0], [16, 0], [16, 2], [0, 2]]);
      m.poly("pane", 0xffffff, [V(-w, H, z0), V(w, H, z0), V(w, top, 0), V(-w, top, 0)], undefined, [[0, 0], [16, 0], [16, 4], [0, 4]]);
      for (let i = 0; i <= 8; i++) { const u = (i / 8 - 0.5) * W, t = i % 4 ? 0.07 : 0.12; bar([u, SILL, z0], [u, H, z0], t); bar([u, H, z0], [u, top, 0], t); }
      bar([-w, H, z0], [w, H, z0], 0.13); bar([-w, (SILL + H) / 2, z0], [w, (SILL + H) / 2, z0], 0.045); bar([-w, H + RISE / 2, z0 / 2], [w, H + RISE / 2, z0 / 2], 0.05);
    }
    bar([-w, top, 0], [w, top, 0], 0.16);
    for (let i = -3; i <= 3; i++) m.beam("plain", IRONWORK, [i * 2, top, 0], [i * 2, top + 0.34, 0], 0.05);
    // Tie rods, with something to hang baskets from.
    for (const u of [-3.5, 0, 3.5]) bar([u, H, -d], [u, H, d], 0.05);
    for (const e of [-1, 1]) {
      const X = e * w, half = (s) => [[s * d, SILL], [s * DOOR, SILL], [s * DOOR, roof(DOOR)], [s * d, H]];
      const face = (line) => m.poly("pane", 0xffffff, line.map(([a, y]) => V(X, y, a)), V(e, 0, 0), line.map(([a, y]) => [a * 1.15, y * 1.1]));
      face(half(-1)); face(half(1)); face([[-DOOR, LINTEL], [DOOR, LINTEL], [DOOR, roof(DOOR)], [0, top], [-DOOR, roof(DOOR)]]);
      for (const s of [-1, 1]) {
        bar([X, 0, s * DOOR], [X, roof(DOOR), s * DOOR], 0.13); bar([X, 0, s * d], [X, H, s * d], 0.13); bar([X, H, s * d], [X, top, 0], 0.12);
        bar([X, SILL, s * 2.3], [X, roof(2.3), s * 2.3], 0.06); bar([X, 1.9, s * DOOR], [X, 1.9, s * d], 0.05);
        // The two leaves of the door, folded back against the wall outside.
        m.at(X + e * 0.08, 0, s * DOOR, 0, () => {
          const f = 1.08, out = [e * 0.42, s * 0.95].map((v) => v * f), P = (k, y) => V(out[0] * k, y, out[1] * k), L = (k, y) => [out[0] * k, y, out[1] * k];
          m.poly("pane", 0xffffff, [P(0, 0.75), P(1, 0.75), P(1, LINTEL - 0.1), P(0, LINTEL - 0.1)], undefined, [[0, 0], [1.4, 0], [1.4, 2.4], [0, 2.4]]);
          for (const k of [0.03, 1]) m.beam("plain", WOOD, L(k, 0.06), L(k, LINTEL - 0.06), 0.09);
          for (const y of [0.12, 0.72, LINTEL - 0.1]) m.beam("plain", WOOD, L(0, y), L(1, y), 0.1);
          m.poly("oak", WOOD, [P(0, 0.1), P(1, 0.1), P(1, 0.72), P(0, 0.72)]); m.poly("oak", WOOD, [P(1, 0.1), P(0, 0.1), P(0, 0.72), P(1, 0.72)]);
        });
      }
      bar([X, LINTEL, -DOOR], [X, LINTEL, DOOR], 0.13); bar([X, H, -d], [X, H, -DOOR], 0.07); bar([X, H, DOOR], [X, H, d], 0.07);
    }
    // Benches down both sides, on trestles.
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) m.box("oak", 0xe6dcc8, 0, 0.8, s * (2.08 + k * 0.3), 11.4, 0.06, 0.27);
      for (const u of [-5.4, -1.8, 1.8, 5.4]) for (const k of [2.05, 3.05]) m.beam("oak", 0xc8bca6, [u, 0.05, s * k], [u, 0.78, s * k], 0.1);
    }
    for (const u of [-1.75, 1.75]) {
      m.beam("plain", 0x33302c, [u, H, 0], [u, H - 0.28, 0], 0.02);
      m.box("plain", 0x33302c, u, H - 0.3, 0, 0.26, 0.05, 0.26); m.box("glass", new T.Color(1, 0.3, 0.5), u, H - 0.5, 0, 0.18, 0.34, 0.18); m.box("plain", 0x33302c, u, H - 0.7, 0, 0.24, 0.05, 0.24);
    }
  });
  for (const { x, z } of houses) {
    const w = W / 2, d = D / 2, y = [G - 1, G + H + 0.4];
    for (const s of [-1, 1]) {
      slab(x - w - 0.18, x + w + 0.18, z + s * d - 0.18, z + s * d + 0.18, ...y);
      for (const e of [-1, 1]) { const a = z + s * DOOR, b = z + s * d; slab(x + e * w - 0.18, x + e * w + 0.18, min(a, b), Math.max(a, b), ...y); }
      const a = z + s * 1.95, b = z + s * 3.2; slab(x - 5.7, x + 5.7, min(a, b), Math.max(a, b), G - 1, G + 0.85);
    }
  }
  locators.unshift((x, y, z) => (y < G + 6 && y > G - 1 ? underGlass(x, z)?.name : undefined));
}

// What grows in them.
export function growGreenhouses() {
  const root = new T.Group(); root.name = "Greenhouse plants"; scene.add(root);
  const plan = {}, pots = [], baskets = [];
  const put = (kind, x, y, z, s, turn = range(0, 2 * PI), dye = [1, 1, 1]) => (plan[kind] ??= []).push([x, y, z, s, turn, dye]);
  seeded(3117, () => houses.forEach((h, n) => {
    const top = G + 0.83;
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      // Greenhouse Three has a class in it, at every other place (see Mandrakes.js).
      if (n === 2 && (i % 2 === 1 || (s > 0 && i === 0) || (s < 0 && i === 8))) continue;
      const x = h.x - 5.2 + i * 1.3 + range(-0.08, 0.08), z = h.z + s * range(2.42, 2.62), k = (i + (s > 0) * 2) % 3, v = range(0.8, 1.1);
      const pot = (r, tall) => { pots.push([x, top, z, r, tall]); return top + tall * 0.86; };
      // One for mandrakes and herbs, one for flowers that shine, one like a jungle.
      if (n === 0) { if (k < 2) put("mandrake", x, top, z, range(0.62, 0.8)); else { const y = pot(0.24, 0.26); for (let q = 0; q < 7; q++) put("herb1", x + range(-0.14, 0.14), y, z + range(-0.14, 0.14), range(0.8, 1.25)); } }
      else if (n === 1) { if (k === 0) put("succulent", x, top, z, range(0.6, 0.8)); else if (k === 1) put("clover", x, top, z, range(0.7, 0.95), undefined, [v * 1.15, v * 0.8, v * 1.3]); else { const y = pot(0.26, 0.28); for (let q = 0; q < 6; q++) put("herb2", x + range(-0.15, 0.15), y, z + range(-0.15, 0.15), range(1.2, 1.9)); } }
      else if (i === 2 || i === 6) put("mandrake", x, top, z, range(0.62, 0.74));
      else if (k === 1) { const y = pot(0.32, 0.36); for (let q = 0; q < 3; q++) put("gorse1", x + 0.08 * cos(q * 2.1), y - 0.06, z + 0.08 * sin(q * 2.1), range(1.1, 1.7), undefined, [0.7, v, 0.6]); } else put(k ? "fern2" : "fern1", x, pot(0.28, 0.3), z, range(1.2, 1.75));
    }
    // Under the benches, and in baskets from the rods.
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) if (rand() < 0.8) put(rand() < 0.5 ? "fern1" : "fern2", h.x + range(-5.4, 5.4), G + 0.05, h.z + s * range(2.4, 3), range(0.7, 1.2));
    for (const u of [-3.5, 0, 3.5]) for (const s of [-1, 1]) { const x = h.x + u, z = h.z + s * 1.75; baskets.push([x, G + H - 0.95, z]); for (let q = 0; q < 3; q++) put(n === 1 ? "fern2" : "fern1", x, G + H - 0.82, z, range(0.75, 1.1), q * 2.1, [0.85 + 0.2 * rand(), 1, 0.7]); }
  }));
  const pose = new T.Object3D(), clay = new T.MeshLambertMaterial({ color: 0xa35f3d });
  const pot = new T.InstancedMesh(new T.LatheGeometry([[0, 0], [0.72, 0], [0.94, 0.8], [1.06, 0.8], [1.06, 1], [0.9, 1], [0.86, 0.86], [0, 0.86]].map(([x, y]) => new T.Vector2(x, y)), 14), clay, pots.length);
  pots.forEach(([x, y, z, r, tall], i) => { pose.position.set(x, y, z); pose.rotation.set(0, i, 0); pose.scale.set(r, tall, r); pose.updateMatrix(); pot.setMatrixAt(i, pose.matrix); pot.setColorAt(i, new T.Color().setScalar(0.7 + 0.5 * abs(sin(i * 7.3)))); });
  const basket = new T.InstancedMesh(new T.SphereGeometry(0.24, 12, 6, 0, 2 * PI, PI / 2, PI / 2), new T.MeshLambertMaterial({ color: 0x5b4a30, side: T.DoubleSide }), baskets.length);
  const cords = [];
  baskets.forEach(([x, y, z], i) => { pose.position.set(x, y + 0.14, z); pose.rotation.set(0, 0, 0); pose.scale.setScalar(1); pose.updateMatrix(); basket.setMatrixAt(i, pose.matrix); for (let q = 0; q < 3; q++) cords.push(V(x + 0.24 * cos(q * 2.09), y + 0.14, z + 0.24 * sin(q * 2.09)), V(x, G + H, z)); });
  root.add(pot, basket, new T.LineSegments(new T.BufferGeometry().setFromPoints(cords), new T.LineBasicMaterial({ color: 0x4a4031 })));
  pot.castShadow = pot.receiveShadow = true;
  const colour = new T.Color(), sway = (s) => {
    s.uniforms.time = clock;
    s.vertexShader = "uniform float time;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 {float w_=max(0.,position.y);transformed.xz+=w_*w_*.05*vec2(sin(time*.9+instanceMatrix[3].x*3.),cos(time*.7+instanceMatrix[3].z*3.));}`);
  };
  function set(kind, geometry, source, gain) {
    const spots = plan[kind], leafy = source.alphaTest > 0 || source.transparent;
    const look = new T.MeshLambertMaterial({ map: source.map, side: T.DoubleSide, alphaTest: leafy ? 0.4 : 0, vertexColors: !source.map && !!geometry.attributes.color, color: colour.setScalar(gain).clone() });
    look.onBeforeCompile = sway; look.customProgramCacheKey = () => "greenhouse plant";
    const mesh = new T.InstancedMesh(geometry, look, spots.length);
    spots.forEach(([x, y, z, s, turn, dye], i) => { pose.position.set(x, y, z); pose.rotation.set(0, turn, 0); pose.scale.setScalar(s); pose.updateMatrix(); mesh.setMatrixAt(i, pose.matrix); mesh.setColorAt(i, colour.setRGB(...dye)); });
    mesh.name = "Greenhouse " + kind; mesh.computeBoundingSphere(); mesh.receiveShadow = true; root.add(mesh);
  }
  let state = 0, retry = 0;
  async function fill() {
    const wild = await fetchModel("wild-plants");
    wild.scene.traverse((o) => { const kind = /^(.*)_0$/.exec(o.name)?.[1]; if (o.isMesh && plan[kind]) set(kind, o.geometry, o.material, 1.25); });
    for (const kind of ["mandrake", "succulent", "clover"]) {
      const { scene: model } = await fetchModel(kind), levels = [];
      model.traverse((o) => { if (o.isMesh) levels[+o.name.slice(1)] = o; });
      set(kind, levels[1].geometry, levels[0].material, 1.35);
    }
  }
  return () => {
    const c = camera.position, d = hypot(c.x + 291, c.z + 235);
    root.visible = d < 130 && c.y > G - 4 && c.y < G + 90;
    if (d < 260 && !state && clock.value >= retry) { state = 1; fill().catch((e) => { state = 0; retry = clock.value + 8; console.warn("Greenhouses", e); }); }
  };
}
