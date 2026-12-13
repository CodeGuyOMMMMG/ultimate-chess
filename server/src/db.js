import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Anchor the data folder to the server package, not the launch directory,
// so `npm start`, `node server/src/index.js` and the launcher share one database.
const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = process.env.DATA_DIR || path.join(SERVER_ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'ultimate-chess.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 250,
    profile TEXT NOT NULL DEFAULT '{}'
  );
  CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,
    variant TEXT NOT NULL,
    mode TEXT NOT NULL,
    white_id TEXT,
    black_id TEXT,
    white_name TEXT,
    black_name TEXT,
    result TEXT,
    winner TEXT,
    pgn TEXT,
    final_fen TEXT,
    time_control TEXT,
    rated INTEGER NOT NULL DEFAULT 1,
    started_at INTEGER,
    ended_at INTEGER,
    details TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_games_white ON games(white_id);
  CREATE INDEX IF NOT EXISTS idx_games_black ON games(black_id);
  CREATE TABLE IF NOT EXISTS challenges (
    user_id TEXT NOT NULL,
    day TEXT NOT NULL,
    data TEXT NOT NULL,
    PRIMARY KEY (user_id, day)
  );
  CREATE TABLE IF NOT EXISTS live_games (
    room_code TEXT PRIMARY KEY,
    state TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

export function jsonParse(value, fallback) {
  try {
    return value == null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function getUserById(id) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  return row ? hydrateUser(row) : null;
}

export function getUserByName(username) {
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  return row ? hydrateUser(row) : null;
}

export function hydrateUser(row) {
  const profile = jsonParse(row.profile, {});
  return {
    id: row.id,
    username: row.username,
    createdAt: row.created_at,
    xp: row.xp,
    coins: row.coins,
    ...profile,
    passwordHash: row.password_hash,
    salt: row.salt,
  };
}

export function saveUser(user) {
  const { id, username, passwordHash, salt, xp, coins, ...profile } = user;
  db.prepare(
    'UPDATE users SET username = ?, xp = ?, coins = ?, profile = ? WHERE id = ?'
  ).run(username, xp ?? 0, coins ?? 0, JSON.stringify(profile), id);
}

export function insertUser(user) {
  const { id, username, passwordHash, salt, xp = 0, coins = 250, ...profile } = user;
  db.prepare(
    'INSERT INTO users (id, username, password_hash, salt, created_at, xp, coins, profile) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, username, passwordHash, salt, Date.now(), xp, coins, JSON.stringify(profile));
}

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, salt, ...rest } = user;
  return rest;
}

export function saveGame(game) {
  db.prepare(`
    INSERT INTO games (id, variant, mode, white_id, black_id, white_name, black_name, result, winner, pgn, final_fen, time_control, rated, started_at, ended_at, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      result = excluded.result, winner = excluded.winner, pgn = excluded.pgn,
      final_fen = excluded.final_fen, ended_at = excluded.ended_at, details = excluded.details
  `).run(
    game.id, game.variant, game.mode, game.whiteId, game.blackId, game.whiteName, game.blackName,
    game.result, game.winner, game.pgn, game.finalFen, JSON.stringify(game.timeControl || null),
    game.rated ? 1 : 0, game.startedAt, game.endedAt, JSON.stringify(game.details || {})
  );
}

export function getUserGames(userId, limit = 30) {
  const rows = db.prepare(`
    SELECT * FROM games WHERE white_id = ? OR black_id = ? ORDER BY started_at DESC LIMIT ?
  `).all(userId, userId, limit);
  return rows.map(rowToGame);
}

export function getRecentGames(limit = 50) {
  const rows = db.prepare('SELECT * FROM games WHERE result IS NOT NULL ORDER BY started_at DESC LIMIT ?').all(limit);
  return rows.map(rowToGame);
}

export function getGameById(id) {
  const row = db.prepare('SELECT * FROM games WHERE id = ?').get(id);
  return row ? rowToGame(row) : null;
}

export function getFinishedGamesSince(since) {
  const rows = db.prepare('SELECT * FROM games WHERE result IS NOT NULL AND ended_at >= ? ORDER BY ended_at DESC').all(since);
  return rows.map(rowToGame);
}

function rowToGame(row) {
  return {
    id: row.id,
    variant: row.variant,
    mode: row.mode,
    whiteId: row.white_id,
    blackId: row.black_id,
    whiteName: row.white_name,
    blackName: row.black_name,
    result: row.result,
    winner: row.winner,
    pgn: row.pgn,
    finalFen: row.final_fen,
    timeControl: jsonParse(row.time_control, null),
    rated: !!row.rated,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    details: jsonParse(row.details, {}),
  };
}

export function saveLiveGame(roomCode, state) {
  db.prepare(`
    INSERT INTO live_games (room_code, state, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(room_code) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at
  `).run(roomCode, JSON.stringify(state), Date.now());
}

export function loadLiveGames() {
  const rows = db.prepare('SELECT * FROM live_games').all();
  return rows.map((r) => jsonParse(r.state, null)).filter(Boolean);
}

export function deleteLiveGame(roomCode) {
  db.prepare('DELETE FROM live_games WHERE room_code = ?').run(roomCode);
}

export function getChallengeRow(userId, day) {
  return db.prepare('SELECT data FROM challenges WHERE user_id = ? AND day = ?').get(userId, day);
}

export function saveChallengeRow(userId, day, data) {
  db.prepare(`
    INSERT INTO challenges (user_id, day, data) VALUES (?, ?, ?)
    ON CONFLICT(user_id, day) DO UPDATE SET data = excluded.data
  `).run(userId, day, JSON.stringify(data));
}
