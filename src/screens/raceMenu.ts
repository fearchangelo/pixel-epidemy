import { loadIdentity, rerollName } from '../game/identity';
import { RACE_PLAYS, RACE_SIZE, RACE_TIME_MS } from '../game/race';
import { drawBackground, drawButton, drawCenteredText, drawParagraph, TEXT_BODY, TEXT_MUTED } from '../render/draw';
import { contains, type Rect } from '../render/layout';
import { promptRoomCode } from '../ui/codePrompt';
import type { Navigator, Screen } from './screen';

const CREATE_BUTTON: Rect = { x: 90, y: 330, w: 300, h: 64 };
const JOIN_BUTTON: Rect = { x: 90, y: 410, w: 300, h: 64 };
const NAME_BUTTON: Rect = { x: 130, y: 560, w: 220, h: 44 };
const BACK_BUTTON: Rect = { x: 20, y: 736, w: 120, h: 44 };

/** Race entry: create a room or join one with a code. */
export class RaceMenuScreen implements Screen {
  private name = loadIdentity().name;
  private prompting = false;

  constructor(private readonly nav: Navigator) {}

  update(): void {}

  draw(ctx: CanvasRenderingContext2D): void {
    drawBackground(ctx);
    drawCenteredText(ctx, 'Race', 110, 44, { shadow: 3, stretch: 1.15 });
    drawParagraph(
      ctx,
      `Up to 4 players get the same ${RACE_SIZE}×${RACE_SIZE} board. Flood it in the fewest plays: ${RACE_PLAYS} plays, ${RACE_TIME_MS / 1000} seconds. Friends can watch live.`,
      170,
      380,
      17,
      TEXT_BODY,
    );
    drawButton(ctx, CREATE_BUTTON, 'Create room', 26);
    drawButton(ctx, JOIN_BUTTON, 'Join with code', 26);
    drawParagraph(ctx, `You race as ${this.name}`, 535, 380, 17, TEXT_MUTED);
    drawButton(ctx, NAME_BUTTON, 'New name', 18);
    drawButton(ctx, BACK_BUTTON, 'Back', 20);
  }

  private async join(): Promise<void> {
    if (this.prompting) return;
    this.prompting = true;
    const code = await promptRoomCode();
    this.prompting = false;
    if (code) this.nav.startRace({ kind: 'join', code });
  }

  pointer(x: number, y: number): void {
    if (this.prompting) return;
    if (contains(CREATE_BUTTON, x, y)) this.nav.startRace({ kind: 'create' });
    else if (contains(JOIN_BUTTON, x, y)) void this.join();
    else if (contains(NAME_BUTTON, x, y)) this.name = rerollName().name;
    else if (contains(BACK_BUTTON, x, y)) this.nav.showMenu();
  }

  hover(x: number, y: number): boolean {
    return [CREATE_BUTTON, JOIN_BUTTON, NAME_BUTTON, BACK_BUTTON].some((r) => contains(r, x, y));
  }

  key(key: string): void {
    if (this.prompting) return;
    if (key === 'Escape') this.nav.showMenu();
    else if (key === '1') this.nav.startRace({ kind: 'create' });
    else if (key === '2') void this.join();
  }
}
