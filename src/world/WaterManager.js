import { light, lowly } from "../light";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import {
  scene,
  camera,
  clock,
  day,
  texture,
  rock,
  add,
  flush,
  plain,
  MIRROR,
  BANKS,
} from "../kit";
import { height, rand, PI, seeded, range, pick } from "../land";
import { lakeBasin, peatBasin, streamChannel, streamX, streamY } from "./layout";
import { pool } from "./SanctuaryLand";
import { brook, brookWidth, tarn } from "./VillageLand";
import { optics, underside } from "./Optics";

function basin({x, y, z, width, length}, columns, rows) {
  const g = new T.PlaneGeometry(width, length, columns, rows);
  const p = g.attributes.position;
  g.setAttribute(
    "basin",
    new T.Float32BufferAttribute(
      Array.from(
        { length: p.count },
        (_, i) => y - height(x + p.getX(i), z - p.getY(i)),
      ),
      1,
    ),
  );
  return g;
}
function channel() {
  const { start, end, width } = streamChannel;
  const g = new T.PlaneGeometry(width, end - start, 10, end - start);
  const p = g.attributes.position,
    depth = [];
  for (let i = 0; i < p.count; i++) {
    const z = (start + end) / 2 - p.getY(i),
      x = p.getX(i) + streamX(z),
      y = streamY(z);
    p.setXYZ(i, x, y, z);
    depth.push(y - height(x, z));
  }
  g.setAttribute("basin", new T.Float32BufferAttribute(depth, 1));
  return g;
}

// Hogsmeade's stream, draped along its curve. "rush" marks the steep, broken water.
function millstream() {
  const across = 8, xyz = [], uv = [], depth = [], rush = [], index = [];
  const run = brook.filter((p) => Math.hypot(p.x - tarn.x, p.z - tarn.z) > tarn.r * 0.8);
  run.forEach((p, i) => {
    const a = run[Math.max(0, i - 2)], b = run[Math.min(run.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z);
    const half = brookWidth(p.s) + 0.55, fall = Math.max(0, (a.y - b.y) / l - 0.018) * 7;
    for (let k = 0; k <= across; k++) {
      const u = (k / across - 0.5) * 2 * half, x = p.x - ((b.z - a.z) / l) * u, z = p.z + ((b.x - a.x) / l) * u;
      xyz.push(x, p.y, z);
      uv.push(u, p.s);
      depth.push(p.y - height(x, z));
      rush.push(Math.min(1, fall + 0.14 + 0.14 * Math.sin(p.s * 0.31)));
      if (i && k) {
        const q = i * (across + 1) + k;
        index.push(q - across - 2, q - across - 1, q, q - across - 2, q, q - 1);
      }
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("basin", new T.Float32BufferAttribute(depth, 1));
  g.setAttribute("rush", new T.Float32BufferAttribute(rush, 1));
  g.setIndex(index);
  return g;
}

function banks() {
  const boulder = new T.DodecahedronGeometry(1, 1);
  const reed = new T.ConeGeometry(0.022, 1, 4);
  for (let z = -646; z < 106; z += range(0.55, 2.8)) {
    for (const side of [-1, 1]) {
      const edge =
        3.3 + 0.74 * Math.sin(z * 0.14 + side) + 0.39 * Math.cos(z * 0.67);
      const s = range(0.24, 1.28),
        x = streamX(z) + side * edge;
      if (height(x, z) > streamY(z) + 2.7) continue;
      for (let j = 0; j < 4; j++) {
        const r = s * range(0.41, 1),
          X = x + range(-1, 1),
          Z = z + range(-0.66, 0.66);
        add(
          boulder,
          rock,
          pick([0x858179, 0x989488, 0x757860]),
          X,
          Math.min(streamY(Z)+1.1, Math.max(streamY(Z) - r * 0.4, height(X, Z) - r * 0.46)),
          Z,
          r * 1.36,
          r * 0.81,
          r,
          range(0, PI),
          range(-0.42, 0.42),
          0.2,
        );
      }
      if (rand() < 0.3)
        for (let k = 0; k < 20; k++) {
          const X = x + side * range(0.3, 1.3),
            Z = z + range(-0.5, 0.5),
            h = range(0.25, 0.91);
          add(
            reed,
            plain,
            pick([0x666c35, 0x76813b, 0x96914c]),
            X,
            height(X, Z) + h * 0.43,
            Z,
            1,
            h,
            1,
            range(0, PI),
            range(-0.52, 0.52),
          );
        }
    }
  }
  const before = scene.children.length;
  flush(false);
  for (const o of scene.children.slice(before)) if (o.geometry.type === "ConeGeometry") lowly(o, 26);
}

const vertex = `
 attribute float basin;
 varying float meters; varying vec3 wp; varying vec2 flow;
 varying vec4 proj;
 #ifdef BROOK
 attribute float rush; varying float broken;
 #endif
 uniform sampler2D wave; uniform float clock;
 #ifdef LAKE
 uniform mat4 textureMatrix;
 #endif
 void main(){
   meters=basin;
   wp=(modelMatrix*vec4(position,1.)).xyz;
   flow=wp.xz;
   #ifdef BROOK
   flow=vec2(uv.x,uv.y-clock*1.9);
   broken=rush;
   #elif defined(STREAM)
   flow=vec2(uv.x*9.6,wp.z-clock*1.68);
   #endif
   #ifdef LAKE
   proj=textureMatrix*vec4(position,1.);
   #endif
   #if defined(LAKE) || defined(BELOW)
   float swell=texture2D(wave,wp.xz/36.).g-.5;
   wp.y+=.38*swell*smoothstep(0.,3.,meters)*smoothstep(.18,1.,abs(cameraPosition.y));
   #endif
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`;
const fragment = `
 uniform sampler2D wave,skyMap,tDiffuse;
 uniform float clock,day,rain,sunAngle,skyPower;
 uniform vec3 sunDir,wake;
 varying float meters; varying vec3 wp; varying vec2 flow; varying vec4 proj;
 #ifdef BROOK
 varying float broken;
 #endif
 void main(){
   float dist=distance(cameraPosition,wp);
   vec3 V=normalize(cameraPosition-wp);
   vec2 a=texture2D(wave,flow/18.).ba-.5;
   vec2 b=texture2D(wave,flow.yx/6.3+a*.022-clock*.009).ab-.5;
   vec2 c=texture2D(wave,flow/1.42+b*.04+clock*.025).ba-.5;
   vec2 n=(a*.39+b*.27+c*(.21+rain*.3))*(1.-.61*smoothstep(40.,480.,dist));
   float foam=0.;
   #ifdef STREAM
   n*=1.19;
   float turbulent=texture2D(wave,flow/4.5+b*.12).r;
   foam=smoothstep(.27,.84,turbulent+.27*abs(a.y))*(1.-.74*smoothstep(.2,1.8,meters));
   #ifdef BROOK
   foam=smoothstep(.62-.42*broken,.95-.3*broken,turbulent+.3*abs(a.y)+.22*(1.-smoothstep(.0,.3,meters)))*(.45+.55*broken);
   #endif
   #elif defined(PEAT)
   n*=.36;
   #elif defined(POOL)
   n*=.3;
   #else
   vec2 diff=wp.xz-wake.xz;
   float r=length(diff);
   float pulse=smoothstep(-5.,.4,wake.y)*exp(-.09*r);
   n+=diff/max(.1,r)*sin(3.4*r-clock*6.)*pulse*.32;
   foam=pulse*smoothstep(.17,.53,texture2D(wave,wp.xz/7.+a*.08).r)*.85;
   foam+=.28*(1.-smoothstep(.0,.65,abs(meters)))*smoothstep(-.05,.22,b.r+c.y);
   #endif
   vec3 N=normalize(vec3(n.x,1.,n.y));
   #ifdef BELOW
   ${underside}
   #else
   vec3 R=reflect(-V,N);
   float F=.022+.978*pow(1.-clamp(dot(V,N),0.,1.),5.);
   #ifdef LAKE
   vec2 uv=proj.xy/proj.w;
   vec3 mirror=texture2D(tDiffuse,clamp(uv+n*vec2(.12,.27),.002,.998)).rgb;
   vec3 deep=vec3(.008,.03,.04);
   #else
   vec2 env=vec2(.61+(atan(R.x,-R.z)-sunAngle)/6.283,.50+max(0.,asin(clamp(R.y,0.,1.))-.14)/3.14159);
   vec3 mirror=texture2D(skyMap,env).rgb*(day*.68+.06)*mix(vec3(.29,.35,.28),vec3(1.),smoothstep(.0,.43,R.y));
   vec3 deep=vec3(.013,.105,.092);
   #ifdef PEAT
   deep=vec3(.046,.049,.024);
   #endif
   #ifdef POOL
   // The banks and trees close in on every side, so low angles mirror foliage.
   mirror*=mix(vec3(.30,.36,.17),vec3(.86,.92,.9),smoothstep(.22,.62,R.y+n.x*.8));
   #endif
   #endif
   float depth=max(0.,meters)/max(.19,V.y);
   float opacity=1.-exp(-depth*.33);
   vec3 body=mix(vec3(.068,.245,.192),deep,smoothstep(0.,6.,depth));
   #ifdef PEAT
   body=deep;
   opacity=max(.62,opacity);
   #endif
   #ifdef POOL
   // Spring water: clear at the edge, blue-green over the deep middle.
   body=mix(vec3(.10,.21,.13),vec3(.018,.12,.115),smoothstep(.2,2.6,depth));
   #endif
   #ifdef BROOK
   // Clear hill water, a little brown from the peat, over a dark bed.
   body=mix(vec3(.115,.125,.092),vec3(.022,.048,.047),smoothstep(.05,.75,meters));
   #endif
   body*=(.12+.88*day)*(.89+.36*n.x);
   float glint=pow(max(dot(R,sunDir),0.),320.)*(1.-rain)*day;
   float alpha=mix(.19+.78*opacity,1.,max(F,foam));
   #ifdef LAKE
   // A Highland loch: brown with peat at the edge, then dark.
   float absorption=1.-exp(-depth*.3);
   body=mix(vec3(.085,.085,.05),vec3(.012,.036,.046),smoothstep(.3,7.,depth));
   body*=(.12+.88*day)*(.89+.36*n.x);
   alpha=mix(.07+.92*absorption,1.,max(F,foam));
   #endif
   vec3 col=mix(body,mirror*vec3(.88,.95,.98),min(1.,(F+.065)/alpha));
   col+=glint*mix(vec3(2.3,2.,1.64),vec3(3.,1.4,.46),skyPower);
   col=mix(col,vec3(.75,.88,.82)*(.08+.92*day),foam);
   gl_FragColor=vec4(col,alpha);
   #endif
   #include <colorspace_fragment>
 }`;

export function createWater(skyPower, sunAngle, rain, sunDir) {
  // Retain the landscape seed formerly consumed by the 256² noise map.
  for (let i = 0; i < 256 * 256 * 2; i++) rand();
  const shared = {
    clock,
    day,
    skyPower,
    sunAngle,
    rain,
    skyMap: { value: texture("sky") },
    sunDir,
    wake: { value: new T.Vector3(0, -50, 0) },
  };
  seeded(414, banks);
  const render = optics(shared);
  const surface = basin(lakeBasin, ...(light ? [120, 104] : [220, 190]));
  const lake = new Reflector(surface, {
    textureWidth: light ? 512 : 768,
    textureHeight: light ? 512 : 432,
    clipBias: 0.001,
    multisample: 0,
  });
  lake.camera.layers.set(MIRROR);
  Object.assign(lake.material.uniforms, shared);
  Object.assign(lake.material, {
    vertexShader: vertex,
    fragmentShader: fragment,
    defines: { LAKE: 1 },
    transparent: true,
  });
  lake.rotation.x = -PI / 2;
  lake.position.set(lakeBasin.x, lakeBasin.y, lakeBasin.z);
  scene.add(lake);
  function water(g, kind, x, y, z, more) {
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: shared,
        defines: { [kind]: 1, ...more },
        transparent: kind !== "BELOW",
        side: kind === "BELOW" ? T.BackSide : T.DoubleSide,
      }),
    );
    if (kind !== "STREAM") mesh.rotation.x = -PI / 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  const ceiling = water(surface, "BELOW", lakeBasin.x, lakeBasin.y, lakeBasin.z);
  water(channel(), "STREAM", 0, 0, 0);
  water(millstream(), "STREAM", 0, 0, 0, { BROOK: 1 }).name = "Hogsmeade stream";
  water(basin({ ...tarn, width: tarn.r * 2.5, length: tarn.r * 2.5 }, 36, 36), "POOL", tarn.x, tarn.y, tarn.z).name = "Hogsmeade tarn";
  water(basin(peatBasin, 96, 84), "PEAT", peatBasin.x, peatBasin.y, peatBasin.z);
  water(basin(pool, 54, 46), "POOL", pool.x, pool.y, pool.z).name = "Sanctuary pool";
  const reflect = lake.onBeforeRender,
    pos = new T.Vector3(),
    rot = new T.Quaternion();
  let updated = -20, turn = 0, inside = false;
  lake.onBeforeRender = function (...args) {
    // Seldom from far away, where the lake is a sliver. Near it every time, for a mirror drawn only
    // now and then makes the frames uneven, and that is seen as a tremble.
    const off = Math.hypot(Math.max(0, Math.abs(camera.position.x - lakeBasin.x) - lakeBasin.width / 2), Math.max(0, Math.abs(camera.position.z - lakeBasin.z) - lakeBasin.length / 2));
    if (inside || (off > 60 && ++turn % 2) || (off > 60 && clock.value - updated < Math.min(1.5, off / 200) && clock.value >= updated)) return;
    if (
      pos.distanceToSquared(camera.position) < 0.008 &&
      rot.angleTo(camera.quaternion) < 0.002 &&
      clock.value - updated < (shared.wake.value.y > -4 ? 0.055 : 0.35) &&
      clock.value >= updated
    )
      return;
    if (light) { if (camera.position.y < 12) lake.camera.layers.enable(BANKS); else lake.camera.layers.disable(BANKS); }
    updated = clock.value;
    pos.copy(camera.position);
    rot.copy(camera.quaternion);
    reflect.apply(this, args);
  };
  return (renderer, squid, indoors) => {
    const below = camera.position.y < 0;
    lake.visible = !below;
    inside = indoors;
    ceiling.visible = below;
    shared.wake.value.copy(squid);
    render(renderer, indoors);
  };
}
