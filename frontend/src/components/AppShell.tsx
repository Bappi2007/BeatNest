import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Compass, Home, Library, Music2, Search, Settings } from 'lucide-react';
import { api } from '../api/client';
import { PlayerBar } from './PlayerBar';
import { NowPlaying } from './NowPlaying';

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [playlists, setPlaylists] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    api.playlists().then((r) => setPlaylists(r.playlists)).catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0.5rem 0.75rem', marginBottom: '0.5rem' }}>
          <div style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--md-primary)', color: 'var(--md-on-primary)', display: 'grid', placeItems: 'center' }}>
            <Music2 size={18} />
          </div>
          <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>Metro Web</span>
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
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--md-text-muted)', padding: '0 0.9rem 0.4rem', textTransform: 'uppercase' }}>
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
          <form onSubmit={handleSearch} style={{ flex: 1, maxWidth: 480, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--md-surface-container)', padding: '0.45rem 0.9rem', borderRadius: 9999 }}>
            <Search size={17} color="var(--md-text-muted)" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search songs, albums, artists..."
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: '0.92rem' }}
            />
          </form>
        </header>

        <main className="content-scroll">{children}</main>
      </div>

      <NowPlaying />
      <PlayerBar />

      <nav className="mobile-nav">
        <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Home size={18} />
        </NavLink>
        <NavLink to="/explore" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Compass size={18} />
        </NavLink>
        <NavLink to="/library" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Library size={18} />
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Settings size={18} />
        </NavLink>
      </nav>
    </div>
  );
}
