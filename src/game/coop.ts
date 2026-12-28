// Co-op on the screen: turns the room's snapshots into puppet enemies and teammates drawn a moment in
// the past, replays the room's events (blows, shots, kills, level-ups) on that same timeline so every
// telegraph lines up with what lands, and reports what this player's cube did: hits, parries,
// reflections, shots taken, going down. In practice mode it also plays the bot in the second seat.
import { isLast } from './last';
import { raised } from './worlds';
import { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, lerp, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { Enemy, SLAM_R, type EType } from './enemies';
import { Player } from './player';
import { drawCube } from './art';
import { Mutation, seedOf } from './mutate';
import { jobByRef } from './advance';
import { gunById, skinById, swordById } from './data';
import type { Run, Shot } from './run';
import { CoopLink, Local } from '../net/coop/link';
import { ESTATES, ETYPES, MAX_PLAYERS, SPOTS, type Ev, type ESnap, type Loadout, type PSnap } from '../net/coop/protocol';

const SEND_HZ = 15;
/** how far a blow reaches on this screen around the point the room aimed it at */
const BLOW_REACH = 34;

interface MateInfo {
  hp: number;
  mx: number;
  down: boolean;
  rv: number;
  online: boolean;
}

export class CoopDriver {
  /** the server time this screen is showing */
  private view = 0;
  private puppets = new Map<number, Enemy>();
  /** enemies this screen already saw die (id → the blow that did it), waiting for the room to agree */
  private predicted = new Map<number, { n: number; until: number }>();
  /** enemies the room has said are dead: an older picture of them must not bring them back */
  private slain = new Set<number>();
  /** what this screen has dealt that the room's numbers cannot include yet, by enemy */
  private pending = new Map<number, { n: number; until: number; d: number }[]>();
  /** my blows are numbered; it goes on upwards after a reload too */
  private blowN = Math.floor(Date.now() / 100) % 1e9;
  /** how far off its true place each enemy is drawn after the line has stalled; fades at once */
  private slip = new Map<number, { x: number; y: number }>();
  private starved = false;
  mates: (Player | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
  mateInfo: (MateInfo | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
  /** my own revive progress while down */
  myRevive = 0;
  private sendT = 0;
  // the practice bot
  private botHp = 100;
  private botFire = 0;
  private botCut = 0;
  private botT = 0;

  constructor(public run: Run, public link: CoopLink) {
    // the cubes start side by side, where the room puts them
    [run.player.x, run.player.y] = SPOTS[link.seat] ?? SPOTS[0];
    run.camX = run.player.x;
    if (run.world.mutant) run.player.mut = this.mutation(run.player, link.seat);
  }

  /** what each seat turns into follows from the room's code: nobody has to be told */
  private mutation(p: Player, seat: number) {
    return new Mutation(this.run, p, seat, seedOf(this.link.room), seat === this.link.seat);
  }
  get seat() {
    return this.link.seat;
  }
  get latency() {
    return Math.round(this.link.rtt);
  }
  /** what a player feels: how old the world on the screen is, and the way back for what they do to it */
  get feltDelay() {
    return Math.round(this.link.rtt / 2 + (this.link.serverNow() - this.view));
  }

  /** how much of a hit-stop there is time for (1 = all of it, 0 = none) */
  leisure() {
    return this.view ? Math.max(0, Math.min(1, 1.25 - (this.link.targetTime() - this.view) / 240)) : 1;
  }

  // ---------------- per step ----------------
  step(dt: number) {
    const target = this.link.targetTime();
    // the view runs on game time (so hit-stop and slow motion hold it) and then catches up
    if (!this.view) this.view = target;
    this.view += dt * 1000;
    // it catches up (or eases off) by running a little fast or slow, never by leaping; only a screen that
    // was away altogether goes straight to the present
    const lag = target - this.view;
    if (lag > 1600 || lag < -600) this.view = target;
    else if (lag > 0) this.view += Math.min(lag, dt * 1000 * Math.min(1.6, lag / 260));
    else this.view += Math.max(lag, dt * 1000 * Math.max(-0.35, lag / 260));
    for (const ev of this.link.takeDue(this.view)) this.event(ev);
    this.applySnap(dt);
    if (this.link instanceof Local) this.botStep(dt, this.link);
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = 1 / SEND_HZ;
      const p = this.run.player;
      this.link.send({ k: 'st', x: r1(p.x), y: r1(p.y), vx: r1(p.vx), vy: r1(p.vy), a: r3(p.gun.aim), w: r3(p.swordAim), hp: Math.ceil(p.hp), mx: this.run.mods.maxHp });
    }
  }

  // ---------------- snapshots ----------------
  private applySnap(dt: number) {
    const br = this.link.bracket(this.view);
    if (!br) return;
    const { a, b, f } = br;
    const run = this.run;
    // coming out of a stall: from where things were drawn to where they are, in a glide
    const over = f > 1, resumed = this.starved && !over;
    this.starved = over;
    const fade = Math.exp(-dt * 9);
    run.time = lerp(a.mt, b.mt, Math.min(1, f));
    run.xp = b.xp;
    run.xpNeed = b.xn;
    // after a reconnect the team's level comes from the room
    if (b.lv > run.level && !run.pending) run.level = b.lv;
    const heard = b.p.find((q) => q.s === this.seat)?.n ?? 0;
    const prev = new Map<number, ESnap>();
    for (const row of a.e) prev.set(row[0], row);
    const seen = new Set<number>();
    for (const row of b.e) {
      const id = row[0];
      if (this.slain.has(id)) continue;
      seen.add(id);
      const pd = this.predicted.get(id);
      if (pd !== undefined) {
        // this screen killed it first; wrong only if the room has heard of that very blow and it still lives
        if (heard < pd.n && b.t < pd.until) continue;
        this.predicted.delete(id);
      }
      const ra = prev.get(id) ?? row;
      let e = this.puppets.get(id);
      const fresh = !e;
      if (!e) {
        e = new Enemy(ETYPES[row[1]], row[2] / 10, row[3] / 10, 1, !!(row[10] & 1), raised(run.world, ETYPES[row[1]]));
        e.id = id;
        e.jumps = ra[13];
        this.puppets.set(id, e);
      }
      e.dead = false;
      const jumped = ra[13] !== row[13];
      const nx = (jumped ? (f < 0.5 ? ra : row)[2] : lerp(ra[2], row[2], f)) / 10;
      const ny = (jumped ? (f < 0.5 ? ra : row)[3] : lerp(ra[3], row[3], f)) / 10;
      const shown = jumped && f < 0.5 ? ra[13] : row[13];
      if (e.jumps !== shown) {
        // it really did go there in no time: show it leave and arrive
        e.jumps = shown;
        this.slip.delete(id);
        this.blinked(e, nx, ny);
      } else if (resumed && !fresh && Math.hypot(e.x - nx, e.y - ny) > 1) this.slip.set(id, { x: e.x - nx, y: e.y - ny });
      const off = this.slip.get(id);
      e.x = nx + (off?.x ?? 0);
      e.y = ny + (off?.y ?? 0);
      if (off) {
        off.x *= fade;
        off.y *= fade;
        if (Math.abs(off.x) + Math.abs(off.y) < 0.3) this.slip.delete(id);
      }
      // a state change happens at the midpoint; time in the state keeps counting
      const sa = ra[4], sb = row[4];
      if (sa === sb) {
        e.state = ESTATES[sb];
        e.t = lerp(ra[5], row[5], f) / 1000;
      } else if (f < 0.5) {
        e.state = ESTATES[sa];
        e.t = ra[5] / 1000 + (this.view - a.t) / 1000;
      } else {
        e.state = ESTATES[sb];
        e.t = Math.max(0, row[5] / 1000 - (b.t - this.view) / 1000);
      }
      // (a turn is never carried on past the newest picture)
      e.atk = lerpAng(ra[6] / 1000, row[6] / 1000, f);
      e.face = lerpAng(ra[7] / 1000, row[7] / 1000, f);
      e.elite = !!(row[10] & 1);
      e.sawOut = row[10] & 2 ? 1 : 0;
      e.phase = (row[10] >> 2) & 3;
      e.poise = row[10] >> 4;
      // the room's number, less what this screen has dealt since and the room had not heard of then
      e.hp = row[8];
      e.max = row[9];
      const own = this.pending.get(id);
      if (own) {
        const still = own.filter((h) => h.n > heard && h.until > b.t);
        if (still.length) this.pending.set(id, still);
        else this.pending.delete(id);
        for (const h of still) e.lose(h.d);
        e.hp = Math.max(1, e.hp);
      }
      e.z = lerp(ra[11], row[11], Math.min(1, f));
      e.spawnT = row[12] / 100;
      if (row.length > 14) {
        e.pattern = row[14];
        e.sub = row[15] / 100;
        e.tx = row[16];
        e.ty = row[17];
        e.guardCd = row[18] / 100;
        e.marks = row.slice(19);
      }
    }
    for (const [id, e] of this.puppets) {
      // gone from the newer picture but not the older: it dies somewhere in between, and its death
      // (with everything that shows it) is an event about to come up. Until then it is still there
      if (!seen.has(id) && !prev.has(id)) {
        e.dead = true;
        this.puppets.delete(id);
        this.pending.delete(id);
        this.slip.delete(id);
      }
    }
    run.enemies = [...this.puppets.values()].filter((e) => !e.dead && !this.predicted.has(e.id));
    const had = run.boss;
    run.boss = b.b ? this.puppets.get(b.b) ?? null : null;
    run.bossDone = b.bd;
    if (b.h) (run.halls ?? run.climb)?.load(b.h);
    if (run.boss && run.boss !== had && isLast(run.boss.type)) run.finale?.open(run.boss);
    // teammates
    const pa = new Map<number, PSnap>();
    for (const q of a.p) pa.set(q.s, q);
    for (let s = 0; s < this.mates.length; s++)
      if (this.mates[s] && !b.p.some((q) => q.s === s)) this.mates[s] = this.mateInfo[s] = null; // left for good
    for (const q of b.p) {
      if (q.s === this.seat) {
        this.myRevive = q.rv;
        continue;
      }
      const qa = pa.get(q.s) ?? q;
      const m = this.mate(q.s);
      if (!m) continue;
      const bot = this.link instanceof Local && q.s === this.link.botSeat;
      if (!bot) {
        const nx = lerp(qa.x, q.x, f), ny = lerp(qa.y, q.y, f), key = -1 - q.s;
        if (resumed && Math.hypot(m.x - nx, m.y - ny) > 1) this.slip.set(key, { x: m.x - nx, y: m.y - ny });
        const off = this.slip.get(key);
        m.x = nx + (off?.x ?? 0);
        m.y = ny + (off?.y ?? 0);
        if (off) {
          off.x *= fade;
          off.y *= fade;
          if (Math.abs(off.x) + Math.abs(off.y) < 0.3) this.slip.delete(key);
        }
        m.vx = lerp(qa.vx, q.vx, Math.min(1, f));
        m.vy = lerp(qa.vy, q.vy, Math.min(1, f));
        m.swordAim = lerpAng(qa.w, q.w, f);
        m.dead = !!q.dn;
      }
      this.mateInfo[q.s] = { hp: q.hp, mx: q.mx, down: !!q.dn, rv: q.rv, online: !!q.on };
    }
  }

  /** the room moved this enemy from one place to another in an instant */
  private blinked(e: Enemy, x: number, y: number) {
    const fx = this.run.fx, c = e.spec.color;
    fx.sparks(e.x, e.y, 0, Math.PI, 7, 90, c, 0xffffff, 0.22);
    fx.ring(e.x, e.y, e.r + 3, 1, 0.14, c, 1);
    // the risen kings have a show of their own for this (kings.ts)
    if (e.stanced) return;
    fx.ring(x, y, 2, e.r + 10, 0.18, 0xe0ffff, 2);
    fx.flare(x, y, 6, 0xe0ffff, 0.08);
    if (!e.boss) sfx.cue('foe_blink');
    else if (e.type === 'crown') sfx.cue('blink_crown');
    else if (e.type === 'crystal') sfx.cue('slam_crystal');
  }

  /** the teammate in seat s, built from the roster the first time */
  private mate(s: number): Player | null {
    if (this.mates[s]) return this.mates[s];
    const lo: Loadout | null = this.link.roster[s];
    if (!lo) return null;
    const m = new Player(this.run, gunById(lo.gun), lo.gunLvl, swordById(lo.sword), lo.swordLvl, skinById(lo.skin), jobByRef(lo.job));
    m.gun.puppet = true;
    m.sword.puppet = true;
    m.job.puppet = true;
    [m.x, m.y] = SPOTS[s];
    if (this.run.world.mutant) m.mut = this.mutation(m, s);
    this.mates[s] = m;
    return m;
  }

  /** animate teammates (called from the run every step via drawMates' owner) */
  private animateMates(dt: number) {
    for (const m of this.mates) if (m) m.puppetStep(dt, this.run.clock, m.swordAim);
  }

  // ---------------- events ----------------
  private age(t: number) {
    return Math.max(0, (this.view - t) / 1000);
  }

  private event(ev: Ev) {
    const run = this.run;
    const me = run.player;
    switch (ev.k) {
      case 'blow': {
        const e = this.puppets.get(ev.id);
        if (!e) break;
        if (ev.to === this.seat) {
          if (me.dead) break;
          // the blow lands where this screen has things now: stepping out of it is a dodge
          const near = e.type === 'crystal' ? Math.hypot(me.x - ev.hx, me.y - ev.hy) <= SLAM_R : Math.hypot(me.x - ev.hx, me.y - ev.hy) <= BLOW_REACH || Math.hypot(me.x - e.x, me.y - e.y) <= e.r + BLOW_REACH;
          if (near) run.meleeStrike(e, ev.dmg, ev.hx, ev.hy);
        } else if (this.link instanceof Local && ev.to === this.link.botSeat) this.botBlow(e, ev.dmg, this.link);
        break;
      }
      case 'shot': {
        const age = this.age(ev.t);
        const s: Shot = {
          x: ev.x + ev.vx * age, y: ev.y + ev.vy * age, vx: ev.vx, vy: ev.vy, r: ev.r, dmg: ev.dmg, life: 4.5 - age, friendly: false, c: ev.c,
          pierce: 0, hit: null, px: ev.x, py: ev.y, kind: ev.kind, sid: ev.sid, owner: this.puppets.get(ev.o),
        };
        run.shots.push(s);
        break;
      }
      case 'lob': {
        // only the flight and the landing flash: the pellets come from the room
        const age = this.age(ev.t);
        run.shots.push({
          x: ev.sx, y: ev.sy, vx: 0, vy: 0, r: 3, dmg: 0, life: ev.dur + 1, friendly: false, c: ev.c, pierce: 0, hit: null, px: ev.sx, py: ev.sy,
          sid: ev.sid, lob: { sx: ev.sx, sy: ev.sy, tx: ev.tx, ty: ev.ty, t: age, dur: ev.dur, n: 0, z: 0 },
        });
        break;
      }
      case 'saw': {
        const owner = this.puppets.get(ev.o);
        if (!owner) break;
        run.shots.push({
          x: ev.x, y: ev.y, vx: ev.vx, vy: ev.vy, r: 4, dmg: ev.dmg, life: 4, friendly: false, c: ev.c, pierce: 0, hit: null, px: ev.x, py: ev.y,
          kind: 'saw', sid: ev.sid, owner, boom: { owner, back: false, spin: 0 },
        });
        break;
      }
      case 'wave': {
        run.wave(ev.x, ev.y, ev.r0 + ev.v * this.age(ev.t), ev.v, ev.max, ev.dmg, ev.c);
        break;
      }
      case 'zone':
        run.zone(ev.z, this.age(ev.t));
        break;
      case 'gone': {
        for (const s of run.shots) if (s.sid === ev.sid && !s.friendly) s.life = 0;
        break;
      }
      case 'refl': {
        if (ev.by === this.seat) break;
        const s = run.shots.find((q) => q.sid === ev.sid && !q.friendly);
        if (!s) break;
        // the teammate turned it: show it flying home, their screen deals the damage
        s.friendly = true;
        s.puppet = true;
        s.hit = new Set();
        s.c = ev.pf ? 0xffe46a : 0x8ff3ff;
        s.life = 1.6;
        const t = s.owner && !s.owner.dead ? s.owner : null;
        s.home = t ?? undefined;
        const a = t ? Math.atan2(t.y - s.y, t.x - s.x) : Math.atan2(-s.vy, -s.vx);
        s.vx = Math.cos(a) * 300;
        s.vy = Math.sin(a) * 300;
        run.fx.flare(s.x, s.y, ev.pf ? 8 : 5, s.c, 0.08);
        run.fx.ring(s.x, s.y, 1, 12, 0.2, s.c, 2);
        const m = this.mates[ev.by];
        if (m) m.sword.deflect(Math.atan2(s.y - m.y, s.x - m.x), ev.pf, false);
        sfx.reflect();
        break;
      }
      case 'kill': {
        const e = this.puppets.get(ev.id);
        if (e && !this.predicted.has(ev.id)) run.kill(e, e.x - (this.mates[ev.by]?.x ?? me.x), e.y - (this.mates[ev.by]?.y ?? me.y));
        else if (!e) run.kills++;
        if (e) {
          e.dead = true;
          this.puppets.delete(ev.id);
        }
        this.slain.add(ev.id);
        this.pending.delete(ev.id);
        this.slip.delete(ev.id);
        this.predicted.delete(ev.id);
        // the whole team is paid for every kill
        if (ev.g > 0) {
          run.gold += Math.max(1, Math.round(ev.g * run.mods.goldMul));
          sfx.coin();
        }
        break;
      }
      case 'parry': {
        if (ev.by === this.seat) break;
        const e = this.puppets.get(ev.id);
        const m = this.mates[ev.by];
        if (!e || !m) break;
        const a = Math.atan2(e.y - m.y, e.x - m.x);
        const cx = m.x + Math.cos(a) * 10, cy = m.y + Math.sin(a) * 10;
        run.fx.flare(cx, cy, ev.pf ? 11 : 7, 0xfff0b0, 0.09);
        run.fx.ring(cx, cy, 2, ev.pf ? 28 : 18, 0.25, ev.pf ? 0xffe46a : 0xffffff, 2);
        run.fx.sparks(cx, cy, a, 1, ev.pf ? 18 : 10, 220, 0xffd04a, 0xffffff, 0.3);
        run.fx.pop(cx, cy - 10, ev.pf ? 'PERFECT!' : 'PARRY!', ev.pf ? '#ffe46a' : '#ffffff', ev.pf ? 1.3 : 1, true);
        if (!e.stanced) {
          e.state = 'stun';
          e.t = 0;
        }
        m.sword.deflect(a, ev.pf);
        sfx.parry(ev.pf, true);
        break;
      }
      case 'atk': {
        if (ev.s === this.seat) break;
        if (this.link instanceof Local && ev.s === this.link.botSeat) break;
        this.mates[ev.s]?.sword.attack(ev.a);
        break;
      }
      case 'skill': {
        if (ev.s === this.seat) break;
        const m = this.mates[ev.s];
        if (m && !m.dead) m.job.cast(ev.i ? 1 : 0, ev.a, ev.x !== undefined && ev.y !== undefined ? [ev.x, ev.y] : undefined);
        break;
      }
      case 'lvl':
        run.level = ev.lv;
        run.pending++;
        break;
      case 'banner':
        // the last one brings its own title
        if (isLast(ev.boss as EType)) break;
        run.hooks?.banner(ev.text, ev.sub, ev.color);
        if (ev.boss) sfx.bossAppear(ev.boss);
        break;
      case 'down': {
        if (ev.s === this.seat) break;
        const m = this.mates[ev.s];
        if (m && !m.dead) {
          m.dead = true;
          run.fx.shards(m.x, m.y, 18, m.skin.a, m.skin.b, 1.2);
          sfx.cue('down_mate');
        }
        break;
      }
      case 'rev': {
        if (ev.s === this.seat) {
          me.dead = false;
          me.hp = Math.max(me.hp, run.mods.maxHp * 0.5);
          me.inv = 2;
          run.fx.ring(me.x, me.y, 4, 30, 0.4, 0x6affa8, 3);
          run.fx.pop(me.x, me.y - 14, '부활!', '#6affa8', 1.4, true);
          sfx.cue('revive');
        } else {
          const m = this.mates[ev.s];
          if (m) {
            m.dead = false;
            run.fx.ring(m.x, m.y, 4, 30, 0.4, 0x6affa8, 3);
          }
          if (this.link instanceof Local && ev.s === this.link.botSeat) this.botHp = 50;
          sfx.cue('revive');
        }
        break;
      }
      case 'over':
        run.endRun(ev.won);
        break;
    }
  }

  // ---------------- what this screen reports ----------------
  /** number a blow, and remember it until the room's picture has it (or it was lost with the line) */
  private owe(id: number, d: number) {
    const own = this.pending.get(id), h = { n: ++this.blowN, until: this.link.serverNow() + 2500, d };
    if (own) own.push(h);
    else this.pending.set(id, [h]);
    return h.n;
  }
  hit(e: Enemy, dmg: number, kx: number, ky: number, stun: number, owed = false) {
    this.link.send({ k: 'hit', n: this.owe(e.id, dmg), id: e.id, d: r1(dmg), kx: r1(kx), ky: r1(ky), st: stun || undefined, b: owed ? 1 : undefined });
  }
  predictKill(e: Enemy, kx: number, ky: number) {
    if (this.predicted.has(e.id)) return;
    this.predicted.set(e.id, { n: this.blowN, until: this.link.serverNow() + 4000 });
    this.run.kill(e, kx, ky);
    e.dead = true;
  }
  parry(e: Enemy, perfect: boolean, dmg: number, a: number, chip = 0) {
    this.link.send({ k: 'parry', n: this.owe(e.id, dmg), id: e.id, pf: perfect, d: r1(dmg), a: r3(a), x: chip || undefined });
  }
  reflect(sid: number, perfect: boolean) {
    this.link.send({ k: 'refl', sid, pf: perfect });
  }
  shotHit(sid: number) {
    this.link.send({ k: 'shit', sid });
  }
  down() {
    this.link.send({ k: 'down' });
  }
  skill(i: number, a: number, at: [number, number]) {
    this.link.send({ k: 'skill', i, a: r3(a), x: r1(at[0]), y: r1(at[1]) });
  }
  atk(a: number) {
    this.link.send({ k: 'atk', a: r3(a) });
  }

  // ---------------- drawing ----------------
  drawMates(g: Gfx, time: number) {
    // animation runs with the draw so it follows the screen's own frame pacing
    const dt = this.lastDraw ? Math.min(0.05, time - this.lastDraw) : 0;
    this.lastDraw = time;
    this.animateMates(dt);
    for (let s = 0; s < this.mates.length; s++) {
      const m = this.mates[s];
      if (!m) continue;
      if (m.dead) this.drawDowned(g, m, this.mateInfo[s]?.rv ?? 0, time);
      else m.draw(g, time);
    }
    const me = this.run.player;
    if (me.dead) this.drawDowned(g, me, this.myRevive, time);
  }
  private lastDraw = 0;

  /** a fallen cube: greyed out, with the ring a teammate fills by standing close */
  private drawDowned(g: Gfx, p: Player, rv: number, time: number) {
    const grey = { ...p.skin, a: 0x6a6878, b: 0x3a3848, kind: 'flat' as const };
    g.ellipse(p.x, p.y + 7, 6.5, 2.2, 0x000000, 0.35, true);
    drawCube(g, grey, p.x, p.y + 1, p.size, 0.5, time, 1.1, 0.75);
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    g.ring(p.x, p.y, 24, 1, 0x6affa8, 0.25 + pulse * 0.2);
    if (rv > 0) g.arc(p.x, p.y, 14, 2, -Math.PI / 2, -Math.PI / 2 + rv * TAU, 0x6affa8);
  }

  // ---------------- the practice bot ----------------
  private botStep(dt: number, L: Local) {
    const s = L.botSeat;
    const m = this.mate(s);
    if (!m) return;
    const me = this.run.player;
    this.botT -= dt;
    if (!m.dead) {
      // stay at the player's side, away from the thick of it; run to a fallen player
      let tx = me.x, ty = me.y;
      if (!me.dead) {
        let cx = 0, cy = 0, n = 0;
        for (const e of this.run.enemies) {
          if (Math.hypot(e.x - me.x, e.y - me.y) > 120) continue;
          cx += e.x;
          cy += e.y;
          n++;
        }
        const away = n ? Math.atan2(me.y - cy / n, me.x - cx / n) : Math.atan2(m.y - me.y, m.x - me.x);
        tx = me.x + Math.cos(away + 0.9) * 42;
        ty = me.y + Math.sin(away + 0.9) * 42;
      }
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
      const sp = d > 6 ? Math.min(88, d * 3) : 0;
      m.vx += ((d ? dx / d : 0) * sp - m.vx) * Math.min(1, dt * 8);
      m.vy += ((d ? dy / d : 0) * sp - m.vy) * Math.min(1, dt * 8);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      // its gun: steady damage on whatever its gun is pointed at
      this.botFire -= dt;
      if (this.botFire <= 0) {
        this.botFire = 0.3;
        const t = this.run.nearestEnemy(m.x, m.y, m.gun.def.range * 0.9);
        if (t) L.sendAs(s, { k: 'hit', n: 0, id: t.id, d: r1(m.gun.dmg() * m.gun.def.pellets * m.gun.def.rate * 0.3 * 0.7), kx: 0, ky: 0 });
      }
      // and a cut at anything that comes close
      this.botCut -= dt;
      const near = this.run.nearestEnemy(m.x, m.y, m.sword.reach());
      if (near && this.botCut <= 0) {
        this.botCut = m.sword.def.cooldown + 0.4;
        const a = Math.atan2(near.y - m.y, near.x - m.x);
        m.sword.attack(a);
        L.sendAs(s, { k: 'hit', n: 0, id: near.id, d: r1(m.sword.dmg()), kx: Math.cos(a) * 80, ky: Math.sin(a) * 80 });
      }
      // its job skills, whenever there is something worth using them on
      const prey = this.run.nearestEnemy(m.x, m.y, 90);
      for (let i = 0; i < 2 && prey; i++) {
        if (!m.job.ready(i)) continue;
        m.job.cast(i, Math.atan2(prey.y - m.y, prey.x - m.x));
        const close = this.run.enemies.filter((e) => !e.dead && Math.hypot(e.x - m.x, e.y - m.y) < 100).slice(0, 6);
        for (const e of close) L.sendAs(s, { k: 'hit', n: 0, id: e.id, d: r1(26 * (1 + 0.16 * (this.run.level - 1))), kx: 0, ky: 0 });
        break;
      }
    } else {
      m.vx = m.vy = 0;
    }
    if (this.botT <= 0) {
      this.botT = 1 / SEND_HZ;
      L.sendAs(s, { k: 'st', x: r1(m.x), y: r1(m.y), vx: r1(m.vx), vy: r1(m.vy), a: r3(m.gun.aim), w: r3(m.swordAim), hp: Math.ceil(this.botHp), mx: 100 });
    }
  }

  /** the bot reads most blows and turns them; the rest land */
  private botBlow(e: Enemy, dmg: number, L: Local) {
    const m = this.mates[L.botSeat];
    if (!m || m.dead) return;
    const a = Math.atan2(e.y - m.y, e.x - m.x);
    if (Math.random() < 0.72) {
      const pf = Math.random() < 0.3;
      m.sword.attack(a);
      m.sword.deflect(a, pf);
      const cx = m.x + Math.cos(a) * 10, cy = m.y + Math.sin(a) * 10;
      this.run.fx.flare(cx, cy, pf ? 10 : 7, 0xfff0b0, 0.08);
      this.run.fx.sparks(cx, cy, a, 1, 10, 200, 0xffd04a, 0xffffff, 0.25);
      sfx.parry(pf, true);
      L.sendAs(L.botSeat, { k: 'parry', n: 0, id: e.id, pf, d: r1(m.sword.dmg() * (pf ? 3 : 1.6)), a: r3(a) });
    } else {
      this.botHp -= dmg;
      m.hurtFlash = 0.3;
      this.run.fx.sparks(m.x, m.y, a + Math.PI, 1, 6, 140, 0xff5a6a, 0xffffff, 0.2);
      if (this.botHp <= 0) {
        this.botHp = 0;
        m.dead = true;
        L.sendAs(L.botSeat, { k: 'down' });
      }
    }
  }
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
function lerpAng(a: number, b: number, f: number) {
  return a + angDiff(a, b) * clamp(f, 0, 1);
}
export { rand };
