import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiBase, type Shelf } from '../api/client';
import { MediaCard } from '../components/MediaCard';

export function HomePage() {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .home()
      .then((res) => setShelves(res.shelves))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <p style={{ color: 'var(--md-text-muted)' }}>Loading YouTube Music feed...</p>;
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {shelves.map((shelf, i) => (
        <section key={`${shelf.title}-${i}`}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.85rem' }}>{shelf.title}</h2>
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
