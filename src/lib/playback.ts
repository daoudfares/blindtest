/** True when the browser refused to start playback without a user gesture. */
export function isAutoplayBlocked(reason: unknown): boolean {
  return (
    typeof reason === 'object' &&
    reason !== null &&
    (reason as { name?: unknown }).name === 'NotAllowedError'
  );
}
