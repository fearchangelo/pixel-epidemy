import { describe, expect, it } from 'vitest';
import { COLOR_NAMES, COLORS, isColor } from './colors';
import { randomInt, randomIntBetween, seededRng } from './random';

describe('seededRng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = seededRng(42);
    const b = seededRng(42);
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());
  });

  it('gives different sequences for different seeds', () => {
    const a = Array.from({ length: 10 }, seededRng(1));
    const b = Array.from({ length: 10 }, seededRng(2));
    expect(a).not.toEqual(b);
  });

  it('stays in [0, 1) and spreads roughly evenly', () => {
    const rng = seededRng(2011);
    const buckets = new Array<number>(10).fill(0);
    for (let i = 0; i < 10_000; i++) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      buckets[Math.floor(value * 10)]++;
    }
    for (const count of buckets) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });
});

describe('randomInt', () => {
  it('covers 0 to max - 1 and nothing else', () => {
    const rng = seededRng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(randomInt(rng, 6));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('maps the ends of the rng range to the ends of the integer range', () => {
    expect(randomInt(() => 0, 6)).toBe(0);
    expect(randomInt(() => 0.999999, 6)).toBe(5);
  });
});

describe('randomIntBetween', () => {
  it('includes min and excludes max', () => {
    expect(randomIntBetween(() => 0, 80, 120)).toBe(80);
    expect(randomIntBetween(() => 0.999999, 80, 120)).toBe(119);
    const rng = seededRng(9);
    for (let i = 0; i < 500; i++) {
      const value = randomIntBetween(rng, 3, 7);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThan(7);
    }
  });
});

describe('colors', () => {
  it('has six distinct colors in the original picker order', () => {
    expect(COLORS).toEqual(['R', 'Y', 'G', 'B', 'K', 'W']);
    expect(new Set(COLORS).size).toBe(6);
  });

  it('names every color', () => {
    for (const color of COLORS) expect(COLOR_NAMES[color]).toMatch(/^[A-Z][a-z]+$/);
    expect(Object.keys(COLOR_NAMES).sort()).toEqual([...COLORS].sort());
  });

  it('isColor accepts only the six letters', () => {
    for (const color of COLORS) expect(isColor(color)).toBe(true);
    for (const other of ['r', 'X', '', 'RR', ' ', '1']) expect(isColor(other), `"${other}"`).toBe(false);
  });
});
