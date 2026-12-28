// What people carry about: a book or three hugged to the chest, one held open to read, and a
// quill to write with. Every shape is made once and shared.
import * as T from "three";

const { sin, cos, PI, min, max, abs, floor } = Math;
const COVERS = [0x5a1c1c, 0x1e3350, 0x274430, 0x5e4020, 0x40284c, 0x2b2b30].map((c) => new T.Color(c));
const PAGE = new T.Color(0xe6d8b4), EDGE = new T.Color(0xc9b88e), GILT = new T.Color(0xb08a3a), INK = new T.Color(0x5a4a38);
const paper = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });

function shape(draw) {
  const pos = [], col = [];
  const quad = (c, a, b, d, e) => { for (const q of [a, b, d, a, d, e]) { pos.push(...q); col.push(c.r, c.g, c.b); } };
  const box = (c, x0, x1, y0, y1, z0, z1) => {
    quad(c, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); quad(c, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    quad(c, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); quad(c, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    quad(c, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); quad(c, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  };
  draw(quad, box);
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
const made = new Map(), once = (key, draw) => { if (!made.has(key)) made.set(key, draw()); return made.get(key); };

// Closed books, one before the other, standing upright with their covers to the front (+z).
const pile = (n) => once("pile" + (n % 18), () => shape((quad, box) => {
  let z = 0;
  for (let i = 0; i <= n % 3; i++) {
    const c = COVERS[(n + i * 5) % 6], w = 0.092 - 0.008 * i + 0.006 * ((n + i) % 2), h = 0.128 - 0.01 * i, d = 0.03 + 0.012 * ((n + i * 2) % 3), t = 0.004;
    box(c, -w, w, -h, h, z, z + t); box(c, -w, w, -h, h, z + d - t, z + d); box(c, -w - 0.004, -w + 0.004, -h, h, z + 0.002, z + d - 0.002);
    box(PAGE, -w + 0.004, w - 0.007, -h + 0.006, h - 0.006, z + t, z + d - t);
    for (const y of [-0.62, 0.62]) box(GILT, -w - 0.006, -w + 0.02, h * y - 0.004, h * y + 0.004, z + 0.001, z + d + 0.001);
    if (!i || i === n % 3) { const f = z + d + 0.0012; quad(GILT, [-w * 0.62, h * 0.3, f], [w * 0.72, h * 0.3, f], [w * 0.72, h * 0.36, f], [-w * 0.62, h * 0.36, f]); quad(GILT, [-w * 0.4, h * 0.12, f], [w * 0.5, h * 0.12, f], [w * 0.5, h * 0.16, f], [-w * 0.4, h * 0.16, f]); }
    z += d + 0.001;
  }
}));
// An open book lying with its pages up. The reader is at -z.
const spread = (n) => once("spread" + (n % 6), () => shape((quad, box) => {
  const c = COVERS[n % 6], W = 0.17, H = 0.125, N = 6, y = (u) => 0.012 + 0.026 * sin(min(1, u * 1.35) * PI * 0.72) + 0.012 * u;
  for (const s of [-1, 1]) {
    quad(c, [0, -0.006, -H - 0.006], [s * (W + 0.008), 0.012, -H - 0.006], [s * (W + 0.008), 0.012, H + 0.006], [0, -0.006, H + 0.006]);
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1) / N;
      quad(PAGE, [s * a * W, y(a), -H], [s * b * W, y(b), -H], [s * b * W, y(b), H], [s * a * W, y(a), H]);
      for (const z of [-H, H]) quad(EDGE, [s * a * W, 0.002 + 0.012 * a, z], [s * b * W, 0.002 + 0.012 * b, z], [s * b * W, y(b), z], [s * a * W, y(a), z]);
      if (i && i < N - 1 || i === N - 1) for (let k = 0; k < 9; k++) if (i > 0 && (k * 7 + i * 3 + n) % 11) { const z = H * (0.78 - k * 0.19); quad(INK, [s * a * W, y(a) + 0.0012, z], [s * min(b, 0.92) * W, y(min(b, 0.92)) + 0.0012, z], [s * min(b, 0.92) * W, y(min(b, 0.92)) + 0.0012, z - 0.007], [s * a * W, y(a) + 0.0012, z - 0.007]); }
    }
    quad(EDGE, [s * W, 0.014, -H], [s * W, 0.014, H], [s * W, y(1), H], [s * W, y(1), -H]);
  }
}));
// A quill feather: a pale shaft with a curled, notched vane to either side. The nib is at -x.
export const plume = () => once("plume", () => {
  const pos = [], col = [], n = 12, at = (u, v) => { const w = 0.05 * sin(PI * min(1, 0.12 + u * 0.95)) ** 0.7 * (1 - 0.35 * (Math.round(u * n) % 4 === 3) * abs(v)); return [(u - 0.5) * 0.4, 0.07 * (u - 0.4) ** 2 + 0.014 * abs(v), v * w + 0.05 * u * u]; };
  for (let i = 0; i < n; i++) for (const v of [-1, 1]) {
    const a = at(i / n, 0), b = at((i + 1) / n, 0), c = at((i + 1) / n, v), d = at(i / n, v);
    if (i < 2) { pos.push(...a, ...b, b[0], b[1] + 0.004, b[2] + v * 0.004); for (let k = 0; k < 9; k++) col.push(0.8); continue; }
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const s of [0.72, 0.72, 1, 0.72, 1, 1]) col.push(s, s, s);
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
});
const feather = [0xf4eee0, 0xb9c6d2, 0x6d5138, 0xa83a34].map((color) => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, color }));

// What one person has in their hands. Everything is placed in their own space, and the hands put to it.
export function hands(number, body, bones) {
  const own = {}, v = new T.Vector3(), n = abs(number);
  const get = (kind) => {
    if (!own[kind]) {
      const o = own[kind] = new T.Mesh(kind === "pile" ? pile(n) : kind === "open" ? spread(n) : plume(), kind === "quill" ? feather[n % 4] : paper);
      o.name = "Held " + kind; o.castShadow = true; o.layers.mask = body.parent.children[0].layers.mask;
      body.traverse((q) => { if (q.isSkinnedMesh) o.layers.mask = q.layers.mask; }); body.add(o);
    }
    own[kind].visible = true; return own[kind];
  };
  const place = (bone) => body.worldToLocal(v.setFromMatrixPosition(bone.matrixWorld));
  return {
    own,
    hide() { for (const k in own) own[k].visible = false; },
    // Returns whether something is held. `reach(side, x, y, z, k, tilt)` puts the hands there.
    show(habit, clip, t, reach, nod) {
      const sits = clip.startsWith("Sit"), moves = clip === "Walk" || clip === "Run";
      if (habit === "write" && sits) {
        const busy = clip === "Sit" || (t * 0.2 + n) % 1 < 0.5;
        if (!busy) return;
        reach(-1, -0.13 + 0.05 * sin(t * 1.1 + n) + 0.012 * sin(t * 13 + n), 0.9 + 0.008 * sin(t * 17), 0.47, 1, 0.5); nod(0.3); this.quill(t); return;
      }
      if (habit === "read" && !moves) {
        const o = get("open"), y = (sits ? 0.96 : 1.15) + 0.008 * sin(t * 1.3 + n), z = sits ? 0.4 : 0.36, turning = max(0, 1 - abs(((t + n * 2.3) % 9) - 0.6) * 1.8);
        o.position.set(0, y, z); o.rotation.set(-0.72, 0, 0);
        reach(1, 0.13, y - 0.035, z - 0.05, 1, -0.5); reach(-1, -0.13 + 0.2 * turning, y - 0.035 + 0.07 * turning, z - 0.05, 1, -0.5); nod(0.34);
        return;
      }
      if (habit && habit !== "write" && !sits) {
        body.updateWorldMatrix(true, false); bones.Chest.updateWorldMatrix(true, false); place(bones.Chest);
        const o = get("pile"), y = v.y - 0.02; o.position.set(v.x + 0.075, y, v.z + 0.135); o.rotation.set(-0.1, 0.16, -0.1);
        reach(1, v.x + 0.0, y - 0.045, v.z + 0.215, 1);
      }
    },
    // The quill, wherever the writing hand is just now.
    quill(t) {
      const o = get("quill"); bones.FingersR.updateWorldMatrix(true, false); place(bones.FingersR);
      o.rotation.set(0.25 + 0.12 * sin(t * 13 + n), 0.75, 0.95 + 0.06 * sin(t * 17), "YXZ"); o.scale.setScalar(0.95);
      o.position.set(0.13, 0, 0).applyEuler(o.rotation).add(v); o.position.y -= 0.015;
    },
  };
}
