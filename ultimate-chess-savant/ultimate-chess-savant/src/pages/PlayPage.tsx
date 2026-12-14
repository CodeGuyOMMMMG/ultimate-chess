import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, Globe, Sparkles, Swords, Clock, Zap, Rocket, Timer, Infinity as InfinityIcon, ChevronRight, Wand2 } from "lucide-react";
import { useApp } from '../stores/app';
import { sound } from '../lib/sound';

const MODES = [
  { id: 'classic', name: 'Classic Chess', icon: Swords, desc: 'Standard tournament rules. Castling, en passant, the works.', accent: '#8b5cf6', to: '/online?create=1' },
  { id: 'blitz', name: 'Blitz', icon: Zap, desc: 'Fast and furious. 3+2 by default.', accent: '#fbbf24', to: '/online?create=1&tc=blitz' },
  { id: 'bullet', name: 'Bullet', icon: Rocket, desc: 'One minute on the clock. Pure instinct.', accent: '#f43f5e', to: '/online?create=1&tc=bullet' },
  { id: 'rapid', name: 'Rapid', icon: Timer, desc: 'Ten minutes for thoughtful play.', accent: '#22d3ee', to: '/online?create=1&tc=rapid' },
  { id: 'unlimited', name: 'Unlimited', icon: InfinityIcon, desc: 'No clock. No pressure.', accent: '#34d399', to: '/online?create=1&tc=unlimited' },
  { id: 'chaos', name: 'Chaos Chess', icon: Sparkles, desc: 'Random events rewrite the board. Not normal chess.', accent: '#f472b6', to: '/chaos' },
  { id: 'custom', name: 'Custom Armies', icon: Wand2, desc: 'Build any army: all queens vs pawns, and more.', accent: '#a78bfa', to: '/custom' },
];

const TIME_CONTROLS = [
  { key: 'bullet', name: 'Bullet', initial: 60, increment: 0, icon: Rocket },
  { key: 'blitz', name: 'Blitz', initial: 180, increment: 2, icon: Zap },
  { key: 'rapid', name: 'Rapid', initial: 600, increment: 0, icon: Timer },
  { key: 'unlimited', name: 'Unlimited', initial: 0, increment: 0, icon: InfinityIcon },
];

export function PlayPage() {
  const { user } = useApp();
  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <span className="chip chip-violet">Game modes</span>
        </div>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)', marginBottom: 8 }}>Choose your battlefield</h1>
        <p className="muted" style={{ marginBottom: 24, maxWidth: 620 }}>
          Every mode is a real game with real rules. Online modes are server-authoritative and work across the internet.
        </p>

        <div className="grid grid-3">
          {MODES.map((mode, i) => (
            <motion.div key={mode.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link
                to={mode.to}
                className="card card-pad card-hover"
                onClick={() => sound.play('click')}
                style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}
              >
                <div className="row-between">
                  <div style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: `${mode.accent}1f`, border: `1px solid ${mode.accent}45`, color: mode.accent }}>
                    <mode.icon size={21} />
                  </div>
                  <ChevronRight size={16} className="faint" />
                </div>
                <div>
                  <h3 style={{ fontSize: 17, marginBottom: 4 }}>{mode.name}</h3>
                  <p className="muted small" style={{ margin: 0, lineHeight: 1.5 }}>{mode.desc}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-2" style={{ marginTop: 22 }}>
          <Link to="/bots" className="card card-pad card-hover" onClick={() => sound.play('click')} style={{ background: 'linear-gradient(135deg, rgba(34,211,238,0.12), rgba(139,92,246,0.06))' }}>
            <div className="row" style={{ gap: 10, marginBottom: 8 }}>
              <Bot size={18} color="#22d3ee" />
              <h3 style={{ fontSize: 17 }}>Train against bots</h3>
            </div>
            <p className="muted small" style={{ margin: 0 }}>15 opponents from beginner to maximum-strength Stockfish. No account pressure, instant games.</p>
          </Link>
          <Link to="/online" className="card card-pad card-hover" onClick={() => sound.play('click')} style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.14), rgba(251,191,36,0.05))' }}>
            <div className="row" style={{ gap: 10, marginBottom: 8 }}>
              <Globe size={18} color="#a78bfa" />
              <h3 style={{ fontSize: 17 }}>Play online</h3>
            </div>
            <p className="muted small" style={{ margin: 0 }}>Create a private room, join with a code, or matchmake with players near your rating.</p>
          </Link>
        </div>

        <div className="card card-pad" style={{ marginTop: 22 }}>
          <div className="row" style={{ gap: 8, marginBottom: 14 }}>
            <Clock size={16} className="gold" />
            <h3 style={{ fontSize: 16 }}>Time controls</h3>
          </div>
          <div className="grid grid-4">
            {TIME_CONTROLS.map((tc) => (
              <Link key={tc.key} to={`/online?create=1&tc=${tc.key}`} className="row" style={{ gap: 10, padding: '12px 14px', borderRadius: 12, background: 'rgba(2,6,16,0.35)', border: '1px solid var(--border)' }}>
                <tc.icon size={16} className="muted" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{tc.name}</div>
                  <div className="tiny faint mono">{tc.initial ? `${Math.round(tc.initial / 60)}+${tc.increment}` : 'No clock'}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {!user && (
          <div className="card card-pad" style={{ marginTop: 22, borderColor: 'rgba(251,191,36,0.3)', textAlign: 'center' }}>
            <p className="muted small" style={{ margin: '0 0 10px' }}>Create a player to keep your rating, progress, and unlocked skins.</p>
            <Link to="/welcome" className="btn btn-gold btn-sm">Create a player</Link>
          </div>
        )}
      </motion.div>
    </div>
  );
}
