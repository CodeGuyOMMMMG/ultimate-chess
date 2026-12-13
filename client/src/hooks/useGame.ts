import { useEffect, useRef, useState, useCallback } from 'react';
import type { GameState, ChatMessage, MoveEvent } from '../types';
import { getSocket } from '../lib/api';
import { sound } from '../lib/sound';
import { useSettings } from '../stores/settings';

interface GameSocketEvents {
  onState?: (state: GameState) => void;
  onEnded?: (payload: { game: GameState; reason: string; updates: unknown[] }) => void;
  onChat?: (msg: ChatMessage) => void;
  onEvent?: (event: MoveEvent) => void;
  onPresence?: (payload: { userId: string; color: string | null; online: boolean }) => void;
  onDrawOffer?: (payload: { color: string }) => void;
  onDrawDeclined?: (payload: { color: string }) => void;
  onRematchOffer?: (payload: { color: string }) => void;
  onRematchStarted?: (payload: { game: GameState }) => void;
  onTakebackRequest?: (payload: { color: string }) => void;
  onTakebackDeclined?: (payload: { color: string }) => void;
}

/**
 * Subscribes a component to a specific game over the shared socket and exposes
 * server-authoritative actions. Every action is validated by the server.
 */
export function useGameSocket(gameId: string | null, events: GameSocketEvents = {}) {
  const [state, setState] = useState<GameState | null>(null);
  const [ended, setEnded] = useState<{ game: GameState; reason: string; updates: { userId: string; ratingChange?: number; xpGain?: number; coinGain?: number; unlocked?: { name: string }[] }[] } | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [moveEvents, setMoveEvents] = useState<MoveEvent[]>([]);
  const [presence, setPresence] = useState<Record<string, boolean>>({});
  const [drawOffer, setDrawOffer] = useState<string | null>(null);
  const [rematchOffer, setRematchOffer] = useState<string | null>(null);
  const [takebackRequest, setTakebackRequest] = useState<string | null>(null);
  const [pendingError, setPendingError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [quality, setQuality] = useState<{ label: string; san: string; color: string; explanation: string } | null>(null);
  const [lastLocalMove, setLastLocalMove] = useState<{ from: string; to: string } | null>(null);
  const { settings } = useSettings();
  const eventsRef = useRef(events);
  eventsRef.current = events;
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = state;

  useEffect(() => {
    if (!gameId) return;
    const socket = getSocket();
    const onState = (next: GameState) => {      if (next.id !== gameId) return;
      setState((prev) => {
        if (prev && next.moves.length > prev.moves.length) {
          const last = next.moves[next.moves.length - 1];
          setLastLocalMove({ from: last.from, to: last.to });
          const newEvents: MoveEvent[] = next.moves.slice(prev.moves.length).flatMap((m) => m.events || []).map((ev, i) => ({
            ...ev,
            _uid: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`,
          }));
          if (newEvents.length) {
            setMoveEvents((e) => [...e, ...newEvents]);
            sound.play('chaos');
            setTimeout(() => setMoveEvents((e) => e.filter((ev) => !newEvents.includes(ev))), 5000);
          }
          if (last.flags === 'k' || last.flags === 'q') sound.play('castle');
          else if (last.captured) sound.play('capture');
          else if (last.promotion) sound.play('promotion');
          else sound.play('move');
          const fen = next.fen;
          const turnInCheck = fen.split(' ')[1] === (last.color === 'w' ? 'b' : 'w');
          void turnInCheck;
          if (next.inCheck && !next.result) setTimeout(() => sound.play('check'), 120);
          if (next.result && next.result !== '*') {
            const humanResult = next.winner == null ? 'draw' : 'decided';
            if (humanResult === 'draw') sound.play('draw');
          }
        } else if (prev && next.result && !prev.result) {
          if (next.winner == null) sound.play('draw');
          else sound.play(next.resultReason === 'checkmate' ? 'checkmate' : 'win');
        }
        return next;
      });
      setChat(next.chat || []);
      setDrawOffer(next.drawOffer);
      setRematchOffer(next.rematchOffer);
      setMoveEvents((e) => e);
      if (settings.animations === false) document.body.classList.add('no-anim');
    };
    const onEnded = (payload: { game: GameState; reason: string; updates: unknown[] }) => {
      if (payload.game.id !== gameId) return;
      setEnded(payload as never);
      setState(payload.game);
      eventsRef.current.onEnded?.(payload);
    };
    const onChat = (msg: ChatMessage) => {
      setChat((c) => [...c, msg]);
      if (msg.system) sound.play('notification');
      eventsRef.current.onChat?.(msg);
    };
    const onPresence = (payload: { userId: string; color: string | null; online: boolean }) => {
      setPresence((p) => ({ ...p, [payload.userId]: payload.online }));
      eventsRef.current.onPresence?.(payload);
    };
    const onDrawOffer = (payload: { color: string }) => { setDrawOffer(payload.color); eventsRef.current.onDrawOffer?.(payload); sound.play('notification'); };
    const onDrawDeclined = (payload: { color: string }) => { setDrawOffer(null); eventsRef.current.onDrawDeclined?.(payload); };
    const onRematchOffer = (payload: { color: string }) => { setRematchOffer(payload.color); eventsRef.current.onRematchOffer?.(payload); sound.play('notification'); };
    const onRematchStarted = (payload: { game: GameState }) => eventsRef.current.onRematchStarted?.(payload);
    const onTakebackRequest = (payload: { color: string }) => { setTakebackRequest(payload.color); eventsRef.current.onTakebackRequest?.(payload); sound.play('notification'); };
    const onTakebackDeclined = () => setTakebackRequest(null);
    const onQuality = (payload: { label: string; san: string; color: string; explanation: string; loss: number }) => {
      setQuality(payload);
      if (payload.label === 'brilliant') sound.play('brilliant');
      else if (payload.label === 'blunder') sound.play('blunder');
      setTimeout(() => setQuality((q) => (q === payload ? null : q)), payload.label === 'brilliant' ? 6000 : 3500);
    };

    socket.on('game:state', onState);
    // Rejoin the game after an automatic reconnect.
    const onReconnect = () => {
      socket.emit('game:join', { matchId: gameId }, (res: { ok: boolean; game?: GameState }) => {
        if (res?.ok && res.game) setState(res.game);
      });
    };
    socket.on('connect', onReconnect);
    socket.on('game:ended', onEnded);
    socket.on('chat:message', onChat);
    socket.on('presence:update', onPresence);
    socket.on('game:draw-offer', onDrawOffer);
    socket.on('game:draw-declined', onDrawDeclined);
    socket.on('game:rematch-offer', onRematchOffer);
    socket.on('game:rematch-started', onRematchStarted);
    socket.on('game:takeback-request', onTakebackRequest);
    socket.on('game:takeback-declined', onTakebackDeclined);
    socket.on('game:move-quality', onQuality);
    socket.on('game:state-request', onState);

    socket.emit('game:join', { matchId: gameId }, (res: { ok: boolean; role?: string; game?: GameState; error?: string }) => {
      if (res?.ok && res.game) {
        setState(res.game);
        setChat(res.game.chat || []);
      } else {
        setLoadError(res?.error || 'Game not found');
      }
    });

    return () => {
      socket.off('connect', onReconnect);
      socket.off('game:state', onState);
      socket.off('game:ended', onEnded);
      socket.off('chat:message', onChat);
      socket.off('presence:update', onPresence);
      socket.off('game:draw-offer', onDrawOffer);
      socket.off('game:draw-declined', onDrawDeclined);
      socket.off('game:rematch-offer', onRematchOffer);
      socket.off('game:rematch-started', onRematchStarted);
      socket.off('game:takeback-request', onTakebackRequest);
      socket.off('game:takeback-declined', onTakebackDeclined);
      socket.off('game:move-quality', onQuality);
      socket.off('game:state-request', onState);
    };
  }, [gameId]);

  const emitWithAck = useCallback(<T,>(event: string, payload: Record<string, unknown> = {}): Promise<T> => {
    const socket = getSocket();
    return new Promise((resolve) => {
      socket.timeout(8000).emit(event, { ...payload, matchId: gameId }, (err: Error | null, res: T) => {
        if (err) {
          setPendingError('Server did not respond. Check your connection.');
          setTimeout(() => setPendingError(null), 3000);
          resolve({ ok: false } as T);
          return;
        }
        const maybeError = res as { ok?: boolean; error?: string };
        if (maybeError && maybeError.ok === false && maybeError.error) {
          setPendingError(maybeError.error);
          sound.play('illegal');
          setTimeout(() => setPendingError(null), 2500);
        }
        resolve(res);
      });
    });
  }, [gameId]);

  const makeMove = useCallback(async (move: { from: string; to: string; promotion?: string }) => {
    return emitWithAck<{ ok: boolean; error?: string }>('game:move', { move });
  }, [emitWithAck]);

  const actions = {
    makeMove,
    offerDraw: () => emitWithAck('game:draw-offer'),
    respondDraw: (accept: boolean) => emitWithAck('game:draw-response', { accept }),
    resign: () => emitWithAck('game:resign'),
    requestTakeback: () => emitWithAck('game:takeback-request'),
    respondTakeback: (accept: boolean) => emitWithAck('game:takeback-response', { accept }),
    offerRematch: () => emitWithAck('game:rematch'),
    acceptRematch: () => emitWithAck('game:rematch-accept'),
    sendChat: (text: string) => emitWithAck('chat:send', { text }),
    hint: () => emitWithAck<{ ok: boolean; hint?: { bestMove: string; pv: string[]; score: number } }>('bot:hint'),
    syncClock: () => emitWithAck<{ ok: boolean; clocks?: { w: number; b: number }; active?: string }>('game:clock'),
  };

  return { state, setState, ended, chat, moveEvents, presence, drawOffer, rematchOffer, takebackRequest, pendingError, loadError, quality, actions, lastLocalMove };
}

export function useTickingClocks(clocks: { w: number; b: number } | undefined, turn: 'w' | 'b' | undefined, running: boolean) {
  const [display, setDisplay] = useState<{ w: number; b: number }>({ w: 0, b: 0 });
  const lastRef = useRef<{ clocks: { w: number; b: number }; turn: 'w' | 'b'; at: number } | null>(null);

  useEffect(() => {
    if (!clocks) return;
    lastRef.current = { clocks, turn: turn || 'w', at: performance.now() };
    setDisplay(clocks);
    if (!running) return;
    const interval = setInterval(() => {
      const last = lastRef.current;
      if (!last) return;
      const elapsed = performance.now() - last.at;
      const next = { ...last.clocks };
      next[last.turn] = Math.max(0, next[last.turn] - elapsed);
      setDisplay(next);
    }, 100);
    return () => clearInterval(interval);
  }, [clocks?.w, clocks?.b, turn, running]);

  return display;
}
