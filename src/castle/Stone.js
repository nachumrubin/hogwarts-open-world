// How the castle looks from within. Torches, fires and windows of a room are worked out
// once into a small block of light, which every surface and every visitor then reads.
import { glim, glimHue, GLIM_HEAD, GLIM_ROOM } from "../player/glim";
import * as T from "three";
import { texture, artPath, clock, day } from "../kit";
import { skyPower } from "../air";
import { bookSpines } from "./Props";

const { max, min, sqrt, ceil } = Math;
// How many metres one repeat of each texture covers.
export const SCALE = { wall: 3.4, rubble: 3.2, floor: 3, marble: 3.2, planks: 2.6, oak: 2.2, timber: 1.7, panel: 3, slates: 4, earth: 2.6, trim: 3.4, plain: 1, cloth: 0.35, books: 2.4, rock: 5.5 };
const ART = { wall: "ashlar", trim: "ashlar", rubble: "rubble", floor: "flags", marble: "marble", planks: "planks", oak: "oak", timber: "timber", panel: "panel", slates: "slates" };
// How strongly the relief shows, and how light the stone is.
const LOOK = { wall: [1.1, 1.75], trim: [0.35, 2.05], rubble: [1.1, 1.5], floor: [0.8, 1.35], marble: [0.4, 1.35], planks: [0.8, 1.6], oak: [0.7, 1.35], timber: [1, 2.1], panel: [1, 2.3], earth: [0, 2.1], rock: [0, 2.9] };
// Within it is a little greyer than the scans too, though the fires still warm it.
const GREY = { ashlar: [0.95, 1.02, 1.17], rubble: [0.93, 1.02, 1.24] };
const bumps = new Map();
export function relief(name) {
  if (!bumps.has(name)) {
    const t = new T.TextureLoader().load(artPath("castle/" + name + "_n"));
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    bumps.set(name, t);
  }
  return bumps.get(name);
}
// Fetch every picture before anyone goes in.
export function fetchStone() { for (const name in ART) if (ART[name]) { picture(ART[name]); if (LOOK[name]?.[0]) relief(ART[name]); } }
const picture = (name) => { const t = texture("castle/" + name); t.anisotropy = 6; return t; };

// Daylight as it comes through old glass.
export const skylight = { value: new T.Color() };
const NOON = new T.Color(0.95, 1.02, 1.12), GOLD = new T.Color(1.5, 0.86, 0.46), MOON = new T.Color(0.05, 0.075, 0.14);
daylight.colour = () => skylight.value;
export function daylight() {
  skylight.value.copy(MOON).lerp(NOON, day.value).lerp(GOLD, skyPower.value * 0.7 * day.value);
}

const RANGE = 5;
function volume(cell) {
  const { lo, hi } = cell, size = hi.clone().sub(lo), step = cell.fine ?? max(1, (size.x * size.y * size.z / 26000) ** (1 / 3));
  const [nx, ny, nz] = ["x", "y", "z"].map((k) => max(2, ceil(size[k] / step) + 1));
  const light = new Uint8Array(nx * ny * nz * 4), way = new Uint8Array(nx * ny * nz * 4);
  let o = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o += 4) {
    const v = cell.lit(lo.x + (size.x * i) / (nx - 1), lo.y + (size.y * j) / (ny - 1), lo.z + (size.z * k) / (nz - 1));
    for (let c = 0; c < 4; c++) light[o + c] = min(255, 255 * sqrt(max(0, v.c[c]) / RANGE));
    way[o] = 127.5 + 127.5 * v.d[0]; way[o + 1] = 127.5 + 127.5 * v.d[1]; way[o + 2] = 127.5 + 127.5 * v.d[2]; way[o + 3] = 255;
  }
  return [light, way].map((data) => {
    const t = new T.Data3DTexture(data, nx, ny, nz);
    t.format = T.RGBAFormat;
    t.minFilter = t.magFilter = T.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    return t;
  });
}

const VERT = `varying vec3 vAt,vN;varying vec2 vUv;varying vec3 vC;attribute vec3 color;
#ifdef VEINED
varying vec3 vOwn;
#endif
void main(){vec4 w=modelMatrix*vec4(position,1.);vAt=w.xyz;vN=normalize(mat3(modelMatrix)*normal);
#ifdef VEINED
 vOwn=position;
#endif
vUv=uv;vC=color;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp sampler3D;
varying vec3 vAt,vN;varying vec2 vUv;varying vec3 vC;
#ifdef VEINED
varying vec3 vOwn;
#endif
#ifdef HAZE
uniform vec4 haze,blaze;
#endif
#ifdef FABRIC
uniform sampler2D fabric;
#endif
uniform sampler3D light,way;uniform vec3 lo,hi,skylight;uniform vec4 round_;uniform float clock,bump,gain,sheen;uniform vec3 tint;
#ifdef UNDER
uniform vec4 under[UNDER];
#endif
${GLIM_HEAD}#ifdef MAPPED
uniform sampler2D map,relief;
#endif
void main(){
 vec3 n=normalize(vN),N=n;if(!gl_FrontFacing){n=-n;N=n;}
 vec3 c=vC;
#ifdef MAPPED
 vec3 t=texture2D(map,vUv).rgb;
#ifdef DRESSED
 // Cut and rubbed smooth: the same stone, with its roughness mostly gone.
 t=mix(texture2D(map,vUv*.5,4.).rgb,t,.42);t=mix(vec3(dot(t,vec3(.3,.6,.1))),t,.8)*vec3(1.2,1.18,1.16);
#endif
 c*=t*gain*tint;
 // Big blocks of slightly different tone, so the repeat is never plain to see.
 c*=.9+.2*fract(sin(dot(floor(vUv*.5),vec2(12.9,78.2)))*437.5)*.5+.05;
#ifdef BUMPED
 vec3 e=texture2D(relief,vUv).xyz*2.-1.;
 // Joints and hollows are where the relief is steep, and hold a little shade.
 c*=mix(.62,1.04,smoothstep(.62,.98,e.z));
 vec3 px=dFdx(vAt),py=dFdy(vAt);vec2 ux=dFdx(vUv),uy=dFdy(vUv);
 vec3 a=cross(py,N),b=cross(N,px),S=a*ux.x+b*uy.x,Q=a*ux.y+b*uy.y;
 float k=inversesqrt(max(max(dot(S,S),dot(Q,Q)),1e-20));
 n=normalize(N+bump*(S*k*e.x+Q*k*e.y));
#endif
#endif
#ifdef AGED
 // Centuries of smoke and damp, in stains as big as a man, taken from the picture itself seen from far off.
 {float s=texture2D(map,vUv*.17+.31,3.).g/0.147;c*=vec3(.76,.77,.81)*mix(.62,1.38,smoothstep(.72,1.28,s));}
#endif
#ifdef VEINED
 // Marble: a grey cloud in it, long veins, and thin ones across. They fade before they could shimmer.
 {vec3 g=vOwn;float w=sin(g.x*1.9+g.z*1.3)+sin(g.y*2.3-g.z*1.7)+.6*sin(g.x*5.1-g.y*4.3+g.z*3.7),u=g.x*.9+g.y*1.6-g.z*1.1+w*.62,f=1.-smoothstep(.08,.4,fwidth(u));
  float big=pow(1.-abs(sin(u*1.7)),9.),thin=pow(1.-abs(sin(u*5.3+w*2.1+g.y*2.)),14.);
  c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.55)*mix(vec3(.98,1.,1.03),vec3(1.24,1.21,1.16),.5+.5*sin(w*1.4+g.y));
  c*=1.-f*(vec3(.58,.54,.47)*big+vec3(.34,.33,.3)*thin);
  // Rubbed bright on top by hands and shoes, dull underneath.
  c*=.9+.14*N.y;}
#endif
#ifdef FABRIC
 // Linen, wool or pile, by its photograph, close to and again from further off. Dyed whatever it was dyed.
 float ch=floor(vUv.x/64.+.5);{vec3 k=vec3(1.-step(.5,abs(ch-1.)),1.-step(.5,abs(ch-2.)),1.-step(.5,abs(ch-3.)));
  float a=2.*dot(texture2D(fabric,vUv).rgb,k),b=2.*dot(texture2D(fabric,vUv*.21+.37).rgb,k);
  if(ch>.5){c*=a*mix(1.,b,.55)*(.95+.09*sin(vAt.x*1.7+1.6*sin(vAt.z*1.3+vAt.y))*sin(vAt.z*2.1-vAt.x*.6+vAt.y*1.9));c+=c*.45*pow(1.-abs(dot(N,normalize(cameraPosition-vAt))),4.);}}
#endif
#ifdef WOVEN
#ifdef FABRIC
 if(ch<.5)
#endif
 // Threads close to, a mottled pile a little way off, and wear where feet go. Each fades before it could shimmer.
 {vec2 w=vUv*46.;float k=1.-smoothstep(.2,.65,max(length(dFdx(w)),length(dFdy(w))));
  float over=mod(floor(w.x)+floor(w.y),2.);vec2 h=abs(fract(w)-.5);
  c*=1.-k*(.5*mix(h.x,h.y,over)+.06);
  vec2 g=vUv*13.;float j=1.-smoothstep(.3,.9,max(length(dFdx(g)),length(dFdy(g))));
  c*=1.+j*.3*(fract(sin(dot(floor(g),vec2(127.1,311.7)))*4375.5)-.5);
  c*=.95+.09*sin(vAt.x*1.7+1.6*sin(vAt.z*1.3+vAt.y))*sin(vAt.z*2.1-vAt.x*.6+vAt.y*1.9);
  c+=c*.5*pow(1.-abs(dot(N,normalize(cameraPosition-vAt))),4.);}
#endif
 vec3 q=(vAt+N*.3-lo)/(hi-lo);
 vec4 L=texture(light,q);L*=L*${RANGE.toFixed(1)};
 vec3 d=texture(way,q).xyz*2.-1.;float s=length(d);d/=max(s,.001);
 float face=mix(.6,.1+1.2*max(0.,dot(n,d)),min(1.,s*1.25));
 float hold=1.+.035*sin(clock*7.3+vAt.x*.3)*sin(clock*4.1+vAt.z*.2);
 // Corners and the feet of things gather shade.
 vec3 r=min(vAt-lo,hi-vAt)-.6;vec2 f=abs(N.xz);
 float ao=1.-.42*exp(-max(r.y,0.)*1.7)*(1.-abs(N.y));
 if(round_.w>0.)ao*=1.-.4*exp(-max(0.,round_.z-distance(vAt.xz,round_.xy))*1.6)*abs(N.y);
 else ao*=(1.-.4*exp(-max(r.x,0.)*1.6)*(1.-f.x))*(1.-.4*exp(-max(r.z,0.)*1.6)*(1.-f.y));
#ifdef UNDER
 // Under the tables and their benches.
 if(N.y>.5)for(int i=0;i<UNDER;i++){vec4 u=under[i];vec2 g=abs(vAt.xz-u.xy);
  float w=smoothstep(.3,-.3,g.x-u.z)*smoothstep(.5,-.4,g.y-u.w);if(w>0.)ao*=1.-.55*w;
  if(u.z>12.)ao*=1.-.42*smoothstep(.3,-.3,g.x-u.z)*(1.-smoothstep(.1,.42,abs(g.y-1.02)));}
#endif
 vec3 E=L.rgb*hold*face+skylight*L.a*face;
#ifdef HAZE
 {vec3 b=blaze.xyz-vAt;float q=dot(b,b);E+=vec3(1.,.42,.13)*blaze.w*(.35+.65*max(0.,dot(n,b)/sqrt(q+.01)))/(1.+q*.012);}
#endif
${GLIM_ROOM} vec3 o=c*E*ao;
 if(sheen>0.){vec3 v=normalize(cameraPosition-vAt);o+=(L.rgb+skylight*L.a)*sheen*pow(max(0.,dot(reflect(-v,n),d)),24.)*s;}
 o*=.6;o=1.-exp(-o*(1.+.35*o));
 // A little more depth between lit stone and shade.
 {float l=dot(o,vec3(.3,.55,.15));o*=mix(1.,l*(3.-2.*l),.55);}
#ifdef HAZE
 o=mix(o,haze.rgb*(1.+1.3*smoothstep(350.,300.,vAt.y)),1.-exp(-distance(cameraPosition,vAt)*haze.w));
#endif
 gl_FragColor=vec4(o,1.);
 #include <colorspace_fragment>
}`;
export function interior(cell) {
  const [light, way] = volume(cell), mats = {}, own = { light: { value: light }, way: { value: way }, lo: { value: cell.lo }, hi: { value: cell.hi }, round_: { value: cell.round ?? new T.Vector4() }, skylight, clock, glim, glimHue, tint: { value: new T.Vector3(1, 1, 1) }, ...(cell.haze && { haze: { value: cell.haze }, blaze: { value: cell.blaze } }) }, thick = cell.haze && { HAZE: 1 };
  for (const name of Object.keys(SCALE)) {
    const art = ART[name], [bump, gain] = LOOK[name] ?? [0, 1];
    const map = art ? picture(art) : name === "books" ? bookSpines() : name === "earth" ? texture("brown_mud_03") : name === "rock" && cell.shop === "vaults" ? texture("alley/rock") : null;
    mats[name] = new T.ShaderMaterial({
      name: "Castle " + name,
      defines: { ...thick, ...(map && { MAPPED: 1 }), ...(art && { BUMPED: 1 }), ...(name === "cloth" && { WOVEN: 1, ...(cell.fabric && { FABRIC: 1 }) }), ...(cell.finished && { trim: { DRESSED: 1 }, marble: { VEINED: 1 }, wall: { AGED: 1 } }[name]), ...(cell.sheltering && (name === "cloth" || name === "floor") && { UNDER: cell.sheltering.length }) },
      uniforms: { ...own, tint: { value: new T.Vector3(...(GREY[art] ?? [1, 1, 1])) }, bump: { value: bump }, gain: { value: gain }, sheen: { value: { marble: cell.finished ? 0.4 : 0.22, floor: cell.finished ? 0.32 : 0.07, oak: 0.1, timber: 0.1, panel: 0.08, gilt: 0.4 }[name] ?? 0 }, ...(map && { map: { value: map } }), ...(name === "cloth" && cell.fabric && { fabric: { value: picture("fabrics") } }), ...(art && { relief: { value: relief(art) } }), ...(cell.sheltering && { under: { value: cell.sheltering.map((u) => new T.Vector4(...u)) } }) },
      vertexShader: VERT, fragmentShader: FRAG, side: name === "cloth" ? T.DoubleSide : T.FrontSide,
    });
  }
  mats.gilt = new T.ShaderMaterial({ name: "Castle gilt", defines: { ...thick }, uniforms: { ...own, bump: { value: 0 }, gain: { value: 1 }, sheen: { value: 0.75 } }, vertexShader: VERT, fragmentShader: FRAG });
  mats.crystal = new T.ShaderMaterial({ name: "Castle crystal", uniforms: own, transparent: true, depthWrite: false, vertexShader: VERT, fragmentShader: `varying vec3 vAt,vN;varying vec2 vUv;varying vec3 vC;
void main(){vec3 v=normalize(cameraPosition-vAt),n=normalize(vN);float r=pow(1.-abs(dot(v,n)),2.5);float g=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.4,.6,.7)))),40.);gl_FragColor=vec4(vec3(1.,.86,.66)*(r*.7+g),r*.42+g*.8+.03);}` });
  mats.glass = paneMaterial();
  return mats;
}

// The same light, for the modelled furniture in Served.js, which is drawn many at a time.
const VERT_MANY = `varying vec3 vAt,vN;varying vec2 vUv;varying vec3 vC;varying vec4 vDye;
#ifdef COARSE
attribute vec3 color;
#endif
#ifdef USE_INSTANCING
attribute vec4 dye;
#endif
void main(){mat4 k=modelMatrix;vDye=vec4(0.);
#ifdef USE_INSTANCING
 k=k*instanceMatrix;vDye=dye;
#endif
 vec4 w=k*vec4(position,1.);vAt=w.xyz;mat3 q=mat3(k);vN=normalize(q*(normal/vec3(dot(q[0],q[0]),dot(q[1],q[1]),dot(q[2],q[2]))));vUv=uv;vC=vec3(1.);
#ifdef COARSE
 vC=color;
#endif
 gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG_MANY = FRAG.replace("uniform float clock,bump", "varying vec4 vDye;uniform float mean,glow;uniform float clock,bump").replace("vec3 q=(vAt+N", `
#ifndef MAPPED
 c*=gain;
#endif
 c=mix(c,vDye.rgb*dot(c,vec3(.3,.6,.1))/mean,vDye.a);
 vec3 q=(vAt+N`).replace(" gl_FragColor=vec4(o,1.);", " o+=c*glow;\n gl_FragColor=vec4(o,1.);");
export const furnished = (room, map, { gain = 1.5, sheen = 0.08, mean = 0.1, glow = 0 }) => new T.ShaderMaterial({
  name: "Castle furniture", defines: { ...(map ? { MAPPED: 1 } : { COARSE: 1 }), ...(room.haze && { HAZE: 1 }) }, vertexShader: VERT_MANY, fragmentShader: FRAG_MANY,
  uniforms: { ...room.mats.plain.uniforms, gain: { value: gain }, sheen: { value: sheen }, mean: { value: mean }, glow: { value: glow }, ...(map && { map: { value: map } }) },
});

// And for things about the house that go about by themselves: see Works.js.
export const working = (mats, own, n, move, map = null) => new T.ShaderMaterial({
  name: "Castle works", vertexColors: true, defines: { PARTS: n, ...(map ? { MAPPED: 1 } : mats.cloth.uniforms.fabric && { FABRIC: 1 }) }, side: T.DoubleSide, fragmentShader: FRAG, uniforms: { ...mats.plain.uniforms, ...own, sheen: { value: 0.16 }, ...(!map && mats.cloth.uniforms.fabric && { fabric: mats.cloth.uniforms.fabric }), ...(map && { map: { value: map }, gain: { value: 1.7 } }) },
  vertexShader: "varying vec3 vAt,vN;varying vec2 vUv;varying vec3 vC;\n" + move + "void main(){int i=int(part+.5);vAt=(modelMatrix*vec4(about(turn[i],position*place[i].w)+place[i].xyz,1.)).xyz;vN=normalize(mat3(modelMatrix)*about(turn[i],normal));\n#if defined(MAPPED)||defined(FABRIC)\nvUv=uv;\n#else\nvUv=vec2(0.);\n#endif\nvC=color;gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);}",
});

// Leaded windows, as seen from inside: bright by day and a dim blue by night.
let panes;
function paneMaterial() {
  if (panes) return panes;
  const c = document.createElement("canvas"), W = (c.width = 256), H = (c.height = 768), g = c.getContext("2d");
  g.fillStyle = "#b9c4c4"; g.fillRect(0, 0, W, H);
  // Old quarries of glass, no two quite alike.
  let n = 7;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let y = -40; y < H + 40; y += 32) for (let x = 0; x <= W; x += 32) for (const k of [0, 1]) {
    const X = x + k * 16, Y = y + k * 16, v = 165 + r() * 75;
    g.fillStyle = r() < 0.045 ? `rgb(${v * 0.95},${v * 0.82},${v * 0.6})` : `rgb(${v * 0.93},${v},${v * 0.96})`;
    g.beginPath(); g.moveTo(X, Y - 16); g.lineTo(X + 16, Y); g.lineTo(X, Y + 16); g.lineTo(X - 16, Y); g.fill();
  }
  g.strokeStyle = "#1d1a18"; g.lineWidth = 2.4;
  for (let i = -H; i < W + H; i += 32) for (const s of [1, -1]) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s * H, H); g.stroke(); }
  // Stone mullion and transoms.
  g.fillStyle = "#4b443a";
  g.fillRect(W / 2 - 9, 150, 18, H); for (const y of [330, 540]) g.fillRect(0, y, W, 13);
  g.lineWidth = 16; g.strokeStyle = "#4b443a";
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, 175); g.quadraticCurveTo(W / 2 + s * 6, 95, W / 2 + s * 74, 62); g.stroke(); }
  g.beginPath(); g.arc(W / 2, 74, 34, 0, 7); g.stroke();
  g.lineWidth = 12; g.strokeRect(0, 0, W, H);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 6;
  return (panes = new T.ShaderMaterial({ name: "Castle glass", uniforms: { map: { value: map }, skylight }, vertexShader: VERT, fragmentShader: `varying vec2 vUv;varying vec3 vC;uniform sampler2D map;uniform vec3 skylight;
void main(){vec3 t=texture2D(map,vUv).rgb;float lead=smoothstep(.03,.2,dot(t,vec3(.33)));vec3 o=t*vC*(skylight*1.25*lead*mix(.3,1.,clamp(skylight.g*1.6,0.,1.))+.012+.03*clamp(skylight.g,0.,1.))*(.75+.35*vUv.y);gl_FragColor=vec4(1.-exp(-o*1.5),1.);
 #include <colorspace_fragment>
}` }));
}

// Flames and candles of one room, in one draw each.
const card = new T.PlaneGeometry(1, 1);
const FLOAT = "vec3 h=home.xyz;h.y+=lift*sin(clock*.55+home.x*3.1+home.z*1.7)*.16;";
const fire = new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { clock },
  vertexShader: `attribute vec4 home;attribute float lift;uniform float clock;varying vec2 q;varying float seed;
void main(){${FLOAT}q=position.xy;seed=fract(home.x*7.3+home.z*3.9);vec4 v=viewMatrix*vec4(h,1.);float near=smoothstep(.35,1.5,-v.z);v.xy+=q*max(home.w,-v.z*.0017)*4.6*near;v.z+=home.w*.6;gl_Position=projectionMatrix*v;}`,
  fragmentShader: `varying vec2 q;varying float seed;uniform float clock;
void main(){float t=clock*(5.+2.*seed)+seed*40.;vec2 p=q*4.6;p.y-=.16;p.x+=sin(p.y*3.5-t)*.09*(p.y+.4);p.y+=.06*sin(t*1.7);
 float y=clamp((p.y+.5)/1.5,0.,1.),w=.33*sqrt(y)*(1.-y)*2.1+.0001;float body=smoothstep(w,w*.35,abs(p.x))*step(-.5,p.y)*step(p.y,1.);
 vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.86,.5),smoothstep(.9,.1,y))*body*1.9;
 float r=length(q)*2.;c+=vec3(1.,.52,.19)*.26*pow(max(0.,1.-r),2.2)*(1.+.08*sin(t*2.1));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`,
});
const taper = new T.CylinderGeometry(0.5, 0.5, 1, 7).translate(0, -0.5, 0);
const wax = new T.ShaderMaterial({ uniforms: { clock }, vertexShader: `attribute vec4 home;attribute float lift;uniform float clock;varying float y;varying vec3 n;
void main(){${FLOAT}y=position.y;n=normal;vec3 p=position*vec3(.055,.34,.055);p.y-=.03;gl_Position=projectionMatrix*viewMatrix*vec4(h+p,1.);}`,
  fragmentShader: `varying float y;varying vec3 n;void main(){vec3 c=mix(vec3(.62,.5,.34),vec3(1.,.87,.6),pow(1.+y,2.))*(.8+.2*n.x);gl_FragColor=vec4(c*.9,1.);
 #include <colorspace_fragment>
}` });
export function flames(list) {
  const out = [];
  for (const [items, geometry, material, order] of [[list, card, fire, 9], [list.filter((f) => f.candle), taper, wax, 0]]) {
    if (!items.length) continue;
    const g = new T.InstancedBufferGeometry();
    g.index = geometry.index; g.setAttribute("position", geometry.attributes.position); g.setAttribute("normal", geometry.attributes.normal);
    g.setAttribute("home", new T.InstancedBufferAttribute(new Float32Array(items.flatMap((f) => [f.x, f.y, f.z, f.size])), 4));
    g.setAttribute("lift", new T.InstancedBufferAttribute(new Float32Array(items.map((f) => f.lift ?? 0)), 1));
    g.instanceCount = items.length;
    const m = new T.Mesh(g, material);
    m.frustumCulled = false; m.renderOrder = order;
    out.push(m);
  }
  return out;
}
