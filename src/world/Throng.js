// A crowd. The same people as everywhere else, but drawn a whole kind at a time: how each of them walks,
// stands and talks is written into a small picture once, when the street is first seen, and the graphics
// card reads it back. So a hundred shoppers cost little more than one, and each has a robe of their own.
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { camera, clock } from "../kit";
import { light as phone } from "../light";
import { bodies, dyeing, loadPerson } from "../people";
import { fit, loadMoves } from "../moves";
import { stand } from "../solids";

const { sin, cos, PI, max, min, floor, abs, hypot } = Math;
const MOVES = [["Walk", 24], ["Idle", 8], ["Talk", 14], ["Greet", 14], ["Fold", 8], ["Carry", 24]], ROWS = MOVES.reduce((n, m) => n + m[1], 0);
const READ = `attribute vec4 skinIndex;attribute vec4 skinWeight;attribute vec4 act;attribute vec3 cloth;attribute vec3 tone;uniform highp sampler2D limbs;varying vec3 vCloth;varying vec3 vTone;varying float vThin;
 mat4 pose(){vec4 x=vec4(0.),y=vec4(0.),z=vec4(0.);for(int k=0;k<4;k++){float w=skinWeight[k];if(w<.01)continue;int j=int(skinIndex[k])*3,u=int(act.x),v=int(act.y);
  x+=w*mix(texelFetch(limbs,ivec2(j,u),0),texelFetch(limbs,ivec2(j,v),0),act.z);y+=w*mix(texelFetch(limbs,ivec2(j+1,u),0),texelFetch(limbs,ivec2(j+1,v),0),act.z);z+=w*mix(texelFetch(limbs,ivec2(j+2,u),0),texelFetch(limbs,ivec2(j+2,v),0),act.z);}
  return transpose(mat4(x,y,z,vec4(0.,0.,0.,1.)));}
`;
function bake(id, { model, animations, material, build, speed }) {
  const actor = clone(model), bones = {}, levels = []; actor.position.set(0, 0, 0); actor.updateMatrixWorld(true);
  actor.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh && /^\w{4}\d$/.test(o.name)) levels[+o.name.slice(4)] = o; });
  const skin = levels[1], list = skin.skeleton.bones, back = skin.skeleton.boneInverses, wide = list.length * 3, data = new Float32Array(wide * ROWS * 4), heads = [], clips = {}, mixer = new T.AnimationMixer(actor), m = new T.Matrix4();
  let row = 0;
  for (const [name, count] of MOVES) {
    const clip = animations.find((c) => c.name === name) ?? fit(id, name, model, animations) ?? animations.find((c) => c.name === (name === "Carry" ? "Walk" : "Idle")); mixer.stopAllAction(); mixer.clipAction(clip).reset().play(); clips[name] = { start: row, count, long: clip.duration };
    for (let f = 0; f < count; f++, row++) {
      mixer.setTime((clip.duration * f) / count); actor.updateMatrixWorld(true);
      list.forEach((b, j) => { m.multiplyMatrices(b.matrixWorld, back[j]).multiply(skin.bindMatrix); const e = m.elements, at = (row * wide + j * 3) * 4; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[at + r * 4 + c] = e[c * 4 + r]; });
      heads.push(bones.Head.matrixWorld.clone());
    }
  }
  const limbs = new T.DataTexture(data, wide, ROWS, T.RGBAFormat, T.FloatType); limbs.needsUpdate = true;
  // How big the head is, for hats: its crown, how wide it is at the brow, and how far forward its middle lies.
  const P = levels[0].geometry.attributes.position, joint = m.copy(back[list.indexOf(bones.Head)]).invert(), hx = joint.elements[12], hy = joint.elements[13], hz = joint.elements[14]; let top = 0, r = 0, z0 = 9, z1 = -9;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > hy && abs(P.getX(i) - hx) < 0.16 && abs(P.getZ(i) - hz) < 0.25) top = max(top, y); }
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), x = abs(P.getX(i) - hx), z = P.getZ(i) - hz; if (y < top - 0.06 && y > top - 0.1 && x < 0.16 && abs(z) < 0.25) { r = max(r, x); z0 = min(z0, z); z1 = max(z1, z); } }
  return { limbs, clips, heads, levels, material, build, speed, crown: { y: top - 0.115 - hy, z: (z0 + z1) / 2, r: max(r, (z1 - z0) / 2) } };
}
// Four sorts of hat, for a head one unit in radius, brim at nought.
function hats() {
  const turn = (list, n = 12) => new T.LatheGeometry(list.map(([r, y]) => new T.Vector2(r, y)), n), bent = turn([[0.92, 0.02], [2.05, -0.12], [2.08, -0.05], [1.1, 0.14], [0.98, 0.7], [0.66, 1.6], [0.34, 2.5], [0.13, 3.1], [0, 3.35]], 14), p = bent.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = max(0, y - 1) ** 1.6; p.setXYZ(i, p.getX(i) + 0.12 * k, y - 0.05 * k, p.getZ(i) - 0.26 * k); } bent.computeVertexNormals();
  return [bent, turn([[0.95, 0.02], [1.62, 0.02], [1.66, 0.16], [1.06, 0.12], [1.08, 0.5], [0.94, 1.02], [0.5, 1.3], [0, 1.36]]), turn([[0.95, 0.02], [1.55, 0], [1.6, 0.12], [1.02, 0.12], [0.98, 1.9], [1.06, 1.96], [0, 1.98]]), turn([[1.02, -0.1], [1.06, 0.1], [1.32, 0.42], [1.2, 0.74], [0.6, 0.9], [0, 0.92]])];
}
const DYES = [0x7a2432, 0x2c5a48, 0x34487e, 0x5c3470, 0xa86a24, 0x3a3440, 0x6a7a3a, 0x9a4460, 0x2e6a74, 0x8a7458, 0xb04a2a, 0x46506a, 0x7e6a9e, 0x24242c].map((c) => new T.Color(c));
const FELTS = [0x2c2430, 0x6a2a8a, 0x2f7a4a, 0x8a2430, 0x24406e, 0x5a4030, 0xb8862e, 0x7a9a46, 0x3a3238, 0xa84a6a].map((c) => new T.Color(c));
const SKINS = [0xffffff, 0xf6e2d2, 0xd9b79e, 0xffffff, 0x9e8571, 0xeccdb6].map((c) => new T.Color(c));
const HATLESS = new Set(["hedgewitch", "witchmother", "aberforth", "goblin"]), SOBER = new Set(["dealer"]);
const BROWN = [0xd8b890, 0xc89a68, 0xe0c8a0, 0xb88a90, 0x98a8b8, 0xa8b890].map((c) => new T.Color(c));
function wrapped() { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#f4f0e8"; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,60,30,${0.05 + 0.07 * ((i * 0.37) % 1)})`; g.fillRect((i * 23) % 64, (i * 41) % 64, 14, 2); } g.fillStyle = "#8a2a30"; g.fillRect(28, 0, 7, 64); g.fillRect(0, 28, 64, 7); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

// `ids`: the people it is made of. `room`: how many there may be. They are moved by whoever asked for them:
// each frame begin(), then put() for everybody, then end().
export function throng(root, ids, room, { near = phone ? 6 : 9, far = 70 } = {}) {
  const kinds = [], one = new T.Matrix4(), hold = new T.Matrix4(), at = new T.Object3D(), box = new T.Object3D(), way = new T.Vector3(); let ready = false, shapes, shade, stacks;
  Promise.all([...ids.map((id) => loadPerson(id)), loadMoves()]).then(async () => {
    for (const id of ids) { kinds.push(dress(id, bake(id, bodies.get(id)))); await new Promise((r) => setTimeout(r)); }
    shapes = hats().map((g, i) => { const o = new T.InstancedMesh(g, new T.MeshLambertMaterial({ side: i ? T.FrontSide : T.DoubleSide }), room); return keep(o, true); });
    const g = new T.CircleGeometry(0.42, 12).rotateX(-PI / 2), c = document.createElement("canvas"); c.width = c.height = 32; const k = c.getContext("2d"), f = k.createRadialGradient(16, 16, 0, 16, 16, 16); f.addColorStop(0, "rgba(0,0,0,.62)"); f.addColorStop(0.5, "rgba(0,0,0,.3)"); f.addColorStop(1, "rgba(0,0,0,0)"); k.fillStyle = f; k.fillRect(0, 0, 32, 32);
    shade = keep(new T.InstancedMesh(g, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), room), false); shade.castShadow = false;
    // Shopping that follows its owner about by itself.
    stacks = keep(new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ map: wrapped() }), 48), true);
    ready = true;
  }).catch((e) => console.warn("No crowd", e));
  function keep(o, tint) { o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.frustumCulled = false; o.count = 0; if (tint) o.setColorAt(0, DYES[0]); o.castShadow = !phone; o.receiveShadow = true; o.name = "Person crowd"; root.add(o); return o; }
  function dress(id, b) {
    const { build } = b, cut = !!build.cloth, robed = /^(boy|girl)/.test(id), look = { house: "Ravenclaw", hair: 0, skin: 0, coat: cut ? 1 : null }, dye = dyeing(look, build, "position", robed ? new T.Color(1, 1, 1) : null), mat = b.material.clone();
    mat.onBeforeCompile = (s) => {
      dye(s); s.uniforms.limbs = { value: b.limbs };
      s.vertexShader = READ + s.vertexShader.replace("#include <beginnormal_vertex>", "mat4 pose_=pose();\n#include <beginnormal_vertex>\n objectNormal=mat3(pose_)*objectNormal;").replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed=(pose_*vec4(position,1.)).xyz;vCloth=cloth;vTone=tone;vThin=act.w;");
      s.fragmentShader = "varying vec3 vCloth;varying vec3 vTone;varying float vThin;\n#define coat_ vCloth\n#define wool_ vCloth\n#define skin_ vTone\n" + s.fragmentShader.replace("uniform vec3 wool_;", "").replace("uniform vec3 coat_,trim_;", "uniform vec3 trim_;").replace("hair_,skin_;", "hair_;").replace("#include <map_fragment>", "if(vThin<.98&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>vThin)discard;\n#include <map_fragment>");
    };
    mat.customProgramCacheKey = () => "throng " + cut + robed;
    const cast = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); cast.onBeforeCompile = (s) => { s.uniforms.limbs = { value: b.limbs }; s.vertexShader = READ + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed=(pose()*vec4(position,1.)).xyz;"); }; cast.customProgramCacheKey = () => "throng shadow";
    b.meshes = [1, 2].map((l) => {
      const from = b.levels[l].geometry, g = new T.BufferGeometry(), n = l === 1 ? (phone ? 5 : 14) : room; g.setIndex(from.index); for (const k of ["position", "normal", "uv", "skinIndex", "skinWeight", "_dye"]) if (from.attributes[k]) g.setAttribute(k, from.attributes[k]);
      const o = new T.InstancedMesh(g, mat, n); for (const [k, size] of [["act", 4], ["cloth", 3], ["tone", 3]]) { o[k] = new T.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage); g.setAttribute(k, o[k]); }
      o.customDepthMaterial = cast; o.room = n; return keep(o, false);
    });
    b.id = id; b.gain = cut ? 1 / build.cloth[2] : robed ? 1 : 1; return b;
  }
  let e, seen = 0, reach = 3;
  const thin = (d) => { const along = -(way.x * e[8] + way.y * e[9] + way.z * e[10]), wide = Math.sqrt(max(0, d * d - along * along)); return d < 1.5 ? 0 : along < reach - 0.2 ? max(0, min(0.99, (wide - 0.6 - along * 0.2) / 0.3)) : 1; };
  return {
    get ready() { return ready; },
    // For those who are drawn one by one.
    hides(x, y, z) { if (!e) return false; way.set(x, y + 1, z).sub(camera.position); return thin(way.length()) < 0.5; }, get count() { return seen; }, kinds,
    begin(p) { if (!ready) return false; seen = 0; reach = hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z); e = camera.matrixWorld.elements; for (const o of [...shapes, shade, stacks, ...kinds.flatMap((k) => k.meshes)]) o.count = 0; return true; },
    // `q`: x, y, z, face, who (which kind), n (their number), size, clip, time.
    put(q) {
      way.set(q.x, q.y + 1, q.z).sub(camera.position); const d = way.length(); if (d > far) return; if (d < 4) stand(q, q.x, q.y, q.z, 0.22);
      if (d > 2.5 && -(way.x * e[8] + way.y * e[9] + way.z * e[10]) < d * 0.3) return;
      // Nobody stands between the camera and the one it follows: they go thin, and the hat and shopping with them.
      const seenBy = thin(d); if (seenBy < 0.04) return;
      const b = kinds[q.who % kinds.length], c = b.clips[q.clip] ?? b.clips.Idle; let o = b.meshes[d < near ? 0 : 1]; if (o.count >= o.room) o = b.meshes[1]; if (o.count >= o.room) return;
      const i = o.count++, f = (((q.time / c.long) % 1) + 1) % 1 * c.count, a = min(c.count - 1, floor(f)), v = (a + 1) % c.count, n = q.n; seen++;
      at.position.set(q.x, q.y, q.z); at.rotation.set(0, q.face, 0); at.scale.setScalar(q.size); at.updateMatrix(); o.setMatrixAt(i, at.matrix); o.act.setXYZW(i, c.start + a, c.start + v, f - a, seenBy);
      const dye = DYES[q.dye % DYES.length], k = b.gain; o.cloth.setXYZ(i, dye.r * k, dye.g * k, dye.b * k); const s = SKINS[(n * 7 + (n >> 1)) % SKINS.length]; o.tone.setXYZ(i, s.r, s.g, s.b);
      { const m = shade.count++; hold.makeTranslation(q.x, q.y + 0.025, q.z); shade.setMatrixAt(m, hold); }
      if (seenBy > 0.55 && n % 9 < 6 && !HATLESS.has(b.id)) { const w = SOBER.has(b.id) ? 1 + (n & 1) : [0, 0, 1, 0, 2, 3, 0, 1][(n >> 1) % 8], h = shapes[w], j = h.count++, r = b.crown.r * 0.98; one.multiplyMatrices(at.matrix, b.heads[c.start + (f - a > 0.5 ? v : a)]); hold.makeRotationX(-0.12).setPosition(0, b.crown.y, b.crown.z); hold.scale(way.set(r, r, r)); one.multiply(hold); h.setMatrixAt(j, one); h.setColorAt(j, SOBER.has(b.id) ? FELTS[0] : FELTS[(n * 3 + (n >> 3)) % FELTS.length]); }
      // A parcel in both arms.
      if (q.clip === "Carry" && seenBy > 0.55 && stacks.count < 48) { box.position.set(q.x + 0.34 * sin(q.face), q.y + 1.06 * q.size, q.z + 0.34 * cos(q.face)); box.rotation.set(0, q.face, 0); box.scale.set(0.34, 0.2, 0.24); box.updateMatrix(); const j = stacks.count++; stacks.setMatrixAt(j, box.matrix); stacks.setColorAt(j, BROWN[n % BROWN.length]); }
      else if (seenBy > 0.55 && n % 11 === 4) for (let l = 0; l < 3 && stacks.count < 48; l++) { const t = clock.value + n, w = 0.36 - l * 0.07; box.position.set(q.x - 0.75 * sin(q.face + 0.5), q.y + 0.95 + 0.24 * l + 0.05 * sin(t * 1.6 + l), q.z - 0.75 * cos(q.face + 0.5)); box.rotation.set(0.04 * sin(t), q.face + 0.3 * l + 0.15 * sin(t * 0.7 + l), 0.05 * cos(t * 1.1)); box.scale.set(w, 0.2, w * 0.8); box.updateMatrix(); const j = stacks.count++; stacks.setMatrixAt(j, box.matrix); stacks.setColorAt(j, BROWN[(n + l) % BROWN.length]); }
    },
    end() { for (const o of [...shapes, shade, stacks, ...kinds.flatMap((k) => k.meshes)]) { o.visible = o.count > 0; if (!o.count) continue; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; if (o.act) o.act.needsUpdate = o.cloth.needsUpdate = o.tone.needsUpdate = true; } },
  };
}
