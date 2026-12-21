import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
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
  const p = await b.newPage({
    offline: true,
    viewport: { width: 880, height: 610 },
  });
  p.setDefaultTimeout(75000);
  let errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message.slice(0, 160));
    errors.push(e);
  });
  await p.setContent(
    readFileSync(process.env.VIEWER_OUTPUT || "Creature-Viewer.html", "utf8"),
  );
  await p.waitForSelector("#save:visible");
  const available = await p
    .locator("#animal option")
    .evaluateAll((ns) => ns.map((n) => n.value));
  assert.equal(available.length, 9);
  if (process.argv.includes("--variants")) {
    await checkVariants(p, available);
    assert.equal(errors.length, 0);
  } else if (process.argv.includes("--edit")) {
    await checkEditor(p);
    assert.equal(errors.length, 0);
    console.log("Rig edits and export passed");
  } else {
    let clips = 0;
    for (const id of available) {
      await p.selectOption("#animal", id);
      await p.waitForFunction(
        (id) =>
          document.getElementById("save").download === id + ".glb" &&
          !document.getElementById("save").hidden,
        id,
      );
      clips += await p.locator("#clip option").count();
      if (id === "griff" || id === "spider") {
        await p.selectOption("#clip", "1");
        await p.click("#play");
        await p.click("#reset");
        await p.screenshot({ path: "/tmp/study-" + id + ".jpg" });
      }
    }
    console.log(available.length, clips, errors.length);
    assert.equal(clips, 44);
    assert.equal(errors.length, 0);
  }
} finally {
  await b.close();
}

async function download(p, selector) {
  const [d] = await Promise.all([
    p.waitForEvent("download"),
    p.click(selector),
  ]);
  return readFileSync(await d.path());
}
async function checkEditor(p) {
  const field = async (selector, n) => {
    await p.fill(selector, String(n));
    await p.press(selector, "Tab");
  };
  await p.setViewportSize({ width: 1060, height: 740 });
  await p.click('[data-mode="pivot"]');
  const original = await p.locator("#joint option").count();
  const startX = Number(await p.inputValue("#x"));
  const marker = await p.locator("#overlay").evaluate((canvas) => {
    const { width, height } = canvas;
    const data = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    const bounds = canvas.getBoundingClientRect();
    for (let i = 0; i < data.length; i += 4) {
      if (
        data[i] === 255 &&
        data[i + 1] === 206 &&
        data[i + 2] === 113 &&
        data[i + 3] === 255
      )
        return [
          bounds.left + ((i / 4) % width),
          bounds.top + Math.floor(i / 4 / width) + 5,
        ];
    }
  });
  assert.ok(marker);
  await p.mouse.move(marker[0] + 32, marker[1]);
  await p.mouse.down();
  await p.mouse.move(marker[0] + 48, marker[1], { steps: 3 });
  await p.mouse.up();
  assert.notEqual(
    Number(await p.inputValue("#x")),
    startX,
    "X handle did not move",
  );
  await field("#y", 1.9);
  await p.fill("#name", "Crest");
  await p.click("#add");
  assert.equal(await p.locator("#joint option").count(), original + 1);
  await p.click('[data-mode="paint"]');
  const box = await p.locator("#world").boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2 - 33);
  await p.click('[data-mode="pose"]');
  await field("#y", 18);
  await p.selectOption("#scope", "clip");
  await field("#z", 9);
  await p.click('[data-mode="pivot"]');
  await p.selectOption("#joint", { label: "Wing0" });
  await p.click("#duplicate");
  assert.equal(await p.locator("#joint option").count(), original + 3);
  await field("#z", 0.48);
  await p.click("#undo");
  assert.notEqual(Number(await p.inputValue("#z")), 0.48);
  await p.click("#redo");
  assert.equal(Number(await p.inputValue("#z")), 0.48);
  const bytes = await download(p, "#store");
  const saved = JSON.parse(bytes);
  const edits = Object.entries(saved.weights);
  assert.ok(edits.length > 0, "brush missed");
  assert.ok(
    edits.every(
      ([, row]) =>
        row[0] === original &&
        Math.abs(row.slice(4).reduce((a, b) => a + b) - 1) < 1e-5,
    ),
  );
  assert.equal(saved.bones.find((b) => b.name === "Head").p[1], 1.9);
  assert.equal(saved.bones[original].angles.Idle[2], 9);
  assert.equal(saved.bones[original].angles.all[1], 18);
  assert.equal(saved.copies.length, 1);
  await p.click("#restore");
  assert.equal(await p.locator("#joint option").count(), original);
  assert.equal(await p.textContent("#state"), "Original");
  await p.setInputFiles("#file", {
    name: "griff.rig.json",
    mimeType: "application/json",
    buffer: bytes,
  });
  await p.waitForFunction(
    (n) => document.querySelector("#joint").length === n,
    original + 3,
  );
  await p.click('[data-mode="paint"]');
  await p.selectOption("#joint", { label: "Crest" });
  await p.screenshot({ path: "/tmp/rig-edit.jpg" });
  const glb = await download(p, "#save");
  const { build } = await import("esbuild");
  const loader = await build({
    stdin: {
      contents:
        'export {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";',
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: "iife",
    globalName: "Roundtrip",
  });
  await p.addScriptTag({ content: loader.outputFiles[0].text });
  const report = await p.evaluate(
    async ({ base64, index }) => {
      const buffer = Uint8Array.from(atob(base64), (c) =>
        c.charCodeAt(0),
      ).buffer;
      const { scene, animations } = await new Roundtrip.GLTFLoader().parseAsync(
        buffer,
        "",
      );
      const mesh = scene.getObjectByProperty("isSkinnedMesh", true);
      const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
      return {
        clips: animations.length,
        bones: mesh.skeleton.bones.length,
        painted: [skinIndex.getX(index), skinWeight.getX(index)],
        vertices: position.count,
        channels: animations.every((a) =>
          a.tracks.some((t) => t.name === "Crest.quaternion"),
        ),
        textures: !!mesh.material.map && !!mesh.material.normalMap,
        tinted: !!mesh.geometry.attributes.color,
      };
    },
    { base64: glb.toString("base64"), index: +edits[0][0] },
  );
  assert.equal(report.clips, 8);
  assert.equal(report.bones, original + 3);
  assert.ok(report.channels && report.textures && !report.tinted);
  assert.ok(report.vertices > saved.vertices);
  assert.equal(report.painted[0], original);
  assert.ok(Math.abs(report.painted[1] - edits[0][1][4]) < 1e-5);
  console.log(report);
}

async function checkVariants(p, available) {
  const select = async (id) => {
    await p.selectOption("#animal", id);
    await p.waitForFunction(
      (id) =>
        !document.querySelector("#save").hidden &&
        document.querySelector("#save").download.startsWith(id),
      id,
    );
  };
  const generate = async (seed) => {
    await p.fill("#seed", seed);
    await p.click("#generate");
    await p.waitForSelector("#customize:visible", { timeout: 10000 });
  };
  const glbInfo = async () => {
    const glb = await download(p, "#save");
    const length = glb.readUInt32LE(12),
      doc = JSON.parse(glb.subarray(20, length + 20).toString());
    const image =
      doc.images[
        doc.textures[
          doc.materials[0].pbrMetallicRoughness.baseColorTexture.index
        ].source
      ];
    const view = doc.bufferViews[image.bufferView],
      offset = 28 + length + (view.byteOffset || 0);
    return {
      texture: glb.subarray(offset, offset + view.byteLength),
      bones: doc.skins[0].joints.length,
      clips: doc.animations.length,
    };
  };
  await select("owl");
  await p.click('[data-mode="variants"]');
  await p.evaluate(() => {
    const s = document.querySelector("#scrub");
    s.value = 0;
    s.dispatchEvent(new Event("input"));
  });
  const base = await glbInfo();
  await generate("5");
  await p.click("#keep");
  await p.screenshot({ path: "/tmp/variant-dusk.jpg" });
  const dusk = await glbInfo();
  assert.equal(dusk.bones, base.bones);
  assert.equal(dusk.clips, 4);
  assert.ok(!base.texture.equals(dusk.texture));
  await generate("10");
  await p.click("#keep");
  await p.screenshot({ path: "/tmp/variant-frost.jpg" });
  const frost = await glbInfo();
  assert.ok(!frost.texture.equals(dusk.texture));
  await generate("5");
  assert.ok((await glbInfo()).texture.equals(dusk.texture), "repeat seed");
  await p.click("#originalLook");
  assert.ok(await p.locator("#customize").isHidden());
  await p.click("#undo");
  assert.equal(await p.inputValue("#seed"), "5");
  await p.locator("#collection .pick").first().click();
  assert.equal(await p.inputValue("#seed"), "10");
  const project = await download(p, "#store");
  assert.equal(JSON.parse(project).variants.length, 2);
  await p.click("#restore");
  await p.setInputFiles("#file", {
    name: "owl.rig.json",
    mimeType: "application/json",
    buffer: project,
  });
  await p.waitForFunction(
    () => document.querySelectorAll(".pick").length === 2,
  );
  assert.ok(
    (await glbInfo()).texture.equals(frost.texture),
    "reopened project",
  );
  console.log("Owl seeds, collection, undo, project and GLB passed");
  for (const id of available.filter((id) => id !== "owl")) {
    await select(id);
    await generate("birch");
    const data = JSON.parse(await download(p, "#store"));
    assert.equal(data.look.seed, "birch");
    console.log(id, data.look.name);
    if (id === "centaur" || id === "unicorn")
      await p.screenshot({ path: "/tmp/variant-" + id + ".jpg" });
  }
}
