// The animals of Hogsmeade: doves that feed in the square and lift to the roofs
// when disturbed, bullfinches on the parapets, cats with errands of their own,
// winter butterflies, and owls carrying the evening post.
import * as T from "three";
import { clock, day, detail, hit, scene } from "../kit";
import { ground } from "../land";
import { creature } from "../creatures";
import { flock, acting, play } from "./Flock";
import { flight, owlFlying, hinge, plumage } from "./Nightlife";
import { apron, brookDistance, centre, inVillage, lamps, lotDistance, lots, square, walk } from "./VillageLand";

const { PI, sin, cos, hypot, atan2, asin, min, max, abs, exp, random, floor } = Math;
const between = (a, b) => a + (b - a) * random(), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), angle = (a) => atan2(sin(a), cos(a));
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), any = (list) => list[floor(random() * list.length)];

// The straight part of each roof ridge, in the model's own metres: two ends and a height.
const RIDGE = {
  narrow_shop: [-2.7, -0.41, 2.7, -0.41, 8.2], tall_townhouse: [0.13, -1.9, 0.13, 2.1, 10.2],
  small_cottage: [-0.02, -1.2, -0.02, 2.2, 5.28], corner_inn: [-0.02, 1.2, -0.02, 2.8, 8.45],
};
const TURN = { tall_townhouse: PI / 2, small_cottage: PI / 2 };
const roofs = lots.filter((l) => RIDGE[l.type]).map((l) => {
  const [ax, az, bx, bz, y] = RIDGE[l.type], front = TURN[l.type] ?? 0, yaw = l.flip && front ? l.yaw - front : l.yaw + front, e = l.flip ? -1 : 1, s = l.size;
  const spot = (x, z) => V(l.x + (x * e * cos(yaw) + z * sin(yaw)) * s, l.y - 0.08 + y * s * l.rise, l.z + (-x * e * sin(yaw) + z * cos(yaw)) * s);
  const a = spot(ax, az), b = spot(bx, bz);
  // Birds on a ridge face to one side of it or the other.
  return { l, a, b, long: a.distanceTo(b), across: atan2(b.x - a.x, b.z - a.z) + PI / 2, top: a.y, r: hypot(l.w, l.d) / 2 };
});
// A flight that climbs, crosses and comes down, or nothing if a house is in the way.
function course(a, b, rise) {
  const top = max(a.y, b.y) + rise, c = new T.CubicBezierCurve3(a.clone(), V(a.x + (b.x - a.x) * 0.2, top, a.z + (b.z - a.z) * 0.2), V(a.x + (b.x - a.x) * 0.72, top, a.z + (b.z - a.z) * 0.72), b.clone()), p = V();
  for (let i = 1; i < 16; i++) {
    c.getPoint(i / 16, p);
    for (const { l, top: roof, r } of roofs) {
      const x = p.x - l.x, z = p.z - l.z;
      if (abs(x) > r || abs(z) > r || p.y > roof + 0.25) continue;
      if (abs(x * cos(l.yaw) - z * sin(l.yaw)) < l.w / 2 && abs(x * sin(l.yaw) + z * cos(l.yaw)) < l.d / 2 && hypot(p.x - a.x, p.z - a.z) > 1.4 && hypot(p.x - b.x, p.z - b.z) > 1.4) return null;
    }
  }
  return { c, long: c.getLength(), u: 0 };
}
const ahead = V();
// Moves a flying thing along its course. True when it has arrived.
function follow(b, dt, pace) {
  const f = b.way, left = (1 - f.u) * f.long;
  f.u = min(1, f.u + (dt * min(pace, 1.6 + f.u * f.long * 2.2, 1.1 + left * 1.5)) / f.long);
  f.c.getPoint(f.u, b.at);
  f.c.getTangent(min(0.995, f.u), ahead);
  const want = atan2(ahead.x, ahead.z), turn = angle(want - b.yaw);
  if (hypot(ahead.x, ahead.z) > 0.2) b.yaw = angle(b.yaw + turn * min(1, dt * 6));
  b.roll += (clamp(-turn, -0.6, 0.6) - b.roll) * min(1, dt * 4);
  b.pitch += ((left < 1.4 ? -0.6 : -asin(clamp(ahead.y, -0.7, 0.7)) * 0.7) - b.pitch) * min(1, dt * 6);
  return f.u >= 1;
}

const coats = { black: [0.05, 0.048, 0.05], ginger: [0.62, 0.27, 0.085], grey: [0.27, 0.27, 0.285], white: [0.82, 0.79, 0.74], brown: [0.3, 0.2, 0.125] };

// tops: walls, barrels and benches where something small could sit: { x, y, z, yaw, kind }.
export function villageLife(tops) {
  const calls = [], say = (kind, at) => calls.push({ kind, x: at.x, y: at.y, z: at.z });
  const place = { vertex: "varying vec3 spot_;\n", rest: "spot_=position;", fragmentHead: "varying vec3 spot_;\n" };

  // ---- Birds --------------------------------------------------------------
  const wings = flock("dove", { ...place, room: 30, near: [9, 26], far: 95, shadow: true, dark: 1,
    // One model, two birds. An untinted one keeps its colours and is a bullfinch.
    fragment: `if(vColor.r<.97&&spot_.y>.05){
        float l_=sqrt(dot(diffuseColor.rgb,vec3(.3,.5,.2)));
        float neck_=smoothstep(.15,.19,spot_.y)*smoothstep(.03,.07,spot_.z);
        float warm_=smoothstep(.03,.2,diffuseColor.r-diffuseColor.b),head_=smoothstep(.232,.242,spot_.y),eye_=smoothstep(.264,.27,spot_.y)*step(.105,spot_.z)*smoothstep(.012,.04,diffuseColor.r-diffuseColor.g);
        // Rosy grey below, dark wing bars and tail, a sheen at the neck, an orange eye.
        diffuseColor.rgb=mix(mix(vec3(.1,.11,.13),vec3(.98),smoothstep(.12,.78,l_)),vec3(.74,.62,.62)*(.55+.7*l_),warm_);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.42,.43)*(.75+.6*l_),neck_*.75*(1.-head_*.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.2,.04)/max(vColor,vec3(.1)),eye_);
      }` });
  // Where each party feeds. Doves on the paving, finches along the walls.
  const parties = [
    { x: square.x + 7.5, z: square.z - 2, r: 3.3, count: 10, dove: true },
    { x: apron.x - 1, z: apron.z + 1.5, r: 4.5, count: 4, dove: true },
    { x: -874, z: -118.5, r: 2.2, count: 4, dove: true },
    { x: -851, z: -20, r: 26, count: 3 }, { x: -812, z: -58, r: 20, count: 3 },
  ];
  const greys = [[0.8, 0.81, 0.84], [0.92, 0.91, 0.89], [0.62, 0.65, 0.7], [0.72, 0.68, 0.66]];
  const free = (x, z, y) => !hit(x, y + 1.7, z, 0.16) && brookDistance(x, z) > 4.2 && lotDistance(x, z) > 0.3;
  function seat(g) {
    // Finches use a wall if there is one near, and keep a little apart.
    if (!g.dove) {
      const near = tops.filter((t) => t.kind !== "bench" && hypot(t.x - g.x, t.z - g.z) < g.r);
      for (let i = 0; i < 12 && near.length; i++) {
        const t = any(near), k = t.kind === "wall" ? between(-1.4, 1.4) : 0, s = V(t.x + cos(t.yaw) * k, t.y + sin(t.roll ?? 0) * k, t.z - sin(t.yaw) * k);
        if (!g.birds.some((b) => b.goal.distanceTo(s) < 0.4)) return s;
      }
    }
    for (let i = 0; i < 20; i++) {
      const a = random() * 2 * PI, q = g.r * Math.sqrt(random()), x = g.x + cos(a) * q, z = g.z + sin(a) * q, y = ground(x, z);
      if (free(x, z, y) && !g.birds.some((b) => hypot(b.goal.x - x, b.goal.z - z) < 0.42)) return V(x, y + 0.01, z);
    }
    return V(g.x, ground(g.x, g.z) + 0.01, g.z);
  }
  let made = false;
  function gather() {
    made = true;
    parties.forEach((g, n) => {
      g.birds = [];
      g.mood = "feed";
      g.until = 0;
      for (let i = 0; i < g.count; i++) {
        const b = { goal: V(9e3), at: V(), yaw: random() * 6.28, pitch: 0, roll: 0, act: acting("Stand", random() * 5), state: "ground", until: random() * 3, wait: 0, aim: 0,
          size: g.dove ? between(0.92, 1.1) : between(0.56, 0.64), tint: g.dove ? new T.Color(...greys[(i + n) % 4]) : undefined };
        b.goal = seat(g);
        b.at.copy(b.goal);
        g.birds.push(b);
      }
      // The nearest roofs, nearest first.
      g.roofs = roofs.map((r) => ({ r, d: hypot(r.l.x - g.x, r.l.z - g.z) })).filter((o) => o.d < 48).sort((a, b) => a.d - b.d).map((o) => o.r);
    });
  }
  // Seen from a roof the whole party sits in a loose row.
  function roost(g, roof, i) {
    const room = max(1, floor(roof.long / 0.38)), k = (((i * 0.38) % (room * 0.38)) + 0.2 + between(-0.06, 0.06)) / roof.long;
    return V().lerpVectors(roof.a, roof.b, clamp(k));
  }
  function scare(g, from) {
    g.mood = "up";
    g.until = clock.value + between(15, 30);
    say("flutter", V(g.x, ground(g.x, g.z) + 1, g.z));
    const order = g.roofs.filter((r) => hypot(r.l.x - from.x, r.l.z - from.z) > 7).slice(0, 6), first = floor(random() * min(3, order.length));
    g.birds.forEach((b, i) => {
      if (b.state === "fly") return;
      b.roof = null;
      for (let k = 0; k < order.length && !b.roof; k++) {
        const roof = order[(first + k) % order.length], to = roost(g, roof, i), way = course(b.at, to, between(1, 2.4));
        if (way) { b.roof = roof; b.next = way; }
      }
      if (b.roof) Object.assign(b, { state: "leaving", wait: 0.08 + 0.55 * random() });
    });
  }
  function birds(dt, p, speed, movers) {
    if (!made) gather();
    const t = clock.value, dark = day.value < 0.22, over = p.y - ground(p.x, p.z);
    for (const g of parties) {
      const far = hypot(p.x - g.x, p.z - g.z);
      if (far > 120) continue;
      const reach = over > 7 ? 0 : speed > 5 ? 5.5 : speed > 0.5 ? 2.9 : 1.1;
      const close = (b) => (hypot(b.at.x - p.x, b.at.z - p.z) < reach ? p : movers.find((c) => hypot(b.at.x - c.at.x, b.at.z - c.at.z) < 1.5)?.at);
      if (g.mood === "feed") {
        let from = null;
        for (const b of g.birds) if (b.state === "ground" && (from ??= close(b))) break;
        if (from || (dark && far > 6)) scare(g, from ?? { x: g.x, z: g.z });
      } else if (t > g.until && !dark && far > g.r + 5 && g.birds.every((b) => b.state !== "fly" && b.state !== "leaving")) {
        g.mood = "feed";
        for (const b of g.birds) b.wait = between(0, 5);
      }
      for (const b of g.birds) {
        b.until -= dt;
        if (b.state === "leaving") {
          if ((b.wait -= dt) < 0) Object.assign(b, { state: "fly", way: b.next, down: g.mood === "feed" });
          else play(b.act, "Stand", dt, 1.6, 0.1);
        }
        if (b.state === "fly") {
          play(b.act, "Fly", dt, 1.25 - 0.5 * clamp(b.pitch * 2), 0.09);
          if (follow(b, dt, 8.5)) Object.assign(b, { state: b.down ? "ground" : "roof", until: between(0.5, 2), aim: b.yaw });
        } else if (b.state === "roof") {
          b.pitch *= exp(-dt * 8); b.roll *= exp(-dt * 8);
          const side = abs(angle(b.roof.across - b.yaw)) < PI / 2 ? 0 : PI;
          b.yaw += angle(b.roof.across + side - b.yaw) * min(1, dt * 4);
          play(b.act, "Stand", dt, dark ? 0.12 : 0.8, 0.15);
          if (g.mood === "feed" && (b.wait -= dt) < 0) {
            // Down again, as soon as there is a clear way to somewhere free.
            b.goal = seat(g);
            b.next = course(b.at, b.goal, between(0.6, 3.5));
            Object.assign(b, b.next ? { state: "leaving", wait: 0.1 } : { wait: between(0.3, 0.9) });
          }
        } else if (b.state === "ground") {
          b.pitch *= exp(-dt * 8); b.roll *= exp(-dt * 8);
          if (b.until < 0) {
            const r = random();
            b.mood = g.dove && r < 0.42 ? "Walk" : r < 0.78 ? "Peck" : "Stand";
            b.until = b.mood === "Walk" ? between(0.8, 2.4) : b.mood === "Peck" ? 1.7 * floor(between(1, 3.99)) : between(1, 3.5);
            const home = hypot(b.at.x - g.x, b.at.z - g.z);
            b.aim = home > g.r ? atan2(g.x - b.at.x, g.z - b.at.z) + between(-0.5, 0.5) : b.yaw + between(-1.5, 1.5);
            if (!g.dove) b.aim = b.yaw + (random() < 0.3 ? PI * 0.8 : 0);
          }
          let step = 0;
          if (b.mood === "Walk") {
            const x = b.at.x + sin(b.yaw) * 0.32 * dt, z = b.at.z + cos(b.yaw) * 0.32 * dt;
            if (free(x + sin(b.yaw) * 0.15, z + cos(b.yaw) * 0.15, b.at.y)) { b.at.x = x; b.at.z = z; b.at.y = ground(x, z) + 0.01; b.goal.copy(b.at); step = 1; }
            else b.aim = b.yaw + 1.6;
          }
          b.yaw += angle(b.aim - b.yaw) * min(1, dt * (step ? 3.5 : 5));
          play(b.act, step ? "Walk" : b.mood === "Peck" ? "Peck" : "Stand", dt, step ? 1.1 : 1, 0.14);
        }
        wings.put(b.at, b.pitch, b.yaw, b.roll, b.size, b.act, b.tint);
      }
      if (g.dove && far < 22 && !dark && (g.coo = (g.coo ?? between(2, 9)) - dt) < 0) { g.coo = between(8, 22); say("coo", any(g.birds).at); }
    }
  }

  // ---- Cats ---------------------------------------------------------------
  const cats = flock("cat", { ...place, room: 8, near: [9, 26], far: 80, shadow: true, dark: 1, material: { roughness: 0.9 },
    fragment: `if(part_<.5){
        float l_=dot(diffuseColor.rgb,vec3(.33)),mid_=step(.1,vColor.g)*step(vColor.g,.6);
        float fur_=clamp(.5+l_*16.,.5,1.35);
        // Mackerel stripes and pale paws, for all but the black and the white.
        float band_=sin(spot_.z*92.+3.*sin(spot_.y*30.)+2.*sin(spot_.x*40.));
        fur_*=1.-mid_*.42*smoothstep(.1,.75,band_)*smoothstep(.1,.2,spot_.y);
        vec3 coat_=vec3(fur_);
        float white_=mid_*max(smoothstep(.075,.05,spot_.y),smoothstep(.16,.21,spot_.z+(.2-spot_.y)*.5)*smoothstep(.27,.22,spot_.y)*smoothstep(.05,.03,abs(spot_.x)));
        diffuseColor.rgb=mix(coat_,vec3(.72,.7,.66)*fur_/max(vColor,vec3(.02)),white_);
      }else diffuseColor.rgb*=(part_<1.5?vec3(1.5):vec3(1.))/max(vColor,vec3(.02));`,
    vertex: place.vertex + "varying float part_;\n", rest: place.rest + "part_=part;", fragmentHead: place.fragmentHead + "varying float part_;\n" });
  const nearest = (kind, x, z) => tops.filter((t) => t.kind === kind).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z))[0];
  const strays = [
    ["black", "High Street", 0.42, 0.9, 3], ["ginger", "High Street", 0.08, 0.5, -2.95], ["grey", "Tower Wynd", 0.08, 0.9, -1.5], ["brown", "Cottage Lane", 0.06, 0.9, 1.1],
  ].map(([coat, road, a, b, off], i) => {
    const line = walk(road, a, b, off), at = 0.2 + 0.6 * random();
    return { coat: new T.Color(...coats[coat]), line, i: max(1, floor(at * line.length)), dir: random() < 0.5 ? 1 : -1, at: V(), yaw: 0, pitch: 0, speed: 0, size: between(0.95, 1.1), act: acting("Stand", i), state: "rest", pose: any(["Sit", "Wash", "Loaf"]), until: between(4, 14), trust: 0, sulk: 0, ready: false };
  });
  // Two that have found the best seats in the village and mean to keep them.
  const keepers = [["wall", -851.5, -26, "white", ["Loaf", "Doze", "Sit"]], ["barrel", apron.x, apron.z, "ginger", ["Doze", "Loaf", "Wash"]], ["bench", -884, -101.5, "grey", ["Loaf", "Doze", "Sit"]]].map(([kind, x, z, coat, habits]) => {
    const t = nearest(kind, x, z);
    return t && { coat: new T.Color(...coats[coat]), at: V(t.x, t.y, t.z), yaw: t.yaw + (kind === "barrel" ? 0.7 : kind === "wall" ? PI / 2 : 0), habits, act: acting(habits[0], random() * 4), pose: habits[0], until: between(6, 20), size: kind === "barrel" ? 0.95 : 1.05 };
  }).filter(Boolean);
  const bodies = [...strays, ...keepers];
  let quiet = 6;
  function prowl(dt, p, speed) {
    const near = (c) => hypot(c.at.x - p.x, c.at.z - p.z), low = p.y - ground(p.x, p.z) < 4;
    for (const c of keepers) {
      const d = near(c);
      if (d > 85) continue;
      if ((c.until -= dt) < 0) { c.pose = any(c.habits); c.until = between(9, 26); }
      // A dozing cat wakes and looks up when you come close.
      play(c.act, d < 3 && low && c.pose === "Doze" ? "Loaf" : c.pose, dt, 1, 0.9);
      cats.put(c.at, 0, c.yaw, 0, c.size, c.act, c.coat);
    }
    for (const c of strays) {
      if (!c.ready) { const [x, z] = c.line[c.i]; c.at.set(x, ground(x, z), z); c.ready = true; }
      const d = near(c);
      if (d > 110) continue;
      const dx = c.at.x - p.x, dz = c.at.z - p.z;
      c.until -= dt;
      c.sulk -= dt;
      let want = 0, aim = c.yaw, pose = c.pose;
      const next = () => { const n = c.i + c.dir; if (n < 0 || n >= c.line.length) c.dir = -c.dir; c.i = clamp(c.i + c.dir, 0, c.line.length - 1); };
      if (low && speed > 4 && d < 3.6 && c.state !== "flee") {
        // Runs from anyone who comes at it fast, to the end of the lane that is further off.
        const [x, z] = c.line[clamp(c.i + c.dir, 0, c.line.length - 1)];
        if ((x - c.at.x) * dx + (z - c.at.z) * dz < 0) { c.dir = -c.dir; next(); }
        Object.assign(c, { state: "flee", until: between(2.5, 4), trust: 0, sulk: 25 });
      }
      // Stand still for a moment and a cat may come and see what you want.
      c.trust = low && speed < 0.35 && d < 8 && d > 0.6 ? c.trust + dt : max(0, c.trust - dt * 2);
      if (c.trust > 2.2 && c.sulk < 0 && (c.state === "stroll" || c.state === "rest")) Object.assign(c, { state: "greet", until: 14, met: false });
      if (c.state === "greet") {
        if (d > 9 || speed > 2.5 || c.until < 0) Object.assign(c, { state: "stroll", until: between(8, 16), sulk: between(20, 45) });
        else if (d > (c.met ? 2 : 1.25)) { want = 1; aim = atan2(-dx, -dz); }
        else {
          if (!c.met) { c.met = true; c.until = between(9, 16); say("mew", c.at); }
          c.yaw += angle(atan2(-dx, -dz) - c.yaw) * min(1, dt * 3);
          pose = "Sit";
        }
      }
      if (c.state === "stroll" || c.state === "flee") {
        const [x, z] = c.line[c.i], away = hypot(x - c.at.x, z - c.at.z);
        if (away < 0.7) next();
        aim = atan2(x - c.at.x, z - c.at.z) + (c.state === "stroll" ? 0.25 * sin(clock.value * 0.7 + c.size * 40) * clamp(away - 1) : 0);
        want = c.state === "flee" ? 2.4 : 0.78;
        if (c.until < 0) {
          if (c.state === "flee") c.until = between(5, 9), c.state = "stroll";
          else Object.assign(c, { state: "rest", pose: any(["Stand", "Sit", "Sit", "Wash", "Wash", "Loaf"]), until: between(6, 17) });
        }
      } else if (c.state === "rest" && c.until < 0) {
        Object.assign(c, { state: "stroll", until: between(9, 24) });
        if (random() < 0.3) { c.dir = -c.dir; next(); }
      }
      if (want) {
        // Round whatever stands in the way.
        for (const t of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, PI]) if (free(c.at.x + sin(aim + t) * 0.5, c.at.z + cos(aim + t) * 0.5, c.at.y)) { aim += t; break; }
        c.yaw += angle(aim - c.yaw) * (1 - exp(-dt * 5));
      }
      c.speed += clamp(want - c.speed, -dt * 3.2, dt * 4);
      if (c.speed > 0.02) {
        const x = c.at.x + sin(c.yaw) * c.speed * dt, z = c.at.z + cos(c.yaw) * c.speed * dt;
        if (free(x, z, c.at.y)) { c.at.x = x; c.at.z = z; }
      }
      c.at.y += (ground(c.at.x, c.at.z) - c.at.y) * min(1, dt * 12);
      const u = sin(c.yaw) * 0.22, v = cos(c.yaw) * 0.22, rise = ground(c.at.x + u, c.at.z + v) - ground(c.at.x - u, c.at.z - v);
      c.pitch += (-atan2(clamp(rise, -0.3, 0.3), 0.44) - c.pitch) * min(1, dt * 7);
      // Feet cover the ground they appear to: 0.62 m a stride walking, 0.98 m trotting.
      if (c.speed > 1.35) play(c.act, "Trot", dt, (c.speed * 0.36) / 0.545, 0.2);
      else if (c.speed > 0.12) play(c.act, "Walk", dt, max(0.45, (c.speed * 0.66) / 0.347), 0.3);
      else play(c.act, pose, dt, 1, 0.65);
      cats.put(c.at, c.pitch, c.yaw, 0, c.size, c.act, c.coat);
    }
    if ((quiet -= dt) < 0) { quiet = between(16, 40); const c = bodies.filter((q) => near(q) < 14); if (c.length) say("mew", any(c).at); }
  }

  // ---- Butterflies --------------------------------------------------------
  // Winter ones, pale as frost, with a faint light of their own.
  const frost = flock("butterfly", { key: "frost", room: 18, near: [4.5], far: 46, dark: 1, material: { roughness: 0.6 },
    fragment: "float l_=dot(diffuseColor.rgb,vec3(.35,.5,.15));diffuseColor.rgb=vec3(.22+1.1*sqrt(l_));",
    glow: "totalEmissiveRadiance+=diffuseColor.rgb*mix(.42,.16,daylight);" });
  const tints = [[0.55, 0.78, 1], [0.95, 0.72, 0.32], [0.95, 0.96, 1], [0.72, 0.6, 1]].map((c) => new T.Color(...c));
  const flies = Array.from({ length: 14 }, (_, i) => ({ at: V(), yaw: random() * 6.28, pitch: 0, act: acting("Fly", random()), k: i * 1.7, size: between(1.3, 1.75), tint: tints[i % 4], out: false, sit: 0, to: null }));
  function flutter(dt, p, speed) {
    const t = clock.value, few = detail.value === "Performance" ? 7 : 14, over = p.y - ground(p.x, p.z), night = day.value < 0.3;
    flies.forEach((f, i) => {
      if (!f.out) {
        if (i >= few || over > 18 || p.weather === "Rain" || random() > dt * 1.5) return;
        const a = random() * 6.28, d = between(6, 20), x = p.x + sin(a) * d, z = p.z + cos(a) * d;
        if (!inVillage(x, z) || lotDistance(x, z) < 0.6) return;
        Object.assign(f, { out: true, sit: 0, to: null });
        f.at.set(x, ground(x, z) + 1.6, z);
      }
      const d = hypot(f.at.x - p.x, f.at.z - p.z);
      if (d > 32) { f.out = false; return; }
      if (f.sit > 0) {
        f.sit = d < 1.5 && speed > 0.4 ? 0 : f.sit - dt;
        f.at.y += (f.to.y - f.at.y) * min(1, dt * 5);
        f.pitch = 0;
        play(f.act, "Rest", dt, 1, 0.18);
        if (f.sit <= 0) f.to = null;
      } else {
        if (!f.to) {
          // By day to a wall or barrel, by night round the lanterns.
          const lamp = night && lamps.filter((l) => hypot(l.x - f.at.x, l.z - f.at.z) < 14 && hypot(l.x - p.x, l.z - p.z) < 26), rest = tops.filter((q) => hypot(q.x - f.at.x, q.z - f.at.z) < 11);
          if (lamp?.length) { const l = any(lamp), a = random() * 6.28; f.to = V(l.x + cos(a) * 0.7, l.y + between(2.2, 3.4), l.z + sin(a) * 0.7); f.rests = false; }
          else if (rest.length && random() < 0.5) { const q = any(rest); f.to = V(q.x, q.y + 0.02, q.z); f.rests = true; }
          else for (let k = 0; k < 9; k++) { const x = f.at.x + between(-7, 7), z = f.at.z + between(-7, 7); f.to = V(x, ground(x, z) + between(0.8, 2.1), z); f.rests = false; if (lotDistance(x, z) > 0.5) break; }
        }
        const left = hypot(f.to.x - f.at.x, f.to.z - f.at.z), want = atan2(f.to.x - f.at.x, f.to.z - f.at.z) + 1.1 * sin(t * 2.3 + f.k) * clamp(left);
        f.yaw += angle(want - f.yaw) * min(1, dt * 4.5);
        f.at.x += sin(f.yaw) * dt * 1.2;
        f.at.z += cos(f.yaw) * dt * 1.2;
        const y = max(f.to.y + clamp(left * 0.4) * (0.45 + 0.4 * sin(t * 1.3 + f.k) + 0.12 * sin(t * 7 + f.k)), ground(f.at.x, f.at.z) + 0.4);
        f.at.y += (y - f.at.y) * min(1, dt * 3);
        if (left < 0.3) { if (f.rests) { f.at.x = f.to.x; f.at.z = f.to.z; f.sit = between(3, 10); } else f.to = null; }
        f.pitch = -0.3;
        play(f.act, "Fly", dt, 1.5, 0.18);
      }
      frost.put(f.at, f.pitch, f.yaw, 0, f.size, f.act, f.tint);
    });
  }

  // ---- Owls ---------------------------------------------------------------
  const root = new T.Group();
  root.name = "Hogsmeade owls";
  scene.add(root);
  const gliding = flight(root, owlFlying(), 5, "post owl wings", hinge("0.075", "0.27"),
    plumage("mix(vec3(.2,.155,.105),vec3(.3,.25,.18),.5+.5*sin(skin_.z*62.)*sin(abs(skin_.x)*58.+skin_.z*20.))", "120.", "vec3(.05,.05,.05)"));
  const paper = new T.MeshLambertMaterial({ color: 0xefe2c2 }), wax = new T.MeshLambertMaterial({ color: 0x9c1d1a }), sheet = new T.BoxGeometry(0.3, 0.19, 0.022), blob = new T.CylinderGeometry(0.032, 0.032, 0.034, 10).rotateX(PI / 2);
  const posts = [...lamps.map((l) => ({ at: () => V(l.x, l.y + 2.93, l.z), low: true, x: l.x, z: l.z })), ...roofs.map((r) => ({ at: () => V().lerpVectors(r.a, r.b, between(0.05, 0.95)), across: r.across, x: r.l.x, z: r.l.z }))];
  const owls = [[0xe9e6df, 3], [0xb9a68c, 1.25], [0x8f7c66, 1], [0xc9b79a, 1.6], [0xe9e6df, 3]].map(([tint, pale], i) => {
    const actor = creature(root, "owl", 1.3, i * 1.7), letter = new T.Group();
    Object.assign(actor, { tint, range: 90, radius: 7 });
    actor.root.visible = false;
    letter.add(new T.Mesh(sheet, paper), new T.Mesh(blob, wax));
    letter.visible = false;
    root.add(letter);
    return { actor, letter, pale: new T.Color(pale, pale, pale * 0.98), at: V(), yaw: 0, pitch: 0, roll: 0, state: "off", until: i * 0.4, age: 0, turn: 0, call: between(5, 25), post: null };
  });
  // Somewhere the visitor will see it, that no other owl has taken.
  function choose(o, p, from) {
    const open = posts.filter((q) => { const d = hypot(q.x - p.x, q.z - p.z); return d > 8 && d < 58 && q !== o.post && !owls.some((e) => e.post === q) && (!from || hypot(q.x - from.x, q.z - from.z) > 14); });
    const low = open.filter((q) => q.low);
    for (let i = 0; i < 10 && open.length; i++) {
      const q = random() < 0.6 && low.length ? any(low) : any(open), to = q.at();
      if (!from) return { q, to };
      const way = course(from, to, between(3, 7));
      if (way) return { q, to, way };
    }
  }
  function mail(dt, p, speed) {
    const t = clock.value, dark = day.value < 0.35;
    for (const o of owls) {
      const { actor, letter } = o, dx = p.x - o.at.x, dz = p.z - o.at.z, d = hypot(dx, dz, p.y - o.at.y);
      o.until -= dt;
      if (o.state === "off") {
        actor.root.visible = letter.visible = false;
        actor.root.position.set(p.x, p.y - 30, p.z);
        if (o.until > 0) continue;
        o.until = 2;
        const found = choose(o, p);
        if (!found) continue;
        o.at.copy(found.to);
        Object.assign(o, { state: "sit", post: found.q, yaw: atan2(p.x - found.to.x, p.z - found.to.z), until: between(5, 30) });
        if (found.q.across !== undefined) o.yaw = found.q.across + (abs(angle(found.q.across - o.yaw)) < PI / 2 ? 0 : PI);
      }
      if (hypot(dx, dz) > 95) { o.state = "off"; o.post = null; o.until = between(0.5, 3); continue; }
      if (o.state === "sit") {
        actor.root.visible = true;
        letter.visible = false;
        actor.root.position.copy(o.at);
        actor.root.rotation.y = o.yaw;
        o.turn += clamp((d < 26 ? clamp(angle(atan2(dx, dz) - o.yaw), -2, 2) : 0.9 * sin(t * 0.21 + actor.offset)) - o.turn, -dt * 1.9, dt * 1.9);
        actor.track = o.turn;
        actor.pose(d < 22 ? "Watch" : (t + actor.offset * 5) % 23 < 4 ? "Preen" : "Idle", 0.7);
        if ((o.call -= dt) < 0) { o.call = dark ? between(12, 34) : between(40, 90); if (d < 45) say("hoot", o.at); }
        const pushed = d < (speed > 4 ? 6 : 3.4) && !p.fly;
        if (o.until < 0 || pushed) {
          o.until = between(2, 4);
          const found = choose(o, p, o.at);
          if (found) Object.assign(o, { state: "fly", way: found.way, post: found.q, age: 0, mail: random() < 0.6 });
        }
        if (o.state === "sit") continue;
      }
      actor.root.visible = false;
      o.age += dt;
      const there = follow(o, dt, 7.5), left = (1 - o.way.u) * o.way.long, w = o.age * 8, beat = left < 7 ? 0.35 : clamp(0.35 + sin(o.age * 1.3) * 2, 0.12);
      gliding.put(o.at, o.pitch, o.yaw, o.roll, 1.35, 0.1 + 0.55 * beat * sin(w), 0.34 * beat * sin(w - 1) - 0.06);
      gliding.mesh.setColorAt(max(0, gliding.mesh.count - 1), o.pale);
      gliding.mesh.instanceColor.needsUpdate = true;
      letter.visible = o.mail && left > 1;
      letter.position.set(o.at.x, o.at.y - 0.24, o.at.z);
      letter.rotation.set(0.25 + 0.1 * sin(w), o.yaw, 0.08 * sin(t * 5), "YXZ");
      if (there) Object.assign(o, { state: "sit", until: between(14, 45), pitch: 0, roll: 0, turn: 0 });
    }
  }
  // One bright instance colour, so the first owl does not decide for all.
  gliding.mesh.setColorAt(0, new T.Color(1, 1, 1));

  const movers = [];
  return {
    calls, parties, strays, keepers, flies, owls, tops, wings, cats, frost, gliding, roofs,
    update(dt, p, speed) {
      dt = min(dt, 0.06);
      const live = hypot(p.x - centre.x, p.z - centre.z) < 300 && p.y > 0 && p.y < 190;
      root.visible = live;
      for (const f of [wings, cats, frost]) f.clear();
      gliding.clear();
      if (live) {
        if (cats.wake()) prowl(dt, p, speed);
        movers.length = 0;
        for (const c of strays) if (c.speed > 0.4) movers.push(c);
        if (wings.wake()) birds(dt, p, speed, movers);
        if (frost.wake()) flutter(dt, p, speed);
        mail(dt, p, speed);
      }
      for (const f of [wings, cats, frost, gliding]) f.done();
    },
  };
}
