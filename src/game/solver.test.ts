import { describe, expect, it } from 'vitest';
import { Board } from './board';
import { seededRng } from './random';
import { greedyPlays, solve } from './solver';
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
