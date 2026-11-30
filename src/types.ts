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
}

export interface PlaylistImport {
  name: string;
  source_url: string;
  tracks: Track[];
  unmatched: SpotifyRef[];
  total: number;
}

export interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
  created_at: number;
}

export type Section = "home" | "results" | "browse" | "library";
export type BrowseFilter = { kind: "all" } | { kind: "category" | "artist"; slug: string };

export interface ImportState {
  loading: boolean;
  url: string;
  result: PlaylistImport | null;
  error: string | null;
}

export interface AppData {
  hotTracks: Track[];
  results: Track[];
  freeResults: Track[];
  query: string;
  loading: boolean;
  error: string | null;
  isSearch: boolean;
  canBack: boolean;
  canForward: boolean;
  section: Section;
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
  back: () => void;
  forward: () => void;
  openBrowse: (filter?: BrowseFilter) => void;
  loadMoreBrowse: () => void;
  setBrowseOrder: (ordering: string) => void;
  openLibrary: () => void;
  addLocalTracks: (tracks: Track[]) => void;
  savePlaylist: (name: string, tracks: Track[]) => void;
  openPlaylist: (id: string) => void;
  deletePlaylist: (id: string) => void;
  setImportUrl: (url: string) => void;
  runImport: () => void;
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
