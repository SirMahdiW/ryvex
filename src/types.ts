/** Field names mirror the live TapSeda JSON exactly (snake_case). */
export interface Artist {
  id: number;
  name: string;
  farsi_name: string | null;
  slug: string;
  is_verified: boolean;
  image_thumbnail_url: string | null;
  image_medium_url: string | null;
  image_large_url: string | null;
}

export interface Credit {
  id: number;
  role: string;
  role_display: string | null;
  artist: Artist;
}

export interface Track {
  id: number;
  title: string;
  farsi_title: string | null;
  slug: string;
  duration: number | null;
  duration_seconds: number | null;
  reactor_energy: number | null;
  reactor_bands: number | null;
  artist: Artist;
  secondary_artists: Artist[];
  remixer: Artist | null;
  audio_key: string;
  cover_image_key: string | null;
  cover_thumbnail_key: string | null;
  cover_medium_key: string | null;
  cover_large_key: string | null;
  cover_thumbnail_width: number | null;
  cover_thumbnail_height: number | null;
  cover_medium_width: number | null;
  cover_medium_height: number | null;
  cover_large_width: number | null;
  cover_large_height: number | null;
  audio_url: string | null;
  cover_url: string | null;
  cover_thumbnail_url: string | null;
  cover_medium_url: string | null;
  cover_large_url: string | null;
  cover_is_fallback: boolean | null;
  play_url: string | null;
  tags: string[];
  credits: Credit[];
  play_count: number;
  like_count: number;
  liked_by_me: boolean;
  is_active: boolean;
  release_date: string | null;
  release_date_shamsi: string | null;
  listen_access: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TrackListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Track[];
}

export interface AppData {
  hotTracks: Track[];
  results: Track[];
  query: string;
  loading: boolean;
  error: string | null;
  isSearch: boolean;
  canBack: boolean;
  canForward: boolean;
  search: (query: string) => void;
  refresh: () => void;
  goHome: () => void;
  back: () => void;
  forward: () => void;
}

export function trackCover(track: Track, size: "thumbnail" | "medium" | "large" = "medium"): string | null {
  const bySize = {
    thumbnail: track.cover_thumbnail_url,
    medium: track.cover_medium_url,
    large: track.cover_large_url,
  };
  return bySize[size] ?? track.cover_url ?? null;
}

export function trackDuration(track: Track): number {
  return track.duration_seconds ?? track.duration ?? 0;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function artistName(track: Track): string {
  const names = [track.artist.name, ...track.secondary_artists.map((artist) => artist.name)];
  return names.filter(Boolean).join(", ");
}

/**
 * Apollo Station is a music-discovery companion, not a data source: its public
 * site exposes no track API (robots.txt disallows /api/ and /api/* return 404).
 */
export const APOLLO_STATION_URL = "https://apollostation.app/";
