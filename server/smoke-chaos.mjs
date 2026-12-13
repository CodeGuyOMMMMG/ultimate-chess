import { Match } from './src/match.js';
import { Chess } from 'chess.js';

// Stress: many chaos games, random legal-ish moves, ensure nothing ever throws.
let crashes = 0;
let gamesPlayed = 0;
let events = 0;
const levels = ['low', 'medium', 'maximum', 'random'];
for (let seed = 1; seed <= 40; seed++) {
  const m = new Match({ id: `m_${seed}`, variant: 'chaos', chaosLevel: levels[seed % 4], seed });
  m.start();
  for (let i = 0; i < 60 && !m.result; i++) {
    let moves;
    try {
      moves = m.game.moves({ verbose: true });
    } catch {
      break;
    }
    if (!moves.length) break;
    const pick = moves[Math.floor(Math.random() * moves.length)];
    try {
      m.tryMove({ from: pick.from, to: pick.to, promotion: 'q' }, m.activeColor);
    } catch (e) {
      crashes++;
      console.log('CRASH seed', seed, 'move', i, e.message, m.game.fen());
      break;
    }
    // Ensure broadcasting the full state never throws (this is what the server does).
    try {
      m.fullState();
    } catch (e) {
      crashes++;
      console.log('STATE CRASH seed', seed, 'move', i, e.message, m.game.fen());
      break;
    }
  }
  gamesPlayed++;
  events += m.events.length;
}
console.log('games', gamesPlayed, 'total chaos events', events, 'crashes', crashes);

// Determinism: same seed => same events & FEN
const run = (seed) => {
  const m = new Match({ id: 'x', variant: 'chaos', chaosLevel: 'maximum', seed });
  m.start();
  const script = [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6'], ['d2', 'd4'], ['e5', 'd4']];
  for (const [from, to] of script) {
    const r = m.tryMove({ from, to }, m.activeColor);
    if (!r.ok) {
      const moves = m.game.moves({ verbose: true });
      if (moves.length) {
        const alt = moves[0];
        m.tryMove({ from: alt.from, to: alt.to, promotion: 'q' }, m.activeColor);
      }
    }
  }
  return JSON.stringify({ fen: m.game.fen(), events: m.events });
};
const a = run(777);
const b = run(777);
const c = run(778);
console.log('deterministic:', a === b, 'different seed differs:', a !== c);

// Wild moves in maximum chaos
const wild = new Match({ id: 'w', variant: 'chaos', chaosLevel: 'maximum', seed: 5 });
wild.start();
const wr = wild.tryMove({ from: 'a2', to: 'h7' }, 'w');
console.log('wild move', wr.ok, wr.ok ? wr.move.san : wr.error, wild.game.fen());
