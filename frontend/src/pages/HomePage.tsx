import { useEffect, useState } from 'react';
import { api, type Shelf } from '../api/client';
import { MediaCard } from '../components/MediaCard';

export function HomePage() {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .home()
      .then((res) => setShelves(res.shelves))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p style={{ color: 'var(--md-text-muted)' }}>Loading YouTube Music feed...</p>;
  if (error) return <p style={{ color: 'var(--md-danger)' }}>Failed to load Home: {error}</p>;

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
