import { describe, expect, it } from 'vitest';
import { Board } from './board';
import { seededRng } from './random';
import {
  formatTime,
  GameSession,
  RANDOM_STAGE_NUMBER,
  RANDOM_STAGE_PLAYS,
  RESULT_DELAY_MS,
  TIME_LIMIT_MS,
} from './session';
import { STAGES } from './stages';

/** Stage 1 is a red cross on white; painting the cross white solves it in one play. */
function winStageOne(session: GameSession): void {
  session.selectColor('W');
  expect(session.play(3, 3)).toBe(true);
}

describe('stage data', () => {
  it('has 15 valid 10x10 stages with at least one play each', () => {
    expect(STAGES).toHaveLength(15);
    STAGES.forEach((stage, i) => {
      expect(stage.number).toBe(i + 1);
      expect(stage.plays).toBeGreaterThan(0);
      expect(stage.rows).toHaveLength(10);
      for (const row of stage.rows) expect(row).toMatch(/^[RYGBKW]{10}$/);
    });
  });
});

describe('GameSession', () => {
  it('starts puzzle mode on stage 1 with its play limit, 90 seconds and red selected', () => {
    const session = new GameSession('puzzle');
    expect(session.stageName).toBe('Stage 1');
    expect(session.playsLeft).toBe(1);
    expect(session.timeLeftMs).toBe(TIME_LIMIT_MS);
    expect(session.selectedColor).toBe('R');
    expect(session.state).toBe('running');
  });

  it('starts quick play on a random stage with 22 plays', () => {
    const session = new GameSession('quick', seededRng(3));
    expect(session.stageName).toBe('Random Stage');
    expect(session.playsLeft).toBe(RANDOM_STAGE_PLAYS);
  });

  it('does not use up a play when the tap changes nothing', () => {
    const session = new GameSession('puzzle');
    session.selectColor('R');
    expect(session.play(3, 3)).toBe(false); // already red
    expect(session.playsLeft).toBe(1);
  });

  it('wins when the board is one color, then continues to the next stage after the delay', () => {
    const session = new GameSession('puzzle');
    winStageOne(session);
    expect(session.state).toBe('won');
    expect(session.playsLeft).toBe(0); // winning on the last play is a win, not a loss

    expect(session.continue()).toBe(false); // too early
    session.tick(RESULT_DELAY_MS + 1);
    expect(session.continue()).toBe(true);
    expect(session.stageName).toBe('Stage 2');
    expect(session.playsLeft).toBe(2);
    expect(session.state).toBe('running');
  });

  it('loses when plays run out, and retrying keeps the same stage', () => {
    const session = new GameSession('puzzle');
    session.selectColor('G');
    expect(session.play(0, 0)).toBe(true); // paints a white corner green; not solved
    expect(session.state).toBe('lost');
    session.tick(RESULT_DELAY_MS + 1);
    session.continue();
    expect(session.stageName).toBe('Stage 1');
    expect(session.board.toRows()).toEqual(STAGES[0].rows);
  });

  it('loses when the timer runs out', () => {
    const session = new GameSession('puzzle');
    session.tick(TIME_LIMIT_MS - 1);
    expect(session.state).toBe('running');
    session.tick(1);
    expect(session.state).toBe('lost');
    expect(session.timeLeftMs).toBe(0);
  });

  it('ignores plays and color changes once the game is over', () => {
    const session = new GameSession('puzzle');
    winStageOne(session);
    session.selectColor('B');
    expect(session.selectedColor).toBe('W');
    expect(session.play(0, 0)).toBe(false);
  });

  it('resets the board, timer and color on retry', () => {
    const session = new GameSession('puzzle');
    session.selectColor('G');
    session.tick(10_000);
    session.startStage();
    expect(session.timeLeftMs).toBe(TIME_LIMIT_MS);
    expect(session.selectedColor).toBe('R');
  });

  it('goes to endless random stages after the last puzzle', () => {
    const session = new GameSession('puzzle', seededRng(9));
    session.stageNumber = STAGES.length;
    session.startStage();
    expect(session.stageName).toBe('Stage 15');
    // Swap in a board that one play solves, then make that play.
    session.board = Board.fromRows(
      Array.from({ length: 10 }, (_, y) => (y === 0 ? 'R' + 'W'.repeat(9) : 'W'.repeat(10))),
    );
    session.selectColor('W');
    expect(session.play(0, 0)).toBe(true);
    expect(session.state).toBe('won');
    expect(session.stageNumber).toBe(RANDOM_STAGE_NUMBER);
    session.tick(RESULT_DELAY_MS + 1);
    session.continue();
    expect(session.stageName).toBe('Random Stage');
    expect(session.playsLeft).toBe(RANDOM_STAGE_PLAYS);
  });
});

describe('formatTime', () => {
  it('matches the original "00.0" format', () => {
    expect(formatTime(90_000)).toBe('90.0');
    expect(formatTime(5_340)).toBe('05.3');
    expect(formatTime(0)).toBe('00.0');
    expect(formatTime(-50)).toBe('00.0');
  });
});
