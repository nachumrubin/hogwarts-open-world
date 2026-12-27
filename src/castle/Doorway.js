// Doors that open for whoever walks up to them and close behind. While one is shut, the
// room beyond it is not drawn. Also the odd ways through the castle that skip the distance.
import * as T from "three";
import { Mason } from "./Mason";
import { SCALE } from "./Stone";
import { leaf } from "./Props";
import { gate, wall } from "./Frame";

const { hypot, abs, exp, sin, cos, PI } = Math, EYE = 1.72;
// Hung in `room`, whose wall it stands in, facing `yaw`. `beyond` is the room behind it.
export function doorway(room, beyond, x, y, z, yaw, w = 2.4, h = 4, colour) {
  const made = [-1, 1].map((s) => { const m = new Mason(SCALE); leaf(m, s, w, h, colour); return m; }), hinges = [], bar = gate(wall(x - sin(yaw) * 0.2, z - cos(yaw) * 0.2, w, 0.3, y - 0.5, y + h - 1.6, yaw));
  const way = { open: 0, other: room };
  beyond.way = way;
  room.after = [...(room.after ?? []), () => made.forEach((m, i) => {
    const s = i ? 1 : -1, o = new T.Group();
    o.add(m.build(room.mats));
    o.position.set(x + cos(yaw) * s * w / 2 - sin(yaw) * 0.3, y, z - sin(yaw) * s * w / 2 - cos(yaw) * 0.3);
    o.rotation.y = yaw;
    room.group.add(o);
    hinges.push([o, s]);
  })];
  let last = -1;
  const update = (dt, p, t) => {
    if (t === last) return;
    last = t;
    const want = abs(p.y - EYE - y) < 2 && hypot(p.x - x, p.z - z) < 4.6 ? 1 : 0;
    way.open += (want - way.open) * (1 - exp(-dt * 3.4));
    if (way.open < 0.004) way.open = 0;
    bar.open = way.open > 0.4;
    for (const [o, s] of hinges) o.rotation.y = yaw - s * 1.62 * way.open;
  };
  room.updates.push(update); beyond.updates.push(update);
}

// Steps from one place to another. Each end is [x, y, z, yaw]: where you walk in, and which way you face on coming out there.
const warps = [];
export function warp(a, b, there, back) { warps.push({ ends: [a, b], says: [there, back], armed: true }); }
export function stepThrough(p) {
  for (const w of warps) {
    const near = w.ends.findIndex(([x, y, z]) => abs(p.y - EYE - y) < 1.5 && hypot(p.x - x, p.z - z) < 1.15);
    if (near < 0) { if (!w.ends.some(([x, y, z]) => abs(p.y - EYE - y) < 2 && hypot(p.x - x, p.z - z) < 1.9)) w.armed = true; continue; }
    if (!w.armed || p.fly) continue;
    w.armed = false;
    const [x, y, z, yaw] = w.ends[1 - near];
    p.x = x + sin(yaw) * 1.3; p.z = z + cos(yaw) * 1.3; p.y = y + EYE; p.yaw = PI - yaw;
    return w.says[near];
  }
}
