import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Play, Shuffle } from 'lucide-react';
import { api, getArtworkUrl, type MediaItem, type Shelf, type Track } from '../api/client';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';
import { usePlayerStore } from '../store/playerStore';

export function DetailPage({ kind }: { kind: 'album' | 'artist' | 'playlist' }) {
  const { id = '' } = useParams();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const req = kind === 'album' ? api.album(id) : kind === 'artist' ? api.artist(id) : api.playlist(id);
    req
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [kind, id]);

  if (loading) return <p style={{ color: 'var(--md-text-muted)' }}>Loading...</p>;
  if (error || !data) return <p style={{ color: 'var(--md-danger)' }}>Error: {error || 'Not found'}</p>;

  const art = getArtworkUrl(data.thumbnails);
  const tracks: Track[] = (data.tracks || [])
    .filter((t: MediaItem) => t.videoId)
    .map((t: MediaItem) => ({
      videoId: t.videoId!,
      title: t.title,
      artists: t.artists || [],
      album: t.album,
      durationSec: t.durationSec,
      durationText: t.durationText,
      thumbnails: t.thumbnails,
      isExplicit: t.isExplicit,
    }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ width: 180, height: 180, borderRadius: kind === 'artist' ? '50%' : 16, overflow: 'hidden', background: 'var(--md-surface-high)', flexShrink: 0 }}>
          {art && <img src={art} alt={data.title || data.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>{data.title || data.name}</h1>
          {(data.subtitle || data.description) && (
            <p style={{ color: 'var(--md-text-muted)', maxWidth: 600 }}>{data.subtitle || data.description}</p>
          )}
          {tracks.length > 0 && (
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button type="button" className="pill-btn" onClick={() => playTrack(tracks[0], tracks)}>
                <Play size={16} fill="currentColor" /> Play All
              </button>
              <button
                type="button"
                className="pill-btn secondary"
                onClick={() => {
                  const shuffled = [...tracks].sort(() => Math.random() - 0.5);
                  playTrack(shuffled[0], shuffled);
                }}
              >
                <Shuffle size={16} /> Shuffle
              </button>
            </div>
          )}
        </div>
      </div>

      {tracks.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {tracks.map((track, idx) => (
            <TrackRow key={`${track.videoId}-${idx}`} track={track} index={idx} onPlay={() => playTrack(track, tracks)} />
          ))}
        </div>
      )}

      {(data.shelves as Shelf[] | undefined)?.map((shelf, i) => (
        <section key={`${shelf.title}-${i}`}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.75rem' }}>{shelf.title}</h2>
          <div className="shelf-row">
            {shelf.items.map((item, idx) => (
              <MediaCard key={`${item.id}-${idx}`} item={item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
