import { describe, expect, it } from 'vitest';
import { shareText } from './share';
import type { GameResult, RoundResult } from './types';

type Kind = 'R' | 'W' | 'N';

function round(id: number, kind: Kind, points: number): RoundResult {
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
    points: kind === 'R' ? points : 0,
    picked: kind === 'R' ? id : kind === 'W' ? -id : null,
    answerMs: kind === 'N' ? null : 4_200,
  };
}

function game(kinds: Kind[], points: number[]): GameResult {
  let right = 0;
  const rounds = kinds.map((kind, i) => round(i + 1, kind, kind === 'R' ? points[right++] : 0));
  return { score: rounds.reduce((sum, item) => sum + item.points, 0), rounds };
}

describe('shareText', () => {
  it('matches the format of the spec', () => {
    const result = game(
      ['R', 'R', 'W', 'R', 'N', 'R', 'R', 'R', 'W', 'R'],
      [100, 100, 100, 100, 80, 80, 80],
    );
    expect(shareText('Top du moment', result)).toBe(
      'Blind Test · Top du moment\n🟩🟩🟥🟩⬛🟩🟩🟩🟥🟩  640/1000\nSérie max 3 · 4,2 s en moyenne',
    );
  });

  it('wraps the grid every 10 rounds and puts the score on its last line', () => {
    const lines = shareText('Liste spéciale', game(Array(25).fill('R'), Array(25).fill(100))).split(
      '\n',
    );
    expect(lines.slice(1, 4)).toEqual([
      '🟩'.repeat(10),
      '🟩'.repeat(10),
      `${'🟩'.repeat(5)}  2500/2500`,
    ]);
  });

  it('drops the average when nothing was answered', () => {
    const lines = shareText('Top du moment', game(['N', 'N', 'N'], [])).split('\n');
    expect(lines.at(-1)).toBe('Série max 0');
  });
});
