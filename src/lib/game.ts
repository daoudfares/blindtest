import { normalize } from './match';
import type { RoundResult, Source, Track } from './types';

type Random = () => number;

/** Value of `Settings.rounds` that means "every track of the selection". */
export const ALL_ROUNDS = Infinity;

export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Puts one track per artist first, so repeats only appear when needed. */
function distinctArtistsFirst(tracks: Track[]): Track[] {
  const artists = new Set<string>();
  const first: Track[] = [];
  const repeats: Track[] = [];
  for (const track of tracks) {
    const key = normalize(track.artist);
    if (artists.has(key)) {
      repeats.push(track);
    } else {
      artists.add(key);
      first.push(track);
    }
  }
  return [...first, ...repeats];
}

/**
 * Draws the tracks of a game. Tracks in `avoid` (already played) are used
 * only when the rest of the pool is too small.
 */
export function pickRounds(
  pool: Track[],
  count: number,
  avoid: ReadonlySet<number> = new Set(),
  random: Random = Math.random,
): Track[] {
  const fresh = shuffle(pool.filter((track) => !avoid.has(track.id)), random);
  const played = shuffle(pool.filter((track) => avoid.has(track.id)), random);
  const ordered = [...distinctArtistsFirst(fresh), ...distinctArtistsFirst(played)];
  return shuffle(ordered.slice(0, count), random);
}

/** The tracks of a game. The special list is played whole, in its own order. */
export function roundsOf(
  source: Source,
  pool: Track[],
  count: number,
  avoid: ReadonlySet<number> = new Set(),
  random: Random = Math.random,
): Track[] {
  if (source.type === 'special') return [...pool];
  return pickRounds(pool, Math.min(count, pool.length), avoid, random);
}

/** The answer plus distractors with different titles, in random order. */
export function buildChoices(
  answer: Track,
  pool: Track[],
  size = 4,
  random: Random = Math.random,
): Track[] {
  const titles = new Set([normalize(answer.title)]);
  const distractors: Track[] = [];
  for (const track of shuffle(pool, random)) {
    if (distractors.length === size - 1) break;
    const title = normalize(track.title);
    if (track.id === answer.id || titles.has(title)) continue;
    titles.add(title);
    distractors.push(track);
  }
  return shuffle([answer, ...distractors], random);
}

function speedBonus(remainingMs: number, totalMs: number): number {
  const ratio = Math.min(1, Math.max(0, remainingMs / totalMs));
  return Math.round(50 * ratio);
}

/** The most a round can bring: right answer plus the whole speed bonus. */
export const MAX_POINTS_PER_ROUND = 100;

/** QCM: 50 points for the right answer, up to 50 more for speed. */
export function qcmPoints(correct: boolean, remainingMs: number, totalMs: number): number {
  return correct ? 50 + speedBonus(remainingMs, totalMs) : 0;
}

/** The result of a round: `picked` is null when nobody answered. */
export function settleRound(
  track: Track,
  picked: number | null,
  remainingMs: number,
  totalMs: number,
): RoundResult {
  if (picked === null) return { track, points: 0, picked: null, answerMs: null };
  return {
    track,
    points: qcmPoints(picked === track.id, remainingMs, totalMs),
    picked,
    answerMs: Math.round(Math.max(0, totalMs - remainingMs)),
  };
}
