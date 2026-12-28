// Moving pictures. Each sitter is a sheet of twelve painted moments (tools/portraits), and
// the canvas goes from one to another as it likes: breathing, blinking, gossiping, following
// a visitor with their eyes, or strolling out of the frame altogether.
import { drop, light } from "../light";
import { breathe } from "../quiet";
import * as T from "three";
import { artPath, clock } from "../kit";
import { skylight } from "./Stone";
import { Mason } from "./Mason";
import { SCALE } from "./Stone";

export const SITTERS = ["abbot", "baroness", "scholar", "witch", "merchant", "youth", "countess", "hermit", "captain", "maid", "unicorn", "lion"];
export const viewer = { value: new T.Vector3() };
const COLS = 4, ROWS = 3;
const sheets = new Map();
// Several sheets, one for each layer. The canvas stays dark until the paintings have come.
function sheet(names, w, h) {
  if (light) { w /= 2; h /= 2; }
  const key = names.join();
  if (sheets.has(key)) return sheets.get(key);
  const tex = new T.DataArrayTexture(new Uint8Array(4 * names.length).fill(3), 1, 1, names.length), slot = { value: tex };
  tex.needsUpdate = true;
  sheets.set(key, slot);
  slot.load = async () => {
    slot.load = null;
    const data = new Uint8Array(w * h * 4 * names.length), c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    for (let i = 0; i < names.length; i++) {
      const img = new Image();
      img.src = artPath("castle/portraits/" + names[i]);
      try { await img.decode(); } catch { continue; }
      await breathe();
      g.setTransform(1, 0, 0, -1, 0, h);
      g.drawImage(img, 0, 0, w, h);
      data.set(g.getImageData(0, 0, w, h).data, i * w * h * 4);
    }
    const t = new T.DataArrayTexture(data, w, h, names.length);
    t.colorSpace = T.SRGBColorSpace; t.format = T.RGBAFormat;
    t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    t.needsUpdate = true; drop(t);
    slot.value.dispose();
    slot.value = t;
  };
  return slot;
}
export const loadPictures = () => { for (const s of sheets.values()) s.load?.(); };

const VERT = `attribute vec4 home;attribute vec4 kind;varying vec2 q;varying vec3 vAt,vN;flat varying vec4 vKind;flat varying float side;uniform vec3 viewer;
void main(){float c=cos(home.w),s=sin(home.w);vec2 p=position.xy*kind.xy;vec4 w=modelMatrix*vec4(home.xyz+vec3(c*p.x,p.y,-s*p.x),1.);
 mat3 M=mat3(modelMatrix);vN=M*vec3(s,0.,c);vec3 right=M*vec3(c,0.,-s);vec3 mid=(modelMatrix*vec4(home.xyz,1.)).xyz,to=viewer-mid;
 side=dot(to,right)*step(length(to),6.5)*step(0.,dot(to,vN));
 q=uv;vAt=w.xyz;vKind=kind;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp sampler3D;precision highp sampler2DArray;
varying vec2 q;varying vec3 vAt,vN;flat varying vec4 vKind;flat varying float side;
uniform sampler2DArray sheet;uniform sampler3D light;uniform vec3 lo,hi,skylight;uniform float clock;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
vec3 moment(float f,vec2 dx,vec2 dy){vec2 u=clamp(q,.012,.988);vec2 cell=vec2(mod(f,${COLS}.),${ROWS - 1}.-floor(f/${COLS}.));return textureGrad(sheet,vec3((cell+u)/vec2(${COLS}.,${ROWS}.),vKind.z),dx,dy).rgb;}
void main(){
 float s=vKind.w,seg=4.4+2.2*h1(s+3.),T=clock/seg+s*17.3,i=floor(T),f=fract(T)*seg,k=h1(i*1.37+s*5.1);
 float A=0.,B=1.,m=.5+.5*sin(clock*1.15+s*20.);
 float env=smoothstep(0.,.7,f)*smoothstep(seg,seg-.7,f);
 float turn=0.;
 if(abs(side)>.45)turn=clamp(side*.8,-1.,1.);
 else if(k>.42&&k<.56)turn=-env;else if(k>.56&&k<.7)turn=env;
 // Now and then somebody is away visiting another frame.
 float V=T/3.,w=fract(V)*3.*seg,away=step(h1(floor(V)*2.7+s*9.),.1)*step(.02,s);
 if(away>.5){float e=smoothstep(0.,.9,w)*smoothstep(3.*seg,3.*seg-.9,w)*2.;if(e<1.){A=0.;B=10.;m=e;}else{A=10.;B=11.;m=e-1.;}}
 else if(k>=.7&&abs(side)<=.45||k>.86){float j=f*4.6,a=floor(j);A=7.+floor(h1(a+i*7.+s)*3.);B=7.+floor(h1(a+1.+i*7.+s)*3.);m=smoothstep(.25,.75,fract(j))*step(.3,f);if(f<.3||f>seg-.3){A=0.;B=7.;m=f<.3?f/.3:(seg-f)/.3;}}
 else if(abs(turn)>.02){float e=abs(turn)*2.,b=turn<0.?3.:5.;if(e<1.){A=0.;B=b;m=e;}else{A=b;B=b+1.;m=e-1.;}}
 else if(fract(clock*.19+s*7.)<.028){A=2.;B=2.;}
 vec2 size=vec2(textureSize(sheet,0).xy),dx=dFdx(q)/vec2(${COLS}.,${ROWS}.),dy=dFdy(q)/vec2(${COLS}.,${ROWS}.);
 vec3 c=mix(moment(A,dx,dy),moment(B,dx,dy),clamp(m,0.,1.));
 vec4 L=texture(light,(vAt+vN*.4-lo)/(hi-lo));L*=L*5.;
 vec3 E=L.rgb+skylight*L.a;float e=dot(E,vec3(.33));
 // Varnish, and shade under the frame's lip.
 vec2 r=min(q,1.-q)*vKind.xy;float lip=smoothstep(0.,.07,min(r.x,r.y+(q.y>.5?-.02:.02)));
 vec3 o=c*mix(vec3(e),E,.45)/(1.+e*.45)*1.7*(.45+.55*lip);
 vec3 v=normalize(cameraPosition-vAt);o+=E*.05*pow(1.-max(0.,dot(v,vN)),3.);
 gl_FragColor=vec4(1.-exp(-o*1.3),1.);
 #include <colorspace_fragment>
}`;
const square = new T.PlaneGeometry(1, 1);
// `items`: { x, y, z, yaw, w, h, layer, seed }
export function canvases(room, items, slot) {
  const g = new T.InstancedBufferGeometry(), put = (n, f, k) => g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(items.flatMap(f)), k));
  g.index = square.index; g.setAttribute("position", square.attributes.position); g.setAttribute("uv", square.attributes.uv);
  put("home", (i) => [i.x + Math.sin(i.yaw) * 0.03, i.y, i.z + Math.cos(i.yaw) * 0.03, i.yaw], 4);
  put("kind", (i) => [i.w, i.h, i.layer, i.seed], 4);
  g.instanceCount = items.length;
  const u = room.mats.wall.uniforms;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ name: "Portraits", uniforms: { sheet: slot, light: u.light, lo: u.lo, hi: u.hi, skylight, clock, viewer }, vertexShader: VERT, fragmentShader: FRAG }));
  mesh.frustumCulled = false;
  mesh.name = "Portraits";
  return mesh;
}
const GILT = [0xa87c2c, 0x8a6424, 0xb98d3c, 0x5a3a1c, 0x3b2413];
function moulding(m, w, h, n, wide = 0.13) {
  const c = GILT[n % GILT.length];
  m.at(0, -h / 2, 0, 0, () => { m.frame("gilt", c, w, h, wide * 0.45, 0.06, false, false); });
  m.at(0, -h / 2 - wide * 0.45, 0, 0, () => m.frame("gilt", c, w + wide * 0.9, h + wide * 0.9, wide * 0.55, 0.1, false, false));
  if (n % 3 === 0) for (const s of [-1, 1]) for (const e of [-1, 1]) m.ball("gilt", c, s * (w / 2 + wide * 0.5), e * (h / 2 + wide * 0.45), 0.08, wide * 1.9, wide * 1.9, 0.09, 7);
}
let count = 0;
// Hangs a picture. `who` picks a sitter, or they come in turn.
export function hang(room, x, y, z, yaw, w, h, who) {
  const n = count++, layer = who ? SITTERS.indexOf(who) : (n * 5 + Math.floor(n / 11)) % 11;
  room.pictures ??= [];
  // One in seven is bare: its sitter is always out.
  room.pictures.push({ x, y, z, yaw, w, h, layer, seed: 0.05 + ((n * 0.61803) % 0.9) });
  room.m.at(x, y, z, yaw, (m) => moulding(m, w, h, n, 0.1 + 0.03 * (n % 3)));
}
export function finish(room) {
  if (room.pictures) room.group.add(canvases(room, room.pictures, sheet(SITTERS, 1024, 1008)));
}
// A single large picture that can be hinged, like a door.
export function portrait(room, name, w, h) {
  const leaf = new T.Group();
  (room.after ??= []).push(() => {
    const m = new Mason(SCALE);
    moulding(m, w, h, 0, 0.17);
    m.box("oak", 0x9a8d80, 0, 0, -0.05, w + 0.3, h + 0.3, 0.06);
    leaf.add(m.build(room.mats), canvases(room, [{ x: 0, y: 0, z: 0.0, yaw: 0, w, h, layer: 0, seed: 0.01 }], sheet([name], 1536, 1512)));
  });
  return leaf;
}
