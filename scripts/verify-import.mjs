/**
 * End-to-end proof for playlist import: runs a real Spotify import through the
 * web UI, then reuses the saved playlist to render the library and playlist
 * screens in the desktop, web and mobile presentation layers.
 *
 *   node scripts/verify-import.mjs
 *
 * Requires `npm run dev` on http://localhost:1420 and the proxy on :8787.
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = "http://localhost:1420";
const PLAYLIST_URL = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";
const OUT = path.resolve("design-review", "import");

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });

const web = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await web.newPage();
await page.goto(`${BASE}/#/library`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('input[aria-label="Playlist URL"]', { timeout: 30000 });
await page.fill('input[aria-label="Playlist URL"]', PLAYLIST_URL);
await page.getByRole("button", { name: "Import", exact: true }).click();
await page.getByTestId("import-widget").getByText(/tracks matched/).waitFor({ timeout: 300000 });
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT, "web-library.png") });

const summary = (await page.locator("text=/tracks matched/").first().textContent())?.trim() ?? "";
console.log("SUMMARY:", summary);

const savedName = await page.locator('button:has-text("tracks")').first().textContent();
console.log("SAVED:", (savedName ?? "").replace(/\s+/g, " ").trim());

const playlists = await page.evaluate(() =>
  JSON.parse(window.localStorage.getItem("tapseda-player-playlists") ?? "[]"),
);
const imported = playlists.find((playlist) => playlist.tracks.length > 0);
if (!imported) throw new Error("No imported playlist was persisted.");
console.log("PLAYLIST:", imported.name, imported.tracks.length, "tracks");

await page.goto(`${BASE}/#/playlist/${imported.id}`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(OUT, "web-playlist.png") });

const playButton = page.locator('button[aria-label^="Play "]:visible').first();
await playButton.click();
await page.waitForTimeout(4000);
const audio = await page.evaluate(() => {
  const element = document.querySelector("audio");
  if (!element) return null;
  return {
    readyState: element.readyState,
    currentTime: element.currentTime,
    duration: element.duration,
    src: element.currentSrc.slice(0, 64),
    error: element.error ? element.error.code : null,
  };
});
console.log("AUDIO:", JSON.stringify(audio));

const layers = [
  { name: "desktop", platform: "desktop", viewport: { width: 1512, height: 982 }, mobile: false },
  {
    name: "mobile",
    platform: "mobile",
    viewport: { width: 390, height: 844 },
    mobile: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  },
];

for (const layer of layers) {
  const context = await browser.newContext({
    viewport: layer.viewport,
    deviceScaleFactor: layer.mobile ? 2 : 1,
    isMobile: layer.mobile,
    hasTouch: layer.mobile,
    userAgent: layer.userAgent,
  });
  await context.addInitScript(
    (state) => {
      window.localStorage.setItem("tapseda-player-playlists", JSON.stringify(state));
      window.localStorage.setItem("tapseda-player-volume", "0.7");
    },
    playlists,
  );
  const tab = await context.newPage();
  const root = `${BASE}/?platform=${layer.platform}`;
  await tab.goto(`${root}#/library`, { waitUntil: "domcontentloaded" });
  await tab.waitForTimeout(1800);
  await tab.screenshot({ path: path.join(OUT, `${layer.name}-library.png`) });
  await tab.goto(`${root}#/playlist/${imported.id}`, { waitUntil: "domcontentloaded" });
  await tab.waitForTimeout(1600);
  await tab.screenshot({ path: path.join(OUT, `${layer.name}-playlist.png`) });
  console.log("SHOT:", layer.name);
  await context.close();
}

await browser.close();
console.log("DONE");
