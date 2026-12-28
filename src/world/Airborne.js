// What flying stirs up. Birds burst out of the grass and the treetops ahead of a low broom,
// swallows fall in beside a high one for a while, leaves or snow whirl up in its wake, and
// fish jump clear of the water it skims.
import * as T from "three";
import { camera, clock, day, scene } from "../kit";
import { height } from "../land";
import { yearly } from "../season";
import { acting, flock, play } from "./Flock";
import { nearTree } from "./WorldPopulator";
import { waterLevelAt } from "./layout";
import { wood } from "./WoodLand";

const { PI, sin, cos, hypot, atan2, min, max, abs, exp, random, floor } = Math;
const between = (a, b) => a + (b - a) * random(), angle = (a) => atan2(sin(a), cos(a));

// Leaves, grass, snow and drops: little flat scraps that tumble and fall.
const SCRAPS = 220;
export function scraps() {
  const g = new T.PlaneGeometry(0.16, 0.11, 2, 1); { const a = g.attributes.position; for (const i of [1, 4]) a.setZ(i, 0.035); }
  const mesh = new T.InstancedMesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide }), SCRAPS), o = new T.Object3D(), c = new T.Color();
  mesh.material.name = "Scraps"; mesh.material.userData.dry = true; mesh.frustumCulled = false; mesh.visible = false; mesh.name = "Leaves in the wind"; mesh.setColorAt(0, c); scene.add(mesh);
  const list = Array.from({ length: SCRAPS }, (_, i) => ({ i, left: 0, long: 1, at: new T.Vector3(), v: new T.Vector3(), s: 1, k: i * 1.7, heavy: 0 })); let next = 0, alive = 0;
  const AUTUMN = [0xa8641c, 0x8a3c14, 0xb98a2c, 0x6b5a26], GREEN = [0x5c7430, 0x748a3c, 0x4c6428, 0x8a8f48], SNOW = [0xf2f6fb, 0xe6edf6];
  const self = {
    mesh,
    hue(x) { const y = yearly.value; return y.x > 0.4 ? SNOW : y.z > 0.4 || y.y < 0.3 ? AUTUMN : GREEN; },
    add(x, y, z, vx, vy, vz, { s = 1, long = 2.4, hues = self.hue(), heavy = 0 } = {}) {
      const q = list[next]; next = (next + 1) % SCRAPS; q.at.set(x, y, z); q.v.set(vx, vy, vz); q.s = s; q.left = q.long = long; q.heavy = heavy; q.fresh = true; alive = max(alive, long);
      mesh.setColorAt(q.i, c.set(hues[floor(random() * hues.length)])); mesh.instanceColor.needsUpdate = true;
    },
    burst(x, y, z, n, r, v, more) { for (let i = 0; i < n; i++) self.add(x + between(-r, r), y + between(-r, r) * 0.7, z + between(-r, r), between(-v, v), between(0, v), between(-v, v), more); },
    update(dt) {
      alive -= dt; if (!(mesh.visible = alive > -0.1)) return;
      const t = clock.value;
      for (const q of list) {
        if (q.left <= 0) { if (q.fresh) { q.fresh = false; o.scale.setScalar(0); o.updateMatrix(); mesh.setMatrixAt(q.i, o.matrix); } continue; }
        q.left -= dt; const drag = exp(-dt * (q.heavy ? 0.4 : 1.7)); q.v.multiplyScalar(drag); q.v.y -= dt * (q.heavy ? 9.8 : 1.7);
        if (!q.heavy) { q.v.x += sin(t * 5 + q.k) * dt * 3; q.v.z += cos(t * 4.3 + q.k) * dt * 3; }
        q.at.addScaledVector(q.v, dt); const low = max(height(q.at.x, q.at.z), waterLevelAt(q.at.x, q.at.z)) + 0.04; if (q.at.y < low) { q.at.y = low; q.v.set(0, 0, 0); if (q.heavy) q.left = 0; }
        o.position.copy(q.at); o.rotation.set(t * 3.1 + q.k, q.k * 3 + t, t * 2.3 + q.k * 2); o.scale.setScalar(q.s * min(1, q.left * 2.5)); o.updateMatrix(); mesh.setMatrixAt(q.i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  return self;
}

export function airborne(dust = scraps()) {
  const birds = flock("dove", { key: "flushed", room: 48, near: [8, 24], far: 170, dark: 0.7 }), fish = flock("roach", { key: "leaping", room: 6, near: [14], far: 60, material: { roughness: 0.3 }, fragment: "diffuseColor.rgb=mix(pow(diffuseColor.rgb,vec3(.62)),vec3(.62,.7,.68),.3)*1.7;" });
  const up = [], out = [], calls = [], brown = [0x5a4a38, 0x6b5a48, 0x4a4038].map((c) => new T.Color(c)), slate = new T.Color(0x3a4658);
  let flushed = 5, jump = 1, high = 0, friends = 26, wake = 0;
  // Birds put up from a place, away from (fx, fz).
  function flush(x, z, n, fx, fz, y) {
    birds.wake();
    for (let i = 0; i < n && up.length < 34; i++) {
      const a = random() * 6.28, r = 1 + random() * 6, bx = x + cos(a) * r, bz = z + sin(a) * r, away = atan2(bx - fx, bz - fz) + between(-0.9, 0.9), v = between(8, 13);
      up.push({ at: new T.Vector3(bx, (y ?? height(bx, bz) + 0.3) + random(), bz), v: new T.Vector3(sin(away) * v, between(4, 8), cos(away) * v), yaw: away, roll: 0, left: between(5, 8), k: random(), act: acting("Fly", random()), tint: brown[i % 3], size: between(1.2, 1.55), wait: random() * 0.5 });
    }
    calls.push({ kind: "flutter", x, y: y ?? height(x, z) + 2, z }, { kind: "flock", x, y: y ?? height(x, z) + 2, z });
  }
  const f = new T.Vector3(), want = new T.Vector3();
  return {
    up, calls, dust, flush,
    update(dt, p, speed) {
      dt = min(dt, 0.1);
      const t = clock.value, ground = height(p.x, p.z), wet = waterLevelAt(p.x, p.z), over = p.y - max(ground, wet), water = wet > ground + 0.4, flying = p.fly && !p.landing && camera.position.z < 1500;
      f.set(sin(p.yaw), 0, -cos(p.yaw));
      flushed -= dt; jump -= dt;
      if (flying && speed > 12 && flushed < 0) {
        const far = 13 + speed * 0.6, x = p.x + f.x * far + between(-9, 9), z = p.z + f.z * far + between(-9, 9);
        let top = null; nearTree(x, z, (q, d) => { if (q.h > 5 && d < 90) top = q; return !!top; });
        if (over < 15 && !water && waterLevelAt(x, z) < height(x, z) && wood(x, z) < 0.4) { flush(x, z, 9 + floor(random() * 8), p.x, p.z); flushed = between(9, 17); }
        else if (top && p.y < top.y + top.h + 13 && p.y > top.y + top.h * 0.4) { flush(top.x, top.z, 8 + floor(random() * 7), p.x, p.z, top.y + top.h * 0.85); flushed = between(8, 15); }
      }
      // Company, high up.
      high = flying && !p.beak && over > 24 && speed > 14 && day.value > 0.35 ? high + dt : 0;
      if (high > 5 && t > friends && !out.length) { birds.wake(); friends = t + between(50, 85); const long = between(13, 19); for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1; out.push({ at: new T.Vector3(p.x - f.x * 14 + f.z * -e * 5, p.y - 5 - i, p.z - f.z * 14 + f.x * e * 5), ahead: 2.6 + i * 1.1, side: e * (1.7 + i * 0.62), rise: -0.5 + 0.5 * (i % 3), left: long + i * 0.4, act: acting("Fly", i / 6), yaw: p.yaw, k: i * 1.3, roll: 0, v: new T.Vector3() }); } calls.push({ kind: "swallows", x: p.x, y: p.y, z: p.z }); }
      if (birds.wake()) {
        birds.clear();
        for (let i = up.length; i--;) {
          const b = up[i]; if ((b.left -= dt) < 0) { up.splice(i, 1); continue; }
          if ((b.wait -= dt) > 0) continue;
          b.yaw += dt * 0.7 * sin(t * 0.9 + b.k * 9); const v = hypot(b.v.x, b.v.z); b.v.x = sin(b.yaw) * v; b.v.z = cos(b.yaw) * v; b.v.y += (1.4 - b.v.y) * dt * 0.7; b.at.addScaledVector(b.v, dt); b.at.y = max(b.at.y, height(b.at.x, b.at.z) + 1);
          play(b.act, "Fly", dt, 2.1, 0.05); birds.put(b.at, -atan2(b.v.y, v) * 0.8, b.yaw, 0.4 * sin(t * 2 + b.k * 9), b.size * min(1, b.left), b.act, b.tint);
        }
        for (let i = out.length; i--;) {
          const b = out[i]; b.left -= dt; if (!flying) b.left = min(b.left, 2.5); if (b.left < 0) { out.splice(i, 1); continue; }
          // They keep station, weaving, then peel away.
          const gone = max(0, 2.5 - b.left), sway = 0.5 * sin(t * 1.7 + b.k), a = b.ahead + 0.7 * sin(t * 0.9 + b.k * 2), s = b.side + sway + Math.sign(b.side) * gone * gone * 5, was = b.at.x, waz = b.at.z, wy = b.at.y;
          want.set(p.x + f.x * a - f.z * s, p.y + b.rise + 0.4 * sin(t * 1.3 + b.k * 3) + gone * gone * 2.5, p.z + f.z * a + f.x * s);
          b.at.add(f.clone().multiplyScalar(speed * dt)); b.at.lerp(want, 1 - exp(-dt * 2.2));
          const go = atan2(b.at.x - was, b.at.z - waz), turn = angle(go - b.yaw); b.yaw += turn * (1 - exp(-dt * 7)); b.roll += (-turn * 1.6 - 0.25 * cos(t * 1.7 + b.k) - b.roll) * min(1, dt * 5);
          play(b.act, "Fly", dt, 1.5 + 0.4 * sin(t * 0.8 + b.k * 5), 0.1); birds.put(b.at, -(b.at.y - wy) / max(0.05, speed * dt) * 0.5, b.yaw, b.roll, 0.8, b.act, slate);
        }
        birds.done();
      }
      // The wake over land, and what jumps out of the water.
      if (flying && speed > 9 && over < 4.2) {
        wake += dt * speed * (1.3 - over * 0.24) * (water ? 1.6 : 1);
        while (wake > 1) { wake -= 1; const e = random() < 0.5 ? 1 : -1, s = between(0.2, 1.5) * e, b = between(-0.5, 2.6), x = p.x + f.x * b - f.z * s, z = p.z + f.z * b + f.x * s, y = max(height(x, z), waterLevelAt(x, z)) + 0.1, v = speed * 0.33;
          if (water) dust.add(x, y, z, f.x * v * 0.6 - f.z * e * 2.6, between(1.2, 3.2), f.z * v * 0.6 + f.x * e * 2.6, { s: 0.42, long: 0.8, hues: [0xdfeef4, 0xc4dbe6], heavy: 1 });
          else dust.add(x, y, z, f.x * v - f.z * e * between(0.5, 2.6), between(1, 3.4), f.z * v + f.x * e * between(0.5, 2.6), { s: between(0.6, 1.25), long: between(1.2, 2.6) }); }
        if (water && jump < 0) { fish.wake(); jump = between(1.6, 5); const n = random() < 0.35 ? 3 : 1; for (let i = 0; i < n; i++) { const e = random() < 0.5 ? 1 : -1, s = e * between(2.4, 5), a = 9 + speed * 0.5 + i * 1.4, x = p.x + f.x * a - f.z * s, z = p.z + f.z * a + f.x * s; if (waterLevelAt(x, z) < height(x, z) + 0.6) continue; leaps.push({ x, z, y: waterLevelAt(x, z), t: -i * 0.18, yaw: p.yaw + PI + between(-0.7, 0.7), size: between(1.5, 2.4), act: acting("Swim", random()), v: between(4, 5.2) }); } }
      }
      if (leaps.length && fish.wake()) {
        fish.clear();
        for (let i = leaps.length; i--;) { const q = leaps[i], a = q.t; q.t += dt; if (q.t < 0) continue; const y = q.v * q.t - 4.9 * q.t * q.t - 0.15, yaw = PI - q.yaw + PI; if (a <= 0) { splash(q); } if (y < -0.2 && q.t > 0.2) { splash(q); leaps.splice(i, 1); continue; }
          q.x += sin(yaw) * dt * 2.6; q.z += cos(yaw) * dt * 2.6; play(q.act, "Swim", dt, 3, 0.1); fish.put(want.set(q.x, q.y + y, q.z), -atan2(q.v - 9.8 * q.t, 3.4), yaw, 0.3, q.size, q.act); }
        fish.done();
      }
      dust.update(dt);
    },
  };
  function splash(q) { dust.burst(q.x, q.y + 0.05, q.z, 9, 0.12, 1.9, { s: 0.38, long: 0.7, hues: [0xe4f1f6, 0xc4dbe6], heavy: 1 }); calls.push({ kind: "plop", x: q.x, y: q.y, z: q.z }); }
}
const leaps = [];
