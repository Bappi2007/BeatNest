import { Heart, ListPlus, Play } from 'lucide-react';
import { getArtworkUrl, type Track } from '../api/client';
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
  const isActive = currentTrack?.videoId === track.videoId;
  const art = getArtworkUrl(track.thumbnails);

  return (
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
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }} onClick={(e) => e.stopPropagation()}>
        {onToggleLike && (
          <button type="button" title="Like" onClick={onToggleLike} style={{ padding: 6, color: liked ? 'var(--md-primary)' : 'var(--md-text-muted)' }}>
            <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
          </button>
        )}
        <button type="button" title="Add to queue" onClick={() => addToQueue(track)} style={{ padding: 6, color: 'var(--md-text-muted)' }}>
          <ListPlus size={18} />
        </button>
        {track.durationText && (
          <span style={{ fontSize: '0.8rem', color: 'var(--md-text-muted)', minWidth: 38, textAlign: 'right' }}>
            {track.durationText}
          </span>
        )}
      </div>
    </div>
  );
}
