import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, Globe, Palette, Plus, Sparkles, Swords, Users, Zap, Trophy, ChevronRight, Clock } from 'lucide-react';
import { useApp } from '../stores/app';
import { sound } from '../lib/sound';
import { formatTimeControl, variantLabel } from '../lib/format';

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } }),
};

export function HomePage() {
  const { user, online } = useApp();
  return (
    <div className="page">
      <section style={{ padding: '34px 0 30px', position: 'relative' }}>
        <motion.div variants={fadeUp} initial="hidden" animate="show" custom={0}>
          <span className="chip chip-gold" style={{ marginBottom: 18 }}>
            <Sparkles size={12} /> Premium multiplayer chess
          </span>
        </motion.div>
        <motion.h1
          variants={fadeUp} initial="hidden" animate="show" custom={1}
          style={{ fontSize: 'clamp(38px, 7vw, 72px)', lineHeight: 1.02, fontWeight: 800, maxWidth: 900 }}
        >
          Play chess like it&apos;s a <span style={{ background: 'linear-gradient(90deg,#fbbf24,#f472b6,#8b5cf6)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>real game</span>.
        </motion.h1>
        <motion.p
          variants={fadeUp} initial="hidden" animate="show" custom={2}
          style={{ color: 'var(--muted)', fontSize: 'clamp(15px, 2vw, 18px)', maxWidth: 620, marginTop: 16, lineHeight: 1.6 }}
        >
          Online multiplayer with friends across the world, 15 AI opponents, ridiculous Chaos Chess,
          brilliant-move analysis, skins, achievements, and satisfying sound design.
        </motion.p>
        <motion.div variants={fadeUp} initial="hidden" animate="show" custom={3} className="row wrap" style={{ marginTop: 26, gap: 10 }}>
          <Link to="/play" className="btn btn-primary btn-lg" onClick={() => sound.play('navigate')}>
            <Swords size={18} /> Play now
          </Link>
          {!user && (
            <Link to="/welcome" className="btn btn-lg" onClick={() => sound.play('navigate')}>
              <Users size={18} /> Create a player
            </Link>
          )}
          <Link to="/chaos" className="btn btn-lg" onClick={() => sound.play('navigate')}>
            <Sparkles size={18} /> Chaos mode
          </Link>
        </motion.div>
      </section>

      <section className="grid grid-3" style={{ marginTop: 8 }}>
        {[
          { to: '/online', icon: Globe, title: 'Play Online', desc: 'Create a room, share a link, or matchmake with similar ratings.', accent: '#8b5cf6', tag: online ? 'Servers online' : 'Server offline' },
          { to: '/bots', icon: Bot, title: 'Play a Bot', desc: '15 personalities from 200 to 2800 Elo powered by Stockfish.', accent: '#22d3ee', tag: '15 bots' },
          { to: '/chaos', icon: Sparkles, title: 'Chaos Mode', desc: 'Teleports, transformations, bonus moves. Server-synced madness.', accent: '#f472b6', tag: 'Experimental' },
          { to: '/online?create=1', icon: Plus, title: 'Create a Match', desc: 'Unique room code and a shareable invitation link.', accent: '#fbbf24' },
          { to: '/online?join=1', icon: Users, title: 'Join a Match', desc: 'Enter a friend’s room code and sit down at the board.', accent: '#34d399' },
          { to: '/customize', icon: Palette, title: 'Customize', desc: 'Boards, pieces, sounds, avatars, and cursor effects.', accent: '#f97316' },
        ].map((item, i) => (
          <motion.div key={item.title} variants={fadeUp} initial="hidden" animate="show" custom={4 + i * 0.5}>
            <Link to={item.to} onClick={() => sound.play('click')} className="card card-pad card-hover" style={{ display: 'block', height: '100%', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', right: -30, top: -30, width: 120, height: 120, borderRadius: '50%', background: item.accent, opacity: 0.1, filter: 'blur(20px)' }} />
              <div className="row-between" style={{ marginBottom: 14 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, display: 'grid', placeItems: 'center', background: `${item.accent}1f`, border: `1px solid ${item.accent}40`, color: item.accent }}>
                  <item.icon size={20} />
                </div>
                {item.tag && <span className="chip" style={{ fontSize: 10 }}>{item.tag}</span>}
              </div>
              <h3 style={{ fontSize: 17, marginBottom: 5 }}>{item.title}</h3>
              <p className="muted small" style={{ margin: 0, lineHeight: 1.55 }}>{item.desc}</p>
            </Link>
          </motion.div>
        ))}
      </section>

      <section className="grid grid-2" style={{ marginTop: 26 }}>
        <motion.div variants={fadeUp} initial="hidden" animate="show" custom={5} className="card card-pad" style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.16), rgba(34,211,238,0.06))' }}>
          <div className="row" style={{ gap: 8, marginBottom: 12 }}><Zap size={16} className="gold" /><h3 style={{ fontSize: 16 }}>Quick start</h3></div>
          <div className="stack" style={{ gap: 8 }}>
            {[
              { to: '/online?create=1&tc=blitz', label: 'Create a Blitz room', meta: '3+2' },
              { to: '/bots?color=random', label: 'Face a random bot', meta: 'Any level' },
              { to: '/online?match=1&tc=bullet', label: 'Quick bullet match', meta: '1+0' },
            ].map((row) => (
              <Link key={row.label} to={row.to} className="row-between" style={{ padding: '10px 12px', borderRadius: 11, background: 'rgba(2,6,16,0.35)', border: '1px solid var(--border)' }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{row.label}</span>
                <span className="row tiny faint" style={{ gap: 6 }}><Clock size={11} />{row.meta}<ChevronRight size={13} /></span>
              </Link>
            ))}
          </div>
        </motion.div>

        <motion.div variants={fadeUp} initial="hidden" animate="show" custom={6} className="card card-pad">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <div className="row" style={{ gap: 8 }}><Trophy size={16} className="gold" /><h3 style={{ fontSize: 16 }}>Your progress</h3></div>
            <Link to="/profile" className="btn btn-ghost btn-sm">Profile <ChevronRight size={13} /></Link>
          </div>
          {user ? (
            <div className="stack" style={{ gap: 12 }}>
              <div className="row" style={{ gap: 12 }}>
                <div className="avatar" style={{ width: 48, height: 48, fontSize: 20, background: 'linear-gradient(135deg,#8b5cf6,#22d3ee)' }}>{(user.username || '?')[0].toUpperCase()}</div>
                <div className="stretch">
                  <div style={{ fontWeight: 700 }}>{user.username}</div>
                  <div className="tiny faint">{user.xp} XP · {user.coins} coins</div>
                  <div className="xp-bar" style={{ marginTop: 6 }}><div style={{ width: `${Math.min(100, (user.xp % 400) / 4)}%` }} /></div>
                </div>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="chip chip-green">{user.stats?.wins || 0} wins</span>
                <span className="chip">{user.stats?.games || 0} games</span>
                <span className="chip chip-violet">{user.achievements?.length || 0} achievements</span>
                {(user.stats?.streak || 0) > 1 && <span className="chip chip-gold">🔥 {user.stats?.streak} streak</span>}
              </div>
            </div>
          ) : (
            <div className="stack" style={{ alignItems: 'flex-start' }}>
              <p className="muted small" style={{ margin: 0 }}>You&apos;re browsing as a spectator. Create a player to earn XP, unlock skins and track your rating.</p>
              <Link to="/welcome" className="btn btn-primary btn-sm">Create a player</Link>
            </div>
          )}
        </motion.div>
      </section>
    </div>
  );
}
