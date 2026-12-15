import type { Settings, Source } from './types';

export const SEPARATOR = ' · ';

export function sourceLabel(source: Source): string {
  switch (source.type) {
    case 'top':
      return 'Top du moment';
    case 'genre':
      return source.genre.name;
    case 'playlist':
      return source.playlist.title;
    case 'custom':
      return 'Mes titres';
    case 'special':
      return 'Liste spéciale';
  }
}

export function roundsLabel(rounds: number): string {
  return Number.isFinite(rounds) ? `${rounds} manche${rounds > 1 ? 's' : ''}` : 'tous les titres';
}

/** "Top du moment · 10 manches · 20 s" */
export function settingsSummary(settings: Settings): string {
  return [sourceLabel(settings.source), roundsLabel(settings.rounds), `${settings.duration} s`].join(
    SEPARATOR,
  );
}

/** 4200 -> "4,2 s" */
export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}
