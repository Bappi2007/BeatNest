import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
  theme: 'dark' | 'light';
  dynamicColor: boolean;
  quality: 'high' | 'medium' | 'low';
  apiUrl: string;
  authToken: string;
  listenRoom: string;
  listenBrainzToken: string;
  setTheme: (theme: 'dark' | 'light') => void;
  setDynamicColor: (enabled: boolean) => void;
  setQuality: (quality: 'high' | 'medium' | 'low') => void;
  setApiUrl: (url: string) => void;
  setAuthToken: (token: string) => void;
  setListenRoom: (room: string) => void;
  setListenBrainzToken: (token: string) => void;
}

export function getDefaultApiUrl(): string {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined' && window.location.port !== '3000') {
    return window.location.origin;
  }
  return 'http://localhost:3001';
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'dark',
      dynamicColor: true,
      quality: 'high',
      apiUrl: getDefaultApiUrl(),
      authToken: '',
      listenRoom: '',
      listenBrainzToken: '',
      setTheme: (theme) => {
        document.documentElement.setAttribute('data-theme', theme);
        set({ theme });
      },
      setDynamicColor: (dynamicColor) => set({ dynamicColor }),
      setQuality: (quality) => set({ quality }),
      setApiUrl: (apiUrl) => set({ apiUrl }),
      setAuthToken: (authToken) => set({ authToken }),
      setListenRoom: (listenRoom) => set({ listenRoom }),
      setListenBrainzToken: (listenBrainzToken) => set({ listenBrainzToken }),
    }),
    { name: 'metro-web-settings' }
  )
);
