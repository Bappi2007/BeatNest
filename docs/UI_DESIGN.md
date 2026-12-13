# UI Design & Frontend Build Guide

This document defines the **Material 3 Expressive** web UI architecture for **BeatNest** (*Your Music. Your Space.*), modeled after [Metrolist](https://github.com/metrolistgroup/metrolist)'s Desktop and Mobile layouts.

---

## 1. Frontend Tech Stack

| Layer | Choice | Purpose |
| --- | --- | --- |
| **Framework** | React 19 + TypeScript + Vite | Fast local dev (`npm start`) and small static bundle for Vercel / Pi 3 |
| **Routing** | React Router | Client-side navigation without interrupting audio playback |
| **State Management** | Zustand (Player/Queue) + TanStack Query (API) | Persistent audio/queue state + cached Home/Search/Album responses |
| **Styling & Theme** | CSS Variables (Material 3 tokens) + Tailwind CSS | Dynamic color theming, dark/light modes, responsive breakpoints |
| **Icons** | Google Material Symbols (SVG / `material-symbols`) | Matches Metrolist's native Material Symbols icon set |
| **Dynamic Colors** | HTML5 `<canvas>` / `colorthief` | Extracts dominant palette from current album artwork |

---

## 2. Design System & Dynamic Theming

### Theme Modes
1. **Dark Mode (Default):** Deep tonal surfaces (`#111318` background, `#1D2026` surface container) for low-glare music listening.
2. **Light Mode:** Clean Material 3 light surfaces.
3. **Dynamic Album Art Theming:**
   * Whenever the active track changes, extract the dominant color from its thumbnail.
   * Update root CSS variables (`--md-primary`, `--md-on-primary`, `--md-primary-container`, `--md-surface-tint`) with smooth `300ms` CSS transitions so the miniplayer, active nav indicator, and Now Playing background adapt to the song.

### Visual Language (Material 3 Expressive)
* **Shapes:** `12px`–`16px` rounded corners on album cards; `24px`–`28px` on bottom sheets/modals; full-pill (`9999px`) on action buttons and filter chips.
* **Typography:** Clean sans-serif (`Inter` or `Roboto`) with clear hierarchy (Title Large for headers, Body Medium for track rows, Label Small for durations/badges).
* **Explicit Badge:** Compact `E` badge next to explicit track titles, matching Metrolist.

---

## 3. Responsive App Shell

### Desktop & Tablet (`>= 768px`)
```text
+----------------+---------------------------------------------------+
|                |  [ Search songs, albums, artists... ]    [User]   |
|  BeatNest      +---------------------------------------------------+
|                |                                                   |
|  * Home        |   Main Scrollable Content                         |
|  * Explore     |   (Home Shelves / Search / Album / Library)       |
|  * Library     |                                                   |
|  * Settings    |                                    +-----------+  |
|                |                                    | Queue /   |  |
|  Playlists     |                                    | Lyrics    |  |
|  - Liked Songs |                                    | Drawer    |  |
|  - Chill Mix   |                                    +-----------+  |
+----------------+---------------------------------------------------+
|  [Art] Title - Artist   |<  (>)  >|  01:12 ━━━━●━━━━ 03:45   Vol   |
+--------------------------------------------------------------------+
```

### Mobile (`< 768px`)
* **Top Bar:** Compact page title + Search icon + Account/Settings button.
* **Main View:** Single-column scrollable content (2-column grids for albums/playlists).
* **Floating Miniplayer:** Sits directly above the bottom navigation bar; tapping it expands the **Full-Screen Now Playing Sheet**.
* **Bottom Navigation Bar:** 3–4 items (`Home`, `Explore`, `Library`, `Search`).

---

## 4. Screens & Components

### A. Home Screen (`/`)
* **Speed Dial:** 2×4 (desktop) or 2×3 (mobile) grid of quick-play pinned/recent items.
* **Recommendation Shelves:** Horizontal scrollable carousels (`Quick Picks`, `Listen Again`, `New Releases`, `Charts`) with left/right scroll arrows on desktop.
* **Pagination:** Infinite scroll using `/api/home?continuation=...`.

### B. Explore Screen (`/explore`)
* **Top Charts** (Songs, Music Videos, Artists).
* **Moods & Genres** color-coded pill/card grid.

### C. Search Screen (`/search`)
* **Instant Suggestions:** Dropdown below the search bar via `/api/search/suggestions?q=...`.
* **Filter Chips:** `All`, `Songs`, `Videos`, `Albums`, `Artists`, `Playlists`.
* **Results List:** Track rows with hover Play button, Like heart, and `⋮` context menu (`Play Next`, `Add to Queue`, `Add to Playlist`, `Go to Album`, `Go to Artist`).

### D. Detail Screens (`/album/:id`, `/artist/:id`, `/playlist/:id`)
* **Hero Header:** Large artwork, title, subtitle (artist, year, track count, total duration), **Play All**, and **Shuffle** buttons.
* **Artist View:** Banner image, top songs list, horizontal shelves for Albums, Singles & EPs, and Related Artists.
* **Local Playlists:** Supports adding/removing tracks and reordering.

### E. Library & History (`/library`)
* Tabs for **Liked Songs**, **Playlists**, and **Play History**.
* Create New Playlist modal + JSON backup/export button.

### F. Persistent Player & Expanded Now Playing View
* **Global `<audio>` Engine:** Lives outside React Router pages so music never stops when navigating.
* **Controls:** Shuffle, Previous, Play/Pause, Next, Repeat (`Off` / `All` / `One`), Seekbar (with buffered indicator), Volume slider, and **Like** button.
* **Expanded View / Side Drawer:**
  * **Up Next Tab:** Current queue with drag-to-reorder (or move up/down) and click-to-jump.
  * **Lyrics Tab:** Displays synced LRC lines (auto-scrolls and highlights the active line; clicking a line seeks the `<audio>` element to that timestamp) or plain text fallback.
* **OS Media Controls (`MediaSession` API):**
  * Registers `metadata` (title, artist, album, artwork) and handlers (`play`, `pause`, `previoustrack`, `nexttrack`, `seekto`) so keyboard media keys and mobile lock screens control playback.

### G. Settings & Auth (`/settings`)
* **Appearance:** Dark / Light / System theme + toggle for Dynamic Album Art colors.
* **Playback:** Audio quality (`High` / `Medium` / `Low`).
* **YouTube Account:** Paste/manage YouTube Music cookies (shows connected status without exposing raw cookies).
* **Server Connection:** Displays backend health (`/api/health`), and lets you configure the backend URL + App Access Token if connecting to a remote Raspberry Pi 3.

---

## 5. Planned Frontend Folder Structure

```text
frontend/
├── index.html
├── package.json
├── public/
│   └── manifest.json          # PWA support (Install as app on Desktop/Mobile)
└── src/
    ├── main.tsx
    ├── App.tsx                # Router + AppShell + Global AudioPlayer
    ├── api/
    │   └── client.ts          # Typed fetch wrapper for API_SPEC.md endpoints
    ├── store/
    │   ├── playerStore.ts     # Current track, queue, shuffle/repeat, audio ref
    │   └── settingsStore.ts   # Theme, dynamic color, backend URL, auth token
    ├── theme/
    │   ├── tokens.css         # Material 3 CSS variables
    │   └── dynamicColor.ts    # Album art -> Material 3 palette generator
    ├── components/
    │   ├── AppShell.tsx       # Responsive sidebar / bottom nav layout
    │   ├── PlayerBar.tsx      # Persistent bottom player & mobile miniplayer
    │   ├── NowPlaying.tsx     # Expanded player + Queue + Synced Lyrics
    │   ├── TrackRow.tsx       # Reusable song row with context menu
    │   └── MediaCard.tsx      # Album / Playlist / Artist card
    └── pages/
        ├── HomePage.tsx
        ├── ExplorePage.tsx
        ├── SearchPage.tsx
        ├── AlbumPage.tsx
        ├── ArtistPage.tsx
        ├── PlaylistPage.tsx
        ├── LibraryPage.tsx
        └── SettingsPage.tsx
```
