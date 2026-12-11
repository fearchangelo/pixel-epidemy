/** Messages between the browser and the race server, as JSON over one WebSocket. Shared by both sides. */
import type { Move } from '../game/race';

export type Role = 'player' | 'spectator';
export type RoomStatus = 'lobby' | 'racing';

export interface MemberView {
  id: string;
  name: string;
  role: Role;
  joinedAt: number;
  /** Plays made in the current race (0 in the lobby). */
  plays: number;
  /** The member's board as row strings; null in the lobby and for spectators. */
  rows: string[] | null;
  solved: boolean;
  /** Server time the player solved the board or used their last play; null while still playing. */
  finishedAt: number | null;
}

export interface RoomView {
  code: string;
  status: RoomStatus;
  hostId: string;
  seed: number;
  size: number;
  maxPlays: number;
  /** Server time the current race starts (after the countdown); 0 before the first race. */
  startsAt: number;
  timeLimitMs: number;
  members: MemberView[];
}

// ---------- Client → server ----------

export type ClientMessage =
  | { action: 'create'; name: string }
  | { action: 'join'; room: string; name: string }
  | { action: 'start' }
  | ({ action: 'play'; n: number } & Move)
  | { action: 'leave' }
  | { action: 'dailySubmit'; day: string; playerId: string; name: string; moves: Move[] }
  | { action: 'dailyTop'; day: string; playerId: string }
  | { action: 'ping' };

// ---------- Server → client ----------

export interface DailyEntry {
  rank: number;
  name: string;
  plays: number;
}

export type ErrorCode =
  | 'bad-request'
  | 'no-room'
  | 'not-in-room'
  | 'not-host'
  | 'not-ready'
  | 'rejected'
  | 'too-late'
  | 'full'
  | 'server';

export type ServerMessage =
  | { type: 'room'; now: number; you: string; room: RoomView }
  | { type: 'progress'; now: number; member: MemberView }
  | { type: 'left'; now: number; id: string; hostId: string }
  | { type: 'error'; now: number; code: ErrorCode; message: string }
  | { type: 'daily'; now: number; day: string; top: DailyEntry[]; you: DailyEntry | null; total: number }
  | { type: 'pong'; now: number };

/** Largest message the server accepts, in characters. */
export const MAX_MESSAGE_LENGTH = 4096;

/** Is the race in this room over (everyone finished, or the clock plus grace ran out)? */
export function raceOver(room: RoomView, now: number, graceMs = 0): boolean {
  if (room.status !== 'racing') return false;
  if (now > room.startsAt + room.timeLimitMs + graceMs) return true;
  const players = room.members.filter((m) => m.role === 'player');
  return players.length > 0 && players.every((m) => m.finishedAt !== null);
}
