import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Lock, Palette, ShoppingBag, Sparkles } from 'lucide-react';
import { useApp } from '../stores/app';
import { useSettings } from '../stores/settings';
import { api } from '../lib/api';
import { sound } from '../lib/sound';
import { BOARD_THEMES, PIECE_SETS, PieceSvg } from '../components/PieceSvg';
import { PieceEditor } from '../components/PieceEditor';
import type { Cosmetic } from '../types';

const CATEGORIES = [
  { id: 'board', name: 'Boards', icon: '▦' },
  { id: 'pieces', name: 'Piece sets', icon: '♞' },
  { id: 'draw', name: 'Draw pieces', icon: '✎' },
  { id: 'sound', name: 'Sounds', icon: '♪' },
  { id: 'avatar', name: 'Avatars', icon: '◉' },
  { id: 'background', name: 'Profiles', icon: '▤' },
  { id: 'cursor', name: 'Cursors', icon: '➤' },
  { id: 'mate', name: 'Checkmate FX', icon: '✹' },
];

const RARITY_COLORS: Record<string, string> = {
  common: '#94a3b8',
  rare: '#3fa6ff',
  epic: '#a78bfa',
  legendary: '#fbbf24',
};

function BoardPreview({ themeId }: { themeId: string }) {
  const t = BOARD_THEMES[themeId] || BOARD_THEMES['board-dark'];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', aspectRatio: '1', borderRadius: 8, overflow: 'hidden', width: '100%' }}>
      {Array.from({ length: 16 }).map((_, i) => {
        const r = Math.floor(i / 4);
        const c = i % 4;
        return <div key={i} style={{ background: (r + c) % 2 === 0 ? t.light : t.dark }} />;
      })}
    </div>
  );
}

function CosmeticPreview({ item, equippedId }: { item: Cosmetic; equippedId?: string }) {
  const { settings } = useSettings();
  if (item.type === 'board') {
    return <BoardPreview themeId={item.id} />;
  }
  if (item.type === 'pieces') {
    return (
      <div className="row" style={{ justifyContent: 'center', gap: 6, padding: '8px 0' }}>
        {['k', 'q', 'n', 'p'].map((p) => (
          <div key={p} style={{ width: 32, height: 32 }}>
            <PieceSvg type={p} color="w" set={item.id} />
          </div>
        ))}
        <div style={{ width: 32, height: 32 }}>
          <PieceSvg type="q" color="b" set={item.id} />
        </div>
      </div>
    );
  }
  if (item.type === 'avatar') {
    return <div style={{ fontSize: 34, textAlign: 'center', padding: '8px 0' }}>{item.emoji}</div>;
  }
  if (item.type === 'background') {
    return <div style={{ height: 54, borderRadius: 8, background: item.gradient }} />;
  }
  if (item.type === 'sound') {
    return (
      <div className="row" style={{ justifyContent: 'center', gap: 8, padding: '12px 0' }}>
        <button className="btn btn-sm" onClick={() => {
          const prev = settings.soundPack;
          sound.configure({ pack: item.id });
          sound.play('move');
          setTimeout(() => sound.play('capture'), 250);
          setTimeout(() => sound.play('check'), 500);
          setTimeout(() => sound.configure({ pack: prev }), 900);
        }}>▶ Preview</button>
      </div>
    );
  }
  if (item.type === 'cursor') {
    return <div className="center" style={{ fontSize: 26, padding: '12px 0' }}>{item.id === 'cursor-sparkle' ? '✨' : item.id === 'cursor-knight' ? '♞' : item.id === 'cursor-glow' ? '◈' : '➤'}</div>;
  }
  if (item.type === 'mate') {
    return <div className="center" style={{ fontSize: 26, padding: '12px 0' }}>{item.id === 'mate-explosion' ? '💥' : item.id === 'mate-crown' ? '👑' : item.id === 'mate-glitch' ? '⚡' : '♚'}</div>;
  }
  return null;
}

export function CustomizePage({ shopMode = false }: { shopMode?: boolean }) {
  const { user, catalog, setUser, showToast } = useApp();
  const { settings, update } = useSettings();
  const navigate = useNavigate();
  const [category, setCategory] = useState('board');
  const [preview, setPreview] = useState<Cosmetic | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const items = useMemo(() => (catalog?.cosmetics || []).filter((c) => c.type === category), [catalog, category]);
  const owned = new Set(user?.ownedCosmetics || []);
  const equipped = user?.equipped || {};
  const equippedId = equipped[category];

  const equip = async (item: Cosmetic) => {
    if (!user) { navigate('/welcome'); return; }
    if (!owned.has(item.id) && item.price > 0) {
      await buy(item);
      return;
    }
    setBusy(item.id);
    try {
      const { user: next } = await api.equipCosmetic(item.id);
      setUser(next);
      if (item.type === 'board') update({ boardTheme: item.id });
      if (item.type === 'pieces') update({ pieceSet: item.id });
      if (item.type === 'sound') update({ soundPack: item.id });
      sound.play('click');
      showToast(`${item.name} equipped`, 'success');
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const buy = async (item: Cosmetic) => {
    if (!user) { navigate('/welcome'); return; }
    setBusy(item.id);
    try {
      const { user: next } = await api.buyCosmetic(item.id);
      setUser(next);
      sound.play('unlock');
      showToast(`Unlocked ${item.name}!`, 'reward');
      const { user: afterEquip } = await api.equipCosmetic(item.id);
      setUser(afterEquip);
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="page">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row-between wrap" style={{ marginBottom: 20 }}>
          <div>
            <div className="row" style={{ gap: 8, marginBottom: 6 }}>
              <span className="chip chip-violet">{shopMode ? <><ShoppingBag size={12} /> Cosmetic shop</> : <><Palette size={12} /> Customization</>}</span>
            </div>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)' }}>{shopMode ? 'The Shop' : 'Make it yours'}</h1>
            <p className="muted" style={{ marginTop: 6 }}>Everything is cosmetic and earned with coins. No real-money purchases, ever.</p>
          </div>
          {user && (
            <div className="chip chip-gold" style={{ fontSize: 14, padding: '8px 14px' }}>
              <span style={{ fontSize: 15 }}>◉</span> {user.coins} coins
            </div>
          )}
        </div>

        <div className="row wrap" style={{ gap: 6, marginBottom: 18 }}>
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`btn btn-sm ${category === c.id ? 'btn-primary' : ''}`} onClick={() => { setCategory(c.id); setPreview(null); sound.play('click'); }}>
              <span>{c.icon}</span> {c.name}
            </button>
          ))}
        </div>

        {category === 'draw' ? (
          <PieceEditor />
        ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 20, alignItems: 'start' }} id="customize-layout">
          <div className="grid grid-3">
            {items.map((item) => {
              const isOwned = owned.has(item.id) || item.price === 0;
              const isEquipped = equippedId === item.id || item.id === settings.boardTheme || item.id === settings.pieceSet || item.id === settings.soundPack;
              return (
                <div key={item.id} className="card card-hover" style={{ overflow: 'hidden', borderColor: isEquipped ? 'rgba(251,191,36,0.55)' : undefined }}>
                  <div style={{ padding: 12, background: 'rgba(2,6,16,0.35)' }}>
                    <CosmeticPreview item={item} equippedId={equippedId} />
                  </div>
                  <div style={{ padding: '10px 12px 12px' }}>
                    <div className="row-between" style={{ marginBottom: 6 }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }} className="truncate">{item.name}</span>
                      <span className="tiny" style={{ color: RARITY_COLORS[item.rarity], textTransform: 'capitalize' }}>{item.rarity}</span>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <button className="btn btn-sm stretch" onClick={() => setPreview(item)} style={{ padding: '5px 8px' }}>
                        <Sparkles size={12} /> Preview
                      </button>
                      {isEquipped ? (
                        <span className="chip chip-gold" style={{ padding: '4px 8px' }}><Check size={11} /> On</span>
                      ) : isOwned ? (
                        <button className="btn btn-sm btn-primary" style={{ padding: '5px 8px' }} onClick={() => equip(item)} disabled={busy === item.id}>Equip</button>
                      ) : (
                        <button className="btn btn-sm btn-gold" style={{ padding: '5px 8px' }} onClick={() => buy(item)} disabled={busy === item.id}>
                          {item.price} ◉
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="stack" style={{ gap: 16 }}>
            {preview && (
              <div className="card card-pad">
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{preview.name}</span>
                  <span className="tiny" style={{ color: RARITY_COLORS[preview.rarity], textTransform: 'capitalize' }}>{preview.rarity}</span>
                </div>
                <div style={{ borderRadius: 10, overflow: 'hidden', background: 'rgba(2,6,16,0.4)', padding: 10 }}>
                  <CosmeticPreview item={preview} />
                </div>
                {preview.description && <p className="muted small" style={{ margin: '10px 0 0' }}>{preview.description}</p>}
                <button className="btn btn-primary btn-sm btn-block" style={{ marginTop: 12 }} onClick={() => equip(preview)} disabled={busy === preview.id}>
                  {owned.has(preview.id) || preview.price === 0 ? 'Equip' : `Buy for ${preview.price} coins`}
                </button>
              </div>
            )}
            <div className="card card-pad">
              <div className="row" style={{ gap: 8, marginBottom: 10 }}><Palette size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Board appearance</span></div>
              <div className="stack" style={{ gap: 12 }}>
                <div className="field">
                  <span className="field-label">Board size</span>
                  <input type="range" min={60} max={100} value={settings.boardSize} onChange={(e) => update({ boardSize: Number(e.target.value) })} />
                </div>
                <label className="row" style={{ gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={settings.showCoordinates} onChange={(e) => update({ showCoordinates: e.target.checked })} /> Show coordinates
                </label>
                <label className="row" style={{ gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={settings.showLegalMoves} onChange={(e) => update({ showLegalMoves: e.target.checked })} /> Legal move indicators
                </label>
                <label className="row" style={{ gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={settings.animations} onChange={(e) => update({ animations: e.target.checked })} /> Piece animations
                </label>
                <label className="row" style={{ gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={settings.autoQueen} onChange={(e) => update({ autoQueen: e.target.checked })} /> Auto-queen promotion
                </label>
              </div>
            </div>
            <div className="card card-pad">
              <div className="row" style={{ gap: 8, marginBottom: 10 }}><Lock size={15} className="gold" /><span style={{ fontWeight: 700, fontSize: 14 }}>Unlock with progress</span></div>
              <p className="muted small" style={{ margin: 0, lineHeight: 1.6 }}>Earn coins by winning games, completing achievements, and finishing daily challenges. Rarer skins cost more.</p>
            </div>
          </div>
        </div>
        )}
      </motion.div>
      <style>{`@media (max-width: 980px){ #customize-layout { grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </div>
  );
}

export function ShopPage() {
  return <CustomizePage shopMode />;
}
