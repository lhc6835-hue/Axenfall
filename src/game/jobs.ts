// Jobs: each one brings two active skills and a trait. A JobCtl rides on a cube and runs its skills as
// small self-contained entities (update + floor / over drawing). Everything it does to enemies goes
// through Run.damageEnemy, so it works the same alone and in co-op; on a teammate's cube the same code
// plays the show with `puppet` set and deals nothing.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, hash2, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { hex } from '../engine/math';
import type { JobDef } from './data';
import type { Enemy } from './enemies';
import type { Player } from './player';
import type { Run } from './run';
import { PK } from './fx';

interface Ent {
  t: number;
  dur: number;
  upd?: (dt: number, e: Ent) => void;
  floor?: (g: Gfx, e: Ent) => void;
  over?: (g: Gfx, e: Ent) => void;
  end?: () => void;
}
interface HitOpt {
  crit?: boolean;
  stun?: number;
}
type Src = 'gun' | 'sword' | 'parry' | 'shot' | 'skill';

const cos = Math.cos, sin = Math.sin, PI = Math.PI;

/** a filled n-gon as a point list */
function gon(x: number, y: number, r: number, n: number, rot: number, sy = 1) {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(x + cos(rot + (i / n) * TAU) * r, y + sin(rot + (i / n) * TAU) * r * sy);
  return out;
}
/** a star with n points */
function starPts(x: number, y: number, r: number, inner: number, n: number, rot: number) {
  const out: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const R = i % 2 ? r * inner : r;
    out.push(x + cos(rot + (i / (n * 2)) * TAU) * R, y + sin(rot + (i / (n * 2)) * TAU) * R);
  }
  return out;
}
/** a {n/k} star drawn with lines: the bones of every rune circle */
function starLines(g: Gfx, x: number, y: number, r: number, n: number, k: number, rot: number, c: number, a: number) {
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i / n) * TAU, a1 = rot + (((i + k) % n) / n) * TAU;
    g.line(x + cos(a0) * r, y + sin(a0) * r, x + cos(a1) * r, y + sin(a1) * r, c, a);
  }
}
/** a jagged bolt; it re-forks every frame it is drawn */
function boltLine(g: Gfx, x0: number, y0: number, x1: number, y1: number, amp: number, c: number, k: number, fork = true) {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const n = Math.max(3, Math.round(d / 12));
  const nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const o = i === n ? 0 : rand(-amp, amp);
    const qx = x0 + (x1 - x0) * t + nx * o, qy = y0 + (y1 - y0) * t + ny * o;
    g.line(px, py, qx, qy, 0xffffff, k);
    g.line(px + 1, py, qx + 1, qy, c, k * 0.8);
    if (fork && i < n && Math.random() < 0.25) {
      const a = Math.atan2(y1 - y0, x1 - x0) + rand(-1, 1);
      const L = rand(6, 14);
      g.line(qx, qy, qx + cos(a) * L, qy + sin(a) * L, c, k * 0.6);
    }
    px = qx;
    py = qy;
  }
  g.glowLine(x0, y0, x1, y1, 9, c, 0.34 * k);
}

export class JobCtl {
  ents: Ent[] = [];
  /** seconds until each skill is ready */
  cds: [number, number] = [0, 0];
  puppet = false;
  /** necromancer: gathered souls */
  souls = 0;
  /** ninja: the edge right after a dash */
  edge = 0;
  /** paladin: standing in the sanctuary */
  warded = false;
  private count = 0;
  private chainCd = 0;
  private drain = 6;
  private hist: { x: number; y: number; hp: number }[] = [];
  private histT = 0;
  private castT = 0;

  constructor(private run: Run, private p: Player, public def: JobDef) {}

  /** passive numbers, folded into the run's mods once at the start */
  static mods(def: JobDef, m: { maxHp: number; dashCd: number; skillCd: number }) {
    if (def.id === 'j_paladin') m.maxHp += 30;
    if (def.id === 'j_ninja') m.dashCd -= 0.3;
    if (def.id === 'j_star') m.skillCd -= 0.2;
  }

  cdOf(i: number) {
    return this.def.skills[i].cd * Math.max(0.35, this.run.mods.skillCd);
  }

  // ---------------- traits ----------------
  /** outgoing damage */
  modDmg(e: Enemy, dmg: number) {
    switch (this.def.id) {
      case 'j_hunter': return e.elite || e.boss ? dmg * 1.25 : dmg;
      case 'j_ninja': return this.edge > 0 ? dmg * 1.5 : dmg;
      case 'j_berserker': return dmg * (1 + 0.6 * (1 - clamp(this.p.hp / this.run.mods.maxHp, 0, 1)));
      case 'j_necro': return dmg * (1 + this.souls * 0.015);
      case 'j_star': return dmg * 1.15;
    }
    return dmg;
  }

  dealt(e: Enemy, dmg: number, src: Src) {
    const id = this.def.id;
    if (id === 'j_blood' && this.drain > 0) {
      const h = Math.min(this.drain, dmg * 0.03);
      this.drain -= h;
      this.heal(h);
    }
    if (id === 'j_storm' && (src === 'gun' || src === 'sword') && this.chainCd <= 0 && Math.random() < 0.18) {
      this.chainCd = 0.3;
      let from = e;
      const seen = new Set<Enemy>([e]);
      for (let i = 0; i < 3; i++) {
        const next = this.foes(from.x, from.y, 62).find((q) => !seen.has(q));
        if (!next) break;
        seen.add(next);
        const a = from;
        this.later(i * 0.05, () => {
          this.bolt(a.x, a.y, next.x, next.y, 4);
          this.hit(next, 0.6, 0, 0);
        });
        from = next;
      }
    }
  }

  onKill(e: Enemy) {
    const run = this.run, id = this.def.id;
    if (e.type === 'dummy') return;
    if (id === 'j_merc' && ++this.count >= 10) {
      this.count = 0;
      this.p.gun.finishReloadNow();
      this.heal(4);
      run.fx.ring(this.p.x, this.p.y, 4, 18, 0.25, this.def.a, 2);
      run.fx.pop(this.p.x, this.p.y - 16, '장전 완료', hex(this.def.b), 0.9);
    } else if (id === 'j_necro' && this.souls < 12) {
      // the soul leaves the body and drifts home
      const s = { x: e.x, y: e.y };
      this.add(0.45, {
        upd: (_dt, q) => {
          const k = ease.inQuad(q.t / q.dur);
          s.x = e.x + (this.p.x - e.x) * k;
          s.y = e.y + (this.p.y - e.y) * k - sin(k * PI) * 14;
          if (Math.random() < 0.3) run.fx.spawn(PK.Mote, s.x, s.y, rand(-6, 6), rand(-6, 6), 0.35, this.def.a, { c2: 0xffffff });
        },
        over: (g) => {
          g.disc(s.x, s.y, 1.8, this.def.b);
          g.glow(s.x, s.y, 9, this.def.a, 0.7);
        },
        end: () => (this.souls = Math.min(12, this.souls + 1)),
      });
    } else if (id === 'j_alchemist' && Math.random() < 0.2) {
      const x = e.x, y = e.y;
      this.later(0.14, () => {
        this.boom(x, y, 24, 0x7aff6a, 0xe8ffb0, 0.5);
        this.area(x, y, 24, 1.4, 90);
      });
    }
  }

  onParry(perfect: boolean) {
    if (this.def.id === 'j_paladin') this.heal(4);
    if (this.def.id === 'j_chrono') {
      const d = perfect ? 2.5 : 1;
      this.cds[0] -= d;
      this.cds[1] -= d;
      this.run.fx.pop(this.p.x, this.p.y - 18, `쿨타임 -${d}초`, hex(this.def.a), 0.9);
    }
  }

  onDash() {
    if (this.def.id === 'j_ninja') this.edge = 1;
  }

  /** incoming damage */
  onHurt(dmg: number) {
    if (this.warded) dmg *= 0.5;
    if (this.def.id === 'j_dragoon') {
      dmg *= 0.85;
      const { x, y } = this.p;
      this.fireRing(x, y, 34);
      this.area(x, y, 34, 1.2, 160);
    }
    return dmg;
  }

  // ---------------- toolbox ----------------
  private get power() {
    const m = this.run.mods;
    return 14 * (1 + 0.16 * (this.run.level - 1)) * ((m.gunDmg + m.swordDmg) / 2) * m.skillDmg;
  }

  private add(dur: number, e: Omit<Ent, 't' | 'dur'>) {
    const q: Ent = { t: 0, dur, ...e };
    this.ents.push(q);
    return q;
  }
  private later(t: number, fn: () => void) {
    this.add(t, { end: fn });
  }
  private heal(n: number) {
    if (this.puppet || this.p.dead) return;
    this.p.hp = Math.min(this.run.mods.maxHp, this.p.hp + n);
  }

  /** seconds between ticks of a lasting effect: co-op reports hits over the wire, so fewer and bigger */
  private get tick() {
    return this.run.coop ? 0.4 : 0.2;
  }

  private hit(e: Enemy, mul: number, kx: number, ky: number, o: HitOpt = {}) {
    if (this.puppet || e.dead) return;
    const crit = o.crit ?? Math.random() < 0.1;
    this.run.damageEnemy(e, this.power * mul * (crit ? 1.5 : 1), kx, ky, crit, 'skill', o.stun ?? 0);
  }

  private foes(x: number, y: number, r: number) {
    const out: { e: Enemy; d: number }[] = [];
    for (const e of this.run.enemies) {
      if (e.dead || e.spawnT > 0.2 || e.z > 20) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < r + e.r) out.push({ e, d });
    }
    return out.sort((a, b) => a.d - b.d).map((q) => q.e);
  }

  /** everything within r takes mul; kb pushes out (negative pulls in) */
  private area(x: number, y: number, r: number, mul: number, kb = 0, o: HitOpt = {}) {
    const list = this.foes(x, y, r);
    for (const e of list) {
      const d = Math.hypot(e.x - x, e.y - y) || 1;
      this.hit(e, mul, ((e.x - x) / d) * kb, ((e.y - y) / d) * kb, o);
    }
    return list.length;
  }

  /** the middle of the thickest crowd in reach, or a spot ahead when nobody is there */
  private crowd(range: number, r: number): [number, number] {
    const list = this.foes(this.p.x, this.p.y, range);
    let best: Enemy | null = null, bn = -1;
    for (const e of list) {
      let n = e.boss ? 4 : e.elite ? 2 : 0;
      for (const o of list) if (Math.hypot(o.x - e.x, o.y - e.y) < r) n++;
      if (n > bn) {
        bn = n;
        best = e;
      }
    }
    if (best) return [best.x, best.y];
    return [this.p.x + cos(this.p.swordAim) * 70, this.p.y + sin(this.p.swordAim) * 70];
  }

  /** hostile bullets inside r are swept away */
  private sweepShots(x: number, y: number, r: number) {
    if (this.puppet) return;
    for (const s of this.run.shots) {
      if (s.friendly || s.lob || Math.hypot(s.x - x, s.y - y) > r) continue;
      s.life = 0;
      if (s.boom) s.boom.owner.sawOut = 0;
      this.run.fx.sparks(s.x, s.y, 0, PI, 5, 110, s.c, 0xffffff, 0.2);
      if (this.run.coop && s.sid) this.run.coop.shotHit(s.sid);
    }
  }

  private shake(a: number) {
    this.run.shake(this.puppet ? a * 0.4 : a);
  }

  private boom(x: number, y: number, r: number, c: number, hot: number, k = 1) {
    const fx = this.run.fx;
    fx.flare(x, y, 8 + r * 0.2, 0xffffff, 0.09);
    fx.ring(x, y, r * 0.2, r, 0.32, hot, 3);
    fx.ring(x, y, r * 0.1, r * 0.7, 0.42, c, 2);
    fx.light(x, y, r * 2.4, c, 1.3 * k, 0.3);
    fx.sparks(x, y, 0, PI, Math.round(18 * k), 230, c, 0xffffff, 0.35);
    fx.smoke(x, y, Math.round(7 * k), mix(c, 0x1a1620, 0.8), 5, 0.8);
    for (let i = 0; i < 10 * k; i++) {
      const a = rand(0, TAU), v = rand(20, 110);
      fx.spawn(PK.Ember, x, y, cos(a) * v, sin(a) * v, rand(0.3, 0.7), hot, { c2: c });
    }
    this.scar(x, y, r * 0.6, c);
    this.shake(5 * k);
    sfx.explode();
  }

  /** a burnt mark that cools down */
  private scar(x: number, y: number, r: number, c: number) {
    const rot = rand(0, TAU);
    this.add(1.6, {
      floor: (g, e) => {
        const k = 1 - e.t / e.dur;
        g.poly(gon(x, y, r, 9, rot, 0.8), 0x000000, 0.3 * k, true);
        g.poly(gon(x, y, r * 0.55, 7, -rot, 0.8), c, 0.22 * k * k, true);
        for (let i = 0; i < 5; i++) {
          const a = rot + (i / 5) * TAU;
          g.line(x + cos(a) * r * 0.3, y + sin(a) * r * 0.25, x + cos(a + 0.2) * r, y + sin(a + 0.2) * r * 0.8, mix(0x100c14, c, k * k), 0.6 * k);
        }
      },
    });
  }

  private bolt(x0: number, y0: number, x1: number, y1: number, amp = 6, dur = 0.16) {
    this.add(dur, { over: (g, e) => boltLine(g, x0, y0, x1, y1, amp, this.def.a, 1 - e.t / e.dur) });
    this.run.fx.sparks(x1, y1, 0, PI, 5, 130, this.def.a, 0xffffff, 0.2);
    this.run.fx.light(x1, y1, 26, this.def.a, 0.8, 0.12);
    sfx.foley('shot_laser', 0.3, rand(1.3, 1.7));
  }

  private fireRing(x: number, y: number, r: number) {
    const fx = this.run.fx;
    fx.ring(x, y, 4, r, 0.3, 0xffc060, 3);
    fx.light(x, y, r * 2, 0xff7a2a, 1, 0.3);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + rand(-0.1, 0.1), v = r * rand(3, 5);
      fx.spawn(PK.Ember, x, y, cos(a) * v, sin(a) * v, rand(0.25, 0.5), 0xffd060, { c2: 0xff4a1a });
    }
    sfx.foley('ignite', 0.8, 1);
  }

  // ---------------- casting ----------------
  ready(i: number) {
    return this.cds[i] <= 0;
  }

  cast(i: number, aim: number) {
    const p = this.p, run = this.run, d = this.def;
    this.cds[i] = this.cdOf(i);
    this.castT = 0.35;
    p.swordAim = aim;
    // the call: a rune opens under the feet and the name rises
    run.fx.pop(p.x, p.y - 20, d.skills[i].name, hex(d.b), 1.05, true);
    run.fx.light(p.x, p.y, 50, d.a, 0.9, 0.25);
    this.add(0.45, {
      floor: (g, e) => {
        const k = e.t / e.dur, r = 6 + ease.outCubic(k) * 16;
        g.ring(p.x, p.y + 3, r, 1, d.b, 1 - k, 0.7);
        g.ring(p.x, p.y + 3, r * 0.72, 1, d.a, 1 - k, 0.7);
        starLines(g, p.x, p.y + 3, r * 0.72, 6, 2, k * 3, d.a, 0.7 * (1 - k));
      },
    });
    for (let q = 0; q < 10; q++) {
      const a = (q / 10) * TAU;
      run.fx.spawn(PK.Mote, p.x + cos(a) * 12, p.y + sin(a) * 9, -cos(a) * 10, -rand(20, 45), rand(0.3, 0.55), d.a, { c2: d.b });
    }
    switch (d.id) {
      case 'j_merc': return i ? this.warcry() : this.grenade();
      case 'j_hunter': return i ? this.arrowRain() : this.traps(aim);
      case 'j_ninja': return i ? this.iai(aim) : this.shuriken(aim);
      case 'j_berserker': return i ? this.earthSplit(aim) : this.whirl();
      case 'j_alchemist': return i ? this.gild() : this.flasks();
      case 'j_paladin': return i ? this.sanctuary() : this.judgement();
      case 'j_storm': return i ? this.stormform() : this.thunder();
      case 'j_necro': return i ? this.soulStorm() : this.raise();
      case 'j_dragoon': return i ? this.dive() : this.breath();
      case 'j_chrono': return i ? this.rewind() : this.stopTime();
      case 'j_blood': return i ? this.bloodMoon() : this.spears(aim);
      case 'j_star': return i ? this.meteors() : this.blackHole();
    }
  }

  // ---------------- mercenary ----------------
  private grenade() {
    const p = this.p, sx = p.x, sy = p.y, [tx, ty] = this.crowd(150, 40);
    sfx.foley('hammer', 0.7, 1.2);
    this.add(0.55, {
      floor: (g, e) => {
        const k = e.t / e.dur;
        g.ring(tx, ty, 42, 1, 0xff9a4a, 0.3 + k * 0.5);
        g.ring(tx, ty, 42 * (1 - k), 1, 0xffe0a0, 0.7);
        g.ellipse(sx + (tx - sx) * k, sy + (ty - sy) * k + 3, 3, 1.4, 0, 0.35, true);
      },
      over: (g, e) => {
        const k = e.t / e.dur, x = sx + (tx - sx) * k, y = sy + (ty - sy) * k - sin(k * PI) * 46;
        g.quad(x, y, e.t * 16, -3.5, -3, 7, 6, 0x0c0a14);
        g.quad(x, y, e.t * 16, -2.5, -2, 5, 4, 0x6a7a4a);
        g.quad(x, y, e.t * 16, -0.5, -4, 1.5, 2, 0xc8c8d0);
        if (sin(e.t * 60) > 0) g.glow(x, y, 9, 0xff3a2a, 0.9);
        if (Math.random() < 0.5) this.run.fx.spawn(PK.Smoke, x, y, 0, -6, 0.3, 0x5a5462, { s: 1.6 });
      },
      end: () => {
        this.boom(tx, ty, 42, 0xff7a2a, 0xffe0a0);
        this.run.fx.shards(tx, ty, 14, 0xb0b0b8, 0x4a4a54, 1.4);
        this.run.hitstop(this.puppet ? 0 : 0.05);
        this.area(tx, ty, 42, 3.2, 200);
      },
    });
  }

  private warcry() {
    const p = this.p, run = this.run;
    for (let i = 0; i < 3; i++) this.later(i * 0.09, () => run.fx.ring(p.x, p.y, 6, 58 + i * 10, 0.4, i ? 0xff9a4a : 0xffffff, 3 - i));
    run.fx.dust(p.x, p.y + 4, 18);
    this.shake(5);
    sfx.play('slam', { vol: 0.8, rate: 0.8 });
    this.area(p.x, p.y, 58, 0.8, 300, { stun: 0.4 });
    this.buff(6, 0.2, 0.35);
    this.add(6, {
      floor: (g, e) => {
        const k = Math.min(1, (e.dur - e.t) * 2);
        // chevrons climb outward in four directions
        for (let q = 0; q < 4; q++) {
          const a = e.t * 1.2 + (q / 4) * TAU, r = 13 + ((e.t * 20 + q * 3) % 9);
          const x = p.x + cos(a) * r, y = p.y + 3 + sin(a) * r * 0.75;
          g.line(x - cos(a - 0.7) * 4, y - sin(a - 0.7) * 4, x, y, 0xffc080, 0.8 * k);
          g.line(x - cos(a + 0.7) * 4, y - sin(a + 0.7) * 4, x, y, 0xffc080, 0.8 * k);
        }
        g.ring(p.x, p.y + 3, 12 + sin(e.t * 10), 1, 0xff9a4a, 0.5 * k, 0.75);
        g.glow(p.x, p.y, 26, 0xff7a2a, 0.3 * k);
      },
      upd: (dt) => {
        if (Math.random() < dt * 24) run.fx.spawn(PK.Ember, p.x + rand(-8, 8), p.y + 5, rand(-4, 4), rand(-60, -30), 0.5, 0xffb060, { c2: 0xff5a2a });
      },
    });
  }

  /** a timed lift to the run's own numbers */
  private buff(dur: number, speed: number, rate: number) {
    if (this.puppet) return;
    const m = this.run.mods;
    m.speed += speed;
    m.fireRate += rate;
    this.add(dur, {
      end: () => {
        m.speed -= speed;
        m.fireRate -= rate;
      },
    });
  }

  // ---------------- hunter ----------------
  private traps(aim: number) {
    const p = this.p, run = this.run;
    for (const [da, dist] of [[0, 46], [-0.85, 38], [0.85, 38]]) {
      const x0 = p.x, y0 = p.y, x = p.x + cos(aim + da) * dist, y = p.y + sin(aim + da) * dist;
      const rot = rand(0, TAU);
      let shut = -1;
      sfx.foley('bolt_back', 0.4, 1.3);
      const me = this.add(14, {
        upd: (_dt, e) => {
          if (e.t < 0.3 || shut >= 0) return;
          const v = this.foes(x, y, 7)[0];
          if (!v) return;
          shut = e.t;
          me.dur = e.t + 1;
          this.area(x, y, 13, 2.8, 0, { stun: 1.8, crit: true });
          run.fx.sparks(x, y, 0, PI, 14, 190, 0xd8dce8, 0xffffff, 0.3);
          run.fx.ring(x, y, 3, 20, 0.25, 0xe8ffb0, 2);
          run.fx.pop(x, y - 10, '덫!', '#e8ffb0', 1.1, true);
          this.shake(3);
          sfx.foley('break_shut', 1, 0.8);
        },
        floor: (g, e) => {
          const k = clamp(e.t / 0.3, 0, 1);
          const tx = x0 + (x - x0) * k, ty = y0 + (y - y0) * k - sin(k * PI) * 18;
          const close = shut < 0 ? 0 : clamp((e.t - shut) / 0.06, 0, 1);
          const fade = Math.min(1, (e.dur - e.t) * 2);
          const R = 8;
          g.ellipse(tx, ty + 1, R + 2, (R + 2) * 0.75, 0x000000, 0.35 * fade, true);
          g.ring(tx, ty, R, 2, 0x3a4048, fade, 0.75);
          g.disc(tx, ty, 2.5, shut < 0 ? 0x8ad05a : 0xff5a4a, fade);
          // two jaws of teeth: flat when set, upright and meeting when sprung
          for (let s = -1; s <= 1; s += 2)
            for (let q = 0; q < 5; q++) {
              const a = rot + (s > 0 ? 0 : PI) + ((q + 0.5) / 5) * PI;
              const bx = tx + cos(a) * R, by = ty + sin(a) * R * 0.75;
              const inX = tx + cos(a) * R * (0.55 - close * 0.4), inY = ty + sin(a) * R * 0.75 * (0.55 - close * 0.4) - close * 7;
              g.tri(bx - sin(a) * 1.6, by + cos(a) * 1.6, bx + sin(a) * 1.6, by - cos(a) * 1.6, inX, inY, 0xc8d0dc, fade);
            }
          if (shut < 0 && k >= 1) g.ring(tx, ty, R + 3 + sin(e.t * 5), 1, 0x8ad05a, 0.35, 0.75);
        },
      });
    }
  }

  private arrowRain() {
    const [cx, cy] = this.crowd(160, 46), R = 48, run = this.run;
    let acc = 0, tk = 0;
    sfx.foley('swing_h1', 0.8, 1.2);
    this.add(1.9, {
      floor: (g, e) => {
        const k = Math.min(1, e.t * 5, (e.dur - e.t) * 4);
        g.disc(cx, cy, R, 0x5a8a2a, 0.12 * k, true);
        g.ring(cx, cy, R, 1, 0xe8ffb0, 0.8 * k);
        for (let q = 0; q < 4; q++) {
          const a = e.t * 1.4 + (q / 4) * TAU;
          g.line(cx + cos(a) * R * 0.8, cy + sin(a) * R * 0.8, cx + cos(a) * R * 1.15, cy + sin(a) * R * 1.15, 0x8ad05a, k);
        }
      },
      upd: (dt, e) => {
        if (e.t < 0.2) return;
        acc += dt * 42;
        while (acc > 1) {
          acc--;
          const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R;
          this.arrow(cx + cos(a) * r, cy + sin(a) * r);
        }
        tk -= dt;
        if (tk <= 0) {
          tk = this.tick * 1.2;
          if (this.area(cx, cy, R, 3.4 * tk, 12)) sfx.slashHit();
        }
      },
      end: () => run.fx.ring(cx, cy, 10, R + 6, 0.35, 0xe8ffb0, 2),
    });
  }
  private arrow(x: number, y: number) {
    this.add(0.85, {
      over: (g, e) => {
        const f = clamp(e.t / 0.12, 0, 1), up = (1 - f) * 90, fade = Math.min(1, (e.dur - e.t) * 3);
        const hx = x - up * 0.25, hy = y - up;
        g.line(hx, hy, hx - 2.5, hy - 9, 0xb08a5a, fade);
        g.line(hx - 2.5, hy - 9, hx - 4, hy - 11, 0xe8ffb0, fade);
        g.line(hx - 2.5, hy - 9, hx - 1, hy - 12, 0xe8ffb0, fade);
        if (f < 1) g.glowLine(hx, hy, hx - 7, hy - 26, 3, 0x8ad05a, 0.5);
        else if (e.t < 0.2) g.glow(x, y, 7, 0xe8ffb0, 0.5);
      },
    });
  }

  // ---------------- ninja ----------------
  private shuriken(aim: number) {
    const p = this.p, run = this.run;
    sfx.swing('katar');
    for (let i = 0; i < 9; i++) {
      const a = aim + (i / 8 - 0.5) * 1.5;
      const s = { x: p.x, y: p.y, vx: cos(a) * 330, vy: sin(a) * 330, back: false };
      let hit = new Set<Enemy>();
      const trail: number[] = [];
      this.add(2.2, {
        upd: (dt, e) => {
          if (!s.back) {
            const f = Math.exp(-dt * 3.2);
            s.vx *= f;
            s.vy *= f;
            if (Math.hypot(s.vx, s.vy) < 60) {
              s.back = true;
              hit = new Set();
            }
          } else {
            const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1;
            s.vx += ((dx / d) * 360 - s.vx) * Math.min(1, dt * 7);
            s.vy += ((dy / d) * 360 - s.vy) * Math.min(1, dt * 7);
            if (d < 9) e.t = e.dur;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          trail.push(s.x, s.y);
          if (trail.length > 20) trail.splice(0, 2);
          for (const v of this.foes(s.x, s.y, 4)) {
            if (hit.has(v)) continue;
            hit.add(v);
            this.hit(v, 0.9, s.vx * 0.12, s.vy * 0.12);
            run.fx.sparks(s.x, s.y, Math.atan2(s.vy, s.vx), 0.7, 4, 150, 0xc8b0ff, 0xffffff, 0.18);
          }
        },
        over: (g, e) => {
          for (let q = 2; q < trail.length; q += 2) g.line(trail[q - 2], trail[q - 1], trail[q], trail[q + 1], 0xa884ff, (q / trail.length) * 0.55);
          const rot = e.t * 32;
          g.poly(starPts(s.x, s.y, 5.4, 0.42, 4, rot), 0x0c0a14);
          g.poly(starPts(s.x, s.y, 4.4, 0.36, 4, rot), 0xd8d0f0);
          g.disc(s.x, s.y, 1, 0x3a2a5a);
          g.glow(s.x, s.y, 7, 0xa884ff, 0.4);
        },
      });
    }
  }

  private iai(aim: number) {
    const p = this.p, run = this.run;
    // the path: always on to the nearest one not yet passed
    const path: Enemy[] = [];
    let x = p.x, y = p.y;
    for (let i = 0; i < 8; i++) {
      const n = this.foes(x, y, i ? 90 : 130).find((e) => !path.includes(e));
      if (!n) break;
      path.push(n);
      x = n.x;
      y = n.y;
    }
    const pts: [number, number][] = [[p.x, p.y]];
    if (path.length)
      for (const e of path) {
        // come out on the far side of each body
        const [lx, ly] = pts[pts.length - 1];
        const a = Math.atan2(e.y - ly, e.x - lx);
        pts.push([e.x + cos(a) * (e.r + 12), e.y + sin(a) * (e.r + 12)]);
      }
    else pts.push([p.x + cos(aim) * 90, p.y + sin(aim) * 90]);
    const step = 0.07, n = pts.length - 1, total = n * step;
    let done = 0;
    this.add(total + 0.5, {
      upd: (_dt, e) => {
        const k = Math.min(n, e.t / step), i = Math.min(n - 1, Math.floor(k)), f = k - i;
        if (e.t < total + 0.2) {
          const nx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, ny = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
          if (!this.puppet) {
            p.x = nx;
            p.y = ny;
            p.vx = p.vy = 0;
            p.inv = Math.max(p.inv, 0.25);
          }
          if (e.t < total && Math.random() < 0.5) p.ghosts.push({ x: nx, y: ny, ang: e.t * 9, life: 0.18, c: 0x7a5ae0 });
        }
        while (done < Math.min(n, Math.ceil(k)) && e.t < total + 0.01) {
          done++;
          sfx.swing('katar');
          run.fx.dust(pts[done - 1][0], pts[done - 1][1] + 5, 3);
        }
      },
      over: (g, e) => {
        // thin lines hang in the air until the blade is sheathed, then flare white and vanish
        const after = clamp((e.t - total - 0.2) / 0.3, 0, 1);
        for (let i = 0; i < Math.min(n, Math.ceil(e.t / step)); i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
          const dx = (bx - ax) * 0.16, dy = (by - ay) * 0.16;
          if (after > 0) {
            g.beam(ax - dx, ay - dy, bx + dx, by + dy, 5 * (1 - after), 0xffffff, 1 - after);
            g.glowLine(ax - dx, ay - dy, bx + dx, by + dy, 14, 0xa884ff, 1 - after);
          } else {
            g.line(ax - dx, ay - dy, bx + dx, by + dy, 0xe8dcff, 0.9);
            g.glowLine(ax, ay, bx, by, 5, 0x8a5aff, 0.4);
          }
        }
      },
    });
    this.later(total + 0.2, () => {
      if (!this.puppet) {
        run.g.mono = Math.max(run.g.mono, 0.9);
        run.flash(0.35, 0xe8dcff);
        run.hitstop(0.1);
      }
      this.shake(7);
      sfx.sheathe();
      sfx.slashHit(true);
      for (const e of path) {
        if (e.dead) continue;
        const a = rand(0, TAU);
        for (const o of [0, 1.3]) run.fx.tracer(e.x - cos(a + o) * 24, e.y - sin(a + o) * 24, e.x + cos(a + o) * 24, e.y + sin(a + o) * 24, 0xffffff, 3, 0.16);
        run.fx.sparks(e.x, e.y, a, 0.5, 9, 230, 0xc8a8ff, 0xffffff, 0.3);
        run.fx.ring(e.x, e.y, 3, 22, 0.25, 0xa884ff, 2);
        this.hit(e, 3.8, cos(a) * 60, sin(a) * 60, { crit: true });
      }
    });
  }

  // ---------------- berserker ----------------
  private whirl() {
    const p = this.p, run = this.run, R = 38;
    let tk = 0, snd = 0;
    this.buff(2.2, 0.3, 0);
    this.add(2.2, {
      upd: (dt, e) => {
        this.sweepShots(p.x, p.y, R);
        tk -= dt;
        snd -= dt;
        if (snd <= 0) {
          snd = 0.2;
          sfx.swing('greatsword');
        }
        if (tk <= 0) {
          tk = this.tick;
          if (this.area(p.x, p.y, R, 4.6 * tk, 70)) {
            sfx.slashHit(true);
            this.shake(2.5);
          }
        }
        const a = e.t * 19;
        run.fx.spawn(PK.Ember, p.x + cos(a) * R, p.y + sin(a) * R, -sin(a) * 60, cos(a) * 60, 0.35, 0xff7a4a, { c2: 0xffe0a0 });
        if (Math.random() < 0.15) run.fx.dust(p.x + cos(a) * 20, p.y + sin(a) * 20, 1);
      },
      floor: (g, e) => {
        const k = Math.min(1, e.t * 6, (e.dur - e.t) * 5);
        g.glow(p.x, p.y, R * 1.5, 0xff3a2a, 0.4 * k);
        g.ring(p.x, p.y, R, 1, 0xff6a4a, 0.4 * k);
      },
      over: (g, e) => {
        const k = Math.min(1, e.t * 6, (e.dur - e.t) * 5), a = e.t * 19;
        // two great blades and the red wake behind them
        for (let s = 0; s < 2; s++) {
          const b = a + s * PI;
          for (let q = 0; q < 5; q++) g.arc(p.x, p.y, R - 5 - q, 9 - q * 1.6, b - 0.42 * (q + 1), b - 0.42 * q, mix(0xffe0c0, 0xc81a1a, q / 4), 0.75 * k * (1 - q / 6));
          g.quad(p.x, p.y, b, 11, -3, R * k - 9, 6, 0x0c0a14);
          g.quad(p.x, p.y, b, 12, -2, R * k - 11, 4, 0xd8d0d4);
          g.quad(p.x, p.y, b, 12, 0.6, R * k - 11, 1.4, 0xffffff);
        }
      },
    });
  }

  private earthSplit(aim: number) {
    const p = this.p, run = this.run, ox = p.x, oy = p.y;
    run.fx.ring(ox, oy, 4, 26, 0.25, 0xffc08a, 3);
    this.shake(6);
    sfx.slam();
    for (let i = 0; i < 8; i++) {
      const d = 18 + i * 17, side = (i % 2 ? 1 : -1) * 4;
      const x = ox + cos(aim) * d - sin(aim) * side, y = oy + sin(aim) * d + cos(aim) * side;
      this.later(0.08 + i * 0.055, () => {
        const seed = rand(0, 100), big = 1 + i * 0.07;
        this.area(x, y, 17, 2.7, 130, { stun: 0.9 });
        run.fx.dust(x, y, 7);
        run.fx.shards(x, y, 5, 0x9a7058, 0x4a3428, 1);
        run.fx.light(x, y, 34, 0xff5a2a, 0.9, 0.25);
        this.shake(4);
        sfx.play('slam2', { vol: 0.5, rate: rand(0.8, 1.1), gate: 40 });
        this.add(1.1, {
          floor: (g, e) => {
            const f = Math.min(1, (e.dur - e.t) * 2);
            g.poly(gon(x, y + 1, 12 * big, 7, seed, 0.6), 0x120a0a, 0.7 * f, true);
            g.line(x - cos(aim) * 10, y - sin(aim) * 10, x + cos(aim) * 10, y + sin(aim) * 10, 0xff6a2a, f);
            g.glow(x, y, 18, 0xff4a1a, 0.4 * f);
          },
          over: (g, e) => {
            const up = e.t < 0.1 ? ease.outCubic(e.t / 0.1) : 1 - ease.inQuad(clamp((e.t - 0.6) / 0.5, 0, 1));
            for (let q = 0; q < 4; q++) {
              const h = hash2(seed * 10 + q, i), bx = x + (q - 1.5) * 5.5, by = y + 2 + (q % 2) * 2;
              const H = (12 + h * 13) * big * up, lean = (q - 1.5) * 3 + cos(aim) * 5;
              if (H < 1) continue;
              g.tri(bx - 4.5, by + 1, bx + 4.5, by + 1, bx + lean, by - H - 1.5, 0x0c0a14);
              g.tri(bx - 3.5, by, bx + 3.5, by, bx + lean, by - H, 0x7a5444);
              g.tri(bx, by, bx + 3.5, by, bx + lean, by - H, 0x4a3028);
              g.line(bx - 1, by - 1, bx + lean * 0.6, by - H * 0.6, 0xff8a4a, up);
            }
          },
        });
      });
    }
  }

  // ---------------- alchemist ----------------
  private flasks() {
    const p = this.p, run = this.run, [cx, cy] = this.crowd(150, 40);
    for (let i = 0; i < 3; i++) {
      const a = rand(0, TAU) + (i / 3) * TAU, R = i ? 26 : 0, sx = p.x, sy = p.y;
      const tx = cx + cos(a) * R, ty = cy + sin(a) * R, dur = 0.45 + i * 0.09;
      this.add(dur, {
        over: (g, e) => {
          const k = e.t / dur, x = sx + (tx - sx) * k, y = sy + (ty - sy) * k - sin(k * PI) * 42;
          g.quad(x, y, e.t * 13, -1.5, -5, 3, 4, 0xd8f0e8);
          g.disc(x, y, 4, 0x0c0a14);
          g.disc(x, y, 3.2, 0x7aff6a);
          g.disc(x - 1, y - 1, 1, 0xf0fff0);
          g.glow(x, y, 10, 0x5aff5a, 0.6);
        },
        end: () => {
          sfx.foley('shell_load', 0.8, 1.6);
          run.fx.shards(tx, ty, 8, 0xd8f0e8, 0x9ac8b8, 0.9);
          run.fx.sparks(tx, ty, 0, PI, 12, 130, 0x7aff6a, 0xf0ffd0, 0.35);
          run.fx.ring(tx, ty, 3, 26, 0.25, 0xb8ff8a, 2);
          this.pool(tx, ty);
        },
      });
    }
  }
  private pool(x: number, y: number) {
    const R = 25, seed = rand(0, 99);
    let tk = 0;
    this.add(5, {
      upd: (dt) => {
        tk -= dt;
        if (tk <= 0) {
          tk = this.tick * 2;
          this.area(x, y, R, 1.1 * tk, 0);
        }
        if (Math.random() < dt * 14) {
          const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R * 0.9;
          this.run.fx.spawn(PK.Mote, x + cos(a) * r, y + sin(a) * r * 0.8, 0, rand(-26, -12), rand(0.4, 0.8), 0x7aff6a, { c2: 0xf0ffb0 });
        }
      },
      floor: (g, e) => {
        const k = Math.min(1, e.t * 6, (e.dur - e.t) * 1.5), pts: number[] = [], in2: number[] = [];
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU, w = 0.86 + hash2(i, seed) * 0.22 + sin(e.t * 3 + i * 1.7) * 0.05;
          pts.push(x + cos(a) * R * w * k, y + sin(a) * R * w * k * 0.85);
          in2.push(x + cos(a) * R * w * k * 0.72, y + sin(a) * R * w * k * 0.6);
        }
        g.poly(pts, 0x2a8a3a, 0.55, true);
        g.poly(in2, 0x6aff5a, 0.35, true);
        // bubbles swell and pop
        for (let i = 0; i < 6; i++) {
          const ph = (e.t * 0.9 + hash2(i, seed + 3)) % 1, cyc = Math.floor(e.t * 0.9 + hash2(i, seed + 3));
          const a = hash2(i + cyc * 7, seed) * TAU, r = hash2(i, seed + cyc) * R * 0.7 * k;
          const bx = x + cos(a) * r, by = y + sin(a) * r * 0.8;
          if (ph < 0.85) g.disc(bx, by, ph * 3.2, 0xc8ff9a, 0.7);
          else g.ring(bx, by, 4, 1, 0xf0ffd0, 0.8);
        }
        g.glow(x, y, R * 1.5, 0x4aff4a, 0.3 * k);
      },
    });
  }

  private gild() {
    const p = this.p, run = this.run, x = p.x, y = p.y, R = 82;
    run.flash(this.puppet ? 0 : 0.25, 0xffe08a);
    sfx.play('levelup', { vol: 0.6, rate: 0.8 });
    this.add(0.5, {
      floor: (g, e) => {
        const k = ease.outCubic(e.t / e.dur), r = R * k, a = 1 - e.t / e.dur;
        g.ring(x, y, r, 4, 0xffe46a, a);
        g.ring(x, y, r * 0.85, 1, 0xffffff, a);
        starLines(g, x, y, r * 0.85, 7, 3, e.t * 2, 0xffd24a, a * 0.8);
        g.glow(x, y, r * 1.2, 0xffc83a, 0.5 * a);
      },
    });
    let paid = 0;
    for (const e of this.foes(x, y, R)) {
      this.later((Math.hypot(e.x - x, e.y - y) / R) * 0.2, () => {
        if (e.dead) return;
        this.hit(e, 1.6, 0, 0, { stun: 2.5 });
        if (!this.puppet && e.type !== 'dummy' && paid++ < 14) run.drop(e.x, e.y, 'gold', 1);
        sfx.coin();
        run.fx.sparks(e.x, e.y, 0, PI, 6, 110, 0xffd24a, 0xffffff, 0.3);
        const rot = rand(0, TAU);
        this.add(e.boss ? 1 : 2.5, {
          upd: (_dt, q) => {
            if (e.dead) q.t = q.dur;
          },
          over: (g, q) => {
            const f = Math.min(1, (q.dur - q.t) * 4), r = e.r + 2.5;
            g.poly(gon(e.x, e.y - e.z, r + 1, 8, rot), 0x5a3a08, 0.9 * f);
            g.poly(gon(e.x, e.y - e.z, r, 8, rot), 0xe8a82a, 0.95 * f);
            g.poly(gon(e.x - 1, e.y - e.z - 1, r * 0.72, 8, rot), 0xffd65a, 0.95 * f);
            // a sheen slides across the metal
            const s = ((q.t * 1.3) % 1) * 2 - 1;
            g.line(e.x + s * r - 2, e.y - e.z + r * 0.6, e.x + s * r + 2, e.y - e.z - r * 0.6, 0xffffff, 0.8 * f * (1 - Math.abs(s)));
            g.glow(e.x, e.y - e.z, r * 1.8, 0xffc23a, 0.3 * f);
          },
          end: () => run.fx.shards(e.x, e.y, 6, 0xffe08a, 0xb87a1a, 0.8),
        });
      });
    }
  }

  // ---------------- paladin ----------------
  private judgement() {
    const p = this.p, run = this.run, list = this.foes(p.x, p.y, 170);
    for (let i = 0; i < 6; i++) {
      const e = list.length ? list[Math.floor((i * list.length) / 6)] : null;
      const a = rand(0, TAU), o = e && list.length >= 6 ? 0 : e ? rand(0, 12) : rand(30, 80);
      const x = (e ? e.x : p.x) + cos(a) * o, y = (e ? e.y : p.y) + sin(a) * o;
      this.later(i * 0.08 + 0.001, () => {
        this.add(0.95, {
          floor: (g, q) => {
            const k = clamp(q.t / 0.35, 0, 1), f = 1 - clamp((q.t - 0.5) / 0.45, 0, 1);
            g.ring(x, y, 18, 1, 0xffe08a, k * f);
            g.ring(x, y, 18 * (1.8 - k * 0.8), 1, 0xffffff, (1 - k) * 0.8);
            starLines(g, x, y, 16, 4, 1, q.t * 3, 0xffe08a, k * f);
            g.line(x - 14, y, x + 14, y, 0xffffff, k * f * 0.8);
            g.line(x, y - 14, x, y + 14, 0xffffff, k * f * 0.8);
          },
          over: (g, q) => {
            if (q.t < 0.35) {
              g.line(x, y - 190, x, y, 0xffe8a0, q.t * 1.5);
              return;
            }
            const k = (q.t - 0.35) / 0.6, w = k < 0.12 ? k / 0.12 : 1 - ease.inQuad((k - 0.12) / 0.88);
            g.beam(x, y - 200, x, y, 20 * w, 0xffd878, 0.5);
            g.beam(x, y - 200, x, y, 11 * w, 0xfff4c8, 0.85);
            g.beam(x, y - 200, x, y, 5 * w, 0xffffff, 1);
            g.glowLine(x, y - 200, x, y, 24, 0xffd060, 0.8 * w);
            g.ellipse(x, y, 16 * w, 7 * w, 0xffffff, 0.7, true);
          },
        });
        this.later(0.35, () => {
          this.area(x, y, 19, 3, 60, { stun: 0.8 });
          run.fx.ring(x, y, 4, 28, 0.35, 0xfff0b0, 3);
          for (let q = 0; q < 14; q++) run.fx.spawn(PK.Mote, x + rand(-10, 10), y + rand(-5, 5), rand(-20, 20), rand(-90, -30), rand(0.4, 0.9), 0xffe08a, { c2: 0xffffff });
          run.fx.light(x, y, 60, 0xffd878, 1, 0.3);
          this.shake(3.5);
          sfx.play('hit_h1', { vol: 0.6, rate: 1.3, gate: 40 });
          sfx.foley('parry_perfect', 0.25, 1.2);
        });
      });
    }
  }

  private sanctuary() {
    const p = this.p, run = this.run, x = p.x, y = p.y, R = 52;
    let tk = 0;
    sfx.heal();
    this.shake(3);
    run.fx.ring(x, y, 6, R + 12, 0.45, 0xffffff, 3);
    this.add(6, {
      upd: (dt) => {
        const inside = Math.hypot(p.x - x, p.y - y) < R;
        this.warded = inside && !this.puppet;
        if (inside) this.heal(4 * dt);
        tk -= dt;
        if (tk <= 0) {
          tk = this.tick * 2;
          this.area(x, y, R, 0.9 * tk, 40);
        }
        if (Math.random() < dt * 26) {
          const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R;
          run.fx.spawn(PK.Mote, x + cos(a) * r, y + sin(a) * r, 0, rand(-40, -18), rand(0.5, 1), 0xffe08a, { c2: 0xffffff });
        }
      },
      floor: (g, e) => {
        const k = Math.min(1, e.t * 4, (e.dur - e.t) * 2), r = R * ease.outCubic(k);
        g.disc(x, y, r, 0xffe8a0, 0.13, true);
        g.ring(x, y, r, 2, 0xfff0c0, 0.9 * k);
        g.ring(x, y, r - 5, 1, 0xffd878, 0.7 * k);
        g.ring(x, y, r * 0.45, 1, 0xffd878, 0.7 * k);
        starLines(g, x, y, r - 5, 8, 3, e.t * 0.35, 0xffe08a, 0.55 * k);
        for (let i = 0; i < 8; i++) {
          const a = -e.t * 0.5 + (i / 8) * TAU, qx = x + cos(a) * (r - 2.5), qy = y + sin(a) * (r - 2.5);
          g.rect(qx - 1, qy - 1, 2, 2, 0xffffff, k);
        }
        g.glow(x, y, r * 1.2, 0xffd060, 0.22 * k);
      },
      over: (g, e) => {
        // four swords of light keep the corners
        const k = Math.min(1, e.t * 4, (e.dur - e.t) * 2);
        for (let i = 0; i < 4; i++) {
          const a = PI / 4 + (i / 4) * TAU, sx = x + cos(a) * R, sy = y + sin(a) * R, d = (1 - k) * 60 - sin(e.t * 2 + i) * 1.5;
          g.tri(sx - 2.5, sy - 15 - d, sx + 2.5, sy - 15 - d, sx, sy + 2 - d, 0xfff8dc, k);
          g.rect(sx - 5, sy - 17 - d, 10, 2, 0xffd060, k);
          g.rect(sx - 1, sy - 22 - d, 2, 5, 0xffd060, k);
          g.glow(sx, sy - 9 - d, 14, 0xffe08a, 0.6 * k);
        }
      },
      end: () => {
        this.warded = false;
        run.fx.ring(x, y, R, R + 14, 0.3, 0xfff0c0, 2);
      },
    });
  }

  // ---------------- storm ----------------
  private thunder() {
    const p = this.p, run = this.run;
    for (let i = 0; i < 7; i++)
      this.later(0.12 + i * 0.13, () => {
        const list = this.foes(p.x, p.y, 175);
        const e = list.length ? list[Math.floor(Math.random() * Math.min(list.length, 14))] : null;
        const a = rand(0, TAU), x = e ? e.x : p.x + cos(a) * rand(30, 90), y = e ? e.y : p.y + sin(a) * rand(30, 90);
        const top = x + rand(-40, 40);
        this.add(0.26, {
          over: (g, q) => {
            const k = 1 - q.t / q.dur;
            // it flickers: gone for a frame, then back
            if (q.t > 0.07 && q.t < 0.11) return;
            boltLine(g, top, y - 210, x, y, 11, 0x6ac8ff, k);
            boltLine(g, top + 6, y - 210, x, y, 15, 0x3a8aff, k * 0.6, false);
            g.ellipse(x, y, 17 * k, 7 * k, 0xffffff, 0.8, true);
            g.glow(x, y, 42, 0x6ac8ff, k);
          },
        });
        this.area(x, y, 22, 3.1, 110, { stun: 0.5 });
        run.fx.ring(x, y, 3, 30, 0.28, 0xbfe8ff, 2);
        run.fx.sparks(x, y, 0, PI, 16, 260, 0x6ac8ff, 0xffffff, 0.3);
        this.scar(x, y, 13, 0x4aa8ff);
        this.shake(5);
        if (!this.puppet) run.flash(0.16, 0xd8f0ff);
        sfx.foley('rail', 0.5, rand(1.1, 1.4));
        sfx.play('slam', { vol: 0.5, rate: 1.3, gate: 40 });
      });
  }

  private stormform() {
    const p = this.p, run = this.run;
    let tk = 0;
    this.buff(5, 0.25, 0);
    run.fx.ring(p.x, p.y, 4, 60, 0.35, 0xbfe8ff, 3);
    this.bolt(p.x + 20, p.y - 200, p.x, p.y, 12, 0.3);
    this.shake(6);
    sfx.foley('rail', 0.7, 0.9);
    this.add(5, {
      upd: (dt) => {
        tk -= dt;
        if (tk <= 0) {
          tk = this.run.coop ? 0.4 : 0.28;
          for (const e of this.foes(p.x, p.y, 82).slice(0, 3)) {
            this.bolt(p.x, p.y - 2, e.x, e.y, 6, 0.14);
            this.hit(e, 3.2 * tk, 0, 0);
          }
        }
      },
      floor: (g, e) => {
        const k = Math.min(1, (e.dur - e.t) * 3);
        g.ring(p.x, p.y + 2, 82, 1, 0x3a8ac8, 0.3 * k);
        g.glow(p.x, p.y, 46, 0x4aa8ff, (0.35 + rand(0, 0.15)) * k);
      },
      over: (g, e) => {
        const k = Math.min(1, (e.dur - e.t) * 3);
        // three drums of lightning circle behind the back, sparks crawl over the body
        for (let i = 0; i < 6; i++) {
          const a = e.t * 2.6 + (i / 6) * TAU, x = p.x + cos(a) * 18, y = p.y - 4 + sin(a) * 9;
          g.disc(x, y, 2.6, 0x12304a, k);
          g.ring(x, y, 2.4, 1, 0x9adcff, k);
          if (Math.random() < 0.2) {
            const b = e.t * 2.6 + ((i + 1) / 6) * TAU;
            boltLine(g, x, y, p.x + cos(b) * 18, p.y - 4 + sin(b) * 9, 3, 0x6ac8ff, 0.9 * k, false);
          }
        }
        if (Math.random() < 0.5) {
          const a = rand(0, TAU), b = a + rand(1, 2.5);
          boltLine(g, p.x + cos(a) * 8, p.y + sin(a) * 8, p.x + cos(b) * 11, p.y + sin(b) * 11, 3, 0xbfe8ff, k, false);
        }
      },
    });
  }

  // ---------------- necromancer ----------------
  private raise() {
    const p = this.p, run = this.run, x = p.x, y = p.y;
    const n = 3 + Math.floor((this.puppet ? 4 : this.souls) / 4);
    sfx.play('boss', { vol: 0.35, rate: 1.5 });
    this.shake(3);
    this.add(1.1, {
      floor: (g, e) => {
        const k = Math.min(1, e.t * 5, (e.dur - e.t) * 3), R = 38;
        g.disc(x, y, R * k, 0x0a1a14, 0.5, true);
        g.ring(x, y, R * k, 2, 0x5affa8, k);
        g.ring(x, y, R * k * 0.8, 1, 0x2a9a6a, k);
        starLines(g, x, y, R * k * 0.8, 5, 2, -PI / 2 + e.t, 0x5affa8, 0.9 * k);
        g.glow(x, y, R * 1.4, 0x2aff8a, 0.45 * k);
      },
    });
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU - PI / 2;
      const s = { x: x + cos(a0) * 30, y: y + sin(a0) * 30, face: a0, cd: rand(0.1, 0.4), swing: 1, hop: rand(0, 6) };
      this.later(0.15 + i * 0.07, () => {
        run.fx.dust(s.x, s.y + 3, 6);
        run.fx.ring(s.x, s.y, 2, 14, 0.3, 0x5affa8, 2);
        this.add(12, {
          upd: (dt, e) => {
            if (e.t < 0.35) return;
            s.cd -= dt;
            s.swing += dt * 4;
            const t = this.foes(p.x, p.y, 150).sort((u, v) => Math.hypot(u.x - s.x, u.y - s.y) - Math.hypot(v.x - s.x, v.y - s.y))[i % 2 ? 1 : 0] ?? this.foes(p.x, p.y, 150)[0];
            const gx = t ? t.x : p.x + cos(a0 + e.t * 0.6) * 24, gy = t ? t.y : p.y + sin(a0 + e.t * 0.6) * 24;
            const dx = gx - s.x, dy = gy - s.y, d = Math.hypot(dx, dy) || 1, stop = t ? t.r + 8 : 3;
            if (d > stop) {
              s.x += (dx / d) * 105 * dt;
              s.y += (dy / d) * 105 * dt;
              s.hop += dt * 11;
            }
            if (t) s.face = Math.atan2(dy, dx);
            else if (d > stop) s.face = Math.atan2(dy, dx);
            if (t && d <= stop + 3 && s.cd <= 0) {
              s.cd = 0.6;
              s.swing = 0;
              this.hit(t, 1.1, cos(s.face) * 70, sin(s.face) * 70);
              run.fx.crescent(s.x, s.y, 13, s.face - 1.1, s.face + 1.1, 3, 0x9affc8, 0.14);
              sfx.slashHit();
            }
            if (Math.random() < dt * 5) run.fx.spawn(PK.Mote, s.x, s.y, rand(-6, 6), rand(-24, -10), 0.5, 0x5affa8, { c2: 0xd8ffe8 });
          },
          over: (g, e) => {
            // a cube of old bone around a green ember, climbing out of the floor
            const up = ease.outCubic(clamp(e.t / 0.35, 0, 1)), f = Math.min(1, (e.dur - e.t) * 3);
            const bx = s.x, by = s.y - Math.abs(sin(s.hop)) * 2.5 + (1 - up) * 9, tilt = sin(s.hop) * 0.14, h = 8 * up;
            g.ellipse(s.x, s.y + 6, 5, 1.8, 0, 0.35 * f, true);
            g.quad(bx, by, tilt, -5, -5, 10, h + 2, 0x0c0a14, f);
            g.quad(bx, by, tilt, -4, -4, 8, h, 0xd8d4c0, f);
            g.quad(bx, by, tilt, 1, -4, 3, h, 0xa8a48e, f);
            if (up > 0.7) {
              g.quad(bx, by, tilt + PI / 4, -1.7, -1.7, 3.4, 3.4, 0x0f2a1c, f);
              g.quad(bx, by, tilt + PI / 4, -1, -1, 2, 2, 0x8affc0, f);
            }
            g.glow(bx, by, 10, 0x3aff9a, 0.45 * f);
            const sw = s.swing < 1 ? -1.4 + ease.outCubic(s.swing) * 2.8 : -0.5;
            g.quad(bx, by + 1, s.face + sw, 4, -1.6, 10, 3.2, 0x0c0a14, f);
            g.quad(bx, by + 1, s.face + sw, 5, -0.8, 8, 1.6, 0xf0ecd8, f);
          },
          end: () => {
            run.fx.shards(s.x, s.y, 7, 0xe0dcc8, 0x8a8674, 0.8);
            run.fx.light(s.x, s.y, 24, 0x5affa8, 0.7, 0.2);
          },
        });
      });
    }
  }

  private soulStorm() {
    const p = this.p, run = this.run;
    const n = 5 + (this.puppet ? 5 : this.souls);
    this.souls = 0;
    run.fx.ring(p.x, p.y, 4, 46, 0.4, 0x5affa8, 3);
    sfx.play('charge', { vol: 0.6, rate: 1.5 });
    this.shake(3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.15, 0.15), s = { x: p.x, y: p.y, vx: cos(a) * 190, vy: sin(a) * 190 };
      const trail: number[] = [];
      let tgt: Enemy | null = null;
      this.add(3, {
        upd: (dt, e) => {
          if (e.t < 0.28) {
            // swirl out first
            const w = 5 * dt, c = cos(w), q = sin(w), vx = s.vx * c - s.vy * q;
            s.vy = s.vx * q + s.vy * c;
            s.vx = vx;
          } else {
            if (!tgt || tgt.dead) {
              const l = this.foes(s.x, s.y, 210);
              tgt = l.length ? l[i % Math.min(l.length, 5)] : null;
            }
            const gx = tgt ? tgt.x : p.x, gy = tgt ? tgt.y : p.y - 20, dx = gx - s.x, dy = gy - s.y, d = Math.hypot(dx, dy) || 1;
            s.vx += ((dx / d) * 260 - s.vx) * Math.min(1, dt * 6);
            s.vy += ((dy / d) * 260 - s.vy) * Math.min(1, dt * 6);
            if (tgt && d < tgt.r + 5) e.t = e.dur;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          trail.push(s.x, s.y);
          if (trail.length > 32) trail.splice(0, 2);
        },
        over: (g, e) => {
          for (let q = 2; q < trail.length; q += 2) {
            const k = q / trail.length;
            g.beam(trail[q - 2], trail[q - 1], trail[q], trail[q + 1], k * 3.4, mix(0x0a4a30, 0x5affa8, k), k * 0.7);
          }
          const w = sin(e.t * 26) * 0.6;
          g.disc(s.x, s.y, 3.6 + w, 0x5affa8, 0.8);
          g.disc(s.x, s.y, 2, 0xf0fff8);
          g.glow(s.x, s.y, 13, 0x3aff9a, 0.75);
        },
        end: () => {
          if (tgt && !tgt.dead) this.area(s.x, s.y, 15, 2, 70);
          run.fx.ring(s.x, s.y, 2, 18, 0.25, 0x9affc8, 2);
          run.fx.sparks(s.x, s.y, 0, PI, 8, 150, 0x5affa8, 0xffffff, 0.3);
          run.fx.light(s.x, s.y, 34, 0x3aff9a, 0.9, 0.18);
          this.shake(1.5);
          sfx.play('kill1', { vol: 0.5, rate: 1.3, gate: 50 });
        },
      });
    }
  }

  // ---------------- dragoon ----------------
  private breath() {
    const p = this.p, run = this.run, L = 98, W = 0.46;
    let tk = 0, acc = 0, snd = 0;
    this.add(1.5, {
      upd: (dt) => {
        const a = p.swordAim;
        acc += dt * 190;
        while (acc > 1) {
          acc--;
          const b = a + rand(-W, W) * 0.85, v = rand(150, 300);
          run.fx.spawn(PK.Ember, p.x + cos(a) * 9, p.y + sin(a) * 9, cos(b) * v, sin(b) * v, rand(0.3, 0.5), 0xffe080, { c2: 0xff3a10, drag: 1.6 });
        }
        if (Math.random() < dt * 20) run.fx.smoke(p.x + cos(a) * L * 0.8, p.y + sin(a) * L * 0.8, 1, 0x3a2a2a, 4, 0.7);
        snd -= dt;
        if (snd <= 0) {
          snd = 0.25;
          sfx.foley('vent', 0.7, 0.7);
        }
        tk -= dt;
        if (tk <= 0) {
          tk = this.run.coop ? 0.3 : 0.15;
          for (const e of this.foes(p.x, p.y, L)) {
            if (Math.abs(angDiff(a, Math.atan2(e.y - p.y, e.x - p.x))) > W + 0.15) continue;
            this.hit(e, 6 * tk, cos(a) * 45, sin(a) * 45);
          }
          this.shake(2);
        }
      },
      over: (g, e) => {
        const a = p.swordAim, k = Math.min(1, e.t * 7, (e.dur - e.t) * 6);
        // tongues of flame, hottest at the mouth
        const layers: [number, number, number][] = [[1, 0xd83a10, 0.34], [0.82, 0xff7a1a, 0.42], [0.6, 0xffc040, 0.5], [0.36, 0xfff4c0, 0.75]];
        for (const [f, c, al] of layers) {
          const pts = [p.x + cos(a) * 8, p.y + sin(a) * 8];
          for (let i = 0; i <= 8; i++) {
            const u = i / 8 - 0.5, b = a + u * 2 * W * (0.6 + f * 0.4);
            const r = L * f * k * (0.82 + 0.2 * sin(e.t * 38 + i * 2.1) + (i % 2 ? 0.1 : -0.06)) * (1 - Math.abs(u) * 0.35);
            pts.push(p.x + cos(b) * r, p.y + sin(b) * r);
          }
          g.poly(pts, c, al, true);
        }
        g.glowLine(p.x, p.y, p.x + cos(a) * L * 0.8, p.y + sin(a) * L * 0.8, 40, 0xff6a1a, 0.6 * k);
      },
    });
  }

  private dive() {
    const p = this.p, run = this.run, sx = p.x, sy = p.y, [tx, ty] = this.crowd(165, 50), T = 0.75;
    run.fx.dust(sx, sy + 4, 16);
    run.fx.ring(sx, sy, 4, 26, 0.3, 0xffe080, 2);
    sfx.dash();
    const wings = (g: Gfx, x: number, y: number, k: number, flap: number) => {
      for (let s = -1; s <= 1; s += 2) {
        const up = 16 + flap * 10;
        for (const [m, c, al] of [[1, 0xff5a1a, 0.55], [0.7, 0xffc050, 0.7]] as const) {
          g.tri(x + s * 4, y, x + s * 34 * k * m, y - up * k * m, x + s * 26 * k * m, y + 6 * m, c, al, true);
          g.tri(x + s * 4, y, x + s * 26 * k * m, y + 6 * m, x + s * 12 * k * m, y + 12 * m, c, al, true);
        }
        g.line(x + s * 4, y, x + s * 34 * k, y - up * k, 0xffffff, 0.8);
        g.glow(x + s * 18, y, 22, 0xff6a1a, 0.5 * k);
      }
    };
    this.add(T, {
      upd: (_dt, e) => {
        const k = e.t / T, m = ease.inQuad(clamp(k / 0.85, 0, 1));
        if (!this.puppet) {
          p.x = sx + (tx - sx) * m;
          p.y = sy + (ty - sy) * m;
          p.vx = p.vy = 0;
          p.inv = Math.max(p.inv, 0.3);
        }
        p.lift = k < 0.8 ? ease.outCubic(k / 0.8) * 62 : 62 * (1 - ease.inQuad((k - 0.8) / 0.2));
        if (Math.random() < 0.6) run.fx.spawn(PK.Ember, p.x + rand(-5, 5), p.y - p.lift, rand(-14, 14), rand(10, 50), 0.4, 0xffc050, { c2: 0xff3a10 });
      },
      floor: (g, e) => {
        const k = e.t / T;
        g.disc(tx, ty, 56 * k, 0xff4a1a, 0.18, true);
        g.ring(tx, ty, 56, 1, 0xffb060, 0.8);
        g.ring(tx, ty, 56 * (1.6 - 0.6 * k), 1, 0xffffff, k * 0.6);
      },
      over: (g, e) => wings(g, p.x, p.y - p.lift - 1, Math.min(1, e.t * 6), sin(e.t * 16)),
      end: () => {
        p.lift = 0;
        const x = this.puppet ? tx : p.x, y = this.puppet ? ty : p.y;
        if (!this.puppet) {
          p.inv = Math.max(p.inv, 0.5);
          run.hitstop(0.09);
          run.flash(0.3, 0xffd8a0);
        }
        this.boom(x, y, 56, 0xff6a1a, 0xffe080, 1.4);
        this.fireRing(x, y, 60);
        run.fx.shards(x, y, 18, 0x8a6a50, 0x3a2a24, 1.5);
        sfx.slam();
        this.shake(10);
        this.area(x, y, 56, 4.6, 260, { stun: 1 });
        let tk = 0.3;
        this.add(3, {
          upd: (dt, e) => {
            tk -= dt;
            if (tk <= 0) {
              tk = this.tick * 2;
              this.area(x, y, 42, 1.1 * tk, 0);
            }
            if (Math.random() < dt * 60 * Math.min(1, e.dur - e.t)) {
              const a = rand(0, TAU), r = Math.sqrt(Math.random()) * 42;
              run.fx.spawn(PK.Ember, x + cos(a) * r, y + sin(a) * r * 0.85, rand(-5, 5), rand(-55, -25), rand(0.3, 0.6), 0xffc050, { c2: 0xff3a10 });
            }
          },
          floor: (g, e) => {
            const f = Math.min(1, e.dur - e.t);
            g.ellipse(x, y, 42, 36, 0x3a0e06, 0.5 * f, true);
            for (let i = 0; i < 14; i++) {
              const a = hash2(i, 5) * TAU, r = Math.sqrt(hash2(5, i)) * 38, fx2 = x + cos(a) * r, fy = y + sin(a) * r * 0.85;
              const h = (6 + hash2(i, 9) * 7) * (0.75 + 0.35 * sin(e.t * 17 + i * 2)) * f;
              g.tri(fx2 - 3.4, fy, fx2 + 3.4, fy, fx2 + sin(e.t * 9 + i) * 2, fy - h, 0xff6a1a, 0.85, true);
              g.tri(fx2 - 1.7, fy, fx2 + 1.7, fy, fx2 + sin(e.t * 9 + i), fy - h * 0.6, 0xffe080, 0.9, true);
            }
            g.glow(x, y, 58, 0xff5a1a, 0.4 * f);
          },
        });
      },
    });
  }

  // ---------------- chronomancer ----------------
  /** a clock face laid on the floor */
  private clock(g: Gfx, x: number, y: number, r: number, k: number, h0: number, h1: number) {
    g.ring(x, y, r, 2, 0xfff0b8, 0.9 * k);
    g.ring(x, y, r * 0.86, 1, 0x7ae8e0, 0.7 * k);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, L = i % 3 ? 0.06 : 0.14;
      g.line(x + cos(a) * r * (0.84 - L), y + sin(a) * r * (0.84 - L), x + cos(a) * r * 0.84, y + sin(a) * r * 0.84, 0xfff0b8, k);
    }
    g.beam(x, y, x + cos(h0) * r * 0.72, y + sin(h0) * r * 0.72, 1.5, 0xffffff, 0.9 * k);
    g.beam(x, y, x + cos(h1) * r * 0.46, y + sin(h1) * r * 0.46, 2.2, 0x7ae8e0, 0.9 * k);
    g.disc(x, y, 2.4, 0xffffff, k);
  }

  private stopTime() {
    const p = this.p, run = this.run, x = p.x, y = p.y, D = 3;
    sfx.foley('bolt_up', 1, 0.6);
    sfx.play('charge', { vol: 0.6, rate: 0.5 });
    if (!this.puppet) {
      run.flash(0.4, 0xd8fff8);
      run.timeStop = Math.max(run.timeStop, D);
    }
    const held = this.foes(x, y, 240);
    for (const e of held) this.hit(e, 0.4, 0, 0, { stun: run.coop ? D : 0.6 });
    this.add(D, {
      floor: (g, e) => {
        const k = Math.min(1, e.t * 5, (e.dur - e.t) * 5);
        this.clock(g, x, y, 66 * ease.outCubic(k), k, -PI / 2, -PI / 2 + 0.9);
        const w = e.t * 520;
        if (w < 300) g.ring(x, y, w, 3, 0xd8fff8, 1 - w / 300);
      },
      over: (g, e) => {
        if (!this.puppet) run.g.mono = Math.max(run.g.mono, Math.min(0.75, (e.dur - e.t) * 3));
        const k = Math.min(1, e.t * 6, (e.dur - e.t) * 6);
        // a still hand hangs over everyone caught
        for (const v of held) {
          if (v.dead) continue;
          const vy = v.y - v.z - v.r - 6;
          g.ring(v.x, vy, 3.5, 1, 0x7ae8e0, 0.9 * k);
          g.line(v.x, vy, v.x, vy - 2, 0xffffff, k);
          g.line(v.x, vy, v.x + 1.6, vy, 0xffffff, k);
        }
        g.glow(p.x, p.y, 30, 0x7ae8e0, 0.4 * k);
      },
      upd: (dt, e) => {
        // the ticking, faster toward the end
        if (Math.floor(e.t * 2) !== Math.floor((e.t - dt) * 2)) sfx.click(0.8 + (e.t / e.dur) * 0.6);
      },
      end: () => {
        run.fx.ring(x, y, 10, 200, 0.4, 0xfff0b8, 3);
        if (!this.puppet) run.flash(0.35, 0xfff0b8);
        this.shake(7);
        sfx.slam();
        for (const e of held) {
          if (e.dead) continue;
          run.fx.sparks(e.x, e.y, 0, PI, 8, 200, 0x7ae8e0, 0xffffff, 0.3);
          run.fx.ring(e.x, e.y, 2, 20, 0.25, 0xfff0b8, 2);
          this.hit(e, 2.4, 0, 0, { crit: true });
        }
      },
    });
  }

  private rewind() {
    const p = this.p, run = this.run;
    const path = this.hist.slice();
    if (path.length < 2) path.unshift({ x: p.x - cos(p.swordAim) * 60, y: p.y - sin(p.swordAim) * 60, hp: p.hp });
    path.push({ x: p.x, y: p.y, hp: p.hp });
    const past = path[0], n = path.length - 1, T = 0.45;
    let last = n + 1;
    sfx.play('charge', { vol: 0.6, rate: 1.9 });
    this.hist = [];
    this.add(T, {
      upd: (_dt, e) => {
        const u = Math.max(0, 1 - e.t / T) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i;
        const x = path[i].x + (path[i + 1].x - path[i].x) * f, y = path[i].y + (path[i + 1].y - path[i].y) * f;
        if (!this.puppet) {
          p.x = x;
          p.y = y;
          p.vx = p.vy = 0;
          p.inv = Math.max(p.inv, 0.3);
          run.g.mono = Math.max(run.g.mono, 0.45);
        }
        if (Math.random() < 0.6) p.ghosts.push({ x, y, ang: -e.t * 14, life: 0.18, c: 0x7ae8e0 });
        const j = Math.floor(u / 4);
        if (j !== last) {
          last = j;
          const bx = x, by = y;
          this.later(0.12, () => {
            this.area(bx, by, 24, 1.4, 120);
            run.fx.ring(bx, by, 3, 24, 0.3, 0x7ae8e0, 2);
            run.fx.sparks(bx, by, 0, PI, 7, 150, 0xfff0b8, 0xffffff, 0.3);
            run.fx.light(bx, by, 36, 0x7ae8e0, 0.8, 0.2);
            sfx.bulletHit();
          });
        }
      },
      over: (g, e) => {
        for (let i = 1; i < path.length; i++) {
          if (Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y) < 1) continue;
          g.glowLine(path[i - 1].x, path[i - 1].y, path[i].x, path[i].y, 5, 0x7ae8e0, 0.6);
          if (i % 3 === 0) g.ring(path[i].x, path[i].y, 4, 1, 0xfff0b8, 0.7);
        }
        g.quad(past.x, past.y, 0, -5, -5, 10, 10, 0x7ae8e0, 0.3 + 0.3 * sin(e.t * 40), 1, true);
      },
      floor: (g, e) => this.clock(g, p.x, p.y + 2, 24, 1, -e.t * 34, -e.t * 12),
      end: () => {
        const x = this.puppet ? past.x : p.x, y = this.puppet ? past.y : p.y;
        const gain = Math.round(past.hp - p.hp);
        if (!this.puppet && gain > 0) {
          this.heal(gain);
          run.fx.pop(x, y - 14, '+' + gain, '#6aff9a', 1.3);
        }
        run.fx.ring(x, y, 4, 46, 0.4, 0xfff0b8, 3);
        run.fx.flare(x, y, 12, 0xd8fff8, 0.1);
        this.area(x, y, 44, 2.4, 220);
        this.shake(5);
        sfx.foley('break_shut', 0.9, 1.1);
      },
    });
  }

  // ---------------- blood ----------------
  private spears(aim: number) {
    const p = this.p, run = this.run, ox = p.x, oy = p.y;
    for (let row = 0; row < 4; row++) {
      const n = 3 + row * 2;
      for (let i = 0; i < n; i++) {
        const a = aim + (i / (n - 1) - 0.5) * 1.35, d = 26 + row * 23;
        const x = ox + cos(a) * d, y = oy + sin(a) * d;
        this.later(0.05 + row * 0.1 + Math.abs(i - (n - 1) / 2) * 0.02, () => {
          this.area(x, y, 11, 2.3, 20, { stun: 1 });
          run.fx.sparks(x, y, -PI / 2, 0.7, 5, 150, 0xff2a4a, 0xffb0b8, 0.3);
          const H = rand(24, 34), lean = cos(a) * 8 + rand(-2, 2);
          this.add(0.9, {
            floor: (g, e) => {
              const f = Math.min(1, (e.dur - e.t) * 3);
              g.ellipse(x, y + 1, 8, 4, 0x4a0010, 0.7 * f, true);
              g.ellipse(x, y + 1, 4.5, 2.2, 0xc8102a, 0.6 * f, true);
            },
            over: (g, e) => {
              const up = e.t < 0.07 ? e.t / 0.07 : 1, f = Math.min(1, (e.dur - e.t) * 4), h = H * up;
              const tx = x + lean * up, ty = y - h;
              g.tri(x - 3.6, y + 2, x + 3.6, y + 2, tx, ty - 2, 0x1a0208, f);
              g.tri(x - 2.6, y + 1, x + 2.6, y + 1, tx, ty, 0xc8102a, f);
              g.tri(x - 2.6, y + 1, x - 0.4, y + 1, tx, ty, 0xff6a7a, f);
              // barbs
              for (const u of [0.45, 0.68]) {
                const bx = x + lean * u * up, by = y - h * u;
                g.line(bx, by, bx - 4, by + 4, 0xff2a4a, f);
                g.line(bx, by, bx + 4, by + 4, 0x8a0a1a, f);
              }
              g.glowLine(x, y, tx, ty, 6, 0xff1a3a, 0.55 * f);
            },
          });
        });
      }
      this.later(0.05 + row * 0.1, () => {
        this.shake(3.5);
        sfx.play('hit_h2', { vol: 0.6, rate: 0.9 + row * 0.1, gate: 30 });
        sfx.swing('spear');
      });
    }
  }

  private bloodMoon() {
    const p = this.p, run = this.run, D = 6;
    let tk = 0.7;
    sfx.play('boss', { vol: 0.55, rate: 0.9 });
    this.shake(5);
    if (!this.puppet) run.flash(0.35, 0xff2a3a);
    this.add(D, {
      upd: (dt) => {
        if (!this.puppet) this.drain = Math.min(12, this.drain + dt * 6);
        tk -= dt;
        if (tk > 0) return;
        tk = 0.6;
        sfx.play('hit2', { vol: 0.4, rate: 0.6, gate: 60 });
        for (const e of this.foes(p.x, p.y, 230).slice(0, 26)) {
          this.hit(e, 1.15, 0, 0);
          const x = e.x, y = e.y, bend = rand(-26, 26);
          // a thread of blood is drawn out of each and flows home
          this.add(rand(0.35, 0.55), {
            over: (g, q) => {
              const k = ease.inQuad(q.t / q.dur);
              for (let i = 0; i < 6; i++) {
                const u = clamp(k * 1.25 - i * 0.05, 0, 1), dx = p.x - x, dy = p.y - y, L = Math.hypot(dx, dy) || 1;
                const o = sin(u * PI) * bend, qx = x + dx * u - (dy / L) * o, qy = y + dy * u + (dx / L) * o;
                g.disc(qx, qy, 2.2 - i * 0.28, i ? 0xc8102a : 0xff8a9a);
                if (!i) g.glow(qx, qy, 8, 0xff1a3a, 0.7);
              }
            },
          });
        }
      },
      floor: (g, e) => {
        const k = Math.min(1, e.t * 2, (e.dur - e.t) * 2);
        g.rectBlend(-g.ox, -g.oy, g.w, g.h, 0x5a0010, 0.32 * k);
        g.ring(p.x, p.y + 3, 16 + sin(e.t * 5) * 2, 1, 0xff4a5a, 0.8 * k, 0.7);
        starLines(g, p.x, p.y + 3, 16, 5, 2, e.t, 0xff2a4a, 0.5 * k);
      },
      over: (g, e) => {
        const k = Math.min(1, e.t * 1.6, (e.dur - e.t) * 2), ek = ease.outCubic(k);
        const mx = -g.ox + g.w * 0.31, my = -g.oy + 46 - (1 - ek) * 80;
        g.glow(mx, my, 90, 0xff1a2a, 0.55 * k);
        g.disc(mx, my, 25, 0x3a0008, k);
        g.disc(mx, my, 23.5, 0xd81a30, k);
        g.disc(mx - 4, my - 4, 18, 0xf03a48, 0.8 * k);
        g.disc(mx + 8, my + 5, 4.5, 0xa80e22, k);
        g.disc(mx - 7, my + 8, 3, 0xa80e22, k);
        g.disc(mx - 3, my - 9, 3.6, 0xb81428, k);
        // it drips
        for (let i = 0; i < 4; i++) {
          const ph = (e.t * 0.7 + i * 0.27) % 1, dx = mx - 15 + i * 10;
          g.rect(dx, my + 20 + ph * ph * 70, 1.4, 4, 0xff2a3a, (1 - ph) * k);
        }
        // crimson crown over the head
        const hy = p.y - 15 + sin(e.t * 4);
        for (let i = -1; i <= 1; i++) g.tri(p.x + i * 4 - 2, hy, p.x + i * 4 + 2, hy, p.x + i * 4.5, hy - (i ? 5 : 7), 0xff3a50, k);
      },
    });
  }

  // ---------------- star ----------------
  private blackHole() {
    const run = this.run, [x, y] = this.crowd(150, 60), D = 2.6, R = 92;
    let tk = 0;
    sfx.play('charge', { vol: 0.8, rate: 0.4 });
    this.add(D, {
      upd: (dt, e) => {
        this.sweepShots(x, y, 20);
        tk -= dt;
        if (tk <= 0) {
          tk = this.run.coop ? 0.35 : 0.16;
          for (const v of this.foes(x, y, R)) {
            const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy) || 1;
            // enough shove to close most of the gap each tick, more sideways the closer it gets
            const f = Math.min(d, 70 * tk + 6) * 8;
            this.hit(v, 1.5 * tk, (dx / d) * f - (dy / d) * f * 0.45, (dy / d) * f + (dx / d) * f * 0.45);
          }
        }
        for (let i = 0; i < 2; i++) {
          if (Math.random() > dt * 60) continue;
          const a = rand(0, TAU), r = rand(50, R), v = r * 2.2;
          run.fx.spawn(PK.Star, x + cos(a) * r, y + sin(a) * r, -cos(a) * v - sin(a) * v * 0.8, -sin(a) * v + cos(a) * v * 0.8, 0.45, i ? 0x9af6ff : 0xc8a8ff, { s: rand(1, 2.4), drag: 0.5 });
        }
        if (e.t > D - 0.35) this.shake(4);
      },
      floor: (g, e) => {
        const k = Math.min(1, e.t * 3);
        for (let i = 0; i < 4; i++) {
          // rings fall inward
          const u = (e.t * 0.9 + i / 4) % 1;
          g.ring(x, y, R * (1 - u), 1, mix(0x3a2a8a, 0xb8a8ff, u), 0.55 * u * k);
        }
        g.disc(x, y, 44, 0x05030f, 0.45 * k, true);
        // light only around the rim, so the hole itself stays black
        for (let i = 0; i < 8; i++) g.glow(x + cos((i / 8) * TAU) * 58, y + sin((i / 8) * TAU) * 58, 40, 0x5a3aff, 0.3 * k);
      },
      over: (g, e) => {
        const left = e.dur - e.t, k = Math.min(1, ease.outBack(clamp(e.t * 3, 0, 1))) * (left < 0.2 ? left / 0.2 : 1), r = 15 * k;
        // the back half of the disk, the hole, then the front half
        const disk = (front: boolean) => {
          for (let i = 0; i < 26; i++) {
            const a = (i / 26) * TAU + e.t * 7, s = sin(a);
            if (s > 0 !== front) continue;
            for (const [m, c] of [[2.3, 0x7a5aff], [1.85, 0xc8a8ff], [1.45, 0xfff0ff]] as const) {
              const qx = x + cos(a) * r * m, qy = y + s * r * m * 0.34;
              const b = a + 0.26;
              g.line(qx, qy, x + cos(b) * r * m, y + sin(b) * r * m * 0.34, c, 0.9);
            }
          }
        };
        disk(false);
        g.ring(x, y, r + 1.5, 2, 0xffffff, 0.95);
        g.disc(x, y, r, 0x000000);
        disk(true);
        for (let i = 0; i < 10; i++) g.glow(x + cos((i / 10) * TAU) * r * 2.1, y + sin((i / 10) * TAU) * r * 1.9, r, 0x9a6aff, 0.55);
      },
      end: () => {
        // collapse to a point, a held breath, then the supernova
        run.fx.ring(x, y, 60, 2, 0.14, 0xffffff, 2);
        this.later(0.16, () => {
          if (!this.puppet) {
            run.flash(0.6, 0xe8e0ff);
            run.hitstop(0.12);
          }
          this.boom(x, y, 70, 0x9a6aff, 0xe8f8ff, 1.8);
          run.fx.ring(x, y, 6, 100, 0.55, 0x9af6ff, 2);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + 0.2, L = i % 2 ? 50 : 86;
            run.fx.tracer(x, y, x + cos(a) * L, y + sin(a) * L, 0xffffff, 3, 0.22);
          }
          for (let i = 0; i < 40; i++) {
            const a = rand(0, TAU), v = rand(60, 260);
            run.fx.spawn(PK.Star, x, y, cos(a) * v, sin(a) * v, rand(0.4, 1), i % 2 ? 0x9af6ff : 0xe0c8ff, { s: rand(1, 3) });
          }
          this.shake(11);
          this.area(x, y, 70, 6.5, 300, { stun: 0.6, crit: true });
        });
      },
    });
  }

  private meteors() {
    const p = this.p, run = this.run;
    const cs = [0xffd86a, 0x9af6ff, 0xd8a8ff, 0xff9ac0];
    this.add(3, {
      floor: (g, e) => {
        const k = Math.min(1, e.t * 3, (e.dur - e.t) * 3);
        g.rectBlend(-g.ox, -g.oy, g.w, g.h, 0x0a0630, 0.35 * k);
        for (let i = 0; i < 40; i++) {
          const sx = hash2(i, 31) * g.w, sy = hash2(31, i) * g.h, tw = 0.5 + 0.5 * sin(e.t * 6 + i);
          g.px(sx - g.ox, sy - g.oy, 0xffffff, tw * k);
        }
        // a constellation turns under the feet
        starLines(g, p.x, p.y + 3, 26, 7, 2, e.t * 0.8, 0x9a8aff, 0.8 * k);
        g.ring(p.x, p.y + 3, 27, 1, 0x9af6ff, 0.8 * k);
      },
    });
    for (let i = 0; i < 16; i++)
      this.later(0.25 + i * 0.15, () => {
        const l = this.foes(p.x, p.y, 175), t = l.length ? l[Math.floor(Math.random() * l.length)] : null;
        const a = rand(0, TAU), o = t ? rand(0, 10) : rand(20, 100), x = (t ? t.x : p.x) + cos(a) * o, y = (t ? t.y : p.y) + sin(a) * o, c = cs[i % 4], F = 0.42;
        this.add(F, {
          floor: (g, e) => {
            const k = e.t / F;
            g.ring(x, y, 21, 1, c, 0.4 + k * 0.5);
            g.disc(x, y, 21 * k, c, 0.16, true);
          },
          over: (g, e) => {
            const u = 1 - ease.inQuad(e.t / F), mx = x + u * 95, my = y - u * 190;
            const L = 52;
            for (const [w, col, al] of [[9, c, 0.35], [5.5, mix(c, 0xffffff, 0.5), 0.6], [2.4, 0xffffff, 0.95]] as const)
              g.tri(mx - w * 0.45, my - w * 0.22, mx + w * 0.45, my + w * 0.22, mx + L * 0.45, my - L * 0.9, col, al, true);
            g.glowLine(mx, my, mx + L * 0.4, my - L * 0.8, 13, c, 0.8);
            g.poly(starPts(mx, my, 7.5, 0.45, 5, e.t * 14), 0xffffff);
            g.poly(starPts(mx, my, 5.5, 0.45, 5, e.t * 14), c);
          },
          end: () => {
            run.fx.flare(x, y, 11, 0xffffff, 0.08);
            run.fx.ring(x, y, 3, 28, 0.3, c, 3);
            run.fx.light(x, y, 56, c, 1.1, 0.25);
            run.fx.sparks(x, y, 0, PI, 10, 220, c, 0xffffff, 0.35);
            for (let q = 0; q < 8; q++) {
              const b = rand(0, TAU), v = rand(30, 130);
              run.fx.spawn(PK.Star, x, y, cos(b) * v, sin(b) * v, rand(0.3, 0.7), c, { s: rand(1, 2.5) });
            }
            this.scar(x, y, 14, c);
            this.shake(4.5);
            sfx.play(['explode', 'explode2'], { vol: 0.55, rate: rand(1.1, 1.5), gate: 60, max: 3 });
            this.area(x, y, 22, 3.4, 130, { stun: 0.4 });
          },
        });
      });
  }

  // ---------------- frame ----------------
  update(dt: number) {
    this.cds[0] -= dt;
    this.cds[1] -= dt;
    this.edge -= dt;
    this.chainCd -= dt;
    this.castT -= dt;
    this.drain = Math.min(6, Math.max(this.drain, Math.min(this.drain + dt * 6, 6)));
    if (this.def.id === 'j_chrono') {
      this.histT -= dt;
      if (this.histT <= 0) {
        this.histT = 0.1;
        this.hist.push({ x: this.p.x, y: this.p.y, hp: this.p.hp });
        if (this.hist.length > 30) this.hist.shift();
      }
    }
    // entities may add more while they run: only this frame's are stepped
    const now = this.ents.slice();
    for (const e of now) {
      e.t += dt;
      e.upd?.(dt, e);
    }
    const over = now.filter((e) => e.t >= e.dur);
    if (over.length) {
      this.ents = this.ents.filter((e) => !over.includes(e));
      for (const e of over) e.end?.();
    }
  }

  drawFloor(g: Gfx) {
    for (const e of this.ents) e.floor?.(g, e);
  }
  drawOver(g: Gfx) {
    for (const e of this.ents) e.over?.(g, e);
  }

  /** what the job wears, behind and in front of the cube */
  drawWorn(g: Gfx, x: number, y: number, time: number, back: boolean) {
    const hot = this.castT > 0 ? this.castT / 0.35 : 0;
    drawWorn(g, this.def, x, y, time, back, this.p.vx, this.p.vy, this.souls);
    if (back && hot > 0) g.glow(x, y, 24, this.def.a, hot * 0.8);
    if (back && this.edge > 0 && this.def.id === 'j_ninja') g.glow(x, y, 18, 0xa884ff, this.edge * 0.6);
  }
}

/** the emblem each job wears: simple shapes around the cube, drawn in the lobby, the shop and the run alike */
export function drawWorn(g: Gfx, def: JobDef, x: number, y: number, t: number, back: boolean, vx = 0, vy = 0, souls = 3) {
  const c = def.a, b = def.b;
  switch (def.id) {
    case 'j_merc':
      // a tied headband
      if (!back) g.rect(x - 5.5, y - 4, 11, 2, c);
      else for (let i = 0; i < 2; i++) g.line(x - 5, y - 3, x - 10 - vx * 0.02, y - 3 + i * 2.5 + sin(t * 7 + i) * 1.4 - vy * 0.02, c);
      break;
    case 'j_hunter':
      // a feather in the cap
      if (back) {
        g.tri(x + 2, y - 5, x + 6, y - 5, x + 8 + sin(t * 3), y - 14, c);
        g.line(x + 4, y - 5, x + 7.5 + sin(t * 3), y - 13, b);
      } else g.rect(x - 5.5, y - 6, 11, 2, 0x4a7a2a);
      break;
    case 'j_ninja': {
      if (!back) {
        g.rect(x - 5.5, y + 1, 11, 2.4, 0x5a3ab0);
        break;
      }
      // a long scarf streaming behind the motion
      const L = Math.hypot(vx, vy), k = clamp(L / 90, 0, 1);
      const dx = L > 5 ? -vx / L : -1, dy = L > 5 ? -vy / L : 0.25;
      for (let s = 0; s < 2; s++) {
        let px = x - 3, py = y + 2;
        for (let i = 1; i <= 6; i++) {
          const w = sin(t * 9 - i * 0.9 + s) * (1 + i * 0.35);
          const qx = x - 3 + dx * i * (2 + k * 1.4) - dy * w, qy = y + 2 + dy * i * (2 + k * 1.4) + dx * w + s * i * 0.35;
          g.beam(px, py, qx, qy, 2.6 - i * 0.25, mix(0xa884ff, 0x4a2a9a, i / 6));
          px = qx;
          py = qy;
        }
      }
      break;
    }
    case 'j_berserker':
      if (back) for (let s = -1; s <= 1; s += 2) {
        g.tri(x + s * 3, y - 4, x + s * 7, y - 3, x + s * 8.5, y - 12, 0x0c0a14);
        g.tri(x + s * 4, y - 4, x + s * 6.5, y - 4, x + s * 8, y - 11, b);
      } else g.line(x - 4, y - 3, x + 3, y + 4, c);
      break;
    case 'j_alchemist':
      for (let i = 0; i < 3; i++) {
        const a = t * 1.7 + (i / 3) * TAU, s = sin(a);
        if (s < 0 !== back) continue;
        const qx = x + cos(a) * 11, qy = y + s * 5;
        g.disc(qx, qy, 2.4, 0x0c0a14);
        g.disc(qx, qy, 1.8, i ? c : b);
        g.glow(qx, qy, 6, i ? c : b, 0.5);
      }
      break;
    case 'j_paladin': {
      // a halo
      const hy = y - 11 + sin(t * 2) * 0.8;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, e = ((i + 1) / 16) * TAU;
        if (sin(a + 0.1) < 0 !== back) continue;
        g.line(x + cos(a) * 7, hy + sin(a) * 2.4, x + cos(e) * 7, hy + sin(e) * 2.4, 0xfff0b0);
      }
      if (back) g.glow(x, hy, 13, c, 0.5);
      break;
    }
    case 'j_storm':
      if (!back) {
        if (hash2(Math.floor(t * 9), 3) < 0.4) {
          const a = hash2(Math.floor(t * 9), 5) * TAU;
          boltLine(g, x + cos(a) * 6, y + sin(a) * 6, x + cos(a + 1.4) * 10, y + sin(a + 1.4) * 10, 2, c, 0.9, false);
        }
      } else g.glow(x, y, 15, c, 0.25 + 0.1 * sin(t * 13));
      break;
    case 'j_necro': {
      if (back) {
        // a peaked hood
        g.tri(x - 7, y - 3, x + 7, y - 3, x + 1, y - 14, 0x0c0a14);
        g.tri(x - 6, y - 3, x + 6, y - 3, x + 1, y - 12.5, 0x1c4a38);
      }
      for (let i = 0; i < souls; i++) {
        const a = t * 1.5 + (i / Math.max(1, souls)) * TAU, s = sin(a);
        if (s < 0 !== back) continue;
        const R = 13 + (i % 2) * 3, qx = x + cos(a) * R, qy = y + s * R * 0.5 - 1;
        g.line(qx, qy, x + cos(a - 0.35) * R, y + sin(a - 0.35) * R * 0.5 - 1, 0x2a9a6a);
        g.disc(qx, qy, 1.4, b);
        g.glow(qx, qy, 6, c, 0.6);
      }
      break;
    }
    case 'j_dragoon':
      if (back) for (let s = -1; s <= 1; s += 2) {
        const f = sin(t * 5) * 2.5;
        g.tri(x + s * 4, y - 2, x + s * 16, y - 10 - f, x + s * 13, y + 2, 0x3a1008);
        g.tri(x + s * 4, y - 1, x + s * 14.5, y - 8.5 - f, x + s * 12, y + 1, c);
        g.line(x + s * 4, y - 2, x + s * 16, y - 10 - f, b);
      } else for (let i = -1; i <= 1; i++) g.tri(x + i * 3 - 1.2, y - 5, x + i * 3 + 1.2, y - 5, x + i * 3, y - 8, b);
      break;
    case 'j_chrono':
      if (back) {
        g.ring(x, y, 12, 1, c, 0.85);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU, r = i % 3 ? 11 : 9.5;
          g.line(x + cos(a) * r, y + sin(a) * r, x + cos(a) * 12, y + sin(a) * 12, b, 0.9);
        }
        g.line(x, y, x + cos(t * 2) * 11, y + sin(t * 2) * 11, 0xffffff);
        g.line(x, y, x + cos(t * 0.4) * 8.5, y + sin(t * 0.4) * 8.5, b);
        g.glow(x, y, 17, c, 0.25);
      }
      break;
    case 'j_blood':
      if (back) {
        // a red crescent stands behind the shoulders
        g.arc(x, y - 2, 13, 3.4, PI * 0.95, PI * 2.05, 0x5a0010);
        g.arc(x, y - 2, 13, 1.8, PI, PI * 2, c);
        g.glow(x, y - 4, 20, c, 0.35);
      } else {
        for (let i = -1; i <= 1; i++) g.tri(x + i * 3.4 - 1.5, y - 5, x + i * 3.4 + 1.5, y - 5, x + i * 3.8, y - (i ? 8.5 : 10), 0xff4a5e);
        const ph = (t * 0.8) % 1;
        g.rect(x + 9, y + ph * 8, 1, 2, c, 1 - ph);
      }
      break;
    case 'j_star':
      for (let i = 0; i < 5; i++) {
        const a = t * 1.2 + (i / 5) * TAU, s = sin(a);
        if (s < 0 !== back) continue;
        const qx = x + cos(a) * 14, qy = y + s * 5 + cos(a) * 3;
        g.poly(starPts(qx, qy, i ? 2.6 : 3.8, 0.4, 4, 0), i % 2 ? b : 0xffffff);
        g.glow(qx, qy, 7, i % 2 ? b : c, 0.6);
      }
      if (back) {
        g.glow(x, y, 22, c, 0.3);
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          g.px(x + cos(a) * 14, y + sin(a) * 5 + cos(a) * 3, c, 0.6);
        }
      }
      break;
  }
}
