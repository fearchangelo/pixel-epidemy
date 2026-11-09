import { drawText, measureText, type TextStyle } from './draw';
import { FONT_BIG, FONT_SMALL, VIEW_H, VIEW_W } from './layout';

type Ctx = CanvasRenderingContext2D;

interface FloatingTextOptions {
  startX: number;
  y: number;
  size: number;
  style: TextStyle;
}

/** Text that slides in from the left, slowing slightly, and stops in the center. */
export class FloatingText {
  private x: number;
  private speed = VIEW_W / 2.4;
  private accel = -VIEW_W / 96;

  constructor(
    readonly text: string,
    private readonly options: FloatingTextOptions,
  ) {
    this.x = options.startX;
  }

  static stageName(text: string): FloatingText {
    // The original used y = height / 26.66 (30); 50 keeps it inside the frame drawn here.
    return new FloatingText(text, { startX: -VIEW_W / 1.6, y: 50, size: FONT_SMALL, style: {} });
  }

  static result(text: string): FloatingText {
    return new FloatingText(text, {
      startX: -VIEW_W / 1.2,
      y: VIEW_H / 4,
      size: FONT_BIG,
      style: { shadow: 4, stretch: 1.15 },
    });
  }

  static touchToContinue(text: string): FloatingText {
    return new FloatingText(text, {
      startX: -VIEW_W / 1.2,
      y: Math.floor(VIEW_H / 2.66),
      size: FONT_SMALL,
      style: { shadow: 3 },
    });
  }

  update(ctx: Ctx, msElapsed: number): void {
    const t = msElapsed / 1000;
    this.speed += this.accel * t;
    this.x += this.speed * t;
    const centered = VIEW_W / 2 - measureText(ctx, this.text, this.options.size, this.options.style.stretch) / 2;
    if (this.x >= centered) {
      this.x = centered;
      this.speed = 0;
      this.accel = 0;
    }
  }

  draw(ctx: Ctx): void {
    const { y, size, style } = this.options;
    drawText(ctx, this.text, this.x, y, size, style);
  }
}
