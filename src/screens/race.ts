/**
 * Race: lobby, countdown, the race itself and the results, for players and spectators.
 * The server is the referee; this screen paints the player's own board straight away
 * (so taps feel instant) and falls back to the server's copy if a play is refused.
 */
import { Board } from '../game/board';
import { COLORS, type Color } from '../game/colors';
import { loadIdentity } from '../game/identity';
import { compareStandings, largestRegionOfRows, seededBoard, type RaceStanding } from '../game/race';
import { formatTime } from '../game/session';
import { GameClient } from '../net/client';
import { raceOver, type MemberView, type RoomView, type ServerMessage } from '../net/protocol';
import {
  drawBackground,
  drawBoardTiles,
  drawButton,
  drawCenteredText,
  drawGroupOutline,
  drawPanel,
  drawParagraph,
  drawSelection,
  drawText,
  drawTile,
  drawWell,
  measureText,
  TEXT_BODY,
  TEXT_GOLD,
  TEXT_MUTED,
} from '../render/draw';
import {
  BOARD_FRAME,
  boardMetrics,
  boardTileAt,
  colorButtonAt,
  colorButtonRect,
  contains,
  PANEL,
  type BoardMetrics,
  type Rect,
} from '../render/layout';
import type { Navigator, Screen } from './screen';

export type RaceIntent = { kind: 'create' } | { kind: 'join'; code: string };

const LEAVE_BUTTON: Rect = { x: 20, y: 736, w: 120, h: 44 };
const COPY_BUTTON: Rect = { x: 90, y: 252, w: 300, h: 56 };
const START_BUTTON: Rect = { x: 90, y: 640, w: 300, h: 64 };
const REMATCH_BUTTON: Rect = { x: 90, y: 384, w: 300, h: 56 };
const MEMBERS_PANEL: Rect = { x: 50, y: 330, w: 380, h: 290 };
const FLASH_MS = 450;
const NOTICE_MS = 2_500;
/** A marker color per player slot, in join order. */
const SLOT_COLORS: readonly Color[] = ['R', 'B', 'G', 'Y'];

type Phase = 'connecting' | 'failed' | 'lobby' | 'countdown' | 'racing' | 'over';

interface Opponent {
  member: MemberView;
  board: Board;
}

export class RaceScreen implements Screen {
  private readonly client: GameClient;
  private readonly unsubscribe: () => void;
  private room: RoomView | null = null;
  private you = '';
  private failure: string | null = null;
  private notice: { text: string; ms: number } | null = null;
  /** Identifies the current race (seed and start), to notice a rematch. */
  private raceKey = '';
  private myBoard: Board | null = null;
  private myPlays = 0;
  private selectedColor: Color = 'R';
  private readonly boards = new Map<string, Board>();
  private hoverTile: { x: number; y: number } | null = null;
  private flash: { tiles: Array<[number, number]>; ms: number } | null = null;
  private metrics: BoardMetrics = boardMetrics(12);

  constructor(
    private readonly nav: Navigator,
    intent: RaceIntent,
    client?: GameClient,
  ) {
    this.client = client ?? new GameClient();
    this.unsubscribe = this.client.on((message) => this.receive(message));
    const { name } = loadIdentity();
    if (intent.kind === 'create') this.client.send({ action: 'create', name });
    else this.client.send({ action: 'join', room: intent.code, name });
  }

  // ---------- State ----------

  private get me(): MemberView | undefined {
    return this.room?.members.find((m) => m.id === this.you);
  }

  private get isPlayer(): boolean {
    return this.me?.role === 'player';
  }

  private get isHost(): boolean {
    return this.room?.hostId === this.you;
  }

  private get players(): MemberView[] {
    return this.room?.members.filter((m) => m.role === 'player') ?? [];
  }

  private get phase(): Phase {
    if (this.failure) return 'failed';
    if (!this.room) return this.client.state === 'closed' ? 'failed' : 'connecting';
    if (this.room.status === 'lobby') return 'lobby';
    const now = this.client.serverNow();
    if (now < this.room.startsAt) return 'countdown';
    return raceOver(this.room, now) ? 'over' : 'racing';
  }

  private get timeLeftMs(): number {
    if (!this.room) return 0;
    return Math.max(0, this.room.startsAt + this.room.timeLimitMs - this.client.serverNow());
  }

  /** This player can still tap: racing, has plays and time left, not solved. */
  private get canPlay(): boolean {
    if (this.phase !== 'racing' || !this.isPlayer || !this.myBoard || !this.room) return false;
    return !this.myBoard.isSolved() && this.myPlays < this.room.maxPlays && this.timeLeftMs > 0;
  }

  private receive(message: ServerMessage): void {
    switch (message.type) {
      case 'room':
        this.you = message.you;
        this.room = message.room;
        this.syncRace();
        for (const member of message.room.members) this.applyMember(member, true);
        break;
      case 'progress':
        if (!this.room) return;
        this.room.members = this.room.members.map((m) => (m.id === message.member.id ? message.member : m));
        this.applyMember(message.member, false);
        break;
      case 'left':
        if (!this.room) return;
        this.room.members = this.room.members.filter((m) => m.id !== message.id);
        this.room.hostId = message.hostId;
        this.boards.delete(message.id);
        if (message.hostId === this.you && message.id !== this.you) this.showNotice('You are the host now');
        break;
      case 'error':
        if (!this.room) {
          this.failure = message.message;
        } else {
          this.showNotice(message.message);
          // The server refused a play: go back to its copy of this board.
          if (message.code === 'rejected' || message.code === 'too-late') this.resyncMine();
        }
        break;
      default:
        break;
    }
  }

  /** On a new race (first one or a rematch), deal everyone the seeded board. */
  private syncRace(): void {
    const room = this.room!;
    if (room.status !== 'racing') {
      this.raceKey = '';
      this.myBoard = null;
      this.boards.clear();
      return;
    }
    const key = `${room.seed}@${room.startsAt}`;
    if (key === this.raceKey) return;
    this.raceKey = key;
    this.myBoard = seededBoard(room.seed, room.size);
    this.myPlays = 0;
    this.selectedColor = 'R';
    this.boards.clear();
    this.flash = null;
    this.metrics = boardMetrics(room.size);
  }

  private applyMember(member: MemberView, fromSnapshot: boolean): void {
    if (!member.rows) return;
    const existing = this.boards.get(member.id);
    if (existing) existing.restore(member.rows);
    else this.boards.set(member.id, Board.fromRows(member.rows));
    // A snapshot that disagrees with our count means a play was dropped or refused.
    if (member.id === this.you && fromSnapshot && member.plays !== this.myPlays) this.resyncMine();
  }

  private resyncMine(): void {
    const me = this.me;
    if (!me?.rows || !this.myBoard) return;
    this.myBoard.restore(me.rows);
    this.myPlays = me.plays;
  }

  private showNotice(text: string): void {
    this.notice = { text, ms: 0 };
  }

  // ---------- Actions ----------

  private leave(): void {
    this.client.send({ action: 'leave' });
    this.unsubscribe();
    this.client.close();
    this.nav.showMenu();
  }

  private inviteUrl(): string {
    return `${location.origin}${location.pathname}?room=${this.room?.code ?? ''}`;
  }

  private async copyInvite(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.inviteUrl());
      this.showNotice('Invite link copied!');
    } catch {
      this.showNotice(this.inviteUrl());
    }
  }

  private play(x: number, y: number): void {
    const board = this.myBoard!;
    const color = this.selectedColor;
    if (board.paint(x, y, color) === 0) {
      this.flash = { tiles: board.groupOf(x, y), ms: 0 };
      return;
    }
    const n = this.myPlays++;
    this.client.send({ action: 'play', n, x, y, color });
  }

  // ---------- Screen ----------

  update(msElapsed: number): void {
    this.myBoard?.update(msElapsed);
    for (const board of this.boards.values()) board.update(msElapsed);
    if (this.flash && (this.flash.ms += msElapsed) > FLASH_MS) this.flash = null;
    if (this.notice && (this.notice.ms += msElapsed) > NOTICE_MS) this.notice = null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawBackground(ctx);
    switch (this.phase) {
      case 'connecting':
        drawCenteredText(ctx, 'Connecting…', 380, 30);
        break;
      case 'failed':
        drawCenteredText(ctx, 'Race', 200, 40, { shadow: 3, stretch: 1.15 });
        drawParagraph(ctx, this.failure ?? 'Could not reach the race server. Check your connection and try again.', 320, 380, 18);
        break;
      case 'lobby':
        this.drawLobby(ctx);
        break;
      default:
        if (this.isPlayer) this.drawRace(ctx);
        else this.drawSpectate(ctx);
        if (this.phase === 'over') this.drawResults(ctx);
    }
    drawButton(ctx, LEAVE_BUTTON, this.phase === 'failed' ? 'Back' : 'Leave', 20);
    if (this.room) drawText(ctx, `Room ${this.room.code}`, 330, 765, 18, { color: TEXT_MUTED, shadow: 0 });
    if (this.notice) this.drawNotice(ctx, this.notice.text);
  }

  private drawLobby(ctx: CanvasRenderingContext2D): void {
    const room = this.room!;
    drawCenteredText(ctx, 'Race', 90, 40, { shadow: 3, stretch: 1.15 });
    drawParagraph(ctx, 'Room code', 150, 380, 16, TEXT_MUTED);
    drawCenteredText(ctx, room.code.split('').join(' '), 220, 60, { shadow: 3, stretch: 1.1 });
    drawButton(ctx, COPY_BUTTON, 'Copy invite link', 22);

    drawPanel(ctx, MEMBERS_PANEL, 16);
    const players = this.players;
    const spectators = room.members.length - players.length;
    drawText(ctx, `Players ${players.length}/4`, MEMBERS_PANEL.x + 24, MEMBERS_PANEL.y + 40, 20);
    players.forEach((m, i) => {
      const y = MEMBERS_PANEL.y + 62 + i * 50;
      drawTile(ctx, MEMBERS_PANEL.x + 24, y, 32, SLOT_COLORS[i]);
      const tags = [m.id === room.hostId ? 'host' : '', m.id === this.you ? 'you' : ''].filter(Boolean).join(', ');
      drawText(ctx, m.name, MEMBERS_PANEL.x + 70, y + 24, 20, { color: TEXT_BODY, shadow: 0 });
      if (tags) drawText(ctx, tags, MEMBERS_PANEL.x + 290, y + 24, 15, { color: TEXT_MUTED, shadow: 0 });
    });
    if (spectators > 0) {
      drawText(ctx, `+ ${spectators} watching`, MEMBERS_PANEL.x + 24, MEMBERS_PANEL.y + MEMBERS_PANEL.h - 20, 16, { color: TEXT_MUTED, shadow: 0 });
    }

    if (this.isHost) {
      drawButton(ctx, START_BUTTON, 'Start race', 28, players.length < 2 ? 'Or wait for friends to join' : `${players.length} players ready`);
    } else {
      drawParagraph(ctx, 'Waiting for the host to start…', 680, 380, 18, TEXT_MUTED);
    }
  }

  private drawRace(ctx: CanvasRenderingContext2D): void {
    const room = this.room!;
    const board = this.myBoard!;
    const { originX, originY, tile } = this.metrics;
    const px = board.width * tile;

    drawPanel(ctx, BOARD_FRAME, 18);
    drawWell(ctx, { x: originX - 6, y: originY - 6, w: px + 12, h: px + 12 });
    drawBoardTiles(ctx, board, originX, originY, tile);
    if (this.flash) {
      const alpha = 1 - this.flash.ms / FLASH_MS;
      drawGroupOutline(ctx, this.flash.tiles, originX, originY, tile, `rgba(255,255,255,${alpha})`);
    }
    if (this.canPlay && this.hoverTile && board.inBounds(this.hoverTile.x, this.hoverTile.y)) {
      const { x, y } = this.hoverTile;
      const changes = board.colorAt(x, y) !== this.selectedColor;
      drawGroupOutline(ctx, board.groupOf(x, y), originX, originY, tile, changes ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.25)');
    }

    drawText(ctx, `Plays ${this.myPlays}/${room.maxPlays}`, 50, 50, 20);
    const time = `Time ${formatTime(this.phase === 'countdown' ? room.timeLimitMs : this.timeLeftMs)}`;
    drawText(ctx, time, 430 - measureText(ctx, time, 20), 50, 20);

    if (this.phase === 'countdown') {
      this.dim(ctx, originX, originY, px);
      const seconds = Math.ceil((room.startsAt - this.client.serverNow()) / 1000);
      drawCenteredText(ctx, String(Math.max(1, seconds)), originY + px / 2 + 30, 96, { shadow: 5, stretch: 1.1 });
    } else if (this.phase === 'racing' && !this.canPlay) {
      this.dim(ctx, originX, originY, px);
      const text = board.isSolved() ? `Solved in ${this.myPlays}!` : this.timeLeftMs > 0 ? 'Out of plays' : "Time's up";
      drawCenteredText(ctx, text, originY + px / 2 - 10, 40, { shadow: 4, stretch: 1.1 });
      drawParagraph(ctx, 'Waiting for the others…', originY + px / 2 + 30, 380, 17, TEXT_BODY);
    }

    drawPanel(ctx, PANEL, 18);
    COLORS.forEach((color, i) => {
      const r = colorButtonRect(i);
      drawTile(ctx, r.x, r.y, r.w, color);
    });
    drawSelection(ctx, colorButtonRect(COLORS.indexOf(this.selectedColor)));
    this.drawOpponents(ctx);
  }

  private dim(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x, y, size, size);
    ctx.restore();
  }

  private opponents(): Opponent[] {
    return this.players
      .filter((m) => m.id !== this.you)
      .map((member) => ({ member, board: this.boards.get(member.id) }))
      .filter((o): o is Opponent => o.board !== undefined);
  }

  /** The other players' boards in miniature, under the color picker. */
  private drawOpponents(ctx: CanvasRenderingContext2D): void {
    const others = this.opponents();
    if (others.length === 0) {
      drawParagraph(ctx, 'Racing solo. Share the room code to race friends.', 630, 360, 15, TEXT_MUTED);
      return;
    }
    const tile = 7;
    others.forEach(({ member, board }, i) => {
      const slotX = 40 + i * 140;
      const boardPx = board.width * tile;
      const x = slotX + (120 - boardPx) / 2;
      const slot = this.players.findIndex((m) => m.id === member.id);
      drawTile(ctx, slotX, 563, 14, SLOT_COLORS[slot] ?? 'W');
      drawText(ctx, member.name.split(' ')[1], slotX + 20, 576, 14, { color: TEXT_BODY, shadow: 0, stretch: 1 });
      drawWell(ctx, { x: x - 3, y: 584, w: boardPx + 6, h: boardPx + 6 });
      drawBoardTiles(ctx, board, x, 587, tile);
      const status = member.solved ? `Solved: ${member.plays}` : `${member.plays} plays`;
      drawText(ctx, status, slotX + 60 - measureText(ctx, status, 14, 1) / 2, 698, 14, { color: member.solved ? TEXT_GOLD : TEXT_MUTED, shadow: 0, stretch: 1 });
    });
  }

  /** Spectators see every player's board side by side. */
  private drawSpectate(ctx: CanvasRenderingContext2D): void {
    const room = this.room!;
    drawCenteredText(ctx, 'Watching', 60, 30, { shadow: 3 });
    const time = this.phase === 'countdown' ? `Starts in ${Math.max(1, Math.ceil((room.startsAt - this.client.serverNow()) / 1000))}` : `Time ${formatTime(this.timeLeftMs)}`;
    drawParagraph(ctx, time, 92, 380, 17, TEXT_MUTED);
    const tile = 16;
    this.players.forEach((member, i) => {
      const board = this.boards.get(member.id);
      const cellX = 30 + (i % 2) * 220;
      const cellY = 120 + Math.floor(i / 2) * 300;
      drawTile(ctx, cellX, cellY, 18, SLOT_COLORS[i]);
      drawText(ctx, member.name, cellX + 26, cellY + 16, 17, { color: TEXT_BODY, shadow: 0, stretch: 1 });
      if (!board) return;
      const px = board.width * tile;
      drawWell(ctx, { x: cellX - 4, y: cellY + 26, w: px + 8, h: px + 8 });
      drawBoardTiles(ctx, board, cellX, cellY + 30, tile);
      const status = member.solved ? `Solved in ${member.plays}` : `${member.plays}/${room.maxPlays} plays`;
      drawText(ctx, status, cellX, cellY + px + 56, 16, { color: member.solved ? TEXT_GOLD : TEXT_MUTED, shadow: 0, stretch: 1 });
    });
  }

  private standings(): Array<RaceStanding & { member: MemberView }> {
    return this.players
      .map((member) => ({
        member,
        id: member.id,
        solved: member.solved,
        plays: member.plays,
        finishedAt: member.finishedAt,
        largest: member.rows ? largestRegionOfRows(member.rows) : 0,
      }))
      .sort(compareStandings);
  }

  private drawResults(ctx: CanvasRenderingContext2D): void {
    const room = this.room!;
    const area = room.size * room.size;
    drawPanel(ctx, { x: 40, y: 60, w: 400, h: 400 }, 18);
    drawCenteredText(ctx, 'Results', 110, 36, { shadow: 3, stretch: 1.1 });
    this.standings().forEach((s, i) => {
      const y = 160 + i * 52;
      const color = s.id === this.you ? TEXT_GOLD : TEXT_BODY;
      drawText(ctx, `${i + 1}.`, 64, y, 24, { color });
      drawText(ctx, s.member.name, 100, y, 20, { color, shadow: 0 });
      const detail = s.solved ? `solved in ${s.plays}` : `${Math.round((100 * s.largest) / area)}% flooded`;
      drawText(ctx, detail, 100, y + 22, 15, { color: TEXT_MUTED, shadow: 0, stretch: 1 });
    });
    if (this.isHost) drawButton(ctx, REMATCH_BUTTON, 'Rematch', 26);
    else drawParagraph(ctx, 'Waiting for the host to start a rematch…', 420, 360, 16, TEXT_MUTED);
  }

  private drawNotice(ctx: CanvasRenderingContext2D, text: string): void {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (NOTICE_MS - this.notice!.ms) / 400);
    drawPanel(ctx, { x: 40, y: 470, w: 400, h: 50 }, 12);
    drawParagraph(ctx, text, 501, 380, 16, TEXT_BODY);
    ctx.restore();
  }

  pointer(x: number, y: number): void {
    if (contains(LEAVE_BUTTON, x, y)) {
      this.leave();
      return;
    }
    const phase = this.phase;
    if (phase === 'lobby') {
      if (contains(COPY_BUTTON, x, y)) void this.copyInvite();
      else if (this.isHost && contains(START_BUTTON, x, y)) this.client.send({ action: 'start' });
      return;
    }
    if (phase === 'over') {
      if (this.isHost && contains(REMATCH_BUTTON, x, y)) this.client.send({ action: 'start' });
      return;
    }
    if (!this.isPlayer || (phase !== 'racing' && phase !== 'countdown')) return;
    const colorIndex = colorButtonAt(x, y);
    if (colorIndex !== null) {
      const color = COLORS[colorIndex];
      if (color) this.selectedColor = color;
      return;
    }
    const tile = boardTileAt(this.metrics, x, y);
    if (tile && this.canPlay && this.myBoard!.inBounds(tile.x, tile.y)) this.play(tile.x, tile.y);
  }

  hover(x: number, y: number): boolean {
    const phase = this.phase;
    const tile = boardTileAt(this.metrics, x, y);
    this.hoverTile = tile && this.myBoard?.inBounds(tile.x, tile.y) ? tile : null;
    if (contains(LEAVE_BUTTON, x, y)) return true;
    if (phase === 'lobby') return contains(COPY_BUTTON, x, y) || (this.isHost && contains(START_BUTTON, x, y));
    if (phase === 'over') return this.isHost && contains(REMATCH_BUTTON, x, y);
    return this.isPlayer && ((this.hoverTile !== null && this.canPlay) || colorButtonAt(x, y) !== null);
  }

  key(key: string): void {
    const phase = this.phase;
    if (key === 'Escape') this.leave();
    else if (/^[1-6]$/.test(key) && this.isPlayer) this.selectedColor = COLORS[Number(key) - 1];
    else if (key === 'Enter' && this.isHost && (phase === 'lobby' || phase === 'over')) this.client.send({ action: 'start' });
  }
}
