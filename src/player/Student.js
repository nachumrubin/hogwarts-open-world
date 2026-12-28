// The player. One rigged model stands, walks, runs, swims and rides. The clips
// are baked by tools/player.py. His robe hangs from seven strips that swing on
// their own, and the riding pose is set here to fit the broom.
import { muffs } from "../castle/Muffs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const { sin, cos, min, max, sqrt, exp, hypot, PI } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const Q = () => new T.Quaternion();
const X = V(1, 0, 0), UP = V();
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Turns that lay a limb along `down` with its hinge along `side`.
const basis = new T.Matrix4(), bx = V(), by = V(), bz = V();
export function frame(q, down, side) {
  by.copy(down).normalize().negate();
  bx.copy(side).addScaledVector(by, -side.dot(by)).normalize();
  bz.crossVectors(bx, by);
  return q.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
}

export const STRIPS = ["FrontR", "SideR", "BackR", "Back", "BackL", "SideL", "FrontL"];
// The way each strip faces, and so the way a leg pushes it.
const FACING = { FrontR: [-0.7, 0, 0.7], SideR: [-1, 0, -0.1], BackR: [-0.2, 0, -1], Back: [0, 0, -1], BackL: [0.2, 0, -1], SideL: [1, 0, -0.1], FrontL: [0.7, 0, 0.7] };
export function robe(bones, body, coarse = false) {
  const hips = bones.Hips;
  const strips = STRIPS.map((name) => {
    const joints = [1, 2, 3].map((k) => bones[name + k]);
    // Offsets from the hips while standing.
    const at = [joints[0].position.clone()];
    at.push(at[0].clone().add(joints[1].position));
    at.push(at[1].clone().add(joints[2].position));
    at.push(at[2].clone().add(joints[2].position));
    const out = V(...FACING[name]).normalize();
    return { joints, at, out, p: at.map((v) => v.clone()), was: at.map((v) => v.clone()), long: [0, 1, 2].map((k) => at[k + 1].distanceTo(at[k])) };
  });
  const gaps = strips.slice(1).map((s, i) => s.at.map((v, k) => v.distanceTo(strips[i].at[k])));
  const limbs = ["L", "R"].flatMap((s) => [["Thigh", "Shin", 0.17, 0.155], ["Shin", "Foot", 0.16, 0.165]].map(([a, b, r0, r1]) => ({ a: bones[a + s], b: bones[b + s], r0, r1, from: V(), to: V() })));
  const inverse = Q(), whole = Q(), turned = Q(), base = Q(), mid = V(), to = V(), d = V(), air = V(), last = V(), goal = V(), out = V(), dir = V(), rest = V(), m = new T.Matrix4();
  let fresh = true, time = 0;
  // Everything is worked out in world directions around his hips.
  // `ease`: 0 hangs, 1 floats in water. `over(p)` keeps cloth above the broom.
  function step(dt, wind, ease, seat, over) {
    for (const [i, s] of strips.entries()) {
      out.copy(s.out).applyQuaternion(whole);
      for (let k = 1; k < 4; k++) {
        const p = s.p[k];
        d.copy(p).sub(s.was[k]).multiplyScalar(exp(-dt * 3.4));
        s.was[k].copy(p);
        p.add(d);
        p.y -= 9.8 * (1 - ease) * dt * dt;
        const flap = 1 + 0.3 * sin(time * 7 + i * 1.7 + k) * min(1, wind.length() / 14);
        p.addScaledVector(wind, -3.2 * flap * dt * dt);
        // The cloth remembers its cut a little, most near the waist.
        goal.copy(s.at[k]).applyQuaternion(turned);
        p.lerp(goal, 1 - exp(-dt * [0, 7, mix(2.8, 1.2, seat) + ease * 3, mix(1.7, 0.5, seat) + ease * 2.4][k]));
      }
    }
    for (let round = 0; round < 3; round++) {
      strips.forEach((s, i) => {
        for (let k = 1; k < 4; k++) {
          d.copy(s.p[k]).sub(s.p[k - 1]);
          s.p[k].copy(s.p[k - 1]).addScaledVector(d, s.long[k - 1] / max(1e-4, d.length()));
          if (i) {
            const n = strips[i - 1].p[k], gap = gaps[i - 1][k];
            d.copy(s.p[k]).sub(n);
            const now = max(1e-4, d.length()), wish = min(gap * 1.25, max(gap * 0.62, now));
            if (k < 4) { d.multiplyScalar(((wish - now) / now) * 0.5); s.p[k].add(d); n.sub(d); }
          }
        }
      });
      // Legs push the robe outwards, never through to the other side.
      for (const s of strips) {
        out.copy(s.out).applyQuaternion(whole);
        for (let k = 1; k < 4; k++) for (const l of limbs) {
          const p = s.p[k];
          d.copy(l.to).sub(l.from);
          // Compare with the leg at the cloth's own height, however far it swings.
          const long = d.length(), steep = Math.abs(d.y) / long, level = steep > 0.4;
          const free = level ? (p.y - l.from.y) / d.y : mid.copy(p).sub(l.from).dot(d) / (long * long);
          if (level && (free < -0.25 || free > 1.2)) continue;
          const t = min(1, max(0, free)), r = (s.out.z < -0.5 ? 1 : 0.72) * mix(l.r0, l.r1, t) / (level ? max(0.6, steep) : 1);
          mid.copy(l.from).addScaledVector(d, level ? free : t).sub(p).negate();
          // Wider than the leg to the sides, so it cannot slip out between strips.
          const along = mid.dot(out);
          mid.addScaledVector(out, -along);
          const height = mid.y, off = height * height + (mid.lengthSq() - height * height) * (s.out.z < -0.5 ? 0.2 : 0.55);
          if (off < r * r) { const need = sqrt(r * r - off) - along; if (need > 0 && need < 0.6) p.addScaledVector(out, need); }
        }
        if (over) for (let k = 1; k < 4; k++) over(s.p[k]);
      }
    }
  }
  return (dt, jump, ease = 0, seat = 0, over = null) => {
    body.updateWorldMatrix(true, false);
    hips.updateMatrixWorld(true);
    const here = to.setFromMatrixPosition(hips.matrixWorld);
    if (jump || last.distanceTo(here) > 3 + dt * 80) fresh = true;
    if (dt > 0) { d.copy(here).sub(last).divideScalar(max(dt, 1e-3)); if (fresh) d.set(0, 0, 0); if (d.length() > 13) d.setLength(13); air.lerp(d, 1 - exp(-dt * 9)); }
    last.copy(here);
    hips.getWorldQuaternion(whole);
    // Bent over, the robe still falls nearly straight down from the waist.
    body.getWorldQuaternion(base);
    turned.copy(base).slerp(whole, max(0.45, ease));
    for (const l of limbs) { l.from.setFromMatrixPosition(l.a.matrixWorld).sub(here); l.to.setFromMatrixPosition(l.b.matrixWorld).sub(here); }
    for (const s of strips) {
      s.p[0].copy(s.at[0]).applyQuaternion(whole);
      if (fresh) for (let k = 1; k < 4; k++) { s.p[k].copy(s.at[k]).applyQuaternion(turned); s.was[k].copy(s.p[k]); }
    }
    if (dt > 0) { const n = min(4, max(1, Math.ceil(dt / (coarse ? 0.036 : 0.017)))), h = min(dt / n, coarse ? 0.036 : 0.025); for (let i = 0; i < n; i++) { time += h; step(h, air, ease, seat, over && ((p) => over(p, here))); } }
    fresh = false;
    for (const s of strips) {
      let above = whole;
      s.joints.forEach((j, k) => {
        rest.copy(s.at[k + 1]).sub(s.at[k]).applyQuaternion(whole).normalize();
        dir.copy(s.p[k + 1]).sub(s.p[k]).normalize();
        const q = (j.userData.turn ??= Q()).setFromUnitVectors(rest, dir).multiply(whole);
        j.quaternion.copy(inverse.copy(above).invert()).multiply(q);
        above = q;
      });
    }
  };
}

// His strides, for others to borrow.
export const gaits = {};
export async function student() {
  const data = globalThis.highlandSport?.["student.glb"];
  const { scene: body, animations } = await new GLTFLoader(new T.LoadingManager()).loadAsync(data || import.meta.env.BASE_URL + "player/student.glb");
  const bones = {};
  body.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material.map) o.material.map.anisotropy = 8; }
  });
  const list = Object.values(bones), rest = list.map((b) => b.quaternion.clone()), home = bones.Hips.position.clone();
  // Where every joint stands, measured from the ground between his feet.
  body.updateMatrixWorld(true);
  const place = {};
  for (const [name, b] of Object.entries(bones)) place[name] = b.getWorldPosition(V());
  for (const clip of animations) gaits[clip.name] = clip;
  const mixer = new T.AnimationMixer(body), acts = {};
  for (const clip of animations) {
    const a = (acts[clip.name] = mixer.clipAction(clip));
    a.play();
    a.setEffectiveWeight(clip.name === "Idle" ? 1 : 0);
  }
  const length = (n) => acts[n].getClip().duration;
  // Metres covered in one full stride, measured from the planted foot.
  const STRIDE = { Walk: 1.385, Jog: 5.02, Sprint: 5.47 };
  const hang = robe(bones, body);
  const memory = { phase: 0, pace: 0, stroke: 0, swim: 0 };

  // ---- riding
  const world = {}, spin = new T.Euler(), q1 = Q(), q2 = Q(), a1 = V(), a2 = V(), a3 = V(), a4 = V();
  const chainOf = (name) => bones[name].parent.name;
  const set = (name, q) => { (world[name] ??= Q()).copy(q); const up = world[chainOf(name)]; bones[name].quaternion.copy(up ? q1.copy(up).invert().multiply(q) : q); };
  const where = {};
  const locate = (name) => { const up = chainOf(name); return (where[name] ??= V()).copy(place[name]).sub(place[up]).applyQuaternion(world[up]).add(where[up]); };
  function limb(names, goal, pole, side, end) {
    const [a, b, c] = names, l1 = place[a].distanceTo(place[b]), l2 = place[b].distanceTo(place[c]);
    const from = locate(a), d = a1.copy(goal).sub(from), D = min(d.length(), (l1 + l2) * 0.998);
    d.normalize();
    const bend = a2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    const along = (l1 * l1 + D * D - l2 * l2) / (2 * D), u = a3.copy(d).multiplyScalar(along).addScaledVector(bend, sqrt(max(0, l1 * l1 - along * along))), w = a4.copy(d).multiplyScalar(D).sub(u);
    const lay = (name, next, dir) => { const was = frame(Q(), V().copy(place[next]).sub(place[name]), side.was); return frame(Q(), dir, side.now).multiply(was.invert()); };
    const upper = lay(a, b, u), lower = lay(b, c, w);
    set(a, upper); locate(b); set(b, lower); locate(c);
    if (end) set(c, end);
  }
  // `shaft(z, out)` gives the broom's centre line in his own space.
  function ride(t, shaft, bank, dive) {
    list.forEach((b, i) => b.quaternion.copy(rest[i]));
    const breath = sin(t * 1.9) * 0.012, turn = (x, y = 0, z = 0) => q2.setFromEuler(spin.set(x, y, z, "YXZ"));
    const hips = shaft(0, V());
    hips.y += 0.115;
    hips.z = 0;
    (where.Hips ??= V()).copy(hips);
    bones.Hips.position.copy(hips);
    const lean = 0.1 + dive * 0.12;
    set("Hips", turn(0.5 + lean, 0, 0));
    for (const [name, x] of [["Spine1", 0.68], ["Spine2", 0.8], ["Chest", 0.88 + breath]]) { locate(name); set(name, turn(x + lean, 0, -bank * 0.12)); }
    locate("Neck"); set("Neck", turn(0.5 + lean * 0.5, -bank * 0.12, 0)); locate("Head"); set("Head", turn(0.02, -bank * 0.25, -bank * 0.15));
    for (const [n, s] of [["L", 1], ["R", -1]]) {
      set("Clavicle" + n, turn(0.85 + lean, -s * 0.22, 0)); locate("Clavicle" + n);
      // One hand ahead of the other, wrists over the shaft.
      const hold = shaft(s > 0 ? 0.6 : 0.74, V()).add(V(s * 0.03, 0.055, -0.075));
      limb(["Arm" + n, "Forearm" + n, "Hand" + n], hold, V(s * 0.75, -0.5, -0.45), { was: V(0, 0, 1), now: V(s * 0.35, 0.5, 0.75) });
      const palm = frame(Q(), V().copy(place["Fingers" + n]).sub(place["Hand" + n]), V(0, 0, 1)).invert();
      set("Hand" + n, frame(q2, V(-s * 0.25, -0.35, 0.9), V(-s, 0.35, 0.1)).clone().multiply(palm));
      const curl = (name, a) => bones[name + n].quaternion.setFromAxisAngle(V(0, 0, s).normalize(), -a);
      curl("Fingers", 1.25); curl("Tips", 1.45);
      const foot = V(s * 0.17, hips.y - 0.5, -0.47);
      limb(["Thigh" + n, "Shin" + n, "Foot" + n], foot, V(s * 0.28, -0.35, 1), { was: X, now: V(1, 0, -s * 0.3) }, turn(1.15, s * 0.16, 0));
    }
  }
  // On Buckbeak's back: upright, knees round his shoulders, hands in the feathers of his neck.
  function straddle(t, going, bank) {
    list.forEach((b, i) => b.quaternion.copy(rest[i]));
    const turn = (x, y = 0, z = 0) => q2.setFromEuler(spin.set(x, y, z, "YXZ")), fast = ramp(3, 6.5, going), air = going < 0.05 ? sin(t * 1.9) * 0.012 : 0;
    const jolt = fast * 0.035 * sin(t * 12.5) + min(1, going) * (1 - fast) * 0.012 * sin(t * 6);
    const hips = V(0, 0.1 + max(0, jolt), 0), lean = 0.16 + 0.2 * fast;
    (where.Hips ??= V()).copy(hips); bones.Hips.position.copy(hips);
    set("Hips", turn(0.04 + lean * 0.6));
    for (const [name, x] of [["Spine1", 0.05], ["Spine2", 0.1], ["Chest", 0.14 + air]]) { locate(name); set(name, turn(x + lean, 0, -bank * 0.2)); }
    locate("Neck"); set("Neck", turn(0.08 + lean * 0.4, -bank * 0.15)); locate("Head"); set("Head", turn(0, -bank * 0.3, -bank * 0.12));
    for (const [n, s] of [["L", 1], ["R", -1]]) {
      set("Clavicle" + n, turn(0.1 + lean, -s * 0.12, 0)); locate("Clavicle" + n);
      limb(["Arm" + n, "Forearm" + n, "Hand" + n], V(s * 0.13, 0.36, 0.42), V(s * 0.8, -0.6, -0.3), { was: V(0, 0, 1), now: V(s * 0.3, 0.6, 0.6) });
      const palm = frame(Q(), V().copy(place["Fingers" + n]).sub(place["Hand" + n]), V(0, 0, 1)).invert();
      set("Hand" + n, frame(q2, V(-s * 0.15, -0.25, 0.9), V(-s, 0.35, 0.1)).clone().multiply(palm));
      for (const [name, a] of [["Fingers", 1.05], ["Tips", 1.2]]) bones[name + n].quaternion.setFromAxisAngle(V(0, 0, s), -a);
      limb(["Thigh" + n, "Shin" + n, "Foot" + n], V(s * 0.47, -0.52 + jolt * 0.5, 0.06), V(s * 0.75, 0.25, 1), { was: X, now: V(1, 0, -s * 0.55) }, turn(0.12, s * 0.35, 0));
    }
  }
  // Bends the arms until the hands are where they are wanted, all or part of the way.
  function put(arms, k) {
    body.updateWorldMatrix(true, true);
    for (const [n, goal, pole] of arms) {
      const arm = bones["Arm" + n], fore = bones["Forearm" + n], hand = bones["Hand" + n], from = body.worldToLocal(arm.getWorldPosition(V())), l1 = fore.position.length(), l2 = hand.position.length();
      const to = goal.sub(from), D = min(to.length(), (l1 + l2) * 0.99); to.normalize(); pole.addScaledVector(to, -pole.dot(to)).normalize();
      const along = (l1 * l1 + D * D - l2 * l2) / (2 * D), up = to.clone().multiplyScalar(along).addScaledVector(pole, sqrt(max(0, l1 * l1 - along * along))), low = to.multiplyScalar(D).sub(up), base = body.getWorldQuaternion(Q());
      for (const [b, next, way] of [[arm, fore, up], [fore, hand, low]]) {
        const was = b.getWorldQuaternion(Q()), now = next.position.clone().normalize().applyQuaternion(was), wish = way.normalize().applyQuaternion(base);
        const turn = Q().setFromUnitVectors(now, wish); b.quaternion.copy(b.parent.getWorldQuaternion(q2).invert().multiply(Q().slerp(turn, k)).multiply(was)); b.updateWorldMatrix(false, true);
      }
    }
  }
  const plain = list.map(() => Q()), plainHips = V(); let bowed = false, muff = null;
  const standing = V(), held = list.map(() => Q()), hipsHeld = V();
  return {
    body, HEIGHT: home.y, offset: home.clone().negate(), bones, memory,
    // `seat` is 1 on the broom and 0 on foot.
    pose(dt, t, { pace = 0, swimming = 0, seat = 0, shaft, bank = 0, dive = 0, jump = false, astride = 0, going = 0, bow = 0, busy = null, muffled = false }) {
      const m = memory;
      m.pace += (pace - m.pace) * (1 - exp(-dt * 8));
      const v = m.pace, move = ramp(0.08, 0.9, v), jog = v < 4.3 ? 0.5 * ramp(1.5, 4.3, v) : mix(0.5, 1, ramp(4.3, 6, v)), sprint = ramp(5.2, 8, v);
      const share = { Walk: 1 - jog, Jog: jog * (1 - sprint), Sprint: jog * sprint };
      const stride = share.Walk * STRIDE.Walk + share.Jog * STRIDE.Jog + share.Sprint * STRIDE.Sprint;
      if (v > 0.03) m.phase = (m.phase + (dt * max(v, 0.5)) / stride) % 1;
      const go = ramp(0.3, 1.8, v), wet = swimming, dry = 1 - wet;
      m.stroke = (m.stroke + (dt / length("Swim")) * mix(0.6, 1.35, ramp(2, 9, v))) % 1;
      const weigh = { Idle: dry * (1 - move), Tread: wet * (1 - go), Swim: wet * go };
      for (const n in share) weigh[n] = dry * move * share[n];
      for (const n in acts) {
        acts[n].setEffectiveWeight(weigh[n]);
        acts[n].time = (n in share ? m.phase : n === "Swim" ? m.stroke : (t / length(n)) % 1) * length(n);
      }
      if (muffled && !muff) { muff = muffs(0xb8323a); muff.position.set(0, 0.085, 0.012); bones.Head.add(muff); }
      if (muff) muff.visible = muffled;
      // The clips only write what has changed since they last wrote it, so a bow is taken off again first.
      if (bowed) { list.forEach((b, i) => b.quaternion.copy(plain[i])); bones.Hips.position.copy(plainHips); bowed = false; }
      if (seat < 1) {
        mixer.update(0);
        // In water the holder decides how deep he floats.
        bones.Hips.position.lerp(standing.copy(home), wet);
        // Hold the wide sleeves clear of the robe and his chin up.
        for (const [n, s] of [["ArmL", 1], ["ArmR", -1]]) bones[n].quaternion.premultiply(q1.setFromAxisAngle(UP.set(0, 0, 1), s * 0.09 * dry));
        bones.Head.quaternion.premultiply(q1.setFromAxisAngle(X, -0.07 * dry));
      }
      if (bow > 0.001 && seat < 0.01) {
        list.forEach((b, i) => plain[i].copy(b.quaternion)); plainHips.copy(bones.Hips.position); bowed = true;
        // From the hips, with a long back: the seat goes back, the legs stay straight, one hand comes to the waist.
        const tip = (n, x, y = 0, z = 0) => bones[n].quaternion.premultiply(q1.setFromEuler(spin.set(x * bow, y * bow, z * bow, "YXZ")));
        tip("Hips", 0.36); bones.Hips.position.z -= 0.13 * bow; bones.Hips.position.y -= 0.025 * bow;
        for (const n of ["ThighL", "ThighR"]) tip(n, -0.27);
        for (const n of ["FootL", "FootR"]) tip(n, -0.09);
        tip("Spine1", 0.12); tip("Spine2", 0.13); tip("Chest", 0.08); tip("Neck", -0.14); tip("Head", -0.4);
        put([["R", V(-0.02, 0.98, 0.3), V(-1, -0.5, -0.2)], ["L", V(0.3, 0.84, -0.22), V(1, 0.2, -0.6)]], bow);
      } else if (busy?.k > 0.001 && seat < 0.01) {
        // Something to do with both hands, and his eyes on it.
        list.forEach((b, i) => plain[i].copy(b.quaternion)); plainHips.copy(bones.Hips.position); bowed = true;
        for (const [n, x] of [["Chest", 0.1], ["Neck", 0.12], ["Head", 0.2]]) bones[n].quaternion.premultiply(q1.setFromAxisAngle(V(1, 0, 0), x * busy.k));
        put([["R", busy.right.clone(), V(-0.55, -1, -0.35)], ["L", busy.left.clone(), V(0.55, -1, -0.35)]], busy.k);
      }
      if (seat > 0 && shaft) {
        const part = seat < 1;
        if (part) { list.forEach((b, i) => held[i].copy(b.quaternion)); hipsHeld.copy(bones.Hips.position); }
        ride(t, shaft, bank, dive);
        if (part) { list.forEach((b, i) => b.quaternion.copy(held[i].slerp(b.quaternion, seat))); bones.Hips.position.lerpVectors(hipsHeld, bones.Hips.position, seat); }
      }
      if (astride > 0) {
        list.forEach((b, i) => held[i].copy(b.quaternion)); hipsHeld.copy(bones.Hips.position);
        straddle(t, going, bank);
        list.forEach((b, i) => b.quaternion.copy(held[i].slerp(b.quaternion, astride))); bones.Hips.position.lerpVectors(hipsHeld, bones.Hips.position, astride);
      }
      // On an animal it spreads over the back and hangs down either flank.
      const drape = astride > 0.5 && ((p, here) => {
        a1.copy(p).add(here); body.worldToLocal(a1);
        const top = 0.05 + max(0, a1.z) * 0.9, x = a1.x / 0.44, y = (a1.y - top + 0.5) / 0.52, r = hypot(x, y);
        if (r >= 1 || a1.y < top - 0.75) return;
        const k = 1 / max(r, 0.05); a1.x = x * k * 0.44; a1.y = top - 0.5 + max(y, -0.2) * k * 0.52; p.copy(body.localToWorld(a1)).sub(here);
      });
      // Behind him the robe lies over the broom's tail.
      const over = drape || seat > 0.5 && shaft && ((p, here) => {
        a1.copy(p).add(here);
        body.worldToLocal(a1);
        if (a1.z > -0.1 || Math.abs(a1.x) > 0.2) return;
        const top = shaft(a1.z, a2, true).y + 0.04 - 1.6 * max(0, Math.abs(a1.x) - 0.08);
        if (a1.y < top) { a1.y = top; p.copy(body.localToWorld(a1)).sub(here); }
      });
      hang(dt, jump, wet, max(seat, astride), over);
    },
  };
}
