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

export const BOARD_FRAME: Rect = { x: 20, y: 20, w: 440, h: 440 };
export const BOARD_ORIGIN = { x: 65, y: 65 };
export const TILE_SIZE = 35;

export const PANEL: Rect = { x: 20, y: 481, w: 441, h: 239 };
export const COLOR_PICKER: Rect = { x: 65, y: 500, w: 350, h: 60 };
export const COLOR_BUTTON_W = 58;

export const RETRY_BUTTON: Rect = { x: 400, y: 585, w: 50, h: 50 };
export const UNDO_BUTTON: Rect = { x: 400, y: 647, w: 50, h: 50 };
export const MOVES_TEXT = { x: 78, y: 605 };
export const TIMER_TEXT = { x: 80, y: 645 };
/** Par and best on random boards. */
export const INFO_TEXT = { x: 80, y: 684 };

/** New: the original relied on Android's Back button. This sits where its ad banner was. */
export const MENU_BUTTON: Rect = { x: 20, y: 736, w: 120, h: 44 };

export const FONT_SMALL = 22;
export const FONT_BIG = 44;

export function colorButtonRect(index: number): Rect {
  return {
    x: COLOR_PICKER.x + index * COLOR_BUTTON_W,
    y: COLOR_PICKER.y,
    w: COLOR_BUTTON_W,
    h: COLOR_PICKER.h,
  };
}

/** Board tile under a point, or null. The caller still checks it is on the board. */
export function boardTileAt(px: number, py: number): { x: number; y: number } | null {
  if (px < BOARD_ORIGIN.x || py < BOARD_ORIGIN.y) return null;
  return {
    x: Math.floor((px - BOARD_ORIGIN.x) / TILE_SIZE),
    y: Math.floor((py - BOARD_ORIGIN.y) / TILE_SIZE),
  };
}

/** Index of the color button under a point, or null. */
export function colorButtonAt(px: number, py: number): number | null {
  if (!contains(COLOR_PICKER, px, py)) return null;
  return Math.floor((px - COLOR_PICKER.x) / COLOR_BUTTON_W);
}
