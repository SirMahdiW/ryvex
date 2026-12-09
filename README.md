# RYVEX

RYVEX is a premium cross-platform music player for Android, Windows, and the Web. One React and TypeScript codebase powers three targets, with a shared design system and a unified listening experience.

Current version: **0.4.0**

Repository: https://github.com/SirMahdiW/ryvex  
Website: https://sirmahdiw.github.io/ryvex/  
Latest release: https://github.com/SirMahdiW/ryvex/releases/latest

## Product vision

RYVEX aims to give one consistent music experience across Android, Windows, and the Web. The same catalogue, playlists, playback controls, and visual identity are available on every platform.

## Core features

- Full-length music catalogue playback.
- Search across the catalogue plus free preview providers.
- Playlist creation, editing, and playback.
- Favorites and listening history.
- Downloads for offline playback on supported platforms.
- Synchronized lyrics and lyrics lookup.
- Ten-band equalizer with presets.
- Queue management and shuffle/repeat.
- Responsive desktop, tablet, and mobile layouts.
- Dark graphite and lime visual identity.

## Platforms

### Android

- Universal APK for arm64-v8a, armeabi-v7a, x86, and x86_64.
- Minimum SDK 24, target SDK 36.
- Native media session and home screen widget.
- Signed release build.

### Windows

- Desktop application via Tauri 2.
- NSIS installer and portable build.
- Native window title and icon branded RYVEX.

### Web

- Static Vite build for GitHub Pages.
- Responsive web shell with fixed player.
- Works under the GitHub Pages base path.

## Installation

### Android

Download `RYVEX-Android-Universal.apk` from the latest release and install it on your device.

### Windows

Run `RYVEX-Windows-Setup.exe`, or extract `RYVEX-Windows-Portable.zip` and run `RYVEX.exe`. The portable build needs the WebView2 runtime.

### Web

Open https://sirmahdiw.github.io/ryvex/.

## System requirements

- Android 7.0 or newer.
- Windows 10 or newer with WebView2 runtime.
- A modern browser for the web version.

## Known limitations

- Web playback depends on the external catalogue service and its proxy. If the proxy is unavailable, catalogue and playback may fail in the browser.
- The portable Windows build needs the WebView2 runtime.
- Web audio streaming is subject to the external service CORS rules.

## Privacy and data compatibility

RYVEX keeps user data on the device. Favorites, history, playlists, settings, and profile data are stored locally. Internal storage keys and application identifiers are kept stable so existing installations and saved data continue to work after updates.

## Version and release information

- Version: 0.4.0
- Android versionCode: 1040
- Release tag: v0.4.0
- Release commit: 4236ce199c99a4765f1ffe245787978e8f7e4677

## Support and issue reporting

Report issues at https://github.com/SirMahdiW/ryvex/issues.

## Compatibility note

Some internal identifiers keep their legacy values to protect existing installations and saved data. These include the Android application ID, Tauri identifier, storage keys, and external catalogue endpoints. They are not the public product identity.
