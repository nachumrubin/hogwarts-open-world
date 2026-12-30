// Cuts stone, wood and cloth into merged meshes, one for each material. Textures are
// laid in metres, so blocks and boards stay the same size on every surface.
import { light, spend } from "../light";
import * as T from "three";

const { sin, cos, PI, abs, hypot, min, max, sqrt } = Math, tau = PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);
const tint = new T.Color(), UP = V(0, 1, 0);

// Half of a pointed arch as points from the springing to the tip, for a width of 1.
const LIMB = [];
{ // Each side is an arc struck from the other side's foot, drawn in a little.
  const R = 0.92, c = R - 0.5, top = Math.acos(c / R);
  for (let i = 0; i <= 6; i++) { const a = (top * i) / 6; LIMB.push([R * cos(a) - c, R * sin(a)]); }
}
const TIP = LIMB[6][1];
// The outline of an arched opening, counter-clockwise from its lower left corner.
// On a phone, stonework finer than a hand or two is left out from far away. The large faces are
// put first, so that the rest can be cut off the end of the list.
const small = [];
function sorted(b) {
  const large = [], fine = [], d = (i, j) => Math.hypot(b.p[i * 3] - b.p[j * 3], b.p[i * 3 + 1] - b.p[j * 3 + 1], b.p[i * 3 + 2] - b.p[j * 3 + 2]);
  for (let k = 0; k < b.i.length; k += 3) {
    const [u, v, w] = [b.i[k], b.i[k + 1], b.i[k + 2]], out = Math.max(d(u, v), d(v, w), d(w, u)) > 0.45 ? large : fine;
    out.push(u, v, w);
  }
  b.i = large; for (const k of fine) large.push(k);
  return b.i.length - fine.length;
}
export function plainer(eye) {
  for (const s of small) {
    if (!s.at) { if (!s.mesh.parent?.parent) continue; if (!s.g.boundingSphere) s.g.computeBoundingSphere(); s.at = s.g.boundingSphere.center.clone().applyMatrix4(s.mesh.matrixWorld); }
    const far = s.at.distanceTo(eye) - s.g.boundingSphere.radius > (s.far ? 140 : 160);
    if (far !== s.far) { s.far = far; s.g.setDrawRange(0, far ? s.large : Infinity); }
  }
}
export function lancet(w, h, foot = true) {
  const spring = max(0.05, h - TIP * w), right = LIMB.map(([x, y]) => [x * w, spring + y * w]), left = right.slice(0, 6).reverse().map(([x, y]) => [-x, y]);
  return foot ? [[-w / 2, 0], [w / 2, 0], ...right, ...left] : [...right, ...left];
}
export const square = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];

// Real cloth is laid in the bin with the painted kind, and told from it by how far along its picture it starts:
// linen, wool or pile, and how many metres one repeat covers. Only a room with `fabric` shows the difference.
const WEFT = { linen: [1, 0.5], wool: [2, 0.4], pile: [3, 0.55] };
export class Mason {
  // Notes a place for one of the modelled things in Served.js, standing at the origin.
  // `dye` is a colour to have it in, and how thoroughly.
  stand(kind, dye) { const at = this.m.clone(); at.dye = dye; ((this.stands ??= {})[kind] ??= []).push(at); return this; }
  constructor(scales) { this.scales = scales; this.bins = {}; this.m = new T.Matrix4(); this.n = new T.Matrix3(); this.stack = []; }
  span(mat) { return WEFT[mat]?.[1] ?? this.scales[mat] ?? 2; }
  bin(mat) { this.weft = (WEFT[mat]?.[0] ?? 0) * 64; if (this.weft) mat = "cloth"; const b = (this.bins[mat] ??= { p: [], n: [], u: [], c: [], i: [] }); if (b.packed) { b.packed = false; for (const k of "pnuci") b[k] = Array.from(b[k]); } return b; }
  // What has been drawn but will not be built for a while takes half the room this way.
  pack() { if (light) for (const b of Object.values(this.bins)) if (!b.packed) { for (const k of "pnuc") b[k] = Float32Array.from(b[k]); b.i = Uint32Array.from(b.i); b.packed = true; } }
  // Everything `draw` makes is pulled out of true by `fn`, which moves a point of the finished thing.
  crooked(fn, draw) { const was = this.bend; this.bend = fn; draw(this); this.bend = was; return this; }
  // Everything `draw` makes is darkened by `fn`, asked at each point in the coordinates it is drawn in. The
  // shade is laid down once with the colour of the stone, and costs nothing afterwards.
  shaded(fn, draw) { const was = this.dim; this.dim = fn; draw(this); this.dim = was; return this; }
  // The shade that a thing w by d (or a round one: d = 0, w across) casts where it meets the floor. It is
  // a rim of the floor itself, laid a hair above it. `on(x, z)`: whether there is floor there at all.
  foot(w, d, { reach = 0.8, deep = 0.72, y = 0.007, mat = "floor", colour = 0xffffff, on } = {}) {
    const was = this.m, a = w / 2, b = d / 2, line = d ? [[-a, -b], [-a, b], [a, b], [a, -b]] : Array.from({ length: 14 }, (_, i) => [sin(i / 7 * PI) * a, cos(i / 7 * PI) * a]);
    // Two rims: dark close in, then fading away.
    const rim = (e) => line.map(([p, q]) => V(d ? p + Math.sign(p) * e : p * (1 + e / a), y, d ? q + Math.sign(q) * e : q * (1 + e / a)).applyMatrix4(was)), rims = [rim(0), rim(reach * 0.32), rim(reach)], dark = [1 - deep, 1 - deep * 0.42, 1];
    this.m = new T.Matrix4(); this.n.getNormalMatrix(this.m);
    for (let i = 0; i < line.length; i++) for (const r of [0, 1]) {
      const j = (i + 1) % line.length, q = [rims[r][i], rims[r][j], rims[r + 1][j], rims[r + 1][i]], shade = [dark[r], dark[r], dark[r + 1], dark[r + 1]];
      if (on && !(on(rims[2][i].x, rims[2][i].z) && on(rims[2][j].x, rims[2][j].z))) continue;
      const up = (q[1].z - q[0].z) * (q[2].x - q[0].x) - (q[1].x - q[0].x) * (q[2].z - q[0].z) > 0;
      this.shaded((e) => shade[q.indexOf(e)], () => this.poly(mat, colour, up ? q : q.slice().reverse(), UP));
    }
    this.m = was; this.n.getNormalMatrix(was);
    return this;
  }
  // Everything `draw` makes is placed at x, y, z and turned by yaw.
  at(x, y, z, yaw, draw, scale = 1, pitch = 0, roll = 0) {
    this.stack.push(this.m);
    const s = scale.isVector3 ? scale : V(scale, scale, scale);
    this.m = this.m.clone().multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, "YXZ")), s));
    this.n.getNormalMatrix(this.m);
    draw(this);
    this.m = this.stack.pop();
    this.n.getNormalMatrix(this.m);
    return this;
  }
  vertex(b, p, n, u, v) {
    const q = p.clone().applyMatrix4(this.m); this.bend?.(q); const k = n.clone().applyMatrix3(this.n).normalize();
    b.p.push(q.x, q.y, q.z); b.n.push(k.x, k.y, k.z); b.u.push(u + this.weft, v); const s = this.dim ? this.dim(p) : 1; b.c.push(tint.r * s, tint.g * s, tint.b * s);
    return b.p.length / 3 - 1;
  }
  // Texture coordinates from the place itself, seen along the normal.
  uv(mat, p, n) {
    const s = 1 / this.span(mat);
    if (abs(n.y) > 0.75) return [p.x * s, -p.z * s];
    const l = hypot(n.x, n.z) || 1;
    return [((p.x * n.z - p.z * n.x) / l) * s, (p.y / max(0.25, sqrt(1 - n.y * n.y))) * s];
  }
  poly(mat, colour, points, normal, uvs) {
    const b = this.bin(mat), n = normal ?? new T.Vector3().crossVectors(points[1].clone().sub(points[0]), points[2].clone().sub(points[0])).normalize();
    tint.set(colour);
    const at = points.map((p, i) => uvs ? uvs[i] : this.uv(mat, p, n)); if (mat === "cloth" || this.weft) { const [a, e] = at[0].map(Math.floor); for (const q of at) { q[0] -= a; q[1] -= e; } }
    points.forEach((p, i) => { at[i] = this.vertex(b, p, n, ...at[i]); });
    for (let i = 2; i < at.length; i++) b.i.push(at[0], at[i - 1], at[i]);
    return this;
  }
  quad(mat, colour, a, b, c, d, uvs) { return this.poly(mat, colour, [a, b, c, d], undefined, uvs); }
  // A box by its middle and size. `skip` leaves out faces nobody sees, by letter: l r d u b f.
  box(mat, colour, x, y, z, w, h, d, skip = "") {
    const a = w / 2, b = h / 2, c = d / 2, P = (i, j, k) => V(x + i * a, y + j * b, z + k * c);
    for (const [f, ...q] of [["l", [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], ["r", [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], ["d", [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], ["u", [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], ["b", [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], ["f", [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]])
      if (!skip.includes(f)) this.quad(mat, colour, ...q.map((e) => P(...e)));
    return this;
  }
  // By its corners.
  slab(mat, colour, x0, x1, y0, y1, z0, z1, skip) { return this.box(mat, colour, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, skip); }
  // A beam between two points.
  beam(mat, colour, a, b, w, h = w) {
    const d = V(...b).sub(V(...a)), l = d.length(), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), d.clone().normalize());
    if (abs(d.y) < l * 0.999) q.setFromRotationMatrix(new T.Matrix4().lookAt(V(0, 0, 0), d.clone().negate(), V(0, 1, 0)));
    this.stack.push(this.m);
    this.m = this.m.clone().multiply(new T.Matrix4().compose(V(...a).add(V(...b)).multiplyScalar(0.5), q, V(1, 1, 1)));
    this.n.getNormalMatrix(this.m);
    this.box(mat, colour, 0, 0, 0, w, h, l);
    this.m = this.stack.pop();
    this.n.getNormalMatrix(this.m);
    return this;
  }
  // Turned work: profile is [radius, height] from the bottom up. `inside` faces inwards.
  lathe(mat, colour, x, y, z, profile, seg = 16, { inside = false, from = 0, to = tau, flat = false } = {}) {
    const b = this.bin(mat), s = 1 / this.span(mat), sign = inside ? -1 : 1, n = V(0, 0, 0), p = V(0, 0, 0);
    tint.set(colour);
    // A whole number of repeats goes round, so there is no seam.
    const repeats = max(1, Math.round(max(...profile.map((q) => q[0])) * (to - from) * s));
    let up = 0;
    for (let j = 1; j < profile.length; j++) {
      const [r0, y0] = profile[j - 1], [r1, y1] = profile[j], l = hypot(r1 - r0, y1 - y0);
      if (l < 1e-5) continue;
      const nr = (y1 - y0) / l, ny = -(r1 - r0) / l, rows = [];
      for (const [r, h, v] of [[r0, y0, up], [r1, y1, up + l]]) {
        const row = [];
        for (let i = 0; i <= seg; i++) for (const e of flat ? [0, 1] : [0]) {
          const a = from + ((to - from) * i) / seg, m = flat ? from + ((to - from) * (i + e - 0.5)) / seg : a;
          p.set(x + sin(a) * r, y + h, z + cos(a) * r);
          n.set(sin(m) * nr * sign, ny * sign, cos(m) * nr * sign);
          row.push(this.vertex(b, p, n, ((a - from) / (to - from)) * repeats, v * s));
        }
        rows.push(row);
      }
      up += l;
      const [A, B] = rows;
      for (let i = 0; i < seg; i++) {
        const o = flat ? i * 2 + 1 : i, a0 = A[o], a1 = A[o + 1], b0 = B[o], b1 = B[o + 1];
        if (inside) { if (r0 > 1e-4) b.i.push(a0, b1, a1); if (r1 > 1e-4) b.i.push(a0, b0, b1); }
        else { if (r0 > 1e-4) b.i.push(a0, a1, b1); if (r1 > 1e-4) b.i.push(a0, b1, b0); }
      }
    }
    return this;
  }
  tube(mat, colour, x, y, z, r, h, seg = 10, r1 = r) { return this.lathe(mat, colour, x, y, z, [[0, 0], [r, 0], [r1, h], [0, h]], seg); }
  ball(mat, colour, x, y, z, w, h = w, d = w, seg = 8) {
    const prof = [];
    for (let i = 0; i <= 6; i++) prof.push([sin((i * PI) / 6) / 2, -cos((i * PI) / 6) / 2]);
    return this.at(x, y, z, 0, () => this.lathe(mat, colour, 0, 0, 0, prof, seg), V(w, h, d));
  }
  // Four faces of a room, seen from within. Openings are given by side, `at` in world coordinates.
  chamber(mat, colour, x0, x1, z0, z1, y0, y1, { n = [], s = [], e = [], w = [] } = {}) {
    this.wall(mat, colour, [x1, z0], [x0, z0], y0, y1, n.map((o) => ({ ...o, at: x1 - o.at })));
    this.wall(mat, colour, [x0, z1], [x1, z1], y0, y1, s.map((o) => ({ ...o, at: o.at - x0 })));
    this.wall(mat, colour, [x1, z1], [x1, z0], y0, y1, e.map((o) => ({ ...o, at: z1 - o.at })));
    return this.wall(mat, colour, [x0, z0], [x0, z1], y0, y1, w.map((o) => ({ ...o, at: o.at - z0 })));
  }
  // A round room or tower in flat facets. Openings sit on the facet that faces angle `a`.
  round(mat, colour, cx, cz, r, y0, y1, openings = [], inside = true, sides = 24, turn = 0) {
    const R = r / cos(PI / sides), P = (i) => { const a = turn + ((i - 0.5) * tau) / sides; return [cx + sin(a) * R, cz + cos(a) * R]; };
    for (let i = 0; i < sides; i++) {
      const mid = turn + (i * tau) / sides, half = r * Math.tan(PI / sides), holes = openings.filter((o) => { const e = o.a - mid; return abs(e - tau * Math.round(e / tau)) < 0.02; }).map((o) => ({ ...o, at: half }));
      if (inside) this.wall(mat, colour, P(i), P(i + 1), y0, y1, holes); else this.wall(mat, colour, P(i + 1), P(i), y0, y1, holes);
    }
    return this;
  }
  // A flat face pierced by openings. It stands on the line from a to b and faces the left of it
  // (walking from a to b, the room is on the left). `holes`: { at, y, w, h, arch, deep }, `at` metres along.
  wall(mat, colour, [ax, az], [bx, bz], y0, y1, holes = [], top) {
    const L = hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, n = V(dz, 0, -dx), shape = new T.Shape();
    // A doorway taller than the wall parts it in two.
    const split = top ? null : holes.find((o) => o.y <= y0 + 0.001 && o.y + o.h >= y1);
    if (split) {
      const rest = holes.filter((o) => o !== split), l = split.at - split.w / 2, r = split.at + split.w / 2, Q = (u) => [ax + dx * u, az + dz * u];
      if (l > 0.01) this.wall(mat, colour, [ax, az], Q(l), y0, y1, rest.filter((o) => o.at < l));
      if (r < L - 0.01) this.wall(mat, colour, Q(r), [bx, bz], y0, y1, rest.filter((o) => o.at > r).map((o) => ({ ...o, at: o.at - r })));
      return this;
    }
    const outline = top ? top.slice() : [[0, y0], [L, y0], [L, y1], [0, y1]], doors = [];
    const P = (u, y, k = 0) => V(ax + dx * u - n.x * k, y, az + dz * u - n.z * k);
    for (const o of holes) {
      const line = (o.arch === false ? square(o.w, o.h) : lancet(o.w, o.h)).map(([u, y]) => new T.Vector2(o.at + u, o.y + y));
      // An opening that reaches the floor is a notch in the outline, not a hole.
      if (!top && o.y <= y0 + 0.001 && o.at - o.w / 2 > 0.001 && o.at + o.w / 2 < L - 0.001) {
        const low = line.findIndex((q, i) => { const p = line[(i + 1) % line.length]; return abs(q.y - o.y) < 1e-4 && abs(p.y - o.y) < 1e-4; });
        let path = [...line.slice(low + 1), ...line.slice(0, low + 1)].map((q) => [q.x, max(y0, q.y)]);
        if (path[0][0] > path[path.length - 1][0]) path.reverse();
        doors.push([o.at, path]);
      } else shape.holes.push(new T.Path(line));
      const deep = o.deep ?? 0.5;
      for (let i = 0; deep && i < line.length; i++) {
        const a = line[i], b = line[(i + 1) % line.length];
        this.quad(mat, o.reveal ?? colour, P(b.x, b.y), P(a.x, a.y), P(a.x, a.y, deep), P(b.x, b.y, deep));
      }
    }
    if (doors.length) outline.splice(1, 0, ...doors.sort((a, b) => a[0] - b[0]).flatMap((d) => d[1]));
    shape.setFromPoints(outline.map(([u, y]) => new T.Vector2(u, y)));
    const { shape: outer, holes: inner } = shape.extractPoints(1);
    const faces = T.ShapeUtils.triangulateShape(outer, inner), all = [outer, ...inner].flat(), b = this.bin(mat);
    tint.set(colour);
    const ids = all.map((q) => { const p = P(q.x, q.y); return this.vertex(b, p, n, ...this.uv(mat, p, n)); });
    for (const [i, j, k] of faces) {
      const A = all[i], B = all[j], C = all[k], turn = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      // Seen from the left side, u runs from right to left.
      if (turn > 0) b.i.push(ids[i], ids[k], ids[j]); else b.i.push(ids[i], ids[j], ids[k]);
    }
    return this;
  }
  // A moulded frame that follows an opening's outline, standing `out` from the wall plane z = 0.
  frame(mat, colour, w, h, thick, out, arch = true, sill = true) {
    const make = (g) => (arch ? lancet(w + g * 2, h + g * (1 + TIP * 0.9)) : square(w + g * 2, h + g)), a = make(0), b = make(thick), n = a.length;
    for (let i = arch || sill ? 1 : 0; i < n; i++) {
      const j = (i + 1) % n, A = a[i], B = a[j], C = b[j], D = b[i];
      this.quad(mat, colour, V(A[0], A[1], out), V(D[0], D[1], out), V(C[0], C[1], out), V(B[0], B[1], out));
      this.quad(mat, colour, V(D[0], D[1], out), V(D[0], D[1], 0), V(C[0], C[1], 0), V(C[0], C[1], out));
      this.quad(mat, colour, V(B[0], B[1], out), V(B[0], B[1], -0.02), V(A[0], A[1], -0.02), V(A[0], A[1], out));
    }
    if (sill) this.box(mat, colour, 0, -thick * 0.4, out * 0.6, w + thick * 2.8, thick * 0.8, out * 1.6);
    return this;
  }
  // A pane filling an opening. The texture is stretched over it once.
  pane(mat, colour, w, h, z = 0, arch = true) {
    const line = arch ? lancet(w, h) : square(w, h), b = this.bin(mat), n = V(0, 0, 1);
    tint.set(colour);
    const hub = this.vertex(b, V(0, h * 0.5, z), n, 0.5, 0.5), ids = line.map(([x, y]) => this.vertex(b, V(x, y, z), n, x / w + 0.5, y / h));
    ids.forEach((id, i) => b.i.push(hub, id, ids[(i + 1) % ids.length]));
    return this;
  }
  // Pointed cross vaults over a rectangle, cut into bays, with ribs.
  vault(mat, colour, x0, x1, z0, z1, y, rise, nx, nz, rib = colour, thick = 0.22) {
    const b = this.bin(mat), w = (x1 - x0) / nx, d = (z1 - z0) / nz, N = 10, s = 1 / (this.scales[mat] ?? 2);
    // Height of a pointed arch across a span, from 0 at the feet to 1 at the crown.
    const f = (k) => { const e = 1 - abs(k * 2 - 1); return (sqrt(max(0, 1 - (1 - e) * (1 - e) * 0.86)) - sqrt(0.14)) / (1 - sqrt(0.14)); };
    const g = (u, v) => y + rise * max(f(u), f(v));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const X = x0 + i * w, Z = z0 + j * d, ids = [];
      tint.set(colour);
      for (let a = 0; a <= N; a++) for (let c = 0; c <= N; c++) {
        const u = a / N, v = c / N, e = 0.01, p = V(X + u * w, g(u, v), Z + v * d);
        // Take the slope from inside the web, so the groins stay crisp enough.
        const U = min(1 - e, max(e, u)), W = min(1 - e, max(e, v));
        const n = V((g(U + e, W) - g(U - e, W)) / (2 * e * w), -1, (g(U, W + e) - g(U, W - e)) / (2 * e * d)).normalize();
        ids.push(this.vertex(b, p, n, (abs(n.x) > abs(n.z) ? p.z : p.x) * s, (abs(n.x) > abs(n.z) ? p.x : p.z) * s));
      }
      for (let a = 0; a < N; a++) for (let c = 0; c < N; c++) {
        const q = a * (N + 1) + c, A = ids[q], B = ids[q + 1], C = ids[q + N + 2], D = ids[q + N + 1];
        // Split along the groins.
        if ((a < N / 2) === (c < N / 2)) b.i.push(A, D, C, A, C, B); else b.i.push(A, D, B, B, D, C);
      }
      const line = (P) => { for (let k = 0; k < 12; k++) { const a = P(k / 12), c = P((k + 1) / 12); this.beam("trim", rib, a, c, thick, thick * 1.2); } };
      line((k) => [X + k * w, g(k, k) - 0.03, Z + k * d]);
      line((k) => [X + k * w, g(k, 1 - k) - 0.03, Z + (1 - k) * d]);
      if (i) line((k) => [X, g(0, k) - 0.05, Z + k * d]);
      if (j) line((k) => [X + k * w, g(k, 0) - 0.05, Z]);
      this.ball("trim", rib, X + w / 2, y + rise - 0.1, Z + d / 2, thick * 3, thick * 1.8);
    }
    return this;
  }
  // A clustered pillar with base and capital.
  pillar(colour, x, y, z, r, h, seg = 12, { shafts = 0, bands = [] } = {}) {
    this.lathe("trim", colour, x, y, z, [[r * 1.7, 0], [r * 1.7, r * 0.5], [r * 1.35, r * 0.7], [r * 1.35, r], [r, r * 1.3]], seg);
    const R = shafts ? r * 0.84 : r;
    this.shaded((p) => 0.72 + 0.28 * min(1, (p.y - y - r * 1.2) / 0.5), () => this.lathe(shafts ? "trim" : "wall", colour, x, y, z, [[R, r * 1.3], [R, r * 1.3 + 0.5], [R, h - r * 1.6]], seg));
    for (let i = 0; i < shafts; i++) { const a = ((i + 0.5) / shafts) * tau; this.lathe("trim", 0xe6dccb, x + sin(a) * R, y, z + cos(a) * R, [[r * 0.27, r * 1.3], [r * 0.27, h - r * 1.6]], 6); }
    for (const b of bands) this.lathe("trim", colour, x, y, z, [[r * 0.9, b - 0.16], [r * 1.24, b - 0.09], [r * 1.24, b + 0.05], [r * 0.9, b + 0.16]], seg);
    this.lathe("trim", colour, x, y, z, [[r, h - r * 1.6], [r * 1.15, h - r * 1.5], [r * 1.1, h - r * 1.3], [r * 1.65, h - r * 0.4], [r * 1.65, h]], seg);
    return this;
  }
  // The meshes. `materials` maps names to materials.
  build(materials, setup) {
    const group = new T.Group();
    for (const [name, b] of Object.entries(this.bins)) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(b.p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(b.n, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(b.u, 2));
      g.setAttribute("color", new T.Float32BufferAttribute(b.c, 3));
      const large = light ? sorted(b) : 0;
      g.setIndex(b.i);
      const mesh = new T.Mesh(g, materials[name] ?? materials.trim);
      mesh.name = name;
      mesh.matrixAutoUpdate = false;
      setup?.(mesh, name);
      if (large && large < b.i.length * 0.8) small.push({ mesh, g, large, all: b.i.length });
      group.add(mesh); spend(g);
    }
    this.bins = {};
    return group;
  }
}
