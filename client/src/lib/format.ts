import type { MoveLabel } from '../types';

export const VARIANT_NAMES: Record<string, string> = {
  classic: 'Classic',
  chess960: 'Chess960',
  kingOfTheHill: 'King of the Hill',
  threeCheck: 'Three-Check',
  horde: 'Horde',
  chaos: 'Chaos',
  custom: 'Custom Armies',
};

export const MOVE_LABELS: Record<MoveLabel, { name: string; icon: string; color: string; blurb: string }> = {
  brilliant: { name: 'Brilliant', icon: '!!', color: '#00e5c3', blurb: 'A sound sacrifice or a unique winning idea.' },
  great: { name: 'Great', icon: '!', color: '#3fa6ff', blurb: 'A very strong move, nearly the best.' },
  best: { name: 'Best', icon: '★', color: '#22c55e', blurb: 'The engine’s top choice.' },
  excellent: { name: 'Excellent', icon: '✓', color: '#7ddb6c', blurb: 'Kept almost all of the advantage.' },
  good: { name: 'Good', icon: '·', color: '#a3b18a', blurb: 'A reasonable move.' },
  inaccuracy: { name: 'Inaccuracy', icon: '?!', color: '#eab308', blurb: 'Let some advantage slip.' },
  mistake: { name: 'Mistake', icon: '?', color: '#f97316', blurb: 'A clear error.' },
  blunder: { name: 'Blunder', icon: '??', color: '#ef4444', blurb: 'A serious error that changes the game.' },
};

export function variantLabel(id: string): string {
  return VARIANT_NAMES[id] || id;
}

export function formatTimeControl(tc?: { initial: number; increment: number } | null): string {
  if (!tc || !tc.initial) return 'Unlimited';
  return `${Math.round(tc.initial / 60)}+${tc.increment}`;
}

export function timeControlCategory(initial: number): string {
  if (!initial) return 'Unlimited';
  if (initial < 180) return 'Bullet';
  if (initial < 480) return 'Blitz';
  if (initial < 1500) return 'Rapid';
  return 'Classical';
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}
