/**
 * Focused layout check for the playlist-import card in all three layers.
 * Seeds an imported playlist so the card renders with a real result underneath.
 *
 *   node scripts/shot-import-card.mjs
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = "http://localhost:1420";
const OUT = path.resolve("design-review", "import");

const playlists = [
  {
    id: "pl-import-check",
    name: "Today’s Top Hits",
    created_at: Date.now(),
    tracks: [
      {
        id: 169260763,
        title: "Babydoll",
        farsi_title: null,
        slug: "itunes-169260763",
        duration: 179,
        duration_seconds: 179,
        reactor_energy: null,
        reactor_bands: null,
        artist: { id: 1, name: "Jamie Miller", farsi_name: null, slug: "jamie-miller", is_verified: false },
        secondary_artists: [],
        remixer: null,
        audio_key: "169260763",
        cover_url: null,
        stream_url: "https://audio-ssl.itunes.apple.com/example.m4a",
        external_url: null,
        is_preview: true,
        source: "itunes",
      },
    ],
  },
];

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });

const layers = [
  { name: "desktop", platform: "desktop", viewport: { width: 1512, height: 982 }, mobile: false },
  { name: "web", platform: "web", viewport: { width: 1440, height: 900 }, mobile: false },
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
    },
    playlists,
  );
  const page = await context.newPage();
  await page.goto(`${BASE}/?platform=${layer.platform}#/library`, { waitUntil: "domcontentloaded" });
  const card = page.locator("div.glass-panel", { has: page.getByRole("heading", { name: "Import a playlist" }) });
  await card.waitFor({ timeout: 30000 });
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await card.screenshot({ path: path.join(OUT, `${layer.name}-import-card.png`) });
  console.log("SHOT:", layer.name);
  await context.close();
}

await browser.close();
