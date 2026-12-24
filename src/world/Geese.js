// Greylag geese on the shores of the Great Lake. They graze the banks, take to
// the water when crowded, and by day one skein is always on the wing.
import * as T from "three";
import { clock, day } from "../kit";
import { height } from "../land";
import { flock, acting, play } from "./Flock";

const { PI, sin, cos, hypot, atan2, min, max, abs, random } = Math;
const between = (a, b) => a + (b - a) * random(), clamp = (x, a, b) => min(b, max(a, x)), angle = (a) => atan2(sin(a), cos(a));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lake = { x: -250, z: 350 }, FLOAT = -0.27, WING = 0.42;
const banks = [[160, 318, 8], [108, 489, 6], [-229, 653, 7], [-629, 240, 6], [-20, 122, 7], [-214, 45, 5], [-500, 588, 6]];

export function geese() {
  const birds = flock("goose", { room: 60, near: [13, 38], far: 330, shadow: true, dark: 0.9 });
  const calls = [];
  const gaggles = banks.map(([x, z, n]) => {
    // Walk out from the bank for open water, and back for dry grass.
    const l = hypot(lake.x - x, lake.z - z), ux = (lake.x - x) / l, uz = (lake.z - z) / l;
    let land = 0, water = 0;
    while (height(x - ux * land, z - uz * land) < 1.1 && land < 14) land += 0.5;
    while (height(x + ux * water, z + uz * water) > -1.6 && water < 60) water += 1;
    const g = { x: x - ux * land, z: z - uz * land, wx: x + ux * (water + 13), wz: z + uz * (water + 13), state: "bank", until: between(20, 80), geese: [] };
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, r = 0.9 + 0.75 * Math.sqrt(i) * 1.5;
      const b = { g, i, x: g.x + cos(a) * r, z: g.z + sin(a) * r, y: 0, yaw: random() * 6.28, roll: 0, pitch: 0, mode: "bank", until: random() * 6, act: acting("Idle", random() * 7), size: between(0.92, 1.08), at: new T.Vector3(), wait: 0, k: random() * 9 };
      b.y = height(b.x, b.z);
      g.geese.push(b);
    }
    return g;
  });
  const skein = Array.from({ length: 11 }, (_, i) => ({ at: new T.Vector3(), act: acting("Fly", random()), size: between(0.95, 1.08), k: random() * 6, row: Math.ceil(i / 2), side: i % 2 ? 1 : -1 }));
  let honk = 5;
  function lift(g, water, quick) {
    if (g.state === "air") return;
    g.state = "air";
    g.toWater = water;
    g.geese.forEach((b) => {
      const a = b.i * 2.4 + 0.7, r = 1.3 + 1.25 * Math.sqrt(b.i);
      const x = (water ? g.wx : g.x) + cos(a) * r, z = (water ? g.wz : g.z) + sin(a) * r;
      Object.assign(b, { wait: (quick ? 0.05 : 0.3) + random() * (quick ? 0.7 : 2.4), from: [b.x, b.y, b.z], to: [x, water ? FLOAT : height(x, z), z], fly: 0, leaving: b.mode });
      b.long = hypot(x - b.x, z - b.z);
    });
    calls.push({ kind: "honk", x: g.geese[0].x, y: g.geese[0].y + 1, z: g.geese[0].z });
  }
  function bird(b, dt, t, p, scare) {
    const g = b.g;
    if (g.state === "air" && b.to) {
      if ((b.wait -= dt) < 0) {
        b.mode = "air";
        // Climb off the ground, bank round, then set the wings and drop in.
        const f0 = b.fly, pace = 9.5;
        b.fly = min(1, b.fly + dt * pace * (0.35 + 0.65 * smooth(b.fly * 7)) * (0.4 + 0.6 * smooth((1 - b.fly) * 5)) / max(8, b.long * 1.25));
        const place = (f) => {
          const bend = sin(f * PI) * b.long * 0.3 * (b.i % 2 ? 1 : 0.8), dx = (b.to[0] - b.from[0]) / b.long, dz = (b.to[2] - b.from[2]) / b.long;
          return [b.from[0] + (b.to[0] - b.from[0]) * f - dz * bend, b.from[1] + (b.to[1] - b.from[1]) * f + sin(f * PI) ** 0.8 * min(8, 2 + b.long * 0.14) * (0.85 + 0.05 * b.i), b.from[2] + (b.to[2] - b.from[2]) * f + dx * bend];
        };
        const [x, y, z] = place(b.fly), [x0, y0, z0] = place(max(0, b.fly - 0.02)), way = atan2(x - x0, z - z0), swing = angle(way - b.yaw);
        b.yaw += swing * min(1, dt * 5);
        b.roll += (clamp(-swing * 1.6, -0.7, 0.7) - b.roll) * min(1, dt * 4);
        const air = smooth(b.fly * 14) * smooth((1 - b.fly) * 14);
        b.pitch = air * clamp(-atan2(y - y0, hypot(x - x0, z - z0)), -0.6, 0.35) - (1 - air) * 0.25;
        b.x = x; b.z = z; b.y = max(y, height(x, z)) + WING * air;
        play(b.act, "Fly", dt, b.fly < 0.75 ? 1.5 : 0.95, 0.22);
        if (b.fly >= 1) Object.assign(b, { to: null, mode: g.toWater ? "water" : "bank", roll: 0, pitch: 0, until: between(1, 5), y: g.toWater ? FLOAT : height(b.x, b.z) });
        return;
      }
      play(b.act, "Idle", dt, 1);
      return;
    }
    b.until -= dt;
    b.roll = 0;
    if (b.mode === "water") {
      const d = hypot(b.x - g.wx, b.z - g.wz);
      if (b.until < 0) { b.until = between(3, 9); b.aim = d > 9 ? atan2(g.wx - b.x, g.wz - b.z) : b.yaw + between(-1.2, 1.2); b.pace = random() < 0.35 ? 0.05 : between(0.25, 0.6); }
      // Swimmers paddle away from anyone in the water or on a broom.
      const dx = b.x - p.x, dz = b.z - p.z, near = hypot(dx, dz);
      if (near < 12 && scare) { b.aim = atan2(dx, dz); b.pace = 1.3; b.until = 2; }
      b.yaw += clamp(angle((b.aim ?? b.yaw) - b.yaw), -1, 1) * dt * 1.1;
      const x = b.x + sin(b.yaw) * dt * (b.pace ?? 0.2), z = b.z + cos(b.yaw) * dt * (b.pace ?? 0.2);
      if (height(x, z) < -0.7) { b.x = x; b.z = z; } else b.aim = atan2(lake.x - b.x, lake.z - b.z);
      b.y = FLOAT + 0.03 * sin(t * 1.5 + b.k);
      b.pitch = 0.03 * sin(t * 1.1 + b.k);
      b.wet = true;
      play(b.act, "Idle", dt, 0.8);
      return;
    }
    const d = hypot(b.x - g.x, b.z - g.z), night = day.value < 0.25;
    if (b.until < 0) {
      b.walk = !night && random() < 0.62;
      b.until = b.walk ? between(4, 11) : between(3, 9);
      b.aim = d > 5.5 ? atan2(g.x - b.x, g.z - b.z) : b.yaw + between(-1.4, 1.4);
    }
    if (b.walk) {
      b.yaw += clamp(angle(b.aim - b.yaw), -1, 1) * dt * 0.7;
      const x = b.x + sin(b.yaw) * dt * 0.17, z = b.z + cos(b.yaw) * dt * 0.17, h = height(x, z);
      if (h > 0.25 && h < 6 && !g.geese.some((q) => q !== b && hypot(q.x - x, q.z - z) < 0.75 && hypot(q.x - x, q.z - z) < hypot(q.x - b.x, q.z - b.z))) { b.x = x; b.z = z; } else b.aim = atan2(g.x - b.x, g.z - b.z);
    }
    b.y = height(b.x, b.z);
    b.pitch = -atan2(height(b.x + sin(b.yaw) * 0.25, b.z + cos(b.yaw) * 0.25) - height(b.x - sin(b.yaw) * 0.25, b.z - cos(b.yaw) * 0.25), 0.5) * 0.7;
    play(b.act, b.walk ? "Graze" : "Idle", dt, night ? 0.5 : 1, 0.5);
  }
  return {
    calls, gaggles, skein, birds,
    update(dt, p, speed) {
      birds.clear();
      dt = min(dt, 0.08);
      if (p.y > -2 && hypot((p.x - lake.x) / 1.2, p.z - lake.z) < 800 && birds.wake()) {
        const t = clock.value;
        for (const g of gaggles) {
          const c = g.geese[0], d = hypot(c.x - p.x, c.z - p.z);
          if (d > 190) continue;
          const close = min(...g.geese.map((b) => hypot(b.x - p.x, b.z - p.z))), over = p.y - max(0, height(p.x, p.z));
          g.until -= dt;
          if (g.state === "air") {
            if (g.geese.every((b) => !b.to)) { g.state = g.toWater ? "water" : "bank"; g.until = g.toWater ? between(35, 70) : between(60, 140); }
          } else if (g.state === "bank" && over < 14 && close < (speed > 4 ? 15 : speed > 0.5 ? 8.5 : 4)) lift(g, true, true);
          else if (g.state === "bank" && g.until < 0 && day.value > 0.3) lift(g, true, false);
          else if (g.state === "water" && g.until < 0) { if (hypot(g.x - p.x, g.z - p.z) > 24) lift(g, false, false); else g.until = 15; }
          for (const b of g.geese) {
            bird(b, dt, t, p, over < 12);
            birds.put(b.at.set(b.x, b.y, b.z), b.pitch, b.yaw, b.roll, b.size, b.act);
          }
          if (d < 60 && random() < dt * 0.05) calls.push({ kind: "honk", soft: true, x: c.x, y: c.y, z: c.z });
        }
        // The skein's round takes in the lake and the forest's edge.
        if (day.value > 0.3) {
          const place = (u) => [-120 + 420 * cos(u), 330 + 330 * sin(u * 1.0) + 60 * sin(u * 2)];
          const u = t * 0.031;
          for (const b of skein) {
            const v = u - b.row * 0.0058, [x, z] = place(v), [x1, z1] = place(v + 0.004), yaw = atan2(x1 - x, z1 - z), off = b.side * b.row * 1.75;
            b.at.set(x + cos(yaw) * off, 62 + 5 * sin(u * 3) + 0.5 * sin(t * 0.7 + b.k), z - sin(yaw) * off);
            play(b.act, "Fly", dt, 1.25 + 0.1 * sin(b.k));
            birds.put(b.at, 0, yaw, -0.12, b.size, b.act);
          }
          if ((honk -= dt) < 0) { honk = between(3, 8); calls.push({ kind: "honk", far: true, x: skein[0].at.x, y: skein[0].at.y, z: skein[0].at.z }); }
        }
      }
      birds.done();
    },
  };
}
