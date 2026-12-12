import { Board } from './board';
import type { Color } from './colors';

/**
 * Finds the fewest plays that solve a board, or null if it can't be done within
 * `maxPlays`. Used by tests to prove every stage is solvable within its budget,
 * and by anyone tuning stages.
 *
 * Search: iterative deepening over regions (connected same-color groups). A play
 * recolors one region to one of the colors next to it; recoloring to a color that
 * touches nothing can't merge anything, so it is never tried. Lower bound for
 * pruning: each play removes at most one color from the board.
 */
export function solve(board: Board, maxPlays: number, options: SolveOptions = {}): Play[] | null {
  const start = Grid.fromRows(board.toRows());
  const budget = { nodes: options.maxNodes ?? Infinity };
  for (let depth = 0; depth <= maxPlays; depth++) {
    const path: Play[] = [];
    if (search(start, depth, path, new Map(), budget)) return path;
    if (budget.nodes <= 0) throw new SearchBudgetExceeded(depth);
  }
  return null;
}

export interface SolveOptions {
  /** Give up (throw SearchBudgetExceeded) after visiting this many positions. */
  maxNodes?: number;
}

export class SearchBudgetExceeded extends Error {
  constructor(readonly depthReached: number) {
    super(`Solver gave up at depth ${depthReached}`);
  }
}

export interface Play {
  x: number;
  y: number;
  color: Color;
}

/**
 * Plays a board greedily (each play: the recolor that leaves the fewest groups, ties
 * broken by the biggest group) and returns how many plays it took. Fast enough to run
 * when a random board is created; used as the "par" for Quick Play. Beatable by a
 * thoughtful human, which is the point.
 */
export function greedyPlays(board: Board, maxPlays = 60): number {
  return greedyPath(board, maxPlays)?.length ?? maxPlays;
}

/** The greedy bot's plays, in order, or null if it can't solve the board within `maxPlays`. */
export function greedyPath(board: Board, maxPlays = 60): Play[] | null {
  let grid = Grid.fromRows(board.toRows());
  const path: Play[] = [];
  while (path.length < maxPlays) {
    if (grid.distinctColors() === 1) return path;
    let best: { grid: Grid; groups: number; largest: number; play: Play } | null = null;
    for (const region of grid.regions()) {
      for (const color of region.neighborColors) {
        const next = grid.recolor(region.tiles, color);
        const regions = next.regions();
        const largest = Math.max(...regions.map((r) => r.tiles.length));
        if (!best || regions.length < best.groups || (regions.length === best.groups && largest > best.largest)) {
          const play = { x: region.tiles[0] % grid.width, y: Math.floor(region.tiles[0] / grid.width), color };
          best = { grid: next, groups: regions.length, largest, play };
        }
      }
    }
    grid = best!.grid;
    path.push(best!.play);
  }
  return grid.distinctColors() === 1 ? path : null;
}

function search(grid: Grid, playsLeft: number, path: Play[], seen: Map<string, number>, budget: { nodes: number }): boolean {
  if (--budget.nodes < 0) return false;
  const colorsLeft = grid.distinctColors();
  if (colorsLeft === 1) return true;
  if (colorsLeft - 1 > playsLeft) return false;

  // Skip boards already searched with at least this many plays left.
  const key = grid.key();
  const best = seen.get(key);
  if (best !== undefined && best >= playsLeft) return false;
  seen.set(key, playsLeft);

  for (const region of grid.regions()) {
    for (const color of region.neighborColors) {
      const next = grid.recolor(region.tiles, color);
      path.push({ x: region.tiles[0] % grid.width, y: Math.floor(region.tiles[0] / grid.width), color });
      if (search(next, playsLeft - 1, path, seen, budget)) return true;
      path.pop();
    }
  }
  return false;
}

interface Region {
  tiles: number[];
  neighborColors: Set<Color>;
}

/** Immutable flat color grid, small enough to copy freely. */
class Grid {
  constructor(
    readonly width: number,
    readonly height: number,
    private readonly cells: readonly Color[],
  ) {}

  static fromRows(rows: readonly string[]): Grid {
    return new Grid(rows[0].length, rows.length, rows.join('').split('') as Color[]);
  }

  key(): string {
    return this.cells.join('');
  }

  distinctColors(): number {
    return new Set(this.cells).size;
  }

  recolor(tiles: readonly number[], color: Color): Grid {
    const cells = this.cells.slice();
    for (const i of tiles) cells[i] = color;
    return new Grid(this.width, this.height, cells);
  }

  regions(): Region[] {
    const regionOf = new Int32Array(this.cells.length).fill(-1);
    const regions: Region[] = [];
    for (let start = 0; start < this.cells.length; start++) {
      if (regionOf[start] !== -1) continue;
      const id = regions.length;
      const region: Region = { tiles: [], neighborColors: new Set() };
      const color = this.cells[start];
      const stack = [start];
      regionOf[start] = id;
      while (stack.length) {
        const i = stack.pop()!;
        region.tiles.push(i);
        for (const n of this.neighbors(i)) {
          if (this.cells[n] !== color) region.neighborColors.add(this.cells[n]);
          else if (regionOf[n] === -1) {
            regionOf[n] = id;
            stack.push(n);
          }
        }
      }
      regions.push(region);
    }
    return regions;
  }

  private neighbors(i: number): number[] {
    const x = i % this.width;
    const y = Math.floor(i / this.width);
    const out: number[] = [];
    if (x > 0) out.push(i - 1);
    if (x < this.width - 1) out.push(i + 1);
    if (y > 0) out.push(i - this.width);
    if (y < this.height - 1) out.push(i + this.width);
    return out;
  }
}
