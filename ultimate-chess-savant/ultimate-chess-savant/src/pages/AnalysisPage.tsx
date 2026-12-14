import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Chess } from 'chess.js';
import {
  AlertTriangle, ArrowLeft, Brain, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  Lightbulb, Loader2, Sparkles, Star, Target, TrendingUp, Trophy, Zap,
} from 'lucide-react';
import { api } from '../lib/api';
import { useSettings } from '../stores/settings';
import { ChessBoard } from '../components/ChessBoard';
import { BOARD_THEMES } from '../components/PieceSvg';
import { MOVE_LABELS } from '../lib/format';
import { findKingSquare } from '../components/ChessBoard';
import type { AnalyzedMove, GameAnalysis, GameRecord } from '../types';

function EvalGraph({ points, selected, onSelect }: { points: { ply: number; eval: number }[]; selected: number | null; onSelect: (ply: number) => void }) {
  const w = 600, h = 130;
  const maxPly = Math.max(1, points.length);
  const clamp = (v: number) => Math.max(-800, Math.min(800, v));
  const path = points.map((p, i) => {
    const x = (i / Math.max(1, maxPly - 1)) * w;
    const y = h / 2 - (clamp(p.eval) / 800) * (h / 2 - 8);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const area = `${path} L${w},${h / 2} L0,${h / 2} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair' }}
      onClick={(e) => {
        const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
        const ratio = (e.clientX - rect.left) / rect.width;
        const idx = Math.round(ratio * (points.length - 1));
        if (points[idx]) onSelect(points[idx].ply);
      }}
    >
      <defs>
        <linearGradient id="evalFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={w} height={h / 2} fill="rgba(248,250,252,0.05)" />
      <rect x={0} y={h / 2} width={w} height={h / 2} fill="rgba(2,6,16,0.35)" />
      <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke="rgba(148,163,184,0.3)" strokeDasharray="4 4" />
      <path d={area} fill="url(#evalFill)" />
      <path d={path} fill="none" stroke="#a78bfa" strokeWidth={2} strokeLinejoin="round" />
      {selected != null && points[selected - 1] && (
        <line
          x1={((selected - 1) / Math.max(1, maxPly - 1)) * w} y1={0}
          x2={((selected - 1) / Math.max(1, maxPly - 1)) * w} y2={h}
          stroke="#fbbf24" strokeWidth={1.5}
        />
      )}
    </svg>
  );
}

function CountPill({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div className="row-between" style={{ padding: '5px 9px', borderRadius: 8, background: `${color}14`, border: `1px solid ${color}30`, fontSize: 12 }}>
      <span style={{ color, fontWeight: 600 }}>{label}</span>
      <span className="mono" style={{ fontWeight: 700 }}>{count}</span>
    </div>
  );
}

function AccuracyRing({ value, color }: { value: number; color: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: 66, height: 66 }}>
      <svg viewBox="0 0 66 66" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={33} cy={33} r={r} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth={6} />
        <circle cx={33} cy={33} r={r} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (value / 100) * c} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 15, fontFamily: 'var(--font-display)' }}>{value}</div>
    </div>
  );
}

export function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const theme = BOARD_THEMES[settings.boardTheme] || BOARD_THEMES['board-dark'];
  const [record, setRecord] = useState<GameRecord | null>(null);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPly, setSelectedPly] = useState<number | null>(null);
  const [autoAnalyzed, setAutoAnalyzed] = useState(false);
  const [celebrate, setCelebrate] = useState<AnalyzedMove | null>(null);

  useEffect(() => {
    if (!id) return;
    api.game(id).then((res) => setRecord(res.game)).catch((e) => setError(e.message));
  }, [id]);

  const startAnalysis = async (rec: GameRecord) => {
    setLoading(true);
    setError(null);
    try {
      const { analysis: result } = await api.analyze({ pgn: rec.pgn, variant: rec.variant, depth: 12 });
      setAnalysis(result);
      setSelectedPly(result.moves.length);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (record && !autoAnalyzed && !analysis && !loading) {
      setAutoAnalyzed(true);
      void startAnalysis(record);
    }
  }, [record]);

  const currentMove = selectedPly != null && analysis ? analysis.moves[selectedPly - 1] : null;
  const fen = useMemo(() => {
    if (!record) return new Chess().fen();
    if (selectedPly == null || !analysis) return record.finalFen || new Chess().fen();
    if (selectedPly === 0) return analysis.moves[0]?.fenBefore || new Chess().fen();
    return analysis.moves[selectedPly - 1]?.fenAfter || record.finalFen;
  }, [record, analysis, selectedPly]);

  const checkSquare = useMemo(() => {
    try {
      const g = new Chess(fen, { skipValidation: true });
      if (g.isCheck()) return findKingSquare(fen, g.turn());
    } catch { return null; }
    return null;
  }, [fen]);

  const lastMove = currentMove ? { from: currentMove.from, to: currentMove.to } : null;

  const evalAfter = currentMove ? currentMove.evalAfter : 0;
  const evalLabel = currentMove
    ? `${(evalAfter / 100).toFixed(2)}`
    : '';

  const whiteName = record?.whiteName || 'White';
  const blackName = record?.blackName || 'Black';

  return (
    <div className="page page-wide">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: 10 }}><ArrowLeft size={14} /> Back</button>
        <div className="row-between wrap" style={{ marginBottom: 16 }}>
          <div>
            <div className="row" style={{ gap: 8, marginBottom: 6 }}><span className="chip chip-violet"><Brain size={12} /> Game analysis</span></div>
            <h1 style={{ fontSize: 'clamp(24px, 3.4vw, 34px)' }}>{whiteName} <span className="faint" style={{ fontWeight: 400 }}>vs</span> {blackName}</h1>
            <div className="muted small" style={{ marginTop: 4 }}>{record ? `${record.result || ''} · ${record.variant} · ${record.rated ? 'Rated' : 'Casual'}` : 'Loading…'}</div>
          </div>
          {analysis && (
            <div className="row" style={{ gap: 10 }}>
              <div className="chip chip-violet"><Zap size={12} /> Depth {analysis.depth}</div>
              <div className="chip">{analysis.engine}</div>
            </div>
          )}
        </div>

        {error && (
          <div className="card card-pad" style={{ borderColor: 'rgba(244,63,94,0.4)', marginBottom: 16 }}>
            <div className="row" style={{ gap: 8 }}><AlertTriangle size={16} color="#fda4af" /><span>{error}</span></div>
            {record && <button className="btn btn-sm btn-primary" style={{ marginTop: 10 }} onClick={() => startAnalysis(record)}>Retry analysis</button>}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 520px) minmax(0, 1fr)', gap: 20, alignItems: 'start' }} id="analysis-layout">
          <div className="stack" style={{ gap: 12 }}>
            <ChessBoard
              fen={fen}
              orientation={settings.flipBoard ? 'b' : 'w'}
              interactive={false}
              lastMove={lastMove}
              checkSquare={checkSquare}
              theme={theme}
              pieceSet={settings.pieceSet}
              showCoordinates={settings.showCoordinates}
              animations={false}
            />
            <div className="card card-pad" style={{ padding: 12 }}>
              <div className="row-between">
                <div className="row" style={{ gap: 4 }}>
                  <button className="btn btn-ghost btn-icon" onClick={() => setSelectedPly(0)}><ChevronsLeft size={15} /></button>
                  <button className="btn btn-ghost btn-icon" onClick={() => setSelectedPly((p) => Math.max(0, (p ?? 1) - 1))}><ChevronLeft size={15} /></button>
                  <button className="btn btn-ghost btn-icon" onClick={() => setSelectedPly((p) => Math.min(analysis?.moves.length ?? 0, (p ?? 0) + 1))}><ChevronRight size={15} /></button>
                  <button className="btn btn-ghost btn-icon" onClick={() => setSelectedPly(analysis?.moves.length ?? null)}><ChevronsRight size={15} /></button>
                </div>
                <div className="row mono" style={{ fontWeight: 700, fontSize: 16 }}>
                  {evalLabel && <span style={{ color: evalAfter >= 0 ? '#e2e8f0' : '#fda4af' }}>{evalLabel}</span>}
                  {currentMove && (
                    <span style={{ color: currentMove.labelInfo?.color, fontSize: 13, marginLeft: 6 }}>
                      {currentMove.labelInfo?.icon} {currentMove.san}
                    </span>
                  )}
                </div>
              </div>
              {currentMove && (
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                    <span style={{ color: currentMove.labelInfo?.color, fontWeight: 700, fontSize: 12 }}>{currentMove.labelInfo?.name}</span>
                    {currentMove.bestMove && currentMove.bestMove !== currentMove.from + currentMove.to && (
                      <span className="chip" style={{ padding: '0 6px', fontSize: 10 }}>best: {currentMove.bestMove}</span>
                    )}
                  </div>
                  <div className="tiny muted">{MOVE_LABELS[currentMove.label as keyof typeof MOVE_LABELS]?.blurb}</div>
                  {currentMove.bestLine?.length > 0 && (
                    <div className="tiny mono faint" style={{ marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      engine line: {currentMove.bestLine.slice(0, 8).join(' ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="stack" style={{ gap: 14 }}>
            {loading && (
              <div className="card card-pad" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Loader2 size={18} className="spin" />
                <div>
                  <div style={{ fontWeight: 700 }}>Analyzing every move with Stockfish…</div>
                  <div className="tiny faint">This can take up to a minute for long games.</div>
                </div>
              </div>
            )}

            {analysis && (
              <>
                <div className="card card-pad">
                  <div className="grid grid-2" style={{ gap: 12 }}>
                    {[
                      { name: whiteName, side: analysis.white, color: '#f8fafc' },
                      { name: blackName, side: analysis.black, color: '#a78bfa' },
                    ].map((s) => (
                      <div key={s.name} style={{ padding: 12, borderRadius: 12, background: 'rgba(2,6,16,0.35)', border: '1px solid var(--border)' }}>
                        <div className="row" style={{ gap: 10, marginBottom: 8 }}>
                          <AccuracyRing value={s.side.accuracy} color={s.color === '#f8fafc' ? '#22d3ee' : '#a78bfa'} />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }} className="truncate">{s.name}</div>
                            <div className="tiny faint">accuracy</div>
                          </div>
                        </div>
                        <div className="stack" style={{ gap: 4 }}>
                          <CountPill label="Brilliant" count={s.side.brilliant} color="#00e5c3" />
                          <CountPill label="Best" count={s.side.best} color="#22c55e" />
                          <CountPill label="Mistakes" count={s.side.mistakes} color="#f97316" />
                          <CountPill label="Blunders" count={s.side.blunders} color="#ef4444" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card card-pad">
                  <div className="row" style={{ gap: 8, marginBottom: 10 }}><TrendingUp size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Evaluation graph</span></div>
                  <EvalGraph points={analysis.evalGraph} selected={selectedPly} onSelect={(ply) => setSelectedPly(ply)} />
                </div>

                <div className="card card-pad">
                  <div className="row" style={{ gap: 8, marginBottom: 10 }}><ArrowLeft size={0} /><Trophy size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Move by move</span></div>
                  <div style={{ maxHeight: 260, overflow: 'auto' }} className="stack">
                    {analysis.moves.map((m) => (
                      <button
                        key={m.ply}
                        onClick={() => {
                          setSelectedPly(m.ply);
                          if (m.label === 'brilliant') {
                            setCelebrate(m);
                            setTimeout(() => setCelebrate(null), 2600);
                          }
                        }}
                        className="row"
                        style={{
                          gap: 8, padding: '5px 8px', borderRadius: 7, fontSize: 12.5, cursor: 'pointer', color: 'inherit',
                          background: selectedPly === m.ply ? 'rgba(139,92,246,0.18)' : 'transparent',
                          border: 'none', textAlign: 'left', borderBottom: '1px solid rgba(148,163,184,0.05)',
                        }}
                      >
                        <span className="faint mono" style={{ width: 34 }}>{Math.ceil(m.ply / 2)}{m.color === 'w' ? '.' : '…'}</span>
                        <span style={{ fontWeight: 600, width: 74 }} className="truncate">{m.san}</span>
                        <span style={{ color: m.labelInfo?.color, fontWeight: 800, width: 22 }}>{m.labelInfo?.icon}</span>
                        <span className="faint truncate" style={{ flex: 1 }}>{m.labelInfo?.name}</span>
                        <span className="mono faint">{(m.evalAfter / 100).toFixed(1)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {analysis.criticalMoments.length > 0 && (
                  <div className="card card-pad">
                    <div className="row" style={{ gap: 8, marginBottom: 10 }}><Target size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Critical moments</span></div>
                    <div className="stack" style={{ gap: 6 }}>
                      {analysis.criticalMoments.slice(0, 6).map((m) => (
                        <button key={m.ply} onClick={() => setSelectedPly(m.ply)} className="row-between" style={{ padding: '7px 9px', borderRadius: 8, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)', color: 'inherit', cursor: 'pointer', fontSize: 12 }}>
                          <span className="row" style={{ gap: 6 }}>
                            <span style={{ color: m.labelInfo?.color, fontWeight: 800 }}>{m.labelInfo?.icon}</span>
                            <span className="mono">{Math.ceil(m.ply / 2)}{m.color === 'w' ? '.' : '…'} {m.san}</span>
                          </span>
                          <span className="tiny faint">loss {Math.round(m.loss / 100)}.{String(Math.round(m.loss % 100)).padStart(2, '0')}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {analysis.missedOpportunities.length > 0 && (
                  <div className="card card-pad">
                    <div className="row" style={{ gap: 8, marginBottom: 10 }}><Star size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Best missed opportunities</span></div>
                    <div className="stack" style={{ gap: 6 }}>
                      {analysis.missedOpportunities.map((m) => (
                        <div key={m.ply} className="tiny" style={{ padding: '6px 9px', borderRadius: 8, background: 'rgba(2,6,16,0.3)', border: '1px solid var(--border)' }}>
                          <span className="mono">{m.san}</span> <span className="faint">instead of</span> <span className="mono gold">{m.bestMove}</span>
                          {m.bestLine?.length > 0 && <div className="faint mono" style={{ marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.bestLine.slice(0, 6).join(' ')}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="card card-pad">
                  <div className="row" style={{ gap: 8, marginBottom: 8 }}><Lightbulb size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Coach tips</span></div>
                  <ul className="muted small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                    {analysis.tips.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>

      {celebrate && (
        <motion.div
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none', zIndex: 70 }}
        >
          <motion.div
            animate={{ boxShadow: ['0 0 0px #00e5c3', '0 0 80px #00e5c3aa', '0 0 20px #00e5c355'] }}
            transition={{ duration: 1.4 }}
            style={{ padding: '26px 44px', borderRadius: 24, background: 'linear-gradient(135deg, rgba(0,80,70,0.95), rgba(2,6,16,0.95))', border: '1px solid #00e5c3', textAlign: 'center' }}
          >
            <Sparkles size={34} color="#00e5c3" style={{ marginBottom: 8 }} />
            <div style={{ fontSize: 34, fontWeight: 900, fontFamily: 'var(--font-display)', color: '#00e5c3', letterSpacing: '0.04em' }}>BRILLIANT!</div>
            <div className="small" style={{ color: '#a7f3d0', marginTop: 4 }}>{celebrate.san} was the only winning idea.</div>
          </motion.div>
        </motion.div>
      )}

      <style>{`
        @media (max-width: 980px) { #analysis-layout { grid-template-columns: minmax(0,1fr) !important; } }
        .spin { animation: spin 0.9s linear infinite; }
      `}</style>
    </div>
  );
}
