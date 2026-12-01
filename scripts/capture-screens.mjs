import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://localhost:1420";
const OUT = path.resolve("design-sheet");
fs.mkdirSync(OUT, { recursive: true });

const report = { desktop: [], mobile: [], console: [] };

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();
page.on("console", (message) => {
  if (message.type() === "error") report.console.push(message.text());
});
page.on("pageerror", (error) => report.console.push(`PAGEERROR ${error.message}`));

async function measure(target) {
  return target.evaluate(() => {
    const main = document.querySelector("main");
    const doc = document.documentElement;
    return {
      bodyOverflow: doc.scrollWidth - window.innerWidth,
      mainOverflow: main ? main.scrollWidth - main.clientWidth : 0,
      docHeight: doc.scrollHeight,
    };
  });
}

async function shot(target, name, bucket) {
  await target.waitForTimeout(1100);
  await target.screenshot({ path: path.join(OUT, `${name}.png`) });
  bucket.push({ name, ...(await measure(target)) });
}

async function region(target, selector, file) {
  const element = target.locator(selector).first();
  if ((await element.count()) === 0) {
    console.log("MISSING_REGION", selector);
    return false;
  }
  await element.screenshot({ path: path.join(OUT, file) });
  return true;
}

await page.goto(`${BASE}/#/home`);
await page.waitForTimeout(2500);

const slugInfo = await page.evaluate(async () => {
  const categories = await (await fetch("/api/music/categories/")).json();
  const tracks = await (await fetch("/api/music/tracks/?ordering=-play_count&page_size=1")).json();
  const trending = await (await fetch("/api/showcase/trending-artists/")).json();
  return {
    category: (categories.results ?? categories)[0]?.slug ?? "",
    artist: trending.results?.[0]?.artist?.slug ?? tracks.results?.[0]?.artist?.slug ?? "",
    track: tracks.results?.[0]?.slug ?? "",
  };
});

const DESKTOP = [
  ["01-home", "home"],
  ["02-search", "search"],
  ["03-browse", "browse"],
  ["04-library", "library"],
  ["05-playlists", "playlists"],
  ["06-favorites", "favorites"],
  ["07-downloads", "downloads"],
  ["08-categories", "categories"],
  ["09-category", `category/${slugInfo.category}`],
  ["10-artist", `artist/${slugInfo.artist}`],
  ["11-album", `album/${slugInfo.track}`],
  ["12-profile", "profile"],
  ["13-settings", "settings"],
  ["14-equalizer", "equalizer"],
  ["15-premium", "premium"],
  ["16-notifications", "notifications"],
  ["17-queue", "queue"],
  ["18-history", "history"],
];

for (const [name, route] of DESKTOP) {
  await page.goto(`${BASE}/#/${route}`);
  await shot(page, name, report.desktop);
}

// Play real audio from the home hero, then capture the full player and the shell regions.
await page.goto(`${BASE}/#/home`);
await page.waitForTimeout(2200);
const playButton = page.locator('button:has-text("Play featured")').first();
if (await playButton.count()) {
  await playButton.click();
  await page.waitForTimeout(4000);
}
await region(page, '[data-region="player-bar"]', "p-playerbar.png");
await region(page, '[data-region="sidebar"]', "p-sidebar.png");
await region(page, '[data-region="topbar"]', "p-topbar.png");
await page.goto(`${BASE}/#/nowplaying`);
await shot(page, "19-nowplaying", report.desktop);
await region(page, '[data-region="player-bar"]', "p-playerbar.png");
await region(page, '[data-region="sidebar"]', "p-sidebar.png");

// Mobile
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const phone = await mobile.newPage();
phone.on("console", (message) => {
  if (message.type() === "error") report.console.push(`[mobile] ${message.text()}`);
});
phone.on("pageerror", (error) => report.console.push(`[mobile] PAGEERROR ${error.message}`));

const MOBILE = [
  ["m01-home", "home"],
  ["m02-search", "search"],
  ["m03-library", "library"],
  ["m04-playlists", "playlists"],
  ["m05-favorites", "favorites"],
  ["m06-downloads", "downloads"],
  ["m07-categories", "categories"],
  ["m08-artist", `artist/${slugInfo.artist}`],
  ["m09-profile", "profile"],
  ["m10-settings", "settings"],
  ["m11-equalizer", "equalizer"],
  ["m12-premium", "premium"],
  ["m13-notifications", "notifications"],
  ["m14-queue", "queue"],
];

for (const [name, route] of MOBILE) {
  await phone.goto(`${BASE}/#/${route}`);
  await shot(phone, name, report.mobile);
}

// Mobile now playing with a live track, plus the mobile shell regions.
await phone.goto(`${BASE}/#/home`);
await phone.waitForTimeout(2500);
const phonePlay = phone.locator('button:has-text("Play featured")').first();
if (await phonePlay.count()) {
  await phonePlay.click();
  await phone.waitForTimeout(4000);
}
await region(phone, '[data-region="mobile-header"]', "p-mobile-header.png");
await region(phone, '[data-region="mini-player"]', "p-mini-player.png");
await region(phone, '[data-region="mobile-tabs"]', "p-mobile-tabs.png");
await phone.goto(`${BASE}/#/nowplaying`);
await shot(phone, "m15-nowplaying", report.mobile);

fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log("DESKTOP_OVERFLOW", JSON.stringify(report.desktop.filter((row) => row.bodyOverflow > 0 || row.mainOverflow > 0)));
console.log("MOBILE_OVERFLOW", JSON.stringify(report.mobile.filter((row) => row.bodyOverflow > 0)));
console.log("CONSOLE", JSON.stringify(report.console));
await browser.close();
