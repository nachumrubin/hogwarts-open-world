// What makes sunlight look like sunlight on everything out of doors: shade that is blue on the side away
// from the sun, light thrown back up by the ground, leaves that glow against the light, clouds' shadows
// crossing the hills, air that is bright towards the sun and mist that lies in the low places. After dark
// the nearest lamps light what stands round them. All of it is arithmetic in the shader every surface
// already has, so it costs no picture, no extra pass and hardly any time.
import * as T from "three";
import { clock } from "./kit";

// On a clear day the near and middle country is crisp, and only what is far off goes into the haze.
T.ShaderChunk.fog_fragment = T.ShaderChunk.fog_fragment.replace("exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )", "exp( - pow( fogDensity * vFogDepth, mix( 3., 2., smoothstep( .0013, .0026, fogDensity ) ) ) )");
const LAMPS = 4, { max, exp, hypot } = Math;
export const lampposts = []; // [x, y, z, how bright] of each lamp out of doors.
export const lumen = {
  indoors: 0,
  // How far this is out of doors, how low and warm the sun, how much day, how strong the clouds' shadows.
  airy: { value: new T.Vector4(1, 0, 1, 0) },
  airSun: { value: new T.Vector3(0, 1, 0) }, // Towards whichever of sun and moon is lighting the world.
  airHue: { value: new T.Color() }, // Its light, as strong as it falls.
  airGlow: { value: new T.Color() }, // The colour of the air before it.
  airMist: { value: 0 },
  airClock: clock,
  airLamp: { value: Array.from({ length: LAMPS }, () => new T.Vector4()) },
};
const pars = `uniform vec4 airy;uniform vec3 airSun,airHue,airGlow;uniform float airMist,airClock;uniform vec4 airLamp[${LAMPS}];\n`;
export const AIR = `uniform vec4 airy;uniform vec3 airSun,airGlow;
vec3 airlight(vec3 d,vec3 haze){float k=max(dot(d,airSun),0.),q=k*k*k;return mix(haze*mix(vec3(1.),mix(vec3(.88,.94,1.03),vec3(1.),smoothstep(-.6,.5,dot(d,airSun))),airy.x*airy.z),airGlow,airy.x*(.2*q+.6*q*q*q));}\n`;
const share = AIR.slice(AIR.indexOf("vec3 airlight"));

export function luminous(s, m) {
  if (!s.fragmentShader.includes("vViewPosition") && !s.fragmentShader.includes("<lights_lambert_pars_fragment>")) return;
  for (const k in lumen) if (k !== "indoors") s.uniforms[k] = lumen[k];
  const leafy = m.alphaTest > 0 && m.side === T.DoubleSide;
  s.fragmentShader = pars + share + s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
 vec3 airAt=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
 if(airy.x>.01){
  vec3 n_=(vec4(normal,0.)*viewMatrix).xyz;float clear_=1.;
  if(airy.w>.01){vec2 c_=(airAt.xz-airAt.y*airSun.xz/max(.25,airSun.y))*.017+airClock*vec2(.07,.045);
   float v_=sin(c_.x+1.7*sin(c_.y*.7))+sin(c_.y*1.3+1.4*sin(c_.x*.9+2.))+.55*sin(c_.x*2.7-c_.y*2.1)+.3*sin(c_.x*5.1+c_.y*4.3);
   clear_=1.-airy.w*smoothstep(.55,1.55,v_);reflectedLight.directDiffuse*=clear_;reflectedLight.directSpecular*=clear_;}
  float turned_=.5+.5*dot(n_,airSun);
  reflectedLight.indirectDiffuse*=mix(vec3(1.),mix(vec3(.72,.86,1.12),vec3(1.12,1.05,.95),turned_),airy.x*airy.z);
  // The lit ground throws a little of it back up.
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*airHue*vec3(1.,.84,.62)*(airy.x*.034*clear_*(1.1-n_.y));
  ${leafy ? "reflectedLight.directDiffuse+=diffuseColor.rgb*airHue*(airy.x*.2*clear_*pow(max(0.,-dot(normalize(cameraPosition-airAt),airSun)),4.));" : ""}
  for(int i_=0;i_<${LAMPS};i_++)if(airLamp[i_].w>.01){
   vec3 to_=airLamp[i_].xyz-airAt;float r_=dot(to_,to_);
   if(r_<196.)reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.56,.23)*(airLamp[i_].w*(.25+.75*max(0.,dot(n_,to_*inversesqrt(r_+.001))))*(1.-r_/196.)*(1.-r_/196.)/(1.+r_*.16));
  }
 }`).replace("#include <tonemapping_fragment>", `
 // Light a little lighter, shade a little deeper, colours a little richer.
 if(airy.x>.01){vec3 g_=.17*pow(max(gl_FragColor.rgb,vec3(0.))/.17,vec3(1.2));g_=max(vec3(0.),mix(vec3(dot(g_,vec3(.25,.63,.12))),g_,1.1));gl_FragColor.rgb=mix(gl_FragColor.rgb,g_,airy.x*(.35+.65*airy.z));}
 #include <tonemapping_fragment>`).replace("#include <fog_fragment>", `
 #ifdef USE_FOG
 vec3 ray_=airAt-cameraPosition;float low_=max(-1.,min(airAt.y,cameraPosition.y)/20.),high_=max(low_+.02,max(airAt.y,cameraPosition.y)/20.);
 float deep_=vFogDepth*fogDensity*(1.+airy.x*airMist*(exp(-low_)-exp(-high_))/(high_-low_));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,airlight(normalize(ray_),fogColor),1.-exp(-pow(deep_,mix(3.,2.,smoothstep(.0013,.0026,fogDensity)))));
 #endif
`).replace("mix(gl_FragColor.rgb,fogColor,", "mix(gl_FragColor.rgb,airlight(normalize(airAt-cameraPosition),fogColor),");
}

let asked = -9, near = [];
const spot = new T.Vector3();
// `lit`: how far the lamps are burning.
export function lamps(at, lit) {
  if (Math.abs(clock.value - asked) > 0.4) {
    asked = clock.value;
    near = lampposts.map((l) => (l.isObject3D ? l.getWorldPosition(spot).toArray() : l)).map((l) => [l, hypot(l[0] - at.x, l[1] - at.y, l[2] - at.z)]).filter((q) => q[1] < 60).sort((a, b) => a[1] - b[1]).slice(0, LAMPS + 1);
  }
  // The last of them fades out before another takes its place.
  const edge = near.length <= LAMPS ? 60 : max(8, near[LAMPS][1]);
  lumen.airLamp.value.forEach((v, i) => { const q = near[i]; if (!q) { v.w = 0; return; } const d = hypot(q[0][0] - at.x, q[0][1] - at.y, q[0][2] - at.z); v.set(q[0][0], q[0][1], q[0][2], 3.4 * (q[0][3] ?? 1) * lit * Math.min(1, max(0, (edge * 1.02 - d) / (edge * 0.25)))); });
}
export const dawnMist = (hour) => 1.5 * exp(-(((hour - 6.8) / 1.7) ** 2)) + 0.7 * exp(-(((hour - 18.6) / 1.5) ** 2)) + 0.12;
