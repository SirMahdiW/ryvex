/** Field names mirror the live TapSeda JSON exactly (snake_case). */
import { localized, num, tr } from "./lib/i18n";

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

export interface Tag {
  id: number;
  name: string;
  slug: string;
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
  tags: Tag[];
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
  source: string;
  external_id: string | null;
  stream_url: string | null;
  external_url: string | null;
  is_preview: boolean;
}

export interface TrackListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Track[];
}

export interface Category {
  id: number;
  name: string;
  farsi_name: string | null;
  slug: string;
  description: string;
  artist_count: number;
}

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface SpotifyRef {
  title: string;
  artist: string;
  duration_ms: number | null;
  index?: number;
}

export interface PlaylistImport {
  name: string;
  source_url: string;
  tracks: Track[];
  unmatched: SpotifyRef[];
  total: number;
  source?: string;
  cover_url?: string | null;
  creator?: string | null;
}

export interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
  created_at: number;
}

/** A curated playlist published by TapSeda (the `/playlist` site section). */
export interface PublicPlaylist {
  id: number;
  name: string;
  farsi_name: string | null;
  slug: string;
  description: string;
  cover_url: string | null;
  cover_thumbnail_url: string | null;
  cover_medium_url: string | null;
  cover_large_url: string | null;
  items_count: number;
  created_at: string | null;
}

export interface PublicPlaylistItem {
  id: number;
  added_at: string | null;
  track: Track;
}

export interface PublicPlaylistDetail {
  playlist: PublicPlaylist;
  items: PublicPlaylistItem[];
  count: number;
  next: string | null;
}

/** A DJ / remixer from the `/mix` site section. */
export interface Remixer {
  id: number;
  name: string;
  farsi_name: string | null;
  slug: string;
  artist_slug: string | null;
  is_verified: boolean;
  track_count: number;
  cover: {
    thumbnail: string | null;
    medium: string | null;
    large: string | null;
    placeholder: string | null;
    is_portrait: boolean;
  } | null;
}

/** Every destination in the app. */
export type View =
  | "home"
  | "search"
  | "browse"
  | "library"
  | "playlists"
  | "playlist"
  | "publicPlaylists"
  | "publicPlaylist"
  | "mixes"
  | "mixer"
  | "favorites"
  | "downloads"
  | "categories"
  | "category"
  | "artist"
  | "album"
  | "profile"
  | "settings"
  | "equalizer"
  | "premium"
  | "notifications"
  | "queue"
  | "history"
  | "nowplaying"
  | "lyrics";

export interface Route {
  view: View;
  param?: string;
}

export type BrowseFilter = { kind: "all" } | { kind: "category" | "artist"; slug: string };

export interface ImportState {
  loading: boolean;
  url: string;
  result: PlaylistImport | null;
  error: string | null;
  jobId: string | null;
  /** Playlist created by the last successful import, for retry recovery. */
  playlistId: string | null;
  phase: ImportPhase;
  progress: ImportProgress;
}

/** Live state of a running playlist-import job. */
export interface ImportJob {
  id: string;
  status: ImportJobStatus;
  phase: ImportPhase;
  progress: ImportProgress;
  result: PlaylistImport | null;
  error: string | null;
}

export type ImportPhase =
  | "queued"
  | "resolving"
  | "matching"
  | "acquiring"
  | "done"
  | "failed";

export type ImportJobStatus = "queued" | "running" | "done" | "failed";

export interface ImportProgress {
  done: number;
  total: number;
}

export interface AppData {
  route: Route;
  view: View;
  navigate: (view: View, param?: string) => void;
  canBack: boolean;
  canForward: boolean;
  back: () => void;
  forward: () => void;
  hotTracks: Track[];
  results: Track[];
  freeResults: Track[];
  query: string;
  loading: boolean;
  error: string | null;
  isSearch: boolean;
  categories: Category[];
  trends: Artist[];
  browseTracks: Track[];
  browseArtists: Artist[];
  browsePage: number;
  browseCount: number;
  browseOrder: string;
  browseFilter: BrowseFilter;
  localTracks: Track[];
  playlists: Playlist[];
  activePlaylistId: string | null;
  importing: ImportState;
  search: (query: string) => void;
  refresh: () => void;
  goHome: () => void;
  openBrowse: (filter?: BrowseFilter) => void;
  loadMoreBrowse: () => void;
  setBrowseOrder: (ordering: string) => void;
  openLibrary: () => void;
  openPlaylist: (id: string) => void;
  openArtist: (slug: string) => void;
  openAlbum: (slug: string) => void;
  openCategory: (slug: string) => void;
  addLocalTracks: (tracks: Track[]) => void;
  removeLocalTrack: (trackId: number) => void;
  savePlaylist: (name: string, tracks: Track[]) => void;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  removeFromPlaylist: (id: string, trackId: number) => void;
  setImportUrl: (url: string) => void;
  runImport: (url?: string) => void;
  /** Append a track recovered by a row retry to the imported playlist. */
  addImportedTrack: (track: Track) => void;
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

export function formatLongTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return tr("0 min", "۰ دقیقه");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours > 0) return tr(`${hours} hr ${minutes} min`, `${num(hours)} ساعت ${num(minutes)} دقیقه`);
  return tr(`${minutes} min`, `${num(minutes)} دقیقه`);
}

/** Track title in the interface language, falling back to the other one. */
export function trackTitle(track: Pick<Track, "title" | "farsi_title">): string {
  return localized(track.title, track.farsi_title);
}

export function artistName(track: Track): string {
  const names = [track.artist, ...track.secondary_artists].map((artist) =>
    localized(artist.name, artist.farsi_name),
  );
  return names.filter(Boolean).join(", ");
}

export function artistImage(artist: Artist, size: "thumbnail" | "medium" | "large" = "medium"): string | null {
  const bySize = {
    thumbnail: artist.image_thumbnail_url,
    medium: artist.image_medium_url,
    large: artist.image_large_url,
  };
  return bySize[size] ?? null;
}

export function albumKey(track: Track): string {
  const date = track.release_date ?? track.release_date_shamsi ?? "unknown";
  return `${track.artist.slug}:${date}`;
}

export function albumTitle(track: Track): string {
  if (track.release_date_shamsi) {
    return tr(`Released ${track.release_date_shamsi}`, `انتشار ${track.release_date_shamsi}`);
  }
  if (track.release_date) {
    return tr(`Released ${track.release_date}`, `انتشار ${track.release_date}`);
  }
  return tr("Single collection", "مجموعه تک‌آهنگ");
}

/**
 * Apollo Station is a music-discovery companion, not a data source: its public
 * site exposes no track API (robots.txt disallows /api/ and /api/* return 404).
 */
export const APOLLO_STATION_URL = "https://apollostation.app/";
