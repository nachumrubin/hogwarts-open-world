import { library } from "./library";
import * as T from "three";
import {
  seeded,
  rand,
  range,
  pick,
  PI,
  tau,
  sin,
  cos,
  abs,
  hypot,
  height,
} from "./land";
import {
  add,
  box,
  plane,
  cyl,
  rod,
  ball,
  stone,
  brick,
  slate,
  plain,
  lit,
  both,
  block,
  glow,
  paint,
  cobbles,
  flush,
} from "./kit";
const buff = 0xb2a18a,
  trim = 0x8d806b,
  dark = 0x393236,
  roof = 0x434b58,
  brass = 0xb28b47;
function lancet(luminous) {
  const map = paint(256, 640, (g, w, h) => {
    function arch(r, base, tip, c) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(128 - r, base);
      g.lineTo(128 - r, tip + r * 1.5);
      g.quadraticCurveTo(128 - r, tip + r * 0.76, 128, tip);
      g.quadraticCurveTo(128 + r, tip + r * 0.76, 128 + r, tip + 1.5 * r);
      g.lineTo(128 + r, base);
      g.fill();
    }
    arch(128, 640, 0, "#574e43");
    arch(123, 636, 6, "#ada18c");
    arch(110, 621, 24, "#51433a");
    arch(97, 610, 48, "#221e21");
    const grad = g.createLinearGradient(0, 80, 0, h);
    grad.addColorStop(0, luminous ? "#a04e26" : "#141a20");
    grad.addColorStop(0.6, luminous ? "#f7b455" : "#2b343c");
    grad.addColorStop(1, luminous ? "#ffdc83" : "#151820");
    arch(85, 600, 70, grad);
    g.clip();
    g.strokeStyle = "#392c29";
    g.lineWidth = 2.5;
    for (let i = -180; i < 850; i += 39)
      for (let d of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, i);
        g.lineTo(256, i + 318 * d);
        g.stroke();
      }
    g.strokeStyle = "#554632";
    g.lineWidth = 10;
    for (let r of [26, 42]) {
      g.beginPath();
      g.arc(128, 162, r, 0, tau);
      g.stroke();
    }
    for (let d of [-1, 1]) {
      g.beginPath();
      g.moveTo(128 + d * 31, h);
      g.lineTo(128 + d * 31, 260);
      g.quadraticCurveTo(128 + d * 31, 210, 128 + d * 72, 177);
      g.stroke();
      g.beginPath();
      g.moveTo(128 + d * 31, 260);
      g.lineTo(128, 205);
      g.stroke();
    }
    for (let i of [285, 420, 550]) g.fillRect(0, i, w, 5);
  });
  return new T.MeshBasicMaterial({ map, alphaTest: 0.35, side: T.DoubleSide });
}
const glass = [lancet(false), lancet(true)];
export function windowAt(x, y, z, w, h, a = 0, on = rand() < 0.37) {
  plane(glass[+on], 0xffffff, x, y, z, w, h, a);
  box(plain, trim, x, y - h * 0.5, z, w + 0.22, 0.16, 0.39, a);
}
function needle(x, y, z, r, h, n = 16) {
  cyl(slate, roof, x, y + h * 0.5, z, r, h, 0.025, n);
  cyl(plain, 0x242832, x, y + 0.13, z, r * 1.025, 0.32, 0.98, n);
  for (let t of [0.1, 0.62, 0.88])
    cyl(plain, roof, x, y + h * t, z, r * (1.07 - t), 0.21, 0.94, n);
  if (r > 3)
    for (let i = 0; i < 8; i++) {
      let a = (i * PI) / 4;
      rod(
        plain,
        0x666566,
        x + sin(a) * r,
        y,
        z + cos(a) * r,
        x,
        y + h * 1.02,
        z,
        0.072,
        0.5,
        4,
      );
    }
  cyl(plain, brass, x, y + h + 0.44, z, 0.088, 2.3, 0.16, 6);
  ball(plain, brass, x, y + h, z, 0.48);
}
function turret(x, y, z, r, h) {
  cyl(stone, 0xd6c6b7, x, y - h * 0.22, z, r * 0.15, h * 0.4, 6.66, 8);
  cyl(stone, 0xe7daca, x, y + h * 0.28, z, r, h * 0.59, 1, 8);
  cyl(plain, trim, x, y + h * 0.55, z, r * 1.13, 0.52, 1, 8);
  needle(x, y + h * 0.58, z, r * 1.26, h * 0.84, 8);
  for (let a = 0; a < tau - 0.01; a += PI / 2)
    windowAt(
      x + sin(a + 0.393) * r * 0.94,
      y + h * 0.31,
      z + cos(a + 0.393) * r * 0.94,
      r * 0.58,
      h * 0.27,
      a + 0.393,
    );
}
export function tower(x, z, r, h, spire, base = 38, sat = 0) {
  const n = r > 7 ? 20 : 12,
    y = base + h;
  block(x, z, r * 1.75, r * 1.75, base - 14, h + spire * 0.56 + 14);
  cyl(stone, 0xcdc1af, x, base + h / 2 - 7, z, r, h + 14, 1, n);
  cyl(brick, 0xb8ac9e, x, base - 3, z, r * 1.1, 12, 0.92, n);
  for (let [v, k, d] of [
    [0.12, 1.04, 0.52],
    [0.6, 1.026, 0.44],
    [0.81, 1.04, 0.5],
    [0.94, 1.05, 0.56],
    [0.98, 1.11, 1.1],
    [1, 1.14, 0.48],
  ])
    cyl(plain, trim, x, base + h * v, z, r * k, d, 1, n);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * tau) / n,
      dx = sin(a),
      dz = cos(a),
      R = r * cos(PI / n) + 0.055;
    for (let v of [0.24, 0.46, 0.72, 0.873])
      if (i % 2 === 0 || (v === 0.873 && r > 5))
        windowAt(
          x + dx * R,
          base + v * h,
          z + dz * R,
          r * (n === 20 ? 0.16 : 0.26),
          Math.min(h * 0.099, 6.2),
          a,
        );
    box(
      plain,
      buff,
      x + dx * r,
      y - h * 0.045,
      z + dz * r,
      0.45,
      h * 0.08,
      0.55,
      a,
    );
    if (i % 2 === 0) {
      box(
        stone,
        0xe0d5c4,
        x + sin(a - PI / n) * r,
        base + h * 0.38,
        z + cos(a - PI / n) * r,
        0.58,
        h * 0.83,
        0.61,
        a - PI / n,
      );
      if (!spire)
        box(
          plain,
          buff,
          x + dx * r,
          y + 0.8,
          z + dz * r,
          r * 0.25,
          1.6,
          0.85,
          a,
        );
    }
  }
  if (spire) needle(x, y, z, r * 1.21, spire, n);
  for (let i = 0; i < sat; i++) {
    let a = (i * tau) / sat + 0.25;
    turret(
      x + sin(a) * r,
      y - 2,
      z + cos(a) * r,
      r * 0.245,
      Math.min(h * 0.42, 17),
    );
  }
}
export function gable(x, y, z, w, d, h, a = 0, m = slate, tint = roof) {
  const l = hypot(h, w / 2),
    tilt = Math.atan2(2 * h, w);
  for (let s of [-1, 1]) {
    box(
      m,
      tint,
      x + (cos(a) * w * s) / 4,
      y + h / 2,
      z - (sin(a) * w * s) / 4,
      l + 1,
      0.34,
      d + 1.5,
      a,
      0,
      -s * tilt,
    );
  }
  box(plain, dark, x, y + h, z, 0.35, 0.44, d + 2, a);

  for (let s of [-1, 1])
    add(
      triangle,
      both,
      trim,
      x + (sin(a) * d * s) / 2,
      y,
      z + (cos(a) * d * s) / 2,
      w,
      h,
      1,
      a,
    );
}
const triangle = new T.BufferGeometry();
triangle.setAttribute(
  "position",
  new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3),
);
triangle.computeVertexNormals();
// Castle masonry. Reuse the same stone profiles across bays for instancing.
const ashlar = new T.Color(0xffefd5).multiplyScalar(1.35),
  coping = 0xc9b69a,
  shadow = 0x756655;
function profile(draw) {
  const shape = new T.Shape();
  draw(shape);
  shape.closePath();
  return new T.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 10,
  }).translate(0, 0, -0.5);
}
const archHead = profile((s) => {
  s.moveTo(-0.5, 0);
  s.quadraticCurveTo(-0.46, 0.54, 0, 0.88);
  s.quadraticCurveTo(0.46, 0.54, 0.5, 0);
  s.lineTo(0.5, 1);
  s.lineTo(-0.5, 1);
});
const strut = profile((s) => {
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.18, 0.65, 1, 0.78);
  s.lineTo(1, 1);
  s.lineTo(0, 0.41);
});
function arch(x, y, z, w, h, d, a = 0) {
  add(archHead, plain, coping, x, y, z, w, h, d, a);
  add(archHead, plain, shadow, x, y - 0.18, z, w, h, d * 0.93, a);
}
function spirelet(x, y, z, w, h) {
  box(stone, ashlar, x, y + h * 0.24, z, w, h * 0.48, w);
  for (const t of [0.04, 0.42, 0.48])
    box(plain, coping, x, y + h * t, z, w * 1.2, h * 0.045, w * 1.2);
  cyl(plain, coping, x, y + h * 0.73, z, w * 0.8, h * 0.51, 0.06, 4, PI / 4);
  ball(plain, coping, x, y + h, z, w * 0.26);
}
function parapet(x, y, z, w, d, n) {
  box(plain, shadow, x, y - 0.29, z, w + 0.48, 0.35, d + 0.48);
  box(stone, ashlar, x, y + 0.34, z, w + 0.86, 1, d + 0.86);
  box(plain, coping, x, y + 0.91, z, w + 1.1, 0.23, d + 1.1);
  box(cobbles, trim, x, y + 1.04, z, w - 0.81, 0.12, d - 0.81);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const u = i / n - 0.5;
      box(
        stone,
        ashlar,
        x + s * w * u,
        y + 1.55,
        z + (s * d) / 2,
        (w / n) * 0.54,
        1.25,
        0.83,
      );
      box(
        stone,
        ashlar,
        x - (s * w) / 2,
        y + 1.55,
        z + s * d * u,
        0.83,
        1.25,
        (d / n) * 0.54,
      );
      box(
        plain,
        coping,
        x + s * w * (u + 0.5 / n),
        y - 0.84,
        z + (s * d) / 2,
        0.48,
        1.36,
        0.78,
      );
      box(
        plain,
        coping,
        x - (s * w) / 2,
        y - 0.84,
        z + s * d * (u + 0.5 / n),
        0.78,
        1.36,
        0.48,
      );
    }
}
// A freestanding octagonal lantern with recessed pairs of lights in each bay.
function astronomyTower(x, z) {
  const r = 9.6,
    top = 128;
  block(x, z, 17.8, 17.8, 24, top - 24 + 9);
  cyl(stone, 0xfff1dc, x, (top + 24) / 2, z, r, top - 24, 1, 8);
  for (let y = 48; y <= 128; y += 8) {
    cyl(plain, shadow, x, y - 0.39, z, r + 0.23, 0.33, 1, 8);
    cyl(plain, coping, x, y, z, r + 0.38, 0.52, 1, 8);
  }
  cyl(stone, ashlar, x, 131, z, 8.7, 9, 1, 8);
  cyl(plain, coping, x, 135.5, z, 9, 0.53, 1, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      b = a + PI / 8,
      X = x + r * sin(a),
      Z = z + r * cos(a);
    box(stone, ashlar, X, 82, Z, 1.54, 96, 1.5, a);
    box(
      plain,
      coping,
      X + 0.79 * sin(a),
      85,
      Z + 0.79 * cos(a),
      0.52,
      90,
      0.46,
      a,
    );
    for (let y of [48, 80, 112, 127])
      box(plain, ashlar, X, y, Z, 1.96, 0.66, 2, a);
    for (let y = 52; y <= 124; y += 8) {
      for (let j of [-1, 1])
        windowAt(
          x + 8.94 * sin(b) + j * 1.43 * cos(b),
          y,
          z + 8.94 * cos(b) - j * 1.43 * sin(b),
          2.42,
          5.94,
          b,
        );
    }
    spirelet(X, 129, Z, 1.43, 14);
    box(plain, coping, X, 128.6, Z, 1.85, 1.31, 1.85, a);
    spirelet(x + 8 * sin(b), 135, z + 8 * cos(b), 0.86, 5.4);
    for (const s of [-1, 1])
      windowAt(
        x + 8.12 * sin(b) + s * 1.35 * cos(b),
        131.89,
        z + 8.12 * cos(b) - s * 1.35 * sin(b),
        2.36,
        6,
        b,
      );
  }
  cyl(slate, roof, x, 137.2, z, 7.6, 4, 0.28, 8);
}
// The upper gallery has an open arcade on a single spanning arch.
function gallery(x, z, w, y) {
  arch(x, y, z, w, 10, 5.1);
  box(stone, ashlar, x, y + 10.42, z, w, 1.2, 5.56);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const drop = 1 + i * i * 0.5;
      block(
        x + (s * w * (i + 0.5)) / 8,
        z,
        w / 8,
        5,
        y + 8.4 - drop,
        drop + 0.1,
      );
    }
  }
  block(x, z, w, 5.5, y + 8.4, 11);
  for (let j = 0; j < 5; j++) {
    const u = x + w * (j / 5 - 0.4);
    arch(u, y + 15, z, w / 5, 3.9, 4.8);
    for (let s of [-1, 1]) {
      if (s === 1 || j === 0) {
        const p = u + (s * w) / 10;
        box(stone, ashlar, p, y + 13, z, 0.88, 5, 4.8);
        box(plain, coping, p, y + 15, z, 1.48, 0.48, 5.38);
      }
      box(stone, ashlar, u, y + 11.6, z + s * 2.18, w / 5, 1.5, 0.55);
    }
  }
  box(plain, coping, x, y + 19, z, w, 0.63, 5.7);
  for (let j = 0; j < 19; j++)
    box(stone, ashlar, x + ((j - 9) * w) / 19, y + 19.9, z, w / 36, 1.48, 5.1);
}
function keep(x, z, w, d, y, base = 26) {
  box(stone, ashlar, x, (y + base) / 2, z, w, y - base, d);
  block(x, z, w, d, base, y - base + 2);
  for (let t = y - 7; t > Math.max(39, base); t -= 8) {
    box(plain, coping, x, t, z, w + 0.46, 0.44, d + 0.46);
    for (const s of [-1, 1])
      for (let j = -1; j <= 1; j++) {
        windowAt(
          x + j * w * 0.245,
          t + 3.7,
          z + s * (d / 2 + 0.07),
          w * 0.18,
          5.7,
        );
        windowAt(
          x + s * (w / 2 + 0.07),
          t + 3.7,
          z + j * d * 0.245,
          d * 0.18,
          5.7,
          PI / 2,
        );
      }
  }
  parapet(x, y, z, w, d, 8);
  for (let s of [-1, 1])
    for (let j of [-1, 1]) {
      const X = x + (s * w) / 2,
        Z = z + (j * d) / 2;
      box(stone, 0xffeed7, X, (base + y) / 2, Z, 1.38, y - base, 1.38);
      spirelet(X, y, Z, 1.48, 6.4);
    }
}
function bellTower(x, z) {
  keep(x, z, 10, 10, 78);
  block(x, z, 10, 10, 78, 19);
  for (let s of [-1, 1]) {
    arch(x, 87, z + s * 4.34, 8.5, 5, 1.42);
    arch(x + s * 4.34, 87, z, 8.5, 5, 1.42, PI / 2);
    for (let j of [-1, 1]) {
      box(stone, ashlar, x + s * 4.27, 85, z + j * 4.27, 1.68, 14, 1.68);
      spirelet(x + s * 4.27, 92, z + j * 4.27, 1.29, 6);
    }
  }
  cyl(plain, 0x594428, x, 87, z, 2.43, 4, 0.54, 16);
  cyl(plain, brass, x, 85, z, 2.82, 0.75, 0.84, 16);
  cyl(plain, dark, x, 89, z, 0.27, 7);
  ball(plain, brass, x, 84, z, 1);
  box(plain, coping, x, 92, z, 11, 0.79, 11);
  cyl(slate, roof, x, 99, z, 7.45, 14, 0.02, 4, PI / 4);
  cyl(plain, brass, x, 106, z, 0.11, 3);
}
function castleTowers() {
  astronomyTower(-34, -17);
  tower(-87, -17, 10.6, 68, 27, 38, 3);
  gallery(-60, -17, 36, 84);
  keep(-93, 11, 17, 18, 81);
  keep(-15, 30, 16, 18, 58, 46.45);
  // Relieve the library lintel above the existing passage.
  arch(-15, 44.21, 39.25, 4, 2.2, 0.72);
  for (const s of [-1, 1]) {
    box(stone, ashlar, -15 + 2.28 * s, 42.38, 39.39, 0.56, 8.76, 0.68);
    box(plain, coping, -15 + 2.28 * s, 44.21, 39.39, 0.92, 0.44, 0.94);
    windowAt(-15 + 4.73 * s, 42.12, 39.49, 2.58, 5.1, 0, false);
  }
  bellTower(-3, 13);
  for (const args of [
    [-118, -45, 8, 34, 21],
    [-119, 17, 6, 25, 0],
    [-106, 31, 9, 48, 22, 38, 1],
    [-86, 25, 4.7, 27, 13],
    [-22, -34, 5, 39, 19],
    [-9, -45, 7, 43, 16, 38, 3],
    [-26, 34, 3.5, 19, 0],
    [-50, -54, 8, 45, 0],
    [-77, -57, 7, 36, 19],
    [4, 47, 4.2, 15, 12],
    [4, 63, 4.2, 15, 12],
  ])
    tower(...args);
  // West cloister adjoining the keep. Leave the arcade open at ground level.
  for (let j = 0; j < 3; j++) {
    const x = -97 + j * 4;
    arch(x, 44, 26, 4, 3.2, 5);
    for (const s of [-1, 1]) {
      if (s === 1 || j === 0) {
        box(stone, ashlar, x + 2 * s, 41, 26, 0.8, 7, 5);
        block(x + 2 * s, 26, 0.8, 5, 38, 7);
      }
      windowAt(x, 51, 26 + s * 2.57, 2.32, 5.5);
    }
  }
  box(stone, ashlar, -93, 51, 26, 12, 8, 5);
  block(-93, 26, 12, 5, 45, 11);
  parapet(-93, 55, 26, 12, 5, 6);
}

function wing(x, z, w, d, h, a = 0) {
  const y = 38 + h;
  block(x, z, a ? d : w, a ? w : d, 24, h + w * 0.52 + 14);
  box(stone, 0xcfbfae, x, 38 + h / 2 - 6, z, w, h + 12, d, a);
  gable(x, y, z, w, d, w * 0.61, a);
  for (const s of [-1, 1]) {
    for (const j of [-1, 0, 1]) {
      const dx = j * w * 0.157,
        dz = s * (d / 2 + 0.09),
        h = w * (j === 0 ? 0.38 : 0.23);
      windowAt(
        x + cos(a) * dx + sin(a) * dz,
        y + 1.12 + h / 2,
        z - sin(a) * dx + cos(a) * dz,
        w * 0.137,
        h,
        a,
        false,
      );
    }
  }
  for (let v of [0, 0.56, 0.94, 1])
    box(plain, trim, x, 38 + v * h, z, w + 0.9, 0.56, d + 0.9, a);
  for (let s of [-1, 1]) {
    for (let i = -d / 2 + 2; i < d / 2; i += 4.2) {
      const X = x + cos(a) * (w / 2 + 0.06) * s + sin(a) * i,
        Z = z - sin(a) * (w / 2 + 0.06) * s + cos(a) * i;
      for (let t of [0.22, 0.43, 0.735])
        windowAt(X, 38 + h * t, Z, 1.8, h * 0.17, a + (s * PI) / 2);
      box(
        stone,
        0xe0d7cd,
        X - sin(a) * 2.08,
        38 + h * 0.47,
        Z - cos(a) * 2.08,
        0.95,
        h * 0.98,
        0.7,
        a,
      );
      if (rand() < 0.48) {
        const u = X - cos(a) * w * 0.145 * s,
          v = Z + sin(a) * w * 0.145 * s;
        box(stone, 0xc4bbaf, u, y + w * 0.16, v, 2.6, w * 0.33, 2.2, a);
        const face = a + (s * PI) / 2;
        gable(u, y + w * 0.32, v, 2.3, 2.8, 1.8, face);
        windowAt(
          u + cos(a) * s * 1.36,
          y + w * 0.243,
          v - sin(a) * s * 1.36,
          1.31,
          w * 0.15,
          face,
          false,
        );
      }
    }
    for (let j = -w * 0.32; j <= w * 0.38; j += w * 0.22)
      for (let t of [0.34, 0.74]) {
        windowAt(
          x + j * cos(a) + (d / 2 + 0.06) * s * sin(a),
          38 + h * t,
          z - j * sin(a) + (d / 2 + 0.06) * s * cos(a),
          w * 0.15,
          h * 0.27,
          a + (s < 0 ? PI : 0),
        );
      }
  }
}
export function lamp(x, y, z, s = 1) {
  const metal = 0x302926;
  for (let [h, r, H, t] of [
    [0.09, 0.29, 0.18, 1],
    [0.35, 0.2, 0.4, 0.7],
    [1.32, 0.092, 1.7, 0.58],
    [2.15, 0.15, 0.19, 1.52],
    [2.29, 0.31, 0.12, 0.83],
    [2.97, 0.375, 0.27, 0.28],
    [3.15, 0.096, 0.24, 0.13],
  ])
    cyl(plain, metal, x, y + s * h, z, s * r, s * H, t, 8);
  for (let h of [0.55, 1.91, 2.06, 2.33, 2.83])
    cyl(
      plain,
      brass,
      x,
      y + s * h,
      z,
      (h > 2.3 ? 0.276 : 0.118) * s,
      0.047 * s,
      1,
      8,
    );
  cyl(lit, 0xffda84, x, y + 2.58 * s, z, 0.225 * s, 0.52 * s, 1.21, 6);
  for (let i = 0; i < 6; i++) {
    let a = (i * PI) / 3;
    rod(
      plain,
      metal,
      x + 0.23 * s * sin(a),
      y + s * 2.3,
      z + 0.23 * s * cos(a),
      x + 0.29 * s * sin(a),
      y + s * 2.9,
      z + 0.29 * s * cos(a),
      s * 0.024,
    );
  }
  glow(x + 0.18 * s, y + 2.58 * s, z + 0.28 * s, 3.26 * s);
}
function hallButtress(s, z) {
  const x = -59 + s * 17.5;
  block(x, z, 1.7, 1.8, 38, 19);
  box(stone, ashlar, x, 46, z, 1.58, 17, 1.73);
  for (const y of [39, 47, 51, 54.5])
    box(plain, coping, x, y, z, 1.94, 0.42, 2.05);
  for (const y of [45, 49.5])
    add(strut, plain, coping, x, y, z, 5.5, 6.6, 1.03, s > 0 ? PI : 0);
  spirelet(x, 54.6, z, 1.22, 6.9);
}
function hallFront() {
  const x = -59,
    z = 31;
  // The screen wall masks the end of the pitched roof, leaving the hall door open.
  box(stone, ashlar, x, 65.5, z, 24.6, 15, 1.72);
  block(x, z, 24.6, 1.8, 58, 15);
  box(stone, ashlar, x, 57, 32.65, 12, 18, 2.16);
  block(x, 32.65, 12, 2.16, 48, 18);
  arch(x, 45.1, 32.12, 6, 3, 3.2);
  block(x, 32, 6, 3, 47.6, 1);
  const facing = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    PI / 2,
  );
  for (let s of [-1, 1]) {
    const X = x + 11.88 * s;
    for (const j of [-1, 1]) {
      box(plain, coping, X + j * 0.95, 56.1, 32.72, 0.21, 35, 0.36);
      box(
        stone,
        ashlar,
        x + s * 8.26 + j * 1.88,
        56.94,
        31.89,
        0.44,
        15.89,
        0.55,
      );
    }
    box(stone, ashlar, X, 56, z, 2.85, 37, 3.32);
    block(X, z, 2.85, 3.32, 38, 37);
    for (const y of [39.4, 47.8, 58, 65.3, 69.8, 73.5])
      box(plain, coping, X, y, z, 3.27, 0.47, 3.8);
    for (let j of [-1, 1]) {
      const p = x + s * (j === 1 ? 5.63 : 3.28);
      box(stone, ashlar, p, 43, 32.55, 0.76, 10.2, 2.24);
      for (const h of [38.6, 44.97, 47.8])
        box(plain, coping, p, h, 32.55, 1.14, 0.44, 2.65);
    }
    // Open corner lanterns and their four satellite finials.
    for (let j of [-1, 1]) {
      arch(X, 76.33, z + 1.23 * j, 2.62, 1.93, 0.48);
      arch(X + 1.23 * j, 76.33, z, 2.62, 1.93, 0.48, PI / 2);
      for (let k of [-1, 1]) {
        box(plain, coping, X + 1.23 * j, 76, z + 1.23 * k, 0.43, 5, 0.43);
        spirelet(X + 1.23 * j, 78.25, z + 1.23 * k, 0.51, 3.3);
      }
    }
    box(plain, coping, X, 78.25, z, 3.52, 0.41, 3.52);
    spirelet(X, 78.36, z, 2.05, 8.3);
    for (const [r, depth, c] of [
      [1.32, 1.72, coping],
      [1.12, 1.84, shadow],
      [0.91, 1.98, coping],
    ])
      cyl(plain, c, x + 8.25 * s, 56.7, 31.05, r, depth, 1, 16, facing);
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4;
      ball(
        plain,
        shadow,
        x + 8.25 * s + 0.49 * sin(a),
        56.7 + 0.49 * cos(a),
        32.065,
        0.29,
        0.55,
        0.14,
        0,
        0,
        -a,
      );
    }
    ball(plain, brass, x + 8.25 * s, 56.7, 32.15, 0.58, 0.58, 0.31);
  }
  for (const y of [47.9, 49, 65.15, 69.85, 73])
    box(plain, coping, x, y, 31.83, 23.72, 0.44, 1.04);
  // Two courses of blind tracery above the projecting three-light oriel.
  for (const y of [65.45, 70.13]) {
    const h = y > 69 ? 2.72 : 4.13;
    for (let j = -5; j <= 5; j++) {
      const X = x + j * 1.91;
      box(plain, shadow, X, y + h * 0.5, 32.07, 1.62, h, 0.21);
      box(stone, ashlar, X, y + h * 0.45, 32.23, 1.29, h * 0.9, 0.22);
      arch(X, y + h - 1.55, 32.39, 1.67, 1.53, 0.4);
    }
  }
  for (let j = -1; j <= 1; j++) {
    const X = x + j * 3.48;
    windowAt(X, 56.99, 33.81, 3.54, 14.88, 0, j === 0);
    for (const y of [54.04, 59.06])
      box(plain, coping, X, y, 33.94, 3.52, 0.16, 0.26);
    box(plain, coping, X, 55.2, 33.97, 0.15, 11.28, 0.22);
  }
  for (let j = -1.5; j <= 1.5; j++)
    box(plain, coping, x + j * 3.48, 56.82, 33.86, 0.37, 15.79, 0.55);
  for (const y of [48.24, 49.1, 64.74])
    box(plain, coping, x, y, 33, 12.71, 0.52, 2.38);
  box(slate, roof, x, 65.92, 33, 12.52, 0.48, 3.78, 0, 0.64);
  for (let j = -8; j <= 8; j++)
    box(plain, ashlar, x + j * 1.32, 73.56, z, 0.83, 1.08, 1.68);
}
// Branching sprays of autumn ivy on the stonework, local to this facade.
function ivy() {
  const map = paint(384, 768, (g, w, h) => {
    function branch(x, y, angle, length, depth) {
      for (let i = 0; i < length; i++) {
        angle = angle * 0.975 + range(-0.15, 0.15);
        const X = x + sin(angle) * 7,
          Y = y - cos(angle) * 7;
        g.strokeStyle = "#442b16";
        g.lineWidth = depth + 1;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(X, Y);
        g.stroke();
        x = X;
        y = Y;
        if (depth > 0 && i % 7 === 2)
          branch(
            x,
            y,
            angle + pick([-0.94, 0.94]),
            (length - i) * 0.46,
            depth - 1,
          );
        for (let j = 0; j < 5; j++) {
          g.save();
          g.translate(x + range(-13, 13), y + range(-9, 9));
          g.rotate(range(-1.4, 1.4));
          const k = range(3, 8);
          g.scale(k, k);
          g.fillStyle = pick([
            "#883424",
            "#b75323",
            "#de8125",
            "#9d4421",
            "#582619",
            "#613521",
          ]);
          g.beginPath();
          g.moveTo(0, 1.4);
          g.lineTo(-1, -0.57);
          g.lineTo(0, -0.32);
          g.lineTo(1, -0.57);
          g.fill();
          g.restore();
        }
      }
    }
    g.translate(w * 0.175, 0);
    g.scale(0.65, 1);
    for (const a of [-0.37, 0.03, 0.26]) branch(w / 2, h, a, range(84, 109), 2);
  });
  return new T.MeshLambertMaterial({ map, alphaTest: 0.44 });
}

function hallRoof() {
  const vine = seeded(247, ivy);
  plane(vine, 0xffffff, -47.1, 49, 33.02, 5.6, 22);
  plane(vine, 0x819948, -70.8, 45, 33.02, 4.4, 14);
  for (const [x, z, h] of [
    [-76.5, 3, 14],
    [-41.5, 17, 16],
    [-41.5, -4, 10],
    [-76.5, 24, 9],
  ]) {
    const s = Math.sign(x + 59);
    plane(
      vine,
      z === 17 ? 0x819948 : 0xffffff,
      x + s * 1.03,
      38 + h / 2,
      z,
      3.8,
      h,
      (s * PI) / 2,
    );
  }
  hallFront();
  for (const s of [-1, 1]) {
    box(plain, coping, -59 + s * 12.25, 58, 3, 1, 0.67, 56);
    for (let j = 0; j < 40; j++)
      box(
        stone,
        ashlar,
        -59 + s * 12.25,
        58.71,
        -24.4 + j * 1.4,
        0.59,
        1.17,
        0.73,
      );
  }
  cyl(stone, ashlar, -59, 72, 2, 2.21, 7, 1, 8);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * PI) / 4;
    windowAt(-59 + 2.09 * sin(a), 73.5, 2 + 2.09 * cos(a), 1.28, 2.8, a, true);
  }
  needle(-59, 75.36, 2, 2.74, 9, 8);
}

export function hall() {
  // Pairs of long pennants hung beneath the hammerbeams.
  for (let i = 0; i < 5; i++)
    for (let s of [-1, 1]) {
      const X = -59 + s * 8.9,
        Z = -16 + i * 9,
        c = [0x802121, 0x274867, 0xbd8234, 0x20503b][(i + (s + 1)) % 4];
      box(plain, c, X, 52.4, Z, 2.34, 8, 0.07);
      box(plain, brass, X, 56.43, Z, 2.75, 0.18, 0.17);
      for (let j of [-1, 1]) box(plain, brass, X + j, 52.4, Z, 0.055, 8, 0.1);
      box(plain, brass, X, 51.97, Z, 1.02, 1.02, 0.109, 0, 0, 0.785);
      box(plain, c, X, 51.97, Z, 0.75, 0.75, 0.12, 0, 0, 0.785);
      for (let j of [48.62, 48.8]) box(plain, brass, X, j, Z, 2.34, 0.057, 0.1);
    }
  block(-59, 3, 24, 56, 58, 14);

  const x = -59,
    y = 38,
    z = 3;
  box(cobbles, 0xe4d9be, x, y, z, 24, 0.34, 56);
  gable(x, 58, z, 24, 56, 14);
  for (let i = 0; i <= 8; i++) {
    const Z = -25 + i * 7;
    for (let s of [-1, 1]) {
      const X = x + 12 * s;
      box(stone, 0xeee1ce, X, 48, Z, 1.85, 21, 1.22);
      block(X, Z, 2, 1.3, 38, 21);
      box(stone, 0xe1d4c3, X + 1.16 * s, 44, Z, 1.36, 15, 1.34);
      hallButtress(s, Z);
      rod(plain, trim, X, 50, Z, x + 6 * s, 58, Z, 0.4);
      rod(plain, dark, X, 58, Z, x, 71, Z, 0.42);
      if (i < 8) {
        const zz = Z + 3.5;
        box(stone, 0xded1bd, X, 40, zz, 1, 4, 6.4);
        block(X, zz, 1, 6.5, 38, 20);
        box(stone, 0xcebfac, X, 57, zz, 1, 2.4, 6.4);
        windowAt(X, 49, zz, 6.2, 14, PI / 2, true);
        for (const j of [-1, 1])
          box(plain, coping, X + s * 0.19, 47.5, zz + j * 0.92, 0.44, 11, 0.18);
        box(plain, coping, X + s * 0.19, 48, zz, 0.44, 0.24, 5.84);
      }
    }
    rod(plain, dark, x - 12, 57.4, Z, x + 12, 57.4, Z, 0.29);
  }
  for (let Z of [-25, 31]) {
    for (let s of [-1, 1]) {
      box(stone, 0xe2d5bc, x + s * 7.5, 48, Z, 9, 20, 1.4);
      block(x + s * 7.5, Z, 9, 1.4, 38, 20);
      for (let k of [-1, 1])
        if (Z === 31 && k === 1)
          windowAt(x + s * 8.18, 43.02, 31.76, 3.45, 7.8, 0, false);
        else
          windowAt(
            x + s * 7.5,
            49,
            Z + k * 0.75,
            4.3,
            12,
            k === 1 ? 0 : PI,
            true,
          );
    }
    box(stone, 0xd3bfae, x, 53, Z, 6, 10, 1.4);
    for (let k of [-1, 1])
      windowAt(x, 55, Z + k * 0.79, 5.6, 12, k === 1 ? 0 : PI, true);
  }
  for (let X of [-67, -62.5, -55.5, -51]) {
    box(plain, 0x693c23, X, 39.05, 5, 1.45, 0.17, 35);
    block(X, 5, 1.45, 35, 38, 1.3);
    for (let s of [-1, 1])
      box(plain, 0x583620, X + s * 1.16, 38.62, 5, 0.52, 0.14, 35);
    for (let j = -12; j < 23; j += 2.6) {
      for (let s of [-1, 1]) {
        box(plain, dark, X + s * 1.16, 38.38, j, 0.23, 0.57, 0.28);
        cyl(plain, 0xc9b28c, X + s * 0.4, 39.16, j, 0.23, 0.04);
        cyl(plain, brass, X + s * 0.29, 39.295, j + 0.38, 0.055, 0.27, 1.67);
      }
      box(plain, dark, X, 38.56, j, 0.47, 1, 0.62);
    }
  }
  box(plain, 0x7d2423, x, 38.19, 6, 3, 0.045, 49);
  for (let s of [-1, 1])
    box(plain, brass, x + 1.34 * s, 38.22, 6, 0.065, 0.015, 49);
  for (let i = 0; i < 104; i++) {
    const X = range(-69, -49),
      Z = range(-21, 28),
      Y = range(43, 52);
    cyl(plain, 0xffedcb, X, Y, Z, 0.066, 0.56);
    ball(lit, 0xffd373, X, Y + 0.36, Z, 0.112, 0.24, 0.112);
    if (i % 4 === 0) glow(X, Y + 0.36, Z, 1.6);
  }
  hallRoof();
  // Keep the same world seed after replacing the two round entry towers.
  for (let i = 0; i < 48; i++) rand();
  for (let s of [-1, 1]) {
    lamp(x + 4 * s, y, 33);
  }
}
function viaduct() {
  for (let i = 0; i < 10; i++) {
    const x = 6 + i * 24;
    box(brick, 0xbcb1a2, x, 5, 55, 4.36, 65, 8);
    for (let s of [-1, 1]) {
      cyl(stone, 0xd7c5ab, x, 17, 55 + s * 3.6, 1.56, 42, 0.7, 8);
      cyl(plain, trim, x, 36.7, 55 + s * 3.6, 1.48, 1.7, 1, 8);
      box(stone, 0xe5d6c4, x + 12, 38.58, 55 + s * 4.24, 24, 1.25, 0.56);
      box(plain, trim, x + 12, 39.24, 55 + s * 4.24, 24, 0.19, 0.75);
      if (i % 2 === 0) lamp(x, 38.8, 55 + s * 4.21, 0.8);
    }
    box(cobbles, 0xc3b8a9, x + 12, 36.85, 55, 24, 2.3, 8.7);
    for (let j = 0; j < 18; j++) {
      let a = ((j + 0.5) * PI) / 18,
        H = 10.35 * sin(a);
      box(
        stone,
        0xd8ccb6,
        x + 12 + 10.44 * cos(a),
        25.6 + H,
        55,
        1.5,
        2.21,
        8.18,
        0,
        0,
        a,
      );
      box(
        brick,
        0xaaa39c,
        x + 12 + 10.44 * cos(a),
        31 + H * 0.5,
        55,
        1.92,
        11.2 - H,
        8,
      );
    }
  }
}
export function castle() {
  wing(-104, -6, 19, 74, 27);
  wing(-43, -44, 23, 108, 32, PI / 2);
  wing(-15, -4, 19, 50, 25);
  library();
  wing(-82, -12, 12, 36, 19);
  // Tower windows previously consumed 568 draws. Isolate their new layout
  // so changes here cannot reroll the candles, vegetation or villages.
  seeded(7936, castleTowers);
  for (let i = 0; i < 568; i++) rand();
  hall();
  viaduct();
  for (let i = 0; i < 10; i++) {
    const x = -119 + i * 11;
    if (x > -68 && x < -50) continue;
    lamp(x, 38, 51, 0.98);
  }
  for (let x of [-80, -39]) {
    for (let z of [36, 49, 56]) {
      box(brick, 0xb8b2a6, x, 38.38, z, 7, 0.82, 3);
      for (let j = -2; j <= 2; j++)
        ball(plain, 0x424c23, x + j * 1.23, 39.1, z, 1.9, 1.64, 2);
    }
  }
  for (let x = -128; x < 5; x += 14) {
    let z = 64;
    if (x > -75 && x < -44) continue;
    box(brick, 0xafa592, x, 26, z, 14, 29, 2.5);
    block(x, z, 14, 2.5, 11, 30);
    for (let j = 0; j < 5; j++)
      box(stone, 0xc7bca5, x + j * 2.8 - 6, 41, z, 1.46, 1.65, 2.1);
    if ((x + 128) % 28 === 0) tower(x - 6, z, 3.9, 7, 0);
  }
  flush();
}
