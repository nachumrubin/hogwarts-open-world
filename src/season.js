// The turning year, the weather that belongs to it, and the moon.
//
// `year` runs from 0 to 4: spring, summer, autumn, winter. A season lasts two days and
// begins with the one that it really is outside. Weather comes in fronts: cloud gathers
// for an hour, rain or snow falls out of it, and it clears again.
import * as T from "three";

const SNOW = 17; // Its place among the scans of world/GroundCover.js.

export const NAMES = ["Spring", "Summer", "Autumn", "Winter"];
const DAYS = 2, MOON = 5; // Days in a season, nights from one full moon to the next.
const seededRandom = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const { floor, max, min, exp, abs, sin, cos, PI } = Math;
const ramp = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// x: snow lying, y: leaves on the trees, z: how far they have turned, w: the freshness of spring.
export const yearly = { value: new T.Vector4(0, 1, 1, 0) };
export const turf = { value: new T.Color(1, 1, 1) };
export const sky = { front: 0, fall: 0, mist: 0, snowing: false, moon: 1, night: 0 };
export const moonDir = { value: new T.Vector3(0, 1, 0) }, moonFace = { value: 1 };

const today = () => {
  // Automated checks always see the same season.
  if (navigator.webdriver) return 2.3;
  const now = new Date(), day = (now - new Date(now.getFullYear(), 0, 0)) / 864e5;
  // Spring begins about the 80th day of the year.
  return (((day - 80 + 365) % 365) / 365) * 4;
};
export const season = { year: today(), start: today(), day: 0, fixed: "Turning", get name() { return NAMES[floor(this.year) % 4]; } };
const HELD = { Spring: 0.6, Summer: 1.5, Autumn: 2.5, Winter: 3.5 };

const spring = new T.Color(0.93, 1.14, 0.8), summer = new T.Color(1, 1, 1), autumn = new T.Color(1.16, 0.97, 0.76), winter = new T.Color(1.0, 0.9, 0.74);
function dress(y) {
  yearly.value.set(
    max(ramp(2.92, 3.22, y), 1 - ramp(0, 0.2, y) - (y > 1 ? 1 : 0)),
    y < 1 ? ramp(0.12, 0.75, y) : 1 - ramp(2.4, 2.96, y),
    y < 1 ? 0 : ramp(1.85, 2.3, y),
    ramp(0.1, 0.5, y) * (1 - ramp(0.95, 1.3, y)),
  );
  const s = [spring, summer, autumn, winter], a = (y + 3.5) % 4, i = floor(a);
  turf.value.copy(s[i]).lerp(s[(i + 1) % 4], ramp(0.25, 0.75, a - i));
}

// The plan for a day, the same whenever it is asked for: [begins, ends, how heavy].
const plans = new Map();
function plan(day, quarter) {
  const key = day * 4 + quarter;
  if (!plans.has(key)) {
    const r = seededRandom(day * 7919 + quarter * 131 + 17), wet = [0.5, 0.24, 0.62, 0.66][quarter], fronts = [];
    const first = 2 + r() * 11, long = [1.6, 1.1, 3.4, 4.2][quarter];
    if (r() < wet) fronts.push([first, first + long * (0.7 + r() * 0.8), 0.55 + r() * 0.45]);
    if (r() < wet * 0.55) { const at = first + 7 + r() * 2.5; if (at < 20) fronts.push([at, min(22.3, at + long * (0.5 + r() * 0.6)), 0.5 + r() * 0.5]); }
    // Some days are only grey.
    const dull = r() < [0.25, 0.12, 0.4, 0.4][quarter] ? [r() * 14, 5 + r() * 5, 0.4 + r() * 0.3] : null;
    plans.set(key, { fronts, dull, mist: r() < [0.35, 0.15, 0.6, 0.3][quarter] ? 0.6 + r() * 0.4 : 0 });
  }
  return plans.get(key);
}

const want = { front: 0, fall: 0, mist: 0 };
const FIXED = { Clear: [0, 0, 0], Cloudy: [0.85, 0, 0], Mist: [0.25, 0, 1], Rain: [1, 1, 0], Snow: [1, 1, 0] };
let hour = null, began = false;
export function turnYear(p, dt) {
  if (hour !== null && p.hour < hour - 12) season.day++;
  hour = p.hour;
  const goal = season.fixed === "Turning" ? (season.start + (season.day + p.hour / 24) / DAYS) % 4 : HELD[season.fixed];
  // Choosing another season plays the months between in a few seconds.
  let gap = (goal - season.year + 4) % 4;
  if (!began) season.year = goal;
  else season.year = (season.year + (gap > 3.9 ? 0 : min(gap, max(gap * 0.6, 0.12) * dt))) % 4;
  dress(season.year);

  const quarter = floor(season.year) % 4, d = plan(season.day, quarter), h = p.hour;
  if (p.climate === "Dynamic") {
    want.front = d.dull ? d.dull[2] * ramp(d.dull[0] - 1.5, d.dull[0], h) * ramp(d.dull[0] + d.dull[1] + 1.5, d.dull[0] + d.dull[1], h) : 0;
    want.fall = 0;
    for (const [a, b, k] of d.fronts) {
      want.front = max(want.front, (0.6 + 0.4 * k) * ramp(a - 1.3, a - 0.15, h) * ramp(b + 1.2, b + 0.1, h));
      want.fall = max(want.fall, k * ramp(a - 0.1, a + 0.35, h) * ramp(b, b - 0.4, h));
    }
    want.mist = d.mist * ramp(3, 5.5, h) * ramp(9.6, 7.2, h) * (1 - want.fall);
    sky.snowing = yearly.value.x > 0.4;
  } else {
    [want.front, want.fall, want.mist] = FIXED[p.climate] ?? FIXED.Clear;
    sky.snowing = p.climate === "Snow";
  }
  const k = began ? 1 - exp(-dt * 0.9) : 1;
  for (const n in want) sky[n] += (want[n] - sky[n]) * k;
  p.weather = p.climate !== "Dynamic" ? p.climate : sky.fall > 0.12 ? (sky.snowing ? "Snow" : "Rain") : sky.mist > 0.4 ? "Mist" : sky.front > 0.4 ? "Cloudy" : "Clear";
  began = true;

  // A new day starts at noon for the moon, so it does not change overnight.
  const nights = season.day + (h < 12 ? -1 : 0), phase = (((nights + 0) % MOON) + MOON) % MOON;
  sky.moon = 0.5 + 0.5 * cos((phase / MOON) * 2 * PI);
  if (p.moon === "Full") sky.moon = 1;
  moonFace.value = p.moon === "Full" ? 0 : phase / MOON;
  sky.night = 1 - ramp(-0.19, 0.05, sin(((h - 6) * PI) / 12));
}
export const fullMoon = () => sky.moon > 0.95 && sky.night > 0.8;

// ---- what the year does to anything that stands outdoors
export const DRY = /^(Highland Railway|Express|Kings Cross|Player|Person|Villager|Teacher|Hogsmeade$|dove|cat|hound|goose|Peaks|Highlands|Shack inside|Tunnel)/;
const head = "uniform vec4 yearly;uniform vec3 seasonal;float bare_=0.,snow_=0.;float hash_(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}float soft_(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash_(i),hash_(i+vec2(1.,0.)),f.x),mix(hash_(i+vec2(0.,1.)),hash_(i+1.),f.x),f.y);}\n";
const wide = "vec3 at_=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;";
const LEAF = `#include <color_fragment>
 float leafy_=step(diffuseColor.r/max(vColor.r,.01)*1.03,diffuseColor.g/max(vColor.g,.01));
 if(leafy_>.5&&hash_(floor(vMapUv*96.)+vColor.rg*50.)>yearly.y)discard;
 float bright_=diffuseColor.g/max(vColor.g,.01);
 vec3 green_=mix(vec3(.17,.30,.085),vec3(.25,.34,.1),fract(vColor.r*37.));
 green_=mix(green_,vec3(.31,.5,.12),yearly.w*.8);
 diffuseColor.rgb=mix(bright_*vec3(.62,.52,.42),bright_*mix(green_,vColor.rgb,yearly.z),leafy_);`;
// The trees of the hills (world/HillTrees.js). Their pictures say where there is wood and where
// leaves, and how bright each is, and the models keep no colour of their own either.
const TURNED = `vec3 green_=mix(vec3(.17,.30,.085),vec3(.25,.34,.1),fract(vColor.r*37.));
 green_=mix(mix(green_,vec3(.31,.5,.12),yearly.w*.8),vColor.rgb,yearly.z);`;
const PHOTO = (kind) => `vec3 c_=texture2D(map,vMapUv).rgb;
 bool leaf_=c_.b>.34;${kind === "leaf" ? "if(hash_(floor(vMapUv*vec2(420.,170.)))>yearly.y)leaf_=false;" : ""}
 if(!leaf_&&c_.g<.17)discard;
 diffuseColor.a=1.;
 if(leaf_){${kind === "leaf" ? TURNED : "vec3 green_=vColor.rgb*vec3(1.35,1.05,.58);"}diffuseColor.rgb=c_.r*c_.r*green_*${kind === "leaf" ? "2.1" : "1.5"};}
 else{float w_=clamp((c_.g-.43)/.57,.36,1.);diffuseColor.rgb=w_*w_*${kind === "leaf" ? "(wood_>1.5?vec3(.8,.74,.66):vec3(.8,.7,.56))" : "(wood_>1.5?vec3(.9,.58,.4):vec3(.78,.62,.5))"};}`;
const SPRAY = `bool wood_=false;
 #ifdef WHOLE
 vec3 bark_=texture2D(wood,vMapUv).rgb;wood_=abs(vLeafy.z-.5)<.2;
 #endif
 if(!wood_&&vMapUv.y<.5&&vLeafy.y>yearly.y)discard;
 ${TURNED}
 // Small in the picture, a sprig would fade away between its needles. It may not.
 if(!wood_&&diffuseColor.a<mix(vMapUv.y>.5?.5:.42,.13,smoothstep(8.,70.,length(vViewPosition))))discard;
 diffuseColor.a=1.;
 if(vMapUv.y>.5)green_=vColor.rgb*vec3(1.35,1.05,.58);
 diffuseColor.rgb=vLeafy.z>.7?vec3(.12,.09,.06):diffuseColor.rgb*vLeafy.x*green_*(vMapUv.y>.5?1.9:2.1);
 #ifdef WHOLE
 if(wood_)diffuseColor.rgb=mix(vec3(dot(bark_,vec3(.3,.6,.1))),bark_,.62)*.8*vLeafy.x;
 #endif`;
const OLD = `float old_=step(diffuseColor.b,diffuseColor.r*.97)*step(diffuseColor.r*1.1,diffuseColor.g);
 if(old_>.5&&hash_(floor(vMapUv*140.)+floor(hp.xz*.4))>.36+.64*yearly.y)discard;
 float dim_=dot(diffuseColor.rgb,vec3(.333)),kind_=hash_(floor(hp.xz/17.));
 diffuseColor.rgb=mix(diffuseColor.rgb,dim_*mix(vec3(2.1,.92,.28),mix(vec3(1.9,1.3,.36),vec3(1.5,1.08,.62),step(.7,kind_)),step(.38,kind_)),old_*yearly.z*.8);
 diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,1.35,.8),old_*yearly.w);`;
// Deep snow rounds off the stones beneath it and has a grain of its own.
const GROUND = `float deep_=max(cap_,snow_);if(deep_>.01){normal=normalize(mix(normal,normalize(vNormal),deep_*.8));if(cap_>.01)laid_*=clamp(read_(${SNOW},g_*.31,gx_*.31,gy_*.31).g,.6,1.35);}`;
// Where the sun does not reach, snow is lit by the blue of the sky. Where it does, a grain here
// and there is a mirror turned just right, and as you move others take over. The glints
// follow the snow in wobble-fx by dxu (MIT, see CREDITS.md), one cell to a pixel.
const LYING = (kind) => `if(snow_>.02){
 vec3 sun_=reflectedLight.directDiffuse;float lit_=smoothstep(.02,.26,dot(sun_,vec3(.333)));
 // A little short of white, so that prints and glints have somewhere to go.
 reflectedLight.directDiffuse*=1.-.2*snow_*lit_;
 reflectedLight.indirectDiffuse*=mix(vec3(1.),mix(vec3(.83,.96,1.2),vec3(1.03,1.,.97),lit_),snow_);
 ${kind !== "ground" ? "" : `float far_=length(vViewPosition);
 if(lit_>.1&&far_<30.){
  float size_=.013*exp2(ceil(max(0.,log2(far_*.52))));vec2 c_=wp.xz/size_,i_=mod(floor(c_),1021.);
  vec3 r_=fract(i_.xyx*vec3(.1031,.1030,.0973));r_+=dot(r_,r_.yzx+33.33);r_=fract((r_.xxy+r_.yzz)*r_.zyx);
  vec3 facet_=normalize((viewMatrix*vec4((r_.x-.5)*2.4,1.,(r_.y-.5)*2.4,0.)).xyz),half_=normalize(directionalLights[0].direction+normalize(vViewPosition));
  float blaze_=smoothstep(.986,.998,dot(facet_,half_))*step(.45,r_.z)*smoothstep(.27,.08,length(fract(c_)-.35-.3*r_.zx));
  reflectedLight.directSpecular+=sun_*blaze_*(2.+14.*r_.z*r_.z)*smoothstep(.3,.46,dot(diffuseColor.rgb,vec3(.333)))*snow_*smoothstep(30.,12.,far_)*mix(vec3(1.),vec3(1.25,1.,.8)+vec3(-.5,0.,.6)*r_.x,.35);
 }`}
 }
`;
const FINAL = (kind) => `{
 ${wide}
 ${kind === "laden" ? "" : `
 if(yearly.x>.004){
 float up_=(vec4(normal,0.)*viewMatrix).y;
 vec2 g_=at_.xz+at_.y*vec2(.31,.23);float n_=soft_(g_*.19)*.5+soft_(g_*1.1+7.)*.32+soft_(g_*5.3)*.18;
 float s_=yearly.x*smoothstep(.35,.7,at_.y);
 float cap_=${kind === "blade" ? "s_*.62" : kind === "straw" ? "s_*smoothstep(.35,.8,n_)*.55" : kind === "needle" || kind === "leaf" ? "s_*(.18+.72*smoothstep(.25,.75,n_))*smoothstep(.0,.5,vMapUv.y+.3)*.85" : kind === "old" ? "s_*smoothstep(.45,.95,up_+(n_-.5)*.5)*.74*mix(.1,1.,smoothstep(.007,.03,dot(diffuseColor.rgb,vec3(.333))))" : kind === "ground" ? "smoothstep(0.,.2,slope-.66+(n_-.5)*.42-clamp(rise,-2.,5.)*.022-(1.-s_)*1.1)" : "smoothstep(.0,.3,up_-.5+(n_-.5)*.5-(1.-s_)*1.15)"};
 cap_*=1.-bare_;
 vec3 laid_=vec3(.52,.58,.69)*(.86+.28*n_);
 ${kind === "ground" ? GROUND : ""}
 diffuseColor.rgb=mix(diffuseColor.rgb,laid_,cap_*.95);
 snow_=max(snow_,cap_);
 }`}
 }`;
export function weathered(m, object) {
  if (m.userData.dry || m.transparent || object.isSkinnedMesh) return null;
  // Leaves that say how they take the seasons do so wherever they stand.
  if (!m.userData.season) for (let o = object; o; o = o.parent) if (DRY.test(o.name) || o.userData.indoor) return null;
  const kind = m.userData.season ?? (m.userData.grass ? "blade" : "");
  return {
    key: "year " + kind,
    apply(s) {
      s.uniforms.yearly = yearly; s.uniforms.seasonal = turf;
      let f = head + s.fragmentShader;
      if (m.userData.photographed) f = f.replace("#include <map_fragment>", "").replace("#include <color_fragment>", PHOTO(kind));
      else if (kind === "spray") f = f.replace("#include <color_fragment>", SPRAY);
      else if (kind === "leaf") f = f.replace("#include <color_fragment>", LEAF);
      if (kind === "old") f = f.replace("#include <map_fragment>", "#include <map_fragment>\n" + OLD);
      if (kind === "blade" || kind === "straw" || kind === "under") f = f.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb*=seasonal;");
      s.fragmentShader = f.replace(/#include <lights_(lambert|phong|physical)_fragment>/, (all) => FINAL(kind) + "\n" + all)
        .replace("#include <lights_fragment_end>", (all) => all + "\n" + LYING(kind));
    },
  };
}
