// What a class does. Every pupil has work of their own to get on with, at their own
// pace: hands are put where the work is, and whatever is on the desk answers.
import * as T from "three";
import { clock } from "../kit";
import { speak } from "../voices";
import { voiceOf } from "../students";

const { sin, cos, PI, max, min, floor } = Math, TAU = PI * 2;
const ramp = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const frac = (v) => v - floor(v);
// Which subject has which work.
export const WORK = { Charms: "charm", Transfiguration: "charm", Defence: "duel", History: "listen", "Herb Lore": "herb", Runes: "write", Stargazing: "stars", Foretelling: "orb", Potions: "stir" };

// Where someone is in their round of trying, watching and writing it down.
export function turn(id, t = clock.value) {
  const long = 9 + (id % 5) * 1.1, at = t / long + frac(id * 0.381);
  return { u: frac(at) * long, long, round: floor(at) };
}
// How high the thing in front of them has been charmed, from 0 to 1.
export function charmed(id, t) {
  const { u, round } = turn(id, t), good = frac(round * 0.618 + id * 0.27) > 0.3;
  return good ? ramp(1.3, 2.6, u) * (1 - ramp(5.2, 6.4, u)) * (1 + 0.08 * sin(t * 2.3 + id)) : 0.12 * ramp(1.3, 1.5, u) * (1 - ramp(1.7, 1.9, u));
}
// One frame of work. Returns the clip that goes with it, and moves the hands after it.
export function work(kind, id, t, seated) {
  const { u, long } = turn(id, t), hands = [];
  let wand = 0, head = 0, clip = seated ? "Sit" : "Idle";
  const hand = (side, x, y, z, k, tilt = 0) => { if (k > 0.01) hands.push([side, x, y, z, k, tilt]); };
  const scribble = (k) => { hand(-1, -0.13 + 0.05 * sin(t * 1.1 + id) + 0.012 * sin(t * 13 + id), 0.9 + 0.008 * sin(t * 17), 0.47, k, 0.5); head = 0.3 * k; };
  if (kind === "charm" || kind === "duel") {
    // Swish, and flick.
    const k = ramp(0, 0.45, u) * (1 - ramp(2.2, 2.9, u)), q = ramp(0.5, 1.2, u), f = ramp(1.2, 1.4, u) * (1 - ramp(1.5, 2.1, u)), y = seated ? 1.02 : 1.24;
    hand(-1, -0.16 + 0.17 * sin(q * TAU) * (1 - f), y + 0.09 * sin(q * PI) - 0.02 + 0.13 * f, 0.4 + 0.1 * f, k, -0.75 + 0.7 * f);
    wand = k;
    if (u > 3 && u < 5.4) head = -0.1 * charmed(id, t);
    if (u > 6.6 && seated) scribble(ramp(6.6, 7, u) * (1 - ramp(long - 0.5, long, u)));
    else if (u > 3.2 && u < 6.4) clip = seated ? "Sit talk" : "Idle";
  } else if (kind === "listen" || kind === "write") {
    if (kind === "listen" && id % 4 === 1) { // fast asleep
      head = 0.62 + 0.03 * sin(t * 1.1); hand(-1, -0.1, 0.84, 0.3, 1, 0.6); hand(1, 0.1, 0.84, 0.3, 1, 0.6);
    } else if (u < long * 0.6) scribble(ramp(0, 0.4, u) * (1 - ramp(long * 0.6 - 0.5, long * 0.6, u)));
    else if (id % 3 === 0) hand(-1, -0.22, 1.62 + 0.03 * sin(t * 4), 0.1, ramp(long * 0.6, long * 0.6 + 0.4, u) * (1 - ramp(long - 0.5, long, u)), -0.4);
    else clip = seated ? "Sit talk" : "Talk";
  } else if (kind === "stir") {
    const a = t * 2.1 + id, k = 1 - ramp(long * 0.72, long * 0.76, u) * (1 - ramp(long - 0.4, long, u)), y = seated ? 1.36 : 1.44;
    hand(-1, -0.07 + 0.08 * sin(a), y, 0.46 + 0.08 * cos(a), k, 0.9); hand(1, 0.2, y - 0.28, 0.4, k * 0.7, 0.4); head = 0.2 * k;
  } else if (kind === "herb") {
    // Both hands to the leaves, a long pull, and a pat for the soil.
    const pull = ramp(1, 2.2, u) * (1 - ramp(3.4, 4, u)), pat = u > 4.4 && u < 7 ? abs01(sin(t * 7)) * 0.05 : 0, k = ramp(0, 0.5, u) * (1 - ramp(7.4, 8, u)), y = 0.88 + 0.26 * pull + pat;
    hand(-1, -0.09 - 0.1 * (1 - pull) * (u > 4 ? 1 : 0), y, 0.52 - 0.1 * pull, k, 0.4); hand(1, 0.09 + 0.1 * (1 - pull) * (u > 4 ? 1 : 0), y + 0.01, 0.52 - 0.1 * pull, k, 0.4); head = 0.32 * k;
  } else if (kind === "stars") {
    head = -0.42 * ramp(0, 0.8, u) * (1 - ramp(6, 6.8, u));
    if (id % 3 === 0) hand(-1, -0.3, 1.66, 0.34, ramp(1, 1.6, u) * (1 - ramp(4, 4.6, u)), -0.5); else if (u > 6.9) scribble(ramp(6.9, 7.3, u) * (1 - ramp(long - 0.4, long, u)));
  } else if (kind === "orb") {
    const a = 0.09 * sin(t * 1.3 + id), k = 1 - ramp(6.5, 7, u) * (1 - ramp(long - 0.5, long, u));
    hand(-1, -0.2, 1.0 + a, 0.5, k, 0.3); hand(1, 0.2, 1.0 - a, 0.5, k, 0.3); head = 0.22 * k;
  }
  return { clip, hands, wand, head };
}
const abs01 = (v) => max(0, v);
export function apply(person, w, dt) {
  for (const h of w.hands) person.reach(...h);
  if (w.head) person.nod(w.head);
  person.wield(w.wand);
}

// The things that a class works on: a feather for each pupil who is learning to lift one.
// A quill feather: a pale shaft with a curled, notched vane to either side.
function plume() {
  const pos = [], col = [], n = 12, at = (u, v) => { const w = 0.05 * sin(PI * min(1, 0.12 + u * 0.95)) ** 0.7 * (1 - 0.35 * (Math.round(u * n) % 4 === 3) * Math.abs(v)); return [(u - 0.5) * 0.4, 0.07 * (u - 0.4) ** 2 + 0.014 * Math.abs(v), v * w + 0.05 * u * u - 0.02 * Math.abs(v)]; };
  for (let i = 0; i < n; i++) for (const v of [-1, 1]) {
    const a = at(i / n, 0), b = at((i + 1) / n, 0), c = at((i + 1) / n, v), d = at(i / n, v);
    if (i < 2) { pos.push(...a, ...b, b[0], b[1] + 0.004, b[2] + v * 0.004); for (let k = 0; k < 9; k++) col.push(0.8); continue; }
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const s of [0.72, 0.72, 1, 0.72, 1, 1]) col.push(s, s, s);
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const o = new T.Object3D(), bright = new T.Color();
export function feathers(room, seats, up = 0.8) {
  const shape = plume(), mesh = new T.InstancedMesh(shape, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), seats.length);
  seats.forEach((s, i) => mesh.setColorAt(i, bright.set([0xf6f1e4, 0xdfe8ee, 0xf0d9b0][i % 3])));
  mesh.frustumCulled = false; room.extras.push(mesh);
  room.updates.push((dt, p, t) => {
    seats.forEach((s, i) => { const k = charmed(s.id, t), f = 0.52; o.position.set(s.x + sin(s.yaw) * (f + 0.33) + 0.05 * sin(t + i) * k, s.y + up + 0.03 + k * 0.85, s.z + cos(s.yaw) * (f + 0.33)); o.rotation.set(0.5 * k * sin(t * 1.7 + i), i * 1.9 + t * 0.7 * k, 0.4 * k * cos(t * 1.3 + i)); o.scale.setScalar(1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.instanceMatrix.needsUpdate = true;
  });
}
// Bolts from the wands of those who are practising, to what they are aimed at.
export function bolts(room, pairs) {
  const mesh = new T.InstancedMesh(new T.SphereGeometry(0.07, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), pairs.length * 4);
  pairs.forEach((q, i) => { for (let k = 0; k < 4; k++) mesh.setColorAt(i * 4 + k, bright.set([0xff5a3a, 0x6fb0ff, 0xffd060, 0x9af07a][i % 4])); });
  mesh.frustumCulled = false; room.extras.push(mesh);
  const hits = pairs.map(() => -9);
  room.updates.push((dt, p, t) => {
    pairs.forEach(({ id, from, to }, i) => {
      const { u } = turn(id, t), k = (u - 1.42) / 0.34;
      if (k >= 1 && k < 1.2 && t - hits[i] > 2) hits[i] = t;
      for (let j = 0; j < 4; j++) { const q = k - j * 0.07, on = q > 0 && q < 1; o.position.lerpVectors(from, to, min(1, max(0, q))); o.rotation.set(0, 0, 0); o.scale.setScalar(on ? 1.25 - j * 0.27 : k >= 1 && k < 1.7 && !j ? 3.4 * (1.7 - k) : 0.0001); o.updateMatrix(); mesh.setMatrixAt(i * 4 + j, o.matrix); }
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return hits;
}

// Who speaks when. The teacher greets whoever comes in, teaches, and is answered.
export function talkOver(room, id, name, seat, line) {
  let next = -1, was = -99, lines = 0, until = -9;
  const state = { get speaking() { return clock.value < until; }, near: false };
  state.update = (p) => {
    const t = clock.value, here = p.x > room.lo.x && p.x < room.hi.x && p.z > room.lo.z && p.z < room.hi.z && p.y > room.lo.y && p.y < room.hi.y;
    if (!here) return;
    const fresh = t - was > 25;
    was = t;
    if (fresh) { next = t + 0.9; lines = 0; }
    if (t < next) return;
    const hello = lines === 0, answer = lines % 4 === 3 && room.sit?.length;
    if (answer) {
      const s = room.sit[floor(Math.random() * room.sit.length)], kind = WORK[room.name] === "charm" && Math.random() < 0.7 ? "charm" : "ask";
      const said = speak(voiceOf(s.id), kind, { x: s.x, y: s.y + 1.2, z: s.z }, 0.8);
      next = t + (said?.long ?? 2) + 0.9;
    } else {
      const said = speak(id, hello ? "hello" : "talk", { ...seat, y: seat.y + 1.5 }, 1.15) ?? { text: line(), long: 3 };
      until = t + said.long; next = until + (hello ? 1.6 : 2.4 + Math.random() * 3.4);
      if (hello || lines % 3 === 1) room.say = `${name}  ·  “${said.text}”`;
    }
    lines++;
  };
  return state;
}
