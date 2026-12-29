// The player's wand: a light for dark places, and a handful of spells.
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { scene, camera, clock, hit, glowTexture, day } from "../kit";
import { loadCreature } from "../creatures";
import { roomAt } from "../castle/Frame";
import { nearTree } from "../world/WorldPopulator";
import { waterLevelAt } from "../world/layout";
import { floorAt } from "./PlayerController";
import { alarms } from "../alarms";
import { glim, glimHue, struck } from "./glim";
import { aimedAt } from "../bewitched";

const { sin, cos, PI, min, max, random, hypot, exp } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const SPELLS = [
  { name: "Stupefy", say: "Stupefy!", hue: 0xff3524, icon: "✷" },
  { name: "Expelliarmus", say: "Expelliarmus!", hue: 0xff2f5e, icon: "⚔" },
  { name: "Incendio", say: "Incendio!", hue: 0xff8a2c, icon: "♨" },
  { name: "Aguamenti", say: "Aguamenti!", hue: 0x8fd0ff, icon: "≈" },
  { name: "Wingardium Leviosa", short: "Leviosa", say: "Wingardium Leviosa!", hue: 0xffe08a, icon: "❧" },
  { name: "Expecto Patronum", short: "Patronus", say: "Expecto Patronum!", hue: 0xbfe0ff, icon: "☾" },
  { name: "Transfiguration", short: "Transfigure", say: "Verto!", hue: 0xc58bff, icon: "✦" },
];

// ---- sparks: one cloud of points for every spell
const MANY = 900;
function sparks() {
  const g = new T.BufferGeometry(), at = new Float32Array(MANY * 3), hue = new Float32Array(MANY * 4), size = new Float32Array(MANY);
  g.setAttribute("position", new T.BufferAttribute(at, 3).setUsage(T.DynamicDrawUsage));
  g.setAttribute("hue", new T.BufferAttribute(hue, 4).setUsage(T.DynamicDrawUsage));
  g.setAttribute("size", new T.BufferAttribute(size, 1).setUsage(T.DynamicDrawUsage));
  const mesh = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tall: { value: 800 } },
    vertexShader: "attribute vec4 hue;attribute float size;varying vec4 c;uniform float tall;void main(){c=hue;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(180.,size*tall*projectionMatrix[1][1]*.5/max(.2,-v.z));}",
    fragmentShader: "varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.8);gl_FragColor=vec4((c.rgb+vec3(1.,1.,1.)*pow(a,3.)*.55)*a*c.a,1.);\n#include <colorspace_fragment>\n}",
  }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; mesh.name = "Sparks";
  const list = Array.from({ length: MANY }, () => ({ life: 0, long: 1, v: V(), c: new T.Color(), s: 0, fall: 0, drag: 0, floor: -1e9, grow: 0 }));
  let next = 0, alive = 0;
  return {
    mesh,
    add(p, v, { hue: h, life = 0.8, s = 0.12, fall = 0, drag = 1, floor = -1e9, grow = 0 }) {
      const q = list[next]; at[next * 3] = p.x; at[next * 3 + 1] = p.y; at[next * 3 + 2] = p.z;
      next = (next + 1) % MANY;
      q.life = q.long = life; q.v.copy(v); q.c.set(h); q.s = s; q.fall = fall; q.drag = drag; q.floor = floor; q.grow = grow;
      alive = max(alive, life);
    },
    update(dt, tall) {
      alive -= dt;
      if (!(mesh.visible = alive > -0.2)) return;
      mesh.material.uniforms.tall.value = tall;
      list.forEach((q, i) => {
        if (q.life <= 0) { size[i] = 0; hue[i * 4 + 3] = 0; return; }
        q.life -= dt;
        q.v.multiplyScalar(exp(-dt * q.drag)); q.v.y -= q.fall * dt;
        at[i * 3] += q.v.x * dt; at[i * 3 + 1] += q.v.y * dt; at[i * 3 + 2] += q.v.z * dt;
        if (at[i * 3 + 1] < q.floor) { at[i * 3 + 1] = q.floor; q.v.y *= -0.3; q.v.x *= 0.6; q.v.z *= 0.6; }
        const k = max(0, q.life / q.long);
        size[i] = q.s * (1 + q.grow * (1 - k)); hue[i * 4] = q.c.r; hue[i * 4 + 1] = q.c.g; hue[i * 4 + 2] = q.c.b; hue[i * 4 + 3] = min(1, k * 1.8);
      });
      for (const n of ["position", "hue", "size"]) g.attributes[n].needsUpdate = true;
    },
  };
}

const wild = (r) => V(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(r * (0.35 + 0.65 * random()));
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), a = V(), b = V(), up = V(0, 1, 0);

export function wands(p, audio, say) {
  const group = new T.Group(); group.name = "Wand"; scene.add(group);
  const stick = new T.Mesh(new T.CylinderGeometry(0.0045, 0.0095, 0.36, 8).translate(0, 0.12, 0), new T.MeshStandardMaterial({ color: 0x4a2d18, roughness: 0.55 }));
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color: 0xd8e6ff, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.visible = stick.visible = false; stick.castShadow = true;
  const dust = sparks(); group.add(stick, glow, dust.mesh);
  const state = { lit: false, spell: 0, raise: 0, shine: 0, cast: -9, aiming: false, tip: V(), group };
  let pending = null;
  const bolts = [], fires = [];
  // Pebbles and leaves for the levitating charm.
  const bits = new T.InstancedMesh(new T.DodecahedronGeometry(0.09, 0), new T.MeshLambertMaterial({ color: 0x8c857a }), 18); bits.visible = false; bits.frustumCulled = false; bits.castShadow = true; group.add(bits);
  let float = null, friend = null, beacon = null;
  const forward = V();

  function touching(q) {
    if (q.y < floorAt(q.x, q.z, q.y) || q.y < waterLevelAt(q.x, q.z) && q.y > waterLevelAt(q.x, q.z) - 1.5) return true;
    return hit(q.x, q.y, q.z, 0.05) || nearTree(q.x, q.z, (t, d) => t.type !== "deadfall" && d < t.r ** 2 && q.y < t.y + t.h) || !!roomAt(q.x, q.y, q.z) !== !!roomAt(p.x, p.y, p.z);
  }
  // Feet are kept from things well above their tops, so a table seems taller than it is. A spell goes over it.
  const walled = (q) => (hit(q.x, q.y, q.z, 0.05) && hit(q.x, q.y + 1.55, q.z, 0.05)) || q.y < floorAt(q.x, q.z, q.y + 1.2) || !!nearTree(q.x, q.z, (t, d) => t.type !== "deadfall" && d < t.r ** 2 && q.y < t.y + t.h);
  // The first thing in the way of where the player is looking.
  let solid = false, marked = null;
  function target(far) {
    solid = true;
    camera.getWorldDirection(a); b.copy(camera.position);
    const start = b.distanceTo(state.tip);
    marked = aimedAt(camera.position, a, far + start);
    // Somebody in the way of it, unless there is a wall before them.
    if (marked) { let clear = true; for (let d = start + 0.6; d < marked.along - 0.5; d += 0.3) { const q = V().copy(camera.position).addScaledVector(a, d); if (walled(q)) { clear = false; break; } } if (clear) return marked.at; marked = null; }
    for (let d = start + 0.6; d < far; d += 0.3) { const q = V().copy(camera.position).addScaledVector(a, d); if (touching(q) || self.work?.touches(q)) return q; }
    solid = false;
    return V().copy(camera.position).addScaledVector(a, far);
  }
  function burst(at, hue, n = 46, speed = 5) { for (let i = 0; i < n; i++) dust.add(at, wild(speed), { hue, life: 0.35 + random() * 0.6, s: 0.1 + random() * 0.12, fall: 5, drag: 2.2, floor: at.y - 3 }); }
  function release() {
    const s = SPELLS[state.spell], tip = V().copy(state.tip);
    if (s.name === "Expecto Patronum") return patronus(tip);
    if (s.name === "Wingardium Leviosa" && self.work?.fling(camera.getWorldDirection(a))) return;
    const to = target({ Stupefy: 60, Expelliarmus: 60, Transfiguration: 40 }[s.name] ?? 24), d = to.distanceTo(tip);
    if (s.name === "Wingardium Leviosa") {
      const caught = self.work?.hit(s.name, to, dust, camera.position, solid, marked?.one);
      const ground = floorAt(to.x, to.z, to.y + 0.5);
      if (!caught) float = { at: V(to.x, max(ground, to.y - 1.5), to.z), t: 0 };
      for (let i = 0; i < 40; i++) dust.add(tip, V().copy(to).sub(tip).multiplyScalar(0.9 + random() * 0.5).add(wild(1.4)), { hue: s.hue, life: 0.9, s: 0.09, drag: 0.4 });
      Object.assign(struck, { x: to.x, y: to.y, z: to.z, t: clock.value, spell: s.name });
      return;
    }
    if (s.name === "Aguamenti") return void bolts.push({ s, jet: 1.7, to, wet: 0, who: marked?.one });
    const v = V().copy(to).sub(tip).normalize().multiplyScalar(s.name === "Stupefy" || s.name === "Expelliarmus" ? 44 : 26);
    bolts.push({ s, at: tip, v, left: d / v.length(), to, solid, who: marked?.one });
  }
  function patronus(tip) {
    const yaw = p.yaw;
    say(SPELLS[state.spell].say);
    beacon = { t: 0, yaw, x: p.x, z: p.z, y: p.y - 1.72 };
    for (let i = 0; i < 90; i++) dust.add(tip, V(sin(yaw), 0.1, -cos(yaw)).multiplyScalar(2 + random() * 5).add(wild(1.6)), { hue: 0xbfe0ff, life: 0.8 + random(), s: 0.24, drag: 1.4 });
    if (friend) return void friend.gait.reset();
    if (friend === null) {
      friend = undefined;
      loadCreature("unicorn").then(({ gltf }) => {
        const rig = clone(gltf.scene), mixer = new T.AnimationMixer(rig), veil = new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { power: { value: 0 }, clock },
          vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 n,e;varying vec3 r;void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
r=position;vec4 v=modelViewMatrix*vec4(transformed,1.);n=normalize(normalMatrix*objectNormal);e=normalize(-v.xyz);gl_Position=projectionMatrix*v;}`,
          fragmentShader: `varying vec3 n,e,r;uniform float power,clock;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),1.7);
float w=.5+.5*sin(r.y*9.+r.z*7.-clock*4.+sin(r.x*11.+clock));gl_FragColor=vec4(vec3(.55,.78,1.)*(f*1.25+.16+.16*w)*power,1.);}`,
        });
        rig.traverse((o) => { if (o.isMesh) { o.material = veil; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
        const gait = mixer.clipAction(gltf.animations.find((c) => c.name === "Gallop")); gait.play();
        rig.visible = false; group.add(rig);
        friend = { rig, mixer, veil, gait };
      }).catch(() => (friend = null));
    }
  }
  const self = {
    state, dust,
    light(on = !state.lit) {
      if (p.aboard || p.watch) return;
      state.lit = on;
      audio.event(on ? "lumos" : "nox");
      say(on ? "Lumos" : "Nox");
      return on;
    },
    choose(i = state.spell + 1) { state.spell = ((i % SPELLS.length) + SPELLS.length) % SPELLS.length; say(SPELLS[state.spell].name); return SPELLS[state.spell]; },
    cast() {
      if (p.aboard || p.watch || clock.value - state.cast < 0.75) return;
      state.cast = clock.value; pending = 0.24;
      const s = SPELLS[state.spell];
      audio.event("cast " + s.name);
      say(s.say);
    },
    // Raises the arm over whatever the body is doing. Called once the pose is set.
    arm(figure, dt, seated) {
      const since = clock.value - state.cast, casting = since < 0.95, want = casting || state.lit ? 1 : 0;
      state.raise += (want - state.raise) * (1 - exp(-dt * (casting ? 16 : 7)));
      state.aiming = casting;
      const k = state.raise, { ArmR, ForearmR, HandR, FingersR } = figure.bones;
      stick.visible = k > 0.35 && figure.body.parent.visible;
      if (k < 0.01) { state.tip.set(p.x, p.y, p.z); return; }
      const c = casting ? T.MathUtils.smoothstep(since, 0, 0.12) * (1 - T.MathUtils.smoothstep(since, 0.6, 0.95)) : 0;
      // Up and back a little, then forward.
      const flick = casting ? (since < 0.2 ? -0.9 * sin(since / 0.2 * PI) : 0.25 * sin(min(1, (since - 0.2) / 0.3) * PI)) : 0;
      forward.set(sin(p.yaw), 0, -cos(p.yaw));
      const right = b.set(cos(p.yaw), 0, sin(p.yaw)).clone(), aim = camera.getWorldDirection(V());
      const calm = [V().addScaledVector(forward, 0.5).addScaledVector(up, -0.8).addScaledVector(right, 0.22), V().addScaledVector(forward, 0.86).addScaledVector(up, 0.3).addScaledVector(right, 0.02), V().addScaledVector(forward, 0.8).addScaledVector(up, 0.6)];
      const sharp = [V().copy(aim).addScaledVector(up, -0.28 - flick * 0.4).addScaledVector(right, 0.24), V().copy(aim).addScaledVector(up, 0.12 - flick * 0.9), V().copy(aim).addScaledVector(up, 0.05 - flick * 1.4)];
      const dir = calm.map((v, i) => v.normalize().lerp(sharp[i].normalize(), c).normalize());
      ArmR.parent.updateWorldMatrix(true, false);
      for (const [bone, tip, to] of [[ArmR, ForearmR, dir[0]], [ForearmR, HandR, dir[1]], [HandR, FingersR, dir[1]]]) {
        bone.updateWorldMatrix(false, false);
        bone.getWorldQuaternion(q1);
        a.copy(tip.position).applyQuaternion(q1).normalize();
        q2.setFromUnitVectors(a, to); q3.identity().slerp(q2, k).multiply(q1);
        bone.quaternion.copy(bone.parent.getWorldQuaternion(q2).invert()).multiply(q3);
        bone.updateWorldMatrix(false, false);
      }
      FingersR.updateWorldMatrix(false, false);
      stick.position.setFromMatrixPosition(FingersR.matrixWorld);
      stick.quaternion.setFromUnitVectors(up, dir[2]);
      state.tip.copy(dir[2]).multiplyScalar(0.3).add(stick.position);
    },
    update(dt) {
      const t = clock.value;
      if (p.aboard || p.watch) state.lit = false;
      if (state.raise < 0.02 || !stick.visible) state.tip.set(p.x + 0.3 * cos(p.yaw), p.y - 0.3, p.z + 0.3 * sin(p.yaw));
      if (pending !== null && (pending -= dt) <= 0) { pending = null; release(); }
      const L = glim.value[0], S = glim.value[1], shine = state.lit ? 1 : 0;
      state.shine += (shine - state.shine) * (1 - exp(-dt * 6));
      const on = state.shine > 0.01;
      L.set(state.tip.x, state.tip.y + 0.1, state.tip.z, on ? state.shine * (1 - 0.72 * day.value) * (4.6 + 0.12 * sin(t * 5.1) + 0.08 * sin(t * 13)) : 0);
      glow.visible = on; glow.position.copy(state.tip); glow.scale.setScalar(state.shine * (0.62 + 0.03 * sin(t * 7)));
      S.w = max(0, S.w - dt * 7 * max(0.4, S.w * 0.4));
      const shineAt = (q, hue, w) => { if (w >= S.w) { S.set(q.x, q.y, q.z, w); glimHue.value[1].set(hue); } };

      for (let i = bolts.length - 1; i >= 0; i--) {
        const o = bolts[i];
        if (o.jet) {
          o.jet -= dt;
          if (!o.wet && o.jet < 1) { o.wet = 1; self.work?.hit("Aguamenti", o.to, dust, camera.position, true, o.who); }
          for (let k = 0; k < 7; k++) dust.add(state.tip, V().copy(o.to).sub(state.tip).normalize().multiplyScalar(11 + random() * 2).add(wild(0.7)).addScaledVector(up, 1.4), { hue: k % 3 ? 0x5a9fd0 : 0xd8f0ff, life: 1.3, s: 0.09, fall: 9.8, drag: 0.1, floor: floorAt(o.to.x, o.to.z, p.y) + 0.04 });
          if (o.jet <= 0) { bolts.splice(i, 1); for (const f of fires) if (hypot(f.at.x - o.to.x, f.at.z - o.to.z) < 4) f.left = min(f.left, 0.3); }
          continue;
        }
        const n = Math.ceil((o.v.length() * dt) / 0.35);
        for (let k = 0; k < n; k++) { o.at.addScaledVector(o.v, dt / n); dust.add(o.at, wild(0.8), { hue: o.s.hue, life: 0.28 + random() * 0.2, s: 0.14, drag: 3 }); }
        dust.add(o.at, V(), { hue: o.s.hue, life: 0.09, s: 0.4 });
        shineAt(o.at, o.s.hue, 5);
        if ((o.left -= dt) > 0) continue;
        bolts.splice(i, 1);
        o.to.addScaledVector(o.v, -0.15 / o.v.length());
        burst(o.to, o.s.hue); shineAt(o.to, o.s.hue, 9);
        audio.voice(p, o.to, /^(Stupefy|Expelliarmus)$/.test(o.s.name) ? "zap" : "kindle");
        self.work?.hit(o.s.name, o.to, dust, camera.position, o.solid, o.who);
        Object.assign(struck, { x: o.to.x, y: o.to.y, z: o.to.z, t, spell: o.s.name });
        if (o.s.name === "Incendio" && !o.who && o.to.distanceTo(state.tip) < 22) fires.push({ at: o.to, left: p.weather === "Rain" ? 1.6 : 5 });
      }
      for (let i = fires.length - 1; i >= 0; i--) {
        const f = fires[i], k = min(1, f.left);
        if ((f.left -= dt) <= 0) { fires.splice(i, 1); continue; }
        for (let j = 0; j < 4; j++) dust.add(a.copy(f.at).add(b.set((random() - 0.5) * 0.5, random() * 0.1, (random() - 0.5) * 0.5)), V((random() - 0.5) * 0.4, 0.8 + random() * 1.5, (random() - 0.5) * 0.4), { hue: random() < 0.4 ? 0xffb040 : 0xff5a14, life: 0.35 + random() * 0.45, s: 0.34 * k, drag: 0.5, grow: -0.6 });
        shineAt(a.copy(f.at).setY(f.at.y + 0.6), 0xff8a3a, 4 * k * (0.85 + 0.15 * sin(t * 21) * sin(t * 13)));
      }
      bits.visible = !!float;
      if (float) {
        float.t += dt;
        const k = float.t, rise = T.MathUtils.smoothstep(k, 0, 1.4) * (1 - T.MathUtils.smoothstep(k, 5.2, 5.9)), o = new T.Object3D();
        for (let i = 0; i < 18; i++) {
          const w = i * 2.4 + k * (0.5 + (i % 3) * 0.2) * rise, r = 0.35 + (i % 6) * 0.17;
          o.position.set(float.at.x + sin(w) * r, float.at.y + 0.05 + rise * (0.7 + (i % 7) * 0.24 + 0.12 * sin(k * 2 + i)), float.at.z + cos(w) * r);
          o.rotation.set(k * rise + i, i * 1.7, k * 0.7 * rise); o.scale.setScalar((0.5 + (i % 4) * 0.3) * min(1, k * 5, (6.6 - k) * 2)); o.updateMatrix(); bits.setMatrixAt(i, o.matrix);
          if (rise > 0.4 && random() < dt * 3) dust.add(o.position, V(0, -0.2, 0), { hue: 0xffe08a, life: 0.9, s: 0.1 });
        }
        bits.instanceMatrix.needsUpdate = true;
        shineAt(a.copy(float.at).setY(float.at.y + 1.4), 0xffd890, 1.7 * rise);
        if (k > 6.5) float = null;
      }
      if (beacon) {
        beacon.t += dt;
        // Out ahead, once round the player, and away.
        const k = beacon.t, LONG = 11, f = min(1, k / LONG), power = T.MathUtils.smoothstep(k, 0, 0.7) * (1 - T.MathUtils.smoothstep(k, LONG - 2, LONG));
        const way = (s, o) => { const r = 3 + 5.5 * min(1, s * 3) + 16 * max(0, s - 0.72) * 3, w = beacon.yaw + (s < 0.12 ? 0 : (s - 0.12) * 7.2); return o.set(p.x + sin(w) * r, 0, p.z - cos(w) * r); };
        const at = way(f, V()), to = way(f + 0.01, V());
        at.y = floorAt(at.x, at.z, p.y) + 0.15; if (Math.abs(at.y - p.y) > 9) at.y = p.y - 1.6;
        if (friend?.rig) {
          friend.rig.visible = true; friend.rig.position.copy(at); friend.rig.rotation.y = Math.atan2(to.x - at.x, to.z - at.z);
          friend.mixer.update(dt * 0.85); friend.veil.uniforms.power.value = power;
          for (let j = 0; j < 3; j++) dust.add(a.copy(at).add(b.set((random() - 0.5) * 0.6, 0.3 + random() * 1.2, (random() - 0.5) * 0.6)), wild(0.4), { hue: 0x9fcaff, life: 0.9, s: 0.13 * power, drag: 1 });
        }
        shineAt(a.copy(at).setY(at.y + 1.2), 0xa8d0ff, 5.5 * power);
        if (k > LONG) { beacon = null; if (friend?.rig) friend.rig.visible = false; }
      }
      alarms.light = roomAt(p.x, p.y, p.z) ? 0 : state.shine;
      self.work?.update(dt, dust, shineAt, camera.position, camera.getWorldDirection(forward));
      dust.update(dt, innerHeight * 1.0 * (globalThis.devicePixelRatio > 1 ? 1.2 : 1));
    },
  };
  return self;
}
