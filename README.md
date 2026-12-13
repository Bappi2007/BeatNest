# Metro Web

A self-hosted, browser-based YouTube Music web application inspired by [Metrolist](https://github.com/metrolistgroup/metrolist), powered by [youtubei.js](https://github.com/LuanRT/YouTube.js) and the PO-token / range-streaming architecture from [mymusic](https://github.com/mynkpdr/mymusic).

Run it anywhere:
- **On your laptop:** Run `npm start` and open `http://localhost:3000` in any browser.
- **On a Raspberry Pi 3:** Run 24/7 on your home residential IP (~80–150 MB RAM, no Docker or Java required).
- **Cloud hosting (Vercel + Render):** Host `frontend/` on **Vercel** and `backend/` on **Render** (or point Vercel to your Raspberry Pi 3 via **Cloudflare Tunnel**).

---

## Features

- **Browse & Search:** Home feed, Explore (Charts, Moods & Genres, New Releases), instant Search with category filters, Album, Artist, and Playlist pages.
- **Ad-Free Audio Streaming:** Byte-range (`206 Partial Content`) audio proxy preferring `audio/mp4` (AAC) with fallback, `bgutils-js` BotGuard PO-token minting, and automatic session retry/renewal.
- **Material 3 Web UI:** Dark & Light themes, dynamic accent color extraction from the current song's album art, responsive desktop sidebar + mobile bottom navigation, and PWA `manifest.json`.
- **Player & Lyrics:** Persistent global `<audio>` player, Up Next auto-queue, Shuffle/Repeat, OS media keys via `MediaSession` API, and synced click-to-seek lyrics.
- **Local Library & History:** Zero-dependency SQLite persistence (`node:sqlite`) for Liked Songs, Local Playlists, Play History, and optional YouTube Music cookie authentication.
- **Listen Together:** WebSocket room relay (`/ws/listen`) for shared playback state.
- **Optional Access Lock:** Protect public deployments with `APP_AUTH_TOKEN`.

---

## Prerequisites

- **Node.js 22.5+ or 24+** (uses built-in `node:sqlite`—no native C++ build tools required)
- `npm`

---

## Quick Start (Laptop)

```bash
# 1. Install all workspace dependencies
npm install

# 2. (Optional) Copy environment config
cp .env.example .env

# 3. Start both backend (port 3001) and frontend (port 3000)
npm start
```

Open **`http://localhost:3000`** in your browser.

For a production build:
```bash
npm run build
npm run start:prod   # Serves API + built frontend/dist on port 3001
```

---

## Environment Variables

| Variable | Where | Default | Description |
| --- | --- | --- | --- |
| `PORT` | Backend | `3001` | Port the Fastify backend listens on (auto-set by Render) |
| `CORS_ORIGIN` | Backend | `*` | Allowed frontend origin(s), e.g. `https://your-app.vercel.app` |
| `DB_PATH` | Backend | `./data/metro.db` | SQLite database file path |
| `APP_AUTH_TOKEN` | Backend | *(empty)* | Optional password/token to protect `/api/*` and `/ws/*` |
| `NODE_VERSION` | Render | `24` | Ensures Render uses Node 24 for `node:sqlite` |
| `VITE_API_URL` | Frontend | `http://localhost:3001` | Backend base URL baked into the Vite build (no trailing `/`) |

---

## Hosting Summary

- **Render (Backend):** Node runtime, Root Directory `backend`, Build Command `npm install && npm run build`, Start Command `npm start`, env `NODE_VERSION=24` and `CORS_ORIGIN=https://your-app.vercel.app`.
- **Vercel (Frontend):** Root Directory `frontend`, Build Command `npm run build`, Output Directory `dist`, env `VITE_API_URL=https://your-render-service.onrender.com`. Includes [vercel.json](frontend/vercel.json) for SPA routing.
- **Raspberry Pi 3:** Run `backend` with `pm2` on 64-bit Raspberry Pi OS Lite and expose via `cloudflared` (see [DEPLOYMENT.md](docs/DEPLOYMENT.md)).

---

## Repository Structure

```text
metro-web/
├── package.json                 # Root npm workspaces & scripts (npm start, npm run build)
├── .env.example                 # Example environment variables
├── docs/                        # Architecture, API spec, UI design, roadmap, deployment
├── backend/
│   └── src/
│       ├── index.ts             # Fastify server, CORS, auth guard, WebSocket & static serving
│       ├── routes/music.ts      # REST endpoints & 206 range-aware stream proxy
│       └── services/
│           ├── innertube.ts     # youtubei.js client, normalizers & PO-token challenge
│           ├── streamProxy.ts   # Format resolution, TTL cache & lyrics
│           ├── pot.ts           # Server-side BotGuard PO-token helper
│           └── database.ts      # Built-in node:sqlite storage
└── frontend/
    ├── vercel.json              # SPA rewrite rules for Vercel
    ├── public/manifest.json     # PWA manifest
    └── src/
        ├── api/client.ts        # Typed API client
        ├── store/               # Zustand playerStore & settingsStore
        ├── theme/               # Material 3 CSS tokens & dynamic album-art color extractor
        ├── utils/poToken.ts     # Browser-side BotGuard PO-token minter
        ├── components/          # AppShell, PlayerBar, NowPlaying, TrackRow, MediaCard
        └── pages/               # Home, Explore, Search, Detail, Library, Settings
```

---

## Documentation

| Document | Purpose |
| --- | --- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, audio streaming flow, and feature compatibility |
| [API_SPEC.md](docs/API_SPEC.md) | REST & WebSocket contract between `frontend/` and `backend/` |
| [UI_DESIGN.md](docs/UI_DESIGN.md) | Material 3 Expressive web UI layout, screens, and theming |
| [ROADMAP.md](docs/ROADMAP.md) | Step-by-step implementation phases |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Setup guides for Laptop, Raspberry Pi 3, Vercel, and Cloudflare Tunnel |
