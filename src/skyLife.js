import { light } from "./light";
import * as T from "three";
import { clock, scene } from "./kit";
import { PI, cos, sin, hypot, abs, clamp } from "./land";
import { group, model, line, wings, oval } from "./sculpt";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mountRider, uniforms } from "./quidditch";
import { loadPlayers, mounts, rider, KIT } from "./player/Rider";
const gold = 0xe3b860;
export const houses = [
  { name: "Gryffindor", color: 0xba172b, trim: gold },
  { name: "Slytherin", color: 0x00845c, trim: 0xe1e6df },
];
let riderAsset;
export function loadRider() {
  const url = globalThis.highlandSport?.["rider.glb"] || import.meta.env.BASE_URL + "quidditch/rider.glb";
  return (riderAsset ??= new GLTFLoader(new T.LoadingManager())
    .loadAsync(url)
    .then((gltf) => gltf.scene)
    .catch((error) => {
      riderAsset = null;
      throw error;
    }));
}

function riders(flock, template, makers) {
  const base = mounts(template);
  return Array.from({ length: 5 }, (_, i) => {
    const root = group(flock);
    const actor = clone(base.rig);
    actor.name = "Flying student " + (i + 1);
    actor.add(base.broom.clone());
    actor.rotation.y = 0.34;
    actor.scale.setScalar(0.94 + i * 0.027);
    root.add(actor);
    const rig = mountRider(actor, "Seeker");
    const house = uniforms[i % 4];
    const { follow } = rider(makers[i % 2](20 + i, { house, hair: [1, 3, 0, 2, 4][i], skin: [0, 1, 4, 3, 2][i], eyes: ["blue", "green", "brown", "grey", "hazel"][i], scale: 1, ...KIT[house] }), actor, 20 + i);
    return {
      root,
      animate: (t) => rig.pose(t + i, {}, sin(t * 0.6 + i) * 0.62),
      follow,
    };
  });
}
function owl(parent, i) {
  let root = group(parent),
    c = i % 3 ? 0x876142 : 0xe3d6bb;
  let parts = [
    oval(c, 0, 0, -0.045, 0.334, 0.302, 0.615),
    oval(c, 0, 0.082, 0.24, 0.344, 0.318, 0.308),
    oval(0xf0e1be, 0, -0.036, 0.01, 0.295, 0.27, 0.415),
  ];
  for (let j = -3; j <= 3; j++)
    parts.push(
      line(
        c,
        [0, 0, -0.15],
        [j * 0.036, -0.049, -0.53 + 0.012 * abs(j)],
        0.054,
        0.026,
      ),
    );
  for (let s of [-1, 1]) {
    parts.push(
      oval(0xf1dbaf, s * 0.072, 0.083, 0.365, 0.178, 0.201, 0.091),
      oval(0x5f381b, s * 0.065, 0.111, 0.403, 0.076, 0.08, 0.026),
      oval(0xffb72f, s * 0.065, 0.111, 0.417, 0.059, 0.065, 0.027),
      oval(0x18120f, s * 0.065, 0.111, 0.43, 0.032, 0.052, 0.013),
      line(
        0xb48239,
        [s * 0.057, -0.09, -0.013],
        [s * 0.067, -0.2, -0.103],
        0.032,
        0.022,
      ),
    );
  }
  parts.push(
    line(0x4d3420, [0, 0.078, 0.402], [0, 0.001, 0.429], 0.037, 0.005),
  );
  if (i % 2 === 0)
    parts.push(
      ["box", 0xe7cda2, 0, -0.211, -0.097, 0.24, 0.022, 0.16, 0.15],
      oval(0x942327, 0, -0.224, -0.079, 0.069, 0.02, 0.062),
    );
  model(root, parts);
  let flap = wings(root, 0.846, c, i % 3 ? 0x4a382e : 0x8a817a);
  return { root, flap };
}
export function schoolFlights(audio) {
  const flock = group(scene, -241, 37, -180);
  const owls = Array.from({ length: 10 }, (_, i) => owl(flock, i));
  let pupils = [],
    loading = false,
    retry = 0;
  let next = 0,
    last = 0, turn = 0;
  return (p) => {
    let t = clock.value;
    flock.visible = hypot(p.x + 281, p.z + 59) < 390;
    if (!flock.visible) return;
    if (!loading && t >= retry) {
      loading = true;
      Promise.all([loadRider(), loadPlayers()])
        .then(([template, makers]) => (pupils = riders(flock, template, makers)))
        .catch((error) => {
          console.warn("Flying students unavailable", error);
          loading = false;
          retry = t + 8;
        });
    }
    owls.forEach(({ root, flap }, i) => {
      let a = t * (i % 2 ? 0.188 : 0.229) + i * 0.826;
      let x = -59 + sin(a) * (18 + i * 5),
        z = 78 + cos(a) * (10 + 1.31 * i),
        y = 47 + i * 1.8 + sin(a * 2) * 3;
      if (i === 0) {
        x = -59 + sin(a) * 12;
        z = 43 + cos(a) * 5;
        y = 43 + sin(a * 2) * 0.97;
      }
      if (i === 1) {
        x = sin(a - 0.746) * 30;
        z = 211 + cos(a - 0.746) * 46;
        y = 30.8 + sin(a * 2) * 3;
      }
      root.position.set(x, y, z);
      root.rotation.set(
        -0.11 * cos(2 * a),
        PI / 2 + a - (i === 1 ? 0.746 : 0),
        0.34 * cos(a),
        "YXZ",
      );
      flap(t * 12 + i, 0.21 + 0.69 * clamp(2 * sin(t * 1.85 + i)));
      if (hypot(x - 241 - p.x, y + 37 - p.y, z - 180 - p.z) < 19 && t > next) {
        audio.event("wing", sin(a));
        next = t + 6;
      }
    });
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    turn++;
    pupils.forEach(({ root, animate, follow }, i) => {
      const a = t * (0.114 + i * 0.006) + i * 0.155 - 0.58;
      root.position.set(
        -5 + sin(a) * 101,
        42 + sin(a * 3 + i * 0.49) * 5 + i * 0.78 - 2.4 * sin(i * 2.4),
        157 + cos(a) * 69,
      );
      root.rotation.set(
        -0.19 * cos(a * 3 + i * 0.49),
        Math.atan2(cos(a) * 101, -sin(a) * 69),
        -0.33 + 0.117 * sin(t + i),
        "YXZ",
      );
      // On a phone they take turns to move their limbs, unless one is close by.
      if (light && (turn + i) % 3 && hypot(root.position.x - 241 - p.x, root.position.z - 180 - p.z) > 45) return;
      animate(t);
      follow(light ? Math.min(0.1, dt * 3) : dt, t);
    });
  };
}
