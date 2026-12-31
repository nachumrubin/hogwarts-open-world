// The Hogsmeade model kit at run time. Each model is loaded once and drawn as
// instances. Every frame each instance is tested against the view and drawn at
// the level of detail its distance deserves. tools/village.mjs packs the files.
import * as T from "three";
import { light, pressing } from "../light";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "meshoptimizer/decoder";
import { scene, camera, lampPower, clock } from "../kit";
import { glass, splitPanes } from "./ShopWindows";
import { yearly } from "../season";
import { evening, townPlan } from "./GroundCover";
import { inn, sheet } from "./VillageLand";

// Snow on whatever faces the sky, lamplight from the plan, and lit panes.
function weather(m, { panes = false, snow = 0.5, cells = false, ground = 1 } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { townPlan, lampPower, clock, evening, yearly });
    m.userData.dry = true;
    s.vertexShader = "attribute vec4 look;varying vec4 vLook;varying vec3 vPlace;varying float vSky,vFoot;\n" + s.vertexShader
      .replace("#include <uv_vertex>", `#include <uv_vertex>
 ${cells ? "vMapUv=(vMapUv+vec2(mod(look.a,4.),floor(look.a/4.)))/vec2(4.,2.);" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
 vLook=look;vPlace=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vFoot=vPlace.y-instanceMatrix[3].y;
 vSky=normalize(mat3(instanceMatrix)*normal).y;`);
    s.fragmentShader = "uniform vec4 yearly;uniform sampler2D townPlan;uniform float lampPower,clock;uniform vec2 evening;varying vec4 vLook;varying vec3 vPlace;varying float vSky,vFoot;float pane_=0.;\n" + s.fragmentShader
      .replace("#include <map_fragment>", `
 vec4 skin=texture2D(map,vMapUv);${panes ? "pane_=skin.a;" : ""}
 float blot=.5+.25*sin(vPlace.x*2.3+1.7*sin(vPlace.z*1.9))+.25*sin(vPlace.z*2.7+vPlace.y*3.1);
 vec3 coat=skin.rgb*mix(vLook.rgb,vec3(1.),pane_)*1.18;
 // Damp creeps up from the ground.
 coat*=mix(1.,mix(.58,1.,smoothstep(.0,1.1,vFoot+blot*.35)),${ground.toFixed(2)});
 // On a pitched roof the snow has slid and thawed into patches. Level tops keep it.
 float cap=smoothstep(.5,.64,vSky*.6+(blot-.5)*.62+(skin.g-.3)*.35+${(snow * 0.34 - 0.13).toFixed(3)})*step(.1,vSky)*.94*(1.-pane_)*yearly.x;
 coat=mix(coat,vec3(.63,.67,.75),cap);
 ${panes ? `// Dark slate and lead above the eaves, some courses greener than others.
 float roof=smoothstep(.12,.34,vSky)*smoothstep(2.4,3.2,vFoot);
 vec3 slates=vec3(dot(coat,vec3(.36)))*mix(vec3(.6,.68,.8),vec3(.62,.66,.55),smoothstep(.55,.9,blot))*(.75+.2*vLook.b);
 coat=mix(coat,slates,roof*.86*(1.-cap));` : ""}
 diffuseColor.rgb*=coat;`)
      .replace("#include <emissivemap_fragment>", `
 vec2 leaf_=(vPlace.xz-vec2(${sheet.x.toFixed(1)},${sheet.z.toFixed(1)}))/${sheet.size.toFixed(1)}+.5;
 float near_=texture2D(townPlan,leaf_).a*exp(-pow((vFoot-1.8)*.42,2.));
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.5,.17)*near_*lampPower*2.;
 ${panes ? `// Rooms are lit to different degrees, and a few not at all.
 float room=fract(sin(dot(floor(vPlace*vec3(.55,.4,.55)),vec3(12.99,78.23,37.72)))*4375.5);
 // They light up in their own time, and most are dark by midnight, but not the inn.
 float bed=fract(room*57.31),up=step(length(vPlace.xz-vec2(${inn.x.toFixed(1)},${inn.z.toFixed(1)})),11.);
 float lamp_=mix(.34,1.+.7*up,smoothstep(room*.75,room*.75+.14,evening.x))*(1.-.94*(1.-up)*smoothstep(bed-.03,bed+.03,evening.y*.8));
 totalEmissiveRadiance+=skin.rgb*vec3(1.12,.86,.55)*pane_*lamp_*(room<.1?.18:.95+.75*room)*(1.+.04*sin(clock*3.+room*40.));` : ""}`);
  };
  m.customProgramCacheKey = () => ["kit", panes, snow, cells, ground].join();
  return m;
}

const ALL = ["narrow_shop", "corner_inn", "tall_townhouse", "small_cottage", "hillside_tower_house", "stone_arch_bridge", "stone_parapet", "street_lantern", "hanging_shop_sign", "wooden_barrel", "outdoor_table", "wooden_bench"];
const STYLE = {
  narrow_shop: { panes: true, snow: 0.35 }, corner_inn: { panes: true, snow: 0.35 }, tall_townhouse: { panes: true, snow: 0.45 }, small_cottage: { panes: true, snow: 0.72 }, hillside_tower_house: { panes: true, snow: 0.5 },
  stone_arch_bridge: { snow: 0.3, ground: 0.4 }, stone_parapet: { snow: 0.6 }, street_lantern: { snow: 0.7 }, hanging_shop_sign: { snow: 0.5, cells: true, ground: 0 }, wooden_barrel: { snow: 0.85 }, outdoor_table: { snow: 0.55 }, wooden_bench: { snow: 0.6 },
};
// Where each level of detail begins, and where the model stops being drawn.
const REACH = { building: [0, 38, 95, 210, 1500], bridge: [0, 40, 90, 190, 1100], wall: [0, 26, 70, 330], post: [0, 20, 48, 250], small: [0, 14, 34, 120] };
const reach = (n) => REACH[/shop$|inn|house|cottage/.test(n) ? "building" : /bridge/.test(n) ? "bridge" : /parapet/.test(n) ? "wall" : /lantern/.test(n) ? "post" : "small"];

function mirrored(g) {
  const m = g.clone();
  for (const k of ["position", "normal"]) { const a = m.getAttribute(k); for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const x = m.index.array;
  for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]];
  return m;
}

export function villageKit(renderer) {
  const wanted = new Map(), kinds = [], root = new T.Group(), frustum = new T.Frustum(), view = new T.Matrix4(), ball = new T.Sphere(), spot = new T.Object3D();
  root.name = "Hogsmeade";
  scene.add(root);
  const from = new T.Vector3(1e9, 0, 0);
  // size: a number, or [x, y, z]. tint: a colour to multiply. cell: which shop emblem.
  function put(name, x, y, z, yaw = 0, size = 1, { flip = false, tint = 0xffffff, cell = 0, pitch = 0, roll = 0 } = {}) {
    const key = name + (flip ? "~" : "");
    if (!wanted.has(key)) wanted.set(key, []);
    spot.position.set(x, y, z);
    spot.rotation.set(pitch, yaw, roll, "YXZ");
    Array.isArray(size) ? spot.scale.set(...size) : spot.scale.setScalar(size);
    spot.updateMatrix();
    wanted.get(key).push({ m: spot.matrix.clone(), c: new T.Color(tint), cell, big: spot.scale.x });
  }
  function build(key, gltf, material) {
    const items = wanted.get(key), flip = key.endsWith("~"), name = key.replace("~", ""), parts = gltf.scene.children;
    const unit = parts[0].scale.x, grow = new T.Matrix4().makeScale(unit, unit, unit), levels = [];
    const box = new T.Box3().setFromBufferAttribute(parts[0].geometry.getAttribute("position")), size = box.getSize(new T.Vector3()).multiplyScalar(unit);
    for (const it of items) {
      const e = it.m.elements;
      Object.assign(it, { key: name, foot: e[13], x: e[12], y: e[13] + size.y * 0.5, z: e[14], r: size.length() * 0.55 * it.big });
      it.m.multiply(grow);
    }
    parts.forEach((part, level) => {
      const g = flip ? mirrored(part.geometry) : part.geometry;
      const [frame, panes] = name === "narrow_shop" ? splitPanes(g, unit) : [g];
      const mesh = new T.InstancedMesh(frame, material, items.length);
      mesh.name = key + " " + level;
      const look = new T.InstancedBufferAttribute(new Float32Array(items.length * 4), 4);
      frame.setAttribute("look", look);
      look.setUsage(T.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.count = 0;
      root.add(mesh);
      let window = null;
      if (panes?.index.count) {
        window = new T.InstancedMesh(panes, glass, items.length);
        window.instanceMatrix = mesh.instanceMatrix;
        window.name = "panes " + level;
        window.frustumCulled = false;
        window.renderOrder = 4;
        window.count = 0;
        root.add(window);
      }
      levels.push({ mesh, look, whole: g, window, last: null, now: [] });
    });
    // Light models stand in for the shadows, whatever is in view.
    if (!/sign|bench/.test(name)) {
      const caster = new T.InstancedMesh(levels[Math.min(parts.length - 1, 2)].whole, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), items.length);
      caster.castShadow = true;
      caster.frustumCulled = false;
      caster.name = key + " shadow";
      root.add(caster);
      caster.instanceMatrix.setUsage(T.DynamicDrawUsage);
      // Drawn for the shadow maps alone.
      caster.onBeforeShadow = () => { caster.count = caster.userData.count; };
      caster.onAfterShadow = caster.onBeforeRender = () => { caster.count = 0; };
      kinds.push({ caster, items });
    }
    kinds.push({ items, levels, far: reach(name) });
  }
  async function load() {
    const base = import.meta.env.BASE_URL, packed = globalThis.highlandVillage;
    const manager = new T.LoadingManager();
    // The single-file copy of the game carries these inside itself.
    if (packed) manager.setURLModifier((url) => packed[url.split("/").pop()] ?? url);
    const pictures = !packed && pressing || new KTX2Loader(manager).setTranscoderPath(base + "basis/").detectSupport(renderer);
    const loader = new GLTFLoader(manager).setKTX2Loader(pictures).setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(ALL.map(async (name) => {
      const gltf = await loader.loadAsync(base + "village/" + name + ".glb"), source = gltf.scene.children[0].material;
      const m = weather(new T.MeshStandardMaterial({ map: source.map, roughness: 0.88, side: T.DoubleSide, bumpMap: source.map, bumpScale: 1.4 }), STYLE[name]);
      m.map.anisotropy = 4;
      if (light && packed) m.map.onUpdate = (t) => { t.onUpdate = null; for (const l of t.mipmaps) l.data = null; };
      m.name = name;
      for (const key of [name, name + "~"]) if (wanted.has(key)) build(key, gltf, m);
    }));
    pictures.dispose?.();
    root.userData.ready = true;
  }
  // A barrel within reach, which can be hidden while something else stands there.
  function near(x, y, z, r) {
    const kind = kinds.find((k) => k.levels && k.items[0]?.key === "wooden_barrel"); let best = null;
    for (const it of kind?.items ?? []) { const d = Math.hypot(it.x - x, it.z - z); if (d < r && Math.abs(it.y - y) < 1.4 && !it.away) { r = d; best = it; } }
    return best && { x: best.x, y: best.foot, z: best.z, hide(on) { best.keep ??= best.m.clone(); best.away = on; best.m.copy(best.keep); if (on) best.m.scale(new T.Vector3(1e-4, 1e-4, 1e-4)); for (const l of kind.levels) l.last = "again"; from.set(1e9, 0, 0); } };
  }
  function update(distance) {
    root.visible = distance < 1500;
    if (!root.visible) return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = camera.position;
    const moved = from.distanceToSquared(eye) > 64;
    if (moved) from.copy(eye);
    for (const kind of kinds) {
      if (kind.caster) {
        const { caster, items } = kind;
        if (!moved && caster.userData.count !== undefined) continue;
        let n = 0;
        for (const it of items) if (Math.hypot(eye.x - it.x, eye.z - it.z) < (it.r > 3 ? 190 : 75)) caster.setMatrixAt(n++, it.m);
        caster.userData.count = n;
        caster.count = 0;
        caster.visible = n > 0;
        caster.instanceMatrix.needsUpdate = true;
        continue;
      }
      const { items, levels, far } = kind;
      for (const l of levels) l.now.length = 0;
      items.forEach((it, i) => {
        const d = Math.hypot(eye.x - it.x, eye.y - it.y, eye.z - it.z);
        if (d > far.at(-1)) return;
        ball.center.set(it.x, it.y, it.z);
        ball.radius = it.r;
        if (!frustum.intersectsSphere(ball)) return;
        let level = levels.length - 1;
        while (level && d < far[level]) level--;
        levels[level].now.push(i);
      });
      for (const l of levels) {
        const now = l.now.join();
        if (now === l.last) continue;
        l.last = now;
        l.now.forEach((i, k) => {
          const it = items[i];
          l.mesh.setMatrixAt(k, it.m);
          l.look.setXYZW(k, it.c.r, it.c.g, it.c.b, it.cell);
        });
        l.mesh.count = l.now.length;
        l.mesh.visible = l.mesh.count > 0;
        if (l.window) { l.window.count = l.mesh.count; l.window.visible = l.mesh.visible; }
        l.mesh.instanceMatrix.needsUpdate = l.look.needsUpdate = true;
      }
    }
  }
  return { put, load, update, root, near };
}
