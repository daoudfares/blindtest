import { ALL_ROUNDS } from './game';
import type { Settings, Source, Track } from './types';

const SELECTION_KEY = 'blindtest.selection';
const SETTINGS_KEY = 'blindtest.settings';
const RECORDS_KEY = 'blindtest.records';
const SFX_MUTED_KEY = 'blindtest.sfxMuted';

// Storage full, blocked or unavailable: the game still works for this visit,
// it only forgets.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // See above.
  }
}

function readJson(key: string): unknown {
  try {
    return JSON.parse(read(key) ?? 'null');
  } catch {
    return null;
  }
}

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTrack(value: unknown): value is Track {
  return (
    isObject(value) &&
    typeof value.id === 'number' &&
    ['title', 'artist', 'album', 'cover', 'coverSmall', 'preview', 'link'].every(
      (key) => typeof value[key] === 'string',
    )
  );
}

/** The user's own track list, kept in the browser between visits. */
export function loadSelection(): Track[] {
  const parsed = readJson(SELECTION_KEY);
  return Array.isArray(parsed) ? parsed.filter(isTrack) : [];
}

export function saveSelection(tracks: Track[]): void {
  write(SELECTION_KEY, JSON.stringify(tracks));
}

// --- Settings of the last game launched ---------------------------------

/** A personal list is stored without its tracks: they live in the selection. */
type StoredSource = Exclude<Source, { type: 'custom' }> | { type: 'custom' };

interface StoredSettings {
  /** Infinity does not survive JSON. */
  rounds: number | 'all';
  duration: number;
  source: StoredSource;
}

function toStored(settings: Settings): StoredSettings {
  const { source } = settings;
  return {
    rounds: Number.isFinite(settings.rounds) ? settings.rounds : 'all',
    duration: settings.duration,
    source: source.type === 'custom' ? { type: 'custom' } : source,
  };
}

const allStrings = (value: Fields, keys: string[]) =>
  keys.every((key) => typeof value[key] === 'string');
const allNumbers = (value: Fields, keys: string[]) =>
  keys.every((key) => typeof value[key] === 'number');

function readSource(value: unknown): Source | null {
  if (!isObject(value)) return null;
  switch (value.type) {
    case 'top':
    case 'special':
      return { type: value.type };
    case 'custom':
      return { type: 'custom', tracks: loadSelection() };
    case 'genre': {
      const genre = value.genre;
      if (!isObject(genre) || !allNumbers(genre, ['id']) || !allStrings(genre, ['name', 'picture'])) {
        return null;
      }
      return {
        type: 'genre',
        genre: { id: genre.id as number, name: genre.name as string, picture: genre.picture as string },
      };
    }
    case 'playlist': {
      const playlist = value.playlist;
      if (
        !isObject(playlist) ||
        !allNumbers(playlist, ['id', 'nbTracks']) ||
        !allStrings(playlist, ['title', 'picture', 'author'])
      ) {
        return null;
      }
      return {
        type: 'playlist',
        playlist: {
          id: playlist.id as number,
          title: playlist.title as string,
          picture: playlist.picture as string,
          nbTracks: playlist.nbTracks as number,
          author: playlist.author as string,
        },
      };
    }
    default:
      return null;
  }
}

/** The settings of the last game launched, or null when none can be read. */
export function loadSettings(): Settings | null {
  const value = readJson(SETTINGS_KEY);
  if (!isObject(value)) return null;
  const { rounds, duration } = value;
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) return null;
  const isCount = typeof rounds === 'number' && Number.isInteger(rounds) && rounds > 0;
  if (!isCount && rounds !== 'all') return null;
  const source = readSource(value.source);
  if (!source) return null;
  return { rounds: rounds === 'all' ? ALL_ROUNDS : (rounds as number), duration, source };
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS_KEY, JSON.stringify(toStored(settings)));
}

// --- Records --------------------------------------------------------------

function loadRecords(): Record<string, number> {
  const value = readJson(RECORDS_KEY);
  if (!isObject(value)) return {};
  const records: Record<string, number> = {};
  for (const [key, score] of Object.entries(value)) {
    if (typeof score === 'number' && Number.isFinite(score)) records[key] = score;
  }
  return records;
}

export function loadRecord(key: string): number | null {
  return loadRecords()[key] ?? null;
}

export function saveRecord(key: string, score: number): void {
  write(RECORDS_KEY, JSON.stringify({ ...loadRecords(), [key]: score }));
}

// --- Sound effects --------------------------------------------------------

export function loadSfxMuted(): boolean {
  return read(SFX_MUTED_KEY) === 'true';
}

export function saveSfxMuted(muted: boolean): void {
  write(SFX_MUTED_KEY, String(muted));
}
