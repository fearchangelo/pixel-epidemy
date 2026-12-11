/**
 * Daily Puzzle: the regular game screen on the day's seeded board, plus a global top 10.
 * A solve is sent to the server, which replays the plays before it counts them.
 */
import { loadIdentity } from '../game/identity';
import { GameClient } from '../net/client';
import type { DailyEntry, ServerMessage } from '../net/protocol';
import { drawButton, drawCenteredText, drawPanel, drawParagraph, drawText, TEXT_BODY, TEXT_GOLD, TEXT_MUTED } from '../render/draw';
import { contains, MENU_BUTTON, type Rect } from '../render/layout';
import { GameScreen } from './game';
import type { Navigator, Screen } from './screen';

/** Sits where Quick Play's power-ups go; the daily board has none. */
const TOP_BUTTON: Rect = { x: 65, y: 560, w: 130, h: 50 };
const OVERLAY: Rect = { x: 20, y: 20, w: 440, h: 440 };
/** Let the "You won!" banner show before the leaderboard covers it. */
const SHOW_BOARD_AFTER_WIN_MS = 1_400;

type Scores =
  | { status: 'idle' | 'loading' }
  | { status: 'offline'; message: string }
  | { status: 'ready'; top: DailyEntry[]; you: DailyEntry | null; total: number };

export class DailyScreen implements Screen {
  private readonly game: GameScreen;
  private client: GameClient | null = null;
  private scores: Scores = { status: 'idle' };
  private showScores = false;
  /** The round (board attempt) whose solve was already submitted. */
  private submittedRound = -1;
  private msSinceWin = 0;
  private lastSolvedPlays: number | null = null;

  constructor(nav: Navigator) {
    this.game = new GameScreen(nav, 'daily');
  }

  private get session() {
    return this.game.session;
  }

  private connect(): GameClient {
    if (this.client) return this.client;
    const client = new GameClient();
    client.on((message) => this.receive(message));
    this.client = client;
    return client;
  }

  private receive(message: ServerMessage): void {
    if (message.type === 'daily') {
      this.scores = { status: 'ready', top: message.top, you: message.you, total: message.total };
    } else if (message.type === 'error' && this.scores.status === 'loading') {
      this.scores = { status: 'offline', message: message.message };
    }
  }

  private requestScores(): void {
    const { id } = loadIdentity();
    this.scores = { status: 'loading' };
    this.connect().send({ action: 'dailyTop', day: this.session.day, playerId: id });
  }

  private submit(): void {
    const { id, name } = loadIdentity();
    this.scores = { status: 'loading' };
    this.connect().send({ action: 'dailySubmit', day: this.session.day, playerId: id, name, moves: this.session.moves });
  }

  update(msElapsed: number, ctx: CanvasRenderingContext2D): void {
    this.game.update(msElapsed, ctx);
    const s = this.session;
    if (this.client?.state === 'closed' && this.scores.status === 'loading') {
      this.scores = { status: 'offline', message: 'The leaderboard is offline right now.' };
    }
    if (s.state === 'won') {
      this.msSinceWin += msElapsed;
      if (this.submittedRound !== s.round) {
        this.submittedRound = s.round;
        this.lastSolvedPlays = s.playsUsed;
        this.submit();
      }
      if (this.msSinceWin > SHOW_BOARD_AFTER_WIN_MS) this.showScores = true;
    } else {
      this.msSinceWin = 0;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.game.draw(ctx);
    if (this.session.state === 'running') drawButton(ctx, TOP_BUTTON, 'Top 10', 20);
    if (this.showScores) this.drawScores(ctx);
  }

  private drawScores(ctx: CanvasRenderingContext2D): void {
    drawPanel(ctx, OVERLAY, 18);
    drawCenteredText(ctx, 'Daily top 10', 70, 30, { shadow: 3, stretch: 1.1 });
    const solvedNow = this.session.state === 'won';
    const subtitle = solvedNow && this.lastSolvedPlays !== null ? `You solved it in ${this.lastSolvedPlays} plays` : this.session.day;
    drawParagraph(ctx, subtitle, 98, 380, 15, TEXT_MUTED);

    const scores = this.scores;
    if (scores.status === 'offline') {
      drawParagraph(ctx, scores.message, 220, 360, 17, TEXT_BODY);
    } else if (scores.status !== 'ready') {
      drawParagraph(ctx, 'Loading…', 230, 380, 18, TEXT_BODY);
    } else if (scores.top.length === 0) {
      drawParagraph(ctx, 'No solves yet today. Be the first!', 230, 380, 18, TEXT_BODY);
    } else {
      scores.top.forEach((entry, i) => {
        const y = 136 + i * 27;
        const mine = scores.you !== null && entry.rank === scores.you.rank && entry.name === scores.you.name;
        const color = mine ? TEXT_GOLD : TEXT_BODY;
        drawText(ctx, `${entry.rank}.`, 60, y, 18, { color, shadow: 0 });
        drawText(ctx, entry.name, 100, y, 18, { color, shadow: 0, stretch: 1 });
        drawText(ctx, `${entry.plays}`, 395, y, 18, { color, shadow: 0 });
      });
      const footer = scores.you
        ? `Your best: ${scores.you.plays} plays, #${scores.you.rank} of ${scores.total}`
        : `${scores.total} solved today`;
      drawParagraph(ctx, footer, 420, 380, 15, TEXT_MUTED);
    }
    drawParagraph(ctx, solvedNow ? 'Tap to try for fewer plays' : 'Tap to close', 447, 380, 14, TEXT_MUTED);
  }

  pointer(x: number, y: number): void {
    if (this.showScores && !contains(MENU_BUTTON, x, y)) {
      this.showScores = false;
      // Solved: the next tap after closing starts the same board again.
      if (this.session.state === 'won') this.session.continue();
      return;
    }
    if (this.session.state === 'running' && contains(TOP_BUTTON, x, y)) {
      this.requestScores();
      this.showScores = true;
      return;
    }
    if (contains(MENU_BUTTON, x, y)) this.client?.close();
    this.game.pointer(x, y);
  }

  hover(x: number, y: number): boolean {
    if (this.showScores) return true;
    return (this.session.state === 'running' && contains(TOP_BUTTON, x, y)) || this.game.hover(x, y);
  }

  key(key: string): void {
    if (this.showScores && (key === 'Escape' || key === 'Enter' || key === ' ')) {
      this.showScores = false;
      if (this.session.state === 'won' && key !== 'Escape') this.session.continue();
      return;
    }
    if (key === 'Escape') this.client?.close();
    this.game.key(key);
  }
}
