import { useEffect, useRef, useState, type FormEvent } from 'react';
import { fetchGenres, loadTracks, searchPlaylists } from '../lib/deezer';
import { ALL_ROUNDS } from '../lib/game';
import { SPECIAL_TRACKS } from '../lib/special';
import { loadSelection, saveSelection } from '../lib/storage';
import type { Genre, Mode, Playlist, Settings, Source, Track } from '../lib/types';
import { TrackPicker } from './TrackPicker';

const MODES: { id: Mode; title: string; text: string }[] = [
  {
    id: 'qcm',
    title: 'Solo · QCM',
    text: 'Quatre propositions. Plus vous répondez vite, plus ça rapporte.',
  },
  {
    id: 'saisie',
    title: 'Solo · Saisie libre',
    text: "Tapez le titre et l'artiste. Les fautes de frappe sont tolérées.",
  },
  {
    id: 'party',
    title: 'Soirée · Équipes',
    text: 'Un animateur lance la musique, les équipes crient la réponse.',
  },
];

const TABS: { id: Source['type']; label: string }[] = [
  { id: 'top', label: 'Top du moment' },
  { id: 'genre', label: 'Genres' },
  { id: 'playlist', label: 'Thème' },
  { id: 'custom', label: 'Mes titres' },
  { id: 'special', label: 'Liste spéciale' },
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
const MIN_TEAMS = 2;
const MAX_TEAMS = 6;

/** A QCM round needs the answer and three other tracks. */
function minimumTracks(mode: Mode): number {
  return mode === 'qcm' ? 4 : 1;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Erreur inattendue.';
}

interface Props {
  initial: Settings;
  onStart(settings: Settings, pool: Track[]): void;
}

export function Setup({ initial, onStart }: Props) {
  const [mode, setMode] = useState(initial.mode);
  const [teams, setTeams] = useState(initial.teams);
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
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null);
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

  const renameTeam = (index: number, name: string) =>
    setTeams(teams.map((team, i) => (i === index ? name : team)));

  const minimum = minimumTracks(mode);

  const start = async () => {
    const chosen: Source = tab === 'custom' ? { type: 'custom', tracks: selection } : source;
    const settings: Settings = {
      mode,
      teams: teams.map((team, i) => team.trim() || `Équipe ${i + 1}`),
      rounds,
      duration,
      source: chosen,
    };
    setStarting(true);
    setError(null);
    try {
      const pool = await loadTracks(chosen);
      if (pool.length < minimum) {
        throw new Error("Cette sélection contient trop peu d'extraits. Choisissez-en une autre.");
      }
      onStart(settings, pool);
    } catch (reason) {
      setError(messageOf(reason));
      setStarting(false);
    }
  };

  const sourceReady = tab === 'custom' ? selection.length >= minimum : source.type === tab;
  const missingSource =
    tab === 'genre'
      ? 'Choisissez un genre.'
      : tab === 'playlist'
        ? 'Cherchez un thème puis choisissez une playlist.'
        : minimum > 1
          ? `Ajoutez au moins ${minimum} titres pour le QCM.`
          : 'Ajoutez au moins un titre.';
  const selectedGenre = source.type === 'genre' ? source.genre.id : null;
  const selectedPlaylist = source.type === 'playlist' ? source.playlist.id : null;

  return (
    <div className="setup">
      <section className="card">
        <h2>1. Mode de jeu</h2>
        <div className="mode-grid">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mode ${mode === item.id ? 'selected' : ''}`}
              aria-pressed={mode === item.id}
              onClick={() => setMode(item.id)}
            >
              <strong>{item.title}</strong>
              <span>{item.text}</span>
            </button>
          ))}
        </div>

        {mode === 'party' && (
          <div className="teams">
            <h3>Équipes</h3>
            {teams.map((team, index) => (
              <div className="team-row" key={index}>
                <input
                  value={team}
                  maxLength={24}
                  placeholder={`Équipe ${index + 1}`}
                  aria-label={`Nom de l'équipe ${index + 1}`}
                  onChange={(event) => renameTeam(index, event.target.value)}
                />
                {teams.length > MIN_TEAMS && (
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Supprimer l'équipe ${index + 1}`}
                    onClick={() => setTeams(teams.filter((_, i) => i !== index))}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            {teams.length < MAX_TEAMS && (
              <button
                type="button"
                className="ghost"
                onClick={() => setTeams([...teams, `Équipe ${teams.length + 1}`])}
              >
                + Ajouter une équipe
              </button>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <h2>2. Musique</h2>
        <div className="tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? 'selected' : ''}
              onClick={() => selectTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'top' && <p className="hint">Les titres les plus écoutés en ce moment.</p>}

        {tab === 'genre' && (
          <div className="chips">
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
          <>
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
          </>
        )}

        {tab === 'custom' && <TrackPicker selection={selection} onChange={changeSelection} />}

        {tab === 'special' && (
          <p className="hint">
            {SPECIAL_TRACKS.length} titres, toujours les mêmes et toujours dans le même ordre.
          </p>
        )}
      </section>

      <section className="card">
        <h2>3. Réglages</h2>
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
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!sourceReady && !error && (
        <p className="hint center">{missingSource}</p>
      )}

      <button
        type="button"
        className="primary big"
        disabled={!sourceReady || starting}
        onClick={() => void start()}
      >
        {starting ? 'Préparation…' : 'Lancer le blind test'}
      </button>
    </div>
  );
}
