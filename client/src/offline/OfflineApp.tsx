import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot, Check, Copy, Crown, Dices, Flag, FlipHorizontal2, Globe, Link2, MessageSquare, RotateCcw,
  Send, Sparkles, Swords, Users, Undo2, Volume2, VolumeX, Wifi, WifiOff,
} from 'lucide-react';
import { ChessBoard, findKingSquare } from '../components/ChessBoard';
import { BOARD_THEMES } from '../components/PieceSvg';
import { PromotionDialog } from '../components/PromotionDialog';
import { MoveList } from '../components/MoveList';
import { ChaosOverlay } from '../components/ChaosOverlay';
import { ChaosBoardEffects } from '../components/ChaosBoardEffects';
import { useSettings } from '../stores/settings';
import { sound } from '../lib/sound';
import { applyChaosToFen } from './chaos';
import { pickBotMove } from './bot';
import { usePeer, type PeerMessage } from './usePeer';
import type { MoveEntry, MoveEvent } from '../types';

type Mode = 'bot' | 'local' | 'peer';
type ChaosLevel = 'low' | 'medium' | 'maximum' | 'random';

const BOT_NAMES = ['Pip', 'Moss', 'Bruno', 'Vex'];
const BOT_RATINGS = [400, 800, 1200, 1600];
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function Seat({ name, color, active, thinking, tag }: { name: string; color: 'w' | 'b'; active: boolean; thinking?: boolean; tag?: string }) {
  return (
    <div
      className="row-between"
      style={{
        padding: '8px 12px', borderRadius: 12,
        background: active ? 'linear-gradient(180deg, rgba(139,92,246,0.16), rgba(139,92,246,0.05))' : 'rgba(17,22,35,0.6)',
        border: `1px solid ${active ? 'rgba(139,92,246,0.45)' : 'var(--border)'}`,
        transition: 'all .25s ease',
      }}
    >
      <div className="row" style={{ gap: 9 }}>
        <div
          className="avatar"
          style={{
            width: 32, height: 32, fontSize: 15,
            background: color === 'w' ? 'linear-gradient(135deg,#f1f5f9,#94a3b8)' : 'linear-gradient(135deg,#334155,#0f172a)',
            color: color === 'w' ? '#0f172a' : '#e2e8f0',
          }}
        >
          {color === 'w' ? '♔' : '♚'}
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>{name}</div>
          <div className="tiny faint">{tag || (color === 'w' ? 'White' : 'Black')}</div>
        </div>
      </div>
      {active && (
        <span className="chip chip-violet" style={{ padding: '2px 8px', fontSize: 10 }}>
          {thinking ? 'thinking…' : 'to move'}
        </span>
      )}
    </div>
  );
}

function InviteBox({ label, code, onCopy }: { label: string; code: string; onCopy: () => void }) {
  return (
    <div className="field">
      <div className="row-between">
        <span className="field-label" style={{ margin: 0 }}>{label}</span>
        <button className="btn btn-ghost btn-sm" onClick={onCopy} style={{ padding: '2px 8px' }}><Copy size={12} /> Copy</button>
      </div>
      <textarea className="input mono" readOnly value={code} rows={3} style={{ fontSize: 10, resize: 'vertical' }} onFocus={(e) => e.target.select()} />
    </div>
  );
}

export function OfflineApp() {
  const { settings, update } = useSettings();
  const theme = BOARD_THEMES[settings.boardTheme] || BOARD_THEMES['board-dark'];

  const gameRef = useRef(new Chess());
  const moveCountRef = useRef(0);
  const seedRef = useRef(Math.floor(Math.random() * 1e9));
  const botBusy = useRef(false);

  const [fen, setFen] = useState(gameRef.current.fen());
  const [moves, setMoves] = useState<MoveEntry[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [mode, setMode] = useState<Mode>('bot');
  const [difficulty, setDifficulty] = useState(2);
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [promotion, setPromotion] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [overText, setOverText] = useState<string | null>(null);
  const [chaos, setChaos] = useState(false);
  const [chaosLevel, setChaosLevel] = useState<ChaosLevel>('medium');
  const [events, setEvents] = useState<MoveEvent[]>([]);
  const [hiddenSquares, setHiddenSquares] = useState<Set<string>>(new Set());
  const [flipped, setFlipped] = useState(false);
  const [muted, setMuted] = useState(false);
  const [peerColor, setPeerColor] = useState<'w' | 'b'>('w');
  const [chat, setChat] = useState<{ text: string; mine: boolean }[]>([]);
  const [chatText, setChatText] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [answerCode, setAnswerCode] = useState('');
  const [serverUrl, setServerUrl] = useState<string>(() => {
    try {
      return new URLSearchParams(location.search).get('server') || localStorage.getItem('uc_online_server') || '';
    } catch {
      return '';
    }
  });

  const turn = useMemo(() => (fen.split(' ')[1] === 'b' ? 'b' : 'w') as 'w' | 'b', [fen]);
  const checkSquare = useMemo(() => {
    try {
      const g = new Chess(fen, { skipValidation: true });
      if (g.isCheck()) return findKingSquare(fen, g.turn());
    } catch { /* invalid chaos position */ }
    return null;
  }, [fen]);

  const handlePeerMessage = useCallback((msg: PeerMessage) => {
    if (msg.t === 'move' && msg.from && msg.to) {
      applyMoveRef.current?.(msg.from, msg.to, msg.promotion, true);
    } else if (msg.t === 'chat' && msg.text) {
      setChat((c) => [...c, { text: msg.text!, mine: false }]);
      sound.play('notification');
    } else if (msg.t === 'reset') {
      setMode('peer');
      if (typeof msg.seed === 'number') seedRef.current = msg.seed;
      resetGame(true);
    } else if (msg.t === 'hello') {
      // The white side owns the initial position and shares it with the other side.
      setMode('peer');
      if (peerColorRef.current === 'w' || !peerColorRef.current) {
        peer.send({ t: 'reset', seed: seedRef.current });
      }
    }
  }, []);

  const peer = usePeer(handlePeerMessage);

  const peerColorRef = useRef<'w' | 'b'>('w');
  useEffect(() => {
    if (peer.role === 'host') setPeerColor('w');
    if (peer.role === 'guest') setPeerColor('b');
  }, [peer.role]);
  peerColorRef.current = peerColor;

  const computeOver = (game: Chess): string | null => {
    try {
      if (game.isCheckmate()) return `Checkmate — ${game.turn() === 'w' ? 'Black' : 'White'} wins`;
      if (game.isStalemate()) return 'Stalemate — draw';
      if (game.isThreefoldRepetition()) return 'Draw by repetition';
      if (game.isInsufficientMaterial()) return 'Draw — insufficient material';
      if (game.isDrawByFiftyMoves()) return 'Draw — 50-move rule';
      if (game.isDraw()) return 'Draw';
    } catch { /* chaos positions can confuse the checker */ }
    return null;
  };

  const applyMove = useCallback((from: string, to: string, promo?: string, remote = false) => {
    const game = gameRef.current;
    let move;
    try {
      move = game.move({ from, to, promotion: promo || 'q' });
    } catch {
      move = null;
    }
    if (!move) {
      sound.play('illegal');
      return false;
    }
    moveCountRef.current += 1;
    const entry: MoveEntry = {
      san: move.san, from: move.from, to: move.to, color: move.color,
      fen: game.fen(), captured: move.captured, promotion: move.promotion,
      flags: move.flags, events: [],
    };

    if (chaos) {
      const out = applyChaosToFen(game.fen(), { seed: seedRef.current, moveIndex: moveCountRef.current, level: chaosLevel });
      if (out.fen !== game.fen()) {
        try {
          const next = new Chess(out.fen, { skipValidation: true });
          next.moves();
          gameRef.current = next;
        } catch { /* keep previous position */ }
      }
      if (out.events.length) {
        const tagged = out.events.map((e, i) => ({ ...e, _uid: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}` }));
        entry.events = tagged;
        setEvents((prev) => [...prev, ...tagged]);
        sound.play('chaos');
        setTimeout(() => setEvents((prev) => prev.filter((p) => !tagged.some((t) => t._uid === p._uid))), 5200);
      }
    }
    entry.fen = gameRef.current.fen();

    setMoves((prev) => [...prev, entry]);
    setLastMove({ from: move.from, to: move.to });
    setFen(gameRef.current.fen());
    if (move.flags.includes('k') || move.flags.includes('q')) sound.play('castle');
    else if (move.captured) sound.play('capture');
    else if (move.promotion) sound.play('promotion');
    else sound.play('move');
    const over = computeOver(gameRef.current);
    if (over) {
      setOverText(over);
      sound.play(over.startsWith('Checkmate') ? 'checkmate' : 'draw');
    } else if (gameRef.current.isCheck()) {
      setTimeout(() => sound.play('check'), 100);
    }
    if (!remote && mode === 'peer') peer.send({ t: 'move', from, to, promotion: promo });
    return true;
  }, [chaos, chaosLevel, mode, peer]);

  const applyMoveRef = useRef(applyMove);
  applyMoveRef.current = applyMove;

  const resetGame = useCallback((viaPeer = false, startFen?: string) => {
    gameRef.current = new Chess(startFen || START_FEN, { skipValidation: !!startFen });
    moveCountRef.current = 0;
    seedRef.current = Math.floor(Math.random() * 1e9);
    setFen(gameRef.current.fen());
    setMoves([]);
    setLastMove(null);
    setOverText(null);
    setEvents([]);
    setPromotion(null);
    if (viaPeer === false && mode === 'peer') peer.send({ t: 'reset', seed: seedRef.current });
  }, [mode, peer]);

  // Bot replies when it's not the human's turn.
  useEffect(() => {
    if (mode !== 'bot' || overText) return;
    if (turn === playerColor) return;
    if (botBusy.current) return;
    botBusy.current = true;
    setThinking(true);
    const timer = setTimeout(() => {
      const mv = pickBotMove(fen, difficulty);
      if (mv) applyMoveRef.current(mv.from, mv.to, mv.promotion);
      setThinking(false);
      botBusy.current = false;
    }, 350);
    return () => {
      clearTimeout(timer);
      setThinking(false);
      botBusy.current = false;
    };
  }, [fen, mode, turn, playerColor, difficulty, overText]);

  const myColor = mode === 'peer' ? peerColor : playerColor;
  const connected = mode !== 'peer' || peer.status === 'connected';
  const canMove = !overText && connected && (
    mode === 'local' || (mode === 'bot' && turn === playerColor) || (mode === 'peer' && turn === peerColor)
  );
  const orientation = flipped ? (myColor === 'w' ? 'b' : 'w') : myColor;
  const boardTurn = turn;
  const topColor: 'w' | 'b' = orientation === 'w' ? 'b' : 'w';
  const bottomColor: 'w' | 'b' = orientation === 'w' ? 'w' : 'b';
  const botName = BOT_NAMES[difficulty - 1] || 'Bot';
  const botRating = BOT_RATINGS[difficulty - 1] || 800;

  const nameFor = (color: 'w' | 'b') => {
    if (mode === 'bot') {
      if (color === playerColor) return 'You';
      return `${botName} (${botRating})`;
    }
    if (mode === 'local') return color === 'w' ? 'White player' : 'Black player';
    if (color === peerColor) return 'You';
    return 'Opponent';
  };

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    document.execCommand?.('copy');
  };

  return (
    <div className="app-shell">
      <header style={{ borderBottom: '1px solid var(--border)', background: 'rgba(7,10,18,0.72)', backdropFilter: 'blur(20px)', position: 'sticky', top: 0, zIndex: 40 }}>
        <div className="row-between" style={{ width: 'min(1200px, 100% - 24px)', margin: '0 auto', height: 58 }}>
          <div className="row" style={{ gap: 10 }}>
            <div style={{ width: 30, height: 30, borderRadius: 9, background: 'linear-gradient(135deg, #fbbf24, #f97316)', display: 'grid', placeItems: 'center' }}>
              <Crown size={16} color="#1a1205" />
            </div>
            <div style={{ lineHeight: 1.05 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16 }}>Ultimate Chess</div>
              <div className="tiny faint" style={{ letterSpacing: '0.16em', textTransform: 'uppercase' }}>Offline edition</div>
            </div>
            <span className="chip chip-gold" style={{ marginLeft: 6, fontSize: 10 }}>No server needed</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-ghost btn-icon" title="Flip board" onClick={() => setFlipped((f) => !f)}><FlipHorizontal2 size={16} /></button>
            <button className="btn btn-ghost btn-icon" title={muted ? 'Unmute' : 'Mute'} onClick={() => { setMuted(!muted); sound.configure({ muted: !muted }); }}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
          </div>
        </div>
      </header>

      <div className="page page-wide" style={{ paddingTop: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 18, alignItems: 'start' }} id="offline-layout">
          <div style={{ maxWidth: 640, width: '100%', justifySelf: 'center' }}>
            <Seat
              name={nameFor(topColor)}
              color={topColor}
              active={boardTurn === topColor && !overText}
              thinking={mode === 'bot' && topColor !== playerColor && thinking}
              tag={mode === 'bot' ? (topColor === playerColor ? 'You' : 'Computer') : undefined}
            />
            <div style={{ margin: '8px 0', position: 'relative' }}>
              <ChessBoard
                fen={fen}
                orientation={orientation}
                onMove={(m) => applyMove(m.from, m.to, m.promotion)}
                interactive={canMove}
                legalMoves={settings.showLegalMoves}
                lastMove={lastMove}
                checkSquare={checkSquare}
                theme={theme}
                pieceSet={settings.pieceSet}
                showCoordinates={settings.showCoordinates}
                animations={settings.animations}
                animationSpeed={settings.animationSpeed}
                hiddenSquares={hiddenSquares}
                onPromotionRequired={setPromotion}
                disabledReason={!connected ? 'Waiting for the opponent to connect…' : null}
              />
              <ChaosOverlay events={events} />
              <ChaosBoardEffects events={events} orientation={orientation} pieceSet={settings.pieceSet} onHiddenChange={setHiddenSquares} />
            </div>
            <Seat
              name={nameFor(bottomColor)}
              color={bottomColor}
              active={boardTurn === bottomColor && !overText}
              thinking={mode === 'bot' && bottomColor !== playerColor && thinking}
              tag={mode === 'bot' ? (bottomColor === playerColor ? 'You' : 'Computer') : undefined}
            />

            <AnimatePresence>
              {overText && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="card card-pad"
                  style={{ marginTop: 12, textAlign: 'center', borderColor: 'rgba(251,191,36,0.4)' }}
                >
                  <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 10 }}>{overText}</div>
                  <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
                    <button className="btn btn-primary btn-sm" onClick={() => resetGame()}><RotateCcw size={14} /> New game</button>
                    {mode === 'peer' && <button className="btn btn-sm" onClick={() => peer.send({ t: 'reset', seed: Math.floor(Math.random() * 1e9) })}>Ask for rematch</button>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="row wrap" style={{ marginTop: 10, gap: 8 }}>
              <button className="btn btn-sm" onClick={() => resetGame()}><RotateCcw size={13} /> New game</button>
              <button
                className="btn btn-sm"
                disabled={!moves.length}
                onClick={() => {
                  const undone = gameRef.current.undo();
                  if (mode === 'bot' && undone && gameRef.current.turn() !== playerColor) gameRef.current.undo();
                  if (mode === 'bot' && undone) gameRef.current.undo();
                  moveCountRef.current = Math.max(0, moveCountRef.current - 1);
                  setMoves((m) => m.slice(0, -1));
                  setOverText(null);
                  setLastMove(null);
                  setFen(gameRef.current.fen());
                }}
              >
                <Undo2 size={13} /> Undo
              </button>
              <button className="btn btn-sm" onClick={() => { setOverText('You resigned'); sound.play('lose'); }} disabled={!!overText}><Flag size={13} /> Resign</button>
            </div>
          </div>

          <div className="stack" style={{ gap: 14 }}>
            <div className="card card-pad">
              <div className="segmented" style={{ width: '100%', marginBottom: 12 }}>
                {[
                  { id: 'bot', label: 'vs Computer', icon: Bot },
                  { id: 'local', label: '2 Players', icon: Users },
                  { id: 'peer', label: 'Link up', icon: Link2 },
                ].map((t) => (
                  <button key={t.id} className={mode === t.id ? 'active' : ''} onClick={() => { setMode(t.id as Mode); resetGame(); }} style={{ flex: 1, fontSize: 11 }}>
                    <span className="row" style={{ gap: 4, justifyContent: 'center' }}><t.icon size={11} /> {t.label}</span>
                  </button>
                ))}
              </div>

              {mode === 'bot' && (
                <div className="stack" style={{ gap: 10 }}>
                  <div className="field">
                    <span className="field-label">Difficulty</span>
                    <div className="row" style={{ gap: 4 }}>
                      {[1, 2, 3, 4].map((d) => (
                        <button key={d} className={`btn btn-sm ${difficulty === d ? 'btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => setDifficulty(d)}>
                          {['Easy', 'Casual', 'Club', 'Strong'][d - 1]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <span className="field-label">You play</span>
                    <div className="row" style={{ gap: 4 }}>
                      <button className={`btn btn-sm ${playerColor === 'w' ? 'btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => { setPlayerColor('w'); resetGame(); }}>White</button>
                      <button className={`btn btn-sm ${playerColor === 'b' ? 'btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => { setPlayerColor('b'); resetGame(); }}>Black</button>
                      <button className={`btn btn-sm ${playerColor === 'random' as never ? 'btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => { setPlayerColor(Math.random() < 0.5 ? 'w' : 'b'); resetGame(); }}>Random</button>
                    </div>
                  </div>
                </div>
              )}

              {mode === 'local' && (
                <p className="muted small" style={{ margin: 0 }}>Two people, one screen. White and black take turns on the same board.</p>
              )}

              {mode === 'peer' && (
                <div className="stack" style={{ gap: 10 }}>
                  {peer.status === 'idle' && (
                    <>
                      <div className="stack" style={{ gap: 6 }}>
                        <span className="field-label">Online server (optional)</span>
                        <div className="row" style={{ gap: 6 }}>
                          <input
                            className="input"
                            placeholder="http://192.168.1.20:3011"
                            value={serverUrl}
                            onChange={(e) => setServerUrl(e.target.value)}
                            style={{ fontSize: 12, padding: '7px 10px' }}
                          />
                          <button
                            className="btn btn-sm btn-primary"
                            disabled={!serverUrl.trim()}
                            onClick={() => {
                              const url = serverUrl.trim().replace(/\/$/, '');
                              localStorage.setItem('uc_online_server', url);
                              window.open(url, '_blank');
                            }}
                          >
                            <Globe size={13} /> Open
                          </button>
                        </div>
                        <div className="tiny faint">The full online lobby (short room codes, matchmaking) lives on a server. Put its address here to jump to it - the same file still works offline.</div>
                      </div>
                      <div className="divider" />
                      {peer.localPeers.length > 0 && (
                        <div className="stack" style={{ gap: 6 }}>
                          <span className="field-label">Players on this computer</span>
                          {peer.localPeers.map((p) => (
                            <div key={p.id} className="row-between" style={{ padding: '7px 10px', borderRadius: 9, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)', fontSize: 13 }}>
                              <span className="row" style={{ gap: 6 }}><Users size={13} className="faint" /> {p.name}</span>
                              <button className="btn btn-sm btn-primary" onClick={() => peer.connectLocal(p.id)}>Connect</button>
                            </div>
                          ))}
                          <div className="tiny faint">Open the game in another window on this computer and it appears here automatically.</div>
                          <div className="divider" />
                        </div>
                      )}
                      <span className="field-label">Across computers</span>
                      <button className="btn btn-primary btn-sm" onClick={() => peer.hostCreate()}><Wifi size={14} /> Create invite</button>
                      <div className="field">
                        <span className="field-label">Or paste a friend's invite</span>
                        <textarea className="input mono" rows={3} placeholder="Paste the invite code here" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} style={{ fontSize: 10 }} />
                        <button className="btn btn-sm" onClick={() => peer.guestJoin(joinCode)} disabled={joinCode.trim().length < 10}>Join</button>
                      </div>
                      <p className="tiny faint" style={{ margin: 0 }}>The game connects directly between your two browsers. No server, no account.</p>
                    </>
                  )}
                  {peer.status === 'host-waiting' && peer.invite && (
                    <>
                      <InviteBox label="1. Send this invite to your friend" code={peer.invite} onCopy={() => copy(peer.invite!)} />
                      <div className="field">
                        <span className="field-label">2. Paste their reply here</span>
                        <textarea className="input mono" rows={3} placeholder="Reply code" value={answerCode} onChange={(e) => setAnswerCode(e.target.value)} style={{ fontSize: 10 }} />
                        <button className="btn btn-primary btn-sm" onClick={() => peer.hostAccept(answerCode)} disabled={answerCode.trim().length < 10}><Check size={13} /> Connect</button>
                      </div>
                    </>
                  )}
                  {peer.status === 'guest-reply' && peer.invite && (
                    <>
                      <InviteBox label="Send this reply back to your friend" code={peer.invite} onCopy={() => copy(peer.invite!)} />
                      <div className="row" style={{ gap: 8 }}><div className="spinner" /> <span className="small muted">Waiting for them to connect…</span></div>
                    </>
                  )}
                  {peer.status === 'connecting' && <div className="row" style={{ gap: 8 }}><div className="spinner" /> <span className="small muted">Connecting…</span></div>}
                  {peer.status === 'connected' && (
                    <>
                      <div className="row" style={{ gap: 6 }}><Wifi size={14} color="#34d399" /><span className="small green" style={{ fontWeight: 700 }}>Connected</span><span className="chip" style={{ padding: '1px 7px', fontSize: 10 }}>You are {peerColor === 'w' ? 'White' : 'Black'}</span></div>
                      <div style={{ maxHeight: 120, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {chat.map((m, i) => <div key={i} className={`tiny ${m.mine ? 'gold' : 'muted'}`}>{m.mine ? 'You' : 'Opponent'}: {m.text}</div>)}
                        {!chat.length && <span className="tiny faint">Say hi to your opponent.</span>}
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        <input className="input" placeholder="Message…" value={chatText} onChange={(e) => setChatText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && chatText.trim()) { peer.send({ t: 'chat', text: chatText.trim() }); setChat(c => [...c, { text: chatText.trim(), mine: true }]); setChatText(''); } }} style={{ padding: '7px 10px', fontSize: 12 }} />
                        <button className="btn btn-icon btn-sm" onClick={() => { if (!chatText.trim()) return; peer.send({ t: 'chat', text: chatText.trim() }); setChat(c => [...c, { text: chatText.trim(), mine: true }]); setChatText(''); }}><Send size={13} /></button>
                      </div>
                      <button className="btn btn-sm btn-danger" onClick={() => { peer.reset(); setChat([]); }}><WifiOff size={13} /> Disconnect</button>
                    </>
                  )}
                  {peer.status === 'failed' && (
                    <div className="stack" style={{ gap: 8 }}>
                      <span className="chip chip-rose">{peer.error || 'Connection failed'}</span>
                      <button className="btn btn-sm" onClick={() => peer.reset()}>Try again</button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="row-between" style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
                <span className="row" style={{ gap: 6, fontWeight: 700, fontSize: 13 }}><MessageSquare size={13} /> Moves</span>
                <span className="tiny faint">{Math.ceil(moves.length / 2)} full moves</span>
              </div>
              <MoveList moves={moves} selectedPly={null} onSelect={() => {}} />
            </div>

            <div className="card card-pad">
              <div className="row" style={{ gap: 8, marginBottom: 10 }}><Sparkles size={14} className="gold" /><span style={{ fontWeight: 700, fontSize: 13 }}>Chaos mode</span>
                <button
                  className={`btn btn-sm ${chaos ? 'btn-primary' : ''}`}
                  style={{ marginLeft: 'auto', padding: '3px 10px' }}
                  onClick={() => setChaos((c) => !c)}
                >
                  {chaos ? 'On' : 'Off'}
                </button>
              </div>
              {chaos && (
                <div className="row" style={{ gap: 4 }}>
                  {(['low', 'medium', 'maximum', 'random'] as ChaosLevel[]).map((l) => (
                    <button key={l} className={`btn btn-sm ${chaosLevel === l ? 'btn-primary' : ''}`} style={{ flex: 1, padding: '4px 6px', fontSize: 10, textTransform: 'capitalize' }} onClick={() => setChaosLevel(l)}>{l}</button>
                  ))}
                </div>
              )}
              <div className="tiny faint" style={{ marginTop: 8, lineHeight: 1.5 }}>Random events rewrite the board: teleports, swaps, transformations.</div>
            </div>

            <div className="card card-pad">
              <div className="row" style={{ gap: 8, marginBottom: 10 }}><Dices size={14} className="gold" /><span style={{ fontWeight: 700, fontSize: 13 }}>Appearance</span></div>
              <div className="field" style={{ marginBottom: 8 }}>
                <span className="field-label">Piece set</span>
                <select className="input" value={settings.pieceSet} onChange={(e) => update({ pieceSet: e.target.value })}>
                  {['pieces-modern', 'pieces-classic', 'pieces-outline', 'pieces-bold', 'pieces-dotted', 'pieces-flame', 'pieces-heart', 'pieces-wood', 'pieces-cyber', 'pieces-mono', 'pieces-pixel', 'pieces-cartoon', 'pieces-fantasy', 'pieces-custom'].map((id) => (
                    <option key={id} value={id}>{id.replace('pieces-', '').replace('-', ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span className="field-label">Board</span>
                <select className="input" value={settings.boardTheme} onChange={(e) => update({ boardTheme: e.target.value })}>
                  {Object.entries(BOARD_THEMES).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {promotion && (
        <PromotionDialog
          color={promotion.color}
          pieceSet={settings.pieceSet}
          onSelect={(piece) => { applyMove(promotion.from, promotion.to, piece); setPromotion(null); }}
          onCancel={() => setPromotion(null)}
        />
      )}

      <footer style={{ borderTop: '1px solid var(--border)', padding: '14px 0', marginTop: 24 }}>
        <div className="row-between wrap" style={{ width: 'min(1200px, 100% - 24px)', margin: '0 auto', gap: 8 }}>
          <span className="tiny faint">Ultimate Chess · Offline edition · runs entirely in your browser</span>
          <span className="tiny faint">Multiplayer links two browsers directly · no server</span>
        </div>
      </footer>

      <style>{`
        @media (max-width: 900px) { #offline-layout { grid-template-columns: minmax(0,1fr) !important; } }
      `}</style>
    </div>
  );
}
