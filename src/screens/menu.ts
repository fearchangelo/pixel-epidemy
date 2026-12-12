import { RANDOM_STAGE_NUMBER } from '../game/session';
import { STAGES } from '../game/stages';
import { loadProgress, updateProgress, type Progress } from '../game/storage';
import { drawBackground, drawButton, drawParagraph, drawTitle, setSymbolsEnabled, TEXT_MUTED } from '../render/draw';
import { contains, VIEW_W, type Rect } from '../render/layout';
import type { Navigator, Screen } from './screen';

interface MenuButton {
  label: string;
  sublabel?: string;
  rect: Rect;
  action: (nav: Navigator) => void;
}

const BUTTON_W = 300;
const BUTTON_H = 58;
const BUTTON_GAP = 12;
/** The button block is centered on this y. */
const BUTTONS_CENTER_Y = 478;
const SYMBOLS_TOGGLE: Rect = { x: 130, y: 728, w: 220, h: 44 };

function puzzleSublabel(progress: Progress): string | undefined {
  if (progress.furthestStage >= RANDOM_STAGE_NUMBER) return `All ${STAGES.length} stages beaten`;
  if (progress.furthestStage > 1) return `Up to stage ${progress.furthestStage}`;
  return undefined;
}

/** Same order as the original menu. Its Quit button is left out: a web page can't close itself. */
function buildButtons(progress: Progress): MenuButton[] {
  const entries: Omit<MenuButton, 'rect'>[] = [
    { label: 'Puzzle', sublabel: puzzleSublabel(progress), action: (nav) => nav.showStageSelect() },
    { label: 'Quick Play', action: (nav) => nav.startGame('quick') },
    { label: 'Daily Puzzle', sublabel: 'Same board for everyone today', action: (nav) => nav.startGame('daily') },
    { label: 'Race', sublabel: 'Up to 4 players, live', action: (nav) => nav.showRaceMenu() },
    { label: 'Tutorial', action: (nav) => nav.showTutorial() },
  ];
  const total = entries.length * BUTTON_H + (entries.length - 1) * BUTTON_GAP;
  const top = Math.round(BUTTONS_CENTER_Y - total / 2);
  return entries.map((entry, i) => ({
    ...entry,
    rect: { x: (VIEW_W - BUTTON_W) / 2, y: top + i * (BUTTON_H + BUTTON_GAP), w: BUTTON_W, h: BUTTON_H },
  }));
}

export class MenuScreen implements Screen {
  private progress = loadProgress();
  private readonly buttons = buildButtons(this.progress);

  constructor(private readonly nav: Navigator) {}

  update(): void {}

  draw(ctx: CanvasRenderingContext2D): void {
    drawBackground(ctx);
    drawTitle(ctx, 230);
    for (const button of this.buttons) drawButton(ctx, button.rect, button.label, 26, button.sublabel);
    let y = 665;
    y = drawParagraph(ctx, `${STAGES.length} puzzle stages, a daily board with a global top 10, and live races with friends.`, y, 380, 15, TEXT_MUTED);
    if (this.progress.quickBest !== null) {
      drawParagraph(ctx, `Quick Play best: ${this.progress.quickBest} plays`, y + 4, 380, 15, TEXT_MUTED);
    }
    drawButton(ctx, SYMBOLS_TOGGLE, `Color symbols: ${this.progress.symbols ? 'On' : 'Off'}`, 17);
  }

  private toggleSymbols(): void {
    this.progress = updateProgress((p) => ({ ...p, symbols: !p.symbols }));
    setSymbolsEnabled(this.progress.symbols);
  }

  pointer(x: number, y: number): void {
    if (contains(SYMBOLS_TOGGLE, x, y)) {
      this.toggleSymbols();
      return;
    }
    this.buttons.find((b) => contains(b.rect, x, y))?.action(this.nav);
  }

  hover(x: number, y: number): boolean {
    return contains(SYMBOLS_TOGGLE, x, y) || this.buttons.some((b) => contains(b.rect, x, y));
  }

  key(key: string): void {
    if (key === 's' || key === 'S') this.toggleSymbols();
    else this.buttons[Number(key) - 1]?.action(this.nav);
  }
}
