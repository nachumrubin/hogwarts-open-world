// The third-floor corridor that is out of bounds, the three-headed dog who keeps it, and what he
// keeps: the Mirror of Erised. He cannot stay awake through music, and a harp stands by the door.
import * as T from "three";
import { scene, clock } from "../kit";
import { Room, PALE } from "./Room";
import { flat, shell, wall, gate } from "./Frame";
import { STONE, GOLD, IRON, torch, candles, solidAt } from "./Props";
import { DEEP as D } from "./Undercroft";
import { flock, acting, play } from "../world/Flock";
import { member, STAFF } from "./Staff";

const { sin, cos, PI, min, max, exp, hypot } = Math, EYE = 1.72;
const V = (x, y, z) => new T.Vector3(x, y, z);
const X = -320, A = { z0: -227, z1: -205, half: 4.6, h: 7.2 }, B = { z0: -240.5, z1: -228.5, half: 6, h: 7.2 };
const GLASS = { w: 2.5, h: 4.5, up: 0.34, z: B.z0 };
export const FLUFFY = { x: X, z: A.z0 + 5.4, line: A.z0 + 9.6 }, HARP = { x: X + 3, z: A.z1 - 5.2 };
export const calls = [];
// Where one comes in from the staircase, and the way he then faces.
export const wayIn = [X, D, A.z1 - 0.75, PI];
// The trapdoor behind his paws, and the door by which one leaves the mirror.
export const TRAP = [X, D, A.z0 + 1.75, 0], mirrorDoor = [X, D, B.z1 - 0.75, PI];

export function forbidden() {
  const room = new Room("Third Floor", { place: "The Third-Floor Corridor", lo: [X - A.half, D, A.z0], hi: [X + A.half, D + A.h, A.z1], sees: [], open: () => false, gloom: [0.115, 0.1, 0.1] }), { m } = room, x0 = X - A.half, x1 = X + A.half;
  room.free = true;
  // The floor goes round a square hole with its lid thrown back.
  const H = 0.82, hz = TRAP[2];
  m.slab("floor", STONE, x0, x1, D - 0.3, D, A.z0 - 0.1, hz - H, "dlrbf").slab("floor", STONE, x0, x1, D - 0.3, D, hz + H, A.z1 + 0.5, "dlrbf").slab("floor", STONE, x0, X - H, D - 0.3, D, hz - H, hz + H, "dlrbf").slab("floor", STONE, X + H, x1, D - 0.3, D, hz - H, hz + H, "dlrbf");
  m.shaded((e) => max(0, 1 - (D - e.y) / 2.4), () => { for (let i = 0; i < 6; i++) m.chamber("plain", 0x7a7066, X - H, X + H, hz - H, hz + H, D - 0.42 * (i + 1), D - 0.42 * i); }); m.box("plain", 0x000000, X, D - 2.5, hz, H * 2, 0.02, H * 2);
  for (const e of [-1, 1]) m.box("oak", 0xa88e70, X, D + 0.015, hz + e * (H + 0.07), H * 2 + 0.28, 0.07, 0.14).box("oak", 0xa88e70, X + e * (H + 0.07), D + 0.015, hz, 0.14, 0.07, H * 2);
  m.at(X - H - 0.12, D + 0.06, hz, 0, () => { m.box("planks", 0xc8b090, -0.78, 0.03, 0, 1.56, 0.07, 1.6); for (const e of [-0.5, 0.5]) m.box("plain", IRON, -0.7, 0.075, e, 1.3, 0.02, 0.09); m.lathe("plain", IRON, -1.35, 0.09, 0, [[0.09, -0.015], [0.115, 0], [0.09, 0.015], [0.065, 0]], 14); }, 1, 0, 0.0);
  m.chamber("rubble", STONE, x0, x1, A.z0, A.z1, D, D + A.h);
  m.vault("trim", 0xcfc6b8, x0, x1, A.z0, A.z1, D + 4.4, 2.7, 1, 4, 0xbdb2a2, 0.2);
  m.at(X, D, A.z1, PI, () => { m.frame("trim", STONE, 2.1, 3.5, 0.34, 0.16, true, false); for (const s of [0, PI]) m.at(0, 0, 0.05, s, () => m.stand("leaf"), V(1.05, 3.5, 1)); });
  // Half columns carry the ribs. By his place the stone is scored and the floor strewn with what he was given to chew.
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) { const z = A.z0 + i * 5.5; m.pillar(STONE, X + s * A.half, D, z, 0.24, 4.5, 10); m.at(X + s * A.half, D, z, s * -PI / 2, () => m.foot(0.7, 0.2, { reach: 0.6 })); }
  for (const s of [-1, 1]) for (const z of [A.z1 - 2.8, A.z1 - 8.2, A.z0 + 2.6]) torch(room, X + s * A.half, D + 2.6, z, s * -PI / 2, z > A.z0 + 4 ? 7 : 5);
  for (const [s, z, y] of [[-1, 6.6, 1.5], [1, 7.1, 1.1], [-1, 8.4, 0.9]]) m.at(X + s * (A.half - 0.012), D + y, A.z0 + z, s * -PI / 2, () => { for (let i = 0; i < 4; i++) m.beam("plain", 0x2a2624, [i * 0.13, 0.5, 0], [i * 0.13 + 0.22, -0.4 - 0.1 * (i % 2), 0], 0.022, 0.006); });
  const bone = (x, z, yaw, l) => m.at(x, D + 0.05, z, yaw, () => { m.beam("plain", 0xb8a988, [-l / 2, 0, 0], [l / 2, 0, 0], 0.055); for (const e of [-1, 1]) for (const q of [-1, 1]) m.ball("plain", 0xc2b494, e * l / 2, 0.005, q * 0.04, 0.09, 0.08, 0.09, 6); });
  for (const [x, z, yaw, l] of [[-3.4, 10.6, 0.5, 0.6], [-3.1, 10.2, 2, 0.45], [3.6, 9.2, 1.1, 0.7], [-2.9, 4.4, 2.6, 0.5], [3.3, 3.6, 0.2, 0.42], [3.7, 11.2, 2.3, 0.5]]) bone(X + x, A.z0 + z, yaw, l);
  // His chain: a ring in the wall, and more links than would hold him.
  m.lathe("plain", IRON, X - A.half + 0.1, D + 0.9, A.z0 + 3, [[0.16, -0.03], [0.2, 0], [0.16, 0.03], [0.13, 0]], 12);
  for (let i = 0; i < 26; i++) { const k = i / 25, at = (q) => [X - A.half + 0.15 + q * 2.2, D + 0.05 + 0.85 * max(0, 1 - q * 3.4) ** 2, A.z0 + 3 + 0.9 * sin(q * 5) + q * 0.6]; m.beam("plain", 0x35302e, at(k), at(min(1, k + 0.034)), i % 2 ? 0.075 : 0.035, i % 2 ? 0.035 : 0.075); }
  harp(room, m);
  flat(x0, x1, A.z0, A.z1 + 0.6, D); shell(x0, x1, A.z0, A.z1, D, D + A.h, [], 1.5);
  const bar = gate(wall(X, FLUFFY.line, A.half * 2, 0.3, D - 1, D + A.h)), body = gate(wall(X, FLUFFY.z - 0.2, 2.6, 6.2, D - 1, D + 1.6));

  // The dark beneath him.
  const shade = new T.Mesh(new T.PlaneGeometry(6.4, 9.6).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { low: { value: 0 } }, vertexShader: "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform float low;varying vec2 q;void main(){gl_FragColor=vec4(0.,0.,0.,mix(.5,.74,low)*smoothstep(1.,mix(.25,.42,low),length(q)));}" }));
  shade.position.set(FLUFFY.x, D + 0.012, FLUFFY.z); shade.renderOrder = 1; room.extras.push(shade);
  // ---- him
  const EYES = { asleep: { value: 0 }, eyes: { value: Array.from({ length: 6 }, () => V(0, -9, 0)) } };
  const dog = flock("cerberus", { room: 1, near: [], far: 80, dark: 1, uniforms: EYES, prepare: ({ meta }) => meta.spots.forEach((q, i) => EYES.eyes.value[i].set(...q)), vertex: "varying vec3 rest_;\n", rest: "rest_=position;", fragmentHead: "varying vec3 rest_;uniform vec3 eyes[6];uniform float asleep;float amber(vec3 c){return smoothstep(.1,.16,c.r)*smoothstep(.15,.09,c.b/max(c.r,.01));}\n",
    // The lids come down over his six eyes, and in the dark the eyes shine a little.
    fragment: "float lit_=amber(diffuseColor.rgb);for(int i=0;i<6;i++){vec3 e=rest_-eyes[i];float r=length(e*vec3(1.,1.25,.6));if(r<.085){float lid=e.y+.022-.09*r*r/.007*.12;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.083,.05,.031),vec3(.014,.009,.007),smoothstep(.011,.004,abs(lid))*smoothstep(.066,.05,r)),smoothstep(.082,.062,r)*smoothstep(-.02,.02,e.y+.08-.16*(1.-asleep)));}}", glow: "totalEmissiveRadiance+=vec3(.55,.24,.03)*lit_*(1.-asleep);", material: { roughness: 0.86 } });
  const act = acting("Stand"), at = V(FLUFFY.x, D - 0.05, FLUFFY.z);
  let playing = 0, tune = 0, nod = 0, sound = 0, warned = -99, came = -99, last = -1, armed = true;
  dog.root.visible = false;
  const state = { get asleep() { return EYES.asleep.value > 0.5; }, dog, act, play() { playing = 40; tune = 0; } };
  room.fluffy = state;
  room.updates.push((dt, p, t) => {
    if (t === last) return; last = t;
    const here = p.z > A.z0 - 1 && p.z < A.z1 + 1 && Math.abs(p.y - EYE - D) < 4 && Math.abs(p.x - X) < 8;
    if (here && t - came > 60) room.say = "The third-floor corridor  ·  Out of bounds, and for a very good reason";
    if (here) came = t;
    // The harp plays by itself for whoever comes up to it.
    const close = here && hypot(p.x - HARP.x, p.z - HARP.z) < 2.1;
    if (close && armed) { armed = false; if (playing < 25) { playing = 40; tune = 0; room.say = "The harp remembers a tune  ·  One head nods, then another, and then the third"; } }
    if (!close && hypot(p.x - HARP.x, p.z - HARP.z) > 2.7) armed = true;
    playing = max(0, playing - dt);
    // Nobody is shut in behind him.
    const past = here ? p.z < FLUFFY.line - 0.4 : p.z < A.z0 && Math.abs(p.x - X) < 8;
    if (past) playing = max(playing, 6);
    room.music = playing > 0 ? 1 : 0;
    if (playing > 0 && (tune -= dt) < 0) { tune = 6.4; if (here) calls.push({ kind: "harp", x: HARP.x, y: D + 1.4, z: HARP.z }); }
    nod += ((playing > 0 ? 1 : 0) - nod) * (1 - exp(-dt * 0.9));
    const asleep = nod > 0.62;
    EYES.asleep.value += ((asleep ? 1 : 0) - EYES.asleep.value) * (1 - exp(-dt * 2.2));
    shade.material.uniforms.low.value = EYES.asleep.value;
    bar.open = asleep; body.open = !asleep;
    if (!dog.wake()) return;
    for (const o of dog.drawn) if (!o.layers.isEnabled(1)) o.layers.enable(1);
    dog.root.visible = room.group.visible;
    const d = p.z - FLUFFY.line, angry = here && !asleep && d < 4.4;
    play(act, asleep ? "Doze" : angry ? "Snarl" : "Stand", dt, 1, asleep ? 1.6 : 0.45);
    dog.clear(); dog.put(at, 0, 0, 0, 1, act); dog.done();
    if ((sound -= dt) < 0 && here) {
      sound = asleep ? 4 : angry ? 1.5 + Math.random() : 5 + Math.random() * 4;
      calls.push({ kind: asleep ? "snore" : angry && Math.random() < 0.6 ? "hound" : "growl", x: X + (Math.random() - 0.5) * 2, y: D + 2.6, z: FLUFFY.z + 3 });
    }
    if (angry && t - warned > 24) { warned = t; room.say = "Fluffy  ·  Three heads, one temper  ·  They say he drops off at a little music"; }
  });
  return room;
}

// A concert harp, gilt, with its strings set moving while it plays.
function harp(room, m) {
  const { x, z } = HARP, TURN = 0.45;
  m.at(x, D, z, TURN, () => {
    m.foot(0.8, 0, { reach: 0.6 });
    m.lathe("gilt", GOLD, 0, 0, 0.05, [[0.36, 0], [0.38, 0.05], [0.33, 0.1], [0.27, 0.17], [0.24, 0.22], [0, 0.24]], 20);
    // The column, fluted, with a crown.
    m.lathe("gilt", 0xc99a40, 0.34, 0.16, 0, [[0.075, 0], [0.085, 0.06], [0.05, 0.12], [0.042, 0.9], [0.05, 1.34], [0.085, 1.42], [0.095, 1.52], [0.06, 1.56], [0.085, 1.66], [0.03, 1.72], [0, 1.74]], 12);
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; m.ball("gilt", GOLD, 0.34 + sin(a) * 0.08, 1.83, cos(a) * 0.08, 0.035, 0.07, 0.035, 5); }
    // The sound box leans back, and the neck runs down to it in an S.
    const P = (k) => [-0.12 - 0.42 * k, 0.2 + 1.16 * k, 0], N = (k) => [0.34 - 0.88 * k, 1.72 - 0.3 * sin(k * PI * 1.15) - 0.32 * k + 0.1 * k * k, 0];
    for (let i = 0; i < 10; i++) { const k = i / 10, w = 0.24 - 0.13 * k; m.beam("oak", 0xffd9a8, P(k), P(k + 0.1), w * 0.62, w); m.beam("gilt", GOLD, P(k).map((v, j) => v + [0.055, 0.02, 0][j]), P(k + 0.1).map((v, j) => v + [0.055, 0.02, 0][j]), 0.03, 0.012); }
    for (let i = 0; i < 14; i++) m.beam("gilt", 0xc99a40, N(i / 14), N((i + 1) / 14), 0.05, 0.085);
    m.ball("gilt", GOLD, ...N(1), 0.14, 0.14, 0.1, 10);
  });
  solidAt(x, D, z, 0.9, 1.6, 0.9);
  room.lamp(x - 0.7, D + 2.3, z, 5, PALE);
  const n = 26, strings = new T.InstancedMesh(new T.BoxGeometry(0.004, 1, 0.004), new T.MeshBasicMaterial({ color: 0xe6d3a0 }), n), o = new T.Object3D(), home = new T.Matrix4().makeRotationY(TURN).setPosition(x, D, z), k_ = (i) => 0.06 + (i / (n - 1)) * 0.88;
  strings.frustumCulled = false; room.extras.push(strings);
  const notes = new T.InstancedMesh(new T.OctahedronGeometry(0.028), new T.MeshBasicMaterial({ color: 0xffd98a }), 18); notes.frustumCulled = false; room.extras.push(notes);
  let on = 0;
  room.updates.push((dt, p, t) => {
    on += ((room.music ? 1 : 0) - on) * (1 - exp(-dt * 2));
    for (let i = 0; i < n; i++) {
      const k = k_(i), a = [-0.12 - 0.42 * k + 0.06, 0.24 + 1.16 * k], q = min(1, max(0, (0.34 - (a[0] + 0.04)) / 0.88)), top = 1.68 - 0.3 * sin(q * PI * 1.15) - 0.32 * q + 0.1 * q * q, h = max(0.03, top - a[1]), pluck = on * max(0, sin(t * 2.1 + i * 1.7)) ** 6;
      o.position.set(a[0] + 0.02, a[1] + h / 2, 0.012 * pluck * sin(t * 71 + i)); o.rotation.set(0, 0, 0); o.scale.set(1 + pluck, h, 1 + pluck * 3); o.updateMatrix(); strings.setMatrixAt(i, o.matrix.premultiply(home));
    }
    strings.instanceMatrix.needsUpdate = true;
    // Notes drift off towards him.
    for (let i = 0; i < 18; i++) { const k = (t * 0.11 + i * 0.618) % 1; o.position.set(x - 0.4 - k * 2.6 + 0.4 * sin(k * 7 + i * 2), D + 1.3 + 1.5 * sin(k * 2.2) + 0.2 * sin(t + i), z - k * 7.5 + 0.4 * cos(i * 3)); o.rotation.set(t + i, t * 1.3, 0); o.scale.setScalar(max(0.001, on * min(1, k * 6) * (1 - k) * 1.4)); o.updateMatrix(); notes.setMatrixAt(i, o.matrix); }
    notes.instanceMatrix.needsUpdate = true;
  });
}

// ---- The room beyond --------------------------------------------------------
// What the glass shows is a second room behind the wall, laid out the other way about, so that it moves as a
// reflection should and costs no second picture. Only you and those with you are in it.
export function mirrorRoom() {
  const x0 = X - B.half, x1 = X + B.half, Z = GLASS.z, room = new Room("Mirror Room", { place: "A disused classroom", lo: [x0, D, B.z0], hi: [x1, D + B.h, B.z1], sees: [], open: () => false, gloom: [0.075, 0.08, 0.11] }), { m } = room;
  room.free = true;
  const door = { at: X, y: D, w: 2.4, h: 4, deep: 0 }, glass = { at: X, y: D + GLASS.up, w: GLASS.w, h: GLASS.h, deep: 0 };
  for (const s of [1, -1]) {
    // s: 1 the room, -1 its image. f turns one into the other.
    const f = (z) => (s > 0 ? z : 2 * Z - z), za = min(f(B.z0), f(B.z1)), zb = max(f(B.z0), f(B.z1));
    m.slab("floor", STONE, x0, x1, D - 0.3, D, za, zb, "dlrbf");
    m.chamber("rubble", STONE, x0, x1, za, zb, D, D + B.h, s > 0 ? { n: [glass], s: [door] } : { n: [door], s: [glass] });
    m.vault("trim", 0xb9b6bc, x0, x1, za, zb, D + 3.9, 3.2, 3, 2, 0xa8a4a8, 0.2);
    m.at(X, D, f(B.z1), s > 0 ? PI : 0, () => m.frame("trim", STONE, 2.4, 4, 0.34, 0.16, true, false));
    m.at(X, D, f(B.z1), 0, () => { for (const e of [0, PI]) m.at(0, 0, s * 0.12, e, () => m.stand("leaf"), V(1.2, 4, 1)); });
    for (const e of [-2, 2]) { m.pillar(STONE, X + e, D, f(Z + 6), 0.26, 4, 10, { shafts: 4 }); m.at(X + e, D, f(Z + 6), 0, () => m.foot(0.8, 0, { reach: 0.7 })); }
    // Desks nobody needs any more, stacked against the walls.
    for (const [x, z, yaw, tilt] of [[-4.9, 3.2, 0.1, 0], [-5.0, 4.9, -0.08, 0], [4.9, 8.6, 0.12, 0]]) m.at(X + x, D, f(Z + z), PI / 2 + s * yaw, () => m.stand("desk"));
    for (const [x, z] of [[4.6, 3.1], [-4.4, 9.4]]) m.at(X + x, D, f(Z + z), s * 0.7, () => m.stand("book-pile"));
    for (const e of [-1, 1]) for (const z of [1.7, 9.6]) { if (s > 0) candles(room, X + e * (z < 5 ? 2.6 : 4.4), D, f(Z + z), 0, 4.2); else { const cx = X + e * (z < 5 ? 2.6 : 4.4), cz = f(Z + z); m.at(cx, D, cz, 0, () => m.stand("candlestand")); for (const [u, h] of [[-0.215, 1.86], [0, 2.01], [0.215, 1.86]]) room.candle(cx + u, D + h, cz); room.lamp(cx, D + 2.1, cz, 4.2); } }
    room.lamp(X, D + 4.6, f(Z + 3.6), 9, [0.62, 0.74, 1]);
  }
  for (const [x, z, w, h, d, yaw] of [[-4.9, 3.2, 0.7, 0.9, 1.3], [-5, 4.9, 0.7, 0.9, 1.3], [4.9, 8.6, 0.7, 0.9, 1.3], [4.6, 3.1, 0.7, 0.6, 0.7], [-4.4, 9.4, 0.7, 0.6, 0.7]]) solidAt(X + x, D, Z + z, w, h, d);
  for (const e of [-1, 1]) wall(X + e * 2, Z + 6, 0.7, 0.7, D, D + 4);
  // The frame: gold to the vault, between twisted columns, on two clawed feet.
  m.at(X, D + GLASS.up, Z, 0, () => {
    m.frame("gilt", GOLD, GLASS.w, GLASS.h, 0.1, 0.2, true, false); m.at(0, 0, 0, 0, () => m.frame("gilt", 0xa67a2c, GLASS.w + 0.2, GLASS.h + 0.12, 0.2, 0.13, true, false)); m.frame("gilt", 0xd2a548, GLASS.w + 0.62, GLASS.h + 0.42, 0.06, 0.2, true, false);
    for (const e of [-1, 1]) for (let i = 0; i < 15; i++) m.ball("gilt", 0xe0b860, e * (GLASS.w / 2 + 0.15), 0.12 + i * 0.2, 0.2, 0.1, 0.13, 0.08, 6);
    m.at(0, GLASS.h * 1.0, 0.16, 0, () => { for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const P = (k) => [e * (0.1 + 0.62 * sin(k * 2.6)), 1.05 - 0.95 * k + 0.25 * sin(k * 5), 0.02]; m.beam("gilt", 0xd2a548, P(i / 9), P((i + 1) / 9), 0.09 - 0.007 * i, 0.08); } m.ball("gilt", 0xe0b860, 0, 1.12, 0.03, 0.26, 0.34, 0.14, 12).ball("plain", 0x5a86b8, 0, 1.12, 0.1, 0.13, 0.17, 0.08, 10); });
    m.box("gilt", 0xa67a2c, 0, -0.1, 0.14, GLASS.w + 1.1, 0.24, 0.3).box("gilt", GOLD, 0, 0.03, 0.17, GLASS.w + 0.9, 0.05, 0.3);
  });
  for (const e of [-1, 1]) {
    const cx = X + e * (GLASS.w / 2 + 0.42);
    m.lathe("gilt", GOLD, cx, D + GLASS.up, Z + 0.2, [[0.17, 0], [0.18, 0.08], [0.1, 0.16], [0.13, 0.26], [0.075, 0.34], [0.07, 3.0], [0.13, 3.1], [0.09, 3.18], [0.17, 3.34], [0.19, 3.42], [0.05, 3.5], [0.1, 3.62], [0.08, 3.74], [0, 3.95]], 14);
    for (let i = 0; i < 44; i++) { const a = i * 0.5, y = D + GLASS.up + 0.36 + i * 0.06, P = (q) => [cx + sin(a + q) * 0.085, y + q * 0.12, Z + 0.2 + cos(a + q) * 0.085]; m.beam("gilt", 0xd2a548, P(0), P(0.5), 0.034); }
    // Three talons in front and one behind, gripping a ball.
    m.ball("gilt", 0xa67a2c, cx, D + 0.1, Z + 0.3, 0.2, 0.2, 0.2, 10);
    for (const a of [-0.8, 0, 0.8, PI]) { const P = (k) => [cx + sin(a) * (0.06 + 0.1 * sin(k * PI * 0.8)), D + 0.34 * (1 - k), Z + 0.3 + cos(a) * (0.06 + 0.12 * sin(k * PI * 0.8))]; for (let i = 0; i < 6; i++) m.beam("gilt", GOLD, P(i / 6), P((i + 1) / 6), 0.06 - 0.007 * i); }
  }
  // What is carved round the top.
  room.after = [() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 96; const g = c.getContext("2d"); g.font = "600 50px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 5; g.strokeStyle = "rgba(40,22,4,.9)"; g.fillStyle = "#ffdf94"; const words = "erised stra ehru oyt ube cafru oyt on wohsi"; g.strokeText(words, 512, 50, 1000); g.fillText(words, 512, 50, 1000);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const plate = new T.Mesh(new T.PlaneGeometry(GLASS.w + 0.86, (GLASS.w + 0.86) * 0.094), new T.MeshBasicMaterial({ map, transparent: true, color: 0xc9b088, depthWrite: false })); plate.position.set(X, D + GLASS.up - 0.1, Z + 0.296); plate.layers.enable(1); room.group.add(plate);
  }];
  // The glass: silver mist that clears for whoever stands before it.
  const mist = { time: clock, clear: { value: 0 } }, sheet = new T.Shape(), w = GLASS.w / 2 + 0.03; sheet.moveTo(-w, 0); sheet.lineTo(w, 0); sheet.lineTo(w, GLASS.h * 1.3); sheet.lineTo(-w, GLASS.h * 1.3);
  const pane = new T.Mesh(new T.ShapeGeometry(sheet), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: mist, vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float time,clear;varying vec2 q;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec2 p=q*1.3+vec2(sin(time*.11)*.6,-time*.07);float a=n(p+n(p*1.7+time*.05)*1.6),b=n(p*2.7-time*.08);float m=a*.65+b*.35;
        float edge=smoothstep(.55,1.35,abs(q.x))+smoothstep(.9,0.,q.y)*.5;
        float veil=mix(.93,.07+.5*edge*m,smoothstep(m*.55,m*.55+.45,clear));
        gl_FragColor=vec4(mix(vec3(.10,.13,.19),vec3(.42,.5,.62),m)*(.75+.35*m),veil);
        #include <colorspace_fragment>
      }` }));
  pane.position.set(X, D + GLASS.up, Z - 0.04); pane.renderOrder = 4; room.extras.push(pane);
  // Dust in the light.
  const motes = 40, dust = new T.InstancedMesh(new T.OctahedronGeometry(0.008), new T.MeshBasicMaterial({ color: 0xaebcd8, transparent: true, opacity: 0.55 }), motes), o = new T.Object3D(); dust.frustumCulled = false; room.extras.push(dust);
  flat(x0, x1, B.z0, B.z1, D); shell(x0, x1, B.z0, B.z1, D, D + B.h, [], 1.5);

  // ---- who is in the glass
  const other = new T.Group(); other.name = "In the glass"; other.matrixAutoUpdate = false; room.extras.push(other);
  const hand = V(0, 0, 0), flip = new T.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * Z), twins = [];
  let from = null, family = null, asked = false, said = -99, stood = 0, last = -1;
  function double(player) {
    from = player;
    player.traverse((a) => {
      if (!a.isMesh) return;
      const b = a.isSkinnedMesh ? new T.SkinnedMesh(a.geometry, a.material) : new T.Mesh(a.geometry, a.material);
      // The bones are the player's own; only where they are drawn is turned about.
      if (a.isSkinnedMesh) { b.bind(a.skeleton, a.bindMatrix); b.bindMode = T.DetachedBindMode; b.bindMatrixInverse.identity(); }
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; b.frustumCulled = false; b.layers.enable(1); other.add(b); twins.push([a, b]);
    });
  }
  const shown = (a) => { for (let q = a; q; q = q.parent) if (!q.visible) return false; return true; };
  room.glass = { twins, get family() { return family; }, mist };
  room.updates.push((dt, p, t) => {
    if (t === last) return; last = t;
    for (let i = 0; i < motes; i++) { o.position.set(X + 2.6 * sin(i * 2.4 + t * 0.03), D + 0.4 + ((i * 0.37 + t * 0.035) % 1) * 4.6, Z + 1 + 3.4 * ((i * 0.618) % 1) + 0.3 * sin(t * 0.2 + i)); o.scale.setScalar(0.6 + (i % 3) * 0.4); o.updateMatrix(); dust.setMatrixAt(i, o.matrix); } dust.instanceMatrix.needsUpdate = true;
    const inside = p.z < B.z1 + 0.5 && p.z > B.z0 && Math.abs(p.y - EYE - D) < 3, d = hypot(p.x - X, p.z - Z), before = inside && d < 5.6;
    mist.clear.value += ((before ? 1 : 0) - mist.clear.value) * (1 - exp(-dt * (before ? 0.8 : 1.6)));
    other.visible = inside;
    if (!inside) { stood = 0; return; }
    if (!from) { const player = scene.getObjectByName("Player"); if (player) double(player); }
    for (const [a, b] of twins) { b.visible = shown(a); if (b.visible) { if (a.isSkinnedMesh) b.matrixWorld.copy(flip); else b.matrixWorld.multiplyMatrices(flip, a.matrixWorld); } }
    // Behind you, when you look round, there is nobody.
    if (!asked) {
      asked = true;
      Promise.all(["james", "lily"].map(member)).then((two) => { family = two; two.forEach((q, i) => { q.actor.visible = false; room.group.add(q.actor); room.admit?.(q.actor); }); }).catch((e) => console.warn("Nobody in the glass", e));
    }
    if (family) family.forEach((q, i) => {
      const side = i ? 1 : -1, tx = min(X + 2.6, max(X - 2.6, p.x + side * 0.56)), tz = 2 * Z - min(B.z1 - 1, p.z + 0.4);
      if (!q.actor.visible) q.actor.position.set(tx, D, tz); q.actor.visible = true;
      // They keep beside you without hurrying.
      const a = q.actor.position, gx = tx - a.x, gz = tz - a.z, far = hypot(gx, gz), go = far > 0.25 ? min(1.3, far * 1.6) : 0; if (go) { a.x += gx / far * go * dt; a.z += gz / far * go * dt; }
      q.actor.rotation.y = go > 0.5 ? q.actor.rotation.y + Math.atan2(sin(Math.atan2(gx, gz) - q.actor.rotation.y), cos(Math.atan2(gx, gz) - q.actor.rotation.y)) * min(1, dt * 5) : q.actor.rotation.y + Math.atan2(sin(-side * 0.16 - q.actor.rotation.y), cos(-side * 0.16 - q.actor.rotation.y)) * min(1, dt * 4);
      q.hold = max(0, min(1, (q.hold ?? 0) + (go < 0.3 && stood > 1.2 + i ? dt : -dt * 2)));
      q.pose(dt, go > 0.3, false, t, max(0.5, go), go > 0.3 ? undefined : "Idle");
      // One hand on your shoulder. The other hangs.
      if (q.hold > 0.01) { const k = q.hold * q.hold * (3 - 2 * q.hold), s = -side; q.body.worldToLocal(hand.set(p.x + side * 0.17, D + 1.47, 2 * Z - p.z - 0.06)); q.reach(s, hand.x, hand.y, hand.z, k, 0.5); q.reach(side, side * 0.27, 0.86, 0.09, k * 0.85); }
    });
    stood = before ? stood + dt : 0;
    if (before && t - said > 40 && stood > 1.6) { said = t; room.say = "The Mirror of Erised  ·  They have your eyes. When you turn round, there is nobody there"; }
  });
  return room;
}
Object.assign(STAFF, {
  james: { name: "A man with your untidy hair", file: "clerk", scale: 1.02, eyes: "hazel", rests: true, says: [""] },
  lily: { name: "A woman with your eyes", file: "seamstress", scale: 0.98, eyes: "green", rests: true, says: [""] },
});
