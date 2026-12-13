import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Shelf, Track } from '../api/client';

interface TasteState {
  artistScores: Record<string, number>;
  recentTracks: Track[];
  searchHistory: string[];
  homeCache: { shelves: Shelf[]; cachedAt: number } | null;
  recordPlay: (track: Track) => void;
  recordLike: (track: Track) => void;
  recordSkip: (track: Track) => void;
  addSearchQuery: (q: string) => void;
  removeSearchQuery: (q: string) => void;
  setHomeCache: (shelves: Shelf[]) => void;
  clearTaste: () => void;
}

export const useTasteStore = create<TasteState>()(
  persist(
    (set) => ({
      artistScores: {},
      recentTracks: [],
      searchHistory: [],
      homeCache: null,

      recordPlay: (track) =>
        set((s) => {
          const scores = { ...s.artistScores };
          for (const a of track.artists || []) {
            if (!a.name) continue;
            scores[a.name] = Math.min(500, (scores[a.name] || 0) + 2);
          }
          const recentTracks = [
            track,
            ...s.recentTracks.filter((t) => t.videoId !== track.videoId),
          ].slice(0, 20);
          return { artistScores: scores, recentTracks };
        }),

      recordLike: (track) =>
        set((s) => {
          const scores = { ...s.artistScores };
          for (const a of track.artists || []) {
            if (!a.name) continue;
            scores[a.name] = Math.min(500, (scores[a.name] || 0) + 4);
          }
          return { artistScores: scores };
        }),

      recordSkip: (track) =>
        set((s) => {
          const scores = { ...s.artistScores };
          for (const a of track.artists || []) {
            if (!a.name) continue;
            scores[a.name] = Math.max(0, (scores[a.name] || 0) - 1);
          }
          return { artistScores: scores };
        }),

      addSearchQuery: (q) =>
        set((s) => {
          const clean = q.trim();
          if (!clean) return s;
          return {
            searchHistory: [
              clean,
              ...s.searchHistory.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
            ].slice(0, 12),
          };
        }),

      removeSearchQuery: (q) =>
        set((s) => ({
          searchHistory: s.searchHistory.filter((item) => item !== q),
        })),

      setHomeCache: (shelves) =>
        set({ homeCache: { shelves, cachedAt: Date.now() } }),

      clearTaste: () =>
        set({ artistScores: {}, recentTracks: [], searchHistory: [], homeCache: null }),
    }),
    { name: 'beatnest-taste' }
  )
);
