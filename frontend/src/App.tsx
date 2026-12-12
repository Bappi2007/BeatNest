import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export function App() {
  const [health, setHealth] = useState<{ ok: boolean; engine: string } | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((res) => res.json())
      .then(setHealth)
      .catch(() => setHealth({ ok: false, engine: 'unreachable' }));
  }, []);

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', background: '#111318', color: '#e2e2e9', minHeight: '100vh' }}>
      <h1>Metro Web</h1>
      <p>Backend status: {health ? (health.ok ? `Connected (${health.engine})` : 'Disconnected') : 'Checking...'}</p>
    </div>
  );
}
