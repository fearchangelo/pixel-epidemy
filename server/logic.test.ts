import { beforeEach, describe, expect, it } from 'vitest';
import { DAILY_PLAYS, DAILY_SIZE, dailySeed, RACE_COUNTDOWN_MS, RACE_TIME_MS, seededBoard, type Move } from '../src/game/race';
import { seededRng } from '../src/game/random';
import { greedyPath } from '../src/game/solver';
import type { ServerMessage } from '../src/net/protocol';
import { handleEvent, type Deps } from './logic';
import { MemoryStore } from './store';

let store: MemoryStore;
let clock: number;
let inbox: Map<string, ServerMessage[]>;
let gone: Set<string>;
let deps: Deps;

beforeEach(() => {
  store = new MemoryStore();
  clock = Date.UTC(2026, 11, 11, 12);
  inbox = new Map();
  gone = new Set();
  deps = {
    store,
    now: () => clock,
    rng: seededRng(1),
    send: async (id, message) => {
      if (gone.has(id)) return false;
      inbox.set(id, [...(inbox.get(id) ?? []), message]);
      return true;
    },
  };
});

const send = (connectionId: string, body: object) => handleEvent({ type: 'message', connectionId, body: JSON.stringify(body) }, deps);

function last<T extends ServerMessage['type']>(id: string, type: T): Extract<ServerMessage, { type: T }> {
  const found = (inbox.get(id) ?? []).filter((m) => m.type === type).at(-1);
  if (!found) throw new Error(`${id} got no ${type} message`);
  return found as Extract<ServerMessage, { type: T }>;
}

async function roomWith(...ids: string[]): Promise<string> {
  await send(ids[0], { action: 'create', name: 'Brisk Otter' });
  const code = last(ids[0], 'room').room.code;
  for (const id of ids.slice(1)) await send(id, { action: 'join', room: code, name: 'Calm Yak' });
  return code;
}

async function startRace(host: string): Promise<{ seed: number; size: number }> {
  await send(host, { action: 'start' });
  const { room } = last(host, 'room');
  clock = room.startsAt;
  return { seed: room.seed, size: room.size };
}

function plan(seed: number, size: number): Move[] {
  return greedyPath(seededBoard(seed, size), 60) ?? [];
}

describe('rooms', () => {
  it('creates a room and lets others join it as players', async () => {
    const code = await roomWith('a', 'b');
    const { room, you } = last('b', 'room');
    expect(you).toBe('b');
    expect(room).toMatchObject({ code, status: 'lobby', hostId: 'a' });
    expect(room.members.map((m) => [m.id, m.role])).toEqual([
      ['a', 'player'],
      ['b', 'player'],
    ]);
    expect(last('a', 'room').room.members).toHaveLength(2);
  });

  it('renames a joiner whose name is already in the room', async () => {
    await send('a', { action: 'create', name: 'Brisk Otter' });
    await send('b', { action: 'join', room: last('a', 'room').room.code, name: 'Brisk Otter' });
    const names = last('b', 'room').room.members.map((m) => m.name);
    expect(new Set(names).size).toBe(2);
    expect(names[0]).toBe('Brisk Otter');
  });

  it('rejects bad names, codes and unknown rooms', async () => {
    await send('a', { action: 'create', name: '<b>hi</b>' });
    expect(last('a', 'error').code).toBe('bad-request');
    await send('a', { action: 'join', room: 'XX', name: 'Brisk Otter' });
    expect(last('a', 'error').code).toBe('bad-request');
    await send('a', { action: 'join', room: 'BCDF', name: 'Brisk Otter' });
    expect(last('a', 'error').code).toBe('no-room');
    await handleEvent({ type: 'message', connectionId: 'a', body: 'not json' }, deps);
    expect(last('a', 'error').message).toMatch(/JSON/);
  });

  it('makes the fifth joiner a spectator', async () => {
    await roomWith('a', 'b', 'c', 'd', 'e');
    const roles = last('a', 'room').room.members.map((m) => m.role);
    expect(roles).toEqual(['player', 'player', 'player', 'player', 'spectator']);
  });

  it('only lets the host start, and hands the room over when the host leaves', async () => {
    await roomWith('a', 'b', 'c');
    await send('b', { action: 'start' });
    expect(last('b', 'error').code).toBe('not-host');
    await handleEvent({ type: 'disconnect', connectionId: 'a' }, deps);
    expect(last('b', 'left')).toMatchObject({ id: 'a', hostId: 'b' });
    await send('b', { action: 'start' });
    expect(last('c', 'room').room.status).toBe('racing');
  });

  it('removes members whose connection has gone when broadcasting', async () => {
    await roomWith('a', 'b');
    gone.add('b');
    await send('a', { action: 'start' });
    expect([...store.members.values()].map((m) => m.id)).toEqual(['a']);
  });

  it('makes late joiners spectators', async () => {
    const code = await roomWith('a');
    await startRace('a');
    await send('z', { action: 'join', room: code, name: 'Calm Yak' });
    expect(last('z', 'room').room.members.find((m) => m.id === 'z')?.role).toBe('spectator');
  });
});

describe('racing', () => {
  it('checks plays, broadcasts progress and records a solve', async () => {
    await roomWith('a', 'b');
    const { seed, size } = await startRace('a');
    const moves = plan(seed, size);
    expect(moves.length).toBeGreaterThan(0);
    for (const [n, move] of moves.entries()) await send('a', { action: 'play', n, ...move });
    const progress = last('b', 'progress');
    expect(progress.member).toMatchObject({ id: 'a', plays: moves.length, solved: true, finishedAt: clock });
    expect(new Set(progress.member.rows!.join('')).size).toBe(1);
  });

  it('refuses plays before the countdown ends and after time runs out', async () => {
    await roomWith('a');
    await send('a', { action: 'start' });
    const { room } = last('a', 'room');
    expect(room.startsAt).toBe(clock + RACE_COUNTDOWN_MS);
    const move = plan(room.seed, room.size)[0];
    await send('a', { action: 'play', n: 0, ...move });
    expect(last('a', 'error').message).toMatch(/not started/);
    clock = room.startsAt + RACE_TIME_MS + 60_000;
    await send('a', { action: 'play', n: 0, ...move });
    expect(last('a', 'error').code).toBe('too-late');
  });

  it('rejects plays that change nothing and ignores duplicates', async () => {
    await roomWith('a');
    const { seed, size } = await startRace('a');
    const board = seededBoard(seed, size);
    await send('a', { action: 'play', n: 0, x: 0, y: 0, color: board.colorAt(0, 0) });
    expect(last('a', 'error').code).toBe('rejected');
    const move = plan(seed, size)[0];
    await send('a', { action: 'play', n: 0, ...move });
    await send('a', { action: 'play', n: 0, ...move });
    expect(last('a', 'room').room.members[0].plays).toBe(1);
    expect(store.members.get(`${last('a', 'room').room.code}/a`)!.moves).toHaveLength(1);
  });

  it('allows a rematch only once the race is over', async () => {
    await roomWith('a', 'b');
    const { seed, size } = await startRace('a');
    await send('a', { action: 'start' });
    expect(last('a', 'error').code).toBe('not-ready');
    clock += RACE_TIME_MS + 1;
    await send('a', { action: 'start' });
    const { room } = last('b', 'room');
    expect(room.seed).not.toBe(seed);
    expect(room.members.every((m) => m.plays === 0)).toBe(true);
    expect(size).toBe(room.size);
  });
});

describe('daily puzzle', () => {
  const day = '2026-12-11';
  const moves = () => greedyPath(seededBoard(dailySeed(day), DAILY_SIZE), DAILY_PLAYS) ?? [];

  it('records a verified solve and ranks it', async () => {
    const solution = moves();
    expect(solution.length).toBeGreaterThan(0);
    await send('a', { action: 'dailySubmit', day, playerId: 'player-aaaa', name: 'Brisk Otter', moves: solution });
    const reply = last('a', 'daily');
    expect(reply.top).toEqual([{ rank: 1, name: 'Brisk Otter', plays: solution.length }]);
    expect(reply.you).toEqual({ rank: 1, name: 'Brisk Otter', plays: solution.length });
  });

  it('refuses plays that do not solve the board, and days far from today', async () => {
    const solution = moves();
    await send('a', { action: 'dailySubmit', day, playerId: 'player-aaaa', name: 'Brisk Otter', moves: solution.slice(0, -1) });
    expect(last('a', 'error').code).toBe('rejected');
    await send('a', { action: 'dailySubmit', day: '2020-01-01', playerId: 'player-aaaa', name: 'Brisk Otter', moves: solution });
    expect(last('a', 'error').message).toMatch(/not open/);
    expect(store.daily.size).toBe(0);
  });

  it('keeps each player’s best score and shares ranks on ties', async () => {
    await store.putDailyIfBetter({ day, playerId: 'p1-xxxxxx', name: 'Calm Yak', plays: 20, moves: [], at: 1 });
    await store.putDailyIfBetter({ day, playerId: 'p2-xxxxxx', name: 'Swift Seal', plays: 20, moves: [], at: 2 });
    await store.putDailyIfBetter({ day, playerId: 'p3-xxxxxx', name: 'Tiny Newt', plays: 25, moves: [], at: 0 });
    expect(await store.putDailyIfBetter({ day, playerId: 'p3-xxxxxx', name: 'Tiny Newt', plays: 26, moves: [], at: 3 })).toBe(false);
    await send('a', { action: 'dailyTop', day, playerId: 'p3-xxxxxx' });
    const reply = last('a', 'daily');
    expect(reply.top.map((e) => [e.rank, e.name])).toEqual([
      [1, 'Calm Yak'],
      [1, 'Swift Seal'],
      [3, 'Tiny Newt'],
    ]);
    expect(reply.you).toMatchObject({ rank: 3, plays: 25 });
  });
});
