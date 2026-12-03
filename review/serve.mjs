/**
 * Zero-dependency static server + TapSeda proxy for the review build.
 *
 *   node serve.mjs            -> http://localhost:4173/MUSIC_APP_REVIEW.html
 *   PORT=5000 node serve.mjs  -> pick another port
 *
 * The page itself is plain static HTML/CSS/JS. The proxy exists because the
 * public TapSeda API sends no CORS headers; it forwards /api/* to
 * https://tapseda.com so the review build can load real catalogue data,
 * artwork and audio exactly like the production web build does.
 */
import http from "node:http";
import path from "node:path";
import { readFile, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || "localhost";
const UPSTREAM = process.env.TAPSEDA_BASE || "https://tapseda.com";
const IMPORT_BASE = process.env.IMPORT_BASE || "http://127.0.0.1:8787";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

async function serveStatic(req, res, pathname) {
  let relative = decodeURIComponent(pathname);
  if (relative === "/" || relative === "") relative = "/MUSIC_APP_REVIEW.html";
  const file = path.join(ROOT, relative);
  if (!file.startsWith(ROOT)) {
    res.writeHead(403, { "content-type": "text/plain" }).end("Forbidden");
    return;
  }
  let info;
  try {
    info = await stat(file);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" }).end("Not found: " + relative);
    return;
  }
  if (info.isDirectory()) {
    res.writeHead(302, { location: relative.replace(/\/?$/, "/") + "MUSIC_APP_REVIEW.html" }).end();
    return;
  }
  const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
  res.writeHead(200, {
    "content-type": type,
    "content-length": info.size,
    "cache-control": "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  createReadStream(file).pipe(res);
}

async function proxyApi(req, res, url) {
  const target = `${UPSTREAM}${url.pathname}${url.search}`;
  const headers = {
    "user-agent": USER_AGENT,
    accept: req.headers.accept || "application/json",
    referer: `${UPSTREAM}/`,
  };
  if (req.headers.range) headers.range = req.headers.range;
  let upstream;
  try {
    upstream = await fetch(target, { headers, redirect: "follow" });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.writeHead(502, { "content-type": "application/json" }).end(JSON.stringify({ error: message }));
    return;
  }
  const passthrough = {};
  for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "cache-control"]) {
    const value = upstream.headers.get(name);
    if (value) passthrough[name] = value;
  }
  res.writeHead(upstream.status, passthrough);
  if (!upstream.body || req.method === "HEAD") return res.end();
  Readable.fromWeb(upstream.body).pipe(res);
}

/* ---------------------------------------------------------------------------
 * Import bridge.
 *
 * The import pipeline is a separate service (`server/index.js`) because it has
 * to talk to Spotify, SoundCloud and the provider search APIs. If that service
 * is running, every /import/* call is proxied to it unchanged and the preview
 * performs a real import. If it is not running, the review build replays one
 * recorded real import (review/demo-import.json: Today's Top Hits, 50 rows,
 * captured from the real backend) so the widget can still be inspected. The
 * replay is labelled in the review bar and in every job payload ("demo": true).
 * ------------------------------------------------------------------------- */

const DEMO_FILE = path.join(ROOT, "demo-import.json");
const DEMO_DURATION_MS = 12_000;
const demoJobs = new Map();
let demoJobSeq = 0;
let demoRecord = null;
let liveImport = null;

async function demoImport() {
  if (!demoRecord) {
    const raw = JSON.parse(await readFile(DEMO_FILE, "utf8"));
    demoRecord = raw.job;
  }
  return demoRecord;
}

/** Probe the import service once per few seconds instead of on every request. */
async function importMode() {
  const now = Date.now();
  if (liveImport && now - liveImport.checkedAt < 4000) return liveImport.live;
  let live = false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const response = await fetch(`${IMPORT_BASE}/healthz`, { signal: controller.signal });
    clearTimeout(timer);
    live = response.ok;
  } catch {
    live = false;
  }
  liveImport = { live, checkedAt: now };
  return live;
}

function demoSnapshot(id) {
  const state = demoJobs.get(id);
  if (!state) return null;
  const base = state.record;
  const total = base.result?.total || 0;
  const elapsed = Date.now() - state.startedAt;
  const fraction = Math.min(1, elapsed / DEMO_DURATION_MS);
  const done = Math.floor(total * fraction);
  const finished = fraction >= 1;
  return {
    ...base,
    id,
    url: state.url,
    provider: state.provider,
    status: finished ? "done" : done > 0 ? "running" : "running",
    phase: finished ? "done" : fraction < 0.08 ? "resolving" : "acquiring",
    progress: { done, total },
    result: finished ? base.result : null,
    error: null,
    demo: true,
    startedAt: state.startedAt,
  };
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-cache" });
  res.end(JSON.stringify(body));
}

const DEMO_TRACK = null; // retry needs the live import service; see /import/track below

async function handleImport(req, res, url) {
  if (url.pathname === "/import/health") {
    const live = await importMode();
    return json(res, 200, { mode: live ? "live" : "demo", backend: live ? IMPORT_BASE : "recorded import" });
  }

  if (await importMode()) {
    const target = `${IMPORT_BASE}${url.pathname}${url.search}`;
    const headers = { "content-type": req.headers["content-type"] || "application/json" };
    let body = null;
    if (req.method !== "GET" && req.method !== "HEAD") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      body = Buffer.concat(chunks);
    }
    const upstream = await fetch(target, { method: req.method, headers, body });
    const passthrough = {};
    for (const name of ["content-type", "cache-control"]) {
      const value = upstream.headers.get(name);
      if (value) passthrough[name] = value;
    }
    res.writeHead(upstream.status, passthrough);
    if (!upstream.body) return res.end();
    Readable.fromWeb(upstream.body).pipe(res);
    return;
  }

  await demoImport();

  if (url.pathname === "/import/jobs" && req.method === "POST") {
    const body = await readBody(req);
    const id = `demo-${Date.now().toString(36)}-${(demoJobSeq += 1)}`;
    demoJobs.set(id, {
      record: demoRecord,
      startedAt: Date.now(),
      url: body.url || demoRecord.url,
      provider: body.provider || "spotify",
    });
    return json(res, 202, demoSnapshot(id));
  }

  const jobMatch = url.pathname.match(/^\/import\/jobs\/([^/]+)$/);
  if (jobMatch) {
    const job = demoSnapshot(decodeURIComponent(jobMatch[1]));
    if (!job) return json(res, 404, { error: "Unknown demo job. Start an import again." });
    return json(res, 200, job);
  }

  const streamMatch = url.pathname.match(/^\/import\/jobs\/([^/]+)\/progress$/);
  if (streamMatch) {
    const id = decodeURIComponent(streamMatch[1]);
    if (!demoJobs.has(id)) return json(res, 404, { error: "Unknown demo job." });
    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache",
      connection: "keep-alive",
    });
    let closed = false;
    req.on("close", () => {
      closed = true;
    });
    let last = -1;
    const timer = setInterval(() => {
      if (closed) return clearInterval(timer);
      const job = demoSnapshot(id);
      if (!job) return clearInterval(timer);
      if (job.progress.done !== last) {
        last = job.progress.done;
        res.write(`data: ${JSON.stringify(job)}\n\n`);
      }
      if (job.status === "done") {
        clearInterval(timer);
        res.end();
      }
    }, 500);
    return;
  }

  if (url.pathname === "/import/track" && req.method === "POST") {
    return json(res, 200, {
      track: DEMO_TRACK,
      error:
        "Demo import: retrying a single row needs the live import service. Start server/index.js, reload this page, then retry.",
    });
  }

  return json(res, 404, { error: `Unknown import endpoint: ${url.pathname}` });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || HOST}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, { "access-control-allow-origin": "*" }).end();
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    proxyApi(req, res, url).catch((error) => {
      if (!res.headersSent) res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: String(error) }));
    });
    return;
  }
  if (url.pathname.startsWith("/import/")) {
    handleImport(req, res, url).catch((error) => {
      if (!res.headersSent) res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: String(error) }));
    });
    return;
  }
  serveStatic(req, res, url.pathname).catch((error) => {
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain" });
    res.end("Server error: " + String(error));
  });
});

server.listen(PORT, () => {
  console.log(`SirW music review build: http://${HOST}:${PORT}/MUSIC_APP_REVIEW.html`);
  console.log(`Api proxy: /api/* -> ${UPSTREAM}`);
  console.log(`Import bridge: /import/* -> ${IMPORT_BASE} (recorded demo if offline)`);
});
