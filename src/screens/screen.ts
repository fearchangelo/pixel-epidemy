import type { GameMode } from '../game/session';

export interface Screen {
  update(msElapsed: number, ctx: CanvasRenderingContext2D): void;
  draw(ctx: CanvasRenderingContext2D): void;
  /** A tap or click, in 480x800 view coordinates. */
  pointer(x: number, y: number): void;
  key?(key: string): void;
}

export interface Navigator {
  showMenu(): void;
  startGame(mode: GameMode): void;
  showTutorial(): void;
}
