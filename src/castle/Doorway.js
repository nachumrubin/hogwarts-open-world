// Doors that open for whoever walks up to them and close behind. While one is shut, the
// room beyond it is not drawn. Also the odd ways through the castle that skip the distance.
import * as T from "three";
import { gate, wall } from "./Frame";

const { hypot, abs, exp, sin, cos, PI } = Math, EYE = 1.72, V = (...q) => new T.Vector3(...q);
// Hung in `room`, whose wall it stands in, facing `yaw`. `beyond` is the room behind it.
// `may`: whether it will open at all. `both`: its leaves are drawn from the far side too, where the first room is not seen while it is shut.
export function doorway(room, beyond, x, y, z, yaw, w = 2.4, h = 4, colour, may, both) {
  const bar = gate(wall(x - sin(yaw) * 0.2, z - cos(yaw) * 0.2, w, 0.3, y - 0.5, y + h - 1.6, yaw));
  const size = V(w / 2, h, 1), up = V(0, 1, 0), turn = new T.Quaternion(), leaves = [-1, 1].map((s) => {
    const m = new T.Matrix4(); m.s = s; m.swing = { moved: true }; m.at = V(x + cos(yaw) * s * w / 2 - sin(yaw) * 0.3, y, z - sin(yaw) * s * w / 2 - cos(yaw) * 0.3);
    if (colour) m.dye = [colour, 0.4];
    return m;
  });
  const twins = both ? leaves.map((q) => Object.assign(q.clone(), { s: q.s, at: q.at, dye: q.dye, swing: { moved: true } })) : [];
  const hang = () => { for (const m of [...leaves, ...twins]) { m.compose(m.at, turn.setFromAxisAngle(up, yaw - m.s * 1.62 * way.open + (m.s > 0 ? 0 : PI)), size); m.swing.moved = true; } };
  const way = { open: 0, other: room };
  beyond.way = way;
  hang();
  ((room.m.stands ??= {}).leaf ??= []).push(...leaves);
  if (both) ((beyond.m.stands ??= {}).leaf ??= []).push(...twins);
  let last = -1;
  const update = (dt, p, t) => {
    if (t === last) return;
    last = t;
    const was = way.open, want = abs(p.y - EYE - y) < 2 && hypot(p.x - x, p.z - z) < 4.6 && (!may || may()) ? 1 : 0;
    way.open += (want - way.open) * (1 - exp(-dt * 3.4));
    if (way.open < 0.004) way.open = 0;
    bar.open = way.open > 0.4;
    if (way.open !== was) hang();
  };
  room.updates.push(update); beyond.updates.push(update);
}

// Steps from one place to another. Each end is [x, y, z, yaw]: where you walk in, and which way you face on coming out there,
// and, if it is not the usual, how far out.
const warps = [];
// `may(end)`: whether the way is open from that end just now.
export function warp(a, b, there, back, may) { warps.push({ ends: [a, b], says: [there, back], armed: true, may }); }
export function stepThrough(p) {
  for (const w of warps) {
    const near = w.ends.findIndex(([x, y, z]) => abs(p.y - EYE - y) < 1.5 && hypot(p.x - x, p.z - z) < 1.15);
    if (near < 0) { if (!w.ends.some(([x, y, z]) => abs(p.y - EYE - y) < 2 && hypot(p.x - x, p.z - z) < 1.27)) w.armed = true; continue; }
    if (!w.armed || p.fly || (w.may && !w.may(near, p))) continue;
    w.armed = false;
    const [x, y, z, yaw, out = 1.3] = w.ends[1 - near];
    p.x = x + sin(yaw) * out; p.z = z + cos(yaw) * out; p.y = y + EYE; p.yaw = PI - yaw;
    return w.says[near];
  }
}
