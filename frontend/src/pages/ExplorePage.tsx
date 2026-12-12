import { useEffect, useState } from 'react';
import { api, type Shelf } from '../api/client';
import { MediaCard } from '../components/MediaCard';

export function ExplorePage() {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .explore()
      .then((res) => setShelves(res.shelves))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p style={{ color: 'var(--md-text-muted)' }}>Loading Explore...</p>;
  if (error) return <p style={{ color: 'var(--md-danger)' }}>Failed to load Explore: {error}</p>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Explore</h1>
      {shelves.map((shelf, i) => (
        <section key={`${shelf.title}-${i}`}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.85rem' }}>{shelf.title}</h2>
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
