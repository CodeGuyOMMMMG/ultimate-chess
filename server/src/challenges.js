// Daily challenge progress tracking. Progress is stored on the user profile under
// challengeProgress keyed by kind:date:challengeId, so it resets naturally when the
// day/week key changes.
import { challengesFor, dayKey, weekKey } from './progression.js';

const FIELD_FOR_EVENT = {
  win: ['wins'],
  game: ['games'],
  botWin: ['botWins'],
  onlineGame: ['onlineGames'],
  checkmate: ['checkmates'],
  brilliant: ['brilliant'],
  chaosGame: ['chaosGames'],
};

export function recordChallengeProgress(user, event, amount = 1) {
  const fields = FIELD_FOR_EVENT[event] || [];
  if (!fields.length) return;
  const progress = user.challengeProgress || {};
  for (const kind of ['daily', 'weekly']) {
    const key = kind === 'daily' ? dayKey() : weekKey();
    const list = challengesFor(user.id, kind);
    for (const c of list) {
      if (!fields.includes(c.field)) continue;
      const id = `${kind}:${key}:${c.id}`;
      const entry = progress[id] || { progress: 0, claimed: false };
      if (entry.progress < c.target) {
        entry.progress = Math.min(c.target, entry.progress + amount);
        progress[id] = entry;
      }
    }
  }
  user.challengeProgress = progress;
}
