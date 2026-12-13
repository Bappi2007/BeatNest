import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { NormalizedTrack } from '../types.js';

const DB_PATH = process.env.DB_PATH || './data/metro.db';

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!db) {
    const dir = path.dirname(path.resolve(DB_PATH));
    fs.mkdirSync(dir, { recursive: true });
    db = new DatabaseSync(path.resolve(DB_PATH));
    db.exec(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS liked_songs (
        video_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        artists_json TEXT NOT NULL,
        album_json TEXT,
        duration_sec INTEGER,
        duration_text TEXT,
        thumbnails_json TEXT NOT NULL,
        is_explicit INTEGER DEFAULT 0,
        liked_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT DEFAULT '',
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS playlist_tracks (
        playlist_id TEXT NOT NULL,
        video_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        track_json TEXT NOT NULL,
        added_at INTEGER NOT NULL,
        PRIMARY KEY (playlist_id, video_id),
        FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS play_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        video_id TEXT NOT NULL,
        track_json TEXT NOT NULL,
        played_seconds INTEGER DEFAULT 0,
        played_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS lyrics_cache (
        video_id TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        synced INTEGER DEFAULT 0,
        instrumental INTEGER DEFAULT 0,
        lines_json TEXT NOT NULL,
        plain TEXT,
        updated_at INTEGER NOT NULL
      );
    `);
  }
  return db;
}

export function listLikedSongs(sort: string = 'recent'): NormalizedTrack[] {
  const order =
    sort === 'title' ? 'title ASC' : 'liked_at DESC';
  const rows = getDb()
    .prepare(`SELECT * FROM liked_songs ORDER BY ${order}`)
    .all() as any[];

  return rows.map((row) => ({
    videoId: row.video_id,
    title: row.title,
    artists: JSON.parse(row.artists_json || '[]'),
    album: row.album_json ? JSON.parse(row.album_json) : undefined,
    durationSec: row.duration_sec ?? undefined,
    durationText: row.duration_text ?? undefined,
    thumbnails: JSON.parse(row.thumbnails_json || '[]'),
    isExplicit: Boolean(row.is_explicit),
  }));
}

export function setLikedSong(videoId: string, liked: boolean, song?: NormalizedTrack): void {
  const database = getDb();
  if (!liked) {
    database.prepare('DELETE FROM liked_songs WHERE video_id = ?').run(videoId);
    return;
  }
  if (!song) return;
  database
    .prepare(
      `INSERT OR REPLACE INTO liked_songs
       (video_id, title, artists_json, album_json, duration_sec, duration_text, thumbnails_json, is_explicit, liked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      videoId,
      song.title,
      JSON.stringify(song.artists || []),
      song.album ? JSON.stringify(song.album) : null,
      song.durationSec ?? null,
      song.durationText ?? null,
      JSON.stringify(song.thumbnails || []),
      song.isExplicit ? 1 : 0,
      Date.now()
    );
}

export function isSongLiked(videoId: string): boolean {
  const row = getDb()
    .prepare('SELECT 1 FROM liked_songs WHERE video_id = ?')
    .get(videoId);
  return Boolean(row);
}

export function listPlaylists() {
  const rows = getDb()
    .prepare(
      `SELECT p.*, COUNT(pt.video_id) AS track_count
       FROM playlists p
       LEFT JOIN playlist_tracks pt ON p.id = pt.playlist_id
       GROUP BY p.id
       ORDER BY p.created_at DESC`
    )
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    trackCount: r.track_count,
    createdAt: r.created_at,
  }));
}

export function createPlaylist(name: string, description = '') {
  const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const createdAt = Date.now();
  getDb()
    .prepare('INSERT INTO playlists (id, name, description, created_at) VALUES (?, ?, ?, ?)')
    .run(id, name, description, createdAt);
  return { id, name, description, trackCount: 0, createdAt };
}

export function getLocalPlaylist(id: string) {
  const playlist = getDb().prepare('SELECT * FROM playlists WHERE id = ?').get(id) as any;
  if (!playlist) return null;
  const tracks = getDb()
    .prepare('SELECT track_json FROM playlist_tracks WHERE playlist_id = ? ORDER BY position ASC, added_at ASC')
    .all(id) as any[];
  return {
    id: playlist.id,
    title: playlist.name,
    subtitle: playlist.description || 'Local Playlist',
    thumbnails: [],
    tracks: tracks.map((t) => JSON.parse(t.track_json)),
  };
}

export function addTrackToPlaylist(playlistId: string, track: NormalizedTrack) {
  const database = getDb();
  const maxRow = database
    .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM playlist_tracks WHERE playlist_id = ?')
    .get(playlistId) as any;
  const nextPos = (maxRow?.max_pos ?? -1) + 1;
  database
    .prepare(
      `INSERT OR REPLACE INTO playlist_tracks (playlist_id, video_id, position, track_json, added_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(playlistId, track.videoId, nextPos, JSON.stringify(track), Date.now());
}

export function removeTrackFromPlaylist(playlistId: string, videoId: string) {
  getDb()
    .prepare('DELETE FROM playlist_tracks WHERE playlist_id = ? AND video_id = ?')
    .run(playlistId, videoId);
}

export function listHistory(limit = 50): NormalizedTrack[] {
  const rows = getDb()
    .prepare('SELECT track_json FROM play_history ORDER BY played_at DESC LIMIT ?')
    .all(limit) as any[];
  return rows.map((r) => JSON.parse(r.track_json));
}

export function recordHistory(track: NormalizedTrack, playedSeconds = 0) {
  getDb()
    .prepare('INSERT INTO play_history (video_id, track_json, played_seconds, played_at) VALUES (?, ?, ?, ?)')
    .run(track.videoId, JSON.stringify(track), playedSeconds, Date.now());
}

export function getSetting(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as any;
  return row ? String(row.value) : null;
}

export function setSetting(key: string, value: string | null) {
  if (value === null) {
    getDb().prepare('DELETE FROM settings WHERE key = ?').run(key);
  } else {
    getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  }
}

export function getListeningStats() {
  const rows = getDb()
    .prepare('SELECT video_id, track_json, played_seconds, played_at FROM play_history ORDER BY played_at DESC')
    .all() as any[];

  const songCounts = new Map<string, { track: NormalizedTrack; count: number; seconds: number }>();
  const artistCounts = new Map<string, { name: string; count: number }>();
  let totalSeconds = 0;

  for (const row of rows) {
    const track = JSON.parse(row.track_json) as NormalizedTrack;
    const sec = Number(row.played_seconds || track.durationSec || 0);
    totalSeconds += sec;

    const existing = songCounts.get(row.video_id);
    if (existing) {
      existing.count += 1;
      existing.seconds += sec;
    } else {
      songCounts.set(row.video_id, { track, count: 1, seconds: sec });
    }

    for (const artist of track.artists || []) {
      if (!artist.name) continue;
      const a = artistCounts.get(artist.name);
      if (a) a.count += 1;
      else artistCounts.set(artist.name, { name: artist.name, count: 1 });
    }
  }

  return {
    totalPlays: rows.length,
    totalSeconds,
    topSongs: [...songCounts.values()].sort((a, b) => b.count - a.count).slice(0, 20),
    topArtists: [...artistCounts.values()].sort((a, b) => b.count - a.count).slice(0, 15),
  };
}

export function exportBackup() {
  const likedSongs = listLikedSongs('recent');
  const playlists = listPlaylists().map((p) => ({
    ...p,
    tracks: getLocalPlaylist(p.id)?.tracks || [],
  }));
  const history = listHistory(200);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    likedSongs,
    playlists,
    history,
  };
}

export function importBackup(data: {
  likedSongs?: NormalizedTrack[];
  playlists?: { name: string; description?: string; tracks?: NormalizedTrack[] }[];
}) {
  let importedSongs = 0;
  let importedPlaylists = 0;
  for (const song of data.likedSongs || []) {
    if (song?.videoId) {
      setLikedSong(song.videoId, true, song);
      importedSongs++;
    }
  }
  for (const pl of data.playlists || []) {
    if (pl?.name) {
      const created = createPlaylist(pl.name, pl.description || '');
      for (const track of pl.tracks || []) {
        if (track?.videoId) addTrackToPlaylist(created.id, track);
      }
      importedPlaylists++;
    }
  }
  return { importedSongs, importedPlaylists };
}

export function getCachedLyrics(videoId: string) {
  const row = getDb().prepare('SELECT * FROM lyrics_cache WHERE video_id = ?').get(videoId) as any;
  if (!row) return null;
  return {
    source: row.source as 'lrclib' | 'ytmusic' | 'none',
    synced: Boolean(row.synced),
    instrumental: Boolean(row.instrumental),
    lines: JSON.parse(row.lines_json || '[]'),
    plain: row.plain ?? null,
  };
}

export function saveCachedLyrics(
  videoId: string,
  data: { source: string; synced: boolean; instrumental: boolean; lines: any[]; plain: string | null }
) {
  getDb()
    .prepare(
      `INSERT OR REPLACE INTO lyrics_cache (video_id, source, synced, instrumental, lines_json, plain, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      videoId,
      data.source,
      data.synced ? 1 : 0,
      data.instrumental ? 1 : 0,
      JSON.stringify(data.lines || []),
      data.plain ?? null,
      Date.now()
    );
}
