import vm from 'node:vm';
import { Innertube, Platform, UniversalCache } from 'youtubei.js';
import type { NormalizedItem, NormalizedShelf, NormalizedTrack, Thumbnail } from '../types.js';

// Register JS evaluator required by youtubei.js v16+ for deciphering player URLs
Platform.shim.eval = async (data: any, env: Record<string, any>) => {
  const properties: string[] = [];
  if (env.n) {
    properties.push(`n: exportedVars.nFunction(${JSON.stringify(env.n)})`);
  }
  if (env.sig) {
    properties.push(`sig: exportedVars.sigFunction(${JSON.stringify(env.sig)})`);
  }
  const code = `(() => {\n${data.output}\nreturn { ${properties.join(', ')} };\n})()`;
  return vm.runInNewContext(code);
};

let ytInstance: Innertube | null = null;
let activeCookie: string | null = null;
let activePoToken: string | null = null;
let activeVisitorData: string | null = null;

export async function getInnertube(): Promise<Innertube> {
  if (!ytInstance) {
    ytInstance = await Innertube.create({
      cache: new UniversalCache(false),
      cookie: activeCookie || undefined,
      po_token: activePoToken || undefined,
      visitor_data: activeVisitorData || undefined,
    });
  }
  return ytInstance;
}

export async function setYouTubeCookie(cookie: string | null): Promise<void> {
  activeCookie = cookie && cookie.trim().length > 0 ? cookie.trim() : null;
  ytInstance = await Innertube.create({
    cache: new UniversalCache(false),
    cookie: activeCookie || undefined,
    po_token: activePoToken || undefined,
    visitor_data: activeVisitorData || undefined,
  });
}

export async function setPoTokenSession(poToken: string, visitorData?: string): Promise<void> {
  activePoToken = poToken;
  if (visitorData) activeVisitorData = visitorData;
  ytInstance = await Innertube.create({
    cache: new UniversalCache(false),
    cookie: activeCookie || undefined,
    po_token: activePoToken,
    visitor_data: activeVisitorData || undefined,
  });
}

export function getActivePoToken(): string | null {
  return activePoToken;
}

export async function getPoTokenChallenge() {
  const yt = await getInnertube();
  const visitorData = yt.session.context.client.visitorData || '';
  const challenge = await yt.getAttestationChallenge('ENGAGEMENT_TYPE_UNBOUND');
  const bg = (challenge as any).bg_challenge;
  if (!bg) throw new Error('BotGuard challenge unavailable');

  let interpreterJs = bg.interpreter_javascript?.private_do_not_access_or_else_safe_script_wrapped_value || '';
  if (!interpreterJs && bg.interpreter_url?.private_do_not_access_or_else_trusted_resource_url_wrapped_value) {
    const rawUrl = String(bg.interpreter_url.private_do_not_access_or_else_trusted_resource_url_wrapped_value);
    const fullUrl = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
    const res = await fetch(fullUrl);
    interpreterJs = await res.text();
  }

  return {
    visitorData,
    program: String(bg.program),
    globalName: String(bg.global_name),
    interpreterJs,
  };
}

export function isYouTubeAuthenticated(): boolean {
  return Boolean(activeCookie);
}

function toThumbnails(raw: any): Thumbnail[] {
  const list = raw?.contents || raw || [];
  if (!Array.isArray(list)) return [];
  return list
    .filter((t: any) => t?.url)
    .map((t: any) => ({
      url: String(t.url),
      width: typeof t.width === 'number' ? t.width : undefined,
      height: typeof t.height === 'number' ? t.height : undefined,
    }));
}

function parseDurationToSeconds(text?: string): number | undefined {
  if (!text) return undefined;
  const parts = text.split(':').map((n) => Number(n));
  if (parts.some(Number.isNaN)) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

function parseArtistsFromText(text?: string): { name: string }[] | undefined {
  if (!text) return undefined;
  const parts = text
    .split('•')
    .map((p) => p.trim())
    .filter((p) => {
      if (!p) return false;
      const lower = p.toLowerCase();
      if (['song', 'video', 'album', 'ep', 'single', 'playlist'].includes(lower)) return false;
      if (/^\d+(\.\d+)?[kmb]?\s+(plays|views|listeners)$/i.test(p)) return false;
      if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(p)) return false;
      if (/^\d{4}$/.test(p)) return false;
      return true;
    });
  if (parts.length === 0) return undefined;
  return [{ name: parts[0] }];
}

function normalizeItem(raw: any): NormalizedItem | null {
  if (!raw) return null;
  const itemType = String(raw.item_type || raw.type || '').toLowerCase();
  const title =
    raw.title?.toString?.() ||
    raw.name?.toString?.() ||
    raw.flex_columns?.[0]?.title?.toString?.() ||
    '';

  const videoId = raw.id && (itemType === 'song' || itemType === 'video' || raw.video_id)
    ? String(raw.video_id || raw.id)
    : raw.video_id
      ? String(raw.video_id)
      : undefined;

  const id = String(raw.id || videoId || raw.endpoint?.payload?.browseId || '');
  if (!id && !title) return null;

  const flexSubtitle = raw.flex_columns?.[1]?.title?.toString?.();
  const rawSubtitle = raw.subtitle?.toString?.();

  let artists: { id?: string; name: string }[] | undefined;
  if (Array.isArray(raw.artists) && raw.artists.length > 0) {
    artists = raw.artists.map((a: any) => ({ id: a.channel_id || a.id, name: String(a.name || '') }));
  } else if (Array.isArray(raw.authors) && raw.authors.length > 0) {
    artists = raw.authors.map((a: any) => ({ id: a.channel_id || a.id, name: String(a.name || '') }));
  } else if (raw.author?.name) {
    artists = [{ id: raw.author.channel_id, name: String(raw.author.name) }];
  } else {
    artists = parseArtistsFromText(rawSubtitle || flexSubtitle);
  }

  const durationText = raw.duration?.text ? String(raw.duration.text) : undefined;
  const durationSec =
    typeof raw.duration?.seconds === 'number'
      ? raw.duration.seconds
      : parseDurationToSeconds(durationText);

  let type: NormalizedItem['type'] = 'unknown';
  if (itemType === 'song' || (videoId && itemType !== 'video')) type = 'song';
  else if (itemType === 'video') type = 'video';
  else if (itemType === 'album' || id.startsWith('MPREb')) type = 'album';
  else if (itemType === 'artist' || id.startsWith('UC')) type = 'artist';
  else if (itemType === 'playlist' || id.startsWith('VL') || id.startsWith('PL')) type = 'playlist';

  const subtitle =
    rawSubtitle ||
    (artists && artists.length > 0 ? artists.map((a) => a.name).join(', ') : undefined) ||
    flexSubtitle;

  return {
    type,
    id,
    videoId,
    title: title || 'Untitled',
    subtitle,
    artists,
    album: raw.album ? { id: raw.album.id, name: String(raw.album.name || '') } : undefined,
    durationSec,
    durationText,
    thumbnails: toThumbnails(raw.thumbnail || raw.thumbnails),
    isExplicit: Array.isArray(raw.badges) && raw.badges.some((b: any) => String(b?.label || '').toLowerCase().includes('explicit')),
  };
}

export async function getHomeFeed() {
  const yt = await getInnertube();
  const home = await yt.music.getHomeFeed();
  const shelves: NormalizedShelf[] = [];

  for (const section of home.sections || []) {
    const title = (section as any).header?.title?.toString?.() || 'Recommended';
    const contents = (section as any).contents || [];
    const items = contents.map(normalizeItem).filter(Boolean) as NormalizedItem[];
    if (items.length > 0) {
      shelves.push({ title, items });
    }
  }

  return { shelves, hasContinuation: Boolean(home.has_continuation) };
}

export async function getExploreFeed() {
  const yt = await getInnertube();
  const explore = await yt.music.getExplore();
  const shelves: NormalizedShelf[] = [];

  for (const section of (explore as any).sections || []) {
    const title = section?.header?.title?.toString?.() || 'Explore';
    const items = (section?.contents || []).map(normalizeItem).filter(Boolean) as NormalizedItem[];
    if (items.length > 0) shelves.push({ title, items });
  }

  return { shelves };
}

export async function searchMusic(query: string, filter?: string) {
  const yt = await getInnertube();
  const validFilters = ['song', 'video', 'album', 'artist', 'playlist'] as const;
  const normalizedFilter = filter === 'songs' ? 'song'
    : filter === 'videos' ? 'video'
    : filter === 'albums' ? 'album'
    : filter === 'artists' ? 'artist'
    : filter === 'playlists' ? 'playlist'
    : filter;

  const type = validFilters.includes(normalizedFilter as any)
    ? (normalizedFilter as (typeof validFilters)[number])
    : undefined;

  const res = await yt.music.search(query, type ? { type } : undefined);
  const shelves: NormalizedShelf[] = [];

  for (const section of (res as any).results || (res as any).contents || []) {
    const title = (section as any).title?.toString?.() || 'Results';
    const contents = (section as any).contents || [];
    const items = contents.map(normalizeItem).filter(Boolean) as NormalizedItem[];
    if (items.length > 0) shelves.push({ title, items });
  }

  return { shelves };
}

export async function getSearchSuggestions(query: string): Promise<string[]> {
  const yt = await getInnertube();
  const suggestions = await yt.music.getSearchSuggestions(query);
  const results: string[] = [];
  for (const section of suggestions || []) {
    for (const item of (section as any).contents || []) {
      const text = item?.suggestion?.toString?.() || item?.title?.toString?.();
      if (text) results.push(text);
    }
  }
  return results;
}

export async function getAlbumDetails(id: string) {
  const yt = await getInnertube();
  const album = await yt.music.getAlbum(id);
  const tracks = ((album as any).contents || [])
    .map(normalizeItem)
    .filter((i: NormalizedItem | null): i is NormalizedItem => Boolean(i && i.videoId));

  return {
    id,
    title: (album as any).header?.title?.toString?.() || 'Album',
    subtitle: (album as any).header?.subtitle?.toString?.() || '',
    thumbnails: toThumbnails((album as any).header?.thumbnail || (album as any).header?.thumbnails),
    tracks,
  };
}

export async function getArtistDetails(id: string) {
  const yt = await getInnertube();
  const artist = await yt.music.getArtist(id);
  const shelves: NormalizedShelf[] = [];

  for (const section of (artist as any).sections || []) {
    const title = section?.header?.title?.toString?.() || 'More';
    const items = (section?.contents || []).map(normalizeItem).filter(Boolean) as NormalizedItem[];
    if (items.length > 0) shelves.push({ title, items });
  }

  return {
    id,
    name: (artist as any).header?.title?.toString?.() || 'Artist',
    description: (artist as any).header?.description?.toString?.() || '',
    thumbnails: toThumbnails((artist as any).header?.thumbnail || (artist as any).header?.thumbnails),
    shelves,
  };
}

export async function getPlaylistDetails(id: string) {
  const yt = await getInnertube();
  const playlist = await yt.music.getPlaylist(id);
  const tracks = ((playlist as any).items || (playlist as any).contents || [])
    .map(normalizeItem)
    .filter((i: NormalizedItem | null): i is NormalizedItem => Boolean(i && i.videoId));

  return {
    id,
    title: (playlist as any).header?.title?.toString?.() || 'Playlist',
    subtitle: (playlist as any).header?.subtitle?.toString?.() || '',
    thumbnails: toThumbnails((playlist as any).header?.thumbnail || (playlist as any).header?.thumbnails),
    tracks,
  };
}

export async function getUpNextQueue(videoId: string, _playlistId?: string): Promise<NormalizedTrack[]> {
  const yt = await getInnertube();
  const upNext = await yt.music.getUpNext(videoId, true);
  const contents = (upNext as any).contents || [];
  return contents
    .map((item: any): NormalizedTrack | null => {
      const normalized = normalizeItem(item);
      if (!normalized || !normalized.videoId) return null;
      return {
        videoId: normalized.videoId,
        title: normalized.title,
        artists: normalized.artists || [],
        album: normalized.album,
        durationSec: normalized.durationSec,
        durationText: normalized.durationText,
        thumbnails: normalized.thumbnails,
        isExplicit: normalized.isExplicit,
      };
    })
    .filter(Boolean) as NormalizedTrack[];
}
