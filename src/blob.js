// Smooth organic solids from distance functions, meshed with surface nets.
import * as T from "three";
const { sqrt, max, min, ceil, hypot } = Math;
// A rounded cone from a to b.
export function limb(p, a, b, r, s = r) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
  const u = p[0] - a[0], v = p[1] - a[1], w = p[2] - a[2];
  const t = max(0, min(1, (u * x + v * y + w * z) / (x * x + y * y + z * z || 1)));
  return sqrt((u - x * t) ** 2 + (v - y * t) ** 2 + (w - z * t) ** 2) - r - (s - r) * t;
}
export const oval = (p, c, r) => {
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
  const k = hypot(x, y, z);
  return k < 1e-4 ? -min(...r) : (k * (k - 1)) / hypot(x / r[0], y / r[1], z / r[2]);
};
export const blend = (a, b, k) => {
  const h = max(0, k - Math.abs(a - b)) / k;
  return min(a, b) - h * h * k * 0.25;
};
// The same, worked out a few milliseconds at a time.
export async function solidly(breathe, f, low, high, step) {
  const work = carve(f, low, high, step);
  for (;;) {
    const start = performance.now();
    let turn; do turn = work.next(); while (!turn.done && performance.now() - start < 3);
    if (turn.done) return turn.value;
    await breathe();
  }
}
export function solid(...how) {
  const work = carve(...how); let turn;
  do turn = work.next(); while (!turn.done);
  return turn.value;
}
function* carve(f, low, high, step) {
  const n = low.map((l, i) => ceil((high[i] - l) / step) + 1), [X, Y, Z] = n;
  const field = new Float32Array(X * Y * Z), p = [0, 0, 0];
  for (let k = 0, i = 0; k < Z; k++) for (let j = 0; j < Y; j++) { if (j % 12 === 0) yield; for (let l = 0; l < X; l++, i++) {
    p[0] = low[0] + l * step; p[1] = low[1] + j * step; p[2] = low[2] + k * step;
    field[i] = f(p);
  } }
  yield;
  const at = [1, X, X * Y], slot = new Int32Array(field.length).fill(-1), pos = [], index = [];
  const corner = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, c >> 2]);
  const edges = [];
  for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) if (!(c & b)) edges.push([c, c | b]);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let l = 0; l < X - 1; l++) {
    if (!l && j % 8 === 0) yield;
    const i = l + X * (j + Y * k);
    let inside = 0;
    const v = corner.map(([a, b, c], q) => { const d = field[i + a + b * X + c * X * Y]; if (d < 0) inside |= 1 << q; return d; });
    if (!inside || inside === 255) continue;
    const s = [0, 0, 0];
    let m = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      for (let q = 0; q < 3; q++) s[q] += corner[a][q] + (corner[b][q] - corner[a][q]) * t;
      m++;
    }
    slot[i] = pos.length / 3;
    pos.push(low[0] + (l + s[0] / m) * step, low[1] + (j + s[1] / m) * step, low[2] + (k + s[2] / m) * step);
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let l = 1; l < X - 1; l++) {
    if (l === 1 && j === 1) yield;
    const i = l + X * (j + Y * k), on = field[i] < 0;
    for (let q = 0; q < 3; q++) {
      if (on === field[i + at[q]] < 0) continue;
      const u = at[(q + 1) % 3], w = at[(q + 2) % 3];
      const a = slot[i], b = slot[i - u], c = slot[i - u - w], d = slot[i - w];
      if (on) index.push(a, b, c, a, c, d);
      else index.push(a, c, b, a, d, c);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  // Normals straight from the field stay smooth however coarse the mesh is.
  const normal = new Float32Array(pos.length), e = step * 0.6;
  for (let i = 0; i < pos.length; i += 3) {
    if (i % 600 === 0) yield;
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    const a = f([x + e, y, z]) - f([x - e, y, z]), b = f([x, y + e, z]) - f([x, y - e, z]), c = f([x, y, z + e]) - f([x, y, z - e]);
    const l = hypot(a, b, c) || 1;
    normal[i] = a / l; normal[i + 1] = b / l; normal[i + 2] = c / l;
  }
  g.setAttribute("normal", new T.BufferAttribute(normal, 3));
  return g;
}
