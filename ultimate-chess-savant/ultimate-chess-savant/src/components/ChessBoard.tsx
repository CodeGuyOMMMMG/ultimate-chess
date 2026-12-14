import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import { motion, AnimatePresence } from 'framer-motion';
import type { Color } from '../types';
import { PieceSvg } from './PieceSvg';
import { FILES } from '../lib/chess';

export interface BoardProps {
  fen: string;
  orientation?: Color;
  onMove?: (move: { from: string; to: string; promotion?: string }) => void;
  interactive?: boolean;
  legalMoves?: boolean;
  selected?: string | null;
  onSelect?: (square: string | null) => void;
  lastMove?: { from: string; to: string } | null;
  checkSquare?: string | null;
  highlights?: { square: string; color: string }[];
  theme: { light: string; dark: string; accent: string; glow?: string };
  pieceSet: string;
  showCoordinates?: boolean;
  animations?: boolean;
  animationSpeed?: number;
  onPromotionRequired?: (data: { from: string; to: string; color: Color }) => void;
  size?: number;
  disabledReason?: string | null;
  premoveColor?: Color | null;
  onPremove?: (move: { from: string; to: string }) => void;
  premove?: { from: string; to: string } | null;
  hintMove?: { from: string; to: string } | null;
  hiddenSquares?: Set<string>;
}

const FILES_ARR = FILES;
const RANKS_ARR = ['8', '7', '6', '5', '4', '3', '2', '1'];

export function ChessBoard({
  fen,
  orientation = 'w',
  onMove,
  interactive = true,
  legalMoves = true,
  selected: controlledSelected,
  onSelect,
  lastMove,
  checkSquare,
  highlights = [],
  theme,
  pieceSet,
  showCoordinates = true,
  animations = true,
  animationSpeed = 1,
  onPromotionRequired,
  disabledReason,
  premoveColor,
  onPremove,
  premove,
  hintMove,
  hiddenSquares,
}: BoardProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const selected = controlledSelected !== undefined ? controlledSelected : internalSelected;
  const [drag, setDrag] = useState<{ square: string; x: number; y: number; piece: { type: string; color: Color }; startX: number; startY: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [hoverSquare, setHoverSquare] = useState<string | null>(null);
  const [shakeSquare, setShakeSquare] = useState<string | null>(null);
  // Temporary arrows drawn by dragging (right button, or Shift + left button).
  const [arrows, setArrows] = useState<{ from: string; to: string; color: string }[]>([]);
  const [arrowDrag, setArrowDrag] = useState<{ from: string; to: string | null; color: string } | null>(null);
  const arrowMarkerId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const game = useMemo(() => {
    try {
      return new Chess(fen, { skipValidation: true });
    } catch {
      return null;
    }
  }, [fen]);

  const board = useMemo(() => {
    const rows = fen.split(' ')[0].split('/');
    const grid: ({ type: string; color: Color } | null)[][] = [];
    for (const row of rows) {
      const rank: ({ type: string; color: Color } | null)[] = [];
      for (const ch of row) {
        if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) rank.push(null);
        else rank.push({ type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? 'w' : 'b' });
      }
      grid.push(rank);
    }
    return grid;
  }, [fen]);

  const turn = (fen.split(' ')[1] === 'b' ? 'b' : 'w') as Color;

  const targets = useMemo(() => {
    if (!selected || !game || !legalMoves) return [] as Move[];
    try {
      return game.moves({ square: selected as never, verbose: true });
    } catch {
      return [];
    }
  }, [selected, game, legalMoves]);

  const targetMap = useMemo(() => {
    const map = new Map<string, Move>();
    for (const t of targets) map.set(t.to, t);
    return map;
  }, [targets]);

  const select = useCallback((sq: string | null) => {
    if (controlledSelected === undefined) setInternalSelected(sq);
    onSelect?.(sq);
  }, [controlledSelected, onSelect]);

  const pieceAt = (square: string) => {
    const file = FILES_ARR.indexOf(square[0]);
    const rank = 8 - Number(square[1]);
    return board[rank]?.[file] || null;
  };

  const attemptMove = (from: string, to: string) => {
    const target = targetMap.get(to);
    if (target && target.promotion) {
      onPromotionRequired?.({ from, to, color: target.color });
      select(null);
      return;
    }
    onMove?.({ from, to });
    select(null);
  };

  const onSquareClick = (square: string) => {
    const premoveMode = !!premoveColor && turn !== premoveColor && !selected;
    if (premoveMode) {
      const piece = pieceAt(square);
      if (piece && piece.color === premoveColor) {
        select(square);
        return;
      }
      setShakeSquare(square);
      setTimeout(() => setShakeSquare(null), 350);
      return;
    }
    if (!interactive && !premoveColor) return;
    const piece = pieceAt(square);
    if (selected) {
      if (square === selected) {
        select(null);
        return;
      }
      if (premoveColor && turn !== premoveColor && pieceAt(selected)?.color === premoveColor) {
        onPremove?.({ from: selected, to: square });
        select(null);
        return;
      }
      if (targetMap.has(square)) {
        attemptMove(selected, square);
        return;
      }
      if (piece && piece.color === turn) {
        select(square);
        return;
      }
      setShakeSquare(square);
      setTimeout(() => setShakeSquare(null), 350);
      select(null);
      return;
    }
    if (piece && (piece.color === turn || (premoveColor && piece.color === premoveColor))) select(square);
  };

  const squareToXY = (square: string) => {
    const file = FILES_ARR.indexOf(square[0]);
    const rank = Number(square[1]) - 1;
    const col = orientation === 'w' ? file : 7 - file;
    const row = orientation === 'w' ? 7 - rank : rank;
    return { col, row };
  };

  const pointToSquare = (clientX: number, clientY: number): string | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    const file = orientation === 'w' ? col : 7 - col;
    const rankNum = orientation === 'w' ? 8 - row : row + 1;
    return FILES_ARR[file] + rankNum;
  };

  const capturePointer = (e: React.PointerEvent) => {
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // Synthetic or already-released pointers cannot be captured; dragging still works.
    }
  };

  const onPointerDown = (e: React.PointerEvent, square: string) => {
    // Right button (or Shift + left) starts a temporary arrow instead of a move.
    const wantsArrow = e.button === 2 || (e.button === 0 && e.shiftKey);
    if (wantsArrow) {
      e.preventDefault();
      capturePointer(e);
      setArrowDrag({ from: square, to: square, color: e.button === 2 ? '#34d399' : '#fbbf24' });
      return;
    }
    const piece = pieceAt(square);
    const canPick = piece && (piece.color === turn || (premoveColor && piece.color === premoveColor && turn !== premoveColor));
    if (!canPick) {
      onSquareClick(square);
      return;
    }
    if (!interactive && !premoveColor) return;
    e.preventDefault();
    capturePointer(e);
    setDrag({ square, x: e.clientX, y: e.clientY, piece, startX: e.clientX, startY: e.clientY });
    select(square);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (arrowDrag) {
      const over = pointToSquare(e.clientX, e.clientY);
      setArrowDrag((a) => (a ? { ...a, to: over } : a));
      return;
    }
    if (!drag) return;
    setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
    setHoverSquare(pointToSquare(e.clientX, e.clientY));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (arrowDrag) {
      const target = pointToSquare(e.clientX, e.clientY);
      if (target && target !== arrowDrag.from) {
        setArrows((prev) => [
          ...prev.filter((a) => !(a.from === arrowDrag.from && a.to === target)).slice(-7),
          { from: arrowDrag.from, to: target, color: arrowDrag.color },
        ]);
      } else {
        // A plain right-click clears every arrow, like chess.com.
        setArrows([]);
      }
      setArrowDrag(null);
      return;
    }
    if (!drag) return;
    const target = pointToSquare(e.clientX, e.clientY);
    const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6;
    if (target && target !== drag.square && moved) {
      if (premoveColor && turn !== premoveColor && drag.piece.color === premoveColor) {
        onPremove?.({ from: drag.square, to: target });
        select(null);
      } else if (targetMap.has(target)) attemptMove(drag.square, target);
      else {
        setShakeSquare(target);
        setTimeout(() => setShakeSquare(null), 350);
        select(null);
      }
    } else if (!moved) {
      // treat as click
      onSquareClick(drag.square);
    }
    setDrag(null);
    setHoverSquare(null);
  };

  useEffect(() => {
    if (!interactive) setInternalSelected(null);
  }, [interactive]);

  // Arrows are temporary: they disappear when the position changes.
  useEffect(() => {
    setArrows([]);
    setArrowDrag(null);
  }, [fen]);

  const dragVisible = drag && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 6;
  const dragPieceSize = boardRef.current ? boardRef.current.getBoundingClientRect().width / 8 : 60;

  return (
    <div
      ref={boardRef}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '1 / 1',
        display: 'grid',
        gridTemplateColumns: 'repeat(8, 1fr)',
        gridTemplateRows: 'repeat(8, 1fr)',
        borderRadius: 'clamp(8px, 1.5vw, 16px)',
        overflow: 'hidden',
        boxShadow: theme.glow ? `0 0 40px ${theme.glow}33, 0 18px 50px rgba(0,0,0,0.5)` : '0 18px 50px rgba(0,0,0,0.45)',
        border: '1px solid rgba(255,255,255,0.08)',
        touchAction: 'none',
        userSelect: 'none',
        cursor: interactive ? 'pointer' : 'default',
      }}
    >
      {Array.from({ length: 64 }).map((_, i) => {
        const row = Math.floor(i / 8);
        const col = i % 8;
        const file = orientation === 'w' ? col : 7 - col;
        const rankNum = orientation === 'w' ? 8 - row : row + 1;
        const square = FILES_ARR[file] + rankNum;
        const light = (file + rankNum) % 2 === 1;
        const piece = board[8 - rankNum]?.[file] || null;
        const isSelected = selected === square;
        const isTarget = targetMap.has(square);
        const isCapture = isTarget && (!!piece || targetMap.get(square)?.flags.includes('e'));
        const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
        const isCheck = checkSquare === square;
        const extra = highlights.find((h) => h.square === square);
        const isHover = dragVisible && hoverSquare === square && targetMap.has(square);
        const isDragging = drag?.square === square && dragVisible;
        return (
          <div
            key={square}
            onPointerDown={(e) => onPointerDown(e, square)}
            onClick={() => !drag && onSquareClick(square)}
            style={{
              position: 'relative',
              background: light ? theme.light : theme.dark,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: theme.glow ? `inset 0 0 20px rgba(0,0,0,0.15)` : undefined,
              animation: shakeSquare === square ? 'board-shake 0.3s' : undefined,
            }}
          >
            {isLast && <div style={{ position: 'absolute', inset: 0, background: theme.accent, opacity: 0.24 }} />}
            {premove && (premove.from === square || premove.to === square) && (
              <div style={{ position: 'absolute', inset: 0, background: '#f472b6', opacity: 0.32, boxShadow: 'inset 0 0 0 3px rgba(244,114,182,0.7)' }} />
            )}
            {hintMove && (hintMove.from === square || hintMove.to === square) && (
              <div style={{ position: 'absolute', inset: 0, background: '#fbbf24', opacity: 0.3, boxShadow: 'inset 0 0 0 3px rgba(251,191,36,0.8)' }} />
            )}
            {isSelected && <div style={{ position: 'absolute', inset: 0, background: theme.accent, opacity: 0.38, boxShadow: `inset 0 0 0 3px ${theme.accent}` }} />}
            {extra && <div style={{ position: 'absolute', inset: 0, background: extra.color, opacity: 0.45 }} />}
            {isHover && <div style={{ position: 'absolute', inset: 0, background: theme.accent, opacity: 0.3 }} />}
            {isCheck && (
              <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle, rgba(244,63,94,0.85), rgba(244,63,94,0.15) 70%)' }} />
            )}
            {isTarget && !isCapture && (
              <div style={{ position: 'absolute', width: '26%', height: '26%', borderRadius: '50%', background: 'rgba(15,23,42,0.35)', boxShadow: '0 0 0 2px rgba(255,255,255,0.12) inset' }} />
            )}
            {isTarget && isCapture && (
              <div style={{ position: 'absolute', inset: '4%', borderRadius: '50%', border: `4px solid rgba(244,63,94,0.55)`, background: 'rgba(244,63,94,0.12)' }} />
            )}
            {showCoordinates && col === 0 && (
              <span style={{ position: 'absolute', left: 4, top: 2, fontSize: 'clamp(8px, 1.1vw, 11px)', fontWeight: 700, color: light ? theme.dark : theme.light, opacity: 0.8 }}>
                {rankNum}
              </span>
            )}
            {showCoordinates && row === 7 && (
              <span style={{ position: 'absolute', right: 4, bottom: 1, fontSize: 'clamp(8px, 1.1vw, 11px)', fontWeight: 700, color: light ? theme.dark : theme.light, opacity: 0.8 }}>
                {FILES_ARR[file]}
              </span>
            )}
            <AnimatePresence initial={false}>
              {piece && !isDragging && !hiddenSquares?.has(square) && (
                <motion.div
                  key={`${square}-${piece.color}${piece.type}`}
                  initial={animations ? { scale: 0.6, opacity: 0 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ duration: animations ? 0.16 / animationSpeed : 0 }}
                  style={{ position: 'absolute', width: '82%', height: '82%', pointerEvents: 'none', zIndex: 2 }}
                >
                  <PieceSvg type={piece.type} color={piece.color} set={pieceSet} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      {(arrows.length > 0 || (arrowDrag && arrowDrag.to && arrowDrag.to !== arrowDrag.from)) && (
        <svg
          viewBox="0 0 8 8"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 3 }}
        >
          <defs>
            {[...new Set([...arrows.map((a) => a.color), arrowDrag?.color].filter(Boolean) as string[])].map((color) => (
              <marker
                key={color}
                id={`${arrowMarkerId}-${color.replace('#', '')}`}
                viewBox="0 0 10 10"
                refX="5"
                refY="5"
                markerWidth="4"
                markerHeight="4"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
              </marker>
            ))}
          </defs>
          {[...arrows, ...(arrowDrag && arrowDrag.to && arrowDrag.to !== arrowDrag.from
            ? [{ ...arrowDrag, to: arrowDrag.to as string }]
            : [])].map((arrow, i) => {
            const a = squareToXY(arrow.from);
            const b = squareToXY(arrow.to);
            const x1 = a.col + 0.5;
            const y1 = a.row + 0.5;
            const x2 = b.col + 0.5;
            const y2 = b.row + 0.5;
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy) || 1;
            const shrinkStart = 0.22;
            const shrinkEnd = 0.3;
            return (
              <line
                key={`${arrow.from}-${arrow.to}-${i}`}
                x1={x1 + (dx / len) * shrinkStart}
                y1={y1 + (dy / len) * shrinkStart}
                x2={x2 - (dx / len) * shrinkEnd}
                y2={y2 - (dy / len) * shrinkEnd}
                stroke={arrow.color}
                strokeWidth={0.16}
                strokeLinecap="round"
                opacity={0.85}
                markerEnd={`url(#${arrowMarkerId}-${arrow.color.replace('#', '')})`}
              />
            );
          })}
        </svg>
      )}
      {dragVisible && drag && (
        <div
          style={{
            position: 'fixed',
            left: drag.x - dragPieceSize / 2,
            top: drag.y - dragPieceSize / 2,
            width: dragPieceSize,
            height: dragPieceSize,
            pointerEvents: 'none',
            zIndex: 100,
            filter: 'drop-shadow(0 12px 16px rgba(0,0,0,0.5))',
            transform: 'scale(1.12)',
          }}
        >
          <PieceSvg type={drag.piece.type} color={drag.piece.color} set={pieceSet} />
        </div>
      )}
      {disabledReason && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(2,6,16,0.55)', backdropFilter: 'blur(2px)', display: 'grid', placeItems: 'center', zIndex: 5 }}>
          <div style={{ padding: '10px 16px', borderRadius: 12, background: 'var(--panel-solid)', border: '1px solid var(--border)', fontSize: 13, fontWeight: 600 }}>
            {disabledReason}
          </div>
        </div>
      )}
      <style>{`@keyframes board-shake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }`}</style>
    </div>
  );
}

export function findKingSquare(fen: string, color: Color): string | null {
  const rows = fen.split(' ')[0].split('/');
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) {
        file += Number(ch);
      } else {
        if (ch === (color === 'w' ? 'K' : 'k')) return FILES_ARR[file] + (8 - r);
        file++;
      }
    }
  }
  return null;
}
