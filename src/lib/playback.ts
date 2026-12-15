function errorName(reason: unknown): unknown {
  return typeof reason === 'object' && reason !== null ? (reason as { name?: unknown }).name : null;
}

/**
 * True when a failed playback on the analysed element should be retried on
 * the plain one: the media itself failed, not the browser policy, and no newer
 * extract took its place in the meantime.
 */
export function canFallBack(reason: unknown, superseded: boolean): boolean {
  const name = errorName(reason);
  return !superseded && name !== 'NotAllowedError' && name !== 'AbortError';
}

/** True when the browser refused to start playback without a user gesture. */
export function isAutoplayBlocked(reason: unknown): boolean {
  return errorName(reason) === 'NotAllowedError';
}
