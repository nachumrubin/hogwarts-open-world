import { encode } from "fast-png";
import { createNoise2D } from "simplex-noise";
import { writeFileSync } from "node:fs";
import { trails, streamX, streamY, zone } from "../src/world/layout.js";
import { clearings } from "../src/refuges.js";
let seed = 2345;
const noise = createNoise2D(
  () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
);
const { abs, max, min, hypot, sin, round } = Math;
function smooth(a, b, x) {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const segments = trails.flatMap((line, k) =>
  line.slice(1).map(([a, b, end], i) => {
    const [u, v, start] = line[i],
      dx = a - u,
      dz = b - v;
    return {
      u,
      v,
      dx,
      dz,
      len: dx * dx + dz * dz,
      start,
      end,
      k,
      l: min(a, u) - 14,
      r: max(a, u) + 14,
      t: min(b, v) - 14,
      s: max(b, v) + 14,
    };
  }),
);
const heights = new Uint16Array(2048 ** 2),
  mask = new Uint8Array(1024 ** 2 * 4);
for (let j = 0; j < 2048; j++) {
  const z = (j / 2047 - 0.5) * 2500,
    near = segments.filter((e) => z >= e.t && z <= e.s);
  for (let i = 0; i < 2048; i++) {
    const x = (i / 2047 - 0.5) * 2500,
      n = noise(x * 0.004, z * 0.004),
      f = noise(x * 0.017, z * 0.017),
      b = noise(x * 0.0015, z * 0.0015),
      zoneId = zone(x, z);
    let h = 30 + 10 * b + 6 * n + 2 * f,
      d = 99;
    const blend = (target, w) => (h += (target - h) * w);
    const pad = (u, v, a, c, y, w) =>
      blend(y, smooth(w, 0, max(abs(x - u) - a, abs(z - v) - c)));
    blend(26 + 5 * n + 2 * f, smooth(130, 250, x));
    pad(500, -250, 160, 175, 49 + 10 * n + 5 * f, 100);
    pad(750, -650, 218, 190, 92 + 13 * n + 5 * f + 3 * sin(z * 0.16), 108);
    pad(750, -650, 36, 30, 105, 38);
    pad(600, 450, 211, 185, 23 + 3 * n + 1.7 * f, 76);
    const crater = hypot(x - 880, z - 100);
    blend(20 + 22 * smooth(43, 80, crater), smooth(150, 83, crater));
    let rampY;
    for (const e of near) {
      if (x < e.l || x > e.r) continue;
      const t = max(0, min(1, ((x - e.u) * e.dx + (z - e.v) * e.dz) / e.len));
      const dist = hypot(x - e.u - t * e.dx, z - e.v - t * e.dz);
      if (dist < d) {
        d = dist;
        rampY =
          e.start !== undefined && e.end !== undefined
            ? e.start + t * (e.end - e.start)
            : undefined;
      }
    }
    if (zoneId === 4)
      blend(20.9, smooth(0.15, 0.57, f + 0.3 * n) * smooth(6, 16, d));
    h -= 0.5 * smooth(5, 2, d);
    const lake = hypot((x + 250) / 400, (z - 350) / 300);
    const shore = (lake - 1) * 340 + n * 7 + f * 1.6;
    blend(
      max(-50, shore * 0.268 + smooth(0, -80, shore) * f * 2),
      smooth(110, 0, shore),
    );
    const inlet = abs(x + 313 + sin(z * 0.036) * 10);
    blend(
      -5 + f,
      smooth(60, 19, inlet) * smooth(-40, -10, z) * smooth(146, 80, z),
    );
    pad(-320, -40, 30, 17, 1, 13);
    pad(-580, 50, 90, 43, 10, 45);
    pad(140, 60, 25, 25, 28, 38);
    pad(-851, -94, 74, 99, 23, 55);
    pad(-765, 0, 12, 584, 23, 35);
    pad(-300, -180, 110, 70, 75, 56);
    if (z >= -110 && z < -66)
      blend(
        75 * (1 - smooth(-110, -80, z)) + 2 * smooth(-110, -80, z),
        smooth(120, 96, abs(x + 300)) * smooth(-66, -80, z),
      );

    pad(5, -125, 14, 10, 75, 99);
    if (rampY !== undefined) blend(rampY, smooth(11, 4, d));
    for (const [u, v, y, r] of clearings)
      if (abs(x - u) < r + 15) blend(y, smooth(r + 13, r, hypot(x - u, z - v)));
    pad(-399, -292, 15, 15, 25, 25);
    // Cut the river last. Shallow fords preserve walking routes across the stream.
    if (z >= -650 && z <= 145) {
      const dist = abs(x - streamX(z)),
        ford = smooth(13, 4, d);
      const width = z < -190 ? 58 : 32;
      const bank = smooth(145, 108, z);
      blend(streamY(z) + 2.5 + f, smooth(width, 5, dist) * bank * (1 - ford));
      blend(streamY(z) - 2, smooth(5, 1, dist));
      blend(
        streamY(z) - 0.3 + 0.21 * max(0, dist - 2),
        ford * smooth(17, 7, dist) * bank,
      );
    }
    const edge = max(abs(x), abs(z));
    blend(
      178 + 42 * n + 25 * f + 13 * noise(x * 0.05, z * 0.05),
      smooth(1000, 1150, edge),
    );
    heights[j * 2048 + i] = round(((min(240, max(-50, h)) + 50) / 290) * 65535);
    if (!(i % 2 || j % 2)) {
      const k = ((j / 2) * 1024 + i / 2) * 4;
      let red = smooth(5, 1.8, d);
      for (const [u, v, , r] of clearings)
        red = max(red, smooth(r + 5, r - 3, hypot(x - u, z - v)));
      mask[k] = round(255 * red);
      if (zoneId) mask[k + (zoneId <= 2 ? 1 : zoneId <= 4 ? 2 : 3)] = 255;
    }
  }
}
for (const [name, width, channels, depth, data] of [
  ["heightmap", 2048, 1, 16, heights],
  ["splatmap", 1024, 4, 8, mask],
])
  writeFileSync(
    "src/assets/" + name + "_" + width + ".png",
    encode({ width, height: width, channels, depth, data }),
  );
