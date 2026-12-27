// What hangs in Hogsmeade's air: chimney smoke, low mist, lamp haloes and snow.
// All of it moves in the vertex shaders, so none of it costs work per frame.
import * as T from "three";
import { scene, clock, day, lampPower, glowTexture } from "../kit";
import { cloud } from "../exhaust";

// Camera-facing cards in one draw. Each has a home, a phase and four traits.
function cards(list, material, body) {
  const g = new T.InstancedBufferGeometry(), plane = new T.PlaneGeometry();
  g.index = plane.index;
  g.setAttribute("position", plane.getAttribute("position"));
  g.setAttribute("uv", plane.getAttribute("uv"));
  g.instanceCount = list.length;
  g.setAttribute("home", new T.InstancedBufferAttribute(Float32Array.from(list.flatMap((c) => [c.x, c.y, c.z, c.phase ?? 0])), 4));
  g.setAttribute("trait", new T.InstancedBufferAttribute(Float32Array.from(list.flatMap((c) => c.trait)), 4));
  const { map, paint, ...rest } = material;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, ...rest,
    uniforms: { map: { value: map }, clock, day, lampPower, fogColor: { value: scene.fog.color }, haze: { value: 0 } },
    vertexShader: `attribute vec4 home,trait;varying vec2 vUv;varying float fade,far;uniform float clock,haze,lampPower;
 void main(){vUv=uv;vec3 at=home.xyz;float size=1.,spin=0.;fade=1.;
 ${body}
 vec4 mv=viewMatrix*vec4(at,1.);far=-mv.z;
 mv.xy+=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*position.xy*size;
 gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D map;uniform vec3 fogColor;uniform float day,haze,lampPower;varying vec2 vUv;varying float fade,far;
 void main(){vec4 t=texture2D(map,vUv);${paint}
 #include <colorspace_fragment>
 }`,
  }));
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () => { mesh.material.uniforms.fogColor.value = scene.fog.color; mesh.material.uniforms.haze.value = scene.fog.density; };
  mesh.renderOrder = 6;
  scene.add(mesh);
  return mesh;
}

const lit = "vec3 tone=mix(vec3(.05,.06,.085),vec3(.8,.8,.83),day);vec3 col=mix(tone*(.72+.4*t.r),fogColor,1.-exp(-haze*haze*far*far));";
export function chimneySmoke(chimneys) {
  const puff = cloud();
  const smoke = chimneys.flatMap((c, n) => Array.from({ length: 11 }, (_, i) => ({ ...c, phase: i / 11 + n * 0.137, trait: [0.055 + 0.012 * ((n * 7) % 3), 0.8 + 0.12 * ((n * 5) % 4), i * 2.4 + n, 0] })));
  return cards(smoke, { map: puff, paint: lit + "gl_FragColor=vec4(col,t.a*fade);" }, `
 float age=fract(clock*trait.x+home.w);
 float gust=.8+.35*sin(clock*.21+home.x*.02);
 at+=vec3(2.6*gust,6.4,1.5*gust)*vec3(age*age*2.1+.12*age,pow(age,.82),age*age*1.6)*trait.y;
 at.x+=.35*sin(age*7.+trait.z)*age;
 size=mix(.42,3.7,pow(age,.85))*trait.y;spin=trait.z+age*.8;
 fade=smoothstep(0.,.09,age)*pow(1.-age,1.5)*.5;`);
}

export function villageAir(chimneys, lamps, mists) {
  const puff = cloud(), parts = [];
  parts.push(chimneySmoke(chimneys));
  parts.push(cards(mists, { map: puff, paint: lit + "gl_FragColor=vec4(col,t.a*fade*smoothstep(6.,26.,far));" }, `
 at.x+=6.*sin(clock*.017+home.w*6.);at.z+=7.*sin(clock*.013+home.w*9.);at.y+=.5*sin(clock*.05+home.w*4.);
 size=trait.x;spin=.25*sin(clock*.02+home.w*7.);fade=trait.y;`));
  parts.push(cards(lamps.map((l, i) => ({ ...l, phase: i * 0.37, trait: [l.size, 1, l.lamp ? 1 : 0, 0] })), {
    map: glowTexture(), blending: T.AdditiveBlending,
    paint: "gl_FragColor=vec4(vec3(1.,.55,.2)*t.a*fade*exp(-haze*far*.6),1.);",
  }, "size=trait.x*(.6+.4*trait.y);fade=trait.y*mix(lampPower,1.,.6*trait.z)*mix(.34,.5,trait.z)*(1.+.05*sin(clock*7.+home.w*20.)*sin(clock*3.1+home.w*11.));"));

  // Snow falls round the camera, in a box that wraps as it moves.
  const count = 3400, seeds = new Float32Array(count * 4);
  let r = 91;
  for (let i = 0; i < seeds.length; i++) seeds[i] = (r = (r * 16807) % 2147483647) / 2147483647;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute("seed", new T.BufferAttribute(seeds, 4));
  const fall = { value: 0 }, tall = { value: 600 };
  const flakes = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock, day, fall, tall },
    vertexShader: `attribute vec4 seed;uniform float clock,fall,tall;varying float fade;
 void main(){vec3 box=vec3(38.,22.,38.);
 vec3 p=seed.xyz*box+vec3(clock*.75+.5*sin(clock*.7+seed.w*40.),-clock*(.85+.6*seed.w),clock*.34+.5*cos(clock*.6+seed.w*70.));
 p=mod(p-cameraPosition,box)-box*.5+cameraPosition;
 vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;
 fade=smoothstep(.5,1.6,d)*(1.-smoothstep(12.,19.,d))*step(seed.w,fall);
 gl_PointSize=clamp(tall*(.022+.026*fract(seed.w*17.))/max(d,.1),1.,9.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float day;varying float fade;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.16,.2,.29),vec3(.9,.93,1.),day),fade*.85*(1.-smoothstep(.18,.5,r)));
 #include <colorspace_fragment>
 }`,
  }));
  flakes.frustumCulled = false;
  flakes.renderOrder = 7;
  scene.add(flakes);
  const update = (distance, amount) => {
    for (const p of parts) p.visible = distance < 900;
    fall.value = amount;
    flakes.visible = amount > 0.01;
    tall.value = innerHeight * 0.9;
  };
  // The second trait of a halo is how brightly its lamp burns.
  return Object.assign(update, { halo: parts[2].geometry.getAttribute("trait") });
}
