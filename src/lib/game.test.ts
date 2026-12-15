import { describe, expect, it } from 'vitest';
import { buildChoices, pickRounds, qcmPoints, settleRound, shuffle } from './game';
import type { Track } from './types';

function track(id: number, title = `Titre ${id}`, artist = `Artiste ${id}`): Track {
  return { id, title, artist, album: '', cover: '', coverSmall: '', preview: 'x', link: '' };
}

const pool = Array.from({ length: 12 }, (_, i) => track(i + 1));

describe('shuffle', () => {
  it('keeps every item and leaves the input untouched', () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffle(input);
    expect([...result].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('pickRounds', () => {
  it('draws the requested number of distinct tracks', () => {
    const rounds = pickRounds(pool, 5);
    expect(rounds).toHaveLength(5);
    expect(new Set(rounds.map((round) => round.id)).size).toBe(5);
  });

  it('avoids tracks already played while enough others remain', () => {
    const played = new Set([1, 2, 3, 4, 5, 6]);
    const rounds = pickRounds(pool, 6, played);
    expect(rounds.every((round) => !played.has(round.id))).toBe(true);
  });

  it('reuses played tracks when the pool is too small', () => {
    const played = new Set(pool.slice(0, 10).map((item) => item.id));
    expect(pickRounds(pool, 5, played)).toHaveLength(5);
  });

  it('prefers one track per artist', () => {
    const sameArtist = [track(1, 'A', 'Queen'), track(2, 'B', 'Queen'), track(3, 'C', 'ABBA')];
    const artists = pickRounds(sameArtist, 2).map((round) => round.artist);
    expect(artists.sort()).toEqual(['ABBA', 'Queen']);
  });
});

describe('buildChoices', () => {
  it('returns the answer and three other tracks', () => {
    const choices = buildChoices(pool[0], pool);
    expect(choices).toHaveLength(4);
    expect(choices.filter((choice) => choice.id === pool[0].id)).toHaveLength(1);
    expect(new Set(choices.map((choice) => choice.id)).size).toBe(4);
  });

  it('never offers another version of the answer', () => {
    const versions = [track(1, 'Hello'), track(2, 'HELLO'), track(3), track(4), track(5)];
    const titles = buildChoices(versions[0], versions).map((choice) => choice.title);
    expect(titles).not.toContain('HELLO');
  });
});

describe('settleRound', () => {
  it('scores a right answer and records its time', () => {
    expect(settleRound(pool[0], 1, 15_000, 20_000)).toEqual({
      track: pool[0],
      points: 88,
      picked: 1,
      answerMs: 5_000,
    });
  });

  it('gives nothing for a wrong answer but keeps its time', () => {
    expect(settleRound(pool[0], 2, 15_000, 20_000)).toMatchObject({
      points: 0,
      picked: 2,
      answerMs: 5_000,
    });
  });

  it('has no time without an answer', () => {
    expect(settleRound(pool[0], null, 0, 20_000)).toMatchObject({
      points: 0,
      picked: null,
      answerMs: null,
    });
  });
});

describe('scores', () => {
  it('rewards speed in QCM', () => {
    expect(qcmPoints(true, 20_000, 20_000)).toBe(100);
    expect(qcmPoints(true, 10_000, 20_000)).toBe(75);
    expect(qcmPoints(true, 0, 20_000)).toBe(50);
    expect(qcmPoints(false, 20_000, 20_000)).toBe(0);
  });
});
