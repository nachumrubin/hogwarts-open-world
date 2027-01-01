// What becomes of lying snow: footprints that slowly fill in again, and powder kicked up by
// running feet and a landing broom.
//
// The shape of the boot, the raised ragged rim and the burying follow the snow in wobble-fx
// by dxu (MIT, see CREDITS.md). There a map of the ground is pressed and redrawn. Here every
// print is a small decal that fades by itself in its shader, so a trail costs one draw call
// and nothing at all between steps.
import * as T from "three";
import { clock, day, scene } from "../kit";
import { height } from "../land";
import { light } from "../light";
import { folk } from "../bewitched";
import { sky, yearly } from "../season";
import { waterLevelAt } from "./layout";
import { biome } from "./TerrainManager";
import { inVillage, pavedDistance, winter } from "./VillageLand";
import { wood } from "./WoodLand";

const { sin, cos, atan2, hypot, min, max, abs, random, PI } = Math;
const PRINTS = light ? 260 : 480, PUFFS = light ? 36 : 64, NEAR = 24;
const between = (a, b) => a + (b - a) * random();

// How deep the snow lies for a boot, 0 to 1. It is thin on trodden paths and swept streets.
function depth(x, z) {
  let s = yearly.value.x; if (s < 0.25) return 0;
  const y = height(x, z); if (waterLevelAt(x, z) > y - 0.1 || y < 0.7) return 0;
  // The same sheet tells the terrain shader where paths and yards are.
  const m = biome.image, n = m.width, u = Math.floor((x / 2500 + 0.5) * n), v = Math.floor((z / 2500 + 0.5) * n);
  if (u < 0 || v < 0 || u >= n || v >= n) return 0;
  if (5 * (1 - m.data[(v * n + u) * 4] / 255) < 3) s *= 0.5;
  if (inVillage(x, z)) { if (pavedDistance(x, z) < 0.35) s *= 0.55; s *= 0.85 * winter(x, z); }
  const ax = (height(x + 0.5, z) - height(x - 0.5, z)), az = (height(x, z + 0.5) - height(x, z - 0.5));
  if (hypot(ax, az) > 0.75) return 0;
  return s * (1 - 0.4 * min(1, wood(x, z)));
}

export function snowWork(p, dust) {
  const buried = { value: 0 }, bright = { value: 1 }, from = { value: new T.Vector2(1, 0) };
  // ---- prints
  const flat = new T.PlaneGeometry(0.5, 0.66), own = new T.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4).setUsage(T.DynamicDrawUsage);
  flat.rotateX(-PI / 2); flat.setAttribute("own", own);
  const prints = new T.InstancedMesh(flat, new T.ShaderMaterial({
    // Twice what lies beneath times this: one half leaves the snow as it was, sunlit or not.
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.SrcColorFactor,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    uniforms: { buried, bright, from },
    vertexShader: `attribute vec4 own;uniform float buried;uniform vec2 from;varying vec2 q_;varying vec4 own_;varying vec2 sun_;varying float far_;
void main(){q_=vec2(position.x*own.z,-position.z);own_=own;own_.x=own.y*(1.-smoothstep(.1,1.,buried-own.x));
 mat3 m=mat3(instanceMatrix);sun_=vec2(dot(vec3(from.x,0.,from.y),m[0])*own.z,-dot(vec3(from.x,0.,from.y),m[2]));
 vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);far_=-v.z;gl_Position=own_.x>.01?projectionMatrix*v:vec4(2.,2.,2.,1.);}`,
    fragmentShader: `uniform float bright;varying vec2 q_;varying vec4 own_;varying vec2 sun_;varying float far_;
float wave(vec2 p){return sin(p.x+1.7*sin(p.y*.73))*.5+sin(p.y*1.17+1.5*sin(p.x*.61))*.5;}
// Below zero is inside the sole: a toe, a heel, and the arch between them.
float sole(vec2 q){
 float toe=length(vec2(q.x-.006*(1.-q.y*6.),max(0.,abs(q.y-.062)-.045)))-.048;
 float heel=length(vec2(q.x,max(0.,abs(q.y+.098)-.018)))-.036;
 return min(min(toe,heel),max(abs(q.x)-.021,abs(q.y+.03)-.06));}
float lie(vec2 q){
 float soft=mix(.028,.011,own_.x),e=sole(q*.92)+.006*wave(q*47.+own_.w*40.)+.0035*wave(q*120.+own_.w*17.);
 float ahead=smoothstep(0.,.16,q.y),out_=max(0.,e)/(.024+.018*ahead);
 float rim=out_*exp(1.-out_)*(.55+.45*wave(q*31.+own_.w*23.))*(.3+.3*ahead);
 return rim*smoothstep(.13,.04,e)-smoothstep(soft,-soft,e);}
void main(){
 float h=lie(q_),d=.011;vec2 g=vec2(lie(q_+vec2(d,0.)),lie(q_+vec2(0.,d)))-h;
 // The wall toward the sun is in shade, the one across from it catches the light.
 float side=clamp(-dot(g,sun_)*1.15,-.5,.13)*bright,deep=max(0.,-h);
 vec3 c=mix(vec3(1.),vec3(.56,.67,.83),deep)*(1.+side)+max(0.,h)*.1*bright;
 float k=own_.x*(1.-smoothstep(13.,${NEAR}.,far_))*smoothstep(.25,.2,abs(q_.x))*smoothstep(.33,.28,abs(q_.y));
 gl_FragColor=vec4(mix(vec3(.5),c*.5,k),1.);}`,
  }), PRINTS);
  prints.name = "Footprints"; prints.frustumCulled = false; prints.count = 0; prints.visible = false; prints.renderOrder = 1;
  prints.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(prints);
  let next = 0, last = -9;
  const o = new T.Matrix4(), ax = new T.Vector3(), up = new T.Vector3(), az = new T.Vector3();
  // `s` is -1 for the left foot and 1 for the right.
  function print(x, z, yaw, s, k) {
    const y = height(x, z), i = next; next = (next + 1) % PRINTS;
    up.set(height(x - 0.3, z) - height(x + 0.3, z), 0.6, height(x, z - 0.3) - height(x, z + 0.3)).normalize();
    az.set(-sin(yaw), 0, cos(yaw)); ax.crossVectors(up, az).normalize(); az.crossVectors(ax, up);
    o.makeBasis(ax, up, az).setPosition(x + up.x * 0.02, y + 0.02, z + up.z * 0.02); prints.setMatrixAt(i, o);
    own.setXYZW(i, buried.value, k, s, random());
    prints.instanceMatrix.addUpdateRange(i * 16, 16); own.addUpdateRange(i * 4, 4);
    prints.instanceMatrix.needsUpdate = own.needsUpdate = true;
    prints.count = max(prints.count, i + 1); last = buried.value;
  }
  // ---- powder. Each puff is thrown once and flies by itself.
  const quad = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); g.index = quad.index; g.attributes = { ...quad.attributes };
  const born = new T.InstancedBufferAttribute(new Float32Array(PUFFS * 4).fill(-99), 4).setUsage(T.DynamicDrawUsage), push = new T.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(T.DynamicDrawUsage);
  g.setAttribute("born", born); g.setAttribute("push", push); g.instanceCount = PUFFS;
  const powder = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock, day },
    vertexShader: `attribute vec4 born,push;uniform float clock;varying vec3 own_;varying vec2 at_;
void main(){float t=clock-born.w,k=t/(.75+push.w*.9);at_=position.xy;own_=vec3(k,fract(born.w*7.31),0.);
 vec3 q=born.xyz+push.xyz*(1.-exp(-3.2*t))/3.2+vec3(.12*t,-.22*t*t,.05*t);float s=push.w*(.35+1.1*sqrt(clamp(k,0.,1.)));
 vec4 v=viewMatrix*vec4(q,1.);v.xy+=position.xy*s;v.z+=s*.5;own_.z=smoothstep(.5,1.4,-v.z);gl_Position=k<1.&&t>=0.?projectionMatrix*v:vec4(2.,2.,2.,1.);}`,
    fragmentShader: `uniform float day;varying vec3 own_;varying vec2 at_;
void main(){float a=atan(at_.y,at_.x),r=length(at_)*(1.+.13*sin(a*3.+own_.y*30.)+.09*sin(a*7.+own_.y*50.));
 // Grains show in it as it thins.
 vec2 c=floor(at_*37.+own_.y*40.);float grain=fract(sin(dot(c,vec2(41.3,289.1)))*4375.85);
 float f=smoothstep(1.,.05,r);f*=mix(1.,smoothstep(.45,.95,grain)*1.5,.15+.5*own_.x);
 // Its underside is in its own blue shade, or it would not show against the snow.
 vec3 c_=mix(vec3(.72,.8,.94),vec3(1.),smoothstep(-.55,.5,at_.y+.35*(grain-.5)));
 gl_FragColor=vec4(c_*mix(.2,1.,day),f*.8*(1.-own_.x)*(1.-own_.x*.6)*own_.z);}`,
  }), 1);
  powder.name = "Powder snow"; powder.frustumCulled = false; powder.visible = false; powder.renderOrder = 4; scene.add(powder);
  let turn = 0, settled = -9;
  function puff(x, y, z, vx, vy, vz, size) {
    born.setXYZW(turn, x, y, z, clock.value); push.setXYZW(turn, vx, vy, vz, size);
    born.addUpdateRange(turn * 4, 4); push.addUpdateRange(turn * 4, 4); born.needsUpdate = push.needsUpdate = true;
    turn = (turn + 1) % PUFFS; settled = clock.value + 0.8 + size;
  }

  // ---- who is walking
  const was = new WeakMap(), me = { x: p.x, z: p.z, up: [1, 1], low: [9, 9], was: [9, 9], falls: [false, false], yaw: 0, run: 0 }, at = new T.Vector3();
  let feet = null, flew = false, skim = 0, turnOf = 0, shown = 0;
  function tread(x, z, yaw, s, pace) {
    const k = depth(x, z); if (!k) return;
    print(x, z, yaw, s, k);
    if (pace > 2.6 && k > 0.6) { const y = height(x, z) + 0.07, v = pace * 0.16; for (let i = 0; i < 2; i++) puff(x, y, z, -sin(yaw) * v + between(-0.5, 0.5), between(0.25, 0.8), cos(yaw) * v + between(-0.5, 0.5), between(0.13, 0.24)); }
  }
  function land() {
    if (!depth(p.x, p.z)) return;
    const y = height(p.x, p.z);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2 + random(), v = between(1.2, 3); puff(p.x + sin(a) * 0.4, y + 0.12, p.z + cos(a) * 0.4, sin(a) * v, between(0.3, 1.1), cos(a) * v, between(0.3, 0.62)); }
    for (let i = 0; i < 22; i++) { const a = random() * 6.28, v = between(0.8, 2.6); dust.add(p.x + sin(a) * 0.3, y + 0.1, p.z + cos(a) * 0.3, sin(a) * v, between(0.8, 2.2), cos(a) * v, { s: between(0.15, 0.4), long: between(0.7, 1.5), heavy: 1 }); }
  }
  const self = {
    prints, powder, depth, print, puff, land,
    update(dt, speed, sunward, clear) {
      powder.visible = clock.value < settled;
      if (yearly.value.x < 0.25) { prints.visible = false; flew = p.fly; return; }
      buried.value += dt * (1 / 170 + (sky.snowing ? sky.fall / 50 : 0));
      prints.visible = buried.value - last < 1;
      bright.value = clear; from.value.set(sunward.x, sunward.z).normalize();
      const open = p.z < 1300 && !p.aboard && abs(p.y - 1.72 - height(p.x, p.z)) < 0.35;
      if (flew && !p.fly && abs(p.y - 1.72 - height(p.x, p.z)) < 1.2) land();
      flew = p.fly;
      const dx = p.x - me.x, dz = p.z - me.z, d = hypot(dx, dz); me.x = p.x; me.z = p.z;
      if (d > 0.002 && d < 3) { me.yaw = atan2(dx, -dz); me.run += d; }
      if (open && !p.fly && !p.beak) {
        feet ??= (() => { const r = scene.getObjectByName("Player"), a = r && ["FootL", "FootR"].map((n) => r.getObjectByName(n)); return a?.[0] && a[1] ? a : null; })();
        // His own soles, as the last picture had them. A foot has landed when it stops coming down.
        if (feet && d > 0.002) feet.forEach((f, i) => {
          at.setFromMatrixPosition(f.matrixWorld); const h = at.y - height(at.x, at.z);
          if (hypot(at.x - p.x, at.z - p.z) > 1.6) return;
          const sinks = h < me.was[i] - 0.003; me.low[i] = min(me.low[i], h);
          if (h > me.low[i] + 0.06) me.up[i] = 1;
          if (me.up[i] && me.falls[i] && !sinks && h < 0.22) { me.up[i] = 0; tread(at.x + sin(me.yaw) * 0.06, at.z - cos(me.yaw) * 0.06, me.yaw + (i ? 0.1 : -0.1), i ? 1 : -1, speed); }
          me.falls[i] = sinks; me.was[i] = h;
        });
      } else if (p.fly && speed > 7) {
        // A low broom drags a veil of powder behind it.
        const over = p.y - height(p.x, p.z); skim += d * (over < 3.4 ? 1 : 0);
        if (skim > 1.3) { skim = 0; if (depth(p.x, p.z)) puff(p.x + between(-0.4, 0.4), height(p.x, p.z) + 0.15, p.z + between(-0.4, 0.4), sin(me.yaw) * speed * 0.2 + between(-1, 1), between(0.5, 1.5), -cos(me.yaw) * speed * 0.2 + between(-1, 1), between(0.35, 0.75)); }
      }
      // Others leave a trail too. A few of them are looked at in each picture.
      if (p.z > 1300 || p.y > height(p.x, p.z) + 14) return;
      const some = min(folk.length, 24);
      for (let n = 0; n < some; n++) {
        const one = folk[(shown = (shown + 1) % folk.length)];
        if (one.sits || clock.value - one.seen > 0.6) continue;
        at.setFromMatrixPosition(one.actor.matrixWorld);
        if (hypot(at.x - p.x, at.z - p.z) > NEAR) continue;
        const m = was.get(one); if (!m) { was.set(one, { x: at.x, z: at.z, s: 1 }); continue; }
        const ex = at.x - m.x, ez = at.z - m.z, e = hypot(ex, ez); if (e < 0.66) continue;
        m.x = at.x; m.z = at.z; m.s = -m.s; if (e > 2 || abs(at.y - height(at.x, at.z)) > 0.2) continue;
        const yaw = atan2(ex, -ez), k = depth(at.x, at.z); if (k) print(at.x + cos(yaw) * 0.1 * m.s, at.z + sin(yaw) * 0.1 * m.s, yaw + 0.12 * m.s, m.s, k);
      }
    },
  };
  return self;
}
