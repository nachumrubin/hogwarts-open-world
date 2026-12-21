// Adapted from noniv/abyssal-garden's world.js (Maksymilian Dendura, MIT).
// Keep its rib, plank and wing profiles, emit indexed Three.js buffers.
import * as T from "three";
import { mix, rand as rnd, range as rr, smooth as sstep, clamp } from "../land";
const { pow, abs, max, min, sin, cos, PI, hypot, exp } = Math,
  TAU = 2 * PI;

class Mesh {
  p = [];
  aux = [];
  index = [];
  v(x, y, z, a = 0) {
    this.p.push(x, y, z);
    return this.aux.push(a) - 1;
  }
  quad(a, b, c, d) {
    this.index.push(a, b, c, a, c, d);
  }
  sweep(points, width, height, normal, round = 0) {
    const pts = points.map((p) => new T.Vector3(...p));
    const count = round || 4;
    for (let i = 0; i < pts.length; i++) {
      const tangent = pts[min(pts.length - 1, i + 1)]
        .clone()
        .sub(pts[max(i - 1, 0)])
        .normalize();
      const across = new T.Vector3(...normal(points[i]))
        .cross(tangent)
        .normalize();
      const up = tangent.clone().cross(across);
      const w = typeof width === "function" ? width(i) : width,
        h = typeof height === "function" ? height(i) : height;
      const start = this.aux.length;
      for (let j = 0; j < count; j++) {
        const a = (TAU * (j + 0.5)) / count,
          f = round ? 1 : Math.SQRT1_2;
        this.v(
          ...pts[i]
            .clone()
            .addScaledVector(across, cos(a) * w * f)
            .addScaledVector(up, sin(a) * h * f)
            .toArray(),
        );
        if (i) {
          const k = start + j,
            l = start + ((j + 1) % count);
          this.quad(k - count, l - count, l, k);
        }
      }
    }
  }
  tube(points, r, n) {
    this.sweep(points, r, r, () => [0, 1, 0], n);
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("span", new T.Float32BufferAttribute(this.aux, 1));
    g.setIndex(this.index);
    g.computeVertexNormals();
    return g;
  }
}
// sunken ship (bow at +x): keel with stem and stern posts, curved ribs, hull planking with a breach,
// raised stern castle with transom, deck remnants, two masts with yards, bowsprit
export function meshShip() {
  const m = new Mesh(),
    Lh = 17,
    B = 5.6,
    Dp = 7.6;
  const hb = (x) =>
    B * pow(max(1 - pow(abs(x / Lh), x < 0 ? 3.6 : 2.6), 0), 0.5);
  const dp = (x) => Dp * (1 - 0.36 * pow(abs(x / Lh), 2.5));
  const sheer = (x) => 0.5 + (x > 0 ? 3.0 : 3.8) * pow(abs(x / Lh), 2.2);
  const pt = (x, ph, off = 0) => {
    const b = hb(x) + off,
      d = dp(x) + off,
      s = sheer(x);
    return [
      x,
      s - (d + s) * pow(max(cos(ph), 0), 0.66),
      b * Math.sign(ph) * pow(abs(sin(ph)), 0.8),
    ];
  };
  const out = (p) => {
    const l = hypot(p[1] + 0.5, p[2] * 1.3) || 1;
    return [0, (p[1] + 0.5) / l, (p[2] * 1.3) / l];
  };
  const up = () => [0, 1, 0];
  const keel = [];
  for (let i = 0; i <= 44; i++) {
    const x = mix(-Lh - 1.0, Lh + 2.4, i / 44),
      e = max(abs(x) / Lh - 0.78, 0) * 4.2;
    keel.push([x, -dp(clamp(x, -Lh, Lh)) - 0.3 + e * e * e * 3.1, 0]);
  }
  m.sweep(keel, 0.55, 0.95, up);
  for (let x = -Lh + 0.7; x < Lh - 0.3; x += 0.8) {
    const a0 = rnd() < 0.1 ? rr(-0.9, -0.2) : -PI / 2,
      a1 = rnd() < 0.1 ? rr(0.2, 0.9) : PI / 2,
      pts = [];
    for (let i = 0; i <= 16; i++) pts.push(pt(x, mix(a0, a1, i / 16)));
    m.sweep(pts, 0.24, 0.3, out);
  }
  const holeX = rr(-6, 2),
    holeS = rnd() < 0.5 ? 1 : -1;
  const BR = [
    [holeX, holeS * 0.8, 3.2, 0.42],
    [7, -holeS * 0.95, 2.4, 0.34],
    [12, holeS * 0.5, 1.7, 0.28],
    [-11, -holeS * 0.55, 2.1, 0.3],
  ];
  const holed = (x, ph) => {
    for (const h of BR) {
      const a = (x - h[0]) / h[2],
        b = (ph - h[1]) / h[3];
      if (a * a + b * b < 1 + 0.45 * sin(x * 3.1 + ph * 9)) return true;
    }
    return false;
  };
  const NS = 14,
    xs = [];
  for (let x = -Lh + 0.35; x <= Lh - 0.3; x += 0.85) xs.push(x);
  for (let j = 0; j < NS; j++) {
    const p0 = mix(-1.5, 1.5, j / NS),
      p1 = mix(-1.5, 1.5, (j + 1) / NS),
      sg = p0 + p1 < 0 ? -1 : 1,
      lo = sg < 0 ? p1 : p0,
      hi = sg < 0 ? p0 : p1;
    let pv = null;
    for (const x of xs) {
      const cu = [
        m.v(...pt(x, lo, 0.27)),
        m.v(...pt(x, hi, 0.14)),
        m.v(...pt(x, lo, 0.1)),
        m.v(...pt(x, hi, 0.1)),
      ];
      if (pv && !holed(x - 0.42, (p0 + p1) / 2)) {
        if (sg > 0) {
          m.quad(pv[0], pv[1], cu[1], cu[0]);
          m.quad(pv[2], cu[2], cu[3], pv[3]);
        } else {
          m.quad(pv[0], cu[0], cu[1], pv[1]);
          m.quad(pv[2], pv[3], cu[3], cu[2]);
        }
      }
      pv = cu;
    }
  }
  for (const sgn of [-1, 1]) {
    let pts = [];
    for (let x = -Lh + 0.6; x <= Lh - 0.6; x += 1)
      pts.push(pt(x, (sgn * PI) / 2, 0.2));
    m.sweep(pts, 0.3, 0.28, up);
    // stern castle bulwarks
    for (let j = 0; j < 3; j++) {
      pts = [];
      for (let x = -Lh + 0.4; x <= -Lh + 8.5 - j; x += 0.9)
        pts.push([
          x,
          sheer(x) + 0.55 + j * 0.86,
          sgn * (max(hb(x), 2.6) + 0.15),
        ]);
      m.sweep(pts, 0.82, 0.09, () => [0, 0, sgn]);
    }
  }
  // transom
  for (let y = -3; y < sheer(-Lh) + 3; y += 0.86) {
    const w = max(1.2, 2.9 * sstep(-4.5, 1.5, y));
    if (rnd() < 0.9)
      m.sweep(
        [
          [-Lh + 0.35, y, -w],
          [-Lh + 0.35, y, w],
        ],
        0.82,
        0.1,
        () => [1, 0, 0],
      );
  }
  for (let x = -Lh + 2; x < Lh - 2; x += rr(1.8, 3.2))
    m.sweep(
      [
        [x, sheer(x) - 0.25, -hb(x)],
        [x, sheer(x) - 0.2, 0],
        [x, sheer(x) - 0.25, hb(x)],
      ],
      0.26,
      0.26,
      up,
    );
  for (let z = -3.9; z <= 3.9; z += 0.62) {
    let x = -Lh + rr(1, 5);
    while (x < Lh - 4) {
      const x1 = min(x + rr(3, 9), Lh - 3.5);
      if (rnd() < 0.6) {
        const pts = [];
        for (let xx = x; xx <= x1; xx += 1)
          if (hb(xx) > abs(z) + 0.3) pts.push([xx, sheer(xx) - 0.05, z]);
        if (pts.length > 1) m.sweep(pts, 0.56, 0.07, up);
      }
      x = x1 + rr(0.5, 3);
    }
  }
  // foremast with yard, broken main mast, bowsprit
  m.sweep(
    [
      [7, -Dp + 0.6, 0],
      [7.1, 1, 0],
      [7.4, 8, 0.3],
      [7.8, 15, 0.8],
    ],
    (k) => 0.62 - k * 0.1,
    (k) => 0.62 - k * 0.1,
    () => [1, 0, 0],
  );
  m.sweep(
    [
      [7.5, 9.5, -5.2],
      [7.5, 9.6, 0.3],
      [7.5, 9.2, 5.6],
    ],
    0.26,
    0.26,
    up,
  );
  m.sweep(
    [
      [7.7, 13.2, -3.2],
      [7.7, 13.3, 3.6],
    ],
    0.2,
    0.2,
    up,
  );
  m.sweep(
    [
      [-3, -Dp + 0.6, 0],
      [-3.2, 1, 0.2],
      [-3.9, 6, 1.0],
      [-5.2, 9.5, 2.6],
    ],
    (k) => 0.74 - k * 0.1,
    (k) => 0.74 - k * 0.1,
    () => [1, 0, 0],
  );
  m.sweep(
    [
      [Lh + 1.4, 2.6, 0],
      [Lh + 8, 5.2, 0.2],
    ],
    0.34,
    0.34,
    up,
  );
  return m.geometry();
}
// manta ray: span along x (half span = 1), nose +z; aux = span coordinate for the flap animation
export function meshManta() {
  const m = new Mesh(),
    NU = 72,
    M = 22,
    rings = [];
  for (let j = 0; j <= NU; j++) {
    const u = (j / NU) * 2 - 1,
      au = abs(u);
    let zl =
      0.52 -
      0.74 * pow(au, 1.35) +
      0.07 * exp(-pow((au - 0.13) / 0.05, 2)) -
      0.05 * exp(-pow(au / 0.05, 2)) -
      0.08 * pow(au, 5);
    const zt = -0.5 + 0.3 * pow(au, 0.8) + 0.02 - 0.08 * pow(au, 5);
    if (zl < zt + 0.004) zl = zt + 0.004;
    const th = 0.08 * pow(1 - au, 1.15) + 0.004 + 0.12 * exp(-pow(u / 0.2, 2)),
      ring = [];
    for (let k = 0; k < M; k++) {
      const a = (k / M) * TAU;
      ring.push(
        m.v(
          u,
          th * sin(a) * (0.62 + 0.38 * cos(a)),
          mix(zt, zl, 0.5 + 0.5 * cos(a)),
          u,
        ),
      );
    }
    rings.push(ring);
  }
  for (let j = 0; j < NU; j++)
    for (let k = 0; k < M; k++) {
      const k2 = (k + 1) % M;
      m.quad(rings[j][k], rings[j + 1][k], rings[j + 1][k2], rings[j][k2]);
    }
  const tail = [];
  for (let i = 0; i <= 8; i++) tail.push([0, 0, -0.42 - i * 0.19]);
  const n0 = m.p.length / 3;
  m.tube(tail, (k) => 0.016 * (1 - k / 9), 4, true);
  for (let k = n0; k < m.aux.length; k++) m.aux[k] = 0;
  for (const sx of [-1, 1]) {
    // cephalic fins
    const n1 = m.p.length / 3;
    m.tube(
      [
        [sx * 0.12, -0.02, 0.48],
        [sx * 0.135, -0.05, 0.6],
        [sx * 0.115, -0.09, 0.69],
        [sx * 0.085, -0.125, 0.74],
      ],
      (k) => 0.045 * (1 - k / 4.4),
      6,
      true,
    );
    for (let k = n1; k < m.aux.length; k++) m.aux[k] = sx * 0.1;
  }
  return m.geometry();
}
