import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Bot, Check, Copy, Eraser, Globe, RotateCcw, Swords } from 'lucide-react';
import { useApp } from '../stores/app';
import { useSettings } from '../stores/settings';
import { getSocket } from '../lib/api';
import { sound } from '../lib/sound';
import { PieceSvg, BOARD_THEMES } from '../components/PieceSvg';
import type { GameState } from '../types';

type Cell = { type: string; color: 'w' | 'b' } | null;
type Brush = { type: string; color: 'w' | 'b' } | 'erase';

const TYPES = [
  { id: 'k', name: 'King' },
  { id: 'q', name: 'Queen' },
  { id: 'r', name: 'Rook' },
  { id: 'b', name: 'Bishop' },
  { id: 'n', name: 'Knight' },
  { id: 'p', name: 'Pawn' },
];

const PRESETS = [
  { name: 'Standard', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR' },
  { name: 'Queens vs Pawns', fen: '4k3/pppppppp/8/8/8/8/QQQQQQQQ/4K3' },
  { name: '2 Queens vs All Pawns', fen: '4k3/pppppppp/pppppppp/8/8/8/3QQ3/4K3' },
  { name: 'Knight Storm', fen: '4k3/pppppppp/8/8/8/8/NNNNNNNN/4K3' },
  { name: 'Pawn Wall', fen: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3' },
];

const TIME_CONTROLS: Record<string, { name: string; initial: number; increment: number }> = {
  unlimited: { name: 'Unlimited', initial: 0, increment: 0 },
  bullet: { name: 'Bullet', initial: 60, increment: 0 },
  blitz: { name: 'Blitz', initial: 180, increment: 2 },
  rapid: { name: 'Rapid', initial: 600, increment: 0 },
};

function fromFen(fen: string): Cell[][] {
  const rows = fen.split(' ')[0].split('/');
  return rows.map((row) => {
    const cells: Cell[] = [];
    for (const ch of row) {
      if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) cells.push(null);
      else cells.push({ type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? 'w' : 'b' });
    }
    return cells;
  });
}

function toFen(grid: Cell[][]): string {
  const board = grid.map((row) => {
    let out = '';
    let empty = 0;
    for (const cell of row) {
      if (!cell) empty++;
      else {
        if (empty) { out += empty; empty = 0; }
        out += cell.color === 'w' ? cell.type.toUpperCase() : cell.type;
      }
    }
    if (empty) out += empty;
    return out;
  }).join('/');
  return `${board} w - - 0 1`;
}

function count(grid: Cell[][], color: 'w' | 'b') {
  let n = 0;
  for (const row of grid) for (const cell of row) if (cell?.color === color) n++;
  return n;
}

function kings(grid: Cell[][], color: 'w' | 'b') {
  let n = 0;
  for (const row of grid) for (const cell of row) if (cell?.type === 'k' && cell.color === color) n++;
  return n;
}

export function CustomPage() {
  const navigate = useNavigate();
  const { user, showToast } = useApp();
  const { settings } = useSettings();
  const theme = BOARD_THEMES[settings.boardTheme] || BOARD_THEMES['board-dark'];
  const [grid, setGrid] = useState<Cell[][]>(() => fromFen(PRESETS[0].fen));
  const [brush, setBrush] = useState<Brush>({ type: 'q', color: 'w' });
  const [tcKey, setTcKey] = useState('unlimited');
  const [color, setColor] = useState<'random' | 'white' | 'black'>('random');
  const [busy, setBusy] = useState(false);

  const fen = useMemo(() => toFen(grid), [grid]);
  const whiteCount = count(grid, 'w');
  const blackCount = count(grid, 'b');
  const valid = kings(grid, 'w') === 1 && kings(grid, 'b') === 1 && whiteCount >= 2 && blackCount >= 2;

  const place = (row: number, col: number) => {
    const rank = 8 - row;
    if (brush === 'erase') {
      setGrid((g) => g.map((r, ri) => r.map((c, ci) => (ri === row && ci === col ? null : c))));
      sound.play('click');
      return;
    }
    const { type, color: pieceColor } = brush;
    if (type === 'p' && (rank === 1 || rank === 8)) {
      showToast('Pawns cannot start on the first or last rank', 'error');
      sound.play('illegal');
      return;
    }
    setGrid((g) => {
      const next = g.map((r) => [...r]);
      if (type === 'k') {
        for (let ri = 0; ri < 8; ri++) for (let ci = 0; ci < 8; ci++) {
          if (next[ri][ci]?.type === 'k' && next[ri][ci]?.color === pieceColor) next[ri][ci] = null;
        }
      }
      const replacing = next[row][col];
      if (count(next, pieceColor) >= 16 && !(replacing && replacing.color === pieceColor)) {
        showToast('A side can have at most 16 pieces', 'error');
        return g;
      }
      next[row][col] = { type, color: pieceColor };
      return next;
    });
    sound.play('move');
  };

  const createRoom = () => {
    if (!valid) return;
    if (!user) { navigate('/welcome'); return; }
    setBusy(true);
    getSocket().timeout(8000).emit('room:create', {
      variant: 'custom', fen, timeControl: TIME_CONTROLS[tcKey], rated: false, private: true, color,
    }, (err: Error | null, res: { ok: boolean; error?: string; game?: GameState }) => {
      setBusy(false);
      if (err || !res?.ok || !res.game) { showToast(res?.error || 'Could not create room', 'error'); return; }
      sound.play('gameStart');
      navigate(`/game/${res.game.id}`);
    });
  };

  const playBot = () => {
    if (!valid) return;
    if (!user) { navigate('/welcome'); return; }
    setBusy(true);
    getSocket().timeout(8000).emit('bot:start', {
      botId: 'clubby', color: color === 'black' ? 'black' : 'white', variant: 'custom', fen, timeControl: TIME_CONTROLS[tcKey],
    }, (err: Error | null, res: { ok: boolean; error?: string; game?: GameState }) => {
      setBusy(false);
      if (err || !res?.ok || !res.game) { showToast(res?.error || 'Could not start game', 'error'); return; }
      sound.play('gameStart');
      navigate(`/game/${res.game.id}`);
    });
  };

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/play')} style={{ marginBottom: 10 }}><ArrowLeft size={14} /> Play</button>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <span className="chip chip-violet"><Swords size={12} /> Custom armies</span>
          <span className="chip">No castling · casual only</span>
        </div>
        <h1 style={{ fontSize: 'clamp(26px, 4vw, 38px)', marginBottom: 6 }}>Build your own battle</h1>
        <p className="muted" style={{ marginBottom: 20, maxWidth: 640 }}>
          Paint any army onto the board: all queens versus pawns, two queens against a pawn wall, whatever you can imagine.
          Then invite a friend to a room or test it against a bot.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 560px) minmax(0, 1fr)', gap: 20, alignItems: 'start' }} id="custom-layout">
          <div>
            <div className="card card-pad" style={{ marginBottom: 12 }}>
              <div className="field-label" style={{ marginBottom: 8 }}>Palette</div>
              {(['w', 'b'] as const).map((c) => (
                <div key={c} className="row" style={{ gap: 6, marginBottom: 8 }}>
                  <span className="tiny faint" style={{ width: 40 }}>{c === 'w' ? 'White' : 'Black'}</span>
                  {TYPES.map((t) => {
                    const active = brush !== 'erase' && brush.color === c && brush.type === t.id;
                    return (
                      <button
                        key={t.id}
                        title={t.name}
                        onClick={() => { setBrush({ type: t.id, color: c }); sound.play('click'); }}
                        style={{
                          width: 40, height: 42, borderRadius: 8, padding: 3, cursor: 'pointer',
                          background: active ? 'rgba(139,92,246,0.25)' : 'rgba(2,6,16,0.4)',
                          border: active ? '1px solid rgba(139,92,246,0.7)' : '1px solid var(--border)',
                        }}
                      >
                        <PieceSvg type={t.id} color={c} set={settings.pieceSet} />
                      </button>
                    );
                  })}
                </div>
              ))}
              <div className="row" style={{ gap: 6 }}>
                <span className="tiny faint" style={{ width: 40 }}>Remove</span>
                <button
                  onClick={() => setBrush('erase')}
                  style={{
                    padding: '8px 12px', borderRadius: 8, cursor: 'pointer',
                    background: brush === 'erase' ? 'rgba(244,63,94,0.2)' : 'rgba(2,6,16,0.4)',
                    border: brush === 'erase' ? '1px solid rgba(244,63,94,0.6)' : '1px solid var(--border)',
                    color: '#fda4af', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13,
                  }}
                >
                  <Eraser size={13} /> Eraser
                </button>
              </div>
            </div>

            <div className="card" style={{ padding: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', aspectRatio: '1', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}>
                {grid.map((row, ri) => row.map((cell, ci) => {
                  const light = (ri + ci) % 2 === 0;
                  return (
                    <div
                      key={`${ri}-${ci}`}
                      onClick={() => place(ri, ci)}
                      style={{ background: light ? theme.light : theme.dark, display: 'grid', placeItems: 'center', cursor: 'pointer', position: 'relative' }}
                    >
                      {cell && (
                        <div style={{ width: '82%', height: '82%', pointerEvents: 'none' }}>
                          <PieceSvg type={cell.type} color={cell.color} set={settings.pieceSet} />
                        </div>
                      )}
                    </div>
                  );
                }))}
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: 14 }}>
            <div className="card card-pad">
              <div className="field-label" style={{ marginBottom: 8 }}>Presets</div>
              <div className="row wrap" style={{ gap: 6 }}>
                {PRESETS.map((p) => (
                  <button key={p.name} className="btn btn-sm" onClick={() => { setGrid(fromFen(p.fen)); sound.play('click'); }}>{p.name}</button>
                ))}
              </div>
              <div className="row-between" style={{ marginTop: 12 }}>
                <span className="chip">{whiteCount} white</span>
                <span className="chip">{blackCount} black</span>
                <button className="btn btn-sm btn-ghost" onClick={() => setGrid(fromFen(PRESETS[0].fen))}><RotateCcw size={12} /> Reset</button>
              </div>
            </div>

            <div className="card card-pad">
              <div className="grid grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <span className="field-label">Time control</span>
                  <select className="input" value={tcKey} onChange={(e) => setTcKey(e.target.value)}>
                    {Object.entries(TIME_CONTROLS).map(([k, tc]) => <option key={k} value={k}>{tc.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <span className="field-label">Your color</span>
                  <select className="input" value={color} onChange={(e) => setColor(e.target.value as typeof color)}>
                    <option value="random">Random</option>
                    <option value="white">White</option>
                    <option value="black">Black</option>
                  </select>
                </div>
              </div>
              <div className="stack" style={{ gap: 8, marginTop: 14 }}>
                <button className="btn btn-primary" onClick={createRoom} disabled={!valid || busy}>
                  <Globe size={15} /> Create room
                </button>
                <button className="btn" onClick={playBot} disabled={!valid || busy}>
                  <Bot size={15} /> Play vs Clubby (1000)
                </button>
              </div>
              {!valid && <div className="tiny" style={{ color: '#fda4af', marginTop: 10 }}>Each side needs exactly one king and at least one other piece.</div>}
            </div>

            <div className="card card-pad">
              <div className="field-label" style={{ marginBottom: 6 }}>Position</div>
              <div className="row" style={{ gap: 6 }}>
                <code className="mono tiny" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--muted)' }}>{fen}</code>
                <button className="btn btn-sm" onClick={() => { navigator.clipboard?.writeText(fen); showToast('FEN copied', 'success'); }}><Copy size={12} /></button>
              </div>
              <div className="tiny faint" style={{ marginTop: 8, lineHeight: 1.6 }}>
                White moves first. Castling and en passant are disabled in custom armies, and games are unrated.
              </div>
            </div>
          </div>
        </div>
      </motion.div>
      <style>{`@media (max-width: 980px){ #custom-layout { grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </div>
  );
}
