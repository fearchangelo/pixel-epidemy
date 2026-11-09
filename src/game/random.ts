/** A source of random numbers in [0, 1), like Math.random. Injectable for tests. */
export type Rng = () => number;

/** Random integer in [0, max). */
export function randomInt(rng: Rng, max: number): number {
  return Math.floor(rng() * max);
}

/** Random integer in [min, max). */
export function randomIntBetween(rng: Rng, min: number, max: number): number {
  return randomInt(rng, max - min) + min;
}

/** Small deterministic generator (mulberry32), handy for tests and reproducible boards. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
