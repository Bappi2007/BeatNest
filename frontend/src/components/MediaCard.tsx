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
    <button className="media-card" onClick={handleClick} type="button" aria-label={item.title}>
      <div className="media-card-art" style={{ borderRadius: item.type === 'artist' ? '50%' : '12px' }}>
        {art && <img src={art} alt={item.title} loading="lazy" />}
        {(item.type === 'song' || item.type === 'video') && (
          <div className="media-card-play">
            <Play size={16} fill="currentColor" />
          </div>
        )}
      </div>
      <div style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
        {item.title}
      </div>
      {item.subtitle && (
        <div style={{ fontSize: '0.78rem', color: 'var(--md-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
          {item.subtitle}
        </div>
      )}
    </button>
  );
}
