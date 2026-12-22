import { updateBog } from "./world/WorldPopulator";
import * as T from "three";
import { scene, clock } from "./kit";
import { creature, onFoot } from "./creatures";
import { group, model, shade, sweep, halo } from "./sculpt";
import { sin, cos, hypot, smooth, clamp, PI, height } from "./land";

// Small encounters live off the path. No markers or modal interactions.
function lookout(parent, x, y, z, offset) {
  const stump = group(parent, x, y, z);
  const guardian = creature(stump, "twig", 1.23, offset);
  guardian.range = 33;
  guardian.radius = 6;
  const light = halo(stump, 0, 1.22, 0.24, 0xc4fc61, 0.52);
  const limbs = [
    sweep(
      0x483924,
      [
        [0, -0.17, 0, 0.186],
        [-0.04, 0.47, 0, 0.148],
        [0, 0.89, 0, 0.109],
        [-0.055, 1.45, 0.01, 0.067],
        [0.08, 1.87, 0, 0.009],
      ],
      9,
      6,
    ),
  ];
  for (let i = 0; i < 4; i++) {
    let s = i % 2 ? 1 : -1,
      h = 0.8 + i * 0.18;
    limbs.push(
      sweep(
        0x51432a,
        [
          [0, h - 0.25, 0, 0.074],
          [s * 0.19, h, 0.05, 0.047],
          [s * 0.41, h + 0.07, 0.045, 0.02],
          [s * 0.51, h + 0.22, 0, 0.005],
        ],
        7,
        6,
      ),
    );
  }
  model(stump, limbs);
  let hidden = 0;
  const pos = new T.Vector3();
  return (dt, p, speed, t) => {
    stump.getWorldPosition(pos);
    const d = hypot(p.x - pos.x, p.z - pos.z);
    stump.visible = d < 65;
    if (!stump.visible) return;
    const u = (t + offset) % 22,
      climb = smooth(0, 3, u) * smooth(22, 19, u);
    hidden = clamp(
      hidden + dt * (d < 1.25 || (d < 5 && speed > 3) ? 2.6 : -0.61),
    );
    const angle = Math.atan2(p.x - pos.x, p.z - pos.z) + hidden * PI;
    guardian.root.position.set(
      sin(angle) * 0.171,
      0.64 + 0.49 * climb - 0.4 * hidden,
      cos(angle) * 0.171,
    );
    guardian.root.rotation.y = angle + 0.28 * sin(t * 0.75);
    guardian.pose(
      hidden > 0.14
        ? "Hide"
        : u < 3 || u > 19
          ? "Climb"
          : d < 5
            ? "Peek"
            : "Idle",
    );
    light.position.copy(guardian.root.position).y += 0.26;
    light.material.opacity = (0.17 + 0.09 * sin(t * 3)) * (1 - hidden);
  };
}
export function wayside(vale, web, forest) {
  const treeA = lookout(scene, 139.4,28,77.85, 5),
    treeB = lookout(forest, 4.3, 0, 4.94, 12);
  const steed = creature(vale, "night");
  const companion = creature(vale, "night", 0.84, 1.2);
  const rim = new T.PointLight(0x9bd1fe, 31, 11);
  rim.position.set(1.3, 3.6, -2.8);
  vale.add(rim);
  const shoots = [];
  for (let i = 0; i < 116; i++) {
    const x = sin(i * 2.4) * (3.75 + sin(i * 14) * 1.2),
      z = cos(i * 2.4) * (4.5 + sin(i * 32) * 1.1);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.047 + i,
        h = 0.43 + 0.18 * cos(i + k * 4);
      shoots.push(
        sweep(
          k % 2 ? 0x425c42 : 0x65816b,
          [
            [x, -0.14, z, 0.014],
            [x + 0.18 * cos(a), h * 0.72, z + 0.18 * sin(a), 0.044, 0.016],
            [x + 0.42 * cos(a), h, z + 0.42 * sin(a), 0.002],
          ],
          4,
          4,
        ),
      );
    }
    if (i % 4 === 0) {
      shoots.push(
        sweep(
          0x89bbb7,
          [
            [x, 0, z, 0.023],
            [x, 0.34, z, 0.012],
            [x + 0.046, 0.51, z, 0.053],
            [x + 0.051, 0.554, z, 0.007],
          ],
          4,
          5,
        ),
      );
      halo(vale, x + 0.046, 0.51, z, 0x95fbe1, 0.53);
    }
  }
  model(vale, shoots);
  shade(steed.root, 3.6, 5.2);
  shade(companion.root, 3.2, 4.7);
  const thread = new T.LineBasicMaterial({
    color: 0xd2dde2,
    transparent: true,
    opacity: 0.48,
  });
  const spiders = Array.from({ length: 5 }, (_, i) => {
    const a = creature(
      web,
      "spider",
      i === 0 ? 1.18 : 0.58 + i * 0.084,
      0.21 * i,
    );
    a.range = 54;
    a.radius = 7;
    const silk = new T.Line(
      new T.BufferGeometry().setFromPoints([
        new T.Vector3(),
        new T.Vector3(0, 1, 0),
      ]),
      thread,
    );
    web.add(silk);
    return { a, silk };
  });
  let retreat = 0;
  return (dt, p, speed) => {
    const t = clock.value;
    treeA(dt, p, speed, t);
    treeB(dt, p, speed, t);
    const d = hypot(p.x-600,p.z-450);
    updateBog(d);
    vale.visible = d < 108;
    if (vale.visible) {
      const dusk = Math.max(
        smooth(15, 18, p.hour) * smooth(22, 19, p.hour),
        smooth(4, 6, p.hour) * smooth(8, 6, p.hour),
      );
      const cross = t % 28 > 15 && t % 28 < 23;
      onFoot(
        steed,
        dt,
        cross ? 1.6 : -0.16,
        cross ? 1.25 : 0.65,
        0.41,
        d < 5
          ? "Listen"
          : t % 18 < 3
            ? "Spread"
            : t % 18 < 10
              ? "Graze"
              : "Idle",
        0.61,
      );
      companion.root.visible = dusk > 0.25;
      companion.root.position.set(2.05, 0, -2.9);
      companion.root.rotation.y = -1.27;
      companion.pose(d < 7 ? "Listen" : "Graze");
      rim.intensity = 17 + 25 * dusk;
    }
    if (!web.visible) return;
    retreat = clamp(
      retreat +
        dt * (hypot(p.x-880,p.z-104) < 5 && speed > 2 ? 1.56 : -0.25),
    );
    spiders.forEach(({ a, silk }, i) => {
      const u = t * (0.65 + i * 0.08) + i * 4.1,
        s = i % 2 ? 1 : -1;
      if (i < 2) {
        const y = 1.4 + 1.15 * (1 + sin(u)) + 0.19 * cos(u * 3);
        a.root.position.set(s * (2.9 + 0.16 * cos(u)), y, 3.4 + i);
        a.root.rotation.set(1.18, s * 0.42, 0.22 * sin(u));
        silk.position.copy(a.root.position);
        silk.scale.y = 9 - y;
        a.pose(cos(u) < 0 ? "Descend" : "Climb");
      } else {
        silk.visible = false;
        const x = s * (3.7 + sin(u) * 1.25 + retreat * 3.85),
          z = 3.6 + (i - 3) * 1.9 + cos(u) * 0.88;
        a.root.position.set(x, 0, z);
        a.root.rotation.y = Math.atan2(s * cos(u) * 1.25, -sin(u) * 0.88);
        a.pose("Crawl", 1 + retreat);
      }
    });
  };
}
