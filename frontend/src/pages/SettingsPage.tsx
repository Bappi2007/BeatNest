import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { usePlayerStore } from '../store/playerStore';
import { useSettingsStore } from '../store/settingsStore';
import { useTasteStore } from '../store/tasteStore';

export function SettingsPage() {
  const {
    theme,
    dynamicColor,
    quality,
    apiUrl,
    authToken,
    listenBrainzToken,
    setTheme,
    setDynamicColor,
    setQuality,
    setApiUrl,
    setAuthToken,
    setListenBrainzToken,
  } = useSettingsStore();

  const { listenRoomCode, connectListenRoom, disconnectListenRoom } = usePlayerStore();
  const { recentTracks, searchHistory, artistScores, clearTaste } = useTasteStore();
  const [roomInput, setRoomInput] = useState(listenRoomCode || '');
  const [cookie, setCookie] = useState('');
  const [ytConnected, setYtConnected] = useState(false);
  const [health, setHealth] = useState<string>('Checking...');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    api.health().then((r) => setHealth(r.ok ? `Connected (${r.engine})` : 'Offline')).catch(() => setHealth('Unreachable'));
    api.authStatus().then((r) => setYtConnected(r.youtubeConnected)).catch(() => {});
  }, [apiUrl, authToken]);

  const handleSaveCookie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cookie.trim()) return;
    try {
      await api.setYouTubeCookie(cookie.trim());
      setYtConnected(true);
      setCookie('');
      setStatusMsg('YouTube cookie saved.');
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  const handleDisconnect = async () => {
    await api.clearYouTubeCookie().catch(() => {});
    setYtConnected(false);
    setStatusMsg('YouTube account disconnected.');
  };

  const handleExportBackup = async () => {
    const data = await api.exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `beatnest-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = await api.importBackup(parsed);
      setStatusMsg(`Imported ${res.importedSongs} songs and ${res.importedPlaylists} playlists.`);
    } catch (err: any) {
      setStatusMsg(`Backup import failed: ${err.message}`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', maxWidth: 640 }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Settings</h1>

      <section style={{ background: 'var(--md-surface)', padding: '1.25rem', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Appearance & Playback</h2>
        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Theme</span>
          <select value={theme} onChange={(e) => setTheme(e.target.value as 'dark' | 'light')} style={{ background: 'var(--md-surface-container)', padding: '0.4rem 0.8rem', borderRadius: 8, border: '1px solid var(--md-border)' }}>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Dynamic Album Art Colors</span>
          <input type="checkbox" checked={dynamicColor} onChange={(e) => setDynamicColor(e.target.checked)} />
        </label>
        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Audio Quality</span>
          <select value={quality} onChange={(e) => setQuality(e.target.value as 'high' | 'medium' | 'low')} style={{ background: 'var(--md-surface-container)', padding: '0.4rem 0.8rem', borderRadius: 8, border: '1px solid var(--md-border)' }}>
            <option value="high">High (Best AAC/Opus)</option>
            <option value="medium">Medium</option>
            <option value="low">Low (Data Saver)</option>
          </select>
        </label>
      </section>

      <section style={{ background: 'var(--md-surface)', padding: '1.25rem', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Listen Together (Real-Time Sync)</h2>
        <div style={{ fontSize: '0.88rem', color: 'var(--md-text-muted)' }}>
          {listenRoomCode ? `Connected to room: ${listenRoomCode}` : 'Not connected to a room'}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            value={roomInput}
            onChange={(e) => setRoomInput(e.target.value)}
            placeholder="Enter room code (e.g. chill-mix)"
            style={{ flex: 1, padding: '0.55rem 0.8rem', borderRadius: 10, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)' }}
          />
          <button type="button" className="pill-btn" onClick={() => connectListenRoom(roomInput)}>
            Join Room
          </button>
          {listenRoomCode && (
            <button type="button" className="pill-btn secondary" onClick={disconnectListenRoom}>
              Leave
            </button>
          )}
        </div>
      </section>

      <section style={{ background: 'var(--md-surface)', padding: '1.25rem', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Integrations & Backup</h2>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: '0.88rem' }}>ListenBrainz User Token (auto-scrobbles at 50% playback)</span>
          <input type="password" value={listenBrainzToken} onChange={(e) => setListenBrainzToken(e.target.value)} placeholder="Optional ListenBrainz token" style={{ padding: '0.55rem 0.8rem', borderRadius: 10, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)' }} />
        </label>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="pill-btn secondary" onClick={handleExportBackup}>
            Export Backup JSON
          </button>
          <label className="pill-btn secondary" style={{ cursor: 'pointer' }}>
            Import Backup JSON
            <input type="file" accept="application/json" onChange={handleImportBackup} style={{ display: 'none' }} />
          </label>
          <button
            type="button"
            className="pill-btn secondary"
            onClick={() => {
              clearTaste();
              setStatusMsg('Cleared browser taste, search history, and Home cache.');
            }}
          >
            Clear Browser Cache ({recentTracks.length} tracks · {searchHistory.length} searches · {Object.keys(artistScores).length} artists)
          </button>
        </div>
      </section>

      <section style={{ background: 'var(--md-surface)', padding: '1.25rem', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Server Connection</h2>
        <div style={{ fontSize: '0.9rem', color: 'var(--md-text-muted)' }}>Backend status: <strong>{health}</strong></div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: '0.88rem' }}>Backend API URL (localhost, Render, or Raspberry Pi Tunnel)</span>
          <input value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} style={{ padding: '0.55rem 0.8rem', borderRadius: 10, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: '0.88rem' }}>App Access Token (optional)</span>
          <input type="password" value={authToken} onChange={(e) => setAuthToken(e.target.value)} placeholder="Leave blank for local use" style={{ padding: '0.55rem 0.8rem', borderRadius: 10, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)' }} />
        </label>
      </section>

      <section style={{ background: 'var(--md-surface)', padding: '1.25rem', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>YouTube Music Account</h2>
        <div style={{ fontSize: '0.9rem', color: 'var(--md-text-muted)' }}>
          Status: <strong>{ytConnected ? 'Connected' : 'Guest Mode'}</strong>
        </div>
        <form onSubmit={handleSaveCookie} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <textarea
            rows={3}
            value={cookie}
            onChange={(e) => setCookie(e.target.value)}
            placeholder="Paste YouTube Music Cookie header here (optional)..."
            style={{ padding: '0.6rem 0.8rem', borderRadius: 10, background: 'var(--md-surface-container)', border: '1px solid var(--md-border)', resize: 'vertical' }}
          />
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="pill-btn">Save Cookie</button>
            {ytConnected && (
              <button type="button" className="pill-btn secondary" onClick={handleDisconnect}>Disconnect</button>
            )}
          </div>
        </form>
        {statusMsg && <p style={{ fontSize: '0.85rem', color: 'var(--md-primary)' }}>{statusMsg}</p>}
      </section>
    </div>
  );
}
