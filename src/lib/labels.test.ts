import { describe, expect, it } from 'vitest';
import { ALL_ROUNDS } from './game';
import { formatSeconds, settingsSummary, sourceLabel } from './labels';

describe('sourceLabel', () => {
  it('names each source', () => {
    expect(sourceLabel({ type: 'top' })).toBe('Top du moment');
    expect(sourceLabel({ type: 'genre', genre: { id: 1, name: 'Rock', picture: '' } })).toBe('Rock');
    expect(
      sourceLabel({
        type: 'playlist',
        playlist: { id: 1, title: 'Années 80', picture: '', nbTracks: 50, author: '' },
      }),
    ).toBe('Années 80');
    expect(sourceLabel({ type: 'custom', tracks: [] })).toBe('Mes titres');
    expect(sourceLabel({ type: 'special' })).toBe('Liste spéciale');
  });
});

describe('settingsSummary', () => {
  it('summarises the settings', () => {
    expect(settingsSummary({ rounds: 10, duration: 20, source: { type: 'top' } })).toBe(
      'Top du moment · 10 manches · 20 s',
    );
    expect(
      settingsSummary({ rounds: ALL_ROUNDS, duration: 30, source: { type: 'special' } }),
    ).toBe('Liste spéciale · tous les titres · 30 s');
  });
});

describe('formatSeconds', () => {
  it('formats seconds the French way', () => {
    expect(formatSeconds(4_200)).toBe('4,2 s');
    expect(formatSeconds(12_000)).toBe('12,0 s');
  });
});
