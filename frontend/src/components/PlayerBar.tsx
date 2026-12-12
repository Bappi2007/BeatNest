import { ChevronUp, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import { getArtworkUrl } from '../api/client';
import { usePlayerStore } from '../store/playerStore';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    shuffle,
    repeat,
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    setNowPlayingOpen,
    nowPlayingOpen,
  } = usePlayerStore();

  if (!currentTrack) return null;

  const art = getArtworkUrl(currentTrack.thumbnails);

  return (
    <div className="player-bar">
      {/* Track Info */}
      <div
        style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, cursor: 'pointer' }}
        onClick={() => setNowPlayingOpen(!nowPlayingOpen)}
      >
        <div style={{ width: 46, height: 46, borderRadius: 8, overflow: 'hidden', flexShrink: 0, background: 'var(--md-surface-high)' }}>
          {art && <img src={art} alt={currentTrack.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: '0.92rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentTrack.title}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--md-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentTrack.artists.map((a) => a.name).join(', ') || 'Unknown Artist'}
          </div>
        </div>
      </div>

      {/* Mobile Compact Play Button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <div className="player-center-desktop" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button type="button" onClick={toggleShuffle} style={{ color: shuffle ? 'var(--md-primary)' : 'var(--md-text-muted)' }}>
              <Shuffle size={17} />
            </button>
            <button type="button" onClick={prev}>
              <SkipBack size={20} fill="currentColor" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--md-primary)', color: 'var(--md-on-primary)', display: 'grid', placeItems: 'center' }}
            >
              {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            </button>
            <button type="button" onClick={next}>
              <SkipForward size={20} fill="currentColor" />
            </button>
            <button type="button" onClick={cycleRepeat} style={{ color: repeat !== 'off' ? 'var(--md-primary)' : 'var(--md-text-muted)' }}>
              {repeat === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 500 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--md-text-muted)', minWidth: 34, textAlign: 'right' }}>{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => seek(Number(e.target.value))}
              style={{ flex: 1, accentColor: 'var(--md-primary)' }}
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--md-text-muted)', minWidth: 34 }}>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Mobile play toggle */}
        <button
          type="button"
          onClick={togglePlay}
          className="mobile-only-play"
          style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--md-primary)', color: 'var(--md-on-primary)', display: 'none', placeItems: 'center' }}
        >
          {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
      </div>

      {/* Right Volume & Expand */}
      <div className="player-right-desktop" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem' }}>
        <Volume2 size={18} color="var(--md-text-muted)" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          style={{ width: 95, accentColor: 'var(--md-primary)' }}
        />
        <button type="button" onClick={() => setNowPlayingOpen(!nowPlayingOpen)} title="Queue & Lyrics" style={{ padding: 6 }}>
          <ChevronUp size={20} style={{ transform: nowPlayingOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }} />
        </button>
      </div>
    </div>
  );
}
