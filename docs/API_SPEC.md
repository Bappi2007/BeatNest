# Backend API Specification

All endpoints are served by the backend (`http://localhost:3001` locally, or your Cloudflare Tunnel HTTPS URL in production).

When `AUTH_TOKEN` (or user session auth) is configured for public/remote hosting, every `/api/*` request must include `Authorization: Bearer <token>` (or `?token=<token>` for `<audio>` / `<img>` / WebSocket URLs).

---

## 1. Health & Auth

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns server status, uptime, and backend engine (`nodejs` or `innertubex`) |
| `POST` | `/api/auth/login` | Verify app access password/PIN and return a session bearer token |
| `POST` | `/api/auth/youtube` | Save YouTube Music cookie string / SAPISID for personalized library & Premium quality |
| `DELETE` | `/api/auth/youtube` | Clear stored YouTube Music credentials (switch back to guest mode) |
| `GET` | `/api/auth/status` | Check whether a YouTube account is connected (never returns raw cookies) |

---

## 2. Browse & Search (YouTube Music)

| Method | Endpoint | Query / Body | Description |
| --- | --- | --- | --- |
| `GET` | `/api/home` | `?continuation=...` | Home feed shelves & Speed Dial |
| `GET` | `/api/explore` | — | Charts, Moods & Genres, New Releases |
| `GET` | `/api/search` | `?q=...&filter=songs\|videos\|albums\|artists\|playlists&continuation=...` | Search YouTube Music & return normalized items + continuation token |
| `GET` | `/api/search/suggestions` | `?q=...` | Autocomplete search suggestions |
| `GET` | `/api/album/:id` | — | Album metadata + tracklist |
| `GET` | `/api/artist/:id` | — | Artist info, top songs, albums, singles, related artists |
| `GET` | `/api/playlist/:id` | `?continuation=...` | Playlist metadata + paginated tracks |
| `POST` | `/api/queue/next` | `{ videoId, playlistId? }` | Watch queue ("Up Next" / Radio / Related tracks) |

---

## 3. Media Streaming & Lyrics

| Method | Endpoint | Headers / Query | Description |
| --- | --- | --- | --- |
| `GET` | `/api/stream/:videoId` | `Range: bytes=...`, `?quality=high\|medium\|low` | Byte-range audio proxy (`206 Partial Content` / `200 OK`) |
| `GET` | `/api/stream/:videoId/info` | — | Returns resolved audio codec, bitrate, duration, and thumbnail URL |
| `GET` | `/api/lyrics/:videoId` | `?title=...&artist=...&duration=...` | Returns synced LRC lines (with timestamps) or plain text lyrics |
| `GET` | `/api/artwork` | `?url=<encoded_yt_image_url>` | Optional image proxy (avoids referrer/CORS issues on album art) |

---

## 4. Local Library, Playlists & History (SQLite)

| Method | Endpoint | Body / Query | Description |
| --- | --- | --- | --- |
| `GET` | `/api/library/songs` | `?sort=recent\|title\|artist` | List liked/saved songs |
| `POST` | `/api/library/songs/:videoId/like` | `{ liked: boolean, songMetadata }` | Toggle liked status |
| `GET` | `/api/library/playlists` | — | List user's local playlists |
| `POST` | `/api/library/playlists` | `{ name, description? }` | Create a local playlist |
| `POST` | `/api/library/playlists/:id/tracks` | `{ song }` | Add a track to a local playlist |
| `DELETE` | `/api/library/playlists/:id/tracks/:videoId` | — | Remove a track from a local playlist |
| `GET` | `/api/history` | `?limit=50` | Recently played tracks |
| `POST` | `/api/history` | `{ song, playedSeconds }` | Record playback history entry |

---

## 5. Listen Together (WebSocket)

* **Endpoint:** `WS /ws/listen?room=<roomCode>&token=<token>`
* **Events (JSON):**
  * `JOIN_ROOM` / `CREATE_ROOM`
  * `SYNC_STATE` (`{ track, positionMs, isPlaying, queue, updatedAt }`)
  * `PLAY` / `PAUSE` / `SEEK` / `NEXT` / `QUEUE_UPDATE`
