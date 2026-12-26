// Movements worked out here for animals whose files came without them. The cat
// arrived with a washing clip only, the bird with a wingbeat only. Each pose
// starts from the skeleton's rest position and moves whole limbs in world space.
import * as T from "three";
const { sin, cos, PI, min, max, sqrt, acos, atan2, exp } = Math;
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), wrap = (t) => ((t % 1) + 1) % 1;
// A soft rise and fall between two moments of a cycle.
const swell = (t, a, b) => (t < a || t > b ? 0 : sin((PI * (t - a)) / (b - a)) ** 2);

function skeleton(scene) {
  let skin;
  scene.traverse((o) => { if (o.isSkinnedMesh) skin ??= o.skeleton; });
  const bones = skin.bones, short = (n) => n.replace(/(_0\d+)?_\d+$/, ""), rest = new Map(bones.map((b, i) => [b, skin.boneInverses[i].clone().invert()]));
  const named = Object.fromEntries(bones.map((b) => [short(b.name), b])), below = new Map(bones.map((b) => { const l = []; b.traverse((o) => rest.has(o) && l.push(o)); return [b, l]; }));
  const now = new Map(bones.map((b) => [b, new T.Matrix4()])), bone = (n) => named[n] ?? (() => { throw Error("No bone " + n); })();
  const self = {
    bone, below: (n) => below.get(bone(n)),
    rest: (n) => V().setFromMatrixPosition(rest.get(bone(n))),
    at: (n) => V().setFromMatrixPosition(now.get(bone(n))),
    // Begin from the rest pose, or from what the file's own clip has just set.
    begin(own) { for (const b of bones) now.get(b).copy(own ? b.matrixWorld : rest.get(b)); },
    apply(list, m) { for (const b of list) now.get(b).premultiply(m); },
    move(n, x, y, z) { self.apply(self.below(n), new T.Matrix4().makeTranslation(x, y, z)); },
    turn(n, axis, a, pivot = self.at(n)) {
      self.apply(self.below(n), new T.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(new T.Matrix4().makeRotationAxis(axis, a)).multiply(new T.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)));
    },
    reset(n) { for (const b of self.below(n)) now.get(b).copy(rest.get(b)); },
    // Sends the joint to `to` and three rest directions to three new ones.
    map(n, from, to, a, b) {
      const o = new T.Matrix4().makeBasis(...a).setPosition(from), p = new T.Matrix4().makeBasis(...b).setPosition(to);
      self.apply(self.below(n), p.multiply(o.invert()));
    },
    finish() { for (const b of bones) b.matrixWorld.copy(now.get(b)); },
  };
  return self;
}

function cat(rig, own) {
  const legs = [
    { hind: true, phase: 0, n: ["j_l_femur", "j_l_knee", "j_l_ankle", "j_l_ball"] }, { hind: false, phase: 0.25, n: ["j_l_humerous", "j_l_elbow", "j_l_wrist", "j_l_palm"] },
    { hind: true, phase: 0.5, n: ["j_r_femur", "j_r_knee", "j_r_ankle", "j_r_ball"] }, { hind: false, phase: 0.75, n: ["j_r_humerous", "j_r_elbow", "j_r_wrist", "j_r_palm"] },
  ];
  const face = (n, child, dx, dy) => { const a = rig.at(n), b = rig.at(child); rig.turn(n, Z, atan2(dy, dx) - atan2(b.y - a.y, b.x - a.x)); };
  // Puts one paw at x, y. `heel` tips the lowest bone, `pad` the paw itself.
  function plant({ n: [h, k, a, p], hind }, x, y, heel = 0, pad = 0) {
    const H = rig.at(h), K0 = rig.rest(k), A0 = rig.rest(a), P0 = rig.rest(p), H0 = rig.rest(h);
    const ox = P0.x - A0.x, oy = P0.y - A0.y, ax = x - (ox * cos(heel) - oy * sin(heel)), ay = y - (ox * sin(heel) + oy * cos(heel));
    const l1 = K0.distanceTo(H0), l2 = A0.distanceTo(K0), dx = ax - H.x, dy = ay - H.y, d = clamp(sqrt(dx * dx + dy * dy), Math.abs(l1 - l2) * 1.02, (l1 + l2) * 0.998);
    // Knees bend forward and elbows back.
    const lean = acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * (hind ? 1 : -1), base = atan2(dy, dx) + lean;
    face(h, k, cos(base), sin(base));
    const K = rig.at(k);
    face(k, a, ax - K.x, ay - K.y);
    face(a, p, ox * cos(heel) - oy * sin(heel), ox * sin(heel) + oy * cos(heel));
    // The paw keeps its own slope to the ground.
    const tip = p.replace("ball", "toe").replace("palm", "finger"), r = rig.rest(tip).sub(P0);
    face(p, tip, r.x * cos(pad) - r.y * sin(pad), r.x * sin(pad) + r.y * cos(pad));
  }
  const tail = (lift, curl, sway, w = 0) => { for (let i = 1; i < 7; i++) { rig.turn("j_tail_" + i, Z, i === 1 ? -lift : -curl(i)); rig.turn("j_tail_" + i, Y, sway * sin(w - i * 0.7) * (0.4 + 0.15 * i)); } };
  const neck = (up, side) => { for (const [n, k] of [["j_neck_base", 0.3], ["j_neck_1", 0.3], ["j_head", 0.4]]) { rig.turn(n, Y, side * k); rig.turn(n, Z, up * k); } };
  const home = Object.fromEntries(legs.map((l) => [l.n[3], rig.rest(l.n[3])]));
  function gait(t, { step, duty, lift, bob, low = 0, phases }) {
    const w = 2 * PI * t;
    rig.begin();
    rig.move("j_root", 0, -low - bob + bob * cos(2 * w + 0.6), 0);
    rig.turn("j_hips", Y, 0.07 * sin(w + 0.5));
    rig.turn("j_spine_2", Y, -0.06 * sin(w + 0.5));
    rig.turn("j_spine_4", Z, 0.02 * sin(2 * w));
    legs.forEach((l, i) => {
      const f = wrap(t + (phases ? phases[i] : l.phase)), p = home[l.n[3]];
      let x, y = 0, heel, pad = 0;
      if (f < duty) { const q = f / duty; x = 0.5 - q; const push = smooth((q - 0.62) / 0.38); heel = -(l.hind ? 0.5 : 0.35) * push; y = 0.5 * push; pad = -0.5 * push; }
      else { const q = (f - duty) / (1 - duty), up = sin(PI * q ** 0.8); x = -0.5 + smooth(q); y = lift * up + 0.5 * (1 - smooth(q * 3)); heel = -(l.hind ? 0.5 : 0.35) * (1 - smooth(q * 1.6)) - (l.hind ? 0.25 : 0.95) * up; pad = -0.5 * (1 - smooth(q * 2)) - (l.hind ? 0.3 : 0.9) * up; }
      plant(l, p.x + x * step + (l.hind ? 0.6 : -0.4), p.y + y, heel, pad);
    });
    neck(-0.12 + 0.03 * sin(2 * w + 1), -0.04 * sin(w));
  }
  const stand = (t) => {
    const w = 2 * PI * t;
    rig.begin();
    rig.move("j_root", 0, -0.35 - 0.1 * cos(w * 2), 0);
    for (const l of legs) plant(l, home[l.n[3]].x, home[l.n[3]].y);
    neck(0.05, 0.5 * swell(t, 0.1, 0.55) - 0.6 * swell(t, 0.5, 0.95));
    tail(0.15, (i) => (i > 3 ? -0.25 : 0.16), 0.16, w);
  };
  const crouch = (t, head) => {
    const w = 2 * PI * t;
    rig.begin();
    rig.move("j_root", 0, -8.7 + 0.1 * cos(w), 0);
    rig.turn("j_spine_3", Z, 0.05);
    for (const l of legs) l.hind ? plant(l, -6.6, 0.9, 0.62, 0) : plant(l, 5.4, 0.9, 1.05, 0.05);
    neck(head, 0.25 * swell(t, 0.2, 0.7) * (head < -0.3 ? 0 : 1));
    // The tail lies on the ground and wraps forward round one side.
    rig.turn("j_tail_1", Z, 0.5);
    rig.turn("j_tail_3", Z, -0.5);
    for (let i = 2; i < 7; i++) rig.turn("j_tail_" + i, Y, 0.5);
  };
  return {
    Stand: { length: 6, pose: stand },
    Walk: { length: 0.66, pose(t) { gait(t, { step: 11.5, duty: 0.64, lift: 1.9, bob: 0.22, low: 0.15 }); tail(0.85, (i) => (i < 4 ? 0.14 : -0.24), 0.1, 2 * PI * t); } },
    Trot: { length: 0.36, pose(t) { gait(t, { step: 13, duty: 0.46, lift: 3, bob: 0.4, low: 0.5, phases: [0, 0.5, 0.5, 0] }); tail(0.3, () => 0.03, 0.07, 2 * PI * t); } },
    Sit: { length: 5, pose(t) {
      own(0);
      rig.begin(true);
      const w = 2 * PI * t;
      neck(1.35 + 0.03 * sin(w * 2), 0.65 * swell(t, 0.05, 0.5) - 0.75 * swell(t, 0.45, 0.95));
      rig.turn("j_tail_5", Y, 0.3 * sin(w * 2)); rig.turn("j_tail_6", Y, 0.4 * sin(w * 2 - 0.8));
    } },
    Wash: { length: 6, pose(t) { own(t * 6); rig.begin(true); } },
    Loaf: { length: 5, pose: (t) => crouch(t, 0.05) },
    Doze: { length: 4, pose: (t) => crouch(t, -0.75) },
  };
}

function bird(rig, own) {
  const unit = (x, y, z, k = 1) => V(x, y, z).normalize().multiplyScalar(k);
  // Folding a wing with three bones needs the feathers gathered as well as turned:
  // each part is laid as a narrow plate along the flank.
  function fold(open = 0) {
    for (const [s, e] of [["L", 1], ["R", -1]]) {
      const [S, E, W, F] = ["bd_Shoulder_", "Elbow_", "Wrist_", "IndexFinger1_"].map((n) => rig.rest(n + s)), m = (v) => v.set(v.x * e, v.y, v.z);
      const up = V(0, 1, 0), back = V(0, 0, -1);
      const E2 = m(V(1.5, 6.15, -1.4)), W2 = m(V(1.9, 5.3, 0.35)), out = m(V(0.36, 0.12, 0.05));
      rig.map("bd_Shoulder_" + s, S, m(V(1.0, 6.15, 1.5)), [E.clone().sub(S).normalize(), up, back], [E2.clone().sub(m(V(1.0, 6.15, 1.5))).normalize().multiplyScalar(0.7), out, unit(0, 0.1, -1, 0.4)]);
      // Undo what the parent did, then lay the next part.
      for (const [n, from, to, dir, dir2, chord] of [["Elbow_", E, E2, W.clone().sub(E), W2.clone().sub(E2), unit(-0.1 * e, 0.2, -1, 0.85)], ["Wrist_", W, W2, F.clone().sub(W), m(V(-0.1, 0.06, -1)), unit(-0.12 * e, 0.5, -0.5, 0.36)]]) {
        rig.reset(n + s);
        rig.map(n + s, from, to, [dir.clone().normalize(), up, back], [dir2.clone().normalize().multiplyScalar(n === "Wrist_" ? 0.86 : dir2.length() / dir.length()), out, chord]);
      }
    }
    // The tail closes too.
    const T1 = rig.rest("Tail1_M");
    rig.apply(rig.below("Tail1_M"), new T.Matrix4().makeTranslation(T1.x, T1.y, T1.z).multiply(new T.Matrix4().makeScale(0.5, 1, 1)).multiply(new T.Matrix4().makeTranslation(-T1.x, -T1.y, -T1.z)));
  }
  const hips = V(0, 2.7, -1.6);
  function body(pitch, drop = 0) {
    rig.turn("Root_M", X, pitch, hips);
    rig.move("Root_M", 0, drop, 0);
    for (const s of ["L", "R"]) rig.reset("Hip_" + s);
  }
  const head = (pitch, yaw, z = 0) => { rig.turn("Neck_M", X, pitch * 0.5); rig.turn("Head_M", X, pitch * 0.5); rig.turn("Neck_M", Y, yaw * 0.35); rig.turn("Head_M", Y, yaw * 0.65); if (z) rig.move("Neck_M", 0, 0, z); };
  // Small birds look about in quick turns with stillness between.
  const glance = (t, list) => { let a = list.at(-1)[1]; for (const [when, to] of list) a += (to - a) * smooth((t - when) / 0.03); return a; };
  return {
    Stand: { length: 5, pose(t) { rig.begin(); fold(); body(-0.42 + 0.012 * sin(2 * PI * t * 3)); head(0.42 + 0.06 * sin(2 * PI * t), glance(t, [[0.08, 0.6], [0.27, -0.2], [0.42, -0.85], [0.6, 0.1], [0.78, 0.45], [0.92, 0]])); } },
    Peck: { length: 1.7, pose(t) {
      const dip = max(swell(t, 0.05, 0.3), swell(t, 0.3, 0.52)) + 0.55 * swell(t, 0.02, 0.62);
      rig.begin(); fold(); body(-0.42 + 0.95 * clamp(dip)); head(0.4 + 0.5 * clamp(dip), glance(t, [[0.66, 0.5], [0.8, -0.4], [0.94, 0]]));
    } },
    Walk: { length: 0.44, pose(t) {
      const w = 2 * PI * t;
      rig.begin(); fold(); body(-0.3, 0.06 * cos(2 * w));
      // The head stays behind for half of each step, then jerks forward.
      head(0.32, 0, 0.42 * (wrap(2 * t) < 0.62 ? 1 - 2 * wrap(2 * t) / 0.62 : -1 + 2 * smooth((wrap(2 * t) - 0.62) / 0.38)));
      for (const [s, k] of [["L", 0], ["R", 0.5]]) { const f = wrap(t + k), swing = f < 0.6 ? 1 - 2 * f / 0.6 : -1 + 2 * smooth((f - 0.6) / 0.4); rig.turn("Hip_" + s, X, -0.42 * swing); rig.turn("Ankle_" + s, X, 0.42 * swing + 0.7 * swell(f, 0.6, 1)); rig.move("Hip_" + s, 0, 0.32 * swell(f, 0.6, 1), 0); }
    } },
    Fly: { length: null, pose(t, clip) { own(t * clip.duration); rig.begin(true); } },
  };
}

// Returns { clips, pose(name, seconds) }. Bone world matrices are left ready to read.
export function motions(kind, gltf) {
  const { scene, animations } = gltf, mixer = new T.AnimationMixer(scene), action = mixer.clipAction(animations[0]);
  const own = (time) => { action.reset().play(); mixer.setTime(time); scene.updateMatrixWorld(true); };
  scene.updateMatrixWorld(true);
  const rig = skeleton(scene), clips = { cat, bird }[kind](rig, own);
  for (const c of Object.values(clips)) c.length ??= animations[0].duration;
  return { clips, pose(name, time) { const c = clips[name]; c.pose(wrap(time / c.length), animations[0]); rig.finish(); } };
}
