import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play } from 'lucide-react';
import { api, getApiBase, getArtworkUrl, type MediaItem, type Shelf } from '../api/client';
import { ShelfCarousel } from '../components/ShelfCarousel';
import { ShelfSkeleton } from '../components/Skeleton';
import { usePlayerStore } from '../store/playerStore';
import { useTasteStore } from '../store/tasteStore';

export function HomePage() {
  const { homeCache, setHomeCache, recentTracks, artistScores } = useTasteStore();
  const isCacheFresh = Boolean(homeCache && Date.now() - homeCache.cachedAt < 5 * 60 * 1000);

  const [shelves, setShelves] = useState<Shelf[]>(() => (homeCache?.shelves || []));
  const [loading, setLoading] = useState(!homeCache?.shelves?.length);
  const [error, setError] = useState<string | null>(null);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const navigate = useNavigate();

  const load = () => {
    if (!homeCache?.shelves?.length) setLoading(true);
    setError(null);
    api
      .home()
      .then((res) => {
        setShelves(res.shelves);
        setHomeCache(res.shelves);
      })
      .catch((err) => {
        if (!homeCache?.shelves?.length) setError(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!isCacheFresh) load();
  }, []);

  // Build personalized "For You" shelf from browser taste profile
  const forYouShelf = useMemo<Shelf | null>(() => {
    if (recentTracks.length === 0) return null;
    const scored = [...recentTracks].sort((a, b) => {
      const scoreA = (a.artists || []).reduce((sum, ar) => sum + (artistScores[ar.name] || 0), 0);
      const scoreB = (b.artists || []).reduce((sum, ar) => sum + (artistScores[ar.name] || 0), 0);
      return scoreB - scoreA;
    });
    return {
      title: 'Picked For You',
      items: scored.slice(0, 12).map((t) => ({
        type: 'song' as const,
        id: t.videoId,
        videoId: t.videoId,
        title: t.title,
        subtitle: t.artists.map((a) => a.name).join(', '),
        artists: t.artists,
        album: t.album,
        durationSec: t.durationSec,
        durationText: t.durationText,
        thumbnails: t.thumbnails,
        isExplicit: t.isExplicit,
      })),
    };
  }, [recentTracks, artistScores]);

  if (loading) return <ShelfSkeleton rows={3} />;
  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxWidth: 540 }}>
        <p style={{ color: 'var(--md-danger)', fontWeight: 600 }}>Failed to load Home: {error}</p>
        <p style={{ color: 'var(--md-text-muted)', fontSize: '0.9rem' }}>
          Backend URL: <code>{getApiBase()}</code>. If you are on Vercel, make sure <code>VITE_API_URL</code> is set and redeployed, Render is awake, and <code>CORS_ORIGIN</code> matches your Vercel URL.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="pill-btn" onClick={load}>Retry</button>
          <Link to="/settings" className="pill-btn secondary">Open Settings</Link>
        </div>
      </div>
    );
  }

  const quickPicksShelf = shelves[0];
  const remainingShelves = shelves.slice(1);

  const handleQuickClick = (item: MediaItem) => {
    if ((item.type === 'song' || item.type === 'video') && item.videoId) {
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
    } else if (item.type === 'album') navigate(`/album/${encodeURIComponent(item.id)}`);
    else if (item.type === 'artist') navigate(`/artist/${encodeURIComponent(item.id)}`);
    else if (item.type === 'playlist') navigate(`/playlist/${encodeURIComponent(item.id)}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.25rem' }}>
      {quickPicksShelf && quickPicksShelf.items.length > 0 && (
        <section>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 800, marginBottom: '0.9rem' }}>
            {quickPicksShelf.title}
          </h1>
          <div className="speed-dial-grid">
            {quickPicksShelf.items.slice(0, 8).map((item, idx) => {
              const art = getArtworkUrl(item.thumbnails);
              return (
                <button
                  key={`${item.id}-${idx}`}
                  type="button"
                  className="speed-dial-tile"
                  onClick={() => handleQuickClick(item)}
                >
                  <div style={{ width: 52, height: 52, borderRadius: 10, overflow: 'hidden', flexShrink: 0, background: 'var(--md-surface-high)' }}>
                    {art && <img src={art} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--md-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  {(item.type === 'song' || item.type === 'video') && (
                    <span style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                      <Play size={13} fill="currentColor" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {forYouShelf && <ShelfCarousel shelf={forYouShelf} />}

      {remainingShelves.map((shelf, i) => (
        <ShelfCarousel key={`${shelf.title}-${i}`} shelf={shelf} />
      ))}
    </div>
  );
}
