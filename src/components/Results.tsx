import { useEffect, useRef, useState } from 'react';
import { useCountUp } from '../hooks/useCountUp';
import { MAX_POINTS_PER_ROUND } from '../lib/game';
import { formatSeconds } from '../lib/labels';
import { compareRecord } from '../lib/records';
import { shareText } from '../lib/share';
import { gameStats, outcomeOf, type Outcome } from '../lib/stats';
import type { GameResult } from '../lib/types';

const COPIED_MS = 2000;

const MARKS: Record<Outcome, { icon: string; label: string }> = {
  right: { icon: '✓', label: 'Bonne réponse' },
  wrong: { icon: '✕', label: 'Mauvaise réponse' },
  none: { icon: '–', label: 'Pas de réponse' },
};

function verdict(ratio: number): string {
  if (ratio >= 0.8) return 'Oreille absolue !';
  if (ratio >= 0.5) return 'Belle performance !';
  if (ratio >= 0.2) return 'Pas mal, mais il reste de la marge.';
  return 'On révise ses classiques ?';
}

interface Props {
  result: GameResult;
  /** Name of the source, for the shared text. */
  label: string;
  /** Best score before this game for the same source and settings. */
  previousRecord: number | null;
  onReplay(): void;
  onNew(): void;
}

export function Results({ result, label, previousRecord, onReplay, onNew }: Props) {
  const maximum = result.rounds.length * MAX_POINTS_PER_ROUND;
  const stats = gameStats(result.rounds);
  const record = compareRecord(previousRecord, result.score);
  const shown = useCountUp(result.score, 1200, 0);
  const text = shareText(label, result);

  const [copied, setCopied] = useState(false);
  // The text to copy by hand when the clipboard refuses.
  const [manual, setManual] = useState(false);
  const manualRef = useRef<HTMLTextAreaElement>(null);
  const copiedTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  useEffect(() => {
    if (manual) manualRef.current?.select();
  }, [manual]);

  const share = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('No clipboard');
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      setManual(true);
    }
  };

  return (
    <div className="results">
      <section className="card center results-head">
        <h2>{verdict(result.score / maximum)}</h2>
        <p className="final-score">
          <strong aria-hidden="true">{shown}</strong>
          <span className="sr-only">{result.score}</span> / {maximum} points
        </p>
        {record.isNew && <p className="record new">🏆 Nouveau record !</p>}
        {!record.isNew && previousRecord !== null && (
          <p className="record">Record à battre : {previousRecord}</p>
        )}

        <dl className="stats">
          <div>
            <dt>Bonnes réponses</dt>
            <dd>
              {stats.correct} / {result.rounds.length}
            </dd>
          </div>
          <div>
            <dt>Temps moyen</dt>
            <dd>{stats.averageMs === null ? '—' : formatSeconds(stats.averageMs)}</dd>
          </div>
          <div>
            <dt>Meilleure série</dt>
            <dd>{stats.bestStreak}</dd>
          </div>
          <div>
            <dt>Réponse la plus rapide</dt>
            <dd>
              {stats.fastest?.answerMs == null ? (
                '—'
              ) : (
                <>
                  {formatSeconds(stats.fastest.answerMs)}
                  <small>{stats.fastest.track.title}</small>
                </>
              )}
            </dd>
          </div>
        </dl>

        <div className="actions">
          <button type="button" className="primary big" onClick={onReplay}>
            Rejouer
          </button>
          <button type="button" className="big" onClick={() => void share()}>
            {copied ? 'Copié !' : 'Partager'}
          </button>
          <button type="button" className="ghost big" onClick={onNew}>
            Changer les réglages
          </button>
        </div>
        {manual && (
          <label className="share-manual">
            <span className="hint">Copiez ce texte :</span>
            <textarea ref={manualRef} readOnly value={text} rows={text.split('\n').length} />
          </label>
        )}
      </section>

      <section className="card">
        <h2>Les titres de la partie</h2>
        <ol className="recap">
          {result.rounds.map((round, i) => {
            const outcome = outcomeOf(round);
            return (
              <li key={i} className={`recap-${outcome}`}>
                <span className="recap-mark" aria-label={MARKS[outcome].label} title={MARKS[outcome].label}>
                  {MARKS[outcome].icon}
                </span>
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
                <span className="recap-side">
                  <span className={`recap-points ${round.points > 0 ? 'good' : ''}`}>
                    {round.points > 0 ? `+${round.points}` : '0'}
                  </span>
                  {round.answerMs !== null && (
                    <span className="recap-time">{formatSeconds(round.answerMs)}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
