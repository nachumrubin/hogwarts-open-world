import { railwayBridge, stationPlatform } from "./world/layout";
import {approved} from "./world/approved";
import * as T from "three";
import {
  scene,
  clock,
  add,
  box,
  ball,
  rod,
  cyl,
  plane,
  plain,
  lit,
  cobbles,
  stone,
  slate,
  brick,
  rock,
  both,
  paint,
  glow,
  block,
  landmark,flush,
} from "./kit";
import {
  height,
  rand,
  range,
  pick,
  PI,
  tau,
  cos,
  sin,
  hypot,
  river,
} from "./land";
import { gable, lamp, windowAt } from "./castle";
import { boulder } from "./nature";
const oak = 0x412c25;
function placard(label, x, y, z, a) {
  const map = paint(512, 165, (g) => {
    g.fillStyle = "#17312d";
    g.fillRect(0, 0, 512, 165);
    g.strokeStyle = g.fillStyle = "#e2bc75";
    g.lineWidth = 5;
    g.strokeRect(9, 9, 494, 147);
    g.textAlign = "center";
    g.font = "bold 49px Georgia";
    g.fillText(label, 256, 97, 456);
  });
  plane(new T.MeshBasicMaterial({ map }), 0xffffff, x, y, z, 3.6, 1.16, a);
}
export function house(x, z, w, d, h, a, shop, material = plain, style = {}) {
  if(style.base===undefined && x!==-107 && x!==412){
    style=approved(x<0?"hut":shop?"shop":"cottage",x+z) || style;
    material=({Stone:stone,Brick:brick,Plaster:plain})[style.masonry] || material;
  }
  const oak = style.timber ?? 0x412c25;
  const y = style.base ?? (x>0?height(x-1200,z):x===-107?1:28);
  box(stone,0x8d8781,x,y-3.01,z,w,6,d,a);
  const point = (u, v) => [
    x + cos(a) * u + sin(a) * v,
    z - sin(a) * u + cos(a) * v,
  ];
  function wall(m, c, u, j, v, W, H, D) {
    const [X, Z] = point(u, v);
    box(m, c, X, y + j, Z, W, H, D, a);
  }
  const plaster = style.wall ?? (material === plain
      ? pick([0xbba78d, 0xb89e7c, 0x9e998c, 0x97877e])
      : 0xd2c6b7);
  block(x, z, a ? d : w, a ? w : d, y - 3, h + w * 0.51 + 3);
  wall(material, plaster, 0, h * 0.5 - 1, 0, w, h + 2, d);
  wall(brick, 0xb0afa2, 0, -0.42, 0, w + 0.4, 3.5, d + 0.4);
  gable(
    x,
    y + h,
    z,
    w,
    d,
    w * (style.pitch ?? 0.75),
    a,
    slate,
    style.roof ?? pick([0x383845, 0x4b4b53, 0x535b69]),
  );
  if (style.chimney !== false) {
  wall(brick, 0xb49f8c, w * 0.27, h + 2, -d * 0.23, 1.4, 6.2, 1.4);
  wall(plain, oak, w * 0.27, h + 5, -d * 0.23, 1.63, 0.36, 1.63);
  }
  wall(plain, oak, 0, h * 0.6, 0, w + 0.46, 0.27, d + 0.46);
  for (let s of [-1, 1]) {
    wall(plain, oak, s * w * 0.475, h * 0.5, 0, 0.24, h, d + 0.41);
    for (let i = -d * 0.36; i < d * 0.42; i += 2.8) {
      let [u, v] = point((w * 0.5 + 0.06) * s, i);
      windowAt(u, y + 2.45, v, 1.58, 2.55, a + (s * PI) / 2, true);
      if (h > 5.8) windowAt(u, y + h - 1.6, v, 1.45, 2.4, a + (s * PI) / 2);
    }
    let [u, v] = point(w * 0.305 * s, d * 0.5 + 0.07);
    windowAt(u, y + 2.31, v, w * 0.25, 2.8, a, true);
    if (h > 6) windowAt(u, y + h - 1.69, v, 1.56, 2.35, a);
    wall(plain, oak, w * 0.16 * s, h / 2, d / 2, 0.18, h, 0.3);
  }
  wall(plain, oak, 0, 1.47, d * 0.5 + 0.14, 1.9, 3.22, 0.28);
  for (let i = -3; i <= 3; i++)
    wall(plain, 0x674330, i * 0.246, 1.48, d * 0.5 + 0.31, 0.224, 2.92, 0.18);
  for (let j of [0.45, 2.5])
    wall(plain, oak, 0, j, d * 0.5 + 0.43, 1.96, 0.16, 0.11);
  let [u, v] = point(0, d * 0.5 + 0.5);
  if (shop) placard(shop, u, y + 3.94, v, a);
  windowAt(
    u - sin(a) * 0.42,
    y + h + 1.5,
    v - cos(a) * 0.42,
    1.32,
    2.2,
    a,
    true,
  );
}
function hamlet() {
  const shops = [
    "The Copper Kettle",
    "Star & Quill",
    "Honey Lane",
    "The Three Owls",
    "Briar Books",
    "Moonwort",
    "Hearth & Harp",
    "The Silk Cloak",
  ];
  for (let s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      let z = -18 - i * 16;
      if (i === 3 || i === 6) continue;
      let x = 351 - 8 * sin(z * 0.015) + s * 15;
      house(
        x,
        z,
        range(8, 12),
        range(8, 13),
        range(6.8, 9),
        (-s * PI) / 2,
        shops.shift(),
      );
      let X = x - s * 8;
      lamp(X, height(X - 1200, z), z);
      if (i % 2) house(x + s * 18, z + range(-7, 6), 9, 10, 6, 0);
    }
  }
  for (let j = 0; j < 7; j++)
    house(305 + j * 17, -192, 10, 11, 7 + 2 * sin(j), 0);
  house(412, -89, 32, 15, 6, PI / 2, "Hogsmeade Station", brick);
  const { x, z: platformZ, top, bottom, width, length } = stationPlatform;
  box(cobbles, 0xbab39a, x + 1200, (top + bottom) / 2, platformZ, width, top - bottom, length);
  for (let j = -111; j < -55; j += 14) {
    lamp(422, 23, j, 0.92);
    for (let z of [j - 1, j + 1]) box(plain, oak, 424, 23.5, z, 1, 0.6, 0.17);
    box(plain, oak, 424, 23.83, j, 1, 0.17, 3.31);
    box(plain, oak, 423.53, 24.2, j, 0.12, 0.82, 3.31);
  }
  for (let z = -111; z < -50; z += 7) {
    cyl(plain, 0x253537, 429, 25.1, z, 0.13, 4.4);
    rod(plain, 0x253537, 429, 26, z, 431, 27.2, z, 0.09);
  }
  box(slate, 0x555859, 428, 27.33, -82, 8, 0.36, 69);
  // Short rails keep depth interpolation stable as the camera crosses the tracks.
  for (let z = -562.5; z < 1250; z += 25) {
    box(rock, 0x988e81, 435, 22.956, z, 3.97, 0.202, 25);
    for (const x of [434.1, 435.9]) {
      box(plain, 0x423637, x, 23.26, z, 0.13, 0.21, 25);
      box(plain, 0x887f75, x, 23.35, z, 0.16, 0.05, 25);
    }
  }
  for (let z = -575; z < 1250; z += .85)
    box(plain, oak, 435, 23.07, z, 3, 0.19, 0.31);
  for (let z = -551; z < 550; z += 29) {
    if (z < -42 && z > -129) continue;
    for (let x of [429, 441]) {
      cyl(plain, oak, x, 26.44, z, 0.162, 7, 0.66);
      box(plain, oak, x, 29.24, z, 1.92, 0.16, 0.2);
      for (let a of [-0.73, 0.73]) {
        cyl(plain, 0xaaa188, x + a, 29.45, z, 0.087, 0.33);
        if ((z < 512 && z > -40) || z < -162)
          rod(plain, 0x242123, x + a, 29.56, z, x + a, 29.56, z + 29, 0.028);
      }
    }
  }
  railViaduct();
  for (let z of [-549, 1245]) {
    for (let s of [-1, 1]) box(brick, 0xb6b0a2, 435 + s * 5, 27, z, 3, 12, 16);
    box(brick, 0xb6b0a2, 435, 34, z, 14, 4, 16);
    if (z > 0) {
      // Retain a clear bore for the locomotive, chimney and front camera.
      box(plain, 0x100e0c, 435, 27.5, z + 7, 7.1, 10, 0.25);
      box(stone, 0xc6b79c, 435, 35.9, z - 8, 15, 0.65, 1);
      for (const side of [-1, 1]) {
        const edge = 435 + side * 6;
        box(stone, 0xc6b79c, edge, 28.7, z - 8, 1.2, 12.6, 1.3);
        box(stone, 0xdccbb3, edge, 34.7, z - 8, 1.7, 0.9, 1.8);
        boulder(435 + side * 15, 27, z + 1, 13, 22, 18);
      }
      for (let j = 0; j < 19; j++) {
        const a = ((j + 0.5) * PI) / 19;
        box(
          stone,
          0xcbb995,
          435 + 3.94 * cos(a),
          28.6 + 3.94 * sin(a),
          z - 7.8,
          1,
          0.69,
          1,
          0,
          0,
          a,
        );
      }
    }
    for (let j = 0; j < 22; j++)
      boulder(
        435 + range(-14, 14),
        z > 0 ? 39 : 37,
        z + range(-7, 7) + (z > 0 ? 9 : 0),
        15,
        12,
        15,
      );
  }
}
function railViaduct() {
  const { start, span, count } = railwayBridge;
  const profile = new T.Shape();
  profile.moveTo(-12, 0);
  profile.lineTo(-10, 0);
  profile.absarc(0, 0, 10, PI, 0, true);
  profile.lineTo(12, 0);
  profile.lineTo(12, 11);
  profile.lineTo(-12, 11);
  profile.closePath();
  const arch = new T.ExtrudeGeometry(profile, {
    depth: 6,
    bevelEnabled: false,
  });
  arch.translate(0, 0, -3);
  const masonry = new T.MeshLambertMaterial({ map: stone.map });
  const uv = arch.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
  for (let i = 0; i <= count; i++) {
    const z = start + i * span;
    box(brick, 0xb8a28b, 435, 5, z, 6, 14, 4);
    box(stone, 0xddc5aa, 435, 11, z, 6.6, 0.74, 4.6);
    if (i === count) break;
    add(arch, masonry, 0xc4aa8e, 435, 11, z + 12, 1, 1, 1, PI / 2);
    box(cobbles, 0x877b6e, 435, 22.43, z + 12, 6.8, 1.1, span);
    for (const side of [-1, 1]) {
      box(stone, 0xb09d87, 435 + side * 3.23, 23.32, z + 12, 0.4, 1.05, span);
      box(plain, 0xd2b99b, 435 + side * 3.23, 23.9, z + 12, 0.56, 0.16, span);
    }
    for (let j = 0; j < 21; j++) {
      const a = ((j + 0.5) * PI) / 21;
      box(
        stone,
        j === 10 ? 0xfde0ae : 0xd9c1a0,
        435,
        11 + 10.43 * sin(a),
        z + 12 + 10.43 * cos(a),
        6.24,
        1.53,
        j === 10 ? 1.38 : 0.9,
        0,
        -a,
      );
    }
  }
}
function garden() {
  house(-248, 0, 10, 9, 5.1, 0, null, brick);
  house(-255, 0, 6, 7, 3.8, 0, null, brick);
  lamp(-245, 28, 6);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++)
      rod(
        plain,
        oak,
        -243 + i * 0.41,
        28.22 + j * 0.39,
        3.2,
        -243 + i * 0.41,
        28.22 + j * 0.39,
        4.77,
        0.215,
      );
  for (let i = 0; i < 3; i++) {
    const r = 0.56 - i * 0.07;
    cyl(plain, 0x7c442a, -252.5 + i * 1.1, 28.7, 5.5, r, 1.4);
    for (let y of [28.13, 28.68, 29.28])
      cyl(plain, 0x282127, -252.5 + i * 1.1, y, 5.5, r + 0.02, 0.063);
  }

  for (let i = 0; i < 46; i++) {
    const x = range(-260, -250),
      z = range(7, 17),
      r = range(0.24, 0.91);
    for (let j = 0; j < 5; j++)
      ball(
        plain,
        0xcb611d,
        x,
        28 + r * 0.34,
        z,
        r,
        r * 0.84,
        r * 0.72,
        j * 0.628,
      );
    cyl(plain, 0x59612f, x, 28 + r * 0.8, z, 0.08, r * 0.43, 0.64);
  }
  for (let i = 0; i < 9; i++) {
    box(plain, oak, -262 + i * 1.72, 28.6, 19, 0.17, 1.4, 0.16);
    box(plain, oak, -262, 28.58, 19 - i * 1.7, 0.17, 1.4, 0.16);
  }
  for (let h of [0.43, 1.02]) {
    box(plain, oak, -255, h + 28, 19, 14, 0.15, 0.11);
    box(plain, oak, -262, h + 28, 12, 0.11, 0.15, 14);
  }
}
function boathouse(){
  house(-107, 130, 11, 14, 6, 0, null, brick);
  for (let x of [-115, -99]) lamp(x, 1, 132);
  for (let x of [-103, -97])
    for (let z of [158, 164]) {
      ball(plain, oak, x, 0.04, z, 2.36, 1.23, 5.2);
      ball(plain, 0x291e1a, x, 0.41, z, 1.99, 0.63, 4.61);
    }
}
function grotto() {
  const stoneGrey = 0x676967;
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36,
      x = -398 + cos(a) * 12,
      z = -292 + sin(a) * 14;
    if (z > -288 && x > -391) continue;
    let y = height(x, z);
    boulder(x, y + 2, z, 10, 17, 11);
  }
  for (let x = -410; x <= -388; x += 4)
    for (let z = -303; z <= -282; z += 5) {
      const y = height(-399, -292);
      boulder(x, y + 10, z, 13, 8, 13);
    }
  for (let i = 0; i < 15; i++) {
    let x = range(-403, -395),
      z = range(-297, -288),
      y = height(x, z),
      h = range(1.3, 4);
    cyl(lit, 0x79ead9, x, y + h * 0.48, z, 0.27, h, 0.18, 5);
    cyl(lit, 0xbbfffb, x, y + h, z, 0.09, 0.61, 0, 5);
  }
  const magic = new T.PointLight(0x63ffde, 85, 24);
  magic.position.set(-399, height(-399, -292) + 3, -292);
  scene.add(magic);
  for (let i = 0; i < 135; i++) {
    let x = range(-600, 100),
      z = range(90, 600),
      y = height(x, z);
    if (y > -4) continue;
    for (let j = -2; j <= 2; j++)
      rod(
        plain,
        0x486435,
        x,
        y - 1,
        z,
        x + j * 0.43,
        y + range(0.8, 4),
        z + 0.3,
        0.14,
        0.2,
        4,
      );
  }
  for (let i = 0; i < 14; i++) {
    const a=i*tau/14, x=-250+cos(a)*32,z=350+sin(a)*32;
    if (x>-235 && z<350) continue; // approach to the ship
    const y=height(x,z),h=7+6*(1+cos(i*2.7));
    cyl(brick, stoneGrey, x, y+h*.5-.4, z, 1.3, h+.8, .76, 8);
    cyl(stone, stoneGrey, x, y+h, z, 1.55, .8, 1, 8);
  }
}
export function region() {
  landmark(hamlet,-1200,0,0);
  landmark(garden,388,0,60);
  landmark(boathouse,-213,0,-170);
  grotto();
  flush();
}
