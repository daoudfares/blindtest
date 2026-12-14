import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useCountdown } from '../hooks/useCountdown';
import { usePlayer } from '../hooks/usePlayer';
import { fetchPreview, isExpiring } from '../lib/deezer';
import { buildChoices, qcmPoints, saisiePoints } from '../lib/game';
import { matchGuess, type Match } from '../lib/match';
import type { GameResult, RoundResult, Settings, Track } from '../lib/types';

type Phase = 'ready' | 'loading' | 'playing' | 'paused' | 'reveal' | 'error';

const NOTHING_FOUND: Match = { title: false, artist: false };
const RING_RADIUS = 94;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * A preview link that is still valid. Deezer links expire after 15 minutes,
 * so a saved selection or a long game needs new ones. Returns the link itself
 * when no request is needed, so playback can start inside the click handler.
 */
function freshUrl(
  cache: Map<number, string>,
  track: Track,
  force = false,
): string | Promise<string> {
  const known = cache.get(track.id) ?? track.preview;
  // The special list comes without links.
  if (!force && known && !isExpiring(known)) return known;
  return fetchPreview(track.id).then((url) => {
    cache.set(track.id, url);
    return url;
  });
}

interface Props {
  settings: Settings;
  /** Every track of the selection, used to build wrong QCM answers. */
  pool: Track[];
  rounds: Track[];
  onFinish(result: GameResult): void;
  onQuit(): void;
}

export function Game({ settings, pool, rounds, onFinish, onQuit }: Props) {
  const { mode } = settings;
  const isParty = mode === 'party';
  const players = useMemo(() => (isParty ? settings.teams : ['Vous']), [isParty, settings.teams]);
  const totalMs = settings.duration * 1000;
  const player = usePlayer();

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [totals, setTotals] = useState(() => players.map(() => 0));
  const [results, setResults] = useState<RoundResult[]>([]);
  // Solo: what the player found this round, the QCM answer clicked, the points earned.
  const [found, setFound] = useState<Match>(NOTHING_FOUND);
  const [picked, setPicked] = useState<number | null>(null);
  const [gained, setGained] = useState(0);
  // Party: what the host grants to each team this round.
  const [awards, setAwards] = useState<Match[]>(() => players.map(() => NOTHING_FOUND));
  const attempt = useRef(0);
  const urls = useRef(new Map<number, string>());
  // False until the first extract has a valid link.
  const [prepared, setPrepared] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => freshUrl(urls.current, rounds[0]))
      .catch(() => undefined) // a failure shows up when the round starts
      .then(() => {
        if (!cancelled) setPrepared(true);
      });
    return () => {
      cancelled = true;
    };
  }, [rounds]);

  const track = rounds[index];
  const isLast = index + 1 >= rounds.length;
  const choices = useMemo(
    () => (mode === 'qcm' ? buildChoices(track, pool) : []),
    [mode, track, pool],
  );

  const startRound = (target: number, renewLink = false) => {
    const id = ++attempt.current;
    setIndex(target);
    setPhase('loading');
    setFound(NOTHING_FOUND);
    setPicked(null);
    setGained(0);
    setAwards(players.map(() => NOTHING_FOUND));
    const url = freshUrl(urls.current, rounds[target], renewLink);
    const started =
      typeof url === 'string' ? player.play(url) : url.then((fresh) => player.play(fresh));
    started.then(
      () => {
        if (attempt.current !== id) return;
        setPhase('playing');
        // Get the next link ready while this round is played.
        const upcoming = rounds[target + 1];
        if (upcoming) {
          Promise.resolve()
            .then(() => freshUrl(urls.current, upcoming))
            .catch(() => undefined);
        }
      },
      () => {
        if (attempt.current === id) setPhase('error');
      },
    );
  };

  const revealSolo = (result: Match, points: number) => {
    setFound(result);
    setGained(points);
    setPhase('reveal');
  };

  const timeUp = () => {
    if (mode === 'saisie') {
      revealSolo(found, saisiePoints(found.title, found.artist, 0, totalMs));
    } else {
      setPhase('reveal');
    }
  };

  const remaining = useCountdown(totalMs, phase === 'playing', index, timeUp);

  const pick = (id: number) => {
    if (phase !== 'playing') return;
    const correct = id === track.id;
    setPicked(id);
    revealSolo({ title: correct, artist: correct }, qcmPoints(correct, remaining, totalMs));
  };

  /** Returns true when the guess found something new. */
  const guess = (text: string): boolean => {
    const match = matchGuess(text, track);
    const next = { title: found.title || match.title, artist: found.artist || match.artist };
    const progressed = next.title !== found.title || next.artist !== found.artist;
    if (next.title && next.artist) {
      revealSolo(next, saisiePoints(true, true, remaining, totalMs));
    } else {
      setFound(next);
    }
    return progressed;
  };

  const giveUp = () => revealSolo(found, saisiePoints(found.title, found.artist, 0, totalMs));

  const pause = () => {
    player.pause();
    setPhase('paused');
  };

  const resume = () => {
    player.resume();
    setPhase('playing');
  };

  const revealParty = () => {
    player.resume();
    setPhase('reveal');
  };

  const toggleAward = (team: number, part: keyof Match) =>
    setAwards(awards.map((award, i) => (i === team ? { ...award, [part]: !award[part] } : award)));

  const roundPoints = isParty
    ? awards.map((award) => Number(award.title) + Number(award.artist))
    : [gained];
  const liveTotals = totals.map((total, i) => total + (phase === 'reveal' ? roundPoints[i] : 0));

  const next = () => {
    const result: RoundResult = {
      track,
      points: roundPoints,
      titleFound: isParty ? awards.some((award) => award.title) : found.title,
      artistFound: isParty ? awards.some((award) => award.artist) : found.artist,
    };
    const nextTotals = totals.map((total, i) => total + roundPoints[i]);
    const nextResults = [...results, result];
    if (isLast) {
      player.pause();
      onFinish({ players, totals: nextTotals, rounds: nextResults });
      return;
    }
    setTotals(nextTotals);
    setResults(nextResults);
    startRound(index + 1);
  };

  const quit = () => {
    if (phase === 'ready' || window.confirm('Quitter la partie en cours ?')) onQuit();
  };

  // QCM shortcuts: keys 1 to 4.
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  });
  useEffect(() => {
    if (mode !== 'qcm' || phase !== 'playing') return;
    const onKey = (event: KeyboardEvent) => {
      const position = Number(event.key);
      if (position >= 1 && position <= choices.length) pickRef.current(choices[position - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, phase, choices]);

  const revealed = phase === 'reveal';
  const listening = phase === 'playing' || phase === 'paused';

  return (
    <div className="game">
      <div className="game-bar">
        <span className="round-count">
          Manche <strong>{index + 1}</strong> / {rounds.length}
        </span>
        <ul className="scores">
          {players.map((name, i) => (
            <li key={i}>
              {isParty && <span>{name}</span>}
              <strong>{liveTotals[i]}</strong>
              {!isParty && <span>pts</span>}
            </li>
          ))}
        </ul>
        <label className="volume">
          <span>Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={player.volume}
            onChange={(event) => player.setVolume(Number(event.target.value))}
          />
        </label>
        <button type="button" className="ghost" onClick={quit}>
          Quitter
        </button>
      </div>

      <Stage
        track={track}
        revealed={revealed}
        spinning={phase === 'playing'}
        remaining={remaining}
        totalMs={totalMs}
      />

      {phase === 'ready' && (
        <div className="panel center">
          <p className="hint">
            {isParty
              ? 'Montez le son, les équipes sont prêtes ?'
              : `${rounds.length} extraits à reconnaître. Montez le son !`}
          </p>
          <button
            type="button"
            className="primary big"
            disabled={!prepared}
            onClick={() => startRound(0)}
          >
            {prepared ? '▶ Démarrer' : 'Préparation…'}
          </button>
        </div>
      )}

      {phase === 'loading' && <p className="panel center hint">Chargement de l'extrait…</p>}

      {phase === 'error' && (
        <div className="panel center">
          <p className="error" role="alert">
            Impossible de lire cet extrait.
          </p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => startRound(index, true)}>
              Réessayer
            </button>
            <button type="button" className="ghost" onClick={() => setPhase('reveal')}>
              Passer cette manche
            </button>
          </div>
        </div>
      )}

      {listening && mode === 'qcm' && (
        <div className="panel choices">
          {choices.map((choice, i) => (
            <button type="button" key={choice.id} className="choice" onClick={() => pick(choice.id)}>
              <kbd>{i + 1}</kbd>
              <span>
                <strong>{choice.title}</strong>
                <small>{choice.artist}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      {listening && mode === 'saisie' && (
        <div className="panel center">
          <FoundBadges found={found} />
          <GuessInput onGuess={guess} />
          <button type="button" className="ghost" onClick={giveUp}>
            Je passe
          </button>
        </div>
      )}

      {listening && isParty && (
        <div className="panel center">
          <p className="hint">
            {phase === 'paused' ? 'En pause : écoutez la réponse.' : 'Qui reconnaît ce titre ?'}
          </p>
          <div className="actions">
            {phase === 'playing' ? (
              <button type="button" className="ghost big" onClick={pause}>
                ⏸ Pause
              </button>
            ) : (
              <button type="button" className="ghost big" onClick={resume}>
                ▶ Reprendre
              </button>
            )}
            <button type="button" className="primary big" onClick={revealParty}>
              Révéler la réponse
            </button>
          </div>
        </div>
      )}

      {revealed && (
        <div className="panel center">
          <div className="answer">
            <strong>{track.title}</strong>
            <span>{track.artist}</span>
          </div>

          {mode === 'qcm' && (
            <div className="choices">
              {choices.map((choice) => {
                const state =
                  choice.id === track.id ? 'right' : choice.id === picked ? 'wrong' : 'muted';
                return (
                  <div key={choice.id} className={`choice ${state}`}>
                    <span>
                      <strong>{choice.title}</strong>
                      <small>{choice.artist}</small>
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {mode === 'saisie' && <FoundBadges found={found} />}

          {!isParty && (
            <p className={`gain ${gained > 0 ? 'good' : 'bad'}`}>
              {gained > 0 ? `+${gained} points` : 'Aucun point'}
            </p>
          )}

          {isParty && (
            <table className="awards">
              <tbody>
                {players.map((name, i) => (
                  <tr key={i}>
                    <th scope="row">{name}</th>
                    <td>
                      <button
                        type="button"
                        className={`chip ${awards[i].title ? 'selected' : ''}`}
                        aria-pressed={awards[i].title}
                        onClick={() => toggleAward(i, 'title')}
                      >
                        Titre +1
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`chip ${awards[i].artist ? 'selected' : ''}`}
                        aria-pressed={awards[i].artist}
                        onClick={() => toggleAward(i, 'artist')}
                      >
                        Artiste +1
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <button type="button" className="primary big" autoFocus onClick={next}>
            {isLast ? 'Voir le résultat' : 'Manche suivante'}
          </button>
        </div>
      )}
    </div>
  );
}

interface StageProps {
  track: Track;
  revealed: boolean;
  spinning: boolean;
  remaining: number;
  totalMs: number;
}

function Stage({ track, revealed, spinning, remaining, totalMs }: StageProps) {
  const ratio = remaining / totalMs;
  return (
    <div className="stage">
      <svg className={`ring ${ratio < 0.25 ? 'low' : ''}`} viewBox="0 0 200 200" aria-hidden="true">
        <circle className="ring-track" cx="100" cy="100" r={RING_RADIUS} />
        <circle
          className="ring-progress"
          cx="100"
          cy="100"
          r={RING_RADIUS}
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - ratio)}
        />
      </svg>
      {revealed && track.cover ? (
        <img className="cover" src={track.cover} alt={`Pochette de ${track.album}`} />
      ) : (
        <div className={`vinyl ${spinning ? 'spin' : ''}`}>
          <span className="seconds" aria-label="Secondes restantes">
            {revealed ? '♪' : Math.ceil(remaining / 1000)}
          </span>
        </div>
      )}
    </div>
  );
}

function FoundBadges({ found }: { found: Match }) {
  return (
    <div className="badges">
      <span className={`badge ${found.title ? 'good' : ''}`}>{found.title ? '✓' : '?'} Titre</span>
      <span className={`badge ${found.artist ? 'good' : ''}`}>
        {found.artist ? '✓' : '?'} Artiste
      </span>
    </div>
  );
}

function GuessInput({ onGuess }: { onGuess(text: string): boolean }) {
  const [text, setText] = useState('');
  const [missed, setMissed] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    if (onGuess(value)) {
      setMissed(null);
    } else {
      setMissed(value);
      setShaking(true);
    }
    setText('');
  };

  return (
    <form className="guess" onSubmit={submit}>
      <div className={`search ${shaking ? 'shake' : ''}`} onAnimationEnd={() => setShaking(false)}>
        <input
          value={text}
          autoFocus
          autoComplete="off"
          placeholder="Titre ou artiste…"
          aria-label="Votre réponse"
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit">Valider</button>
      </div>
      <p className="hint" aria-live="polite">
        {missed ? `« ${missed} » : ce n'est pas ça.` : 'Entrée pour valider.'}
      </p>
    </form>
  );
}
