// The player's own hands in first person: leather gloves closed round the shaft,
// and robe sleeves that run back out of view.
import * as T from "three";
import { paint } from "../kit";
import { noise } from "../land";
import { limb, oval, blend, solid } from "../blob";
const { cos, sin, PI, max, min, abs, hypot } = Math;
const V = (a) => new T.Vector3(...a);

// Built round an axis along z, with the fingers pointing left over the top.
// x is right, y is up and the broom flies toward -z.
const R = 0.043; // Radius of the shaft.
const WRIST = [0.076, 0.071, 0.088];
function gloveField() {
  const parts = [], ring = (deg, r, z) => [cos((deg * PI) / 180) * r, sin((deg * PI) / 180) * r, z];
  for (let i = 0; i < 4; i++) {
    const z = -0.052 + i * 0.0305, r = [0.0148, 0.0156, 0.015, 0.0132][i], curl = [0, 7, 4, -7][i];
    const joints = [ring(83 - i * 2, R + 0.022, z + 0.003), ring(143 + curl, R + 0.0185, z - 0.002), ring(208 + curl, R + 0.0135, z), ring(258 + curl, R + 0.0125, z + 0.002)];
    const sizes = [r * 1.12, r * 1.04, r * 0.96, r * 0.82];
    parts.push((p) => {
      let d = 9;
      for (let k = 0; k < 3; k++) d = blend(d, limb(p, joints[k], joints[k + 1], sizes[k], sizes[k + 1]), 0.007);
      // Knuckles push against the leather, which creases behind each one.
      d = blend(d, hypot(p[0] - joints[0][0], p[1] - joints[0][1] - 0.003, p[2] - joints[0][2]) - r * 1.18, 0.012);
      return blend(d, hypot(p[0] - joints[1][0], p[1] - joints[1][1], p[2] - joints[1][2]) - r * 1.12, 0.006);
    });
    const root = [WRIST[0] - 0.012, WRIST[1] - 0.001, WRIST[2] - 0.022 + (i - 1.5) * 0.013];
    parts.push((p) => limb(p, joints[0], root, r * 1.12, 0.021));
  }
  const thumb = [[0.074, 0.05, 0.046], [0.071, 0.02, -0.004], [0.057, -0.018, -0.038], [0.035, -0.045, -0.056]];
  const fingers = parts.filter((_, i) => i % 2 === 0), palm = parts.filter((_, i) => i % 2);
  return (p) => {
    let back = 9, d = 9;
    for (const f of palm) back = blend(back, f(p), 0.02);
    back = blend(back, limb(p, [WRIST[0] - 0.014, WRIST[1], WRIST[2] - 0.02], [WRIST[0] + 0.05, WRIST[1] - 0.026, WRIST[2] + 0.075], 0.0265, 0.031), 0.03);
    let t = 9;
    for (let k = 0; k < 3; k++) t = blend(t, limb(p, thumb[k], thumb[k + 1], [0.024, 0.0185, 0.0165][k], [0.0185, 0.0165, 0.0135][k]), 0.01);
    back = blend(back, t, 0.026);
    // A gap stays between neighbouring fingers.
    for (const f of fingers) d = min(d, f(p));
    d = blend(d, back, 0.013);
    const strap = p[0] * 0.56 - p[1] * 0.2 + p[2] * 0.8;
    d -= 0.0022 * max(0, 1 - abs(strap - 0.118) / 0.009) ** 0.5;
    // Creases across the back and round the wrist.
    return d + 0.0011 * sin(strap * 420 + 3 * sin(p[1] * 60)) * max(0, 1 - abs(strap - 0.092) / 0.028) +
      0.0007 * noise(p[0] * 130 + 7, p[2] * 130 + p[1] * 90);
  };
}
function sleeve(from, to) {
  const rows = 44, around = 40, pos = [], uv = [], color = [], index = [];
  const axis = V(to).sub(V(from)), long = axis.length();
  axis.normalize();
  const side = new T.Vector3(0, 1, 0).cross(axis).normalize(), up = axis.clone().cross(side), p = new T.Vector3();
  const cloth = new T.Color(0x4d0f18), red = new T.Color(0x7d1620), gold = new T.Color(0xa87d34), c = new T.Color();
  for (let j = -3; j <= rows; j++) {
    // The first rows turn back inside the cuff.
    const s = max(0, j) / rows, inner = j < 0;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * 2 * PI, hang = max(0, -sin(a));
      const fold = 0.0085 * sin(a * 5 + s * 5 + 1.4 * sin(s * 9)) * (0.45 + s) + 0.012 * sin(s * 30 + 1.6 * sin(a * 2)) * s * (1 - 0.5 * s) + 0.006 * noise(cos(a) * 2 + s * 7, sin(a) * 2 + 3);
      const r = 0.056 + 0.03 * s + 0.02 * (1 - s) ** 3 + 0.05 * hang * (1 - s) ** 1.5 + fold - (inner ? 0.004 - j * 0.004 : 0);
      p.set(...from).addScaledVector(axis, inner ? -j * 0.05 : s * long - 0.012 * hang * (1 - s)).addScaledVector(side, cos(a) * r).addScaledVector(up, sin(a) * r);
      pos.push(p.x, p.y, p.z);
      uv.push((i / around) * 5, s * long * 12);
      const w = s * long;
      c.copy(inner ? red : w < 0.012 ? red : w < 0.018 ? gold : w < 0.037 ? red : w < 0.042 ? gold : cloth).multiplyScalar(inner ? 0.3 : 1);
      color.push(c.r, c.g, c.b);
      if (j > -3 && i) {
        const n = (j + 3) * (around + 1) + i;
        index.push(n - around - 2, n - around - 1, n, n - around - 2, n, n - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export function broomHands() {
  const glove = solid(gloveField(), [-0.092, -0.085, -0.092], [0.165, 0.12, 0.195], 0.0036);
  const at = glove.attributes.position, uv = [], color = [];
  const hide = new T.Color(0x4a2c1a), worn = new T.Color(0x7a5233), dark = new T.Color(0x22130b), c = new T.Color();
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), strap = x * 0.56 - y * 0.2 + z * 0.8;
    uv.push((x + y) * 9, (z + y * 0.4) * 9);
    // Leather rubs pale on the knuckles and darkens in the creases.
    c.copy(hide).lerp(worn, max(0, min(0.75, (hypot(x, y) - R - 0.029) * 32 * (z < 0.05 ? 1 : 0) + 0.3 * noise(x * 50, z * 50))));
    if (abs(strap - 0.118) < 0.0085) c.copy(dark);
    if (hypot(x, y) < R + 0.006) c.multiplyScalar(0.45);
    color.push(c.r, c.g, c.b);
  }
  glove.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  glove.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  const grain = paint(256, 256, (g) => {
    g.fillStyle = "#888"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = 90 + 90 * Math.random();
      g.fillStyle = `rgba(${v},${v},${v},.5)`;
      g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 1 + 3 * Math.random(), 1 + 2 * Math.random(), Math.random() * 3, 0, 7); g.fill();
    }
  });
  const weave = paint(64, 64, (g) => {
    for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) {
      const v = 120 + 70 * ((i + j) % 4 < 2 ? 1 : 0) * (0.7 + 0.3 * Math.random());
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, j, 1, 1);
    }
  });
  for (const t of [grain, weave]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; }
  const leather = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, bumpMap: grain, bumpScale: 0.6 });
  const wool = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, bumpMap: weave, bumpScale: 0.5, side: T.DoubleSide });
  const hands = new T.Group();
  hands.name = "Hands";
  // [side, distance along the shaft, shaft height there, slope of the shaft, elbow]
  for (const [side, z, y, tilt, elbow] of [[1, 0.125, 0.046, 0.36, [0.33, -0.33, 0.42]], [-1, 0.36, 0.073, -0.12, [0.4, -0.36, 0.56]]]) {
    const hand = new T.Group();
    const cuff = sleeve([WRIST[0] + 0.022, WRIST[1] - 0.012, WRIST[2] + 0.034], elbow);
    hand.add(new T.Mesh(glove, leather), new T.Mesh(cuff, wool));
    hand.scale.set(side, 1, 1);
    hand.rotation.x = tilt;
    // The shaft's own space faces the other way.
    const turn = new T.Group();
    turn.rotation.y = PI;
    turn.position.set(0, y, z);
    turn.add(hand);
    hands.add(turn);
  }
  return hands;
}
