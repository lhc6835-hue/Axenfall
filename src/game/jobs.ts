// Jobs: each one brings two active skills and a trait. A JobCtl rides on a cube and runs its skills as
// small self-contained entities (update + floor / over drawing). Everything it does to enemies goes
// through Run.damageEnemy, so it works the same alone and in co-op; on a teammate's cube the same code
// plays the show with `puppet` set and deals nothing.
import { type Pose, bloodMoon, drawWorn } from './aura';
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
import { boltLine, gon, liquid, scorched, slash, starLines, starPts, wake } from './skillArt';
import { masteryBonus } from './mastery';
import { front, rays, firePillar } from './advArt';
import { BLOW_CUE, blowOf, burst, drawBlow, type Hit } from './impact';
import { ADV_SKILLS, husk } from './advSkills';
import { midas, verdict } from './advSkills2';
import { fang, undone } from './advSkills4';
import { collapse, wisps } from './advSkills5';
import { YULE_BASE, boon } from './yuleJob';
import { ARCADE_BASE, dashWall, extraBall, resume } from './arcadeJob';
import { HEAVEN_BASE, shed } from './heavenJob';
import { LEGACY_BASE, levelUp, wisp } from './legacyJob';
import { AIMS, type AimSpec, type Mark, along, bestSpot, bestWay, marks, watch } from './aim';

export interface Ent {
  t: number;
  dur: number;
  upd?: (dt: number, e: Ent) => void;
  floor?: (g: Gfx, e: Ent) => void;
  over?: (g: Gfx, e: Ent) => void;
  end?: () => void;
}
export interface HitOpt {
  crit?: boolean;
  stun?: number;
  /** damage only: nothing is drawn, heard or felt */
  quiet?: boolean;
}
type Src = 'gun' | 'sword' | 'parry' | 'shot' | 'skill';

const cos = Math.cos, sin = Math.sin, PI = Math.PI;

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

/** jobs whose skills land on fewer foes, or for a shorter time, hit harder for it */
const HEFT: Record<string, number> = { j_dragoon: 1.4, j_storm: 1.25, j_alchemist: 1.2, j_chrono: 1.15, j_heaven: 1.45, j_legacy: 1.12, j_arcade: 1.08, j_xmas: 0.94 };

export class JobCtl {
  ents: Ent[] = [];
  /** seconds until each skill is ready */
  cds: [number, number] = [0, 0];
  puppet = false;
  /** courier: presents lying about */
  boons = 0;
  /** necromancer: gathered souls */
  souls = 0;
  /** the reaper carries more of them */
  get soulCap() {
    return this.def.id === 'j_necro' && this.def.adv === 2 ? 20 : 12;
  }
  private shed = 0;
  /** part of a soul: whole ones are counted, the rest is kept for later */
  gather(n: number) {
    this.shed += n;
    while (this.shed >= 1) {
      this.shed--;
      this.souls = Math.min(this.soulCap, this.souls + 1);
    }
  }
  /** plague master: who is poisoned, for how long, and when it next bites */
  private venoms = new Map<Enemy, { left: number; tk: number }>();
  /** lord of magnetism: until the field can throw shots down again */
  private fieldT = 0;
  /** lord of eternity: while time stands still, what each foe has been dealt; and until death can be undone again */
  tally: Map<Enemy, number> | null = null;
  private saveT = 0;
  /** the dragon king's own burning must not light itself again */
  private biting = false;
  /** judge: until the next answer to a parry; lord of the dead: how many the trait has raised */
  private verdictT = 0;
  private raised = 0;
  /** ninja: the edge right after a dash */
  edge = 0;
  /** paladin: standing in the sanctuary */
  warded = false;
  private count = 0;
  /** warlord: how many wins in a row, and how long they still count */
  rally = 0;
  private rallyT = 0;
  /** divine archer: set while a skill aims the bow */
  bow: Pose['bow'] = null;
  private chainCd = 0;
  private drain = 6;
  /** how much a blood lord may drink in a second */
  private get thirst() {
    return this.def.id === 'j_blood' && this.def.adv === 1 ? 10 : 6;
  }
  private hist: { x: number; y: number; hp: number }[] = [];
  private histT = 0;
  private castT = 0;
  /** cloth and wings follow a softened copy of the motion, so a turn sweeps through them */
  private wear: Pose = { ang: 0, sx: 1, sy: 1, face: 1, vx: 0, vy: 0, ph: 0, wing: 1, rage: 0 };

  /** the arcade king's spare life */
  private coins = 1;

  constructor(public run: Run, public p: Player, public def: JobDef) {}

  /** passive numbers, folded into the run's mods once at the start */
  static mods(def: JobDef, m: { maxHp: number; speed: number; dashCd: number; skillCd: number; skillDmg: number }, lv = 1) {
    const up = masteryBonus(lv);
    m.maxHp += up.hp;
    m.skillCd -= up.cd;
    m.skillDmg += up.dmg;
    if (def.id === 'j_heaven') m.speed += 0.1;
    if (def.id === 'j_paladin') m.maxHp += def.adv === 2 ? 60 : 30;
    if (def.id === 'j_ninja') m.dashCd -= def.adv === 2 ? 0.45 : 0.3;
    if (def.id === 'j_star') m.skillCd -= def.adv === 1 ? 0.25 : 0.2;
  }

  cdOf(i: number) {
    return this.def.skills[i].cd * Math.max(0.35, this.run.mods.skillCd);
  }

  // ---------------- traits ----------------
  /** outgoing damage */
  modDmg(e: Enemy, dmg: number) {
    const adv = this.def.adv;
    switch (this.def.id) {
      case 'j_merc': return this.rallyT > 0 ? dmg * (1 + 0.06 * this.rally) : dmg;
      case 'j_hunter': {
        const big = e.elite || e.boss;
        if (adv === 1) return dmg * (big ? 1.35 : 1) * (1 + 0.2 * clamp((Math.hypot(e.x - this.p.x, e.y - this.p.y) - 50) / 130, 0, 1));
        return dmg * (big ? 1.25 : 1) * (adv === 2 && e.state === 'stun' ? 1.35 : 1);
      }
      case 'j_ninja': return this.edge > 0 ? dmg * 1.5 : dmg;
      case 'j_berserker': return dmg * (1 + (adv === 1 ? 0.7 : 0.6) * (1 - clamp(this.p.hp / this.run.mods.maxHp, 0, 1)));
      case 'j_alchemist': return adv === 2 && (e.elite || e.boss) ? dmg * 1.25 : dmg;
      case 'j_necro': return dmg * (1 + this.souls * 0.015);
      case 'j_star': return dmg * (adv === 1 ? 1.2 : 1.15);
      case 'j_xmas': return dmg * (adv ? 1.15 : 1.1);
      case 'j_heaven': return adv ? dmg * 1.08 : dmg;
      case 'j_legacy': return dmg * (1 + 0.01 * Math.min(20, this.run.level - 1) + (adv ? 0.08 : 0));
      case 'j_arcade': return dmg * (1 + 0.01 * (this.rallyT > 0 ? this.rally : 0) + (adv ? 0.08 : 0));
      case 'j_chrono': return adv === 2 && this.rallyT > 0 ? dmg * (1 + 0.04 * this.rally) : dmg;
      case 'j_blood':
        if (adv === 1) return this.p.hp >= this.run.mods.maxHp * 0.9 ? dmg * 1.15 : dmg;
        return adv === 2 && e.hp < e.max * 0.4 ? dmg * 1.35 : dmg;
    }
    return dmg;
  }

  dealt(e: Enemy, dmg: number, src: Src) {
    const id = this.def.id;
    if (id === 'j_blood' && this.drain > 0) {
      const h = Math.min(this.drain, dmg * (this.def.adv === 1 ? 0.05 : 0.03));
      this.drain -= h;
      this.heal(h);
    }
    const adv = this.def.adv, struck = src === 'gun' || src === 'sword';
    if (id === 'j_alchemist' && adv === 1 && struck) this.venom(e, 3);
    if (id === 'j_dragoon' && adv === 1 && src === 'skill' && !this.biting) this.venom(e, 3);
    if (id === 'j_dragoon' && adv === 2 && src === 'sword' && this.chainCd <= 0 && Math.random() < 0.3) {
      this.chainCd = 0.35;
      fang(this, e);
    }
    if (this.tally) this.tally.set(e, (this.tally.get(e) ?? 0) + dmg);
    if (id === 'j_storm' && struck && this.chainCd <= 0 && Math.random() < (adv === 1 ? 0.3 : 0.18)) {
      this.chainCd = 0.3;
      let from = e;
      const seen = new Set<Enemy>([e]);
      for (let i = 0; i < (adv === 1 ? 5 : 3); i++) {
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
    const adv = this.def.adv;
    if (id === 'j_berserker' && adv === 1 && Math.random() < 0.15) this.pillar(e.x, e.y);
    if (id === 'j_xmas' && this.boons < 6 && Math.random() < (adv ? 0.17 : 0.12)) boon(this, e.x, e.y, !!adv);
    if (id === 'j_legacy' && adv === 2 && Math.random() < 0.14) wisp(this, e.x, e.y, 1.7, 1);
    if (id === 'j_arcade') {
      this.rally = Math.min(20, (this.rallyT > 0 ? this.rally : 0) + 1);
      this.rallyT = 4;
      if (adv === 1 && Math.random() < 0.14) extraBall(this, e.x, e.y);
    }
    if (id === 'j_merc' && ++this.count >= (adv === 1 ? 8 : 10)) {
      this.count = 0;
      if (adv === 1) {
        const { x, y } = e;
        this.later(0.12, () => {
          this.boom(x, y, 30, 0xff5a2a, 0xffd27a, 0.6);
          sfx.cue('j_merc_pop');
          this.area(x, y, 30, 1.6, 140);
        });
      } else if (adv === 2) {
        this.rally = this.rallyT > 0 ? Math.min(5, this.rally + 1) : 1;
        this.rallyT = 10;
        run.fx.pop(this.p.x, this.p.y - 25, `연승 ×${this.rally}`, hex(this.def.a), 1);
      }
      this.p.gun.finishReloadNow();
      this.heal(4);
      run.fx.ring(this.p.x, this.p.y, 4, 18, 0.25, this.def.a, 2);
      run.fx.pop(this.p.x, this.p.y - 16, '장전 완료', hex(this.def.b), 0.9);
    } else if (id === 'j_necro' && this.souls < this.soulCap) {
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
        end: () => {
          this.souls = Math.min(this.soulCap, this.souls + 1);
          if (adv === 2 && this.souls % 4 === 0) this.heal(1);
        },
      });
    } else if (id === 'j_star' && adv === 2) {
      if (Math.random() < 0.18) collapse(this, e.x, e.y);
    } else if (id === 'j_blood' && adv === 2) {
      if (Math.random() < 0.25) this.heal(1);
    } else if (id === 'j_alchemist' && adv === 2) {
      if (Math.random() < 0.15) midas(this, e);
    } else if (id === 'j_alchemist' && Math.random() < (adv === 1 && this.venoms.has(e) ? 0.35 : 0.2)) {
      const x = e.x, y = e.y;
      this.later(0.14, () => {
        this.boom(x, y, 24, 0x7aff6a, 0xe8ffb0, 0.5);
        sfx.cue('j_alch_pop');
        if (adv === 1) for (const q of this.foes(x, y, 30)) this.venom(q, 3);
        this.area(x, y, 24, 1.4, 90);
      });
    }
    // what the lord of the dead kills may get up again on his side
    if (id === 'j_necro' && adv === 1 && this.raised < 5 && Math.random() < 0.15) {
      this.raised++;
      this.later(0.3, () => this.bone(e.x, e.y, 7, this.raised, 1, () => this.raised--));
    }
  }

  /** poison in the blood: it bites every half second until it runs out */
  venom(e: Enemy, sec: number) {
    if (e.dead || e.type === 'dummy' || this.puppet) return;
    const v = this.venoms.get(e);
    if (v) v.left = Math.max(v.left, sec);
    else this.venoms.set(e, { left: sec, tk: 0.5 });
  }
  private stepTraits(dt: number) {
    const run = this.run, p = this.p;
    for (const [e, v] of this.venoms) {
      v.left -= dt;
      v.tk -= dt;
      if (e.dead || v.left <= 0) {
        this.venoms.delete(e);
        continue;
      }
      if (this.def.id === 'j_dragoon') {
        if (Math.random() < dt * 14) run.fx.flame(e.x + rand(-e.r, e.r) * 0.7, e.y - e.z - rand(0, e.r), rand(-10, 10), rand(-44, -18), rand(0.25, 0.45), rand(2, 3.6), Fuel.Fire, { heat: 0.9 });
      } else if (Math.random() < dt * 7) run.fx.spawn(PK.Mote, e.x + rand(-e.r, e.r), e.y - e.z - rand(0, e.r), 0, rand(-30, -14), rand(0.35, 0.6), 0x9ae83a, { c2: 0xeaffb0 });
      if (v.tk > 0) continue;
      v.tk = run.coop ? 1 : 0.5;
      this.biting = true;
      this.hit(e, 0.35 * (v.tk / 0.5), 0, 0, { crit: false, quiet: true });
      this.biting = false;
    }
    this.verdictT -= dt;
    this.saveT -= dt;
    if (this.def.id !== 'j_storm' || this.def.adv !== 2 || this.puppet) return;
    this.fieldT -= dt;
    if (this.fieldT > 0 || !run.shots.some((s) => !s.friendly && !s.lob && s.life > 0 && Math.hypot(s.x - p.x, s.y - p.y) < 36)) return;
    this.fieldT = 4;
    this.sweepShots(p.x, p.y, 58);
    sfx.cue('j_mag_field');
    run.fx.light(p.x, p.y, 90, this.def.a, 0.8, 0.25);
    this.add(0.35, { floor: (g, q) => front(g, p.x, p.y, 12 + 50 * ease.outCubic(q.t / q.dur), 16, this.def.a, 1 - q.t / q.dur) });
  }

  /** the hero's trait: a level gained in the middle of a fight */
  onLevel() {
    if (this.def.id === 'j_legacy' && !this.puppet) levelUp(this);
  }

  onParry(perfect: boolean) {
    if (this.def.id === 'j_heaven' && this.def.adv === 1) shed(this, 4);
    if (this.def.id === 'j_paladin') {
      this.heal(this.def.adv === 2 ? 6 : 4);
      const q = this.def.adv === 1 && this.verdictT <= 0 ? this.foes(this.p.x, this.p.y, 120)[0] : null;
      if (q) {
        this.verdictT = 0.5;
        verdict(this, q);
      }
    }
    if (this.def.id === 'j_chrono') {
      const far = this.def.adv === 1, d = perfect ? (far ? 3.5 : 2.5) : far ? 1.5 : 1;
      if (this.def.adv === 2) this.wind();
      this.cds[0] -= d;
      this.cds[1] -= d;
      this.run.fx.pop(this.p.x, this.p.y - 18, `쿨타임 -${d}초`, hex(this.def.a), 0.9);
    }
  }

  onDash() {
    if (this.def.id === 'j_heaven') shed(this, this.def.adv === 1 ? 7 : 4);
    if (this.def.id === 'j_arcade' && this.def.adv === 2) dashWall(this);
    if (this.def.id !== 'j_ninja') return;
    this.edge = this.def.adv === 2 ? 1.5 : 1;
    if (this.def.adv === 1) husk(this);
  }

  /** clockwright: a parry winds the spring one turn tighter; it runs down after eight seconds */
  private wind() {
    const m = this.run.mods, was = this.rallyT > 0 ? this.rally : 0;
    this.rally = Math.min(5, was + 1);
    this.rallyT = 8;
    m.fireRate += 0.07 * (this.rally - was);
    this.run.fx.pop(this.p.x, this.p.y - 27, `태엽 ×${this.rally}`, hex(this.def.a), 1);
    sfx.cue('j_wind_up', 1, 0.9 + this.rally * 0.07);
  }

  /** a pillar of fire bursts out of the ground (the inferno berserker's trait) */
  private pillar(x: number, y: number) {
    firePillar(this, x, y, 46);
    sfx.cue('j_zerk_pillar');
    this.area(x, y, 24, 1.5, 90);
  }

  /** incoming damage */
  onHurt(dmg: number) {
    if (this.warded) dmg *= 0.5;
    if (this.def.id === 'j_paladin' && this.def.adv === 2) dmg *= 0.85;
    if (this.def.id === 'j_berserker' && this.def.adv === 2 && this.p.hp < this.run.mods.maxHp / 2) dmg *= 0.75;
    if (this.def.id === 'j_dragoon') {
      dmg *= 0.85;
      const { x, y } = this.p;
      if (this.def.adv !== 2) this.fireRing(x, y, 34);
      else this.add(0.3, { floor: (g, q) => front(g, x, y, 10 + 28 * ease.outCubic(q.t / 0.3), 12, this.def.a, 1 - q.t / 0.3) });
      this.area(x, y, 34, 1.2, 160);
    }
    if (this.def.id === 'j_chrono' && this.def.adv === 1 && this.saveT <= 0 && dmg >= this.p.hp && !this.puppet) {
      // once a minute the moment of death is taken back
      const p = this.p, past = this.hist[0] ?? { x: p.x, y: p.y, hp: p.hp }, x0 = p.x, y0 = p.y;
      this.saveT = 60;
      p.x = past.x;
      p.y = past.y;
      p.hp = Math.max(past.hp, this.run.mods.maxHp * 0.4);
      p.inv = 1.5;
      this.hist = [];
      undone(this, x0, y0);
      return 0;
    }
    if (this.def.id === 'j_arcade' && this.coins > 0 && dmg >= this.p.hp && !this.puppet && !this.run.drill?.safe) {
      // one more coin, once a run
      this.coins--;
      this.p.hp = Math.round(this.run.mods.maxHp * (this.def.adv ? 0.6 : 0.4));
      this.p.inv = 2;
      this.run.slowmo(0.5, 0.3);
      this.run.flash(0.3, 0xffe0a0);
      resume(this);
      return 0;
    }
    return dmg;
  }

  // ---------------- toolbox ----------------
  get power() {
    const m = this.run.mods;
    return 14 * (1 + 0.16 * (this.run.level - 1)) * ((m.gunDmg + m.swordDmg) / 2) * m.skillDmg * (HEFT[this.def.id] ?? 1);
  }

  add(dur: number, e: Omit<Ent, 't' | 'dur'>) {
    const q: Ent = { t: 0, dur, ...e };
    this.ents.push(q);
    return q;
  }
  later(t: number, fn: () => void) {
    this.add(t, { end: fn });
  }
  heal(n: number) {
    if (this.puppet || this.p.dead) return;
    this.p.hp = Math.min(this.run.mods.maxHp, this.p.hp + n);
  }

  /** seconds between ticks of a lasting effect: co-op reports hits over the wire, so fewer and bigger */
  get tick() {
    return this.run.coop ? 0.4 : 0.2;
  }

  hit(e: Enemy, mul: number, kx: number, ky: number, o: HitOpt = {}) {
    if (e.dead) return;
    // struck again within a moment: something is grinding on it
    const again = this.run.clock - e.struckAt < 0.45, crit = o.crit ?? Math.random() < 0.1;
    const w = mul * (crit ? 1.25 : 1), x = e.x, y = e.y;
    if (!this.puppet) {
      this.run.weighty = w >= (again ? 2.2 : 1.6);
      const hp = e.hp;
      this.run.damageEnemy(e, this.power * mul * (crit ? 1.5 : 1), kx, ky, crit, 'skill', o.stun ?? 0);
      this.run.weighty = false;
      if (e.hp === hp && !e.dead) return; // it was out of reach after all
    }
    if (o.quiet) return;
    e.struckAt = this.run.clock;
    this.feel(e, x, y, w, kx, ky, again);
  }

  /** what was landed since the last frame, answered once however many were struck */
  private blow = { w: 0, n: 0, kills: 0, x: 0, y: 0, again: true };
  /** stopped time is rationed, so a storm of blows doesn't turn into a slide show */
  private stopLeft = 0.14;
  /** where blows were just drawn: one mark to a spot, or a crowd turns into a white cloud */
  private marks: { x: number; y: number; t: number }[] = [];

  private feel(e: Enemy, x: number, y: number, w: number, kx: number, ky: number, again: boolean) {
    if (again && w < 0.55) {
      // smouldering, not striking
      e.jolt = Math.max(e.jolt, 1);
      if (Math.random() < 0.5) this.run.fx.sparks(x, y - e.z, -PI / 2, 1.2, 2, 120, this.def.a, 0xffffff, 0.16);
      return;
    }
    const b = this.blow, away = Math.hypot(kx, ky) > 1 ? Math.atan2(ky, kx) : Math.atan2(y - this.p.y, x - this.p.x);
    const k = clamp((0.35 + 0.25 * w) * (again ? 0.72 : 1), 0.4, 1.6), how = blowOf(this.def.id, this.def.adv);
    b.w = Math.max(b.w, w);
    b.n++;
    if (e.dead || e.hp <= 0) b.kills++;
    b.x += cos(away);
    b.y += sin(away);
    if (!again) b.again = false;
    e.jolt = Math.max(e.jolt, 1.2 + 2 * k);
    const now = this.run.clock, room = this.marks.every((m) => Math.hypot(m.x - x, m.y - y) > 27);
    const h: Hit = { x: x - cos(away) * e.r * 0.35, y: y - e.z - sin(away) * e.r * 0.35, a: away + rand(-0.2, 0.2), r: e.r, k, how, c: this.def.a, seed: rand(0, 99) };
    burst(this.run.fx, e, h, room);
    if (!room) return;
    this.marks.push({ x, y, t: now });
    this.add(0.13 + 0.07 * k, { over: (g, q) => drawBlow(g, h, q.t / q.dur) });
  }

  /** stop, shove and sound for everything that landed this frame */
  private land(dt: number) {
    const b = this.blow, run = this.run;
    this.stopLeft = Math.min(0.14, this.stopLeft + dt * 0.24);
    this.marks = this.marks.filter((m) => run.clock - m.t < 0.1);
    if (!b.n) return;
    const w = Math.min(5, b.w), heavy = !b.again && w >= 1.6;
    sfx.cue(BLOW_CUE[blowOf(this.def.id, this.def.adv)], clamp(0.45 + 0.16 * w, 0.5, 1.15) * (this.puppet ? 0.5 : 1), clamp(1.16 - 0.06 * w, 0.86, 1.12));
    if (!this.puppet && !run.demo) {
      const want = b.again ? (w >= 1.2 ? 0.032 : 0.016) : clamp(0.026 + 0.011 * w + 0.002 * b.n + 0.006 * b.kills, 0.03, 0.1), stop = Math.min(want, this.stopLeft);
      if (stop > 0.012) {
        run.hitstop(stop);
        this.stopLeft -= stop;
      }
      run.shake(b.again ? 1.6 : Math.min(8, 2 + w * 1.1 + b.n * 0.15));
      // the view goes with the blow
      if (Math.hypot(b.x, b.y) > b.n * 0.5) run.camKick(Math.atan2(b.y, b.x) + PI, b.again ? 0.8 : Math.min(5, 1 + w * 0.8));
      if (heavy) sfx.duckMusic(0.3, 0.1);
    }
    b.w = b.n = b.kills = b.x = b.y = 0;
    b.again = true;
  }

  foes(x: number, y: number, r: number) {
    const out: { e: Enemy; d: number }[] = [];
    for (const e of this.run.enemies) {
      if (e.dead || e.spawnT > 0.2 || e.z > 20) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < r + e.r) out.push({ e, d });
    }
    return out.sort((a, b) => a.d - b.d).map((q) => q.e);
  }

  /** everything within r takes mul; kb pushes out (negative pulls in) */
  area(x: number, y: number, r: number, mul: number, kb = 0, o: HitOpt = {}) {
    const list = this.foes(x, y, r);
    for (const e of list) {
      const d = Math.hypot(e.x - x, e.y - y) || 1;
      this.hit(e, mul, ((e.x - x) / d) * kb, ((e.y - y) / d) * kb, o);
    }
    return list.length;
  }

  // ---------------- aiming ----------------
  /** where this cast goes: skills that are dropped somewhere read it */
  mark: [number, number] = [0, 0];
  /** the direction of this cast; skills that go on for a while read it again as it follows the crowd */
  facing = { a: 0 };
  private turning: { f: { a: number }; s: AimSpec & { k: 'way' }; t: number; next: number; want: number }[] = [];

  /** foes near (x, y) as they will stand in `lead` seconds, with what each is worth */
  foresee(x: number, y: number, range: number, lead = 0) {
    return marks(this.run, x, y, range, lead, !this.puppet);
  }

  /** the thickest place for a circle of radius r within reach, or null when nobody is there */
  thick(x: number, y: number, reach: number, r: number, lead = 0) {
    return bestSpot(this.run, this.foresee(x, y, reach + r, lead), x, y, reach, r, !this.puppet);
  }

  /** settles mark and facing for skill i. The mouse, when it is in use, is only helped, not overruled */
  private take(i: number, aim: number, mouse: boolean) {
    const p = this.p, s = AIMS[this.def.adv ? `${this.def.id}.${this.def.adv}` : this.def.id]?.[i] ?? { k: 'self' };
    this.mark = [p.x + cos(aim) * 70, p.y + sin(aim) * 70];
    if (s.k === 'spot') {
      const b = this.thick(p.x, p.y, s.reach, s.r, s.lead);
      if (b) {
        this.mark = b.at;
        if (Math.hypot(b.at[0] - p.x, b.at[1] - p.y) > 6) aim = Math.atan2(b.at[1] - p.y, b.at[0] - p.x);
      }
      if (s.bar) {
        const [L, w] = s.bar, [x, y] = this.mark, across = aim + PI / 2 - 0.35;
        aim = bestWay(this.foresee(x, y, L + 20, s.lead), x, y, (u, v, er) => (Math.abs(u) > L + er ? 0 : Math.max(0, 1 - Math.max(0, Math.abs(v) - er) / w)), across)?.a ?? across;
      }
    } else if (s.k === 'way') aim = this.lineUp(s, aim, mouse ? 0.65 : PI) ?? (mouse ? this.lineUp(s, aim, PI) : null) ?? aim;
    return aim;
  }
  private lineUp(s: AimSpec & { k: 'way' }, prefer: number, free: number) {
    return bestWay(this.foresee(this.p.x, this.p.y, 270, s.lead), this.p.x, this.p.y, s.shape, prefer, free)?.a ?? null;
  }

  /** long skills keep turning toward the thickest of them, without snapping between two like groups */
  private steer(dt: number) {
    const p = this.p;
    for (const q of this.turning) {
      q.t -= dt;
      q.next -= dt;
      if (q.next <= 0) {
        q.next = 0.1;
        const ms = this.foresee(p.x, p.y, 270, q.s.lead), b = bestWay(ms, p.x, p.y, q.s.shape, q.want, PI);
        if (b && (Math.abs(angDiff(q.want, b.a)) < 0.35 || b.n > along(ms, p.x, p.y, q.want, q.s.shape) * 1.3)) q.want = b.a;
      }
      q.f.a += clamp(angDiff(q.f.a, q.want), -8 * dt, 8 * dt);
    }
    this.turning = this.turning.filter((q) => q.t > 0);
  }

  /** for things that wander: where the thickest crowd round (x, y) is, asked every frame, thought over five times a second */
  seeker(reach: number, r: number, lead = 0.2) {
    let wait = 0, to: [number, number] | null = null;
    return (dt: number, x: number, y: number) => {
      wait -= dt;
      if (wait > 0) return to;
      wait = 0.2;
      const b = this.thick(x, y, reach, r, lead), old = to && this.thick(to[0], to[1], 24, r, lead);
      // it stays with the group it has until another is clearly better
      to = old && b && b.n < old.n * 1.35 && Math.hypot(old.at[0] - x, old.at[1] - y) < reach ? old.at : b && b.at;
      return to;
    };
  }

  /** for skills that strike many times: the foe whose surroundings (r) hold the most not yet struck. `used` remembers */
  pick(x: number, y: number, range: number, r: number, used: Map<Enemy, number>, lead = 0): Mark | null {
    const ms = this.foresee(x, y, range, lead);
    let best: Mark | null = null, bn = 0;
    for (const m of ms) {
      let n = 0;
      for (const o of ms) if (Math.hypot(o.x - m.x, o.y - m.y) < r + o.r) n += o.w / (1 + (o.e.boss ? 0.6 : 1.6) * (used.get(o.e) ?? 0));
      if (n > bn) {
        bn = n;
        best = m;
      }
    }
    if (best) for (const o of ms) if (Math.hypot(o.x - best.x, o.y - best.y) < r + o.r) used.set(o.e, (used.get(o.e) ?? 0) + 1);
    return best;
  }

  /** up to n foes no closer to each other than `space`, chosen together so that circles of r on them hold the most */
  spread(n: number, x: number, y: number, range: number, r: number, space: number, lead = 0): Mark[] {
    const ms = this.foresee(x, y, range, lead).sort((a, b) => b.w - a.w).slice(0, 52);
    const near = ms.map((m) => ms.flatMap((o, j) => (Math.hypot(o.x - m.x, o.y - m.y) < r + o.r ? [j] : [])));
    let best: Mark[] = [], bn = 0;
    // starting from each of the best placed
    const from = ms.map((_, i) => i).sort((a, b) => near[b].length - near[a].length);
    for (const s of from.slice(0, 7).concat(from.filter((_, i) => i > 6 && i % 5 === 0))) {
      const got: number[] = [], hits = new Float32Array(ms.length);
      let sum = 0;
      for (let next = s; next >= 0 && got.length < n; ) {
        got.push(next);
        for (const j of near[next]) {
          sum += ms[j].w / (1 + hits[j] * 0.8);
          hits[j]++;
        }
        next = -1;
        let top = 0;
        for (let i = 0; i < ms.length; i++) {
          if (got.some((q) => Math.hypot(ms[q].x - ms[i].x, ms[q].y - ms[i].y) < space)) continue;
          let v = 0;
          for (const j of near[i]) v += ms[j].w / (1 + hits[j] * 0.8);
          if (v > top) {
            top = v;
            next = i;
          }
        }
      }
      if (sum > bn) {
        bn = sum;
        best = got.map((i) => ms[i]);
      }
    }
    return best;
  }

  /** for skills that go from foe to foe: the run of up to n, no hop longer than `hop`, that passes the most */
  chain(n: number, first: number, hop: number): Enemy[] {
    const ms = this.foresee(this.p.x, this.p.y, first + hop * 3);
    let best: Mark[] = [], bn = -1;
    const starts = ms.filter((m) => Math.hypot(m.x - this.p.x, m.y - this.p.y) < first + m.r).slice(0, 40);
    for (const s of starts) {
      const path = [s], left = new Set(ms);
      left.delete(s);
      let v = s.w - Math.hypot(s.x - this.p.x, s.y - this.p.y) / 400;
      while (path.length < n) {
        const l = path[path.length - 1];
        let q: Mark | null = null, qd = hop;
        for (const m of left) {
          const d = Math.hypot(m.x - l.x, m.y - l.y) - m.r;
          if (d < qd) {
            qd = d;
            q = m;
          }
        }
        if (!q) break;
        left.delete(q);
        path.push(q);
        v += q.w - qd / 400;
      }
      if (v > bn) {
        bn = v;
        best = path;
      }
    }
    return best.map((m) => m.e);
  }

  /** hostile bullets inside r are swept away */
  sweepShots(x: number, y: number, r: number) {
    if (this.puppet) return;
    for (const s of this.run.shots) {
      if (s.friendly || s.lob || Math.hypot(s.x - x, s.y - y) > r) continue;
      s.life = 0;
      if (s.boom) s.boom.owner.sawOut = 0;
      this.run.fx.sparks(s.x, s.y, 0, PI, 5, 110, s.c, 0xffffff, 0.2);
      if (this.run.coop && s.sid) this.run.coop.shotHit(s.sid);
    }
  }

  shake(a: number) {
    this.run.shake(this.puppet ? a * 0.4 : a);
  }

  boom(x: number, y: number, r: number, c: number, hot: number, k = 1) {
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
  }

  /** a burnt mark that cools down */
  scar(x: number, y: number, r: number, c: number) {
    this.add(2.2, {
      floor: (g, e) => {
        const k = 1 - e.t / e.dur;
        scorched(g, x, y, r, k * k * 1.2, Math.min(1, k * 2), e.t, c);
      },
    });
  }

  bolt(x0: number, y0: number, x1: number, y1: number, amp = 6, dur = 0.16) {
    this.add(dur, { over: (g, e) => boltLine(g, x0, y0, x1, y1, amp, this.def.a, 1 - e.t / e.dur) });
    this.run.fx.sparks(x1, y1, 0, PI, 5, 130, this.def.a, 0xffffff, 0.2);
    this.run.fx.light(x1, y1, 26, this.def.a, 0.8, 0.12);
    sfx.cue('j_storm_arc');
  }

  fireRing(x: number, y: number, r: number) {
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
    sfx.cue('j_drag_ring');
  }

  // ---------------- casting ----------------
  ready(i: number) {
    return this.cds[i] <= 0;
  }

  /** at: a teammate's cast, already aimed on their side; otherwise `aim` is only where to look first */
  cast(i: number, aim: number, at?: [number, number], mouse = false) {
    const p = this.p, run = this.run, d = this.def;
    if (at) this.mark = at;
    else aim = this.take(i, aim, mouse);
    this.facing = { a: aim };
    const spec = AIMS[d.adv ? `${d.id}.${d.adv}` : d.id]?.[i];
    if (spec?.k === 'way' && spec.hold) this.turning.push({ f: this.facing, s: spec, t: spec.hold, next: 0.1, want: aim });
    this.cds[i] = this.cdOf(i);
    this.castT = 0.35;
    p.swordAim = aim;
    // the call: a rune opens under the feet and the name rises
    run.fx.pop(p.x, p.y - 20, d.skills[i].name, hex(d.b), 1.05, true);
    run.fx.light(p.x, p.y, 50, d.a, 0.9, 0.25);
    if (!d.adv)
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
    if (d.adv) {
      // an advanced class calls louder: a wave across the ground and a blade of light standing over it
      const seed = rand(0, 99);
      this.add(0.4, {
        floor: (g, e) => {
          const k = e.t / e.dur;
          front(g, p.x, p.y + 2, 10 + 32 * ease.outCubic(k), 15, d.a, (1 - k) * 0.8);
        },
        over: (g, e) => {
          const k = e.t / e.dur, w = 8 * (1 - k) * (1 - k), h = 34 + 66 * ease.outCubic(k), y = p.y - p.lift;
          g.poly([p.x, y - h, p.x + w, y - 8, p.x, y + 6, p.x - w, y - 8], d.a, 0.6 * (1 - k), true);
          g.poly([p.x, y - h * 0.8, p.x + w * 0.4, y - 8, p.x, y, p.x - w * 0.4, y - 8], 0xffffff, 0.8 * (1 - k), true);
          if (k < 0.5) rays(g, p.x, y, 26 + 20 * k, 9, seed, d.a, 1 - k * 2, 0.09);
        },
      });
    }
    if (d.id === 'j_star' && d.adv === 1) wisps(this);
    const own = d.adv && ADV_SKILLS[d.id]?.[d.adv - 1][i];
    if (own) return own(this, aim);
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
      case 'j_xmas': return YULE_BASE[i](this, aim);
      case 'j_heaven': return HEAVEN_BASE[i](this, aim);
      case 'j_legacy': return LEGACY_BASE[i](this, aim);
      case 'j_arcade': return ARCADE_BASE[i](this, aim);
    }
  }

  // ---------------- mercenary ----------------
  private grenade() {
    const p = this.p, sx = p.x, sy = p.y, [tx, ty] = this.mark;
    sfx.cue('j_merc_pin');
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
        sfx.cue('j_merc_boom');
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
    sfx.cue('j_merc_cry');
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
  buff(dur: number, speed: number, rate: number) {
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
      sfx.cue('j_hunt_set');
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
          sfx.cue('j_hunt_snap');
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
    const [cx, cy] = this.mark, R = 48, run = this.run;
    let acc = 0, tk = 0;
    sfx.cue('j_hunt_volley');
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
          this.area(cx, cy, R, 3.4 * tk, 12);
          sfx.cue('j_hunt_rain');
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
    sfx.cue('j_ninja_throw');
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
    const N = 8;
    const p = this.p, run = this.run;
    // the path that passes the most of them, always on to the nearest one left
    const path = this.chain(N, 130, 90);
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
          sfx.cue('j_ninja_dash');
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
      sfx.cue('j_ninja_iai');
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
          sfx.cue('j_zerk_spin');
        }
        if (tk <= 0) {
          tk = this.tick;
          if (this.area(p.x, p.y, R, 4.6 * tk, 70)) {
            sfx.slashHit('axe');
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
    sfx.cue('j_zerk_smash');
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
        sfx.cue('j_zerk_split');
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
    const p = this.p, run = this.run, [cx, cy] = this.mark;
    sfx.cue('j_alch_cork');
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
          sfx.cue('j_alch_smash');
          sfx.cue('j_alch_fizz', 1, 1, 0.2);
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
    sfx.cue('j_alch_gild');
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
    const p = this.p, run = this.run, used = new Map<Enemy, number>();
    sfx.cue('j_holy_call');
    for (let i = 0; i < 6; i++) {
      const e = this.pick(p.x, p.y, 170, 18, used, 0.35 + i * 0.08);
      const a = rand(0, TAU), o = e ? 0 : rand(30, 80);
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
          sfx.cue('j_holy_strike');
        });
      });
    }
  }

  private sanctuary() {
    const p = this.p, run = this.run, x = p.x, y = p.y, R = 52;
    let tk = 0;
    sfx.cue('j_holy_ward');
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
    const p = this.p, run = this.run, used = new Map<Enemy, number>();
    for (let i = 0; i < 7; i++)
      this.later(0.12 + i * 0.13, () => {
        const e = this.pick(p.x, p.y, 175, 22, used);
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
        sfx.cue('j_storm_strike');
      });
  }

  private stormform() {
    const p = this.p, run = this.run;
    let tk = 0;
    this.buff(5, 0.25, 0);
    run.fx.ring(p.x, p.y, 4, 60, 0.35, 0xbfe8ff, 3);
    this.bolt(p.x + 20, p.y - 200, p.x, p.y, 12, 0.3);
    this.shake(6);
    sfx.cue('j_storm_form');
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
        // drums of lightning circle the body, sparks crawl over the body
        for (let i = 0; i < 6; i++) {
          const a = e.t * 2.6 + (i / 6) * TAU, x = p.x + cos(a) * 18, y = p.y + sin(a) * 18;
          g.disc(x, y, 2.6, 0x12304a, k);
          g.ring(x, y, 2.4, 1, 0x9adcff, k);
          if (Math.random() < 0.2) {
            const b = e.t * 2.6 + ((i + 1) / 6) * TAU;
            boltLine(g, x, y, p.x + cos(b) * 18, p.y + sin(b) * 18, 3, 0x6ac8ff, 0.9 * k, false);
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
    sfx.cue('j_necro_raise');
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
      this.later(0.15 + i * 0.07, () => this.bone(x + cos(a0) * 30, y + sin(a0) * 30, 12, i));
    }
  }

  /** one of the dead gets up and fights beside him for `dur` seconds */
  bone(x: number, y: number, dur: number, i: number, mul = 1, gone?: () => void) {
    const p = this.p, run = this.run, a0 = i * 2.4;
    const s = { x, y, face: a0, cd: rand(0.1, 0.4), swing: 1, hop: rand(0, 6) };
    run.fx.dust(s.x, s.y + 3, 6);
    run.fx.ring(s.x, s.y, 2, 14, 0.3, 0x5affa8, 2);
    run.fx.shards(s.x, s.y, 5, 0x4a4438, 0x2a2620, 0.8);
    for (let q = 0; q < 8; q++) run.fx.flame(s.x + rand(-5, 5), s.y + 4, rand(-12, 12), rand(-90, -30), rand(0.3, 0.6), rand(2.6, 4.4), Fuel.Soul, { heat: 1.2 });
    this.add(dur, {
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
          this.hit(t, 1.1 * mul, cos(s.face) * 70, sin(s.face) * 70);
          run.fx.crescent(s.x, s.y, 13, s.face - 1.1, s.face + 1.1, 3, 0x9affc8, 0.14);
          sfx.cue('j_necro_bite');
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
        gone?.();
      },
    });
  }

  private soulStorm() {
    const p = this.p, run = this.run;
    const n = 5 + (this.puppet ? 5 : this.souls);
    this.souls = 0;
    run.fx.ring(p.x, p.y, 4, 46, 0.4, 0x5affa8, 3);
    sfx.cue('j_necro_storm');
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
          sfx.cue('j_necro_soul');
        },
      });
    }
  }

  // ---------------- dragoon ----------------
  private breath() {
    const p = this.p, run = this.run, L = 98, W = 0.46, T0 = 0.14;
    let tk = 0, acc = 0, snd = 0, rest = 0, face = this.facing, dir = face.a;
    this.add(1.64, {
      upd: (dt, e) => {
        // the head swings round to the aim, it does not jump there
        const turn = angDiff(dir, face.a);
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
        if (!snd) {
          snd = 1;
          sfx.cue('j_drag_breath');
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
    const p = this.p, run = this.run, sx = p.x, sy = p.y, [tx, ty] = this.mark, T = 0.75;
    run.fx.dust(sx, sy + 4, 16);
    run.fx.ring(sx, sy, 4, 26, 0.3, 0xffe080, 2);
    sfx.cue('j_drag_leap');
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
        sfx.cue('j_drag_land');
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
    sfx.cue('j_time_stop');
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
        if (Math.floor(e.t * 2) !== Math.floor((e.t - dt) * 2)) sfx.cue('j_time_tick', 1, 0.9 + (e.t / e.dur) * 0.4);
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
        sfx.cue('j_time_shatter');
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
    sfx.cue('j_time_rewind');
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
            sfx.cue('j_time_tick', 0.8, 1.3);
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
        sfx.cue('j_time_arrive');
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
        sfx.cue('j_blood_spear', 1, 0.92 + row * 0.08);
      });
    }
  }

  private bloodMoon() {
    const p = this.p, run = this.run, D = 6;
    let tk = 0.7;
    sfx.cue('j_blood_moon');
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
        sfx.cue('j_blood_drain');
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
        // the moon comes up over the field, under everyone fighting on it
        const up = ease.outCubic(Math.min(1, e.t * 1.2));
        bloodMoon(g, -g.ox + g.w * 0.3, -g.oy + g.h * 0.33 + (1 - up) * 60, e.t, k, clamp((e.t - 0.3) / 1.1, 0, 1));
        g.ring(p.x, p.y + 3, 16 + sin(e.t * 5) * 2, 1, 0xff4a5a, 0.8 * k, 0.7);
        starLines(g, p.x, p.y + 3, 16, 5, 2, e.t, 0xff2a4a, 0.5 * k);
      },
    });
  }

  // ---------------- star ----------------
  private blackHole() {
    const run = this.run, p = this.p, [x, y] = this.mark, F = 0.32;
    // a seed of dark matter is thrown there first
    const sx = p.x, sy = p.y - 4;
    sfx.cue('j_star_seed');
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
    sfx.cue('j_star_open');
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
        sfx.cue('j_star_nova');
        sfx.duckMusic(0.6, 0.8);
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
    const p = this.p, run = this.run, used = new Map<Enemy, number>();
    const cs = [0xffd86a, 0x9af6ff, 0xd8a8ff, 0xff9ac0];
    sfx.cue('j_star_call');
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
        const t = this.pick(p.x, p.y, 175, 22, used, 0.42);
        const a = rand(0, TAU), o = t ? rand(0, 5) : rand(20, 100), x = (t ? t.x : p.x) + cos(a) * o, y = (t ? t.y : p.y) + sin(a) * o, c = cs[i % 4], F = 0.42;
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
            sfx.cue('j_star_fall');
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
    if (!this.puppet) watch(this.run.enemies, dt);
    this.steer(dt);
    this.updateWear(dt);
    this.stepTraits(dt);
    for (const i of [0, 1]) {
      const was = this.cds[i];
      this.cds[i] = was - dt;
      if (was > 0 && was <= dt && !this.puppet && !this.run.demo) sfx.cue('j_ready', 1, i ? 1.12 : 1);
    }
    this.edge -= dt;
    this.rallyT -= dt;
    if (this.rallyT <= 0 && this.rally) {
      if (this.def.id === 'j_chrono') this.run.mods.fireRate -= 0.07 * this.rally;
      this.rally = 0;
    }
    this.chainCd -= dt;
    this.castT -= dt;
    this.drain = Math.min(this.thirst, this.drain + dt * this.thirst);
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
    this.land(dt);
  }

  drawFloor(g: Gfx) {
    for (const e of this.ents) e.floor?.(g, e);
  }
  drawOver(g: Gfx) {
    for (const e of this.ents) e.over?.(g, e);
  }

  /** the job's aura, behind the cube (and the little there is in front), following the body's own motion */
  drawWorn(g: Gfx, x: number, y: number, time: number, back: boolean, ang: number, sx: number, sy: number) {
    const hot = this.castT > 0 ? this.castT / 0.35 : 0;
    const w = this.wear;
    w.ang = ang;
    w.sx = sx;
    w.sy = sy;
    w.bow = this.bow;
    w.rage = 1 - clamp(this.p.hp / this.run.mods.maxHp, 0, 1);
    drawWorn(g, this.def, x, y, time, back, w, this.def.id === 'j_merc' || this.def.id === 'j_chrono' ? this.rally : this.souls);
    if (back && hot > 0) g.glow(x, y, 20, this.def.a, hot * 0.45);
    if (back && this.edge > 0 && this.def.id === 'j_ninja') g.glow(x, y, 18, this.def.a, Math.min(1, this.edge) * 0.6);
  }
}
