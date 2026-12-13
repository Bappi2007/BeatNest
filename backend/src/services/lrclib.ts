import type { LyricLine } from '../types.js';

const LRCLIB_BASE = 'https://lrclib.net/api';
const USER_AGENT = 'BeatNest/0.1.0 (https://github.com/Bappi2007/Metrolist-web)';

export interface LrcLibTrack {
  id: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

export interface LyricsResult {
  source: 'lrclib' | 'ytmusic' | 'none';
  synced: boolean;
  instrumental: boolean;
  lines: LyricLine[];
  plain: string | null;
}

export function cleanTrackMetadata(title: string, artist: string): { title: string; artist: string } {
  const cleanTitle = title
    .replace(/\s*[\(\[](?:official\s*(?:music\s*)?video|official\s*audio|lyric\s*video|lyrics|audio|hd|4k|from\s*"[^"]*"|remastered(?:\s*\d{4})?)[\)\]]/gi, '')
    .replace(/\s*-\s*(?:official\s*(?:audio|video)|lyrics)$/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?)\s+.+$/i, '')
    .trim();

  const cleanArtist = artist
    .split(',')[0]
    .replace(/\s*-\s*Topic$/i, '')
    .trim();

  return {
    title: cleanTitle || title.trim(),
    artist: cleanArtist || artist.trim(),
  };
}

export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const tagRegex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of lrc.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(tagRegex)];
    if (matches.length === 0) continue;
    const text = rawLine.replace(tagRegex, '').trim();
    for (const m of matches) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const fracRaw = m[3] || '0';
      const ms = fracRaw.length === 3 ? Number(fracRaw) : Number(fracRaw.padEnd(2, '0')) * 10;
      const timeMs = (min * 60 + sec) * 1000 + ms;
      lines.push({ timeMs, text });
    }
  }

  return lines.sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0));
}

export function lrcTrackToLyricsResult(item: LrcLibTrack): LyricsResult {
  if (item.instrumental) {
    return {
      source: 'lrclib',
      synced: false,
      instrumental: true,
      lines: [{ text: 'Instrumental' }],
      plain: 'Instrumental',
    };
  }
  if (item.syncedLyrics) {
    const lines = parseLrc(item.syncedLyrics);
    if (lines.length > 0) {
      return {
        source: 'lrclib',
        synced: true,
        instrumental: false,
        lines,
        plain: item.plainLyrics || lines.map((l) => l.text).join('\n'),
      };
    }
  }
  if (item.plainLyrics) {
    return {
      source: 'lrclib',
      synced: false,
      instrumental: false,
      lines: item.plainLyrics.split(/\r?\n/).map((text) => ({ text })),
      plain: item.plainLyrics,
    };
  }
  return { source: 'none', synced: false, instrumental: false, lines: [], plain: null };
}

async function fetchLrcJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export async function getFromLrcLib(params: {
  title: string;
  artist: string;
  album?: string;
  durationSec?: number;
}): Promise<LyricsResult | null> {
  const cleaned = cleanTrackMetadata(params.title, params.artist);
  if (!cleaned.title || !cleaned.artist) return null;

  // 1. Exact /api/get lookup (LRCLIB's fastest cached route)
  const getParams = new URLSearchParams({
    track_name: cleaned.title,
    artist_name: cleaned.artist,
  });
  if (params.album) getParams.set('album_name', params.album);
  if (params.durationSec && params.durationSec >= 1 && params.durationSec <= 3600) {
    getParams.set('duration', String(Math.round(params.durationSec)));
  }

  try {
    const exact = await fetchLrcJson<LrcLibTrack>(`${LRCLIB_BASE}/get?${getParams.toString()}`);
    if (exact && (exact.syncedLyrics || exact.plainLyrics || exact.instrumental)) {
      return lrcTrackToLyricsResult(exact);
    }
  } catch {
    // Fall through to search
  }

  // 2. Fallback /api/search when duration/album differs slightly
  try {
    const searchParams = new URLSearchParams({
      track_name: cleaned.title,
      artist_name: cleaned.artist,
    });
    let results = await fetchLrcJson<LrcLibTrack[]>(`${LRCLIB_BASE}/search?${searchParams.toString()}`);
    if (!results || results.length === 0) {
      results = await fetchLrcJson<LrcLibTrack[]>(
        `${LRCLIB_BASE}/search?q=${encodeURIComponent(`${cleaned.title} ${cleaned.artist}`)}`
      );
    }
    if (!results || results.length === 0) return null;

    const scored = results
      .filter((r) => r.syncedLyrics || r.plainLyrics || r.instrumental)
      .sort((a, b) => {
        const aSync = a.syncedLyrics ? 1 : 0;
        const bSync = b.syncedLyrics ? 1 : 0;
        if (aSync !== bSync) return bSync - aSync;
        if (params.durationSec && a.duration && b.duration) {
          return Math.abs(a.duration - params.durationSec) - Math.abs(b.duration - params.durationSec);
        }
        return 0;
      });

    if (scored.length > 0) {
      return lrcTrackToLyricsResult(scored[0]);
    }
  } catch {
    // Ignore upstream LRCLIB network errors
  }

  return null;
}

export async function searchLrcLib(query: string): Promise<LrcLibTrack[]> {
  if (!query.trim()) return [];
  const results = await fetchLrcJson<LrcLibTrack[]>(
    `${LRCLIB_BASE}/search?q=${encodeURIComponent(query.trim())}`
  );
  return (results || []).filter((r) => r.syncedLyrics || r.plainLyrics || r.instrumental).slice(0, 15);
}

export async function getLrcLibById(id: number): Promise<LyricsResult | null> {
  const item = await fetchLrcJson<LrcLibTrack>(`${LRCLIB_BASE}/get/${id}`);
  if (!item) return null;
  return lrcTrackToLyricsResult(item);
}
