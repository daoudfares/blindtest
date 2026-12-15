import { useEffect, useMemo, useRef, useState } from 'react';
import { useCountdown } from '../hooks/useCountdown';
import type { Player } from '../hooks/usePlayer';
import { fetchPreview, isExpiring } from '../lib/deezer';
import { buildChoices, settleRound } from '../lib/game';
import { keyCommand, type GamePhase } from '../lib/keys';
import { isAutoplayBlocked } from '../lib/playback';
import { currentStreak, outcomeOf } from '../lib/stats';
import type { GameResult, RoundResult, Settings, Track } from '../lib/types';
import { GameHud } from './GameHud';

/** Time the reveal stays on screen before the next round starts. */
export const ADVANCE_MS = 5000;

const RING_RADIUS = 94;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const CONTROLS = 'button, a, input, select, textarea, summary';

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
  player: Player;
  settings: Settings;
  /** Every track of the selection, used to build wrong QCM answers. */
  pool: Track[];
  rounds: Track[];
  onFinish(result: GameResult): void;
  onQuit(): void;
}

export function Game({ player, settings, pool, rounds, onFinish, onQuit }: Props) {
  const totalMs = settings.duration * 1000;

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<GamePhase>('loading');
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  // The result of the round on screen, once it is settled.
  const [settled, setSettled] = useState<RoundResult | null>(null);
  // The reveal waits instead of moving on by itself.
  const [paused, setPaused] = useState(false);
  const attempt = useRef(0);
  const urls = useRef(new Map<number, string>());

  const track = rounds[index];
  const isLast = index + 1 >= rounds.length;
  const choices = useMemo(() => buildChoices(track, pool), [track, pool]);

  const startRound = (target: number, renewLink = false) => {
    const id = ++attempt.current;
    setIndex(target);
    setPhase('loading');
    setSettled(null);
    setPaused(false);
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
      (reason) => {
        if (attempt.current !== id) return;
        // The browser wants a click before playing: show a button for it.
        setPhase(isAutoplayBlocked(reason) ? 'ready' : 'error');
      },
    );
  };

  // The first extract starts as soon as the game opens: the click on "Jouer"
  // unlocked the sound.
  useEffect(() => {
    startRound(0);
    return () => {
      attempt.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const settle = (picked: number | null, left: number) => {
    if (phase !== 'playing' && phase !== 'error') return;
    const result = settleRound(track, picked, left, totalMs);
    setSettled(result);
    setResults((list) => [...list, result]);
    setScore((value) => value + result.points);
    setPhase('reveal');
    // A focused tile or button would catch the next Enter or Space.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  const remaining = useCountdown(totalMs, phase === 'playing', index, () => settle(null, 0));

  const pick = (id: number) => {
    if (phase === 'playing') settle(id, remaining);
  };

  const next = () => {
    if (phase !== 'reveal') return;
    if (isLast) {
      onFinish({ score, rounds: results });
      return;
    }
    startRound(index + 1);
  };

  const advanceLeft = useCountdown(ADVANCE_MS, phase === 'reveal' && !paused, index, next);

  const quit = () => {
    if (window.confirm('Quitter la partie en cours ?')) onQuit();
  };

  // One keyboard listener for the whole game.
  const onKeyRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    onKeyRef.current = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const command = keyCommand(
        { key: event.key, repeat: event.repeat, fromControl: Boolean(target?.closest(CONTROLS)) },
        phase,
        choices.length,
      );
      if (!command) return;
      event.preventDefault();
      if (command.type === 'pick') pick(choices[command.index].id);
      else if (command.type === 'next') next();
      else setPaused((value) => !value);
    };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => onKeyRef.current(event);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const revealed = phase === 'reveal';
  const showTiles = phase === 'playing' || revealed;

  return (
    <div className={`game phase-${phase}`}>
      <GameHud
        outcomes={results.map(outcomeOf)}
        total={rounds.length}
        current={index}
        streak={currentStreak(results)}
        score={score}
        volume={player.volume}
        onVolume={player.setVolume}
        sfxMuted={player.sfxMuted}
        onSfxMuted={player.setSfxMuted}
        onQuit={quit}
      />

      <Stage
        track={track}
        revealed={revealed}
        spinning={phase === 'playing'}
        remaining={remaining}
        totalMs={totalMs}
      />

      {revealed && (
        <div className="answer" aria-live="polite">
          <strong>{track.title}</strong>
          <span>{track.artist}</span>
          {settled?.picked === null && <em className="timeout">Temps écoulé</em>}
        </div>
      )}

      {phase === 'ready' && (
        <div className="panel center">
          <p className="hint">Votre navigateur attend un clic pour lancer le son.</p>
          <button type="button" className="primary big" onClick={() => startRound(index)}>
            {results.length === 0 ? '▶ Démarrer' : '▶ Continuer'}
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

      {showTiles && (
        <div className="choices">
          {choices.map((choice, i) => {
            const state = !revealed
              ? ''
              : choice.id === track.id
                ? 'right'
                : choice.id === settled?.picked
                  ? 'wrong'
                  : 'muted';
            return (
              <button
                type="button"
                key={choice.id}
                className={`choice c${i + 1} ${state}`}
                aria-disabled={revealed || undefined}
                onClick={() => pick(choice.id)}
              >
                <kbd>{i + 1}</kbd>
                <span>
                  <strong>{choice.title}</strong>
                  <small>{choice.artist}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {revealed && (
        <div className="reveal-actions">
          <button
            type="button"
            className="primary big next"
            style={{ '--advance': String(advanceLeft / ADVANCE_MS) } as React.CSSProperties}
            onClick={next}
          >
            {isLast ? 'Voir le résultat' : 'Manche suivante'}
          </button>
          <button
            type="button"
            className="ghost big"
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? 'Reprendre' : 'Pause'}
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
