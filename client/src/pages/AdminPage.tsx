import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Ban, Coins, Crown, Search, Shield, ShieldCheck, Star, Users, Swords, Wifi } from 'lucide-react';
import { api, type AdminUser } from '../lib/api';
import { useApp } from '../stores/app';
import { sound } from '../lib/sound';

export function AdminPage() {
  const { user, showToast } = useApp();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<{ users: number; games: number; online: number; inProgress: number; waiting: number; activeGames: { id: string; variant: string; mode: string; white: string; black: string; moves: number; startedAt: number }[] } | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = async (q?: string) => {
    try {
      const [ov, list] = await Promise.all([api.adminOverview(), api.adminUsers(q)]);
      setOverview(ov);
      setUsers(list.users);
    } catch (e) {
      showToast((e as Error).message, 'error');
    }
  };

  useEffect(() => {
    if (!user?.isAdmin) {
      navigate('/');
      return;
    }
    void load();
  }, [user?.isAdmin]);

  if (!user?.isAdmin) return null;

  const act = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(id);
    try {
      await fn();
      await load(query);
      sound.play('click');
      showToast(done, 'success');
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/')} style={{ marginBottom: 10 }}><ArrowLeft size={14} /> Home</button>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <span className="chip chip-gold"><Shield size={12} /> Admin</span>
          <span className="chip">Signed in as {user.username}</span>
        </div>
        <h1 style={{ fontSize: 'clamp(26px, 4vw, 38px)', marginBottom: 18 }}>Admin panel</h1>

        <div className="grid grid-4" style={{ marginBottom: 18 }}>
          {[
            { label: 'Players', value: overview?.users ?? '…', icon: Users, color: '#a78bfa' },
            { label: 'Online now', value: overview?.online ?? '…', icon: Wifi, color: '#34d399' },
            { label: 'Games in progress', value: overview?.inProgress ?? '…', icon: Swords, color: '#fbbf24' },
            { label: 'Waiting rooms', value: overview?.waiting ?? '…', icon: Users, color: '#22d3ee' },
            { label: 'Games played', value: overview?.games ?? '…', icon: Star, color: '#f472b6' },
          ].map((s) => (
            <div key={s.label} className="card card-pad">
              <div className="row-between">
                <span className="tiny faint" style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
                <s.icon size={15} color={s.color} />
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 6 }}>{s.value}</div>
            </div>
          ))}
        </div>

        <div className="card card-pad" style={{ marginBottom: 18 }}>
          <div className="row-between" style={{ marginBottom: 10 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>Games being played right now</span>
            <button className="btn btn-sm btn-ghost" onClick={() => load(query)}>Refresh</button>
          </div>
          {overview?.activeGames?.length ? (
            <div className="stack" style={{ gap: 6 }}>
              {overview.activeGames.map((g) => (
                <div key={g.id} className="row-between" style={{ padding: '8px 10px', borderRadius: 9, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)', fontSize: 13 }}>
                  <span className="truncate">{g.white} <span className="faint">vs</span> {g.black}</span>
                  <span className="row tiny faint" style={{ gap: 8 }}>
                    <span style={{ textTransform: 'capitalize' }}>{g.variant} · {g.mode}</span>
                    <span className="mono">{Math.ceil(g.moves / 2)} moves</span>
                    <span>{Math.max(1, Math.round((Date.now() - g.startedAt) / 60000))} min</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="muted small">Nobody is playing right now. (Finished and waiting games are no longer counted here.)</div>
          )}
        </div>

        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="row" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', gap: 10 }}>
            <Search size={15} className="faint" />
            <input
              className="input"
              placeholder="Search players…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load(query)}
              style={{ padding: '8px 12px', maxWidth: 280 }}
            />
            <button className="btn btn-sm" onClick={() => load(query)}>Search</button>
            <button className="btn btn-sm btn-ghost" onClick={() => { setQuery(''); void load(''); }}>Reset</button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ color: 'var(--faint)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {['Player', 'Coins', 'XP', 'Record', 'Actions'].map((h) => (
                    <th key={h} style={{ textAlign: 'left', padding: '10px 14px', borderBottom: '1px solid var(--border)', fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.06)', opacity: u.banned ? 0.55 : 1 }}>
                    <td style={{ padding: '9px 14px' }}>
                      <div className="row" style={{ gap: 8 }}>
                        <div className="avatar" style={{ width: 30, height: 30, fontSize: 13, background: u.isAdmin ? 'linear-gradient(135deg,#fbbf24,#f97316)' : undefined, color: u.isAdmin ? '#1a1205' : undefined }}>
                          {u.username[0]?.toUpperCase()}
                        </div>
                        <div>
                          <div className="row" style={{ gap: 5 }}>
                            <span style={{ fontWeight: 600 }}>{u.username}</span>
                            {u.isAdmin && <span className="chip chip-gold" style={{ padding: '0 6px', fontSize: 9 }}>ADMIN</span>}
                            {u.isGuest && <span className="chip" style={{ padding: '0 6px', fontSize: 9 }}>guest</span>}
                            {u.banned && <span className="chip chip-rose" style={{ padding: '0 6px', fontSize: 9 }}>banned</span>}
                            {u.id === user.id && <span className="chip chip-violet" style={{ padding: '0 6px', fontSize: 9 }}>you</span>}
                          </div>
                          <div className="tiny faint mono">{u.id.slice(0, 10)}…</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '9px 14px' }} className="mono">{u.coins}</td>
                    <td style={{ padding: '9px 14px' }} className="mono">{u.xp}</td>
                    <td style={{ padding: '9px 14px' }} className="tiny faint">{u.wins}W / {u.games}G</td>
                    <td style={{ padding: '9px 14px' }}>
                      <div className="row wrap" style={{ gap: 5 }}>
                        <button className="btn btn-sm" disabled={busy === u.id} title="Give 100 coins" onClick={() => act(u.id, () => api.adminGrant(u.id, 100, 0), 'Gave 100 coins')}>
                          <Coins size={12} /> +100
                        </button>
                        <button className="btn btn-sm" disabled={busy === u.id} title="Give 100 XP" onClick={() => act(u.id, () => api.adminGrant(u.id, 0, 100), 'Gave 100 XP')}>
                          <Star size={12} /> +100
                        </button>
                        <button className="btn btn-sm" disabled={busy === u.id} title={u.isAdmin ? 'Remove admin' : 'Make admin'} onClick={() => act(u.id, () => api.adminSetAdmin(u.id, !u.isAdmin), u.isAdmin ? 'Admin removed' : 'Promoted to admin')}>
                          {u.isAdmin ? <ShieldCheck size={12} /> : <Shield size={12} />}
                        </button>
                        <button className="btn btn-sm btn-danger" disabled={busy === u.id || u.id === user.id} title={u.banned ? 'Unban' : 'Ban'} onClick={() => act(u.id, () => api.adminBan(u.id, !u.banned), u.banned ? 'Player unbanned' : 'Player banned')}>
                          <Ban size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!users.length && (
                  <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center' }} className="muted small">No players found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card card-pad" style={{ marginTop: 16, borderColor: 'rgba(251,191,36,0.3)' }}>
          <div className="row" style={{ gap: 8 }}>
            <Crown size={15} className="gold" />
            <span className="small muted">Admin powers: grant coins and XP, promote or demote admins, and ban or unban accounts. The owner account <b>cgucks</b> is always an admin.</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
