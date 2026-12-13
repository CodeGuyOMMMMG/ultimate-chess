import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Chess } from 'chess.js';
import {
  ArrowLeftRight, Copy, Download, Flag, Handshake, Lightbulb, MessageSquare, RotateCcw, Send,
  Settings2, Eye, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Sparkles, Clock, WifiOff,
} from 'lucide-react';
import { useGameSocket, useTickingClocks } from '../hooks/useGame';
import { useApp } from '../stores/app';
import { useSettings } from '../stores/settings';
import { useDialog } from '../stores/dialog';
import { ChessBoard, findKingSquare } from '../components/ChessBoard';
import { BOARD_THEMES } from '../components/PieceSvg';
import { formatClock, formatTimeControl, resultLabel, reasonLabel } from '../lib/chess';
import { VARIANT_NAMES } from '../lib/format';
import { sound } from '../lib/sound';
import type { GameState } from '../types';
import { PlayerCard } from '../components/PlayerCard';
import { PromotionDialog } from '../components/PromotionDialog';
import { MoveList } from '../components/MoveList';
import { ChatPanel } from '../components/ChatPanel';
import { GameOverModal } from '../components/GameOverModal';
import { ChaosOverlay } from '../components/ChaosOverlay';
import { ChaosBoardEffects } from '../components/ChaosBoardEffects';

export function GamePage() {
  const { id } = useParams<{ id: string }>();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useApp();
  const { settings } = useSettings();
  const boardTheme = settings.boardTheme;
  const theme = BOARD_THEMES[boardTheme] || BOARD_THEMES['board-dark'];

  const [promotion, setPromotion] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [hiddenSquares, setHiddenSquares] = useState<Set<string>>(new Set());
  const [showChat, setShowChat] = useState(true);
  const [showMoves, setShowMoves] = useState(true);
  const [flipped, setFlipped] = useState(search.get('flip') === '1');
  const [showSettings, setShowSettings] = useState(false);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [hintBusy, setHintBusy] = useState(false);

  const game = useGameSocket(id || null, {
    onRematchStarted: ({ game: next }) => {
      navigate(`/game/${next.id}`);
    },
  });
  const state = game.state;

  const myColor = useMemo(() => {
    if (!state || !user) return null;
    if (state.white?.id === user.id) return 'w';
    if (state.black?.id === user.id) return 'b';
    return null;
  }, [state, user]);

  const isSpectator = !!state && !!user && !myColor && !state.white?.isBot && !state.black?.isBot;
  const orientation = flipped ? (myColor === 'w' ? 'b' : myColor === 'b' ? 'w' : 'b') : (myColor || 'w');

  const clocks = useTickingClocks(
    state?.clocks,
    state?.turn,
    !!state && !!state.startedAt && !state.result && (state.timeControl.initial > 0)
  );

  const reviewedFen = useMemo(() => {
    if (!state) return undefined;
    if (viewPly == null) return state.fen;
    if (viewPly === 0) {
      try {
        const g = new Chess();
        const first = state.moves[0]?.fen;
        if (first) {
          // Derive starting position by undoing all moves from the final position.
          const replay = new Chess();
          for (let i = 0; i < Math.min(viewPly, state.moves.length); i++) {
            const m = state.moves[i];
            if (m.san.startsWith('WILD')) break;
            try { replay.move(m.san); } catch { break; }
          }
          return replay.fen();
        }
        return g.fen();
      } catch {
        return state.fen;
      }
    }
    return state.moves[viewPly - 1]?.fen || state.fen;
  }, [state, viewPly]);

  const reviewing = viewPly != null;

  const gameActive = !!state && !!state.startedAt && !state.result;

  // Warn before closing/refreshing the tab in the middle of a game.
  useEffect(() => {
    if (!gameActive) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [gameActive]);

  const confirmAndGoBack = async () => {
    if (gameActive) {
      const ok = await useDialog.getState().ask(
        'Leave this game? It stays on the server and you can come back with the Resume game button.',
        { confirmLabel: 'Leave game', cancelLabel: 'Keep playing' }
      );
      if (!ok) return;
    }
    navigate(-1);
  };

  const interactive = !reviewing && !!state && !state.result && !!myColor && state.turn === myColor && !!state.startedAt;

  // Premoves: queue a move while it is the opponent's turn, then try it as soon as
  // the turn returns. The server still validates it, so an illegal premove is discarded.
  useEffect(() => {
    if (!premove || !state || !myColor || state.turn !== myColor || state.result || reviewing) return;
    const queued = premove;
    setPremove(null);
    void game.actions.makeMove(queued).then((res) => {
      if (res && res.ok === false) useApp.getState().showToast('Premove was illegal and was discarded', 'info');
    });
  }, [state?.turn, premove, myColor, reviewing]);

  useEffect(() => {
    if (state?.lastMove) setHint(null);
  }, [state?.lastMove?.from, state?.lastMove?.to]);
  const disabledReason = !state ? null
    : state.result ? null
    : !myColor ? (isSpectator ? null : 'Waiting for players…')
    : !state.startedAt ? 'Waiting for opponent…'
    : state.turn !== myColor ? null
    : null;

  const lastMove = reviewing
    ? (viewPly && state?.moves[viewPly - 1] ? { from: state.moves[viewPly - 1].from, to: state.moves[viewPly - 1].to } : null)
    : state?.lastMove;

  const checkSquare = useMemo(() => {
    if (!state || !reviewedFen) return null;
    try {
      const g = new Chess(reviewedFen, { skipValidation: true });
      if (g.isCheck()) return findKingSquare(reviewedFen, g.turn());
    } catch {
      return null;
    }
    return null;
  }, [reviewedFen, state]);

  const onMove = async (move: { from: string; to: string; promotion?: string }) => {
    if (!interactive) return;
    await game.actions.makeMove(move);
  };

  useEffect(() => {
    if (game.ended?.game && game.ended.updates) {
      const mine = game.ended.updates.find((u) => u.userId === user?.id);
      if (mine?.unlocked?.length) {
        sound.play('achievement');
        for (const a of mine.unlocked) useApp.getState().showToast(`Achievement unlocked: ${a.name}`, 'reward');
      }
    }
  }, [game.ended]);

  useEffect(() => {
    if (state?.result && state?.result !== '*' && !game.ended) {
      if (state.winner == null) sound.play('draw');
      else sound.play(state.resultReason === 'checkmate' ? 'checkmate' : 'win');
    }
  }, [state?.result]);

  if (!state) {
    return (
      <div className="page" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        {game.loadError ? (
          <div className="card card-pad center" style={{ maxWidth: 400 }}>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>Game not available</h2>
            <p className="muted small" style={{ marginBottom: 14 }}>{game.loadError}. Games expire when the server restarts or after they finish.</p>
            <button className="btn btn-primary" onClick={() => navigate('/play')}>Start a new game</button>
          </div>
        ) : (
          <div className="stack" style={{ alignItems: 'center', gap: 14 }}>
            <div className="spinner" />
            <div className="muted">Loading game…</div>
          </div>
        )}
      </div>
    );
  }

  const whitePlayer = state.white;
  const blackPlayer = state.black;
  const topPlayer = orientation === 'w' ? blackPlayer : whitePlayer;
  const bottomPlayer = orientation === 'w' ? whitePlayer : blackPlayer;
  const topColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor = orientation === 'w' ? 'w' : 'b';
  const topClock = clocks[topColor];
  const bottomClock = clocks[bottomColor];
  const lowClock = (color: 'w' | 'b') => state.timeControl.initial > 0 && clocks[color] < 20000;
  const isTurn = (color: 'w' | 'b') => state.turn === color && !state.result;
  const topPresence = topPlayer ? game.presence[topPlayer.id] : undefined;

  const inCheckNow = checkSquare && !reviewing;

  return (
    <div className="page page-wide" style={{ paddingTop: 18 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 20, alignItems: 'start' }} id="game-layout">
        <div style={{ minWidth: 0 }}>
          <div className="row-between" style={{ marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-ghost btn-sm" onClick={confirmAndGoBack}><ChevronLeft size={15} /> Back</button>
              <span className="chip chip-violet">{VARIANT_NAMES[state.variant] || state.variant}</span>
              <span className="chip">{formatTimeControl(state.timeControl)}</span>
              {state.rated ? <span className="chip chip-gold">Rated</span> : <span className="chip">Casual</span>}
              {state.roomCode && (
                <button
                  className="chip"
                  title="Copy room code"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    navigator.clipboard?.writeText(state.roomCode || '');
                    useApp.getState().showToast(`Room code ${state.roomCode} copied`, 'success');
                  }}
                >
                  Room {state.roomCode} <Copy size={11} />
                </button>
              )}
              {state.variant === 'chaos' && <span className="chip chip-rose"><Sparkles size={11} /> {state.chaosLevel}</span>}
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn btn-ghost btn-icon" title="Flip board" onClick={() => { setFlipped((f) => !f); sound.play('click'); }}>
                <ArrowLeftRight size={16} />
              </button>
              <button className="btn btn-ghost btn-icon" title="Board settings" onClick={() => setShowSettings((s) => !s)}>
                <Settings2 size={16} />
              </button>
            </div>
          </div>

          {showSettings && (
            <div className="card card-pad" style={{ marginBottom: 10, fontSize: 13 }}>
              <div className="row wrap" style={{ gap: 16 }}>
                <label className="row" style={{ gap: 6 }}><input type="checkbox" defaultChecked={settings.showLegalMoves} onChange={(e) => useSettings.getState().update({ showLegalMoves: e.target.checked })} /> Legal move dots</label>
                <label className="row" style={{ gap: 6 }}><input type="checkbox" defaultChecked={settings.showCoordinates} onChange={(e) => useSettings.getState().update({ showCoordinates: e.target.checked })} /> Coordinates</label>
                <label className="row" style={{ gap: 6 }}><input type="checkbox" defaultChecked={settings.animations} onChange={(e) => useSettings.getState().update({ animations: e.target.checked })} /> Animations</label>
                <label className="row" style={{ gap: 6 }}><input type="checkbox" defaultChecked={settings.autoQueen} onChange={(e) => useSettings.getState().update({ autoQueen: e.target.checked })} /> Auto-queen</label>
              </div>
            </div>
          )}

          <PlayerCard
            player={topPlayer}
            color={topColor}
            clock={topClock}
            active={isTurn(topColor)}
            inCheck={!!inCheckNow && state.turn === topColor}
            online={topPresence}
            bot={topPlayer?.isBot}
            thinking={!!topPlayer?.isBot && isTurn(topColor)}
            timeControl={state.timeControl}
            lowTime={lowClock(topColor)}
          />

          <div style={{ margin: '8px 0', position: 'relative', maxWidth: `${settings.boardSize}%`, alignSelf: 'center', width: '100%' }}>
            <ChessBoard
              fen={reviewedFen || state.fen}
              orientation={orientation}
              onMove={onMove}
              interactive={interactive && !promotion}
              legalMoves={settings.showLegalMoves}
              lastMove={lastMove}
              checkSquare={checkSquare}
              theme={theme}
              pieceSet={settings.pieceSet}
              showCoordinates={settings.showCoordinates}
              animations={settings.animations}
              animationSpeed={settings.animationSpeed}
              premoveColor={!reviewing && !state.result && myColor && state.startedAt && state.turn !== myColor ? myColor : null}
              onPremove={(m) => setPremove(m)}
              premove={premove}
              hintMove={hint}
              hiddenSquares={hiddenSquares}
              onPromotionRequired={(data) => {
                if (settings.autoQueen) onMove({ from: data.from, to: data.to, promotion: 'q' });
                else setPromotion(data);
              }}
              disabledReason={disabledReason}
            />
            <ChaosOverlay events={game.moveEvents} />
            <ChaosBoardEffects
              events={game.moveEvents}
              orientation={orientation}
              pieceSet={settings.pieceSet}
              onHiddenChange={setHiddenSquares}
            />
            {game.quality && game.quality.label === 'brilliant' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: 16,
                  boxShadow: 'inset 0 0 60px rgba(0,229,195,0.55), 0 0 40px rgba(0,229,195,0.35)',
                  display: 'grid', placeItems: 'center',
                }}
              >
                <motion.div
                  initial={{ y: 12 }}
                  animate={{ y: 0 }}
                  style={{ padding: '14px 30px', borderRadius: 18, background: 'linear-gradient(135deg, rgba(0,80,70,0.95), rgba(2,6,16,0.95))', border: '1px solid #00e5c3', textAlign: 'center', boxShadow: '0 10px 40px rgba(0,229,195,0.35)' }}
                >
                  <div style={{ fontSize: 30, fontWeight: 900, fontFamily: 'var(--font-display)', color: '#00e5c3', letterSpacing: '0.06em' }}>BRILLIANT!</div>
                  <div className="tiny" style={{ color: '#a7f3d0', marginTop: 2 }}>{game.quality.san} {game.quality.explanation}</div>
                </motion.div>
              </motion.div>
            )}
          </div>

          <PlayerCard
            player={bottomPlayer}
            color={bottomColor}
            clock={bottomClock}
            active={isTurn(bottomColor)}
            inCheck={!!inCheckNow && state.turn === bottomColor}
            online={bottomPlayer ? game.presence[bottomPlayer.id] : undefined}
            bot={bottomPlayer?.isBot}
            thinking={!!bottomPlayer?.isBot && isTurn(bottomColor)}
            timeControl={state.timeControl}
            lowTime={lowClock(bottomColor)}
          />

          <div className="row wrap" style={{ marginTop: 12, gap: 8 }}>
            {!state.result && (
              <>
                <button className="btn btn-sm" onClick={() => game.actions.offerDraw()} disabled={!myColor || !!state.drawOffer}>
                  <Handshake size={14} /> {state.drawOffer ? (state.drawOffer === myColor ? 'Draw offered' : 'Accept draw?') : 'Offer draw'}
                </button>
                {state.drawOffer && state.drawOffer !== myColor && (
                  <>
                    <button className="btn btn-sm btn-primary" onClick={() => game.actions.respondDraw(true)}>Accept</button>
                    <button className="btn btn-sm" onClick={() => game.actions.respondDraw(false)}>Decline</button>
                  </>
                )}
                <button className="btn btn-sm btn-danger" onClick={() => game.actions.resign()} disabled={!myColor}>
                  <Flag size={14} /> Resign
                </button>
                {!state.rated && state.mode === 'online' && (
                  <button className="btn btn-sm" onClick={() => game.actions.requestTakeback()} disabled={!myColor}>
                    <RotateCcw size={14} /> Takeback
                  </button>
                )}
                {state.mode === 'bot' && myColor && (
                  <button
                    className="btn btn-sm"
                    disabled={hintBusy || !interactive}
                    onClick={async () => {
                      setHintBusy(true);
                      const res = await game.actions.hint();
                      setHintBusy(false);
                      if (res?.ok && res.hint?.bestMove) {
                        const uci = res.hint.bestMove;
                        setHint({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
                        setTimeout(() => setHint(null), 6000);
                      }
                    }}
                  >
                    {hintBusy ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <Lightbulb size={14} />} Hint
                  </button>
                )}
                {state.takebackRequest && state.takebackRequest !== myColor && (
                  <>
                    <button className="btn btn-sm btn-primary" onClick={() => game.actions.respondTakeback(true)}>Accept takeback</button>
                    <button className="btn btn-sm" onClick={() => game.actions.respondTakeback(false)}>Decline</button>
                  </>
                )}
              </>
            )}
            {state.result && (
              <button className="btn btn-sm btn-primary" onClick={() => game.actions.offerRematch()} disabled={!!state.rematchOffer}>
                <RotateCcw size={14} /> {state.rematchOffer ? 'Rematch offered' : 'Rematch'}
              </button>
            )}
            {state.result && state.rematchOffer && state.rematchOffer !== myColor && (
              <button className="btn btn-sm btn-gold" onClick={() => game.actions.acceptRematch()}>Accept rematch</button>
            )}
            <button className="btn btn-sm" onClick={() => {
              const pgn = state.pgn || '';
              navigator.clipboard?.writeText(pgn);
              useApp.getState().showToast('PGN copied to clipboard', 'success');
            }} disabled={!state.moves.length}>
              <Copy size={14} /> Copy PGN
            </button>
            <button className="btn btn-sm" onClick={() => {
              const pgn = state.pgn || '';
              const blob = new Blob([pgn], { type: 'application/x-chess-pgn' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `ultimate-chess-${state.id.slice(0, 8)}.pgn`;
              a.click();
              URL.revokeObjectURL(a.href);
            }} disabled={!state.moves.length}>
              <Download size={14} /> Export
            </button>
            {state.result && (
              <button className="btn btn-sm btn-gold" onClick={() => navigate(`/analysis/${state.id}`)}>
                <Lightbulb size={14} /> Analyze game
              </button>
            )}
            {game.pendingError && <span className="chip chip-rose">{game.pendingError}</span>}
          </div>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="row-between" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowMoves((s) => !s)} style={{ gap: 6 }}>
                <ChevronRight size={14} style={{ transform: showMoves ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }} /> Moves
              </button>
              <div className="row" style={{ gap: 4 }}>
                <button className="btn btn-ghost btn-icon" onClick={() => setViewPly(0)} title="Start"><ChevronsLeft size={14} /></button>
                <button className="btn btn-ghost btn-icon" onClick={() => setViewPly(Math.max(0, (viewPly ?? state.moves.length) - 1))} title="Previous"><ChevronLeft size={14} /></button>
                <button className="btn btn-ghost btn-icon" onClick={() => {
                  const next = (viewPly ?? state.moves.length - 1) + 1;
                  setViewPly(next >= state.moves.length ? null : next);
                }} title="Next"><ChevronRight size={14} /></button>
                <button className="btn btn-ghost btn-icon" onClick={() => setViewPly(null)} title="Live"><ChevronsRight size={14} /></button>
              </div>
            </div>
            <AnimatePresence initial={false}>
              {showMoves && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} style={{ overflow: 'hidden' }}>
                  <MoveList
                    moves={state.moves}
                    selectedPly={viewPly}
                    onSelect={(ply) => setViewPly(ply === state.moves.length ? null : ply)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="card" style={{ overflow: 'hidden' }}>
            <button className="row-between" style={{ width: '100%', padding: '12px 14px', background: 'none', border: 'none', borderBottom: showChat ? '1px solid var(--border)' : 'none', cursor: 'pointer', color: 'inherit' }} onClick={() => setShowChat((s) => !s)}>
              <span className="row" style={{ gap: 6, fontWeight: 700, fontSize: 14 }}><MessageSquare size={15} /> Chat</span>
              <ChevronRight size={14} style={{ transform: showChat ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }} />
            </button>
            {showChat && (
              <ChatPanel messages={state.chat} onSend={(text) => game.actions.sendChat(text)} canSend={!!user} />
            )}
          </div>

          <div className="card card-pad">
            <div className="row-between" style={{ marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 14 }}>Game info</span>
              <Eye size={14} className="faint" />
            </div>
            <div className="stack tiny" style={{ gap: 6, color: 'var(--muted)' }}>
              <div className="row-between"><span>Variant</span><span>{VARIANT_NAMES[state.variant] || state.variant}</span></div>
              <div className="row-between"><span>Time control</span><span>{formatTimeControl(state.timeControl)}</span></div>
              {state.variant === 'chaos' && <div className="row-between"><span>Chaos level</span><span style={{ textTransform: 'capitalize' }}>{state.chaosLevel}</span></div>}
              <div className="row-between"><span>Moves</span><span>{Math.ceil(state.moves.length / 2)}</span></div>
              <div className="row-between"><span>Spectators</span><span>{state.spectators}</span></div>
              {state.result && <div className="row-between"><span>Result</span><span className="gold">{resultLabel(state.result, state.winner)} {reasonLabel(state.resultReason)}</span></div>}
            </div>
          </div>
        </div>
      </div>

      {promotion && (
        <PromotionDialog
          color={promotion.color}
          pieceSet={settings.pieceSet}
          onSelect={(piece) => {
            onMove({ from: promotion.from, to: promotion.to, promotion: piece });
            setPromotion(null);
          }}
          onCancel={() => setPromotion(null)}
        />
      )}

      {state.result && state.result !== '*' && (
        <GameOverModal
          state={state}
          myColor={myColor}
          updates={game.ended?.updates}
          onRematch={() => game.actions.offerRematch()}
          onAcceptRematch={() => game.actions.acceptRematch()}
          rematchOffer={(game.rematchOffer as 'w' | 'b' | null) || state.rematchOffer}
          onNewGame={() => navigate('/play')}
          onAnalyze={() => navigate(`/analysis/${state.id}`)}
          onClose={() => setViewPly(state.moves.length)}
          closed={reviewing}
        />
      )}

      <style>{`
        @media (max-width: 980px) {
          #game-layout { grid-template-columns: minmax(0, 1fr) !important; }
        }
      `}</style>
    </div>
  );
}
