import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { searchTracks } from '../lib/deezer';
import type { Track } from '../lib/types';

interface Props {
  selection: Track[];
  onChange(selection: Track[]): void;
}

const NO_CHANGE: ReadonlySet<number> = new Set();

/** Search Deezer for tracks and build a personal list. */
export function TrackPicker({ selection, onChange }: Props) {
  const [query, setQuery] = useState('');
  // Search results shown in the floating list. null: the list is closed.
  const [results, setResults] = useState<Track[] | null>(null);
  // Tracks whose box was flipped since the list opened. Nothing is applied
  // to the selection before the player confirms.
  const [flipped, setFlipped] = useState(NO_CHANGE);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const chosen = new Set(selection.map((track) => track.id));
  const isChecked = (track: Track) => chosen.has(track.id) !== flipped.has(track.id);
  const checkedCount = results ? results.filter(isChecked).length : 0;

  const search = async (event: FormEvent) => {
    event.preventDefault();
    const wanted = query.trim();
    if (!wanted) return;
    const id = ++searchId.current;
    setSearching(true);
    setError(null);
    try {
      const found = await searchTracks(wanted);
      if (id !== searchId.current) return;
      setFlipped(NO_CHANGE);
      setResults(found);
    } catch (reason) {
      if (id === searchId.current) {
        setError(reason instanceof Error ? reason.message : 'Erreur inattendue.');
      }
    } finally {
      if (id === searchId.current) setSearching(false);
    }
  };

  const flip = (id: number) => {
    const next = new Set(flipped);
    if (!next.delete(id)) next.add(id);
    setFlipped(next);
  };

  const close = () => {
    setResults(null);
    setFlipped(NO_CHANGE);
    inputRef.current?.focus();
  };

  const confirm = () => {
    const kept = selection.filter((track) => !flipped.has(track.id));
    const added = (results ?? []).filter((track) => flipped.has(track.id) && !chosen.has(track.id));
    onChange([...kept, ...added]);
    setQuery('');
    close();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && results) close();
  };

  const remove = (id: number) => onChange(selection.filter((track) => track.id !== id));

  const clear = () => {
    if (window.confirm('Effacer toute votre sélection ?')) onChange([]);
  };

  return (
    <div className="picker">
      <div className="picker-search" onKeyDown={onKeyDown}>
        <form className="search" onSubmit={search}>
          <input
            ref={inputRef}
            value={query}
            placeholder="Un titre, un artiste…"
            aria-label="Rechercher un titre"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="submit" disabled={searching || !query.trim()}>
            {searching ? 'Recherche…' : 'Chercher'}
          </button>
        </form>

        {results && (
          <div className="popover" role="dialog" aria-label="Résultats de la recherche">
            {results.length === 0 ? (
              <p className="hint">Aucun titre trouvé.</p>
            ) : (
              <ul className="recap scroll">
                {results.map((track) => (
                  <li key={track.id}>
                    <label className="pick-row">
                      <input
                        type="checkbox"
                        checked={isChecked(track)}
                        onChange={() => flip(track.id)}
                      />
                      <Cover track={track} />
                      <TrackText track={track} />
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <div className="popover-foot">
              <span className="hint">
                {checkedCount} titre{checkedCount > 1 ? 's' : ''} coché{checkedCount > 1 ? 's' : ''}
              </span>
              <button type="button" className="ghost small" onClick={close}>
                Annuler
              </button>
              <button type="button" className="primary small" onClick={confirm}>
                Valider
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="picker-head">
        <h3>
          Ma sélection : {selection.length} titre{selection.length > 1 ? 's' : ''}
        </h3>
        {selection.length > 0 && (
          <button type="button" className="ghost small" onClick={clear}>
            Tout effacer
          </button>
        )}
      </div>
      {selection.length === 0 ? (
        <p className="hint">Cherchez des titres puis ajoutez-les ici. La liste est conservée.</p>
      ) : (
        <ol className="recap scroll" aria-label="Ma sélection">
          {selection.map((track) => (
            <li key={track.id}>
              <Cover track={track} />
              <TrackText track={track} />
              <button
                type="button"
                className="ghost small"
                aria-label={`Retirer ${track.title}`}
                onClick={() => remove(track.id)}
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Cover({ track }: { track: Track }) {
  return track.coverSmall ? (
    <img src={track.coverSmall} alt="" loading="lazy" />
  ) : (
    <span className="no-cover" />
  );
}

function TrackText({ track }: { track: Track }) {
  return (
    <div className="recap-text">
      <strong>{track.title}</strong>
      <span>{track.artist}</span>
    </div>
  );
}
