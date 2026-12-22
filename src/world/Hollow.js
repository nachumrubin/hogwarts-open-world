// Aragog's Hollow: ancient trees with a closed roof, and what lives beneath.
// Everything is grown here from seeds. The bark is a CC0 Poly Haven scan.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { scene, camera, clock, day, paint } from "../kit";
import { height, noise, rand, range, seeded, pick } from "../land";
import { sweep } from "../sculpt";
import { nearTree, register } from "./WorldPopulator";
import { sketch, blade } from "./BogFloor";
import { den, fromDescent, gloom, shroud } from "./HollowLand";

const { PI, sin, cos, hypot, abs, max, min, exp, floor } = Math;
const smooth = T.MathUtils.smoothstep; // (x, low, high)
const V = (x, y, z) => new T.Vector3(x, y, z);
const TALL = 30; // Authored height of a tree in metres.

// ---- Shapes -------------------------------------------------------------
// A bark-covered tube along a list of [point, radius].
function tube(line, sides, out, grain = 0.32) {
  const base = out.pos.length / 3, tangent = V(), side = V(1, 0, 0), cross = V(), p = V();
  let along = 0;
  line.forEach(([at, r], i) => {
    tangent.subVectors(line[min(i + 1, line.length - 1)][0], line[max(i - 1, 0)][0]).normalize();
    if (abs(side.dot(tangent)) > 0.95) side.set(tangent.y, tangent.z, tangent.x);
    side.addScaledVector(tangent, -side.dot(tangent)).normalize();
    cross.crossVectors(tangent, side);
    if (i) along += at.distanceTo(line[i - 1][0]);
    const wraps = max(1, Math.round(line[0][1] * 2 * PI * grain));
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * 2 * PI;
      p.copy(at).addScaledVector(side, cos(a) * r).addScaledVector(cross, sin(a) * r);
      out.pos.push(p.x, p.y, p.z);
      out.uv.push((k / sides) * wraps, along * grain);
      if (i && k) {
        const n = base + i * (sides + 1) + k;
        out.index.push(n - sides - 2, n - sides - 1, n, n - sides - 2, n, n - 1);
      }
    }
  });
}
function finish(out) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(out.pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(out.uv, 2));
  g.setIndex(out.index);
  g.computeVertexNormals();
  return g;
}
const blank = () => ({ pos: [], uv: [], index: [] });
// The skeleton is grown once and skinned at three levels of detail.
function skeleton(seed, dead) {
  return seeded(seed, () => {
    const lean = range(-1.6, 1.6), lean2 = range(-1.6, 1.6), phase = range(0, 6), R = range(1.25, 1.6);
    const twist = range(-0.09, 0.09), lobes = [], n = Math.round(range(5, 7.4));
    const spine = (h) => V(
      lean * max(0, h / TALL) ** 1.6 + 0.42 * sin(h * 0.23 + phase) * smooth(h, 0, 7),
      h,
      lean2 * max(0, h / TALL) ** 1.6 + 0.42 * cos(h * 0.19 + phase * 2) * smooth(h, 0, 7));
    for (let i = 0; i < n; i++)
      lobes.push({ a: (i / n) * 2 * PI + range(-0.3, 0.3), reach: range(0.8, 2), high: range(1, 2.6), sharp: range(5, 11) });
    const girth = (h) => R * (1 - 0.66 * max(0, h / TALL) ** 0.85);
    const radius = (h, a) => {
      let r = girth(h);
      const q = a - twist * h;
      for (const l of lobes) r += l.reach * exp(-max(0, h + 0.3) / l.high) * max(0, cos((q - l.a))) ** l.sharp;
      // Old folds run up the trunk, and burrs swell from it.
      r += 0.09 * R * sin(q * 7 + h * 0.13) + 0.06 * R * sin(q * 13 - h * 0.21 + phase);
      r += 0.28 * R * max(0, noise(cos(q) * 1.4 + seed, h * 0.24 + sin(q) * 1.4) - 0.22);
      return r;
    };
    // Roots snake away from the buttresses and fork.
    const roots = [];
    const creep = (x, z, a, r, len, depth, y0) => {
      const line = [], steps = depth ? 5 : 8;
      let u = x, v = z, turn = 0;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        line.push([V(u, y0 * (1 - t) ** 3 + 0.14 * sin(k * 1.9 + a * 3) * t + 0.12 - 0.5 * t * t, v), max(0.02, r * (1 - t) ** 0.75)]);
        turn += range(-0.42, 0.42);
        a += turn * 0.45;
        u += cos(a) * (len / steps);
        v += sin(a) * (len / steps);
        if (!depth && k > 1 && k < 6 && rand() < 0.45)
          creep(u, v, a + pick([-1, 1]) * range(0.4, 0.9), r * (1 - t) * 0.6, len * range(0.3, 0.55), 1, line[k][0].y);
      }
      roots.push({ line, depth });
    };
    for (const l of lobes) {
      const r = R + l.reach * 0.55;
      creep(cos(l.a) * r, sin(l.a) * r, l.a, range(0.3, 0.52), range(3.2, 7), 0, 0.5);
    }
    // Boughs wander like arthritic fingers. Low ones died long ago.
    const boughs = [], tips = [], hooks = [];
    const wander = (at, dir, len, r, depth, live) => {
      const steps = [7, 5, 3][depth], line = [], p = at.clone(), d = dir.clone();
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        line.push([p.clone(), max(0.012, r * (1 - t) ** 0.7 * (1 + 0.16 * sin(k * 2.6 + r * 40)))]);
        if (k === steps) break;
        d.x += range(-0.42, 0.42);
        d.z += range(-0.42, 0.42);
        d.y += range(-0.36, 0.34) + (live ? 0.05 : depth ? -0.13 : 0.02);
        d.normalize();
        p.addScaledVector(d, len / steps);
        if (depth < 2 && k > 0) {
          const kids = depth ? 1 : k % 2 ? 1 : 2;
          for (let j = 0; j < kids; j++) {
            const e = d.clone().add(V(range(-1, 1), range(live ? -0.35 : -0.8, live ? 0.75 : 0.35), range(-1, 1)).multiplyScalar(0.9)).normalize();
            wander(p, e, len * range(0.3, 0.52), line[k][1] * range(0.42, 0.62), depth + 1, live);
          }
        }
      }
      boughs.push({ line, depth });
      if (live && depth === 1) tips.push(p.clone());
      if (depth < 2 && p.y < 21) hooks.push(line[min(steps, 3)][0].clone());
    };
    const count = dead ? 9 : 11;
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1), h = 5.2 + 21.5 * u + range(-0.8, 0.8), a = i * 2.4 + range(-0.4, 0.4);
      const live = !dead && h > 13.5;
      wander(spine(h), V(cos(a), range(0.02, 0.5) + u * 0.35, sin(a)).normalize(),
        (live ? range(7.5, 11) : range(3.6, 7.8)) * (1 - 0.25 * u), girth(h) * range(0.32, 0.48), 0, live);
    }
    return { spine, radius, roots, boughs, tips, hooks, seed };
  });
}
function skin(tree, level) {
  const out = blank(), rows = [34, 15, 8][level], around = [40, 16, 7][level];
  const base = 0;
  for (let i = 0; i <= rows; i++) {
    const h = -1.6 + (TALL + 0.6) * (i / rows) ** 1.75, c = tree.spine(h);
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * 2 * PI, r = i === rows ? 0.02 : tree.radius(h, a);
      out.pos.push(c.x + cos(a) * r, h, c.z + sin(a) * r);
      out.uv.push((k / around) * 4, h * 0.3);
      if (i && k) {
        const n = base + i * (around + 1) + k;
        out.index.push(n - around - 2, n - 1, n, n - around - 2, n, n - around - 1);
      }
    }
  }
  const thin = (line, step) => line.filter((_, i) => i % step === 0 || i === line.length - 1);
  for (const { line, depth } of tree.roots)
    if (level === 0) tube(line, depth ? 5 : 8, out);
    else if (level === 1 && !depth) tube(thin(line, 2), 4, out);
  for (const { line, depth } of tree.boughs) {
    if (level === 0) tube(line, [9, 5, 3][depth], out);
    else if (level === 1 && depth < 2) tube(thin(line, 2), depth ? 3 : 5, out);
    else if (level === 2 && !depth) tube(thin(line, 3), 3, out);
  }
  return finish(out);
}
// Quads that face up and down through the crown, closing the roof.
function crown(tree, level, count) {
  return seeded(tree.seed + 77, () => {
    const pos = [], uv = [], normal = [], index = [], x = V(), y = V(), turn = new T.Quaternion(), e = new T.Euler();
    const card = (c, size, tilt) => {
      turn.setFromEuler(e.set(-PI / 2 + range(-tilt, tilt), range(-tilt, tilt), range(0, 6.28), "YXZ"));
      x.set(size, 0, 0).applyQuaternion(turn);
      y.set(0, size, 0).applyQuaternion(turn);
      const n = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(c.x + (x.x * u + y.x * v) / 2, c.y + (x.y * u + y.y * v) / 2, c.z + (x.z * u + y.z * v) / 2);
        uv.push((u + 1) / 2, (v + 1) / 2);
        const m = V(c.x + (x.x * u + y.x * v) * 0.4, 9 + (y.y * v + x.y * u) * 0.6, c.z + (x.z * u + y.z * v) * 0.4).normalize();
        normal.push(m.x, m.y, m.z);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    for (let i = 0; i < count; i++) {
      const t = tree.tips[floor((i / count) * tree.tips.length)] ?? V(0, 22, 0);
      const c = t.clone().add(V(range(-1.8, 1.8), range(-0.5, 1.9), range(-1.8, 1.8)));
      card(c, range(4.2, 6.6) * (level === 2 ? 1.75 : 1), i % 3 ? 0.55 : 1.25);
    }
    // A cap over the middle, so the trunk never opens a hole in the roof.
    for (let i = 0; i < (level === 2 ? 4 : 13); i++) {
      const a = i * 2.4, r = Math.sqrt(i) * 1.7;
      card(V(cos(a) * r, 28.4 - r * 0.32 + range(-0.8, 0.8), sin(a) * r), (level === 2 ? 11 : 6.4), 0.4);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    g.setIndex(index);
    return g;
  });
}
// Lichen and torn silk trailing from the boughs.
function beard(tree) {
  return seeded(tree.seed + 31, () => {
    const pos = [], uv = [], index = [];
    for (let i = 0; i < 26 && tree.hooks.length; i++) {
      const c = pick(tree.hooks), a = range(0, 3.14), w = range(0.5, 1.3), l = range(1.2, 4.2);
      const n = pos.length / 3, dx = cos(a) * w, dz = sin(a) * w, u = rand() < 0.5 ? 0 : 0.5;
      pos.push(c.x - dx, c.y + 0.1, c.z - dz, c.x + dx, c.y + 0.1, c.z + dz, c.x + dx * 0.9, c.y - l, c.z + dz * 0.9, c.x - dx * 0.9, c.y - l, c.z - dz * 0.9);
      uv.push(u, 1, u + 0.5, 1, u + 0.5, 0, u, 0);
      index.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });
}

// ---- Painted textures ---------------------------------------------------
const leafCard = () => seeded(4711, () => paint(1024, 1024, (g) => {
  g.lineCap = "round";
  const spray = (x, y, a, len, w, depth) => {
    g.strokeStyle = "#1c1711";
    for (let k = 0; k < 7; k++) {
      const X = x + cos(a) * (len / 7), Y = y + sin(a) * (len / 7);
      g.lineWidth = max(1.2, w * (1 - k / 8));
      g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke();
      x = X; y = Y;
      a += range(-0.25, 0.25);
      if (depth) spray(x, y, a + pick([-1, 1]) * range(0.5, 1.1), len * range(0.35, 0.6), w * 0.55, depth - 1);
      if (depth < 2) for (let j = 0; j < 5; j++) {
        const b = a + range(-1.9, 1.9), l = range(15, 34), v = range(0.6, 1.15), dry = rand() < 0.14;
        const X2 = x + cos(b) * 9, Y2 = y + sin(b) * 9;
        g.fillStyle = `rgb(${(dry ? 104 : 47) * v},${(dry ? 78 : 66) * v},${(dry ? 40 : 34) * v})`;
        g.beginPath();
        g.moveTo(X2, Y2);
        g.quadraticCurveTo(X2 + cos(b + 0.55) * l * 0.62, Y2 + sin(b + 0.55) * l * 0.62, X2 + cos(b) * l, Y2 + sin(b) * l);
        g.quadraticCurveTo(X2 + cos(b - 0.55) * l * 0.62, Y2 + sin(b - 0.55) * l * 0.62, X2, Y2);
        g.fill();
      }
    }
  };
  for (let i = 0; i < 9; i++) spray(512, 512, (i / 9) * 6.28 + range(-0.2, 0.2), range(330, 430), 11, 2);
}));
const beardCard = () => seeded(88, () => paint(512, 512, (g) => {
  for (const u of [0, 256])
    for (let i = 0; i < 95; i++) {
      let x = u + 128 + range(-1, 1) * range(20, 112), y = 0;
      const l = range(120, 500) * (1 - abs(x - u - 128) / 210), c = u ? [176, 180, 172] : [92, 96, 74], v = range(0.5, 1.1);
      g.strokeStyle = `rgba(${c.map((q) => floor(q * v)).join()},${range(0.5, 1)})`;
      g.lineWidth = range(1, 3.6);
      g.beginPath(); g.moveTo(x, y);
      while (y < l) { x += range(-5, 5); y += 16; g.lineTo(x, y); }
      g.stroke();
    }
}));
// One old orb web, torn in places.
const orbCard = () => seeded(606, () => paint(1024, 1024, (g) => {
  const spokes = 27, bend = Array.from({ length: spokes }, () => range(-0.07, 0.07)), long = bend.map(() => range(410, 508));
  const at = (k, r) => { const i = ((k % spokes) + spokes) % spokes, a = (k / spokes) * 6.2832 + bend[i]; return [512 + cos(a) * r, 512 + sin(a) * r]; };
  g.strokeStyle = "rgba(255,255,255,.85)";
  for (let k = 0; k < spokes; k++) {
    g.lineWidth = range(1.6, 3.4);
    g.beginPath(); g.moveTo(512, 512); g.lineTo(...at(k, long[k])); g.stroke();
  }
  for (let r = 18; r < 470; r += 6 + r * 0.03)
    for (let k = 0; k < spokes; k++) {
      if (noise(k * 0.42 + 3, r * 0.011) > 0.34 || r > min(long[k], long[(k + 1) % spokes])) continue;
      const a = at(k, r + range(-2, 2)), b = at(k + 1, r + range(-2, 2));
      g.strokeStyle = `rgba(255,255,255,${range(0.35, 0.75)})`;
      g.lineWidth = range(1.1, 2.3);
      g.beginPath(); g.moveTo(...a);
      g.quadraticCurveTo(512 + ((a[0] + b[0]) / 2 - 512) * 0.955, 512 + ((a[1] + b[1]) / 2 - 512) * 0.955, ...b);
      g.stroke();
    }
}));
// Years of silk laid over silk: a grey sheet with holes in it.
const sheetCard = () => seeded(909, () => {
  const map = paint(1024, 1024, (g, w, h) => {
    for (let i = 0; i < 1500; i++) {
      const x = range(-200, 1224), y = range(-200, 1224), a = range(-0.65, 0.65) + (rand() < 0.4 ? 1.57 : 0), l = range(200, 900);
      g.strokeStyle = `rgba(255,255,255,${range(0.05, 0.34)})`;
      g.lineWidth = range(0.8, 2.8);
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + cos(a) * l * 0.5 + range(-70, 70), y + sin(a) * l * 0.5 + range(-70, 70), x + cos(a) * l, y + sin(a) * l);
      g.stroke();
    }
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 46; i++) {
      const x = range(0, w), y = range(0, h), r = range(16, 78), f = g.createRadialGradient(x, y, r * 0.55, x, y, r);
      f.addColorStop(0, "rgba(0,0,0,1)"); f.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
});

// ---- Materials ----------------------------------------------------------
// Everything below the roof takes the hollow's own shade.
function shaded(material, key, { vertex = "", fragment = "", head = "", dark = 0.42 } = {}) {
  material.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.uniforms.daylight = day;
    s.vertexShader = "uniform float time;varying vec3 hp;\n" + head + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      ${vertex}
      #ifdef USE_INSTANCING
      hp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
      hp=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif`);
    s.fragmentShader = "uniform float daylight;varying vec3 hp;\n" + shroud + s.fragmentShader
      .replace("#include <map_fragment>", `#include <map_fragment>
      ${fragment}
      diffuseColor.rgb*=mix(1.,${dark.toFixed(2)},den(hp));`);
  };
  material.customProgramCacheKey = () => "hollow " + key;
  return material;
}
// Follow the slope under the roots, leaving the trunk upright.
const settle = `float reach=length(position.xz);
      transformed.y+=dot(slope,position.xz)*smoothstep(1.1,2.6,reach)*(1.-smoothstep(.6,3.4,position.y));`;
const creak = `float high=smoothstep(4.,28.,position.y);
      #ifdef USE_INSTANCING
      float beat=time*.34+instanceMatrix[3].x*.4+instanceMatrix[3].z*.27;
      transformed.xz+=high*high*.34*vec2(sin(beat),cos(beat*.83));
      #endif
`;

// ---- The wood -----------------------------------------------------------
function plant() {
  return seeded(3131, () => {
    const trees = [];
    const add = (x, z, s, wide, dead) => {
      const e = 2.2, slope = [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)];
      const steep = min(1, hypot(...slope));
      const r = 1.75 * s * wide;
      const t = { x, z, y: height(x, z) - 0.25 - steep * 0.5, s, wide, slope, r, turn: range(0, 6.28), dead, shape: 0, shade: range(0.72, 1.12) };
      t.shape = dead ? pick([5, 6]) : floor(rand() * 5);
      trees.push(t);
      register({ x, z, r, y: t.y, h: TALL * s, type: "ancient" });
    };
    const clear = (x, z, r, gap) => fromDescent(x, z) > r + 1.9 && !trees.some((t) => hypot(t.x - x, t.z - z) < gap + t.r + r);
    // The oldest stand round the lair itself. The way in stays open to the west.
    for (let i = 0; i < 9; i++) {
      const a = PI + ((i + 0.5) / 9) * 2 * PI + range(-0.06, 0.06), d = range(17.2, 19.6);
      add(den.x + cos(a) * d, den.z + sin(a) * d, range(1.02, 1.16), range(1.2, 1.5), i === 4);
    }
    // Pairs lean over the descent like gateposts.
    for (const [x, z] of [[806, 94.6], [809, 105.6], [823, 105.2], [826, 94.3], [840, 94.6], [843, 105.6], [856, 105.2], [857, 94.2]])
      add(x, z + range(-0.3, 0.3), range(0.88, 1.02), range(0.95, 1.12), rand() < 0.25);
    for (let i = 0; i < 9000 && trees.length < 178; i++) {
      const a = range(0, 6.2832), d = 15 + 67 * Math.sqrt(rand()), x = den.x + cos(a) * d, z = den.z + sin(a) * d;
      // Younger and closer together up on the rim, where they wall off the view.
      const deep = smooth(-height(x, z), -42, -22), s = 0.62 + 0.4 * deep + range(-0.07, 0.09), wide = range(0.78, 1.15);
      const r = 1.75 * s * wide;
      if (d < 20 && d > 0 || !clear(x, z, r, 2.1 + 2.4 * deep)) continue;
      if (nearTree(x, z, (t, q) => t.type !== "ancient" && q < 9)) continue;
      add(x, z, s, wide, deep > 0.5 && rand() < 0.09);
    }
    return trees;
  });
}
async function grow(trees, group, maps, pause) {
  const shapes = [];
  for (let i = 0; i < 7; i++) {
    const tree = skeleton(501 + i * 37, i > 4);
    shapes.push({
      tree,
      bark: [0, 1, 2].map((l) => skin(tree, l)),
      leaves: i > 4 ? null : [crown(tree, 0, 92), null, crown(tree, 2, 20)],
      beard: beard(tree),
    });
    await pause();
  }
  const bark = shaded(new T.MeshStandardMaterial({ map: maps.bark, normalMap: maps.normal, roughness: 0.94, color: new T.Color(1.85, 1.75, 1.66) }), "bark", {
    head: "attribute vec2 slope;\n", vertex: creak + "\n" + settle, dark: 1,
    // Damp moss low down and on upward faces.
    fragment: `float damp=smoothstep(.05,.8,normalize(vNormal).y)*.55+.3*(1.-smoothstep(0.,5.,hp.y-20.));
      damp*=smoothstep(-.35,.5,sin(hp.x*1.1+sin(hp.z*1.7))*sin(hp.z*1.3+hp.y*.9));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.105,.035),damp*.75);`,
  });
  const foliage = { map: maps.leaf, alphaTest: 0.34, side: T.DoubleSide };
  const leaves = shaded(new T.MeshLambertMaterial(foliage), "leaf", { vertex: creak, dark: 0.3 });
  const bearded = shaded(new T.MeshLambertMaterial({ map: maps.beard, alphaTest: 0.3, side: T.DoubleSide }), "beard", {
    vertex: `${creak}
      #ifdef USE_INSTANCING
      transformed.xz+=(1.-uv.y)*.16*vec2(sin(beat*2.3+position.x),cos(beat*1.9+position.z));
      #endif`, dark: 0.5 });
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: maps.leaf, alphaTest: 0.34, side: T.DoubleSide });
  const sets = shapes.map((shape, i) => {
    const mine = trees.filter((t) => t.shape === i);
    const make = (geometry, material, shadow) => {
      const g = geometry.clone();
      const slope = new T.InstancedBufferAttribute(new Float32Array(mine.length * 2), 2).setUsage(T.DynamicDrawUsage);
      g.setAttribute("slope", slope);
      const mesh = new T.InstancedMesh(g, material, max(1, mine.length));
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max(1, mine.length) * 3), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      if (material === leaves) mesh.customDepthMaterial = depth;
      mesh.count = 0;
      group.add(mesh);
      return mesh;
    };
    return {
      mine,
      bark: shape.bark.map((g, l) => make(g, bark, l === 1)),
      leaves: shape.leaves && [make(shape.leaves[0], leaves, true), null, make(shape.leaves[2], leaves, false)],
      beard: make(shape.beard, bearded, false),
    };
  });
  const pose = new T.Object3D(), tone = new T.Color();
  for (const t of trees) {
    pose.position.set(t.x, t.y, t.z);
    pose.rotation.set(0, t.turn, 0);
    pose.scale.set(t.s * t.wide, t.s, t.s * t.wide);
    pose.updateMatrix();
    t.matrix = pose.matrix.clone();
    // Rotate the ground slope into the tree's own frame.
    const c = cos(t.turn), s = sin(t.turn);
    t.local = [(t.slope[0] * c - t.slope[1] * s) * t.wide, (t.slope[0] * s + t.slope[1] * c) * t.wide];
    t.hooks = shapes[t.shape].tree.hooks;
  }
  const frustum = new T.Frustum(), ball = new T.Sphere(), view = new T.Matrix4();
  return () => {
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const c = camera.position;
    for (const set of sets) {
      const all = [...set.bark, ...(set.leaves ?? []), set.beard].filter(Boolean);
      for (const m of all) m.count = 0;
      const put = (m, t, v) => {
        m.setMatrixAt(m.count, t.matrix);
        m.geometry.attributes.slope.setXY(m.count, ...t.local);
        m.setColorAt(m.count++, tone.setScalar(v));
      };
      for (const t of set.mine) {
        const d = hypot(t.x - c.x, t.z - c.z);
        ball.center.set(t.x, t.y + 15 * t.s, t.z);
        ball.radius = 21 * t.s;
        // The roof overhead keeps casting shadow when you look away from it.
        if (d > 40 && !frustum.intersectsSphere(ball)) continue;
        const level = d < 24 ? 0 : d < 95 ? 1 : 2;
        put(set.bark[level], t, t.shade);
        if (set.leaves) put(set.leaves[level === 2 ? 2 : 0], t, t.shade);
        if (d < 62) put(set.beard, t, 1);
      }
      for (const m of all) {
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.slope.needsUpdate = true;
      }
    }
  };
}

// ---- Silk ---------------------------------------------------------------
// A sagging patch between four corners.
function patch(out, a, b, c, d, sag, [u0, v0, u1, v1] = [0, 0, 1, 1], n = 9) {
  const base = out.pos.length / 3, p = V(), q = V(), across = V().subVectors(b, a), out3 = V(-across.z, 0, across.x).normalize();
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      // Edges pull in toward the middle, as silk does between its anchors.
      const u = i / n, v = j / n, pinch = 0.16 * sin(v * PI) * (0.5 - u) + 0, lift = 0.16 * sin(u * PI) * (0.5 - v);
      p.lerpVectors(a, b, u + pinch);
      q.lerpVectors(d, c, u + pinch);
      p.lerp(q, v + lift).addScaledVector(out3, sag * sin(u * PI) * sin(v * PI));
      p.y -= abs(sag) * 0.6 * sin(u * PI) * sin(v * PI);
      out.pos.push(p.x, p.y, p.z);
      out.uv.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
      if (i && j) {
        const k = base + j * (n + 1) + i;
        out.index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    }
}
function spin(trees, group, maps) {
  const orbs = blank(), sheets = blank(), threads = [];
  seeded(7272, () => {
    for (const t of trees) {
      const d = hypot(t.x - den.x, t.z - den.z);
      if (d > 66) continue;
      const near = trees.filter((o) => o !== t && o.x > t.x - 0.01)
        .map((o) => [o, hypot(o.x - t.x, o.z - t.z)]).filter(([, q]) => q < 15).sort((a, b) => a[1] - b[1]);
      for (const [o] of near.slice(0, 3)) {
        if (rand() > 0.9 - d * 0.0075) continue;
        const ax = o.x - t.x, az = o.z - t.z, l = hypot(ax, az), ux = ax / l, uz = az / l;
        const from = V(t.x + ux * t.r * 0.9, 0, t.z + uz * t.r * 0.9), to = V(o.x - ux * o.r * 0.9, 0, o.z - uz * o.r * 0.9);
        const low = max(height(from.x, from.z), height(to.x, to.z), height((from.x + to.x) / 2, (from.z + to.z) / 2));
        // Over the path the silk hangs just above head height.
        let crosses = false;
        for (let k = 0; k <= 8; k++) if (fromDescent(from.x + (to.x - from.x) * (k / 8), from.z + (to.z - from.z) * (k / 8)) < 2.4) crosses = true;
        const floor0 = low + (crosses ? range(3.1, 4.2) : range(0.2, 1.8)), top = floor0 + range(3.2, 6.5);
        const at = (p, y) => V(p.x, y, p.z);
        const a = at(from, floor0 + range(-0.2, 0.6)), b = at(to, floor0 + range(-0.2, 0.6)), c = at(to, top + range(-1, 1)), e = at(from, top + range(-1, 1));
        if (rand() < 0.45) patch(orbs, a, b, c, e, range(-0.5, 0.5));
        else {
          const u = rand(), v = rand(), k = range(0.5, 0.9);
          patch(sheets, a, b, c, e, range(-1.5, 1.5), [u, v, u + k * l * 0.11, v + k]);
        }
        for (let k = 0; k < 3; k++) threads.push(at(from, floor0 + range(0, 8)), at(to, floor0 + range(0, 8)));
      }
      // Tents of silk slope from the trunk to the roots.
      if (rand() < 0.5 - d * 0.004 && fromDescent(t.x, t.z) > t.r + 5) {
        const a = range(0, 6.28), w = range(0.5, 0.9), r = t.r + range(1.8, 3.4);
        const foot = (q) => { const x = t.x + cos(q) * r, z = t.z + sin(q) * r; return V(x, height(x, z) + 0.05, z); };
        const head = (q) => V(t.x + cos(q) * t.r * 0.86, t.y + range(2.4, 4.6), t.z + sin(q) * t.r * 0.86);
        patch(sheets, foot(a - w), foot(a + w), head(a + w * 0.6), head(a - w * 0.6), -0.5, [0.1, 0.2, 0.8, 0.8]);
      }
    }
  });
  // The lair: a domed web, open toward whoever comes down the path.
  const dome = seeded(4242, () => {
    const out = blank(), rows = 16, around = 44;
    for (let shell = 0; shell < 2; shell++) {
      const base = out.pos.length / 3;
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= around; i++) {
          const a = (i / around) * 2 * PI, up = (j / rows) * PI * 0.5, w = noise(cos(a) * 2 + shell * 5, sin(a) * 2 + j * 0.23);
          const rib = 0.35 * max(0, cos(a * 7)) ** 4 * cos(up);
          const r = (8.6 - shell * 0.6 + w * 0.8 + rib) * (1 + 0.3 * (1 - j / rows) ** 4);
          out.pos.push(cos(a) * cos(up) * r, sin(up) * r * 0.92 - 0.2, sin(a) * cos(up) * r);
          out.uv.push((i / around) * 5, (j / rows) * 1.7 + shell * 0.4);
          const open = abs(Math.atan2(sin(a - PI / 2), cos(a - PI / 2))) < 0.92 - j * 0.07;
          if (i && j && !open) {
            const k = base + j * (around + 1) + i;
            out.index.push(k - around - 2, k - around - 1, k, k - around - 2, k, k - 1);
          }
        }
    }
    return finish(out);
  });
  dome.translate(den.x - 0.5, den.y, den.z - 6.6);
  const sway = `transformed+=normal*.09*sin(time*.7+position.x*.6+position.y*.9)*sin(uv.x*3.14);`;
  const look = { transparent: true, side: T.DoubleSide, depthWrite: false };
  // Silk catches what little light there is.
  const silk = (map, opacity, key) => shaded(new T.MeshBasicMaterial({ ...look, map, opacity }), "silk " + key, { vertex: sway, dark: 0.6,
    fragment: "diffuseColor.a*=smoothstep(.6,2.6,length(hp-cameraPosition));" });
  const material = { orb: silk(maps.orb, 0.72, "orb"), sheet: silk(maps.sheet, 0.6, "sheet"), dome: silk(maps.sheet, 0.95, "dome") };
  const line = new T.LineBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false });
  for (const [g, m] of [[finish(orbs), material.orb], [finish(sheets), material.sheet], [dome, material.dome]]) {
    const mesh = new T.Mesh(g, m);
    mesh.renderOrder = 2;
    group.add(mesh);
  }
  group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(threads), line));
  return () => {
    const v = 0.07 + 0.5 * day.value;
    for (const m of Object.values(material)) m.color.setRGB(v * 0.93, v, v * 0.98);
    line.color.setScalar(v);
  };
}

// ---- What the spiders left ---------------------------------------------
// Prey hangs in silk. Some bundles still have a recognisable outline.
function larder(trees, group, maps) {
  const wrap = (profile, wide) => {
    const out = blank(), rows = 18, around = 14;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= around; i++) {
        const t = j / rows, a = (i / around) * 2 * PI;
        const r = profile(t) * (1 + 0.1 * noise(cos(a) * 1.5 + wide * 9, t * 6 + sin(a)) + 0.035 * sin(t * 42 + a * 2));
        out.pos.push(cos(a) * r * wide, -t, sin(a) * r);
        out.uv.push((i / around) * 1.2, t * 1.1);
        if (i && j) {
          const k = j * (around + 1) + i;
          out.index.push(k - around - 2, k - 1, k, k - around - 2, k, k - around - 1);
        }
      }
    // The thread it hangs by, up into the dark.
    tube([[V(0, 9, 0), 0.006], [V(0, 4, 0), 0.007], [V(0, -0.02, 0), 0.012]], 3, out);
    return finish(out);
  };
  const bump = (t, c, w) => exp(-(((t - c) / w) ** 2));
  const shapes = [
    wrap((t) => 0.27 * sin(PI * t) ** 0.6 * (1 - 0.3 * t) + 0.004, 1),
    // Feet up, shoulders and head below.
    wrap((t) => (0.075 + 0.05 * smooth(t, 0.05, 0.4) + 0.085 * bump(t, 0.68, 0.15) + 0.035 * bump(t, 0.93, 0.05)) * smooth(t, 0, 0.05) * smooth(1 - t, 0, 0.045) - 0.05 * bump(t, 0.855, 0.03) + 0.004, 1.45),
    wrap((t) => 0.36 * sin(PI * t ** 0.7) ** 0.8 + 0.004, 1.25),
  ];
  const material = shaded(new T.MeshLambertMaterial({ color: new T.Color(1.5, 1.52, 1.42), map: maps.wrap }), "larder", {
    vertex: `float swing=time*.6+instanceMatrix[3].x*1.7;
      float drop=1.-position.y;
      transformed.x+=.05*sin(swing)*drop;transformed.z+=.04*cos(swing*.8)*drop;`, dark: 0.62 });
  const list = seeded(1313, () => {
    const items = [];
    const hang = (x, z, y, size, kind) => items.push([x, y, z, size, kind, range(0, 6.28)]);
    // Along the descent, a little off the path, thicker as you near the lair.
    for (const [x, side, y, size, kind] of [[813, 2.9, 5.1, 0.8, 0], [830, -3.1, 4.6, 1.1, 2], [838, 3.3, 4.5, 1.9, 1], [848, -2.9, 4.1, 0.9, 0], [852, 3, 4.8, 1.3, 2], [860, -3.2, 4.2, 1.85, 1], [863, 3.4, 4.6, 0.8, 0]])
      hang(x, 100 + side, height(x, 100 + side) + y, size, kind);
    for (let i = 0; i < 400 && items.length < 52; i++) {
      const a = range(0, 6.28), d = range(9.5, 44), x = den.x + cos(a) * d, z = den.z + sin(a) * d;
      if (fromDescent(x, z) < 3 || d < 16 && sin(a) > 0.4 || nearTree(x, z, (t, q) => q < (t.r + 0.7) ** 2)) continue;
      const size = pick([0.6, 0.8, 1, 1.3, 1.9]);
      hang(x, z, height(x, z) + size + range(1.2, 5), size, size > 1.6 ? 1 : pick([0, 2]));
    }
    return items;
  });
  const pose = new T.Object3D();
  shapes.forEach((g, kind) => {
    const mine = list.filter((i) => i[4] === kind), mesh = new T.InstancedMesh(g, material, mine.length);
    mine.forEach(([x, y, z, size, , turn], i) => {
      pose.position.set(x, y, z);
      pose.rotation.set(0, turn, 0);
      pose.scale.set(size, size, size);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
}
// Ribs, skulls and long bones, grey with age, and two things people dropped.
function remains(group) {
  const tint = (g, c) => {
    const color = new T.Color(c), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) color.toArray(a, i);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    return g;
  };
  const bone = 0x8d8672, part = (...a) => tint(sweep(0, ...a)[0], bone);
  const ball = (c, x, y, z, a, b, d) => tint(new T.SphereGeometry(1, 12, 9).scale(a, b, d).translate(x, y, z), c);
  const strip = (g) => { const q = g.index ? g.toNonIndexed() : g; return q; };
  const ribs = [part([[0, 0.5, -0.95, 0.05], [0, 0.56, 0, 0.055], [0, 0.42, 1.05, 0.04]], 10, 6)];
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
    if ((i === 2 && s > 0) || (i === 6 && s < 0)) continue;
    const z = -0.75 + i * 0.2, w = 0.34 + 0.16 * sin((i / 7) * PI);
    ribs.push(part([[0, 0.53, z, 0.026], [s * w * 0.8, 0.52, z + 0.03, 0.024], [s * w * 1.12, 0.24, z + 0.09, 0.02], [s * w * 0.8, -0.05, z + 0.13, 0.01]], 7, 5));
  }
  const skull = [
    ball(bone, 0, 0.17, -0.06, 0.115, 0.115, 0.16), ball(bone, 0, 0.115, 0.17, 0.062, 0.062, 0.18),
    ball(0x0b0a08, 0.082, 0.17, 0.06, 0.034, 0.036, 0.036), ball(0x0b0a08, -0.082, 0.17, 0.06, 0.034, 0.036, 0.036), ball(0x0b0a08, 0, 0.13, 0.335, 0.03, 0.022, 0.02),
  ];
  for (const s of [-1, 1]) {
    skull.push(part([[s * 0.07, 0.25, -0.1, 0.022], [s * 0.2, 0.46, -0.24, 0.019], [s * 0.33, 0.72, -0.2, 0.013], [s * 0.3, 0.95, -0.04, 0.004]], 9, 5));
    for (const [y, l] of [[0.46, 0.2], [0.66, 0.17]])
      skull.push(part([[s * (y * 0.42), y, -0.23, 0.013], [s * (y * 0.42 + 0.04), y + l * 0.6, -0.1, 0.009], [s * y * 0.44, y + l, 0.03, 0.003]], 5, 4));
  }
  const long = [part([[0, 0.05, -0.3, 0.055], [0.01, 0.05, -0.24, 0.028], [0.02, 0.05, 0.2, 0.026], [0, 0.05, 0.3, 0.052]], 8, 6)];
  const material = shaded(new T.MeshLambertMaterial({ vertexColors: true }), "bone", { dark: 0.6 });
  const lay = (parts, places) => {
    const mesh = new T.InstancedMesh(mergeGeometries(parts.map(strip)), material, places.length), pose = new T.Object3D();
    places.forEach(([x, z, s, turn, roll = 0], i) => {
      pose.position.set(x, height(x, z) - 0.02, z);
      pose.rotation.set(0, turn, roll, "YXZ");
      pose.scale.setScalar(s);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  seeded(2020, () => {
    lay(ribs, [[846.5, 97.6, 1, 0.7, 0.4], [866, 103.4, 1.35, 2.2, -0.3], [873, 91.5, 1.5, 0.3, 1.2], [889.5, 97, 1.1, 1.4, 0.5], [886, 107.5, 0.9, 4, -0.9]]);
    lay(skull, [[847.6, 98.3, 1, 1.2, 0.3], [868, 102.4, 1.2, -1.9, -0.4], [874.6, 105.5, 0.9, 2.4, 1], [887.6, 99.6, 1.1, 0.4, 0.2], [872.5, 95, 1.2, 0.9, -0.2], [832, 102.2, 0.8, 4.2, 0.9]]);
    lay(long, Array.from({ length: 64 }, () => {
      const a = range(0, 6.28), d = 3 + 13 * rand() ** 0.7;
      return [den.x + cos(a) * d, den.z + sin(a) * d * 0.9, range(0.5, 1.25), range(0, 6.28)];
    }).concat([[845.4, 98.8, 0.9, 1], [848, 97, 0.8, 2.5], [833, 101.6, 0.7, 0.5]]));
  });
  // Someone's broom, snapped in the silk, and someone's lantern, still burning.
  const wood = 0x4d331d, twig = 0x6d5230, broom = [tint(sweep(0, [[0, 0, -0.72, 0.017], [0.02, 0.01, -0.1, 0.018], [0, 0, 0.5, 0.017]], 8, 6)[0], wood)];
  broom.push(tint(sweep(0, [[0.05, -0.16, -0.72, 0.016], [0.02, -0.52, -0.85, 0.014], [0, -0.78, -0.95, 0.012]], 6, 6)[0], wood));
  seeded(5, () => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.02 + 0.004 * i; broom.push(tint(sweep(0, [[cos(a) * r * 0.4, sin(a) * r * 0.4, 0.46, 0.006], [cos(a) * r, sin(a) * r, 0.75, 0.005], [cos(a) * r * range(0.4, 1.1), sin(a) * r, range(0.95, 1.12), 0.002]], 4, 3)[0], twig)); } });
  const lost = new T.Mesh(mergeGeometries(broom.map(strip)), material);
  lost.position.set(858, height(858, 103.1) + 2.5, 103.1);
  lost.rotation.set(0.5, 0.6, 0.9);
  group.add(lost);
  const iron = 0x1d1b19, frame = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) frame.push(tint(new T.BoxGeometry(0.014, 0.24, 0.014).translate(x * 0.07, 0.14, z * 0.07), iron));
  frame.push(tint(new T.BoxGeometry(0.18, 0.025, 0.18).translate(0, 0.015, 0), iron), tint(new T.ConeGeometry(0.13, 0.09, 4).rotateY(PI / 4).translate(0, 0.305, 0), iron), tint(new T.TorusGeometry(0.06, 0.008, 5, 14).translate(0, 0.39, 0), iron));
  const lantern = new T.Mesh(mergeGeometries(frame.map(strip)), material);
  const at = [841.6, 102.35];
  lantern.position.set(at[0], height(...at) + 0.04, at[1]);
  lantern.rotation.set(0.24, 0.5, -0.3);
  const flame = new T.Mesh(new T.SphereGeometry(0.034, 8, 8).scale(1, 1.7, 1).translate(0, 0.13, 0), new T.MeshBasicMaterial({ color: 0xffb45a, fog: false }));
  lantern.add(flame);
  group.add(lantern);
  return lantern;
}
// Dead growth on the floor: bracken, leaf mould, pale fungus and thorns.
function undergrowth(group) {
  const make = {
    fern: () => sketch((tri) => {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, c = pick([0x3f3a24, 0x4c3b25, 0x353720]);
        const l = range(0.35, 0.75), h = range(0.2, 0.5), x = cos(a), z = sin(a);
        for (let k = 1; k < 9; k++) {
          const t = k / 9, y = h * sin(t * 2.5), r = l * t, w = 0.16 * sin(t * 3) + 0.02;
          for (const s of [-1, 1]) tri([[x * r, y, z * r], [x * (r + 0.05), y - 0.005, z * (r + 0.05)], [x * (r + 0.05) - z * w * s, y - 0.06 - rand() * 0.04, z * (r + 0.05) + x * w * s]], c, [0.7, 0.9, 1.1], [t, t, t]);
        }
      }
    }),
    litter: () => sketch((tri) => {
      for (let i = 0; i < 30; i++) {
        const a = range(0, 6.28), r = Math.sqrt(rand()) * 0.75, x = cos(a) * r, z = sin(a) * r, b = range(0, 6.28), s = range(0.04, 0.09), y = range(0.012, 0.04);
        const p = (q, k) => [x + cos(b + q) * s * k, y + range(0, 0.025), z + sin(b + q) * s * k];
        const c = pick([0x3c2c1d, 0x4b3823, 0x2d251b, 0x54452c]);
        tri([p(0, 1.2), p(1.7, 0.5), p(3.14, 1)], c);
        tri([p(0, 1.2), p(3.14, 1), p(-1.7, 0.5)], c, [0.85, 0.85, 0.85]);
      }
    }),
    fungus: () => sketch((tri) => {
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4, r = range(0.03, 0.2), x = cos(a) * r, z = sin(a) * r, h = range(0.05, 0.16), w = h * range(0.3, 0.5);
        for (let k = 0; k < 6; k++) {
          const p = k * 1.047, q = p + 1.047, u = (b, s, y) => [x + cos(b) * s, y, z + sin(b) * s];
          tri([u(p, 0.008, 0), u(q, 0.008, h), u(q, 0.008, 0)], 0x9a9484, [0.5, 1, 0.5]);
          tri([[x, h * 1.22, z], u(q, w, h * 0.92), u(p, w, h * 0.92)], 0x9d9786, [1.1, 0.75, 0.75]);
        }
      }
    }),
    // Bramble canes arch over and root again.
    thorn: () => sketch((tri) => {
      for (let i = 0; i < 7; i++) {
        const a = range(0, 6.28), l = range(1.2, 2.8), h = range(0.7, 1.7), c = pick([0x2c211c, 0x37271f, 0x2b2a1d]), x0 = range(-0.5, 0.5), z0 = range(-0.5, 0.5);
        let last;
        for (let k = 0; k <= 9; k++) {
          const t = k / 9, x = x0 + cos(a + 0.4 * t) * l * t, z = z0 + sin(a + 0.4 * t) * l * t, y = h * sin(t * PI) - 0.04, w = 0.022 * (1 - t * 0.6);
          const ring = [[x - sin(a) * w, y, z + cos(a) * w], [x + sin(a) * w, y, z - cos(a) * w], [x, y + w * 1.7, z]];
          if (last) {
            for (let j = 0; j < 3; j++) { const m = (j + 1) % 3; tri([last[j], ring[j], ring[m]], c); tri([last[j], ring[m], last[m]], c); }
            const s = k % 2 ? 1 : -1;
            tri([[x, y, z], [x + cos(a) * 0.03, y + 0.01, z + sin(a) * 0.03], [x - sin(a) * 0.07 * s, y + 0.05, z + cos(a) * 0.07 * s]], 0x4a3528);
          }
          last = ring;
        }
      }
    }),
  };
  const material = shaded(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), "floor", { dark: 0.62 });
  const cells = new Map(), pose = new T.Object3D(), CELL = 18;
  const put = (name, x, z, s, tall = 1) => {
    const i = floor(x / CELL), j = floor(z / CELL), key = i + ":" + j;
    if (!cells.has(key)) cells.set(key, { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, kinds: {} });
    const e = 0.4;
    pose.position.set(x, height(x, z) - 0.01, z);
    pose.rotation.set(-Math.atan((height(x, z + e) - height(x, z - e)) / (2 * e)), 0, Math.atan((height(x + e, z) - height(x - e, z)) / (2 * e)));
    pose.rotateY(range(0, 6.28));
    pose.scale.set(s, s * tall, s);
    pose.updateMatrix();
    (cells.get(key).kinds[name] ??= []).push(pose.matrix.clone());
  };
  seeded(6161, () => {
    for (let i = 0; i < 15000; i++) {
      const a = range(0, 6.28), d = 83 * Math.sqrt(rand()), x = den.x + cos(a) * d, z = den.z + sin(a) * d, q = rand();
      const way = fromDescent(x, z), clump = noise(x * 0.13, z * 0.13) * 0.5 + 0.5;
      if (nearTree(x, z, (t, w) => w < (t.r * 0.95) ** 2)) continue;
      if (q < 0.46) put("litter", x, z, range(0.9, 1.7));
      else if (way < 1.7) continue;
      else if (q < 0.66) { if (clump > 0.42 && d > 11) put("fern", x, z, range(0.9, 1.9)); }
      else if (q < 0.72) { if (nearTree(x, z, (t, w) => w < (t.r + 1.4) ** 2)) put("fungus", x, z, range(0.8, 2)); }
      else if (q < 0.93) { if (way > 3.3 && d > 24 && (clump > 0.62 || d > 66 && clump > 0.25)) put("thorn", x, z, range(0.8, d > 66 ? 1.9 : 1.35)); }
    }
  });
  const shapes = Object.fromEntries(Object.entries(make).map(([k, f]) => [k, seeded(k.length * 77, f)])), list = [];
  const reach = { fern: 44, litter: 27, fungus: 24, thorn: 78 };
  for (const cell of cells.values())
    for (const [name, items] of Object.entries(cell.kinds)) {
      const mesh = new T.InstancedMesh(shapes[name], material, items.length);
      items.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      group.add(mesh);
      list.push([mesh, cell.x, cell.z, reach[name] + CELL * 0.6]);
    }
  return () => { for (const [m, x, z, r] of list) m.visible = hypot(x - camera.position.x, z - camera.position.z) < r; };
}

// ---- Things that watch --------------------------------------------------
function watchers(trees, group) {
  // Eight eyes catch the light between the trunks. Look straight at them and they go.
  const spots = seeded(8888, () => {
    const list = [];
    for (let i = 0; i < 900 && list.length < 130; i++) {
      const t = pick(trees), d = hypot(t.x - den.x, t.z - den.z);
      if (d > 72) continue;
      const a = range(0, 6.28), r = t.r + 0.35, x = t.x + cos(a) * r, z = t.z + sin(a) * r;
      if (fromDescent(x, z) < 3.4) continue;
      list.push([x, height(x, z) + (rand() < 0.6 ? range(0.5, 2) : range(3, 11)), z, rand()]);
    }
    return list;
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(spots.flatMap((s) => s.slice(0, 3)), 3));
  g.setAttribute("phase", new T.Float32BufferAttribute(spots.map((s) => s[3]), 1));
  const uniforms = { clock, power: { value: 0 }, scale: { value: 1 } };
  const eyes = new T.Points(g, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float phase;uniform float clock,scale;varying float on;varying float tilt;
      void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
      float d=-v.z,slow=sin(clock*(.11+phase*.13)+phase*61.);
      float blink=1.-smoothstep(.985,.995,sin(clock*(1.1+phase)+phase*40.));
      float stare=smoothstep(.1,.3,length(gl_Position.xy/gl_Position.w));
      on=smoothstep(.1,.35,slow)*blink*stare*smoothstep(8.,14.,d)*exp(-d*d*.0006);
      tilt=(phase-.5)*.7;gl_PointSize=scale*(400.+260.*fract(phase*7.))/d;}`,
    fragmentShader: `uniform float power;varying float on;varying float tilt;
      float eye(vec2 p,vec2 c,float r){float d=length(p-c);return 1.-smoothstep(r*.45,r,d)+.22*(1.-smoothstep(0.,r*3.2,d));}
      void main(){vec2 p=(gl_PointCoord-.5)*2.;p=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;p.x=abs(p.x);
      float e=eye(p,vec2(.16,.1),.13)+eye(p,vec2(.42,.02),.085)+eye(p,vec2(.3,-.26),.07)+eye(p,vec2(.6,-.16),.055);
      gl_FragColor=vec4(vec3(.95,.62,.2),e*on*power);
      #include <colorspace_fragment>
      }`,
  }));
  eyes.frustumCulled = false;
  group.add(eyes);

  // Spiderlings pour along the path, always away from the lair.
  const legs = [], body = [];
  const tri = (a, b, c, wig) => { body.push(...a, ...b, ...c); legs.push(...wig); };
  const blob = (z, r, l) => {
    const P = [[r, 0.5, z], [0, 0.5 + r * 0.8, z], [-r, 0.5, z], [0, 0.5 - r * 0.7, z]], f = [0, 0.5, z + l], b = [0, 0.5, z - l];
    for (let i = 0; i < 4; i++) { const n = P[(i + 1) % 4]; tri(P[i], n, f, [0, 0, 0]); tri(n, P[i], b, [0, 0, 0]); }
  };
  blob(-0.3, 0.24, 0.36);
  blob(0.14, 0.15, 0.2);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = 0.24 - i * 0.1, a = 0.8 - i * 0.55, k = [s * 0.42, 0.86, z + a * 0.3], f = [s * 0.92, 0, z + a * 0.75], w = (i % 2 ? 1 : -1) * s;
    tri([s * 0.1, 0.5, z], [s * 0.1, 0.5, z + 0.06], k, [0, 0, w * 0.5]);
    tri(k, [k[0], k[1], k[2] + 0.05], f, [w * 0.5, w * 0.5, w]);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(body, 3));
  shape.setAttribute("wig", new T.Float32BufferAttribute(legs, 1));
  shape.computeVertexNormals();
  const COUNT = 190;
  const swarm = new T.InstancedMesh(shape, shaded(new T.MeshLambertMaterial({ color: 0x1b1613, side: T.DoubleSide }), "swarm", {
    head: "attribute float wig;\n", vertex: "transformed.z+=wig*.17*sin(time*31.+instanceMatrix[3].x*7.);transformed.y+=abs(wig)*.07*max(0.,cos(time*31.+instanceMatrix[3].x*7.)*sign(wig));", dark: 0.8 }), COUNT);
  swarm.frustumCulled = false;
  group.add(swarm);
  const small = seeded(3030, () => Array.from({ length: COUNT }, (_, i) => ({ u: rand(), lane: (rand() + rand() - 1) * 1.7, v: range(1.1, 2.1), size: range(0.09, 0.24), k: range(0, 99), dodge: 0 })));
  const pose = new T.Object3D();
  return (dt, p, power) => {
    const t = clock.value;
    uniforms.power.value = power * (0.75 + 0.25 * (1 - day.value));
    uniforms.scale.value = innerHeight / 700;
    // The column comes in waves, with long quiet gaps.
    const wave = smooth(sin(t * 0.13), -0.1, 0.35);
    swarm.visible = p.y < 60 && hypot(p.x - 838, p.z - 100) < 75;
    if (!swarm.visible) return;
    small.forEach((s, i) => {
      s.u += (dt * s.v * (0.75 + 0.5 * sin(t * 2 + s.k))) / 74;
      if (s.u > 1) s.u -= 1;
      const x = 868 - s.u * 74;
      let z = 100 + s.lane + 0.32 * sin(x * 0.7 + s.k) + s.dodge;
      const dx = x - p.x, dz = z - p.z, near = 1 - smooth(hypot(dx, dz), 0.7, 2.6);
      s.dodge += ((dz < 0 ? -1 : 1) * near * 2.4 - s.dodge * 0.6) * dt * 3;
      pose.position.set(x, height(x, z), z);
      const slope = Math.atan(height(x - 0.3, z) - height(x + 0.3, z)) / 0.6;
      pose.rotation.set(0, -PI / 2 + 0.2 * cos(x * 0.7 + s.k), 0, "YXZ");
      pose.rotateX(-slope * 0.5);
      const crowd = i / COUNT < 0.12 + 0.88 * wave ? 1 : 0;
      pose.scale.setScalar(s.size * crowd * smooth(s.u, 0, 0.04) * smooth(1 - s.u, 0, 0.06) + 0.0001);
      pose.updateMatrix();
      swarm.setMatrixAt(i, pose.matrix);
    });
    swarm.instanceMatrix.needsUpdate = true;
  };
}

// Ground mist, and the few threads of daylight that find a way through.
function air(group) {
  const wisp = paint(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    for (const [t, a] of [[0, 0.5], [0.4, 0.26], [0.75, 0.07], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const mist = seeded(515, () => Array.from({ length: 34 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisp, transparent: true, depthWrite: false, fog: false }));
    const a = range(0, 6.28), d = 46 * Math.sqrt(rand()), x = den.x + cos(a) * d - 6, z = den.z + sin(a) * d;
    s.userData = { x, z, k: range(0, 99) };
    s.scale.set(range(9, 18), range(1.6, 3.2), 1);
    s.position.set(x, height(x, z) + range(0.3, 1), z);
    s.renderOrder = 3;
    group.add(s);
    return s;
  }));
  const beam = paint(32, 256, (g) => {
    const a = g.createLinearGradient(0, 0, 32, 0);
    for (const [t, v] of [[0, 0], [0.5, 1], [1, 0]]) a.addColorStop(t, `rgba(255,255,255,${v})`);
    g.fillStyle = a; g.fillRect(0, 0, 32, 256);
    const b = g.createLinearGradient(0, 0, 0, 256);
    for (const [t, v] of [[0, 0], [0.2, 0.9], [0.75, 0.35], [1, 0]]) b.addColorStop(t, `rgba(0,0,0,${v})`);
    g.globalCompositeOperation = "destination-in"; g.fillStyle = b; g.fillRect(0, 0, 32, 256);
  });
  const rays = [[851, 91, 0.8], [874, 88, 1], [887, 92, 0.6], [836, 110, 0.7], [902, 116, 0.8]].map(([x, z, w], i) => {
    const holder = new T.Group(), mesh = new T.Mesh(new T.PlaneGeometry(w, 26), new T.MeshBasicMaterial({ map: beam, color: 0xb9cdc4, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }));
    holder.add(mesh);
    holder.position.set(x, height(x, z) + 12, z);
    group.add(holder);
    return { holder, mesh, i };
  });
  return (hour, weather, power) => {
    const t = clock.value, sun = ((hour - 6) * PI) / 12;
    for (const s of mist) {
      const { x, z, k } = s.userData;
      s.position.x = x + 3 * sin(t * 0.04 + k);
      s.position.z = z + 2.4 * cos(t * 0.033 + k * 2);
      const d = hypot(s.position.x - camera.position.x, s.position.z - camera.position.z);
      s.material.color.setRGB(0.05 + 0.2 * day.value, 0.065 + 0.235 * day.value, 0.07 + 0.215 * day.value);
      s.material.opacity = power * (0.5 + 0.16 * sin(t * 0.17 + k)) * smooth(d, 3, 11);
      s.visible = s.material.opacity > 0.01;
    }
    const strength = smooth(sin(sun), 0.15, 0.6) * (weather === "Clear" ? 1 : weather === "Mist" ? 0.4 : 0.1) * power;
    for (const { holder, mesh, i } of rays) {
      holder.visible = strength > 0.01;
      holder.rotation.y = Math.atan2(camera.position.x - holder.position.x, camera.position.z - holder.position.z);
      mesh.rotation.z = -cos(sun) * cos(holder.rotation.y) * 0.5 - 0.12;
      mesh.material.opacity = strength * (0.15 + 0.06 * sin(t * 0.19 + i * 2)) * smooth(hypot(camera.position.x - holder.position.x, camera.position.z - holder.position.z), 2, 8);
    }
  };
}

export function hollow() {
  const root = new T.Group(), inner = new T.Group();
  root.name = "Aragog hollow";
  scene.add(root);
  root.add(inner);
  // The trunks block the way from the start. The rest grows as you near.
  const trees = plant();
  let state, arrange, floorCells, silk, watch, breath, lantern;
  async function load() {
    const loader = new T.TextureLoader(new T.LoadingManager()), url = import.meta.env.BASE_URL + "art/";
    const [bark, normal] = await Promise.all(["bark_willow.jpg", "bark_willow_normal.jpg"].map((f) => loader.loadAsync(url + f)));
    for (const m of [bark, normal]) { m.wrapS = m.wrapT = T.RepeatWrapping; m.anisotropy = 4; }
    bark.colorSpace = T.SRGBColorSpace;
    const pause = () => new Promise((done) => setTimeout(done));
    const maps = { bark, normal, leaf: leafCard(), beard: beardCard(), orb: orbCard(), sheet: sheetCard() };
    maps.wrap = paint(512, 512, (g) => { g.fillStyle = "#6f6d64"; g.fillRect(0, 0, 512, 512); g.drawImage(maps.sheet.image, 0, 0, 512, 512); g.drawImage(maps.sheet.image, 0, 0, 1024, 1024, 0, 0, 512, 512); });
    maps.wrap.wrapS = maps.wrap.wrapT = T.RepeatWrapping;
    await pause();
    const place = await grow(trees, root, maps, pause);
    silk = spin(trees, inner, maps);
    larder(trees, inner, maps);
    lantern = remains(inner);
    await pause();
    floorCells = undergrowth(inner);
    watch = watchers(trees, inner);
    breath = air(inner);
    arrange = place;
    root.userData.ready = true;
  }
  const last = { at: V(1e9, 0, 0), turn: new T.Quaternion() };
  return {
    root, trees,
    get lantern() { return lantern?.position; },
    update(dt, p) {
      const d = hypot(p.x - den.x, p.z - den.z);
      if (!state && d < 480) state = load().catch((e) => console.warn("Hollow", e));
      root.visible = d < 760;
      inner.visible = d < 150;
      if (!arrange || !root.visible) return;
      const power = gloom(p.x, p.y, p.z);
      if (inner.visible) {
        silk();
        watch(dt, p, power);
        breath(p.hour, p.weather, power);
      }
      if (last.at.distanceToSquared(camera.position) < 1 && last.turn.angleTo(camera.quaternion) < 0.05) return;
      last.at.copy(camera.position);
      last.turn.copy(camera.quaternion);
      camera.updateMatrixWorld();
      arrange();
      if (inner.visible) floorCells();
    },
  };
}
