import { COLORS } from '../game/colors';
import type { Rng } from '../game/random';
import { formatTime, GameSession, POWER_UPS, RANDOM_STAGE_NUMBER, type GameMode } from '../game/session';
import { loadProgress, updateProgress } from '../game/storage';
import {
  drawBackground,
  drawBoardTiles,
  drawButton,
  drawGroupOutline,
  drawPanel,
  drawPowerUpButton,
  drawRetryButton,
  drawSelection,
  drawText,
  drawTile,
  drawUndoButton,
  drawWell,
  TEXT_MUTED,
} from '../render/draw';
import { FloatingText } from '../render/floatingText';
import {
  BOARD_FRAME,
  boardMetrics,
  boardTileAt,
  colorButtonAt,
  colorButtonRect,
  contains,
  FONT_SMALL,
  INFO_TEXT,
  MENU_BUTTON,
  MOVES_TEXT,
  PANEL,
  powerUpRect,
  RETRY_BUTTON,
  TIMER_TEXT,
  UNDO_BUTTON,
  type BoardMetrics,
} from '../render/layout';
import type { Navigator, Screen } from './screen';

/** How long the "that tap did nothing" highlight stays on screen. */
const FLASH_MS = 450;

interface Flash {
  tiles: Array<[number, number]>;
  ms: number;
}

export class GameScreen implements Screen {
  readonly session: GameSession;
  private metrics!: BoardMetrics;
  private round = -1;
  private stageText!: FloatingText;
  private resultText: FloatingText | null = null;
  private continueText: FloatingText | null = null;
  private resultRecorded = false;
  private quickBest: number | null;
  /** Last mouse position over the board, in tile coordinates; null when not over it. */
  private hoverTile: { x: number; y: number } | null = null;
  private flash: Flash | null = null;

  constructor(
    private readonly nav: Navigator,
    mode: GameMode,
    startStage = 1,
    rng?: Rng,
  ) {
    this.session = new GameSession(mode, rng, startStage);
    this.quickBest = loadProgress().quickBest;
    this.syncRound();
  }

  /** Resets per-stage view state whenever the session starts a stage. */
  private syncRound(): void {
    if (this.session.round === this.round) return;
    this.round = this.session.round;
    this.metrics = boardMetrics(this.session.board.width);
    this.stageText = FloatingText.stageName(this.session.stageName);
    this.resultText = null;
    this.continueText = null;
    this.resultRecorded = false;
    this.flash = null;
  }

  update(msElapsed: number, ctx: CanvasRenderingContext2D): void {
    const s = this.session;
    s.tick(msElapsed);
    this.syncRound();
    this.stageText.update(ctx, msElapsed);
    if (this.flash && (this.flash.ms += msElapsed) > FLASH_MS) this.flash = null;
    if (s.state === 'running') return;

    if (!this.resultRecorded) {
      this.resultRecorded = true;
      if (s.state === 'won') this.recordWin();
    }
    this.resultText ??= FloatingText.result(s.state === 'won' ? 'You won!' : 'You lost!');
    this.resultText.update(ctx, msElapsed);
    if (s.canContinue) {
      this.continueText ??= FloatingText.touchToContinue(
        s.state === 'won' ? 'Touch to continue!' : 'Touch to try again!',
      );
      this.continueText.update(ctx, msElapsed);
    }
  }

  private recordWin(): void {
    const s = this.session;
    const progress = updateProgress((p) => ({
      ...p,
      furthestStage: s.mode === 'puzzle' ? Math.max(p.furthestStage, Math.min(s.stageNumber + 1, RANDOM_STAGE_NUMBER)) : p.furthestStage,
      quickBest: s.mode === 'quick' ? Math.min(p.quickBest ?? Infinity, s.playsUsed) : p.quickBest,
    }));
    this.quickBest = progress.quickBest;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const s = this.session;
    const { originX, originY, tile } = this.metrics;
    const boardPx = s.board.width * tile;

    drawBackground(ctx);
    drawPanel(ctx, BOARD_FRAME, 18);
    drawWell(ctx, { x: originX - 6, y: originY - 6, w: boardPx + 12, h: boardPx + 12 });
    drawBoardTiles(ctx, s.board, originX, originY, tile);
    this.drawHighlights(ctx);

    drawPanel(ctx, PANEL, 18);
    COLORS.forEach((color, i) => {
      const r = colorButtonRect(i);
      drawTile(ctx, r.x, r.y, r.w, color);
    });
    drawSelection(ctx, colorButtonRect(COLORS.indexOf(s.selectedColor)));
    if (s.hasPowerUps) {
      POWER_UPS.forEach((kind, i) => drawPowerUpButton(ctx, powerUpRect(i), kind, s.inventory[kind], s.armed === kind));
    }
    drawUndoButton(ctx, UNDO_BUTTON, s.canUndo);
    drawRetryButton(ctx, RETRY_BUTTON);

    const solved = s.state === 'won' && s.isRandomStage;
    const playsLine = solved ? `Solved in ${s.playsUsed}${s.par !== null ? ` (par ${s.par})` : ''}` : `Plays Left: ${s.playsLeft}`;
    drawText(ctx, playsLine, MOVES_TEXT.x, MOVES_TEXT.y, FONT_SMALL);
    if (s.timed) drawText(ctx, `Time Left: ${formatTime(s.timeLeftMs)}`, TIMER_TEXT.x, TIMER_TEXT.y, FONT_SMALL);
    if (s.isRandomStage) {
      const best = s.mode === 'quick' ? `   Best: ${this.quickBest === null ? '--' : this.quickBest}` : '';
      drawText(ctx, `Par: ${s.par}${best}`, INFO_TEXT.x, INFO_TEXT.y, 17, { color: TEXT_MUTED, shadow: 0 });
    }
    drawButton(ctx, MENU_BUTTON, 'Menu', 20);

    this.stageText.draw(ctx);
    if (s.state !== 'running') {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(originX, originY, boardPx, boardPx);
      ctx.restore();
      this.resultText?.draw(ctx);
      this.continueText?.draw(ctx);
    }
  }

  /** Hover preview of what a click would repaint, and the flash for a wasted tap. */
  private drawHighlights(ctx: CanvasRenderingContext2D): void {
    const s = this.session;
    const { originX, originY, tile } = this.metrics;
    if (this.flash) {
      const alpha = 1 - this.flash.ms / FLASH_MS;
      drawGroupOutline(ctx, this.flash.tiles, originX, originY, tile, `rgba(255, 255, 255, ${alpha})`, `rgba(255, 255, 255, ${alpha * 0.18})`);
    }
    if (s.state !== 'running' || !this.hoverTile) return;
    const { x, y } = this.hoverTile;
    if (!s.board.inBounds(x, y)) return;
    const tiles = s.affectedTiles(x, y);
    const stroke = s.wouldChange(x, y) ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.25)';
    // An armed power-up tints its area so it reads differently from a plain tap.
    const fill = s.armed ? 'rgba(242, 208, 96, 0.18)' : undefined;
    drawGroupOutline(ctx, tiles, originX, originY, tile, stroke, fill);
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
    if (contains(UNDO_BUTTON, x, y)) {
      s.undo();
      return;
    }
    if (s.hasPowerUps) {
      const index = POWER_UPS.findIndex((_, i) => contains(powerUpRect(i), x, y));
      if (index !== -1) {
        s.arm(POWER_UPS[index]);
        return;
      }
    }
    const colorIndex = colorButtonAt(x, y);
    if (colorIndex !== null) {
      const color = COLORS[colorIndex];
      if (color) s.selectColor(color);
      return;
    }
    const tile = boardTileAt(this.metrics, x, y);
    if (tile && s.board.inBounds(tile.x, tile.y) && !s.play(tile.x, tile.y)) {
      // Tapped something already in the selected color: show what was hit, cost nothing.
      this.flash = { tiles: s.affectedTiles(tile.x, tile.y), ms: 0 };
    }
  }

  hover(x: number, y: number): boolean {
    const s = this.session;
    const tile = boardTileAt(this.metrics, x, y);
    this.hoverTile = tile && s.board.inBounds(tile.x, tile.y) ? tile : null;
    return (
      this.hoverTile !== null ||
      s.state !== 'running' ||
      contains(MENU_BUTTON, x, y) ||
      contains(RETRY_BUTTON, x, y) ||
      (contains(UNDO_BUTTON, x, y) && s.canUndo) ||
      (s.hasPowerUps && POWER_UPS.some((kind, i) => s.inventory[kind] > 0 && contains(powerUpRect(i), x, y))) ||
      colorButtonAt(x, y) !== null
    );
  }

  key(key: string): void {
    const s = this.session;
    if (key === 'Escape') {
      if (s.armed) s.armed = null;
      else this.nav.showMenu();
    } else if (key === 'r' || key === 'R') {
      if (s.state === 'running') s.startStage();
    } else if (key === 'z' || key === 'Z' || key === 'Backspace') s.undo();
    else if (key === 'b' || key === 'B') s.arm('bomb');
    else if (key === 's' || key === 'S') s.arm('swap');
    else if (key === ' ' || key === 'Enter') s.continue();
    else if (/^[1-6]$/.test(key)) s.selectColor(COLORS[Number(key) - 1]);
  }
}
