import type { Track } from "../types";

/** TapSeda marks restricted rows with a non-"ok" listen_access value. */
export function isTrackPlayable(track: Pick<Track, "is_active" | "listen_access">): boolean {
  return track.is_active && (!track.listen_access || track.listen_access === "ok");
}

/** Clamp a lyric/seek target, returning null for unusable timestamps. */
export function clampSeek(seconds: number, duration: number): number | null {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const limit = Number.isFinite(duration) && duration > 0 ? duration : null;
  if (limit === null) return seconds;
  return Math.min(seconds, limit);
}
