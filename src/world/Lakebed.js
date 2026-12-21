import { pearlCourt } from "./PearlCourt";
import * as T from "three";
import {
  scene,
  paint,
  clock,
  plain,
  lit,
  rock,
  add,
  ball,
  rod,
  flush,
  texture,
  glowTexture,
} from "../kit";
import { sin, cos, tau, range, rand, height, pick } from "../land";
import { meshShip } from "./Garden";

function durmstrang() {
  const ship = new T.Group();
  ship.name = "Durmstrang ship";
  ship.position.set(-215, -42.9, 337);
  ship.rotation.set(-0.16, -0.55, 0.055, "YXZ");
  const hull = meshShip();
  const p = hull.attributes.position,
    uv = [];
  for (let i = 0; i < p.count; i++)
    uv.push(p.getX(i) * 0.088, p.getY(i) * 0.31 + p.getZ(i) * 0.095);
  hull.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  ship.add(
    new T.Mesh(
      hull,
      new T.MeshStandardMaterial({
        color: 0xdca16d,
        map: texture("forest_ground_04"),
        side: T.DoubleSide,
      }),
    ),
  );
  const flag = paint(512, 512, (g) => {
    g.fillStyle = "#781822";
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = g.fillStyle = "#e8ad50";
    g.lineWidth = 7;
    g.strokeRect(13, 13, 486, 486);
    g.translate(256, 236);
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      for (let j = 0; j < 7; j++) {
        g.beginPath();
        g.moveTo(8, 16 + j * 15);
        g.quadraticCurveTo(137, 12 + j * 18, 205 - j * 16, -148 + j * 51);
        g.quadraticCurveTo(187 - j * 16, 34 + j * 23, 5, 54 + j * 14);
        g.fill();
      }
      g.restore();
    }
    g.font = "bold 212px serif";
    g.textAlign = "center";
    g.fillText("D", 0, 46);
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 140; i++)
      g.fillRect(range(-250, 250), range(175, 275), range(2, 9), 110);
  });
  const cloth = new T.MeshStandardMaterial({
    map: flag,
    alphaTest: 0.45,
    side: T.DoubleSide,
  });
  const sail = new T.PlaneGeometry(9.8, 7.2, 28, 20);
  const v = sail.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i);
    v.setXYZ(
      i,
      x * (1 + y * 0.018),
      y - 0.45 * (1 - (x * x) / 25),
      1.45 * cos(y * 0.42) + 0.12 * sin(x * 4),
    );
  }
  sail.computeVertexNormals();
  const banner = new T.Mesh(sail, cloth);
  banner.position.set(7.6, 5.9, 0.34);
  banner.rotation.y = 0.99;
  ship.add(banner);
  // Ratlines, forestays, yard lifts, brass-trimmed gunwales and stern lights.
  const rope = (a, b, r = 0.034) => rod(plain, 0x513622, ...a, ...b, r);
  for (const side of [-1, 1]) {
    const tip = [7.8, 15, 0.8],
      aft = [-5.2, 9.5, 2.6];
    rope(tip, [7.5, 9.42, 5.4 * side]);
    for (let i = 0; i < 6; i++) {
      rope(tip, [4 + i * 0.92, 1, side * 4.9]);
      rope(aft, [-7 + i * 0.87, 1, side * 5.3]);
    }
    for (let i = 1; i < 21; i++) {
      const t = i / 22;
      rope(
        [4 + 3.8 * t, 1 + 14 * t, 4.9 * side * (1 - t) + 0.8 * t],
        [8.6 - 0.8 * t, 1 + 14 * t, 4.9 * side * (1 - t) + 0.8 * t],
        0.019,
      );
    }
    for (let i = 0; i < 8; i++) {
      const x = i - 15;
      rod(plain, 0xbd8042, x, 3, side * 4, x - 0.3, 5.3, side * 4, 0.11);
      ball(lit, 0xd99850, x, 4.18, side * 4.15, 0.34, 0.66, 0.3);
    }
    rope(aft, [-16, 6, side * 2.8]);
  }
  rope([7.8, 15, 0.8], [24.6, 5, 0.2], 0.06);
  rope([7.8, 15, 0.8], [-5.2, 9.5, 2.6], 0.055);
  // High curling carved prow.
  let last = [16, 2, 0];
  for (let i = 1; i <= 19; i++) {
    const a = i * 0.23,
      end = [16 + 2.6 * sin(a) + 0.19 * i, 5 - 3 * cos(a), 0];
    rod(plain, 0xb57734, ...last, ...end, 0.54 - i * 0.019, 0.94, 12);
    last = end;
  }
  flush(false, ship);
  return ship;
}

function village(root) {
  const stoneTint = 0x709792;
  // Ribbed, scallop-like vaulted roofs on open basalt colonnades.
  const cap = new T.SphereGeometry(1, 144, 26, 0, tau, 0, 1.52);
  const p = cap.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i),
      a = Math.atan2(x, z);
    const rib = (1 + cos(a * 12)) / 2;
    const f = 1 + 0.067 * cos(a * 12);
    const hue = new T.Color(0x512b8b).lerp(new T.Color(0x42c8be), y * y);
    if (rib > .98 || y < .08) hue.set(0xffbf76);
    else hue.multiplyScalar(.54 + .46 * rib);
    colors.push(...hue.toArray());
    p.setXYZ(i, x * f, y + 0.53 * y ** 9 + 0.14 * sin(6 * a) * (1 - y), z * f);
  }
  cap.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  cap.computeVertexNormals();
  // Fine growth lines and gold inlay follow the twelve flutes of each canopy.
  const inlay = paint(256, 512, (g, w, h) => {
    g.fillStyle = "#b8b0cd";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 44; i++) {
      g.strokeStyle = i % 6 === 0 ? "#ffebb2" : "#d3d1e6";
      g.lineWidth = i % 6 === 0 ? 3 : 1;
      g.beginPath();
      g.moveTo(0, i * 12);
      g.quadraticCurveTo(w / 2, i * 12 + 83, w, i * 12);
      g.stroke();
    }
    g.fillStyle = "#fff7d0";
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.arc(w / 2 + i * 24, h - 42 - 3 * i * i, 8 - Math.abs(i), 0, tau);
      g.fill();
    }
  });
  inlay.wrapS = T.RepeatWrapping;
  inlay.repeat.x = 12;
  const shell = new T.MeshStandardMaterial({
    map: inlay,
    vertexColors: true, roughness: .32, emissive: 0x180e2c,
    side: T.DoubleSide,
  });
  const arch = new T.TorusGeometry(1, 0.115, 9, 26, Math.PI);
  for (const [x, z, r, h] of [
    [-250, 345, 7, 8],
    [-264, 351, 4.1, 5],
    [-236, 354, 4.3, 5],
    [-269, 364, 4.5, 6],
    [-243, 328, 5, 5],
    [-276, 338, 6, 7],
  ]) {
    const y = height(x, z) - 0.5;
    const crown = y + h + r * .8 * 1.53;
    ball(lit, 0xffd687, x, crown, z, .75, 1.25, .75);
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      const X=x+r*1.28*sin(a), Z=z+r*1.28*cos(a);
      const drop=.68+.44*cos(a*3);
      rod(plain,0xe6ba74,X,y+h+.24,Z,X,y+h-drop,Z,.035);
      ball(lit,0xffc871,X,y+h-drop,Z,.18,.41,.18);
    }
    add(cap, shell, 0xffffff, x, y + h, z, r * 1.28, r * 0.8, r * 1.28);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8,
        X = x + r * sin(a),
        Z = z + r * cos(a);
      rod(rock, stoneTint, X, y, Z, X, y + h, Z, 0.58, 0.65, 12);
      ball(rock, 0x99a387, X, y + h - 0.3, Z, 1.6, 1.6, 1.6);
      const b = a + tau / 16;
      add(
        arch,
        rock,
        0xacc9be,
        x + r * 0.924 * sin(b),
        y + h - r * 0.39,
        z + r * 0.924 * cos(b),
        r * 0.39,
        r * 0.45,
        r * 0.46,
        b,
      );
      rod(
        plain,
        0xb9a873,
        X,
        y + h * 0.8,
        Z,
        X,
        y + h * 0.8 + 1,
        Z,
        0.53,
        0.86,
        12,
      );
      if (i % 2 === 0)
        ball(lit, 0x7affdc, X, y + h * 0.63, Z, 0.84, 0.97, 0.86);
    }
    // Cradles of overlapping shell valves surround a clutch of young pearls.
    for (let i = 0; i < 3; i++) {
      const a = 2.1 + i * 1.1;
      const X = x + r * .68 * sin(a), Z = z + r * .68 * cos(a);
      for (let j = -3; j <= 3; j++) {
        ball(plain, 0xe484a2, X + j * .26, y + 1.35, Z, .54, 2.1, .52, 0, -.48, -j * .19);
      }
      ball(plain, 0xffc1a7, X, y + .91, Z + .55, 2.3, .7, 1.8);
      for(let j = -1; j <= 1; j++)
        ball(lit, 0xffecaf, X + j * .41, y + 1.31, Z + .57, .48);
    }
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5,
        b = r * 0.24;
      rod(
        plain,
        0x507466,
        x,
        y + h,
        z,
        x + b * sin(a),
        y + h * 0.55,
        z + b * cos(a),
        0.035,
      );
      ball(
        lit,
        0xffcc73,
        x + b * sin(a),
        y + h * 0.55,
        z + b * cos(a),
        0.29,
        0.83,
        0.29,
      );
    }
    const lamp = new T.PointLight(0x50ffe0, 48, 11);
    lamp.position.set(x, y + h * 0.54, z);
    root.add(lamp);
  }
  for (let i = 0; i < 17; i++) {
    const a = (i * tau) / 17,
      x = -250 + sin(a) * 10,
      z = 359 + cos(a) * 9,
      y = height(x, z);
    const h = range(1.1, 3.9);
    rod(rock, stoneTint, x, y - 1, z, x + 0.25, y + h, z, 0.73, 0.55, 6);
    ball(lit, 0x51dfd6, x + 0.25, y + h, z, 0.33, 0.69, 0.33);
  }
  flush(false, root);
}
export function lakebed() {
  const group = new T.Group();
  scene.add(group);
  group.add(durmstrang());
  village(group);
  pearlCourt(group);
  const outcrops = new T.DodecahedronGeometry(1, 1);
  for (let i = 0; i < 430; i++) {
    const a = tau * rand(),
      r = Math.sqrt(rand()) * 0.94;
    const x = -250 + 395 * r * cos(a),
      z = 350 + 295 * r * sin(a),
      y = height(x, z);
    if (y > -7 || Math.hypot(x + 250, z - 340) < 60) continue;
    const scale = Math.min(range(1, 11), -y * 0.4);
    for (let j = 0; j < 6; j++) {
      const s = scale * range(0.32, 1);
      add(
        outcrops,
        rock,
        pick([0x7b9688, 0x84948c, 0x4f7970]),
        x + range(-s, s),
        y - 1,
        z + range(-s, s),
        s,
        s * range(0.62, 1.95),
        s * 0.68,
        range(0, 6),
        0.4,
        0.22,
      );
    }
  }
  flush(false, group);
  const vents = [];
  for (let i = 0; i < 18; i++) {
    const x = range(-277, -203),
      z = range(325, 371);
    for (let j = 0; j < 36; j++)
      vents.push(x + rand(), -49 * rand(), z + rand());
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vents, 3));
  const bubbles = new T.Points(
    g,
    new T.PointsMaterial({
      map: glowTexture(),
      color: 0xccffff,
      size: 0.16,
      transparent: true,
      opacity: 0.67,
      depthWrite: false,
    }),
  );
  group.add(bubbles);
  return (player) => {
    group.visible = player.y < 0;
    if (!group.visible) return;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = clock.value * 0.68;
      p.setXYZ(
        i,
        vents[3 * i] + 0.36 * sin(t + i),
        -49 + ((49 + vents[3 * i + 1] + t * (1 + (i % 3) * 0.23)) % 49),
        vents[3 * i + 2] + 0.3 * cos(t + i),
      );
    }
    p.needsUpdate = true;
  };
}
