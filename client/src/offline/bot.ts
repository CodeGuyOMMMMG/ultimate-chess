// A small client-side chess engine for the offline build.
// Alpha-beta search over chess.js with material + piece-square evaluation.
import { Chess, type Move } from 'chess.js';

const VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Piece-square tables (white perspective, index 0 = a8 .. 63 = h1).
const PST: Record<string, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

function evaluate(game: Chess): number {
  if (game.isCheckmate()) return game.turn() === 'w' ? -99999 : 99999;
  if (game.isDraw() || game.isStalemate()) return 0;
  let score = 0;
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = board[r][f];
      if (!sq) continue;
      const idx = r * 8 + f;
      const pst = PST[sq.type]?.[sq.color === 'w' ? idx : (7 - r) * 8 + f] ?? 0;
      const value = VALUES[sq.type] + pst;
      score += sq.color === 'w' ? value : -value;
    }
  }
  // Tiny mobility bonus.
  const mobility = (game.moves() as string[]).length;
  score += game.turn() === 'w' ? mobility * 2 : -mobility * 2;
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const score = (m: Move) => (m.captured ? VALUES[m.captured] : 0) + (m.promotion ? 800 : 0) + (m.san.includes('#') ? 5000 : m.san.includes('+') ? 50 : 0);
    return score(b) - score(a);
  });
}

function search(game: Chess, depth: number, alpha: number, beta: number, maximizing: boolean): number {
  if (depth === 0) return evaluate(game);
  let moves: Move[];
  try {
    moves = orderMoves(game.moves({ verbose: true }) as Move[]);
  } catch {
    return evaluate(game);
  }
  if (!moves.length) return evaluate(game);
  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      game.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
      best = Math.max(best, search(game, depth - 1, alpha, beta, false));
      game.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    game.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
    best = Math.min(best, search(game, depth - 1, alpha, beta, true));
    game.undo();
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

/**
 * Picks a move for the side to move. difficulty 1..4 -> depth 1..4 with a little
 * randomness at the lower levels so easy bots feel human.
 */
export function pickBotMove(fen: string, difficulty: number): { from: string; to: string; promotion?: string } | null {
  let game: Chess;
  try {
    game = new Chess(fen, { skipValidation: true });
    const moves = game.moves({ verbose: true }) as Move[];
    if (!moves.length) return null;
    const depth = Math.max(1, Math.min(4, difficulty + 1));
    const maximizing = game.turn() === 'w';
    const scored = moves.map((m) => {
      game.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
      const value = search(game, depth - 1, -Infinity, Infinity, !maximizing);
      game.undo();
      return { m, value };
    });
    scored.sort((a, b) => (maximizing ? b.value - a.value : a.value - b.value));
    const slack = difficulty <= 1 ? 150 : difficulty === 2 ? 60 : difficulty === 3 ? 20 : 0;
    const pool = scored.filter((s) => Math.abs(s.value - scored[0].value) <= slack || s === scored[0]);
    const choice = pool[Math.floor(Math.random() * pool.length)];
    return { from: choice.m.from, to: choice.m.to, promotion: choice.m.promotion };
  } catch {
    return null;
  }
}
