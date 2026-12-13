import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Clock, Copy, Gauge, Heart, Loader2, Pause, Play, Search, SkipBack, SkipForward, Trash2 } from 'lucide-react';
import { api, getArtworkUrl, type LyricLine } from '../api/client';
import { usePlayerStore } from '../store/playerStore';
import { useTasteStore } from '../store/tasteStore';
import { TrackRow } from './TrackRow';

export function NowPlaying() {
  const {
    currentTrack,
    queue,
    currentIndex,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    playbackRate,
    sleepTimerEnd,
    sleepAfterSong,
    nowPlayingOpen,
    setNowPlayingOpen,
    playTrack,
    removeFromQueue,
    showToast,
    togglePlay,
    next,
    prev,
    seek,
    setPlaybackRate,
    setSleepTimer,
  } = usePlayerStore();

  const [tab, setTab] = useState<'queue' | 'lyrics'>('queue');
  const [lyrics, setLyrics] = useState<{ source?: string; synced: boolean; instrumental?: boolean; lines: LyricLine[]; plain?: string | null }>({ synced: false, lines: [] });
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [showLrcSearch, setShowLrcSearch] = useState(false);
  const [lrcQuery, setLrcQuery] = useState('');
  const [lrcResults, setLrcResults] = useState<{ id: number; trackName?: string; artistName?: string; albumName?: string; duration?: number; synced: boolean }[]>([]);
  const [liked, setLiked] = useState(false);
  const activeLyricRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!currentTrack) return;
    setLyricsLoading(true);
    setShowLrcSearch(false);
    setLrcQuery(`${currentTrack.title} ${currentTrack.artists[0]?.name || ''}`.trim());
    api
      .lyrics({
        videoId: currentTrack.videoId,
        title: currentTrack.title,
        artist: currentTrack.artists.map((a) => a.name).join(', '),
        album: currentTrack.album?.name,
        duration: duration || currentTrack.durationSec,
      })
      .then(setLyrics)
      .catch(() => setLyrics({ synced: false, lines: [] }))
      .finally(() => setLyricsLoading(false));
    api.isLiked(currentTrack.videoId).then((r) => setLiked(r.liked)).catch(() => setLiked(false));
  }, [currentTrack?.videoId]);

  const currentMs = currentTime * 1000;
  let activeLyricIndex = -1;
  if (lyrics.synced) {
    for (let i = 0; i < lyrics.lines.length; i++) {
      if ((lyrics.lines[i].timeMs ?? Infinity) <= currentMs) activeLyricIndex = i;
    }
  }

  useEffect(() => {
    if (tab === 'lyrics' && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIndex, tab]);

  if (!nowPlayingOpen || !currentTrack) return null;

  const art = getArtworkUrl(currentTrack.thumbnails);

  const handleToggleLike = async () => {
    const nextLiked = !liked;
    setLiked(nextLiked);
    if (nextLiked) useTasteStore.getState().recordLike(currentTrack);
    await api.toggleLike(currentTrack.videoId, nextLiked, currentTrack).catch(() => {});
  };

  const handleSearchLyrics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lrcQuery.trim()) return;
    const res = await api.searchLyrics(lrcQuery.trim()).catch(() => ({ results: [] }));
    setLrcResults(res.results);
  };

  const handleSelectLrc = async (lrcId: number) => {
    const updated = await api.selectLyrics(currentTrack.videoId, lrcId).catch(() => null);
    if (updated) {
      setLyrics(updated);
      setShowLrcSearch(false);
      showToast('Lyrics updated from LRCLIB');
    }
  };

  const handleCopyLyrics = () => {
    const text = lyrics.plain || lyrics.lines.map((l) => l.text).join('\n');
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => showToast('Lyrics copied')).catch(() => {});
  };

  return (
    <div
      role="dialog"
      aria-label="Now Playing"
      style={{
        position: 'fixed',
        inset: 0,
        bottom: 72,
        background: 'var(--md-bg)',
        zIndex: 25,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
        gap: '2rem',
        padding: '1.5rem 2rem',
        overflowY: 'auto',
      }}
    >
      {/* Subtle Blurred Album-Art Ambient Backdrop */}
      {art && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            bottom: 72,
            backgroundImage: `url(${art})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: 'blur(90px) saturate(1.4)',
            opacity: 0.16,
            pointerEvents: 'none',
            zIndex: -1,
          }}
        />
      )}

      {/* Left: Artwork & Controls */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.2rem' }}>
        <div style={{ alignSelf: 'flex-start' }}>
          <button type="button" className="pill-btn secondary" onClick={() => setNowPlayingOpen(false)}>
            <ChevronDown size={18} /> Minimize
          </button>
        </div>
        <div style={{ width: '100%', maxWidth: 340, aspectRatio: '1', borderRadius: 22, overflow: 'hidden', background: 'var(--md-surface-container)', boxShadow: '0 20px 50px rgba(0,0,0,0.55)' }}>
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
            aria-label="Seek track position"
            min={0}
            max={duration || 1}
            value={Math.min(currentTime, duration || 1)}
            onChange={(e) => seek(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--md-primary)', cursor: 'pointer' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <button type="button" aria-label="Like track" onClick={handleToggleLike} style={{ color: liked ? 'var(--md-primary)' : 'var(--md-text-muted)' }}>
            <Heart size={22} fill={liked ? 'currentColor' : 'none'} />
          </button>
          <button type="button" aria-label="Previous track" onClick={prev}><SkipBack size={26} fill="currentColor" /></button>
          <button
            type="button"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={() => togglePlay()}
            style={{ width: 58, height: 58, borderRadius: '50%', background: 'var(--md-primary)', color: 'var(--md-on-primary)', display: 'grid', placeItems: 'center', boxShadow: '0 6px 20px rgba(0,0,0,0.4)' }}
          >
            {isBuffering ? (
              <Loader2 size={26} className="spin" />
            ) : isPlaying ? (
              <Pause size={26} fill="currentColor" />
            ) : (
              <Play size={26} fill="currentColor" />
            )}
          </button>
          <button type="button" aria-label="Next track" onClick={next}><SkipForward size={26} fill="currentColor" /></button>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--md-text-muted)', background: 'var(--md-surface-container)', padding: '0.4rem 0.8rem', borderRadius: 9999, border: '1px solid var(--md-border)' }}>
            <Gauge size={14} />
            <select
              aria-label="Playback speed"
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              style={{ background: 'transparent', border: 'none', outline: 'none' }}
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: sleepTimerEnd || sleepAfterSong ? 'var(--md-primary)' : 'var(--md-text-muted)', background: 'var(--md-surface-container)', padding: '0.4rem 0.8rem', borderRadius: 9999, border: '1px solid var(--md-border)' }}>
            <Clock size={14} />
            <select
              aria-label="Sleep timer"
              value={sleepAfterSong ? 'end_of_song' : sleepTimerEnd ? 'active' : 'off'}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'off') setSleepTimer(null);
                else if (v === 'end_of_song') setSleepTimer('end_of_song');
                else setSleepTimer(Number(v));
              }}
              style={{ background: 'transparent', border: 'none', outline: 'none' }}
            >
              <option value="off">Sleep Timer: Off</option>
              {sleepTimerEnd && <option value="active">Sleep Timer: Active</option>}
              <option value="15">15 min</option>
              <option value="30">30 min</option>
              <option value="60">60 min</option>
              <option value="end_of_song">End of song</option>
            </select>
          </label>
        </div>
      </div>

      {/* Right: Up Next & Lyrics */}
      <div style={{ display: 'flex', flexDirection: 'column', background: 'var(--md-glass)', backdropFilter: 'blur(18px)', border: '1px solid var(--md-border)', borderRadius: 20, padding: '1rem', overflow: 'hidden', maxHeight: '76vh' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className={`pill-btn ${tab === 'queue' ? '' : 'secondary'}`} onClick={() => setTab('queue')}>
              Up Next ({queue.length})
            </button>
            <button type="button" className={`pill-btn ${tab === 'lyrics' ? '' : 'secondary'}`} onClick={() => setTab('lyrics')}>
              Lyrics
            </button>
          </div>
          {tab === 'lyrics' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {lyrics.source && lyrics.source !== 'none' && (
                <span style={{ fontSize: '0.75rem', color: 'var(--md-text-muted)', padding: '0.25rem 0.6rem', borderRadius: 9999, background: 'var(--md-surface-container)' }}>
                  {lyrics.synced ? 'Synced' : 'Plain'} · {lyrics.source === 'lrclib' ? 'LRCLIB' : 'YouTube Music'}
                </span>
              )}
              {lyrics.lines.length > 0 && (
                <button type="button" className="shelf-scroll-btn" title="Copy lyrics" aria-label="Copy lyrics" onClick={handleCopyLyrics}>
                  <Copy size={14} />
                </button>
              )}
              <button type="button" className="shelf-scroll-btn" title="Search LRCLIB lyrics" aria-label="Search LRCLIB lyrics" onClick={() => setShowLrcSearch(!showLrcSearch)}>
                <Search size={14} />
              </button>
            </div>
          )}
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {tab === 'queue' ? (
            queue.map((track, idx) => (
              <div key={`${track.videoId}-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <TrackRow track={track} onPlay={() => playTrack(track, queue)} />
                </div>
                {idx !== currentIndex && (
                  <button
                    type="button"
                    title="Remove from queue"
                    aria-label={`Remove ${track.title} from queue`}
                    onClick={() => removeFromQueue(idx)}
                    style={{ padding: 6, color: 'var(--md-text-muted)' }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))
          ) : showLrcSearch ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.25rem' }}>
              <form onSubmit={handleSearchLyrics} style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  value={lrcQuery}
                  onChange={(e) => setLrcQuery(e.target.value)}
                  placeholder="Search song or artist on LRCLIB..."
                  style={{ flex: 1, padding: '0.45rem 0.8rem', borderRadius: 9999, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)', fontSize: '0.88rem' }}
                />
                <button type="submit" className="pill-btn">Search</button>
              </form>
              {lrcResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectLrc(item.id)}
                  className="track-row"
                  style={{ textAlign: 'left', width: '100%', justifyContent: 'space-between' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.trackName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--md-text-muted)' }}>
                      {item.artistName}{item.albumName ? ` · ${item.albumName}` : ''}
                    </div>
                  </div>
                  <span style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: 9999, background: item.synced ? 'var(--md-primary-container)' : 'var(--md-surface-high)' }}>
                    {item.synced ? 'Synced' : 'Plain'}
                  </span>
                </button>
              ))}
            </div>
          ) : lyricsLoading ? (
            <p style={{ color: 'var(--md-text-muted)', padding: '1rem' }}>Fetching lyrics from LRCLIB...</p>
          ) : lyrics.lines.length === 0 ? (
            <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'flex-start' }}>
              <p style={{ color: 'var(--md-text-muted)' }}>No lyrics found automatically for this track.</p>
              <button type="button" className="pill-btn secondary" onClick={() => setShowLrcSearch(true)}>
                <Search size={14} /> Search LRCLIB Manually
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '0.75rem' }}>
              {lyrics.lines.map((line, i) => {
                const isActive = i === activeLyricIndex;
                return (
                  <button
                    key={i}
                    ref={isActive ? activeLyricRef : undefined}
                    type="button"
                    onClick={() => typeof line.timeMs === 'number' && seek(line.timeMs / 1000)}
                    style={{
                      textAlign: 'left',
                      fontSize: isActive ? '1.2rem' : '1rem',
                      fontWeight: isActive ? 700 : 400,
                      color: isActive ? 'var(--md-primary)' : 'var(--md-text-muted)',
                      transition: 'color 180ms ease, transform 180ms ease',
                      transform: isActive ? 'scale(1.02)' : 'none',
                      transformOrigin: 'left center',
                    }}
                  >
                    {line.text || '♪'}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
