import { Innertube, Platform, UniversalCache } from 'youtubei.js';
import type { NormalizedItem, NormalizedShelf, NormalizedTrack, Thumbnail } from '../types.js';

// Register JS evaluator required by youtubei.js for deciphering player URLs (same pattern as mymusic)
Platform.shim.eval = async (data: any) => new Function(data.output)();

let ytInstance: Innertube | null = null;
let streamYtInstance: Innertube | null = null;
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

export async function renewInnertubeSession(): Promise<Innertube> {
  ytInstance = await Innertube.create({
    cache: new UniversalCache(false),
    cookie: activeCookie || undefined,
    po_token: activePoToken || undefined,
    visitor_data: activeVisitorData || undefined,
  });
  return ytInstance;
}

export async function getStreamInnertube(): Promise<Innertube> {
  if (!streamYtInstance) {
    streamYtInstance = await Innertube.create({
      cache: new UniversalCache(false),
    });
  }
  return streamYtInstance;
}

export async function renewStreamInnertube(): Promise<Innertube> {
  streamYtInstance = await Innertube.create({
    cache: new UniversalCache(false),
  });
  return streamYtInstance;
}

export function normalizeCookieInput(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Detect Netscape cookies.txt format (lines with tab-separated fields or # comments)
  if (trimmed.includes('# Netscape HTTP Cookie File') || trimmed.includes('\n')) {
    const pairs: string[] = [];
    for (const line of trimmed.split(/\r?\n/)) {
      const clean = line.trim();
      if (!clean || clean.startsWith('#')) continue;
      const cols = clean.split('\t');
      if (cols.length >= 7) {
        const name = cols[5].trim();
        const value = cols[6].trim();
        if (name) pairs.push(`${name}=${value}`);
      } else if (clean.includes('=') && !clean.includes('\t')) {
        pairs.push(clean.replace(/^cookie:\s*/i, '').replace(/;+$/, ''));
      }
    }
    return pairs.length > 0 ? pairs.join('; ') : null;
  }

  const singleLine = trimmed.replace(/^cookie:\s*/i, '').replace(/[\r\n]+/g, ' ').trim();
  return singleLine.includes('=') ? singleLine : null;
}

export async function setYouTubeCookie(cookie: string | null): Promise<void> {
  activeCookie = normalizeCookieInput(cookie);
  ytInstance = await Innertube.create({
    cache: new UniversalCache(false),
    cookie: activeCookie || undefined,
    po_token: activePoToken || undefined,
    visitor_data: activeVisitorData || undefined,
  });
}

export async function setPoTokenSession(poToken: string | null, visitorData?: string): Promise<void> {
  activePoToken = poToken;
  if (visitorData) activeVisitorData = visitorData;
  ytInstance = await Innertube.create({
    cache: new UniversalCache(false),
    cookie: activeCookie || undefined,
    po_token: activePoToken || undefined,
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

function extractRunsText(runs: any): string {
  if (!runs) return '';
  if (typeof runs === 'string') return runs;
  if (typeof runs.simpleText === 'string') return runs.simpleText;
  if (Array.isArray(runs.runs)) return runs.runs.map((r: any) => r?.text || '').join('');
  return '';
}

function normalizeRawRenderer(raw: any): NormalizedItem | null {
  if (!raw) return null;

  // Handle MusicTwoRowItemRenderer / MusicResponsiveListItemRenderer / LockupViewModel
  const twoRow = raw.musicTwoRowItemRenderer;
  if (twoRow) {
    const title = extractRunsText(twoRow.title);
    const subtitle = extractRunsText(twoRow.subtitle);
    const nav = twoRow.navigationEndpoint;
    const videoId = nav?.watchEndpoint?.videoId;
    const browseId = nav?.browseEndpoint?.browseId;
    const id = String(videoId || browseId || '');
    if (!id || !title) return null;

    let type: NormalizedItem['type'] = 'unknown';
    if (videoId) type = 'song';
    else if (browseId?.startsWith('MPREb')) type = 'album';
    else if (browseId?.startsWith('UC')) type = 'artist';
    else if (browseId?.startsWith('VL') || browseId?.startsWith('PL')) type = 'playlist';

    const thumbs = twoRow.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    return {
      type,
      id,
      videoId,
      title,
      subtitle,
      artists: parseArtistsFromText(subtitle),
      thumbnails: toThumbnails(thumbs),
    };
  }

  const listItem = raw.musicResponsiveListItemRenderer;
  if (listItem) {
    const cols = listItem.flexColumns || [];
    const title = extractRunsText(cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
    const subtitle = extractRunsText(cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text);
    const videoId =
      listItem.playlistItemData?.videoId ||
      listItem.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
    const browseId = listItem.navigationEndpoint?.browseEndpoint?.browseId;
    const id = String(videoId || browseId || '');
    if (!id || !title) return null;

    let type: NormalizedItem['type'] = 'unknown';
    if (videoId) type = 'song';
    else if (browseId?.startsWith('MPREb')) type = 'album';
    else if (browseId?.startsWith('UC')) type = 'artist';
    else if (browseId?.startsWith('VL') || browseId?.startsWith('PL')) type = 'playlist';

    const thumbs = listItem.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    return {
      type,
      id,
      videoId,
      title,
      subtitle,
      artists: parseArtistsFromText(subtitle),
      thumbnails: toThumbnails(thumbs),
    };
  }

  // Handle newer MusicGridCarouselShelfViewModel item renderers
  const lockup = raw.lockupViewModel || raw.musicGridItemViewModel || raw;
  const contentId = lockup?.contentId || lockup?.onTap?.innertubeCommand?.watchEndpoint?.videoId || lockup?.onTap?.innertubeCommand?.browseEndpoint?.browseId;
  const title = extractRunsText(lockup?.metadata?.lockupMetadataViewModel?.title) || extractRunsText(lockup?.title);
  if (contentId && title) {
    const isVideo = lockup?.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' || Boolean(lockup?.onTap?.innertubeCommand?.watchEndpoint?.videoId);
    const id = String(contentId);
    const type: NormalizedItem['type'] = isVideo
      ? 'song'
      : id.startsWith('MPREb')
        ? 'album'
        : id.startsWith('UC')
          ? 'artist'
          : 'playlist';
    const thumbs =
      lockup?.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel?.image?.sources ||
      lockup?.contentImage?.thumbnailViewModel?.image?.sources ||
      [];
    return {
      type,
      id,
      videoId: isVideo ? id : undefined,
      title,
      subtitle: extractRunsText(lockup?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text),
      thumbnails: toThumbnails(thumbs),
    };
  }

  return null;
}

async function getRawHomeFeed(yt: Innertube): Promise<{ shelves: NormalizedShelf[]; hasContinuation: boolean }> {
  const res = await yt.actions.execute('/browse', { browseId: 'FEmusic_home', client: 'YTMUSIC' });
  const data = (res as any).data;
  const tabs = data?.contents?.singleColumnBrowseResultsRenderer?.tabs || [];
  const sectionContents =
    tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

  const shelves: NormalizedShelf[] = [];
  for (const sec of sectionContents) {
    const carousel = sec.musicCarouselShelfRenderer;
    const shelf = sec.musicShelfRenderer;
    const gridView = sec.musicGridCarouselShelfViewModel;

    if (carousel) {
      const title = extractRunsText(carousel.header?.musicCarouselShelfBasicHeaderRenderer?.title) || 'Recommended';
      const items = (carousel.contents || []).map(normalizeRawRenderer).filter(Boolean) as NormalizedItem[];
      if (items.length > 0) shelves.push({ title, items });
    } else if (shelf) {
      const title = extractRunsText(shelf.title) || 'Recommended';
      const items = (shelf.contents || []).map(normalizeRawRenderer).filter(Boolean) as NormalizedItem[];
      if (items.length > 0) shelves.push({ title, items });
    } else if (gridView) {
      const title = extractRunsText(gridView.header?.sectionHeaderViewModel?.headline) || 'Recommended';
      const items = (gridView.items || gridView.contents || []).map(normalizeRawRenderer).filter(Boolean) as NormalizedItem[];
      if (items.length > 0) shelves.push({ title, items });
    }
  }

  return { shelves, hasContinuation: false };
}

export async function getHomeFeed() {
  const yt = await getInnertube();
  try {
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
  } catch {
    // Fallback to raw browse parsing when youtubei.js encounters newer shelf types like MusicGridCarouselShelfView
    return getRawHomeFeed(yt);
  }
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
