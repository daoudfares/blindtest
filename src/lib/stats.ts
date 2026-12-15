import type { RoundResult } from './types';

export type Outcome = 'right' | 'wrong' | 'none';

export function outcomeOf(round: RoundResult): Outcome {
  if (round.picked === null) return 'none';
  return round.picked === round.track.id ? 'right' : 'wrong';
}

/** Right answers in a row at the end of the list. */
export function currentStreak(rounds: readonly RoundResult[]): number {
  let streak = 0;
  for (let i = rounds.length - 1; i >= 0 && outcomeOf(rounds[i]) === 'right'; i--) streak++;
  return streak;
}

export interface GameStats {
  correct: number;
  /** Mean answer time over every answered round, right or wrong. */
  averageMs: number | null;
  bestStreak: number;
  /** The right answer given in the least time. */
  fastest: RoundResult | null;
}

export function gameStats(rounds: readonly RoundResult[]): GameStats {
  let correct = 0;
  let streak = 0;
  let bestStreak = 0;
  let answered = 0;
  let totalMs = 0;
  let fastest: RoundResult | null = null;
  for (const round of rounds) {
    const outcome = outcomeOf(round);
    if (round.answerMs !== null) {
      answered++;
      totalMs += round.answerMs;
    }
    if (outcome === 'right') {
      correct++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      if (
        round.answerMs !== null &&
        (fastest === null || round.answerMs < (fastest.answerMs ?? Infinity))
      ) {
        fastest = round;
      }
    } else {
      streak = 0;
    }
  }
  return {
    correct,
    averageMs: answered > 0 ? Math.round(totalMs / answered) : null,
    bestStreak,
    fastest,
  };
}
