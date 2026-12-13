import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Shelf } from '../api/client';
import { MediaCard } from './MediaCard';

export function ShelfCarousel({ shelf }: { shelf: Shelf }) {
  const rowRef = useRef<HTMLDivElement>(null);

  const scroll = (dir: -1 | 1) => {
    rowRef.current?.scrollBy({ left: dir * 560, behavior: 'smooth' });
  };

  return (
    <section>
      <div className="shelf-header">
        <h2 style={{ fontSize: '1.22rem', fontWeight: 700 }}>{shelf.title}</h2>
        <div className="shelf-scroll-controls" style={{ display: 'flex', gap: '0.4rem' }}>
          <button type="button" className="shelf-scroll-btn" aria-label={`Scroll ${shelf.title} left`} onClick={() => scroll(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="shelf-scroll-btn" aria-label={`Scroll ${shelf.title} right`} onClick={() => scroll(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div ref={rowRef} className="shelf-row">
        {shelf.items.map((item, idx) => (
          <MediaCard key={`${item.id}-${idx}`} item={item} />
        ))}
      </div>
    </section>
  );
}
