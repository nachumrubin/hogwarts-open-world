// What a face does by itself: it blinks, its eyes wander and settle on you when
// you stand close, and its mouth and tongue move while it talks. The shapes are
// made by tools/face.py, the eye picture by tools/eye.py.
import * as T from "three";
import { camera } from "./kit";

let picture;
function eyePicture() {
  if (picture) return picture;
  picture = new T.TextureLoader().load(globalThis.highlandSport?.["people.eye"] || import.meta.env.BASE_URL + "people/eye.jpg");
  picture.colorSpace = T.SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

// The eye is laid on in millimetres from the middle of the iris, so a glance is
// only a shift. A small fixed glint keeps it wet in any light.
// Blue is the picture as it came. The others keep its pattern and change its colour.
const IRIS = { blue: null, brown: [0.46, 0.2, 0.085], hazel: [0.85, 0.55, 0.2], green: [0.55, 0.82, 0.46], grey: [0.86, 0.95, 1.02] };
export function eyeMaterial(colour = "blue") {
  const m = new T.MeshStandardMaterial({ map: eyePicture(), roughness: 0.2, vertexColors: true });
  m.userData.look = { value: new T.Vector2() };
  const tint = { value: new T.Vector4(...(IRIS[colour] ?? [1, 1, 1]), IRIS[colour] ? 1 : 0) };
  m.onBeforeCompile = (s) => {
    s.uniforms.iris_ = tint;
    s.uniforms.look_ = m.userData.look;
    s.vertexShader = "varying vec2 vMm;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vMm=uv;");
    s.fragmentShader = "uniform vec4 iris_;uniform vec2 look_;varying vec2 vMm;\n" + s.fragmentShader.replace("#include <map_fragment>", `vec2 at_=vMm-look_;
 vec3 e_=texture2D(map,vec2(.512,.521)+(at_-vec2(0.,.35))*.0198).rgb;
 e_=mix(e_,dot(e_,vec3(.25,.4,.35))*iris_.rgb*1.15,iris_.a*smoothstep(7.4,6.2,length(at_-vec2(0.,.35))));
 diffuseColor.rgb*=e_;
 diffuseColor.rgb+=.75*smoothstep(1.,.45,length(at_*.6+look_*.3-vec2(-1.5,1.6)));`);
  };
  m.customProgramCacheKey = () => "person-eye";
  return m;
}

const { sin, max, min, abs } = Math;
const place = new T.Vector3();

export function face({ skin, eyes, mouth, head, number }) {
  const blink = skin.morphTargetDictionary.blink, open = skin.morphTargetDictionary.open, look = eyes.material.userData.look.value, aim = new T.Vector2();
  let nextBlink = (number * 0.77) % 4, since = 9, nextGlance = 0, jaw = 0, tongue = 0;
  for (const o of [eyes, mouth]) { o.castShadow = false; o.receiveShadow = true; }
  mouth.material.color.setScalar(0.7);
  return (dt, t, near, talking) => {
    eyes.visible = near;
    if (!near) { mouth.visible = false; return; }
    // Lids fall fast and rise slower. Now and then they do it twice.
    nextBlink -= dt; since += dt;
    if (nextBlink < 0) { since = 0; nextBlink = Math.random() < 0.15 ? 0.32 : 1.8 + Math.random() * 3.8; }
    const shut = since < 0.07 ? since / 0.07 : since < 0.11 ? 1 : max(0, 1 - (since - 0.11) / 0.13);
    // Look at whoever is in front and near, or else let the eyes wander.
    head.worldToLocal(place.copy(camera.position));
    const ahead = place.z > 0.25 && place.length() < 5 && abs(place.x) < place.z * 0.6 && abs(place.y) < place.z * 0.5;
    nextGlance -= dt;
    if (nextGlance < 0) {
      nextGlance = 0.7 + Math.random() * 2.4;
      aim.set((Math.random() - 0.5) * (ahead ? 0.7 : 4.5), (Math.random() - 0.6) * (ahead ? 0.5 : 1.6));
    }
    const k = 1 - Math.exp(-dt * 28);
    look.x += (aim.x + (ahead ? T.MathUtils.clamp((place.x / place.z) * 8, -3.6, 3.6) : 0) - look.x) * k;
    look.y += (aim.y + (ahead ? T.MathUtils.clamp(((place.y - 0.07) / place.z) * 7, -1.6, 1.3) : 0) - look.y) * k;
    // Speech comes in phrases, each a run of syllables of different width.
    const s = t + number * 3.1, phrase = min(1, max(0, sin(s * 1.7) + sin(s * 0.63 + 1) * 0.5 + 0.55) * 3);
    const syllable = abs(sin(s * 9.3 + sin(s * 3.1))) * (0.55 + 0.45 * sin(s * 5.3 + 2));
    jaw += ((talking ? phrase * (0.06 + 0.62 * max(0, syllable)) : 0) - jaw) * (1 - Math.exp(-dt * 22));
    tongue += ((talking ? phrase * max(0, sin(s * 6.1 + 1)) ** 3 : 0) - tongue) * (1 - Math.exp(-dt * 20));
    // Lids follow a glance down, and never sit quite still.
    skin.morphTargetInfluences[blink] = max(shut, max(0, -look.y) * 0.1);
    skin.morphTargetInfluences[open] = jaw < 0.004 ? 0 : jaw;
    mouth.visible = jaw >= 0.004;
    if (mouth.visible) { mouth.morphTargetInfluences[mouth.morphTargetDictionary.open] = jaw; mouth.morphTargetInfluences[mouth.morphTargetDictionary.tongue] = tongue; }
  };
}
