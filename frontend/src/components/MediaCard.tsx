import { useNavigate } from 'react-router-dom';
import { Play } from 'lucide-react';
import { getArtworkUrl, type MediaItem } from '../api/client';
import { usePlayerStore } from '../store/playerStore';

export function MediaCard({ item, onPlayTrack }: { item: MediaItem; onPlayTrack?: () => void }) {
  const navigate = useNavigate();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const art = getArtworkUrl(item.thumbnails);

  const handleClick = () => {
    if (item.type === 'song' || item.type === 'video') {
      if (onPlayTrack) {
        onPlayTrack();
      } else if (item.videoId) {
        playTrack({
          videoId: item.videoId,
          title: item.title,
          artists: item.artists || [],
          album: item.album,
          durationSec: item.durationSec,
          durationText: item.durationText,
          thumbnails: item.thumbnails,
          isExplicit: item.isExplicit,
        });
      }
      return;
    }
    if (item.type === 'album') navigate(`/album/${encodeURIComponent(item.id)}`);
    else if (item.type === 'artist') navigate(`/artist/${encodeURIComponent(item.id)}`);
    else if (item.type === 'playlist') navigate(`/playlist/${encodeURIComponent(item.id)}`);
  };

  return (
    <button className="media-card" onClick={handleClick} type="button">
      <div style={{ position: 'relative', width: '100%', aspectRatio: '1', borderRadius: item.type === 'artist' ? '50%' : '10px', overflow: 'hidden', background: 'var(--md-surface-high)' }}>
        {art && <img src={art} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        {(item.type === 'song' || item.type === 'video') && (
          <div style={{ position: 'absolute', right: 8, bottom: 8, width: 34, height: 34, borderRadius: '50%', background: 'var(--md-primary)', color: 'var(--md-on-primary)', display: 'grid', placeItems: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.4)' }}>
            <Play size={16} fill="currentColor" />
          </div>
        )}
      </div>
      <div style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
        {item.title}
      </div>
      {item.subtitle && (
        <div style={{ fontSize: '0.8rem', color: 'var(--md-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
          {item.subtitle}
        </div>
      )}
    </button>
  );
}
