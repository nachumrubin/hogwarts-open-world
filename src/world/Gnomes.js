// The Burrow's gnomes: mostly potato. However many are about, each level of detail is drawn in one go.
import * as T from "three";
import { camera } from "../kit";
import { fetchModel } from "../castle/Served";

const { min, max } = Math, AT = 5.5, FAR = 12, GONE = 70;
// Everyone is a plain Object3D to be moved about. gait: how far the feet have swung, how far the arms.
export function gnomes(root, count, shade) {
  const all = Array.from({ length: count }, () => Object.assign(new T.Object3D(), { visible: false, step: 0, wave: 0 })); let sets, asked = false, again = 0;
  async function make() {
    const levels = []; (await fetchModel("gnome")).scene.traverse((m) => { if (m.isMesh) levels[+m.name.slice(1)] = m; });
    sets = levels.map((src, l) => {
      const g = src.geometry.clone(), gait = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(T.DynamicDrawUsage); g.setAttribute("gait", gait);
      const m = new T.MeshStandardMaterial({ map: g.attributes.color ? null : src.material.map, vertexColors: !!g.attributes.color, roughness: 0.85 }); if (m.map) m.map.anisotropy = 4; m.color.setScalar(1.7);
      m.onBeforeCompile = (s) => {
        s.vertexShader = "attribute vec2 gait;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          float side = position.x < 0. ? -1. : 1., leg = smoothstep(.1, .05, position.y), arm = max(0., abs(position.x) - .1) * step(.1, position.y) * smoothstep(.36, .28, position.y);
          transformed.z += gait.x * side * leg * .05; transformed.y += max(0., gait.x * side) * leg * .025 + gait.y * arm; transformed.x -= side * abs(gait.y) * arm * .3;`);
      };
      m.customProgramCacheKey = () => "gnome";
      const o = new T.InstancedMesh(g, m, count); o.name = "Held"; o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = shade && l < 2; o.receiveShadow = true; root.add(o); return { o, gait };
    });
  }
  return {
    all,
    update(t) {
      if (!sets) { if (!asked && t > again) { asked = true; make().catch(() => { asked = false; again = t + 8; }); } return; }
      const eye = camera.position, n = sets.map(() => 0);
      for (const a of all) {
        if (!a.visible) continue; const d = Math.hypot(eye.x - a.position.x - root.position.x, eye.y - a.position.y - root.position.y, eye.z - a.position.z - root.position.z); if (d > GONE) continue;
        const l = min(sets.length - 1, d < AT ? 0 : d < FAR ? 1 : 2), i = n[l]++; a.updateMatrix(); sets[l].o.setMatrixAt(i, a.matrix); sets[l].gait.setXY(i, a.step, a.wave);
      }
      sets.forEach(({ o, gait }, l) => { o.count = n[l]; o.visible = n[l] > 0; if (n[l]) o.instanceMatrix.needsUpdate = gait.needsUpdate = true; });
    },
  };
}
// Feet that take turns, a body that rolls over them, and arms out for balance.
export function waddle(a, way, quick) { a.step = Math.sin(way * 17); a.rotation.z = -0.17 * a.step; a.rotation.x = quick ? 0.16 : 0.04; a.wave = quick ? 1.1 * Math.sin(way * 23) : 0.35 * Math.sin(way * 17 + 1); a.position.y += 0.018 * max(0, Math.abs(Math.cos(way * 17))); }
