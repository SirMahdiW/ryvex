const express = require("express");
const cors = require("cors");

const app = express();
const port = Number(process.env.PORT || 8787);
const upstreamBase = (process.env.TAPSEDA_API_BASE || "https://api.tapseda.com").replace(/\/+$/, "");
const userAgent = process.env.TAPSEDA_USER_AGENT || "tapseda-player/0.1";

app.use(cors({ origin: true }));
app.get("/healthz", (_req, res) => res.json({ ok: true }));

async function proxy(req, res) {
  const target = `${upstreamBase}${req.originalUrl.slice(req.originalUrl.indexOf("/api"))}`;
  try {
    const headers = { "User-Agent": userAgent, Accept: req.headers.accept || "*/*" };
    if (req.headers.range) headers.Range = req.headers.range;
    if (req.headers.cookie) headers.Cookie = req.headers.cookie;
    const response = await fetch(target, { method: req.method, headers, redirect: "follow" });
    res.status(response.status);
    for (const name of ["content-type", "content-length", "accept-ranges", "content-range"]) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    const body = Buffer.from(await response.arrayBuffer());
    res.send(req.method === "HEAD" ? "" : body);
  } catch (error) {
    res.status(502).json({ error: "upstream request failed", detail: String(error) });
  }
}

app.get("/api/*", proxy);
app.head("/api/*", proxy);
app.listen(port, () => console.log(`tapseda-player proxy listening on http://localhost:${port}`));
