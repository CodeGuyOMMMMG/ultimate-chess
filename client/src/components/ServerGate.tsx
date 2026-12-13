import { useState } from 'react';
import { Crown, Link2, Wifi } from 'lucide-react';

/**
 * Shown when the client was opened from the filesystem and no server address is
 * configured. The address is saved once and reused on every later open.
 */
export function ServerGate({ onConnected }: { onConnected: () => void }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const connect = async () => {
    const clean = url.trim().replace(/\/$/, '');
    if (!/^https?:\/\/.+/.test(clean)) {
      setError('Enter an address like https://your-app.onrender.com or http://192.168.1.20:3011');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const res = await fetch(`${clean}/api/health`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`Server answered ${res.status}`);
      localStorage.setItem('uc_server_override', clean);
      onConnected();
    } catch {
      setError('Could not reach that server. Check the address and that the server is running.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="card card-pad" style={{ width: 'min(460px, 100%)' }}>
        <div className="row" style={{ gap: 12, marginBottom: 18 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg, #fbbf24, #f97316)', display: 'grid', placeItems: 'center', boxShadow: '0 8px 24px rgba(245,158,11,0.3)' }}>
            <Crown size={22} color="#1a1205" />
          </div>
          <div>
            <h2 style={{ fontSize: 19 }}>Connect to your game server</h2>
            <div className="tiny faint">One-time setup · saved on this device</div>
          </div>
        </div>
        <p className="muted small" style={{ marginTop: 0, lineHeight: 1.6 }}>
          You opened Ultimate Chess from a file. Online play, accounts and matchmaking live on a server -
          enter its address below. If you only want to play offline, use <b>UltimateChess-Offline.html</b> instead.
        </p>
        <div className="field" style={{ margin: '14px 0' }}>
          <span className="field-label">Server address</span>
          <input
            className="input"
            placeholder="https://your-app.onrender.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && connect()}
            autoFocus
          />
        </div>
        {error && <div className="chip chip-rose" style={{ marginBottom: 12, display: 'flex' }}>{error}</div>}
        <button className="btn btn-primary btn-block" onClick={connect} disabled={checking}>
          {checking ? <span className="spinner" style={{ width: 15, height: 15 }} /> : <Wifi size={16} />}
          Connect
        </button>
        <div className="row tiny faint" style={{ gap: 6, marginTop: 14, lineHeight: 1.5 }}>
          <Link2 size={12} />
          Find this in your Render dashboard (for a deployed server) or run PLAY.cmd on your computer and use its local address.
        </div>
      </div>
    </div>
  );
}
