import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiBase, type Shelf } from '../api/client';
import { ShelfCarousel } from '../components/ShelfCarousel';
import { ShelfSkeleton } from '../components/Skeleton';

export function ExplorePage() {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .explore()
      .then((res) => setShelves(res.shelves))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <ShelfSkeleton rows={3} />;
  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxWidth: 540 }}>
        <p style={{ color: 'var(--md-danger)', fontWeight: 600 }}>Failed to load Explore: {error}</p>
        <p style={{ color: 'var(--md-text-muted)', fontSize: '0.9rem' }}>
          Backend URL: <code>{getApiBase()}</code>
        </p>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="pill-btn" onClick={load}>Retry</button>
          <Link to="/settings" className="pill-btn secondary">Open Settings</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.25rem' }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>Explore</h1>
      {shelves.map((shelf, i) => (
        <ShelfCarousel key={`${shelf.title}-${i}`} shelf={shelf} />
      ))}
    </div>
  );
}
