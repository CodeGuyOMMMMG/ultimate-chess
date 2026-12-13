// End-to-end multiplayer smoke test: two independent socket clients play a game
// through the real server, including illegal-move rejection, clocks, draw offers,
// resignation, and reconnect state restoration.
import { io } from 'socket.io-client';

const BASE = process.env.BASE || 'http://localhost:3001';

const post = async (path, body) => {
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.status);
  return data;
};

const connect = (userId) => new Promise((resolve) => {
  const socket = io(BASE, { transports: ['websocket'] });
  socket.on('connect', () => {
    socket.emit('auth', { userId }, (res) => resolve({ socket, res }));
  });
});

const emit = (socket, event, payload) => new Promise((resolve) => {
  socket.timeout(8000).emit(event, payload, (err, res) => resolve(err ? { ok: false, error: 'timeout' } : res));
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const until = async (fn, timeout = 10000, label = 'condition') => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = fn();
    if (value) return value;
    await sleep(50);
  }
  throw new Error(`timeout waiting for ${label}`);
};

// Continuously records the latest game:state per match for each socket.
const trackStates = (socket) => {
  const latest = new Map();
  socket.on('game:state', (state) => latest.set(state.id, state));
  return latest;
};

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? `  (${extra})` : ''}`);
  if (!cond) failures++;
};

const a = await post('/api/auth/guest', { username: 'Alice' });
const b = await post('/api/auth/guest', { username: 'Bob' });
const { socket: sa } = await connect(a.user.id);
const { socket: sb } = await connect(b.user.id);
const statesA = trackStates(sa);
const statesB = trackStates(sb);

// Room creation
const created = await emit(sa, 'room:create', { variant: 'classic', timeControl: { initial: 120, increment: 1 }, rated: false, private: true, color: 'white' });
check('room created', created.ok && created.game.roomCode, created.game?.roomCode);
const roomCode = created.game.roomCode;
const matchId = created.game.id;

// Joining
const joined = await emit(sb, 'room:join', { roomCode });
check('second player joined as black', joined.ok && joined.role === 'black', joined.role);

// State sync: both see the game started
const stateA = await until(() => statesA.get(matchId)?.startedAt && statesA.get(matchId), 10000, 'white state');
const stateB = await until(() => statesB.get(matchId)?.startedAt && statesB.get(matchId), 10000, 'black state');
check('both players see started game', !!stateA.startedAt && !!stateB.startedAt);
check('same initial fen', stateA.fen === stateB.fen, stateA.fen);

// White moves, both receive update
const mv = await emit(sa, 'game:move', { matchId, move: { from: 'e2', to: 'e4' } });
check('white move accepted', mv.ok, mv.error);
const afterA = await until(() => statesA.get(matchId)?.moves?.length === 1 && statesA.get(matchId), 8000, 'white move state');
const afterB = await until(() => statesB.get(matchId)?.moves?.length === 1 && statesB.get(matchId), 8000, 'black move state');
check('both clients got the move', afterA.moves.length === 1 && afterB.moves.length === 1);
check('both boards identical', afterA.fen === afterB.fen, afterA.fen);
check('turn passed to black', afterA.turn === 'b');

// Illegal: black tries to move white's piece / out of turn
const bad1 = await emit(sb, 'game:move', { matchId, move: { from: 'g1', to: 'f3' } });
check('black cannot move white piece', !bad1.ok, bad1.error);
const bad2 = await emit(sa, 'game:move', { matchId, move: { from: 'd2', to: 'd4' } });
check('white cannot move out of turn', !bad2.ok, bad2.error);
const bad3 = await emit(sb, 'game:move', { matchId, move: { from: 'e7', to: 'e4' } });
check('illegal move rejected', !bad3.ok, bad3.error);
const okBlack = await emit(sb, 'game:move', { matchId, move: { from: 'e7', to: 'e5' } });
check('black legal move accepted', okBlack.ok, okBlack.error);

// Spectator
const c = await post('/api/auth/guest', { username: 'Carol' });
const { socket: sc } = await connect(c.user.id);
const spec = await emit(sc, 'room:join', { roomCode });
check('third user joins as spectator', spec.ok && spec.role === 'spectator', spec.role);

// Clock sync
const clock = await emit(sa, 'game:clock', { matchId });
check('clock synced', clock.ok && typeof clock.clocks?.w === 'number', JSON.stringify(clock.clocks));

// Draw offer + decline
const offer = await emit(sb, 'game:draw-offer', { matchId });
check('draw offered', offer.ok);
const declined = await emit(sa, 'game:draw-response', { matchId, accept: false });
check('draw declined', declined.ok);

// Chat
const chatMsg = await emit(sb, 'chat:send', { matchId, text: 'Good game!' });
check('chat sent', chatMsg.ok);

// Takeback in a casual game
const tbReq = await emit(sa, 'game:takeback-request', { matchId });
check('takeback requested', tbReq.ok, tbReq.error);

// Reconnect: Bob disconnects, reconnects, and gets the full match back
sb.disconnect();
await sleep(400);
const { socket: sb2, res: rejoin } = await connect(b.user.id);
const statesB2 = trackStates(sb2);
check('reconnect restores active match', !!rejoin.match && rejoin.match.id === matchId, rejoin.match?.fen);
check('reconnected state matches live board', rejoin.match?.moves?.length === 2);

// Resignation ends the game
const endedPromise = new Promise((resolve) => sb2.once('game:ended', resolve));
const resign = await emit(sb2, 'game:resign', { matchId });
check('resign accepted', resign.ok);
const endPayload = await Promise.race([endedPromise, sleep(8000).then(() => null)]);
check('game ended with white winning', endPayload?.game.result === '1-0' && endPayload?.game.winner === 'w', endPayload?.game.result);
check('progress updates include winner', Array.isArray(endPayload?.updates) && endPayload.updates.some((u) => u.ratingChange !== undefined || u.xpGain));

// Cannot join a finished game
const joinEnded = await emit(sc, 'room:join', { roomCode });
check('cannot join finished game', !joinEnded.ok, joinEnded.error);

// Matchmaking: two players queue and get paired
const d = await post('/api/auth/guest', { username: 'Dana' });
const e = await post('/api/auth/guest', { username: 'Eli' });
const { socket: sd } = await connect(d.user.id);
const { socket: se } = await connect(e.user.id);
let foundD = null;
let foundE = null;
sd.on('matchmaking:found', (p) => { foundD = p; });
se.on('matchmaking:found', (p) => { foundE = p; });
const qd = await emit(sd, 'matchmaking:join', { variant: 'classic', timeControl: { name: 'Blitz', initial: 180, increment: 2 }, rated: true });
const qe = await emit(se, 'matchmaking:join', { variant: 'classic', timeControl: { name: 'Blitz', initial: 180, increment: 2 }, rated: true });
check('both queued', qd.ok && qe.ok);
await until(() => foundD && foundE, 10000, 'matchmaking pair');
check('matchmaking paired both players', foundD.game.id === foundE.game.id, foundD.game.id);

// Bot game flow
const f = await post('/api/auth/guest', { username: 'Fay' });
const { socket: sf } = await connect(f.user.id);
const statesF = trackStates(sf);
const botStart = await emit(sf, 'bot:start', { botId: 'pebble', color: 'white', variant: 'classic', timeControl: { initial: 0, increment: 0 } });
check('bot game started', botStart.ok && botStart.game.id, botStart.error);
const botMatch = botStart.game.id;
const humanMove = await emit(sf, 'game:move', { matchId: botMatch, move: { from: 'e2', to: 'e4' } });
check('human move in bot game', humanMove.ok, humanMove.error);
const botReplied = await until(() => statesF.get(botMatch)?.moves?.length >= 2 && statesF.get(botMatch), 25000, 'bot reply');
check('bot replied', botReplied.moves.length >= 2, `moves: ${botReplied.moves.length} last: ${botReplied.moves.at(-1)?.san}`);
const humanMove2 = await emit(sf, 'game:move', { matchId: botMatch, move: { from: 'g1', to: 'f3' } });
check('human second move', humanMove2.ok, humanMove2.error);
const botReplied2 = await until(() => statesF.get(botMatch)?.moves?.length >= 4 && statesF.get(botMatch), 25000, 'bot reply 2');
check('bot replied again', botReplied2.moves.length >= 4, `moves: ${botReplied2.moves.length}`);

for (const s of [sa, sb2, sc, sd, se, sf]) s.disconnect();
console.log(failures === 0 ? '\nALL ONLINE TESTS PASSED' : `\n${failures} ONLINE TESTS FAILED`);
process.exit(failures === 0 ? 0 : 1);
