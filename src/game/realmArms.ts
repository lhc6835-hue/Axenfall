// The weapons won in World Heaven and World Legacy: a gun of broken glass and a sword whose cuts are wings; a gun that
// reads from a spell book and the hero's sword, which grows up with its owner. Awakened powers: awakenRealm.ts.
import { TAU, angDiff, clamp, ease, lerp, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { ArcadeArms } from './arcadeArms';
import type { Enemy } from './enemies';
import { Fuel } from './fire';
import { PK } from './fx';
import { FORM_NAME, RUNES, feather, formOf, lightSword, draught, flexWing, splinter } from './realmArt';
import { boltLine } from './skillArt';
import type { GunCtl } from './weapons';

const { cos, sin, hypot, PI } = Math;
const GOLD = 0xffd070, PALE = 0xbcd0ff, WHITE = 0xffffff;
export const BEAMS = [[0x4a6a9a, 0xcfe0ff, 0xffffff], [0x3a6ac0, 0x9ac8ff, 0xffffff], [0x2a7af0, 0x8ae0ff, 0xffffff], [0xf0a030, 0xffe490, 0xffffff]] as const;
/** shots to a gathering of the glass; how long a splinter hangs; how many at most */
const GATHER = 6, HANG = 4, MOST = 14;

interface Bit { x: number; y: number; a: number; s: number; seed: number; t: number; go: number; fx: number; fy: number }

export class RealmArms extends ArcadeArms {
  private glass = new WeakMap<GunCtl, { bits: Bit[]; n: number; live: boolean }>();
  private leafN = new WeakMap<GunCtl, number>();
  private wingN = new WeakMap<object, number>();
  private forms = new WeakMap<object, number>();

  // ---------------- 부서진 빛 ----------------
  /** a lance of light that breaks on whoever it strikes and leaves splinters hanging; every sixth calls them all in */
  protected lance(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, extra: number) {
    const run = this.run, puppet = gun.puppet, V = 640, dx = cos(a), dy = sin(a), P = { x, y }, met = new Set<Enemy>();
    let left = gun.def.pierce + run.mods.pierce, first = true;
    const S = this.glass.get(gun) ?? { bits: [], n: 0, live: false };
    this.glass.set(gun, S);
    const strike = (e: Enemy) => {
      met.add(e);
      if (!puppet) run.damageEnemy(e, dmg, dx * gun.def.knock, dy * gun.def.knock, crit, 'gun');
      this.area(P.x, P.y, 17, dmg * 0.35, 'shot', 30, false, puppet, met);
      this.crash(P.x, P.y, a);
      if (!first) return;
      first = false;
      for (let i = 0; i < 2 + Math.min(3, extra); i++) {
        const b = a + PI + rand(-1.5, 1.5), d = rand(16, 42);
        if (S.bits.length >= MOST) S.bits.shift();
        S.bits.push({ x: P.x, y: P.y, a: rand(0, TAU), s: rand(5, 8), seed: rand(0, 99), t: 0, go: -1, fx: P.x + cos(b) * d, fy: P.y + sin(b) * d });
      }
      if (!S.live && S.bits.length) this.hang(S);
      if (++S.n % GATHER === 0) this.gather(gun, S, e, dmg);
      if (gun.def.awake) run.awake.burst(gun, P.x, P.y);
    };
    this.actor(
      (dt) => {
        for (let i = 0; i < 3; i++) {
          P.x += (dx * V * dt) / 3;
          P.y += (dy * V * dt) / 3;
          for (const e of run.enemies) {
            if (e.dead || met.has(e) || e.untouchable() || hypot(e.x - P.x, e.y - e.z - P.y) > e.r + 5) continue;
            strike(e);
            if (left-- <= 0) return true;
          }
        }
        return !this.seen(P.x, P.y, 40);
      },
      (g) => {
        const L = 26, t = 3;
        g.glowLine(P.x - dx * 46, P.y - dy * 46, P.x, P.y, 9, GOLD, 0.35);
        g.beam(P.x - dx * 46, P.y - dy * 46, P.x - dx * 18, P.y - dy * 18, 1.4, PALE, 0.6);
        for (const [o, c] of [[1.4, GOLD], [0, WHITE]] as const) g.poly([P.x + dx * (6 + o), P.y + dy * (6 + o), P.x - dx * 6 - dy * (t + o), P.y - dy * 6 + dx * (t + o), P.x - dx * (L + o), P.y - dy * (L + o), P.x - dx * 6 + dy * (t + o), P.y - dy * 6 - dx * (t + o)], c);
      },
    );
  }
  /** glass gives way: a few cracks of light, and chips that tumble off */
  crash(x: number, y: number, a: number, k = 1) {
    const fx = this.run.fx, n = Math.round(5 * k), bits = Array.from({ length: n }, () => ({ a: a + rand(-1.3, 1.3), d: rand(14, 30) * k, s: rand(2.5, 4.5) * k, q: rand(0, 99), w: rand(-4, 4) }));
    this.scene(0.3, false, (g, q) => {
      const o = ease.outCubic(q), f = 1 - q;
      for (const b of bits) splinter(g, x + cos(b.a) * b.d * o, y + sin(b.a) * b.d * o + 8 * q * q, b.q + b.w * q, b.s * (1 - q * 0.5), b.q, Math.min(1, f * 2));
      g.glow(x, y, 20 * k, GOLD, 0.5 * f);
      if (q < 0.35) g.disc(x, y, 5 * k * (1 - q / 0.35), WHITE);
    });
    fx.sparks(x, y, a, 1.1, Math.round(4 * k), 170, GOLD, WHITE, 0.22);
    sfx.cue('hvn_shatter', 0.8, rand(0.92, 1.1));
  }
  /** the splinters drift out, stop, and hang there turning */
  private hang(S: { bits: Bit[]; n: number; live: boolean }) {
    S.live = true;
    this.actor(
      (dt) => {
        for (const b of S.bits) {
          b.t += dt;
          if (b.go >= 0) continue;
          b.x += (b.fx - b.x) * Math.min(1, dt * 7);
          b.y += (b.fy - b.y) * Math.min(1, dt * 7);
          b.a += dt * (0.5 + (b.seed % 1));
        }
        S.bits = S.bits.filter((b) => b.go < 0 && b.t < HANG);
        S.live = S.bits.length > 0;
        return !S.live;
      },
      (g, t) => {
        for (const b of S.bits) {
          const k = clamp((HANG - b.t) * 2, 0, 1), tw = Math.max(0, sin(t * 2.6 + b.seed * 5));
          splinter(g, b.x, b.y + sin(t * 2 + b.seed) * 1.5, b.a, b.s * (0.6 + 0.4 * k), b.seed, k);
          if (tw > 0.93) g.glow(b.x, b.y, 7, WHITE, 0.5 * k);
        }
      },
    );
  }
  /** every hanging splinter turns its point to the foe, rushes in, and bursts there */
  private gather(gun: GunCtl, S: { bits: Bit[] }, e: Enemy, dmg: number) {
    const run = this.run, puppet = gun.puppet, all = S.bits.splice(0).map((b) => ({ ...b, x0: b.x, y0: b.y, a0: b.a })), at = { x: e.x, y: e.y - e.z };
    if (!all.length) return;
    sfx.cue('hvn_gather');
    const T = 0.26, IN = 0.1;
    this.actor(
      (_dt, t) => {
        if (!e.dead) {
          at.x = e.x;
          at.y = e.y - e.z;
        }
        if (t < T) return;
        this.area(at.x, at.y, 34, dmg * (0.5 + 0.17 * all.length), 'shot', 60, true, puppet);
        this.crash(at.x, at.y, rand(0, TAU), 1.9);
        this.scene(0.34, false, (g, q) => {
          g.ring(at.x, at.y, 8 + 34 * ease.outCubic(q), 3.5 * (1 - q) + 0.5, mix(WHITE, GOLD, q), 1 - q);
          g.glow(at.x, at.y, 46, GOLD, 0.5 * (1 - q));
        });
        run.fx.light(at.x, at.y, 80, GOLD, 0.6, 0.16);
        if (!puppet) {
          run.shake(3.5);
          run.hitstop(0.035);
        }
        return true;
      },
      (g, t) => {
        for (const b of all) {
          const q = ease.inCubic(clamp((t - IN) / (T - IN), 0, 1)), dir = Math.atan2(at.y - b.y0, at.x - b.x0), pull = -7 * sin(clamp(t / IN, 0, 1) * PI) * (q > 0 ? 0 : 1);
          const x = lerp(b.x0, at.x, q) + cos(dir) * pull, y = lerp(b.y0, at.y, q) + sin(dir) * pull, turn = ease.outCubic(clamp(t / IN, 0, 1));
          if (q > 0) {
            const bx = lerp(b.x0, at.x, Math.max(0, q - 0.35)), by = lerp(b.y0, at.y, Math.max(0, q - 0.35));
            g.beam(bx, by, x, y, 2, GOLD, 0.8);
            g.beam(bx, by, x, y, 0.8, WHITE);
          }
          splinter(g, x, y, b.a0 + angDiff(b.a0, dir) * turn, b.s * (1 + 0.25 * turn), b.seed, 1, turn);
        }
      },
    );
  }

  // ---------------- 금서의 마도총 ----------------
  /** the page being read decides what comes out */
  protected spell(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, extra: number) {
    const n = this.leafN.get(gun) ?? 0, k = n % 4, [, c, l] = RUNES[k], run = this.run;
    this.leafN.set(gun, n + 1);
    // the circle the round is spoken through
    this.scene(0.24, false, (g, q) => {
      const f = 1 - q, r = 6 + 7 * ease.outCubic(q), X = x + cos(a) * 3, Y = y + sin(a) * 3;
      g.ring(X, Y, r, 1.4, c, f);
      for (const o of [0, PI / 4]) for (let i = 0; i < 4; i++) {
        const p = o + q * 2 + (i * TAU) / 4, w = p + TAU / 4;
        g.line(X + cos(p) * r, Y + sin(p) * r, X + cos(w) * r, Y + sin(w) * r, l, f);
      }
      g.glow(X, Y, r * 1.8, c, 0.4 * f);
    });
    run.fx.light(x, y, 40, c, 0.5, 0.1);
    sfx.cue((['lgc_fire', 'lgc_ice', 'lgc_bolt', 'lgc_rock'] as const)[k], 1, rand(0.95, 1.06));
    if (k === 0) this.ember(gun, x, y, a, dmg, crit);
    else if (k === 1) this.icicle(gun, x, y, a, dmg * 0.85, crit);
    else if (k === 2) this.fork(gun, x, y, a, dmg * 0.8, crit, extra);
    else this.boulder(gun, x, y, a, dmg * 1.35, crit);
    if (gun.def.awake) run.awake.burst(gun, x, y);
  }
  /** which spell comes next: the lamp in the muzzle shows it */
  leafOf(gun: GunCtl) {
    return (this.leafN.get(gun) ?? 0) % 4;
  }
  private ember(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean) {
    const run = this.run, V = 370, dx = cos(a), dy = sin(a), P = { x, y };
    let puff = 0;
    this.actor(
      (dt) => {
        P.x += dx * V * dt;
        P.y += dy * V * dt;
        if ((puff -= dt) <= 0) {
          puff = 0.016;
          run.fx.flame(P.x - dx * 4, P.y - dy * 4, -dx * 50 + rand(-22, 22), -dy * 50 + rand(-22, 22), rand(0.18, 0.32), rand(3, 5), Fuel.Fire, { heat: 1.3 });
        }
        if (run.enemies.some((e) => !e.dead && !e.untouchable() && hypot(e.x - P.x, e.y - e.z - P.y) < e.r + 6)) {
          this.blaze(P.x, P.y, dmg, 30, crit, gun.puppet);
          return true;
        }
        return !this.seen(P.x, P.y, 30);
      },
      (g) => {
        g.glow(P.x, P.y, 20, 0xff7a2a, 0.7);
        g.disc(P.x, P.y, 5.4, 0xff8a2a);
        g.disc(P.x + dx, P.y + dy, 3.8, 0xffd860);
        g.disc(P.x + dx * 2, P.y + dy * 2, 2, WHITE);
      },
    );
  }
  /** a burst of fire */
  protected blaze(x: number, y: number, dmg: number, r: number, crit: boolean, puppet: boolean) {
    const fx = this.run.fx;
    this.area(x, y, r, dmg, 'shot', 90, crit, puppet);
    fx.fireball(x, y, r * 0.8, Fuel.Fire, 0.9);
    fx.ring(x, y, 4, r * 1.1, 0.26, 0xffb050, 2);
    fx.light(x, y, r * 2.4, 0xff8a3a, 0.7, 0.2);
    fx.sparks(x, y, 0, PI, 8, 190, 0xffb050, WHITE, 0.3);
    sfx.cue('lgc_burst', 0.9, rand(0.92, 1.1));
    if (!puppet) this.run.shake(1.6);
  }
  private icicle(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean) {
    const run = this.run, V = 560, dx = cos(a), dy = sin(a), P = { x, y }, met = new Set<Enemy>();
    let left = 3 + gun.def.pierce + run.mods.pierce, puff = 0;
    this.actor(
      (dt) => {
        P.x += dx * V * dt;
        P.y += dy * V * dt;
        if ((puff -= dt) <= 0) {
          puff = 0.02;
          run.fx.spawn(PK.Mote, P.x - dx * 14 + rand(-3, 3), P.y - dy * 14 + rand(-3, 3), rand(-12, 12), rand(-6, 14), rand(0.3, 0.6), 0xbcefff, { s: 1.4 });
        }
        for (const e of run.enemies) {
          if (e.dead || met.has(e) || e.untouchable() || hypot(e.x - P.x, e.y - e.z - P.y) > e.r + 6) continue;
          met.add(e);
          if (!gun.puppet) run.damageEnemy(e, dmg, dx * 40, dy * 40, crit, 'gun', 0.45);
          this.frost(P.x, P.y, 13);
          if (left-- <= 0) return true;
        }
        return !this.seen(P.x, P.y, 30);
      },
      (g) => {
        g.glowLine(P.x - dx * 30, P.y - dy * 30, P.x, P.y, 8, 0x7ad8ff, 0.4);
        const p = (u: number, v: number): [number, number] => [P.x + dx * u - dy * v, P.y + dy * u + dx * v];
        g.poly([...p(11, 0), ...p(-3, -5), ...p(-16, 0), ...p(-3, 5)], 0x1c5a9a);
        g.poly([...p(9.4, 0), ...p(-3, -3.8), ...p(-14, 0)], WHITE);
        g.poly([...p(9.4, 0), ...p(-14, 0), ...p(-3, 3.8)], 0x7ad8ff);
      },
    );
  }
  /** a rosette of ice that springs up and falls to pieces */
  protected frost(x: number, y: number, r: number) {
    const a0 = rand(0, TAU);
    this.scene(0.36, false, (g, q) => {
      const o = ease.outBack(clamp(q * 3.4, 0, 1)), f = clamp((1 - q) * 2.2, 0, 1);
      for (let i = 0; i < 6; i++) {
        const b = a0 + (i * TAU) / 6, L = r * o * (i % 2 ? 0.72 : 1), u = cos(b), v = sin(b), w = r * 0.26;
        g.poly([x, y, x + u * L * 0.55 - v * w, y + v * L * 0.55 + u * w, x + u * L, y + v * L, x + u * L * 0.55 + v * w, y + v * L * 0.55 - u * w], i % 2 ? 0x7ad8ff : 0xe4fbff, f);
      }
      g.glow(x, y, r * 1.7, 0x7ad8ff, 0.4 * f);
    });
    this.run.fx.shards(x, y, 3, 0xd8f8ff, 0x7ad8ff, 0.7);
    sfx.cue('lgc_chill', 0.7, rand(0.95, 1.15));
  }
  private fork(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, extra: number) {
    const run = this.run, met = new Set<Enemy>(), pts: [number, number][] = [[x, y]];
    // the first it jumps to is whoever stands nearest the line of fire
    let e: Enemy | undefined, bd = 1e9;
    for (const o of run.enemies) {
      if (o.dead || o.untouchable() || o.hidden) continue;
      const u = (o.x - x) * cos(a) + (o.y - y) * sin(a), v = Math.abs((o.x - x) * -sin(a) + (o.y - y) * cos(a));
      if (u < -6 || u > 260 || v > 30 + o.r) continue;
      if (u + v * 3 < bd) { bd = u + v * 3; e = o; }
    }
    for (let i = 0; e && i < 5 + Math.min(4, extra); i++) {
      met.add(e);
      pts.push([e.x, e.y - e.z]);
      if (!gun.puppet) run.damageEnemy(e, dmg * (i ? 0.75 : 1), cos(a) * 30, sin(a) * 30, crit && !i, 'shot', 0.12);
      run.fx.sparks(e.x, e.y - e.z, 0, PI, 5, 140, 0xffe860, WHITE, 0.2);
      e = this.next(e.x, e.y, 92, met);
    }
    if (pts.length < 2) pts.push([x + cos(a) * 130, y + sin(a) * 130]);
    this.scene(0.2, false, (g, q) => {
      for (let i = 1; i < pts.length; i++) {
        boltLine(g, ...pts[i - 1], ...pts[i], 5, 0xa88aff, 1 - q, i === 1);
        g.glowLine(...pts[i - 1], ...pts[i], 8, 0xffe860, 0.4 * (1 - q));
        g.glow(...pts[i], 14, 0xffe860, 0.6 * (1 - q));
      }
    });
    run.fx.light(...pts[1], 60, 0xd8c8ff, 0.6, 0.1);
  }
  private boulder(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean) {
    const run = this.run, dx = cos(a), dy = sin(a), P = { x, y, v: 330, rot: rand(0, 6) }, met = new Set<Enemy>();
    let puff = 0;
    this.actor(
      (dt) => {
        P.v = Math.max(0, P.v - 210 * dt - met.size * 60 * dt);
        P.x += dx * P.v * dt;
        P.y += dy * P.v * dt;
        P.rot += dt * (P.v / 11) * (dx < 0 ? -1 : 1);
        if ((puff -= dt) <= 0) {
          puff = 0.05;
          run.fx.dust(P.x - dx * 8, P.y + 8, 1);
        }
        if (this.area(P.x, P.y, 12, dmg, 'shot', gun.def.knock * 3, crit, gun.puppet, met)) {
          run.fx.shards(P.x + dx * 9, P.y + dy * 9, 4, 0xb08a58, 0x6a4a30, 1);
          sfx.cue('lgc_thud', 0.8, rand(0.9, 1.1));
          if (!gun.puppet) run.shake(1.4);
        }
        if (P.v > 60) return;
        // it has rolled itself out and falls apart
        run.fx.shards(P.x, P.y, 9, 0xb08a58, 0x6a4a30, 1.1);
        run.fx.dust(P.x, P.y + 4, 6);
        return true;
      },
      (g) => {
        g.ellipse(P.x, P.y + 10, 11, 4, 0x140c18, 0.4, true);
        g.quad(P.x, P.y, P.rot, -10.5, -9.5, 21, 19, 0x3a2818);
        g.quad(P.x, P.y, P.rot + 0.7, -10, -9, 20, 18, 0x3a2818);
        g.quad(P.x, P.y, P.rot + 0.7, -9, -8, 18, 16, 0x8a6a44);
        g.quad(P.x, P.y, P.rot, -9.4, -8.4, 18.8, 16.8, 0xa88458);
        g.quad(P.x, P.y, P.rot, -9.4, -8.4, 18.8, 4, 0xd0ac78);
        g.quad(P.x, P.y, P.rot, -3, 0, 7, 3.4, 0x7a5a38);
      },
    );
  }
  /** a spell let go on a spot, from a page that landed there */
  rune(k: number, x: number, y: number, dmg: number, puppet: boolean) {
    const run = this.run;
    if (k === 0) return this.blaze(x, y, dmg, 36, true, puppet);
    if (k === 1) {
      this.area(x, y, 32, dmg, 'shot', 20, true, puppet);
      this.frost(x, y, 30);
      return;
    }
    if (k === 2) {
      this.area(x, y, 27, dmg * 1.1, 'shot', 40, true, puppet);
      this.scene(0.24, false, (g, q) => {
        boltLine(g, x + 14, y - 170, x, y, 11, 0xa88aff, 1 - q);
        g.glow(x, y, 34, 0xffe860, 0.6 * (1 - q));
      });
      run.fx.sparks(x, y, -PI / 2, 1.4, 8, 200, 0xffe860, WHITE, 0.25);
      run.fx.light(x, y, 80, 0xe0d0ff, 0.6, 0.12);
      sfx.cue('lgc_bolt', 0.9, rand(0.9, 1.05));
      return;
    }
    this.area(x, y, 31, dmg * 1.15, 'shot', 170, true, puppet);
    sfx.cue('lgc_thud', 1, rand(0.85, 1));
    const teeth = [-15, -5, 6, 16].map((o, i) => ({ o, h: 26 + 13 * ((i * 0.6) % 1) + (i === 1 ? 12 : 0), w: 8 + (i % 2) * 2 }));
    this.scene(0.5, false, (g, q) => {
      const up = ease.outBack(clamp(q * 4.5, 0, 1)) * (1 - ease.inCubic(clamp((q - 0.6) / 0.4, 0, 1)));
      for (const t of teeth) {
        const h = t.h * up, X = x + t.o, Y = y + 7;
        g.poly([X - t.w * 0.6 - 1, Y, X - 1.6, Y - h - 1.6, X + 2.4, Y - h + 0.6, X + t.w * 0.6 + 1, Y], 0x3a2818);
        g.poly([X - t.w * 0.6, Y, X - 1, Y - h, X + 1, Y], 0xd0ac78);
        g.poly([X + 1, Y, X - 1, Y - h, X + 1.6, Y - h + 1.4, X + t.w * 0.6, Y], 0x8a6a44);
      }
    });
    run.fx.shards(x, y, 6, 0xb08a58, 0x6a4a30, 1);
    if (!puppet) run.shake(1.6);
  }

  // ---------------- 세라프의 날개검 ----------------
  /** until when the six wings are out: the cuts made meanwhile are drawn faintly */
  aloft = 0;
  /** every cut is the stroke of one great wing; the last of a combo brings both of them together */
  protected plume(px: number, py: number, a: number, dmg: number, puppet: boolean, who: object, fin: boolean, warm: number) {
    const run = this.run, n = (this.wingN.get(who) ?? 0) + 1, met = new Set<Enemy>(), size = fin ? 1.1 : 1, R = 82 * size, T = fin ? 0.17 : 0.3, HIT = fin ? T : 0.2;
    this.wingN.set(who, n);
    const at = (): [number, number] => (puppet ? [px, py] : [run.player.x, run.player.y]);
    const sides = fin ? [-1, 1] : [n % 2 ? 1 : -1], from = fin ? 1.55 : 1.6, to = fin ? 0.16 : -0.85, seed = n * 13;
    // a cut lashes out and runs on, ever slower; the last draws back first, slams shut and springs open a little
    const th = (t: number) => {
      if (!fin) return lerp(from, to, 1 - (1 - clamp(t / T, 0, 1)) ** 3);
      if (t < 0.05) return from + 0.22 * sin((clamp(t / 0.05, 0, 1) * PI) / 2);
      if (t < T) return lerp(from + 0.22, to, ((t - 0.05) / (T - 0.05)) ** 2.2);
      const u = t - T;
      return to + 0.42 * (1 - Math.exp(-9 * u));
    };
    let before = from, clap = false;
    sfx.cue(fin ? 'hvn_clap' : 'hvn_wing', 1, rand(0.95, 1.06));
    this.actor(
      (_dt, t) => {
        const o = th(t), [x, y] = at();
        if (!puppet && t < HIT + 0.03)
          for (const e of run.enemies) {
            if (e.dead || met.has(e)) continue;
            const ex = e.x - x, ey = e.y - y, d = hypot(ex, ey);
            if (d - e.r > R) continue;
            const off = angDiff(a, Math.atan2(ey, ex)), pad = e.r / Math.max(18, d) + 0.12;
            if (!sides.some((s) => off * s < before + pad && off * s > o - pad)) continue;
            met.add(e);
            run.damageEnemy(e, dmg, cos(a) * 110, sin(a) * 110, false, 'shot');
          }
        before = o;
        if (fin && t >= T && !clap) {
          clap = true;
          const X = x + cos(a) * 56, Y = y + sin(a) * 56, dim = run.clock < this.aloft + 0.15 ? 0.35 : 1;
          this.area(X, Y, 42, dmg * 1.5, 'shot', 190, true, puppet);
          this.down(X, Y, a, 7, warm);
          this.scene(0.36, false, (g, k) => {
            // the air is squeezed out between them: two fronts that curl away along the cut
            const f = 1 - k, o = ease.outCubic(k), r = 14 + 58 * o;
            for (const s of [-1, 1]) {
              draught(g, X - cos(a) * 16, Y - sin(a) * 16, r, a + s * (0.05 + 0.5 * o), a + s * (1.5 + 0.7 * o), 13 * f, warm ? GOLD : PALE, 0.75 * f);
              draught(g, X - cos(a) * 16, Y - sin(a) * 16, r * 0.66, a + s * 0.1, a + s * (1.2 + 0.9 * o), 8 * f, WHITE, 0.7 * f);
            }
            g.glow(X, Y, 54, warm ? GOLD : 0x9ab8ff, 0.5 * f * dim);
          });
          run.fx.light(X, Y, 90, 0xe8f0ff, 0.45 * dim, 0.14);
          run.fx.sparks(X, Y, a, 1.2, 12, 260, WHITE, warm ? GOLD : PALE, 0.3);
          if (!puppet) {
            run.shake(3.4);
            run.hitstop(0.03);
          }
        }
        return t > (fin ? T : 0.17) + 0.5;
      },
      (g, t) => {
        const [x, y] = at(), OFF = fin ? T + 0.05 : 0.17, born = ease.outCubic(clamp(t / 0.09, 0, 1)), k = Math.min(1, t * 22) * (fin ? 0.72 : 0.8) * (run.clock < this.aloft ? 0.4 : 1);
        for (const s of sides) {
          const tip = th(t - 0.05), old = th(t - 0.14), tk = clamp(1 - (t - OFF) / 0.2, 0, 1);
          draught(g, x, y, R * 1.12, a + s * tip, a + s * old, 30, warm ? GOLD : 0x9ab8ff, 0.42 * tk);
          draught(g, x, y, R * 1.12, a + s * tip, a + s * th(t - 0.1), 5, WHITE, 0.6 * tk);
          const sp = clamp((th(t - 0.06) - th(t)) * 700, -330, 330), h = a + s * th(t) - (s * PI) / 2;
          flexWing(g, x, y, s, size * (0.55 + 0.45 * born), (l) => a + s * th(t - l * 0.052), 0.35 + 0.65 * born, k, warm, t - OFF, cos(h) * sp + cos(a) * 60, sin(h) * sp + sin(a) * 60, seed + s);
        }
      },
    );
    if (!fin) this.down(px + cos(a) * 48, py + sin(a) * 48, a, 2, warm);
  }
  /** a few loose feathers rock their way down */
  down(x: number, y: number, a: number, n: number, warm = 0, force = 1) {
    const bits = Array.from({ length: n }, () => ({ x: x + rand(-14, 14), y: y + rand(-14, 14), vx: cos(a) * rand(20, 90) * force + rand(-50, 50) * force, vy: sin(a) * rand(20, 90) * force - rand(10, 50) * force, p: rand(0, 6), s: rand(7, 11), T: rand(0.6, 1) }));
    this.scene(1, false, (g, _q, t) => {
      for (const b of bits) {
        const f = clamp((b.T - t) * 3, 0, 1);
        if (f <= 0) continue;
        const d = (1 - Math.exp(-3.4 * t)) / 3.4;
        feather(g, b.x + b.vx * d + sin(t * 6 + b.p) * 4, b.y + b.vy * d + 16 * t * t, sin(t * 6 + b.p) * 0.7 + b.p, b.s, 1.7, warm ? 0xfff0c8 : WHITE, f, 0.15);
      }
    });
  }

  // ---------------- 용사의 검 ----------------
  /** what flies off the blade depends on which sword it has grown into */
  protected heroCut(px: number, py: number, a: number, dmg: number, puppet: boolean, who: object, fin: boolean) {
    const run = this.run, f = formOf(run.level), old = this.forms.get(who);
    this.forms.set(who, f);
    if (old !== undefined && f > old) this.grown(px, py, f, puppet);
    if (f === 0) {
      // only the wind of it
      const met = new Set<Enemy>(), P = { x: px + cos(a) * 14, y: py + sin(a) * 14, v: 260 };
      this.actor(
        (dt) => {
          P.v *= Math.exp(-3.6 * dt);
          P.x += cos(a) * P.v * dt;
          P.y += sin(a) * P.v * dt;
          this.area(P.x, P.y, 15, dmg, 'shot', 90, false, puppet, met);
          return P.v < 60;
        },
        (g) => {
          const k = clamp((P.v - 60) / 90, 0, 1);
          for (const [o, w, c] of [[0, 3, 0xe8f0e0], [-7, 1.6, 0xb8d0b0]] as const) g.arc(P.x - cos(a) * (12 - o), P.y - sin(a) * (12 - o), 15, w * k + 0.3, a - 0.95, a + 0.95, c, k);
        },
      );
      return;
    }
    const L = [0, 26, 27, 38][f] * (fin ? 1.25 : 1), n = f === 2 ? 3 : fin && f === 3 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const o = i - (n - 1) / 2, big = f === 3 && o === 0;
      this.sword(px, py, a + o * 0.24, f === 3 && !big ? 27 : L, dmg * (f === 2 ? 0.62 : 1) * (big ? 1.25 : 1) * (fin ? 1.3 : 1), BEAMS[f], puppet, big);
    }
    sfx.cue('lgc_beam', 0.9, 1.16 - f * 0.09);
  }
  /** a flying sword of light: it runs through everyone, slows, and goes out; the holy one bursts on the first it meets */
  private sword(px: number, py: number, a: number, L: number, dmg: number, cols: readonly [number, number, number], puppet: boolean, bursts: boolean) {
    const run = this.run, dx = cos(a), dy = sin(a), met = new Set<Enemy>(), P = { x: px + dx * 20, y: py + dy * 20, v: 520 };
    let done = !bursts;
    this.actor(
      (dt) => {
        P.v *= Math.exp(-1.7 * dt);
        P.x += dx * P.v * dt;
        P.y += dy * P.v * dt;
        if (this.area(P.x - dx * L * 0.3, P.y - dy * L * 0.3, 9 + L * 0.16, dmg, 'shot', 90, false, puppet, met)) {
          run.fx.sparks(P.x, P.y, a, 0.8, 5, 200, cols[1], WHITE, 0.2);
          if (!done) {
            done = true;
            const { x, y } = P;
            this.area(x, y, 36, dmg * 0.8, 'shot', 110, true, puppet);
            this.scene(0.3, false, (g, q) => {
              const o = ease.outCubic(q), k = 1 - q;
              g.ring(x, y, 6 + 32 * o, 3.4 * k + 0.5, mix(WHITE, GOLD, q), k);
              for (let i = 0; i < 4; i++) {
                const b = a + PI / 4 + (i * TAU) / 4, r = 30 * o + 8;
                g.poly([x + cos(b) * r, y + sin(b) * r, x + cos(b + PI / 2) * 4 * k, y + sin(b + PI / 2) * 4 * k, x, y, x - cos(b + PI / 2) * 4 * k, y - sin(b + PI / 2) * 4 * k], WHITE, k);
              }
              g.glow(x, y, 46, GOLD, 0.6 * k);
            });
            sfx.cue('lgc_holy', 0.8, rand(0.95, 1.08));
            run.fx.light(x, y, 80, GOLD, 0.6, 0.14);
            if (!puppet) run.shake(2);
          }
        }
        return P.v < 150 || !this.seen(P.x, P.y, 50);
      },
      (g) => {
        const k = clamp((P.v - 150) / 110, 0, 1);
        g.glowLine(P.x - dx * L * 1.7, P.y - dy * L * 1.7, P.x - dx * L, P.y - dy * L, L * 0.14, cols[1], 0.35 * k);
        lightSword(g, P.x, P.y, a, L, cols, k);
      },
    );
  }
  /** the sword has become another one */
  private grown(x: number, y: number, f: number, puppet: boolean) {
    const run = this.run, c = BEAMS[f][1], who = () => (puppet ? { x, y } : run.player);
    sfx.cue('lgc_forge');
    if (!puppet) {
      run.fx.pop(x, y - 30, `${FORM_NAME[f]}!`, f === 3 ? '#ffe490' : '#cfe0ff', 1.4, true);
      run.hitstop(0.05);
    }
    this.scene(0.8, false, (g, q) => {
      const p = who(), o = ease.outCubic(q), k = clamp((1 - q) * 2, 0, 1);
      g.glowLine(p.x, p.y + 8, p.x, p.y - 90 * o, 16, c, 0.5 * k);
      lightSword(g, p.x, p.y - 26 - 34 * o, -PI / 2, 40 + 12 * f, BEAMS[f], k);
      g.ring(p.x, p.y, 10 + 60 * o, 3 * k + 0.4, c, k);
    });
  }
}
