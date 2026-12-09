# RYVEX Zero-Cost Architecture

## Overview

RYVEX ships as a static site on GitHub Pages. There is no paid backend, no paid API, and no mandatory server in production. The browser talks directly to free music providers.

## Browser-First Design

- The web build sets `VITE_API_BASE=""`. No proxy URL is required.
- Provider search runs in the browser via `fetch` with CORS.
- Playback uses HTML5 audio with provider preview URLs.
- Offline storage uses IndexedDB (`sirw-music`).

## Providers

### Web (browser-compatible)
- **iTunes Search**: CORS enabled, no key. Returns ~30-second preview URLs. Tracks are marked `is_preview: true`.
- **Audius**: CORS enabled, no key for reads. Returns full-length streams. Tracks are marked `is_preview: false`.

### Native/Tauri only
- **Deezer**: No CORS header. Search works only through the native/Tauri layer. The web build silently drops Deezer results.
- **TapSeda catalogue**: Requires the server/proxy. Unavailable on web; shown as a graceful error.

## CORS Limitations

- Deezer search is blocked by the browser CORS policy. No proxy is used in production.
- Jamendo has inconsistent CORS and requires a client_id; not integrated.

## Preview vs Full Track

- iTunes tracks are ~30-second samples. The UI labels them "30s" and `is_preview: true`.
- Audius tracks are full-length. They are not labeled as previews.
- Never present a preview as a full-length track.

## Offline Storage

- Database: `sirw-music`, version 2.
- Store `offline-tracks`: audio Blobs keyed by track id.
- Store `offline-meta`: metadata (title, artist, album, artwork, duration, preview flag, download date) keyed by a stable string key.
- Migration: v1 to v2 creates `offline-meta` while preserving `offline-tracks`. Data is not deleted.

## Service Worker

- File: `public/sw.js`, served at `/ryvex/sw.js`.
- Cache name includes the build commit SHA (`ryvex-shell-<sha>`).
- Network-first for `index.html` and navigations.
- Cache-first for versioned static assets.
- Old caches are deleted on activate.
- Failed responses are never cached.

## Why No Paid Backend

- All data comes from free, CORS-enabled providers.
- Static hosting on GitHub Pages is free.
- Offline storage is local (IndexedDB).
- No user accounts or server-side state.

## Adding a New Provider

1. Add a normalizer function (e.g. `fooTracks`) in `src/lib/providers.ts`.
2. Add a `searchFoo` function that fetches and normalizes.
3. Add it to `searchFreeProviders` via `Promise.allSettled`.
4. Mark tracks with the correct `is_preview` flag.
5. Add unit tests in `src/lib/providers.test.ts`.
6. Update this document.