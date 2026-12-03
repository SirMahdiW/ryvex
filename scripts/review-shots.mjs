/**
 * Visual QA for the review build: walks every screen on every platform layer,
 * measures layout health (overflow, broken images, empty roots), records
 * console errors and saves a screenshot per screen into review/screenshots/.
 *
 *   node scripts/review-shots.mjs
 *
 * Requires the review server: `node review/serve.mjs` (port 4173).
 * Results are appended to review/qa-results.jsonl as each screen completes, so
 * a stall never loses the screens already measured.
 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { appendFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const BASE = process.env.REVIEW_BASE || "http://localhost:4173/MUSIC_APP_REVIEW.html";
const OUT = fileURLToPath(new URL("../review/screenshots/", import.meta.url));
const RESULTS = fileURLToPath(new URL("../review/qa-results.jsonl", import.meta.url));

const layers = [
  { id: "desktop", platform: "desktop", width: 1512, height: 982, mobile: false },
  { id: "web", platform: "web", width: 1440, height: 900, mobile: false },
  { id: "web-tablet", platform: "web", width: 820, height: 1180, mobile: false },
  { id: "mobile", platform: "mobile", width: 390, height: 844, mobile: true },
];

const routes = [
  ["home", "#/"],
  ["search", "#/search"],
  ["browse", "#/browse"],
  ["library", "#/library"],
  ["playlists", "#/playlists"],
  ["favorites", "#/favorites"],
  ["downloads", "#/downloads"],
  ["categories", "#/categories"],
  ["settings", "#/settings"],
  ["equalizer", "#/equalizer"],
  ["queue", "#/queue"],
  ["profile", "#/profile"],
  ["premium", "#/premium"],
  ["nowplaying", "#/nowplaying"],
];

await mkdir(OUT, { recursive: true });
await writeFile(RESULTS, "", "utf8");

const browser = await chromium.launch({ channel: "chrome" });
const consoleErrors = [];

for (const layer of layers) {
  const context = await browser.newContext({
    viewport: { width: layer.width, height: layer.height },
    deviceScaleFactor: 1,
    isMobile: layer.mobile,
    hasTouch: layer.mobile,
    userAgent: layer.mobile
      ? "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
      : undefined,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => consoleErrors.push(`${layer.id}: pageerror ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/Failed to load resource/.test(text)) return;
    consoleErrors.push(`${layer.id}: ${text.slice(0, 220)}`);
  });

  for (const [name, hash] of routes) {
    const started = Date.now();
    let metrics = { textLength: 0, note: "not measured" };
    try {
      await page.goto(`${BASE}?platform=${layer.platform}${hash}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await page
        .waitForFunction(() => (document.getElementById("root")?.innerText || "").length > 40, null, { timeout: 20000 })
        .catch(() => {});
      await page.waitForTimeout(layer.mobile ? 700 : 900);
      await page.screenshot({ path: OUT + `${layer.id}-${name}.png`, fullPage: false, timeout: 30000 });
      metrics = await page.evaluate(() => {
        const root = document.getElementById("root");
        const images = [...document.querySelectorAll("img")];
        const vw = document.documentElement.clientWidth;
        const offenders = [];
        for (const element of document.querySelectorAll("body *")) {
          const rect = element.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (rect.right > vw + 2 || rect.left < -2) {
            offenders.push(`${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)}`);
            if (offenders.length >= 5) break;
          }
        }
        const heading = document.querySelector("h1, h2");
        const buttons = [...document.querySelectorAll("button")];
        const labelled = buttons.filter((button) => (button.textContent || "").trim() || button.getAttribute("aria-label"));
        return {
          textLength: root ? root.innerText.length : 0,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: vw,
          images: images.length,
          brokenImages: images.filter((img) => img.complete && img.naturalWidth === 0).length,
          heading: heading ? heading.textContent.trim().slice(0, 60) : "",
          buttons: buttons.length,
          unlabelledButtons: buttons.length - labelled.length,
          overflowOffenders: offenders,
          reviewBar: Boolean(document.getElementById("sirw-review-bar")),
        };
      });
    } catch (error) {
      metrics = { textLength: 0, note: `error: ${error.message.slice(0, 160)}` };
    }
    const row = { layer: layer.id, route: name, ms: Date.now() - started, ...metrics };
    await appendFile(RESULTS, `${JSON.stringify(row)}\n`, "utf8");
    console.log(`${layer.id}/${name} ${row.textLength} chars ${row.ms}ms ${row.note || ""}`);
  }

  await context.close();
}

/* Behaviour probe: platform switcher, screen jump list, navigation. */
const probe = { errors: [] };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}?platform=web#/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => (document.getElementById("root")?.innerText || "").length > 40, null, { timeout: 20000 });
  probe.bar = await page.evaluate(() => {
    const el = document.getElementById("sirw-review-bar");
    if (!el) return null;
    return {
      platforms: [...el.querySelectorAll("button")].map((button) => button.textContent.trim()),
      active: el.querySelector("button.is-active")?.textContent?.trim() || null,
      hasRouteSelect: Boolean(el.querySelector("select")),
      routeOptions: el.querySelectorAll("option").length,
    };
  });
  await page.selectOption("#sirw-review-route", "#/library");
  await page.waitForTimeout(1200);
  probe.routeJump = {
    hash: await page.evaluate(() => window.location.hash),
    heading: await page.locator("h1, h2").first().textContent().catch(() => ""),
  };
  await page.click("#sirw-review-bar button[data-platform='mobile']");
  await page.waitForTimeout(2500);
  probe.platformSwitch = { url: page.url(), platformCookie: await page.evaluate(() => document.querySelector("meta[name=theme-color]")?.content || null) };
  await context.close();
} catch (error) {
  probe.errors.push(error.message);
}

await browser.close();
probe.consoleErrors = [...new Set(consoleErrors)];
await writeFile(
  fileURLToPath(new URL("../review/qa-summary.json", import.meta.url)),
  JSON.stringify(probe, null, 2),
  "utf8",
);
console.log("PROBE", JSON.stringify(probe, null, 1));
