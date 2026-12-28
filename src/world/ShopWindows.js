// Shop windows with something going on in them. The shop model came with boards
// between its window bars: splitPanes() takes those out so that VillageKit can
// draw glass there, and shopWindows() builds a small lit stage behind each one.
// All the movement is worked out on the graphics card, one draw for each trade.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { camera, clock, day, lampPower, paint, scene } from "../kit";

const { PI, sin, cos, hypot, abs, min, max, floor, sqrt } = Math;
const near = [27, 37];
const shared = { clock, day, lampPower, fogColor: { value: new T.Color() }, haze: { value: 0 } };

// ---- Glass ---------------------------------------------------------------
// Boards are the wide upright faces between the sill and the lintel of the bay.
export function splitPanes(g, unit) {
  const p = g.attributes.position, ix = g.index.array, frame = [], glass = [], v = [0, 1, 2].map(() => new T.Vector3()), n = new T.Vector3(), e = new T.Vector3();
  for (let i = 0; i < ix.length; i += 3) {
    v.forEach((q, k) => { q.fromBufferAttribute(p, ix[i + k]).multiplyScalar(unit); q.x = -abs(q.x); });
    const low = min(v[0].y, v[1].y, v[2].y), high = max(v[0].y, v[1].y, v[2].y), z = min(v[0].z, v[1].z, v[2].z);
    let wide = 0;
    for (let k = 0; k < 3; k++) wide = max(wide, hypot(v[k].x - v[(k + 1) % 3].x, v[k].z - v[(k + 1) % 3].z));
    n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])).normalize();
    const pane = low > 0.8 && high < 2.68 && high - low > 0.12 && z > 1.7 && wide > 0.2 && abs(n.y) < 0.25 && v.every((q) => q.x > -2.14 && q.x < -0.06);
    (pane ? glass : frame).push(ix[i], ix[i + 1], ix[i + 2]);
  }
  return [frame, glass].map((list) => {
    const out = new T.BufferGeometry();
    for (const k in g.attributes) out.setAttribute(k, g.attributes[k]);
    out.setIndex(list);
    return out;
  });
}
const haze = `
 gl_FragColor=vec4(col,alpha);
 #include <tonemapping_fragment>
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-haze*haze*far*far));
 #include <colorspace_fragment>
`;
// Clear when you are near, with frost creeping in at the edges. From further off
// it is simply a warm window, and the stage behind it is not drawn at all.
export const glass = new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: shared,
  vertexShader: `varying vec3 vAt,vSpot,vFace;varying float far;
 void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vAt=w.xyz;vSpot=mat3(instanceMatrix)*position;vFace=normalize(mat3(instanceMatrix)*normal);
 vec4 mv=viewMatrix*w;far=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `uniform vec3 fogColor;uniform float haze,day,lampPower,clock;varying vec3 vAt,vSpot,vFace;varying float far;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
 float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 see=normalize(vAt-cameraPosition);vec3 face=dot(vFace,see)>0.?-vFace:vFace;
 float shine=pow(1.-abs(dot(face,see)),3.);vec3 r=reflect(see,face);
 vec2 q=vec2(vAt.x+vAt.z,vAt.y);
 float ice=.6*grain(q*9.)+.4*grain(q*31.),low=smoothstep(.62,.0,vSpot.y-.9*1.05);
 float frost=smoothstep(.62,1.02,low*.75+ice*.62);
 vec3 sky=mix(vec3(.02,.03,.055),mix(vec3(.3,.32,.34),vec3(.62,.72,.85),smoothstep(-.1,.4,r.y)),day);
 vec3 rime=mix(vec3(.2,.17,.15),vec3(.78,.84,.93),day);
 float alpha=.05+.5*shine;vec3 col=sky;
 col=mix(col,rime,frost);alpha=max(alpha,frost*.62);
 float away=smoothstep(${near[0].toFixed(1)},${near[1].toFixed(1)},length(vAt-cameraPosition));
 float blot=grain(q*vec2(3.1,2.3)+3.)*.6+grain(q*7.)*.4;
 vec3 lit=vec3(1.05,.56,.21)*(.28+.95*blot)*mix(.55,1.05,lampPower);
 col=mix(col,lit,away);alpha=mix(alpha,1.,away);
 ${haze}}`,
});
glass.onBeforeRender = () => { shared.fogColor.value = scene.fog.color; shared.haze.value = scene.fog.density; };

// ---- Movement ------------------------------------------------------------
// Each vertex carries two moves, done one after the other: what kind, how fast,
// how far, and when, about a point of its own.
const BOB = 1, TURN = 2, SWING = 3, ORBIT = 4, NOD = 5, RISE = 6, HOP = 7, WRITE = 8, POUR = 9, STREAM = 10, PULSE = 11, STIR = 12;
const move = `
 mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
 float pouring(float t){float a=fract(t);return smoothstep(.12,.26,a)*(1.-smoothstep(.62,.76,a));}
 void act(inout vec3 p,inout vec3 n,vec3 o,vec4 m,float time){
 if(m.x<.5)return;
 float t=time*m.y+m.w;int k=int(m.x+.5);vec3 q=p-o;
 if(k==${BOB}){float a=.28*sin(t*.61+m.w);q.xz=rot(a)*q.xz;n.xz=rot(a)*n.xz;q.y+=m.z*sin(t);}
 else if(k==${TURN}){q.xz=rot(t)*q.xz;n.xz=rot(t)*n.xz;q.y+=m.z*sin(t*2.);}
 else if(k==${SWING}){float a=m.z*sin(t);q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;}
 else if(k==${ORBIT}){vec2 e=vec2(-1.95*sin(t),cos(t));e/=length(e);mat2 r=mat2(e.x,e.y,-e.y,e.x);q.xz=r*q.xz;n.xz=r*n.xz;q+=vec3(1.95*m.z*cos(t),.07*sin(t*2.3+m.w),m.z*sin(t));}
 else if(k==${NOD}){float a=m.z*sin(t);q.yz=rot(a)*q.yz;n.yz=rot(a)*n.yz;}
 else if(k==${RISE}){float a=fract(t);q*=smoothstep(0.,.18,a)*(1.-smoothstep(.72,1.,a));q+=vec3(.05*sin(a*9.+m.w*20.)*a,m.z*a,.03*cos(a*7.+m.w*31.)*a);}
 else if(k==${HOP}){float a=fract(t),j=clamp((a-.62)/.38,0.,1.),g=(floor(t)+j*j*(3.-2.*j))*1.0472;
  q.y*=1.-.22*smoothstep(.5,.62,a)*(1.-smoothstep(.62,.68,a));q.xz=rot(g)*q.xz;n.xz=rot(g)*n.xz;q.y+=m.z*4.*j*(1.-j);}
 else if(k==${WRITE}){float a=fract(t*.25),line=floor(fract(t*.0625)*4.),x=a<.86?a/.86:1.-(a-.86)/.14,down=step(a,.86);
  q+=vec3(m.z*(x-.5)*2.+.012*sin(t*21.),-.085*line+.016*sin(t*27.)*down+.05*(1.-down),.05*(1.-down));q.xy=rot(.1*sin(t*13.)*down)*q.xy;}
 else if(k==${POUR}){float a=m.z*pouring(t);q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;q.y+=.02*sin(t*9.);}
 else if(k==${STREAM}){float a=fract(t);float w=smoothstep(.25,.3,a)*(1.-smoothstep(.62,.66,a));q.xz*=w*(1.+.25*sin(p.y*60.-time*22.));q.y*=w;}
 else if(k==${PULSE}){q*=1.+m.z*sin(t);}
 else if(k==${STIR}){float a=.24*m.z;q.xz+=(q.y+.12)*a*vec2(cos(t),sin(t));}
 p=q+o;}
`;
const stuff = new T.ShaderMaterial({
  side: T.DoubleSide, uniforms: { ...shared, backs: { value: null } },
  vertexShader: `attribute vec4 tone,actA,actB;attribute vec3 pivotA,pivotB;attribute vec3 mood;varying vec4 vTone;varying vec3 vSpot,vN,vSee;varying vec2 vUv;varying float far,vHue;${move}
 void main(){vec3 p=position,n=normal;act(p,n,pivotA,actA,mood.x);act(p,n,pivotB,actB,mood.x);
 vTone=tone;vSpot=p;vN=n;vUv=uv;vHue=mood.y;
 vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vSee=transpose(mat3(instanceMatrix))*(cameraPosition-w.xyz);
 vec4 mv=viewMatrix*w;far=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `uniform sampler2D backs;uniform vec3 fogColor;uniform float haze,day,clock;varying vec4 vTone;varying vec3 vSpot,vN,vSee;varying vec2 vUv;varying float far,vHue;
 void main(){
 vec3 see=normalize(vSee),n=normalize(vN);if(dot(n,see)<0.)n=-n;
 vec3 skin=vTone.rgb;
 if(vUv.x>=0.)skin=pow(texture2D(backs,vUv).rgb,vec3(2.2))*2.3+vec3(.032,.018,.008);
 // A lamp under the lintel and a little daylight through the glass.
 vec3 way=vec3(0.,1.62,.3)-vSpot;float d=length(way);way/=d;
 float flick=1.+.03*sin(clock*9.+vHue*30.)+.02*sin(clock*23.);
 float lamp=(.35+.65*max(0.,dot(n,way)))*1.75/(.62+d*d)*flick;
 float front=max(0.,n.z*.8+n.y*.25)*.34;
 vec3 light=vec3(1.18,.83,.52)*(lamp+.12)+vec3(.55,.62,.72)*front*(.25+.75*day);
 float gleam=pow(max(0.,dot(reflect(-way,n),see)),26.)*.5+.16*pow(1.-max(0.,dot(n,see)),3.);
 vec3 col=skin*light+vec3(1.,.85,.62)*gleam*step(vUv.x,-.5)*(1.-vTone.a)+skin*vTone.a*1.9;
 float alpha=1.;
 ${haze}}`,
});
stuff.onBeforeRender = glass.onBeforeRender;

// ---- Making things -------------------------------------------------------
const tint = new T.Color(), xyz = new T.Vector3();
function workshop() {
  const parts = [];
  // c: a colour, or (x, y, z) => colour in the shape's own space. a, b: [kind, speed, size, phase, x, y, z].
  const put = (g, { at = [0, 0, 0], rot = [0, 0, 0], size = 1, c = 0xffffff, glow = 0, a, b, uv }) => {
    g = g.index ? g.toNonIndexed() : g.clone();
    const n = g.attributes.position.count, tone = new Float32Array(n * 4), plain = typeof c !== "function";
    for (let i = 0; i < n; i++) {
      xyz.fromBufferAttribute(g.attributes.position, i);
      tint.set(plain ? c : c(xyz.x, xyz.y, xyz.z));
      tone.set([tint.r, tint.g, tint.b, typeof glow === "function" ? glow(xyz.x, xyz.y, xyz.z) : glow], i * 4);
    }
    const s = Array.isArray(size) ? size : [size, size, size];
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot, "YXZ")), new T.Vector3(...s)));
    const fill = (name, v) => { const f = new Float32Array(n * v.length); for (let i = 0; i < n; i++) f.set(v, i * v.length); g.setAttribute(name, new T.BufferAttribute(f, v.length)); };
    g.setAttribute("tone", new T.BufferAttribute(tone, 4));
    for (const [key, m] of [["A", a], ["B", b]]) { fill("act" + key, m ? m.slice(0, 4) : [0, 0, 0, 0]); fill("pivot" + key, m && m.length > 4 ? m.slice(4) : at); }
    if (uv) uv(g); else fill("uv", [-1, -1]);
    parts.push(g);
  };
  return { put, done: () => { const g = mergeGeometries(parts); for (const p of parts) p.dispose(); return g; } };
}
const ball = new T.SphereGeometry(1, 14, 10), small = new T.IcosahedronGeometry(1, 1), bead = new T.SphereGeometry(1, 7, 5), disc = new T.RingGeometry(0.01, 1, 44, 9), cube = new T.BoxGeometry(1, 1, 1), rod = new T.CylinderGeometry(1, 1, 1, 10), cone = new T.ConeGeometry(1, 1, 10), ring = (r = 0.12) => new T.TorusGeometry(1, r, 7, 22);
const turned = (points, n = 18) => new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), n);
const from = (shape, depth) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: depth * 0.25, bevelThickness: depth * 0.25, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return g; };
const many = (n, f) => { for (let i = 0; i < n; i++) f(i, i / n); };
let seed = 5;
const chance = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + ((b - a) * seed) / 2147483647; }, one = (list) => list[floor(chance() * list.length * 0.9999)];
// A feather standing on its point: a curved vane with a pale rib.
function feather(long, wide) {
  const pos = [], ix = [], n = 16;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = t < 0.22 ? 0.0 : wide * sin(PI * ((t - 0.22) / 0.78) ** 0.72) ** 0.8, bend = 0.16 * long * t * t;
    for (let j = -2; j <= 2; j++) pos.push(bend + (j / 2) * w - abs(j) * 0.004, t * long - abs(j) * w * 0.34, 0.03 * long * (1 - abs(j) / 2) * sin(t * 3));
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const k = i * 5 + j; ix.push(k, k + 1, k + 6, k, k + 6, k + 5); }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  const rib = new T.CylinderGeometry(0.0035, 0.006, long * 0.32, 6);
  rib.translate(0.004, long * 0.14, 0);
  return mergeGeometries([g.toNonIndexed(), rib.toNonIndexed()]);
}
const star = (r, k = 0.42, n = 5) => { const s = new T.Shape(); for (let i = 0; i <= n * 2; i++) { const a = (i * PI) / n, q = i % 2 ? r * k : r; s[i ? "lineTo" : "moveTo"](q * sin(a), q * cos(a)); } return from(s, r * 0.24); };
const moonShape = (r) => { const s = new T.Shape(); s.absarc(0, 0, r, 0.65, 2 * PI - 0.65, false); s.absarc(r * 0.62, 0, r * 0.66, 2 * PI - 1.12, 1.12, true); return from(s, r * 0.22); };

const candle = (w, x, z, h = 0.17) => { w.put(rod, { at: [x, h / 2, z], size: [0.022, h, 0.022], c: 0xe8dcc0, glow: 0.12 }); w.put(ball, { at: [x, h + 0.03, z], size: [0.011, 0.028, 0.011], c: 0xffb347, glow: 2.4, a: [PULSE, 9 + x, 0.12, x * 9] }); w.put(turned([[0, 0], [0.055, 0], [0.06, 0.012], [0.03, 0.02], [0.03, 0.045]]), { at: [x, 0, z], c: 0xb98a3a }); };
const book = (w, at, [l, h, d], c, more = {}) => { w.put(cube, { at, size: [l, h, d], c, ...more }); w.put(cube, { at: [at[0] + 0.008, at[1], at[2] + 0.008], size: [l * 0.96, h * 0.76, d * 1.0], c: 0xe6d9b8, ...more, a: more.a && [...more.a.slice(0, 4), ...at] }); };
const envelope = (w, at, size, more) => {
  w.put(cube, { at, size: [size, size * 0.64, 0.008], c: 0xf0e4c6, ...more });
  w.put(rod, { at: [at[0], at[1], at[2] + 0.006], rot: [PI / 2, 0, 0], size: [size * 0.1, 0.008, size * 0.1], c: 0xa3201c, ...more });
};
const sparks = (w, n, at, spread, rise, tones, size = 0.011) => many(n, (i) => w.put(small, { at: [at[0] + chance(-spread, spread), at[1], at[2] + chance(-spread, spread) * 0.5], size: size * chance(0.6, 1.4), c: one(tones), glow: 0.75, a: [RISE, chance(0.16, 0.3), rise, i / n + chance(0, 0.05)] }));
const table = (w, x, y, z, r, c) => { w.put(rod, { at: [x, y - 0.012, z], size: [r, 0.024, r], c }); w.put(rod, { at: [x, y / 2, z], size: [r * 0.62, y, r * 0.62], c: 0x3a2416 }); };

const TRADES = {
  sweets(w) {
    const bright = [0xe23b4e, 0xf2b631, 0x3fae5a, 0x3f7fd6, 0xe86fb0, 0xf27f2c, 0x9a5bd0];
    // Jars of boiled sweets.
    [[-0.52, 0, 0.02, 0.15, 0.36], [0.5, 0, 0, 0.16, 0.42], [-0.22, 0, -0.2, 0.13, 0.52]].forEach(([x, y, z, r, h], j) => {
      many(84, () => { const a = chance(0, 6.28), q = r * 0.88, e = chance(); w.put(bead, { at: [x + cos(a) * q, y + 0.03 + e * h * 0.8, z + sin(a) * q], size: r * 0.21, c: j === 1 ? bright[floor(e * 6.99)] : one(bright), glow: 0.1 }); });
      w.put(rod, { at: [x, y + h * 0.42, z], size: [r * 0.84, h * 0.8, r * 0.84], c: 0x7a3444 });
      w.put(rod, { at: [x, y + h * 0.93, z], size: [r * 1.05, 0.045, r * 1.05], c: 0xc79a3e });
      w.put(ball, { at: [x, y + h * 0.93 + 0.04, z], size: 0.03, c: 0xc79a3e });
    });
    // Lollipops that turn on their sticks.
    [[-0.68, 0.62, 0.14, 0xe23b4e], [0.7, 0.72, 0.13, 0x3f7fd6], [0.16, 0.95, 0.17, 0xe86fb0], [-0.36, 1.12, 0.12, 0x3fae5a]].forEach(([x, y, r, c], i) => {
      const a = [TURN, 0.9 + i * 0.13, 0, i, x, y, -0.12];
      w.put(new T.CylinderGeometry(1, 1, 1, 36, 1, true).rotateX(PI / 2), { at: [x, y, -0.12], size: [r, r, 0.04], c, a });
      // Three stripes wound outward from the middle.
      for (const e of [-1, 1]) w.put(disc, { at: [x, y, -0.12 + e * 0.02], size: [r, r, 1], c: (X, Y) => (sin(3 * (Math.atan2(Y, X) - 5.4 * hypot(X, Y))) > 0.1 ? c : 0xf6ead8), a });
      w.put(rod, { at: [x, (y - r) / 2, -0.12], size: [0.011, y - r, 0.011], c: 0xf0e8da });
    });
    // Chocolate frogs, which will not stay in a row.
    [[0.02, 0.14, 0], [0.02, 0.14, 0.37], [0.02, 0.14, 0.7]].forEach(([x, z, k], i) => {
      const o = [HOP, 0.42, 0.17, i * 2 + k, x, 0, z], X = x + 0.16, c = 0x5a2d14;
      const bit = (g, at, size, rot) => w.put(g, { at: [X + at[0], at[1], z + at[2]], size, rot, c, a: o });
      bit(ball, [0, 0.043, 0], [0.04, 0.036, 0.055]); bit(ball, [0, 0.068, 0.04], [0.034, 0.026, 0.034]);
      for (const e of [-1, 1]) { bit(small, [e * 0.02, 0.092, 0.045], 0.012); bit(ball, [e * 0.042, 0.03, -0.025], [0.018, 0.025, 0.042]); bit(ball, [e * 0.036, 0.018, 0.04], [0.011, 0.02, 0.012]); }
    });
    // Wrapped sweets going round overhead.
    many(9, (i, t) => {
      const o = [0, 1.42, 0], a = [NOD, 2.2, 0.8, i], b = [ORBIT, 0.42, 0.24, t * 2 * PI, ...o], c = bright[i % 7];
      w.put(ball, { at: o, size: [0.045, 0.033, 0.033], c, glow: 0.2, a, b });
      for (const e of [-1, 1]) w.put(cone, { at: [e * 0.06, 1.42, 0], rot: [0, 0, (e * PI) / 2], size: [0.03, 0.04, 0.03], c, glow: 0.2, a: [NOD, 2.2, 0.8, i, ...o], b });
    });
  },
  brooms(w) {
    const broom = (put, long = 1) => {
      put(rod, { at: [0.2, 0, 0], rot: [0, 0, PI / 2], size: [0.016, 0.86 * long, 0.016], c: (x, y) => (y < -0.38 ? 0xc79a3e : 0x6e4020) });
      many(34, () => { const a = chance(0, 6.28), q = chance(0.2, 1) * 0.062, l = chance(0.26, 0.34); put(cone, { at: [-0.23 - l * 0.45, cos(a) * q, sin(a) * q], rot: [0, 0, -PI / 2 + cos(a) * q * 1.4], size: [0.012, l, 0.012], c: one([0xa8793a, 0x8d602c, 0xbd8f4c]) }); });
      for (const x of [-0.24, -0.29]) put(ring(0.3), { at: [x, 0, 0], rot: [0, PI / 2, 0], size: x < -0.26 ? 0.052 : 0.03, c: 0xc79a3e });
    };
    // The best one hangs in the air and sways as if it wanted to be off.
    const set = (o, tilt, a, b, scale = 1) => (g, m) => {
      const v = new T.Vector3(...m.at).multiplyScalar(scale).applyEuler(new T.Euler(0, 0, tilt)), r = m.rot ?? [0, 0, 0];
      w.put(g, { ...m, at: [o[0] + v.x, o[1] + v.y, o[2] + v.z], rot: [r[0], r[1], r[2] + (r[1] ? 0 : tilt)], size: Array.isArray(m.size) ? m.size.map((s) => s * scale) : m.size * scale, a: a && [...a, ...o], b: b && [...b, ...o] });
    };
    broom(set([0, 0.98, 0.02], 0.24, [NOD, 1.3, 0.12, 0], [BOB, 1.1, 0.05, 0], 1.25));
    // Two more stand on a rack.
    [[-0.58, 0.08], [0.6, -0.08]].forEach(([x, lean]) => broom(set([x, 0.66, -0.22], PI / 2 + lean, null, null, 1.15)));
    w.put(cube, { at: [0, 0.03, -0.2], size: [1.4, 0.06, 0.16], c: 0x3a2416 });
    // A golden ball with quick wings that never settles.
    const o = [0, 0.6, 0.02], orbit = [ORBIT, 1.25, 0.24, 0, ...o];
    w.put(ball, { at: o, size: 0.034, c: 0xffc23c, glow: 0.5, b: orbit });
    for (const e of [-1, 1]) { const f = feather(0.17, 0.028); w.put(f, { at: [0, 0.6, e * 0.03], rot: [e * 1.35, 0, 0.3], c: 0xf6e7b8, glow: 0.35, a: [NOD, 34, 0.55, e > 0 ? 0 : PI, ...o], b: orbit }); }
    // Balls in their case, one of them straining at its strap.
    w.put(cube, { at: [0.02, 0.07, 0.17], size: [0.62, 0.14, 0.26], c: 0x5b2f1b }); w.put(cube, { at: [0.02, 0.143, 0.17], size: [0.57, 0.012, 0.21], c: 0x7a1d22 });
    [[-0.17, 0x8e2b20, 0], [0.02, 0x2a2a30, 1], [0.2, 0x2a2a30, 2]].forEach(([x, c, k]) => w.put(ball, { at: [x, 0.19, 0.17], size: k ? 0.066 : 0.08, c, a: k ? [BOB, 17, 0.007, k * 2] : undefined }));
    // Pennants under the lintel.
    many(9, (i) => { const s = new T.Shape([[-0.07, 0], [0.07, 0], [0, -0.17]].map((p) => new T.Vector2(...p))); w.put(from(s, 0.006), { at: [-0.68 + i * 0.17, 1.6 - 0.05 * sin((i / 8) * PI), -0.1], c: [0x8e1f24, 0xc79a3e, 0x1f5a3a, 0x27457f][i % 4], a: [NOD, 1.4, 0.14, i * 0.7] }); });
  },
  quills(w) {
    const dye = [0x2d5fa8, 0x9c2434, 0x2d7a52, 0xe9e2d0, 0x6a3d96, 0xc98a2c];
    // A sheet of parchment, and a quill that is busy filling it.
    const lean = -0.22;
    w.put(new T.PlaneGeometry(0.74, 0.62, 1, 14), { at: [0, 0.72, -0.08], rot: [lean, 0, 0], c: 0xe9d8ae, glow: 0.12 });
    for (const y of [0.42, 1.02]) w.put(rod, { at: [0, y, -0.08 - (y - 0.72) * lean * -0.9], rot: [0, 0, PI / 2], size: [0.026, 0.8, 0.026], c: 0xd9c491 });
    many(6, (r) => many(24, (i) => { if (chance() < 0.2) return; w.put(cube, { at: [-0.31 + i * 0.027, 0.94 - r * 0.085 + chance(-0.006, 0.006), -0.112 + r * 0.019], rot: [lean, 0, chance(-0.6, 0.6)], size: [0.021, 0.0055, 0.003], c: 0x2a1c38 }); }));
    w.put(feather(0.62, 0.085), { at: [0, 0.93, -0.07], rot: [0.35, 0.25, -0.5], c: (x, y) => (y < 0.15 ? 0xe9e2d0 : 0xb3202f), glow: 0.12, a: [WRITE, 1.5, 0.29, 0] });
    // More of them drift above, trying out flourishes.
    many(5, (i) => { const x = -0.62 + i * 0.31, y = 1.12 + 0.1 * abs(i - 2); w.put(feather(0.42, 0.06), { at: [x, y, -0.02 + 0.1 * (i % 2)], rot: [0, 0.4 * (i - 2), 0.5 - i * 0.25], c: (a, b) => (b < 0.1 ? 0xe9e2d0 : b > 0.34 ? 0xf0e4c0 : dye[i]), glow: 0.08, a: [SWING, 1.1 + i * 0.13, 0.25, i * 1.3], b: [BOB, 0.9 + i * 0.1, 0.05, i * 2, x, y, 0] }); });
    // Ink, in bottles that glow a little.
    [[-0.6, 0x2d5fa8], [-0.42, 0x9c2434], [0.44, 0x2d9a62], [0.62, 0x7a3fc0], [0.24, 0xc98a2c], [-0.2, 0x1c1c26]].forEach(([x, c], i) => {
      const z = 0.06 + 0.07 * (i % 2);
      w.put(turned([[0, 0], [0.072, 0], [0.078, 0.03], [0.07, 0.09], [0.028, 0.112], [0.028, 0.14], [0.036, 0.145], [0, 0.146]]), { at: [x, 0, z], c, glow: 0.45 });
      if (i % 2) w.put(feather(0.34, 0.045), { at: [x, 0.08, z], rot: [0, i, -0.35], c: (a, b) => (b < 0.09 ? 0xe9e2d0 : dye[(i + 2) % 6]) });
    });
    sparks(w, 8, [0, 0.95, 0], 0.32, 0.5, [0xffd27a, 0x9ec4ff]);
  },
  books(w) {
    const hides = [0x7a1f24, 0x1f4a3a, 0x24366e, 0x6b4420, 0x4a2660, 0x8a6a22, 0x2a2a30];
    // Piles to either side.
    for (const x of [-0.56, 0.56]) { let y = 0; many(x < 0 ? 7 : 5, (i) => { const h = chance(0.045, 0.085); book(w, [x + chance(-0.03, 0.03), y + h / 2, chance(-0.12, -0.02)], [chance(0.26, 0.34), h, chance(0.2, 0.24)], hides[(i + (x > 0 ? 3 : 0)) % 7], { rot: [0, chance(-0.35, 0.35), 0] }); y += h; }); if (x > 0) candle(w, x, -0.06 + 0, 0.14 + y); }
    // One great book open in the middle, turning its own pages.
    const spread = (o, s, c, flap, b, glow = 0) => {
      for (const e of [-1, 1]) {
        const page = new T.PlaneGeometry(1, 0.72, 8, 1).rotateX(-PI / 2).translate(0.5, 0, 0), p = page.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, 0.2 * sin(p.getX(i) * PI * 0.9) * (1 - 0.35 * p.getX(i)));
        page.computeVertexNormals();
        w.put(page, { at: o, rot: [0, e < 0 ? PI : 0, 0.12], size: s, c: 0xf1e6c8, glow: 0.1 + glow, a: flap && [SWING, flap, 0.62 * e, 0, ...o], b });
        w.put(page, { at: [o[0], o[1] - s * 0.07, o[2]], rot: [0, e < 0 ? PI : 0, 0.12], size: [s * 1.05, s, s * 1.06], c, a: flap && [SWING, flap, 0.62 * e, 0, ...o], b });
      }
    };
    w.put(rod, { at: [0, 0.22, -0.02], size: [0.03, 0.44, 0.03], c: 0x6e4a1e }); w.put(rod, { at: [0, 0.015, -0.02], size: [0.17, 0.03, 0.17], c: 0x6e4a1e });
    w.put(cube, { at: [0, 0.46, 0.0], rot: [0.5, 0, 0], size: [0.6, 0.02, 0.42], c: 0x4a2c14 });
    const g = [0, 0.5, 0.02];
    many(4, (i) => { const page = new T.PlaneGeometry(0.285, 0.36, 5, 1).rotateX(-PI / 2).translate(0.143, 0, 0).rotateZ(PI / 2); w.put(page, { at: g, c: 0xf1e6c8, glow: 0.14, a: [SWING, 0.8, 1.45, i * 0.4], b: [NOD, 0, 0.5, PI / 2] }); });
    for (const e of [-1, 1]) w.put(new T.PlaneGeometry(0.29, 0.38).rotateX(-PI / 2 + 0.5).translate(e * 0.147, 0.008, 0), { at: g, c: 0xefe2c0, glow: 0.1 });
    many(14, (i) => w.put(cube, { at: [(i % 2 ? 0.06 : -0.24) + 0.09, 0.625 - (i >> 1) * 0.026, -0.085 + (i >> 1) * 0.044], rot: [0.5, 0, 0], size: [chance(0.12, 0.19), 0.004, 0.007], c: 0x3a2c22 }));
    // Small ones that have learnt to fly.
    many(5, (i, t) => { const o = [0, 1.12 + 0.12 * (i % 3), 0]; spread(o, 0.115, hides[i], 7 + i, [ORBIT, 0.5, 0.22 + 0.03 * (i % 2), t * 2 * PI, ...o]); });
    sparks(w, 12, [0, 0.55, 0], 0.2, 0.75, [0xffd27a, 0xffb35a]);
  },
  cauldrons(w) {
    const pot = (x, y, z, s, c, more) => { w.put(turned([[0, 0.02], [0.1, 0.03], [0.17, 0.09], [0.195, 0.17], [0.18, 0.25], [0.165, 0.275], [0.195, 0.3], [0.2, 0.315], [0.185, 0.315], [0.16, 0.29], [0.165, 0.255]], 22), { at: [x, y, z], size: s, c, ...more }); many(3, (i) => w.put(cone, { at: [x + 0.11 * s * cos(i * 2.1 + 0.5), y + 0.012 * s, z + 0.11 * s * sin(i * 2.1 + 0.5)], rot: [PI, 0, 0], size: [0.024 * s, 0.07 * s, 0.024 * s], c })); for (const e of [-1, 1]) w.put(ring(0.16), { at: [x + e * 0.2 * s, y + 0.23 * s, z], rot: [0, 0, 0], size: 0.034 * s, c }); };
    // The big one is on the boil, with a ladle that stirs by itself.
    pot(0, 0.12, 0, 1.55, 0x2b2c31);
    many(7, (i) => w.put(rod, { at: [cos(i * 0.9) * 0.13, 0.04, sin(i * 0.9) * 0.09], rot: [0, -i * 0.9, PI / 2 - 0.2], size: [0.022, 0.28, 0.022], c: 0x3a2416 }));
    many(12, (i) => w.put(cone, { at: [chance(-0.17, 0.17), 0.09, chance(-0.1, 0.1)], size: [0.028, chance(0.1, 0.17), 0.028], c: one([0xff7a1f, 0xffb13a, 0xff5313]), glow: 1.05, a: [PULSE, chance(7, 13), 0.25, i] }));
    w.put(rod, { at: [0, 0.553, 0], size: [0.262, 0.012, 0.262], c: 0x4fc04a, glow: 0.75 });
    many(26, (i) => { const a = chance(0, 6.28), q = chance(0, 0.2); w.put(bead, { at: [cos(a) * q, 0.555, sin(a) * q], size: chance(0.016, 0.042), c: one([0x5fc850, 0x46a842, 0x86d86c]), glow: 0.4, a: [RISE, chance(0.22, 0.5), i % 3 ? 0.05 : chance(0.3, 0.75), chance()] }); });
    w.put(rod, { at: [0, 0.83, 0], size: [0.013, 0.62, 0.013], c: 0xb98a3a, a: [STIR, 1.9, 1, 0, 0, 0.55, 0] });
    w.put(ball, { at: [0, 1.15, 0], size: 0.026, c: 0xb98a3a, a: [STIR, 1.9, 1, 0, 0, 0.55, 0] });
    // The rest of the stock.
    pot(-0.55, 0, 0.0, 0.85, 0x8a5a2a); pot(-0.55, 0.262, 0, 0.68, 0x9a9da3); pot(-0.55, 0.472, 0, 0.5, 0xb98a3a);
    pot(0.56, 0, 0.0, 0.95, 0x4a4c52);
    many(12, (i) => w.put(small, { at: [0.56 + chance(-0.1, 0.1), 0.29, chance(-0.08, 0.08)], size: chance(0.015, 0.035), c: one([0xb06be8, 0xd9a0ff]), glow: 0.8, a: [RISE, chance(0.2, 0.4), chance(0.1, 0.5), chance()] }));
    w.put(rod, { at: [0.56, 0.286, 0], size: [0.158, 0.01, 0.158], c: 0x8a3fd0, glow: 0.7 });
    // Ladles on a rail, swinging.
    w.put(rod, { at: [0, 1.6, -0.18], rot: [0, 0, PI / 2], size: [0.012, 1.5, 0.012], c: 0x2b2c31 });
    many(6, (i) => { const x = -0.65 + i * 0.26, a = [SWING, 1.5 + 0.1 * i, 0.13, i, x, 1.6, -0.18], c = i % 2 ? 0xb98a3a : 0x9a9da3; w.put(rod, { at: [x, 1.45, -0.18], size: [0.008, 0.3, 0.008], c, a }); w.put(ball, { at: [x, 1.28, -0.17], size: [0.045, 0.036, 0.045], c, a }); });
  },
  potions(w) {
    const hues = [0x37c46a, 0xe0433f, 0x3f8cf0, 0xb058e6, 0xf0a52c, 0x35c9c4, 0xee6bb4];
    const flask = (at, s, c, a, b, round = true) => {
      const o = a || b ? { a: a && [...a, ...at], b: b && (b.length > 4 ? b : [...b, ...at]) } : {};
      w.put(turned(round ? [[0, 0], [0.05, 0.004], [0.095, 0.05], [0.1, 0.09], [0.075, 0.145], [0.03, 0.18]] : [[0, 0], [0.1, 0], [0.105, 0.02], [0.05, 0.13], [0.03, 0.18]]), { at, size: s, c, glow: (x, y) => 0.55 - y * 2, ...o });
      w.put(turned([[0.03, 0.18], [0.028, 0.25], [0.04, 0.262], [0.04, 0.272], [0, 0.272]]), { at, size: s, c: 0xcfdcd8, ...o });
      w.put(rod, { at: [at[0], at[1] + 0.29 * s, at[2]], size: [0.024 * s, 0.05 * s, 0.024 * s], c: 0x9a6a3a, ...o, a: o.a, b: o.b });
    };
    table(w, 0, 0.36, 0, 0.27, 0x5b3a20);
    // The house speciality: a great flask on a stand, something turning inside it.
    w.put(ball, { at: [0, 0.6, 0], size: 0.21, c: (x, y) => (y > 0.35 ? 0xbfe0d6 : 0x1fa884), glow: (x, y) => (y > 0.35 ? 0.05 : 0.6) });
    w.put(turned([[0.07, 0], [0.045, 0.08], [0.045, 0.2], [0.065, 0.215], [0, 0.22]]), { at: [0, 0.78, 0], c: 0xcfdcd8 });
    many(16, (i) => { const a = chance(0, 6.28); w.put(bead, { at: [cos(a) * 0.05, 0.98, sin(a) * 0.05], size: chance(0.02, 0.05), c: one([0x5fd8b8, 0x7fe8cc, 0x3fb898]), glow: 0.35, a: [RISE, chance(0.12, 0.26), chance(0.3, 0.6), chance()] }); });
    many(20, (i) => { const a = i * 0.8, y = 0.44 + i * 0.013, r = sqrt(max(0, 0.207 ** 2 - (y - 0.6) ** 2)) + 0.004; w.put(small, { at: [cos(a) * r, y, sin(a) * r], size: 0.011, c: 0x7ff0c8, glow: 0.7, a: [TURN, 1.3, 0, 0, 0, 0.6, 0] }); });
    // Vials that go round it in the air.
    many(7, (i, t) => { const o = [0, 0.98 + 0.05 * (i % 2), 0]; flask(o, 0.55, hues[i], [NOD, 1.3, 0.25, i], [ORBIT, 0.36, 0.26, t * 2 * PI, ...o], i % 2 === 0); });
    // Bottles on the shelf, each fuming a little.
    [[-0.66, 1.2, 3], [-0.46, 0.95, 0], [-0.58, 0.8, 4], [0.48, 1.05, 1], [0.66, 1.3, 2], [0.57, 0.75, 5]].forEach(([x, s, c], i) => { const z = i % 3 === 2 ? 0.14 : -0.1; flask([x, 0, z], s, hues[c], null, null, i % 2 === 0); many(3, (k) => w.put(small, { at: [x, 0.33 * s, z], size: 0.02, c: hues[c], glow: 0.6, a: [RISE, 0.2, 0.3, k / 3 + i * 0.13] })); });
  },
  post(w) {
    // Parcels tied with string, and a pair of scales that cannot make up its mind.
    [[-0.56, 0, 0.36, 0.2, 0.26, 0x9a7446], [-0.58, 0.2, 0.26, 0.15, 0.2, 0xb08a58], [-0.54, 0.35, 0.18, 0.11, 0.14, 0x7a2a2a], [0.6, 0, 0.28, 0.26, 0.24, 0xa8804e], [0.62, 0.26, 0.2, 0.12, 0.18, 0x2f4a6e]].forEach(([x, y, l, h, d, c], i) => {
      const at = [x, y + h / 2, -0.04], rot = [0, 0.3 * sin(i * 2), 0];
      w.put(cube, { at, rot, size: [l, h, d], c });
      w.put(cube, { at, rot, size: [l * 1.015, h * 1.015, 0.012], c: 0xe8dcc0 }); w.put(cube, { at, rot, size: [0.012, h * 1.015, d * 1.015], c: 0xe8dcc0 });
    });
    const o = [0, 0.5, 0], brass = 0xc79a3e, a = [SWING, 1.1, 0.17, 0, ...o];
    w.put(turned([[0, 0], [0.13, 0], [0.12, 0.03], [0.03, 0.05], [0.018, 0.08], [0.018, 0.5], [0, 0.52]]), { at: [0, 0, 0.0], c: brass });
    w.put(rod, { at: o, rot: [0, 0, PI / 2], size: [0.013, 0.56, 0.013], c: brass, a });
    for (const e of [-1, 1]) { w.put(turned([[0, 0], [0.09, 0.012], [0.11, 0.035]]), { at: [e * 0.27, 0.24, 0], c: brass, a }); for (const q of [-1, 1]) w.put(rod, { at: [e * 0.27 + q * 0.05, 0.38, 0], rot: [0, 0, q * 0.36], size: [0.003, 0.27, 0.003], c: brass, a }); envelope(w, [e * 0.27, 0.285, 0], e < 0 ? 0.12 : 0.09, { rot: [-1.3, 0.3, 0], a }); }
    // Letters that deliver themselves.
    many(7, (i, t) => {
      const p = [0, 0.86 + 0.13 * (i % 4), 0], b = [ORBIT, i % 2 ? 0.55 : 0.48, 0.2 + 0.03 * (i % 3), t * 2 * PI, ...p];
      w.put(cube, { at: p, size: [0.15, 0.007, 0.1], c: 0xf3e8cc, glow: 0.1, b });
      w.put(rod, { at: p, size: [0.014, 0.012, 0.014], c: 0xa3201c, b });
      for (const e of [-1, 1]) { const s = new T.Shape([[0.05, 0], [-0.05, 0], [-0.075, 0.13], [0.0, 0.09]].map((q) => new T.Vector2(...q))); w.put(new T.ShapeGeometry(s).rotateX(e * 1.25), { at: [p[0], p[1], e * 0.05], c: 0xfaf2dc, glow: 0.12, a: [NOD, 9 + i, 0.6 * e, i, p[0], p[1], e * 0.05], b }); }
    });
    // A bell for service.
    w.put(turned([[0, 0.075], [0.03, 0.07], [0.055, 0.04], [0.06, 0.012], [0.07, 0]]), { at: [0.26, 0.0, 0.18], c: brass });
    envelope(w, [-0.2, 0.05, 0.2], 0.18, { rot: [-1.1, 0.4, 0] }); envelope(w, [-0.27, 0.03, 0.13], 0.18, { rot: [-1.35, -0.3, 0] });
  },
  tea(w) {
    const china = 0xe9ecf2, blue = 0x34568f, gold = 0xc79a3e;
    const cup = (at, s, more = {}) => { w.put(turned([[0, 0], [0.03, 0], [0.034, 0.008], [0.055, 0.03], [0.068, 0.075], [0.064, 0.075], [0.05, 0.034], [0, 0.03]]), { at, size: s, c: (x, y) => (y > 0.05 ? blue : china), ...more }); w.put(turned([[0, 0], [0.05, 0], [0.095, 0.014], [0.09, 0.017], [0, 0.006]]), { at: [at[0], at[1] - 0.012 * s, at[2]], size: s, c: china, ...more, a: more.a && [...more.a.slice(0, 4), ...at] }); w.put(ring(0.18), { at: [at[0] + 0.076 * s, at[1] + 0.043 * s, at[2]], size: 0.021 * s, c: china, ...more, a: more.a && [...more.a.slice(0, 4), ...at] }); };
    // A pot that tips itself over a cup, stops, and does it again.
    const o = [0.17, 0.98, 0.04], a = [POUR, 0.16, 0.62, 0, ...o];
    w.put(turned([[0, 0], [0.09, 0], [0.15, 0.05], [0.17, 0.12], [0.14, 0.19], [0.08, 0.225], [0, 0.23]], 22), { at: [0.17, 0.87, 0.04], c: (x, y) => (y > 0.085 && y < 0.13 ? blue : china), a });
    w.put(turned([[0.085, 0], [0.06, 0.03], [0.015, 0.045], [0.02, 0.065], [0, 0.075]]), { at: [0.17, 1.09, 0.04], c: gold, a });
    w.put(new T.TubeGeometry(new T.CatmullRomCurve3([[0.02, 0.93], [-0.06, 0.95], [-0.09, 1.04], [-0.14, 1.09]].map(([x, y]) => new T.Vector3(x, y, 0.04))), 12, 0.02, 8), { at: [0, 0, 0], c: china, a });
    w.put(ring(0.14), { at: [0.36, 0.98, 0.04], size: [0.06, 0.075, 0.06], c: china, a });
    const spout = [-0.215, 0.88, 0.04];
    w.put(new T.CylinderGeometry(0.008, 0.011, 0.44, 8).translate(0, -0.22, 0), { at: spout, c: 0xa85a1e, glow: 0.35, a: [STREAM, 0.16, 0, 0] });
    table(w, -0.215, 0.4, 0.04, 0.17, 0x6b4526);
    cup([-0.215, 0.415, 0.04], 1.25);
    w.put(rod, { at: [-0.215, 0.48, 0.04], size: [0.066, 0.006, 0.066], c: 0x8a4516 });
    many(9, (i) => w.put(small, { at: [-0.215 + chance(-0.03, 0.03), 0.5, 0.04], size: chance(0.012, 0.024), c: 0xf0ece4, glow: 0.25, a: [RISE, chance(0.2, 0.34), chance(0.2, 0.34), i / 9] }));
    // Cakes on a stand that turns.
    const x = 0.5, z = -0.02;
    [[0, 0.26], [0.26, 0.19], [0.47, 0.12]].forEach(([y, r], k) => {
      w.put(turned([[0, 0], [r, 0.004], [r + 0.012, 0.018], [r, 0.014], [0, 0.012]], 26), { at: [x, y + 0.08, z], c: china }); w.put(rod, { at: [x, y + 0.17, z], size: [0.011, 0.24, 0.011], c: gold });
      many([8, 6, 3][k], (i, t) => { const g = t * 2 * PI, q = r * 0.72, m = [TURN, 0.45, 0, 0, x, 0, z], c = one([0xe86fb0, 0xf6ead8, 0x5a2d14, 0xf2b631, 0xb8406a]); w.put(rod, { at: [x + cos(g) * q, y + 0.115, z + sin(g) * q], size: [0.042, 0.05, 0.042], c: 0xc98f4a, a: m }); w.put(ball, { at: [x + cos(g) * q, y + 0.145, z + sin(g) * q], size: [0.047, 0.03, 0.047], c, a: m }); w.put(small, { at: [x + cos(g) * q, y + 0.178, z + sin(g) * q], size: 0.013, c: 0xc2202c, a: m }); });
    });
    // Cups that drift about, waiting their turn.
    [[-0.6, 0.72, 0], [-0.52, 1.18, 1.7], [-0.12, 1.42, 3.1], [0.42, 1.38, 4.4]].forEach(([X, y, k], i) => cup([X, y, -0.02], 1.1, { a: [BOB, 1.1 + 0.12 * i, 0.045, k] }));
    [[-0.58, 0], [-0.58, 0.08], [-0.58, 0.16]].forEach(([X, y]) => cup([X, y + 0.015, 0], 1.25));
  },
  stars(w) {
    const brass = 0xc79a3e, o = [0, 0.86, 0];
    // A clockwork of the heavens.
    w.put(turned([[0, 0], [0.17, 0], [0.15, 0.035], [0.05, 0.06], [0.025, 0.12], [0.02, 0.62], [0, 0.63]]), { at: [0, 0, 0], c: brass });
    w.put(ball, { at: o, size: 0.1, c: 0xff9a2a, glow: 1.1, a: [PULSE, 2.2, 0.04, 0] });
    [[0.17, 1.25, 0.022, 0xb8a08a], [0.22, 0.86, 0.034, 0xe8c48a], [0.27, 0.6, 0.038, 0x4a8ae0], [0.315, 0.43, 0.03, 0xd0562e]].forEach(([r, v, s, c], i) => {
      const a = [TURN, v, 0, i * 1.7, ...o];
      w.put(rod, { at: [r / 2, 0.86, 0], rot: [0, 0, PI / 2], size: [0.004, r, 0.004], c: brass, a });
      w.put(ball, { at: [r, 0.86 + 0.03 * i, 0], size: s, c, glow: 0.3, a });
      if (i === 2) w.put(small, { at: [r + 0.065, 0.93, 0], size: 0.013, c: 0xe8e8ee, glow: 0.5, a: [TURN, 3.1, 0, 0, r, 0.92, 0], b: a });
    });
    [[0.3, 0.35], [0.33, -0.5], [0.355, 1.2]].forEach(([r, t], i) => w.put(ring(0.022), { at: o, rot: [PI / 2 + t, 0, 0], size: r, c: brass, a: [TURN, i % 2 ? -0.35 : 0.3, 0, i] }));
    // A crystal ball with weather in it.
    w.put(turned([[0, 0], [0.13, 0], [0.12, 0.03], [0.08, 0.06], [0.1, 0.1]]), { at: [-0.54, 0, 0.02], c: 0x4a2c14 });
    w.put(ball, { at: [-0.54, 0.23, 0.02], size: 0.15, c: (x, y) => (y + 0.3 * sin(x * 6) > 0.1 ? 0x9ab4ff : 0x5a3fb8), glow: 0.75, a: [TURN, 0.5, 0, 0] });
    many(14, (i) => { const a = i * 2.4, y = -0.12 + i * 0.018, r = sqrt(max(0, 0.151 ** 2 - y * y)) + 0.003; w.put(small, { at: [-0.54 + cos(a) * r, 0.23 + y, 0.02 + sin(a) * r], size: [0.016, 0.01, 0.016], c: 0xdfe6ff, glow: 0.9, a: [TURN, -0.8, 0, 0, -0.54, 0, 0.02] }); });
    // A telescope that follows something.
    const t = [0.55, 0.42, 0.0], turn = [SWING, 0.5, 0.2, 0, ...t];
    many(3, (i) => w.put(rod, { at: [0.55 + 0.08 * cos(i * 2.09), 0.2, 0.08 * sin(i * 2.09)], rot: [0.36 * sin(i * 2.09) * -1, 0, 0.36 * cos(i * 2.09)], size: [0.011, 0.44, 0.011], c: 0x4a2c14 }));
    for (const [l, r, d] of [[-0.12, 0.034, 0.2], [0.04, 0.045, 0.2], [0.2, 0.056, 0.18]]) w.put(rod, { at: [0.55 + l * 0.8, 0.44 + l * 0.6, 0], rot: [0, 0, -0.93], size: [r, d, r], c: brass, a: turn });
    // Moon and stars on threads.
    w.put(moonShape(0.13), { at: [-0.5, 1.2, -0.02], rot: [0, 0, 0.4], c: 0xffe6a0, glow: 0.8, a: [TURN, 0.55, 0, 0] });
    [[0.52, 1.22, 0.085], [-0.22, 1.42, 0.055], [0.25, 1.46, 0.06], [0.68, 0.95, 0.045], [-0.7, 0.86, 0.05], [0.02, 1.32, 0.04]].forEach(([x, y, r], i) => { w.put(star(r), { at: [x, y, -0.05], c: 0xffd86a, glow: 0.9, a: [TURN, 0.7 + i * 0.1, 0, i], b: [PULSE, 2 + i * 0.4, 0.12, i, x, y, -0.05] }); w.put(rod, { at: [x, (y + 1.72) / 2, -0.05], size: [0.0016, 1.72 - y, 0.0016], c: 0xb0a080 }); });
    w.put(rod, { at: [-0.5, 1.5, -0.02], size: [0.0016, 0.42, 0.0016], c: 0xb0a080 });
  },
};
Object.assign(TRADES, {
  jokes(w) {
    const loud = [0xe23b4e, 0xf2b631, 0x3fae5a, 0x3f7fd6, 0x9a5bd0, 0xf27f2c];
    // A box with somebody in it on a spring.
    const o = [-0.42, 0.3, 0.04], sway = [SWING, 2.6, 0.22, 0, ...o];
    w.put(cube, { at: [-0.42, 0.15, 0.04], size: 0.3, c: (x, y) => (sin(x * 26) * sin(y * 26) > 0 ? 0xc22a3a : 0xf0c040) });
    w.put(cube, { at: [-0.42, 0.42, -0.14], rot: [-0.5, 0, 0], size: [0.3, 0.02, 0.28], c: 0x3f7fd6 });
    many(7, (i) => w.put(ring(0.25), { at: [-0.42, 0.33 + i * 0.05, 0.04], rot: [PI / 2, 0, 0], size: 0.07, c: 0xc79a3e, a: sway }));
    w.put(ball, { at: [-0.42, 0.76, 0.04], size: 0.1, c: 0xf2d6b8, a: sway });
    w.put(ball, { at: [-0.42, 0.75, 0.14], size: 0.026, c: 0xe23b4e, a: sway });
    for (const e of [-1, 1]) { w.put(small, { at: [-0.42 + e * 0.036, 0.79, 0.126], size: 0.014, c: 0x1c1c26, a: sway }); w.put(cone, { at: [-0.42 + e * 0.09, 0.89, 0.04], rot: [0, 0, -e * 0.7], size: [0.05, 0.13, 0.05], c: e > 0 ? 0x3fae5a : 0x9a5bd0, a: sway }); }
    // Rockets that would rather not wait.
    many(5, (i) => { const x = 0.26 + i * 0.13, y = 0.34 + 0.06 * (i % 2), a = i % 2 ? [BOB, 15, 0.008, i] : [RISE, 0.21, 1.1, i * 0.23, x, y, -0.08], c = loud[i]; w.put(rod, { at: [x, y, -0.08], size: [0.035, 0.24, 0.035], c, a, glow: 0.1 }); w.put(cone, { at: [x, y + 0.17, -0.08], size: [0.048, 0.1, 0.048], c: loud[(i + 2) % 6], a }); w.put(rod, { at: [x + 0.03, y - 0.14, -0.08], size: [0.006, 0.34, 0.006], c: 0xc9a36a, a }); });
    // Round black ones, fuses lit.
    [[0.12, 0.17], [0.31, 0.2], [0.5, 0.16]].forEach(([x, z], i) => { w.put(ball, { at: [x, 0.08, z], size: 0.08, c: 0x26262e, a: [HOP, 0.5, 0.04, i * 0.33] }); sparks(w, 3, [x + 0.02, 0.18, z], 0.02, 0.12, [0xffd27a, 0xff8a3a]); });
    // Things that ought not to fly.
    many(6, (i, t) => { const at = [0, 1.3, 0], b = [ORBIT, 0.6, 0.23, t * 2 * PI, ...at]; w.put(i % 2 ? star(0.06) : ball, { at, size: i % 2 ? 1 : 0.042, c: loud[i], glow: 0.35, a: [TURN, 2.4, 0.03, i], b }); });
    many(9, (i) => { const s = new T.Shape([[-0.07, 0], [0.07, 0], [0, -0.15]].map((p) => new T.Vector2(...p))); w.put(from(s, 0.006), { at: [-0.68 + i * 0.17, 1.63 - 0.05 * sin((i / 8) * PI), -0.1], c: loud[i % 6], a: [NOD, 1.8, 0.14, i] }); });
  },
  robes(w) {
    // Two robes on stands, turning to be looked at.
    [[-0.44, 0x4a1d5c, 0xc79a3e], [0.44, 0x174a3c, 0xb8c0c4]].forEach(([x, c, trim], i) => {
      const o = [x, 0, -0.04], a = [TURN, 0.42, 0, i * 2, ...o];
      w.put(turned([[0.26, 0.1], [0.24, 0.3], [0.17, 0.62], [0.115, 0.8], [0.135, 0.98], [0.14, 1.04], [0.06, 1.12], [0.04, 1.16]], 24), { at: o, c: (X, Y, Z) => (Y < 0.14 || (Z > 0.04 && abs(X) < 0.02) || Y > 1.1 ? trim : c), a });
      for (const e of [-1, 1]) w.put(new T.CylinderGeometry(0.035, 0.1, 0.5, 10), { at: [x + e * 0.19, 0.8, -0.04], rot: [0, 0, e * 0.32], c, a });
      w.put(rod, { at: [x, 0.08, -0.04], size: [0.02, 0.16, 0.02], c: 0x3a2416 }); w.put(rod, { at: [x, 0.012, -0.04], size: [0.13, 0.024, 0.13], c: 0x3a2416 });
      w.put(ball, { at: [x, 1.2, -0.04], size: [0.07, 0.085, 0.07], c: 0xd9c4a0, a });
    });
    // Pointed hats, one of them unsure of itself.
    const hat = (x, y, z, c, size, m) => { w.put(rod, { at: [x, y, z], size: [0.17 * size, 0.012, 0.17 * size], c, ...m }); w.put(cone, { at: [x, y + 0.15 * size, z], size: [0.095 * size, 0.3 * size, 0.095 * size], c, ...m }); w.put(rod, { at: [x, y + 0.03 * size, z], size: [0.094 * size, 0.035 * size, 0.094 * size], c: 0xc79a3e, ...m }); };
    hat(0, 0.36, 0.12, 0x24222c, 1, { a: [HOP, 0.3, 0.06, 0, 0, 0.36, 0.12] }); table(w, 0, 0.35, 0.12, 0.13, 0x5b2f1b);
    hat(-0.44, 1.28, -0.04, 0x4a1d5c, 0.95); hat(0.44, 1.28, -0.04, 0x174a3c, 0.95);
    // Cloth by the roll, and a tape measure about its business.
    many(5, (i) => w.put(rod, { at: [(i % 3 - 1) * 0.12 + (i > 2 ? 0.06 : 0), 0.06 + (i > 2 ? 0.1 : 0), 0.27], rot: [PI / 2, 0, 0], size: [0.055, 0.2, 0.055], c: [0x8e1f2c, 0x2d5fa8, 0xc98a2c, 0x6a3d96, 0x2d7a52][i] }));
    many(16, (i) => w.put(cube, { at: [-0.3 + i * 0.04, 1.42 + 0.06 * sin(i * 0.8), 0.02], rot: [0, 0, 0.35 * cos(i * 0.8)], size: [0.043, 0.028, 0.003], c: i % 2 ? 0xf2d879 : 0xe6c452, a: [BOB, 2.1, 0.05, i * 0.4], b: [ORBIT, 0.5, 0.12, 0, 0, 1.42, 0] }));
  },
});
// What hangs outside: the number of the emblem on the sign sheet.
const SIGN = { post: 0, books: 1, cauldrons: 2, potions: 3, quills: 4, tea: 5, sweets: 5, stars: 6, brooms: 7, jokes: 5, robes: 1 };
const names = Object.keys(TRADES);
// Going up the street from the station, no two alike side by side. Shops with a name have a trade already.
const ROUND = ["books", "brooms", "cauldrons", "potions"];
export function assignTrades(lots) {
  const shops = lots.filter((l) => l.type === "narrow_shop").sort((a, b) => b.z - a.z);
  let n = 0;
  for (const l of shops) { if (!l.shop) l.trade = ROUND[n++ % ROUND.length]; l.sign = SIGN[l.trade]; }
  return shops;
}

// ---- The stage -----------------------------------------------------------
const LINING = { sweets: ["#5a1f35", "#7d3350"], brooms: ["#3a2413", "#5b3a1c"], quills: ["#1f2b4a", "#33456f"], books: ["#33200f", "#54371b"], cauldrons: ["#26251f", "#423d30"], potions: ["#16302a", "#28493f"], post: ["#3d2a18", "#61452a"], tea: ["#4b2323", "#73403a"], stars: ["#1a1538", "#322a5e"], jokes: ["#35164a", "#5c2a78"], robes: ["#3b1830", "#63304f"] };
// The back of each window: shelves of stock, painted once for each trade.
function backs() {
  return paint(1536, 2048, (g) => names.forEach((name, n) => {
    const W = 512, [dark, light] = LINING[name];
    g.save();
    g.translate((n % 3) * W, floor(n / 3) * W);
    g.beginPath(); g.rect(0, 0, W, W); g.clip();
    const wash = g.createRadialGradient(256, 60, 20, 256, 200, 420);
    wash.addColorStop(0, light); wash.addColorStop(1, dark);
    g.fillStyle = wash; g.fillRect(0, 0, W, W);
    if (name === "stars") {
      for (let i = 0; i < 150; i++) { const r = chance(0.6, 2.6); g.fillStyle = `rgba(255,${floor(chance(215, 250))},190,${chance(0.3, 1)})`; g.beginPath(); g.arc(chance(0, W), chance(0, W), r, 0, 7); g.fill(); }
      g.strokeStyle = "rgba(230,200,130,.45)"; g.lineWidth = 1.6;
      for (let k = 0; k < 5; k++) { let x = chance(40, 470), y = chance(40, 440); g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 4; i++) { x += chance(-70, 70); y += chance(-60, 60); g.lineTo(x, y); g.fillStyle = "#ffe9b0"; g.fillRect(x - 3, y - 3, 6, 6); } g.stroke(); }
    } else {
      for (let row = 0; row < 4; row++) {
        const y = 118 + row * 122;
        for (let x = 14; x < W - 20;) {
          const hue = floor(chance(0, 360)), w = name === "books" ? chance(13, 30) : chance(30, 52), h = chance(50, 92);
          const flat = (l, s = 38) => `hsl(${hue},${s}%,${l}%)`;
          if (name === "books") { g.fillStyle = flat(chance(16, 34)); g.fillRect(x, y - h, w - 2, h); g.fillStyle = "rgba(225,180,95,.75)"; g.fillRect(x + 2, y - h + 9, w - 6, 3); g.fillRect(x + 2, y - 15, w - 6, 3); }
          else if (name === "post") { g.fillStyle = "#1c1209"; g.fillRect(x, y - 98, 50, 96); for (let k = 0; k < 5; k++) if (chance() < 0.75) { g.fillStyle = `hsl(42,40%,${chance(52, 78)}%)`; g.fillRect(x + 5 + k * 8, y - 2 - chance(48, 82), 7, 80); } g.clearRect(0, 0, 0, 0); g.fillStyle = "#5b3f22"; g.fillRect(x + 50, y - 100, 7, 100); }
          else if (name === "brooms") { g.strokeStyle = `hsl(26,45%,${chance(22, 38)}%)`; g.lineWidth = 7; if (row === 3) { g.beginPath(); g.moveTo(x + 18, y); g.lineTo(x + 24, 60); g.stroke(); g.fillStyle = "#9a6c34"; g.beginPath(); g.moveTo(x + 18, y - 120); g.lineTo(x + 2, y); g.lineTo(x + 38, y); g.fill(); } }
          else if (name === "quills") { g.fillStyle = flat(chance(34, 58), 46); g.beginPath(); g.ellipse(x + 18, y - 52, 9, 42, 0.18, 0, 7); g.fill(); g.strokeStyle = "#e6dcc0"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 12, y); g.lineTo(x + 25, y - 92); g.stroke(); }
          else if (name === "cauldrons") { g.fillStyle = `hsl(28,${chance(4, 40)}%,${chance(16, 34)}%)`; g.beginPath(); g.ellipse(x + 26, y - 30, 26, 29, 0, 0, 7); g.fill(); g.fillRect(x + 1, y - 62, 50, 9); x += 14; }
          else if (name === "tea") { g.fillStyle = flat(chance(56, 76), 26); g.beginPath(); g.ellipse(x + 20, y - 24, 20, 23, 0, 0, 7); g.fill(); g.fillStyle = "rgba(200,155,65,.9)"; g.fillRect(x + 3, y - 36, 34, 4); }
          else { g.fillStyle = flat(name === "sweets" ? chance(34, 48) : chance(20, 36), 44); g.beginPath(); g.roundRect(x, y - h * 0.8, w - 8, h * 0.8, 8); g.fill(); g.fillStyle = name === "sweets" ? "#c79a3e" : "#8a6238"; g.fillRect(x + (name === "sweets" ? 1 : w * 0.28), y - h * 0.8 - 13, name === "sweets" ? w - 10 : w * 0.26, 14); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(x + 5, y - h * 0.7, 4, h * 0.5); }
          x += name === "post" ? 57 : w;
        }
        if (name !== "brooms") { g.fillStyle = "#24150a"; g.fillRect(0, y, W, 13); g.fillStyle = "rgba(255,205,140,.22)"; g.fillRect(0, y, W, 3); }
      }
    }
    // Darker into the corners.
    const shade = g.createRadialGradient(256, 190, 120, 256, 256, 390);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,.72)");
    g.fillStyle = shade; g.fillRect(0, 0, W, W);
    g.restore();
  }));
}
// The bay's plan, in metres from the middle of the window: x, then how far forward.
const PLAN = [[-0.97, -0.37], [-0.8, 0.16], [-0.43, 0.38], [0, 0.42], [0.42, 0.37], [0.78, 0.14], [0.95, -0.37]], TALL = 1.73;
function stage(w, name) {
  const n = names.indexOf(name), s = new T.Shape(PLAN.map(([x, z]) => new T.Vector2(x, z)));
  const cloth = new T.Color(LINING[name][1]).multiplyScalar(1.5).getHex();
  w.put(new T.ShapeGeometry(s).rotateX(PI / 2), { at: [0, 0.002, 0], c: cloth });
  w.put(new T.ShapeGeometry(s).rotateX(PI / 2), { at: [0, TALL, 0], c: 0x3a2412 });
  w.put(new T.PlaneGeometry(1.94, TALL), { at: [0, TALL / 2, -0.36], uv: (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, ((n % 3) + 0.01 + u.getX(i) * 0.98) / 3, 1 - (floor(n / 3) + 0.99 - u.getY(i) * 0.98) / 4); } });
}

export function shopWindows(shops) {
  const root = new T.Group(), kinds = new Map(), calls = [], spot = new T.Object3D();
  root.name = "Shop windows";
  scene.add(root);
  const views = shops.map((l, i) => {
    const e = l.flip ? -1 : 1, s = l.size, u = -1.1 * e * s, v = 2.1 * s;
    spot.position.set(l.x + u * cos(l.yaw) + v * sin(l.yaw), l.y - 0.06 + 0.862 * s * l.rise, l.z - u * sin(l.yaw) + v * cos(l.yaw));
    spot.rotation.set(0, l.yaw, 0);
    spot.scale.set(s, s * l.rise, s);
    spot.updateMatrix();
    return { l, m: spot.matrix.clone(), at: spot.position.clone(), out: [sin(l.yaw), cos(l.yaw)], time: 11 + i * 3.7, hue: (i * 0.37) % 1, stir: 0, rang: -99 };
  });
  // Each trade is made the first time one of its shops comes near.
  function make(name) {
    stuff.uniforms.backs.value ??= Object.assign(backs(), { anisotropy: 4 });
    seed = 97 + names.indexOf(name) * 131;
    const w = workshop();
    stage(w, name);
    TRADES[name](w);
    const count = shops.filter((l) => l.trade === name).length, mesh = new T.InstancedMesh(w.done(), stuff, count);
    mesh.name = name;
    mesh.mood = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
    mesh.geometry.setAttribute("mood", mesh.mood);
    mesh.frustumCulled = false;
    root.add(mesh);
    kinds.set(name, mesh);
    return mesh;
  }
  return {
    calls, views, kinds, root,
    update(dt, p) {
      for (const m of kinds.values()) m.count = 0;
      let made = false;
      const eye = camera.position;
      for (const o of views) {
        const dx = eye.x - o.at.x, dz = eye.z - o.at.z, d = hypot(dx, dz, eye.y - o.at.y);
        // Things grow livelier when someone stops to look.
        const you = hypot(p.x - o.at.x, p.z - o.at.z), keen = min(1, max(0, (6.5 - you) / 3.5));
        o.stir += (keen - o.stir) * min(1, dt * 2);
        o.time += dt * (0.8 + 0.45 * o.stir);
        if (you < 3.4 && clock.value > o.rang) { o.rang = clock.value + 45; calls.push({ kind: "tinkle", x: o.at.x, y: o.at.y + 0.8, z: o.at.z }); }
        if (d > near[1] + 1 || dx * o.out[0] + dz * o.out[1] < 0) continue;
        let mesh = kinds.get(o.l.trade);
        // One at a time, so that a walk up the street never stutters.
        if (!mesh) { if (made) continue; made = true; mesh = make(o.l.trade); }
        mesh.setMatrixAt(mesh.count, o.m);
        mesh.mood.setXYZ(mesh.count++, o.time, o.hue, o.stir);
        mesh.instanceMatrix.needsUpdate = mesh.mood.needsUpdate = true;
      }
      for (const m of kinds.values()) m.visible = m.count > 0;
    },
  };
}
