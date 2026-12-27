// The cast sits for the castle's moving portraits. Renders twelve moments of each sitter on
// a clear ground; tools/portraits/paint.py turns them into oils.
//   node tools/portraits/sit.mjs <out folder> [names]     (with the dev server on :3000)
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [out, only] = process.argv.slice(2);
// file, look, framing (fov, how far below the eyes to aim), hat, light, stretch
const SITTERS = {
  lady: { file: "ghost2", fov: 40, drop: 0.36, wide: 1.32, turn: 0.18, big: true },
  abbot: { file: "ghost1", fov: 27, drop: 0.17, turn: 0.3 },
  baroness: { file: "ghost2", fov: 25, drop: 0.13, turn: -0.34 },
  scholar: { file: "teacher2", fov: 23, drop: 0.12, turn: 0.4 },
  witch: { file: "granny", fov: 29, drop: 0.05, turn: -0.28, hat: [0x2a2530, 0.152, -0.02, 1.1, 0.16] },
  merchant: { file: "shopkeeper", fov: 25, drop: 0.13, turn: 0.32, hat: [0x4a2c1c, 0.155, 0.004, 1.02, 0.1], aim: 0.07 },
  youth: { file: "boy2", fov: 22, drop: 0.11, turn: -0.42, eyes: "brown" },
  countess: { file: "ghost2", fov: 32, drop: 0.24, turn: 0.42 },
  hermit: { file: "ghost1", fov: 33, drop: 0.12, turn: -0.4, hat: [0x26344c, 0.17, -0.02, 1.2, 0.14] },
  captain: { file: "player1", fov: 25, drop: 0.14, turn: 0.36, eyes: "hazel" },
  maid: { file: "villager", fov: 23, drop: 0.12, turn: -0.36, eyes: "brown" },
  unicorn: { beast: "unicorn", fov: 24 },
  lion: { beast: "griff", fov: 24 },
};
const names = only ? only.split(",") : Object.keys(SITTERS);
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
fs.mkdirSync(out, { recursive: true });
await Promise.all(names.map(async (name) => {
  const s = SITTERS[name], W = s.big ? 768 : 512, H = s.big ? 1008 : 672, page = await browser.newPage({ viewport: { width: 300, height: 300 } });
  page.on("pageerror", (e) => console.log(name, e.message));
  await page.route("**/sit.html", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }));
  await page.goto("http://localhost:3000/sit.html");
  const frames = await page.evaluate(async ([s, W, H]) => {
    const kit = await (await fetch("/src/kit.js")).text(), T = await import(kit.match(/from "([^"]*three\.js[^"]*)"/)[1]);
    const R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setSize(W, H); R.setClearColor(0, 0); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    // One window high on the left, a warm wall on the right: a painter's north light.
    const scene = new T.Scene(), rig = new T.Group(); scene.add(rig, new T.HemisphereLight(0xffe9c8, 0x3a2a1c, 0.7));
    const key = new T.SpotLight(0xfff0d8, 60, 0, 0.5, 0.6), fill = new T.DirectionalLight(0xffa860, 0.45), rim = new T.DirectionalLight(0xffd9a0, 1.1);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01; key.shadow.radius = 5;
    rig.add(key, key.target, fill, rim);
    const cam = new T.PerspectiveCamera(s.fov, W / H, 0.05, 60), shots = [], shoot = () => { R.render(scene, cam); shots.push(R.domElement.toDataURL("image/png")); };
    if (s.beast) {
      const { loadCreature } = await import("/src/creatures.js"), { clone } = await import("/node_modules/three/examples/jsm/utils/SkeletonUtils.js").catch(() => ({}));
      const got = await loadCreature(s.beast), model = got.scene ?? got.gltf?.scene ?? got, clips = got.animations ?? got.gltf?.animations ?? got.clips ?? [];
      const actor = clone ? clone(model) : model, mixer = new T.AnimationMixer(actor); scene.add(actor);
      const list = Array.isArray(clips) ? clips : Object.values(clips), idle = list.find((c) => /idle|stand/i.test(c.name)) ?? list[0];
      if (idle) mixer.clipAction(idle).play();
      let head; actor.traverse((o) => { if (o.isBone && /head/i.test(o.name) && !head) head = o; if (o.isMesh) { o.visible = true; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
      const c = new T.Vector3(), box = new T.Box3(), pose = (t) => { mixer.setTime(t); actor.updateMatrixWorld(true); };
      pose(0.1); box.setFromObject(actor, true); head.getWorldPosition(c); const h = box.max.y - box.min.y;
      cam.position.set(c.x + h * 1.05, c.y + h * 0.1, c.z + h * 1.35); cam.lookAt(c.x, c.y - h * 0.09, c.z - h * 0.1);
      key.position.set(c.x - h * 0.6, c.y + h * 2, c.z + h * 2.4); key.intensity = 34 * h * h; key.target.position.copy(c); fill.position.set(4, 1, 1); rim.position.set(3, 3, -4);
      const len = idle?.duration ?? 2, q = head.quaternion.clone();
      const turn = (y, p = 0) => { const up = new T.Vector3(0, 1, 0), inv = head.parent.getWorldQuaternion(new T.Quaternion()).invert(); up.applyQuaternion(inv); head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up, y)); actor.updateMatrixWorld(true); };
      for (const [t, y] of [[0.1, 0], [0.45, 0], [0.12, 0], [0.1, -0.16], [0.1, -0.34], [0.1, 0.16], [0.1, 0.34], [0.2, 0.05], [0.3, 0], [0.6, -0.05], [0.3, 0.5]]) { pose(t * len); if (y) turn(y); shoot(); }
      shots.push(null);
      return shots;
    }
    const { loadPerson, loadHat } = await import("/src/people.js"), { clock, camera } = await import("/src/kit.js");
    const p = (await loadPerson(s.file))(3, { house: "Gryffindor", hair: 0, skin: s.file === "boy2" ? 2 : 0, eyes: s.eyes ?? "blue", scale: 1 });
    if (s.hat) (await loadHat())(p, s.hat[0], s.hat.slice(1));
    const g = new T.Group(); g.add(p.actor); g.scale.set(s.wide ?? 1, 1, s.wide ? 1.15 : 1); scene.add(g);
    camera.position.set(0, 1.6, 40); p.pose(0.016, false, false, 5, 1, "Idle");
    const parts = {}; p.actor.traverse((o) => { if (o.isSkinnedMesh || o.name === "Eyes" || o.name === "Mouth") parts[o.name] = o; o.frustumCulled = false; });
    const near = Object.entries(parts).filter(([k]) => !/Eyes|Mouth/.test(k)); near.forEach(([k, o]) => { o.visible = /0$/.test(k); });
    const skin = near.find(([k]) => /0$/.test(k))[1], eyes = parts.Eyes, mouth = parts.Mouth, look = eyes.material.userData.look.value;
    // The face keeps its own breadth however stout the sitter.
    if (s.wide) p.bones.Head.scale.set(1.12 / s.wide, 1, 1);
    const rest = {}; for (const k of ["Head", "Neck", "Chest", "Spine2"]) rest[k] = p.bones[k].quaternion.clone();
    const e = new T.Euler(), q = new T.Quaternion();
    const spin = (k, y, x = 0, z = 0) => { const b = p.bones[k], inv = b.parent.getWorldQuaternion(new T.Quaternion()).invert(), base = g.getWorldQuaternion(new T.Quaternion()); q.setFromEuler(e.set(x, y, z, "YXZ")); b.quaternion.copy(rest[k]).premultiply(inv.clone().multiply(base).multiply(q).multiply(base.clone().invert()).multiply(inv.clone().invert())); g.updateMatrixWorld(true); };
    g.rotation.y = s.turn; g.updateMatrixWorld(true);
    // Heads face the painter more than the shoulders do.
    const back = -s.turn * 0.62, c = p.bones.Head.getWorldPosition(new T.Vector3()); c.y += 0.075 + (s.aim ?? 0) + (s.hat ? 0.05 : 0);
    cam.position.set(0, c.y - 0.02, c.z + 2.05); cam.lookAt(c.x, c.y - s.drop, c.z);
    key.position.set(-1.7, c.y + 1.5, 2.2); key.target.position.copy(c); key.intensity = 58; fill.position.set(3, 1.2, 1); rim.position.set(2.2, 2.6, -2.6);
    // yaw, pitch, tilt, eyes across, eyes down, lids, jaw, breath, tongue
    const moment = (y, x, z, ex, ey, lid, jaw, breath, tongue = 0) => {
      for (const k in rest) p.bones[k].quaternion.copy(rest[k]); g.updateMatrixWorld(true);
      spin("Chest", 0, -0.016 * breath); spin("Neck", back * 0.4 + y * 0.4, x * 0.4, z * 0.4); spin("Head", back * 0.6 + y * 0.6, x * 0.6 + 0.012 * breath, z * 0.6);
      eyes.visible = true; look.set(ex - s.turn * 0.38 * 6, ey);
      skin.morphTargetInfluences[skin.morphTargetDictionary.blink] = lid; skin.morphTargetInfluences[skin.morphTargetDictionary.open] = jaw;
      mouth.visible = jaw > 0; if (jaw > 0) { mouth.morphTargetInfluences[mouth.morphTargetDictionary.open] = jaw; mouth.morphTargetInfluences[mouth.morphTargetDictionary.tongue] = tongue; }
      shoot();
    };
    moment(0, 0, 0, 0, 0, 0, 0, 0); moment(0.012, 0.012, 0.012, 0.2, 0, 0.02, 0, 1); moment(0, 0.01, 0, 0, 0, 1, 0, 0.3);
    moment(-0.17, 0, -0.015, -2.2, 0, 0, 0, 0.2); moment(-0.38, 0.01, -0.03, -3, 0, 0, 0, 0.4); moment(0.17, 0, 0.015, 2.2, 0, 0, 0, 0.2); moment(0.38, 0.01, 0.03, 3, 0, 0, 0, 0.4);
    moment(0.04, 0.02, 0.03, 0.4, 0, 0.05, 0.22, 0.5); moment(-0.05, -0.05, -0.03, -0.4, 0.2, 0, 0.55, 0.8, 0.3); moment(0.02, 0.05, 0.04, 0.2, -0.3, 0.12, 0.38, 0.4, 0.7);
    // Leaving: turned to the side and stepping out of the picture.
    g.rotation.y = s.turn + 0.95; g.position.x += 0.3 * (s.big ? 1.8 : 1); moment(0.35, 0.03, 0, 1.5, 0, 0, 0, 0); shots.push(null);
    return shots;
  }, [s, W, H]);
  frames.forEach((f, i) => { if (f) fs.writeFileSync(`${out}/${name}_${i}.png`, Buffer.from(f.split(",")[1], "base64")); });
  await page.close();
  console.log(name);
}));
await browser.close();
