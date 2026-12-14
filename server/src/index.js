import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

import {
  db, getUserById, getUserByName, saveUser, getUserGames, getGameById,
  getRecentGames, getFinishedGamesSince, publicUser, hydrateUser,
} from './db.js';
import { registerUser, loginUser, createGuest } from './auth.js';
import { COSMETICS, COSMETIC_MAP, DEFAULT_EQUIPPED } from './cosmetics.js';
import {
  ACHIEVEMENTS, challengesFor, levelForXp, dayKey, weekKey, defaultStats,
} from './progression.js';
import { BOTS } from './bots.js';
import { TIME_CONTROLS, VARIANTS } from './game-manager.js';
import { analyzeGame } from './game-service.js';
import { engineReady } from './engine.js';
import { attachRealtime } from './realtime.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = createServer(app);
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || '*').split(',').map((s) => s.trim());
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGINS.includes('*') ? true : CLIENT_ORIGINS, methods: ['GET', 'POST'] },
});

app.use(cors({ origin: true }));
app.use(express.json({ limit: '2mb' }));

const manager = attachRealtime(io);
app.set('manager', manager);

let engineStatus = false;
engineReady().then((ok) => { engineStatus = ok; });

function requireUser(req, res, next) {
  const userId = req.header('x-user-id');
  const user = userId ? getUserById(userId) : null;
  if (!user) return res.status(401).json({ error: 'Not signed in' });
  if (user.banned) return res.status(403).json({ error: 'This account is banned' });
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  requireUser(req, res, () => {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Admins only' });
    next();
  });
}

// The owner account is always an admin, even if the flag was lost.
function ensureAdminAccounts() {
  const row = db.prepare("SELECT id FROM users WHERE username = 'cgucks'").get();
  if (!row) return;
  const user = getUserById(row.id);
  if (user && !user.isAdmin) {
    user.isAdmin = true;
    saveUser(user);
    console.log('Promoted cgucks to admin');
  }
}
ensureAdminAccounts();

// ---------------- Auth ----------------
app.post('/api/auth/guest', (req, res) => {
  const user = createGuest(req.body?.username);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body || {};
  const out = registerUser(username, password);
  if (out.error) return res.status(400).json({ error: out.error });
  res.json({ user: publicUser(out.user) });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const out = loginUser(username, password);
  if (out.error) return res.status(401).json({ error: out.error });
  res.json({ user: publicUser(out.user) });
});

app.get('/api/me', requireUser, (req, res) => {
  res.json({ user: publicUser(req.user), level: levelForXp(req.user.xp || 0) });
});

// ---------------- Catalog ----------------
app.get('/api/catalog', (req, res) => {
  res.json({
    cosmetics: COSMETICS,
    achievements: ACHIEVEMENTS,
    bots: BOTS,
    timeControls: TIME_CONTROLS,
    variants: VARIANTS,
    engineReady: engineStatus,
  });
});

// ---------------- Profile ----------------
app.get('/api/profile', requireUser, (req, res) => {
  const user = req.user;
  res.json({
    user: publicUser(user),
    level: levelForXp(user.xp || 0),
    stats: user.stats || defaultStats(),
    achievements: ACHIEVEMENTS.map((a) => ({ ...a, unlocked: (user.achievements || []).includes(a.id) })),
    games: getUserGames(user.id, 20),
  });
});

app.get('/api/profile/:username', (req, res) => {
  const user = getUserByName(req.params.username);
  if (!user) return res.status(404).json({ error: 'Player not found' });
  res.json({
    user: publicUser(user),
    level: levelForXp(user.xp || 0),
    stats: user.stats || defaultStats(),
    achievements: ACHIEVEMENTS.filter((a) => (user.achievements || []).includes(a.id)),
  });
});

app.put('/api/profile', requireUser, (req, res) => {
  const { username, equipped, avatar } = req.body || {};
  const user = req.user;
  if (username && username !== user.username) {
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return res.status(400).json({ error: 'Invalid username' });
    const existing = getUserByName(username);
    if (existing && existing.id !== user.id) return res.status(400).json({ error: 'Username taken' });
    user.username = username;
  }
  if (equipped) {
    const owned = new Set(user.ownedCosmetics || []);
    for (const [type, id] of Object.entries(equipped)) {
      if (!COSMETIC_MAP[id]) continue;
      if (!owned.has(id) && COSMETIC_MAP[id].price > 0) continue;
      user.equipped = { ...(user.equipped || DEFAULT_EQUIPPED), [type]: id };
    }
  }
  if (avatar) user.avatar = avatar;
  saveUser(user);
  res.json({ user: publicUser(getUserById(user.id)) });
});

// ---------------- Cosmetics ----------------
app.post('/api/cosmetics/buy', requireUser, (req, res) => {
  const { id } = req.body || {};
  const item = COSMETIC_MAP[id];
  if (!item) return res.status(404).json({ error: 'Unknown cosmetic' });
  const user = req.user;
  const owned = new Set(user.ownedCosmetics || []);
  if (owned.has(id)) return res.status(400).json({ error: 'Already owned' });
  if ((user.coins || 0) < item.price) return res.status(400).json({ error: 'Not enough coins' });
  user.coins -= item.price;
  owned.add(id);
  user.ownedCosmetics = [...owned];
  saveUser(user);
  res.json({ user: publicUser(getUserById(user.id)), item });
});

app.post('/api/cosmetics/equip', requireUser, (req, res) => {
  const { id } = req.body || {};
  const item = COSMETIC_MAP[id];
  if (!item) return res.status(404).json({ error: 'Unknown cosmetic' });
  const user = req.user;
  if (item.price > 0 && !(user.ownedCosmetics || []).includes(id)) {
    return res.status(400).json({ error: 'You do not own that cosmetic' });
  }
  user.equipped = { ...(user.equipped || DEFAULT_EQUIPPED), [item.type]: id };
  saveUser(user);
  res.json({ user: publicUser(getUserById(user.id)) });
});

// Each hand-drawn piece costs 50 coins, charged once per piece.
const CUSTOM_PIECE_PRICE = 50;

app.post('/api/custom-pieces/spend', requireUser, (req, res) => {
  const { keys } = req.body || {};
  const list = Array.isArray(keys) ? [...new Set(keys.filter((k) => /^[wb][pnbrqk]$/.test(String(k))))] : [];
  if (!list.length) return res.status(400).json({ error: 'No pieces specified' });
  const user = req.user;
  const paid = new Set(user.customPiecesPaid || []);
  const unpaid = list.filter((k) => !paid.has(k));
  const cost = unpaid.length * CUSTOM_PIECE_PRICE;
  if ((user.coins || 0) < cost) {
    return res.status(400).json({ error: `Not enough coins: ${cost} needed, you have ${user.coins || 0}` });
  }
  user.coins -= cost;
  for (const k of unpaid) paid.add(k);
  user.customPiecesPaid = [...paid];
  saveUser(user);
  res.json({ user: publicUser(getUserById(user.id)), cost, paid: [...paid] });
});

// ---------------- Challenges ----------------
app.get('/api/challenges', requireUser, (req, res) => {
  const user = req.user;
  const progress = user.challengeProgress || {};
  const build = (kind) => challengesFor(user.id, kind).map((c) => {
    const key = `${c.kind}:${c.key}:${c.id}`;
    const p = progress[key] || { progress: 0, claimed: false };
    return { ...c, progress: Math.min(c.target, p.progress), claimed: p.claimed };
  });
  res.json({ daily: build('daily'), weekly: build('weekly'), resetDaily: dayKey(), resetWeekly: weekKey() });
});

app.post('/api/challenges/claim', requireUser, (req, res) => {
  const { id, kind } = req.body || {};
  const user = req.user;
  const list = challengesFor(user.id, kind === 'weekly' ? 'weekly' : 'daily');
  const challenge = list.find((c) => c.id === id);
  if (!challenge) return res.status(404).json({ error: 'Challenge not found' });
  const key = `${challenge.kind}:${challenge.key}:${challenge.id}`;
  const progress = user.challengeProgress || {};
  const p = progress[key] || { progress: 0, claimed: false };
  if (p.claimed) return res.status(400).json({ error: 'Already claimed' });
  if (p.progress < challenge.target) return res.status(400).json({ error: 'Challenge not complete' });
  p.claimed = true;
  progress[key] = p;
  user.challengeProgress = progress;
  user.xp = (user.xp || 0) + challenge.xp;
  user.coins = (user.coins || 0) + challenge.coins;
  saveUser(user);
  res.json({ user: publicUser(getUserById(user.id)), reward: { xp: challenge.xp, coins: challenge.coins } });
});

// ---------------- Leaderboards ----------------
app.get('/api/leaderboards', (req, res) => {
  const week = req.query.period === 'week';
  const month = req.query.period === 'month';
  const since = week ? Date.now() - 7 * 86400000 : month ? Date.now() - 30 * 86400000 : 0;
  const rows = db.prepare('SELECT id, username, xp, coins, profile FROM users').all();
  const games = getFinishedGamesSince(since);
  const wins = new Map();
  for (const g of games) {
    if (!g.winner) continue;
    const id = g.winner === 'w' ? g.whiteId : g.blackId;
    if (!id) continue;
    wins.set(id, (wins.get(id) || 0) + 1);
  }
  const users = rows.map((r) => {
    const profile = JSON.parse(r.profile || '{}');
    const stats = profile.stats || defaultStats();
    const bestRating = Math.max(1200, ...Object.values(stats.peakRatings || {}));
    return {
      id: r.id,
      username: r.username,
      xp: r.xp,
      level: levelForXp(r.xp),
      rating: bestRating,
      currentRating: Math.max(1200, ...Object.values(stats.ratings || {})),
      wins: stats.wins || 0,
      games: stats.games || 0,
      chaosWins: stats.chaosWins || 0,
      botWins: stats.botWins || 0,
      periodWins: wins.get(r.id) || 0,
      avatar: profile.equipped?.avatar || 'avatar-knight',
      equipped: profile.equipped || DEFAULT_EQUIPPED,
    };
  }).filter((u) => u.games > 0);
  const sortKey = week || month ? 'periodWins' : 'rating';
  users.sort((a, b) => b[sortKey] - a[sortKey] || b.xp - a.xp);
  res.json({ players: users.slice(0, 100), period: week ? 'week' : month ? 'month' : 'all' });
});

// ---------------- Admin ----------------
app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const users = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  const games = db.prepare('SELECT COUNT(*) AS n FROM games').get().n;
  const matches = [...manager.matches.values()];
  const inProgress = matches.filter((m) => m.startedAt && !m.result);
  const waiting = matches.filter((m) => !m.startedAt && !m.result);
  const online = io.sockets.sockets.size;
  res.json({
    users,
    games,
    online,
    inProgress: inProgress.length,
    waiting: waiting.length,
    activeGames: inProgress.map((m) => ({
      id: m.id,
      variant: m.variant,
      mode: m.mode,
      white: m.white?.username || 'open',
      black: m.black?.username || 'open',
      moves: m.moveLog.length,
      startedAt: m.startedAt,
    })),
  });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const q = String(req.query.q || '').trim();
  const rows = q
    ? db.prepare('SELECT * FROM users WHERE username LIKE ? ORDER BY xp DESC LIMIT 50').all(`%${q}%`)
    : db.prepare('SELECT * FROM users ORDER BY xp DESC LIMIT 50').all();
  const users = rows.map((row) => {
    const u = hydrateUser(row);
    return {
      id: u.id,
      username: u.username,
      xp: u.xp,
      coins: u.coins,
      isGuest: !!u.isGuest,
      isAdmin: !!u.isAdmin,
      banned: !!u.banned,
      games: u.stats?.games || 0,
      wins: u.stats?.wins || 0,
      createdAt: u.createdAt,
    };
  });
  res.json({ users });
});

app.post('/api/admin/grant', requireAdmin, (req, res) => {
  const { userId, coins = 0, xp = 0 } = req.body || {};
  const target = getUserById(userId);
  if (!target) return res.status(404).json({ error: 'User not found' });
  target.coins = Math.max(0, (target.coins || 0) + Math.floor(Number(coins) || 0));
  target.xp = Math.max(0, (target.xp || 0) + Math.floor(Number(xp) || 0));
  saveUser(target);
  res.json({ ok: true, user: { id: target.id, username: target.username, coins: target.coins, xp: target.xp } });
});

app.post('/api/admin/set-admin', requireAdmin, (req, res) => {
  const { userId, admin } = req.body || {};
  const target = getUserById(userId);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.id === req.user.id && !admin) return res.status(400).json({ error: 'You cannot remove your own admin' });
  target.isAdmin = !!admin;
  saveUser(target);
  res.json({ ok: true, user: { id: target.id, username: target.username, isAdmin: target.isAdmin } });
});

app.post('/api/admin/ban', requireAdmin, (req, res) => {
  const { userId, banned } = req.body || {};
  const target = getUserById(userId);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot ban yourself' });
  target.banned = !!banned;
  saveUser(target);
  res.json({ ok: true, user: { id: target.id, username: target.username, banned: target.banned } });
});

// ---------------- Games ----------------
app.get('/api/games/recent', (req, res) => {
  res.json({ games: getRecentGames(20) });
});

app.get('/api/games/:id', (req, res) => {
  const game = getGameById(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  res.json({ game });
});

app.get('/api/my-games', requireUser, (req, res) => {
  res.json({ games: getUserGames(req.user.id, 50) });
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { pgn, moves, variant, depth } = req.body || {};
    const analysis = await analyzeGame({ pgn, moves, variant, depth: depth || 12 });
    res.json({ analysis });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Analysis failed' });
  }
});

app.get('/api/lobby', (req, res) => {
  res.json(manager.summaryForLobby());
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, engine: engineStatus, uptime: process.uptime() });
});

// ---------------- Static hosting (production) ----------------
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/socket\.io).*/, (req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = Number(process.env.PORT || 3001);

// A single broken game must never take down multiplayer for everyone.
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception (server keeps running):', err);
});
process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection (server keeps running):', err);
});

server.listen(PORT, () => {
  console.log(`Ultimate Chess server listening on http://localhost:${PORT}`);
  engineReady().then((ok) => console.log(ok ? 'Stockfish engine ready' : 'Stockfish engine unavailable'));
});
