import { careful, forget, haze, light, stoop, store, watch } from "./light";
import { drawn, place, strip } from "./placing";
import { plainer } from "./castle/Mason";
import { openGate, quiet, tend } from "./quiet";
import { clouds } from "./world/Clouds";
import { airborne } from "./world/Airborne";
import { snowWork } from "./world/SnowWork";
import { balance } from "./player/Balance";
import { spellwork } from "./player/SpellWork";
import { pranks } from "./Pranks";
import { marvels } from "./Marvels";
import { chills } from "./Ghosts";
import { alarm, hush } from "./alarms";
import { shadeAt, wood, bog, moor } from "./world/WoodLand";
import {register} from "./world/approved";
import {canStep,grounded,floorAt} from './player/PlayerController'
import {jostled,loadSolids} from './solids'
import { plan, steer } from './player/Autopilot'
import { createWillow } from "./world/Willow";
import {waterLevelAt, willow} from './world/layout'
import { openness } from "./world/SanctuaryLand";
import { animateCreatures, residents, settled } from "./creatures";
import { encounters } from "./encounters";
import { depths } from "./depths";
import { railway } from "./train";
import { END, buried, sheltered, south } from "./world/LineLand";
import { inAlley } from "./world/AlleyLand";
import { HOME, atBurrow } from "./world/BurrowLand";
import { theBurrow } from "./world/TheBurrow";
import { broom } from "./flight";
import { wands, SPELLS } from "./player/Wand";
import { drift, sounds as bumps } from "./bewitched";
import { mirror, mirrors } from "./library";
import { aid } from "./castle/Trials";
import { hogwarts, carry, stepThrough, hurry, cartRide } from "./castle/Castle";
import { roomAt } from "./castle/Frame";
import { nearTree } from "./world/WorldPopulator";
import { life } from "./life";
import { shriekingShack } from "./world/Shack";
import { calls as below } from "./castle/Burrow";
import { calls as deepCalls } from "./castle/Vaults";
import { playtime } from "./Playtime";
import { ambience } from "./audio";
import { region } from "./region";
import { village } from "./world/Village";
import { alley } from "./world/Alley";
import { keepersHut } from "./world/KeepersHut";
import * as T from "three";
import { turnYear, season, yearly, sky as heaven } from "./season";
import { mirrored, day, landmark,scene, camera, clock, hit, visibility } from "./kit";
import {
  ground,
  places,
  clamp,
  smooth,
  sin,
  cos,
  hypot,
  PI,
  abs,
  max,
  min,
  bridge,
  height,
  rand,
  seeded,
} from "./land";
import { sky, terrain, lake, skyPower, fill, veil, sunDir } from "./air";
import { castle } from "./castle";
import { nature } from "./nature";
import { hud, toast, $ } from "./hud";
register(import.meta.glob("./approved/*.approved.json",{eager:true,import:"default"}));
const SHOOTING = import.meta.env.DEV && location.search.includes("shot");
const canvas = $("#world"),
  renderer = new T.WebGLRenderer({
    antialias: true,
    canvas,
    powerPreference: "high-performance",
  });
watch(renderer);
// Asking the driver for its report on every program makes the whole game wait for the answer.
renderer.debug.checkShaderErrors = import.meta.env.DEV && location.search.includes("shaders");
loadSolids();
const p = {
  // On the train, or in a cart under Gringotts: somebody else does the steering.
  get aboard() { return this.ride || this.cart; },
  cart: false,
  hour: 6.7,
  speed: 1,
  fly: false,
  flightPitch: 0,
  flightBank: 0,
  weather: "Clear",
  climate: "Dynamic",
  sensitivity: 1,
  pov: false,
};
try { p.pov = localStorage.getItem("hogwarts view") === "eyes"; } catch {}
let speed = 0,
  side = 0,
  vertical = 0,
  pointerTurn = 0,
  bob = 0,
  last = 0,
  q = "Balanced",
  // Balanced gives up a little sharpness when the device cannot keep up, and takes it back later.
  finer = 1;
// A picture that comes at an even beat looks smoother than one that is sometimes sooner and
// sometimes later. If the device cannot keep to 60 a second, it first gives up a little
// sharpness. If that is not enough it settles on a steady 30.
const STEPS = [[1, 60], [0.8, 60], [0.66, 60], [0.85, 30], [0.64, 30], [0.64, 20]];
const beat = { step: 0, screen: 16.7, gaps: [], before: 0, turn: 0, late: 0, count: 0, since: 0, good: 0, patience: light ? 45 : 12, settle: 0, work: 9 };
// A phone begins with the steady 30, and goes to 60 only if there is a great deal of time to spare:
// one that hovers between the two is seen to stutter, although it draws more pictures.
if (light) { beat.step = careful ? 4 : 3; finer = STEPS[beat.step][0]; }
const pause = () => max(1, Math.round(1002 / STEPS[q === "Balanced" ? beat.step : q === "High" ? 0 : 1][1] / beat.screen));
function settleOn(step) {
  if (step === beat.step) return;
  beat.step = step; beat.settle = 6; finer = STEPS[step][0]; quality();
}
// Called when the screen is ready for a picture. Says whether to draw one.
function due(t) {
  const gap = t - beat.before; beat.before = t;
  if (gap > 0 && gap < 250) {
    beat.gaps.push(gap);
    if (beat.gaps.length >= 90) { const g = beat.gaps.sort((a, b) => a - b)[18]; beat.screen = clamp(g, 6.5, 17.2); beat.gaps = []; }
  }
  if (++beat.turn < pause() && gap < beat.screen * 1.6) return false;
  beat.turn = 0;
  const since = t - beat.since; beat.since = t;
  if (q !== "Balanced" || since > 250 || !ready) { beat.count = beat.late = 0; return true; }
  if (beat.settle > 0) { beat.settle--; return true; }
  beat.count++;
  if (since > (pause() + 0.55) * beat.screen) beat.late++;
  if (beat.count < 75) return true;
  const share = beat.late / beat.count; beat.count = beat.late = 0;
  if (share > 0.16 && beat.step < STEPS.length - 1) {
    // Having tried for better and failed, wait longer before trying again.
    if (beat.tried) beat.patience = min(180, beat.patience * 2.5);
    const back = beat.tried; beat.tried = false; beat.good = 0;
    settleOn(!back && beat.step < 3 && share > 0.5 ? 3 : beat.step + 1);
  } else if (share < 0.03) {
    beat.good += (75 * pause() * beat.screen) / 1000;
    if (beat.good > 3) beat.tried = false;
    if (beat.step && beat.good > beat.patience && (beat.step !== 3 || beat.work < (light ? 5 : 8))) { beat.good = 0; beat.tried = true; settleOn(beat.step - 1); }
  } else beat.good = 0;
  return true;
}
function quality(next = q) {
  q = next;
  const fine = q === "High" ? Math.min(devicePixelRatio, 2) : q === "Performance" ? 0.65 : Math.min(1.25, devicePixelRatio) * finer;
  renderer.setDrawingBufferSize(innerWidth, innerHeight, fine);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 72 : 54;
  camera.updateProjectionMatrix();
}
scene.matrixWorldAutoUpdate = false;
quality();
addEventListener("resize", () => quality());
const air = sky(renderer),
  water = (scene.children.forEach(mirrored), lake());
let mark = scene.children.length;
terrain();
// The old castle took 5888 numbers from the world's sequence. The new one has its own, so
// every tree and village after it stays where it was.
const school = hogwarts();
seeded(7936, () => { landmark(castle, -241, 37, -180); mirrors().forEach((g) => g.traverse((o) => o.layers.enable(1))); });
for (let i = 0; i < 5888; i++) rand();
nature();
region();
scene.children.slice(mark).forEach(mirrored);
const hogsmeade = village(renderer);
const keeper = keepersHut(), diagon = alley(), weasleys = theBurrow();
const recoil = new T.Vector2(), poise = balance();
let shake = 0;
function travel(index) {
  tree.reset();
  recoil.set(0, 0);
  poise.clear();
  shake = 0;
  p.landing = p.climb = null;
  p.beak = false;
  const [, x, z, yaw, pitch] = places[index];
  Object.assign(p, {
    x,
    z,
    yaw,
    pitch,
    ride: false,
    watch: false,
    y: index === 11 ? -41 : max(0.46, ground(x, z) + 1.72),
    fly: false,
  });
  speed = side = vertical = pointerTurn = 0;
  p.flightPitch = p.flightBank = 0;
}
const touch = matchMedia("(pointer: coarse)").matches;
function fly() {
  if (p.aboard || p.watch || p.climb) return;
  if (south(p.z) && !atBurrow(p.z)) return toast(inAlley(p.z) ? "No brooms in the Alley  ·  Mind the awnings" : "Not in front of the Muggles");
  if (p.beak && !p.fly) return alight();
  if (!p.fly && grounded(p.x,p.y,p.z)) return toast("The canopy is too tangled to fly");
  if (!p.fly && p.y < 0) {
    toast("Surface to mount your broom");
    return;
  }
  if (p.landing) {
    if (grounded(p.x, p.y, p.z)) return;
    p.landing = null;
    toast(p.beak ? "Buckbeak is yours to steer" : "You have the broom");
    return;
  }
  // One room of the castle is made for it, and there the broom is simply stepped off.
  if (roomAt(p.x, p.y, p.z)?.airy) { if (p.fly) touchDown(); else { p.fly = true; vertical = 2; } return; }
  if (!p.fly && roomAt(p.x, p.y, p.z)) return toast("No brooms indoors  ·  Mr Filch is watching");
  if (p.fly) return land("Landing  ·  Steer to take over");
  p.fly = true;
  {
    vertical = 8;
    toast(matchMedia("(pointer: coarse)").matches
      ? "↑ ↓ to change height"
      : "Space to rise  ·  C to descend  ·  Shift to boost");
  }
}
// Down from Buckbeak's back, on whichever side is clear.
function alight() {
  for (const a of [-1.57, 1.57, 2.5, -2.5, 3.14, 0]) {
    const x = p.x + 1.9 * sin(p.yaw + a), z = p.z - 1.9 * cos(p.yaw + a);
    if (!canStep({ ...p, beak: false }, x, z)) continue;
    p.beak = false; p.x = x; p.z = z; speed = side = 0;
    return toast("He will find his own way home  ·  Unless you climb up again");
  }
  toast("No room to climb off here");
}
function takeOff() {
  if (grounded(p.x, p.y, p.z)) return toast("The canopy is too tangled to fly");
  p.fly = true; vertical = 9;
  toast(touch ? "↑ ↓ to change height  ·  Land to come down" : "Space to rise  ·  C to descend  ·  Shift to fly faster  ·  F to land");
}
// Getting on: a step up beside him, and over.
function clamber(dt) {
  const c = p.climb, { me } = moments.wild.buck; c.t = min(1, c.t + dt / 0.9);
  const k = c.t * c.t * (3 - 2 * c.t), turn = c.to - c.yaw;
  speed = side = vertical = 0;
  p.x = c.x + (me.x - c.x) * k; p.z = c.z + (me.z - c.z) * k; p.y = ground(p.x, p.z) + 1.72;
  p.yaw = c.yaw + Math.atan2(sin(turn), cos(turn)) * k;
  if (c.t === 1) { p.climb = null; toast(touch ? "↑ to take off  ·  Push the stick right out to gallop" : "Space to take off  ·  Shift to gallop  ·  F to climb off"); }
}
// The broom finds its own way down. See player/Autopilot.js.
function land(message) {
  p.landing = plan(p, speed);
  if (!p.landing) return toast("Nowhere to land here");
  toast(message);
}
function touchDown() {
  p.landing = null;
  p.fly = false;
  speed = side = vertical = 0;
}
const keys = new Set();
addEventListener("keydown", (e) => {
  if (!$("dialog").open) keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  keys.clear();
});
let drag = null,
  joy = [0, 0], looked = -9;
const pressed = { x: 0, y: 0, at: 0 }, ray = new T.Raycaster(), spotOn = new T.Vector2();
// A quick tap, or a click, touches whatever is there. Only the wall behind the pub minds.
function tapped(e) {
  if (e.timeStamp - pressed.at > 450 || hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 12) return false;
  if (document.pointerLockElement) spotOn.set(0, 0); else spotOn.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(spotOn, camera);
  return diagon.tap(ray.ray, p);
}
canvas.onpointerdown = (e) => {
  Object.assign(pressed, { x: e.clientX, y: e.clientY, at: e.timeStamp });
  drag = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointerup = (e) => {
  if (tapped(e)) { drag = null; return; }
  if (
    !p.watch && e.pointerType === "mouse" &&
    drag &&
    hypot(drag[0] - e.clientX, drag[1] - e.clientY) < 3 &&
    !document.pointerLockElement
  )
    canvas.requestPointerLock?.()?.catch(() => {});
  drag = null;
};
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement || (drag && e.buttons))
    look(e.movementX, e.movementY);
});
function look(dx, dy) {
  looked = clock.value;
  const turn = dx * 0.0026 * p.sensitivity;
  p.yaw += turn;
  if (p.fly && !p.watch) pointerTurn += turn;
  p.pitch = clamp(p.pitch - dy * 0.0026 * p.sensitivity, -1.51, 1.51);
}
canvas.onpointermove = (e) => {
  if (e.pointerType === "touch" && drag) {
    look((e.clientX - drag[0]) * 1.4, (e.clientY - drag[1]) * 1.4);
    drag = [e.clientX, e.clientY];
  }
};
for (let id of ["rise", "sink"]) {
  const el = $("#" + id);
  const key = id === "rise" ? "Space" : "KeyC";
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    keys.add(key);
  };
  el.onlostpointercapture = () => keys.delete(key);
}
// The stick stays where it is. A small push walks, a full push jogs, and pushing on well past
// the rim runs. It takes a clear pull back to stop running, so a wavering thumb does not flicker.
{
  const pad = $("#pad"), el = $("#stick"), RIM = 52;
  let home = null;
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
    const w = el.getBoundingClientRect();
    home = [w.left + w.width / 2, w.top + w.height / 2];
    el.classList.add("held");
    pad.onpointermove(e);
  };
  pad.onpointermove = (e) => {
    if (!home) return;
    const x = e.clientX - home[0], y = e.clientY - home[1], l = hypot(x, y);
    const push = clamp((l / RIM - 0.14) / 0.86) ** 1.25;
    // Nobody holds a thumb quite upright. Anything near enough to straight on is straight on, and
    // turning grows from the edge of that. The same goes for straight back.
    let lean = Math.atan2(x, -y); const back = abs(lean) > Math.PI / 2; if (back) lean = Math.sign(lean) * Math.PI - lean;
    const slack = p.fly ? 0.2 : 0.36, a = Math.sign(lean) * max(0, abs(lean) - slack) / (1 - slack / (Math.PI / 2));
    joy = l ? [Math.sin(a) * push, (back ? 1 : -1) * Math.cos(a) * push] : [0, 0];
    p.sprinting = y < l * 0.35 && l > RIM * (p.sprinting ? 1.12 : 1.5);
    el.classList.toggle("run", p.sprinting);
    const show = l ? min(l, RIM) / l : 0;
    el.style.setProperty("--x", x * show + "px");
    el.style.setProperty("--y", y * show + "px");
  };
  pad.onlostpointercapture = () => { home = null; joy = [0, 0]; p.sprinting = false; el.removeAttribute("style"); el.classList.remove("held", "run"); };
}
const held = (k) => +keys.has(k);
// How long he has been on his feet and moving. He walks at first, then jogs.
let stroll = 0, swing = 0, surge = 0, veer = 0, wedged = 0;
function move(dt) {
  if (p.watch) {
    speed = side = 0;
    return;
  }
  // A staircase that moves takes whoever stands on it along.
  if (!p.fly) p.yaw -= carry(p);
  const thumb = hypot(...joy);
  const boost = held("ShiftLeft") || held("ShiftRight") || (p.sprinting && (!p.fly || p.beak)),
    sub = !p.fly && !p.aboard && ground(p.x, p.z) < -1.2 && p.y < 1;
  if (sub && !p.swimming) toast(matchMedia("(pointer: coarse)").matches ? "Hold ↓ to dive · Hold ↑ to surface" : "Hold C or ↓ to dive · Space or ↑ to surface");
  p.swimming=sub;
  // In the water the up and down arrows raise and lower him instead of his gaze.
  const lift = held("ArrowUp") - held("ArrowDown");
  // Stepping sideways is a dodge, so it starts at a jog.
  const dodge = (held("KeyD") !== held("KeyA") || Math.abs(joy[0]) > 0.7) && !held("KeyW") && !held("KeyS") && Math.abs(joy[1]) < 0.4;
  // A broom gathers speed, and lets it go again. It does not switch between two of them.
  surge = p.fly ? surge + (+!!boost - surge) * (1 - Math.exp(-dt * (boost ? 2.6 : 2))) : +!!boost;
  const airy = p.fly && !!roomAt(p.x, p.y, p.z)?.airy;
  const scale = airy ? 5.4 + 3 * surge : p.aboard || p.climb
    ? 0
    : p.beak ? (p.fly ? 12 + 12 * surge : boost ? 5.6 : 1.9)
    : p.fly
      ? 21 + 19 * surge
      : sub
        ? (boost ? 6 : 3.4)
        : boost
          ? 5.2
          // The thumb says how fast. Keys can only be up or down, so with them he warms up.
          : thumb ? 2.7
              : 1.5 + 1.6 * (dodge ? 1 : smooth(0.35, 1.1, stroll));
  if (p.climb) clamber(dt);
  // Buckbeak does not go backwards.
  // In the air a thumb pushed sideways steers without losing way.
  const a = max(p.beak ? 0 : -9, held("KeyW") - held("KeyS") - joy[1] + (p.fly ? 0.7 * abs(joy[0]) * clamp(1 - joy[1] * 2.5) * (1 - 0.4 * clamp(-joy[1])) : 0)),
    b = held("KeyD") - held("KeyA") + joy[0],
    v = clamp(held("Space") - held("KeyC") + (sub ? lift : 0), -1, 1);
  p.stroll = [a, b];
  if (p.beak && !p.fly && !p.climb && v > 0) takeOff();
  stroll = clamp(stroll + ((a || b) && !p.fly && !sub ? dt * (boost ? 2 : 1) : -dt * 4), 0, 3.2);
  let auto = null;
  if (p.landing) {
    // Keys held since before the landing began do not count as taking over.
    const busy = a || b || v;
    if (!busy) p.landing.ready = true;
    if (busy && p.landing.ready && !grounded(p.x, p.y, p.z)) {
      p.landing = null;
      toast(p.beak ? "Buckbeak is yours to steer" : "You have the broom");
    } else if (dt > 0 && !(auto = steer(p.landing, p, dt))) touchDown();
  }
  const keyTurn = held("ArrowRight") - held("ArrowLeft");
  const aim = auto ? auto.spin : clamp(keyTurn + (p.fly || p.beak && !p.climb ? b : 0), -1, 1) * (p.beak ? 1.05 : 1.2);
  // A broom leans into a turn and out of it again. It does not snap round.
  swing = p.fly && !auto ? swing + (aim - swing) * (1 - Math.exp(-dt * 5)) : aim;
  const turnRate = swing * poise.grip;
  p.yaw += dt * turnRate;
  if (thumb && (!p.aboard || p.dining)) {
    // The view swings round after him, so one thumb is enough to go anywhere.
    // Left alone for a moment, it also comes back to level.
    if (clock.value - looked > 1.6 && !p.cart && !(sub && p.y < 0)) p.pitch += (-0.03 - p.pitch) * (1 - Math.exp(-dt * 1.4));
  }
  // It comes round gently, and not at all while he is walking straight on.
  veer += ((thumb && !p.aboard && !p.fly && !p.beak && joy[1] < 0.55 ? joy[0] * (0.7 + 0.6 * abs(joy[0])) : 0) - veer) * (1 - Math.exp(-dt * 7));
  p.yaw += dt * veer;
  p.pitch = clamp(
    p.pitch + dt * (sub ? 0 : lift) * 1.24,
    -1.51,
    1.51,
  );
  let ease = 1 - Math.exp(-dt * (p.beak ? (p.fly ? (a ? 1.5 : 0.9) : 2.6) : p.fly ? (a ? 3.4 : 1.7) : sub ? 4.8 : 8)),
    strafe = p.fly || p.beak ? 0 : b,
    k = scale / max(1, hypot(a, strafe));
  speed += (a * k - speed) * ease;
  side += (strafe * k - side) * ease;
  let dx = (speed * sin(p.yaw) + side * cos(p.yaw)) * dt,
    dz = (-speed * cos(p.yaw) + side * sin(p.yaw)) * dt;
  if (auto) {
    speed = auto.pace;
    side = 0;
    dx = auto.dx;
    dz = auto.dz;
  }
  const wasX = p.x, wasZ = p.z;
  // Feed the blow through the same collision substeps as normal movement.
  const decay = Math.exp(-5 * dt);
  dx += recoil.x * (1 - decay);
  dz += recoil.y * (1 - decay);
  recoil.multiplyScalar(decay);
  const rushing = p.fly && !auto && !p.beak && abs(speed) > 29 ? abs(speed) * dt : 0;
  let steps = Math.ceil(hypot(dx, dz) / 0.33);
  for (let i = 0; i < steps; i++) {
    let x = clamp(p.x + dx / steps, ...(atBurrow(p.z) ? [HOME.x - 300, HOME.x + 300] : [-1249, 1249])),
      z = clamp(p.z + dz / steps, ...(atBurrow(p.z) ? [HOME.z - 300, HOME.z + 300] : inAlley(p.z) ? [5200, 5550] : south(p.z) ? [1300, END + 72] : [-1249, 1249]));
    if (canStep(p, x, z)) { p.x = x; p.z = z; continue; }
    // Slip round trunks and corners rather than stopping dead.
    const sx = x - p.x, sz = z - p.z;
    let round = false;
    for (const turn of [0.5, -0.5, 1, -1]) {
      const c = cos(turn), s = sin(turn), k = turn === 0.5 || turn === -0.5 ? 0.9 : 0.6, nx = p.x + (sx * c - sz * s) * k, nz = p.z + (sx * s + sz * c) * k;
      // Only if the way beyond is open too, or he would shake in a corner.
      if (canStep(p, nx, nz) && canStep(p, nx + (nx - p.x), nz + (nz - p.z))) { p.x = nx; p.z = nz; round = true; break; }
    }
    if (round) continue;
    if (canStep(p,x,p.z)) p.x = x;
    if (canStep(p,p.x,z)) p.z = z;
  }
  // Whoever walks into him moves him aside.
  const nudge = !p.fly && !p.beak && !p.aboard && !p.climb && !p.watch && dt > 0 && jostled(p, dt);
  if (nudge && canStep(p, p.x + nudge.x, p.z + nudge.z)) { p.x += nudge.x; p.z += nudge.z; }
  // Should he ever stand inside something solid, he is put down at the nearest free place.
  wedged = !p.fly && !p.aboard && !p.climb && !roomAt(p.x, p.y, p.z) && hit(p.x, p.y, p.z, 0.02) ? wedged + dt : 0;
  if (wedged > 0.4) {
    wedged = 0;
    for (let r = 0.6, a = 0; r < 60; a += 0.9 / r, a > 6.3 && (a = 0, r += 0.6)) {
      const x = p.x + sin(a) * r, z = p.z + cos(a) * r, floor = ground(x, z), y = floor + 1.72;
      if (floor < 0.4 || abs(y - p.y) > 6 || hit(x, y, z, 0.4) || roomAt(x, y, z) || nearTree(x, z, (t, d) => d < (t.r + 0.4) ** 2)) continue;
      p.x = x; p.z = z; p.y = y; speed = side = 0; break;
    }
  }
  if (!p.fly && p.y > 80) hurry(p, p.x - wasX, p.z - wasZ, dt, (x, z) => canStep(p, x, z));
  if (auto) {
    const moved = hypot(p.x - wasX, p.z - wasZ), wanted = hypot(auto.dx, auto.dz);
    if (auto.d > 1.4 && wanted > 0.01 && moved < wanted * 0.35) p.landing.stuck += dt;
    else p.landing.stuck = max(0, p.landing.stuck - dt * 0.6);
    // A way that proves blocked is planned again from here.
    if (p.landing.time > 40 || p.landing.stuck > 5) p.landing = plan(p, 0) || p.landing;
  }
  // Into a trunk or a wall at full tilt.
  if (rushing && hypot(p.x - wasX, p.z - wasZ) < rushing * 0.3 && poise.fall(p.flightBank)) {
    recoil.set(-sin(p.yaw), cos(p.yaw)).multiplyScalar(3.4); speed *= 0.1; tumble();
  }
  if (p.fly && !p.landing && grounded(p.x, p.y, p.z)) land("Tangled canopy  ·  Landing");
  const floor=floorAt(p.x,p.z,p.y)+1.72;
  const climbing = vertical;
  if (p.aboard) {
    speed = side = 0;
  } else if (p.fly) {
    if (!auto) vertical +=
      (v * (airy ? 4.2 : 10 + 9 * surge) + speed * sin(p.pitch) * 0.65 - vertical) * ease;
    const water = waterLevelAt(p.x, p.z);
    const overWater = water > floor - 1.72 + 0.08;
    const clearance = overWater ? water + (p.beak ? 1.95 : 0.87) : 1.3;
    if (poise.left > 0) { vertical += (-11 * Math.min(1, poise.left) - vertical) * (1 - Math.exp(-dt * 5)); speed += (13 - speed) * (1 - Math.exp(-dt * 2.6)); }
    if (auto) vertical += (auto.climb - vertical) * (1 - Math.exp(-dt * 5));
    if (!auto && speed > 7 && dt > 0) {
      // Rising ground ahead lifts him early and gently, before it can bump him.
      let need = -99;
      for (const s of [0.12, 0.3, 0.55, 0.9, 1.3]) {
        const x = p.x + sin(p.yaw) * speed * s, z = p.z - cos(p.yaw) * speed * s;
        need = max(need, (floorAt(x, z, p.y + 3) + 1.72 + 1.1 - p.y) / (s + 0.12));
      }
      if (need > vertical) vertical += (min(need, 34) - vertical) * (1 - Math.exp(-dt * 10));
    }
    const y = clamp(p.y + vertical * dt, auto ? floor - 0.02 : max(clearance, floor + (p.beak ? 0.7 : 0.42)), 510);
    // What still comes up under him pushes him up firmly, but does not throw him.
    const up = auto || p.y < clearance ? y : min(y, max(p.y + vertical * dt, p.y + 16 * dt));
    if (!hit(p.x, up, p.z)) p.y = up;
  } else if (floor < .52 && p.y < 1) {
    // He floats until he dives. From then on he keeps his depth, wherever he looks or
    // swims, until he is told to come up.
    if (v < 0 || p.y < -.3) p.under = true;
    const desired = v ? v*(boost?8:4.6) : !p.under ? 1.7 : p.y > -.3 ? -.8 : 0;
    vertical += (desired-vertical)*(1-Math.exp(-dt*6));
    p.y = clamp(p.y+dt*vertical, floor, .52);
    if(p.y===floor || p.y===.52)vertical=0;
    if(p.y===.52)p.under=false;
  } else {
    vertical=0;
    p.under=false;
    const target = max(0.5, floor);
    p.y = max(
      target - 0.26,
      p.y + max(-19 * dt, (target - p.y) * (1 - Math.exp(-15 * dt))),
    );
  }
  if (p.fly && !p.beak && !auto && !p.watch) {
    const news = poise.update(dt, clock.value, { speed, turn: turnRate + (dt > 0 ? pointerTurn / dt : 0) * 0.6, heave: dt > 0 ? (vertical - climbing) / dt : 0 });
    if (news === "wobble") { toast("The broom is shaking · Ease off"); audio.voice(p, camera.position, "creak"); }
    else if (news === "fall") tumble();
    else if (news === "caught") toast("Got it! That was close");
  } else poise.clear();
  p.flightRoll = poise.roll; p.falling = poise.left > 0 ? poise.wobble : 0;
  if (dt > 0) {
    const pitch = p.fly
      ? clamp(Math.atan2(vertical, 17 + Math.abs(speed) * 0.45), -0.51, 0.47)
      : 0;
    const bank = p.fly
      ? clamp((turnRate + pointerTurn / dt) * 0.29, -0.58, 0.58)
      : 0;
    const response = 1 - Math.exp(-dt * 6);
    p.flightPitch += (pitch - p.flightPitch) * response;
    p.flightBank += (bank - p.flightBank) * response;
    pointerTurn = 0;
  }
  if (mirror(p)) {
    side = speed = 0;
    toast("Through the looking glass");
  }
  const through = !p.beak && stepThrough(p);
  if (through) {
    side = speed = 0;
    toast(through);
  }
  if (tree.update(p, dt)) {
    recoil.set(p.x - willow.x, p.z - willow.z);
    if (!recoil.lengthSq()) recoil.set(0, 1);
    recoil.setLength(p.fly ? 9 : 6.5);
    p.landing = null;
    speed *= 0.14;
    side *= 0.14;
    if (p.fly) vertical = 8;
    shake = 0.38;
    toast("Struck by the Whomping Willow");
  }
  shake = max(0, shake - dt);
  bob += dt * hypot(speed, side) * 2;
  // His feet find every stone and tussock. The eye glides over them.
  const eye = (p.level = glide(p, dt));
  camera.position.set(
    p.x,
    eye +
      (p.fly
        ? 0.067 * sin(clock.value * 2)
        : sub ? .035*sin(clock.value*2.2)*min(1,abs(p.y)*4) : sin(bob) * 0.033 * min(1, hypot(speed, side)) * (p.beak ? 0 : 1)),
    p.z,
  );
  if (!roomAt(p.x,p.y,p.z)) camera.position.y=Math.max(camera.position.y,height(p.x,p.z)+.5);
  camera.rotation.set(p.pitch, -p.yaw, p.fly ? -p.flightBank * 0.15 - (poise.left > 0 ? 0.32 * sin(poise.roll) : poise.roll * 0.12) : 0, "YXZ");
  if (shake) camera.rotateZ(0.19 * shake * sin(shake * 58));
  const f =
    (p.dining ? 71 : camera.aspect < 1 ? 72 : 54) +
    (p.fly ? min(13, hypot(speed, side) * 0.31) : 0);
  if (abs(camera.fov - f) > 0.05) {
    camera.fov += (f - camera.fov) * ease;
    camera.updateProjectionMatrix();
  }
}
const level = { y: 0, v: 0, on: false };
function glide(p, dt) {
  const walking = !p.fly && !p.aboard && !p.climb && !p.beak && p.y > 0.6;
  if (!walking || !level.on || abs(p.y - level.y) > 1.2) { level.on = walking; level.y = p.y; level.v = 0; return p.y; }
  const w = 11, n = Math.ceil(dt / 0.012) || 0, h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { level.v += (w * w * (p.y - level.y) - 2 * w * level.v) * h; level.y += level.v * h; }
  return level.y = clamp(level.y, p.y - 0.32, p.y + 0.32);
}
function tumble() {
  shake = 0.5; toast("You lose your balance!");
  audio.voice(p, camera.position, "swish"); audio.voice(p, camera.position, "thud"); alarm(p.x, p.z, 45);
}
const haunt = shriekingShack();
const audio = ambience(), tree = createWillow(audio);
travel(0);
const dive = depths(),
  rail = railway(p),
  mount = broom(),
  population = life(),
  play = playtime();
const moments = encounters(p, audio), cumulus = clouds(), aloft = airborne();
const magic = wands(p, audio, toast);
const drifts = snowWork(p, aloft.dust);
const japes = pranks(magic.dust, aloft.dust), wonders = marvels(audio);
magic.work = spellwork(p, audio, toast, { stock: moments.wild.stock, wild: moments.wild.woods.wild, village: hogsmeade.things, aloft });
{
  const lamp = $("#lumos"), cast = $("#cast"), pick = $("#spell");
  const label = () => { const s = SPELLS[magic.state.spell]; cast.firstChild.data = s.icon; $("#spellName").textContent = s.short ?? s.name; cast.ariaLabel = `Cast ${s.name} (Q)`; };
  const light = () => { magic.light(); };
  const next = (i) => { magic.choose(i); label(); };
  // In the yard any spell will do for the wall.
  const cast_ = () => { magic.cast(); diagon.strike(p); };
  // On a touch screen the other thumb is often down, and then there is no click.
  for (const [el, act] of [[lamp, light], [cast, () => cast_()], [pick, () => next()]]) { el.onpointerdown = act; el.onclick = (e) => { if (e.detail === 0) act(); }; }
  addEventListener("keydown", (e) => {
    if (e.repeat || $("dialog").open || /^(INPUT|SELECT)$/.test(e.target?.tagName)) return;
    if (e.code === "KeyL") light();
    if (e.code === "KeyQ") cast_();
    if (e.code === "KeyZ") next();
    if (/^Digit[1-7]$/.test(e.code)) next(+e.code.at(-1) - 1);
  });
  label();
}
const updateHud = hud(p, travel, fly, audio.toggle, quality);
let ready = false, lampLit = false;
let mist=0;
const murk = new T.Color();
// Frames never come quite evenly. The world moves by their average, and makes up the difference
// little by little, so that an odd late frame is not seen as a jerk.
let even = 0, owed = 0;
function steady(raw) {
  if (SHOOTING || !even || raw > 0.09 || raw <= 0) { even = raw; owed = 0; return raw; }
  even += (raw - even) * 0.12;
  owed += raw - even;
  const paid = clamp(owed * 0.08, -even * 0.2, even * 0.2);
  owed -= paid;
  if (abs(owed) > 0.12) owed = 0;
  return even + paid;
}
function draw(t = performance.now()) {
  const dt = steady(last ? clamp((t - last) * 0.001, 0, 0.1) : 0);
  last = t;
  if ($("dialog").open) {
    keys.clear();
    return;
  }
  clock.value += dt; drawn.n++;
  p.hour = (p.hour + (dt * p.speed) / 60) % 24;
  turnYear(p, dt);
  rail(dt);
  cartRide(dt, p);
  move(dt);
  if (p.beak) moments.wild.buck.carry(dt, p);
  mount(p, side, speed, dt, magic, moments.wild.buck.seat);
  magic.update(dt);
  aid.lit = magic.state.lit; aid.dust = magic.dust;
  if (lampLit !== magic.state.lit) $("#lumos").setAttribute("aria-pressed", String((lampLit = magic.state.lit)));
  school.update(dt, p, toast);
  school.shell.update(p.hour);
  population(dt, p);
  play.update(dt, p);
  audio.update(dt, p, hypot(speed, side), moments.wild.stalker);
  moments.update(dt, hypot(speed, side));
  japes.update(dt, p); wonders.update(dt, p, aloft.dust);
  for (const c of chills.splice(0)) { audio.voice(p, c, c.kind); if (c.say) toast(c.say); }
  drift(dt);
  for (let i = bumps.length; i--;) if (clock.value >= bumps[i].after) { const [c] = bumps.splice(i, 1); audio.voice(p, c, c.kind); }
  for (const c of japes.calls.splice(0)) audio.voice(p, c, c.kind);
  aloft.update(dt, p, hypot(speed, side)); hush(dt);
  drifts.update(dt, hypot(speed, side), sunDir.value, day.value * (1 - 0.8 * heaven.front));
  for (const c of aloft.calls.splice(0)) audio.voice(p, c, c.kind);
  updateHud();
  const squid = dive(p);
  animateCreatures(p, dt, clock.value, q, audio);
  visibility(q === "Balanced" && (light ? p.fly || beat.step > 3 : beat.step > 2) ? "Performance" : q);
  fill.value = inAlley(p.z) ? 1 : atBurrow(p.z) ? 0 : p.z < END - 200 ? 0 : sheltered(p.x, p.z) ? 1 : 0.35;
  if (light) { plainer(camera.position); stoop(camera.position.y - max(0, height(camera.position.x, camera.position.z)), camera.position.y, camera.position); }
  air(p.hour, p.weather);
  school.lighting();
  // In a tunnel there is no daylight to colour the air.
  const hole = buried(camera.position.z) * +(camera.position.y < 34 && abs(camera.position.x + 765) < 6);
  if (hole) { scene.fog.density += hole * 0.02; scene.fog.color.lerp(murk.setRGB(0.012, 0.01, 0.009), hole); }
  // The canopy opens over the sanctuary, so the forest gloom lifts there.
  const density=(wood(p.x,p.z)*(.3+.45*bog(p.x,p.z))+.12*moor(p.x,p.z))*(1-.86*openness(p.x,p.z))
  mist+=(density-mist)*(1-Math.exp(-dt*2))
  if (mist>.001 && p.y > 0) {
    const f = mist*clamp((height(p.x,p.z)+45-p.y)/25);
    scene.fog.density += f * 0.0145;
    scene.fog.color.lerp(new T.Color(0x425964), f * 0.88);
  }
  // In the hollow the mist is dim but paler than the trunks, so they loom out of it.
  const dread = shadeAt(camera.position.x, camera.position.y, camera.position.z);
  if (dread > 0) {
    scene.fog.density += dread * (0.012 + 0.01 * (1 - day.value));
    scene.fog.color.lerp(murk.setRGB(0.012 + 0.052 * day.value, 0.018 + 0.066 * day.value, 0.021 + 0.06 * day.value), dread * 0.95);
  }
  cumulus.update(dt, p); veil.value = cumulus.inside;
  // Highland air: thin, cold and pale about the village streets.
  keeper.update(dt, p);
  diagon.update(dt, p, toast); weasleys.update(dt, p, toast);
  // A hundred chimneys, brews and dinners make the air between the shops golden.
  if (inAlley(p.z)) { scene.fog.density += 0.0125; scene.fog.color.lerp(murk.setRGB(0.05 + day.value * 0.66, 0.035 + day.value * 0.5, 0.03 + day.value * 0.33), 0.62); }
  const { cold, near } = hogsmeade.update(dt, p, clock.value, hypot(speed, side));
  for (const { calls } of [hogsmeade.beasts, hogsmeade.windows, hogsmeade.evening]) for (const c of calls.splice(0)) audio.voice(p, c, c.kind);
  for (const c of school.nuisance.calls.splice(0)) audio.voice(p, c, c.kind);
  haunt.update(dt, p);
  for (const calls of [school.growls, diagon.calls, weasleys.calls, deepCalls, haunt.calls, below, ...rail.calls()]) for (const c of calls.splice(0)) audio.voice(p, c, c.kind);
  if (tree.state.say) { toast(tree.state.say); tree.state.say = null; }
  audio.inn(p, hogsmeade.evening.tavern);
  if (near > 0.01 && p.y > 0) {
    // By the village the haze takes the colour of the sky behind the peaks.
    const dusk = skyPower.value;
    scene.fog.density += cold * 0.0016;
    scene.fog.color.lerp(murk.setRGB(0.015 + day.value * (0.4 - 0.1 * dusk), 0.021 + day.value * (0.48 - 0.27 * dusk), 0.04 + day.value * (0.58 - 0.34 * dusk)), near * 0.8);
  }
  haze.eye = camera.position; haze.far = !p.fly && dread > 0.05 || mist > 0.3 && !p.fly ? 2.4 / Math.max(scene.fog.density, 1e-4) : Infinity;
  // Everything is placed once, however many times it is drawn.
  strip(scene);
  for (const o of scene.children) place(o);
  if (school.deep || south(p.z)) renderer.render(scene, camera); else water(renderer, squid, !!roomAt(p.x, p.y, p.z));

  if (!ready) {
    ready = true; setTimeout(openGate, 1500);
    $("#load").style.opacity = 0;
    setTimeout(() => $("#load").remove(), 650);
  }
  if (!careful && (!SHOOTING || location.search.includes("warm"))) quiet.on ||= !!(quiet.since = clock.value || 0.001);
  tend(renderer);
  forget(renderer, scene);
}
// The line at the foot of the settings says how the pictures have been coming, in the air and
// on the ground, so that a slow phone can be told from an uneven one.
const tally = { air: [], land: [], was: 0 };
function count(t, work) {
  const gap = t - tally.was; tally.was = t;
  if (gap > 0 && gap < 2000) { const l = p.fly ? tally.air : tally.land; l.push([gap, work]); if (l.length > 1500) l.splice(0, 500); }
}
const told = (name, l) => {
  if (l.length < 60) return "";
  const gaps = l.map((v) => v[0]).sort((a, b) => a - b), work = l.map((v) => v[1]).sort((a, b) => a - b), at = (v, k) => v[Math.floor((v.length - 1) * k)].toFixed(0);
  return `${name} ${(1000 * l.length / gaps.reduce((a, b) => a + b)).toFixed(0)}/s · ${at(gaps, 0.5)}-${at(gaps, 0.95)}-${at(gaps, 1)} · ${at(work, 0.5)}-${at(work, 0.95)}`;
};
$("#settings")?.addEventListener("click", () => {
  $("#report").textContent = [told("Air", tally.air), told("Ground", tally.land), `${light ? "Phone" : "Full"}${careful ? " careful" : ""} ${beat.step} · ${canvas.width}×${canvas.height} · ${renderer.info.memory.textures}/${renderer.info.memory.geometries} · ${(store.pictures / 1048576).toFixed(0)} MB${store.small ? ` (${store.small} put away)` : ""}`].filter(Boolean).join("\n");
});
function loop(t) {
  requestAnimationFrame(loop);
  if (!due(t)) return;
  const from = performance.now(); draw(t); const work = performance.now() - from; beat.work += (work - beat.work) * 0.03; count(t, work);
}
if (import.meta.env.DEV)
  window.debug = {
    store,
    camera,
    renderer,
    scene,
    p,
    move,
    fly,
    travel,
    mount,
    aloft, drifts, cumulus, poise, japes, wonders,
    sway: () => ({ speed, side }),
    draw,
    rail,
    moments,
    tree,
    residents,
    animateCreatures,
    dive,
    settled,
    hogsmeade,
    keeper, diagon, weasleys,
    magic,
    play,
    haunt,
    school,
    quality,
    audio,
    clock,
    season,
    yearly,
    heaven,
  };
T.DefaultLoadingManager.onProgress = (_, i, n) =>
  $("progress") && ($("progress").value = (i / n) * 100);
T.DefaultLoadingManager.onLoad = () => {
  T.DefaultLoadingManager.onLoad = undefined;
  draw();
  if (!SHOOTING) requestAnimationFrame(loop);
};
