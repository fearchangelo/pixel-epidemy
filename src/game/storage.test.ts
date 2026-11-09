import { afterEach, describe, expect, it } from 'vitest';
import { loadProgress, saveProgress, updateProgress } from './storage';

/** Minimal in-memory localStorage for Node. */
function installFakeStorage(): Map<string, string> {
  const map = new Map<string, string>();
  const fake = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: () => null,
    get length() {
      return map.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: fake, configurable: true });
  return map;
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'localStorage');
});

describe('progress storage', () => {
  it('returns defaults when there is no storage at all', () => {
    expect(loadProgress()).toEqual({ furthestStage: 1, quickBest: null, symbols: false });
    expect(() => saveProgress({ furthestStage: 3, quickBest: 9, symbols: true })).not.toThrow();
  });

  it('round-trips progress', () => {
    installFakeStorage();
    saveProgress({ furthestStage: 7, quickBest: 12, symbols: true });
    expect(loadProgress()).toEqual({ furthestStage: 7, quickBest: 12, symbols: true });
  });

  it('ignores corrupt or nonsensical saved data', () => {
    const map = installFakeStorage();
    map.set('pixel-epidemy.progress', '{not json');
    expect(loadProgress()).toEqual({ furthestStage: 1, quickBest: null, symbols: false });
    map.set('pixel-epidemy.progress', JSON.stringify({ furthestStage: -4, quickBest: 'lots', symbols: 'yes' }));
    expect(loadProgress()).toEqual({ furthestStage: 1, quickBest: null, symbols: false });
  });

  it('updateProgress applies a change and saves it', () => {
    installFakeStorage();
    updateProgress((p) => ({ ...p, furthestStage: 4 }));
    expect(updateProgress((p) => ({ ...p, quickBest: 10 }))).toEqual({ furthestStage: 4, quickBest: 10, symbols: false });
    expect(loadProgress().furthestStage).toBe(4);
  });
});
