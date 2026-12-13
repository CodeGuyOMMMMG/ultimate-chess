import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogIn, UserPlus, Sparkles, UserRound } from 'lucide-react';
import { useApp } from '../stores/app';
import { sound } from '../lib/sound';

export function WelcomePage() {
  const { loginGuest, login, register, showToast, user } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'guest' | 'login' | 'register'>('guest');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [guestName, setGuestName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = () => {
    sound.play('opponentJoin');
    showToast('Welcome to Ultimate Chess!', 'success');
    navigate('/play');
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (tab === 'guest') await loginGuest(guestName.trim() || undefined);
      else if (tab === 'login') await login(username.trim(), password);
      else await register(username.trim(), password);
      finish();
    } catch (e) {
      setError((e as Error).message);
      sound.play('illegal');
    } finally {
      setBusy(false);
    }
  };

  if (user) {
    return (
      <div className="page" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <div className="card card-pad center" style={{ maxWidth: 400 }}>
          <div className="avatar" style={{ width: 60, height: 60, fontSize: 24, margin: '0 auto 14px', background: 'linear-gradient(135deg,#8b5cf6,#22d3ee)' }}>{user.username[0].toUpperCase()}</div>
          <h2 style={{ fontSize: 20, marginBottom: 6 }}>You&apos;re signed in as {user.username}</h2>
          <p className="muted small" style={{ marginBottom: 16 }}>Head to the board whenever you&apos;re ready.</p>
          <button className="btn btn-primary" onClick={() => navigate('/play')}>Start playing</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ display: 'grid', placeItems: 'center', minHeight: '70vh' }}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card card-pad" style={{ width: 'min(440px, 100%)' }}>
        <div className="center" style={{ marginBottom: 18 }}>
          <div style={{ width: 54, height: 54, borderRadius: 15, margin: '0 auto 12px', display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg,#fbbf24,#f97316)', boxShadow: '0 10px 30px rgba(245,158,11,0.35)' }}>
            <span style={{ fontSize: 26 }}>♛</span>
          </div>
          <h1 style={{ fontSize: 24, marginBottom: 4 }}>Sit at the table</h1>
          <p className="muted small" style={{ margin: 0 }}>Jump in instantly as a guest, or keep your progress forever.</p>
        </div>

        <div className="segmented" style={{ width: '100%', marginBottom: 16 }}>
          {[
            { id: 'guest', label: 'Guest', icon: Sparkles },
            { id: 'login', label: 'Log in', icon: LogIn },
            { id: 'register', label: 'Register', icon: UserPlus },
          ].map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => { setTab(t.id as typeof tab); setError(null); sound.play('click'); }} style={{ flex: 1 }}>
              <span className="row" style={{ gap: 5, justifyContent: 'center' }}><t.icon size={12} /> {t.label}</span>
            </button>
          ))}
        </div>

        {tab === 'guest' ? (
          <div className="stack" style={{ gap: 14 }}>
            <div className="field">
              <span className="field-label">Display name (optional)</span>
              <input className="input" placeholder="Auto-generated if empty" value={guestName} maxLength={20} onChange={(e) => setGuestName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
            </div>
            <p className="tiny faint" style={{ margin: 0 }}>Guest accounts live on this device. Register to log in anywhere.</p>
            <button className="btn btn-gold btn-lg" onClick={submit} disabled={busy}>
              {busy ? <span className="spinner" /> : <UserRound size={17} />} Continue as guest
            </button>
          </div>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            <div className="field">
              <span className="field-label">Username</span>
              <input className="input" placeholder="AskThePieces" value={username} maxLength={20} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="field">
              <span className="field-label">Password</span>
              <input className="input" type="password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
            </div>
            <button className="btn btn-primary btn-lg" onClick={submit} disabled={busy || !username || password.length < (tab === 'register' ? 6 : 1)}>
              {busy ? <span className="spinner" /> : tab === 'login' ? <LogIn size={17} /> : <UserPlus size={17} />}
              {tab === 'login' ? 'Log in' : 'Create account'}
            </button>
          </div>
        )}
        {error && <div className="chip chip-rose" style={{ marginTop: 12, display: 'flex' }}>{error}</div>}
      </motion.div>
    </div>
  );
}
