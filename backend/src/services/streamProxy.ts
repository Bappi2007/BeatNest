import { getActivePoToken, getInnertube } from './innertube.js';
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

export function clearStreamCache(): void {
  streamCache.clear();
}

export async function resolveAudioStream(
  videoId: string,
  quality: 'high' | 'medium' | 'low' = 'high'
): Promise<ResolvedStream> {
  const cacheKey = `${videoId}:${quality}`;
  const cached = streamCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const yt = await getInnertube();
  const info = await yt.music.getInfo(videoId);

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
  const format =
    quality === 'low'
      ? sorted[sorted.length - 1]
      : quality === 'medium'
        ? sorted[Math.floor(sorted.length / 2)]
        : sorted[0];

  let url = await format.decipher(yt.session.player);
  const pot = getActivePoToken();
  if (url && pot && !url.includes('pot=')) {
    url += `&pot=${encodeURIComponent(pot)}`;
  }

  if (!url) {
    throw new Error(`Unable to resolve audio stream URL for ${videoId}`);
  }

  const basic = info.basic_info;
  const thumbs = basic?.thumbnail || [];
  const bestThumb = thumbs[thumbs.length - 1]?.url;

  const resolved: ResolvedStream = {
    videoId,
    url,
    mimeType: format.mime_type || 'audio/webm',
    contentLength: typeof format.content_length === 'number' ? format.content_length : undefined,
    bitrate: typeof format.bitrate === 'number' ? format.bitrate : undefined,
    durationSec: typeof basic?.duration === 'number' ? basic.duration : undefined,
    title: basic?.title || 'Unknown Track',
    artist: basic?.author || 'Unknown Artist',
    thumbnail: bestThumb,
    expiresAt: extractExpiryMs(url),
  };

  streamCache.set(cacheKey, resolved);
  return resolved;
}

export async function getTrackLyrics(videoId: string): Promise<{
  synced: boolean;
  lines: LyricLine[];
  plain: string | null;
}> {
  const yt = await getInnertube();
  try {
    const lyrics = await yt.music.getLyrics(videoId);
    if (!lyrics) {
      return { synced: false, lines: [], plain: null };
    }

    const rawLines = (lyrics as any).lines;
    if (Array.isArray(rawLines) && rawLines.length > 0) {
      const lines: LyricLine[] = rawLines.map((line: any) => ({
        timeMs: typeof line.start_time_ms === 'number' ? line.start_time_ms : undefined,
        text: String(line.text || ''),
      }));
      return {
        synced: lines.some((l) => typeof l.timeMs === 'number'),
        lines,
        plain: lines.map((l) => l.text).join('\n'),
      };
    }

    const plainText = (lyrics as any).description?.toString?.() || null;
    if (plainText) {
      return {
        synced: false,
        lines: plainText.split('\n').map((text: string) => ({ text })),
        plain: plainText,
      };
    }
  } catch {
    // Lyrics are unavailable for many tracks; return empty cleanly
  }

  return { synced: false, lines: [], plain: null };
}
