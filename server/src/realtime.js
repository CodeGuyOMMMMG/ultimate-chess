import { getUserById } from './db.js';
import { GameManager, TIME_CONTROLS, validateCustomFen } from './game-manager.js';
import { playBotMove, botChatter } from './bot-engine.js';
import { settleGame } from './game-service.js';
import { getBot } from './bots.js';
import { search, engineBusy } from './engine.js';
import { classifyMove } from './match.js';
import { Chess } from 'chess.js';

const COLORS = ['w', 'b'];

function materialForFen(fen, color) {
  try {
    let sum = 0;
    const g = new Chess(fen, { skipValidation: true });
    for (const row of g.board()) {
      for (const sq of row) {
        if (sq && sq.color === color) sum += { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[sq.type];
      }
    }
    return sum;
  } catch {
    return 0;
  }
}

function cpForMover(result, moverColor) {
  if (!result) return 0;
  const raw = result.mate != null ? (result.mate > 0 ? 10000 - result.mate * 10 : -10000 - result.mate * 10) : (result.score ?? 0);
  return moverColor === 'w' ? raw : -raw;
}

/**
 * Background Stockfish check of the last played move, used for the in-game
 * brilliant/blunder notifications. Runs asynchronously so it never delays play.
 */
async function analyzeLastMove(match, io) {
  if (match.variant === 'chaos') return;
  if (match.qualityBusy) return;
  if (match.timeControl.initial > 0 && match.timeControl.initial < 180) return; // keep bullet snappy
  if (engineBusy()) return; // never delay a waiting player or bot
  const index = match.moveLog.length - 1;
  const entry = match.moveLog[index];
  if (!entry || entry.quality) return;
  const beforeFen = index > 0 ? match.moveLog[index - 1].fen : match.initialFen;
  const afterFen = entry.fen;
  if (!beforeFen || !afterFen) return;
  match.qualityBusy = true;
  try {
    // A fixed time budget keeps this cheap on slow hosts (e.g. free Render).
    const before = await search(beforeFen, { movetime: 400, multipv: 1 });
    const after = await search(afterFen, { movetime: 300, multipv: 1 });
    if (!before || !after) return;
    const moverColor = entry.color;
    const opponentColor = moverColor === 'w' ? 'b' : 'w';
    const beforeCp = cpForMover(before, moverColor);
    // After the move the opponent is to move, so their engine score is inverted for us.
    const afterCp = -cpForMover(after, opponentColor);
    const playedUci = entry.from + entry.to + (entry.promotion || '');
    const isBestMove = before.bestMove === playedUci || before.bestMove === entry.from + entry.to;
    const materialBefore = materialForFen(beforeFen, moverColor);
    const materialAfter = materialForFen(afterFen, moverColor);
    const isSacrifice = materialAfter < materialBefore - 0.5 && afterCp > -100;
    const label = isSacrifice && afterCp >= beforeCp - 150
      ? 'brilliant'
      : classifyMove({
        beforeEval: beforeCp,
        afterEval: afterCp,
        bestEval: beforeCp,
        isBestMove,
        isSacrifice,
        mateBefore: before.mate != null,
      });
    const loss = isBestMove ? 0 : Math.max(0, beforeCp - afterCp);
    const explanation = label === 'brilliant'
      ? '(sacrifices material and keeps the advantage)'
      : label === 'blunder'
        ? `(the evaluation dropped by ${(loss / 100).toFixed(1)})`
        : '';
    const payload = { label, san: entry.san, color: moverColor, loss: Math.round(loss), explanation };
    entry.quality = payload;
    io.to(`game:${match.id}`).emit('game:move-quality', payload);
  } catch (err) {
    // Engine issues must never break a game.
    console.error('quality analysis failed', err?.message);
  } finally {
    match.qualityBusy = false;
  }
}

export function attachRealtime(io) {
  const manager = new GameManager({
    onGameEnd: (match, reason) => {
      const updates = settleGame(match);
      const state = match.fullState();
      io.to(`game:${match.id}`).emit('game:ended', {
        game: state,
        reason,
        updates,
      });
      for (const pid of match.playerIds()) {
        const update = updates.find((u) => u.userId === pid);
        if (update) io.to(`user:${pid}`).emit('progress:update', update);
      }
      io.to('lobby').emit('lobby:update', manager.summaryForLobby());
      setTimeout(() => manager.removeMatch(match), 1000 * 60 * 15);
    },
  });
  manager.onMatched = (match, a, b) => {
    for (const entry of [a, b]) {
      const sockets = [...(io.sockets.sockets.values())].filter((s) => s.data.user?.id === entry.userId);
      for (const s of sockets) {
        s.leave('matchmaking');
        s.join(`game:${match.id}`);
        s.data.matchId = match.id;
        io.to(s.id).emit('matchmaking:found', { game: match.fullState() });
      }
      io.to(`user:${entry.userId}`).emit('matchmaking:found', { game: match.fullState() });
    }
    io.to(`game:${match.id}`).emit('game:state', match.fullState());
    io.to('lobby').emit('lobby:update', manager.summaryForLobby());
  };

  const broadcastState = (match) => {
    io.to(`game:${match.id}`).emit('game:state', match.fullState());
    manager.persist(match);
  };

  const handleBotTurn = async (match) => {
    if (!match.bot || match.result) return;
    try {
      const move = await playBotMove(match, {
        onUpdate: () => {
          try {
            broadcastState(match);
          } catch (err) {
            console.error('Failed to broadcast bot move:', err);
          }
          if (match.result) manager.finish(match, match.resultReason);
        },
      });
      if (!move) return;
    } catch (err) {
      console.error('Bot turn crashed:', err);
      return;
    }
    setTimeout(() => handleBotTurn(match), 200);
  };
  manager.handleBotTurn = handleBotTurn;

  // Watchdog: a bot turn can never hang the game. If the bot owes a move and
  // nothing has happened for a while, the stuck state is cleared and a legal
  // move is played so the game always continues.
  const watchdog = setInterval(() => {
    const now = Date.now();
    for (const match of manager.matches.values()) {
      if (!match.bot || match.result) continue;
      const botTurn = match.bonusMove ? match.bonusMove === match.bot.color : match.activeColor === match.bot.color;
      if (!botTurn) {
        match.bot.stuckSince = null;
        continue;
      }
      if (match.bot.thinking && match.bot.thinkingSince && now - match.bot.thinkingSince > 45000) {
        console.warn('Bot watchdog: clearing a stuck search', match.id);
        match.bot.thinking = false;
        match.bot.thinkingSince = null;
      }
      if (match.bot.thinking) {
        match.bot.stuckSince = null;
        continue;
      }
      if (!match.bot.stuckSince) {
        match.bot.stuckSince = now;
        continue;
      }
      if (now - match.bot.stuckSince < 12000) continue;
      match.bot.stuckSince = null;
      const legal = match.legalMovesSafe();
      if (!legal.length) continue;
      console.warn('Bot watchdog: forcing a move', match.id, match.game.fen());
      const choice = legal[Math.floor(Math.random() * legal.length)];
      match.tryMove({ from: choice.from, to: choice.to, promotion: 'q' }, match.bot.color);
      try {
        broadcastState(match);
      } catch (err) {
        console.error('watchdog broadcast failed', err);
      }
      if (match.result) manager.finish(match, match.resultReason);
    }
  }, 3000);
  watchdog.unref?.();

  const requireUser = (socket) => socket.data.user;

  io.on('connection', (socket) => {
    socket.data.user = null;
    socket.data.matchId = null;
    socket.on('disconnect', () => {
      const userId = socket.data.user?.id;
      if (!userId) return;
      const stillConnected = [...io.sockets.sockets.values()].some((s) => s.id !== socket.id && s.data.user?.id === userId);
      if (stillConnected) return;
      manager.leaveQueue(userId);
      const match = manager.getMatchForUser(userId);
      if (match && !match.result) {
        const color = match.colorOf(userId);
        io.to(`game:${match.id}`).emit('presence:update', { userId, color, online: false });
        io.to(`user:${userId}`).emit('presence:self', { matchId: match.id, color });
      }
    });

    socket.on('auth', (payload, cb) => {
      const user = payload?.userId ? getUserById(payload.userId) : null;
      if (!user || user.banned) {
        cb?.({ ok: false, error: user?.banned ? 'This account is banned' : 'Unknown user' });
        return;
      }
      socket.data.user = user;
      socket.join(`user:${user.id}`);
      socket.join('lobby');
      const match = manager.getMatchForUser(user.id);
      if (match) {
        socket.join(`game:${match.id}`);
        socket.data.matchId = match.id;
      }
      cb?.({ ok: true, user: { id: user.id, username: user.username }, match: match ? match.fullState() : null });
      socket.emit('lobby:update', manager.summaryForLobby());
    });

    socket.on('lobby:subscribe', () => {
      socket.join('lobby');
      socket.emit('lobby:update', manager.summaryForLobby());
    });

    socket.on('lobby:list', (cb) => {
      cb?.({ ok: true, ...manager.summaryForLobby() });
    });

    // ---------- Casual rooms ----------
    socket.on('room:create', (payload, cb) => {
      const user = requireUser(socket);
      if (!user) return cb?.({ ok: false, error: 'Not signed in' });
      const current = manager.getMatchForUser(user.id);
      if (current && !current.result) return cb?.({ ok: false, error: 'You are already in a game' });
      const variant = payload?.variant || 'classic';
      let fen;
      if (variant === 'custom') {
        const validated = validateCustomFen(payload?.fen);
        if (validated.error) return cb?.({ ok: false, error: validated.error });
        fen = validated.fen;
      }
      const match = manager.createMatch({
        host: user,
        variant,
        timeControl: payload?.timeControl || TIME_CONTROLS.rapid,
        rated: variant === 'custom' ? false : payload?.rated !== false,
        privateMatch: payload?.private !== false,
        chaosLevel: payload?.chaosLevel || 'medium',
        color: payload?.color || 'random',
        fen,
      });
      socket.join(`game:${match.id}`);
      socket.data.matchId = match.id;
      cb?.({ ok: true, game: match.fullState() });
      io.to('lobby').emit('lobby:update', manager.summaryForLobby());
    });

    socket.on('room:join', (payload, cb) => {
      const user = requireUser(socket);
      if (!user) return cb?.({ ok: false, error: 'Not signed in' });
      const match = manager.getByRoom(payload?.roomCode);
      if (!match) return cb?.({ ok: false, error: 'Room not found' });
      if (match.result) return cb?.({ ok: false, error: 'That game is over' });
      const current = manager.getMatchForUser(user.id);
      if (current && current.id !== match.id && !current.result) {
        return cb?.({ ok: false, error: 'You are already in a game' });
      }
      const { role } = manager.joinMatch(match, user);
      socket.join(`game:${match.id}`);
      socket.data.matchId = match.id;
      cb?.({ ok: true, role, game: match.fullState() });
      io.to(`game:${match.id}`).emit('room:playerJoined', {
        userId: user.id,
        username: user.username,
        role,
      });
      io.to(`game:${match.id}`).emit('game:state', match.fullState());
      io.to(`game:${match.id}`).emit('chat:message', {
        system: true,
        text: `${user.username} joined as ${role}`,
        at: Date.now(),
      });
      if (role !== 'spectator') handleBotTurn(match);
      io.to('lobby').emit('lobby:update', manager.summaryForLobby());
    });

    socket.on('game:join', (payload, cb) => {
      const user = requireUser(socket);
      if (!user) return cb?.({ ok: false, error: 'Not signed in' });
      const match = manager.getMatch(payload?.matchId);
      if (!match) return cb?.({ ok: false, error: 'Game not found' });
      socket.join(`game:${match.id}`);
      socket.data.matchId = match.id;
      const role = match.colorOf(user.id) || (match.spectators.has(user.id) ? 'spectator' : null);
      cb?.({ ok: true, role, game: match.fullState() });
    });

    socket.on('game:leave', () => {
      const user = requireUser(socket);
      if (!user) return;
      const match = manager.getMatchForUser(user.id);
      if (match) {
        manager.leaveSpectator(match, user.id);
        if (match.spectators.has(user.id)) {
          socket.leave(`game:${match.id}`);
          return;
        }
        if (!match.result && match.mode === 'bot') {
          // Leaving a bot game forfeits it.
          const color = match.colorOf(user.id);
          if (color && match.startedAt) {
            match.resign(color);
            manager.finish(match, 'abandoned');
          }
        }
      }
      socket.data.matchId = null;
    });

    // ---------- Moves ----------
    socket.on('game:move', (payload, cb) => {
      const user = requireUser(socket);
      if (!user) return cb?.({ ok: false, error: 'Not signed in' });
      const match = manager.getMatch(payload?.matchId);
      if (!match) return cb?.({ ok: false, error: 'Game not found' });
      const color = match.colorOf(user.id);
      if (!color) return cb?.({ ok: false, error: 'You are not a player in this game' });
      if (!match.startedAt && match.bothPresent()) match.start();
      if (!match.startedAt) return cb?.({ ok: false, error: 'Game has not started' });
      const res = match.tryMove(payload?.move || {}, color);
      if (!res.ok) return cb?.(res);
      cb?.({ ok: true, move: res.move, events: res.events });
      broadcastState(match);
      if (match.result) {
        manager.finish(match, match.resultReason);
        return;
      }
      // The bot moves first so it never waits behind background analysis.
      handleBotTurn(match);
      void analyzeLastMove(match, io);
    });

    // ---------- Clocks ----------
    socket.on('game:clock', (payload, cb) => {
      const match = manager.getMatch(payload?.matchId);
      if (!match) return cb?.({ ok: false });
      const before = match.result;
      match.tickClocks();
      if (!before && match.result) manager.finish(match, match.resultReason);
      cb?.({ ok: true, clocks: match.clockSnapshot(), active: match.activeColor });
    });

    // ---------- Draw / resign / rematch ----------
    socket.on('game:draw-offer', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match) return cb?.({ ok: false });
      const color = match.colorOf(user.id);
      if (!color || match.result) return cb?.({ ok: false });
      match.drawOffer = color;
      io.to(`game:${match.id}`).emit('game:draw-offer', { color });
      io.to(`game:${match.id}`).emit('game:state', match.fullState());
      cb?.({ ok: true });
    });

    socket.on('game:draw-response', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match || !match.drawOffer) return cb?.({ ok: false });
      const color = match.colorOf(user.id);
      if (!color || color === match.drawOffer) return cb?.({ ok: false, error: 'Cannot respond to your own offer' });
      if (payload?.accept) {
        match.agreeDraw();
        manager.finish(match, 'agreement');
      } else {
        match.drawOffer = null;
        io.to(`game:${match.id}`).emit('game:draw-declined', { color });
        broadcastState(match);
      }
      cb?.({ ok: true });
    });

    socket.on('game:resign', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match) return cb?.({ ok: false });
      const color = match.colorOf(user.id);
      if (!color || match.result) return cb?.({ ok: false });
      match.resign(color);
      cb?.({ ok: true });
      manager.finish(match, 'resignation');
    });

    socket.on('game:takeback-request', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match || match.rated || match.mode !== 'online') return cb?.({ ok: false, error: 'Takebacks are only available in casual online games' });
      const color = match.colorOf(user.id);
      if (!color || match.result) return cb?.({ ok: false });
      match.takebackPending = color;
      io.to(`game:${match.id}`).emit('game:takeback-request', { color });
      cb?.({ ok: true });
    });

    socket.on('game:takeback-response', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match || !match.takebackPending) return cb?.({ ok: false });
      const color = match.colorOf(user.id);
      if (!color || color === match.takebackPending) return cb?.({ ok: false });
      if (payload?.accept) {
        match.game.undo();
        match.game.undo();
        match.moveLog.pop();
        match.moveLog.pop();
        match.takebackPending = null;
        match.bonusMove = null;
        broadcastState(match);
      } else {
        match.takebackPending = null;
        io.to(`game:${match.id}`).emit('game:takeback-declined', { color });
      }
      cb?.({ ok: true });
    });

    socket.on('game:rematch', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match || !match.result) return cb?.({ ok: false });
      const color = match.colorOf(user.id);
      if (!color) return cb?.({ ok: false });
      match.rematchOffer = color;
      io.to(`game:${match.id}`).emit('game:rematch-offer', { color });
      io.to(`game:${match.id}`).emit('game:state', match.fullState());
      cb?.({ ok: true });
    });

    socket.on('game:rematch-accept', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match || !match.result || !match.rematchOffer) return cb?.({ ok: false });
      const color = match.colorOf(user.id);
      if (!color || color === match.rematchOffer) return cb?.({ ok: false });
      const newMatch = manager.createMatch({
        host: null,
        variant: match.variant,
        timeControl: match.timeControl,
        rated: match.rated && match.mode === 'online',
        privateMatch: true,
        chaosLevel: match.chaosLevel,
        white: match.black,
        black: match.white,
      });
      newMatch.start();
      manager.removeMatch(match);
      for (const player of [newMatch.white, newMatch.black]) {
        if (!player) continue;
        manager.userMatch.set(player.id, newMatch.id);
        io.to(`user:${player.id}`).emit('game:rematch-started', { game: newMatch.fullState() });
      }
      cb?.({ ok: true, game: newMatch.fullState() });
    });

    // ---------- Chat ----------
    socket.on('chat:send', (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match) return cb?.({ ok: false });
      const text = String(payload?.text || '').slice(0, 500).trim();
      if (!text) return cb?.({ ok: false });
      const msg = { userId: user.id, username: user.username, text, at: Date.now() };
      match.chat.push(msg);
      io.to(`game:${match.id}`).emit('chat:message', msg);
      cb?.({ ok: true });
    });

    // ---------- Matchmaking ----------
    socket.on('matchmaking:join', (payload, cb) => {
      const user = requireUser(socket);
      if (!user) return cb?.({ ok: false, error: 'Not signed in' });
      const current = manager.getMatchForUser(user.id);
      if (current && !current.result) return cb?.({ ok: false, error: 'Finish your current game first' });
      const tc = payload?.timeControl || TIME_CONTROLS.blitz;
      const entry = manager.joinQueue({
        userId: user.id,
        user: { id: user.id, username: user.username, rating: user.stats?.ratings?.[`${payload?.variant || 'classic'}_${tc.name?.toLowerCase() || 'blitz'}`] ?? 1200 },
        timeControl: tc,
        timeControlKey: `${tc.initial}+${tc.increment}`,
        variant: payload?.variant || 'classic',
        rated: payload?.rated !== false,
        chaosLevel: payload?.chaosLevel || 'medium',
        rating: user.stats?.ratings?.[`${payload?.variant || 'classic'}_${tc.name?.toLowerCase() || 'blitz'}`] ?? 1200,
      });
      socket.join('matchmaking');
      cb?.({ ok: true, queued: true, entry: { joinedAt: entry.joinedAt } });
      io.to('lobby').emit('lobby:update', manager.summaryForLobby());
    });

    socket.on('matchmaking:cancel', (payload, cb) => {
      const user = requireUser(socket);
      if (user) manager.leaveQueue(user.id);
      socket.leave('matchmaking');
      cb?.({ ok: true });
    });

    // ---------- Bot games ----------
    socket.on('bot:start', (payload, cb) => {
      const user = requireUser(socket);
      if (!user) return cb?.({ ok: false, error: 'Not signed in' });
      const bot = getBot(payload?.botId);
      if (!bot) return cb?.({ ok: false, error: 'Unknown bot' });
      const current = manager.getMatchForUser(user.id);
      if (current && !current.result) {
        if (current.mode === 'bot') manager.removeMatch(current);
        else return cb?.({ ok: false, error: 'Finish your current game first' });
      }
      const variant = payload?.variant || 'classic';
      let fen;
      if (variant === 'custom') {
        const validated = validateCustomFen(payload?.fen);
        if (validated.error) return cb?.({ ok: false, error: validated.error });
        fen = validated.fen;
      }
      const match = manager.createBotGame({
        user,
        botId: bot.id,
        color: payload?.color || 'white',
        variant,
        timeControl: payload?.timeControl || TIME_CONTROLS.unlimited,
        chaosLevel: payload?.chaosLevel || 'medium',
        fen,
      });
      socket.join(`game:${match.id}`);
      socket.data.matchId = match.id;
      cb?.({ ok: true, game: match.fullState() });
      const hello = botChatter(bot, 'hello');
      if (hello) {
        match.chat.push({ system: true, username: bot.name, text: hello, at: Date.now() });
        io.to(`game:${match.id}`).emit('chat:message', match.chat.at(-1));
      }
      handleBotTurn(match);
    });

    socket.on('bot:hint', async (payload, cb) => {
      const user = requireUser(socket);
      const match = manager.getMatch(payload?.matchId);
      if (!user || !match) return cb?.({ ok: false });
      const { search } = await import('./engine.js');
      const res = await search(match.game.fen(), { depth: 12, multipv: 1 });
      cb?.({ ok: true, hint: res });
    });
  });

  return manager;
}
