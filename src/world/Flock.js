// Draws many animals from one skinned model. The movement of every bone is baked
// into a texture by tools/menagerie.mjs, so each animal can be in its own pose,
// and in the middle of its own change of gait, at the cost of a single draw call.
import { stand } from "../solids";
import * as T from "three";
import { camera, scene } from "../kit";
import { read } from "../creatures";
import { light as phone } from "../light";
import { shaded } from "./AncientTrees";

const { max, min, floor } = Math;
const files = new Map();
// Seen by nobody but those who go to him, on a phone at half the size.
const HALVED = { cerberus: 1024 };
async function picture(bytes, colour, size) {
  const map = new T.Texture(await createImageBitmap(new Blob([bytes], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: "none", ...(size && { resizeWidth: size, resizeHeight: size, resizeQuality: "high" }) }));
  map.flipY = false;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  if (colour) map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
async function open(id) {
  const data = await read(id + ".flock.gz");
  const head = new Uint32Array(data, 0, 1)[0], meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, head)));
  let at = 4 + head;
  const take = (type, n) => { const a = new type(data, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; };
  const bones = new T.DataTexture(take(meta.half ? Uint16Array : Float32Array, meta.bones * 12 * meta.frames), meta.bones * 3, meta.frames, T.RGBAFormat, meta.half ? T.HalfFloatType : T.FloatType);
  bones.needsUpdate = true;
  const shapes = meta.levels.map(([n, count]) => {
    const g = new T.BufferGeometry();
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2], ["weight", 4], ["part", 1]]) g.setAttribute(name, new T.BufferAttribute(take(Float32Array, n * size), size));
    g.setIndex(new T.BufferAttribute(take(Uint32Array, count), 1));
    g.setAttribute("joint", new T.BufferAttribute(take(Uint8Array, n * 4), 4));
    return g;
  });
  const [map, normalMap, emissiveMap] = await Promise.all(meta.textures.map((n, i) => (n ? picture(take(Uint8Array, n), i !== 1, phone && HALVED[id]) : null)));
  return { meta, bones, shapes, map, normalMap, emissiveMap, clips: Object.fromEntries(meta.clips.map((c) => [c.name, c])) };
}
export const kind = (id) => files.get(id) ?? files.set(id, open(id)).get(id);

const head = `attribute vec4 joint;attribute vec4 weight;attribute float part;attribute vec4 play;attribute vec4 fade;
  uniform highp sampler2D bones;
  mat4 limbs(float a,float b,float f){
    vec4 x=vec4(0.),y=vec4(0.),z=vec4(0.);
    for(int k=0;k<4;k++){
      float w=weight[k];
      if(w<.002)continue;
      int j=int(joint[k])*3,u=int(a),v=int(b);
      x+=w*mix(texelFetch(bones,ivec2(j,u),0),texelFetch(bones,ivec2(j,v),0),f);
      y+=w*mix(texelFetch(bones,ivec2(j+1,u),0),texelFetch(bones,ivec2(j+1,v),0),f);
      z+=w*mix(texelFetch(bones,ivec2(j+2,u),0),texelFetch(bones,ivec2(j+2,v),0),f);
    }
    return transpose(mat4(x,y,z,vec4(0.,0.,0.,1.)));
  }
  mat4 stance(){
    // Kept between two real poses. Beyond them a small animal would stretch to the size of a house.
    float w=clamp(play.w,0.,1.);
    mat4 m=limbs(play.x,play.y,clamp(play.z,0.,1.));
    if(w<.999){mat4 o=limbs(fade.x,fade.y,clamp(fade.z,0.,1.));m=o*(1.-w)+m*w;}
    return m;
  }
`;
// Those too big to step over. There is one of each.
const GIRTH = {  hound: 0.35, werewolf: 0.5, dragon: 2.2 };
const object = new T.Object3D();
// options: room, key (for a second look), near (metres for each step in detail), far, shadow, material, bend (GLSL).
export function flock(id, { room, key = id, near = [14, 40], far = 120, shadow = false, material, vertex = "", rest = "", bend = "", fragment = "", fragmentHead = "", glow = "", prepare, uniforms = {}, dark = 0.6 } = {}) {
  const root = new T.Group(), drawn = [];
  root.name = id + " flock";
  scene.add(root);
  const self = {
    root, drawn, clips: null, data: null, failed: false,
    // Call before using the animals. True once they can be drawn.
    wake() {
      if (!self.asked) {
        self.asked = true;
        kind(id).then(dress).catch((e) => { self.failed = true; console.warn(id, e); });
      }
      return !!self.data;
    },
    clear() { for (const m of drawn) m.count = 0; },
    put(at, pitch, yaw, roll, size, act, tint) {
      const d = at.distanceTo(camera.position);
      if (d > far || !self.data) return d;
      if (d < 16 && GIRTH[id]) stand(self, at.x, at.y, at.z, GIRTH[id]);
      let level = 0;
      while (level < drawn.length - 1 && d > near[level]) level++;
      const mesh = drawn[level], n = mesh.count;
      if (n >= room) return d;
      object.position.copy(at);
      object.rotation.set(pitch, yaw, roll, "YXZ");
      object.scale.setScalar(size);
      object.updateMatrix();
      object.matrix.toArray(mesh.instanceMatrix.array, n * 16);
      frame(act.clip, act.time, mesh.play.array, n * 4, act.blend);
      frame(act.old ?? act.clip, act.oldTime ?? act.time, mesh.fade.array, n * 4, 0);
      if (mesh.instanceColor) mesh.setColorAt(n, tint ?? white);
      mesh.count = n + 1;
      return d;
    },
    done() {
      for (const m of drawn) {
        m.visible = m.count > 0;
        if (!m.count) continue;
        m.instanceMatrix.needsUpdate = m.play.needsUpdate = m.fade.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
  };
  const white = new T.Color(1, 1, 1);
  function frame(name, time, out, at, blend) {
    const c = self.clips[name], f = (((time / c.length) % 1) + 1) % 1 * c.count, a = min(c.count - 1, floor(f));
    out[at] = c.start + a;
    out[at + 1] = c.start + ((a + 1) % c.count);
    out[at + 2] = f - a;
    out[at + 3] = blend;
  }
  function dress(data) {
    // Every lot keeps its own list of poses on the shape. Two lots of one animal may share the
    // vertices, but never that list: the longer would read past the end of the shorter one's.
    if (data.taken) data = { ...data, shapes: data.shapes.map((g) => { const c = new T.BufferGeometry(); c.setIndex(g.index); for (const n of ["position", "normal", "uv", "weight", "part", "joint"]) c.setAttribute(n, g.attributes[n]); return c; }) };
    data.taken = true;
    const { map, normalMap, emissiveMap, bones, shapes, meta } = data;
    const look = new T.MeshStandardMaterial({ map, normalMap, roughness: 0.82, metalness: 0, alphaTest: meta.cut ? 0.42 : 0, side: meta.cut ? T.DoubleSide : T.FrontSide,
      ...(emissiveMap ? { emissiveMap, emissive: 0xffffff } : {}), ...material });
    prepare?.(data);
    const link = (s) => {
      Object.assign(s.uniforms, uniforms, { bones: { value: bones } });
      s.vertexShader = head + vertex + s.vertexShader;
    };
    shaded(look, "flock " + key, {
      uniforms(s) {
        link(s);
        s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", `mat4 pose_=stance();
          vec3 place=position;
          ${rest}
          #include <beginnormal_vertex>
          objectNormal=mat3(pose_)*objectNormal;`);
        if (glow) s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + glow);
      },
      vertex: `transformed=(pose_*vec4(place,1.)).xyz;\n${bend}`, fragment, fragmentHead, dark,
    });
    const cast = shadow && new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    if (cast) {
      cast.onBeforeCompile = (s) => {
        link(s);
        s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          vec3 place=position;
          ${rest}
          transformed=(stance()*vec4(place,1.)).xyz;`);
      };
      cast.customProgramCacheKey = () => "flock shadow " + key;
    }
    for (const shape of shapes) {
      const mesh = new T.InstancedMesh(shape, look, room);
      for (const name of ["play", "fade"]) {
        mesh[name] = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(T.DynamicDrawUsage);
        shape.setAttribute(name, mesh[name]);
      }
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.setColorAt(0, white);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = !!cast;
      mesh.receiveShadow = shadow;
      if (cast) mesh.customDepthMaterial = cast;
      root.add(mesh);
      drawn.push(mesh);
    }
    self.look = look;
    self.clips = data.clips;
    self.data = data;
  }
  return self;
}
// What one animal is doing. `play` changes clips over `ease` seconds.
export const acting = (clip, time = 0) => ({ clip, time, old: clip, oldTime: time, blend: 1, ease: 0.3 });
export function play(act, clip, dt, rate = 1, ease = 0.3) {
  if (clip !== act.clip) {
    act.old = act.clip;
    act.oldTime = act.time;
    act.clip = clip;
    act.time = 0;
    act.blend = 0;
    act.ease = ease;
  }
  act.time += dt * rate;
  act.oldTime += dt;
  if (act.blend < 1) act.blend = min(1, act.blend + dt / max(0.01, act.ease));
}
