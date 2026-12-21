import * as T from "three";
import { model, profile } from "./life";
import { cos, sin, PI, tau } from "./land";
import { scene, glowTexture } from "./kit";
export { model, profile };
export const V = (...xyz) => new T.Vector3(...xyz);
export function group(parent = scene, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export const oval = (c, x, y, z, w, h, d, a = 0, b = 0) => [
  "oval",
  c,
  x,
  y,
  z,
  w,
  h,
  d,
  a,
  b,
];
// A tapered surface swept along a spline. Width and depth vary independently.
export function sweep(color, sections, segments = 16, n = 9) {
  const axis = new T.CatmullRomCurve3(sections.map(([x, y, z]) => V(x, y, z)));
  const vertices = [],
    uv = [],
    index = [];
  let side = V(1, 0, 0);
  if (Math.abs(axis.getTangent(0).x) > 0.88) side = V(0, 1, 0);
  for (let i = 0; i <= segments; i++) {
    const u = i / segments,
      pt = axis.getPoint(u),
      t = axis.getTangent(u);
    let f = u * (sections.length - 1),
      j = Math.min(Math.floor(f), sections.length - 2);
    const a = sections[j],
      b = sections[j + 1];
    const w = T.MathUtils.lerp(a[3], b[3], f - j),
      h = T.MathUtils.lerp(a[4] ?? a[3], b[4] ?? b[3], f - j);
    side.addScaledVector(t, -side.dot(t)).normalize();
    const cross = V().crossVectors(t, side);
    for (let k = 0; k <= n; k++) {
      let q = (k * tau) / n,
        point = pt
          .clone()
          .addScaledVector(side, w * cos(q))
          .addScaledVector(cross, h * sin(q));
      vertices.push(...point.toArray());
      uv.push(k / n, u);
      let ix = i * (n + 1) + k;
      if (i * k) index.push(ix - n - 2, ix - n - 1, ix, ix - n - 2, ix, ix - 1);
    }
  }
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return [geo, color, 0, 0, 0, 1, 1, 1];
}
export function line(color, a, b, w, r = w) {
  return sweep(
    color,
    [
      [...a, w],
      [...b, r],
    ],
    1,
    7,
  );
}
const soft = glowTexture();
export function halo(parent, x, y, z, color, size) {
  let sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: soft,
      color,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  );
  parent.add(sprite);
  sprite.position.set(x, y, z);
  sprite.scale.setScalar(size);
  return sprite;
}
export function shade(parent, w, d) {
  const o = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      map: soft,
      transparent: true,
      color: 0x0a0610,
      opacity: 0.98,
      depthWrite: false,
    }),
  );
  o.rotation.x = -PI / 2;
  o.position.y = 0.045;
  parent.add(o);
  return o;
}
export function wings(parent, span, inner, outer) {
  const sides = [-1, 1].map((s) => {
    const root = group(parent);
    const primaries = group(root, s * 0.44, 0, 0.045);
    const cover = [
      sweep(
        inner,
        [
          [0, 0, 0, 0.11, 0.17],
          [s * 0.21, 0.027, 0.045, 0.092, 0.19],
          [s * 0.45, 0, 0.05, 0.064, 0.13],
        ],
        6,
      ),
    ];
    const tips = [
      sweep(
        inner,
        [
          [0, 0, 0, 0.065, 0.165],
          [s * 0.21, 0.028, -0.04, 0.043, 0.118],
          [s * 0.51, -0.024, -0.19, 0.004, 0.014],
        ],
        7,
      ),
    ];
    for (let j = 0; j < 12; j++) {
      const u = j / 11,
        x = 0.38 * u;
      cover.push(
        sweep(
          j % 3 ? inner : outer,
          [
            [s * x, 0.018, 0.12, 0.045, 0.025],
            [s * (x + 0.042), 0, -0.14, 0.059, 0.024],
            [s * (x + 0.102), -0.05, -0.29 + 0.04 * u, 0.008],
          ],
          4,
          6,
        ),
      );
      const reach = 0.42 + 0.18 * sin(u * PI * 0.85);
      tips.push(
        sweep(
          j % 3 ? outer : inner,
          [
            [s * (x * 0.88), 0, -0.05 * u, 0.048, 0.019],
            [s * (x + 0.1), 0.007, -0.18, 0.051, 0.016],
            [s * (reach * u + 0.08), -0.054, -0.42 + 0.075 * u, 0.004],
          ],
          5,
          6,
        ),
      );
    }
    model(root, cover);
    model(primaries, tips);
    root.scale.setScalar(span);
    return { s, root, primaries };
  });
  return (t, lift, fold = 0) => {
    for (let { s, root, primaries } of sides) {
      root.rotation.set(
        0,
        s * fold * 1.19,
        s * (0.11 + lift * sin(t) - fold * 0.34),
        "YZX",
      );
      primaries.rotation.z =
        s * (0.44 * lift * sin(t - 1) - 0.18 - fold * 0.66);
      primaries.rotation.y = s * fold * 0.46;
    }
  };
}
export function face(parts, y, skin, hair, scale = 1) {
  const mark = parts.length;
  parts.push(
    oval(skin, 0, 0, 0, 0.221, 0.28, 0.214),
    oval(hair, 0, 0.057, -0.026, 0.242, 0.212, 0.224),
    oval(hair, 0, 0.036, -0.078, 0.228, 0.241, 0.141),
    oval(skin, 0, -0.027, 0.099, 0.031, 0.06, 0.052),
    oval(0x734335, 0, -0.066, 0.093, 0.056, 0.008, 0.02),
  );
  for (let s of [-1, 1]) {
    parts.push(
      oval(0x261b19, 0.044 * s, 0.005, 0.097, 0.024, 0.013, 0.013),
      oval(skin, 0.107 * s, 0, 0, 0.034, 0.071, 0.034),
      oval(hair, 0.048 * s, 0.027, 0.098, 0.048, 0.011, 0.008, 0, -s * 0.17),
      oval(hair, s * 0.055, 0.097, 0.073, 0.129, 0.067, 0.052, 0, -0.41 * s),
    );
  }
  for (let p of parts.slice(mark)) {
    for (let i = 2; i < 8; i++) p[i] *= scale;
    p[3] += y;
  }
}
