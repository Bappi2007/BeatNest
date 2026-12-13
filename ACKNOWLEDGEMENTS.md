# BeatNest acknowledgements

Thank you to the developers and communities whose work supports BeatNest.

| Project | How BeatNest uses it |
| --- | --- |
| [YouTube.js](https://github.com/LuanRT/YouTube.js) | The backend imports youtubei.js for YouTube Music browsing, search and playback resolution. |
| [BgUtils](https://github.com/LuanRT/BgUtils) | The frontend and backend import bgutils-js for playback token handling. |
| [MyMusic](https://github.com/mynkpdr/mymusic) | Implementation reference for streaming, byte ranges and session retries. Its MIT notice is included in the linked notices. |
| [Metrolist](https://github.com/MetrolistGroup/Metrolist) | Design and feature inspiration for the player, listening statistics, backups and integrations. |
| [LRCLIB](https://github.com/tranxuanthang/lrclib) | BeatNest calls the hosted lyrics API. Rights in lyrics remain with their respective holders. |

[InnerTubeX](https://github.com/MetrolistGroup/innertubex) appears in the architecture notes as an alternative Kotlin engine. The current backend uses YouTube.js.

## Application dependencies

React, React DOM, React Router, Zustand and Lucide power the frontend. Fastify, its CORS, static and WebSocket plugins, dotenv, jsdom and @napi-rs/canvas support the server. Vite builds the frontend.

See [third-party notices](THIRD_PARTY_NOTICES.md) for upstream credits and terms. References do not imply affiliation or endorsement.
