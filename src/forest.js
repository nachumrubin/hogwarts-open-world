import { firCrown } from "./nature";
import * as T from "three";
import { group, model, sweep, oval, line, shade, halo, V } from "./sculpt";
import { creature, onFoot } from "./creatures";
import { wayside } from "./wayside";
import { clearings } from "./refuges";
import { sanctuary } from "./world/Sanctuary";
import { herd } from "./world/SanctuaryHerd";
import { wildlife } from "./world/SanctuaryLife";
import { track } from "./world/SanctuaryLand";
import { hollow } from "./world/Hollow";
import { wildwood } from "./world/Wildwood";
import { nightlife } from "./world/Nightlife";
import { smallGame } from "./world/SmallGame";
import { geese } from "./world/Geese";
import { lakeLife } from "./world/LakeLife";
import { dragon } from "./world/Dragon";
import { lair as burrow } from "./world/Lair";
import { hunters } from "./world/HollowHunters";
import { den } from "./world/HollowLand";
import {
  scene,
  day,
  clock,
  glowTexture,
  paint,
  add,
  plane,
  plain,
  lit,
  cyl,
  ball,
  rod,
  flush,
} from "./kit";
import {
  height,
  range,
  rand,
  pick,
  tau,
  PI,
  sin,
  cos,
  hypot,
  abs,
  clamp,
  smooth,
} from "./land";

function weaver(grove) {
  const matron = creature(grove, "weaver");
  matron.radius = 27;
  matron.range = 87;
  shade(matron.root, 10, 8);
  // Keep the seeded web and forest layout stable across the model swap.
  for (let j = 0; j < 920; j++) rand();
  const webbing = new T.LineBasicMaterial({
    transparent: true,
    color: 0x9fb0b0,
    opacity: 0.41,
    depthWrite: false,
  });
  const webs = [];
  for (let j = 0; j < 11; j++) {
    const web = group(
      grove,
      j === 0 ? 0 : range(-11, 11),
      range(2, 6),
      j === 0 ? -5 : range(-11, -4),
    );
    const points = [],
      r = j === 0 ? 6 : range(1.2, 4.2);
    const at = (k, f) => {
      const a = (k * tau) / 19;
      return V(r * cos(a) * f, r * sin(a) * f, 0.4 * f * sin(3 * a));
    };
    for (let k = 0; k < 19; k++) {
      points.push(V(), at(k, 1.65));
      for (let l = 1; l < 13; l++) {
        let f = (l + k / 19) / 13;
        points.push(
          at(k, f),
          at(k + 0.5, f * 0.928),
          at(k + 0.5, f * 0.928),
          at(k + 1, f + 0.004),
        );
      }
    }
    web.add(
      new T.LineSegments(new T.BufferGeometry().setFromPoints(points), webbing),
    );
    web.rotation.y = range(-0.58, 0.58);
    webs.push(web);
  }
  return (t, d, pulse) => {
    const near = 1 - smooth(2, 11, d);
    matron.root.position.z =
      -1.52 + 2.7 * near + 0.78 * sin(0.54 * t) + pulse * 1.6;
    matron.root.rotation.y = 0.12 * cos(0.78 * t);
    matron.pose(
      pulse > 0.28
        ? "Threat"
        : cos(0.54 * t) > 0.35
          ? "Crawl"
          : cos(0.54 * t) < -0.35
            ? "Retreat"
            : "Idle",
      0.68,
    );
    for (let [j, w] of webs.entries())
      w.rotation.z = 0.03 * sin(t + j) + pulse * 0.06 * sin(t * 19 + j);
    webbing.opacity = 0.41 + pulse * 0.54;
  };
}
function motes(parent, color) {
  let points = Array.from({ length: 210 }, () =>
    V(range(-12, 12), range(0.35, 6), range(-12, 12)),
  );
  let g = new T.BufferGeometry().setFromPoints(points);
  let light = new T.Points(
    g,
    new T.PointsMaterial({
      color,
      map: glowTexture(),
      blending: T.AdditiveBlending,
      size: 0.29,
      transparent: true,
      depthWrite: false,
    }),
  );
  parent.add(light);
  return (t, impulse) => {
    const v = g.attributes.position;
    points.forEach((q, i) => {
      let a = i * 2.4 + t * 1.4,
        f = impulse * (i % 5 === 0 ? 0 : 1);
      v.setXYZ(
        i,
        (q.x + sin(i + t * 0.52) * 0.42) * (1 - f) + f * 3.3 * sin(a),
        (q.y + 0.26 * sin(t + i)) * (1 - f) + f * (0.5 + i * 0.018),
        (q.z + 0.53 * cos(i + t * 0.69)) * (1 - f) + f * 3.3 * cos(a),
      );
    });
    v.needsUpdate = true;
  };
}
export function forest() {
  const [forest, web, field, vale,highlands] = clearings.map(([x, z, y]) =>
    group(scene, x, y, z),
  );
  // The old ring of trees here gave way to the sanctuary deeper in the wood.
  // Spend its random draws so the rest of the world keeps its layout.
  for (let i = 0; i < 5059; i++) rand();
  // Likewise for the ring that stood round the lair. See Hollow.js.
  for (let i = 0; i < 5059; i++) rand();
  let weave = weaver(web),
    embers;
  for (let i = 0; i < 630; i++) rand();
  embers = motes(web, 0x8f9c94);
  const refuge = sanctuary(), unicorns = herd();
  const lair = hollow(), stalking = hunters(), woods = wildwood(lair.trees);
  const fauna = nightlife(woods);
  const game = smallGame(), goose = geese(), lake = lakeLife(), beast = dragon();
  const smallLives = wildlife(refuge.root, unicorns, game);
  // The gap in the canopy lets moonlight down to the meadow and the pool.
  const moonlight = new T.PointLight(0xa9c0ea, 0, 62, 1.2);
  moonlight.position.set(584, 66, -156);
  scene.add(moonlight);
  const guards = [
    creature(highlands, "centaur", 1, 1.5),
    creature(highlands, "centaur", 0.946, 0.2),
  ];
  const eagle = creature(field, "griff");
  for (const animal of guards) {
    animal.range = 98;
    shade(animal.root, 3.3, 5.4);
  }
  const shadow = shade(field, 4.2, 5.8);
  eagle.range = 165;
  const outskirts = wayside(vale, web, forest);
  const pathLights = [];
  // Answering the forest wakes a line of lights along the deer track.
  for (let i = 0; i < 46; i++) {
    const s = (i / 45) * (track.length - 2.001), k = Math.floor(s), u = s - k;
    const x = track[k][0] + (track[k + 1][0] - track[k][0]) * u + sin(i * 1.7) * 0.9,
      z = track[k][1] + (track[k + 1][1] - track[k][1]) * u + sin(i * 2.3) * 0.9;
    let g = halo(scene, x, height(x, z) + 0.71, z, 0xacffe3, 1.3);
    pathLights.push(g);
  }
  let hunted = null,
    fear = 0,
    start = -100,
    mode = "",
    active = "";
  function trigger(kind) {
    start = clock.value;
    mode = kind;
    if (kind === "offer") unicorns.offer();
  }
  function update(dt, p, speed) {
    const t = clock.value,
      since = t - start;
    const dist = (g) => g.position.distanceTo(V(p.x, p.y, p.z));
    forest.visible = dist(forest) < 99;
    web.visible = dist(web) < 90;
    field.visible = dist(field) < 165;
    const call = mode === "listen" && since < 24;
    pathLights.forEach((g, i) => {
      g.visible = call && since * 3.4 > i;
      g.material.opacity = 0.55 + 0.38 * sin(t * 4 - i * 0.47);
    });
    active = "";
    outskirts(dt, p, speed);
    highlands.visible=dist(highlands)<130; if (forest.visible||highlands.visible) {
      const d = dist(forest), near = dist(highlands);
      fear = clamp(fear + dt * (near < 8 && speed > 4.8 ? 1.14 : -0.126));
      const flee = fear > 0.06;
      guards.forEach((g, i) => {
        const phase = (t + i * 12) % 30,
          alert = call || flee;
        const rear = phase > 16 && phase < 25;
        const x = i ? (rear ? -1.14 : -2.18) : rear ? -6.22 : -5.85;
        const z = i ? (rear ? -3.4 : -0.51) : rear ? 1.48 : -2.49;
        const look = alert
          ? Math.atan2(p.x -750-x,p.z+650-z)
          : i
            ? -0.82
            : 1.15;
        onFoot(
          g,
          dt,
          x,
          z,
          look,
          alert ? "Listen" : phase < 7 ? "Talk" : "Idle",
          alert ? 1.55 : 0.74,
        );
      });

      if (d < 14 || near < 12) active = "listen";
    }
    refuge.update(p);
    lair.update(dt, p);
    woods.update(dt, p);
    fauna.update(dt, p, speed);
    hunted = stalking.update(dt, p, speed);
    goose.update(dt, p, speed);
    lake.update(dt, p);
    beast.update(dt, p, speed);
    // One lamp serves three places: moonlight here, a dropped lantern in the hollow,
    // and the glow of embers or dragon fire.
    if (lair.lantern && hypot(p.x - den.x, p.z - den.z) < 130) {
      moonlight.position.copy(lair.lantern).y += 0.35;
      moonlight.color.set(0xff9a45);
      moonlight.distance = 13;
      moonlight.intensity = 9 * (0.86 + 0.1 * sin(t * 11) * sin(t * 7.3) + 0.09 * sin(t * 2.1));
    } else if (hypot(p.x - burrow.x, p.z - burrow.z) < 130) {
      const burn = beast.state.light;
      if (burn) moonlight.position.copy(beast.mouth);
      else moonlight.position.set(burrow.x + sin(burrow.yaw) * 5, height(burrow.x, burrow.z) + 1.5, burrow.z + cos(burrow.yaw) * 5);
      moonlight.color.set(0xff6a24);
      moonlight.distance = burn ? 34 : 15;
      moonlight.intensity = burn ? 130 * (0.8 + 0.2 * sin(t * 23) * sin(t * 17)) : 7 * (0.8 + 0.2 * sin(t * 1.7) * sin(t * 2.9));
    } else {
      moonlight.position.set(584, 66, -156);
      moonlight.color.set(0xa9c0ea);
      moonlight.distance = 62;
      moonlight.intensity = 170 * (1 - day.value) * (p.weather === "Rain" ? 0.35 : 1);
    }
    const welcome = unicorns.update(dt, p, speed);
    game.begin();
    if (refuge.root.visible && hypot(p.x - 588, p.z + 154) < 170) smallLives(dt, p, speed);
    game.update(dt, p, speed);
    if (welcome) active = welcome;
    if (web.visible) {
      const d = dist(web),
        pulse = mode === "pluck" ? smooth(4, 0.1, since) : 0;
      weave(t, d, pulse);
      embers(t, pulse);
      if (d < 12) active = "pluck";
    }
    if (field.visible) {
      const d = dist(field);
      const u = mode === "bow" ? since : 30;
      const f = clamp((u - 2) / 13),
        air = sin(f * PI) ** 2,
        ang = (f - sin(f * tau) * 0.095) * tau;
      const x = 5.8 * sin(ang),
        z = 1.25 + (cos(ang) - 1) * 5.8;
      eagle.root.position.set(x, air * 7, z);
      shadow.position.set(x, 0.04, z);
      shadow.material.opacity = 0.91 - 0.83 * air;
      const bank = smooth(0, 0.116, f) * smooth(1, 0.887, f);
      eagle.root.rotation.set(
        -0.18 * sin(ang),
        -0.22 + ang + 1.79 * bank,
        0.31 * bank,
        "YXZ",
      );
      if (u < 2) eagle.pose("Bow", 1, u);
      else if (u < 3.48) eagle.pose("Takeoff", 1, u - 2);
      else if (u < 13.5) eagle.pose(u > 6.3 && u < 9.4 ? "Glide" : "Fly");
      else if (u < 15) eagle.pose("Land", 1, u - 13.5);
      else eagle.pose(t % 21 > 17 ? "Preen" : "Idle");
      if (d < 13) active = "bow";
    }
    return active;
  }
  return { trigger, update, forest, field, web, eagle, refuge, unicorns, lair, woods, fauna, stalking, game, goose, lake, beast, get stalker() { return hunted; } };
}
