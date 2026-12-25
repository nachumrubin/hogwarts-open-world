import * as T from "three";
import {
  scene,
  plain,
  cobbles,
  lit,
  stone,
  box,
  block,
  glow,
  paint,
  plane,
  ball,
  cyl,
} from "./kit";
import { pick, range, PI, hypot, ground } from "./land";
import { windowAt, lamp } from "./castle";
// Two enchanted mirrors connect the restricted stacks to Cooper’s Yard in the village.
const portals = [
  [-256, -158, 75],
  [-888, -101.6, ground(-888, -100)],
];
export function mirror(p) {
  for (let i = 0; i < 2; i++) {
    const [x, z, y] = portals[i];
    if (hypot(p.x - x, p.z - z) < 1.85 && Math.abs(p.y - y - 1.8) < 1.6) {
      const [X, Z, Y] = portals[1 - i];
      Object.assign(p, {
        x: X,
        y: Y + 1.72,
        z: Z + 3.1,
        yaw: PI,
        pitch: 0,
        fly: false,
      });
      return true;
    }
  }
  return false;
}
export function library() {
  block(-15, 21, 16, 1, 38, 10);
  const wood = 0x533528;
  box(cobbles, 0xdcccaf, -15, 38, 31, 15, 0.34, 15);
  for (let [x, z, w, d] of [
    [-15, 21, 16, 1],
    [-22.5, 30, 0.8, 18],
    [-7.5, 30, 0.8, 18],
    [-20, 39, 6, 0.8],
    [-10, 39, 6, 0.8],
  ]) {
    box(stone, 0xdcccae, x, 42, z, w, 9, d);
    block(x, z, w, d, 38, 9);
  }
  box(plain, wood, -15, 46.2, 30, 16, 0.44, 19);
  block(-15, 30, 16, 19, 46, 20);
  for (let s of [-1, 1]) {
    let x = -15 + s * 6.41;
    box(plain, wood, x, 41.36, 30, 1.2, 6.4, 15);
    block(x, 30, 1.15, 15, 38, 6.7);
    for (let j = 0; j < 5; j++) {
      const z = 24 + j * 3;
      for (let k = 0; k < 10; k++) {
        const y = 38.38 + k * 0.592;
        box(plain, wood, x - s * 0.6, y, z, 0.58, 0.083, 3);
        for (let l = 0; l < 13; l++) {
          const h = range(0.31, 0.51),
            c = pick([
              0x752921, 0x855432, 0x4c5e4c, 0x6d3232, 0xa67d43, 0x2e3b44,
            ]);
          box(
            plain,
            c,
            x - s * 0.73,
            y + 0.036 + h * 0.5,
            z + l * 0.21 - 1.29,
            0.35,
            h,
            range(0.13, 0.2),
          );
        }
      }
      box(plain, wood, x - s * 0.73, 41.28, z + 1.49, 0.52, 6.45, 0.17);
    }
    windowAt(-15 + s * 4.35, 42, 21.54, 2.7, 5.8, 0, true);
    for (let j = 0; j < 3; j++) {
      let X = -15 + s * 3.33,
        Z = 26 + j * 4.5;
      box(plain, wood, X, 39, Z, 2.67, 0.19, 1.35);
      block(X, Z, 2.67, 1.35, 38, 1.1);
      for (let dx of [-1, 1])
        box(plain, wood, X + dx, 38.59, Z, 0.22, 0.92, 1.13);
      for (let a of [-1, 1])
        box(
          plain,
          0xeee0c6,
          X + a * 0.21,
          39.15,
          Z,
          0.4,
          0.086,
          0.52,
          0,
          0,
          a * 0.12,
        );
      cyl(plain, 0xffdd9b, X + 0.84, 39.37, Z, 0.07, 0.52);
      ball(lit, 0xffc549, X + 0.84, 39.7, Z, 0.1, 0.2, 0.1);
      glow(X + 0.84, 39.7, Z, 1.65);
    }
    lamp(-15 + s * 3, 38, 40.1);
  }
  const canvas = paint(128, 256, (g, w, h) => {
    let grad = g.createRadialGradient(64, 127, 1, 64, 129, 147);
    grad.addColorStop(0, "#101c2d");
    grad.addColorStop(0.5, "#104152");
    grad.addColorStop(1, "#38acad");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#dceffe";
    for (let i = 0; i < 190; i++)
      g.fillRect(range(1, 127), range(0, 255), 1.2, 1.2);
  });
  const glass = new T.MeshBasicMaterial({ map: canvas });
  for (let [x, z, y] of portals) { x+=241;z+=180;y-=37;
    box(plain, 0x92723c, x, y + 1.83, z, 2.4, 3.66, 0.23);
    plane(glass, 0xffffff, x, y + 1.83, z + 0.14, 2.11, 3.44);
    for (let s of [-1, 1])
      cyl(plain, 0xb9914e, x + s * 1.15, y + 2, z, 0.135, 4);
    ball(lit, 0xa9fcff, x, y + 3.82, z, 0.38);
  }
}
