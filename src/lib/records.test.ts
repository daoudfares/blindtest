import { describe, expect, it } from 'vitest';
import { compareRecord, recordKey } from './records';
import type { Track } from './types';

function track(id: number): Track {
  return {
    id,
    title: `Titre ${id}`,
    artist: `Artiste ${id}`,
    album: '',
    cover: '',
    coverSmall: '',
    preview: 'x',
    link: '',
  };
}

describe('recordKey', () => {
  it('builds a key per source, rounds played and listening time', () => {
    expect(recordKey({ type: 'top' }, 10, 20)).toBe('top|10|20');
    expect(recordKey({ type: 'genre', genre: { id: 132, name: 'Pop', picture: '' } }, 10, 20)).toBe(
      'genre:132|10|20',
    );
    expect(
      recordKey(
        { type: 'playlist', playlist: { id: 9, title: 't', picture: '', nbTracks: 30, author: '' } },
        5,
        30,
      ),
    ).toBe('playlist:9|5|30');
    expect(recordKey({ type: 'special' }, 52, 20)).toBe('special|52|20');
  });

  it('ties a personal list to its exact tracks, whatever their order', () => {
    const key = (ids: number[]) =>
      recordKey({ type: 'custom', tracks: ids.map((id) => track(id)) }, 3, 20);
    expect(key([1, 2, 3])).toBe(key([3, 1, 2]));
    expect(key([1, 2, 3])).not.toBe(key([1, 2, 4]));
    expect(key([1, 2, 3])).toMatch(/^custom:\w+\|3\|20$/);
  });
});

describe('compareRecord', () => {
  it('tells a beaten record from a first score', () => {
    expect(compareRecord(null, 500)).toEqual({ best: 500, isNew: false });
    expect(compareRecord(500, 640)).toEqual({ best: 640, isNew: true });
    expect(compareRecord(640, 640)).toEqual({ best: 640, isNew: false });
    expect(compareRecord(640, 300)).toEqual({ best: 640, isNew: false });
  });
});
