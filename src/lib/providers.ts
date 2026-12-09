import type { Artist, Track } from "../types";

function hashId(source: string, key: string): number {
  let hash = 0x811c9dc5;
  const text = `${source}:${key}`;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return Math.abs(hash % 1000000000);
}

function artistShape(name: string): Artist {
  return {
    id: hashId("artist", name),
    name,
    farsi_name: null,
    slug: name.toLowerCase().replace(/\s+/g, "-") || "unknown",
    is_verified: false,
    image_thumbnail_url: null,
    image_medium_url: null,
    image_large_url: null,
  };
}

export function providerTrack(input: {
  source: string;
  externalId: string | number;
  title: string;
  artistName: string;
  duration: number;
  streamUrl: string;
  externalUrl: string | null;
  coverUrl: string | null;
  isPreview?: boolean;
}): Track {
  const { source, externalId, title, artistName, duration, streamUrl, externalUrl, coverUrl, isPreview = true } = input;
  return {
    id: hashId(source, String(externalId)),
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
    cover_url: coverUrl,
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
    external_url: externalUrl,
    is_preview: isPreview,
  };
}

function jsonString(value: unknown, key: string): string {
  const found = value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
  return typeof found === "string" ? found : "";
}

export function deezerTracks(body: unknown): Track[] {
  const rows = Array.isArray((body as { data?: unknown })?.data) ? (body as { data: unknown[] }).data : [];
  return rows
    .filter((item) => {
      const preview = (item as { preview?: unknown })?.preview;
      return typeof preview === "string" && preview.startsWith("https://");
    })
    .map((item) => {
      const row = item as Record<string, unknown>;
      const artist = row.artist as Record<string, unknown> | undefined;
      const album = row.album as Record<string, unknown> | undefined;
      return providerTrack({
        source: "deezer",
        externalId: (row.id as string | number | undefined) || (row.title as string | undefined) || "unknown",
        title: jsonString(row, "title"),
        artistName: artist && typeof artist.name === "string" ? artist.name : "Unknown artist",
        duration: Number(row.duration) || 0,
        streamUrl: row.preview as string,
        externalUrl: typeof row.link === "string" ? row.link : null,
        coverUrl: album && typeof album.cover_medium === "string" ? album.cover_medium : null,
      });
    });
}

export function itunesTracks(body: unknown): Track[] {
  const rows = Array.isArray((body as { results?: unknown })?.results) ? (body as { results: unknown[] }).results : [];
  return rows
    .filter((item) => {
      const preview = (item as { previewUrl?: unknown })?.previewUrl;
      return typeof preview === "string" && preview.startsWith("https://");
    })
    .map((item) => {
      const row = item as Record<string, unknown>;
      return providerTrack({
        source: "itunes",
        externalId: (row.trackId as string | number) || `${row.trackName}-${row.artistName}`,
        title: jsonString(row, "trackName"),
        artistName: jsonString(row, "artistName") || "Unknown artist",
        duration: Math.round((Number(row.trackTimeMillis) || 0) / 1000),
        streamUrl: row.previewUrl as string,
        externalUrl: typeof row.trackViewUrl === "string" ? row.trackViewUrl : null,
        coverUrl: typeof row.artworkUrl100 === "string" ? row.artworkUrl100 : null,
      });
    });
}

export function audiusTracks(body: unknown): Track[] {
  const rows = Array.isArray((body as { data?: unknown })?.data) ? (body as { data: unknown[] }).data : [];
  return rows
    .filter((item) => {
      const id = (item as { id?: unknown })?.id;
      return typeof id === "string" && id.length > 0;
    })
    .map((item) => {
      const row = item as Record<string, unknown>;
      const user = row.user as Record<string, unknown> | undefined;
      const artwork = row.artwork as Record<string, unknown> | undefined;
      const coverUrl =
        (artwork && typeof artwork["480x480"] === "string" && artwork["480x480"]) ||
        (artwork && typeof artwork["150x150"] === "string" && artwork["150x150"]) ||
        null;
      const id = row.id as string;
      return providerTrack({
        source: "audius",
        externalId: id,
        title: jsonString(row, "title") || "Unknown track",
        artistName: user && typeof user.name === "string" ? user.name : "Unknown artist",
        duration: Number(row.duration) || 0,
        streamUrl: `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=ryvex`,
        externalUrl: typeof row.permalink === "string" ? row.permalink : null,
        coverUrl: typeof coverUrl === "string" ? coverUrl : null,
        isPreview: false,
      });
    });
}

const DEEZER_BASE = "https://api.deezer.com";
const ITUNES_BASE = "https://itunes.apple.com";
const AUDIUS_BASE = "https://discoveryprovider.audius.co";

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { mode: "cors", headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}.`);
  return await response.json();
}

export async function searchDeezer(query: string): Promise<Track[]> {
  const encoded = encodeURIComponent(query);
  const body = await fetchJson(`${DEEZER_BASE}/search?q=${encoded}&limit=10`);
  return deezerTracks(body);
}

export async function searchItunes(query: string): Promise<Track[]> {
  const encoded = encodeURIComponent(query);
  const body = await fetchJson(`${ITUNES_BASE}/search?term=${encoded}&limit=10&entity=song`);
  return itunesTracks(body);
}

export async function searchAudius(query: string): Promise<Track[]> {
  const encoded = encodeURIComponent(query);
  const body = await fetchJson(`${AUDIUS_BASE}/v1/tracks/search?query=${encoded}&app_name=ryvex&limit=10`);
  return audiusTracks(body);
}

/**
 * Direct, browser-side search across the free preview providers. Never throws;
 * providers that fail (CORS, network, rate limit) simply contribute nothing.
 */
export async function searchFreeProviders(query: string): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const settled = await Promise.allSettled([searchDeezer(trimmed), searchItunes(trimmed), searchAudius(trimmed)]);
  return settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}
