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

const COLS = 5;
const TILE = 72;
const GAP = 12;
const GRID_X = (VIEW_W - (COLS * TILE + (COLS - 1) * GAP)) / 2;
const GRID_Y = 200;
const ROWS = Math.ceil(STAGES.length / COLS);
const RANDOM_BUTTON: Rect = { x: 90, y: GRID_Y + ROWS * (TILE + GAP) + 24, w: 300, h: 64 };
const BACK_BUTTON: Rect = { x: 20, y: 736, w: 120, h: 44 };

function stageRect(index: number): Rect {
  return {
    x: GRID_X + (index % COLS) * (TILE + GAP),
    y: GRID_Y + Math.floor(index / COLS) * (TILE + GAP),
    w: TILE,
    h: TILE,
  };
}

/** Pick any stage up to the furthest one reached. Beaten stages get a check mark. */
export class StageSelectScreen implements Screen {
  private readonly furthest = loadProgress().furthestStage;

  constructor(private readonly nav: Navigator) {}

  update(): void {}

  private unlocked(stageNumber: number): boolean {
    return stageNumber <= this.furthest;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawBackground(ctx);
    drawCenteredText(ctx, 'Select stage', 90, 32, { shadow: 3, stretch: 1.15 });
    const hint = this.furthest > 1 ? 'Play any stage you have reached.' : 'Beat a stage to unlock the next one.';
    drawParagraph(ctx, hint, 135, 380, 15, TEXT_MUTED);

    STAGES.forEach((stage, i) => {
      const rect = stageRect(i);
      const unlocked = this.unlocked(stage.number);
      const beaten = stage.number < this.furthest;
      ctx.save();
      ctx.globalAlpha = unlocked ? 1 : 0.35;
      drawPanel(ctx, rect, 12);
      const label = String(stage.number);
      const size = 26;
      drawText(ctx, label, rect.x + rect.w / 2 - measureText(ctx, label, size) / 2, rect.y + rect.h / 2 + 9, size, {
        color: unlocked ? TEXT_GOLD : TEXT_MUTED,
        shadow: unlocked ? 2 : 0,
      });
      if (beaten) drawCheck(ctx, rect.x + rect.w - 14, rect.y + 14, 12, '#7ed491');
      if (stage.number === this.furthest && this.furthest <= STAGES.length) {
        ctx.strokeStyle = TEXT_GOLD;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 14);
        ctx.stroke();
      }
      ctx.restore();
    });

    const randomUnlocked = this.unlocked(RANDOM_STAGE_NUMBER);
    ctx.save();
    ctx.globalAlpha = randomUnlocked ? 1 : 0.45;
    drawButton(ctx, RANDOM_BUTTON, 'Random stages', 24, randomUnlocked ? 'Endless, timed' : `Beat stage ${STAGES.length} to unlock`);
    ctx.restore();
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
    if (stage !== null && this.unlocked(stage)) this.nav.startGame('puzzle', stage);
  }

  hover(x: number, y: number): boolean {
    if (contains(BACK_BUTTON, x, y)) return true;
    const stage = this.stageAt(x, y);
    return stage !== null && this.unlocked(stage);
  }

  key(key: string): void {
    if (key === 'Escape') this.nav.showMenu();
    else if (key === 'Enter') this.nav.startGame('puzzle', Math.min(this.furthest, RANDOM_STAGE_NUMBER));
  }
}
