import { useCustomPieces } from '../stores/customPieces';

// Vector piece sets. Every set shares the same recognizable silhouette; sets
// differ by fill, stroke, gradient, glow and small decorative extras, which is
// exactly how classic icon sheets vary their pieces.

export interface PieceStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  gradient?: [string, string];
  glow?: string;
  pixel?: boolean;
  fillNone?: boolean;
  extras?: 'dots' | 'flame' | 'heart' | 'cross' | null;
}

export const PIECE_SETS: Record<string, { name: string; shape?: PieceShape; style: (color: 'w' | 'b') => PieceStyle }> = {
  'pieces-classic': {
    name: 'Staunton Classic',
    style: (c) => c === 'w'
      ? { fill: '#f7f1e3', stroke: '#2b2118', strokeWidth: 1.4, gradient: ['#fffdf6', '#e8dcc2'], extras: 'cross' }
      : { fill: '#2f2a24', stroke: '#0c0a08', strokeWidth: 1.2, gradient: ['#4a423a', '#1c1814'] },
  },
  'pieces-modern': {
    name: 'Modern',
    shape: 'minimal',
    style: (c) => c === 'w'
      ? { fill: '#e9eef7', stroke: '#5b647a', strokeWidth: 1.2, gradient: ['#ffffff', '#c9d3e6'] }
      : { fill: '#2b3347', stroke: '#0f1420', strokeWidth: 1.2, gradient: ['#3d4a66', '#1a2032'] },
  },
  'pieces-glass': {
    name: 'Glass',
    style: (c) => c === 'w'
      ? { fill: 'rgba(220,240,255,0.55)', stroke: 'rgba(160,220,255,0.9)', strokeWidth: 1.4, gradient: ['rgba(255,255,255,0.8)', 'rgba(160,210,255,0.25)'], glow: 'rgba(120,200,255,0.5)' }
      : { fill: 'rgba(120,160,220,0.4)', stroke: 'rgba(180,220,255,0.7)', strokeWidth: 1.4, gradient: ['rgba(180,220,255,0.5)', 'rgba(60,90,160,0.25)'], glow: 'rgba(120,160,255,0.4)' },
  },
  'pieces-gold': {
    name: 'Gold Leaf',
    style: (c) => c === 'w'
      ? { fill: '#f7d774', stroke: '#7a5a12', strokeWidth: 1.3, gradient: ['#fff2b8', '#d9a520'], glow: 'rgba(251,191,36,0.35)' }
      : { fill: '#b8862e', stroke: '#4a3008', strokeWidth: 1.3, gradient: ['#e0b256', '#8a5f14'] },
  },
  'pieces-silver': {
    name: 'Sterling',
    style: (c) => c === 'w'
      ? { fill: '#eef2f6', stroke: '#5b6675', strokeWidth: 1.3, gradient: ['#ffffff', '#b9c4d0'] }
      : { fill: '#5c6775', stroke: '#1f2630', strokeWidth: 1.3, gradient: ['#8593a3', '#3a424e'] },
  },
  'pieces-neon': {
    name: 'Neon Pulse',
    style: (c) => c === 'w'
      ? { fill: 'rgba(34,211,238,0.25)', stroke: '#22d3ee', strokeWidth: 1.8, glow: '#22d3ee' }
      : { fill: 'rgba(244,114,182,0.25)', stroke: '#f472b6', strokeWidth: 1.8, glow: '#f472b6' },
  },
  'pieces-future': {
    name: 'Futuristic',
    shape: 'minimal',
    style: (c) => c === 'w'
      ? { fill: '#dbeafe', stroke: '#3b82f6', strokeWidth: 1.6, gradient: ['#f0f9ff', '#93c5fd'] }
      : { fill: '#312e81', stroke: '#818cf8', strokeWidth: 1.6, gradient: ['#4f46e5', '#1e1b4b'] },
  },
  'pieces-pixel': {
    name: 'Pixel Art',
    style: (c) => c === 'w'
      ? { fill: '#fef3c7', stroke: '#78350f', strokeWidth: 3, pixel: true }
      : { fill: '#78350f', stroke: '#fef3c7', strokeWidth: 3, pixel: true },
  },
  'pieces-cartoon': {
    name: 'Cartoon',
    style: (c) => c === 'w'
      ? { fill: '#ffedd5', stroke: '#c2410c', strokeWidth: 2.6, gradient: ['#fff7ed', '#fdba74'] }
      : { fill: '#7c2d12', stroke: '#fed7aa', strokeWidth: 2.6, gradient: ['#9a3412', '#431407'] },
  },
  'pieces-fantasy': {
    name: 'Fantasy',
    style: (c) => c === 'w'
      ? { fill: '#ede9fe', stroke: '#6d28d9', strokeWidth: 1.5, gradient: ['#f5f3ff', '#c4b5fd'], glow: 'rgba(167,139,250,0.4)' }
      : { fill: '#3b0764', stroke: '#c084fc', strokeWidth: 1.5, gradient: ['#581c87', '#1e0533'], glow: 'rgba(192,132,252,0.3)' },
  },
  'pieces-wood': {
    name: 'Carved Wood',
    style: (c) => c === 'w'
      ? { fill: '#e9cfa4', stroke: '#6b4423', strokeWidth: 1.6, gradient: ['#f5e3c4', '#caa06a'] }
      : { fill: '#6b4423', stroke: '#2b1a0c', strokeWidth: 1.6, gradient: ['#8a5a30', '#3d240f'] },
  },
  'pieces-cyber': {
    name: 'Cyber',
    shape: 'minimal',
    style: (c) => c === 'w'
      ? { fill: 'rgba(34,211,238,0.18)', stroke: '#22d3ee', strokeWidth: 2, glow: '#22d3ee' }
      : { fill: 'rgba(232,121,249,0.18)', stroke: '#e879f9', strokeWidth: 2, glow: '#e879f9' },
  },
  'pieces-mono': {
    name: 'Mono',
    shape: 'minimal',
    style: (c) => c === 'w'
      ? { fill: '#ffffff', stroke: '#111827', strokeWidth: 2.2 }
      : { fill: '#111827', stroke: '#f9fafb', strokeWidth: 2.2 },
  },
  'pieces-royal': {
    name: 'Royal',
    style: (c) => c === 'w'
      ? { fill: '#f5e6b8', stroke: '#a16207', strokeWidth: 1.5, gradient: ['#fff7d6', '#e5c158'], glow: 'rgba(251,191,36,0.3)', extras: 'dots' }
      : { fill: '#3b2f8f', stroke: '#c4b5fd', strokeWidth: 1.5, gradient: ['#5b4cc4', '#221a5e'], extras: 'dots' },
  },
  'pieces-emerald': {
    name: 'Emerald',
    style: (c) => c === 'w'
      ? { fill: '#d1fae5', stroke: '#047857', strokeWidth: 1.5, gradient: ['#ecfdf5', '#6ee7b7'] }
      : { fill: '#064e3b', stroke: '#34d399', strokeWidth: 1.5, gradient: ['#065f46', '#022c22'] },
  },
  'pieces-ruby': {
    name: 'Ruby',
    style: (c) => c === 'w'
      ? { fill: '#ffe4e6', stroke: '#9f1239', strokeWidth: 1.5, gradient: ['#fff1f2', '#fda4af'] }
      : { fill: '#4c0519', stroke: '#fb7185', strokeWidth: 1.5, gradient: ['#7f1d1d', '#1f0208'], glow: 'rgba(244,63,94,0.3)' },
  },
  'pieces-obsidian': {
    name: 'Obsidian',
    style: (c) => c === 'w'
      ? { fill: '#cbd5e1', stroke: '#0f172a', strokeWidth: 1.6, gradient: ['#f8fafc', '#94a3b8'] }
      : { fill: '#0f172a', stroke: '#64748b', strokeWidth: 1.6, gradient: ['#334155', '#020617'] },
  },
  // ---- Icon-sheet style variants ----
  'pieces-outline': {
    name: 'Outline',
    style: (c) => c === 'w'
      ? { fill: 'none', fillNone: true, stroke: '#f1f5f9', strokeWidth: 1.6 }
      : { fill: 'none', fillNone: true, stroke: '#0f172a', strokeWidth: 1.6 },
  },
  'pieces-bold': {
    name: 'Bold Filled',
    shape: 'minimal',
    style: (c) => c === 'w'
      ? { fill: '#ffffff', stroke: '#0f172a', strokeWidth: 1.8 }
      : { fill: '#0f172a', stroke: '#020617', strokeWidth: 1.8 },
  },
  'pieces-dotted': {
    name: 'Dotted Crown',
    style: (c) => c === 'w'
      ? { fill: '#f8fafc', stroke: '#334155', strokeWidth: 1.4, extras: 'dots' }
      : { fill: '#1e293b', stroke: '#cbd5e1', strokeWidth: 1.4, extras: 'dots' },
  },
  'pieces-flame': {
    name: 'Flame',
    style: (c) => c === 'w'
      ? { fill: '#fff7ed', stroke: '#ea580c', strokeWidth: 1.5, gradient: ['#ffedd5', '#fdba74'], extras: 'flame' }
      : { fill: '#431407', stroke: '#fb923c', strokeWidth: 1.5, gradient: ['#7c2d12', '#1c0701'], extras: 'flame', glow: 'rgba(251,146,60,0.35)' },
  },
  'pieces-heart': {
    name: 'Heart',
    style: (c) => c === 'w'
      ? { fill: '#fdf2f8', stroke: '#be185d', strokeWidth: 1.5, gradient: ['#fff1f2', '#fbcfe8'], extras: 'heart' }
      : { fill: '#500724', stroke: '#f472b6', strokeWidth: 1.5, gradient: ['#831843', '#1f0210'], extras: 'heart' },
  },
  'pieces-cross': {
    name: 'Cathedral',
    style: (c) => c === 'w'
      ? { fill: '#f5f5f4', stroke: '#57534e', strokeWidth: 1.5, gradient: ['#fafaf9', '#d6d3d1'], extras: 'cross' }
      : { fill: '#1c1917', stroke: '#a8a29e', strokeWidth: 1.5, gradient: ['#292524', '#0c0a09'], extras: 'cross' },
  },
  'pieces-custom': {
    name: 'My Custom Set',
    style: (c) => c === 'w'
      ? { fill: '#f8fafc', stroke: '#334155', strokeWidth: 1.4 }
      : { fill: '#1e293b', stroke: '#cbd5e1', strokeWidth: 1.4 },
  },
};

const GLYPH_PATHS: Record<string, string> = {
  k: 'M12 2.2c-1 0-1.9.7-2.2 1.7H8V6h1.8v2.2C7.4 9.4 6 11.5 6 14c0 2.5 1.4 4.6 3.6 5.9L7 22h10l-2.6-2.1C16.6 18.6 18 16.5 18 14c0-2.5-1.4-4.6-3.8-5.8V6H16V3.9h-1.8c-.3-1-1.2-1.7-2.2-1.7z',
  q: 'M12 2.5c-3.6 0-6.5 3-6.5 6.6 0 2.4 1.2 4.4 3.1 5.6L6.5 22h11l-2.1-7.3c1.9-1.2 3.1-3.2 3.1-5.6 0-3.6-2.9-6.6-6.5-6.6zm-2.3 3.6l1.3 2.6 1.3-2.6 1.3 2.6 1.3-2.6 1 3.4H8.7l1-3.4z',
  r: 'M6 3h3v3h2V3h2v3h2V3h3v5l-2 2v7l2 3v2H6v-2l2-3v-7L6 8V3z',
  b: 'M12 2.5c-2.5 1.8-5 4.6-5 7.5 0 2 .9 3.5 2.4 4.6L7.6 22h8.8l-1.8-7.4c1.5-1.1 2.4-2.6 2.4-4.6 0-2.9-2.5-5.7-5-7.5zm0 3.2c1.3 1.2 2.5 2.8 2.5 4.3 0 1-.5 1.8-1.3 2.4l-.7-2.9-.7 2.9c-.8-.6-1.3-1.4-1.3-2.4 0-1.5 1.2-3.1 1.5-4.3z',
  n: 'M8 22h8l-1-4-2-2V9l2 2h2l-4-6V3l-2 2-3 4v3l2-1v6l-2 2-1 3z',
  p: 'M12 3.6c-2.6 0-4.6 2.1-4.6 4.7 0 1.9 1.1 3.6 2.8 4.3-.5 2.3-1.6 4.5-3.2 6.4v1h10v-1c-1.6-1.9-2.7-4.1-3.2-6.4 1.7-.7 2.8-2.4 2.8-4.3 0-2.6-2-4.7-4.6-4.7z',
};

// Reference outline used by the drawing studio.
export const BASE_PATHS = GLYPH_PATHS;

// Detailed Staunton-style glyphs. Each piece is a small composition of filled
// shapes (silhouette) plus stroke-only details, so it still reads at 40px.
type Glyph = (fill: string, stroke: string, width: number) => React.ReactNode;

const foot = (fill: string, stroke: string, w: number) => (
  <path d="M4.6 19.9h14.8l1.3 3H3.3z" fill={fill} stroke={stroke} strokeWidth={w} strokeLinejoin="round" />
);

const GLYPHS: Record<string, Glyph> = {
  p: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <circle cx="12" cy="5.3" r="2.9" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M9.9 8.8c0 1.7-.9 2.7-1.7 4.1l-.3 1h8.2l-.3-1c-.8-1.4-1.7-2.4-1.7-4.1z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M7.4 15.2h9.2l.8 1.9H6.6z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M6.4 17.9h11.2l.9 2.2H5.5z" fill={fill} stroke={stroke} strokeWidth={w} />
      {foot(fill, stroke, w)}
    </g>
  ),
  r: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <path d="M6 3.4h2.3v2.3h1.8V3.4h3.8v2.3h1.8V3.4H18v4.7l-2 1.9v5.6l2 2.1v1.5H6v-1.5l2-2.1V9.9l-2-1.8z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M7.6 10.4h8.8" stroke={stroke} strokeWidth={w * 0.8} fill="none" />
      <path d="M7.6 16.2h8.8" stroke={stroke} strokeWidth={w * 0.8} fill="none" />
      {foot(fill, stroke, w)}
    </g>
  ),
  n: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <path
        d="M6.6 19.5c.4-2 1.6-3.5 2.1-5.1.2-.8-.2-1.4-.9-1.6-.8-.2-1.3-.9-1-1.6.2-.6.8-.9 1.4-.8-.6-.7-.4-1.7.3-2.2.8-.5 1.7-.2 2.2.5-.3-1.9.2-3.8 1.4-5l.7-1.2 1 1.9c1.1 2 2 5.1 2.5 8.5.4 2.8.7 4.9 1 6.6z"
        fill={fill}
        stroke={stroke}
        strokeWidth={w}
      />
      <circle cx="9.5" cy="10.4" r="0.5" fill={stroke} />
      <circle cx="7.9" cy="11.7" r="0.28" fill={stroke} opacity={0.7} />
      <path d="M12.8 5.6c1.3 3 2.1 6.8 2.5 10.5" stroke={stroke} strokeWidth={w * 0.65} fill="none" strokeLinecap="round" opacity={0.7} />
      {foot(fill, stroke, w)}
    </g>
  ),
  b: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <circle cx="12" cy="2.7" r="1.1" fill={fill} stroke={stroke} strokeWidth={w} />
      <path
        d="M12 4.1c-3 1.9-4.8 4.6-4.8 7 0 2 1.3 3.5 3 4.1l-.7 2.1h5l-.7-2.1c1.7-.6 3-2.1 3-4.1 0-2.4-1.8-5.1-4.8-7z"
        fill={fill}
        stroke={stroke}
        strokeWidth={w}
      />
      <path d="M12 6.4l-1.3 3.7" stroke={stroke} strokeWidth={w * 0.8} fill="none" strokeLinecap="round" />
      <path d="M7.8 17.1h8.4l.7 1.7H7.1z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M6.2 19.6h11.6l1 2.5H5.2z" fill={fill} stroke={stroke} strokeWidth={w} />
    </g>
  ),
  q: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <circle cx="6.6" cy="6" r="1" fill={fill} stroke={stroke} strokeWidth={w * 0.8} />
      <circle cx="9.3" cy="4.4" r="1" fill={fill} stroke={stroke} strokeWidth={w * 0.8} />
      <circle cx="12" cy="3.7" r="1" fill={fill} stroke={stroke} strokeWidth={w * 0.8} />
      <circle cx="14.7" cy="4.4" r="1" fill={fill} stroke={stroke} strokeWidth={w * 0.8} />
      <circle cx="17.4" cy="6" r="1" fill={fill} stroke={stroke} strokeWidth={w * 0.8} />
      <path d="M6.6 6.6l1.5 5.6h7.8l1.5-5.6-3.2 2.7-2.2-4.2-2.2 4.2z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M8.3 12.8h7.4l.7 1.6H7.6z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M8.8 15h6.4l.9 3.2H7.9z" fill={fill} stroke={stroke} strokeWidth={w} />
      {foot(fill, stroke, w)}
    </g>
  ),
  k: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <path d="M11 0.9h2v1.7h1.6v2h-1.6v1.6h-2V4.6H9.4v-2H11z" fill={fill} stroke={stroke} strokeWidth={w * 0.8} />
      <path d="M6.9 7.5v4.3h10.2V7.5l-2.4 2-2.7-3.3-2.7 3.3z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M8.7 12.4h6.6l.6 1.5H8.1z" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M9 14.5h6l.9 3.7H8.1z" fill={fill} stroke={stroke} strokeWidth={w} />
      {foot(fill, stroke, w)}
    </g>
  ),
};

// A second, deliberately different design family: flat geometric shapes.
const MINIMAL_GLYPHS: Record<string, Glyph> = {
  p: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <circle cx="12" cy="6.2" r="2.8" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M9.2 9.4h5.6l1.7 7.2H7.5z" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="5.4" y="17.4" width="13.2" height="3" rx="1.4" fill={fill} stroke={stroke} strokeWidth={w} />
    </g>
  ),
  r: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <path d="M6.6 3.8h2.8v2.4h1.5V3.8h2.2v2.4h1.5V3.8h2.8v3.6h-10.8z" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="6.8" y="7.2" width="10.4" height="9.4" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="5.2" y="16.4" width="13.6" height="2.4" rx="1" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="4.4" y="18.6" width="15.2" height="2.8" rx="1.3" fill={fill} stroke={stroke} strokeWidth={w} />
    </g>
  ),
  n: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <path
        d="M6.8 19.4l.8-3.8-1.4-.8 1.6-1.2-1.2-1 1.8-1-.4-2 1.4-1.6-.4-2.4 1.4 1.2.4-2.2 1.2 2 2.6 2.4 1.8 5 .4 5.4z"
        fill={fill}
        stroke={stroke}
        strokeWidth={w}
      />
      <circle cx="9.7" cy="10.6" r="0.55" fill={stroke} />
      <rect x="4.8" y="19" width="14.4" height="2.6" rx="1.2" fill={fill} stroke={stroke} strokeWidth={w} />
    </g>
  ),
  b: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <circle cx="12" cy="4" r="1.6" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M12 6c-2.6 2-4 4.6-4 7 0 2.2 1.6 3.8 4 3.8s4-1.6 4-3.8c0-2.4-1.4-5-4-7z" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="8" y="16.6" width="8" height="2" rx="0.9" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="5.6" y="18.4" width="12.8" height="2.8" rx="1.3" fill={fill} stroke={stroke} strokeWidth={w} />
    </g>
  ),
  q: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <circle cx="12" cy="4.2" r="1.5" fill={fill} stroke={stroke} strokeWidth={w} />
      <path d="M6.8 7.4l1.9 6.8h6.6l1.9-6.8-3.4 2.4L12 6l-1.8 4.2z" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="6.6" y="13.8" width="10.8" height="2.2" rx="1" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="5" y="15.8" width="14" height="2.8" rx="1.3" fill={fill} stroke={stroke} strokeWidth={w} />
    </g>
  ),
  k: (fill, stroke, w) => (
    <g strokeLinejoin="round">
      <path d="M11 1h2v1.6h1.6v2H13v1.6h-2V4.6H9.4v-2H11z" fill={fill} stroke={stroke} strokeWidth={w * 0.85} />
      <path d="M6.8 9L9 6.6l1.8 2.4L12 5.4l1.2 3.6L15 6.6 17.2 9l-1.2 5.6H8z" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="6.8" y="14.4" width="10.4" height="2.2" rx="1" fill={fill} stroke={stroke} strokeWidth={w} />
      <rect x="5" y="16.4" width="14" height="2.8" rx="1.3" fill={fill} stroke={stroke} strokeWidth={w} />
    </g>
  ),
};

export type PieceShape = 'classic' | 'minimal';

const SHAPE_FAMILIES: Record<PieceShape, Record<string, Glyph>> = {
  classic: GLYPHS,
  minimal: MINIMAL_GLYPHS,
};

// Small decorative flourishes layered over the base glyph, like the dots on a
// crown or a flame on a bishop in classic icon sheets.
function Extras({ kind, style, type }: { kind: NonNullable<PieceStyle['extras']>; style: PieceStyle; type: string }) {
  const color = style.gradient ? style.gradient[1] : style.stroke;
  const stroke = style.stroke;
  if (kind === 'dots' && (type === 'q' || type === 'k')) {
    const points: [number, number][] = type === 'q'
      ? [[6.6, 5.4], [9.3, 3.8], [12, 3.1], [14.7, 3.8], [17.4, 5.4]]
      : [[8.2, 7.1], [10.2, 6.3], [12, 6], [13.8, 6.3], [15.8, 7.1]];
    return (
      <g fill={stroke} stroke="none">
        {points.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="0.62" />)}
      </g>
    );
  }
  if (kind === 'flame' && (type === 'b' || type === 'q')) {
    const y = type === 'b' ? 0.9 : 1.4;
    return (
      <g fill={color} stroke={stroke} strokeWidth={0.5}>
        <path d={`M12 ${y}c.9 1.1.3 1.9 1.2 2.8.5.5 1.1.6 1.1 1.6 0 .9-.9 1.5-2.3 1.5s-2.3-.6-2.3-1.5c0-1 .6-1.1 1.1-1.6.9-.9.3-1.7 1.2-2.8z`} />
      </g>
    );
  }
  if (kind === 'heart' && (type === 'k' || type === 'q')) {
    const y = type === 'k' ? 0.2 : 1.2;
    return (
      <path
        transform={`translate(0 ${y})`}
        d="M12 4.6c-1-1.7-3.4-.8-3.4 1.1 0 1.4 1.7 2.5 3.4 3.7 1.7-1.2 3.4-2.3 3.4-3.7 0-1.9-2.4-2.8-3.4-1.1z"
        fill={color}
        stroke={stroke}
        strokeWidth={0.6}
      />
    );
  }
  if (kind === 'cross' && type === 'b') {
    return (
      <g stroke={stroke} strokeWidth={0.9} strokeLinecap="round" fill="none">
        <path d="M12 0.4v2.6" />
        <path d="M10.8 1.6h2.4" />
      </g>
    );
  }
  return null;
}

function CustomDrawing({ color, type }: { color: 'w' | 'b'; type: string }) {
  const drawings = useCustomPieces((s) => s.drawings);
  const strokes = drawings[`${color}${type}`];
  if (!strokes?.length) {
    return <path d={GLYPH_PATHS[type] || GLYPH_PATHS.p} fill={color === 'w' ? '#e9eef7' : '#2b3347'} stroke={color === 'w' ? '#5b647a' : '#0f1420'} strokeWidth={1.2} strokeLinejoin="round" opacity={0.55} />;
  }
  return (
    <g>
      {strokes.map((stroke, i) => (
        <polyline
          key={i}
          points={stroke.points.map(([x, y]) => `${x},${y}`).join(' ')}
          fill="none"
          stroke={stroke.color}
          strokeWidth={stroke.width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </g>
  );
}

export function PieceSvg({ type, color, set }: { type: string; color: 'w' | 'b'; set: string }) {
  const def = PIECE_SETS[set] || PIECE_SETS['pieces-modern'];
  const style = def.style(color);
  const id = `${set}-${color}-${type}`.replace(/[^a-zA-Z0-9-_]/g, '');
  const custom = set === 'pieces-custom';
  const fill = style.fillNone ? 'none' : style.gradient ? `url(#${id})` : style.fill;
  const family = SHAPE_FAMILIES[def.shape || 'classic'] || GLYPHS;
  const glyph = family[type] || family.p;
  return (
    <svg viewBox="0 0 24 26" width="100%" height="100%" style={{ display: 'block', filter: style.glow ? `drop-shadow(0 0 6px ${style.glow})` : undefined }}>
      {style.gradient && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={style.gradient[0]} />
            <stop offset="100%" stopColor={style.gradient[1]} />
          </linearGradient>
        </defs>
      )}
      {custom ? (
        <CustomDrawing color={color} type={type} />
      ) : (
        <g opacity={style.fill.startsWith('rgba') ? 0.95 : 1}>{glyph(fill, style.stroke, style.strokeWidth)}</g>
      )}
      {style.extras && <Extras kind={style.extras} style={style} type={type} />}
    </svg>
  );
}

export const BOARD_THEMES: Record<string, { name: string; light: string; dark: string; accent: string; glow?: string; pattern?: string }> = {
  'board-wood': { name: 'Classic Wood', light: '#e8c99b', dark: '#a9743f', accent: '#fbbf24' },
  'board-dark': { name: 'Midnight', light: '#3a4356', dark: '#1b2130', accent: '#8b5cf6' },
  'board-marble': { name: 'Marble Hall', light: '#e9e6e0', dark: '#564f4a', accent: '#d4af37' },
  'board-neon': { name: 'Neon Grid', light: '#1b1035', dark: '#120a24', accent: '#22d3ee', glow: '#f472b6' },
  'board-galaxy': { name: 'Galaxy', light: '#2a2350', dark: '#120e2b', accent: '#a78bfa', glow: '#818cf8' },
  'board-cyber': { name: 'Cyberpunk', light: '#231a3d', dark: '#0d0818', accent: '#f0abfc', glow: '#22d3ee' },
  'board-nature': { name: 'Forest Floor', light: '#c8d8b0', dark: '#5a7040', accent: '#84cc16' },
  'board-minimal': { name: 'Minimalist', light: '#e8e8ea', dark: '#9aa0aa', accent: '#6366f1' },
  'board-aurora': { name: 'Aurora', light: '#123a44', dark: '#071e26', accent: '#34d399', glow: '#22d3ee' },
  'board-ocean': { name: 'Ocean', light: '#b8dcec', dark: '#2f6f8f', accent: '#22d3ee' },
  'board-sunset': { name: 'Sunset', light: '#fcd9bd', dark: '#9a4a3f', accent: '#fb923c' },
  'board-mint': { name: 'Mint', light: '#d5efdf', dark: '#4b8266', accent: '#34d399' },
  'board-rose': { name: 'Rosewood', light: '#f7d5e2', dark: '#8f4364', accent: '#f472b6' },
  'board-royal': { name: 'Royal Court', light: '#c9cdf0', dark: '#3b3a8f', accent: '#818cf8' },
  'board-lava': { name: 'Lava', light: '#4a1d12', dark: '#1e0a06', accent: '#f97316', glow: '#ef4444' },
  'board-ice': { name: 'Glacier', light: '#dbeafe', dark: '#6b93c4', accent: '#38bdf8' },
};
