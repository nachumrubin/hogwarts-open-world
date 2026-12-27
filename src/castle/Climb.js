// What makes the grand staircase worth climbing: flights that hurry you along, a step
// with a spring in it, a flock of paper birds that flies up with you, glass fish, a small
// private rain cloud, and pictures with opinions.
import * as T from "three";
import { level, deckUnder } from "./Frame";
import { GS, flightUnder } from "./Staircases";
import { lambert } from "./Classrooms";

const { sin, cos, PI, min, max, abs, hypot, exp, atan2 } = Math, EYE = 1.72;
const VOICES = {
  2: "A painted voice: “Two floors! At this rate you will be here by supper.”",
  3: "A painted voice: “Mind the fish. They are glass, and very vain.”",
  4: "A painted voice: “The library is through there. Tell nobody I sent you.”",
  5: "A painted voice: “North door for the west tower. Yes, really. Do not ask it how.”",
  6: "A painted voice: “It only ever rains on this landing. We have complained.”",
  7: "A painted voice: “You made it! We had a wager. I lost.”",
};
// The stairs carry you on in the direction you walk. Called with how far you have just moved.
let hop = 0, sprung = -99;
export function hurry(p, dx, dz, dt, free) {
  const f = flightUnder(p);
  if (hop > 0) { // Flung by the springy step, in an arc, to the head of the flight.
    hop = max(0, hop - dt);
    const k = 1 - exp(-dt * 3.4), X = flung.x, Z = flung.z;
    p.x += (X - p.x) * k; p.z += (Z - p.z) * k;
    p.y = max(p.y, flung.y + EYE + 1.5 * sin(min(1, hop / 1.1) * PI));
    return;
  }
  if (!f || f.moving) return;
  const u = (dx * sin(f.a) + dz * cos(f.a));
  if (abs(u) < 1e-5) return;
  const X = p.x + dx * 0.85, Z = p.z + dz * 0.85;
  if (free(X, Z)) { p.x = X; p.z = Z; }
}
const flung = { x: 0, y: 0, z: 0 };

export function enliven(room, flights) {
  const o = new T.Object3D(), c = new T.Color(), { x, z } = GS;
  const many = (geometry, material, count, colours) => {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(colours[i % colours.length]));
    room.extras.push(mesh);
    return mesh;
  };
  // Folded birds: two wings that beat about a creased back.
  const wing = (s) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0.24, 0, 0, -0.2, s * 0.34, 0, -0.1], 3)); g.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); return g; };
  const paper = new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: 0x55504a }), COLOURS = [0xf4ecd8, 0xe8b06a, 0x8fc4c0, 0xd98a8a, 0xf4ecd8], birds = [-1, 1].map((s) => many(wing(s), paper, 34, COLOURS));
  let mid = level(2) + 2;
  // Glass fish swim between the third floor and the fifth.
  const fish = many(new T.SphereGeometry(0.16, 10, 7).scale(0.4, 0.75, 1.5), new T.MeshLambertMaterial({ transparent: true, opacity: 0.72, emissive: 0x24343a }), 26, [0x58c0c8, 0xf08a5a, 0xf0d070, 0x7a8af0, 0xd070b0]), tail = many(new T.ConeGeometry(0.13, 0.22, 4).scale(0.25, 1, 1).rotateX(PI / 2), fish.material, 26, [0x58c0c8, 0xf08a5a, 0xf0d070, 0x7a8af0, 0xd070b0]);
  // A cloud no bigger than a sofa rains on one corner of the sixth floor.
  const CX = x + 10.4, CZ = z - 10.4, CY = level(6), puffs = many(new T.SphereGeometry(1, 12, 9), lambert(0xffffff), 9, [0x8a929c, 0x9aa2ac, 0x7a828e]), drops = many(new T.BoxGeometry(0.008, 0.2, 0.008), new T.MeshBasicMaterial({ transparent: true, opacity: 0.5 }), 70, [0xb8d0e0]);
  for (let i = 0; i < 9; i++) { o.position.set(CX + 0.75 * sin(i * 2.4) * (i % 3) * 0.5, CY + 3.6 + 0.15 * (i % 3), CZ + 0.6 * cos(i * 2.4) * (i % 3) * 0.5); o.scale.set(0.55, 0.36, 0.5).multiplyScalar(0.8 + 0.1 * (i % 4)); o.rotation.set(0, i, 0); o.updateMatrix(); puffs.setMatrixAt(i, o.matrix); }
  const heard = new Set();
  room.updates.push((dt, p, t) => {
    const inside = room.holds?.(p.x, p.y, p.z);
    // The flock keeps a little above whoever is climbing.
    mid += ((inside ? min(level(7) + 3.4, max(level(1) + 2.6, p.y + 1.6)) : level(2)) - mid) * (1 - exp(-dt * 0.5));
    for (let i = 0; i < 34; i++) {
      const a = t * (0.42 + (i % 5) * 0.03) + i * 0.185 + (i % 7), r = 3.4 + (i % 6) * 0.72 + 0.5 * sin(t * 0.6 + i), y = mid + 0.35 * ((i % 7) - 3) + 0.4 * sin(t * 0.9 + i * 1.7), beat = sin(t * (9 + (i % 4)) + i * 2) * 0.75;
      for (const [k, s] of [[0, -1], [1, 1]]) { o.position.set(x + sin(a) * r, y + 0.04 * beat, z + cos(a) * r); o.scale.setScalar(1); o.rotation.set(0, a + PI / 2, 0.25 + 0); o.rotateZ(s * (0.35 + beat)); o.updateMatrix(); birds[k].setMatrixAt(i, o.matrix); }
    }
    birds.forEach((b) => (b.instanceMatrix.needsUpdate = true));
    const near = abs(p.y - level(4)) < 14;
    fish.visible = tail.visible = near;
    if (near) {
      for (let i = 0; i < 26; i++) { const a = -t * 0.24 - i * 0.16 - (i % 3) * 0.05, r = 5.8 + 1.2 * sin(a * 3 + 1) + (i % 4) * 0.3, y = level(3) + 5.6 + 2.6 * sin(a * 2) + 0.24 * (i % 5); o.position.set(x + sin(a) * r, y, z + cos(a) * r); o.scale.setScalar(0.8 + (i % 4) * 0.16); o.rotation.set(0, a - PI / 2 + 0.2 * sin(t * 5 + i), 0); o.updateMatrix(); fish.setMatrixAt(i, o.matrix); o.translateZ(-0.27 * o.scale.x); o.rotateY(0.5 * sin(t * 6 + i)); o.updateMatrix(); tail.setMatrixAt(i, o.matrix); }
      fish.instanceMatrix.needsUpdate = tail.instanceMatrix.needsUpdate = true;
    }
    drops.visible = puffs.visible = abs(p.y - CY) < 9;
    if (drops.visible) { o.rotation.set(0, 0, 0); o.scale.setScalar(1); for (let i = 0; i < 70; i++) { const k = (t * 1.5 + i * 0.619) % 1; o.position.set(CX + 0.75 * sin(i * 2.4) * ((i * 0.37) % 1), CY + 3.4 * (1 - k * k), CZ + 0.65 * cos(i * 2.4) * ((i * 0.37) % 1)); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); } drops.instanceMatrix.needsUpdate = true; }
    if (!inside) return;
    const n = Math.round((p.y - EYE - level(0)) / 6);
    if (VOICES[n] && !heard.has(n) && abs(p.y - EYE - level(n)) < 0.1) { heard.add(n); room.say = VOICES[n]; }
    if (hypot(p.x - CX, p.z - CZ) < 1 && abs(p.y - EYE - CY) < 0.5 && !heard.has("rain")) { heard.add("rain"); room.say = "The little cloud is delighted to meet you  ·  You are damp"; }
    // The springy step, a third of the way up the fourth flight.
    const f = flightUnder(p);
    if (f === flights[3] && !f.moving && hop === 0 && t - sprung > 6) {
      const u = (p.x - x) * sin(f.a) + (p.z - z) * cos(f.a);
      if (abs(u + 3) < 0.35) { sprung = t; hop = 1.5; flung.x = x + sin(f.a) * (GS.well + 1.2); flung.z = z + cos(f.a) * (GS.well + 1.2); flung.y = f.y + 6; room.say = "Boing!  ·  You have found the springy step"; }
    }
  });
}
