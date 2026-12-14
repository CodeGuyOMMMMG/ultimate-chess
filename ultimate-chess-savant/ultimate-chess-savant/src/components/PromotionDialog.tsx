import { motion } from 'framer-motion';
import type { Color } from '../types';
import { PieceSvg } from './PieceSvg';

export function PromotionDialog({
  color, pieceSet, onSelect, onCancel,
}: {
  color: Color;
  pieceSet: string;
  onSelect: (piece: string) => void;
  onCancel: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="card card-pad"
        style={{ width: 'auto', minWidth: 300, textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ marginBottom: 4, fontSize: 18 }}>Promotion</h3>
        <p className="muted small" style={{ margin: '0 0 14px' }}>Choose your new piece</p>
        <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
          {['q', 'r', 'b', 'n'].map((p) => (
            <button
              key={p}
              onClick={() => onSelect(p)}
              style={{
                width: 66, height: 66, borderRadius: 14, border: '1px solid var(--border)',
                background: 'rgba(148,163,184,0.08)', cursor: 'pointer', padding: 8,
                transition: 'all .15s ease',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(139,92,246,0.2)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(148,163,184,0.08)'; e.currentTarget.style.transform = 'none'; }}
              title={{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[p]}
            >
              <PieceSvg type={p} color={color} set={pieceSet} />
            </button>
          ))}
        </div>
        <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={onCancel}>Cancel</button>
      </motion.div>
    </div>
  );
}
