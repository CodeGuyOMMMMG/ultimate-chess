// Plays a long game against a bot and reports where (if anywhere) it stops moving.
import { io } from 'socket.io-client';
import { Chess } from 'chess.js';

const BASE = process.env.BASE || 'http://localhost:3011';
const BOT = process.env.BOT || 'nova';
const post = async (path, body) => (await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })).json();
const connect = (userId) => new Promise((resolve) => {
  const socket = io(BASE, { transports: ['websocket'] });
  socket.on('connect', () => socket.emit('auth', { userId }, () => resolve(socket)));
});
const emit = (socket, event, payload, ms = 20000) => new Promise((resolve) => {
  socket.timeout(ms).emit(event, payload, (err, res) => resolve(err ? { ok: false, error: 'timeout' } : res));
});

const u = await post('/api/auth/guest', { username: 'BotStuck' });
const socket = await connect(u.user.id);
let state = null;
socket.on('game:state', (s) => { state = s; });
const start = await emit(socket, 'bot:start', { botId: BOT, color: 'white', variant: 'classic', timeControl: { initial: 0, increment: 0 } });
if (!start.ok) { console.log('start failed', start.error); process.exit(1); }
console.log(`playing vs ${BOT}, match ${start.game.id}`);
state = start.game;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let turn = 0; turn < 60; turn++) {
  if (!state || state.result) { console.log('GAME OVER:', state?.result, state?.resultReason); break; }
  if (state.turn !== 'w') {
    // wait for the bot
    const before = state.moves.length;
    const t0 = Date.now();
    while (state.moves.length === before && Date.now() - t0 < 30000) await sleep(200);
    if (state.moves.length === before) {
      console.log(`STUCK: bot did not move within 30s after ply ${before}. fen=${state.fen}`);
      process.exit(2);
    }
    console.log(`bot: ${state.moves.at(-1).san}`);
    continue;
  }
  const game = new Chess(state.fen, { skipValidation: true });
  const legal = game.moves({ verbose: true });
  if (!legal.length) { console.log('no legal moves for me'); break; }
  const pick = legal[Math.floor(Math.random() * legal.length)];
  const res = await emit(socket, 'game:move', { matchId: state.id, move: { from: pick.from, to: pick.to, promotion: 'q' } });
  if (!res.ok) console.log('move rejected:', res.error, pick.san);
  await sleep(150);
}
console.log('final moves:', state?.moves.length);
socket.disconnect();
process.exit(0);
