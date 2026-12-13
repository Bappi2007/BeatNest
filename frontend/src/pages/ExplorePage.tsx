import { useEffect, useState } from 'react';
import { api, type Shelf } from '../api/client';
import { ShelfCarousel } from '../components/ShelfCarousel';
import { ShelfSkeleton } from '../components/Skeleton';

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

  if (loading) return <ShelfSkeleton rows={3} />;
  if (error) return <p style={{ color: 'var(--md-danger)' }}>Failed to load Explore: {error}</p>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.25rem' }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>Explore</h1>
      {shelves.map((shelf, i) => (
        <ShelfCarousel key={`${shelf.title}-${i}`} shelf={shelf} />
      ))}
    </div>
  );
}
