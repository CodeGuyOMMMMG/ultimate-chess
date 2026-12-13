import crypto from 'node:crypto';
import { Chess } from 'chess.js';
import { search, evalToCp, engineReady } from './engine.js';
import { classifyMove, accuracyFromLosses, MOVE_LABELS } from './match.js';
import { getUserById, saveUser, saveGame } from './db.js';
import { ACHIEVEMENT_MAP, levelForXp, updatedRating } from './progression.js';
import { recordChallengeProgress } from './challenges.js';

function cpForMover(score, mate, moverColor) {
  let cp;
  if (mate != null) cp = mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10;
  else cp = score ?? 0;
  return moverColor === 'w' ? cp : -cp;
}

function isSacrifice(move) {
  if (!move || !['b', 'n', 'r', 'q'].includes(move.piece)) return false;
  const g = new Chess(move.before);
  const target = g.get(move.to);
  if (target && target.color !== move.color) return false;
  // A sacrifice gives material away with the move.
  const beforeMaterial = materialFor(g, move.color);
  const after = new Chess(move.after);
  const afterMaterial = materialFor(after, move.color);
  return afterMaterial < beforeMaterial - 0.5;
}

function materialFor(game, color) {
  let sum = 0;
  for (const row of game.board()) {
    for (const sq of row) {
      if (sq && sq.color === color) sum += { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[sq.type];
    }
  }
  return sum;
}

/**
 * Full-game Stockfish analysis with per-move classification, accuracy, and an eval graph.
 */
export async function analyzeGame({ pgn, moves, variant, depth = 14 }) {
  const ready = await engineReady();
  if (!ready) throw new Error('Analysis engine unavailable');
  // Rebuild from PGN when possible; otherwise replay the move list.
  const game = new Chess();
  const sans = [];
  if (pgn) {
    try {
      game.loadPgn(pgn);
      sans.push(...game.history());
      game.reset();
    } catch {
      // fall through to move list
    }
  }
  if (!sans.length && moves?.length) {
    for (const m of moves) {
      if (m.san?.startsWith('WILD') || variant === 'chaos') break;
      sans.push(m.san);
    }
  }
  const fens = [game.fen()];
  const verboseMoves = [];
  for (const san of sans) {
    let move;
    try {
      move = game.move(san);
    } catch {
      break;
    }
    verboseMoves.push(move);
    fens.push(game.fen());
  }

  const evals = [];
  const perMove = [];
  for (let i = 0; i < fens.length; i++) {
    const res = await search(fens[i], { depth: Math.min(depth, 14), multipv: i < fens.length - 1 ? 2 : 1 });
    evals.push(res);
  }

  const losses = { w: [], b: [] };
  const counts = { w: {}, b: {} };
  for (let i = 0; i < verboseMoves.length; i++) {
    const move = verboseMoves[i];
    const color = move.color;
    const opponentColor = color === 'w' ? 'b' : 'w';
    const before = evals[i];
    const after = evals[i + 1];
    const beforeCp = cpForMover(before?.score, before?.mate, color);
    // The position after the move has the opponent to move: invert their score.
    const afterCp = -cpForMover(after?.score, after?.mate, opponentColor);
    const bestCp = beforeCp;
    const playedUci = move.from + move.to + (move.promotion || '');
    const isBestMove = before?.bestMove === playedUci || before?.bestMove === move.from + move.to;
    const sacrifice = isSacrifice(move);
    const label = classifyMove({
      beforeEval: beforeCp,
      afterEval: afterCp,
      bestEval: bestCp,
      isBestMove,
      isSacrifice: sacrifice,
      mateBefore: before?.mate != null,
    });
    const loss = isBestMove ? 0 : Math.max(0, beforeCp - afterCp);
    losses[color].push(loss);
    counts[color][label] = (counts[color][label] || 0) + 1;
    perMove.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color,
      san: move.san,
      from: move.from,
      to: move.to,
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      evalBefore: beforeCp,
      evalAfter: afterCp,
      bestMove: before?.bestMove || null,
      bestLine: before?.pv?.slice(0, 6) || [],
      label,
      labelInfo: MOVE_LABELS[label],
      loss: Math.round(loss),
      isSacrifice: sacrifice,
    });
  }

  const summaryFor = (color) => ({
    accuracy: Math.round(accuracyFromLosses(losses[color]) * 10) / 10,
    counts: counts[color],
    brilliant: perMove.filter((m) => m.color === color && m.label === 'brilliant').length,
    best: perMove.filter((m) => m.color === color && m.label === 'best').length,
    mistakes: perMove.filter((m) => m.color === color && m.label === 'mistake').length,
    blunders: perMove.filter((m) => m.color === color && m.label === 'blunder').length,
    inaccuracies: perMove.filter((m) => m.color === color && m.label === 'inaccuracy').length,
  });

  const evalGraph = perMove.map((m) => ({
    ply: m.ply,
    eval: m.color === 'w' ? m.evalAfter : -m.evalAfter,
  }));

  const critical = [...perMove]
    .filter((m) => ['blunder', 'mistake', 'brilliant'].includes(m.label))
    .slice(0, 12);

  const missed = perMove
    .filter((m) => m.bestMove && m.loss > 150)
    .slice(0, 6)
    .map((m) => ({ ply: m.ply, san: m.san, bestMove: m.bestMove, bestLine: m.bestLine, loss: m.loss }));

  return {
    moves: perMove,
    white: summaryFor('w'),
    black: summaryFor('b'),
    evalGraph,
    criticalMoments: critical,
    missedOpportunities: missed,
    tips: buildTips(summaryFor('w'), summaryFor('b')),
    engine: 'Stockfish 17.1 Lite',
    depth,
    finalFen: fens.at(-1),
  };
}

function buildTips(white, black) {
  const tips = [];
  for (const [name, s] of [['White', white], ['Black', black]]) {
    if (s.blunders > 0) tips.push(`${name}: ${s.blunders} blunder${s.blunders > 1 ? 's' : ''} cost the most evaluation. Slow down before captures and checks.`);
    if (s.inaccuracies > 2) tips.push(`${name}: several inaccuracies. Double-check your candidate move against your opponent's best reply.`);
    if (s.brilliant > 0) tips.push(`${name}: found ${s.brilliant} brilliant move${s.brilliant > 1 ? 's' : ''} — keep trusting those calculations.`);
    if (!s.blunders && s.accuracy > 85) tips.push(`${name}: very clean game. Try a stronger bot next.`);
  }
  if (!tips.length) tips.push('Quiet game with few errors. Try longer time controls to see more tactical chances.');
  return tips;
}

/**
 * Applies end-of-game results: ratings, XP, coins, achievements, stats.
 * Runs for every finished online or bot game.
 */
export function settleGame(match) {
  const updates = [];
  const isBotGame = match.mode === 'bot';
  const humanPlayer = isBotGame ? [match.white, match.black].find((p) => p && !p.isBot) : null;
  const result = match.result;
  if (!result || result === '*') return updates;

  const winnerColor = match.winner;
  const ratingKey = `${match.variant}_${timeControlKey(match.timeControl)}`;

  const settleOne = (player, color, opponent, score) => {
    if (!player || player.isBot) return;
    const user = getUserById(player.id);
    if (!user) return;
    const stats = user.stats || {};
    const ratings = stats.ratings || {};
    const peaks = stats.peakRatings || {};
    const current = ratings[ratingKey] ?? 1200;
    const opponentRating = opponent?.isBot ? opponent.rating : (opponent?.rating ?? 1200);
    const next = match.rated && match.mode === 'online' ? updatedRating(current, opponentRating, score) : current;
    if (match.rated && match.mode === 'online') {
      ratings[ratingKey] = next;
      peaks[ratingKey] = Math.max(peaks[ratingKey] || 0, next);
    }

    stats.games = (stats.games || 0) + 1;
    if (score === 1) {
      stats.wins = (stats.wins || 0) + 1;
      stats.streak = (stats.streak || 0) + 1;
      stats.bestStreak = Math.max(stats.bestStreak || 0, stats.streak);
    } else if (score === 0) {
      stats.losses = (stats.losses || 0) + 1;
      stats.streak = 0;
    } else {
      stats.draws = (stats.draws || 0) + 1;
    }
    if (match.mode === 'online') stats.onlineGames = (stats.onlineGames || 0) + 1;
    const modeKey = match.variant;
    stats.modeCounts = stats.modeCounts || {};
    stats.modeCounts[modeKey] = (stats.modeCounts[modeKey] || 0) + 1;
    stats.favoriteMode = Object.entries(stats.modeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    if (match.resultReason === 'checkmate' && match.winner === color) stats.checkmates = (stats.checkmates || 0) + 1;
    if (match.variant === 'chaos' && score === 1) stats.chaosWins = (stats.chaosWins || 0) + 1;
    if (match.variant === 'classic' && timeControlKey(match.timeControl) === 'bullet' && score === 1) stats.bulletWins = (stats.bulletWins || 0) + 1;
    if (isBotGame && score === 1 && match.bot) {
      stats.botWins = (stats.botWins || 0) + 1;
      stats.botWinsByBot = stats.botWinsByBot || {};
      stats.botWinsByBot[match.bot.id] = (stats.botWinsByBot[match.bot.id] || 0) + 1;
    }

    const xpGain = 10 + (score === 1 ? 25 : score === 0 ? 5 : 10) + (match.mode === 'online' ? 10 : 5);
    const coinGain = score === 1 ? 25 : score === 0 ? 8 : 12;
    user.xp = (user.xp || 0) + xpGain;
    user.coins = (user.coins || 0) + coinGain;
    user.stats = stats;
    const challengeEvents = [];
    if (score === 1) challengeEvents.push('win');
    if (isBotGame && score === 1) challengeEvents.push('botWin');
    if (match.mode === 'online') challengeEvents.push('onlineGame');
    if (match.resultReason === 'checkmate' && match.winner === color) challengeEvents.push('checkmate');
    if (match.variant === 'chaos') challengeEvents.push('chaosGame');
    recordChallengeProgress(user, 'game');
    for (const ev of challengeEvents) recordChallengeProgress(user, ev);

    const unlocked = [];
    const achievements = new Set(user.achievements || []);
    const grant = (id) => {
      if (achievements.has(id)) return;
      achievements.add(id);
      const a = ACHIEVEMENT_MAP[id];
      if (a) {
        user.xp += a.xp;
        user.coins += a.coins;
        unlocked.push(a);
      }
    };
    const wins = stats.wins || 0;
    if (wins >= 1) grant('first-victory');
    if ((stats.checkmates || 0) >= 1) grant('first-checkmate');
    if (wins >= 10) grant('wins-10');
    if (wins >= 100) grant('wins-100');
    if ((stats.brilliant || 0) >= 5) grant('brilliant-player');
    if ((stats.chaosWins || 0) >= 5) grant('chaos-champion');
    if (Object.keys(stats.botWinsByBot || {}).length >= 10) grant('bot-destroyer');
    if ((stats.bulletWins || 0) >= 10) grant('bullet-specialist');
    if ((stats.streak || 0) >= 5) grant('streak-5');
    if ((stats.streak || 0) >= 10) grant('streak-10');
    if ((stats.games || 0) >= 50) grant('play-50');
    if ((stats.games || 0) >= 500) grant('play-500');
    if ((stats.analyzed || 0) >= 10) grant('analyze-10');
    user.achievements = [...achievements];
    saveUser(user);
    updates.push({
      userId: user.id,
      rating: ratings[ratingKey] ?? 1200,
      ratingChange: next - current,
      xpGain,
      coinGain,
      level: levelForXp(user.xp),
      unlocked,
    });
  };

  if (isBotGame && humanPlayer) {
    const humanColor = match.white?.id === humanPlayer.id ? 'w' : 'b';
    const score = winnerColor == null ? 0.5 : winnerColor === humanColor ? 1 : 0;
    const bot = match.bot?.config;
    settleOne(humanPlayer, humanColor, { isBot: true, rating: bot?.rating ?? 1200 }, score);
  } else {
    settleOne(match.white, 'w', match.black, winnerColor == null ? 0.5 : winnerColor === 'w' ? 1 : 0);
    settleOne(match.black, 'b', match.white, winnerColor == null ? 0.5 : winnerColor === 'b' ? 1 : 0);
  }

  const participant = match.white?.isBot ? match.black : match.white;
  saveGame({
    id: match.id,
    variant: match.variant,
    mode: match.mode,
    whiteId: match.white?.id || null,
    blackId: match.black?.id || null,
    whiteName: match.white?.username || null,
    blackName: match.black?.username || null,
    result,
    winner: match.winner,
    pgn: match.pgn(),
    finalFen: match.game.fen(),
    timeControl: match.timeControl,
    rated: match.rated,
    startedAt: match.startedAt || match.createdAt,
    endedAt: match.endedAt || Date.now(),
    details: { reason: match.resultReason, events: match.events.length, chaosLevel: match.chaosLevel, bot: match.bot ? { id: match.bot.id, rating: match.bot.config?.rating } : null },
  });
  return updates;
}

export function timeControlKey(tc) {
  if (!tc) return 'rapid';
  if (tc.name) {
    const name = tc.name.toLowerCase();
    if (['bullet', 'blitz', 'rapid', 'unlimited'].includes(name)) return name;
  }
  const est = (tc.initial || 0) + 40 * (tc.increment || 0);
  if (!tc.initial) return 'unlimited';
  if (est < 180) return 'bullet';
  if (est < 480) return 'blitz';
  return 'rapid';
}

export function newId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}
