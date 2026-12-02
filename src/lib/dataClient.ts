import { invoke } from "@tauri-apps/api/core";
import type {
  Artist,
  Category,
  Page,
  PlaylistImport,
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

const CORS_MESSAGE =
  "Web data needs the proxy. Deploy server/ and set VITE_API_BASE, or run `npm run proxy:dev` + `npm run dev` locally.";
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

async function invokeTauri<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw new DataError("tauri", error instanceof Error ? error.message : String(error));
  }
}

async function webFetch<T>(path: string, base = apiBase()): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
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
        "The proxy could not reach the upstream service (403/429/503). Check its headers and CF_CLEARANCE.",
      );
    }
    throw new DataError("status", `Request failed (${response.status}).`);
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new DataError("parse", "The API returned a response that could not be parsed.");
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
    return await invokeTauri<string>("get_stream_url", { slug });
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

export async function searchExternal(query: string): Promise<Track[]> {
  if (isTauriRuntime()) {
    return await invokeTauri<Track[]>("search_external", { query });
  }
  return await webFetch<Track[]>(
    `/external/search?q=${encodeURIComponent(query)}`,
    serviceBase(),
  );
}

export async function searchAll(query: string): Promise<{ tapseda: Track[]; free: Track[] }> {
  const tapseda = await searchTracks(query);
  let free: Track[] = [];
  try {
    free = await searchExternal(query);
  } catch {
    // Free providers are optional: TapSeda results still render.
  }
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
  if (!requestUrl) throw new Error("A playlist URL is required.");
  if (isTauriRuntime()) {
    const command = provider === "soundcloud" ? "import_soundcloud_playlist" : "import_spotify_playlist";
    return await invokeTauri<PlaylistImport>(command, { url: requestUrl, limit: limit ?? null });
  }
  const params = new URLSearchParams({ url: requestUrl });
  if (limit) params.set("limit", String(limit));
  const path = provider === "soundcloud" ? "/soundcloud/import" : "/spotify/import";
  return await webFetch<PlaylistImport>(`${path}?${params.toString()}`, serviceBase());
}
