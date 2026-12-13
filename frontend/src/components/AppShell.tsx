import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Compass, History, Home, Library, Search, Settings, X } from 'lucide-react';
import { api } from '../api/client';
import { usePlayerStore } from '../store/playerStore';
import { useTasteStore } from '../store/tasteStore';
import { PlayerBar } from './PlayerBar';
import { NowPlaying } from './NowPlaying';

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [playlists, setPlaylists] = useState<{ id: string; name: string }[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastMessage = usePlayerStore((s) => s.toastMessage);
  const setNowPlayingOpen = usePlayerStore((s) => s.setNowPlayingOpen);
  const { searchHistory, addSearchQuery, removeSearchQuery } = useTasteStore();

  useEffect(() => {
    setNowPlayingOpen(false);
  }, [location.pathname, setNowPlayingOpen]);

  useEffect(() => {
    api.playlists().then((r) => setPlaylists(r.playlists)).catch(() => {});
  }, []);

  // Global keyboard shortcuts (Space = Play/Pause, / = Search, ArrowLeft/Right = Seek ±5s)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isTyping) return;

      const state = usePlayerStore.getState();
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.code === 'Space' && state.currentTrack) {
        e.preventDefault();
        state.togglePlay();
      } else if (e.key === 'ArrowRight' && state.currentTrack) {
        state.seek(Math.min(state.duration || 0, state.currentTime + 5));
      } else if (e.key === 'ArrowLeft' && state.currentTrack) {
        state.seek(Math.max(0, state.currentTime - 5));
      } else if (e.key.toLowerCase() === 'm' && state.currentTrack) {
        state.setVolume(state.volume === 0 ? 0.9 : 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api.suggestions(q).then((r) => setSuggestions(r.suggestions.slice(0, 6))).catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    addSearchQuery(query.trim());
    setShowSuggestions(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <>
      <div className="app-layout">
        <aside className="sidebar" aria-label="Primary Navigation">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0.5rem 0.75rem', marginBottom: '0.75rem' }}>
            <img
              src="/logo.png"
              alt="BeatNest logo"
              style={{ width: 38, height: 38, borderRadius: 10, objectFit: 'contain', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div className="brand-wordmark" style={{ fontSize: '1.18rem', lineHeight: 1.1 }}>BeatNest</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--md-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Your Music. Your Space.
              </div>
            </div>
          </div>

          <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Home size={18} /> Home
          </NavLink>
          <NavLink to="/explore" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Compass size={18} /> Explore
          </NavLink>
          <NavLink to="/library" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Library size={18} /> Library
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Settings size={18} /> Settings
          </NavLink>

          {playlists.length > 0 && (
            <div style={{ marginTop: '1rem', borderTop: '1px solid var(--md-border)', paddingTop: '0.75rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--md-text-muted)', padding: '0 0.95rem 0.45rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Playlists
              </div>
              {playlists.map((pl) => (
                <NavLink
                  key={pl.id}
                  to={`/playlist/${encodeURIComponent(pl.id)}`}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pl.name}</span>
                </NavLink>
              ))}
            </div>
          )}
        </aside>

        <div className="main-area">
          <header className="topbar">
            <img src="/logo.png" alt="BeatNest" className="mobile-brand-logo" />
            <div style={{ position: 'relative', flex: 1, maxWidth: 500 }}>
              <form onSubmit={handleSearch} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)', padding: '0.5rem 0.95rem', borderRadius: 9999 }}>
                <Search size={17} color="var(--md-text-muted)" />
                <input
                  ref={searchInputRef}
                  value={query}
                  aria-label="Search music"
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="Search songs, albums, artists... (press /)"
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: '0.9rem' }}
                />
              </form>
              {showSuggestions && (suggestions.length > 0 || (!query.trim() && searchHistory.length > 0)) && (
                <div style={{ position: 'absolute', top: '112%', left: 0, right: 0, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)', borderRadius: 16, padding: '0.35rem', zIndex: 40, boxShadow: '0 12px 32px rgba(0,0,0,0.48)' }}>
                  {query.trim()
                    ? suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onMouseDown={() => {
                            setQuery(s);
                            addSearchQuery(s);
                            setShowSuggestions(false);
                            navigate(`/search?q=${encodeURIComponent(s)}`);
                          }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.55rem 0.8rem', borderRadius: 10, fontSize: '0.9rem' }}
                        >
                          {s}
                        </button>
                      ))
                    : searchHistory.map((h) => (
                        <div key={h} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            onMouseDown={() => {
                              setQuery(h);
                              addSearchQuery(h);
                              setShowSuggestions(false);
                              navigate(`/search?q=${encodeURIComponent(h)}`);
                            }}
                            style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', padding: '0.5rem 0.75rem', borderRadius: 10, fontSize: '0.88rem', color: 'var(--md-text-muted)' }}
                          >
                            <History size={14} /> {h}
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${h} from search history`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              removeSearchQuery(h);
                            }}
                            style={{ padding: '0.35rem 0.55rem', color: 'var(--md-text-muted)' }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                </div>
              )}
            </div>
          </header>

          <main className="content-scroll">{children}</main>
        </div>

        <PlayerBar />

        <nav className="mobile-nav" aria-label="Mobile Navigation">
          <NavLink to="/" end aria-label="Home" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Home size={19} />
          </NavLink>
          <NavLink to="/explore" aria-label="Explore" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Compass size={19} />
          </NavLink>
          <NavLink to="/library" aria-label="Library" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Library size={19} />
          </NavLink>
          <NavLink to="/settings" aria-label="Settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Settings size={19} />
          </NavLink>
        </nav>
      </div>

      {toastMessage && (
        <div role="status" aria-live="polite" className="toast-banner">
          {toastMessage}
        </div>
      )}

      <NowPlaying />
    </>
  );
}
