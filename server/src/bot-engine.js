import { Chess } from 'chess.js';
import { chooseBotMove } from './match.js';
import { search, evalToCp, engineReady } from './engine.js';
import { getBot } from './bots.js';

/**
 * Computes and plays a bot move for a match. Returns the move result or null.
 */
export async function playBotMove(match, { onUpdate } = {}) {
  if (!match.bot || match.result) return null;
  const botColor = match.bot.color;
  const cfg = match.bot.config || getBot(match.bot.id);
  const activeIsBot = match.bonusMove ? match.bonusMove === botColor : match.activeColor === botColor;
  if (!activeIsBot) return null;
  if (match.bot.thinking) return null;
  match.bot.thinking = true;
  match.bot.thinkingSince = Date.now();
  const dbg = process.env.BOT_DEBUG ? (...a) => console.log('[bot]', match.id.slice(0, 8), ...a) : () => {};
  try {
    dbg('turn start', match.game.fen());
    const game = match.game;
    let analysis = null;
    if (await engineReady() && match.variant !== 'chaos') {
      dbg('search start');
      analysis = await search(game.fen(), {
        depth: cfg.depth,
        movetime: cfg.movetime,
        multipv: 3,
        elo: cfg.elo,
      });
      dbg('search done', analysis?.bestMove, analysis?.lines?.length);
    } else {
      // Engine unavailable: fall back to a 1-ply greedy material search.
      const candidates = match.legalMovesSafe();
      const scored = [];
      for (const m of candidates) {
        try {
          const g = new Chess(game.fen(), { skipValidation: true });
          g.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
          let score = 0;
          for (const row of g.board()) for (const sq of row) {
            if (sq) score += (sq.color === 'w' ? 1 : -1) * { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[sq.type];
          }
          scored.push({ pv: [m.from + m.to + (m.promotion || '')], _score: botColor === 'w' ? score : -score });
        } catch {
          // Skip moves that cannot be replayed on a rebuilt board.
        }
      }
      scored.sort((a, b) => b._score - a._score);
      analysis = { bestMove: scored[0]?.pv[0], lines: scored.slice(0, 3) };
    }
    const chosen = chooseBotMove(game, analysis, {
      rating: cfg.rating,
      personality: cfg.personality,
    });
    dbg('chosen', chosen?.san);
    if (!chosen) return null;
    const delay = Math.max(120, cfg.speed ?? 400);
    await new Promise((r) => setTimeout(r, delay));
    if (match.result) return null;
    const result = match.tryMove(
      { from: chosen.from, to: chosen.to, promotion: chosen.promotion || 'q' },
      botColor
    );
    dbg('applied', result?.ok, result?.error);
    onUpdate?.(result);
    return result;
  } catch (err) {
    console.error('Bot turn failed:', err);
    return null;
  } finally {
    match.bot.thinking = false;
    match.bot.thinkingSince = null;
    dbg('turn end');
  }
}

export function botChatter(cfg, event) {
  const lines = {
    hello: [
      `Good luck! I'm ${cfg.name}, around ${cfg.rating} Elo.`,
      `Let's have a good game.`,
      `Hi! Ready when you are.`,
    ],
    win: [`Good game!`, `That one went my way.`, `Well played — rematch?`],
    lose: [`Nice one, you got me.`, `Good game!`, `Well played.`],
    chaos: [`What just happened?!`, `I love chaos.`, `Embrace the madness.`],
  };
  const pool = lines[event] || [];
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

export { evalToCp };
