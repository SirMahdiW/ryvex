import type { Track } from "../types";

const DB_NAME = "sirw-music";
const STORE = "offline-tracks";
const VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB unavailable."));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

export async function putOfflineTrack(trackId: number, blob: Blob): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  await requestToPromise(tx.objectStore(STORE).put(blob, trackId));
  db.close();
}

export async function getOfflineTrack(trackId: number): Promise<Blob | null> {
  const db = await openDb();
  const value = await requestToPromise<Blob | undefined>(db.transaction(STORE, "readonly").objectStore(STORE).get(trackId));
  db.close();
  return value ?? null;
}

export async function deleteOfflineTrack(trackId: number): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  await requestToPromise(tx.objectStore(STORE).delete(trackId));
  db.close();
}

export async function listOfflineIds(): Promise<number[]> {
  const db = await openDb();
  const keys = await requestToPromise<IDBValidKey[]>(db.transaction(STORE, "readonly").objectStore(STORE).getAllKeys());
  db.close();
  return keys.map(Number);
}

/** Fetch with byte progress, so the Downloads screen shows a real bar. */
export async function fetchBlobWithProgress(
  url: string,
  onProgress: (fraction: number) => void,
): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed with HTTP ${response.status}.`);
  const total = Number(response.headers.get("content-length")) || 0;
  if (!response.body) {
    const blob = await response.blob();
    onProgress(1);
    return blob;
  }
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      if (total > 0) onProgress(Math.min(1, received / total));
    }
  }
  onProgress(1);
  return new Blob(chunks, { type: response.headers.get("content-type") ?? "audio/mp4" });
}

export function trackLabel(track: Track): string {
  return `${track.artist?.name ?? "Unknown"} - ${track.title}`;
}
