import './style.css';
import type { GameMode } from './game/session';
import { loadProgress } from './game/storage';
import { setPixelScale, setSymbolsEnabled } from './render/draw';
import { VIEW_H, VIEW_W } from './render/layout';
import { GameScreen } from './screens/game';
import { DailyScreen } from './screens/daily';
import { MenuScreen } from './screens/menu';
import { RaceScreen, type RaceIntent } from './screens/race';
import { RaceMenuScreen } from './screens/raceMenu';
import type { Navigator, Screen } from './screens/screen';
import { SplashScreen } from './screens/splash';
import { StageSelectScreen } from './screens/stageSelect';
import { TutorialScreen } from './screens/tutorial';
import { normalizeRoomCode } from './game/race';

/** Longest frame step, so a background tab doesn't eat the timer in one jump. */
const MAX_FRAME_MS = 250;

class App implements Navigator {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private screen: Screen;
  private scale = 1;
  private lastFrame = performance.now();

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported');
    this.canvas = canvas;
    this.ctx = ctx;
    // An invite link (?room=KQZT) goes straight to that room's lobby.
    const invite = normalizeRoomCode(new URLSearchParams(location.search).get('room'));
    if (invite) history.replaceState(null, '', location.pathname);
    this.screen = invite ? new RaceScreen(this, { kind: 'join', code: invite }) : new SplashScreen(this);
    setSymbolsEnabled(loadProgress().symbols);

    window.addEventListener('resize', () => this.resize());
    this.resize();

    // The original reacted on touch release, so this uses pointerup too.
    canvas.addEventListener('pointerup', (event) => {
      const [x, y] = this.toView(event);
      this.screen.pointer(x, y);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const [x, y] = this.toView(event);
      this.setCursor(this.screen.hover?.(x, y) ?? false);
    });
    canvas.addEventListener('pointerleave', () => {
      this.screen.hover?.(-1, -1);
      this.setCursor(false);
    });
    window.addEventListener('keydown', (event) => this.screen.key?.(event.key));
    // The timer should not run while the tab is hidden: drop the time that passed.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.lastFrame = performance.now();
    });

    requestAnimationFrame(this.frame);
  }

  private toView(event: PointerEvent): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * VIEW_W,
      ((event.clientY - rect.top) / rect.height) * VIEW_H,
    ];
  }

  private setCursor(clickable: boolean): void {
    const cursor = clickable ? 'pointer' : 'default';
    if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor;
  }

  private frame = (now: number): void => {
    const msElapsed = Math.min(Math.max(0, now - this.lastFrame), MAX_FRAME_MS);
    this.lastFrame = now;
    this.screen.update(msElapsed, this.ctx);
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    setPixelScale(this.scale);
    this.screen.draw(this.ctx);
    requestAnimationFrame(this.frame);
  };

  /** Fits the 480x800 view into the window, sharp on high-DPI screens. */
  private resize(): void {
    const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${Math.floor(VIEW_W * fit)}px`;
    this.canvas.style.height = `${Math.floor(VIEW_H * fit)}px`;
    this.canvas.width = Math.round(VIEW_W * fit * dpr);
    this.canvas.height = Math.round(VIEW_H * fit * dpr);
    this.scale = this.canvas.width / VIEW_W;
  }

  private switchTo(screen: Screen): void {
    this.screen = screen;
    this.setCursor(false);
  }

  showMenu(): void {
    this.switchTo(new MenuScreen(this));
  }

  showStageSelect(): void {
    this.switchTo(new StageSelectScreen(this));
  }

  startGame(mode: GameMode, startStage = 1): void {
    this.switchTo(mode === 'daily' ? new DailyScreen(this) : new GameScreen(this, mode, startStage));
  }

  showTutorial(): void {
    this.switchTo(new TutorialScreen(this));
  }

  showRaceMenu(): void {
    this.switchTo(new RaceMenuScreen(this));
  }

  startRace(intent: RaceIntent): void {
    this.switchTo(new RaceScreen(this, intent));
  }
}

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing <canvas id="game">');
new App(canvas);
