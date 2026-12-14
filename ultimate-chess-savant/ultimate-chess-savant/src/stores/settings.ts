import { create } from 'zustand';

export interface Settings {
  boardTheme: string;
  pieceSet: string;
  soundPack: string;
  soundVolume: number;
  musicVolume: number;
  muted: boolean;
  showLegalMoves: boolean;
  showCoordinates: boolean;
  boardSize: number;
  animations: boolean;
  animationSpeed: number;
  autoQueen: boolean;
  flipBoard: boolean;
  moveConfirmation: boolean;
  showEvaluation: boolean;
}

const DEFAULTS: Settings = {
  boardTheme: 'board-dark',
  pieceSet: 'pieces-modern',
  soundPack: 'sound-classic',
  soundVolume: 0.7,
  musicVolume: 0,
  muted: false,
  showLegalMoves: true,
  showCoordinates: true,
  boardSize: 100,
  animations: true,
  animationSpeed: 1,
  autoQueen: false,
  flipBoard: false,
  moveConfirmation: false,
  showEvaluation: false,
};

function load(): Settings {
  try {
    const raw = localStorage.getItem('uc_settings');
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

interface SettingsState {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>((set, get) => ({
  settings: load(),
  update: (patch) => {
    const settings = { ...get().settings, ...patch };
    localStorage.setItem('uc_settings', JSON.stringify(settings));
    set({ settings });
  },
  reset: () => {
    localStorage.setItem('uc_settings', JSON.stringify(DEFAULTS));
    set({ settings: { ...DEFAULTS } });
  },
}));

export { DEFAULTS as DEFAULT_SETTINGS };
