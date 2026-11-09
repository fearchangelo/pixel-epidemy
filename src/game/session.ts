import { Board } from './board';
import type { Color } from './colors';
import type { Rng } from './random';
import { greedyPlays } from './solver';
import { STAGES } from './stages';

export type GameMode = 'puzzle' | 'quick';
export type GameState = 'running' | 'won' | 'lost';

/** Random boards are timed; the hand-made puzzles are not. */
export const TIME_LIMIT_MS = 90_000;
/** After a win or loss, taps are ignored for this long so the result can be read. */
export const RESULT_DELAY_MS = 2_000;
/** The endless random stage comes after the hand-made ones. */
export const RANDOM_STAGE_NUMBER = STAGES.length + 1;
export const RANDOM_STAGE_PLAYS = 22;

/** "Time Left" display format from the original: seconds with one decimal, at least two digits. */
export function formatTime(ms: number): string {
  return (Math.max(0, ms) / 1000).toFixed(1).padStart(4, '0');
}

interface Snapshot {
  rows: string[];
  playsLeft: number;
  playsUsed: number;
}

/** All the rules of one game: the board, plays, timer, undo, and stage progression. */
export class GameSession {
  stageNumber: number;
  board!: Board;
  playsLeft = 0;
  playsUsed = 0;
  timeLeftMs = 0;
  /** Plays a greedy bot needs on this board; null on hand-made stages. */
  par: number | null = null;
  state: GameState = 'running';
  selectedColor: Color = 'R';
  msSinceFinished = 0;
  /** Goes up every time a stage (re)starts, so the view knows to reset its animations. */
  round = 0;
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
    return STAGES[this.stageNumber - 1]?.name ?? 'Random Stage';
  }

  get isRandomStage(): boolean {
    return this.stageNumber >= RANDOM_STAGE_NUMBER;
  }

  /** Only random boards run against the clock. */
  get timed(): boolean {
    return this.isRandomStage;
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
    } else {
      this.board = Board.random(this.rng);
      this.playsLeft = RANDOM_STAGE_PLAYS;
      this.par = greedyPlays(this.board);
    }
    this.playsUsed = 0;
    this.timeLeftMs = TIME_LIMIT_MS;
    this.state = 'running';
    this.selectedColor = 'R';
    this.msSinceFinished = 0;
    this.undoSnapshot = null;
    this.round++;
  }

  selectColor(color: Color): void {
    if (this.state === 'running') this.selectedColor = color;
  }

  /** Paints the selected color at (x, y). Returns false when the play changed nothing. */
  play(x: number, y: number): boolean {
    if (this.state !== 'running') return false;
    const snapshot: Snapshot = { rows: this.board.toRows(), playsLeft: this.playsLeft, playsUsed: this.playsUsed };
    if (this.board.paint(x, y, this.selectedColor) === 0) return false;

    this.undoSnapshot = snapshot;
    this.playsUsed++;
    this.playsLeft = Math.max(0, this.playsLeft - 1);
    if (this.board.isSolved()) this.state = 'won';
    else if (this.playsLeft === 0) this.state = 'lost';
    return true;
  }

  /** Takes back the last play. One step only; the clock keeps running. */
  undo(): boolean {
    if (!this.canUndo) return false;
    const { rows, playsLeft, playsUsed } = this.undoSnapshot!;
    this.board.restore(rows);
    this.playsLeft = playsLeft;
    this.playsUsed = playsUsed;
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
