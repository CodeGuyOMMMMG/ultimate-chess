import crypto from 'node:crypto';
import { Chess } from 'chess.js';
import { Match, TIME_CONTROLS, VARIANTS } from './match.js';
import { getBot } from './bots.js';
import { loadLiveGames, saveLiveGame, deleteLiveGame } from './db.js';

export const BOT_USER_PREFIX = 'bot_';

/**
 * Validates a position supplied by a client for Custom Armies.
 * Requires exactly one king per side and a board chess.js can load.
 */
export function validateCustomFen(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return { error: 'Missing position' };
  const board = raw.trim().split(/\s+/)[0];
  if (!/^[rnbqkpRNBQKP1-8/]+$/.test(board) || board.split('/').length !== 8) {
    return { error: 'That position is malformed' };
  }
  const fen = `${board} w - - 0 1`;
  try {
    const g = new Chess(fen);
    let whiteKings = 0;
    let blackKings = 0;
    let whitePieces = 0;
    let blackPieces = 0;
    for (const row of g.board()) {
      for (const sq of row) {
        if (!sq) continue;
        if (sq.type === 'k') (sq.color === 'w' ? whiteKings++ : blackKings++);
        if (sq.color === 'w') whitePieces++;
        else blackPieces++;
      }
    }
    if (whiteKings !== 1 || blackKings !== 1) return { error: 'Each side needs exactly one king' };
    if (whitePieces < 2 || blackPieces < 2) return { error: 'Both sides need at least a king and one piece' };
    return { fen };
  } catch {
    return { error: 'That position is not valid chess' };
  }
}

export function botUser(bot) {
  return {
    id: `${BOT_USER_PREFIX}${bot.id}`,
    username: bot.name,
    isBot: true,
    botId: bot.id,
    rating: bot.rating,
    avatar: bot.avatar,
  };
}

function randomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
  return code;
}

function guestProfile(id, username) {
  return { id, username, isGuest: true, rating: 1200, avatar: '♞' };
}

/**
 * Owns every live match: casual rooms, matchmade games, bot games, spectators,
 * matchmaking queues, and persisted state for reconnects / server restarts.
 */
export class GameManager {
  constructor({ onGameUpdate = () => {}, onGameEnd = () => {} } = {}) {
    this.matches = new Map(); // id -> Match
    this.byRoom = new Map(); // roomCode -> Match
    this.queue = []; // matchmaking entries
    this.userMatch = new Map(); // userId -> matchId
    this.onGameUpdate = onGameUpdate;
    this.onGameEnd = onGameEnd;
    this.clockTimer = setInterval(() => this.tick(), 1000);
    this.clockTimer.unref?.();
    for (const data of loadLiveGames()) {
      try {
        const match = Match.deserialize(data);
        if (match.result) {
          deleteLiveGame(match.roomCode);
          continue;
        }
        this.matches.set(match.id, match);
        if (match.roomCode) this.byRoom.set(match.roomCode, match);
        for (const pid of match.playerIds()) this.userMatch.set(pid, match.id);
      } catch (err) {
        console.error('Failed to restore match', err);
      }
    }
  }

  tick() {
    const now = Date.now();
    for (const match of this.matches.values()) {
      if (match.result || !match.startedAt || !match.isFiniteClock()) continue;
      const before = match.result;
      match.tickClocks(now);
      if (!before && match.result) {
        this.finish(match, 'timeout');
      }
    }
  }

  persist(match) {
    if (!match.roomCode) return;
    if (match.result) deleteLiveGame(match.roomCode);
    else saveLiveGame(match.roomCode, match.serialize());
  }

  getMatch(id) {
    return this.matches.get(id) || null;
  }

  getByRoom(code) {
    return this.byRoom.get(String(code || '').toUpperCase()) || null;
  }

  getMatchForUser(userId) {
    const id = this.userMatch.get(userId);
    return id ? this.matches.get(id) : null;
  }

  normalizeTimeControl(tc) {
    if (!tc) return { ...TIME_CONTROLS.rapid };
    if (typeof tc === 'string' && TIME_CONTROLS[tc]) return { ...TIME_CONTROLS[tc] };
    const initial = Math.max(0, Math.min(10800, Number(tc.initial) || 0));
    const increment = Math.max(0, Math.min(180, Number(tc.increment) || 0));
    return { name: tc.name || 'Custom', initial, increment };
  }

  createMatch({ host, variant = 'classic', timeControl, rated = true, privateMatch = true, chaosLevel = 'medium', color = 'random', white, black, fen }) {
    const tc = this.normalizeTimeControl(timeControl);
    const roomCode = privateMatch ? randomCode() : null;
    let whitePlayer = white;
    let blackPlayer = black;
    if (!whitePlayer && !blackPlayer && host) {
      const hostColor = color === 'white' ? 'w' : color === 'black' ? 'b' : Math.random() < 0.5 ? 'w' : 'b';
      if (hostColor === 'w') whitePlayer = host;
      else blackPlayer = host;
    }
    const match = new Match({
      id: `m_${crypto.randomUUID()}`,
      roomCode,
      variant,
      mode: 'online',
      white: whitePlayer,
      black: blackPlayer,
      timeControl: tc,
      rated,
      chaosLevel,
      seed: (Math.random() * 4294967296) >>> 0,
      fen,
    });
    this.matches.set(match.id, match);
    if (roomCode) this.byRoom.set(roomCode, match);
    for (const pid of match.playerIds()) this.userMatch.set(pid, match.id);
    this.persist(match);
    return match;
  }

  joinMatch(match, user, { asSpectator = false } = {}) {
    if (asSpectator || (match.white && match.black)) {
      match.spectators.add(user.id);
      return { role: 'spectator' };
    }
    if (match.white?.id === user.id) return { role: 'white' };
    if (match.black?.id === user.id) return { role: 'black' };
    if (!match.white) {
      match.white = user;
      this.userMatch.set(user.id, match.id);
      this.maybeStart(match);
      this.persist(match);
      return { role: 'white' };
    }
    if (!match.black) {
      match.black = user;
      this.userMatch.set(user.id, match.id);
      this.maybeStart(match);
      this.persist(match);
      return { role: 'black' };
    }
    match.spectators.add(user.id);
    return { role: 'spectator' };
  }

  maybeStart(match) {
    if (match.bothPresent() && !match.startedAt && !match.result) {
      match.start();
    }
  }

  leaveSpectator(match, userId) {
    match.spectators.delete(userId);
  }

  createBotGame({ user, botId, color = 'white', variant = 'classic', timeControl, chaosLevel = 'medium', fen }) {
    const bot = getBot(botId);
    if (!bot) throw new Error('Unknown bot');
    const botSide = botUser(bot);
    const hostColor = color === 'black' ? 'b' : color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : 'w';
    const match = new Match({
      id: `m_${crypto.randomUUID()}`,
      variant,
      mode: 'bot',
      white: hostColor === 'w' ? user : botSide,
      black: hostColor === 'w' ? botSide : user,
      timeControl: this.normalizeTimeControl(timeControl || TIME_CONTROLS.rapid),
      rated: false,
      chaosLevel,
      seed: (Math.random() * 4294967296) >>> 0,
      fen,
    });
    match.bot = { id: bot.id, color: hostColor === 'w' ? 'b' : 'w', config: bot };
    this.matches.set(match.id, match);
    this.userMatch.set(user.id, match.id);
    match.start();
    return match;
  }

  finish(match, reason) {
    if (match.finishedEmitted) return;
    match.finishedEmitted = true;
    if (match.roomCode) deleteLiveGame(match.roomCode);
    this.onGameEnd(match, reason || match.resultReason);
  }

  removeMatch(match) {
    this.matches.delete(match.id);
    if (match.roomCode) this.byRoom.delete(match.roomCode);
    for (const pid of match.playerIds()) {
      if (this.userMatch.get(pid) === match.id) this.userMatch.delete(pid);
    }
    if (match.roomCode) deleteLiveGame(match.roomCode);
  }

  // ---------- Matchmaking ----------
  joinQueue(entry) {
    const existing = this.queue.find((q) => q.userId === entry.userId);
    if (existing) return existing;
    const queued = { ...entry, joinedAt: Date.now() };
    this.queue.push(queued);
    this.tryPair();
    return queued;
  }

  leaveQueue(userId) {
    this.queue = this.queue.filter((q) => q.userId !== userId);
  }

  tryPair() {
    const groups = new Map();
    for (const q of this.queue) {
      const key = `${q.timeControlKey}:${q.variant}:${q.rated ? 'r' : 'c'}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(q);
    }
    for (const group of groups.values()) {
      while (group.length >= 2) {
        // Closest ratings first
        group.sort((a, b) => a.rating - b.rating);
        // allow widening after 10 seconds
        let pairIdx = -1;
        for (let i = 0; i < group.length - 1; i++) {
          const diff = group[i + 1].rating - group[i].rating;
          const waited = Math.max(Date.now() - group[i].joinedAt, Date.now() - group[i + 1].joinedAt);
          const tolerance = waited > 15000 ? 9999 : 250 + waited / 100;
          if (diff <= tolerance) {
            pairIdx = i;
            break;
          }
        }
        if (pairIdx < 0) break;
        const a = group[pairIdx];
        const b = group[pairIdx + 1];
        group.splice(pairIdx, 2);
        this.queue = this.queue.filter((q) => q.userId !== a.userId && q.userId !== b.userId);
        const white = Math.random() < 0.5 ? a : b;
        const black = white === a ? b : a;
        const match = this.createMatch({
          host: null,
          variant: a.variant,
          timeControl: a.timeControl,
          rated: a.rated,
          privateMatch: false,
          chaosLevel: a.chaosLevel || 'medium',
          white: white.user,
          black: black.user,
        });
        match.start();
        this.onMatched?.(match, a, b);
      }
    }
  }

  summaryForLobby() {
    const publicMatches = [];
    for (const match of this.matches.values()) {
      if (match.result || match.mode !== 'online' || match.roomCode) continue;
      publicMatches.push({
        ...match.summary(),
        spectatorCount: match.spectators.size,
      });
    }
    return {
      openRooms: [...this.matches.values()]
        .filter((m) => m.roomCode && !m.result && !m.bothPresent())
        .map((m) => ({ roomCode: m.roomCode, variant: m.variant, host: m.white?.username || m.black?.username || 'Open', createdAt: m.createdAt })),
      liveGames: publicMatches,
      queued: this.queue.length,
    };
  }
}

export { TIME_CONTROLS, VARIANTS };
