import type { Track } from './types';

const SELECTION_KEY = 'blindtest.selection';

function isTrack(value: unknown): value is Track {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'number' &&
    ['title', 'artist', 'album', 'cover', 'coverSmall', 'preview', 'link'].every(
      (key) => typeof item[key] === 'string',
    )
  );
}

/** The user's own track list, kept in the browser between visits. */
export function loadSelection(): Track[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isTrack) : [];
  } catch {
    return [];
  }
}

export function saveSelection(tracks: Track[]): void {
  try {
    localStorage.setItem(SELECTION_KEY, JSON.stringify(tracks));
  } catch {
    // Storage full or blocked: the selection still works for this visit.
  }
}
