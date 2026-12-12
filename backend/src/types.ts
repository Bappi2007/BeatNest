export interface Thumbnail {
  url: string;
  width?: number;
  height?: number;
}

export interface ArtistRef {
  id?: string;
  name: string;
}

export interface AlbumRef {
  id?: string;
  name: string;
}

export interface NormalizedTrack {
  videoId: string;
  title: string;
  artists: ArtistRef[];
  album?: AlbumRef;
  durationSec?: number;
  durationText?: string;
  thumbnails: Thumbnail[];
  isExplicit?: boolean;
}

export interface NormalizedItem {
  type: 'song' | 'video' | 'album' | 'artist' | 'playlist' | 'unknown';
  id: string;
  videoId?: string;
  title: string;
  subtitle?: string;
  artists?: ArtistRef[];
  album?: AlbumRef;
  durationSec?: number;
  durationText?: string;
  thumbnails: Thumbnail[];
  isExplicit?: boolean;
}

export interface NormalizedShelf {
  title: string;
  items: NormalizedItem[];
}

export interface LyricLine {
  timeMs?: number;
  text: string;
}
