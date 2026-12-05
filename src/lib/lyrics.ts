import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "./dataClient";
import type { Track } from "../types";
import { trackDuration } from "../types";

/**
 * Lyrics retrieval, matching, parsing and caching.
 *
 * Source: LRCLIB (https://lrclib.net), a free and open lyrics database that
 * exposes both synced (LRC) and plain lyrics without an API key. Its terms
 * allow non-commercial client use as long as requests identify the app, which
 * the native `lyrics_lookup` command does with a SirW user agent.
 *
 * The library is deliberately playback-agnostic: it only knows about tracks and
 * returns timestamps. The player remains the single audio engine; the lyrics
 * view derives the active line from `usePlayerTime()` and seeks through the
 * existing `seek()`.
 */

export interface LyricLine {
  /** Start time in seconds. Always ascending. */
  time: number;
  text: string;
}

export type LyricsStatus = "idle" | "loading" | "synced" | "plain" | "instrumental" | "missing" | "error";

export interface LyricsDoc {
  status: LyricsStatus;
  lines: LyricLine[];
  plain: string;
  source: string;
  matchedTitle: string;
  matchedArtist: string;
  /** True when the returned lyrics are time-synced (LRC). */
  synced: boolean;
  /** Cached-at timestamp, used for eviction only. */
  cachedAt: number;
}

interface LrclibRecord {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const CACHE_PREFIX = "sirw-lyrics-v1:";
const CACHE_LIMIT = 120;
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const SOURCE = "LRCLIB";

const memory = new Map<string, LyricsDoc>();
const inflight = new Map<string, Promise<LyricsDoc>>();

function readCache(key: string): LyricsDoc | null {
  const inMemory = memory.get(key);
  if (inMemory) return inMemory;
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LyricsDoc;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.lines)) return null;
    if (Date.now() - (parsed.cachedAt ?? 0) > CACHE_TTL_MS) {
      window.localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    memory.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(key: string, doc: LyricsDoc): void {
  memory.set(key, doc);
  try {
    window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(doc));
    pruneCache();
  } catch {
    // Storage may be full or disabled; the in-memory copy still works.
  }
}

function pruneCache(): void {
  try {
    const entries: { key: string; at: number }[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key?.startsWith(CACHE_PREFIX)) continue;
      try {
        const parsed = JSON.parse(window.localStorage.getItem(key) ?? "{}") as { cachedAt?: number };
        entries.push({ key, at: parsed.cachedAt ?? 0 });
      } catch {
        entries.push({ key, at: 0 });
      }
    }
    if (entries.length <= CACHE_LIMIT) return;
    entries
      .sort((a, b) => a.at - b.at)
      .slice(0, entries.length - CACHE_LIMIT)
      .forEach((entry) => window.localStorage.removeItem(entry.key));
  } catch {
    // Nothing to prune.
  }
}

/** Stable per-track cache key. Includes the artist so re-titled tracks don't collide. */
export function lyricsCacheKey(track: Track): string {
  return `${track.slug || track.id}|${track.artist?.name ?? ""}|${track.title}`.toLowerCase();
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const fa = PERSIAN_DIGITS.indexOf(digit);
    if (fa >= 0) return String(fa);
    return String(ARABIC_DIGITS.indexOf(digit));
  });
}

/** Lowercase, strip punctuation/feature credits and unify Persian/Arabic letters. */
export function normalizeName(value: string): string {
  return normalizeDigits(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[أإآ]/g, "ا")
    .replace(/\b(feat|ft|featuring|with)\b\.?.*$/i, "")
    .replace(/\((?:feat|ft|featuring|with|prod|remix|version|official|lyrics)[^)]*\)/gi, "")
    .replace(/\[(?:feat|ft|featuring|with|prod|remix|version|official|lyrics)[^\]]*\]/gi, "")
    .replace(/\b(remix|remaster(?:ed)?|version|official|audio|lyrics|visualizer|prod\.? by .*)\b/gi, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokens(value: string): string[] {
  return normalizeName(value).split(" ").filter(Boolean);
}

function overlapScore(a: string, b: string): number {
  const left = tokens(a);
  const right = tokens(b);
  if (left.length === 0 || right.length === 0) return 0;
  const setRight = new Set(right);
  const shared = left.filter((token) => setRight.has(token)).length;
  return shared / Math.max(left.length, right.length);
}

/** 0..1 — how confidently a candidate title matches the requested title. */
function titleMatch(candidate: string, title: string): number {
  const normalizedCandidate = normalizeName(candidate);
  const normalizedTitle = normalizeName(title);
  if (!normalizedCandidate || !normalizedTitle) return 0;
  if (normalizedCandidate === normalizedTitle) return 1;
  // Longer catalogue titles such as "Song [Song, 2017]" or "Song (Remix)"
  // should still match "Song" exactly once the extras are ignored.
  const meaningful =
    normalizedTitle.split(" ").length >= 2 || normalizedTitle.length >= 8;
  if (meaningful && ` ${normalizedCandidate} `.includes(` ${normalizedTitle} `)) return 0.95;
  if (meaningful && ` ${normalizedTitle} `.includes(` ${normalizedCandidate} `)) return 0.9;
  return overlapScore(candidate, title);
}

/** 0..1 — how confidently a candidate is the same song. */
function matchScore(record: LrclibRecord, title: string, artist: string, duration: number): number {
  const titleScore = titleMatch(record.trackName ?? "", title);
  const artistScore = Math.max(
    overlapScore(record.artistName ?? "", artist),
    normalizeName(record.artistName ?? "") === normalizeName(artist) ? 1 : 0,
  );
  const recordDuration = record.duration ?? 0;
  const durationScore =
    duration > 0 && recordDuration > 0 ? Math.max(0, 1 - Math.abs(recordDuration - duration) / 12) : 0.5;
  return titleScore * 0.62 + artistScore * 0.28 + durationScore * 0.1;
}

/** Parse an LRC document into sorted, timestamped lines. */
export function parseLrc(raw: string): LyricLine[] {
  if (!raw) return [];
  const lines: LyricLine[] = [];
  const stamp = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  for (const sourceLine of raw.split(/\r?\n/)) {
    stamp.lastIndex = 0;
    const times: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = stamp.exec(sourceLine))) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
      times.push(minutes * 60 + seconds + fraction);
    }
    if (times.length === 0) continue;
    // Drop enhanced/word-level timestamps and metadata tags from the text.
    const text = sourceLine
      .replace(stamp, "")
      .replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, "")
      .trim();
    for (const time of times) lines.push({ time, text });
  }
  lines.sort((a, b) => a.time - b.time);
  // Collapse empty instrumental gaps that only repeat the previous text.
  const cleaned: LyricLine[] = [];
  for (const line of lines) {
    const previous = cleaned[cleaned.length - 1];
    if (previous && previous.time === line.time && previous.text === line.text) continue;
    cleaned.push(line);
  }
  return cleaned;
}

/** Active line index for a playback position, or -1 before the first line. */
export function activeLineIndex(lines: LyricLine[], seconds: number): number {
  if (lines.length === 0) return -1;
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].time <= seconds + 0.12) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}

/** True for text that should render right-to-left (Persian/Arabic/Hebrew). */
export function isRtlText(value: string): boolean {
  return /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(value);
}

function toDoc(record: LrclibRecord): LyricsDoc {
  const syncedRaw = record.syncedLyrics?.trim() ?? "";
  const plainRaw = record.plainLyrics?.trim() ?? "";
  const syncedLines = parseLrc(syncedRaw);
  const base = {
    source: SOURCE,
    matchedTitle: record.trackName ?? "",
    matchedArtist: record.artistName ?? "",
    cachedAt: Date.now(),
  };
  if (record.instrumental && syncedLines.length === 0) {
    return { ...base, status: "instrumental", lines: [], plain: "", synced: false };
  }
  if (syncedLines.length > 0) {
    return { ...base, status: "synced", lines: syncedLines, plain: plainRaw || syncedLines.map((line) => line.text).join("\n"), synced: true };
  }
  if (plainRaw) {
    const lines = plainRaw
      .split(/\r?\n/)
      .map((text) => text.trim())
      .filter(Boolean)
      .map((text) => ({ time: -1, text }));
    return { ...base, status: "plain", lines, plain: plainRaw, synced: false };
  }
  return { ...base, status: "missing", lines: [], plain: "", synced: false };
}

async function request(title: string, artist: string, duration: number): Promise<LrclibRecord[]> {
  const seconds = Math.max(0, Math.round(duration));
  if (isTauriRuntime()) {
    const result = await invoke<LrclibRecord[]>("lyrics_lookup", { title, artist, duration: seconds });
    return Array.isArray(result) ? result : [];
  }
  const url = new URL("https://lrclib.net/api/search");
  url.searchParams.set("track_name", title.trim());
  if (artist.trim()) url.searchParams.set("artist_name", artist.trim());
  if (seconds > 0) url.searchParams.set("duration", String(seconds));
  const response = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`LRCLIB responded ${response.status}`);
  const result = (await response.json()) as unknown;
  return Array.isArray(result) ? (result as LrclibRecord[]) : [];
}

function pickBest(records: LrclibRecord[], title: string, artist: string, duration: number): LrclibRecord | null {
  let best: { record: LrclibRecord; score: number } | null = null;
  for (const record of records) {
    if (!record) continue;
    // A record must match the title closely enough before it can win; the same
    // artist often has many similar titles, and attaching the wrong lyrics is
    // worse than showing "no lyrics".
    const exactTitle = normalizeName(record.trackName ?? "") === normalizeName(title);
    if (!exactTitle && titleMatch(record.trackName ?? "", title) < 0.6) continue;
    const score = matchScore(record, title, artist, duration);
    if (!best || score > best.score) best = { record, score };
  }
  return best && best.score >= 0.55 ? best.record : null;
}

async function lookup(track: Track): Promise<LyricsDoc> {
  const duration = trackDuration(track);
  const titleVariants = [track.title, track.farsi_title ?? ""].map((value) => value.trim()).filter(Boolean);
  const artistNames = [track.artist?.name ?? "", ...(track.secondary_artists ?? []).map((artist) => artist.name)]
    .map((value) => value.trim())
    .filter(Boolean);
  const primaryArtist = artistNames[0] ?? "";

  const attempts: { title: string; artist: string }[] = [];
  for (const title of titleVariants) {
    attempts.push({ title, artist: primaryArtist });
  }
  for (const title of titleVariants) {
    attempts.push({ title, artist: artistNames.join(" ") });
  }
  for (const title of titleVariants) {
    attempts.push({ title, artist: "" });
  }

  let sawRecords = false;
  let lastError: unknown = null;
  for (const attempt of attempts) {
    try {
      const records = await request(attempt.title, attempt.artist, duration);
      if (records.length === 0) continue;
      sawRecords = true;
      const best = pickBest(records, attempt.title, attempt.artist || primaryArtist, duration);
      if (best) return toDoc(best);
    } catch (cause) {
      lastError = cause;
    }
  }
  if (lastError && !sawRecords) throw lastError;
  return {
    status: "missing",
    lines: [],
    plain: "",
    source: SOURCE,
    matchedTitle: "",
    matchedArtist: "",
    synced: false,
    cachedAt: Date.now(),
  };
}

/** Load lyrics for a track, deduping concurrent requests and caching results. */
export function loadLyrics(track: Track, options: { force?: boolean } = {}): Promise<LyricsDoc> {
  const key = lyricsCacheKey(track);
  if (!options.force) {
    const cached = readCache(key);
    if (cached) return Promise.resolve(cached);
  }
  const existing = inflight.get(key);
  if (existing) return existing;

  const run = lookup(track)
    .then((doc) => {
      // Do not cache transient network errors; a retry should hit the network again.
      writeCache(key, doc);
      return doc;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, run);
  return run;
}

export function clearLyricsCache(): void {
  memory.clear();
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(CACHE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Ignore storage errors.
  }
}
