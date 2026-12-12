import { describe, expect, it } from 'vitest';
import { COLORS } from '../game/colors';
import { POWER_UPS } from '../game/session';
import {
  BOARD_FRAME,
  boardMetrics,
  boardTileAt,
  COLOR_PICKER,
  colorButtonAt,
  colorButtonRect,
  contains,
  MENU_BUTTON,
  PANEL,
  powerUpRect,
  RETRY_BUTTON,
  UNDO_BUTTON,
  VIEW_H,
  VIEW_W,
  type Rect,
} from './layout';

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function inside(inner: Rect, outer: Rect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

describe('contains', () => {
  const rect: Rect = { x: 10, y: 20, w: 30, h: 40 };

  it('includes the inside and the edges', () => {
    expect(contains(rect, 25, 40)).toBe(true);
    expect(contains(rect, 10, 20)).toBe(true);
    expect(contains(rect, 40, 60)).toBe(true);
  });

  it('excludes points past any edge', () => {
    expect(contains(rect, 9, 40)).toBe(false);
    expect(contains(rect, 41, 40)).toBe(false);
    expect(contains(rect, 25, 19)).toBe(false);
    expect(contains(rect, 25, 61)).toBe(false);
  });
});

describe('boardMetrics', () => {
  it("keeps the original's 35px tiles on a classic 10x10 board", () => {
    expect(boardMetrics(10)).toEqual({ originX: 65, originY: 80, tile: 35 });
  });

  it('shrinks tiles to fit the 16x16 Quick Play board', () => {
    expect(boardMetrics(16)).toEqual({ originX: 48, originY: 63, tile: 24 });
  });

  it('never makes tiles bigger than 35px, however small the board', () => {
    expect(boardMetrics(2).tile).toBe(35);
  });

  it('keeps every board size inside the frame, centered', () => {
    for (let width = 1; width <= 30; width++) {
      const { originX, originY, tile } = boardMetrics(width);
      const board: Rect = { x: originX, y: originY, w: tile * width, h: tile * width };
      expect(tile, `tile size for width ${width}`).toBeGreaterThan(0);
      expect(inside(board, BOARD_FRAME), `width ${width} fits the frame`).toBe(true);
      const leftMargin = board.x - BOARD_FRAME.x;
      const rightMargin = BOARD_FRAME.x + BOARD_FRAME.w - (board.x + board.w);
      expect(Math.abs(leftMargin - rightMargin), `width ${width} is centered`).toBeLessThanOrEqual(1);
    }
  });
});

describe('boardTileAt', () => {
  it('maps the center of every tile back to that tile', () => {
    for (const width of [10, 16]) {
      const m = boardMetrics(width);
      for (let y = 0; y < width; y++) {
        for (let x = 0; x < width; x++) {
          expect(boardTileAt(m, m.originX + (x + 0.5) * m.tile, m.originY + (y + 0.5) * m.tile)).toEqual({ x, y });
        }
      }
    }
  });

  it('puts the board corners on the corner tiles', () => {
    const m = boardMetrics(10);
    expect(boardTileAt(m, m.originX, m.originY)).toEqual({ x: 0, y: 0 });
    expect(boardTileAt(m, m.originX + 10 * m.tile - 1, m.originY + 10 * m.tile - 1)).toEqual({ x: 9, y: 9 });
  });

  it('is null left of or above the board', () => {
    const m = boardMetrics(10);
    expect(boardTileAt(m, m.originX - 1, m.originY + 5)).toBeNull();
    expect(boardTileAt(m, m.originX + 5, m.originY - 1)).toBeNull();
  });

  it('reports off-board tiles to the right and below, for the caller to reject', () => {
    const m = boardMetrics(10);
    expect(boardTileAt(m, m.originX + 10 * m.tile, m.originY)).toEqual({ x: 10, y: 0 });
    expect(boardTileAt(m, m.originX, m.originY + 10 * m.tile)).toEqual({ x: 0, y: 10 });
  });
});

describe('color picker', () => {
  it('has one button per color, side by side, filling the picker', () => {
    COLORS.forEach((_, i) => {
      const rect = colorButtonRect(i);
      expect(inside(rect, COLOR_PICKER)).toBe(true);
      if (i > 0) expect(rect.x).toBe(colorButtonRect(i - 1).x + colorButtonRect(i - 1).w);
    });
    const last = colorButtonRect(COLORS.length - 1);
    expect(last.x + last.w).toBe(COLOR_PICKER.x + COLOR_PICKER.w);
  });

  it('maps the center of each button to its index', () => {
    COLORS.forEach((_, i) => {
      const rect = colorButtonRect(i);
      expect(colorButtonAt(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBe(i);
    });
  });

  it('is null outside the picker', () => {
    expect(colorButtonAt(COLOR_PICKER.x - 1, COLOR_PICKER.y + 10)).toBeNull();
    expect(colorButtonAt(COLOR_PICKER.x + 10, COLOR_PICKER.y - 1)).toBeNull();
    expect(colorButtonAt(COLOR_PICKER.x + 10, COLOR_PICKER.y + COLOR_PICKER.h + 1)).toBeNull();
    expect(colorButtonAt(-1, -1)).toBeNull();
  });
});

describe('control layout', () => {
  const controls: Array<[string, Rect]> = [
    ...COLORS.map((color, i): [string, Rect] => [`color ${color}`, colorButtonRect(i)]),
    ...POWER_UPS.map((kind, i): [string, Rect] => [kind, powerUpRect(i)]),
    ['undo', UNDO_BUTTON],
    ['retry', RETRY_BUTTON],
    ['menu', MENU_BUTTON],
  ];

  it('keeps every control on screen', () => {
    const view: Rect = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
    for (const [name, rect] of controls) expect(inside(rect, view), name).toBe(true);
  });

  it('never overlaps two controls, so a tap means one thing', () => {
    for (let a = 0; a < controls.length; a++) {
      for (let b = a + 1; b < controls.length; b++) {
        expect(overlaps(controls[a][1], controls[b][1]), `${controls[a][0]} vs ${controls[b][0]}`).toBe(false);
      }
    }
  });

  it('keeps the in-game controls inside the panel and clear of the board', () => {
    for (const [name, rect] of controls) {
      if (name === 'menu') continue;
      expect(inside(rect, PANEL), name).toBe(true);
    }
    for (const [name, rect] of controls) expect(overlaps(rect, BOARD_FRAME), name).toBe(false);
  });
});
