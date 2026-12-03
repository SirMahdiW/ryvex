# SirW music — review package

An interactive, self-contained preview of the real SirW music application, built
from the same production bundle that ships to the website, plus a written review
of what works, what is blocked and what is still unfinished.

Built on 3 December 2026 from commit `3482c94` + working tree, application version
**0.1.4** (`versionCode` 1004).

---

## 1. What is in this folder

| File | What it is |
|------|-----------|
| `MUSIC_APP_REVIEW.html` | The preview. Loads the real production bundle and adds a small review toolbar (platform switcher, screen jump, import status, link to this report). |
| `assets/` | The actual Vite production output: `index-BMkgOZw1.js` (378.6 kB), `index-Cd069Zy4.css` (110.1 kB), Geist fonts. No placeholder UI. |
| `demo-playlists.js` | Seeds two playlists (12 real catalogue tracks) so library/playlist/player screens are not empty. Standalone script; production code is untouched. |
| `demo-import.json` | One **real** import recorded from the backend (Today's Top Hits, 50 rows, 50 matched) used only when the import service is not running. |
| `serve.mjs` | Zero-dependency static server + CORS proxy for the TapSeda API + bridge to the import service. |
| `server/` | The import service (`index.js`, `package.json`) that parses Spotify/SoundCloud playlists and matches rows. Run it for live imports; `npm install` once for Express. |
| `screenshots/` | 77 PNGs: every screen on four viewport layers, plus interaction states (playlist, now playing, search results, artist, category, import running, import finished). |
| `REVIEW_REPORT.md` | This document. |

## 2. How to open it

### Recommended: with the local server

```powershell
cd review
node serve.mjs
# open http://localhost:4173/MUSIC_APP_REVIEW.html
```

The server is needed because the public TapSeda API sends no CORS headers. It
forwards `/api/*` to `https://tapseda.com` so catalogue data, artwork and artist
images load exactly as they do in production. It also bridges `/import/*` to the
import service (`server/index.js`, port 8787) when that service is running.

With both running, the toolbar shows **Import: live service** and playlist import
performs a real import. Without the import service it shows **Import: recorded
demo** and the widget replays the recorded real import (labelled `"demo": true`
in the payload and in the toolbar).

To run the import service too:

```powershell
cd server
npm install        # once: express + cors
node index.js      # http://localhost:8787
```

### Plain file open

Double-clicking `MUSIC_APP_REVIEW.html` works and the whole interface renders,
but every data request is blocked by CORS, so screens show their real error or
empty states. This is the app's honest offline behaviour, not a broken preview.

### Toolbar

- **Desktop / Website / Mobile** — switches the presentation layer via
  `?platform=desktop|web|mobile`. This is the same mechanism the real builds use;
  the Tauri apps detect the host at runtime, the website is the `web` layer.
- **Screen jump** — 16 routes, keeps the current platform layer.
- **Import: …** — whether import is live or replaying the recorded run.

Responsive behaviour is inspected by resizing the window: the website layer is
responsive from 390 px (phone) to 1440 px+ (desktop). The mobile layer is the native
app layout and is fixed to touch ergonomics.

## 3. Screens

Every screen reads live data unless stated. "Demo" means it is populated by
`demo-playlists.js` / the recorded import, never by hardcoded fake UI.

| Screen | Route | Content | Data |
|--------|-------|---------|------|
| Home (desktop) | `#/` | editorial featured track, continue list, hot chart, categories | TapSeda API |
| Home (web) | `#/` | landing hero, chart shelf, trending artists, categories | TapSeda API |
| Home (mobile) | `#/` | quick tiles, featured card, carousels | TapSeda API |
| Search | `#/search` | recent searches, live query, results (tracks + artists), empty/no-result states | TapSeda API |
| Browse | `#/browse` | 2,000-track catalogue, sort orders, category filter, pagination | TapSeda API |
| Categories | `#/categories` | all 13 genres with counts and artwork | TapSeda API |
| Category | `#/category/:slug` | one genre, e.g. Iranian | TapSeda API |
| Artist | `#/artist/:slug` | artist hero, verified badge, top tracks | TapSeda API |
| Album | `#/album/:slug` | tracks sharing a release title | TapSeda API |
| Library | `#/library` | saved tracks, import widget, filters, sort | localStorage + API |
| Playlists | `#/playlists` | saved playlists with artwork and counts | localStorage |
| Playlist | `#/playlist/:id` | track list, play all, remove | localStorage |
| Favorites | `#/favorites` | liked tracks, real empty state | localStorage |
| Downloads | `#/downloads` | offline tracks (IndexedDB), real download progress | IndexedDB |
| Queue | `#/queue` | play next / add to queue, clear | app state |
| History | `#/history` | recently played | localStorage |
| Equalizer | `#/equalizer` | 10 bands, presets, gain, pre-amp | WebAudio graph |
| Now Playing | `#/nowplaying` | artwork hero, transport, queue, metadata | player state |
| Settings | `#/settings` | playback, appearance, data, storage | localStorage |
| Premium | `#/premium` | plan comparison, tier cards | static UI |
| Notifications | `#/notifications` | release/news feed | static UI |
| Profile | `#/profile` | listener profile, stats | localStorage |

## 4. Playlist import

The headline feature. Both providers are read without API keys:

- **Spotify** — public embed page (`__NEXT_DATA__`).
- **SoundCloud** — set page (`window.__sc_hydration`).

Every row is matched against the TapSeda catalogue first. Unmatched rows are
looked up on Deezer, then iTunes, as legal 30-second previews and are inserted in
their original playlist position. Matching is deliberately conservative:

- title score ≥ 0.8 (exact or contained), artist corroboration required unless
  the title is exact and runtime is within 3 s;
- karaoke / instrumental / "originally performed" / backing-track uploads are
  rejected outright;
- a row neither source can confirm is reported as **FAILED** with a reason —
  never replaced with a different recording, never silently skipped.

Verified against real playlists during this build:

| Playlist | Rows | Matched | Failed |
|----------|------|---------|--------|
| Today's Top Hits | 50 | 50 | 0 |
| Top 50 Global | 50 | 50 | 0 |
| RapCaviar | 51 | 51 | 0 |
| Rock Classics | 100 | 100 | 0 |

With both preview providers forced offline (`ITUNES_API_BASE` / `DEEZER_API_BASE`
pointing at a dead port), Rock Classics imported **25 of 100** with **75 honest
FAILED rows** — twice, deterministically. The widget does not invent the rest.

The widget itself shows: platform detection from the pasted URL, artwork, title,
creator, row count, per-row status (catalogue / preview / failed), live progress
with phase, a summary (matched · previews · unmatched), and per-row retry that
calls the backend again and updates that row in place.

**Retry limitation:** retry needs the live import service. In recorded-demo mode
it returns a clear message instead of pretending to succeed.

## 5. Backend-dependent features

| Feature | Depends on | In this preview |
|---------|-----------|-----------------|
| Catalogue, search, browse, artist, category, home | `tapseda.com/api` (no CORS) | works through `serve.mjs` proxy |
| Artwork, artist images | `tapseda.com/img` | works (public) |
| Playback | `tapseda.com/api/music/tracks/:slug/play/` | **blocked — see §7** |
| Playlist import | `server/index.js` (Express) | live if started, otherwise recorded demo |
| Offline downloads | the stream URL above | download UI works; the stream itself is blocked |
| Premium, notifications, profile picture | no backend exists yet | static UI only |

No production behaviour was changed for this package. The demo seed and the demo
import replay live in `review/` and only activate when the page is opened with the
review toolbar scripts present.

## 6. Visual QA

Method: Playwright (Chrome channel) walked every route on four layers —
desktop 1512×982, web 1440×900, web tablet 820×1180, mobile 390×844 — and measured
each screen instead of eyeballing it:

- root text length (is anything rendered?),
- `document.scrollWidth` vs `clientWidth` (page-level horizontal overflow),
- broken images (`naturalWidth === 0`),
- unlabelled buttons,
- console errors and uncaught page errors,
- element positions for anything poking outside the viewport.

Results:

| Check | Result |
|-------|--------|
| Screens measured | 56 (14 routes × 4 layers) + 21 interaction states |
| Blank screens | 0 |
| Page-level horizontal overflow | 0 |
| Broken images | 0 |
| Unlabelled buttons | 0 |
| Console / page errors | 0 after the fix below |
| Missing fonts/assets | 0 |
| Packaged ZIP | extracted to a clean folder, served on a fresh port: 3 layers render distinct layouts, screen jump works, import demo reports `By Spotify · 50 of 50 tracks matched`, 0 console/page errors |

Two real issues were found and fixed during this QA, not glossed over:

1. **Crash to a blank page when opening Now Playing after a failed stream.**
   `NowPlayingScreen` called `currentTrack.play_count.toLocaleString()` on a value
   that can be missing. Fixed with null-safe formatting; the demo seed now also
   carries the full catalogue field set.
2. **Import widget summary/retry drift.** Row counts are now derived from the rows
   themselves, retry calls the real backend per row, and retry errors show the
   server's message.

Known visual limitations (by design, listed so nothing looks accidental):

- **Empty states are real empty states.** Favorites, Downloads, Queue, History and
  Notifications are empty until something is played, liked or downloaded. No
  placeholder rows were injected to make screenshots look fuller.
- **Now Playing without a track** shows its "Nothing playing" state; the
  `*-nowplaying-active.png` screenshots show it with a track.
- **Home carousels overflow horizontally on purpose** — those rows scroll; the
  detection step reports the cards, not a clipped layout. Page width never exceeds
  the viewport.
- **Premium comparison table** is `min-width: 560px` inside a horizontal scroll
  container on phones.
- **Web and desktop share detail screens**; the difference is header scale and
  chrome. Only home and search have fully separate compositions.

## 7. Known functional issues

These are real and reproduced, not hypothetical:

1. **Playback is blocked by the public API's free-play quota.** The anonymous
   session has used its free plays; the endpoint returns

   ```
   GET /api/music/tracks/<slug>/play/  ->  403
   {"detail":"سقف شنیدن رایگان تمام شد. برای ادامه وارد حساب کاربری خود شوید.",
    "access":"login_required","free_plays_remaining":0}
   ```

   so the `<audio>` element ends with `error.code = 4` (`MEDIA_ERR_SRC_NOT_SUPPORTED`)
   and `readyState = 0`. The player UI, queue, now-playing screen, transport state
   and metadata all work; there is no sound. The app has **no account/login flow
   yet**, so there is no way to sign in and lift the quota from inside SirW music.
   The Android build uses the same endpoint through the Rust scraper and is
   affected the same way.
2. **Import retry needs the live import service.** In recorded-demo mode the row
   retry returns an explicit error message.
3. **Web/desktop data needs the proxy.** Opening the HTML directly from disk shows
   the app's own CORS error state.
4. **Equalizer** can only process sources that allow CORS; TapSeda streams are
   routed through the proxy in this preview, but the 403 above stops them anyway.
5. **Notifications, Premium and Profile stats are presentation only** — there is no
   account, purchase or notification backend in this build.
6. **iOS is not built or tested** (no macOS host in this environment). The mobile
   layer is the layout the Android app ships.
7. **Album screen** is derived from a track's release title, because the catalogue
   exposes releases through tracks rather than a first-class album endpoint.

## 8. Build and test results

| Check | Command | Result |
|-------|---------|--------|
| TypeScript | `tsc --noEmit` | clean |
| Production build | `vite build` | clean, 378.59 kB JS / 110.11 kB CSS |
| Review build | `VITE_API_BASE=/api vite build --outDir dist-review` | clean |
| E2E playback test | `npm run test:e2e` | 1 passed (real audio through the Vite proxy) |
| Server tests | `node --test import.test.js` | 11/11 passed |
| Server syntax | `node --check index.js` | clean |
| Review QA | `node scripts/review-shots.mjs`, `node scripts/review-flow.mjs` | see §6 |
| Packaged review | `node scripts/verify-packaged.mjs` against the extracted ZIP | 3 layers OK, import demo 50/50, no errors |
| Android | rebuilt, signed (v2+v3), `adb install -r` | `Success`, version 0.1.4 (1004) |

Provider endpoints are overridable (`ITUNES_API_BASE`, `DEEZER_API_BASE`,
`TAPSEDA_BASE`) so outage behaviour can be reproduced deterministically; the
defaults are unchanged.

Android artefact: `SirW-music-universal-release.apk`, 57,317,884 bytes,
SHA-256 `C47046C3C3FAA517DA214294847623C9E468E204A7299651DDB301369E829E5C`,
package `com.sirmahdi.tapseda_player`, universal (arm64-v8a, armeabi-v7a, x86,
x86_64), minSdk 24, targetSdk 36.

## 9. What is not finished

Being explicit, since a review package is only useful if it is honest:

- **Audio playback** is blocked by the quota described in §7. This is the single
  biggest gap between "the app renders" and "the app plays music".
- **No listener accounts.** Sign-in is not implemented, so quota, likes and
  premium state cannot sync.
- **Retry-with-live-backend** was verified at the API level and in the widget's
  state machine, but not end-to-end through the browser after this final bundle
  rebuild.
- **Premium, notifications and profile stats** are UI shells.
- **iOS** has no build.
- **Screenshots are static captures**; the preview itself is the interactive
  artefact.

## 10. Screenshot index

Static screens — `screenshots/{desktop,web,web-tablet,mobile}-{route}.png` for
`home, search, browse, library, playlists, favorites, downloads, categories,
settings, equalizer, queue, profile, premium, nowplaying`.

Interaction screens — `screenshots/{desktop,web,mobile}-{state}.png` for
`playlist, nowplaying-active, search-results, artist, category, import-progress,
import-done`.

Every file is a PNG of the running application, captured at the listed viewport.
