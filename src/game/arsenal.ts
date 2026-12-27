// What the weapons of the last world let loose. Each one behaves in its own way: blocks that split in a cross,
// moons that skip from foe to foe, a beam that bends, pieces that lock together, bolts, spikes, a cleared line.
// A teammate's weapon plays the same scenes with `puppet` set and hurts nothing on this screen.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, mix, rand, segDist } from '../engine/math';
import { sfx } from '../engine/audio';
import { gunLook } from './data';
import type { Enemy } from './enemies';
import { Fuel } from './fire';
import { PK } from './fx';
import type { GunCtl } from './weapons';
import { CHARM, DUO_T, HY, burst, face, pop } from './hyeonGun';
import { YuleArms } from './yuleArms';

/** a round you can see fly */
interface Round {
  k: 'block' | 'moon' | 'piece' | 'cut' | 'word';
  x: number; y: number; a: number; v: number;
  t: number;
  dmg: number; crit: boolean; knock: number;
  puppet: boolean;
  spin: number;
  /** moon: how many more foes; piece: which tetromino */
  n: number;
  last?: Enemy;
  /** moon: the foe it is on its way to */
  to?: Enemy;
  /** cut: turn rate, and who it has met */
  bend: number;
  hit?: Set<Enemy>;
  dead?: boolean;
  gun?: GunCtl;
  /** awakened moons fly in twos and meet where the last one ends */
  pair?: { left: number; x: number; y: number; met: boolean };
  /** moon: the violet one of the two; word: the one that says it again */
  dark?: boolean;
}
/** the seven pieces as cells round their middle */
const PIECES: [number, number][][] = [
  [[-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0]],
  [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
  [[-1, 0], [0, 0], [1, 0], [0, -1]],
  [[-1, 0.5], [0, 0.5], [0, -0.5], [1, -0.5]],
  [[-1, -0.5], [0, -0.5], [0, 0.5], [1, 0.5]],
  [[-1, 0.5], [0, 0.5], [1, 0.5], [1, -0.5]],
  [[-1, 0.5], [0, 0.5], [1, 0.5], [-1, -0.5]],
];
/** pieces a foe can carry before they give way */
const LOCK = 4;

export class Arsenal extends YuleArms {
  private rounds: Round[] = [];
  /** pieces lodged in a foe: count, when the last one landed, where they sit */
  private lodged = new Map<Enemy, { n: number; t: number; at: { a: number; p: number; r: number }[] }>();
  private shotN = 0;
  /** foes on their way to being smiled at: hits taken, and since when nothing was added */
  private charmed = new Map<Enemy, { n: number; t: number }>();

  // ---------------- guns ----------------
  /** a round leaves the muzzle; false: this gun fires plain bullets */
  fire(gun: GunCtl, x: number, y: number, a: number, crit: boolean, extra: number): boolean {
    const look = gunLook(gun.def), dmg = gun.dmg() * (crit ? 2 : 1), puppet = gun.puppet;
    const base = { x, y, a, t: 0, dmg, crit, knock: gun.def.knock, puppet, spin: 0, bend: 0, gun };
    if (look === 'shard') this.lance(gun, x, y, a, dmg, crit, extra);
    else if (look === 'tome') this.spell(gun, x, y, a, dmg, crit, extra);
    else if (look === 'arcade') this.snap(gun, x, y, a, dmg, crit, extra);
    else if (look === 'gift') this.post(gun, x, y, a, dmg, crit, extra);
    else if (look === 'lord') this.rounds.push({ ...base, k: 'block', v: 470, n: 0 });
    else if (look === 'dusk') {
      const n = (gun.def.bounce ?? 0) + extra;
      if (gun.def.awake) {
        const pair = { left: 2, x, y, met: false };
        for (const s of [-1, 1]) this.rounds.push({ ...base, k: 'moon', a: a + s * 0.09, v: 400, n, hit: new Set(), pair, dark: s > 0 });
      } else this.rounds.push({ ...base, k: 'moon', v: 400, n, hit: new Set() });
    }
    else if (look === 'origin') this.rounds.push({ ...base, k: 'piece', v: 520, n: this.shotN++ % 7, spin: 0 });
    else if (look === 'rime') this.beam(gun, x, y, a, dmg, crit);
    else if (look === 'hyeon') {
      const word = { ...base, k: 'word' as const, v: 600, n: gun.def.pierce + this.run.mods.pierce };
      this.rounds.push({ ...word, hit: new Set() });
      // ...and once more, from the lower barrel
      this.after(0.5 / gun.rate(), () => {
        if (this.run.over) return;
        const s = 4.2 * gun.fy;
        let [mx, my] = gun.muzzle(), b = a;
        if (gun.duo > 0 && !puppet) {
          // while the two are out, they take turns saying it
          [mx, my] = this.duoAt((this.shotN++ % 2) * 2 - 1);
        } else {
          mx -= Math.sin(a) * s;
          my += Math.cos(a) * s;
        }
        // the gun may have turned to someone else in the meantime
        if (gun.hasTarget && !puppet) b = Math.atan2(gun.targetY - my, gun.targetX - mx);
        this.rounds.push({ ...word, x: mx, y: my, a: b, dark: true, hit: new Set() });
        this.run.fx.flare(mx, my, 3.4, HY.white, 0.05);
        gun.kick = Math.max(gun.kick, gun.hold.kick * 0.7);
        sfx.cue('shot_hyeon_b');
      });
    }
    else return false;
    return true;
  }

  /** the frost beam: runs to the first foe, bends three ways out of its back */
  private beam(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean) {
    const run = this.run, puppet = gun.puppet;
    const cast = (x0: number, y0: number, b: number, len: number, d: number, skip?: Enemy): { x: number; y: number; e?: Enemy } => {
      const ca = Math.cos(b), sa = Math.sin(b);
      let best: Enemy | undefined, bt = len;
      for (const e of run.enemies) {
        if (e.dead || e === skip) continue;
        const t = (e.x - x0) * ca + (e.y - y0) * sa;
        if (t < 0 || t - e.r > bt) continue;
        const off = Math.abs((e.x - x0) * -sa + (e.y - y0) * ca);
        if (off > e.r + 2.5) continue;
        const enter = Math.max(0, t - Math.sqrt(Math.max(0, (e.r + 2.5) ** 2 - off * off)));
        if (enter < bt) {
          bt = enter;
          best = e;
        }
      }
      if (best && !puppet) run.damageEnemy(best, d, ca * gun.def.knock, sa * gun.def.knock, crit, 'gun');
      return { x: x0 + ca * bt, y: y0 + sa * bt, e: best };
    };
    const end = cast(x, y, a, Math.max(gun.def.range, run.g.w * 0.6), dmg);
    const paths: number[][] = [[x, y, end.x, end.y, 3]];
    if (end.e) {
      const e = end.e;
      for (const off of [-0.55, 0, 0.55]) {
        const b = a + off, sx = e.x + Math.cos(b) * e.r, sy = e.y + Math.sin(b) * e.r;
        const h = cast(sx, sy, b, 120, dmg * 0.5, e);
        paths.push([sx, sy, h.x, h.y, 1.4]);
      }
      const c = this.shotN++ % 3;
      if (c === 0) run.fx.shards(end.x, end.y, 2, 0xd8f8ff, 0x7ac8e8, 0.7, a + Math.PI, 0.9);
      run.fx.spawn(PK.Star, end.x + rand(-4, 4), end.y + rand(-4, 4), rand(-20, 20), rand(-30, 0), rand(0.2, 0.4), 0xd8f8ff, { s: rand(1, 2) });
      run.fx.light(end.x, end.y, 26, 0x8af0ff, 0.5, 0.08);
      if (gun.def.awake) run.awake.landed(gun, e, end.x, end.y);
    }
    // slightly longer than the gap between shots: the beam never breaks
    this.scene(0.1, false, (g, k) => {
      const f = 1 - k * 0.7;
      for (const [x0, y0, x1, y1, w] of paths) {
        g.glowLine(x0, y0, x1, y1, 4 + w * 2.4, 0x6ae0ff, 0.42 * f);
        g.beam(x0, y0, x1, y1, w * f + 1, 0x8af0ff, 0.9);
        g.beam(x0, y0, x1, y1, Math.max(1, w * 0.5 * f), 0xffffff, 1);
      }
      g.disc(end.x, end.y, 3.4 * f, 0xffffff);
      g.glow(end.x, end.y, 14, 0x8af0ff, 0.6 * f);
    });
  }

  /** a red block bursts: a square blast, then an arm of blocks out of each side */
  private crossBurst(x: number, y: number, r: Round) {
    const run = this.run, fx = run.fx;
    this.area(x, y, 26, r.dmg, 'gun', r.knock, r.crit, r.puppet);
    const S = 13;
    this.scene(0.34, false, (g, k) => {
      const f = 1 - k, w = 8 + ease.outCubic(Math.min(1, k * 2)) * 22;
      g.quad(x, y, 0, -w, -w, w * 2, 2.4 * f + 0.6, 0xff7a5c);
      g.quad(x, y, 0, -w, w - 2, w * 2, 2.4 * f + 0.6, 0xff7a5c);
      g.quad(x, y, 0, -w, -w, 2.4 * f + 0.6, w * 2, 0xff7a5c);
      g.quad(x, y, 0, w - 2, -w, 2.4 * f + 0.6, w * 2, 0xff7a5c);
      if (k < 0.3) g.quad(x, y, 0, -9, -9, 18, 18, k < 0.14 ? 0xffffff : 0xffc08a);
      g.glow(x, y, 44, 0xff4a30, 0.8 * f);
    });
    for (let step = 1; step <= 3; step++)
      this.after(step * 0.045, () => {
        for (let q = 0; q < 4; q++) {
          const bx = x + Math.round(Math.cos((q * TAU) / 4)) * S * (step + 0.7), by = y + Math.round(Math.sin((q * TAU) / 4)) * S * (step + 0.7);
          this.area(bx, by, 7, r.dmg * 0.3, 'gun', r.knock * 0.3, false, r.puppet);
          this.redBlock(bx, by, S - 1, 0.3);
        }
      });
    fx.sparks(x, y, 0, Math.PI, 14, 230, 0xff7a4a, 0xffffff, 0.35);
    for (let i = 0; i < 6; i++) fx.chunk(x, y, rand(-130, 130), rand(-150, -20), i % 2 ? 0xd8382e : 0x6e1620, 3, 3, rand(0.7, 1.2));
    fx.light(x, y, 90, 0xff5a3a, 1.1, 0.2);
    if (!r.puppet) {
      run.shake(4);
      run.hitstop(0.03);
    }
    sfx.explode('lord');
    if (r.gun?.def.awake) run.awake.burst(r.gun, x, y);
  }
  private redBlock(x: number, y: number, s: number, dur: number) {
    this.scene(dur, false, (g, k) => {
      const w = s * (k < 0.25 ? ease.outBack(k / 0.25) : 1 - ease.inCubic((k - 0.25) / 0.75)), h = w / 2;
      if (w < 1) return;
      g.quad(x, y, 0, -h, -h, w, w, 0x6e1620);
      if (w > 3) {
        g.quad(x, y, 0, -h + 1, -h + 1, w - 2, w - 2, k < 0.2 ? 0xffd8b0 : 0xd8382e);
        g.quad(x, y, 0, -h + 1, -h + 1, w - 2, Math.max(1, w * 0.2), 0xff8a6a);
      }
      g.glow(x, y, s * 1.3, 0xff4a30, 0.4 * (1 - k));
    });
  }

  /** the moon has cut a foe: on to the next, or round and back into the same one */
  private moonHit(r: Round, e: Enemy) {
    const run = this.run;
    if (!r.puppet) run.damageEnemy(e, r.dmg, Math.cos(r.a) * r.knock, Math.sin(r.a) * r.knock, r.crit, 'gun');
    run.fx.crescent(e.x, e.y, e.r + 5, r.a - 1, r.a + 1, 2.4, 0xffa05a, 0.2);
    run.fx.sparks(r.x, r.y, r.a + Math.PI, 0.9, 4, 150, 0xffc080, 0xffffff, 0.18);
    r.last = e;
    r.t = 0;
    if (r.pair) {
      r.pair.x = e.x;
      r.pair.y = e.y;
      r.pair.met = true;
    }
    if (r.n-- <= 0) {
      r.dead = true;
      return;
    }
    r.hit!.add(e);
    let nxt = this.next(r.x, r.y, 170, r.hit!);
    if (!nxt) {
      // nobody new: everyone met is fair game again
      r.hit!.clear();
      r.hit!.add(e);
      nxt = this.next(r.x, r.y, 170, r.hit!) ?? e;
    }
    r.to = nxt;
    if (nxt === e) r.a += rand(-0.5, 0.5); // straight through, then it curves home
    else r.a = Math.atan2(nxt.y - r.y, nxt.x - r.x);
    sfx.cue('moon_skip');
  }

  /** a golden piece locks onto a foe; the fourth brings them all down */
  private pieceHit(r: Round, e: Enemy) {
    const run = this.run, fx = run.fx;
    if (!r.puppet) run.damageEnemy(e, r.dmg, Math.cos(r.a) * r.knock, Math.sin(r.a) * r.knock, r.crit, 'gun');
    fx.sparks(r.x, r.y, r.a + Math.PI, 0.8, 4, 130, 0xffd86a, 0xffffff, 0.2);
    r.dead = true;
    if (e.dead) {
      this.lodged.delete(e);
      return;
    }
    const L = this.lodged.get(e) ?? { n: 0, t: 0, at: [] };
    L.n++;
    L.t = 0;
    L.at.push({ a: r.a + Math.PI + rand(-0.7, 0.7), p: r.n, r: Math.floor(rand(0, 4)) });
    this.lodged.set(e, L);
    if (L.n < LOCK) {
      sfx.cue('piece_lock', 0.8, 0.9 + L.n * 0.14);
      return;
    }
    this.lodged.delete(e);
    const x = e.x, y = e.y, R = e.r + 16;
    this.scene(0.42, false, (g, k) => {
      // the row flashes white, is wiped from the middle outward, and leaves a square ring
      const f = 1 - k, half = R + 10, cell = 9;
      for (let u = -half; u < half; u += cell) {
        const gone = Math.abs(u + cell / 2) < k * 1.5 * half;
        if (!gone) {
          g.quad(x, y, 0, u, -4.5, cell - 1, 9, k < 0.2 ? 0xffffff : 0xffd86a);
          g.quad(x, y, 0, u, -4.5, cell - 1, 2, 0xfff4c8);
        }
      }
      g.glowLine(x - half, y, x + half, y, 9, 0xffd86a, 0.4 * f);
      g.glow(x, y, R * 1.7, 0xffb030, 0.3 * f);
    });
    for (let i = 0; i < 10; i++) fx.chunk(x + rand(-10, 10), y + rand(-10, 10), rand(-120, 120), rand(-160, -30), i % 3 ? 0xf4c860 : 0xfff0c0, 3, 3, rand(0.7, 1.3));
    fx.ring(x, y, 4, R + 12, 0.28, 0xffe49a, 2);
    fx.light(x, y, 90, 0xffc060, 0.6, 0.2);
    this.area(x, y, R - e.r + 6, r.dmg * 2.2, 'gun', 160, true, r.puppet);
    if (!r.puppet) {
      run.shake(4);
      run.hitstop(0.04);
    }
    sfx.explode('origin');
    if (r.gun?.def.awake) run.awake.burst(r.gun, x, y);
  }

  // ---------------- 현성현성건 ----------------
  private wordHit(r: Round, e: Enemy) {
    const run = this.run, fx = run.fx, c = r.dark ? HY.white : HY.gold;
    if (!r.puppet) run.damageEnemy(e, r.dmg, Math.cos(r.a) * r.knock, Math.sin(r.a) * r.knock, r.crit, 'gun');
    fx.sparks(r.x, r.y, r.a + Math.PI, 0.8, 4, 150, c, 0xffffff, 0.18);
    fx.light(r.x, r.y, 18, HY.gold, 0.5, 0.06);
    r.hit!.add(e);
    if (r.n-- <= 0) r.dead = true;
    if (e.dead) return void this.charmed.delete(e);
    const w = this.charmed.get(e) ?? { n: 0, t: 0 };
    w.t = 0;
    this.charmed.set(e, w);
    if (++w.n < CHARM) return;
    this.charmed.delete(e);
    this.smile(e, r);
  }

  private smileAt = -9;
  /** the face rises over a foe and beams at it: ordinary ones never recover, the great ones feel it */
  private smile(e: Enemy, r: Round) {
    const run = this.run, fx = run.fx, UP = 0.16, END = 0.62;
    // in a crowd the smiles that follow close behind are small ones
    const big = run.clock - this.smileAt > 0.45, H = !big ? 22 : e.boss ? 46 : 34;
    if (big) this.smileAt = run.clock;
    let x = e.x, foot = e.y - e.z;
    const off = e.r + H * 0.62 + 3;
    this.scene(END, false, (g, _k, t) => {
      if (!e.dead) {
        x = e.x;
        foot = e.y - e.z;
      }
      const y = foot - off, q = pop(t / UP), out = Math.max(0, (t - END + 0.14) / 0.14), h = H * q * (1 - out * out);
      if (big) burst(g, x, y, H * 0.88 * q * (1 - out), t, 0.85);
      if (t > UP) {
        // what the smile does: a shaft of light straight down
        const f = 1 - (t - UP) / (END - UP), w = (big ? 11 : 7) * (0.5 + f * 0.5);
        g.tri(x, y, x - w, foot + e.r * 0.5, x + w, foot + e.r * 0.5, HY.pale, 0.55 * f);
        g.glowLine(x, y, x, foot, w * 1.8, HY.gold, 0.8 * f);
      }
      g.glow(x, y, H * 1.1, HY.gold, 0.4 * (1 - out));
      face(g, x, y, h, Math.sin(t * 16) * 0.07 * (1 - t / END), t > UP && t < UP + 0.04 ? 0.4 : 0);
    });
    this.after(UP, () => {
      const plain = !e.boss && !e.elite && e.type !== 'dummy';
      if (!r.puppet && !e.dead) run.damageEnemy(e, plain ? Math.max(r.dmg * 4, e.hp * 8) : r.dmg * 5, 0, 60, true, 'gun');
      this.area(x, foot, 30, r.dmg * 1.5, 'gun', 130, false, r.puppet, new Set([e]));
      fx.ring(x, foot, 5, 34, 0.26, HY.gold, 3);
      for (let i = 0; i < (big ? 10 : 5); i++) fx.spawn(PK.Star, x + rand(-14, 14), foot + rand(-12, 8), rand(-50, 50), rand(-70, -10), rand(0.35, 0.7), i % 3 ? HY.gold : HY.white, { s: rand(1.5, 3.2) });
      fx.sparks(x, foot, 0, Math.PI, 8, 190, HY.gold, 0xffffff, 0.3);
      fx.light(x, foot, 80, HY.gold, 1, 0.2);
      if (!r.puppet && big) {
        run.shake(e.boss ? 4 : 2.5);
        run.hitstop(e.boss ? 0.05 : 0.03);
      }
      sfx.cue('hyeon_smile', big ? 1 : 0.6, big ? 1 : 1.2);
    });
  }

  /** where the helper on side `s` floats */
  private duoAt(s: number): [number, number] {
    const p = this.run.player;
    return [p.x + s * 25, p.y - 19 + Math.sin(this.run.clock * 5 + s) * 2.5];
  }
  /** a PERFECT brings out the two of them */
  callDuo(gun: GunCtl) {
    const p = this.run.player, fresh = gun.duo <= 0;
    gun.duo = DUO_T;
    gun.finishReloadNow();
    if (!fresh) return;
    for (const s of [-1, 1]) {
      const [x, y] = this.duoAt(s);
      this.run.fx.ring(x, y, 3, 18, 0.25, HY.gold, 2);
      this.run.fx.sparks(x, y, 0, Math.PI, 6, 120, HY.gold, 0xffffff, 0.25);
    }
    this.run.fx.pop(p.x, p.y - 38, '현성 둘!', '#ffd21e', 1.4, true);
    sfx.cue('hyeon_duo');
  }

  /** little meteors that follow a big one down */
  meteors(x: number, y: number, dmg: number, puppet: boolean) {
    for (let i = 0; i < 4; i++) {
      const a = rand(0, TAU), d = rand(12, 40), tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d * 0.8, wait = 0.16 + i * 0.1;
      const fall = 0.24;
      this.after(wait, () =>
        this.scene(fall, false, (g, k) => {
          const h = (1 - k) * 130, sx = tx + h * 0.55, sy = ty - h;
          g.beam(sx + 14, sy - 25, sx, sy, 3, 0xff7a2a, 0.55);
          g.disc(sx, sy, 3.4, 0x4a2418);
          g.disc(sx, sy, 2.2, 0xffd080);
          g.glow(sx, sy, 16, 0xff7a2a, 0.7);
          g.ellipse(tx, ty, 5 * k + 1, 2.4 * k + 0.6, 0x000000, 0.35, true);
        }),
      );
      this.after(wait + fall, () => {
        const fx = this.run.fx;
        this.area(tx, ty, 17, dmg, 'gun', 60, false, puppet);
        fx.fireball(tx, ty, 13, Fuel.Fire, 0.6);
        fx.ring(tx, ty, 2, 17, 0.22, 0xffb050, 2);
        fx.shards(tx, ty, 3, 0x6a4a3a, 0x2a1c18, 0.9);
        fx.light(tx, ty, 44, 0xff8a3a, 0.8, 0.16);
        sfx.cue('meteor_tail', 0.8, rand(0.9, 1.15));
      });
    }
  }

  // ---------------- blades ----------------
  cut(kind: 'bolt' | 'blocks' | 'moons' | 'spikes' | 'line' | 'notes' | 'command' | 'wings' | 'hero', px: number, py: number, a: number, dmg: number, c: number, puppet: boolean, who: object, fin = false) {
    if (kind === 'wings') this.plume(px, py, a, dmg, puppet, who, fin, 0);
    else if (kind === 'hero') this.heroCut(px, py, a, dmg, puppet, who, fin);
    else if (kind === 'command') this.command(px, py, a, dmg, puppet, who, fin);
    else if (kind === 'notes') this.carol(px, py, a, dmg, c, puppet, who);
    else if (kind === 'bolt') this.chain(px, py, dmg, c, puppet);
    else if (kind === 'blocks') this.eruption(px, py, a, dmg, puppet);
    else if (kind === 'moons') this.moons(px, py, a, dmg, puppet);
    else if (kind === 'spikes') this.crown(px, py, a, dmg, puppet);
    else this.line(px, py, a, dmg, puppet);
  }

  /** lightning ties three foes together, or strikes a lone one again and again */
  private chain(px: number, py: number, dmg: number, c: number, puppet: boolean) {
    let x = px, y = py;
    const met = new Set<Enemy>();
    for (let i = 0; i < 3; i++) {
      let e = this.next(x, y, i ? 95 : 105, met);
      if (!e) {
        met.clear();
        e = this.next(x, y, 105, met);
      }
      if (!e) return;
      met.add(e);
      const q = e, x0 = x, y0 = y, last = i === 2;
      x = q.x;
      y = q.y;
      this.after(0.05 + i * 0.07, () => {
        if (q.dead) return;
        // a second strike on the same foe comes down from above
        const up = Math.hypot(q.x - x0, q.y - y0) < q.r + 4;
        this.bolt(up ? q.x + rand(-26, 26) : x0, up ? q.y - 90 : y0, q.x, q.y, c, last ? 3 : 2);
        const d = Math.hypot(q.x - x0, q.y - y0) || 1;
        if (!puppet) this.run.damageEnemy(q, dmg, ((q.x - x0) / d) * 60, ((q.y - y0) / d) * 60, last, 'shot');
        this.run.fx.sparks(q.x, q.y, 0, Math.PI, 6, 170, c, 0xffffff, 0.2);
        this.run.fx.light(q.x, q.y, 60, c, 0.9, 0.12);
        sfx.cue('thunder_arc', last ? 1 : 0.75, last ? 0.85 : 1 + i * 0.1);
      });
    }
  }
  private bolt(x0: number, y0: number, x1: number, y1: number, c: number, w: number) {
    const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 11));
    const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1;
    const make = () => Array.from({ length: n + 1 }, (_, i) => {
      const k = i / n, o = i === 0 || i === n ? 0 : rand(-6, 6);
      return [x0 + (x1 - x0) * k + (nx / L) * o, y0 + (y1 - y0) * k + (ny / L) * o];
    });
    let pts = make(), re = 0;
    this.scene(0.17, false, (g, k, t) => {
      if (t > re + 0.045) {
        re = t;
        pts = make();
      }
      const f = 1 - k;
      for (let i = 0; i < n; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        g.glowLine(ax, ay, bx, by, 8, c, 0.4 * f);
        g.beam(ax, ay, bx, by, w * f + 1, c, 1);
        g.line(ax, ay, bx, by, 0xffffff);
      }
    });
  }

  /** five red blocks shoulder their way out of the ground, one after another */
  private eruption(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    const met = new Set<Enemy>(), ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < 5; i++) {
      const d = 34 + i * 21, x = px + ca * d, y = py + sa * d, s = 15 + i * 2;
      this.after(0.03 + i * 0.05, () => {
        const fx = this.run.fx;
        this.area(x, y, s * 0.75, dmg, 'shot', 190, i === 4, puppet, met);
        this.scene(0.6, true, (g, k) => {
          // a square crack left in the floor
          const f = 1 - k;
          g.quad(x, y, 0, -s / 2 - 2, -s / 2 - 1, s + 4, s + 2, 0x1a0608, 0.6 * f, 1, true);
        });
        this.scene(0.36, false, (g, k) => {
          const up = k < 0.22 ? ease.outBack(k / 0.22) : 1 - ease.inCubic((k - 0.22) / 0.78);
          const h = s * up, top = y + s / 2 - h;
          if (h < 1) return;
          g.rect(x - s / 2, top, s, h, 0x6e1620);
          if (h > 4) {
            g.rect(x - s / 2 + 1, top + 1, s - 2, h - 2, k < 0.12 ? 0xffd0a8 : 0xd8382e);
            g.rect(x - s / 2 + 1, top + 1, s - 2, 3, 0xff8a6a);
            g.rect(x - s / 2 + 1, y + s / 2 - 2, s - 2, 1, 0xffd88a);
          }
          g.glow(x, y, s * 1.5, 0xff4a30, 0.5 * (1 - k));
        });
        fx.dust(x, y + s / 2, 3);
        fx.chunk(x, y, rand(-60, 60), rand(-140, -60), 0xd8382e, 2.4, 2.4, 0.8);
        if (!puppet) this.run.shake(1.5 + i * 0.3);
        sfx.cue('block_rise', 0.75 + i * 0.06, 1.15 - i * 0.08);
      });
    }
  }

  /** two long cuts leave from either side and cross in front */
  private moons(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    for (const s of [1, -1]) {
      const x = px + Math.cos(a + s * 1.5) * 16, y = py + Math.sin(a + s * 1.5) * 16;
      this.rounds.push({ k: 'cut', x, y, a: a + s * 0.75, v: 310, t: 0, dmg, crit: false, knock: 80, puppet, spin: s, n: 0, bend: -s * 7, hit: new Set() });
    }
    sfx.cue('moon_cut');
  }

  /** a fan of ice, longest in the middle: a crown lying on the floor */
  private crown(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    const met = new Set<Enemy>();
    for (let i = -3; i <= 3; i++) {
      const b = a + i * 0.24, r0 = 30, len = 74 - Math.abs(i) * 13, wait = 0.04 + Math.abs(i) * 0.025;
      const ca = Math.cos(b), sa = Math.sin(b), w = 5.5 - Math.abs(i) * 0.5;
      this.after(wait, () => {
        if (!puppet)
          for (const e of this.run.enemies) {
            if (e.dead || met.has(e) || segDist(e.x, e.y, px + ca * r0, py + sa * r0, px + ca * (r0 + len), py + sa * (r0 + len)) > e.r + w) continue;
            met.add(e);
            this.run.damageEnemy(e, dmg, ca * 120, sa * 120, i === 0, 'shot');
          }
        this.scene(0.42, false, (g, k) => {
          const L = len * (k < 0.18 ? ease.outCubic(k / 0.18) : 1), f = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
          const x0 = px + ca * r0, y0 = py + sa * r0, x1 = px + ca * (r0 + L), y1 = py + sa * (r0 + L);
          const W = w * f;
          g.tri(x0 - sa * W, y0 + ca * W, x0 + sa * W, y0 - ca * W, x1, y1, 0x4aa8cc, 0.95 * f);
          g.tri(x0 - sa * W, y0 + ca * W, x0, y0, x1, y1, k < 0.15 ? 0xffffff : 0xc8f4ff, f);
          g.glowLine(x0, y0, x1, y1, 8, 0x8af0ff, 0.28 * f);
        });
        this.after(0.26, () => {
          const m = r0 + len * 0.6;
          this.run.fx.shards(px + ca * m, py + sa * m, 2, 0xd8f8ff, 0x6ab8d8, 0.8);
        });
      });
    }
    this.run.fx.light(px + Math.cos(a) * 60, py + Math.sin(a) * 60, 80, 0x8af0ff, 0.7, 0.2);
    sfx.cue('spike_crown');
  }

  /** ten cells of light fill up along the cut; the moment the row is whole, it is wiped */
  private line(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    const N = 10, C = 15, r0 = 22, T = 0.15;
    const ca = Math.cos(a), sa = Math.sin(a), len = N * C;
    const x0 = px + ca * r0, y0 = py + sa * r0, x1 = px + ca * (r0 + len), y1 = py + sa * (r0 + len);
    this.scene(T + 0.26, false, (g, _k, t) => {
      const full = t >= T, f = full ? 1 - (t - T) / 0.26 : 1;
      for (let i = 0; i < N; i++) {
        if (!full && i > (t / T) * N) break;
        const mid = Math.abs(i - (N - 1) / 2) / (N / 2);
        if (full && mid < (1 - f) * 1.25) continue; // wiped from the middle outward
        const c = full ? (f > 0.75 ? 0xffffff : 0xffe49a) : mix(0x8f641e, 0xffd86a, clamp((t / T) * N - i, 0, 1));
        g.quad(x0, y0, a, i * C + 0.5, -C / 2 + 0.5, C - 1, C - 1, 0x8f641e, full ? f : 0.8);
        g.quad(x0, y0, a, i * C + 1.5, -C / 2 + 1.5, C - 3, C - 3, c, full ? 1 : 0.85);
      }
      g.glowLine(x0, y0, x1, y1, full ? 20 * f + 4 : 8, 0xffd060, full ? 0.8 * f : 0.25);
    });
    this.after(T, () => {
      if (!puppet) {
        for (const e of this.run.enemies) {
          if (e.dead || segDist(e.x, e.y, x0, y0, x1, y1) > e.r + C / 2) continue;
          this.run.damageEnemy(e, dmg, ca * 90, sa * 90, true, 'shot');
        }
        this.run.shake(2.5);
      }
      for (let i = 0; i < 9; i++) {
        const k = Math.random();
        this.run.fx.chunk(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, rand(-60, 60), rand(-110, -20), i % 2 ? 0xffd86a : 0xfff4d0, 2.4, 2.4, rand(0.5, 0.9));
      }
      this.run.fx.light((x0 + x1) / 2, (y0 + y1) / 2, 100, 0xffd070, 0.9, 0.18);
      sfx.cue('line_wipe');
    });
  }

  // ---------------- every step ----------------
  update(dt: number) {
    super.update(dt);
    for (const [e, L] of this.lodged) {
      L.t += dt;
      if (e.dead || L.t > 3) this.lodged.delete(e);
    }
    for (const [e, w] of this.charmed) {
      w.t += dt;
      if (e.dead || w.t > 4) this.charmed.delete(e);
    }
    for (const r of this.rounds) this.fly(r, dt);
    if (this.rounds.length) {
      for (const r of this.rounds) if (r.dead && r.pair && --r.pair.left === 0 && r.pair.met) this.run.awake.burst(r.gun!, r.pair.x, r.pair.y);
      this.rounds = this.rounds.filter((r) => !r.dead);
    }
  }

  private fly(r: Round, dt: number) {
    r.t += dt;
    if (r.k === 'cut') {
      // out, in, across the middle about 80 px ahead, and away
      if (r.t < 0.214) r.a += r.bend * dt;
      if (r.t > 0.62) r.dead = true;
    } else if (r.k === 'moon' && r.to) {
      if (r.to.dead) r.to = this.next(r.x, r.y, 170, r.hit!);
      // the way back is a tight curve
      if (r.to) r.a += clamp(angDiff(r.a, Math.atan2(r.to.y - r.y, r.to.x - r.x)), -14 * dt, 14 * dt);
      if (r.t > 1.4) r.dead = true;
    }
    if (r.k !== 'cut' && !this.seen(r.x, r.y, 30)) r.dead = true;
    if (r.t > 2) r.dead = true;
    r.spin += dt * (r.k === 'moon' ? 22 : r.k === 'block' ? 9 : 0) * (Math.cos(r.a) >= 0 ? 1 : -1);
    r.x += Math.cos(r.a) * r.v * dt;
    r.y += Math.sin(r.a) * r.v * dt;
    if (r.k === 'cut') {
      if (Math.random() < 0.35) this.run.fx.spawn(PK.Mote, r.x, r.y, rand(-20, 20), rand(-20, 20), rand(0.2, 0.4), 0xffa860, { c2: 0x8a5ad8, drag: 3 });
      this.area(r.x, r.y, 13, r.dmg, 'shot', r.knock, false, r.puppet, r.hit);
      return;
    }
    const w = r.k === 'moon' ? 5 : 4;
    for (const e of this.run.enemies) {
      if (e.dead || e.z > 20 || e.untouchable()) continue;
      // a moon on its way back needs a moment clear of the foe it just cut
      if ((r.last === e && r.t < 0.16) || (r.k === 'word' && r.hit!.has(e))) continue;
      if (Math.hypot(e.x - r.x, e.y - r.y) > e.r + w) continue;
      if (r.k === 'block') {
        r.dead = true;
        this.crossBurst(r.x, r.y, r);
      } else if (r.k === 'moon') this.moonHit(r, e);
      else if (r.k === 'word') this.wordHit(r, e);
      else this.pieceHit(r, e);
      break;
    }
  }

  // ---------------- drawing ----------------
  draw(g: Gfx) {
    for (const [e, L] of this.lodged) {
      // pieces sit where they struck, a little deeper with each new one
      const beat = 0.6 + 0.4 * Math.sin(L.t * (8 + L.n * 5));
      for (const q of L.at) {
        const x = e.x + Math.cos(q.a) * (e.r * 0.8), y = e.y + Math.sin(q.a) * (e.r * 0.8) - e.z;
        this.piece(g, x, y, q.p, (q.r * Math.PI) / 2, 4, mix(0xf4c860, 0xffffff, beat * 0.4 * (L.n / LOCK)));
        g.glow(x, y, 10, 0xffc850, 0.2 + 0.2 * beat);
      }
    }
    // how close a foe is to being smiled at
    for (const [e, w] of this.charmed) {
      const W = CHARM * 3 + 1, x = Math.round(e.x - W / 2), y = Math.round(e.y + e.r + 4);
      g.rect(x, y, W, 4, HY.ink);
      for (let i = 0; i < w.n; i++) g.rect(x + 1 + i * 3, y + 1, 2, 2, w.n >= CHARM - 2 ? HY.white : HY.gold);
    }
    const p = this.run.player, left = p.gun.duo;
    if (left > 0 && !p.dead) {
      const q = pop((DUO_T - left) / 0.18), blink = left < 0.7 && Math.floor(left * 12) % 2;
      if (!blink)
        for (const s of [-1, 1]) {
          const [x, y] = this.duoAt(s);
          g.glow(x, y, 20, HY.gold, 0.45);
          face(g, x, y, 18 * q, s * 0.08);
        }
    }
    for (const r of this.rounds) this.drawRound(g, r);
    super.draw(g);
  }

  private piece(g: Gfx, x: number, y: number, p: number, rot: number, c: number, col: number) {
    for (const [u, v] of PIECES[p]) {
      g.quad(x, y, rot, u * c - c / 2, v * c - c / 2, c, c, 0x8f641e);
      g.quad(x, y, rot, u * c - c / 2 + 0.6, v * c - c / 2 + 0.6, c - 1.2, c - 1.2, col);
    }
  }

  private drawRound(g: Gfx, r: Round) {
    const ca = Math.cos(r.a), sa = Math.sin(r.a);
    if (r.k === 'block') {
      g.glowLine(r.x - ca * 22, r.y - sa * 22, r.x, r.y, 9, 0xff4a30, 0.45);
      g.beam(r.x - ca * 18, r.y - sa * 18, r.x, r.y, 4, 0xff7a4a, 0.45);
      g.quad(r.x, r.y, r.spin, -5, -5, 10, 10, 0x6e1620);
      g.quad(r.x, r.y, r.spin, -4, -4, 8, 8, 0xd8382e);
      g.quad(r.x, r.y, r.spin, -4, -4, 8, 2, 0xffa080);
    } else if (r.k === 'moon') {
      g.glowLine(r.x - ca * 14, r.y - sa * 14, r.x, r.y, 6, 0xb07aff, 0.4);
      const c = r.dark ? 0x9a6aff : 0xff9a4a;
      g.arc(r.x, r.y, 5.6, 2.6, r.spin - 1.5, r.spin + 1.5, c);
      g.arc(r.x, r.y, 5.6, 1, r.spin - 1.1, r.spin + 1.1, r.dark ? 0xe8d8ff : 0xfff0d0);
      g.glow(r.x, r.y, 14, c, 0.5);
    } else if (r.k === 'word') {
      // the face itself goes: yellow behind the first, black behind the one that repeats it
      const L = Math.min(30, 4 + r.t * 340), nx = -sa, ny = ca;
      g.glowLine(r.x - ca * L, r.y - sa * L, r.x, r.y, 9, HY.gold, 0.5);
      for (const [w, c] of [[4.2, r.dark ? HY.gold : HY.ink], [3, r.dark ? HY.ink : HY.gold]] as const)
        g.tri(r.x + nx * w, r.y + ny * w, r.x - nx * w, r.y - ny * w, r.x - ca * L, r.y - sa * L, c);
      face(g, r.x, r.y, 12.5, Math.sin(r.t * 22 + (r.dark ? 2 : 0)) * 0.22);
    } else if (r.k === 'piece') {
      // pieces do not tumble: they snap a quarter turn at a time
      const q = Math.floor(r.t * 14) % 4;
      g.beam(r.x - ca * 20, r.y - sa * 20, r.x, r.y, 3, 0xffd86a, 0.4);
      this.piece(g, r.x, r.y, r.n, (q * Math.PI) / 2, 4.4, 0xffd86a);
      g.glow(r.x, r.y, 16, 0xffc850, 0.5);
    } else {
      // a long thin cut, dusk on the outside, light on the edge
      const f = Math.min(1, (0.62 - r.t) / 0.2), R = 20;
      const cx = r.x - ca * R, cy = r.y - sa * R;
      g.arc(cx, cy, R, 4.4 * f, r.a - 0.95, r.a + 0.95, 0x7a4ac8);
      g.arc(cx, cy, R, 2.6 * f, r.a - 0.8, r.a + 0.8, 0xff9a4a);
      g.arc(cx, cy, R, 1.2, r.a - 0.6, r.a + 0.6, 0xfff4dc);
      g.glow(r.x, r.y, 20, 0xff8a4a, 0.45 * f);
    }
  }
}
