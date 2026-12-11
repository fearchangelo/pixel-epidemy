import type { Move } from '../src/game/race';
import type { Role, RoomStatus } from '../src/net/protocol';

export interface RoomMeta {
  code: string;
  status: RoomStatus;
  hostId: string;
  seed: number;
  size: number;
  maxPlays: number;
  startsAt: number;
  playerCount: number;
  spectatorCount: number;
  createdAt: number;
}

export interface Member {
  code: string;
  /** The member's WebSocket connection id. */
  id: string;
  name: string;
  role: Role;
  joinedAt: number;
  moves: Move[];
  solved: boolean;
  finishedAt: number | null;
}

export interface DailyScore {
  day: string;
  playerId: string;
  name: string;
  plays: number;
  moves: Move[];
  at: number;
}

export type AddResult = 'ok' | 'full' | 'no-room';

/**
 * Everything the server keeps. DynamoStore is the real one; MemoryStore backs the tests.
 * Each method is one atomic step, so concurrent Lambdas can't break a room's counts.
 */
export interface Store {
  /** False if the code is taken. */
  createRoom(meta: RoomMeta, host: Member): Promise<boolean>;
  getRoom(code: string): Promise<RoomMeta | null>;
  getMembers(code: string): Promise<Member[]>;
  getMember(code: string, id: string): Promise<Member | null>;
  /** Adds a member if their role still has room (players: max, spectators: max). */
  addMember(member: Member, max: number): Promise<AddResult>;
  /** Removes a member and decrements their role's count; no-op if already gone. */
  removeMember(code: string, id: string): Promise<Member | null>;
  setHost(code: string, hostId: string): Promise<void>;
  /** Puts the room into a new race and clears every player's plays. */
  startRace(code: string, seed: number, startsAt: number, playerIds: readonly string[]): Promise<void>;
  /** Appends a play if the member still has exactly `expected` plays. False if not (duplicate or out of order). */
  recordMove(code: string, id: string, expected: number, move: Move, solved: boolean, finishedAt: number | null): Promise<boolean>;

  setConnection(connectionId: string, code: string): Promise<void>;
  getConnection(connectionId: string): Promise<string | null>;
  deleteConnection(connectionId: string): Promise<void>;

  getDaily(day: string, playerId: string): Promise<DailyScore | null>;
  /** Saves the score if the player has none for the day or this one uses fewer plays. */
  putDailyIfBetter(score: DailyScore): Promise<boolean>;
  listDaily(day: string): Promise<DailyScore[]>;
}

export class MemoryStore implements Store {
  readonly rooms = new Map<string, RoomMeta>();
  readonly members = new Map<string, Member>();
  readonly connections = new Map<string, string>();
  readonly daily = new Map<string, DailyScore>();

  private key(code: string, id: string): string {
    return `${code}/${id}`;
  }

  async createRoom(meta: RoomMeta, host: Member): Promise<boolean> {
    if (this.rooms.has(meta.code)) return false;
    this.rooms.set(meta.code, { ...meta, playerCount: 1, spectatorCount: 0 });
    this.members.set(this.key(meta.code, host.id), structuredClone(host));
    return true;
  }

  async getRoom(code: string): Promise<RoomMeta | null> {
    const room = this.rooms.get(code);
    return room ? { ...room } : null;
  }

  async getMembers(code: string): Promise<Member[]> {
    return [...this.members.values()].filter((m) => m.code === code).map((m) => structuredClone(m));
  }

  async getMember(code: string, id: string): Promise<Member | null> {
    const member = this.members.get(this.key(code, id));
    return member ? structuredClone(member) : null;
  }

  async addMember(member: Member, max: number): Promise<AddResult> {
    const room = this.rooms.get(member.code);
    if (!room) return 'no-room';
    const field = member.role === 'player' ? 'playerCount' : 'spectatorCount';
    if (room[field] >= max) return 'full';
    room[field]++;
    this.members.set(this.key(member.code, member.id), structuredClone(member));
    return 'ok';
  }

  async removeMember(code: string, id: string): Promise<Member | null> {
    const member = this.members.get(this.key(code, id));
    if (!member) return null;
    this.members.delete(this.key(code, id));
    const room = this.rooms.get(code);
    if (room) room[member.role === 'player' ? 'playerCount' : 'spectatorCount']--;
    return member;
  }

  async setHost(code: string, hostId: string): Promise<void> {
    const room = this.rooms.get(code);
    if (room) room.hostId = hostId;
  }

  async startRace(code: string, seed: number, startsAt: number, playerIds: readonly string[]): Promise<void> {
    const room = this.rooms.get(code);
    if (!room) return;
    Object.assign(room, { status: 'racing', seed, startsAt });
    for (const id of playerIds) {
      const member = this.members.get(this.key(code, id));
      if (member) Object.assign(member, { moves: [], solved: false, finishedAt: null });
    }
  }

  async recordMove(code: string, id: string, expected: number, move: Move, solved: boolean, finishedAt: number | null): Promise<boolean> {
    const member = this.members.get(this.key(code, id));
    if (!member || member.moves.length !== expected) return false;
    member.moves.push({ ...move });
    member.solved = solved;
    member.finishedAt = finishedAt;
    return true;
  }

  async setConnection(connectionId: string, code: string): Promise<void> {
    this.connections.set(connectionId, code);
  }

  async getConnection(connectionId: string): Promise<string | null> {
    return this.connections.get(connectionId) ?? null;
  }

  async deleteConnection(connectionId: string): Promise<void> {
    this.connections.delete(connectionId);
  }

  async getDaily(day: string, playerId: string): Promise<DailyScore | null> {
    const score = this.daily.get(this.key(day, playerId));
    return score ? structuredClone(score) : null;
  }

  async putDailyIfBetter(score: DailyScore): Promise<boolean> {
    const existing = this.daily.get(this.key(score.day, score.playerId));
    if (existing && existing.plays <= score.plays) return false;
    this.daily.set(this.key(score.day, score.playerId), structuredClone(score));
    return true;
  }

  async listDaily(day: string): Promise<DailyScore[]> {
    return [...this.daily.values()].filter((s) => s.day === day).map((s) => structuredClone(s));
  }
}
