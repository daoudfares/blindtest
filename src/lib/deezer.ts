import { normalize } from './match';
import { SPECIAL_TRACKS } from './special';
import type { Genre, Playlist, Source, Track } from './types';

// The Deezer API sends no Access-Control-Allow-Origin header, so the browser
// can only read it through JSONP.
const API = 'https://api.deezer.com';
const TIMEOUT_MS = 10_000;
const PLAYLIST_WINDOW = 150;

let sequence = 0;

type Params = Record<string, string | number>;

interface DzError {
  error?: { message?: string };
}

interface DzList<T> {
  data?: T[];
}

interface DzTrack {
  id: number;
  title?: string;
  title_short?: string;
  preview?: string;
  link?: string;
  artist?: { name?: string };
  album?: { title?: string; cover_medium?: string; cover_big?: string };
}

interface DzPlaylist {
  id: number;
  title: string;
  nb_tracks: number;
  picture_medium?: string;
  user?: { name?: string };
}

interface DzGenre {
  id: number;
  name: string;
  picture_medium?: string;
}

function jsonp<T>(path: string, params: Params = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const callback = `__deezer_${Date.now()}_${sequence++}`;
    const registry = window as unknown as Record<string, unknown>;
    const url = new URL(API + path);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    url.searchParams.set('output', 'jsonp');
    url.searchParams.set('callback', callback);

    const script = document.createElement('script');
    const timer = window.setTimeout(() => {
      // A late answer must still find a function to call.
      registry[callback] = () => {
        delete registry[callback];
      };
      script.remove();
      reject(new Error('Deezer ne répond pas. Vérifiez votre connexion.'));
    }, TIMEOUT_MS);
    const release = () => {
      window.clearTimeout(timer);
      delete registry[callback];
      script.remove();
    };

    registry[callback] = (payload: T & DzError) => {
      release();
      if (payload?.error) {
        reject(new Error(payload.error.message ?? 'Erreur renvoyée par Deezer.'));
      } else {
        resolve(payload);
      }
    };
    script.onerror = () => {
      release();
      reject(new Error('Impossible de joindre Deezer.'));
    };
    script.src = url.toString();
    document.head.appendChild(script);
  });
}

/** Keeps the tracks that have a preview, without duplicates. */
function toTracks(list: DzTrack[]): Track[] {
  const seen = new Set<string>();
  const tracks: Track[] = [];
  for (const item of list) {
    const title = item.title_short || item.title;
    const artist = item.artist?.name;
    if (!item.preview || !title || !artist) continue;
    const key = `${normalize(title)}|${normalize(artist)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    tracks.push({
      id: item.id,
      title,
      artist,
      album: item.album?.title ?? '',
      cover: item.album?.cover_big ?? item.album?.cover_medium ?? '',
      coverSmall: item.album?.cover_medium ?? '',
      preview: item.preview,
      link: item.link ?? `https://www.deezer.com/track/${item.id}`,
    });
  }
  return tracks;
}

/** Top tracks of a genre. Genre 0 is the overall chart. */
async function chartTracks(genreId: number): Promise<Track[]> {
  const response = await jsonp<DzList<DzTrack>>(`/chart/${genreId}/tracks`, { limit: 100 });
  return toTracks(response.data ?? []);
}

/** A random window of a playlist, so long playlists vary between games. */
async function playlistTracks(playlist: Playlist): Promise<Track[]> {
  const lastStart = Math.max(0, playlist.nbTracks - PLAYLIST_WINDOW);
  const index = Math.floor(Math.random() * (lastStart + 1));
  const response = await jsonp<DzList<DzTrack>>(`/playlist/${playlist.id}/tracks`, {
    index,
    limit: PLAYLIST_WINDOW,
  });
  return toTracks(response.data ?? []);
}

export function loadTracks(source: Source): Promise<Track[]> {
  switch (source.type) {
    case 'top':
      return chartTracks(0);
    case 'genre':
      return chartTracks(source.genre.id);
    case 'playlist':
      return playlistTracks(source.playlist);
    case 'custom':
      return Promise.resolve(source.tracks);
    case 'special':
      return Promise.resolve([...SPECIAL_TRACKS]);
  }
}

export async function searchTracks(query: string): Promise<Track[]> {
  const response = await jsonp<DzList<DzTrack>>('/search', { q: query, limit: 25 });
  return toTracks(response.data ?? []);
}

/**
 * True when a preview link is expired or about to be. Deezer signs each link
 * with an `exp=<unix seconds>` field set 15 minutes after the API call.
 */
export function isExpiring(previewUrl: string, now = Date.now(), marginMs = 120_000): boolean {
  const match = /exp=(\d+)/.exec(previewUrl);
  if (!match) return false;
  return Number(match[1]) * 1000 - now < marginMs;
}

/** Asks Deezer for a new preview link of a track. */
export async function fetchPreview(trackId: number): Promise<string> {
  const response = await jsonp<DzTrack>(`/track/${trackId}`);
  if (!response.preview) throw new Error('Extrait indisponible.');
  return response.preview;
}

export async function fetchGenres(): Promise<Genre[]> {
  const response = await jsonp<DzList<DzGenre>>('/genre');
  return (response.data ?? [])
    .filter((genre) => genre.id !== 0)
    .map((genre) => ({ id: genre.id, name: genre.name, picture: genre.picture_medium ?? '' }));
}

export async function searchPlaylists(query: string): Promise<Playlist[]> {
  const response = await jsonp<DzList<DzPlaylist>>('/search/playlist', { q: query, limit: 24 });
  return (response.data ?? [])
    .filter((playlist) => playlist.nb_tracks >= 20)
    .slice(0, 12)
    .map((playlist) => ({
      id: playlist.id,
      title: playlist.title,
      picture: playlist.picture_medium ?? '',
      nbTracks: playlist.nb_tracks,
      author: playlist.user?.name ?? '',
    }));
}
