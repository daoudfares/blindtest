import { describe, expect, it } from 'vitest';
import { normalize } from './match';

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
