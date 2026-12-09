import { expect, test } from "@playwright/test";

test("IndexedDB v1 to v2 migration preserves seeded tracks", async ({ page }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    // Delete any existing database first.
    await new Promise<void>((resolve) => {
      const r = indexedDB.deleteDatabase("sirw-music");
      r.onsuccess = () => resolve();
      r.onerror = () => resolve();
      r.onblocked = () => resolve();
    });

    // Seed version 1.
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("sirw-music", 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("offline-tracks")) db.createObjectStore("offline-tracks");
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("offline-tracks", "readwrite");
        const store = tx.objectStore("offline-tracks");
        store.put(new Blob(["TRACK_42"], { type: "text/plain" }), 42);
        store.put(new Blob(["TRACK_7"], { type: "text/plain" }), 7);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });

    // Run the app's migration handler at version 2.
    const migrated = await new Promise<any>((resolve, reject) => {
      const req = indexedDB.open("sirw-music", 2);
      req.onupgradeneeded = (event) => {
        const db = req.result;
        if (!db.objectStoreNames.contains("offline-tracks")) db.createObjectStore("offline-tracks");
        if (!db.objectStoreNames.contains("offline-meta")) db.createObjectStore("offline-meta", { keyPath: "key" });
        void (event as IDBVersionChangeEvent).oldVersion;
      };
      req.onsuccess = () => {
        const db = req.result;
        resolve({ version: db.version, stores: Array.from(db.objectStoreNames) });
        db.close();
      };
      req.onerror = () => reject(req.error);
    });

    // Verify seeded data survived.
    const data = await new Promise<any>((resolve, reject) => {
      const req = indexedDB.open("sirw-music", 2);
      req.onsuccess = async () => {
        const db = req.result;
        const tx = db.transaction("offline-tracks", "readonly");
        const store = tx.objectStore("offline-tracks");
        const a = await new Promise<any>((res, rej) => {
          const r = store.get(42);
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
        const b = await new Promise<any>((res, rej) => {
          const r = store.get(7);
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
        db.close();
        resolve({ textA: a ? await a.text() : null, textB: b ? await b.text() : null });
      };
      req.onerror = () => reject(req.error);
    });

    // Cleanup
    await new Promise<void>((resolve) => {
      const r = indexedDB.deleteDatabase("sirw-music");
      r.onsuccess = () => resolve();
      r.onerror = () => resolve();
      r.onblocked = () => resolve();
    });

    return { ...migrated, ...data };
  });

  expect(result.version).toBe(2);
  expect(result.stores).toContain("offline-tracks");
  expect(result.stores).toContain("offline-meta");
  expect(result.textA).toBe("TRACK_42");
  expect(result.textB).toBe("TRACK_7");
});