// Everything that falls through the air: rain, snow, autumn leaves and spring petals.
// Each is one draw, in a box that wraps round the camera, moved entirely on the graphics card.
import * as T from "three";
import { scene, camera, clock, day } from "../kit";
import { height } from "../land";
import { roomAt } from "../castle/Frame";
import { sky, yearly } from "../season";
import { wood } from "./WoodLand";
import { deckAt } from "./VillageLand";
import { sheltered } from "./LineLand";
import { underGlass } from "../castle/Greenhouses";

const { min, max, exp } = Math;
export function falling() {
  const seeds = (n, m) => { let r = 91; return Float32Array.from({ length: n * m }, () => (r = (r * 16807) % 2147483647) / 2147483647); };
  const make = (o) => { o.frustumCulled = false; o.renderOrder = 7; o.visible = false; scene.add(o); return o; };
  const tall = { value: 600 }, fog = { value: scene.fog.color };
  const wrap = (box) => `vec3 box=${box};p=mod(p-cameraPosition,box)-box*.5+cameraPosition;`;

  // Rain: short streaks, slanted with the wind.
  const N = 2600, s = seeds(N, 4), both = new Float32Array(N * 8), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { both.set(s.subarray(i * 4, i * 4 + 4), i * 8 + k * 4); end[i * 2 + k] = k; }
  const wet = new T.BufferGeometry();
  wet.setAttribute("position", new T.BufferAttribute(new Float32Array(N * 6), 3));
  wet.setAttribute("seed", new T.BufferAttribute(both, 4));
  wet.setAttribute("end", new T.BufferAttribute(end, 1));
  const rainfall = { value: 0 };
  const rain = make(new T.LineSegments(wet, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { clock, day, amount: rainfall },
    vertexShader: `attribute vec4 seed;attribute float end;uniform float clock,amount;varying float fade;
 void main(){float v=15.+5.*seed.w;vec3 p=seed.xyz*vec3(34.,20.,34.)+vec3(1.6,-v,.9)*mod(clock,400.);${wrap("vec3(34.,20.,34.)")}
 p+=end*vec3(-.06,.62,-.034);vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;fade=smoothstep(.6,2.,d)*(1.-smoothstep(10.,17.,d))*step(seed.w,amount)*(.35+.65*end);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float day;varying float fade;void main(){gl_FragColor=vec4(mix(vec3(.2,.26,.36),vec3(.78,.86,.95),day),fade*.42);}` })));

  const drift = (count, box, size, motion, paint, blend = {}) => {
    const g = new T.BufferGeometry(), amount = { value: 0 };
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("seed", new T.BufferAttribute(seeds(count, 4), 4));
    const o = make(new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, ...blend, uniforms: { clock, day, tall, amount, fog },
      vertexShader: `attribute vec4 seed;uniform float clock,amount,tall;varying float fade;varying vec4 own;varying float turn;
 void main(){own=fract(seed*vec4(17.,31.,47.,61.));turn=clock*(1.4+own.x*2.)+own.y*6.28;vec3 p=seed.xyz*${box}+${motion};${wrap(box)}
 vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z,far_=${box}.x*.5;
 fade=smoothstep(.6,1.8,d)*(1.-smoothstep(far_*.62,far_*.98,d))*step(seed.w,amount);
 gl_PointSize=clamp(tall*${size}/max(d,.1),1.,26.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform float day;varying float fade,turn;varying vec4 own;void main(){vec2 q=gl_PointCoord-.5;${paint}
 #include <colorspace_fragment>
 }` })));
    return { o, amount };
  };
  const snow = drift(4200, "vec3(38.,22.,38.)", "(.02+.026*own.x)", "vec3(clock*.9+.5*sin(clock*.7+seed.w*40.),-clock*(.95+.6*seed.w),clock*.4+.5*cos(clock*.6+seed.w*70.))",
    "gl_FragColor=vec4(mix(vec3(.16,.2,.29),vec3(.9,.93,1.),day),fade*.9*(1.-smoothstep(.18,.5,length(q))));");
  // A leaf turns over as it comes down, so it looks thin and then broad.
  const tumble = "float c=cos(turn),s=sin(turn);q=mat2(c,-s,s,c)*q;q.y/=.22+.3*abs(sin(turn*1.7));float in_=1.-smoothstep(.4,.46,length(q)+.12*abs(q.x));if(in_*fade<.05)discard;";
  const leaves = drift(620, "vec3(44.,18.,44.)", "(.085+.06*own.x)", "vec3(clock*.8+1.1*sin(clock*.9+seed.w*40.),-clock*(.75+.6*seed.w),clock*.35+1.1*cos(clock*.8+seed.w*70.))",
    tumble + "vec3 c_=mix(mix(vec3(.55,.2,.04),vec3(.62,.38,.06),own.z),vec3(.36,.2,.08),step(.7,own.w));gl_FragColor=vec4(c_*(.1+.9*day)*(.75+.4*q.x),in_*fade);");
  const petals = drift(260, "vec3(40.,14.,40.)", "(.045+.025*own.x)", "vec3(clock*.7+.9*sin(clock*.8+seed.w*40.),-clock*(.4+.3*seed.w),clock*.3+.9*cos(clock*.7+seed.w*70.))",
    tumble + "gl_FragColor=vec4(mix(vec3(.95,.75,.82),vec3(.97,.95,.9),own.z)*(.1+.9*day),in_*fade*.9);");

  let share = 1;
  const set = ({ o, amount }, v) => { amount.value = v; o.visible = v > 0.01; };
  return (dt, p) => {
    const c = camera.position, dry = p.y < 0 || p.ride || !!roomAt(p.x, p.y, p.z) || (p.y < 82 && !!underGlass(p.x, p.z)) || (p.z > 1400 && sheltered(p.x, p.z));
    const ground = height(c.x, c.z), w = wood(c.x, c.z), low = max(0, min(1, (ground + 46 - c.y) / 20));
    // The canopy takes most of what falls on the deep wood.
    share += ((dry ? 0 : 1 - 0.62 * w * low) - share) * (dry ? 1 : 1 - exp(-dt * 2));
    tall.value = innerHeight * 0.9;
    rainfall.value = sky.snowing ? 0 : sky.fall * share;
    rain.visible = rainfall.value > 0.01;
    set(snow, sky.snowing ? sky.fall * share : 0);
    const y = yearly.value, shedding = min(1, 4 * y.y * (1 - y.y) + 0.22 * y.z * y.y);
    set(leaves, dry ? 0 : shedding * low * (0.35 + 0.65 * min(1, w + 0.45)) * (ground > 2 ? 1 : 0.4) * (deckAt(c.x, c.z) > 0 ? 0.4 : 1));
    set(petals, dry ? 0 : y.w * low * 0.8 * (1 - w));
  };
}
