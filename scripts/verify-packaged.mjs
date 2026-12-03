/**
 * Verifies the packaged review build exactly as a reviewer receives it.
 *
 *   REVIEW_BASE=http://localhost:4174/MUSIC_APP_REVIEW.html node scripts/verify-packaged.mjs
 *
 * Checks: the page mounts, the review toolbar exists, all three platform layers
 * render their own layout, the screen jump works, the import widget runs, and no
 * console or page errors occur.
 */
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const BASE = process.env.REVIEW_BASE || "http://localhost:4174/MUSIC_APP_REVIEW.html";
const report = { base: BASE, layers: {}, routeJump: null, importRun: null, consoleErrors: [], pageErrors: [] };

const browser = await chromium.launch({ channel: "chrome" });

for (const platform of ["desktop", "web", "mobile"]) {
  const context = await browser.newContext({
    viewport: platform === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: platform === "mobile",
    hasTouch: platform === "mobile",
  });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (/Failed to load resource/.test(message.text())) return;
    report.consoleErrors.push(`${platform}: ${message.text().slice(0, 200)}`);
  });
  page.on("pageerror", (error) => report.pageErrors.push(`${platform}: ${error.message.slice(0, 200)}`));

  await page.goto(`${BASE}?platform=${platform}#/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => (document.getElementById("root")?.innerText || "").length > 40, null, { timeout: 25000 });

  const info = await page.evaluate(() => ({
    chars: document.getElementById("root").innerText.length,
    navVisible: [...document.querySelectorAll("nav")].length,
    hasReviewBar: Boolean(document.getElementById("sirw-review-bar")),
    activePlatform: document.querySelector("#sirw-review-bar button.is-active")?.textContent?.trim() || null,
    importMode: document.getElementById("sirw-import-mode")?.textContent?.trim() || null,
    bodyWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  await page.screenshot({
    path: fileURLToPath(new URL(`../review/verify-${platform}.png`, import.meta.url)),
  });
  report.layers[platform] = info;
  await context.close();
}

/* Screen jump + import on the web layer. */
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on("pageerror", (error) => report.pageErrors.push(`flow: ${error.message.slice(0, 200)}`));
await page.goto(`${BASE}?platform=web#/`, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForFunction(() => (document.getElementById("root")?.innerText || "").length > 40, null, { timeout: 25000 });

await page.selectOption("#sirw-review-route", "#/equalizer");
await page.waitForTimeout(1200);
report.routeJump = {
  hash: await page.evaluate(() => window.location.hash),
  heading: await page.locator("h1, h2").first().textContent().catch(() => ""),
};

await page.selectOption("#sirw-review-route", "#/library");
await page.waitForTimeout(1200);
try {
  const input = page.locator("input[aria-label='Playlist URL']").first();
  await input.fill("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M");
  await page.getByRole("button", { name: /^Import$/ }).first().click({ timeout: 8000 });
  await page.waitForTimeout(2500);
  const progress = await page.locator("text=/rows ready|Preparing the playlist/").first().textContent().catch(() => "");
  await page
    .waitForFunction(() => /tracks matched/.test(document.getElementById("root")?.innerText || ""), null, { timeout: 45000 })
    .catch(() => {});
  const summary = await page
    .locator("text=/tracks matched/")
    .first()
    .textContent()
    .catch(() => "");
  report.importRun = { progress: progress?.trim() || null, summary: summary?.trim() || null };
  await page.screenshot({ path: fileURLToPath(new URL("../review/verify-import.png", import.meta.url)) });
} catch (error) {
  report.importRun = { error: error.message.slice(0, 200) };
}

await context.close();
await browser.close();

await writeFile(
  fileURLToPath(new URL("../review/verify-packaged.json", import.meta.url)),
  JSON.stringify(report, null, 2),
  "utf8",
);
console.log(JSON.stringify(report, null, 1));
