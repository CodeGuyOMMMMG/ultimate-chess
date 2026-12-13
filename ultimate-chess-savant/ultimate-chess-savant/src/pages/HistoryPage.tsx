import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, History, Swords } from 'lucide-react';
import { useApp } from '../stores/app';
import { api } from '../lib/api';
import type { GameRecord } from '../types';
import { VARIANT_NAMES, formatTimeControl, relativeTime } from '../lib/format';

export function HistoryPage() {
  const { user } = useApp();
  const navigate = useNavigate();
  const [games, setGames] = useState<GameRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'mine' | 'recent'>('mine');

  useEffect(() => {
    setLoading(true);
    const req = user && mode === 'mine' ? api.myGames() : api.recentGames();
    req.then((res) => setGames(res.games)).catch(() => setGames([])).finally(() => setLoading(false));
  }, [mode, user?.id]);

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}><span className="chip chip-violet"><History size={12} /> Archive</span></div>
        <div className="row-between wrap" style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)' }}>Game history</h1>
          <div className="segmented">
            <button className={mode === 'mine' ? 'active' : ''} onClick={() => setMode('mine')}>My games</button>
            <button className={mode === 'recent' ? 'active' : ''} onClick={() => setMode('recent')}>Recent games</button>
          </div>
        </div>

        {loading && <div className="center" style={{ padding: 30 }}><div className="spinner" /></div>}

        {!loading && !games.length && (
          <div className="card card-pad center">
            <Swords size={26} className="faint" style={{ marginBottom: 8 }} />
            <p className="muted small" style={{ margin: '0 0 12px' }}>{mode === 'mine' ? 'No games yet.' : 'No completed games on this server yet.'}</p>
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/play')}>Play a game</button>
          </div>
        )}

        <div className="stack" style={{ gap: 8 }}>
          {games.map((g) => {
            const isWhite = user ? g.whiteId === user.id : true;
            const myResult = g.result === '1/2-1/2' ? 'draw' : g.winner === null ? 'game' : (isWhite ? g.winner === 'w' : g.winner === 'b') ? 'win' : 'loss';
            const color = myResult === 'win' ? '#34d399' : myResult === 'loss' ? '#fda4af' : '#94a3b8';
            return (
              <button key={g.id} onClick={() => navigate(`/analysis/${g.id}`)} className="card card-hover" style={{ padding: '12px 16px', display: 'grid', gridTemplateColumns: '54px 1fr auto', alignItems: 'center', gap: 12, cursor: 'pointer', color: 'inherit', textAlign: 'left' }}>
                <span style={{ fontWeight: 800, fontSize: 12, textTransform: 'uppercase', color }}>{myResult}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="truncate" style={{ fontWeight: 600, fontSize: 14 }}>
                    {g.whiteName || 'Bot'} <span className="faint">vs</span> {g.blackName || 'Bot'}
                  </div>
                  <div className="tiny faint" style={{ marginTop: 2 }}>
                    {VARIANT_NAMES[g.variant] || g.variant} · {formatTimeControl(g.timeControl)} · {g.rated ? 'Rated' : 'Casual'} · {relativeTime(g.startedAt)}
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <span className={`chip ${g.result === '1/2-1/2' ? '' : 'chip-gold'}`} style={{ fontFamily: 'var(--font-mono)' }}>{g.result}</span>
                  <ChevronRight size={15} className="faint" />
                </div>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
