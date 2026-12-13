import { getInnertube, getStreamInnertube } from './innertube.js';
import { getFromLrcLib, type LyricsResult } from './lrclib.js';
import { getCachedLyrics, saveCachedLyrics } from './database.js';
import { mintPoToken, resetPoToken } from './pot.js';
import type { LyricLine } from '../types.js';

export interface ResolvedStream {
  videoId: string;
  url: string;
  mimeType: string;
  contentLength?: number;
  bitrate?: number;
  durationSec?: number;
  title: string;
  artist: string;
  thumbnail?: string;
  expiresAt: number;
}

const streamCache = new Map<string, ResolvedStream>();

function extractExpiryMs(url: string): number {
  try {
    const parsed = new URL(url);
    const expireSec = Number(parsed.searchParams.get('expire'));
    if (!Number.isNaN(expireSec) && expireSec > 0) {
      // Refresh 5 minutes before actual YouTube expiry
      return expireSec * 1000 - 5 * 60 * 1000;
    }
  } catch {
    // Ignore malformed URL
  }
  return Date.now() + 30 * 60 * 1000;
}

export function clearStreamCache(videoId?: string): void {
  if (videoId) {
    for (const key of streamCache.keys()) {
      if (key.startsWith(`${videoId}:`)) streamCache.delete(key);
    }
  } else {
    streamCache.clear();
  }
}

export async function resolveAudioStream(
  videoId: string,
  quality: 'high' | 'medium' | 'low' = 'high',
  explicitPot?: string
): Promise<ResolvedStream> {
  const cacheKey = `${videoId}:${quality}`;
  const cached = streamCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    if (explicitPot && !cached.url.includes('pot=')) {
      return { ...cached, url: `${cached.url}&pot=${encodeURIComponent(explicitPot)}` };
    }
    return cached;
  }

  // Use cookie-free stream client so player extraction always matches anonymous BotGuard PO tokens
  const yt = await getStreamInnertube();
  let info = await yt.getBasicInfo(videoId, { client: 'YTMUSIC' });
  if (info.playability_status?.status !== 'OK') {
    info = await yt.getBasicInfo(videoId, { client: 'MWEB' });
  }

  const adaptive = (info.streaming_data?.adaptive_formats || []).filter(
    (f: any) => f.has_audio && !f.has_video
  );
  const candidates =
    adaptive.length > 0
      ? adaptive
      : (info.streaming_data?.formats || []).filter((f: any) => f.has_audio);

  if (candidates.length === 0) {
    throw new Error(`No audio formats available for ${videoId}`);
  }

  const sorted = [...candidates].sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
  // Prefer audio/mp4 (AAC) for universal browser compatibility (Chrome, Safari, Firefox) like mymusic
  const mp4Candidates = sorted.filter((f: any) => String(f.mime_type || '').startsWith('audio/mp4'));
  const pool = mp4Candidates.length > 0 ? mp4Candidates : sorted;
  const format =
    quality === 'low'
      ? pool[pool.length - 1]
      : quality === 'medium'
        ? pool[Math.floor(pool.length / 2)]
        : pool[0];

  let url = await format.decipher(yt.session.player);
  // googlevideo requires a videoId-bound PO token; never reuse a visitorData-only token here
  let pot = explicitPot;
  if (!pot) {
    try {
      pot = await mintPoToken(videoId);
    } catch {
      resetPoToken();
    }
  }
  if (url && pot && !url.includes('pot=')) {
    url += `&pot=${encodeURIComponent(pot)}`;
  }

  if (!url) {
    throw new Error(`Unable to resolve audio stream URL for ${videoId}`);
  }

  const basic = info.basic_info;
  const thumbs = basic?.thumbnail || [];
  const bestThumb = thumbs[thumbs.length - 1]?.url;
  const durationSec = typeof basic?.duration === 'number' ? basic.duration : undefined;
  const estimatedSize =
    typeof format.content_length === 'number'
      ? format.content_length
      : durationSec && format.bitrate
        ? Math.round((format.bitrate / 8) * durationSec)
        : undefined;

  const resolved: ResolvedStream = {
    videoId,
    url,
    mimeType: String(format.mime_type || 'audio/mp4').split(';')[0],
    contentLength: estimatedSize,
    bitrate: typeof format.bitrate === 'number' ? format.bitrate : undefined,
    durationSec,
    title: basic?.title || 'Unknown Track',
    artist: basic?.author || 'Unknown Artist',
    thumbnail: bestThumb,
    expiresAt: extractExpiryMs(url),
  };

  streamCache.set(cacheKey, resolved);
  return resolved;
}

async function getYouTubeLyrics(videoId: string): Promise<LyricsResult | null> {
  const yt = await getInnertube();
  try {
    const lyrics = await yt.music.getLyrics(videoId);
    if (!lyrics) return null;

    const rawLines = (lyrics as any).lines;
    if (Array.isArray(rawLines) && rawLines.length > 0) {
      const lines: LyricLine[] = rawLines.map((line: any) => ({
        timeMs: typeof line.start_time_ms === 'number' ? line.start_time_ms : undefined,
        text: String(line.text || ''),
      }));
      return {
        source: 'ytmusic',
        synced: lines.some((l) => typeof l.timeMs === 'number'),
        instrumental: false,
        lines,
        plain: lines.map((l) => l.text).join('\n'),
      };
    }

    const plainText = (lyrics as any).description?.toString?.() || null;
    if (plainText) {
      return {
        source: 'ytmusic',
        synced: false,
        instrumental: false,
        lines: plainText.split('\n').map((text: string) => ({ text })),
        plain: plainText,
      };
    }
  } catch {
    // Lyrics unavailable on YouTube Music
  }
  return null;
}

export async function getTrackLyrics(
  videoId: string,
  meta?: { title?: string; artist?: string; album?: string; durationSec?: number; refresh?: boolean }
): Promise<LyricsResult> {
  if (!meta?.refresh) {
    const cached = getCachedLyrics(videoId);
    if (cached && (cached.lines.length > 0 || cached.instrumental)) {
      return cached;
    }
  }

  let lrcResult: LyricsResult | null = null;
  if (meta?.title && meta?.artist) {
    lrcResult = await getFromLrcLib({
      title: meta.title,
      artist: meta.artist,
      album: meta.album,
      durationSec: meta.durationSec,
    });
  }

  if (lrcResult && (lrcResult.synced || lrcResult.instrumental)) {
    saveCachedLyrics(videoId, lrcResult);
    return lrcResult;
  }

  const ytResult = await getYouTubeLyrics(videoId);
  if (ytResult && ytResult.synced) {
    saveCachedLyrics(videoId, ytResult);
    return ytResult;
  }

  const best = lrcResult || ytResult || { source: 'none' as const, synced: false, instrumental: false, lines: [], plain: null };
  if (best.lines.length > 0 || best.instrumental) {
    saveCachedLyrics(videoId, best);
  }
  return best;
}
