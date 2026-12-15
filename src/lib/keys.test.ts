import { describe, expect, it } from 'vitest';
import { keyCommand, type KeyInput } from './keys';

const key = (k: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  key: k,
  repeat: false,
  fromControl: false,
  ...extra,
});

describe('keyCommand', () => {
  it('picks an answer with keys 1 to 4 while playing', () => {
    expect(keyCommand(key('1'), 'playing', 4)).toEqual({ type: 'pick', index: 0 });
    expect(keyCommand(key('4'), 'playing', 4)).toEqual({ type: 'pick', index: 3 });
    expect(keyCommand(key('5'), 'playing', 4)).toBeNull();
    expect(keyCommand(key('0'), 'playing', 4)).toBeNull();
    expect(keyCommand(key('4'), 'playing', 3)).toBeNull();
  });

  it('still picks when a tile has the focus', () => {
    expect(keyCommand(key('2', { fromControl: true }), 'playing', 4)).toEqual({
      type: 'pick',
      index: 1,
    });
  });

  it('ignores a key that is held down', () => {
    expect(keyCommand(key('1', { repeat: true }), 'playing', 4)).toBeNull();
    expect(keyCommand(key('Enter', { repeat: true }), 'reveal', 4)).toBeNull();
  });

  it('moves on with Enter and pauses with Space during the reveal', () => {
    expect(keyCommand(key('Enter'), 'reveal', 4)).toEqual({ type: 'next' });
    expect(keyCommand(key(' '), 'reveal', 4)).toEqual({ type: 'togglePause' });
  });

  it('leaves Enter and Space to the focused control', () => {
    expect(keyCommand(key('Enter', { fromControl: true }), 'reveal', 4)).toBeNull();
    expect(keyCommand(key(' ', { fromControl: true }), 'reveal', 4)).toBeNull();
  });

  it.each(['ready', 'loading', 'error'] as const)('does nothing in phase %s', (phase) => {
    expect(keyCommand(key('1'), phase, 4)).toBeNull();
    expect(keyCommand(key('Enter'), phase, 4)).toBeNull();
  });

  it('does not answer during the reveal nor skip while playing', () => {
    expect(keyCommand(key('1'), 'reveal', 4)).toBeNull();
    expect(keyCommand(key('Enter'), 'playing', 4)).toBeNull();
  });
});
