import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, getApiBase, getArtworkUrl, getStreamUrl, type Track } from '../api/client';
import { applyDynamicColorFromImage } from '../theme/dynamicColor';
import { useSettingsStore } from './settingsStore';
import { useTasteStore } from './tasteStore';
import { mintVideoPoToken } from '../utils/poToken';

interface PlayerState {
  audio: HTMLAudioElement | null;
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  toastMessage: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  sleepTimerEnd: number | null;
  sleepAfterSong: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  nowPlayingOpen: boolean;
  listenWs: WebSocket | null;
  listenRoomCode: string;
  initAudio: () => void;
  playTrack: (track: Track, newQueue?: Track[], fromSync?: boolean) => void;
  togglePlay: (fromSync?: boolean) => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number, fromSync?: boolean) => void;
  setVolume: (vol: number) => void;
  setPlaybackRate: (rate: number) => void;
  setSleepTimer: (mode: number | 'end_of_song' | null) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  showToast: (msg: string) => void;
  setNowPlayingOpen: (open: boolean) => void;
  connectListenRoom: (roomCode: string) => void;
  disconnectListenRoom: () => void;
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

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => {
  let scrobbledVideoId: string | null = null;
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const broadcastSync = (type: string, payload: Record<string, any> = {}) => {
    const ws = get().listenWs;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, ...payload }));
    }
  };

  return {
    audio: null,
    currentTrack: null,
    queue: [],
    currentIndex: -1,
    isPlaying: false,
    isBuffering: false,
    toastMessage: null,
    currentTime: 0,
    duration: 0,
    volume: 0.9,
    playbackRate: 1,
    sleepTimerEnd: null,
    sleepAfterSong: false,
    shuffle: false,
    repeat: 'off',
    nowPlayingOpen: false,
    listenWs: null,
    listenRoomCode: '',

    initAudio: () => {
      if (get().audio) return;
      const audio = new Audio();
      audio.volume = get().volume;
      audio.playbackRate = get().playbackRate;
      audio.preload = 'metadata';

      audio.addEventListener('timeupdate', () => {
        const t = audio.currentTime || 0;
        const d = audio.duration || 0;
        set({ currentTime: t });

        const sleepEnd = get().sleepTimerEnd;
        if (sleepEnd && Date.now() >= sleepEnd) {
          audio.pause();
          set({ sleepTimerEnd: null });
        }

        const track = get().currentTrack;
        const lbToken = useSettingsStore.getState().listenBrainzToken;
        if (track && lbToken && d > 20 && t / d >= 0.5 && scrobbledVideoId !== track.videoId) {
          scrobbledVideoId = track.videoId;
          api.scrobbleListenBrainz(lbToken, track).catch(() => {});
        }
      });
      audio.addEventListener('loadedmetadata', () => {
        set({ duration: audio.duration || 0 });
      });
      audio.addEventListener('waiting', () => set({ isBuffering: true }));
      audio.addEventListener('canplay', () => set({ isBuffering: false }));
      audio.addEventListener('playing', () => set({ isBuffering: false, isPlaying: true }));
      audio.addEventListener('error', () => {
        set({ isBuffering: false, isPlaying: false });
        get().showToast('Playback failed for this track');
      });
      audio.addEventListener('play', () => set({ isPlaying: true }));
      audio.addEventListener('pause', () => set({ isPlaying: false, isBuffering: false }));
      audio.addEventListener('ended', () => {
        if (get().sleepAfterSong) {
          set({ sleepAfterSong: false });
          return;
        }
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

    playTrack: async (track, newQueue, fromSync = false) => {
      get().initAudio();
      const audio = get().audio!;
      const hasExplicitQueue = Boolean(newQueue && newQueue.length > 0);
      let queue = hasExplicitQueue ? [...newQueue!] : [track];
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
        isBuffering: true,
      });

      const dynamicColor = useSettingsStore.getState().dynamicColor;
      applyDynamicColorFromImage(getArtworkUrl(track.thumbnails), dynamicColor);
      updateMediaSession(track, {
        togglePlay: get().togglePlay,
        next: get().next,
        prev: get().prev,
        seek: get().seek,
      });

      api.recordHistory(track, track.durationSec || 0).catch(() => {});
      useTasteStore.getState().recordPlay(track);
      if (!fromSync) {
        broadcastSync('PLAY_TRACK', { track });
      }

      // Fetch YouTube Music Up Next / Radio recommendations whenever playing a single song
      if (!hasExplicitQueue) {
        api
          .upNext(track.videoId)
          .then(({ tracks }) => {
            if (get().currentTrack?.videoId !== track.videoId) return;
            const filtered = tracks.filter((t) => t.videoId !== track.videoId);
            if (filtered.length > 0) {
              set((state) => ({
                queue: [state.currentTrack || track, ...filtered],
                currentIndex: 0,
              }));
            }
          })
          .catch(() => {});
      }

      const pot = await mintVideoPoToken(track.videoId);
      if (get().currentTrack?.videoId !== track.videoId) return;

      audio.src = getStreamUrl(track.videoId, pot);
      audio.playbackRate = get().playbackRate;
      audio.play().catch(() => {});
    },

    togglePlay: async (fromSync = false) => {
      get().initAudio();
      const audio = get().audio;
      const track = get().currentTrack;
      if (!audio || !track) return;

      // Resume a browser-restored track that hasn't loaded its stream URL yet
      if (!audio.src) {
        const resumeAt = get().currentTime;
        set({ isBuffering: true });
        const pot = await mintVideoPoToken(track.videoId);
        if (get().currentTrack?.videoId !== track.videoId) return;
        audio.src = getStreamUrl(track.videoId, pot);
        audio.playbackRate = get().playbackRate;
        if (resumeAt > 0) {
          audio.addEventListener(
            'loadedmetadata',
            () => {
              if (resumeAt < (audio.duration || Infinity)) {
                audio.currentTime = resumeAt;
              }
            },
            { once: true }
          );
        }
        audio.play().catch(() => {});
        applyDynamicColorFromImage(getArtworkUrl(track.thumbnails), useSettingsStore.getState().dynamicColor);
        if (!fromSync) broadcastSync('PLAY');
        return;
      }

      if (audio.paused) {
        audio.play().catch(() => {});
        if (!fromSync) broadcastSync('PLAY');
      } else {
        audio.pause();
        if (!fromSync) broadcastSync('PAUSE');
      }
    },

    next: () => {
      const { currentTrack, currentTime, duration, queue, currentIndex, shuffle, repeat } = get();
      if (currentTrack && duration > 30 && currentTime < 15) {
        useTasteStore.getState().recordSkip(currentTrack);
      }
      if (queue.length === 0) return;
      let nextIdx = currentIndex + 1;
      if (shuffle && queue.length > 1) {
        nextIdx = Math.floor(Math.random() * queue.length);
      } else if (nextIdx >= queue.length) {
        if (repeat === 'all') {
          nextIdx = 0;
        } else if (currentTrack) {
          // Radio autoplay when reaching the end of the queue
          api
            .upNext(currentTrack.videoId)
            .then(({ tracks }) => {
              const seen = new Set(get().queue.map((t) => t.videoId));
              const fresh = tracks.filter((t) => !seen.has(t.videoId));
              if (fresh.length > 0) {
                const updated = [...get().queue, ...fresh];
                get().playTrack(fresh[0], updated);
              }
            })
            .catch(() => {});
          return;
        } else {
          return;
        }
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

    seek: (seconds, fromSync = false) => {
      const audio = get().audio;
      if (!audio) return;
      audio.currentTime = seconds;
      set({ currentTime: seconds });
      if (!fromSync) broadcastSync('SEEK', { position: seconds });
    },

    setVolume: (volume) => {
      const audio = get().audio;
      if (audio) audio.volume = volume;
      set({ volume });
    },

    setPlaybackRate: (playbackRate) => {
      const audio = get().audio;
      if (audio) audio.playbackRate = playbackRate;
      set({ playbackRate });
    },

    setSleepTimer: (mode) => {
      if (mode === null) {
        set({ sleepTimerEnd: null, sleepAfterSong: false });
      } else if (mode === 'end_of_song') {
        set({ sleepTimerEnd: null, sleepAfterSong: true });
      } else {
        set({ sleepTimerEnd: Date.now() + mode * 60 * 1000, sleepAfterSong: false });
      }
    },

    toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),

    cycleRepeat: () =>
      set((s) => ({
        repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off',
      })),

    addToQueue: (track) => {
      set((s) => ({ queue: [...s.queue, track] }));
      get().showToast(`Added "${track.title}" to queue`);
    },

    playNext: (track) => {
      set((s) => {
        const nextQueue = [...s.queue];
        nextQueue.splice(Math.max(0, s.currentIndex + 1), 0, track);
        return { queue: nextQueue };
      });
      get().showToast(`"${track.title}" will play next`);
    },

    removeFromQueue: (index) =>
      set((s) => {
        if (index === s.currentIndex) return s;
        const nextQueue = s.queue.filter((_, i) => i !== index);
        const nextIdx = index < s.currentIndex ? s.currentIndex - 1 : s.currentIndex;
        return { queue: nextQueue, currentIndex: nextIdx };
      }),

    showToast: (msg) => {
      if (toastTimer) clearTimeout(toastTimer);
      set({ toastMessage: msg });
      toastTimer = setTimeout(() => set({ toastMessage: null }), 2600);
    },

    setNowPlayingOpen: (nowPlayingOpen) => set({ nowPlayingOpen }),

    connectListenRoom: (roomCode) => {
      const existing = get().listenWs;
      if (existing) existing.close();
      const cleanRoom = roomCode.trim();
      if (!cleanRoom) return;

      const base = getApiBase().replace(/^http/, 'ws');
      const token = useSettingsStore.getState().authToken;
      const params = new URLSearchParams({ room: cleanRoom });
      if (token) params.set('token', token);

      const ws = new WebSocket(`${base}/ws/listen?${params.toString()}`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'PLAY_TRACK' && msg.track) {
            get().playTrack(msg.track, undefined, true);
          } else if (msg.type === 'PLAY') {
            const audio = get().audio;
            if (audio && audio.paused) audio.play().catch(() => {});
          } else if (msg.type === 'PAUSE') {
            const audio = get().audio;
            if (audio && !audio.paused) audio.pause();
          } else if (msg.type === 'SEEK' && typeof msg.position === 'number') {
            get().seek(msg.position, true);
          }
        } catch {
          // Ignore malformed sync packets
        }
      };
      ws.onclose = () => {
        if (get().listenWs === ws) set({ listenWs: null, listenRoomCode: '' });
      };
      set({ listenWs: ws, listenRoomCode: cleanRoom });
    },

    disconnectListenRoom: () => {
      const ws = get().listenWs;
      if (ws) ws.close();
      set({ listenWs: null, listenRoomCode: '' });
    },
  };
},
    {
      name: 'beatnest-player',
      partialize: (state) => ({
        currentTrack: state.currentTrack,
        queue: state.queue.slice(0, 30),
        currentIndex: state.currentIndex,
        currentTime: state.currentTime,
        duration: state.duration,
        volume: state.volume,
        playbackRate: state.playbackRate,
        shuffle: state.shuffle,
        repeat: state.repeat,
      }),
    }
  )
);
