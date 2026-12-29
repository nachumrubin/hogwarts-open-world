// The wall at the back of the Leaky Cauldron. Tap it, and the bricks quiver, wriggle and fold
// themselves away until there is an archway big enough for anybody. Every brick is a real one:
// those that stood in the opening end up lining it.
import * as T from "three";
import { clock, texture } from "../kit";
import { ALLEY, YARD, arch } from "./AlleyLand";

const { sin, cos, PI, min, max, hypot, floor, round, abs, atan2 } = Math;
const L = 0.225, H = 0.072, GAP = 0.012, DEEP = 0.24, HIGH = 3.72, A = 1.46, SPRING = 1.72, SOUTH = 0;
const RUN = 2 * SPRING + PI * A;
// Three up and two across from the dustbin.
export const RIGHT = { u: 1.02, y: 1.46 };
// A point `t` metres round the edge of the opening, and the way out from it.
function rim(t) {
  if (t < SPRING) return [-A, t, -1, 0]; if (t > RUN - SPRING) return [A, RUN - t, 1, 0];
  const a = PI - (t - SPRING) / A; return [A * cos(a), SPRING + A * sin(a), cos(a), sin(a)];
}
const inside = (u, y, m = 0) => abs(u) < A + m && (y < SPRING || hypot(u, y - SPRING) < A + m);

export function brickArch(root) {
  const list = [], wide = YARD.half + 0.25, cols = round((2 * wide) / (L + GAP)), rows = floor(HIGH / (H + GAP));
  let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) {
    const u = -wide + (i + (j % 2 ? 0 : 0.5)) * (L + GAP), y = (j + 0.5) * (H + GAP); if (abs(u) > wide + 0.05) continue;
    list.push({ u, y, moves: inside(u, y, 0.1), seed: r() });
  }
  // Give every brick that must move a place in the lining, so that none has far to go or crosses another's way.
  const movers = list.filter((b) => b.moves), slots = Math.ceil(RUN / (H + GAP)), DEPTH = [1, -1, -2, -3, -4, -5], want = [];
  for (let k = 0; k < DEPTH.length && want.length < movers.length; k++) for (let i = 0; i < slots && want.length < movers.length; i++) want.push([(i + 0.5) * RUN / slots, DEPTH[k]]);
  want.sort((a, b) => a[0] - b[0]);
  const along = (b) => { if (b.y < SPRING && abs(b.u) > 0.05) return b.u < 0 ? b.y : RUN - b.y; const a = atan2(max(0.01, b.y - SPRING), b.u); return SPRING + (PI - a) * A; };
  movers.sort((a, b) => along(a) - along(b)).forEach((b, i) => { b.slot = want[i]; });
  const X = new T.Vector3(), Y = new T.Vector3(), N = new T.Vector3(), M = new T.Matrix4();
  for (const b of list) {
    b.home = new T.Vector3(b.u, b.y, SOUTH); b.turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), (b.seed - 0.5) * 0.02);
    if (!b.moves) continue;
    const [t, k] = b.slot, [u, y, nx, ny] = rim(t); b.to = new T.Vector3(u + nx * 0.1, max(0.03, y + ny * 0.1), SOUTH + k * (L + GAP));
    N.set(nx, ny, 0); X.set(0, 0, 1); Y.crossVectors(N, X); b.end = new T.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, N)); if (b.end.dot(b.turn) < 0) b.end.set(-b.end.x, -b.end.y, -b.end.z, -b.end.w);
  }
  const look = new T.MeshLambertMaterial({ map: texture("alley/plaster"), color: 0xffffff }), geo = new T.BoxGeometry(L, H, DEEP), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.3, uv.getY(i) * 0.1);
  const mesh = new T.InstancedMesh(geo, look, list.length), c = new T.Color(), m = new T.Matrix4(), one = new T.Vector3(1, 1, 1), at = new T.Vector3(), turn = new T.Quaternion(), spin = new T.Quaternion(), axis = new T.Vector3(1, 0.3, 0).normalize();
  const HUES = [0xb87a5e, 0xa86a54, 0xc48c6a, 0x7a6058, 0x8c5a4a, 0xb49478, 0x6c5c58, 0xae7050]; mesh.name = "brick arch"; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  list.forEach((b, i) => { b.i = i; b.hue = c.set(HUES[floor(b.seed * 8)]).multiplyScalar(1.05 + 0.4 * ((b.seed * 57) % 1) - 0.25 * max(0, 1 - b.y)).clone(); mesh.setColorAt(i, b.hue); mesh.setMatrixAt(i, m.compose(b.home, b.turn, one)); });
  const key = list.reduce((a, b) => (hypot(b.u - RIGHT.u, b.y - RIGHT.y) < hypot(a.u - RIGHT.u, a.y - RIGHT.y) ? b : a));
  // Mortar between those that stay. What was between the others is gone as soon as they stir.
  const around = new T.Shape([[-wide - 0.1, 0], [-A - 0.12, 0], [-A - 0.12, SPRING]].map((q) => new T.Vector2(...q))); around.absarc(0, SPRING, A + 0.12, PI, 0, true); around.lineTo(A + 0.12, 0); around.lineTo(wide + 0.1, 0); around.lineTo(wide + 0.1, HIGH); around.lineTo(-wide - 0.1, HIGH);
  const grout = new T.MeshLambertMaterial({ color: 0x8b8072, side: T.DoubleSide }), wall = new T.Mesh(new T.ExtrudeGeometry(around, { depth: DEEP - 0.03, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, SOUTH - DEEP / 2 + 0.015), grout), plug = new T.Mesh(new T.BoxGeometry(2 * A + 0.3, SPRING + A + 0.14, 0.12).translate(0, (SPRING + A + 0.14) / 2, SOUTH), grout);
  wall.castShadow = wall.receiveShadow = plug.receiveShadow = true;
  const g = new T.Group(); g.position.set(ALLEY.x, ALLEY.y, ALLEY.z); g.add(mesh, wall, plug); root.add(g);

  plug.name = "Brick plug"; let state = 0, t = 0, glowing = 0; const TIME = 3.4, calls = [];
  function strike(u, y) {
    if (state) return false;
    let far = 0; for (const b of movers) { b.d = hypot(b.u - u, b.y - y); far = max(far, b.d); } for (const b of movers) b.wait = 0.35 + 1.75 * (b.d / far) ** 0.8;
    state = 1; t = 0; calls.push({ kind: "stones", x: ALLEY.x + u, y: ALLEY.y + y, z: ALLEY.z }); return true;
  }
  const pose = () => {
    for (const b of movers) {
      const k = min(1, max(0, (t - b.wait) / 1.15)), e = k * k * (3 - 2 * k), fuss = k > 0 ? 0 : max(0, 1 - (b.wait - t) / 0.7) * +(t > 0);
      at.lerpVectors(b.home, b.to, e); at.z += (0.16 + 0.3 * b.seed) * sin(PI * e); at.x += fuss * 0.012 * sin(t * 47 + b.seed * 60); at.z += fuss * 0.022 * (1 + sin(t * 39 + b.seed * 90));
      turn.slerpQuaternions(b.turn, b.end, e).premultiply(spin.setFromAxisAngle(axis, sin(PI * e) * (b.seed - 0.5) * 1.8)); mesh.setMatrixAt(b.i, m.compose(at, turn, one));
    }
    mesh.instanceMatrix.needsUpdate = true; plug.visible = t < 0.42; arch.open = min(1, t / TIME);
  };
  return {
    strike, calls, get state() { return state; }, get right() { return { x: ALLEY.x + key.u, y: ALLEY.y + key.y, z: ALLEY.z + DEEP / 2 }; },
    // `d`: how far the visitor is from the wall.
    update(dt, d, near) {
      if (state === 1) { t = min(TIME, t + dt); pose(); if (t === TIME) state = 2; }
      else if (state === 2 && d > 19) { state = 3; if (d < 40) calls.push({ kind: "stones", x: ALLEY.x, y: ALLEY.y + 1.5, z: ALLEY.z }); }
      else if (state === 3) { if (d < 4) { state = 1; return; } t = max(0, t - dt * 1.2); pose(); if (t === 0) state = 0; }
      // The right brick is a shade warmer than the rest, for those who look.
      const want = near && !state ? 1 : 0; if (want || glowing > 0.01) { glowing += (want - glowing) * min(1, dt * 3); const k = glowing * (0.5 + 0.5 * sin(clock.value * 2.6)); mesh.setColorAt(key.i, c.copy(key.hue).lerp(new T.Color(3.2, 2, 0.9), 0.18 * glowing + 0.4 * k)); mesh.instanceColor.needsUpdate = true; }
    },
  };
}
