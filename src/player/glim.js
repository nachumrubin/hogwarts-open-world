// Two small lights that every surface in the game can feel: the lit wand, and
// whatever spell is in the air. They cost next to nothing while they are out.
import * as T from "three";
export const glim = { value: [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)] };
export const glimHue = { value: [new T.Color(0xcfe2ff), new T.Color(0xffffff)] };
// Places that a spell has burnt or gilded: where, how wide, what colour, how strongly and how high.
const MARKS = 6, some = (f) => ({ value: Array.from({ length: MARKS }, f) });
export const singe = some(() => new T.Vector4()), singeHue = some(() => new T.Vector4()), singeTop = some(() => 0), singeOn = { value: 0 };
const HEAD = "uniform vec4 glim[2];uniform vec3 glimHue[2];\n", SINGE = `uniform vec4 singe[${MARKS}],singeHue[${MARKS}];uniform float singeTop[${MARKS}],singeOn;\n`;
export function glimmer(s) {
  s.uniforms.glim = glim; s.uniforms.glimHue = glimHue;
  Object.assign(s.uniforms, { singe, singeHue, singeTop, singeOn });
  s.fragmentShader = HEAD + SINGE + s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
 if(singeOn>0.){vec3 up_=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;for(int i_=0;i_<${MARKS};i_++)if(singeHue[i_].w>0.){
  vec3 to_=(viewMatrix*vec4(singe[i_].xyz,1.)).xyz+vViewPosition;float h_=-dot(to_,up_),r_=length(to_+up_*h_);
  float k_=singeHue[i_].w*smoothstep(singe[i_].w,singe[i_].w*.8,r_)*smoothstep(singeTop[i_]+.7,singeTop[i_]-.7,h_)*step(-2.,h_);
  if(k_>0.){vec3 w_=vec3(.3,.6,.1),a_=reflectedLight.directDiffuse,b_=reflectedLight.indirectDiffuse;
   reflectedLight.directDiffuse=mix(a_,(dot(a_,w_)*2.3+.012*step(.3,singeHue[i_].x))*singeHue[i_].rgb,k_);reflectedLight.indirectDiffuse=mix(b_,dot(b_,w_)*2.1*singeHue[i_].rgb,k_);}
 }}
 for(int i_=0;i_<2;i_++)if(glim[i_].w>0.){
  vec3 to_=(viewMatrix*vec4(glim[i_].xyz,1.)).xyz+vViewPosition;float far_=dot(to_,to_);
  if(far_<900.)reflectedLight.directDiffuse+=diffuseColor.rgb*glimHue[i_]*(glim[i_].w*(.22+.78*max(0.,dot(normal,to_*inversesqrt(far_+.0001))))/(2.4+far_*.13)*(1.-far_/900.));
 }`);
}
// The same for the castle, which is lit by its own shader.
export const GLIM_ROOM = " for(int i_=0;i_<2;i_++)if(glim[i_].w>0.){vec3 to_=glim[i_].xyz-vAt;float far_=dot(to_,to_);E+=glimHue[i_]*(glim[i_].w*.75*(.2+.8*max(0.,dot(n,to_*inversesqrt(far_+.0001))))/(1.+far_*.2));}\n";
export const GLIM_HEAD = HEAD;
// Where a spell last struck, for anything in the world that cares.
export const struck = { x: 0, y: 0, z: 0, t: -99, spell: "" };
