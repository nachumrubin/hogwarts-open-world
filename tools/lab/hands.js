import * as T from "three";

const { smoothstep: smooth } = T.MathUtils;
const V = (...args) => new T.Vector3(...args);
const axis = (v, a) => new T.Quaternion().setFromAxisAngle(v, a);
const digits = ["Index", "Middle", "Ring", "Little"];

// Distances from each wrist in the same units as the body rig. The four
// fingertips have distinct lengths, with the index nearest the thumb.
const fits = {
  a: [375, 757, -10, 46, -3, 5, [90, 98, 92, 72]],
  b: [382, 795, -30, 59, 3, 5, [110, 120, 112, 92]],
  c: [348, 794, -29, 51, 3, 5, [95, 103, 98, 78]],
  d: [366, 766, -21, 48, 1, 0, [91, 101, 94, 78]],
  waistcoat: [390, 783, -30, 46, 7, 2, [89, 98, 91, 78]],
  tartan: [353, 706, 0, 42, 7, 1, [82, 86, 83, 66]],
  lady: [174, 498, 75, 46, 12, 4, [94, 106, 104, 89]],
  wizard: [130, 489, 98, 38, 7, 0, [78, 87, 83, 65]],
};

export function handRig(credit, f, fitted, s, joint) {
  const kind = credit.student || credit.rig;
  const [x, y, z, palm, back, center, tips] = fits[kind];
  const side = s > 0 ? "L" : "R";
  const origin = fitted
    ? V(
        s * (f.wrist[0] + (f.hem ? 3 : 5)),
        f.wrist[1] - (f.hem ? 4 : 6),
        f.wrist[2],
      )
    : V(s * x, y, z + (f.ghost && s > 0 ? (kind === "lady" ? -20 : -43) : 0));
  // Local axes along the fingers, out through the back and toward the thumb.
  const along = fitted
    ? V(s * 0.56, -0.83, 0).normalize()
    : f.ghost
      ? V(0, -1, 0)
      : V(s, 0, 0);
  const up = V(-along.y * s, along.x * s, 0),
    across = V(0, 0, 1);
  const world = (u, v, w) =>
    origin
      .clone()
      .addScaledVector(along, u)
      .addScaledVector(up, v)
      .addScaledVector(across, w);
  const curl = (a) => axis(across, -s * a);
  const gap = f.ghost
    ? 13
    : kind === "tartan" || kind === "waistcoat"
      ? 11
      : 13.5;
  const knuckles = digits.map((name, i) => {
    const start = palm - [0, 0, 1, 5][i],
      w = center + (1.5 - i) * gap;
    const pivots = [
      start,
      start + (tips[i] - start) * 0.45,
      start + (tips[i] - start) * 0.74,
    ];
    let parent = "Wrist" + side;
    const names = pivots.map((u, j) => {
      const bone = name + (j + 1) + side;
      joint(
        bone,
        parent,
        ...world(
          u,
          back - (f.ghost ? Math.max(0, u - start) * 0.23 : 0),
          w,
        ).toArray(),
      );
      parent = bone;
      return bone;
    });
    return { pivots, names };
  });
  const thumb = "Thumb1" + side,
    tip = "Thumb2" + side;
  joint(
    thumb,
    "Wrist" + side,
    ...world(0.32 * palm, -4, center + 12).toArray(),
  );
  joint(tip, thumb, ...world(0.72 * palm, -10, center + 24).toArray());
  const wrist = "Wrist" + side;
  function weights(part, a, b, c) {
    if (fitted && part !== "Hands") return;
    const u = (a - origin.x) * along.x + (b - origin.y) * along.y;
    const v = (a - origin.x) * up.x + (b - origin.y) * up.y;
    const w = c - origin.z;
    if (
      // Let the shared sleeve skinning handle both sides of a fitted cuff.
      u < (fitted ? 18 : 0) ||
      u > tips[1] + 10 ||
      Math.abs(v) > (f.ghost ? 55 : 38) ||
      Math.abs(w) > 55
    )
      return;

    const base = f.ghost ? 1 : smooth(u, 0, 17);
    const thumbSide = smooth(w - center, gap * 1.12, gap * 1.85);
    const thumbMask =
      kind === "lady"
        ? smooth(w, 29, 36) * (1 - smooth(v, -7, 4)) * (1 - smooth(u, 75, 80))
        : kind === "wizard"
          ? (1 - smooth(v, -20, -10)) * (1 - smooth(u, 59, 63))
          : thumbSide *
            (1 - smooth(u, palm * 1.01, palm * 1.25)) *
            (1 - smooth(v, -6, 0));
    const oppose = base * thumbMask;
    const t = smooth(u, palm * 0.55, palm * 0.9);
    const { names, pivots } =
      knuckles[T.MathUtils.clamp(Math.round(1.5 - (w - center) / gap), 0, 3)];
    const bend = smooth(u, pivots[0] - 13, pivots[0] + 10) * (1 - oppose);
    const middle = smooth(u, pivots[1] - 11, pivots[1] + 11) * bend;
    const end = smooth(u, pivots[2] - 9, pivots[2] + 9) * middle;
    return [
      [wrist, base - bend - oppose],
      ["Elbow" + side, 1 - base],
      [names[0], bend - middle],
      [names[1], middle - end],
      [names[2], end],
      [thumb, oppose * (1 - t)],
      [tip, oppose * t],
    ];
  }
  function pose(key, grip, extension, phase) {
    const flex = (1 - extension) * (0.19 + 0.036 * Math.sin(phase));
    for (let i = 0; i < 4; i++) {
      const bend = flex * (1 + i * 0.22);
      const angles = grip
        ? [0.916 + i * 0.021, 1.25, 0.78]
        : [bend, bend * 1.23, bend * 0.62];
      knuckles[i].names.forEach((name, j) => {
        const a = f.ghost
          ? grip
            ? angles[j] *
              (kind === "lady" ? [0.84, 0.65, 0.47] : [0.71, 0.42, 0.22])[j]
            : angles[j] * 0.25
          : angles[j];
        key(name, curl(a));
      });
    }
    if (f.ghost) {
      key(thumb, curl(grip ? (kind === "lady" ? 0.49 : 0.18) : 0.025));
      key(tip, axis(up, s * (grip ? 0.59 : 0.04)));
      return;
    }
    const oppose = grip ? 1 : flex * 0.54;
    const rotation = kind === "d" ? 0.8 : 1.15;
    key(
      thumb,
      axis(along, s * oppose * rotation).multiply(
        axis(up, s * oppose * (kind === "d" ? 0.16 : -0.11)),
      ),
    );
    key(
      tip,
      curl((credit.rig ? 0.6 : 0.18) * oppose).multiply(
        axis(up, s * oppose * 0.53),
      ),
    );
  }
  function equip(bone, source, unit) {
    const socket = new T.Group();
    socket.name = "WandSocket";
    socket.position.copy(
      world(
        palm + (kind === "lady" ? 9 : kind === "wizard" ? 5 : -3),
        back - (kind === "lady" ? 23 : 18),
        center,
      )
        .multiplyScalar(unit)
        .sub(V(s * f.wrist[0], f.wrist[1], f.wrist[2]).multiplyScalar(unit)),
    );
    socket.scale.setScalar(0);
    const wand = source.clone();
    // Correct the slant of the Meshy shaft, with the grip 60 mm from the butt.
    const shaft = V(-1, 0.079, 0).normalize();
    const direction = across.clone().addScaledVector(along, 0.115).normalize();
    wand.quaternion.setFromUnitVectors(shaft, direction);
    const bounds = wand.geometry.boundingBox;
    const handle = bounds.getCenter(V());
    handle.x += 0.323 * (bounds.max.x - bounds.min.x);
    handle.y -= 0.059 * (bounds.max.y - bounds.min.y);
    wand.position.copy(
      handle.multiply(wand.scale).applyQuaternion(wand.quaternion).negate(),
    );
    socket.add(wand);
    bone.add(socket);
  }
  return { along, up, weights, pose, equip };
}
// The low-poly hands have some single triangles spanning two finger joints.
// Split long edges locally, keeping UV seams and the original surface.
export function refineHands(g, unit, f, fitted, part) {
  if (f.ghost || (fitted && part !== "Hands")) return;
  const { position, normal, uv } = g.attributes;
  const points = Array.from({ length: position.count }, (_, i) =>
    V().fromBufferAttribute(position, i),
  );
  const normals = Array.from({ length: normal.count }, (_, i) =>
    V().fromBufferAttribute(normal, i),
  );
  const tex = Array.from(uv.array);
  const cache = new Map(),
    triangles = [];
  function split(a, b, c) {
    const ab = points[a].distanceToSquared(points[b]),
      bc = points[b].distanceToSquared(points[c]),
      ca = points[c].distanceToSquared(points[a]);
    if (Math.max(ab, bc, ca) < (9 * unit) ** 2) {
      triangles.push(a, b, c);
      return;
    }
    if (bc > ab && bc >= ca) [a, b, c] = [b, c, a];
    else if (ca > ab) [a, b, c] = [c, a, b];
    const key = Math.min(a, b) * 65536 + Math.max(a, b);
    let m = cache.get(key);
    if (m === undefined) {
      m = points.length;
      cache.set(key, m);
      const mid = points[a].clone().lerp(points[b], 0.5);
      const n = normals[a].clone().add(normals[b]).normalize();
      if (normals[a].dot(normals[b]) > 0.15)
        mid.addScaledVector(
          n,
          points[b]
            .clone()
            .sub(points[a])
            .dot(normals[b].clone().sub(normals[a])) * 0.085,
        );
      points.push(mid);
      normals.push(n);
      tex.push(
        (tex[2 * a] + tex[2 * b]) * 0.5,
        (tex[2 * a + 1] + tex[2 * b + 1]) * 0.5,
      );
    }
    split(a, m, c);
    split(m, b, c);
  }
  for (let i = 0; i < g.index.count; i += 3) {
    const a = g.index.array[i],
      b = g.index.array[i + 1],
      c = g.index.array[i + 2];
    if (
      fitted ||
      [a, b, c].every((j) => Math.abs(points[j].x) > (f.wrist[0] - 3) * unit)
    )
      split(a, b, c);
    else triangles.push(a, b, c);
  }
  g.setIndex(triangles);
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      points.flatMap((p) => p.toArray()),
      3,
    ),
  );
  g.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      normals.flatMap((p) => p.toArray()),
      3,
    ),
  );
  g.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
}

// Average weights across neighbouring hand triangles, including coincident
// UV seam vertices. This keeps finger webbing continuous as the hand closes.
export function writeWeights(g, index, influences, fingers) {
  const pos = g.attributes.position;
  const ids = new Uint16Array(pos.count * 4),
    weights = new Float32Array(pos.count * 4);
  if (fingers.size) {
    const groups = new Map(),
      links = new Map();
    for (const i of fingers) {
      const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].join();
      if (!groups.has(key)) groups.set(key, new Set());
      links.set(i, groups.get(key));
    }
    const tri = g.index.array;
    for (let i = 0; i < tri.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const nearby = links.get(tri[i + k]);
        if (nearby) for (let n = 0; n < 3; n++) nearby.add(tri[i + n]);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      const updated = [];
      for (const i of fingers) {
        const neighbors = links.get(i);
        if (!neighbors.size) continue;
        const accum = new Map();
        function add(j, factor) {
          for (const [bone, w] of influences[j])
            if (w > 0) accum.set(bone, (accum.get(bone) || 0) + factor * w);
        }
        add(i, 0.55);
        for (const j of neighbors) add(j, 0.45 / neighbors.size);
        updated.push([i, [...accum]]);
      }
      for (const [i, v] of updated) influences[i] = v;
    }
  }
  for (let i = 0; i < influences.length; i++) {
    const list = influences[i].filter(([, w]) => w > 0);
    if (list.length > 4) list.sort((a, b) => b[1] - a[1]).length = 4;
    const sum = list.reduce((s, [, w]) => s + w, 0);
    for (let j = 0; j < list.length; j++) {
      ids[i * 4 + j] = index[list[j][0]];
      weights[i * 4 + j] = list[j][1] / sum;
    }
  }
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
}
