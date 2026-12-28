// What grows and hides on the forest floor. Only the ground around the player is
// planted. Each patch comes from its own seed, so it is the same on every visit.
import { light } from "../light";
import * as T from "three";
import { scene, camera, clock, day, glowTexture } from "../kit";
import { height, noise, path, rand, range, seeded, pick } from "../land";
import { nearTree } from "./WorldPopulator";
import { sketch } from "./BogFloor";
import { shaded } from "./AncientTrees";
import { den, fromDescent } from "./HollowLand";
import { wood, glades, bog, canopy, shadeAt, smooth } from "./WoodLand";
import { scorched } from "./Lair";
import { cleared } from "./SanctuaryLand";
import { clearing } from "../refuges";
import { waterLevelAt } from "./layout";

// Open patches where rabbits feed. SmallGame.js fills this in.
export const lawns = [];
const { PI, sin, cos, hypot, floor } = Math;
const make = {
  fern: () => sketch((tri) => {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, c = pick([0x3f3a24, 0x4c3b25, 0x353720]);
      const l = range(0.35, 0.75), h = range(0.2, 0.5), x = cos(a), z = sin(a);
      for (let k = 1; k < 15; k++) {
        const t = k / 15, y = h * sin(t * 2.5), r = l * t, w = 0.16 * sin(t * 3) + 0.02;
        for (const s of [-1, 1]) tri([[x * r, y, z * r], [x * (r + 0.05), y - 0.005, z * (r + 0.05)], [x * (r + 0.05) - z * w * s, y - 0.06 - rand() * 0.04, z * (r + 0.05) + x * w * s]], c, [0.7, 0.9, 1.1], [t, t, t]);
      }
    }
  }),
  litter: () => sketch((tri) => {
    for (let i = 0; i < 30; i++) {
      const a = range(0, 6.28), r = Math.sqrt(rand()) * 0.75, x = cos(a) * r, z = sin(a) * r, b = range(0, 6.28), s = range(0.04, 0.09), y = range(0.012, 0.04);
      const p = (q, k) => [x + cos(b + q) * s * k, y + range(0, 0.025), z + sin(b + q) * s * k];
      const c = pick([0x3c2c1d, 0x4b3823, 0x2d251b, 0x54452c]);
      tri([p(0, 1.2), p(1.7, 0.5), p(3.14, 1)], c);
      tri([p(0, 1.2), p(3.14, 1), p(-1.7, 0.5)], c, [0.85, 0.85, 0.85]);
    }
  }),
  fungus: () => sketch((tri) => {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, r = range(0.03, 0.2), x = cos(a) * r, z = sin(a) * r, h = range(0.05, 0.16), w = h * range(0.3, 0.5);
      for (let k = 0; k < 6; k++) {
        const p = k * 1.047, q = p + 1.047, u = (b, s, y) => [x + cos(b) * s, y, z + sin(b) * s];
        tri([u(p, 0.008, 0), u(q, 0.008, h), u(q, 0.008, 0)], 0x9a9484, [0.5, 1, 0.5]);
        tri([[x, h * 1.22, z], u(q, w, h * 0.92), u(p, w, h * 0.92)], 0x9d9786, [1.1, 0.75, 0.75]);
      }
    }
  }),
  // Bramble canes arch over and root again.
  thorn: () => sketch((tri) => {
    for (let i = 0; i < 7; i++) {
      const a = range(0, 6.28), l = range(1.2, 2.8), h = range(0.7, 1.7), c = pick([0x2c211c, 0x37271f, 0x2b2a1d]), x0 = range(-0.5, 0.5), z0 = range(-0.5, 0.5);
      let last;
      for (let k = 0; k <= 9; k++) {
        const t = k / 9, x = x0 + cos(a + 0.4 * t) * l * t, z = z0 + sin(a + 0.4 * t) * l * t, y = h * sin(t * PI) - 0.04, w = 0.022 * (1 - t * 0.6);
        const ring = [[x - sin(a) * w, y, z + cos(a) * w], [x + sin(a) * w, y, z - cos(a) * w], [x, y + w * 1.7, z]];
        if (last) {
          for (let j = 0; j < 3; j++) { const m = (j + 1) % 3; tri([last[j], ring[j], ring[m]], c); tri([last[j], ring[m], last[m]], c); }
          const s = k % 2 ? 1 : -1;
          tri([[x, y, z], [x + cos(a) * 0.03, y + 0.01, z + sin(a) * 0.03], [x - sin(a) * 0.07 * s, y + 0.05, z + cos(a) * 0.07 * s]], 0x4a3528);
        }
        last = ring;
      }
    }
  }),
};

// Many small eyes catch the light between the trunks. Look straight at them and they go.
export function stare(g) {
  const uniforms = { clock, power: { value: 0 }, scale: { value: 1 } };
  const eyes = new T.Points(g, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float phase;uniform float clock,scale;varying float on;varying float tilt;
      void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
      float d=-v.z,slow=sin(clock*(.11+phase*.13)+phase*61.);
      float blink=1.-smoothstep(.985,.995,sin(clock*(1.1+phase)+phase*40.));
      float stare=smoothstep(.1,.3,length(gl_Position.xy/gl_Position.w));
      on=smoothstep(.1,.35,slow)*blink*stare*smoothstep(8.,14.,d)*exp(-d*d*.0006);
      tilt=(phase-.5)*.7;gl_PointSize=scale*(400.+260.*fract(phase*7.))/d;}`,
    fragmentShader: `uniform float power;varying float on;varying float tilt;
      float eye(vec2 p,vec2 c,float r){float d=length(p-c);return 1.-smoothstep(r*.45,r,d)+.22*(1.-smoothstep(0.,r*3.2,d));}
      void main(){vec2 p=(gl_PointCoord-.5)*2.;p=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;p.x=abs(p.x);
      // Two great eyes in front, and the small ones crowded over them.
      float e=eye(p,vec2(.17,.16),.17)+.8*eye(p,vec2(.45,.04),.085)+.7*eye(p,vec2(.15,-.17),.07)+.6*eye(p,vec2(.36,-.24),.06);
      gl_FragColor=vec4(vec3(1.,.36,.1),e*on*power);
      #include <colorspace_fragment>
      }`,
  }));
  eyes.frustumCulled = false;
  return eyes;
}

const SIZE = 14, REACH = 46;
const ROOM = { litter: 2600, fern: 1100, fungus: 420, thorn: 620 };
const SIGHT = { litter: 27, fern: 44, fungus: 24, thorn: 60 };
export function thicket(patches = []) {
  const material = shaded(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), "floor", { dark: 0.8 });
  material.userData.season = "under";
  const root = new T.Group(), cells = new Map(), pose = new T.Object3D(), tone = new T.Color();
  root.name = "Thicket";
  scene.add(root);
  const pools = Object.fromEntries(Object.entries(make).map(([kind, build]) => {
    const mesh = new T.InstancedMesh(seeded(kind.length * 77, build), material, ROOM[kind]);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(ROOM[kind] * 3), 3);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    root.add(mesh);
    return [kind, mesh];
  }));
  function plant(i, j) {
    // Leave the magic plants room to be seen.
    const kept = patches.filter((q) => hypot(q.x - (i + 0.5) * SIZE, q.z - (j + 0.5) * SIZE) < SIZE + 5);
    const lists = { litter: [], fern: [], fungus: [], thorn: [], eyes: [] };
    const put = (kind, x, z, s, v = range(0.75, 1.15), tall = 1) => {
      const e = 0.4;
      pose.position.set(x, height(x, z) - 0.01, z);
      pose.rotation.set(-Math.atan((height(x, z + e) - height(x, z - e)) / (2 * e)), 0, Math.atan((height(x + e, z) - height(x - e, z)) / (2 * e)));
      pose.rotateY(range(0, 6.28));
      pose.scale.set(s, s * tall, s);
      pose.updateMatrix();
      lists[kind].push([pose.matrix.clone(), v]);
    };
    seeded((i * 7919 + j * 104729 + 977) >>> 0, () => {
      for (let n = 0; n < 116; n++) {
        const x = (i + rand()) * SIZE, z = (j + rand()) * SIZE, q = rand(), keep = rand();
        const w = wood(x, z), fen = bog(x, z), light = glades(x, z), d = hypot(x - den.x, z - den.z);
        if (keep > w * (1 - fen) * (1 - 0.6 * light) || cleared(x, z) || scorched(x, z, 1) || lawns.some((l) => (l.x - x) ** 2 + (l.z - z) ** 2 < 20)) continue;
        if (height(x, z) < waterLevelAt(x, z) + 0.12) continue;
        const way = d < 90 ? fromDescent(x, z) : path(x, z), clump = noise(x * 0.13, z * 0.13) * 0.5 + 0.5;
        if (nearTree(x, z, (t, k) => k < (t.r * 0.95) ** 2)) continue;
        if (q < 0.42) { put("litter", x, z, range(0.9, 1.8)); continue; }
        if (way < 1.8 || clearing(x, z)) continue;
        if (q < 0.7) { if (clump > 0.36 && (d > 11)) put("fern", x, z, range(0.9, 1.6) * (0.8 + 0.3 * clump)); }
        else if (q < 0.78) { if (nearTree(x, z, (t, k) => k < (t.r + 1.5) ** 2)) put("fungus", x, z, range(0.8, 2.1)); }
        else if (!kept.some((c) => hypot(c.x - x, c.z - z) < 5.5) && way > 3.4 && d > 24 && (clump > 0.66 || q > 0.985)) put("thorn", x, z, range(0.8, 1.7));
        // Something looks out from beside a trunk, low down or up in the boughs.
        if (n < 34 && lists.eyes.length < 1 && canopy(x, z) > 0.5 && d > 84 && way > 5 && nearTree(x, z, (t, k) => t.type !== "charm" && k < (t.r + 0.9) ** 2))
          lists.eyes.push([x, height(x, z) + (rand() < 0.65 ? range(0.4, 1.7) : range(3, 9)), z, rand()]);
      }
    });
    return lists;
  }
  const EYES = 48, g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(EYES * 3), 3));
  g.setAttribute("phase", new T.BufferAttribute(new Float32Array(EYES), 1));
  const eyes = stare(g);
  root.add(eyes);

  // Mist lies in a wide ring that moves with the player, a wisp at a time.
  const SPAN = 74, puff = glowTexture();
  const wisps = seeded(5151, () => Array.from({ length: 22 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, fog: false }));
    s.scale.set(range(14, 26), range(3, 6), 1);
    s.renderOrder = 3;
    s.userData = { x: range(0, SPAN), z: range(0, SPAN), k: range(0, 99), up: range(0.4, 1.3) };
    root.add(s);
    return s;
  }));
  function mist(p, power) {
    const t = clock.value, c = camera.position, wrap = (a, b) => b + ((((a - b) % SPAN) + SPAN * 1.5) % SPAN) - SPAN / 2;
    for (const s of wisps) {
      const { x, z, k, up } = s.userData, u = wrap(x + t * 0.22 + 3 * sin(t * 0.04 + k), c.x), v = wrap(z + 3 * cos(t * 0.03 + k), c.z);
      const d = hypot(u - c.x, v - c.z), pit = hypot(u - den.x, v - den.z) < 60 ? 0 : 1;
      s.position.set(u, height(u, v) + up, v);
      s.material.color.setRGB(0.045 + 0.2 * day.value, 0.06 + 0.24 * day.value, 0.065 + 0.225 * day.value);
      s.material.opacity = pit * power * canopy(u, v) * (0.4 + 0.14 * sin(t * 0.17 + k)) * smooth(4, 13, d) * smooth(SPAN / 2, SPAN / 2 - 10, d);
      s.visible = s.material.opacity > 0.01;
    }
  }
  let at = "", due = true;
  return {
    root, cells,
    update(p) {
      const c = camera.position, power = shadeAt(c.x, c.y, c.z), high = light ? 14 : 45;
      root.visible = wood(c.x, c.z) + wood(c.x + 40, c.z) + wood(c.x - 40, c.z) + wood(c.x, c.z + 40) + wood(c.x, c.z - 40) > 0 && c.y < height(c.x, c.z) + high;
      if (!root.visible) return;
      eyes.material.uniforms.power.value = power * (0.75 + 0.25 * (1 - day.value));
      eyes.material.uniforms.scale.value = innerHeight / 700;
      mist(p, power);
      const u = floor(c.x / SIZE), v = floor(c.z / SIZE), span = Math.ceil(REACH / SIZE), around = [];
      if (at !== u + ":" + v) { at = u + ":" + v; due = true; }
      if (!due) return;
      for (let i = u - span; i <= u + span; i++) for (let j = v - span; j <= v + span; j++)
        around.push([hypot((i + 0.5) * SIZE - c.x, (j + 0.5) * SIZE - c.z), i, j]);
      around.sort((a, b) => a[0] - b[0]);
      let sown = 0;
      due = false;
      for (const [, i, j] of around) {
        if (cells.has(i + ":" + j)) continue;
        // A few patches each frame, nearest first.
        if (sown++ >= 3) { due = true; break; }
        cells.set(i + ":" + j, plant(i, j));
      }
      if (cells.size > 420) for (const key of cells.keys()) {
        const [i, j] = key.split(":").map(Number);
        if (Math.max(Math.abs(i - u), Math.abs(j - v)) > span + 2) cells.delete(key);
      }
      let seen = 0;
      for (const m of Object.values(pools)) m.count = 0;
      for (const [d, i, j] of around) {
        const cell = cells.get(i + ":" + j);
        if (!cell) continue;
        for (const [kind, m] of Object.entries(pools)) {
          if (d > SIGHT[kind] * (light ? 0.7 : 1) + SIZE * 0.7) continue;
          for (const [matrix, tint] of cell[kind]) {
            if (m.count >= ROOM[kind]) break;
            m.setMatrixAt(m.count, matrix);
            m.setColorAt(m.count++, tone.setScalar(tint));
          }
        }
        for (const [x, y, z, phase] of cell.eyes) if (seen < EYES) {
          g.attributes.position.setXYZ(seen, x, y, z);
          g.attributes.phase.setX(seen++, phase);
        }
      }
      for (const m of Object.values(pools)) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      g.setDrawRange(0, seen);
      g.attributes.position.needsUpdate = g.attributes.phase.needsUpdate = true;
    },
  };
}
