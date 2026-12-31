// The castle's ghosts: pearly, see-through, and in no need of doors. Two modelled
// nobles, made by tools/cast.py, stand for all of them. Each drifts along a round
// of its own, straight through the walls, and stops to talk or to look at you.
import * as T from "three";
import { scene, clock } from "./kit";
import { loadPerson } from "./people";
import { level, roomAt } from "./castle/Frame";

const ASIDE = new T.Vector3(0.15, 0, 1).normalize(), tip = new T.Quaternion();
const { sin, cos, PI, hypot, min, max, exp, atan2 } = Math;

// The hem never hangs still.
const SWAY = `float low_=smoothstep(1.,.05,position.y);
 transformed.x+=low_*low_*.05*sin(position.y*7.+time_*1.7+own_.w);transformed.z+=low_*low_*.05*cos(position.y*6.+time_*1.3+own_.w);`;
function outline(rest) {
  const m = new T.MeshBasicMaterial({ colorWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.time_ = clock;
    s.uniforms.own_ = { value: rest };
    s.vertexShader = "uniform float time_;uniform vec4 own_;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n " + SWAY);
  };
  m.customProgramCacheKey = () => "ghost outline";
  return m;
}
// Silver where the cloth was light, clear where you look straight through, and
// brightest along the edges. The hem thins out into mist.
function spectral(map, blood, rest) {
  const m = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.time_ = clock;
    s.uniforms.own_ = { value: rest };
    s.vertexShader = "varying vec3 vRest,vEye,vOut;uniform float time_;uniform vec4 own_;\n" + s.vertexShader
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vec3 still_=position;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
 vRest=position;${SWAY}`)
      .replace("#include <project_vertex>", "#include <project_vertex>\n vEye=-mvPosition.xyz;vOut=normalize(transformedNormal);");
    // Basic materials skip normals unless something asks for them.
    s.vertexShader = s.vertexShader.replace("#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )", "#if 1");
    s.fragmentShader = "varying vec3 vRest,vEye,vOut;uniform float time_;uniform vec4 own_;\n" + s.fragmentShader.replace("#include <map_fragment>", `
 vec3 c_=texture2D(map,vMapUv).rgb;float l_=mix(.42,pow(dot(c_,vec3(.3,.5,.2)),.62),.6);
 float rim_=pow(1.-abs(dot(normalize(vOut),normalize(vEye))),2.2);
 float face_=smoothstep(own_.x-.42,own_.x-.2,vRest.y);
 vec3 pearl_=mix(vec3(.2,.3,.4),vec3(.86,.95,1.),clamp(l_*1.15,0.,1.))+rim_*vec3(.35,.45,.5);
 float mark_=0.;
 ${blood ? `// The Baron never washed: silver stains down the front.
 vec2 q_=vRest.xy*vec2(44.,27.)+vec2(sin(vRest.y*21.),sin(vRest.x*31.))*.9;float drop_=sin(q_.x)*sin(q_.y+sin(q_.x*.7)*2.)+.4*sin(q_.x*2.3+1.)*sin(q_.y*1.9);
 float stain_=smoothstep(.55,.75,drop_+.35-length((vRest.xy-vec2(.03,1.2))*vec2(2.6,1.7)))*smoothstep(0.,.08,vRest.z)*smoothstep(1.5,1.42,vRest.y);
 mark_=stain_;pearl_=mix(pearl_,vec3(.93,1.,1.08),stain_);` : ""}
 float veil_=.5+.5*sin(vRest.y*9.-time_*.9+own_.w)*sin(vRest.x*7.+time_*.6);
 float a_=(.12+.17*l_+.44*rim_+.2*face_+.06*veil_+.4*mark_)*smoothstep(.0,.62,vRest.y);
 diffuseColor=vec4(pearl_*own_.y,min(.92,a_)*own_.z);`);
  };
  m.customProgramCacheKey = () => "ghost" + (blood ? " stained" : "");
  return m;
}

// `round`: places to drift between, [x, z, height above the floor there, seconds to stay].
// One of them has a habit: it steps out of the wall just ahead of whoever walks the corridors,
// crosses, and is gone into the other side. Now and then it comes straight on.
function startler(calls) {
  let wait = 14, on = 0; const cold = { through: false };
  return {
    hours: () => on > 0,
    // Told each frame where the ghost is. Moves it when it is time for another turn.
    lead(dt, p, at, round, set) {
      const room = roomAt(p.x, p.y, p.z), y = p.y - 1.72;
      if (on > 0) { on -= dt; const d = hypot(p.x - at.x, p.z - at.z); if (cold.through && d < 0.9) { cold.through = false; calls.push({ kind: "chill", x: p.x, y: p.y, z: p.z, say: "Something cold goes straight through you" }); } return; }
      if (!room || p.ride || p.fly || y < 60) return void (wait = max(wait, 6));
      if ((wait -= dt) > 0) return;
      wait = 38 + Math.random() * 40; on = 9;
      const f = [sin(p.yaw), -cos(p.yaw)], r = [-f[1], f[0]], e = Math.random() < 0.5 ? 1 : -1, head = Math.random() < 0.3;
      cold.through = head;
      const a = head ? [f[0] * 11 + r[0] * e, f[1] * 11 + r[1] * e] : [f[0] * 5.2 + r[0] * e * 7.5, f[1] * 5.2 + r[1] * e * 7.5], b = head ? [-f[0] * 9, -f[1] * 9] : [f[0] * 6 - r[0] * e * 8.5, f[1] * 6 - r[1] * e * 8.5];
      at.set(p.x + a[0], y, p.z + a[1]); round.splice(0, round.length, [p.x + b[0], p.z + b[1], y, 99]); set(atan2(b[0] - a[0], b[1] - a[1]));
      calls.push({ kind: "chill", x: at.x, y: at.y + 1.5, z: at.z });
    },
  };
}

export const chills = [];
export function ghost({ habit, file, name, scale = 1, stout = 1, severed = false, blood = false, tone = 1, round, pace = 0.8, hours }) {
  const group = new T.Group();
  group.name = name;
  group.visible = false;
  scene.add(group);
  const own = new T.Vector4(1.6, tone, 0, name.length);
  let person, state = "away", retry = 0, leg = 0, stay = round[0][3] ?? 4, yaw = 0, fade = 0, lean = 0, tilt = 0;
  const at = new T.Vector3(round[0][0], round[0][2], round[0][1]), d = new T.Vector3();
  function dress() {
    const { actor } = person;
    const solid = outline(own);
    let cloth;
    const extra = [];
    actor.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = false;
      if (/^Body\d/.test(o.name)) {
        cloth ??= spectral(o.material.map, blood, own);
        // First the outline alone, so that only his near side shows.
        const mask = o.clone();
        mask.material = solid;
        mask.renderOrder = 6;
        mask.name = "Mask " + o.name;
        extra.push([o, mask]);
        o.material = cloth;
        o.renderOrder = 7;
      } else if (o.name === "Eyes" || o.name === "Mouth") {
        o.material = new T.MeshBasicMaterial({ color: o.name === "Eyes" ? 0xd9ecf5 : 0x31465a, transparent: true, opacity: 0.6 });
        o.renderOrder = 8;
      }
    });
    for (const [o, mask] of extra) { o.parent.add(mask); mask.onBeforeRender = () => {}; o.userData.mask = mask; }
    own.x = person.build.lips[1];
    person.masks = extra;
    actor.scale.x *= stout;
  }
  return (dt, p) => {
    habit?.lead(min(dt, 0.1), p, at, round, (a) => { yaw = a; leg = 0; stay = 99; fade = 0.85; });
    const t = clock.value, awake = !hours || hours(p.hour), dist = hypot(p.x - at.x, p.z - at.z, p.y - at.y - 1.6);
    if (state === "away" && dist < 90 && t >= retry) {
      state = "called";
      loadPerson(file).then((make) => { person = make(name.length, { house: "Ravenclaw", hair: 0, skin: 0, eyes: "grey", scale }); person.actor.name = name + "'s form"; person.ghost = person.stance.ghost = true; person.title = name; group.add(person.actor); dress(); group.traverse((o) => o.layers.enable(1)); }).catch(() => { state = "away"; retry = t + 8; });
    }
    // Always on the move, seen or not.
    const goal = round[leg % round.length], step = min(0.1, dt);
    d.set(goal[0] - at.x, goal[2] - at.y, goal[1] - at.z);
    const left = d.length(), noticed = !habit && dist < 4.5 && fade > 0.5;
    let want = yaw, going = 0;
    if (left > 0.15 && !noticed) {
      going = 1;
      at.addScaledVector(d, min(1, (pace * step) / left));
      if (hypot(d.x, d.z) > 0.1) want = atan2(d.x, d.z);
    } else if (noticed) want = atan2(p.x - at.x, p.z - at.z);
    else if ((stay -= step) < 0) { leg++; stay = round[leg % round.length][3] ?? 4; }
    let turn = ((want - yaw + PI) % (2 * PI)) - PI;
    if (turn < -PI) turn += 2 * PI;
    yaw += turn * (1 - exp(-step * 2.2));
    lean += (going * 0.16 - lean) * (1 - exp(-step * 1.5));
    fade += ((awake && dist < 55 ? 1 : 0) - fade) * (1 - exp(-step * 1.4));
    own.z = fade * (1 - max(0, 1 - dist / 1.2) * 0.7);
    group.position.set(at.x, at.y + 0.22 + 0.07 * sin(t * 1.1 + own.w), at.z);
    group.visible = !!person && fade > 0.02;
    if (!group.visible) return;
    group.rotation.set(lean, yaw, 0.03 * sin(t * 0.7 + own.w), "YXZ");
    person.pose(step, false, false, t, 1, noticed || (t + own.w * 3) % 23 < 6 ? "Talk" : "Idle");
    // Forty-five blows with a blunt axe, and still half an inch of neck.
    if (severed) {
      const k = (t + 4) % 17, swing = max(0, min(1, k * 1.6)) * max(0, min(1, (4.5 - k) * 1.6)) * (noticed ? 1 : 0);
      tilt += (swing - tilt) * (1 - exp(-step * 7));
      if (tilt > 0.01) person.bones.Head.quaternion.premultiply(tip.setFromAxisAngle(ASIDE, tilt * 1.5));
    }
    for (const [o, mask] of person.masks) { mask.visible = o.visible; mask.morphTargetInfluences = o.morphTargetInfluences; }
  };
}

// Who haunts where. The heights are those of the castle's floors.
export function ghosts() {
  const night = (h) => h > 19 || h < 6.5, F = level(0), F4 = level(4), F7 = level(7);
  const all = [
    ghost({ file: "ghost1", name: "Nearly Headless Nick", severed: true, round: [[-266, -157.6, F, 8], [-283, -160, F, 3], [-298, -160, F, 8], [-309, -158, F, 5], [-290, -168, F + 1, 0]] }),
    ghost({ file: "ghost1", name: "The Bloody Baron", blood: true, tone: 0.86, pace: 0.6, round: [[-240, -172, F, 14], [-262, -171.4, F, 9], [-279, -172, F, 8], [-262, -176.5, F + 0.4, 3]] }),
    ghost({ file: "ghost1", name: "The Fat Friar", scale: 0.93, stout: 1.38, tone: 1.06, pace: 0.9, round: [[-276, -163.6, F, 6], [-250, -163.4, F, 7], [-236, -165, F, 5], [-258, -159.3, F + 0.9, 3]] }),
    ghost({ file: "ghost2", name: "The Grey Lady", pace: 0.7, round: [[-272, -197, F4, 10], [-252, -195, F4, 6], [-262, -203, F4, 9], [-289.5, -201, F4, 5], [-300, -206.2, F4, 7], [-289.5, -190, F4, 4]] }),
    ghost({ file: "ghost2", name: "The Widow", scale: 0.96, tone: 0.92, pace: 1.1, hours: night, round: [[-283, -138, 75.2, 3], [-262, -126, 75.4, 2], [-322, -128, 75.2, 6], [-334, -140, 75.4, 4]] }),
    ghost({ file: "ghost2", name: "The Weeping Duchess", scale: 0.94, tone: 1.08, pace: 0.65, round: [[-322, -195, F7, 8], [-334, -196, F7, 5], [-310.5, -196, F7, 4], [-310.5, -186, F7, 6]] }),
  ];
  const habit = startler(chills);
  all.push(ghost({ habit, hours: habit.hours, file: "ghost2", name: "The Hasty Aunt", scale: 0.97, tone: 1.12, pace: 2.3, round: [[-262, -160, F, 9]] }));
  return (dt, p) => { for (const g of all) g(dt, p); };
}
