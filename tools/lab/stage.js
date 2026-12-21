import * as T from "three";
import { scene, camera, controls, render } from "../turntable";
import { hall } from "../../src/castle";
import {
  clock,
  texture,
  paint,
  solid,
  flush,
  scene as kitScene,
} from "../../src/kit";
import { seeded, rand } from "../../src/land";
import { build, defaults } from "./catalog";
export const stages = [
  "Studio",
  "Castle courtyard",
  "Great Hall",
  "Hogsmeade",
  "Forest clearing",
  "Deep forest",
  "Lake shore",
  "Underwater",
  "Highlands",
];
export const weather = [
  "Clear",
  "Overcast",
  "Rain",
  "Heavy rain",
  "Mist",
  "Snow",
  "Thunderstorm",
];
export const settings = {
  Light: {
    hour: [12, 0, 24, 0.1],
    sunAngle: [-36, -180, 180, 1],
    sunlight: [2.8, 0, 6, 0.1],
    ambient: [1.67, 0, 4, 0.01],
    warmth: [0.32, 0, 1, 0.01],
    exposure: [1, 0.2, 2.5, 0.05],
    shadows: true,
  },
  Atmosphere: {
    season: ["Summer", "Autumn", "Winter", "Spring"],
    fog: [0, 0, 0.15, 0.001],
    wind: [0.5, 0, 4, 0.1],
    direction: [0, -180, 180, 1],
    gusts: [0.3, 0, 1, 0.01],
    wetness: [0, 0, 1, 0.05],
    snowCover: [0, 0, 1, 0.05],
    sound: false,
  },
  Camera: {
    fov: [34, 18, 86, 1],
    orbit: false,
    orbitSpeed: [1, 0.2, 4, 0.1],
    grid: false,
    scaleGuide: false,
    walk: false,
  },
};
export const env = { stage: stages[0], weather: weather[0] };
for (const block of Object.values(settings))
  for (const [k, s] of Object.entries(block))
    env[k] = Array.isArray(s) ? s[0] : s;
const lake = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshStandardMaterial({
    color: 0x235463,
    roughness: 0.21,
    metalness: 0.18,
  }),
);
lake.rotation.x = -Math.PI / 2;
scene.add(lake);
const [sky, sun, rim] = scene.children.filter((i) => i.isLight);
render.shadowMap.enabled = true;
render.shadowMap.type = T.PCFSoftShadowMap;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.00025;
scene.add(sun.target);
const floor = new T.Mesh(
  new T.CircleGeometry(1, 96),
  new T.MeshStandardMaterial(),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
const shade = new T.Mesh(
  new T.PlaneGeometry(),
  new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(128, 128, (g) => {
      const a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      a.addColorStop(0, "#040e12aa");
      a.addColorStop(1, "#040e1200");
      g.fillStyle = a;
      g.fillRect(0, 0, 128, 128);
    }),
  }),
);
shade.rotation.x = -Math.PI / 2;
const grid = new T.GridHelper(100, 100, 0xe6bb75, 0xb2d9dc);
grid.material.transparent = true;
grid.material.opacity = 0.28;
const guide = build("student", defaults("student")).root;
const skyDome = new T.Mesh(
  new T.SphereGeometry(1, 48, 24),
  new T.MeshBasicMaterial({
    map: texture("sky"),
    side: T.BackSide,
    fog: false,
    depthWrite: false,
  }),
);
const geometry = new T.BufferGeometry();
const initial = seeded(987, () => Float32Array.from({ length: 6000 }, rand));
const positions = new T.BufferAttribute(initial.slice(), 3);
geometry.setAttribute("position", positions);
const rain = new T.LineSegments(
  geometry,
  new T.LineBasicMaterial({
    color: 0xcbe9ff,
    opacity: 0.41,
    transparent: true,
    depthWrite: false,
  }),
);
const snow = new T.Points(
  geometry,
  new T.PointsMaterial({
    size: 0.025,
    color: 0xe8faff,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  }),
);
scene.add(grid, floor, shade, guide, skyDome, rain, snow);
let size = 1,
  y = 0,
  center = new T.Vector3(),
  decor = [],
  stageKey,
  wet = 0,
  light = 1;
export function bounds(box, base) {
  box.getCenter(center);
  size = Math.max(0.05, ...box.getSize(new T.Vector3()).toArray());
  y = base ?? box.min.y;
  camera.near = Math.max(0.001, size / 1600);
  camera.far = Math.max(400, 150 * size);
  controls.minDistance = size * 0.055;
  controls.maxDistance = Math.max(150, size * 20);
  camera.updateProjectionMatrix();
  shade.scale.setScalar(size * 1.2);
  shade.position.y = y + size * 0.001;
  grid.position.y = y + 0.001;
  guide.position.set(size * 0.56 + 0.4, y, 0);
  sun.shadow.normalBias = size * 0.002;
  const s = size * 1.3;
  Object.assign(sun.shadow.camera, {
    left: -s,
    right: s,
    bottom: -s,
    top: s,
    near: 0.01,
    far: s * 8,
  });
  sun.shadow.camera.updateProjectionMatrix();
  environment();
  return size;
}
export function fit(view) {
  const dir = { front: [0, 0.01, 1], side: [1, 0.04, 0], top: [0, 1, 0.00001] }[
    view
  ] || [0.46, 0.2, 1];
  controls.target.copy(center);
  const factor = Math.min(
    Math.max(
      0.34,
      (render.domElement.clientHeight - 158) / render.domElement.clientHeight,
    ),
    camera.aspect * 0.83,
  );
  camera.position
    .set(...dir)
    .setLength(
      (size * 0.59) / (Math.tan((camera.fov * Math.PI) / 360) * factor),
    )
    .add(center);
  controls.update();
}
function background() {
  const key = [env.stage, env.season, size.toFixed(2), y.toFixed(2)].join();
  if (stageKey === key) return;
  stageKey = key;
  decor.forEach((item) => item.dispose());
  decor = [];
  const stage = env.stage,
    forest = stage.includes("forest") || stage.includes("Forest");
  if (stage === "Great Hall") {
    const room = new T.Group(),
      first = kitScene.children.length,
      blocks = solid.length;
    seeded(729, hall);
    flush(true, room);
    solid.length = blocks;
    room.add(...kitScene.children.slice(first));
    const scale = Math.max(1, size / 3);
    room.scale.setScalar(scale);
    room.position.set(59 * scale, y - 38.23 * scale, -3 * scale);
    scene.add(room);
    decor.push({
      dispose() {
        room.removeFromParent();
        room.traverse((o) => {
          if (o.isInstancedMesh) o.dispose();
          o.customDepthMaterial?.dispose();
        });
      },
    });
    return;
  }
  const count = forest
    ? stage === "Deep forest"
      ? 26
      : 13
    : stage === "Castle courtyard"
      ? 5
      : stage === "Hogsmeade"
        ? 7
        : stage === "Great Hall"
          ? 9
          : 0;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4,
      r = Math.max(size * 1.7, forest ? 6 : 10) * (1 + (i % 3) * 0.27);
    const id = forest
      ? i % 3
        ? "pine"
        : "oak"
      : stage === "Hogsmeade"
        ? "shop"
        : "tower";
    const p = defaults(id);
    if (id === "tower") {
      p.radius = stage === "Great Hall" ? 1.4 : 4;
      p.height = stage === "Great Hall" ? 17 : 32;
    }
    const item = build(id, p, 1, env.season);
    item.root.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    if (!forest) item.root.rotation.y = a + Math.PI;
    scene.add(item.root);
    decor.push(item);
  }
}
let audio, volume, filter;
export function environment() {
  const stage = env.stage,
    studio = stage === "Studio",
    w = env.weather,
    below = stage === "Underwater",
    hall = stage === "Great Hall",
    storm = w === "Thunderstorm";
  const t = ((env.hour - 6) * Math.PI) / 12;
  light =
    THREEClamp(0.1 + 1.3 * Math.sin(t), 0.08, 1) *
    (w === "Clear" ? 1 : w === "Overcast" ? 0.74 : storm ? 0.34 : 0.61);
  wet = Math.max(
    env.wetness,
    storm || w.includes("rain") || w === "Rain" ? 0.85 : 0,
  );
  const warm = Math.max(
    env.warmth,
    1 - Math.abs(Math.sin(t)) * 2,
    hall ? 0.97 : 0,
  );
  sky.intensity = env.ambient * (0.24 + light * 0.76);
  sky.color
    .set(below ? 0x67d3ef : hall ? 0xffbd73 : 0xfff9f2)
    .lerp(new T.Color(0x86adff), 1 - light);
  sun.color.set(below ? 0x72cddd : 0xffffff).lerp(new T.Color(0xffae58), warm);
  rim.intensity = light * (studio ? 3.1 : 1.15);
  sun.position
    .setFromSphericalCoords(
      size * 3,
      1.27 - 0.65 * Math.max(0, Math.sin(t)),
      (env.sunAngle * Math.PI) / 180,
    )
    .add(center);
  sun.target.position.copy(center);
  sun.castShadow = env.shadows;
  if (render.toneMapping !== T.ACESFilmicToneMapping)
    render.toneMapping = T.ACESFilmicToneMapping;
  render.toneMappingExposure = env.exposure;
  skyDome.scale.setScalar(camera.far * 0.75);
  skyDome.visible = !studio && !below && !hall;
  skyDome.material.color
    .setScalar(light * 0.85)
    .lerp(new T.Color(0xd68b57), warm * 0.18);
  const haze =
    (below
      ? 0.077
      : stage === "Deep forest"
        ? 0.045
        : hall
          ? 0.035
          : studio
            ? 0
            : 0.011) +
    env.fog +
    (w === "Mist" ? 0.062 : storm ? 0.022 : 0);
  const color = new T.Color(
    below
      ? 0x145065
      : hall
        ? 0x4e3021
        : stage === "Deep forest"
          ? 0x344641
          : 0xb4c5cf,
  ).multiplyScalar(0.16 + 0.84 * light);
  scene.background = studio ? null : color;
  scene.fog = haze ? new T.FogExp2(color, haze / Math.max(1, size / 12)) : null;
  floor.visible = !studio && !hall;
  shade.visible = studio;
  lake.visible = stage === "Lake shore";
  const span = Math.max(120, size * 10);
  lake.scale.set(span * 2, span * 2, 1);
  lake.position.set(0, y + 0.02, -span - size * 0.56);
  floor.scale.setScalar(Math.max(120, size * 10));
  floor.position.y = y - 0.001;
  const map = texture(
    below || stage === "Lake shore"
      ? "rock_face_03"
      : stage.includes("forest") || stage.includes("Forest")
        ? "forest_ground_04"
        : stage === "Highlands"
          ? "sparse_grass"
          : "mossy_cobblestone",
  );
  if (floor.material.map?.image !== map.image || !floor.material.map) {
    floor.material.map?.dispose();
    floor.material.map = map.clone();
    floor.material.map.needsUpdate = true;
    floor.material.needsUpdate = true;
  }
  floor.material.map.repeat.setScalar(floor.scale.x * 0.45);
  floor.material.roughness = 1 - wet * 0.88;
  floor.material.color
    .setScalar(1 - wet * 0.43)
    .lerp(new T.Color(0xffffff), env.snowCover);
  floor.material.emissive.setScalar(
    Math.max(env.snowCover, w === "Snow" ? 0.38 : 0) * 0.42 * light,
  );
  grid.visible = env.grid;
  guide.visible = env.scaleGuide;
  camera.fov = env.fov;
  camera.updateProjectionMatrix();
  controls.autoRotate = env.orbit;
  controls.autoRotateSpeed = env.orbitSpeed;
  rain.visible = storm || w === "Rain" || w === "Heavy rain";
  snow.visible = w === "Snow" || below;
  geometry.setDrawRange(
    0,
    w === "Heavy rain" || storm ? 2000 : below ? 350 : 820,
  );
  snow.material.size = Math.max(1, size / 3) * 0.025;
  background();
  if (env.sound && !audio) {
    audio = new AudioContext();
    const data = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate),
      samples = data.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const src = audio.createBufferSource();
    src.buffer = data;
    src.loop = true;
    volume = audio.createGain();
    filter = audio.createBiquadFilter();
    src.connect(filter).connect(volume).connect(audio.destination);
    src.start();
  }
  if (audio) {
    if (env.sound) audio.resume();
    filter.frequency.value = below ? 160 : rain.visible ? 3000 : 500;
    volume.gain.value = env.sound
      ? rain.visible
        ? 0.11
        : 0.035 + env.wind * 0.026
      : 0;
  }
}
const keys = new Set();
addEventListener("keydown", (e) => {
  if (!e.target.matches("input,select,textarea")) keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
function THREEClamp(x, min, max) {
  return Math.max(min, Math.min(max, x));
}
export function tick(t, dt) {
  if (env.walk) {
    const step = new T.Vector3(
      Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
      Number(keys.has("Space")) - Number(keys.has("KeyC")),
      Number(keys.has("KeyS")) - Number(keys.has("KeyW")),
    )
      .applyQuaternion(camera.quaternion)
      .multiplyScalar(Math.min(dt, 0.1) * (keys.has("ShiftLeft") ? 12 : 3));
    step.y = Math.max(y + 0.5 - camera.position.y, step.y);
    camera.position.add(step);
    controls.target.add(step);
  }
  skyDome.position.copy(camera.position);
  clock.value = t;
  const wind = env.wind * (1 + env.gusts * Math.sin(t * 2.3));
  sun.intensity =
    light * env.sunlight +
    (env.weather === "Thunderstorm" && t % 7 < 0.14 ? 5 : 0);
  if (rain.visible || snow.visible) {
    const s = Math.max(2, size) * 1.6,
      speed = rain.visible ? 1.35 : 0.14;
    const wrap = (x) => x - Math.floor(x);
    for (let i = 0; i < 2000; i += 2) {
      const j = i * 3,
        dx = wind * t * 0.12,
        az = env.direction * 0.01745;
      const x = (wrap(initial[j] + dx * Math.cos(az)) - 0.5) * s,
        z = (wrap(initial[j + 2] + dx * Math.sin(az)) - 0.5) * s,
        h = wrap(initial[j + 1] - t * speed) * s + y;
      positions.setXYZ(i, x, h, z);
      positions.setXYZ(i + 1, x + wind * 0.003 * s, h - 0.042 * s, z);
    }
    positions.needsUpdate = true;
    rain.frustumCulled = snow.frustumCulled = false;
  }
  return wind;
}
