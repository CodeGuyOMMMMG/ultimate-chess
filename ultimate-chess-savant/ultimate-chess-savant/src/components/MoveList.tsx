import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { MoveEntry } from '../types';
import { MOVE_LABEL_STYLES } from '../lib/labels';

export function MoveList({
  moves, selectedPly, onSelect, labels,
}: {
  moves: MoveEntry[];
  selectedPly: number | null;
  onSelect: (ply: number) => void;
  labels?: Record<number, { label: string; color: string; icon: string }>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selectedPly == null && ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [moves.length, selectedPly]);

  if (!moves.length) {
    return <div className="muted small" style={{ padding: 16, textAlign: 'center' }}>No moves yet</div>;
  }

  const rows: { number: number; white?: MoveEntry; black?: MoveEntry; whitePly?: number; blackPly?: number }[] = [];
  moves.forEach((m, i) => {
    const idx = Math.floor(i / 2);
    if (!rows[idx]) rows[idx] = { number: idx + 1 };
    if (m.color === 'w') { rows[idx].white = m; rows[idx].whitePly = i + 1; }
    else { rows[idx].black = m; rows[idx].blackPly = i + 1; }
  });

  const renderCell = (m: MoveEntry | undefined, ply: number | undefined) => {
    if (!m || ply == null) return <span />;
    const selected = selectedPly === ply;
    const label = labels?.[ply];
    const eventLabel = m.events?.length ? { icon: '✦', color: '#f0abfc' } : null;
    const finalLabel = label || eventLabel;
    return (
      <button
        onClick={() => onSelect(ply)}
        style={{
          display: 'flex', alignItems: 'center', gap: 5, padding: '4px 8px', borderRadius: 7,
          background: selected ? 'rgba(139,92,246,0.22)' : 'transparent',
          border: selected ? '1px solid rgba(139,92,246,0.4)' : '1px solid transparent',
          cursor: 'pointer', fontWeight: 600, fontSize: 13, textAlign: 'left', color: 'inherit', minWidth: 0,
        }}
      >
        <span className="truncate">{m.san}</span>
        {finalLabel && (
          <span style={{ color: finalLabel.color, fontSize: 11, fontWeight: 800, flexShrink: 0 }}>{finalLabel.icon}</span>
        )}
      </button>
    );
  };

  return (
    <div ref={ref} style={{ maxHeight: 240, overflow: 'auto', padding: '4px 6px 8px' }}>
      {rows.map((row) => (
        <motion.div
          key={row.number}
          layout={false}
          style={{ display: 'grid', gridTemplateColumns: '30px 1fr 1fr', alignItems: 'center', gap: 2, borderRadius: 6 }}
        >
          <span className="tiny faint mono" style={{ paddingLeft: 8 }}>{row.number}.</span>
          {renderCell(row.white, row.whitePly)}
          {renderCell(row.black, row.blackPly)}
        </motion.div>
      ))}
      {MOVE_LABEL_STYLES.length > 0 && null}
    </div>
  );
}
