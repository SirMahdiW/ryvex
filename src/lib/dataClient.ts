import { invoke } from "@tauri-apps/api/core";
import type { Track, TrackListResponse } from "../types";

export type DataErrorKind = "config" | "network" | "cors" | "status" | "parse" | "tauri";

export class DataError extends Error {
  readonly kind: DataErrorKind;

  constructor(kind: DataErrorKind, message: string) {
    super(message);
    this.name = "DataError";
    this.kind = kind;
  }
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
  throw new DataError(
    "cors",
    "CORS blocked: TapSeda sends no Access-Control-Allow-Origin. Deploy server/ and set VITE_API_BASE to the proxy URL.",
  );
}

async function invokeTauri<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw new DataError("tauri", error instanceof Error ? error.message : String(error));
  }
}

async function webFetch<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}${path}`, {
      headers: { Accept: "application/json" },
      mode: "cors",
    });
  } catch {
    throw new DataError(
      "cors",
      "CORS blocked — deploy the included proxy (server/) and set VITE_API_BASE, or use the desktop app.",
    );
  }
  if (!response.ok) {
    if (response.status === 502) {
      throw new DataError(
        "status",
        "The proxy could not reach TapSeda (upstream 403/429/503). Check the proxy headers and CF_CLEARANCE.",
      );
    }
    if (response.status === 403 || response.status === 503) {
      throw new DataError(
        "status",
        `Access denied (${response.status}). The API may be bot-protected; use the desktop app.`,
      );
    }
    throw new DataError(
      "status",
      `Request failed (${response.status}). If this is a static host, deploy server/ and set VITE_API_BASE.`,
    );
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new DataError("parse", "The API returned a response that could not be parsed.");
  }
}

export async function searchTracks(query: string): Promise<Track[]> {
  const trimmed = query.trim();
  if (isTauriRuntime()) {
    return await invokeTauri<Track[]>("search_tracks", { query: trimmed });
  }
  const params = new URLSearchParams({ page: "1", q: trimmed });
  const body = await webFetch<TrackListResponse>(`/music/tracks/?${params.toString()}`);
  return body.results;
}

export async function getHotTracks(): Promise<Track[]> {
  if (isTauriRuntime()) {
    return await invokeTauri<Track[]>("get_hot_tracks");
  }
  const body = await webFetch<TrackListResponse>("/music/tracks/?page=1&sort=hot");
  return [...body.results].sort((a, b) => b.play_count - a.play_count).slice(0, 20);
}

export async function getTrack(slug: string): Promise<Track> {
  if (isTauriRuntime()) {
    return await invokeTauri<Track>("get_track", { slug });
  }
  return await webFetch<Track>(`/music/tracks/${encodeURIComponent(slug)}/`);
}

export async function getStreamUrl(slug: string): Promise<string> {
  if (isTauriRuntime()) {
    return await invokeTauri<string>("get_stream_url", { slug });
  }
  // Media elements may play cross-origin audio without CORS; do not fetch() it as a blob.
  return `${apiBase()}/music/tracks/${encodeURIComponent(slug)}/play/`;
}
