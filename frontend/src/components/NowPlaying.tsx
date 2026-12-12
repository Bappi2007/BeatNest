import { useEffect, useState } from 'react';
import { ChevronDown, Heart, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { api, getArtworkUrl, type LyricLine } from '../api/client';
import { usePlayerStore } from '../store/playerStore';
import { TrackRow } from './TrackRow';

export function NowPlaying() {
  const {
    currentTrack,
    queue,
    isPlaying,
    currentTime,
    duration,
    nowPlayingOpen,
    setNowPlayingOpen,
    playTrack,
    togglePlay,
    next,
    prev,
    seek,
  } = usePlayerStore();

  const [tab, setTab] = useState<'queue' | 'lyrics'>('queue');
  const [lyrics, setLyrics] = useState<{ synced: boolean; lines: LyricLine[] }>({ synced: false, lines: [] });
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    if (!currentTrack) return;
    api.lyrics(currentTrack.videoId).then(setLyrics).catch(() => setLyrics({ synced: false, lines: [] }));
    api.isLiked(currentTrack.videoId).then((r) => setLiked(r.liked)).catch(() => setLiked(false));
  }, [currentTrack?.videoId]);

  if (!nowPlayingOpen || !currentTrack) return null;

  const art = getArtworkUrl(currentTrack.thumbnails);
  const currentMs = currentTime * 1000;
  let activeLyricIndex = -1;
  if (lyrics.synced) {
    for (let i = 0; i < lyrics.lines.length; i++) {
      if ((lyrics.lines[i].timeMs ?? Infinity) <= currentMs) activeLyricIndex = i;
    }
  }

  const handleToggleLike = async () => {
    const nextLiked = !liked;
    setLiked(nextLiked);
    await api.toggleLike(currentTrack.videoId, nextLiked, currentTrack).catch(() => {});
  };

  return (
    <div style={{ position: 'fixed', inset: 0, bottom: 72, background: 'var(--md-bg)', zIndex: 25, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem', padding: '1.5rem 2rem', overflowY: 'auto' }}>
      {/* Left: Artwork & Controls */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.25rem' }}>
        <div style={{ alignSelf: 'flex-start' }}>
          <button type="button" className="pill-btn secondary" onClick={() => setNowPlayingOpen(false)}>
            <ChevronDown size={18} /> Close
          </button>
        </div>
        <div style={{ width: '100%', maxWidth: 340, aspectRatio: '1', borderRadius: 20, overflow: 'hidden', background: 'var(--md-surface-container)', boxShadow: '0 16px 40px rgba(0,0,0,0.45)' }}>
          {art && <img src={art} alt={currentTrack.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </div>
        <div style={{ textAlign: 'center', maxWidth: 360 }}>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>{currentTrack.title}</h2>
          <p style={{ color: 'var(--md-text-muted)', marginTop: 4 }}>
            {currentTrack.artists.map((a) => a.name).join(', ')}
          </p>
        </div>
        <div style={{ width: '100%', maxWidth: 360 }}>
          <input
            type="range"
            min={0}
            max={duration || 1}
            value={Math.min(currentTime, duration || 1)}
            onChange={(e) => seek(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--md-primary)' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <button type="button" onClick={handleToggleLike} style={{ color: liked ? 'var(--md-primary)' : 'var(--md-text-muted)' }}>
            <Heart size={22} fill={liked ? 'currentColor' : 'none'} />
          </button>
          <button type="button" onClick={prev}><SkipBack size={26} fill="currentColor" /></button>
          <button
            type="button"
            onClick={togglePlay}
            style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--md-primary)', color: 'var(--md-on-primary)', display: 'grid', placeItems: 'center' }}
          >
            {isPlaying ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
          </button>
          <button type="button" onClick={next}><SkipForward size={26} fill="currentColor" /></button>
        </div>
      </div>

      {/* Right: Up Next & Lyrics */}
      <div style={{ display: 'flex', flexDirection: 'column', background: 'var(--md-surface)', borderRadius: 20, padding: '1rem', overflow: 'hidden', maxHeight: '75vh' }}>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <button type="button" className={`pill-btn ${tab === 'queue' ? '' : 'secondary'}`} onClick={() => setTab('queue')}>
            Up Next ({queue.length})
          </button>
          <button type="button" className={`pill-btn ${tab === 'lyrics' ? '' : 'secondary'}`} onClick={() => setTab('lyrics')}>
            Lyrics
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {tab === 'queue' ? (
            queue.map((track, idx) => (
              <TrackRow key={`${track.videoId}-${idx}`} track={track} onPlay={() => playTrack(track, queue)} />
            ))
          ) : lyrics.lines.length === 0 ? (
            <p style={{ color: 'var(--md-text-muted)', padding: '1rem' }}>No lyrics available for this track.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.5rem' }}>
              {lyrics.lines.map((line, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => typeof line.timeMs === 'number' && seek(line.timeMs / 1000)}
                  style={{
                    textAlign: 'left',
                    fontSize: i === activeLyricIndex ? '1.15rem' : '1rem',
                    fontWeight: i === activeLyricIndex ? 700 : 400,
                    color: i === activeLyricIndex ? 'var(--md-primary)' : 'var(--md-text-muted)',
                    transition: 'color 150ms ease',
                  }}
                >
                  {line.text || '♪'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
