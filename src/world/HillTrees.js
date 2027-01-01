// The trees of the open hills. Near the player each is a real model; the rest are three crossed
// pictures, taken of those same models by tools/hillcards.mjs, and cost next to nothing.
//
// A tree's tint also says which model it is: blue carries 2 x (0, 1, 2), and 6 more if the tree
// has a model to take over from its pictures. Both materials take their colours from the season.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { artPath, camera, clock, detail, scene } from "../kit";
import { light } from "../light";
import { read } from "../creatures";
import { breathe, early, finished } from "../quiet";

const { hypot, floor, max } = Math;
const LEAFY = ["oak2", "lime", "birch"], NEEDLED = ["spruce", "fir", "scots"];
// How much of the picture lies above the ground, in heights of the tree.
const WINDOW = 1.03, FOOT = 0.03, CELL = 30;
export const WIDE = { leafy: 0.96, needled: 0.6 };

const eye = { value: new T.Vector3(0, 1e6, 0) }, reach = { value: 0 };
const loader = new T.TextureLoader();

// ---- Far off
const pick = `float kind_=floor(instanceColor.b*.5+.01),twin_=step(2.5,kind_);kind_-=3.*twin_;`;
export function pictures(needled) {
  const map = loader.load(artPath("hill/" + (needled ? "needled" : "leafy")));
  map.anisotropy = light ? 2 : 4;
  const m = new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: 0.3 });
  m.userData.season = needled ? "needle" : "leaf";
  m.userData.photographed = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.eye = eye; s.uniforms.reach = reach; s.uniforms.time = clock;
    s.vertexShader = "uniform vec3 eye;uniform float reach,time;flat varying float wood_;\n" + s.vertexShader
      .replace("#include <uv_vertex>", `#include <uv_vertex>\n${pick}wood_=kind_;vMapUv.x=(clamp(uv.x,.004,.996)+kind_)/3.;`)
      .replace("#include <color_vertex>", "#include <color_vertex>\nvColor.b-=2.*(kind_+3.*twin_);")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed.x+=sin(instanceMatrix[3].x+time*1.4+2.*uv.y)*uv.y*.004;
        // Mirrored in the lake (seen from below it) the picture is enough.
        if(twin_>.5&&cameraPosition.y>0.&&distance((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz,eye)<reach)transformed*=0.;`);
    s.fragmentShader = "flat varying float wood_;\n" + s.fragmentShader.replace("#include <normal_fragment_maps>",
      "normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.76));");
  };
  m.customProgramCacheKey = () => "hill picture " + needled;
  // Their shadow is that of the tree they show, and of the model that takes their place.
  m.userData.shade = (d) => {
    d.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
        #ifdef USE_INSTANCING_COLOR
        ${pick}vMapUv.x=(clamp(uv.x,.004,.996)+kind_)/3.;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "vec4 c_=texture2D(map,vMapUv);diffuseColor.a=max(c_.b,c_.g);");
    };
    d.customProgramCacheKey = () => "hill shade";
  };
  return m;
}

// ---- Close by
const all = [], cells = new Map(), tone = new T.Color();
// Remembers a tree, and says what its tint has to be.
export function hill(tree, h, pine, birch, angle, tint) {
  // Chosen by where it stands, without disturbing the world's own sequence of chances.
  const luck = Math.abs(Math.sin(tree.x * 12.9898 + tree.z * 78.233) * 43758.5453) % 1;
  const kind = birch ? 2 : pine ? (luck < 0.45 ? 0 : luck < 0.75 ? 1 : 2) : luck < 0.45 ? 0 : luck < 0.82 ? 1 : 2;
  const t = { tree, h, angle, name: (pine ? NEEDLED : LEAFY)[kind], tint: new T.Color(tint) };
  all.push(t);
  const key = floor(tree.x / CELL) * 1000 + floor(tree.z / CELL);
  if (!cells.has(key)) cells.set(key, []);
  cells.get(key).push(t);
  const c = t.tint.clone(); c.b += 2 * (kind + 3);
  return c;
}
// The same variety for trees that are never seen from close by.
export const oneOf = (tint, x, z) => { const c = new T.Color(tint); c.b += 2 * floor((Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) * 2.4); return c; };
const ROOM = light ? 40 : 90;
export function hillTrees() {
  const root = new T.Group(), pose = new T.Object3D(), pools = [], close = [];
  const frustum = new T.Frustum(), ball = new T.Sphere(), view = new T.Matrix4();
  const last = { at: new T.Vector3(1e9, 0, 0), turn: new T.Quaternion(), ready: false };
  let loading, sets;
  root.name = "Hill trees";
  scene.add(root);
  async function load() {
    const gltf = await new GLTFLoader(new T.LoadingManager()).parseAsync(await read("hilltrees.glb.gz"), "");
    const facts = gltf.parser.json.extras.trees, made = {};
    const pictures = {}; gltf.scene.traverse((o) => { if (o.isMesh) pictures[o.material.name] = o.material; });
    for (const m of Object.values(pictures)) for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = light ? 2 : 4;
    const sway = `attribute vec4 leafy;varying vec4 vLeafy;uniform float time;\n`;
    const dress = (m, key, moved) => {
      m.onBeforeCompile = (s) => {
        s.uniforms.time = clock;
        s.vertexShader = sway + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          vLeafy=leafy;
          #ifdef USE_INSTANCING
          float beat_=time*.9+instanceMatrix[3].x*.4+instanceMatrix[3].z*.27,high_=smoothstep(3.,20.,position.y);
          transformed.xz+=high_*high_*.1*vec2(sin(beat_),cos(beat_*.83));
          ${moved ? "transformed+=.035*leafy.w*vec3(sin(time*2.3+leafy.y*60.),sin(time*1.9+leafy.y*90.),cos(time*2.1+leafy.y*40.));" : ""}
          #endif`);
        s.fragmentShader = "varying vec4 vLeafy;\n" + s.fragmentShader;
        // Light falls through a leaf and round it, so its two faces differ little.
        if (moved) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", "normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.6));");
        else s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.62)*.8*vLeafy.x;");
      };
      m.customProgramCacheKey = () => key;
      return m;
    };
    const bark = dress(new T.MeshLambertMaterial({ map: pictures.bark.map, normalMap: pictures.bark.normalMap }), "hill bark", false);
    const leaf = dress(new T.MeshLambertMaterial({ map: pictures.leaf.map, alphaTest: 0.42, side: T.DoubleSide }), "hill leaf", true);
    leaf.userData.season = "spray";
    for (const name of [...LEAFY, ...NEEDLED]) {
      const levels = [];
      for (const level of [0, 1]) {
        const pair = [["bark", bark], ["leaf", leaf]].map(([part, material]) => {
          const g = gltf.scene.getObjectByName(`${name}_${level}_${part}`).geometry;
          g.setAttribute("leafy", g.attributes.color); g.deleteAttribute("color");
          const mesh = new T.InstancedMesh(g, material, ROOM);
          mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3);
          mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false;
          root.add(mesh); pools.push(mesh);
          return mesh;
        });
        levels.push(pair);
        await breathe();
      }
      made[name] = { ...facts[name], levels };
    }
    // Their trunks are stouter than those that stood here before.
    for (const t of all) t.tree.r = made[t.name].thick * (t.h / WINDOW / made[t.name].high);
    sets = made;
  }
  const put = (m, t, r, g, b) => { m.setMatrixAt(m.count, pose.matrix); m.setColorAt(m.count++, tone.setRGB(r, g, b)); };
  // A surface may wait a moment for its programs. Until they are built, the pictures stay.
  const built = () => {
    const done = new Set(pools.filter((m) => m.gated === m.material).map((m) => m.material));
    let ready = true;
    for (const m of pools) { if (done.has(m.material)) m.gated = m.material; else if (m.count) ready = false; }
    return ready;
  };
  return {
    root, get ready() { return !!sets; },
    around(x, z, r, visit) {
      for (let i = floor((x - r) / CELL); i <= floor((x + r) / CELL); i++)
        for (let j = floor((z - r) / CELL); j <= floor((z + r) / CELL); j++)
          for (const t of cells.get(i * 1000 + j) ?? []) visit(t);
    },
    update() {
      const c = camera.position;
      if (!loading) {
        let any = false;
        this.around(c.x, c.z, 120, () => (any = true));
        if (any || early("hills")) loading = load().catch((e) => console.warn("Hill trees", e)).then(() => finished("hills"));
      }
      if (!sets) return;
      const ready = built();
      if (ready === last.ready && last.at.distanceToSquared(c) < 1 && last.turn.angleTo(camera.quaternion) < 0.05) return;
      last.at.copy(c); last.turn.copy(camera.quaternion); last.ready = ready;
      const far = light ? (detail.value === "Performance" ? 34 : 48) : { Performance: 46, High: 100 }[detail.value] ?? 75, fine = light ? 11 : 28;
      eye.value.copy(c); reach.value = ready ? far : 0;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const m of pools) m.count = 0;
      close.length = 0;
      this.around(c.x, c.z, far, (t) => {
        const { x, y, z } = t.tree, d = hypot(x - c.x, y + t.h / 2 - c.y, z - c.z);
        // The same test, on the same point, as the pictures use to step aside.
        if (d >= far || t.tree.layer?.visible === false) return;
        ball.center.set(x, y + t.h / 2, z); ball.radius = t.h * 0.7;
        if (frustum.intersectsSphere(ball)) close.push([d, t]);
      });
      close.sort((a, b) => a[0] - b[0]);
      for (const [d, t] of close) {
        const { x, y, z } = t.tree, set = sets[t.name], [bark, leaf] = set.levels[hypot(x - c.x, z - c.z) < fine && d < fine * 1.6 ? 0 : 1];
        if (leaf.count >= ROOM) continue;
        pose.position.set(x, y + (FOOT / WINDOW) * t.h, z); pose.rotation.set(0, t.angle, 0); pose.scale.setScalar(t.h / WINDOW / set.high); pose.updateMatrix();
        put(bark, t, 1, 1, 1); put(leaf, t, t.tint.r, t.tint.g, t.tint.b);
      }
      for (const m of pools) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
    },
  };
}
