// The black dragon and the ground it has burnt. It paces the clearing with its
// wings folded, and stops to rest and spread them. It watches you come, warns you
// with a growl, and if you stay too close it breathes fire over your head.
import * as T from "three";

import { camera, clock, day, glowTexture, paint, scene } from "../kit";
import { height, range, seeded } from "../land";
import { trails } from "./layout";
import { blank, finish, shaded, tube } from "./AncientTrees";
import { register } from "./WorldPopulator";
import { flock, acting, play } from "./Flock";
import { lair } from "./Lair";

const { PI, sin, cos, hypot, atan2, max, min, exp, random, floor } = Math;
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const between = (a, b) => a + (b - a) * random(), angle = (a) => atan2(sin(a), cos(a));
// Hinges of the jaw and neck in the model's rest pose.
const JAW = [3.66, 5.98], NECK = [3.3, 5.41];
export const turnHead = `
  // The tail follows the body round a bend.
  {float s=max(0.,1.8-place.z);place.x+=bow*s*s*.5;}
  {float j=jaw*regard.z,c=cos(j),s=sin(j);vec2 q=place.yz-vec2(${JAW});place.yz=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+vec2(${JAW});}
  {float j=turn*regard.y,c=cos(j),s=sin(j);vec2 q=place.yz-vec2(${NECK.map((v) => v.toFixed(2))});place.yz=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+vec2(${NECK.map((v) => v.toFixed(2))});}
  {float j=turn*regard.x,c=cos(j),s=sin(j);vec2 q=vec2(place.x,place.z-${NECK[1]});place.x=q.x*c+q.y*s;place.z=q.y*c-q.x*s+${NECK[1]};
  }`;

// Sprites that drift, grow and fade: fire, smoke and sparks.
export function wisp() {
  // Ragged on purpose: round sprites read as balls of light, never as flame.
  return paint(128, 128, (g) => {
    seeded(515, () => {
      for (let i = 0; i < 46; i++) {
        const a = range(0, 6.28), r = 40 * Math.sqrt(range(0, 1)), s = range(7, 22) * (1 - r / 62), x = 64 + sin(a) * r, y = 64 + cos(a) * r, c = g.createRadialGradient(x, y, 0, x, y, s);
        c.addColorStop(0, `rgba(255,255,255,${range(0.1, 0.42)})`);
        c.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = c;
        g.fillRect(0, 0, 128, 128);
      }
    });
  });
}
export function puffs(root, count, additive, map = glowTexture(), alpha = "r") {
  const g = new T.BufferGeometry(), at = new Float32Array(count * 3), tone = new Float32Array(count * 4), size = new Float32Array(count);
  g.setAttribute("position", new T.BufferAttribute(at, 3));
  g.setAttribute("tone", new T.BufferAttribute(tone, 4));
  g.setAttribute("size", new T.BufferAttribute(size, 1));
  const scale = { value: 1 };
  const points = new T.Points(g, new T.ShaderMaterial({
    uniforms: { map: { value: map }, scale }, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `attribute vec4 tone;attribute float size;uniform float scale;varying vec4 c;varying float roll;
      void main(){c=tone;roll=float(gl_VertexID)*1.7+tone.a*2.;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(700.,scale*size/max(.4,-v.z));if(v.z>-1.)gl_PointSize=0.;}`,
    fragmentShader: `uniform sampler2D map;varying vec4 c;varying float roll;
      void main(){vec2 q=gl_PointCoord-.5;q=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*q+.5;float a=texture2D(map,q).${alpha}*c.a;if(a<.004)discard;gl_FragColor=vec4(c.rgb,a);
      #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  root.add(points);
  const list = Array.from({ length: count }, () => ({ at: V(), v: V(), age: 9, life: 1 }));
  let next = 0;
  return {
    emit(from, v, life, a, b, hue) {
      const q = list[next++ % count];
      q.at.copy(from); q.v.copy(v);
      Object.assign(q, { age: 0, life, a, b, hue });
    },
    update(dt, look) {
      scale.value = 0.5 * innerHeight * camera.projectionMatrix.elements[5];
      let any = false;
      list.forEach((q, i) => {
        q.age += dt;
        const f = q.age / q.life;
        if (f >= 1) { size[i] = 0; tone[i * 4 + 3] = 0; return; }
        any = true;
        q.at.addScaledVector(q.v, dt);
        q.at.toArray(at, i * 3);
        size[i] = q.a + (q.b - q.a) * Math.sqrt(f);
        look(f, tone, i * 4, q);
      });
      points.visible = any;
      for (const a of Object.values(g.attributes)) a.needsUpdate = true;
    },
  };
}
// Snapped, burnt trunks, and what is left of its meals.
function remains(root) {
  return seeded(66066, () => {
    const wood = blank(), bone = blank(), solid = [];
    for (let i = 0; i < 9; i++) {
      const a = lair.yaw + PI + (i - 4) * 0.52 + range(-0.12, 0.12), r = range(15.9, 18.6), x = lair.x + sin(a) * r, z = lair.z + cos(a) * r, y = height(x, z);
      const h = range(2.2, 8.5), w = range(0.42, 0.72), out = [sin(a) * range(0.05, 0.2), cos(a) * range(0.05, 0.2)];
      const line = [];
      for (let k = 0; k < 8; k++) { const t = k / 7; line.push([V(x + out[0] * h * t * t, y - 0.5 + (h + 0.5) * t, z + out[1] * h * t * t), w * (k ? 1 - 0.55 * t : 1.55)]); }
      tube(line, 9, wood);
      // Splinters stand where the trunk broke.
      const top = line.at(-1)[0];
      for (let k = 0; k < 6; k++) { const b = k * 1.05 + range(0, 0.5), d = w * 0.32; tube([[V(top.x + sin(b) * d, top.y - 0.15, top.z + cos(b) * d), 0.13], [V(top.x + sin(b) * d * 1.25, top.y + range(0.3, 1.2), top.z + cos(b) * d * 1.25), 0.01]], 4, wood); }
      for (let k = 0; k < 3; k++) { const q = line[3 + k][0], b = range(0, 6.28), l = range(0.6, 2.1); tube([[q.clone(), 0.13], [q.clone().add(V(sin(b) * l * 0.6, l * 0.24, cos(b) * l * 0.6)), 0.075], [q.clone().add(V(sin(b) * l, l * 0.22, cos(b) * l)), 0.02]], 5, wood); }
      solid.push({ x, z, r: w * 1.35, y, h, type: "charm" });
    }
    for (let i = 0; i < 4; i++) {
      const a = lair.yaw + [1.25, -1.35, 2.5, -2.3][i], r = [14.6, 14.9, 14.4, 15][i], turn = a + PI / 2 + range(-0.4, 0.4), l = range(3.5, 6.5), line = [];
      for (let k = 0; k < 9; k++) { const t = k / 8 - 0.5, x = lair.x + sin(a) * r + sin(turn) * l * t, z = lair.z + cos(a) * r + cos(turn) * l * t; line.push([V(x, height(x, z) + 0.26, z), 0.42 * (1 - 0.35 * (t + 0.5)) * (k % 8 ? 1 : 0.55)]); if (k % 2 === 0) solid.push({ x, z, r: 0.5, y: line[k][0].y, h: 0.6, type: "charm" }); }
      tube(line, 8, wood);
    }
    // A rib cage and scattered long bones.
    for (const [a, r, s] of [[0.62, 13.2, 1], [-0.85, 12.6, 0.72]]) {
      const b = lair.yaw + a, cx = lair.x + sin(b) * r, cz = lair.z + cos(b) * r, turn = b + 1.1, spine = [];
      for (let k = 0; k < 9; k++) {
        const t = (k - 4) * 0.27 * s, x = cx + sin(turn) * t, z = cz + cos(turn) * t, y = height(x, z);
        spine.push([V(x, y + 0.09, z), 0.05 * s]);
        if (k > 0 && k < 8) for (const e of [-1, 1]) {
          const q = (u, v) => V(x + cos(turn) * e * u * s, y + 0.08 + v * s, z - sin(turn) * e * u * s), g = 1 - 0.1 * (k - 4) ** 2 / 2;
          tube([[q(0, 0), 0.03 * s], [q(0.34 * g, 0.12), 0.028 * s], [q(0.5 * g, 0.42 * g), 0.024 * s], [q(0.38 * g, 0.72 * g), 0.018 * s], [q(0.16 * g, 0.82 * g), 0.008 * s]], 5, bone);
        }
      }
      tube(spine, 6, bone);
    }
    for (let i = 0; i < 26; i++) {
      const a = lair.yaw + range(-1.7, 1.7), r = range(6, 14), x = lair.x + sin(a) * r, z = lair.z + cos(a) * r, y = height(x, z), b = range(0, 6.28), l = range(0.14, 0.42), e = V(sin(b) * l, 0, cos(b) * l), c = V(x, y + 0.045, z);
      tube([[c.clone().sub(e), 0.045], [c.clone().addScaledVector(e, -0.7), 0.02], [c.clone().addScaledVector(e, 0.7), 0.02], [c.clone().add(e), 0.048]], 5, bone);
    }
    const mesh = (out, material) => { const m = new T.Mesh(finish(out), material); m.castShadow = m.receiveShadow = true; root.add(m); };
    const burnt = shaded(new T.MeshStandardMaterial({ color: 0x15110f, roughness: 0.95 }), "charred", {
      fragment: `float heat_=smoothstep(.72,1.,sin(hp.y*9.+sin(hp.x*7.)*2.)*sin(hp.x*11.+hp.z*9.+hp.y*3.));
        diffuseColor.rgb*=.7+.6*fract(sin(dot(floor(hp*vec3(9.,2.5,9.)),vec3(12.9,78.2,37.7)))*4375.5);`,
    });
    mesh(wood, burnt);
    mesh(bone, shaded(new T.MeshStandardMaterial({ color: 0x9b917c, roughness: 0.85 }), "old bones", {}));
    return solid;
  });
}
function ash(root) {
  const rings = [];
  // A plain fan would cut through the ground, so lay a grid of rings instead.
  for (let r = 0; r <= 22; r++) for (let k = 0; k <= 64; k++) { const a = (k / 64) * 2 * PI, d = r * (lair.r + 5) / 22, x = lair.x + sin(a) * d, z = lair.z + cos(a) * d; rings.push(x, height(x, z) + 0.045, z); }
  const index = [];
  for (let r = 0; r < 22; r++) for (let k = 0; k < 64; k++) { const a = r * 65 + k; index.push(a, a + 65, a + 1, a + 1, a + 65, a + 66); }
  const bed = new T.BufferGeometry();
  bed.setAttribute("position", new T.Float32BufferAttribute(rings, 3));
  bed.setIndex(index);
  bed.computeVertexNormals();
  const heat = { value: 0 };
  const material = shaded(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), "ash", {
    uniforms: (s) => { s.uniforms.heat = heat; s.uniforms.beat = clock; },
    fragmentHead: `uniform float heat,beat;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      float f2(vec2 p){return .5*n2(p)+.25*n2(p*2.1+7.)+.125*n2(p*4.3+3.)+.125*n2(p*9.1);}
      float cracks(vec2 p){float a=abs(f2(p*.55)-.47),b=abs(f2(p*1.4+31.)-.48);return max(1.-smoothstep(.0,.016,a),.35*(1.-smoothstep(0.,.012,b))*step(.5,n2(p*.4)));}\n`,
    fragment: `float away_=length(hp.xz-vec2(${lair.x}.,${lair.z}.)),rough_=f2(hp.xz*.8),fine_=f2(hp.xz*5.);
      diffuseColor.rgb=mix(vec3(.012,.010,.009),vec3(.085,.08,.076),smoothstep(.42,.72,rough_)*(.4+.6*fine_));
      diffuseColor.a=smoothstep(${(lair.r + 3.6).toFixed(1)},${(lair.r - 4.5).toFixed(1)},away_+7.*(rough_-.45))*(.42+.4*rough_);`,
  });
  const inner = material.onBeforeCompile;
  material.onBeforeCompile = (s) => {
    inner(s);
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float live_=smoothstep(.5,.72,f2(hp.xz*.31+vec2(beat*.03,3.)))*smoothstep(14.,5.,away_);
      totalEmissiveRadiance+=vec3(1.,.2,.035)*cracks(hp.xz)*live_*(.3+.7*heat)*exp(-.055*distance(cameraPosition,hp))*(.75+.25*sin(beat*1.7+hp.x));`);
  };
  const mesh = new T.Mesh(bed, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  root.add(mesh);
  return heat;
}

export function dragon() {
  // It faces whoever comes off the nearest trail.
  let best = 1e9;
  for (const line of trails) for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1], [c, d] = line[i], u = c - a, v = d - b, k = clamp(((lair.x - a) * u + (lair.z - b) * v) / (u * u + v * v));
    const x = a + u * k, z = b + v * k, far = hypot(x - lair.x, z - lair.z);
    if (far < best) { best = far; lair.yaw = atan2(x - lair.x, z - lair.z); lair.trail = [x, z]; }
  }
  const root = new T.Group();
  root.name = "Dragon's lair";
  scene.add(root);
  const forward = V(0, 0, 1), side = V(1, 0, 0), bow = { value: 0 };
  const regard = { value: new T.Vector4() }, blaze = { value: 0 }, act = acting("Idle", 3);
  // It turns about a point between its feet, a little ahead of the model's middle.
  const FEET = 3.7, at = V(0, 0, 0), over = (f, s) => height(at.x + forward.x * f + side.x * s, at.z + forward.z * f + side.z * s);
  const gait = { x: lair.x + sin(lair.yaw), z: lair.z + cos(lair.yaw), yaw: lair.yaw, speed: 0, spin: 0, fold: 0, goal: null, legs: 0, rest: 7, turning: false, spread: true, beat: 0, stall: 0 };
  let pitch = 0, roll = 0;
  // Tilt to the slope and rest on the lower ground.
  function stand(ease) {
    forward.set(sin(gait.yaw), 0, cos(gait.yaw));
    side.set(cos(gait.yaw), 0, -sin(gait.yaw));
    at.set(gait.x - forward.x * FEET, at.y, gait.z - forward.z * FEET);
    const nose = (over(5.4, 0.6) + over(5.4, -0.6)) / 2, hip = (over(2.4, 0.6) + over(2.4, -0.6)) / 2, lean = (over(4, 1) + over(2, 1) - over(4, -1) - over(2, -1)) / 4;
    pitch += (-atan2(nose - hip, 3) - pitch) * ease;
    roll += (atan2(lean, 1) * 0.8 - roll) * ease;
    at.y += (hip + sin(pitch) * 2.4 - 0.05 - at.y) * ease;
  }
  stand(1);
  const body = flock("dragon", {
    room: 1, near: [34], far: 170, shadow: true, dark: 0.7, material: { side: T.DoubleSide, roughness: 0.52, metalness: 0.12, normalScale: new T.Vector2(1.3, 1.3) },
    uniforms: { regard, blaze, bow }, vertex: "attribute float jaw;attribute float turn;uniform vec4 regard;uniform float bow;varying float part_;varying float maw_;\n",
    rest: turnHead, bend: "part_=part;maw_=jaw;",
    fragmentHead: "uniform float blaze;varying float part_;varying float maw_;\n",
    fragment: `vec3 hide_=diffuseColor.rgb;float grey_=dot(hide_,vec3(.33));
      if(part_>1.5)diffuseColor.rgb=mix(vec3(grey_),hide_,.5)*.34;else if(part_>.5)diffuseColor.rgb=mix(vec3(grey_),hide_,.8)*vec3(.4,.32,.3);
      // A cold edge keeps black scales apart from the black wood behind them.
      diffuseColor.rgb+=vec3(.05,.058,.07)*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);`,
    glow: `if(part_<.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.5,.14)*(1.6+2.5*blaze);
      totalEmissiveRadiance+=vec3(1.,.28,.05)*blaze*maw_*.5;`,
    prepare({ meta, shapes }) {
      const { rig } = meta, name = (i) => rig[i][0], jaw = [], turn = [];
      rig.forEach((_, i) => {
        let k = i, mouth = false, hold = 0;
        while (k >= 0) {
          const n = name(k);
          if (n.startsWith("Bone_024")) mouth = true;
          hold = max(hold, n.startsWith("head_022") || n.startsWith("IK_Auge") ? 1 : n.startsWith("ACT_neck_1") ? 0.72 : n.startsWith("ACT_neck_2") ? 0.4 : n.startsWith("ACT_neck_3") ? 0.12 : 0);
          k = rig[k][1];
        }
        jaw[i] = mouth ? 1 : 0;
        turn[i] = hold;
      });
      for (const g of shapes) {
        const { joint, weight } = g.attributes, out = [new Float32Array(joint.count), new Float32Array(joint.count)];
        for (let i = 0; i < joint.count; i++) for (let k = 0; k < 4; k++) { const j = joint.getComponent(i, k), w = weight.getComponent(i, k); out[0][i] += jaw[j] * w; out[1][i] += turn[j] * w; }
        g.setAttribute("jaw", new T.BufferAttribute(out[0], 1));
        g.setAttribute("turn", new T.BufferAttribute(out[1], 1));
      }
      self.head = rig.findIndex((r) => r[0].startsWith("head_022") && r[5] === 2);
    },
  });
  const solid = remains(root), heat = ash(root);
  // Body, tail and forelegs stop you walking through it.
  solid.forEach(register);
  // These move with it. They stay listed at the middle of the lair, which is near enough to find them.
  const flesh = [[5.3, 1.1], [3.7, 1.35], [2.2, 1.3], [0.4, 0.8], [-1.3, 0.55], [-2.8, 0.45], [-4.2, 0.4], [-5.6, 0.35]].map(([f, r]) => ({ f, x: lair.x, z: lair.z, r, y: at.y, h: 3, type: "charm" }));
  flesh.forEach(register);
  const spot = (q, x, z, yaw) => { const s = max(0, 1.8 - q.f), f = q.f - FEET, b = bow.value * s * s * 0.5; return [x + sin(yaw) * f + cos(yaw) * b, z + cos(yaw) * f - sin(yaw) * b]; };
  const settle = () => { for (const q of flesh) { [q.x, q.z] = spot(q, gait.x, gait.z, gait.yaw); q.y = at.y; } };
  settle();
  const flame = wisp(), fire = puffs(root, 300, true, flame, "a"), smoke = puffs(root, 90, false, flame, "a"), column = puffs(root, 34, false, flame, "a"), sparks = puffs(root, 70, true);
  const frame = new T.Matrix4(), bone = new T.Matrix4(), from = V(), to = V(), push = V(), spray = V();
  const state = { mood: "watch", until: 0, wait: 5, stay: 0, heat: 0, wander: 0, growl: 0, look: 0, dip: 0 };
  // Where a point of the head is now, in the world.
  function find(out, x, y, z, mouth = 0) {
    const e = regard.value, spin = (j, q, r) => { const c = cos(j), s = sin(j); return [q * c - r * s, q * s + r * c]; };
    let [a, b] = spin(mouth * e.z, y - JAW[0], z - JAW[1]);
    [a, b] = spin(e.y, a + JAW[0] - NECK[0], b + JAW[1] - NECK[1]);
    out.set(x * cos(e.x) + b * sin(e.x), a + NECK[0], b * cos(e.x) - x * sin(e.x) + NECK[1]);
    const { data, width } = body.data.bones.image, c = body.clips[act.clip], f = floor((((act.time / c.length) % 1) + 1) % 1 * c.count), k = ((c.start + f) * width + self.head * 3) * 4;
    bone.set(...data.subarray(k, k + 12), 0, 0, 0, 1);
    return out.applyMatrix4(bone).applyMatrix4(frame);
  }
  // Walking, turning and folding its wings. `foe` is the visitor, if it has noticed one.
  function roam(dt, p, foe) {
    const busy = state.mood !== "watch", bearing = foe ? angle(atan2(p.x - gait.x, p.z - gait.z) - gait.yaw) : 0;
    if (foe) {
      gait.goal = null;
      gait.legs = 0;
      gait.rest = 6;
      gait.spread = true;
      if (Math.abs(bearing) > 0.85) gait.turning = true;
    } else if (!gait.goal && (gait.rest -= dt) < 0) {
      if (gait.legs <= 0) gait.legs = 1 + floor(random() * 3);
      for (let i = 0; i < 12 && !gait.goal; i++) {
        const a = random() * 6.28, r = Math.sqrt(random()) * 5, x = lair.x + sin(a) * r, z = lair.z + cos(a) * r;
        if (hypot(x - gait.x, z - gait.z) > 3.6) gait.goal = [x, z];
      }
      gait.stall = 0;
    }
    if (!foe || busy || Math.abs(bearing) < 0.18) gait.turning = false;
    const move = !busy && (gait.goal || gait.turning), shut = move || (!busy && !gait.spread);
    const before = gait.fold;
    if (gait.speed < 0.08 && Math.abs(gait.spin) < 0.04 || gait.fold < 1) gait.fold = clamp(gait.fold + (shut ? dt : -dt) / (foe ? 1.25 : 1.9));
    if (before !== gait.fold && (before === 0 || before === 1)) self.calls.push({ kind: "wings", ...at });
    let pace = 0, spin = 0;
    if (move && gait.fold === 1) {
      const off = gait.goal ? angle(atan2(gait.goal[0] - gait.x, gait.goal[1] - gait.z) - gait.yaw) : bearing;
      spin = clamp(off * 1.1, -0.42, 0.42);
      if (gait.goal) {
        const d = hypot(gait.goal[0] - gait.x, gait.goal[1] - gait.z);
        pace = 1.25 * max(0.12, cos(off)) * clamp(d / 1.2, 0.3);
        if (d < 0.7 || (gait.stall += dt) > 22) { gait.goal = null; gait.rest = --gait.legs > 0 ? 0 : between(9, 20); gait.spread = random() < 0.65; }
      }
    }
    gait.speed += clamp(pace - gait.speed, -dt * 1.6, dt * 0.9);
    gait.spin += clamp(spin - gait.spin, -dt * 0.9, dt * 0.6);
    const going = gait.speed > 0.03 || Math.abs(gait.spin) > 0.015;
    if (going) {
      const yaw = gait.yaw + gait.spin * dt, x = gait.x + sin(yaw) * gait.speed * dt, z = gait.z + cos(yaw) * gait.speed * dt;
      // Never tread on, or sweep aside, someone standing there.
      const crush = p.y < at.y + 5 && flesh.some((q) => { const [u, v] = spot(q, x, z, yaw), d = hypot(u - p.x, v - p.z); return d < q.r + 0.75 && d < hypot(q.x - p.x, q.z - p.z); });
      if (crush) { gait.speed = gait.spin = 0; gait.goal = null; gait.turning = false; }
      else { gait.yaw = angle(yaw); gait.x = x; gait.z = z; }
    }
    const curve = going ? clamp(gait.spin / max(0.9, gait.speed), -0.13, 0.13) : 0;
    bow.value += (curve - bow.value) * (1 - exp(-dt * 0.9));
    stand(1 - exp(-dt * 5));
    settle();
    const tread = max(gait.speed, Math.abs(gait.spin) * 2.3) / body.clips.Walk.speed;
    if (going && tread > 0.08) {
      play(act, "Walk", dt, tread, 0.45);
      const beat = floor((act.time / body.clips.Walk.length) * 4);
      if (beat !== gait.beat) self.calls.push({ kind: "tread", x: gait.x, y: at.y, z: gait.z });
      gait.beat = beat;
    } else if (gait.fold > 0) {
      const c = body.clips.Fold;
      play(act, "Fold", dt, 0, 0.45);
      act.time = gait.fold * c.length * (c.count - 1) / c.count;
    } else play(act, "Idle", dt, 1, 0.6);
  }
  const self = {
    gait, flesh,
    root, body, state, regard: regard.value, calls: [], mouth: V(), at, head: 0,
    update(dt, p, speed) {
      const d = hypot(p.x - lair.x, p.z - lair.z);
      root.visible = d < 175 && p.y > -1;
      body.root.visible = root.visible;
      if (d < 260) body.wake();
      state.light = 0;
      if (!root.visible) return;
      const t = clock.value, e = regard.value;
      dt = min(dt, 0.1);
      if (body.data) roam(dt, p, d < 30 && p.y < at.y + 22);
      frame.compose(at, new T.Quaternion().setFromEuler(new T.Euler(pitch, gait.yaw, roll, "YXZ")), V(1, 1, 1));
      const f = (p.x - at.x) * forward.x + (p.z - at.z) * forward.z - 5.4, s = (p.x - at.x) * side.x + (p.z - at.z) * side.z;
      const near = hypot(f, s), bearing = atan2(s, f), seen = d < 38 && Math.abs(bearing) < 2.3, above = p.y - at.y - 3.8;
      // At peace it looks about. Once it has seen you its eyes never leave you.
      if (t > state.wander) { state.wander = t + between(4, 9); state.look = between(-0.55, 0.55); state.dip = between(-0.1, 0.25); }
      let yaw = seen ? clamp(bearing, -1.15, 1.15) : state.look, tilt = seen ? clamp(-atan2(above, max(2, near)), -0.6, 0.5) : state.dip, gape = 0;
      if (seen && d < 24) state.stay += dt * (speed > 4 ? 2.2 : 1); else state.stay = max(0, state.stay - dt * 0.5);
      if (state.mood === "watch") {
        if (state.stay > 1.2 && t > state.growl) {
          state.growl = t + between(7, 12);
          self.calls.push({ kind: "growl", ...self.mouth });
        }
        gape = seen && state.growl - t > 6 ? 0.16 + 0.03 * sin(t * 40) : 0;
        if (state.stay > 5.5 && t > state.wait && body.data && gait.fold === 0 && Math.abs(bearing) < 1.2) {
          Object.assign(state, { mood: "draw", until: t + 1.25, stay: 0 });
          self.calls.push({ kind: "inhale", ...self.mouth });
        }
      } else if (state.mood === "draw") {
        tilt -= 0.35;
        gape = 0.12;
        state.heat += dt * 0.8;
        if (t > state.until) { Object.assign(state, { mood: "burn", until: t + 2.6 }); self.calls.push({ kind: "roar", ...self.mouth }); }
      } else {
        // Over your head, not at you. This is a warning.
        tilt = min(tilt, 0) - 0.42 + 0.05 * sin(t * 5);
        yaw += 0.12 * sin(t * 2.3);
        gape = 0.55;
        state.heat = 1.25;
        if (t > state.until) Object.assign(state, { mood: "watch", wait: t + between(11, 18), growl: t + 8 });
      }
      const ease = 1 - exp(-dt * (seen ? 3.2 : 1.1));
      e.x += clamp((yaw - e.x) * ease, -dt * 1.6, dt * 1.6);
      e.y += (tilt - e.y) * ease;
      e.z += (gape - e.z) * (1 - exp(-dt * 7));
      state.heat = max(0, state.heat - dt * 0.55);
      blaze.value = min(1.2, state.heat);
      heat.value = 0.25 + 0.75 * (1 - day.value) + 0.5 * state.heat;
      body.clear();
      body.put(at, pitch, gait.yaw, roll, 1, act);
      body.done();
      if (body.data) {
        find(self.mouth, 0, 3.62, 6.5, 0.5);
        find(to, 0, 3.62, 7.5, 0.5).sub(self.mouth).normalize();
        if (state.mood === "burn" && dt > 0) {
          for (let i = 0; i < 6; i++) {
            push.copy(to).multiplyScalar(between(10, 14.5)).add(spray.set(between(-1, 1), between(-0.7, 1.1), between(-1, 1)));
            fire.emit(from.copy(self.mouth).addScaledVector(to, between(0, 0.35)), push, between(0.5, 1.05), 0.35, between(2.4, 4.4));
          }
          if (random() < 0.5) smoke.emit(from.copy(self.mouth).addScaledVector(to, between(6, 9)), push.copy(to).multiplyScalar(3).add(spray.set(0, 1.6, 0)), 3.2, 1.6, 5.5);
          state.light = 1;
        } else if (random() < dt * (seen ? 7 : 3)) {
          // Smoke curls from the nostrils.
          const s = random() < 0.5 ? -1 : 1;
          find(from, 0.07 * s, 3.8, 6.66);
          push.copy(to).multiplyScalar(0.5).add(spray.set(between(-0.1, 0.1), between(0.25, 0.5), between(-0.1, 0.1)));
          smoke.emit(from, push, between(1.6, 2.8), 0.08, between(0.5, 0.95));
        }
      }
      if (random() < dt * 9) {
        const a = random() * 6.28, r = Math.sqrt(random()) * 11, x = lair.x + sin(a) * r, z = lair.z + cos(a) * r;
        sparks.emit(from.set(x, height(x, z) + 0.1, z), push.set(between(-0.25, 0.25), between(0.4, 1.1), between(-0.25, 0.25)), between(2, 4.5), 0.055, 0.02);
      }
      const dim = 0.25 + 0.75 * day.value;
      fire.update(dt, (f, c, i, q) => { q.v.y += dt * 2.4; c[i] = 1.15 - 0.5 * f; c[i + 1] = 0.62 * (1 - f) ** 1.6 + 0.06; c[i + 2] = 0.26 * (1 - f) ** 5; c[i + 3] = 0.42 * (1 - f) ** 1.1 * min(1, f * 12 + 0.3); });
      smoke.update(dt, (f, c, i) => { c[i] = c[i + 1] = 0.11 * dim; c[i + 2] = 0.12 * dim; c[i + 3] = 0.34 * min(1, f * 6) * (1 - f); });
      // A thin column over the treetops gives the lair away to anyone on a broom.
      if (p.fly && random() < dt * 1.9) column.emit(from.set(lair.x + between(-1, 1), at.y + 13, lair.z + between(-1, 1)), push.set(1.1, 3.1, 0.7), 17, 4, 19);
      column.update(dt, (f, c, i, q) => { q.v.x += dt * 0.09; c[i] = c[i + 1] = 0.13 * dim; c[i + 2] = 0.14 * dim; c[i + 3] = 0.8 * min(1, f * 5) * (1 - f) ** 1.3; });
      sparks.update(dt, (f, c, i, q) => { q.v.x += dt * sin(t * 3 + i) * 0.5; c[i] = 1.6; c[i + 1] = 0.55; c[i + 2] = 0.12; c[i + 3] = (1 - f) * min(1, f * 8); });
    },
  };
  return self;
}
