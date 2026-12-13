import { create } from 'zustand';
import { api, getArtworkUrl, getStreamUrl, type Track } from '../api/client';
import { applyDynamicColorFromImage } from '../theme/dynamicColor';
import { useSettingsStore } from './settingsStore';
import { mintVideoPoToken } from '../utils/poToken';

interface PlayerState {
  audio: HTMLAudioElement | null;
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  nowPlayingOpen: boolean;
  initAudio: () => void;
  playTrack: (track: Track, newQueue?: Track[]) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  setNowPlayingOpen: (open: boolean) => void;
}

function updateMediaSession(track: Track, actions: { togglePlay: () => void; next: () => void; prev: () => void; seek: (t: number) => void }) {
  if (!('mediaSession' in navigator)) return;
  const art = getArtworkUrl(track.thumbnails);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artists.map((a) => a.name).join(', ') || 'Unknown Artist',
    album: track.album?.name || '',
    artwork: art ? [{ src: art, sizes: '512x512', type: 'image/jpeg' }] : [],
  });
  navigator.mediaSession.setActionHandler('play', actions.togglePlay);
  navigator.mediaSession.setActionHandler('pause', actions.togglePlay);
  navigator.mediaSession.setActionHandler('nexttrack', actions.next);
  navigator.mediaSession.setActionHandler('previoustrack', actions.prev);
  navigator.mediaSession.setActionHandler('seekto', (details) => {
    if (typeof details.seekTime === 'number') actions.seek(details.seekTime);
  });
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  audio: null,
  currentTrack: null,
  queue: [],
  currentIndex: -1,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 0.9,
  shuffle: false,
  repeat: 'off',
  nowPlayingOpen: false,

  initAudio: () => {
    if (get().audio) return;
    const audio = new Audio();
    audio.volume = get().volume;
    audio.preload = 'metadata';

    audio.addEventListener('timeupdate', () => {
      set({ currentTime: audio.currentTime || 0 });
    });
    audio.addEventListener('loadedmetadata', () => {
      set({ duration: audio.duration || 0 });
    });
    audio.addEventListener('play', () => set({ isPlaying: true }));
    audio.addEventListener('pause', () => set({ isPlaying: false }));
    audio.addEventListener('ended', () => {
      const { repeat, audio: el } = get();
      if (repeat === 'one' && el) {
        el.currentTime = 0;
        el.play().catch(() => {});
      } else {
        get().next();
      }
    });

    set({ audio });
  },

  playTrack: async (track, newQueue) => {
    get().initAudio();
    const audio = get().audio!;
    let queue = newQueue && newQueue.length > 0 ? [...newQueue] : [...get().queue];
    let idx = queue.findIndex((t) => t.videoId === track.videoId);
    if (idx === -1) {
      queue = [track, ...queue];
      idx = 0;
    }

    set({
      currentTrack: track,
      queue,
      currentIndex: idx,
      currentTime: 0,
      duration: track.durationSec || 0,
    });

    const dynamicColor = useSettingsStore.getState().dynamicColor;
    applyDynamicColorFromImage(getArtworkUrl(track.thumbnails), dynamicColor);
    updateMediaSession(track, {
      togglePlay: get().togglePlay,
      next: get().next,
      prev: get().prev,
      seek: get().seek,
    });

    api.recordHistory(track, 0).catch(() => {});

    // Mint videoId-bound PO token in the browser before loading <audio> so stream never hits 403
    const pot = await mintVideoPoToken(track.videoId);
    if (get().currentTrack?.videoId !== track.videoId) return;

    audio.src = getStreamUrl(track.videoId, pot);
    audio.play().catch(() => {});

    // Auto-populate Up Next if playing a single track
    if (queue.length <= 1) {
      api
        .upNext(track.videoId)
        .then(({ tracks }) => {
          const filtered = tracks.filter((t) => t.videoId !== track.videoId);
          if (filtered.length > 0) {
            set((state) => ({ queue: [state.queue[0], ...filtered] }));
          }
        })
        .catch(() => {});
    }
  },

  togglePlay: () => {
    const audio = get().audio;
    if (!audio || !get().currentTrack) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  },

  next: () => {
    const { queue, currentIndex, shuffle, repeat } = get();
    if (queue.length === 0) return;
    let nextIdx = currentIndex + 1;
    if (shuffle && queue.length > 1) {
      nextIdx = Math.floor(Math.random() * queue.length);
    } else if (nextIdx >= queue.length) {
      if (repeat === 'all') nextIdx = 0;
      else return;
    }
    const nextTrack = queue[nextIdx];
    if (nextTrack) get().playTrack(nextTrack, queue);
  },

  prev: () => {
    const { audio, queue, currentIndex } = get();
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      return;
    }
    const prevIdx = currentIndex - 1;
    if (prevIdx >= 0 && queue[prevIdx]) {
      get().playTrack(queue[prevIdx], queue);
    }
  },

  seek: (seconds) => {
    const audio = get().audio;
    if (!audio) return;
    audio.currentTime = seconds;
    set({ currentTime: seconds });
  },

  setVolume: (volume) => {
    const audio = get().audio;
    if (audio) audio.volume = volume;
    set({ volume });
  },

  toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),

  cycleRepeat: () =>
    set((s) => ({
      repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off',
    })),

  addToQueue: (track) => set((s) => ({ queue: [...s.queue, track] })),

  playNext: (track) =>
    set((s) => {
      const nextQueue = [...s.queue];
      nextQueue.splice(Math.max(0, s.currentIndex + 1), 0, track);
      return { queue: nextQueue };
    }),

  setNowPlayingOpen: (nowPlayingOpen) => set({ nowPlayingOpen }),
}));
