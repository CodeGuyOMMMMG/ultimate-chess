import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type { MoveEvent } from '../types';

// Floating banners for server-driven chaos events. Both players receive the same
// events in the same order because the server is the only source of randomness.
export function ChaosOverlay({ events }: { events: MoveEvent[] }) {
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 20, overflow: 'hidden', borderRadius: 16 }}>
      <AnimatePresence>
        {events.slice(-2).map((event, i) => (
          <motion.div
            key={`${event.title}-${event.moveIndex}-${i}`}
            initial={{ opacity: 0, y: -18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ type: 'spring', damping: 16, stiffness: 260 }}
            style={{
              position: 'absolute', top: 14 + i * 64, left: '50%', transform: 'translateX(-50%)',
              padding: '8px 16px', borderRadius: 12,
              background: 'linear-gradient(135deg, rgba(88,28,135,0.92), rgba(30,10,60,0.92))',
              border: '1px solid rgba(240,171,252,0.45)',
              boxShadow: '0 8px 30px rgba(168,85,247,0.35)',
              display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
              maxWidth: '92%',
            }}
          >
            <Sparkles size={15} color="#f0abfc" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 13, color: '#fae8ff' }}>{event.title}</div>
              <div style={{ fontSize: 11, color: '#e9d5ff', opacity: 0.9, overflow: 'hidden', textOverflow: 'ellipsis' }}>{event.description}</div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
