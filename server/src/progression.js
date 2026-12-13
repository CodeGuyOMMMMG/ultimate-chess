// Progression: XP levels, achievements, daily/weekly challenges.

export const LEVELS = [
  { level: 1, xp: 0, title: 'Pawn' },
  { level: 2, xp: 100, title: 'Pawn' },
  { level: 3, xp: 250, title: 'Squire' },
  { level: 4, xp: 450, title: 'Squire' },
  { level: 5, xp: 700, title: 'Knight' },
  { level: 6, xp: 1000, title: 'Knight' },
  { level: 7, xp: 1400, title: 'Bishop' },
  { level: 8, xp: 1900, title: 'Bishop' },
  { level: 9, xp: 2500, title: 'Rook' },
  { level: 10, xp: 3200, title: 'Rook' },
  { level: 12, xp: 4800, title: 'Queen', level12: true },
  { level: 15, xp: 8000, title: 'Queen' },
  { level: 20, xp: 15000, title: 'King' },
  { level: 30, xp: 35000, title: 'Grandmaster' },
  { level: 50, xp: 100000, title: 'Legend' },
];

export function levelForXp(xp) {
  let current = LEVELS[0];
  let next = null;
  for (const l of LEVELS) {
    if (xp >= l.xp) current = l;
    else {
      next = l;
      break;
    }
  }
  const progress = next ? (xp - current.xp) / (next.xp - current.xp) : 1;
  return {
    level: current.level,
    title: current.title,
    xp,
    xpIntoLevel: xp - current.xp,
    xpForNext: next ? next.xp - current.xp : 0,
    progress: Math.max(0, Math.min(1, progress)),
    nextLevel: next?.level ?? null,
  };
}

export const ACHIEVEMENTS = [
  { id: 'first-victory', name: 'First Victory', description: 'Win your first game.', icon: '🏆', xp: 50, coins: 100 },
  { id: 'first-checkmate', name: 'First Checkmate', description: 'Deliver checkmate.', icon: '♚', xp: 40, coins: 80 },
  { id: 'wins-10', name: '10 Wins', description: 'Win 10 games.', icon: '🔟', xp: 120, coins: 200 },
  { id: 'wins-100', name: '100 Wins', description: 'Win 100 games.', icon: '💯', xp: 500, coins: 1000 },
  { id: 'brilliant-player', name: 'Brilliant Player', description: 'Find 5 brilliant moves.', icon: '✨', xp: 150, coins: 300 },
  { id: 'chaos-champion', name: 'Chaos Champion', description: 'Win 5 Chaos games.', icon: '🌀', xp: 150, coins: 300 },
  { id: 'bot-destroyer', name: 'Bot Destroyer', description: 'Beat 10 different bots.', icon: '🤖', xp: 200, coins: 400 },
  { id: 'comeback-king', name: 'Comeback King', description: 'Win after being down a queen.', icon: '👑', xp: 200, coins: 350 },
  { id: 'bullet-specialist', name: 'Bullet Specialist', description: 'Win 10 bullet games.', icon: '🚀', xp: 150, coins: 250 },
  { id: 'perfect-game', name: 'Perfect Game', description: 'Finish a game with no mistakes.', icon: '💎', xp: 300, coins: 500 },
  { id: 'streak-5', name: 'On Fire', description: 'Win 5 games in a row.', icon: '🔥', xp: 100, coins: 200 },
  { id: 'streak-10', name: 'Unstoppable', description: 'Win 10 games in a row.', icon: '⚡', xp: 250, coins: 500 },
  { id: 'play-50', name: 'Dedicated', description: 'Play 50 games.', icon: '📈', xp: 100, coins: 200 },
  { id: 'play-500', name: 'Devoted', description: 'Play 500 games.', icon: '🧭', xp: 400, coins: 800 },
  { id: 'analyze-10', name: 'Student of the Game', description: 'Analyze 10 games.', icon: '🔍', xp: 100, coins: 150 },
];

export const ACHIEVEMENT_MAP = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

const DAILY_POOL = [
  { id: 'daily-win', name: 'Daily Victory', description: 'Win 1 game today', target: 1, field: 'wins', xp: 40, coins: 60 },
  { id: 'daily-play-3', name: 'Warm Up', description: 'Play 3 games today', target: 3, field: 'games', xp: 30, coins: 50 },
  { id: 'daily-bot', name: 'Sparring Partner', description: 'Beat a bot today', target: 1, field: 'botWins', xp: 40, coins: 70 },
  { id: 'daily-online', name: 'Global Citizen', description: 'Play 1 online game today', target: 1, field: 'onlineGames', xp: 50, coins: 80 },
  { id: 'daily-checkmate', name: 'Finish Him', description: 'Checkmate someone today', target: 1, field: 'checkmates', xp: 50, coins: 80 },
  { id: 'daily-brilliant', name: 'Spark of Genius', description: 'Find a brilliant move today', target: 1, field: 'brilliant', xp: 60, coins: 100 },
  { id: 'daily-chaos', name: 'Embrace Chaos', description: 'Play a Chaos game today', target: 1, field: 'chaosGames', xp: 40, coins: 60 },
];

const WEEKLY_POOL = [
  { id: 'weekly-wins-10', name: 'Weekly Warrior', description: 'Win 10 games this week', target: 10, field: 'wins', xp: 150, coins: 250 },
  { id: 'weekly-games-25', name: 'Marathon', description: 'Play 25 games this week', target: 25, field: 'games', xp: 120, coins: 200 },
  { id: 'weekly-online-5', name: 'Online Regular', description: 'Play 5 online games this week', target: 5, field: 'onlineGames', xp: 140, coins: 220 },
];

function seededShuffle(items, seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  const rng = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function weekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo}`;
}

export function challengesFor(userId, kind, date = new Date()) {
  const key = kind === 'daily' ? dayKey(date) : weekKey(date);
  const pool = kind === 'daily' ? DAILY_POOL : WEEKLY_POOL;
  const count = kind === 'daily' ? 3 : 2;
  return seededShuffle(pool, userId + key).slice(0, count).map((c) => ({ ...c, kind, key }));
}

export function defaultStats() {
  return {
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    onlineGames: 0,
    botWins: 0,
    botWinsByBot: {},
    bulletWins: 0,
    checkmates: 0,
    brilliant: 0,
    chaosWins: 0,
    analyzed: 0,
    streak: 0,
    bestStreak: 0,
    ratings: {},
    peakRatings: {},
    bestWinStreak: 0,
    favoriteMode: null,
    modeCounts: {},
  };
}

export function ratingFor(ratings, key) {
  return ratings[key] ?? 1200;
}

export function updatedRating(current, opponent, score, k = 24) {
  const expected = 1 / (1 + 10 ** ((opponent - current) / 400));
  return Math.round(current + k * (score - expected));
}
