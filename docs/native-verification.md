# Native / Tauri Verification Checklist

The web audit did not exercise native paths. Verify manually on a device or emulator.

## Deezer
- [ ] Deezer search returns results in the native build.
- [ ] Deezer playback works.
- [ ] Deezer tracks can be downloaded.

## TapSeda catalogue
- [ ] Catalogue search works via the native proxy.
- [ ] Track playback works.
- [ ] Downloads complete and play offline.

## Storage
- [ ] Existing downloaded tracks from previous versions still play.
- [ ] IndexedDB/storage migration does not delete user data.

## Networking
- [ ] No CORS errors (native uses the server proxy).
- [ ] Tauri invoke commands (download_track, read_downloaded_track, delete_downloaded_track) succeed.

## Notes
- Do not change native networking to satisfy browser tests.
- If device testing is unavailable, mark items as unverified and report.