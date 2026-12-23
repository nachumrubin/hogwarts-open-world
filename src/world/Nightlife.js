// The wild things of the Forbidden Forest: crows that watch from bare boughs and
// lift off as you come near, owls that turn to follow you, and bats in the dark.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { camera, clock, day, detail, paint, scene } from "../kit";
import { height, path, rand, range, seeded } from "../land";
import { creature } from "../creatures";
import { clearing } from "../refuges";
import { limb, oval, blend, solid } from "../blob";
import { blank, finish, shaded, tube } from "./AncientTrees";
import { nearTree } from "./WorldPopulator";
import { cleared } from "./SanctuaryLand";
import { den } from "./HollowLand";
import { trails } from "./layout";
import { canopy, shadeAt, wood } from "./WoodLand";

const { PI, sin, cos, hypot, atan2, asin, abs, max, min, floor, random } = Math;
const between = (a, b) => a + (b - a) * random();
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const angle = (a) => atan2(sin(a), cos(a));
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---- Shapes. Everything faces +z. ----------------------------------------
const part = (g, wing = 0) => {
  g.deleteAttribute("uv");
  g.setAttribute("wing", new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(wing), 1));
  return g;
};
function perched() {
  const body = solid((p) => {
    const q = [abs(p[0]), p[1], p[2]];
    let d = limb(p, [0, 0.135, -0.07], [0, 0.195, 0.07], 0.056, 0.072);
    d = blend(d, limb(p, [0, 0.2, 0.08], [0, 0.265, 0.12], 0.058, 0.044), 0.04);
    d = blend(d, oval(p, [0, 0.285, 0.137], [0.041, 0.04, 0.052]), 0.025);
    d = blend(d, limb(p, [0, 0.281, 0.18], [0, 0.264, 0.248], 0.018, 0.005), 0.014);
    d = blend(d, limb(q, [0.058, 0.195, 0.045], [0.03, 0.118, -0.2], 0.04, 0.012), 0.012);
    return blend(d, limb([p[0] * 0.4, p[1], p[2]], [0, 0.125, -0.13], [0, 0.078, -0.31], 0.02, 0.013), 0.02);
  }, [-0.12, 0.03, -0.35], [0.12, 0.35, 0.27], 0.0115);
  const out = blank();
  for (const s of [-1, 1]) {
    tube([[V(s * 0.032, 0.13, -0.01), 0.013], [V(s * 0.034, 0.07, -0.018), 0.006], [V(s * 0.034, 0.008, 0), 0.0055]], 5, out);
    for (const [x, z] of [[-0.022, 0.05], [0, 0.058], [0.022, 0.05], [0, -0.036]])
      tube([[V(s * 0.034, 0.008, 0), 0.0055], [V(s * 0.034 + x, 0.004, z), 0.0025]], 4, out);
  }
  return mergeGeometries([part(body), part(finish(out))]);
}
// A wing is a cambered sheet with separate feathers, or bone and skin, at its tip.
function wing(shape) {
  const pos = [], index = [];
  const quad = (a, b, c, d) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (const s of [-1, 1]) shape((...p) => quad(...p.map(([x, y, z]) => [s * x, y, z])));
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Both faces take light from above.
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  g.setAttribute("wing", new T.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
  return g;
}
const feathered = (span, chord, fingers, blunt) => wing((quad) => {
  const lead = (u) => 0.06 + chord * (0.34 * sin(u * 2.6) - 0.5 * u * u * (1 - blunt)), wide = (u) => chord * (1 - 0.22 * u);
  const root = 0.04, hand = 0.6, n = 8, at = (u, v) => [root + u * span, 0.02 * sin(v * PI) * (1 - u), lead(u) - v * wide(u)];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
    const a = (i / n) * hand, b = ((i + 1) / n) * hand, frill = (k) => (j === 2 ? 0.05 * (k % 2) : 0);
    quad(at(a, j / 3), at(b, j / 3), at(b, (j + 1) / 3 + frill(i + 1)), at(a, (j + 1) / 3 + frill(i)));
  }
  for (let i = 0; i < fingers; i++) {
    const v = i / (fingers - 1), a = 0.08 - v * (1.25 - 0.3 * blunt), l = span * (1 - hand) * (1.12 - 0.42 * abs(v - 0.25)), w = (chord / fingers) * 0.62;
    const [x, , z] = at(hand - 0.03, v * 0.92 + 0.02), X = x + cos(a) * l, Z = z + sin(a) * l * 0.8, y = 0.004 * i;
    const m = 0.62, mx = x + (X - x) * m, mz = z + (Z - z) * m;
    quad([x, y, z + w], [mx, y, mz + w * 0.95], [mx, y, mz - w * 0.95], [x, y, z - w]);
    quad([mx, y, mz + w * 0.95], [X, y, Z + w * 0.25], [X, y, Z - w * 0.35], [mx, y, mz - w * 0.95]);
  }
});
const leathery = wing((quad) => {
  // Arm, wrist and four long fingers with skin sagging between them.
  const wrist = [0.105, 0, 0.05], tips = [[0.25, 0, 0.012], [0.205, 0, -0.07], [0.14, 0, -0.085], [0.075, 0, -0.08], [0.014, 0, -0.065]];
  quad([0.012, 0, 0.03], wrist, wrist, [0.012, 0, -0.03]);
  for (let i = 0; i < 4; i++) {
    const a = tips[i], b = tips[i + 1], mid = [(a[0] + b[0]) / 2 * 0.93 + wrist[0] * 0.07, 0.004, (a[2] + b[2]) / 2 * 0.72 + wrist[2] * 0.28];
    quad(wrist, a, mid, wrist);
    quad(wrist, mid, b, wrist);
  }
  quad([0.012, 0, 0.03], wrist, tips[4], [0.01, 0, -0.05]);
});
const crowFlying = () => mergeGeometries([part(solid((p) => {
  let d = limb(p, [0, 0, -0.1], [0, 0.005, 0.08], 0.042, 0.058);
  d = blend(d, oval(p, [0, 0.018, 0.165], [0.038, 0.038, 0.052]), 0.05);
  d = blend(d, limb(p, [0, 0.014, 0.205], [0, 0.004, 0.27], 0.016, 0.005), 0.012);
  return blend(d, limb([p[0] * (0.62 - 0.9 * clamp(-p[2] - 0.15, 0, 0.17)), p[1] * 1.7, p[2]], [0, 0, -0.12], [0, 0, -0.29], 0.03, 0.026), 0.03);
}, [-0.13, -0.09, -0.34], [0.13, 0.09, 0.3], 0.0135)), feathered(0.44, 0.19, 5, 0)]);
const owlFlying = () => mergeGeometries([part(solid((p) => {
  let d = limb(p, [0, 0, -0.1], [0, 0.005, 0.1], 0.07, 0.092);
  d = blend(d, oval(p, [0, 0.022, 0.19], [0.088, 0.08, 0.072]), 0.05);
  d = blend(d, limb(p, [0, 0.0, 0.25], [0, -0.025, 0.272], 0.013, 0.006), 0.012);
  return blend(d, limb([p[0] * 0.42, p[1] * 1.8, p[2]], [0, 0, -0.14], [0, 0, -0.27], 0.04, 0.036), 0.04);
}, [-0.15, -0.12, -0.34], [0.15, 0.13, 0.31], 0.0165)), feathered(0.58, 0.27, 6, 0.75)]);
const bat = () => mergeGeometries([part(solid((p) => {
  const q = [abs(p[0]), p[1], p[2]];
  let d = limb(p, [0, 0, -0.045], [0, 0.002, 0.03], 0.013, 0.019);
  d = blend(d, oval(p, [0, 0.008, 0.06], [0.015, 0.014, 0.018]), 0.012);
  return blend(d, limb(q, [0.009, 0.018, 0.055], [0.015, 0.042, 0.05], 0.007, 0.002), 0.004);
}, [-0.035, -0.03, -0.07], [0.035, 0.055, 0.09], 0.0075)), leathery]);

// ---- Drawing ------------------------------------------------------------
// Wings bend at shoulder and wrist: `beat` holds both angles for each animal.
// A standing bird uses the same pair to turn and dip its head.
const hinge = (shoulder, arm) => `float out_=max(0.,abs(position.x)-${shoulder})*wing;
      float inner_=min(out_,${arm}),outer_=out_-inner_,bend=beat.x+beat.y;
      transformed.x-=sign(position.x)*(out_-inner_*cos(beat.x)-outer_*cos(bend));
      transformed.y+=inner_*sin(beat.x)+outer_*sin(bend);`;
const gaze = `float neck=smoothstep(.2,.265,position.y)*smoothstep(.0,.09,position.z);
      vec3 q=position-vec3(0.,.225,.095);
      float cy=cos(beat.x*neck),sy=sin(beat.x*neck),cx=cos(beat.y*neck),sx=sin(beat.y*neck);
      q=vec3(q.x,cx*q.y-sx*q.z,sx*q.y+cx*q.z);
      q=vec3(cy*q.x+sy*q.z,q.y,cy*q.z-sy*q.x);
      transformed=q+vec3(0.,.225,.095);`;
// Near-black feathers need a cold rim, or they vanish against the wood.
const plumage = (body, stripe, rim) => `float row=skin_.z*${stripe}*.32,shift=mod(floor(row),2.)*3.14;
      float quill=fract(row+.32*cos(atan(skin_.y-.16,abs(skin_.x))*13.+shift));quill=1.-quill*quill;
      diffuseColor.rgb=${body}*(.8+.4*quill);
      float edge=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
      diffuseColor.rgb+=${rim}*edge;`;
function flight(root, geometry, room, key, vertex, fragment) {
  const mesh = new T.InstancedMesh(geometry, shaded(new T.MeshLambertMaterial({ side: T.DoubleSide }), key, {
    head: "attribute float wing;attribute vec2 beat;varying vec3 skin_;\n", fragmentHead: "varying vec3 skin_;\n",
    vertex: "skin_=position;\n" + vertex, fragment, dark: 0.8 }), room);
  const beat = new T.InstancedBufferAttribute(new Float32Array(room * 2), 2).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("beat", beat);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  root.add(mesh);
  const pose = new T.Object3D();
  pose.rotation.order = "YXZ";
  return {
    mesh,
    clear() { mesh.count = 0; },
    put(at, pitch, yaw, roll, size, a, b) {
      if (mesh.count >= room) return;
      pose.position.copy(at);
      pose.rotation.set(pitch, yaw, roll);
      pose.scale.setScalar(size);
      pose.updateMatrix();
      beat.setXY(mesh.count, a, b);
      mesh.setMatrixAt(mesh.count++, pose.matrix);
    },
    done() {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = beat.needsUpdate = true;
    },
  };
}
// Turn a velocity into a heading, leaning into the turn.
function head(b, dt) {
  const yaw = atan2(b.v.x, b.v.z), turn = angle(yaw - b.yaw);
  b.yaw = angle(b.yaw + turn * min(1, dt * 7));
  b.roll += (clamp(-turn * 1.7, -0.9, 0.9) - b.roll) * min(1, dt * 5);
  b.pitch = -asin(clamp(b.v.y / (b.v.length() || 1), -0.8, 0.8)) * 0.8;
}
// Steer round trunks.
const push = V();
function dodge(b, dt, margin, force) {
  push.set(0, 0, 0);
  nearTree(b.at.x, b.at.z, (t, q) => {
    const reach = t.r * (b.at.y - t.y > 4 ? 0.7 : 1) + margin;
    if (q < reach * reach && b.at.y < t.y + t.h) {
      const d = Math.sqrt(q) || 0.01;
      push.x += ((b.at.x - t.x) / d) * (reach - d);
      push.z += ((b.at.z - t.z) / d) * (reach - d);
    }
    return false;
  });
  b.v.addScaledVector(push, force * dt);
}

export function nightlife(woods) {
  const root = new T.Group(), calls = [];
  root.name = "Nightlife";
  scene.add(root);
  const say = (kind, at) => calls.push({ kind, x: at.x, y: at.y, z: at.z });

  // Nothing settles in plain view: only behind the player, or far off in the mist.
  const unseen = (p, x, z, d) => d > 36 || ((x - p.x) * sin(p.yaw) - (z - p.z) * cos(p.yaw)) / d < 0.25;

  // ---- Crows --------------------------------------------------------------
  const black = plumage("vec3(.02,.021,.027)", "260.", "vec3(.07,.085,.12)");
  const beak = `if(skin_.z>.183){diffuseColor.rgb=vec3(.03,.028,.027);}
      vec3 e_=vec3(abs(skin_.x)-.036,skin_.y-.293,skin_.z-.155);
      if(dot(e_,e_)<.00011)diffuseColor.rgb=vec3(.42,.36,.28);`;
  const sitting = flight(root, perched(), 26, "crow", gaze, black + "\n" + beak);
  const flying = flight(root, crowFlying(), 40, "crow wings", hinge("0.05", "0.2"), plumage("vec3(.017,.018,.022)", "260.", "vec3(.018,.021,.028)"));
  // Which trees hold a murder is fixed by a seed. So are the haunts on the trail.
  const roosts = seeded(1313, () => {
    const list = [];
    for (const t of woods.trees) {
      const roll = rand(), n = 2 + floor(rand() * 5);
      if (t.shape > 6 || roll > (t.shape > 4 ? 0.34 : 0.035) || hypot(t.x - den.x, t.z - den.z) < 110) continue;
      if (list.some((r) => hypot(r.x - t.x, r.z - t.z) < 46)) continue;
      list.push({ x: t.x, z: t.z, y: t.y + 9, tree: t, n, until: 0 });
    }
    for (const trail of trails.slice(3)) for (let i = 1; i < trail.length; i++) {
      const [x, z] = trail[i - 1], [u, v] = trail[i], l = hypot(u - x, v - z);
      for (let k = range(10, 60); k < l; k += range(70, 120)) {
        const a = x + ((u - x) * k) / l, b = z + ((v - z) * k) / l;
        if (canopy(a, b) > 0.35 && !cleared(a, b) && !clearing(a, b)) list.push({ x: a, z: b, y: height(a, b), n: 3 + floor(rand() * 3), until: 0 });
      }
    }
    return list;
  });
  const crows = Array.from({ length: 24 }, () => ({ state: "off", at: V(), v: V(), yaw: 0, roll: 0, pitch: 0, look: 0, aim: 0, nod: 0, k: random() * 99, size: between(1.05, 1.3) }));
  let scan = 0;
  function settle(r) {
    let spots;
    if (r.tree) {
      spots = woods.stand.perches(r.tree).filter((s) => s.y < r.tree.y + 14);
      if (!spots.length) return;
    }
    r.busy = 0;
    for (let i = 0; i < r.n; i++) {
      const b = crows.find((c) => c.state === "off");
      if (!b) break;
      if (spots) {
        const s = spots.splice(floor(random() * spots.length), 1)[0];
        if (!s) break;
        b.at.copy(s);
        b.yaw = s.along + (random() < 0.5 ? 1 : -1) * PI / 2 + between(-0.4, 0.4);
      } else {
        const a = random() * 6.28, d = between(0.4, 2.6), x = r.x + cos(a) * d, z = r.z + sin(a) * d;
        b.at.set(x, height(x, z), z);
        b.yaw = random() * 6.28;
      }
      Object.assign(b, { state: "sit", roost: r, flee: -1, roll: 0, pitch: 0, hop: 0, next: random() * 2, caw: 0, peck: 0 });
      r.busy++;
    }
  }
  function murder(dt, p, speed, t) {
    if ((scan -= dt) < 0) {
      scan = 0.4;
      const near = [];
      for (const r of roosts) {
        const d = hypot(r.x - p.x, r.z - p.z);
        if (r.busy) { if (d > 88) for (const b of crows) if (b.roost === r && b.state === "sit") { b.state = "off"; r.busy = 0; } }
        else if (d < 62 && d > 13 && unseen(p, r.x, r.z, d) && t > r.until && (!r.tree || woods.ready)) near.push([d, r]);
      }
      near.sort((a, b) => a[0] - b[0]);
      for (const [, r] of near) if (crows.filter((b) => b.state === "off").length >= 3) settle(r);
    }
    for (const b of crows) {
      if (b.state === "off") continue;
      const dx = b.at.x - p.x, dz = b.at.z - p.z, d = hypot(dx, dz), dy = b.at.y - p.y;
      if (b.state === "sit") {
        const r = b.roost, bold = r.tree ? 8.5 : 6.5 + min(4, speed);
        if (b.flee < 0 && (r.alarm > t - 1.2 || (d < bold && abs(dy) < 15))) {
          // One goes, and the rest go with it.
          if (!(r.alarm > t - 1.2)) { r.alarm = t; say("flock", b.at); say("caw", b.at); }
          b.flee = random() * 0.8;
          r.until = t + 80 + random() * 60;
        }
        if (b.flee >= 0 && (b.flee -= dt) <= 0) {
          const a = atan2(dx, dz) + between(-0.9, 0.9);
          Object.assign(b, { state: "fly", age: 0, course: a, lift: between(9, 19) });
          b.v.set(sin(a) * 1.5, r.tree ? 0.4 : 2.6, cos(a) * 1.5);
          b.yaw += 0; r.busy = max(0, r.busy - 1);
          if (random() < 0.45) say("caw", b.at);
          continue;
        }
        // Small sharp glances. It keeps an eye on whoever is close.
        if ((b.next -= dt) < 0) {
          b.next = between(0.5, 2.8);
          const you = angle(atan2(-dx, -dz) - b.yaw);
          b.aim = d < 24 && random() < 0.7 ? clamp(you, -1.5, 1.5) : between(-1.2, 1.2);
          if (!r.tree && random() < 0.55) b.peck = 0.7;
          else if (random() < 0.035) { b.caw = 0.9; if (d < 55) say("caw", b.at); }
          else if (!r.tree && random() < 0.4) { b.hop = 0.28; b.yaw += between(-0.8, 0.8); }
        }
        b.look += (b.aim - b.look) * min(1, dt * 16);
        b.caw = max(0, b.caw - dt); b.peck = max(0, b.peck - dt);
        let lift = 0;
        if (b.hop > 0) {
          b.hop -= dt;
          b.at.x += sin(b.yaw) * dt * 0.9; b.at.z += cos(b.yaw) * dt * 0.9;
          b.at.y = height(b.at.x, b.at.z);
          lift = 0.09 * sin(clamp(b.hop / 0.28) * PI);
        }
        const peck = b.peck ? sin((b.peck / 0.7) * PI) : 0, cry = b.caw ? abs(sin(b.caw * 7)) : 0;
        if (d > 75) continue;
        b.at.y += lift;
        sitting.put(b.at, 0.75 * peck + 0.26 * cry, b.yaw, 0, b.size, b.look * (1 - peck), 0.5 * peck - 0.12 + 0.3 * cry);
        b.at.y -= lift;
        continue;
      }
      // Up and away between the trunks, then lost in the mist.
      b.age += dt;
      const ground = height(b.at.x, b.at.z), pace = min(9.5, 3 + b.age * 5);
      const climb = clamp((ground + b.lift - b.at.y) * 0.5, -1.5, 3.4);
      b.course += sin(t * 0.7 + b.k) * dt * 0.5;
      b.v.x += (sin(b.course) * pace - b.v.x) * min(1, dt * 2.4);
      b.v.z += (cos(b.course) * pace - b.v.z) * min(1, dt * 2.4);
      b.v.y += (climb - b.v.y) * min(1, dt * 3);
      dodge(b, dt, 1.6, 34);
      b.at.addScaledVector(b.v, dt);
      b.at.y = max(b.at.y, ground + 0.5);
      head(b, dt);
      if (d > 72 || b.age > 14) { b.state = "off"; continue; }
      const rate = b.age < 1.4 ? 17 : 11, w = t * rate + b.k;
      flying.put(b.at, b.pitch, b.yaw, b.roll, b.size, 0.12 + 0.75 * sin(w), 0.5 * sin(w - 1.1) - 0.12);
    }
    // A few wheel over the treetops all day long.
    for (const [i, [x, z, r]] of [[748, -600, 46], [600, 430, 52], [880, 100, 40], [420, 330, 38]].entries()) {
      if (day.value < 0.12 || hypot(x - p.x, z - p.z) > 420) continue;
      const base = height(x, z) + 44;
      for (let j = 0; j < 7; j++) {
        const a = t * (0.13 + 0.012 * j) * (i % 2 ? 1 : -1) + j * 0.9 + i, q = r * (0.55 + 0.09 * j) * (1 + 0.16 * sin(t * 0.19 + j * 2)), s = i % 2 ? 1 : -1;
        push.set(x + cos(a) * q, base + 3 * sin(t * 0.3 + j * 1.7) + j * 1.6, z + sin(a) * q);
        const flap = clamp(sin(t * 0.43 + j * 2.1) * 3), w = t * 9 + j;
        flying.put(push, 0, atan2(-sin(a) * s, cos(a) * s), -0.32 * s, 1.75, 0.16 + 0.5 * flap * sin(w), 0.3 * flap * sin(w - 1) - 0.08);
      }
    }
  }

  // ---- Owls ---------------------------------------------------------------
  const gleam = new T.SpriteMaterial({ map: paint(64, 32, (g) => {
    for (const x of [18, 46]) {
      const f = g.createRadialGradient(x, 16, 0, x, 16, 9);
      f.addColorStop(0, "rgba(255,226,140,1)"); f.addColorStop(0.4, "rgba(255,176,52,.75)"); f.addColorStop(1, "rgba(220,120,20,0)");
      g.fillStyle = f; g.fillRect(0, 0, 64, 32);
    }
  }), transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const gliding = flight(root, owlFlying(), 3, "owl wings", hinge("0.075", "0.27"),
    plumage("mix(vec3(.17,.125,.08),vec3(.3,.25,.18),.5+.5*sin(skin_.z*70.+sin(abs(skin_.x)*46.)*2.))", "120.", "vec3(.05,.05,.05)"));
  const owls = [0xb9a68c, 0x8f7c66, 0xe6e2d8].map((tint, i) => {
    const actor = creature(root, "owl", 1.35, i * 1.7);
    Object.assign(actor, { tint, range: 58, radius: 7 });
    const eyes = new T.Sprite(gleam.clone());
    eyes.scale.set(0.22, 0.11, 1);
    actor.root.add(eyes);
    actor.root.visible = false;
    return { actor, eyes, state: "off", at: V(), v: V(), yaw: 0, roll: 0, pitch: 0, wait: 1 + i * 5, call: 4 + i * 6, turn: 0 };
  });
  // A bough with a view, `from` to `to` metres away, clear of the other owls.
  // No other trunk between two points.
  const clear = (t, a, b) => {
    const l = hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.8);
    for (let i = 1; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      if (nearTree(x, z, (o, q) => o.type !== "charm" && hypot(o.x - t.x, o.z - t.z) > 0.1 && q < (o.r * 0.8 + 0.2) ** 2)) return false;
    }
    return true;
  };
  function bough(p, from, to, low, high, loose) {
    const found = [];
    woods.stand.around(p.x, p.z, to, (t) => {
      const d = hypot(t.x - p.x, t.z - p.z);
      if (d < from || d > to || (!loose && !unseen(p, t.x, t.z, d)) || t.shape > 6 || hypot(t.x - den.x, t.z - den.z) < 100 || cleared(t.x, t.z)) return;
      if (owls.some((o) => o.tree === t) || crows.some((c) => c.state === "sit" && c.roost.tree === t)) return;
      found.push(t);
    });
    while (found.length) {
      const [t] = found.splice(floor(random() * found.length), 1);
      const spots = woods.stand.perches(t).filter((s) => s.y > t.y + low && s.y < t.y + high && s.thick > 0.05 && s.out !== null);
      // It looks out over open ground, on the side that faces the player.
      const off = (s) => abs(angle(atan2(p.x - s.x, p.z - s.z) - s.out)), spot = spots.sort((a, b) => off(a) - off(b))[0];
      if (spot && clear(t, spot, { x: spot.x + 11 * sin(spot.out), z: spot.z + 11 * cos(spot.out) }) && (loose || (off(spot) < 0.9 && clear(t, spot, p)))) return { tree: t, spot };
    }
  }
  function parliament(dt, p, t) {
    for (const o of owls) {
      const { actor, eyes } = o, dx = p.x - o.at.x, dz = p.z - o.at.z, d = hypot(dx, dz);
      if (o.state === "off") {
        actor.root.visible = false;
        actor.root.position.set(p.x, p.y - 30, p.z); // Near enough to load early.
        if ((o.wait -= dt) > 0 || !woods.ready || canopy(p.x, p.z) < 0.3 || p.y > height(p.x, p.z) + 12) continue;
        const place = bough(p, 15, 48, 3, 9.5);
        o.wait = 3;
        if (!place) continue;
        Object.assign(o, { state: "sit", tree: place.tree, still: 0 });
        o.at.copy(place.spot);
        o.yaw = place.spot.out;
        continue;
      }
      if (o.state === "sit") {
        o.still += dt;
        actor.root.visible = true;
        actor.root.position.copy(o.at);
        actor.root.rotation.y = o.yaw;
        const you = clamp(angle(atan2(dx, dz) - o.yaw), -2.1, 2.1);
        o.turn += clamp((d < 40 ? you : 0.8 * sin(t * 0.2 + o.wait)) - o.turn, -dt * 1.9, dt * 1.9);
        actor.track = o.turn;
        actor.pose(d < 30 ? "Watch" : t % 23 < 4 ? "Preen" : "Idle", 0.7);
        // Its eyes catch the light, and close now and then.
        const face = o.turn, blink = (t * 0.31 + actor.offset) % 1 < 0.035 ? 0 : 1;
        eyes.position.set(sin(face) * 0.145, 0.447, cos(face) * 0.145 + 0.02);
        const toward = cos(angle(atan2(camera.position.x - o.at.x, camera.position.z - o.at.z) - o.yaw - face));
        eyes.material.opacity = blink * clamp((toward - 0.45) * 2.4) * clamp((d - 3) / 9, 0.1, 1) * (0.95 - 0.5 * day.value);
        if ((o.call -= dt) < 0) { o.call = between(11, 30); if (d < 50) say("hoot", o.at); }
        if (d > 72) { o.state = "off"; o.tree = null; o.wait = between(2, 8); }
        else if (d < 7.5 && abs(p.y - o.at.y) < 11 && o.still > 1) {
          const next = bough({ x: o.at.x - dx * 2.2, z: o.at.z - dz * 2.2 }, 13, 38, 3.5, 11, true);
          Object.assign(o, { state: "fly", age: 0, tree: next?.tree ?? null, to: next ? next.spot : V(o.at.x - dx * 9, o.at.y + 5, o.at.z - dz * 9) });
          o.v.set(-dx, 0, -dz).normalize().multiplyScalar(2.5);
          o.v.y = -1.6;
        }
        continue;
      }
      // It drops from the bough and is gone without a sound.
      actor.root.visible = false;
      o.age += dt;
      push.subVectors(o.to, o.at);
      const left = push.length(), pace = left < 5 ? max(1.6, left * 1.3) : 7;
      const aim = push.multiplyScalar(pace / (left || 1)).clone();
      if (left > 7) aim.y = clamp(aim.y - 0.8, -1.4, 1.8);
      o.v.lerp(aim, min(1, dt * (left < 5 ? 5 : 2)));
      if (left > 4) dodge(o, dt, 1.3, 26);
      o.at.addScaledVector(o.v, dt);
      o.at.y = max(o.at.y, height(o.at.x, o.at.z) + 1.4);
      head(o, dt);
      const w = o.age * 7.5, glide = o.age < 0.9 || left < 6 ? 1 : clamp(sin(o.age * 1.4) * 2);
      gliding.put(o.at, o.pitch - (left < 3 ? 0.5 : 0), o.yaw, o.roll, 1.35, 0.1 + 0.5 * glide * sin(w), 0.32 * glide * sin(w - 1) - 0.06);
      if (left < 0.35 && o.tree) Object.assign(o, { state: "sit", still: 0, turn: 0, yaw: o.to.out }), o.at.copy(o.to);
      else if (o.age > 16 || d > 75) Object.assign(o, { state: "off", tree: null, wait: between(4, 14) });
    }
  }

  // ---- Bats ---------------------------------------------------------------
  const skin = flight(root, bat(), 44, "bat", hinge("0.012", "0.093"),
    `float bone=smoothstep(.6,1.,sin(atan(skin_.z-.05,abs(skin_.x)-.105)*9.));
      diffuseColor.rgb=mix(vec3(.03,.022,.02),vec3(.014,.01,.01),bone*step(.03,abs(skin_.x)));
      diffuseColor.rgb+=vec3(.012,.013,.018)*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);`);
  const bats = Array.from({ length: 44 }, () => ({ at: V(), v: V(), yaw: 0, roll: 0, pitch: 0, k: random() * 99, size: between(0.8, 1.15), out: false, jink: 0, jx: 0, jy: 0, jz: 0 }));
  const burst = { wait: 24, age: 99, x: 0, z: 0 };
  function colony(dt, p, speed, t) {
    const cover = shadeAt(p.x, p.y, p.z), night = 1 - day.value, ground = height(p.x, p.z), over = p.y - ground;
    // Over the treetops they come out at dusk. Below, the gloom is enough.
    const some = max(cover * (0.22 + 0.78 * night), wood(p.x, p.z) > 0.5 && over < 75 ? 0.8 * clamp(night * 1.6 - 0.3) : 0);
    const want = floor(some * (detail.value === "Performance" ? 14 : 30));
    burst.age += dt;
    if (cover > 0.6 && !p.fly && speed > 0.6 && (burst.wait -= dt) < 0) {
      // Something ahead disturbs them, and they pour past your head.
      let best;
      woods.stand.around(p.x, p.z, 17, (q) => {
        const dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz), ahead = (dx * sin(p.yaw) - dz * cos(p.yaw)) / d;
        if (d > 8 && d < 17 && ahead > 0.8 && (!best || ahead > best.ahead)) best = { q, ahead, dx, dz, d };
      });
      burst.wait = best ? between(75, 150) : 2;
      if (best) {
        const { q, dx, dz, d } = best;
        Object.assign(burst, { age: 0, x: p.x - (dx / d) * 34, z: p.z - (dz / d) * 34 });
        bats.slice(0, detail.value === "Performance" ? 18 : 44).forEach((b) => {
          b.out = true;
          b.at.set(q.x - (dx / d) * 1.6 + between(-1, 1), q.y + between(4, 8), q.z - (dz / d) * 1.6 + between(-1, 1));
          b.v.set(-(dx / d) * 6 + between(-3, 3), between(-3, 1), -(dz / d) * 6 + between(-3, 3));
        });
        say("bats", { x: q.x, y: q.y + 5, z: q.z });
      }
    }
    const rush = burst.age < 3.6;
    bats.forEach((b, i) => {
      const keep = rush || i < want;
      if (!b.out) {
        if (!keep) return;
        const a = random() * 6.28, d = between(26, 40), x = p.x + cos(a) * d, z = p.z + sin(a) * d;
        b.at.set(x, max(height(x, z) + between(3, 9), over > 14 ? p.y + between(-6, 5) : 0), z);
        b.v.set(-cos(a) * 5, 0, -sin(a) * 5);
        b.out = true;
      }
      const w = t * (0.24 + 0.011 * (i % 7)) + i * 1.9, reach = 7 + (i % 5) * 3.6;
      let tx = p.x + cos(w) * reach, tz = p.z + sin(w * 1.13) * reach, ty = over > 14 ? p.y + 3 * sin(w * 2) + 1 : height(tx, tz) + 3.4 + (i % 6) * 0.9;
      if (rush) { tx = burst.x + (i % 7 - 3) * 2.4; tz = burst.z + (i % 5 - 2) * 2.4; ty = ground + 2.5 + (i % 6) * 0.8; }
      else if (!keep) { tx = b.at.x + (b.at.x - p.x) * 3; tz = b.at.z + (b.at.z - p.z) * 3; ty = b.at.y + 5; }
      push.set(tx - b.at.x, (ty - b.at.y) * 1.6, tz - b.at.z).clampLength(0, 9);
      b.v.addScaledVector(push, dt * (rush ? 2.4 : 1.1));
      // They never fly straight for long.
      if ((b.jink -= dt) < 0) { b.jink = between(0.09, 0.32); b.jx = between(-1, 1); b.jy = between(-0.8, 0.8); b.jz = between(-1, 1); }
      const j = (rush ? 16 : 27) * dt;
      b.v.x += b.jx * j; b.v.y += b.jy * j; b.v.z += b.jz * j;
      dodge(b, dt, 1, 60);
      const ex = b.at.x - camera.position.x, ey = b.at.y - camera.position.y, ez = b.at.z - camera.position.z, e = hypot(ex, ey, ez);
      if (e < 2.2) { b.v.x += (ex / e) * dt * 60; b.v.y += (ey / e) * dt * 60 + dt * 20; b.v.z += (ez / e) * dt * 60; }
      b.v.clampLength(3, rush ? 11 : 6.5);
      b.at.addScaledVector(b.v, dt);
      b.at.y = max(b.at.y, height(b.at.x, b.at.z) + 1.1);
      if (hypot(b.at.x - p.x, b.at.z - p.z) > 48) { b.out = keep && !rush ? (b.at.set(tx, ty, tz), true) : false; if (!b.out) return; }
      head(b, dt);
      const f = t * 27 + b.k;
      skin.put(b.at, b.pitch - 0.15, b.yaw, b.roll, b.size, 0.15 + 0.95 * sin(f), 0.7 * sin(f - 1.2) - 0.15);
    });
    if (random() < dt * 0.11 * some) say("squeak", bats[0].at);
  }
  return {
    calls, roosts, crows, owls, bats, burst, root,
    update(dt, p, speed) {
      const t = clock.value, step = min(dt, 0.05);
      root.visible = p.y > -1 && wood(p.x, p.z) + wood(p.x + 90, p.z) + wood(p.x - 90, p.z) + wood(p.x, p.z + 90) + wood(p.x, p.z - 90) > 0;
      if (!root.visible) return;
      sitting.clear(); flying.clear(); gliding.clear(); skin.clear();
      murder(step, p, speed, t);
      parliament(step, p, t);
      colony(step, p, speed, t);
      sitting.done(); flying.done(); gliding.done(); skin.done();
    },
  };
}
