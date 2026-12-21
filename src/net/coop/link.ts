// The client's side of a co-op room. Online talks to the Durable Object over a WebSocket; Local runs
// the very same room in this browser for practice with a bot. Both expose one interface to the game:
// a server clock, buffered snapshots and a queue of events stamped with server time.
import { RoomCore } from './room';
import { INTERP_MS, TICK_HZ, type CMsg, type Ev, type Loadout, type Phase, type SMsg, type Snap } from './protocol';

export const MP_HOST = 'parrycube-mp.celesta.workers.dev';
const isLocalDev = () => location.hostname === 'localhost' || location.hostname === '127.0.0.1';
export const mpBase = () => (isLocalDev() ? 'ws://127.0.0.1:8788' : `wss://${MP_HOST}`);
export const mpHttp = () => (isLocalDev() ? 'http://127.0.0.1:8788' : `https://${MP_HOST}`);

/** survives a reload in this tab, so a refresh puts you back in your seat */
const RESUME_KEY = 'parrycube_coop';
export interface Resume {
  room: string;
  token: string;
  world: number;
}
export function readResume(): Resume | null {
  try {
    const r = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null');
    return r && r.room && r.token ? r : null;
  } catch {
    return null;
  }
}
function writeResume(r: Resume | null) {
  try {
    if (r) sessionStorage.setItem(RESUME_KEY, JSON.stringify(r));
    else sessionStorage.removeItem(RESUME_KEY);
  } catch {
    /* private mode */
  }
}

export interface LinkHandlers {
  phase(p: Phase, again?: boolean[], reason?: string): void;
  roster(): void;
  status(text: string): void;
  error(msg: string): void;
}

export abstract class CoopLink {
  seat = -1;
  room = '';
  colo = '';
  world = 1;
  phase: Phase = 'waiting';
  roster: (Loadout | null)[] = [null, null];
  online: boolean[] = [false, false];
  again: boolean[] = [false, false];
  /** server time = Date.now() + offset */
  offset = 0;
  rtt = 0;
  private bestRtt = Infinity;
  snaps: Snap[] = [];
  private events: Ev[] = [];
  /** events that act at once rather than on the delayed timeline */
  private static NOW_KINDS = new Set(['lvl', 'over', 'rev', 'down', 'banner']);
  handlers: LinkHandlers | null = null;
  readonly local: boolean = false;

  serverNow() {
    return Date.now() + this.offset;
  }
  /** the moment the screen should show: a little in the past so there are snapshots on both sides */
  targetTime() {
    return this.serverNow() - INTERP_MS;
  }

  abstract send(m: CMsg): void;
  abstract close(): void;

  protected handle(m: SMsg) {
    switch (m.k) {
      case 'welcome':
        this.seat = m.seat;
        this.room = m.room;
        this.colo = m.colo;
        this.world = m.world;
        this.roster = m.roster;
        this.phase = m.phase;
        if (!this.local) writeResume({ room: m.room, token: m.token, world: m.world });
        this.handlers?.roster();
        this.handlers?.phase(m.phase);
        break;
      case 'roster':
        this.roster = m.roster;
        this.online = m.online;
        this.handlers?.roster();
        break;
      case 'phase':
        if (m.phase === 'play' && this.phase !== 'play') {
          // a fresh match: nothing from the last one carries over
          this.snaps = [];
          this.events = [];
        }
        this.phase = m.phase;
        if (m.again) this.again = m.again;
        this.handlers?.phase(m.phase, m.again, m.reason);
        break;
      case 'pong': {
        const now = Date.now();
        const rtt = now - m.c;
        this.rtt = this.rtt ? this.rtt * 0.7 + rtt * 0.3 : rtt;
        // the least-delayed exchange gives the best estimate of the clock offset
        if (rtt <= this.bestRtt * 1.3 || this.offset === 0) {
          this.bestRtt = Math.min(this.bestRtt, rtt);
          const est = m.s + rtt / 2 - now;
          this.offset = this.offset === 0 ? est : this.offset * 0.8 + est * 0.2;
        }
        break;
      }
      case 'snap':
        this.snaps.push(m);
        if (this.snaps.length > 40) this.snaps.splice(0, this.snaps.length - 40);
        break;
      case 'ev':
        for (const e of m.e) this.events.push(e);
        break;
      case 'error':
        this.handlers?.error(m.msg);
        break;
    }
  }

  /** events whose moment has come on the screen's timeline (or that act at once) */
  takeDue(view: number): Ev[] {
    if (!this.events.length) return this.events;
    const out: Ev[] = [];
    const keep: Ev[] = [];
    for (const e of this.events) (e.t <= view || CoopLink.NOW_KINDS.has(e.k) ? out : keep).push(e);
    this.events = keep;
    return out;
  }

  /** the two snapshots around time v, and how far between them */
  bracket(v: number): { a: Snap; b: Snap; f: number } | null {
    const S = this.snaps;
    if (!S.length) return null;
    if (v <= S[0].t) return { a: S[0], b: S[0], f: 0 };
    for (let i = 1; i < S.length; i++) {
      if (S[i].t >= v) {
        const a = S[i - 1], b = S[i];
        return { a, b, f: b.t > a.t ? (v - a.t) / (b.t - a.t) : 1 };
      }
    }
    const last = S[S.length - 1];
    return { a: last, b: last, f: 1 };
  }

  leave() {
    try {
      this.send({ k: 'leave' });
    } catch {
      /* gone */
    }
    writeResume(null);
    this.close();
  }
}

// ---------------- online ----------------
export class Online extends CoopLink {
  private ws: WebSocket | null = null;
  private pingT = 0;
  private closed = false;
  private retryUntil = 0;
  private token: string | null;

  constructor(code: string, private load: Loadout, world: number, token: string | null = null) {
    super();
    this.room = code;
    this.world = world;
    this.token = token;
    this.connect();
    this.pingT = window.setInterval(() => this.send({ k: 'ping', c: Date.now() }), 1000);
  }

  private connect() {
    const q = new URLSearchParams({ load: JSON.stringify(this.load), world: String(this.world) });
    const saved = readResume();
    const tok = this.token ?? (saved?.room === this.room ? saved.token : null);
    if (tok) q.set('token', tok);
    const ws = new WebSocket(`${mpBase()}/ws/room/${this.room}?${q}`);
    this.ws = ws;
    ws.onopen = () => {
      this.retryUntil = 0;
      this.handlers?.status('');
      for (let i = 0; i < 3; i++) setTimeout(() => this.send({ k: 'ping', c: Date.now() }), i * 120);
    };
    ws.onmessage = (m) => {
      let msg: SMsg;
      try {
        msg = JSON.parse(String(m.data));
      } catch {
        return;
      }
      if (msg.k === 'welcome') this.token = msg.token;
      this.handle(msg);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws || this.closed) return;
      if (e.code === 4000) {
        this.handlers?.error(e.reason === 'full' ? '방이 가득 찼다' : '접속할 수 없다');
        this.close();
        return;
      }
      // dropped: keep trying for as long as the room keeps the seat
      if (!this.retryUntil) this.retryUntil = Date.now() + 44_000;
      if (Date.now() > this.retryUntil) {
        this.handlers?.error('연결이 끊겼다');
        this.close();
        return;
      }
      this.handlers?.status('연결이 끊겼다 · 다시 연결하는 중');
      setTimeout(() => !this.closed && this.connect(), 1500);
    };
  }

  send(m: CMsg) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m));
  }

  close() {
    this.closed = true;
    clearInterval(this.pingT);
    try {
      this.ws?.close(1000, 'bye');
    } catch {
      /* gone */
    }
  }
}

/** quick match: wait in the queue until paired, then hand over the room code */
export function quickMatch(world: number, onQueued: (n: number) => void): { promise: Promise<{ room: string; world: number }>; cancel: () => void } {
  let ws: WebSocket | null = null;
  let ping = 0;
  let cancelled = false;
  const promise = new Promise<{ room: string; world: number }>((res, rej) => {
    ws = new WebSocket(`${mpBase()}/ws/match?world=${world}`);
    ws.onmessage = (m) => {
      const msg = JSON.parse(String(m.data));
      if (msg.k === 'queued') onQueued(msg.waiting);
      if (msg.k === 'match') {
        clearInterval(ping);
        res({ room: msg.room, world: msg.world });
      }
    };
    ws.onerror = () => rej(new Error('network'));
    ws.onclose = () => {
      clearInterval(ping);
      if (cancelled) rej(new Error('cancelled'));
    };
    ping = window.setInterval(() => ws?.readyState === 1 && ws.send(JSON.stringify({ k: 'ping', c: Date.now() })), 15000);
  });
  return {
    promise,
    cancel: () => {
      cancelled = true;
      clearInterval(ping);
      try {
        ws?.close();
      } catch {
        /* gone */
      }
    },
  };
}

export async function newRoomCode(): Promise<string> {
  const r = await fetch(`${mpHttp()}/room`, { method: 'POST' });
  const j = await r.json();
  return String(j.code);
}

// ---------------- local practice ----------------
/** the room runs here; seat 1 is a bot the game drives */
export class Local extends CoopLink {
  readonly local = true;
  core: RoomCore;
  private timer = 0;
  readonly botSeat = 1;

  constructor(load: Loadout, botLoad: Loadout, world: number) {
    super();
    this.core = new RoomCore('PRACTICE', () => Date.now(), (seat, msg) => {
      // only seat 0 is a screen; the bot reads the same events through this link
      if (seat === null || seat === 0) queueMicrotask(() => this.handle(msg));
    }, '내 기기');
    const me = this.core.join(null, load, world);
    if ('seat' in me) this.core.announce(me.seat);
    const bot = this.core.join(null, botLoad, world);
    if ('seat' in bot) this.core.announce(bot.seat);
    this.timer = window.setInterval(() => this.core.active() && this.core.tick(), 1000 / TICK_HZ);
  }

  send(m: CMsg) {
    this.core.message(0, m);
  }
  /** messages on behalf of the bot */
  sendAs(seat: number, m: CMsg) {
    this.core.message(seat, m);
  }
  close() {
    clearInterval(this.timer);
  }
}
