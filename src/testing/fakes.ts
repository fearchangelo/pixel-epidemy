/** Test doubles shared by the render and screen tests. Not part of the game bundle. */
import { vi, type Mock } from 'vitest';
import type { Navigator } from '../screens/screen';
import type { Progress } from '../game/storage';

export interface DrawnText {
  text: string;
  /** Where the text landed in view coordinates (translate() included). */
  x: number;
  y: number;
}

export interface FakeCanvas {
  ctx: CanvasRenderingContext2D;
  /** Every fillText call since the last clear(), in order. */
  texts: DrawnText[];
  clear(): void;
  /** Was this text (or a match for this pattern) drawn since the last clear()? */
  drew(what: string | RegExp): boolean;
  /** save() calls not yet matched by a restore(); should be 0 after any draw. */
  openSaves(): number;
}

function fontSize(font: unknown): number {
  const match = /(\d+(?:\.\d+)?)px/.exec(String(font));
  return match ? Number(match[1]) : 10;
}

/**
 * A stand-in for CanvasRenderingContext2D that needs no DOM. Drawing calls do nothing,
 * except that text is recorded, save/restore/translate are tracked, and measureText
 * reports half the font size per character so wrapping and centering are predictable.
 */
export function fakeCanvas(): FakeCanvas {
  const texts: DrawnText[] = [];
  const props: Record<string | symbol, unknown> = { font: '10px sans-serif', globalAlpha: 1, lineWidth: 1 };
  let origin = { x: 0, y: 0 };
  const stack: Array<{ origin: { x: number; y: number }; font: unknown }> = [];
  const gradient = { addColorStop: () => undefined };
  const noop = (): undefined => undefined;

  const methods: Record<string | symbol, (...args: never[]) => unknown> = {
    save: () => void stack.push({ origin: { ...origin }, font: props.font }),
    restore: () => {
      const saved = stack.pop();
      if (!saved) throw new Error('restore() without a matching save()');
      origin = saved.origin;
      props.font = saved.font;
    },
    translate: (x: number, y: number) => {
      origin = { x: origin.x + x, y: origin.y + y };
    },
    fillText: (text: string, x: number, y: number) => void texts.push({ text, x: origin.x + x, y: origin.y + y }),
    measureText: (text: string) => ({ width: text.length * fontSize(props.font) * 0.5 }),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };

  const ctx = new Proxy(props, {
    get(target, key) {
      if (key in methods) return methods[key];
      if (key in target) return target[key];
      return noop;
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    texts,
    clear: () => void (texts.length = 0),
    drew: (what) => texts.some(({ text }) => (typeof what === 'string' ? text === what : what.test(text))),
    openSaves: () => stack.length,
  };
}

export type FakeNavigator = { [K in keyof Navigator]: Mock<Navigator[K]> };

export function fakeNavigator(): FakeNavigator {
  return { showMenu: vi.fn(), showStageSelect: vi.fn(), startGame: vi.fn(), showTutorial: vi.fn(), showRaceMenu: vi.fn(), startRace: vi.fn() };
}

const PROGRESS_KEY = 'pixel-epidemy.progress';

/** Installs an in-memory localStorage, optionally holding saved progress. */
export function installFakeStorage(progress?: Partial<Progress>): Map<string, string> {
  const map = new Map<string, string>();
  if (progress) map.set(PROGRESS_KEY, JSON.stringify(progress));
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

export function removeFakeStorage(): void {
  Reflect.deleteProperty(globalThis, 'localStorage');
}

/** The progress currently saved in a fake storage, or null if nothing was saved. */
export function savedProgress(map: Map<string, string>): Progress | null {
  const raw = map.get(PROGRESS_KEY);
  return raw ? (JSON.parse(raw) as Progress) : null;
}
