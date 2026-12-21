import * as T from "three";
import { cos, sin, PI, abs, smooth, clamp, hypot, tau } from "./land";
import {
  group,
  model,
  face,
  sweep,
  oval,
  line,
  halo,
  shade,
  wings,
} from "./sculpt";
const gold = 0xd5a457,
  cream = 0xffeed6,
  ink = 0x221f28,
  S = [-1, 1];
function unicorn(parent, foal) {
  const neck = group(parent, 0, 1.46, 0.58);
  const parts = [
    sweep(cream, [
      [0, -0.25, -0.1, 0.26, 0.27],
      [0, 0.14, 0.07, 0.265, 0.32],
      [0, 0.51, 0.19, 0.174, 0.225],
      [0, 0.79, 0.34, 0.135, 0.16],
      [0, 0.77, 0.46, 0.1, 0.1],
    ]),
    sweep(cream, [
      [0, 0.73, 0.225, 0.058],
      [0, 0.71, 0.396, 0.17, 0.184],
      [0, 0.67, 0.52, 0.159, 0.189],
      [0, 0.548, 0.707, 0.12, 0.114],
      [0, 0.465, 0.855, 0.091, 0.098],
      [0, 0.46, 0.89, 0.04, 0.068],
    ]),
    oval(0xcfb6b2, 0, 0.48, 0.847, 0.229, 0.183, 0.193, 0.1),
    oval(0xbd9592, 0, 0.422, 0.893, 0.179, 0.012, 0.1, 0.12),
  ];
  for (let s of S) {
    parts.push(
      oval(0x392d3b, s * 0.093, 0.516, 0.866, 0.04, 0.036, 0.069),
      oval(ink, s * 0.145, 0.721, 0.56, 0.047, 0.055, 0.082),
      oval(0xf5ffef, s * 0.169, 0.733, 0.57, 0.012, 0.016, 0.018),
      sweep(0xeee6dc, [
        [s * 0.076, 0.825, 0.363, 0.056, 0.083],
        [s * 0.098, 0.939, 0.344, 0.049, 0.063],
        [s * 0.125, 1.078, 0.381, 0.005],
      ]),
    );
  }
  // The two strands of the horn share a diminishing spiral.
  if (!foal)
    for (let s of S) {
      const curve = [];
      for (let i = 0; i <= 41; i++) {
        const f = i / 41,
          r = 0.029 * (1 - f);
        curve.push([
          s * cos(28 * f) * r,
          0.833 + f * 0.55,
          0.535 + 0.31 * f + s * r * sin(28 * f),
          0.034 * (1 - f) + 0.001,
        ]);
      }
      parts.push(sweep(s === 1 ? gold : 0xffe59e, curve, 48, 7));
    }
  for (let i = 0; i < 26; i++) {
    const f = i / 26;
    parts.push(
      sweep(
        [0xc9cfdf, 0xb6cace, 0xfff9ed, 0xdbdfdf][i % 4],
        [
          [0, 0.84 - 0.76 * f, 0.31 - 0.51 * f, 0.056],
          [-0.135, 0.72 - 0.76 * f, 0.17 - 0.51 * f, 0.071],
          [-0.24, 0.45 - 0.72 * f, 0.1 - 0.58 * f, 0.039],
          [-0.21 - 0.08 * sin(i), 0.23 - 0.83 * f, -0.07 - 0.56 * f, 0.001],
        ],
        8,
        5,
      ),
    );
  }
  model(neck, parts);
  return {
    neck,
    light: foal ? null : halo(neck, 0, 1.38, 0.845, 0xffdf82, 0.74),
  };
}
function centaur(parent, variant) {
  const torso = group(parent, 0, 1.47, 0.58);
  const skin = variant ? 0x975c40 : 0xb7835e,
    hair = variant ? 0x241817 : 0x452c22;
  const parts = [
    sweep(skin, [
      [0, -0.21, 0, 0.37, 0.3],
      [0, 0.19, 0.015, 0.209, 0.16],
      [0, 0.47, 0.015, 0.244, 0.178],
      [0, 0.68, 0, 0.342, 0.197],
      [0, 0.78, 0, 0.284, 0.14],
      [0, 0.88, 0, 0.093, 0.095],
      [0, 0.955, 0, 0.079, 0.078],
    ]),
    sweep(0x523529, [
      [0, 0.087, 0, 0.284, 0.222],
      [0, 0.177, 0, 0.245, 0.196],
      [0, 0.268, 0, 0.231, 0.174],
    ]),
    line(0x594137, [-0.272, 0.76, 0.138], [0.19, 0.24, 0.186], 0.082, 0.055),
    oval(gold, 0, 0.184, 0.2, 0.126, 0.122, 0.05),
  ];
  face(parts, 1.061, skin, hair, 1.17);
  for (let j = 0; j < 15; j++) {
    let f = (j / 14) * PI;
    parts.push(
      sweep(
        hair,
        [
          [0.117 * cos(f), 1.11, -0.11 * sin(f), 0.054],
          [0.161 * cos(f), 0.9, -0.165 * sin(f), 0.041],
          [0.23 * cos(f), 0.61 - 0.08 * sin(j), -0.32 * sin(f) - 0.015, 0.007],
        ],
        6,
        5,
      ),
    );
  }
  for (let s of S) {
    const raised = s === -1 && variant;
    parts.push(
      sweep(skin, [
        [s * 0.203, 0.715, 0, 0.113],
        [s * 0.333, 0.693, 0.024, 0.123],
        [s * 0.396, 0.535, 0.043, 0.104],
        [s * 0.414, 0.374, 0.095, 0.077],
        [s * 0.399, 0.332, 0.181, 0.083],
        [s * 0.344, raised ? 0.635 : 0.208, 0.395, 0.048],
      ]),
      oval(skin, s * 0.34, raised ? 0.65 : 0.189, 0.454, 0.117, 0.131, 0.18),
      line(gold, [s * 0.395, 0.575, 0.036], [s * 0.398, 0.533, 0.049], 0.11),
      line(
        0x4f3022,
        [s * 0.38, raised ? 0.48 : 0.287, 0.292],
        [s * 0.347, raised ? 0.6 : 0.223, 0.378],
        0.078,
        0.063,
      ),
    );
  }
  if (variant) {
    parts.push(
      sweep(0xc89546, [
        [-0.332, 0.217, 0.461, 0.012],
        [-0.34, 0.528, 0.456, 0.029],
        [-0.35, 0.948, 0.453, 0.019],
        [-0.323, 1.079, 0.462, 0.015],
      ]),
    );
    const ring = new T.TorusGeometry(0.132, 0.009, 6, 30);
    parts.push([ring, gold, -0.33, 1.145, 0.46, 1, 1, 1]);
    halo(torso, -0.33, 1.15, 0.465, 0x72fff2, 0.71);
  }
  model(torso, parts);
  return { neck: torso };
}
function eagle(parent) {
  const neck = group(parent, 0, 1.45, 0.535),
    feathers = [];
  feathers.push(
    sweep(0x98806b, [
      [0, -0.21, 0, 0.287],
      [0, 0.17, 0.09, 0.39, 0.345],
      [0, 0.454, 0.21, 0.3],
      [0, 0.76, 0.34, 0.18],
    ]),
    oval(0xf5e7cd, 0, 0.776, 0.435, 0.495, 0.497, 0.58),
    sweep(
      0xb37e39,
      [
        [0, 0.746, 0.585, 0.133],
        [0, 0.716, 0.792, 0.104],
        [0, 0.655, 0.912, 0.066],
        [0, 0.536, 0.908, 0.013],
      ],
      12,
    ),
  );
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 15; j++) {
      let a = (j * tau) / 15 + 0.13 * k,
        r = 0.266 + 0.032 * k,
        y = 0.76 - k * 0.136,
        z = 0.398 - 0.07 * k;
      feathers.push(
        sweep(
          [0xfff5dc, 0xe2d4b8, 0xbaac92, 0x89786c][k],
          [
            [0.16 * sin(a), y, z + 0.15 * cos(a), 0.067],
            [r * sin(a), y - 0.14, z + r * cos(a), 0.088],
            [
              1.17 * r * sin(a),
              y - 0.304,
              z + 1.21 * r * cos(a) - 0.075,
              0.003,
            ],
          ],
          5,
          6,
        ),
      );
    }
  for (let s of S) {
    feathers.push(
      oval(gold, s * 0.177, 0.806, 0.596, 0.133, 0.099, 0.116),
      oval(ink, s * 0.212, 0.81, 0.63, 0.049, 0.072, 0.082),
      line(
        0xe4d8b8,
        [s * 0.238, 0.908, 0.409],
        [s * 0.153, 0.841, 0.678],
        0.057,
        0.039,
      ),
    );
  }
  model(neck, feathers);
  return {
    neck,
    flap: wings(group(parent, 0, 1.582, 0.32), 3.35, 0x886b55, 0x403734),
  };
}
export function steed(parent, type, variant = false) {
  const hip = type === "hippogriff",
    man = type === "centaur",
    foal = type === "foal";
  const coat = man
    ? variant
      ? 0x714530
      : 0x472f28
    : hip
      ? 0x74685e
      : foal
        ? 0xd2aa6a
        : 0xf3ece3;
  const root = group(parent),
    body = group(root);
  root.scale.setScalar(foal ? 0.657 : hip ? 1.28 : man ? 1.09 : 1.01);
  const tail = group(body, 0, 1.49, -0.886),
    hairs = [];
  for (let i = 0; i < 14; i++) {
    const f = (i * tau) / 14,
      x = sin(f) * 0.1,
      z = 0.093 * cos(f);
    hairs.push(
      sweep(
        man
          ? 0x201719
          : hip
            ? 0x393230
            : foal
              ? 0xf7cf97
              : i % 2
                ? 0xe4e9f2
                : 0xc4c2cb,
        [
          [x * 0.48, 0, z, 0.044],
          [x, -0.18, z - 0.164, 0.054],
          [x, -0.675, z - 0.26, 0.048],
          [x * 1.3, -1.2 + sin(i) * 0.082, z - 0.414, 0.002],
        ],
        9,
        5,
      ),
    );
  }
  model(tail, hairs);
  model(body, [
    sweep(
      coat,
      [
        [0, 1.352, -0.995, 0.042],
        [0, 1.357, -0.858, 0.314, 0.293],
        [0, 1.309, -0.603, 0.406, 0.4],
        [0, 1.29, -0.266, 0.347, 0.34],
        [0, 1.261, 0.124, 0.406, 0.414],
        [0, 1.303, 0.467, 0.39, 0.452],
        [0, 1.302, 0.69, 0.336, 0.37],
        [0, 1.307, 0.869, 0.083, 0.103],
      ],
      23,
      16,
    ),
  ]);
  const { neck, flap, light } = hip
    ? eagle(body)
    : man
      ? centaur(body, variant)
      : unicorn(body, foal);
  const legs = [];
  for (let front of [true, false])
    for (let s of S) {
      const thigh = group(body, s * 0.228, 1.34, front ? 0.573 : -0.626);
      const shin = group(thigh, 0, -0.67, front ? -0.033 : -0.159);
      const claw = front && hip;
      model(thigh, [
        sweep(
          coat,
          [
            [0, 0.219, 0, 0.074],
            [0, 0.044, 0, 0.181, 0.243],
            [0, -0.218, front ? -0.013 : 0.091, 0.157, 0.178],
            [0, -0.454, front ? -0.016 : -0.034, 0.104, 0.119],
            [0, -0.69, shin.position.z, 0.074, 0.079],
          ],
          12,
        ),
      ]);
      let lower = [
        sweep(claw ? 0xad8442 : coat, [
          [0, 0.04, 0, 0.081],
          [0, -0.153, 0.017, 0.061],
          [0, -0.39, 0.064, 0.052],
          [0, -0.49, 0.077, 0.074],
          [0, -0.57, 0.115, 0.061],
        ]),
      ];
      if (claw)
        for (let k = -1; k <= 1; k++)
          lower.push(
            sweep(0x71471f, [
              [0, -0.545, 0.091, 0.042],
              [k * 0.081, -0.572, 0.213, 0.033],
              [k * 0.115, -0.662, 0.279, 0.005],
            ]),
          );
      else
        lower.push([
          0.72,
          man ? 0x2a2324 : 0x584c4c,
          0,
          -0.607,
          0.139,
          0.168,
          0.128,
          0.198,
        ]);
      model(shin, lower);
      legs.push({ thigh, shin, front, s });
    }
  const shadow = shade(root, 3.9, 6.2);
  return {
    root,
    neck,
    pose(t, walk, bow, air = 0) {
      body.position.y = air + 0.016 * sin(t * 1.8) + walk * 0.022 * sin(t * 9);
      shadow.material.opacity = 1 / (1 + air * 0.49);
      neck.rotation.x =
        (man ? 0.07 : 0.029) * sin(t * 0.92) + bow * (man ? 0.18 : 1.28);
      tail.rotation.z = 0.115 * sin(t * 1.62) + 0.11 * sin(t * 0.88);
      tail.rotation.x = 0.33 * smooth(0, 2, air);
      if (light) light.material.opacity = 0.51 + 0.3 * sin(t * 3) + bow * 0.3;
      const loft = smooth(0, 1.3, air);
      if (flap) flap(t * 4.15, 0.038 + loft * 0.94, 1 - loft);
      for (let { thigh, shin, s, front } of legs) {
        const a = t * 4.7 + (s === 1 ? PI : 0) + (front ? 0 : 1.46);
        thigh.rotation.x = walk * 0.28 * sin(a) + loft * (front ? -0.57 : 0.66);
        shin.rotation.x =
          (front ? 1 : -1) *
          (walk * Math.max(0, cos(a)) * 0.49 + loft * (front ? 1.86 : 0.66));
      }
    },
  };
}
