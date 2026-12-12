# System Architecture

## High-Level Overview

```text
+-----------------------------------+        HTTPS / WSS         +--------------------------------------+
|          Browser (Client)         |  <---------------------->  |           Backend Server             |
|                                   |                            |  (Laptop localhost OR Raspberry Pi 3)|
| - Material 3 Web UI (React/Vite)  |   REST JSON (/api/...)     |                                      |
| - HTML5 <audio> / MSE Player      |   Audio Pipe (/api/stream) | - InnerTube API & Stream Resolver    |
| - Media Session API (OS Controls) |   WebSocket (/ws/listen)   | - Range-aware Audio Stream Proxy     |
| - Local UI Preferences            |                            | - SQLite DB (Library, History, Auth) |
+-----------------------------------+                            +-------------------+------------------+
                                                                                     |
                                                                                     | HTTPS (Residential IP)
                                                                                     v
                                                                 +--------------------------------------+
                                                                 |      YouTube Music / InnerTube       |
                                                                 | (youtubei.googleapis.com /           |
                                                                 |  googlevideo.com)                    |
                                                                 +--------------------------------------+
```

---

## Backend Engine Options

Because `API_SPEC.md` defines a clean HTTP + WebSocket contract, the frontend works identically regardless of which backend engine you choose.

### Option A1: Ktor + `InnerTubeX` (Metrolist's Exact Engine)
* **Stack:** Kotlin JVM + Ktor Server (`CIO`) + `com.github.MetrolistGroup.innertubex:innertubex`.
* **Pros:**
  * Uses Metrolist's exact InnerTube page parsers, **SABR/UMP** segmented streaming, PO-token contracts, and **QuackJS** cipher deobfuscation.
  * Automatically benefits from upstream `InnerTubeX` fixes.
* **Cons:**
  * Requires Java 17+ on the laptop and Raspberry Pi 3.
  * Uses ~250–350 MB RAM on a Pi 3 (run with `-Xmx256m` or `-Xmx384m`; always compile the JAR on your laptop, never run Gradle on the Pi 3).

### Option A2: Pure Node.js (`youtubei.js`) *(Recommended for Pi 3 & `npm start`)*
* **Stack:** Node.js 20+ + Fastify (or Express) + `youtubei.js` + `better-sqlite3`.
* **Pros:**
  * Minimal memory footprint (~80–150 MB RAM), ideal for a 1 GB Raspberry Pi 3.
  * Zero JVM/Gradle setup—just `npm install` and `npm start` on Windows, macOS, Linux, and Pi OS.
* **Cons:**
  * Relies on `youtubei.js` instead of Metrolist's `InnerTubeX`.

---

## Audio Streaming & Seeking Flow

To keep CPU usage near 0% on a Raspberry Pi 3, **do not transcode audio with FFmpeg**. Modern browsers natively decode `webm/opus` and `mp4/aac`.

1. User clicks a track (`videoId`) in the browser.
2. Browser sets `<audio src="/api/stream/<videoId>">` (with an auth token header/query if hosted publicly).
3. Browser sends `GET /api/stream/<videoId>` with `Range: bytes=0-` (or a seek offset).
4. Backend resolves the best audio format (`audio/webm; codecs="opus"` or `audio/mp4; codecs="mp4a.40.2"`), caches the resolved stream URL briefly in memory (respecting YouTube's `expire` timestamp), and fetches the requested byte range from `googlevideo.com`.
5. Backend pipes the response stream directly back to the browser with `206 Partial Content`, `Content-Range`, `Accept-Ranges: bytes`, and `Content-Type`.

> **Why proxying is mandatory:** `googlevideo.com` URLs are frequently IP-locked (`ip=` query parameter). Because the backend resolves the URL and fetches the audio bytes from the **same IP**, playback avoids `403 Forbidden` errors even when the user opens the app from Vercel or another network.

---

## Database & Persistence

* **SQLite** (stored on disk on the laptop or Raspberry Pi 3):
  * `songs`, `albums`, `artists`, `playlists`, `playlist_songs` (mirroring the core concepts in Metrolist's `MusicDatabase.kt`)
  * `play_history` & `search_history`
  * `accounts` (encrypted YouTube Music cookies / `SAPISID` / visitor data)
  * `settings` (audio quality preference, content language/country, theme)

---

## Feature Compatibility Matrix

| Feature | Status in Web App | Notes |
| --- | --- | --- |
| Search, Home, Explore, Charts | Supported | Via InnerTube browse/search APIs |
| Ad-free Audio & Video Playback | Supported | HTML5 `<audio>` / `<video>` via stream proxy |
| Seeking & Background Playback | Supported | HTTP `206` Range requests + Media Session API |
| Synced & Plain Lyrics | Supported | Time-synced LRC/InnerTube lyrics |
| Library, Playlists & History | Supported | SQLite on backend + optional YouTube account sync |
| Scrobbling (Last.fm / ListenBrainz) | Supported | Backend relays scrobble events |
| Listen Together (Shared Queue) | Supported | WebSocket room sync on backend |
| Material 3 Dynamic Theming | Supported | Extract palette from album art in browser |
| Offline Downloads | Partial | Download track files or cache in browser IndexedDB |
| LAN Casting (DLNA / Cast / SONOS) | Not Supported | Browsers cannot open raw mDNS/SSDP sockets |
| Discord Rich Presence | Not Supported | Requires local Discord IPC socket on client PC |
