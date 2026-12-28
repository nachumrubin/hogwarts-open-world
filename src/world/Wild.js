// Rocks and wild plants of the open country. Real scans, CC0 from Poly Haven, packed by
// tools/wild.mjs: outcrops on the hillsides, boulders the ice left behind, scree under the
// mountains and stones along the shores; gorse on the heights, ferns in the damp, nettles
// by the walls, and docks and dandelions beside the paths.
import { light } from "../light";
import { finished } from "../quiet";
import * as T from "three";
import { block, camera, clock, detail, scene } from "../kit";
import { fetchModel } from "../castle/Served";
import { height, noise, path, pick, rand, range, seeded } from "../land";
import { nearTree } from "./WorldPopulator";
import { gorge } from "./Relief";
import { open, yard } from "./Sward";
import { hut, streamX, streamY, waterLevelAt } from "./layout";
import { bog, wood } from "./WoodLand";

const { PI, sin, cos, abs, floor, hypot, max, min, atan2 } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// How much colour each scan keeps, and how bright it is made. The deserts some come from are redder than the Highlands.
const STONE = { rock_face_01: [0.42, 0.85], rock_face_02: [0.45, 0.85], namaqualand_boulder_02: [0.3, 1.25], namaqualand_boulder_03: [0.26, 1.05], namaqualand_boulder_04: [0.2, 1.15], boulder_01: [0.4, 1.5], rock_moss_set_01: [0.6, 1.35], rock_moss_set_02: [0.7, 1.3] };
const pose = new T.Object3D(), up = new T.Vector3(0, 1, 0), lie = new T.Vector3(), lean = new T.Quaternion(), turn = new T.Quaternion();
const fall = (x, z, e = 1.6) => [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)];

// Everything of one shape is one draw for each level of detail, chosen again as the eye moves.
function drawer(name, root, reach) {
  const kinds = new Map(); let state = 0, retry = 0, stamp = -9, again = false, queue = [], full = [];
  const was = new T.Vector3(1e9, 0, 0);
  const self = {
    kinds, get count() { return [...kinds.values()].reduce((n, k) => n + k.list.length, 0); },
    // Works out where one goes. `add` sets it there.
    make(kind, x, y, z, yaw, s, dx = 0, dz = 0, tone = 1) {
      lie.set(-dx, 1, -dz).normalize(); lean.setFromUnitVectors(up, lie); turn.setFromAxisAngle(up, yaw);
      pose.position.set(x, y, z); pose.quaternion.copy(lean).multiply(turn); if (s.length) pose.scale.set(...s); else pose.scale.setScalar(s); pose.updateMatrix();
      return { of: kind, x, y, z, s: s.length ? max(...s) : s, tone, m: Float32Array.from(pose.matrix.elements) };
    },
    add(o) { let k = kinds.get(o.of); if (!k) kinds.set(o.of, (k = { list: [], meshes: null })); k.list.push(o); return o; },
    put(...how) { return self.add(self.make(...how)); },
    clear() { for (const k of kinds.values()) k.list.length = 0; },
    touch() { stamp = -99; },
    async load(material) {
      state = 1;
      const { scene: model } = await fetchModel(name), looks = new Map();
      model.traverse((o) => {
        if (!o.isMesh) return;
        const [, kind, level] = /^(.*)_(\d)$/.exec(o.name);
        if (!looks.has(o.material.name)) looks.set(o.material.name, material(o.material, kind));
        (self.shapes ??= {})[kind] ??= [];
        self.shapes[kind][+level] = [o.geometry, looks.get(o.material.name)];
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      });
      state = 2; stamp = -9;
      finished("wilds");
    },
    update(material, eye, dirty) {
      const t = clock.value;
      if (!state && t >= retry) self.load(material).catch((e) => { state = 0; retry = t + 9; console.warn(name, e); });
      if (state < 2) return;
      const moved = was.distanceTo(eye);
      again ||= dirty || moved >= reach.slip || t - stamp >= 1.5 || t < stamp;
      // A few kinds on each frame, so that flying fast never costs more than walking.
      if (!queue.length) { if (!again) return; queue = [...kinds]; again = false; was.copy(eye); stamp = t; }
      let left = moved > 60 ? 1e9 : light ? 350 : 900;
      const more = detail.value === "Performance" ? 0.62 : 1;
      while (queue.length && left > 0) {
        const [kind, k] = queue.pop(); left -= k.list.length + 40;
        const shapes = self.shapes[kind]; full = shapes.map(() => 0);
        if (!k.meshes || k.room < k.list.length) {
          for (const m of k.meshes ?? []) { root.remove(m); m.dispose(); }
          k.room = Math.ceil(k.list.length * 1.25) + 4;
          k.meshes = shapes.map(([g, m], l) => { const o = new T.InstancedMesh(g, m, k.room); o.name = name + " " + kind; o.count = 0; o.frustumCulled = false; o.castShadow = reach.shadow && l < 2; o.receiveShadow = true; o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(k.room * 3).fill(1), 3); root.add(o); return o; });
        }
        const r = shapes[0][0].boundingSphere.radius;
        for (const o of k.list) {
          const dx = o.x - eye.x, dy = o.y - eye.y, dz = o.z - eye.z, R = r * o.s, far = min(reach.most, reach.far * R) * more, dd = dx * dx + dy * dy + dz * dz;
          if (dd > far * far) continue;
          const d = Math.sqrt(dd);
          let l = d < reach.near[0] * R * more ? 0 : d < reach.near[1] * R * more ? 1 : 2; l = min(l, shapes.length - 1);
          const mesh = k.meshes[l], n = full[l]++;
          const c = mesh.instanceColor.array; mesh.instanceMatrix.array.set(o.m, n * 16); c[n * 3] = c[n * 3 + 1] = c[n * 3 + 2] = o.tone;
        }
        k.meshes.forEach((m, l) => {
          m.count = full[l]; m.visible = full[l] > 0;
          if (m.count) for (const a of [m.instanceMatrix, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; }
        });
      }
    },
  };
  return self;
}
function stony(m) {
  const [colour, gain] = STONE[m.name], out = new T.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughness: 0.94, metalness: 0 });
  out.name = m.name; out.map.anisotropy = 4;
  out.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 vSpot;varying float vUp;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vSpot=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vUp=normalize(mat3(instanceMatrix)*normal).y;");
    // Grey as Highland rock is, with moss on the shoulders that hold the wet.
    s.fragmentShader = "varying vec3 vSpot;varying float vUp;\n" + s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
 float dull_=dot(diffuseColor.rgb,vec3(.3,.55,.15));
 diffuseColor.rgb=mix(vec3(dull_)*vec3(.98,1.,1.03),diffuseColor.rgb,${colour.toFixed(2)})*${gain.toFixed(2)};
 float moss_=smoothstep(.45,.86,vUp+.35*(sin(vSpot.x*2.1+sin(vSpot.z*1.7))*sin(vSpot.z*2.6+vSpot.y))+(dull_-.12)*1.4)*.62;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.125,.042)*(.45+5.*dull_),moss_);`);
  };
  out.customProgramCacheKey = () => "wild stone " + m.name;
  return out;
}
function leafy(m) {
  const gorse = m.name === "wild_rooibos_bush", out = new T.MeshLambertMaterial({ map: m.map, alphaTest: 0.36, side: T.DoubleSide });
  out.userData.season = gorse ? "" : "blade"; out.map.anisotropy = 4;
  out.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.vertexShader = "uniform float time;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 {vec3 at_=instanceMatrix[3].xyz;float w_=max(0.,position.y);transformed.xz+=w_*w_*vec2(.16,.1)*(sin(time*1.3+at_.x*.3+at_.z*.2)+.4*sin(time*4.1+at_.x*3.));}`);
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", "normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.62));")
      .replace("#include <map_fragment>", "#include <map_fragment>\n" + (gorse
        ? " diffuseColor.rgb*=vec3(.8,1.25,.55);{float b_=fract(sin(dot(floor(vMapUv*46.),vec2(12.99,78.23)))*4375.5);if(b_>.93)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.43,.03),.85);}"
        : " diffuseColor.rgb*=vec3(1.12,1.1,.8);"));
  };
  out.customProgramCacheKey = () => "wild leaf " + gorse;
  return out;
}

export function wilds() {
  const root = new T.Group(); root.name = "Wild ground"; scene.add(root);
  const rocks = drawer("wild-rocks", root, { near: [7, 20], far: 125, most: 520, slip: 1.6, shadow: true });
  const herbs = drawer("wild-plants", root, { near: [9, 30], far: 105, most: 190, slip: 0.9, shadow: false });
  // What can be picked up, turned into something, or hidden behind.
  const stones = [];
  function rock(kind, x, z, s, { sink = 0.2, yaw = range(0, 2 * PI), tilt = 0.6, tone = range(0.82, 1.12), y } = {}) {
    const [dx, dz] = fall(x, z), tall = { crag1: 3.56, crag2: 2.47, block1: 0.88, block2: 1.47, block3: 1.9, round1: 1, slab1: 1.47, slab2: 1.26, slab3: 1.21, slab4: 0.53, slab5: 1.26, slab6: 1.1 }[kind];
    const wide = { crag1: [4.6, 3], crag2: [2.5, 1.7], block1: [2.4, 1.1], block2: [2.3, 2.9], block3: [2.4, 2.4], round1: [1.2, 1.7], slab1: [2, 3], slab2: [2.3, 2.8], slab3: [1.7, 2.8], slab4: [1.1, 0.9], slab5: [1.9, 1], slab6: [2.3, 1.6] }[kind];
    const foot = (y ?? height(x, z)) - tall * s * sink, o = rocks.put(kind, x, foot, z, yaw, [s, s * range(0.85, 1.15), s], dx * tilt, dz * tilt, tone);
    Object.assign(o, { kind, top: foot + tall * s, r: (wide[0] + wide[1]) * 0.25 * s });
    stones.push(o);
    if (tall * s * (1 - sink) > 0.55) o.wall = block(x, z, wide[0] * s * 0.8, wide[1] * s * 0.8, foot - 1, tall * s * 0.86 + 1, yaw);
    return o;
  }
  const clear = (x, z, r = 0) => open(x, z) && path(x, z) > 2.4 + r && !nearTree(x, z, (t, d) => d < (t.r + 0.5 + r) ** 2);
  const slabs = ["slab1", "slab2", "slab3", "slab4", "slab5", "slab6"], blocks = ["block1", "block2", "block3", "round1"];
  seeded(60617, () => {
    // Outcrops: a crag or two, with what has broken off them lying below.
    for (let a = -1200; a < 1200; a += 38) for (let b = -1200; b < 1200; b += 38) {
      const x = a + range(0, 40), z = b + range(0, 40), roll = rand(), h = height(x, z), forest = wood(x, z);
      if (h < 2.5 || h > 190 || h < waterLevelAt(x, z) + 1) continue;
      const [dx, dz] = fall(x, z, 3), steep = hypot(dx, dz), wish = 0.26 + 0.5 * smooth(0.15, 0.45, steep) + 0.34 * smooth(-0.1, 0.4, noise(x * 0.012, z * 0.012));
      if (roll > wish * (1 - 0.72 * forest) || !clear(x, z, 3)) continue;
      const down = atan2(-dx, -dz), big = range(0.9, 2.1) * (1 + 0.7 * smooth(40, 110, h));
      if (steep > 0.34) { rock(rand() < 0.6 ? "crag1" : "crag2", x, z, big * range(0.8, 1.25), { yaw: down + range(-0.3, 0.3), sink: 0.24, tilt: 0.25 }); if (rand() < 0.5) rock("crag2", x + cos(down) * 4 * big, z - sin(down) * 4 * big, big, { yaw: down + range(-0.4, 0.4), sink: 0.3, tilt: 0.25 }); }
      else rock(pick(blocks), x, z, big * range(0.8, 1.3), { sink: 0.26 });
      for (let i = 0, n = 5 + floor(rand() * 8); i < n; i++) {
        const w = steep > 0.2 ? down + range(-0.9, 0.9) : range(0, 2 * PI), far = range(2, 9) * big, u = x + sin(w) * far, v = z + cos(w) * far, s = range(0.2, 1.05) * (rand() < 0.3 ? 1.5 : 1);
        if (clear(u, v, s) && height(u, v) > waterLevelAt(u, v) + 0.2) rock(rand() < 0.72 ? pick(slabs) : pick(blocks), u, v, s, { sink: range(0.16, 0.36), tilt: 0.8 });
      }
    }
    // Lone boulders, and stones by the water.
    for (let i = 0; i < 7000; i++) {
      const x = range(-1230, 1230), z = range(-1230, 1230), roll = rand(), k = rand(), h = height(x, z), wet = h - waterLevelAt(x, z);
      if (h < -1.6 || h > 200) continue;
      const shore = wet > -0.9 && wet < 1.5, mountain = smooth(60, 120, h);
      if (h < 0.4 && !shore) continue;
      if (roll > (shore ? 0.9 : 0.2 + 0.5 * mountain) * (1 - 0.6 * wood(x, z)) || !(shore ? path(x, z) > 3 && open(x, z) : clear(x, z, 1))) continue;
      const s = shore ? range(0.12, 0.7) : range(0.22, 1.15) * (1 + 1.1 * mountain * k);
      rock(pick(k < 0.72 ? slabs : blocks), x, z, s, { sink: range(0.18, 0.36), tilt: 0.8, tone: range(0.75, 1.05) * (shore ? 0.82 : 1) });
    }
    // The gorge: broken rock along both feet of its walls, and a boulder here and there in the stream to weave between.
    for (let z = -640; z < 90; z += range(3.2, 7)) {
      const deep = gorge(z), side = rand() < 0.5 ? -1 : 1, x0 = streamX(z);
      if (deep > 0.25) for (let i = 0; i < 2; i++) { const x = x0 + side * range(5.4, 9.5) * (i ? -1 : 1); if (path(x, z) > 4) rock(rand() < 0.5 ? pick(slabs) : pick(blocks), x, z + range(-1.5, 1.5), range(0.4, 1.35), { sink: 0.25 }); }
      if (deep > 0.4 && rand() < 0.4) { const x = x0 + side * range(8.5, 12); rock(rand() < 0.6 ? "crag1" : "crag2", x, z, range(0.9, 1.5), { yaw: atan2(x0 - x, 0.01) + range(-0.25, 0.25), sink: 0.2, tilt: 0.1 }); }
      if (deep > 0.3 && rand() < 0.17) { const x = x0 + range(-2.4, 2.4); rock(pick(["slab1", "slab2", "round1", "block3"]), x, z, range(0.7, 1.2), { y: streamY(z) - 0.35, sink: 0.15, tilt: 0.1, tone: 0.7 }); }
    }
  });

  // Plants are set out around the visitor, each patch of ground from its own seed.
  const SIZE = 16, FAR = 12, NEAR = 3, cells = new Map(); let at = "", due = true, turnOf = 0;
  const clump = (list, kinds, x, z, n, wide, lo, hi, rule) => {
    for (let i = 0; i < n; i++) {
      const a = range(0, 2 * PI), r = wide * Math.sqrt(rand()), u = x + cos(a) * r, v = z + sin(a) * r, s = range(lo, hi), kind = pick(kinds), yaw = range(0, 2 * PI), tone = range(0.8, 1.15);
      if (!open(u, v) || path(u, v) < 1 || height(u, v) < waterLevelAt(u, v) + 0.2 || height(u, v) < 0.6 || (rule && !rule(u, v))) continue;
      const [dx, dz] = fall(u, v, 0.5); if (hypot(dx, dz) > 1) continue;
      // A bush is several plants grown into one.
      const many = kind.startsWith("gorse") ? 4 : 1;
      for (let q = 0; q < many; q++) list.push([kind, u + (q ? 0.36 * s * sin(q * 2.1 + a) * 0.6 : 0), height(u, v) - 0.02 - (q ? 0.06 * s : 0), v + (q ? 0.36 * s * cos(q * 2.1 + a) * 0.6 : 0), yaw + q * 1.7, s * (q ? 0.86 : 1), dx * 0.5, dz * 0.5, tone]);
    }
  };
  function plant(i, j) {
    const small = [], tall = [];
    seeded((i * 7919 + j * 104729 + 911) >>> 0, () => {
      for (let n = 0; n < 5; n++) {
        const x = (i + rand()) * SIZE, z = (j + rand()) * SIZE, roll = rand(), h = height(x, z), above = h - waterLevelAt(x, z), forest = max(wood(x, z), bog(x, z));
        if (h < 0.6 || h > 150 || above < 0.3) continue;
        const damp = max(smooth(5, 1, above), 0.6 * smooth(0.1, 0.5, noise(x * 0.03 + 60, z * 0.03))), way = path(x, z);
        if (roll < 0.34 && forest < 0.35 && h > 7 && noise(x * 0.013 + 20, z * 0.013 - 7) > 0.1) clump(tall, ["gorse1", "gorse1", "gorse2"], x, z, 2 + floor(rand() * 5), 4.5, 1.6, 3.3, (u, v) => path(u, v) > 3);
        else if (roll < 0.34 + 0.4 * max(damp, forest * 0.7)) clump(small, ["fern1", "fern2"], x, z, 3 + floor(rand() * 5), 2.6, 0.8, 1.7);
        else if (roll > 0.9 && forest < 0.5 || yard(x, z) && hypot(x - hut.x, z - hut.z) < 16 && roll > 0.5) clump(small, ["nettle1", "nettle2"], x, z, 12 + floor(rand() * 14), 1.5, 2.6, 4.6);
        else if (roll > 0.74 && forest < 0.5) clump(small, ["herb1", "herb2"], x, z, 6 + floor(rand() * 9), 2, 1.4, 2.4);
        else if (forest < 0.6 && (way < 9 || roll > 0.66)) clump(small, ["weed1", "weed2", "dandelion2", "dandelion2"], x, z, 7 + floor(rand() * 9), 2.8, 1.1, 2);
      }
    });
    return { small: small.map((o) => herbs.make(...o)), tall: tall.map((o) => herbs.make(...o)) };
  }
  return {
    root, rocks, herbs, stones,
    // Takes a stone off the ground, or puts it back.
    lift(o, away) { o.keep ??= Float32Array.from(o.m); o.m.set(o.keep); if (away) o.m.fill(0, 0, 12); if (o.wall) { o.deep ??= o.wall.y; o.wall.y = away ? 1e6 : o.deep; } rocks.touch(); },
    update() {
      const eye = camera.position;
      root.visible = eye.z < 1500 && eye.y > -4;
      if (!root.visible) return;
      rocks.update(stony, eye);
      // From high up nobody can see them.
      if (eye.y - height(eye.x, eye.z) > 150) return;
      const u = floor(eye.x / SIZE), v = floor(eye.z / SIZE);
      if (at !== u + ":" + v) { at = u + ":" + v; due = true; }
      let fresh = false;
      if (due) {
        const around = [];
        for (let i = u - FAR; i <= u + FAR; i++) for (let j = v - FAR; j <= v + FAR; j++) { const d = hypot(i - u, j - v); if (d <= FAR) around.push([d, i, j]); }
        around.sort((a, b) => a[0] - b[0]);
        let sown = 0; due = false;
        for (const [, i, j] of around) { const key = i + ":" + j; if (cells.has(key)) continue; if (sown++ >= 2) { due = true; break; } cells.set(key, plant(i, j)); }
        if (cells.size > 1100) for (const key of cells.keys()) { const [i, j] = key.split(":").map(Number); if (hypot(i - u, j - v) > FAR + 3) cells.delete(key); }
        // Handing them all over again costs more than sowing, so not on every frame.
        if (due && ++turnOf % 8) return herbs.update(leafy, eye, false);
        herbs.clear();
        for (const [d, i, j] of around) { const c = cells.get(i + ":" + j); if (!c) continue; for (const o of c.tall) herbs.add(o); if (d <= NEAR) for (const o of c.small) herbs.add(o); }
        fresh = true;
      }
      herbs.update(leafy, eye, fresh);
    },
  };
}
