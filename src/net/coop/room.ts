// A co-op room without its transport: seats and reconnection tokens, the match phases, rematch votes
// and the fixed-rate tick. The Durable Object drives it over WebSockets; practice mode drives it in the
// browser with a bot in the second seat.
import { LAST_WORLD } from '../../game/worlds';
import { CoopSim } from './sim';
import { MAX_PLAYERS, RECONNECT_MS, SNAP_EVERY, TICK_HZ, type CMsg, type Loadout, type Phase, type SMsg } from './protocol';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const validCode = (c: string) => /^[A-Z2-9]{5}$/.test(c);

interface SeatInfo {
  token: string;
  load: Loadout;
  online: boolean;
  /** when the connection dropped (0 while connected) */
  droppedAt: number;
}

const token = () => Array.from({ length: 24 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 36)]).join('');

export class RoomCore {
  phase: Phase = 'waiting';
  world = 1;
  sim: CoopSim | null = null;
  seats: (SeatInfo | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
  again: boolean[] = Array.from({ length: MAX_PLAYERS }, () => false);
  private ticks = 0;

  constructor(
    public code: string,
    private now: () => number,
    /** deliver a message to one seat (null = everyone connected) */
    private send: (seat: number | null, msg: SMsg) => void,
    public colo = 'LOCAL',
  ) {}

  private roster() {
    return this.seats.map((s) => (s ? s.load : null));
  }
  private online() {
    return this.seats.map((s) => !!s?.online);
  }

  /** a player arrives, or comes back with their token */
  join(tok: string | null, load: Loadout, world: number): { seat: number; token: string } | { error: string } {
    let seat = tok ? this.seats.findIndex((s) => s?.token === tok) : -1;
    if (seat < 0) {
      seat = this.seats.findIndex((s) => !s);
      if (seat < 0) return { error: 'full' };
      // the first one in picks the world
      if (this.seats.every((s) => !s) && this.phase === 'waiting') this.world = Math.max(1, Math.min(LAST_WORLD, world || 1));
      this.seats[seat] = { token: token(), load, online: true, droppedAt: 0 };
    }
    const info = this.seats[seat]!;
    info.online = true;
    info.droppedAt = 0;
    info.load = load;
    if (this.sim) this.sim.seat(seat, load);
    return { seat, token: info.token };
  }

  /** after the transport is attached to the seat: greet it, tell everyone, start when both are in */
  announce(seat: number) {
    const info = this.seats[seat];
    if (!info) return;
    this.send(seat, { k: 'welcome', seat, token: info.token, room: this.code, colo: this.colo, world: this.world, roster: this.roster(), phase: this.phase, mt: this.sim?.time ?? 0 });
    this.send(null, { k: 'roster', roster: this.roster(), online: this.online() });
    if (this.phase === 'waiting' && this.seats.every((s) => s?.online)) this.start();
  }

  private start() {
    this.sim = new CoopSim(this.world, this.now);
    this.seats.forEach((s, i) => s && this.sim!.seat(i, s.load));
    this.phase = 'play';
    this.again = this.again.map(() => false);
    this.ticks = 0;
    this.send(null, { k: 'phase', phase: 'play' });
  }

  message(seat: number, m: CMsg) {
    if (m.k === 'ping') {
      this.send(seat, { k: 'pong', c: m.c, s: this.now() });
      return;
    }
    if (m.k === 'leave') {
      this.leave(seat);
      return;
    }
    if (m.k === 'again') {
      if (this.phase !== 'over') return;
      this.again[seat] = true;
      this.send(null, { k: 'phase', phase: 'over', again: this.again });
      // both seated players want another go
      if (this.seats.every((s, i) => !s || this.again[i]) && this.seats.filter((s) => s).length === MAX_PLAYERS) this.start();
      return;
    }
    if (this.phase === 'play' && this.sim) this.sim.input(seat, m);
  }

  /** the connection went away: keep the seat for a while */
  disconnect(seat: number) {
    const s = this.seats[seat];
    if (!s) return;
    s.online = false;
    s.droppedAt = this.now();
    if (this.sim?.seats[seat]) this.sim.seats[seat]!.online = false;
    this.send(null, { k: 'roster', roster: this.roster(), online: this.online() });
  }

  /** the player chose to go */
  leave(seat: number) {
    this.seats[seat] = null;
    if (this.sim?.seats[seat]) this.sim.seats[seat]!.online = false;
    this.again[seat] = false;
    this.send(null, { k: 'roster', roster: this.roster(), online: this.online() });
    if (this.seats.every((s) => !s)) this.reset();
    else if (this.phase !== 'play') {
      // the partner is gone: back to waiting for someone new
      this.phase = 'waiting';
      this.sim = null;
      this.send(null, { k: 'phase', phase: 'waiting', reason: 'left' });
    }
  }

  /** forget players who have been gone too long; an empty room starts over */
  checkDrops() {
    const t = this.now();
    for (let i = 0; i < this.seats.length; i++) {
      const s = this.seats[i];
      if (s && !s.online && s.droppedAt && t - s.droppedAt >= RECONNECT_MS) this.leave(i);
    }
  }

  reset() {
    this.phase = 'waiting';
    this.sim = null;
    this.seats = this.seats.map(() => null);
    this.again = this.again.map(() => false);
  }

  /** the room needs its clock running */
  active() {
    return this.phase === 'play' && this.seats.some((s) => s?.online);
  }

  tick() {
    const sim = this.sim;
    if (!sim || this.phase !== 'play') return;
    sim.tick(1 / TICK_HZ);
    this.ticks++;
    const ev = sim.takeEvents();
    if (ev.length) this.send(null, { k: 'ev', e: ev });
    if (this.ticks % SNAP_EVERY === 0) this.send(null, sim.snapshot());
    if (sim.over) {
      this.phase = 'over';
      this.again = this.again.map(() => false);
      this.send(null, { k: 'phase', phase: 'over', again: this.again });
    }
  }
}
