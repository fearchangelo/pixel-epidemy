import './style.css';
import type { GameMode } from './game/session';
import { setPixelScale } from './render/draw';
import { VIEW_H, VIEW_W } from './render/layout';
import { GameScreen } from './screens/game';
import { MenuScreen } from './screens/menu';
import type { Navigator, Screen } from './screens/screen';
import { SplashScreen } from './screens/splash';
import { TutorialScreen } from './screens/tutorial';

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
    this.screen = new SplashScreen(this);

    window.addEventListener('resize', () => this.resize());
    this.resize();

    // The original reacted on touch release, so this uses pointerup too.
    canvas.addEventListener('pointerup', (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
      const y = ((event.clientY - rect.top) / rect.height) * VIEW_H;
      this.screen.pointer(x, y);
    });
    window.addEventListener('keydown', (event) => this.screen.key?.(event.key));

    requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    const msElapsed = Math.min(now - this.lastFrame, MAX_FRAME_MS);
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

  showMenu(): void {
    this.screen = new MenuScreen(this);
  }

  startGame(mode: GameMode): void {
    this.screen = new GameScreen(this, mode);
  }

  showTutorial(): void {
    this.screen = new TutorialScreen(this);
  }
}

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing <canvas id="game">');
new App(canvas);
