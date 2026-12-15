import type { Source } from './types';

/** FNV-1a, 32 bits, in base 36. */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function sourceKey(source: Source): string {
  switch (source.type) {
    case 'top':
    case 'special':
      return source.type;
    case 'genre':
      return `genre:${source.genre.id}`;
    case 'playlist':
      return `playlist:${source.playlist.id}`;
    case 'custom': {
      // The same tracks in any order are the same list.
      const ids = source.tracks.map((track) => track.id).sort((a, b) => a - b);
      return `custom:${fingerprint(ids.join(','))}`;
    }
  }
}

/** Records compare games of the same source, length and listening time. */
export function recordKey(source: Source, playedRounds: number, duration: number): string {
  return `${sourceKey(source)}|${playedRounds}|${duration}`;
}

/** `isNew` only when an earlier record exists and is beaten. */
export function compareRecord(
  previous: number | null,
  score: number,
): { best: number; isNew: boolean } {
  if (previous === null) return { best: score, isNew: false };
  return score > previous ? { best: score, isNew: true } : { best: previous, isNew: false };
}
