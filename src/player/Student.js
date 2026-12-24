// The player: the match rider's own model, able to get off the broom. The scan
// is one fused mesh in a racing crouch. It is given hips, knees, ankles and a
// cloak that hangs, so the same figure can ride, stand, walk, run and swim.
// With every new joint at rest the model is exactly the rider it came from.
import * as T from "three";
import { splitBroom } from "../quidditch";

const { sin, cos, PI, min, max, abs, sqrt, floor, exp } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const Q = () => new T.Quaternion();
const X = V(1, 0, 0), DEG = PI / 180;
const ramp = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

// Joints of the crouch in metres, with the figure facing +z.
const TURN = 0.34;
const HIPS = V(-0.13, 0, -0.25);
const LEGS = [
  { s: 1, hip: V(-0.035, -0.01, -0.255), knee: V(0.1, -0.355, -0.075), ankle: V(0.066, -0.5, -0.475), toe: V(0.1, -0.72, -0.43) },
  { s: -1, hip: V(-0.225, -0.01, -0.245), knee: V(-0.34, -0.375, -0.02), ankle: V(-0.415, -0.535, -0.385), toe: V(-0.435, -0.745, -0.32) },
];
const LEAN = 43 * DEG; // How far the crouching back tips forward.
const spineUp = V(0, cos(LEAN), sin(LEAN)), spineOut = V(0, -sin(LEAN), cos(LEAN));

const frame = (down, side) => {
  const y = down.clone().normalize().negate(), x = side.clone().addScaledVector(y, -side.dot(y)).normalize();
  return new T.Matrix4().makeBasis(x, y, x.clone().cross(y));
};
const carry = (q, down, side) => q.setFromRotationMatrix(frame(down, side));
// The scan's thighs and shins are foreshortened by the crouch.
const LONGER = 1.09, FLAT = 0.56;

function atlas(map) {
  const c = document.createElement("canvas"), n = 512;
  c.width = c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(map.image, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  return (u, v) => { const k = (min(n - 1, (v - floor(v)) * n | 0) * n + min(n - 1, (u - floor(u)) * n | 0)) * 4; return [d[k], d[k + 1], d[k + 2]]; };
}

// `body` is a private clone of the match rider.
export function student(body) {
  splitBroom(body);
  for (const name of ["Quaffle", "Bat", "Bludger", "Snitch"]) body.getObjectByName(name).visible = false;
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  const mesh = body.getObjectByName("Rider"), g = mesh.geometry, old = mesh.skeleton;
  const bone = (name) => body.getObjectByName(name);
  // Everything new is laid out facing +z.
  const stage = new T.Group();
  stage.rotation.y = -TURN;
  body.add(stage);
  const joint = (name, at, parent = stage) => { const b = new T.Bone(); b.name = name; stage.add(b); b.position.copy(at); if (parent !== stage) { stage.updateMatrixWorld(true); parent.attach(b); } return b; };
  body.updateMatrixWorld(true);
  const pelvis = joint("Pelvis", HIPS);
  pelvis.updateMatrixWorld(true);
  pelvis.attach(bone("Saddle"));
  const legs = LEGS.map((l) => ({ ...l, bones: ["Thigh", "Shin", "Foot"].map((n, i) => joint((l.s > 0 ? "Left" : "Right") + n, [l.hip, l.knee, l.ankle][i])) }));
  const back = (up, out) => HIPS.clone().addScaledVector(spineUp, up).addScaledVector(spineOut, out);
  const cape = joint("Cape", back(0.08, -0.17), pelvis), hem = joint("Hem", back(-0.2, -0.27), cape), drape = joint("Drape", back(0.42, 0.03), pelvis), hood = joint("Hood", back(0.6, -0.08), pelvis);
  // The robe bunches up behind his back as he crouches. This joint lies along
  // the spine and presses it flat again.
  drape.quaternion.setFromAxisAngle(X, LEAN).premultiply(pelvis.quaternion.clone().invert());
  bone("Chest").attach(drape);
  drape.updateMatrixWorld(true);
  drape.attach(hood);
  for (const l of legs) {
    l.d1 = l.knee.clone().sub(l.hip); l.d2 = l.ankle.clone().sub(l.knee); l.d3 = l.toe.clone().sub(l.ankle);
    l.L1 = l.d1.length() * LONGER; l.L2 = l.d2.length() * LONGER;
    l.hinge = l.d2.clone().cross(l.d1).normalize();
    if (l.hinge.x < 0) l.hinge.negate();
    [l.d1, l.d2, l.d3].forEach((d, i) => carry(l.bones[i].quaternion, d, l.hinge));
  }
  body.updateMatrixWorld(true);

  const bones = [...old.bones, ...legs.flatMap((l) => l.bones), cape, hem, hood, drape];
  const id = new Map(bones.map((b, i) => [b, i])), saddle = id.get(bone("Saddle"));
  const pos = g.attributes.position.clone(), uv = g.attributes.uv, n = pos.count;
  const skin = new Uint16Array(n * 4), weight = new Float32Array(n * 4), was = g.attributes.skinIndex, had = g.attributes.skinWeight;
  const colour = atlas(mesh.material.map), v = V(), d = V(), c = cos(TURN), s = sin(TURN);
  const unit = (a, b) => b.clone().sub(a).normalize();
  for (const l of legs) {
    // A joint divides its two bones along the plane that halves the bend.
    l.cuts = [spineUp.clone().negate().add(unit(l.hip, l.knee)).normalize(), unit(l.hip, l.knee).add(unit(l.knee, l.ankle)).normalize(), unit(l.knee, l.ankle).add(unit(l.ankle, l.toe)).normalize()];
    l.sole = 0;
  }
  const nearest = (l) => {
    let best = 9;
    for (const [a, b] of [[l.hip, l.knee], [l.knee, l.ankle], [l.ankle, l.toe]]) {
      d.copy(b).sub(a);
      const t = min(1, max(0, v.clone().sub(a).dot(d) / d.lengthSq()));
      best = min(best, v.distanceTo(d.multiplyScalar(t).add(a)));
    }
    return best;
  };
  // Points that share a place are one point here, whatever their texture seams.
  const tris = g.index.array, point = new Int32Array(n).fill(-1), places = new Map(), first = [];
  for (const i of new Set(tris)) {
    const key = `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;
    if (!places.has(key)) { places.set(key, first.length); first.push(i); }
    point[i] = places.get(key);
  }
  const near = first.map(() => new Set());
  for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) { const a = point[tris[i + k]], b = point[tris[i + ((k + 1) % 3)]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  const ahead = first.map((i) => V(pos.getX(i) * c + pos.getZ(i) * s, pos.getY(i), -pos.getX(i) * s + pos.getZ(i) * c));
  const tint = first.map((i) => colour(uv.getX(i), uv.getY(i)));
  // Red and gold is cloth. Neighbours outvote stray specks in the scan.
  let cloth = first.map((_, k) => {
    const { y, z } = ahead[k], [r, gr, b] = tint[k];
    if (y > -0.24 && z < -0.46) return 1;
    return y > (z < -0.32 ? -0.24 : -0.13) && ((gr < 0.5 * r && r > 30) || (r > 100 && b < 0.52 * r)) ? 1 : 0;
  });
  for (let k = 0; k < 6; k++) cloth = cloth.map((v, i) => { let t = v * 0.5, m = 0.5; for (const j of near[i]) { t += cloth[j]; m++; } return t * 2 > m ? 1 : 0; });
  const B = bones.length, slot = (b) => id.get(b);
  let load = first.map((i, k) => {
    const w = new Float32Array(B);
    v.copy(ahead[k]);
    let own = 0;
    for (let j = 0; j < 4; j++) { w[was.getComponent(i, j)] += had.getComponent(i, j); }
    own = w[saddle];
    if (!cloth[k] && own > 0.5 && v.y < 0.12) {
      const l = nearest(legs[0]) < nearest(legs[1]) ? legs[0] : legs[1];
      const past = (at, m, soft) => ramp(-soft, soft, d.copy(v).sub(at).dot(l.cuts[m]));
      const a = past(l.hip, 0, 0.1), q = past(l.knee, 1, 0.05) * a, f = past(l.ankle, 2, 0.03) * q, [r, gr, b] = tint[k];
      // The old broom's stirrups are pressed flat against the boots.
      if (abs(r - gr) < 14 && abs(gr - b) < 16 && r > 50 && v.y < -0.42) {
        d.copy(v).sub(l.ankle);
        const axis = unit(l.ankle, l.toe), along = d.dot(axis);
        d.addScaledVector(axis, -along);
        if (d.length() > 0.05) { d.setLength(0.05); v.copy(l.ankle).addScaledVector(axis, along).add(d); ahead[k].copy(v); ahead[k].moved = true; }
      }
      w.fill(0);
      w[saddle] = 1 - a; w[slot(l.bones[0])] = a - q; w[slot(l.bones[1])] = q - f; w[slot(l.bones[2])] = f;
      if (f > 0.9 && nearest(l) < 0.12) (l.boot ??= []).push(v.clone().sub(l.ankle));
    } else {
      d.copy(v).sub(HIPS);
      const up = d.dot(spineUp), out = d.dot(spineOut);
      if (cloth[k]) {
        const free = ramp(0.02, -0.08, out) * ramp(0.16, -0.1, up), tip = free * ramp(-0.1, -0.36, up);
        const cowl = ramp(0.36, 0.47, up) * ramp(-0.05, -0.12, out) * ramp(0.25, 0.17, abs(v.x + 0.115));
        for (let j = 0; j < B; j++) w[j] *= (1 - free) * (1 - cowl);
        w[slot(cape)] = free - tip; w[slot(hem)] = tip; w[slot(hood)] = cowl * (1 - free);
        const flat = ramp(0.03, -0.06, out) * ramp(0.02, 0.26, up);
        for (const b of ["Spine", "Chest", "Neck", "Mantle", "LeftArm", "RightArm"]) {
          const j = slot(bone(b)), q = w[j] * flat * (b.endsWith("Arm") ? 0.6 : 1);
          w[j] -= q; w[slot(drape)] += q;
        }
      } else if (v.y > 0.34 && v.z > 0.02) {
        // The whole face moves with the head, down to the jaw.
        const k = ramp(-0.022, 0.018, (v.y - 0.385) * 0.88 + (v.z - 0.3) * 0.47);
        for (let j = 0; j < B; j++) w[j] *= 1 - k;
        w[slot(bone("Head"))] += k;
      }
    }
    return w;
  });
  // Even out the borders between cloth, legs and seat, but leave arms and face alone.
  for (let k = 0; k < 3; k++) load = load.map((w, i) => {
    if (ahead[i].y > 0.3 || ahead[i].z > 0.13 || !near[i].size) return w;
    const out = w.map((q) => q * 0.4), share = 0.6 / near[i].size;
    for (const j of near[i]) for (let b = 0; b < B; b++) out[b] += load[j][b] * share;
    return out;
  });
  for (const i of new Set(tris)) {
    const k = point[i], w = load[k], at = ahead[k];
    if (at.moved) pos.setXYZ(i, at.x * c - at.z * s, at.y, at.x * s + at.z * c);
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), total = top.reduce((t, a) => t + w[a], 0);
    top.forEach((b, j) => { skin[i * 4 + j] = b; weight[i * 4 + j] = w[b] / total; });
  }
  // Cut away what is left of the old shaft, and the loose twigs behind it.
  const keep = [], from = V(-0.1, -0.14, 0.06), to = V(-0.1, -0.24, -0.4), line = to.clone().sub(from);
  for (let i = 0; i < tris.length; i += 3) {
    v.set(0, 0, 0);
    let u = 0, w = 0;
    for (let k = 0; k < 3; k++) { const j = tris[i + k]; v.x += pos.getX(j) * c + pos.getZ(j) * s; v.y += pos.getY(j); v.z += pos.getZ(j) * c - pos.getX(j) * s; u += uv.getX(j) / 3; w += uv.getY(j) / 3; }
    v.divideScalar(3);
    if (v.y < -0.35 && v.z < -0.6) continue;
    const t = min(1, max(0, d.copy(v).sub(from).dot(line) / line.lengthSq())), [r, , b] = colour(u, w);
    if (v.distanceTo(d.copy(from).addScaledVector(line, t)) < 0.09 && b < 0.62 * r && r > 45) continue;
    keep.push(tris[i], tris[i + 1], tris[i + 2]);
  }
  g.setIndex(keep);
  g.setAttribute("position", pos);
  g.setAttribute("skinIndex", new T.BufferAttribute(skin, 4));
  g.setAttribute("skinWeight", new T.BufferAttribute(weight, 4));
  mesh.bind(new T.Skeleton(bones), mesh.bindMatrix);
  for (const l of legs) {
    // How far the sole lies under the ankle once the foot is flat.
    const q = carry(Q(), V(0, 0, 1), X).multiply(carry(Q(), l.d3, l.hinge).invert());
    const sole = l.boot.map((p) => p.clone().applyQuaternion(q));
    // The ankle's height over the ground for each tilt of the boot, and how far
    // it travels as the boot rolls there without slipping.
    const high = (tip) => { const y = sole.map((p) => p.z * sin(tip) - p.y * cos(tip)).sort((a, b) => b - a); return y[floor(y.length * 0.02)]; };
    l.roll = Array.from({ length: 33 }, (_, i) => ({ y: high((i - 10) * 0.05), z: 0 }));
    for (let i = 11; i < 33; i++) l.roll[i].z = l.roll[i - 1].z + 0.025 * (l.roll[i].y + l.roll[i - 1].y);
    for (let i = 9; i >= 0; i--) l.roll[i].z = l.roll[i + 1].z - 0.025 * (l.roll[i].y + l.roll[i + 1].y);
    l.sole = l.roll[10].y;
    delete l.boot;
  }
  body.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  const HEIGHT = min(...legs.map((l) => l.L1 + l.L2 + l.sole)) - 0.012;

  // Bones whose turns the two poses share. The legs also move their joints.
  const names = ["Spine", "Chest", "Neck", "Head", "Mantle", "LeftArm", "LeftElbow", "Glove", "RightArm", "RightElbow", "Grip"];
  for (const p of ["L", "R"]) { for (let i = 0; i < 4; i++) names.push(p + "Finger" + i, p + "Tip" + i); names.push(p + "Thumb"); }
  const parts = [...names.map(bone), pelvis, cape, hem, hood, ...legs.flatMap((l) => l.bones)];
  const rest = parts.map((b) => [b.position.clone(), b.quaternion.clone()]);
  const limbs = legs.flatMap((l) => l.bones.slice(0, 2));
  const snap = () => parts.map((b) => [b.position.clone(), b.quaternion.clone()]);
  const held = parts.map(() => [V(), Q()]);
  const [spine, chest, neck, head, mantle] = names.map(bone);
  const arms = [[1, "LeftArm", "LeftElbow", "Glove", "L"], [-1, "RightArm", "RightElbow", "Grip", "R"]].map(([s, a, b, h, p]) => ({
    s, upper: bone(a), elbow: bone(b), wrist: bone(h), line: bone(b).position.clone().normalize(),
    fingers: [0, 1, 2, 3].map((i) => [bone(p + "Finger" + i), bone(p + "Tip" + i)]), thumb: bone(p + "Thumb"),
  }));
  const inTurn = Q().setFromAxisAngle(V(0, 1, 0), -TURN), outTurn = inTurn.clone().invert();
  const e = new T.Euler(), q1 = Q(), q2 = Q(), q3 = Q();
  // Turns given facing +z, for bones that live in the scan's own axes.
  const own = (q, x, y = 0, z = 0) => q.setFromEuler(e.set(x, y, z, "YXZ")).premultiply(inTurn).multiply(outTurn);
  // The same, measured from the spine: upright once the crouch is undone.
  const tip = Q().setFromAxisAngle(X, LEAN), untip = tip.clone().invert();
  const along = (q, x, y = 0, z = 0) => q.setFromEuler(e.set(x, y, z, "YXZ")).premultiply(tip).multiply(untip).premultiply(inTurn).multiply(outTurn);
  const memory = { phase: 0, pace: 0, swim: 0, stroke: 0, air: 0 };

  function leg(l, hipAt, foot, tip, out = 0.12) {
    const [thigh, shin, ankle] = l.bones, reach = foot.clone().sub(hipAt), D = min(reach.length(), (l.L1 + l.L2) * 0.9985);
    reach.normalize();
    const side = V(cos(out * l.s), 0, -sin(out * l.s)), fore = side.clone().cross(reach).normalize().negate();
    if (fore.z < 0) fore.negate();
    const along = (l.L1 ** 2 + D * D - l.L2 ** 2) / (2 * D), bend = sqrt(max(0, l.L1 ** 2 - along ** 2));
    const u1 = reach.clone().multiplyScalar(along).addScaledVector(fore, bend), knee = hipAt.clone().add(u1), u2 = reach.multiplyScalar(D).sub(u1);
    thigh.position.copy(hipAt); carry(thigh.quaternion, u1, side);
    shin.position.copy(knee); carry(shin.quaternion, u2, side);
    ankle.position.copy(knee).add(u2);
    carry(ankle.quaternion, V(sin(out * l.s) * cos(tip), -sin(tip), cos(out * l.s) * cos(tip)), side);
  }
  // An arm from two turns: swing (forward is positive) and the elbow's bend.
  function arm(a, parent, swing, bend, wide, flex, inward = 0.25) {
    const upper = V(a.s * sin(wide), -cos(wide) * cos(swing), cos(wide) * sin(swing));
    const lower = V(a.s * (sin(wide) * 0.5 - inward * sin(bend)), -cos(swing + bend), sin(swing + bend)).normalize();
    q1.setFromUnitVectors(a.line, upper.applyQuaternion(inTurn));
    q2.setFromUnitVectors(V(0, 0, 1), lower.applyQuaternion(inTurn));
    // Thumbs forward when the arm hangs.
    q3.setFromAxisAngle(V(0, 0, 1), a.s * 0.25);
    a.upper.quaternion.copy(parent).invert().multiply(q1);
    a.elbow.quaternion.copy(q1).invert().multiply(q2);
    a.wrist.quaternion.copy(q3);
    a.fingers.forEach(([digit, tip], i) => { digit.rotation.set((i - 1.5) * 0.04, -a.s * (flex + 0.07), 0); tip.rotation.y = -a.s * flex * 1.5; });
    a.thumb.rotation.set(0.22, -a.s * (0.3 + 0.4 * flex), 0);
  }
  // Torso: lean, twist and sway about the hips, with the head kept level. The
  // scan reaches for a broom with one shoulder up and forward. Square them.
  const SQUARE = { twist: -0.36, roll: 0.24, open: -0.19 };
  function torso(lean, twist, sway, breath, gaze = 0, nod = 0) {
    pelvis.position.copy(HIPS);
    const upright = Q().setFromEuler(e.set(-LEAN + lean, 0, 0)), hips = Q().setFromEuler(e.set(0, -twist * 0.6, sway, "YXZ"));
    pelvis.quaternion.copy(hips).multiply(upright);
    along(spine.quaternion, SQUARE.open * 0.35 + breath * 0.008, twist * 0.7 + SQUARE.twist * 0.4, SQUARE.roll * 0.4 - sway * 0.8);
    along(chest.quaternion, SQUARE.open * 0.65 - breath * 0.014, twist * 0.9 + SQUARE.twist * 0.6, SQUARE.roll * 0.6 - sway * 0.6);
    // The head looks ahead whatever the body does.
    const trunk = pelvis.quaternion.clone().premultiply(inTurn).multiply(outTurn);
    trunk.multiply(spine.quaternion).multiply(chest.quaternion);
    const want = own(Q(), nod, gaze, 0), whole = trunk.clone().invert().multiply(want);
    neck.quaternion.identity().slerp(whole, 0.5);
    head.quaternion.copy(neck.quaternion).invert().multiply(whole);
    mantle.quaternion.identity();
    own(hood.quaternion, 0.3);
    // The chest's whole turn in the scan's axes, which the arms must undo.
    return trunk;
  }
  // Where one ankle is at a point of its cycle, measured from under the hip.
  // The heel lands, the sole lies still on the ground, then he rolls off his toes.
  function step(f, l, g, out) {
    const { reach, duty, back, run, fast } = g;
    const planted = (k) => {
      const tip = mix(-0.32, -0.06, run) * (1 - ramp(0, 0.2, k)) + mix(0.62, 0.72, run) * ramp(mix(0.5, 0.45, run), 1.04, k);
      const at = tip / 0.05 + 10, i = min(31, max(0, floor(at))), a = l.roll[i], b = l.roll[i + 1];
      out.tip = tip;
      out.z = reach * (0.5 - k) - back + mix(a.z, b.z, at - i);
      out.y = mix(a.y, b.y, at - i);
      return out;
    };
    if (f < duty) return planted(f / duty);
    const k = (f - duty) / (1 - duty);
    planted(1); const z0 = out.z, y0 = out.y, t0 = out.tip;
    planted(0); const z1 = out.z, y1 = out.y, t1 = out.tip;
    const v0 = -reach * 0.12, v1 = -reach * 0.3 * (1 - duty), k2 = k * k, k3 = k2 * k;
    out.z = z0 * (2 * k3 - 3 * k2 + 1) + v0 * (k3 - 2 * k2 + k) + z1 * (3 * k2 - 2 * k3) + v1 * (k3 - k2);
    out.y = mix(y0, y1, ramp(0, 0.75, k)) + mix(0.06, mix(0.27, 0.42, fast), run) * sin(PI * k ** mix(0.9, 0.78, run)) ** mix(1, 1.25, run);
    out.tip = mix(t0, 0, ramp(0, mix(0.6, 0.85, run), k)) + t1 * ramp(0.6, 1, k);
    return out;
  }
  const at = { z: 0, y: 0, tip: 0 };
  function afoot(t, m) {
    const v = m.pace, go = ramp(0.05, 1, v), run = ramp(2.5, 3.7, v), fast = ramp(4.6, 8, v);
    const stride = mix(mix(1, 1.6, ramp(0.4, 2.1, v)), mix(2.75, 4.2, fast), run), duty = mix(0.61, mix(0.34, 0.25, fast), run);
    m.stride = stride;
    const g = { reach: stride * duty, duty, run, fast, back: mix(-0.01, 0.1, run) }, w = 2 * PI * m.phase;
    const wide = mix(1, 1.6, ramp(0.4, 2.1, v)) * 0.61, stroll = { reach: wide, duty: 0.61, run: 0, fast: 0, back: -0.01 };
    // Walking, the hips ride over a nearly straight leg: highest as it passes
    // under him, lowest with both feet down. Running they dip onto the foot
    // and rise in the air.
    let mean = 0, a2 = 0, b2 = 0;
    const N = 20, L = min(...legs.map((l) => l.L1 + l.L2)), sole = (legs[0].sole + legs[1].sole) / 2;
    if (run < 1) for (let i = 0; i < N; i++) {
      let top = 9;
      for (const l of legs) {
        const f = (i / N + (l.s > 0 ? 0 : 0.5)) % 1;
        if (f < 0.56) { step(f, l, stroll, at); top = min(top, at.y + sqrt((0.993 * L) ** 2 - at.z ** 2)); }
      }
      const h = top - L - sole;
      mean += h / N; a2 += (2 / N) * h * cos((4 * PI * i) / N); b2 += (2 / N) * h * sin((4 * PI * i) / N);
    }
    const walk = mean - 0.006 + (a2 * cos(2 * w) + b2 * sin(2 * w)) * 0.85;
    const jog = -0.05 - 0.02 * fast - mix(0.036, 0.045, fast) * cos(2 * w - 2 * PI * duty);
    const breath = sin(t * 1.7), idle = 1 - go, shift = idle * 0.012 * sin(t * 0.42);
    const twist = go * mix(0.1, 0.16, run) * cos(w), lean = go * mix(0, mix(0.07, 0.17, fast), run), sway = go * 0.025 * sin(w - 0.3);
    const parent = torso(lean, twist, sway, breath, idle * 0.22 * sin(t * 0.31) * ramp(0.2, 0.9, sin(t * 0.13)), -0.08);
    const base = V(shift + go * mix(0.018, 0.008, run) * sin(w), go * mix(walk, jog, run) - idle * 0.004, 0);
    pelvis.position.add(base);
    for (const l of legs) {
      const f = (((m.phase + (l.s > 0 ? 0 : 0.5)) % 1) + 1) % 1, hipAt = HIPS.clone().add(base);
      hipAt.x += l.s * 0.085; hipAt.z += go * l.s * 0.035 * cos(w); hipAt.y -= 0.004;
      step(f, l, g, at);
      // Standing still, one foot rests a little ahead of the other.
      const foot = V(HIPS.x + l.s * mix(0.105, mix(0.07, 0.045, run), go), HIPS.y - HEIGHT + mix(l.sole, at.y, go), HIPS.z + mix(l.s * 0.04, at.z, go));
      leg(l, hipAt, foot, at.tip * go, mix(0.22, 0.1, go));
    }
    for (const a of arms) {
      const swing = -a.s * cos(w - 0.25);
      arm(a, parent, 0.03 * idle + go * (mix(0.05, -0.2, run) + mix(0.36, mix(0.5, 0.72, fast), run) * swing) + idle * 0.015 * breath, mix(0.16, mix(0.26 + 0.12 * swing, 1.4 + 0.22 * swing, run), go), mix(0.13, 0.16, run) + 0.008 * breath, mix(0.32, 0.75, run), mix(0.2, 0.36, run));
    }
    // The cloak trails with speed and is pushed by the legs.
    const trail = mix(0, mix(0.1, mix(0.42, 0.62, fast), run), go), flap = go * mix(0.02, 0.06, run);
    cape.quaternion.setFromEuler(e.set(-0.5 + trail * 0.75 - lean * 0.6 + flap * sin(2 * w) + 0.012 * breath, 0, go * 0.04 * sin(w)));
    hem.quaternion.setFromEuler(e.set(-0.2 + trail * 0.5 + flap * 1.6 * sin(2 * w - 1.1), 0, go * 0.06 * sin(w - 0.8)));
    return HEIGHT;
  }
  function afloat(t, m) {
    // From treading water to a breaststroke with a slow flutter of the legs.
    const go = ramp(0.2, 1.8, m.pace), w = m.stroke * 2 * PI, pull = 0.5 - 0.5 * cos(w), tread = 1 - go;
    const parent = torso(mix(0.12, 0.05, go), 0.04 * sin(w) * tread, 0, sin(t * 1.5), 0, mix(0.05, -0.75, go));
    for (const l of legs) {
      const k = sin(t * mix(2.6, 6.5, go) + (l.s > 0 ? 0 : PI)), hipAt = HIPS.clone();
      hipAt.x += l.s * 0.085; hipAt.y -= 0.01;
      const foot = V(HIPS.x + l.s * mix(0.17, 0.09, go), HIPS.y - mix(0.7 + 0.06 * k, 0.83, go), HIPS.z + mix(0.12 + 0.17 * k, 0.17 * k - 0.03, go));
      leg(l, hipAt, foot, mix(0.45, 1.25, go), 0.12);
    }
    for (const a of arms) arm(a, parent, mix(0.75 + 0.12 * sin(t * 2.2), mix(2.75, 0.7, ramp(0, 1, pull)), go), mix(0.9, mix(0.15, 1.1, sin(w / 2) ** 2), go), mix(0.65 + 0.2 * sin(t * 2.2 + a.s), 0.12 + 0.75 * sin(w / 2) ** 2 * (0.6 + 0.4 * sin(w)), go), 0.12, 0.1);
    cape.quaternion.setFromEuler(e.set(-0.32 + 0.09 * sin(t * 1.9), 0, 0.05 * sin(t * 1.3)));
    hem.quaternion.setFromEuler(e.set(-0.05 + 0.17 * sin(t * 1.9 - 1.2), 0, 0.08 * sin(t * 1.3 - 1)));
  }
  let mode = "foot", since = 9;
  return {
    body, parts, HEIGHT, memory,
    // Where the body stands inside its holder, with the hips at the holder's origin.
    offset: HIPS.clone().negate(), turn: TURN,
    reset() { drape.scale.z = 1; limbs.forEach((b) => (b.scale.y = 1)); parts.forEach((b, i) => { b.position.copy(rest[i][0]); b.quaternion.copy(rest[i][1]); }); },
    // `seat` is 1 on the broom and 0 on foot. `ride` poses the rider's arms.
    pose(dt, t, { pace = 0, swimming = false, seat = 0, ride }) {
      const m = memory, next = swimming ? "swim" : "foot";
      m.pace += (pace - m.pace) * (1 - exp(-dt * 9));
      m.phase = (m.phase + (dt * m.pace) / (m.stride || 1.5)) % 1;
      m.stroke = (m.stroke + dt * mix(0.35, 0.8, ramp(1, 9, m.pace))) % 1;
      if (next !== mode) { snap().forEach(([p, q], i) => { held[i][0].copy(p); held[i][1].copy(q); }); mode = next; since = 0; }
      since += dt;
      if (seat < 1) (swimming ? afloat : afoot)(t, m);
      if (since < 0.45) { const k = ramp(0, 0.45, since); parts.forEach((b, i) => { b.position.lerpVectors(held[i][0], b.position, k); b.quaternion.slerpQuaternions(held[i][1], b.quaternion, k); }); }
      if (seat < 1) { drape.scale.z = FLAT; for (const b of limbs) b.scale.y = LONGER; }
      if (seat > 0) {
        const stand = seat < 1 && snap();
        this.reset();
        for (const b of limbs) b.scale.y = mix(LONGER, 1, seat);
        drape.scale.z = mix(FLAT, 1, seat);
        ride?.();
        if (stand) parts.forEach((b, i) => { b.position.lerpVectors(stand[i][0], b.position, seat); b.quaternion.slerpQuaternions(stand[i][1], b.quaternion, seat); });
      }
    },
  };
}
