/**
 * Taste engine: turns listening history and favourites into personal mixes.
 *
 * This ports the "it follows what you like" behaviour of the reference product
 * (Right Now / Your Mix / Discovery) into the local player. Everything is derived
 * from the history the player already keeps, so no backend is required and no
 * listening event is fabricated — affinity only counts seconds that actually
 * elapsed while the track was playing.
 */

import type { Track } from "../types";

export type TasteMixKind = "right-now" | "your-mix" | "discovery" | "favorites";

export interface TasteMix {
  id: string;
  kind: TasteMixKind;
  name: string;
  blurb: string;
  tracks: Track[];
}

export interface TasteHistoryEntry {
  track: Track;
  listenedSeconds?: number;
  completed?: boolean;
  at?: number;
}

export interface TasteInput {
  history: TasteHistoryEntry[];
  favorites: Track[];
  catalogue: Track[];
}

/** Listening time below this is a tap or a failed start; it never shapes taste. */
export const TASTE_MIN_LISTEN_SECONDS = 5;

/** Cap on how many tracks a single taste mix hands back. */
export const TASTE_MAX_MIX_TRACKS = 14;

export interface TasteArtistScore {
  slug: string;
  score: number;
}

function affinitySeconds(entry: TasteHistoryEntry): number {
  const seconds = entry.listenedSeconds ?? (entry.completed ? (entry.track?.duration_seconds ?? 0) : 0);
  const value = Number.isFinite(seconds) ? seconds : 0;
  return value > 0 ? Math.min(value, 120) : 0;
}

/** Artists ordered by weighted listening time, heaviest taste first. */
export function artistAffinity(history: TasteHistoryEntry[]): TasteArtistScore[] {
  const bySlug = new Map<string, number>();
  const entries = [...history].sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  for (const entry of entries) {
    const seconds = affinitySeconds(entry);
    const track = entry.track;
    const slug = track?.artist?.slug ?? (track?.artist ? String(track.artist.id) : "");
    if (seconds < TASTE_MIN_LISTEN_SECONDS) continue;
    bySlug.set(slug, (bySlug.get(slug) ?? 0) + seconds);
  }
  return [...bySlug.entries()]
    .map(([slug, score]) => ({ slug, score }))
    .sort((a, b) => b.score - a.score);
}

function dedupe(tracks: Track[]): Track[] {
  const seen = new Set<number>();
  const out: Track[] = [];
  for (const track of tracks) {
    if (!track || seen.has(track.id)) continue;
    seen.add(track.id);
    out.push(track);
  }
  return out;
}

function tracksForArtists(catalogue: Track[], slugs: string[]): Track[] {
  const wanted = new Set(slugs);
  const found: Track[] = [];
  for (const track of catalogue) {
    const slug = track?.artist?.slug ?? (track?.artist ? String(track.artist.id) : "");
    if (slug && wanted.has(slug)) found.push(track);
  }
  return dedupe(found);
}

function listenedSet(history: TasteHistoryEntry[]): Set<number> {
  const seen = new Set<number>();
  for (const entry of history) {
    const track = entry.track;
    if (track && Number.isFinite(track.id)) seen.add(track.id);
  }
  return seen;
}

/**
 * "Right now" — where the listener's taste is pointing right now: the tracks of
 * the favourite artists plus the most recent real listens.
 */
function buildRightNow(input: TasteInput, top: TasteArtistScore[]): TasteMix | null {
  const seeds = top.slice(0, 2).flatMap(({ slug }) => tracksForArtists(input.catalogue, [slug]));
  const latest = input.history.slice(0, 8).map((entry) => entry.track).filter((t): t is Track => Boolean(t));
  const tracks = dedupe([...seeds, ...latest]).slice(0, TASTE_MAX_MIX_TRACKS);
  if (tracks.length === 0) return null;
  return {
    id: "taste-right-now",
    kind: "right-now",
    name: "",
    blurb: "",
    tracks,
  };
}

/**
 * "Your mix" — favourite-led selection blended with the top artists' catalogue.
 */
function buildYourMix(input: TasteInput, top: TasteArtistScore[]): TasteMix | null {
  const favourites = dedupe(input.favorites);
  const pool = dedupe([
    ...favourites,
    ...top.flatMap(({ slug }) => tracksForArtists(input.catalogue, [slug])),
  ]);
  if (pool.length === 0) return null;
  const inFavourites = new Set(favourites.map((track) => track.id));
  const ordered = [...pool].sort((a, b) => {
    const fa = inFavourites.has(a.id) ? 1 : 0;
    const fb = inFavourites.has(b.id) ? 1 : 0;
    return Number(fb) - Number(fa);
  });
  const picked: Track[] = [];
  const used = new Set<number>();
  while (picked.length < TASTE_MAX_MIX_TRACKS && ordered.length > 0) {
    const track = ordered.find((candidate) => !used.has(candidate.id)) ?? ordered[0];
    if (track) {
      picked.push(track);
      used.add(track.id);
    }
    ordered.splice(ordered.indexOf(track), 1);
  }
  if (picked.length === 0) return null;
  return { id: "taste-your-mix", kind: "your-mix", name: "", blurb: "", tracks: picked };
}

/**
 * "Discovery" — catalogue tracks the listener has not reached yet, popular
 * ones first so the mix always starts from familiar ground and moves outward.
 */
function buildDiscovery(input: TasteInput): TasteMix | null {
  const heard = listenedSet(input.history);
  const candidates = dedupe(input.catalogue.filter((track) => !heard.has(track.id)));
  const sorted = [...candidates].sort((a, b) => (b.play_count ?? 0) - (a.play_count ?? 0));
  const tracks = sorted.slice(0, TASTE_MAX_MIX_TRACKS);
  if (tracks.length === 0) return null;
  return { id: "taste-discovery", kind: "discovery", name: "", blurb: "", tracks };
}

export interface TasteLabels {
  "right-now": { name: string; blurb: string };
  "your-mix": { name: string; blurb: string };
  discovery: { name: string; blurb: string };
  favorites: { name: string; blurb: string };
}

/**
 * Build the personal mix shelf from listening history, favourites and the
 * live catalogue. Empty mixes are dropped, so a quiet library simply yields
 * fewer cards.
 */
export function buildTasteMixes(input: TasteInput, labels: TasteLabels): TasteMix[] {
  const mixes: TasteMix[] = [];
  const top = artistAffinity(input.history)
    .filter((artist) => artist.score >= TASTE_MIN_LISTEN_SECONDS)
    .slice(0, 3);

  const rightNow = buildRightNow(input, top);
  if (rightNow && rightNow.tracks.length > 0) {
    mixes.push({ ...rightNow, name: labels["right-now"].name, blurb: labels["right-now"].blurb });
  }

  const yourMix = buildYourMix(input, top);
  if (yourMix && yourMix.tracks.length > 0) {
    mixes.push({ ...yourMix, name: labels["your-mix"].name, blurb: labels["your-mix"].blurb });
  }

  const discovery = buildDiscovery(input);
  if (discovery) {
    mixes.push({ ...discovery, name: labels.discovery.name, blurb: labels.discovery.blurb });
  }

  const favoriteTracks = dedupe(input.favorites).slice(0, TASTE_MAX_MIX_TRACKS);
  if (favoriteTracks.length > 0) {
    mixes.push({ id: "taste-favorites", kind: "favorites", name: labels.favorites.name, blurb: labels.favorites.blurb, tracks: favoriteTracks });
  }

  return mixes.filter((mix) => mix.tracks.length > 0);
}
