# Ultimate Chess

A complete multiplayer chess platform: online rooms and matchmaking, 15 Stockfish-powered bots,
Chaos Chess, post-game analysis with move classification, skins, achievements, and a fully
server-authoritative rules engine.

Built as a monorepo:

```
ultimate-chess-savant/
  client/   React + TypeScript + Vite frontend
  server/   Node + Express + Socket.IO backend, Stockfish (WASM), SQLite
```

## Features

**Chess engine & rules**
- Full standard rules via chess.js: castling, en passant, promotion, checkmate, stalemate,
  threefold repetition, 50-move rule, insufficient material.
- Server-authoritative validation: the client never decides a move is legal.
- Variants: Chess960 (best-effort, no castling), King of the Hill, Three-Check, Horde, Chaos,
  and Custom Armies - the match creator paints any army onto the board (all queens vs pawns,
  two queens vs a pawn wall, ...) and invites a friend or plays a bot.

**Online multiplayer**
- Private rooms with 6-character codes and shareable invite links.
- Matchmaking queue with rating proximity (tolerance widens the longer you wait).
- Spectators, in-game chat, draw offers, resign, rematch, casual takebacks.
- Reconnect after refresh; live rooms persist across server restarts.
- Server-synced clocks with increment; timeouts are adjudicated server-side.

**Bots**
- 15 named personalities from 200 to 2800 Elo, powered by Stockfish with a weakness model
  for lower ratings (deliberate, human-like mistakes), plus personality-driven move selection.

**Chaos Chess**
- Server-seeded random events: teleport, transform, swap, bonus move, board shuffle, color flip,
  materialize, instant promotion and more. Deterministic per seed, so both players see the same
  chaos in the same order. Chaos never modifies Classic games.
- Events are animated on the board: pieces visibly jump, swap and swirl, with pulsing rings for
  transformations and a glowing trail for teleports.

**Analysis**
- Post-game Stockfish analysis with brilliant/great/best/excellent/good/inaccuracy/mistake/blunder
  classification, accuracy scores, eval graph, critical moments, missed opportunities and tips.
- In-game quality notifications (brilliant moves get a full-screen effect and sound).

**Customization & progression**
- 24 piece sets (including a draw-your-own studio where each new piece costs 50 coins),
  16 board themes, 4 sound packs, avatars, profile backgrounds, cursor effects, checkmate
  animations. Everything is earned with coins; no real-money purchases.
- XP levels, achievements, daily/weekly challenges, ratings per mode, leaderboards.

**Audio** - fully procedural Web Audio sound design (no copyrighted assets), 4 sound packs,
volume controls, optional generative background music.

## Quick start (local development)

Requirements: Node.js 22+ (uses the built-in `node:sqlite`).

**No terminal?** Double-click **`PLAY.cmd`** in the project folder. It installs
dependencies and builds on the first run, starts the game, and opens your browser.
You land in the lobby already signed in as a guest.

**No Node.js installed?** Use the portable package (`UltimateChess-portable.zip`):
it bundles its own Node runtime under `runtime\`, so `PLAY.cmd` works on a computer
with nothing installed. Just extract and double-click.

**One shared server for everyone:** deploy the project once (see Deployment), then
paste the address into `server-url.txt`. From then on, anyone who downloads the
files and double-clicks `PLAY.cmd` joins that same server - no setup at all.

From a terminal:

```bash
npm install
npm run dev
```

- Client: http://localhost:5173 (Vite proxies `/api` and `/socket.io` to the server)
- Server: http://localhost:3001

Create a player (guest or account) in the app, then open two browsers to play online.

### Multiplayer between two computers on the same network

1. Start the server on one computer.
2. Start the client with the server address exposed:
   ```bash
   npm run dev:client -- --host
   ```
3. On the second computer open `http://<host-ip>:5173` and join with the room code.

### Multiplayer across the internet

Host the app somewhere reachable (see Deployment below) and share the invite link
(`https://your-domain/online?room=ABC123`). Both players connect to the same backend, so
no shared file or Wi-Fi network is required.

### Open a file and play online (no link needed)

`npm run build:file` creates `client/dist-file/` - a client you can open straight from the
filesystem, like a desktop game. Double-click `dist-file/index.html`: the app asks for the
server address **once** (e.g. your Render URL or `http://192.168.1.20:3011`), remembers it on
that device, and from then on opens directly into the full online game (accounts, room
codes, matchmaking, bots). Works on Chromebooks and anywhere Chrome runs.

## Offline edition (single HTML file)

`UltimateChess-Offline.html` is a self-contained version (built with `npm run build:offline`)
that runs by double-clicking it - no server, no Node.js, no install. It includes:

- Play vs computer (4 difficulty levels) or two players on one screen.
- **Link up**: two windows on the same computer find each other automatically (no codes at
  all). Across computers, the browsers connect directly (WebRTC) by exchanging invite
  codes - no server in the middle, just copy/paste the codes into any chat.
- Chaos mode, all boards and piece sets, sound, move list, undo.

Short room codes like `ABC123` need a server to hand them out, so those live in the
online edition; the offline edition uses auto-discovery or the invite-code exchange instead.

### Why the invite codes are long

Two browsers cannot find each other without a rendezvous point, so the invite itself
carries the connection details (roughly 1.4k characters). Paste it as-is - it is not
meant to be typed.

## Production build

```bash
npm run build     # builds client/dist
npm start         # server serves the API, sockets and the built client on :3001
```

Open http://localhost:3001.

## Deployment

The app is a single Node/Express/Socket.IO server plus the static client build, so it runs on
any Node host (Render, Railway, Fly.io, a VPS, Docker).

### Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | HTTP/WebSocket port |
| `CLIENT_ORIGIN` | `*` | Comma-separated allowed origins (`*` in dev) |
| `DATA_DIR` | `./data` | Folder for the SQLite database |
| `VITE_SERVER_URL` | same origin | Client build-time server URL (only when the frontend is hosted separately) |

Copy `.env.example` to `.env` for local overrides. Secrets never belong in frontend code -
the client only knows the public server URL.

### Docker

```bash
docker build -t ultimate-chess .
docker run -p 3001:3001 -v ultimate-chess-data:/app/data ultimate-chess
```

### Render (one-click style)

`render.yaml` is included: a web service that builds the client and runs the server,
with a persistent disk for the SQLite database.

## Testing

Automated smoke tests live in `server/` and drive the real server over HTTP and Socket.IO:

```bash
cd server
node smoke-core.mjs          # rules, PGN, variants, bots, serialization
node smoke-chaos.mjs         # chaos stability + determinism (40 games)
node smoke-online.mjs        # two independent clients: rooms, sync, illegal moves, clocks,
                             # draw/resign, reconnect, matchmaking, bot replies
node smoke-rematch.mjs       # rematch offers/acceptance, color swap, draw agreement
node smoke-chaos-online.mjs  # chaos event synchronization between both clients
node smoke-quality.mjs       # in-game Stockfish move-quality notifications
```

The online suites accept a `BASE` environment variable (default `http://localhost:3001`),
so they can run against any deployment: `$env:BASE='http://localhost:3011'; node smoke-online.mjs`.

(Typecheck with `npm run typecheck` in the client.)

## Architecture notes

- `server/src/match.js` - authoritative chess match state, clocks, variants, bot move selection.
- `server/src/chaos.js` - deterministic chaos event generator.
- `server/src/game-manager.js` - live match registry, rooms, matchmaking, persistence.
- `server/src/realtime.js` - Socket.IO event handling.
- `server/src/engine.js` - Stockfish WASM wrapper (UCI over the `ccall` API).
- `server/src/game-service.js` - analysis, rating/XP/achievement settlement.
- `client/src/components/ChessBoard.tsx` - custom board: drag & drop, click-to-move, premoves,
  right-drag arrows, highlights, animations, custom SVG piece sets.
- `client/src/hooks/useGame.ts` - socket-backed game state hook.

## Known limitations

- **Chess960** uses shuffled back ranks but castling is not supported (chess.js has no 960
  castling); games are still fully playable.
- **Crazyhouse** and fully custom rule variants are not implemented (chess.js has no drops API).
- Friends list is not implemented; leaderboards cover global/weekly/monthly.
- The in-game quality notifications are skipped in bullet games (under 3 minutes) to keep play fast.
- Horde uses a custom FEN; the exact official horde ruleset is approximated.
- Guest progress is stored on the server per guest identity; creating a new guest starts fresh.
- Custom piece drawings live in this browser's storage, so they don't sync between devices.
- A shared server is just a deployed copy of this app: put its URL in `server-url.txt` and
  `PLAY.cmd` opens it instead of starting a local server.
