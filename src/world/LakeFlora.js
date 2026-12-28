import { lowly } from "../light";
import * as T from "three";
import { add, flush, scene, paint, clock } from "../kit";
import { height, rand, range, tau, sin, cos, pick, seeded } from "../land";

// Draw a branching fan once, then bend the textured fronds with the current.
function seaFan() {
  return paint(512, 512, (ctx) => {
    ctx.lineCap = "round";
    function fork(x, y, angle, length, depth) {
      const X = x + length * sin(angle),
        Y = y - length * cos(angle);
      ctx.lineWidth = 1.8 + depth ** 1.5;
      ctx.strokeStyle =
        depth < 2 ? "#fff7ce" : depth < 4 ? "#ffb795" : "#bf594e";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + length * 0.35 * sin(angle + 0.35),
        y - length * 0.45 * cos(angle),
        X,
        Y,
      );
      ctx.stroke();
      if (depth === 0) return;
      for (const sign of [-1, 1]) {
        fork(
          X,
          Y,
          angle * 0.81 + sign * range(0.18, 0.53),
          length * range(0.71, 0.89),
          depth - 1,
        );
      }
    }
    for (let i = -2; i <= 2; i++) fork(256, 512, i * 0.61, range(89, 103), 7);
  });
}

export function lakeFlora() {
  const fan = new T.PlaneGeometry(1, 1, 4, 6).translate(0, 0.5, 0);
  const lace = new T.MeshBasicMaterial({
    map: seaFan(),
    alphaTest: 0.32,
    side: T.DoubleSide,
  });
  const leaf = new T.PlaneGeometry(1, 1, 2, 6);
  const { position, uv } = leaf.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i),
      u = uv.getX(i) - 0.5;
    position.setXYZ(
      i,
      u * Math.sin(t * Math.PI) ** 0.6,
      t,
      0.52 * t * t + 0.15 * Math.abs(u),
    );
    const brightness = 0.21 + 0.75 * t + (u === 0 ? 0.18 : 0);
    colors.push(brightness, brightness, brightness);
  }
  leaf.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  leaf.computeVertexNormals();
  const petals = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  for (const material of [petals, lace]) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.clock = clock;
      shader.vertexShader =
        "uniform float clock;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        float phase=dot(instanceMatrix[3].xz,vec2(.28,.17));
        transformed.z+=uv.y*uv.y*.13*sin(clock*.84+phase+uv.y*2.);
        `,
        );
    };
  }
  const tiles = [];
  function patch(x, z, size) {
    const y = height(x, z);
    if (y > -0.9) return;
    const h = Math.min(size, -y * 0.68);
    if (rand() < 0.28) {
      add(
        fan,
        lace,
        pick([0xff4f71, 0xff9356, 0xe277ff, 0xffc770]),
        x,
        y - 0.12,
        z,
        h * 1.36,
        h,
        0.8 * h,
        range(-1.3, 1.3),
      );
    } else {
      const color = pick([
        0x35d5bc, 0x89c846, 0xb282fe, 0xff6484, 0x23aec7, 0xf8b13e,
      ]);
      for (let j = 0; j < 10; j++) {
        const outer = j < 6;
        add(
          leaf,
          petals,
          outer ? color : 0xffeba2,
          x,
          y - 0.09,
          z,
          h * 0.29,
          h * (outer ? 0.79 : 0.53),
          h * 0.66,
          j * 2.4,
          outer ? 0.71 : 0.06,
        );
      }
    }
  }
  // Keep the shallow gardens visible through the water. Cull distant patches as a unit.
  for (let i = -4; i < 4; i++)
    for (let j = -3; j < 3; j++) {
      const x = -250 + 100 * i,
        z = 350 + 100 * j;
      const tile = new T.Group();
      seeded(9351 + i * 127 + j, () => {
        for (let k = 0; k < 72; k++) {
          const X = x + rand() * 100,
            Z = z + rand() * 100;
          if (Math.hypot((X + 250) / 400, (Z - 350) / 300) > 1) continue;
          const h = range(0.5, 2.6);
          for (let n = 0; n < 5; n++)
            patch(X + range(-3, 3), Z + range(-3, 3), h * range(0.45, 1.2));
        }
        flush(false, tile);
      });
      if (!tile.children.length) continue;
      scene.add(lowly(tile, 5, true));
      tiles.push({ tile, x: x + 50, z: z + 50 });
    }
  for (let i = 0; i < 200; i++) {
    const a = i * 2.4,
      r = range(9, 15);
    patch(-250 + sin(a) * r, 359 + cos(a) * r, range(1.3, 4.5));
  }
  const court = new T.Group();
  flush(false, court);
  scene.add(court);
  tiles.push({ tile: court, x: -250, z: 359 });
  return (p) => {
    for (const { tile, x, z } of tiles)
      tile.visible =
        p.y < 35 && Math.hypot(p.x - x, p.z - z) < (p.y < 0 ? 160 : 112);
  };
}
