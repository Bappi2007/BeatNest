import { useState } from 'react';
import { FolderPlus, Heart, ListPlus, ListStart, Play } from 'lucide-react';
import { api, getArtworkUrl, type Track } from '../api/client';
import { usePlayerStore } from '../store/playerStore';

export function TrackRow({
  track,
  index,
  liked,
  onToggleLike,
  onPlay,
}: {
  track: Track;
  index?: number;
  liked?: boolean;
  onToggleLike?: () => void;
  onPlay: () => void;
}) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const playNext = usePlayerStore((s) => s.playNext);
  const showToast = usePlayerStore((s) => s.showToast);
  const isActive = currentTrack?.videoId === track.videoId;
  const art = getArtworkUrl(track.thumbnails);

  const [showPlaylists, setShowPlaylists] = useState(false);
  const [playlists, setPlaylists] = useState<{ id: string; name: string }[]>([]);

  const handleOpenPlaylists = async () => {
    if (!showPlaylists) {
      const res = await api.playlists().catch(() => ({ playlists: [] }));
      setPlaylists(res.playlists);
    }
    setShowPlaylists(!showPlaylists);
  };

  return (
    <div style={{ position: 'relative' }}>
      <div className={`track-row ${isActive ? 'active' : ''}`} onClick={onPlay} style={{ cursor: 'pointer' }}>
        {typeof index === 'number' && (
          <span style={{ width: 24, textAlign: 'center', fontSize: '0.85rem', color: 'var(--md-text-muted)' }}>
            {index + 1}
          </span>
        )}
        <div style={{ width: 44, height: 44, borderRadius: 8, overflow: 'hidden', flexShrink: 0, background: 'var(--md-surface-high)', position: 'relative' }}>
          {art && <img src={art} alt={track.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
          {isActive && (
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'grid', placeItems: 'center', color: '#fff' }}>
              <Play size={16} fill="currentColor" />
            </div>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: '0.93rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>{track.title}</span>
            {track.isExplicit && (
              <span style={{ fontSize: '0.65rem', padding: '1px 4px', borderRadius: 4, background: 'var(--md-surface-high)', color: 'var(--md-text-muted)' }}>E</span>
            )}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--md-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {track.artists.map((a) => a.name).join(', ') || 'Unknown Artist'}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }} onClick={(e) => e.stopPropagation()}>
          {onToggleLike && (
            <button type="button" title="Like" onClick={onToggleLike} style={{ padding: 6, color: liked ? 'var(--md-primary)' : 'var(--md-text-muted)' }}>
              <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
            </button>
          )}
          <button type="button" title="Play Next" onClick={() => playNext(track)} style={{ padding: 6, color: 'var(--md-text-muted)' }}>
            <ListStart size={18} />
          </button>
          <button type="button" title="Add to Queue" onClick={() => addToQueue(track)} style={{ padding: 6, color: 'var(--md-text-muted)' }}>
            <ListPlus size={18} />
          </button>
          <button type="button" title="Add to Playlist" onClick={handleOpenPlaylists} style={{ padding: 6, color: 'var(--md-text-muted)' }}>
            <FolderPlus size={18} />
          </button>
          {track.durationText && (
            <span style={{ fontSize: '0.8rem', color: 'var(--md-text-muted)', minWidth: 38, textAlign: 'right' }}>
              {track.durationText}
            </span>
          )}
        </div>
      </div>

      {showPlaylists && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ position: 'absolute', right: 12, top: '100%', zIndex: 35, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)', borderRadius: 12, padding: '0.5rem', minWidth: 180, boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--md-text-muted)', padding: '0.25rem 0.5rem' }}>
            Add to Playlist
          </div>
          {playlists.length === 0 ? (
            <div style={{ fontSize: '0.82rem', padding: '0.35rem 0.5rem', color: 'var(--md-text-muted)' }}>No local playlists yet</div>
          ) : (
            playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={async () => {
                  await api.addToPlaylist(pl.id, track);
                  setShowPlaylists(false);
                  showToast(`Added to "${pl.name}"`);
                }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.4rem 0.5rem', borderRadius: 8, fontSize: '0.86rem' }}
              >
                {pl.name}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
