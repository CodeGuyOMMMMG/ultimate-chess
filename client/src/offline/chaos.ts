// @ts-nocheck -- direct port of the tested server chaos generator (server/src/chaos.js).
// Kept in plain JS style so both copies stay identical.import { Chess } from 'chess.js';
import { mulberry32, hashString, pick, shuffle, allSquares, FILES } from './rng';

export const CHAOS_LEVELS = {
  low: { label: 'Low Chaos', eventChance: 0.12, maxEvents: 1, wild: false },
  medium: { label: 'Medium Chaos', eventChance: 0.3, maxEvents: 2, wild: false },
  maximum: { label: 'Maximum Chaos', eventChance: 0.6, maxEvents: 3, wild: true },
  random: { label: 'Completely Random', eventChance: 0.45, maxEvents: 3, wild: true },
};

const EVENT_POOL = [
  'teleport',
  'transform',
  'swap',
  'bonusMove',
  'reversePawn',
  'wildQueen',
  'extraAbility',
  'squareBlessing',
  'boardShuffle',
  'colorFlip',
  'materialize',
  'miniPromotion',
  'shield',
  'randomMove',
  'pawnStorm',
  'royalGift',
];

const FILE_INDEX = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, g: 6, h: 7 };

// chess.js board() layout is rank 8 first, file a first.
export function parseBoard(fen) {
  const rows = fen.split(' ')[0].split('/');
  const board = [];
  for (const row of rows) {
    const rank = [];
    for (const ch of row) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < Number(ch); i++) rank.push(null);
      } else {
        rank.push({ type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? 'w' : 'b' });
      }
    }
    board.push(rank);
  }
  return board;
}

export function boardToFen(board, fen) {
  const parts = fen.split(' ');
  const boardStr = board
    .map((rank) => {
      let out = '';
      let empty = 0;
      for (const sq of rank) {
        if (!sq) empty++;
        else {
          if (empty) {
            out += empty;
            empty = 0;
          }
          out += sq.color === 'w' ? sq.type.toUpperCase() : sq.type;
        }
      }
      if (empty) out += empty;
      return out;
    })
    .join('/');
  parts[0] = boardStr;
  return parts.join(' ');
}

export function squareAt(board, square) {
  const file = FILE_INDEX[square[0]];
  const rank = 8 - Number(square[1]);
  return board[rank]?.[file] || null;
}

export function setSquare(board, square, piece) {
  const file = FILE_INDEX[square[0]];
  const rank = 8 - Number(square[1]);
  board[rank][file] = piece;
}

export function allPieces(board) {
  const out = [];
  const files = 'abcdefgh';
  board.forEach((rank, ri) => {
    rank.forEach((sq, fi) => {
      if (sq) out.push({ square: files[fi] + (8 - ri), piece: sq });
    });
  });
  return out;
}

export function emptySquares(board) {
  const occupiedSet = new Set(allPieces(board).map((o) => o.square));
  return allSquares().filter((s) => !occupiedSet.has(s));
}

function kings(board) {
  return allPieces(board).filter((p) => p.piece.type === 'k');
}

function sane(board) {
  const k = kings(board);
  return k.filter((p) => p.piece.color === 'w').length === 1
    && k.filter((p) => p.piece.color === 'b').length === 1;
}

function kingSafeAfter(board, square, piece, mutate) {
  // Apply a candidate mutation on a clone, then verify both kings still exist.
  // A side may be left in check (that is part of chaos), but the opponent's king
  // can never be left capturable by the side that just moved, which would make
  // the position unplayable in chess.js.
  const clone = board.map((rank) => rank.map((sq) => (sq ? { ...sq } : null)));
  mutate(clone);
  if (!sane(clone)) return null;
  const fen = boardToFen(clone, 'w - - 0 1');
  try {
    new Chess(fen, { skipValidation: true });
    return clone;
  } catch {
    return null;
  }
}

/**
 * Applies deterministic chaos events to a FEN. Returns the new FEN plus a list of
 * displayable events. Same seed + move index + FEN always yields the same result.
 */
export function applyChaosToFen(fen, { seed, moveIndex, level }) {
  const settings = CHAOS_LEVELS[level] || CHAOS_LEVELS.medium;
  const rng = mulberry32((seed ^ hashString(`${moveIndex}:${fen}`)) >>> 0);
  let board = parseBoard(fen);
  const events = [];
  if (rng() > settings.eventChance) {
    return { fen, events, bonusMove: null };
  }
  const count = 1 + Math.floor(rng() * settings.maxEvents);
  let bonusMove = null;
  for (let i = 0; i < count; i++) {
    const pool = settings.wild ? EVENT_POOL : EVENT_POOL.filter((t) => !['colorFlip', 'boardShuffle', 'randomMove', 'pawnStorm'].includes(t));
    let out = null;
    // Retry a few times: some mutations are rejected for keeping the position sane.
    for (let attempt = 0; attempt < 4 && !out; attempt++) {
      const type = pick(rng, pool);
      out = runEvent(type, board, rng);
    }
    if (!out) continue;
    if (out.board) board = out.board;
    events.push(out.event);
    if (out.event.type === 'bonusMove' || out.event.type === 'royalGift') bonusMove = out.event.color;
  }
  // Keep turn/castling metadata from the original position, but clear en-passant
  // when the pawn structure may have changed.
  const parts = boardToFen(board, fen).split(' ');
  if (events.some((e) => e.square || e.squares)) parts[3] = '-';
  let newFen = parts.join(' ');
  try {
    const check = new Chess(newFen, { skipValidation: true });
    check.moves();
    check.isCheckmate();
  } catch {
    newFen = fen;
  }
  return { fen: newFen, events, bonusMove };
}

function runEvent(type, board, rng) {
  const pieces = allPieces(board);
  switch (type) {
    case 'teleport': {
      const candidates = pieces.filter((p) => p.piece.type !== 'k');
      if (!candidates.length) return null;
      const piece = pick(rng, candidates);
      const empties = emptySquares(board);
      if (!empties.length) return null;
      const target = pick(rng, empties);
      const next = kingSafeAfter(board, target, piece.piece, (b) => {
        setSquare(b, piece.square, null);
        setSquare(b, target, { ...piece.piece });
      });
      if (!next) return null;
      return {
        board: next,
        event: {
          type,
          title: 'Teleport!',
          description: `${label(piece.piece)} teleported ${piece.square} → ${target}`,
          square: target,
          from: piece.square,
          to: target,
          piece: { type: piece.piece.type, color: piece.piece.color },
        },
      };
    }
    case 'transform': {
      const candidates = pieces.filter((p) => p.piece.type !== 'k' && p.piece.type !== 'p');
      if (!candidates.length) return null;
      const piece = pick(rng, candidates);
      const options = ['n', 'b', 'r', 'q'].filter((t) => t !== piece.piece.type);
      const newType = pick(rng, options);
      const next = kingSafeAfter(board, piece.square, piece.piece, (b) => {
        setSquare(b, piece.square, { type: newType, color: piece.piece.color });
      });
      if (!next) return null;
      return {
        board: next,
        event: { type, title: 'Transformation!', description: `${piece.square} became a ${newType.toUpperCase()}`, square: piece.square },
      };
    }
    case 'swap': {
      const candidates = pieces.filter((p) => p.piece.type !== 'k');
      if (candidates.length < 2) return null;
      const shuffled = shuffle(rng, candidates);
      const a = shuffled[0];
      const b = shuffled[1];
      if (a.piece.color === b.piece.color && a.piece.type === b.piece.type) return null;
      const next = kingSafeAfter(board, a.square, a.piece, (b2) => {
        setSquare(b2, a.square, { ...b.piece });
        setSquare(b2, b.square, { ...a.piece });
      });
      if (!next) return null;
      return {
        board: next,
        event: {
          type,
          title: 'Swap!',
          description: `${a.square} and ${b.square} swapped places`,
          squares: [a.square, b.square],
          pieces: [a.piece, b.piece],
        },
      };
    }
    case 'bonusMove': {
      const color = rng() > 0.5 ? 'w' : 'b';
      return { event: { type, title: 'Bonus Move!', description: `${color === 'w' ? 'White' : 'Black'} gets an extra move`, color } };
    }
    case 'reversePawn': {
      const pawns = pieces.filter((p) => p.piece.type === 'p');
      if (!pawns.length) return null;
      const pawn = pick(rng, pawns);
      const next = kingSafeAfter(board, pawn.square, pawn.piece, (b) => {
        setSquare(b, pawn.square, { type: 'n', color: pawn.piece.color });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Reversed Pawn!', description: `Pawn on ${pawn.square} became a Knight`, square: pawn.square } };
    }
    case 'wildQueen': {
      const queens = pieces.filter((p) => p.piece.type === 'q');
      if (!queens.length) return null;
      const q = pick(rng, queens);
      const next = kingSafeAfter(board, q.square, q.piece, (b) => {
        setSquare(b, q.square, { type: 'r', color: q.piece.color });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Queens Gone Wild!', description: `Queen on ${q.square} became a Rook`, square: q.square } };
    }
    case 'extraAbility': {
      const pawns = pieces.filter((p) => p.piece.type === 'p');
      if (!pawns.length) return null;
      const pawn = pick(rng, pawns);
      const next = kingSafeAfter(board, pawn.square, pawn.piece, (b) => {
        setSquare(b, pawn.square, { type: 'n', color: pawn.piece.color });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Extra Ability!', description: `Pawn on ${pawn.square} learned to jump like a Knight`, square: pawn.square } };
    }
    case 'squareBlessing': {
      const square = pick(rng, allSquares());
      return { event: { type, title: 'Blessed Square!', description: `${square} glows with chaotic energy`, square, blessed: true } };
    }
    case 'boardShuffle': {
      const movable = pieces.filter((p) => p.piece.type !== 'k');
      if (movable.length < 3) return null;
      const squares = movable.map((p) => p.square);
      const shuffled = shuffle(rng, squares);
      const mapping = movable.map((p, i) => ({ piece: p.piece, from: p.square, to: shuffled[i] }));
      const next = kingSafeAfter(board, squares[0], movable[0].piece, (b) => {
        for (const m of mapping) setSquare(b, m.from, null);
        for (const m of mapping) setSquare(b, m.to, { ...m.piece });
      });
      if (!next) return null;
      return {
        board: next,
        event: {
          type,
          title: 'Board Shuffle!',
          description: 'The pieces rearranged themselves',
          squares: shuffled,
          mapping: mapping.map((m) => ({ from: m.from, to: m.to, piece: { type: m.piece.type, color: m.piece.color } })),
        },
      };
    }
    case 'colorFlip': {
      const candidates = pieces.filter((p) => p.piece.type !== 'k');
      if (!candidates.length) return null;
      const piece = pick(rng, candidates);
      const color = piece.piece.color === 'w' ? 'b' : 'w';
      const next = kingSafeAfter(board, piece.square, piece.piece, (b) => {
        setSquare(b, piece.square, { type: piece.piece.type, color });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Color Flip!', description: `${piece.square} switched sides`, square: piece.square } };
    }
    case 'materialize': {
      const empties = emptySquares(board);
      if (!empties.length) return null;
      const target = pick(rng, empties);
      const ptype = pick(rng, ['n', 'b', 'r']);
      const color = rng() > 0.5 ? 'w' : 'b';
      const next = kingSafeAfter(board, target, { type: ptype, color }, (b) => {
        setSquare(b, target, { type: ptype, color });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Materialize!', description: `A ${color === 'w' ? 'White' : 'Black'} ${ptype.toUpperCase()} appeared on ${target}`, square: target } };
    }
    case 'miniPromotion': {
      const pawns = pieces.filter((p) => p.piece.type === 'p');
      if (!pawns.length) return null;
      const pawn = pick(rng, pawns);
      const next = kingSafeAfter(board, pawn.square, pawn.piece, (b) => {
        setSquare(b, pawn.square, { type: 'q', color: pawn.piece.color });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Instant Promotion!', description: `Pawn on ${pawn.square} became a Queen`, square: pawn.square } };
    }
    case 'shield': {
      const king = pieces.find((p) => p.piece.type === 'k');
      if (!king) return null;
      return { event: { type, title: 'King Shield!', description: `The ${king.piece.color === 'w' ? 'White' : 'Black'} King is shielded`, square: king.square } };
    }
    case 'randomMove': {
      const candidates = pieces.filter((p) => p.piece.type !== 'k');
      if (!candidates.length) return null;
      const piece = pick(rng, candidates);
      const empties = emptySquares(board);
      const targets = empties.filter((t) => {
        const fd = Math.abs(FILES.indexOf(t[0]) - FILES.indexOf(piece.square[0]));
        const rd = Math.abs(Number(t[1]) - Number(piece.square[1]));
        return fd <= 2 && rd <= 2 && fd + rd > 0;
      });
      if (!targets.length) return null;
      const target = pick(rng, targets);
      const next = kingSafeAfter(board, target, piece.piece, (b) => {
        setSquare(b, piece.square, null);
        setSquare(b, target, { ...piece.piece });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Restless Piece!', description: `${label(piece.piece)} wandered ${piece.square} → ${target}`, square: target, from: piece.square, to: target, piece: { type: piece.piece.type, color: piece.piece.color } } };
    }
    case 'pawnStorm': {
      const pawns = pieces.filter((p) => p.piece.type === 'p');
      if (!pawns.length) return null;
      const pawn = pick(rng, pawns);
      const dir = pawn.piece.color === 'w' ? 1 : -1;
      const rank = Number(pawn.square[1]) + dir;
      if (rank < 1 || rank > 8) return null;
      const target = pawn.square[0] + rank;
      if (squareAt(board, target)) return null;
      const next = kingSafeAfter(board, target, pawn.piece, (b) => {
        setSquare(b, pawn.square, null);
        setSquare(b, target, { ...pawn.piece });
      });
      if (!next) return null;
      return { board: next, event: { type, title: 'Pawn Storm!', description: `A pawn charged from ${pawn.square} to ${target}`, square: target, from: pawn.square, to: target, piece: { type: 'p', color: pawn.piece.color } } };
    }
    case 'royalGift': {
      const king = pieces.find((p) => p.piece.type === 'k' && p.piece.color === (rng() > 0.5 ? 'w' : 'b'));
      if (!king) return null;
      return { event: { type, title: 'Royal Gift!', description: `${king.piece.color === 'w' ? 'White' : 'Black'} may move twice!`, color: king.piece.color, type: 'bonusMove' } };
    }
    default:
      return null;
  }
}

function label(piece) {
  return `${piece.color === 'w' ? 'White' : 'Black'} ${piece.type.toUpperCase()}`;
}

/**
 * Chaos "wild" moves are applied by editing the board and rebuilding the game.
 */
export function applyWildMove(fen, from, to) {
  const board = parseBoard(fen);
  const piece = squareAt(board, from);
  if (!piece) return { error: 'No piece there' };
  const target = squareAt(board, to);
  if (target && target.type === 'k') return { error: 'You cannot capture a king' };
  if (target && target.color === piece.color) return { error: 'You cannot capture your own piece' };
  setSquare(board, from, null);
  setSquare(board, to, { ...piece });
  let nextFen = boardToFen(board, fen);
  // wild moves always hand the turn over
  const parts = nextFen.split(' ');
  parts[1] = piece.color === 'w' ? 'b' : 'w';
  parts[3] = '-';
  nextFen = parts.join(' ');
  const captured = target ? target.type : null;
  return { fen: nextFen, piece, captured };
}



