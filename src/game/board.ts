import { COLORS, isColor, type Color } from './colors';
import { randomInt, randomIntBetween, type Rng } from './random';

/** How long a repainted tile takes to fade from its previous color to the new one. */
export const FADE_MS = 800;

/** Initial "time since change" for tiles, so they start fully faded in. */
const SETTLED_MS = 20_000;

/**
 * Random boards get this many "blur" passes per tile (min inclusive, max exclusive):
 * the original's 80–120 passes on a 10x10 board, scaled to the board's area.
 */
const MIN_BLUR_PER_TILE = 0.8;
const MAX_BLUR_PER_TILE = 1.2;

const NEIGHBORS_8: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, 1], [1, -1], [-1, -1],
];

export interface Tile {
  color: Color;
  /** Color before the last repaint; drawn underneath while the new color fades in. */
  previous: Color;
  msSinceChange: number;
}

function newTile(color: Color): Tile {
  return { color, previous: color, msSinceChange: SETTLED_MS };
}

/** 0 when a tile was just repainted, 1 once its new color is fully shown. */
export function fadeProgress(tile: Readonly<Tile>): number {
  return Math.min(1, tile.msSinceChange / FADE_MS);
}

export class Board {
  private constructor(
    readonly width: number,
    readonly height: number,
    private readonly tiles: Tile[],
  ) {}

  /** Builds a board from rows of color letters, top row first. */
  static fromRows(rows: readonly string[]): Board {
    const height = rows.length;
    const width = rows[0]?.length ?? 0;
    if (width === 0 || height === 0) throw new Error('Board needs at least one tile');
    const tiles: Tile[] = [];
    for (const row of rows) {
      if (row.length !== width) throw new Error(`Row "${row}" should have ${width} tiles`);
      for (const letter of row) {
        if (!isColor(letter)) throw new Error(`Unknown color "${letter}"`);
        tiles.push(newTile(letter));
      }
    }
    return new Board(width, height, tiles);
  }

  /** A random board with some same-color clumps, like the original's random stage. */
  static random(rng: Rng = Math.random, width = 10, height = 10): Board {
    const tiles = Array.from({ length: width * height }, () =>
      newTile(COLORS[randomInt(rng, COLORS.length)]),
    );
    const board = new Board(width, height, tiles);
    const area = width * height;
    board.blur(rng, randomIntBetween(rng, Math.round(MIN_BLUR_PER_TILE * area), Math.round(MAX_BLUR_PER_TILE * area)));
    return board;
  }

  /**
   * Copies random tiles' colors onto a random neighbor (including diagonals), which
   * grows small clumps of color. The original Java meant to do this but wrote the color
   * back onto the same tile, so its random boards were pure noise.
   */
  private blur(rng: Rng, passes: number): void {
    for (let i = 0; i < passes; i++) {
      const x = randomInt(rng, this.width);
      const y = randomInt(rng, this.height);
      const [dx, dy] = NEIGHBORS_8[randomInt(rng, NEIGHBORS_8.length)];
      if (!this.inBounds(x + dx, y + dy)) continue;
      const target = this.tile(x + dx, y + dy);
      target.color = target.previous = this.tile(x, y).color;
    }
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  private tile(x: number, y: number): Tile {
    return this.tiles[y * this.width + x];
  }

  tileAt(x: number, y: number): Readonly<Tile> {
    if (!this.inBounds(x, y)) throw new RangeError(`No tile at (${x}, ${y})`);
    return this.tile(x, y);
  }

  colorAt(x: number, y: number): Color {
    return this.tileAt(x, y).color;
  }

  /**
   * The tile at (x, y) and every tile connected to it (up, down, left, right) that
   * shares its color: exactly the tiles a play there would repaint. Empty if off-board.
   */
  groupOf(x: number, y: number): Array<[number, number]> {
    if (!this.inBounds(x, y)) return [];
    const color = this.colorAt(x, y);
    const seen = new Uint8Array(this.tiles.length);
    const group: Array<[number, number]> = [];
    const stack: Array<[number, number]> = [[x, y]];
    while (stack.length > 0) {
      const [cx, cy] = stack.pop()!;
      if (!this.inBounds(cx, cy)) continue;
      const index = cy * this.width + cx;
      if (seen[index] || this.tiles[index].color !== color) continue;
      seen[index] = 1;
      group.push([cx, cy]);
      stack.push([cx, cy - 1], [cx, cy + 1], [cx - 1, cy], [cx + 1, cy]);
    }
    return group;
  }

  /**
   * The bomb's blast around (x, y), clipped to the board: the 3x3 square plus one more
   * tile straight out from each side (13 tiles in the open).
   */
  blastTiles(x: number, y: number): Array<[number, number]> {
    if (!this.inBounds(x, y)) return [];
    const tiles: Array<[number, number]> = [];
    for (let ty = y - 1; ty <= y + 1; ty++) {
      for (let tx = x - 1; tx <= x + 1; tx++) {
        if (this.inBounds(tx, ty)) tiles.push([tx, ty]);
      }
    }
    for (const [tx, ty] of [[x - 2, y], [x + 2, y], [x, y - 2], [x, y + 2]] as const) {
      if (this.inBounds(tx, ty)) tiles.push([tx, ty]);
    }
    return tiles;
  }

  /** Every tile of one color, wherever it is: the swap's area. */
  tilesOfColor(color: Color): Array<[number, number]> {
    const tiles: Array<[number, number]> = [];
    this.forEachTile((tile, x, y) => {
      if (tile.color === color) tiles.push([x, y]);
    });
    return tiles;
  }

  /** Repaints the given tiles, fading the ones that change. Returns how many changed. */
  paintTiles(tiles: ReadonlyArray<readonly [number, number]>, newColor: Color): number {
    let changed = 0;
    for (const [x, y] of tiles) {
      const tile = this.tile(x, y);
      if (tile.color === newColor) continue;
      tile.previous = tile.color;
      tile.color = newColor;
      tile.msSinceChange = 0;
      changed++;
    }
    return changed;
  }

  /** Bomb: the blast around (x, y) takes the new color, groups ignored. */
  paintBlast(x: number, y: number, newColor: Color): number {
    return this.paintTiles(this.blastTiles(x, y), newColor);
  }

  /** Swap: every tile of one color becomes another, board-wide. */
  replaceColor(from: Color, to: Color): number {
    if (from === to) return 0;
    return this.paintTiles(this.tilesOfColor(from), to);
  }

  /**
   * Repaints the tile at (x, y) and every tile connected to it (up, down, left, right)
   * that shares its color. Returns how many tiles changed; 0 means the play did nothing.
   */
  paint(x: number, y: number, newColor: Color): number {
    if (!this.inBounds(x, y)) return 0;
    const oldColor = this.colorAt(x, y);
    if (oldColor === newColor) return 0;

    let changed = 0;
    const stack: Array<[number, number]> = [[x, y]];
    while (stack.length > 0) {
      const [cx, cy] = stack.pop()!;
      if (!this.inBounds(cx, cy)) continue;
      const tile = this.tile(cx, cy);
      if (tile.color !== oldColor) continue;
      tile.previous = tile.color;
      tile.color = newColor;
      tile.msSinceChange = 0;
      changed++;
      stack.push([cx, cy - 1], [cx, cy + 1], [cx - 1, cy], [cx + 1, cy]);
    }
    return changed;
  }

  /**
   * Sets every tile to the colors in `rows` (same shape as `toRows()`), fading tiles that
   * change from their current color. Used by undo.
   */
  restore(rows: readonly string[]): void {
    if (rows.length !== this.height || rows.some((row) => row.length !== this.width)) {
      throw new Error('Snapshot does not match the board size');
    }
    rows.forEach((row, y) => {
      for (let x = 0; x < this.width; x++) {
        const color = row[x];
        if (!isColor(color)) throw new Error(`Unknown color "${color}"`);
        const tile = this.tile(x, y);
        if (tile.color === color) continue;
        tile.previous = tile.color;
        tile.color = color;
        tile.msSinceChange = 0;
      }
    });
  }

  isSolved(): boolean {
    const first = this.tiles[0].color;
    return this.tiles.every((tile) => tile.color === first);
  }

  update(msElapsed: number): void {
    for (const tile of this.tiles) tile.msSinceChange += msElapsed;
  }

  forEachTile(callback: (tile: Readonly<Tile>, x: number, y: number) => void): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) callback(this.tile(x, y), x, y);
    }
  }

  /** The board as rows of color letters, top row first. */
  toRows(): string[] {
    const rows: string[] = [];
    for (let y = 0; y < this.height; y++) {
      let row = '';
      for (let x = 0; x < this.width; x++) row += this.tile(x, y).color;
      rows.push(row);
    }
    return rows;
  }
}
