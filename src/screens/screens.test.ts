import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RANDOM_STAGE_NUMBER } from '../game/session';
import { STAGES } from '../game/stages';
import { setSymbolsEnabled } from '../render/draw';
import { fakeCanvas, fakeNavigator, installFakeStorage, removeFakeStorage, savedProgress, type FakeNavigator } from '../testing/fakes';
import { MenuScreen } from './menu';
import type { Screen } from './screen';
import { SplashScreen } from './splash';
import { StageSelectScreen } from './stageSelect';
import { TutorialScreen } from './tutorial';

let nav: FakeNavigator;
const canvas = fakeCanvas();

beforeEach(() => {
  nav = fakeNavigator();
  installFakeStorage();
});
afterEach(() => {
  removeFakeStorage();
  setSymbolsEnabled(false);
});

function draw(screen: Screen): void {
  canvas.clear();
  screen.draw(canvas.ctx);
  expect(canvas.openSaves()).toBe(0);
}

function navCalls(): number {
  return Object.values(nav).reduce((total, fn) => total + fn.mock.calls.length, 0);
}

describe('MenuScreen', () => {
  // Five 300x58 buttons, 12px apart, centered on (240, 478).
  const PUZZLE: [number, number] = [240, 338];
  const QUICK: [number, number] = [240, 408];
  const DAILY: [number, number] = [240, 478];
  const RACE: [number, number] = [240, 548];
  const TUTORIAL: [number, number] = [240, 618];
  const SYMBOLS: [number, number] = [240, 750];

  it('shows the title and the five choices', () => {
    draw(new MenuScreen(nav));
    for (const label of ['PIXEL', 'EPIDEMY', 'Puzzle', 'Quick Play', 'Daily Puzzle', 'Race', 'Tutorial', 'Color symbols: Off']) {
      expect(canvas.drew(label), label).toBe(true);
    }
  });

  it('opens each destination from its button', () => {
    const menu = new MenuScreen(nav);
    menu.pointer(...PUZZLE);
    expect(nav.showStageSelect).toHaveBeenCalledTimes(1);
    menu.pointer(...QUICK);
    expect(nav.startGame).toHaveBeenCalledWith('quick');
    menu.pointer(...DAILY);
    expect(nav.startGame).toHaveBeenCalledWith('daily');
    menu.pointer(...RACE);
    expect(nav.showRaceMenu).toHaveBeenCalledTimes(1);
    menu.pointer(...TUTORIAL);
    expect(nav.showTutorial).toHaveBeenCalledTimes(1);
    expect(navCalls()).toBe(5);
  });

  it('opens the same destinations with keys 1 to 5', () => {
    const menu = new MenuScreen(nav);
    menu.key('1');
    expect(nav.showStageSelect).toHaveBeenCalledTimes(1);
    menu.key('2');
    expect(nav.startGame).toHaveBeenCalledWith('quick');
    menu.key('3');
    expect(nav.startGame).toHaveBeenCalledWith('daily');
    menu.key('4');
    expect(nav.showRaceMenu).toHaveBeenCalledTimes(1);
    menu.key('5');
    expect(nav.showTutorial).toHaveBeenCalledTimes(1);
  });

  it('does nothing for taps between buttons or keys it does not know', () => {
    const menu = new MenuScreen(nav);
    menu.pointer(240, 373); // the gap between Puzzle and Quick Play
    menu.pointer(10, 10);
    for (const key of ['0', '6', 'x', 'Enter', 'Escape']) menu.key(key);
    expect(navCalls()).toBe(0);
  });

  it('reports what is clickable', () => {
    const menu = new MenuScreen(nav);
    for (const point of [PUZZLE, QUICK, DAILY, RACE, TUTORIAL, SYMBOLS]) expect(menu.hover(...point)).toBe(true);
    expect(menu.hover(240, 373)).toBe(false);
    expect(menu.hover(-1, -1)).toBe(false);
  });

  it('toggles color symbols by tap or the S key, and saves the choice', () => {
    const storage = installFakeStorage({ furthestStage: 3 });
    const menu = new MenuScreen(nav);
    menu.pointer(...SYMBOLS);
    expect(savedProgress(storage)).toMatchObject({ symbols: true, furthestStage: 3 });
    draw(menu);
    expect(canvas.drew('Color symbols: On')).toBe(true);

    menu.key('s');
    expect(savedProgress(storage)?.symbols).toBe(false);
    draw(menu);
    expect(canvas.drew('Color symbols: Off')).toBe(true);
    expect(navCalls()).toBe(0);
  });

  it('summarizes saved progress', () => {
    draw(new MenuScreen(nav));
    expect(canvas.drew(/Up to stage|stages beaten|Quick Play best/)).toBe(false);

    installFakeStorage({ furthestStage: 7, quickBest: 12 });
    draw(new MenuScreen(nav));
    expect(canvas.drew('Up to stage 7')).toBe(true);
    expect(canvas.drew('Quick Play best: 12 plays')).toBe(true);

    installFakeStorage({ furthestStage: RANDOM_STAGE_NUMBER });
    draw(new MenuScreen(nav));
    expect(canvas.drew(`All ${STAGES.length} stages beaten`)).toBe(true);
  });
});

describe('StageSelectScreen', () => {
  // Six 60px tiles per row, 10px apart, starting at (35, 185).
  function stageCenter(number: number): [number, number] {
    const index = number - 1;
    return [35 + (index % 6) * 70 + 30, 185 + Math.floor(index / 6) * 70 + 30];
  }
  const RANDOM: [number, number] = [240, 589];
  const BACK: [number, number] = [80, 758];

  it('lists every stage by number', () => {
    draw(new StageSelectScreen(nav));
    for (const stage of STAGES) expect(canvas.drew(String(stage.number)), stage.name).toBe(true);
    expect(canvas.drew('Random stages')).toBe(true);
  });

  it('starts whichever stage is tapped, beaten or not', () => {
    const screen = new StageSelectScreen(nav);
    for (const stage of STAGES) {
      screen.pointer(...stageCenter(stage.number));
      expect(nav.startGame).toHaveBeenLastCalledWith('puzzle', stage.number);
    }
    expect(nav.startGame).toHaveBeenCalledTimes(STAGES.length);
  });

  it('starts the endless random stages from their button', () => {
    new StageSelectScreen(nav).pointer(...RANDOM);
    expect(nav.startGame).toHaveBeenCalledWith('puzzle', RANDOM_STAGE_NUMBER);
  });

  it('goes back with the Back button or Escape', () => {
    const screen = new StageSelectScreen(nav);
    screen.pointer(...BACK);
    screen.key('Escape');
    expect(nav.showMenu).toHaveBeenCalledTimes(2);
    expect(nav.startGame).not.toHaveBeenCalled();
  });

  it('ignores taps in the gaps between tiles', () => {
    const screen = new StageSelectScreen(nav);
    const [x, y] = stageCenter(1);
    screen.pointer(x + 35, y);
    screen.pointer(x, y + 35);
    screen.pointer(5, 5);
    expect(navCalls()).toBe(0);
  });

  it('reports what is clickable', () => {
    const screen = new StageSelectScreen(nav);
    expect(screen.hover(...stageCenter(1))).toBe(true);
    expect(screen.hover(...stageCenter(STAGES.length))).toBe(true);
    expect(screen.hover(...RANDOM)).toBe(true);
    expect(screen.hover(...BACK)).toBe(true);
    expect(screen.hover(stageCenter(1)[0] + 35, stageCenter(1)[1])).toBe(false);
    expect(screen.hover(-1, -1)).toBe(false);
  });

  it('Enter resumes at the furthest stage reached', () => {
    new StageSelectScreen(nav).key('Enter');
    expect(nav.startGame).toHaveBeenLastCalledWith('puzzle', 1);

    installFakeStorage({ furthestStage: 9 });
    const screen = new StageSelectScreen(nav);
    draw(screen);
    screen.key('Enter');
    expect(nav.startGame).toHaveBeenLastCalledWith('puzzle', 9);

    installFakeStorage({ furthestStage: 999 });
    new StageSelectScreen(nav).key('Enter');
    expect(nav.startGame).toHaveBeenLastCalledWith('puzzle', RANDOM_STAGE_NUMBER);
  });
});

describe('TutorialScreen', () => {
  /** Reads "n / total" off the drawn page header. */
  function pageShown(screen: TutorialScreen): { page: number; total: number } {
    draw(screen);
    const header = canvas.texts.map((t) => /^(\d+) \/ (\d+) /.exec(t.text)).find((m) => m !== null);
    expect(header, 'page header').toBeTruthy();
    return { page: Number(header![1]), total: Number(header![2]) };
  }

  it('walks through every page by tapping, then returns to the menu', () => {
    const screen = new TutorialScreen(nav);
    const { total } = pageShown(screen);
    expect(total).toBeGreaterThan(1);
    for (let page = 1; page <= total; page++) {
      expect(pageShown(screen).page).toBe(page);
      expect(canvas.drew(page === total ? 'Tap to finish' : 'Tap to continue')).toBe(true);
      expect(nav.showMenu).not.toHaveBeenCalled();
      screen.pointer();
    }
    expect(nav.showMenu).toHaveBeenCalledTimes(1);
  });

  it('advances with any key except Escape, which leaves at once', () => {
    const screen = new TutorialScreen(nav);
    screen.key(' ');
    screen.key('Enter');
    expect(pageShown(screen).page).toBe(3);
    screen.key('Escape');
    expect(nav.showMenu).toHaveBeenCalledTimes(1);
  });

  it('is clickable everywhere', () => {
    expect(new TutorialScreen(nav).hover()).toBe(true);
  });
});

describe('SplashScreen', () => {
  it('shows the spreading board, then the title, then opens the menu after six seconds', () => {
    const screen = new SplashScreen(nav);
    draw(screen);
    expect(canvas.drew('An epidemic is spreading...')).toBe(true);

    for (let t = 0; t < 2900; t += 100) screen.update(100);
    draw(screen);
    expect(canvas.drew('An epidemic is spreading...')).toBe(true);
    expect(canvas.drew('PIXEL')).toBe(false);

    screen.update(200);
    draw(screen);
    expect(canvas.drew('PIXEL')).toBe(true);
    expect(canvas.drew('Tap to start')).toBe(true);

    for (let t = 3100; t < 5900; t += 100) {
      screen.update(100);
      draw(screen);
    }
    expect(nav.showMenu).not.toHaveBeenCalled();
    screen.update(100);
    expect(nav.showMenu).toHaveBeenCalledTimes(1);
  });

  it('can be skipped with a tap or any key', () => {
    const screen = new SplashScreen(nav);
    expect(screen.hover()).toBe(true);
    screen.pointer();
    screen.key();
    expect(nav.showMenu).toHaveBeenCalledTimes(2);
  });
});
