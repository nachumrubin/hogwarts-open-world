// Life in the Great Lake: roach in shoals that part round a swimmer, sea turtles
// on slow rounds, and in the deepest water something with lights in its skin.
import * as T from "three";
import { clock } from "../kit";
import { height, rand, range, seeded } from "../land";
import { flock, acting, play } from "./Flock";

const { PI, sin, cos, hypot, atan2, asin, sqrt, min, max, exp, random, floor } = Math;
const between = (a, b) => a + (b - a) * random(), clamp = (x, a, b) => min(b, max(a, x)), angle = (a) => atan2(sin(a), cos(a));
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const inside = () => { const a = range(0, 2 * PI), r = sqrt(rand()) * 0.92; return [-250 + 385 * r * cos(a), 350 + 292 * r * sin(a)]; };

export function lakeLife() {
  const roach = flock("roach", { room: 460, near: [16], far: 62, material: { roughness: 0.38 },
    // Silver flanks catch what light there is. The backs stay dark.
    fragment: "diffuseColor.rgb=mix(pow(diffuseColor.rgb,vec3(.62)),vec3(.62,.7,.68),.3)*1.7;" });
  const turtles = flock("turtle", { room: 7, near: [14], far: 95, material: { roughness: 0.62 } });
  const glow = { value: 1 };
  const jaws = flock("lanternjaw", { room: 3, near: [17], far: 110, material: { roughness: 0.4, emissiveIntensity: 1.5 }, uniforms: { lure: glow },
    fragmentHead: "uniform float lure;\n", glow: "totalEmissiveRadiance*=lure;" });
  const { shoals, rounds, hunters } = seeded(80808, () => {
    const shoals = [[-250, -9, 575], [-246, -34, 352], [-236, -40, 372], [-318, -4, 20], [-395, -5, 470], [140, -3, 350]].map(([x, y, z]) => [x, max(y, height(x, z) + 2), z]).filter(([x, y, z]) => y < -1 && height(x, z) < y - 1);
    for (let n = 0; n < 900 && shoals.length < 74; n++) {
      const [x, z] = inside(), h = height(x, z);
      if (h < -5 && !shoals.some((s) => hypot(s[0] - x, s[2] - z) < 34)) shoals.push([x, range(max(h + 2.5, -34), -1.8), z]);
    }
    const rounds = [];
    for (let n = 0; n < 900 && rounds.length < 7; n++) {
      const [x, z] = n ? inside() : [-252, 372], r = range(17, 30);
      let floor_ = -99;
      for (let a = 0; a < 6.28; a += 0.5) floor_ = max(floor_, height(x + r * cos(a), z + r * sin(a)));
      if (floor_ < -10 && !rounds.some((q) => hypot(q.x - x, q.z - z) < 90)) rounds.push({ x, z, r, y: max(floor_ + 4, -17), way: rand() < 0.5 ? 1 : -1, k: rand() * 9 });
    }
    // The lights keep to the deepest holes, away from the merpeople's court.
    const holes = Array.from({ length: 500 }, inside).map(([x, z]) => ({ x, z, h: height(x, z) })).filter((q) => hypot(q.x + 250, q.z - 355) > 75).sort((a, b) => a.h - b.h), hunters = [];
    for (const q of holes) if (hunters.length < 3 && !hunters.some((b) => hypot(b.x - q.x, b.z - q.z) < 120)) hunters.push(q);
    return { shoals: shoals.map(([x, y, z]) => ({ x, y, z, r: range(5, 13), phase: range(0, 6.28), rate: range(0.08, 0.17) * (rand() < 0.5 ? -1 : 1), size: range(0.55, 1.15),
      fish: Array.from({ length: floor(range(14, 38)) }, () => ({ a: range(-0.55, 0.55), y: range(-1.3, 1.3), r: range(-1.5, 1.5), k: rand() * 9, size: range(0.75, 1.2), off: V(), at: V(), act: acting("Swim", rand() * 1.7) })) })), rounds, hunters };
  });
  const swimmers = rounds.map((q) => ({ ...q, at: V(), act: acting("Swim", q.k), size: 0.75 + 0.09 * (q.k % 5) }));
  const prowlers = hunters.map((q, i) => ({ home: q, at: V(q.x, q.h + 6, q.z), v: V(0.5, 0, 0.5), yaw: 0, pitch: 0, act: acting("Swim", i * 3), size: [1.25, 1, 0.85][i], mood: "prowl", until: 0, k: i * 2.1 }));
  const calls = [], aim = V(), gap = V();
  function shoal(dt, p, t) {
    for (const s of shoals) {
      if (hypot(s.x - p.x, s.z - p.z) > 78) continue;
      const turn = t * s.rate + s.phase, way = Math.sign(s.rate);
      for (const f of s.fish) {
        const a = turn + f.a + 0.05 * sin(t * 0.7 + f.k), r = s.r + f.r + 0.35 * sin(t * 0.9 + f.k * 2);
        f.at.set(s.x + r * cos(a), s.y + f.y + 0.4 * sin(t * 0.4 + f.k), s.z + r * sin(a));
        // They part round a swimmer and close again behind.
        gap.copy(f.at).add(f.off).sub(p);
        const d = gap.length(), fear = max(0, 1 - d / 3.4);
        if (fear) f.off.addScaledVector(gap, (dt * 7 * fear) / max(0.3, d));
        f.off.multiplyScalar(exp(-dt * 0.9));
        f.at.add(f.off);
        f.at.y = clamp(f.at.y, height(f.at.x, f.at.z) + 0.4, -0.35);
        const yaw = atan2(-sin(a) * way, cos(a) * way) + 0.16 * sin(t * 1.3 + f.k) + clamp(f.off.x * 0.2, -0.5, 0.5);
        play(f.act, "Swim", dt, 1.3 + fear * 3);
        roach.put(f.at, 0.08 * sin(t * 0.6 + f.k), yaw, 0, s.size * f.size, f.act);
      }
    }
  }
  function glide(dt, t) {
    for (const q of swimmers) {
      // One of these rounds ends at the surface for a breath.
      const a = t * (0.62 / q.r) * q.way + q.k, rise = 0.5 + 0.5 * sin(t * 0.045 + q.k), y = q.y + (-0.55 - q.y) * rise ** 6 + 1.1 * sin(a * 2);
      const x = q.x + q.r * cos(a), z = q.z + q.r * sin(a), up = clamp((y - (q.at.y || y)) / max(0.001, dt), -0.5, 0.5);
      q.pitch = (q.pitch ?? 0) + (-up * 0.9 - (q.pitch ?? 0)) * min(1, dt * 2);
      q.at.set(x, clamp(y, height(x, z) + 1.2, -0.45), z);
      play(q.act, "Swim", dt, 0.9 + up * 0.4);
      turtles.put(q.at, q.pitch, atan2(-sin(a) * q.way, cos(a) * q.way), -0.14 * q.way, q.size, q.act);
    }
  }
  function hunt(dt, p, t) {
    let light = 1;
    for (const q of prowlers) {
      gap.copy(p).sub(q.at);
      const d = gap.length();
      if (d > 130) { q.at.set(q.home.x, q.home.h + 6, q.home.z); q.mood = "prowl"; continue; }
      let pace = 1.1;
      if (q.mood === "prowl") {
        const a = t * 0.08 + q.k;
        aim.set(q.home.x + 17 * cos(a), q.home.h + 6 + 2.5 * sin(a * 1.7), q.home.z + 14 * sin(a));
        if (d < 26 && t > q.until) { q.mood = "stalk"; q.until = t + between(9, 15); calls.push({ kind: "deep", x: q.at.x, y: q.at.y, z: q.at.z }); }
      } else if (q.mood === "stalk") {
        // It comes to look, and holds a few metres off with its mouth open.
        aim.copy(gap).multiplyScalar(-6.5 / max(1, d)).add(p);
        aim.y += 0.5 * sin(t);
        pace = d > 10 ? 3 : 1.5;
        if (d < 2.7 || t > q.until) { q.mood = "bolt"; q.until = t + 5; q.away = [q.at.x - gap.x * 4, q.at.y - 7, q.at.z - gap.z * 4]; calls.push({ kind: "swish", x: q.at.x, y: q.at.y, z: q.at.z }); }
        if (d > 40) q.mood = "prowl";
        light = 1.7 + 0.5 * sin(t * 5);
      } else {
        aim.set(...q.away);
        pace = 7;
        light = 0.5;
        if (t > q.until) { q.mood = "prowl"; q.until = t + between(18, 30); }
      }
      aim.y = min(aim.y, -3);
      aim.sub(q.at);
      const l = aim.length();
      aim.multiplyScalar(min(pace, l * 0.9) / max(0.01, l));
      q.v.lerp(aim, 1 - exp(-dt * (q.mood === "bolt" ? 4 : 1.4)));
      q.at.addScaledVector(q.v, dt);
      q.at.y = clamp(q.at.y, height(q.at.x, q.at.z) + 1.7, -2.2);
      const facing = q.mood === "stalk" && d < 13 ? atan2(gap.x, gap.z) : atan2(q.v.x, q.v.z), tip = q.mood === "stalk" ? -asin(clamp(gap.y / d, -0.7, 0.7)) : -asin(clamp(q.v.y / max(0.4, q.v.length()), -0.6, 0.6));
      q.yaw += clamp(angle(facing - q.yaw), -1, 1) * min(1, dt * 3.4);
      q.pitch += (tip - q.pitch) * min(1, dt * 2);
      play(q.act, "Swim", dt, 1 + q.v.length() * 0.45);
      jaws.put(q.at, q.pitch, q.yaw, 0, q.size, q.act);
    }
    glow.value += (light - glow.value) * min(1, dt * 3);
  }
  const all = [roach, turtles, jaws];
  return {
    calls, shoals, swimmers, prowlers, roach, turtles, jaws,
    update(dt, p) {
      const t = clock.value, wet = p.y < 0;
      dt = min(dt, 0.08);
      for (const f of all) f.clear();
      // Turtles come up to breathe, so they show from above as well.
      if (wet || (p.y < 30 && hypot((p.x + 250) / 400, (p.z - 350) / 300) < 1.1)) {
        for (const f of all) f.wake();
        if (turtles.data) glide(dt, t);
        if (wet && roach.data) shoal(dt, p, t);
        if (wet && jaws.data) hunt(dt, p, t);
      }
      for (const f of all) f.done();
    },
  };
}
