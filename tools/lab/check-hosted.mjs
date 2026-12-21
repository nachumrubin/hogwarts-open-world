import { chromium, devices } from "playwright-core";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

const root = process.env.LAB_URL || "http://127.0.0.1:3000/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
const report = {},
  thumbnails = {};
try {
  for (const [mode, config] of [
    ["desktop", { viewport: { width: 1200, height: 750 } }],
    ["mobile", devices["Pixel 7"]],
  ]) {
    if (process.env.LAB_MODE && process.env.LAB_MODE !== mode) continue;
    const context = await browser.newContext(config);
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        !message.text().includes("Failed to load resource: net::ERR_FAILED")
      )
        errors.push(message.text());
    });
    const cdp = await context.newCDPSession(page);
    const heap = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Runtime.getHeapUsage")).usedSize;
    };
    await page.goto(new URL("?audit", root).href);
    await page.waitForFunction(() => Boolean(globalThis.labAudit));
    await page.waitForLoadState("networkidle");
    const initial = await page.evaluate(() => {
      const entries = [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ];
      return {
        bytes: entries.reduce((sum, r) => sum + r.transferSize, 0),
        readyMs: Math.round(
          performance.getEntriesByName("lab-ready")[0]?.startTime ??
            performance.now(),
        ),
        models: entries
          .filter((r) => r.name.includes("/models/"))
          .map((r) => r.name),
      };
    });
    assert.deepEqual(initial.models, [], "gallery must not fetch models");
    initial.jsHeap = await heap();
    const assets = {};
    report[mode] = { initial, assets };
    const checkpoint = () =>
      writeFile(
        process.env.LAB_REPORT || "/tmp/asset-lab-report.json",
        JSON.stringify(report, null, 2),
      );
    await checkpoint();
    const nav = await page.locator("nav button").allTextContents();
    for (const category of nav) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name: category, exact: true })
        .click();
      const library = page.locator("#library");
      if (!(await library.isVisible())) await page.locator("#left").click();
      const ids = await page
        .locator("#catalog button[data-id]")
        .evaluateAll((items) => items.map((el) => el.dataset.id));
      for (const id of ids) {
        if (!(await library.isVisible())) await page.locator("#left").click();
        const start = performance.now();
        await page.locator('#catalog button[data-id="' + id + '"]').click();
        await page.waitForFunction(
          (id) =>
            document.querySelector("#stage").dataset.asset === id &&
            !document.querySelector("#stage").hasAttribute("aria-busy"),
          id,
        );
        const result = await page.evaluate(() => globalThis.labAudit(true));
        const { thumbnail, ...metrics } = result;
        thumbnails[id] = thumbnail;
        assert.equal(result.id, id);
        assert.ok(result.changed > 75, JSON.stringify(result));
        assets[id] = {
          ms: Math.round(performance.now() - start),
          ...metrics,
          jsHeap: await heap(),
        };
        await checkpoint();
        console.log(
          mode,
          id,
          assets[id].ms,
          result.changed,
          result.geometries,
          result.textures,
        );
      }
    }
    assert.equal(Object.keys(assets).length, 49);
    const fail = "**/models/owl.glb.gz";
    await page.route(fail, (route) => route.abort());
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Creatures", exact: true })
      .click();
    if (!(await page.locator("#library").isVisible()))
      await page.locator("#left").click();
    await page.locator('#catalog button[data-id="owl"]').click();
    await page.locator("output").filter({ hasText: "retry" }).waitFor();
    await page.unroute(fail);
    await page.locator('#catalog button[data-id="owl"]').click();
    await page.waitForFunction(
      () => document.querySelector("#stage").dataset.asset === "owl",
    );
    assert.ok((await page.evaluate(() => globalThis.labAudit())).changed > 75);
    assert.deepEqual(errors, []);
    report[mode] = { initial, assets };
    await writeFile(
      process.env.LAB_REPORT || "/tmp/asset-lab-report.json",
      JSON.stringify(report, null, 2),
    );
    if (process.env.LAB_THUMBNAILS)
      await writeFile(process.env.LAB_THUMBNAILS, JSON.stringify(thumbnails));
    await context.close();
  }
} finally {
  await browser.close();
}
