// Aragog's Hollow: ancient trees with a closed roof, and what lives beneath.
// Everything is grown here from seeds. The bark is a CC0 Poly Haven scan.
import { breathe, early, finished } from "../quiet";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { scene, camera, clock, day, paint } from "../kit";
import { height, noise, rand, range, seeded, pick } from "../land";
import { sweep } from "../sculpt";
import { nearTree, register } from "./WorldPopulator";
import { TALL, tube, finish, blank, shaded } from "./AncientTrees";
import { stare } from "./Thicket";
import { limb, oval, blend, solidly } from "../blob";
import { den, fromDescent, gloom } from "./HollowLand";

const { PI, sin, cos, hypot, abs, max, min, exp, floor } = Math;
const smooth = T.MathUtils.smoothstep; // (x, low, high)
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---- Painted textures ---------------------------------------------------
// One old orb web, torn in places.
const orbCard = () => seeded(606, () => paint(1024, 1024, (g) => {
  const spokes = 27, bend = Array.from({ length: spokes }, () => range(-0.07, 0.07)), long = bend.map(() => range(410, 508));
  const at = (k, r) => { const i = ((k % spokes) + spokes) % spokes, a = (k / spokes) * 6.2832 + bend[i]; return [512 + cos(a) * r, 512 + sin(a) * r]; };
  g.strokeStyle = "rgba(255,255,255,.85)";
  for (let k = 0; k < spokes; k++) {
    g.lineWidth = range(1.6, 3.4);
    g.beginPath(); g.moveTo(512, 512); g.lineTo(...at(k, long[k])); g.stroke();
  }
  for (let r = 18; r < 470; r += 6 + r * 0.03)
    for (let k = 0; k < spokes; k++) {
      if (noise(k * 0.42 + 3, r * 0.011) > 0.34 || r > min(long[k], long[(k + 1) % spokes])) continue;
      const a = at(k, r + range(-2, 2)), b = at(k + 1, r + range(-2, 2));
      g.strokeStyle = `rgba(255,255,255,${range(0.35, 0.75)})`;
      g.lineWidth = range(1.1, 2.3);
      g.beginPath(); g.moveTo(...a);
      g.quadraticCurveTo(512 + ((a[0] + b[0]) / 2 - 512) * 0.955, 512 + ((a[1] + b[1]) / 2 - 512) * 0.955, ...b);
      g.stroke();
    }
}));
// Years of silk laid over silk: a grey sheet with holes in it.
const sheetCard = () => seeded(909, () => {
  const map = paint(1024, 1024, (g, w, h) => {
    for (let i = 0; i < 1500; i++) {
      const x = range(-200, 1224), y = range(-200, 1224), a = range(-0.65, 0.65) + (rand() < 0.4 ? 1.57 : 0), l = range(200, 900);
      g.strokeStyle = `rgba(255,255,255,${range(0.05, 0.34)})`;
      g.lineWidth = range(0.8, 2.8);
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + cos(a) * l * 0.5 + range(-70, 70), y + sin(a) * l * 0.5 + range(-70, 70), x + cos(a) * l, y + sin(a) * l);
      g.stroke();
    }
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 46; i++) {
      const x = range(0, w), y = range(0, h), r = range(16, 78), f = g.createRadialGradient(x, y, r * 0.55, x, y, r);
      f.addColorStop(0, "rgba(0,0,0,1)"); f.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
});

// ---- Materials ----------------------------------------------------------
// ---- The wood -----------------------------------------------------------
function plant() {
  return seeded(3131, () => {
    const trees = [];
    const add = (x, z, s, wide, dead) => {
      const e = 2.2, slope = [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)];
      const steep = min(1, hypot(...slope));
      const r = 1.75 * s * wide;
      const t = { x, z, y: height(x, z) - 0.25 - steep * 0.5, s, wide, slope, r, turn: range(0, 6.28), dead, shape: 0, shade: range(0.72, 1.12) };
      t.shape = dead ? pick([5, 6]) : floor(rand() * 5);
      t.tint = [t.shade * range(0.92, 1.1), t.shade, t.shade * range(0.88, 1.04)];
      trees.push(t);
      register({ x, z, r, y: t.y, h: TALL * s, type: "ancient" });
    };
    const clear = (x, z, r, gap) => fromDescent(x, z) > r + 1.9 && !trees.some((t) => hypot(t.x - x, t.z - z) < gap + t.r + r);
    // The oldest stand round the lair itself. The way in stays open to the west.
    for (let i = 0; i < 9; i++) {
      const a = PI + ((i + 0.5) / 9) * 2 * PI + range(-0.06, 0.06), d = range(17.2, 19.6);
      add(den.x + cos(a) * d, den.z + sin(a) * d, range(1.02, 1.16), range(1.2, 1.5), i === 4);
    }
    // Pairs lean over the descent like gateposts.
    for (const [x, z] of [[806, 94.6], [809, 105.6], [823, 105.2], [826, 94.3], [840, 94.6], [843, 105.6], [856, 105.2], [857, 94.2]])
      add(x, z + range(-0.3, 0.3), range(0.88, 1.02), range(0.95, 1.12), rand() < 0.25);
    for (let i = 0; i < 9000 && trees.length < 178; i++) {
      const a = range(0, 6.2832), d = 15 + 67 * Math.sqrt(rand()), x = den.x + cos(a) * d, z = den.z + sin(a) * d;
      // Younger and closer together up on the rim, where they wall off the view.
      const deep = smooth(-height(x, z), -42, -22), s = 0.62 + 0.4 * deep + range(-0.07, 0.09), wide = range(0.78, 1.15);
      const r = 1.75 * s * wide;
      if (d < 20 && d > 0 || !clear(x, z, r, 2.1 + 2.4 * deep)) continue;
      if (nearTree(x, z, (t, q) => t.type !== "ancient" && q < 9)) continue;
      add(x, z, s, wide, deep > 0.5 && rand() < 0.09);
    }
    return trees;
  });
}
// ---- Silk ---------------------------------------------------------------
// A sagging patch between four corners.
function patch(out, a, b, c, d, sag, [u0, v0, u1, v1] = [0, 0, 1, 1], n = 9) {
  const base = out.pos.length / 3, p = V(), q = V(), across = V().subVectors(b, a), out3 = V(-across.z, 0, across.x).normalize();
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      // Edges pull in toward the middle, as silk does between its anchors.
      const u = i / n, v = j / n, pinch = 0.16 * sin(v * PI) * (0.5 - u) + 0, lift = 0.16 * sin(u * PI) * (0.5 - v);
      p.lerpVectors(a, b, u + pinch);
      q.lerpVectors(d, c, u + pinch);
      p.lerp(q, v + lift).addScaledVector(out3, sag * sin(u * PI) * sin(v * PI));
      p.y -= abs(sag) * 0.6 * sin(u * PI) * sin(v * PI);
      out.pos.push(p.x, p.y, p.z);
      out.uv.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
      if (i && j) {
        const k = base + j * (n + 1) + i;
        out.index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    }
}
function spin(trees, group, maps) {
  const orbs = blank(), sheets = blank(), threads = [];
  seeded(7272, () => {
    for (const t of trees) {
      const d = hypot(t.x - den.x, t.z - den.z);
      if (d > 66) continue;
      const near = trees.filter((o) => o !== t && o.x > t.x - 0.01)
        .map((o) => [o, hypot(o.x - t.x, o.z - t.z)]).filter(([, q]) => q < 15).sort((a, b) => a[1] - b[1]);
      for (const [o] of near.slice(0, 3)) {
        if (rand() > 0.9 - d * 0.0075) continue;
        const ax = o.x - t.x, az = o.z - t.z, l = hypot(ax, az), ux = ax / l, uz = az / l;
        const from = V(t.x + ux * t.r * 0.9, 0, t.z + uz * t.r * 0.9), to = V(o.x - ux * o.r * 0.9, 0, o.z - uz * o.r * 0.9);
        const low = max(height(from.x, from.z), height(to.x, to.z), height((from.x + to.x) / 2, (from.z + to.z) / 2));
        // Over the path the silk hangs just above head height.
        let crosses = false;
        for (let k = 0; k <= 8; k++) if (fromDescent(from.x + (to.x - from.x) * (k / 8), from.z + (to.z - from.z) * (k / 8)) < 2.4) crosses = true;
        const floor0 = low + (crosses ? range(3.1, 4.2) : range(0.2, 1.8)), top = floor0 + range(3.2, 6.5);
        const at = (p, y) => V(p.x, y, p.z);
        const a = at(from, floor0 + range(-0.2, 0.6)), b = at(to, floor0 + range(-0.2, 0.6)), c = at(to, top + range(-1, 1)), e = at(from, top + range(-1, 1));
        if (rand() < 0.45) patch(orbs, a, b, c, e, range(-0.5, 0.5));
        else {
          const u = rand(), v = rand(), k = range(0.5, 0.9);
          patch(sheets, a, b, c, e, range(-1.5, 1.5), [u, v, u + k * l * 0.11, v + k]);
        }
        for (let k = 0; k < 3; k++) threads.push(at(from, floor0 + range(0, 8)), at(to, floor0 + range(0, 8)));
      }
      // Tents of silk slope from the trunk to the roots.
      if (rand() < 0.5 - d * 0.004 && fromDescent(t.x, t.z) > t.r + 5) {
        const a = range(0, 6.28), w = range(0.5, 0.9), r = t.r + range(1.8, 3.4);
        const foot = (q) => { const x = t.x + cos(q) * r, z = t.z + sin(q) * r; return V(x, height(x, z) + 0.05, z); };
        const head = (q) => V(t.x + cos(q) * t.r * 0.86, t.y + range(2.4, 4.6), t.z + sin(q) * t.r * 0.86);
        patch(sheets, foot(a - w), foot(a + w), head(a + w * 0.6), head(a - w * 0.6), -0.5, [0.1, 0.2, 0.8, 0.8]);
      }
    }
  });
  // The lair: a domed web, open toward whoever comes down the path.
  const dome = seeded(4242, () => {
    const out = blank(), rows = 16, around = 44;
    for (let shell = 0; shell < 2; shell++) {
      const base = out.pos.length / 3;
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= around; i++) {
          const a = (i / around) * 2 * PI, up = (j / rows) * PI * 0.5, w = noise(cos(a) * 2 + shell * 5, sin(a) * 2 + j * 0.23);
          const rib = 0.35 * max(0, cos(a * 7)) ** 4 * cos(up);
          const r = (8.6 - shell * 0.6 + w * 0.8 + rib) * (1 + 0.3 * (1 - j / rows) ** 4);
          out.pos.push(cos(a) * cos(up) * r, sin(up) * r * 0.92 - 0.2, sin(a) * cos(up) * r);
          out.uv.push((i / around) * 5, (j / rows) * 1.7 + shell * 0.4);
          const open = abs(Math.atan2(sin(a - PI / 2), cos(a - PI / 2))) < 0.92 - j * 0.07;
          if (i && j && !open) {
            const k = base + j * (around + 1) + i;
            out.index.push(k - around - 2, k - around - 1, k, k - around - 2, k, k - 1);
          }
        }
    }
    return finish(out);
  });
  dome.translate(den.x - 0.5, den.y, den.z - 6.6);
  const sway = `transformed+=normal*.09*sin(time*.7+position.x*.6+position.y*.9)*sin(uv.x*3.14);`;
  const look = { transparent: true, side: T.DoubleSide, depthWrite: false };
  // Silk catches what little light there is.
  const silk = (map, opacity, key) => shaded(new T.MeshBasicMaterial({ ...look, map, opacity }), "silk " + key, { vertex: sway, dark: 0.6,
    fragment: "diffuseColor.a*=smoothstep(.6,2.6,length(hp-cameraPosition));" });
  const material = { orb: silk(maps.orb, 0.72, "orb"), sheet: silk(maps.sheet, 0.6, "sheet"), dome: silk(maps.sheet, 0.95, "dome") };
  const line = new T.LineBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false });
  for (const [g, m] of [[finish(orbs), material.orb], [finish(sheets), material.sheet], [dome, material.dome]]) {
    const mesh = new T.Mesh(g, m);
    mesh.renderOrder = 2;
    group.add(mesh);
  }
  group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(threads), line));
  return () => {
    const v = 0.07 + 0.5 * day.value;
    for (const m of Object.values(material)) m.color.setRGB(v * 0.93, v, v * 0.98);
    line.color.setScalar(v);
  };
}

// ---- What the spiders left ---------------------------------------------
// Prey hangs in silk. The binding is stretched tight, so what is inside still shows.
// Bodies hang head down from the origin along -y and are one unit long.
const prey = {
  fox: (p) => {
    let d = oval(p, [0, -0.44, 0], [0.13, 0.25, 0.15]);
    d = blend(d, oval(p, [0.015, -0.24, 0.02], [0.115, 0.15, 0.12]), 0.09);
    d = blend(d, limb(p, [0.05, -0.28, 0.07], [0.085, -0.46, 0.125], 0.035, 0.024), 0.05);
    d = blend(d, limb(p, [-0.05, -0.28, 0.07], [-0.03, -0.5, 0.14], 0.035, 0.024), 0.05);
    d = blend(d, oval(p, [0.01, -0.76, 0.045], [0.07, 0.085, 0.078]), 0.08);
    d = blend(d, limb(p, [0.01, -0.8, 0.08], [0.015, -0.9, 0.14], 0.04, 0.018), 0.05);
    d = blend(d, limb(p, [0.045, -0.76, 0], [0.085, -0.72, -0.075], 0.026, 0.006), 0.025);
    d = blend(d, limb(p, [-0.03, -0.76, 0], [-0.075, -0.72, -0.075], 0.026, 0.006), 0.025);
    return blend(d, limb(p, [0, -0.13, 0], [0, 0.03, 0], 0.045, 0.012), 0.07);
  },
  // Bound at the ankles, arms strapped down, head fallen back.
  person: (p) => {
    const s = p[0] < 0 ? -1 : 1, q = [Math.abs(p[0]), p[1], p[2]];
    let d = limb(q, [0.036, -0.065, 0.012], [0.04, -0.285, 0.012], 0.031, 0.037);
    d = blend(d, limb(q, [0.036, -0.06, 0.012], [0.03, -0.022, 0.075], 0.024, 0.017), 0.02);
    d = blend(d, limb(q, [0.04, -0.285, 0.018], [0.048, -0.5, 0], 0.04, 0.056), 0.028);
    d = blend(d, oval(p, [0, -0.52, -0.004], [0.098, 0.075, 0.068]), 0.04);
    d = blend(d, oval(p, [0, -0.7, 0.004], [0.104, 0.13, 0.07]), 0.055);
    d = blend(d, oval(q, [0.088, -0.795, -0.004], [0.044, 0.042, 0.045]), 0.032);
    d = blend(d, limb(q, [0.122, -0.79, -0.002], [0.128, -0.64, 0.016], 0.029, 0.024), 0.02);
    d = blend(d, limb(q, [0.128, -0.64, 0.016], [0.085 + 0.012 * s, -0.505, 0.056], 0.024, 0.019), 0.022);
    d = blend(d, limb(p, [0, -0.8, 0], [0.008, -0.875, -0.01], 0.034, 0.031), 0.028);
    d = blend(d, oval(p, [0.013, -0.932, -0.012], [0.046, 0.064, 0.056]), 0.018);
    d = blend(d, limb(p, [0.014, -0.93, 0.03], [0.014, -0.915, 0.052], 0.012, 0.008), 0.012);
    return blend(d, limb(p, [0, -0.05, 0.01], [0, 0.03, 0], 0.04, 0.01), 0.05);
  },
  // A young stag, legs drawn up and tied above it.
  stag: (p) => {
    const q = [Math.abs(p[0]), p[1], p[2]];
    let d = oval(p, [0, -0.42, 0], [0.125, 0.225, 0.15]);
    d = blend(d, oval(p, [0, -0.27, -0.02], [0.115, 0.12, 0.135]), 0.07);
    d = blend(d, limb(q, [0.075, -0.27, 0.03], [0.06, -0.15, 0.12], 0.058, 0.034), 0.05);
    d = blend(d, limb(q, [0.06, -0.15, 0.12], [0.02, 0.0, 0.03], 0.027, 0.018), 0.02);
    d = blend(d, limb(q, [0.075, -0.52, 0.1], [0.06, -0.31, 0.185], 0.045, 0.027), 0.04);
    d = blend(d, limb(q, [0.06, -0.31, 0.185], [0.02, -0.02, 0.05], 0.022, 0.015), 0.02);
    d = blend(d, limb(p, [0, -0.6, 0.01], [0.015, -0.78, 0.055], 0.08, 0.05), 0.06);
    d = blend(d, oval(p, [0.018, -0.83, 0.075], [0.048, 0.062, 0.055]), 0.035);
    d = blend(d, limb(p, [0.018, -0.85, 0.1], [0.022, -0.92, 0.165], 0.036, 0.022), 0.03);
    return blend(d, limb([Math.abs(p[0] - 0.018), p[1], p[2]], [0.04, -0.82, 0.05], [0.115, -0.83, 0.01], 0.018, 0.007), 0.016);
  },
};
async function larder(trees, group) {
  const bind = async (f, seed, step) => {
    // Lashings bite in at intervals and the silk bulges a little between them.
    const wound = (p) => {
      const a = Math.atan2(p[2], p[0]), turn = p[1] * 26 + 0.55 * sin(a + seed) + noise(p[1] * 5, seed) * 1.3;
      return f(p) - 0.004 - 0.0016 * sin(turn * 1.7) * (0.5 + 0.5 * noise(p[1] * 9 + 4, a)) - 0.004 * noise(p[0] * 16 + seed, p[1] * 13 + p[2] * 11);
    };
    const body = await solidly(breathe, wound, [-0.21, -1.04, -0.2], [0.21, 0.06, 0.24], step);
    await breathe();
    const out = blank();
    seeded(seed * 91, () => {
      // Loose ends stand off the surface, and the main line runs up into the dark.
      for (let i = 0; i < 9; i++) {
        const y0 = range(-0.85, -0.05), a0 = range(0, 6.28), line = [];
        for (let k = 0; k <= 16; k++) {
          const a = a0 + k * 0.42, y = y0 + 0.16 * (k / 16) * (i % 2 ? 1 : -1) + 0.012 * sin(k);
          let r = 0.3;
          for (let n = 0; n < 9; n++) r -= max(0, wound([cos(a) * r, y, sin(a) * r])) * 0.9;
          line.push([V(cos(a) * (r + 0.004), y, sin(a) * (r + 0.004)), 0.0028]);
        }
        tube(line, 3, out);
      }
      for (let i = 0; i < 5; i++) {
        const a = range(0, 6.28), y = range(-0.9, -0.2), l = range(0.1, 0.32);
        let r = 0.3;
        for (let n = 0; n < 9; n++) r -= max(0, wound([cos(a) * r, y, sin(a) * r])) * 0.9;
        tube([[V(cos(a) * r, y, sin(a) * r), 0.003], [V(cos(a) * (r + 0.025), y - l * 0.6, sin(a) * (r + 0.025)), 0.0022], [V(cos(a) * r, y - l, sin(a) * r), 0.0008]], 3, out);
      }
      for (const [x, z] of [[0, 0], [0.05, 0.03], [-0.045, 0.04]])
        tube([[V(x, -0.05, z), 0.007], [V(x * 0.3, 0.16, z * 0.3), 0.005], [V(0, 0.5, 0), 0.0045], [V(0, 9, 0), 0.004]], 3, out);
    });
    const threads = finish(out);
    threads.deleteAttribute("uv");
    return mergeGeometries([body, threads]);
  };
  // Finely made beside the path, plainer where they are only seen from afar.
  const shapes = [];
  for (const step of [0.0135, 0.03]) for (const [i, k] of [prey.fox, prey.person, prey.stag].entries()) shapes.push(await bind(k, i + 1, step));
  // Antlers push out through the silk.
  const rack = blank();
  for (const s of [-1, 1]) {
    tube([[V(0.018 + s * 0.028, -0.86, 0.05), 0.0095], [V(0.018 + s * 0.09, -0.94, 0), 0.0085], [V(0.018 + s * 0.13, -1.05, 0.02), 0.006], [V(0.018 + s * 0.115, -1.14, 0.07), 0.0015]], 6, rack);
    for (const [x, y, z, u, v, w] of [[0.06, -0.9, 0.025, 0.075, -0.95, 0.1], [0.11, -0.99, 0.006, 0.17, -1.07, -0.03]])
      tube([[V(0.018 + s * x, y, z), 0.0065], [V(0.018 + s * u, v, w), 0.001]], 5, rack);
  }
  const antlers = finish(rack);
  antlers.deleteAttribute("uv");
  const material = shaded(new T.MeshLambertMaterial({ side: T.DoubleSide }), "larder", {
    head: "varying vec3 body;\n", fragmentHead: "varying vec3 body;\n",
    vertex: `body=position;
      float swing=time*.6+instanceMatrix[3].x*1.7;
      float drop=1.-position.y;
      transformed.x+=.05*sin(swing)*drop;transformed.z+=.04*cos(swing*.8)*drop;`, dark: 0.62,
    // Crossed layers of thread, grey with dust, with stained cloth and fur showing between.
    fragment: `float ang=atan(body.z,body.x);
      float strands=0.;
      // Five windings, each at its own pitch, thickness and wander.
      for(int i=0;i<5;i++){
        float k=float(i),pitch=mix(-9.,11.,fract(k*.618+.13)),rate=mix(34.,71.,fract(k*.37));
        float q=body.y*rate+floor(pitch)*ang+1.9*sin(body.y*(7.+k*3.)+k*2.+sin(ang+k))+k*1.7;
        float w=fwidth(q),l=1.-smoothstep(.16,.16+max(w,.12),abs(sin(q*.5)));
        strands+=l*(1.-smoothstep(1.2,3.,w))*(.35+.65*fract(k*.77));
      }
      float felt=.5+.25*sin(body.y*23.+3.*sin(ang*2.+body.y*11.))+.25*sin(ang*3.+body.y*14.+2.*sin(body.y*31.));
      vec3 shroudTone=mix(vec3(.2,.185,.16),vec3(.41,.405,.375),felt);
      diffuseColor.rgb=mix(shroudTone,vec3(.66,.66,.62),clamp(strands,0.,1.)*.62);
      // Dust settles on whatever faces up. Hollows between the limbs stay dark.
      diffuseColor.rgb*=.78+.3*normalize(vNormal).y;` });
  const horn = shaded(new T.MeshLambertMaterial({ color: 0x6f6350 }), "horn", { dark: 0.62,
    vertex: `float swing=time*.6+instanceMatrix[3].x*1.7;
      float drop=1.-position.y;
      transformed.x+=.05*sin(swing)*drop;transformed.z+=.04*cos(swing*.8)*drop;` });
  const list = seeded(1313, () => {
    const items = [];
    const hang = (x, z, y, size, kind) => items.push([x, y, z, size, kind, range(0, 6.28)]);
    // Along the descent, a little off the path, thicker as you near the lair.
    for (const [x, side, y, size, kind] of [[813, 2.9, 5.1, 0.8, 0], [830, -3.1, 4.6, 1.6, 2], [838, 3.3, 4.5, 1.78, 1], [848, -2.9, 4.1, 0.9, 0], [852, 3, 4.8, 1.5, 2], [860, -3.2, 4.1, 1.7, 1], [863, 3.4, 4.6, 0.8, 0]])
      hang(x, 100 + side, height(x, 100 + side) + y, size, kind);
    for (let i = 0; i < 400 && items.length < 52; i++) {
      const a = range(0, 6.28), d = range(9.5, 44), x = den.x + cos(a) * d, z = den.z + sin(a) * d;
      if (fromDescent(x, z) < 3 || d < 16 && sin(a) > 0.4 || nearTree(x, z, (t, q) => q < (t.r + 0.7) ** 2)) continue;
      const size = pick([0.75, 0.85, 1.45, 1.6, 1.8]);
      hang(x, z, height(x, z) + size + range(1.2, 5), size, size > 1.7 ? 1 : size > 1 ? 2 : 0);
    }
    return items;
  });
  const pose = new T.Object3D();
  shapes.forEach((g, n) => {
    const kind = n % 3, mine = list.filter((i, k) => i[4] === kind && k < 7 === n < 3), mesh = new T.InstancedMesh(g, material, mine.length);
    mine.forEach(([x, y, z, size, , turn], i) => {
      pose.position.set(x, y, z);
      pose.rotation.set(0, turn, 0);
      pose.scale.set(size, size, size);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    group.add(mesh);
    if (kind === 2) {
      const heads = new T.InstancedMesh(antlers, horn, mine.length);
      heads.instanceMatrix.copy(mesh.instanceMatrix);
      heads.computeBoundingSphere();
      group.add(heads);
    }
  });
}
// Ribs, skulls and long bones, grey with age, and two things people dropped.
function remains(group) {
  const tint = (g, c) => {
    const color = new T.Color(c), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) color.toArray(a, i);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    return g;
  };
  const bone = 0x8d8672, part = (...a) => tint(sweep(0, ...a)[0], bone);
  const ball = (c, x, y, z, a, b, d) => tint(new T.SphereGeometry(1, 12, 9).scale(a, b, d).translate(x, y, z), c);
  const strip = (g) => { const q = g.index ? g.toNonIndexed() : g; return q; };
  const ribs = [part([[0, 0.5, -0.95, 0.05], [0, 0.56, 0, 0.055], [0, 0.42, 1.05, 0.04]], 10, 6)];
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
    if ((i === 2 && s > 0) || (i === 6 && s < 0)) continue;
    const z = -0.75 + i * 0.2, w = 0.34 + 0.16 * sin((i / 7) * PI);
    ribs.push(part([[0, 0.53, z, 0.026], [s * w * 0.8, 0.52, z + 0.03, 0.024], [s * w * 1.12, 0.24, z + 0.09, 0.02], [s * w * 0.8, -0.05, z + 0.13, 0.01]], 7, 5));
  }
  const skull = [
    ball(bone, 0, 0.17, -0.06, 0.115, 0.115, 0.16), ball(bone, 0, 0.115, 0.17, 0.062, 0.062, 0.18),
    ball(0x0b0a08, 0.082, 0.17, 0.06, 0.034, 0.036, 0.036), ball(0x0b0a08, -0.082, 0.17, 0.06, 0.034, 0.036, 0.036), ball(0x0b0a08, 0, 0.13, 0.335, 0.03, 0.022, 0.02),
  ];
  for (const s of [-1, 1]) {
    skull.push(part([[s * 0.07, 0.25, -0.1, 0.022], [s * 0.2, 0.46, -0.24, 0.019], [s * 0.33, 0.72, -0.2, 0.013], [s * 0.3, 0.95, -0.04, 0.004]], 9, 5));
    for (const [y, l] of [[0.46, 0.2], [0.66, 0.17]])
      skull.push(part([[s * (y * 0.42), y, -0.23, 0.013], [s * (y * 0.42 + 0.04), y + l * 0.6, -0.1, 0.009], [s * y * 0.44, y + l, 0.03, 0.003]], 5, 4));
  }
  const long = [part([[0, 0.05, -0.3, 0.055], [0.01, 0.05, -0.24, 0.028], [0.02, 0.05, 0.2, 0.026], [0, 0.05, 0.3, 0.052]], 8, 6)];
  const material = shaded(new T.MeshLambertMaterial({ vertexColors: true }), "bone", { dark: 0.6 });
  const lay = (parts, places) => {
    const mesh = new T.InstancedMesh(mergeGeometries(parts.map(strip)), material, places.length), pose = new T.Object3D();
    places.forEach(([x, z, s, turn, roll = 0], i) => {
      pose.position.set(x, height(x, z) - 0.02, z);
      pose.rotation.set(0, turn, roll, "YXZ");
      pose.scale.setScalar(s);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  seeded(2020, () => {
    lay(ribs, [[846.5, 97.6, 1, 0.7, 0.4], [866, 103.4, 1.35, 2.2, -0.3], [873, 91.5, 1.5, 0.3, 1.2], [889.5, 97, 1.1, 1.4, 0.5], [886, 107.5, 0.9, 4, -0.9]]);
    lay(skull, [[847.6, 98.3, 1, 1.2, 0.3], [868, 102.4, 1.2, -1.9, -0.4], [874.6, 105.5, 0.9, 2.4, 1], [887.6, 99.6, 1.1, 0.4, 0.2], [872.5, 95, 1.2, 0.9, -0.2], [832, 102.2, 0.8, 4.2, 0.9]]);
    lay(long, Array.from({ length: 64 }, () => {
      const a = range(0, 6.28), d = 3 + 13 * rand() ** 0.7;
      return [den.x + cos(a) * d, den.z + sin(a) * d * 0.9, range(0.5, 1.25), range(0, 6.28)];
    }).concat([[845.4, 98.8, 0.9, 1], [848, 97, 0.8, 2.5], [833, 101.6, 0.7, 0.5]]));
  });
  // Someone's broom, snapped in the silk, and someone's lantern, still burning.
  const wood = 0x4d331d, twig = 0x6d5230, broom = [tint(sweep(0, [[0, 0, -0.72, 0.017], [0.02, 0.01, -0.1, 0.018], [0, 0, 0.5, 0.017]], 8, 6)[0], wood)];
  broom.push(tint(sweep(0, [[0.05, -0.16, -0.72, 0.016], [0.02, -0.52, -0.85, 0.014], [0, -0.78, -0.95, 0.012]], 6, 6)[0], wood));
  seeded(5, () => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.02 + 0.004 * i; broom.push(tint(sweep(0, [[cos(a) * r * 0.4, sin(a) * r * 0.4, 0.46, 0.006], [cos(a) * r, sin(a) * r, 0.75, 0.005], [cos(a) * r * range(0.4, 1.1), sin(a) * r, range(0.95, 1.12), 0.002]], 4, 3)[0], twig)); } });
  const lost = new T.Mesh(mergeGeometries(broom.map(strip)), material);
  lost.position.set(858, height(858, 103.1) + 2.5, 103.1);
  lost.rotation.set(0.5, 0.6, 0.9);
  group.add(lost);
  const iron = 0x1d1b19, frame = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) frame.push(tint(new T.BoxGeometry(0.014, 0.24, 0.014).translate(x * 0.07, 0.14, z * 0.07), iron));
  frame.push(tint(new T.BoxGeometry(0.18, 0.025, 0.18).translate(0, 0.015, 0), iron), tint(new T.ConeGeometry(0.13, 0.09, 4).rotateY(PI / 4).translate(0, 0.305, 0), iron), tint(new T.TorusGeometry(0.06, 0.008, 5, 14).translate(0, 0.39, 0), iron));
  const lantern = new T.Mesh(mergeGeometries(frame.map(strip)), material);
  const at = [841.6, 102.35];
  lantern.position.set(at[0], height(...at) + 0.04, at[1]);
  lantern.rotation.set(0.24, 0.5, -0.3);
  const flame = new T.Mesh(new T.SphereGeometry(0.034, 8, 8).scale(1, 1.7, 1).translate(0, 0.13, 0), new T.MeshBasicMaterial({ color: 0xffb45a, fog: false }));
  lantern.add(flame);
  group.add(lantern);
  return lantern;
}
// ---- Things that watch --------------------------------------------------
function watchers(trees, group) {
  // Eight eyes catch the light between the trunks. Look straight at them and they go.
  const spots = seeded(8888, () => {
    const list = [];
    for (let i = 0; i < 900 && list.length < 130; i++) {
      const t = pick(trees), d = hypot(t.x - den.x, t.z - den.z);
      if (d > 72) continue;
      const a = range(0, 6.28), r = t.r + 0.35, x = t.x + cos(a) * r, z = t.z + sin(a) * r;
      if (fromDescent(x, z) < 3.4) continue;
      list.push([x, height(x, z) + (rand() < 0.6 ? range(0.5, 2) : range(3, 11)), z, rand()]);
    }
    return list;
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(spots.flatMap((s) => s.slice(0, 3)), 3));
  g.setAttribute("phase", new T.Float32BufferAttribute(spots.map((s) => s[3]), 1));
  const eyes = stare(g), { uniforms } = eyes.material;
  group.add(eyes);

  // Spiderlings pour along the path, always away from the lair.
  const legs = [], body = [];
  const tri = (a, b, c, wig) => { body.push(...a, ...b, ...c); legs.push(...wig); };
  const blob = (z, r, l) => {
    const P = [[r, 0.5, z], [0, 0.5 + r * 0.8, z], [-r, 0.5, z], [0, 0.5 - r * 0.7, z]], f = [0, 0.5, z + l], b = [0, 0.5, z - l];
    for (let i = 0; i < 4; i++) { const n = P[(i + 1) % 4]; tri(P[i], n, f, [0, 0, 0]); tri(n, P[i], b, [0, 0, 0]); }
  };
  blob(-0.3, 0.24, 0.36);
  blob(0.14, 0.15, 0.2);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = 0.24 - i * 0.1, a = 0.8 - i * 0.55, k = [s * 0.42, 0.86, z + a * 0.3], f = [s * 0.92, 0, z + a * 0.75], w = (i % 2 ? 1 : -1) * s;
    tri([s * 0.1, 0.5, z], [s * 0.1, 0.5, z + 0.06], k, [0, 0, w * 0.5]);
    tri(k, [k[0], k[1], k[2] + 0.05], f, [w * 0.5, w * 0.5, w]);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(body, 3));
  shape.setAttribute("wig", new T.Float32BufferAttribute(legs, 1));
  shape.computeVertexNormals();
  const COUNT = 190;
  const swarm = new T.InstancedMesh(shape, shaded(new T.MeshLambertMaterial({ color: 0x1b1613, side: T.DoubleSide }), "swarm", {
    head: "attribute float wig;\n", vertex: "transformed.z+=wig*.17*sin(time*31.+instanceMatrix[3].x*7.);transformed.y+=abs(wig)*.07*max(0.,cos(time*31.+instanceMatrix[3].x*7.)*sign(wig));", dark: 0.8 }), COUNT);
  swarm.frustumCulled = false;
  group.add(swarm);
  const small = seeded(3030, () => Array.from({ length: COUNT }, (_, i) => ({ u: rand(), lane: (rand() + rand() - 1) * 1.7, v: range(1.1, 2.1), size: range(0.09, 0.24), k: range(0, 99), dodge: 0 })));
  const pose = new T.Object3D();
  return (dt, p, power) => {
    const t = clock.value;
    uniforms.power.value = power * (0.75 + 0.25 * (1 - day.value));
    uniforms.scale.value = innerHeight / 700;
    // The column comes in waves, with long quiet gaps.
    const wave = smooth(sin(t * 0.13), -0.1, 0.35);
    swarm.visible = p.y < 60 && hypot(p.x - 838, p.z - 100) < 75;
    if (!swarm.visible) return;
    small.forEach((s, i) => {
      s.u += (dt * s.v * (0.75 + 0.5 * sin(t * 2 + s.k))) / 74;
      if (s.u > 1) s.u -= 1;
      const x = 868 - s.u * 74;
      let z = 100 + s.lane + 0.32 * sin(x * 0.7 + s.k) + s.dodge;
      const dx = x - p.x, dz = z - p.z, near = 1 - smooth(hypot(dx, dz), 0.7, 2.6);
      s.dodge += ((dz < 0 ? -1 : 1) * near * 2.4 - s.dodge * 0.6) * dt * 3;
      pose.position.set(x, height(x, z), z);
      const slope = Math.atan(height(x - 0.3, z) - height(x + 0.3, z)) / 0.6;
      pose.rotation.set(0, -PI / 2 + 0.2 * cos(x * 0.7 + s.k), 0, "YXZ");
      pose.rotateX(-slope * 0.5);
      const crowd = i / COUNT < 0.12 + 0.88 * wave ? 1 : 0;
      pose.scale.setScalar(s.size * crowd * smooth(s.u, 0, 0.04) * smooth(1 - s.u, 0, 0.06) + 0.0001);
      pose.updateMatrix();
      swarm.setMatrixAt(i, pose.matrix);
    });
    swarm.instanceMatrix.needsUpdate = true;
  };
}

// Ground mist, and the few threads of daylight that find a way through.
function air(group) {
  const wisp = paint(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    for (const [t, a] of [[0, 0.5], [0.4, 0.26], [0.75, 0.07], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const mist = seeded(515, () => Array.from({ length: 34 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisp, transparent: true, depthWrite: false, fog: false }));
    const a = range(0, 6.28), d = 46 * Math.sqrt(rand()), x = den.x + cos(a) * d - 6, z = den.z + sin(a) * d;
    s.userData = { x, z, k: range(0, 99) };
    s.scale.set(range(9, 18), range(1.6, 3.2), 1);
    s.position.set(x, height(x, z) + range(0.3, 1), z);
    s.renderOrder = 3;
    group.add(s);
    return s;
  }));
  const beam = paint(32, 256, (g) => {
    const a = g.createLinearGradient(0, 0, 32, 0);
    for (const [t, v] of [[0, 0], [0.5, 1], [1, 0]]) a.addColorStop(t, `rgba(255,255,255,${v})`);
    g.fillStyle = a; g.fillRect(0, 0, 32, 256);
    const b = g.createLinearGradient(0, 0, 0, 256);
    for (const [t, v] of [[0, 0], [0.2, 0.9], [0.75, 0.35], [1, 0]]) b.addColorStop(t, `rgba(0,0,0,${v})`);
    g.globalCompositeOperation = "destination-in"; g.fillStyle = b; g.fillRect(0, 0, 32, 256);
  });
  const rays = [[851, 91, 0.8], [874, 88, 1], [887, 92, 0.6], [836, 110, 0.7], [902, 116, 0.8]].map(([x, z, w], i) => {
    const holder = new T.Group(), mesh = new T.Mesh(new T.PlaneGeometry(w, 26), new T.MeshBasicMaterial({ map: beam, color: 0xb9cdc4, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }));
    holder.add(mesh);
    holder.position.set(x, height(x, z) + 12, z);
    group.add(holder);
    return { holder, mesh, i };
  });
  return (hour, weather, power) => {
    const t = clock.value, sun = ((hour - 6) * PI) / 12;
    for (const s of mist) {
      const { x, z, k } = s.userData;
      s.position.x = x + 3 * sin(t * 0.04 + k);
      s.position.z = z + 2.4 * cos(t * 0.033 + k * 2);
      const d = hypot(s.position.x - camera.position.x, s.position.z - camera.position.z);
      s.material.color.setRGB(0.05 + 0.2 * day.value, 0.065 + 0.235 * day.value, 0.07 + 0.215 * day.value);
      s.material.opacity = power * (0.5 + 0.16 * sin(t * 0.17 + k)) * smooth(d, 3, 11);
      s.visible = s.material.opacity > 0.01;
    }
    const strength = smooth(sin(sun), 0.15, 0.6) * (weather === "Clear" ? 1 : weather === "Mist" ? 0.4 : 0.1) * power;
    for (const { holder, mesh, i } of rays) {
      holder.visible = strength > 0.01;
      holder.rotation.y = Math.atan2(camera.position.x - holder.position.x, camera.position.z - holder.position.z);
      mesh.rotation.z = -cos(sun) * cos(holder.rotation.y) * 0.5 - 0.12;
      mesh.material.opacity = strength * (0.15 + 0.06 * sin(t * 0.19 + i * 2)) * smooth(hypot(camera.position.x - holder.position.x, camera.position.z - holder.position.z), 2, 8);
    }
  };
}

export function hollow() {
  const root = new T.Group(), inner = new T.Group();
  root.name = "Aragog hollow";
  scene.add(root);
  root.add(inner);
  // The trunks block the way from the start. The rest grows as you near.
  const trees = plant();
  let state, silk, watch, breath, lantern;
  async function load() {
    const pause = breathe, maps = { orb: orbCard() };
    await pause();
    maps.sheet = sheetCard();
    await pause();
    silk = spin(trees, inner, maps);
    await pause();
    await larder(trees, inner);
    await pause();
    lantern = remains(inner);
    await pause();
    watch = watchers(trees, inner);
    await pause();
    breath = air(inner);
    root.userData.ready = true;
  }
  return {
    root, trees,
    get lantern() { return lantern?.position; },
    update(dt, p) {
      const d = hypot(p.x - den.x, p.z - den.z);
      if (!state && (d < 480 || early("hollow"))) state = load().catch((e) => console.warn("Hollow", e)).then(() => finished("hollow"));
      root.visible = d < 760;
      inner.visible = d < 150;
      if (!breath || !root.visible) return;
      const power = gloom(p.x, p.y, p.z);
      if (inner.visible) {
        silk();
        watch(dt, p, power);
        breath(p.hour, p.weather, power);
      }
    },
  };
}
