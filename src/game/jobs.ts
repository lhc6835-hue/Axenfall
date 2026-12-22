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
import { Fuel, flameTongue, fuelOf, tileNoise } from './fire';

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
/** a jagged bolt; it re-forks every frame it is drawn. Big ones carry a thick white core */
function boltLine(g: Gfx, x0: number, y0: number, x1: number, y1: number, amp: number, c: number, k: number, fork = true) {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, big = amp >= 10 && fork;
  const n = Math.max(3, Math.round(d / 12));
  const nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const o = i === n ? 0 : rand(-amp, amp) * (big ? 0.45 + 0.55 * sin(t * PI) : 1);
    const qx = x0 + (x1 - x0) * t + nx * o, qy = y0 + (y1 - y0) * t + ny * o;
    if (big) {
      g.beam(px, py, qx, qy, 4.4 * k, c, 0.75 * k);
      g.beam(px, py, qx, qy, 2.4 * k, 0xffffff, 1);
    } else {
      g.line(px + 1, py, qx + 1, qy, c, k * 0.8);
      g.line(px, py, qx, qy, 0xffffff, k);
    }
    if (fork && i < n && Math.random() < (big ? 0.4 : 0.25)) {
      // a side branch wanders off and thins out
      let a = Math.atan2(y1 - y0, x1 - x0) + rand(-1, 1), bx = qx, by = qy;
      for (let j = 0; j < (big ? 4 : 1); j++) {
        const L = rand(6, 14), ex = bx + cos(a) * L, ey = by + sin(a) * L;
        g.line(bx, by, ex, ey, j < 2 && big ? 0xffffff : c, k * (0.8 - j * 0.18));
        bx = ex;
        by = ey;
        a += rand(-0.8, 0.8);
      }
    }
    px = qx;
    py = qy;
  }
  g.glowLine(x0, y0, x1, y1, big ? 16 : 9, c, 0.34 * k);
}
/** a cut that hangs in the air: pointed at both ends, white inside */
function slash(g: Gfx, ax: number, ay: number, bx: number, by: number, w: number, c: number, k: number) {
  const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d, mx = (ax + bx) / 2, my = (ay + by) / 2;
  for (const [q, col] of [[w, c], [w * 0.5, 0xffffff]] as const) {
    g.tri(ax, ay, bx, by, mx + nx * q, my + ny * q, col, k, true);
    g.tri(ax, ay, bx, by, mx - nx * q, my - ny * q, col, k, true);
  }
  g.line(ax, ay, bx, by, 0xffffff, k);
  g.glowLine(ax, ay, bx, by, w * 2 + 4, c, 0.22 * k);
}
/** the streaked wake behind a blade swinging round (x, y) */
function wake(g: Gfx, x: number, y: number, r0: number, r1: number, head: number, span: number, hot: number, cool: number, k: number) {
  const X0 = Math.max(Math.floor(x - r1), Math.floor(-g.ox)), X1 = Math.min(Math.ceil(x + r1), g.w - Math.floor(g.ox));
  const Y0 = Math.max(Math.floor(y - r1), Math.floor(-g.oy)), Y1 = Math.min(Math.ceil(y + r1), g.h - Math.floor(g.oy));
  for (let iy = Y0; iy <= Y1; iy++)
    for (let ix = X0; ix <= X1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = Math.hypot(dx, dy);
      if (d < r0 || d > r1) continue;
      let q = (head - Math.atan2(dy, dx)) % TAU;
      if (q < 0) q += TAU;
      if (q > span) continue;
      const u = q / span, v = (d - r0) / (r1 - r0);
      // long streaks along the swing, strongest out at the tip
      const st = tileNoise(d * 5, (head - q) * 9 + d);
      const al = (1 - u) * (0.25 + 0.75 * v) * (0.4 + 1.1 * st) * k;
      if (al < 0.05) continue;
      const c = u < 0.08 && v > 0.55 ? 0xffffff : mix(hot, cool, Math.min(1, u * 1.5));
      g.blend(ix, iy, c, Math.min(1, al));
      g.lit(ix, iy, cool, al * 0.18);
    }
}
/** a puddle with a lit rim and slow currents; cols = deep, body, light, foam */
function liquid(g: Gfx, x: number, y: number, R: number, seed: number, t: number, k: number, cols: number[]) {
  const M = R * 1.2;
  for (let iy = Math.floor(y - M * 0.82); iy <= y + M * 0.82; iy++)
    for (let ix = Math.floor(x - M); ix <= x + M; ix++) {
      const dx = ix + 0.5 - x, dy = (iy + 0.5 - y) / 0.82, d = Math.hypot(dx, dy);
      if (d > M) continue;
      const ux = dx / (d || 1), uy = dy / (d || 1);
      const edge = R * (0.8 + 0.36 * tileNoise(ux * 13 + seed * 9 + 40, uy * 13 + t * 1.5 + 40)) - d;
      if (edge < 0) continue;
      const n = tileNoise(ix + t * 7, iy * 1.4 - t * 5 + seed) + tileNoise(ix * 1.3 - t * 6, iy * 1.7 + t * 4 + 60);
      const c = edge < 1.2 ? cols[2] : edge < 3 ? cols[0] : n > 1.5 ? cols[3] : n > 1.34 ? cols[2] : n > 0.98 ? cols[1] : mix(cols[0], cols[1], 0.45);
      g.blend(ix, iy, c, (edge < 3 ? 0.85 : 0.72) * k);
      g.lit(ix, iy, cols[1], (n > 1.34 ? 0.14 : 0.04) * k);
    }
}
/** ground that burned: black in the middle, embers creeping along the noise */
function scorched(g: Gfx, x: number, y: number, R: number, heat: number, k: number, t: number, hot = 0xff7a1e) {
  for (let iy = Math.floor(y - R * 0.84); iy <= y + R * 0.84; iy++)
    for (let ix = Math.floor(x - R); ix <= x + R; ix++) {
      const d = Math.hypot(ix + 0.5 - x, (iy + 0.5 - y) / 0.84) / R, n = tileNoise(ix * 1.2, iy * 1.4);
      const e = 1.08 - d - n * 0.42;
      if (e <= 0) continue;
      g.blend(ix, iy, 0x0a0608, Math.min(0.5, e * 1.2) * k);
      // veins glow where the noise folds
      const v = 1 - Math.abs(tileNoise(ix * 0.9 + 50, iy * 1.1 + 20) - 0.5) * 15;
      if (v > 0 && heat > 0.02) {
        const q = v * heat * Math.min(1, e * 2) * (0.6 + 0.6 * tileNoise(ix * 0.6, iy * 0.6 + t * 16));
        g.blend(ix, iy, q > 0.6 ? 0xffe08a : hot, Math.min(1, q * 1.3) * k);
        g.lit(ix, iy, hot, q * 0.35 * k);
      }
    }
}

/** heat → colour of glowing gas: indigo, violet, rose, gold, white */
const GAS_LUT: number[] = [];
const GAS = [0x1a1248, 0x4a2ab8, 0xa050f0, 0xff7ab8, 0xffc878, 0xfff4d8, 0xffffff];
function gas(h: number) {
  if (!GAS_LUT.length)
    for (let k = 0; k < 256; k++) {
      const q = (k / 256) * (GAS.length - 1), i = Math.floor(q);
      GAS_LUT.push(mix(GAS[i], GAS[i + 1], q - i));
    }
  return GAS_LUT[h <= 0 ? 0 : h >= 1 ? 255 : (h * 256) | 0];
}
/** value noise around a circle of n cells, so streaks close on themselves */
function ringNoise(a: number, n: number, seed: number) {
  const q = (((a / TAU) % 1) + 1) % 1 * n, i = Math.floor(q), f = q - i, u = f * f * (3 - 2 * f);
  return hash2(i % n, seed) * (1 - u) + hash2((i + 1) % n, seed) * u;
}

/**
 * The hole itself. A tilted disk of gas circles it, inner lanes faster than outer ones; the far half of
 * the disk is bent up over the top and under the bottom by gravity, and the side that comes toward the
 * viewer burns brighter.
 */
function blackHoleBody(g: Gfx, x: number, y: number, r: number, t: number, inc: number, roll: number, heat: number) {
  if (r < 0.6) {
    g.disc(x, y, 1.2, 0xffffff);
    return;
  }
  g.hole(x, y, r);
  const OUT = 3.9, R = r * OUT, cr = cos(roll), sr = sin(roll);
  // everything that depends only on the radius, by twentieths
  const lanes: { f: number; turn: number; wind: number; lane: number }[] = [];
  for (let i = 0; i <= OUT * 20; i++) {
    const rho = Math.max(0.1, i / 20), u = (rho - 1.2) / (OUT - 1.2);
    lanes.push({ f: u <= 0 || u >= 1 ? 0 : Math.min(1, u * 12) * Math.pow(1 - u, 1.25), turn: (11 / Math.pow(rho, 1.5)) * t, wind: 6 * Math.log(rho) - t * 8, lane: Math.floor(rho * 5) });
  }
  const gasAt = (a: number, rho: number) => {
    const l = rho < OUT ? lanes[(rho * 20) | 0] : null;
    if (!l || l.f <= 0) return 0;
    return l.f * (0.525 + 0.75 * ringNoise(a - l.turn, 7 + l.lane, l.lane) + 0.175 * sin(2 * a + l.wind));
  };
  const x0 = Math.max(Math.floor(x - R), -g.ox), x1 = Math.min(x + R, g.w - g.ox), y0 = Math.max(Math.floor(y - R), -g.oy), y1 = Math.min(y + R, g.h - g.oy);
  const halo = r * 1.97, reach = R * inc;
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const wx = ix + 0.5 - x, wy = iy + 0.5 - y, d = Math.sqrt(wx * wx + wy * wy);
      if (d > R) continue;
      const u = wx * cr + wy * sr, v = -wx * sr + wy * cr;
      if (d > halo && Math.abs(v) > reach) continue;
      let h = 0;
      const pv = v / inc;
      // the near half passes in front of the hole, the far half behind it
      if ((v > 0 || d > r) && Math.abs(v) < reach) h = gasAt(Math.atan2(pv, u), Math.hypot(u, pv) / r) * (1 - 0.5 * (u / R));
      if (d > r) {
        // the far half again, lensed into a ring
        const m = (d / r - 1.02) / 0.95;
        if (m > 0 && m < 1) h = Math.max(h, gasAt(Math.atan2(v, u) * 1 + 0.6, 1.25 + m * 2.2) * (v < 0 ? 1 : 0.55) * (1 - 0.45 * (u / R)));
        // the photon ring
        if (d < r + 1.3) h = Math.max(h, 0.95 - 0.25 * (u / r));
      }
      h *= heat;
      if (h < 0.05) continue;
      const c = gas(h);
      g.blend(ix, iy, c, Math.min(1, h * 2.4));
      g.lit(ix, iy, c, h * 0.32);
    }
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
  /** cloth and wings follow a softened copy of the motion, so a turn sweeps through them */
  private wear: Pose = { ang: 0, sx: 1, sy: 1, face: 1, vx: 0, vy: 0, ph: 0, wing: 1, rage: 0 };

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
    const fx = this.run.fx, fuel = fuelOf(c);
    fx.flare(x, y, 8 + r * 0.2, 0xffffff, 0.09);
    fx.ring(x, y, r * 0.2, r * 1.15, 0.34, hot, 3);
    fx.light(x, y, r * 2.3, c, 0.62 * k, 0.4);
    fx.fireball(x, y, r * 0.85, fuel, Math.min(1.3, 0.55 + k * 0.45));
    fx.sparks(x, y, 0, PI, Math.round(16 * k), 260, c, 0xffffff, 0.4);
    for (let i = 0; i < 12 * k; i++) {
      const a = rand(0, TAU), v = rand(30, 150);
      fx.spawn(PK.Ember, x, y, cos(a) * v, sin(a) * v - 20, rand(0.5, 1.1), c, { c2: hot });
    }
    // the smoke comes once the fire has thrown itself out
    this.later(0.16, () => fx.smoke(x, y - r * 0.15, Math.round(7 * k), mix(c, 0x1a1620, 0.86), 3 + r * 0.09, 1.2));
    this.scar(x, y, r * 0.7, c);
    this.shake(5 * k);
    sfx.explode();
  }

  /** a burnt mark that cools down */
  private scar(x: number, y: number, r: number, c: number) {
    this.add(2.2, {
      floor: (g, e) => {
        const k = 1 - e.t / e.dur;
        scorched(g, x, y, r, k * k * 1.2, Math.min(1, k * 2), e.t, c);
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
    const fx = this.run.fx, n = Math.round(16 + r * 0.35);
    fx.ring(x, y, 4, r * 1.1, 0.32, 0xffc060, 3);
    fx.light(x, y, r * 2, 0xff7a2a, 0.45, 0.4);
    // a wall of fire rolls outward, with a slower one behind it
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < n; i++) {
        const a = ((i + j * 0.5) / n) * TAU + rand(-0.08, 0.08), v = r * (j ? 2.4 : 3.9) * rand(0.9, 1.1);
        fx.flame(x + cos(a) * 5, y + sin(a) * 4, cos(a) * v, sin(a) * v * 0.86, rand(0.3, 0.55), r * rand(0.1, 0.16) + 1.5, Fuel.Fire, { drag: 3.6, heat: j ? 1 : 1.3, floor: sin(a) < 0 });
      }
    fx.sparks(x, y, 0, PI, 14, r * 5, 0xffb040, 0xffffff, 0.35);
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
        g.disc(tx, ty, 42, 0xff6a2a, 0.05 + 0.11 * k, true);
        g.ring(tx, ty, 42, 1, 0xff9a4a, 0.3 + k * 0.5);
        g.ring(tx, ty, 42 * (1 - k), 2, 0xffe0a0, 0.6);
        g.ellipse(sx + (tx - sx) * k, sy + (ty - sy) * k + 3, 3, 1.4, 0, 0.35, true);
      },
      over: (g, e) => {
        const k = e.t / e.dur, x = sx + (tx - sx) * k, y = sy + (ty - sy) * k - sin(k * PI) * 46;
        g.quad(x, y, e.t * 16, -3.5, -3, 7, 6, 0x0c0a14);
        g.quad(x, y, e.t * 16, -2.5, -2, 5, 4, 0x6a7a4a);
        g.quad(x, y, e.t * 16, -0.5, -4, 1.5, 2, 0xc8c8d0);
        // the fuse spits
        const fx2 = x + cos(e.t * 16 - PI / 2) * 4, fy2 = y + sin(e.t * 16 - PI / 2) * 4;
        g.glow(fx2, fy2, 10, 0xff9a3a, 0.8);
        g.disc(fx2, fy2, 1.2, 0xffffff);
        if (Math.random() < 0.7) this.run.fx.sparks(fx2, fy2, -PI / 2, 1.4, 1, 70, 0xffc060, 0xffffff, 0.2);
        if (Math.random() < 0.5) this.run.fx.spawn(PK.Smoke, fx2, fy2, 0, -8, 0.45, 0x4a4452, { s: 1.6 });
      },
      end: () => {
        this.boom(tx, ty, 42, 0xff7a2a, 0xffe0a0);
        this.run.fx.shards(tx, ty, 14, 0xb0b0b8, 0x4a4a54, 1.4);
        // red-hot fragments fly past the blast
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + rand(-0.2, 0.2), L = rand(34, 62);
          this.run.fx.tracer(tx + cos(a) * 12, ty + sin(a) * 12, tx + cos(a) * L, ty + sin(a) * L, 0xffb060, 1, rand(0.1, 0.2));
        }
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
        // the ground keeps ringing, streaks of heat climb around the body
        for (let q = 0; q < 2; q++) {
          const u = (e.t * 1.1 + q / 2) % 1;
          g.ring(p.x, p.y + 4, 8 + u * 15, 1.5, 0xffa050, 0.7 * (1 - u) * k, 0.7);
        }
        g.ring(p.x, p.y + 4, 13, 1, 0xffd090, 0.55 * k, 0.7);
        g.glow(p.x, p.y, 26, 0xff7a2a, 0.3 * k);
      },
      upd: (dt) => {
        if (Math.random() < dt * 20) run.fx.spawn(PK.Ember, p.x + rand(-9, 9), p.y + 5, rand(-4, 4), rand(-70, -30), 0.6, 0xff8a3a, { c2: 0xffe0a0 });
        if (Math.random() < dt * 46) {
          const a = rand(0, TAU);
          run.fx.flame(p.x + cos(a) * 11, p.y + 5 + sin(a) * 6, 0, rand(-34, -14), rand(0.3, 0.5), rand(2.6, 4.2), Fuel.Fire, { floor: true, heat: 1 });
        }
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
    // the volley leaves the bow first
    for (let i = 0; i < 9; i++)
      this.later(i * 0.018, () => {
        const x = this.p.x + rand(-5, 5), y = this.p.y - 6, l = (cx - x) * 0.14 + rand(-8, 8);
        run.fx.tracer(x, y, x + l, y - 170, 0xc8ff8a, 1, 0.14);
      });
    this.add(1.9, {
      floor: (g, e) => {
        const k = Math.min(1, e.t * 5, (e.dur - e.t) * 4);
        g.disc(cx, cy, R, 0x5a8a2a, 0.14 * k, true);
        g.ring(cx, cy, R - 4, 7, 0x8ad05a, 0.12 * k);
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
    let landed = false;
    this.add(0.95, {
      upd: (_dt, e) => {
        if (landed || e.t < 0.12) return;
        landed = true;
        this.run.fx.dust(x, y, 2);
        this.run.fx.sparks(x, y, -PI / 2, 1, 2, 90, 0xc8ff8a, 0xffffff, 0.18);
      },
      floor: (g, e) => {
        const f = clamp(e.t / 0.12, 0, 1), q = clamp((e.t - 0.12) / 0.22, 0, 1);
        g.ellipse(x, y, 1 + f * 2.4, 0.6 + f, 0x000000, 0.35 * Math.min(1, (e.dur - e.t) * 3), true);
        if (f >= 1 && q < 1) g.ring(x, y, 2 + q * 7, 1, 0xe8ffb0, 0.7 * (1 - q), 0.6);
      },
      over: (g, e) => {
        const f = clamp(e.t / 0.12, 0, 1), up = (1 - f) * 110, fade = Math.min(1, (e.dur - e.t) * 3);
        // it shivers for a moment where it stuck
        const sh = f < 1 ? 0 : sin(e.t * 90) * 1.6 * Math.exp(-(e.t - 0.12) * 14);
        const hx = x - up * 0.25, hy = y - up, tx = hx - 2.6 + sh, ty = hy - 9;
        if (f < 1) {
          g.beam(hx, hy, hx - 9, hy - 36, 1.6, 0xb8ff7a, 0.35);
          g.glowLine(hx, hy, hx - 8, hy - 32, 4, 0x8ad05a, 0.5);
        }
        g.line(hx, hy, tx, ty, 0x8a6a44, fade);
        g.line(hx + 1, hy, tx + 1, ty, 0xd8b080, fade);
        g.line(tx, ty, tx - 1.6, ty - 3, 0xe8ffb0, fade);
        g.line(tx + 1, ty, tx + 1.4, ty - 3.4, 0x9ad86a, fade);
        if (f >= 1 && e.t < 0.2) g.glow(x, y, 8, 0xe8ffb0, 0.5);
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
          for (let q = 2; q < trail.length; q += 2) {
            const u = q / trail.length;
            g.beam(trail[q - 2], trail[q - 1], trail[q], trail[q + 1], 0.6 + u * 3, mix(0x3a1a8a, 0xa884ff, u), u * 0.6);
          }
          g.ring(s.x, s.y, 5, 1.4, 0xe8dcff, 0.16);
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
            slash(g, ax - dx, ay - dy, bx + dx, by + dy, 3.4 * (1 - after), 0x8a5aff, 1 - after * after);
          } else {
            g.beam(ax, ay, bx, by, 2.4, 0x6a3ae0, 0.4);
            g.line(ax - dx, ay - dy, bx + dx, by + dy, 0xe8dcff, 0.9);
            g.glowLine(ax, ay, bx, by, 5, 0x8a5aff, 0.35);
          }
        }
      },
    });
    this.later(total + 0.2, () => {
      if (!this.puppet) {
        run.g.mono = Math.max(run.g.mono, 0.9);
        run.flash(0.14, 0xb8a0ff);
        run.hitstop(0.1);
      }
      this.shake(7);
      sfx.sheathe();
      sfx.slashHit(true);
      for (const e of path) {
        if (e.dead) continue;
        const a = rand(0, TAU);
        for (const o of [0, 1.3]) run.fx.tracer(e.x - cos(a + o) * 24, e.y - sin(a + o) * 24, e.x + cos(a + o) * 24, e.y + sin(a + o) * 24, 0xa884ff, 1.6, 0.18);
        run.fx.sparks(e.x, e.y, a, 0.5, 9, 230, 0xc8a8ff, 0xffffff, 0.3);
        run.fx.ring(e.x, e.y, 3, 22, 0.25, 0xa884ff, 2);
        for (let q = 0; q < 5; q++) run.fx.spawn(PK.Smoke, e.x + rand(-6, 6), e.y + rand(-6, 6), rand(-30, 30), rand(-30, 6), rand(0.4, 0.8), 0x2a1a52, { s: rand(2, 4) });
        this.hit(e, 3.8, cos(a) * 60, sin(a) * 60, { crit: true });
      }
    });
  }

  // ---------------- berserker ----------------
  private whirl() {
    const p = this.p, run = this.run, R = 38;
    let tk = 0, snd = 0, fire = 0;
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
        // both edges are hot enough to leave fire behind
        fire += dt * 130;
        while (fire > 1) {
          fire--;
          const b = a - rand(0, 0.3) + (Math.random() < 0.5 ? PI : 0), r = R * rand(0.72, 1);
          run.fx.flame(p.x + cos(b) * r, p.y + sin(b) * r, -sin(b) * 90 + cos(b) * 30, cos(b) * 90 + sin(b) * 30, rand(0.18, 0.36), rand(2.4, 4), Fuel.Fire, { heat: 1.05, drag: 4 });
        }
        if (Math.random() < 0.3) run.fx.spawn(PK.Ember, p.x + cos(a) * R, p.y + sin(a) * R, -sin(a) * 120, cos(a) * 120, 0.45, 0xff5a2a, { c2: 0xffe0a0 });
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
          wake(g, p.x, p.y, 11, R * k, b, 2.3, 0xffd8b0, 0xd8201a, k);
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
        run.fx.shards(x, y, 6, 0x9a7058, 0x4a3428, 1.2);
        run.fx.light(x, y, 34, 0xff5a2a, 0.7, 0.3);
        // magma spurts out of the crack
        for (let q = 0; q < 9; q++) run.fx.flame(x + rand(-7, 7), y + rand(-2, 4), rand(-26, 26), rand(-150, -50), rand(0.3, 0.6), rand(3, 5.4) * big, Fuel.Fire, { heat: 1.3, drag: 3 });
        run.fx.sparks(x, y, -PI / 2, 0.7, 5, 200, 0xff9a3a, 0xffffff, 0.45);
        this.shake(4);
        sfx.play('slam2', { vol: 0.5, rate: rand(0.8, 1.1), gate: 40 });
        // three slabs, back to front
        const slabs = [0, 1, 2].map((q) => ({ dx: (q - 1) * 7.5 + (hash2(seed, q) - 0.5) * 4, dy: q === 1 ? 4 : hash2(q, seed) * 3 - 1, w: 4.4 + hash2(q + 3, seed) * 2, h: (q === 1 ? 21 : 13) + hash2(seed, q + 7) * 8, d: hash2(q, seed + 2) * 0.05 })).sort((u, v) => u.dy - v.dy);
        this.add(1.4, {
          floor: (g, e) => scorched(g, x, y + 2, 17 * big, (1 - e.t / e.dur) * 1.5, Math.min(1, (e.dur - e.t) * 2), e.t, 0xff5a1a),
          over: (g, e) => {
            for (const b of slabs) {
              const q = e.t - b.d;
              if (q <= 0) continue;
              // up past its height, settle, then sink back
              const up = q < 0.09 ? ease.outCubic(q / 0.09) * 1.18 : q < 0.2 ? 1.18 - 0.18 * ((q - 0.09) / 0.11) : 1 - ease.inQuad(clamp((q - 0.85) / 0.45, 0, 1));
              const H = b.h * big * up, bx = x + b.dx, by = y + b.dy, w = b.w * big, lean = b.dx * 0.42 + cos(aim) * 6;
              if (H < 2) continue;
              const tx = bx + lean, ty = by - H, mx = bx + lean * 0.35 + w * 0.15, my = by - H * 0.45;
              g.poly([bx - w - 1, by + 2, bx + w + 1, by + 2, bx + w * 0.8 + lean * 0.5 + 1, by - H * 0.55, tx + 1, ty - 1.6, tx - 1.4, ty - 0.6, bx - w * 0.8 + lean * 0.4 - 1, by - H * 0.45], 0x0c0a14);
              g.poly([bx - w, by + 1, mx, by + 1, mx, my, tx, ty, bx - w * 0.8 + lean * 0.4, by - H * 0.45], 0x8a6452);
              g.poly([mx, by + 1, bx + w, by + 1, bx + w * 0.8 + lean * 0.5, by - H * 0.55, tx, ty, mx, my], 0x4a322c);
              g.line(bx - w * 0.8 + lean * 0.4, by - H * 0.45, tx, ty, 0xc89a7c);
              // the foot is still molten, cooling upward
              const hot = Math.max(0, 1 - q / 0.9);
              g.line(mx, by, mx, by - H * 0.42 * hot, mix(0x6a2a1a, 0xffc050, hot));
              g.line(bx - w + 1, by + 1, bx + w - 1, by + 1, 0xff8a2a, hot);
              g.glow(bx, by, 11, 0xff5a1a, 0.4 * hot);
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
          for (let q = 0; q < 10; q++) {
            const b = (q / 10) * TAU, v = rand(50, 120);
            run.fx.flame(tx, ty, cos(b) * v, sin(b) * v * 0.8 - 20, rand(0.25, 0.5), rand(3, 5), Fuel.Acid, { heat: 1, drag: 5 });
          }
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
          this.run.fx.flame(x + cos(a) * r, y + sin(a) * r * 0.8, rand(-6, 6), rand(-14, -4), rand(0.6, 1), rand(3, 5), Fuel.Acid, { heat: 0.3 });
        }
      },
      floor: (g, e) => {
        const k = Math.min(1, e.t * 6, (e.dur - e.t) * 1.5);
        liquid(g, x, y, R * (0.3 + 0.7 * ease.outCubic(Math.min(1, e.t * 5))), seed, e.t, k, [0x14502a, 0x2f9a3a, 0x7ae85a, 0xe0ffa0]);
        // bubbles swell and pop
        for (let i = 0; i < 6; i++) {
          const ph = (e.t * 0.9 + hash2(i, seed + 3)) % 1, cyc = Math.floor(e.t * 0.9 + hash2(i, seed + 3));
          const a = hash2(i + cyc * 7, seed) * TAU, r = hash2(i, seed + cyc) * R * 0.7 * k;
          const bx = x + cos(a) * r, by = y + sin(a) * r * 0.8;
          if (ph < 0.85) {
            g.disc(bx, by, ph * 3.4, 0x4ac840, 0.9 * k);
            g.ring(bx, by, ph * 3.4, 1, 0xc8ff9a, 0.9 * k);
            g.px(bx - ph, by - ph, 0xffffff, k);
          } else g.ring(bx, by, 4 + (ph - 0.85) * 20, 1, 0xf0ffd0, (1 - ph) * 5 * k);
        }
        g.glow(x, y, R * 1.4, 0x4aff4a, 0.12 * k);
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
        g.ring(x, y, r - 9, 18, 0xffc83a, 0.22 * a);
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
            // the metal closes over it, then holds
            const f = Math.min(1, (q.dur - q.t) * 4), r = (e.r + 2.5) * (q.t < 0.12 ? 0.3 + 0.8 * (q.t / 0.12) : q.t < 0.2 ? 1.1 - (q.t - 0.12) * 1.25 : 1);
            g.poly(gon(e.x, e.y - e.z, r + 1, 8, rot), 0x5a3a08, 0.9 * f);
            g.poly(gon(e.x, e.y - e.z, r, 8, rot), 0xe8a82a, 0.95 * f);
            g.poly(gon(e.x - 1, e.y - e.z - 1, r * 0.72, 8, rot), 0xffd65a, 0.95 * f);
            // a sheen slides across the metal
            const s = ((q.t * 1.3) % 1) * 2 - 1;
            g.line(e.x + s * r - 2, e.y - e.z + r * 0.6, e.x + s * r + 2, e.y - e.z - r * 0.6, 0xffffff, 0.8 * f * (1 - Math.abs(s)));
            g.glow(e.x, e.y - e.z, r * 1.8, 0xffc23a, 0.3 * f);
          },
          end: () => {
            run.fx.shards(e.x, e.y, 12, 0xffe08a, 0xb87a1a, 1);
            run.fx.ring(e.x, e.y, 2, e.r + 12, 0.25, 0xffe08a, 2);
          },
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
            g.ellipse(x, y, 18 * w, 8 * w, 0xffe08a, 0.6, true);
            g.ellipse(x, y, 11 * w, 4.6 * w, 0xffffff, 0.9, true);
            // rings of light run down the pillar
            for (let i = 0; i < 4; i++) {
              const u = (q.t * 2.4 + i / 4) % 1;
              g.ring(x, y - 150 * (1 - u), 13 * w, 1.4, 0xfff4c8, 0.8 * w * u, 0.36);
            }
          },
        });
        this.later(0.35, () => {
          this.area(x, y, 19, 3, 60, { stun: 0.8 });
          run.fx.ring(x, y, 4, 28, 0.35, 0xfff0b0, 3);
          for (let q = 0; q < 14; q++) run.fx.spawn(PK.Mote, x + rand(-10, 10), y + rand(-5, 5), rand(-20, 20), rand(-90, -30), rand(0.4, 0.9), 0xffe08a, { c2: 0xffffff });
          for (let q = 0; q < 14; q++) {
            const b = (q / 14) * TAU, v = rand(60, 110);
            run.fx.flame(x + cos(b) * 5, y + sin(b) * 3, cos(b) * v, sin(b) * v * 0.6 - 14, rand(0.3, 0.6), rand(3, 5), Fuel.Holy, { heat: 1.1, drag: 4, floor: sin(b) < 0 });
          }
          this.scar(x, y, 15, 0xffc850);
          run.fx.light(x, y, 60, 0xffd878, 0.8, 0.3);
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
        g.disc(x, y, r, 0xffe8a0, 0.1, true);
        g.ring(x, y, r - 5, 10, 0xffd878, 0.12 * k);
        // light washes outward over the floor
        const u = (e.t * 0.55) % 1;
        g.ring(x, y, r * u, 5, 0xfff0c0, 0.22 * k * (1 - u));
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
          g.line(sx, sy - 14 - d, sx, sy - 2 - d, 0xffd878, k);
          g.glow(sx, sy - 9 - d, 14, 0xffe08a, 0.5 * k);
          flameTongue(g, sx, sy + 3, 6, 9 * k, e.t, i + 3, Fuel.Holy);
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
            g.ellipse(x, y, 15 * k, 6.5 * k, 0x6ac8ff, 0.7, true);
            g.ellipse(x, y, 9 * k, 3.8 * k, 0xffffff, 0.95, true);
            g.glow(x, y, 40, 0x6ac8ff, 0.7 * k);
          },
        });
        this.area(x, y, 22, 3.1, 110, { stun: 0.5 });
        run.fx.ring(x, y, 3, 30, 0.28, 0xbfe8ff, 2);
        run.fx.sparks(x, y, 0, PI, 16, 260, 0x6ac8ff, 0xffffff, 0.3);
        this.scar(x, y, 16, 0x4aa8ff);
        // the charge keeps crawling over the ground
        this.add(0.7, {
          floor: (g, q) => {
            const k = 1 - q.t / q.dur;
            for (let j = 0; j < 4; j++) {
              if (Math.random() < 0.35) continue;
              const b = rand(0, TAU), L = rand(10, 26) * (0.5 + 0.5 * k);
              boltLine(g, x, y, x + cos(b) * L, y + sin(b) * L * 0.75, 3, 0x6ac8ff, k, false);
            }
          },
        });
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
        g.ring(p.x, p.y + 2, 82, 1, 0x3a8ac8, 0.35 * k);
        g.ring(p.x, p.y + 2, 77, 10, 0x3a8ac8, 0.06 * k);
        // arcs jump along the rim
        for (let q = 0; q < 2; q++) {
          const a = rand(0, TAU), b = a + rand(0.2, 0.45);
          boltLine(g, p.x + cos(a) * 82, p.y + 2 + sin(a) * 82, p.x + cos(b) * 82, p.y + 2 + sin(b) * 82, 3, 0x4aa8ff, 0.7 * k, false);
        }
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
        g.glow(x, y, R * 1.4, 0x2aff8a, 0.3 * k);
        // grave candles on the rim, the far ones first
        for (let i = 0; i < 10; i++) {
          const a = -PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TAU / 10);
          flameTongue(g, x + cos(a) * R * k, y + sin(a) * R * k + 1, 7, 15 * k, e.t, i, Fuel.Soul);
        }
      },
    });
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU - PI / 2;
      const s = { x: x + cos(a0) * 30, y: y + sin(a0) * 30, face: a0, cd: rand(0.1, 0.4), swing: 1, hop: rand(0, 6) };
      this.later(0.15 + i * 0.07, () => {
        run.fx.dust(s.x, s.y + 3, 6);
        run.fx.ring(s.x, s.y, 2, 14, 0.3, 0x5affa8, 2);
        run.fx.shards(s.x, s.y, 5, 0x4a4438, 0x2a2620, 0.8);
        for (let q = 0; q < 8; q++) run.fx.flame(s.x + rand(-5, 5), s.y + 4, rand(-12, 12), rand(-90, -30), rand(0.3, 0.6), rand(2.6, 4.4), Fuel.Soul, { heat: 1.2 });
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
            for (let q = 0; q < 7; q++) run.fx.flame(s.x + rand(-4, 4), s.y + rand(-4, 4), rand(-20, 20), rand(-60, -20), rand(0.3, 0.6), rand(2.4, 4), Fuel.Soul);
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
      let tgt: Enemy | null = null, acc = 0;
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
          acc += dt * 42;
          if (acc > 1) {
            acc--;
            run.fx.flame(s.x, s.y, s.vx * 0.12 + rand(-8, 8), s.vy * 0.12 + rand(-8, 8), rand(0.2, 0.38), rand(3, 4.4), Fuel.Soul, { heat: 1 });
          }
        },
        over: (g, e) => {
          for (let q = 2; q < trail.length; q += 2) {
            const k = q / trail.length;
            g.beam(trail[q - 2], trail[q - 1], trail[q], trail[q + 1], k * 3.4, mix(0x0a4a30, 0x5affa8, k), k * 0.7);
          }
          // a wisp: a pointed head with a pale heart
          const w = sin(e.t * 26) * 0.5, d = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / d, uy = s.vy / d;
          g.tri(s.x - uy * 3.4, s.y + ux * 3.4, s.x + uy * 3.4, s.y - ux * 3.4, s.x - ux * 11, s.y - uy * 11, 0x2fc884, 0.8);
          g.disc(s.x, s.y, 3.7 + w, 0x7affbc);
          g.disc(s.x + ux, s.y + uy, 2.1, 0xffffff);
          g.glow(s.x, s.y, 13, 0x3aff9a, 0.55);
        },
        end: () => {
          if (tgt && !tgt.dead) this.area(s.x, s.y, 15, 2, 70);
          run.fx.ring(s.x, s.y, 2, 18, 0.25, 0x9affc8, 2);
          run.fx.sparks(s.x, s.y, 0, PI, 6, 150, 0x5affa8, 0xffffff, 0.3);
          run.fx.fireball(s.x, s.y, 13, Fuel.Soul, 0.45);
          run.fx.light(s.x, s.y, 34, 0x3aff9a, 0.9, 0.18);
          this.shake(1.5);
          sfx.play('kill1', { vol: 0.5, rate: 1.3, gate: 50 });
        },
      });
    }
  }

  // ---------------- dragoon ----------------
  private breath() {
    const p = this.p, run = this.run, L = 98, W = 0.46, T0 = 0.14;
    let tk = 0, acc = 0, snd = 0, rest = 0, dir = p.swordAim;
    this.add(1.64, {
      upd: (dt, e) => {
        // the head swings round to the aim, it does not jump there
        const turn = angDiff(dir, p.swordAim);
        dir += clamp(turn, -4.5 * dt, 4.5 * dt);
        const a = dir, c = cos(a), n = sin(a);
        if (e.t < T0) {
          // a breath in: sparks are drawn to the mouth
          const b = a + rand(-1, 1), d = rand(16, 34);
          if (Math.random() < 0.8) run.fx.spawn(PK.Ember, p.x + cos(b) * d, p.y + sin(b) * d, -cos(b) * d * 7, -sin(b) * d * 7, 0.13, 0xff8a2a, { c2: 0xffe8a0, drag: 0.5 });
          return;
        }
        if (e.t < e.dur - 0.12) {
          acc += dt * 330;
          while (acc > 1) {
            acc--;
            // a white-hot jet down the middle, slower rolling fire around it
            const core = Math.random() < 0.34, b = a + rand(-1, 1) * W * (core ? 0.36 : 1.05), v = core ? rand(290, 360) : rand(190, 340);
            run.fx.flame(p.x + c * 9, p.y + n * 9, cos(b) * v + p.vx * 0.4, sin(b) * v + p.vy * 0.4, core ? rand(0.24, 0.34) : rand(0.36, 0.58), core ? rand(4.5, 6.5) : rand(8, 12.5), Fuel.Fire, { heat: core ? 0.75 : 0.6, drag: core ? 1 : 2.2 });
          }
          if (Math.random() < dt * 60) {
            const b = a + rand(-W, W), v = rand(220, 340);
            run.fx.spawn(PK.Ember, p.x + c * 9, p.y + n * 9, cos(b) * v, sin(b) * v, rand(0.5, 0.9), 0xff7a1a, { c2: 0xffe8a0, drag: 2 });
          }
        }
        if (Math.random() < dt * 16) {
          const b = a + rand(-W, W);
          run.fx.spawn(PK.Smoke, p.x + cos(b) * L, p.y + sin(b) * L, c * 30, n * 30 - 24, rand(0.7, 1.2), 0x2a2226, { s: rand(4, 7), drag: 2 });
        }
        // where it licks the floor, the floor keeps burning
        rest -= dt;
        if (rest <= 0) {
          rest = 0.11;
          const b = a + rand(-W, W) * 0.9, d = rand(0.45, 0.95) * L;
          this.embers(p.x + cos(b) * d, p.y + sin(b) * d, rand(7, 11));
        }
        snd -= dt;
        if (snd <= 0) {
          snd = 0.25;
          sfx.foley('vent', 0.7, 0.7);
        }
        tk -= dt;
        if (tk <= 0) {
          tk = this.run.coop ? 0.3 : 0.15;
          for (const v of this.foes(p.x, p.y, L)) {
            if (Math.abs(angDiff(a, Math.atan2(v.y - p.y, v.x - p.x))) > W + 0.15) continue;
            this.hit(v, 6 * tk, c * 45, n * 45);
          }
          this.shake(2);
        }
      },
      floor: (g, e) => {
        // the light it throws ahead of itself
        const a = dir, k = clamp((e.t - T0) * 8, 0, 1) * Math.min(1, (e.dur - e.t) * 5);
        g.glow(p.x + cos(a) * L * 0.55, p.y + sin(a) * L * 0.55, L * 0.85, 0xff5a14, 0.42 * k);
      },
      over: (g, e) => {
        const a = dir, u = clamp(e.t / T0, 0, 1), k = Math.min(1, (e.dur - e.t) * 6);
        const mx = p.x + cos(a) * 9, my = p.y + sin(a) * 9;
        g.disc(mx, my, 1 + u * 2 + rand(0, 0.6), 0xfff6cc, k);
        g.glow(mx, my, 9 + u * 9, 0xffa030, 0.8 * k * u);
      },
    });
  }
  /** a patch of floor that burns for a moment and goes out */
  private embers(x: number, y: number, r: number) {
    const seed = rand(0, 99), n = 3;
    this.add(rand(1, 1.5), {
      floor: (g, e) => {
        const k = Math.min(1, e.t * 8, (e.dur - e.t) * 1.8);
        scorched(g, x, y, r, k, Math.min(1, (e.dur - e.t) * 3), e.t);
        for (let i = 0; i < n; i++) flameTongue(g, x + (i - 1) * r * 0.42 + (hash2(seed, i) - 0.5) * 4, y + (i === 2 ? 3 : i), r * (i === 1 ? 1.25 : 0.8), r * (i === 1 ? 1.9 : 0.9 + hash2(i, seed) * 0.5) * k, e.t, seed + i * 7, Fuel.Fire);
      },
    });
  }

  private dive() {
    const p = this.p, run = this.run, sx = p.x, sy = p.y, [tx, ty] = this.crowd(165, 50), T = 0.75;
    run.fx.dust(sx, sy + 4, 16);
    run.fx.ring(sx, sy, 4, 26, 0.3, 0xffe080, 2);
    sfx.dash();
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
        // on the way down the whole body is alight
        const fall = k > 0.78;
        for (let q = 0; q < (fall ? 4 : 1); q++)
          run.fx.flame(p.x + rand(-6, 6), p.y - p.lift + rand(-4, 6), rand(-16, 16), fall ? rand(-150, -60) : rand(10, 60), rand(0.25, 0.45), fall ? rand(5, 8) : rand(3, 4.6), Fuel.Fire, { heat: fall ? 1.2 : 0.9 });
        if (Math.random() < 0.4) run.fx.spawn(PK.Ember, p.x + rand(-5, 5), p.y - p.lift, rand(-14, 14), rand(10, 50), 0.6, 0xff7a1a, { c2: 0xffe8a0 });
      },
      floor: (g, e) => {
        const k = e.t / T;
        g.disc(tx, ty, 56, 0xff4a1a, 0.05 + 0.07 * k, true);
        g.disc(tx, ty, 56 * k, 0xff4a1a, 0.13, true);
        g.ring(tx, ty, 56, 1, 0xffb060, 0.8);
        // the shadow gathers under the dive
        g.ellipse(tx, ty, 6 + 14 * k, 4 + 9 * k, 0x000000, 0.35 * k, true);
      },
      over: (g) => {
        g.glow(p.x - 16, p.y - p.lift - 4, 22, 0xff6a1a, 0.45);
        g.glow(p.x + 16, p.y - p.lift - 4, 22, 0xff6a1a, 0.45);
      },
      end: () => {
        p.lift = 0;
        const x = this.puppet ? tx : p.x, y = this.puppet ? ty : p.y;
        if (!this.puppet) {
          p.inv = Math.max(p.inv, 0.5);
          run.hitstop(0.09);
          run.flash(0.16, 0xffc080);
        }
        this.boom(x, y, 56, 0xff6a1a, 0xffe080, 1.4);
        this.fireRing(x, y, 60);
        run.fx.shards(x, y, 18, 0x8a6a50, 0x3a2a24, 1.5);
        sfx.slam();
        this.shake(10);
        this.area(x, y, 56, 4.6, 260, { stun: 1 });
        let tk = 0.3;
        // where the fires stand: thick in the middle, sorted so the near ones overlap the far
        const beds = Array.from({ length: 24 }, (_, i) => {
          const a = i * 2.4 + rand(-0.3, 0.3), r = Math.sqrt((i + 0.6) / 24) * 40;
          return { dx: cos(a) * r, dy: sin(a) * r * 0.84, w: rand(8, 13) * (1.15 - r / 90), h: rand(13, 24) * (1.2 - r / 62), s: rand(0, 99), out: rand(0, 0.9), on: r / 190 };
        }).sort((u, v) => u.dy - v.dy);
        const burnBed = (g: Gfx, e: Ent, front: boolean) => {
          for (const b of beds) {
            if (y + b.dy > p.y + 5 !== front) continue;
            const f = clamp((e.t - b.on) * 7, 0, 1) * clamp((e.dur - b.out - e.t) * 1.6, 0, 1);
            if (f > 0.05) flameTongue(g, x + b.dx, y + b.dy, b.w * (0.5 + 0.5 * f), b.h * f, e.t, b.s, Fuel.Fire);
          }
        };
        this.add(3, {
          upd: (dt, e) => {
            tk -= dt;
            if (tk <= 0) {
              tk = this.tick * 2;
              this.area(x, y, 42, 1.1 * tk, 0);
            }
            if (Math.random() < dt * 34 * Math.min(1, e.dur - e.t)) {
              const a = rand(0, TAU), r = Math.sqrt(Math.random()) * 40;
              run.fx.spawn(PK.Ember, x + cos(a) * r, y + sin(a) * r * 0.85, rand(-8, 8), rand(-60, -25), rand(0.5, 1.1), 0xff7a1a, { c2: 0xffe8a0 });
            }
            if (Math.random() < dt * 7) run.fx.spawn(PK.Smoke, x + rand(-28, 28), y + rand(-28, 10), rand(-6, 6), rand(-34, -18), rand(0.9, 1.5), 0x241e22, { s: rand(4, 7), drag: 1 });
          },
          floor: (g, e) => {
            const f = Math.min(1, e.dur - e.t);
            scorched(g, x, y, 46, f * 1.2, f, e.t);
            g.glow(x, y, 62, 0xff5a1a, (0.26 + rand(0, 0.05)) * f);
            burnBed(g, e, false);
          },
          over: (g, e) => burnBed(g, e, true),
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
        // time breaks like glass
        const cr = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * TAU + rand(-0.15, 0.15), L: rand(70, 170), b: rand(-0.35, 0.35) }));
        this.add(0.5, {
          over: (g, q) => {
            const u = q.t / q.dur, k = 1 - u;
            cr.forEach((c, i) => {
              const m = c.L * 0.45 * Math.min(1, u * 9), n = c.L * Math.min(1, u * 6), nx = cr[(i + 1) % cr.length];
              const ax = x + cos(c.a) * m, ay = y + sin(c.a) * m;
              g.line(x, y, ax, ay, 0xffffff, k);
              g.line(ax, ay, x + cos(c.a + c.b * 0.5) * n, y + sin(c.a + c.b * 0.5) * n, 0xbff8f0, k);
              g.line(ax, ay, x + cos(nx.a) * nx.L * 0.45 * Math.min(1, u * 9), y + sin(nx.a) * nx.L * 0.45 * Math.min(1, u * 9), 0x7ae8e0, 0.7 * k);
            });
          },
        });
        run.fx.shards(x, y, 26, 0xe8fffc, 0x7ae8e0, 1.9);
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
    let last = n + 1, lx = 1e9, ly = 1e9;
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
            // standing still must not pile the light up in one spot
            if (Math.hypot(bx - lx, by - ly) < 9) return;
            lx = bx;
            ly = by;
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
          for (let q = 0; q < 5; q++) run.fx.flame(x + rand(-4, 4), y + 1, rand(-34, 34), rand(-90, -20), rand(0.22, 0.42), rand(2.4, 4), Fuel.Blood, { heat: 0.95, drag: 4 });
          const H = rand(24, 34), lean = cos(a) * 8 + rand(-2, 2);
          this.add(0.9, {
            floor: (g, e) => {
              const f = Math.min(1, (e.dur - e.t) * 3);
              g.ellipse(x, y + 1, 8, 4, 0x4a0010, 0.7 * f, true);
              g.ellipse(x, y + 1, 4.5, 2.2, 0xc8102a, 0.6 * f, true);
            },
            over: (g, e) => {
              const up = e.t < 0.07 ? (e.t / 0.07) * 1.2 : e.t < 0.16 ? 1.2 - ((e.t - 0.07) / 0.09) * 0.2 : 1, f = Math.min(1, (e.dur - e.t) * 4), h = H * up;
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
              // a gleam runs up the shaft
              const s1 = clamp((e.t - 0.12) * 4, 0, 1);
              if (s1 > 0 && s1 < 1) g.disc(x + lean * s1, y - h * s1, 1.3, 0xffe0e4);
              g.glowLine(x, y, tx, ty, 6, 0xff1a3a, 0.4 * f);
            },
            end: () => {
              // it falls apart into blood
              for (let q = 0; q < 6; q++) run.fx.spawn(PK.Shard, x + (lean * q) / 6, y, rand(-14, 14), rand(-8, 8), rand(0.4, 0.7), 0xe01a34, { c2: 0x7a0a18, z: (H * q) / 6, vz: rand(-10, 30), g: 420, s: rand(1, 2) });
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
        // red mist crawls around the feet
        if (Math.random() < dt * 30) {
          const a = rand(0, TAU), r = rand(8, 26);
          run.fx.flame(p.x + cos(a) * r, p.y + 5 + sin(a) * r * 0.6, -sin(a) * 26, cos(a) * 14, rand(0.5, 0.9), rand(3.5, 6), Fuel.Blood, { heat: 0.5, floor: true });
        }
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
    const run = this.run, p = this.p, [x, y] = this.crowd(150, 60), F = 0.32;
    // a seed of dark matter is thrown there first
    const sx = p.x, sy = p.y - 4;
    sfx.play('charge', { vol: 0.8, rate: 0.4 });
    this.add(F, {
      over: (g, e) => {
        for (let i = 7; i >= 0; i--) {
          const u = clamp(e.t / F - i * 0.05, 0, 1), k = 1 - i / 8;
          const qx = sx + (x - sx) * u, qy = sy + (y - sy) * u - sin(u * PI) * 26;
          if (i) g.disc(qx, qy, 1 + 2.4 * k, gas(0.2 + 0.5 * k), 0.75 * k);
          else {
            g.warp(qx, qy, 16, (d, o) => { o[0] = d - (30 / d) * (1 - d / 16); });
            g.ring(qx, qy, 5, 1.4, 0xffe8c0);
            g.hole(qx, qy, 4);
            g.glow(qx, qy, 18, 0x9a6aff, 0.5);
          }
        }
      },
      end: () => this.openHole(x, y),
    });
    run.fx.ring(sx, sy, 16, 3, 0.2, 0xc8a8ff, 2);
  }

  private openHole(x: number, y: number) {
    const run = this.run, D = 2.7, R = 92, W = 84;
    const solo = !run.coop;
    let tk = 0, near: Enemy[] = [], fed = 0;
    run.fx.flare(x, y, 13, 0xffffff, 0.1);
    this.shake(5);
    sfx.foley('ignite', 0.7, 0.45);
    /** radius of the horizon over the hole's life: snaps open, swells as it feeds, shudders, falls in */
    const size = (t: number) => {
      const u = clamp(t / 0.5, 0, 1), left = D - t;
      let r = 13 * ease.outBack(u) + 3.5 * clamp((t - 0.5) / 1.7, 0, 1) + fed + 0.5 * sin(t * 11);
      if (left < 0.5) r = (r + sin(t * 95) * 0.9) * (left > 0.28 ? 1 + (0.5 - left) * 0.9 : 1.2 * Math.pow(left / 0.28, 1.6));
      return Math.max(0, r);
    };
    this.add(D, {
      upd: (dt, e) => {
        this.sweepShots(x, y, 24);
        fed *= Math.exp(-dt * 4);
        // whatever dies on the way down is drawn out into a thread
        for (const v of near)
          if (v.dead) {
            fed = Math.min(4, fed + 1.6);
            this.thread(x, y, v.x, v.y, v.spec.color);
          }
        near = this.foes(x, y, R);
        if (solo && !this.puppet)
          for (const v of near) {
            if (v.boss || v.type === 'dummy') continue;
            const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy) || 1, c = clamp(1 - d / R, 0, 1);
            // a steady fall that quickens and curls near the middle
            const k = (Math.min(1, e.t * 2.5) * dt) / Math.pow(v.spec.mass, 0.45);
            const fall = (62 + 95 * c) * clamp((d - 3) / 10, 0, 1), spin = 22 + 120 * c * clamp(d / 14, 0, 1);
            v.x += ((dx / d) * fall - (dy / d) * spin) * k;
            v.y += ((dy / d) * fall + (dx / d) * spin) * k;
          }
        tk -= dt;
        if (tk <= 0) {
          tk = solo ? 0.28 : 0.35;
          for (const v of near) {
            const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy) || 1;
            // online the server moves them, so there the pull travels as knockback
            const f = solo ? 0 : Math.min(d, 70 * tk + 6) * 8;
            this.hit(v, 1.5 * tk, (dx / d) * f - (dy / d) * f * 0.45, (dy / d) * f + (dx / d) * f * 0.45);
          }
        }
        if (Math.random() < dt * 40) {
          const a = rand(0, TAU), r = rand(55, R), v = r * 2.2;
          run.fx.spawn(PK.Star, x + cos(a) * r, y + sin(a) * r, -cos(a) * v - sin(a) * v * 0.8, -sin(a) * v + cos(a) * v * 0.8, 0.42, Math.random() < 0.5 ? 0xffc878 : 0xc8a8ff, { s: rand(1, 2.2), drag: 0.5 });
        }
        this.shake(e.t > D - 0.5 ? 4.5 : 1.1);
      },
      floor: (g, e) => {
        const left = D - e.t, k = Math.min(1, e.t * 3);
        // the room loses its light to it
        g.rectBlend(-g.ox, -g.oy, g.w, g.h, 0x05030f, (0.34 + 0.3 * clamp(1 - left / 0.5, 0, 1)) * k);
        // gas streams in along spiral arms
        for (let arm = 0; arm < 5; arm++)
          for (let i = 0; i < 46; i++) {
            const u = (i / 46 + hash2(arm, 7) + e.t * 0.55) % 1, d = R * Math.pow(1 - u, 0.8) + 8;
            const a = (arm / 5) * TAU + 2.7 * Math.log(R / d) + e.t * 1.6 + (hash2(i, arm) - 0.5) * 0.3;
            const f = Math.min(1, u * 4) * k;
            g.px(x + cos(a) * d, y + sin(a) * d * 0.86, gas(0.15 + u * 0.55), 0.85 * f);
            if (i % 3 === 0) g.px(x + cos(a - 0.05) * (d + 1.5), y + sin(a - 0.05) * (d + 1.5) * 0.86, gas(0.1 + u * 0.35), 0.6 * f);
          }
        // torn-up floor tumbles after it
        for (let i = 0; i < 16; i++) {
          const T = 0.8 + hash2(i, 3) * 0.6, q = e.t / T + hash2(i, 9), n = Math.floor(q), u = q - n;
          if (n < 1 && e.t < 0.15) continue;
          const r0 = 48 + hash2(i, n + 20) * 42, d = r0 * (1 - u * u) + 6, a = hash2(n, i + 40) * TAU + u * u * 3.4;
          const px = x + cos(a) * d, py = y + sin(a) * d * 0.86 - sin(Math.min(1, u * 1.6) * PI) * 5;
          const z = (2.6 - 1.6 * u) * Math.min(1, u * 6), len = z * (1 + u * u * 3.5);
          g.disc(px, y + sin(a) * d * 0.86 + 3, z * 0.8, 0x000000, 0.35, true);
          // stretched toward the middle the closer it gets
          const ang = u > 0.55 ? a : a + e.t * (5 + i);
          g.quad(px, py, ang, -len, -z * 0.6, len * 2, z * 1.2, mix(0x4a4468, 0xffb070, u * u));
          g.quad(px, py, ang, -len, -z * 0.6, len * 2, 1, mix(0x8a84b0, 0xffe8c0, u));
        }
      },
      over: (g, e) => {
        const t = e.t, r = size(t), left = D - t, k = clamp(r / 15, 0, 1.3);
        // gravity bends everything behind it, with ripples running inward
        const pull = r * r * 2.1, tw = 1.5 * k;
        g.warp(x, y, W, (d, o) => {
          const f = 1 - d / W;
          o[0] = d - (pull / d) * f * f + sin(d * 0.32 + t * 13) * 1.5 * f * k;
          o[1] = -tw * f * f * f;
          o[2] = 1 - 0.55 * k * f * f;
        });
        // it opens flat like a whirlpool, then the disk tips over and keeps wobbling
        const tip = ease.outCubic(clamp((t - 0.08) / 0.6, 0, 1));
        const inc = 0.95 + (0.27 - 0.95) * tip + 0.05 * sin(t * 1.9) * tip, roll = -0.32 + 0.16 * sin(t * 1.3) + (1 - tip) * 1.2;
        const hot = Math.min(1, t * 4) * (1 + 0.12 * sin(t * 17) + clamp(1 - left / 0.5, 0, 1) * 0.5);
        // well fed, it spits jets from its poles
        const j = clamp((t - 0.9) / 0.5, 0, 1) * clamp(left / 0.3, 0, 1);
        if (j > 0)
          for (let s = -1; s <= 1; s += 2) {
            const ux = -sin(roll) * -s, uy = cos(roll) * -s, L = (46 + 7 * sin(t * 23 + s)) * j;
            const tx = x + ux * L, ty = y + uy * L, nx = -uy, ny = ux;
            for (const [w, c, a] of [[4.2, 0x6a3af0, 0.4], [2.4, 0xb88aff, 0.65], [1, 0xffffff, 0.95]] as const)
              g.tri(x + nx * w, y + ny * w, x - nx * w, y - ny * w, tx, ty, c, a * j, true);
            for (let i = 0; i < 3; i++) {
              const u = (t * 2.6 + i / 3) % 1;
              g.disc(x + ux * L * u, y + uy * L * u, 2.2 * (1 - u * 0.7), 0xffffff, 0.8 * j);
            }
            g.glowLine(x + ux * r, y + uy * r, tx, ty, 11, 0x8a5aff, 0.42 * j);
          }
        for (let i = 0; i < 6; i++) g.glow(x + cos((i / 6) * TAU) * r * 3.2, y + sin((i / 6) * TAU) * r * 2.3, r * 2, 0x6a3aff, 0.2 * hot);
        blackHoleBody(g, x, y, r, t * (1 + clamp(1 - left / 0.5, 0, 1) * 0.12), inc, roll, hot);
        // the opening tears a ring through space
        if (t < 0.45) g.ring(x, y, 12 + t * 190, 2, 0xe8d8ff, 0.8 * (1 - t / 0.45));
      },
      end: () => this.singularity(x, y),
    });
  }

  /** something that died near the hole, pulled into a glowing thread */
  private thread(x: number, y: number, x0: number, y0: number, c: number) {
    const a0 = Math.atan2(y0 - y, x0 - x), d0 = Math.max(10, Math.hypot(x0 - x, y0 - y)), T = 0.45;
    this.add(T, {
      over: (g, e) => {
        let px = 0, py = 0;
        for (let i = 0; i <= 10; i++) {
          const u = clamp(e.t / T + (i / 10) * 0.45 - 0.2, 0, 1), d = d0 * (1 - u * u), a = a0 + u * u * 2.8;
          const qx = x + cos(a) * d, qy = y + sin(a) * d * 0.8;
          if (i) g.beam(px, py, qx, qy, 1 + 2.2 * sin((i / 10) * PI), mix(c, 0xffffff, i / 10), 0.95);
          px = qx;
          py = qy;
        }
        g.glow(px, py, 12, c, 0.6);
      },
    });
  }

  /** all of it in one point, a held breath, then the supernova */
  private singularity(x: number, y: number) {
    const run = this.run, T = 0.2;
    run.fx.ring(x, y, 70, 2, 0.18, 0xffffff, 2);
    this.add(T, {
      floor: (g) => g.rectBlend(-g.ox, -g.oy, g.w, g.h, 0x020108, 0.72),
      over: (g, e) => {
        const u = e.t / T, L = 10 + 60 * u * u;
        g.warp(x, y, 60, (d, o) => { o[0] = d + 14 * u * (1 - d / 60); o[2] = 0.45 + 0.55 * (d / 60); });
        g.tri(x - L, y, x, y - 1.2, x, y + 1.2, 0xffffff);
        g.tri(x + L, y, x, y - 1.2, x, y + 1.2, 0xffffff);
        g.disc(x, y, 1.5 + u * 1.5, 0xffffff);
        g.glow(x, y, 26, 0xd8c8ff, 0.9);
      },
      end: () => {
        if (!this.puppet) {
          run.flash(0.55, 0xe8e0ff);
          run.hitstop(0.12);
        }
        this.boom(x, y, 70, 0x9a6aff, 0xe8f8ff, 1.5);
        for (let i = 0; i < 40; i++) {
          const a = rand(0, TAU), v = rand(60, 280);
          run.fx.spawn(PK.Star, x, y, cos(a) * v, sin(a) * v, rand(0.4, 1.1), [0x9af6ff, 0xffc878, 0xff9ac8, 0xe0c8ff][i % 4], { s: rand(1, 3) });
        }
        this.shake(11);
        this.nova(x, y);
        this.area(x, y, 70, 6.5, 300, { stun: 0.6, crit: true });
      },
    });
  }

  private nova(x: number, y: number) {
    const T = 1.5, seed = Math.floor(rand(0, 999));
    this.add(T, {
      over: (g, e) => {
        const u = e.t / T, q = ease.outCubic(u);
        // the shock front bends the room as it passes
        const s = 150 * ease.outCubic(clamp(e.t / 0.7, 0, 1)), amp = 11 * clamp(1 - e.t / 0.7, 0, 1);
        if (amp > 0.3) g.warp(x, y, 160, (d, o) => { const z = (d - s) / 11; o[0] = d - amp * Math.exp(-z * z); });
        // a ragged shell of gas that cools as it thins out
        const Rn = 18 + 58 * q, fade = Math.pow(1 - u, 1.4);
        const rim: number[] = [];
        for (let i = 0; i < 256; i++) rim.push(1 / (Rn * (0.72 + 0.26 * ringNoise((i / 256) * TAU, 9, seed) + 0.16 * ringNoise((i / 256) * TAU, 23, seed + 1))));
        const M = Rn * 1.15, iy0 = Math.max(Math.floor(y - M), -g.oy), iy1 = Math.min(y + M, g.h - g.oy), ix0 = Math.max(Math.floor(x - M), -g.ox), ix1 = Math.min(x + M, g.w - g.ox);
        if (fade > 0.04) for (let iy = iy0; iy <= iy1; iy++)
          for (let ix = ix0; ix <= ix1; ix++) {
            const dx = ix + 0.5 - x, dy = iy + 0.5 - y, a = Math.atan2(dy, dx);
            const d = Math.sqrt(dx * dx + dy * dy) * rim[((a / TAU) * 256 + 256) & 255];
            if (d > 1 || (d * d * d * 1.3 + 0.25) * fade < 0.04) continue;
            const wisp = ringNoise(a + d * 1.4, 17, seed + 2 + Math.floor(d * 5));
            const h = (Math.pow(d, 3) * (1 - Math.pow(d, 14)) * (0.4 + wisp * 0.9) + 0.25 * (1 - d) * (1 - u)) * fade;
            if (h < 0.04) continue;
            const c = gas(clamp(h * 1.15 + (1 - d) * 0.25, 0, 1));
            g.blend(ix, iy, c, Math.min(0.9, h * 1.5));
            g.lit(ix, iy, c, h * 0.35);
          }
        // the flash: a white core, long rays and a wide streak
        const f = clamp(1 - e.t / 0.42, 0, 1);
        if (f > 0) {
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU + 0.2 + e.t * 0.5, L = (i % 2 ? 48 : 95) * (0.6 + 0.5 * hash2(i, seed)) * (0.5 + q), w = (i % 2 ? 1.6 : 3) * f;
            g.tri(x - sin(a) * w, y + cos(a) * w, x + sin(a) * w, y - cos(a) * w, x + cos(a) * L, y + sin(a) * L, i % 2 ? 0xffd8a0 : 0xffffff, f);
          }
          for (const [w, L, c] of [[5, 120, 0x9af6ff], [2, 160, 0xffffff]] as const) {
            g.tri(x - L * f, y, x, y - w * f, x, y + w * f, c, 0.9 * f);
            g.tri(x + L * f, y, x, y - w * f, x, y + w * f, c, 0.9 * f);
          }
          g.disc(x, y, 24 * f * f, 0xffffff);
        }
        // what remains: a small bright star going out
        const k = clamp((1 - u) * 3, 0, 1) * (0.8 + 0.2 * sin(e.t * 30));
        g.poly(starPts(x, y, 9 * k, 0.22, 4, 0), 0xffffff);
        g.glow(x, y, 26, 0x9af6ff, 0.7 * k);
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
        const fuel = i % 4 ? Fuel.Star : Fuel.Holy;
        let ox = x + 95, oy = y - 190;
        this.add(F, {
          upd: (_dt, e) => {
            // it burns up as it comes: the tail is real fire
            const u = 1 - ease.inQuad(e.t / F), mx = x + u * 95, my = y - u * 190;
            const gap = Math.hypot(mx - ox, my - oy), n = Math.min(4, Math.floor(gap / 4 + Math.random()));
            for (let q = 0; q < n; q++) run.fx.flame(ox + ((mx - ox) * q) / n + rand(-2, 2), oy + ((my - oy) * q) / n + rand(-2, 2), rand(5, 45), rand(-90, -10), rand(0.16, 0.34), rand(3.4, 5.2), fuel, { heat: 1.25, drag: 2 });
            ox = mx;
            oy = my;
            if (Math.random() < 0.3) run.fx.spawn(PK.Star, mx, my, rand(-20, 30), rand(-40, 10), rand(0.3, 0.6), c, { s: rand(1, 2) });
          },
          floor: (g, e) => {
            const k = e.t / F;
            g.ring(x, y, 21, 1, c, 0.4 + k * 0.5);
            g.disc(x, y, 21 * k, c, 0.16, true);
          },
          over: (g, e) => {
            const u = 1 - ease.inQuad(e.t / F), mx = x + u * 95, my = y - u * 190;
            const L = 40;
            g.glowLine(mx, my, mx + L * 0.4, my - L * 0.8, 12, c, 0.55);
            g.poly(starPts(mx, my, 7.5, 0.45, 5, e.t * 14), 0xffffff);
            g.poly(starPts(mx, my, 5.5, 0.45, 5, e.t * 14), c);
          },
          end: () => {
            run.fx.flare(x, y, 11, 0xffffff, 0.08);
            run.fx.ring(x, y, 3, 28, 0.3, c, 3);
            run.fx.light(x, y, 56, c, 0.8, 0.25);
            run.fx.fireball(x, y, 19, fuel, 0.6);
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
  private updateWear(dt: number) {
    const w = this.wear, p = this.p, k = Math.min(1, dt * 7);
    w.vx += (clamp(p.vx, -200, 200) - w.vx) * k;
    w.vy += (clamp(p.vy, -200, 200) - w.vy) * k;
    // it turns to where the gun points, but not while that is straight up or down
    const c = cos(p.gun.aim);
    if (Math.abs(c) > 0.2) w.face += (Math.sign(c) - w.face) * Math.min(1, dt * 11);
    // wings beat slowly at rest, harder on the move and hardest in the air
    const spd = Math.hypot(w.vx, w.vy);
    w.ph += dt * (p.lift > 0 ? 17 : 2.6 + spd * 0.055);
    w.wing += ((p.lift > 0 ? 1.75 : 1) - w.wing) * Math.min(1, dt * 14);
  }

  update(dt: number) {
    this.updateWear(dt);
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

  /** what the job wears, behind and in front of the cube, following the body's own tilt and squash */
  drawWorn(g: Gfx, x: number, y: number, time: number, back: boolean, ang: number, sx: number, sy: number) {
    const hot = this.castT > 0 ? this.castT / 0.35 : 0;
    const w = this.wear;
    w.ang = ang;
    w.sx = sx;
    w.sy = sy;
    w.rage = 1 - clamp(this.p.hp / this.run.mods.maxHp, 0, 1);
    drawWorn(g, this.def, x, y, time, back, w, this.souls);
    if (back && hot > 0) g.glow(x, y, 24, this.def.a, hot * 0.8);
    if (back && this.edge > 0 && this.def.id === 'j_ninja') g.glow(x, y, 18, 0xa884ff, this.edge * 0.6);
  }
}

/** how the cube stands right now, for everything it wears */
export interface Pose {
  ang: number;
  sx: number;
  sy: number;
  /** -1 left … 1 right, passing through 0 on a turn */
  face: number;
  /** softened velocity: cloth streams against it */
  vx: number;
  vy: number;
  /** wing beat phase and size */
  ph: number;
  wing: number;
  /** 0..1 how worked up it is (the berserker's lost health) */
  rage: number;
}

const INK = 0x0c0a14;

/** one leathery wing: arm, wrist, three fingers with a scalloped membrane between them, joined at the shoulder */
function dragonWing(g: Gfx, at: (u: number, v: number) => [number, number], side: number, w: Pose, far: boolean) {
  const spd = clamp(Math.hypot(w.vx, w.vy) / 110, 0, 1);
  const beat = sin(w.ph), late = sin(w.ph - 0.9);
  const size = w.wing * (far ? 0.84 : 1);
  // half folded when standing, opened by speed or flight
  const open = Math.min(1, 0.5 + spd * 0.3 + (w.wing - 1));
  const amp = 0.14 + spd * 0.2 + (w.wing - 1) * 0.4;
  const el = 0.62 + (1 - open) * 0.2 + beat * amp;
  const [rx, ry] = at(side * 3.5, -0.5), [bx, by] = at(side * 4, 4.5);
  // tips trail behind the motion, the arm hardly at all
  const drag = (k: number): [number, number] => [-w.vx * 0.035 * k, -w.vy * 0.03 * k];
  const from = (px: number, py: number, a: number, L: number, k: number): [number, number] => {
    const [dx, dy] = drag(k);
    return [px + side * cos(a) * L * size + dx, py - sin(a) * L * size + dy];
  };
  const wr = from(rx, ry, el, 9.5, 0.3);
  const fan = 0.62 * open + 0.16, base = el - 0.5 + late * amp * 0.8;
  const f = [from(wr[0], wr[1], base, 11.5, 1), from(wr[0], wr[1], base - fan, 11.5, 0.9), from(wr[0], wr[1], base - fan * 2, 10, 0.7)];
  const edge: [number, number][] = [f[0], f[1], f[2], [bx, by]];
  const web = (ox: number, oy: number, c0: number, c1: number) => {
    g.tri(rx + ox, ry + oy, wr[0] + ox, wr[1] + oy, bx + ox, by + oy, c1);
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = edge[i], [ex, ey] = edge[i + 1];
      // the hem between two fingers is pulled in
      const mx = (ax + ex) / 2 + (wr[0] - (ax + ex) / 2) * 0.3, my = (ay + ey) / 2 + (wr[1] - (ay + ey) / 2) * 0.3;
      g.tri(wr[0] + ox, wr[1] + oy, ax + ox, ay + oy, mx + ox, my + oy, c0);
      g.tri(wr[0] + ox, wr[1] + oy, mx + ox, my + oy, ex + ox, ey + oy, c1);
    }
  };
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) web(ox, oy, INK, INK);
  const lit = far ? 0.45 : 0.12;
  web(0, 0, mix(0xe0561c, 0x2a0a0c, lit), mix(0xa8321a, 0x2a0a0c, lit));
  const bone = mix(0xffc070, 0x3a1410, lit + 0.1);
  for (const [tx, ty] of f) g.line(wr[0], wr[1], tx, ty, mix(0x6a1c10, 0x1a0808, lit));
  g.beam(rx, ry, wr[0], wr[1], 2, mix(0x7a2414, 0x1a0808, lit));
  g.line(rx, ry, wr[0], wr[1], bone);
  // the thumb claw at the wrist
  g.line(wr[0], wr[1], wr[0] + side, wr[1] - 2.4 * size, 0xffe8b0);
}

/** the emblem each job wears: simple shapes around the cube, drawn in the lobby, the shop and the run alike */
export function drawWorn(g: Gfx, def: JobDef, x: number, y: number, t: number, back: boolean, w: Pose, souls = 3) {
  const c = def.a, b = def.b;
  const cs = cos(w.ang), sn = sin(w.ang);
  /** a point on the body: u, v in unsquashed cube pixels (the cube is ±5.5) */
  const at = (u: number, v: number): [number, number] => {
    u *= w.sx;
    v *= w.sy;
    return [x + u * cs - v * sn, y + u * sn + v * cs];
  };
  const tri = (a0: number, a1: number, b0: number, b1: number, c0: number, c1: number, col: number, al = 1) => {
    const [ax, ay] = at(a0, a1), [bx, by] = at(b0, b1), [dx, dy] = at(c0, c1);
    g.tri(ax, ay, bx, by, dx, dy, col, al);
  };
  const line = (a0: number, a1: number, b0: number, b1: number, col: number) => {
    const [ax, ay] = at(a0, a1), [bx, by] = at(b0, b1);
    g.line(ax, ay, bx, by, col);
  };
  /** a strip across the body */
  const band = (v0: number, v1: number, half: number, col: number) => {
    tri(-half, v0, half, v0, half, v1, col);
    tri(-half, v0, half, v1, -half, v1, col);
  };
  const f = w.face, hind = f >= 0 ? -1 : 1;
  /** a ribbon tied at (u, v): it hangs at rest and streams out behind the motion */
  const ribbon = (u: number, v: number, n: number, seg: number, th: number, c0: number, c1: number, seed: number, stiff = 0) => {
    let [px, py] = at(u, v);
    const spd = Math.hypot(w.vx, w.vy), k = clamp(spd / 80, 0, 1);
    for (let i = 1; i <= n; i++) {
      // the breeze of standing still, blended into the wind of running
      const u0 = i / n;
      let dx = hind * (0.75 + stiff - u0 * 0.35) * (1 - k) - w.vx * 0.0125, dy = (0.35 + u0 * 0.6) * (1 - k) - w.vy * 0.0125 + 0.12 * k;
      const L = Math.hypot(dx, dy) || 1;
      dx /= L;
      dy /= L;
      const wob = sin(t * (4 + k * 8) - i * 0.95 + seed) * (0.25 + 0.3 * k) * u0;
      const qx = px + (dx - dy * wob) * seg, qy = py + (dy + dx * wob) * seg;
      g.beam(px, py, qx, qy, th * (1 - u0 * 0.55), mix(c0, c1, u0));
      px = qx;
      py = qy;
    }
  };
  const wx = -w.vx * 0.02, wy = -w.vy * 0.02;
  /** a cloak hung from the shoulders, its hem dragged along behind; `deco` paints on it (u -1..1, v 0..1) */
  const cloak = (top: number, hem: number, len: number, jag: number, c0: number, c1: number, N = 7, trim = 0, deco?: (at: (u: number, v: number) => [number, number]) => void) => {
    const T: [number, number][] = [], H: [number, number][] = [];
    const sp = clamp(Math.hypot(w.vx, w.vy) / 90, 0, 1);
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 2 - 1, wave = sin(t * (2.4 + sp * 7) + i * 1.3) * (0.5 + sp * 0.8);
      T.push(at(u * top, -3));
      const [hx, hy] = at(u * hem, len + (i % 2 ? -jag : 0.4));
      H.push([hx - w.vx * 0.05 + wave * 0.5, Math.min(y + len + 3, hy - w.vy * 0.045 + wave * 0.6 - sp * 0.8)]);
    }
    const sheet = (o: number, q: number, a: number, b2: number) => {
      for (let i = 0; i < N - 1; i++) {
        const col = i % 2 ? a : b2;
        g.tri(T[i][0] + o, T[i][1] + q, T[i + 1][0] + o, T[i + 1][1] + q, H[i][0] + o, H[i][1] + q, col);
        g.tri(T[i + 1][0] + o, T[i + 1][1] + q, H[i + 1][0] + o, H[i + 1][1] + q, H[i][0] + o, H[i][1] + q, col);
      }
    };
    for (const [o, q] of [[-1, 0], [1, 0], [0, 1]]) sheet(o, q, INK, INK);
    sheet(0, 0, c0, c1);
    deco?.((u, v) => {
      const f0 = ((u + 1) / 2) * (N - 1), i = Math.min(N - 2, Math.floor(f0)), k = f0 - i;
      const tx = T[i][0] + (T[i + 1][0] - T[i][0]) * k, ty = T[i][1] + (T[i + 1][1] - T[i][1]) * k;
      const hx = H[i][0] + (H[i + 1][0] - H[i][0]) * k, hy = H[i][1] + (H[i + 1][1] - H[i][1]) * k;
      return [tx + (hx - tx) * v, ty + (hy - ty) * v];
    });
    if (trim) for (let i = 0; i < N - 1; i++) g.line(H[i][0], H[i][1], H[i + 1][0], H[i + 1][1], trim);
  };
  /** armour over both shoulders */
  const pauldrons = (c0: number, c1: number, trim: number, r = 2.6) => {
    for (let q = -1; q <= 1; q += 2) {
      const [px, py] = at(q * 6.4, 1.4);
      g.disc(px, py, r + 1, INK);
      g.disc(px, py, r, c1);
      g.disc(px - 0.4, py - 0.8, r - 1, c0);
      g.line(px - r + 1, py + r - 1.4, px + r - 1, py + r - 1.4, trim);
    }
  };
  /** things circling the body: the far half is drawn behind it, the near half in front */
  const orbit = (n: number, R: number, sq: number, sp: number, draw: (px: number, py: number, a: number, i: number) => void, dy = 0) => {
    for (let i = 0; i < n; i++) {
      const a = t * sp + (i / n) * TAU, q = sin(a);
      if (q < 0 === back) draw(x + cos(a) * R + wx, y + q * R * sq + dy + wy, a, i);
    }
  };
  switch (def.id) {
    case 'j_merc':
      if (back) {
        // a torn campaign cloak, and the headband's tails
        cloak(5.4, 6.8, 8, 2.2, 0xa83c18, 0x74240e, 7, 0xe07030);
        ribbon(hind * 5, -3.2, 6, 2.5, 2, c, 0xb84a1a, 0);
        ribbon(hind * 5, -3, 5, 2.3, 1.8, 0xe87a30, 0x9a3a14, 1.7);
      } else {
        // a cartridge belt across the chest, riveted steel, a plated headband
        const [p0, p1] = at(-5, -1.5), [q0, q1] = at(5, 4.5);
        g.beam(p0, p1, q0, q1, 2.6, 0x4a2a16);
        for (let i = 0; i < 5; i++) {
          const k = (i + 0.5) / 5, bx = p0 + (q0 - p0) * k, by = p1 + (q1 - p1) * k;
          g.rect(bx - 0.5, by - 1.5, 1, 2, b);
          g.px(bx, by + 0.6, 0xc87a30);
        }
        pauldrons(0xb8bcc8, 0x6a6e80, 0xe0a050);
        band(-4.8, -2.6, 5.7, c);
        line(-5, -4.6, 5, -4.6, b);
        const [m0, m1] = at(f * 1.4, -3.6);
        g.rect(m0 - 2.5, m1 - 1.5, 5, 3, 0x5a5e70);
        g.rect(m0 - 2.5, m1 - 1.5, 5, 1, 0xe8ecf8);
        // a glint runs over the plate now and then
        const s = (t * 0.7) % 1;
        if (s < 0.2) {
          g.rect(m0 - 2.5 + s * 22, m1 - 1.5, 1, 3, 0xffffff);
          g.glow(m0 - 2 + s * 22, m1, 6, 0xffffff, 0.6);
        }
      }
      break;
    case 'j_hunter': {
      // a spirit hawk keeps circling
      orbit(1, 19, 0.4, 1.3, (px, py, a) => {
        const dir = sin(a) < 0 ? 1 : -1, fl = sin(t * 8) * 4;
        for (let i = 1; i < 7; i++) g.px(x + cos(a - i * 0.12) * 19 + wx, y + sin(a - i * 0.12) * 7.6 - 13 + wy, c, 0.9 - i * 0.13);
        for (const [o, col, hi] of [[1.3, INK, INK], [0, 0x3f8a2a, c]] as const) {
          // far wing, body with a forked tail, near wing
          g.tri(px - 2 - o, py + o, px + 2 + o, py + o, px - dir * 3, py - 3 - fl - o * 1.6, col);
          g.tri(px - dir * (6 + o), py - 1.6 - o, px - dir * (6 + o), py + 1.6 + o, px + dir * (5 + o * 1.4), py, hi);
          g.tri(px - 2.4 - o, py - o, px + 2 + o, py - o, px - dir * 2, py + 5 + fl * 0.8 + o * 1.6, hi);
        }
        g.rect(px + dir * 3 - 0.5, py - 1, 1, 1, 0xffffff);
        g.glow(px, py, 9, c, 0.2);
      }, -13);
      if (back) {
        cloak(5.2, 7, 7, 2.6, 0x3f7a28, 0x28521a, 9, 0x86c84a);
        // quiver over the shoulder, three fletched arrows
        const [r0, r1] = at(hind * 4.5, 5.5), [e0, e1] = at(hind * 9, -2.5);
        const L = Math.hypot(e0 - r0, e1 - r1) || 1, ux = (e0 - r0) / L, uy = (e1 - r1) / L;
        for (let i = -1; i <= 1; i++) {
          const ax = e0 - uy * i * 1.7, ay = e1 + ux * i * 1.7, k = 5 + (i & 1);
          g.line(ax, ay, ax + ux * k, ay + uy * k, 0xd8b880);
          g.beam(ax + ux * (k - 1.5), ay + uy * (k - 1.5), ax + ux * (k + 1), ay + uy * (k + 1), 2, i ? c : 0xffffff);
        }
        g.beam(r0, r1, e0, e1, 5.4, INK);
        g.beam(r0, r1, e0, e1, 3.6, 0x7a4a26);
        g.line(e0 - uy * 1.6, e1 + ux * 1.6, e0 + uy * 1.6, e1 - ux * 1.6, 0xe0b060);
        const sway = sin(t * 2.6) * 0.6, [f0, f1] = at(hind * 2.5, -6.5), tx = f0 + hind * 6 + wx, ty = f1 - 8.5 + sway + wy;
        g.tri(f0 - 1, f1 + 1, f0 + hind * 4.6 + wx, f1 - 2.6 + sway + wy, tx, ty, 0x4a8a2a);
        g.tri(f0 - 1, f1 + 1, f0 + hind * 1.6 + wx, f1 - 5.6 + sway + wy, tx, ty, c);
        g.line(f0, f1, tx, ty, b);
      } else {
        tri(-6, -4, 6, -4, -5, -7.6, 0x3a6420);
        tri(6, -4, 5, -7.2, -5, -7.6, 0x3a6420);
        line(-4.5, -7.2, 4.5, -7, 0x6aa040);
        band(-4.6, -3.4, 6, 0x24400f);
        tri(f * 4, -4.6, f * 4, -3, f * 9, -3.2, 0x24400f);
        line(-5.5, -4.6, 5.5, -4.6, 0xe0b060);
        // the cloak's clasp
        const [m0, m1] = at(0, 3);
        g.poly(gon(m0, m1, 2.2, 4, 0), 0xe0b060);
        g.px(m0, m1, 0xffffff);
      }
      break;
    }
    case 'j_ninja': {
      const sp = clamp(Math.hypot(w.vx, w.vy) / 100, 0, 1);
      if (back) {
        // shadows of itself hang in the air behind a run
        if (sp > 0.15) for (let i = 4; i >= 1; i--) g.quad(x - w.vx * 0.045 * i, y - w.vy * 0.045 * i, w.ang, -5.5, -5.5, 11, 11, mix(0x7a4aff, 0x1c1040, i / 5), sp * (0.62 - i * 0.12));
        // a great spectral shuriken turns behind the shoulders
        const R = 18 + sin(t * 3) * 0.8;
        for (const [k, col, al] of [[1.12, INK, 0.7], [1, 0x4a2aa8, 0.85], [0.7, 0x8a60f8, 0.9], [0.4, 0xe0d4ff, 0.9]] as const)
          for (let i = 0; i < 4; i++) {
            const a = t * 2.4 + (i / 4) * TAU, r = R * k;
            g.tri(x + cos(a) * r, y + sin(a) * r, x + cos(a + 1.05) * r * 0.42, y + sin(a + 1.05) * r * 0.42, x + cos(a - 0.9) * r * 0.3, y + sin(a - 0.9) * r * 0.3, col, al, true);
          }
        for (let i = 0; i < 4; i++) {
          const a = t * 2.4 + (i / 4) * TAU;
          for (let q = 1; q < 9; q++) g.blend(x + cos(a - q * 0.09) * R, y + sin(a - q * 0.09) * R, b, 0.7 - q * 0.08);
          g.glow(x + cos(a) * R, y + sin(a) * R, 6, c, 0.4);
        }
        ribbon(hind * 4, 1.6, 10, 2.6, 3.4, 0xa884ff, 0x4a2a9a, 0, 0.2);
        ribbon(hind * 4, 2.4, 8, 2.5, 2.8, 0x7a58d0, 0x3a2080, 2.1, 0.2);
      } else {
        band(0.8, 3.4, 5.7, 0x4a2a9a);
        line(-5, 1.2, 5, 1.2, 0x9a78f0);
        // forehead plate with a lit slit
        band(-4.8, -2.8, 5.7, 0x2a1a5a);
        const [m0, m1] = at(f * 1.4, -3.8);
        g.rect(m0 - 3, m1 - 1.5, 6, 3, 0x8a90b0);
        g.rect(m0 - 3, m1 - 1.5, 6, 1, 0xf0f4ff);
        g.rect(m0 - 1.5, m1, 3, 1, c);
        g.glow(m0, m1, 6, c, 0.45);
      }
      break;
    }
    case 'j_berserker': {
      const rage = 0.35 + 0.65 * w.rage;
      if (back) {
        // fury burns off the body, higher the more it bleeds
        for (let i = 0; i < 11; i++) {
          const u = i / 5 - 1, h = (19 + 15 * rage) * (1 - u * u * 0.45);
          flameTongue(g, x + u * 10.5, y + 6, 9, h, t, i + 1, Fuel.Fire, -w.vx * 0.05, 0.25);
        }
        for (let i = 0; i < 6; i++) {
          const u = (t * (0.8 + hash2(i, 8) * 0.5) + hash2(i, 4)) % 1;
          g.px(x + (hash2(i, 6) * 2 - 1) * 11 + sin(u * 7 + i) * 2 - w.vx * 0.06 * u, y + 2 - u * 26, u < 0.5 ? 0xffe0a0 : 0xff6a3a, 1 - u);
        }
        g.glow(x, y - 6, 24, 0xff3a1a, 0.15 + 0.3 * w.rage);
        for (let q = -1; q <= 1; q += 2) {
          const [r0, r1] = at(q * 3.5, -4), [m0, m1] = at(q * 9.5, -7), [e0, e1] = at(q * 10.5, -15);
          g.beam(r0, r1, m0, m1, 5.4, INK);
          g.tri(m0 - 3, m1 + 1.6, m0 + 3, m1 + 1.6, e0, e1 - 1.6, INK);
          g.beam(r0, r1, m0, m1, 3.4, 0xb06038);
          g.tri(m0 - 2, m1 + 1.2, m0 + 2, m1 + 1.2, e0, e1, b);
          for (const k of [0.35, 0.65]) g.rect(r0 + (m0 - r0) * k - 0.5, r1 + (m1 - r1) * k - 1.5, 1, 3, 0xffe0a0);
        }
      } else {
        // a wolf pelt over the shoulders, war paint, an iron brow
        for (let i = -3; i <= 3; i++) tri(i * 2.1 - 1.9, 0.6, i * 2.1 + 1.9, 0.6, i * 2.5, 4.6 + (i & 1) * 1.4, i & 1 ? 0x5a3a30 : 0x7a5244);
        band(-0.6, 1, 6.6, 0x8a6250);
        band(-5.6, -3.8, 5.8, 0x4a4454);
        line(-5.4, -5.4, 5.4, -5.4, 0x9a94a8);
        for (const u of [-3.6, 0, 3.6]) tri(u - 1.2, -5.4, u + 1.2, -5.4, u, -8, 0xc8c4d4);
        for (const u of [-3, 1.4]) {
          line(u + f, -3.2, u + 1.6 + f, -0.8, c);
          line(u + 1 + f, -3.2, u + 2.6 + f, -0.8, c);
        }
      }
      break;
    }
    case 'j_alchemist': {
      if (back) {
        // a transmutation circle turns on the ground
        const cy0 = y + 7, R = 16;
        g.ring(x, cy0, R, 1, c, 0.8, 0.42);
        g.ring(x, cy0, R - 3, 1, b, 0.55, 0.42);
        for (let i = 0; i < 6; i++) {
          const a0 = t * 0.7 + (i / 6) * TAU, a1 = a0 + TAU / 3;
          g.line(x + cos(a0) * 13, cy0 + sin(a0) * 13 * 0.42, x + cos(a1) * 13, cy0 + sin(a1) * 13 * 0.42, c, 0.6);
          g.glow(x + cos(a0) * R, cy0 + sin(a0) * R * 0.42, 6, c, 0.4);
        }
        cloak(5.4, 7, 7.5, 0.6, 0xc8b890, 0x9a8a68, 7, 0x4a8a3a);
        // a bubbling tank on the back
        const [r0, r1] = at(hind * 6, 3), [e0, e1] = at(hind * 7.5, -8.5);
        g.beam(r0, r1, e0, e1, 7, INK);
        g.beam(r0, r1, e0, e1, 5, 0x1c5a2a);
        const lv = 0.72 + 0.05 * sin(t * 4);
        g.beam(r0, r1, r0 + (e0 - r0) * lv, r1 + (e1 - r1) * lv, 4.4, c);
        g.line(r0 - 1.4, r1, e0 - 1.4, e1, 0xe8ffe0);
        for (let i = 0; i < 3; i++) {
          const u = (t * 0.9 + i / 3) % 1;
          g.px(r0 + (e0 - r0) * u * lv + sin(t * 6 + i * 2), r1 + (e1 - r1) * u * lv, 0xffffff);
          g.ring(e0 + sin(t * 3 + i * 2) * 2, e1 - 2 - u * 11, 1.4 + u, 1, c, 1 - u);
        }
        g.beam(e0 - 2.4, e1 - 1, e0 + 2.4, e1 - 1, 2.4, 0xd8a040);
        g.glow(r0, r1 - 5, 14, c, 0.4);
      } else {
        band(3, 4.6, 5.7, 0x5a3a20);
        const [m0, m1] = at(0, 3.8);
        g.rect(m0 - 1.5, m1 - 1.5, 3, 3, b);
        // satchel strap and a gilt circlet with a green stone
        line(-5, -1, 4, 4, 0x7a5030);
        band(-5, -3.6, 5.7, 0xd8a040);
        line(-5.3, -4.8, 5.3, -4.8, 0xfff0b0);
        const [j0, j1] = at(f * 1.5, -4.2);
        g.poly(gon(j0, j1, 2.4, 6, 0), INK);
        g.poly(gon(j0, j1, 1.7, 6, 0), c);
        g.px(j0 - 0.6, j1 - 0.8, 0xffffff);
      }
      // flasks circle, their liquid tilting with the swing
      const liq = [0x7aff6a, 0xffd84a, 0xff6ac0];
      orbit(3, 17, 0.4, 1.4, (px, py, a, i) => {
        const tl = cos(a) * 0.35;
        g.disc(px, py + 1, 4, INK);
        g.rect(px - 2, py - 6, 4, 4, INK);
        g.disc(px, py + 1, 3, 0x28384a);
        g.rect(px - 1, py - 5, 2, 3, 0x6a8498);
        for (let q = -2; q <= 2; q++) for (let v = 0; v <= 3; v++) if (q * q + (v - 1) * (v - 1) < 8 && v - 1 > q * tl - 0.6) g.px(px + q, py + v, liq[i]);
        g.rect(px - 1, py - 6, 2, 1, 0xc89060);
        g.px(px - 1.5, py - 0.5, 0xffffff);
        g.glow(px, py + 1, 9, liq[i], 0.45);
      });
      break;
    }
    case 'j_paladin': {
      const [hx0, hy0] = at(0, -12), hx = hx0 + wx * 0.6, hy = hy0 + sin(t * 2) * 0.8 + wy * 0.4;
      if (back) {
        // rays of light stand behind the head
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU + t * 0.25, L = i % 2 ? 11 : 17 + sin(t * 3 + i) * 1.5, q = i % 2 ? 0.07 : 0.1;
          g.tri(x + cos(a - q) * 8, y - 3 + sin(a - q) * 8, x + cos(a + q) * 8, y - 3 + sin(a + q) * 8, x + cos(a) * L, y - 3 + sin(a) * L, i % 2 ? 0xc89030 : c, 0.8);
        }
        // blades of light for wings
        const beat = sin(w.ph * 0.8) * 0.09;
        for (let q = -1; q <= 1; q += 2)
          for (let i = 0; i < 4; i++) {
            const a = 0.95 - i * 0.42 + beat * (1 + i * 0.3), L = 15 - i * 2, r0 = 7.5 + sin(t * 2.2 + i) * 0.5;
            const ux = q * cos(a), uy = -sin(a), ox = x + wx * (1 + i * 0.3), oy = y - 1 + wy;
            const p0 = ox + ux * r0, p1 = oy + uy * r0, m0 = ox + ux * (r0 + L * 0.35), m1 = oy + uy * (r0 + L * 0.35), e0 = ox + ux * (r0 + L), e1 = oy + uy * (r0 + L);
            for (const [z, col] of [[3, 0x7a5418], [2, 0xffd870], [0.9, 0xffffff]] as const) {
              g.tri(p0, p1, m0 - uy * z, m1 + ux * z, e0, e1, col);
              g.tri(p0, p1, m0 + uy * z, m1 - ux * z, e0, e1, col);
            }
            g.glow(m0, m1, 8, c, 0.22);
          }
        cloak(5.4, 7, 8, 0.4, 0xf4f0ff, 0xc4bce0, 7, 0xffc850);
      } else {
        pauldrons(0xffe9a8, 0xc88a28, 0xffffff, 2.8);
        band(-5, -3.4, 5.7, 0xe0a830);
        line(-5.3, -4.8, 5.3, -4.8, 0xfff8d8);
        tri(-1.8 + f, -5, 1.8 + f, -5, f, -9, 0xffd860);
        const [j0, j1] = at(f, -4.2);
        g.disc(j0, j1, 1.3, 0x6ad0ff);
        // a small cross on the chest
        const [m0, m1] = at(0, 2);
        g.rect(m0 - 0.5, m1 - 2.5, 1, 6, 0xe0a830);
        g.rect(m0 - 2.5, m1 - 0.5, 5, 1, 0xe0a830);
      }
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU, e = ((i + 1) / 20) * TAU;
        if (sin(a + 0.1) < 0 !== back) continue;
        for (const [R, col] of [[8, 0xfff4c0], [9, c]] as const) g.line(hx + cos(a) * R, hy + sin(a) * R * 0.34, hx + cos(e) * R, hy + sin(e) * R * 0.34, col);
      }
      if (back) g.glow(hx, hy, 14, c, 0.45);
      break;
    }
    case 'j_storm': {
      if (back) {
        // the thunder god's ring of drums; lightning walks from one to the next
        const cy0 = y - 3 + wy, cx0 = x + wx, N = 8, R = 15, hit = Math.floor(t * 5) % N;
        g.ring(cx0, cy0, R, 2.6, INK);
        g.ring(cx0, cy0, R, 1, 0x3a6ab0);
        for (let i = 0; i < N; i++) {
          const a = t * 0.5 + (i / N) * TAU, a1 = a + TAU / N, qx = cx0 + cos(a) * R, qy = cy0 + sin(a) * R, on = i === hit;
          if (on || hash2(Math.floor(t * 14), i) < 0.3) boltLine(g, qx, qy, cx0 + cos(a1) * R, cy0 + sin(a1) * R, 2.6, c, 0.95, false);
          g.disc(qx, qy, on ? 4.4 : 3.8, INK);
          g.disc(qx, qy, on ? 3.4 : 2.8, on ? 0xffffff : 0x2a5aa8);
          g.disc(qx + cos(a + t * 3), qy + sin(a + t * 3), 1.2, on ? c : 0xd8f0ff);
          g.glow(qx, qy, on ? 13 : 6, c, on ? 0.8 : 0.25);
        }
        cloak(5.2, 6.8, 7.5, 2, 0x24508a, 0x173560, 7, c);
      } else {
        // a crown of three bolts
        band(-5, -3.6, 5.7, 0x2a5aa8);
        line(-5.3, -4.8, 5.3, -4.8, b);
        for (const [u, h] of [[-3.8, 5], [0, 8], [3.8, 5]]) {
          const d = hind * h * 0.25;
          tri(u - 1.8, -4.8, u + 1.8, -4.8, u + 1 + d, -5 - h * 0.6, 0xffffff);
          tri(u - 1 + d, -4.6 - h * 0.45, u + 1.6 + d, -5 - h * 0.5, u + d * 2.2, -5.4 - h, c);
        }
        const n = Math.floor(t * 10);
        for (let i = 0; i < 2; i++)
          if (hash2(n, 3 + i) < 0.5) {
            const a = hash2(n, 5 + i) * TAU;
            boltLine(g, x + cos(a) * 6, y + sin(a) * 6, x + cos(a + 1.2) * 12, y + sin(a + 1.2) * 12, 2.4, c, 0.95, false);
          }
        const [m0, m1] = at(0, 3);
        g.disc(m0, m1, 2.2, 0x173560);
        g.disc(m0, m1, 1.3, b);
      }
      break;
    }
    case 'j_necro': {
      const cloth = 0x1d4a3a, dark = 0x0f2a22, lit = 0x2f6e56;
      if (back) {
        // a grave circle on the ground, cold fire licking up from its edge
        const gy = y + 7;
        g.ring(x, gy, 16, 1, c, 0.85, 0.4);
        for (let i = 0; i < 5; i++) {
          const a0 = -t * 0.5 + (i / 5) * TAU, a1 = a0 + TAU * 0.4;
          g.line(x + cos(a0) * 16, gy + sin(a0) * 6.4, x + cos(a1) * 16, gy + sin(a1) * 6.4, 0x2f9a6c, 0.8);
        }
        for (let i = 0; i < 9; i++) {
          const a = PI + (i / 8) * PI;
          flameTongue(g, x + cos(a) * 15, gy + sin(a) * 6 + 1, 5.5, 11 + 4 * hash2(i, 3), t, i + 20, Fuel.Soul, wx, 0.4);
        }
        cloak(5.8, 8.6, 9.5, 2.4, cloth, dark, 9, 0x2f9a6c);
      } else {
        // the hood itself, worn over the cube: a thick rim round an opening, the peak folded back
        const k = f * 0.9;
        const out: [number, number][] = [[-7, 3.6], [-7.3, -2], [-5.4, -6.4], [-k, -8.4], [5.4, -6.4], [7.3, -2], [7, 3.6]];
        const inn: [number, number][] = [[-4.6 + k, 3.2], [-4.4 + k, -1.4], [-2.8 + k, -3.7], [k, -4.4], [2.8 + k, -3.7], [4.4 + k, -1.4], [4.6 + k, 3.2]];
        // the peak droops behind and lags the motion
        const [p0, p1] = at(hind * 1, -8.2), [q0, q1] = at(hind * 6, -5.2);
        const ex = x + hind * 10 - w.vx * 0.03, ey = y - 8.6 - w.vy * 0.03 + sin(t * 2.2) * 0.5;
        g.tri(p0, p1 - 1.4, q0, q1 + 1.4, ex + hind * 1.6, ey, INK);
        g.tri(p0, p1, q0, q1, ex, ey, dark);
        const grow = (q: [number, number]): [number, number] => [q[0] * 1.13, q[1] < 0 ? q[1] - 1 : q[1] + 0.8];
        for (const pass of [0, 1])
          for (let i = 0; i < 6; i++) {
            const o0 = pass ? out[i] : grow(out[i]), o1 = pass ? out[i + 1] : grow(out[i + 1]);
            // light falls from the front
            const shade = i === 2 || i === 3 ? lit : (i < 3) === f < 0 ? cloth : mix(cloth, dark, 0.6);
            const col = pass ? shade : INK;
            tri(o0[0], o0[1], o1[0], o1[1], inn[i][0], inn[i][1], col);
            tri(o1[0], o1[1], inn[i + 1][0], inn[i + 1][1], inn[i][0], inn[i][1], col);
          }
        // its shadow over the brow, and a stitched edge of soul light
        const [s0, s1] = at(k, -2.9);
        g.quad(s0, s1, w.ang, -3.6, -1.2, 7.2, 2.2, 0x06140f, 0.55, 1, true);
        for (let i = 1; i < 5; i++) line(inn[i][0], inn[i][1], inn[i + 1][0], inn[i + 1][1], i === 2 || i === 3 ? c : 0x2f9a6c);
      }
      for (let i = 0; i < souls; i++) {
        const a = t * 1.5 + (i / Math.max(1, souls)) * TAU, s = sin(a);
        if (s < 0 !== back) continue;
        const R = 14 + (i % 2) * 3, ox = x - w.vx * 0.03, oy = y - 1 - w.vy * 0.03, qx = ox + cos(a) * R, qy = oy + s * R * 0.5;
        g.line(qx, qy, ox + cos(a - 0.35) * R, oy + sin(a - 0.35) * R * 0.5, 0x2a9a6a);
        g.disc(qx, qy, 1.2, b);
        g.glow(qx, qy, 5, c, 0.45);
      }
      break;
    }
    case 'j_dragoon':
      if (back) {
        // a barbed tail sways behind
        let [tx, ty] = at(hind * 3, 4.5);
        for (let i = 1; i <= 8; i++) {
          const u = i / 8, a = (hind > 0 ? 0 : PI) + hind * (0.75 - u * 1.5 + sin(t * 2.6 - i * 0.55) * 0.35 * u);
          const qx = tx + cos(a) * 2.5 - w.vx * 0.012, qy = ty + sin(a) * 2.5 - w.vy * 0.012, th = 4.6 * (1 - u * 0.65);
          g.beam(tx, ty, qx, qy, th + 1.8, INK);
          g.beam(tx, ty, qx, qy, th, mix(0xa8321a, 0xe0561c, u));
          if (i % 2) g.px(qx, qy - th / 2, b);
          if (i === 8) {
            g.tri(qx - sin(a) * 4, qy + cos(a) * 4, qx + sin(a) * 4, qy - cos(a) * 4, qx + cos(a) * 6.5, qy + sin(a) * 6.5, INK);
            g.tri(qx - sin(a) * 2.8, qy + cos(a) * 2.8, qx + sin(a) * 2.8, qy - cos(a) * 2.8, qx + cos(a) * 5, qy + sin(a) * 5, 0xffb050);
          }
          tx = qx;
          ty = qy;
        }
        for (let i = 0; i < 7; i++) {
          const u = (t * (0.6 + hash2(i, 8) * 0.4) + hash2(i, 4)) % 1;
          g.px(x + (hash2(i, 6) * 2 - 1) * 17 + sin(u * 7 + i) * 2 - w.vx * 0.06 * u, y + 5 - u * 28, u < 0.5 ? 0xffe0a0 : c, 1.1 - u);
        }
        g.glow(x, y - 4, 26, c, 0.16);
        // the wing on the side it faces is the far one
        dragonWing(g, at, -hind, w, true);
        dragonWing(g, at, hind, w, false);
      } else {
        // a helm: brow plate, and two short horns swept back
        for (const u of [-3.4, 3.4]) {
          const du = hind * 3.2;
          tri(u - 2.5, -5, u + 2.5, -5, u + du * 1.15, -11.6, INK);
          tri(u - 1.5, -5, u + 1.5, -5, u + du, -10.4, b);
        }
        tri(-5.8, -5.8, 5.8, -5.8, 5.8, -3.4, 0x8a2414);
        tri(-5.8, -5.8, 5.8, -3.4, -5.8, -3.4, 0x8a2414);
        tri(-3 + f, -3.6, 3 + f, -3.6, f, -0.8, 0x8a2414);
        line(-5.4, -5.4, 5.4, -5.4, c);
        line(f, -5, f, -1.6, b);
      }
      break;
    case 'j_chrono': {
      if (back) {
        const cx0 = x + wx * 0.5, cy0 = y - 1 + wy * 0.5;
        // two brass gears mesh behind a floating dial
        const gear = (gx: number, gy: number, r: number, n: number, rot: number, c0: number) => {
          for (let i = 0; i < n; i++) {
            const a = rot + (i / n) * TAU;
            g.quad(gx, gy, a, r - 1, -1.1, 3, 2.2, c0);
          }
          g.ring(gx, gy, r - 0.8, 2.4, c0);
          for (let i = 0; i < 3; i++) g.line(gx - cos(rot + i * 1.05) * r, gy - sin(rot + i * 1.05) * r, gx + cos(rot + i * 1.05) * r, gy + sin(rot + i * 1.05) * r, mix(c0, 0x000000, 0.3));
        };
        gear(cx0 + hind * 12, cy0 - 8, 7, 12, t * 1.1, 0xc89a48);
        g.disc(cx0, cy0, 14.5, 0x0c2a34, 0.55, true);
        g.ring(cx0, cy0, 15, 1.6, 0xe8c070);
        g.ring(cx0, cy0, 12.6, 1, c, 0.9);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU, r = i % 3 ? 11 : 9.5;
          g.line(cx0 + cos(a) * r, cy0 + sin(a) * r, cx0 + cos(a) * 12.5, cy0 + sin(a) * 12.5, i % 3 ? c : 0xffffff);
        }
        // the second hand leaves its last seconds behind
        for (let i = 9; i >= 0; i--) g.line(cx0, cy0, cx0 + cos(t * 2 - i * 0.07) * 12, cy0 + sin(t * 2 - i * 0.07) * 12, i ? c : 0xffffff, i ? 0.55 - i * 0.05 : 1);
        g.beam(cx0, cy0, cx0 + cos(t * 0.4) * 9, cy0 + sin(t * 0.4) * 9, 1.8, b);
        // an outer arc wound the other way
        for (let i = 0; i < 3; i++) g.arc(cx0, cy0, 19, 1.2, -t * 0.8 + i * 2.09, -t * 0.8 + i * 2.09 + 1.25, c, 0.8);
        for (let i = 0; i < 6; i++) g.glow(cx0 + cos(i * 1.05) * 15, cy0 + sin(i * 1.05) * 15, 9, c, 0.12);
        cloak(5.2, 6.6, 7.5, 0.5, 0x1c6a70, 0x124650, 7, 0xe8c070);
      } else {
        pauldrons(0xf0d088, 0x9a7434, c, 2.4);
        band(-5, -3.6, 5.7, 0xc89a48);
        line(-5.3, -4.8, 5.3, -4.8, b);
        const [m0, m1] = at(0, 2.6);
        g.disc(m0, m1, 2.6, 0x9a7434);
        g.disc(m0, m1, 1.7, 0xf4fffc);
        g.line(m0, m1, m0 + cos(t * 6) * 1.6, m1 + sin(t * 6) * 1.6, 0x124650);
      }
      // an hourglass drifts round and turns itself over
      orbit(1, 23, 0.3, 0.9, (px, py) => {
        const q = (t * 0.35) % 1, r = q > 0.85 ? ((q - 0.85) / 0.15) * PI : 0, ux = -sin(r), uy = cos(r);
        const at2 = (u: number, v: number): [number, number] => [px + u * uy + v * ux, py - u * ux + v * uy];
        for (const [z, col] of [[1.4, INK], [1, 0x9af0e8]] as const)
          for (const v of [-1, 1]) {
            const [a0, a1] = at2(-3 * z, v * 4.4 * z), [b0, b1] = at2(3 * z, v * 4.4 * z);
            g.tri(a0, a1, b0, b1, px, py, col);
          }
        const lv = Math.min(1, q / 0.85), [s0, s1] = at2(-2.4 * lv, 4), [s2, s3] = at2(2.4 * lv, 4), [s4, s5] = at2(0, 4 - 3 * lv);
        g.tri(s0, s1, s2, s3, s4, s5, 0xffc850);
        for (const v of [-5, 5]) {
          const [a0, a1] = at2(-3.4, v), [b0, b1] = at2(3.4, v);
          g.beam(a0, a1, b0, b1, 1.6, 0xe8c070);
        }
        g.glow(px, py, 10, c, 0.15);
      });
      break;
    }
    case 'j_blood': {
      if (back) {
        // a drowned moon, its lit edge thick at the top and running out to points
        const mx = x + wx * 0.6, my = y - 4 + wy * 0.5, R = 17;
        g.disc(mx, my, R, 0x2a0410, 0.7, true);
        for (let i = 0; i < 44; i++) {
          const a0 = PI * 0.86 + (i / 44) * PI * 1.28, a1 = a0 + (PI * 1.28) / 44, th = 5.2 * sin(((i + 0.5) / 44) * PI);
          g.arc(mx, my, R - th / 2, th, a0, a1, 0x8a0a20);
          g.arc(mx, my, R - th * 0.3, th * 0.6, a0, a1, c);
          g.arc(mx, my, R - 0.4, Math.min(1, th * 0.3), a0, a1, 0xffc0c8);
        }
        for (let i = 0; i < 5; i++) g.glow(mx + cos(PI * (1.1 + i * 0.2)) * R, my + sin(PI * (1.1 + i * 0.2)) * R, 11, c, 0.35);
        // a black cloak lined with red, its collar standing high
        cloak(5.8, 8.6, 9, 2.6, 0x2a0a1a, 0x16060f, 9, c);
        for (let q = -1; q <= 1; q += 2) {
          tri(q * 2, -2, q * 7, 1, q * 11, -10, INK);
          tri(q * 3, -2, q * 6.6, 0.4, q * 10, -8.6, 0xb0142e);
          line(q * 6.6, 0.4, q * 10, -8.6, 0xff6a7a);
        }
      } else {
        for (let i = -2; i <= 2; i++) tri(i * 2.4 - 2, -5, i * 2.4 + 2, -5, i * 2.9, [-13, -10, -8.6][Math.abs(i)] - 1.2, INK);
        band(-6.4, -3.4, 6.2, INK);
        for (let i = -2; i <= 2; i++) tri(i * 2.4 - 1.2, -5, i * 2.4 + 1.2, -5, i * 2.8, [-12.4, -9.6, -8.4][Math.abs(i)], i & 1 ? 0xd8203a : 0xff5a6e);
        band(-5.6, -4, 5.4, 0xb0142e);
        line(-5, -5.4, 5, -5.4, 0xffb0b8);
        const [j0, j1] = at(f * 1.5, -4.8);
        g.disc(j0, j1, 1.6, 0xffffff);
        g.glow(j0, j1, 8, c, 0.6);
        // blood runs from the crown and falls
        for (const [u, o] of [[-4, 0], [3, 0.45]]) {
          const q = (t * 0.7 + o) % 1, [d0, d1] = at(u, -3.4);
          g.rect(d0, d1, 1, Math.min(5, q * 9), c);
          if (q > 0.55) g.rect(d0, d1 + 5 + (q - 0.55) * 22, 1, 2, c, 1.5 - q);
        }
      }
      orbit(3, 19, 0.45, 1.7, (px, py, a, i) => {
        const fl = sin(t * 15 + i * 2) * 3, yy = py - 5 + sin(t * 3 + i * 2) * 3;
        for (let q = -1; q <= 1; q += 2) {
          g.tri(px, yy - 1, px + q * 3.4, yy - fl - 1.5, px + q * 2.6, yy + 1.5, 0x8a1024);
          g.tri(px + q * 3.2, yy - fl - 1.5, px + q * 6.6, yy - fl * 0.3, px + q * 2.6, yy + 1.4, 0xd8203a);
        }
        g.disc(px, yy, 1.3, 0xff8a98);
        g.glow(px, yy, 7, c, 0.35);
      });
      break;
    }
    case 'j_star': {
      const cx0 = x + wx, cy0 = y - 1 + wy;
      // a tilted orbit: a ringed giant on one side, a bright star on the other
      const ell = (a: number, R: number, sq: number, tl: number): [number, number] => {
        const u = cos(a) * R, v = sin(a) * R * sq;
        return [cx0 + u * cos(tl) - v * sin(tl), cy0 + u * sin(tl) + v * cos(tl)];
      };
      const tracks = [[23, 0.3, -0.34, 0.9]] as const;
      if (back) {
        // a little spiral galaxy turns behind the shoulders
        const R = 20;
        for (let iy = -R; iy <= R; iy++)
          for (let ix = -R; ix <= R; ix++) {
            const d = Math.sqrt(ix * ix + iy * iy) / R;
            if (d >= 1 || d < 0.2) continue;
            const a = Math.atan2(iy, ix), arm = 0.5 + 0.5 * sin(2 * a - 5.5 * Math.log(d + 0.12) + t * 1.3);
            const h = (1 - d) * 0.42 + Math.pow(arm, 2.2) * 0.62 * Math.min(1, (1 - d) * 3.2);
            if (h > 0.14) g.blend(cx0 + ix, cy0 + iy, gas(h * 0.92), Math.min(0.95, h * 2.1));
            else g.blend(cx0 + ix, cy0 + iy, 0x0a0628, 0.7 * Math.min(1, (1 - d) * 5));
          }
        for (let i = 0; i < 18; i++) {
          const a = hash2(i, 61) * TAU + t * 0.25, d = R * (0.45 + 0.6 * hash2(i, 62)), tw = sin(t * (2 + hash2(i, 63) * 4) + i);
          if (tw > -0.3) g.px(cx0 + cos(a) * d, cy0 + sin(a) * d, tw > 0.6 ? 0xffffff : b);
        }
        // a cloak cut from the night sky
        cloak(5.8, 9, 11, 1.4, 0x2a1e78, 0x181048, 9, 0x7a68f0, (pt) => {
          for (let i = 0; i < 26; i++) {
            const u = hash2(i, 51) * 1.9 - 0.95, v = (hash2(i, 52) + t * 0.05) % 1, tw = 0.5 + 0.5 * sin(t * (3 + hash2(i, 53) * 4) + i);
            const [px, py] = pt(u, v);
            g.px(px, py, tw > 0.75 ? 0xffffff : i % 2 ? 0x9a7aff : 0x5a8aff);
          }
        });
        for (let i = 0; i < 6; i++) g.glow(cx0 + cos(i * 1.05 + t) * 17, cy0 + sin(i * 1.05 + t) * 13, 13, i % 2 ? c : b, 0.12);
      }
      for (const [R, sq, tl, sp] of tracks) {
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * TAU;
          if (sin(a) < 0 !== back) continue;
          const [px, py] = ell(a, R, sq, tl), beh = (((sp > 0 ? t * sp - a : a - t * sp) / TAU) % 1 + 1) % 1;
          g.px(px, py, mix(0xffffff, c, Math.min(1, beh * 3)), 0.95 - beh * 0.7);
        }
      }
      const body = (o: number, draw: (px: number, py: number) => void) => {
        const [R, sq, tl, sp] = tracks[0], a = t * sp + o;
        if (sin(a) < 0 === back) draw(...ell(a, R, sq, tl));
      };
      body(0, (px, py) => {
        const ringHalf = (front: boolean) => {
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * TAU;
            if (sin(a) > 0 === front) g.px(px + cos(a) * 6.2 - sin(a) * 0.8, py + sin(a) * 1.8 + cos(a) * 1.6, 0xffe8b0);
          }
        };
        ringHalf(false);
        g.disc(px, py, 4, INK);
        g.disc(px, py, 3.2, 0xc8783a);
        g.disc(px - 0.6, py - 0.8, 2, 0xffc878);
        ringHalf(true);
        g.glow(px, py, 9, 0xffb060, 0.15);
      });
      body(PI, (px, py) => {
        g.poly(starPts(px, py, 5, 0.32, 4, 0), 0xffffff);
        g.glow(px, py, 10, b, 0.4);
      });
      if (!back) {
        pauldrons(0xd0c4ff, 0x5a48c0, b, 2.4);
        band(-5, -3.6, 5.7, 0x5a48c0);
        line(-5.3, -4.8, 5.3, -4.8, b);
        for (const [u, h] of [[-4, 3.4], [4, 3.4]]) tri(u - 1.3, -5, u + 1.3, -5, u * 1.15, -5 - h, b);
        const [m0, m1] = at(0, -8.6), z = 5 + sin(t * 4) * 0.7;
        g.poly(starPts(m0, m1, z + 1.4, 0.4, 4, 0), INK);
        g.poly(starPts(m0, m1, z, 0.36, 4, 0), 0xffffff);
        g.disc(m0, m1, 1.2, b);
        g.glow(m0, m1, 9, b, 0.35);
      }
      break;
    }
  }
}
