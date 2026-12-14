export interface Track {
  id: number;
  title: string;
  artist: string;
  album: string;
  cover: string;
  coverSmall: string;
  preview: string;
  link: string;
}

export interface Playlist {
  id: number;
  title: string;
  picture: string;
  nbTracks: number;
  author: string;
}

export interface Genre {
  id: number;
  name: string;
  picture: string;
}

export type Source =
  | { type: 'top' }
  | { type: 'genre'; genre: Genre }
  | { type: 'playlist'; playlist: Playlist }
  | { type: 'custom'; tracks: Track[] }
  /** The fixed list of `special.ts`. */
  | { type: 'special' };

export type Mode = 'qcm' | 'saisie' | 'party';

export interface Settings {
  mode: Mode;
  teams: string[];
  /** Number of rounds, or ALL_ROUNDS to play every track of the selection. */
  rounds: number;
  /** Listening time per round, in seconds. */
  duration: number;
  source: Source;
}

export interface RoundResult {
  track: Track;
  /** Points earned this round, one entry per player. */
  points: number[];
  titleFound: boolean;
  artistFound: boolean;
}

export interface GameResult {
  players: string[];
  totals: number[];
  rounds: RoundResult[];
}
