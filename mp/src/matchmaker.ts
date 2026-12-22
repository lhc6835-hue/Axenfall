// One matchmaker for everyone (idFromName("main")): pairs waiting sockets that asked for the same
// world, gives both the same fresh room code, and lets them go.
import { newCode } from '../../src/net/coop/room';

interface Waiting {
  ws: WebSocket;
  world: number;
  since: number;
}

export class Matchmaker {
  private queue: Waiting[] = [];

  constructor(_state: DurableObjectState, _env: unknown) {}

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const world = Math.max(1, Math.min(3, Number(url.searchParams.get('world')) || 1));
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();
    const me: Waiting = { ws: server, world, since: Date.now() };
    const drop = () => {
      this.queue = this.queue.filter((w) => w !== me);
    };
    server.addEventListener('close', drop);
    server.addEventListener('error', drop);
    server.addEventListener('message', (m) => {
      // keep-alive pings while waiting
      try {
        const msg = JSON.parse(String(m.data));
        if (msg.k === 'ping') server.send(JSON.stringify({ k: 'pong', c: msg.c, s: Date.now() }));
      } catch {
        /* ignore */
      }
    });
    // anyone already waiting for the same world?
    this.queue = this.queue.filter((w) => w.ws.readyState === 1);
    const other = this.queue.find((w) => w.world === world);
    if (other) {
      this.queue = this.queue.filter((w) => w !== other);
      const code = newCode();
      for (const w of [other.ws, server]) {
        try {
          w.send(JSON.stringify({ k: 'match', room: code, world }));
          w.close(1000, 'matched');
        } catch {
          /* gone */
        }
      }
    } else {
      this.queue.push(me);
      server.send(JSON.stringify({ k: 'queued', waiting: this.queue.length }));
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}
