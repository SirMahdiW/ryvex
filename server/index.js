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
/**
 * Playlist matching fires one search per Spotify row. TapSeda throttles bursts,
 * so import keeps a small in-flight budget with a conservative gap and backs
 * off globally the moment it sees a 429. A wrong-but-fast import is worse than
 * a slower one that returns every row.
 */
const IMPORT_SEARCH_GAP_MS = 400;
const IMPORT_SEARCH_LANES = 2;
const MATCH_THRESHOLD = 0.55;
let importCursor = 0;
let importLanes = [];
let importPenaltyUntil = 0;

async function importJson(path) {
  const key = `GET ${path}`;
  const hit = cached(key);
  if (hit) return JSON.parse(hit.body.toString("utf8"));
  const lane = importCursor % IMPORT_SEARCH_LANES;
  importCursor += 1;
  const previous = importLanes[lane] || Promise.resolve(0);
  const run = previous.then(async (lastAt) => {
    const wait = Math.max(lastAt + IMPORT_SEARCH_GAP_MS, importPenaltyUntil) - Date.now();
    if (wait > 0) await delay(wait);
    const startedAt = Date.now();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await upstreamRequest(path);
      if (response.status === 429 || response.status === 503) {
        // TapSeda throttles bursts; back off instead of dropping the row, so a
        // fast import never silently reports songs as unmatched.
        importPenaltyUntil = Date.now() + 1500;
        await delay(1200 * (attempt + 2));
        continue;
      }
      if (response.status === 403) {
        throw new Error("TapSeda blocked the request (403).");
      }
      if (!response.ok) throw new Error(`TapSeda returned HTTP ${response.status}.`);
      const contentType = response.headers.get("content-type") || "application/json";
      const body = Buffer.from(await response.arrayBuffer());
      if (contentType.includes("application/json")) putCache(key, response.status, contentType, body);
      return { startedAt, body: JSON.parse(body.toString("utf8")) };
    }
    throw new Error("TapSeda kept throttling the request (429).");
  });
  importLanes[lane] = run.then((result) => result.startedAt, () => Date.now());
  const result = await run;
  return result.body;
}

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

/**
 * Playlist acquisition asks Deezer and iTunes for every row TapSeda could not
 * place. Deezer enforces ~50 requests per 5 seconds and answers 429 when a
 * burst crosses that line, so these calls share one conservative queue with
 * retry/backoff and a short cache instead of borrowing the crawler's budget or
 * firing three lanes at once.
 */
const PROVIDER_GAP_MS = 320;
const providerCache = new Map();
let providerChain = Promise.resolve();
let providerNextAt = 0;
let deezerFailures = 0;
let deezerCooldownUntil = 0;

function providerJson(url, referer) {
  const hit = providerCache.get(url);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return Promise.resolve(hit.body);
  const run = providerChain.then(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const wait = providerNextAt - Date.now();
      if (wait > 0) await delay(wait);
      providerNextAt = Date.now() + PROVIDER_GAP_MS;
      let response;
      try {
        response = await fetchWithTimeout(url, {
          method: "GET",
          headers: { "User-Agent": userAgent, Accept: "application/json", Referer: referer },
        });
      } catch {
        await delay(900 * (attempt + 1));
        continue;
      }
      if (response.status === 429 || response.status === 403 || response.status === 503) {
        await delay(1600 * (attempt + 1));
        continue;
      }
      if (!response.ok) throw new Error(`Free provider returned HTTP ${response.status}.`);
      const body = await response.json();
      if (body && body.error && /quota|limit/i.test(String(body.error.message || body.error.type || ""))) {
        await delay(1600 * (attempt + 1));
        continue;
      }
      providerCache.set(url, { body, at: Date.now() });
      return body;
    }
    throw new Error("The preview providers are rate-limiting this import. Try again in a minute.");
  });
  providerChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function providerQuery(value) {
  return String(value || "")
    .replace(/["'$]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

/** Spotify rows carry every credited artist in one string ("A, B, feat. C"). */
function splitArtists(value) {
  const parts = [];
  for (const chunk of String(value || "").split(/[,&/;?]/)) {
    for (const piece of chunk.split(/\sfeat\.?\s|\sft\.?\s/i)) {
      const cleaned = normalizeText(piece);
      if (cleaned && !parts.includes(cleaned)) parts.push(cleaned);
    }
  }
  return parts;
}

function artistMatches(wanted, got) {
  if (wanted === got || got.includes(wanted) || wanted.includes(got)) return true;
  const wantedTokens = wanted.split(" ").filter(Boolean);
  const gotTokens = got.split(" ").filter(Boolean);
  if (wantedTokens.length === 0 || gotTokens.length === 0) return false;
  const shared = wantedTokens.filter((token) => gotTokens.includes(token)).length;
  return shared * 2 >= Math.min(wantedTokens.length, gotTokens.length) + 1;
}

function matchScore(reference, track) {
  const wantedTitle = normalizeText(reference.title);
  const gotTitle = normalizeText(track.title);
  if (!wantedTitle || !gotTitle) return 0;
  // Karaoke, cover and "originally performed by" uploads share the exact title
  // but are not the recording the playlist asked for. Their markers live in
  // brackets, which normalization strips, so inspect the raw title.
  const rawTitle = String(track.title || "").toLowerCase();
  if (/(^|\s|\W)(karaoke|instrumental|originally performed|backing business)(\W|$)/.test(rawTitle)) return 0;
  let titleScore;
  if (gotTitle === wantedTitle) titleScore = 1;
  else if (gotTitle.includes(wantedTitle) || wantedTitle.includes(gotTitle)) titleScore = 0.85;
  else {
    const wanted = wantedTitle.split(" ");
    const got = gotTitle.split(" ");
    const overlap = wanted.filter((word) => got.includes(word)).length;
    titleScore = overlap / Math.max(wanted.length, got.length);
  }
  const wantedArtists = splitArtists(reference.artist);
  const gotArtists = splitArtists(
    [track.artist && track.artist.name ? track.artist.name : ""]
      .concat((track.secondary_artists || []).map((artist) => artist.name || ""))
      .join(","),
  );
  let artistScore = 0.5;
  if (wantedArtists.length > 0 && gotArtists.length > 0) {
    artistScore = 0;
    for (const wanted of wantedArtists) {
      for (const got of gotArtists) {
        if (artistMatches(wanted, got)) {
          artistScore = 1;
          break;
        }
      }
      if (artistScore === 1) break;
    }
  }
  let durationDelta = null;
  let durationScore = 0.6;
  if (reference.duration_ms != null && track.duration_seconds != null) {
    durationDelta = Math.abs(reference.duration_ms / 1000 - track.duration_seconds);
    durationScore = durationDelta <= 3 ? 1 : durationDelta <= 15 ? 0.7 : 0.4;
  }
  // A shared title alone is not evidence: "Babydoll" exists by more than one
  // artist. Without artist corroboration only an exact title with a matching
  // runtime counts, so the importer never swaps in a different song.
  // Likewise, a shared artist with a merely similar title ("STORM II" vs
  // "ARAE II") is a different song: only an exact or contained title passes.
  if (titleScore < 0.8) return 0;
  if (artistScore === 0 && !(titleScore === 1 && durationDelta != null && durationDelta <= 3)) {
    return 0;
  }
  return 0.55 * titleScore + 0.30 * artistScore + 0.15 * durationScore;
}

const trackLookupCache = new Map();

async function lookupTrack(query) {
  const key = query.toLowerCase();
  if (trackLookupCache.has(key)) return trackLookupCache.get(key);
  const params = new URLSearchParams({ page: "1", page_size: "50", search: query });
  const body = await importJson(`/api/music/tracks/?${params.toString()}`);
  const candidates = Array.isArray(body.results) ? body.results.map(tapSedaTrack) : [];
  trackLookupCache.set(key, candidates);
  return candidates;
}

async function resolveImportedTrack(reference) {
  const artists = splitArtists(reference.artist);
  const combined = [reference.title, artists[0] || ""].join(" ").trim();
  const queries = [combined];
  const bare = String(reference.title || "").trim();
  if (bare && !queries.includes(bare)) queries.push(bare);
  for (const query of queries) {
    if (!query) continue;
    let candidates;
    try {
      candidates = await lookupTrack(query);
    } catch (error) {
      if (process.env.IMPORT_DEBUG) {
        console.log(`search failed for "${query}": ${error instanceof Error ? error.message : error}`);
      }
      continue;
    }
    let best = null;
    for (const track of candidates) {
      const score = matchScore(reference, track);
      if (score < 0.55) continue;
      if (!best || score > best.score) best = { score, track };
    }
    if (best) {
      if (process.env.IMPORT_DEBUG) {
        console.log(`match ${reference.title} / ${reference.artist} -> ${best.track.title} / ${best.track.artist.name} (${best.score.toFixed(3)})`);
      }
      return best.track;
    }
  }
  return null;
}

async function acquireImportedTrack(reference) {
  const artists = splitArtists(reference.artist);
  const combined = [reference.title, artists[0] || ""].join(" ").trim();
  const queries = [];
  if (combined) queries.push(combined);
  const bare = String(reference.title || "").trim();
  if (bare && !queries.includes(bare)) queries.push(bare);

  for (const query of queries) {
    const cleaned = providerQuery(query);
    if (!cleaned) continue;
    // iTunes answers more playlist rows than Deezer in practice; ask it first,
    // keep Deezer as a second opinion, and stop calling a provider that keeps
    // failing instead of paying its retry cost on every row.
    const providers = [
      () =>
        providerJson(
          `https://itunes.apple.com/search?term=${encodeURIComponent(cleaned)}&limit=8&entity=song`,
          "https://music.apple.com/",
        ).then(itunesTracks),
    ];
    if (Date.now() >= deezerCooldownUntil) {
      providers.push(async () => {
        try {
          const tracks = await providerJson(
            `https://api.deezer.com/search?q=${encodeURIComponent(cleaned)}&limit=8`,
            "https://www.deezer.com/",
          ).then(deezerTracks);
          deezerFailures = 0;
          return tracks;
        } catch (error) {
          deezerFailures += 1;
          if (deezerFailures >= 2) deezerCooldownUntil = Date.now() + 10 * 60 * 1000;
          throw error;
        }
      });
    }
    let best = null;
    for (const provider of providers) {
      let candidates = [];
      try {
        candidates = await provider();
      } catch (error) {
        if (process.env.IMPORT_DEBUG) {
          console.log(`provider failed for "${cleaned}": ${error instanceof Error ? error.message : error}`);
        }
        candidates = [];
      }
      for (const track of candidates) {
        const score = matchScore(reference, track);
        if (score < MATCH_THRESHOLD) continue;
        if (!best || score > best.score) best = { score, track };
      }
      if (best) break;
    }
    if (best) {
      if (process.env.IMPORT_DEBUG) {
        console.log(`external lookup ${reference.title} / ${reference.artist} -> ${best.track.title} / ${best.track.artist.name} (${best.score.toFixed(3)})`);
      }
      return best.track;
    }
  }
  if (process.env.IMPORT_DEBUG) {
    console.log(`external lookup ${reference.title} / ${reference.artist} -> no match`);
  }
  return null;
}

async function importPlaylist({ name, refs, limit }) {
  const all = refs;
  const list = limit > 0 ? all.slice(0, limit) : all;
  const matches = new Array(list.length).fill(null);
  let searchCursor = 0;
  const lanes = Array.from(
    { length: Math.min(IMPORT_SEARCH_LANES, Math.max(1, list.length)) },
    async () => {
      for (;;) {
        const index = searchCursor;
        searchCursor += 1;
        if (index >= list.length) return;
        try {
          matches[index] = await resolveImportedTrack(list[index]);
        } catch {
          matches[index] = null;
        }
      }
    },
  );
  await Promise.all(lanes);
  // Rows the catalogue could not place go to the preview providers in the same
  // small-lane pattern, so a long import waits for the slowest lane, not for
  // every row in turn.
  const acquired = new Array(list.length).fill(null);
  let acquireIndex = 0;
  const acquireTasks = Array.from(
    { length: Math.min(3, Math.max(1, list.length)) },
    async () => {
      for (;;) {
        const index = acquireIndex;
        acquireIndex += 1;
        if (index >= list.length) return;
        if (matches[index]) continue;
        try {
          acquired[index] = await acquireImportedTrack(list[index]);
        } catch {
          acquired[index] = null;
        }
      }
    },
  );
  await Promise.all(acquireTasks);
  const tracks = [];
  const unmatched = [];
  const seen = new Set();
  for (let index = 0; index < list.length; index += 1) {
    const track = matches[index] || acquired[index];
    if (track && !seen.has(track.id)) {
      seen.add(track.id);
      tracks.push(track);
    } else if (!track) {
      unmatched.push(list[index]);
    }
  }
  return { name, tracks, unmatched, total: all.length };
}

/**
 * SoundCloud sets are server-rendered with `window.__sc_hydration`, a JSON array
 * whose `playlist` entry carries every track. oEmbed alone only names the set,
 * so parsing hydration is what makes a real import possible without an API key.
 */
function parseSoundcloudPage(page) {
  const script = page.match(
    /<script[^>]*>\s*window\.__sc_hydration\s*=\s*(\[[\s\S]*?\]);?\s*<\/script>/i,
  );
  if (!script) return null;
  let hydration;
  try {
    hydration = JSON.parse(script[1]);
  } catch {
    return null;
  }
  if (!Array.isArray(hydration)) return null;
  const pick = (kind) =>
    hydration.find((entry) => entry && entry.hydratable === kind && entry.data);
  const entity = pick("playlist") || pick("sound");
  if (!entity) return null;
  const data = entity.data;
  const rows = Array.isArray(data.tracks) ? data.tracks : [data];
  const refs = [];
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const title = String(item.title || "").trim();
    if (!title) continue;
    const user =
      item.user && item.user.username
        ? item.user.username
        : data.user && data.user.username
          ? data.user.username
          : "";
    refs.push({
      title,
      artist: String(user || ""),
      duration_ms: typeof item.duration === "number" ? item.duration : null,
    });
  }
  const name = String(data.title || data.name || "").trim() || "Imported playlist";
  return { name, refs };
}

async function soundcloudPlaylistRefs(input) {
  const trimmed = String(input || "").trim();
  const candidate = trimmed.split("?")[0].replace(/\/+$/, "");
  const url = /^https?:\/\//i.test(candidate)
    ? candidate
    : `https://soundcloud.com${candidate.startsWith("/") ? candidate : `/${candidate}`}`;
  let response;
  try {
    response = await enqueue(() =>
      fetchWithTimeout(url, {
        method: "GET",
        headers: {
          "User-Agent": userAgent,
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
          Referer: "https://soundcloud.com/",
        },
      }),
    );
  } catch {
    throw new Error("SoundCloud could not be reached from this network. Try again, or import a Spotify link.");
  }
  if (!response.ok) throw new Error(`SoundCloud returned HTTP ${response.status}.`);
  const parsed = parseSoundcloudPage(await response.text());
  if (!parsed) {
    throw new Error("SoundCloud did not expose this set's track list. It may be private or region-locked.");
  }
  return parsed;
}

app.get("/spotify/import", async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return jsonError(res, 400, "A Spotify playlist URL is required.");
  try {
    const { name, refs } = await spotifyPlaylistRefs(url);
    const limit = Number(req.query.limit) || 0;
    const { tracks, unmatched, total } = await importPlaylist({ name, refs, limit });
    return res.json({ name, source_url: url, tracks, unmatched, total, source: "spotify" });
  } catch (error) {
    return jsonError(res, 502, error instanceof Error ? error.message : "Spotify import failed.");
  }
});

app.get("/soundcloud/import", async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return jsonError(res, 400, "A SoundCloud playlist URL is required.");
  try {
    const { name, refs } = await soundcloudPlaylistRefs(url);
    const limit = Number(req.query.limit) || 0;
    const { tracks, unmatched, total } = await importPlaylist({ name, refs, limit });
    return res.json({ name, source_url: url, tracks, unmatched, total, source: "soundcloud" });
  } catch (error) {
    return jsonError(res, 502, error instanceof Error ? error.message : "SoundCloud import failed.");
  }
});

app.get("/api/*", proxy);
app.head("/api/*", proxy);

if (require.main === module) {
  app.listen(port, () => console.log(`tapseda-player proxy listening on http://localhost:${port}`));
}

module.exports = { app, parseSoundcloudPage, soundcloudPlaylistRefs, matchScore, splitArtists };
