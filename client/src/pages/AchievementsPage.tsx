import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import { useApp } from '../stores/app';
import { api } from '../lib/api';
import type { Achievement } from '../types';

export function AchievementsPage() {
  const { user, catalog } = useApp();
  const [list, setList] = useState<Achievement[]>(catalog?.achievements || []);
  const [loading, setLoading] = useState(!catalog);

  useEffect(() => {
    if (!user) { setList(catalog?.achievements?.map((a) => ({ ...a, unlocked: false })) || []); return; }
    setLoading(true);
    api.profile()
      .then((res) => setList(res.achievements))
      .catch(() => setList(catalog?.achievements || []))
      .finally(() => setLoading(false));
  }, [user?.id, catalog]);

  const unlockedCount = list.filter((a) => a.unlocked).length;

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}><span className="chip chip-gold"><Award size={12} /> Trophies</span></div>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)' }}>Achievements</h1>
        <p className="muted" style={{ marginTop: 6, marginBottom: 20 }}>
          {unlockedCount} of {list.length} unlocked. Each one grants XP and coins.
        </p>
        <div className="grid grid-3">
          {list.map((a, i) => (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.3) }}
              className="card card-pad"
              style={{
                opacity: a.unlocked ? 1 : 0.55,
                borderColor: a.unlocked ? 'rgba(251,191,36,0.35)' : undefined,
                background: a.unlocked ? 'linear-gradient(135deg, rgba(251,191,36,0.1), rgba(17,22,35,0.8))' : undefined,
                display: 'flex', gap: 12, alignItems: 'flex-start',
              }}
            >
              <div style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', fontSize: 22, background: a.unlocked ? 'rgba(251,191,36,0.16)' : 'rgba(148,163,184,0.08)', border: `1px solid ${a.unlocked ? 'rgba(251,191,36,0.4)' : 'var(--border)'}`, flexShrink: 0 }}>
                {a.icon}
              </div>
              <div className="stretch">
                <div className="row-between" style={{ gap: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{a.name}</span>
                  {a.unlocked ? <CheckCircle2 size={15} color="#fbbf24" /> : <Lock size={13} className="faint" />}
                </div>
                <div className="muted small" style={{ marginTop: 3, lineHeight: 1.5 }}>{a.description}</div>
                <div className="row tiny" style={{ gap: 6, marginTop: 8 }}>
                  <span className="chip chip-violet" style={{ padding: '1px 7px' }}>+{a.xp} XP</span>
                  <span className="chip chip-gold" style={{ padding: '1px 7px' }}>+{a.coins} ◉</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
        {loading && <div className="center" style={{ padding: 30 }}><div className="spinner" /></div>}
      </motion.div>
    </div>
  );
}
