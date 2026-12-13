export function ShelfSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading music feed" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r}>
          <div className="skeleton" style={{ width: 180, height: 22, marginBottom: '0.9rem' }} />
          <div className="shelf-row">
            {Array.from({ length: 6 }).map((__, c) => (
              <div key={c} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="skeleton" style={{ width: '100%', aspectRatio: '1', borderRadius: 12 }} />
                <div className="skeleton" style={{ width: '80%', height: 14 }} />
                <div className="skeleton" style={{ width: '55%', height: 12 }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TrackListSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading tracks" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.5rem 0.75rem' }}>
          <div className="skeleton" style={{ width: 44, height: 44, borderRadius: 8, flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="skeleton" style={{ width: '48%', height: 14 }} />
            <div className="skeleton" style={{ width: '28%', height: 12 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
