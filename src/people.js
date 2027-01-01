// The new cast: modelled people with real faces, made by tools/cast.py. One file
// holds one person with three levels of detail and their clips. Everyone cast from
// it gets a tie and robe lining in house colours, and hair and skin of their own.
import { stand } from "./solids";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { camera, clock } from "./kit";
import { light } from "./light";
import { drawn } from "./placing";
import { robe, gaits } from "./player/Student";
import { eyeMaterial, face } from "./face";
import { hands } from "./handheld";
import { MOVES, fit, loadMoves } from "./moves";
import { enlist, under } from "./bewitched";
import { lumen } from "./lumen";

// Where everybody is, for the soft shade beneath those who stand on an indoor floor.
export const stances = [];

const HOUSE = { Gryffindor: [0x7a1620, 0xc58a2a], Hufflepuff: [0xc9971f, 0x1d1b1c], Ravenclaw: [0x1b3a78, 0x9a7a4c], Slytherin: [0x17573a, 0xa9b1b5] };
const HAIR = [0xffffff, 0x8a7a72, 0xffb27a, 0xffd9a0, 0x5c5452, 0xff8a55].map((c) => new T.Color(c));
// How strongly each tint lifts dark hair: fair hair has to be lighter, not only yellower.
const SHINE = [1, 0.7, 1.7, 3.6, 0.6, 2.2];
const SKIN = [0xffffff, 0xf6e2d2, 0xd9b79e, 0xffffff, 0x9e8571, 0xeccdb6].map((c) => new T.Color(c));
// Distances at which the simpler shapes take over.
const NEAR = light ? 8 : 13, FAR = light ? 26 : 38, CLOTH = light ? 24 : 45;

export function tints(look) {
  return { hair: HAIR[look.hair].clone().multiplyScalar(SHINE[look.hair]), skin: SKIN[look.skin], main: new T.Color(HOUSE[look.house][0]) };
}

// The witch's hat goes with the head it is put on.
let hat;
export function loadHat() {
  return (hat ??= new GLTFLoader(new T.LoadingManager()).loadAsync(globalThis.highlandSport?.["hat.person"] || import.meta.env.BASE_URL + "people/hat.glb").then(({ scene }) => {
    let mesh;
    scene.traverse((o) => { if (o.isMesh) mesh = o; });
    const dyed = new Map();
    // `fit`: height and depth above the head joint, size, and how far it is tipped back.
    return (person, colour, [y, z, size, tip, turn = 0]) => {
      if (!dyed.has(colour)) { const m = mesh.material.clone(); m.color.set(colour); dyed.set(colour, m); }
      const o = new T.Mesh(mesh.geometry, dyed.get(colour));
      o.position.set(0, y, z);
      o.rotation.set(-tip, turn, 0, "XYZ");
      o.scale.setScalar(size);
      o.castShadow = o.receiveShadow = true;
      person.bones.Head.add(o);
    };
  }).catch((error) => { hat = null; throw error; }));
}

const cast = new Map();
export function loadPerson(id) {
  if (!cast.has(id)) {
    const url = globalThis.highlandSport?.[id + ".person"] || import.meta.env.BASE_URL + "people/" + id + ".glb";
    cast.set(id, new GLTFLoader(new T.LoadingManager()).loadAsync(url).then((file) => prepare(file, id)).catch((error) => { cast.delete(id); throw error; }));
  }
  return cast.get(id);
}

// Where the mouth and tie are, in metres on the standing model. Each file can say so itself.
const BUILD = { lips: [0, 1.537, 0.034, 0.0125], tie: [1.316, 0.029], mouth: 1.48 };
function dyed(material, look, build) {
  const m = material.clone();
  m.onBeforeCompile = dyeing(look, build);
  m.customProgramCacheKey = () => (build.cloth && look.coat ? "person in colour" : build.cloth ? "villager" : build.ruddy ? "person, ruddy" : "person");
  return m;
}
// The same dyes for any material. A mesh that was baked in a pose keeps its standing shape in `rest`.
// A supporter's robe is dyed too, in the colour `wool`.
// A villager's main garment changes colour to `coat`. `build.cloth` tells how to know it: weights for the
// shares of red, green and blue, the sum it must pass, how light it is, and the lowest height.
export function dyeing(look, build, rest = "position", wool = null) {
  const [main, stripe] = HOUSE[look.house].map((c) => new T.Color(c));
  const own = { house_: { value: main }, stripe_: { value: stripe }, hair_: { value: HAIR[look.hair].clone().multiplyScalar(SHINE[look.hair]) }, skin_: { value: SKIN[look.skin] }, lips_: { value: new T.Vector4(...build.lips) }, cut_: { value: new T.Vector3(...build.tie, build.mouth) } };
  if (wool) own.wool_ = { value: wool };
  const coat = build.cloth && look.coat;
  if (coat) Object.assign(own, { coat_: { value: new T.Color(coat).multiplyScalar(1 / build.cloth[2]) }, cloth_: { value: new T.Vector4(...build.cloth[0], build.cloth[1]) }, low_: { value: build.cloth[3] }, trim_: { value: new T.Color(look.trim ?? 0) } });
  return (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = (rest === "position" ? "" : `attribute vec3 ${rest};`) + "attribute vec4 _dye;varying vec4 vDye;varying vec3 vRest;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n vDye=_dye;vRest=${rest};`);
    s.fragmentShader = (wool ? "uniform vec3 wool_;" : "") + (coat ? "uniform vec3 coat_,trim_;uniform vec4 cloth_;uniform float low_;" : "") + "uniform vec4 lips_;uniform vec3 cut_,house_,stripe_,hair_,skin_;varying vec4 vDye;varying vec3 vRest;\n" + s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
 vec3 c_=diffuseColor.rgb;float l_=dot(c_,vec3(.333)),warm_=c_.r-c_.b;
 float flesh=smoothstep(.09,.17,warm_)*smoothstep(.1,.2,c_.r);
 // Calm the painted blush, but leave the lips their colour.
 vec2 lip_=(vRest.xy-lips_.xy)/lips_.zw;
 ${build.ruddy ? "// Ginger hair and red wool are no blush.\n float blush_=0.*" : "float blush_="}smoothstep(.6,.42,c_.g/max(c_.r,.001))*flesh*step(.5,vDye.b)*smoothstep(.85,1.25,length(lip_));
 c_=mix(c_,vec3(c_.r*1.03,c_.r*.565,c_.r*.44),blush_*.85);
 // Fine hair over skin is neither, so on the face anything light takes the tint.
 flesh=max(flesh,max(smoothstep(.05,.16,l_),step(vDye.g,.5))*step(lips_.y-.012,vRest.y));
${build.cloth ? PLAIN : ""} c_=mix(c_,c_*skin_,flesh*step(.5,vDye.b));
 // Skin shows warm through the hairline, and a strong tint would set it alight.
 c_=mix(c_,vec3(l_)*vec3(1.27,1.,.84),(1.-flesh)*step(.5,vDye.g)*smoothstep(1.1,1.7,hair_.r)*.85);
 c_=mix(c_,c_*hair_,(1.-flesh)*smoothstep(.12,.05,l_)*step(.5,vDye.g));
 float tie_=smoothstep(.45,.55,vDye.r)*smoothstep(.075,.045,l_)*step(cut_.x,vRest.y)*step(abs(vRest.x),cut_.y);
 float band_=smoothstep(.3,.36,abs(fract((vRest.y+vRest.x*.9)*21.)-.5));
 c_=mix(c_,mix(house_,stripe_,band_)*(.35+l_*17.),tie_);
${wool ? ROBE : ""}${coat ? COAT : ""}
 // The robe is lined in the house colour.
 c_=mix(c_,house_*(.3+l_*14.),smoothstep(.4,.6,vDye.a)*(gl_FrontFacing?.85:0.));
 // Inside the mouth, and the inner side of the cheeks behind it.
 c_=mix(c_,vec3(.07,.012,.012),max(smoothstep(.02,.45,min(vDye.r,vDye.a)),gl_FrontFacing?0.:step(.5,vDye.b)*step(cut_.z,vRest.y)*step(distance(vRest.xy,lips_.xy),.036)));
 diffuseColor.rgb=c_;`);
  };
}
// Only the robe is near black below the neck, apart from shoes and hair.
const ROBE = " c_=mix(c_,wool_*(.45+l_*22.),smoothstep(.034,.02,l_)*smoothstep(.16,.2,vRest.y)*(1.-step(.5,vDye.g))*(1.-step(.5,vDye.b)*step(lips_.y-.09,vRest.y))*(1.-tie_));";
const COAT = " c_=mix(c_,coat_*l_,smoothstep(cloth_.w-.04,cloth_.w+.04,dot(share_,cloth_.xyz))*step(low_,vRest.y)*(1.-step(.5,vDye.g))*(1.-step(.5,vDye.b)*smoothstep(.07,.1,l_)*step(.5,cloth_.x)));"
  // Gold braid is the only bright thing that is far more red than blue and is not skin.
  + " c_=mix(c_,trim_*l_*3.4,step(.001,trim_.r)*smoothstep(.22,.3,share_.r-share_.b)*smoothstep(.045,.09,l_)*smoothstep(.5,.38,share_.r-share_.g+.1)*(1.-step(.5,vDye.g))*(1.-step(.5,vDye.b)*max(step(lips_.y-.03,vRest.y),smoothstep(.13,.1,share_.g-share_.b))));";
// Villagers have white shirts and white hair, which are not skin however light they are.
const PLAIN = " vec3 share_=diffuseColor.rgb/max(l_*3.,.001);flesh=smoothstep(.37,.43,share_.r)*smoothstep(.03,.08,l_);\n";
const r1 = new T.Vector3(), r2 = new T.Vector3(), r3 = new T.Vector3(), r4 = new T.Vector3(), r5 = new T.Vector3(), r6 = new T.Vector3(), across = new T.Vector3(1, 0, 0), turned = new T.Quaternion(), world = new T.Quaternion(), above = new T.Quaternion();
// Turns a bone until its end points along `to`, all or part of the way.
function lay(bone, end, to, k) {
  bone.getWorldQuaternion(world);
  r6.copy(end.position).applyQuaternion(world).normalize();
  turned.setFromUnitVectors(r6, to); above.identity().slerp(turned, k).multiply(world);
  bone.quaternion.copy(bone.parent.getWorldQuaternion(world).invert()).multiply(above);
  bone.updateWorldMatrix(false, false);
}
const stick = new T.CylinderGeometry(0.004, 0.0075, 0.32, 7), wood = new T.MeshStandardMaterial({ color: 0x4a2d18, roughness: 0.6 });

// For src/world/Throng.js, which draws many of one person at once.
export const bodies = new Map();
function prepare({ scene: model, animations }, id) {
  loadMoves();
  const materials = new Map(), build = { ...BUILD, ...model.userData.look };
  let material;
  model.traverse((o) => { if (o.isSkinnedMesh) { material = o.material; for (const t of [material.map, material.normalMap]) t.anisotropy = 8; } });
  const speed = animations.find((c) => c.name === "Walk").userData?.speed ?? 1.02;
  bodies.set(id, { model, animations, material, build, speed });
  return (number, look) => {
    const key = [look.house, look.hair, look.skin, look.coat, look.trim].join();
    if (!materials.has(key)) materials.set(key, dyed(material, look, build));
    const actor = clone(model), bones = {}, levels = [], gaze = eyeMaterial(look.eyes);
    let eyes, mouth;
    actor.traverse((o) => {
      if (o.isBone) bones[o.name] = o;
      if (o.name === "Eyes") { eyes = o; o.material = gaze; }
      if (o.name === "Mouth") mouth = o;
      if (!o.isSkinnedMesh) return;
      o.material = materials.get(key);
      o.castShadow = o.receiveShadow = true;
      o.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.3);
      levels[+o.name.slice(4)] = o;
    });
    // The shapes for near and far hang on the same joints, so these are worked out once, and not at
    // all in a picture for which he has not moved.
    const skins = []; actor.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
    const one = skins[0].skeleton, same = (s) => s.bones.length === one.bones.length && s.bones.every((b, i) => b === one.bones[i] && s.boneInverses[i].equals(one.boneInverses[i]));
    for (const o of skins) {
      if (o.skeleton !== one && same(o.skeleton)) { o.skeleton = one; continue; }
      const s = o.skeleton, work = s.update; let at = -1;
      s.update = function () { if (at === drawn.n || (at >= 0 && actor.still === drawn.n)) return; at = drawn.n; work.call(this); };
    }
    // Whoever casts them moves the actor. A spell moves the body within it.
    const body = new T.Group(); body.name = "Body"; for (const o of [...actor.children]) body.add(o); actor.add(body);
    actor.scale.setScalar(look.scale);
    actor.name = "Person " + number;
    // The wand is only out while he is using it.
    const wand = new T.Mesh(stick, wood), grip = bones.TipsR.position;
    wand.castShadow = true;
    wand.position.copy(grip).multiplyScalar(0.9);
    wand.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(0.15, -0.35, 0.92).normalize());
    wand.translateY(0.1);
    wand.visible = false;
    bones.FingersR.add(wand);
    const hang = robe(bones, body, light), mixer = new T.AnimationMixer(actor), acts = Object.fromEntries(animations.map((c) => [c.name, mixer.clipAction(c)])), eye = new T.Vector3(), live = face({ skin: levels[0], eyes, mouth, head: bones.Head, number });
    let held = 0;
    const stance = { actor, d: 99, t: -9, ghost: false, levels };
    stances.push(stance);
    // The player's own running stride, once his model has come.
    function running() {
      const clip = gaits.Jog;
      if (!clip) return acts.Walk;
      const own = clip.clone(); own.name = "Run";
      own.tracks = own.tracks.filter((k) => bones[k.name.split(".")[0]]);
      for (const k of own.tracks) if (k.name === "Hips.position") { k.values = k.values.slice(); for (let i = 1; i < k.values.length; i += 3) k.values[i] *= bones.Hips.position.y / 0.929; }
      return (acts.Run = mixer.clipAction(own));
    }
    // One of the movements everybody shares, when it is first asked for.
    function shared(name) {
      const clip = fit(id, name, model, animations); if (!clip) return null;
      const act = mixer.clipAction(clip); if (MOVES[name].once) { act.setLoop(T.LoopOnce); act.clampWhenFinished = true; }
      return (acts[name] = act);
    }
    let playing, slack = 0, owed = 0, turn = number, away = 0;
    const ahead = new T.Vector3();
    // The shape for this distance, and the face. Returns the distance.
    function show(dt, t, talking) {
      const d = eye.setFromMatrixPosition(actor.matrixWorld).distanceTo(camera.position), level = d < NEAR ? 0 : d < FAR ? 1 : 2;
      levels.forEach((m, i) => { m.visible = i === level; if (light) m.castShadow = !stance.ghost && d < (lumen.indoors > 0.5 ? 6 : 36); });
      stance.d = d; stance.t = clock.value;
      live(dt, t, level === 0, talking);
      return d;
    }
    const holding = hands(number, body, bones);
    const self = {
      actor, body, stance, voice: id, seen: -9, hex: null, habit: null, slump: 0, startle: 0, modern: true, look, build, bones, show,
      // Puts a hand (-1 right, 1 left) at a place given in his own space, over whatever clip is playing.
      reach(side, x, y, z, k, tilt = 0) {
        if (away > NEAR * 1.8) return;
        const s = side < 0 ? "R" : "L", arm = bones["Arm" + s], fore = bones["Forearm" + s], hand = bones["Hand" + s], fingers = bones["Fingers" + s];
        arm.updateWorldMatrix(true, false);
        const from = r1.setFromMatrixPosition(arm.matrixWorld), goal = r2.set(x, y, z).applyMatrix4(body.matrixWorld).sub(from), size = actor.scale.x, a = fore.position.length() * size, b = (hand.position.length() + 0.05) * size;
        const far = Math.min((a + b) * 0.995, Math.max(Math.abs(a - b) * 1.05, goal.length())); goal.normalize();
        // Elbows hang down and a little out.
        const pole = r3.set(side * 0.55, -1, -0.35).transformDirection(body.matrixWorld); pole.addScaledVector(goal, -pole.dot(goal)).normalize();
        const along = (a * a + far * far - b * b) / (2 * far), up = r4.copy(goal).multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along))), low = r5.copy(goal).multiplyScalar(far).sub(up).normalize(); up.normalize();
        lay(arm, fore, up, k); lay(fore, hand, low, k);
        if (tilt) { hand.updateWorldMatrix(false, false); lay(hand, fingers, r3.copy(low).applyAxisAngle(r1.set(1, 0, 0).transformDirection(body.matrixWorld), tilt), k); }
      },
      nod(a) { if (away < NEAR * 1.8) { bones.Head.quaternion.multiply(turned.setFromAxisAngle(across, a * 0.6)); bones.Neck.quaternion.multiply(turned.setFromAxisAngle(across, a * 0.4)); } },
      // The feet, and the right hand, in the world. What is in the hands, if anything.
      spot: (v) => v.setFromMatrixPosition(body.matrixWorld),
      palm: (v) => v.setFromMatrixPosition(bones.FingersR.matrixWorld),
      held: () => Object.values(holding.own).find((o) => o.visible),
      quill() { if (away < 22 && !self.hex) holding.quill(clock.value); },
      wield(k) { held = k; wand.visible = k > 0.3; },
      pose(dt, moving, gathering, t, pace, override) {
        self.seen = clock.value;
        { const m = body.matrixWorld.elements; if (away < 12 && !self.ghost) stand(self, m[12], m[13], m[14], self.hex?.kind === "stun" ? 0.4 : self.sits ? 0.2 : 0.24); }
        if (self.hex) { self.slump = self.startle = 0; const now = under(self, dt, clock.value); if (now) ({ clip: override, moving, pace } = now); }
        // Someone far off, or behind the camera, moves in fewer, longer steps.
        owed += dt;
        ahead.setFromMatrixPosition(actor.matrixWorld).sub(camera.position);
        away = ahead.length();
        const e = camera.matrixWorld.elements, unseen = away > 7 && -(ahead.x * e[8] + ahead.y * e[9] + ahead.z * e[10]) < -2;
        const every = unseen ? 6 : away > 75 ? 4 : away > (light ? 16 : 34) ? 2 : 1;
        if (playing && ++turn % every && owed < 0.2 && !self.hex) { actor.still = drawn.n; return; }
        dt = owed; owed = 0;
        const moment = (t + number * 7.7) % 36;
        const name = override ?? (moving ? "Walk" : gathering && moment < 2.8 ? "Wave wand" : !gathering && moment < 3.4 ? "Greet" : "Idle"), act = acts[name] ?? (name === "Run" ? running() : shared(name) ?? (moving ? acts.Walk : acts.Idle)), own = act === acts[name] ? MOVES[name] : null;
        self.sits = name.startsWith("Sit");
        if (act !== playing) {
          act.reset().play();
          if (playing) act.crossFadeFrom(playing, 0.3);
          const long = act.getClip().duration;
          act.time = own?.begin ? 0 : name === "Greet" || name === "Wave wand" ? Math.min(long, moment) % long : (number * 0.53) % long;
          playing = act;
        }
        act.timeScale = name === "Run" ? (pace * act.getClip().duration) / (5.02 * look.scale * 0.95) : moving ? pace / (speed * look.scale) : 1;
        wand.visible = name === "Wave wand" || name === "Cast" || held > 0.3;
        mixer.update(dt);
        holding.hide();
        if (self.hex) {
          if (self.slump) { for (const b of ["Spine2", "Chest"]) bones[b].quaternion.multiply(turned.setFromAxisAngle(across, 0.36 * self.slump)); self.nod(0.8 * self.slump); }
          if (self.startle > 0.02) for (const s of [-1, 1]) self.reach(s, s * 0.34, self.sits ? 1.2 : 1.55, 0.3, self.startle, -0.4);
        } else if (own?.prop) { if (own.lift) self.reach(-1, -0.06 + 0.12 * Math.sin(t * 0.9), own.lift + 0.03 * Math.sin(t * 2.1), 0.42, act.getEffectiveWeight()); if (away < 70) holding.carry(own.prop); }
        else if (self.habit && away < 22 && !own?.hands) holding.show(self.habit, name, t, self.reach, self.nod);
        const d = show(dt, t, name === "Talk" || name === "Sit talk" || name === "Wave wand" && moment > 0.9 && moment < 2);
        // Seated, the clip itself lays the robe over the knees.
        if (name.startsWith("Sit")) return;
        if (d < CLOTH) { hang(dt, slack > 0.5); slack = 0; } else slack += dt;
      },
    };
    enlist(self);
    return self;
  };
}

// Who is who among the new students, from their number alone.
const EYES = { fair: ["blue", "green", "hazel", "grey", "brown", "blue", "brown"], dark: ["brown", "hazel", "brown"] };
export function studentLook(number, style, height = 1.75) {
  const n = Math.abs(number);
  const skin = (n * 11 + (n >> 1)) % 6, eyes = EYES[skin === 2 || skin === 4 ? "dark" : "fair"];
  return { eyes: eyes[(n * 3 + (n >> 2)) % eyes.length], house: HOUSE[style?.house] ? style.house : Object.keys(HOUSE)[(n * 7 + (n >> 2)) % 4], hair: (n * 5 + (n >> 1)) % 6, skin, scale: style?.height ? style.height / height : 0.94 + ((n * 7) % 9) * 0.0125 };
}
