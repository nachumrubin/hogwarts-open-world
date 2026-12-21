import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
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
try {
  const page = await browser.newPage({
    viewport: { width: 800, height: 500 },
    offline: true,
  });
  let errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 500));
  });
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /Error|original remesh/.test(m.text()))
    )
      errors.push(m.text().slice(0, 300));
  });
  page.setDefaultTimeout(95000);
  // Send the single-file game in chunks to avoid a 110 MB DevTools message.
  const html = readFileSync("Hogwarts.html", "utf8");
  const chunk = 2 ** 20;
  await page.evaluate(() => {
    document.open();
  });
  for (let i = 0; i < html.length; i += chunk) {
    await page.evaluate((part) => document.write(part), html.slice(i, i + chunk));
  }
  await page.evaluate(() => document.close());
  await page.locator("#load").waitFor({ state: "detached", timeout: 90000 });
  await page.keyboard.press("h");
  await page.locator("dialog[open]").waitFor({ timeout: 75000 });
  console.log(
    await page.locator("h1").innerText(),
    await page.locator("h2").innerText(),
    errors,
  );
  await page.screenshot({ path: "/tmp/offline.jpg", timeout: 60000 });
  await page.evaluate(() => {
    document.querySelector("#close").click();
    document.querySelector("#map").click();
    document.querySelectorAll("#destinations button")[4].click();
  });
  await page.waitForFunction(() =>
    document.querySelector("h1").innerText.toLowerCase().includes("unicorn glades"),
  );
  await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  });
  await page.screenshot({ path: "/tmp/offline-forest.jpg", timeout: 90000 });
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
