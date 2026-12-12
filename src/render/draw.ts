import type { Board } from '../game/board';
import { fadeProgress } from '../game/board';
import { COLORS, type Color } from '../game/colors';
import { VIEW_H, VIEW_W, type Rect } from './layout';

type Ctx = CanvasRenderingContext2D;

/**
 * Palette. The original used pure RGB primaries and a saturated yellow with heavy
 * black glows; these are the same hues, tempered so the board doesn't vibrate and
 * text reads without halos.
 */
export const TEXT_GOLD = '#f2d060';
export const TEXT_MUTED = '#9aa3c0';
export const TEXT_BODY = '#e6e9f2';

const TILE_BASE: Record<Color, string> = {
  R: '#dd4b47',
  Y: '#f0c54a',
  G: '#4fb86a',
  B: '#4b7fe0',
  K: '#3b3f4f',
  W: '#ebedf2',
};

/** The original used the Molot font; Russo One is a close free match, with system fallbacks. */
const TITLE_FONT = '"Russo One", "Molot", Impact, "Arial Black", sans-serif';
const BODY_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Canvas shadows ignore the transform, so they are scaled by hand. Set once per frame. */
let pixelScale = 1;
export function setPixelScale(scale: number): void {
  pixelScale = scale;
}

/** When on, every tile carries a shape unique to its color (for color-vision deficiency). */
let symbolsEnabled = false;
export function setSymbolsEnabled(on: boolean): void {
  symbolsEnabled = on;
}

// ---------- Text ----------

export interface TextStyle {
  color?: string;
  /** Drop shadow offset in view pixels; 0 for none. */
  shadow?: number;
  /** Horizontal stretch. The original stretched everything 1.5x; titles here use a little. */
  stretch?: number;
}

const DEFAULT_STYLE: Required<TextStyle> = { color: TEXT_GOLD, shadow: 2, stretch: 1.05 };

export function measureText(ctx: Ctx, text: string, size: number, stretch = DEFAULT_STYLE.stretch): number {
  ctx.save();
  ctx.font = `${size}px ${TITLE_FONT}`;
  const width = ctx.measureText(text).width * stretch;
  ctx.restore();
  return width;
}

/** Display text in the game's title font. y is the baseline. */
export function drawText(ctx: Ctx, text: string, x: number, y: number, size: number, style: TextStyle = {}): void {
  const { color, shadow, stretch } = { ...DEFAULT_STYLE, ...style };
  ctx.save();
  ctx.font = `${size}px ${TITLE_FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  if (shadow > 0) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = shadow * pixelScale;
    ctx.shadowOffsetX = shadow * pixelScale;
    ctx.shadowOffsetY = shadow * pixelScale;
  }
  ctx.translate(x, y);
  ctx.scale(stretch, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function drawCenteredText(ctx: Ctx, text: string, y: number, size: number, style: TextStyle = {}): void {
  const stretch = style.stretch ?? DEFAULT_STYLE.stretch;
  drawText(ctx, text, VIEW_W / 2 - measureText(ctx, text, size, stretch) / 2, y, size, style);
}

/** Plain readable text, word-wrapped and centered. Returns the y after the last line. */
export function drawParagraph(ctx: Ctx, text: string, y: number, maxWidth: number, size = 18, color = TEXT_BODY): number {
  ctx.save();
  ctx.font = `500 ${size}px ${BODY_FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const lineHeight = Math.round(size * 1.45);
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

/** Gap between tiles, so same-color groups read as one shape with a faint grid. */
const TILE_GAP = 1.5;

/** A flat, slightly lit tile. Groups of the same color read as regions, which is what the game is about. */
export function drawTile(ctx: Ctx, x: number, y: number, size: number, color: Color, alpha = 1): void {
  if (alpha <= 0) return;
  if (size < 12) {
    // Miniature boards (other players in a race): flat squares, so regions read as shapes, not dots.
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = TILE_BASE[color];
    ctx.fillRect(x, y, size, size);
    ctx.restore();
    return;
  }
  const inset = size >= 24 ? TILE_GAP : 0.5;
  const radius = Math.max(2, size * 0.11);
  const left = x + inset;
  const top = y + inset;
  const side = size - inset * 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(left, top, side, side, radius);
  ctx.fillStyle = TILE_BASE[color];
  ctx.fill();
  const light = ctx.createLinearGradient(0, top, 0, top + side);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  light.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
  light.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  ctx.fillStyle = light;
  ctx.fill();
  if (symbolsEnabled) drawSymbol(ctx, color, x + size / 2, y + size / 2, side * 0.46);
  ctx.restore();
}

/** One shape per color: diamond, triangle, circle, square, cross, ring. Dark ink on light tiles. */
function drawSymbol(ctx: Ctx, color: Color, cx: number, cy: number, span: number): void {
  const r = span / 2;
  const dark = color === 'Y' || color === 'W';
  ctx.fillStyle = dark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(255, 255, 255, 0.82)';
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = Math.max(2, span * 0.2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (color) {
    case 'R':
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
      break;
    case 'Y':
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy + r * 0.8);
      ctx.lineTo(cx - r, cy + r * 0.8);
      ctx.closePath();
      ctx.fill();
      break;
    case 'G':
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'B':
      ctx.rect(cx - r * 0.75, cy - r * 0.75, r * 1.5, r * 1.5);
      ctx.fill();
      break;
    case 'K':
      ctx.moveTo(cx - r * 0.7, cy - r * 0.7);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.7);
      ctx.moveTo(cx + r * 0.7, cy - r * 0.7);
      ctx.lineTo(cx - r * 0.7, cy + r * 0.7);
      ctx.stroke();
      break;
    case 'W':
      ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }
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

/**
 * Outlines a group of tiles along its outer edge and optionally tints it.
 * Used for the hover preview and for showing which group a wasted tap hit.
 */
export function drawGroupOutline(
  ctx: Ctx,
  group: ReadonlyArray<readonly [number, number]>,
  originX: number,
  originY: number,
  size: number,
  stroke: string,
  fill?: string,
): void {
  if (group.length === 0) return;
  const inGroup = new Set(group.map(([x, y]) => `${x},${y}`));
  ctx.save();
  if (fill) {
    ctx.fillStyle = fill;
    for (const [x, y] of group) ctx.fillRect(originX + x * size, originY + y * size, size, size);
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  ctx.lineCap = 'square';
  ctx.beginPath();
  for (const [x, y] of group) {
    const left = originX + x * size;
    const top = originY + y * size;
    if (!inGroup.has(`${x},${y - 1}`)) line(ctx, left, top, left + size, top);
    if (!inGroup.has(`${x},${y + 1}`)) line(ctx, left, top + size, left + size, top + size);
    if (!inGroup.has(`${x - 1},${y}`)) line(ctx, left, top, left, top + size);
    if (!inGroup.has(`${x + 1},${y}`)) line(ctx, left + size, top, left + size, top + size);
  }
  ctx.stroke();
  ctx.restore();
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number): void {
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}

// ---------- Chrome ----------

export function drawBackground(ctx: Ctx): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gradient.addColorStop(0, '#1c2140');
  gradient.addColorStop(1, '#0b0e1c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Soft vignette: draws the eye to the middle without adding texture.
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.25, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

/** A dark panel with a quiet rim, used for the board frame, the color panel and buttons. */
export function drawPanel(ctx: Ctx, rect: Rect, radius = 16): void {
  ctx.save();
  const rim = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  rim.addColorStop(0, '#6d7694');
  rim.addColorStop(1, '#343a50');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fill();
  const inner = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  inner.addColorStop(0, '#1f2440');
  inner.addColorStop(1, '#141730');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.roundRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, Math.max(0, radius - 3));
  ctx.fill();
  ctx.restore();
}

/** A recessed well behind the board tiles. */
export function drawWell(ctx: Ctx, rect: Rect): void {
  ctx.save();
  ctx.fillStyle = '#080a14';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Frame around the selected color. */
export function drawSelection(ctx: Ctx, rect: Rect): void {
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = TEXT_GOLD;
  ctx.beginPath();
  ctx.roundRect(rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 7);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.roundRect(rect.x - 1, rect.y - 1, rect.w + 2, rect.h + 2, 5);
  ctx.stroke();
  ctx.restore();
}

export function drawRetryButton(ctx: Ctx, rect: Rect): void {
  ctx.save();
  drawPanel(ctx, rect, 10);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const r = rect.w * 0.26;
  ctx.strokeStyle = TEXT_GOLD;
  ctx.fillStyle = TEXT_GOLD;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI * 0.35, Math.PI * 1.45);
  ctx.stroke();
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

/** Take-back-one-play button: an arrow curving back to the left. Dimmed when there is nothing to undo. */
export function drawUndoButton(ctx: Ctx, rect: Rect, enabled: boolean): void {
  ctx.save();
  ctx.globalAlpha = enabled ? 1 : 0.4;
  drawPanel(ctx, rect, 10);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2 + 3;
  const r = rect.w * 0.24;
  ctx.strokeStyle = TEXT_GOLD;
  ctx.fillStyle = TEXT_GOLD;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.lineTo(cx + r, cy + r * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r - 7, cy - 1);
  ctx.lineTo(cx - r + 7, cy - 1);
  ctx.lineTo(cx - r, cy + 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * A power-up button with its remaining count. `armed` frames it like the selected color;
 * an empty one is dimmed.
 */
export function drawPowerUpButton(ctx: Ctx, rect: Rect, kind: 'bomb' | 'swap', count: number, armed: boolean): void {
  ctx.save();
  ctx.globalAlpha = count > 0 ? 1 : 0.4;
  drawPanel(ctx, rect, 10);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.strokeStyle = TEXT_GOLD;
  ctx.fillStyle = TEXT_GOLD;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (kind === 'bomb') {
    // Ball with a short fuse and a spark.
    ctx.beginPath();
    ctx.arc(cx - 2, cy + 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 5, cy - 5);
    ctx.quadraticCurveTo(cx + 12, cy - 10, cx + 12, cy - 16);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 17, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Two opposing arrows.
    const w = 14;
    ctx.beginPath();
    ctx.moveTo(cx - w, cy - 6);
    ctx.lineTo(cx + w, cy - 6);
    ctx.moveTo(cx + w, cy - 6);
    ctx.lineTo(cx + w - 7, cy - 12);
    ctx.moveTo(cx + w, cy - 6);
    ctx.lineTo(cx + w - 7, cy);
    ctx.moveTo(cx + w, cy + 7);
    ctx.lineTo(cx - w, cy + 7);
    ctx.moveTo(cx - w, cy + 7);
    ctx.lineTo(cx - w + 7, cy + 1);
    ctx.moveTo(cx - w, cy + 7);
    ctx.lineTo(cx - w + 7, cy + 13);
    ctx.stroke();
  }
  // Count badge.
  ctx.globalAlpha = 1;
  const bx = rect.x + rect.w - 8;
  const by = rect.y + 8;
  ctx.fillStyle = count > 0 ? TEXT_GOLD : '#4a5068';
  ctx.beginPath();
  ctx.arc(bx, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14172c';
  ctx.font = `bold 12px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(count), bx, by + 0.5);
  if (armed) {
    ctx.strokeStyle = TEXT_GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 13);
    ctx.stroke();
  }
  ctx.restore();
}

/** A small check mark, for beaten stages. */
export function drawCheck(ctx: Ctx, cx: number, cy: number, size: number, color = TEXT_GOLD): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.22);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.45, cy);
  ctx.lineTo(cx - size * 0.1, cy + size * 0.35);
  ctx.lineTo(cx + size * 0.5, cy - size * 0.4);
  ctx.stroke();
  ctx.restore();
}

export function drawButton(ctx: Ctx, rect: Rect, label: string, size = 26, sublabel?: string): void {
  drawPanel(ctx, rect, 14);
  const stretch = 1.05;
  const labelY = sublabel ? rect.y + rect.h / 2 + size * 0.1 : rect.y + rect.h / 2 + size * 0.36;
  drawText(ctx, label, rect.x + rect.w / 2 - measureText(ctx, label, size, stretch) / 2, labelY, size, { stretch });
  if (sublabel) {
    ctx.save();
    ctx.font = `500 14px ${BODY_FONT}`;
    ctx.fillStyle = TEXT_MUTED;
    ctx.textAlign = 'center';
    ctx.fillText(sublabel, rect.x + rect.w / 2, rect.y + rect.h / 2 + size * 0.1 + 20);
    ctx.restore();
  }
}

/** The "PIXEL EPIDEMY" title with a strip of tiles, used on the splash and menu screens. */
export function drawTitle(ctx: Ctx, y: number): void {
  const size = 34;
  const start = VIEW_W / 2 - (COLORS.length * size) / 2;
  COLORS.forEach((color, i) => drawTile(ctx, start + i * size, y - 120, size, color));
  drawCenteredText(ctx, 'PIXEL', y, 50, { shadow: 3, stretch: 1.2 });
  drawCenteredText(ctx, 'EPIDEMY', y + 58, 50, { shadow: 3, stretch: 1.2 });
}
