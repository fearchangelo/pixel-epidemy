import { drawBackground, drawButton, drawParagraph, drawTitle } from '../render/draw';
import { contains, type Rect } from '../render/layout';
import type { Navigator, Screen } from './screen';

interface MenuButton {
  label: string;
  rect: Rect;
  action: (nav: Navigator) => void;
}

// Same order as the original menu layout. Its Quit button is left out: a web page can't close itself.
const BUTTONS: MenuButton[] = [
  { label: 'Puzzle', rect: { x: 90, y: 380, w: 300, h: 72 }, action: (nav) => nav.startGame('puzzle') },
  { label: 'Quick Play', rect: { x: 90, y: 472, w: 300, h: 72 }, action: (nav) => nav.startGame('quick') },
  { label: 'Tutorial', rect: { x: 90, y: 564, w: 300, h: 72 }, action: (nav) => nav.showTutorial() },
];

export class MenuScreen implements Screen {
  constructor(private readonly nav: Navigator) {}

  update(): void {}

  draw(ctx: CanvasRenderingContext2D): void {
    drawBackground(ctx);
    drawTitle(ctx, 230);
    for (const button of BUTTONS) drawButton(ctx, button.rect, button.label);
    drawParagraph(ctx, 'Puzzle: 15 stages, then endless random boards. Quick Play: one random board.', 690, 380, 15, '#9aa3c0');
  }

  pointer(x: number, y: number): void {
    BUTTONS.find((b) => contains(b.rect, x, y))?.action(this.nav);
  }

  key(key: string): void {
    const index = Number(key) - 1;
    BUTTONS[index]?.action(this.nav);
  }
}
