# Step-by-Step Implementation Roadmap

Follow these phases in order. Each phase produces a testable milestone so you can verify everything works on your laptop (`npm start`) before deploying to your Raspberry Pi 3 and Vercel.

---

## Phase 0: Project & Tooling Setup
**Goal:** Initialize the monorepo so one `npm start` command runs both `backend/` and `frontend/` on your laptop.

1. Create root `package.json` with `concurrently` (or `npm-run-all`) so `npm start` launches both workspaces.
2. Create `frontend/` using Vite + React + TypeScript.
3. Create `backend/` (choose **Node.js + Fastify + `youtubei.js`** for minimal Pi 3 RAM, or **Kotlin Ktor + `InnerTubeX`** for Metrolist's exact engine).
4. Add `.env.example` for `PORT`, `BACKEND_PORT`, `VITE_API_URL`, and `APP_AUTH_TOKEN`.
5. **Milestone:** `npm start` opens `http://localhost:3000` and `/api/health` returns `{ "ok": true }`.

---

## Phase 1: Backend InnerTube Core (Search & Browse)
**Goal:** Connect the backend to YouTube Music and return clean JSON matching `API_SPEC.md`.

1. Initialize the YouTube Music client (`youtubei.js` `Innertube.create()` or `InnerTubeX` `InnerTube(httpClient)`).
2. Implement normalized TypeScript/Kotlin response models (`Track`, `Album`, `Artist`, `Playlist`, `Shelf`).
3. Build endpoints:
   - `GET /api/home`
   - `GET /api/search` & `GET /api/search/suggestions`
   - `GET /api/album/:id`, `GET /api/artist/:id`, `GET /api/playlist/:id`
   - `POST /api/queue/next`
4. **Milestone:** Calling `http://localhost:3001/api/search?q=daft+punk` returns songs, albums, and artists with artwork URLs.

---

## Phase 2: Audio Stream Proxy & Seeking
**Goal:** Play any YouTube Music track smoothly in a browser `<audio>` element with instant seeking.

1. Implement stream resolution for `videoId` (preferring `audio/webm; codecs="opus"` or `audio/mp4; codecs="mp4a.40.2"`).
2. Add an in-memory TTL cache for resolved stream URLs (expiring ~5 minutes before YouTube's `expire` timestamp) so seeking does not re-extract the track on every range request.
3. Implement `GET /api/stream/:videoId`:
   - Forward the browser's `Range` header to `googlevideo.com`.
   - Stream the response body directly (zero buffering in RAM, zero FFmpeg transcoding).
   - Return `206 Partial Content`, `Content-Range`, `Content-Length`, `Accept-Ranges: bytes`, and `Content-Type`.
4. **Milestone:** Opening `http://localhost:3001/api/stream/dQw4w9WgXcQ` in a browser plays audio and allows scrubbing the timeline.

---

## Phase 3: Material 3 Web Frontend & Player
**Goal:** Build a responsive, Metrolist-inspired web UI that works on desktop and mobile browsers.

1. Set up Material 3 design tokens (dark/light theme + dynamic color extraction from the current song's album art).
2. Build core navigation & pages:
   - **Home** (Speed Dial grid + recommendation shelves)
   - **Explore** (Charts, Moods & Genres)
   - **Search** (Instant suggestions + tabbed results: Songs, Videos, Albums, Artists, Playlists)
   - **Detail Pages** (Album, Artist, Playlist views with Play All / Shuffle)
3. Build the persistent **Audio Player & Miniplayer**:
   - Play/Pause, Next/Previous, Seekbar, Volume, Shuffle, Repeat, and Up Next queue drawer.
   - Integrate `navigator.mediaSession` so keyboard media keys, lock screens, and OS media controls work.
4. **Milestone:** Full end-to-end browsing, searching, queueing, and playback at `http://localhost:3000`.

---

## Phase 4: Local Library, History, Lyrics & Auth
**Goal:** Persist user data and support signed-in YouTube Music accounts.

1. Set up SQLite (`better-sqlite3` in Node.js, or `sqlite-jdbc` in Ktor) on the backend.
2. Implement tables and endpoints for `songs` (liked tracks), `playlists`, `playlist_songs`, and `play_history`.
3. Add **Lyrics** (`GET /api/lyrics/:videoId`) with auto-scrolling synced lyrics in the expanded player view.
4. Add **App Access Protection** (`APP_AUTH_TOKEN` / login screen) so strangers cannot use your Raspberry Pi if exposed online.
5. Add **YouTube Cookie Auth** (`POST /api/auth/youtube`) in Settings so you can access your YouTube Music library/recommendations.
6. **Milestone:** Liked songs, playlists, and playback history survive server restarts.

---

## Phase 5: Polish & Optional Metrolist Features
**Goal:** Bring in signature Metrolist quality-of-life features.

1. **Listen Together:** WebSocket room (`/ws/listen`) to sync playback state and queue across friends' browsers.
2. **Scrobbling:** Optional Last.fm and ListenBrainz scrobbling triggered by the backend when a track passes 50% playback.
3. **PWA Support:** Add `manifest.json` and a service worker to `frontend/` so you can "Install" Metro Web as a standalone app on Windows, macOS, Android, and iOS.
4. **Playlist Import/Backup:** JSON export/import for local playlists and library.

---

## Phase 6: Deployment (Docker, Raspberry Pi 3 & Vercel)
**Goal:** Package for one-command self-hosting, run 24/7 on your Raspberry Pi 3, and access from anywhere.

1. Add `backend/Dockerfile` (multi-stage build) and root `docker-compose.yml` (backend + SQLite `./data` volume + optional `cloudflared` tunnel).
2. Set up GitHub Actions (or `docker buildx` on your laptop) to publish `linux/amd64` and `linux/arm64` images to `ghcr.io` so the Pi 3 never has to build images locally.
3. Deploy `backend/` to the Raspberry Pi 3 using `docker compose up -d` (or `pm2` / `systemd`, see [DEPLOYMENT.md](DEPLOYMENT.md)).
4. Deploy `frontend/` to **Vercel** with `VITE_API_URL` pointing to your Pi's Cloudflare Tunnel URL.
5. **Milestone:** Open your `https://your-app.vercel.app` URL from any browser on any network and stream music through your Pi 3.
