import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, type Shelf, type Track } from '../api/client';
import { MediaCard } from '../components/MediaCard';
import { TrackListSkeleton } from '../components/Skeleton';
import { TrackRow } from '../components/TrackRow';
import { usePlayerStore } from '../store/playerStore';

const FILTERS = ['all', 'songs', 'videos', 'albums', 'artists', 'playlists'] as const;

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const playTrack = usePlayerStore((s) => s.playTrack);

  useEffect(() => {
    if (!q.trim()) {
      setShelves([]);
      return;
    }
    setLoading(true);
    setError(null);
    api
      .search(q, filter)
      .then((res) => setShelves(res.shelves))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [q, filter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className={`pill-btn ${filter === f ? '' : 'secondary'}`}
            onClick={() => setFilter(f)}
            style={{ textTransform: 'capitalize' }}
          >
            {f}
          </button>
        ))}
      </div>

      {loading && <TrackListSkeleton count={8} />}
      {error && <p style={{ color: 'var(--md-danger)' }}>Search error: {error}</p>}
      {!loading && q && shelves.length === 0 && !error && (
        <p style={{ color: 'var(--md-text-muted)' }}>No results found for "{q}".</p>
      )}

      {!loading &&
        shelves.map((shelf, i) => {
          const mediaItems = shelf.items.filter((item) => item.type !== 'song' && item.type !== 'video');
          const trackItems = shelf.items.filter((item) => (item.type === 'song' || item.type === 'video') && item.videoId);
          return (
            <section key={`${shelf.title}-${i}`}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem' }}>{shelf.title}</h2>
              {trackItems.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginBottom: mediaItems.length ? '1rem' : 0 }}>
                  {trackItems.map((item, idx) => {
                    const track: Track = {
                      videoId: item.videoId!,
                      title: item.title,
                      artists: item.artists || [],
                      album: item.album,
                      durationSec: item.durationSec,
                      durationText: item.durationText,
                      thumbnails: item.thumbnails,
                      isExplicit: item.isExplicit,
                    };
                    return <TrackRow key={`${item.videoId}-${idx}`} track={track} onPlay={() => playTrack(track)} />;
                  })}
                </div>
              )}
              {mediaItems.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: '1rem' }}>
                  {mediaItems.map((item, idx) => (
                    <MediaCard key={`${item.id}-${idx}`} item={item} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
    </div>
  );
}
