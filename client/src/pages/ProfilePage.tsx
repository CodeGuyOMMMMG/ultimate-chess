import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Award, ChevronRight, Flame, Gamepad2, Swords, Target, TrendingUp, Trophy, Zap } from 'lucide-react';
import { useApp } from '../stores/app';
import { api } from '../lib/api';
import type { Achievement, Challenge, GameRecord, PlayerStats } from '../types';
import { VARIANT_NAMES } from '../lib/format';
import { sound } from '../lib/sound';

export function ProfilePage() {
  const { user, setUser, showToast, challenges, loadChallenges, catalog, signOut } = useApp();
  const navigate = useNavigate();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [games, setGames] = useState<GameRecord[]>([]);
  const [username, setUsername] = useState(user?.username || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    api.profile().then((res) => {
      setStats(res.stats);
      setAchievements(res.achievements);
      setGames(res.games);
    }).catch(() => {});
    loadChallenges();
  }, [user?.id]);

  useEffect(() => { setUsername(user?.username || ''); }, [user?.username]);

  if (!user) {
    return (
      <div className="page" style={{ display: 'grid', placeItems: 'center', minHeight: '50vh' }}>
        <div className="card card-pad center" style={{ maxWidth: 380 }}>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>No player yet</h2>
          <p className="muted small" style={{ marginBottom: 14 }}>Create a guest player or an account to see your profile.</p>
          <Link to="/welcome" className="btn btn-primary">Create a player</Link>
        </div>
      </div>
    );
  }

  const winRate = stats && stats.games ? Math.round((stats.wins / stats.games) * 100) : 0;
  const bestRating = stats ? Math.max(1200, ...Object.values(stats.peakRatings || {})) : 1200;
  const currentRating = stats ? Math.max(1200, ...Object.values(stats.ratings || {})) : 1200;
  const backgroundGradient = (catalog?.cosmetics || []).find((c) => c.id === user.equipped?.background)?.gradient
    || 'linear-gradient(120deg, rgba(139,92,246,0.5), rgba(34,211,238,0.2), rgba(251,191,36,0.3))';

  const saveName = async () => {
    if (!username.trim() || username === user.username) return;
    setSaving(true);
    try {
      const { user: next } = await api.updateProfile({ username: username.trim() });
      setUser(next);
      showToast('Username updated', 'success');
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const claim = async (c: Challenge) => {
    try {
      const { user: next, reward } = await api.claimChallenge(c.id, c.kind);
      setUser(next);
      sound.play('achievement');
      showToast(`Claimed +${reward.xp} XP, +${reward.coins} coins`, 'reward');
      loadChallenges();
    } catch (e) {
      showToast((e as Error).message, 'error');
    }
  };

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="card" style={{ overflow: 'hidden', marginBottom: 18 }}>
          <div style={{ height: 110, background: backgroundGradient, position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at 20% 30%, rgba(255,255,255,0.18) 0 2px, transparent 2px), radial-gradient(circle at 70% 60%, rgba(255,255,255,0.12) 0 1px, transparent 1px)', backgroundSize: '90px 90px, 60px 60px' }} />
          </div>
          <div style={{ padding: '0 22px 20px', marginTop: -34 }}>
            <div className="row wrap" style={{ alignItems: 'flex-end', gap: 14 }}>
              <div className="avatar" style={{ width: 84, height: 84, fontSize: 34, border: '4px solid #0b0f19', background: 'linear-gradient(135deg,#8b5cf6,#22d3ee)' }}>
                {user.username[0].toUpperCase()}
              </div>
              <div className="stretch" style={{ paddingBottom: 4 }}>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: 24 }}>{user.username}</h2>
                  {user.isAdmin && <span className="chip chip-gold" style={{ fontWeight: 800 }}>ADMIN</span>}
                  {user.isGuest ? <span className="chip">Guest</span> : <span className="chip chip-green">Member</span>}
                </div>
                <div className="row tiny faint" style={{ gap: 10, marginTop: 4 }}>
                  <span><Trophy size={11} /> {currentRating} rating</span>
                  <span><Target size={11} /> Peak {bestRating}</span>
                  <span><Award size={11} /> {user.achievements?.length || 0} achievements</span>
                </div>
              </div>
              <div className="row" style={{ gap: 8, paddingBottom: 4 }}>
                <div className="chip chip-gold" style={{ fontSize: 13 }}>◉ {user.coins} coins</div>
                <div className="chip chip-violet" style={{ fontSize: 13 }}>{user.xp} XP</div>
              </div>
            </div>
            <div style={{ marginTop: 16 }}>
              <div className="row-between tiny" style={{ marginBottom: 5 }}>
                <span className="muted">Level {Math.max(1, Math.floor(user.xp / 400) + 1)} · {Math.floor((user.xp % 400) / 4)}% to next level</span>
                <span className="faint">{user.xp % 400} / 400 XP</span>
              </div>
              <div className="xp-bar" style={{ height: 10 }}><div style={{ width: `${(user.xp % 400) / 4}%` }} /></div>
            </div>
          </div>
        </div>

        <div className="grid grid-4" style={{ marginBottom: 18 }}>
          {[
            { label: 'Rating', value: currentRating, icon: TrendingUp, color: '#a78bfa' },
            { label: 'Wins', value: stats?.wins ?? 0, icon: Swords, color: '#34d399' },
            { label: 'Win rate', value: `${winRate}%`, icon: Target, color: '#fbbf24' },
            { label: 'Streak', value: stats?.streak ?? 0, icon: Flame, color: '#f472b6' },
          ].map((s) => (
            <div key={s.label} className="card card-pad">
              <div className="row-between">
                <span className="tiny faint" style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
                <s.icon size={15} color={s.color} />
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 6 }}>{s.value}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 380px', gap: 18, alignItems: 'start' }} id="profile-layout">
          <div className="stack" style={{ gap: 18 }}>
            <div className="card card-pad">
              <div className="row-between" style={{ marginBottom: 12 }}>
                <div className="row" style={{ gap: 8 }}><Gamepad2 size={16} className="gold" /><h3 style={{ fontSize: 16 }}>Recent games</h3></div>
                <button className="btn btn-ghost btn-sm" onClick={() => navigate('/history')}>All <ChevronRight size={13} /></button>
              </div>
              {games.length === 0 ? (
                <div className="muted small" style={{ padding: '18px 0', textAlign: 'center' }}>No games yet. Your first game is one click away.</div>
              ) : (
                <div className="stack" style={{ gap: 6 }}>
                  {games.slice(0, 8).map((g) => {
                    const isWhite = g.whiteId === user.id;
                    const myResult = g.result === '1/2-1/2' ? 'draw' : g.winner === null ? 'game' : (isWhite ? g.winner === 'w' : g.winner === 'b') ? 'win' : 'loss';
                    const color = myResult === 'win' ? '#34d399' : myResult === 'loss' ? '#fda4af' : '#94a3b8';
                    return (
                      <button key={g.id} onClick={() => navigate(`/analysis/${g.id}`)} style={{ display: 'grid', gridTemplateColumns: '46px 1fr auto', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 9, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)', cursor: 'pointer', color: 'inherit', textAlign: 'left' }}>
                        <span style={{ fontWeight: 800, color, fontSize: 12, textTransform: 'uppercase' }}>{myResult}</span>
                        <span className="truncate small">
                          {isWhite ? g.blackName || 'Bot' : g.whiteName || 'Bot'} · <span className="faint">{VARIANT_NAMES[g.variant] || g.variant}</span>
                        </span>
                        <span className="tiny faint">{new Date(g.startedAt).toLocaleDateString()}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card card-pad">
              <div className="row" style={{ gap: 8, marginBottom: 12 }}><Zap size={16} className="gold" /><h3 style={{ fontSize: 16 }}>Challenges</h3></div>
              <div className="stack" style={{ gap: 8 }}>
                {(challenges?.daily || []).map((c) => (
                  <div key={c.id} className="row-between" style={{ gap: 10 }}>
                    <div className="stretch">
                      <div className="small" style={{ fontWeight: 600 }}>{c.name}</div>
                      <div className="tiny faint">{c.description}</div>
                      <div className="xp-bar" style={{ height: 5, marginTop: 5 }}><div style={{ width: `${Math.min(100, (c.progress / c.target) * 100)}%` }} /></div>
                    </div>
                    {c.progress >= c.target && !c.claimed ? (
                      <button className="btn btn-sm btn-gold" onClick={() => claim(c)}>Claim</button>
                    ) : c.claimed ? (
                      <span className="chip chip-green" style={{ padding: '2px 8px' }}>Done</span>
                    ) : (
                      <span className="tiny faint mono">{c.progress}/{c.target}</span>
                    )}
                  </div>
                ))}
                {!challenges?.daily?.length && <div className="muted small">Challenges need a server connection.</div>}
              </div>
            </div>

            <div className="card card-pad">
              <div className="row-between" style={{ marginBottom: 12 }}>
                <div className="row" style={{ gap: 8 }}><Award size={16} className="gold" /><h3 style={{ fontSize: 16 }}>Achievements</h3></div>
                <Link to="/achievements" className="btn btn-ghost btn-sm">All <ChevronRight size={13} /></Link>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                {achievements.filter((a) => a.unlocked).slice(0, 10).map((a) => (
                  <span key={a.id} className="chip chip-gold" title={a.description}>{a.icon} {a.name}</span>
                ))}
                {!achievements.some((a) => a.unlocked) && <span className="muted small">Win a game to earn your first achievement.</span>}
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: 18 }}>
            <div className="card card-pad">
              <h3 style={{ fontSize: 15, marginBottom: 10 }}>Player settings</h3>
              <div className="field" style={{ marginBottom: 10 }}>
                <span className="field-label">Username</span>
                <div className="row" style={{ gap: 6 }}>
                  <input className="input" value={username} maxLength={20} onChange={(e) => setUsername(e.target.value)} />
                  <button className="btn btn-sm" onClick={saveName} disabled={saving || username === user.username}>Save</button>
                </div>
              </div>
              <div className="grid grid-2" style={{ gap: 8 }}>
                {[
                  ['Games', stats?.games ?? 0], ['Wins', stats?.wins ?? 0], ['Losses', stats?.losses ?? 0], ['Draws', stats?.draws ?? 0],
                  ['Online', stats?.onlineGames ?? 0], ['Bot wins', stats?.botWins ?? 0], ['Brilliant', stats?.brilliant ?? 0], ['Best streak', stats?.bestStreak ?? 0],
                ].map(([label, value]) => (
                  <div key={label as string} style={{ padding: '8px 10px', borderRadius: 9, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)' }}>
                    <div className="tiny faint">{label}</div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{value}</div>
                  </div>
                ))}
              </div>
              <button
                className="btn btn-sm btn-block"
                style={{ marginTop: 12 }}
                onClick={() => {
                  signOut();
                  showToast('Signed out. You can log in or register on the welcome screen.', 'info');
                  navigate('/welcome');
                }}
              >
                Switch player / sign out
              </button>
            </div>
            <div className="card card-pad">
              <h3 style={{ fontSize: 15, marginBottom: 10 }}>Ratings by mode</h3>
              <div className="stack" style={{ gap: 6 }}>
                {Object.entries(stats?.ratings || {}).length === 0 && <span className="muted small">Play rated online games to build a rating.</span>}
                {Object.entries(stats?.ratings || {}).sort((a, b) => b[1] - a[1]).map(([mode, rating]) => (
                  <div key={mode} className="row-between">
                    <span className="small" style={{ textTransform: 'capitalize' }}>{mode.replace('_', ' · ')}</span>
                    <span className="mono" style={{ fontWeight: 700 }}>{rating}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
      <style>{`@media (max-width: 980px){ #profile-layout { grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </div>
  );
}
