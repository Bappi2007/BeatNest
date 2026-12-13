<div align="center">
  <img src="frontend/public/logo.png" alt="BeatNest logo" width="96" height="96" />
  <h1>BeatNest — Your Music. Your Space.</h1>
</div>

A **self-hosted personal music streaming server** inspired by [Metrolist](https://github.com/metrolistgroup/metrolist), powered by [youtubei.js](https://github.com/LuanRT/YouTube.js), [LRCLIB](https://github.com/tranxuanthang/lrclib), and the PO-token / range-streaming architecture from [mymusic](https://github.com/mynkpdr/mymusic).

Built specifically for hosting your own music streaming service anywhere you control:
- **PC / Laptop (Localhost & LAN):** Run `npm start` for instant local use at `http://localhost:3000`, or `npm run build && npm run start:prod` to serve everything from one port (`3001`) across your home Wi-Fi.
- **Homelab / Raspberry Pi:** Run 24/7 on a Raspberry Pi 3/4/5 or home server on your residential IP (~80–150 MB RAM, zero Docker or Java required).
- **VPS:** Deploy as a single Node.js service behind Nginx/Caddy (with HTTPS) or a Cloudflare Tunnel.

---

## Features

- **Browse & Search:** Home Speed Dial & shelves, Explore (Charts, Moods & Genres, New Releases), instant Search with live autocomplete & category filters, Album, Artist, and Playlist pages.
- **Full-Track Audio Streaming:** HTTP `206 Partial Content` byte-range proxy preferring `audio/mp4` (AAC) with `bgutils-js` + `@napi-rs/canvas` BotGuard PO-token minting and automatic session retry/renewal.
- **Synced Lyrics (LRCLIB + YouTube Music):** Primary time-synced LRC lyrics from **LRCLIB** with YouTube Music fallback, SQLite caching, click-to-seek, copy lyrics, and manual LRCLIB search/override.
- **Material 3 Web UI:** OLED dark & light themes, dynamic accent colors extracted from album art, shimmer skeleton loaders, keyboard shortcuts (`Space`, `/`, `ArrowLeft`/`ArrowRight`, `M`), and PWA installability.
- **Player & Controls:** Persistent global `<audio>` player, Up Next auto-queue, Shuffle/Repeat, Sleep Timer, Playback Speed (`0.75x`–`1.5x`), and OS media keys via the `MediaSession` API.
- **Local Library, Stats & Backup:** Built-in `node:sqlite` storage for Liked Songs, Local Playlists, Play History, Listening Stats (total plays, minutes, top artists/songs), JSON Backup/Restore, and optional YouTube Music cookie login.
- **Listen Together & Scrobbling:** WebSocket room sync (`/ws/listen`) and automatic ListenBrainz scrobbling.
- **Access Protection:** Optional `APP_AUTH_TOKEN` lock when exposing your server outside your LAN.

---

## Prerequisites

- **Node.js 22.5+ or 24+** (includes built-in `node:sqlite`—no `node-gyp` C++ build tools needed)
- `npm`

---

## Quick Start

### Development Mode (Laptop / PC)
```bash
npm install
npm start
```
Open **`http://localhost:3000`** in your browser.

### Single-Server Production Mode (PC, Homelab, Raspberry Pi, or VPS)
```bash
npm install
npm run build
npm run start:prod
```
The backend serves both the API and the built web UI from **`http://localhost:3001`** (or **`http://<your-lan-ip>:3001`** on your home network).

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Port the server listens on (`0.0.0.0`) |
| `CORS_ORIGIN` | `*` | Allowed browser origin(s) if hosting frontend separately |
| `DB_PATH` | `./data/metro.db` | SQLite database file path (library, playlists, stats, lyrics cache) |
| `APP_AUTH_TOKEN` | *(empty)* | Optional password/token to protect `/api/*` and `/ws/*` on public servers |
| `VITE_API_URL` | *(auto)* | Optional override; defaults to `localhost:3001` in dev or same-origin in production |

---

## Repository Structure

```text
beatnest/
├── package.json                 # Root npm workspaces & scripts (npm start, npm run build, npm run start:prod)
├── .env.example                 # Example environment variables
├── docs/                        # Architecture, API spec, UI design, roadmap, deployment
├── backend/
│   └── src/
│       ├── index.ts             # Fastify server, CORS, auth guard, WebSocket & static serving
│       ├── routes/music.ts      # REST endpoints, lyrics routes & 206 range-aware stream proxy
│       └── services/
│           ├── innertube.ts     # youtubei.js client, normalizers & session renewal
│           ├── streamProxy.ts   # Format resolution, TTL cache & dual-source lyrics
│           ├── lrclib.ts        # LRCLIB API client & LRC parser
│           ├── pot.ts           # BotGuard PO-token minter (bgutils-js + jsdom + @napi-rs/canvas)
│           └── database.ts      # Built-in node:sqlite storage
└── frontend/
    ├── public/manifest.json     # PWA manifest
    └── src/
        ├── api/client.ts        # Typed API client
        ├── store/               # Zustand playerStore & settingsStore
        ├── theme/               # OLED Material 3 CSS tokens & dynamic color extractor
        ├── utils/poToken.ts     # Browser-side BotGuard PO-token helper
        ├── components/          # AppShell, PlayerBar, NowPlaying, ShelfCarousel, TrackRow, MediaCard
        └── pages/               # Home, Explore, Search, Detail, Library (+ Stats), Settings
```

---

## Documentation

| Document | Purpose |
| --- | --- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, audio streaming flow, and feature compatibility |
| [API_SPEC.md](docs/API_SPEC.md) | REST & WebSocket contract between `frontend/` and `backend/` |
| [UI_DESIGN.md](docs/UI_DESIGN.md) | Material 3 Expressive web UI layout, screens, and theming |
| [ROADMAP.md](docs/ROADMAP.md) | Implementation phases |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Setup guides for PC/Laptop, Homelab/Raspberry Pi, and VPS |
