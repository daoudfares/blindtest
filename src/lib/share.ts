import { MAX_POINTS_PER_ROUND } from './game';
import { SEPARATOR, formatSeconds } from './labels';
import { gameStats, outcomeOf, type Outcome } from './stats';
import type { GameResult } from './types';

const SQUARES: Record<Outcome, string> = { right: '🟩', wrong: '🟥', none: '⬛' };
const PER_LINE = 10;

/** Text copied by the share button. No address: the page is hidden. */
export function shareText(label: string, result: GameResult): string {
  const squares = result.rounds.map((round) => SQUARES[outcomeOf(round)]);
  const grid: string[] = [];
  for (let i = 0; i < squares.length; i += PER_LINE) {
    grid.push(squares.slice(i, i + PER_LINE).join(''));
  }
  if (grid.length === 0) grid.push('');
  const maximum = result.rounds.length * MAX_POINTS_PER_ROUND;
  grid[grid.length - 1] += `  ${result.score}/${maximum}`;

  const stats = gameStats(result.rounds);
  const footer = [`Série max ${stats.bestStreak}`];
  if (stats.averageMs !== null) footer.push(`${formatSeconds(stats.averageMs)} en moyenne`);

  return [`Blind Test${SEPARATOR}${label}`, ...grid, footer.join(SEPARATOR)].join('\n');
}
