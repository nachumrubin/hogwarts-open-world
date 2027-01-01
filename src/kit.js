import { light as phone, pressedArt } from "./light";
import * as T from "three";
import { tau, cos, sin, abs, hypot, clamp } from "./land";
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(54, 1, 0.1, 3500);
export const clock = { value: 0 },
  day = { value: 1 },
  // How strongly lamps and windows show: faint at noon, full at night.
  lampPower = { value: 1 };
const loader = new T.TextureLoader(),
  maps = {};
export const artPath = (key) => globalThis.labArt?.[key] || import.meta.env.BASE_URL + "art/" + key + ".jpg";
export function texture(key) {
  if (!maps[key]) {
    const path = artPath(key);
    const t = globalThis.hostedLab && globalThis.queueLabArt
      ? globalThis.queueLabArt(path, loader)
      : (phone && !globalThis.highlandSport && pressedArt(key)) || loader.load(path);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 2;
    maps[key] = t;
  }
  return maps[key];
}
export function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d", { willReadFrequently: true }), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}
export const plain = new T.MeshLambertMaterial(),
  lit = new T.MeshBasicMaterial(),
  both = new T.MeshLambertMaterial({ side: T.DoubleSide });
export function surface(key, unit, map = texture(key)) {
  let mat = new T.MeshLambertMaterial({ map });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
 vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec3 size=dims*(1.-abs(normal));
 vMapUv=uv*vec2(max(size.x,size.z),normal.y*normal.y>.8?size.z:size.y)/${unit.toFixed(2)} + instanceMatrix[3].xz*.817;`,
    );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
export const stone = surface("castle_brick_01", 4.7),
  brick = surface("castle_wall_slates", 3.2),
  slate = surface("roof_slates_02", 3.3),
  cobbles = surface("mossy_cobblestone", 3.5),
  rock = surface("rock_face_03", 5.5);
const boxGeo = new T.BoxGeometry(),
  planeGeo = new T.PlaneGeometry(),
  ballGeo = new T.SphereGeometry(0.5, 7, 5),
  cyls = {};
const temp = new T.Object3D(),
  color = new T.Color(),
  batches = new Map();
export function add(
  g,
  m,
  c,
  x,
  y,
  z,
  w = 1,
  h = 1,
  d = 1,
  a = 0,
  b = 0,
  r = 0,
) {
  let k = g.id + ":" + m.id;
  if (
    m.userData.grass ||
    m === rock ||
    (g.type === "CylinderGeometry" && w < 0.65 && h > 3)
  ) {
    const gx = Math.floor((x+1250) / 312.5),
      gz = Math.floor((z+1250) / 312.5);
    k += ":" + gx + ":" + gz;
  }
  if (!batches.has(k)) batches.set(k, { g, m, items: [] });
  temp.position.set(x, y, z);
  temp.scale.set(w, h, d);
  if (a?.isQuaternion) temp.quaternion.copy(a);
  else temp.rotation.set(b, a, r, "YXZ");
  temp.updateMatrix();
  batches.get(k).items.push([temp.matrix.clone(), color.set(c).clone()]);
}
// What the lake shows: the sky, the land, the castle and the trees. Everything else is too small to be missed.
export const MIRROR = 4;
export const mirrored = (o) => { if (!o.material?.userData?.grass) o.traverse((c) => c.layers.enable(phone && c.isInstancedMesh ? BANKS : MIRROR)); };
// On a phone the trees and stones of the banks are mirrored only for somebody close to the water.
export const BANKS = 5;
const details = [];
export const detail = { value: "Balanced" };
export function visibility(quality) {
  detail.value = quality;
  for (let [obj, x, z, r] of details) {
    const dx = camera.position.x - x,
      dz = camera.position.z - z;
    obj.visible = dx * dx + dz * dz < (quality === "High" ? r * 1.5 : r) ** 2;
  }
}
export function flush(shadow = true, parent = scene) {
  for (let { g, m, items } of batches.values()) {
    const o = new T.InstancedMesh(g, m, items.length);
    items.forEach(([matrix, tint], i) => {
      o.setMatrixAt(i, matrix);
      o.setColorAt(i, tint);
    });
    o.castShadow = shadow && !m.isMeshBasicMaterial && !m.transparent;
    o.receiveShadow = !m.userData.grass;
    if (o.castShadow && m.alphaTest)
      o.customDepthMaterial = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        map: m.map,
        alphaTest: m.alphaTest,
        side: T.DoubleSide,
      });
    if (o.customDepthMaterial) m.userData.shade?.(o.customDepthMaterial);
    o.matrixAutoUpdate = false;
    parent.add(o);
    if (parent !== scene) continue;
    if (
      m.userData.grass ||
      m === rock ||
      g === ballGeo ||
      (g.type === "CylinderGeometry" &&
        items.length > 20 &&
        items.every(
          ([ma]) =>
            ma.elements[0] ** 2 + ma.elements[1] ** 2 + ma.elements[2] ** 2 <
            0.43,
        ))
    ) {
      o.computeBoundingSphere();
      let { center, radius } = o.boundingSphere;
      details.push([
        o,
        center.x,
        center.z,
        radius + (m === rock ? 360 : m.userData.grass ? 68 : 175),
      ]);
    }
  }
  batches.clear();
}
export function box(m, c, x, y, z, w, h, d, a, b, r) {
  add(boxGeo, m, c, x, y, z, w, h, d, a, b, r);
}
export function plane(m, c, x, y, z, w, h, a, b, r) {
  add(planeGeo, m, c, x, y, z, w, h, 1, a, b, r);
}
export function ball(m, c, x, y, z, w, h = w, d = w, a, b, r) {
  add(ballGeo, m, c, x, y, z, w, h, d, a, b, r);
}
export function cyl(m, c, x, y, z, rad, h, ratio = 1, n = 12, a = 0) {
  let key = n + ":" + ratio;
  cyls[key] ??= new T.CylinderGeometry(0.5 * ratio, 0.5, 1, n);
  add(cyls[key], m, c, x, y, z, rad * 2, h, rad * 2, a);
}
const up = new T.Vector3(0, 1, 0);
export function rod(m, c, x, y, z, X, Y, Z, w, r = 1, n = 7) {
  const v = new T.Vector3(X - x, Y - y, Z - z),
    len = v.length();
  cyl(
    m,
    c,
    (x + X) / 2,
    (y + Y) / 2,
    (z + Z) / 2,
    w,
    len,
    r,
    n,
    new T.Quaternion().setFromUnitVectors(up, v.normalize()),
  );
}
export const solid = [];
// Other things that can stand in the way: (x, y, z, r) => true if they do.
export const barriers = [];
// A turned box also keeps the cosine and sine of its angle.
export function block(x, z, w, d, y, h, yaw = 0) {
  const bounds = { x, z, a: w / 2, b: d / 2, y, top: y + h };
  if (yaw) Object.assign(bounds, { c: cos(yaw), s: sin(yaw), r: hypot(w, d) / 2 });
  solid.push(bounds);
  return bounds;
}
// Walls sorted into squares of the map, so only the nearby ones are tested.
const CELL = 12, squares = new Map();
let sorted = -1;
export const resort = () => { sorted = -1; };
function sort() {
  squares.clear();
  for (const o of solid) {
    const a = (o.r || o.a) + 0.6, b = (o.r || o.b) + 0.6;
    for (let i = Math.floor((o.x - a) / CELL); i <= Math.floor((o.x + a) / CELL); i++)
      for (let j = Math.floor((o.z - b) / CELL); j <= Math.floor((o.z + b) / CELL); j++) {
        const k = i * 4096 + j;
        if (!squares.has(k)) squares.set(k, []);
        squares.get(k).push(o);
      }
  }
  sorted = solid.length;
}
const nobody = [];
// `over`: how far above the top of a thing `y` still counts, for a body whose eyes are at y.
export function hit(x, y, z, r = 0.29, over = 1.6) {
  if (sorted !== solid.length) sort();
  // Anything wider than the margin has to look at every wall.
  const list = r > 0.6 ? solid : squares.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || nobody;
  for (const o of list)
    if (o.r) {
      const u = x - o.x, v = z - o.z;
      if (y > o.y && y < o.top + over && abs(u) < o.r + r && abs(v) < o.r + r && abs(u * o.c - v * o.s) < o.a + r && abs(u * o.s + v * o.c) < o.b + r) return true;
    } else if (
      abs(o.x - x) < o.a + r &&
      abs(o.z - z) < o.b + r &&
      y > o.y &&
      y < o.top + over
    )
      return true;
  for (const f of barriers) if (f(x, y, z, r, over)) return true;
  return false;
}
export function glowTexture() {
  return paint(128, 128, (g) => {
    let a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    ["#fffffff0", "#ffffff70", "#ffffff22", "#ffffff09", "#ffffff00"].forEach(
      (c, i) => a.addColorStop([0, 0.09, 0.32, 0.59, 1][i], c),
    );
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
  });
}
const halo = new T.SpriteMaterial({
  map: glowTexture(),
  blending: T.AdditiveBlending,
  depthWrite: false,
  transparent: true,
  color: 0xff993c,
});
// The glass of the lamps, clear and grey by day.
export const flame = new T.MeshBasicMaterial();
export function light(power) {
  halo.opacity = power;
  flame.color.setRGB(0.3 + 0.7 * power, 0.36 + 0.64 * power, 0.5 + 0.5 * power);
}
export function glow(x, y, z, size, mat = halo) {
  let s = new T.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  scene.add(s);
  return s;
}

// The authored buildings use local coordinates. Move their collision boxes
// with their render groups, including the quarter turn of the pitch.
export function landmark(build,x,y,z,rotate=false){
 const first=scene.children.length, start=solid.length
 build();flush()
 const group=new T.Group()
 group.add(...scene.children.slice(first))
 group.position.set(x,y,z)
 if(rotate)group.rotation.y=Math.PI/2
 scene.add(group)
 for(const o of solid.slice(start)){
 if(rotate){[o.x,o.z]=[o.z,-o.x];[o.a,o.b]=[o.b,o.a]}
 o.x+=x;o.z+=z;o.y+=y;o.top+=y
 }
 resort()
 for(const row of details)if(row[0].parent===group){
 const p=group.localToWorld(row[0].boundingSphere.center.clone());row[1]=p.x;row[2]=p.z
 }
}
