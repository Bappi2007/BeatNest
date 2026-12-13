import { useSettingsStore } from '../store/settingsStore';

export interface Thumbnail {
  url: string;
  width?: number;
  height?: number;
}

export interface ArtistRef {
  id?: string;
  name: string;
}

export interface Track {
  videoId: string;
  title: string;
  artists: ArtistRef[];
  album?: { id?: string; name: string };
  durationSec?: number;
  durationText?: string;
  thumbnails: Thumbnail[];
  isExplicit?: boolean;
}

export interface MediaItem {
  type: 'song' | 'video' | 'album' | 'artist' | 'playlist' | 'unknown';
  id: string;
  videoId?: string;
  title: string;
  subtitle?: string;
  artists?: ArtistRef[];
  album?: { id?: string; name: string };
  durationSec?: number;
  durationText?: string;
  thumbnails: Thumbnail[];
  isExplicit?: boolean;
}

export interface Shelf {
  title: string;
  items: MediaItem[];
}

export interface LyricLine {
  timeMs?: number;
  text: string;
}

export function getApiBase(): string {
  const storeUrl = useSettingsStore.getState().apiUrl;
  return (storeUrl || import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '');
}

function getAuthHeaders(): Record<string, string> {
  const token = useSettingsStore.getState().authToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBase()}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `Request failed (${res.status})`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Backend at ${getApiBase()} returned non-JSON (${contentType || 'unknown'}). Check VITE_API_URL or Settings -> Backend API URL.`);
  }
  return res.json() as Promise<T>;
}

export function getStreamUrl(videoId: string, pot?: string | null): string {
  const { quality, authToken } = useSettingsStore.getState();
  const params = new URLSearchParams({ quality });
  if (authToken) params.set('token', authToken);
  if (pot) params.set('pot', pot);
  return `${getApiBase()}/api/stream/${encodeURIComponent(videoId)}?${params.toString()}`;
}

export function getArtworkUrl(thumbnails?: Thumbnail[]): string {
  const url = thumbnails?.[thumbnails.length - 1]?.url || thumbnails?.[0]?.url || '';
  if (!url) return '';
  if (url.startsWith('https://lh3.googleusercontent.com') || url.startsWith('https://i.ytimg.com')) {
    const token = useSettingsStore.getState().authToken;
    const params = new URLSearchParams({ url });
    if (token) params.set('token', token);
    return `${getApiBase()}/api/artwork?${params.toString()}`;
  }
  return url;
}

export const api = {
  health: () => apiFetch<{ ok: boolean; engine: string; uptime: number }>('/api/health'),
  authStatus: () => apiFetch<{ youtubeConnected: boolean; appAuthRequired: boolean }>('/api/auth/status'),
  setYouTubeCookie: (cookie: string) =>
    apiFetch<{ ok: boolean; youtubeConnected: boolean }>('/api/auth/youtube', {
      method: 'POST',
      body: JSON.stringify({ cookie }),
    }),
  clearYouTubeCookie: () =>
    apiFetch<{ ok: boolean; youtubeConnected: boolean }>('/api/auth/youtube', { method: 'DELETE' }),
  home: () => apiFetch<{ shelves: Shelf[] }>('/api/home'),
  explore: () => apiFetch<{ shelves: Shelf[] }>('/api/explore'),
  search: (q: string, filter?: string) => {
    const params = new URLSearchParams({ q });
    if (filter && filter !== 'all') params.set('filter', filter);
    return apiFetch<{ shelves: Shelf[] }>(`/api/search?${params.toString()}`);
  },
  suggestions: (q: string) =>
    apiFetch<{ suggestions: string[] }>(`/api/search/suggestions?q=${encodeURIComponent(q)}`),
  album: (id: string) =>
    apiFetch<{ id: string; title: string; subtitle: string; thumbnails: Thumbnail[]; tracks: MediaItem[] }>(
      `/api/album/${encodeURIComponent(id)}`
    ),
  artist: (id: string) =>
    apiFetch<{ id: string; name: string; description: string; thumbnails: Thumbnail[]; shelves: Shelf[] }>(
      `/api/artist/${encodeURIComponent(id)}`
    ),
  playlist: (id: string) =>
    apiFetch<{ id: string; title: string; subtitle: string; thumbnails: Thumbnail[]; tracks: MediaItem[] }>(
      `/api/playlist/${encodeURIComponent(id)}`
    ),
  upNext: (videoId: string) =>
    apiFetch<{ tracks: Track[] }>('/api/queue/next', {
      method: 'POST',
      body: JSON.stringify({ videoId }),
    }),
  lyrics: (track: { videoId: string; title?: string; artist?: string; album?: string; duration?: number; refresh?: boolean }) => {
    const params = new URLSearchParams();
    if (track.title) params.set('title', track.title);
    if (track.artist) params.set('artist', track.artist);
    if (track.album) params.set('album', track.album);
    if (track.duration) params.set('duration', String(Math.round(track.duration)));
    if (track.refresh) params.set('refresh', '1');
    const qs = params.toString();
    return apiFetch<{
      source: 'lrclib' | 'ytmusic' | 'none';
      synced: boolean;
      instrumental?: boolean;
      lines: LyricLine[];
      plain: string | null;
    }>(`/api/lyrics/${encodeURIComponent(track.videoId)}${qs ? `?${qs}` : ''}`);
  },
  searchLyrics: (q: string) =>
    apiFetch<{
      results: { id: number; trackName?: string; artistName?: string; albumName?: string; duration?: number; synced: boolean; instrumental: boolean }[];
    }>(`/api/lyrics/search?q=${encodeURIComponent(q)}`),
  selectLyrics: (videoId: string, lrcId: number) =>
    apiFetch<{
      source: 'lrclib' | 'ytmusic' | 'none';
      synced: boolean;
      instrumental?: boolean;
      lines: LyricLine[];
      plain: string | null;
    }>(`/api/lyrics/${encodeURIComponent(videoId)}/select`, {
      method: 'POST',
      body: JSON.stringify({ lrcId }),
    }),
  likedSongs: () => apiFetch<{ songs: Track[] }>('/api/library/songs'),
  isLiked: (videoId: string) =>
    apiFetch<{ liked: boolean }>(`/api/library/songs/${encodeURIComponent(videoId)}/liked`),
  toggleLike: (videoId: string, liked: boolean, song?: Track) =>
    apiFetch<{ ok: boolean; liked: boolean }>(`/api/library/songs/${encodeURIComponent(videoId)}/like`, {
      method: 'POST',
      body: JSON.stringify({ liked, song }),
    }),
  playlists: () =>
    apiFetch<{ playlists: { id: string; name: string; description: string; trackCount: number }[] }>(
      '/api/library/playlists'
    ),
  createPlaylist: (name: string, description = '') =>
    apiFetch<{ id: string; name: string }>('/api/library/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),
  addToPlaylist: (playlistId: string, song: Track) =>
    apiFetch<{ ok: boolean }>(`/api/library/playlists/${encodeURIComponent(playlistId)}/tracks`, {
      method: 'POST',
      body: JSON.stringify({ song }),
    }),
  history: () => apiFetch<{ tracks: Track[] }>('/api/history'),
  recordHistory: (song: Track, playedSeconds = 0) =>
    apiFetch<{ ok: boolean }>('/api/history', {
      method: 'POST',
      body: JSON.stringify({ song, playedSeconds }),
    }),
  stats: () =>
    apiFetch<{
      totalPlays: number;
      totalSeconds: number;
      topSongs: { track: Track; count: number; seconds: number }[];
      topArtists: { name: string; count: number }[];
    }>('/api/stats'),
  exportBackup: () => apiFetch<any>('/api/backup/export'),
  importBackup: (data: any) =>
    apiFetch<{ importedSongs: number; importedPlaylists: number }>('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  scrobbleListenBrainz: (token: string, track: Track) =>
    apiFetch<{ ok: boolean }>('/api/scrobble/listenbrainz', {
      method: 'POST',
      body: JSON.stringify({ token, track }),
    }),
};
