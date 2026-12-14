import { motion } from 'framer-motion';
import { Bot, Clock, Crown, WifiOff } from 'lucide-react';
import type { Color, PlayerInfo } from '../types';
import { formatClock } from '../lib/chess';

export function Avatar({ name, avatar, size = 38, gradient }: { name: string; avatar?: string; size?: number; gradient?: string }) {
  const initial = (name || '?').slice(0, 1).toUpperCase();
  const isEmoji = avatar && /\p{Extended_Pictographic}/u.test(avatar);
  return (
    <div
      className="avatar"
      style={{
        width: size, height: size, fontSize: size * 0.42, fontWeight: 800,
        background: gradient || 'linear-gradient(135deg,#334155,#1e293b)',
        color: '#e2e8f0',
      }}
    >
      {isEmoji ? avatar : avatar ? avatar.slice(0, 2) : initial}
    </div>
  );
}

export function PlayerCard({
  player, color, clock, active, inCheck, online, bot, thinking, timeControl, lowTime,
}: {
  player: PlayerInfo | null;
  color: Color;
  clock?: number;
  active: boolean;
  inCheck?: boolean;
  online?: boolean;
  bot?: boolean;
  thinking?: boolean;
  timeControl: { initial: number; increment: number };
  lowTime?: boolean;
}) {
  const name = player?.username || 'Waiting for player…';
  const showClock = timeControl.initial > 0;
  return (
    <div
      className="row-between"
      style={{
        padding: '10px 14px',
        borderRadius: 14,
        background: active ? 'linear-gradient(180deg, rgba(139,92,246,0.16), rgba(139,92,246,0.05))' : 'rgba(17,22,35,0.6)',
        border: `1px solid ${active ? 'rgba(139,92,246,0.45)' : 'var(--border)'}`,
        transition: 'all .25s ease',
        boxShadow: active ? '0 0 24px rgba(139,92,246,0.12)' : 'none',
      }}
    >
      <div className="row" style={{ gap: 10, minWidth: 0 }}>
        <div style={{ position: 'relative' }}>
          {bot ? (
            <div className="avatar" style={{ width: 38, height: 38, fontSize: 20, background: 'linear-gradient(135deg,#4f46e5,#1e1b4b)' }}>
              {player?.avatar || <Bot size={18} />}
            </div>
          ) : (
            <Avatar name={name} avatar={player?.avatar} />
          )}
          <span
            title={color === 'w' ? 'White' : 'Black'}
            style={{
              position: 'absolute', right: -4, bottom: -4, width: 16, height: 16, borderRadius: '50%',
              background: color === 'w' ? '#f8fafc' : '#0f172a',
              border: '2px solid #0b0f19', display: 'grid', placeItems: 'center',
              fontSize: 9, color: color === 'w' ? '#0f172a' : '#f8fafc', fontWeight: 800,
            }}
          >
            {color === 'w' ? '♔' : '♚'}
          </span>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 6 }}>
            <span className="truncate" style={{ fontWeight: 700, fontSize: 14 }}>{name}</span>
            {bot && <span className="chip" style={{ padding: '1px 6px', fontSize: 10 }}>BOT</span>}
            {online === false && !bot && <WifiOff size={12} color="#fbbf24" />}
          </div>
          <div className="row tiny faint" style={{ gap: 6 }}>
            {player?.rating != null && <span>{player.rating} Elo</span>}
            {inCheck && <span className="chip chip-rose" style={{ padding: '1px 6px', fontSize: 9 }}>CHECK</span>}
            {thinking && <span className="chip chip-violet" style={{ padding: '1px 6px', fontSize: 9 }}>thinking…</span>}
            {player?.isGuest && <span>guest</span>}
          </div>
        </div>
      </div>
      {showClock ? (
        <motion.div
          key={active ? 'a' : 'i'}
          animate={active && lowTime ? { scale: [1, 1.04, 1] } : {}}
          transition={{ repeat: Infinity, duration: 1 }}
          style={{
            fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 20,
            padding: '4px 12px', borderRadius: 10,
            background: active ? (lowTime ? 'rgba(244,63,94,0.2)' : 'rgba(139,92,246,0.22)') : 'rgba(2,6,16,0.4)',
            color: lowTime ? '#fda4af' : active ? '#e9d5ff' : 'var(--muted)',
            border: `1px solid ${active ? (lowTime ? 'rgba(244,63,94,0.5)' : 'rgba(139,92,246,0.4)') : 'var(--border)'}`,
            minWidth: 96, textAlign: 'center',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {formatClock(clock, true)}
        </motion.div>
      ) : (
        <span className="chip"><Clock size={11} /> Unlimited</span>
      )}
    </div>
  );
}

export function CrownBadge() {
  return <Crown size={12} className="gold" />;
}
