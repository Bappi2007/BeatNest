import type { FastifyInstance } from 'fastify';
import { Readable } from 'node:stream';
import { buildURL, getHeaders } from 'bgutils-js/utils';
import {
  getAlbumDetails,
  getArtistDetails,
  getExploreFeed,
  getHomeFeed,
  getPlaylistDetails,
  getPoTokenChallenge,
  getSearchSuggestions,
  getUpNextQueue,
  isYouTubeAuthenticated,
  renewInnertubeSession,
  searchMusic,
  setPoTokenSession,
  setYouTubeCookie,
} from '../services/innertube.js';
import { getLrcLibById, searchLrcLib } from '../services/lrclib.js';
import { resetPoToken } from '../services/pot.js';
import { clearStreamCache, getTrackLyrics, resolveAudioStream } from '../services/streamProxy.js';
import {
  addTrackToPlaylist,
  createPlaylist,
  exportBackup,
  getListeningStats,
  getLocalPlaylist,
  importBackup,
  isSongLiked,
  listHistory,
  listLikedSongs,
  listPlaylists,
  recordHistory,
  removeTrackFromPlaylist,
  saveCachedLyrics,
  setLikedSong,
  setSetting,
} from '../services/database.js';
import type { NormalizedTrack } from '../types.js';

export async function registerMusicRoutes(app: FastifyInstance) {
  // Auth & YouTube Cookie Management
  app.get('/api/auth/status', async () => {
    return {
      youtubeConnected: isYouTubeAuthenticated(),
      appAuthRequired: Boolean(process.env.APP_AUTH_TOKEN),
    };
  });

  app.post('/api/auth/login', async (req, reply) => {
    const token = process.env.APP_AUTH_TOKEN;
    if (!token) return { ok: true, token: '' };
    const body = (req.body || {}) as { password?: string };
    if (body.password !== token) {
      return reply.code(401).send({ error: 'Invalid password' });
    }
    return { ok: true, token };
  });

  app.post('/api/auth/youtube', async (req, reply) => {
    const body = (req.body || {}) as { cookie?: string };
    if (!body.cookie || !body.cookie.trim()) {
      return reply.code(400).send({ error: 'Cookie string is required' });
    }
    await setYouTubeCookie(body.cookie);
    setSetting('youtube_cookie', body.cookie.trim());
    return { ok: true, youtubeConnected: true };
  });

  app.delete('/api/auth/youtube', async () => {
    await setYouTubeCookie(null);
    setSetting('youtube_cookie', null);
    return { ok: true, youtubeConnected: false };
  });

  // Browser-assisted BotGuard PO Token endpoints
  app.get('/api/potoken/challenge', async () => {
    return getPoTokenChallenge();
  });

  app.post('/api/potoken/generate-it', async (req, reply) => {
    const body = (req.body || {}) as { botguardResponse?: string };
    if (!body.botguardResponse) {
      return reply.code(400).send({ error: 'botguardResponse is required' });
    }
    const res = await fetch(buildURL('GenerateIT', true), {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(['O43z0dpjhgX20SCx4KAo', body.botguardResponse]),
    });
    const data = await res.json();
    return data;
  });

  app.post('/api/potoken/save', async (req, reply) => {
    const body = (req.body || {}) as { poToken?: string; visitorData?: string };
    if (!body.poToken) {
      return reply.code(400).send({ error: 'poToken is required' });
    }
    await setPoTokenSession(body.poToken, body.visitorData);
    clearStreamCache();
    return { ok: true };
  });

  // Browse & Search
  app.get('/api/home', async () => {
    return getHomeFeed();
  });

  app.get('/api/explore', async () => {
    return getExploreFeed();
  });

  app.get('/api/search', async (req, reply) => {
    const { q, filter } = req.query as { q?: string; filter?: string };
    if (!q || !q.trim()) {
      return reply.code(400).send({ error: 'Query parameter q is required' });
    }
    return searchMusic(q.trim(), filter);
  });

  app.get('/api/search/suggestions', async (req) => {
    const { q } = req.query as { q?: string };
    if (!q || !q.trim()) return { suggestions: [] };
    const suggestions = await getSearchSuggestions(q.trim());
    return { suggestions };
  });

  app.get('/api/album/:id', async (req) => {
    const { id } = req.params as { id: string };
    return getAlbumDetails(id);
  });

  app.get('/api/artist/:id', async (req) => {
    const { id } = req.params as { id: string };
    return getArtistDetails(id);
  });

  app.get('/api/playlist/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    if (id.startsWith('local_')) {
      const local = getLocalPlaylist(id);
      if (!local) return reply.code(404).send({ error: 'Playlist not found' });
      return local;
    }
    return getPlaylistDetails(id);
  });

  app.post('/api/queue/next', async (req, reply) => {
    const body = (req.body || {}) as { videoId?: string; playlistId?: string };
    if (!body.videoId) {
      return reply.code(400).send({ error: 'videoId is required' });
    }
    const tracks = await getUpNextQueue(body.videoId, body.playlistId);
    return { tracks };
  });

  // Stream Info & Range-Aware Audio Proxy
  app.get('/api/stream/:videoId/info', async (req) => {
    const { videoId } = req.params as { videoId: string };
    const { quality } = req.query as { quality?: 'high' | 'medium' | 'low' };
    const stream = await resolveAudioStream(videoId, quality || 'high');
    return {
      videoId: stream.videoId,
      mimeType: stream.mimeType,
      contentLength: stream.contentLength,
      bitrate: stream.bitrate,
      durationSec: stream.durationSec,
      title: stream.title,
      artist: stream.artist,
      thumbnail: stream.thumbnail,
    };
  });

  app.get('/api/stream/:videoId', async (req, reply) => {
    const { videoId } = req.params as { videoId: string };
    const { quality, pot } = req.query as { quality?: 'high' | 'medium' | 'low'; pot?: string };

    const CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB crosses the 1 MB gate immediately so bad sessions are renewed before playback starts
    const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    const start = match?.[1] ? Number(match[1]) : 0;
    const requestedEnd = match?.[2] ? Number(match[2]) : undefined;

    let resolved: Awaited<ReturnType<typeof resolveAudioStream>> | null = null;
    let upstream: Response | null = null;
    let end = 0;

    // mymusic-style retry loop: retry stale URL once, then rebuild session & PO token minter up to 6 attempts
    for (let attempt = 1; ; attempt++) {
      try {
        // Ignore a potentially bad client-supplied pot on retry and let pot.ts mint a fresh one
        const potToUse = attempt === 1 ? pot : undefined;
        resolved = await resolveAudioStream(videoId, quality || 'high', potToUse);
        const total = resolved.contentLength;
        if (total !== undefined && start >= total) {
          reply.code(416).header('content-range', `bytes */${total}`);
          return reply.send();
        }
        end = Math.min(
          requestedEnd ?? Infinity,
          start + CHUNK_SIZE - 1,
          total !== undefined ? total - 1 : Infinity
        );
        upstream = await fetch(resolved.url, {
          headers: { Range: `bytes=${start}-${end}` },
        });
        if (upstream.ok) break;
        throw new Error(`upstream ${upstream.status}`);
      } catch (err: any) {
        clearStreamCache(videoId);
        if (attempt >= 8) {
          return reply.code(502).send({ error: err?.message || 'Stream failed' });
        }
        resetPoToken();
        await renewInnertubeSession();
      }
    }

    const total = resolved!.contentLength;
    const contentRange =
      upstream!.headers.get('content-range') ||
      (total !== undefined ? `bytes ${start}-${end}/${total}` : undefined);
    const contentLength = upstream!.headers.get('content-length') || String(end - start + 1);

    reply.code(206);
    reply.header('content-type', resolved!.mimeType);
    reply.header('accept-ranges', 'bytes');
    reply.header('content-length', contentLength);
    if (contentRange) reply.header('content-range', contentRange);
    reply.header('cache-control', 'no-store');

    if (!upstream!.body) {
      return reply.code(502).send({ error: 'Empty upstream stream' });
    }
    return reply.send(Readable.fromWeb(upstream!.body as any));
  });

  app.get('/api/lyrics/search', async (req) => {
    const { q } = req.query as { q?: string };
    if (!q || !q.trim()) return { results: [] };
    const results = await searchLrcLib(q.trim());
    return {
      results: results.map((r) => ({
        id: r.id,
        trackName: r.trackName,
        artistName: r.artistName,
        albumName: r.albumName,
        duration: r.duration,
        synced: Boolean(r.syncedLyrics),
        instrumental: Boolean(r.instrumental),
      })),
    };
  });

  app.post('/api/lyrics/:videoId/select', async (req, reply) => {
    const { videoId } = req.params as { videoId: string };
    const body = (req.body || {}) as { lrcId?: number };
    if (!body.lrcId) return reply.code(400).send({ error: 'lrcId is required' });
    const result = await getLrcLibById(body.lrcId);
    if (!result) return reply.code(404).send({ error: 'Lyrics entry not found' });
    saveCachedLyrics(videoId, result);
    return result;
  });

  app.get('/api/lyrics/:videoId', async (req) => {
    const { videoId } = req.params as { videoId: string };
    const { title, artist, album, duration, refresh } = req.query as {
      title?: string;
      artist?: string;
      album?: string;
      duration?: string;
      refresh?: string;
    };
    return getTrackLyrics(videoId, {
      title,
      artist,
      album,
      durationSec: duration ? Number(duration) : undefined,
      refresh: refresh === '1',
    });
  });

  app.get('/api/artwork', async (req, reply) => {
    const { url } = req.query as { url?: string };
    if (!url || (!url.startsWith('https://lh3.googleusercontent.com') && !url.startsWith('https://i.ytimg.com'))) {
      return reply.code(400).send({ error: 'Invalid artwork URL' });
    }
    const res = await fetch(url);
    if (!res.ok || !res.body) return reply.code(res.status || 502).send();
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    reply.header('content-type', contentType);
    reply.header('cache-control', 'public, max-age=86400');
    return reply.send(Readable.fromWeb(res.body as any));
  });

  // Local Library & History
  app.get('/api/library/songs', async (req) => {
    const { sort } = req.query as { sort?: string };
    return { songs: listLikedSongs(sort) };
  });

  app.get('/api/library/songs/:videoId/liked', async (req) => {
    const { videoId } = req.params as { videoId: string };
    return { liked: isSongLiked(videoId) };
  });

  app.post('/api/library/songs/:videoId/like', async (req) => {
    const { videoId } = req.params as { videoId: string };
    const body = (req.body || {}) as { liked: boolean; song?: NormalizedTrack };
    setLikedSong(videoId, Boolean(body.liked), body.song);
    return { ok: true, liked: Boolean(body.liked) };
  });

  app.get('/api/library/playlists', async () => {
    return { playlists: listPlaylists() };
  });

  app.post('/api/library/playlists', async (req, reply) => {
    const body = (req.body || {}) as { name?: string; description?: string };
    if (!body.name?.trim()) {
      return reply.code(400).send({ error: 'Playlist name is required' });
    }
    return createPlaylist(body.name.trim(), body.description?.trim() || '');
  });

  app.post('/api/library/playlists/:id/tracks', async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = (req.body || {}) as { song?: NormalizedTrack };
    if (!body.song?.videoId) {
      return reply.code(400).send({ error: 'song with videoId is required' });
    }
    addTrackToPlaylist(id, body.song);
    return { ok: true };
  });

  app.delete('/api/library/playlists/:id/tracks/:videoId', async (req) => {
    const { id, videoId } = req.params as { id: string; videoId: string };
    removeTrackFromPlaylist(id, videoId);
    return { ok: true };
  });

  app.get('/api/history', async (req) => {
    const { limit } = req.query as { limit?: string };
    return { tracks: listHistory(Number(limit || 50)) };
  });

  app.post('/api/history', async (req, reply) => {
    const body = (req.body || {}) as { song?: NormalizedTrack; playedSeconds?: number };
    if (!body.song?.videoId) {
      return reply.code(400).send({ error: 'song with videoId is required' });
    }
    recordHistory(body.song, body.playedSeconds || 0);
    return { ok: true };
  });

  // Listening Stats (Metrolist StatsScreen)
  app.get('/api/stats', async () => {
    return getListeningStats();
  });

  // Backup & Restore (Metrolist BackupRestoreScreen)
  app.get('/api/backup/export', async () => {
    return exportBackup();
  });

  app.post('/api/backup/import', async (req) => {
    const body = (req.body || {}) as {
      likedSongs?: NormalizedTrack[];
      playlists?: { name: string; description?: string; tracks?: NormalizedTrack[] }[];
    };
    return importBackup(body);
  });

  // ListenBrainz Scrobbling Relay (Metrolist IntegrationsScreen)
  app.post('/api/scrobble/listenbrainz', async (req, reply) => {
    const body = (req.body || {}) as { token?: string; track?: NormalizedTrack };
    if (!body.token || !body.track?.title) {
      return reply.code(400).send({ error: 'token and track are required' });
    }
    const res = await fetch('https://api.listenbrainz.org/1/submit-listens', {
      method: 'POST',
      headers: {
        Authorization: `Token ${body.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        listen_type: 'single',
        payload: [
          {
            listened_at: Math.floor(Date.now() / 1000),
            track_metadata: {
              artist_name: body.track.artists?.map((a) => a.name).join(', ') || 'Unknown Artist',
              track_name: body.track.title,
              release_name: body.track.album?.name || undefined,
            },
          },
        ],
      }),
    });
    if (!res.ok) {
      return reply.code(res.status).send({ error: 'ListenBrainz submit failed' });
    }
    return { ok: true };
  });
}
