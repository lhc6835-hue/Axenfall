// One co-op room per code (idFromName(code)): sockets in, RoomCore in the middle, a 30Hz clock that
// only runs while someone is connected and the match is on.
import { RoomCore } from '../../src/net/coop/room';
import { MAX_PLAYERS, PROTO, RECONNECT_MS, TICK_HZ, type CMsg, type Loadout, type SMsg } from '../../src/net/coop/protocol';

/** what a refused player reads */
const NO: Record<string, string> = { full: '방이 가득 찼습니다', playing: '이미 시작한 방입니다', old: '게임이 업데이트됐습니다 · 새로고침해 주세요' };
/** quick match: how long the others wait for someone who was matched but never arrives */
const NOSHOW_MS = 9000;

export class Room {
  private core: RoomCore | null = null;
  private socks: (WebSocket | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(_state: DurableObjectState, private env: { CLOCK_SKEW?: string }) {}

  private ensure(code: string, colo: string) {
    if (!this.core) this.core = new RoomCore(code, () => Date.now(), (seat, msg) => this.deliver(seat, msg), colo, () => Date.now() + (Number(this.env.CLOCK_SKEW) || 0));
    this.core.colo = colo;
    return this.core;
  }

  private deliver(seat: number | null, msg: SMsg) {
    const data = JSON.stringify(msg);
    const list = seat === null ? this.socks : [this.socks[seat]];
    for (const ws of list) {
      if (!ws) continue;
      try {
        ws.send(data);
      } catch {
        /* closing */
      }
    }
  }

  private clock() {
    const core = this.core;
    if (core?.active()) {
      if (!this.timer) this.timer = setInterval(() => this.step(), 1000 / TICK_HZ);
    } else if (this.timer) {
      // nobody playing: the clock stops (and so does the bill)
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private step() {
    try {
      this.core?.tick();
    } catch (e) {
      console.error('tick', e);
    }
    this.clock();
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const code = req.headers.get('x-room') ?? 'ROOM';
    const core = this.ensure(code, req.headers.get('x-colo') ?? 'LOCAL');
    let load: Loadout;
    try {
      load = JSON.parse(url.searchParams.get('load') ?? '{}');
    } catch {
      return new Response('bad loadout', { status: 400 });
    }
    load = {
      gun: String(load.gun ?? 'g_pistol').slice(0, 24),
      gunLvl: Math.max(0, Math.min(6, Number(load.gunLvl) || 0)),
      sword: String(load.sword ?? 's_dagger').slice(0, 24),
      swordLvl: Math.max(0, Math.min(6, Number(load.swordLvl) || 0)),
      skin: String(load.skin ?? 'k_basic').slice(0, 24),
      job: String(load.job ?? 'j_merc').slice(0, 24),
      name: String(load.name ?? '플레이어').slice(0, 16),
    };
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();
    const r = Number(url.searchParams.get('v')) !== PROTO ? { error: 'old' } : core.join(url.searchParams.get('token'), load, Number(url.searchParams.get('world')) || 1, Number(url.searchParams.get('n')) || 0);
    if ('error' in r) {
      server.send(JSON.stringify({ k: 'error', msg: NO[r.error] ?? '접속할 수 없습니다' }));
      server.close(4000, r.error);
      return new Response(null, { status: 101, webSocket: client });
    }
    const seat = r.seat;
    // a reconnect replaces the old socket for the seat
    const old = this.socks[seat];
    this.socks[seat] = server;
    if (old && old !== server) {
      try {
        old.close(4001, 'replaced');
      } catch {
        /* gone */
      }
    }
    core.announce(seat);
    if (url.searchParams.get('n') && core.phase === 'waiting')
      setTimeout(() => {
        core.waitedEnough();
        this.clock();
      }, NOSHOW_MS);
    server.addEventListener('message', (m) => {
      if (this.socks[seat] !== server) return;
      let msg: CMsg | CMsg[];
      try {
        msg = JSON.parse(String(m.data));
      } catch {
        return;
      }
      // several at once come as a list
      for (const one of Array.isArray(msg) ? msg.slice(0, 64) : [msg]) core.message(seat, one as CMsg);
      this.clock();
    });
    const gone = () => {
      if (this.socks[seat] !== server) return;
      this.socks[seat] = null;
      core.disconnect(seat);
      this.clock();
      setTimeout(() => {
        core.checkDrops();
        this.clock();
      }, RECONNECT_MS + 500);
    };
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
    this.clock();
    return new Response(null, { status: 101, webSocket: client });
  }
}
