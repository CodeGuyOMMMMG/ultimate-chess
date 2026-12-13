import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { Crown, Lightbulb, RotateCcw, Share2, Trophy, X } from 'lucide-react';
import type { Color, GameState } from '../types';
import { reasonLabel, resultLabel } from '../lib/chess';
import { useApp } from '../stores/app';

function CheckmateFX({ kind }: { kind: string }) {
  const particles = useMemo(() => {
    const count = kind === 'mate-explosion' ? 26 : kind === 'mate-glitch' ? 18 : 14;
    const colors = kind === 'mate-crown' ? ['#fbbf24', '#f59e0b', '#fff7cc']
      : kind === 'mate-glitch' ? ['#22d3ee', '#f472b6', '#a78bfa']
        : kind === 'mate-explosion' ? ['#fb923c', '#ef4444', '#fbbf24']
          : ['#c4b5fd', '#8b5cf6', '#e2e8f0'];
    return Array.from({ length: count }).map((_, i) => ({
      angle: (i / count) * Math.PI * 2 + Math.random() * 0.5,
      distance: 70 + Math.random() * 130,
      size: 4 + Math.random() * 7,
      color: colors[i % colors.length],
      delay: Math.random() * 0.15,
      emoji: kind === 'mate-crown' && i % 6 === 0 ? '♛' : kind === 'mate-explosion' && i % 7 === 0 ? '✸' : null,
    }));
  }, [kind]);
  return (
    <div style={{ position: 'absolute', left: '50%', top: 60, pointerEvents: 'none' }}>
      {particles.map((p, i) => (
        <motion.span
          key={i}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: Math.cos(p.angle) * p.distance, y: Math.sin(p.angle) * p.distance + 40, opacity: 0, scale: 0.4, rotate: 180 }}
          transition={{ duration: 1.2, delay: p.delay, ease: 'easeOut' }}
          style={{ position: 'absolute', width: p.size, height: p.size, borderRadius: p.emoji ? 0 : '50%', background: p.emoji ? 'transparent' : p.color, fontSize: 14, lineHeight: 1 }}
        >
          {p.emoji}
        </motion.span>
      ))}
    </div>
  );
}

export function GameOverModal({
  state, myColor, updates, onRematch, onAcceptRematch, rematchOffer, onNewGame, onAnalyze, onClose, closed,
}: {
  state: GameState;
  myColor: Color | null;
  updates?: { userId: string; ratingChange?: number; xpGain?: number; coinGain?: number; unlocked?: { name: string; icon?: string }[] }[];
  onRematch: () => void;
  onAcceptRematch: () => void;
  rematchOffer: Color | null;
  onNewGame: () => void;
  onAnalyze: () => void;
  onClose: () => void;
  closed?: boolean;
}) {
  const navigate = useNavigate();
  const user = useApp((s) => s.user);
  if (closed) return null;
  const won = myColor && state.winner === myColor;
  const drew = state.winner == null;
  const title = drew ? 'Draw' : won ? 'Victory!' : myColor ? 'Defeat' : resultLabel(state.result, state.winner);
  const mine = updates?.find(() => true);
  const mateFx = user?.equipped?.mate || 'mate-classic';
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: 'spring', damping: 18, stiffness: 260 }}
        className="card card-pad"
        style={{ width: 'min(420px, 100%)', textAlign: 'center', position: 'relative', overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
      >
        {state.resultReason === 'checkmate' && <CheckmateFX kind={mateFx} />}
        <button className="btn btn-ghost btn-icon" style={{ position: 'absolute', right: 10, top: 10 }} onClick={onClose}><X size={16} /></button>
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.12, type: 'spring', damping: 12 }}
          style={{
            width: 76, height: 76, borderRadius: '50%', margin: '6px auto 14px',
            display: 'grid', placeItems: 'center',
            background: drew ? 'linear-gradient(135deg,#475569,#1e293b)' : won ? 'linear-gradient(135deg,#fbbf24,#f97316)' : 'linear-gradient(135deg,#4c1d95,#1e1b4b)',
            boxShadow: won ? '0 10px 40px rgba(251,191,36,0.45)' : '0 10px 30px rgba(0,0,0,0.4)',
          }}
        >
          {drew ? <span style={{ fontSize: 34 }}>🤝</span> : won ? <Trophy size={36} color="#1a1205" /> : <Crown size={36} color="#c4b5fd" />}
        </motion.div>
        <h2 style={{ fontSize: 28, marginBottom: 4 }}>{title}</h2>
        <div className="muted small" style={{ marginBottom: 16 }}>{resultLabel(state.result, state.winner)} {reasonLabel(state.resultReason)}</div>
        {mine && (mine.ratingChange != null || mine.xpGain) && (
          <div className="row" style={{ justifyContent: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            {mine.ratingChange != null && (
              <span className={`chip ${mine.ratingChange >= 0 ? 'chip-green' : 'chip-rose'}`}>
                {mine.ratingChange >= 0 ? '+' : ''}{mine.ratingChange} rating
              </span>
            )}
            {mine.xpGain != null && <span className="chip chip-violet">+{mine.xpGain} XP</span>}
            {mine.coinGain != null && <span className="chip chip-gold">+{mine.coinGain} coins</span>}
          </div>
        )}
        {mine?.unlocked?.length ? (
          <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
            {mine.unlocked.map((a) => (
              <div key={a.name} className="chip chip-gold" style={{ justifyContent: 'center' }}>{a.icon} Achievement: {a.name}</div>
            ))}
          </div>
        ) : null}
        <div className="stack" style={{ gap: 8 }}>
          {state.mode !== 'local' && (
            rematchOffer && rematchOffer !== myColor
              ? <button className="btn btn-gold" onClick={onAcceptRematch}><RotateCcw size={15} /> Accept rematch</button>
              : <button className="btn btn-primary" onClick={onRematch} disabled={!!rematchOffer}><RotateCcw size={15} /> {rematchOffer ? 'Rematch offered…' : 'Rematch'}</button>
          )}
          <button className="btn" onClick={onAnalyze}><Lightbulb size={15} /> Analyze game</button>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn stretch" onClick={onNewGame}>New game</button>
            <button className="btn stretch" onClick={() => navigate('/profile')}><Share2 size={14} /> History</button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
