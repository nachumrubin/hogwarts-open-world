// Under the castle: a deep stair from the entrance hall, a vaulted passage, the potions
// cellar, and two of the house common rooms, one in a crystal cave and one round a tree.
import * as T from "three";
import { Room, PALE, FIRE } from "./Room";
import { HALL as F, flat, stairs, wall, shell, drum } from "./Frame";
import { STONE, WOOD, DARK, GOLD, BRASS, IRON, torch, branch, bench, table, chair, armchair, bookcase, banner, rug, door, solidAt } from "./Props";
import { post } from "./Staff";
import { lambert } from "./Classrooms";

const { sin, cos, PI, abs, min, max, hypot } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
export const DEEP = F - 10, ENTRY = { x: -314, z: -173.5, w: 2.4, h: 4 };
const D = DEEP, SX0 = -334, SX1 = -315.5, HX0 = -366, MID = -173.5;
const COPPER = 0x9a5228, o3 = new T.Object3D(), tint = new T.Color();

function make(name, place, x0, x1, z0, z1, H, sees, gloom) {
  const room = new Room(name, { place, lo: [x0, D, z0], hi: [x1, D + H, z1], sees, open: () => false, gloom });
  room.free = true;
  return room;
}
function lantern(room, x, y, z, drop, power = 6, colour) {
  room.m.at(x, y, z, 0, (m) => {
    m.lathe("gilt", COPPER, 0, 0, 0, [[0.16, 0], [0.19, 0.04], [0.16, 0.08]], 8).lathe("gilt", COPPER, 0, 0.46, 0, [[0.2, 0], [0.16, 0.08], [0.03, 0.22]], 8).beam("plain", IRON, [0, 0.66, 0], [0, drop, 0], 0.02);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; m.beam("gilt", COPPER, [sin(a) * 0.16, 0.05, cos(a) * 0.16], [sin(a) * 0.17, 0.48, cos(a) * 0.17], 0.018); }
  });
  room.flame(x, y + 0.24, z, 0.13, power, colour);
}

export function undercroft(hang) {
  // The stair goes down thirty-odd steps between bare walls.
  const z0 = MID - 2.3, z1 = MID + 2.3, H = 15, foot = SX0 + 1.6, head = SX1 - 1, N = 32;
  const stair = make("Undercroft Stair", "The Undercroft Stair", SX0, SX1, z0, z1, H, ["Entrance Hall", "Undercroft"], [0.12, 0.09, 0.07]);
  {
    const { m } = stair;
    m.chamber("rubble", STONE, SX0, SX1, z0, z1, D, D + H, { e: [{ at: MID, y: F, w: 2.4, h: 4, deep: 0 }], w: [{ at: MID, y: D, w: 3, h: 3.8, deep: 1.5 }] });
    for (let i = 0; i < N; i++) { const a = foot + ((head - foot) * i) / N, b = foot + ((head - foot) * (i + 1)) / N, h = D + ((i + 1) / N) * 10; m.slab("floor", STONE, a, b, h - 0.5, h, z0, z1, "dr"); }
    m.slab("floor", STONE, SX0 - 1.6, foot, D - 0.3, D, z0, z1, "dlrbf").slab("floor", STONE, head, SX1 + 1.6, F - 0.3, F, z0, z1, "dbf");
    m.vault("trim", 0xd8cfc0, SX0, SX1, z0, z1, D + H - 2.2, 2.1, 4, 1, 0xc8bdac, 0.18);
    for (let i = 0; i < 4; i++) { const x = SX0 + 2.6 + i * 4.4, y = D + 3.2 + i * 2.55; lantern(stair, x, y, MID, D + H - 0.4 - y, 9, i < 2 ? [1, 0.6, 0.35] : undefined); }
    for (const [x, s] of [[-319.5, 1], [-325, -1], [-330.5, 1]]) hang(stair, x, D + ((x - foot) / (head - foot)) * 10 + 2.6, s > 0 ? z1 : z0, s > 0 ? PI : 0, 1.1, 1.4);
    stairs(foot, head, z0, z1, "x", D, F); flat(SX0 - 1.8, foot, z0, z1, D); flat(head, SX1 + 1.8, z0, z1, F);
    for (const s of [-1, 1]) wall((SX0 + SX1) / 2, MID + s * 3, 22, 1.4, D - 1, D + H);
    for (const s of [-1, 1]) { wall(SX0 - 0.75, MID + s * 2.2, 1.5, 1.4, D - 1, D + H); wall(SX1 + 0.75, MID + s * 2.2, 1.5, 2, F - 1, D + H); }
    wall(SX0 - 0.75, MID, 1.5, 5, D + 3.8, D + H); wall(SX1 + 0.75, MID, 1.5, 5, D - 1, F - 1.7); wall(SX1 + 0.75, MID, 1.5, 5, F + 3.9, D + H);
  }
  // The passage at the bottom.
  const x0 = HX0, x1 = SX0 - 1.5, a0 = MID - 2.7, a1 = MID + 2.7, h = 5, ways = [["n", -350, 1.15, 3.9], ["s", -350, 1.15, 3.9], ["w", MID, 1.15, 3.9], ["e", MID, 1.4, 3.8]];
  const hall = make("Undercroft", "The Undercroft", x0, x1, a0, a1, h, ["Undercroft Stair", "Geode Room", "Orchard Cellar", "Potions"], [0.12, 0.09, 0.075]);
  {
    const { m } = hall, hole = (at) => ({ at, y: D, w: 2.4, h: 4, deep: 0 });
    m.slab("floor", STONE, x0 - 1.6, x1 + 1.6, D - 0.3, D, a0 - 1.6, a1 + 1.6, "dlrbf").slab("cloth", 0x26454a, x0 + 0.6, x1, D, D + 0.014, MID - 0.8, MID + 0.8, "dlrbf");
    m.chamber("rubble", STONE, x0, x1, a0, a1, D, D + h, { n: [hole(-350)], s: [hole(-350)], w: [hole(MID)], e: [{ at: MID, y: D, w: 3, h: 3.8, deep: 0 }] });
    m.vault("trim", 0xd8cfc0, x0, x1, a0, a1, D + 2.6, 2.3, 6, 1, 0xc8bdac, 0.18);
    for (const [x, z, yaw] of [[-350, a0, 0], [-350, a1, PI], [x0, MID, PI / 2]]) m.at(x, D, z, yaw, () => m.frame("trim", STONE, 2.4, 4, 0.3, 0.14, true, false));
    for (const x of [-338.5, -344.5, -355.5, -361.5]) for (const s of [-1, 1]) torch(hall, x, D + 2.3, s < 0 ? a0 : a1, s < 0 ? 0 : PI, 5.5);
    // What waits behind each door is hung beside it.
    for (const s of [-1.9, 1.9]) { m.at(-350 + s, D + 3.7, a0 + 0.08, 0, () => banner(m, 0.8, 2.2, GEODE)); m.at(-350 + s, D + 3.7, a1 - 0.08, PI, () => banner(m, 0.8, 2.2, ORCHARD)); }
    for (const [x, s] of [[-341.5, -1], [-341.5, 1], [-358.5, -1], [-358.5, 1]]) { m.at(x, D, MID + s * 2.25, 0, () => { m.at(0, 0.44, 0, 0, () => m.lathe("oak", WOOD, 0, 0, 0, [[0, -0.55], [0.34, -0.55], [0.43, 0], [0.34, 0.55], [0, 0.55]], 14), 1, PI / 2); }); solidAt(x, D, MID + s * 2.25, 0.9, 0.8, 1); }
    flat(x0 - 1.8, x1 + 1.8, a0, a1, D); flat(-351.2, -348.8, a0 - 1.8, a1 + 1.8, D);
    shell(x0, x1, a0, a1, D, D + h, ways, 1.5);
  }
  return [stair, hall];
}
const GEODE = [0x35234f, 0xc07a3a], ORCHARD = [0xa8482a, 0xe8d8b0];

// A cave that was found, not built. Its far wall is one great broken crystal.
export function geodeRoom(hang) {
  const x0 = -364, x1 = -336, z0 = -201, z1 = MID - 4.2, H = 7.6;
  const room = make("Geode Room", "The Geode Room", x0, x1, z0, z1, H, ["Undercroft"], [0.15, 0.115, 0.19]), { m } = room;
  m.slab("floor", 0xb8b4c0, x0, x1, D - 0.3, D, z0, z1, "dlrbf");
  m.chamber("rubble", 0xc4bccb, x0, x1, z0, z1, D, D + H, { s: [{ at: -350, y: D, w: 2.4, h: 4, deep: 0 }] });
  m.vault("rubble", 0xb0a8b8, x0, x1, z0, z1, D + 4.8, 2.7, 3, 3, 0xa8a0b0, 0.3);
  m.at(-350, D, z1, PI, () => m.frame("trim", STONE, 2.4, 4, 0.3, 0.14, true, false));
  // Boulders soften the corners; stone icicles hang above them.
  let n = 17; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const side = i % 4, u = r(), x = side < 2 ? x0 + u * (x1 - x0) : side === 2 ? x0 + 0.3 : x1 - 0.3, z = side < 2 ? (side ? z1 - 0.2 : z0 + 0.3) : z0 + u * (z1 - z0); if (side === 1 && abs(x + 350) < 2.6) continue; m.ball("rubble", 0xa59cae, x, D + 0.1 + r() * 0.35, z, 1.2 + r() * 2.2, 0.9 + r() * 1.8, 1 + r() * 0.9, 7); }
  for (let i = 0; i < 40; i++) { const x = x0 + 1.5 + r() * (x1 - x0 - 3), z = z0 + 1.5 + r() * (z1 - z0 - 3), l = 0.5 + r() * 1.7; m.lathe("rubble", 0xb8b0c0, x, D + 7.2 - l, z, [[0.01, 0], [0.09, l * 0.4], [0.24, l]], 7); }
  // The crystals light the room themselves.
  const gem = new T.CylinderGeometry(0.55, 1, 3, 6).translate(0, 1.5, 0).toNonIndexed(), cap = new T.ConeGeometry(0.55, 0.8, 6).translate(0, 3.4, 0).toNonIndexed(), g = new T.BufferGeometry();
  for (const k of ["position", "normal"]) g.setAttribute(k, new T.BufferAttribute(new Float32Array([...gem.attributes[k].array, ...cap.attributes[k].array]), 3));
  g.computeVertexNormals();
  const glow = { value: 1 }, mat = new T.ShaderMaterial({ name: "Geode", uniforms: { glow }, vertexShader: "varying vec3 n_,c_,e_;varying float h_;void main(){mat4 k=modelMatrix*instanceMatrix;vec4 w=k*vec4(position,1.);n_=normalize(mat3(k)*normal);e_=normalize(cameraPosition-w.xyz);c_=instanceColor;h_=position.y/3.8;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: "varying vec3 n_,c_,e_;varying float h_;uniform float glow;void main(){vec3 n=normalize(n_);float f=pow(1.-abs(dot(n,normalize(e_))),2.);float facet=.5+.5*dot(n,normalize(vec3(.3,.8,.5)));gl_FragColor=vec4(c_*(.16+.7*facet*facet+.35*h_)*glow+f*vec3(.45,.35,.6)*.6,1.);\n#include <colorspace_fragment>\n}" });
  const crystals = new T.InstancedMesh(g, mat, 330), HUES = [0x7a3fd0, 0x4f35b8, 0xb050c8, 0x3f5fd8, 0xe08a3a];
  for (let i = 0; i < 330; i++) {
    // Most line the hollow in the north wall; the rest stand about in clusters.
    if (i < 270) { const a = r() * PI, R = Math.sqrt(r()), X = cos(a) * R, Y = sin(a) * R; o3.position.set(-350 + X * 7.6, D + 0.1 + Y * 5.4, z0 - 0.05); o3.quaternion.setFromUnitVectors(V(0, 1, 0), V(X * 0.5 + (r() - 0.5) * 0.9, 0.15 + Y * 0.3 + (r() - 0.5) * 0.8, 1).normalize()); o3.scale.setScalar(0.17 + (1 - R * 0.6) * r() * 0.5); }
    else { const c = [[-361.5, -196.5], [-338.5, -196.5], [-362, -181.5], [-338, -181.5]][i % 4], a = r() * PI * 2; o3.position.set(c[0] + sin(a) * r() * 1.3, D - 0.05, c[1] + cos(a) * r() * 1.3); o3.quaternion.setFromUnitVectors(V(0, 1, 0), V(sin(a) * 0.5, 1, cos(a) * 0.5).normalize()); o3.scale.setScalar(0.12 + r() * 0.38); }
    o3.scale.y *= 0.8 + r() * 0.5; o3.updateMatrix(); crystals.setMatrixAt(i, o3.matrix); crystals.setColorAt(i, tint.set(HUES[r() < 0.09 ? 4 : Math.floor(r() * 4)]));
  }
  room.extras.push(crystals);
  room.updates.push((dt, p, t) => { glow.value = 1 + 0.14 * sin(t * 0.6) + 0.06 * sin(t * 1.7); });
  room.lamp(-350, D + 3, -197, 26, [0.62, 0.36, 1]).lamp(-356, D + 2, -197.5, 9, [0.5, 0.4, 1]).lamp(-344, D + 2, -197.5, 9, [0.75, 0.36, 0.95]);
  for (const [x, z] of [[-361.5, -196.5], [-338.5, -196.5], [-362, -181.5], [-338, -181.5]]) { room.lamp(x, D + 1.3, z, 5, [0.6, 0.38, 1]); solidAt(x, D, z, 2, 1.6, 2); }
  // A still black pool in front of it, crossed by stepping stones that ring underfoot.
  const pool = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-PI / 2).scale(6.4, 1, 2.5).translate(-350, D + 0.03, -195.6), new T.ShaderMaterial({ name: "Still pool", uniforms: { t: { value: 0 } }, vertexShader: "varying vec3 w_;void main(){w_=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w_,1.);}", fragmentShader: "varying vec3 w_;uniform float t;void main(){vec3 v=normalize(cameraPosition-w_);float r=sin(w_.x*3.+t)*.5+sin(w_.z*4.3-t*.8)*.5;vec2 q=w_.xz+v.xz*2.6/max(.2,v.y)+r*.12;float g=pow(.5+.5*sin(q.x*2.1+sin(q.y*1.7)*2.),5.)+pow(.5+.5*sin(q.x*3.7-q.y*2.),9.);float f=pow(1.-v.y,2.);gl_FragColor=vec4(vec3(.012,.012,.03)+g*mix(vec3(.16,.07,.34),vec3(.1,.13,.4),sin(q.x)*.5+.5)*(.35+f),1.);\n#include <colorspace_fragment>\n}" }));
  room.extras.push(pool); room.updates.push((dt, p, t) => { pool.material.uniforms.t.value = t; });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; m.ball("rubble", 0x9a92a4, -350 + sin(a) * 6.5, D + 0.02, -195.6 + cos(a) * 2.6, 0.75 + r() * 0.5, 0.3 + r() * 0.25, 0.6 + r() * 0.4, 6); }
  for (let i = -2; i <= 2; i++) m.lathe("marble", STONE, -350 + i * 2, D, -195.6 + 0.5 * sin(i * 2), [[0.55, 0], [0.55, 0.1], [0.5, 0.13], [0, 0.13]], 9);
  // Low seats in a ring round a brazier, on a dark rug.
  m.at(-350, D, -186.5, 0, () => rug(m, 11, 7.6, 0x2c1f42, COPPER));
  m.lathe("gilt", COPPER, -350, D, -186.5, [[0.5, 0], [0.42, 0.08], [0.16, 0.2], [0.18, 0.5], [0.62, 0.72], [0.7, 0.86], [0.6, 0.84], [0, 0.7]], 18); drum(-350, -186.5, 0.7, D, D + 0.8);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; room.fires.push({ x: -350 + sin(a) * 0.27, y: D + 0.9 + 0.1 * (i % 2), z: -186.5 + cos(a) * 0.27, size: 0.3 }); }
  room.lamp(-350, D + 1.5, -186.5, 17, FIRE);
  for (const [a, w] of [[0.7, 1.05], [PI / 2, 2.2], [2.4, 1.05], [-0.7, 1.05], [-PI / 2, 2.2], [-2.4, 1.05]]) { const x = -350 + sin(a) * 3.7, z = -186.5 + cos(a) * 2.7; m.at(x, D, z, a + PI, () => armchair(m, w, a > 0 ? 0x3d2a5c : 0x2a3f52)); solidAt(x, D, z, w, 0.7, 0.85, a); }
  for (const [x, z, yaw] of [[-360.2, -189, PI / 2], [-339.8, -189, -PI / 2]]) { m.at(x, D, z, yaw, () => { table(m, 2, 0.9); m.at(0, 0, 0.85, PI, () => chair(m, 1.1, DARK, 0x3d2a5c)); for (let i = 0; i < 4; i++) m.at(-0.6 + i * 0.36, 0.8, 0.1 * sin(i * 3), i, () => m.box("cloth", [0x4a2a5c, 0x2a3f52, 0x7a3a22, 0x1c2438][i], 0, 0, 0, 0.24, 0.06, 0.34)); }); solidAt(x, D, z, 1, 0.75, 2); lantern(room, x, D + 2.5, z, 4.2, 5); }
  for (const x of [-357.5, -342.5]) { m.at(x, D, z1 - 0.3, PI, () => bookcase(m, 3, 3.2)); solidAt(x, D, z1 - 0.3, 3, 3.2, 0.5); m.at(x + (x < -350 ? 3.2 : -3.2), D + 5, z1 - 0.1, PI, () => banner(m, 1.2, 3, GEODE)); }
  for (const x of [-353.5, -346.5]) lantern(room, x, D + 3.6, -181, 3, 6);
  flat(x0, x1, z0, z1 + 1.8, D); shell(x0, x1, z0, z1, D, D + H, [["s", -350, 1.15, 3.9]], 1.5); wall(-350, -200.4, 12, 1.6, D, D + 4);
  room.sit = [{ id: 142, house: "Slytherin", x: -353.6, y: D - 0.02, z: -186.9, yaw: PI / 2 }, { id: 151, house: "Slytherin", x: -346.4, y: D - 0.02, z: -186.1, yaw: -PI / 2 }, { id: 163, house: "Slytherin", x: -346.4, y: D - 0.02, z: -187, yaw: -PI / 2 }];
  return room;
}

// An old apple tree grows up through the floor of a warm cellar, in leaf all year.
export function orchardCellar(hang) {
  const x0 = -364, x1 = -336, z0 = MID + 4.2, z1 = -147, H = 7.2, TX = -350, TZ = -157.6;
  const room = make("Orchard Cellar", "The Orchard Cellar", x0, x1, z0, z1, H, ["Undercroft"], [0.36, 0.27, 0.17]), { m } = room, CREAM = 0xe8d8b0, CLAY = 0xa8482a;
  m.slab("planks", 0xe8c89c, x0, x1, D - 0.3, D, z0, z1, "dlrbf");
  m.chamber("trim", 0xf0dcb8, x0, x1, z0, z1, D, D + H, { n: [{ at: -350, y: D, w: 2.4, h: 4, deep: 0 }] });
  m.vault("trim", 0xf0e0c0, x0, x1, z0, z1, D + 3.4, 3.7, 2, 2, CLAY, 0.24);
  m.at(-350, D, z0, 0, () => m.frame("trim", 0xd8a07a, 2.4, 4, 0.3, 0.14, true, false));
  // The tree in its bed of turf, with a seat round it.
  let n = 5; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  m.lathe("oak", WOOD, TX, D, TZ, [[2.5, 0], [2.5, 0.44], [2.56, 0.5], [2, 0.5], [2, 0.36]], 20).lathe("cloth", 0x4c6b26, TX, D + 0.36, TZ, [[2, 0], [1.2, 0.12], [0, 0.22]], 20);
  const branches = [];
  const grow = (a, d, l, w, k) => { const b = a.clone().addScaledVector(d, l); m.beam("oak", 0x8a7258, [a.x, a.y, a.z], [b.x, b.y, b.z], w); branches.push([b, k]); if (k < 4) for (let i = 0; i < (k ? 2 : 5); i++) { const q = (i / (k ? 2 : 5)) * PI * 2 + r() * 1.5; grow(b, V(d.x * 0.7 + sin(q) * 0.75, max(0.05, d.y * 0.55 + r() * 0.25), d.z * 0.7 + cos(q) * 0.75).normalize(), l * (k ? 0.72 : 0.75), w * 0.62, k + 1); } };
  m.lathe("oak", 0x8a7258, TX, D + 0.4, TZ, [[0.75, 0], [0.42, 0.35], [0.34, 1], [0.36, 2]], 11); drum(TX, TZ, 2.5, D, D + 0.5); drum(TX, TZ, 0.5, D, D + 3);
  grow(V(TX, D + 2.2, TZ), V(0.05, 1, 0.03), 1.25, 0.5, 0);
  const leaves = new T.InstancedMesh(new T.CircleGeometry(0.19, 5).scale(0.62, 1, 1), lambert(0xffffff, { side: T.DoubleSide }), 4200), tips = branches.filter(([, k]) => k > 1), G = [0x5d8a2e, 0x79a83a, 0x47702a, 0x95b04a];
  for (let i = 0; i < 4200; i++) { const [b] = tips[i % tips.length], a = r() * PI * 2, R = Math.cbrt(r()) * 1.25; o3.position.set(b.x + sin(a) * R, min(D + 6.5, b.y + (r() - 0.35) * 1.1), b.z + cos(a) * R); o3.rotation.set(r() * 6, r() * 6, r() * 6); o3.scale.setScalar(0.8 + r() * 0.7); o3.updateMatrix(); leaves.setMatrixAt(i, o3.matrix); leaves.setColorAt(i, tint.set(G[i % 4])); }
  leaves.frustumCulled = false; room.extras.push(leaves);
  for (let i = 0; i < 34; i++) { const [b] = tips[(i * 7) % tips.length]; m.ball("gilt", i % 3 ? 0xb82a1a : 0xd8a02a, b.x + (r() - 0.5) * 0.9, b.y - 0.15 - r() * 0.35, b.z + (r() - 0.5) * 0.9, 0.17, 0.16, 0.17, 7); }
  // Two swings hang from it. They sway by themselves.
  for (const s of [-1, 1]) {
    const g = new T.Group(), rope = new T.CylinderGeometry(0.014, 0.014, 3.1, 5), cord = lambert(0xc0a070);
    for (const e of [-1, 1]) { const c = new T.Mesh(rope, cord); c.position.set(0, -1.55, e * 0.3); g.add(c); }
    const board = new T.Mesh(new T.BoxGeometry(0.28, 0.05, 0.75), lambert(0x9a6a3c)); board.position.y = -3.1; g.add(board);
    g.position.set(TX + s * 3.4, D + 3.75, TZ); m.beam("oak", 0x8a7258, [TX, D + 3.2, TZ], [TX + s * 3.7, D + 3.78, TZ], 0.2); room.extras.push(g);
    room.updates.push((dt, p, t) => { g.rotation.z = 0.16 * sin(t * 1.5 + s); });
  }
  room.lamp(TX, D + 5, TZ, 14, PALE);
  // Bread ovens in the east wall, always warm.
  for (const z of [-162.6, -153]) {
    m.at(x1 - 0.7, D, z, -PI / 2, () => { m.box("trim", 0xc87a54, 0, 0.5, 0, 3, 1, 1.5).lathe("trim", 0xd89068, 0, 1, 0, [[1.4, 0], [1.3, 0.7], [0.85, 1.3], [0.35, 1.6], [0.3, 6]], 16).box("plain", 0x140a06, 0, 1.4, 1.18, 0.95, 0.7, 0.3).at(0, 1.05, 1.32, 0, () => m.frame("trim", CREAM, 0.95, 0.75, 0.16, 0.1, true, false)); for (let i = 0; i < 4; i++) m.ball("cloth", 0xb87a3a, -1.1 + i * 0.32, 1.08, 0.66 + 0.02 * i, 0.3, 0.2, 0.24); });
    solidAt(x1 - 0.7, D, z, 1.6, 5, 3); for (const e of [-0.25, 0, 0.25]) room.fires.push({ x: x1 - 2.06, y: D + 1.35, z: z + e, size: 0.26 }); room.lamp(x1 - 2.6, D + 1.6, z, 14, FIRE);
  }
  // Jars on shelves, herbs hung to dry, and quilts everywhere.
  m.at(x0 + 0.25, D, -158, PI / 2, () => { for (let j = 0; j < 5; j++) { m.box("oak", WOOD, 0, 0.5 + j * 0.62, 0, 8, 0.06, 0.45); for (let i = 0; i < 22; i++) { const c = [0xc8782a, 0x8a2a2a, 0xd8b04a, 0x6a7a2a, 0xb85a3a][(i * 3 + j * 2) % 5], h = 0.2 + 0.06 * ((i * 5 + j) % 4); m.lathe("gilt", c, -3.8 + i * 0.36, 0.53 + j * 0.62, 0, [[0.1, 0], [0.12, 0.04], [0.12, h - 0.03], [0.07, h]], 8).lathe("cloth", CREAM, -3.8 + i * 0.36, 0.53 + j * 0.62 + h, 0, [[0.085, 0], [0.07, 0.03], [0, 0.04]], 8); } } }); solidAt(x0 + 0.25, D, -158, 0.6, 3, 8);
  for (let i = 0; i < 30; i++) { const x = x0 + 2 + (i % 10) * 2.65, z = [z0 + 1.6, z1 - 1.6, z0 + 2.4][i % 3], y = D + 3.9 + 0.2 * sin(i); m.beam("plain", 0x8a7040, [x, y, z], [x, y + 1, z], 0.012).lathe("cloth", [0x7a7a3a, 0x8a5a7a, 0x5a7a4a, 0xb08a3a][i % 4], x, y - 0.5, z, [[0.17, 0], [0.12, 0.3], [0.03, 0.5]], 6); }
  const Q = [[CLAY, CREAM], [0xc89a3a, 0x4a5a2a], [0x4a6a5a, CREAM]];
  for (const [i, [x, z, yaw, w]] of [[-357.2, -152.4, 2.4, 1.05], [-357.4, -162.4, 0.8, 2.2], [-342.8, -152.2, -2.3, 2.2], [-342.6, -163.6, -0.7, 1.05], [-350, -150.2, PI, 2.2]].entries()) { m.at(x, D, z, yaw, () => { armchair(m, w, Q[i % 3][0]); for (let k = 0; k < 6; k++) m.box("cloth", Q[i % 3][k % 2] ^ (k * 0x060402), -0.3 + (k % 3) * 0.3, 0.56, 0.05 + (k > 2 ? 0.28 : 0), 0.29, 0.03, 0.27); }); solidAt(x, D, z, w, 0.7, 0.85, yaw); }
  for (const [x, z] of [[-359.6, -157.4], [-340.6, -157.8]]) { m.lathe("oak", WOOD, x, D, z, [[0.5, 0], [0.14, 0.1], [0.12, 0.66], [0.85, 0.7], [0.85, 0.77], [0, 0.77]], 18).lathe("cloth", CREAM, x, D, z, [[0.87, 0.5], [0.87, 0.775], [0, 0.782]], 18); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.6; m.at(x + sin(a) * 1.25, D, z + cos(a) * 1.25, a + PI, () => chair(m, 1, WOOD, Q[k % 3][0])); } solidAt(x, D, z, 1.6, 0.75, 1.6); room.candle(x, D + 1.05, z); }
  for (const [x, z] of [[-357, -166], [-343, -166], [-357, -150.5], [-343, -150.5]]) lantern(room, x, D + 3.3, z, 3, 8, PALE);
  for (const x of [-354.4, -345.6]) m.at(x, D + 5.2, z0 + 0.1, 0, () => banner(m, 1.2, 2.9, ORCHARD)); hang(room, -350, D + 2.6, z1, PI, 1.6, 2); hang(room, -354, D + 2.4, z1, PI, 1.1, 1.4); hang(room, -346, D + 2.4, z1, PI, 1.1, 1.4);
  flat(x0, x1, z0 - 1.8, z1, D); shell(x0, x1, z0, z1, D, D + H, [["n", -350, 1.15, 3.9]], 1.5);
  room.sit = [0.5, 1.4, 3.6, 5.2].map((a, i) => ({ id: 171 + i * 5, house: "Hufflepuff", x: TX + sin(a) * 2.28, y: D + 0.03, z: TZ + cos(a) * 2.28, yaw: a }));
  return room;
}

export function potions(hang) {
  const x1 = HX0 - 1.5, x0 = x1 - 17, z0 = MID - 8, z1 = MID + 8, H = 5.6;
  const room = make("Potions", "The Potions Cellar", x0, x1, z0, z1, H, ["Undercroft"], [0.115, 0.115, 0.085]), { m } = room;
  m.slab("floor", STONE, x0, x1, D - 0.3, D, z0, z1, "dlrbf");
  m.chamber("rubble", STONE, x0, x1, z0, z1, D, D + H, { e: [{ at: MID, y: D, w: 2.4, h: 4, deep: 0 }] });
  m.vault("trim", 0xc8c4b0, x0, x1, z0, z1, D + 2.6, 2.9, 3, 3, 0xb0aa98, 0.24);
  for (const i of [1, 2]) for (const j of [1, 2]) { const x = x0 + i * 17 / 3, z = z0 + j * 16 / 3; m.pillar(STONE, x, D, z, 0.3, 2.7, 10); wall(x, z, 0.75, 0.75, D, D + 2.6); }
  const BREW = [[0x58d86a, [0.3, 1, 0.4]], [0xe07ad0, [1, 0.45, 0.9]], [0xf0c040, [1, 0.8, 0.3]], [0x50b8e8, [0.35, 0.75, 1]], [0xe86a3a, [1, 0.45, 0.2]], [0x9a70f0, [0.6, 0.45, 1]]], pots = [];
  room.sit = [];
  // Four stations, and no two cauldrons agree about the recipe.
  for (const [i, x] of [x1 - 5, x1 - 9.6].entries()) for (const j of [-1, 0, 1]) {
    if (!j) continue; // the way through to the teacher
    const k = i * 3 + j + 1, z = MID + j * 5;
    pots.push([x, z, k]);
    m.at(x, D, z, -PI / 2, () => { table(m, 2.6, 1.05, 0.8, 0xb09a80); m.lathe("plain", 0x2c2a2a, 0, 0.82, 0, [[0.12, 0], [0.3, 0.08], [0.36, 0.26], [0.3, 0.42], [0.35, 0.46], [0.29, 0.45], [0.27, 0.38], [0, 0.38]], 16); for (let b = 0; b < 4; b++) m.lathe("gilt", BREW[(k + b) % 6][0], -1.1 + b * 0.24 + (b > 1 ? 1.25 : 0), 0.8, 0.2 * sin(b * 4), [[0.06, 0], [0.075, 0.08], [0.03, 0.15], [0.03, 0.22], [0.045, 0.24]], 8); m.at(0, 0, -0.95, 0, () => bench(m, 1.8)); });
    solidAt(x, D, z, 1.05, 0.9, 2.6); room.lamp(x, D + 1.75, z, 4.5, BREW[k][1]);
    if (k % 2 === 0) room.sit.push({ id: 220 + k * 5, house: ["Gryffindor", "Ravenclaw", "Slytherin"][k / 2 % 3], x: x + 0.93, y: D, z: z + 0.4, yaw: -PI / 2 });
  }
  const disc = new T.CircleGeometry(0.27, 20).rotateX(-PI / 2), brew = new T.InstancedMesh(disc, new T.MeshBasicMaterial(), pots.length), bubbles = new T.InstancedMesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ transparent: true, opacity: 0.75 }), 72), steam = new T.InstancedMesh(new T.PlaneGeometry(0.7, 0.7), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying vec2 q;varying vec3 c;varying float a;void main(){q=uv*2.-1.;c=instanceColor;vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);a=instanceMatrix[1][1];vec4 v=viewMatrix*o;v.xy+=position.xy*(1.+(1.-a)*1.6);gl_Position=projectionMatrix*v;}", fragmentShader: "varying vec2 q;varying vec3 c;varying float a;void main(){float d=max(0.,1.-length(q));gl_FragColor=vec4(mix(c,vec3(.8),.5),d*d*.3*a);}" }), 60);
  pots.forEach(([x, z, k], i) => { o3.position.set(x, D + 1.21, z); o3.rotation.set(0, 0, 0); o3.scale.setScalar(1); o3.updateMatrix(); brew.setMatrixAt(i, o3.matrix); brew.setColorAt(i, tint.set(BREW[k][0])); });
  for (let i = 0; i < 72; i++) bubbles.setColorAt(i, tint.set(BREW[pots[i % pots.length][2]][0])); for (let i = 0; i < 60; i++) steam.setColorAt(i, tint.set(BREW[pots[i % pots.length][2]][0]));
  for (const o of [brew, bubbles, steam]) { o.frustumCulled = false; room.extras.push(o); }
  room.updates.push((dt, p, t) => {
    o3.rotation.set(0, 0, 0);
    for (let i = 0; i < 72; i++) { const [x, z] = pots[i % pots.length], k = (t * (0.35 + (i % 5) * 0.09) + i * 0.37) % 1, a = i * 2.4, out = i % 4 === 0; o3.position.set(x + sin(a) * 0.19, D + 1.2 + (out ? k * 1.1 : 0.02), z + cos(a) * 0.19); o3.scale.setScalar((out ? 0.6 : 1) * sin(k * PI) + 0.001); o3.updateMatrix(); bubbles.setMatrixAt(i, o3.matrix); }
    for (let i = 0; i < 60; i++) { const [x, z] = pots[i % pots.length], k = (t * 0.13 + i * 0.217) % 1; o3.position.set(x + 0.2 * sin(k * 5 + i), D + 1.3 + k * 2, z + 0.2 * cos(k * 4 + i)); o3.scale.setScalar(max(0.001, min(1, k * 5) * (1 - k))); o3.updateMatrix(); steam.setMatrixAt(i, o3.matrix); }
    bubbles.instanceMatrix.needsUpdate = steam.instanceMatrix.needsUpdate = true;
  });
  // Shelves of bottles to the vault, and the teacher's own great cauldron.
  for (const s of [-1, 1]) for (const x of [x1 - 3.6, x1 - 8.4, x1 - 13.2]) { m.at(x, D, s < 0 ? z0 + 0.24 : z1 - 0.24, s < 0 ? 0 : PI, () => { for (let j = 0; j < 4; j++) { m.box("oak", DARK, 0, 0.5 + j * 0.6, 0, 3.6, 0.05, 0.42); for (let i = 0; i < 12; i++) { const h = 0.18 + 0.05 * ((i * 7 + j * 3) % 5); m.lathe("gilt", [0x3f7a5a, 0x8a5a2a, 0x5a3a6a, 0x8a8a7a, 0x2a4a6a, 0x9a3a2a][(i * 5 + j * 2) % 6], -1.65 + i * 0.3, 0.53 + j * 0.6, 0.02 * (i % 3), [[0.08, 0], [0.1, 0.06], [0.09, h * 0.6], [0.03, h * 0.75], [0.03, h]], 7); } } for (const e of [-1, 1]) m.box("oak", DARK, e * 1.82, 1.3, 0, 0.07, 2.6, 0.45); }); solidAt(x, D, s < 0 ? z0 + 0.24 : z1 - 0.24, 3.7, 2.6, 0.5); }
  const bx = x0 + 2.6; m.slab("floor", STONE, x0, x0 + 4.6, D, D + 0.22, MID - 4.6, MID + 4.6, "d"); flat(x0, x0 + 4.6, MID - 4.6, MID + 4.6, D + 0.22);
  m.lathe("gilt", COPPER, bx, D + 0.4, MID - 2.4, [[0.3, 0], [0.75, 0.15], [0.9, 0.6], [0.75, 1], [0.86, 1.1], [0.72, 1.06], [0.68, 0.9], [0, 0.9]], 22); drum(bx, MID - 2.4, 0.95, D, D + 1.2); for (let i = 0; i < 6; i++) room.fires.push({ x: bx + sin(i) * 0.5, y: D + 0.42, z: MID - 2.4 + cos(i) * 0.5, size: 0.22 }); room.lamp(bx + 1, D + 1, MID - 2.4, 8, FIRE);
  m.at(bx, D + 0.22, MID + 2.6, PI / 2, () => table(m, 2.2, 0.9)); solidAt(bx, D + 0.22, MID + 2.6, 0.9, 0.75, 2.2); room.candle(bx, D + 1.35, MID + 3.4); room.lamp(bx, D + 2, MID + 1, 6, PALE);
  m.at(x0, D, MID, PI / 2, () => { m.box("oak", DARK, 0, 2.4, 0.05, 4.4, 1.9, 0.1).box("plain", 0x101a16, 0, 2.4, 0.11, 4.1, 1.6, 0.03); for (let i = 0; i < 5; i++) for (let j = 1; j < 14; j++) m.beam("plain", 0xd0d8c8, [-1.8 + j * 0.13, 2.95 - i * 0.27 + 0.03 * sin(j * 2 + i), 0.13], [-1.8 + (j + 1) * 0.13, 2.95 - i * 0.27 + 0.03 * sin(j * 2 + 2 + i), 0.13], 0.02, 0.006); });
  for (const s of [-1, 1]) torch(room, x0, D + 2.4, MID + s * 5.6, PI / 2, 5);
  post(room, "thackery", { x: x0 + 3.5, y: D + 0.22, z: MID + 0.4, yaw: PI / 2 });
  flat(x0, x1 + 1.8, z0, z1, D); shell(x0, x1, z0, z1, D, D + H, [["e", MID, 1.15, 3.9]], 1.5);
  return room;
}
