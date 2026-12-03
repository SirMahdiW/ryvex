/**
 * Records one real Spotify import from the local proxy so the review build can
 * replay it as a clearly-labelled demo when the proxy is not running.
 *
 *   node scripts/record-review-import.mjs
 *
 * Writes review/demo-import.json: the finished job exactly as the backend
 * returned it (real titles, real matched tracks, real FAILED rows).
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const BASE = process.env.IMPORT_BASE || "http://127.0.0.1:8787";
const URL_ = process.env.PLAYLIST_URL || "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";
const LIMIT = Number(process.env.LIMIT || 0);

const created = await fetch(`${BASE}/import/jobs`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ provider: "spotify", url: URL_, limit: LIMIT || null }),
});
if (!created.ok) throw new Error(`job create failed: HTTP ${created.status} ${await created.text()}`);
const job = await created.json();
console.log(`job ${job.id} for ${URL_}`);

const started = Date.now();
let latest = job;
for (;;) {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const response = await fetch(`${BASE}/import/jobs/${job.id}`);
  latest = await response.json();
  const total = latest.progress?.total || 0;
  const done = latest.progress?.done || 0;
  process.stdout.write(`  ${latest.status}/${latest.phase} ${done}/${total} (${Math.round((Date.now() - started) / 1000)}s)\n`);
  if (latest.status === "done" || latest.status === "failed") break;
  if (Date.now() - started > 300_000) throw new Error("timed out");
}

if (latest.status !== "done" || !latest.result) throw new Error(`import failed: ${latest.error}`);
const tracks = latest.result.tracks?.length || 0;
const unmatched = latest.result.unmatched?.length || 0;
console.log(`done: ${latest.result.name} - ${tracks} tracks, ${unmatched} unmatched, total ${latest.result.total}`);

await writeFile(
  new URL("../review/demo-import.json", import.meta.url),
  JSON.stringify({ recordedAt: new Date().toISOString(), job: latest }, null, 2),
  "utf8",
);
console.log("wrote review/demo-import.json");
