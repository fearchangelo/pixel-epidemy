import { Board } from '../game/board';
import { COLORS } from '../game/colors';
import {
  drawBackground,
  drawBoardTiles,
  drawCenteredText,
  drawPanel,
  drawParagraph,
  drawPowerUpButton,
  drawRetryButton,
  drawSelection,
  drawText,
  drawTile,
  drawUndoButton,
  drawWell,
  TEXT_GOLD,
} from '../render/draw';
import { VIEW_W } from '../render/layout';
import type { Navigator, Screen } from './screen';

type Ctx = CanvasRenderingContext2D;

const MINI = 28;

function drawMiniBoard(ctx: Ctx, rows: string[], x: number, y: number): void {
  const board = Board.fromRows(rows);
  const size = board.width * MINI;
  drawWell(ctx, { x: x - 4, y: y - 4, w: size + 8, h: size + 8 });
  drawBoardTiles(ctx, board, x, y, MINI);
}

function drawArrow(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.fillStyle = TEXT_GOLD;
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x + 16, y - 8);
  ctx.lineTo(x + 16, y - 16);
  ctx.lineTo(x + 30, y);
  ctx.lineTo(x + 16, y + 16);
  ctx.lineTo(x + 16, y + 8);
  ctx.lineTo(x, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const BEFORE = ['RRBBW', 'RGGBW', 'YGGBB', 'YYGKB', 'WYKKR'];
const AFTER_TAP = ['RRBBW', 'RBBBW', 'YBBBB', 'YYBKB', 'WYKKR'];
const SOLVED = ['BBBBB', 'BBBBB', 'BBBBB', 'BBBBB', 'BBBBB'];
/** BEFORE with a blue bomb dropped on the center tile: the 3x3 square plus one tile out each side. */
const BOMBED = ['RRBBW', 'RBBBW', 'BBBBB', 'YBBBB', 'WYBKR'];
/** BEFORE with every green swapped to blue. */
const SWAPPED = ['RRBBW', 'RBBBW', 'YBBBB', 'YYBKB', 'WYKKR'];

interface Page {
  title: string;
  text: string;
  illustrate: (ctx: Ctx, y: number) => void;
}

// The original tutorial was three images that did not survive; these pages describe the same rules.
const PAGES: Page[] = [
  {
    title: 'The goal',
    text: 'Make the whole board a single color before you run out of plays or time.',
    illustrate(ctx, y) {
      drawMiniBoard(ctx, BEFORE, 60, y);
      drawArrow(ctx, 225, y + 70);
      drawMiniBoard(ctx, SOLVED, 280, y);
    },
  },
  {
    title: 'Making a play',
    text: 'Pick a color at the bottom, then tap any tile. That tile and every tile of its color touching it (not diagonally) turn into the color you picked.',
    illustrate(ctx, y) {
      const pickerX = VIEW_W / 2 - (COLORS.length * 40) / 2;
      COLORS.forEach((c, i) => drawTile(ctx, pickerX + i * 40, y, 40, c));
      drawSelection(ctx, { x: pickerX + 3 * 40, y, w: 40, h: 40 });
      const boardsY = y + 70;
      drawMiniBoard(ctx, BEFORE, 60, boardsY);
      // Mark the tapped tile.
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(60 + 1.5 * MINI, boardsY + 1.5 * MINI, MINI * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawArrow(ctx, 225, boardsY + 70);
      drawMiniBoard(ctx, AFTER_TAP, 280, boardsY);
    },
  },
  {
    title: 'Plays and time',
    text: 'Each stage gives you a few plays. Puzzle mode has 30 untimed stages, then endless random boards. Quick Play is a big random board with 30 plays, 90 seconds and a par to beat. Undo takes back one play; the circle arrow restarts.',
    illustrate(ctx, y) {
      drawText(ctx, 'Plays Left: 3', 70, y + 20, 22);
      drawText(ctx, 'Time Left: 90.0', 70, y + 60, 22);
      drawUndoButton(ctx, { x: 310, y: y + 10, w: 50, h: 50 }, true);
      drawRetryButton(ctx, { x: 370, y: y + 10, w: 50, h: 50 });
    },
  },
  {
    title: 'Power-ups',
    text: 'Quick Play gives you 2 bombs and 1 swap per board. Tap a power-up, then a tile. Bomb: the 3x3 square around the tile, plus one tile out from each side, takes your color. Swap: every tile of that tile\u2019s color becomes your color. Each use costs a play.',
    illustrate(ctx, y) {
      drawPowerUpButton(ctx, { x: 110, y, w: 50, h: 50 }, 'bomb', 2, false);
      drawPowerUpButton(ctx, { x: 320, y, w: 50, h: 50 }, 'swap', 1, false);
      const boardsY = y + 70;
      drawMiniBoard(ctx, BEFORE, 60, boardsY);
      drawMiniBoard(ctx, BOMBED, 60, boardsY + 160);
      drawMiniBoard(ctx, BEFORE, 280, boardsY);
      drawMiniBoard(ctx, SWAPPED, 280, boardsY + 160);
      drawText(ctx, 'bomb at center', 60, boardsY + 150, 14, { color: '#9aa3c0', shadow: 0 });
      drawText(ctx, 'swap green', 280, boardsY + 150, 14, { color: '#9aa3c0', shadow: 0 });
    },
  },
];

export class TutorialScreen implements Screen {
  private page = 0;

  constructor(private readonly nav: Navigator) {}

  update(): void {}

  draw(ctx: Ctx): void {
    const page = PAGES[this.page];
    drawBackground(ctx);
    drawPanel(ctx, { x: 20, y: 20, w: 440, h: 760 }, 18);
    drawCenteredText(ctx, 'How to play', 80, 28, { shadow: 3, stretch: 1.15 });
    drawCenteredText(ctx, `${this.page + 1} / ${PAGES.length}  ${page.title}`, 125, 18);
    const textEnd = drawParagraph(ctx, page.text, 185, 370, 18);
    page.illustrate(ctx, Math.max(textEnd + 30, 330));
    const last = this.page === PAGES.length - 1;
    drawCenteredText(ctx, last ? 'Tap to finish' : 'Tap to continue', 740, 18);
  }

  pointer(): void {
    this.advance();
  }

  hover(): boolean {
    return true;
  }

  key(key: string): void {
    if (key === 'Escape') this.nav.showMenu();
    else this.advance();
  }

  private advance(): void {
    if (this.page < PAGES.length - 1) this.page++;
    else this.nav.showMenu();
  }
}
