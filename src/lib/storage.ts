import type { Track } from "../types";

/** Small, safe localStorage helpers shared by the user store. */

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked in private mode; the in-memory state still works.
  }
}

/** Track rows are persisted without blob URLs, which die with the page. */
export function portableTrack(track: Track): Track {
  return { ...track, stream_url: null };
}
