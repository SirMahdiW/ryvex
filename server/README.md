# RYVEX web proxy

This directory contains the only supported proxy for the web build. The catalogue sends no `Access-Control-Allow-Origin`, and browsers cannot set `User-Agent` or `Referer`, so `dist/` must call this proxy through `VITE_API_BASE`.

## Environment

Set these two variables on any host (the `TAPSEDA_USER_AGENT` value is copied from `.env.example` in the repo root):

```text
TAPSEDA_USER_AGENT=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36
CORS_ORIGIN=*
```

`PORT` defaults to `8787`; `TAPSEDA_API_BASE` defaults to `https://api.tapseda.com`.

`CORS_ORIGIN=*` is fine because the proxy only exposes GET/HEAD. Set `CORS_ORIGIN=https://your-static-site.example` to lock it to one origin; the proxy then also sends `Vary: Origin`.

## Local

```bash
cd server
npm install
npm start
# http://localhost:8787/healthz -> {"ok":true}
```

From the repo root, `npm run proxy:dev` does the same thing.

## Routes

- `GET/HEAD /api/*` — Catalogue reverse proxy with canonical `User-Agent`, `Accept`, `Referer`, trailing-slash repair, one request per second, and a 10-minute JSON cache. `Range` and `Cookie` are forwarded.
- `GET /external/search?q=term` — keyless Deezer + iTunes search. Returns unified tracks with direct 30-second `stream_url` previews and `is_preview: true`. A provider failure is skipped; only an all-empty result is an error.
- `GET /spotify/import?url=…&limit=50` — keyless public Spotify playlist read from the embed page, then each title is fuzzy-matched against the catalogue. Returns `{name, source_url, tracks, unmatched, total}`; private playlists are not supported.
- `GET /healthz` — readiness check.

All routes share the same CORS headers. Every external call, including each catalogue search made during a Spotify import, goes through the same 1 req/s queue.

## Fly.io

Run from this `server/` directory:

```bash
fly launch --no-deploy --name tapseda-proxy
fly secrets set TAPSEDA_USER_AGENT="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
fly secrets set CORS_ORIGIN="*"
fly deploy
```

URL with that app name: `https://tapseda-proxy.fly.dev`

The included `Dockerfile` is used automatically. Fly sets `PORT`; the container listens on it.

## Railway

From this `server/` directory:

```bash
railway login
railway init
railway up
railway variables set TAPSEDA_USER_AGENT="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
railway variables set CORS_ORIGIN="*"
```

Or use the GitHub “Deploy from repo” flow, set Root Directory to `server/`, and let Railway detect the Dockerfile.

URL with that project/service name: `https://tapseda-proxy.up.railway.app`

## Render

Dashboard → **New** → **Web Service** → connect the GitHub repo → configure:

```text
Root Directory: server
Runtime: Docker (uses the included Dockerfile)
Start Command: node index.js
TAPSEDA_USER_AGENT: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36
CORS_ORIGIN: *
```

URL with that service name: `https://tapseda-proxy.onrender.com`

## Rebuild the web app

After the proxy is live, copy the example and rebuild from the repo root:

```bash
cp .env.production.example .env.production
# edit .env.production: VITE_API_BASE=https://tapseda-proxy.fly.dev/api
npm run web:build:prod
```

Point `VITE_API_BASE` at the deployed proxy plus `/api` (no trailing slash). Then upload `dist/` to any static host. Do not deploy from this repository here; the user deploys.
