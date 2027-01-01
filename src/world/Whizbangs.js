// Weasleys' Wildfire Whiz-bangs: rockets that open into flowers, willows, hearts and three Ws,
// shocking-pink wheels that go off down the street, and a dragon made of sparks.
//
// The flight of a spark, the shells and the way a trail is drawn follow the fireworks in
// wobble-fx by dxu (MIT, see CREDITS.md). No spark is moved by the game. The shader takes the
// seconds since the burst and works out the place, and a trail is the same sum for a moment ago.
import * as T from "three";
import { clock, day } from "../kit";
import { light as phone } from "../light";

const { sin, cos, PI, max, min, floor, abs, hypot, random, sqrt, exp, log, atan2 } = Math;
const MANY = phone ? 0.62 : 1, BITS = phone ? 6 : 9;
const between = (a, b) => a + (b - a) * random(), pick = (l) => l[floor(random() * l.length)];

// ---- shapes: one arrow for each spark, [x, y, z, which colour, and how it parts later]
const ball = (n, size = 1, tone = 0) => Array.from({ length: Math.round(n * MANY) }, (_, i, { length } = { length: Math.round(n * MANY) }) => { const y = 1 - ((i + 0.5) / length) * 2, a = i * 2.39996 + between(-0.05, 0.05), r = sqrt(1 - y * y); return [r * cos(a) * size, y * size, r * sin(a) * size, tone]; });
const ring = (n, size = 1, tone = 0) => Array.from({ length: n }, (_, i) => [cos((i / n) * 2 * PI) * size, sin((i / n) * 2 * PI) * size, 0, tone]);
const heart = (n, size, tone) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * PI; return [((16 * sin(t) ** 3) / 17) * size, ((13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2) / 17) * size, 0, tone]; });
const forked = (n) => ball(n / MANY).flatMap(([x, y, z]) => { const l = hypot(x, z) || 1, a = [z / l, 0, -x / l], b = [(-x * y) / l, l, (-z * y) / l]; return [0, 1, 2, 3].map((i) => { const c = cos((i + 0.5) * PI / 2), s = sin((i + 0.5) * PI / 2); return [x, y, z, i % 2, a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; }); });
function along(line, n, tone = 0) {
  const legs = line.slice(1).map((p, i) => hypot(p[0] - line[i][0], p[1] - line[i][1])), all = legs.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, i) => { let d = (i / (n - 1)) * all, k = 0; while (k < legs.length - 1 && d > legs[k]) d -= legs[k++]; const f = d / legs[k]; return [line[k][0] + (line[k + 1][0] - line[k][0]) * f, line[k][1] + (line[k + 1][1] - line[k][1]) * f, 0, tone]; });
}
const letters = () => [-1, 0, 1].flatMap((e) => along([[-0.3, 0.36], [-0.16, -0.36], [0, 0.18], [0.16, -0.36], [0.3, 0.36]].map(([x, y]) => [x + e * 0.72, y]), 34, +(e === 0)));
// A dragon lies along its own path: x is how far behind the nose, y to the side, z up. Beyond .15 to the side it is wing.
function dragon() {
  const out = [], n = phone ? 64 : 96;
  for (let i = 0; i < n; i++) { const s = i / n, fat = s < 0.1 ? 0.05 + s : s < 0.5 ? 0.12 : 0.12 * (1 - s) * 2, a = i * 2.4; out.push([0.06 + s * 0.94, cos(a) * fat * 0.7, sin(a) * fat, 0]); }
  for (const e of [-1, 1]) {
    // Jaws, horns, the arm of the wing, its fingers and the edge between them.
    for (let i = 0; i < 5; i++) out.push([i * 0.02, e * 0.02 * i * 0.6, e * 0.05 - 0.005 * i * e, 1], [0.09 + i * 0.02, e * (0.03 + i * 0.008), 0.07 + i * 0.018, 1]);
    const k = phone ? 12 : 18; for (let i = 0; i < k; i++) { const f = i / (k - 1); out.push([0.24 - 0.1 * sin(f * PI) + 0.06 * f, e * (0.16 + 0.5 * f), 0.05, 1], [0.3 + 0.17 * f * (1 - f) * 2 + 0.05 * abs(sin(f * PI * 3)), e * (0.16 + 0.5 * f), 0.03, 1]); if (i % 2) { const g = f * 0.9; out.push([0.24 + 0.14 * g, e * (0.3 + 0.1 * g), 0.04, 1], [0.24 + 0.16 * g, e * (0.48 + 0.02 * g), 0.04, 1]); } }
  }
  return out;
}
const wheel = (n) => Array.from({ length: Math.round(n * MANY) }, (_, i) => [random(), i % 5, between(0.75, 1.1), +(i % 5 === 0 || i % 7 === 0)]);

// speed and carry in metres, life and lasts (how long a trail glows) in seconds. Hues: main, second.
const BASE = { mode: 0, speed: 22, carry: 2.9, life: 1.7, lasts: 0.5, split: 0, loose: 1, wide: 0.1, size: 0.17, pop: 0, blink: 0, ember: 0.25, bright: 1, weight: 0.7, flat: false, climb: 0 };
const KINDS = {
  chrysanthemum: { ...BASE, life: 2.3, lasts: 1.1, carry: 3.1, pop: 1, arrows: () => [...ball(150), ...ball(36, 0.4, 1)] },
  willow: { ...BASE, life: 3.6, lasts: 2.3, speed: 21, carry: 3.1, wide: 0.085, size: 0.11, ember: 0.9, pop: 0.6, hues: [0xffc060, 0xffe0a0], arrows: () => ball(150) },
  peony: { ...BASE, size: 0.27, lasts: 0.28, arrows: () => [...ball(125), ...ball(44, 0.5, 1)] },
  crossette: { ...BASE, speed: 20, split: 0.6, life: 1.9, lasts: 0.7, loose: 0.15, size: 0.24, wide: 0.15, arrows: () => forked(14) },
  ring: { ...BASE, loose: 0.2, size: 0.26, lasts: 0.45, arrows: () => [...ring(46), ...ball(46, 0.45, 1)] },
  heart: { ...BASE, flat: true, loose: 0.06, speed: 12, carry: 1.7, life: 2.6, size: 0.19, lasts: 0.3, weight: 0.3, hues: [0xff2060, 0xff90c0], arrows: () => [...heart(54, 1, 0), ...heart(28, 0.55, 1)] },
  letters: { ...BASE, flat: true, loose: 0.03, speed: 10, carry: 1.3, life: 3.2, size: 0.17, wide: 0.07, lasts: 0.25, weight: 0.2, hues: [0xffa020, 0xc040ff], arrows: letters },
  strobe: { ...BASE, life: 3, lasts: 0.18, size: 0.28, blink: 1, hues: [0xe8f0ff, 0xffffff], arrows: () => ball(100) },
  rising: { ...BASE, mode: 1, lasts: 0.22, loose: 0, wide: 0.1, size: 0.16, ember: 1, hues: [0xffd890, 0xe8f0ff], arrows: () => Array.from({ length: phone ? 34 : 56 }, (_, i) => [i ? random() : -1, random(), random(), i % 3 ? 0 : 1]) },
  dragon: { ...BASE, mode: 2, life: 15, lasts: 0.3, loose: 0.5, wide: 0.05, size: 0.115, bright: 0.34, ember: 0.1, hues: [0x20e050, 0xffc030], arrows: dragon },
  wheel: { ...BASE, mode: 3, life: 5.2, lasts: 0.16, speed: 7, carry: 0.8, wide: 0.05, size: 0.075, bright: 0.55, ember: 0, hues: [0xff1890, 0xffb0e0], arrows: () => wheel(190) },
};
const GAY = [[0xff2038, 0xffc040], [0x2070ff, 0xe0ecff], [0x18e070, 0xffd060], [0xc030ff, 0x40e0ff], [0xff7010, 0xfff0c0], [0xff30a0, 0x60ffb0]];

const COMMON = `attribute vec4 arrow;attribute vec3 fork;
uniform vec3 origin,from,reach,main_,second_;uniform mat3 spin;uniform float age,climb,split,life,lasts,loose,wide,size,bright,pop,blink,ember,seed,tall,speed,carry,weight,scale;uniform int mode;
float id_;float grow(){return mode==2?.35+.14*scale:scale;}float dice(float k){vec3 q=fract(vec3(id_*.1031,k*.1131+seed*.0137,id_*.0973+k*.37));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float flown(float t){return carry*log(1.+speed*t/carry);}
float fallen(float t){return weight*carry*log(cosh(min(40.,t*sqrt(5.9/carry))));}
float dies(){return mode==0?life*mix(1.,.62+.5*dice(1.),loose):life;}
// The dragon's way through the air, and the rocket's.
vec3 way_(float t){return vec3(sin(t),.32*sin(t*2.3+1.)+.16*sin(t*3.7),cos(t*.73+.4));}
vec3 climbs(float t){float k=clamp(t/climb,0.,1.),l=1.-k;vec3 p=mix(from,origin,vec3(1.-pow(l,1.5),1.-l*l,1.-pow(l,1.5)));return p+vec3(sin(t*13.+seed),0.,cos(t*11.+seed*2.))*.32*k*l*4.*(.4+sin(t*5.));}
vec3 at_(float t){
 if(mode==0){
  vec3 stray=vec3(dice(2.),dice(3.),dice(4.))-.5,go=(arrow.xyz+stray*.24*length(arrow.xyz)*loose)*(1.+loose*(.26*dice(5.)-.17));
  vec3 p=spin*go*flown(t);if(split>0.&&t>split)p+=spin*fork*carry*.6*log(1.+speed*(t-split)/carry*1.5);
  return origin+p-vec3(0.,fallen(t),0.);}
 if(mode==1){if(arrow.x<0.)return climbs(t);
  // What it sheds on the way falls out in puffs, and drops away.
  float shed=arrow.x*climb,s=max(0.,t-shed);vec3 push=vec3(dice(2.),dice(3.),dice(4.))-.5;return climbs(shed)+push*(.15+1.3*sqrt(s))-vec3(0.,1.1*s*s,0.);}
 if(mode==2){
  float lag=arrow.x*.55,a=(t*.5-lag)*1.;vec3 c=way_(a)*reach,ahead=normalize(way_(a+.03)*reach-c),side=normalize(cross(ahead,vec3(0.,1.,0.))),up=cross(side,ahead);
  float span=abs(arrow.y),wing=step(.15,span)*(span-.15),flap=sin(t*6.5-span*2.);
  return origin+c+scale*(side*arrow.y*(1.-.12*wing*abs(flap))+up*(arrow.z+wing*flap*.95)+up*.05*sin(arrow.x*14.-t*5.));}
 // A wheel throws its sparks off the rim as it turns, and is gone from under them.
 float long_=.55*arrow.z,a=fract(age/long_+arrow.x)*long_,t0=age-a,turn=t0*9.+arrow.y*1.2566;t=max(t,t0);
 vec3 r=spin*vec3(cos(turn),sin(turn),0.),g=spin*vec3(-sin(turn),cos(turn),0.);
 return origin+reach*t0+scale*(r*.55+(g*.8+r*.35)*flown(t-t0)*.75)-vec3(0.,scale*1.6*(t-t0)*(t-t0),0.);}
float born_(){return mode==1&&arrow.x>=0.?arrow.x*climb:mode==3?age-fract(age/(.55*arrow.z)+arrow.x)*.55*arrow.z:0.;}
float ends_(){return mode==1?(arrow.x<0.?climb:born_()+.35+.5*dice(6.)):mode==3?born_()+.55*arrow.z:dies();}
// White-hot, then its own colour, then a dull ember.
vec3 burning(float k){vec3 c=mix(main_,second_,arrow.w);c=mix(vec3(1.6,1.5,1.35),c*1.25,smoothstep(.02,mode==0?.14:.3,k));return mode>=2?mix(main_,second_,arrow.w)*1.25:mix(c,vec3(.5,.1,.012),smoothstep(.84,1.,k));}
float shines(){return mix(1.,.3+1.9*dice(7.)*dice(8.)+.3*dice(9.),loose);}
// Fades in and out as a whole, and while a burst is still one spot no spark is at its full strength.
float whole(){return mode==0?pow(clamp(flown(age)/flown(life*.4),0.,1.),1.3):mode==1?1.:smoothstep(0.,.5,age)*smoothstep(life,life-.8,age);}
`;
const INK = `uniform float day;
void ink(vec3 c,float a){
 // Against a bright sky it is the colour that tells, not the light.
 float g=max(c.r,max(c.g,c.b))+1e-5;c=g*pow(c/g,vec3(1.+1.6*day));c=1.-exp(-c*mix(1.5,1.1,day));float k=clamp(max(c.r,max(c.g,c.b)),0.,1.);
 // By day a spark has to stand in front of the sky, by night it only adds to it.
 gl_FragColor=vec4(c,k*mix(.12,.9,day));gl_FragColor=linearToOutputTexel(gl_FragColor);}`;
const TRAIL = { vertexShader: COMMON + `varying vec4 v_;varying vec3 hue_;varying float shed_;
void main(){id_=float(gl_InstanceID)+1.;gl_Position=vec4(9.);float b=born_(),e=ends_(),now=min(age,e),old=max(b,age-lasts);if(age<=b||now<=old)return;
 float shed=mix(now,old,position.x);vec4 h=viewMatrix*vec4(at_(shed),1.),n=viewMatrix*vec4(at_(shed+.03),1.);if(h.z>-.3)return;
 vec2 w=n.xy*h.z-h.xy*n.z;w=length(w)>1e-6?-normalize(w):vec2(0.,1.);
 float px=-h.z*2./(projectionMatrix[1][1]*tall),thin=wide*grow()*mix(1.,.5,position.x)*.5,drawn=length(vec2(thin,px*.6));
 h.xy+=vec2(-w.y,w.x)*position.y*drawn*1.6;gl_Position=projectionMatrix*h;
 v_=vec4(position.y*1.6,(age-shed)/lasts,bright*shines()*whole()*thin/drawn*(split>0.&&shed<split?.35:1.)*smoothstep(0.,.15,e-age+lasts),id_);shed_=shed;
 vec3 own=burning((shed-b)/max(.01,e-b)),gold=vec3(1.3,.72,.28)*mix(1.,.45,v_.y);hue_=mix(own,gold,ember*smoothstep(0.,.4,v_.y));}`,
fragmentShader: INK + `uniform float age,seed;varying vec4 v_;varying vec3 hue_;varying float shed_;
float chance(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){float old=clamp(v_.y,0.,1.),across=exp(-v_.x*v_.x*2.2),f=shed_*46.,grain=floor(f),n=floor(age*9.);
 // It breaks up into grains that twinkle and go out one by one.
 float t=mix(chance(vec2(v_.w*7.+grain,n)),chance(vec2(v_.w*7.+grain,n+1.)),fract(age*9.)),broken=smoothstep(old*.95-.14,old*.95+.26,t)*(.5+1.1*t*t);
 ink(hue_*v_.z*across*pow(1.-old,1.2)*mix(1.,broken,smoothstep(.04,.4,old)),1.);}` };
const HEAD = { vertexShader: COMMON + `varying vec2 q_;varying vec3 hue_;
void main(){id_=float(gl_InstanceID)+1.;gl_Position=vec4(9.);float b=born_(),e=ends_(),l=e-age,s=size*grow();if(age<=b)return;
 vec3 p,c;if(l>0.){p=at_(age);float k=(age-b)/max(.01,e-b),f=.7+.6*dice(10.+floor(age*16.));if(blink>0.&&k>.3)f*=step(.5,dice(20.+floor(age*7.+dice(9.)*7.)))*2.;
  c=burning(k)*bright*1.9*shines()*whole()*f*smoothstep(0.,.25,l+(mode==0?0.:.1));if(mode==1)s*=arrow.x<0.?1.5:.5;}
 else{ // The crackle: a last flash or two where a spark went out.
  if(pop<=0.)return;float w=-l-.9*dice(11.);if(w<0.||w>.22)return;p=at_(e*.98)+(vec3(dice(12.),dice(13.),dice(14.))-.5)*1.7;c=vec3(1.,.93,.8)*pop*3.*exp(-w*14.);s*=1.3;}
 vec4 h=viewMatrix*vec4(p,1.);if(h.z>-.3)return;float px=-h.z*2./(projectionMatrix[1][1]*tall),d=length(vec2(s*.5,px*.7));
 q_=position.xy*2.4;h.xy+=q_*d;gl_Position=projectionMatrix*h;hue_=c*(s*s*.25)/(d*d);}`,
fragmentShader: INK + `varying vec2 q_;varying vec3 hue_;void main(){float d=dot(q_,q_);if(d>5.7)discard;ink(hue_*(exp(-d*2.6)*1.5+.14*exp(-d*.7))+exp(-d*7.)*dot(hue_,vec3(.4)),1.);}` };

const shapes = new Map();
const plane = new T.PlaneGeometry(2, 2);
function shape(kind) {
  if (!shapes.has(kind)) {
    const list = KINDS[kind].arrows(), arrow = new T.InstancedBufferAttribute(new Float32Array(list.flatMap((a) => a.slice(0, 4))), 4), fork = new T.InstancedBufferAttribute(new Float32Array(list.flatMap((a) => [a[4] ?? 0, a[5] ?? 0, a[6] ?? 0])), 3);
    const make = (position, index) => { const g = new T.InstancedBufferGeometry(); g.setAttribute("position", position); g.setIndex(index); g.setAttribute("arrow", arrow); g.setAttribute("fork", fork); g.instanceCount = list.length; return g; };
    const corners = [], index = []; for (let i = 0; i <= BITS; i++) { corners.push(i / BITS, -1, 0, i / BITS, 1, 0); if (i < BITS) { const k = i * 2; index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    shapes.set(kind, [make(new T.Float32BufferAttribute(corners, 3), index), make(plane.attributes.position, plane.index)]);
  }
  return shapes.get(kind);
}
const tall = { value: 800 };
export function spark(root, kind = "rising") {
  const u = { day, tall, origin: { value: new T.Vector3() }, from: { value: new T.Vector3() }, reach: { value: new T.Vector3(1, 1, 1) }, main_: { value: new T.Color() }, second_: { value: new T.Color() }, spin: { value: new T.Matrix3() }, seed: { value: 0 }, age: { value: 0 }, scale: { value: 1 } };
  for (const k of ["mode", "climb", "split", "life", "lasts", "loose", "wide", "size", "bright", "pop", "blink", "ember", "speed", "carry", "weight"]) u[k] = { value: 0 };
  const meshes = [TRAIL, HEAD].map((s, i) => { const o = new T.Mesh(shape(kind)[i], new T.ShaderMaterial({ ...s, uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; o.name = "Whiz-bang"; root.add(o); return o; });
  const e = new T.Euler(), m = new T.Matrix4(), self = {
    u, meshes, busy: false, born: 0, ends: 0,
    light(kind, { at, from, hues, yaw = 0, scale = 1, reach, ...more }) {
      const k = { ...KINDS[kind], ...more }, geo = shape(kind); meshes.forEach((o, i) => { o.geometry = geo[i]; o.visible = true; });
      for (const n in k) if (n in u) u[n].value = k[n];
      u.origin.value.copy(at); if (from) u.from.value.copy(from); if (reach) u.reach.value.copy(reach);
      const [a, b] = k.hues ?? hues ?? pick(GAY); u.main_.value.set(a); u.second_.value.set(b); u.seed.value = random() * 90; u.scale.value = scale;
      const r = () => between(-0.5, 0.5); u.spin.value.setFromMatrix4(m.makeRotationFromEuler(k.flat || k.tilt ? e.set(k.tilt ?? 0, yaw, 0, "YXZ") : e.set(r(), r() + (kind === "ring" ? random() * 6 : 0), r(), "YXZ")));
      self.kind = kind; self.k = k; self.born = clock.value; self.ends = k.mode === 1 ? k.climb + 0.9 : k.life + (k.mode ? 0 : max(k.pop ? 1.2 : 0, k.lasts)); self.busy = true; u.age.value = 0;
      return self;
    },
    tend() { if (!self.busy) return; const t = clock.value - self.born; if (t > self.ends) { self.busy = false; for (const o of meshes) o.visible = false; } else u.age.value = t; },
  };
  return self;
}
export const sized = () => { tall.value = innerHeight * min(devicePixelRatio, 2) * 0.8; };

// How a burst lights up the street. air.js mixes it into the light of the sky.
export const blaze = { power: 0, seen: -9, hue: new T.Color() };

// The show over the shop. `door` is where the barrels stand, `over` the middle of the street there.
export function whizbangs(root, call, { doors, over, yaw }) {
  const slots = Array.from({ length: phone ? 6 : 9 }, () => spark(root)), waiting = [], v = new T.Vector3(), a = new T.Vector3(), glow = new T.Color();
  let wait = 2, wheelIn = 9, show = 0, near = false, dragonIn = 20, sinceBurst = 9, rested = -99;
  // ---- smoke, one soft cloud for each burst, lit by the next
  const S = phone ? 5 : 8, g = new T.InstancedBufferGeometry(); g.index = plane.index; g.setAttribute("position", plane.attributes.position);
  const puff = new T.InstancedBufferAttribute(new Float32Array(S * 4).fill(-99), 4), lit = { value: new T.Color() }; g.setAttribute("puff", puff); g.instanceCount = S;
  const smoke = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { clock, day, lit }, vertexShader: "attribute vec4 puff;uniform float clock;varying vec2 q_;varying vec2 k_;void main(){float t=clock-puff.w;q_=position.xy;k_=vec2(t/9.,puff.x+puff.w);vec4 v=viewMatrix*vec4(puff.xyz+vec3(.35*t,-.5*(1.-exp(-t)),.12*t),1.);v.xy+=q_*(2.4+3.2*(1.-exp(-t*.9))+.25*t);gl_Position=t>0.&&t<9.?projectionMatrix*v:vec4(9.);}",
    fragmentShader: "uniform float day;uniform vec3 lit;varying vec2 q_;varying vec2 k_;float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}void main(){vec2 p=q_*2.1+k_.y;float c=n(p)*.6+n(p*2.3+k_.x*2.)*.3+n(p*5.)*.1,a=smoothstep(1.,.1,length(q_))*smoothstep(.3,.75,c)*smoothstep(0.,.08,k_.x)*pow(1.-k_.x,1.6)*.3;gl_FragColor=vec4(mix(vec3(.05,.05,.07),vec3(.8,.8,.83),day)+lit*(.5+c),a);}" }));
  smoke.frustumCulled = false; smoke.visible = false; smoke.name = "Whiz-bang smoke"; smoke.renderOrder = 5; root.add(smoke); let cloud = 0, clears = -9;
  const free = () => slots.find((s) => !s.busy);
  function rocket(kind, p) {
    if (slots.filter((s) => !s.busy).length < 2) return false;
    const from = pick(doors), at = v.set(over.x + between(-2.2, 2.2), over.y + between(19, 25), over.z + between(-10, 8)).clone(), climb = between(1.15, 1.5);
    if (kind === "letters" || kind === "heart") { at.x = over.x; at.y = over.y + 16; at.z = over.z + (p.z > over.z ? -3 : 3); }
    free().light("rising", { at, from, climb });
    call("whizz", from.x, from.y, from.z);
    waiting.push({ when: clock.value + climb, kind, at, hues: pick(GAY), yaw: atan2(p.x - at.x, p.z - at.z) });
    return true;
  }
  const FLOWERS = ["chrysanthemum", "chrysanthemum", "willow", "peony", "peony", "crossette", "ring", "strobe", "heart"];
  const self = {
    slots, rocket,
    whirl() { const s = free(); if (!s) return; const e = random() < 0.5 ? -1 : 1, to = Math.PI * 0.5 * 0; s.light("wheel", { at: a.set(over.x, over.y + between(6.6, 8), over.z - e * 3).clone(), reach: v.set(0, 0.22, e * between(4, 5.5)).clone(), tilt: 1.15, yaw: to, scale: 1.25 }); call("whizz", a.x, a.y - 4, a.z); },
    dragon() { const s = free(); if (!s) return; s.light("dragon", { at: a.set(over.x, over.y + 18, over.z).clone(), reach: v.set(4.2, 2.2, 15).clone(), scale: 4.6 }); call("whizz", a.x, a.y - 8, a.z); },
    update(dt, p) {
      sized(); const t = clock.value, far = hypot(p.x - over.x, p.z - over.z), dark = 1 - day.value;
      for (const s of slots) s.tend();
      sinceBurst += dt;
      // Never more than three flashes in a second, whatever is set off.
      for (let i = 0; i < waiting.length; i++) { const w = waiting[i]; if (t < w.when || sinceBurst < 0.34) continue; const s = free(); waiting.splice(i--, 1); if (!s) continue; sinceBurst = 0; s.light(w.kind, w); call("burst", w.at.x, w.at.y - 9, w.at.z);
        puff.setXYZW(cloud, w.at.x, w.at.y, w.at.z, t); puff.needsUpdate = true; cloud = (cloud + 1) % S; clears = t + 9; }
      smoke.visible = t < clears;
      // The light of whatever is burning.
      glow.setRGB(0, 0, 0); let power = 0;
      for (const s of slots) if (s.busy && s.k.mode === 0) { const c = t - s.born, k = (1 - exp(-c * 12)) * (1.6 * exp(-c * 5) + 0.7 * max(0, 1 - c / s.k.life)); glow.r += s.u.main_.value.r * k; glow.g += s.u.main_.value.g * k; glow.b += s.u.main_.value.b * k; power += k; }
      lit.value.copy(glow).multiplyScalar(0.3); blaze.seen = t; blaze.power = min(1, power) * dark * max(0, 1 - far / 75); if (power) blaze.hue.copy(glow).multiplyScalar(1 / power);
      if (far > 95) return;
      if ((wait -= dt) < 0) { wait = show > 0 ? between(0.45, 0.95) : between(3.2, 7) * (1 - 0.35 * dark); if (show > 0) show--; rocket(show === 1 ? "letters" : pick(FLOWERS), p); }
      if ((wheelIn -= dt) < 0) { wheelIn = between(13, 24); self.whirl(); }
      if ((dragonIn -= dt) < 0) { dragonIn = between(55, 90); self.dragon(); }
      // Whoever comes to the door is given the whole box.
      const here = far < 14; if (here && !near && t - rested > 60) { rested = t; show = 8; wait = 0.3; dragonIn = min(dragonIn, 7); } near = here;
    },
  };
  return self;
}
