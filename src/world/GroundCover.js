// What lies on the ground, area by area. Eighteen CC0 Poly Haven scans share one
// array texture, with colour in RGB and the scan's height map in alpha. The
// heights decide which surface shows first where two meet, and give the ground
// its relief. tools/ground.py packs the pictures. air.js lays them out.
import { drop, light } from "../light";
import * as T from "three";
import { willow } from "./layout";
import { lair } from "./Lair";
import { artPath, lampPower } from "../kit";
import { sheet, paintSheet, centre } from "./VillageLand";

const SIZE = light ? 448 : 768;
// Name, mean brightness, and relief: how far its bumps stand up, in centimetres.
const SCANS = [
  ["ganges_river_pebbles", 0.2, 5.5],
  ["coast_sand_04", 0.095, 2],
  ["grass_ground", 0.122, 2.5],
  ["aerial_grass_rock", 0.126, 3],
  ["rocky_trail", 0.234, 3.5],
  ["grass_path_2", 0.236, 2.5],
  ["rock_ground_02", 0.166, 5],
  ["mossy_rock", 0.155, 9],
  ["aerial_rocks_02", 0.128, 30],
  ["leaves_forest_ground", 0.129, 3],
  ["forest_leaves_02", 0.193, 5],
  ["dry_decay_leaves", 0.094, 3],
  ["brown_mud_leaves_01", 0.102, 3],
  ["burned_ground_01", 0.119, 3.5],
  ["leaf_scattered_gravel", 0.06, 3],
  ["wood_chip_path", 0.128, 2.5],
  ["forrest_ground_03", 0.244, 2.5],
  ["snow_02", 0.379, 6],
];
const [PEBBLE, SHINGLE, LAWN, HEATH, TRAIL, VERGE, SCREE, MOSSROCK, CRAG, GOLD, STICKS, RUSSET, SPROUT, BURNT, LEAFGRIT, CHIPS, NEEDLES, SNOW] = SCANS.keys();

const layers = new T.DataArrayTexture(new Uint8Array(SIZE * SIZE * 4 * SCANS.length), SIZE, SIZE, SCANS.length);
layers.colorSpace = T.SRGBColorSpace;
layers.wrapS = layers.wrapT = T.RepeatWrapping;
layers.magFilter = T.LinearFilter;
layers.minFilter = T.LinearMipmapLinearFilter;
layers.generateMipmaps = true;
layers.anisotropy = 8;
const laid = { value: 0 };
const plan = new T.DataTexture(paintSheet(), sheet.texels, sheet.texels);
plan.magFilter = plan.minFilter = T.LinearFilter;
plan.needsUpdate = true;
export const townPlan = { value: plan };
// How far lamplighting time has come, and how many houses have gone to bed.
export const evening = { value: new T.Vector2() };
export const groundUniforms = { layers: { value: layers }, laid, townPlan, lampPower };

// The loading screen waits for these, like every other picture.
export function layGround() {
  const loader = new T.ImageLoader(), canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE * 2;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  let left = SCANS.length;
  SCANS.forEach(([name], layer) => {
    loader.load(artPath("ground/" + name), (image) => {
      pen.drawImage(image, 0, 0, SIZE, SIZE * 2);
      const { data } = pen.getImageData(0, 0, SIZE, SIZE * 2), n = SIZE * SIZE * 4, out = layers.image.data, start = n * layer;
      for (let i = 0; i < n; i += 4) {
        out[start + i] = data[i];
        out[start + i + 1] = data[i + 1];
        out[start + i + 2] = data[i + 2];
        out[start + i + 3] = data[n + i];
      }
      if (--left) return;
      drop(layers);
      layers.needsUpdate = true;
      laid.value = 1;
    });
  });
}

const list = (k) => SCANS.map((s) => s[k].toFixed(3)).join(",");
export const groundHead = `
 precision highp sampler2DArray;
 uniform sampler2DArray layers;uniform float laid;uniform sampler2D townPlan;uniform float lampPower;
 float soaked=0.,lamplight=0.;
 const float mean_[${SCANS.length}]=float[](${list(1)});
 const float bump_[${SCANS.length}]=float[](${list(2)});
 // A scan at unit brightness, so the tint beside each use is its real colour.
 vec4 scan(int i,vec2 p){vec4 t=texture(layers,vec3(p,float(i)));return vec4(t.rgb/mean_[i],(t.a-.5)*bump_[i]);}
 // Slopes of the ground position across the screen, so that a scan can be read
 // inside a branch and still pick the right mip level.
 vec2 gx_,gy_;
 const mat2 turn_=mat2(.8,.6,-.6,.8);
 vec4 read_(int i,vec2 p,vec2 x,vec2 y){vec4 t=textureGrad(layers,vec3(p,float(i)),x,y);return vec4(t.rgb/mean_[i],(t.a-.5)*bump_[i]);}
 // Two turned samples at different scales, traded in patches, hide the repeat.
 vec4 strew(int i,vec2 p,float s,float k){
  k=smoothstep(.42,.58,k);vec4 t=vec4(0.);
  if(k<1.)t+=(1.-k)*read_(i,p*s,gx_*s,gy_*s);
  if(k>0.)t+=k*read_(i,turn_*p*s*.71+.37,turn_*gx_*s*.71,turn_*gy_*s*.71);
  return t;
 }
 // Lay one surface over another, w deep. High spots of the new one come through
 // first. Where it does not show, nothing is read.
 void lay(inout vec3 c,inout float h,int i,vec2 p,float s,float k,vec3 tint,float w){
  w=clamp(w,0.,1.)*laid;
  if(w<.04)return;
  vec4 t=strew(i,p,s,k);
  float m=smoothstep(.12,.88,w+clamp((t.a-h)*.28,-.6,.6)*3.*w*(1.-w));
  c=mix(c,t.rgb*tint*clamp(1.+t.a*.14,.5,1.3),m);h=mix(h,t.a,m);
 }
 float wander(vec2 p){return .5+.25*sin(p.x+1.7*sin(p.y*.73))+.25*sin(p.y*1.17+1.5*sin(p.x*.61));}
 float brook(float z){return 804.-(z+650.)*1.04+32.*sin((z+650.)*.015)-76.*exp(-pow((z+54.)/67.,2.));}
`;
// Shared by everything below. wa changes over about 150 m, wb over 30 m, wc over 7 m.
export const groundStart = `
 gx_=dFdx(uv);gy_=dFdy(uv);
 float wa=wander(uv*.043),wb=wander(uv.yx*.21+7.),wc=wander(uv*.9+3.);
 vec3 lie=inverseTransformDirection(vNormal,viewMatrix);
 float slope=abs(lie.y),rise=(a.r-.08)*9.,swell=0.;
 // Where the snow lies deep nobody sees what is under it, so that is not read at all.
 float open_=1.-yearly.x*smoothstep(.84,.94,slope)*smoothstep(1.,3.,wp.y)*smoothstep(3.,3.6,gd.x);
`;
// Open country: turf, bald heath and scree in place of a single grass.
export const openCountry = `
 vec3 meadow=mix(base,a*vec3(1.02,1.78,2.7),laid);
 lay(meadow,rise,${LAWN},uv,.4,wb,vec3(.062,.075,.034),(.3+.45*wa+.3*(wc-.5))*open_);
 // Straw and moss come and go in broad patches, which also read from a broom.
 if(open_>.01){vec3 broad=mix(scan(${HEATH},uv*.017).rgb,scan(${HEATH},mat2(.8,.6,-.6,.8)*uv*.0061).rgb,.5)/vec3(1.35,.98,.22);
 meadow*=mix(vec3(1.),clamp(broad,.45,1.9),.62*laid);}
 meadow*=mix(vec3(1.),mix(vec3(.84,.97,.9),vec3(1.32,1.06,.92),smoothstep(.3,.75,wb*.6+wa*.4)),laid);
 lay(meadow,rise,${HEATH},uv,.105,wb,vec3(.049,.074,.135),smoothstep(.62,.86,wa*.55+wc*.45)*.8*open_);
 lay(meadow,rise,${SCREE},uv,.33,wc,vec3(.088,.086,.078),smoothstep(.93,.84,slope+(wc-.5)*.07)*open_);
 // Tussocks and hollows a few paces across. They are read from two of the scans' own heights,
 // and shade the hills far beyond where single stones can be made out.
 float afar=length(vViewPosition);
 if(afar<260.&&open_>.01){
  vec4 q1_=scan(${SCREE},uv*.052),q2_=scan(${MOSSROCK},turn_*uv*.021);
  swell=(q1_.a*4.2+q2_.a*3.6)*(1.-smoothstep(90.,260.,afar))*laid*(1.-.7*gd.z)*smoothstep(.8,3.,wp.y);
  meadow*=clamp(1.+swell*.022,.62,1.4);
 }
 base=mix(meadow,base,mix(1.,gd.z*.75,laid));
`;
// Trails between the towns are stony, with worn grass along both edges.
export const trodden = `
 float town=1.-smoothstep(118.,132.,length(uv-vec2(-300.,-150.)));
 lay(base,rise,${VERGE},uv,.62,wc,vec3(.071,.082,.072),(1.-town)*(1.-turf)*.9*(1.-smoothstep(1.7,4.6,gd.x+(wc-.5)*2.6)));
 lay(base,rise,${TRAIL},uv,.41,wb,vec3(.098,.105,.112)*(.82+.4*wc),(1.-town)*(1.-turf)*(1.-smoothstep(1.1,2.7,gd.x+(wc-.5)*.9))*(1.-.5*smoothstep(.6,.85,wander(uv*.47+wb*3.))));
 // Wood chips and mud round Hagrid's door.
 lay(base,rise,${CHIPS},uv,.45,wb,vec3(.062,.062,.055),(1.-smoothstep(7.,14.,length(uv-vec2(138.,62.))+(wc-.5)*9.))*.95);
`;
export const bogBanks = `
 lay(floorColor,rise,${SPROUT},uv,.52,wb,vec3(.036,.043,.036),(1.-max(wet,trod))*smoothstep(.42,.7,wb*.6+wc*.4)*.85);
 lay(floorColor,rise,${STICKS},uv,.33,wa,vec3(.036,.037,.03),(1.-max(wet,trod))*smoothstep(.6,.3,wb)*.7);
`;
// The Forbidden Forest stays as dark as it was. Only what lies there changes.
export const forestFloor = `
 lay(mould,rise,${NEEDLES},uv,.5,wb,vec3(.019,.018,.017),smoothstep(.52,.74,wa*.5+wb*.5)*.9);
 lay(mould,rise,${STICKS},uv,.33,wa,vec3(.017,.0205,.02),smoothstep(.5,.74,1.-wb*.7-wc*.3+.12)*.95);
 lay(mould,rise,${RUSSET},uv,.5,wb,vec3(.013,.0145,.015),pit*(.35+.6*wc));
 lay(mould,rise,${LEAFGRIT},uv,.55,wb,vec3(.03,.031,.032),way);
`;
export const clearingsCover = `
 // Fallen birch leaves lie in drifts under the unicorns' trees.
 float gold=smoothstep(.25,.8,grove.g)*smoothstep(.2,.62,grove.r)*(1.-smoothstep(.2,.8,paved));
 lay(base,rise,${GOLD},uv,.7,wb,vec3(.066,.07,.058),gold*(.52+.55*smoothstep(.35,.7,wb*.55+wc*.45)));
 // The centaurs' moor is thin turf over broken rock.
 float moor=smoothstep(.15,.7,grove.a)*(1.-paved);
 lay(base,rise,${HEATH},uv,.13,wb,vec3(.052,.071,.13),moor*(.6+.5*wa));
 lay(base,rise,${SCREE},uv,.33,wb,vec3(.085,.082,.076),moor*smoothstep(.62,.88,wb*.5+wc*.5)*.85);
 float scorch=length(uv-vec2(${lair.x.toFixed(1)},${lair.z.toFixed(1)}))+(wc-.5)*7.;
 lay(base,rise,${BURNT},uv,.6,wc,vec3(.021,.0205,.02),1.-smoothstep(${(lair.r - 1).toFixed(1)},${(lair.r + 7).toFixed(1)},scorch));
`;
// Water's edge: wet pebbles, then grit, then grass.
export const waterside = `
 float inland=smoothstep(6.,30.,length(uv-vec2(${willow.x.toFixed(1)},${willow.z.toFixed(1)})));
 float strand=wp.y+(wc-.5)*.9+(wb-.5)*1.3;
 lay(base,rise,${SHINGLE},uv,.27,wb,vec3(.105,.098,.08),(1.-smoothstep(1.3,3.9,strand))*inland);
 lay(base,rise,${PEBBLE},uv,.43,wb,vec3(.115,.113,.108),(1.-smoothstep(.35,1.7,strand))*inland);
 base*=mix(1.,.56,laid*(1.-smoothstep(.1,.55,wp.y+(wc-.5)*.25))*step(0.,wp.y));
 float bank=abs(uv.x-brook(uv.y))*.72+(wc-.5)*2.4;
 if(uv.y>-655.&&uv.y<150.&&bank<10.){
  float shaded=mix(1.,.36,under);
  lay(base,rise,${SHINGLE},uv,.27,wb,vec3(.08,.075,.062)*shaded,1.-smoothstep(4.6,8.,bank));
  lay(base,rise,${PEBBLE},uv,.43,wb,vec3(.1,.1,.097)*shaded,1.-smoothstep(3.3,5.8,bank));
 }
`;
// Lichened rock up close, with a second scan of whole crags for the mountains.
export const cliffs = `
 float bare=1.-smoothstep(.64,.86,slope+under*.12);
 vec3 stone=st*vec3(.65,.73,.79);
 if(bare>0.){
  float side=smoothstep(.35,.65,abs(lie.z)/(abs(lie.x)+abs(lie.z)+1e-4));
  vec4 near_=mix(scan(${MOSSROCK},wp.zy*.19),scan(${MOSSROCK},wp.xy*.19),side);
  // Two sizes of crag, so that a whole mountainside shows no grid.
  vec2 face=mix(wp.zy,wp.xy,step(.5,side));
  vec2 fx=mix(dFdx(wp.zy),dFdx(wp.xy),step(.5,side)),fy=mix(dFdy(wp.zy),dFdy(wp.xy),step(.5,side));
  vec4 crag=mix(read_(${CRAG},face*.031,fx*.031,fy*.031),read_(${CRAG},turn_*face*.0083+.2,turn_*fx*.0083,turn_*fy*.0083),.35+.4*wa);
  crag.rgb*=.72+.56*wander(face*vec2(.021,.034)+wb);
  float away=smoothstep(25.,150.,length(vViewPosition));
  vec3 lichen=near_.rgb*vec3(.088,.092,.098);
  vec3 scar=crag.rgb*vec3(.094,.1,.125);
  float worn=near_.a;
  stone=mix(stone,mix(stone*.3+lichen*.72,stone*.3+scar*.7,.25+.6*away),laid);
  rise=mix(rise,worn+crag.a*.35,bare*laid);
 }
 base=mix(base,stone*mix(1.,.5,under),bare);
`;
export const snowfield = `
 float white=smoothstep(222.,351.,wp.y+st.r*47.)*smoothstep(.3,.79,slope);
 if(white>0.){vec4 drift_=strew(${SNOW},uv,.09,wb);base=mix(base,mix(vec3(.89,.9,1.),drift_.rgb*vec3(.8,.83,.92),laid),white);rise=mix(rise,drift_.a,white*laid);snow_=white*laid;}
`;
export const shallows = `
 vec4 cobble=strew(${PEBBLE},wp.xz,.43,wb);
 sand=mix(sand,cobble.rgb*vec3(.2,.21,.18),laid*smoothstep(-4.5,-.4,wp.y+(wc-.5)*2.)*.85);
`;
// Hogsmeade: wet setts, trodden lanes, a stony stream and settled snow. The plan
// holds distances to the paving's edge in metres, so edges stay sharp close up.
export const village = `
 float wintry=1.-smoothstep(108.,205.,length((uv-vec2(${(centre.x + 12).toFixed(1)},${(centre.z + 10).toFixed(1)}))*vec2(1.06,.92))+26.*(wander(uv*.045)-.5));
 vec2 leaf_=(uv-vec2(${sheet.x.toFixed(1)},${sheet.z.toFixed(1)}))/${sheet.size.toFixed(1)}+.5;
 if(leaf_.x>0.&&leaf_.x<1.&&leaf_.y>0.&&leaf_.y<1.){
  vec4 tn=texture2D(townPlan,leaf_);
  float frayed=(wc-.5)*.45+(a.r-.14)*1.6;
  float past=(.5-tn.r)*5.,lane=(.5-tn.b)*5.+frayed*.8,water=(1.-tn.g)*16.;
  float dry=smoothstep(2.4,4.4,water+frayed);
  // Winter turf is dull and brown between the drifts.
  base=mix(base,vec3(dot(base,vec3(.4)))*vec3(1.02,.92,.68),wintry*.62*yearly.x);
  lay(base,rise,${SHINGLE},uv,.27,wb,vec3(.072,.069,.062),(1.-smoothstep(4.4,6.6,water+frayed*1.6))*.95);
  lay(base,rise,${PEBBLE},uv,.43,wb,vec3(.085,.087,.086)*mix(.6,1.,dry),1.-smoothstep(2.6,4.7,water+frayed));
  lay(base,rise,${TRAIL},uv,.41,wb,vec3(.083,.08,.076),1.-smoothstep(-.4,.9,lane));
  float pave=1.-smoothstep(-.1,.16,past+frayed*.3);
  if(pave>0.){
   vec3 setts=mix(texture2D(paving,uv*.29).rgb,texture2D(paving,turn_*uv*.29+.3).rgb,step(.5,wander(uv*.031)));
   // Wheels and boots keep the crown of the street darker and smoother.
   float worn=smoothstep(-.2,-2.2,past);
   setts=mix(vec3(dot(setts,vec3(.36))),setts,.55)*vec3(1.3,1.24,1.2)*mix(.95,.72,worn)*(.86+.28*wb);
   base=mix(base,setts,pave);
   rise=mix(rise,(setts.g-.12)*14.,pave);
   soaked=pave*mix(.42,.86,smoothstep(.45,.7,wander(uv*.31+wb)));
   base*=1.-.3*soaked;
  }
  // Snow lies on the open ground, in the gutters and against the walls.
  float shelf=smoothstep(.6,.86,slope);
  float drift_=smoothstep(.36,.62,.5*wander(uv*.043)+.3*wander(uv*.17+7.)+.1*wb+.1*wc+.25*(.14-a.r));
  float cover_=mix(.1+.9*drift_,.95*smoothstep(-.75,.15,past+(wc-.5)*.9),step(past,0.));
  cover_*=mix(.2+.45*drift_,1.,smoothstep(-.6,.9,lane));
  cover_=mix(cover_,cover_*.55,1.-smoothstep(0.,2.2,past)*smoothstep(-.2,1.2,lane));
  // The town is swept: what lies here is this, not the open country's snow.
  float white_=wintry*shelf*dry*mix(cover_,1.,mix(.68,.4,pave)*yearly.x)*yearly.x;
  bare_=max(bare_,mix(1.,0.,step(wintry,.5)));
  lay(base,rise,${SNOW},uv,.23,wb,vec3(.6,.635,.71),white_);
  soaked*=1.-white_;snow_=max(snow_,smoothstep(.3,.8,white_)*laid);
  lamplight=tn.a;
 } else base=mix(base,vec3(dot(base,vec3(.4)))*vec3(1.02,.92,.68),wintry*.6*yearly.x);
`;
// Relief from the scans' heights. It fades before it would shimmer.
export const relief = `
 {
  float fade=laid*(1.-smoothstep(9.,38.,length(vViewPosition)));
  float wide_=laid*step(.001,abs(swell))*(1.-paved);
  if(fade>0.||wide_>0.){
   vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
   vec3 r1=cross(sy,normal),r2=cross(normal,sx);
   float det=dot(sx,r1);
   vec3 grad=sign(det)*((dFdx(rise)*r1+dFdy(rise)*r2)*fade+(dFdx(swell)*r1+dFdy(swell)*r2)*wide_)*.01;
   normal=normalize(abs(det)*normal-clamp(grad,-abs(det)*1.2,abs(det)*1.2));
  }
 }
`;
