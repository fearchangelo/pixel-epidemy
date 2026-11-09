import { describe, expect, it } from 'vitest';
import { Board, FADE_MS, fadeProgress } from './board';
import { COLORS } from './colors';
import { seededRng } from './random';

describe('Board.paint', () => {
  it('repaints the tapped tile and its same-color group, but not diagonal neighbors', () => {
    const board = Board.fromRows([
      'RRB',
      'BRB',
      'BBR', // bottom-right R touches the group only diagonally
    ]);
    expect(board.paint(0, 0, 'G')).toBe(3);
    expect(board.toRows()).toEqual(['GGB', 'BGB', 'BBR']);
  });

  it('works when tapping any tile of a group, not just a corner', () => {
    const board = Board.fromRows(['YYY', 'YKY', 'YYY']);
    expect(board.paint(2, 2, 'W')).toBe(8);
    expect(board.toRows()).toEqual(['WWW', 'WKW', 'WWW']);
  });

  it('does nothing when painting a group its own color', () => {
    const board = Board.fromRows(['RB', 'BR']);
    expect(board.paint(0, 0, 'R')).toBe(0);
    expect(board.toRows()).toEqual(['RB', 'BR']);
  });

  it('ignores taps outside the board', () => {
    const board = Board.fromRows(['RB']);
    expect(board.paint(5, 0, 'G')).toBe(0);
    expect(board.paint(-1, 0, 'G')).toBe(0);
  });

  it('fades repainted tiles from the old color to the new one', () => {
    const board = Board.fromRows(['RB']);
    expect(fadeProgress(board.tileAt(0, 0))).toBe(1);
    board.paint(0, 0, 'G');
    const tile = board.tileAt(0, 0);
    expect(tile.previous).toBe('R');
    expect(fadeProgress(tile)).toBe(0);
    board.update(FADE_MS / 2);
    expect(fadeProgress(tile)).toBeCloseTo(0.5);
    board.update(FADE_MS);
    expect(fadeProgress(tile)).toBe(1);
  });
});

describe('Board.groupOf', () => {
  it('returns the tiles a play would repaint, without changing the board', () => {
    const board = Board.fromRows(['RRB', 'BRB', 'BBR']);
    const group = board.groupOf(1, 1).sort();
    expect(group).toEqual([[0, 0], [1, 0], [1, 1]].sort());
    expect(board.toRows()).toEqual(['RRB', 'BRB', 'BBR']);
    expect(board.groupOf(2, 2)).toEqual([[2, 2]]);
    expect(board.groupOf(9, 9)).toEqual([]);
  });
});

describe('Board.isSolved', () => {
  it('is true only when every tile is the same color', () => {
    expect(Board.fromRows(['WW', 'WW']).isSolved()).toBe(true);
    expect(Board.fromRows(['WW', 'WR']).isSolved()).toBe(false);
  });
});

describe('Board.fromRows', () => {
  it('rejects ragged rows and unknown colors', () => {
    expect(() => Board.fromRows(['RR', 'R'])).toThrow();
    expect(() => Board.fromRows(['RX'])).toThrow();
    expect(() => Board.fromRows([])).toThrow();
  });
});

describe('Board.random', () => {
  it('makes a 10x10 board of valid colors', () => {
    const board = Board.random(seededRng(1));
    expect(board.width).toBe(10);
    expect(board.height).toBe(10);
    const letters = board.toRows().join('');
    expect(letters).toHaveLength(100);
    for (const letter of letters) expect(COLORS).toContain(letter);
  });

  it('is reproducible with the same seed', () => {
    expect(Board.random(seededRng(42)).toRows()).toEqual(Board.random(seededRng(42)).toRows());
  });

  it('clumps colors more than pure noise would', () => {
    // Count same-color right/down neighbor pairs; pure noise gives about 180/6 = 30.
    let total = 0;
    for (let seed = 0; seed < 50; seed++) {
      const rows = Board.random(seededRng(seed)).toRows();
      for (let y = 0; y < 10; y++) {
        for (let x = 0; x < 10; x++) {
          if (x < 9 && rows[y][x] === rows[y][x + 1]) total++;
          if (y < 9 && rows[y][x] === rows[y + 1][x]) total++;
        }
      }
    }
    expect(total / 50).toBeGreaterThan(40);
  });
});

describe('Board.restore', () => {
  it('sets colors from rows, fading only the tiles that changed', () => {
    const board = Board.fromRows(['RB', 'GG']);
    board.restore(['RW', 'GG']);
    expect(board.toRows()).toEqual(['RW', 'GG']);
    expect(fadeProgress(board.tileAt(1, 0))).toBe(0);
    expect(board.tileAt(1, 0).previous).toBe('B');
    expect(fadeProgress(board.tileAt(0, 0))).toBe(1);
    expect(() => board.restore(['R'])).toThrow();
  });
});

describe('Board power-up operations', () => {
  it('blastTiles is a 3x3 square plus one tile out from each side, clipped to the board', () => {
    const board = Board.fromRows(['RRRRR', 'RRRRR', 'RRGRR', 'RRRRR', 'RRRRR']);
    const blast = board.blastTiles(2, 2);
    expect(blast).toHaveLength(13);
    expect(blast).toContainEqual([0, 2]);
    expect(blast).toContainEqual([2, 4]);
    expect(blast).not.toContainEqual([0, 0]);
    expect(board.blastTiles(0, 0)).toHaveLength(6); // 2x2 corner square + (2,0) + (0,2)
    expect(board.blastTiles(9, 9)).toEqual([]);
    expect(board.paintBlast(2, 2, 'R')).toBe(1); // only the green center changes
    expect(board.isSolved()).toBe(true);
  });

  it('replaceColor recolors every tile of a color, anywhere', () => {
    const board = Board.fromRows(['RGR', 'GBG', 'RGR']);
    expect(board.tilesOfColor('G')).toHaveLength(4);
    expect(board.replaceColor('G', 'R')).toBe(4);
    expect(board.toRows()).toEqual(['RRR', 'RBR', 'RRR']);
    expect(board.replaceColor('R', 'R')).toBe(0);
    expect(fadeProgress(board.tileAt(1, 0))).toBe(0);
  });
});
