import { describe, expect, it } from 'vitest';
import { isAutoplayBlocked } from './playback';

describe('isAutoplayBlocked', () => {
  it('recognises a refused autoplay', () => {
    expect(isAutoplayBlocked(new DOMException('no gesture', 'NotAllowedError'))).toBe(true);
    expect(isAutoplayBlocked({ name: 'NotAllowedError' })).toBe(true);
  });

  it('treats anything else as a real failure', () => {
    expect(isAutoplayBlocked(new DOMException('gone', 'NotSupportedError'))).toBe(false);
    expect(isAutoplayBlocked(new Error('network'))).toBe(false);
    expect(isAutoplayBlocked(undefined)).toBe(false);
  });
});
