/**
 * Visual review harness.
 *
 * Seeds a realistic library, then walks every route in each of the three
 * presentation layers and writes screenshots to
 * `design-review/<phase>/<layer>-<route>.png`.
 *
 *   node scripts/capture-screens.mjs before
 *   node scripts/capture-screens.mjs after
 *
 * Requires `npm run dev` on http://localhost:1420.
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const phase = process.argv[2] ?? "current";
const BASE = "http://localhost:1420";
const API = "https://api.tapseda.com";
const OUT = path.resolve("design-review", phase);

const headers = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json",
  Referer: "https://tapseda.com/",
};

async function api(pathname) {
  const response = await fetch(API + pathname, { headers });
  if (!response.ok) throw new Error(`${pathname} -> ${response.status}`);
  return response.json();
}

const tracksPage = await api("/api/music/tracks/?page_size=24");
const tracks = tracksPage.results;
const categories = await api("/api/music/categories/");
const trending = await api("/api/showcase/trending-artists/");

const track = tracks[0];
const artist = track.artist;
const category = categories[0];

const now = Date.now();
const userState = {
  favorites: tracks.slice(0, 5),
  history: tracks.slice(0, 8).map((item, index) => ({ track: item, at: now - index * 3_600_000 })),
  downloads: tracks.slice(5, 8).map((item, index) => ({
    track: item,
    status: index === 0 ? "downloading" : "done",
    progress: index === 0 ? 62 : 100,
    sizeBytes: 3_400_000 + index * 900_000,
    at: now - index * 86_400_000,
  })),
  settings: {
    theme: "violet",
    reduceMotion: false,
    autoplay: true,
    compactRows: false,
    showExplicit: true,
    animations: true,
  },
  profile: {
    name: "Mahdi",
    email: "mahdi@example.com",
    joinedAt: now - 240 * 86_400_000,
    plan: "premium",
    planCycle: "yearly",
  },
  notifications: [
    {
      id: "n1",
      title: "New release from " + artist.name,
      body: "A new single just landed in your followed artists.",
      at: now - 5_400_000,
      read: false,
      kind: "release",
    },
    { id: "n2", title: "Download finished", body: tracks[5].title + " is ready offline.", at: now - 86_400_000, read: false, kind: "download" },
    {
      id: "n3",
      title: "Your yearly plan is active",
      body: "Premium features are unlocked on this device.",
      at: now - 3 * 86_400_000,
      read: true,
      kind: "account",
    },
    {
      id: "n4",
      title: "Tip: keyboard shortcuts",
      body: "Space toggles playback, / jumps to search, Esc goes back.",
      at: now - 5 * 86_400_000,
      read: true,
      kind: "tip",
    },
  ],
  followedArtists: [artist.slug],
  equalizer: { enabled: true, preset: "bass", preamp: 1, bands: [8, 7, 5, 3, 0, -1, -2, -2, 0, 1] },
  totalListened: 18_720,
};

const playlists = [
  { id: "pl-late-night", name: "Late night drive", tracks: tracks.slice(0, 6), created_at: now - 4 * 86_400_000 },
  { id: "pl-focus", name: "Deep focus", tracks: tracks.slice(6, 11), created_at: now - 12 * 86_400_000 },
];

const routes = [
  ["home", "/home"],
  ["browse", "/browse"],
  ["library", "/library"],
  ["playlists", "/playlists"],
  ["playlist", "/playlist/pl-late-night"],
  ["favorites", "/favorites"],
  ["downloads", "/downloads"],
  ["categories", "/categories"],
  ["category", `/category/${category.slug}`],
  ["artist", `/artist/${artist.slug}`],
  ["album", `/album/${track.slug}`],
  ["profile", "/profile"],
  ["settings", "/settings"],
  ["equalizer", "/equalizer"],
  ["premium", "/premium"],
  ["notifications", "/notifications"],
  ["queue", "/queue"],
  ["nowplaying", "/nowplaying"],
];

const layers = [
  {
    name: "desktop",
    platform: "desktop",
    viewport: { width: 1512, height: 982 },
    mobile: false,
  },
  {
    name: "web",
    platform: null,
    viewport: { width: 1440, height: 900 },
    mobile: false,
  },
  {
    name: "web-phone",
    platform: null,
    viewport: { width: 390, height: 844 },
    mobile: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  },
  {
    name: "mobile",
    platform: "mobile",
    viewport: { width: 390, height: 844 },
    mobile: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  },
];

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });

for (const layer of layers) {
  const context = await browser.newContext({
    viewport: layer.viewport,
    deviceScaleFactor: layer.mobile ? 2 : 1,
    isMobile: layer.mobile,
    hasTouch: layer.mobile,
    userAgent: layer.userAgent,
  });

  await context.addInitScript(
    ([state, lists]) => {
      window.localStorage.setItem("sirw-music:user:v1", JSON.stringify(state));
      window.localStorage.setItem("tapseda-player-playlists", JSON.stringify(lists));
      window.localStorage.setItem("tapseda-player-volume", "0.7");
    },
    [userState, playlists],
  );

  const page = await context.newPage();
  const root = layer.platform ? `${BASE}/?platform=${layer.platform}` : BASE;
  const shoot = async (route) => {
    await page.screenshot({ path: path.join(OUT, `${layer.name}-${route}.png`) });
    process.stdout.write(`${layer.name}-${route}\n`);
  };

  for (const [name, route] of routes) {
    await page.goto(`${root}#${route}`, { waitUntil: "domcontentloaded" });
    const wait =
      name === "home"
        ? 3500
        : name === "browse"
          ? 2600
          : name === "artist" || name === "album" || name === "category"
            ? 2400
            : 1500;
    await page.waitForTimeout(wait);
    await shoot(name);
  }

  // Search with a real query so results, not the empty state, are reviewed.
  await page.goto(`${root}#/search`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  const input = page.locator('input[placeholder*="Search"]:visible').first();
  if (await input.count()) {
    await input.fill("shadmehr");
    await page.waitForTimeout(2800);
  }
  await shoot("search");

  // Now playing with live audio metadata.
  await page.goto(`${root}#/home`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const play = page.locator('button[aria-label^="Play "]:visible').first();
  if (await play.count()) {
    await play.click();
    await page.waitForTimeout(2600);
    await page.goto(`${root}#/nowplaying`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1400);
    await shoot("nowplaying-live");
  }

  await context.close();
}

await browser.close();
console.log(`CAPTURED=${OUT}`);
console.log(`TRACK=${track.slug} ARTIST=${artist.slug} CATEGORY=${category.slug} TRENDING=${trending.results.length}`);
