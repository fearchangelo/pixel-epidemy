import { describe, expect, it } from 'vitest';
import { Board } from './board';
import { seededRng } from './random';
import type { Color } from './colors';
import { greedyPlays, SearchBudgetExceeded, solve } from './solver';
import { STAGES } from './stages';

describe('solver', () => {
  it('finds the one-play solution to stage 1 and reports it as a valid play', () => {
    const board = Board.fromRows(STAGES[0].rows);
    const plan = solve(board, 1);
    expect(plan).toHaveLength(1);
    const [play] = plan!;
    board.paint(play.x, play.y, play.color);
    expect(board.isSolved()).toBe(true);
  });

  it('greedy play solves stage 1 in one play and random boards within the 22-play budget', () => {
    expect(greedyPlays(Board.fromRows(STAGES[0].rows))).toBe(1);
    for (let seed = 0; seed < 20; seed++) {
      const plays = greedyPlays(Board.random(seededRng(seed)));
      expect(plays).toBeGreaterThan(0);
      expect(plays).toBeLessThanOrEqual(22);
    }
  });

  it('returns null when the budget is too small', () => {
    expect(solve(Board.fromRows(['RGB', 'RGB', 'RGB']), 1)).toBeNull();
  });

  it('every stage is solvable within its play budget', () => {
    // Fewest plays per stage. Most stages need exactly their budget; a few have a spare play.
    const optimal = [
      1, 2, 3, 4, 4, 4, 3, 3, 4, 5, 5, 6, 3, 4, 3, // 1–15, from the 2011 game
      3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 8, 9, 9, // 16–30
    ];
    expect(optimal).toHaveLength(STAGES.length);
    STAGES.forEach((stage, i) => {
      const plan = solve(Board.fromRows(stage.rows), stage.plays);
      expect(plan, `${stage.name} is not solvable in ${stage.plays} plays`).not.toBeNull();
      expect(plan!.length, `${stage.name} optimal play count`).toBe(optimal[i]);
      expect(plan!.length).toBeLessThanOrEqual(stage.plays);
    });
  }, 60_000);
});

describe('solver details', () => {
  /** Replays a plan on a real board, the way the game would apply it. */
  function replay(rows: readonly string[], plan: ReadonlyArray<{ x: number; y: number; color: Color }>): Board {
    const board = Board.fromRows(rows);
    for (const play of plan) expect(board.paint(play.x, play.y, play.color), 'every play changes something').toBeGreaterThan(0);
    return board;
  }

  it('needs no plays for a board that is already one color', () => {
    const board = Board.fromRows(['GG', 'GG']);
    expect(solve(board, 0)).toEqual([]);
    expect(greedyPlays(board)).toBe(0);
  });

  it('finds the shortest solution, not just any solution', () => {
    // Three stripes: recoloring the middle one to either side then needs one more play.
    const rows = ['RGB', 'RGB', 'RGB'];
    expect(solve(Board.fromRows(rows), 1)).toBeNull();
    const plan = solve(Board.fromRows(rows), 10)!;
    expect(plan).toHaveLength(2);
    expect(replay(rows, plan).isSolved()).toBe(true);
  });

  it('does not change the board it is given', () => {
    const board = Board.fromRows(['RGB', 'BGR']);
    solve(board, 5);
    greedyPlays(board);
    expect(board.toRows()).toEqual(['RGB', 'BGR']);
  });

  it('returns plans that really solve the first ten stages when replayed', () => {
    for (const stage of STAGES.slice(0, 10)) {
      const plan = solve(Board.fromRows(stage.rows), stage.plays)!;
      expect(replay(stage.rows, plan).isSolved(), stage.name).toBe(true);
    }
  });

  it('gives up with SearchBudgetExceeded when the node budget runs out', () => {
    const board = Board.random(seededRng(1));
    expect(() => solve(board, 22, { maxNodes: 50 })).toThrow(SearchBudgetExceeded);
  });

  it('greedyPlays stops at its cap and is never better than the optimum', () => {
    const board = Board.random(seededRng(4));
    expect(greedyPlays(board, 3)).toBe(3);
    for (const stage of STAGES.slice(0, 10)) {
      const best = solve(Board.fromRows(stage.rows), stage.plays)!.length;
      expect(greedyPlays(Board.fromRows(stage.rows)), stage.name).toBeGreaterThanOrEqual(best);
    }
  });
});
