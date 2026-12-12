import { describe, expect, it } from 'vitest';
import { Board } from './board';
import { seededRng } from './random';
import {
  formatTime,
  GameSession,
  QUICK_BOARD_SIZE,
  QUICK_KIT,
  QUICK_PLAYS,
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
  it('has 30 valid square stages with at least one play each', () => {
    expect(STAGES).toHaveLength(30);
    STAGES.forEach((stage, i) => {
      expect(stage.number).toBe(i + 1);
      expect(stage.plays).toBeGreaterThan(0);
      const size = stage.rows.length;
      expect(size).toBeGreaterThanOrEqual(10);
      expect(size).toBeLessThanOrEqual(14);
      for (const row of stage.rows) expect(row).toMatch(new RegExp(`^[RYGBKW]{${size}}$`));
      if (i < 15) expect(size).toBe(10); // the 2011 stages are all 10x10
    });
  });
});

describe('GameSession', () => {
  it('starts puzzle mode on stage 1 with its play limit, no clock, no par and red selected', () => {
    const session = new GameSession('puzzle');
    expect(session.stageName).toBe('Stage 1');
    expect(session.playsLeft).toBe(1);
    expect(session.timed).toBe(false);
    expect(session.par).toBeNull();
    expect(session.selectedColor).toBe('R');
    expect(session.state).toBe('running');
  });

  it('starts quick play on a timed 16x16 board with 30 plays, a kit, and a par within budget', () => {
    const session = new GameSession('quick', seededRng(3));
    expect(session.stageName).toBe('Random Stage');
    expect(session.board.width).toBe(QUICK_BOARD_SIZE);
    expect(session.playsLeft).toBe(QUICK_PLAYS);
    expect(session.timed).toBe(true);
    expect(session.timeLeftMs).toBe(TIME_LIMIT_MS);
    expect(session.hasPowerUps).toBe(true);
    expect(session.inventory).toEqual(QUICK_KIT);
    expect(session.par).toBeGreaterThan(0);
    expect(session.par).toBeLessThanOrEqual(QUICK_PLAYS);
  });

  it("puzzle mode's endless stages stay classic: 10x10, 22 plays, no power-ups", () => {
    const session = new GameSession('puzzle', seededRng(1), RANDOM_STAGE_NUMBER);
    expect(session.board.width).toBe(10);
    expect(session.playsLeft).toBe(RANDOM_STAGE_PLAYS);
    expect(session.hasPowerUps).toBe(false);
    session.arm('bomb');
    expect(session.armed).toBeNull();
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
    expect(session.playsUsed).toBe(1);
    expect(session.stageName).toBe('Stage 1'); // still shows the stage just beaten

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

  it('loses a random stage when the timer runs out', () => {
    const session = new GameSession('quick', seededRng(2));
    session.tick(TIME_LIMIT_MS - 1);
    expect(session.state).toBe('running');
    session.tick(1);
    expect(session.state).toBe('lost');
    expect(session.timeLeftMs).toBe(0);
  });

  it('never times out a hand-made puzzle stage', () => {
    const session = new GameSession('puzzle');
    session.tick(TIME_LIMIT_MS * 3);
    expect(session.state).toBe('running');
    expect(session.timeLeftMs).toBe(TIME_LIMIT_MS);
  });

  it('undoes exactly one play, restoring board and counters, and keeps playing', () => {
    const session = new GameSession('puzzle', Math.random, 2); // stage 2 has 2 plays
    expect(session.canUndo).toBe(false);
    expect(session.undo()).toBe(false);
    const before = session.board.toRows();
    expect(session.board.colorAt(0, 0)).toBe('G');
    session.selectColor('K');
    session.play(0, 0);
    session.selectColor('W');
    session.play(0, 0);
    expect(session.playsLeft).toBe(0);
    expect(session.state).toBe('lost');
    expect(session.canUndo).toBe(false); // game over: no undo

    const fresh = new GameSession('puzzle', Math.random, 2);
    fresh.selectColor('K');
    fresh.play(0, 0);
    expect(fresh.canUndo).toBe(true);
    expect(fresh.undo()).toBe(true);
    expect(fresh.board.toRows()).toEqual(before);
    expect(fresh.playsLeft).toBe(2);
    expect(fresh.playsUsed).toBe(0);
    expect(fresh.canUndo).toBe(false); // one step only
    expect(fresh.board.tileAt(0, 0).previous).toBe('K'); // fades back rather than snapping
  });

  it('does not store an undo for a wasted tap', () => {
    const session = new GameSession('puzzle');
    session.selectColor('R');
    session.play(3, 3); // already red
    expect(session.canUndo).toBe(false);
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
    expect(session.stageName).toBe(STAGES[STAGES.length - 1].name);
    // Swap in a board that one play solves, then make that play.
    session.board = Board.fromRows(
      Array.from({ length: 10 }, (_, y) => (y === 0 ? 'R' + 'W'.repeat(9) : 'W'.repeat(10))),
    );
    session.selectColor('W');
    expect(session.play(0, 0)).toBe(true);
    expect(session.state).toBe('won');
    expect(session.stageNumber).toBe(STAGES.length);
    session.tick(RESULT_DELAY_MS + 1);
    session.continue();
    expect(session.stageNumber).toBe(RANDOM_STAGE_NUMBER);
    expect(session.stageName).toBe('Random Stage');
    expect(session.isRandomStage).toBe(true);
    expect(session.playsLeft).toBe(RANDOM_STAGE_PLAYS);
  });

  it('can start puzzle mode at a saved stage, clamped to the valid range', () => {
    expect(new GameSession('puzzle', Math.random, 7).stageName).toBe('Stage 7');
    expect(new GameSession('puzzle', Math.random, 0).stageName).toBe('Stage 1');
    expect(new GameSession('puzzle', seededRng(1), 99).stageName).toBe('Random Stage');
  });

  it('counts plays used and resets the count on restart', () => {
    const session = new GameSession('quick', seededRng(5));
    session.selectColor(session.board.colorAt(0, 0) === 'R' ? 'B' : 'R');
    session.play(0, 0);
    expect(session.playsUsed).toBe(1);
    session.startStage();
    expect(session.playsUsed).toBe(0);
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

describe('power-ups', () => {
  function quick(): GameSession {
    return new GameSession('quick', seededRng(7));
  }

  it('arms and disarms, and only with stock', () => {
    const s = quick();
    s.arm('bomb');
    expect(s.armed).toBe('bomb');
    s.arm('bomb');
    expect(s.armed).toBeNull();
    s.arm('swap');
    expect(s.armed).toBe('swap');
    s.arm('bomb'); // switching
    expect(s.armed).toBe('bomb');
    s.inventory.bomb = 0;
    s.armed = null;
    s.arm('bomb');
    expect(s.armed).toBeNull();
  });

  it('bomb paints the blast, costs a play and an item, then disarms', () => {
    const s = quick();
    s.selectColor('W');
    s.arm('bomb');
    expect(s.affectedTiles(5, 5)).toHaveLength(13);
    expect(s.affectedTiles(0, 0)).toHaveLength(6); // clipped at the corner
    expect(s.play(5, 5)).toBe(true);
    for (let y = 4; y <= 6; y++) for (let x = 4; x <= 6; x++) expect(s.board.colorAt(x, y)).toBe('W');
    for (const [x, y] of [[3, 5], [7, 5], [5, 3], [5, 7]]) expect(s.board.colorAt(x, y)).toBe('W');
    expect(s.inventory.bomb).toBe(QUICK_KIT.bomb - 1);
    expect(s.armed).toBeNull();
    expect(s.playsLeft).toBe(QUICK_PLAYS - 1);
    expect(s.playsUsed).toBe(1);
  });

  it('swap recolors every tile of the tapped color board-wide', () => {
    const s = quick();
    const from = s.board.colorAt(3, 3);
    const to = from === 'K' ? 'W' : 'K';
    const count = s.board.tilesOfColor(from).length;
    s.selectColor(to);
    s.arm('swap');
    expect(s.affectedTiles(3, 3)).toHaveLength(count);
    expect(s.play(3, 3)).toBe(true);
    expect(s.board.tilesOfColor(from)).toHaveLength(0);
    expect(s.inventory.swap).toBe(0);
    expect(s.playsLeft).toBe(QUICK_PLAYS - 1);
  });

  it('a wasted armed tap keeps the item, the play and the armed state', () => {
    const s = quick();
    const color = s.board.colorAt(2, 2);
    s.selectColor(color);
    s.arm('swap');
    expect(s.wouldChange(2, 2)).toBe(false);
    expect(s.play(2, 2)).toBe(false);
    expect(s.inventory.swap).toBe(1);
    expect(s.armed).toBe('swap');
    expect(s.playsLeft).toBe(QUICK_PLAYS);
  });

  it('undo gives the item back', () => {
    const s = quick();
    s.selectColor(s.board.colorAt(8, 8) === 'R' ? 'B' : 'R');
    s.arm('bomb');
    s.play(8, 8);
    expect(s.inventory.bomb).toBe(1);
    expect(s.undo()).toBe(true);
    expect(s.inventory.bomb).toBe(2);
    expect(s.armed).toBeNull();
  });
});

describe('GameSession details', () => {
  it('names hand-made stages and the random stage', () => {
    expect(new GameSession('puzzle').stageName).toBe(STAGES[0].name);
    expect(new GameSession('puzzle', seededRng(1), RANDOM_STAGE_NUMBER).stageName).toBe('Random Stage');
    expect(new GameSession('quick', seededRng(1)).stageName).toBe('Random Stage');
  });

  it('ignores the start stage in quick play', () => {
    const session = new GameSession('quick', seededRng(1), 3);
    expect(session.stageNumber).toBe(RANDOM_STAGE_NUMBER);
    expect(session.isRandomStage).toBe(true);
  });

  it('rejects plays off the board without spending anything', () => {
    const session = new GameSession('puzzle');
    session.selectColor('G');
    expect(session.play(-1, 0)).toBe(false);
    expect(session.play(0, 10)).toBe(false);
    expect(session.playsLeft).toBe(STAGES[0].plays);
    expect(session.canUndo).toBe(false);
  });

  it('counts a solving last play as a win, not a loss', () => {
    const session = new GameSession('puzzle');
    expect(session.playsLeft).toBe(1);
    winStageOne(session);
    expect(session.playsLeft).toBe(0);
    expect(session.state).toBe('won');
  });

  it('cannot continue while running, or before the result delay has fully passed', () => {
    const session = new GameSession('puzzle');
    expect(session.continue()).toBe(false);
    winStageOne(session);
    session.tick(RESULT_DELAY_MS);
    expect(session.canContinue).toBe(false);
    expect(session.continue()).toBe(false);
    session.tick(1);
    expect(session.canContinue).toBe(true);
  });

  it('stops the clock once the game is over', () => {
    const session = new GameSession('quick', seededRng(7));
    session.tick(1000);
    session.board = Board.fromRows(['RR', 'RB']);
    session.play(1, 1);
    expect(session.state).toBe('won');
    session.tick(60_000);
    expect(session.timeLeftMs).toBe(TIME_LIMIT_MS - 1000);
  });

  it('cannot be undone once the game is over', () => {
    const session = new GameSession('puzzle');
    winStageOne(session);
    expect(session.canUndo).toBe(false);
    expect(session.undo()).toBe(false);
    expect(session.state).toBe('won');
  });

  it('starts every restart with a fresh round, so views can reset', () => {
    const session = new GameSession('puzzle');
    const first = session.round;
    session.startStage();
    expect(session.round).toBe(first + 1);
    winStageOne(session);
    session.tick(RESULT_DELAY_MS + 1);
    session.continue();
    expect(session.round).toBe(first + 2);
  });

  it('gives a new random board on every retry of a random stage', () => {
    const session = new GameSession('quick', seededRng(7));
    const first = session.board.toRows();
    session.startStage();
    expect(session.board.toRows()).not.toEqual(first);
    expect(session.inventory).toEqual(QUICK_KIT);
    expect(session.playsLeft).toBe(QUICK_PLAYS);
  });

  it('affectedTiles and wouldChange follow the armed power-up', () => {
    const session = new GameSession('quick', seededRng(7));
    session.board = Board.fromRows(['RRB', 'BBB', 'RBG']);
    expect(session.affectedTiles(0, 0).sort()).toEqual([[0, 0], [1, 0]]);
    expect(session.wouldChange(0, 0)).toBe(false); // red on red
    expect(session.wouldChange(2, 2)).toBe(true);

    session.arm('swap');
    expect(session.affectedTiles(0, 0).sort()).toEqual([[0, 0], [0, 2], [1, 0]]);
    expect(session.wouldChange(0, 0)).toBe(false);

    session.arm('bomb');
    expect(session.affectedTiles(0, 0)).toHaveLength(6);
    expect(session.wouldChange(0, 0)).toBe(true); // the blast reaches blue tiles

    expect(session.affectedTiles(5, 5)).toEqual([]);
    expect(session.wouldChange(5, 5)).toBe(false);
  });

  it('cannot arm anything in puzzle mode or after the game ends', () => {
    const puzzle = new GameSession('puzzle');
    puzzle.arm('bomb');
    expect(puzzle.armed).toBeNull();

    const quick = new GameSession('quick', seededRng(7));
    quick.tick(TIME_LIMIT_MS);
    quick.arm('swap');
    expect(quick.armed).toBeNull();
  });

  it('runs out of bombs after using the whole kit', () => {
    const session = new GameSession('quick', seededRng(7));
    session.board = Board.fromRows(Array.from({ length: 8 }, () => 'RRRRRRRR'));
    session.selectColor('B');
    session.arm('bomb');
    expect(session.play(1, 1)).toBe(true);
    session.arm('bomb');
    expect(session.play(6, 6)).toBe(true);
    expect(session.inventory.bomb).toBe(0);
    session.arm('bomb');
    expect(session.armed).toBeNull();
  });
});

describe('stage data details', () => {
  it('numbers and names stages in order, with unique names', () => {
    STAGES.forEach((stage, i) => {
      expect(stage.number).toBe(i + 1);
      expect(stage.name.startsWith(`Stage ${i + 1}`), stage.name).toBe(true);
    });
    expect(new Set(STAGES.map((s) => s.name)).size).toBe(STAGES.length);
  });

  it('has no stage that starts solved, and no two identical boards', () => {
    for (const stage of STAGES) expect(Board.fromRows(stage.rows).isSolved(), stage.name).toBe(false);
    expect(new Set(STAGES.map((s) => s.rows.join('/'))).size).toBe(STAGES.length);
  });
});
