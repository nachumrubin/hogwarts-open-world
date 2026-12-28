// Clouds that hang low enough to fly into. Each is a heap of soft tufts, lit on the side of the
// sun and grey beneath. Tufts part round a flyer, and inside there is nothing to see but white.
import * as T from "three";
import { camera, clock, day, scene, detail } from "../kit";
import { skyPower, sunDir } from "../air";
import { range, seeded } from "../land";
import { sky as heaven } from "../season";

const { PI, sin, cos, sqrt, hypot, max, min, exp } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const MANY = 22, WIDE = 1500, WIND = 2.2;

function tuft() {
  const n = 128, c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = n;
  const px = g.createImageData(n, n), wave = [];
  seeded(77, () => { for (let i = 0; i < 26; i++) { const f = 1.2 * 1.17 ** i, a = range(0, 6.3); wave.push([f * cos(a), f * sin(a), range(0, 6.3), 0.5 / f ** 0.75]); } });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, y = (j / (n - 1)) * 2 - 1, r = hypot(x, y); let v = 0;
    for (const [a, b, s, w] of wave) v += w * sin(x * a + y * b + s + 0.8 * sin(y * a * 0.7 - x * b * 0.6));
    const k = smooth(0.98, 0.42, r + 0.3 * v * (0.25 + r)) * smooth(1, 0.88, r), o = (j * n + i) * 4;
    px.data[o] = px.data[o + 1] = px.data[o + 2] = 190 + 50 * max(-1, min(1, v)); px.data[o + 3] = 255 * k;
  }
  g.putImageData(px, 0, 0);
  const t = new T.CanvasTexture(c); t.generateMipmaps = true; return t;
}

export function clouds() {
  const all = [], tufts = [];
  seeded(424, () => {
    for (let i = 0; i < MANY; i++) {
      const w = range(38, 86), c = { x: range(-WIDE, WIDE), z: range(-1250, 1250), y: range(150, 285), w, h: w * range(0.3, 0.46), k: i / MANY, tufts: [] };
      // A few always drift over the castle and the lake, where the flying is.
      if (i < 5) { c.x = [-120, 210, -420, 40, -640][i]; c.z = [150, -240, -20, -560, 260][i]; c.y = [168, 190, 205, 178, 196][i]; }
      const n = 24 + Math.floor(w / 5);
      for (let j = 0; j < n; j++) {
        const a = j * 2.4, r = sqrt((j + 0.3) / n), mid = 1 - r, t = { c, x: cos(a) * r * w, z: sin(a) * r * w * 0.72, y: range(0, 1) ** 1.3 * mid * c.h * 2.1 + mid * 4, r: range(11, 24) * (0.5 + 0.7 * mid) * (w / 62), turn: range(0, 6.3), d: 0 };
        c.tufts.push(t); tufts.push(t);
      }
      all.push(c);
    }
  });
  const quad = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); g.index = quad.index; g.attributes = { ...quad.attributes };
  const at = new T.InstancedBufferAttribute(new Float32Array(tufts.length * 4), 4).setUsage(T.DynamicDrawUsage), own = new T.InstancedBufferAttribute(new Float32Array(tufts.length * 4), 4).setUsage(T.DynamicDrawUsage);
  g.setAttribute("at", at); g.setAttribute("own", own);
  const me = { value: new T.Vector3() }, thick = { value: 1 }, grey = { value: 0 };
  const mesh = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { map: { value: tuft() }, me, thick, grey, day, skyPower, sunDir, haze: { value: scene.fog.color }, clock },
    vertexShader: `attribute vec4 at,own;uniform vec3 me;uniform float clock;varying vec2 vUv;varying vec4 vOwn;varying float vFar,vSize;varying vec3 vRight,vUp;
void main(){
 vUv=uv;vOwn=own;vec3 c=at.xyz,away=c-me;float d=length(away);
 // It opens before the broom.
 c+=away/max(d,.1)*max(0.,16.-d)*.7;
 vec4 v=viewMatrix*vec4(c,1.);float a=own.w+clock*.012*(own.x>0.?1.:-1.),s=sin(a),k=cos(a);
 vec2 q=mat2(k,s,-s,k)*position.xy;v.xy+=q*at.w*vec2(1.18,.92);
 vRight=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vUp=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vFar=length(v.xyz);vSize=at.w;vUv=position.xy*.5+.5;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform sampler2D map;uniform float day,skyPower,thick,grey;uniform vec3 sunDir,haze;varying vec2 vUv;varying vec4 vOwn;varying float vFar,vSize;varying vec3 vRight,vUp;
void main(){
 vec4 t=texture2D(map,vUv);float a=t.a*thick*smoothstep(2.5,vSize*.75+4.,vFar)*smoothstep(1500.,900.,vFar);
 if(a<.004)discard;
 vec3 n=normalize(vOwn.xyz*1.1+vec3(0.,.12,0.)+(vRight*(vUv.x-.5)+vUp*(vUv.y-.5))*.9);
 float l=clamp(.5+.62*dot(n,sunDir),0.,1.);l=l*l*(3.-2.*l);
 vec3 shade=mix(vec3(.47,.55,.67),vec3(.44,.38,.5),skyPower),lit=mix(vec3(1.02,1.01,.99),vec3(1.12,.7,.47),skyPower);
 vec3 c=mix(shade,lit,l*(1.-.75*grey))*(.72+.42*t.r)*mix(1.,.62,grey);
 c=mix(vec3(.026,.034,.056)*(.6+.9*max(0.,n.y)),c,day);
 c=mix(c,haze,1.-exp(-pow(vFar*.00095,2.)));
 gl_FragColor=vec4(c,min(1.,a));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "Low clouds"; scene.add(mesh);
  let turn = 0, wet = 0; const white = new T.Color();
  const self = {
    all, mesh, inside: 0,
    update(dt, p) {
      const e = camera.position, t = clock.value;
      mesh.visible = e.z < 1500 && e.y > 0;
      if (!mesh.visible) { self.inside = 0; return; }
      me.value.set(p.x, p.fly ? p.y : -999, p.z);
      const front = heaven.front; thick.value = 0.72 + 0.28 * front; grey.value += (max(front * 0.75, heaven.fall) - grey.value) * min(1, dt);
      let deep = 0;
      for (const c of all) {
        c.x += dt * WIND * (0.7 + 0.6 * c.k); if (c.x > WIDE) c.x -= WIDE * 2;
        // On a fine day fewer of them are out.
        const near = hypot(c.x - e.x, c.z - e.z) < c.w + 60;
        for (const q of c.tufts) {
          q.wx = c.x + q.x; q.wz = c.z + q.z; q.wy = c.y + q.y + sin(t * 0.13 + q.turn) * 1.2;
          q.d = (q.wx - e.x) ** 2 + (q.wy - e.y) ** 2 + (q.wz - e.z) ** 2;
          if (near) deep += smooth(q.r * 0.9, q.r * 0.25, sqrt(q.d));
        }
      }
      deep = min(1, deep * 1.25); self.inside += (deep - self.inside) * (1 - exp(-dt * 4));
      // Far ones first. The order hardly changes from one frame to the next.
      if (turn++ % 5 === 0) tufts.sort((a, b) => b.d - a.d);
      const few = detail.value === "Performance" ? 0.6 : 1; let n = 0;
      for (const q of tufts) { if (q.c.k > few) continue; at.setXYZW(n, q.wx, q.wy, q.wz, q.r); own.setXYZW(n, q.x / q.c.w, (q.y / q.c.h) - 0.55, q.z / q.c.w, q.turn); n++; }
      g.instanceCount = n; at.needsUpdate = own.needsUpdate = true;
      if (self.inside > 0.002) {
        const k = self.inside, dusk = skyPower.value, lit = 0.03 + day.value * (0.72 - 0.3 * grey.value);
        white.setRGB(lit * (1 + 0.1 * dusk), lit * (1.02 - 0.18 * dusk), lit * (1.07 - 0.3 * dusk));
        scene.fog.density += k * 0.05; scene.fog.color.lerp(white, k);
      }
    },
  };
  return self;
}
