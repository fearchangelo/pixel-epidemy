/**
 * The game draws in a fixed 480x800 portrait space, scaled to fit the window.
 * Positions come from the original's fractions of the display size
 * (e.g. the board started at width/24, height/40).
 */
export const VIEW_W = 480;
export const VIEW_H = 800;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function contains(rect: Rect, px: number, py: number): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

// ---------- Board ----------

export const BOARD_FRAME: Rect = { x: 20, y: 20, w: 440, h: 440 };
/** Where tiles may go inside the frame, below the stage name. */
const BOARD_AREA: Rect = { x: 45, y: 60, w: 390, h: 390 };
/** Classic 10x10 boards keep the original's 35px tiles; bigger boards shrink to fit. */
const MAX_TILE_SIZE = 35;

export interface BoardMetrics {
  originX: number;
  originY: number;
  tile: number;
}

/** Tile size and top-left corner for a board of the given width (boards are square). */
export function boardMetrics(width: number): BoardMetrics {
  const tile = Math.min(MAX_TILE_SIZE, Math.floor(BOARD_AREA.w / width));
  const px = tile * width;
  return {
    originX: BOARD_AREA.x + Math.floor((BOARD_AREA.w - px) / 2),
    originY: BOARD_AREA.y + Math.floor((BOARD_AREA.h - px) / 2),
    tile,
  };
}

/** Board tile under a point, or null. The caller still checks it is on the board. */
export function boardTileAt(m: BoardMetrics, px: number, py: number): { x: number; y: number } | null {
  if (px < m.originX || py < m.originY) return null;
  return {
    x: Math.floor((px - m.originX) / m.tile),
    y: Math.floor((py - m.originY) / m.tile),
  };
}

// ---------- Control panel ----------

export const PANEL: Rect = { x: 20, y: 481, w: 441, h: 239 };

export const COLOR_PICKER: Rect = { x: 65, y: 496, w: 348, h: 50 };
export const COLOR_BUTTON_W = 58;

export function colorButtonRect(index: number): Rect {
  return { x: COLOR_PICKER.x + index * COLOR_BUTTON_W, y: COLOR_PICKER.y, w: COLOR_BUTTON_W, h: COLOR_PICKER.h };
}

/** Index of the color button under a point, or null. */
export function colorButtonAt(px: number, py: number): number | null {
  if (!contains(COLOR_PICKER, px, py)) return null;
  return Math.floor((px - COLOR_PICKER.x) / COLOR_BUTTON_W);
}

/** Second row: power-ups on the left, undo and restart on the right. */
const TOOLS_Y = 560;
const TOOL_SIZE = 50;
export function powerUpRect(index: number): Rect {
  return { x: 65 + index * (TOOL_SIZE + 10), y: TOOLS_Y, w: TOOL_SIZE, h: TOOL_SIZE };
}
export const UNDO_BUTTON: Rect = { x: 340, y: TOOLS_Y, w: TOOL_SIZE, h: TOOL_SIZE };
export const RETRY_BUTTON: Rect = { x: 400, y: TOOLS_Y, w: TOOL_SIZE, h: TOOL_SIZE };

export const MOVES_TEXT = { x: 68, y: 648 };
export const TIMER_TEXT = { x: 68, y: 681 };
/** Par and best on random boards. */
export const INFO_TEXT = { x: 68, y: 710 };

/** New: the original relied on Android's Back button. This sits where its ad banner was. */
export const MENU_BUTTON: Rect = { x: 20, y: 736, w: 120, h: 44 };

export const FONT_SMALL = 22;
export const FONT_BIG = 44;
