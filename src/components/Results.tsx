import { maxPointsPerRound } from '../lib/game';
import type { GameResult, Settings } from '../lib/types';

function verdict(ratio: number): string {
  if (ratio >= 0.8) return 'Oreille absolue !';
  if (ratio >= 0.5) return 'Belle performance !';
  if (ratio >= 0.2) return 'Pas mal, mais il reste de la marge.';
  return 'On révise ses classiques ?';
}

interface Props {
  result: GameResult;
  settings: Settings;
  onReplay(): void;
  onNew(): void;
}

export function Results({ result, settings, onReplay, onNew }: Props) {
  const isParty = settings.mode === 'party';
  const ranking = result.players
    .map((name, i) => ({ name, score: result.totals[i] }))
    .sort((a, b) => b.score - a.score);
  const best = ranking[0].score;
  const winners = ranking.filter((entry) => entry.score === best);
  const maximum = result.rounds.length * maxPointsPerRound(settings.mode);
  const titles = result.rounds.filter((round) => round.titleFound).length;
  const artists = result.rounds.filter((round) => round.artistFound).length;

  return (
    <div className="results">
      <section className="card center">
        {isParty ? (
          <>
            <h2>
              {best === 0
                ? 'Personne ne marque…'
                : winners.length > 1
                  ? `Égalité : ${winners.map((winner) => winner.name).join(' et ')}`
                  : `🏆 ${winners[0].name} gagne !`}
            </h2>
            <ol className="ranking">
              {ranking.map((entry, i) => (
                <li key={i} className={entry.score === best && best > 0 ? 'winner' : ''}>
                  <span>{entry.name}</span>
                  <strong>
                    {entry.score} pt{entry.score > 1 ? 's' : ''}
                  </strong>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <h2>{verdict(best / maximum)}</h2>
            <p className="final-score">
              <strong>{best}</strong> / {maximum} points
            </p>
            <p className="hint">
              {settings.mode === 'qcm'
                ? `${titles} bonne${titles > 1 ? 's' : ''} réponse${titles > 1 ? 's' : ''} sur ${result.rounds.length}`
                : `${titles} titre${titles > 1 ? 's' : ''} et ${artists} artiste${artists > 1 ? 's' : ''} trouvés sur ${result.rounds.length}`}
            </p>
          </>
        )}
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
          {result.rounds.map((round, i) => {
            const scorers = result.players.filter((_, player) => round.points[player] > 0);
            return (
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
                <span className={`recap-points ${scorers.length > 0 ? 'good' : ''}`}>
                  {isParty
                    ? scorers.join(', ') || '—'
                    : round.points[0] > 0
                      ? `+${round.points[0]}`
                      : '—'}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
