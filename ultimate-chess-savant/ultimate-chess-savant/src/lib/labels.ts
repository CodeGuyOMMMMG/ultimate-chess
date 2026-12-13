import type { MoveLabel } from '../types';

export const MOVE_LABEL_STYLES: { label: MoveLabel; name: string; icon: string; color: string }[] = [
  { label: 'brilliant', name: 'Brilliant', icon: '!!', color: '#00e5c3' },
  { label: 'great', name: 'Great', icon: '!', color: '#3fa6ff' },
  { label: 'best', name: 'Best', icon: '★', color: '#22c55e' },
  { label: 'excellent', name: 'Excellent', icon: '✓', color: '#7ddb6c' },
  { label: 'good', name: 'Good', icon: '·', color: '#a3b18a' },
  { label: 'inaccuracy', name: 'Inaccuracy', icon: '?!', color: '#eab308' },
  { label: 'mistake', name: 'Mistake', icon: '?', color: '#f97316' },
  { label: 'blunder', name: 'Blunder', icon: '??', color: '#ef4444' },
];
