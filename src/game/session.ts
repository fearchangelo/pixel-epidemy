import { Board } from './board';
import type { Color } from './colors';
import type { Rng } from './random';
import { STAGES } from './stages';

export type GameMode = 'puzzle' | 'quick';
export type GameState = 'running' | 'won' | 'lost';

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

/** All the rules of one game: the board, plays, timer, and stage progression. */
export class GameSession {
  stageNumber: number;
  board!: Board;
  playsLeft = 0;
  timeLeftMs = 0;
  state: GameState = 'running';
  selectedColor: Color = 'R';
  msSinceFinished = 0;
  /** Goes up every time a stage (re)starts, so the view knows to reset its animations. */
  round = 0;

  constructor(
    readonly mode: GameMode,
    private readonly rng: Rng = Math.random,
  ) {
    this.stageNumber = mode === 'puzzle' ? 1 : RANDOM_STAGE_NUMBER;
    this.startStage();
  }

  get stageName(): string {
    return STAGES[this.stageNumber - 1]?.name ?? 'Random Stage';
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
    } else {
      this.board = Board.random(this.rng);
      this.playsLeft = RANDOM_STAGE_PLAYS;
    }
    this.timeLeftMs = TIME_LIMIT_MS;
    this.state = 'running';
    this.selectedColor = 'R';
    this.msSinceFinished = 0;
    this.round++;
  }

  selectColor(color: Color): void {
    if (this.state === 'running') this.selectedColor = color;
  }

  /** Paints the selected color at (x, y). Returns false when the play changed nothing. */
  play(x: number, y: number): boolean {
    if (this.state !== 'running') return false;
    if (this.board.paint(x, y, this.selectedColor) === 0) return false;

    this.playsLeft = Math.max(0, this.playsLeft - 1);
    if (this.board.isSolved()) {
      this.state = 'won';
      this.stageNumber = Math.min(this.stageNumber + 1, RANDOM_STAGE_NUMBER);
    } else if (this.playsLeft === 0) {
      this.state = 'lost';
    }
    return true;
  }

  /** Moves to the next stage after a win, or retries after a loss. */
  continue(): boolean {
    if (!this.canContinue) return false;
    this.startStage();
    return true;
  }

  tick(msElapsed: number): void {
    this.board.update(msElapsed);
    if (this.state === 'running') {
      this.timeLeftMs = Math.max(0, this.timeLeftMs - msElapsed);
      if (this.timeLeftMs === 0) this.state = 'lost';
    } else {
      this.msSinceFinished += msElapsed;
    }
  }
}
