import { light } from "./light";
import { solidAt } from "./solids";
import { falling } from "./world/Falling";
import { sky, yearly } from "./season";
import { loadPeople } from "./students";
import { speak } from "./voices";
import { ghosts } from "./Ghosts";
import { walk } from "./world/VillageLand";
import {approved,houses,houseColors} from "./world/approved";
import * as T from "three";
import { scene, camera, clock, hit, plain, glowTexture, paint } from "./kit";
import {
  range,
  rand,
  cos,
  sin,
  PI,
  tau,
  hypot,
  pick,
  ground,
  height,
  clamp,
  abs,
  min,
  max,
} from "./land";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
// Bake the rigid parts of each articulated model into a single vertex-coloured mesh.
const fabric = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
const spirit = new T.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.55,
  color: 0xa7f8ff,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
// Elliptical cross-sections give the robe a flared hem and the face a jaw and brow.
export function profile(rings, pleats = 0) {
  const p = [],
    uv = [],
    idx = [],
    n = 20;
  rings.forEach(([y, w, d, z = 0], i) => {
    for (let j = 0; j <= n; j++) {
      const a = (tau * j) / n,
        k = i * (n + 1) + j,
        f = 1 + pleats * cos(8 * a) * (1 - i / rings.length);
      p.push(w * sin(a) * f, y, z + d * cos(a) * f);
      uv.push(j / n, i / rings.length);
      if (i && j) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function model(parent, parts, material = fabric) {
  const geos = parts.map(([shape, c, x, y, z, w, h, d, rx = 0, rz = 0]) => {
    let g = shape.isBufferGeometry
      ? shape
      : shape === "box"
        ? new T.BoxGeometry()
        : shape === "oval"
          ? new T.SphereGeometry(0.5, 10, 8)
          : new T.CylinderGeometry(shape * 0.5, 0.5, 1, 9);
    g.scale(w, h, d);
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const rgb = new T.Color(c),
      cols = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      cols.push(rgb.r, rgb.g, rgb.b);
    g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    return g;
  });
  const o = new T.Mesh(mergeGeometries(geos), material);
  parent.add(o);
  return o;
}
const shadow = new T.MeshBasicMaterial({
  map: glowTexture(),
  transparent: true,
  color: 0,
  opacity: 0.84,
  depthWrite: false,
});
const disc = new T.PlaneGeometry(2.35, 1.48);
export function human(i, style = {}) {
  let ghost = i === 0,
    prof = i % 9 === 1;
  const group = new T.Group();
  const hair = style.hair ?? pick([0x562f24, 0x2c2020, 0x9e653e, 0x3e2b21, 0xb48a57]),
    skin = style.skin ?? pick([0xdb9d77, 0x935937, 0xffc29b, 0xc38764]);
  const robe = style.robe ?? (ghost ? 0xb3f1ff : prof ? 0x403552 : 0x191b26),
    scarf = houseColors[houses.indexOf(style.house)] ?? (ghost ? 0xffffff : pick([0xa87628, 0x822323, 0x263969, 0x25504b]));
  const m = ghost ? spirit : fabric;
  model(
    group,
    [
      [
        profile(
          [
            [0.115, 0.312, 0.25, -0.034],
            [0.46, 0.233, 0.177],
            [0.92, 0.158, 0.12],
            [1.18, 0.181, 0.133],
            [1.32, 0.204, 0.113],
            [1.378, 0.081, 0.083],
          ],
          0.079,
        ),
        robe,
        0,
        0,
        0,
        1,
        1,
        1,
      ],
      [1, skin, 0, 1.406, 0, 0.116, 0.147, 0.123],
      [
        profile([
          [1.43, 0.034, 0.05, 0.053],
          [1.462, 0.075, 0.08, 0.021],
          [1.518, 0.099, 0.091, 0.018],
          [1.547, 0.103, 0.094, 0.011],
          [1.59, 0.097, 0.105, 0.009],
          [1.637, 0.093, 0.101],
          [1.682, 0.061, 0.073],
          [1.7, 0.018, 0.022],
        ]),
        skin,
        0,
        0,
        0,
        1,
        1,
        1,
      ],
      ["oval", hair, 0, 1.65, -0.014, 0.233, 0.174, 0.255],
      ["oval", hair, 0, 1.576, -0.072, 0.218, 0.225, 0.14],
      ["oval", hair, 0.044, 1.642, 0.074, 0.148, 0.071, 0.091, 0, -0.38],
      ["oval", hair, -0.058, 1.638, 0.083, 0.117, 0.056, 0.061, 0, 0.42],
      ["oval", skin, 0, 1.523, 0.109, 0.028, 0.049, 0.039, 0.18],
      ["oval", 0x894f43, 0, 1.483, 0.104, 0.052, 0.008, 0.012],
      ...[-1, 1].flatMap((s) => [
        ["oval", skin, s * 0.101, 1.532, 0, 0.024, 0.055, 0.032],
        ["oval", hair, s * 0.093, 1.589, -0.007, 0.041, 0.142, 0.118],
        [
          "oval",
          0xe3cfb6,
          s * 0.043,
          1.55,
          0.1,
          0.041,
          0.013,
          0.011,
          0,
          s * 0.09,
        ],
        ["oval", style.eyes ?? 0x392720, s * 0.042, 1.551, 0.106, 0.014, 0.014, 0.007],
        [
          "oval",
          hair,
          s * 0.046,
          1.568,
          0.102,
          0.047,
          0.008,
          0.01,
          0,
          -s * 0.08,
        ],
        [
          "box",
          0xe8d5ab,
          s * 0.042,
          1.322,
          0.108,
          0.05,
          0.123,
          0.018,
          0,
          -s * 0.37,
        ],
        [
          "box",
          0x423a3c,
          s * 0.04,
          0.725,
          0.162,
          0.02,
          1.12,
          0.014,
          0.109,
          s * 0.035,
        ],
      ]),
      [1.14, scarf, 0, 1.38, 0, 0.303, 0.073, 0.278],
      ["box", scarf, 0.105, 1.16, 0.132, 0.087, 0.404, 0.024, 0, 0.09],
      ...[0, 1, 2].map((j) => [
        "box",
        0xd7ab5b,
        0.12 - j * 0.003,
        0.996 + j * 0.03,
        0.146,
        0.087,
        0.012,
        0.007,
        0,
        0.09,
      ]),
      ["oval", 0xdebf71, -0.12, 1.21, 0.105, 0.05, 0.07, 0.031],
      ...(prof
        ? [
            [0.035, robe, 0, 1.871, 0, 0.33, 0.364, 0.33, 0, -0.19],
            [1, robe, 0, 1.702, 0, 0.49, 0.026, 0.52],
          ]
        : (style.longHair ?? (i % 3 === 0))
          ? [["oval", hair, 0, 1.478, -0.089, 0.23, 0.387, 0.15]]
          : []),
    ],
    m,
  );
  const limbs = [];
  for (let s of [-1, 1]) {
    let arm = model(
      group,
      [
        [0.73, robe, 0, -0.24, 0, 0.172, 0.5, 0.177],
        ["oval", skin, 0, -0.52, 0, 0.09, 0.146, 0.113],
      ],
      m,
    );
    arm.position.set(s * 0.186, 1.31, 0);
    arm.rotation.z = s * 0.15;
    const leg = model(
      group,
      [
        [0.91, 0x1b1821, 0, -0.239, 0, 0.133, 0.48, 0.145],
        ["oval", 0x241916, 0, -0.485, 0.048, 0.137, 0.137, 0.247],
      ],
      m,
    );
    leg.position.set(s * 0.128, 0.56, 0);
    limbs.push({ arm, leg, s });
  }
  const book = model(group, [
    ["box", 0x773d2b, 0, 0, 0, 0.338, 0.043, 0.237, -0.18],
    ["box", 0xe9d6ae, 0, 0.019, 0, 0.326, 0.028, 0.225, -0.18],
    ["box", 0x795432, 0, 0.036, 0, 0.011, 0.013, 0.22, -0.18],
  ]);
  book.position.set(0, 1.098, 0.405);
  if(style.glasses)for(const side of [-1,1]){
    const lens=new T.Mesh(new T.TorusGeometry(.034,.003,6,24),new T.MeshStandardMaterial({color:0xa67b44,metalness:.55}));
    lens.position.set(side*.04,1.55,.119);
    group.add(lens);
  }
  function pose(moving,gathering,stride,t,swing=.4) {
    book.visible = gathering && !ghost;
    for (let { arm, leg, s } of limbs) {
      leg.rotation.x = moving ? s * swing * sin(stride) : 0;
      arm.rotation.x = moving ? -leg.rotation.x : gathering ? -1.1 : .18 * sin(t + i + s);
    }
  }
  return {group,ghost,prof,pose};
}
// Spread rig construction across frames when a whole class comes into view.
const arrivals = [];
function admitStudent() {
  for (const attach of arrivals.splice(0,3)) attach();
  if (arrivals.length) requestAnimationFrame(admitStudent);
}
function person(i) {
  // The first place belongs to the ghosts now, but its share of chance is still drawn.
  if (i === 0) { for (let k = 0; k < 7; k++) rand(); return ghosts(); }
  const style = approved(i%9===1 ? "professor" : "student", i);
  const prof = i % 9 === 1;
  const group = new T.Group();
  let student, requested = false, retry = 0;
  scene.add(group);
  const foot = new T.Mesh(disc, shadow);
  foot.rotation.x = -PI / 2;
  foot.position.y = 0.1;
  group.add(foot);
  foot.layers.enable(1);
  if(style){
    group.rotation.x=style.posture*PI/180;
  }
  const village = i > 32;
  const routes = village
    ? [walk("High Street", 0.1, 0.95, 1.4), walk("High Street", 0.2, 0.9, -1.2), walk("Tower Wynd", 0.05, 0.98, -0.5), walk("Bridge Street", 0, 0.98, -0.8)][i % 4]
    : i > 22
      ? [
          [-120, 47],
          [-71, 48],
          [-47, 47],
          [-16, 46],
          [-4, 55],
          [40, 55],
          [113, 55],
          [238, 55],
        ].slice(0, i % 2 ? 8 : 4)
      : [
          // Between the Great Hall and the court, by the front doors.
          [-22, 15],
          [-43, 15],
          [-59, 15],
          [-59, 20],
          [-59, 36],
          [-59, 47],
          [-39, 48],
          [-24, 48],
        ];
  if (!village) for(const point of routes){point[0]-=241;point[1]-=180}
  let j = i % routes.length,
    dir = 1,
    // Those by the door of the Great Hall begin strung out along its aisle.
    x = routes[j][0] + (j === 1 && !village ? (i % 10) * 2 : 0),
    z = routes[j][1],
    dx = range(-1.23, 1.23) * (village ? 0.4 : 1),
    dz = range(-1.21, 1.21) * (village ? 0.4 : 1),
    rest = range(0, 8);
  // Teachers do not hurry.
  const pace = range(0.92, 1.49) * (prof ? 0.65 : 1);
  // Now and then somebody has lost track of the time.
  let late = false, called = false;
  return (dt, p, t) => {
    let morning =
      (p.hour > 7.8 && p.hour < 11.8) || (p.hour > 13.2 && p.hour < 16.5);
    // They come together in the Great Hall, before the staff table, and go there by the doors.
    if (!village && i < 23 && morning && j > 0) { dir = -1; rest = min(rest, 0); }
    let gathering = !village && i < 23 && morning && j === 0;
    let [X, Z] = gathering
      ? [-237 - Math.floor(i / 4) * 1.7, -165 + ((i % 4) - 1.5) * 0.73]
      : routes[j];
    let dist = hypot(X - x, Z - z),
      moving = rest <= 0 && dist > 0.16;
    if (moving) {
      let step = min(dt * (late ? 3.5 : pace), dist);
      x += ((X - x) * step) / dist;
      z += ((Z - z) * step) / dist;
      group.rotation.y = Math.atan2(X - x, Z - z);
      // Each keeps a little to one side of the way, unless a post or a wall stands there.
      const u = x + dx + ((X - x) / dist) * 0.5, v = z + dz + ((Z - z) / dist) * 0.5, y = group.position.y;
      if (group.visible && (solidAt(u, y, v) || hit(u, y + 1.72, v, 0.2) || solidAt(x + dx, y, z + dz) || hit(x + dx, y + 1.72, z + dz, 0.2))) { const k = Math.exp(-dt * 3.5); dx *= k; dz *= k; }
    } else if (rest > 0) rest -= dt;
    else if (gathering) group.rotation.y = prof ? -PI / 2 : PI / 2;
    else {
      if (j === 0) dir = 1;
      if (j === routes.length - 1) dir = -1;
      j += dir;
      // Villagers walk on past most corners, and stop now and then.
      rest = village && j % 5 ? 0 : range(1, 9);
      const bell = !village && [8.9, 13.1].some((h) => abs(p.hour - h) < 0.45);
      late = !prof && !village && (t * 7.3 + i * 0.618) % 1 < (bell ? 0.7 : 0.16); called = false;
      if (late) rest = 0;
    }
    const distance = hypot(x - p.x, z - p.z);
    if (!requested && distance < 180 && t >= retry) {
      requested = true;
      loadPeople().then(create => {
        if (!arrivals.length) requestAnimationFrame(admitStudent);
        arrivals.push(() => {
          const number = i - 2 - Math.floor((i - 1) / 9);
          student = create(prof ? (i - 1) / 9 : number, style, prof);
          // Half of them have an armful of books, and a few cannot put theirs down.
          student.habit = prof ? "books" : ["books", null, "read", "books", null][number % 5] ?? null;
          group.add(student.actor);
          student.actor.traverse((o) => o.layers.enable(1));
        });
      }).catch(error => {
        requested = false;
        retry = t + 8;
        console.warn("Student model unavailable", error);
      });
    }
    group.visible = !!student && distance < (light ? 75 : 115) &&
      ((p.hour > 5.7 && p.hour < 21.5) || i % 6 === 0);
    if (!group.visible) return;
    group.position.set(
      x + dx,
      ground(x + dx, z + dz) +
        0.004,
      z + dz,
    );
    if (moving && late && !called && distance < 13) { called = true; speak("boy", "chat", { x: x + dx, y: group.position.y + 1.5, z: z + dz }, 1, i % 2 ? 4 : 5); }
    // Whoever has no books to hold tries the charm with a proper lunge of the wand arm. Those with empty hands fold their arms while they wait.
    const charm = gathering && !moving && !prof && !student.habit && (t + i * 7.7) % 18 < 1.95, waits = !moving && !gathering && !student.habit && (t + i * 5) % 31 < 14;
    student.pose(dt, moving, gathering, t, late && moving ? 3.5 : pace, late && moving ? "Run" : prof && moving ? "Formal" : prof && gathering && t % 15 < 9 ? "Talk" : charm ? "Cast" : waits ? "Fold" : undefined);
  };
}
function bird(i) {
  const group = new T.Group();
  scene.add(group);
  const color = 0x272638;
  model(group, [
    ["oval", color, 0, 0, 0, 0.21, 0.17, 0.62],
    ["oval", color, 0, 0.055, 0.24, 0.158, 0.15, 0.216],
  ]);
  let wings = [-1, 1].map((s) =>
    model(group, [
      ["oval", color, s * 0.243, 0.04, 0, 0.62, 0.058, 0.31, 0, s * 0.16],
      [
        "oval",
        color,
        s * 0.595,
        0.032,
        -0.111,
        0.52,
        0.045,
        0.206,
        0,
        -s * 0.19,
      ],
    ]),
  );
  const a = i * 0.32,
    r = range(27, 55);
  return (t) => {
    let f = a + t * 0.22;
    group.position.set(
      -206 + cos(f) * r,
      93 + sin(a * 6) * 6 + sin(f * 2) * 4,
      -75 + sin(f) * r * 0.65,
    );
    group.rotation.y = -f;
    group.rotation.z = 0.23;
    wings[0].rotation.z = sin(t * 6 + i) * max(0, sin(t * 0.81 + i)) * 0.68;
    wings[1].rotation.z = -wings[0].rotation.z;
  };
}
function creature(i) {
  const group = new T.Group();
  scene.add(group);
  let fish = i > 5;
  if (fish) {
    model(group, [
      ["oval", 0x6e977e, 0, 0, 0, 0.28, 0.42, 1.35],
      [0.07, 0x62846c, 0, 0, -0.65, 0.085, 0.51, 0.52, -PI / 2],
      ["oval", 0x1c2b36, 0, 0.06, 0.415, 0.209, 0.082, 0.08],
    ]);
  } else {
    model(
      group,
      [
        ["oval", 0x9cdddf, 0, 1, 0, 0.56, 0.75, 1.36],
        [0.62, 0x9cdddf, 0, 1.47, 0.54, 0.43, 1.07, 0.5, 0.33],
        ["oval", 0xffffff, 0, 1.96, 0.97, 0.43, 0.42, 0.73],
        ...[-1, 1].flatMap((s) => [
          [
            0.02,
            0xbdf4e8,
            s * 0.19,
            2.31,
            0.83,
            0.125,
            0.78,
            0.117,
            -0.32,
            -s * 0.47,
          ],
          [
            0.04,
            0xbdf4e8,
            s * 0.32,
            2.38,
            0.85,
            0.098,
            0.51,
            0.08,
            0.23,
            s * 0.2,
          ],
          [
            "oval",
            0xf4f8e8,
            s * 0.24,
            2.11,
            0.79,
            0.13,
            0.42,
            0.17,
            0,
            -s * 0.79,
          ],
        ]),
      ],
      spirit,
    );
  }
  const legs = [];
  if (!fish)
    for (let a of [-1, 1])
      for (let b of [-1, 1]) {
        let leg = model(
          group,
          [[1.77, 0x81faff, 0, -0.46, 0, 0.074, 1, 0.082]],
          spirit,
        );
        leg.position.set(0.178 * a, 1, b * 0.38);
        legs.push(leg);
      }
  return (t) => {
    const a = t * (fish ? 0.38 : 0.105) + i,
      r = fish ? 9 + i * 0.33 : 5 + i * 1.26;
    let x = (fish ? -250 : 490) + r * cos(a),
      z = (fish ? 352 : -245) + r * sin(a) * 0.77;
    group.position.set(x, fish ? -6 + 2 * sin(t + i) : height(x, z), z);
    group.rotation.y = -a;
    group.visible =
      camera.position.distanceToSquared(group.position) < 125 ** 2;
    legs.forEach(
      (l, k) =>
        (l.rotation.x = cos(t * 4 + i) * (k === 0 || k === 3 ? 0.31 : -0.31)),
    );
  };
}
function particles(n, size, color) {
  const g = new T.BufferGeometry(),
    v = new Float32Array(n * 3);
  for (let i = 0; i < v.length; i += 3) {
    v[i] = range(-23, 23);
    v[i + 1] = range(-14, 14);
    v[i + 2] = range(-23, 23);
  }
  g.setAttribute("position", new T.BufferAttribute(v, 3));
  const o = new T.Points(
    g,
    new T.PointsMaterial({
      size,
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      map: glowTexture(),
      depthWrite: false,
    }),
  );
  scene.add(o);
  return o;
}
export function life() {
  const residents = Array.from({ length: 45 }, (_, i) => person(i));
  const fauna = [
    ...Array.from({ length: 15 }, (_, i) => bird(i)),
    ...Array.from({ length: 22 }, (_, i) => creature(i + 6)),
  ];
  const sparks = particles(240, 0.18, 0xffc661), weather = falling();
  return (dt, p) => {
    let t = clock.value;
    residents.forEach((move) => move(dt, p, t));
    fauna.forEach((move) => move(t));
    weather(dt, p);
    // Motes and midges, on warm dry evenings.
    sparks.visible = sky.fall < 0.1 && yearly.value.x < 0.5;
    if (sparks.visible) {
      sparks.position.copy(camera.position);
      const v = sparks.geometry.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const y = v.getY(i) + dt * (0.31 + 0.41 * sin(t + i));
        v.setY(i, y < -14 ? 14 : y > 14 ? -14 : y);
      }
      v.needsUpdate = true;
    }
  };
}
