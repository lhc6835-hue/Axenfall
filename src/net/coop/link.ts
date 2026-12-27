// The client's side of a co-op room. Online talks to the Durable Object over a WebSocket; Local runs
// the very same room in this browser for practice with a bot. Both expose one interface to the game:
// a server clock, buffered snapshots and a queue of events stamped with server time.
import { now as eventNow } from '../../game/xmas';
import type { No } from '../talk';
import { RoomCore } from './room';
import { GUEST_NAME, MAX_PLAYERS, PROTO, SNAP_EVERY, TICK_HZ, type CMsg, type Ev, type Loadout, type Phase, type SMsg, type Snap } from './protocol';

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
  /** may this be heard? (someone blocked is not) */
  said(seat: number): boolean;
  refused(why: No): void;
}

/** guests all carry the same name: tell them apart by their seat */
const named = (r: (Loadout | null)[]) => r.map((l, i) => (l && l.name === GUEST_NAME ? { ...l, name: `${i + 1}P` } : l));

export abstract class CoopLink {
  seat = -1;
  room = '';
  colo = '';
  world = 1;
  phase: Phase = 'waiting';
  roster: (Loadout | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
  online: boolean[] = Array.from({ length: MAX_PLAYERS }, () => false);
  again: boolean[] = Array.from({ length: MAX_PLAYERS }, () => false);
  /** server time = Date.now() + offset */
  offset = 0;
  rtt = 0;
  private bestRtt = Infinity;
  snaps: Snap[] = [];
  private events: Ev[] = [];
  /** events that act at once rather than on the delayed timeline */
  private now(e: Ev) {
    return e.k === 'lvl' || e.k === 'over' || e.k === 'banner' || ((e.k === 'rev' || e.k === 'down') && e.s === this.seat);
  }
  /** how old each of the last few seconds' snapshots was when it got here (ms) */
  private late: number[] = [];
  /** how far in the past the screen has to be so that the next snapshot is always already here */
  private need = 120;
  handlers: LinkHandlers | null = null;
  /** the last things said in the room; at: performance.now() */
  talk: { s: number; x: string; at: number }[] = [];
  readonly local: boolean = false;

  serverNow() {
    return Date.now() + this.offset;
  }
  /**
   * The moment the screen should show. A snapshot is already half a round trip old when it arrives and
   * the next one is a snapshot interval away, so the delay follows the line: too short, and everything
   * stands still and then leaps, fifteen times a second.
   */
  targetTime() {
    return this.serverNow() - this.need;
  }
  private arrived(t: number) {
    this.late.push(this.serverNow() - t);
    if (this.late.length > 75) this.late.shift();
    const s = [...this.late].sort((a, b) => a - b);
    // all but the rare worst: a single stall should not hold the whole match back
    const want = Math.max(100, Math.min(480, s[Math.floor((s.length - 1) * 0.95)] + (SNAP_EVERY * 1000) / TICK_HZ + 12));
    this.need += (want - this.need) * (this.late.length < 12 ? 0.5 : want > this.need ? 0.15 : 0.02);
  }
  /** connected players, and whether this one is the host (first of them), who says when to begin */
  get here() {
    return this.online.filter(Boolean).length;
  }
  get host() {
    return this.online.indexOf(true) === this.seat;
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
        this.roster = named(m.roster);
        this.phase = m.phase;
        if (!this.local) writeResume({ room: m.room, token: m.token, world: m.world });
        this.handlers?.roster();
        this.handlers?.phase(m.phase);
        break;
      case 'roster':
        this.roster = named(m.roster);
        this.online = m.online;
        this.handlers?.roster();
        break;
      case 'phase':
        if (m.phase === 'play' && this.phase !== 'play') {
          // a fresh match: nothing from the last one carries over
          this.snaps = [];
          this.events = [];
          this.late = [];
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
        this.arrived(m.t);
        // a late double (after a reconnect) must not turn time back
        if (this.snaps.length && m.t <= this.snaps[this.snaps.length - 1].t) break;
        this.snaps.push(m);
        if (this.snaps.length > 40) this.snaps.splice(0, this.snaps.length - 40);
        break;
      case 'ev':
        for (const e of m.e) this.events.push(e);
        break;
      case 'said':
        if (this.handlers && !this.handlers.said(m.s)) break;
        this.talk.push({ s: m.s, x: m.x, at: performance.now() });
        if (this.talk.length > 12) this.talk.shift();
        break;
      case 'chno':
        this.handlers?.refused(m.y);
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
    for (const e of this.events) (e.t <= view || this.now(e) ? out : keep).push(e);
    this.events = keep;
    return out;
  }

  /** the two snapshots around time v, and how far between them (over 1: past the newest, going on as before) */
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
    // the next one is overdue: carry everything on for a moment instead of stopping dead
    const b = S[S.length - 1], a = S[S.length - 2] ?? b, d = b.t - a.t;
    return { a, b, f: d > 0 && d < 200 ? 1 + Math.min(150, v - b.t) / d : 1 };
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
  private out: CMsg[] = [];

  /** n: how many were matched together (0: a room of friends) */
  constructor(code: string, private load: Loadout, world: number, token: string | null = null, readonly n = 0) {
    super();
    this.room = code;
    this.world = world;
    this.token = token;
    this.connect();
    this.pingT = window.setInterval(() => this.send({ k: 'ping', c: Date.now() }), 1000);
  }

  private connect() {
    const q = new URLSearchParams({ v: String(PROTO), load: JSON.stringify(this.load), world: String(this.world) });
    if (this.n) q.set('n', String(this.n));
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
      // refused: it says why, and there is nothing to come back to
      if (msg.k === 'error') {
        writeResume(null);
        this.close();
      }
      this.handle(msg);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws || this.closed) return;
      if (e.code === 4000) {
        this.handlers?.error('접속할 수 없습니다');
        this.close();
        return;
      }
      // dropped: keep trying for as long as the room keeps the seat
      if (!this.retryUntil) this.retryUntil = Date.now() + 44_000;
      if (Date.now() > this.retryUntil) {
        this.handlers?.error('연결이 끊겼습니다');
        this.close();
        return;
      }
      this.handlers?.status('연결이 끊겼습니다 · 다시 연결하는 중');
      setTimeout(() => !this.closed && this.connect(), 1500);
    };
  }

  send(m: CMsg) {
    if (!this.ws || this.ws.readyState !== 1) return;
    // clock probes and goodbyes go at once; everything else of one frame shares a message
    if (m.k === 'ping' || m.k === 'leave') {
      this.flush();
      this.ws.send(JSON.stringify(m));
      return;
    }
    if (!this.out.length) setTimeout(() => this.flush(), 12);
    this.out.push(m);
  }
  private flush() {
    const o = this.out;
    this.out = [];
    if (!o.length || !this.ws || this.ws.readyState !== 1) return;
    for (let i = 0; i < o.length; i += 60) this.ws.send(JSON.stringify(o.length === 1 ? o[0] : o.slice(i, i + 60)));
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

export interface Queued {
  /** everyone waiting for the same world, in order; me: which of them this is */
  names: string[];
  me: number;
  /** seconds until the group leaves (0: still alone) */
  left: number;
}

/** quick match: wait in the queue until a group is gathered, then hand over the room code */
export function quickMatch(world: number, name: string, onQueued: (q: Queued) => void): { promise: Promise<{ room: string; world: number; n: number }>; cancel: () => void } {
  let ws: WebSocket | null = null;
  let ping = 0, count = 0;
  let cancelled = false;
  const stop = () => {
    clearInterval(ping);
    clearInterval(count);
  };
  const promise = new Promise<{ room: string; world: number; n: number }>((res, rej) => {
    ws = new WebSocket(`${mpBase()}/ws/match?${new URLSearchParams({ world: String(world), name })}`);
    ws.onmessage = (m) => {
      const msg = JSON.parse(String(m.data));
      if (msg.k === 'queued') {
        clearInterval(count);
        const at = Date.now() + msg.left;
        const show = () => onQueued({ names: msg.names, me: msg.me, left: msg.left ? Math.max(1, Math.ceil((at - Date.now()) / 1000)) : 0 });
        show();
        if (msg.left) count = window.setInterval(show, 1000);
      }
      if (msg.k === 'match') {
        stop();
        res({ room: msg.room, world: msg.world, n: msg.n });
      }
    };
    ws.onerror = () => rej(new Error('network'));
    ws.onclose = () => {
      stop();
      // after a match this changes nothing: the promise is settled
      rej(new Error(cancelled ? 'cancelled' : 'network'));
    };
    ping = window.setInterval(() => ws?.readyState === 1 && ws.send(JSON.stringify({ k: 'ping', c: Date.now() })), 15000);
  });
  return {
    promise,
    cancel: () => {
      cancelled = true;
      stop();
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
    }, '내 기기', eventNow);
    const me = this.core.join(null, load, world);
    if ('seat' in me) this.core.announce(me.seat);
    const bot = this.core.join(null, botLoad, world);
    if ('seat' in bot) this.core.announce(bot.seat);
    this.core.begin();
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
