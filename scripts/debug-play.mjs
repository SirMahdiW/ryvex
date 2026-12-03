/**
 * Debug probe for the desktop/web blank screen after pressing play.
 * Captures console, page errors, renderer crashes, network failures and the
 * root element state around the click.
 */
import { chromium } from "playwright";

const BASE = process.env.REVIEW_BASE || "http://localhost:4173/MUSIC_APP_REVIEW.html";
const layer = process.argv[2] || "desktop";
const size = layer === "mobile" ? { width: 390, height: 844 } : layer === "web" ? { width: 1440, height: 900 } : { width: 1512, height: 982 };

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: size,
  isMobile: layer === "mobile",
  hasTouch: layer === "mobile",
  userAgent:
    layer === "mobile"
      ? "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
      : undefined,
});
const page = await context.newPage();
const log = [];
page.on("console", (m) => log.push(`console.${m.type()}: ${m.text().slice(0, 300)}`));
page.on("pageerror", (e) => log.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("crash", () => log.push("PAGE CRASH"));
page.on("requestfailed", (r) => log.push(`requestfailed: ${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
page.on("response", (r) => {
  if (/\/play\/$/.test(r.url())) log.push(`play response: ${r.status()}`);
});

await page.goto(`${BASE}?platform=${layer}#/playlist/review-late-night`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
log.push(`before click root=${await page.evaluate(() => document.getElementById("root")?.innerText.length || 0)}`);

await page.getByRole("button", { name: /^Play / }).first().click().catch((e) => log.push(`click error: ${e.message.slice(0, 120)}`));
for (const wait of [1000, 2000, 4000]) {
  await page.waitForTimeout(wait);
  const state = await page
    .evaluate(() => ({
      root: document.getElementById("root")?.innerText.length || 0,
      body: document.body.innerText.slice(0, 200),
      audioSrc: document.querySelector("audio")?.currentSrc?.slice(0, 120) || null,
      error: document.querySelector("audio")?.error?.code ?? null,
      readyState: document.querySelector("audio")?.readyState ?? null,
    }))
    .catch((e) => ({ evalError: e.message.slice(0, 120) }));
  log.push(`after +${wait}ms: ${JSON.stringify(state)}`);
}

await page.evaluate(() => (window.location.hash = "#/nowplaying")).catch(() => {});
await page.waitForTimeout(2500);
log.push(`nowplaying root=${await page.evaluate(() => document.getElementById("root")?.innerText.length || 0).catch((e) => e.message)}`);

console.log(log.join("\n"));
await browser.close();
