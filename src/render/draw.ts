import type { Board } from '../game/board';
import { fadeProgress } from '../game/board';
import { COLORS, type Color } from '../game/colors';
import { VIEW_H, VIEW_W, type Rect } from './layout';

type Ctx = CanvasRenderingContext2D;

/** The original drew all game text in this yellow with a black shadow. */
export const TEXT_YELLOW = 'rgb(255, 242, 0)';
/** The original used the Molot font; Russo One is a close free match, with system fallbacks. */
const TITLE_FONT = '"Russo One", "Molot", Impact, "Arial Black", sans-serif';
const BODY_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
/** The original stretched text horizontally by 1.5x. */
const TEXT_SCALE_X = 1.5;

/** Canvas shadows ignore the transform, so they are scaled by hand. Set once per frame. */
let pixelScale = 1;
export function setPixelScale(scale: number): void {
  pixelScale = scale;
}

// ---------- Text ----------

export function measureText(ctx: Ctx, text: string, size: number): number {
  ctx.save();
  ctx.font = `${size}px ${TITLE_FONT}`;
  const width = ctx.measureText(text).width * TEXT_SCALE_X;
  ctx.restore();
  return width;
}

/** Game-style text: Molot-like font, stretched, yellow, with a drop shadow. y is the baseline. */
export function drawText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  shadowBlur = 5,
  shadowOffset = 1,
  color = TEXT_YELLOW,
): void {
  ctx.save();
  ctx.font = `${size}px ${TITLE_FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = shadowBlur * pixelScale;
  ctx.shadowOffsetX = shadowOffset * pixelScale;
  ctx.shadowOffsetY = shadowOffset * pixelScale;
  ctx.translate(x, y);
  ctx.scale(TEXT_SCALE_X, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function drawCenteredText(
  ctx: Ctx,
  text: string,
  y: number,
  size: number,
  shadowBlur = 5,
  shadowOffset = 1,
  color = TEXT_YELLOW,
): void {
  drawText(ctx, text, VIEW_W / 2 - measureText(ctx, text, size) / 2, y, size, shadowBlur, shadowOffset, color);
}

/** Plain readable text, word-wrapped and centered. Returns the y after the last line. */
export function drawParagraph(
  ctx: Ctx,
  text: string,
  y: number,
  maxWidth: number,
  size = 18,
  color = '#e8ecf6',
): number {
  ctx.save();
  ctx.font = `600 ${size}px ${BODY_FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const lineHeight = Math.round(size * 1.4);
  let line = '';
  for (const word of text.split(' ')) {
    const attempt = line ? `${line} ${word}` : word;
    if (ctx.measureText(attempt).width > maxWidth && line) {
      ctx.fillText(line, VIEW_W / 2, y);
      y += lineHeight;
      line = word;
    } else {
      line = attempt;
    }
  }
  if (line) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += lineHeight;
  }
  ctx.restore();
  return y;
}

// ---------- Tiles ----------

const TILE_BASE: Record<Color, string> = {
  R: '#e3262d',
  Y: '#ffd60a',
  G: '#2ecc40',
  B: '#2563eb',
  K: '#2b2b33',
  W: '#f2f2f2',
};

function mix(hex: string, toward: number, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = (n >> shift) & 0xff;
    return Math.round(c + (toward - c) * amount);
  };
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

const TILE_SHADES = Object.fromEntries(
  COLORS.map((c) => [
    c,
    { base: TILE_BASE[c], light: mix(TILE_BASE[c], 255, 0.5), dark: mix(TILE_BASE[c], 0, 0.4) },
  ]),
) as Record<Color, { base: string; light: string; dark: string }>;

/** A beveled pixel tile, like the original pix_*.png images. */
export function drawTile(ctx: Ctx, x: number, y: number, size: number, color: Color, alpha = 1): void {
  if (alpha <= 0) return;
  const shades = TILE_SHADES[color];
  const bevel = Math.max(2, Math.round(size * 0.1));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = shades.dark;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = shades.light;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size - bevel, y + bevel);
  ctx.lineTo(x + bevel, y + size - bevel);
  ctx.lineTo(x, y + size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shades.base;
  ctx.fillRect(x + bevel, y + bevel, size - 2 * bevel, size - 2 * bevel);
  const gloss = ctx.createLinearGradient(0, y + bevel, 0, y + size - bevel);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
  gloss.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
  ctx.fillStyle = gloss;
  ctx.fillRect(x + bevel, y + bevel, size - 2 * bevel, size - 2 * bevel);
  ctx.restore();
}

/** Draws a board's tiles, cross-fading repainted tiles from their previous color. */
export function drawBoardTiles(ctx: Ctx, board: Board, originX: number, originY: number, size: number): void {
  board.forEachTile((tile, x, y) => {
    const px = originX + x * size;
    const py = originY + y * size;
    const progress = fadeProgress(tile);
    if (progress < 1) drawTile(ctx, px, py, size, tile.previous);
    drawTile(ctx, px, py, size, tile.color, progress);
  });
}

// ---------- Chrome ----------

let backgroundPattern: CanvasPattern | null = null;

function getBackgroundPattern(ctx: Ctx): CanvasPattern | null {
  if (backgroundPattern) return backgroundPattern;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 40;
  const t = tile.getContext('2d');
  if (!t) return null;
  t.fillStyle = 'rgba(255, 255, 255, 0.025)';
  t.fillRect(0, 0, 20, 20);
  t.fillRect(20, 20, 20, 20);
  backgroundPattern = ctx.createPattern(tile, 'repeat');
  return backgroundPattern;
}

export function drawBackground(ctx: Ctx): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gradient.addColorStop(0, '#22284a');
  gradient.addColorStop(1, '#0b0d1c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pattern = getBackgroundPattern(ctx);
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

/** A dark panel with a steel rim, used for the board frame, the color panel and buttons. */
export function drawPanel(ctx: Ctx, rect: Rect, radius = 16): void {
  ctx.save();
  const rim = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  rim.addColorStop(0, '#b8c0d4');
  rim.addColorStop(0.5, '#5b6378');
  rim.addColorStop(1, '#30364a');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fill();
  const inner = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  inner.addColorStop(0, 'rgba(32, 38, 66, 0.97)');
  inner.addColorStop(1, 'rgba(16, 19, 36, 0.97)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.roundRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, Math.max(0, radius - 4));
  ctx.fill();
  ctx.restore();
}

/** A recessed well behind the board tiles. */
export function drawWell(ctx: Ctx, rect: Rect): void {
  ctx.save();
  ctx.fillStyle = '#05060c';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Yellow highlight around the selected color, like the original selected.png. */
export function drawSelection(ctx: Ctx, rect: Rect): void {
  ctx.save();
  ctx.strokeStyle = TEXT_YELLOW;
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(255, 242, 0, 0.8)';
  ctx.shadowBlur = 10 * pixelScale;
  ctx.beginPath();
  ctx.roundRect(rect.x - 5, rect.y - 3, rect.w + 10, rect.h + 6, 6);
  ctx.stroke();
  ctx.restore();
}

export function drawRetryButton(ctx: Ctx, rect: Rect): void {
  ctx.save();
  ctx.globalAlpha = 180 / 255; // the original drew the retry button slightly see-through
  drawPanel(ctx, rect, 10);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const r = rect.w * 0.26;
  ctx.strokeStyle = TEXT_YELLOW;
  ctx.fillStyle = TEXT_YELLOW;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI * 0.35, Math.PI * 1.45);
  ctx.stroke();
  // Arrow head at the end of the arc.
  const end = -Math.PI * 0.35;
  const ex = cx + r * Math.cos(end);
  const ey = cy + r * Math.sin(end);
  ctx.beginPath();
  ctx.moveTo(ex + 7, ey - 1);
  ctx.lineTo(ex - 3, ey - 7);
  ctx.lineTo(ex - 1, ey + 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawButton(ctx: Ctx, rect: Rect, label: string, size = 26): void {
  drawPanel(ctx, rect, 14);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 242, 0, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 10);
  ctx.stroke();
  ctx.restore();
  const width = measureText(ctx, label, size);
  drawText(ctx, label, rect.x + rect.w / 2 - width / 2, rect.y + rect.h / 2 + size * 0.36, size, 4, 1);
}

/** The "PIXEL EPIDEMY" title with a strip of tiles, used on the splash and menu screens. */
export function drawTitle(ctx: Ctx, y: number): void {
  const size = 34;
  const start = VIEW_W / 2 - (COLORS.length * size) / 2;
  COLORS.forEach((color, i) => drawTile(ctx, start + i * size, y - 120, size, color));
  drawCenteredText(ctx, 'PIXEL', y, 50, 16, 4);
  drawCenteredText(ctx, 'EPIDEMY', y + 58, 50, 16, 4);
}
