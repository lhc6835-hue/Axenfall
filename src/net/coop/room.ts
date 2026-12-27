// A co-op room without its transport: seats and reconnection tokens, the match phases, rematch votes
// and the fixed-rate tick. Two to four can play: the host says when, or it starts by itself once everyone
// expected is in. The Durable Object drives it over WebSockets; practice mode drives it in the browser
// with a bot in the second seat.
import { EVENT_ON, OPENS, isEventCode } from '../../game/event';
import { LAST_WORLD, WORLDS } from '../../game/worlds';
import { ROOM_SAY_MAX, SAY_GAP, SAY_MANY, SAY_SPAN, hasLink, mask, tidy, type No } from '../talk';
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

/** the world a room may play: the event's only once it has opened (clocks differ by a few seconds) */
export const worldOf = (id: number, at: number) =>
  isEventCode(id) ? (EVENT_ON && at >= OPENS - 20_000 ? id : LAST_WORLD) : WORLDS.some((w) => w.id === id) ? id : 1;

export class RoomCore {
  phase: Phase = 'waiting';
  world = 1;
  sim: CoopSim | null = null;
  seats: (SeatInfo | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
  again: boolean[] = Array.from({ length: MAX_PLAYERS }, () => false);
  /** when each seat last spoke */
  private spoke: number[][] = Array.from({ length: MAX_PLAYERS }, () => []);
  private ticks = 0;
  /** quick match: how many were sent here together (0 = friends, the host starts it) */
  private expect = 0;
  /** the match's own clock (ms): it moves in whole ticks, so what is stamped with it is evenly spaced */
  private clock = 0;

  constructor(
    public code: string,
    private now: () => number,
    /** deliver a message to one seat (null = everyone connected) */
    private send: (seat: number | null, msg: SMsg) => void,
    public colo = 'LOCAL',
    /** the time of day, for what opens at a set hour */
    private wall: () => number = now,
  ) {}

  private roster() {
    return this.seats.map((s) => (s ? s.load : null));
  }
  private online() {
    return this.seats.map((s) => !!s?.online);
  }

  /** a player arrives, or comes back with their token */
  join(tok: string | null, load: Loadout, world: number, expect = 0): { seat: number; token: string } | { error: 'full' | 'playing' } {
    let seat = tok ? this.seats.findIndex((s) => s?.token === tok) : -1;
    if (seat < 0) {
      if (this.phase !== 'waiting') return { error: 'playing' };
      seat = this.seats.findIndex((s) => !s);
      if (seat < 0) return { error: 'full' };
      // the first one in picks the world
      if (this.seats.every((s) => !s)) {
        this.world = worldOf(world, this.wall());
        this.expect = Math.max(0, Math.min(MAX_PLAYERS, expect || 0));
      }
      this.seats[seat] = { token: token(), load, online: true, droppedAt: 0 };
    }
    const info = this.seats[seat]!;
    info.online = true;
    info.droppedAt = 0;
    info.load = load;
    if (this.sim) this.sim.seat(seat, load);
    return { seat, token: info.token };
  }

  /** after the transport is attached to the seat: greet it, tell everyone, start once all who are expected are in */
  announce(seat: number) {
    const info = this.seats[seat];
    if (!info) return;
    this.send(seat, { k: 'welcome', seat, token: info.token, room: this.code, colo: this.colo, world: this.world, roster: this.roster(), phase: this.phase, mt: this.sim?.time ?? 0 });
    this.send(null, { k: 'roster', roster: this.roster(), online: this.online() });
    if (this.phase === 'waiting' && this.here() >= (this.expect >= 2 ? this.expect : MAX_PLAYERS)) this.start();
  }

  private here() {
    return this.seats.filter((s) => s?.online).length;
  }
  /** the first connected seat decides when a room of friends begins */
  private hostSeat() {
    return this.seats.findIndex((s) => s?.online);
  }

  /** quick match: someone never arrived. Go without them, or turn into an ordinary waiting room */
  waitedEnough() {
    if (this.phase !== 'waiting' || !this.expect) return;
    this.expect = 0;
    if (this.here() >= 2) this.start();
    else this.send(null, { k: 'phase', phase: 'waiting', reason: 'noshow' });
  }

  /** practice: everyone who will play is seated */
  begin() {
    if (this.phase === 'waiting') this.start();
  }

  private start() {
    this.clock = this.now();
    this.sim = new CoopSim(this.world, () => this.clock);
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
      this.countVotes();
      return;
    }
    if (m.k === 'say') {
      const y = this.say(seat, m.x);
      if (y) this.send(seat, { k: 'chno', y });
      return;
    }
    if (m.k === 'start') {
      if (this.phase === 'waiting' && seat === this.hostSeat() && this.here() >= 2) this.start();
      return;
    }
    if (this.phase === 'play' && this.sim) this.sim.input(seat, m);
  }

  /** pass a word on to the room; answers why not */
  private say(seat: number, raw: unknown): No | null {
    const x = tidy(raw, ROOM_SAY_MAX), now = this.now();
    if (!x || !this.seats[seat]) return 'empty';
    if (hasLink(x)) return 'link';
    const at = (this.spoke[seat] = this.spoke[seat].filter((t) => now - t < SAY_SPAN));
    if (now - (at[at.length - 1] ?? 0) < SAY_GAP || at.length >= SAY_MANY) return 'fast';
    at.push(now);
    this.send(null, { k: 'said', s: seat, x: mask(x) });
    return null;
  }

  /** everyone still connected wants another go */
  private countVotes() {
    if (this.phase === 'over' && this.here() >= 2 && this.seats.every((s, i) => !s?.online || this.again[i])) this.start();
  }

  /** the connection went away: keep the seat for a while */
  disconnect(seat: number) {
    const s = this.seats[seat];
    if (!s) return;
    s.online = false;
    s.droppedAt = this.now();
    if (this.sim?.seats[seat]) this.sim.seats[seat]!.online = false;
    this.send(null, { k: 'roster', roster: this.roster(), online: this.online() });
    this.countVotes();
  }

  /** the player chose to go */
  leave(seat: number) {
    this.seats[seat] = null;
    if (this.sim) this.sim.seats[seat] = null;
    this.again[seat] = false;
    this.send(null, { k: 'roster', roster: this.roster(), online: this.online() });
    if (this.seats.every((s) => !s)) this.reset();
    else if (this.phase === 'over' && this.seats.filter((s) => s).length > 1) this.countVotes();
    else if (this.phase === 'over') {
      // the last partner is gone: back to waiting for someone new
      this.phase = 'waiting';
      this.expect = 0;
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
    this.expect = 0;
    this.seats = this.seats.map(() => null);
    this.again = this.again.map(() => false);
  }

  /** the room needs its clock running */
  active() {
    return this.phase === 'play' && this.seats.some((s) => s?.online);
  }

  /** a timer never fires evenly: take as many whole ticks as the time that has really passed */
  tick() {
    const STEP = 1000 / TICK_HZ, now = this.now();
    // the room slept (nobody was connected): carry on from now rather than race through it
    if (now - this.clock > STEP * 10 || this.clock - now > 1000) this.clock = now - STEP;
    while (this.phase === 'play' && this.clock + STEP <= now + 1) {
      this.clock += STEP;
      this.step();
    }
  }

  private step() {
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
