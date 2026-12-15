import { describe, expect, it } from 'vitest';
import { canFallBack, isAutoplayBlocked } from './playback';

describe('canFallBack', () => {
  it('falls back when the media cannot be read across origins', () => {
    expect(canFallBack(new DOMException('cors', 'NotSupportedError'), false)).toBe(true);
  });

  it('keeps the analysed element when a newer extract interrupted this one', () => {
    expect(canFallBack(new DOMException('interrupted', 'AbortError'), false)).toBe(false);
    expect(canFallBack(new DOMException('cors', 'NotSupportedError'), true)).toBe(false);
  });

  it('never falls back on a refused autoplay', () => {
    expect(canFallBack(new DOMException('no gesture', 'NotAllowedError'), false)).toBe(false);
  });
});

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
