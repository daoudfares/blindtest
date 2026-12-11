import { describe, expect, it } from 'vitest';
import { artistAnswers, levenshtein, matchGuess, normalize, stripVersion } from './match';

const track = (title: string, artist: string) => ({ title, artist });

describe('normalize', () => {
  it('removes case, accents, punctuation and leading articles', () => {
    expect(normalize('Les Rita Mitsouko')).toBe('rita mitsouko');
    expect(normalize("L'Été indien")).toBe('lete indien');
    expect(normalize('AC/DC')).toBe('ac dc');
    expect(normalize('The Beatles')).toBe('beatles');
  });

  it('treats "&", "and" and "et" alike', () => {
    expect(normalize('Simon & Garfunkel')).toBe(normalize('simon and garfunkel'));
    expect(normalize('Simon & Garfunkel')).toBe(normalize('Simon et Garfunkel'));
  });

  it('keeps a name made only of ignored words', () => {
    expect(normalize('The The')).toBe('the');
    expect(normalize('Et')).toBe('et');
  });
});

describe('stripVersion', () => {
  it('removes version suffixes', () => {
    expect(stripVersion('Bohemian Rhapsody (Remastered 2011)')).toBe('Bohemian Rhapsody');
    expect(stripVersion('Alors on danse - Radio Edit')).toBe('Alors on danse');
    expect(stripVersion('Stan feat. Dido')).toBe('Stan');
  });

  it('keeps a title that is entirely in brackets', () => {
    expect(stripVersion('(Intro)')).toBe('(Intro)');
  });
});

describe('levenshtein', () => {
  it('counts edits', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
  });
});

describe('artistAnswers', () => {
  it('accepts each artist of a collaboration', () => {
    expect(artistAnswers('David Guetta & Sia')).toEqual(['david guetta sia', 'david guetta', 'sia']);
  });
});

describe('matchGuess', () => {
  const queen = track('Bohemian Rhapsody', 'Queen');

  it('finds the title despite a typo', () => {
    expect(matchGuess('bohemian rapsody', queen)).toEqual({ title: true, artist: false });
  });

  it('finds the artist', () => {
    expect(matchGuess('Queen', queen)).toEqual({ title: false, artist: true });
  });

  it('finds both in a single guess', () => {
    expect(matchGuess('queen bohemian rhapsody', queen)).toEqual({ title: true, artist: true });
  });

  it('rejects a wrong answer', () => {
    expect(matchGuess('abba', queen)).toEqual({ title: false, artist: false });
  });

  it('needs an exact match for very short answers', () => {
    expect(matchGuess('u3', track('One', 'U2')).artist).toBe(false);
    expect(matchGuess('u2', track('One', 'U2')).artist).toBe(true);
  });

  it('ignores articles, slashes and brackets', () => {
    expect(matchGuess('beatles', track('Help!', 'The Beatles')).artist).toBe(true);
    expect(matchGuess('acdc', track('Thunderstruck', 'AC/DC')).artist).toBe(true);
    const stones = track("(I Can't Get No) Satisfaction", 'The Rolling Stones');
    expect(matchGuess('satisfaction', stones).title).toBe(true);
    expect(matchGuess('i cant get no satisfaction', stones).title).toBe(true);
  });

  it('accepts accents left out', () => {
    expect(matchGuess('ete indien', track("L'Été indien", 'Joe Dassin')).title).toBe(true);
  });
});
