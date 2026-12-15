import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCountdown } from '../hooks/useCountdown';
import type { Player } from '../hooks/usePlayer';
import { fetchPreview, isExpiring } from '../lib/deezer';
import { buildChoices, settleRound } from '../lib/game';
import { keyCommand, type GamePhase } from '../lib/keys';
import { isAutoplayBlocked } from '../lib/playback';
import { currentStreak, outcomeOf, type Outcome } from '../lib/stats';
import type { SfxName } from '../lib/sfx';
import type { GameResult, RoundResult, Settings, Track } from '../lib/types';
import { GameHud } from './GameHud';
import { Stage } from './Stage';
import { Wave } from './Wave';

/** Time the reveal stays on screen before the next round starts. */
export const ADVANCE_MS = 5000;

const CONTROLS = 'button, a, input, select, textarea, summary';

const SOUNDS: Record<Outcome, SfxName> = { right: 'right', wrong: 'wrong', none: 'timeout' };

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
  // The attempt already settled, and the one already moved on from: a click,
  // a key and a timer can land in the same moment, before React re-renders.
  const settledAttempt = useRef(-1);
  const advancedAttempt = useRef(-1);
  const urls = useRef(new Map<number, string>());
  // A hidden tab holds the reveal: nobody is watching.
  const [hidden, setHidden] = useState(() => document.hidden);

  const track = rounds[index];
  const isLast = index + 1 >= rounds.length;
  const choices = useMemo(() => buildChoices(track, pool), [track, pool]);

  const startRound = (target: number, renewLink = false) => {
    const id = ++attempt.current;
    setIndex(target);
    setPhase('loading');
    setSettled(null);
    setPaused(false);
    // Load the cover now, hidden, so the reveal shows it at once.
    if (rounds[target].cover) new Image().src = rounds[target].cover;
    const url = freshUrl(urls.current, rounds[target], renewLink);
    const started =
      typeof url === 'string'
        ? player.play(url)
        : url.then((fresh) =>
            // The game may have moved on, or closed, while the link loaded.
            attempt.current === id ? player.play(fresh) : undefined,
          );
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
    if (settledAttempt.current === attempt.current) return;
    settledAttempt.current = attempt.current;
    const result = settleRound(track, picked, left, totalMs);
    setSettled(result);
    setResults((list) => [...list, result]);
    setScore((value) => value + result.points);
    setPhase('reveal');
    // A round skipped after a playback error gets no sound.
    if (phase === 'playing') player.sfx(SOUNDS[outcomeOf(result)]);
    // A focused tile or button would catch the next Enter or Space.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  const remaining = useCountdown(totalMs, phase === 'playing', index, () => settle(null, 0));

  const pick = (id: number) => {
    if (phase === 'playing') settle(id, remaining);
  };

  const next = () => {
    if (phase !== 'reveal') return;
    if (advancedAttempt.current === attempt.current) return;
    advancedAttempt.current = attempt.current;
    if (isLast) {
      player.sfx('finish');
      onFinish({ score, rounds: results });
      return;
    }
    startRound(index + 1);
  };

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const advanceLeft = useCountdown(
    ADVANCE_MS,
    phase === 'reveal' && !paused && !hidden,
    index,
    next,
  );

  /** A button clicked with the mouse lets go of the focus, so Enter keeps moving on. */
  const releaseFocus = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (event.detail > 0) event.currentTarget.blur();
  };

  const quit = () => {
    if (window.confirm('Quitter la partie en cours ?')) onQuit();
  };

  // One keyboard listener for the whole game.
  const onKeyRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  // Before paint: a key pressed as soon as a round shows must see that round.
  useLayoutEffect(() => {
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
  const outcome = settled ? outcomeOf(settled) : null;

  return (
    <div className={`game phase-${phase}`}>
      {revealed && track.cover && (
        <div
          key={track.id}
          className="ambiance"
          style={{ backgroundImage: `url("${track.cover}")` }}
          aria-hidden="true"
        />
      )}

      <GameHud
        outcomes={results.map(outcomeOf)}
        total={rounds.length}
        current={index}
        streak={currentStreak(results)}
        score={score}
        gain={revealed && settled && settled.points > 0 ? settled.points : null}
        volume={player.volume}
        onVolume={player.setVolume}
        sfxMuted={player.sfxMuted}
        onSfxMuted={player.setSfxMuted}
        onQuit={quit}
      />

      <section className={`stage-area ${outcome ? `is-${outcome}` : ''}`}>
        <Stage
          track={track}
          revealed={revealed}
          spinning={phase === 'playing'}
          remaining={remaining}
          totalMs={totalMs}
        />
        {revealed ? (
          <div className="answer" aria-live="polite">
            {outcome === 'none' && <em className="verdict timeout">Temps écoulé</em>}
            {outcome === 'right' && <em className="verdict right">Bien joué !</em>}
            {outcome === 'wrong' && <em className="verdict wrong">Raté…</em>}
            <strong>{track.title}</strong>
            <span>{track.artist}</span>
          </div>
        ) : (
          <Wave getAnalyser={player.getAnalyser} active={phase === 'playing'} />
        )}
      </section>

      {phase === 'ready' && (
        <div className="panel center">
          <p className="hint">Votre navigateur attend un clic pour lancer le son.</p>
          <button
            type="button"
            className="primary big"
            onClick={() => {
              // A new gesture: unlock again before playing.
              player.unlock();
              startRound(index);
            }}
          >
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
                onClick={(event) => {
                  if (revealed) releaseFocus(event);
                  else pick(choice.id);
                }}
              >
                <kbd aria-hidden={revealed && state !== 'muted'}>{i + 1}</kbd>
                {state === 'right' && (
                  <span className="mark" aria-label="Bonne réponse">
                    ✓
                  </span>
                )}
                {state === 'wrong' && (
                  <span className="mark" aria-label="Votre réponse, fausse">
                    ✕
                  </span>
                )}
                <span className="choice-text">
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
            className={`primary big next ${paused ? 'paused' : ''}`}
            style={{ '--advance': String(advanceLeft / ADVANCE_MS) } as React.CSSProperties}
            onClick={next}
          >
            {isLast ? 'Voir le résultat' : 'Manche suivante'}
          </button>
          <button
            type="button"
            className="ghost big"
            aria-pressed={paused}
            onClick={(event) => {
              releaseFocus(event);
              setPaused((value) => !value);
            }}
          >
            {paused ? '▶ Reprendre' : '❚❚ Pause'}
          </button>
        </div>
      )}
    </div>
  );
}
