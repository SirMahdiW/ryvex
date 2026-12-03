import { chromium } from "playwright";

const BASE = process.env.BASE || "http://127.0.0.1:1420";
const tabs = ["#/home", "#/search", "#/library", "#/playlists", "#/settings", "#/nowplaying"];

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
});
const page = await ctx.newPage();
await page.addInitScript(() => {
  const tracks = Array.from({ length: 8 }, (_, i) => ({
    id: 1000 + i,
    slug: `demo-track-${i}`,
    title: `Demo track ${i + 1}`,
    artist: { id: 1, name: "Demo artist", slug: "demo-artist" },
    album: "Demo album",
    duration_seconds: 180,
    is_active: true,
    source: "tapseda",
  }));
  window.localStorage.setItem(
    "tapseda-player-playlists",
    JSON.stringify([{ id: "pl-demo", name: "Demo playlist", tracks, createdAt: Date.now(), updatedAt: Date.now() }]),
  );
});

for (const hash of tabs) {
  await page.goto(`${BASE}/?platform=mobile${hash}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const dump = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { tag: el.tagName, cls: (el.className || "").toString().slice(0, 80), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const nav = document.querySelector('nav, [role="navigation"]');
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      tabs: nav ? Array.from(nav.querySelectorAll("a,button")).map((b) => b.textContent.trim().slice(0, 20)) : null,
      navBox: dump(nav),
      header: dump(document.querySelector("header")),
      main: dump(document.querySelector("main")),
      audio: dump(document.querySelector("audio")),
      fixed: Array.from(document.querySelectorAll("*"))
        .filter((el) => getComputedStyle(el).position === "fixed")
        .slice(0, 6)
        .map(dump),
      bodyText: document.body.innerText.slice(0, 240).replace(/\n+/g, " | "),
    };
  });
  console.log("== " + hash);
  console.log(JSON.stringify(info, null, 1));
  await page.screenshot({ path: `design-review/layout-${hash.replace(/[#/]/g, "") || "home"}.png` });
}
await browser.close();
console.log("DONE");

