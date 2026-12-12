/**
 * Smoke test against a deployed server: two bots join a room, race, and one submits a daily solve.
 * Usage: npx tsx scripts/smoke-race.ts wss://…/live
 */
import { DAILY_PLAYS, DAILY_SIZE, dailySeed, seededBoard, utcDay } from '../src/game/race';
import { greedyPath } from '../src/game/solver';
import type { ClientMessage, ServerMessage } from '../src/net/protocol';

const url = process.argv[2];
if (!url) throw new Error('Pass the WebSocket URL');

class Bot {
  readonly inbox: ServerMessage[] = [];
  private constructor(private readonly ws: WebSocket) {
    ws.addEventListener('message', (e) => this.inbox.push(JSON.parse(String(e.data))));
  }
  static open(): Promise<Bot> {
    const ws = new WebSocket(url);
    return new Promise((resolve, reject) => {
      ws.addEventListener('open', () => resolve(new Bot(ws)));
      ws.addEventListener('error', reject);
    });
  }
  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message));
  }
  async next<T extends ServerMessage['type']>(type: T, test: (m: Extract<ServerMessage, { type: T }>) => boolean = () => true) {
    for (let i = 0; i < 100; i++) {
      const found = this.inbox.find((m) => m.type === type && test(m as never));
      if (found) {
        this.inbox.splice(this.inbox.indexOf(found), 1);
        return found as Extract<ServerMessage, { type: T }>;
      }
      const error = this.inbox.find((m) => m.type === 'error');
      if (error) throw new Error(`Server error: ${JSON.stringify(error)}`);
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out waiting for ${type}`);
  }
  close(): void {
    this.ws.close();
  }
}

const t0 = Date.now();
const [a, b] = await Promise.all([Bot.open(), Bot.open()]);
a.send({ action: 'ping' });
await a.next('pong');
console.log(`ping ok (${Date.now() - t0} ms incl. connect)`);

a.send({ action: 'create', name: 'Brisk Otter' });
const created = await a.next('room');
const code = created.room.code;
console.log(`room ${code} created`);
b.send({ action: 'join', room: code, name: 'Calm Yak' });
const joined = await b.next('room');
console.log(`b joined; members: ${joined.room.members.map((m) => `${m.name}(${m.role})`).join(', ')}`);

a.send({ action: 'start' });
const started = await b.next('room', (m) => m.room.status === 'racing');
const { seed, size, startsAt } = started.room;
const wait = startsAt - started.now;
console.log(`race starts in ${wait} ms on seed ${seed}`);
await new Promise((r) => setTimeout(r, wait + 100));

const plan = greedyPath(seededBoard(seed, size), 25)!;
let t = Date.now();
for (const [n, move] of plan.entries()) {
  a.send({ action: 'play', n, ...move });
  await b.next('progress', (m) => m.member.plays === n + 1);
}
const done = (await a.inbox.filter((m) => m.type === 'progress').at(-1)) as Extract<ServerMessage, { type: 'progress' }>;
console.log(`a played ${plan.length} plays, avg round trip to b ${Math.round((Date.now() - t) / plan.length)} ms; solved=${done.member.solved}`);

const day = utcDay(Date.now());
const daily = greedyPath(seededBoard(dailySeed(day), DAILY_SIZE), DAILY_PLAYS)!;
a.send({ action: 'dailySubmit', day, playerId: 'smoke-test-bot', name: 'Brisk Otter', moves: daily });
const board = await a.next('daily');
console.log(`daily ${day}: you=${JSON.stringify(board.you)} total=${board.total}`);

b.close();
const left = await a.next('left');
console.log(`a saw b leave; host=${left.hostId === created.you ? 'a' : 'b'}`);
a.close();
console.log('SMOKE OK');
