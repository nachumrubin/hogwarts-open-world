// The class in Greenhouse Three. Everybody has two pots before them: a young mandrake comes up out
// of one by its leaves, kicking and bawling, and goes down into the other. Ear muffs are worn.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clock, scene } from "../kit";
import { light } from "../light";
import { loadPeople } from "../students";
import { speak } from "../voices";
import { fetchModel } from "./Served";
import { GROUND as G, slab } from "./Frame";
import { houses, underGlass } from "./Greenhouses";
import { member } from "./Staff";
import { talkOver } from "./Lessons";
import { muffs } from "./Muffs";

const { sin, cos, PI, min, max, hypot, floor, abs } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ramp = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const H = houses[2], FLOOR = G + 0.06, TOP = 0.77, TALL = 0.27, SOIL = TOP + 0.285, APART = 0.21, SIZE = 0.47, GRIP = 0.63, LONG = 40, DONE = 11;
// Where each one stands, from the middle of the house. The last place is kept for a visitor.
const PLACES = [];
for (const s of [-1, 1]) [-3.9, -1.3, 1.3, 3.9].forEach((x, i) => PLACES.push({ x: H.x + x, z: H.z + s * 1.6, yaw: s > 0 ? 0 : PI, id: 1205 + i * 13 + (s > 0 ? 5 : 0), house: (i + (s > 0)) % 2 ? "Hufflepuff" : "Gryffindor" }));
PLACES.push({ x: H.x - 6.28, z: H.z + 2.6, yaw: PI / 2, teacher: true }, { x: H.x + 5.2, z: H.z - 1.6, yaw: PI, guest: true });
const spot = (q, x, y, z, v) => v.set(q.x + cos(q.yaw) * x + sin(q.yaw) * z, FLOOR + y, q.z - sin(q.yaw) * x + cos(q.yaw) * z);

// Where the young one is after `u` seconds of being repotted, seen by whoever does it.
function repot(u, t, n) {
  const tug = ramp(0.9, 1.1, u) * (1 - ramp(1.1, 1.4, u)) + ramp(1.5, 1.7, u) * (1 - ramp(1.7, 2, u)), up = ramp(2.1, 2.5, u), over = ramp(5, 6.4, u), down = ramp(6.6, 7.6, u);
  const free = up * (1 - down);
  return { side: over, y: SOIL + 0.05 * tug + 0.46 * free + 0.02 * free * sin(t * 9 + n), free, tug, kick: max(free, tug * 0.4), hold: ramp(0.2, 0.8, u) * (1 - ramp(7.6, 8, u)), pat: ramp(8, 8.4, u) * (1 - ramp(10.3, 10.9, u)) };
}

// A stout little body of roots, to go under the face that the model already has.
function rootling() {
  const parts = [], skin = new T.Color(0x9a7a4c), dark = new T.Color(0x3d2a17), c = new T.Color();
  // A limb through some points, thick at one end, wrinkled all the way. `swing`: how it kicks.
  const limb = (points, thick, thin, swing, sides = 9, rings = 12) => {
    const curve = new T.CatmullRomCurve3(points.map((p) => V(...p))), g = new T.TubeGeometry(curve, rings, 1, sides, false), P = g.attributes.position, col = [], kick = [], at = V(), v = V();
    for (let i = 0; i < P.count; i++) {
      const k = floor(i / (sides + 1)) / rings, a = i % (sides + 1), wrinkle = sin(k * 41 + a * 1.4) * 0.5 + sin(k * 19 + a * 2.7) * 0.5;
      curve.getPointAt(k, at); v.fromBufferAttribute(P, i).sub(at).multiplyScalar((thick + (thin - thick) * k) * (1 + 0.13 * wrinkle)).add(at); P.setXYZ(i, v.x, v.y, v.z);
      c.copy(skin).lerp(dark, min(1, 0.28 - 0.26 * wrinkle + 0.4 * k * (swing ? 1 : 0.4))); col.push(c.r, c.g, c.b); { const w = sides === 5 ? 1 : k; kick.push(swing[0] * w * w, swing[1] * w); }
    }
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setAttribute("kick", new T.Float32BufferAttribute(kick, 2)); g.computeVertexNormals(); g.deleteAttribute("uv"); parts.push(g);
  };
  limb([[0, 0.5, -0.02], [0, 0.42, -0.01], [0, 0.32, 0.02], [0, 0.22, 0]], 0.1, 0.15, [0, 0], 14, 14);
  limb([[0, 0.27, 0.01], [0, 0.2, 0], [0, 0.17, 0]], 0.15, 0.03, [0, 0], 12, 5);
  for (const s of [-1, 1]) {
    limb([[s * 0.07, 0.25, 0], [s * 0.11, 0.13, 0.05], [s * 0.1, 0.02, 0.02], [s * 0.14, -0.05, 0.08]], 0.075, 0.028, [s, 1]);
    limb([[s * 0.1, 0.45, 0.01], [s * 0.22, 0.4, 0.05], [s * 0.27, 0.3, 0.12]], 0.05, 0.022, [s, 0.8]);
    for (let i = -1; i < 2; i++) {
      limb([[s * 0.14, -0.05, 0.08], [s * (0.15 + 0.03 * i), -0.08, 0.13], [s * (0.15 + 0.06 * i), -0.08, 0.2]], 0.016, 0.003, [s, 1], 5, 4);
      limb([[s * 0.27, 0.3, 0.12], [s * 0.28 + 0.03 * i, 0.26, 0.16], [s * 0.28 + 0.06 * i, 0.21, 0.18]], 0.013, 0.003, [s, 0.8], 5, 4);
    }
  }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.24 + 0.025 * i; limb([[0.12 * cos(a), y, 0.12 * sin(a)], [0.18 * cos(a), y - 0.03, 0.18 * sin(a)], [0.2 * cos(a + 0.3), y - 0.11, 0.2 * sin(a + 0.3)]], 0.006, 0.002, [0.3, 0.4], 4, 4); }
  return mergeGeometries(parts);
}
// The part of the model that is out of the soil: the face, and the leaves on top of it.
function crown(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(), P = g.attributes.position, keep = [];
  // Scraps of leaf that hang in the air, joined to nothing, are left out.
  const near = new Map(), up = new Map(), root = (k) => { while (up.get(k) !== k) k = up.get(k); return k; }, key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 250)).join();
  for (let i = 0; i < P.count; i++) { const k = key(i); if (!up.has(k)) up.set(k, k); if (i % 3) up.set(root(k), root(key(i - (i % 3)))); }
  for (let i = 0; i < P.count; i++) { const k = root(key(i)); near.set(k, min(near.get(k) ?? 9, hypot(P.getX(i), P.getZ(i)))); }
  for (let i = 0; i < P.count; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 3; k++) { x += P.getX(i + k) / 3; y += P.getY(i + k) / 3; z += P.getZ(i + k) / 3; }
    if (near.get(root(key(i))) > 0.24) continue;
    if (y > 0.62 || (hypot(x, z) < 0.17 && y > 0.46)) keep.push(i, i + 1, i + 2);
  }
  const out = new T.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) { const a = g.attributes[name]; if (!a) continue; const n = a.itemSize, list = new Float32Array(keep.length * n); keep.forEach((i, j) => { for (let k = 0; k < n; k++) list[j * n + k] = a.getComponent(i, k); }); out.setAttribute(name, new T.BufferAttribute(list, n)); }
  return out;
}

const COLOURS = [0xc8a13a, 0x8a4a3a, 0x5a7ba0, 0xd8d0c0, 0x6f8a4e, 0x9a6aa8, 0xb5653a, 0x4a4a52];

export function mandrakes() {
  const root = new T.Group(); root.name = "Mandrake class"; root.visible = false; scene.add(root);
  for (const q of PLACES) if (!q.guest) slab(q.x - 0.24, q.x + 0.24, q.z - 0.24, q.z + 0.24, G - 1, G + 1.8);
  const room = { name: "Mandrakes", lo: V(H.x - 7, G - 1, H.z - 3.5), hi: V(H.x + 7, G + 5, H.z + 3.5), say: null }, box = { x: H.x - 6.28, y: FLOOR, z: H.z + 2.6 };
  const talk = talkOver(room, "herbclass", "Professor Hettie Mossop", box, () => "Take hold of the leaves, and pull.");
  const beds = PLACES.map((q, i) => ({ q, i, round: null, side: 0, u: 99, cried: false, person: null }));
  const guest = beds.at(-1), yard = V(), right = V(), left = V(), pose = new T.Object3D(), turn = new T.Quaternion(), tilt = new T.Euler(), a = V(), b = V(), matrix = new T.Matrix4();
  let state = 0, folk = 0, retry = 0, head, body, crumbs;
  const wild = new T.InstancedBufferAttribute(new Float32Array(beds.length), 1); wild.setUsage(T.DynamicDrawUsage);

  const shaken = (rooted) => (s) => {
    s.uniforms.time = clock;
    s.vertexShader = "attribute float wild;uniform float time;" + (rooted ? "attribute vec2 kick;" : "") + "\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 {float at_=time*13.+instanceMatrix[3].x*9.+instanceMatrix[3].z*5.;
 ${rooted ? "transformed.xz*=mix(.5,1.,smoothstep(.42,.9,wild));transformed.z+=wild*kick.y*.13*sin(at_+kick.x*1.6);transformed.x+=wild*kick.x*.07*(1.+sin(at_*.7+2.));transformed.y+=wild*kick.y*.06*(1.+cos(at_+kick.x*1.6));"
      : "float up_=max(0.,position.y-.68);transformed.xz+=position.xz*up_*(.12*sin(at_*.8+position.x*9.)*wild+.03*sin(time*1.1+position.z*7.));float jaw_=smoothstep(.56,.5,position.y);transformed.y-=jaw_*.018*wild*(1.+sin(at_*1.7));"}}`);
  };
  async function fill() {
    const { scene: model } = await fetchModel("mandrake"); let mesh;
    model.traverse((o) => { if (o.isMesh && (!mesh || o.name === "L0")) mesh = o; });
    const face = new T.MeshLambertMaterial({ map: mesh.material.map, side: T.DoubleSide, color: new T.Color().setScalar(1.35) }), flesh = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    face.onBeforeCompile = shaken(false); face.customProgramCacheKey = () => "mandrake face"; flesh.onBeforeCompile = shaken(true); flesh.customProgramCacheKey = () => "mandrake body";
    head = new T.InstancedMesh(crown(mesh.geometry), face, beds.length); body = new T.InstancedMesh(rootling(), flesh, beds.length);
    for (const m of [head, body]) { m.geometry.setAttribute("wild", wild); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; }
    // Two clay pots for everybody, and the soil in them.
    const clay = new T.InstancedMesh(new T.LatheGeometry([[0, 0], [0.7, 0], [0.92, 0.78], [1.06, 0.78], [1.06, 1], [0.93, 1], [0.9, 0.84]].map(([x, y]) => new T.Vector2(x, y)), 18), new T.MeshLambertMaterial({ color: 0xa8623f, side: T.DoubleSide }), beds.length * 2);
    const soil = new T.InstancedMesh(new T.SphereGeometry(1, 14, 5, 0, 2 * PI, 0, PI / 2), new T.MeshLambertMaterial({ color: 0x33231a }), beds.length * 2), tint = new T.Color();
    beds.forEach(({ q }, i) => [-1, 1].forEach((s, k) => {
      const n = i * 2 + k; spot(q, s * APART, TOP, 0.55, pose.position); pose.position.y += 0.06; pose.rotation.set(0, n, 0); pose.scale.set(0.165, TALL, 0.165); pose.updateMatrix(); clay.setMatrixAt(n, pose.matrix); clay.setColorAt(n, tint.setScalar(0.75 + 0.4 * abs(sin(n * 5.1))));
      pose.position.y += TALL * 0.82; pose.scale.set(0.15, 0.03, 0.15); pose.updateMatrix(); soil.setMatrixAt(n, pose.matrix);
    }));
    crumbs = new T.InstancedMesh(new T.IcosahedronGeometry(0.011, 0), soil.material, 60); crumbs.frustumCulled = false; crumbs.instanceMatrix.setUsage(T.DynamicDrawUsage);
    clay.castShadow = clay.receiveShadow = soil.receiveShadow = true;
    root.add(head, body, clay, soil, crumbs);
  }
  function wear(person, colour) { const o = muffs(colour); fit(o, person.bones.Head); return o; }
  function fit(o, bone, size = 1) { o.position.set(0, 0.085 * size, 0.012 * size); o.scale.setScalar(size); bone.add(o); }
  async function call() {
    const create = await loadPeople(), prof = await member("mossop");
    prof.actor.position.set(box.x, FLOOR, box.z); prof.actor.rotation.y = PI / 2; wear(prof, 0xe88fb0); root.add(prof.actor); beds.at(-2).person = prof;
    // One in each frame, so that nobody arrives with a jolt.
    const list = beds.filter(({ q }) => q.id);
    const next = () => {
      const bed = list.shift(); if (!bed) return;
      const { q, i } = bed, person = create(q.id, { house: q.house, height: 1.58 + 0.03 * (i % 4) });
      person.actor.position.set(q.x, FLOOR, q.z); person.actor.rotation.y = q.yaw; wear(person, COLOURS[i % 8]); root.add(person.actor); bed.person = person;
      requestAnimationFrame(next);
    };
    next();
  }
  const settle = (bed) => { bed.side = 1 - bed.side; bed.cried = false; };

  return (dt, p, say) => {
    const t = clock.value, d = hypot(p.x - H.x, p.z - H.z), inside = underGlass(p.x, p.z) === H && p.y < G + 5 && p.y > G - 1 && !p.fly;
    root.visible = d < (light ? 34 : 55) && p.y > G - 4 && p.y < G + 40;
    p.tend = null; p.hands = null; p.muffled = inside;
    if (d < 70 && t >= retry) {
      if (!state) { state = 1; fill().catch((e) => { state = 0; retry = t + 8; console.warn("Mandrakes", e); }); }
      if (!folk && d < 50) { folk = 1; call().catch((e) => { folk = 0; retry = t + 8; console.warn("Nobody at the mandrakes", e); }); }
    }
    if (!root.visible || !head) return;
    const open = p.hour > 7 && p.hour < 19.5;
    if (open) talk.update(p);
    if (room.say) { say(room.say); room.say = null; }

    // A visitor may do one too, at the place that is left free.
    const { q } = guest, away = hypot(p.x - q.x, p.z - q.z);
    if (guest.u > DONE && inside && away < 1.15) { p.tend = () => { guest.u = 0; guest.cried = false; }; }
    if (guest.u <= DONE) {
      const was = guest.u; guest.u += dt;
      if (away > 1.3 || !inside) guest.u = max(guest.u, 6.6);
      else {
        if (guest.u < 0.7) { const k = 1 - Math.exp(-dt * 7); p.x += (q.x - p.x) * k; p.z += (q.z + 0.06 - p.z) * k; }
        const r = repot(guest.u, t, guest.i), side = guest.side ? 1 - 2 * r.side : 2 * r.side - 1; grips(r, side, right, left); spot(q, 0, 0, 1, yard);
        p.hands = { k: max(r.hold, r.pat), right, left, at: yard };
      }
      if (was < 9 && guest.u >= 9 && away < 1.3) { const said = speak("herbclass", "praise", { ...box, y: FLOOR + 1.5 }, 1.2); if (said) say(`Professor Hettie Mossop  ·  “${said.text}”`); }
      if (guest.u > DONE) settle(guest);
    }

    let n = 0;
    for (const bed of beds) {
      const { q, i, person } = bed;
      if (!q.guest) {
        // They take it in turns, so that one is always up and the rest are pots and soil.
        const at = t / LONG + ((i * 5) % 9) / 9, round = floor(at);
        if (bed.round !== null && bed.round !== round) settle(bed);
        bed.round = round; bed.u = open ? (at - round) * LONG : 99;
      }
      const r = repot(bed.u > DONE ? 0 : bed.u, t, i), k = bed.u > DONE ? 0 : r.side, side = bed.side ? 1 - 2 * k : 2 * k - 1;
      if (!bed.cried && bed.u > 2.2 && bed.u < 3) { bed.cried = true; speak("mandrake", "cry", { x: q.x, y: FLOOR + 1.4, z: q.z }, q.guest ? 0.75 : 0.5); }
      // Held by the leaves, it swings about whoever has hold of it.
      spot(q, side * APART, r.y, 0.55, pose.position); pose.position.y += (GRIP - 0.47) * SIZE;
      tilt.set(r.free * 0.2 * sin(t * 6.3 + i), q.yaw + PI + 0.5 * sin(i * 3.1) * (1 - r.free) + r.free * 0.45 * sin(t * 1.3 + i), r.free * 0.24 * sin(t * 7.7 + i * 2), "YXZ"); turn.setFromEuler(tilt);
      matrix.compose(pose.position, turn, a.setScalar(SIZE * (0.94 + 0.06 * sin(i * 5)))); matrix.multiply(pose.matrix.makeTranslation(0, -GRIP, 0));
      head.setMatrixAt(i, matrix); body.setMatrixAt(i, matrix); wild.setX(i, r.kick + 0.05);
      if (r.free > 0.1) for (let j = 0; j < 9 && n < 60; j++) { const f = (t * 1.7 + j * 0.37) % 1; spot(q, side * APART + 0.09 * sin(j * 4.1), r.y - 0.2 - f * f * 0.6, 0.55 + 0.09 * cos(j * 2.7), b); if (b.y < FLOOR + TOP + 0.07) continue; crumbs.setMatrixAt(n++, pose.matrix.makeTranslation(b.x, b.y, b.z)); }
      if (!person) continue;
      person.actor.visible = open;
      if (!open) continue;
      const busy = bed.u < DONE, speaks = q.teacher && talk.speaking, chat = q.teacher ? speaks : (t + i * 5) % 13 < 4;
      person.pose(dt, false, false, t, 1, busy ? "Idle" : chat ? "Talk" : "Idle");
      if (person.hex) continue;
      if (busy) { grips(r, side, a, b); for (const [s, v] of [[-1, a], [1, b]]) { const z = person.actor.scale.x; person.reach(s, v.x / z, v.y / z, v.z / z, max(r.hold, r.pat), 0.3 * r.pat); } person.nod(0.26 * (1 - 0.6 * r.free)); }
      // Between times they firm the soil, or look along the bench at whoever's turn it is.
      else if (!chat && (t * 0.09 + i * 0.37) % 1 < 0.55) { const w = 0.02 * sin(t * 5 + i), x = (bed.side ? 1 : -1) * APART, z = person.actor.scale.x; person.reach(-1, (x - 0.13) / z, (SOIL + 0.05 + w) / z, 0.5 / z, 1, 0.3); person.reach(1, (x + 0.13) / z, (SOIL + 0.05 - w) / z, 0.5 / z, 1, 0.3); person.nod(0.28); }
    }
    crumbs.count = n;
    head.instanceMatrix.needsUpdate = body.instanceMatrix.needsUpdate = crumbs.instanceMatrix.needsUpdate = wild.needsUpdate = true;
  };
  // Where the two hands go: round the stem, and afterwards on the soil.
  function grips(r, side, R, L) {
    const x = side * APART, y = r.y + (GRIP - 0.47) * SIZE + 0.03, pat = 0.05 * max(0, sin(clock.value * 8)) * r.pat;
    R.set(x - 0.05 - 0.09 * r.pat, y + (SOIL + 0.05 + pat - y) * r.pat, 0.5); L.set(x + 0.05 + 0.09 * r.pat, y + (SOIL + 0.09 - pat - y) * r.pat, 0.5);
  }
}
