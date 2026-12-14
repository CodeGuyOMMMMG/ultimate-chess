import { Chess } from 'chess.js';
import type { MoveEntry } from '../types';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function squareToXY(square: string): { x: number; y: number } {
  return { x: FILES.indexOf(square[0]), y: Number(square[1]) - 1 };
}

export function parseFenBoard(fen: string): ({ type: string; color: 'w' | 'b' } | null)[][] {
  const rows = fen.split(' ')[0].split('/');
  const board: ({ type: string; color: 'w' | 'b' } | null)[][] = [];
  for (const row of rows) {
    const rank: ({ type: string; color: 'w' | 'b' } | null)[] = [];
    for (const ch of row) {
      if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) rank.push(null);
      else rank.push({ type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? 'w' : 'b' });
    }
    board.push(rank);
  }
  return board;
}

export function fenTurn(fen: string): 'w' | 'b' {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

export function isLightSquare(square: string): boolean {
  const { x, y } = squareToXY(square);
  return (x + y) % 2 === 1;
}

export function formatClock(ms: number | undefined, showTenths = false): string {
  if (ms == null) return '∞';
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (showTenths && clamped < 20000) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
  }
  if (clamped >= 3600000) {
    const hours = Math.floor(minutes / 60);
    return `${hours}:${String(minutes % 60).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatTimeControl(tc?: { initial: number; increment: number } | null): string {
  if (!tc) return 'Unlimited';
  if (!tc.initial) return 'Unlimited';
  return `${Math.round(tc.initial / 60)}+${tc.increment}`;
}

export function movesToTurns(moves: MoveEntry[]): { number: number; white?: MoveEntry; black?: MoveEntry }[] {
  const turns: { number: number; white?: MoveEntry; black?: MoveEntry }[] = [];
  moves.forEach((m, i) => {
    const turnIndex = Math.floor(i / 2);
    if (!turns[turnIndex]) turns[turnIndex] = { number: turnIndex + 1 };
    if (m.color === 'w') turns[turnIndex].white = m;
    else turns[turnIndex].black = m;
  });
  return turns;
}

export function fenAtMove(moves: MoveEntry[], ply: number, startFen?: string): string {
  // ply: number of moves played (0 = start)
  if (ply <= 0) return startFen || new Chess().fen();
  const entry = moves[ply - 1];
  return entry ? entry.fen : startFen || new Chess().fen();
}

export function materialBalance(fen: string): number {
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let balance = 0;
  for (const row of parseFenBoard(fen)) {
    for (const sq of row) {
      if (!sq) continue;
      balance += (sq.color === 'w' ? 1 : -1) * (values[sq.type] || 0);
    }
  }
  return balance;
}

export function capturedPieces(fen: string): { w: string[]; b: string[] } {
  const start: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const counts: Record<string, Record<string, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };
  for (const row of parseFenBoard(fen)) {
    for (const sq of row) {
      if (sq && sq.type !== 'k') counts[sq.color][sq.type]++;
    }
  }
  const missing = (color: 'w' | 'b') => {
    const out: string[] = [];
    for (const type of ['q', 'r', 'b', 'n', 'p']) {
      const diff = Math.max(0, start[type] - (counts[color][type] || 0));
      for (let i = 0; i < diff; i++) out.push(type);
    }
    return out;
  };
  return { w: missing('w'), b: missing('b') };
}

export const PIECE_NAMES: Record<string, string> = {
  p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King',
};

export function resultLabel(result: string | null, winner: 'w' | 'b' | null): string {
  if (!result || result === '*') return 'In progress';
  if (result === '1/2-1/2') return 'Draw';
  return winner === 'w' ? 'White wins' : winner === 'b' ? 'Black wins' : 'Finished';
}

export function reasonLabel(reason: string | null): string {
  const map: Record<string, string> = {
    checkmate: 'by checkmate',
    resignation: 'by resignation',
    timeout: 'on time',
    agreement: 'by agreement',
    stalemate: 'by stalemate',
    'threefold-repetition': 'by repetition',
    'insufficient-material': 'by insufficient material',
    'fifty-move-rule': 'by 50-move rule',
    'king-of-the-hill': 'by King of the Hill',
    'three-check': 'by three-check',
    'king-captured': 'by capturing the king',
    abandoned: 'by abandonment',
    'move-limit': 'by move limit',
    aborted: 'aborted',
  };
  return reason ? map[reason] || reason : '';
}
