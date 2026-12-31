// What lies between Fluffy and the Mirror of Erised, in the order the teachers laid it down: the Devil's Snare
// under the trapdoor, the winged keys, the giant chess set, the troll, and the bottles between two fires.
// Whatever has been got past stays open until the page is closed.
import * as T from "three";
import { clock } from "../kit";
import { Room, PALE, FIRE } from "./Room";
import { flat, shell, wall, gate, add, slab } from "./Frame";
import { STONE, torch, solidAt } from "./Props";
import { furnished } from "./Stone";
import { fetchModel, figure } from "./Served";
import { texture } from "../kit";
import { glim, glimHue, struck } from "../player/glim";
import { calls } from "./Erised";
import { light as phone } from "../light";

const { sin, cos, PI, min, max, exp, hypot, abs, floor, round, random } = Math, EYE = 1.72, tau = PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = (k) => k * k * (3 - 2 * k);
// They lie far under anything else, or as good as: out of sight of the rest of the castle.
export const C = 230, X = -300;
const SNARE = { z0: -116, z1: -103, half: 6.5, h: 14 }, PASS = { z0: -127.5, z1: -117.5, half: 1.75, h: 3.9 }, KEYS = { z0: -154, z1: -129, half: 9, h: 12.5 };
const CHESS = { z0: -190, z1: -155.5, half: 13, h: 11.5 }, TROLL = { z0: -206.5, z1: -191.5, half: 6.2, h: 7 }, VIALS = { z0: -220, z1: -208, half: 4.4, h: 6 };
export const DOOR = { w: 2.4, h: 4 };
// [x, y, z, yaw] where one falls in, climbs out, and walks through the black fire.
export const drop = [X, C + 10.5, (SNARE.z0 + SNARE.z1) / 2 + 1, PI, 0], ladder = [X, C, SNARE.z1 - 0.75, PI], blackDoor = [X, C, VIALS.z0 + 0.35, 0];
// What the player's wand is doing, told by main.js.
export const aid = { lit: false, dust: null };
export const won = { snare: false, keys: false, chess: false, onward: false, back: true };
const hues = { green: 0x74e08a, gold: 0xffd98a, stone: 0xb8b0a2, blue: 0x8ac4ff, red: 0xff6a5a, purple: 0xb070ff };
const puffs = (x, y, z, n, hue, { speed = 2, s = 0.14, life = 0.9, fall = 2, up = 0.6 } = {}) => { if (aid.dust) for (let i = 0; i < n; i++) aid.dust.add(V(x, y, z), V((random() - 0.5) * speed * 2, (random() - 0.5) * speed + up * speed, (random() - 0.5) * speed * 2), { hue, life: life * (0.5 + random()), s: s * (0.6 + random()), fall, drag: 1.4 }); };
const sound = (kind, x, y, z) => calls.push({ kind, x, y, z });

// Floor, four walls and the ways through. Each one runs on to the threshold of the next.
function chamber(name, place, b, { next, first, mat = "rubble", colour = STONE, gloom, sees = [] }) {
  const x0 = X - b.half, x1 = X + b.half, room = new Room(name, { place, lo: [x0, C, b.z0], hi: [x1, C + b.h, b.z1], sees, open: () => false, gloom }), { m } = room, way = { at: X, y: C, ...DOOR, deep: 0.8 };
  room.free = true; Object.assign(room, { x0, x1, b });
  const slim = b.half < 2 ? { ...way, w: 2.2, h: 3.4 } : way;
  m.slab("floor", STONE, x0, x1, C - 0.3, C, b.z0 - (next ? 1.4 : 0), b.z1 + 0.1, "dlrbf");
  m.chamber(mat, colour, x0, x1, b.z0, b.z1, C, C + b.h, { n: next ? [slim] : [], s: first ? [] : [slim] });
  if (next) m.at(X, C, b.z0, 0, () => m.frame("trim", STONE, slim.w, slim.h, 0.32, 0.15, true, false));
  if (!first) m.at(X, C, b.z1, PI, () => m.frame("trim", STONE, slim.w, slim.h, 0.32, 0.15, true, false));
  flat(x0, x1, b.z0 - (next ? 1.6 : 0), b.z1 + 0.2, C);
  shell(x0, x1, b.z0, b.z1, C, C + b.h, [next && ["n", X, slim.w / 2 - 0.05, 3.3], !first && ["s", X, slim.w / 2 - 0.05, 3.3]].filter(Boolean), 1.5);
  slab(x0 - 1, x1 + 1, b.z0 - 1, b.z1 + 1, C + b.h, C + b.h + 1);
  // Whether the player is in it, and once a frame however many rooms ask.
  let last = -1; room.each = (f) => room.updates.push((dt, p, t) => { if (t === last) return; last = t; f(dt, p, t, p.x > x0 - 0.5 && p.x < x1 + 0.5 && p.z > b.z0 - 0.7 && p.z < b.z1 + 0.7 && p.y > C && p.y < C + b.h + 2); });
  return room;
}
const mount = (room, o) => { o.layers.enable(1); o.frustumCulled = false; room.extras.push(o); return o; };

// ============================================================ 1. The Devil's Snare
function snare() {
  const b = SNARE, room = chamber("Devil's Snare", "Under the trapdoor", b, { next: true, first: true, sees: ["Sloping Passage"], gloom: [0.03, 0.045, 0.04] }), { m } = room, mid = (b.z0 + b.z1) / 2, seeded = (() => { let n = 4711; return () => (n = (n * 16807) % 2147483647) / 2147483647; })();
  // Far overhead, the trapdoor: a square of light no bigger than a stamp.
  m.box("earth", 0x050505, X, C + b.h - 0.02, mid, b.half * 2, 0.04, b.z1 - b.z0, "lrubf");
  m.box("plain", 0xffd9a0, X, C + b.h - 0.08, drop[2], 1.1, 0.03, 1.1, "lrubf");
  room.lamp(X, C + b.h - 1, drop[2], 9, PALE).lamp(X, C + 2.2, b.z0 + 0.6, 1.6, [0.35, 0.8, 0.5]).lamp(X - 5, C + 1.5, mid + 3, 1.1, [0.3, 0.7, 0.5]).lamp(X + 5, C + 1.5, mid - 2, 1.1, [0.3, 0.7, 0.5]);
  // A rope ladder up the south wall for whoever has had enough.
  for (const s of [-0.24, 0.24]) m.beam("cloth", 0x8a7550, [X + s, C + 0.1, b.z1 - 0.14], [X + s, C + b.h - 0.1, b.z1 - 0.1], 0.035);
  for (let y = 0.45; y < b.h - 0.3; y += 0.42) m.beam("oak", 0xb49a78, [X - 0.3, C + y, b.z1 - 0.15], [X + 0.3, C + y, b.z1 - 0.15], 0.045);
  // ---- the plant. Every runner is a tube along a curve; the shader makes it creep, take hold and shrink away.
  const N = phone ? 90 : 130, HOLD = 9, SEG = 16, SIDES = 5, at = [], off = [], root = [], along = [], idx = [];
  const run = (P, r, hold, seed) => {
    const from = at.length / 3, a = V(0, 0, 0), u = V(0, 0, 0), w = V(0, 0, 0);
    for (let i = 0; i <= SEG; i++) {
      const k = i / SEG, q = P(k), e = P(min(1, k + 0.02)), d = P(max(0, k - 0.02)); a.copy(e).sub(d).normalize(); u.set(0, 1, 0).cross(a); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); w.crossVectors(a, u);
      const R = r * (1 - k * 0.86) * (1 + 0.16 * sin(k * 38 + seed * 40)), o = P(0);
      for (let j = 0; j < SIDES; j++) { const g = j / SIDES * tau; at.push(q.x, q.y, q.z); off.push((u.x * cos(g) + w.x * sin(g)) * R, (u.y * cos(g) + w.y * sin(g)) * R, (u.z * cos(g) + w.z * sin(g)) * R); root.push(o.x, o.y, o.z); along.push(k, seed, hold); if (i < SEG) { const p = from + i * SIDES + j, n = from + i * SIDES + (j + 1) % SIDES; idx.push(p, n, n + SIDES, p, n + SIDES, p + SIDES); } }
    }
  };
  for (let i = 0; i < N; i++) {
    const s = seeded(), side = floor(seeded() * 4), wallward = i % 5 < 2, along_ = seeded() * 2 - 1, half = b.half - 0.1, deep = (b.z1 - b.z0) / 2 - 0.1;
    const o = side < 2 ? V(X + (side ? 1 : -1) * half, C + 0.1, mid + along_ * deep) : V(X + along_ * half, C + 0.1, mid + (side === 2 ? 1 : -1) * deep), inward = side < 2 ? V(side ? -1 : 1, 0, 0) : V(0, 0, side === 2 ? -1 : 1), across = V(inward.z, 0, inward.x), l = 3 + seeded() * 5.5, bend = (seeded() - 0.5) * 7, wave = 0.3 + seeded() * 0.5, y = 0.06 + seeded() * 0.3, tall = 2.5 + seeded() * 5;
    if (wallward) run((k) => o.clone().addScaledVector(across, bend * 0.4 * k + 0.35 * sin(k * 9 + s * 9)).addScaledVector(inward, 0.12 + 0.3 * k * k).add(V(0, tall * k, 0)), 0.12 + seeded() * 0.09, 0, s);
    else run((k) => o.clone().addScaledVector(inward, l * k).addScaledVector(across, bend * k * k + wave * sin(k * 7 + s * 20)).add(V(0, y + 0.42 * abs(sin(k * 6.5 + s * 30)) * (1 - k * 0.5), 0)), 0.13 + seeded() * 0.14, 0, s);
  }
  // Across the way on, thick as a curtain.
  for (let i = 0; i < 16; i++) { const s = seeded(), e = i % 2 ? 1 : -1, y = 0.2 + i * 0.25; run((k) => V(X + e * (1.7 - 3.4 * k), C + y + 0.5 * sin(k * 5 + s * 9) * (e > 0 ? 1 : -1), b.z0 + 0.16 + 0.16 * sin(k * 8 + s * 20)), 0.11, 0, s); }
  // And those that go for the legs. Their curves are made round whoever is there.
  for (let i = 0; i < HOLD; i++) run((k) => V(X, C + 0.02 * k, mid + 0.02 * k), 0.075, 1, i / HOLD);
  const g = new T.BufferGeometry(), f = (a, n) => new T.BufferAttribute(new Float32Array(a), n); g.setAttribute("position", f(at, 3)); g.setAttribute("off", f(off, 3)); g.setAttribute("root", f(root, 3)); g.setAttribute("along", f(along, 3)); g.setIndex(idx);
  const u = { clock, glim, glimHue, fear: { value: 0 }, hold: { value: 0 }, who: { value: V(X, C, mid) }, stamp: { value: V(X, C + b.h - 1, drop[2]) } };
  const plant = mount(room, new T.Mesh(g, new T.ShaderMaterial({ name: "Devil's Snare", uniforms: u, vertexShader: `attribute vec3 off,root,along;uniform float clock,fear,hold;uniform vec3 who;uniform vec4 glim[2];varying vec3 at_,n_;varying vec2 k_;
vec3 grip(float k,float s){float a=s*6.2832+k*(5.+3.*fract(s*7.));float r=mix(2.6,.3+.05*sin(k*20.+clock*2.),smoothstep(0.,.42,k));float y=.05+smoothstep(.35,1.,k)*1.35*hold*(.6+.4*fract(s*3.7))+.22*sin(min(1.,k*2.4)*3.14);
 return who+vec3(sin(a)*r,y,cos(a)*r);}
void main(){float k=along.x,s=along.y;vec3 p=position,o=off;
 if(along.z>.5){float h=hold;p=grip(k,s);vec3 d=normalize(grip(k+.01,s)-p),u=normalize(cross(d,vec3(0.,1.,.01))),w=cross(d,u);float l=length(off);float j=float(gl_VertexID%5)*1.2566;o=(u*cos(j)+w*sin(j))*l*(.35+.65*h);vec3 r=who+vec3(sin(s*6.2832)*2.6,-.3,cos(s*6.2832)*2.6);p=mix(r,p,smoothstep(k*.75,k*.75+.25,h));}
 else{p+=vec3(sin(clock*.7+s*40.+k*5.),.5*sin(clock*.9+s*25.+k*7.),cos(clock*.6+s*31.+k*6.))*.13*k;
  // It cannot bear the light: what is near a lit wand draws back on itself.
  float lit=glim[0].w*smoothstep(6.,1.,distance(p,glim[0].xyz))*.35;float f=clamp(max(fear,lit),0.,1.);p=mix(p,root+(p-root)*mix(.55,.2,k)-vec3(0.,.16*k,0.),f);o*=1.-.3*f;}
 at_=p+o;n_=normalize(o+vec3(0.,1e-4,0.));k_=vec2(k,s);gl_Position=projectionMatrix*viewMatrix*vec4(at_,1.);}`,
    fragmentShader: `uniform vec4 glim[2];uniform vec3 glimHue[2],stamp;uniform float clock,fear;varying vec3 at_,n_;varying vec2 k_;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec3 n=normalize(n_),v=normalize(cameraPosition-at_);float ring=.5+.5*sin(k_.x*150.+k_.y*60.);
 vec3 c=mix(vec3(.030,.052,.026),vec3(.075,.10,.035),k_.x);c=mix(c,vec3(.075,.035,.055),smoothstep(.55,1.,sin(k_.y*90.)*.5+.5)*.7);c*=.62+.5*ring;c*=.8+.4*h(floor(vec2(k_.x*70.,atan(n.x,n.y)*4.)));
 vec3 d=stamp-at_;float q=dot(d,d);vec3 E=vec3(.10,.13,.12)*(.55+.45*n.y)+vec3(1.,.85,.6)*max(0.,dot(n,d/sqrt(q)))*34./(6.+q);float g=pow(max(0.,dot(reflect(-v,n),d/sqrt(q))),18.)*9./(3.+sqrt(q)*.8)*.12;
 for(int i=0;i<2;i++)if(glim[i].w>0.){vec3 t=glim[i].xyz-at_;float r=dot(t,t);vec3 l=t*inversesqrt(r+.001);float w=glim[i].w/(1.+r*.25);E+=glimHue[i]*w*(.25+.9*max(0.,dot(n,l)));g+=w*.10*pow(max(0.,dot(reflect(-v,n),l)),22.);}
 E*=smoothstep(-.35,.7,at_.y-${C.toFixed(1)}+.35);vec3 o=c*E*2.1+g*vec3(.8,1.,.85);o+=c*.3*pow(1.-max(0.,dot(n,v)),3.);
 gl_FragColor=vec4(1.-exp(-o*1.6),1.);
 #include <colorspace_fragment>
}` })));
  plant.name = "Devil's Snare";
  let still = 0, told = -99, was = [0, 0], creep = 0, down = false, caught = 0;
  room.trial = { get fear() { return u.fear.value; } };
  room.each((dt, p, t, here) => {
    if (!here) { u.hold.value = 0; down = false; caught = 0; return; }
    // The fall is long enough to be frightened.
    const high = p.y - EYE - C; if (high > 1.6) { p.y += dt * 8.5; down = false; caught = 0; return; }
    if (!down) { down = true; sound("slither", p.x, C, p.z); puffs(p.x, C + 0.4, p.z, 14, 0x4a6a44, { speed: 1.6 }); if (!won.snare) { room.say = "Something soft breaks your fall  ·  And then it moves"; told = t; } }
    u.who.value.set(p.x, C, p.z);
    const burn = struck.spell === "Incendio" && t - struck.t < 2 && struck.y > C - 3 && struck.y < C + b.h, light = aid.lit || burn;
    if (!won.snare) {
      const pace = hypot(p.x - was[0], p.z - was[1]) / max(dt, 0.001); still = pace < 0.25 ? still + dt : 0;
      caught += dt;
      // Struggling only makes it pull tighter. Light, fire, or keeping perfectly still will do.
      const loose = light ? -1.1 : still > 6 ? -0.4 : 0.55; u.hold.value = clamp(u.hold.value + loose * dt);
      u.fear.value += ((light ? 1 : 0) - u.fear.value) * (1 - exp(-dt * 1.4));
      const k = u.hold.value * 0.985; if (caught > 0.8) { p.x = was[0] + (p.x - was[0]) * (1 - k); p.z = was[1] + (p.z - was[1]) * (1 - k); }
      if ((creep -= dt) < 0) { creep = light ? 0.9 : 1.8 + random(); sound("slither", p.x + random() - 0.5, C, p.z + random() - 0.5); }
      if (caught > 1 && ((light && u.fear.value > 0.85) || (still > 6 && u.hold.value < 0.05))) { won.snare = true; room.say = light ? "It cringes away from the light  ·  The way on is clear" : "You keep quite still, and it loses interest  ·  The way on is clear"; told = t; puffs(p.x, C + 0.6, p.z, 24, hues.green); }
      else if (t - told > 6) { told = t; room.say = caught < 14 ? "Devil's Snare  ·  The more you struggle, the tighter it holds" : "Devil's Snare  ·  It likes the dark and the damp. Light your wand!"; }
    } else { u.hold.value = max(0, u.hold.value - dt); u.fear.value += (0.93 + 0.05 * sin(t) - u.fear.value) * (1 - exp(-dt * 1.2)); }
    was = [p.x, p.z];
  });
  return room;
}
function passage() {
  const b = PASS, room = chamber("Sloping Passage", "A stone passageway, a long way down", b, { next: true, sees: ["Devil's Snare", "Winged Keys"], gloom: [0.05, 0.06, 0.075] }), { m } = room;
  m.vault("rubble", 0xb8b4b0, room.x0, room.x1, b.z0, b.z1, C + 2.6, 1.2, 1, 4, 0xa8a49c, 0.16);
  room.lamp(X, C + 2.2, b.z0 + 0.8, 3, PALE).lamp(X, C + 2.4, (b.z0 + b.z1) / 2, 1, [0.6, 0.75, 1]);
  // Water runs down the walls, and lies along their feet.
  const wet = mount(room, new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { clock }, vertexShader: "varying vec2 q;varying vec3 w;void main(){q=uv;vec4 a=instanceMatrix*vec4(position,1.);w=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}".replace("instanceMatrix", "modelMatrix"), fragmentShader: "varying vec2 q;varying vec3 w;uniform float clock;float h(float x){return fract(sin(x*91.7)*4375.5);}void main(){float c=floor(w.z*7.),s=h(c),f=fract(w.y*.5+clock*(.25+.5*s)+s*9.);float a=step(.55,s)*smoothstep(.5,.2,abs(fract(w.z*7.)-.5))*smoothstep(0.,.1,f)*smoothstep(.8,.1,f);gl_FragColor=vec4(vec3(.5,.6,.7),a*.22);}" })));
  wet.rotation.y = PI / 2; wet.scale.set(b.z1 - b.z0, 3, 1); wet.position.set(room.x0 + 0.02, C + 1.5, (b.z0 + b.z1) / 2);
  let drip = 1; room.each((dt, p, t, here) => { if (here && (drip -= dt) < 0) { drip = 0.7 + random() * 1.6; sound("drip", X + (random() - 0.5) * 3, C, p.z - 2 + random() * 5); } if (here && p.z < b.z0 + 4 && random() < dt * 1.5 && !won.keys) sound("flutter", X, C + 3, b.z0 - 4); });
  return room;
}

// ============================================================ 2. The winged keys
function keyShape() {
  // A key along +x with its ring behind, and two feathered wings hinged along its back.
  const p = [], n = [], w = [], idx = [], put = (g, M, wing = 0) => { const at = g.attributes.position, no = g.attributes.normal, base = p.length / 3, v = V(0, 0, 0), q = new T.Matrix3().getNormalMatrix(M); for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(M); p.push(v.x, v.y, v.z); w.push(wing * abs(v.z), wing); v.fromBufferAttribute(no, i).applyMatrix3(q).normalize(); n.push(v.x, v.y, v.z); } for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); };
  const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(...s));
  put(new T.CylinderGeometry(0.02, 0.02, 0.52, 6), M(0.04, 0, 0, 0, 0, PI / 2)); put(new T.TorusGeometry(0.085, 0.022, 5, 12), M(-0.3, 0, 0));
  for (const [x, r] of [[-0.2, 0.036], [-0.14, 0.03], [0.29, 0.027]]) put(new T.CylinderGeometry(r, r, 0.025, 7), M(x, 0, 0, 0, 0, PI / 2));
  for (const [x, l] of [[0.16, 0.1], [0.215, 0.065], [0.265, 0.12]]) put(new T.BoxGeometry(0.032, l, 0.02), M(x, -l / 2 - 0.01, 0));
  // Feathers, longest at the tip.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const k = i / 5, l = 0.2 + 0.2 * k, z = 0.05 + 0.24 * k, g = new T.PlaneGeometry(l, 0.085 - 0.02 * k, 3, 1), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const e = q.getX(j) / l + 0.5; q.setY(j, q.getY(j) * (0.45 + 1.1 * sin(e * PI * 0.8))); } g.rotateX(-PI / 2); put(g, M(0.02 - (l / 2) * cos(k * 1.05) + 0.06, 0.035, s * (z + (l / 2) * sin(k * 1.05)), 0, s * k * 1.05, 0), s); }
  const g = new T.InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(n), 3)); g.setAttribute("wing", new T.BufferAttribute(new Float32Array(w), 2)); return g;
}
function keys() {
  const b = KEYS, room = chamber("Winged Keys", "The Chamber of Winged Keys", b, { next: true, sees: ["Sloping Passage", "Giant Chess"], mat: "wall", gloom: [0.2, 0.19, 0.18] }), { m } = room, mid = (b.z0 + b.z1) / 2, L = b.z1 - b.z0;
  room.airy = true;
  m.vault("trim", 0xd6cfc0, room.x0, room.x1, b.z0, b.z1, C + 7, 5, 1, 3, 0xc6baa6, 0.24);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = b.z0 + i * L / 3; if (i % 3) m.pillar(STONE, X + s * b.half, C, z, 0.3, 7.5, 10); }
  for (const s of [-1, 1]) for (const k of [1 / 6, 0.5, 5 / 6]) torch(room, X + s * b.half, C + 2.9, b.z0 + k * L, s * -PI / 2, 10);
  for (const s of [-1, 1]) torch(room, X + s * 3, C + 2.9, b.z0, 0, 6);
  room.lamp(X, C + 9, mid + 5, 16, [1, 0.88, 0.66]).lamp(X, C + 9, mid - 5, 16, [1, 0.88, 0.66]);
  // The lock: a great silver plate on the door.
  m.box("gilt", 0xb8bcc4, X + 0.24, C + 1.35, b.z0 - 0.08, 0.3, 0.42, 0.04).box("plain", 0x0a0a0a, X + 0.24, C + 1.32, b.z0 - 0.05, 0.05, 0.13, 0.012);
  const g = keyShape(), N = phone ? 150 : 240, seed = new Float32Array(N * 4), hue = new Float32Array(N * 3), feather = new Float32Array(N * 3), col = new T.Color(); let s_ = 99; const r = () => (s_ = (s_ * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { seed.set([r(), r(), r(), i ? 0.62 + r() * 0.4 : 1.35], i * 4); col.set(i ? [0xc8963a, 0xa87830, 0x8a5a3a, 0x9aa0a8, 0x6a5040, 0xd8b050][floor(r() * 6)] : 0xdfe4ec).toArray(hue, i * 3); (i ? col.set([0x8a7a62, 0xb8b0a0, 0x6a3a2c, 0x3a5a6a, 0x4a6a48, 0x7a5a78, 0xc0a060, 0x54504c, 0xd8d2c4][floor(r() * 9)]).multiplyScalar(0.7 + r() * 0.5) : col.set(0x2f8cff)).toArray(feather, i * 3); }
  g.setAttribute("seed", new T.InstancedBufferAttribute(seed, 4)); g.setAttribute("hue", new T.InstancedBufferAttribute(hue, 3)); g.setAttribute("feather", new T.InstancedBufferAttribute(feather, 3)); g.instanceCount = N;
  const u = { clock, prize: { value: V(X, C + 7, mid) }, heading: { value: V(1, 0, 0) }, swarm: { value: new T.Vector4(X, C + 6, mid, 0) }, mid: { value: V(X, C + 7.1, mid) }, size: { value: V(b.half - 1.3, 3.4, L / 2 - 1.6) } };
  mount(room, new T.Mesh(g, new T.ShaderMaterial({ name: "Winged keys", side: T.DoubleSide, uniforms: u, vertexShader: `attribute vec4 seed;attribute vec3 hue,feather;attribute vec2 wing;uniform float clock;uniform vec3 prize,heading,mid,size;uniform vec4 swarm;varying vec3 c_,n_,at_;varying float w_,own_;varying vec2 f_;
vec3 path(float t){vec4 s=seed*6.2832;vec3 p=mid+size*vec3(.62*sin(t*(.23+.13*seed.x)+s.y)+.38*sin(t*(.51+.2*seed.z)+s.x),.7*sin(t*(.31+.2*seed.y)+s.z)+.3*sin(t*.9+s.x),.62*cos(t*(.19+.15*seed.z)+s.x)+.38*sin(t*(.47+.2*seed.x)+s.z));
 vec3 q=swarm.xyz+vec3(sin(t*2.1+s.x),.8*sin(t*2.7+s.y),cos(t*1.9+s.z))*(1.1+1.9*seed.y);return mix(p,q,swarm.w*step(.35,seed.z));}
void main(){bool own=gl_InstanceID==0;own_=own?1.:0.;f_=position.xz;vec3 p=own?prize:path(clock),f=own?heading:normalize(path(clock+.06)-p+vec3(1e-4)),r=normalize(cross(f,vec3(0.,1.,0.))+vec3(1e-4)),u=cross(r,f);
 vec3 q=position,n=normal;float s=seed.x*40.;
 if(wing.y!=0.){float a=(own&&wing.y>0.?.45:1.)*(.25+.95*sin(clock*(own?13.:19.+7.*seed.y)+s))+(own&&wing.y>0.?-.75:0.);float z=abs(q.z);q.z=wing.y*(cos(a)*z);q.y+=sin(a)*z;n=normalize(vec3(0.,cos(a),-wing.y*sin(a)));if(own&&wing.y>0.)q.x-=z*.5;}
 q*=seed.w;at_=p+f*q.x+u*q.y+r*q.z;n_=f*n.x+u*n.y+r*n.z;c_=wing.y!=0.?feather:hue;w_=wing.y!=0.?1.:0.;gl_Position=projectionMatrix*viewMatrix*vec4(at_,1.);}`,
    fragmentShader: `varying vec3 c_,n_,at_;varying float w_,own_;varying vec2 f_;uniform vec3 mid;
void main(){vec3 n=normalize(n_)*(gl_FrontFacing?1.:-1.),v=normalize(cameraPosition-at_),r=reflect(-v,n);
 // Metal shows the room: bright vault, torches along the walls, dark floor. Feathers let the light through.
 float up=smoothstep(-.3,.9,r.y),t=pow(max(0.,1.-abs(r.y-.1)),10.)*(.6+.4*sin(atan(r.z,r.x)*6.));vec3 metal=c_*(.16+.95*up)+vec3(1.,.72,.38)*t*.55*c_*2.+pow(max(0.,r.y),24.)*vec3(1.,.93,.8)*.9;
 float barb=.78+.22*sin(f_.x*190.+abs(f_.y)*150.),tip=smoothstep(.12,.5,abs(f_.y));vec3 wing=c_*barb*mix(1.15,.62,tip*(1.-own_))*(.34+.42*abs(n.y))+pow(1.-abs(dot(n,v)),3.)*.16;vec3 o=mix(metal,wing,w_);gl_FragColor=vec4(1.-exp(-o*1.25),1.);
 #include <colorspace_fragment>
}` })));
  // Two broomsticks, waiting in the air.
  const brooms = [-1.7, 1.7].map((x) => { const o = figure(room, "broom", X + x, C + 1.05, b.z1 - 5, -99); o.rotation.y = x < 0 ? 2.1 : -2.1; return { o, x: X + x, z: b.z1 - 5 }; });
  const near = V(0, 0, 0), goal = V(X, C + 6, mid), v = V(0, 0, 0); let told = -99, chase = 0, next = 0, mine = 0, flap = 0, armed = true, riding = false;
  room.trial = { get prize() { return u.prize.value; }, get chase() { return chase; } };
  // Anyone may take to the air here, and main.js asks this before letting them.
  room.each((dt, p, t, here) => {
    const q = u.prize.value; brooms.forEach((e, i) => { e.o.position.y = 0.06 * sin(t * 1.3 + i * 2); e.o.rotation.z = 0.05 * sin(t * 0.9 + i); e.o.visible = !(p.fly && here && i === mine); });
    if (here && (flap -= dt) < 0) { flap = 0.35 + random() * 0.5; sound("flutter", p.x + (random() - 0.5) * 9, C + 6, p.z + (random() - 0.5) * 9); }
    if (here && !riding && p.fly) riding = true; if (riding && !p.fly) riding = false;
    if (here && !p.fly) { const i = brooms.findIndex((e) => hypot(p.x - e.x, p.z - e.z) < 1.1); if (i >= 0 && armed && !won.keys) { p.fly = true; mine = i; armed = false; room.say = "Up!  ·  Catch the old silver key with the bent blue wing"; told = t; sound("swish", p.x, p.y, p.z); } if (i < 0) armed = true; }
    if (here && p.fly) p.y = min(p.y, C + 10.8);
    if (here && t - told > (won.keys ? 1e9 : 13)) { told = t; room.say = p.fly ? "The big old-fashioned key  ·  Silver, with one bright blue wing bent" : "Hundreds of birds?  ·  No, keys, with wings. The door is locked. Take a broom"; }
    if (won.keys) {
      // The key goes back to its lock and hangs there, much the worse for wear.
      goal.set(X + 0.24, C + 1.33, b.z0 + 0.12); v.copy(goal).sub(q); const l = v.length(); if (l > 0.05) { q.addScaledVector(v, min(1, dt * 6 / max(l, 0.3))); } u.heading.value.lerp(near.set(0, 0, -1), min(1, dt * 4)).normalize();
      // The others are furious, until you are through.
      const s = u.swarm.value; s.w += ((here && p.fly ? 0.8 : 0) - s.w) * (1 - exp(-dt * 0.8)); s.x += (p.x - s.x) * min(1, dt * 1.6); s.y += (p.y + 0.4 - s.y) * min(1, dt * 1.6); s.z += (p.z - s.z) * min(1, dt * 1.6);
      if (here && p.fly && p.z < b.z0 + 4.2 && abs(p.x - X) < 4) { p.fly = false; armed = false; room.say = "The key turns, and the door swings open"; sound("creak", X, C + 1, b.z0); }
      return;
    }
    // It keeps out of reach at first. It is old, and has been caught before: the longer the chase, the slower it goes.
    if (here && p.fly) chase += dt;
    const tired = clamp(1 - chase / 55, 0.2, 1), far = near.set(p.x, p.y - 0.3, p.z).distanceTo(q), scared = here && p.fly && far < 5.5;
    if (t > next || q.distanceTo(goal) < 1) { next = t + 2.6; goal.set(X + (random() - 0.5) * 13, C + 3 + random() * (6.5 * tired + 0.5), mid + (random() - 0.5) * (L - 5)); }
    v.copy(goal).sub(q).normalize(); if (scared) v.addScaledVector(q.clone().sub(near).setY((q.y - near.y) * 0.4).normalize(), 1.1 * tired).normalize();
    u.heading.value.lerp(v, 1 - exp(-dt * 3.2)).normalize(); q.addScaledVector(u.heading.value, dt * ((scared ? 5.6 : 3) * tired));
    q.x = clamp(q.x, X - b.half + 1, X + b.half - 1); q.y = clamp(q.y, C + 2.2, C + 10); q.z = clamp(q.z, b.z0 + 1.2, b.z1 - 1.2);
    if (random() < dt * 8) puffs(q.x, q.y, q.z, 1, hues.blue, { speed: 0.3, s: 0.1, fall: 0.3 });
    if (here && p.fly && far < 1.45) { won.keys = true; told = t; room.say = "Got it!  ·  Now the door, before the others catch you"; sound("won", q.x, q.y, q.z); puffs(q.x, q.y, q.z, 40, hues.blue, { speed: 2.6 }); }
  });
  return room;
}

// ============================================================ 3. The chess set
const SQ = 2.4, MID = -171.5, file = (f) => X + (3.5 - f) * SQ, rank = (r) => MID + (r - 4.5) * SQ;
// A famous old trap, played through to the end by the black side. Yours are the knight's moves.
const GAME = "e2e4 e7e5 g1f3 b8c6 f1c4 c6d4 f3e5 d8g5 e5f7 g5g2 h1f1 g2e4 c4e2 d4f3".split(" ").map((s) => [s.charCodeAt(0) - 97, +s[1], s.charCodeAt(2) - 97, +s[3]]);
const NAMES = { pawn: "pawn", rook: "castle", knight: "knight", bishop: "bishop", queen: "queen", king: "king" };
function chess() {
  const b = CHESS, room = chamber("Giant Chess", "The Giant Chessboard", b, { next: true, sees: ["Winged Keys", "Troll's Chamber"], mat: "wall", gloom: [0.085, 0.085, 0.1] }), { m } = room;
  m.vault("trim", 0xb8b2ac, room.x0, room.x1, b.z0, b.z1, C + 6.2, 4.9, 1, 4, 0xa09a94, 0.26);
  for (const s of [-1, 1]) for (let i = 1; i < 4; i++) { const z = b.z0 + i * (b.z1 - b.z0) / 4; m.pillar(STONE, X + s * b.half, C, z, 0.34, 6.7, 10); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) torch(room, X + s * b.half, C + 2.8, b.z0 + (i + 0.5) * (b.z1 - b.z0) / 4, s * -PI / 2, 9);
  for (const x of [-1, 1]) for (const z of [b.z0 + 2.2, b.z1 - 2.2]) { m.at(X + x * 11, C, z, 0, () => m.stand("firebowl")); room.flame(X + x * 11, C + 1.25, z, 0.42, 14, FIRE); solidAt(X + x * 11, C, z, 0.9, 1.2, 0.9); }
  for (const z of [-7, 0, 7]) room.lamp(X, C + 7.5, MID + z, 20, [0.86, 0.9, 1]);
  for (let f = 0; f < 8; f++) for (let r = 1; r <= 8; r++) m.box("marble", (f + r) % 2 ? 0x4a474f : 0xefe8da, file(f), C + 0.004, rank(r), SQ - 0.02, 0.016, SQ - 0.02, "d");
  for (const s of [-1, 1]) m.box("marble", 0x5a4038, X + s * (4 * SQ + 0.25), C + 0.02, MID, 0.5, 0.06, 8 * SQ + 1, "d").box("marble", 0x5a4038, X, C + 0.02, MID + s * (4 * SQ + 0.25), 8 * SQ, 0.06, 0.5, "d");
  // ---- the men
  const men = [], order = ["rook", "knight", "bishop", "queen", "king", "bishop", "knight", "rook"];
  for (const white of [true, false]) for (let f = 0; f < 8; f++) for (const pawn of [false, true]) { if (!white && !pawn && f === 1) continue; const r = white ? (pawn ? 2 : 1) : pawn ? 7 : 8; men.push({ kind: pawn ? "pawn" : order[f], white, f, r, x: file(f), z: rank(r), y: 0, yaw: white ? 0 : PI, lean: 0, out: false }); }
  const wide = { pawn: 0.62, rook: 0.78, knight: 0.78, bishop: 0.74, queen: 0.8, king: 0.8 }, here_ = V(0, -99, 0);
  // They are solid, but not one that has come to stand where you are.
  add({ y0: C - 1, y1: C + 4.2, hit: (x, z, r) => men.some((q) => !q.out && !q.going && hypot(x - q.x, z - q.z) < wide[q.kind] * 0.86 + r && !(hypot(here_.x - q.x, here_.z - q.z) < wide[q.kind] * 0.86 + 0.34 && hypot(x - q.x, z - q.z) >= hypot(here_.x - q.x, here_.z - q.z))) }, [room.x0, room.x1, b.z0, b.z1]);
  const line = gate(wall(X, rank(2) + SQ / 2, b.half * 2, 0.3, C - 1, C + b.h));
  let sets = null, state = 0, dirty = true; const o = new T.Object3D(), CHIPS = phone ? 70 : 120, chips = []; let rubble;
  function dress() {
    state = 1; const map = texture("castle/marble"); map.anisotropy = 6;
    fetchModel("chessmen").then(({ scene }) => {
      const stone = furnished(room, map, { gain: 1.5, sheen: 0.55, mean: 0.3 }), made = {};
      const pour = (g, n) => { g.setAttribute("dye", new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const q = new T.InstancedMesh(g, stone, n); q.frustumCulled = false; q.layers.enable(1); room.group.add(q); return q; };
      scene.traverse((q) => { if (q.isMesh) made[q.name] = pour(q.geometry, men.filter((e) => e.kind === q.name).length); });
      rubble = pour(new T.IcosahedronGeometry(1, 0), CHIPS); rubble.count = 0; sets = made; dirty = true;
    }).catch((e) => { state = 0; console.warn("No chessmen", e); });
  }
  const tone = { true: [0.74, 0.69, 0.6, 0.9], false: [0.15, 0.15, 0.18, 0.93] };
  function set() {
    const n = {}; for (const q of men) { const i = (n[q.kind] = (n[q.kind] ?? -1) + 1), s = sets[q.kind]; o.position.set(q.x, C + 0.012 + q.y, q.z); o.rotation.set(q.lean, q.yaw, q.roll ?? 0, "YXZ"); o.scale.setScalar(q.out ? 0 : 1); o.updateMatrix(); s.setMatrixAt(i, o.matrix); s.geometry.attributes.dye.setXYZW(i, ...tone[q.white]); }
    for (const s of Object.values(sets)) { s.instanceMatrix.needsUpdate = true; s.geometry.attributes.dye.needsUpdate = true; }
  }
  function shatter(q) {
    q.out = true; sound("crash", q.x, C + 1, q.z); puffs(q.x, C + 1.1, q.z, 34, q.white ? 0xd8d0c0 : 0x55525a, { speed: 2.4, s: 0.3, life: 1.3, fall: 3 });
    for (let i = 0; i < CHIPS / 5; i++) { const y = random() * 2.4; if (chips.length >= CHIPS) chips.shift(); chips.push({ x: q.x + (random() - 0.5) * 0.7, y, z: q.z + (random() - 0.5) * 0.7, vx: (random() - 0.5) * 5, vy: random() * 3, vz: (random() - 0.5) * 5, a: random() * 6, s: 0.07 + random() ** 2 * 0.24, w: q.white, t: 0 }); }
  }
  function fall(dt) {
    let any = false;
    for (const c of chips) if (c.t < 3) { any = true; c.t += dt; c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < c.s * 0.5) { c.y = c.s * 0.5; c.vy *= -0.25; c.vx *= 0.6; c.vz *= 0.6; } else c.a += dt * 6; }
    if (!any || !rubble) return;
    chips.forEach((c, i) => { o.position.set(c.x, C + c.y, c.z); o.rotation.set(c.a, c.a * 1.7, i); o.scale.set(c.s, c.s * 0.7, c.s * 0.85); o.updateMatrix(); rubble.setMatrixAt(i, o.matrix); rubble.geometry.attributes.dye.setXYZW(i, ...tone[c.w]); }); rubble.count = chips.length; rubble.instanceMatrix.needsUpdate = true; rubble.geometry.attributes.dye.needsUpdate = true;
  }
  // The square that is wanted of you.
  const mark = mount(room, new T.Mesh(new T.PlaneGeometry(SQ - 0.1, SQ - 0.1).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { clock }, vertexShader: "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 q;uniform float clock;void main(){float e=max(abs(q.x),abs(q.y)),k=.6+.4*sin(clock*3.);float a=smoothstep(.72,.98,e)*k+.16*k+.25*smoothstep(.06,0.,abs(fract(clock*.5)-e));gl_FragColor=vec4(vec3(1.,.72,.3)*a,1.);}" })));
  const beam = mount(room, new T.Mesh(new T.CylinderGeometry(0.85, 1.05, 3.2, 20, 1, true).translate(0, 1.6, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 q;void main(){gl_FragColor=vec4(vec3(1.,.7,.3)*.22*pow(1.-q.y,2.),1.);}" })));
  // The king's crown, for when he gives it up.
  const crown = mount(room, new T.Group()); { const gilt = new T.MeshPhongMaterial({ color: 0xc8963a, emissive: 0x3a2408, specular: 0xffe0a0, shininess: 60, side: T.DoubleSide }), ring = new T.Mesh(new T.CylinderGeometry(0.24, 0.22, 0.13, 18, 1, true), gilt); crown.add(ring); for (let i = 0; i < 8; i++) { const q = new T.Mesh(new T.ConeGeometry(0.05, 0.2, 4), gilt), a = i / 8 * tau; q.position.set(sin(a) * 0.235, 0.15, cos(a) * 0.235); crown.add(q); } crown.visible = false; }
  let step = -1, act = null, wait = 0, told = -99, end = 0;
  const where = (f, r) => men.find((q) => !q.out && q.f === f && q.r === r), name = (f, r) => "abcdefgh"[f] + r;
  room.trial = { men, get step() { return step; }, get target() { return mark.visible ? [mark.position.x, mark.position.z] : null; }, get end() { return end; }, crown, get ready() { return !!sets; } };
  room.each((dt, p, t, here) => {
    if (!state) dress(); if (!sets) return;
    here_.copy(p); line.open = won.chess && end > 3;
    const yours = !won.chess && (step < 0 || (step < GAME.length && step % 2 === 1 && [3, 5, 13].includes(step))), goal = step < 0 ? [1, 8] : GAME[step]?.slice(2);
    mark.visible = beam.visible = yours && !act; if (mark.visible) { mark.position.set(file(goal[0]), C + 0.03, rank(goal[1])); beam.position.copy(mark.position); }
    fall(dt);
    if (here && !won.chess && p.z < rank(2) + SQ / 2 + 1.1 && t - told > 5) { told = t; room.say = "The white pieces draw their swords  ·  You will have to play your way across"; }
    if (here && step < 0 && t - told > 12) { told = t; room.say = "A chessboard, and every piece taller than you  ·  One black knight is missing. Take his place"; }
    if (act) {
      act.k = min(1, act.k + dt / act.long); const { q, k } = act, e = soft(k); q.x = act.x + (act.tx - act.x) * e; q.z = act.z + (act.tz - act.z) * e; q.lean = (act.takes ? 0.16 : 0.05) * sin(k * PI) * (q.white ? 1 : 1); dirty = true;
      if (act.takes && k > 0.72 && !act.takes.out) shatter(act.takes); if (k > 0.05 && (act.grind -= dt) < 0) { act.grind = 0.34; sound("grind", q.x, C, q.z); }
      if (k === 1) { q.lean = 0; q.going = false; act = null; wait = 0.55; step++; sound("thud", q.x, C, q.z); }
    } else if (yours) {
      if (here && hypot(p.x - file(goal[0]), p.z - rank(goal[1])) < 0.75 && p.y < C + 3) {
        puffs(p.x, C + 0.2, p.z, 16, hues.gold, { speed: 1.2 }); sound("won", p.x, C, p.z); step++; wait = 0.8; told = t;
        room.say = step === 0 ? "You are the black knight now  ·  White always plays first" : step === GAME.length ? "Knight to f3  ·  Checkmate!" : `Knight to ${name(...goal)}`;
        if (step === GAME.length) won.chess = true;
      } else if (step >= 0 && here && t - told > 9) { told = t; room.say = `Your move  ·  Knight to ${name(...goal)}. Walk to the glowing square`; }
    } else if (!won.chess && (wait -= dt) < 0 && here) {
      const [f, r, F, R] = GAME[step], q = where(f, r), takes = where(F, R), far = hypot(file(F) - q.x, rank(R) - q.z);
      act = { q, takes, x: q.x, z: q.z, tx: file(F), tz: rank(R), k: 0, grind: 0, long: 0.9 + far * 0.17 }; q.going = true; q.f = F; q.r = R; told = t;
      room.say = `${q.white ? "White" : "Black"} ${NAMES[q.kind]} ${takes ? "takes the " + NAMES[takes.kind] : "to " + name(F, R)}`;
    }
    if (won.chess && end < 9) {
      // The king throws down his crown, and his men bow and stand aside.
      end += dt; const king = men.find((q) => q.white && q.kind === "king"), k = clamp((end - 0.8) / 1.1), tx = king.x + (p.x - king.x) * 0.72, tz = king.z + (p.z - king.z) * 0.72;
      crown.visible = end > 0.8; if (!crown.at) crown.at = [tx, tz]; crown.position.set(king.x + (crown.at[0] - king.x) * k, C + 3.05 * (1 - k) + 1.9 * sin(k * PI) + 0.08, king.z + (crown.at[1] - king.z) * k); crown.rotation.set(k * 7, k * 2, k * 0.24); if (k === 1 && !crown.down) { crown.down = true; sound("won", ...crown.position.toArray()); room.say = "The white king lays his crown at your feet  ·  The way is clear"; }
      const bow = soft(clamp((end - 1.8) / 1.4)); for (const q of men) if (q.white && !q.out) { q.lean = 0.2 * bow; const s = Math.sign(q.x - X + 0.01); if (abs(q.x - X) < 2.6 && q.z < rank(2.6)) { q.x0 ??= q.x; q.x = q.x0 + s * 1.5 * bow; if (bow > 0 && bow < 1 && random() < dt * 2) sound("grind", q.x, C, q.z); } } dirty = true;
    }
    if (dirty) { dirty = false; set(); }
  });
  return room;
}

// ============================================================ 4. The troll, already seen to
function troll() {
  const b = TROLL, room = chamber("Troll's Chamber", "The Troll's Chamber", b, { next: true, sees: ["Giant Chess", "Seven Bottles"], gloom: [0.07, 0.072, 0.06] }), { m } = room, at = V(X - 1.3, C, (b.z0 + b.z1) / 2 + 0.2);
  m.vault("rubble", 0xa8a49a, room.x0, room.x1, b.z0, b.z1, C + 3.8, 2.9, 1, 2, 0x98948a, 0.2);
  torch(room, X + b.half, C + 2.5, at.z - 3.4, -PI / 2, 9); torch(room, X + b.half, C + 2.5, at.z + 3.4, -PI / 2, 9); torch(room, X - b.half, C + 2.5, at.z, PI / 2, 6);
  room.lamp(X + 0.4, C + 3.2, at.z, 5, PALE);
  // What he broke before he was broken.
  let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) { const a = r() * tau, d = 0.6 + r() * 2.2, s = 0.06 + r() * r() * 0.3; m.at(X + 4 + sin(a) * d * 0.7, C + s * 0.3, b.z0 + 2.4 + cos(a) * d, r() * 6, () => m.ball("rubble", 0xb8b2a8, 0, 0, 0, s * 2, s * 1.2, s * 1.5, 5), 1, r(), r()); }
  for (let i = 0; i < 5; i++) m.beam("oak", 0x8a7058, [X + 3 + r() * 2.4, C + 0.05, b.z0 + 1.4 + r() * 2], [X + 3 + r() * 2.4, C + 0.12 + r() * 0.5, b.z0 + 1.4 + r() * 2.4], 0.09);
  // He takes up most of the floor. One squeezes by on the right.
  for (const [x, z, w, d] of [[0, 0, 2.1, 2.9], [0, -1.5, 0.8, 0.8], [0, 1.8, 1.9, 1.3], [-1.4, 0.2, 0.6, 1.8], [1.35, 0.4, 0.5, 1.8]]) solidAt(at.x + x, C, at.z + z, w, 1.3, d);
  let state = 0, near, far, snore = 1, said = -99, came = -99;
  room.trial = { get ready() { return state === 2; } };
  room.each((dt, p, t, here) => {
    if (!state) { state = 1; fetchModel("troll").then(({ scene }) => { const hide = furnished(room, null, { gain: 1.25, sheen: 0.12, mean: 0.2 }); scene.traverse((q) => { if (!q.isMesh) return; const o = new T.Mesh(q.geometry, hide); o.position.copy(at); o.layers.enable(1); room.group.add(o); if (q.name === "L0") near = o; else far = o; }); state = 2; }).catch((e) => { state = 0; console.warn("No troll", e); }); }
    if (state < 2) return;
    // Out cold, but breathing. A breath lifts the belly and not the boots.
    const close = hypot(p.x - at.x, p.z - at.z) < 7, br = 1 + 0.022 * sin(t * 1.15); near.visible = close; far.visible = !close; near.scale.set(1, br, 1); far.scale.set(1, br, 1);
    if (!here) return; if (t - came > 60) { room.say = "The smell gets to you first  ·  A mountain troll, twelve feet of him, already out cold"; said = t; } came = t;
    if ((snore -= dt) < 0) { snore = 5.4; sound("snore", at.x, C + 0.6, at.z - 1.5); }
    if (t - said > 30) { said = t; room.say = "Somebody has been this way before you"; }
  });
  return room;
}

// ============================================================ 5. Seven bottles between two fires
// In their row: three of poison, two of nettle wine, one that lets you on and one that lets you back. The four
// clues on the parchment leave only this order.
const ROW = "PWFPPWB", TELLS = ["Danger lies before you, and safety behind.", "Seven stand in a row. One lets you walk on through the", "black fire, one takes you back through the purple. Two", "are only nettle wine, and three are poison.", "", "I.   Whichever two hold wine, there is always poison", "      standing at their left hand.", "II.  The two at the ends differ, and neither lets you on.", "III. Neither the smallest nor the largest is poison.", "IV. Second from the left and second from the right", "      are twins once tasted, though not to look at."];
const flames_ = (room, z, tint, dark) => {
  const u = { clock, power: { value: 1 }, tint: { value: new T.Color(tint) }, dark: { value: dark } };
  const o = mount(room, new T.Mesh(new T.PlaneGeometry(3, 4.2, 1, 1).translate(0, 2.1, 0), new T.ShaderMaterial({ name: "Fire wall", transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u, vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 q;uniform float clock,power,dark;uniform vec3 tint;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 p=q*vec2(2.6,1.25)-vec2(0.,clock*2.3);float a=n(p+n(p*1.9)*.9)*.62+n(p*2.6-vec2(0.,clock*1.3))*.38;float y=q.y/(3.7*max(power,.05));float b=smoothstep(0.,.32,a*1.35-y*.95+.12)*smoothstep(1.5,1.15,abs(q.x))*power;
 float core=smoothstep(.2,.75,a*1.2-y*.8);vec3 hot=mix(tint,vec3(1.),core*.55);vec3 black=mix(tint*.95,vec3(.004,.002,.01),smoothstep(.06,.34,a*1.35-y*.95));gl_FragColor=vec4(mix(hot*1.5,black,dark),clamp(b*mix(.85,1.,dark),0.,1.));
 #include <colorspace_fragment>
}` })));
  o.position.set(X, C, z); o.renderOrder = 6; return { o, u };
};
function bottles() {
  const b = VIALS, room = chamber("Seven Bottles", "Snape's riddle", b, { sees: ["Troll's Chamber"], gloom: [0.075, 0.065, 0.1] }), { m } = room, tz = (b.z0 + b.z1) / 2 - 0.6, top = 0.94;
  m.vault("trim", 0xa09aa8, room.x0, room.x1, b.z0, b.z1, C + 3.6, 2.2, 1, 2, 0x8a8494, 0.2);
  m.at(X, C, b.z0, 0, () => m.frame("trim", STONE, DOOR.w, DOOR.h, 0.32, 0.2, true, false)); m.box("plain", 0x020203, X, C + 2, b.z0 + 0.03, DOOR.w, 4, 0.03);
  room.lamp(X, C + 1.8, b.z0 + 1.2, 4, [0.6, 0.6, 1]).lamp(X, C + 2.4, b.z1 - 0.8, 3.5, [0.8, 0.52, 1]).lamp(X, C + 3, tz + 1, 8, PALE);
  for (const s of [-1, 1]) torch(room, X + s * b.half, C + 2.4, tz + 0.4, s * -PI / 2, 5);
  // The table.
  m.box("oak", 0xb49878, X, C + top - 0.04, tz, 4.1, 0.08, 0.86).box("oak", 0x9a8064, X, C + top - 0.14, tz, 3.8, 0.12, 0.7);
  for (const x of [-1.7, 1.7]) { for (const z of [-0.28, 0.28]) m.beam("oak", 0xa08468, [X + x, C, tz + z * 1.25], [X + x, C + top - 0.1, tz + z], 0.12); m.beam("oak", 0xa08468, [X + x, C + 0.25, tz - 0.32], [X + x, C + 0.25, tz + 0.32], 0.08); } m.beam("oak", 0xa08468, [X - 1.7, C + 0.25, tz], [X + 1.7, C + 0.25, tz], 0.09);
  m.at(X, C, tz, 0, () => m.foot(4, 0.8, { reach: 0.5 })); solidAt(X, C, tz, 4.1, 1, 0.86);
  // No two of a shape: [profile, liquid, how full].
  const cork = 0x8a6a48, SHAPES = [
    [[[0, 0], [0.085, 0], [0.09, 0.03], [0.09, 0.3], [0.035, 0.36], [0.03, 0.46], [0.042, 0.48]], 0x1c4a22], [[[0, 0], [0.09, 0], [0.145, 0.08], [0.15, 0.17], [0.09, 0.27], [0.038, 0.32], [0.036, 0.5], [0.05, 0.52]], 0x5c1410], [[[0, 0], [0.04, 0], [0.05, 0.03], [0.045, 0.08], [0.018, 0.1], [0.016, 0.14], [0.024, 0.15]], 0x24407a],
    [[[0, 0], [0.12, 0], [0.12, 0.02], [0.03, 0.26], [0.028, 0.38], [0.04, 0.4]], 0x8a5a14], [[[0, 0], [0.07, 0], [0.075, 0.12], [0.055, 0.2], [0.075, 0.28], [0.03, 0.36], [0.028, 0.43], [0.04, 0.45]], 0x3e1a4a], [[[0, 0], [0.13, 0], [0.17, 0.09], [0.175, 0.26], [0.14, 0.4], [0.05, 0.47], [0.046, 0.6], [0.065, 0.63]], 0x3c4a18], [[[0, 0], [0.06, 0], [0.13, 0.05], [0.14, 0.13], [0.1, 0.21], [0.03, 0.25], [0.028, 0.34], [0.042, 0.36]], 0x9a9482]];
  const jars = [], place = (i) => X + (i - 3) * 0.54;
  (room.after ??= []).push(() => SHAPES.forEach(([line, hue], i) => {
    const o = new T.Group(), L = (f, to = 99) => line.filter(([, y]) => y <= to).map(([r, y]) => new T.Vector2(max(0, r * f), y)), full = line.at(-1)[1] * 0.62, k = line.findIndex(([, y]) => y > full), [r0, y0] = line[k - 1], [r1, y1] = line[k], w = r0 + (r1 - r0) * (full - y0) / (y1 - y0);
    const wet = new T.Mesh(new T.LatheGeometry([...L(0.9, full), new T.Vector2(w * 0.9, full), new T.Vector2(0, full)], 18), new T.MeshPhongMaterial({ color: hue, emissive: new T.Color(hue).multiplyScalar(0.05), specular: 0x888888, shininess: 70, side: T.DoubleSide })), glass = new T.Mesh(new T.LatheGeometry(L(1), 20), room.mats.crystal), stop = new T.Mesh(new T.CylinderGeometry(line.at(-1)[0] * 0.8, line.at(-1)[0] * 0.62, 0.05, 8).translate(0, line.at(-1)[1] + 0.012, 0), new T.MeshPhongMaterial({ color: cork }));
    glass.renderOrder = 3; o.add(wet, stop, glass); o.position.set(place(i), C + top, tz + 0.12); o.traverse((q) => q.layers.enable(1)); room.group.add(o); jars.push(o);
  }));
  // The parchment hangs in the air over them.
  const c = document.createElement("canvas"); c.width = 1024; c.height = 700; const g = c.getContext("2d");
  { const e = g.createRadialGradient(512, 350, 100, 512, 350, 640); e.addColorStop(0, "#e6d5ab"); e.addColorStop(1, "#b0925c"); g.fillStyle = e; g.beginPath(); g.moveTo(14, 20); for (let x = 14; x < 1010; x += 22) g.lineTo(x, 14 + 7 * sin(x * 0.7) * sin(x * 0.13)); for (let y = 14; y < 690; y += 22) g.lineTo(1008 + 7 * sin(y * 0.6), y); for (let x = 1008; x > 14; x -= 22) g.lineTo(x, 684 + 7 * sin(x * 0.5)); for (let y = 684; y > 14; y -= 22) g.lineTo(14 + 7 * sin(y * 0.8), y); g.fill();
    g.fillStyle = "#2a1a0c"; g.font = "italic 600 35px Georgia, serif"; TELLS.forEach((s, i) => g.fillText(s, 60, 86 + i * 54)); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const page = mount(room, new T.Mesh(new T.PlaneGeometry(2.4, 1.64, 10, 1), new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, color: 0xe0d4c0 }))); { const q = page.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.06 * sin(q.getX(i) * 2.4)); } page.position.set(X, C + 2.95, tz - 0.25);
  const ahead = flames_(room, b.z0 + 0.5, 0x6a5cff, 1), behind = flames_(room, b.z1 - 0.35, 0x9a3cff, 0), bar = gate(wall(X, b.z1 - 0.3, DOOR.w + 0.4, 0.25, C - 1, C + 4)), stop = gate(wall(X, b.z0 + 0.75, DOOR.w + 0.6, 0.3, C - 1, C + 4));
  const kinds = { P: "poison", W: "nettle wine", F: "onward", B: "back" }; let pick = -1, hold = 0, entered = false, told = -99, faint = 0, armed = true;
  room.trial = { row: ROW, at: (i) => [place(i), tz + 1.0], get pick() { return pick; } };
  room.each((dt, p, t, here) => {
    const ease = 1 - exp(-dt * 3);
    if (here && !entered && p.z < b.z1 - 1.5) { entered = true; if (!won.onward) { won.back = false; room.say = "Purple fire springs up behind you, and black fire ahead  ·  Seven bottles, and a riddle"; sound("kindle", X, C + 1, b.z1); told = t; } }
    if (!here && p.z > b.z1 + 0.5) { entered = false; won.back = true; }
    bar.open = won.back; stop.open = won.onward;
    ahead.u.power.value += ((won.onward ? 0.16 : 1) - ahead.u.power.value) * ease; behind.u.power.value += ((won.back ? 0 : 1) - behind.u.power.value) * ease; behind.o.visible = behind.u.power.value > 0.02;
    page.position.y = C + 2.95 + 0.03 * sin(t * 0.8); page.rotation.y = 0.03 * sin(t * 0.5); page.material.opacity += ((won.onward ? 0 : 1) - page.material.opacity) * ease; page.visible = page.material.opacity > 0.02;
    if (!here || !jars.length) return;
    // Whichever you stand before lifts from the table. Stay, and you drink it.
    const row = p.z < tz + 1.75 && p.z > tz + 0.3 ? round((p.x - X) / 0.54 + 3) : -1, now = row >= 0 && row < 7 ? row : -1;
    if (now !== pick) { pick = now; hold = 0; if (now < 0) armed = true; }
    const moving = hypot(p.x - (room.px ?? p.x), p.z - (room.pz ?? p.z)) > 0.4 * dt; room.px = p.x; room.pz = p.z;
    hold = pick >= 0 && !moving && armed ? hold + dt : 0;
    jars.forEach((o, i) => { const up = i === pick ? 0.12 + 0.35 * soft(clamp((hold - 1.8) / 1.2)) : 0; o.position.y += (C + top + up - o.position.y) * (1 - exp(-dt * 5)); o.position.z += (tz + 0.12 + (i === pick ? 0.5 * soft(clamp((hold - 1.8) / 1.2)) : 0) - o.position.z) * (1 - exp(-dt * 5)); o.rotation.x = i === pick ? 0.5 * soft(clamp((hold - 2.2) / 0.8)) : 0; });
    if (hold > 0.5 && t - told > 5 && hold < 1.2) { told = t; room.say = `The ${["first", "second", "third", "fourth", "fifth", "sixth", "last"][pick]} bottle  ·  Stand still to drink it, or step away`; }
    if (hold > 3.2) {
      const what = ROW[pick]; hold = 0; armed = false; told = t; sound("drip", p.x, p.y, p.z);
      if (what === "F") { won.onward = true; room.say = "Ice floods through you  ·  The black fire will not burn you now"; puffs(p.x, p.y - 0.4, p.z, 40, hues.blue); sound("won", p.x, p.y, p.z); }
      else if (what === "B") { won.back = true; room.say = "It is like swallowing snow  ·  The purple fire will let you back"; puffs(p.x, p.y - 0.4, p.z, 30, hues.purple); }
      else if (what === "W") { room.say = "Nettle wine  ·  Warm, and no help at all"; puffs(p.x, p.y, p.z, 8, 0xc84a3a); }
      else { room.say = "Poison!  ·  You wake by the door with the taste of a bezoar in your mouth"; faint = 1; sound("thud", p.x, C, p.z); }
    }
    if (faint > 0) { faint = 0; puffs(p.x, p.y - 0.4, p.z, 34, 0x6adf5a); p.x = X; p.z = b.z1 - 2.4; p.yaw = 0; }
  });
  return room;
}
export const trials = () => [snare(), passage(), keys(), chess(), troll(), bottles()];
export const doors = [["Devil's Snare", "Sloping Passage", SNARE.z0, () => won.snare, 2.2, 3.4], ["Sloping Passage", "Winged Keys", PASS.z0, null, 2.2, 3.4], ["Winged Keys", "Giant Chess", KEYS.z0, () => won.keys], ["Giant Chess", "Troll's Chamber", CHESS.z0, () => won.chess], ["Troll's Chamber", "Seven Bottles", TROLL.z0, null]];
