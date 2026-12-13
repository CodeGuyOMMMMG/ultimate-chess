import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, Filter, Search, Swords, Zap, Shield, Crosshair, Shuffle, Brain, Ghost, ArrowLeft } from 'lucide-react';
import { useApp } from '../stores/app';
import { getSocket } from '../lib/api';
import { sound } from '../lib/sound';
import type { BotProfile, GameState } from '../types';

const PERSONALITY_ICONS: Record<string, typeof Bot> = {
  aggressive: Zap,
  defensive: Shield,
  tactical: Crosshair,
  random: Shuffle,
  positional: Brain,
  trickster: Ghost,
  speed: Zap,
};

const FILTERS = [
  { id: 'all', label: 'All bots' },
  { id: 'beginner', label: 'Beginner', max: 700 },
  { id: 'intermediate', label: 'Intermediate', min: 800, max: 1500 },
  { id: 'advanced', label: 'Advanced', min: 1600, max: 2100 },
  { id: 'master', label: 'Master', min: 2200 },
];

const TIME_CHOICES = [
  { key: 'unlimited', name: 'Unlimited', initial: 0, increment: 0 },
  { key: 'blitz', name: 'Blitz 3+2', initial: 180, increment: 2 },
  { key: 'rapid', name: 'Rapid 10+0', initial: 600, increment: 0 },
];

export function BotsPage() {
  const { catalog, user, showToast } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [color, setColor] = useState<'white' | 'black' | 'random'>((params.get('color') as 'random') || 'white');
  const [tc, setTc] = useState('unlimited');
  const [variant, setVariant] = useState('classic');
  const [busyBot, setBusyBot] = useState<string | null>(null);

  const bots = catalog?.bots || [];
  const filtered = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter);
    return bots
      .filter((b) => !f?.min || b.rating >= f.min)
      .filter((b) => !f?.max || b.rating <= f.max)
      .filter((b) => !query || b.name.toLowerCase().includes(query.toLowerCase()) || b.personality.includes(query.toLowerCase()))
      .sort((a, b) => a.rating - b.rating);
  }, [bots, filter, query]);

  const startGame = (bot: BotProfile) => {
    if (!user) {
      showToast('Create a player first', 'error');
      navigate('/welcome');
      return;
    }
    setBusyBot(bot.id);
    const socket = getSocket();
    const tcObj = TIME_CHOICES.find((t) => t.key === tc)!;
    socket.timeout(10000).emit('bot:start', { botId: bot.id, color, variant, timeControl: tcObj, chaosLevel: 'medium' }, (err: Error | null, res: { ok: boolean; error?: string; game?: GameState }) => {
      setBusyBot(null);
      if (err || !res?.ok || !res.game) {
        showToast(res?.error || 'Could not start game', 'error');
        return;
      }
      sound.play('gameStart');
      navigate(`/game/${res.game.id}`);
    });
  };

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/play')} style={{ marginBottom: 10 }}><ArrowLeft size={14} /> Play</button>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <span className="chip chip-violet"><Bot size={12} /> AI opponents</span>
          <span className="chip">Stockfish-powered</span>
        </div>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)', marginBottom: 8 }}>Choose your rival</h1>
        <p className="muted" style={{ marginBottom: 20 }}>Real engine strength, not fake labels. Lower-rated bots deliberately make human-like mistakes.</p>

        <div className="card card-pad" style={{ marginBottom: 20 }}>
          <div className="row wrap" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 6 }}>
              <span className="field-label" style={{ margin: 0 }}>Color</span>
              <div className="segmented">
                {(['white', 'black', 'random'] as const).map((c) => (
                  <button key={c} className={color === c ? 'active' : ''} onClick={() => setColor(c)} style={{ textTransform: 'capitalize' }}>{c}</button>
                ))}
              </div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <span className="field-label" style={{ margin: 0 }}>Clock</span>
              <select className="input" value={tc} onChange={(e) => setTc(e.target.value)} style={{ width: 'auto', padding: '7px 32px 7px 12px' }}>
                {TIME_CHOICES.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
              </select>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <span className="field-label" style={{ margin: 0 }}>Variant</span>
              <select className="input" value={variant} onChange={(e) => setVariant(e.target.value)} style={{ width: 'auto', padding: '7px 32px 7px 12px' }}>
                <option value="classic">Classic</option>
                <option value="chess960">Chess960</option>
                <option value="kingOfTheHill">King of the Hill</option>
                <option value="threeCheck">Three-Check</option>
                <option value="chaos">Chaos</option>
              </select>
            </div>
          </div>
        </div>

        <div className="row wrap" style={{ gap: 8, marginBottom: 12 }}>
          {FILTERS.map((f) => (
            <button key={f.id} className={`btn btn-sm ${filter === f.id ? 'btn-primary' : ''}`} onClick={() => { setFilter(f.id); sound.play('click'); }}>{f.label}</button>
          ))}
          <div className="row" style={{ marginLeft: 'auto', gap: 6 }}>
            <Search size={14} className="faint" />
            <input className="input" placeholder="Search bots…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ padding: '7px 12px', width: 180 }} />
          </div>
        </div>

        <div className="grid grid-3">
          {filtered.map((bot, i) => {
            const Icon = PERSONALITY_ICONS[bot.personality] || Bot;
            return (
              <motion.div
                key={bot.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.3) }}
                className="card card-hover"
                style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              >
                <div style={{ height: 76, background: `linear-gradient(135deg, ${bot.gradient[0]}44, ${bot.gradient[1]}55)`, position: 'relative', display: 'flex', alignItems: 'flex-end', padding: '0 16px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 58, height: 58, borderRadius: 16, background: `linear-gradient(135deg, ${bot.gradient[0]}, ${bot.gradient[1]})`, display: 'grid', placeItems: 'center', fontSize: 30, marginBottom: -20, boxShadow: '0 10px 24px rgba(0,0,0,0.35)', border: '2px solid rgba(255,255,255,0.12)' }}>
                    {bot.avatar}
                  </div>
                  <span className="chip" style={{ marginLeft: 'auto', marginBottom: 8, fontSize: 10, textTransform: 'capitalize' }}><Icon size={10} /> {bot.personality}</span>
                </div>
                <div style={{ padding: '26px 16px 16px', display: 'flex', flexDirection: 'column', flex: 1, gap: 8 }}>
                  <div className="row-between">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{bot.name}</div>
                      <div className="tiny faint">{bot.title}</div>
                    </div>
                    <span className="chip chip-gold mono" style={{ fontSize: 11 }}>{bot.rating}</span>
                  </div>
                  <p className="muted small" style={{ margin: 0, minHeight: 34, lineHeight: 1.5 }}>{bot.style}</p>
                  <button className="btn btn-primary btn-sm" style={{ marginTop: 4 }} onClick={() => startGame(bot)} disabled={!!busyBot}>
                    {busyBot === bot.id ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Swords size={14} />} Play
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
        {!bots.length && <div className="card card-pad center muted">Bots are loading… is the server running?</div>}
      </motion.div>
    </div>
  );
}
