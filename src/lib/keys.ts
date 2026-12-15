export type GamePhase = 'ready' | 'loading' | 'playing' | 'reveal' | 'error';

export type KeyCommand =
  | { type: 'pick'; index: number }
  | { type: 'next' }
  | { type: 'togglePause' };

export interface KeyInput {
  key: string;
  repeat: boolean;
  /** The event comes from a button, link, input or summary. */
  fromControl: boolean;
}

/** What a key does in the game, or null when the key is left alone. */
export function keyCommand(
  input: KeyInput,
  phase: GamePhase,
  choiceCount: number,
): KeyCommand | null {
  // A key held down must not answer the next round.
  if (input.repeat) return null;
  if (phase === 'playing') {
    const position = /^[1-9]$/.test(input.key) ? Number(input.key) : 0;
    return position >= 1 && position <= choiceCount ? { type: 'pick', index: position - 1 } : null;
  }
  // A focused control already acts on Enter and Space.
  if (phase === 'reveal' && !input.fromControl) {
    if (input.key === 'Enter') return { type: 'next' };
    if (input.key === ' ') return { type: 'togglePause' };
  }
  return null;
}
