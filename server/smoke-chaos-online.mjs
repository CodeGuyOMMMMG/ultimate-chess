// Verifies that two clients in a Chaos room always see the exact same events and board.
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
  socket.on('connect', () => socket.emit('auth', { userId }, () => resolve(socket)));
});

const emit = (socket, event, payload) => new Promise((resolve) => {
  socket.timeout(8000).emit(event, payload, (err, res) => resolve(err ? { ok: false, error: 'timeout' } : res));
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, timeout = 10000, label = 'condition') => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const v = fn();
    if (v) return v;
    await sleep(40);
  }
  throw new Error(`timeout: ${label}`);
};

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? `  (${extra})` : ''}`);
  if (!cond) failures++;
};

const a = await post('/api/auth/guest', { username: 'ChaosA' });
const b = await post('/api/auth/guest', { username: 'ChaosB' });
const sa = await connect(a.user.id);
const sb = await connect(b.user.id);
const lastA = new Map();
const lastB = new Map();
sa.on('game:state', (s) => lastA.set(s.id, s));
sb.on('game:state', (s) => lastB.set(s.id, s));

const created = await emit(sa, 'room:create', { variant: 'chaos', timeControl: { initial: 300, increment: 0 }, rated: false, private: true, color: 'white', chaosLevel: 'maximum' });
check('chaos room created', created.ok, created.game?.roomCode);
const { id: matchId, roomCode } = created.game;
const joined = await emit(sb, 'room:join', { roomCode });
check('opponent joined chaos room', joined.ok && joined.role === 'black');

let syncOk = true;
let eventCount = 0;
await until(() => lastA.get(matchId) && lastB.get(matchId), 8000, 'initial state');
for (let i = 0; i < 10; i++) {
  const stateA = lastA.get(matchId);
  if (!stateA || stateA.result) break;
  const mover = stateA.turn === 'w' ? sa : sb;
  const hint = await emit(mover, 'bot:hint', { matchId });
  if (!hint?.ok || !hint.hint?.bestMove) {
    console.log('hint failed at move', i, hint?.error);
    break;
  }
  const uci = hint.hint.bestMove;
  const res = await emit(mover, 'game:move', { matchId, move: { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: 'q' } });
  if (!res.ok) {
    console.log('move failed at', i, uci, res.error);
    break;
  }
  const expected = (lastA.get(matchId)?.moves?.length || 0) + 1;
  await until(() => (lastB.get(matchId)?.moves?.length || 0) >= expected, 8000, 'state sync');
  const saNow = lastA.get(matchId);
  const sbNow = lastB.get(matchId);
  const sameFen = saNow.fen === sbNow.fen;
  const sameEvents = JSON.stringify(saNow.events) === JSON.stringify(sbNow.events);
  const sameMoves = JSON.stringify(saNow.moves.map((m) => m.san)) === JSON.stringify(sbNow.moves.map((m) => m.san));
  eventCount += saNow.events.length;
  if (!sameFen || !sameEvents || !sameMoves) {
    syncOk = false;
    console.log('MISMATCH', { sameFen, sameEvents, sameMoves, a: saNow.fen, b: sbNow.fen });
  }
}
check('chaos games stayed in sync', syncOk);
check('chaos events were generated', eventCount > 0, `${eventCount} events`);
const finalA = lastA.get(matchId);
check('move list identical', JSON.stringify(finalA?.moves?.map((m) => m.san)) === JSON.stringify(lastB.get(matchId)?.moves?.map((m) => m.san)));
console.log('moves:', finalA?.moves?.map((m) => m.san).join(' '));
console.log('events:', finalA?.events?.map((e) => e.title).join(', '));

sa.disconnect();
sb.disconnect();
console.log(failures === 0 ? '\nCHAOS SYNC TESTS PASSED' : `\n${failures} CHAOS SYNC TESTS FAILED`);
process.exit(failures === 0 ? 0 : 1);
