import { RANDOM_STAGE_NUMBER } from '../game/session';
import { STAGES } from '../game/stages';
import { loadProgress } from '../game/storage';
import {
  drawBackground,
  drawButton,
  drawCenteredText,
  drawCheck,
  drawPanel,
  drawParagraph,
  drawText,
  measureText,
  TEXT_GOLD,
  TEXT_MUTED,
} from '../render/draw';
import { contains, VIEW_W, type Rect } from '../render/layout';
import type { Navigator, Screen } from './screen';

const COLS = 6;
const TILE = 60;
const GAP = 10;
const GRID_X = (VIEW_W - (COLS * TILE + (COLS - 1) * GAP)) / 2;
const GRID_Y = 185;
const ROWS = Math.ceil(STAGES.length / COLS);
const RANDOM_BUTTON: Rect = { x: 90, y: GRID_Y + ROWS * (TILE + GAP) + 22, w: 300, h: 64 };
const BACK_BUTTON: Rect = { x: 20, y: 736, w: 120, h: 44 };

function stageRect(index: number): Rect {
  return {
    x: GRID_X + (index % COLS) * (TILE + GAP),
    y: GRID_Y + Math.floor(index / COLS) * (TILE + GAP),
    w: TILE,
    h: TILE,
  };
}

/** Pick any stage. Beaten stages get a check mark; the furthest one reached is framed. */
export class StageSelectScreen implements Screen {
  private readonly furthest = loadProgress().furthestStage;

  constructor(private readonly nav: Navigator) {}

  update(): void {}

  draw(ctx: CanvasRenderingContext2D): void {
    drawBackground(ctx);
    drawCenteredText(ctx, 'Select stage', 85, 32, { shadow: 3, stretch: 1.15 });
    drawParagraph(ctx, 'Play any stage. Beaten stages are checked.', 128, 380, 15, TEXT_MUTED);

    STAGES.forEach((stage, i) => {
      const rect = stageRect(i);
      const beaten = stage.number < this.furthest;
      drawPanel(ctx, rect, 10);
      const label = String(stage.number);
      const size = 24;
      drawText(ctx, label, rect.x + rect.w / 2 - measureText(ctx, label, size) / 2, rect.y + rect.h / 2 + 8, size, {
        color: beaten ? TEXT_GOLD : '#d8ccA0',
      });
      if (beaten) drawCheck(ctx, rect.x + rect.w - 12, rect.y + 12, 10, '#7ed491');
      if (stage.number === this.furthest) {
        ctx.save();
        ctx.strokeStyle = TEXT_GOLD;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 12);
        ctx.stroke();
        ctx.restore();
      }
    });

    drawButton(ctx, RANDOM_BUTTON, 'Random stages', 24, 'Endless 10x10 boards, timed');
    drawButton(ctx, BACK_BUTTON, 'Back', 20);
  }

  private stageAt(x: number, y: number): number | null {
    const index = STAGES.findIndex((_, i) => contains(stageRect(i), x, y));
    if (index !== -1) return STAGES[index].number;
    if (contains(RANDOM_BUTTON, x, y)) return RANDOM_STAGE_NUMBER;
    return null;
  }

  pointer(x: number, y: number): void {
    if (contains(BACK_BUTTON, x, y)) {
      this.nav.showMenu();
      return;
    }
    const stage = this.stageAt(x, y);
    if (stage !== null) this.nav.startGame('puzzle', stage);
  }

  hover(x: number, y: number): boolean {
    return contains(BACK_BUTTON, x, y) || this.stageAt(x, y) !== null;
  }

  key(key: string): void {
    if (key === 'Escape') this.nav.showMenu();
    else if (key === 'Enter') this.nav.startGame('puzzle', Math.min(this.furthest, RANDOM_STAGE_NUMBER));
  }
}
