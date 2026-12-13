export type Color = 'w' | 'b';
export type MoveLabel = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface PlayerInfo {
  id: string;
  username: string;
  rating?: number;
  avatar?: string;
  isBot?: boolean;
  botId?: string;
  isGuest?: boolean;
}

export interface Clock {
  initial: number;
  increment: number;
  name?: string;
}

export interface MoveEvent {
  type: string;
  title: string;
  description: string;
  square?: string;
  squares?: string[];
  color?: Color;
  moveIndex?: number;
  from?: string;
  to?: string;
  piece?: { type: string; color: Color };
  pieces?: { type: string; color: Color }[];
  mapping?: { from: string; to: string; piece: { type: string; color: Color } }[];
  _uid?: string;
}

export interface MoveEntry {
  san: string;
  from: string;
  to: string;
  color: Color;
  fen: string;
  captured?: string | null;
  promotion?: string | null;
  flags?: string;
  clock?: { w: number; b: number };
  events?: MoveEvent[];
  at?: number;
}

export interface ChatMessage {
  userId?: string;
  username?: string;
  text: string;
  at: number;
  system?: boolean;
}

export interface GameSummary {
  id: string;
  roomCode?: string | null;
  variant: string;
  mode: string;
  white: PlayerInfo | null;
  black: PlayerInfo | null;
  timeControl: Clock;
  chaosLevel?: string;
  result: string | null;
  winner: Color | null;
  resultReason: string | null;
  startedAt: number | null;
  endedAt: number | null;
  moveCount: number;
  rated: boolean;
}

export interface GameState extends GameSummary {
  fen: string;
  turn: Color;
  clocks: { w: number; b: number };
  checks: { w: number; b: number };
  bonusMove: Color | null;
  moves: MoveEntry[];
  events: MoveEvent[];
  chat: ChatMessage[];
  drawOffer: Color | null;
  rematchOffer: Color | null;
  takebackRequest?: Color | null;
  inCheck: boolean;
  moveNumber: number;
  history: string[];
  pgn?: string;
  spectators: number;
  lastMove: { from: string; to: string } | null;
  seed: number;
}

export interface Cosmetic {
  id: string;
  type: string;
  name: string;
  price: number;
  rarity: string;
  description?: string;
  emoji?: string;
  gradient?: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  xp: number;
  coins: number;
  unlocked?: boolean;
}

export interface BotProfile {
  id: string;
  name: string;
  title: string;
  rating: number;
  personality: string;
  style: string;
  avatar: string;
  gradient: [string, string];
}

export interface PlayerStats {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  onlineGames: number;
  botWins: number;
  bulletWins: number;
  checkmates: number;
  brilliant: number;
  chaosWins: number;
  analyzed: number;
  streak: number;
  bestStreak: number;
  ratings: Record<string, number>;
  peakRatings: Record<string, number>;
  favoriteMode: string | null;
  modeCounts: Record<string, number>;
}

export interface LevelInfo {
  level: number;
  title: string;
  xp: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number;
  nextLevel: number | null;
}

export interface User {
  id: string;
  username: string;
  xp: number;
  coins: number;
  equipped: Record<string, string>;
  ownedCosmetics: string[];
  achievements: string[];
  stats: PlayerStats;
  avatar?: string;
  isGuest?: boolean;
  isAdmin?: boolean;
  banned?: boolean;
  challengeProgress?: Record<string, { progress: number; claimed: boolean }>;
  customPiecesPaid?: string[];
}

export interface Challenge {
  id: string;
  name: string;
  description: string;
  target: number;
  field: string;
  xp: number;
  coins: number;
  kind: 'daily' | 'weekly';
  progress: number;
  claimed: boolean;
}

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number;
  evalAfter: number;
  bestMove: string | null;
  bestLine: string[];
  label: string;
  labelInfo: { name: string; icon: string; color: string };
  loss: number;
  isSacrifice: boolean;
}

export interface AnalysisSide {
  accuracy: number;
  counts: Record<string, number>;
  brilliant: number;
  best: number;
  mistakes: number;
  blunders: number;
  inaccuracies: number;
}

export interface GameAnalysis {
  moves: AnalyzedMove[];
  white: AnalysisSide;
  black: AnalysisSide;
  evalGraph: { ply: number; eval: number }[];
  criticalMoments: AnalyzedMove[];
  missedOpportunities: { ply: number; san: string; bestMove: string; bestLine: string[]; loss: number }[];
  tips: string[];
  engine: string;
  depth: number;
  finalFen: string;
}

export interface GameRecord {  id: string;
  variant: string;
  mode: string;
  whiteId: string | null;
  blackId: string | null;
  whiteName: string | null;
  blackName: string | null;
  result: string | null;
  winner: Color | null;
  pgn: string;
  finalFen: string;
  timeControl: Clock | null;
  rated: boolean;
  startedAt: number;
  endedAt: number;
  details: Record<string, unknown>;
}
