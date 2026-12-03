/**
 * Generates review/demo-playlists.js from the public TapSeda catalogue.
 *
 * The review build seeds two playlists so the library, playlist and player
 * screens are never empty. Tracks are real catalogue rows: real titles,
 * artists, cover keys and play URLs, so artwork renders and playback works
 * against the same backend the production web build uses.
 *
 *   node scripts/build-review-demo.mjs
 */
import { writeFile } from "node:fs/promises";

const BASE = "https://tapseda.com";
const ENDPOINT = `${BASE}/api/music/tracks/?ordering=-play_count&page_size=12`;

const mapArtist = (artist) =>
  artist
    ? {
        id: artist.id,
        name: artist.name,
        slug: artist.slug,
        farsi_name: artist.farsi_name ?? null,
        is_verified: Boolean(artist.is_verified),
        image_thumbnail_url: artist.image_thumbnail_url ?? null,
        image_medium_url: artist.image_medium_url ?? null,
        image_large_url: artist.image_large_url ?? null,
      }
    : { id: 0, name: "Unknown artist", slug: "unknown" };

const mapTrack = (raw) => ({
  id: raw.id,
  title: raw.title,
  farsi_title: raw.farsi_title ?? null,
  slug: raw.slug,
  duration: raw.duration ?? null,
  duration_seconds: raw.duration_seconds ?? null,
  reactor_energy: raw.reactor_energy ?? null,
  reactor_bands: raw.reactor_bands ?? null,
  artist: mapArtist(raw.artist),
  secondary_artists: Array.isArray(raw.secondary_artists) ? raw.secondary_artists : [],
  remixer: null,
  audio_key: raw.audio_key ?? "",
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
  cover_url: raw.cover_medium_key ? `${BASE}/img/${raw.cover_medium_key}` : null,
  cover_thumbnail_url: raw.cover_thumbnail_url ?? null,
  cover_medium_url: raw.cover_medium_url ?? null,
  cover_large_url: raw.cover_large_url ?? null,
  cover_is_fallback: raw.cover_is_fallback ?? null,
  play_url: `${BASE}/api/music/tracks/${raw.slug}/play/`,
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
});

const response = await fetch(ENDPOINT);
if (!response.ok) throw new Error(`Catalogue returned HTTP ${response.status}`);
const body = await response.json();
const list = Array.isArray(body) ? body : body.results || [];
if (list.length < 8) throw new Error(`Catalogue returned only ${list.length} tracks`);

const tracks = list.map(mapTrack);
const now = Date.now();
const playlists = [
  {
    id: "review-late-night",
    name: "Late night drive",
    created_at: now - 86_400_000,
    updated_at: now,
    tracks: tracks.slice(0, 6),
  },
  {
    id: "review-focus",
    name: "Focus session",
    created_at: now - 3_600_000,
    updated_at: now,
    tracks: tracks.slice(6, 12),
  },
];

const source = `/* Demo playlists for the review build. Generated from the public TapSeda
 * catalogue by scripts/build-review-demo.mjs. Re-run that script to refresh. */
(function () {
  try {
    var key = "tapseda-player-playlists";
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, JSON.stringify(${JSON.stringify(playlists, null, 2)}));
  } catch (error) {
    /* storage blocked (private mode): the app shows its own empty states */
  }
})();
`;

await writeFile(new URL("../review/demo-playlists.js", import.meta.url), source, "utf8");
console.log(`demo-playlists.js: ${playlists.length} playlists, ${tracks.length} tracks`);
for (const track of tracks) console.log(`  ${track.title} - ${track.artist.name}`);
