import { create } from 'zustand';

export interface Stroke {
  points: [number, number][];
  color: string;
  width: number;
}

const KEY = 'uc_custom_pieces';

function load(): Record<string, Stroke[]> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

interface CustomPiecesState {
  drawings: Record<string, Stroke[]>;
  setPiece: (key: string, strokes: Stroke[]) => void;
  addStroke: (key: string, stroke: Stroke) => void;
  undo: (key: string) => void;
  clearPiece: (key: string) => void;
  clearAll: () => void;
}

export const useCustomPieces = create<CustomPiecesState>((set, get) => ({
  drawings: load(),
  setPiece: (key, strokes) => {
    const drawings = { ...get().drawings, [key]: strokes };
    localStorage.setItem(KEY, JSON.stringify(drawings));
    set({ drawings });
  },
  addStroke: (key, stroke) => {
    const drawings = { ...get().drawings, [key]: [...(get().drawings[key] || []), stroke] };
    localStorage.setItem(KEY, JSON.stringify(drawings));
    set({ drawings });
  },
  undo: (key) => {
    const strokes = (get().drawings[key] || []).slice(0, -1);
    const drawings = { ...get().drawings, [key]: strokes };
    localStorage.setItem(KEY, JSON.stringify(drawings));
    set({ drawings });
  },
  clearPiece: (key) => {
    const drawings = { ...get().drawings, [key]: [] };
    localStorage.setItem(KEY, JSON.stringify(drawings));
    set({ drawings });
  },
  clearAll: () => {
    localStorage.setItem(KEY, JSON.stringify({}));
    set({ drawings: {} });
  },
}));

export const pieceKey = (color: 'w' | 'b', type: string) => `${color}${type}`;

export function hasAnyDrawing(drawings: Record<string, Stroke[]>): boolean {
  return Object.values(drawings).some((s) => s.length > 0);
}
