import { useCountUp } from '../hooks/useCountUp';
import type { Outcome } from '../lib/stats';

/** Above this many rounds, one continuous bar replaces the segments. */
export const SEGMENT_LIMIT = 20;

const SEGMENT_GLYPHS: Record<Outcome, string> = { right: '✓', wrong: '✕', none: '' };

const OUTCOME_LABELS: Record<Outcome, string> = {
  right: 'bonne réponse',
  wrong: 'mauvaise réponse',
  none: 'pas de réponse',
};

export interface GameHudProps {
  /** One per settled round. */
  outcomes: Outcome[];
  total: number;
  /** 0-based index of the round on screen. */
  current: number;
  streak: number;
  score: number;
  /** Points just won, shown flying to the score; null otherwise. */
  gain: number | null;
  volume: number;
  onVolume(value: number): void;
  sfxMuted: boolean;
  onSfxMuted(muted: boolean): void;
  onQuit(): void;
}

export function GameHud({
  outcomes,
  total,
  current,
  streak,
  score,
  gain,
  volume,
  onVolume,
  sfxMuted,
  onSfxMuted,
  onQuit,
}: GameHudProps) {
  const shown = useCountUp(score);
  return (
    <header className="hud">
      <div className="hud-progress">
        <Progress outcomes={outcomes} total={total} current={current} />
        <span className="hud-round">
          Manche <strong>{current + 1}</strong> / {total}
        </span>
      </div>

      {streak >= 2 && (
        <span key={streak} className="hud-streak" aria-label={`Série de ${streak} bonnes réponses`}>
          Série <strong>×{streak}</strong>
        </span>
      )}

      <span className="hud-score">
        <strong aria-hidden="true">{shown}</strong>
        <span className="sr-only">{score}</span> <span>pts</span>
        {gain !== null && (
          <span key={outcomes.length} className="hud-gain" aria-hidden="true">
            +{gain}
          </span>
        )}
      </span>

      <details className="hud-menu">
        <summary aria-label="Menu">☰</summary>
        <div className="hud-menu-panel">
          <label className="hud-volume">
            <span>Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => onVolume(Number(event.target.value))}
            />
          </label>
          <label className="hud-sfx">
            <input
              type="checkbox"
              checked={!sfxMuted}
              onChange={(event) => onSfxMuted(!event.target.checked)}
            />
            <span>Effets sonores</span>
          </label>
          <button type="button" className="ghost" onClick={onQuit}>
            Quitter la partie
          </button>
        </div>
      </details>
    </header>
  );
}

function Progress({ outcomes, total, current }: { outcomes: Outcome[]; total: number; current: number }) {
  if (total > SEGMENT_LIMIT) {
    return (
      <div
        className="progress-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={outcomes.length}
        aria-label="Progression"
      >
        <span style={{ width: `${(outcomes.length / total) * 100}%` }} />
      </div>
    );
  }
  return (
    <ol className="progress-segments" aria-label="Progression">
      {Array.from({ length: total }, (_, i) => {
        const outcome = outcomes[i];
        const state = outcome ?? (i === current ? 'current' : 'todo');
        return (
          <li
            key={i}
            className={`segment ${state}`}
            aria-label={`Manche ${i + 1} : ${outcome ? OUTCOME_LABELS[outcome] : i === current ? 'en cours' : 'à venir'}`}
          >
            {/* A glyph as well as the colour, for colour-blind players. */}
            {outcome ? SEGMENT_GLYPHS[outcome] : ''}
          </li>
        );
      })}
    </ol>
  );
}
