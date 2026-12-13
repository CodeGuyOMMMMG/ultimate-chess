import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Medal, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { Avatar } from '../components/PlayerCard';

interface Row {
  id: string; username: string; xp: number; level: { level: number; title: string };
  rating: number; currentRating: number; wins: number; games: number; chaosWins: number; botWins: number;
  periodWins: number; avatar: string; equipped: Record<string, string>;
}

const TABS = [
  { id: 'all', label: 'Global' },
  { id: 'week', label: 'Weekly' },
  { id: 'month', label: 'Monthly' },
];

export function LeaderboardPage() {
  const [period, setPeriod] = useState('all');
  const [players, setPlayers] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.leaderboards(period === 'all' ? undefined : period)
      .then((res) => setPlayers(res.players))
      .catch(() => setPlayers([]))
      .finally(() => setLoading(false));
  }, [period]);

  const podium = players.slice(0, 3);
  const rest = players.slice(3);

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}><span className="chip chip-gold"><Trophy size={12} /> Leaderboards</span></div>
        <div className="row-between wrap" style={{ marginBottom: 22 }}>
          <div>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)' }}>The great hall</h1>
            <p className="muted" style={{ marginTop: 6 }}>Rankings by peak rating. Weekly and monthly boards count wins in the period.</p>
          </div>
          <div className="segmented">
            {TABS.map((t) => (
              <button key={t.id} className={period === t.id ? 'active' : ''} onClick={() => setPeriod(t.id)}>{t.label}</button>
            ))}
          </div>
        </div>

        {podium.length > 0 && (
          <div className="grid grid-3" style={{ marginBottom: 20 }}>
            {[podium[1], podium[0], podium[2]].filter(Boolean).map((p, i) => {
              const rank = p === podium[0] ? 1 : p === podium[1] ? 2 : 3;
              const medals = ['🥇', '🥈', '🥉'];
              return (
                <div key={p.id} className="card card-pad" style={{ textAlign: 'center', order: rank === 1 ? 2 : rank === 2 ? 1 : 3, borderColor: rank === 1 ? 'rgba(251,191,36,0.5)' : undefined, background: rank === 1 ? 'linear-gradient(180deg, rgba(251,191,36,0.12), rgba(17,22,35,0.8))' : undefined, transform: rank === 1 ? 'translateY(-6px)' : undefined }}>
                  <div style={{ fontSize: 26, marginBottom: 6 }}>{medals[rank - 1]}</div>
                  <div style={{ margin: '0 auto 10px' }}><Avatar name={p.username} size={52} /></div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{p.username}</div>
                  <div className="tiny faint" style={{ marginBottom: 8 }}>Level {p.level.level} · {p.level.title}</div>
                  <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
                    <span className="chip chip-gold">{period === 'all' ? `${p.rating} rating` : `${p.periodWins} wins`}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="row" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--faint)', fontWeight: 700 }}>
            <span style={{ width: 44 }}>#</span>
            <span className="stretch">Player</span>
            <span style={{ width: 80, textAlign: 'right' }}>Rating</span>
            <span style={{ width: 70, textAlign: 'right' }} className="hide-sm">Wins</span>
            <span style={{ width: 64, textAlign: 'right' }} className="hide-sm">Games</span>
          </div>
          {loading && <div className="center" style={{ padding: 30 }}><div className="spinner" style={{ margin: '0 auto' }} /></div>}
          {!loading && !players.length && <div className="center muted small" style={{ padding: 30 }}>No ranked players yet. Play a rated online game to appear here.</div>}
          {rest.map((p, i) => (
            <div key={p.id} className="row" style={{ padding: '10px 16px', borderBottom: '1px solid rgba(148,163,184,0.06)', fontSize: 13 }}>
              <span style={{ width: 44, color: 'var(--faint)', fontWeight: 700 }}>{i + 4}</span>
              <span className="row stretch" style={{ gap: 8, minWidth: 0 }}>
                <Avatar name={p.username} size={26} />
                <span className="truncate" style={{ fontWeight: 600 }}>{p.username}</span>
                <span className="chip" style={{ padding: '0 6px', fontSize: 10 }}>Lv {p.level.level}</span>
              </span>
              <span className="mono" style={{ width: 80, textAlign: 'right', fontWeight: 700 }}>{period === 'all' ? p.rating : p.periodWins}</span>
              <span style={{ width: 70, textAlign: 'right' }} className="hide-sm">{p.wins}</span>
              <span style={{ width: 64, textAlign: 'right' }} className="hide-sm">{p.games}</span>
            </div>
          ))}
        </div>
      </motion.div>
      <style>{`@media (max-width: 620px){ .hide-sm { display:none !important; } }`}</style>
    </div>
  );
}
