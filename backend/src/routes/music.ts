import type { FastifyInstance } from 'fastify';
import { Readable } from 'node:stream';
import {
  getAlbumDetails,
  getArtistDetails,
  getExploreFeed,
  getHomeFeed,
  getPlaylistDetails,
  getSearchSuggestions,
  getUpNextQueue,
  isYouTubeAuthenticated,
  searchMusic,
  setYouTubeCookie,
} from '../services/innertube.js';
import { getTrackLyrics, resolveAudioStream } from '../services/streamProxy.js';
import {
  addTrackToPlaylist,
  createPlaylist,
  getLocalPlaylist,
  isSongLiked,
  listHistory,
  listLikedSongs,
  listPlaylists,
  recordHistory,
  removeTrackFromPlaylist,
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
    const { quality } = req.query as { quality?: 'high' | 'medium' | 'low' };
    const resolved = await resolveAudioStream(videoId, quality || 'high');

    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    };
    if (req.headers.range) {
      headers['Range'] = req.headers.range;
    }

    const upstream = await fetch(resolved.url, { headers });
    if (!upstream.ok && upstream.status !== 206) {
      return reply.code(upstream.status).send({ error: 'Upstream stream error' });
    }

    reply.code(upstream.status);
    const passthroughHeaders = [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
    ];
    for (const h of passthroughHeaders) {
      const val = upstream.headers.get(h);
      if (val) reply.header(h, val);
    }
    if (!upstream.headers.get('accept-ranges')) {
      reply.header('accept-ranges', 'bytes');
    }
    reply.header('cache-control', 'no-store');

    if (!upstream.body) {
      return reply.code(502).send({ error: 'Empty upstream stream' });
    }

    return reply.send(Readable.fromWeb(upstream.body as any));
  });

  app.get('/api/lyrics/:videoId', async (req) => {
    const { videoId } = req.params as { videoId: string };
    return getTrackLyrics(videoId);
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
}
