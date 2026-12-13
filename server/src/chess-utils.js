// Seeded PRNG + chess helpers shared by the server and the client.
// Server is authoritative for all randomness so both players see the same events.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function randomSeed() {
  return (Math.random() * 4294967296) >>> 0;
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function shuffle(rng, arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

export function allSquares() {
  const squares = [];
  for (const r of RANKS) for (const f of FILES) squares.push(f + r);
  return squares;
}

export function opposite(color) {
  return color === 'w' ? 'b' : 'w';
}

export function squareToCoords(square) {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]) - 1;
  return { file, rank };
}

export function coordsToSquare(file, rank) {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return FILES[file] + RANKS[rank];
}

export function pieceValue(type) {
  return { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[type] ?? 0;
}

export function materialCount(board) {
  let score = 0;
  for (const row of board) {
    for (const sq of row) {
      if (!sq) continue;
      const v = pieceValue(sq.type);
      score += sq.color === 'w' ? v : -v;
    }
  }
  return score;
}
