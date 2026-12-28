// The ancient trees of the Forbidden Forest: grown from seeds, planted by the
// thousand. Close trees are full meshes at two levels of detail. Everything
// farther off is a light stand-in, so the canopy runs unbroken to the horizon.
import { light } from "../light";
import { breathe, early, finished } from "../quiet";
import * as T from "three";
import { artPath, camera, clock, day, detail, paint, scene } from "../kit";
import { noise, rand, range, seeded, pick } from "../land";
import { shroud } from "./HollowLand";

const { PI, sin, cos, hypot, abs, max, min, exp, floor, atan2 } = Math;
const smooth = T.MathUtils.smoothstep; // (x, low, high)
const V = (x, y, z) => new T.Vector3(x, y, z);
export const TALL = 30; // Authored height of a tree in metres.

// ---- Shapes -------------------------------------------------------------
// A bark-covered tube along a list of [point, radius].
export function tube(line, sides, out, grain = 0.32) {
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
export function finish(out) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(out.pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(out.uv, 2));
  g.setIndex(out.index);
  g.computeVertexNormals();
  return g;
}
export const blank = () => ({ pos: [], uv: [], index: [] });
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
const shadeOf = (y, r) => 0.34 + 0.95 * smooth(y + r * 0.55, 17, 32);
// Quads that face up and down through the crown, closing the roof.
function crown(tree, level, count) {
  return seeded(tree.seed + 77, () => {
    const pos = [], uv = [], normal = [], color = [], index = [], x = V(), y = V(), turn = new T.Quaternion(), e = new T.Euler();
    const card = (c, size, tilt) => {
      turn.setFromEuler(e.set((tilt ? -PI / 2 : 0) + range(-tilt, tilt) + (tilt ? 0 : range(-0.35, 0.35)), tilt ? range(-tilt, tilt) : range(0, 6.28), tilt ? range(0, 6.28) : range(-0.5, 0.5), "YXZ"));
      x.set(size, 0, 0).applyQuaternion(turn);
      y.set(0, size, 0).applyQuaternion(turn);
      const n = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(c.x + (x.x * u + y.x * v) / 2, c.y + (x.y * u + y.y * v) / 2, c.z + (x.z * u + y.z * v) / 2);
        uv.push((u + 1) / 2, (v + 1) / 2);
        const m = V(c.x + (x.x * u + y.x * v) * 0.4, 9 + (y.y * v + x.y * u) * 0.6, c.z + (x.z * u + y.z * v) * 0.4).normalize();
        normal.push(m.x, m.y, m.z);
        // Deep inside the crown it is dark. Only the top catches light.
        const v0 = shadeOf(c.y, hypot(c.x, c.z));
        color.push(v0, v0, v0);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    for (let i = 0; i < count; i++) {
      const t = tree.tips[floor((i / count) * tree.tips.length)] ?? V(0, 22, 0);
      const c = t.clone().add(V(range(-1.8, 1.8), range(-0.5, 1.9), range(-1.8, 1.8)));
      card(c, range(4.2, 6.6) * (level === 2 ? 1.75 : 1), [0, 0.6, 1.3][i % 3]);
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
    g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    return g;
  });
}
// Old man's beard. Each tuft is a few narrow wisps hung along a bough at
// different angles, so it has body from every side.
function beard(tree) {
  return seeded(tree.seed + 31, () => {
    const pos = [], uv = [], index = [], normal = [];
    for (let i = 0; i < 24 && tree.hooks.length; i++) {
      const c = pick(tree.hooks), along = range(0, 3.14), n = floor(range(4, 8)), grand = range(0.7, 1.25);
      for (let k = 0; k < n; k++) {
        const s = range(-0.75, 0.75), a = along + range(-1.3, 1.3), w = range(0.2, 0.42) * grand, l = range(0.8, 3.1) * grand * (1 - 0.45 * abs(s));
        const x = c.x + cos(along) * s, z = c.z + sin(along) * s, y = c.y + 0.12 + range(-0.12, 0.1);
        const base = pos.length / 3, u = floor(rand() * 4) / 4, dx = cos(a) * w, dz = sin(a) * w, bow = range(-0.13, 0.13);
        for (let j = 0; j <= 3; j++) {
          const t = j / 3, b = bow * sin(t * 3);
          for (const q of [-1, 1]) {
            pos.push(x + q * dx - dz * b * 3, y - l * t, z + q * dz + dx * b * 3);
            uv.push(u + (q + 1) / 8, 1 - t);
            normal.push(sin(a) * 0.5, 0.85, -cos(a) * 0.5);
          }
          if (j) index.push(base + j * 2 - 2, base + j * 2, base + j * 2 - 1, base + j * 2 - 1, base + j * 2, base + j * 2 + 1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    g.setIndex(index);
    return g;
  });
}

// ---- Firs ---------------------------------------------------------------
// Old firs drop their lower limbs but keep the stubs. They stand above the rest.
function firTree(seed) {
  return seeded(seed, () => {
    const phase = range(0, 6), R = range(0.86, 1.05), n = 6, lobes = [], roots = [], boughs = [], hooks = [];
    const spine = (h) => V(0.22 * sin(h * 0.16 + phase) * smooth(h, 0, 9), h, 0.22 * cos(h * 0.13 + phase) * smooth(h, 0, 9));
    for (let i = 0; i < n; i++) lobes.push({ a: (i / n) * 2 * PI + range(-0.3, 0.3), reach: range(0.4, 0.95), high: range(0.7, 1.5) });
    const girth = (h) => R * (1 - 0.93 * max(0, h / TALL) ** 0.95);
    const radius = (h, a) => {
      let r = girth(h);
      for (const l of lobes) r += l.reach * exp(-max(0, h + 0.3) / l.high) * max(0, cos(a - l.a)) ** 6;
      return r + 0.045 * R * sin(a * 9 + h * 0.2) * (1 - h / TALL);
    };
    for (const l of lobes) {
      const line = [], len = range(2, 4.4);
      let x = cos(l.a) * R * 1.2, z = sin(l.a) * R * 1.2, a = l.a;
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        line.push([V(x, 0.45 * (1 - t) ** 3 + 0.12 - 0.5 * t * t, z), max(0.02, range(0.22, 0.26) * (1 - t) ** 0.7)]);
        a += range(-0.4, 0.4); x += cos(a) * len / 6; z += sin(a) * len / 6;
      }
      roots.push({ line, depth: 0 });
    }
    for (let i = 0; i < 34; i++) {
      const h = 3 + i * 0.36 + range(-0.3, 0.3), a = i * 2.4 + range(-0.5, 0.5), len = range(0.7, 4.4) * smooth(h, 1, 8), line = [], c = spine(h), sag = range(0.12, 0.5);
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, r = girth(h) * 0.8 + t * len;
        line.push([V(c.x + cos(a + t * 0.2) * r, h - sag * len * t * t + 0.16 * sin(k * 2.1 + i), c.z + sin(a + t * 0.2) * r), max(0.012, 0.075 * (1 - t) ** 0.8)]);
      }
      boughs.push({ line, depth: i % 2 });
      if (i % 3 === 0) hooks.push(line[2][0].clone());
    }
    return { spine, radius, roots, boughs, tips: [], hooks, seed };
  });
}
// Whorls of drooping sprays. The far stand-in uses the same shape with fewer.
function firCrown(seed, layers, per, from, map = [0, 0, 1, 1], wide = 1, hang = false, size = 1) {
  return seeded(seed, () => {
    const out = { pos: [], uv: [], normal: [], color: [], index: [] };
    // The leading shoots stand upright and tie the top tiers together.
    if (hang) for (let i = 0; i < 6; i++) {
      const a = i * 1.047, c = cos(a), s = sin(a), low = i < 3 ? 25.2 : 21, high = i < 3 ? 32.4 : 28.6, w = i < 3 ? 1.75 : 2.5, n = out.pos.length / 3;
      for (const [q, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
        const e = 0.72 + 0.4 * t;
        const near = q * w * (t ? 0.07 : 1);
        out.pos.push(c * near, low + (high - low) * t, s * near);
        out.uv.push(map[0] + (map[2] - map[0]) * (q + 1) / 2, map[1] + (map[3] - map[1]) * t);
        out.normal.push(c * q * 0.7, 0.7, s * q * 0.7);
        out.color.push(e, e, e);
      }
      out.index.push(n, n + 1, n + 3, n, n + 3, n + 2);
    }
    for (let i = 0; i < layers; i++) {
      const u = i / (layers - 1), h = from + (30.6 - from) * u ** 0.92, len = 6.4 * (1 - u) ** 0.78 * size + 0.55;
      for (let k = 0; k < per; k++) {
        const a = (k / per) * 2 * PI + i * 1.1 + range(-0.2, 0.2), l = len * range(0.82, 1.12), w = l * 0.46 * wide, drop = range(0.3, 0.52), n = out.pos.length / 3;
        const c = cos(a), s = sin(a), v = 0.36 + 0.86 * u;
        for (const [t, q] of [[0, -1], [0, 1], [0.55, -1], [0.55, 1], [1, -1], [1, 1]]) {
          const r = t * l, y = h + 0.32 * l * 0.5 - drop * l * (t * 1.25 - 0.32 * t * t) - 0.13 * l * abs(q) * t;
          out.pos.push(c * r - s * q * w, y, s * r + c * q * w);
          out.uv.push(map[0] + (map[2] - map[0]) * (q + 1) / 2, map[1] + (map[3] - map[1]) * t);
          const m = V(c * 0.75, 0.75, s * 0.75).normalize();
          out.normal.push(m.x, m.y, m.z);
          const e = v * (0.5 + 0.62 * t);
          out.color.push(e, e, e);
        }
        out.index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3, n + 2, n + 4, n + 3, n + 3, n + 4, n + 5);
        if (!hang) continue;
        // Twigs hang below the bough, so from the side it is a curtain and not a plate.
        const m = out.pos.length / 3, deep = max(0.55, l * range(0.3, 0.42)), way = i % 2 ? 1 : -1;
        for (const [t, q] of [[0.05, -1], [0.05, 1], [0.55, -1], [0.55, 1], [1.02, -1], [1.02, 1]]) {
          const r = t * l, y = h + 0.16 * l - drop * l * (t * 1.25 - 0.32 * t * t) - 0.05 * l + (q > 0 ? 0.35 : -0.65) * 2 * deep * (1 - 0.45 * t), e = v * (0.42 + 0.5 * t) * (q > 0 ? 1.08 : 0.78);
          out.pos.push(c * r - s * way * 0.12 * q * l, y, s * r + c * way * 0.12 * q * l);
          out.uv.push(map[0] + (map[2] - map[0]) * (q + 1) / 2, map[1] + (map[3] - map[1]) * Math.min(1, t));
          out.normal.push(c * 0.8, 0.6, s * 0.8);
          out.color.push(e, e, e);
        }
        out.index.push(m, m + 2, m + 1, m + 1, m + 2, m + 3, m + 2, m + 4, m + 3, m + 3, m + 4, m + 5);
      }
    }
    return out;
  });
}

// ---- Stand-ins for the distance -----------------------------------------
// Uses one atlas: leaves top left, needles top right, bark along the bottom.
function standIn(kind) {
  return seeded(1200 + kind, () => {
    const out = kind === 1 ? firCrown(1201, 5, 4, 10.5, [0.5, 0.5, 1, 1], 1.4, false, 0.78) : { pos: [], uv: [], normal: [], color: [], index: [] };
    const quad = (points, map, normal, v) => {
      const n = out.pos.length / 3;
      points.forEach((p, i) => {
        out.pos.push(...p);
        out.uv.push(map[i % 2 ? 2 : 0], map[i > 1 ? 3 : 1]);
        const m = normal ?? V(p[0], 0, p[2]).normalize();
        out.normal.push(m.x, m.y, m.z);
        out.color.push(v[i > 1 ? 1 : 0], v[i > 1 ? 1 : 0], v[i > 1 ? 1 : 0]);
      });
      out.index.push(n, n + 1, n + 3, n, n + 3, n + 2);
    };
    // A whole fir, painted from the side, on three crossed cards.
    if (kind === 1) for (let i = 0; i < 3; i++) {
      const a = i * 1.047 + 0.3, c = cos(a), s = sin(a), w = 6.9 * range(0.93, 1.07), low = 7.2 + range(-0.5, 0.5), n = out.pos.length / 3;
      for (const [q, y, v] of [[-1, low, 0.5], [0, low, 0.36], [1, low, 0.5], [-1, 31.6, 1.12], [0, 31.6, 1.12], [1, 31.6, 1.12]]) {
        out.pos.push(c * q * w, y, s * q * w);
        out.uv.push(0.752 + 0.243 * q * (i % 2 ? -1 : 1), y > 20 ? 0.485 : 0.006);
        const m = V(c * q * 0.9, 0.6, s * q * 0.9).normalize();
        out.normal.push(m.x, m.y, m.z);
        out.color.push(v, v, v);
      }
      out.index.push(n, n + 1, n + 4, n, n + 4, n + 3, n + 1, n + 2, n + 5, n + 1, n + 5, n + 4);
    }
    const R = kind === 1 ? 0.95 : 1.42, bark = [0.02, 0.03, 0.4, 0.47];
    const rows = kind === 2 ? [[-1.5, 2.1], [3, 1.15], [13, 0.95], [27, 0.12]] : [[-1.5, 1.9], [3, 1.05], [21, 0.5]];
    for (let j = 1; j < rows.length; j++) for (let k = 0; k < 5; k++) {
      const at = (q, [y, r]) => [cos(q * 1.2566) * r * R, y, sin(q * 1.2566) * r * R];
      quad([at(k + 1, rows[j - 1]), at(k, rows[j - 1]), at(k + 1, rows[j]), at(k, rows[j])], bark, null, [0.5, 0.8]);
    }
    if (kind === 2) for (let i = 0; i < 9; i++) {
      const a = i * 2.4, h = 8 + i * 1.9, l = range(4, 8), e = V(cos(a) * l, h + range(0, 2.6), sin(a) * l);
      quad([[0, h - 0.3, 0], [0, h + 0.3, 0], [e.x, e.y, e.z], [e.x, e.y + 0.08, e.z]], bark, V(0, 1, 0), [0.7, 0.8]);
    }
    if (kind === 0) {
      const card = (a, r, y, size, tip, edge) => {
        const c = cos(a), s = sin(a), up = cos(tip), lie = sin(tip), v = shadeOf(y, r);
        const p = edge ? (u, w) => [c * (r + u * size), y + w * size - u * size * 0.3, s * (r + u * size)] : (u, w) => [c * r - s * u * size + c * w * size * up, y - w * size * lie, s * r + c * u * size + s * w * size * up];
        quad([p(-0.5, -0.5), p(0.5, -0.5), p(-0.5, 0.5), p(0.5, 0.5)], [0, 0.5, 0.5, 1], V(c * lie, 0.35 + up, s * lie).normalize(), [v * 1.05, v * 0.82]);
      };
      const off = range(0, 6);
      for (let i = 0; i < 7; i++) card(off + i * 0.9, range(6.6, 8.4), range(18, 21.4), range(7.6, 9.6), range(0.8, 1.25));
      // These stand along the boughs, so the crown has body in profile too.
      for (let i = 0; i < 5; i++) card(off + i * 1.257 + 0.2, range(5, 6.6), range(20, 23.4), range(8, 10), 0.2, true);
      for (let i = 0; i < 5; i++) card(off + i * 1.257 + 0.4, range(3, 4.8), range(24, 26.6), range(7.4, 9), range(0.45, 1));
      card(off, 0.6, 28.6, 7.6, 0.12);
      card(off + 1.8, 1.4, 27.6, 8, 0.25);
      for (let i = 0; i < 2; i++) card(off + 0.7 + i * 1.6, range(-0.6, 0.6), 27.2, 8.6, 0.2, true);
    }
    return attributes(out);
  });
}
function attributes(out) {
  const g = new T.BufferGeometry();
  for (const [k, n] of [["pos", 3], ["uv", 2], ["normal", 3], ["color", 3]])
    g.setAttribute(k === "pos" ? "position" : k, new T.Float32BufferAttribute(out[k], n));
  g.setIndex(out.index);
  return g;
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
// One spray of needles, growing upward from the middle of the lower edge.
const needleCard = () => seeded(5150, () => paint(512, 512, (g) => {
  g.lineCap = "round";
  const twig = (x, y, a, len, w, depth) => {
    const X = x + cos(a) * len, Y = y + sin(a) * len;
    g.strokeStyle = "#1d1712"; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke();
    for (let t = 0; t < 1; t += 2.1 / len) for (const s of [-1, 1]) {
      const b = a + s * range(0.6, 1.05), l = range(11, 19) * (1 - 0.3 * t), v = range(0.55, 1.12), px = x + cos(a) * len * t, py = y + sin(a) * len * t;
      g.strokeStyle = `rgb(${34 * v},${54 * v},${39 * v})`; g.lineWidth = range(1.8, 3);
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + cos(b) * l, py + sin(b) * l); g.stroke();
    }
    if (depth) for (let t = 0.14; t < 0.97; t += 0.125) for (const s of [-1, 1])
      twig(x + cos(a) * len * t, y + sin(a) * len * t, a + s * range(0.75, 1), len * (depth === 2 ? 0.6 : 0.4) * (1 - t * 0.72) * range(0.8, 1.1), w * 0.5, depth - 1);
  };
  twig(256, 508, -PI / 2, 470, 9, 2);
}));
const atlas = (leaf, needle) => paint(1024, 1024, (g) => {
  // From a distance a bough is a heap of small sprays, dark beneath and paler on top.
  seeded(4177, () => {
    // The spray, shrunk once and shaded in eight steps from shadow to light.
    const steps = Array.from({ length: 8 }, (_, i) => paint(112, 112, (c) => {
      c.drawImage(leaf.image, 0, 0, 112, 112);
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = i < 4 ? `rgba(4,8,5,${0.5 - i * 0.13})` : `rgba(116,142,78,${(i - 4) * 0.075})`;
      c.fillRect(0, 0, 112, 112);
    }).image);
    const lobes = Array.from({ length: 7 }, (_, i) => [cos(i * 0.9) * range(80, 135), sin(i * 0.9) * range(80, 135), range(62, 100)]);
    for (let i = 0; i < 210; i++) {
      const up = i / 210, [u, v, r] = i % 5 ? pick(lobes) : [0, 0, 120], a = range(0, 6.28), d = Math.sqrt(rand()) * r;
      const size = range(54, 104) * (1.12 - 0.3 * up);
      g.save();
      g.translate(256 + u + cos(a) * d, 256 + v + sin(a) * d);
      g.rotate(range(0, 6.28));
      g.drawImage(steps[max(0, min(7, floor(up * 7 + range(-0.6, 1.4))))], -size / 2, -size / 2, size, size);
      g.restore();
    }
  });
  g.drawImage(needle.image, 512, 0, 512, 512);
  g.fillStyle = "#3a332c"; g.fillRect(0, 520, 440, 504);
  seeded(12, () => { for (let i = 0; i < 700; i++) { const v = range(24, 74); g.fillStyle = `rgba(${v},${v * 0.88},${v * 0.76},.6)`; g.fillRect(range(0, 432), range(520, 1000), range(2, 7), range(20, 120)); } });
  // A fir from the side: tier on tier of drooping boughs, ragged, with sky between them.
  seeded(903, () => {
    const shades = Array.from({ length: 6 }, (_, i) => paint(256, 256, (c) => {
      c.drawImage(needle.image, 0, 0, 256, 256);
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = i < 3 ? `rgba(3,7,5,${0.62 - i * 0.2})` : `rgba(104,134,88,${(i - 3) * 0.1})`;
      c.fillRect(0, 0, 256, 256);
    }).image);
    g.save();
    g.beginPath(); g.rect(516, 524, 508, 500); g.clip();
    g.fillStyle = "#2a231c"; g.beginPath(); g.moveTo(762, 1024); g.lineTo(770, 526); g.lineTo(778, 1024); g.fill();
    const bough = (y, a, len, w, shade) => {
      g.save(); g.translate(770, y); g.rotate(a);
      g.drawImage(shades[shade], -w / 2, -len, w, len);
      g.restore();
    };
    for (let i = 0; i < 21; i++) {
      const u = i / 20, y = 985 - 418 * u, len = (232 * (1 - u) ** 0.9 + 22) * (i % 3 ? 0.88 : 1.04);
      // The far side first and dark, then the two flanks, then boughs that come toward you.
      for (const s of [-1, 1]) bough(y - 6, s * range(1.5, 1.8), len * range(0.5, 0.8), len * 0.3 + 12, 0);
      for (const s of [-1, 1]) if (rand() < 0.86) bough(y, s * range(1.66, 2.02), len * range(0.62, 1.1), len * range(0.26, 0.38) + 12, pick([1, 2, 3, 3]));
      for (let k = 0; k < 2; k++) bough(y, pick([-1, 1]) * range(2.25, 3.1), len * range(0.3, 0.5), len * 0.34 + 12, pick([2, 3, 4, 5]));
    }
    g.drawImage(shades[4], 756, 524, 28, 74);
    g.restore();
  });
});
// Four tapering wisps, soft at the edges.
export const beardCard = () => seeded(88, () => paint(1024, 1024, (g) => {
  g.lineCap = "round";
  for (let k = 0; k < 4; k++) {
    const mid = 128 + k * 256, tone = [[150, 156, 126], [130, 138, 108], [168, 171, 150], [122, 126, 102]][k];
    for (let i = 0; i < 30; i++) {
      const lean = range(-1, 1) * range(0.45, 1), x0 = mid + lean * 104, v = range(0.45, 1.1), l = range(330, 1000) * (1 - 0.45 * lean * lean);
      const x1 = mid + lean * 84 + range(-20, 20), x2 = mid + lean * 48 + range(-26, 26), w = range(3, 6.5);
      g.fillStyle = `rgb(${tone.map((q) => floor(q * v)).join()})`;
      // A strand is a thin leaf shape: full at the bough, a point at the tip.
      const top = range(0, 90);
      g.beginPath(); g.moveTo(x0 - w * 0.3, top);
      g.bezierCurveTo(x1 - w, l * 0.35, x1 - w * 0.6, l * 0.62, x2, l);
      g.bezierCurveTo(x1 + w * 0.6, l * 0.62, x1 + w, l * 0.35, x0 + w * 0.3, top);
      g.fill();
      if (i % 2) for (let t = 0.12; t < 0.85; t += 0.09) {
        const x = x0 + (x1 - x0) * min(1, t * 2) + (x2 - x1) * max(0, t * 2 - 1), s = pick([-1, 1]);
        g.strokeStyle = g.fillStyle; g.lineWidth = 3.4;
        g.beginPath(); g.moveTo(x, t * l); g.quadraticCurveTo(x + s * 13, t * l + 14, x + s * range(6, 14), t * l + range(26, 52)); g.stroke();
      }
    }
  }
}));

// ---- Materials ----------------------------------------------------------
// Everything below the roof takes the hollow's own shade.
const leafLight = `#include <normal_fragment_begin>
      // Leaves glow through, so both faces take the light of the crown's dome.
      normal=normalize(vNormal);
      diffuseColor.rgb*=mix(.42,1.,smoothstep(-6.,3.,cameraPosition.y-hp.y));`;
export function shaded(material, key, { vertex = "", fragment = "", head = "", fragmentHead = "", uniforms, crown = false, dark = 0.42 } = {}) {
  material.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.uniforms.daylight = day;
    uniforms?.(s);
    s.vertexShader = "uniform float time;varying vec3 hp;\n" + head + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      ${vertex}
      #ifdef USE_INSTANCING
      hp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
      hp=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif`);
    s.fragmentShader = "uniform float daylight;varying vec3 hp;\n" + fragmentHead + shroud + s.fragmentShader
      .replace("#include <map_fragment>", `#include <map_fragment>
      ${fragment}
      diffuseColor.rgb*=mix(1.,${dark.toFixed(2)},den(hp));`);
  };
  if (crown) {
    const inner = material.onBeforeCompile;
    material.onBeforeCompile = (s) => {
      inner(s);
      s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", leafLight);
    };
  }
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

// ---- Planting -----------------------------------------------------------
// tree: { x, z, y, s, wide, slope, turn, shape, tint: [r, g, b] }
const KIND = (shape) => (shape > 6 ? 1 : shape > 4 ? 2 : 0); // Broad, fir, dead.
const TILE = 210, CELL = 25;
const eye = { value: V(0, 1e6, 0) }, reach = { value: 0 };
export function ancients(trees) {
  const root = new T.Group(), cells = new Map(), tiles = new Map(), pose = new T.Object3D(), tone = new T.Color();
  root.name = "Ancient trees";
  scene.add(root);
  for (const t of trees) {
    pose.position.set(t.x, t.y, t.z);
    pose.rotation.set(0, t.turn, 0);
    pose.scale.set(t.s * t.wide, t.s, t.s * t.wide);
    pose.updateMatrix();
    t.matrix = pose.matrix.clone();
    // Rotate the ground slope into the tree's own frame.
    const c = cos(t.turn), s = sin(t.turn);
    t.local = [(t.slope[0] * c - t.slope[1] * s) * t.wide, (t.slope[0] * s + t.slope[1] * c) * t.wide];
    const key = floor(t.x / CELL) * 1000 + floor(t.z / CELL), tile = floor(t.x / TILE) + ":" + floor(t.z / TILE) + ":" + KIND(t.shape);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
    if (!tiles.has(tile)) tiles.set(tile, []);
    tiles.get(tile).push(t);
  }
  function around(x, z, r, visit) {
    for (let i = floor((x - r) / CELL); i <= floor((x + r) / CELL); i++)
      for (let j = floor((z - r) / CELL); j <= floor((z + r) / CELL); j++)
        for (const t of cells.get(i * 1000 + j) ?? []) visit(t);
  }
  const leaf = leafCard(), needle = needleCard();
  const map = atlas(leaf, needle), side = T.DoubleSide;
  const vanish = `#ifdef USE_INSTANCING
      if(distance((modelMatrix*instanceMatrix*vec4(0.,14.,0.,1.)).xyz,eye)<reach)transformed*=0.;
      #endif`;
  const hide = (s) => { s.uniforms.eye = eye; s.uniforms.reach = reach; };
  const farMaterial = shaded(new T.MeshLambertMaterial({ map, alphaTest: 0.3, side, vertexColors: true }), "stand-in", {
    head: "uniform vec3 eye;uniform float reach;\n", vertex: vanish, uniforms: hide, dark: 1, crown: true });
  farMaterial.userData.season = "old";
  const farDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: 0.1, side });
  // Stand-ins cast the shadows of near trees too: far cheaper, and just as dark.
  // Their trunks draw in a little so they stay inside the real bark.
  farDepth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nif(uv.y<.49&&uv.x<.45)transformed.xz*=.72;");
  };
  const stand = [0, 1, 2].map(standIn);
  for (const [key, list] of tiles) {
    const mesh = new T.InstancedMesh(stand[+key.split(":")[2]], farMaterial, list.length);
    list.forEach((t, i) => { mesh.setMatrixAt(i, t.matrix); mesh.setColorAt(i, tone.setRGB(...t.tint)); });
    mesh.customDepthMaterial = farDepth;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
  }

  // The way a perch looks out from the trunk, if no bough or lichen hides it.
  const outlook = (tree, at) => {
    const mid = tree.spine(at.y), way = atan2(at.x - mid.x, at.z - mid.z), eye = V(), points = tree.boughs.flatMap(({ line }) => line.map(([p]) => p));
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8]) {
      const a = way + turn;
      let shut = false;
      for (let l = 0.7; l < 9 && !shut; l += 0.6) {
        eye.set(at.x + sin(a) * l, at.y + 0.35 - l * 0.3, at.z + cos(a) * l);
        const trunk = tree.spine(eye.y);
        shut = hypot(trunk.x - eye.x, trunk.z - eye.z) < 1.7 || points.some((p) => p.distanceToSquared(eye) < 0.36) ||
          tree.hooks.some((h) => hypot(h.x - eye.x, h.z - eye.z) < 0.85 && eye.y < h.y + 0.2 && eye.y > h.y - 3.2);
      }
      if (!shut) return a;
    }
    return null;
  };
  let loading, sets;
  async function load() {
    const loader = new T.TextureLoader(new T.LoadingManager());
    const [barkMap, normalMap] = await Promise.all(["bark_willow", "bark_willow_normal"].map((f) => loader.loadAsync(artPath(f))));
    for (const m of [barkMap, normalMap]) { m.wrapS = m.wrapT = T.RepeatWrapping; m.anisotropy = 4; }
    barkMap.colorSpace = T.SRGBColorSpace;
    const pause = breathe;
    await pause();
    const bark = shaded(new T.MeshStandardMaterial({ map: barkMap, normalMap, roughness: 0.94, color: new T.Color(1.85, 1.75, 1.66) }), "bark", {
      head: "attribute vec2 slope;varying float low;\n", vertex: creak + "\n" + settle + "low=position.y;", dark: 1,
      // Damp moss low down and on upward faces.
      fragment: `float damp=smoothstep(.05,.8,normalize(vNormal).y)*.55+.3*(1.-smoothstep(0.,5.,low));
      damp*=smoothstep(-.35,.5,sin(hp.x*1.1+sin(hp.z*1.7))*sin(hp.z*1.3+hp.y*.9));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.105,.035),damp*.75);`, fragmentHead: "varying float low;" });
    const leafy = (map, key) => shaded(new T.MeshLambertMaterial({ map, alphaTest: 0.34, side, vertexColors: true }), key, { vertex: creak, dark: 0.85, crown: true });
    const green = [leafy(leaf, "leaf"), leafy(needle, "needle")];
    for (const m of green) m.userData.season = "old";
    const wisps = beardCard();
    wisps.anisotropy = 4;
    // Coverage from multisampling keeps the fine ends soft instead of stepped.
    const bearded = shaded(new T.MeshLambertMaterial({ map: wisps, alphaTest: 0.35, alphaToCoverage: true, side }), "beard", {
      vertex: `${creak}
      #ifdef USE_INSTANCING
      transformed.xz+=(1.-uv.y)*(1.-uv.y)*.22*vec2(sin(beat*2.3+position.x),cos(beat*1.9+position.z));
      #endif`, dark: 0.75, crown: true });
    bearded.userData.dry = true;
    const made = [];
    // Five broad trees, two dead ones, two firs.
    for (let i = 0; i < 9; i++) {
      const fir = i > 6, tree = fir ? firTree(777 + i * 31) : skeleton(501 + i * 37, i > 4), room = i > 4 && !fir ? 70 : 120;
      const pool = (geometry, material) => {
        const slope = new T.InstancedBufferAttribute(new Float32Array(room * 2), 2).setUsage(T.DynamicDrawUsage);
        geometry.setAttribute("slope", slope);
        const mesh = new T.InstancedMesh(geometry, material, room);
        mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(room * 3), 3);
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        mesh.count = 0;
        root.add(mesh);
        return mesh;
      };
      await pause();
      const leaves = fir ? attributes(firCrown(tree.seed, 21, 5, 8.6, [0, 0, 1, 1], 1, true)) : i > 4 ? null : crown(tree, 0, 112);
      // Fairly level stretches of the bare lower boughs, where a bird could stand.
      const perches = [];
      for (const { line, depth } of tree.boughs ?? []) if (!depth) for (let k = 1; k < 6 && k + 1 < line.length; k++) {
        const [a, r] = line[k], [b] = line[k + 1];
        if (a.y > 3 && a.y < 15 && r > 0.03 && abs(b.y - a.y) < 0.55 * a.distanceTo(b)) perches.push([V(a.x, a.y + r * 0.86, a.z), r, atan2(b.x - a.x, b.z - a.z), outlook(tree, a)]);
      }
      await pause();
      const skins = [skin(tree, 0)];
      await pause();
      skins.push(skin(tree, 1));
      await pause();
      made.push({
        room, perches,
        bark: skins.map((g) => pool(g, bark)),
        leaves: leaves && pool(leaves, green[+fir]),
        beard: pool(beard(tree), bearded),
      });
      await pause();
    }
    sets = made;
  }
  const frustum = new T.Frustum(), ball = new T.Sphere(), view = new T.Matrix4();
  const last = { at: V(1e9, 0, 0), turn: new T.Quaternion() };
  const close = [];
  return {
    root, around,
    // Points with .thick, the bough's radius, and .along, the way it runs.
    perches: (t) => (sets?.[t.shape].perches ?? []).map(([at, r, along, out]) =>
      Object.assign(at.clone().applyMatrix4(t.matrix), { thick: r * t.s, along: along + t.turn, out: out === null ? null : out + t.turn })),
    get ready() { return !!sets; },
    update() {
      const c = camera.position;
      if (!loading) {
        let any = false;
        around(c.x, c.z, 200, () => (any = true));
        if (any || early("ancients")) loading = load().catch((e) => console.warn("Ancient trees", e)).then(() => finished("ancients"));
      }
      if (!sets || (last.at.distanceToSquared(c) < 1 && last.turn.angleTo(camera.quaternion) < 0.05)) return;
      last.at.copy(c);
      last.turn.copy(camera.quaternion);
      eye.value.copy(c);
      // How far full trees reach before the stand-ins take over.
      const NEAR = reach.value = light ? (detail.value === "Performance" ? 34 : 50) : { Performance: 46, High: 88 }[detail.value] ?? 66;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const s of sets) for (const m of [...s.bark, s.leaves, s.beard]) if (m) m.count = 0;
      close.length = 0;
      around(c.x, c.z, NEAR + 6, (t) => {
        // The same test, on the same point, as the stand-in uses to step aside.
        const d = hypot(t.x - c.x, t.y + 14 * t.s - c.y, t.z - c.z);
        if (d >= NEAR) return;
        const flat = hypot(t.x - c.x, t.z - c.z);
        ball.center.set(t.x, t.y + 16 * t.s, t.z);
        ball.radius = 22 * t.s;
        // The roof overhead keeps casting shadow when you look away from it.
        if (flat > 34 && !frustum.intersectsSphere(ball)) return;
        close.push([flat, t]);
      });
      const put = (m, t, r, g, b) => {
        if (m.count >= m.instanceMatrix.count) return;
        m.setMatrixAt(m.count, t.matrix);
        m.geometry.attributes.slope.setXY(m.count, ...t.local);
        m.setColorAt(m.count++, tone.setRGB(r, g, b));
      };
      for (const [flat, t] of close.sort((a, b) => a[0] - b[0])) {
        const set = sets[t.shape], v = t.tint[1];
        put(set.bark[flat < 20 ? 0 : 1], t, v, v, v);
        if (set.leaves) put(set.leaves, t, ...t.tint);
        if (flat < NEAR * 0.76) put(set.beard, t, 1, 1, 1);
      }
      for (const s of sets) for (const m of [...s.bark, s.leaves, s.beard]) {
        if (!m) continue;
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.slope.needsUpdate = true;
      }
    },
  };
}
