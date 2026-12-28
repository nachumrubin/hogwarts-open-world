// The keeper's hut at the forest's edge, his pumpkins, and the two who live there. He walks
// out to tend and water the patch, pats his boarhound, and goes home at night and in the rain.
// The dog mostly lies about. The hut comes from tools/hut.py, he from tools/cast.py, the dog
// from tools/hound.py.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { scene, solid, block, barriers, clock, day } from "../kit";
import { seeded, range, hypot, max, min, sin, cos, PI, ground, smooth } from "../land";
import { fetchModel } from "../castle/Served";
import { loadPerson } from "../people";
import { flock, acting, play } from "./Flock";
import { chimneySmoke } from "./VillageAir";
import { hut } from "./layout";

const DOOR = -19.5, HEARTH = 115.5, rad = PI / 180;
// From the hut's own metres to the world's, and the way a face of it looks.
const spot = (u, v) => ({ x: hut.x + u * cos(hut.yaw) + v * sin(hut.yaw), z: hut.z - u * sin(hut.yaw) + v * cos(hut.yaw) });
const off = (a, r, along = 0) => spot(sin(a * rad) * r + cos(a * rad) * along, cos(a * rad) * r - sin(a * rad) * along);
const inside = (x, z) => { const u = x - hut.x, v = z - hut.z; return { u: u * cos(hut.yaw) - v * sin(hut.yaw), v: u * sin(hut.yaw) + v * cos(hut.yaw) }; };

function walls() {
  const wide = 2 * 4.4 * Math.tan(PI / 8), y = hut.y - 1.6, high = 3.6;
  const wall = (a, along, w) => { const p = off(a, 3.88, along); block(p.x, p.z, w, 1.05, y, high, hut.yaw + a * rad); };
  for (let i = 0; i < 8; i++) {
    const a = DOOR + 45 * i;
    if (i) wall(a, 0, wide - 0.35);
    else for (const s of [-1, 1]) wall(a, s * (0.86 + (wide / 2 - 0.86) / 2), wide / 2 - 0.86);
  }
  const p = off(HEARTH, 4.6);
  block(p.x, p.z, 2.1, 0.9, y, 9, hut.yaw + HEARTH * rad);
  // The open door, the furniture, and the roof for those who fly.
  const things = [[0, -1.2, 0.7], [0, -2.6, 0.7], [-1.6, -2.2, 0.5], [2.5, -1.1, 0.75], [1.05, 0.2, 0.4], [2.3, 0.5, 0.5], [2, 1.5, 0.85], [-2.5, 1.1, 0.6], [-1.95, 2.3, 0.3], [-3, 0.2, 0.3], [1.7, 2.6, 0.4], [0.05, 3.15, 0.16]];
  barriers.push((x, y, z, r) => {
    if (Math.abs(x - hut.x) > 6.5 || Math.abs(z - hut.z) > 7) return false;
    const { u, v } = inside(x, z), h = y - hut.y;
    if (h > 3.6) return h < 9 && hypot(u, v) < (9 - h) * 0.95 + r;
    return h > -1 && h < 3.4 && things.some(([a, b, c]) => hypot(u - a, v - b) < c + r);
  });
}

// ---- the patch
const ROWS = [70, 73, 76], AISLES = [71.5, 74.5];
const BIG = [[136, 70], [132.5, 73], [134.6, 73], [130.6, 76], [129.4, 70]];
function ribbed() {
  const g = new T.SphereGeometry(1, 40, 18), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), s = hypot(x, z), rib = Math.abs(cos(a * 5)), k = (0.86 + 0.16 * rib ** 0.6) * (1 + 0.03 * sin(a * 3 + 1));
    p.setXYZ(i, x * k, y * 0.74 * (1 - 0.3 * Math.exp(-s * s * 9)), z * k);
    const l = 0.5 + 0.5 * rib ** 0.7;
    c.set([l, l * (0.94 + 0.06 * y), l], i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
const tinted = (g, hex, shade = () => 1) => {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), t = new T.Color(hex);
  for (let i = 0; i < p.count; i++) { const k = shade(p.getX(i), p.getY(i), p.getZ(i)); c.set([t.r * k, t.g * k, t.b * k], i * 3); }
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  return g;
};
function leafShape() {
  const s = new T.Shape(), n = 40;
  for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * PI, r = 0.5 * (0.78 + 0.22 * cos(a * 5)) * (1 - 0.45 * Math.exp(-(((a - 0) / 0.35) ** 2)) - 0.45 * Math.exp(-(((a - 2 * PI) / 0.35) ** 2))); s[i ? "lineTo" : "moveTo"](r * cos(a), r * sin(a)); }
  const g = new T.ShapeGeometry(s).rotateX(-PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.35 * hypot(p.getX(i), p.getZ(i)) ** 1.5);
  g.computeVertexNormals();
  return tinted(g, 0xffffff, (x, y, z) => 0.62 + 0.8 * hypot(x, z));
}
function patch() {
  const root = new T.Group(), o = new T.Object3D(), tone = new T.Color(), cloth = (side = T.FrontSide) => new T.MeshLambertMaterial({ vertexColors: true, side });
  root.name = "Pumpkin patch";
  const fruit = [], leaves = [], vines = [];
  seeded(5113, () => {
    for (const z of ROWS)
      for (let x = 128.2; x < 137.6; x += 1.72) {
        const big = BIG.find((b) => b[1] === z && Math.abs(b[0] - x) < 0.87);
        fruit.push(big ? { x: big[0], z, r: range(0.56, 0.68), big } : { x: x + range(-0.2, 0.2), z: z + range(-0.16, 0.16), r: range(0.26, 0.5) });
        if (range(0, 1) < 0.5) fruit.push({ x: x + 0.86, z: z + range(-0.3, 0.3), r: range(0.15, 0.27) });
      }
    // Each plant trails along its row.
    for (const z of ROWS) {
      const line = [];
      for (let x = 127.4; x < 138.2; x += 0.5) { const w = z + 0.34 * sin(x * 2.3 + z); line.push(new T.Vector3(x, ground(x, w) + 0.1 + 0.07 * sin(x * 5), w)); }
      vines.push(new T.TubeGeometry(new T.CatmullRomCurve3(line), 90, 0.022, 5));
    }
    for (const z of ROWS) for (let i = 0; i < 64; i++) leaves.push({ x: range(127.3, 138.3), z: z + range(-0.75, 0.75), size: range(0.24, 0.56), up: range(0.1, 0.34), turn: range(0, 6.28), lean: range(-0.35, 0.35), k: range(0, 1) });
    const skin = new T.InstancedMesh(ribbed(), cloth(), fruit.length), stem = new T.InstancedMesh(tinted(new T.CylinderGeometry(0.05, 0.12, 0.34, 6).translate(0, 0.12, 0), 0x6a6b35), cloth(), fruit.length), bed = new T.InstancedMesh(tinted(new T.SphereGeometry(1, 16, 6, 0, 2 * PI, 0, PI / 2), 0x5a402c, (x, y, z) => 0.85 + 0.2 * y), cloth(), fruit.length);
    fruit.forEach((f, i) => {
      const y = ground(f.x, f.z);
      o.position.set(f.x, y + f.r * 0.6, f.z); o.rotation.set(range(-0.12, 0.12), range(0, 6), range(-0.12, 0.12)); o.scale.set(f.r, f.r * range(0.95, 1.12), f.r); o.updateMatrix(); skin.setMatrixAt(i, o.matrix);
      skin.setColorAt(i, tone.setHSL(range(0.043, 0.066), range(0.8, 0.94), range(0.3, 0.39)));
      o.translateY(f.r * 0.56); o.rotateZ(0.3); o.updateMatrix(); stem.setMatrixAt(i, o.matrix);
      o.position.set(f.x, y - 0.03, f.z); o.rotation.set(0, i, 0); o.scale.set(f.r + 0.24, 0.12, f.r + 0.2); o.updateMatrix(); bed.setMatrixAt(i, o.matrix);
      if (f.r > 0.24) solid.push({ x: f.x, z: f.z, a: f.r * 0.72, b: f.r * 0.72, y: y - 1, top: y + f.r * 1.2 });
    });
    const leaf = new T.InstancedMesh(leafShape(), cloth(T.DoubleSide), leaves.length);
    leaves.forEach((l, i) => { o.position.set(l.x, ground(l.x, l.z) + l.up, l.z); o.rotation.set(l.lean, l.turn, l.lean * 0.7); o.scale.setScalar(l.size); o.updateMatrix(); leaf.setMatrixAt(i, o.matrix); leaf.setColorAt(i, tone.setHSL(0.21 + 0.09 * l.k, 0.4, 0.1 + 0.07 * l.k)); });
    const vine = new T.Mesh(tinted(mergeGeometries(vines), 0x5b6a35), cloth());
    for (const m of [skin, stem, bed, leaf, vine]) { m.castShadow = m !== bed; m.receiveShadow = true; root.add(m); }
  });
  scene.add(root);
}

function can() {
  const tin = tinted(mergeGeometries([
    new T.CylinderGeometry(0.15, 0.17, 0.3, 14), new T.CylinderGeometry(0.02, 0.035, 0.46, 8).rotateX(0.95).translate(0, 0.03, 0.31), new T.CylinderGeometry(0.075, 0.025, 0.07, 10).rotateX(0.95).translate(0, 0.18, 0.52),
    new T.TorusGeometry(0.15, 0.016, 6, 14, PI).rotateY(PI / 2).translate(0, 0.15, 0),
  ]), 0x7d8b8c), m = new T.Mesh(tin.translate(0, -0.3, 0), new T.MeshPhongMaterial({ vertexColors: true, shininess: 30, specular: 0x444a4c }));
  m.castShadow = true;
  m.visible = false;
  scene.add(m);
  return m;
}

export function keepersHut() {
  walls();
  patch();
  const root = new T.Group(), rooms = [], tin = can();
  root.position.set(hut.x, hut.y, hut.z);
  root.rotation.y = hut.yaw;
  root.name = "Keeper's hut";
  scene.add(root);
  const top = off(HEARTH, 4.05), smoke = chimneySmoke([{ x: top.x, y: hut.y + 7.95, z: top.z }]);
  let asked = false, retry = 0, pane;
  const hearth = new T.Color();
  function dress({ scene: model }) {
    model.updateMatrixWorld(true);
    for (const o of [...model.children]) {
      const { name, map, alphaTest } = o.material;
      map.anisotropy = 8;
      map.wrapS = map.wrapT = T.RepeatWrapping;
      if (name.startsWith("in")) { o.material = new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide, alphaTest }); rooms.push(o); }
      else if (name === "glass") { pane = o.material = new T.MeshBasicMaterial({ map, side: T.DoubleSide }); }
      else { o.material = new T.MeshLambertMaterial({ map, vertexColors: true, side: name === "roof" ? T.DoubleSide : T.FrontSide }); o.castShadow = o.receiveShadow = true; }
      root.add(o);
    }
  }

  // ---- where they go. Every way out of the hut and into the patch meets at the gate.
  const at = (x, z, more) => ({ x, z, ...more }), gate = at(139.5, 68.9), sill = off(DOOR, 3.5), step = off(DOOR, 6.4), lanes = AISLES.map((z) => at(138.9, z, { aisle: true }));
  const row = (x, z, aisle, act) => { const s = Math.sign(z - AISLES[aisle]); return { act, face: s > 0 ? 0 : PI, way: [gate, lanes[aisle], at(x, AISLES[aisle]), at(x, z - s * (act === "Water" ? 1.32 : 0.98))] }; };
  const home = { act: "Idle", face: hut.yaw + HEARTH * rad, way: [gate, step, sill, spot(-0.95, 0.35)], indoors: true };
  const jobs = [row(136, 70, 0, "Tend"), row(132.5, 73, 0, "Water"), row(134.6, 73, 1, "Tend"), row(130.6, 76, 1, "Tend"), row(129.4, 70, 0, "Water")];
  const beds = [{ at: at(142.3, 67.6), face: -1.1, way: [gate, at(142.3, 67.6)] }, { at: at(142.2, 72.6), face: -2.2, way: [gate, at(142.2, 72.6)] }, { at: spot(0.35, 1.8), face: hut.yaw - 1.45, way: [gate, step, sill, spot(-0.4, 1.8), spot(0.35, 1.8)], indoors: true }];
  function route(from, to) {
    let i = 0;
    while (i < from.length && i < to.length && from[i] === to[i]) i++;
    const turn = i && !from[i - 1].aisle ? [from[i - 1]] : [];
    return [...from.slice(i).reverse(), ...turn, ...to.slice(i)].slice(from.length > i ? 1 : 0);
  }
  const walker = (place, yaw) => ({ x: place.x, z: place.z, y: ground(place.x, place.z), yaw, path: [], moving: false });
  function go(w, dt, pace, turn, blocked) {
    const next = w.path[0];
    w.moving = false;
    if (!next) return true;
    const dx = next.x - w.x, dz = next.z - w.z, d = hypot(dx, dz);
    if (d < 0.12) { w.path.shift(); return !w.path.length; }
    const left = face(w, Math.atan2(dx, dz), dt, turn);
    if (blocked) return false;
    const s = min(d, pace * dt * smooth(1.5, 0.4, Math.abs(left)));
    w.x += (dx / d) * s; w.z += (dz / d) * s;
    w.moving = s > pace * dt * 0.2;
    return false;
  }
  function face(w, want, dt, rate) {
    let d = ((want - w.yaw + PI) % (2 * PI)) - PI;
    if (d < -PI) d += 2 * PI;
    w.yaw += d * (1 - Math.exp(-dt * rate));
    return d;
  }
  // The floor and its step are a little above the grass.
  const stand = (w, dt) => { w.y += (ground(w.x, w.z) - w.y) * (1 - Math.exp(-dt * 12)); };

  const him = walker(home.way.at(-1), home.face), body = new T.Group();
  body.name = "Keeper";
  body.visible = false;
  scene.add(body);
  let glow, keeper, called = false, place = home, job = 0, until = 6, greet = -99, hello = 0, waited = 0, turnOfJob = 0;
  const dog = flock("hound", { room: 1, shadow: true, near: [16, 40], far: 130 }), hound = walker(beds[0].at, beds[0].face), act = acting("Lie"), lying = new T.Vector3();
  let bed = beds[0], rest = 45, near = 0, sat = 0, seat = beds[0];

  const drops = new T.InstancedMesh(new T.SphereGeometry(0.014, 5, 4), new T.MeshBasicMaterial({ color: 0xb9d4e2, transparent: true, opacity: 0.75 }), 46), o = new T.Object3D(), hand = new T.Vector3(), rose = new T.Vector3();
  drops.frustumCulled = false; drops.visible = false;
  scene.add(drops);
  const wet = Array.from({ length: 46 }, (_, i) => ({ age: i / 46, a: (i * 2.4) % 6.28, r: ((i * 7) % 10) / 10 }));

  function live(dt, p, t) {
    const d = hypot(him.x - p.x, him.z - p.z, max(0, p.y - him.y - 2)), late = p.hour < 6.5 || p.hour > 21 || p.weather === "Rain";
    // He stops for whoever is in his way, and waves to a visitor now and then.
    const ahead = d < 1.7 && sin(him.yaw) * (p.x - him.x) + cos(him.yaw) * (p.z - him.z) > 0.2;
    if (!place.indoors && d < 6 && d > 1.2 && t - greet > 70 && !hello) { greet = t; hello = 3.4; }
    let clip = "Idle";
    him.moving = false;
    if (hello > 0) { hello = max(0, hello - dt); him.moving = false; face(him, Math.atan2(p.x - him.x, p.z - him.z), dt, 4); clip = "Greet"; }
    else if (him.path.length) {
      // He waits a moment, then goes round.
      waited = ahead ? waited + dt : max(0, waited - dt * 0.4);
      if (ahead && waited > 2.5 && !him.path[0].round && hypot(him.x - hut.x, him.z - hut.z) > 6.8) {
        const s = cos(him.yaw) * (p.x - him.x) - sin(him.yaw) * (p.z - him.z) > 0 ? -1 : 1;
        him.path.unshift({ x: p.x + cos(him.yaw) * s * 1.25, z: p.z - sin(him.yaw) * s * 1.25, round: true });
      }
      go(him, dt, 1.3, 5, ahead && waited < 2.5);
    }
    else {
      face(him, place.face, dt, 4);
      clip = place.act;
      if (!turnOfJob) turnOfJob = t;
      if (t - turnOfJob > until || (late && !place.indoors)) {
        const was = place.way;
        if (late) { place = home; until = 20; }
        // Inside, out to two jobs, a word with the dog, two more, and in again.
        else {
          job = (job + 1) % 8;
          if (job === 0) { place = home; until = 16; }
          else if ((job === 3 || job === 6) && !seat.indoors && act.clip !== "Walk") {
            const s = seat.at, a = seat.face, q = at(s.x + sin(a) * 0.45 + cos(a) * 1.02, s.z + cos(a) * 0.45 - sin(a) * 1.02), r = at(s.x + sin(a) * 0.45 - cos(a) * 1.02, s.z + cos(a) * 0.45 + sin(a) * 1.02), beside = hypot(q.x - gate.x, q.z - gate.z) < hypot(r.x - gate.x, r.z - gate.z) ? q : r;
            place = { act: "Pat", face: Math.atan2(s.x + sin(a) * 0.45 - beside.x, s.z + cos(a) * 0.45 - beside.z), way: [gate, beside] }; until = 9; rest = max(rest, 22);
          } else { place = jobs[(job + (job > 3) * 4) % jobs.length]; until = place.act === "Water" ? 12 : 15; }
        }
        him.path = route(was, place.way);
        turnOfJob = 0;
      }
    }
    if (him.path.length) turnOfJob = 0;
    stand(him, dt);

    // The dog is mostly lying down.
    const e = hypot(hound.x - p.x, hound.z - p.z, max(0, p.y - hound.y - 2));
    near = e < 3 ? near + dt : 0;
    if (hound.path.length) { go(hound, dt, 0.92, 4, false); play(act, "Walk", dt, hound.moving ? 1 : 0.5, 0.45); if (!hound.path.length) rest = seat.indoors ? 200 : 60 + 50 * sin(t) ** 2; }
    else {
      rest -= dt;
      face(hound, bed.face, dt, 2.5);
      const want = late && !bed.indoors ? beds[2] : !late && (bed.indoors || rest < 0) ? beds[bed === beds[0] ? 1 : 0] : null;
      if (want && !(place.act === "Pat" && !late)) {
        // Up on his feet first.
        play(act, "Stand", dt, 1, 0.8);
        if (act.time > 1.3) { hound.path = route(bed.way, want.way); bed = seat = want; }
      } else if (near > 1.5 && sat < 12) { sat += dt; play(act, "Sit", dt, 1, 0.9); }
      else {
        if (!near) sat = 0;
        const patted = place.act === "Pat" && !him.path.length, awake = near || patted || (t + 11) % 46 < 17;
        play(act, awake ? "Lie" : "Doze", dt, 1, act.clip === "Sit" || act.clip === "Walk" || act.clip === "Stand" ? 1.1 : 1.4);
      }
    }
    stand(hound, dt);
    return { clip, d };
  }

  const site = {
    him, hound, act, root, jobs, beds,
    get place() { return place; },
    // For checks: put him straight to a job.
    send(to) { place = to; him.path = []; const w = to.way.at(-1); him.x = w.x; him.z = w.z; him.yaw = to.face; him.y = ground(w.x, w.z); turnOfJob = 0; until = 999; hello = 0; greet = clock.value; },
    update(dt, p) {
      const t = clock.value, away = hypot(p.x - hut.x, p.z - hut.z);
      smoke.visible = away < 420;
      if (away < 520 && !asked && t >= retry) { asked = true; fetchModel("keeper_hut").then(dress).catch((e) => { asked = false; retry = t + 8; console.warn("The hut is late", e); }); }
      // The room and all that is in it can only be seen from close by.
      const open = hypot(away, max(0, p.y - hut.y - 6)) < 42, flicker = 1.34 + 0.09 * sin(t * 9.1) * sin(t * 5.3 + 1) + 0.05 * sin(t * 17);
      hearth.setRGB(flicker, flicker * 0.99, flicker * 0.97);
      for (const o of rooms) { o.visible = open; o.material.color.copy(hearth); }
      pane?.color.setScalar(0.5 + 0.75 * (1 - day.value) + 0.03 * sin(t * 8));
      dog.clear();
      if (away > 150) { body.visible = tin.visible = drops.visible = false; dog.done(); return; }
      if (!called && t >= retry) { called = true; loadPerson("keeper").then((create) => { keeper = create(3, { house: "Gryffindor", hair: 0, skin: 0, eyes: "brown", scale: 1.52 }); keeper.title = "The gamekeeper"; body.add(keeper.actor); keeper.actor.traverse((q) => { if (q.isSkinnedMesh) { glow = q.material; glow.emissiveMap = glow.map; } }); keeper.pose(0, false, false, 0, 1, "Idle"); }).catch((e) => { called = false; retry = t + 8; console.warn("The keeper is late", e); }); }
      const { clip } = live(min(dt, 0.1), p, t);
      const fire = (w) => 0.55 * smooth(4.6, 3, hypot(w.x - hut.x, w.z - hut.z));
      if (dog.wake()) {
        if (!dog.look.emissiveMap) { dog.look.emissiveMap = dog.look.map; dog.look.needsUpdate = true; }
        dog.look.emissive.setRGB(1, 0.72, 0.45).multiplyScalar(fire(hound));
      }
      if (dog.data) {
        // All four paws follow the slope he is on.
        const s = sin(hound.yaw) * 0.45, c = cos(hound.yaw) * 0.45, [a, b, e, f] = [-1, 0, 1, 2].map((k) => ground(hound.x + s * k, hound.z + c * k)), fall = (3 * a + b - e - 3 * f) / 4.5, ease = 1 - Math.exp(-dt * 7);
        // The straight line that lies closest to the ground under him.
        const slope = Math.max(-0.4, min(0.4, Math.atan(fall))), lift = (a + b + e + f) / 4 + 0.225 * fall - hound.y;
        hound.pitch = (hound.pitch ?? slope) + (slope - (hound.pitch ?? slope)) * ease;
        hound.lift = (hound.lift ?? lift) + (lift - (hound.lift ?? lift)) * ease;
        dog.put(lying.set(hound.x, hound.y + hound.lift, hound.z), hound.pitch, hound.yaw, 0, 1, act);
      }
      dog.done();
      if (!keeper) return;
      body.visible = true;
      body.position.set(him.x, him.y, him.z);
      body.rotation.y = him.yaw;
      // By his own fire he is lit by it.
      glow.emissive.setRGB(1, 0.72, 0.45).multiplyScalar(fire(him));
      keeper.pose(dt, him.moving, false, t, 1.3, him.moving ? "Walk" : clip);
      // The can goes with him to whatever he is watering.
      const pours = !him.moving && clip === "Water", carries = pours || (place.act === "Water" && him.path.length > 0 && !hello);
      tin.visible = carries;
      drops.visible = pours;
      if (carries) {
        keeper.bones.FingersR.updateWorldMatrix(true, false);
        tin.position.setFromMatrixPosition(keeper.bones.FingersR.matrixWorld);
        tin.rotation.set(pours ? 0.5 + 0.08 * sin(t * 1.3) : 0, him.yaw, 0, "YXZ");
        tin.scale.setScalar(1.25);
      }
      if (pours) {
        tin.updateMatrixWorld();
        rose.set(0, -0.1, 0.56).applyMatrix4(tin.matrixWorld);
        hand.set(sin(him.yaw), 0, cos(him.yaw));
        wet.forEach((w, i) => {
          w.age = (w.age + dt * 1.7) % 1;
          const s = w.age * 0.42, side = cos(w.a) * w.r;
          o.position.set(rose.x + (hand.x * (0.9 + 0.3 * sin(w.a) * w.r) + hand.z * side * 0.35) * s, max(him.y + 0.02, rose.y + 0.1 * s - 6.5 * s * s), rose.z + (hand.z * (0.9 + 0.3 * sin(w.a) * w.r) - hand.x * side * 0.35) * s);
          o.scale.set(1, 2.4, 1); o.updateMatrix(); drops.setMatrixAt(i, o.matrix);
        });
        drops.instanceMatrix.needsUpdate = true;
      }
    },
  };
  return site;
}
