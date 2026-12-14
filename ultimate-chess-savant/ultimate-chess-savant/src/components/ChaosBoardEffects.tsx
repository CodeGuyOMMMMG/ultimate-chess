import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Color, MoveEvent } from '../types';
import { PieceSvg } from './PieceSvg';

interface Ghost {
  uid: string;
  piece: { type: string; color: Color };
  from: string;
  to: string;
  delay: number;
  kind: 'arc' | 'swap' | 'shuffle';
}

interface Pulse {
  uid: string;
  square: string;
  kind: 'transform' | 'spawn' | 'bless' | 'shield';
  color: string;
}

function toXY(square: string, orientation: Color) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const col = orientation === 'w' ? file : 7 - file;
  const row = orientation === 'w' ? 7 - rank : rank;
  return { col, row };
}

const CELL = 12.5; // percent per square

/**
 * Draws the chaos events as motion: pieces visibly jump, swap and swirl instead of
 * blinking to their new squares. Destination squares are hidden while a piece is
 * in flight so nothing appears twice.
 */
export function ChaosBoardEffects({
  events, orientation, pieceSet, onHiddenChange,
}: {
  events: MoveEvent[];
  orientation: Color;
  pieceSet: string;
  onHiddenChange?: (hidden: Set<string>) => void;
}) {
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    const newGhosts: Ghost[] = [];
    const newPulses: Pulse[] = [];
    for (const ev of events) {
      const uid = ev._uid || `${ev.type}-${ev.moveIndex}-${ev.title}-${ev.from || ev.square || ''}`;
      if (seen.current.has(uid)) continue;
      seen.current.add(uid);
      if ((ev.type === 'teleport' || ev.type === 'randomMove' || ev.type === 'pawnStorm') && ev.from && ev.to && ev.piece) {
        newGhosts.push({ uid, piece: ev.piece, from: ev.from, to: ev.to, delay: 0, kind: 'arc' });
      } else if (ev.type === 'swap' && ev.squares?.length === 2 && ev.pieces?.length === 2) {
        newGhosts.push({ uid: `${uid}-a`, piece: ev.pieces[0], from: ev.squares[0], to: ev.squares[1], delay: 0, kind: 'swap' });
        newGhosts.push({ uid: `${uid}-b`, piece: ev.pieces[1], from: ev.squares[1], to: ev.squares[0], delay: 0, kind: 'swap' });
      } else if (ev.type === 'boardShuffle' && ev.mapping) {
        ev.mapping.slice(0, 16).forEach((m, i) => newGhosts.push({
          uid: `${uid}-${i}`, piece: m.piece, from: m.from, to: m.to, delay: i * 0.015, kind: 'shuffle',
        }));
      } else if (ev.square) {
        newPulses.push({
          uid,
          square: ev.square,
          kind: ev.type === 'materialize' ? 'spawn' : ev.type === 'squareBlessing' ? 'bless' : ev.type === 'shield' ? 'shield' : 'transform',
          color: ev.type === 'colorFlip' ? '#f472b6' : ev.type === 'materialize' ? '#34d399' : '#a78bfa',
        });
      }
    }
    if (newGhosts.length) setGhosts((g) => [...g, ...newGhosts]);
    if (newPulses.length) setPulses((p) => [...p, ...newPulses]);
    if (newGhosts.length || newPulses.length) {
      const timer = setTimeout(() => {
        setGhosts((g) => g.filter((x) => !newGhosts.some((n) => n.uid === x.uid)));
        setPulses((p) => p.filter((x) => !newPulses.some((n) => n.uid === x.uid)));
      }, 1400);
      return () => clearTimeout(timer);
    }
  }, [events]);

  useEffect(() => {
    onHiddenChange?.(new Set(ghosts.map((g) => g.to)));
  }, [ghosts]);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4, overflow: 'hidden', borderRadius: 16 }}>
      <AnimatePresence>
        {ghosts.map((g) => {
          const a = toXY(g.from, orientation);
          const b = toXY(g.to, orientation);
          return (
            <motion.div
              key={g.uid}
              initial={{ left: `${a.col * CELL}%`, top: `${a.row * CELL}%`, opacity: 0, scale: 0.7 }}
              animate={{
                left: `${b.col * CELL}%`,
                top: `${b.row * CELL}%`,
                opacity: [0, 1, 1, 0.9, 0],
                scale: g.kind === 'shuffle' ? [0.8, 1.15, 1, 0.9] : [0.8, 1.35, 1.15, 0.9],
                rotate: g.kind === 'swap' ? [0, 16, -10, 0] : [0, 10, -6, 0],
                y: g.kind === 'arc' ? [0, -24, -10, 0] : [0, -10, 0],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: g.kind === 'shuffle' ? 0.6 : 0.85, delay: g.delay, ease: 'easeInOut' }}
              style={{
                position: 'absolute',
                width: `${CELL}%`,
                height: `${CELL}%`,
                filter: 'drop-shadow(0 0 9px rgba(167,139,250,0.9))',
              }}
            >
              <PieceSvg type={g.piece.type} color={g.piece.color} set={pieceSet} />
            </motion.div>
          );
        })}
        {pulses.map((p) => {
          const { col, row } = toXY(p.square, orientation);
          return (
            <motion.div
              key={p.uid}
              initial={{ opacity: 0.95, scale: 0.35 }}
              animate={{ opacity: 0, scale: p.kind === 'bless' ? 2.6 : 2 }}
              transition={{ duration: 0.95, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                left: `${col * CELL}%`,
                top: `${row * CELL}%`,
                width: `${CELL}%`,
                height: `${CELL}%`,
                borderRadius: p.kind === 'shield' ? 8 : '50%',
                border: `3px solid ${p.color}`,
                boxShadow: `0 0 22px ${p.color}, inset 0 0 18px ${p.color}`,
              }}
            />
          );
        })}
      </AnimatePresence>
    </div>
  );
}
