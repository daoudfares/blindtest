import { useEffect, useRef, useState, type FormEvent } from 'react';
import { fetchGenres, loadTracks, searchPlaylists } from '../lib/deezer';
import { ALL_ROUNDS } from '../lib/game';
import { SEPARATOR, roundsLabel, settingsSummary } from '../lib/labels';
import { SPECIAL_TRACKS } from '../lib/special';
import { loadSelection, saveSelection } from '../lib/storage';
import type { Genre, Playlist, Settings, Source, Track } from '../lib/types';
import { TrackPicker } from './TrackPicker';

const TABS: { id: Source['type']; label: string; icon: string }[] = [
  { id: 'top', label: 'Top du moment', icon: '🔥' },
  { id: 'genre', label: 'Genres', icon: '🎸' },
  { id: 'playlist', label: 'Thème', icon: '🔎' },
  { id: 'custom', label: 'Mes titres', icon: '⭐' },
  { id: 'special', label: 'Liste spéciale', icon: '🎁' },
];

const THEMES = [
  'Années 80',
  'Années 90',
  'Années 2000',
  'Variété française',
  'Rock',
  'Rap français',
  'Disney',
  'Musiques de films',
  'Génériques TV',
  "Tubes de l'été",
];

const ROUND_CHOICES = [5, 10, 15, 20];
const DEFAULT_ROUNDS = 10;
const DURATION_CHOICES = [10, 20, 30];
/** A round needs the answer and three other tracks. */
const MIN_TRACKS = 4;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Erreur inattendue.';
}

interface Props {
  initial: Settings;
  onStart(settings: Settings, pool: Track[]): void;
  /** Lets the browser play sound later: called first thing in the click on "Jouer". */
  onUnlock(): void;
}

export function Setup({ initial, onStart, onUnlock }: Props) {
  const [rounds, setRounds] = useState(initial.rounds);
  const [duration, setDuration] = useState(initial.duration);
  // Chosen chart, genre or playlist. The "Mes titres" tab uses `selection` instead.
  const [source, setSource] = useState<Source>(
    initial.source.type === 'custom' ? { type: 'top' } : initial.source,
  );
  const [selection, setSelection] = useState<Track[]>(loadSelection);
  const [tab, setTab] = useState<Source['type']>(initial.source.type);
  const [genres, setGenres] = useState<Genre[] | null>(null);
  const [query, setQuery] = useState('');
  // The playlist of the last game shows as the current choice, without
  // running again the search that led to it.
  const [playlists, setPlaylists] = useState<Playlist[] | null>(
    initial.source.type === 'playlist' ? [initial.source.playlist] : null,
  );
  const [searching, setSearching] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchId = useRef(0);

  useEffect(() => {
    if (tab !== 'genre' || genres) return;
    let cancelled = false;
    fetchGenres().then(
      (list) => {
        if (!cancelled) setGenres(list);
      },
      (reason) => {
        if (!cancelled) setError(messageOf(reason));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [tab, genres]);

  const changeSelection = (tracks: Track[]) => {
    setSelection(tracks);
    saveSelection(tracks);
  };

  const selectTab = (next: Source['type']) => {
    setTab(next);
    setError(null);
    if (next === 'top' || next === 'special') setSource({ type: next });
    // A personal list is played in full unless the player says otherwise.
    // The special list always is.
    if (next === 'custom' || next === 'special') setRounds(ALL_ROUNDS);
    else if (rounds === ALL_ROUNDS) setRounds(DEFAULT_ROUNDS);
  };

  const search = async (text: string) => {
    const wanted = text.trim();
    if (!wanted) return;
    const id = ++searchId.current;
    setSearching(true);
    setError(null);
    try {
      const found = await searchPlaylists(wanted);
      if (id === searchId.current) setPlaylists(found);
    } catch (reason) {
      if (id === searchId.current) setError(messageOf(reason));
    } finally {
      if (id === searchId.current) setSearching(false);
    }
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    void search(query);
  };

  const pickTheme = (theme: string) => {
    setQuery(theme);
    void search(theme);
  };

  const start = async () => {
    // Before any await: the click must still be "fresh" for the browser.
    onUnlock();
    const chosen: Source = tab === 'custom' ? { type: 'custom', tracks: selection } : source;
    const settings: Settings = { rounds, duration, source: chosen };
    setStarting(true);
    setError(null);
    try {
      const pool = await loadTracks(chosen);
      if (pool.length < MIN_TRACKS) {
        throw new Error("Cette sélection contient trop peu d'extraits. Choisissez-en une autre.");
      }
      onStart(settings, pool);
    } catch (reason) {
      setError(messageOf(reason));
      setStarting(false);
    }
  };

  const sourceReady = tab === 'custom' ? selection.length >= MIN_TRACKS : source.type === tab;
  const missingSource =
    tab === 'genre'
      ? 'Choisissez un genre.'
      : tab === 'playlist'
        ? 'Cherchez un thème puis choisissez une playlist.'
        : `Ajoutez au moins ${MIN_TRACKS} titres.`;
  const selectedGenre = source.type === 'genre' ? source.genre.id : null;
  const selectedPlaylist = source.type === 'playlist' ? source.playlist.id : null;
  const tabLabel = TABS.find((item) => item.id === tab)?.label ?? '';
  const timing = [roundsLabel(rounds), `${duration} s`].join(SEPARATOR);
  const summary = sourceReady
    ? settingsSummary({
        rounds,
        duration,
        source: tab === 'custom' ? { type: 'custom', tracks: selection } : source,
      })
    : [tabLabel, timing].join(SEPARATOR);
  const tabHint: Record<Source['type'], string> = {
    top: 'Les plus écoutés',
    genre: selectedGenre && source.type === 'genre' ? source.genre.name : 'Pop, rap, rock…',
    playlist:
      selectedPlaylist && source.type === 'playlist' ? source.playlist.title : 'Une époque, un thème',
    custom: `${selection.length} titre${selection.length > 1 ? 's' : ''}`,
    special: `${SPECIAL_TRACKS.length} titres fixes`,
  };

  return (
    <div className="setup">
      <section className="hero">
        <button
          type="button"
          className="play-hero"
          disabled={!sourceReady || starting}
          onClick={() => void start()}
        >
          <span className="play-icon" aria-hidden="true">
            ▶
          </span>
          {starting ? 'Préparation…' : 'Jouer'}
        </button>
        <p className="hero-summary">{summary}</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!sourceReady && !error && <p className="hint">{missingSource}</p>}
      </section>

      <section className="sources" aria-label="Musique">
        <div className="source-tiles" role="tablist" aria-label="Source de la musique">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`source-tile s-${item.id} ${tab === item.id ? 'selected' : ''}`}
              onClick={() => selectTab(item.id)}
            >
              <span className="source-icon" aria-hidden="true">
                {item.icon}
              </span>
              <strong>{item.label}</strong>
              <small>{tabHint[item.id]}</small>
            </button>
          ))}
        </div>

        {tab === 'genre' && (
          <div className="chips source-panel">
            {!genres && !error && <p className="hint">Chargement des genres…</p>}
            {genres?.map((genre) => (
              <button
                key={genre.id}
                type="button"
                className={`chip ${selectedGenre === genre.id ? 'selected' : ''}`}
                aria-pressed={selectedGenre === genre.id}
                onClick={() => setSource({ type: 'genre', genre })}
              >
                {genre.name}
              </button>
            ))}
          </div>
        )}

        {tab === 'playlist' && (
          <div className="source-panel">
            <form className="search" onSubmit={submitSearch}>
              <input
                value={query}
                placeholder="Un thème, une époque, un artiste…"
                aria-label="Rechercher une playlist"
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit" disabled={searching || !query.trim()}>
                {searching ? 'Recherche…' : 'Chercher'}
              </button>
            </form>
            <div className="chips">
              {THEMES.map((theme) => (
                <button key={theme} type="button" className="chip" onClick={() => pickTheme(theme)}>
                  {theme}
                </button>
              ))}
            </div>
            {playlists && playlists.length === 0 && (
              <p className="hint">Aucune playlist trouvée. Essayez un autre thème.</p>
            )}
            {playlists && playlists.length > 0 && (
              <div className="playlist-grid">
                {playlists.map((playlist) => (
                  <button
                    key={playlist.id}
                    type="button"
                    className={`playlist ${selectedPlaylist === playlist.id ? 'selected' : ''}`}
                    aria-pressed={selectedPlaylist === playlist.id}
                    onClick={() => setSource({ type: 'playlist', playlist })}
                  >
                    {playlist.picture ? (
                      <img src={playlist.picture} alt="" loading="lazy" />
                    ) : (
                      <span className="no-cover" />
                    )}
                    <strong>{playlist.title}</strong>
                    <span>{playlist.nbTracks} titres</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'custom' && (
          <div className="source-panel">
            <TrackPicker selection={selection} onChange={changeSelection} />
          </div>
        )}

        {tab === 'special' && (
          <p className="hint source-panel">
            {SPECIAL_TRACKS.length} titres, toujours les mêmes et toujours dans le même ordre.
          </p>
        )}
      </section>

      <details className="settings">
        <summary>
          <span>Réglages</span>
          <span className="settings-values">{timing}</span>
        </summary>
        <div className="settings-body">
          {tab !== 'special' && (
            <div className="option">
              <span>Nombre de manches</span>
              <div className="segmented">
                {ROUND_CHOICES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={rounds === value ? 'selected' : ''}
                    aria-pressed={rounds === value}
                    onClick={() => setRounds(value)}
                  >
                    {value}
                  </button>
                ))}
                {tab === 'custom' && (
                  <button
                    type="button"
                    className={rounds === ALL_ROUNDS ? 'selected' : ''}
                    aria-pressed={rounds === ALL_ROUNDS}
                    onClick={() => setRounds(ALL_ROUNDS)}
                  >
                    Tous
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="option">
            <span>Temps d'écoute</span>
            <div className="segmented">
              {DURATION_CHOICES.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={duration === value ? 'selected' : ''}
                  aria-pressed={duration === value}
                  onClick={() => setDuration(value)}
                >
                  {value} s
                </button>
              ))}
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
