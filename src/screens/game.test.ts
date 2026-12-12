import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Board } from '../game/board';
import { COLORS, type Color } from '../game/colors';
import { seededRng } from '../game/random';
import { QUICK_BOARD_SIZE, RANDOM_STAGE_NUMBER, RESULT_DELAY_MS, TIME_LIMIT_MS } from '../game/session';
import { solve } from '../game/solver';
import { STAGES } from '../game/stages';
import {
  boardMetrics,
  COLOR_PICKER,
  colorButtonRect,
  MENU_BUTTON,
  powerUpRect,
  RETRY_BUTTON,
  UNDO_BUTTON,
  type Rect,
} from '../render/layout';
import { fakeCanvas, fakeNavigator, installFakeStorage, removeFakeStorage, savedProgress, type FakeNavigator } from '../testing/fakes';
import { GameScreen } from './game';

type Point = [number, number];

/** Somewhere with no board and no control under it. */
const NOWHERE: Point = [300, 760];

function center(rect: Rect): Point {
  return [rect.x + rect.w / 2, rect.y + rect.h / 2];
}

function tileCenter(x: number, y: number, boardWidth = 10): Point {
  const m = boardMetrics(boardWidth);
  return [m.originX + (x + 0.5) * m.tile, m.originY + (y + 0.5) * m.tile];
}

function tap(screen: GameScreen, [x, y]: Point): void {
  screen.pointer(x, y);
}

function pickColor(screen: GameScreen, color: Color): void {
  tap(screen, center(colorButtonRect(COLORS.indexOf(color))));
}

let storage: Map<string, string>;
let nav: FakeNavigator;
const canvas = fakeCanvas();

beforeEach(() => {
  storage = installFakeStorage();
  nav = fakeNavigator();
  canvas.clear();
});
afterEach(removeFakeStorage);

function puzzle(stage = 1): GameScreen {
  return new GameScreen(nav, 'puzzle', stage);
}

function quick(): GameScreen {
  return new GameScreen(nav, 'quick', 1, seededRng(7));
}

/** Stage 1 is a red cross on white: painting the cross white wins in its one play. */
function winStageOne(screen: GameScreen): void {
  pickColor(screen, 'W');
  tap(screen, tileCenter(3, 3));
}

/** Uses up stage 1's only play without solving it. */
function loseStageOne(screen: GameScreen): void {
  pickColor(screen, 'Y');
  tap(screen, tileCenter(0, 0));
}

function draw(screen: GameScreen): void {
  canvas.clear();
  screen.draw(canvas.ctx);
  expect(canvas.openSaves()).toBe(0);
}

describe('GameScreen taps', () => {
  it('selects a color from the picker', () => {
    const screen = puzzle();
    COLORS.forEach((color) => {
      pickColor(screen, color);
      expect(screen.session.selectedColor).toBe(color);
    });
  });

  it("ignores a tap on the picker's far right edge, which belongs to no button", () => {
    const screen = puzzle();
    pickColor(screen, 'G');
    tap(screen, [COLOR_PICKER.x + COLOR_PICKER.w, COLOR_PICKER.y + 10]);
    expect(screen.session.selectedColor).toBe('G');
  });

  it('plays the tapped tile with the selected color', () => {
    const screen = puzzle(2);
    const before = screen.session.playsLeft;
    pickColor(screen, 'K');
    tap(screen, tileCenter(0, 0));
    expect(screen.session.board.colorAt(0, 0)).toBe('K');
    expect(screen.session.playsLeft).toBe(before - 1);
  });

  it('reaches the corner tiles of both board sizes', () => {
    const small = puzzle(2);
    pickColor(small, 'K');
    tap(small, tileCenter(9, 9));
    expect(small.session.board.colorAt(9, 9)).toBe('K');

    const big = quick();
    const last = QUICK_BOARD_SIZE - 1;
    const color = COLORS.find((c) => c !== big.session.board.colorAt(last, last))!;
    pickColor(big, color);
    tap(big, tileCenter(last, last, QUICK_BOARD_SIZE));
    expect(big.session.board.colorAt(last, last)).toBe(color);
  });

  it('costs nothing when the tap changes nothing, and shows a flash that fades', () => {
    const screen = puzzle();
    tap(screen, tileCenter(3, 3)); // red on the red cross
    expect(screen.session.playsLeft).toBe(1);
    expect(screen.session.state).toBe('running');
    draw(screen);
    screen.update(1000, canvas.ctx);
    draw(screen);
  });

  it('ignores taps that hit neither the board nor a control', () => {
    const screen = puzzle();
    const rows = screen.session.board.toRows();
    tap(screen, NOWHERE);
    tap(screen, [0, 0]);
    tap(screen, [470, 470]);
    expect(screen.session.board.toRows()).toEqual(rows);
    expect(screen.session.playsLeft).toBe(1);
    expect(nav.showMenu).not.toHaveBeenCalled();
  });

  it('undoes the last play with the undo button', () => {
    const screen = puzzle(2);
    const rows = screen.session.board.toRows();
    pickColor(screen, 'K');
    tap(screen, tileCenter(0, 0));
    tap(screen, center(UNDO_BUTTON));
    expect(screen.session.board.toRows()).toEqual(rows);
    expect(screen.session.playsLeft).toBe(STAGES[1].plays);
    expect(screen.session.selectedColor).toBe('K');
  });

  it('restarts the stage with the retry button', () => {
    const screen = puzzle(2);
    pickColor(screen, 'K');
    tap(screen, tileCenter(0, 0));
    tap(screen, center(RETRY_BUTTON));
    expect(screen.session.board.toRows()).toEqual(STAGES[1].rows);
    expect(screen.session.playsLeft).toBe(STAGES[1].plays);
    expect(screen.session.canUndo).toBe(false);
    draw(screen);
  });

  it('goes back to the menu from the menu button, even when the game is over', () => {
    const screen = puzzle();
    tap(screen, center(MENU_BUTTON));
    expect(nav.showMenu).toHaveBeenCalledTimes(1);
    loseStageOne(screen);
    tap(screen, center(MENU_BUTTON));
    expect(nav.showMenu).toHaveBeenCalledTimes(2);
  });
});

describe('GameScreen results', () => {
  it('shows the win, saves progress, and moves on only after the result delay', () => {
    const screen = puzzle();
    winStageOne(screen);
    expect(screen.session.state).toBe('won');

    screen.update(16, canvas.ctx);
    draw(screen);
    expect(canvas.drew('You won!')).toBe(true);
    expect(canvas.drew('Touch to continue!')).toBe(false);
    expect(savedProgress(storage)?.furthestStage).toBe(2);

    tap(screen, NOWHERE); // too soon
    expect(screen.session.stageNumber).toBe(1);

    screen.update(RESULT_DELAY_MS, canvas.ctx);
    draw(screen);
    expect(canvas.drew('Touch to continue!')).toBe(true);

    tap(screen, NOWHERE);
    expect(screen.session.stageNumber).toBe(2);
    expect(screen.session.state).toBe('running');
    screen.update(16, canvas.ctx);
    draw(screen);
    expect(canvas.drew('You won!')).toBe(false);
    expect(canvas.drew('Stage 2')).toBe(true);
  });

  it('shows the loss, saves nothing, and retries the same stage', () => {
    const screen = puzzle();
    loseStageOne(screen);
    expect(screen.session.state).toBe('lost');

    screen.update(RESULT_DELAY_MS + 16, canvas.ctx);
    screen.update(16, canvas.ctx);
    draw(screen);
    expect(canvas.drew('You lost!')).toBe(true);
    expect(canvas.drew('Touch to try again!')).toBe(true);
    expect(savedProgress(storage)).toBeNull();

    tap(screen, tileCenter(5, 5)); // any tap continues, it is not a play
    expect(screen.session.stageNumber).toBe(1);
    expect(screen.session.state).toBe('running');
    expect(screen.session.board.toRows()).toEqual(STAGES[0].rows);
  });

  it('saves a win only once, however long the result stays up', () => {
    const screen = puzzle();
    winStageOne(screen);
    screen.update(16, canvas.ctx);
    storage.clear();
    screen.update(16, canvas.ctx);
    screen.update(RESULT_DELAY_MS, canvas.ctx);
    expect(savedProgress(storage)).toBeNull();
  });

  it('never lowers saved progress when an earlier stage is replayed', () => {
    storage = installFakeStorage({ furthestStage: 12, quickBest: 9, symbols: true });
    const screen = puzzle(1);
    winStageOne(screen);
    screen.update(16, canvas.ctx);
    expect(savedProgress(storage)).toEqual({ furthestStage: 12, quickBest: 9, symbols: true });
  });

  it('caps saved progress at the random stage after the last puzzle', () => {
    const screen = puzzle(STAGES.length);
    screen.session.board = Board.fromRows(['RR', 'RB']);
    screen.session.play(1, 1);
    screen.update(16, canvas.ctx);
    expect(savedProgress(storage)?.furthestStage).toBe(RANDOM_STAGE_NUMBER);

    const endless = puzzle(RANDOM_STAGE_NUMBER);
    endless.session.board = Board.fromRows(['RR', 'RB']);
    endless.session.play(1, 1);
    endless.update(16, canvas.ctx);
    expect(savedProgress(storage)?.furthestStage).toBe(RANDOM_STAGE_NUMBER);
  });

  it('plays stages 1 to 3 start to finish through taps alone', () => {
    const screen = puzzle();
    for (const stage of STAGES.slice(0, 3)) {
      expect(screen.session.stageNumber).toBe(stage.number);
      const plan = solve(screen.session.board, stage.plays)!;
      for (const play of plan) {
        pickColor(screen, play.color);
        tap(screen, tileCenter(play.x, play.y));
        screen.update(16, canvas.ctx);
        draw(screen);
      }
      expect(screen.session.state, stage.name).toBe('won');
      screen.update(RESULT_DELAY_MS + 16, canvas.ctx);
      tap(screen, NOWHERE);
    }
    expect(screen.session.stageNumber).toBe(4);
    expect(savedProgress(storage)?.furthestStage).toBe(4);
  });
});

describe('GameScreen in Quick Play', () => {
  it('arms and disarms power-ups from their buttons', () => {
    const screen = quick();
    tap(screen, center(powerUpRect(0)));
    expect(screen.session.armed).toBe('bomb');
    tap(screen, center(powerUpRect(1)));
    expect(screen.session.armed).toBe('swap');
    tap(screen, center(powerUpRect(1)));
    expect(screen.session.armed).toBeNull();
    draw(screen);
  });

  it('has no power-up buttons in puzzle mode', () => {
    const screen = puzzle();
    tap(screen, center(powerUpRect(0)));
    tap(screen, center(powerUpRect(1)));
    expect(screen.session.armed).toBeNull();
  });

  it('uses an armed bomb on the next board tap', () => {
    const screen = quick();
    const s = screen.session;
    const color = COLORS.find((c) => c !== s.board.colorAt(5, 5))!;
    pickColor(screen, color);
    tap(screen, center(powerUpRect(0)));
    tap(screen, tileCenter(5, 5, QUICK_BOARD_SIZE));
    for (const [x, y] of s.board.blastTiles(5, 5)) expect(s.board.colorAt(x, y)).toBe(color);
    expect(s.inventory.bomb).toBe(1);
    expect(s.armed).toBeNull();
    expect(s.playsUsed).toBe(1);
  });

  it('shows the clock, par and best, and the stage name', () => {
    const screen = quick();
    draw(screen);
    expect(canvas.drew('Plays Left: 30')).toBe(true);
    expect(canvas.drew('Time Left: 90.0')).toBe(true);
    expect(canvas.drew(/^Par: \d+ {3}Best: --$/)).toBe(true);
    expect(canvas.drew('Random Stage')).toBe(true);

    screen.update(1500, canvas.ctx);
    draw(screen);
    expect(canvas.drew('Time Left: 88.5')).toBe(true);
  });

  it('shows no clock or par on a hand-made stage', () => {
    const screen = puzzle();
    draw(screen);
    expect(canvas.drew('Plays Left: 1')).toBe(true);
    expect(canvas.drew(/Time Left/)).toBe(false);
    expect(canvas.drew(/Par/)).toBe(false);
  });

  it('loses when the clock runs out', () => {
    const screen = quick();
    screen.update(TIME_LIMIT_MS, canvas.ctx);
    expect(screen.session.state).toBe('lost');
    draw(screen);
    expect(canvas.drew('You lost!')).toBe(true);
    expect(canvas.drew('Time Left: 00.0')).toBe(true);
  });

  it('records a new best on a win, keeps a better old one, and leaves puzzle progress alone', () => {
    storage = installFakeStorage({ furthestStage: 5, quickBest: 4 });
    const screen = quick();
    const s = screen.session;

    s.board = Board.fromRows(['RR', 'RB']);
    tap(screen, tileCenter(1, 1, QUICK_BOARD_SIZE));
    expect(s.state).toBe('won');
    screen.update(16, canvas.ctx);
    expect(savedProgress(storage)).toMatchObject({ furthestStage: 5, quickBest: 1 });
    draw(screen);
    expect(canvas.drew(`Solved in 1 (par ${s.par})`)).toBe(true);
    expect(canvas.drew(/Best: 1$/)).toBe(true);

    // Next board: a two-play win does not replace the best of 1.
    screen.update(RESULT_DELAY_MS, canvas.ctx);
    tap(screen, NOWHERE);
    expect(s.state).toBe('running');
    s.board = Board.fromRows(['RG', 'RB']);
    tap(screen, tileCenter(1, 0, QUICK_BOARD_SIZE));
    tap(screen, tileCenter(1, 1, QUICK_BOARD_SIZE));
    expect(s.state).toBe('won');
    screen.update(16, canvas.ctx);
    expect(savedProgress(storage)?.quickBest).toBe(1);
  });
});

describe('GameScreen keys', () => {
  it('selects colors with 1 to 6', () => {
    const screen = puzzle();
    COLORS.forEach((color, i) => {
      screen.key(String(i + 1));
      expect(screen.session.selectedColor).toBe(color);
    });
    screen.key('7');
    screen.key('0');
    expect(screen.session.selectedColor).toBe('W');
  });

  it('undoes with Z or Backspace and restarts with R', () => {
    const screen = puzzle(2);
    for (const undoKey of ['z', 'Z', 'Backspace']) {
      screen.key('5');
      tap(screen, tileCenter(0, 0));
      expect(screen.session.playsUsed).toBe(1);
      screen.key(undoKey);
      expect(screen.session.playsUsed).toBe(0);
    }
    tap(screen, tileCenter(0, 0));
    screen.key('r');
    expect(screen.session.playsUsed).toBe(0);
    expect(screen.session.board.toRows()).toEqual(STAGES[1].rows);
  });

  it('does not let R skip the result screen', () => {
    const screen = puzzle();
    loseStageOne(screen);
    screen.key('r');
    expect(screen.session.state).toBe('lost');
  });

  it('continues with Enter or Space once the result delay has passed', () => {
    for (const key of ['Enter', ' ']) {
      const screen = puzzle();
      winStageOne(screen);
      screen.key(key);
      expect(screen.session.stageNumber).toBe(1);
      screen.update(RESULT_DELAY_MS + 16, canvas.ctx);
      screen.key(key);
      expect(screen.session.stageNumber).toBe(2);
    }
  });

  it('arms power-ups with B and S; Escape disarms first, then leaves', () => {
    const screen = quick();
    screen.key('b');
    expect(screen.session.armed).toBe('bomb');
    screen.key('S');
    expect(screen.session.armed).toBe('swap');
    screen.key('Escape');
    expect(screen.session.armed).toBeNull();
    expect(nav.showMenu).not.toHaveBeenCalled();
    screen.key('Escape');
    expect(nav.showMenu).toHaveBeenCalledTimes(1);
  });

  it('ignores keys it does not know', () => {
    const screen = puzzle();
    for (const key of ['x', 'Tab', 'ArrowUp', 'F5']) screen.key(key);
    expect(screen.session.selectedColor).toBe('R');
    expect(screen.session.playsLeft).toBe(1);
    expect(nav.showMenu).not.toHaveBeenCalled();
  });
});

describe('GameScreen hover', () => {
  it('is clickable over the board and every live control, and nowhere else', () => {
    const screen = quick();
    expect(screen.hover(...tileCenter(0, 0, QUICK_BOARD_SIZE))).toBe(true);
    expect(screen.hover(...center(colorButtonRect(3)))).toBe(true);
    expect(screen.hover(...center(powerUpRect(0)))).toBe(true);
    expect(screen.hover(...center(RETRY_BUTTON))).toBe(true);
    expect(screen.hover(...center(MENU_BUTTON))).toBe(true);
    expect(screen.hover(...NOWHERE)).toBe(false);
    expect(screen.hover(-1, -1)).toBe(false);
  });

  it('offers undo only when there is something to undo', () => {
    const screen = puzzle(2);
    expect(screen.hover(...center(UNDO_BUTTON))).toBe(false);
    screen.key('5');
    tap(screen, tileCenter(0, 0));
    expect(screen.hover(...center(UNDO_BUTTON))).toBe(true);
  });

  it('offers power-ups only where they exist and are in stock', () => {
    expect(puzzle().hover(...center(powerUpRect(0)))).toBe(false);
    const screen = quick();
    screen.session.inventory.swap = 0;
    expect(screen.hover(...center(powerUpRect(1)))).toBe(false);
  });

  it('makes the whole screen clickable once the game is over', () => {
    const screen = puzzle();
    loseStageOne(screen);
    expect(screen.hover(...NOWHERE)).toBe(true);
  });

  it('draws the hover preview for plain taps and armed power-ups', () => {
    const screen = quick();
    screen.hover(...tileCenter(4, 4, QUICK_BOARD_SIZE));
    draw(screen);
    screen.key('b');
    draw(screen);
    screen.key('s');
    draw(screen);
    screen.hover(-1, -1);
    draw(screen);
  });
});
