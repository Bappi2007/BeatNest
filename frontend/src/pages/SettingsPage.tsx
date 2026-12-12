import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useSettingsStore } from '../store/settingsStore';

export function SettingsPage() {
  const {
    theme,
    dynamicColor,
    quality,
    apiUrl,
    authToken,
    setTheme,
    setDynamicColor,
    setQuality,
    setApiUrl,
    setAuthToken,
  } = useSettingsStore();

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
            <option value="high">High (Best Opus/AAC)</option>
            <option value="medium">Medium</option>
            <option value="low">Low (Data Saver)</option>
          </select>
        </label>
      </section>

      <section style={{ background: 'var(--md-surface)', padding: '1.25rem', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Server Connection</h2>
        <div style={{ fontSize: '0.9rem', color: 'var(--md-text-muted)' }}>Backend status: <strong>{health}</strong></div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: '0.88rem' }}>Backend API URL (localhost or Raspberry Pi Tunnel)</span>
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
