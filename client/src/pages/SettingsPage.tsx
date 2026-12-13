import { useState } from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Volume2, Monitor, Gamepad2, Palette } from 'lucide-react';
import { useSettings } from '../stores/settings';
import { useApp } from '../stores/app';
import { api } from '../lib/api';
import { sound } from '../lib/sound';

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => { onChange(!checked); sound.play('click'); }}
      aria-pressed={checked}
      style={{
        width: 44, height: 24, borderRadius: 999, border: 'none', cursor: 'pointer',
        background: checked ? 'linear-gradient(135deg,#8b5cf6,#6366f1)' : 'rgba(148,163,184,0.25)',
        position: 'relative', transition: 'background .2s ease', flexShrink: 0,
      }}
    >
      <span style={{
        position: 'absolute', top: 3, left: checked ? 23 : 3, width: 18, height: 18,
        borderRadius: '50%', background: 'white', transition: 'left .2s ease',
        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
      }} />
    </button>
  );
}

function Row({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="row-between" style={{ padding: '11px 0', borderBottom: '1px solid rgba(148,163,184,0.08)', gap: 16 }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{label}</div>
        {desc && <div className="tiny faint" style={{ marginTop: 2 }}>{desc}</div>}
      </div>
      {children}
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: typeof Volume2; children: React.ReactNode }) {
  return (
    <div className="card card-pad" style={{ marginBottom: 16 }}>
      <div className="row" style={{ gap: 8, marginBottom: 6 }}>
        <Icon size={16} className="gold" />
        <h3 style={{ fontSize: 16 }}>{title}</h3>
      </div>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const { settings, update, reset } = useSettings();
  const { user, setUser, catalog, showToast } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);

  const cosmetics = catalog?.cosmetics || [];
  const owned = new Set(user?.ownedCosmetics || []);
  const canUse = (id: string) => {
    const item = cosmetics.find((c) => c.id === id);
    if (!item) return true; // catalog offline: nothing to validate against
    if (item.price === 0) return true;
    return owned.has(id);
  };

  // Cosmetic changes go through the server so ownership is always enforced.
  const chooseCosmetic = async (id: string, kind: 'board' | 'pieces' | 'sound') => {
    if (!canUse(id)) {
      showToast('You do not own that cosmetic yet. Unlock it in the shop.', 'error');
      return;
    }
    if (user) {
      try {
        const { user: next } = await api.equipCosmetic(id);
        setUser(next);
      } catch (e) {
        showToast((e as Error).message, 'error');
        return;
      }
    }
    if (kind === 'board') update({ boardTheme: id });
    if (kind === 'pieces') update({ pieceSet: id });
    if (kind === 'sound') {
      update({ soundPack: id });
      sound.configure({ pack: id });
      sound.play('move');
    }
  };

  const optionsFor = (type: string, fallback: { id: string; name: string }[]) => {
    const list = cosmetics.filter((c) => c.type === type).map((c) => ({ id: c.id, name: c.name }));
    return list.length ? list : fallback;
  };
  const renderOptions = (list: { id: string; name: string }[]) => list.map((o) => (
    <option key={o.id} value={o.id} disabled={!canUse(o.id)}>
      {o.name}{canUse(o.id) ? '' : ' 🔒'}
    </option>
  ));

  return (
    <div className="page" style={{ maxWidth: 860 }}>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row" style={{ gap: 8, marginBottom: 6 }}><span className="chip chip-violet"><Monitor size={12} /> Preferences</span></div>
        <div className="row-between" style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)' }}>Settings</h1>
          <button className="btn btn-sm" onClick={() => { if (confirmReset) { reset(); setConfirmReset(false); sound.play('navigate'); } else setConfirmReset(true); }}>
            <RotateCcw size={14} /> {confirmReset ? 'Confirm reset?' : 'Reset defaults'}
          </button>
        </div>

        <Section title="Audio" icon={Volume2}>
          <Row label="Sound effects" desc="Moves, captures, check, UI clicks">
            <div className="row" style={{ gap: 10 }}>
              <input type="range" min={0} max={100} value={Math.round(settings.soundVolume * 100)} onChange={(e) => update({ soundVolume: Number(e.target.value) / 100 })} style={{ width: 130 }} />
              <span className="tiny mono faint" style={{ width: 34 }}>{Math.round(settings.soundVolume * 100)}%</span>
            </div>
          </Row>
          <Row label="Background music" desc="Ambient generative chords">
            <div className="row" style={{ gap: 10 }}>
              <input type="range" min={0} max={100} value={Math.round(settings.musicVolume * 100)} onChange={(e) => update({ musicVolume: Number(e.target.value) / 100 })} style={{ width: 130 }} />
              <span className="tiny mono faint" style={{ width: 34 }}>{Math.round(settings.musicVolume * 100)}%</span>
            </div>
          </Row>
          <Row label="Mute everything">
            <Toggle checked={settings.muted} onChange={(v) => update({ muted: v })} />
          </Row>
          <Row label="Sound pack" desc={user ? 'Locked packs can be bought in the shop' : undefined}>
            <select className="input" value={settings.soundPack} onChange={(e) => chooseCosmetic(e.target.value, 'sound')} style={{ width: 190 }}>
              {renderOptions(optionsFor('sound', [
                { id: 'sound-classic', name: 'Classic' },
                { id: 'sound-crystal', name: 'Crystal' },
                { id: 'sound-retro', name: 'Retro Arcade' },
                { id: 'sound-deep', name: 'Deep Space' },
              ]))}
            </select>
          </Row>
          <div className="row" style={{ gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
            {(['move', 'capture', 'check', 'checkmate', 'brilliant', 'chaos', 'achievement'] as const).map((s) => (
              <button key={s} className="btn btn-sm" onClick={() => sound.play(s)}>▶ {s}</button>
            ))}
          </div>
        </Section>

        <Section title="Board & pieces" icon={Palette}>
          <Row label="Board theme" desc={user ? 'Locked boards can be bought in the shop' : undefined}>
            <select className="input" value={settings.boardTheme} onChange={(e) => chooseCosmetic(e.target.value, 'board')} style={{ width: 190 }}>
              {renderOptions(optionsFor('board', [
                { id: 'board-dark', name: 'Midnight' },
                { id: 'board-wood', name: 'Classic Wood' },
              ]))}
            </select>
          </Row>
          <Row label="Piece set" desc={user ? 'Locked sets can be bought in the shop' : undefined}>
            <select className="input" value={settings.pieceSet} onChange={(e) => chooseCosmetic(e.target.value, 'pieces')} style={{ width: 190 }}>
              {renderOptions(optionsFor('pieces', [
                { id: 'pieces-modern', name: 'Modern' },
                { id: 'pieces-classic', name: 'Staunton Classic' },
              ]))}
            </select>
          </Row>
          <Row label="Board size" desc="Adjust for your screen">
            <div className="row" style={{ gap: 10 }}>
              <input type="range" min={60} max={100} value={settings.boardSize} onChange={(e) => update({ boardSize: Number(e.target.value) })} style={{ width: 130 }} />
              <span className="tiny mono faint" style={{ width: 34 }}>{settings.boardSize}%</span>
            </div>
          </Row>
        </Section>

        <Section title="Gameplay" icon={Gamepad2}>
          <Row label="Show legal move indicators"><Toggle checked={settings.showLegalMoves} onChange={(v) => update({ showLegalMoves: v })} /></Row>
          <Row label="Show coordinates"><Toggle checked={settings.showCoordinates} onChange={(v) => update({ showCoordinates: v })} /></Row>
          <Row label="Piece animations"><Toggle checked={settings.animations} onChange={(v) => update({ animations: v })} /></Row>
          <Row label="Animation speed">
            <div className="row" style={{ gap: 10 }}>
              <input type="range" min={60} max={200} value={Math.round(settings.animationSpeed * 100)} onChange={(e) => update({ animationSpeed: Number(e.target.value) / 100 })} style={{ width: 130 }} />
              <span className="tiny mono faint" style={{ width: 34 }}>{(settings.animationSpeed).toFixed(1)}x</span>
            </div>
          </Row>
          <Row label="Auto-queen promotion" desc="Skip the promotion menu for queens"><Toggle checked={settings.autoQueen} onChange={(v) => update({ autoQueen: v })} /></Row>
          <Row label="Move confirmation" desc="Click a piece, then a destination"><Toggle checked={settings.moveConfirmation} onChange={(v) => update({ moveConfirmation: v })} /></Row>
        </Section>
      </motion.div>
    </div>
  );
}
