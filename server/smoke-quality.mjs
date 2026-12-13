// Verifies the in-game quality analysis emits brilliant/blunder style events.
import { io } from 'socket.io-client';
const BASE = process.env.BASE || 'http://localhost:3011';
const post = async (path, body) => (await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })).json();
const connect = (userId) => new Promise((resolve) => {
  const socket = io(BASE, { transports: ['websocket'] });
  socket.on('connect', () => socket.emit('auth', { userId }, () => resolve(socket)));
});
const emit = (socket, event, payload) => new Promise((resolve) => {
  socket.timeout(15000).emit(event, payload, (err, res) => resolve(err ? { ok: false, error: 'timeout' } : res));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const u = await post('/api/auth/guest', { username: 'Quality' });
const socket = await connect(u.user.id);
const qualities = [];
socket.on('game:move-quality', (q) => qualities.push(q));
const start = await emit(socket, 'bot:start', { botId: 'nova', color: 'white', variant: 'classic', timeControl: { initial: 0, increment: 0 } });
const matchId = start.game.id;
await sleep(300);
const moves = [['e2', 'e4'], ['g1', 'f3'], ['f1', 'c4'], ['d2', 'd4']];
for (const [from, to] of moves) {
  const res = await emit(socket, 'game:move', { matchId, move: { from, to } });
  console.log('move', from, to, res.ok ? 'ok' : res.error);
  await sleep(2500);
}
await sleep(4000);
console.log('quality events:', qualities.length);
for (const q of qualities) console.log(' ', q.san, q.label, q.explanation, 'loss', q.loss);
socket.disconnect();
process.exit(qualities.length > 0 ? 0 : 1);
