import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
const p = await browser.newPage({
  viewport: { width: 1200, height: 730 },
});
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message.slice(0, 200), e.stack?.slice(0, 220));
});
p.on("console", (m) => {
  if (m.type() === "error") {
    errors.push(m.text());
    console.log(m.text().slice(0, 300));
  }
});
p.setDefaultTimeout(90000);
const click = (s) => p.evaluate((s) => document.querySelector(s).click(), s);
const save = async (s) => {
  const [d] = await Promise.all([p.waitForEvent("download"), click(s)]);
  return readFileSync(await d.path());
};
const set = (s, v) =>
  p.evaluate(
    ([s, v]) => {
      const el = document.querySelector(s);
      el.value = v;
      el.dispatchEvent(new Event("input"));
      el.dispatchEvent(new Event("change"));
    },
    [s, v],
  );
async function selectAsset(category, id) {
  await p
    .getByRole("navigation")
    .getByRole("button", { name: category, exact: true })
    .click();
  await p.locator('#catalog button[data-id="' + id + '"]').click();
  await p.waitForFunction(
    (id) => document.querySelector("#stage").dataset.asset === id,
    id,
  );
}
try {
  await p.goto(process.env.LAB_URL || "http://127.0.0.1:3000/");
  await selectAsset("Creatures", "griff");
  await p.screenshot({ path: "/tmp/assets.jpg" });
  await click("#rigEdit");
  await click('[data-mode="pivot"]');
  await click("#lab");
  await click("#rollAll");
  await click("#keepAsset");
  const original = JSON.parse(await save("#saveAsset"));
  assert.equal(original.looks.length, 1);
  await click("#original");
  await p.setInputFiles("#assetFile", {
    name: "test.asset.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(original)),
  });
  await p.waitForFunction(
    () =>
      document.querySelector("#looks").children.length === 2 &&
      !document.querySelector("main").inert,
  );
  await set('[data-key="detail"]', "Low");
  await p.waitForFunction(() =>
    document.querySelector("#performance").innerText.includes("Triangles"),
  );
  await click("#pin");
  await set("#compare", "Single");
  console.log("Rig, seeded variant, project, comparison");
  await selectAsset("Humans", "student");
  await set('[data-key="activity"]', "Walking");
  await set('[data-key="population"]', "4");
  await set("#climate", "Rain");
  await set("#habitat", "Castle courtyard");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/population.jpg" });
  await set("#habitat", "Studio");
  await set("#climate", "Clear");
  await selectAsset("Architecture", "cottage");
  await set("#master", "village");
  await click("#rollAll");
  const one = JSON.parse(await save("#saveAsset")).p;
  await click("#rollAll");
  assert.deepEqual(JSON.parse(await save("#saveAsset")).p, one);
  await set("#batch", "4");
  await click("#gridSeeds");
  await p.waitForFunction(() =>
    document.querySelector("#progress").textContent.startsWith("Select"),
  );
  assert.equal(await p.locator("#tiles button").count(), 4);
  await click("#tiles button");
  const glb = await save("#exportAsset");
  assert.equal(glb.toString("ascii", 0, 4), "glTF");
  await p.setInputFiles("#models", {
    name: "Test cottage.glb",
    mimeType: "model/gltf-binary",
    buffer: glb,
  });
  await p.waitForFunction(
    () =>
      document.querySelector("#subject").textContent === "Test cottage" ||
      (document.querySelector("output").textContent &&
        !document.querySelector("output").textContent.includes("Reading")),
  );
  assert.equal(
    await p.locator("#subject").textContent(),
    "Test cottage",
    await p.locator("output").textContent(),
  );
  console.log(
    "Architecture deterministic grid, GLB export and import",
    glb.length,
  );
  await selectAsset("Foliage", "pine");
  await set('[data-key="population"]', "49");
  await set("#habitat", "Highlands");
  await set("#climate", "Snow");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/grove.jpg" });
  console.log("Grove", await p.locator("#performance").textContent());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
