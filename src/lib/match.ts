const ARTICLES = new Set(['the', 'le', 'la', 'les', 'l', 'un', 'une']);
const LINK_WORDS = new Set(['and', 'et']);
const ARTIST_SEPARATORS = /\s*(?:,|&|\+|\bfeat\.?|\bft\.?|\bfeaturing\b|\bvs\.?|\bx\b|\bet\b|\band\b)\s*/i;

/**
 * Reduces a title or an artist name to a comparable form: lower case, no
 * accents, no punctuation, no leading article, no "and" / "et".
 */
export function normalize(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const words = base.split(' ').filter(Boolean);
  let kept = words.filter((word) => !LINK_WORDS.has(word));
  while (kept.length > 1 && ARTICLES.has(kept[0])) kept = kept.slice(1);
  return (kept.length > 0 ? kept : words).join(' ');
}

/** Removes "(Remastered 2011)", " - Radio Edit", "feat. X" and the like. */
export function stripVersion(title: string): string {
  const stripped = title
    .replace(/\s*[([][^)\]]*[)\]]/g, ' ')
    .replace(/\s+-\s+.*$/, '')
    .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.*$/i, '')
    .trim();
  return stripped || title;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

/** Number of typos accepted for an answer of the given length. */
function tolerance(length: number): number {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  if (length <= 12) return 2;
  return Math.floor(length * 0.2);
}

function isClose(guess: string, answer: string): boolean {
  const allowed = tolerance(answer.length);
  if (Math.abs(guess.length - answer.length) > allowed) return false;
  return levenshtein(guess, answer) <= allowed;
}

/**
 * True when the answer appears in the guess, typos allowed. The answer is
 * compared with every run of consecutive words of the same word count, so
 * "queen bohemian rapsody" contains both "queen" and "bohemian rhapsody".
 */
function containsAnswer(guess: string, answer: string): boolean {
  if (!guess || !answer) return false;
  // Whole guess first: "acdc" has one word, "ac dc" has two.
  if (isClose(guess, answer)) return true;
  const words = guess.split(' ');
  const size = answer.split(' ').length;
  for (let start = 0; start + size <= words.length; start++) {
    if (isClose(words.slice(start, start + size).join(' '), answer)) return true;
  }
  return false;
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

export function titleAnswers(title: string): string[] {
  return unique([normalize(stripVersion(title)), normalize(title)]);
}

export function artistAnswers(artist: string): string[] {
  const parts = artist.split(ARTIST_SEPARATORS).map(normalize);
  return unique([normalize(artist), ...parts.filter((part) => part.length >= 2)]);
}

export interface Match {
  title: boolean;
  artist: boolean;
}

export function matchGuess(guess: string, track: { title: string; artist: string }): Match {
  const normalized = normalize(guess);
  return {
    title: titleAnswers(track.title).some((answer) => containsAnswer(normalized, answer)),
    artist: artistAnswers(track.artist).some((answer) => containsAnswer(normalized, answer)),
  };
}
