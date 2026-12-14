import { describe, expect, it } from 'vitest';
import { roundsOf } from './game';
import { SPECIAL_TRACKS } from './special';

describe('special list', () => {
  it('holds the fifteen tracks in their order', () => {
    expect(SPECIAL_TRACKS.map((track) => `${track.title} (${track.artist})`)).toEqual([
      'Without Me (Eminem)',
      '...Baby One More Time (Britney Spears)',
      'La Danse macabre (Camille Saint-Saëns)',
      'Not Like Us (Kendrick Lamar)',
      'Smells Like Teen Spirit (Nirvana)',
      'Around the World (Daft Punk)',
      'Bling-Bang-Bang-Born (Creepy Nuts)',
      'How You Like That (Blackpink)',
      "Let's Groove (Earth, Wind & Fire)",
      'Smooth Criminal (Michael Jackson)',
      'Fous ta cagoule (Fatal Bazooka)',
      'Enemy (Imagine Dragons)',
      'Les lacs du Connemara (Michel Sardou)',
      'Pirates des Caraïbes (Klaus Badelt & Hans Zimmer)',
      'Candy Shop (50 Cent)',
    ]);
  });

  it('gives each track its own Deezer id', () => {
    expect(new Set(SPECIAL_TRACKS.map((track) => track.id)).size).toBe(SPECIAL_TRACKS.length);
  });

  it('is played whole and in order, game after game', () => {
    const pool = [...SPECIAL_TRACKS];
    const played = new Set(pool.map((track) => track.id));
    expect(roundsOf({ type: 'special' }, pool, 5, played)).toEqual(pool);
  });
});
