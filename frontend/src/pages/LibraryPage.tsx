import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Plus } from 'lucide-react';
import { api, type Track } from '../api/client';
import { TrackRow } from '../components/TrackRow';
import { usePlayerStore } from '../store/playerStore';

export function LibraryPage() {
  const [tab, setTab] = useState<'liked' | 'playlists' | 'history' | 'stats'>('liked');
  const [liked, setLiked] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<{ id: string; name: string; trackCount: number }[]>([]);
  const [history, setHistory] = useState<Track[]>([]);
  const [stats, setStats] = useState<{
    totalPlays: number;
    totalSeconds: number;
    topSongs: { track: Track; count: number; seconds: number }[];
    topArtists: { name: string; count: number }[];
  } | null>(null);
  const [newName, setNewName] = useState('');
  const playTrack = usePlayerStore((s) => s.playTrack);

  const load = () => {
    api.likedSongs().then((r) => setLiked(r.songs)).catch(() => {});
    api.playlists().then((r) => setPlaylists(r.playlists)).catch(() => {});
    api.history().then((r) => setHistory(r.tracks)).catch(() => {});
    api.stats().then(setStats).catch(() => {});
  };

  useEffect(load, []);

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await api.createPlaylist(newName.trim());
    setNewName('');
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Library</h1>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button type="button" className={`pill-btn ${tab === 'liked' ? '' : 'secondary'}`} onClick={() => setTab('liked')}>
          Liked Songs ({liked.length})
        </button>
        <button type="button" className={`pill-btn ${tab === 'playlists' ? '' : 'secondary'}`} onClick={() => setTab('playlists')}>
          Playlists ({playlists.length})
        </button>
        <button type="button" className={`pill-btn ${tab === 'history' ? '' : 'secondary'}`} onClick={() => setTab('history')}>
          History
        </button>
        <button type="button" className={`pill-btn ${tab === 'stats' ? '' : 'secondary'}`} onClick={() => setTab('stats')}>
          <BarChart3 size={15} /> Stats
        </button>
      </div>

      {tab === 'liked' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {liked.length === 0 ? (
            <p style={{ color: 'var(--md-text-muted)' }}>No liked songs yet.</p>
          ) : (
            liked.map((track, idx) => (
              <TrackRow key={`${track.videoId}-${idx}`} track={track} liked onPlay={() => playTrack(track, liked)} />
            ))
          )}
        </div>
      )}

      {tab === 'playlists' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <form onSubmit={handleCreatePlaylist} style={{ display: 'flex', gap: '0.5rem', maxWidth: 420 }}>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New playlist name..."
              style={{ flex: 1, padding: '0.55rem 0.9rem', borderRadius: 9999, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)' }}
            />
            <button type="submit" className="pill-btn">
              <Plus size={16} /> Create
            </button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.85rem' }}>
            {playlists.map((pl) => (
              <Link key={pl.id} to={`/playlist/${encodeURIComponent(pl.id)}`} className="media-card">
                <div style={{ fontWeight: 700 }}>{pl.name}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--md-text-muted)' }}>{pl.trackCount} tracks</div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {history.length === 0 ? (
            <p style={{ color: 'var(--md-text-muted)' }}>No play history yet.</p>
          ) : (
            history.map((track, idx) => (
              <TrackRow key={`${track.videoId}-${idx}`} track={track} onPlay={() => playTrack(track)} />
            ))
          )}
        </div>
      )}

      {tab === 'stats' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ background: 'var(--md-surface)', padding: '1rem 1.25rem', borderRadius: 14, minWidth: 160 }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--md-text-muted)' }}>Total Plays</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{stats?.totalPlays ?? 0}</div>
            </div>
            <div style={{ background: 'var(--md-surface)', padding: '1rem 1.25rem', borderRadius: 14, minWidth: 160 }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--md-text-muted)' }}>Listening Time</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{Math.round((stats?.totalSeconds ?? 0) / 60)} min</div>
            </div>
          </div>

          {stats && stats.topArtists.length > 0 && (
            <section>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Top Artists</h2>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {stats.topArtists.map((a) => (
                  <span key={a.name} className="pill-btn secondary" style={{ fontSize: '0.84rem' }}>
                    {a.name} ({a.count})
                  </span>
                ))}
              </div>
            </section>
          )}

          {stats && stats.topSongs.length > 0 && (
            <section>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Most Played Songs</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {stats.topSongs.map((item, idx) => (
                  <TrackRow
                    key={`${item.track.videoId}-${idx}`}
                    track={{ ...item.track, durationText: `${item.count} plays` }}
                    index={idx}
                    onPlay={() => playTrack(item.track)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
