<div align="center">
  <img src="frontend/public/logo.png" alt="BeatNest logo" width="96" height="96" />
  <h1>BeatNest — Your Music. Your Space.</h1>
</div>

A **self-hosted personal music streaming server** inspired by [Metrolist](https://github.com/metrolistgroup/metrolist), powered by [youtubei.js](https://github.com/LuanRT/YouTube.js), [LRCLIB](https://github.com/tranxuanthang/lrclib), and the PO-token / range-streaming architecture from [mymusic](https://github.com/mynkpdr/mymusic).

Built specifically for hosting your own music streaming service anywhere you control:
- **PC / Laptop (Windows, macOS, Linux):** Run `npm start` for instant local use at `http://localhost:3000`, or `npm run build && npm run start:prod` to serve everything from one port (`3001`) across your home Wi-Fi.
- **Homelab / Raspberry Pi:** Run 24/7 on a Raspberry Pi 3/4/5 or home server on your residential IP (~80–150 MB RAM, zero Docker or Java required).
- **VPS:** Deploy as a single Node.js service behind Caddy/Nginx (with HTTPS) or a Cloudflare Tunnel.

---

## Features

- **Browse & Search:** Home Speed Dial & shelves, Explore (Charts, Moods & Genres, New Releases), instant Search with live autocomplete, recent search history & category filters, Album, Artist, and Playlist pages.
- **Full-Track Audio Streaming:** HTTP `206 Partial Content` byte-range proxy preferring `audio/mp4` (AAC) with `bgutils-js` + `@napi-rs/canvas` BotGuard PO-token minting and automatic session retry/renewal.
- **YouTube-Style Up Next Radio:** Every played song automatically populates YouTube Music Up Next recommendations, with continuous radio autoplay at the end of albums/playlists.
- **Synced Lyrics (LRCLIB + YouTube Music):** Primary time-synced LRC lyrics from **LRCLIB** with YouTube Music fallback, SQLite caching, click-to-seek, copy lyrics, and manual LRCLIB search/override.
- **Material 3 Web UI:** OLED dark & light themes, dynamic accent colors extracted from album art, shimmer skeleton loaders, keyboard shortcuts (`Space`, `/`, `ArrowLeft`/`ArrowRight`, `M`), and PWA installability.
- **Browser Resume & Taste Profile:** Remembers your last played song, queue, timestamp, recent searches, and builds a local **Picked For You** shelf in `localStorage`.
- **Player & Controls:** Persistent global `<audio>` player, Shuffle/Repeat, Sleep Timer, Playback Speed (`0.75x`–`1.5x`), and OS media keys via the `MediaSession` API.
- **Local Library, Stats & Backup:** Built-in `node:sqlite` storage for Liked Songs, Local Playlists, Play History, Listening Stats (total plays, minutes, top artists/songs), JSON Backup/Restore, and optional YouTube Music cookie login (supports HTTP Cookie header or Netscape `cookies.txt`).
- **Clean Fresh Install:** Every installation starts with an empty local database and clean browser taste profile — no pre-loaded feed, playlists, history, or credentials.
- **Listen Together & Scrobbling:** WebSocket room sync (`/ws/listen`) and automatic ListenBrainz scrobbling.
- **Access Protection:** Optional `APP_AUTH_TOKEN` lock when exposing your server outside your LAN.

---

## Prerequisites

- **Node.js 22.5+ or 24+** (includes built-in `node:sqlite`—no `node-gyp` C++ build tools needed)
- **Git** and **npm**

---

## Installation by Device & Platform

### 1. Windows (PC / Laptop)

1. **Install Git and Node.js 24** (via PowerShell `winget`, or download from [nodejs.org](https://nodejs.org)):
   ```powershell
   winget install Git.Git
   winget install OpenJS.NodeJS.24
   ```
   *(Restart your terminal after installing so `git` and `node` are on your `PATH`.)*

2. **Clone & install:**
   ```powershell
   git clone https://github.com/Bappi2007/BeatNest.git
   cd BeatNest
   npm install
   ```

3. **Run on your laptop:**
   * **Development mode (hot reload):**
     ```powershell
     npm start
     ```
     Open **`http://localhost:3000`** in Chrome, Edge, or Firefox.
   * **Single-port mode (to also listen from your phone on the same Wi-Fi):**
     ```powershell
     npm run build
     npm run start:prod
     ```
     Open **`http://localhost:3001`** on your PC, or **`http://<your-windows-ip>:3001`** from your phone.

---

### 2. macOS (Apple Silicon & Intel)

1. **Install Homebrew (if not installed), Git, and Node.js 24:**
   ```bash
   brew install git node@24
   ```
   *(If `node -v` is not linked yet, run `brew link --overwrite node@24`.)*

2. **Clone, install & run:**
   ```bash
   git clone https://github.com/Bappi2007/BeatNest.git
   cd BeatNest
   npm install
   npm start
   ```
   Open **`http://localhost:3000`** (or run `npm run build && npm run start:prod` for **`http://localhost:3001`**).

---

### 3. Linux Desktop / Server (Ubuntu, Debian, Arch, Fedora)

1. **Install Node.js 24 & Git:**
   * **Ubuntu / Debian:**
     ```bash
     sudo apt-get update && sudo apt-get install -y git curl
     curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
     sudo apt-get install -y nodejs
     ```
   * **Arch Linux:**
     ```bash
     sudo pacman -S git nodejs npm
     ```
   * **Fedora:**
     ```bash
     sudo dnf install git nodejs npm
     ```

2. **Clone, install & run:**
   ```bash
   git clone https://github.com/Bappi2007/BeatNest.git
   cd BeatNest
   npm install
   npm start
   ```
   For single-port production mode:
   ```bash
   npm run build
   npm run start:prod
   ```

---

### 4. Raspberry Pi / Homelab (Pi 3, Pi 4, Pi 5, Mini PC)

Running on a Raspberry Pi or homelab keeps all YouTube traffic on your **home residential IP**, avoiding datacenter IP blocks.

1. **OS recommendation:** For a 1 GB Raspberry Pi 3, flash **Raspberry Pi OS Lite (64-bit)** (headless, no desktop GUI) and use Ethernet if possible.
2. **Install Node.js 24 & `pm2`:**
   ```bash
   sudo apt-get update && sudo apt-get install -y git curl
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
   sudo apt-get install -y nodejs
   sudo npm install -g pm2
   ```
3. *(Optional, for 1 GB Raspberry Pi 3 only)* **Add a 1 GB swap file** so `npm run build` never runs out of memory:
   ```bash
   sudo dphys-swapfile swapoff
   sudo sed -i 's/CONF_SWAPSIZE=.*/CONF_SWAPSIZE=1024/' /etc/dphys-swapfile
   sudo dphys-swapfile setup
   sudo dphys-swapfile swapon
   ```
4. **Clone, build & run 24/7 with `pm2`:**
   ```bash
   git clone https://github.com/Bappi2007/BeatNest.git
   cd BeatNest
   npm install
   npm run build
   pm2 start npm --name "beatnest" -- run start:prod
   pm2 save
   pm2 startup
   ```
   Open **`http://<pi-local-ip>:3001`** on any device on your home Wi-Fi.
5. *(Optional)* **Access outside home over HTTPS with Cloudflare Tunnel:**
   ```bash
   curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb -o cloudflared.deb
   sudo dpkg -i cloudflared.deb
   cloudflared tunnel --url http://localhost:3001
   ```
   *(Set `APP_AUTH_TOKEN=your-password` in `.env` before exposing publicly.)*

---

### 5. VPS (Ubuntu / Debian Cloud Server)

1. **Install Node.js 24, `pm2`, and Caddy (for automatic HTTPS):**
   ```bash
   sudo apt-get update && sudo apt-get install -y git curl caddy
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
   sudo apt-get install -y nodejs
   sudo npm install -g pm2
   ```
2. **Clone, configure password protection, build & start:**
   ```bash
   git clone https://github.com/Bappi2007/BeatNest.git
   cd BeatNest
   cp .env.example .env
   # Edit .env and set APP_AUTH_TOKEN=your-strong-password
   npm install
   npm run build
   pm2 start npm --name "beatnest" -- run start:prod
   pm2 save
   pm2 startup
   ```
3. **Configure Caddy (`/etc/caddy/Caddyfile`):**
   ```caddyfile
   music.yourdomain.com {
       reverse_proxy localhost:3001
   }
   ```
   Reload Caddy (`sudo systemctl reload caddy`) and open **`https://music.yourdomain.com`**.
   *(If YouTube rate-limits your VPS datacenter IP, paste your YouTube Music cookie in **Settings -> YouTube Music Account**.)*

---

### 6. Android & iOS (Install as a Mobile App / PWA)

BeatNest includes a PWA manifest (`frontend/public/manifest.json`) so you can install it directly on your phone from your PC, Raspberry Pi, or VPS URL:
* **Android (Chrome / Edge):** Open `http://<server-ip>:3001` (or your HTTPS domain) -> tap the **⋮ menu** -> **Install app** / **Add to Home screen**.
* **iOS (Safari):** Open your HTTPS URL -> tap **Share** -> **Add to Home Screen**.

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
├── LICENSE                      # GNU AGPLv3-only license
├── LICENSING.md                 # Licensing scope and obligations
├── ACKNOWLEDGEMENTS.md          # Project acknowledgements
├── THIRD_PARTY_NOTICES.md       # Third-party dependency notices
├── BRAND.md                     # BeatNest brand and logo policy
├── docs/                        # Architecture, API spec, UI design, roadmap, deployment
├── backend/
│   └── src/
│       ├── index.ts             # Fastify server, CORS, auth guard, WebSocket & static serving
│       ├── routes/music.ts      # REST endpoints, lyrics routes & 206 range-aware stream proxy
│       └── services/
│           ├── innertube.ts     # youtubei.js client, normalizers, Netscape cookie parser & session renewal
│           ├── streamProxy.ts   # Format resolution, TTL cache & dual-source lyrics
│           ├── lrclib.ts        # LRCLIB API client & LRC parser
│           ├── pot.ts           # BotGuard PO-token minter (bgutils-js + jsdom + @napi-rs/canvas)
│           └── database.ts      # Built-in node:sqlite storage
└── frontend/
    ├── public/                  # logo.png, icon-192.png, icon-512.png, manifest.json
    └── src/
        ├── api/client.ts        # Typed API client
        ├── store/               # Zustand playerStore, settingsStore & tasteStore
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
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Detailed setup guides for PC/Laptop, Homelab/Raspberry Pi, and VPS |

---

## License

Copyright © 2026 Bishal Mandal and the respective contributors

BeatNest is licensed under the [GNU AGPL version 3 only](LICENSE).
See [acknowledgements](ACKNOWLEDGEMENTS.md), [scope and obligations](LICENSING.md), [third-party credits](THIRD_PARTY_NOTICES.md) and [brand policy](BRAND.md).

