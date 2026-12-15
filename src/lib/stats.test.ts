import { describe, expect, it } from 'vitest';
import { currentStreak, gameStats, outcomeOf, type Outcome } from './stats';
import type { RoundResult } from './types';

let nextId = 1;

/** A settled round whose answer was right, wrong or missing. */
function round(points: number, outcome: Outcome, answerMs: number | null): RoundResult {
  const id = nextId++;
  const picked = outcome === 'right' ? id : outcome === 'wrong' ? -id : null;
  return {
    track: {
      id,
      title: `Titre ${id}`,
      artist: `Artiste ${id}`,
      album: '',
      cover: '',
      coverSmall: '',
      preview: 'x',
      link: '',
    },
    points,
    picked,
    answerMs,
  };
}

const right = (ms: number) => round(80, 'right', ms);
const wrong = (ms: number) => round(0, 'wrong', ms);
const none = () => round(0, 'none', null);

describe('outcomeOf', () => {
  it('reads the outcome of a round', () => {
    expect([right(1), wrong(1), none()].map(outcomeOf)).toEqual(['right', 'wrong', 'none']);
  });
});

describe('currentStreak', () => {
  it('counts the streak in progress', () => {
    expect(currentStreak([right(1), wrong(1), right(1), right(1)])).toBe(2);
    expect(currentStreak([right(1), none()])).toBe(0);
    expect(currentStreak([])).toBe(0);
  });
});

describe('gameStats', () => {
  it('summarises a game', () => {
    const fast = right(2_000);
    const stats = gameStats([right(4_000), fast, wrong(6_000), none(), right(8_000)]);
    expect(stats.correct).toBe(3);
    expect(stats.bestStreak).toBe(2);
    // Every answered round counts, right or wrong.
    expect(stats.averageMs).toBe(5_000);
    // Fastest right answer.
    expect(stats.fastest).toBe(fast);
  });

  it('has no average and no fastest answer when nothing was answered', () => {
    expect(gameStats([none(), none()])).toMatchObject({
      correct: 0,
      averageMs: null,
      bestStreak: 0,
      fastest: null,
    });
  });
});
