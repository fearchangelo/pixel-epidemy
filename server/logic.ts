/**
 * The race server's behavior, independent of AWS: every event goes through `handleEvent`,
 * which talks to the world only through a Store and a Sender.
 */
import {
  DAILY_PLAYS,
  DAILY_SIZE,
  dailySeed,
  isDay,
  isMove,
  isValidName,
  MAX_PLAYERS,
  MAX_SPECTATORS,
  normalizeRoomCode,
  RACE_COUNTDOWN_MS,
  RACE_GRACE_MS,
  RACE_PLAYS,
  RACE_SIZE,
  RACE_TIME_MS,
  randomName,
  randomRoomCode,
  randomSeed,
  replay,
  utcDay,
  type Move,
} from '../src/game/race';
import {
  MAX_MESSAGE_LENGTH,
  raceOver,
  type DailyEntry,
  type ErrorCode,
  type MemberView,
  type RoomView,
  type ServerMessage,
} from '../src/net/protocol';
import type { Member, RoomMeta, Store } from './store';

/** Delivers a message to one connection. Resolves false when the connection is gone. */
export type Sender = (connectionId: string, message: ServerMessage) => Promise<boolean>;

export interface Deps {
  store: Store;
  send: Sender;
  now: () => number;
  rng: () => number;
}

export type ServerEvent =
  | { type: 'connect'; connectionId: string }
  | { type: 'disconnect'; connectionId: string }
  | { type: 'message'; connectionId: string; body: string };

const DAILY_TOP = 10;
const PLAYER_ID = /^[A-Za-z0-9-]{8,64}$/;
const DAY_MS = 86_400_000;

class ClientError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export async function handleEvent(event: ServerEvent, deps: Deps): Promise<void> {
  if (event.type === 'connect') return;
  if (event.type === 'disconnect') {
    await leave(event.connectionId, deps);
    return;
  }
  try {
    await handleMessage(event.connectionId, event.body, deps);
  } catch (error) {
    const known = error instanceof ClientError;
    if (!known) console.error('Unhandled error', error);
    await deps.send(event.connectionId, {
      type: 'error',
      now: deps.now(),
      code: known ? error.code : 'server',
      message: known ? error.message : 'Something went wrong on the server.',
    });
  }
}

async function handleMessage(connectionId: string, body: string, deps: Deps): Promise<void> {
  if (body.length > MAX_MESSAGE_LENGTH) throw new ClientError('bad-request', 'Message too large.');
  let message: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error();
    message = parsed as Record<string, unknown>;
  } catch {
    throw new ClientError('bad-request', 'Messages must be JSON objects.');
  }

  switch (message.action) {
    case 'ping':
      await deps.send(connectionId, { type: 'pong', now: deps.now() });
      return;
    case 'create':
      return create(connectionId, message, deps);
    case 'join':
      return join(connectionId, message, deps);
    case 'start':
      return start(connectionId, deps);
    case 'play':
      return play(connectionId, message, deps);
    case 'leave':
      return leave(connectionId, deps);
    case 'dailySubmit':
      return dailySubmit(connectionId, message, deps);
    case 'dailyTop':
      return dailyTop(connectionId, message, deps);
    default:
      throw new ClientError('bad-request', 'Unknown action.');
  }
}

// ---------- Rooms ----------

function newMember(code: string, id: string, name: string, role: Member['role'], now: number): Member {
  return { code, id, name, role, joinedAt: now, moves: [], solved: false, finishedAt: null };
}

async function create(connectionId: string, message: Record<string, unknown>, deps: Deps): Promise<void> {
  if (!isValidName(message.name)) throw new ClientError('bad-request', 'Invalid name.');
  await leave(connectionId, deps);
  const now = deps.now();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomRoomCode(deps.rng);
    const meta: RoomMeta = {
      code,
      status: 'lobby',
      hostId: connectionId,
      seed: 0,
      size: RACE_SIZE,
      maxPlays: RACE_PLAYS,
      startsAt: 0,
      playerCount: 1,
      spectatorCount: 0,
      createdAt: now,
    };
    if (await deps.store.createRoom(meta, newMember(code, connectionId, message.name, 'player', now))) {
      await deps.store.setConnection(connectionId, code);
      await broadcastRoom(code, deps);
      return;
    }
  }
  throw new ClientError('server', 'Could not find a free room code. Try again.');
}

async function join(connectionId: string, message: Record<string, unknown>, deps: Deps): Promise<void> {
  const code = normalizeRoomCode(message.room);
  if (!code) throw new ClientError('bad-request', 'Room codes are 4 letters.');
  if (!isValidName(message.name)) throw new ClientError('bad-request', 'Invalid name.');
  const room = await deps.store.getRoom(code);
  if (!room) throw new ClientError('no-room', `There is no room ${code}. Check the code?`);
  if (await deps.store.getMember(code, connectionId)) {
    await sendRoom(connectionId, room, deps);
    return;
  }
  await leave(connectionId, deps);

  const now = deps.now();
  const name = await uniqueName(code, message.name, deps);
  let result = 'full';
  if (room.status === 'lobby') {
    result = await deps.store.addMember(newMember(code, connectionId, name, 'player', now), MAX_PLAYERS);
  }
  if (result === 'full') {
    result = await deps.store.addMember(newMember(code, connectionId, name, 'spectator', now), MAX_SPECTATORS);
  }
  if (result === 'no-room') throw new ClientError('no-room', `Room ${code} has closed.`);
  if (result === 'full') throw new ClientError('full', `Room ${code} is full.`);
  await deps.store.setConnection(connectionId, code);
  await broadcastRoom(code, deps);
}

/** Two tabs of one browser share a saved name; give a joiner a fresh one if theirs is taken. */
async function uniqueName(code: string, wanted: string, deps: Deps): Promise<string> {
  const taken = new Set((await deps.store.getMembers(code)).map((m) => m.name));
  let name = wanted;
  for (let attempt = 0; taken.has(name) && attempt < 20; attempt++) name = randomName(deps.rng);
  return name;
}

async function start(connectionId: string, deps: Deps): Promise<void> {
  const { room } = await requireMembership(connectionId, deps);
  if (room.hostId !== connectionId) throw new ClientError('not-host', 'Only the host can start the race.');
  const members = await deps.store.getMembers(room.code);
  const now = deps.now();
  if (room.status === 'racing' && !raceOver(toRoomView(room, members), now)) {
    throw new ClientError('not-ready', 'The race is still on.');
  }
  const players = members.filter((m) => m.role === 'player').map((m) => m.id);
  await deps.store.startRace(room.code, randomSeed(deps.rng), now + RACE_COUNTDOWN_MS, players);
  await broadcastRoom(room.code, deps);
}

async function play(connectionId: string, message: Record<string, unknown>, deps: Deps): Promise<void> {
  const move = { x: message.x, y: message.y, color: message.color };
  if (!isMove(move) || !Number.isInteger(message.n)) throw new ClientError('bad-request', 'Invalid play.');
  const { room, member } = await requireMembership(connectionId, deps);
  const now = deps.now();
  if (room.status !== 'racing' || member.role !== 'player') throw new ClientError('rejected', 'You are not racing.');
  if (now < room.startsAt) throw new ClientError('rejected', 'The race has not started yet.');
  if (now > room.startsAt + RACE_TIME_MS + RACE_GRACE_MS) throw new ClientError('too-late', 'Time is up.');
  if (message.n !== member.moves.length) {
    // A resend of a play already counted, or one out of order: tell the client where it stands.
    await sendRoom(connectionId, room, deps);
    return;
  }

  const moves: Move[] = [...member.moves, move];
  const result = replay(room.seed, room.size, moves, room.maxPlays);
  if (!result.valid) throw new ClientError('rejected', 'That play does not change the board.');
  const finishedAt = result.solved || result.plays >= room.maxPlays ? now : null;
  const saved = await deps.store.recordMove(room.code, connectionId, member.moves.length, move, result.solved, finishedAt);
  if (!saved) {
    await sendRoom(connectionId, room, deps);
    return;
  }
  const updated: Member = { ...member, moves, solved: result.solved, finishedAt };
  await broadcast(room.code, { type: 'progress', now, member: toMemberView(room, updated) }, deps);
}

async function leave(connectionId: string, deps: Deps): Promise<void> {
  const code = await deps.store.getConnection(connectionId);
  if (!code) return;
  await deps.store.deleteConnection(connectionId);
  await removeFromRoom(code, connectionId, deps);
}

async function removeFromRoom(code: string, id: string, deps: Deps): Promise<void> {
  const removed = await deps.store.removeMember(code, id);
  if (!removed) return;
  const room = await deps.store.getRoom(code);
  if (!room) return;
  let hostId = room.hostId;
  if (hostId === id) {
    // Hand the room to the longest-waiting player, or a spectator if no players are left.
    const members = await deps.store.getMembers(code);
    const next = [...members].sort((a, b) => Number(a.role !== 'player') - Number(b.role !== 'player') || a.joinedAt - b.joinedAt)[0];
    if (!next) return;
    hostId = next.id;
    await deps.store.setHost(code, hostId);
  }
  await broadcast(code, { type: 'left', now: deps.now(), id, hostId }, deps);
}

async function requireMembership(connectionId: string, deps: Deps): Promise<{ room: RoomMeta; member: Member }> {
  const code = await deps.store.getConnection(connectionId);
  if (!code) throw new ClientError('not-in-room', 'Join a room first.');
  const [room, member] = await Promise.all([deps.store.getRoom(code), deps.store.getMember(code, connectionId)]);
  if (!room || !member) throw new ClientError('not-in-room', 'Join a room first.');
  return { room, member };
}

// ---------- Views and delivery ----------

function toMemberView(room: RoomMeta, member: Member): MemberView {
  const racing = room.status === 'racing' && member.role === 'player';
  return {
    id: member.id,
    name: member.name,
    role: member.role,
    joinedAt: member.joinedAt,
    plays: racing ? member.moves.length : 0,
    rows: racing ? replay(room.seed, room.size, member.moves, room.maxPlays).board.toRows() : null,
    solved: racing && member.solved,
    finishedAt: racing ? member.finishedAt : null,
  };
}

function toRoomView(room: RoomMeta, members: readonly Member[]): RoomView {
  return {
    code: room.code,
    status: room.status,
    hostId: room.hostId,
    seed: room.seed,
    size: room.size,
    maxPlays: room.maxPlays,
    startsAt: room.startsAt,
    timeLimitMs: RACE_TIME_MS,
    members: [...members].sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id)).map((m) => toMemberView(room, m)),
  };
}

async function sendRoom(connectionId: string, room: RoomMeta, deps: Deps): Promise<void> {
  const members = await deps.store.getMembers(room.code);
  await deps.send(connectionId, { type: 'room', now: deps.now(), you: connectionId, room: toRoomView(room, members) });
}

async function broadcastRoom(code: string, deps: Deps): Promise<void> {
  const [room, members] = await Promise.all([deps.store.getRoom(code), deps.store.getMembers(code)]);
  if (!room) return;
  const view = toRoomView(room, members);
  const now = deps.now();
  await deliver(code, members, (id) => ({ type: 'room', now, you: id, room: view }), deps);
}

async function broadcast(code: string, message: ServerMessage, deps: Deps): Promise<void> {
  await deliver(code, await deps.store.getMembers(code), () => message, deps);
}

/** Sends to every member; members whose connection is gone are removed from the room. */
async function deliver(code: string, members: readonly Member[], build: (id: string) => ServerMessage, deps: Deps): Promise<void> {
  const results = await Promise.all(members.map(async (m) => ({ id: m.id, ok: await deps.send(m.id, build(m.id)) })));
  for (const { id, ok } of results) {
    if (ok) continue;
    await deps.store.deleteConnection(id);
    await removeFromRoom(code, id, deps);
  }
}

// ---------- Daily Puzzle ----------

function checkDay(day: unknown, now: number): string {
  if (!isDay(day)) throw new ClientError('bad-request', 'Invalid day.');
  // Allow the days either side of the server's, so players near midnight in any time zone can submit.
  const near = [now - DAY_MS, now, now + DAY_MS].map(utcDay);
  if (!near.includes(day)) throw new ClientError('rejected', 'That day is not open.');
  return day;
}

async function dailySubmit(connectionId: string, message: Record<string, unknown>, deps: Deps): Promise<void> {
  const now = deps.now();
  const day = checkDay(message.day, now);
  const { playerId, name, moves } = message;
  if (typeof playerId !== 'string' || !PLAYER_ID.test(playerId)) throw new ClientError('bad-request', 'Invalid player id.');
  if (!isValidName(name)) throw new ClientError('bad-request', 'Invalid name.');
  if (!Array.isArray(moves) || moves.length > DAILY_PLAYS || !moves.every(isMove)) {
    throw new ClientError('bad-request', 'Invalid plays.');
  }
  const result = replay(dailySeed(day), DAILY_SIZE, moves, DAILY_PLAYS);
  if (!result.valid || !result.solved) throw new ClientError('rejected', 'Those plays do not solve the board.');
  await deps.store.putDailyIfBetter({ day, playerId, name, plays: result.plays, moves, at: now });
  await sendDaily(connectionId, day, playerId, deps);
}

async function dailyTop(connectionId: string, message: Record<string, unknown>, deps: Deps): Promise<void> {
  const day = checkDay(message.day, deps.now());
  const playerId = typeof message.playerId === 'string' && PLAYER_ID.test(message.playerId) ? message.playerId : '';
  await sendDaily(connectionId, day, playerId, deps);
}

async function sendDaily(connectionId: string, day: string, playerId: string, deps: Deps): Promise<void> {
  const scores = (await deps.store.listDaily(day)).sort((a, b) => a.plays - b.plays || a.at - b.at);
  // Equal plays share a rank, as in "1, 2, 2, 4".
  const ranks: number[] = [];
  scores.forEach((s, i) => ranks.push(i > 0 && scores[i - 1].plays === s.plays ? ranks[i - 1] : i + 1));
  const entry = (i: number): DailyEntry => ({ rank: ranks[i], name: scores[i].name, plays: scores[i].plays });
  const mine = scores.findIndex((s) => s.playerId === playerId);
  await deps.send(connectionId, {
    type: 'daily',
    now: deps.now(),
    day,
    top: scores.slice(0, DAILY_TOP).map((_, i) => entry(i)),
    you: mine === -1 ? null : entry(mine),
    total: scores.length,
  });
}
