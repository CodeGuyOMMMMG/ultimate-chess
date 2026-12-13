import { create } from 'zustand';
import type { BotProfile, Challenge, Cosmetic, User } from '../types';
import { api, currentUser, setCurrentUser } from '../lib/api';

interface AppState {
  user: User | null;
  catalog: {
    cosmetics: Cosmetic[];
    achievements: import('../types').Achievement[];
    bots: BotProfile[];
    timeControls: Record<string, { name: string; initial: number; increment: number }>;
    variants: Record<string, string>;
    engineReady: boolean;
  } | null;
  challenges: { daily: Challenge[]; weekly: Challenge[] } | null;
  online: boolean;
  activeGameId: string | null;
  setActiveGame: (id: string | null) => void;
  toast: { text: string; kind?: 'info' | 'success' | 'error' | 'reward' } | null;
  booted: boolean;
  setUser: (user: User | null) => void;
  refreshUser: () => Promise<void>;
  loadCatalog: () => Promise<void>;
  loadChallenges: () => Promise<void>;
  loginGuest: (username?: string) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  signOut: () => void;
  showToast: (text: string, kind?: 'info' | 'success' | 'error' | 'reward') => void;
  clearToast: () => void;
  setOnline: (online: boolean) => void;
  boot: () => Promise<void>;
}

export const useApp = create<AppState>((set, get) => ({
  user: currentUser(),
  catalog: null,
  challenges: null,
  online: false,
  activeGameId: null,
  setActiveGame: (id) => set({ activeGameId: id }),
  toast: null,
  booted: false,
  setUser: (user) => {
    setCurrentUser(user);
    set({ user });
  },
  refreshUser: async () => {
    if (!get().user) return;
    try {
      const { user } = await api.me();
      get().setUser(user);
    } catch (err) {
      // A stale stored player (deleted account / reset database) is cleared here.
      if (/not signed in|unknown user/i.test((err as Error).message)) {
        setCurrentUser(null);
        set({ user: null });
      }
    }
  },
  loadCatalog: async () => {
    try {
      const catalog = await api.catalog();
      set({ catalog });
    } catch {
      // server offline
    }
  },
  loadChallenges: async () => {
    if (!get().user) return;
    try {
      const res = await api.challenges();
      set({ challenges: { daily: res.daily, weekly: res.weekly } });
    } catch {
      // ignore
    }
  },
  loginGuest: async (username) => {
    const { user } = await api.guest(username);
    localStorage.removeItem('uc_signed_out');
    get().setUser(user);
    await get().loadChallenges();
  },
  login: async (username, password) => {
    const { user } = await api.login(username, password);
    localStorage.removeItem('uc_signed_out');
    get().setUser(user);
    await get().loadChallenges();
  },
  register: async (username, password) => {
    const { user } = await api.register(username, password);
    localStorage.removeItem('uc_signed_out');
    get().setUser(user);
    await get().loadChallenges();
  },
  signOut: () => {
    // Remember the choice so we don't auto-create a guest again on the next load.
    localStorage.setItem('uc_signed_out', '1');
    get().setUser(null);
  },
  showToast: (text, kind = 'info') => {
    set({ toast: { text, kind } });
    setTimeout(() => {
      if (get().toast?.text === text) set({ toast: null });
    }, 4200);
  },
  clearToast: () => set({ toast: null }),
  setOnline: (online) => set({ online }),
  boot: async () => {
    await get().loadCatalog();
    const serverReachable = !!get().catalog;
    // First launch: drop straight into a guest account so the player is already
    // "in the server". Skipped after an explicit sign-out.
    if (!get().user && serverReachable && !localStorage.getItem('uc_signed_out')) {
      try {
        await get().loginGuest();
      } catch {
        // server refused: stay as a spectator
      }
    }
    if (get().user) {
      try {
        await get().refreshUser();
      } catch {
        // ignore
      }
      if (!get().user) {
        // The stored player no longer exists (e.g. the database was reset).
        localStorage.removeItem('uc_signed_out');
        if (serverReachable) {
          try {
            await get().loginGuest();
          } catch {
            // stay as spectator
          }
        }
      }
      await get().loadChallenges();
    }
    set({ booted: true });
  },
}));
