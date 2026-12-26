// Dusk in Hogsmeade. Three sparks slip out of the inn and go from lamp to lamp,
// and each lamp catches as one passes. In the morning they go out again in turn.
// Where a spark is, and which lamps burn, follow from the hour alone, so moving
// the clock by hand always leaves the village as it should be.
import * as T from "three";
import { clock, glowTexture, lampPower, scene } from "../kit";
import { clamp, cos, hypot, max, min, sin, smooth } from "../land";
import { evening, townPlan } from "./GroundCover";
import { inn, lamps, lampShine, lotDistance, sheet } from "./VillageLand";

const { PI, exp, floor, ceil, random } = Math;
const DUSK = 17.45, DONE = 18.8, DAWN = 6.15, SPARKS = 3, BITS = 150;
const flare = new T.Color(0xffc46a), cold = new T.Color(0x2b2825), tone = new T.Color();

// Everyone sets out from the inn and takes the nearest lamp nobody has reached.
function rounds(start) {
  const left = new Set(lamps.keys()), all = Array.from({ length: SPARKS }, () => [{ ...start, s: 0 }]);
  while (left.size) {
    let best;
    for (const r of all) for (const i of left) {
      const a = r.at(-1), s = a.s + hypot(lamps[i].x - a.x, lamps[i].z - a.z) + 2;
      if (!best || s < best.s) best = { r, i, s };
    }
    const l = lamps[best.i];
    // Short hops swing low over the street. Where a house is in the way, over it goes.
    const a = best.r.at(-1), long = hypot(l.x - a.x, l.z - a.z);
    let lift = long < 24 ? 0.7 + long * 0.03 : 5;
    for (let q = 0.1; q < 0.95; q += 0.05) if (lotDistance(a.x + (l.x - a.x) * q, a.z + (l.z - a.z) * q) < 0.9) lift = 13;
    best.r.push({ x: l.x, y: l.y + LIGHT, z: l.z, s: best.s, i: best.i, lift });
    left.delete(best.i);
  }
  return all;
}
export const LIGHT = 2.72;

export function villageEvening(halo) {
  const door = { x: inn.x + sin(inn.yaw) * (inn.d / 2 + 0.6), y: inn.y + 2.1, z: inn.z + cos(inn.yaw) * (inn.d / 2 + 0.6) };
  const routes = rounds(door), calls = [], order = [];
  for (const r of routes) for (const p of r) if (p.i !== undefined) lamps[p.i].on = DUSK + (DONE - DUSK) * (p.s / r.at(-1).s);
  lamps.forEach((l, i) => { l.level = 0; l.drawn = -1; order.push(i); });
  order.sort((a, b) => lamps[a].on - lamps[b].on).forEach((i, k) => { lamps[i].turn = (k + 0.5) / lamps.length; });

  const flames = new T.InstancedMesh(new T.CylinderGeometry(0.06, 0.075, 0.26, 6), new T.MeshBasicMaterial(), lamps.length), m = new T.Matrix4();
  lamps.forEach((l, i) => { flames.setMatrixAt(i, m.makeTranslation(l.x, l.y + LIGHT, l.z)); flames.setColorAt(i, cold); });
  flames.name = "Lamp flames";
  flames.computeBoundingSphere();
  scene.add(flames);

  // The pool of light under each lamp is written into the village plan.
  const plan = townPlan.value, { data } = plan.image, n = sheet.texels, step = sheet.size / n, sum = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) sum[k] = data[k * 4 + 3];
  const pools = lamps.map((l) => {
    const { r, power } = lampShine, w = ceil((r * 5.2) / step), a = floor((l.x - r * 2.6 - sheet.x) / step + n / 2), b = floor((l.z - r * 2.6 - sheet.z) / step + n / 2), light = new Float32Array(w * w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) light[j * w + i] = 255 * power * exp(-1.5 * (hypot(sheet.x + (a + i + 0.5) * step - sheet.size / 2 - l.x, sheet.z + (b + j + 0.5) * step - sheet.size / 2 - l.z) / r) ** 2);
    return { a, b, w, light };
  });
  // The first upload has to be the whole picture. After that, just the changes.
  let sent = false;
  plan.onUpdate = () => { sent = true; };
  function shine(l, i) {
    const { a, b, w, light } = pools[i], more = l.level - max(0, l.drawn);
    for (let j = 0; j < w; j++) {
      const row = (b + j) * n + a;
      for (let q = 0; q < w; q++) data[(row + q) * 4 + 3] = min(255, max(0, (sum[row + q] += more * light[j * w + q])));
      if (sent) plan.addUpdateRange(row * 4, w * 4);
    }
    plan.needsUpdate = true;
    halo.setY(i, l.level);
    halo.needsUpdate = true;
    flames.setColorAt(i, tone.lerpColors(cold, flare, min(1, l.level)).multiplyScalar(max(1, l.level)));
    flames.instanceColor.needsUpdate = true;
    l.drawn = l.level;
  }

  // Sparks and what they shed, all in one draw.
  const g = new T.BufferGeometry(), place = new T.BufferAttribute(new Float32Array((BITS + SPARKS) * 3), 3), look = new T.BufferAttribute(new Float32Array((BITS + SPARKS) * 2), 2), tall = { value: 600 };
  g.setAttribute("position", place.setUsage(T.DynamicDrawUsage));
  g.setAttribute("look", look.setUsage(T.DynamicDrawUsage));
  const dust = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { map: { value: glowTexture() }, tall },
    vertexShader: `attribute vec2 look;varying float glow;uniform float tall;void main(){glow=look.y;vec4 mv=viewMatrix*vec4(position,1.);gl_PointSize=look.y>0.?clamp(tall*look.x/max(.3,-mv.z),1.5,260.):0.;gl_Position=glow>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`,
    fragmentShader: `uniform sampler2D map;varying float glow;void main(){float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(mix(vec3(1.,.5,.14),vec3(1.,.92,.7),a*a)*a*glow,1.);
 #include <colorspace_fragment>
 }`,
  }));
  dust.frustumCulled = false;
  dust.renderOrder = 6;
  dust.name = "Lamplighting sparks";
  scene.add(dust);
  const bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, age: 9, life: 1, size: 0 }));
  let next = 0, gloom = 0, rang = 0, due = 0;
  const shed = (x, y, z, push, size, life) => {
    const b = bits[(next = (next + 1) % BITS)], a = random() * 2 * PI, k = push * random();
    Object.assign(b, { x, y, z, u: cos(a) * k, w: sin(a) * k, v: push * (random() * 1.3 - 0.2), age: 0, life: life * (0.6 + 0.8 * random()), size: size * (0.6 + 0.8 * random()) });
  };
  const sparks = routes.map((route, k) => ({ route, k, x: door.x, y: door.y, z: door.z, out: false }));
  function guide(o, hour) {
    const total = o.route.at(-1).s, s = ((hour - DUSK) / (DONE - DUSK)) * total;
    o.out = s > 0 && s < total + 5;
    if (!o.out) return;
    const at = o.route.findIndex((p) => p.s > s), b = o.route.at(at), a = o.route[at < 0 ? o.route.length - 1 : at - 1], long = max(0.1, b.s - a.s), q = clamp((s - a.s) / long), e = q * q * (3 - 2 * q), t = clock.value;
    const arc = 1 - (2 * q - 1) ** 4, wide = 0.5 * arc;
    o.x = a.x + (b.x - a.x) * e + wide * sin(t * 2.3 + o.k * 2) + 0.2 * sin(t * 7 + o.k);
    o.y = a.y + (b.y - a.y) * e + arc * (b.lift ?? 0) + 0.22 * sin(t * 4.1 + o.k) + (at < 0 ? s - total : 0);
    o.z = a.z + (b.z - a.z) * e + wide * cos(t * 1.9 + o.k * 3) + 0.2 * cos(t * 6 + o.k);
  }

  const inside = { x: door.x, y: door.y, z: door.z, voices: 0, music: 0 };
  return {
    calls, sparks, routes, tavern: inside,
    update(dt, p, distance) {
      const h = p.hour, dark = p.weather === "Rain" || p.weather === "Mist";
      gloom = clamp(gloom + (dark ? dt : -dt) / 7);
      evening.value.set(h < 12 ? smooth(7.4, 5.9, h) : smooth(16.9, 19, h), h < 12 ? smooth(6.6, 5.3, h) : smooth(22.4, 25, h) );
      if (h < 5.3) evening.value.y = max(smooth(22.4, 25, h + 24), 0);
      inside.voices = h < 12 ? max(smooth(0.9, 0.3, h), 0.22 * smooth(10, 11.5, h)) : 0.22 + 0.78 * smooth(16.6, 18, h);
      inside.music = Number(h >= 17.6 && h < 23.9);
      rang -= dt;
      lamps.forEach((l, i) => {
        const burn = h >= l.on || h < DAWN + 0.75 * l.turn || gloom > l.turn, was = l.lit;
        if (burn !== was) {
          l.lit = burn;
          l.since = 0;
          if (burn && was !== undefined && distance < 420) {
            for (let k = 0; k < 12; k++) shed(l.x, l.y + LIGHT, l.z, 1.9, 0.17, 1.1);
            if (rang <= 0) { calls.push({ kind: "kindle", x: l.x, y: l.y + LIGHT, z: l.z }); rang = 0.12; }
          }
          // The first look at the village finds its lamps already settled.
          if (was === undefined) l.since = 9;
        }
        l.since += dt;
        // It flares as it catches, then steadies. Going out is quick.
        const aim = l.lit ? smooth(0, 0.22, l.since) * (1 + 0.75 * exp(-l.since * 2.4) * (1 - exp(-l.since * 9))) : l.level * exp(-dt * 5);
        l.level = !l.lit && aim < 0.012 ? 0 : l.lit && l.since > 3 ? 1 : aim;
        if (l.level !== l.drawn) shine(l, i);
      });
      flames.visible = distance < 700;
      let any = false;
      due += dt;
      const drop = due > 0.035;
      if (drop) due = 0;
      for (const o of sparks) {
        guide(o, h);
        const j = BITS + o.k;
        place.setXYZ(j, o.x, o.y, o.z);
        look.setXY(j, 1.7 + 0.12 * sin(clock.value * 13 + o.k), o.out ? 1 : 0);
        any ||= o.out;
        if (o.out && drop && distance < 420) shed(o.x, o.y, o.z, 0.3, 0.17, 1.7);
      }
      bits.forEach((b, i) => {
        b.age += dt;
        const q = b.age / b.life;
        if (q < 1) { b.v -= dt * 0.75; b.x += b.u * dt; b.y += b.v * dt; b.z += b.w * dt; any = true; place.setXYZ(i, b.x, b.y, b.z); }
        look.setXY(i, b.size, q < 1 ? (1 - q) * (0.75 + 0.25 * sin(b.age * 30 + i)) : 0);
      });
      dust.visible = any && distance < 700;
      if (dust.visible) { place.needsUpdate = look.needsUpdate = true; tall.value = innerHeight * 0.9; }
    },
  };
}
