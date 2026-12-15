import { useEffect, useMemo, useRef, useState } from 'react';
import { useCountdown } from '../hooks/useCountdown';
import { usePlayer } from '../hooks/usePlayer';
import { fetchPreview, isExpiring } from '../lib/deezer';
import { buildChoices, settleRound } from '../lib/game';
import type { GameResult, RoundResult, Settings, Track } from '../lib/types';

type Phase = 'ready' | 'loading' | 'playing' | 'reveal' | 'error';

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
  const totalMs = settings.duration * 1000;
  const player = usePlayer();

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  // The result of the round on screen, once it is settled.
  const [settled, setSettled] = useState<RoundResult | null>(null);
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
  const choices = useMemo(() => buildChoices(track, pool), [track, pool]);

  const startRound = (target: number, renewLink = false) => {
    const id = ++attempt.current;
    setIndex(target);
    setPhase('loading');
    setSettled(null);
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

  const settle = (picked: number | null, left: number) => {
    setSettled(settleRound(track, picked, left, totalMs));
    setPhase('reveal');
  };

  const remaining = useCountdown(totalMs, phase === 'playing', index, () => settle(null, 0));

  const pick = (id: number) => {
    if (phase !== 'playing') return;
    settle(id, remaining);
  };

  const gained = settled?.points ?? 0;
  const picked = settled?.picked ?? null;
  const liveScore = score + (phase === 'reveal' ? gained : 0);

  const next = () => {
    const result = settled ?? settleRound(track, null, 0, totalMs);
    const nextScore = score + result.points;
    const nextResults = [...results, result];
    if (isLast) {
      player.pause();
      onFinish({ score: nextScore, rounds: nextResults });
      return;
    }
    setScore(nextScore);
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
    if (phase !== 'playing') return;
    const onKey = (event: KeyboardEvent) => {
      const position = Number(event.key);
      if (position >= 1 && position <= choices.length) pickRef.current(choices[position - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, choices]);

  const revealed = phase === 'reveal';

  return (
    <div className="game">
      <div className="game-bar">
        <span className="round-count">
          Manche <strong>{index + 1}</strong> / {rounds.length}
        </span>
        <div className="scores">
          <span className="score">
            <strong>{liveScore}</strong>
            <span>pts</span>
          </span>
        </div>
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
          <p className="hint">{rounds.length} extraits à reconnaître. Montez le son !</p>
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
            <button type="button" className="ghost" onClick={() => settle(null, 0)}>
              Passer cette manche
            </button>
          </div>
        </div>
      )}

      {phase === 'playing' && (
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

      {revealed && (
        <div className="panel center">
          <div className="answer">
            <strong>{track.title}</strong>
            <span>{track.artist}</span>
          </div>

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

          <p className={`gain ${gained > 0 ? 'good' : 'bad'}`}>
            {gained > 0 ? `+${gained} points` : 'Aucun point'}
          </p>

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
