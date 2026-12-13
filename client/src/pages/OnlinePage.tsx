import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Copy, Globe, Link2, Loader2, Plus, Search, Swords, Users, X, Radio, Sparkles, ShieldCheck,
} from 'lucide-react';
import { useApp } from '../stores/app';
import { getSocket } from '../lib/api';
import { sound } from '../lib/sound';
import type { GameState } from '../types';

const VARIANTS = [
  { id: 'classic', name: 'Classic' },
  { id: 'chess960', name: 'Chess960' },
  { id: 'kingOfTheHill', name: 'King of the Hill' },
  { id: 'threeCheck', name: 'Three-Check' },
  { id: 'horde', name: 'Horde' },
  { id: 'chaos', name: 'Chaos' },
];

const TIME_CONTROLS: Record<string, { name: string; initial: number; increment: number }> = {
  bullet: { name: 'Bullet', initial: 60, increment: 0 },
  blitz: { name: 'Blitz', initial: 180, increment: 2 },
  rapid: { name: 'Rapid', initial: 600, increment: 0 },
  unlimited: { name: 'Unlimited', initial: 0, increment: 0 },
};

interface LobbyData {
  openRooms: { roomCode: string; variant: string; host: string; createdAt: number }[];
  liveGames: { id: string; variant: string; white: { username: string } | null; black: { username: string } | null; spectatorCount: number; startedAt: number | null }[];
  queued: number;
}

type Tab = 'quick' | 'create' | 'join';

export function OnlinePage() {
  const { user, online, showToast, activeGameId, setActiveGame } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('create') ? 'create' : params.get('join') || params.get('room') ? 'join' : params.get('match') ? 'quick' : 'quick');
  const [lobby, setLobby] = useState<LobbyData | null>(null);
  const [variant, setVariant] = useState(params.get('variant') || 'classic');
  const [tcKey, setTcKey] = useState(params.get('tc') || 'blitz');
  const [rated, setRated] = useState(true);
  const [color, setColor] = useState<'random' | 'white' | 'black'>('random');
  const [chaosLevel, setChaosLevel] = useState('medium');
  const [joinCode, setJoinCode] = useState((params.get('room') || '').toUpperCase());
  const [searching, setSearching] = useState(false);
  const [searchSeconds, setSearchSeconds] = useState(0);
  const [created, setCreated] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);

  const socket = getSocket();

  useEffect(() => {
    if (!user) return;
    socket.emit('lobby:subscribe');
    const onLobby = (data: LobbyData) => setLobby(data);
    socket.on('lobby:update', onLobby);
    return () => { socket.off('lobby:update', onLobby); };
  }, [user?.id]);

  useEffect(() => {
    if (!searching) { setSearchSeconds(0); return; }
    const t = setInterval(() => setSearchSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [searching]);

  useEffect(() => {
    const onFound = (payload: { game: GameState }) => {
      setSearching(false);
      sound.play('matchFound');
      navigate(`/game/${payload.game.id}`);
    };
    socket.on('matchmaking:found', onFound);
    return () => { socket.off('matchmaking:found', onFound); };
  }, [socket, navigate]);

  useEffect(() => {
    if (params.get('room')) {
      setTab('join');
      setJoinCode((params.get('room') || '').toUpperCase());
    }
  }, [params]);

  const timeControl = TIME_CONTROLS[tcKey];

  const requireUser = () => {
    if (!user) {
      navigate('/welcome');
      return false;
    }
    if (!online) {
      showToast('Not connected to the game server. Is it running?', 'error');
      return false;
    }
    return true;
  };

  const createRoom = () => {
    if (!requireUser()) return;
    setBusy(true);
    socket.timeout(8000).emit('room:create', {
      variant, timeControl, rated, private: true, color, chaosLevel,
    }, (err: Error | null, res: { ok: boolean; error?: string; game?: GameState }) => {
      setBusy(false);
      if (err || !res?.ok) {
        showToast(res?.error || 'Could not create room', 'error');
        return;
      }
      if (res.game) {
        setCreated(res.game);
        sound.play('gameStart');
      }
    });
  };

  const joinRoom = (code?: string) => {
    if (!requireUser()) return;
    const roomCode = (code || joinCode).trim().toUpperCase();
    if (!roomCode) return;
    setBusy(true);
    socket.timeout(8000).emit('room:join', { roomCode }, (err: Error | null, res: { ok: boolean; error?: string; role?: string; game?: GameState }) => {
      setBusy(false);
      if (err || !res?.ok) {
        showToast(res?.error || 'Could not join room', 'error');
        return;
      }
      if (res.game) {
        sound.play('opponentJoin');
        if (res.role === 'spectator') showToast('Joining as spectator', 'info');
        navigate(`/game/${res.game.id}`);
      }
    });
  };

  const startMatchmaking = () => {
    if (!requireUser()) return;
    setSearching(true);
    socket.timeout(8000).emit('matchmaking:join', { variant, timeControl, rated, chaosLevel }, (err: Error | null, res: { ok: boolean; error?: string }) => {
      if (err || !res?.ok) {
        setSearching(false);
        showToast(res?.error || 'Matchmaking failed', 'error');
      }
    });
  };

  const cancelMatchmaking = () => {
    setSearching(false);
    socket.emit('matchmaking:cancel', {}, () => {});
  };

  const shareLink = created ? `${window.location.origin}/online?room=${created.roomCode}` : '';

  const copy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied`, 'success');
    sound.play('click');
  };

  const tabs: { id: Tab; label: string; icon: typeof Globe }[] = [
    { id: 'quick', label: 'Quick match', icon: Search },
    { id: 'create', label: 'Create room', icon: Plus },
    { id: 'join', label: 'Join room', icon: Link2 },
  ];

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <span className="chip chip-violet"><Globe size={12} /> Online multiplayer</span>
          {!online && <span className="chip chip-gold">Server offline</span>}
        </div>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)', marginBottom: 8 }}>Play online</h1>
        <p className="muted" style={{ marginBottom: 22 }}>
          Server-authoritative games. Every move is validated on the backend, so nobody can cheat by editing the client.
        </p>

        <div className="segmented" style={{ marginBottom: 20 }}>
          {tabs.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => { setTab(t.id); sound.play('click'); }}>
              <span className="row" style={{ gap: 6 }}><t.icon size={13} /> {t.label}</span>
            </button>
          ))}
        </div>

        {activeGameId && (
          <div className="card card-pad" style={{ marginBottom: 16, borderColor: 'rgba(251,191,36,0.4)', background: 'linear-gradient(135deg, rgba(251,191,36,0.1), rgba(17,22,35,0.8))' }}>
            <div className="row-between wrap" style={{ gap: 10 }}>
              <div className="row" style={{ gap: 8 }}>
                <Swords size={16} className="gold" />
                <span style={{ fontWeight: 600, fontSize: 14 }}>You still have a game in progress</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn-sm btn-gold" onClick={() => navigate(`/game/${activeGameId}`)}>Resume game</button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    socket.timeout(8000).emit('game:resign', { matchId: activeGameId }, () => {
                      setActiveGame(null);
                      showToast('Resigned the previous game', 'info');
                    });
                  }}
                >
                  Resign and leave
                </button>
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 20, alignItems: 'start' }} id="online-layout">
          <div>
            <AnimatePresence mode="wait">
              {tab === 'quick' && (
                <motion.div key="quick" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="card card-pad">
                  <h3 style={{ fontSize: 18, marginBottom: 4 }}>Find an opponent</h3>
                  <p className="muted small" style={{ marginBottom: 18 }}>You&apos;ll be paired with the closest available rating and time control.</p>
                  {searching ? (
                    <div className="stack" style={{ alignItems: 'center', padding: '26px 0' }}>
                      <div style={{ position: 'relative', width: 108, height: 108, display: 'grid', placeItems: 'center' }}>
                        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px dashed rgba(139,92,246,0.6)' }} />
                        <motion.div animate={{ rotate: -360 }} transition={{ repeat: Infinity, duration: 3.4, ease: 'linear' }} style={{ position: 'absolute', inset: 14, borderRadius: '50%', border: '2px solid rgba(34,211,238,0.5)', borderTopColor: 'transparent' }} />
                        <Swords size={30} color="#c4b5fd" />
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 17 }}>Searching for an opponent…</div>
                      <div className="muted small mono">{Math.floor(searchSeconds / 60)}:{String(searchSeconds % 60).padStart(2, '0')} · {VARIANTS.find((v) => v.id === variant)?.name} · {timeControl.name}</div>
                      {lobby && lobby.queued > 1 && <div className="chip chip-green">{lobby.queued} players in queue</div>}
                      <button className="btn btn-danger btn-sm" onClick={cancelMatchmaking} style={{ marginTop: 8 }}><X size={14} /> Cancel</button>
                    </div>
                  ) : (
                    <div className="stack" style={{ gap: 16 }}>
                      <div className="field">
                        <span className="field-label">Time control</span>
                        <div className="row wrap" style={{ gap: 6 }}>
                          {Object.entries(TIME_CONTROLS).map(([key, tc]) => (
                            <button key={key} className={`btn btn-sm ${tcKey === key ? 'btn-primary' : ''}`} onClick={() => { setTcKey(key); sound.play('click'); }}>
                              {tc.name} <span className="tiny" style={{ opacity: 0.75 }}>{tc.initial ? `${Math.round(tc.initial / 60)}+${tc.increment}` : '∞'}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="field">
                        <span className="field-label">Variant</span>
                        <select className="input" value={variant} onChange={(e) => setVariant(e.target.value)}>
                          {VARIANTS.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                        </select>
                      </div>
                      <label className="row" style={{ gap: 8, fontSize: 13 }}>
                        <input type="checkbox" checked={rated} onChange={(e) => setRated(e.target.checked)} /> Rated game (affects your rating)
                      </label>
                      <button className="btn btn-primary btn-lg" onClick={startMatchmaking} disabled={!user}>
                        <Search size={17} /> Find opponent
                      </button>
                      {!user && <div className="tiny faint center">Create a player first to matchmake.</div>}
                    </div>
                  )}
                </motion.div>
              )}

              {tab === 'create' && (
                <motion.div key="create" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="card card-pad">
                  {created ? (
                    <div className="stack" style={{ gap: 16 }}>
                      <div className="row" style={{ gap: 8 }}><ShieldCheck size={18} color="#34d399" /><h3 style={{ fontSize: 18 }}>Room ready</h3></div>
                      <div className="center" style={{ padding: '16px 0' }}>
                        <div className="tiny faint" style={{ letterSpacing: '0.2em', textTransform: 'uppercase' }}>Room code</div>
                        <div className="mono" style={{ fontSize: 42, fontWeight: 700, letterSpacing: '0.16em', color: 'var(--gold)' }}>{created.roomCode}</div>
                      </div>
                      <div className="row" style={{ gap: 8 }}>
                        <div className="input" style={{ flex: 1, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shareLink}</div>
                        <button className="btn" onClick={() => copy(shareLink, 'Invite link')}><Copy size={14} /> Copy link</button>
                        <button className="btn" onClick={() => copy(created.roomCode || '', 'Room code')}><Copy size={14} /> Code</button>
                      </div>
                      <div className="stack" style={{ gap: 8 }}>
                        <button className="btn btn-primary" onClick={() => navigate(`/game/${created.id}`)}><Swords size={15} /> Enter waiting room</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setCreated(null)}>Create another room</button>
                      </div>
                      <p className="tiny faint" style={{ margin: 0 }}>
                        Share the link with a friend on any computer. When they open it, they join your game automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="stack" style={{ gap: 16 }}>
                      <h3 style={{ fontSize: 18 }}>Create a private room</h3>
                      <div className="grid grid-2" style={{ gap: 12 }}>
                        <div className="field">
                          <span className="field-label">Variant</span>
                          <select className="input" value={variant} onChange={(e) => setVariant(e.target.value)}>
                            {VARIANTS.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                          </select>
                        </div>
                        <div className="field">
                          <span className="field-label">Time control</span>
                          <select className="input" value={tcKey} onChange={(e) => setTcKey(e.target.value)}>
                            {Object.entries(TIME_CONTROLS).map(([key, tc]) => <option key={key} value={key}>{tc.name} ({tc.initial ? `${Math.round(tc.initial / 60)}+${tc.increment}` : '∞'})</option>)}
                          </select>
                        </div>
                        <div className="field">
                          <span className="field-label">Your color</span>
                          <select className="input" value={color} onChange={(e) => setColor(e.target.value as typeof color)}>
                            <option value="random">Random</option>
                            <option value="white">White</option>
                            <option value="black">Black</option>
                          </select>
                        </div>
                        <div className="field">
                          <span className="field-label">Rating</span>
                          <select className="input" value={rated ? 'rated' : 'casual'} onChange={(e) => setRated(e.target.value === 'rated')}>
                            <option value="rated">Rated</option>
                            <option value="casual">Casual</option>
                          </select>
                        </div>
                        {variant === 'chaos' && (
                          <div className="field">
                            <span className="field-label">Chaos level</span>
                            <select className="input" value={chaosLevel} onChange={(e) => setChaosLevel(e.target.value)}>
                              <option value="low">Low</option>
                              <option value="medium">Medium</option>
                              <option value="maximum">Maximum</option>
                              <option value="random">Completely random</option>
                            </select>
                          </div>
                        )}
                      </div>
                      <button className="btn btn-primary btn-lg" onClick={createRoom} disabled={busy || !user}>
                        {busy ? <Loader2 size={16} className="spin" /> : <Plus size={16} />} Create room
                      </button>
                    </div>
                  )}
                </motion.div>
              )}

              {tab === 'join' && (
                <motion.div key="join" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="card card-pad">
                  <h3 style={{ fontSize: 18, marginBottom: 4 }}>Join with a code</h3>
                  <p className="muted small" style={{ marginBottom: 16 }}>Ask your friend for their 6-character room code.</p>
                  <div className="row" style={{ gap: 8 }}>
                    <input
                      className="input mono"
                      placeholder="ABC123"
                      value={joinCode}
                      maxLength={6}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                      onKeyDown={(e) => { if (e.key === 'Enter') joinRoom(); }}
                      style={{ fontSize: 18, letterSpacing: '0.2em', textAlign: 'center', textTransform: 'uppercase' }}
                    />
                    <button className="btn btn-primary" onClick={() => joinRoom()} disabled={busy || joinCode.length < 4}>
                      {busy ? <Loader2 size={16} className="spin" /> : <Users size={16} />} Join
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {lobby && lobby.liveGames.length > 0 && (
              <div className="card card-pad" style={{ marginTop: 16 }}>
                <div className="row-between" style={{ marginBottom: 12 }}>
                  <div className="row" style={{ gap: 8 }}><Radio size={15} className="gold" /><h3 style={{ fontSize: 15 }}>Live games</h3></div>
                  <span className="chip chip-rose" style={{ padding: '2px 8px' }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#f43f5e' }} /> LIVE</span>
                </div>
                <div className="stack" style={{ gap: 6 }}>
                  {lobby.liveGames.slice(0, 8).map((g) => (
                    <button key={g.id} className="row-between" onClick={() => navigate(`/game/${g.id}`)} style={{ padding: '8px 10px', borderRadius: 9, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)', cursor: 'pointer', color: 'inherit', fontSize: 13 }}>
                      <span className="truncate">{g.white?.username || '?'} vs {g.black?.username || '?'}</span>
                      <span className="row tiny faint" style={{ gap: 6 }}>
                        <span style={{ textTransform: 'capitalize' }}>{g.variant}</span>
                        <Users size={11} /> {g.spectatorCount}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {lobby && lobby.openRooms.length > 0 && (
              <div className="card card-pad" style={{ marginTop: 16 }}>
                <div className="row" style={{ gap: 8, marginBottom: 12 }}><Globe size={15} className="gold" /><h3 style={{ fontSize: 15 }}>Open rooms</h3></div>
                <div className="stack" style={{ gap: 6 }}>
                  {lobby.openRooms.slice(0, 8).map((r) => (
                    <div key={r.roomCode} className="row-between" style={{ padding: '8px 10px', borderRadius: 9, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)', fontSize: 13 }}>
                      <span><span className="mono gold" style={{ fontWeight: 700 }}>{r.roomCode}</span> · {r.host}</span>
                      <button className="btn btn-sm" onClick={() => joinRoom(r.roomCode)}>Join</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="stack" style={{ gap: 16 }}>
            <div className="card card-pad">
              <div className="row" style={{ gap: 8, marginBottom: 10 }}><ShieldCheck size={16} color="#34d399" /><span style={{ fontWeight: 700, fontSize: 14 }}>Fair play by design</span></div>
              <ul className="muted small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
                <li>Moves validated server-side</li>
                <li>Clocks synchronized by the server</li>
                <li>Reconnect after refresh</li>
                <li>Chaos events seeded and shared</li>
              </ul>
            </div>
            <div className="card card-pad" style={{ background: 'linear-gradient(135deg, rgba(244,114,182,0.12), rgba(139,92,246,0.06))' }}>
              <div className="row" style={{ gap: 8, marginBottom: 8 }}><Sparkles size={16} color="#f472b6" /><span style={{ fontWeight: 700, fontSize: 14 }}>Chaos online</span></div>
              <p className="muted small" style={{ margin: '0 0 10px' }}>Both players receive identical random events because the server controls the seed.</p>
              <button className="btn btn-sm" onClick={() => { setVariant('chaos'); setTab('create'); }}>Create chaos room</button>
            </div>
            {!user && (
              <div className="card card-pad center">
                <p className="muted small">Create a player to play online.</p>
                <button className="btn btn-gold btn-sm" onClick={() => navigate('/welcome')}>Create a player</button>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <style>{`
        @media (max-width: 980px) { #online-layout { grid-template-columns: minmax(0,1fr) !important; } }
        .spin { animation: spin 0.9s linear infinite; }
      `}</style>
    </div>
  );
}
