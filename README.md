# Metro Web

A self-hosted, browser-based YouTube Music web application inspired by [Metrolist](https://github.com/metrolistgroup/metrolist), powered by [youtubei.js](https://github.com/LuanRT/YouTube.js) and the streaming/PO-token architecture from [mymusic](https://github.com/mynkpdr/mymusic).

Designed to run anywhere:
- **On your laptop:** Run `npm start` and open `http://localhost:3000` in any browser.
- **On a Raspberry Pi 3:** Run 24/7 on your home residential IP (~80–150 MB RAM with Node.js, or ~250–350 MB with Ktor + InnerTubeX).
- **Hybrid Cloud + Home:** Host the static frontend on **Vercel** and point it to your Raspberry Pi 3 backend via **Cloudflare Tunnel**.

---

## Why a Backend Proxy Is Required

A pure browser-only app cannot talk directly to YouTube Music because:
1. Browsers block cross-origin (`CORS`) requests to `music.youtube.com`, `youtubei.googleapis.com`, and `googlevideo.com`.
2. Browsers forbid setting restricted headers (`User-Agent`, `Origin`, `Referer`, `Cookie`) from client-side JavaScript.
3. YouTube stream URLs require InnerTube extraction, cipher/n-sig deobfuscation, PoToken/SABR handling, and often IP-matched proxying.

Metro Web solves this with a **separated `frontend/` + `backend/` architecture**:
- **`frontend/`**: Material 3 web app (React + Vite + TypeScript) using native HTML5 `<audio>` and the browser Media Session API.
- **`backend/`**: Lightweight API & audio byte-range proxy server (Node.js + `youtubei.js`, or Ktor + `InnerTubeX`) that handles YouTube Music requests, stream resolution, auth cookies, and local SQLite persistence.

---

## Project Documentation

| Document | Purpose |
| --- | --- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, audio streaming flow, backend engine comparison, and feature compatibility |
| [API_SPEC.md](docs/API_SPEC.md) | REST & WebSocket contract between `frontend/` and `backend/` |
| [UI_DESIGN.md](docs/UI_DESIGN.md) | Material 3 Expressive web UI layout, screens, theming, and frontend structure |
| [ROADMAP.md](docs/ROADMAP.md) | Step-by-step implementation phases from initial setup to production |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Setup guides for Laptop (`npm start`), Raspberry Pi 3, Vercel, and Cloudflare Tunnel |

---

## Planned Repository Structure

```text
metro-web/
├── package.json          # Root scripts (npm start launches backend + frontend)
├── docs/                 # Project documentation
├── frontend/             # React + Vite + TypeScript Material 3 Web UI
└── backend/              # Node.js (Express/Fastify + youtubei.js) or Ktor + InnerTubeX
```
