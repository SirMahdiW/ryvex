/**
 * Interaction + deep-screen QA for the review build.
 *
 * Walks the screens a static route list cannot reach on its own — playlist
 * detail, artist, category, search results, an active Now Playing screen — and
 * drives the import widget end to end (progress, then the finished summary).
 * Each step writes a screenshot and a row of metrics into
 * review/qa-flow.jsonl, and every console/page error is collected.
 *
 *   node scripts/review-flow.mjs
 *
 * Requires the review server on port 4173.
 */
import { chromium } from "playwright";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const BASE = process.env.REVIEW_BASE || "http://localhost:4173/MUSIC_APP_REVIEW.html";
const OUT = fileURLToPath(new URL("../review/screenshots/", import.meta.url));
const RESULTS = fileURLToPath(new URL("../review/qa-flow.jsonl", import.meta.url));
const PLAYLIST = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";

const layers = [
  { id: "desktop", platform: "desktop", width: 1512, height: 982, mobile: false },
  { id: "web", platform: "web", width: 1440, height: 900, mobile: false },
  { id: "mobile", platform: "mobile", width: 390, height: 844, mobile: true },
];

await mkdir(OUT, { recursive: true });
await writeFile(RESULTS, "", "utf8");

const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const mediaStatus = [];

async function shot(page, name, note) {
  await page.screenshot({ path: OUT + name, fullPage: false, timeout: 30000 });
  const metrics = await page.evaluate(() => {
    const root = document.getElementById("root");
    return {
      textLength: root ? root.innerText.length : 0,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      heading: document.querySelector("h1, h2")?.textContent?.trim().slice(0, 60) || "",
      images: document.querySelectorAll("img").length,
      brokenImages: [...document.querySelectorAll("img")].filter((img) => img.complete && img.naturalWidth === 0).length,
    };
  });
  await appendFile(RESULTS, `${JSON.stringify({ file: name, note, ...metrics })}\n`, "utf8");
  console.log(`${name} ${metrics.textLength} chars ${metrics.heading}`);
}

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
  page.on("pageerror", (error) => errors.push(`${layer.id}: pageerror ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/Failed to load resource/.test(text)) return;
    errors.push(`${layer.id}: ${text.slice(0, 220)}`);
  });
  page.on("response", (response) => {
    if (!/\/play\/$/.test(response.url())) return;
    mediaStatus.push(`${layer.id}: ${response.status()} ${response.url().replace(/^https?:\/\/[^/]+/, "")}`);
  });

  const go = async (hash) => {
    await page.goto(`${BASE}?platform=${layer.platform}${hash}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page
      .waitForFunction(() => (document.getElementById("root")?.innerText || "").length > 40, null, { timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(900);
  };

  /* Playlist detail: two real playlists seeded from the catalogue. */
  await go("#/playlist/review-late-night");
  await shot(page, `${layer.id}-playlist.png`, "playlist detail with seeded catalogue tracks");

  /* Start playback from the first row, then look at Now Playing. */
  const playButton = page.getByRole("button", { name: /^Play / }).first();
  let played = "no play button";
  try {
    await playButton.click({ timeout: 8000 });
    played = "clicked";
    await page.waitForTimeout(1800);
  } catch (error) {
    played = `click failed: ${error.message.slice(0, 80)}`;
  }
  await page.evaluate(() => {
    window.location.hash = "#/nowplaying";
  });
  await page.waitForTimeout(2200);
  await shot(page, `${layer.id}-nowplaying-active.png`, `now playing after clicking play (${played})`);

  /* Search results for a catalogue artist. */
  await go("#/search");
  try {
    const input = page.locator("input[type='search'], input[aria-label*='Search'], input[placeholder*='Search']").first();
    await input.fill("shayan");
    await input.press("Enter");
    await page.waitForTimeout(2600);
  } catch (error) {
    errors.push(`${layer.id}: search fill ${error.message.slice(0, 120)}`);
  }
  await shot(page, `${layer.id}-search-results.png`, "search results for 'shayan'");

  /* Artist page. */
  await go("#/artist/shayan-yo");
  await shot(page, `${layer.id}-artist.png`, "artist page");

  /* Category listing. */
  await go("#/category/iranian");
  await shot(page, `${layer.id}-category.png`, "category page");

  /* Import widget: type a real playlist URL, run it, capture progress and done. */
  await go("#/library");
  try {
    const url = page.locator("input[aria-label='Playlist URL']").first();
    await url.scrollIntoViewIfNeeded();
    await url.fill(PLAYLIST);
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /^Import$/ }).first().click({ timeout: 8000 });
    await page.waitForTimeout(3500);
    await shot(page, `${layer.id}-import-progress.png`, "import running");
    await page
      .waitForFunction(() => /tracks matched/.test(document.getElementById("root")?.innerText || ""), null, {
        timeout: 45000,
      })
      .catch(() => errors.push(`${layer.id}: import did not report a summary in time`));
    await page.waitForTimeout(900);
    await shot(page, `${layer.id}-import-done.png`, "import summary");
  } catch (error) {
    errors.push(`${layer.id}: import flow ${error.message.slice(0, 160)}`);
  }

  await context.close();
}

await browser.close();
const summary = { errors: [...new Set(errors)], mediaStatus: [...new Set(mediaStatus)] };
await writeFile(
  fileURLToPath(new URL("../review/qa-flow-summary.json", import.meta.url)),
  JSON.stringify(summary, null, 2),
  "utf8",
);
console.log("SUMMARY", JSON.stringify(summary, null, 1));
