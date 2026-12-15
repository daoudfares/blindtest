import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_ROUNDS } from './game';
import {
  loadRecord,
  loadSettings,
  loadSfxMuted,
  saveRecord,
  saveSelection,
  saveSettings,
  saveSfxMuted,
} from './storage';
import type { Settings, Track } from './types';

function track(id: number): Track {
  return {
    id,
    title: `Titre ${id}`,
    artist: `Artiste ${id}`,
    album: '',
    cover: '',
    coverSmall: '',
    preview: 'x',
    link: '',
  };
}

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, String(value)),
    removeItem: (key: string) => void data.delete(key),
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('settings', () => {
  it('returns null when nothing was saved', () => {
    expect(loadSettings()).toBeNull();
  });

  it('restores a genre game', () => {
    const settings: Settings = {
      rounds: 15,
      duration: 30,
      source: { type: 'genre', genre: { id: 132, name: 'Pop', picture: 'p' } },
    };
    saveSettings(settings);
    expect(loadSettings()).toEqual(settings);
  });

  it('restores "every track" as ALL_ROUNDS', () => {
    saveSettings({ rounds: ALL_ROUNDS, duration: 20, source: { type: 'special' } });
    expect(loadSettings()?.rounds).toBe(ALL_ROUNDS);
  });

  it('rebuilds a personal list from the saved selection', () => {
    saveSelection([track(1), track(2)]);
    saveSettings({ rounds: 5, duration: 20, source: { type: 'custom', tracks: [track(1), track(2)] } });
    expect(localStorage.getItem('blindtest.settings')).not.toContain('Titre 1');
    expect(loadSettings()?.source).toEqual({ type: 'custom', tracks: [track(1), track(2)] });
  });

  it.each([
    'not json',
    '{"rounds":null,"duration":20,"source":{"type":"top"}}',
    '{"rounds":10,"duration":20,"source":{"type":"vinyl"}}',
    '{"rounds":10,"duration":20,"source":{"type":"genre"}}',
    '{"rounds":10,"duration":"20","source":{"type":"top"}}',
    '[]',
  ])('ignores unreadable settings: %s', (raw) => {
    localStorage.setItem('blindtest.settings', raw);
    expect(loadSettings()).toBeNull();
  });
});

describe('records', () => {
  it('keeps one score per key', () => {
    saveRecord('top|10|20', 640);
    saveRecord('special|52|20', 3000);
    expect(loadRecord('top|10|20')).toBe(640);
    expect(loadRecord('special|52|20')).toBe(3000);
    expect(loadRecord('genre:1|10|20')).toBeNull();
  });
});

describe('sound effects', () => {
  it('are on by default', () => {
    expect(loadSfxMuted()).toBe(false);
  });

  it('remembers muted sound effects', () => {
    saveSfxMuted(true);
    expect(loadSfxMuted()).toBe(true);
  });
});

describe('blocked storage', () => {
  it('survives a storage that throws', () => {
    vi.stubGlobal('localStorage', {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('full');
      },
    });
    expect(loadSettings()).toBeNull();
    expect(loadRecord('top|10|20')).toBeNull();
    expect(loadSfxMuted()).toBe(false);
    expect(() => {
      saveSettings({ rounds: 10, duration: 20, source: { type: 'top' } });
      saveRecord('k', 1);
      saveSfxMuted(true);
    }).not.toThrow();
  });
});
