import { MAX_POINTS_PER_ROUND } from '../lib/game';
import type { GameResult } from '../lib/types';

function verdict(ratio: number): string {
  if (ratio >= 0.8) return 'Oreille absolue !';
  if (ratio >= 0.5) return 'Belle performance !';
  if (ratio >= 0.2) return 'Pas mal, mais il reste de la marge.';
  return 'On révise ses classiques ?';
}

interface Props {
  result: GameResult;
  onReplay(): void;
  onNew(): void;
}

export function Results({ result, onReplay, onNew }: Props) {
  const maximum = result.rounds.length * MAX_POINTS_PER_ROUND;
  const correct = result.rounds.filter((round) => round.points > 0).length;

  return (
    <div className="results">
      <section className="card center">
        <h2>{verdict(result.score / maximum)}</h2>
        <p className="final-score">
          <strong>{result.score}</strong> / {maximum} points
        </p>
        <p className="hint">
          {`${correct} bonne${correct > 1 ? 's' : ''} réponse${correct > 1 ? 's' : ''} sur ${result.rounds.length}`}
        </p>
        <div className="actions">
          <button type="button" className="primary big" autoFocus onClick={onReplay}>
            Rejouer
          </button>
          <button type="button" className="ghost big" onClick={onNew}>
            Changer les réglages
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Les titres de la partie</h2>
        <ol className="recap">
          {result.rounds.map((round, i) => (
            <li key={i}>
              {round.track.coverSmall ? (
                <img src={round.track.coverSmall} alt="" loading="lazy" />
              ) : (
                <span className="no-cover" />
              )}
              <div className="recap-text">
                <a href={round.track.link} target="_blank" rel="noreferrer">
                  {round.track.title}
                </a>
                <span>{round.track.artist}</span>
              </div>
              <span className={`recap-points ${round.points > 0 ? 'good' : ''}`}>
                {round.points > 0 ? `+${round.points}` : '—'}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
