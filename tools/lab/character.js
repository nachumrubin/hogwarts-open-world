import sleeves from "./sleeves.json";
import { handRig, refineHands, writeWeights } from "./hands";
import * as T from "three";

const { sin, cos, abs, PI } = Math;
const smooth = T.MathUtils.smoothstep;
const profiles = {
  // Shoulder, elbow, wrist, neck, hip, knee, ankle. Measurements in
  // thousandths of the source mesh height (uniform units for fitted students).
  skirt: {
    shoulder: [99, 886, -19],
    elbow: [186, 754, -14],
    wrist: [274, 620, 34],
    neck: 965,
    hip: 528,
    knee: 298,
    ankle: 55,
    leg: 58,
    z: -12,
    hem: 395,
    waist: 610,
  },
  pants: {
    shoulder: [110, 893, -14],
    elbow: [208, 760, -6],
    wrist: [304, 646, 50],
    neck: 975,
    hip: 546,
    knee: 301,
    ankle: 55,
    leg: 68,
    z: -16,
  },
  waistcoat: {
    shoulder: [101, 790, -30],
    elbow: [257, 777, -33],
    wrist: [390, 783, -30],
    neck: 849,
    hip: 512,
    knee: 287,
    ankle: 55,
    leg: 63,
    z: -33,
  },
  tartan: {
    shoulder: [91, 721, -9],
    elbow: [223, 707, -9],
    wrist: [353, 706, 0],
    neck: 770,
    hip: 471,
    knee: 264,
    ankle: 50,
    leg: 54,
    z: 0,
    hem: 105,
    waist: 541,
  },
  lady: {
    shoulder: [98, 775, 0],
    elbow: [130, 633, 0],
    wrist: [175, 522, 46],
    neck: 834,
    hip: 512,
    hem: 0,
    waist: 610,
    ghost: true,
  },
  wizard: {
    shoulder: [118, 792, -31],
    elbow: [164, 649, -32],
    wrist: [169, 520, 5],
    neck: 859,
    hip: 510,
    hem: 0,
    waist: 620,
    ghost: true,
  },
};
const baseFits = {
  a: [756, -15, 373, 811, 44],
  b: [795, -34, 391, 849, 88],
  c: [790, -21, 348, 841, 86],
  d: [766, -19, 366, 824, 75],
};
function profile(credit, p) {
  if (!credit.student) return profiles[credit.rig];
  if (p.outfit === "Pleated skirt") return profiles.skirt;
  if (p.outfit === "Trousers") return profiles.pants;
  const [y, z, x, neck, leg] = baseFits[credit.student];
  return {
    shoulder: [91, y, z],
    elbow: [(91 + x) / 2, y, z],
    wrist: [x, y, z],
    neck,
    hip: 483,
    knee: 274,
    ankle: 47,
    leg,
    z,
  };
}

// These two scans have welded contact points between the right cuff,
// fingertips and robe. Separate the seams on the posed copy only. Ranges
// are pairs of vertex offsets, stitch contains the interior triangle caps.
function releaseSleeve(g, unit, kind) {
  const { ranges, stitch } = sleeves[kind],
    pos = g.attributes.position;
  const sleeve = new Uint8Array(pos.count);
  for (let i = 0; i < ranges.length; i += 2)
    sleeve.fill(1, ranges[i], ranges[i + 1]);
  const idx = g.index.array,
    triangles = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2];
    if (
      (sleeve[a] !== sleeve[b] || sleeve[a] !== sleeve[c]) &&
      pos.getY(a) + pos.getY(b) + pos.getY(c) < 3 * 612 * unit
    )
      continue;
    triangles.push(a, b, c);
  }
  triangles.push(...stitch);
  g.setIndex(triangles);
  return sleeve;
}

// All pieces bind in the same local space so a cuff and the wrist inside
// it get the same transformation, even when exported as separate meshes.
export function rigCharacter(subject, credit, p, owned, wand) {
  const f = profile(credit, p);
  const fitted = f === profiles.skirt || f === profiles.pants;
  const unit = fitted ? subject.children[0].scale.y : credit.height / 1000;
  const meshes = [];
  subject.updateMatrixWorld(true);
  subject.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  const bones = [],
    index = {},
    points = {};
  function joint(name, parent, x, y, z) {
    const b = new T.Bone();
    b.name = name;
    points[name] = new T.Vector3(x, y, z).multiplyScalar(unit);
    b.position.copy(points[name]);
    if (parent) b.position.sub(points[parent]);
    index[name] = bones.length;
    bones.push(b);
    if (parent) bones[index[parent]].add(b);
  }
  const { shoulder, elbow, wrist, neck, hip, knee, ankle, leg, z, waist } = f;
  const hands = {};
  joint("Pelvis", null, 0, hip, 0);
  joint("Spine", "Pelvis", 0, hip + 46, 0);
  joint("Chest", "Spine", 0, hip + (shoulder[1] - hip) * 0.56, 0);
  joint("Neck", "Chest", 0, neck - 24, shoulder[2]);
  joint("Skull", "Neck", 0, neck + 12, shoulder[2]);
  if (fitted && p.tie) joint("Tie", "Chest", 0, neck - 28, 47);
  for (const s of [-1, 1]) {
    const side = s > 0 ? "L" : "R";
    let parent = "Chest";
    for (const [key, [x, y, d]] of [
      ["Arm", shoulder],
      ["Elbow", elbow],
      ["Wrist", wrist],
    ]) {
      joint(key + side, parent, s * x, y, d);
      parent = key + side;
    }
    hands[side] = handRig(credit, f, fitted, s, joint);
    if (!f.ghost) {
      joint("Thigh" + side, "Pelvis", s * leg, hip, z);
      joint("Knee" + side, "Thigh" + side, s * leg, knee, z);
      joint("Ankle" + side, "Knee" + side, s * leg, ankle, z);
    }
    if (waist) joint("Drape" + side, "Pelvis", s * 52, waist, 0);
  }
  subject.clear();
  subject.add(bones[0]);
  subject.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(bones);
  hands.R.equip(bones[index.WristR], wand, unit);
  for (const mesh of meshes) {
    const g = owned.has(mesh.geometry) ? mesh.geometry : mesh.geometry.clone();
    owned.add(g);
    g.applyMatrix4(mesh.matrixWorld);
    refineHands(g, unit, f, fitted, mesh.name);
    const pos = g.attributes.position;
    const sleeve = f.ghost ? releaseSleeve(g, unit, credit.rig) : null;
    const influences = [],
      fingerVertices = new Set();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / unit,
        y = pos.getY(i) / unit;
      const depth = pos.getZ(i) / unit;
      const mask = sleeve && x < 0 ? sleeve[i] : undefined;
      const finger =
        mask !== 0 && hands[x > 0 ? "L" : "R"].weights(mesh.name, x, y, depth);
      if (finger) fingerVertices.add(i);
      influences.push(finger || skin(f, mesh.name, x, y, depth, mask));
    }
    writeWeights(g, index, influences, fingerVertices);
    const skinMesh = new T.SkinnedMesh(g, mesh.material);
    skinMesh.name = mesh.name;
    skinMesh.userData = mesh.userData;
    skinMesh.bind(skeleton, new T.Matrix4());
    skinMesh.frustumCulled = false;
    subject.add(skinMesh);
  }
  const normal = f.ghost
    ? ["Float", "Look around", "Bow"]
    : ["Walk", "Idle", "Greet"];
  const clips = ["Wave wand", "Hold wand", ...normal].map((name) =>
    animate(name, f, unit, bones, hands),
  );
  return clips;
}

function skin(f, part, x, y, z, mask) {
  const {
    shoulder: [sx, sy],
    elbow: [ex, ey],
    wrist: [wx, wy],
    hip,
    neck,
    waist,
  } = f;
  const side = x > 0 ? "L" : "R",
    a = abs(x);
  const blend = (b, c, t) => [
    [b, 1 - t],
    [c, t],
  ];
  if (part === "House tie") {
    // The knot and tucked end stay with the shirt. Only the middle sways.
    const loose =
      smooth(y, neck - 84, neck - 59) * (1 - smooth(y, neck - 59, neck - 29));
    return blend("Chest", "Tie", loose * 0.28);
  }
  if (part === "Head" || (y > neck - 30 && (a < sx * 0.89 || y > sy + 55))) {
    if (y >= neck) return blend("Neck", "Skull", smooth(y, neck, neck + 21));
    return blend("Chest", "Neck", smooth(y, neck - 30, neck));
  }
  // Segment the sleeve in its original pose. Project along the whole arm,
  // rather than using height alone, which also works for horizontal arms.
  const dx = wx - sx,
    dy = wy - sy;
  const along = ((a - sx) * dx + (y - sy) * dy) / (dx * dx + dy * dy);
  const mid = ((ex - sx) * dx + (ey - sy) * dy) / (dx * dx + dy * dy);
  let sleeve = 0;
  if (f.ghost) {
    const wizard = f === profiles.wizard;
    const edge = wizard ? 123 : 101;
    // Keep the fingers with the cuffs, while the robe behind them drifts.
    const hand =
      smooth(a, wizard ? 106 : 120, wizard ? 142 : 149) *
      smooth(z, -16, 19) *
      smooth(y, 345, 390);
    sleeve =
      T.MathUtils.lerp(
        hand,
        smooth(a, edge - 14, edge + 24),
        smooth(y, 485, 556),
      ) *
      (1 - smooth(y, sy, sy + 49));
    if (mask !== undefined)
      sleeve = T.MathUtils.lerp(mask, sleeve, smooth(y, 553, 623));
  } else if (f === profiles.skirt || f === profiles.pants) {
    const seam = f === profiles.skirt ? 805 : 814;
    const edge =
      (f === profiles.skirt ? 99 : 115) + Math.max(0, seam - y) * 0.51;
    const radius = 3 + 28 * smooth(y, seam - 8, sy);
    sleeve = smooth(a, edge - radius, edge + radius);
  } else if (y > sy - 65 && y < sy + 54) sleeve = smooth(a, sx - 32, sx + 45);
  if (sleeve > 0) {
    const hand = f.ghost ? smooth(505 - y, 0, 30) : smooth(along, 0.925, 1.05),
      fore = smooth(along, mid - 0.113, mid + 0.127);
    return [
      ["Chest", 1 - sleeve],
      ["Arm" + side, (1 - fore) * sleeve],
      ["Elbow" + side, (fore - hand) * sleeve],
      ["Wrist" + side, hand * sleeve],
    ];
  }
  if (y > hip + 103)
    return blend("Spine", "Chest", smooth(y, hip + 103, sy - 51));
  // The high boots sit inside the tartan skirt, sharing its vertical extent.
  const boot = f === profiles.tartan && y < 154 && a < 86 && abs(z) < 50;
  if (
    waist &&
    y < waist &&
    !boot &&
    (f.ghost || (y > f.hem - 15 && part !== "Knees"))
  ) {
    const free = 1 - smooth(y, f.hem, waist),
      left = smooth(x, -91, 91);
    const spine = smooth(y, hip + 22, hip + 103);
    return [
      ["Pelvis", (1 - spine) * (1 - free)],
      ["Spine", spine * (1 - free)],
      ["DrapeL", free * left],
      ["DrapeR", free * (1 - left)],
    ];
  }
  if (y >= hip + 22 || f.ghost)
    return blend("Pelvis", "Spine", smooth(y, hip + 22, hip + 103));
  if (y > f.knee + 50)
    return blend("Pelvis", "Thigh" + side, 1 - smooth(y, hip - 88, hip + 22));
  if (y > f.ankle + 55)
    return blend(
      "Thigh" + side,
      "Knee" + side,
      1 - smooth(y, f.knee - 52, f.knee + 50),
    );
  return blend(
    "Knee" + side,
    "Ankle" + side,
    1 - smooth(y, f.ankle - 8, f.ankle + 55),
  );
}

// Solve a two-link leg for a travelling contact point. The sole rolls
// off its toe before the knee folds, then levels out for heel contact.
function step(f, phase, bob, stride) {
  const u = stride ? (phase + 1) % 1 : 0.25;
  const swing = Math.max(0, (u - 0.54) / 0.46);
  const t =
    u <= 0.54
      ? 1 - (2 * u) / 0.54
      : -cos(PI * swing) - 0.27 * sin(2 * PI * swing);
  const lift = sin(PI * swing) ** 2;
  const pitch =
    0.37 * Math.max(0, cos((u - 0.57) * 2 * PI)) ** 3 -
    0.11 * Math.max(0, cos(u * 2 * PI)) ** 5;
  const z = stride * t - f.ankle * sin(pitch);
  const y =
    f.hip +
    bob -
    f.ankle -
    44 * lift -
    Math.max(80 * sin(pitch), -37 * sin(pitch));
  const a = f.hip - f.knee,
    b = f.knee - f.ankle,
    d = Math.min(a + b - 0.01, Math.hypot(y, z));
  const thigh =
    -Math.atan2(z, y) - Math.acos((d * d + a * a - b * b) / (2 * a * d));
  const bend = Math.acos((d * d - a * a - b * b) / (2 * a * b));
  return [thigh, bend, pitch - thigh - bend];
}

function basis(direction, normal) {
  const x = direction.normalize();
  const y = normal.clone().cross(x).normalize();
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, x.clone().cross(y)),
  );
}

function animate(name, f, unit, bones, hands) {
  const cast = name === "Wave wand",
    equipped = cast || name === "Hold wand";
  const walk = name === "Walk",
    greet = name === "Greet" || name === "Bow",
    float = f.ghost;
  const duration = cast
    ? 2.8
    : walk
      ? f === profiles.tartan
        ? 1.36
        : 1.14
      : greet
        ? 3.4
        : 5.6;
  const frames = Math.round(duration * 24);
  const times = [],
    positions = [],
    rotations = new Map(bones.map((b) => [b.name, []]));
  const stride = f === profiles.tartan ? 84 : 119;
  const restful =
    f === profiles.skirt ? 0.242 : f === profiles.tartan ? 0.25 : 0.161;
  const quat = (x, y = 0, z = 0) =>
    new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "YXZ"));
  for (let i = 0; i <= frames; i++) {
    const t = i / frames,
      phase = 2 * PI * t;
    const breath = sin(phase * (walk ? 1 : 2));
    const wave = greet
      ? smooth(t, 0.055, 0.325) * (1 - smooth(t, 0.655, 0.94))
      : 0;
    const bow = float ? wave : 0;
    const liftWand = cast
      ? smooth(t, 0.075, 0.365) * (1 - smooth(t, 0.57, 0.92))
      : 0;
    const sweep = cast ? liftWand * Math.cos((t - 0.34) * PI * 3.65) : 0;
    const flick = cast
      ? smooth(t, 0.475, 0.585) * (1 - smooth(t, 0.605, 0.845))
      : 0;
    const sway = sin(phase),
      nod = sin(phase * 2);
    const bob = float
      ? 96 + 24 * sway
      : walk
        ? -17 - 8 * cos(phase * 2)
        : -3 + breath * 1.6;
    const offset = walk ? 15 * sway : float ? 8 * sway : 6 * sway;
    times.push(t * duration);
    positions.push(offset * unit, (f.hip + bob) * unit, 0);
    function key(b, q) {
      if (rotations.has(b)) rotations.get(b).push(...q.toArray());
    }
    key("Pelvis", quat(0, walk ? -0.065 * cos(phase) : 0.015 * sway, 0));
    key(
      "Spine",
      quat(
        (walk ? 0.053 : 0.012) + breath * 0.009 + bow * 0.15,
        0,
        -offset * 0.0017,
      ),
    );
    key(
      "Chest",
      quat(
        0.012 * breath + bow * 0.12,
        walk
          ? 0.141 * cos(phase)
          : 0.032 * sway + (float ? 0 : 0.12 * wave) - 0.09 * sweep,
        0,
      ),
    );
    const look = equipped
      ? -0.16 * sweep - 0.09
      : walk
        ? 0.026 * sway
        : name === "Float"
          ? 0.105 * sway
          : greet
            ? float
              ? 0
              : -0.2 * wave
            : 0.42 * sin(phase - 0.3);
    key("Neck", quat(-0.023 + 0.012 * nod, look * 0.35));
    key(
      "Skull",
      quat(
        (walk ? -0.043 : 0) + 0.028 * nod + 0.068 * wave + bow * 0.2,
        look * 0.65 - (walk ? 0.067 * cos(phase) : 0),
        0.021 * sway,
      ),
    );
    key(
      "Tie",
      quat(
        -0.08 - 0.09 * sin(2 * phase - 0.7),
        0,
        (walk ? 0.105 : 0.04) * sin(phase - 0.5),
      ),
    );
    for (const s of [-1, 1]) {
      const side = s > 0 ? "L" : "R",
        lift = s === -1 ? wave : 0;
      const cycle = s * cos(phase),
        shift = s * sin(phase);
      let drape = 0.036 * shift;
      if (!float) {
        const [thigh, bend, ankle] = step(
          f,
          t + (s > 0 ? 0 : 0.5),
          bob,
          walk ? stride : 0,
        );
        key(
          "Thigh" + side,
          quat(
            thigh,
            -(walk ? -0.065 * cos(phase) : 0.015 * sway),
            -offset / (f.hip - 50),
          ),
        );
        if (walk && f.waist) {
          const lag = sin(phase - 0.18) * s;
          drape =
            f === profiles.skirt
              ? thigh * 0.63 - 0.032 * lag
              : -0.158 * cos(phase - 0.28) * s;
        }
        key("Knee" + side, quat(bend));
        key("Ankle" + side, quat(ankle, 0, offset / (f.hip - 50)));
      }
      if (f.waist) {
        key(
          "Drape" + side,
          quat(
            drape,
            0.018 * nod,
            walk ? -0.038 * sway : 0.017 * sin(phase - 0.48),
          ),
        );
      }
      const grip = equipped && side === "R";
      hands[side].pose(key, grip, lift, phase);
      if (grip) {
        const hand = hands[side];
        const [sx, sy, sz] = f.shoulder,
          [ex, ey, ez] = f.elbow,
          [wx, wy, wz] = f.wrist;
        const raise = 0.03 * breath + 0.28 * liftWand + 0.51 * flick;
        const upper = new T.Quaternion().setFromUnitVectors(
          new T.Vector3(s * (ex - sx), ey - sy, ez - sz).normalize(),
          new T.Vector3(
            s * (0.44 + 0.21 * sweep),
            -1,
            0.28 + raise,
          ).normalize(),
        );
        const line = new T.Vector3(s * (wx - ex), wy - ey, wz - ez);
        // The elbow leads the downward stroke, keeping wrist deviation
        // bounded when the tip accelerates through the front of the arc.
        const pitch =
          (float ? -0.26 : 0.13) +
          0.54 * liftWand -
          (float ? 0.51 : 0.83) * flick +
          0.035 * breath;
        const fore = basis(
          new T.Vector3(-0.13 - 0.36 * sweep, Math.sin(pitch), Math.cos(pitch)),
          new T.Vector3(1, 0, 0),
        ).multiply(basis(line, hand.up.clone().negate()).invert());
        const direction = quat(
          0.43 - 0.6 * liftWand + 0.93 * flick,
          -0.25 - 0.56 * sweep,
          0.22 + 0.21 * sweep,
        );
        const wrist = direction
          .multiply(basis(new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)))
          .multiply(
            basis(hand.along.clone(), hand.up.clone().negate()).invert(),
          );
        key("Arm" + side, upper);
        key("Elbow" + side, upper.clone().invert().multiply(fore));
        key("Wrist" + side, fore.clone().invert().multiply(wrist));
        continue;
      }
      if (float) {
        key(
          "Arm" + side,
          quat(
            -0.016 + 0.012 * shift - bow * 0.16,
            0,
            s * (0.017 + 0.009 * breath + 0.035 * bow),
          ),
        );
        key("Elbow" + side, quat(-0.023 - 0.022 * breath - 0.035 * bow));
      } else {
        const [sx, sy, sz] = f.shoulder,
          [ex, ey, ez] = f.elbow;
        const rest = new T.Vector3(s * (ex - sx), ey - sy, ez - sz).normalize();
        const down = new T.Vector3(
          s * (restful + 0.018 * breath),
          -1,
          0,
        ).normalize();
        const align = new T.Quaternion().setFromUnitVectors(rest, down);
        const swing = walk ? 0.285 * cycle : 0.034 * shift;
        const upper = quat(
          0.097 + swing - 0.84 * lift,
          0,
          s * 0.61 * lift,
        ).multiply(align);
        key("Arm" + side, upper);
        const forearm = quat(
          -0.21 + (walk ? 0.094 * cycle : 0.034 * nod),
        ).multiply(upper);
        if (lift) {
          // Rotate the whole forearm into the greeting, with the palm facing
          // away from the character. Wrist motion only adds the final flick.
          const [wx, wy, wz] = f.wrist;
          const from = basis(
            new T.Vector3(s * (wx - ex), wy - ey, wz - ez),
            new T.Vector3(s * (wy - ey), -(wx - ex), 0),
          );
          const to = basis(
            new T.Vector3(0.23 * sin(phase * 5), 1, 0.19),
            new T.Vector3(0, 0, 1),
          );
          forearm.slerp(to.multiply(from.invert()), lift);
        }
        key("Elbow" + side, upper.clone().invert().multiply(forearm));
      }
      key(
        "Wrist" + side,
        quat(
          -0.04 + 0.027 * shift,
          0,
          0.03 * nod + (float ? 0 : lift * 0.16 * sin(phase * 5)),
        ),
      );
    }
  }
  const scale = equipped ? 1 : 0;
  const tracks = [
    new T.VectorKeyframeTrack(
      "WandSocket.scale",
      [0, duration],
      Array(6).fill(scale),
    ),
    new T.VectorKeyframeTrack("Pelvis.position", times, positions),
  ];
  for (const [key, values] of rotations)
    tracks.push(
      new T.QuaternionKeyframeTrack(key + ".quaternion", times, values),
    );
  return new T.AnimationClip(name, duration, tracks);
}
