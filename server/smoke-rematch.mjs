// Focused test: rematch offers and acceptance, plus draw acceptance.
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
const until = async (fn, timeout = 8000, label = 'condition') => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const v = fn();
    if (v) return v;
    await sleep(50);
  }
  throw new Error(`timeout: ${label}`);
};
let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? `  (${extra})` : ''}`);
  if (!cond) failures++;
};

const a = await post('/api/auth/guest', { username: 'Remy' });
const b = await post('/api/auth/guest', { username: 'RemyB' });
const sa = await connect(a.user.id);
const sb = await connect(b.user.id);

const created = await emit(sa, 'room:create', { variant: 'classic', timeControl: { initial: 300, increment: 0 }, rated: false, private: true, color: 'white' });
const roomCode = created.game.roomCode;
const matchId = created.game.id;
await emit(sb, 'room:join', { roomCode });
await sleep(300);

let rematchStartedA = null;
let rematchStartedB = null;
sa.on('game:rematch-started', (p) => { rematchStartedA = p; });
sb.on('game:rematch-started', (p) => { rematchStartedB = p; });
let rematchOfferA = null;
sa.on('game:rematch-offer', (p) => { rematchOfferA = p; });

// Finish the game by resignation from black, then rematch
await emit(sb, 'game:resign', { matchId });
await sleep(500);
const offer = await emit(sb, 'game:rematch', { matchId });
check('rematch offered', offer.ok, offer.error);
await until(() => rematchOfferA, 5000, 'rematch offer delivered');
check('offer delivered to opponent', rematchOfferA?.color === 'b');
const accept = await emit(sa, 'game:rematch-accept', { matchId });
check('rematch accepted', accept.ok, accept.error);
const started = await until(() => rematchStartedA && rematchStartedB, 6000, 'rematch started');
check('both players moved to new game', rematchStartedA.game.id === rematchStartedB.game.id, rematchStartedA.game.id);
check('colors swapped', rematchStartedA.game.white?.id === b.user.id && rematchStartedA.game.black?.id === a.user.id);

// Draw acceptance on the new game
const newId = rematchStartedA.game.id;
await emit(sa, 'game:join', { matchId: newId });
await emit(sb, 'game:join', { matchId: newId });
await sleep(200);
await emit(sa, 'game:draw-offer', { matchId: newId });
await sleep(300);
const ended = new Promise((resolve) => sa.once('game:ended', resolve));
const drawAccept = await emit(sb, 'game:draw-response', { matchId: newId, accept: true });
check('draw accepted', drawAccept.ok, drawAccept.error);
const endPayload = await Promise.race([ended, sleep(6000).then(() => null)]);
check('game ended as draw', endPayload?.game.result === '1/2-1/2', endPayload?.game.result);

sa.disconnect();
sb.disconnect();
console.log(failures === 0 ? '\nREMATCH TESTS PASSED' : `\n${failures} REMATCH TESTS FAILED`);
process.exit(failures === 0 ? 0 : 1);
