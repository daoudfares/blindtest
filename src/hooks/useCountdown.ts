import { useEffect, useRef, useState } from 'react';

const TICK_MS = 100;

/**
 * Counts down from `totalMs` while `running` is true, and keeps its value
 * while paused. Changing `resetKey` starts again from `totalMs`.
 * Returns the remaining time in milliseconds.
 */
export function useCountdown(
  totalMs: number,
  running: boolean,
  resetKey: unknown,
  onEnd: () => void,
): number {
  const [remaining, setRemaining] = useState(totalMs);
  const remainingRef = useRef(totalMs);
  const onEndRef = useRef(onEnd);

  useEffect(() => {
    onEndRef.current = onEnd;
  });

  useEffect(() => {
    remainingRef.current = totalMs;
    setRemaining(totalMs);
  }, [resetKey, totalMs]);

  useEffect(() => {
    if (!running) return;
    const startedAt = performance.now();
    const base = remainingRef.current;
    const id = window.setInterval(() => {
      const left = Math.max(0, base - (performance.now() - startedAt));
      remainingRef.current = left;
      setRemaining(left);
      if (left <= 0) {
        window.clearInterval(id);
        onEndRef.current();
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running, resetKey]);

  return remaining;
}
