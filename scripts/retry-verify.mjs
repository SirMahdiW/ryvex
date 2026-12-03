/**
 * Retry-flow verification for the import widget.
 *
 *   node scripts/retry-verify.mjs import   -> run an import, report failed rows
 *   node scripts/retry-verify.mjs retry    -> run an import, retry the first failed row
 *
 * Requires `npm run dev` on http://localhost:1420 and the proxy on :8787.
 */
import { chromium } from "playwright";

const phase = process.argv[2] || "import";
const PLAYLIST_URL = "https://open.spotify.com/playlist/37i9dQZF1DWXRqgorJj26U";

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => console.log("PAGE_ERROR=" + error.message));
page.on("console", (message) => {
  const text = message.text();
  if (text.startsWith("BROWSER_ERROR") || text.startsWith("PAGE_ERROR")) console.log(text);
});
await page.goto("http://localhost:1420/#/library", { waitUntil: "domcontentloaded" });
await page.waitForSelector('input[aria-label="Playlist URL"]', { timeout: 30000 });
await page.fill('input[aria-label="Playlist URL"]', PLAYLIST_URL);
await page.getByRole("button", { name: "Import", exact: true }).click();
await page.getByTestId("import-widget").getByText(/tracks matched/).waitFor({ timeout: 300000 });
await page.waitForTimeout(800);

const widget = page.getByTestId("import-widget");
const failed = widget.locator("li").filter({ hasText: /failed/i });
const failedCount = await failed.count();
console.log("FAILED_COUNT=" + failedCount);

if (phase === "import") {
  const labels = [];
  for (let i = 0; i < failedCount; i += 1) {
    labels.push((await failed.nth(i).innerText()).replace(/\n/g, " | "));
  }
  console.log("FAILED_ROWS=" + JSON.stringify(labels));
  await browser.close();
  process.exit(0);
}

if (failedCount === 0) {
  console.log("NO_FAILED_ROWS_TO_RETRY");
  await browser.close();
  process.exit(0);
}

const target = failed.first();
const before = (await target.innerText()).replace(/\n/g, " | ");
console.log("RETRYING_ROW=" + before);

const retryButton = page.getByRole("button", { name: /^Retry / }).first();
await retryButton.click();

let resolvedText = "";
let status = "pending";
const deadline = Date.now() + 150000;
while (Date.now() < deadline) {
  const count = await widget.locator("li").filter({ hasText: /failed/i }).count();
  if (count === 0) {
    status = "resolved";
    break;
  }
  await page.waitForTimeout(1000);
}
resolvedText = status === "resolved" ? "RESOLVED" : "STILL_FAILED";
const finalRow = (await widget.locator("li").filter({ hasText: /failed/i }).first().innerText().catch(() => "")) || before;
console.log("RETRY_STATUS=" + status);
console.log("RETRY_FINAL_ROW=" + finalRow.replace(/\n/g, " | "));
const summary = await widget.getByText(/tracks matched/).first().textContent().catch(() => "");
console.log("SUMMARY=" + (summary ?? "").trim());
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("tapseda-player-playlists") ?? "[]"));
console.log("SAVED_PLAYLISTS=" + JSON.stringify(stored.map((p) => ({ name: p.name, tracks: p.tracks.length }))));
await browser.close();
process.exit(status === "resolved" ? 0 : 2);
