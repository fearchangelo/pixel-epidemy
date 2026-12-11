import type { GameMode } from '../game/session';
import type { RaceIntent } from './race';

export interface Screen {
  update(msElapsed: number, ctx: CanvasRenderingContext2D): void;
  draw(ctx: CanvasRenderingContext2D): void;
  /** A tap or click, in 480x800 view coordinates. */
  pointer(x: number, y: number): void;
  /**
   * Mouse moved (not fired for touch). Returns true when something clickable is under
   * the pointer so the app can show a hand cursor. Called with (-1, -1) when the mouse leaves.
   */
  hover?(x: number, y: number): boolean;
  key?(key: string): void;
}

export interface Navigator {
  showMenu(): void;
  showStageSelect(): void;
  /** Starts a game; `startStage` only applies to puzzle mode. */
  startGame(mode: GameMode, startStage?: number): void;
  showTutorial(): void;
  showRaceMenu(): void;
  startRace(intent: RaceIntent): void;
}
