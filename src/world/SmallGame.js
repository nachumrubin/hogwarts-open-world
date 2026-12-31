// Rabbits in the clearings and along the wood's edge, and monarch butterflies
// wherever the sun reaches the flowers.
import * as T from "three";
import { yearly } from "../season";
import { alarms } from "../alarms";
import { struck } from "../player/glim";
import { clock, day, detail } from "../kit";
import { height, path, rand, range, seeded } from "../land";
import { clearing } from "../refuges";
import { nearTree, reserved } from "./WorldPopulator";
import { cleared } from "./SanctuaryLand";
import { den } from "./HollowLand";
import { trails, waterLevelAt } from "./layout";
import { lawns } from "./Thicket";
import { scorched } from "./Lair";
import { bog, canopy, glades, wood } from "./WoodLand";
import { flock, acting, play } from "./Flock";

const { PI, sin, cos, hypot, atan2, min, max, abs, exp, random, floor } = Math;
const between = (a, b) => a + (b - a) * random(), clamp = (x, a, b) => min(b, max(a, x));
const angle = (a) => atan2(sin(a), cos(a));
const steep = (x, z) => hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3;
const dry = (x, z) => height(x, z) > max(0.8, waterLevelAt(x, z) + 0.4);

export function smallGame() {
  const rabbits = flock("rabbit", { room: 26, near: [7, 20], far: 78, shadow: true, dark: 1,
    // Paler than life, with a soft edge of light, so they stand out on the forest floor.
    fragment: "diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.8))*vec3(1.6,1.45,1.25);",
    glow: "totalEmissiveRadiance+=diffuseColor.rgb*(.05+.22*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.));" });
  const monarchs = flock("butterfly", { room: 64, near: [4.5], far: 48, dark: 0.9, material: { roughness: 0.7 },
    // Sunlight comes through the wings.
    glow: "totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.4)*.4*daylight;", fragment: "diffuseColor.rgb*=1.35;" });
  // Warrens lie a stone's throw from the trails, where the trees thin out.
  const warrens = seeded(31313, () => {
    const list = [];
    for (let n = 0; n < 9000 && list.length < 48; n++) {
      const trail = trails[floor(rand() * trails.length)], i = 1 + floor(rand() * (trail.length - 1)), k = rand(), a = range(0, 2 * PI), r = range(4.5, 11);
      const x = trail[i - 1][0] + (trail[i][0] - trail[i - 1][0]) * k + cos(a) * r, z = trail[i - 1][1] + (trail[i][1] - trail[i - 1][1]) * k + sin(a) * r, members = 3 + floor(rand() * 4);
      if (bog(x, z) > 0.3 || path(x, z) < 3.6 || steep(x, z) > 0.3 || !dry(x, z)) continue;
      if (reserved(x, z) || clearing(x, z) || cleared(x, z) || scorched(x, z, 30) || hypot(x - den.x, z - den.z) < 130) continue;
      if (nearTree(x, z, (t, q) => q < (t.r + 1.2) ** 2) || list.some((w) => hypot(w.x - x, w.z - z) < 48)) continue;
      list.push({ x, z, members, until: 0 });
    }
    return list;
  });
  lawns.push(...warrens);
  const colony = [];
  function wake(w) {
    w.up = true;
    for (let i = 0; i < w.members && colony.length < 24; i++) {
      const a = random() * 2 * PI, r = between(0.6, 3.6);
      const x = w.x + cos(a) * r, z = w.z + sin(a) * r;
      if (blocked(x, z)) continue;
      colony.push({ w, x, z, yaw: random() * 6.28, speed: 0, act: acting("Idle", random() * 9), size: random() < 0.22 ? between(0.95, 1.1) : between(1.4, 1.65), mood: "graze", until: between(1, 8), at: new T.Vector3(), pitch: 0, lag: random() * 0.5 });
    }
  }
  const blocked = (x, z) => !dry(x, z) || steep(x, z) > 0.75 || nearTree(x, z, (t, q) => q < (t.r + 0.3) ** 2);
  function warren(dt, p, speed) {
    for (const w of warrens) {
      const d = hypot(w.x - p.x, w.z - p.z);
      if (!w.up && d < 72 && (d > 34 || clock.value < 3) && clock.value > w.until) wake(w);
      else if (w.up && d > 86) { w.up = false; for (let i = colony.length; i--;) if (colony[i].w === w) colony.splice(i, 1); }
    }
    for (let i = colony.length; i--;) {
      const b = colony[i], dx = b.x - p.x, dz = b.z - p.z, d = hypot(dx, dz), low = p.y - height(p.x, p.z) < 9;
      const fright = !low ? 0 : max(speed > 4 ? 13 : speed > 0.6 ? 7.5 : 3.2, alarms.light * (15 - 6 * day.value), clock.value - struck.t < 0.6 && hypot(struck.x - b.x, struck.z - b.z) < 14 ? 60 : 0);
      b.until -= dt;
      if (b.mood !== "bolt" && d < fright) {
        if ((b.lag -= dt) < 0) Object.assign(b, { mood: "bolt", until: between(2.4, 4), jink: 0, turn: 0, lag: random() * 0.5 });
      } else if (b.mood === "graze" && d < fright * 1.9 && low) Object.assign(b, { mood: "still", until: between(1.5, 3) });
      let want = 0, aim = b.yaw;
      if (b.mood === "bolt") {
        // Away, with sudden turns, until well clear.
        if ((b.jink -= dt) < 0) { b.jink = between(0.35, 0.8); b.turn = between(-0.85, 0.85); }
        want = 6.2;
        aim = atan2(dx, dz) + b.turn;
        if (b.until < 0 && d > 16) Object.assign(b, { mood: "graze", until: between(4, 9) });
      } else if (b.mood === "hop") {
        want = 0.75;
        aim = b.aim;
        if (b.until < 0) Object.assign(b, { mood: "graze", until: between(4, 13) });
      } else if (b.until < 0) {
        const home = hypot(b.x - b.w.x, b.z - b.w.z);
        Object.assign(b, { mood: "hop", until: between(0.9, 2.6), aim: home > 6 ? atan2(b.w.x - b.x, b.w.z - b.z) + between(-0.4, 0.4) : random() * 6.28 });
      }
      if (want) {
        const reach = b.mood === "bolt" ? 1.4 : 0.6;
        for (const t of [0, 0.6, -0.6, 1.2, -1.2, 2, -2, PI]) if (!blocked(b.x + sin(aim + t) * reach, b.z + cos(aim + t) * reach)) { aim += t; break; }
        b.yaw += angle(aim - b.yaw) * (1 - exp(-dt * 9));
      }
      b.speed += clamp(want - b.speed, -dt * 14, dt * 16);
      const x = b.x + sin(b.yaw) * b.speed * dt, z = b.z + cos(b.yaw) * b.speed * dt;
      if (!blocked(x, z)) { b.x = x; b.z = z; }
      const h = height(b.x, b.z), rise = height(b.x + sin(b.yaw) * 0.25, b.z + cos(b.yaw) * 0.25) - height(b.x - sin(b.yaw) * 0.25, b.z - cos(b.yaw) * 0.25);
      b.pitch += (-atan2(rise, 0.5) - b.pitch) * min(1, dt * 9);
      if (b.speed > 0.15) play(b.act, "Hop", dt, clamp(0.75 + b.speed * 0.36, 0.8, 3), 0.12);
      else play(b.act, "Idle", dt, b.mood === "still" ? 0.06 : 1, 0.25);
      rabbits.put(b.at.set(b.x, h, b.z), b.pitch, b.yaw, 0, b.size, b.act);
    }
  }

  // Butterflies keep to open, sunny ground. A few always drift near the visitor.
  const flies = Array.from({ length: 24 }, (_, i) => ({ at: new T.Vector3(0, -99, 0), yaw: 0, sit: 0, to: null, act: acting("Fly", random()), k: i * 1.7, size: between(1.25, 1.7), out: false }));
  const sunny = (x, z) => canopy(x, z) < 0.42 && bog(x, z) < 0.3 && dry(x, z) && height(x, z) < 95 && !reserved(x, z) && !scorched(x, z, 4) && !clearing(x, z);
  let flutter = 0;
  function drift(dt, p, speed) {
    // Not in the snow, and not in a town: London and the Alley also lie so far out that anything so small is drawn crumpled.
    const t = clock.value, warm = day.value > 0.3 && p.weather !== "Rain" && yearly.value.x < 0.5 && p.z < 1300, few = detail.value === "Performance" ? 10 : 24, over = p.y - height(p.x, p.z);
    flutter = min(1, flutter + dt);
    flies.forEach((f, i) => {
      if (!f.out) {
        if (!warm || i >= few || over > 25 || random() > dt * 1.4 + (t < 3 ? 1 : 0)) return;
        const a = random() * 6.28, d = between(9, 26), x = p.x + sin(a) * d, z = p.z + cos(a) * d;
        // Thick on the glades' flowers, sparse on the open hills.
        if (!sunny(x, z) || random() > 0.45 + glades(x, z)) return;
        Object.assign(f, { out: true, sit: between(0, 6), to: null });
        f.at.set(x, height(x, z) + 0.4, z);
      }
      const d = hypot(f.at.x - p.x, f.at.z - p.z);
      if (d > 34 || !warm) { f.out = false; return; }
      wing(f, dt, t, d < 1.7 && speed > 0.4, () => {
        for (let k = 0; k < 8; k++) { const x = f.at.x + between(-7, 7), z = f.at.z + between(-7, 7); if (sunny(x, z)) return [x, z]; }
        return [f.at.x + between(-2, 2), f.at.z + between(-2, 2)];
      });
      monarchs.put(f.at, f.pitch, f.yaw, 0, f.size, f.act);
    });
  }
  // One butterfly's flight. The sanctuary's own use it too.
  function wing(f, dt, t, startled, choose) {
    if (f.sit > 0) {
      f.sit = startled ? 0 : f.sit - dt;
      if (f.sit <= 0) f.to = null;
    } else {
      f.to ??= choose();
      const want = atan2(f.to[0] - f.at.x, f.to[1] - f.at.z) + 1.1 * sin(t * 2.3 + f.k);
      f.yaw += angle(want - f.yaw) * min(1, dt * 4);
      f.at.x += sin(f.yaw) * dt * 1.25;
      f.at.z += cos(f.yaw) * dt * 1.25;
      if (hypot(f.to[0] - f.at.x, f.to[1] - f.at.z) < 0.5) { f.sit = between(2, 9); f.to = null; }
    }
    const rest = f.sit > 0, base = height(f.at.x, f.at.z) + (rest ? 0.3 : 0.85 + 0.45 * sin(t * 1.3 + f.k) + 0.14 * sin(t * 7 + f.k));
    f.at.y += (base - f.at.y) * min(1, dt * 3.5);
    f.pitch = rest ? 0 : -0.3;
    play(f.act, rest ? "Rest" : "Fly", dt, rest ? 1 : 1.5, 0.18);
  }
  return {
    warrens, colony, flies, rabbits, monarchs, wing,
    begin() { rabbits.clear(); monarchs.clear(); },
    update(dt, p, speed) {
      dt = min(dt, 0.06);
      const live = p.y > -1;
      if (live && rabbits.wake()) warren(dt, p, speed);
      if (live && monarchs.wake()) drift(dt, p, speed);
      rabbits.done();
      monarchs.done();
    },
  };
}
