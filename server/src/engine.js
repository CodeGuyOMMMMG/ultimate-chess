import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';

const require = createRequire(import.meta.url);

let enginePromise = null;
let engine = null;
let listener = null;
let queue = Promise.resolve();
let pendingSearches = 0;

// True while a search is queued or running; callers can yield to the bot.
export function engineBusy() {
  return pendingSearches > 0;
}

const searchState = {
  depth: 0,
  score: null,
  mate: null,
  pv: [],
  bestMove: null,
  lines: new Map(),
  resolve: null,
};

function resolveStockfishFiles() {
  const dir = path.dirname(require.resolve('stockfish/package.json'));
  const srcDir = path.join(dir, 'src');
  const files = fs.readdirSync(srcDir);
  const jsFile = files.find((f) => /^stockfish-.*lite-single.*\.js$/.test(f))
    || files.find((f) => /^stockfish-.*single.*\.js$/.test(f))
    || files.find((f) => /^stockfish.*\.js$/.test(f));
  if (!jsFile) throw new Error('Stockfish engine file not found');
  const wasmFile = jsFile.replace(/\.js$/, '.wasm');
  return { jsPath: path.join(srcDir, jsFile), wasmPath: path.join(srcDir, wasmFile) };
}

async function createEngine() {
  const { jsPath, wasmPath } = resolveStockfishFiles();
  const INIT_ENGINE = require(jsPath);
  const factory = INIT_ENGINE();
  const mod = await factory({
    locateFile: (p) => (p.endsWith('.wasm') ? wasmPath : p),
    wasmBinary: fs.readFileSync(wasmPath),
    listener: (line) => handleLine(line),
  });
  return mod;
}

function parseInfo(line) {
  const depthMatch = line.match(/\bdepth (\d+)/);
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const pvMatch = line.match(/\bpv (.+)$/);
  const multipvMatch = line.match(/\bmultipv (\d+)/);
  if (!depthMatch) return;
  const depth = Number(depthMatch[1]);
  if (depth < searchState.depth && !multipvMatch) return;
  searchState.depth = depth;
  if (scoreMatch) {
    const isMate = scoreMatch[1] === 'mate';
    const value = Number(scoreMatch[2]);
    searchState.score = isMate ? null : value;
    searchState.mate = isMate ? value : null;
  }
  const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
  searchState.pv = pv;
  const idx = multipvMatch ? Number(multipvMatch[1]) : 1;
  searchState.lines.set(idx, {
    depth,
    score: searchState.score,
    mate: searchState.mate,
    pv,
  });
}

function handleLine(line) {
  if (typeof line !== 'string') return;
  if (line.startsWith('info ')) parseInfo(line);
  else if (line.startsWith('bestmove')) {
    const match = line.match(/bestmove\s+(\S+)/);
    searchState.bestMove = match ? match[1] : null;
    const done = searchState.resolve;
    searchState.resolve = null;
    if (done) done();
  }
  if (listener) listener(line);
}

function send(cmd) {
  if (!engine) throw new Error('Engine not ready');
  return engine.ccall('command', null, ['string'], [cmd], { async: /^go\b/.test(cmd) });
}

export async function getEngine() {
  if (!enginePromise) {
    enginePromise = createEngine().then((mod) => {
      engine = mod;
      return engine;
    });
  }
  return enginePromise;
}

export async function engineReady() {
  try {
    await getEngine();
    return true;
  } catch {
    return false;
  }
}

function waitForBestMove(timeoutMs = 20000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      // Only clear the slot if it is still ours: a stale timeout must never
      // cancel a newer search.
      if (searchState.resolve === finish) searchState.resolve = null;
      resolve();
    };
    searchState.resolve = finish;
    setTimeout(() => {
      if (settled) return;
      try {
        send('stop');
      } catch { /* engine busy */ }
      finish();
    }, timeoutMs);
  });
}

/**
 * Search a position.
 * @param {string} fen
 * @param {{depth?: number, movetime?: number, multipv?: number, skill?: number, elo?: number, uciMoves?: string[], timeoutMs?: number}} opts
 */
export async function search(fen, opts = {}) {
  await getEngine();
  const run = async () => {
    send('ucinewgame');
    send('setoption name Clear Hash value true');
    const multipv = Math.max(1, Math.min(5, opts.multipv || 1));
    send(`setoption name MultiPV value ${multipv}`);
    if (typeof opts.skill === 'number') {
      send('setoption name UCI_LimitStrength value false');
      send(`setoption name Skill Level value ${Math.max(0, Math.min(20, opts.skill))}`);
    } else if (typeof opts.elo === 'number') {
      send('setoption name UCI_LimitStrength value true');
      send(`setoption name UCI_Elo value ${Math.max(1320, Math.min(3190, opts.elo))}`);
    } else {
      send('setoption name UCI_LimitStrength value false');
      send('setoption name Skill Level value 20');
    }
    const moves = opts.uciMoves?.length ? ` moves ${opts.uciMoves.join(' ')}` : '';
    send(`position fen ${fen}${moves}`);
    searchState.depth = 0;
    searchState.score = null;
    searchState.mate = null;
    searchState.pv = [];
    searchState.bestMove = null;
    searchState.lines.clear();
    const wait = waitForBestMove(opts.timeoutMs || 20000);
    const goParts = [];
    if (opts.depth) goParts.push(`depth ${opts.depth}`);
    if (opts.movetime) goParts.push(`movetime ${opts.movetime}`);
    if (!goParts.length) goParts.push('depth 12');
    send(`go ${goParts.join(' ')}`);
    await wait;
    return {
      bestMove: searchState.bestMove,
      score: searchState.score,
      mate: searchState.mate,
      pv: searchState.pv,
      depth: searchState.depth,
      lines: [...searchState.lines.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([idx, l]) => ({ multipv: idx, ...l })),
    };
  };
  const result = queue.then(run);
  queue = result.catch(() => {});
  pendingSearches += 1;
  try {
    return await result;
  } finally {
    pendingSearches -= 1;
  }
}

export function evalToCp(result) {
  if (!result) return 0;
  if (result.mate != null) return result.mate > 0 ? 10000 : -10000;
  return result.score ?? 0;
}
