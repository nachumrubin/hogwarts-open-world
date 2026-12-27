import { shadeAt, wood, bog, moor } from "./world/WoodLand";
import {register} from "./world/approved";
import {canStep,grounded,floorAt} from './player/PlayerController'
import { plan, steer } from './player/Autopilot'
import { createWillow } from "./world/Willow";
import {waterLevelAt, willow} from './world/layout'
import { openness } from "./world/SanctuaryLand";
import { animateCreatures, residents, settled } from "./creatures";
import { encounters } from "./encounters";
import { depths } from "./depths";
import { railway } from "./train";
import { broom } from "./flight";
import { mirror, mirrors } from "./library";
import { hogwarts, carry, stepThrough, hurry } from "./castle/Castle";
import { roomAt } from "./castle/Frame";
import { life } from "./life";
import { ambience } from "./audio";
import { region } from "./region";
import { village } from "./world/Village";
import { keepersHut } from "./world/KeepersHut";
import * as T from "three";
import { day, landmark,scene, camera, clock, hit, visibility } from "./kit";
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
import { sky, terrain, lake, skyPower } from "./air";
import { castle } from "./castle";
import { nature } from "./nature";
import { hud, toast, $ } from "./hud";
register(import.meta.glob("./approved/*.approved.json",{eager:true,import:"default"}));
const canvas = $("#world"),
  renderer = new T.WebGLRenderer({
    antialias: true,
    canvas,
    powerPreference: "high-performance",
  });
const p = {
  hour: 6.7,
  speed: 1,
  fly: false,
  flightPitch: 0,
  flightBank: 0,
  weather: "Clear",
  climate: "Dynamic",
  sensitivity: 1,
};
let speed = 0,
  side = 0,
  vertical = 0,
  pointerTurn = 0,
  bob = 0,
  last = 0,
  q = "Balanced";
function quality(next = q) {
  q = next;
  renderer.setPixelRatio(
    q === "High"
      ? Math.min(devicePixelRatio, 2)
      : q === "Performance"
        ? 0.65
        : Math.min(1.25, devicePixelRatio),
  );
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 72 : 54;
  camera.updateProjectionMatrix();
}
quality();
addEventListener("resize", () => quality());
const air = sky(renderer),
  water = lake();
terrain();
// The old castle took 5888 numbers from the world's sequence. The new one has its own, so
// every tree and village after it stays where it was.
const school = hogwarts();
seeded(7936, () => { landmark(castle, -241, 37, -180); mirrors().forEach((g) => g.traverse((o) => o.layers.enable(1))); });
for (let i = 0; i < 5888; i++) rand();
nature();
region();
const hogsmeade = village(renderer);
const keeper = keepersHut();
// A tap leaves both thumbs free for steering and altitude. Secondary
// touches (while holding the stick) do not always generate a click.
const boostButton = $("#boost");
let touchBoost = false;
function setBoost(enabled) {
  touchBoost = enabled;
  boostButton.setAttribute("aria-pressed", String(enabled));
}
boostButton.onpointerdown = () => setBoost(p.fly && !touchBoost);
boostButton.onclick = (e) => {
  if (e.detail === 0) setBoost(p.fly && !touchBoost);
};
const recoil = new T.Vector2();
let shake = 0;
function travel(index) {
  tree.reset();
  recoil.set(0, 0);
  shake = 0;
  setBoost(false);
  p.landing = null;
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
function fly() {
  if (p.ride || p.watch) return;
  if (!p.fly && grounded(p.x,p.y,p.z)) return toast("The canopy is too tangled to fly");
  if (!p.fly && p.y < 0) {
    toast("Surface to mount your broom");
    return;
  }
  if (p.landing) {
    if (grounded(p.x, p.y, p.z)) return;
    p.landing = null;
    toast("You have the broom");
    return;
  }
  setBoost(false);
  if (!p.fly && roomAt(p.x, p.y, p.z)) return toast("No brooms indoors  ·  Mr Filch is watching");
  if (p.fly) return land("Landing  ·  Steer to take over");
  p.fly = true;
  {
    vertical = 8;
    toast(matchMedia("(pointer: coarse)").matches
      ? "↑ ↓ to change height  ·  Tap Boost for speed"
      : "Space to rise  ·  C to descend  ·  Shift to boost");
  }
}
// The broom finds its own way down. See player/Autopilot.js.
function land(message) {
  p.landing = plan(p, speed);
  if (!p.landing) return toast("Nowhere to land here");
  setBoost(false);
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
  setBoost(false);
});
let drag = null,
  joy = [0, 0];
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointerup = (e) => {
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
  const turn = dx * 0.0026 * p.sensitivity;
  p.yaw += turn;
  if (p.fly && !p.watch) pointerTurn += turn;
  p.pitch = clamp(p.pitch - dy * 0.0026 * p.sensitivity, -1.51, 1.51);
}
canvas.onpointermove = (e) => {
  if (e.pointerType === "touch" && drag) {
    look((e.clientX - drag[0]) * 1.8, (e.clientY - drag[1]) * 1.8);
    drag = [e.clientX, e.clientY];
  }
};
for (let id of ["stick", "rise", "sink"]) {
  const el = $("#" + id);
  const key = id === "rise" ? "Space" : "KeyC";
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    if (id === "stick") el.onpointermove(e);
    else keys.add(key);
  };
  el.onpointermove = (e) => {
    if (id !== "stick" || !el.hasPointerCapture(e.pointerId)) return;
    const b = el.getBoundingClientRect();
    joy = [
      clamp((e.clientX - b.x - 50) / 31, -1, 1),
      clamp((e.clientY - b.y - 50) / 31, -1, 1),
    ];
    el.style.setProperty("--x", joy[0] * 30 + "px");
    el.style.setProperty("--y", joy[1] * 30 + "px");
  };
  el.onlostpointercapture = () => {
    if (id === "stick") {
      joy = [0, 0];
      el.removeAttribute("style");
    } else keys.delete(key);
  };
}
const held = (k) => +keys.has(k);
// How long he has been on his feet and moving. He walks at first, then jogs.
let stroll = 0;
function move(dt) {
  if (p.watch) {
    speed = side = 0;
    return;
  }
  // A staircase that moves takes whoever stands on it along.
  if (!p.fly) p.yaw -= carry(p);
  const boost = held("ShiftLeft") || held("ShiftRight") || (p.fly && touchBoost),
    sub = !p.fly && !p.ride && ground(p.x, p.z) < -1.2 && p.y < 1;
  if (sub && !p.swimming) toast(matchMedia("(pointer: coarse)").matches ? "Hold ↓ to dive · Hold ↑ to surface" : "Hold C to dive · Space to surface");
  p.swimming=sub;
  // Stepping sideways is a dodge, so it starts at a jog.
  const dodge = (held("KeyD") !== held("KeyA") || Math.abs(joy[0]) > 0.7) && !held("KeyW") && !held("KeyS") && Math.abs(joy[1]) < 0.4;
  const scale = p.ride
    ? 0
    : p.fly
      ? boost
        ? 53
        : 21
      : sub
        ? (boost ? 9 : 4.6)
        : boost
          ? 8.2
          : 1.5 + 2.8 * (dodge ? 1 : smooth(1.2, 2.4, stroll));
  const a = held("KeyW") - held("KeyS") - joy[1],
    b = held("KeyD") - held("KeyA") + joy[0],
    v = held("Space") - held("KeyC");
  stroll = clamp(stroll + ((a || b) && !p.fly && !sub ? dt * (boost ? 2 : 1) : -dt * 4), 0, 3.2);
  let auto = null;
  if (p.landing) {
    // Keys held since before the landing began do not count as taking over.
    const busy = a || b || v;
    if (!busy) p.landing.ready = true;
    if (busy && p.landing.ready && !grounded(p.x, p.y, p.z)) {
      p.landing = null;
      toast("You have the broom");
    } else if (dt > 0 && !(auto = steer(p.landing, p, dt))) touchDown();
  }
  const keyTurn = held("ArrowRight") - held("ArrowLeft");
  const turnRate = auto ? auto.spin : clamp(keyTurn + (p.fly ? b : 0), -1, 1) * 1.64;
  p.yaw += dt * turnRate;
  p.pitch = clamp(
    p.pitch + dt * (held("ArrowUp") - held("ArrowDown")) * 1.24,
    -1.51,
    1.51,
  );
  let ease = 1 - Math.exp(-dt * (p.fly ? 3.4 : sub ? 4.8 : 11)),
    strafe = p.fly ? 0 : b,
    k = scale / max(1, hypot(a, strafe));
  speed += (a * k - speed) * ease;
  side += (strafe * k - side) * ease;
  const forward = sub && p.y < 0 ? speed*cos(p.pitch) : speed;
  let dx = (forward * sin(p.yaw) + side * cos(p.yaw)) * dt,
    dz = (-forward * cos(p.yaw) + side * sin(p.yaw)) * dt;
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
  let steps = Math.ceil(hypot(dx, dz) / 0.33);
  for (let i = 0; i < steps; i++) {
    let x = clamp(p.x + dx / steps, -1249, 1249),
      z = clamp(p.z + dz / steps, -1249, 1249);
    if (canStep(p,x,p.z)) p.x = x;
    if (canStep(p,p.x,z)) p.z = z;
  }
  if (!p.fly && p.y > 80) hurry(p, p.x - wasX, p.z - wasZ, dt, (x, z) => canStep(p, x, z));
  if (auto) {
    const moved = hypot(p.x - wasX, p.z - wasZ), wanted = hypot(auto.dx, auto.dz);
    if (auto.d > 1.4 && wanted > 0.01 && moved < wanted * 0.35) p.landing.stuck += dt;
    else p.landing.stuck = max(0, p.landing.stuck - dt * 0.6);
    // A way that proves blocked is planned again from here.
    if (p.landing.time > 40 || p.landing.stuck > 5) p.landing = plan(p, 0) || p.landing;
  }
  if (p.fly && !p.landing && grounded(p.x, p.y, p.z)) land("Tangled canopy  ·  Landing");
  const floor=floorAt(p.x,p.z,p.y)+1.72;
  if (p.ride) {
    speed = side = 0;
  } else if (p.fly) {
    if (!auto) vertical +=
      (v * (boost ? 30 : 12) + speed * sin(p.pitch) * 0.65 - vertical) * ease;
    const water = waterLevelAt(p.x, p.z);
    const overWater = water > floor - 1.72 + 0.08;
    const clearance = overWater ? water + 0.87 : 1.3;
    if (auto) vertical += (auto.climb - vertical) * (1 - Math.exp(-dt * 5));
    const y = clamp(p.y + vertical * dt, auto ? floor - 0.02 : max(clearance, floor + 0.42), 510);
    if (!hit(p.x, y, p.z)) p.y = y;
  } else if (floor < .52 && p.y < 1) {
    // Hold at the surface until a deliberate dive, then follow the gaze.
    const aim = p.y < 0 ? speed*sin(p.pitch) : 0;
    const desired = v ? v*(boost?8:4.6) : p.y>=0 ? 1.7 : aim;
    vertical += (desired-vertical)*(1-Math.exp(-dt*6));
    p.y = clamp(p.y+dt*vertical, floor, .52);
    if(p.y===floor || p.y===.52)vertical=0;
  } else {
    vertical=0;
    const target = max(0.5, floor);
    p.y = max(
      target - 0.26,
      p.y + max(-19 * dt, (target - p.y) * (1 - Math.exp(-15 * dt))),
    );
  }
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
  const through = stepThrough(p);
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
  camera.position.set(
    p.x,
    p.y +
      (p.fly
        ? 0.067 * sin(clock.value * 2)
        : sub ? .035*sin(clock.value*2.2)*min(1,abs(p.y)*4) : sin(bob) * 0.033 * min(1, hypot(speed, side))),
    p.z,
  );
  if (!roomAt(p.x,p.y,p.z)) camera.position.y=Math.max(camera.position.y,height(p.x,p.z)+.5);
  camera.rotation.set(p.pitch, -p.yaw, p.fly ? -p.flightBank * 0.15 : 0, "YXZ");
  if (shake) camera.rotateZ(0.19 * shake * sin(shake * 58));
  const f =
    (p.dining ? 71 : camera.aspect < 1 ? 72 : 54) +
    (p.fly ? min(13, hypot(speed, side) * 0.31) : 0);
  if (abs(camera.fov - f) > 0.05) {
    camera.fov += (f - camera.fov) * ease;
    camera.updateProjectionMatrix();
  }
}
const audio = ambience(), tree = createWillow(audio);
travel(0);
const dive = depths(),
  rail = railway(p),
  mount = broom(),
  population = life();
const moments = encounters(p, audio);
const updateHud = hud(p, travel, fly, audio.toggle, quality);
let ready = false;
let mist=0;
const murk = new T.Color();
function draw(t = performance.now()) {
  const dt = last ? min(0.1, (t - last) * 0.001) : 0;
  last = t;
  if ($("dialog").open) {
    keys.clear();
    requestAnimationFrame(draw);
    return;
  }
  clock.value += dt;
  p.hour = (p.hour + (dt * p.speed) / 60) % 24;
  p.weather =
    p.climate === "Dynamic"
      ? [
          "Clear",
          "Mist",
          "Mist",
          "Clear",
          "Clear",
          "Rain",
          "Clear",
          "Clear",
          "Clear",
          "Clear",
          "Mist",
          "Rain",
        ][Math.floor(p.hour / 2)]
      : p.climate;
  rail(dt);
  move(dt);
  mount(p, side, speed, dt);
  school.update(dt, p, toast);
  school.shell.update(p.hour);
  population(dt, p);
  audio.update(dt, p, hypot(speed, side), moments.wild.stalker);
  moments.update(dt, hypot(speed, side));
  updateHud();
  const squid = dive(p);
  animateCreatures(p, dt, clock.value, q, audio);
  visibility(q);
  air(p.hour, p.weather);
  school.lighting();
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
  // Highland air: thin, cold and pale about the village streets.
  keeper.update(dt, p);
  const { cold, near } = hogsmeade.update(dt, p, clock.value, hypot(speed, side));
  for (const { calls } of [hogsmeade.beasts, hogsmeade.windows, hogsmeade.evening]) for (const c of calls.splice(0)) audio.voice(p, c, c.kind);
  for (const c of school.nuisance.calls.splice(0)) audio.voice(p, c, c.kind);
  audio.inn(p, hogsmeade.evening.tavern);
  if (near > 0.01 && p.y > 0) {
    // By the village the haze takes the colour of the sky behind the peaks.
    const dusk = skyPower.value;
    scene.fog.density += cold * 0.0016;
    scene.fog.color.lerp(murk.setRGB(0.015 + day.value * (0.4 - 0.1 * dusk), 0.021 + day.value * (0.48 - 0.27 * dusk), 0.04 + day.value * (0.58 - 0.34 * dusk)), near * 0.8);
  }
  if (school.deep) renderer.render(scene, camera); else water(renderer,squid);

  if (!ready) {
    ready = true;
    $("#load").style.opacity = 0;
    setTimeout(() => $("#load").remove(), 650);
  }
  if (!(import.meta.env.DEV && location.search.includes("shot")))
    requestAnimationFrame(draw);
}
if (import.meta.env.DEV)
  window.debug = {
    camera,
    renderer,
    scene,
    p,
    move,
    fly,
    travel,
    mount,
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
    keeper,
    school,
    quality,
    audio,
    clock,
  };
T.DefaultLoadingManager.onProgress = (_, i, n) =>
  $("progress") && ($("progress").value = (i / n) * 100);
T.DefaultLoadingManager.onLoad = () => {
  T.DefaultLoadingManager.onLoad = undefined;
  draw();
};
