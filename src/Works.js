// Things that do the housework by themselves. However many there are, they are one mesh and one draw:
// every corner knows which thing it belongs to, and each thing has a place and a turn of its own.
import * as T from "three";
import { Mason } from "./castle/Mason";
import { SCALE, working } from "./castle/Stone";
import { fetchModel } from "./castle/Served";
import { camera, clock, glowTexture } from "./kit";
import { enlist } from "./bewitched";

const { sin, cos, max, min, exp, hypot, abs, random } = Math;
export const MOVE = `attribute float part;uniform vec4 place[PARTS],turn[PARTS];
vec3 about(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
`;
// Out of doors they are lit as everything else is.
function led(own, n, map = null) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map }); mat.defines = { PARTS: n };
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, own); s.vertexShader = MOVE + s.vertexShader.replace("#include <beginnormal_vertex>", "int id_=int(part+.5);vec3 objectNormal=about(turn[id_],normal);").replace("#include <begin_vertex>", "vec3 transformed=about(turn[id_],position*place[id_].w)+place[id_].xyz;"); };
  mat.customProgramCacheKey = () => "works" + n; return mat;
}
export class Works {
  constructor() { this.m = new Mason(SCALE); this.owner = {}; this.n = 0; this.place = []; this.turn = []; this.shapes = []; }
  // One of the modelled things out of a box (tools/toolbox.py), as light and of such a colour as `tint` says.
  model(name, tint = 1) { this.shapes.push([name, this.n, [tint].flat()]); return this.part(() => {}); }
  // Drawn about its own origin. Returns the function that puts it somewhere: turned about y, then x, then z.
  part(draw) {
    const id = this.n++, at = new T.Vector4(0, 0, 0, 0), to = new T.Vector4(0, 0, 0, 1); draw(this.m); this.place.push(at); this.turn.push(to);
    for (const [k, b] of Object.entries(this.m.bins)) { const o = (this.owner[k] ??= []); while (o.length < b.p.length / 3) o.push(id); }
    return (x, y, z, yaw = 0, pitch = 0, roll = 0, size = 1) => {
      at.set(x, y, z, size);
      const a = sin(pitch / 2), A = cos(pitch / 2), b = sin(yaw / 2), B = cos(yaw / 2), c = sin(roll / 2), C = cos(roll / 2);
      to.set(a * B * C + A * b * c, A * b * C - a * B * c, A * B * c - a * b * C, A * B * C + a * b * c);
    };
  }
  // `mats`: those of a room, or nothing for out of doors.
  build(mats) {
    const g = new T.BufferGeometry(), p = [], n = [], c = [], k = [], u = [], index = [];
    for (const [name, b] of Object.entries(this.m.bins)) { const from = p.length / 3; for (const v of b.p) p.push(v); for (const v of b.n) n.push(v); for (const v of b.c) c.push(v); for (const v of b.u) u.push(v); for (const v of this.owner[name]) k.push(v); for (const v of b.i) index.push(from + v); }
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.setAttribute("part", new T.Float32BufferAttribute(k, 1)); g.setIndex(index); if (mats?.cloth.uniforms.fabric) g.setAttribute("uv", new T.Float32BufferAttribute(u, 2));
    this.m = this.owner = null;
    const own = { place: { value: this.place }, turn: { value: this.turn } }; let mat;
    mat = mats ? working(mats, own, this.n, MOVE) : led(own, this.n);
    const o = new T.Mesh(g, mat); o.name = "Held"; o.frustumCulled = false; if (this.shapes.length) this.unpack(o, own, mats); return o;
  }
  // What is modelled comes when it has been fetched: again one mesh, and one picture between the lot.
  unpack(o, own, mats, box = "burrow-tools") {
    fetchModel(box).then(({ scene }) => {
      const p = [], n = [], u = [], c = [], k = [], index = []; let map;
      for (const [name, id, tint] of this.shapes) {
        const it = scene.getObjectByName(name); if (!it) { console.warn("Not in the box", name); continue; }
        const from = p.length / 3, { geometry: g, material } = it, { position: P, normal: N, uv: U } = g.attributes; map = material.map;
        for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); u.push(U.getX(i), U.getY(i)); c.push(tint[0], tint[1] ?? tint[0], tint[2] ?? tint[0]); k.push(id); }
        for (let i = 0; i < g.index.count; i++) index.push(from + g.index.getX(i));
      }
      map.anisotropy = 4; const g = new T.BufferGeometry(); for (const [name, a, size] of [["position", p, 3], ["normal", n, 3], ["uv", u, 2], ["color", c, 3], ["part", k, 1]]) g.setAttribute(name, new T.Float32BufferAttribute(a, size)); g.setIndex(index);
      const q = new T.Mesh(g, mats ? working(mats, own, this.n, MOVE, map) : led(own, this.n, map)); q.name = "Held"; q.frustumCulled = false; q.layers.mask = o.layers.mask; o.add(q); this.shapes = null;
    }).catch((e) => { console.warn("Left in the box", e); setTimeout(() => this.unpack(o, own, mats, box), 8000); });
  }
}
// One household job. It keeps its own time, so that a spell can stop it, or set it going like mad.
const TELL = { Stupefy: 0, Expelliarmus: 0, Incendio: 1, Aguamenti: 2, "Wingardium Leviosa": 3, Transfiguration: 4 };
export function job(title, x, y, z, words) {
  const s = { t: random() * 9, up: 0, spin: 0, rate: 1, title, x, y, z, mood: -1, until: 0, near: 9 };
  const who = { title, sits: true, seen: -9, get hex() { return null; }, spot: (v) => v.set(x, y - 0.95, z), strike(name) { const k = TELL[name]; if (k === undefined) return null; s.mood = k; s.until = clock.value + (k === 0 ? 5 : 7); return words[k] ?? null; }, job: s };
  enlist(who);
  s.step = (dt, p) => {
    const t = clock.value, on = t < s.until, want = !on ? 1 : s.mood === 0 ? 0 : s.mood === 1 ? 3.4 : s.mood === 4 ? -1.6 : s.mood === 3 ? 0.35 : 1.8, k = 1 - exp(-dt * 4);
    s.rate += (want - s.rate) * k; s.up += ((on && s.mood === 3 ? 0.55 : 0) - s.up) * (1 - exp(-dt * 2)); s.t += dt * s.rate; s.near = hypot(p.x - x, p.z - z); if (abs(p.y - y) < 2.4) who.seen = t; return s;
  };
  return s;
}

// Small lights that twinkle, all in one draw. `list`: [x, y, z, size, colour].
export function twinkles(list, power = { value: 1 }) {
  const g = new T.BufferGeometry(), c = new T.Color(), scale = { value: 1 };
  g.setAttribute("position", new T.Float32BufferAttribute(list.flatMap((l) => l.slice(0, 3)), 3)); g.setAttribute("tone", new T.Float32BufferAttribute(list.flatMap((l) => [...c.set(l[4]).toArray(), l[3]]), 4));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { map: { value: glowTexture() }, clock, scale, power },
    vertexShader: "attribute vec4 tone;uniform float clock,scale,power;varying vec3 c;void main(){float s=position.x*5.3+position.y*3.1+position.z*7.7;c=tone.rgb*power*(.72+.28*sin(clock*(1.1+fract(s)*1.7)+s*6.));vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(160.,scale*tone.a/max(.3,-v.z));if(v.z>-.35||power<.02)gl_PointSize=0.;}",
    fragmentShader: "uniform sampler2D map;varying vec3 c;void main(){float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(c*a*.8,1.);}" }));
  o.onBeforeRender = () => { scale.value = 0.5 * innerHeight * camera.projectionMatrix.elements[5]; }; o.name = "Held"; o.renderOrder = 8; return o;
}
// The way there and back, stopping a moment at either end.
export const ease = (k) => { k = max(0, min(1, k)); return k * k * (3 - 2 * k); };
export const saw = (t) => abs(((t % 2) + 2) % 2 - 1);
