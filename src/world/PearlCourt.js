import * as T from "three";
import { add, ball, flush, lit, plain, rod, glowTexture } from "../kit";
import { cos, sin, tau, height, range } from "../land";

// Fluted nacre grows in a spiral from the scalloped lip to the tip of each roof.
function vault() {
  const shell = new T.PlaneGeometry(1, 1, 96, 24);
  const { position, uv } = shell.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i),
      a = uv.getX(i) * tau;
    const flute = (1 + cos(12 * a)) / 2;
    const radius = (1 - t) ** 0.92 * (1 + 0.12 * flute + 0.19 * sin(t * tau));
    const angle = a + t * 0.94;
    position.setXYZ(
      i,
      radius * sin(angle),
      t + 0.08 * flute * (1 - t),
      radius * cos(angle),
    );
    const color = new T.Color(0x196c88).lerp(
      new T.Color(0xaaf6df),
      t + flute * 0.18,
    );
    if (flute > 0.98 || t < 0.04) color.set(0xffcf84);
    colors.push(...color.toArray());
  }
  shell.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  shell.computeVertexNormals();
  return shell;
}

export function pearlCourt(root) {
  const shell = vault();
  const nacre = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.32,
    emissive: 0x06252c,
  });
  const ring = new T.TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2);
  const arch = new T.TorusGeometry(1, 0.103, 6, 20, Math.PI);
  const pearl = new T.SphereGeometry(1, 24, 16);
  const bronze = 0xe8ac65;
  const lamps = [];
  function lantern(x, y, z, r, color) {
    add(pearl, lit, color, x, y, z, r, r, r);
    lamps.push(x, y, z);
  }

  // Open galleries leave space to swim through each storey.
  function gallery(x, y, z, r, h) {
    add(ring, plain, bronze, x, y, z, r, r, r);
    add(ring, lit, 0x67eadb, x, y + h, z, r, r, r);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8,
        b = a + tau / 16;
      const X = x + r * sin(a),
        Z = z + r * cos(a);
      rod(plain, 0x76a6ae, X, y, Z, X, y + h, Z, r * 0.078, 0.62, 10);
      ball(plain, bronze, X, y + h * 0.88, Z, r * 0.23, h * 0.22, r * 0.23);
      add(
        arch,
        plain,
        0xffdda2,
        x + 0.924 * r * sin(b),
        y + h - r * 0.52,
        z + 0.924 * r * cos(b),
        r * 0.383,
        r * 0.52,
        r * 0.42,
        b,
      );
      if (i % 2 === 0) {
        rod(plain, bronze, X, y + h * 0.9, Z, X, y + h * 0.55, Z, 0.035);
        lantern(X, y + h * 0.55, Z, r * 0.085, 0xffbc58);
      }
    }
  }
  for (const [x, z, r, levels] of [
    [-250, 307, 7, 4],
    [-268, 315, 4.6, 3],
    [-232, 316, 4.2, 3],
    [-284, 323, 5, 2],
    [-217, 306, 4.4, 2],
    [-291, 347, 4.5, 3],
    [-224, 358, 4.6, 2],
    [-275, 372, 3.6, 2],
    [-233, 371, 3.2, 1],
  ]) {
    let y = height(x, z) - 0.25;
    for (let j = 0; j < levels; j++) {
      const radius = r * (1 - 0.115 * j),
        h = radius * 1.14;
      gallery(x, y, z, radius, h);
      y += h;
      const roofHeight = j === levels - 1 ? radius * 1.85 : radius * 0.58;
      add(
        shell,
        nacre,
        0xffffff,
        x,
        y - 0.22,
        z,
        radius * 1.28,
        roofHeight,
        radius * 1.28,
      );
      y += roofHeight * 0.52;
    }
    const tip = y + r * (1 - 0.115 * (levels - 1)) * 0.88;
    lantern(x, tip + 0.34, z, r * 0.14, 0x94fff3);
    add(
      ring,
      lit,
      0xffce84,
      x,
      tip + 0.34,
      z,
      r * 0.31,
      r * 0.31,
      r * 0.31,
      0,
      Math.PI / 2,
    );
  }

  // A pearl nursery hangs between the porticoes, with alternating amber and blue lights.
  for (const [x, z, X, Z] of [
    [-269, 364, -264, 351],
    [-264, 351, -250, 345],
    [-250, 345, -236, 354],
    [-236, 354, -224, 358],
  ]) {
    let last = [x, -44, z];
    for (let i = 1; i <= 22; i++) {
      const t = i / 22,
        next = [x + (X - x) * t, -44 - 1.8 * sin(t * Math.PI), z + (Z - z) * t];
      rod(plain, bronze, ...last, ...next, 0.037);
      if (i % 2 === 1)
        lantern(...next, range(0.08, 0.17), i % 4 === 1 ? 0xffbf76 : 0x86fff0);
      last = next;
    }
  }
  flush(false, root);
  const lights = new T.BufferGeometry();
  lights.setAttribute("position", new T.Float32BufferAttribute(lamps, 3));
  root.add(
    new T.Points(
      lights,
      new T.PointsMaterial({
        map: glowTexture(),
        color: 0xffdfb1,
        size: 3.6,
        transparent: true,
        opacity: 0.48,
        blending: T.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
      }),
    ),
  );
}
