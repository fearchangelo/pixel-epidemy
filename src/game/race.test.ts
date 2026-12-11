import { describe, expect, it } from 'vitest';
import { Board } from './board';
import {
  compareStandings,
  dailySeed,
  isDay,
  isValidName,
  largestRegion,
  normalizeRoomCode,
  randomName,
  randomRoomCode,
  replay,
  seededBoard,
  utcDay,
  type Move,
  type RaceStanding,
} from './race';
import { seededRng } from './random';
import { solve } from './solver';

describe('seededBoard', () => {
  it('builds the same board from the same seed', () => {
    expect(seededBoard(42, 12).toRows()).toEqual(seededBoard(42, 12).toRows());
  });

  it('builds different boards from different seeds', () => {
    expect(seededBoard(1, 12).toRows()).not.toEqual(seededBoard(2, 12).toRows());
  });
});

describe('replay', () => {
  const tiny = (moves: Move[], max = 10) => replay(7, 3, moves, max);

  it('accepts plays that change the board and reports a solve', () => {
    const board = seededBoard(7, 3);
    const plan = solve(board, 10)!;
    const result = tiny(plan);
    expect(result).toMatchObject({ valid: true, solved: true, plays: plan.length });
  });

  it('rejects a play that changes nothing', () => {
    const color = seededBoard(7, 3).colorAt(0, 0);
    expect(tiny([{ x: 0, y: 0, color }])).toMatchObject({ valid: false, plays: 0 });
  });

  it('rejects plays off the board, malformed plays and plays past the budget', () => {
    expect(tiny([{ x: 5, y: 0, color: 'R' }]).valid).toBe(false);
    expect(tiny([{ x: 0, y: 0, color: 'Q' } as unknown as Move]).valid).toBe(false);
    const board = seededBoard(7, 3);
    const other = board.colorAt(0, 0) === 'R' ? 'Y' : 'R';
    const back = board.colorAt(0, 0);
    expect(tiny([{ x: 0, y: 0, color: other }, { x: 0, y: 0, color: back }], 1)).toMatchObject({ valid: false, plays: 1 });
  });

  it('rejects plays after the board is solved', () => {
    const plan = solve(seededBoard(7, 3), 10)!;
    const result = tiny([...plan, { x: 0, y: 0, color: plan[0].color === 'R' ? 'Y' : 'R' }]);
    expect(result).toMatchObject({ valid: false, solved: true, plays: plan.length });
  });
});

describe('largestRegion', () => {
  it('counts the biggest connected same-color group', () => {
    expect(largestRegion(Board.fromRows(['RRY', 'RYY', 'BYY']))).toBe(5);
    expect(largestRegion(Board.fromRows(['RR', 'RR']))).toBe(4);
  });
});

describe('compareStandings', () => {
  const s = (id: string, solved: boolean, plays: number, finishedAt: number | null, largest = 0): RaceStanding => ({
    id,
    solved,
    plays,
    finishedAt,
    largest,
  });

  it('ranks solved players by plays, then finish time, then the unsolved by region size', () => {
    const ranked = [
      s('unsolved-small', false, 10, null, 40),
      s('solved-slow', true, 12, 900),
      s('unsolved-big', false, 20, 500, 90),
      s('solved-fast', true, 12, 800),
      s('solved-fewest', true, 11, 999),
    ].sort(compareStandings);
    expect(ranked.map((r) => r.id)).toEqual(['solved-fewest', 'solved-fast', 'solved-slow', 'unsolved-big', 'unsolved-small']);
  });
});

describe('daily helpers', () => {
  it('formats the UTC day and seeds it stably', () => {
    expect(utcDay(Date.UTC(2026, 11, 11, 23, 59))).toBe('2026-12-11');
    expect(dailySeed('2026-12-11')).toBe(dailySeed('2026-12-11'));
    expect(dailySeed('2026-12-11')).not.toBe(dailySeed('2026-12-12'));
  });

  it('validates day strings', () => {
    expect(isDay('2026-12-11')).toBe(true);
    expect(isDay('2026-13-45')).toBe(false);
    expect(isDay('yesterday')).toBe(false);
    expect(isDay(20261211)).toBe(false);
  });
});

describe('names and room codes', () => {
  it('only accepts names built from the word lists', () => {
    const rng = seededRng(3);
    for (let i = 0; i < 50; i++) expect(isValidName(randomName(rng))).toBe(true);
    expect(isValidName('Brisk')).toBe(false);
    expect(isValidName('Brisk Otter Extra')).toBe(false);
    expect(isValidName('<script> Otter')).toBe(false);
    expect(isValidName(5)).toBe(false);
  });

  it('makes vowel-free codes and normalizes typed ones', () => {
    const rng = seededRng(9);
    for (let i = 0; i < 50; i++) expect(randomRoomCode(rng)).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
    expect(normalizeRoomCode(' kqzt ')).toBe('KQZT');
    expect(normalizeRoomCode('KQZ')).toBeNull();
    expect(normalizeRoomCode('KAZT')).toBeNull();
    expect(normalizeRoomCode(null)).toBeNull();
  });
});
