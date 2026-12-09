import { invoke } from "@tauri-apps/api/core";
import { tr } from "./i18n";
import { searchFreeProviders } from "./providers";
import type {
  Artist,
  Category,
  ImportJob,
  Page,
  PlaylistImport,
  PublicPlaylist,
  PublicPlaylistDetail,
  Remixer,
  Track,
  TrackListResponse,
} from "../types";

export type DataErrorKind = "config" | "network" | "cors" | "status" | "parse" | "tauri";

export class DataError extends Error {
  readonly kind: DataErrorKind;

  constructor(kind: DataErrorKind, message: string) {
    super(message);
    this.name = "DataError";
    this.kind = kind;
  }
}

const CORS_MESSAGE = tr(
  "The TapSeda catalogue is not available in the browser build. You can still discover preview tracks through iTunes and full tracks through Audius.",
  "کاتالوگ TapSeda در نسخه‌ی مرورگر در دسترس نیست. همچنان می‌توانید آهنگ‌های پیش‌نمایش را از طریق iTunes و آهنگ‌های کامل را از طریق Audius کشف کنید.",
);
const TAPSEDA_WEB_BASE = "https://tapseda.com";

const unknownArtist: Artist = {
  id: 0,
  name: "Unknown artist",
  farsi_name: null,
  slug: "unknown",
  is_verified: false,
  image_thumbnail_url: null,
  image_medium_url: null,
  image_large_url: null,
};

type RawTrack = Partial<Track>;

/** Keep the web response identical to the Rust scraper's Track shape. */
function normalizeTrack(raw: RawTrack): Track {
  const coverUrl =
    raw.cover_url ||
    (raw.cover_medium_key ? `${TAPSEDA_WEB_BASE}/img/${raw.cover_medium_key}` : null);
  return {
    id: Number(raw.id) || 0,
    title: String(raw.title ?? ""),
    farsi_title: raw.farsi_title ?? null,
    slug: String(raw.slug ?? ""),
    duration: raw.duration == null ? null : Number(raw.duration),
    duration_seconds: raw.duration_seconds == null ? null : Number(raw.duration_seconds),
    reactor_energy: raw.reactor_energy ?? null,
    reactor_bands: raw.reactor_bands ?? null,
    artist: raw.artist ?? unknownArtist,
    secondary_artists: Array.isArray(raw.secondary_artists) ? raw.secondary_artists : [],
    remixer: raw.remixer ?? null,
    audio_key: String(raw.audio_key ?? ""),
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
    audio_url: raw.audio_url ?? null,
    cover_url: coverUrl,
    cover_thumbnail_url: raw.cover_thumbnail_url ?? null,
    cover_medium_url: raw.cover_medium_url ?? null,
    cover_large_url: raw.cover_large_url ?? null,
    cover_is_fallback: raw.cover_is_fallback ?? null,
    play_url:
      raw.play_url ||
      `${TAPSEDA_WEB_BASE}/api/music/tracks/${raw.slug ?? ""}/play/`,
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

function playableTracks(tracks: Track[]): Track[] {
  const filtered = tracks.filter(
    (track) => track.is_active && (!track.listen_access || track.listen_access === "ok"),
  );
  return filtered.length === 0 && tracks.length > 0 ? tracks : filtered;
}

function normalizeList(body: TrackListResponse): TrackListResponse {
  return { ...body, results: playableTracks(body.results.map((track) => normalizeTrack(track))) };
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function apiBase(): string {
  const configured = import.meta.env.VITE_API_BASE?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const localDev =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  if (localDev) return "/api";
  throw new DataError("cors", CORS_MESSAGE);
}

async function invokeTauri<T>(
  command: string,
  args: Record<string, unknown> = {},
  timeoutMs?: number,
): Promise<T> {
  const run = invoke<T>(command, args).catch((error) => {
    throw new DataError("tauri", error instanceof Error ? error.message : String(error));
  });
  if (!timeoutMs) return run;
  // A native call that never returns used to leave the player stuck on
  // "loading" with no error. Bound it so the caller can retry or tell the user.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new DataError("network", tr("The request timed out.", "مهلت درخواست تمام شد.")));
    }, timeoutMs);
  });
  try {
    return await Promise.race([run, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
    // Swallow a late rejection from the losing branch.
    void run.catch(() => undefined);
  }
}

/** Identical GETs in flight at the same time share one network request. */
const inflightGets = new Map<string, Promise<unknown>>();

async function webFetch<T>(path: string, base = apiBase()): Promise<T> {
  const url = `${base}${path}`;
  const existing = inflightGets.get(url);
  if (existing) return existing as Promise<T>;

  const run = (async (): Promise<T> => {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json" },
        mode: "cors",
      });
    } catch {
      throw new DataError("cors", CORS_MESSAGE);
    }
    if (!response.ok) {
      if (response.status === 502 || response.status === 503 || response.status === 403) {
        throw new DataError(
          "status",
          tr(
            "The proxy could not reach the upstream service (403/429/503). Check its headers and CF_CLEARANCE.",
            "پروکسی نتوانست به سرویس بالادستی وصل شود (403/429/503). هدرها و CF_CLEARANCE را بررسی کن.",
          ),
        );
      }
      throw new DataError("status", tr(`Request failed (${response.status}).`, `درخواست ناموفق بود (${response.status}).`));
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new DataError("parse", tr("The API returned a response that could not be parsed.", "پاسخ سرویس قابل خواندن نبود."));
    }
  })();

  inflightGets.set(url, run);
  try {
    return await run;
  } finally {
    inflightGets.delete(url);
  }
}

function serviceBase(): string {
  return apiBase().replace(/\/api$/, "");
}

export async function searchTracks(query: string): Promise<Track[]> {
  const trimmed = query.trim();
  if (isTauriRuntime()) {
    return await invokeTauri<Track[]>("search_tracks", { query: trimmed });
  }
  // TapSeda ignores `q`; the supported search parameter is `search`.
  const params = new URLSearchParams({ page: "1", search: trimmed });
  return normalizeList(
    await webFetch<TrackListResponse>(`/music/tracks/?${params.toString()}`),
  ).results;
}

export async function getHotTracks(): Promise<Track[]> {
  if (isTauriRuntime()) {
    return await invokeTauri<Track[]>("get_hot_tracks");
  }
  try {
    const body = await webFetch<{ results: { track: RawTrack }[] }>("/showcase/hottest-tracks/");
    return playableTracks(body.results.map((item) => normalizeTrack(item.track)));
  } catch {
    const body = await webFetch<TrackListResponse>("/music/tracks/?page=1&ordering=-play_count");
    return [...normalizeList(body).results]
      .sort((a, b) => b.play_count - a.play_count)
      .slice(0, 20);
  }
}

export async function getTrack(slug: string): Promise<Track> {
  if (isTauriRuntime()) {
    return await invokeTauri<Track>("get_track", { slug });
  }
  return normalizeTrack(await webFetch<RawTrack>(`/music/tracks/${encodeURIComponent(slug)}/`));
}

export async function getStreamUrl(slug: string): Promise<string> {
  if (isTauriRuntime()) {
    // The native resolver has its own 25 s request timeout plus a pacing wait;
    // timing the bridge out sooner would cancel slow-but-working tracks and
    // look exactly like "sometimes a song won't play".
    return await invokeTauri<string>("get_stream_url", { slug }, 35_000);
  }
  // Media elements may play cross-origin audio without CORS; do not fetch() it as a blob.
  return `${apiBase()}/music/tracks/${encodeURIComponent(slug)}/play/`;
}

export async function browseTracks(
  page: number,
  pageSize: number,
  ordering: string,
): Promise<TrackListResponse> {
  if (isTauriRuntime()) {
    return await invokeTauri<TrackListResponse>("browse_tracks", {
      page,
      pageSize,
      ordering,
    });
  }
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    ordering,
  });
  return normalizeList(await webFetch<TrackListResponse>(`/music/tracks/?${params.toString()}`));
}

export async function getCategories(): Promise<Category[]> {
  if (isTauriRuntime()) return await invokeTauri<Category[]>("get_categories");
  return await webFetch<Category[]>("/music/categories/");
}

export async function getArtists(page = 1): Promise<Page<Artist>> {
  if (isTauriRuntime()) return await invokeTauri<Page<Artist>>("get_artists", { page });
  return await webFetch<Page<Artist>>(`/music/artists/?page=${page}&page_size=50`);
}

export async function getArtistTracks(slug: string, page = 1): Promise<TrackListResponse> {
  if (isTauriRuntime()) {
    return await invokeTauri<TrackListResponse>("get_artist_tracks", { slug, page });
  }
  return normalizeList(
    await webFetch<TrackListResponse>(
      `/music/artists/${encodeURIComponent(slug)}/tracks/?page=${page}&page_size=50`,
    ),
  );
}

export async function getCategoryArtists(slug: string, page = 1): Promise<Page<Artist>> {
  if (isTauriRuntime()) {
    return await invokeTauri<Page<Artist>>("get_category_artists", { slug, page });
  }
  return await webFetch<Page<Artist>>(
    `/music/categories/${encodeURIComponent(slug)}/artists/?page=${page}&page_size=50`,
  );
}

export async function getTrendingArtists(): Promise<Artist[]> {
  if (isTauriRuntime()) return await invokeTauri<Artist[]>("get_trending_artists");
  const body = await webFetch<{ results: { artist: Artist }[] }>("/showcase/trending-artists/");
  return body.results.map((item) => item.artist);
}

/* -------------------------------------------------------------------------
 * Public TapSeda sections: curated playlists and the remix (`/mix`) hub.
 * The upstream API only allows requests from tapseda.com origins, so the
 * native builds go through the `api_get` Rust command.
 * ---------------------------------------------------------------------- */

async function publicApi<T>(path: string): Promise<T> {
  if (isTauriRuntime()) return await invokeTauri<T>("api_get", { path });
  return await webFetch<T>(path);
}

/** Curated playlists from tapseda.com/playlist. */
export async function getPublicPlaylists(page = 1, pageSize = 24): Promise<Page<PublicPlaylist>> {
  return await publicApi<Page<PublicPlaylist>>(
    `playlists/playlists/public/?page=${page}&page_size=${pageSize}`,
  );
}

interface RawPublicPlaylistDetail {
  count: number;
  next: string | null;
  previous: string | null;
  results: PublicPlaylist & { items?: { id: number; added_at: string | null; track: Track }[] };
}

/** One curated playlist with a page of its tracks. */
export async function getPublicPlaylist(slug: string, page = 1, pageSize = 50): Promise<PublicPlaylistDetail> {
  const body = await publicApi<RawPublicPlaylistDetail>(
    `playlists/playlists/by-slug/${encodeURIComponent(slug)}/?page=${page}&page_size=${pageSize}`,
  );
  const raw = body.results;
  const items = (raw.items ?? []).map((item) => ({
    id: item.id,
    added_at: item.added_at ?? null,
    track: normalizeTrack(item.track),
  }));
  const playlist: PublicPlaylist = {
    id: raw.id,
    name: raw.name,
    farsi_name: raw.farsi_name ?? null,
    slug: raw.slug,
    description: raw.description ?? "",
    cover_url: raw.cover_url ?? null,
    cover_thumbnail_url: raw.cover_thumbnail_url ?? null,
    cover_medium_url: raw.cover_medium_url ?? null,
    cover_large_url: raw.cover_large_url ?? null,
    items_count: raw.items_count ?? body.count ?? items.length,
    created_at: raw.created_at ?? null,
  };
  return { playlist, items, count: body.count, next: body.next };
}

/** DJs and remixers from tapseda.com/mix. */
export async function getRemixers(page = 1, category?: string, pageSize = 40): Promise<Page<Remixer>> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (category) params.set("category", category);
  return await publicApi<Page<Remixer>>(`mix/remixers/?${params.toString()}`);
}

/**
 * A remixer's catalogue. The dedicated `mix/remixers/<slug>/tracks/` endpoint
 * needs a session, so the public track search is filtered by `remixer` instead.
 */
export async function getRemixTracks(name: string, page = 1, pageSize = 50): Promise<TrackListResponse> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize), search: name });
  const body = await publicApi<TrackListResponse>(`music/tracks/?${params.toString()}`);
  const wanted = name.trim().toLowerCase();
  const results = body.results
    .map((track) => normalizeTrack(track))
    .filter((track) => {
      const remixer = track.remixer;
      if (!remixer) return false;
      return (
        String(remixer.slug ?? "").toLowerCase() === wanted ||
        String(remixer.name ?? "").toLowerCase() === wanted
      );
    });
  return { count: results.length, next: null, previous: null, results: playableTracks(results) };
}

/** Artist hits for the search page. */
export async function searchArtists(query: string): Promise<Artist[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const body = await publicApi<Page<Artist>>(
    `music/artists/?search=${encodeURIComponent(trimmed)}&page=1&page_size=12`,
  );
  return body.results ?? [];
}

/**
 * "More like this": tracks by the same artist, then tracks sharing a tag.
 * Everything already in the queue is filtered out by the caller.
 */
export async function getRelatedTracks(track: Track, limit = 12): Promise<Track[]> {
  const seen = new Set<number>([track.id]);
  const picked: Track[] = [];
  const push = (candidates: Track[]) => {
    for (const candidate of candidates) {
      if (picked.length >= limit) return;
      if (seen.has(candidate.id)) continue;
      if (!candidate.is_active) continue;
      seen.add(candidate.id);
      picked.push(candidate);
    }
  };
  const terms = [track.artist?.name, ...(track.tags ?? []).slice(0, 2).map((tag) => tag.name)]
    .filter((term): term is string => Boolean(term && term.trim()))
    .slice(0, 2);
  for (const term of terms) {
    if (picked.length >= limit) break;
    try {
      const body = await publicApi<TrackListResponse>(
        `music/tracks/?search=${encodeURIComponent(term)}&page=1&page_size=25`,
      );
      push(playableTracks(body.results.map((item) => normalizeTrack(item))));
    } catch {
      // A missing suggestion source must never break playback.
    }
  }
  return picked;
}

export async function searchExternal(query: string): Promise<Track[]> {
  if (isTauriRuntime()) {
    return await invokeTauri<Track[]>("search_external", { query });
  }
  // Browser builds do not use the backend proxy: ask the free providers directly.
  return await searchFreeProviders(query);
}

export async function searchAll(query: string): Promise<{ tapseda: Track[]; free: Track[] }> {
  // The two providers are independent; running them in sequence doubled the
  // time between typing and seeing results.
  const [tapseda, free] = await Promise.all([
    searchTracks(query).catch((): Track[] => []),
    searchExternal(query).catch((): Track[] => []),
  ]);
  return { tapseda, free };
}

export type ImportProvider = "spotify" | "soundcloud";

/**
 * Import a public playlist from Spotify or SoundCloud. The transport is
 * provider-agnostic; matching and acquisition live in the backend.
 */
export async function importPlaylist(
  url: string,
  provider: ImportProvider,
  limit?: number | null,
): Promise<PlaylistImport> {
  const requestUrl = url.trim();
  if (!requestUrl) throw new Error(tr("A playlist URL is required.", "لینک پلی‌لیست لازم است."));
  if (isTauriRuntime()) {
    const command = provider === "soundcloud" ? "import_soundcloud_playlist" : "import_spotify_playlist";
    return await invokeTauri<PlaylistImport>(command, { url: requestUrl, limit: limit ?? null });
  }
  const params = new URLSearchParams({ url: requestUrl });
  if (limit) params.set("limit", String(limit));
  const path = provider === "soundcloud" ? "/soundcloud/import" : "/spotify/import";
  return await webFetch<PlaylistImport>(`${path}?${params.toString()}`, serviceBase());
}

async function webJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${serviceBase()}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
      mode: "cors",
    });
  } catch {
    throw new DataError("cors", CORS_MESSAGE);
  }
  if (!response.ok) {
    throw new DataError("status", tr(`Request failed (${response.status}).`, `درخواست ناموفق بود (${response.status}).`));
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new DataError("parse", tr("The API returned a response that could not be parsed.", "پاسخ سرویس قابل خواندن نبود."));
  }
}

/**
 * Create a playlist-import job on the backend and return its live state.
 * Jobs run on the local proxy (web) or in the Rust import pipeline (Tauri).
 */
export async function startImportJob(
  url: string,
  provider: ImportProvider,
  limit?: number | null,
  track?: number | null,
): Promise<ImportJob> {
  const trimmed = url.trim();
  if (!trimmed) throw new Error(tr("A playlist URL is required.", "لینک پلی‌لیست لازم است."));
  if (isTauriRuntime()) {
    const id = await invokeTauri<string>("start_import_job", {
      url: trimmed,
      provider,
      limit: limit ?? null,
      track: track ?? null,
    });
    return await getImportJob(id);
  }
  return await webJson<ImportJob>(
    "/import/jobs",
    { method: "POST", body: JSON.stringify({ url: trimmed, provider, limit: limit ?? null, track: track ?? null }) },
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Wait for a job to finish, reporting every state change on the way. Polling
 * works for both transports: the Rust pipeline keeps jobs in memory and the
 * proxy exposes GET /import/jobs/:id.
 */
export async function awaitImportJob(
  jobId: string,
  onUpdate?: (job: ImportJob) => void,
  timeoutMs = 15 * 60 * 1000,
  signal?: AbortSignal,
): Promise<ImportJob> {
  const startedAt = Date.now();
  for (;;) {
    // Leaving the screen must stop the 700 ms poll instead of hammering the
    // bridge for up to fifteen minutes.
    if (signal?.aborted) throw new DOMException("Import cancelled.", "AbortError");
    const job = await getImportJob(jobId).catch(() => null);
    if (job) {
      onUpdate?.(job);
      if (job.status === "done" || job.status === "failed") return job;
    }
    if (Date.now() - startedAt > timeoutMs) {
      throw new DataError("network", tr("The playlist import is taking too long. Try again.", "وارد کردن پلی‌لیست بیش از حد طول کشید. دوباره تلاش کن."));
    }
    await delay(700);
  }
}

export async function getImportJob(jobId: string): Promise<ImportJob> {
  if (isTauriRuntime()) {
    return await invokeTauri<ImportJob>("get_import_job", { jobId });
  }
  return await webJson<ImportJob>(`/import/jobs/${encodeURIComponent(jobId)}`);
}

function emptyImportJob(): ImportJob {
  return {
    id: "",
    status: "queued",
    phase: "queued",
    progress: { done: 0, total: 0 },
    result: null,
    error: null,
  };
}

/**
 * Follow an import job. The web build reads the backend SSE stream; the native
 * build polls the managed job state so progress shows up without a second
 * transport.
 */
export async function watchImportJob(
  jobId: string,
  onUpdate: (job: ImportJob) => void,
  signal?: AbortSignal,
): Promise<{ stop: () => void }> {
  if (isTauriRuntime()) {
    const timer = setInterval(async () => {
      const job = await getImportJob(jobId).catch(() => null);
      if (job) onUpdate(job);
      if (job && (job.status === "done" || job.status === "failed")) clearInterval(timer);
    }, 700);
    return {
      stop: () => {
        clearInterval(timer);
      },
    };
  }
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal) {
    if (signal.aborted) return { stop: () => undefined };
    signal.addEventListener("abort", abort, { once: true });
  }
  const readStream = async () => {
    const response = await fetch(`${serviceBase()}/import/jobs/${encodeURIComponent(jobId)}/progress`, {
      headers: { Accept: "text/event-stream" },
      signal: controller.signal,
      mode: "cors",
    });
    if (!response.ok) throw new DataError("status", tr(`Request failed (${response.status}).`, `درخواست ناموفق بود (${response.status}).`));
    const reader = response.body?.getReader();
    if (!reader) throw new DataError("parse", tr("The import stream could not be read.", "جریان داده‌ی وارد کردن خوانده نشد."));
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const block of events) {
        const lines = block.split("\n");
        const eventName = lines.map((line) => (line.startsWith("event: ") ? line.slice(7) : "")).find(Boolean) ?? "state";
        const dataLine = lines.map((line) => (line.startsWith("data: ") ? line.slice(7) : "")).find(Boolean);
        if (!dataLine) continue;
        let payload: Partial<ImportJob> | null = null;
        try {
          payload = JSON.parse(dataLine) as Partial<ImportJob>;
        } catch {
          continue;
        }
        if (eventName === "state" && payload) {
          const merged: ImportJob = { ...emptyImportJob(), ...payload, id: payload.id ?? jobId };
          onUpdate(merged);
        }
      }
    }
  };
  void readStream().catch(() => undefined);
  return {
    stop: () => {
      controller.abort();
      signal?.removeEventListener("abort", abort);
    },
  };
}

/**
 * Retry a single playlist row that the backend could not place. Returns the
 * acquired track, or null when the row still cannot be confirmed.
 */
export async function retryImportedTrack(
  provider: ImportProvider,
  url: string,
  index: number,
): Promise<{ track: Track | null; error: string | null }> {
  const trimmed = url.trim();
  const body = await webJson<{ track: Track | null; error: string | null }>("/import/track", {
    method: "POST",
    body: JSON.stringify({ provider, url: trimmed, index }),
  });
  return { track: body.track, error: body.error };
}
