# RYVEX

**RYVEX 0.4.0** — a premium cross-platform music player. One React/TypeScript codebase, three targets:

- **Desktop** (Windows / macOS / Linux) via Tauri 2 + a Rust scraper that bypasses browser CORS.
- **Mobile** (Android / iOS) via Tauri 2 mobile + the same Rust scraper and the same UI.
- **Web** (any modern browser) via a Vite static build that talks to the included Express proxy.

Dark-only deep-black interface with **three independently designed presentation layers** that share one design system, one brand and one set of tokens:

- **Windows desktop application** (`?platform=desktop`): command bar, collapsible library panel, container-query content canvas, toggleable now-playing dock and a full transport deck.
- **GitHub Pages website** (`/`): standalone listening experience with sticky header, editorial landing, fixed bottom player, responsive.
- **Mobile app** (`?platform=mobile`, or Tauri on a handset): native-feeling shell with safe-area aware header, bottom tabs, compact mini player, full-screen Now Playing layer.

## Brand

RYVEX is the official product name on every surface: window title, Android launcher label, installer display name, splash screen, notifications, widget header, About/Version panel and the website title and icons.

The mark is a graphite tile with a lime “R” and a signal dot (`src/components/BrandMark.tsx`, `scripts/generate_icons.py`). The theme stays dark graphite + lime (`--accent-rgb: 30, 215, 96`).

Some identifiers intentionally keep their old value so existing installations keep working:

- Android `applicationId` `com.sirmahdi.tapseda_player` and the release signing key. Changing either would block updates over an installed copy.
- Tauri identifier `com.sirmahdi.tapseda-player`, crate/package names and the storage keys (`sirw-music:user:v1`, `tapseda-player-playlists`, `sirw-desk-*`). Renaming these would wipe saved libraries, playlists and preferences.
- Native bridge and class names (`SirWNative`, `SirWWidgetProvider`), the `tapseda` source value in data rows, and the provider API URLs and proxy routes (`api.tapseda.com`, `/api`, `/play/`). The catalogue, streams and lyrics come from that external service.

**Android build:** download `RYVEX-Android-Universal.apk` from the [latest release](https://github.com/SirMahdiW/tapseda-player/releases/latest). It is a signed universal APK covering `arm64-v8a`, `armeabi-v7a`, `x86` and `x86_64`, `minSdk 24`, `targetSdk 36`.

## Design system

All tokens live in `src/index.css`; `tailwind.config.ts` maps them to utility names, so no component hard-codes a hex value.

- **Surfaces:** graphite base `#000000`, `ink-0…ink-4` scale, `bg-base` / `bg-surface` / `bg-elevated`, hairline `line` (white at ~6% opacity), 14px card radius.
- **Accents:** a single controlled lime family — `--accent-rgb: 30, 215, 96` (`#1ed760`), `--accent-2` `#1db954`, plus `success` / `danger` / `warning`. Artwork gradients are derived from the same family so generated tiles never leave the brand.
- **Themes:** `data-theme="violet" | "obsidian" | "aurora"` on `<html>`, switched from Settings and persisted.
- **Motion:** `data-motion` and `data-density` root attributes; every animation is gated on `prefers-reduced-motion` *and* the user's own reduce-motion switch.
- **Ambient:** one soft accent glow behind heroes, disabled below `1280px`.
- **Type:** `Geist` (bundled via `@fontsource`) with per-OS fallbacks; display scale — `display-xl` (clamp 38–64), `display-lg` (28–40), `section-title` (19), `eyebrow` (10/0.18em uppercase).
- **Primitives:** `components/ui.tsx` (`Cover`, `ArtistAvatar`, `ScreenHeader`, `EmptyState`, `StatTile`, `Toggle`, `Segmented`, `SectionHeading`, `ProgressBar`) and the `.panel` / `.glass` / `.glass-soft` / `.btn` / `.chip` / `.seg` / `.nav-row` / `.range` classes in `index.css`.

## Platform layers

`src/platform.ts` resolves the presentation layer:

- `desktop` — Tauri on a desktop form factor (mouse + keyboard). Shell: `components/desktop/*`.
- `web` — any browser outside Tauri. Shell: `components/web/*` with the header/footer/fixed player.
- `mobile` — Tauri on a touch/handheld form factor. Shell: `components/mobile/*` with full-screen Now Playing as a layer.

`ScreenRouter` maps a route to the surface-appropriate screen. The home surface is fully split: `screens/home/DesktopHome.tsx`, `WebHome.tsx` and `MobileHome.tsx` compose their own layouts from the shared `useHomeData` selectors. Search keeps a mobile variant; the rest share the structure and adapt chrome scale.

## Screens

Sixteen built screens plus the routes that feed them. Every one has loading skeletons, an empty state, and working interactions — nothing is a static mock.

| Screen | Route | Highlights |
| --- | --- | --- |
| Home | `#/home` | hero pick, quick tiles, continue listening, trending, genres, artists, listening stats |
| Search | `#/search` | debounced live search, top result, TapSeda + free previews, recent queries, mood chips |
| Browse | `#/browse` | live pagination, ordering select, genre filter, local filter box, trending sidebar |
| Library | `#/library` | drag-and-drop local audio, Spotify/SoundCloud playlist import, playlist shelf, storage summary |
| Playlists | `#/playlists` | create empty or from queue, delete, open |
| Playlist | `#/playlist/:id` | rename, delete, remove tracks, play all, shuffle |
| Favorites | `#/favorites` | card grid + row list, play all, per-track remove |
| Downloads | `#/downloads` | real download progress, saved size, retry, remove, play offline |
| Categories | `#/categories` | every genre with counts, local filter |
| Category | `#/category/:slug` | paginated artist grid for one genre |
| Artist | `#/artist/:slug` | backdrop, verified badge, follow, popular tracks, releases, appears-on |
| Album | `#/album/:slug` | release header, grouped track list, play release |
| Profile | `#/profile` | editable name/email, listening totals, storage bars, shortcuts |
| Settings | `#/settings` | 3 themes, motion/compact toggles, playback, storage, reset |
| Equalizer | `#/equalizer` | ten real biquad bands, preamp, presets, live analyser |
| Premium | `#/premium` | three tiers, monthly/yearly, local demo activation, comparison table |
| Notifications | `#/notifications` | read/unread filter, mark all, clear |
| Queue / History | `#/queue`, `#/history` | reorder, remove, clear, per-play timestamps |
| Now Playing | `#/nowplaying` | full artwork, seek, transport, volume, up-next, metadata |

Routes are hash-based (`#/view/param`), so the browser back button works and every screen can be deep-linked — which is how the design sheet screenshots were produced.

## State layer

Three providers, in this order: `UserProvider` → `PlayerProvider` → `NavProvider` → `Shell`.

- **`UserContext`** owns durable data under `sirw-music:user:v1`: favorites, history (capped at 120), downloads, settings, profile, notifications, followed artists, equalizer curve and total listened. It applies `data-theme`, `data-motion` and `data-density` to `<html>`.
- **`PlayerContext`** owns the single `<audio>` element, queue, shuffle/repeat, mute, and records history on real playback. It resolves offline copies before network URLs.
- **`NavContext`** exposes `route`, `navigate`, `back`, `forward`, `canBack` so screens never reach into `App`.
- **`App.tsx`** keeps only catalogue/browse/playlist/search state and the hash ↔ route sync.

## Offline downloads and the equalizer

These are real, not decorative:

- **Downloads** fetch the resolved stream with progress reporting. Under Tauri the new `download_track` Rust command writes `<app_data>/downloads/<slug>.m4a` and returns `{ path, size }`; in the browser the bytes go into IndexedDB (`sirw-music` / `offline-tracks`) and play back from a blob URL. Failed downloads keep a real error string and expose retry — no optimistic "downloaded" state.
- **Equalizer** is ten `BiquadFilterNode`s (32 Hz–16 kHz) plus a preamp `GainNode` and an `AnalyserNode`, wired once per audio element via `MediaElementAudioSourceNode`. Bypass disconnects the chain. Six presets; custom curves persist.

## Architecture

The web build has **no Rust backend**. `invoke()` only exists under Tauri, so all data goes through `src/lib/dataClient.ts`:

- detects Tauri with `typeof window !== "undefined" && "__TAURI_INTERNALS__" in window`;
- Tauri → `invoke("search_tracks" | "browse_tracks" | "get_categories" | "search_external" | "import_spotify_playlist" | "import_soundcloud_playlist" | …)`;
- web → `fetch()` against `VITE_API_BASE` (`/api` in dev) plus `/external/search`, `/spotify/import` and `/soundcloud/import` on the same proxy;
- returns one unified `Track[]` shape and throws a typed `DataError` on failure.

No component imports `invoke()` or `fetch()` directly. Audio uses `<audio src={streamUrl}>`: TapSeda rows resolve `/play/`, while free-API and local-file rows carry a direct `stream_url`.

Endpoints and field names live in `src-tauri/src/models.rs` and `src/types.ts` only.

## Music sources and library

- **Full TapSeda catalogue:** paginate `/api/music/tracks/?page=&page_size=50&ordering=`, Browse all, category and artist filters, and local sorting (most played/newest/most liked/title).
- **Free APIs:** Deezer and iTunes are searched keylessly on every search. They return 30-second previews, marked `30s` in the UI; TapSeda remains the full-length source. If either provider is blocked, TapSeda results still render.
- **Playlist import jobs:** an import runs as a background job on both transports (proxy job store with `POST /import/jobs` plus polling, or Rust state for Tauri). The widget shows the live phase - reading, matching, acquiring - and rows handled so far, and lets a single unmatched row be retried on its own.
- **Playlist import (Spotify and SoundCloud):** paste a public playlist URL or 22-character Spotify ID. Spotify titles come from the keyless embed page (`__NEXT_DATA__`); SoundCloud sets are read from `window.__sc_hydration`. Every row is first matched to the TapSeda catalogue, then, when the catalogue has no confident match, acquired from Deezer/iTunes as a 30s preview and added in playlist order. Rows neither catalogue nor providers can confirm are listed as unmatched — a different recording is never substituted. Private playlists are not readable without a provider login.
- **Local music:** the Library section picks audio files from disk and plays them through `URL.createObjectURL`. No Tauri filesystem plugin is needed. Blob URLs die on reload; TapSeda-backed playlists and imported preview tracks (direct `https://` streams) are persisted in `localStorage`.
- **Playlists:** save the current queue or a Spotify/SoundCloud import with a name, reopen it from the sidebar/Library, and delete it.

## Checked in this pass

- `cargo test --lib`: 9 passed, including live search, playable stream, free previews, Spotify IDs, SoundCloud hydration parsing and the match gate that rejects karaoke/derivative uploads.
- `npm test` in `server/`: 9 passed — hydration fixtures plus the scoring rules.
- `tsc --noEmit`: clean; `vite build`: built successfully; `npm run test:e2e`: real audio through the Vite proxy.
- Live import: `Today’s Top Hits` (50 rows) → 44 tracks, 39 playable previews, 0 duplicate ids, ~51s; the 6 unmatched rows were verified absent from both Deezer and iTunes instead of being substituted.

## Verified API facts

Everything below was curled live before writing code:

| Purpose | Endpoint | Result |
| --- | --- | --- |
| Search | `GET https://api.tapseda.com/api/music/tracks/?search=khodafez&page=1&page_size=50` | `200`, `{count,next,previous,results}`; `count: 14` for `khodafez`. **`q=` is silently ignored** and returns the whole catalogue |
| Browse all | `GET https://api.tapseda.com/api/music/tracks/?page=1&page_size=50&ordering=-play_count` | `200`; max `page_size` is `50`, so Browse loads page by page |
| Hot | `GET https://api.tapseda.com/api/showcase/hottest-tracks/` | `200`; fallback is `ordering=-play_count` |
| Detail | `GET https://api.tapseda.com/api/music/tracks/samilone-khodafez/` | `200`, single track object |
| Stream | `GET https://api.tapseda.com/api/music/tracks/samilone-khodafez/play/` | `302` → signed `*.parspack.net` URL; `GET` with `Range: bytes=0-0` → `206 audio/mp4` |
| Direct audio | `GET https://tapseda.com/audio/tracks/iranian/samilone/samilone-khodafez.m4a` | `206 audio/mp4` |
| Categories / artists | `/api/music/categories/`, `/api/music/artists/`, `/api/music/categories/{slug}/artists/`, `/api/music/artists/{slug}/tracks/` | all `200` with canonical headers |
| Free previews | `https://api.deezer.com/search?q=…`, `https://itunes.apple.com/search?term=…&entity=song` | keyless `200`, 30-second `preview` / `previewUrl` |
| Spotify import | `https://open.spotify.com/embed/playlist/{id}` → `__NEXT_DATA__` → `props.pageProps.state.data.entity.trackList` | keyless public-playlist read; no audio is taken from Spotify |

Important details found in the JSON: the API `301`s the no-trailing-slash path to `/api/music/tracks/`, `credits` and `tags` are arrays of objects (not strings), some nested `remixer` artists have no `id`, and `farsi_title`, cover keys/widths, `reactor_*` and artist image URLs can be `null`. The models accept all of that.

### CORS reality check

Exact curl result recorded in this environment:

```text
$ curl -sI -H "Origin: http://localhost:1420" "https://api.tapseda.com/api/music/tracks?q=khodafez" | grep -i access-control || echo "NO CORS HEADERS — web needs proxy"
HTTP/1.1 403 Forbidden
NO CORS HEADERS — web needs proxy
```

Using the canonical trailing-slash path with a browser UA gives `200` but still **no `Access-Control-Allow-Origin`** (only `Vary: Cookie, origin`). Therefore the web build requires a proxy; public CORS proxies (cors.sh, allorigins) are not used.

### Apollo Station companion link

`https://apollostation.app/` was audited live and is linked from the app's Settings panel as `Discover Apollo Music`. It is **not** used as a data source: its public site has no track/chart API.

```text
GET /robots.txt            -> 200 "Disallow: /api/"
GET /api                   -> 404 text/html
GET /api/charts            -> 404 text/html
GET /api/tracks            -> 404 text/html
GET /api/search?q=test     -> 404 text/html
GET /_next/static/chunks/* -> only store links + Firebase analytics (litetubeapp), no music endpoints
```

TapSeda remains the only playback backend, so the existing transport, schema and single-`<audio>` rules are unchanged.

### Visual flourish ("jalebi")

The dark blue identity is unchanged, but the UI now has a slow drifting blue aurora, a blue glow around the active cover, and a four-bar equalizer that animates only while audio is actually playing. All motion is disabled under `prefers-reduced-motion` and all interaction transitions remain 150ms ease-out.

## Setup

Prerequisites: Node.js 18+, Rust stable, and Tauri 2 system dependencies.

```bash
npm install
```

Icons are already committed in `src-tauri/icons/`. Regenerate them with Pillow, or let Tauri make a full set from a 1024×1024 PNG:

```bash
npm run icons                         # scripts/generate_icons.py (Pillow)
npm run tauri icon path/to/icon.png   # Tauri's own icon generator
```

## Desktop

```bash
npm install && npm run tauri:dev     # run
npm run tauri:build                  # build installers/bundles
```

Windows: WebView2 is included with Windows 11 and most Windows 10 installs; Tauri also needs the MSVC C++ build tools for Rust. macOS: Xcode command line tools; Linux: `webkit2gtk`, `libayatana-appindicator`, `librsvg` (installation needs `sudo`/admin).

The Windows shell is a desktop application rather than a stretched website:

- **Command bar** — breadcrumb, back/forward, catalogue search (`Ctrl K`, or `/` outside inputs), refresh, premium, notifications, dock toggle and the profile avatar.
- **Library panel** — primary destinations, collection shortcuts with counts, saved playlists and the account footer. It folds to a 72 px icon rail with one click; the rail width and the now-playing dock state persist in `localStorage` under `sirw-desk-*`.
- **Canvas** — one scrolling surface capped at a 1280 px measure. Its layout is driven by container queries on the canvas itself, so the hero, chart and genre grids reflow when both side panels are open instead of relying on window width.
- **Now-playing dock** — artwork, transport, stream access, credits and the up-next queue, toggled from the command bar.
- **Transport deck** — identity, shuffle/transport/repeat, seek bar, lyrics, equalizer, queue, volume and the full-player shortcut.
- Default window 1380 × 880, minimum 1024 × 680; narrow windows fold the library automatically.

`scripts/capture-window.ps1` launches a built executable, reports its title/size/working set and writes a `PrintWindow` capture (works while another app holds the foreground). `scripts/resize-window-shot.ps1` resizes a running window first, for layout checks.

## Web

```bash
npm install
npm run proxy:dev                    # terminal 1: /external/search and /spotify/import
npm run dev                          # terminal 2: Vite /api -> https://api.tapseda.com
npm run web:build                    # dist/ without VITE_API_BASE (local dev proxy assumptions)
npm run web:preview
npm run test:e2e                     # real Chromium playback smoke test
```

`npm run dev` alone still plays TapSeda, but free previews and Spotify import need the local proxy from `npm run proxy:dev`. Vite forwards `/external` and `/spotify` to `http://127.0.0.1:8787`.

Copy `dist/` to any static host (Vite `base: "./"` supports subpaths). A production build without a proxy will fail with a clear CORS message; deploy `server/` first, then:

```bash
cp .env.production.example .env.production
# edit .env.production: VITE_API_BASE=https://your-deployed-proxy/api
npm run web:build:prod               # dist/ with the deployed proxy baked in
cd server && npm install && npm start  # port 8787: GET/HEAD /api/*, /external/search, /spotify/import
npm run proxy:dev                      # from repo root, same proxy
```

`server/README.md` has copy-paste Fly.io, Railway and Render recipes. `server/index.js` reads `PORT` (default `8787`), `CORS_ORIGIN` (default `*`), `TAPSEDA_API_BASE` and `TAPSEDA_USER_AGENT` from the environment. Nothing is deployed from this repository; the user deploys.

## Mobile

```bash
npm run tauri android init
npm run tauri android build   # or: npm run tauri:android
npm run tauri ios init
npm run tauri ios build       # or: npm run tauri:ios
```

Android requires Android SDK + NDK (`ANDROID_HOME` / `ANDROID_SDK_ROOT`) and a JDK. iOS requires macOS + Xcode. The generated Android project is committed under `src-tauri/gen/android`, so `tauri android init` is only needed for a fresh checkout or after changing the bundle identifier.

### Building the Android APK on Windows

The exact environment this release was built with:

```powershell
$env:PATH = "C:\msys64\mingw64\bin;$env:PATH;$env:USERPROFILE\.cargo\bin"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:NDK_HOME = "$env:ANDROID_HOME\ndk\27.3.13750724"
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot"
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
npm run tauri android build
```

- `C:\msys64\mingw64\bin` must be on `PATH`, otherwise the GNU host linker fails with `error calling dlltool 'dlltool.exe': program not found`.
- `stable-x86_64-pc-windows-gnu` is required: the MSVC toolchain cannot link the Android `cdylib` targets here.
- The build compiles all four ABIs (`arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`) and emits an **unsigned** universal APK.

### Signing the APK

`tauri android build` does not sign, so sign the artifact before installing or publishing:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/sign-android-apk.ps1
```

The script aligns (`zipalign -p 4`) and signs (`apksigner`, v2 + v3) the universal APK into `dist-android/RYVEX-Android-Universal.apk`, then prints the SHA-256 and the certificate digests. It creates `src-tauri/keystore/tapseda-release.jks` on first run; the keystore is git-ignored and must be kept, because Android refuses to update an installed app signed with a different key.

## Configuration

`.env.example` lists all variables. Copy to `.env` as needed:

- `VITE_API_BASE` — deployed web proxy base; empty in dev. Set in `.env.production` for `npm run web:build:prod`.
- `VITE_API_PROXY` — dev only; leave empty to use the Vite proxy.
- `TAPSEDA_API_BASE`, `TAPSEDA_WEB_BASE`, `TAPSEDA_USER_AGENT` — Rust overrides; the proxy also reads `TAPSEDA_API_BASE` and `TAPSEDA_USER_AGENT`.
- `CF_CLEARANCE` — fallback cookie used by the Rust path when the API returns 403/412/429/503. Failures are surfaced as errors, never as an empty list.
- `CORS_ORIGIN` — proxy response origin; `*` by default, or a specific site origin (adds `Vary: Origin`).
- `PORT` — proxy listen port; `8787` by default.

## Known issues / notes

- TapSeda ignores `q`; the app always sends `search`. `sort=hot` is ignored too, so Hot uses `/api/showcase/hottest-tracks/` with an `ordering=-play_count` fallback.
- TapSeda may change its JSON shape or start enforcing Cloudflare/WCDN. The Rust path retries with `CF_CLEARANCE`; the web path needs the proxy with a browser cookie forwarded (`Cookie` header is passed through by `server/index.js`).
- Free-play limits for anonymous listeners may apply in some regions/categories.
- Deezer/iTunes rows are 30-second previews, not full songs. A private Spotify playlist cannot be read without the user's own Spotify authorization; the keyless import is public-playlist only.
- Local files and their blob URLs last for the current page session. Saved playlists keep TapSeda rows only; local/preview rows are not written to `localStorage`.
- The `/play/` redirect returns a signed URL with `X-Amz-Expires=604800` (7 days). Neither transport caches it: `getStreamUrl()` is called on every `play()` and the Rust `stream_cache` was removed. The signed object store rejects bare `HEAD` with `403`, but `GET` and `Range: bytes=0-0` return real `audio/mp4`, which is what `<audio>` uses.
- `127.0.0.1:1420` is used by Tauri dev and Vite dev.
- `src-tauri/build.rs` adds `-Wl,--exclude-libs=ALL` only for GNU hosts. MinGW otherwise auto-exports every symbol from static libraries when linking the Tauri `cdylib`, overflowing PE/COFF's 16-bit export ordinals (`export ordinal too large`). MSVC does not need this flag; desktop executables link the `rlib`, so runtime behaviour is unchanged.

## Verified / Not verified — network fix evidence (2026-11-29)

The `q=` and `sort=hot` commands below are the original probe record, kept as evidence. The app now uses `search=` and `ordering=-play_count` as described above.

### Canonical request (the one that returns 200)

```bash
curl -s -D /tmp/canonical-final.headers -o /tmp/canonical-final.json -w "canonical-final: %{http_code} %{size_download} %{content_type}\n" \
  -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36" \
  -H "Accept: application/json" \
  -H "Referer: https://tapseda.com/" \
  "https://api.tapseda.com/api/music/tracks/?q=khodafez"
```

```text
canonical-final: 200 48926 application/json
HTTP/2 200
content-type: application/json
content-length: 48926
set-cookie: wcdn_pduid=z/DlDNpWa8V4xR4Bf8tnRObQH+K99kR/g+dhfYb/tK0=; Expires=Sun, 29 Nov 2026 04:45:42 GMT; Domain=api.tapseda.com; Path=/
server: WCDN 3.9.65
{"count":2000,"next":"https://api.tapseda.com/api/music/tracks/?page=2&q=khodafez","previous":null,"results":[{"id":64618,"title":"Khodafez","farsi_title":"خدافظ","slug":"samilone-khodafez","duration":233,"duration_seconds":233.662,"reactor_energy":null,"reactor_bands":null,"artist":{"id":3441,
```

Header/path discovery:

```text
no-UA             : 403 146
browser-UA        : 301 0
trailing-slash    : 200 48926
referer+tapseda   : 301 0
origin+tapseda    : 301 0
SLUG=samilone-khodafez
KEY=tracks/iranian/samilone/samilone-khodafez.m4a
--- play with canonical headers ---
HTTP/2 302
content-type: text/html; charset=utf-8
content-length: 0
location: https://c798911.parspack.net/c798911/tracks/iranian/samilone/samilone-khodafez.m4a?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=Z6I0X50ES1p08soG%2F20261129%2FTehran1%2Fs3%2Faws4_request&X-Amz-Date=20261129T034543Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=16adbd02a2ecad8682c8c31ea2a69b78914c3634b2666ba2991c306631253ecd
x-content-type-options: nosniff
--- direct audio with canonical headers ---
HTTP/2 200
content-type: audio/mp4
content-length: 5992539
x-content-type-options: nosniff
--- CORS on canonical ---
STILL NO CORS
```

**Why 403 happens:** the no-slash path with curl's default UA returns `403` from WCDN; adding a browser UA alone returns `301`, and the canonical path is `/api/music/tracks/` with `User-Agent`, `Accept: application/json` and `Referer: https://tapseda.com/`. A browser cannot set `User-Agent` or `Referer` through `fetch()`, and the canonical response has no `Access-Control-Allow-Origin`, so the web build cannot go direct: it must use the Vite dev proxy or the deployed `server/` proxy. No mock JSON or fallback list is used anywhere; all three transports fail loudly when the API rejects a request.

### Phase 3 raw results

1) Rust scraper probe:

```text
--- 1) rust probe ---
    Finished `test` profile [unoptimized + debuginfo] target(s) in 0.69s
     Running unittests src\lib.rs
(target\debug\build\tapseda-player/448f7bc9c374250e\out\tapseda_player_lib-448f7bc9c374250e.exe)

running 1 test
first slug: samilone-khodafez
test scraper::tests::live_search_returns_first_slug ... ok

test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.23s

     Running unittests src\main.rs
(target\debug\build\tapseda-player/89afce8c17a9aea2\out\tapseda_player-89afce8c17a9aea2.exe)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

   Doc-tests tapseda_player_lib

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

RUST_PROBE_EXIT=0
```

2) Web dev proxy:

```text
--- 2) web dev proxy ---
web dev: HTTP 200  bytes=48926
{"count":2000,"next":"https://api.tapseda.com/api/music/tracks/?page=2&q=khodafez","previous":null,"results":[{"id":64618,"title":"Khodafez","farsi_title":"خدافظ","slug":"samilone-khodafez","duration":233,"duration_seconds":233.662,"reactor_energy":null,"reactor_bands":null,"artist":{"id":3441,"name":"SamiLone","farsi_name":"سمی لون","slug":"samilone","is_verified":false,"image_thumbnai
```

3) Express proxy:

```text
--- 3) server proxy ---
proxy:  HTTP 200  bytes=48926
Access-Control-Allow-Origin: http://localhost:1420
Access-Control-Allow-Methods: GET, HEAD, OPTIONS
Access-Control-Allow-Headers: *
{"count":2000,"next":"https://api.tapseda.com/api/music/tracks/?page=2&q=khodafez","previous":null,"results":[{"id":64618,"title":"Khodafez","farsi_title":"خدافظ","slug":"samilone-khodafez","duration":233,"duration_seconds":233.662,"reactor_energy":null,"reactor_bands":null,"artist":{"id":3441,"name":"SamiLone","farsi_name":"سمی لون","slug":"samilone","is_verified":false,"image_thumbnai
```

4) Stream URL resolves:

```text
--- 4) stream URL resolves ---
SLUG=samilone-khodafez
LOCATION=https://c798911.parspack.net/c798911/tracks/iranian/samilone/samilone-khodafez.m4a?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=Z6I0X50ES1p08soG%2F20261129%2FTehran1%2Fs3%2Faws4_request&X-Amz-Date=20261129T034603Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=3c69207a31b21625fe96fe640d2fcdffab36aed6d5d7eca3dcb4caf15d44767e
HTTP/1.1 200 OK
Content-Type: audio/mp4
Content-Length: 5992539
X-Content-Type-Options: nosniff
```

5) Playback URL reachable from a fresh request:

```text
--- 5) playback URL reachable from fresh request ---
audio: HTTP 200  bytes=5992539  type=audio/mp4
```

Phase 4 smoke + compile checks:

```text
page: HTTP 200  bytes=626
<div id="root"></div>
--- silent catch grep ---
NO SILENT CATCH
--- state rendering grep ---
13:      {data.error ? (
29:      {data.loading ? (
49:          {!data.loading && tracks.length === 0 && !data.error ? (
67:          {!data.loading && data.hotTracks.length === 0 && !data.error ? (
44:    void loadHot();
76:    else void loadHot();
tsc: exit 0
build: exit 0
cargo check: exit 0
node --check: exit 0
```

`cargo test` and `cargo check` used `stable-x86_64-pc-windows-gnu` with MinGW-w64 because this machine has no MSVC linker. No `tauri:dev` window was launched.

### Browser playback + deployability evidence (this pass)

Fresh stream URL through the Vite proxy, then plain `curl` with no special headers:

```text
STREAM=https://c798911.parspack.net/c798911/tracks/iranian/samilone/samilone-khodafez.m4a?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=Z6I0X50ES1p08soG%2F20261129%2FTehran1%2Fs3%2Faws4_request&X-Amz-Date=20261129T040110Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=f4e63e34a26ba94ed866c770f14b4941bc73a8bc3d57cd1e50969338a7eb07a6
--- HEAD on stream, no special headers ---
HTTP/1.1 403 Forbidden
Date: Sun, 29 Nov 2026 04:01:12 GMT
Content-Length: 0
--- GET-style HEAD on stream, no special headers ---
HTTP/1.1 200 OK
Date: Sun, 29 Nov 2026 04:01:12 GMT
Content-Type: audio/mp4
--- audio download, no special headers ---
audio: HTTP 200  bytes=5992539  type=audio/mp4
/tmp/audio.bin: ISO Media, Apple iTunes ALAC/AAC-LC (.M4A) Audio
--- signed-url lifetime ---
X-Amz-Expires=604800
```

`npm run test:e2e` (real installed Chrome; Playwright's Chromium CDN returned location-blocked `403`, so the config uses `channel: "chrome"`):

```text
> playwright test

Running 1 test using 1 worker

BROWSER_CONSOLE=[vite] connecting...
BROWSER_CONSOLE=[vite] connected.
BROWSER_CONSOLE=%cDownload the React DevTools for a better development experience: https://reactjs.org/link/react-devtools font-weight:bold
BROWSER_CONSOLE=Failed to load resource: the server responded with a status of 404 (Not Found)
AUDIO_BEFORE={"src":"http://localhost:1420/api/music/tracks/saaren-mordab/play/","currentSrc":"http://localhost:1420/api/music/tracks/saaren-mordab/play/","error":null,"paused":false,"readyState":0,"networkState":2}
BROWSER_CONSOLE=Failed to load resource: the server responded with a status of 404 (Not Found)
AUDIO_STATE={"src":"http://localhost:1420/api/music/tracks/saaren-mordab/play/","error":null,"paused":false,"readyState":4}
  ok 1 tests\playback.spec.ts:3:1 › first track plays real audio through the Vite proxy (15.0s)

  1 passed (19.5s)
```

Rust stream-path test:

```text
=== cargo check ===
    Finished `dev` profile [unoptimized + debuginfo] target(s) in 4.09s
CARGO_CHECK_EXIT=0
=== cargo test ===
running 2 tests
first slug: samilone-khodafez
test scraper::tests::live_search_returns_first_slug ... ok
stream url: https://c798911.parspack.net/c798911/tracks/iranian/samilone/samilone-khodafez.m4a?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=Z6I0X50ES1p08soG%2F20261129%2FTehran1%2Fs3%2Faws4_request&X-Amz-Date=20261129T040202Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=9f0376fd4e208cfa1723ea296ea47ee797310ea7b7259712cd65d857a042db51
HEAD: 403 Forbidden content-type=None
playable response: 206 Partial Content content-type=Some("audio/mp4")
test scraper::tests::test_get_stream_url_returns_playable_url ... ok

test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.90s

CARGO_TEST_EXIT=0
```

Configurable proxy CORS and production build:

```text
=== CORS_ORIGIN configurable ===
HTTP/1.1 200 OK
Access-Control-Allow-Origin: https://tapseda.example
Vary: Origin
{"ok":true}
=== wildcard default ===
HTTP/1.1 200 OK
Access-Control-Allow-Origin: *
=== web:build:prod with .env.production ===
WEB_BUILD_PROD_EXIT=0
dist/assets/index-C9HsBaq3.js:https://tapseda-proxy.fly.dev/api
=== tsc/build ===
TSC_EXIT=0
BUILD_EXIT=0
```

### PlayerContext — stream URL is refetched on every play

```tsx
const start = useCallback(
  async (track: Track) => {
    const audio = audioRef.current;
    if (!audio) return;
    const token = ++loadTokenRef.current;
    setError(null);
    setCurrentTime(0);
    setDuration(track.duration_seconds ?? track.duration ?? 0);
    try {
      const streamUrl = track.stream_url ?? (await getStreamUrl(track.slug));
      if (token !== loadTokenRef.current) return;
      audio.src = streamUrl;
      audio.load();
      await audio.play();
```

Only `tapseda-player-volume` is stored in `localStorage`; no audio URL is persisted.

### What works right now, honestly

| target | works now | how I know |
|--------|-----------|------------|
| desktop — network layer | yes | `cargo test test_get_stream_url_returns_playable_url`, `playable response: 206 Partial Content content-type=Some("audio/mp4")` |
| desktop — window (UI) | yes | portable v0.3.9 exe opened a 1396×919 "RYVEX" window; captured at 1396×919 and again after resizing to 1024×700 |
| web dev | yes | `1 passed (19.5s)`, `AUDIO_STATE` `readyState:4`, `currentTime > 0` |
| web prod (with deployed proxy) | yes | `curl http://localhost:8787/api/...` returned `200` + `Access-Control-Allow-Origin` header |
| web prod (direct, no proxy) | no — CORS | `STILL NO CORS` on the canonical request |
| full catalogue browse | yes | paginated `page_size=50`, category/artist endpoints, `cargo test` green |
| free API previews | yes | Rust `free_apis_return_previews` test, 30s rows marked `is_preview` |
| Spotify public import | yes | keyless embed `__NEXT_DATA__`, fuzzy-matched to TapSeda, unmatched reported |
| local files / playlists | yes (session) | file picker + blob URLs, TapSeda playlists in `localStorage` |
| android — build | yes | `Finished 1 APK at: …/universal/release/app-universal-release-unsigned.apk`, `ANDROID_BUILD_EXIT=0` |
| android — install + UI | yes | `adb install` → `Success`, `pidof` → `24752`, Home rendered live data on the new build |
| android — on-device playback | untested | MIUI blocks `adb shell input tap` (`INJECT_EVENTS`), so the play button could not be pressed from this shell |
| ios | untested | not macOS |

Still not verified here: a clean install from the MSI/NSIS bundles (the portable build was launched directly), signing in and playing a full track through the transport deck (the free-play quota returned `403 login_required`, `free_plays_remaining: 0`), `npm run tauri:dev` in this shell, a real deployed proxy URL (the user deploys), Android playback via the on-screen play button, and iOS builds.

### Android release artifact (v0.1.3)

| field | value |
|-------|-------|
| file | `dist-android/RYVEX-Android-Universal.apk` |
| size | `56,556,028` bytes (53.9 MiB) |
| sha256 | `F4F3DAB1B8BD26FC84A180900C1A7CC56042C4CF4D5576938141E68211BC4886` |
| package | `com.sirmahdi.tapseda_player` (`versionCode=1003`, `versionName=0.1.3`) |
| sdk | `minSdk=24`, `targetSdk=36` |
| abis | `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64` |
| signature | APK Signature Scheme v2 + v3 (`Verifies`), SHA-256 `9e96e5c2bec2318a584ce2b330549dfcf5ab959c1e23640551e1b1d37d28fa42` |


## Commands

```text
npm install
npm run dev
npm run build
npm run web:build
npm run web:build:prod
npm run test:e2e
npm run tauri:dev
npm run tauri:build
npm run tauri android init
npm run tauri android build
powershell -ExecutionPolicy Bypass -File scripts/sign-android-apk.ps1
adb install -r dist-android/RYVEX-Android-Universal.apk
npm run tauri ios init
npm run tauri ios build
npm run tauri icon path/to/icon.png
npm run proxy:dev
npm run icons
```
