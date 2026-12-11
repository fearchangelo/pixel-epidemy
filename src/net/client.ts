/** Browser side of the race server connection: one WebSocket, a send queue, clock sync and keepalive. */
import type { ClientMessage, ServerMessage } from './protocol';

export type ConnectionState = 'connecting' | 'open' | 'closed';

/** API Gateway drops connections idle for 10 minutes; a ping every minute keeps lobbies open. */
const KEEPALIVE_MS = 60_000;

let urlPromise: Promise<string | null> | null = null;

/** The WebSocket URL: config.json on the deployed site, VITE_WS_URL in development. */
export function serverUrl(): Promise<string | null> {
  urlPromise ??= (async () => {
    const fromEnv = import.meta.env.VITE_WS_URL as string | undefined;
    if (fromEnv) return fromEnv;
    try {
      const response = await fetch('./config.json', { cache: 'no-cache' });
      if (!response.ok) return null;
      const config = (await response.json()) as { wsUrl?: unknown };
      return typeof config.wsUrl === 'string' ? config.wsUrl : null;
    } catch {
      return null;
    }
  })();
  return urlPromise;
}

export class GameClient {
  state: ConnectionState = 'connecting';
  private ws: WebSocket | null = null;
  private readonly listeners = new Set<(message: ServerMessage) => void>();
  private readonly queue: string[] = [];
  /** Server clock minus local clock, from the last ping. */
  private offset = 0;
  private pingSentAt = 0;
  private keepalive: ReturnType<typeof setInterval> | null = null;

  constructor(urlOrNull: Promise<string | null> = serverUrl()) {
    void urlOrNull.then((url) => {
      if (!url) {
        this.state = 'closed';
        return;
      }
      this.open(url);
    });
  }

  private open(url: string): void {
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.addEventListener('open', () => {
      this.state = 'open';
      this.ping();
      for (const data of this.queue.splice(0)) ws.send(data);
      this.keepalive = setInterval(() => this.ping(), KEEPALIVE_MS);
    });
    ws.addEventListener('message', (event) => {
      let message: ServerMessage;
      try {
        message = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      if (message.type === 'pong' && this.pingSentAt) {
        const now = Date.now();
        this.offset = message.now - (this.pingSentAt + now) / 2;
        this.pingSentAt = 0;
      }
      for (const listener of this.listeners) listener(message);
    });
    ws.addEventListener('close', () => {
      this.state = 'closed';
      if (this.keepalive) clearInterval(this.keepalive);
    });
  }

  private ping(): void {
    this.pingSentAt = Date.now();
    this.send({ action: 'ping' });
  }

  /** Server time now, corrected for this machine's clock. */
  serverNow(): number {
    return Date.now() + this.offset;
  }

  send(message: ClientMessage): void {
    const data = JSON.stringify(message);
    if (this.state === 'open' && this.ws) this.ws.send(data);
    else if (this.state === 'connecting') this.queue.push(data);
  }

  /** Subscribes to server messages; returns the unsubscribe function. */
  on(listener: (message: ServerMessage) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close(): void {
    this.state = 'closed';
    if (this.keepalive) clearInterval(this.keepalive);
    this.ws?.close();
    this.listeners.clear();
  }
}
