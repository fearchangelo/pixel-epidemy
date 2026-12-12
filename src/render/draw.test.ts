import { afterEach, describe, expect, it } from 'vitest';
import { Board, FADE_MS } from '../game/board';
import { COLORS } from '../game/colors';
import { fakeCanvas } from '../testing/fakes';
import {
  drawBackground,
  drawBoardTiles,
  drawButton,
  drawCenteredText,
  drawCheck,
  drawGroupOutline,
  drawPanel,
  drawParagraph,
  drawPowerUpButton,
  drawRetryButton,
  drawSelection,
  drawText,
  drawTile,
  drawTitle,
  drawUndoButton,
  drawWell,
  measureText,
  setSymbolsEnabled,
} from './draw';
import { FloatingText } from './floatingText';
import { FONT_BIG, VIEW_W } from './layout';

afterEach(() => setSymbolsEnabled(false));

describe('text', () => {
  it('measureText applies the horizontal stretch and leaves the context as it found it', () => {
    const canvas = fakeCanvas();
    // The fake context reports half the font size per character.
    expect(measureText(canvas.ctx, 'abcd', 20, 1)).toBe(40);
    expect(measureText(canvas.ctx, 'abcd', 20, 1.5)).toBe(60);
    expect(canvas.openSaves()).toBe(0);
  });

  it('drawText puts the text at the given baseline position', () => {
    const canvas = fakeCanvas();
    drawText(canvas.ctx, 'Hello', 30, 40, 22);
    expect(canvas.texts).toEqual([{ text: 'Hello', x: 30, y: 40 }]);
    expect(canvas.openSaves()).toBe(0);
  });

  it('drawCenteredText centers on the view', () => {
    const canvas = fakeCanvas();
    drawCenteredText(canvas.ctx, 'abcd', 100, 20, { stretch: 1 });
    expect(canvas.texts).toEqual([{ text: 'abcd', x: VIEW_W / 2 - 20, y: 100 }]);
  });
});

describe('drawParagraph', () => {
  it('keeps short text on one line and returns the y below it', () => {
    const canvas = fakeCanvas();
    const end = drawParagraph(canvas.ctx, 'one two', 100, 400, 20);
    expect(canvas.texts).toEqual([{ text: 'one two', x: VIEW_W / 2, y: 100 }]);
    expect(end).toBe(100 + 29); // line height is 1.45x the font size
  });

  it('wraps at word boundaries without losing or reordering words', () => {
    const canvas = fakeCanvas();
    const text = 'the quick brown fox jumps over the lazy dog again and again';
    const end = drawParagraph(canvas.ctx, text, 50, 100, 20); // 10 characters per line
    expect(canvas.texts.length).toBeGreaterThan(1);
    expect(canvas.texts.map((t) => t.text).join(' ')).toBe(text);
    for (const line of canvas.texts) {
      expect(line.text.length <= 10 || !line.text.includes(' '), `"${line.text}" fits or is a single long word`).toBe(true);
    }
    canvas.texts.forEach((line, i) => expect(line.y).toBe(50 + i * 29));
    expect(end).toBe(50 + canvas.texts.length * 29);
  });

  it('puts a word longer than the line on a line of its own', () => {
    const canvas = fakeCanvas();
    drawParagraph(canvas.ctx, 'a supercalifragilistic b', 0, 50, 20);
    expect(canvas.texts.map((t) => t.text)).toEqual(['a', 'supercalifragilistic', 'b']);
  });

  it('draws nothing for empty text', () => {
    const canvas = fakeCanvas();
    expect(drawParagraph(canvas.ctx, '', 70, 100)).toBe(70);
    expect(canvas.texts).toEqual([]);
  });
});

describe('drawing primitives', () => {
  it('draw every shape, with and without color symbols, leaving save/restore balanced', () => {
    const rect = { x: 10, y: 10, w: 50, h: 50 };
    for (const symbols of [false, true]) {
      setSymbolsEnabled(symbols);
      const canvas = fakeCanvas();
      const { ctx } = canvas;
      drawBackground(ctx);
      drawPanel(ctx, rect);
      drawWell(ctx, rect);
      drawSelection(ctx, rect);
      drawRetryButton(ctx, rect);
      drawUndoButton(ctx, rect, true);
      drawUndoButton(ctx, rect, false);
      for (const kind of ['bomb', 'swap'] as const) {
        drawPowerUpButton(ctx, rect, kind, 2, false);
        drawPowerUpButton(ctx, rect, kind, 0, true);
      }
      drawCheck(ctx, 20, 20, 10);
      drawTitle(ctx, 200);
      for (const color of COLORS) {
        drawTile(ctx, 0, 0, 35, color);
        drawTile(ctx, 0, 0, 24, color, 0.5);
      }
      drawGroupOutline(ctx, [[0, 0], [1, 0], [1, 1]], 65, 80, 35, 'white');
      drawGroupOutline(ctx, [[0, 0]], 65, 80, 35, 'white', 'rgba(255, 255, 255, 0.2)');
      drawGroupOutline(ctx, [], 65, 80, 35, 'white');
      expect(canvas.openSaves(), `symbols ${symbols}`).toBe(0);
    }
  });

  it('draws a board at every point of a fade', () => {
    const board = Board.fromRows(['RYG', 'BKW', 'RRR']);
    const canvas = fakeCanvas();
    board.paint(0, 2, 'B');
    for (const elapsed of [0, FADE_MS / 2, FADE_MS, FADE_MS * 2]) {
      drawBoardTiles(canvas.ctx, board, 65, 80, 35);
      board.update(elapsed);
    }
    expect(canvas.openSaves()).toBe(0);
  });

  it('drawTitle spells out the name', () => {
    const canvas = fakeCanvas();
    drawTitle(canvas.ctx, 200);
    expect(canvas.texts.map((t) => t.text)).toEqual(['PIXEL', 'EPIDEMY']);
  });

  it('drawButton centers its label and adds the sublabel when given', () => {
    const canvas = fakeCanvas();
    const rect = { x: 100, y: 200, w: 200, h: 60 };
    drawButton(canvas.ctx, rect, 'Play', 20);
    expect(canvas.texts).toHaveLength(1);
    const label = canvas.texts[0];
    expect(label.text).toBe('Play');
    expect(label.x + measureText(canvas.ctx, 'Play', 20, 1.05) / 2).toBeCloseTo(rect.x + rect.w / 2);

    canvas.clear();
    drawButton(canvas.ctx, rect, 'Play', 20, 'now');
    expect(canvas.texts.map((t) => t.text)).toEqual(['Play', 'now']);
    expect(canvas.texts[1].y).toBeGreaterThan(canvas.texts[0].y);
    expect(canvas.openSaves()).toBe(0);
  });
});

describe('FloatingText', () => {
  function xOf(text: FloatingText, canvas: ReturnType<typeof fakeCanvas>): number {
    canvas.clear();
    text.draw(canvas.ctx);
    return canvas.texts[0].x;
  }

  it('starts off-screen to the left, slides right, and stops centered', () => {
    const canvas = fakeCanvas();
    const text = FloatingText.result('You won!');
    const centered = VIEW_W / 2 - measureText(canvas.ctx, 'You won!', FONT_BIG, 1.15) / 2;

    let x = xOf(text, canvas);
    expect(x + measureText(canvas.ctx, 'You won!', FONT_BIG, 1.15)).toBeLessThan(0);
    for (let frame = 0; frame < 400; frame++) {
      text.update(canvas.ctx, 16);
      const next = xOf(text, canvas);
      expect(next).toBeGreaterThanOrEqual(x);
      expect(next).toBeLessThanOrEqual(centered);
      x = next;
    }
    expect(x).toBe(centered);
  });

  it('does not overshoot the center on one very long frame', () => {
    const canvas = fakeCanvas();
    const text = FloatingText.stageName('Stage 1');
    text.update(canvas.ctx, 10_000);
    const centered = VIEW_W / 2 - measureText(canvas.ctx, 'Stage 1', 22) / 2;
    expect(xOf(text, canvas)).toBe(centered);
    text.update(canvas.ctx, 10_000);
    expect(xOf(text, canvas)).toBe(centered);
  });

  it('shows the result above the "touch to continue" line', () => {
    const canvas = fakeCanvas();
    FloatingText.result('You lost!').draw(canvas.ctx);
    FloatingText.touchToContinue('Touch to try again!').draw(canvas.ctx);
    expect(canvas.texts.map((t) => t.text)).toEqual(['You lost!', 'Touch to try again!']);
    expect(canvas.texts[0].y).toBeLessThan(canvas.texts[1].y);
  });
});
