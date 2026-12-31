// Windows, gables and lamps for the small buildings round the lake and the glen, and the
// lamps of the castle court. The castle itself is in src/castle.
import * as T from "three";
import { rand, PI, tau, sin, cos, hypot } from "./land";
import { add, both, box, plane, cyl, rod, ball, slate, plain, lit, flame, glow, paint, flush } from "./kit";
import { lampposts } from "./lumen";
const trim = 0x8d806b, dark = 0x393236, roof = 0x434b58, brass = 0xb28b47;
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
triangle.setAttribute("position", new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
triangle.computeVertexNormals();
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
  cyl(flame, 0xffda84, x, y + 2.58 * s, z, 0.225 * s, 0.52 * s, 1.21, 6);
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
  lampposts.push(glow(x + 0.18 * s, y + 2.58 * s, z + 0.28 * s, 3.26 * s));
}
// Lamps along the paths of the court.
export function castle() {
  for (const x of [-119, -108, -97, -86, -75, -43, -32, -21, -10]) lamp(x, 38, 51.5, 0.98);
  for (const s of [-1, 1]) lamp(-59 + s * 8.4, 38, 39.6);
  flush();
}
