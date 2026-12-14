import { io, Socket } from 'socket.io-client';
import type { User } from '../types';

function resolveServerUrl(): string {
  const cfg = (globalThis as { __UC_CONFIG__?: { serverUrl?: string } }).__UC_CONFIG__?.serverUrl;
  if (cfg) return String(cfg).replace(/\/$/, '');
  try {
    const stored = localStorage.getItem('uc_server_override');
    if (stored) return stored.replace(/\/$/, '');
  } catch {
    // storage unavailable
  }
  return (import.meta.env.VITE_SERVER_URL as string | undefined)?.replace(/\/$/, '') || '';
}

export const SERVER_URL = resolveServerUrl();

// True when the page was opened from disk and has no server configured yet.
export const NEEDS_SERVER = !SERVER_URL && typeof location !== 'undefined' && !/^https?:$/.test(location.protocol);

let cachedUser: User | null = null;
try {
  const raw = localStorage.getItem('uc_user');
  if (raw) cachedUser = JSON.parse(raw);
} catch {
  cachedUser = null;
}

export function currentUser(): User | null {
  return cachedUser;
}

export function setCurrentUser(user: User | null) {
  cachedUser = user;
  if (user) localStorage.setItem('uc_user', JSON.stringify(user));
  else localStorage.removeItem('uc_user');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(options.headers as Record<string, string>) };
  if (cachedUser) headers['x-user-id'] = cachedUser.id;
  const res = await fetch(`${SERVER_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  guest: (username?: string) => request<{ user: User }>('/api/auth/guest', { method: 'POST', body: JSON.stringify({ username }) }),
  register: (username: string, password: string) => request<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) }),
  login: (username: string, password: string) => request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => request<{ user: User; level: unknown }>('/api/me'),
  catalog: () => request<{
    cosmetics: import('../types').Cosmetic[];
    achievements: import('../types').Achievement[];
    bots: import('../types').BotProfile[];
    timeControls: Record<string, { name: string; initial: number; increment: number }>;
    variants: Record<string, string>;
    engineReady: boolean;
  }>('/api/catalog'),
  profile: () => request<{ user: User; level: unknown; stats: import('../types').PlayerStats; achievements: import('../types').Achievement[]; games: import('../types').GameRecord[] }>('/api/profile'),
  publicProfile: (username: string) => request<{ user: User; level: unknown; stats: import('../types').PlayerStats; achievements: import('../types').Achievement[] }>(`/api/profile/${encodeURIComponent(username)}`),
  updateProfile: (body: { username?: string; equipped?: Record<string, string>; avatar?: string }) => request<{ user: User }>('/api/profile', { method: 'PUT', body: JSON.stringify(body) }),
  buyCosmetic: (id: string) => request<{ user: User; item: import('../types').Cosmetic }>('/api/cosmetics/buy', { method: 'POST', body: JSON.stringify({ id }) }),
  equipCosmetic: (id: string) => request<{ user: User }>('/api/cosmetics/equip', { method: 'POST', body: JSON.stringify({ id }) }),
  spendCustomPiece: (keys: string[]) => request<{ user: User; cost: number; paid: string[] }>('/api/custom-pieces/spend', { method: 'POST', body: JSON.stringify({ keys }) }),
  challenges: () => request<{ daily: import('../types').Challenge[]; weekly: import('../types').Challenge[]; resetDaily: string; resetWeekly: string }>('/api/challenges'),
  claimChallenge: (id: string, kind: 'daily' | 'weekly') => request<{ user: User; reward: { xp: number; coins: number } }>('/api/challenges/claim', { method: 'POST', body: JSON.stringify({ id, kind }) }),
  leaderboards: (period?: string) => request<{ players: { id: string; username: string; xp: number; level: { level: number; title: string }; rating: number; currentRating: number; wins: number; games: number; chaosWins: number; botWins: number; periodWins: number; avatar: string; equipped: Record<string, string> }[]; period: string }>(`/api/leaderboards${period ? `?period=${period}` : ''}`),
  recentGames: () => request<{ games: import('../types').GameRecord[] }>('/api/games/recent'),
  myGames: () => request<{ games: import('../types').GameRecord[] }>('/api/my-games'),
  game: (id: string) => request<{ game: import('../types').GameRecord }>(`/api/games/${id}`),
  analyze: (body: { pgn?: string; moves?: unknown[]; variant?: string; depth?: number }) => request<{ analysis: import('../types').GameAnalysis }>('/api/analyze', { method: 'POST', body: JSON.stringify(body) }),
  health: () => request<{ ok: boolean; engine: boolean; uptime: number }>('/api/health'),
  adminOverview: () => request<{ users: number; games: number; online: number; inProgress: number; waiting: number; activeGames: { id: string; variant: string; mode: string; white: string; black: string; moves: number; startedAt: number }[] }>('/api/admin/overview'),
  adminUsers: (q?: string) => request<{ users: AdminUser[] }>(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  adminGrant: (userId: string, coins: number, xp: number) => request<{ ok: boolean; user: { id: string; username: string; coins: number; xp: number } }>('/api/admin/grant', { method: 'POST', body: JSON.stringify({ userId, coins, xp }) }),
  adminSetAdmin: (userId: string, admin: boolean) => request<{ ok: boolean; user: { id: string; username: string; isAdmin: boolean } }>('/api/admin/set-admin', { method: 'POST', body: JSON.stringify({ userId, admin }) }),
  adminBan: (userId: string, banned: boolean) => request<{ ok: boolean; user: { id: string; username: string; banned: boolean } }>('/api/admin/ban', { method: 'POST', body: JSON.stringify({ userId, banned }) }),
};

export interface AdminUser {
  id: string;
  username: string;
  xp: number;
  coins: number;
  isGuest: boolean;
  isAdmin: boolean;
  banned: boolean;
  games: number;
  wins: number;
  createdAt: number;
}

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SERVER_URL || window.location.origin, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });
  }
  return socket;
}

export interface ConnectResult {
  ok: boolean;
  user?: { id: string; username: string };
  match?: { id: string; [key: string]: unknown } | null;
}

export function connectSocket(userId: string): Promise<ConnectResult> {
  const s = getSocket();
  return new Promise((resolve) => {
    const onConnect = () => {
      s.off('connect', onConnect);
      s.emit('auth', { userId }, (res: ConnectResult) => resolve(res || { ok: true }));
    };
    if (s.connected) {
      s.emit('auth', { userId }, (res: ConnectResult) => resolve(res || { ok: true }));
    } else {
      s.on('connect', onConnect);
      s.connect();
    }
  });
}
