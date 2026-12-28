import { light } from "../light";
import * as T from "three";
import { scene, paint, clock, camera } from "../kit";
import { range, rand, sin, cos, PI, tau, smooth, height } from "../land";

const axis = new T.Vector3(0, 0, 1);
function mantleSkin() {
  const map = paint(1024, 512, (g, w, h) => {
    g.fillStyle = "#bb6650";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 49000; i++) {
      g.fillStyle = ["#57143177", "#fff2d472", "#771f1d77", "#33112677"][i % 4];
      g.beginPath();
      g.arc(rand() * w, rand() * h, 0.5 + rand() ** 6 * 7, 0, tau);
      g.fill();
    }
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, "#ffe0b160");
    fade.addColorStop(0.52, "#5d181944");
    fade.addColorStop(1, "#2c071836");
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.032,
    roughness: 0.31,
    side: T.DoubleSide,
  });
}

export function giantSquid() {
  const root = new T.Group(),
    skin = mantleSkin();
  root.name = "Giant squid";
  scene.add(root);
  const sphere = new T.SphereGeometry(1, 32, 22);
  function part(g, m, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    root.add(mesh);
    return mesh;
  }
  // Tapered mantle, flared collar and paired undulating rhomboidal fins.
  const outline = [
    [-16, 0],
    [-15.3, 0.63],
    [-13, 1.35],
    [-9, 2.08],
    [-5, 2.34],
    [-2, 2.17],
    [-1.1, 2.26],
    [-1, 1.76],
    [-0.9, 0],
  ];
  const profile = new T.SplineCurve(
    outline.map(([z, r]) => new T.Vector2(r, z)),
  );
  const mantle = part(new T.LatheGeometry(profile.getPoints(64), 56), skin);
  mantle.rotation.x = PI / 2;
  part(sphere, skin, 0, 0, 0.05, 1.99, 1.84, 2.57);
  part(sphere, skin, 0, -1.52, -0.3, 0.72, 0.55, 1.84).rotation.x = 0.19;
  const ring = new T.MeshStandardMaterial({
    color: 0xb77742,
    metalness: 0.32,
    roughness: 0.24,
  });
  const black = new T.MeshStandardMaterial({
    color: 0x100812,
    roughness: 0.09,
  });
  const fins = [];
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(1, 1, 18, 30),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        v = p.getY(i) + 0.5;
      p.setXYZ(
        i,
        s * (0.17 + u * (4.3 * sin(v * PI) ** 0.82 + 0.85 * v)),
        0.11 * sin(PI * u),
        -16 + 8.4 * v - u * v * 1.3,
      );
    }
    const fin = part(g, skin);
    fins.push(fin);
    part(sphere, skin, 1.64 * s, 0.14, 0.66, 0.75, 0.95, 1.06);
    part(sphere, ring, 2.06 * s, 0.17, 0.84, 0.47, 0.75, 0.76);
    part(sphere, black, 2.23 * s, 0.17, 0.91, 0.38, 0.58, 0.57);
    part(
      sphere,
      new T.MeshBasicMaterial({ color: 0xe7ebdd }),
      2.54 * s,
      0.43,
      1.05,
      0.043,
      0.086,
      0.094,
    );
  }
  const arms = [],
    count = 46,
    sides = 12;
  const cups = new T.InstancedMesh(
    new T.TorusGeometry(1, 0.26, 5, 10),
    new T.MeshStandardMaterial({ color: 0xf8c198, roughness: 0.44 }),
    10 * count * 2,
  );
  cups.frustumCulled = false;
  root.add(cups);
  const tmp = new T.Object3D(),
    tangent = new T.Vector3(),
    normal = new T.Vector3(),
    binormal = new T.Vector3(),
    dir = new T.Vector3();
  for (let j = 0; j < 10; j++) {
    const g = new T.CylinderGeometry(1, 1, 1, sides, count, true);
    const mesh = part(g, skin);
    mesh.frustumCulled = false;
    arms.push({
      g,
      long: j >= 8,
      a: j < 8 ? (j * PI) / 4 + 0.38 : j === 8 ? -0.06 : PI + 0.06,
      length: j >= 8 ? 26 : range(12, 17),
      path: Array.from({ length: count + 1 }, () => new T.Vector3()),
    });
  }
  let flexed = -9;
  function flex(t, surf) {
    let n = 0;
    for (const { g, long, a, length, path } of arms) {
      const pos = g.attributes.position, nor = g.attributes.normal;
      for (let i = 0; i <= count; i++) {
        const u = i / count,
          phase = 2 * a + u * 7 - t * 1.42;
        const spread =
          1.04 + u * (long ? 5 : 4.2) + 0.82 * sin(u * 6) + u * sin(phase);
        const lift = surf * u * u * (sin(a) > 0.1 ? 5.3 : 1.4);
        path[i].set(
          spread * cos(a) + u * 1.7 * sin(phase + 0.32),
          spread * sin(a) + u * 1.36 * cos(phase * 1.24) + lift,
          1.17 + u * length - 3 * u ** 5 * (0.72 + 0.6 * sin(phase)),
        );
      }
      for (let i = 0; i <= count; i++) {
        const u = i / count,
          center = path[i];
        const radius = long
          ? 0.29 - 0.16 * u + 0.39 * Math.exp(-(((u - 0.912) / 0.071) ** 2))
          : 0.55 * (1 - u) ** 0.83 + 0.025;
        tangent
          .subVectors(path[Math.min(count, i + 1)], path[Math.max(0, i - 1)])
          .normalize();
        normal.set(-cos(a), -sin(a), 0);
        binormal.crossVectors(tangent, normal).normalize();
        normal.crossVectors(binormal, tangent);
        for (let j = 0; j <= sides; j++) {
          const angle = (tau * j) / sides;
          dir
            .copy(center)
            .addScaledVector(normal, radius * cos(angle))
            .addScaledVector(binormal, radius * sin(angle));
          pos.setXYZ(i * (sides + 1) + j, dir.x, dir.y, dir.z);
          dir.sub(center).normalize();
          nor.setXYZ(i * (sides + 1) + j, dir.x, dir.y, dir.z);
        }
        if (i > 3 && i < count - 2 && (!long || u > 0.81))
          for (const sign of [-1, 1]) {
            dir
              .copy(normal)
              .addScaledVector(binormal, sign * 0.43)
              .normalize();
            tmp.position.copy(center).addScaledVector(dir, radius);
            tmp.quaternion.setFromUnitVectors(axis, dir);
            tmp.scale.setScalar(0.31 * radius);
            tmp.updateMatrix();
            cups.setMatrixAt(n++, tmp.matrix);
          }
      }
      pos.needsUpdate = nor.needsUpdate = true;
    }
    cups.count = n;
    cups.instanceMatrix.needsUpdate = true;
    for (const fin of fins) {
      const { position: p, uv } = fin.geometry.attributes;
      for (let i = 0; i < p.count; i++)
        p.setY(i, 0.56 * uv.getX(i) * sin(t * 1.86 + uv.getY(i) * 5.4));
      p.needsUpdate = true;
      fin.geometry.computeVertexNormals();
    }
    mantle.scale.x = mantle.scale.z = 1 + 0.038 * sin(t * 2.2);
  }
  return (player) => {
    const t = clock.value,
      theta = ((t - 6) * tau) / 134;
    const x = -250 + 89 * sin(theta),
      z = 471 + 118 * cos(theta);
    const surf = smooth(0.44, 0.968, cos(theta * 3));
    const depth = Math.max(height(x, z) + 8, -16 + 6.8 * cos(theta * 2));
    root.position.set(x, depth * (1 - surf) + surf * 0.32, z);
    root.rotation.set(
      -0.055 - 0.115 * surf,
      Math.atan2(-89 * cos(theta), 118 * sin(theta)),
      0.12 * sin(t * 0.63),
      "YXZ",
    );
    const distance = root.position.distanceTo(player);
    root.visible =
      player.y < 0 ? distance < 165 : root.position.y > -5 && distance < (light ? 240 : 620);
    // Far off, or behind you, a few strokes a second are enough.
    const ahead = (x - camera.position.x) * -camera.matrixWorld.elements[8] + (z - camera.position.z) * -camera.matrixWorld.elements[10] > -40;
    if (root.visible && ahead && Math.abs(t - flexed) > (distance < 90 ? 0 : distance < 250 ? 0.06 : 0.16)) { flexed = t; flex(t, surf); }
    return root.position;
  };
}
