// What grows on open ground: turf in tufts, heather, bracken, and stones half sunk in it.
// Only the ground around the player is planted, each patch from its own seed.
import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { scene, camera, clock, rock, detail } from "../kit";
import { height, noise, path, rand, range, seeded, pick, hypot, clamp, smooth, bridge, onStationPlatform } from "../land";
import { sketch, blade } from "./BogFloor";
import { reserved, nearTree } from "./WorldPopulator";
import { wood, moor, bog } from "./WoodLand";
import { cleared } from "./SanctuaryLand";
import { townland } from "./VillageLand";
import { yearly } from "../season";
import { scorched } from "./Lair";
import { waterLevelAt, hut, willow } from "./layout";

const { PI, sin, cos, abs, floor, max, sqrt } = Math;
const SIZE = 8, REACH = 44;
// How many of each, and how far off they are drawn. `far` is the same turf in fewer, broader blades.
const ROOM = { near: 2300, far: 6800, heather: 620, bracken: 300, stone: 640 };
const SIGHT = { near: 13, far: REACH, heather: REACH, bracken: REACH, stone: REACH };
const straw = [0x6f6a34, 0x7d7440, 0x5d6630, 0x555f2c, 0x8a7d4a];
const make = {
  near: () => sketch((tri) => {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4 + range(-0.4, 0.4);
      blade(tri, a, 0.02 + 0.27 * sqrt(rand()), range(0.04, 0.24), range(0.18, 0.5) * (rand() < 0.12 ? 1.35 : 1), range(0.007, 0.013), pick(straw), range(0.15, 0.5));
    }
  }),
  far: () => sketch((tri) => {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = 0.25 * sqrt(rand()), c = cos(a), s = sin(a), h = range(0.2, 0.48), w = 0.036, o = r + range(0.03, 0.16);
      tri([[c * r - s * w, 0, s * r + c * w], [c * r + s * w, 0, s * r - c * w], [c * o, h, s * o]], pick(straw), [0.42, 0.42, 1.1], [0, 0, 1]);
    }
  }),
  // A low bush of wiry stems, each with its spike of small bells.
  heather: () => sketch((tri) => {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, r = 0.3 * sqrt((i + 0.5) / 46), c = cos(a), s = sin(a), h = range(0.2, 0.33) * (1 - 0.9 * r), o = r * 1.5, w = 0.011;
      const at = (t, k) => [c * (r + (o - r) * t) - s * w * k, h * t, s * (r + (o - r) * t) + c * w * k];
      const stem = pick([0x3b3a22, 0x45401f, 0x34321f]), bell = pick([0x4d3a44, 0x584350, 0x453540, 0x55472f, 0x464425]);
      tri([at(0, -1), at(0, 1), at(0.6, 0)], stem, [0.5, 0.5, 0.9], [0, 0, 0.4]);
      // Bells in small pairs up the last half of the stem.
      for (let k = 0; k < 4; k++) {
        const t = 0.45 + k * 0.16, b = a + k * 2.1 + range(-0.5, 0.5), u = range(0.018, 0.03) * (1.2 - 0.18 * k), [x, y, z] = at(t, 0), p = cos(b) * u, q = sin(b) * u, e = 0.6 + 0.17 * k;
        tri([[x - p, y, z - q], [x + p, y + u * 0.6, z + q], [x + q * 0.4, y + u * 2.3, z - p * 0.4]], bell, [e, e, e + 0.2], [t * 0.6, t * 0.6, t * 0.65]);
      }
    }
  }),
  // Bracken, already rusting.
  bracken: () => sketch((tri) => {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4 + range(-0.3, 0.3), l = range(0.4, 0.75), h = range(0.28, 0.55), x = cos(a), z = sin(a), tone = pick([0x5c4426, 0x66522c, 0x574e2a, 0x4e5529]);
      for (let k = 1; k < 13; k++) {
        const t = k / 13, y = h * sin(t * 2.4), r = l * t, w = 0.17 * sin(t * 3) + 0.015;
        for (const s of [-1, 1]) tri([[x * r, y, z * r], [x * (r + 0.05), y - 0.005, z * (r + 0.05)], [x * (r + 0.04) - z * w * s, y - 0.06 - rand() * 0.04, z * (r + 0.04) + x * w * s]], tone, [0.6, 0.8, 1.1], [t * 0.6, t * 0.6, t * 0.6]);
      }
    }
  }),
};
// A weathered stone: rounded, with a few flat faces.
function pebble() {
  const ball = new T.IcosahedronGeometry(1, 2);
  ball.deleteAttribute("normal");
  // Joined corners round it off.
  const g = mergeVertices(ball), p = g.attributes.position, k = 5.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = 1 + 0.16 * sin(x * 2.3 + k) * sin(z * 2.9 + 1) + 0.1 * sin(y * 4.1 + x * 3 + k) - 0.16 * max(0, x * 0.8 + y * 0.6 - 0.55) - 0.2 * max(0, z * 0.7 - x * 0.6 - 0.5);
    p.setXYZ(i, x * r, y * r * 0.68, z * r * 0.84);
  }
  g.computeVertexNormals();
  return g;
}

const walker = { value: new T.Vector3(0, -99, 0) };
function growth() {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.userData.season = "straw";
  m.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.uniforms.walker = walker;
    s.uniforms.lying = yearly;
    s.vertexShader = "uniform float time;uniform vec3 walker;uniform vec4 lying;attribute float sway;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 vec3 spot_=instanceMatrix[3].xyz;
 // It sinks into the ground at the edge of sight, rather than vanish.
 float gone_=1.-smoothstep(${(REACH * 0.62).toFixed(1)},${(REACH - 5).toFixed(1)},distance(cameraPosition.xz,spot_.xz));
 transformed*=gone_;
 // Snow buries the foot of it.
 transformed.y-=.13*lying.x;
 // Slow gusts cross the hill, with a flutter on top. Feet press it aside.
 float gust_=sin(spot_.x*.11+time*.9)*.6+sin(spot_.z*.07-spot_.x*.04+time*.63)*.5+.16*sin(time*4.7+spot_.x*3.+spot_.z*5.);
 vec2 off_=spot_.xz-walker.xz;float near_=smoothstep(.75,.12,length(off_))*step(abs(spot_.y-walker.y),1.);
 vec3 lean_=vec3(gust_*.075,0.,gust_*.045)*sway+vec3(off_.x,-.4,off_.y)*near_*sway*.9;
 transformed+=gone_*lean_*mat3(instanceMatrix)/max(.05,dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz));`);
    // Lit like the ground it stands on, with a little of its own shape.
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", "normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.72));");
  };
  m.customProgramCacheKey = () => "sward";
  return m;
}

// Where nothing wild grows: floors, streets, courts, water and the forest, which has growth of its own.
export const yard = (x, z) => hypot(x - hut.x, z - hut.z) < 36;
export function open(x, z) {
  if (yard(x, z)) { if (hypot(x - hut.x, z - hut.z) < 6.6) return false; }
  else if (reserved(x, z)) return false;
  return !(townland(x, z) || cleared(x, z) || bridge(x, z) || onStationPlatform(x, z) || scorched(x, z, 1) || abs(x + 765) < 4.4);
}

export function sward() {
  const root = new T.Group(), cells = new Map(), pose = new T.Object3D(), tone = new T.Color(), leaf = growth();
  root.name = "Sward";
  scene.add(root);
  const pools = Object.fromEntries(Object.keys(ROOM).map((kind) => {
    const stone = kind === "stone";
    const mesh = new T.InstancedMesh(stone ? pebble() : seeded(kind.length * 131, make[kind]), stone ? rock : leaf, ROOM[kind]);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(ROOM[kind] * 3), 3);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = stone;
    mesh.count = 0;
    root.add(mesh);
    return [kind, mesh];
  }));
  function plant(i, j) {
    const lists = { turf: [], heather: [], bracken: [], stone: [] };
    const put = (kind, x, y, z, dx, dz, s, tall, colour, sink = 0.012) => {
      pose.position.set(x, y - sink, z);
      pose.rotation.set(-Math.atan(dz), 0, Math.atan(dx));
      pose.rotateY(range(0, 2 * PI));
      pose.scale.set(s, s * tall, s);
      pose.updateMatrix();
      tone.set(colour);
      lists[kind].push(...pose.matrix.elements, tone.r, tone.g, tone.b);
    };
    seeded((i * 6271 + j * 92821 + 4177) >>> 0, () => {
      for (let n = 0; n < 235; n++) {
        const x = (i + rand()) * SIZE, z = (j + rand()) * SIZE, q = rand(), keep = rand(), v = range(0.82, 1.2);
        if (keep < max(wood(x, z), bog(x, z)) * 1.3 || !open(x, z)) continue;
        const y = height(x, z), above = y - waterLevelAt(x, z);
        if (y < 0.5 || above < 0.35 || y > 170) continue;
        const e = 0.5, dx = (height(x + e, z) - y) / e, dz = (height(x, z + e) - y) / e, steep = hypot(dx, dz);
        if (steep > 1.1) continue;
        const way = path(x, z), moss = moor(x, z), home = yard(x, z) ? smooth(20, 8, hypot(x - hut.x, z - hut.z)) : 0;
        // Turf holds together in patches, with thin ground between them. The moor is the most broken.
        const patch = noise(x * 0.09, z * 0.09) * 0.5 + 0.5, fine = noise(x * 0.41 + 9, z * 0.41) * 0.5 + 0.5, thick = clamp(patch * 0.7 + fine * 0.75 - 0.2 - 0.1 * home);
        const hill = clamp(moss + smooth(30, 70, y) * 0.6), shingle = smooth(2.4, 0.5, above);
        if (q > 0.972 - 0.016 * moss - 0.04 * shingle) {
          if (way < 1.7 && rand() < 0.8) continue;
          const big = rand() ** 5, s = 0.05 + 0.13 * rand() + 0.42 * big * (0.35 + 0.65 * hill);
          put("stone", x, y, z, dx, dz, s, range(0.7, 1.15), pick([0xd4d8da, 0xbcc2c8, 0xe6e6e0, 0xc6c8c4]), -s * 0.12);
          continue;
        }
        if (way < 1.2 || nearTree(x, z, (t, k) => k < (t.r * 0.8) ** 2)) continue;
        // By the path it is short and trodden.
        const worn = smooth(1.2, 3.4, way) * (1 - 0.9 * shingle);
        if (q > 0.88 && patch > 0.45 && worn > 0.6 && hill > 0.15 + 0.6 * rand() && hypot(x - willow.x, z - willow.z) > 22) { put("heather", x, y, z, dx, dz, range(0.75, 1.5), range(0.8, 1.15), tone.setScalar(v).getHex()); continue; }
        if (q > 0.862 && noise(x * 0.05 + 40, z * 0.05) > 0.15 && worn > 0.8 && !home) { put("bracken", x, y, z, dx, dz, range(0.8, 1.45), range(0.8, 1.2), tone.setScalar(v).getHex()); continue; }
        if (rand() > thick * (0.3 + 0.7 * worn) * 1.7) continue;
        const lush = clamp(0.5 + 0.6 * noise(x * 0.03 + 5, z * 0.03 - 8));
        tone.setRGB(1.12 - 0.3 * lush, 1, 0.86 + 0.1 * lush).multiplyScalar(v);
        const shade = tone.clone();
        put("turf", x, y, z, dx, dz, range(0.75, 1.35), (0.5 + 0.6 * fine) * (0.4 + 0.6 * worn) * (0.85 + 0.35 * rand()), 0xffffff);
        const l = lists.turf, k = l.length;
        l[k - 3] = shade.r; l[k - 2] = shade.g; l[k - 1] = shade.b;
      }
    });
    return Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, Float32Array.from(l)]));
  }
  let at = "", due = true, turn = -1;
  return {
    root, pools,
    update(p) {
      const c = camera.position;
      root.visible = c.z < 1290 && c.y > 0 && c.y < height(c.x, c.z) + 30;
      if (!root.visible) return;
      walker.value.set(p.x, p.y - 1.72, p.z);
      const u = floor(c.x / SIZE), v = floor(c.z / SIZE), span = Math.ceil(REACH / SIZE), around = [];
      if (at !== u + ":" + v) { at = u + ":" + v; due = true; }
      if (!due) return;
      for (let i = u - span; i <= u + span; i++) for (let j = v - span; j <= v + span; j++) {
        const d = hypot((i + 0.5) * SIZE - c.x, (j + 0.5) * SIZE - c.z);
        if (d < REACH + SIZE * 0.5) around.push([d, i + ":" + j, i, j]);
      }
      around.sort((a, b) => a[0] - b[0]);
      let sown = 0;
      due = false;
      for (const [d, key, i, j] of around) {
        if (cells.has(key)) continue;
        // A few patches each frame, nearest first. Bare ground at your feet comes before anything.
        const near = d < 18;
        if (sown++ >= (near ? 5 : 2)) { due = true; break; }
        cells.set(key, plant(i, j));
      }
      if (cells.size > 700) for (const key of cells.keys()) {
        const [i, j] = key.split(":").map(Number);
        if (max(abs(i - u), abs(j - v)) > span + 3) cells.delete(key);
      }
      // Handing it all over costs more than a patch does, so not on every frame.
      if (due && ++turn % 5) return;
      const thin = detail.value === "Performance" ? 2 : 1;
      for (const m of Object.values(pools)) m.count = 0;
      for (const [d, key] of around) {
        const cell = cells.get(key);
        if (!cell) continue;
        for (const [name, list] of Object.entries(cell)) {
          const kind = name === "turf" ? (d < SIGHT.near ? "near" : "far") : name, m = pools[kind];
          const n = Math.min(list.length / 19, ROOM[kind] - m.count), matrix = m.instanceMatrix.array, colour = m.instanceColor.array;
          // Beyond 21 m every other tuft is enough.
          const step = name === "turf" ? (d > 21 ? 2 : 1) * thin : 1;
          for (let k = 0; k < n; k += step, m.count++) {
            const from = k * 19;
            for (let e = 0; e < 16; e++) matrix[m.count * 16 + e] = list[from + e];
            for (let e = 0; e < 3; e++) colour[m.count * 3 + e] = list[from + 16 + e];
          }
        }
      }
      for (const m of Object.values(pools)) {
        for (const a of [m.instanceMatrix, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; }
      }
    },
  };
}
