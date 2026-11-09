import { Board } from '../game/board';
import { COLORS } from '../game/colors';
import { randomInt } from '../game/random';
import { drawBackground, drawBoardTiles, drawCenteredText, drawTitle, drawWell } from '../render/draw';
import { VIEW_H, VIEW_W } from '../render/layout';
import type { Navigator, Screen } from './screen';

const SPLASH_MS = 6000;
const TITLE_AT_MS = 3000;
const SPREAD_EVERY_MS = 220;
const MINI_TILE = 36;
const MINI_SIZE = 8;

/**
 * Two 3-second cards with fades through black, timed like the original:
 * first an "infection" spreading across a small board, then the title.
 * Tap to skip.
 */
export class SplashScreen implements Screen {
  private elapsed = 0;
  private sinceSpread = 0;
  private readonly board = Board.random(Math.random, MINI_SIZE, MINI_SIZE);

  constructor(private readonly nav: Navigator) {}

  update(msElapsed: number): void {
    this.elapsed += msElapsed;
    if (this.elapsed >= SPLASH_MS) {
      this.nav.showMenu();
      return;
    }
    this.board.update(msElapsed);
    this.sinceSpread += msElapsed;
    if (this.sinceSpread >= SPREAD_EVERY_MS && !this.board.isSolved()) {
      this.sinceSpread = 0;
      // Grow the top-left group by repainting it a random other color.
      const current = this.board.colorAt(0, 0);
      const others = COLORS.filter((c) => c !== current);
      this.board.paint(0, 0, others[randomInt(Math.random, others.length)]);
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawBackground(ctx);
    if (this.elapsed < TITLE_AT_MS) {
      const size = MINI_SIZE * MINI_TILE;
      const x = (VIEW_W - size) / 2;
      const y = 220;
      drawWell(ctx, { x: x - 6, y: y - 6, w: size + 12, h: size + 12 });
      drawBoardTiles(ctx, this.board, x, y, MINI_TILE);
      drawCenteredText(ctx, 'An epidemic is spreading...', 600, 20);
    } else {
      drawTitle(ctx, 360);
      drawCenteredText(ctx, 'Tap to start', 560, 18);
    }
    const alpha = this.fadeAlpha();
    if (alpha > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  /** Black overlay: fade in, fade out before the title, fade the title in. */
  private fadeAlpha(): number {
    const t = this.elapsed;
    let alpha = 0;
    if (t < 500) alpha = 1 - t / 500;
    else if (t > 2500 && t < 3000) alpha = (t - 2500) / 500;
    else if (t >= 3000 && t < 3500) alpha = 1 - (t - 3000) / 500;
    return Math.min(1, Math.max(0, alpha));
  }

  pointer(): void {
    this.nav.showMenu();
  }

  hover(): boolean {
    return true;
  }

  key(): void {
    this.nav.showMenu();
  }
}
