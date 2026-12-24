// The sanctuary's unicorn family. Each animal has its own errand, follows the
// herd's shared rhythm through the day, and weighs up the player as a wild
// animal would: noise and speed unsettle it, stillness earns its trust.
import * as T from "three";
import { scene } from "../kit";
import { height } from "../land";
import { creature, paceLength } from "../creatures";
import { group } from "../sculpt";
import { beds, elder, giant, alongGiant, hollow, meadow, pool, shore, smooth } from "./SanctuaryLand";
import { obstacles } from "./Sanctuary";

const { PI, sin, cos, hypot, abs, atan2, max, min, sqrt, random } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = T.MathUtils.lerp;
const between = (a, b) => a + (b - a) * random();
const pick = (list) => list[Math.floor(random() * list.length)];
const angle = (a) => atan2(sin(a), cos(a));

// Foals are born gold, turn silver in their second year and white when grown.
const family = [
  { name: "mare", scale: 1, tint: 0xfdfdf8, offset: 0.1 },
  { name: "foal", scale: 0.56, tint: 0xffcf86, offset: 1.1,
    build: { Head: 1.14, Horn: 0.3, Mane0: 0.5, Mane1: 0.5, Mane2: 0.5, Mane3: 0.5, Forelock: 0.55, Tail1: 0.72 } },
  { name: "stallion", scale: 1.1, tint: 0xfcfdfa, offset: 2.3 },
  { name: "aunt", scale: 0.95, tint: 0xfbf4e6, offset: 3.4 },
  { name: "yearling", scale: 0.8, tint: 0xe0e5ee, offset: 4.2,
    build: { Head: 1.05, Horn: 0.7, Mane0: 0.75, Mane1: 0.75, Mane2: 0.75, Mane3: 0.75, Tail1: 0.88 } },
];
const pastures = [[590, -146], [582, -140], [600, -151], [573, -147], [593, -163], [580, -132], [606, -146]];
const lookouts = [[607, -154], [574, -139], [588, -131], [595, -168]];
const drinking = [0.05, 0.42, 0.8, 1.18, 1.55].map((a) => {
  // Step out from the middle until the water ends, then stand a neck's length back.
  let r = 5;
  while (shore(pool.x + r * cos(a), pool.z + r * sin(a)) < 1.0) r += 0.1;
  r += 0.95;
  const x = pool.x + r * cos(a), z = pool.z + r * sin(a);
  return [x, z, atan2(pool.x - x, pool.z - z)];
});
const refuges = [[571, -141], [582, -127], [612, -139], [603, -127], [597, -171], [566, -152]];

export function herd() {
  const root = group(scene);
  root.name = "Sanctuary herd";
  const animals = family.map((kind, i) => {
    const actor = creature(root, "unicorn", kind.scale, kind.offset);
    actor.tint = kind.tint;
    actor.build = kind.build;
    actor.range = 185;
    actor.radius = 11;
    actor.root.rotation.order = "YXZ";
    const [x, z] = pastures[i % 2 ? 1 : 0];
    return { ...kind, actor, x: x + cos(i * 2.4) * 3.2, z: z + sin(i * 2.4) * 3.2, yaw: i * 1.7,
      speed: 0, goal: null, face: null, rest: "Graze", until: 0, act: 0, bias: i % 2 ? 1 : -1, stuck: 0 };
  });
  const [mare, foal, stallion, aunt, yearling] = animals;
  const mood = { trust: 0, unease: 0, notice: 0, known: 0, activity: "graze", until: 0, offer: -100, still: 0 };
  let where = pastures[0], time = 0, alarm = 0, game = null, lastOffer = null;

  function blocked(a, x, z, wading) {
    if (meadow(x, z) > 1.02) return true;
    if (!wading && shore(x, z) < 1.12) return true;
    for (const [u, v, r] of obstacles) if ((u - x) ** 2 + (v - z) ** 2 < (r + 0.55 * a.scale) ** 2) return true;
    const [t, s] = alongGiant(x, z);
    if (t > -0.1 && t < 1.08 && abs(s) < giant.radius + 0.7) return true;
    for (const b of animals) {
      if (b === a) continue;
      const gap = (b === mare && a === foal) || (a === mare && b === foal) ? 0.65 : 1.15 * (a.scale + b.scale) * 0.5 + 0.2;
      if ((b.x - x) ** 2 + (b.z - z) ** 2 < gap * gap) return true;
    }
    return false;
  }
  function walk(a, dt, pace) {
    let aim = a.face ?? a.yaw, want = 0;
    if (a.goal) {
      const dx = a.goal[0] - a.x, dz = a.goal[1] - a.z, d = hypot(dx, dz);
      // Give up on a spot that someone else has taken rather than circle it.
      if (a.goal !== a.aimed) { a.aimed = a.goal; a.best = d; a.stall = 0; }
      else if (d < a.best - 0.2) { a.best = d; a.stall = 0; }
      else if ((a.stall += dt) > 3.5) { a.goal = null; a.linger = 0; a.act = time + between(3, 9); return walk(a, dt, pace); }
      if (d < (pace > 2 ? 0.7 : 0.22)) {
        a.goal = null;
        if (a.linger) a.act = time + a.linger;
        a.linger = 0;
      } else {
        const direct = atan2(dx, dz), wading = a.goal[3];
        // Look ahead and bend round whatever is in the way.
        aim = null;
        for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.25, -1.25, 1.75, -1.75, 2.4, -2.4]) {
          const h = direct + turn * a.bias, reach = min(d, 1.1 + pace * 0.45);
          if (blocked(a, a.x + sin(h) * 0.55, a.z + cos(h) * 0.55, wading)) continue;
          if (reach > 0.6 && blocked(a, a.x + sin(h) * reach, a.z + cos(h) * reach, wading)) continue;
          aim = h;
          break;
        }
        if (aim === null) {
          a.stuck += dt;
          aim = a.yaw;
          if (a.stuck > 1.6) { a.goal = null; a.stuck = 0; a.bias *= -1; }
        } else {
          a.stuck = max(0, a.stuck - dt);
          want = min(pace, 0.35 + d * 1.1);
        }
      }
    }
    const off = angle(aim - a.yaw);
    // Turn on the haunches when standing, sweep wider at speed.
    const rate = a.goal ? 2.3 : 1.35;
    if (abs(off) > 0.03) a.yaw += clamp(off * 3, -rate, rate) * dt;
    want *= max(0, cos(off));
    a.speed += clamp(want - a.speed, -dt * 4.5, dt * (pace > 4 ? 4 : 2));
    if (a.speed > 0.02) {
      const x = a.x + sin(a.yaw) * a.speed * dt, z = a.z + cos(a.yaw) * a.speed * dt;
      if (blocked(a, x, z, a.goal?.[3])) {
        a.speed *= 0.4;
        a.stuck += dt;
        // Never trap an animal that something has crowded. Let it back out.
        if (!blocked(a, a.x, a.z, a.goal?.[3])) return;
      }
      a.x = x;
      a.z = z;
    }
    return off;
  }
  function pose(a, dt, off = 0) {
    const { actor } = a, body = actor.root, reach = 0.75 * a.scale;
    const front = height(a.x + sin(a.yaw) * reach, a.z + cos(a.yaw) * reach);
    const back = height(a.x - sin(a.yaw) * reach, a.z - cos(a.yaw) * reach);
    body.position.set(a.x, (front + back) / 2, a.z);
    body.rotation.y = a.yaw;
    const pitch = -atan2(front - back, 2 * reach);
    body.rotation.x += (pitch - body.rotation.x) * min(1, dt * 5);
    if (a.bed) {
      // Lying down, or on the way. Foals and yearlings are quicker about it.
      const clip = a.bed === "lie" ? "Lie" : a.bed === "down" ? "Down" : "Up";
      actor.pose(clip, 1, a.bed === "lie" ? null : a.bedTime);
      return;
    }
    if (a.speed > 0.1 || (abs(off) > 0.3 && !a.goal)) {
      const size = sqrt(a.scale), clip = a.speed > 3.6 * size && actor.actions?.Gallop ? "Gallop" : a.speed > 1.7 && actor.actions?.Trot ? "Trot" : "Walk";
      const length = actor.actions?.[clip]?.getClip().duration ?? 1.49;
      actor.pose(clip, clamp((max(a.speed, 0.45) * length) / (paceLength("unicorn", clip) * a.scale), 0.42, 2.1));
    } else actor.pose(a.rest === "Lie" ? "Idle" : a.rest, a.slow ?? 1);
  }

  // Down on the grass and up again. Returns true while the animal cannot walk.
  function settle(a, dt, off) {
    const clips = a.actor.actions, wants = a.rest === "Lie" && !a.goal && !a.fright;
    if (!a.bed) {
      if (!wants || !clips?.Down || a.speed > 0.05 || abs(off) > 0.12) return false;
      // Room to stretch out: step clear of anyone already lying close by.
      const beside = animals.find((b) => b !== a && b.bed && hypot(b.x - a.x, b.z - a.z) < ((a === foal && b === mare) ? 1.25 : 1.15 * (a.scale + b.scale)));
      if (beside) {
        const away = atan2(a.x - beside.x, a.z - beside.z), turn = [0, 0.6, -0.6, 1.2, -1.2].find((k) => !blocked(a, a.x + sin(away + k) * 1.3, a.z + cos(away + k) * 1.3));
        if (turn !== undefined) { a.goal = [a.x + sin(away + turn) * 1.3, a.z + cos(away + turn) * 1.3]; a.linger = max(20, a.act - time); }
        else a.rest = "Idle";
        return false;
      }
      a.bed = "down";
      a.bedTime = 0;
    }
    const length = (name) => clips[name].getClip().duration;
    if (a.bed === "down") {
      if ((a.bedTime += dt / sqrt(a.scale)) > length("Down") - 0.05) a.bed = "lie";
    } else if (a.bed === "lie") {
      if (!wants) { a.bed = "up"; a.bedTime = 0; }
    } else if ((a.bedTime += (dt * (a.fright ? 1.9 : 1)) / sqrt(a.scale)) > length("Up") - 0.05) a.bed = "";
    a.speed = 0;
    return true;
  }

  // What the herd is doing. The lead mare decides and the others drift after her.
  function choose(p) {
    const night = p.hour > 21.5 || p.hour < 4.8, wet = p.weather === "Rain";
    const noon = p.hour > 11.5 && p.hour < 14.5, r = random();
    const before = mood.activity;
    mood.activity = night ? (r < 0.88 ? "rest" : "graze")
      : wet ? (r < 0.75 ? "rest" : "graze")
        : r < (noon ? 0.34 : 0.26) ? "drink" : r < (noon ? 0.62 : 0.36) ? "rest" : "graze";
    if (mood.activity === before && before !== "graze") mood.activity = night || wet ? "rest" : "graze";
    for (const a of animals) a.lies = random() < (night ? 0.92 : 0.45);
    mood.until = time + (mood.activity === "drink" ? between(55, 75) : between(130, 230)) * (night ? 2 : 1);
    // Fresh grass is never far off. They drift to it rather than cross the meadow.
    const open = pastures.filter(([x, z]) => hypot(x - mare.x, z - mare.z) < 16);
    where = pick(open.length ? open : pastures);
    for (const a of animals) a.act = time + between(0, a === mare ? 0.5 : 9);
    game = null;
  }
  function errand(a) {
    const i = animals.indexOf(a);
    a.face = null;
    a.slow = 1;
    if (a === stallion && random() < (mood.activity === "rest" && a.lies ? 0.12 : 0.55)) {
      // The stallion keeps watch from the edges between short grazes.
      const [x, z] = lookouts[Math.floor(random() * lookouts.length)];
      a.goal = [x + between(-1, 1), z + between(-1, 1)];
      a.face = atan2(x - hollow.x, z - hollow.z) + between(-0.6, 0.6);
      a.rest = random() < 0.5 ? "Listen" : "Idle";
      a.act = time + between(14, 26);
    } else if (mood.activity === "drink") {
      const [x, z, face] = drinking[(i * 2 + 1) % drinking.length];
      if (hypot(a.x - x, a.z - z) > 0.9) {
        a.goal = [x, z, 0, true];
        a.rest = "Graze";
      } else a.rest = random() < 0.66 ? "Graze" : "Idle";
      a.face = face;
      a.act = time + between(8, 15);
    } else if (mood.activity === "rest") {
      // Its own bed, or the nearest with room round it. Close by is good enough.
      const taken = ([x, z]) => animals.some((b) => b !== a && b !== foal && b.bed && hypot(b.x - x, b.z - z) < 1.3 * (a.scale + b.scale));
      const own = beds[i % beds.length], [x, z] = taken(own) ? beds.filter((b) => !taken(b)).sort((b, c) => hypot(b[0] - a.x, b[1] - a.z) - hypot(c[0] - a.x, c[1] - a.z))[0] ?? own : own;
      if (hypot(a.x - x, a.z - z) > (a.lies ? 3.4 : 1.4)) a.goal = [x, z];
      a.face = atan2(hollow.x - elder.x, hollow.z - elder.z) + (i - 2) * 0.7;
      a.rest = a.lies ? "Lie" : "Idle";
      a.slow = 0.55;
      a.act = time + (a.lies ? between(45, 110) : between(16, 34));
    } else {
      // Graze in slow steps, heads down, with a glance up now and then.
      const far = hypot(a.x - where[0], a.z - where[1]) > 7.5, t = i * 1.257 + random();
      if (far) a.goal = [where[0] + cos(t) * 4.2, where[1] + sin(t) * 4.2];
      else if (random() < 0.62) {
        const h = a.yaw + between(-0.8, 0.8), s = between(0.9, 2.6);
        a.goal = [a.x + sin(h) * s, a.z + cos(h) * s];
      }
      a.rest = random() < 0.74 ? "Graze" : random() < 0.75 ? "Idle" : "Listen";
      a.act = time + between(7, 18);
    }
    // Time on the spot starts on arrival, not on setting out.
    if (a.goal) {
      a.linger = a.act - time;
      a.act = time;
    }
  }
  function mind(dt, p, d) {
    // The foal belongs at its mother's side, except when there is a game on.
    const calm = mood.unease < 0.2;
    if (game && (!calm || time > game.end)) {
      game = null;
      foal.act = yearling.act = 0;
    }
    if (!game && calm && time > mood.known && ["graze", "rest"].includes(mood.activity) && p.hour > 5.5 && p.hour < 20.5
      && p.weather !== "Rain" && random() < dt / 24) {
      const c = [588 + between(-3, 3), -148 + between(-3, 3)];
      game = { x: c[0], z: c[1], r: between(5, 7.5), way: random() < 0.5 ? 1 : -1, end: time + between(11, 18),
        chase: random() < 0.6 && hypot(yearling.x - c[0], yearling.z - c[1]) < 16 };
    }
    for (const a of animals) {
      if (game && (a === foal || (a === yearling && game.chase))) {
        const lead = a === foal ? 0.85 : 0.6;
        const t = atan2(a.z - game.z, a.x - game.x) + game.way * lead, r = game.r * (1 + 0.24 * sin(time * 0.7 + a.offset));
        a.goal = [game.x + cos(t) * r, game.z + sin(t) * r];
        a.face = null;
        // Pull up short every few seconds, as young animals do.
        a.pace = sin(time * 1.1 + a.offset) > -0.72 ? 3.5 * sqrt(a.scale + 0.2) : 0.3;
        a.rest = "Listen";
        continue;
      }
      a.pace = 0.78;
      if (a === foal) {
        const side = mare.yaw + PI / 2, x = mare.x + sin(side) * 0.95 - sin(mare.yaw) * 0.25, z = mare.z + cos(side) * 0.95 - cos(mare.yaw) * 0.25;
        const gap = hypot(a.x - x, a.z - z);
        if (mare.bed === "lie" || a.bed) {
          // It lies down beside her, once she is settled.
          const bx = mare.x + sin(side) * 1.55, bz = mare.z + cos(side) * 1.55, far = hypot(a.x - bx, a.z - bz);
          a.pace = 0.8;
          a.face = mare.yaw + 0.25;
          a.rest = mare.bed === "lie" ? "Lie" : "Idle";
          if (far > (a.bed ? 3 : 0.5)) a.goal = [bx, bz];
        } else if (gap > (a.goal ? 0.6 : 1.7)) {
          a.goal = [x, z];
          a.pace = gap > 6 ? 2.4 : gap > 2 ? 1.25 : 0.8;
          a.face = mare.yaw + (sin(time * 0.05) > 0.2 ? PI : 0.15);
        } else if (time > a.act) {
          a.rest = mare.rest === "Graze" && random() < 0.6 ? "Graze" : random() < 0.7 ? "Idle" : "Listen";
          a.act = time + between(5, 12);
        }
        continue;
      }
      if (!a.goal && time > a.act) errand(a);
    }
    // Now and then the whole herd stops to listen, player or not.
    if (time > alarm && calm) {
      alarm = time + between(38, 75);
      mood.notice = max(mood.notice, time + between(2.2, 3.6));
      mood.toward = random() < 0.6 ? between(0, 2 * PI) : null;
    }
    if (d > 60) mood.toward ??= 0;
  }
  function respond(dt, p, speed) {
    const near = min(...animals.map((a) => hypot(a.x - p.x, a.z - p.z)));
    const above = p.fly ? max(0, p.y - height(p.x, p.z)) : 0;
    const inside = meadow(p.x, p.z) < 1.35;
    // What the herd makes of it: a broom overhead or a runner is alarming.
    let threat = 0;
    if (p.fly && above < 45 && near < 42) threat = 0.34 * (1 - above / 55) * (0.5 + min(1, speed / 24));
    else if (!p.fly && near < 30 && speed > 5) threat = 0.55 * (1 - near / 38);
    else if (!p.fly && near < 5.5 && speed > 1.6) threat = 0.3 * (1 - mood.trust);
    mood.unease = clamp(mood.unease + dt * (threat ? threat * (1 - 0.35 * mood.trust) : -0.075));
    mood.still = !p.fly && speed < 0.35 ? mood.still + dt : 0;
    if (!p.fly && near < 34 && inside && mood.unease < 0.15 && speed < 2)
      mood.trust = clamp(mood.trust + dt * (mood.still > 2 ? 0.026 : 0.007));
    else if (threat) mood.trust = clamp(mood.trust - dt * threat * 0.5);
    else if (near > 60) mood.trust = clamp(mood.trust - dt * 0.002);
    // First sight of a visitor brings every head up.
    if (!p.fly && near < 27 && inside && time > mood.known) {
      mood.notice = time + lerp(4.2, 1.6, mood.trust);
      mood.toward = null;
    }
    if (near < 40) mood.known = time + 25;
    return near;
  }
  function flee(p) {
    const [x, z] = refuges.reduce((best, r) => {
      const score = ([u, v]) => hypot(u - p.x, v - p.z) - 0.45 * hypot(u - mare.x, v - mare.z);
      return score(r) > score(best) ? r : best;
    });
    animals.forEach((a, i) => {
      const t = i * 1.4, guard = a === stallion;
      // The stallion stops between the visitor and the rest.
      const u = guard ? lerp(x, p.x, 0.22) : x + cos(t) * 2.4, v = guard ? lerp(z, p.z, 0.22) : z + sin(t) * 2.4;
      if (hypot(a.x - u, a.z - v) > 2.6) a.goal = [u, v];
      else a.goal = null;
      a.pace = a === foal ? 4.7 : 5.8;
      a.face = atan2(p.x - a.x, p.z - a.z);
      a.rest = "Listen";
      a.act = time + between(5, 9);
    });
    mood.until = time + 12;
    game = null;
  }
  function greet(p) {
    // Trust brings the curious foal first, and later the mare herself.
    const offered = time - mood.offer < 9;
    if (!offered && (mood.still < 3 || mood.trust < 0.55 || mood.unease > 0.05)) return null;
    const guest = offered ? lastOffer : mood.trust > 0.86 && time % 52 > 24 ? mare : foal;
    if (!guest || hypot(guest.x - p.x, guest.z - p.z) > 26) return null;
    const dx = guest.x - p.x, dz = guest.z - p.z, d = hypot(dx, dz) || 1;
    // The foal's nerve comes and goes.
    const shy = guest === foal && !offered ? 2.7 + 1.2 * sin(time * 0.21) + 1.6 * (1 - mood.trust) : 2.5;
    const gap = offered ? 1.35 + 0.35 * guest.scale : shy;
    guest.face = atan2(-dx, -dz);
    guest.goal = abs(d - gap) > 0.35 ? [p.x + (dx / d) * gap, p.z + (dz / d) * gap] : null;
    guest.pace = d < gap ? 0.6 : 0.7;
    guest.rest = offered && d < gap + 0.6 ? "Graze" : sin(time * 0.4) > 0.55 ? "Idle" : "Listen";
    guest.act = time + 3;
    if (guest === foal) game = null;
    return guest;
  }
  function update(dt, p, speed) {
    const d = hypot(p.x - hollow.x, p.z - hollow.z);
    root.visible = d < 200;
    if (!root.visible) return "";
    dt = min(dt, 0.1);
    time += dt;
    if (time > mood.until) choose(p);
    const near = respond(dt, p, speed), attentive = time < mood.notice;
    let guest = null;
    if (mood.unease > 0.55) flee(p);
    else {
      mind(dt, p, d);
      guest = greet(p);
      for (const a of animals) {
        if (a === guest || p.fly) continue;
        const dx = a.x - p.x, dz = a.z - p.z, r = hypot(dx, dz) || 1;
        const space = lerp(a === foal ? 13 : a === stallion ? 8 : 10, 3.2, mood.trust);
        if (r > space) continue;
        // Give ground at a walk, on whichever side is open.
        const turn = [0, 0.7, -0.7, 1.3, -1.3].find((t) => {
          const h = atan2(dx, dz) + t;
          return !blocked(a, a.x + sin(h) * 3, a.z + cos(h) * 3);
        });
        if (turn === undefined) continue;
        const h = atan2(dx, dz) + turn;
        a.goal = [a.x + sin(h) * 3.4, a.z + cos(h) * 3.4];
        a.pace = r < space * 0.55 ? 1.9 : 1;
        a.rest = "Listen";
        a.face = atan2(-dx, -dz);
        a.act = time + 4;
      }
    }
    for (const a of animals) {
      a.fright = mood.unease > 0.55;
      const calmStop = attentive && !a.bed && mood.unease < 0.55 && a !== guest && !(game && a !== mare && a !== aunt && a !== stallion);
      if (calmStop && (a.speed > 0.05 || a.rest !== "Listen" || a.goal)) {
        // Hold still, head up, facing the sound.
        a.held ??= a.rest;
        const face = mood.toward ?? atan2(p.x - a.x, p.z - a.z);
        const goal = a.goal;
        a.goal = null;
        const own = a.face;
        a.face = abs(angle(face - a.yaw)) > 0.9 ? face : a.yaw;
        a.rest = "Listen";
        pose(a, dt, walk(a, dt, 0.5));
        a.goal = goal;
        a.face = own;
      } else {
        if (a.held && !attentive) { a.rest = a.held; a.held = undefined; }
        if (a.bed && settle(a, dt, 0)) pose(a, dt);
        else { const off = walk(a, dt, a.pace ?? 0.78); settle(a, dt, off ?? 0); pose(a, dt, off); }
      }
      if (attentive && a.held) continue;
      if (!attentive) a.held = undefined;
    }
    mood.near = near;
    // An outstretched hand is only worth offering to an animal that has come close.
    const close = [mare, foal].find((a) => hypot(a.x - p.x, a.z - p.z) < 4.6);
    mood.close = close;
    return !p.fly && close && mood.trust > 0.55 && mood.unease < 0.1 && time - mood.offer > 14 ? "offer" : "";
  }
  return {
    animals, mood, update,
    offer() {
      lastOffer = mood.close ?? foal;
      mood.offer = time;
      mood.trust = min(1, mood.trust + 0.2);
      return lastOffer;
    },
    // Where the nearest animal is drinking, for ripples on the pool.
    drinkers: () => animals.filter((a) => a.actor.state === "Graze" && shore(a.x + sin(a.yaw) * 1.3 * a.scale, a.z + cos(a.yaw) * 1.3 * a.scale) < 1.04),
    smooth,
  };
}
