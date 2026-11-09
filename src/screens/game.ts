import { COLORS } from '../game/colors';
import type { Rng } from '../game/random';
import { formatTime, GameSession, type GameMode } from '../game/session';
import {
  drawBackground,
  drawBoardTiles,
  drawButton,
  drawPanel,
  drawRetryButton,
  drawSelection,
  drawText,
  drawTile,
  drawWell,
} from '../render/draw';
import { FloatingText } from '../render/floatingText';
import {
  BOARD_FRAME,
  BOARD_ORIGIN,
  boardTileAt,
  colorButtonAt,
  colorButtonRect,
  contains,
  FONT_SMALL,
  MENU_BUTTON,
  MOVES_TEXT,
  PANEL,
  RETRY_BUTTON,
  TILE_SIZE,
  TIMER_TEXT,
} from '../render/layout';
import type { Navigator, Screen } from './screen';

export class GameScreen implements Screen {
  readonly session: GameSession;
  private round = -1;
  private stageText!: FloatingText;
  private resultText: FloatingText | null = null;
  private continueText: FloatingText | null = null;

  constructor(
    private readonly nav: Navigator,
    mode: GameMode,
    rng?: Rng,
  ) {
    this.session = new GameSession(mode, rng);
    this.syncRound();
  }

  /** Resets the sliding texts whenever the session starts a stage. */
  private syncRound(): void {
    if (this.session.round === this.round) return;
    this.round = this.session.round;
    this.stageText = FloatingText.stageName(this.session.stageName);
    this.resultText = null;
    this.continueText = null;
  }

  update(msElapsed: number, ctx: CanvasRenderingContext2D): void {
    const s = this.session;
    s.tick(msElapsed);
    this.syncRound();
    this.stageText.update(ctx, msElapsed);
    if (s.state === 'running') return;

    this.resultText ??= FloatingText.result(s.state === 'won' ? 'You won!' : 'You lost!');
    this.resultText.update(ctx, msElapsed);
    if (s.canContinue) {
      this.continueText ??= FloatingText.touchToContinue(
        s.state === 'won' ? 'Touch to continue!' : 'Touch to try again!',
      );
      this.continueText.update(ctx, msElapsed);
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const s = this.session;
    const boardPx = s.board.width * TILE_SIZE;

    drawBackground(ctx);
    drawPanel(ctx, BOARD_FRAME, 18);
    drawWell(ctx, { x: BOARD_ORIGIN.x - 6, y: BOARD_ORIGIN.y - 6, w: boardPx + 12, h: boardPx + 12 });
    drawBoardTiles(ctx, s.board, BOARD_ORIGIN.x, BOARD_ORIGIN.y, TILE_SIZE);

    drawPanel(ctx, PANEL, 18);
    COLORS.forEach((color, i) => {
      const r = colorButtonRect(i);
      drawTile(ctx, r.x, r.y, r.w, color);
    });
    drawSelection(ctx, colorButtonRect(COLORS.indexOf(s.selectedColor)));

    drawText(ctx, `Time Left: ${formatTime(s.timeLeftMs)}`, TIMER_TEXT.x, TIMER_TEXT.y, FONT_SMALL);
    drawText(ctx, `Plays Left: ${s.playsLeft}`, MOVES_TEXT.x, MOVES_TEXT.y, FONT_SMALL);
    drawRetryButton(ctx, RETRY_BUTTON);
    drawButton(ctx, MENU_BUTTON, 'Menu', 20);

    this.stageText.draw(ctx);
    if (s.state !== 'running') {
      // Dim the board a little so the result text stands out.
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(BOARD_ORIGIN.x, BOARD_ORIGIN.y, boardPx, boardPx);
      ctx.restore();
      this.resultText?.draw(ctx);
      this.continueText?.draw(ctx);
    }
  }

  pointer(x: number, y: number): void {
    const s = this.session;
    if (contains(MENU_BUTTON, x, y)) {
      this.nav.showMenu();
      return;
    }
    if (s.state !== 'running') {
      s.continue();
      return;
    }
    if (contains(RETRY_BUTTON, x, y)) {
      s.startStage();
      return;
    }
    const colorIndex = colorButtonAt(x, y);
    if (colorIndex !== null) {
      const color = COLORS[colorIndex];
      if (color) s.selectColor(color);
      return;
    }
    const tile = boardTileAt(x, y);
    if (tile && s.board.inBounds(tile.x, tile.y)) s.play(tile.x, tile.y);
  }

  key(key: string): void {
    const s = this.session;
    if (key === 'Escape') this.nav.showMenu();
    else if (key === 'r' || key === 'R') {
      if (s.state === 'running') s.startStage();
    } else if (key === ' ' || key === 'Enter') s.continue();
    else if (/^[1-6]$/.test(key)) s.selectColor(COLORS[Number(key) - 1]);
  }
}
