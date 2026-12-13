import { Match, chooseBotMove, classifyMove } from './src/match.js';
import { Chess } from 'chess.js';

// 1. Basic play
const m = new Match({ id: 'm_test', timeControl: { initial: 300, increment: 3 }, white: { id: 'a', username: 'Alice' }, black: { id: 'b', username: 'Bob' } });
m.start();
console.log('start fen', m.game.fen());
console.log('move e4', m.tryMove({ from: 'e2', to: 'e4' }, 'w'));
console.log('illegal', m.tryMove({ from: 'e7', to: 'e5' }, 'w'));
console.log('black e5', m.tryMove({ from: 'e7', to: 'e5' }, 'b').ok);

// 2. Fool's mate
const f = new Match({ id: 'm_fool', white: { id: 'a', username: 'A' }, black: { id: 'b', username: 'B' } });
f.start();
for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) {
  const color = f.activeColor;
  const r = f.tryMove({ from, to }, color);
  if (!r.ok) console.log('FAILED', from, to, r.error);
}
console.log('fool result', f.result, f.winner, f.resultReason);
console.log('pgn:\n' + f.pgn());

// 3. Castling + en passant + promotion
const g = new Match({ id: 'm_rules' });
const seq = ['e2e4', 'a7a6', 'g1f3', 'a6a5', 'f1c4', 'a5a4', 'e1g1'];
for (const uci of seq) {
  const color = g.activeColor;
  const r = g.tryMove({ from: uci.slice(0, 2), to: uci.slice(2, 4) }, color);
  console.log(uci, r.ok, r.ok ? r.move.san : r.error);
}
const ep = new Match({ id: 'm_ep', fen: 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2' });
console.log('en passant', ep.tryMove({ from: 'e5', to: 'd6' }, 'w'));
const promo = new Match({ id: 'm_promo', fen: '8/4P3/8/8/8/8/8/4K2k w - - 0 1' });
console.log('promotion', promo.tryMove({ from: 'e7', to: 'e8', promotion: 'n' }, 'w'));

// 4. Chaos sync: same seed -> same events
const c1 = new Match({ id: 'm_c1', variant: 'chaos', chaosLevel: 'maximum', seed: 42 });
const c2 = new Match({ id: 'm_c2', variant: 'chaos', chaosLevel: 'maximum', seed: 42 });
c1.start(); c2.start();
console.log('chaos start turn', c1.activeColor);
const chaosSeq = [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6'], ['d2', 'd4'], ['f8', 'b4'], ['c2', 'c3'], ['b4', 'a5']];
for (const [from, to] of chaosSeq) {
  const r1 = c1.tryMove({ from, to }, c1.activeColor);
  const r2 = c2.tryMove({ from, to }, c2.activeColor);
  if (!r1.ok || !r2.ok) { console.log('chaos stop at', from, to, r1.error, r2.error); break; }
}
console.log('chaos events equal:', JSON.stringify(c1.events) === JSON.stringify(c2.events), c1.events.map((e) => e.title));
console.log('chaos fen equal:', c1.game.fen() === c2.game.fen(), c1.game.fen());
console.log('chaos moves', c1.moveLog.map((m) => m.san).join(' '));

// 5. Bot move
const bm = new Match({ id: 'm_bot', white: { id: 'u', username: 'U' }, black: { id: 'bot_x', username: 'Bot', isBot: true } });
bm.start();
const legal = bm.game.moves({ verbose: true });
const chosen = chooseBotMove(bm.game, { bestMove: 'e2e4', lines: [{ pv: ['e2e4'] }, { pv: ['d2d4'] }] }, { rating: 400, personality: 'random' });
console.log('bot chose', chosen.san, 'legal?', legal.some((l) => l.san === chosen.san));

// 6. Serialization roundtrip
const ser = m.serialize();
const m2 = Match.deserialize(ser);
console.log('roundtrip fen equal:', m2.game.fen() === m.game.fen(), 'moves', m2.moveLog.length);

// 7. Chess960
const c960 = new Match({ id: 'm_960', variant: 'chess960', seed: 7 });
console.log('960 fen', c960.game.fen());
console.log('960 moves', c960.game.moves().length);

// 8. Classification
console.log('brilliant', classifyMove({ beforeEval: 20, afterEval: 15, bestEval: 15, isBestMove: true, isSacrifice: true }));
console.log('blunder', classifyMove({ beforeEval: 20, afterEval: -600, bestEval: 20, isBestMove: false }));
