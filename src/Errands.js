// People who are busy with something: watering in the greenhouses, splitting logs in Cooper's Yard,
// leaning on the rails of the Grand Staircase to watch it move. Each is called for when somebody comes
// near, one at a time, and is made from a model the place has already.
import * as T from "three";
import { clock } from "./kit";
import { axe } from "./handheld";
import { MOVES } from "./moves";
import { stand } from "./solids";

const { hypot, atan2, sin, cos, exp, abs, min } = Math;
// `list`: { x, y, z, yaw, far, make(), does: [[clip, seconds], ...], start, open(p) }. They look up when the visitor is beside them.
export function errands(root, list, admit) {
  let busy = false, at = 0;
  const all = list.map((o, i) => ({ ...o, i, face: o.yaw, retry: 0, whole: o.does.reduce((n, d) => n + d[1], 0) }));
  return (dt, p) => {
    const t = clock.value;
    for (const q of all) {
      const d = hypot(q.x - p.x, q.z - p.z), near = d < q.far && abs(p.y - q.y) < 22 && (q.open?.(p) ?? true);
      if (q.who) q.who.actor.visible = near;
      if (!near) continue;
      if (!q.who) {
        if (!busy && t > q.retry) {
          busy = true;
          q.make().then((who) => { q.who = who; who.actor.position.set(q.x, q.y, q.z); who.actor.rotation.y = q.yaw; root.add(who.actor); admit?.(who.actor); who.pose(0, false, false, t, 1, "Idle"); })
            .catch(() => { q.retry = t + 8; }).finally(() => { busy = false; });
        }
        continue;
      }
      // Whatever they are at now, from the clock alone.
      let u = (t + (q.start ?? q.i * 7.3)) % q.whole, clip = "Idle";
      for (const [name, long] of q.does) { if (u < long) { clip = name; break; } u -= long; }
      const greets = d < 1.9 && abs(p.y - 1.72 - q.y) < 1 && !MOVES[clip]?.prop && clip !== "Plant" && clip !== "Lean" && clip !== "Call";
      const turn = (greets ? atan2(p.x - q.x, p.z - q.z) : q.yaw) - q.face; q.face += atan2(sin(turn), cos(turn)) * (1 - exp(-min(0.1, dt) * 4));
      q.who.actor.rotation.y = q.face;
      q.who.pose(dt, false, false, t + q.i * 3, 1, greets ? "Idle" : clip);
      if (d < 12) stand(q, q.x, q.y, q.z, 0.3);
      q.each?.(clip, u, dt);
    }
  };
}

// The grain: rings for where wood is cut, furrows for bark.
function grain(rings) {
  const N = 96, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), d = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N - 0.5, b = y / N - 0.5, r = hypot(a, b) * 2, rough = 0.5 + 0.5 * sin(x * 12.99 + y * 78.23 + sin(x * y) * 9);
    const k = rings ? (0.74 + 0.16 * sin(r * 58 + 2.2 * sin(atan2(b, a) * 3)) - 0.3 * Math.max(0, r - 0.86) * 7 + 0.08 * rough) * (abs(sin(atan2(b, a) * 2.5)) < 0.035 ? 0.6 : 1) : 0.45 + 0.35 * abs(sin(x * 0.52 + 0.5 * sin(y * 0.19 + x * 0.3))) + 0.2 * rough;
    d.data.set([235 * k, 212 * k, 184 * k, 255], 4 * (y * N + x));
  }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
// The block he splits logs on, the log, which falls apart under the axe, and the axe, set down against the block.
export function choppingBlock(root, x, y, z, yaw) {
  const bark = new T.MeshLambertMaterial({ color: 0x84705c, map: grain(false) }), cut = new T.MeshLambertMaterial({ color: 0xc2a67e, map: grain(true), side: T.DoubleSide }), g = new T.Group(), add = (geometry, a, b, c) => { const o = new T.Mesh(geometry, [bark, cut, cut]); o.position.set(a, b, c); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  g.position.set(x, y, z); g.rotation.y = yaw; g.name = "Chopping block"; root.add(g);
  add(new T.CylinderGeometry(0.27, 0.31, 0.5, 14), 0, 0.17, 0);
  // Half a log has a flat side too.
  const half = new T.CylinderGeometry(0.09, 0.09, 0.32, 9, 1, false, 0, Math.PI), flat = new T.PlaneGeometry(0.18, 0.32).rotateY(-Math.PI / 2);
  const halves = [0, 1].map((i) => { const o = add(half, 0, 0.58, 0), f = new T.Mesh(flat, cut); o.rotation.y = i * Math.PI; o.add(f); return o; });
  const pile = new T.CylinderGeometry(0.085, 0.085, 0.36, 9).rotateX(Math.PI / 2);
  for (let i = 0; i < 9; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, k = [i, i - 4, i - 7][row], o = add(pile, 0.75 + (k + row * 0.5) * 0.18, 0.085 + row * 0.155, -0.1 + 0.03 * sin(i * 5)); o.rotation.z = i * 1.9; }
  const spare = axe(); spare.position.set(-0.62, 0.05, 0.1); spare.rotation.set(0, 0.2, 0.86); g.add(spare);
  // `k`: 0 whole, 1 in two halves on the ground. `down`: whether the axe is.
  return (k, down) => { spare.visible = down; halves.forEach((o, i) => { const s = i ? -1 : 1; o.position.set(s * 0.42 * k, 0.58 - 0.49 * k * k + 0.25 * k * (1 - k), 0); o.rotation.z = -s * 1.5 * k; }); };
}
