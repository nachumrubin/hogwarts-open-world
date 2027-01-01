import { glimmer } from "./player/glim";
import { AIR, dawnMist, lamps, lumen, luminous } from "./lumen";
import { blaze } from "./world/Whizbangs";
import { weathered, yearly, turf, sky as heaven, moonDir, moonFace } from "./season";
import { willow } from "./world/layout";
import {chunks,biome} from './world/TerrainManager'
import { cover as coverArea, paintCover } from "./world/SanctuaryLand";
import { paintWood, shadeAt } from "./world/WoodLand";
import { shroud } from "./world/HollowLand";
import * as G from "./world/GroundCover";
import * as T from "three";
import {CSM} from 'three/addons/csm/CSM.js'
import { shadowRings, rings, farthest } from './shadows'
import {createWater} from './world/WaterManager'
export const lake=()=>createWater(skyPower,sunAngle,rain,sunDir)
import { scene, camera, texture, clock, day, paint, light as trim } from "./kit";
import { light as phone } from "./light";
import {
  height,
  path,
  noise,
  clamp,
  abs,
  rand,
  smooth,
  sin,
  cos,
  PI,
  max,
  min,
} from "./land";
import { before } from "./quiet";
// Lamplight under a station roof.
export const fill = { value: 0 };
export const skyPower = { value: 0 },
  sunAngle = { value: 0 },
  rain = { value: 0 },
  submerged = { value: 0 },
  shade = { value: 0 },
  // Towards the sun, for everything that shines, glints or casts a shadow.
  sunDir = { value: new T.Vector3(0, 1, 0) };
// How far the lamps are lit: hardly at all by day, half way at dusk.
// How deep in a cloud the eye is.
export const veil = { value: 0 };
export const burning = () => 0.1 + 0.9 * max(1 - day.value, skyPower.value * 0.6, rain.value * 0.45);
// What a material did before the sky took it over, for those who make another out of it.
export const unbound = new WeakMap();
const lamplit = new T.Color(0xffdcae), tinge = new T.Color(), gilt = new T.Color(0xffa85c);
export function sky(renderer) {
  const front = { value: 0 };
  scene.fog = new T.FogExp2(0xffebd4, 0.0013);
  const sun = new T.DirectionalLight(),
    ambient = new T.HemisphereLight();
  scene.add(ambient)
  const csm=new CSM({camera,parent:scene,cascades:3,maxFar:farthest,mode:"custom",customSplitsCallback:rings,shadowMapSize:1024,lightMargin:300})
  // The wide rings are drawn seldom, so a computer can have them finer. A phone needs the memory.
  if(!phone)csm.lights.forEach((light,i)=>{if(i)light.shadow.mapSize.setScalar(2048)})
  for(const light of csm.lights){
    light.shadow.bias=-.00023
    light.shadow.normalBias=.13
  }
  const cast=shadowRings(csm,camera)
  const seen=new WeakSet()
  function bind(m,o){
    if(!m||seen.has(m)||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial))return
    seen.add(m)
    const original=m.onBeforeCompile,year=weathered(m,o),key=m.customProgramCacheKey()+(year?year.key:'')
    unbound.set(m,[original,m.customProgramCacheKey()])
    csm.setupMaterial(m)
    const setup=m.onBeforeCompile
    m.onBeforeCompile=function(shader,r){original.call(this,shader,r);year?.apply(shader);glimmer(shader);luminous(shader,m);
      // The brightest sunlit surfaces roll off softly instead of clipping.
      shader.fragmentShader=shader.fragmentShader.replace("#include <tonemapping_fragment>","gl_FragColor.rgb=min(gl_FragColor.rgb,.55)+.45*(1.-exp(-max(gl_FragColor.rgb-.55,0.)/.45));\n#include <tonemapping_fragment>")
      setup.call(this,shader,r)}
    m.customProgramCacheKey=()=>key
    m.needsUpdate=true
  }
  const adopt=o=>{Array.isArray(o.material)?o.material.forEach(m=>bind(m,o)):bind(o.material,o)}
  // Before anything's program is built, not after, or it would be built twice.
  before.building=adopt
  let aspect=0,fov=0,checked=-10
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  const dome = new T.Mesh(
    new T.SphereGeometry(2600, 48, 28),
    new T.ShaderMaterial({
      uniforms: {
        sky: { value: texture("sky") },
        day,
        sunAngle,
        skyPower,
        rain,
        submerged,
        shade,
        moonDir,
        moonFace,
        front,
        sunDir,
        haze: { value: scene.fog.color }, veil, airy: lumen.airy, airSun: lumen.airSun, airGlow: lumen.airGlow,
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: AIR + `varying vec3 dir; uniform sampler2D sky;uniform float day,sunAngle,skyPower,rain,submerged,shade,moonFace,front,veil;uniform vec3 moonDir,sunDir,haze;
 void main(){
 vec3 d=normalize(dir);float a=atan(d.x,-d.z)-sunAngle;
 vec2 uv=vec2(.61+a/6.283185,.50+max(0.,asin(d.y)-.14)/3.141593);
 vec3 col=texture2D(sky,uv).rgb;
 float dist=length(vec2(sin(a*.5)*2.,d.y-sunDir.y));
 // The photograph was taken at sundown. By day its orange belongs neither to the clouds nor the horizon.
 float grey=dot(col,vec3(.26,.6,.14)),orange=smoothstep(-.06,.16,col.r-col.b)*(1.-skyPower);
 col=mix(col,vec3(.9,.98,1.08)*max(grey,.36+.3*exp(-max(d.y,0.)*5.)),orange*.92);
 col=mix(col,pow(col,vec3(.86,.84,.8))*1.3,1.-skyPower);
 vec3 evening=col*vec3(1.26,.84,.70)+vec3(.58,.27,.065)*exp(-dist*3.)+vec3(.13,.049,.025);
 col=mix(col,evening,skyPower);
 col+=vec3(1.,.72,.29)*(.35*exp(-dist*11.)+1.8*smoothstep(.017,.011,dist))*skyPower;
 float high=acos(clamp(dot(d,sunDir),-1.,1.));
 col+=vec3(1.,.95,.84)*(.3*exp(-high*4.5)+.5*exp(-high*22.)+2.*smoothstep(.02,.012,high))*(1.-skyPower);
 float stars=step(.9987,fract(sin(dot(floor(d*570.),vec3(24.3,53.8,91.57)))*338.3));
 col=mix(vec3(.004,.009,.026)+.045*col+stars*.53,col,day);
 // The moon, lit from the side the month says, with its seas and a soft ring about it.
 float md=dot(d,moonDir);
 if(day<.9&&md>.9){
  vec3 mx=normalize(cross(vec3(0.,1.,0.),moonDir)),my=cross(moonDir,mx);
  vec2 q=vec2(dot(d,mx),dot(d,my))/.046;float r2=dot(q,q),full=.5+.5*cos(moonFace*6.2832);
  float glow_=exp(-max(0.,sqrt(r2)-1.)*.75)*.3+exp(-max(0.,sqrt(r2)-1.)*.16)*.075*smoothstep(.9,.975,md);
  col+=vec3(.55,.66,.9)*glow_*full*(1.-day)*(1.-.8*front);
  if(r2<1.){
   vec3 n=vec3(q,sqrt(1.-r2));float w=moonFace*6.2832;
   float lit=smoothstep(-.06,.14,dot(n,vec3(sin(w),0.,cos(w))));
   float seas=.5+.5*sin(q.x*4.1+sin(q.y*5.3)*1.3)*sin(q.y*3.7+1.2+sin(q.x*3.1));
   vec3 face=vec3(1.,.97,.88)*(.92-.34*smoothstep(.45,.85,seas))*(.75+.25*n.z);
   col=mix(col,mix(vec3(.012,.018,.035),face,lit),smoothstep(1.,.94,r2)*(1.-day)*(1.-.88*front));
  }
 }
 col=mix(col,vec3(.46,.51,.55)*(.08+.92*day),front*.86);
 // The far land fades into the foot of the sky.
 vec3 air=airlight(d,haze);
 col=mix(col,air,.88*exp(-max(d.y,0.)*13.)*(1.-.45*skyPower));
 col=mix(col,haze,veil);
 col=mix(col,vec3(.04,.29,.33)*(.3+day),submerged);
 // Under the hollow's roof the eye finds only dull scraps of sky.
 col=mix(col,vec3(dot(col,vec3(.33)))*vec3(.30,.36,.34),shade);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  dome.renderOrder = 4;
  scene.add(dome);
  let last = -900,
    anchor = new T.Vector3(0, 0, 0);
  return (hour, weather) => {
    const t = ((hour - 6) * PI) / 12,
      light = smooth(-0.19, 0.19, sin(t)),
      warm = (1 - smooth(0.18, 0.73, sin(t))) * light;
    const wet = max(heaven.fall, heaven.front * 0.8, heaven.mist * 0.45);
    front.value = max(heaven.front, heaven.mist * 0.45);
    day.value = light;
    skyPower.value = warm;
    // It rises in the north-east, stands in the south at noon and sets in the north-west, as in a Scottish summer.
    // Past noon it already stands to the west of south, so that it rakes across a front rather than flattening it.
    sunAngle.value = PI - (PI - 0.66) * cos(t) - 0.62 * max(0, sin(t));
    rain.value = wet;
    trim(burning());
    const underwater = camera.position.y < 0;
    submerged.value = +underwater;
    // The water column attenuates the view before the far shore.
    const horizon = underwater ? 220 : 3500;
    if (camera.far !== horizon) {
      camera.far=horizon;
      camera.updateProjectionMatrix();
      cast.fit();
    }
    dome.position.copy(camera.position);
    // Down the line the sky is drawn nearer, so it hides the far edge of the Highlands behind.
    dome.scale.setScalar(camera.position.z > 1420 ? 0.55 : 1);
    const fog = scene.fog;
    fog.color
      .set(0x152439)
      .lerp(new T.Color(0xa9c3d8), light)
      .lerp(new T.Color(0xcdbfba), warm * 0.91)
      .lerp(new T.Color(0x9baeb6), wet * light);
    fog.density =
      0.00131 - (camera.position.z < 1300 ? 0.00017 * light * (1 - warm) : 0) +
      (1 - light) * 0.00068 +
      heaven.mist * 0.0035 + wet * 0.00105 + (heaven.snowing ? heaven.fall * 0.0032 : 0);
    if (underwater) {
      fog.color.set(0x11505a).multiplyScalar(0.27 + light * 0.73);
      fog.density = 0.005;
    }
    // The shade is lit by the blue of the sky, and a little by the ground.
    ambient.color.set(0xaccbff).lerp(new T.Color(0xc3d9fa), light).lerp(new T.Color(0xb3b6ee), warm);
    ambient.groundColor.set(0x82726e);
    // Barely any daylight reaches the floor of Aragog's Hollow.
    moonDir.value.set(cos(t), 0.44, 0.32 + 0.3 * (1 - light)).normalize();
    const dark = shadeAt(camera.position.x, camera.position.y, camera.position.z);
    shade.value = dark;
    ambient.intensity = (0.43 + light * (0.9 + 0.25 * dark)) * (1 - dark * 0.52) + fill.value * (0.35 + 1.15 * (1 - light));
    if (fill.value) ambient.color.lerp(lamplit, 0.75 * (1 - light));
    if (blaze.power > 0.01 && clock.value - blaze.seen < 0.3) { ambient.color.lerp(blaze.hue, 0.55 * blaze.power); ambient.intensity += 0.9 * blaze.power; }
    sun.color
      .set(0xb7d7ff)
      .lerp(new T.Color(0xfff3e0), light)
      .lerp(new T.Color(0xffa650), warm);
    // By a full moon you can see your shadow.
    sun.intensity = (0.3 + 0.62 * heaven.moon * (1 - light) + light * (4.9 - 0.8 * dark) * (1 - 0.32 * yearly.value.x)) * (1 - wet * 0.76) * (1 - dark * 0.45) * (underwater ? 0.58 : 1);
    // At dusk the light passes from the sun to the moon.
    const up = smooth(0.05, 0.4, light), low = max(0.05, 0.17 + 1.1 * sin(t));
    sunDir.value.set(sin(sunAngle.value), 0.17 + 1.1 * sin(t), -cos(sunAngle.value)).normalize();
    if (abs(hour - last) > 0.13 || camera.position.distanceTo(anchor) > 130) {
      last = hour;
      anchor.copy(camera.position);
      sun.target.position.set(anchor.x, 0, anchor.z - 55);
      sun.position
        .copy(sun.target.position)
        .add(
          new T.Vector3(cos(t), 0.44, 0.32 + 0.3 * (1 - light)).normalize()
            .lerp(new T.Vector3(sin(sunAngle.value), low, -cos(sunAngle.value)).normalize(), up)
            .normalize()
            .multiplyScalar(530),
        );
      csm.lightDirection.subVectors(sun.target.position,sun.position).normalize()
    }
    if(clock.value-checked>1){
      scene.traverse(adopt)
      checked=clock.value
    }
    if(aspect!==camera.aspect||Math.abs(fov-camera.fov)>.5){
      aspect=camera.aspect;fov=camera.fov;cast.fit()
    }
    for(const light of csm.lights){
      light.intensity=sun.intensity
      light.color.copy(sun.color)
    }
    lumen.airSun.value.copy(csm.lightDirection).negate()
    lumen.airHue.value.copy(sun.color).multiplyScalar(sun.intensity*(1-dark*.8))
    lumen.airGlow.value.copy(fog.color).lerp(tinge.set(0xfff2dc).lerp(gilt,warm),light*(.42+.45*warm)*(1-wet*.85)*(1-dark)).multiplyScalar(1+.22*light*(1-wet))
    lumen.airy.value.set(underwater?0:1-lumen.indoors,warm,light,light*.55*(1-wet)*(1-dark)*(underwater?0:1))
    lumen.airMist.value=dawnMist(hour)*(1-dark)
    lamps(camera.position,underwater?0:burning())
    camera.updateMatrixWorld()
    cast.update(clock.value)
  };
}
// Fallen leaves, then the mud of the trails and waterline.
const cover = new T.DataTexture(paintCover(), coverArea.texels, coverArea.texels);
cover.magFilter = cover.minFilter = T.LinearFilter;
cover.needsUpdate = true;
const woodMap = new T.DataTexture(paintWood(), 1024, 1024);
woodMap.magFilter = woodMap.minFilter = T.LinearFilter;
woodMap.needsUpdate = true;
const bogTextures = ["forest_leaves_03", "brown_mud_03"];
export function terrain() {
  for (const key of [
    "sparse_grass",
    "forest_ground_04",
    "rock_face_03",
    "mossy_cobblestone",
    ...bogTextures,
    "forrest_ground_01",
  ])
    texture(key);
  G.layGround();
  const m = new T.MeshStandardMaterial({roughness:1})
  m.userData.season = "ground"
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G.groundUniforms, {
      clock,
      zones:{value:biome},grass: { value: texture("sparse_grass") },
      soil: { value: texture("forest_ground_04") },
      cliff: { value: texture("rock_face_03") },
      paving: { value: texture("mossy_cobblestone") },
      litter: { value: texture(bogTextures[0]) },
      mud: { value: texture(bogTextures[1]) },
      moss: { value: texture("forrest_ground_01") },
      cover: { value: cover },
      woods: { value: woodMap },
    });
    s.vertexShader =
      "varying vec3 wp;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n wp=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      shroud + "uniform float clock;uniform sampler2D grass,soil,cliff,paving,zones,litter,mud,moss,cover,woods;varying vec3 wp;\n" + G.groundHead +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
 vec2 uv=wp.xz; vec4 mask=texture2D(zones,uv/2500.+.5); vec3 gd=vec3(5.*(1.-mask.r),.83,mask.g*.65+mask.b*.43+mask.a*.97);
 vec3 a=texture2D(grass,uv*.178).rgb,b=texture2D(soil,uv*.2).rgb;
 vec3 st=texture2D(cliff,(uv+wp.y*vec2(.37,1.))*.067).rgb;
 vec3 rd=mix(texture2D(paving,uv*.24).rgb,b,.64)*vec3(1.62,1.47,1.3);
 vec3 base=mix(a*vec3(1.36,1.68,1.15),b*.61,gd.z)*gd.y*gd.y*1.5;
 ${G.groundStart}${G.openCountry}
 float paved=1.-smoothstep(1.45,3.12,gd.x+(a.r-.12)*4.);
 vec2 field=(uv-vec2(-580.,50.)).yx;
 float turf=1.-smoothstep(.99,1.1,length(field/vec2(34.,55.)));
 base=mix(base,mix(rd,b*vec3(1.1,.96,.81),gd.z),paved*(1.-turf));
 ${G.trodden}
 base=mix(base,a*vec3(1.12,2.4,1.59)*(.88+.18*smoothstep(-.3,.3,cos(field.y*.52))),turf);
 // Scuffed earth and contact shade follow the terrain under the roots.
 vec2 roots=uv-vec2(${willow.x.toFixed(1)},${willow.z.toFixed(1)});
 float scuff=length(roots)+(a.r-.14)*9.;
 base=mix(base,b*vec3(.86,.73,.56),1.-smoothstep(6.,12.,scuff));
 base*=.52+.48*smoothstep(1.7,5.7,length(roots*vec2(.56,1.)));
 // Thestral Bog: leaf litter on the banks, mud on the trails and near the water.
 vec4 grove=texture2D(woods,uv/2500.+.5);
 float ragged=(a.r-.14)*1.6;
 float bog=smoothstep(.25,.6,grove.b+ragged);
 if(bog>0.){
 // A second, turned sample at another scale hides the repeat.
 float drift=smoothstep(.35,.65,texture2D(soil,uv*.013).r*1.9);
 vec3 leaf=mix(texture2D(litter,uv*.31).rgb,texture2D(litter,mat2(.8,.6,-.6,.8)*uv*.19).rgb,drift);
 vec3 mire=mix(texture2D(mud,uv*.27).rgb,texture2D(mud,mat2(.6,.8,-.8,.6)*uv*.16).rgb,1.-drift);
 float wet=1.-smoothstep(22.1,23.3,wp.y+(leaf.r-.2)*1.6);
 float trod=paved*.85;
 vec3 floorColor=mix(leaf*vec3(.95,.9,.8),mire*vec3(1.,.93,.84),max(wet,trod));
 ${G.bogBanks}
 floorColor*=1.-.42*wet;
 base=mix(base,floorColor,bog);
 }
 // The whole forest floor is black leaf mould, with trodden earth along the paths.
 vec2 lair=uv-vec2(880.,100.);
 float pit=1.-smoothstep(58.,84.,length(lair)+(a.r-.14)*50.);
 float under=max(pit,smoothstep(.2,.62,grove.r+ragged)*(1.-.72*smoothstep(.3,.8,grove.g+ragged))*(1.-bog));
 if(under>0.){
 float turnover=smoothstep(.35,.65,texture2D(soil,uv*.019).r*1.9);
 vec3 mould=mix(texture2D(litter,uv*.29).rgb,texture2D(litter,mat2(.8,.6,-.6,.8)*uv*.17).rgb,turnover)*vec3(.62,.57,.5);
 mould=mix(mould,texture2D(mud,uv*.23).rgb*vec3(.5,.47,.42),smoothstep(.45,.75,texture2D(soil,uv*.033).g*1.9));
 float way=1.-smoothstep(.7,2.1,abs(lair.y+.35*sin(uv.x*.5))+(b.r-.2)*3.)*1.;
 way*=(1.-smoothstep(-14.,-6.,lair.x))*step(-92.,lair.x);
 way=max(way,1.-smoothstep(1.2,2.9,gd.x+(b.r-.2)*3.));
 mould=mix(mould,texture2D(mud,uv*.3).rgb*vec3(.72,.66,.58),way*.8);
 ${G.forestFloor}
 base=mix(base,mould*mix(1.25,1.05,den(wp)),under);
 }
 ${G.clearingsCover}
 // The unicorn sanctuary: deep turf and moss, a worn track and a damp shore.
 vec2 glen=(uv-vec2(${coverArea.x.toFixed(1)},${coverArea.z.toFixed(1)}))/${coverArea.size.toFixed(1)};
 if(max(abs(glen.x),abs(glen.y))<.49){
 vec4 kind=texture2D(cover,glen+.5);
 float shift=smoothstep(.3,.7,texture2D(soil,uv*.017).r*1.9);
 vec3 turfy=mix(texture2D(moss,uv*.23).rgb,texture2D(moss,mat2(.8,.6,-.6,.8)*uv*.13).rgb,shift);
 // Broad patches of richer and drier growth keep it from reading as a lawn.
 float patchy=smoothstep(.25,.75,.5+.3*sin(uv.x*.21+sin(uv.y*.17)*2.)+.3*sin(uv.y*.27+sin(uv.x*.13)*1.7)+(a.r-.14)*2.);
 turfy*=mix(vec3(.33,.46,.20),vec3(.56,.56,.25),patchy);
 vec3 earth=mix(b*vec3(.82,.74,.62),texture2D(mud,uv*.31).rgb*vec3(.86,.78,.66),.55);
 vec3 fallen=mix(texture2D(litter,uv*.31).rgb*vec3(.9,.86,.72),b*.66,.35);
 // Moss and leaf litter grade into the brown forest floor.
 float green=smoothstep(.25,.8,kind.g+(turfy.g-.2)*.9);
 base=mix(base,fallen,smoothstep(.02,.45,kind.g));
 base=mix(base,turfy,green);
 base=mix(base,turfy*vec3(1.22,1.04,.78),kind.a*.85);
 base=mix(base,earth,smoothstep(.25,.75,kind.r+(b.r-.2)*.8));
 base=mix(base,earth*vec3(.52,.55,.5),kind.b);
 }
 base=mix(base,mix(b*vec3(2.2,2.35,1.8),base,smoothstep(.2,4.,wp.y)),1.-laid);
 // Turf takes the colour of the season. Snow is thin on paths and under the trees.
 base*=mix(vec3(1.),seasonal,1.-smoothstep(.6,1.,paved));
 bare_=max(paved*.6,max(under*.5,bog*.35));
 ${G.waterside}${G.cliffs}${G.snowfield}${G.village}
 if(wp.y<0.){
 vec2 p=wp.xz*2.3;
 vec2 n=p+sin(p.yx*1.4+clock*.83)+.33*cos(p*3.1-clock);
 float f=pow(1.-abs(sin(n.x+.58*sin(n.y))+cos(n.y+clock*.4))*.5,12.);
 vec3 sand=vec3(.37,.34,.23)*(.65+st.r+.08*sin(p.x*2.+sin(p.y)));
 ${G.shallows}
 // Seen from above the bed is brown. Its colours show only once you are down among them.
 float dived=step(cameraPosition.y,0.);
 base=mix(base*mix(vec3(.8,.85,.7),vec3(.55,1.73,1.66),dived),sand*mix(.6,1.,dived),smoothstep(.76,.96,slope)*smoothstep(-18.,-1.,wp.y));
 base+=vec3(.19,.29,.23)*f*mix(.12,1.,dived);
 }
 diffuseColor.rgb*=base;`,
      ).replace("#include <normal_fragment_maps>", G.relief)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,.3,soaked);")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.5,.17)*lamplight*lampPower*3.2;");
  };
  chunks(scene,m);
}
