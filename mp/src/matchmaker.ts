// One matchmaker for everyone (idFromName("main")): gathers waiting sockets that asked for the same world.
// Two are enough to play, so once a second one arrives the group waits a little longer for a third and a
// fourth, then all of them get the same fresh room code and are let go.
import { newCode, worldOf } from '../../src/net/coop/room';
import { MAX_PLAYERS } from '../../src/net/coop/protocol';

/** how long two or three wait for more */
const GATHER_MS = 12_000;

interface Waiting {
  ws: WebSocket;
  world: number;
  name: string;
}

export class Matchmaker {
  private queue: Waiting[] = [];
  /** by world: when its group leaves, and the timer that sends it off */
  private leaving = new Map<number, { at: number; timer: ReturnType<typeof setTimeout> }>();

  constructor(_state: DurableObjectState, private env: { CLOCK_SKEW?: string }) {}

  private group(world: number) {
    return this.queue.filter((w) => w.world === world && w.ws.readyState === 1);
  }

  private tell(w: Waiting, msg: unknown) {
    try {
      w.ws.send(JSON.stringify(msg));
    } catch {
      /* gone */
    }
  }

  /** someone came or went: go now, set the clock, or stop it, and tell the group */
  private settle(world: number) {
    const g = this.group(world);
    if (g.length >= MAX_PLAYERS) return this.go(world);
    let L = this.leaving.get(world);
    if (g.length < 2) {
      if (L) clearTimeout(L.timer);
      this.leaving.delete(world);
      L = undefined;
    } else if (!L) {
      L = { at: Date.now() + GATHER_MS, timer: setTimeout(() => this.go(world), GATHER_MS) };
      this.leaving.set(world, L);
    }
    for (const w of g) this.tell(w, { k: 'queued', names: g.map((q) => q.name), me: g.indexOf(w), left: L ? Math.max(0, L.at - Date.now()) : 0 });
  }

  private go(world: number) {
    const L = this.leaving.get(world);
    if (L) clearTimeout(L.timer);
    this.leaving.delete(world);
    const g = this.group(world).slice(0, MAX_PLAYERS);
    if (g.length < 2) return this.settle(world);
    this.queue = this.queue.filter((w) => !g.includes(w));
    const room = newCode();
    for (const w of g) {
      this.tell(w, { k: 'match', room, world, n: g.length });
      try {
        w.ws.close(1000, 'matched');
      } catch {
        /* gone */
      }
    }
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const world = worldOf(Number(url.searchParams.get('world')), Date.now() + (Number(this.env.CLOCK_SKEW) || 0));
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();
    const me: Waiting = { ws: server, world, name: (url.searchParams.get('name') || '플레이어').slice(0, 16) };
    const drop = () => {
      if (!this.queue.includes(me)) return;
      this.queue = this.queue.filter((w) => w !== me);
      this.settle(world);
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
    this.queue = this.queue.filter((w) => w.ws.readyState === 1);
    this.queue.push(me);
    this.settle(world);
    return new Response(null, { status: 101, webSocket: client });
  }
}
