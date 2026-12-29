// Beasts of the open hills: red deer along the edge of the wood, sheep and shaggy cattle on the
// moor, goats on the crags. They graze, look up when something comes, and run when it comes too
// close: a broom overhead, somebody running, a spell, a fire, or a bright light in the night.
import { stand } from "../solids";
import * as T from "three";
import { camera, clock, day, scene } from "../kit";
import { fetchModel } from "../castle/Served";
import { height, path, rand, range, seeded } from "../land";
import { struck } from "../player/glim";
import { alarms } from "../alarms";
import { nearTree } from "./WorldPopulator";
import { open } from "./Sward";
import { waterLevelAt } from "./layout";
import { bog, wood } from "./WoodLand";

const { PI, sin, cos, hypot, atan2, min, max, abs, exp, random, floor, sqrt } = Math;
const TAU = PI * 2, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), angle = (a) => atan2(sin(a), cos(a)), between = (a, b) => a + (b - a) * random();
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// hip: how high the legs begin. legs: where the fore and hind pairs stand. neck: what it turns
// about (up, ahead), which way it points, and how far down it goes to graze. stride: metres.
const BREEDS = {
  stag: { n: [6, 11], size: [0.78, 1.02], hip: 0.72, legs: [0.18, -0.65], neck: [1.02, 0.24, 0.8, 0.6, 1.5], walk: 1.1, run: 11.5, stride: 2.9, wary: 1.25, spread: 5, gait: "bound", cry: "bark", tone: [0.95, 1.2] },
  sheep: { n: [8, 15], size: [0.9, 1.15], hip: 0.3, legs: [0.13, -0.47], neck: [0.72, 0.26, 0.2, 1, 1], walk: 0.6, run: 6.6, stride: 1.25, wary: 0.9, spread: 3.6, gait: "bound", cry: "baa", tone: [0.86, 1.1] },
  "highland-cow": { coat: true, n: [5, 8], size: [1, 1.2], hip: 0.4, legs: [0.3, -0.4], neck: [0.85, 0.42, 0.1, 1, 0.6], walk: 0.7, run: 6.2, stride: 1.9, wary: 0.75, spread: 5.5, gait: "trot", cry: "moo", tone: [0.75, 1.15] },
  goat: { n: [5, 9], size: [0.85, 1.05], hip: 0.34, legs: [0.18, -0.4], neck: [0.7, 0.24, 0.7, 0.7, 1.35], walk: 0.8, run: 7.4, stride: 1.4, wary: 1, spread: 3.4, gait: "bound", cry: "bleat", tone: [0.75, 1.05] },
};
const FAR = 360, NEAR = [15, 52];

// Four legs, a neck and a head that turns, all moved in the vertex shader of one still model.
function limbs(b) {
  const f = (v) => v.toFixed(3), [ny, nz, uy, uz, down] = b.neck;
  return `#include <begin_vertex>
 {
  vec3 q_=transformed;
  // gait: where in the stride, how hard it is running, how far the head is down, where it looks.
  float hind_=step(gait.w,-9.),look_=gait.w+hind_*20.;
  ${b === BREEDS.stag ? "if(hind_>.5&&position.y>1.47){q_=mix(vec3(0.,1.47,.42),q_,.06);}" : ""}
  float along_=dot(q_.yz-vec2(${f(ny)},${f(nz)}),vec2(${f(uy)},${f(uz)}));
  float w_=smoothstep(-.02,.3,along_)*step(${f(nz - 0.12)},q_.z);
  float a_=gait.z*${f(down)}*w_,c_=cos(a_),s_=sin(a_);
  vec2 n_=q_.yz-vec2(${f(ny)},${f(nz)});
  q_.yz=vec2(${f(ny)},${f(nz)})+vec2(n_.x*c_-n_.y*s_,n_.x*s_+n_.y*c_);
  a_=look_*w_;c_=cos(a_);s_=sin(a_);
  vec2 h_=vec2(q_.x,q_.z-${f(nz)});q_.xz=vec2(0.,${f(nz)})+vec2(h_.x*c_+h_.y*s_,-h_.x*s_+h_.y*c_);
  // Legs swing from the hip and fold at the knee as they come forward.
  float fore_=step(${f((b.legs[0] + b.legs[1]) / 2)},position.z),side_=step(0.,position.x-${b === BREEDS.stag ? ".16*(1.-fore_)-.06" : "0."});
  float turn_=gait.x+${b.gait === "trot" ? "3.1416*abs(fore_-side_)" : "fore_*2.5+side_*mix(3.1416,.7,smoothstep(.45,.8,gait.y))"};
  float hip_=${f(b.hip)},z0_=mix(${f(b.legs[1])},${f(b.legs[0])},fore_),l_=smoothstep(hip_*1.12,hip_*.72,position.y);
  float knee_=max(0.,cos(turn_))*1.5*gait.y*(fore_*2.-1.)*smoothstep(hip_*.56,hip_*.4,position.y);
  c_=cos(knee_);s_=sin(knee_);vec2 k_=q_.yz-vec2(hip_*.48,z0_);
  if(position.y<hip_*.56)q_.yz=vec2(hip_*.48,z0_)+vec2(k_.x*c_+k_.y*s_,-k_.x*s_+k_.y*c_);
  a_=sin(turn_)*gait.y*.82*l_;c_=cos(a_);s_=sin(a_);k_=q_.yz-vec2(hip_,z0_);
  vec2 m_=vec2(hip_,z0_)+vec2(k_.x*c_+k_.y*s_,-k_.x*s_+k_.y*c_);q_.yz=mix(q_.yz,m_,step(.001,l_));
  transformed=q_;
 }`;
}
function herdOf(kind, root, room) {
  const breed = BREEDS[kind]; let meshes = null, state = 0, retry = 0;
  const pose = new T.Object3D(), tone = new T.Color();
  return {
    wake() {
      if (meshes || state || clock.value < retry) return !!meshes;
      state = 1;
      fetchModel(kind).then(({ scene: model }) => {
        const levels = []; model.traverse((o) => { if (o.isMesh) levels[+o.name.slice(1)] = o; });
        meshes = levels.map((o, l) => {
          const map = o.geometry.attributes.color ? null : o.material.map, look = new T.MeshStandardMaterial({ map, vertexColors: !map, roughness: 0.86 });
          look.name = "Livestock"; if (map) map.anisotropy = 4;
          const link = (s) => { s.vertexShader = "attribute vec4 gait;\n" + s.vertexShader.replace("#include <begin_vertex>", limbs(breed)); };
          look.onBeforeCompile = (s) => {
            link(s); if (!breed.coat) return;
            // A long russet coat, darker underneath, in place of plain orange.
            s.vertexShader = "varying vec3 vCoat;\n" + s.vertexShader.replace("#include <begin_vertex>", "vCoat=position;\n#include <begin_vertex>");
            s.fragmentShader = "varying vec3 vCoat;\n" + s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
 {vec3 c_=diffuseColor.rgb;float l_=dot(c_,vec3(.3,.5,.2)),red_=smoothstep(.12,.3,c_.r-c_.b);vec2 q_=vec2(vCoat.x+vCoat.z*1.3,vCoat.y);
 float hair_=.6+.16*sin(q_.x*150.+1.4*sin(q_.y*7.)+1.2*sin(q_.x*23.))+.12*sin(q_.x*61.-1.*sin(q_.y*11.));
 diffuseColor.rgb=mix(c_,mix(vec3(.14,.062,.025),vec3(.42,.2,.085),hair_*(.35+.65*smoothstep(.2,1.1,vCoat.y)))*(.55+1.6*l_),red_);}`);
          }; look.customProgramCacheKey = () => "livestock " + kind;
          const g = o.geometry.clone(), mesh = new T.InstancedMesh(g, look, room);
          mesh.gait = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute("gait", mesh.gait);
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(room * 3), 3);
          mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.castShadow = l < 2; mesh.receiveShadow = true; mesh.name = "Livestock " + kind;
          if (l < 2) { mesh.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); mesh.customDepthMaterial.onBeforeCompile = link; mesh.customDepthMaterial.customProgramCacheKey = () => "livestock shadow " + kind; }
          root.add(mesh);
          return mesh;
        });
      }).catch((e) => { state = 0; retry = clock.value + 9; console.warn(kind, e); });
      return false;
    },
    clear() { if (meshes) for (const m of meshes) m.count = 0; },
    put(b, d) {
      if (!meshes) return;
      const m = meshes[min(meshes.length - 1, d < NEAR[0] ? 0 : d < NEAR[1] ? 1 : 2)], n = m.count; if (n >= room) return;
      pose.position.set(b.x, b.y, b.z); pose.rotation.set(b.pitch, b.yaw, b.roll, "YXZ"); pose.scale.setScalar(b.size * b.shrink); pose.updateMatrix(); pose.matrix.toArray(m.instanceMatrix.array, n * 16);
      m.gait.array.set([b.phase, b.amp, b.down, b.look - (b.hind ? 20 : 0)], n * 4);
      tone.setScalar(b.tone); if (b.flash > 0) tone.lerp(red, b.flash); tone.toArray(m.instanceColor.array, n * 3);
      m.count = n + 1;
    },
    done() {
      if (meshes) for (const m of meshes) { m.visible = m.count > 0; if (!m.visible) continue; for (const a of [m.instanceMatrix, m.gait, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; } }
    },
  };
}
const red = new T.Color(1.9, 0.5, 0.4);

// Ground a beast will set foot on.
const firm = (x, z) => height(x, z) > max(0.7, waterLevelAt(x, z) + 0.25) && !nearTree(x, z, (t, d) => d < (t.r + 0.6) ** 2);
export function livestock() {
  const root = new T.Group(); root.name = "Grazing herds"; scene.add(root);
  const calls = [], herds = [];
  seeded(5150, () => {
    // Where the turf is good, well away from the paths and from one another.
    const wish = ["stag", "sheep", "highland-cow", "stag", "goat", "sheep", "stag", "highland-cow", "sheep", "goat", "stag", "sheep", "highland-cow", "stag", "goat", "sheep", "stag", "highland-cow", "wood", "wood", "wood", "wood", "wood"];
    for (let i = 0; i < 9000 && wish.length; i++) {
      const x = range(-1120, 1120), z = range(-1080, 1080), h = height(x, z), slope = hypot(height(x + 6, z) - height(x - 6, z), height(x, z + 6) - height(x, z - 6)) / 12, deep = wish[0] === "wood", kind = deep ? "stag" : wish[0];
      if (h < 5 || h > (kind === "goat" ? 130 : 92) || slope > (kind === "goat" ? 0.7 : 0.3) || (kind === "goat" && slope < 0.2 && i < 6000)) continue;
      if (deep) { if (wood(x, z) < 0.55 || path(x, z) < 6 || path(x, z) > 45 || !open(x, z) || bog(x, z) > 0.3 || herds.some((q) => hypot(q.x - x, q.z - z) < 120)) continue; }
      else if (wood(x, z) > 0.12 || path(x, z) < 12 || !open(x, z) || ![0, 1.57, 3.14, 4.71].every((a) => open(x + 14 * cos(a), z + 14 * sin(a)) && height(x + 14 * cos(a), z + 14 * sin(a)) > 3)) continue;
      // The first few live where everybody comes by.
      const near = min(hypot(x + 250, z - 250), hypot(x - 130, z - 60), hypot(x + 700, z + 60)); if (wish.length > 14 && near > 520) continue;
      if (herds.some((q) => hypot(q.x - x, q.z - z) < 150)) continue;
      wish.shift();
      const breed = BREEDS[kind], herd = { kind, breed, x, z, hx: x, hz: z, mood: "graze", until: range(4, 20), alarm: 0, from: null, beasts: [], heard: -99 };
      for (let k = 0, n = breed.n[0] + floor(rand() * (breed.n[1] - breed.n[0] + 1)); k < (deep ? min(n, 5) : n); k++) {
        const a = k * 2.4 + rand(), r = breed.spread * sqrt(k + 0.4), young = rand() < 0.2;
        herd.beasts.push({ herd, kind, x: x + cos(a) * r, z: z + sin(a) * r, y: 0, yaw: range(0, TAU), pitch: 0, roll: 0, phase: range(0, 6), amp: 0, down: 1, look: 0, speed: 0, size: range(...breed.size) * (young ? 0.68 : 1), shrink: 1, tone: range(...breed.tone), hind: kind === "stag" && (k > 1 || young), k: rand(), eat: range(0, 8), lag: 0, goal: null, state: "", t: 0, lift: 0, flash: 0 });
      }
      herds.push(herd);
    }
  });
  const kinds = Object.fromEntries(Object.keys(BREEDS).map((k) => [k, herdOf(k, root, herds.filter((h) => h.kind === k).reduce((n, h) => n + h.beasts.length, 0))]));
  const beasts = herds.flatMap((h) => h.beasts);
  // In the dark only their eyes show, where the light of a wand catches them.
  const EYES = { stag: [1.5, 0.56], sheep: [0.8, 0.56], "highland-cow": [1.08, 0.88], goat: [0.88, 0.45] }, SHINE = 80;
  const eyes = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tall: { value: 800 }, power: { value: 0 } },
    vertexShader: "uniform float tall;varying float vNear;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;vNear=smoothstep(75.,30.,-v.z)*smoothstep(1.,4.,-v.z);gl_PointSize=clamp(.11*tall/max(.5,-v.z),1.6,9.);}",
    fragmentShader: "uniform float power;varying float vNear;void main(){float a=smoothstep(1.,.1,length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vec3(.62,1.,.55)*a*power*vNear,1.);}" }));
  eyes.geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(SHINE * 3), 3).setUsage(T.DynamicDrawUsage)); eyes.frustumCulled = false; eyes.visible = false; eyes.name = "Eyes in the dark"; root.add(eyes);
  let seen = 0;
  function shine(b) {
    if (seen > SHINE - 2 || b.down > 0.35 || b.state) return;
    const a = b.yaw + b.look, e = EYES[b.kind], n = b.herd.breed.neck[1], s = b.size, u = n + (e[1] - n) * cos(b.look), v = (e[1] - n) * sin(b.look);
    for (const k of [-0.075, 0.075]) eyes.geometry.attributes.position.setXYZ(seen++, b.x + (sin(b.yaw) * u + cos(b.yaw) * v) * s + cos(a) * k + sin(a) * 0.1, b.y + e[0] * s, b.z + (cos(b.yaw) * u - sin(b.yaw) * v) * s - sin(a) * k + cos(a) * 0.1);
  }

  // What frightens a herd, how much, and from where.
  function threat(h, p, speed) {
    let worst = 0, from = null;
    const feel = (k, x, z) => { if (k > worst) { worst = k; from = [x, z]; } };
    const c = h.breed.wary, d = hypot(p.x - h.x, p.z - h.z) - h.breed.spread * 1.4, above = p.y - height(p.x, p.z);
    if (p.fly) { const bolt = (30 + speed * 0.95) * c, high = smooth(85, 22, above); feel((bolt / max(4, d)) * high, p.x, p.z); }
    else if (p.y > 0) feel(((speed > 5.4 ? 25 : speed > 2.2 ? 13 : speed > 0.4 ? 7 : 4) * c) / max(1, d), p.x, p.z);
    // By night a lit wand is seen from far away.
    if (alarms.light > 0.4) feel((alarms.light * 19 * (1 - 0.5 * day.value) * c) / max(2, d), p.x, p.z);
    if (clock.value - struck.t < 1.2) feel(36 / max(2, hypot(struck.x - h.x, struck.z - h.z)), struck.x, struck.z);
    for (const a of alarms.list) feel(a.r / max(2, hypot(a.x - h.x, a.z - h.z)), a.x, a.z);
    return [worst, from];
  }
  function lead(h, dt, p, speed) {
    const [k, from] = threat(h, p, speed), t = clock.value;
    h.until -= dt;
    if (k >= 1 && h.mood !== "bolt") {
      Object.assign(h, { mood: "bolt", until: between(4.5, 7), from, swerve: between(-0.5, 0.5) });
      for (const b of h.beasts) b.lag = 0.05 + random() * 0.55;
      if (t - h.heard > 3) { h.heard = t; calls.push({ kind: "stampede", x: h.x, y: height(h.x, h.z) + 1, z: h.z }); for (let i = 0; i < 2; i++) { const b = h.beasts[floor(random() * h.beasts.length)]; calls.push({ kind: h.breed.cry, x: b.x, y: b.y + 1, z: b.z }); } }
    } else if (k >= 1) { h.until = max(h.until, 2.6); h.from = from; }
    else if (k > 0.52 && h.mood === "graze") { Object.assign(h, { mood: "alert", until: between(3, 6), from }); for (const b of h.beasts) b.lag = random() * 0.9; if (random() < 0.5) { const b = h.beasts[0]; calls.push({ kind: h.breed.cry, x: b.x, y: b.y + 1, z: b.z }); } }
    else if (k > 0.52 && h.mood === "alert") { h.until = max(h.until, 1.5); h.from = from; }
    else if (h.until < 0) Object.assign(h, { mood: h.mood === "bolt" ? "alert" : "graze", until: h.mood === "bolt" ? between(3, 6) : between(14, 40) });
    // The middle of the herd goes with it.
    let x = 0, z = 0; for (const b of h.beasts) { x += b.x; z += b.z; } h.x = x / h.beasts.length; h.z = z / h.beasts.length;
    if (random() < dt * 0.05 && hypot(p.x - h.x, p.z - h.z) < 60) { const b = h.beasts[floor(random() * h.beasts.length)]; if (!b.state) calls.push({ kind: h.breed.cry, x: b.x, y: b.y + 1, z: b.z }); }
  }
  function beast(b, dt, p) {
    const h = b.herd, breed = h.breed, t = clock.value;
    b.flash = max(0, b.flash - dt * 1.6);
    if (b.state) {
      // Under a spell. SpellWork.js says what kind; here it is only carried out.
      b.t += dt; b.speed = 0;
      if (b.state === "stunned") { const k = smooth(0, 0.35, b.t) * (1 - smooth(b.long - 0.9, b.long, b.t)); b.roll = 1.45 * k; b.amp = 0.12 * k; b.down = 0.25 * k; b.lift = 0.1 * k; if (b.t > b.long) { b.state = ""; b.roll = 0; h.mood = "bolt"; h.until = 5; h.from = [p.x, p.z]; } }
      else if (b.state === "lifted") { const k = smooth(0, 1.2, b.t) * (1 - smooth(b.long - 1.1, b.long, b.t)); b.lift = 2.5 * k + 0.16 * k * sin(t * 2.2); b.roll = 0.22 * k * sin(t * 1.3); b.phase += dt * 11 * k; b.amp = 0.75 * k; b.down = 0; b.look = 0.5 * sin(t * 2) * k; if (b.t > b.long) { b.state = ""; b.roll = b.lift = 0; h.mood = "bolt"; h.until = 5; h.from = [p.x, p.z]; } }
      else if (b.state === "changed") { b.shrink = max(0, 1 - b.t * 3); if (b.t > b.long) { b.shrink = min(1, (b.t - b.long) * 3); if (b.shrink >= 1) { b.state = ""; h.mood = "bolt"; h.until = 4; h.from = [p.x, p.z]; } } }
      b.y = height(b.x, b.z) + b.lift;
      return;
    }
    b.shrink = 1;
    let want = 0, aim = b.yaw, down = 0, look = 0;
    b.lag -= dt;
    if (h.mood === "bolt" && b.lag < 0) {
      // Away from it, keeping together, and round whatever is in the way.
      const ax = b.x - h.from[0], az = b.z - h.from[1], l = hypot(ax, az) || 1; let vx = ax / l, vz = az / l;
      vx += (h.x - b.x) * 0.02; vz += (h.z - b.z) * 0.02;
      const out = hypot(h.x - h.hx, h.z - h.hz); if (out > 95) { const k = min(1.5, (out - 95) / 60); vx += ((h.hx - h.x) / out) * k; vz += ((h.hz - h.z) / out) * k; }
      for (const o of h.beasts) if (o !== b) { const u = b.x - o.x, v = b.z - o.z, q = u * u + v * v; if (q < 5 && q > 0.001) { vx += u * 0.35; vz += v * 0.35; } }
      aim = atan2(vx, vz) + h.swerve * 0.6 + 0.25 * sin(t * 1.3 + b.k * 9); want = breed.run * (0.86 + 0.24 * b.k) * (h.until < 1.4 ? 0.45 : 1); down = b.down > 0.05 ? 0 : -0.06;
    } else if (h.mood === "alert" || h.mood === "bolt") {
      // Heads up, all looking one way.
      if (b.lag < 0 && h.from) { const a = atan2(h.from[0] - b.x, h.from[1] - b.z); look = clamp(angle(a - b.yaw), -1, 1); if (abs(angle(a - b.yaw)) > 1.3) aim = a; down = -0.1; } else down = b.down;
    } else {
      b.eat -= dt;
      if (b.goal) { const u = b.goal[0] - b.x, v = b.goal[1] - b.z; if (hypot(u, v) < 0.5 || b.eat < -14) b.goal = null; else { aim = atan2(u, v); want = breed.walk; down = 0.35; } }
      else {
        down = b.eat % 9 > -1.8 && b.k > 0.35 && sin(t * 0.21 + b.k * 40) > 0.72 ? 0 : 1; look = down ? 0 : 0.6 * sin(t * 0.5 + b.k * 20);
        if (b.eat < 0) { b.eat = between(6, 20); const a = random() * TAU, r = breed.spread * sqrt(h.beasts.length) * 0.8 * sqrt(random()), back = hypot(h.x - h.hx, h.z - h.hz) > 26 ? 0.25 : 0, x = h.x + cos(a) * r + (h.hx - h.x) * back, z = h.z + sin(a) * r + (h.hz - h.z) * back; if (firm(x, z)) b.goal = [x, z]; }
      }
    }
    if (want > 0) {
      const ahead = want > 3 ? 4 : 1.2;
      for (const a of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.6]) if (firm(b.x + sin(aim + a) * ahead, b.z + cos(aim + a) * ahead)) { aim += a; break; }
    }
    if (want || abs(angle(aim - b.yaw)) > 1.2) b.yaw += clamp(angle(aim - b.yaw) * (1 - exp(-dt * 5)), -dt * 4, dt * 4);
    b.speed += clamp(want - b.speed, -dt * 7, dt * 11);
    if (b.speed > 0.05) {
      const x = b.x + sin(b.yaw) * b.speed * dt, z = b.z + cos(b.yaw) * b.speed * dt;
      if (firm(x, z)) { b.x = x; b.z = z; } else { b.speed *= 0.6; b.goal = null; }
    }
    const fast = clamp(b.speed / breed.run), stride = breed.stride * b.size * (0.42 + 0.58 * fast);
    b.phase = (b.phase + (b.speed * dt * TAU) / stride) % (TAU * 8);
    b.amp += ((b.speed < 0.08 ? 0 : 0.36 + 0.64 * fast) - b.amp) * (1 - exp(-dt * 9));
    b.down += (down - b.down) * (1 - exp(-dt * (down <= 0 ? 7 : 2.2)));
    b.look += (look - b.look) * (1 - exp(-dt * 5));
    const c = sin(b.yaw) * 0.5, s = cos(b.yaw) * 0.5, rise = atan2(height(b.x + c, b.z + s) - height(b.x - c, b.z - s), 1), leap = breed.gait === "bound" ? fast : fast * 0.3;
    b.pitch += (-rise + 0.13 * leap * sin(b.phase + 0.6) - b.pitch) * (1 - exp(-dt * 12));
    b.y = height(b.x, b.z) - 0.02 + max(0, 0.2 * leap * b.size * sin(b.phase + 1.9));
  }
  return {
    herds, beasts, calls, kinds, root,
    // The nearest beast within reach of a point.
    at(x, y, z, r) { let best = null, least = r; for (const b of beasts) { if (b.state === "changed") continue; const d = hypot(b.x - x, b.y + 0.7 * b.size - y, b.z - z); if (d < least) { least = d; best = b; } } return best; },
    spell(b, state, long) { Object.assign(b, { state, long, t: 0, goal: null, speed: 0, flash: state === "stunned" ? 1 : 0 }); },
    update(dt, p, speed) {
      const e = camera.position; dt = min(dt, 0.1);
      for (const k of Object.values(kinds)) k.clear();
      root.visible = e.z < 1500 && e.y > -2; seen = 0; const dark = (1 - day.value) * (0.3 + 0.7 * alarms.light) * (alarms.light > 0.1 ? 1 : 0.8);
      if (!root.visible) return;
      for (const h of herds) {
        const d = hypot(h.x - e.x, h.z - e.z, 0.5 * (e.y - height(h.x, h.z)));
        if (d > FAR + 60) { if (h.mood !== "graze") h.mood = "graze"; continue; }
        if (!kinds[h.kind].wake()) continue;
        lead(h, dt, p, speed);
        for (const b of h.beasts) { beast(b, dt, p); const q = hypot(b.x - e.x, b.y - e.y, b.z - e.z); if (q < 12 && b.shrink > 0.5) stand(b, b.x, b.y, b.z, h.kind === "highland-cow" || h.kind === "stag" ? 0.6 : 0.35); if (q < FAR && b.shrink > 0.02) kinds[h.kind].put(b, q); if (dark > 0.05 && q < 75) shine(b); }
      }
      for (const k of Object.values(kinds)) k.done();
      eyes.visible = seen > 0; eyes.geometry.setDrawRange(0, seen); if (seen) { eyes.geometry.attributes.position.needsUpdate = true; eyes.material.uniforms.power.value = dark * 1.5; eyes.material.uniforms.tall.value = innerHeight; }
    },
  };
}
