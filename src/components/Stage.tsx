import { qcmPoints } from '../lib/game';
import type { Track } from '../lib/types';

const RING_RADIUS = 94;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export interface StageProps {
  track: Track;
  revealed: boolean;
  spinning: boolean;
  remaining: number;
  totalMs: number;
}

/** The record with the time ring, turned over to the cover at the reveal. */
export function Stage({ track, revealed, spinning, remaining, totalMs }: StageProps) {
  const ratio = Math.max(0, Math.min(1, remaining / totalMs));
  const low = !revealed && ratio < 0.25;
  return (
    <div className={`stage ${revealed ? 'revealed' : ''}`}>
      <svg className={`ring ${low ? 'low' : ''}`} viewBox="0 0 200 200" aria-hidden="true">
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
          {revealed ? (
            <span className="vinyl-note" aria-hidden="true">
              ♪
            </span>
          ) : (
            <span className="vinyl-label">
              <span className="at-stake" aria-hidden="true">
                +{qcmPoints(true, remaining, totalMs)}
              </span>
              <span className="seconds">{Math.ceil(remaining / 1000)} s</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
