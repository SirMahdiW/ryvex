const express = require("express");

const app = express();
const port = Number(process.env.PORT || 8787);
const allowOrigin = process.env.CORS_ORIGIN || "*";
const upstreamBase = (process.env.TAPSEDA_API_BASE || "https://api.tapseda.com").replace(/\/+$/, "");
const userAgent =
  process.env.TAPSEDA_USER_AGENT ||
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const accept = "application/json";
const referer = "https://tapseda.com/";
const CACHE_TTL_MS = 10 * 60 * 1000;

const cache = new Map();
let queue = Promise.resolve();
let nextAllowedAt = 0;

function normalizePath(originalUrl) {
  return originalUrl.replace(/^\/api\/music\/tracks(?=\?|$)/, "/api/music/tracks/");
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enqueue(task) {
  const run = queue.then(async () => {
    const wait = nextAllowedAt - Date.now();
    if (wait > 0) await delay(wait);
    nextAllowedAt = Date.now() + 1000;
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

function cached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry;
}

app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  if (allowOrigin !== "*") res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  next();
});

app.options("/api/*", (_req, res) => res.status(204).end());
app.get("/healthz", (_req, res) => res.json({ ok: true }));

function send(res, method, status, contentType, contentLength, body) {
  res.status(status);
  if (contentType) res.setHeader("Content-Type", contentType);
  if (contentLength) res.setHeader("Content-Length", contentLength);
  if (method === "HEAD") return res.end();
  return res.send(body);
}

function proxy(req, res) {
  const upstreamPath = normalizePath(req.originalUrl);
  const key = `${req.method} ${upstreamPath}`;

  return enqueue(async () => {
    const hit = cached(key);
    if (hit) return send(res, req.method, hit.status, hit.contentType, String(hit.body.length), hit.body);

    try {
      const target = `${upstreamBase}${upstreamPath}`;
      const headers = { "User-Agent": userAgent, Accept: accept, Referer: referer };
      if (req.headers.range) headers.Range = req.headers.range;
      if (req.headers.cookie) headers.Cookie = req.headers.cookie;

      const upstream = await fetch(target, { method: req.method, headers, redirect: "follow" });
      if (upstream.status === 403) {
        return res.status(502).json({ error: "upstream 403", upstream_status: 403 });
      }

      const contentType = upstream.headers.get("content-type") || "application/octet-stream";
      const contentLength = upstream.headers.get("content-length");
      const body = Buffer.from(await upstream.arrayBuffer());

      if (req.method === "GET" && upstream.status === 200 && contentType.includes("application/json")) {
        cache.set(key, { status: upstream.status, contentType, body, at: Date.now() });
      }
      return send(res, req.method, upstream.status, contentType, contentLength || String(body.length), body);
    } catch (error) {
      return res.status(502).json({ error: "upstream request failed", detail: String(error) });
    }
  });
}

app.get("/api/*", proxy);
app.head("/api/*", proxy);
app.listen(port, () => console.log(`tapseda-player proxy listening on http://localhost:${port}`));
