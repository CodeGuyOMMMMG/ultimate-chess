import { useMemo, useRef, useState } from 'react';
import { Check, Eraser, Eye, EyeOff, Pencil, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { useCustomPieces, pieceKey, hasAnyDrawing, type Stroke } from '../stores/customPieces';
import { PieceSvg, PIECE_SETS } from './PieceSvg';
import { useSettings } from '../stores/settings';
import { useApp } from '../stores/app';
import { api } from '../lib/api';
import { sound } from '../lib/sound';

const TYPES = [
  { id: 'k', name: 'King' },
  { id: 'q', name: 'Queen' },
  { id: 'r', name: 'Rook' },
  { id: 'b', name: 'Bishop' },
  { id: 'n', name: 'Knight' },
  { id: 'p', name: 'Pawn' },
];

const PALETTE = ['#f1f5f9', '#0f172a', '#8b5cf6', '#22d3ee', '#fbbf24', '#f472b6', '#34d399', '#ef4444'];

export function PieceEditor() {
  const { drawings, addStroke, undo, clearPiece, clearAll } = useCustomPieces();
  const { update } = useSettings();
  const { user, setUser, showToast } = useApp();
  const [color, setColor] = useState<'w' | 'b'>('w');
  const [type, setType] = useState('p');
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [brushColor, setBrushColor] = useState('#f1f5f9');
  const [width, setWidth] = useState(1.1);
  const [showRef, setShowRef] = useState(true);
  const [live, setLive] = useState<[number, number][]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);

  const key = pieceKey(color, type);
  const strokes = drawings[key] || [];

  const pickColor = (c: 'w' | 'b') => {
    setColor(c);
    setBrushColor(c === 'w' ? '#f1f5f9' : '#0f172a');
    sound.play('click');
  };

  const toLocal = (e: React.PointerEvent): [number, number] | null => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = ((e.clientX - rect.left) / rect.width) * 24;
    const y = ((e.clientY - rect.top) / rect.height) * 26;
    return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
  };

  const eraseAt = (point: [number, number]) => {
    const radius = width + 0.6;
    const remaining = strokes.filter((s) => !s.points.some(([x, y]) => Math.hypot(x - point[0], y - point[1]) < radius));
    if (remaining.length !== strokes.length) useCustomPieces.getState().setPiece(key, remaining);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ }
    const point = toLocal(e);
    if (!point) return;
    drawing.current = true;
    if (tool === 'eraser') eraseAt(point);
    else setLive([point]);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const point = toLocal(e);
    if (!point) return;
    if (tool === 'eraser') eraseAt(point);
    else setLive((prev) => (prev.length > 400 ? prev : [...prev, point]));
  };

  const onPointerUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (tool === 'brush' && live.length) {
      const points = live.length === 1 ? [live[0], live[0]] : live;
      const stroke: Stroke = { points, color: brushColor, width };
      const alreadyPaid = !!user && (user.customPiecesPaid || []).includes(key);
      const needsCharge = !!user && !alreadyPaid;
      if (needsCharge && (user?.coins || 0) < 50) {
        showToast('Not enough coins: drawing a new piece costs 50', 'error');
        sound.play('illegal');
      } else {
        addStroke(key, stroke);
        sound.play('click');
        if (needsCharge) {
          // Charge in the background; roll the stroke back if the server refuses.
          api.spendCustomPiece([key])
            .then(({ user: next }) => {
              setUser(next);
              sound.play('unlock');
              showToast('Piece unlocked for drawing (−50 coins)', 'reward');
            })
            .catch((err) => {
              useCustomPieces.getState().setPiece(key, strokes);
              showToast((err as Error).message, 'error');
            });
        }
      }
    }
    setLive([]);
  };

  const currentStrokes: Stroke[] = useMemo(
    () => (live.length ? [...strokes, { points: live, color: brushColor, width }] : strokes),
    [strokes, live, brushColor, width]
  );

  const useMySet = async () => {
    if (!hasAnyDrawing(drawings)) {
      showToast('Draw at least one piece first', 'error');
      return;
    }
    try {
      if (user) {
        const { user: next } = await api.equipCosmetic('pieces-custom');
        setUser(next);
      }
      update({ pieceSet: 'pieces-custom' });
      sound.play('unlock');
      showToast('Your custom set is equipped', 'success');
    } catch (e) {
      showToast((e as Error).message, 'error');
    }
  };

  const refStyle = PIECE_SETS['pieces-modern'].style(color);

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 380px) minmax(0, 1fr)', gap: 20, alignItems: 'start' }} id="piece-editor-layout">
      <div className="card card-pad" style={{ position: 'sticky', top: 80 }}>
        <div className="row-between" style={{ marginBottom: 10 }}>
          <span style={{ fontWeight: 700, fontSize: 14 }}>Drawing</span>
          <span className="chip" style={{ padding: '2px 8px' }}>{color === 'w' ? 'White' : 'Black'} {TYPES.find((t) => t.id === type)?.name}</span>
        </div>
        <svg
          ref={svgRef}
          viewBox="0 0 24 26"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          style={{
            width: '100%', aspectRatio: '24 / 26', touchAction: 'none', cursor: tool === 'eraser' ? 'cell' : 'crosshair',
            background: 'radial-gradient(circle at 50% 35%, #26304a, #111623 70%)',
            borderRadius: 14, border: '1px solid var(--border)', display: 'block', userSelect: 'none',
          }}
        >
          <defs>
            <pattern id="editor-grid" width="2.4" height="2.6" patternUnits="userSpaceOnUse">
              <path d="M 2.4 0 L 0 0 0 2.6" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.06" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="24" height="26" fill="url(#editor-grid)" />
          {showRef && (
            <path
              d={{ k: 'M12 2.2c-1 0-1.9.7-2.2 1.7H8V6h1.8v2.2C7.4 9.4 6 11.5 6 14c0 2.5 1.4 4.6 3.6 5.9L7 22h10l-2.6-2.1C16.6 18.6 18 16.5 18 14c0-2.5-1.4-4.6-3.8-5.8V6H16V3.9h-1.8c-.3-1-1.2-1.7-2.2-1.7z', q: 'M12 2.5c-3.6 0-6.5 3-6.5 6.6 0 2.4 1.2 4.4 3.1 5.6L6.5 22h11l-2.1-7.3c1.9-1.2 3.1-3.2 3.1-5.6 0-3.6-2.9-6.6-6.5-6.6z', r: 'M6 3h3v3h2V3h2v3h2V3h3v5l-2 2v7l2 3v2H6v-2l2-3v-7L6 8V3z', b: 'M12 2.5c-2.5 1.8-5 4.6-5 7.5 0 2 .9 3.5 2.4 4.6L7.6 22h8.8l-1.8-7.4c1.5-1.1 2.4-2.6 2.4-4.6 0-2.9-2.5-5.7-5-7.5z', n: 'M8 22h8l-1-4-2-2V9l2 2h2l-4-6V3l-2 2-3 4v3l2-1v6l-2 2-1 3z', p: 'M12 3.6c-2.6 0-4.6 2.1-4.6 4.7 0 1.9 1.1 3.6 2.8 4.3-.5 2.3-1.6 4.5-3.2 6.4v1h10v-1c-1.6-1.9-2.7-4.1-3.2-6.4 1.7-.7 2.8-2.4 2.8-4.3 0-2.6-2-4.7-4.6-4.7z' }[type]}
              fill={refStyle.fill}
              stroke={refStyle.stroke}
              strokeWidth={0.5}
              opacity={0.18}
            />
          )}
          {currentStrokes.map((s, i) => (
            <polyline
              key={i}
              points={s.points.map(([x, y]) => `${x},${y}`).join(' ')}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>

        <div className="row wrap" style={{ gap: 6, marginTop: 12 }}>
          <button className={`btn btn-sm ${tool === 'brush' ? 'btn-primary' : ''}`} onClick={() => setTool('brush')}><Pencil size={13} /> Brush</button>
          <button className={`btn btn-sm ${tool === 'eraser' ? 'btn-primary' : ''}`} onClick={() => setTool('eraser')}><Eraser size={13} /> Eraser</button>
          <button className="btn btn-sm" onClick={() => undo(key)} disabled={!strokes.length}><Undo2 size={13} /> Undo</button>
          <button className="btn btn-sm" onClick={() => clearPiece(key)} disabled={!strokes.length}><Trash2 size={13} /> Clear</button>
          <button className="btn btn-sm btn-ghost" onClick={() => setShowRef((s) => !s)} title="Toggle reference outline">
            {showRef ? <Eye size={13} /> : <EyeOff size={13} />}
          </button>
        </div>

        <div className="row" style={{ gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
          {PALETTE.map((c) => (
            <button
              key={c}
              onClick={() => { setBrushColor(c); setTool('brush'); }}
              style={{
                width: 26, height: 26, borderRadius: 8, background: c, cursor: 'pointer',
                border: brushColor === c ? '2px solid var(--gold)' : '1px solid rgba(255,255,255,0.2)',
                boxShadow: brushColor === c ? '0 0 10px rgba(251,191,36,0.5)' : 'none',
              }}
              aria-label={`color ${c}`}
            />
          ))}
        </div>
        <div className="row" style={{ gap: 10, marginTop: 12 }}>
          <span className="field-label" style={{ margin: 0 }}>Size</span>
          <input type="range" min={3} max={30} value={Math.round(width * 10)} onChange={(e) => setWidth(Number(e.target.value) / 10)} style={{ flex: 1 }} />
          <span className="tiny mono faint" style={{ width: 30 }}>{width.toFixed(1)}</span>
        </div>

        <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} onClick={useMySet}>
          <Check size={15} /> Use my set
        </button>
      </div>

      <div className="stack" style={{ gap: 16 }}>
        <div className="card card-pad">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>Choose a piece to draw</span>
            <span className="chip chip-gold" style={{ padding: '2px 8px', fontSize: 11 }}>50 ◉ per new piece</span>
          </div>
          {user && <div className="tiny faint" style={{ marginBottom: 10 }}>You have {user.coins} coins · already-drawn pieces are free to edit.</div>}
          {(['w', 'b'] as const).map((c) => (
            <div key={c} style={{ marginBottom: c === 'w' ? 12 : 0 }}>
              <div className="field-label" style={{ marginBottom: 6 }}>{c === 'w' ? 'White pieces' : 'Black pieces'}</div>
              <div className="row wrap" style={{ gap: 6 }}>
                {TYPES.map((t) => {
                  const k = pieceKey(c, t.id);
                  const active = color === c && type === t.id;
                  const done = (drawings[k] || []).length > 0;
                  return (
                    <button
                      key={t.id}
                      onClick={() => { setColor(c); setType(t.id); setBrushColor(c === 'w' ? '#f1f5f9' : '#0f172a'); }}
                      title={t.name}
                      style={{
                        width: 54, height: 58, borderRadius: 10, padding: 4, cursor: 'pointer', position: 'relative',
                        background: active ? 'rgba(139,92,246,0.2)' : 'rgba(2,6,16,0.35)',
                        border: active ? '1px solid rgba(139,92,246,0.6)' : '1px solid var(--border)',
                      }}
                    >
                      <PieceSvg type={t.id} color={c} set="pieces-custom" />
                      {done && <span style={{ position: 'absolute', right: 3, top: 3, width: 6, height: 6, borderRadius: '50%', background: '#34d399' }} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="card card-pad">
          <div className="row" style={{ gap: 8, marginBottom: 10 }}><Sparkles size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Tips</span></div>
          <ul className="muted small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
            <li>Draw white and black versions separately - the board uses both.</li>
            <li>The faint outline shows where the classic piece sits. Toggle it off for free-form art.</li>
            <li>Keep the shape centered so it reads well on small squares.</li>
            <li>Your drawing is saved on this device; equip it to use it everywhere in the app.</li>
          </ul>
          <button className="btn btn-sm btn-ghost" style={{ marginTop: 10 }} onClick={() => { clearAll(); sound.play('navigate'); }}>
            <Trash2 size={13} /> Reset all drawings
          </button>
        </div>
      </div>

      <style>{`@media (max-width: 900px){ #piece-editor-layout { grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </div>
  );
}
