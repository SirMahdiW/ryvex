import type { Track } from "../types";
import { tr } from "./i18n";

const DB_NAME = "sirw-music";
const STORE = "offline-tracks";
const META_STORE = "offline-meta";
const VERSION = 2;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DB_NAME, VERSION);
      request.onupgradeneeded = (event) => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: "key" });
        // Versioned migration hook: future schema changes branch on the previous version.
        const oldVersion = (event as IDBVersionChangeEvent).oldVersion;
        void oldVersion;
      };
      request.onsuccess = () => {
        const db = request.result;
        // A "reset local data" deletes this database; release it so the
        // delete is not left blocked behind this connection.
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error("IndexedDB unavailable."));
    });
    // A failed open must not be cached forever.
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ??
          new Error(tr("IndexedDB request failed.", "درخواست پایگاه‌داده‌ی محلی ناموفق بود.")),
      );
  });
}

/** Resolves when the transaction is committed — not merely when the request is. */
function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(
        tx.error ??
          new Error(tr("IndexedDB transaction failed.", "تراکنش پایگاه‌داده‌ی محلی ناموفق بود.")),
      );
    tx.onabort = () =>
      reject(
        tx.error ??
          new Error(tr("IndexedDB transaction aborted.", "تراکنش پایگاه‌داده‌ی محلی لغو شد.")),
      );
  });
}

export async function putOfflineTrack(trackId: number, blob: Blob): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put(blob, trackId);
  await txDone(tx);
}

export async function getOfflineTrack(trackId: number): Promise<Blob | null> {
  const db = await openDb();
  const value = await requestToPromise<Blob | undefined>(db.transaction(STORE, "readonly").objectStore(STORE).get(trackId));
  return value ?? null;
}

export async function deleteOfflineTrack(trackId: number): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(trackId);
  await txDone(tx);
}

export async function listOfflineIds(): Promise<number[]> {
  const db = await openDb();
  const keys = await requestToPromise<IDBValidKey[]>(db.transaction(STORE, "readonly").objectStore(STORE).getAllKeys());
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
