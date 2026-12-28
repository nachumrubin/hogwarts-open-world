// Magic that grows wild in the Forbidden Forest: moonflowers, crystal seams and
// giant mushrooms off the path, and rune gates where a trail enters a special
// place. All of it glows faintly by day, more by night, and wakes as you come near.
import { breathe, early, finished } from "../quiet";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { simplified } from "../simplify";
import { camera, clock, day, glowTexture, scene } from "../kit";
import { height, path, rand, range, seeded, pick } from "../land";
import { clearing } from "../refuges";
import { nearTree, register, reserved } from "./WorldPopulator";
import { shaded } from "./AncientTrees";
import { cleared } from "./SanctuaryLand";
import { den } from "./HollowLand";
import { streamX, trails, waterLevelAt } from "./layout";
import { bog, bounds, glades, moor, wood } from "./WoodLand";

const { PI, sin, cos, hypot, abs, max, min, floor, atan2, exp } = Math;
const files = import.meta.glob("../assets/charms/*.glb", { eager: true, query: "?url", import: "default" });
const file = (name) => files[`../assets/charms/${name}.glb`];
const COLOR = { bloom: 0xc4e6ea, crystal: 0x9a8fd8, cap: 0x7fc4c8 };

// ---- Where things are ---------------------------------------------------
const wild = trails.slice(3);
// Visit a point every metre along the trails.
function stroll(visit) {
  for (const trail of wild) {
    let s = 0;
    for (let i = 1; i < trail.length; i++) {
      const [x, z] = trail[i - 1], [u, v] = trail[i], l = hypot(u - x, v - z), a = (u - x) / l, b = (v - z) / l;
      for (let k = 0; k < l; k++) visit(x + a * k, z + b * k, a, b, s++, trail);
    }
  }
}
const GATE = 4.6; // Metres per unit of the model, which is two units wide.
// A gate stands where a trail crosses into the forest or changes country.
export function gates() {
  const borders = [["wood", wood, 0.6, 3], ["glades", glades, 0.5, 2], ["bog", bog, 0.22, 2], ["moor", moor, 0.4, 1]], found = [];
  for (const [name, mask, level, most] of borders) {
    const spots = [];
    let last, before;
    stroll((x, z, a, b, s, trail) => {
      const now = mask(x, z) > level;
      if (trail === last && now !== before) spots.push([x, z, a, b]);
      last = trail;
      before = now;
    });
    let n = 0;
    for (const [x, z, a, b] of spots) {
      let best;
      for (let k = -16; k <= 16; k++) {
        const u = x + a * k, v = z + b * k, h = height(u, v);
        let cost = abs(k) * 0.02;
        for (const w of [-4, -2.8, 2.8, 4]) for (const d of [-1, 1]) cost += abs(height(u - b * w + a * d, v + a * w + b * d) - h) * 0.4;
        if (path(u, v) > 1 || abs(u - streamX(v)) < 14 || h < waterLevelAt(u, v) + 0.15 || clearing(u, v)) continue;
        if (nearTree(u, v, (t, q) => t.type !== "ancient" && q < (t.r + 4.5) ** 2)) cost += 2;
        if (!best || cost < best.cost) best = { cost, x: u, z: v, turn: atan2(a, b), name };
      }
      if (!best || best.cost > 3.4 || n >= most || found.some((g) => hypot(g.x - best.x, g.z - best.z) < 70)) continue;
      found.push(best);
      n++;
    }
  }
  for (const g of found) {
    const c = cos(g.turn), s = sin(g.turn);
    g.legs = [-1, 1].map((k) => [g.x + c * 2.85 * k, g.z - s * 2.85 * k]);
    g.y = min(...g.legs.map(([x, z]) => height(x, z)), height(g.x, g.z)) - 0.5;
    for (const [x, z] of g.legs) register({ x, z, r: 1.05, y: g.y, h: 5.5, type: "charm" });
  }
  return found;
}
function sow(gate) {
  return seeded(60606, () => {
    const patches = [];
    const free = (x, z) => wood(x, z) > 0.6 && bog(x, z) < 0.25 && !cleared(x, z) && !clearing(x, z) && !reserved(x, z) &&
      hypot(x - den.x, z - den.z) > 94 && height(x, z) > waterLevelAt(x, z) + 0.4 && !gate.some((g) => hypot(g.x - x, g.z - z) < 13);
    const steep = (x, z) => hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) / 4;
    const sprout = (x, z) => {
      const slope = steep(x, z), roll = rand();
      if (slope > 0.9) return;
      const kind = slope > 0.36 ? "crystal" : roll < 0.42 + 0.35 * glades(x, z) ? "bloom" : roll < 0.8 ? "cap" : "crystal";
      const members = [], add = (kind, s, reach) => {
        for (let i = 0; i < 9; i++) {
          const a = range(0, 2 * PI), r = members.length ? range(0.35, 1) * reach : 0, u = x + cos(a) * r, v = z + sin(a) * r, w = 0.42 * s;
          if (path(u, v) < 1.9 + w || height(u, v) < waterLevelAt(u, v) + 0.3) continue;
          if (nearTree(u, v, (t, q) => q < (t.r * 0.9 + w) ** 2) || members.some((m) => hypot(m.x - u, m.z - v) < (m.s + s) * 0.36)) continue;
          const y = min(height(u, v), height(u + w, v), height(u - w, v), height(u, v + w), height(u, v - w)) - 0.05 * s;
          members.push({ kind, x: u, y, z: v, s, turn: range(0, 2 * PI), lean: range(-0.12, 0.12), wide: range(0.88, 1.12) });
          return;
        }
      };
      if (kind === "bloom") {
        add("bloom", range(1.1, 1.75), 0);
        for (let i = floor(range(1, 6)); i--;) add("bloom", range(0.5, 1.1), 2.7);
      } else if (kind === "cap") {
        add("cap", range(0.9, 1.9), 0);
        for (let i = floor(range(2, 6)); i--;) add("cap", range(0.28, 0.8), 2.6);
      } else {
        add("crystal", range(1, 2.3), 0);
        for (let i = floor(range(1, 4)); i--;) add("crystal", range(0.4, 0.95), 2.4);
        for (let i = floor(range(1, 4)); i--;) add("spire", range(0.5, 1.5), 2.9);
      }
      if (!members.length) return;
      for (const m of members) if (m.kind !== "bloom" && m.s > 0.7) register({ x: m.x, z: m.z, r: 0.34 * m.s, y: m.y, h: m.s * 0.9, type: "charm" });
      patches.push({ kind, members, x, z, y: height(x, z), size: members[0].s });
    };
    // Some show between the trunks from the trail. The rest reward leaving it.
    let next = 20;
    stroll((x, z, a, b, s, trail) => {
      if (s === 0) next = 20;
      if (s < next) return;
      const side = pick([-1, 1]), off = range(4.5, 13), u = x - b * off * side, v = z + a * off * side;
      if (!free(u, v) || patches.some((q) => hypot(q.x - u, q.z - v) < 34)) return;
      sprout(u, v);
      next = s + range(34, 72);
    });
    for (let i = 0; i < 900; i++) {
      const x = range(bounds.left, bounds.right), z = range(bounds.top, bounds.bottom);
      if (free(x, z) && !patches.some((q) => hypot(q.x - x, q.z - z) < 58)) sprout(x, z);
    }
    return patches;
  });
}

// ---- Models -------------------------------------------------------------
// Copy the triangles whose middle passes the test, stood on the ground, one unit tall.
function cut(source, test, fit = true) {
  const { position, normal, uv } = source.attributes, from = source.index, slot = new Map(), pos = [], nor = [], map = [], index = [];
  for (let i = 0; i < from.count; i += 3) {
    const v = [0, 1, 2].map((k) => from.getX(i + k));
    if (!test((position.getX(v[0]) + position.getX(v[1]) + position.getX(v[2])) / 3)) continue;
    for (const k of v) {
      if (!slot.has(k)) {
        slot.set(k, slot.size);
        pos.push(position.getX(k), position.getY(k), position.getZ(k));
        nor.push(normal.getX(k), normal.getY(k), normal.getZ(k));
        map.push(uv.getX(k), uv.getY(k));
      }
      index.push(slot.get(k));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(map, 2));
  g.setIndex(index);
  g.computeBoundingBox();
  const { min: a, max: b } = g.boundingBox;
  g.translate(fit ? -(a.x + b.x) / 2 : 0, -a.y, fit ? -(a.z + b.z) / 2 : 0);
  if (fit) g.scale(...Array(3).fill(1 / (b.y - a.y)));
  return g;
}
// Lighter copies share the vertices and carry their own, shorter, index.
async function lighter(g, triangles) {
  if (g.index.count <= triangles * 3) return g;
  const n = g.attributes.position.count, near = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) near.set([g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i), g.attributes.uv.getX(i), g.attributes.uv.getY(i)], i * 5);
  const index = await simplified(Uint32Array.from(g.index.array), g.attributes.position.array, 3, near, 5,
    [0.02, 0.02, 0.02, 0.05, 0.05], null, triangles * 3, 100, ["Permissive"]);
  const out = new T.BufferGeometry();
  for (const k of ["position", "normal", "uv"]) out.setAttribute(k, g.attributes[k]);
  out.setIndex(new T.BufferAttribute(index, 1));
  return out;
}
const flare = { value: 0 };
// `tone` settles the painted colours into the forest. `lit` picks what glows.
function charmed(source, key, tone, lit, vertex = "") {
  const runes = source.emissiveMap;
  const m = shaded(new T.MeshLambertMaterial({ map: source.map, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: runes ?? source.map }), "charm " + key, {
    vertex, dark: 0.9, uniforms: (s) => { s.uniforms.flare = flare; }, fragmentHead: "uniform float time,flare;\n",
    fragment: `vec3 raw=diffuseColor.rgb;
      float lum=max(raw.r,max(raw.g,raw.b));
      float violet=smoothstep(.0,.1,min(raw.r,raw.b)-raw.g);
      ${tone}` });
  const inner = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    inner(s);
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `
      float wake=1.-smoothstep(3.,17.,distance(hp,cameraPosition));
      float breath=.86+.14*sin(time*1.1+hp.x*.7+hp.z*.9);
      float power=mix(1.,.42,daylight)*(.5+.5*wake)*breath;
      ${lit}`);
  };
  return m;
}
const GLOW = "totalEmissiveRadiance=";
export function witchflora() {
  const gate = gates(), patches = sow(gate), root = new T.Group();
  root.name = "Witchflora";
  scene.add(root);
  let loading, pools, arches;
  async function load() {
    const loader = new GLTFLoader(new T.LoadingManager());
    const skin = async (name) => {
      const { scene: model } = await loader.loadAsync(file(name));
      return model.getObjectByProperty("isMesh", true);
    };
    const [flower, trio, arch] = await Promise.all([skin("frostbloom"), skin("crystals"), skin("runegate")]);
    const pause = breathe;
    await pause();
    const sway = `#ifdef USE_INSTANCING
      float nod=time*.7+instanceMatrix[3].x+instanceMatrix[3].z;
      transformed.xz+=position.y*position.y*.035*vec2(sin(nod),cos(nod*.8));
      #endif
`;
    const build = {
      bloom: [() => cut(flower.geometry, () => true), charmed(flower.material, "bloom", "diffuseColor.rgb*=vec3(.72,.76,.8);",
        GLOW + "raw*raw*vec3(.55,.95,1.1)*smoothstep(.38,.8,lum)*power*1.15;", sway)],
      crystal: [() => cut(trio.geometry, (x) => x < -0.18), charmed(trio.material, "crystal", "diffuseColor.rgb=mix(raw,vec3(dot(raw,vec3(.3,.5,.2))),.42)*.62;",
        GLOW + "mix(raw,vec3(dot(raw,vec3(.3,.5,.2))),.3)*raw.b*mix(vec3(.6,.6,.8),vec3(.8,1.15,1.05),smoothstep(.15,.55,raw.g))*smoothstep(.3,.9,lum)*power;")],
      spire: [() => cut(trio.geometry, (x) => x > -0.18 && x < 0.15), charmed(trio.material, "spire", "diffuseColor.rgb=mix(raw,lum*vec3(.36,.34,.38),.8);",
        GLOW + "raw*raw*vec3(.5,.3,.8)*smoothstep(.35,.9,lum)*power*.35;")],
      cap: [() => cut(trio.geometry, (x) => x > 0.15), charmed(trio.material, "cap", "diffuseColor.rgb=mix(mix(raw,vec3(dot(raw,vec3(.2,.6,.2))),.45)*vec3(.66,.66,.56),lum*vec3(.34,.32,.27),violet);",
        GLOW + "mix(raw,vec3(dot(raw,vec3(.2,.6,.2))),.35)*raw.g*vec3(.55,.95,.85)*smoothstep(.45,.95,lum)*(1.-violet)*power*.8;")],
    };
    const made = {};
    for (const [kind, [carved, material]] of Object.entries(build)) {
      const shape = carved();
      await pause();
      const cuts = [];
      for (const [n] of [[1e6], [1500], [380]]) { cuts.push(await lighter(shape, n)); await pause(); }
      made[kind] = [[1e6, 90], [1500, 120], [380, 260]].map(([, room], level) => {
        const mesh = new T.InstancedMesh(cuts[level], material, room);
        mesh.frustumCulled = false;
        mesh.castShadow = level < 1;
        mesh.receiveShadow = true;
        mesh.count = 0;
        root.add(mesh);
        return mesh;
      });
      await pause();
    }
    const whole = cut(arch.geometry, () => true, false);
    whole.scale(GATE, GATE, GATE);
    const stone = charmed(arch.material, "gate", "diffuseColor.rgb=mix(raw,vec3(dot(raw,vec3(.3,.55,.15))),.3)*.62;",
      `vec3 rune=texture2D(emissiveMap,vEmissiveMapUv).rgb;
      ${GLOW}rune*(1.-smoothstep(.62,.85,rune.b))*vec3(1.,.68,.32)*(power*3.4+flare*5.*wake)+raw*raw*smoothstep(.55,.95,lum)*vec3(.6,.7,1.)*power*.55;`);
    await pause();
    const light = await lighter(whole, 3200);
    await pause();
    arches = [[1e6, 0, 42], [3200, 42, 260]].map(([triangles, from, to]) => {
      const g = triangles > 1e5 ? whole : light;
      return gate.map((q) => {
        const mesh = new T.Mesh(g, stone);
        mesh.position.set(q.x, q.y, q.z);
        mesh.rotation.y = q.turn;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData = { from, to };
        root.add(mesh);
        return mesh;
      });
    }).flat();
    const pose = new T.Object3D();
    for (const q of patches) for (const m of q.members) {
      pose.position.set(m.x, m.y, m.z);
      pose.rotation.set(m.lean, m.turn, m.lean * 0.7, "YXZ");
      pose.scale.set(m.s * m.wide, m.s, m.s * m.wide);
      pose.updateMatrix();
      m.matrix = pose.matrix.clone();
    }
    pools = made;
  }

  // One real light follows the nearest patch. Motes rise from the nearest few.
  const lamp = new T.PointLight(0xffffff, 0, 10, 1.6);
  scene.add(lamp);
  const EACH = 22, NEAR = 3, g = new T.BufferGeometry(), motes = seeded(808, () => Array.from({ length: EACH * NEAR }, () => [range(0, 2 * PI), rand(), rand(), range(0.5, 1.3)]));
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(EACH * NEAR * 3), 3));
  g.setAttribute("color", new T.BufferAttribute(new Float32Array(EACH * NEAR * 3), 3));
  const dust = new T.Points(g, new T.PointsMaterial({ map: glowTexture(), size: 0.09, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  dust.frustumCulled = false;
  root.add(dust);
  const halos = Array.from({ length: 10 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    root.add(s);
    return s;
  });
  const last = new T.Vector3(1e9, 0, 0), tone = new T.Color(), close = [];
  let lit = null, power = 0, inside = null;
  return {
    gate, patches, root, calls: [],
    get ready() { return !!pools; },
    update(dt, p) {
      const c = camera.position, t = clock.value;
      if (last.distanceToSquared(c) > 1 || (pools && !last.ready) || (!loading && early("flora"))) {
        last.copy(c);
        last.ready = !!pools;
        close.length = 0;
        for (const q of patches) {
          const d = hypot(q.x - c.x, q.y - c.y, q.z - c.z);
          if (d < 100) close.push([d, q]);
        }
        close.sort((a, b) => a[0] - b[0]);
        if (!loading && (close.length || gate.some((q) => hypot(q.x - c.x, q.z - c.z) < 260) || early("flora")))
          loading = load().catch((e) => console.warn("Witchflora", e)).then(() => finished("flora"));
        if (pools) {
          for (const list of Object.values(pools)) for (const m of list) m.count = 0;
          for (const [d, q] of close) for (const m of q.members) {
            const far = d / (0.5 + 0.5 * m.s), mesh = pools[m.kind][far < 13 ? 0 : far < 34 ? 1 : 2];
            if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, m.matrix);
          }
          for (const list of Object.values(pools)) for (const m of list) {
            m.visible = m.count > 0;
            m.instanceMatrix.needsUpdate = true;
          }
          for (const m of arches) {
            const d = m.position.distanceTo(c);
            m.visible = d >= m.userData.from && d < m.userData.to;
          }
        }
      }
      flare.value *= exp(-dt * 0.8);
      const through = gate.find((q) => hypot(q.x - p.x, q.z - p.z) < 1.9 && abs(p.y - q.y) < 6);
      if (through && through !== inside && pools) {
        flare.value = 1;
        this.calls.push({ kind: "chime", x: through.x, y: through.y + 4, z: through.z });
      }
      inside = through ?? null;
      const night = 1 - 0.6 * day.value, first = close[0]?.[0] < 24 ? close[0][1] : null;
      // Fade before moving on, so the light never jumps.
      if (lit !== first) { power -= dt * 1.6; if (power <= 0) { power = 0; lit = first; } }
      else if (lit) power = min(1, power + dt * 1.2);
      lamp.intensity = pools && lit ? power * night * (5 + 3 * lit.size) * (0.9 + 0.1 * sin(t * 1.1)) : 0;
      if (lit) { lamp.position.set(lit.x, lit.y + 0.7 + 0.5 * lit.size, lit.z); lamp.color.set(COLOR[lit.kind]); }
      halos.forEach((s, i) => {
        const q = close[i];
        s.visible = !!(pools && q && q[0] < 62);
        if (!s.visible) return;
        s.position.set(q[1].x, q[1].y + 0.6 * q[1].size, q[1].z);
        s.scale.setScalar(2.6 + 2.6 * q[1].size);
        s.material.color.set(COLOR[q[1].kind]);
        s.material.opacity = 0.11 * night * (1 - q[0] / 62) * (0.85 + 0.15 * sin(t * 1.1 + i));
      });
      dust.visible = !!pools && close[0]?.[0] < 30;
      if (!dust.visible) return;
      motes.forEach(([a, r, k, v], i) => {
        const q = close[floor(i / EACH)]?.[1];
        if (!q) return g.attributes.color.setXYZ(i, 0, 0, 0);
        const life = (t * 0.07 * v + k) % 1, w = (0.4 + 2.4 * r) + 0.3 * sin(t * 0.5 + a);
        g.attributes.position.setXYZ(i, q.x + cos(a + t * 0.05) * w, q.y + 0.1 + life * 2.6, q.z + sin(a + t * 0.05) * w);
        tone.set(COLOR[q.kind]).multiplyScalar(night * 0.9 * sin(life * PI) * (0.6 + 0.4 * sin(t * 3 + a * 9)));
        g.attributes.color.setXYZ(i, tone.r, tone.g, tone.b);
      });
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
    },
  };
}
