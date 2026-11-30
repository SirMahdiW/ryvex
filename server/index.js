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
const REQUEST_TIMEOUT_MS = 20000;

const cache = new Map();
let queue = Promise.resolve();
let nextAllowedAt = 0;

function normalizePath(originalUrl) {
  return originalUrl.replace(/^\/api\/music\/tracks(?=\?|$)/, "/api/music/tracks/");
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Serialise every upstream call to one request per second. */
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

function putCache(key, status, contentType, body) {
  cache.set(key, { status, contentType, body, at: Date.now() });
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal, redirect: "follow" });
  } finally {
    clearTimeout(timer);
  }
}

function canonicalHeaders(extra = {}) {
  return { "User-Agent": userAgent, Accept: accept, Referer: referer, ...extra };
}

async function upstreamRequest(path, extraHeaders = {}) {
  const target = `${upstreamBase}${path}`;
  return await fetchWithTimeout(target, { method: "GET", headers: canonicalHeaders(extraHeaders) });
}

/** Cached JSON read used by Spotify import, with the same 1 req/s pacing. */
async function upstreamJson(path) {
  const key = `GET ${path}`;
  const hit = cached(key);
  if (hit) return JSON.parse(hit.body.toString("utf8"));

  const response = await enqueue(() => upstreamRequest(path));
  if (response.status === 403 || response.status === 429 || response.status === 503) {
    throw new Error(`TapSeda blocked the request (${response.status}).`);
  }
  if (!response.ok) throw new Error(`TapSeda returned HTTP ${response.status}.`);

  const contentType = response.headers.get("content-type") || "application/json";
  const body = Buffer.from(await response.arrayBuffer());
  if (contentType.includes("application/json")) putCache(key, response.status, contentType, body);
  return JSON.parse(body.toString("utf8"));
}

app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  if (allowOrigin !== "*") res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  next();
});

app.options("*", (_req, res) => res.status(204).end());
app.get("/healthz", (_req, res) => res.json({ ok: true }));

function send(res, method, status, contentType, contentLength, body) {
  res.status(status);
  if (contentType) res.setHeader("Content-Type", contentType);
  if (contentLength) res.setHeader("Content-Length", contentLength);
  if (method === "HEAD") return res.end();
  return res.send(body);
}

function jsonError(res, status, message) {
  return res.status(status).json({ error: message });
}

function proxy(req, res) {
  const upstreamPath = normalizePath(req.originalUrl);
  const key = `${req.method} ${upstreamPath}`;

  return enqueue(async () => {
    const hit = cached(key);
    if (hit) return send(res, req.method, hit.status, hit.contentType, String(hit.body.length), hit.body);

    try {
      const headers = {};
      if (req.headers.range) headers.Range = req.headers.range;
      if (req.headers.cookie) headers.Cookie = req.headers.cookie;
      const upstream = await upstreamRequest(upstreamPath, headers);
      if (upstream.status === 403) {
        return res.status(502).json({ error: "upstream 403", upstream_status: 403 });
      }

      const contentType = upstream.headers.get("content-type") || "application/octet-stream";
      const contentLength = upstream.headers.get("content-length");
      const body = Buffer.from(await upstream.arrayBuffer());

      if (req.method === "GET" && upstream.status === 200 && contentType.includes("application/json")) {
        putCache(key, upstream.status, contentType, body);
      }
      return send(res, req.method, upstream.status, contentType, contentLength || String(body.length), body);
    } catch (error) {
      return res.status(502).json({ error: "upstream request failed", detail: String(error) });
    }
  });
}

function hashId(source, key) {
  let hash = 0x811c9dc5;
  const text = `${source}:${key}`;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return Math.abs(hash % 1000000000);
}

function artistShape(name) {
  return {
    id: hashId("artist", name),
    name,
    farsi_name: null,
    slug: normalizeText(name).replace(/\s+/g, "-") || "unknown",
    is_verified: false,
    image_thumbnail_url: null,
    image_medium_url: null,
    image_large_url: null,
  };
}

function providerTrack({ source, externalId, title, artistName, duration, streamUrl, externalUrl, coverUrl }) {
  return {
    id: hashId(source, externalId),
    title,
    farsi_title: null,
    slug: `${source}-${externalId}`,
    duration,
    duration_seconds: duration,
    reactor_energy: null,
    reactor_bands: null,
    artist: artistShape(artistName || "Unknown artist"),
    secondary_artists: [],
    remixer: null,
    audio_key: String(externalId),
    cover_image_key: null,
    cover_thumbnail_key: null,
    cover_medium_key: null,
    cover_large_key: null,
    cover_thumbnail_width: null,
    cover_thumbnail_height: null,
    cover_medium_width: null,
    cover_medium_height: null,
    cover_large_width: null,
    cover_large_height: null,
    audio_url: null,
    cover_url: coverUrl || null,
    cover_thumbnail_url: null,
    cover_medium_url: null,
    cover_large_url: null,
    cover_is_fallback: null,
    play_url: null,
    tags: [],
    credits: [],
    play_count: 0,
    like_count: 0,
    liked_by_me: false,
    is_active: true,
    release_date: null,
    release_date_shamsi: null,
    listen_access: "ok",
    created_at: null,
    updated_at: null,
    source,
    external_id: String(externalId),
    stream_url: streamUrl,
    external_url: externalUrl || null,
    is_preview: true,
  };
}

function jsonString(value, key) {
  const found = value && value[key];
  return typeof found === "string" ? found : "";
}

function deezerTracks(body) {
  const rows = Array.isArray(body && body.data) ? body.data : [];
  return rows
    .filter((item) => typeof item.preview === "string" && item.preview.startsWith("https://"))
    .map((item) =>
      providerTrack({
        source: "deezer",
        externalId: item.id || item.title || "unknown",
        title: jsonString(item, "title"),
        artistName: item.artist && item.artist.name ? item.artist.name : "Unknown artist",
        duration: Number(item.duration) || 0,
        streamUrl: item.preview,
        externalUrl: typeof item.link === "string" ? item.link : null,
        coverUrl: item.album && typeof item.album.cover_medium === "string" ? item.album.cover_medium : null,
      }),
    );
}

function itunesTracks(body) {
  const rows = Array.isArray(body && body.results) ? body.results : [];
  return rows
    .filter((item) => typeof item.previewUrl === "string" && item.previewUrl.startsWith("https://"))
    .map((item) =>
      providerTrack({
        source: "itunes",
        externalId: item.trackId || `${item.trackName}-${item.artistName}`,
        title: jsonString(item, "trackName"),
        artistName: jsonString(item, "artistName") || "Unknown artist",
        duration: Math.round((Number(item.trackTimeMillis) || 0) / 1000),
        streamUrl: item.previewUrl,
        externalUrl: typeof item.trackViewUrl === "string" ? item.trackViewUrl : null,
        coverUrl: typeof item.artworkUrl100 === "string" ? item.artworkUrl100 : null,
      }),
    );
}

async function externalJson(url, referer) {
  const response = await enqueue(() =>
    fetchWithTimeout(url, {
      method: "GET",
      headers: { "User-Agent": userAgent, Accept: accept, Referer: referer },
    }),
  );
  if (!response.ok) throw new Error(`Free provider returned HTTP ${response.status}.`);
  return await response.json();
}

app.get("/external/search", async (req, res) => {
  const term = String(req.query.q || "").trim();
  if (!term) return jsonError(res, 400, "A search term is required.");
  const encoded = encodeURIComponent(term);
  const jobs = [
    externalJson(`https://api.deezer.com/search?q=${encoded}&limit=10`, "https://www.deezer.com/").then(deezerTracks),
    externalJson(`https://itunes.apple.com/search?term=${encoded}&limit=10&entity=song`, "https://music.apple.com/").then(itunesTracks),
  ];
  const settled = await Promise.allSettled(jobs);
  const tracks = settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  if (tracks.length === 0) {
    return jsonError(res, 502, "Deezer and iTunes returned no playable previews.");
  }
  return res.json(tracks);
});

function decodeEntities(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\\u0026/g, "&")
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_match, decimal) => String.fromCodePoint(Number(decimal)));
}

function normalizeText(value) {
  const base = decodeEntities(value)
    .toLowerCase()
    .split("[")[0]
    .split("(")[0]
    .replace(/remastered/g, "")
    .replace(/remaster/g, "")
    .replace(/explicit/g, "")
    .replace(/official/g, "")
    .replace(/version/g, "");
  const cleaned = Array.from(base)
    .filter((character) => /[\p{L}\p{N}\s]/u.test(character))
    .join("");
  return cleaned.trim().split(/\s+/).filter(Boolean).join(" ");
}

function spotifyPlaylistId(input) {
  const trimmed = String(input || "").trim();
  const uri = trimmed.match(/^spotify:playlist:([A-Za-z0-9]{22})$/i);
  if (uri) return uri[1];
  const candidate = trimmed.split("?")[0].replace(/\/+$/, "");
  let id = candidate;
  if (/^https?:\/\//i.test(candidate)) {
    const match = candidate.match(/\/playlist\/([A-Za-z0-9]{22})(?:\/)?$/i) || candidate.match(/\/playlist\/([^/?#]+)/i);
    if (!match) return null;
    id = match[1];
  }
  return /^[A-Za-z0-9]{22}$/.test(id) ? id : null;
}

async function spotifyPlaylistRefs(input) {
  const id = spotifyPlaylistId(input);
  if (!id) throw new Error("That is not a Spotify playlist URL.");
  const html = await enqueue(() =>
    fetchWithTimeout(`https://open.spotify.com/embed/playlist/${id}`, {
      method: "GET",
      headers: {
        "User-Agent": userAgent,
        Accept: "text/html,application/xhtml+xml",
        Referer: "https://open.spotify.com/",
      },
    }),
  );
  if (!html.ok) throw new Error(`Spotify embed returned HTTP ${html.status}.`);
  const page = await html.text();
  const match =
    page.match(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i) ||
    page.match(/__NEXT_DATA__[^>]*>([\s\S]*?)<\/script>/i);
  if (!match) throw new Error("Spotify embed data was not found.");
  const data = JSON.parse(match[1]);
  const entity = data && data.props && data.props.pageProps && data.props.pageProps.state
    ? data.props.pageProps.state.data && data.props.pageProps.state.data.entity
    : null;
  if (!entity || !Array.isArray(entity.trackList)) throw new Error("Spotify playlist has no track list.");
  const name = decodeEntities(entity.title || entity.name || "Imported playlist");
  const refs = entity.trackList
    .map((item) => ({
      title: decodeEntities(jsonString(item, "title")),
      artist: decodeEntities(jsonString(item, "subtitle")),
      duration_ms: typeof item.duration === "number" ? item.duration : null,
    }))
    .filter((item) => item.title.length > 0);
  return { name, refs };
}

function tapSedaTrack(raw) {
  const cover = typeof raw.cover_url === "string" && raw.cover_url
    ? raw.cover_url
    : typeof raw.cover_medium_key === "string" && raw.cover_medium_key
      ? `https://tapseda.com/img/${raw.cover_medium_key}`
      : null;
  return {
    ...raw,
    id: Number(raw.id) || 0,
    title: String(raw.title || ""),
    farsi_title: raw.farsi_title || null,
    slug: String(raw.slug || ""),
    duration: raw.duration == null ? null : Number(raw.duration),
    duration_seconds: raw.duration_seconds == null ? null : Number(raw.duration_seconds),
    reactor_energy: raw.reactor_energy ?? null,
    reactor_bands: raw.reactor_bands ?? null,
    artist: raw.artist || artistShape("Unknown artist"),
    secondary_artists: Array.isArray(raw.secondary_artists) ? raw.secondary_artists : [],
    remixer: raw.remixer || null,
    audio_key: String(raw.audio_key || ""),
    cover_image_key: raw.cover_image_key ?? null,
    cover_thumbnail_key: raw.cover_thumbnail_key ?? null,
    cover_medium_key: raw.cover_medium_key ?? null,
    cover_large_key: raw.cover_large_key ?? null,
    cover_thumbnail_width: raw.cover_thumbnail_width ?? null,
    cover_thumbnail_height: raw.cover_thumbnail_height ?? null,
    cover_medium_width: raw.cover_medium_width ?? null,
    cover_medium_height: raw.cover_medium_height ?? null,
    cover_large_width: raw.cover_large_width ?? null,
    cover_large_height: raw.cover_large_height ?? null,
    audio_url: typeof raw.audio_url === "string" && raw.audio_url ? raw.audio_url : null,
    cover_url: cover,
    cover_thumbnail_url: raw.cover_thumbnail_url ?? null,
    cover_medium_url: raw.cover_medium_url ?? null,
    cover_large_url: raw.cover_large_url ?? null,
    cover_is_fallback: raw.cover_is_fallback ?? null,
    play_url: typeof raw.play_url === "string" && raw.play_url
      ? raw.play_url
      : `${upstreamBase}/api/music/tracks/${raw.slug}/play/`,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    credits: Array.isArray(raw.credits) ? raw.credits : [],
    play_count: Number(raw.play_count) || 0,
    like_count: Number(raw.like_count) || 0,
    liked_by_me: Boolean(raw.liked_by_me),
    is_active: raw.is_active !== false,
    release_date: raw.release_date ?? null,
    release_date_shamsi: raw.release_date_shamsi ?? null,
    listen_access: raw.listen_access ?? null,
    created_at: raw.created_at ?? null,
    updated_at: raw.updated_at ?? null,
    source: "tapseda",
    external_id: null,
    stream_url: null,
    external_url: null,
    is_preview: false,
  };
}

function matchScore(reference, track) {
  const wantedTitle = normalizeText(reference.title);
  const gotTitle = normalizeText(track.title);
  if (!wantedTitle || !gotTitle) return 0;
  let titleScore;
  if (gotTitle === wantedTitle) titleScore = 1;
  else if (gotTitle.includes(wantedTitle) || wantedTitle.includes(gotTitle)) titleScore = 0.85;
  else {
    const wanted = wantedTitle.split(" ");
    const got = gotTitle.split(" ");
    const overlap = wanted.filter((word) => got.includes(word)).length;
    titleScore = overlap / Math.max(wanted.length, got.length);
  }
  const wantedArtist = normalizeText(reference.artist);
  const gotArtist = normalizeText(track.artist && track.artist.name ? track.artist.name : "");
  const artistScore = !wantedArtist || !gotArtist ? 0.5 : gotArtist.includes(wantedArtist) || wantedArtist.includes(gotArtist) ? 1 : 0;
  let durationScore = 0.6;
  if (reference.duration_ms != null && track.duration_seconds != null) {
    const delta = Math.abs(reference.duration_ms / 1000 - track.duration_seconds);
    durationScore = delta <= 3 ? 1 : delta <= 15 ? 0.7 : 0.4;
  }
  return 0.55 * titleScore + 0.30 * artistScore + 0.15 * durationScore;
}

app.get("/spotify/import", async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return jsonError(res, 400, "A Spotify playlist URL is required.");
  const requested = Number(req.query.limit);
  const limit = Number.isFinite(requested) && requested > 0 ? Math.min(Math.floor(requested), 100) : 50;
  try {
    const { name, refs } = await spotifyPlaylistRefs(url);
    const tracks = [];
    const unmatched = [];
    for (const reference of refs.slice(0, limit)) {
      try {
        const params = new URLSearchParams({
          page: "1",
          page_size: "50",
          search: `${reference.title} ${reference.artist}`.trim(),
        });
        const body = await upstreamJson(`/api/music/tracks/?${params.toString()}`);
        const candidates = Array.isArray(body.results) ? body.results.map(tapSedaTrack) : [];
        const best = candidates
          .map((track) => ({ score: matchScore(reference, track), track }))
          .filter((candidate) => candidate.score >= 0.55)
          .sort((a, b) => b.score - a.score)[0];
        if (best) tracks.push(best.track);
        else unmatched.push(reference);
      } catch {
        unmatched.push(reference);
      }
    }
    return res.json({ name, source_url: url, tracks, unmatched, total: refs.length });
  } catch (error) {
    return jsonError(res, 502, error instanceof Error ? error.message : "Spotify import failed.");
  }
});

app.get("/api/*", proxy);
app.head("/api/*", proxy);
app.listen(port, () => console.log(`tapseda-player proxy listening on http://localhost:${port}`));
