import { finely } from "./light";
import * as T from "three";
import {
  add,
  ball,
  box,
  cyl,
  flush,
  glow,
  lit,
  paint,
  plane,
  plain,
  rod,
} from "./kit";
import { cos, sin, PI, tau, noise } from "./land";

// All dimensions are relative to the top of the rails, with the nose along +Z.
export const stack = { z: 4.56, height: 5.36 };
const iron = 0x25252b,
  soot = 0x15161a,
  steel = 0xa69e90,
  gold = 0xe6af55;
const scarlet = 0xb71d21,
  claret = 0x69171c;
// Fine soot streaks and worn patches in the paint, fixed to the moving body.
const patina = paint(512, 512, (g, w, h) => {
  const pixels = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (x + y * w) * 4;
      const v =
        240 +
        noise(x / 66, y / 98) * 14 +
        noise(x / 3, y / 36) * 11 +
        noise(x, y) * 12;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
      pixels.data[i + 3] = 255;
    }
  g.putImageData(pixels, 0, 0);
});
const enamel = new T.MeshPhongMaterial({
  map: patina,
  specular: 0x664e43,
  shininess: 36,
});
const metal = new T.MeshPhongMaterial({ specular: 0xb6a593, shininess: 58 });
const ring = new T.TorusGeometry(1, 0.041, 8, 48);
const dome = new T.SphereGeometry(0.5, 32, 18);
const splasher = new T.TorusGeometry(1.111, 0.061, 8, 32, PI);
const drivers = [-2.55, -0.34, 1.87];
const radius = 1.03;

function plate(label, background) {
  const map = paint(512, 144, (g) => {
    g.fillStyle = background;
    g.fillRect(0, 0, 512, 144);
    g.strokeStyle = g.fillStyle = "#ffd981";
    g.lineWidth = 6;
    g.strokeRect(5, 5, 502, 134);
    g.lineWidth = 2;
    g.strokeRect(14, 14, 484, 116);
    g.textAlign = "center";
    g.font = "bold 108px Georgia, serif";
    g.fillText(label, 256, 109, 440);
    for (const x of [26, 486]) {
      g.beginPath();
      g.arc(x, 72, 6, 0, tau);
      g.fill();
    }
  });
  return new T.MeshLambertMaterial({ map });
}

// A shallow barrel vault with an overhanging lip on either side.
function roof(x, y, z, width, length, rise) {
  const profile = new T.Shape();
  profile.moveTo(-width / 2, 0);
  profile.quadraticCurveTo(0, 2 * rise, width / 2, 0);
  profile.lineTo(width / 2, -0.095);
  profile.lineTo(-width / 2, -0.095);
  profile.closePath();
  const skin = new T.ExtrudeGeometry(profile, {
    depth: length,
    bevelEnabled: false,
  });
  add(skin, enamel, iron, x, y, z - length / 2);
  for (const s of [-1, 1])
    box(
      metal,
      0x635448,
      x + (s * width) / 2,
      y - 0.055,
      z,
      0.055,
      0.071,
      length,
    );
}

export function coachTrim() {
  const sign = plate("HIGHLAND RAILWAY", "#411622");
  return (z) => {
    roof(435, 27.24, z, 3.68, 13.77, 0.38);
    for (let j = -5; j <= 5; j += 2) {
      cyl(plain, iron, 435, 27.68, z + j, 0.112, 0.17);
      cyl(metal, 0x544e48, 435, 27.78, z + j, 0.185, 0.06, 0.72);
    }
    for (const s of [-1, 1]) {
      const x = 435 + 1.8 * s;
      plane(sign, 0xffffff, x + s * 0.024, 25.02, z, 1.51, 0.41, (s * PI) / 2);
      for (let j = -6; j <= 6; j += 2) {
        box(enamel, claret, x, 25.02, z + j, 0.052, 0.85, 0.076);
        box(metal, gold, x + s * 0.031, 25.02, z + j, 0.018, 0.81, 0.014);
      }
      for (const y of [24.63, 25.39, 27.06])
        box(metal, gold, x, y, z, 0.046, 0.024, 13.43);
      for (const end of [-1, 1]) {
        const Z = z + end * 6.34;
        box(enamel, claret, x, 25.8, Z, 0.068, 2.52, 0.62);
        box(metal, gold, x + s * 0.05, 25.81, Z, 0.048, 1.01, 0.048);
        for (let step = 0; step < 2; step++)
          box(
            metal,
            iron,
            x + s * (0.1 + 0.1 * step),
            24.27 - 0.31 * step,
            Z,
            0.31,
            0.073,
            0.79,
          );
      }
      for (const j of [-4, 4]) {
        box(plain, soot, 435 + s * 1.22, 24.12, z + j, 0.56, 0.48, 3.29);
        for (const k of [-1, 1]) {
          const Z = z + j + k;
          rod(
            metal,
            iron,
            435 + s * 1.32,
            24.12,
            Z,
            435 + s * 1.56,
            24.12,
            Z,
            0.25,
            1,
            16,
          );
          rod(
            metal,
            steel,
            435 + s * 1.56,
            24.12,
            Z,
            435 + s * 1.59,
            24.12,
            Z,
            0.108,
          );
        }
      }
    }
    box(plain, soot, 435, 25.84, z + 6.82, 1.44, 2.8, 0.38);
  };
}

function boiler(body) {
  // A tapered jacket and a separate, blackened smokebox.
  const drum = (color, z, length, r, ratio = 1, m = enamel) =>
    rod(m, color, 0, 2.69, z, 0, 2.69, z + length, r, ratio, 56);
  drum(scarlet, -3.91, 7.19, 1.24, 1.09 / 1.24);
  drum(soot, 3.27, 2.6, 1.105);
  for (const z of [-3.74, -2.29, -0.49, 1.19, 3.18]) {
    const r = 1.24 - ((z + 3.91) * 0.15) / 7.19;
    drum(claret, z - 0.04, 0.125, r + 0.025);
    drum(gold, z, 0.036, r + 0.034, 1, metal);
  }
  for (const z of [3.41, 5.69]) {
    drum(iron, z, 0.08, 1.135);
    for (let i = 0; i < 34; i++) {
      const a = (tau * i) / 34;
      ball(
        metal,
        0x625950,
        1.137 * cos(a),
        2.69 + 1.137 * sin(a),
        z + 0.04,
        0.055,
      );
    }
  }
  drum(iron, 5.86, 0.15, 1.16, 0.94);
  drum(0x100f11, 6, 0.055, 0.984);
  add(dome, enamel, iron, 0, 2.69, 6.04, 1.83, 1.83, 0.36);
  add(ring, metal, 0x8c8070, 0, 2.69, 6.06, 0.938, 0.938, 0.938);
  for (let j = 0; j < 16; j++) {
    const a = (tau * j) / 16;
    const x = 1.024 * cos(a),
      y = 2.69 + 1.024 * sin(a);
    rod(metal, steel, x, y, 6.01, x, y, 6.1, 0.048, 1, 6);
  }
  for (const h of [2.39, 2.99]) {
    box(metal, soot, 0.607, h, 6.198, 0.658, 0.086, 0.085);
    cyl(metal, 0x766758, 0.925, h, 6.155, 0.068, 0.21);
  }
  drum(gold, 6.18, 0.153, 0.119, 1, metal);
  for (const a of [0.45, 2.12])
    rod(
      metal,
      steel,
      0,
      2.69,
      6.31,
      0.38 * cos(a),
      2.69 + 0.38 * sin(a),
      6.31,
      0.034,
    );
  const number = plate("1867", "#171619");
  plane(number, 0xffffff, 0, 3.25, 6.24, 0.73, 0.204);

  // Flared cast chimney with a hollow copper lip.
  const lip = stack.height;
  const profile = [
    [0.61, 3.59],
    [0.6, 3.82],
    [0.49, 3.88],
    [0.365, 4.03],
    [0.445, lip - 0.28],
    [0.53, lip - 0.23],
    [0.54, lip - 0.07],
    [0.59, lip - 0.06],
    [0.59, lip],
    [0.412, lip],
    [0.364, lip - 0.42],
  ];
  add(
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      40,
    ),
    enamel,
    iron,
    0,
    0,
    stack.z,
  );
  cyl(metal, 0xd78e4a, 0, lip - 0.15, stack.z, 0.55, 0.142, 1, 40);
  cyl(plain, 0x090707, 0, lip - 0.36, stack.z, 0.38, 0.034, 1, 36);
  for (const [z, r, color] of [
    [0.42, 0.49, scarlet],
    [-1.51, 0.405, gold],
  ]) {
    cyl(metal, claret, 0, 3.89, z, r * 1.2, 0.19, 0.84, 32);
    cyl(enamel, color, 0, 4.065, z, r, 0.39, 0.96, 32);
    add(dome, metal, color, 0, 4.24, z, 1.92 * r, 0.59, 1.92 * r);
    cyl(metal, gold, 0, 3.99, z, r + 0.02, 0.048, 1, 32);
  }
  for (const s of [-1, 1]) {
    const X = s * 1.345;
    for (const h of [2.25, 3.05]) {
      const tint = h > 3 ? gold : 0x93502c;
      rod(metal, tint, X, h, -3.91, X, h, 5.48, 0.037);
      for (let j = -3; j < 6; j += 1.42) {
        rod(metal, iron, s * 0.92, h, j, X, h, j, 0.034);
        ball(metal, gold, X, h, j, 0.103);
      }
    }
    rod(metal, 0xa16336, X, 2.25, 5.48, X, 1.49, 5.48, 0.05);
    for (const z of [-3.39, -3.12]) {
      cyl(metal, gold, s * 0.37, 4.09, z, 0.073, 0.54);
      cyl(metal, gold, s * 0.37, 4.39, z, 0.108, 0.11);
    }
  }
  // Headlamp, twin buffers and draw hook.
  box(enamel, scarlet, 0, 1.235, 6.22, 3.54, 0.56, 0.29);
  box(metal, iron, 0, 1.526, 6.19, 3.62, 0.069, 0.42);
  box(plain, soot, 0, 1.67, 6.25, 0.49, 0.2, 0.44);
  rod(metal, iron, 0, 1.965, 6, 0, 1.965, 6.51, 0.312, 1, 32);
  rod(metal, gold, 0, 1.965, 6.51, 0, 1.965, 6.58, 0.307, 1, 32);
  add(dome, lit, 0xffebac, 0, 1.965, 6.58, 0.48, 0.48, 0.13);
  body.add(glow(0, 1.965, 6.69, 2.7));
  for (const s of [-1, 1]) {
    const x = s * 1.08;
    box(metal, iron, x, 1.245, 6.38, 0.466, 0.46, 0.083);
    for (const dx of [-0.183, 0.183])
      for (const dy of [-0.18, 0.18])
        rod(
          metal,
          steel,
          x + dx,
          1.245 + dy,
          6.398,
          x + dx,
          1.245 + dy,
          6.449,
          0.028,
          1,
          6,
        );
    rod(metal, iron, x, 1.245, 6.32, x, 1.245, 6.88, 0.173);
    rod(metal, 0x46454a, x, 1.245, 6.85, x, 1.245, 6.975, 0.324, 1, 28);
    add(dome, metal, 0x4b4944, x, 1.245, 6.956, 0.625, 0.625, 0.078);
    for (let i = 1; i <= 6; i++)
      ball(metal, steel, s * i * 0.264, 1.42, 6.374, 0.046);
    rod(metal, iron, s * 0.83, 0.57, 5.94, s * 1.55, 0.57, 5.94, 0.07);
    box(plain, soot, s * 1.31, 0.84, 5.94, 0.135, 0.63, 0.19);
  }
  box(metal, iron, 0, 1.21, 6.56, 0.25, 0.21, 0.54);
  add(ring, metal, steel, 0, 1.04, 6.8, 0.15, 0.22, 0.35);
}

function cab() {
  box(enamel, scarlet, 0, 2.24, -5.18, 3.28, 1.47, 3.28);
  box(plain, 0x332017, 0, 3.45, -5.18, 3.12, 1.47, 3.15);
  const number = plate("1867", "#311717");
  roof(0, 4.22, -5.16, 3.66, 3.66, 0.38);
  for (const s of [-1, 1]) {
    const x = s * 1.644;
    for (const z of [-5.75, -4.38]) {
      box(metal, gold, x, 3.49, z, 0.093, 1.19, 1.34);
      box(enamel, soot, x, 3.49, z, 0.12, 1.094, 1.245);
      box(enamel, 0x364048, x, 3.49, z, 0.135, 1.012, 1.15);
      box(lit, 0xfeb863, x, 3.1, z, 0.139, 0.19, 1.15);
      box(enamel, scarlet, x, 3.49, z - 0.7, 0.135, 1.42, 0.153);
      box(metal, iron, x + s * 0.08, 3.49, z, 0.05, 1.03, 0.049);
    }
    for (const y of [1.75, 2.79, 4.13])
      box(metal, gold, x, y, -5.18, 0.08, 0.035, 3.22);
    for (const z of [-6.68, -3.68])
      box(metal, gold, x, 2.27, z, 0.08, 1.04, 0.032);
    plane(
      number,
      0xffffff,
      x + s * 0.024,
      2.29,
      -5.16,
      1.34,
      0.382,
      (s * PI) / 2,
    );
    for (let j = 0; j < 15; j++)
      ball(metal, claret, x, 1.638, -6.71 + 0.214 * j, 0.052);
    box(enamel, scarlet, s * 1.31, 3.46, -3.57, 0.65, 1.38, 0.117);
    rod(
      metal,
      gold,
      s * 1.29,
      3.65,
      -3.54,
      s * 1.29,
      3.65,
      -3.47,
      0.286,
      1,
      30,
    );
    rod(
      enamel,
      0x27333c,
      s * 1.29,
      3.65,
      -3.47,
      s * 1.29,
      3.65,
      -3.45,
      0.237,
      1,
      30,
    );
    for (let j = 0; j < 3; j++)
      box(
        metal,
        iron,
        x + s * 0.084,
        0.42 + 0.34 * j,
        -6.125,
        0.37,
        0.077,
        0.93,
      );
    for (const z of [-6.54, -5.71]) {
      cyl(metal, iron, x, 0.936, z, 0.044, 1.129);
      cyl(metal, gold, x + s * 0.14, 2.348, z, 0.029, 1.47);
    }
    for (const z of drivers) {
      add(splasher, enamel, scarlet, s * 1.296, radius, z, 1, 1, 1, PI / 2);
    }
  }
}

function underframe() {
  box(plain, soot, 0, 1.19, -0.28, 1.86, 0.925, 12.74);
  box(enamel, iron, 0, 1.51, -0.27, 3.41, 0.182, 13.08);
  for (const s of [-1, 1]) {
    box(enamel, scarlet, s * 1.684, 1.505, -0.27, 0.09, 0.121, 13.08);
    for (let z = -6.64; z < 6.19; z += 0.31)
      ball(metal, 0x806353, s * 1.734, 1.51, z, 0.041);
    const x = s * 1.569;
    rod(enamel, iron, x, radius, 3.96, x, radius, 5.27, 0.414, 1, 28);
    for (const z of [3.95, 4.16, 5.14, 5.29])
      rod(metal, steel, x, radius, z, x, radius, z + 0.065, 0.429, 1, 28);
    rod(metal, iron, x, radius, 5.35, x, radius, 5.398, 0.336, 1, 28);
    rod(metal, steel, x, radius, 5.398, x, radius, 5.425, 0.118, 1, 16);
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10;
      ball(
        metal,
        steel,
        x + 0.298 * cos(a),
        radius + 0.298 * sin(a),
        5.4,
        0.044,
      );
    }
    rod(metal, gold, x, 1.412, 4.7, x, 2.212, 4.7, 0.083);
    for (const z of [-5.02, 3.54, 5.48]) {
      const x = s * 0.994;
      rod(
        plain,
        soot,
        x - s * 0.125,
        0.684,
        z,
        x + s * 0.125,
        0.684,
        z,
        0.684,
        1,
        28,
      );
      rod(enamel, claret, x, 0.684, z, x + s * 0.151, 0.684, z, 0.56, 1, 28);
      rod(metal, iron, x, 0.684, z, x + s * 0.21, 0.684, z, 0.262, 1, 22);
      rod(metal, steel, x, 0.684, z, x + s * 0.232, 0.684, z, 0.117);
    }
  }
}

function runningGear(body) {
  // One shared wheel design. Opposite cranks are quartered on each axle.
  const wheel = new T.Group();
  const tyre = new T.TorusGeometry(0.953, 0.077, 10, 48);
  add(tyre, metal, steel, 0, 0, 0, 1, 1, 1, PI / 2);
  add(tyre, enamel, claret, 0, 0, 0, 0.901, 0.901, 0.901, PI / 2);
  for (let i = 0; i < 10; i++)
    box(enamel, scarlet, 0, 0, 0, 0.119, 0.082, 1.79, 0, (i * PI) / 10);
  rod(enamel, claret, -0.1, 0, 0, 0.1, 0, 0, 0.29, 1, 32);
  rod(metal, steel, -0.148, 0, 0, 0.148, 0, 0, 0.127, 1, 24);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.21;
    box(
      enamel,
      iron,
      0,
      -0.76 * cos(a),
      -0.76 * sin(a),
      0.142,
      0.316,
      0.175,
      0,
      a,
    );
  }
  box(enamel, scarlet, 0, 0.292, 0, 0.228, 0.553, 0.216);
  flush(true, wheel);
  const sides = [-1, 1].map((s) => {
    const wheels = drivers.map((z) => {
      const w = wheel.clone();
      w.position.set(s * 1.01, radius, z);
      body.add(w);
      return w;
    });
    const links = new T.Group(),
      main = new T.Group(),
      piston = new T.Group();
    body.add(links, main, piston);
    const x = s * 1.386;
    box(metal, steel, x, 0, drivers[1], 0.103, 0.135, 4.42);
    box(plain, iron, x + s * 0.053, 0, drivers[1], 0.012, 0.04, 4.25);
    for (const z of drivers) {
      rod(metal, steel, s * 1.093, 0, z, s * 1.485, 0, z, 0.177, 1, 18);
      rod(metal, iron, s * 1.485, 0, z, s * 1.553, 0, z, 0.099, 1, 6);
    }
    flush(true, links);
    const length = 3.61;
    box(metal, steel, s * 1.564, 0, length / 2, 0.111, 0.174, length);
    for (const z of [0, length]) {
      rod(metal, 0xb7aa94, s * 1.49, 0, z, s * 1.653, 0, z, 0.196, 1, 18);
      rod(metal, iron, s * 1.653, 0, z, s * 1.675, 0, z, 0.092, 1, 6);
    }
    flush(true, main);
    rod(metal, steel, s * 1.564, 0, 0, s * 1.564, 0, 1.32, 0.068, 1, 12);
    flush(true, piston);
    return (d) => {
      const angle = d / radius + (s === 1 ? PI / 2 : 0);
      for (const w of wheels) w.rotation.x = angle;
      const dy = 0.43 * cos(angle),
        dz = 0.43 * sin(angle);
      links.position.set(0, radius + dy, dz);
      main.position.set(0, radius + dy, drivers[1] + dz);
      main.rotation.x = Math.asin(dy / length);
      piston.position.set(
        0,
        radius,
        main.position.z + Math.sqrt(length ** 2 - dy ** 2),
      );
    };
  });
  return (d) => {
    for (const update of sides) update(d);
  };
}

export function locomotive(train) {
  const body = new T.Group();
  body.name = "Highland Railway No. 1867";
  body.position.set(435, 23.375, -73);
  train.add(body);
  boiler(body);
  cab();
  underframe();
  flush(true, body);
  const turn = runningGear(body);
  finely(body, 1.6, 120);
  return { body, turn };
}
