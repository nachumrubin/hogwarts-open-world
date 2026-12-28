// Two small lights that every surface in the game can feel: the lit wand, and
// whatever spell is in the air. They cost next to nothing while they are out.
import * as T from "three";
export const glim = { value: [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)] };
export const glimHue = { value: [new T.Color(0xcfe2ff), new T.Color(0xffffff)] };
const HEAD = "uniform vec4 glim[2];uniform vec3 glimHue[2];\n";
export function glimmer(s) {
  s.uniforms.glim = glim; s.uniforms.glimHue = glimHue;
  s.fragmentShader = HEAD + s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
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
