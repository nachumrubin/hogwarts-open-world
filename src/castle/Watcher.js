// Models that came without a skeleton and are alive all the same: an old hag who follows you with
// her head, an owl that does likewise, and an orrery whose planets hang on nothing.
import * as T from "three";
import { clock } from "../kit";

const { sin, cos, atan2, max, min, exp } = Math;
const smooth = (a, b, x) => { const k = max(0, min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const loose = (g) => { const p = g.attributes.position, a = new Float32Array(p.count * 3), v = new T.Vector3(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).toArray(a, i * 3); return a; };
// `neck`: where it starts to turn, where it has turned altogether, and how far forward it stands.
// `sway`: how far the top of it leans to and fro, in metres. What is lower than `rest` stays put.
export function watcher(mesh, { neck: [low, high, fore], turn = 1, sway = 0, rest = 0, nod = 0.04 }) {
  const g = new T.BufferGeometry(), home = loose(mesh.geometry); Object.assign(g.attributes, mesh.geometry.attributes); g.index = mesh.geometry.index;
  const at = new T.BufferAttribute(home.slice(), 3); at.usage = T.DynamicDrawUsage; g.setAttribute("position", at); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.2; mesh.geometry = g;
  let top = 0; for (let i = 1; i < home.length; i += 3) top = max(top, home[i]);
  const move = []; for (let i = 0; i < home.length; i += 3) if (home[i + 1] > rest) move.push([i, smooth(low, high, home[i + 1]), ((home[i + 1] - rest) / (top - rest)) ** 2]);
  let look = 0, next = 0;
  // `angle`: which way whoever it is watching stands, from straight ahead. None: it looks about.
  return (dt, angle, who = 0) => {
    const t = clock.value + who, want = angle == null ? 0.55 * turn * sin(t * 0.37) * smooth(0, 0.4, sin(t * 0.23)) : max(-turn, min(turn, angle));
    look += (want - look) * (1 - exp(-dt * 3.2)); if (next++ % 2) return;
    const dx = sway * sin(t * 0.9), dz = sway * 0.7 * sin(t * 0.63 + 1), breath = sway * 0.35 * sin(t * 1.7), dip = nod * sin(t * 1.1), a = at.array;
    for (const [i, w, k] of move) {
      let x = home[i], y = home[i + 1], z = home[i + 2];
      if (w) { const c = cos(look * w), s = sin(look * w), q = z - fore; z = fore - x * s + q * c; x = x * c + q * s; y += w * dip * (0.12 - q) * 0.6; }
      a[i] = x + dx * k; a[i + 1] = y + breath * k; a[i + 2] = z + dz * k;
    }
    at.needsUpdate = true;
  };
}
// Which way from `o` to the visitor, or nothing when they are too far off.
export function towards(o, yaw, p, far) { const x = p.x - o.x, z = p.z - o.z; if (Math.hypot(x, z) > far) return null; const a = atan2(x, z) - yaw, b = atan2(sin(a), cos(a)); return Math.abs(b) > 2.2 ? null : b; }
// The orrery comes apart into its foot, its arms, and the planets that hang above them.
export function orrery(mesh) {
  const g = mesh.geometry, home = loose(g), box = new T.Box3().setFromBufferAttribute(new T.BufferAttribute(home, 3)), k = (box.max.y - box.min.y) / 1.86, axis = (box.min.x + box.max.x) / 2 + 0.42 * k, out = new T.Group(), sets = [[], [], []], ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) { let x = 0, y = 0; for (let j = 0; j < 3; j++) { x += home[ix[i + j] * 3] / 3; y += home[ix[i + j] * 3 + 1] / 3; } x = (x - axis) / k + 0.42; y = (y - box.min.y) / k - 0.93; sets[y < -0.56 ? 0 : y > 0.6 || (y > 0.34 && x < -0.3) ? 2 : 1].push(ix[i], ix[i + 1], ix[i + 2]); }
  const own = home.slice(); for (let i = 0; i < own.length; i += 3) own[i] -= axis; const at = new T.BufferAttribute(own, 3);
  const [, arms, stars] = sets.map((s) => { const b = new T.BufferGeometry(); Object.assign(b.attributes, g.attributes); b.setAttribute("position", at); b.setIndex(s); const o = new T.Mesh(b, mesh.material); o.castShadow = mesh.castShadow; o.receiveShadow = true; o.layers.mask = mesh.layers.mask; out.add(o); return o; });
  return { group: out, update: () => { const t = clock.value; arms.rotation.y = t * 0.22; stars.rotation.y = -t * 0.35; stars.position.y = 0.02 * k * sin(t * 1.1); } };
}
