import { Chess } from 'chess.js';
import {
  mulberry32, hashString, pick, allSquares, opposite, materialCount,
} from './chess-utils.js';
import { applyChaosToFen, applyWildMove, parseBoard, allPieces, CHAOS_LEVELS } from './chaos.js';

export const VARIANTS = {
  classic: 'Classic Chess',
  chess960: 'Chess960',
  kingOfTheHill: 'King of the Hill',
  threeCheck: 'Three-Check',
  horde: 'Horde',
  chaos: 'Chaos Chess',
  custom: 'Custom Armies',
};

export const TIME_CONTROLS = {
  bullet: { name: 'Bullet', initial: 60, increment: 0 },
  blitz: { name: 'Blitz', initial: 180, increment: 2 },
  rapid: { name: 'Rapid', initial: 600, increment: 0 },
  unlimited: { name: 'Unlimited', initial: 0, increment: 0 },
  custom: { name: 'Custom', initial: 300, increment: 3 },
};

// Chess960 starting positions: shuffle back-rank pieces, bishops on opposite colors,
// king between rooks, using the standard N-R-K algorithm.
export function randomChess960(rng) {
  const back = new Array(8).fill(null);
  const lightSquares = [1, 3, 5, 7]; // b, d, f, h (color alternates per rank; use indexes)
  const darkSquares = [0, 2, 4, 6];
  const bishops = [[...lightSquares], [...darkSquares]];
  for (let i = 0; i < 2; i++) {
    const arr = bishops[i];
    const idx = arr[Math.floor(rng() * arr.length)];
    back[idx] = 'b';
  }
  const emptyIdx = () => back.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  let e = emptyIdx();
  back[e[Math.floor(rng() * e.length)]] = 'q';
  e = emptyIdx();
  const n1 = e.splice(Math.floor(rng() * e.length), 1)[0];
  const n2 = e[Math.floor(rng() * e.length)];
  back[n1] = 'n';
  back[n2] = 'n';
  e = emptyIdx();
  // king between rooks
  const [a, b] = e;
  const rFirst = rng() > 0.5;
  back[a] = rFirst ? 'r' : 'k';
  back[b] = rFirst ? 'k' : 'r';
  back[emptyIdx()[0]] = 'r';
  return back.join('');
}

export function chess960Fen(rng) {
  const back = randomChess960(rng);
  return `${back.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${back.toUpperCase()} w KQkq - 0 1`;
}

export const HORDE_FEN = 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1';

export function initialFen(variant, seed = 1) {
  const rng = mulberry32(seed);
  switch (variant) {
    case 'chess960':
      return chess960Fen(rng);
    case 'horde':
      return HORDE_FEN;
    default:
      return undefined; // standard start
  }
}

/**
 * A single chess match, server-authoritative. Holds the position, clocks, move list,
 * chaos state, and variant-specific counters. Serialized in full so it can be
 * persisted and replayed after a disconnect.
 */
export class Match {
  constructor(opts) {
    this.id = opts.id;
    this.variant = opts.variant || 'classic';
    this.mode = opts.mode || 'online'; // online | bot | local | analysis
    this.roomCode = opts.roomCode || null;
    this.white = opts.white || null;
    this.black = opts.black || null;
    this.spectators = new Set();
    this.timeControl = opts.timeControl || { initial: 300, increment: 3 };
    this.rated = opts.rated !== false;
    this.chaosLevel = opts.chaosLevel || 'medium';
    this.seed = opts.seed || 1;
    this.createdAt = opts.createdAt || Date.now();
    this.startedAt = null;
    this.endedAt = null;
    this.result = null;
    this.resultReason = null;
    this.winner = null;
    this.clocks = { w: this.timeControl.initial * 1000, b: this.timeControl.initial * 1000 };
    this.lastClockTick = null;
    this.drawOffer = null;
    this.rematchOffer = null;
    this.takebackPending = false;
    this.checks = { w: 0, b: 0 };
    this.bonusMove = null;
    this.events = [];
    this.moveLog = [];
    this.chat = [];
    this.messages = [];
    this.pgnHeaders = {};
    const fen = opts.fen || initialFen(this.variant, this.seed);
    this.initialFen = fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    this.game = fen ? new Chess(fen, { skipValidation: this.variant === 'horde' || this.variant === 'chaos' }) : new Chess();
    this.pendingWild = null;
    this.rngState = this.seed;
  }

  get isChaos() {
    return this.variant === 'chaos';
  }

  get activeColor() {
    return this.game.turn();
  }

  playerOf(color) {
    return color === 'w' ? this.white : this.black;
  }

  colorOf(userId) {
    if (this.white?.id === userId) return 'w';
    if (this.black?.id === userId) return 'b';
    return null;
  }

  playerIds() {
    return [this.white?.id, this.black?.id].filter(Boolean);
  }

  isPlayer(userId) {
    return this.playerIds().includes(userId);
  }

  bothPresent() {
    return !!this.white && !!this.black;
  }

  start(now = Date.now()) {
    if (this.startedAt) return;
    this.startedAt = now;
    this.lastClockTick = now;
    this.clocks = { w: this.timeControl.initial * 1000, b: this.timeControl.initial * 1000 };
  }

  isFiniteClock() {
    return this.timeControl.initial > 0;
  }

  tickClocks(now = Date.now()) {
    if (!this.startedAt || this.result || !this.isFiniteClock()) return;
    if (!this.lastClockTick) this.lastClockTick = now;
    const color = this.activeColor;
    const elapsed = now - this.lastClockTick;
    if (elapsed > 0) {
      this.clocks[color] = Math.max(0, this.clocks[color] - elapsed);
      this.lastClockTick = now;
      if (this.clocks[color] <= 0) {
        this.end({
          result: color === 'w' ? '0-1' : '1-0',
          winner: color === 'w' ? 'b' : 'w',
          reason: 'timeout',
        });
      }
    }
  }

  clockSnapshot(now = Date.now()) {
    const clocks = { ...this.clocks };
    if (this.startedAt && !this.result && this.isFiniteClock() && this.lastClockTick) {
      clocks[this.activeColor] = Math.max(0, clocks[this.activeColor] - (now - this.lastClockTick));
    }
    return clocks;
  }

  /**
   * Attempt a move. Returns { ok, move, events, error }.
   * For chaos, illegal-but-adjacent moves are allowed when "wild" mode is on.
   */
  tryMove(moveInput, byColor, now = Date.now()) {
    if (this.result) return { ok: false, error: 'Game is over' };
    if (!byColor) return { ok: false, error: 'Not a player' };
    if (this.bonusMove && this.bonusMove !== byColor) {
      return { ok: false, error: 'Opponent has a bonus move' };
    }
    if (!this.bonusMove && this.activeColor !== byColor) {
      return { ok: false, error: 'Not your turn' };
    }
    this.tickClocks(now);
    if (this.result) return { ok: false, error: 'Game is over' };

    const { from, to, promotion } = moveInput;
    let move = null;

    if (this.isChaos && this.chaosLevel !== 'low') {
      const special = this.tryChaosMove(from, to, promotion);
      if (special) {
        this.afterMove(special, byColor, now);
        return { ok: true, move: special, events: this.events.slice(-1), wild: true };
      }
    }

    try {
      move = this.game.move({ from, to, promotion: promotion || 'q' });
    } catch {
      move = null;
    }
    if (!move) {
      // Some chaos positions make chess.js throw while generating moves.
      // Rebuild from the FEN and retry once before giving up.
      try {
        this.game = new Chess(this.game.fen(), { skipValidation: true });
        move = this.game.move({ from, to, promotion: promotion || 'q' });
      } catch {
        move = null;
      }
    }
    if (!move) return { ok: false, error: 'Illegal move' };

    // Sanity: chess.js refuses moves that leave your own king in check in normal play.
    this.afterMove(move, byColor, now);
    return { ok: true, move, events: [] };
  }

  kingCounts() {
    let whiteKing = 0;
    let blackKing = 0;
    try {
      for (const row of this.game.board()) {
        for (const sq of row) {
          if (sq && sq.type === 'k') {
            if (sq.color === 'w') whiteKing++;
            else blackKing++;
          }
        }
      }
    } catch {
      return { w: 0, b: 0 };
    }
    return { w: whiteKing, b: blackKing };
  }

  kingsIntact() {
    const k = this.kingCounts();
    return k.w === 1 && k.b === 1;
  }

  // chess.js can throw on pathological chaos positions; never let that kill a game.
  safeCheck(method) {
    try {
      return !!this.game[method]();
    } catch {
      return false;
    }
  }

  legalMovesSafe() {
    try {
      return this.game.moves({ verbose: true });
    } catch {
      // Fall back to a fresh instance built from the FEN.
      try {
        this.game = new Chess(this.game.fen(), { skipValidation: true });
        return this.game.moves({ verbose: true });
      } catch {
        return [];
      }
    }
  }

  afterMove(move, byColor, now) {
    const previousTurn = byColor;
    this.bonusMove = null;
    const sanTurn = previousTurn;
    const historyEntry = {
      san: move.san,
      from: move.from,
      to: move.to,
      color: sanTurn,
      fen: this.game.fen(),
      captured: move.captured || null,
      promotion: move.promotion || null,
      flags: move.flags,
      clock: this.clockSnapshot(now),
      events: [],
      at: now,
    };
    this.moveLog.push(historyEntry);

    if (this.isFiniteClock()) {
      this.clocks[previousTurn] += this.timeControl.increment * 1000;
    }

    // Variant bookkeeping
    if (this.variant === 'kingOfTheHill') {
      const kingsInCenter = ['d4', 'd5', 'e4', 'e5'].some((sq) => {
        const p = this.game.get(sq);
        return p && p.type === 'k';
      });
      if (kingsInCenter) {
        this.end({
          result: previousTurn === 'w' ? '1-0' : '0-1',
          winner: previousTurn,
          reason: 'king-of-the-hill',
        });
        return;
      }
    }
    if (this.variant === 'threeCheck' && this.safeCheck('isCheck')) {
      this.checks[previousTurn] += 1;
      if (this.checks[previousTurn] >= 3) {
        this.end({
          result: previousTurn === 'w' ? '1-0' : '0-1',
          winner: previousTurn,
          reason: 'three-check',
        });
        return;
      }
    }

    // In chaos, a king can end up capturable. Losing your king ends the game.
    if (this.isChaos) {
      const k = this.kingCounts();
      if (k.w === 0 || k.b === 0) {
        const winner = k.w === 0 ? 'b' : 'w';
        this.end({ result: winner === 'w' ? '1-0' : '0-1', winner, reason: 'king-captured' });
        return;
      }
    }

    // Standard endings
    const intact = !this.isChaos || this.kingsIntact();
    if (intact && this.safeCheck('isCheckmate')) {
      this.end({
        result: previousTurn === 'w' ? '1-0' : '0-1',
        winner: previousTurn,
        reason: 'checkmate',
      });
      return;
    }
    if (intact && this.safeCheck('isStalemate')) {
      this.end({ result: '1/2-1/2', winner: null, reason: 'stalemate' });
      return;
    }
    if (intact && this.safeCheck('isInsufficientMaterial')) {
      this.end({ result: '1/2-1/2', winner: null, reason: 'insufficient-material' });
      return;
    }
    if (intact && this.safeCheck('isThreefoldRepetition')) {
      this.end({ result: '1/2-1/2', winner: null, reason: 'threefold-repetition' });
      return;
    }
    if (intact && this.safeCheck('isDrawByFiftyMoves')) {
      this.end({ result: '1/2-1/2', winner: null, reason: 'fifty-move-rule' });
      return;
    }

    // Chaos events run after every move and may flip the turn / grant bonuses.
    if (this.isChaos) {
      const out = applyChaosToFen(this.game.fen(), {
        seed: this.seed,
        moveIndex: this.moveLog.length,
        level: this.chaosLevel,
      });
      if (out.fen !== this.game.fen()) {
        try {
          const next = new Chess(out.fen, { skipValidation: true });
          next.moves();
          this.game = next;
        } catch {
          // keep the old position if the mutation produced something invalid
        }
      }
      historyEntry.fen = this.game.fen();
      this.events.push(...out.events.map((e) => ({ ...e, moveIndex: this.moveLog.length })));
      historyEntry.events = out.events;
      if (out.bonusMove) {
        this.bonusMove = out.bonusMove;
        try {
          this.game.setTurn(out.bonusMove);
        } catch {
          this.bonusMove = null;
        }
      }
      if (this.safeCheck('isCheckmate')) {
        this.end({ result: sanTurn === 'w' ? '1-0' : '0-1', winner: sanTurn, reason: 'checkmate' });
        return;
      }
      if (this.safeCheck('isStalemate')) {
        this.end({ result: '1/2-1/2', winner: null, reason: 'stalemate' });
        return;
      }
      // Safety net: a chaos position must never deadlock with no legal moves.
      if (this.kingsIntact() && this.legalMovesSafe().length === 0) {
        const inCheck = this.safeCheck('isCheck');
        this.end(inCheck
          ? { result: sanTurn === 'w' ? '1-0' : '0-1', winner: sanTurn, reason: 'checkmate' }
          : { result: '1/2-1/2', winner: null, reason: 'stalemate' });
        return;
      }
    }

    if (this.moveLog.length >= 600) {
      this.end({ result: '1/2-1/2', winner: null, reason: 'move-limit' });
    }
  }

  /**
   * Chaos "wild" moves: move any piece to a square that a legal move would reach OR
   * that is adjacent to the piece, and allow captures of the mover's own pieces only
   * when the level is maximum. Never allows removing a king.
   */
  tryChaosMove(from, to, promotion) {
    const piece = this.game.get(from);
    if (!piece) return null;
    if (piece.color !== this.activeColor) return null;
    const target = this.game.get(to);
    if (target && target.type === 'k') return null;
    if (target && target.color === piece.color) return null;
    const legal = this.game.moves({ square: from, verbose: true });
    const isLegal = legal.some((m) => m.to === to);
    if (isLegal) {
      try {
        return this.game.move({ from, to, promotion: promotion || 'q' });
      } catch {
        return null;
      }
    }
    const files = 'abcdefgh';
    const fd = Math.abs(files.indexOf(from[0]) - files.indexOf(to[0]));
    const rd = Math.abs(Number(from[1]) - Number(to[1]));
    const adjacent = fd <= 1 && rd <= 1 && fd + rd > 0;
    const knightish = (fd === 2 && rd === 1) || (fd === 1 && rd === 2);
    if (!adjacent && !knightish && this.chaosLevel !== 'maximum') return null;
    const out = applyWildMove(this.game.fen(), from, to);
    if (out.error) return null;
    try {
      const next = new Chess(out.fen, { skipValidation: true });
      // Refuse a wild move that exposes your own king to immediate capture.
      const ownKing = allPieces(parseBoard(out.fen)).find((p) => p.piece.type === 'k' && p.piece.color === piece.color);
      if (ownKing && next.isAttacked(ownKing.square, piece.color === 'w' ? 'b' : 'w')) return null;
      this.game = next;
    } catch {
      return null;
    }
    return {
      san: `WILD ${from}${to}`,
      from,
      to,
      color: piece.color,
      piece: piece.type,
      captured: out.captured,
      flags: 'wild',
      promotion: null,
    };
  }

  end({ result, winner, reason }) {
    if (this.result) return;
    this.result = result;
    this.winner = winner;
    this.resultReason = reason;
    this.endedAt = Date.now();
  }

  resign(color) {
    if (this.result) return false;
    this.end({
      result: color === 'w' ? '0-1' : '1-0',
      winner: opposite(color),
      reason: 'resignation',
    });
    return true;
  }

  agreeDraw() {
    if (this.result) return false;
    this.end({ result: '1/2-1/2', winner: null, reason: 'agreement' });
    return true;
  }

  abort(reason = 'aborted') {
    if (this.result) return false;
    this.end({ result: '*', winner: null, reason });
    this.startedAt = null;
    return true;
  }

  pgn() {
    const startFen = this.initialFen;
    const standardStart = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    let g;
    try {
      g = new Chess(startFen);
    } catch {
      g = new Chess();
    }
    const headers = {
      Event: 'Ultimate Chess',
      Site: 'ultimate-chess',
      Date: new Date(this.startedAt || this.createdAt).toISOString().slice(0, 10).replace(/-/g, '.'),
      White: this.white?.username || 'White',
      Black: this.black?.username || 'Black',
      Result: this.result || '*',
      Variant: VARIANTS[this.variant] || 'Chess',
      TimeControl: this.isFiniteClock() ? `${this.timeControl.initial}+${this.timeControl.increment}` : 'Unlimited',
      ...this.pgnHeaders,
    };
    if (startFen !== standardStart) {
      headers.SetUp = '1';
      headers.FEN = startFen;
    }
    if (!this.isChaos) {
      for (const entry of this.moveLog) {
        try {
          g.move(entry.san);
        } catch {
          break;
        }
      }
      for (const [k, v] of Object.entries(headers)) g.setHeader(k, String(v));
      return g.pgn();
    }
    // Chaos games are not standard chess; build a PGN-like record with comments.
    let body = '';
    this.moveLog.forEach((entry, i) => {
      const num = Math.floor(i / 2) + 1;
      const moveText = entry.events?.length
        ? `${entry.san} {${entry.events.map((e) => e.title).join('; ')}}`
        : entry.san;
      if (entry.color === 'w') body += `${num}. ${moveText} `;
      else body += `${moveText} `;
      if (i % 8 === 7) body += '\n';
    });
    const head = Object.entries(headers).map(([k, v]) => `[${k} "${v}"]`).join('\n');
    return `${head}\n\n${body.trim()} ${this.result || '*'}`;
  }

  summary() {
    return {
      id: this.id,
      roomCode: this.roomCode,
      variant: this.variant,
      mode: this.mode,
      white: this.white,
      black: this.black,
      timeControl: this.timeControl,
      chaosLevel: this.chaosLevel,
      result: this.result,
      winner: this.winner,
      resultReason: this.resultReason,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      moveCount: this.moveLog.length,
      rated: this.rated,
    };
  }

  fullState(now = Date.now()) {
    return {
      ...this.summary(),
      fen: this.game.fen(),
      turn: this.activeColor,
      clocks: this.clockSnapshot(now),
      checks: this.checks,
      bonusMove: this.bonusMove,
      moves: this.moveLog,
      events: this.events,
      chat: this.chat.slice(-100),
      drawOffer: this.drawOffer,
      rematchOffer: this.rematchOffer,
      takebackRequest: this.takebackPending || null,
      inCheck: this.safeCheck('isCheck'),
      moveNumber: this.safeValue('moveNumber', 1),
      history: this.safeValue('history', []),
      pgn: this.result ? this.pgn() : undefined,
      spectators: this.spectators.size,
      lastMove: this.moveLog.length ? { from: this.moveLog.at(-1).from, to: this.moveLog.at(-1).to } : null,
      seed: this.seed,
    };
  }

  safeValue(method, fallback) {
    try {
      return this.game[method]();
    } catch {
      return fallback;
    }
  }

  // Lightweight serialization for persistence / reconnection.
  serialize() {
    return {
      id: this.id,
      variant: this.variant,
      mode: this.mode,
      roomCode: this.roomCode,
      white: this.white,
      black: this.black,
      timeControl: this.timeControl,
      rated: this.rated,
      chaosLevel: this.chaosLevel,
      seed: this.seed,
      createdAt: this.createdAt,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      result: this.result,
      resultReason: this.resultReason,
      winner: this.winner,
      clocks: this.clocks,
      lastClockTick: this.lastClockTick,
      drawOffer: this.drawOffer,
      rematchOffer: this.rematchOffer,
      checks: this.checks,
      bonusMove: this.bonusMove,
      events: this.events,
      moveLog: this.moveLog,
      chat: this.chat,
      fen: this.game.fen(),
      rngState: this.rngState,
    };
  }

  static deserialize(data) {
    const match = new Match({
      id: data.id,
      variant: data.variant,
      mode: data.mode,
      roomCode: data.roomCode,
      white: data.white,
      black: data.black,
      timeControl: data.timeControl,
      rated: data.rated,
      chaosLevel: data.chaosLevel,
      seed: data.seed,
      createdAt: data.createdAt,
      fen: data.fen,
    });
    match.startedAt = data.startedAt;
    match.endedAt = data.endedAt;
    match.result = data.result;
    match.resultReason = data.resultReason;
    match.winner = data.winner;
    match.clocks = data.clocks;
    match.lastClockTick = data.lastClockTick;
    match.drawOffer = data.drawOffer;
    match.rematchOffer = data.rematchOffer;
    match.checks = data.checks;
    match.bonusMove = data.bonusMove;
    match.events = data.events || [];
    match.moveLog = data.moveLog || [];
    match.chat = data.chat || [];
    match.rngState = data.rngState;
    return match;
  }
}

/**
 * Weakness-aware bot move selection. Stockfish supplies candidate moves; at lower
 * ratings we deliberately pick suboptimal but legal moves with probability that
 * grows as difficulty shrinks. Personalities bias the choice.
 */
export function chooseBotMove(game, analysis, { rating, personality, rng = Math.random }) {
  let legal;
  try {
    legal = game.moves({ verbose: true });
  } catch {
    return null;
  }
  if (!legal.length) return null;
  const lines = analysis?.lines?.length ? analysis.lines : [];
  const bestMove = analysis?.bestMove;
  const candidates = [];
  const push = (uci, weight, tag) => {
    if (!uci || uci === '(none)') return;
    const m = legal.find((lm) => lm.from + lm.to + (lm.promotion || '') === uci || lm.from + lm.to === uci);
    if (!m) return;
    const existing = candidates.find((c) => c.move.from === m.from && c.move.to === m.to && c.move.promotion === m.promotion);
    if (existing) existing.weight += weight;
    else candidates.push({ move: m, weight, tags: [tag] });
  };
  push(bestMove, 10, 'best');
  lines.forEach((l, i) => push(l.pv?.[0], Math.max(1, 8 - i * 2), `line${i + 1}`));

  const blunderZone = Math.max(0, (1400 - rating) / 1400); // 1 at 0 elo, 0 at 1400
  const noisy = [];
  for (const m of legal) {
    const isCapture = !!m.captured;
    const isCheck = m.san.includes('+') || m.san.includes('#');
    let weight = 1;
    if (personality === 'aggressive') weight += isCapture ? 3 : 0.5;
    if (personality === 'defensive') weight += m.san.includes('O-O') ? 2 : 0;
    if (personality === 'tactical') weight += isCheck ? 3 : 0;
    if (personality === 'positional') weight += m.piece === 'p' ? 0.2 : 0.6;
    if (personality === 'trickster') weight += ['n', 'b'].includes(m.piece) ? 1.5 : 0.3;
    if (personality === 'random') weight = 2;
    if (personality === 'speed') weight = 1;
    noisy.push({ move: m, weight });
  }

  if (!candidates.length) {
    return weightedPick(noisy, rng).move;
  }

  const useNoise = rng() < blunderZone * 0.85;
  if (useNoise) {
    // Mix in poor moves, biased by personality.
    const pool = [...noisy];
    if (personality === 'aggressive') pool.sort((a, b) => (b.move.captured ? 1 : 0) - (a.move.captured ? 1 : 0));
    const chosen = weightedPick(pool, rng);
    return chosen.move;
  }
  const top = candidates.sort((a, b) => b.weight - a.weight);
  const pickCount = Math.max(1, Math.min(top.length, 1 + Math.floor((1 - rating / 2600) * 3)));
  const slice = top.slice(0, pickCount);
  return weightedPick(slice, rng).move;
}

function weightedPick(items, rng) {
  const total = items.reduce((sum, it) => sum + it.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

/**
 * Classifies a played move against Stockfish evaluations.
 * Inputs are in centipawns from the mover's perspective.
 */
export function classifyMove({ beforeEval, afterEval, bestEval, isBestMove, isSacrifice, isForced, mateBefore }) {
  const loss = Math.max(0, beforeEval - afterEval);
  if (mateBefore) {
    if (afterEval >= beforeEval - 20) return 'best';
    return loss > 300 ? 'mistake' : 'good';
  }
  // A sound sacrifice that keeps the evaluation is the definition of brilliant.
  if (isSacrifice && afterEval >= bestEval - 60 && loss > 30) return 'brilliant';
  // If the engine itself chose this move, trust it; consecutive evals can be noisy.
  if (isBestMove) return 'best';
  if (loss <= 20) return 'excellent';
  if (loss <= 60) return 'great';
  if (loss <= 150) return 'good';
  if (loss <= 280) return 'inaccuracy';
  if (loss <= 550) return 'mistake';
  return 'blunder';
}

export const MOVE_LABELS = {
  brilliant: { name: 'Brilliant', icon: '!!', color: '#00e5c3' },
  great: { name: 'Great', icon: '!', color: '#3fa6ff' },
  best: { name: 'Best', icon: '★', color: '#22c55e' },
  excellent: { name: 'Excellent', icon: '✓', color: '#7ddb6c' },
  good: { name: 'Good', icon: '·', color: '#a3b18a' },
  inaccuracy: { name: 'Inaccuracy', icon: '?!', color: '#eab308' },
  mistake: { name: 'Mistake', icon: '?', color: '#f97316' },
  blunder: { name: 'Blunder', icon: '??', color: '#ef4444' },
};

export function accuracyFromLosses(losses) {
  if (!losses.length) return 100;
  const total = losses.reduce((sum, l) => sum + Math.min(1000, Math.max(0, l)), 0);
  const avg = total / losses.length;
  const accuracy = 103.1668 * Math.exp(-0.04354 * (avg / 10)) - 3.1669;
  return Math.max(2, Math.min(100, accuracy));
}

export { CHAOS_LEVELS, materialCount };
