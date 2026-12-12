import { Board } from './board';
import type { Color } from './colors';
import { DAILY_PLAYS, DAILY_SIZE, dailySeed, seededBoard, utcDay, type Move } from './race';
import type { Rng } from './random';
import { greedyPlays } from './solver';
import { STAGES } from './stages';

/** puzzle: hand-made stages; quick: one big timed board with power-ups; daily: the day's seeded board, untimed. */
export type GameMode = 'puzzle' | 'quick' | 'daily';
export type GameState = 'running' | 'won' | 'lost';

/**
 * Power-ups. Using one costs a play, like a normal tap, and one item.
 * - bomb: the 3x3 square around the tapped tile, plus one tile beyond each side, takes the
 *   selected color, groups ignored.
 * - swap: every tile of the tapped tile's color becomes the selected color, board-wide.
 */
export type PowerUp = 'bomb' | 'swap';
export const POWER_UPS: readonly PowerUp[] = ['bomb', 'swap'];
export type Inventory = Record<PowerUp, number>;

/** Random boards are timed; the hand-made puzzles are not. */
export const TIME_LIMIT_MS = 90_000;
/** After a win or loss, taps are ignored for this long so the result can be read. */
export const RESULT_DELAY_MS = 2_000;
/** The endless random stage comes after the hand-made ones. */
export const RANDOM_STAGE_NUMBER = STAGES.length + 1;
/** Puzzle mode's endless stages: classic 10x10 boards, no power-ups. */
export const RANDOM_STAGE_PLAYS = 22;
/** Quick Play: a bigger board with a kit of power-ups. */
export const QUICK_BOARD_SIZE = 16;
export const QUICK_PLAYS = 30;
export const QUICK_KIT: Readonly<Inventory> = { bomb: 2, swap: 1 };
const EMPTY_KIT: Readonly<Inventory> = { bomb: 0, swap: 0 };

/** "Time Left" display format from the original: seconds with one decimal, at least two digits. */
export function formatTime(ms: number): string {
  return (Math.max(0, ms) / 1000).toFixed(1).padStart(4, '0');
}

interface Snapshot {
  rows: string[];
  moves: number;
  playsLeft: number;
  playsUsed: number;
  inventory: Inventory;
}

/** All the rules of one game: the board, plays, power-ups, timer, undo, and stage progression. */
export class GameSession {
  stageNumber: number;
  board!: Board;
  playsLeft = 0;
  playsUsed = 0;
  timeLeftMs = 0;
  /** Plays a greedy bot (no power-ups) needs on this board; null on hand-made stages. */
  par: number | null = null;
  inventory: Inventory = { ...EMPTY_KIT };
  /** Power-up that the next tap will use, if any. */
  armed: PowerUp | null = null;
  state: GameState = 'running';
  selectedColor: Color = 'R';
  msSinceFinished = 0;
  /** Goes up every time a stage (re)starts, so the view knows to reset its animations. */
  round = 0;
  /** Plays made on this board, in order (what the server replays to check a daily solve). */
  moves: Move[] = [];
  /** The UTC day a daily game is for, fixed when the game starts. */
  readonly day = utcDay(Date.now());
  private undoSnapshot: Snapshot | null = null;

  constructor(
    readonly mode: GameMode,
    private readonly rng: Rng = Math.random,
    startStage = 1,
  ) {
    this.stageNumber = mode === 'puzzle' ? Math.min(Math.max(1, startStage), RANDOM_STAGE_NUMBER) : RANDOM_STAGE_NUMBER;
    this.startStage();
  }

  get stageName(): string {
    if (this.mode === 'daily') return `Daily Puzzle ${this.day}`;
    return STAGES[this.stageNumber - 1]?.name ?? 'Random Stage';
  }

  get isRandomStage(): boolean {
    return this.stageNumber >= RANDOM_STAGE_NUMBER;
  }

  /** Only random boards run against the clock. */
  get timed(): boolean {
    return this.isRandomStage && this.mode !== 'daily';
  }

  /** Whether this game has power-ups at all (only Quick Play does). */
  get hasPowerUps(): boolean {
    return this.mode === 'quick';
  }

  get canUndo(): boolean {
    return this.state === 'running' && this.undoSnapshot !== null;
  }

  /** True once the game is over and the result delay has passed. */
  get canContinue(): boolean {
    return this.state !== 'running' && this.msSinceFinished > RESULT_DELAY_MS;
  }

  /** (Re)starts the current stage from scratch. */
  startStage(): void {
    const stage = STAGES[this.stageNumber - 1];
    if (stage) {
      this.board = Board.fromRows(stage.rows);
      this.playsLeft = stage.plays;
      this.par = null;
    } else if (this.mode === 'daily') {
      this.board = seededBoard(dailySeed(this.day), DAILY_SIZE);
      this.playsLeft = DAILY_PLAYS;
      this.par = greedyPlays(this.board);
    } else if (this.mode === 'quick') {
      this.board = Board.random(this.rng, QUICK_BOARD_SIZE, QUICK_BOARD_SIZE);
      this.playsLeft = QUICK_PLAYS;
      this.par = greedyPlays(this.board);
    } else {
      this.board = Board.random(this.rng);
      this.playsLeft = RANDOM_STAGE_PLAYS;
      this.par = greedyPlays(this.board);
    }
    this.inventory = { ...(this.hasPowerUps ? QUICK_KIT : EMPTY_KIT) };
    this.armed = null;
    this.playsUsed = 0;
    this.timeLeftMs = TIME_LIMIT_MS;
    this.state = 'running';
    this.selectedColor = 'R';
    this.msSinceFinished = 0;
    this.undoSnapshot = null;
    this.moves = [];
    this.round++;
  }

  selectColor(color: Color): void {
    if (this.state === 'running') this.selectedColor = color;
  }

  /** Arms a power-up for the next tap, or disarms it when it is already armed. */
  arm(powerUp: PowerUp): void {
    if (this.state !== 'running') return;
    if (this.armed === powerUp) this.armed = null;
    else if (this.inventory[powerUp] > 0) this.armed = powerUp;
  }

  /** The tiles a tap at (x, y) would repaint right now, given the armed power-up. */
  affectedTiles(x: number, y: number): Array<[number, number]> {
    if (!this.board.inBounds(x, y)) return [];
    switch (this.armed) {
      case 'bomb':
        return this.board.blastTiles(x, y);
      case 'swap':
        return this.board.tilesOfColor(this.board.colorAt(x, y));
      default:
        return this.board.groupOf(x, y);
    }
  }

  /** Would a tap at (x, y) change anything? */
  wouldChange(x: number, y: number): boolean {
    return this.affectedTiles(x, y).some(([tx, ty]) => this.board.colorAt(tx, ty) !== this.selectedColor);
  }

  /** Applies the selected color at (x, y), with the armed power-up if any. False if nothing changed. */
  play(x: number, y: number): boolean {
    if (this.state !== 'running' || !this.board.inBounds(x, y)) return false;
    const snapshot: Snapshot = {
      rows: this.board.toRows(),
      moves: this.moves.length,
      playsLeft: this.playsLeft,
      playsUsed: this.playsUsed,
      inventory: { ...this.inventory },
    };
    const changed =
      this.armed === 'bomb'
        ? this.board.paintBlast(x, y, this.selectedColor)
        : this.armed === 'swap'
          ? this.board.replaceColor(this.board.colorAt(x, y), this.selectedColor)
          : this.board.paint(x, y, this.selectedColor);
    if (changed === 0) return false;

    this.moves.push({ x, y, color: this.selectedColor });
    if (this.armed) {
      this.inventory[this.armed]--;
      this.armed = null;
    }
    this.undoSnapshot = snapshot;
    this.playsUsed++;
    this.playsLeft = Math.max(0, this.playsLeft - 1);
    if (this.board.isSolved()) this.state = 'won';
    else if (this.playsLeft === 0) this.state = 'lost';
    return true;
  }

  /** Takes back the last play, power-up included. One step only; the clock keeps running. */
  undo(): boolean {
    if (!this.canUndo) return false;
    const { rows, moves, playsLeft, playsUsed, inventory } = this.undoSnapshot!;
    this.board.restore(rows);
    this.moves.length = moves;
    this.playsLeft = playsLeft;
    this.playsUsed = playsUsed;
    this.inventory = { ...inventory };
    this.armed = null;
    this.undoSnapshot = null;
    return true;
  }

  /** Moves to the next stage after a win, or retries after a loss. */
  continue(): boolean {
    if (!this.canContinue) return false;
    if (this.state === 'won') this.stageNumber = Math.min(this.stageNumber + 1, RANDOM_STAGE_NUMBER);
    this.startStage();
    return true;
  }

  tick(msElapsed: number): void {
    this.board.update(msElapsed);
    if (this.state === 'running') {
      if (!this.timed) return;
      this.timeLeftMs = Math.max(0, this.timeLeftMs - msElapsed);
      if (this.timeLeftMs === 0) this.state = 'lost';
    } else {
      this.msSinceFinished += msElapsed;
    }
  }
}
