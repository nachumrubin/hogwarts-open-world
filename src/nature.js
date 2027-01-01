import { pictures } from "./world/HillTrees";
import { sirensRest } from "./world/SirensRest";
import {populate} from "./world/WorldPopulator";
import * as T from "three";
import {
  add,
  rock,
  paint,
  clock,
} from "./kit";
import {
  skip,
  rand,
  range,
  pick,
  noise,
  tau,
  sin,
  cos,
} from "./land";
function foliage(map, wind = 0.06) {
  let m = new T.MeshLambertMaterial({
    map,
    alphaTest: 0.29,
    side: T.DoubleSide,
  });
  m.userData.grass = wind > 0.01;
  m.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.vertexShader =
      "uniform float time;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 transformed.x+=sin(instanceMatrix[3].x+time*1.4+2.*uv.y)*uv.y*${wind};`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      "normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.76));",
    );
  };
  m.customProgramCacheKey = () => String(wind);
  return m;
}
// Painted trees: still the small firs of the village, and the model workshop's.
export function leaves(pine) {
  const m = foliage(
    paint(640, 1024, (g) => {
      const line = (x, y, u, v, w, c) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(u, v);
        g.stroke();
      };
      const spray = (x, y, size, value, n) => {
        for (let j = 0; j < n; j++) {
          const t = rand() * tau,
            r = rand() * size,
            X = x + r * cos(t),
            Y = y + 0.74 * r * sin(t);
          const l = value + range(-23, 18) - ((Y - y) / size) * 19;
          g.fillStyle = pine ? "hsl(49,13%," + l + "%)" : "hsl(100,24%," + l + "%)";
          g.beginPath();
          g.ellipse(X, Y, range(1.7, 5.4), range(1, 3), t, 0, tau);
          g.fill();
        }
      };
      if (pine) {
        line(320, 1024, 320, 263, 16, "#443d36");
        line(320, 710, 320, 29, 7, "#443d34");
        for (let j = 0; j < 180; j++) {
          const f = rand(),
            a = rand() * tau,
            y = 28 + f * 844,
            w = (f * 0.89 + 0.12) * range(155, 300),
            d = w * cos(a);
          const lum = range(20, 47) + 10 * (1 - f);
          line(320, y, 320 + d, y + w * 0.24, 3, "#454036");
          for (let i = 0; i < 27; i++) {
            const u = i / 26,
              X = 320 + u * d,
              Y = y + (u * 0.55 - u * u * 0.34) * w;
            spray(
              X + range(-8, 8),
              Y + range(-0.09, 0.13) * w * (1 - u),
              range(9, 24),
              lum + 15 * u,
              22,
            );
          }
        }
      } else {
        g.translate(99, 20);
        g.scale(0.69, 0.98);
        function branch(x, y, a, len, w, b) {
          let X = x + sin(a) * len,
            Y = y - cos(a) * len;
          line(x, y, X, Y, w, "#625346");
          if (b < 2)
            spray(X, Y, range(23, 47), range(30, 57) + 15 * (1 - Y / 900), 340);
          if (b)
            for (let i of [-1, 1])
              branch(
                X,
                Y,
                a * 0.72 + range(0.12, 0.86) * i,
                len * range(0.57, 0.84),
                w * 0.68,
                b - 1,
              );
        }
        line(320, 1024, 320, 418, 29, "#54483d");
        for (let j = 0; j < 13; j++)
          branch(
            320,
            range(411, 798),
            range(-0.95, 0.95),
            range(81, 146),
            15,
            5,
          );
      }
    }),
    0.004,
  );
  m.userData.season = pine ? "needle" : "leaf";
  return m;
}
export function grass(flower) {
  return foliage(
    paint(256, 256, (g) => {
      for (let j = 0; j < (flower ? 33 : 125); j++) {
        const x = range(39, 217),
          y = range(34, 202),
          a = range(-48, 48),
          w = range(1, 6);
        let c = g.createLinearGradient(0, 256, 0, y);
        c.addColorStop(0, "#312e21");
        c.addColorStop(1, pick(["#ddd3a1", "#a1a55d", "#bfb36b", "#919451"]));
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x, 256);
        g.quadraticCurveTo(x + a * 0.35, y + 59, x + a, y);
        g.quadraticCurveTo(x + a * 0.34 + w, y + 78, x + w * 1.3, 256);
        g.fill();
        if (flower) {
          for (let i = 0; i < 16; i++) {
            g.fillStyle = pick(["#eddbff", "#af91d1", "#c6aeed", "#9267ae"]);
            g.beginPath();
            g.arc(x + a + range(-5, 5), y + i * 2.25, range(2, 4.5), 0, tau);
            g.fill();
          }
        }
      }
    }),
  );
}
const rocks = Array.from({ length: 5 }, () => {
  let g = new T.DodecahedronGeometry(0.56, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.24 * noise(12 * x + z, 12 * y + z);
    p.setXYZ(i, x * k + y * 0.19, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
});
export function boulder(x, y, z, w, h, d) {
  add(
    pick(rocks),
    rock,
    pick([0x929698, 0x78797c, 0x8d8781, 0x717274]),
    x,
    y,
    z,
    w,
    h,
    d,
    range(-1, 1),
  );
}
export let firCrown, oakCrown, meadowGrass, heath;
export function nature() {
  const fir = pictures(true),
    oak = pictures(false);
  // The trees were once painted here, a stroke at a time, by chance. Everything planted after
  // them stands where it does because of those chances, so they are still used up.
  skip(1613599);
  const
    blade = grass(false),
    heather = grass(true);
  firCrown = fir; oakCrown = oak; meadowGrass = blade; heath = heather;
  populate(fir,oak,blade,heather,boulder);
  sirensRest(oak,heather,blade,boulder);
}
