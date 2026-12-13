// Diagnoses bot replies on a deployment: waits up to 90s and reports each state.
import { io } from 'socket.io-client';

const BASE = process.env.BASE || 'http://localhost:3001';
const post = async (path, body) => (await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })).json();
const connect = (userId) => new Promise((resolve) => {
  const socket = io(BASE, { transports: ['websocket'] });
  socket.on('connect', () => socket.emit('auth', { userId }, () => resolve(socket)));
});
const emit = (socket, event, payload, ms = 60000) => new Promise((resolve) => {
  socket.timeout(ms).emit(event, payload, (err, res) => resolve(err ? { ok: false, error: 'timeout' } : res));
});

const health = await (await fetch(BASE + '/api/health')).json();
console.log('health:', JSON.stringify(health));

const u = await post('/api/auth/guest', { username: 'BotDebug' });
console.log('user:', u.user?.username, u.user?.id ? 'ok' : u);
const socket = await connect(u.user.id);
const start = await emit(socket, 'bot:start', { botId: 'pebble', color: 'white', variant: 'classic', timeControl: { initial: 0, increment: 0 } });
console.log('bot:start:', start.ok, start.error || start.game?.id);
if (!start.ok) process.exit(1);
const matchId = start.game.id;
let moves = 0;
socket.on('game:state', (s) => {
  if (s.id === matchId && s.moves.length !== moves) {
    moves = s.moves.length;
    console.log(`[${new Date().toISOString().slice(11, 19)}] state: ${s.moves.map((m) => m.san).join(' ')}`);
  }
});
const t0 = Date.now();
const move = await emit(socket, 'game:move', { matchId, move: { from: 'e2', to: 'e4' } });
console.log(`human move e4: ${move.ok} ${move.error || ''} (${Date.now() - t0}ms)`);
for (let i = 0; i < 9; i++) {
  await new Promise((r) => setTimeout(r, 10000));
  console.log(`waited ${(i + 1) * 10}s, moves so far: ${moves}`);
  if (moves >= 2) break;
}
console.log(moves >= 2 ? 'BOT REPLIED' : 'BOT DID NOT REPLY');
socket.disconnect();
process.exit(0);
