import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await b.newPage();
  p.on("console", (m) => console.log(m.text().slice(0, 130)));
  await p.route("**/rig-test", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" }),
  );
  await p.goto((process.env.GAME_URL || "http://localhost:5173/") + "rig-test");
  const data = await p.evaluate(async () => {
    const { loadCreature } = await import("/src/creatures.js");
    const T = await import("/node_modules/three/build/three.module.js");
    const renderer = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(330, 295);
    const cv = document.createElement("canvas");
    cv.width = 5 * 330;
    cv.height = 9 * 295;
    const ctx = cv.getContext("2d");
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(34, 330 / 295, 0.01, 100);
    scene.background = new T.Color(0x556063);
    scene.add(new T.HemisphereLight(0xfffaff, 0xb6aaa3, 1.75));
    const sun = new T.DirectionalLight(0xffedcc, 2.2);
    sun.position.set(-2, 4, 2);
    scene.add(sun);
    let y = 0,
      all = [];
    for (const id of [
      "unicorn",
      "centaur",
      "griff",
      "night",
      "owl",
      "twig",
      "mer",
      "weaver",
      "spider",
    ]) {
      const { gltf, meshes, lod } = await loadCreature(id);
      await lod;
      const actor = gltf.scene,
        skin = actor.getObjectByProperty("isSkinnedMesh", true);
      const mixer = new T.AnimationMixer(actor);
      scene.add(actor);
      const box = new T.Box3().setFromObject(actor, true),
        center = box.getCenter(new T.Vector3()),
        size = box.getSize(new T.Vector3()),
        w = Math.max(size.x, size.y, size.z);
      let x = 0;
      for (const clip of gltf.animations) {
        const action = mixer.clipAction(clip).play();
        const samples = [];
        for (let i of [0.01, 0.25, 0.5, 0.75, 0.97]) {
          mixer.setTime(clip.duration * i);
          actor.updateMatrixWorld();
          const v = new T.Vector3();
          for (
            let j = 0;
            j < skin.geometry.attributes.position.count;
            j += 227
          ) {
            skin.getVertexPosition(j, v);
            if (!Number.isFinite(v.length()) || v.length() > w * 2)
              throw Error(id + " " + clip.name);
            samples.push(v.toArray());
          }
        }
        const moving = samples.some((v, k) =>
          v.some(
            (f, j) => Math.abs(f - samples[k % (samples.length / 5)][j]) > 1e-6,
          ),
        );
        if (!moving) throw Error(id + " static " + clip.name);
        if (x < 4) {
          mixer.setTime(
            clip.duration * (x === 0 ? 0.15 : x === 1 ? 0.22 : 0.52),
          );
          camera.position
            .set(
              [0.62, -1.31, 0.29, 1.67][x],
              id === "spider" || id === "weaver" ? 1.22 : 0.43,
              1.93,
            )
            .setLength(w * 1.99)
            .add(center);
          camera.lookAt(center);
          renderer.render(scene, camera);
          ctx.drawImage(renderer.domElement, x * 330, y * 295);
          ctx.fillStyle = "white";
          ctx.font = "15px sans-serif";
          ctx.fillText(id + " " + clip.name, x * 330 + 9, y * 295 + 22);
          x++;
        }
        action.stop();
      }
      for (let i of [1, 2]) {
        skin.geometry = meshes[i];
        if (
          !skin.geometry ||
          skin.geometry.index.count >= meshes[i - 1].index.count
        )
          throw Error("LOD " + id);
        renderer.render(scene, camera);
        ctx.drawImage(
          renderer.domElement,
          1320,
          y * 295 + (i - 1) * 146,
          164,
          146,
        );
      }
      all.push([
        id,
        gltf.animations.length,
        meshes.map((m) => m.index.count / 3),
      ]);
      scene.remove(actor);
      y++;
    }
    return [cv.toDataURL("image/jpeg", 0.91).split(",")[1], all];
  });
  writeFileSync("/tmp/poses.jpg", Buffer.from(data[0], "base64"));
  console.log(data[1]);
  assert.equal(data[1].length, 9);
} finally {
  await b.close();
}
