/**
 * Rules for the online modes (Race and Daily Puzzle), shared by the browser and the server.
 * Nothing here touches the DOM or the network, so the server can replay a player's plays
 * with exactly the code the browser ran.
 */
import { Board } from './board';
import { isColor, type Color } from './colors';
import { randomInt, seededRng } from './random';

export const RACE_SIZE = 12;
export const RACE_PLAYS = 25;
export const RACE_TIME_MS = 90_000;
/** Countdown between the host pressing Start and the boards appearing. */
export const RACE_COUNTDOWN_MS = 3_000;
/** Plays this late after the clock runs out are still accepted (network delay). */
export const RACE_GRACE_MS = 2_000;
export const MAX_PLAYERS = 4;
export const MAX_SPECTATORS = 8;

export const DAILY_SIZE = 14;
export const DAILY_PLAYS = 30;

export interface Move {
  x: number;
  y: number;
  color: Color;
}

export function isMove(value: unknown): value is Move {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return Number.isInteger(m.x) && Number.isInteger(m.y) && typeof m.color === 'string' && isColor(m.color);
}

/** The board every player in a race (or everyone on a given day) starts from. */
export function seededBoard(seed: number, size: number): Board {
  return Board.random(seededRng(seed), size, size);
}

export function randomSeed(rng: () => number = Math.random): number {
  return Math.floor(rng() * 0x1_0000_0000) >>> 0;
}

export interface ReplayResult {
  board: Board;
  /** Plays applied. Stops at the first play that is off the board, changes nothing or is over budget. */
  plays: number;
  /** False when some play was rejected. */
  valid: boolean;
  solved: boolean;
}

/** Applies plays to a fresh seeded board, as the server does to check a player's claim. */
export function replay(seed: number, size: number, moves: readonly Move[], maxPlays: number): ReplayResult {
  const board = seededBoard(seed, size);
  let plays = 0;
  for (const move of moves) {
    if (plays >= maxPlays || board.isSolved() || !isMove(move)) return { board, plays, valid: false, solved: board.isSolved() };
    if (board.paint(move.x, move.y, move.color) === 0) return { board, plays, valid: false, solved: board.isSolved() };
    plays++;
  }
  return { board, plays, valid: true, solved: board.isSolved() };
}

/** Tiles in the biggest same-color region: how close an unsolved board is to done. */
export function largestRegion(board: Board): number {
  const seen = new Set<number>();
  let best = 0;
  board.forEachTile((_, x, y) => {
    if (seen.has(y * board.width + x)) return;
    const group = board.groupOf(x, y);
    for (const [gx, gy] of group) seen.add(gy * board.width + gx);
    best = Math.max(best, group.length);
  });
  return best;
}

/** Same as largestRegion, from row strings (what travels over the network). */
export function largestRegionOfRows(rows: readonly string[]): number {
  return largestRegion(Board.fromRows(rows));
}

export interface RaceStanding {
  id: string;
  solved: boolean;
  plays: number;
  /** Server time the player finished (solved or ran out), or null while still playing. */
  finishedAt: number | null;
  largest: number;
}

/** Solved first by fewest plays then earliest finish; then unsolved by biggest region, then fewest plays. */
export function compareStandings(a: RaceStanding, b: RaceStanding): number {
  if (a.solved !== b.solved) return a.solved ? -1 : 1;
  if (a.solved) {
    if (a.plays !== b.plays) return a.plays - b.plays;
    return (a.finishedAt ?? Infinity) - (b.finishedAt ?? Infinity);
  }
  if (a.largest !== b.largest) return b.largest - a.largest;
  return a.plays - b.plays;
}

// ---------- Daily Puzzle ----------

/** UTC date as YYYY-MM-DD. */
export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

/** Seed for a day's board (FNV-1a of the date string), so every browser builds the same one. */
export function dailySeed(day: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < day.length; i++) {
    hash ^= day.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// ---------- Names and room codes ----------

const ADJECTIVES = [
  'Brisk', 'Calm', 'Clever', 'Cosmic', 'Daring', 'Dizzy', 'Eager', 'Fuzzy', 'Gentle', 'Happy',
  'Jolly', 'Lucky', 'Mellow', 'Mighty', 'Nimble', 'Plucky', 'Quick', 'Quiet', 'Rapid', 'Rusty',
  'Shiny', 'Sly', 'Snappy', 'Sunny', 'Swift', 'Tiny', 'Witty', 'Zesty',
] as const;

const ANIMALS = [
  'Badger', 'Beaver', 'Bison', 'Crane', 'Falcon', 'Ferret', 'Gecko', 'Heron', 'Ibex', 'Koala',
  'Lemur', 'Lynx', 'Marmot', 'Moose', 'Newt', 'Ocelot', 'Orca', 'Otter', 'Panda', 'Puffin',
  'Quokka', 'Raven', 'Seal', 'Sloth', 'Tapir', 'Walrus', 'Wombat', 'Yak',
] as const;

export function randomName(rng: () => number = Math.random): string {
  return `${ADJECTIVES[randomInt(rng, ADJECTIVES.length)]} ${ANIMALS[randomInt(rng, ANIMALS.length)]}`;
}

/** Names are picked from the word lists, never typed, so the server only has to check membership. */
export function isValidName(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const [adjective, animal, extra] = value.split(' ');
  return (
    extra === undefined &&
    (ADJECTIVES as readonly string[]).includes(adjective) &&
    (ANIMALS as readonly string[]).includes(animal ?? '')
  );
}

/** Consonants only, so a code never spells a word; I and O are out anyway. */
const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const ROOM_CODE_LENGTH = 4;

export function randomRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += CODE_LETTERS[randomInt(rng, CODE_LETTERS.length)];
  return code;
}

export function normalizeRoomCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  if (code.length !== ROOM_CODE_LENGTH) return null;
  return [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null;
}
