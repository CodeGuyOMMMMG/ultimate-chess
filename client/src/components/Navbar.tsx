import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import {
  Crown, Home, Swords, Bot, Palette, Trophy, User, Settings as SettingsIcon, Menu, X, Sparkles, Gamepad2, Shield,
} from 'lucide-react';
import { useApp } from '../stores/app';
import { useSettings } from '../stores/settings';
import { useDialog } from '../stores/dialog';
import { sound } from '../lib/sound';

const NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/play', label: 'Play', icon: Swords },
  { to: '/bots', label: 'Bots', icon: Bot },
  { to: '/chaos', label: 'Chaos', icon: Sparkles },
  { to: '/customize', label: 'Customize', icon: Palette },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/profile', label: 'Profile', icon: User },
];

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <div className="row" style={{ gap: 10 }}>
      <div
        style={{
          width: size, height: size, borderRadius: 10,
          background: 'linear-gradient(135deg, #fbbf24, #f97316)',
          display: 'grid', placeItems: 'center',
          boxShadow: '0 6px 18px rgba(245,158,11,0.35)',
        }}
      >
        <Crown size={size * 0.55} color="#1a1205" strokeWidth={2.4} />
      </div>
      <div style={{ lineHeight: 1.05 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: size * 0.5, letterSpacing: '-0.03em' }}>
          Ultimate Chess
        </div>
        <div className="tiny faint" style={{ letterSpacing: '0.18em', textTransform: 'uppercase', fontWeight: 600 }}>
          Premium Chess Platform
        </div>
      </div>
    </div>
  );
}

export function XpPill({ level, progress }: { level: number; progress: number }) {
  return (
    <div className="row" style={{ gap: 8, padding: '5px 10px 5px 5px', borderRadius: 999, background: 'rgba(148,163,184,0.08)', border: '1px solid var(--border)' }}>
      <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(135deg,#8b5cf6,#22d3ee)', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 800 }}>
        {level}
      </div>
      <div style={{ width: 52 }}>
        <div className="xp-bar" style={{ height: 5 }}>
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

export function Navbar() {
  const { user, online, activeGameId } = useApp();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const level = user ? Math.max(1, Math.floor((user.xp || 0) / 400) + 1) : 1;

  // Warn before navigating away from an unfinished game.
  const guardedGo = async (to: string) => {
    if (activeGameId && location.pathname.startsWith('/game/')) {
      const ok = await useDialog.getState().ask(
        'You are in the middle of a game. Leave it? You can resume it from the Resume game button.',
        { confirmLabel: 'Leave game', cancelLabel: 'Keep playing' }
      );
      if (!ok) return;
    }
    sound.play('click');
    navigate(to);
  };

  return (
    <>
      <header
        style={{
          position: 'sticky', top: 0, zIndex: 50,
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          background: 'rgba(7,10,18,0.72)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div className="row-between" style={{ width: 'min(1440px, 100% - 32px)', margin: '0 auto', height: 64 }}>
          <Link to="/" onClick={() => sound.play('navigate')} style={{ display: 'flex' }}>
            <Logo size={32} />
          </Link>

          <nav className="row" style={{ gap: 2 }} id="desktop-nav">
            {NAV.map((item) => {
              const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="btn btn-ghost btn-sm"
                  onClick={(e) => {
                    if (activeGameId && location.pathname.startsWith('/game/')) {
                      e.preventDefault();
                      void guardedGo(item.to);
                    } else {
                      sound.play('click');
                    }
                  }}
                  style={{
                    color: active ? 'var(--text)' : 'var(--muted)',
                    background: active ? 'rgba(139,92,246,0.12)' : 'transparent',
                    boxShadow: active ? 'inset 0 0 0 1px rgba(139,92,246,0.28)' : undefined,
                  }}
                >
                  <item.icon size={15} />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="row" style={{ gap: 10 }}>
            {activeGameId && (
              <button className="btn btn-sm btn-gold" onClick={() => { sound.play('click'); navigate(`/game/${activeGameId}`); }} title="Return to your game in progress">
                <Swords size={13} /> Resume game
              </button>
            )}
            <div className="row tiny" style={{ gap: 6, color: online ? '#34d399' : '#fbbf24' }} title={online ? 'Connected to server' : 'Offline - local features only'}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: online ? '#34d399' : '#fbbf24', boxShadow: online ? '0 0 8px #34d399' : '0 0 8px #fbbf24' }} />
              <span id="conn-label" style={{ display: 'inline-block' }}>{online ? 'Online' : 'Offline'}</span>
            </div>
            {user && (
              <button
                className="row"
                onClick={() => navigate('/profile')}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                title="Profile"
              >
                {user.isAdmin && (
                  <span className="chip chip-gold" style={{ padding: '2px 8px', fontSize: 10, fontWeight: 800 }}>
                    <Crown size={10} /> ADMIN
                  </span>
                )}
                <XpPill level={level} progress={(user.xp % 400) / 400} />
              </button>
            )}
            {user?.isAdmin && (
              <button className="btn btn-ghost btn-icon" onClick={() => navigate('/admin')} title="Admin panel" style={{ color: 'var(--gold)' }}>
                <Shield size={17} />
              </button>
            )}
            <button className="btn btn-ghost btn-icon" onClick={() => navigate('/settings')} title="Settings" style={{ color: 'var(--muted)' }}>
              <SettingsIcon size={17} />
            </button>
            <button className="btn btn-ghost btn-icon" onClick={() => setOpen(true)} id="mobile-menu-btn" style={{ display: 'none' }} title="Menu">
              <Menu size={18} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-backdrop"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 40, opacity: 0 }}
              className="card card-pad"
              style={{ position: 'absolute', right: 12, top: 12, width: 280 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="row-between" style={{ marginBottom: 12 }}>
                <span style={{ fontWeight: 700 }}>Menu</span>
                <button className="btn btn-ghost btn-icon" onClick={() => setOpen(false)}><X size={16} /></button>
              </div>
              <div className="stack">
                {NAV.map((item) => (
                  <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)} className="btn" style={{ justifyContent: 'flex-start' }}>
                    <item.icon size={16} /> {item.label}
                  </NavLink>
                ))}
                <NavLink to="/achievements" onClick={() => setOpen(false)} className="btn" style={{ justifyContent: 'flex-start' }}>
                  <Gamepad2 size={16} /> Achievements
                </NavLink>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @media (max-width: 1080px) {
          #desktop-nav { display: none !important; }
          #mobile-menu-btn { display: inline-flex !important; }
        }
        @media (max-width: 560px) {
          #conn-label { display: none; }
        }
        ${!settings.animations ? '* { transition: none !important; animation: none !important; }' : ''}
      `}</style>
    </>
  );
}
