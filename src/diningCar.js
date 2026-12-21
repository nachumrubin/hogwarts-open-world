import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  add,
  ball,
  box,
  clock,
  cyl,
  flush,
  lit,
  paint,
  plane,
  plain,
  rod,
} from "./kit";
import { cos, sin, tau, seeded, range } from "./land";
import { loadSchool } from "./students";

const gold = 0xd89742,
  walnut = 0x461f19,
  wine = 0x9d1027,
  cream = 0xffefd1;
const metal = new T.MeshStandardMaterial({ metalness: 0.39, roughness: 0.31 });
const round = new RoundedBoxGeometry(1, 1, 1, 3, 0.12);
const hoop = new T.TorusGeometry(1, 0.035, 6, 32);
const porcelain = new T.MeshStandardMaterial({ roughness: 0.23 });

function textile(carpet) {
  const map = paint(512, 512, (g) => {
    g.fillStyle = carpet ? "#6c1323" : "#be1530";
    g.fillRect(0, 0, 512, 512);
    for (let j = -1; j < 10; j++) {
      for (let i = -1; i < 9; i++) {
        const x = i * 128 + (j % 2) * 64,
          y = j * 64;
        g.strokeStyle = carpet ? "#d79e53" : "#64091d";
        g.lineWidth = carpet ? 3 : 2;
        g.beginPath();
        g.moveTo(x - 64, y - 64);
        g.lineTo(x + 64, y + 64);
        g.stroke();
        g.beginPath();
        g.moveTo(x - 64, y + 64);
        g.lineTo(x + 64, y - 64);
        g.stroke();
        if (!carpet) {
          const shade = g.createRadialGradient(x, y, 0, x, y, 53);
          shade.addColorStop(0, "#260213");
          shade.addColorStop(1, "#46031500");
          g.fillStyle = shade;
          g.fillRect(x - 54, y - 54, 108, 108);
        }
        g.fillStyle = carpet ? "#eeaf5c" : "#6d0e21";
        g.beginPath();
        g.arc(x, y, carpet ? 10 : 6, 0, tau);
        g.fill();
      }
    }
    if (carpet) for (const x of [8, 28, 486, 504]) g.fillRect(x, 0, 3, 512);
    for (let i = 0; i < 32000; i++) {
      g.fillStyle = i % 2 ? "#ffffff15" : "#0000001f";
      g.fillRect(range(0, 512), range(0, 512), 1, 2);
    }
  });
  if (carpet) {
    map.wrapT = T.RepeatWrapping;
    map.repeat.y = 12;
  }
  return new T.MeshLambertMaterial({ map });
}

// Soft contact shadows on the linen under the china and lamp.
const shade = new T.MeshBasicMaterial({
  map: paint(128, 128, (g) => {
    const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#4b1807a6");
    gradient.addColorStop(0.68, "#4b180757");
    gradient.addColorStop(1, "#4b180700");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
  }),
  transparent: true,
  depthWrite: false,
});
function shadow(x, z, size) {
  plane(
    shade,
    0xffffff,
    x - 0.015,
    0.818,
    z + 0.009,
    size,
    size,
    0,
    -Math.PI / 2,
  );
}
const menu = new T.MeshLambertMaterial({
  map: paint(256, 320, (g) => {
    g.fillStyle = "#fff1ce";
    g.fillRect(0, 0, 256, 320);
    g.strokeStyle = "#af772d";
    g.lineWidth = 4;
    g.strokeRect(10, 10, 236, 300);
    g.strokeRect(17, 17, 222, 286);
    g.fillStyle = "#622030";
    g.textAlign = "center";
    g.font = "36px Georgia";
    g.fillText("✦", 128, 73);
    g.fillText("Tea Service", 128, 122, 190);
    g.font = "italic 24px Georgia";
    for (const [i, line] of [
      "Pumpkin pasties",
      "Chocolate frogs",
      "Spiced tea",
    ].entries())
      g.fillText(line, 128, 172 + i * 38);
  }),
});
function table(x, z, side) {
  cyl(metal, gold, x, 0.39, z, 0.055, 0.78);
  cyl(metal, gold, x, 0.04, z, 0.24, 0.06, 0.6);
  add(round, plain, walnut, x, 0.76, z, 1.05, 0.07, 1.23);
  add(round, plain, cream, x, 0.8, z, 1.065, 0.033, 1.25);
  for (const end of [-1, 1]) {
    const Z = z + end * 0.373,
      X = x - 0.1 * side;
    shadow(X, Z, 0.473);
    cyl(porcelain, cream, X, 0.831, Z, 0.18, 0.028, 1.13, 36);
    add(hoop, metal, gold, X, 0.846, Z, 0.182, 0.182, 0.182, 0, Math.PI / 2);
    for (const dx of [-0.24, 0.24]) {
      const fork = X + dx;
      box(metal, 0xcdc3aa, fork, 0.829, Z, 0.012, 0.012, 0.195);
      if (dx < 0)
        for (let i = -1; i <= 1; i++)
          box(
            metal,
            0xddd8c9,
            fork + i * 0.008,
            0.831,
            Z - 0.12 * end,
            0.004,
            0.006,
            0.07,
          );
      else
        box(metal, 0xddd8c9, fork, 0.832, Z - 0.1 * end, 0.026, 0.008, 0.095);
    }
    const cup = x + side * 0.258;
    shadow(cup, Z, 0.304);
    cyl(porcelain, cream, cup, 0.827, Z, 0.114, 0.016, 1, 24);
    cyl(porcelain, cream, cup, 0.884, Z, 0.054, 0.104, 1.31, 24);
    cyl(plain, 0x51210c, cup, 0.937, Z, 0.061, 0.004, 1, 24);
    add(
      hoop,
      porcelain,
      cream,
      cup + side * 0.07,
      0.89,
      Z,
      0.035,
      0.035,
      0.035,
    );
    add(hoop, metal, gold, cup, 0.937, Z, 0.07, 0.07, 0.07, 0, Math.PI / 2);
  }
  const lamp = x + side * 0.322;
  shadow(lamp, z, 0.36);
  for (const end of [-1, 1])
    box(
      menu,
      0xffffff,
      x + side * 0.06,
      0.919,
      z + end * 0.036,
      0.178,
      0.22,
      0.005,
      0,
      -end * 0.34,
    );
  cyl(metal, gold, lamp, 0.845, z, 0.13, 0.056, 0.69, 24);
  cyl(metal, gold, lamp, 1.052, z, 0.021, 0.4);
  ball(metal, gold, lamp, 0.933, z, 0.115, 0.175, 0.115);
  cyl(lit, 0xffdb94, lamp, 1.285, z, 0.167, 0.22, 0.53, 32);
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32;
    rod(
      plain,
      0xebac51,
      lamp + 0.167 * sin(a),
      1.17,
      z + 0.167 * cos(a),
      lamp + 0.089 * sin(a),
      1.4,
      z + 0.089 * cos(a),
      0.003,
    );
  }
  ball(metal, gold, lamp, 1.42, z, 0.052);
}

function seat(x, z, dir, velvet) {
  const back = z - dir * 0.32;
  add(round, plain, walnut, x, 0.27, z - dir * 0.115, 1.02, 0.39, 0.5);
  add(round, plain, wine, x, 0.472, z, 0.98, 0.15, 0.77);
  add(round, plain, walnut, x, 0.898, back, 1.04, 1.03, 0.175);
  add(round, plain, gold, x, 0.934, back + dir * 0.04, 1.01, 0.975, 0.128);
  add(round, velvet, 0xffffff, x, 0.934, back + dir * 0.09, 0.98, 0.955, 0.158);
  add(round, plain, cream, x, 1.316, back + dir * 0.17, 0.48, 0.207, 0.021);
  add(hoop, plain, gold, x, 1.32, back + dir * 0.184, 0.064, 0.064, 0.064);
  for (let j = -1; j <= 1; j++)
    box(
      plain,
      gold,
      x,
      1.32,
      back + dir * 0.185,
      0.008,
      0.098,
      0.005,
      0,
      0,
      j * 0.9,
    );
  for (const s of [-1, 1]) {
    add(round, plain, walnut, x + s * 0.479, 0.524, z, 0.089, 0.465, 0.68);
    add(round, plain, wine, x + s * 0.479, 0.758, z, 0.106, 0.086, 0.71);
    ball(metal, gold, x + s * 0.479, 0.68, z + 0.349 * dir, 0.049);
  }
}

function carriage() {
  const velvet = textile(false),
    rug = textile(true);
  const arch = new T.CylinderGeometry(
    1,
    1,
    13.12,
    40,
    1,
    true,
    Math.PI * 0.5,
    Math.PI,
  ).rotateX(Math.PI * 0.5);
  const ceiling = new T.MeshLambertMaterial({ side: T.DoubleSide });
  add(arch, ceiling, 0xffe3b6, 0, 2.02, 0, 1.64, 0.55, 1);
  box(rug, 0xffffff, 0, 0.036, 0, 1.08, 0.012, 13.12);
  for (const end of [-1, 1]) {
    const z = end * 6.5;
    box(plain, walnut, 0, 1.27, z, 3.29, 2.58, 0.08);
    add(round, plain, 0x271517, 0, 1.06, z - end * 0.06, 0.89, 2.11, 0.068);
    add(round, metal, gold, 0, 1.45, z - end * 0.098, 0.62, 0.82, 0.03);
    add(round, plain, 0x354349, 0, 1.45, z - end * 0.12, 0.58, 0.78, 0.02);
    ball(metal, gold, 0.33, 0.96, z - end * 0.145, 0.08);
    rod(metal, gold, 0, 2.28, z, 0, 2.28, z - end * 0.14, 0.177, 1, 32);
    rod(
      lit,
      cream,
      0,
      2.28,
      z - end * 0.14,
      0,
      2.28,
      z - end * 0.146,
      0.148,
      1,
      32,
    );
    box(plain, walnut, 0, 2.32, z - end * 0.15, 0.009, 0.1, 0.005);
    box(plain, walnut, 0.035, 2.28, z - end * 0.15, 0.074, 0.01, 0.005);
  }
  for (let i = -6; i <= 6; i += 2) {
    for (let j = 0; j < 18; j++) {
      const a = (j * Math.PI) / 18,
        b = ((j + 1) * Math.PI) / 18;
      rod(
        plain,
        walnut,
        1.64 * cos(a),
        2.01 + 0.54 * sin(a),
        i,
        1.64 * cos(b),
        2.01 + 0.54 * sin(b),
        i,
        0.02,
      );
    }
    if (i % 4 === 0) {
      cyl(metal, gold, 0, 2.486, i, 0.2, 0.112, 1.28, 24);
      ball(lit, 0xffe5a9, 0, 2.4, i, 0.36, 0.2, 0.36);
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 1.02;
    for (const z of [-4, 0, 4]) {
      table(x, z, s);
      for (const dir of [-1, 1]) seat(x, z - dir * 1.03, dir, velvet);
    }
    for (let j = 0; j < 5; j++)
      rod(
        metal,
        gold,
        s * (1.22 + j * 0.08),
        2.048,
        -6.4,
        s * (1.22 + j * 0.08),
        2.048,
        6.4,
        0.014,
      );
    box(plain, walnut, s * 1.59, 1.99, 0, 0.18, 0.29, 13);
    box(plain, walnut, s * 1.52, 0.954, 0, 0.23, 0.086, 13);
    box(metal, gold, s * 1.465, 0.992, 0, 0.049, 0.027, 13);
    for (let z = -6; z <= 6; z += 2) {
      box(plain, walnut, s * 1.51, 1.438, z, 0.184, 1.1, 0.164);
      rod(metal, gold, s * 1.56, 1.817, z, s * 1.22, 2.048, z, 0.018);
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 7; j++) {
          const u = j / 6;
          const X = s * (1.407 + 0.022 * cos(j * Math.PI)),
            Z = z + sign * (0.026 + u * 0.087);
          rod(
            plain,
            j % 2 ? 0xec9f35 : 0xb05a18,
            X,
            1.27,
            Z,
            X,
            1.91,
            z + sign * (0.047 + u * 0.23),
            0.024,
            1.53,
          );
          rod(
            plain,
            j % 2 ? 0xec9f35 : 0xb05a18,
            X,
            1.27,
            Z,
            X,
            0.986,
            z + sign * (0.032 + u * 0.18),
            0.024,
            1.26,
          );
        }
        box(metal, gold, s * 1.4, 1.275, z + sign * 0.066, 0.106, 0.044, 0.142);
      }
      if (z === 6) continue;
      box(plain, walnut, s * 1.56, 1.722, z + 1, 0.066, 0.043, 1.93);
      for (let j = 0; j < 3; j++) {
        const Z = z + ((j + 0.5) * 2) / 3;
        ball(plain, gold, s * 1.445, 1.93, Z, 0.14, 0.292, 0.86);
        ball(plain, wine, s * 1.43, 1.95, Z, 0.165, 0.295, 0.866);
      }
    }
  }
}

function chocolateFrog(x, y, z) {
  const cocoa = 0x62270f;
  ball(porcelain, cocoa, x, y, z, 0.088, 0.056, 0.105);
  ball(porcelain, cocoa, x, y + 0.019, z + 0.037, 0.096, 0.044, 0.062);
  for (const s of [-1, 1]) {
    ball(porcelain, cocoa, x + s * 0.029, y + 0.04, z + 0.045, 0.029);
    ball(lit, 0xffc153, x + s * 0.03, y + 0.044, z + 0.057, 0.01);
    ball(
      porcelain,
      cocoa,
      x + s * 0.047,
      y - 0.003,
      z - 0.022,
      0.041,
      0.043,
      0.082,
      s * 0.5,
    );
    rod(
      porcelain,
      cocoa,
      x + s * 0.032,
      y + 0.015,
      z + 0.012,
      x + s * 0.055,
      y - 0.021,
      z + 0.052,
      0.009,
    );
    ball(
      porcelain,
      cocoa,
      x + s * 0.055,
      y - 0.022,
      z + 0.054,
      0.029,
      0.013,
      0.026,
    );
  }
}

function sweetsTrolley() {
  const jar = new T.MeshStandardMaterial({
    transparent: true,
    opacity: 0.22,
    roughness: 0.13,
    depthWrite: false,
  });
  const z = 2.48;
  for (const x of [-0.26, 0.26])
    for (const end of [-0.34, 0.34]) {
      const Z = z + end;
      rod(
        plain,
        0x22191b,
        x - 0.03,
        0.135,
        Z,
        x + 0.03,
        0.135,
        Z,
        0.096,
        1,
        18,
      );
      rod(metal, gold, x - 0.034, 0.135, Z, x + 0.034, 0.135, Z, 0.049);
      cyl(metal, gold, x, 0.632, Z, 0.018, 0.992);
      ball(metal, gold, x, 1.14, Z, 0.061);
    }
  rod(metal, gold, -0.26, 1.14, z - 0.34, 0.26, 1.14, z - 0.34, 0.021);
  for (const y of [0.266, 0.637, 0.995]) {
    add(round, plain, walnut, 0, y, z, 0.59, 0.055, 0.758);
    for (const s of [-1, 1]) {
      box(metal, gold, 0, y + 0.041, z + s * 0.365, 0.59, 0.028, 0.02);
      box(metal, gold, s * 0.285, y + 0.041, z, 0.019, 0.028, 0.73);
    }
    if (y > 0.95) continue;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++) {
        const x = (i - 1) * 0.164,
          Z = z + (j - 1.5) * 0.166;
        for (let k = 0; k < 2 + ((i + j) % 2); k++) {
          const h = y + 0.083 + k * 0.081;
          cyl(
            plain,
            [0x452883, 0x9b1423, 0x116065][(i + j) % 3],
            x,
            h,
            Z,
            0.088,
            0.082,
            1,
            5,
          );
          cyl(metal, gold, x, h + 0.031, Z, 0.09, 0.009, 1, 5);
          ball(metal, gold, x, h, Z + 0.069, 0.042, 0.042, 0.015);
        }
      }
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.164;
    cyl(plain, 0x352373, x, 1.055, z + 0.238, 0.092, 0.061, 1, 5);
    cyl(metal, gold, x, 1.089, z + 0.238, 0.093, 0.009, 1, 5);
    chocolateFrog(x, 1.122, z + 0.238);
    for (let j = 0; j < 2; j++) {
      const Z = z - 0.224 + j * 0.225;

      cyl(jar, 0xaeeeff, x, 1.157, Z, 0.078, 0.249, 1, 18);
      cyl(metal, gold, x, 1.3, Z, 0.08, 0.031, 0.83, 18);
      ball(metal, gold, x, 1.33, Z, 0.037);
      for (let n = 0; n < 32; n++) {
        const a = n * 2.4,
          r = range(0.016, 0.053);
        ball(
          plain,
          [0xed455b, 0x31b9af, 0xf5bc36, 0xf27c1e, 0x9562dc][n % 5],
          x + r * sin(a),
          1.051 + n * 0.006,
          Z + r * cos(a),
          0.043,
          0.029,
          0.032,
          a,
        );
      }
    }
  }
}

function passengers(car, create) {
  return [
    [-1, 4, 1, 3],
    [1, 4, 1, 5],
    [1, 0, 1, 7],
    [-1, 0, 1, 12],
    [1, -4, 1, 8],
    [-1, -4, 1, 17],
  ].map(([s, z, dir, id]) => {
    const { actor, pose } = create(id, { height: 1.58 + 0.035 * (id % 4) });
    const pelvis = actor.getObjectByName("Pelvis");
    actor.position.set(
      s * 1.02,
      0.61 - pelvis.position.y * actor.scale.y,
      z - dir * 1.03,
    );
    actor.rotation.y = dir === 1 ? 0 : Math.PI;
    car.add(actor);
    const legs = ["L", "R"].map((side) => ({
      thigh: actor.getObjectByName("Thigh" + side),
      knee: actor.getObjectByName("Knee" + side),
      drape: actor.getObjectByName("Drape" + side),
      elbow: actor.getObjectByName("Elbow" + side),
    }));
    return (dt) => {
      pose(dt, false, false, clock.value, 1, "Idle");
      for (const { thigh, knee, drape, elbow } of legs) {
        thigh.rotation.x = -1.48;
        knee.rotation.x = 1.55;
        if (drape) drape.rotation.x = -1.35;
        elbow.rotation.set(-1.04, -Math.sign(elbow.position.x) * 0.41, 0);
      }
    };
  });
}

export function diningCar(train) {
  const car = new T.Group();
  car.name = "Express dining saloon";
  car.position.set(435, 24.515, -87);
  train.add(car);
  seeded(4814, () => {
    carriage();
    sweetsTrolley();
    flush(false, car);
  });
  for (const z of [-3, 3]) {
    const light = new T.PointLight(0xffdba5, 5.2, 6);
    light.position.set(0, 2.12, z);
    car.add(light);
  }
  let updates,
    loading = false,
    retry = 0;
  return (dt, near) => {
    car.visible = near;
    if (!near) return;
    if (!updates && !loading && clock.value >= retry) {
      loading = true;
      loadSchool()
        .then((create) => {
          updates = passengers(car, create);
        })
        .catch((error) => {
          loading = false;
          retry = clock.value + 10;
          console.warn("Train passengers unavailable", error);
        });
    }
    updates?.forEach((update) => update(dt));
  };
}
