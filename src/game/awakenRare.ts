// The awakened powers of the rare and epic weapons (lighter ones: awakenFx.ts, heavier ones: awakenLegend.ts).
import { Xf } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, mix, rand, segDist } from '../engine/math';
import { sfx } from '../engine/audio';
import { blankPose } from './art';
import { drawGunOf } from './awakenArt';
import type { Enemy } from './enemies';
import { Fuel } from './fire';
import { PK } from './fx';
import { Stage, type Src } from './stage';
import type { GunCtl, SwordCtl } from './weapons';

type Ramp = readonly [number, number, number, number];
const GHOST: [number, number, number, number] = [0x14383c, 0x3a8a88, 0x9af0e0, 0xf0fffc];

export class RareAwakening extends Stage {
  private lastShot = new WeakMap<GunCtl, number>();
  private nails = new WeakMap<GunCtl, { n: number; on: Map<Enemy, number> }>();
  private frozen = new Map<Enemy, { until: number }>();
  private crowns = new Map<GunCtl, Map<Enemy, { n: number; age: number }>>();

  /** true for the first pellet of a blast only */
  protected once(gun: GunCtl) {
    if (this.lastShot.get(gun) === this.run.clock) return false;
    this.lastShot.set(gun, this.run.clock);
    return true;
  }
  /** how far a straight line stays on the screen */
  protected reachOf(x: number, y: number, a: number, max = 460) {
    let L = 20;
    while (L < max && this.seen(x + Math.cos(a) * L, y + Math.sin(a) * L, 10)) L += 16;
    return L;
  }
  /** hurt everyone a line touches */
  protected along(x0: number, y0: number, x1: number, y1: number, w: number, dmg: number, src: Src, kx: number, ky: number, crit: boolean, puppet: boolean, met?: Set<Enemy>) {
    if (puppet) return 0;
    let n = 0;
    for (const e of this.run.enemies) {
      if (e.dead || e.untouchable() || met?.has(e) || segDist(e.x, e.y, x0, y0, x1, y1) > e.r + w) continue;
      met?.add(e);
      n++;
      this.run.damageEnemy(e, dmg, kx, ky, crit, src);
    }
    return n;
  }

  // ====================================================================
  // guns
  // ====================================================================
  fire(gun: GunCtl, x: number, y: number, a: number, crit: boolean): boolean {
    const run = this.run, dmg = gun.dmg() * (crit ? 2 : 1), r = gun.def.awake!.ramp;
    switch (gun.def.id) {
      case 'g_shotgun': this.pellet(gun, x, y, a, dmg, crit, r); return true;
      case 'g_sniper': this.satellite(gun, x, y, a, dmg * 0.95); return false;
      case 'g_dbarrel':
        // one barrel of ice, one of fire
        gun.ray(x, y, a, this.reachOf(x, y, a), gun.def.pierce + run.mods.pierce, crit, 0, gun.ammo % 2 ? 0x9fe8ff : 0xff8a3a);
        return true;
      case 'g_laser':
        if (gun.ammo <= 0) this.critical(gun);
        return false;
      case 'g_cannon': this.ball(gun, x, y, a, dmg, crit, r); return true;
      case 'g_musket': this.volley(gun, dmg * 0.32, crit); return false;
      case 'g_harpoon': this.tide(gun, x, y, a, dmg * 1.5, r); return false;
      case 'g_blunder':
        if (this.once(gun)) this.doom(gun, x, y, gun.aim, gun.dmg() * 4.4, r);
        return false;
    }
    return false;
  }
  landed(gun: GunCtl, e: Enemy, x: number, y: number) {
    switch (gun.def.id) {
      case 'g_dbarrel': return gun.ammo % 2 ? this.freeze(gun, e) : this.shatter(gun, e);
      case 'g_nail': return this.nail(gun, e);
      case 'g_crossbow': return this.thorns(gun, e, x, y, gun.def.awake!.ramp);
      case 'g_slayer': return this.crown(gun, e, gun.def.awake!.ramp);
    }
  }
  burst(_gun: GunCtl, _x: number, _y: number) {}

  /** shot that hangs where it stopped, then falls back to the gun through everyone in between */
  private pellet(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, met = new Set<Enemy>(), far = rand(135, 200), out = 0.2, hang = 0.26 + rand(0, 0.05);
    const x0 = x, y0 = y, first = this.once(gun);
    let back = false, v = 0;
    this.actor(
      (dt, t) => {
        if (t < out) {
          const u = ease.outCubic(t / out) * far;
          x = x0 + Math.cos(a) * u;
          y = y0 + Math.sin(a) * u;
        } else if (t > hang + out) {
          if (!back) {
            back = true;
            met.clear();
            if (first) sfx.cue('aw_gravity');
          }
          v = Math.min(820, v + 2600 * dt);
          const b = Math.atan2(gun.hy - y, gun.hx - x);
          x += Math.cos(b) * v * dt;
          y += Math.sin(b) * v * dt;
          if (Math.hypot(gun.hx - x, gun.hy - y) < 12) {
            run.fx.spawn(PK.Mote, x, y, 0, 0, 0.18, l, {});
            return true;
          }
        }
        if (this.area(x, y, 4, back ? dmg * 0.9 : dmg, 'gun', back ? -40 : gun.def.knock * 0.5, crit, puppet, met)) run.fx.sparks(x, y, a, 1.4, 2, 120, l, s, 0.16);
        return t > 2;
      },
      (g, t) => {
        const w = back ? Math.min(30, v * 0.04) : t < out ? 14 : 0, b = back ? Math.atan2(gun.hy - y, gun.hx - x) : a;
        if (w) g.beam(x - Math.cos(b) * w, y - Math.sin(b) * w, x, y, 2, m, 0.6);
        // while it hangs, a thread shows where it will fall
        if (!back && t > out) g.line(x, y, x + (gun.hx - x) * 0.18, y + (gun.hy - y) * 0.18, l, 0.45);
        const q = t * 8 + far;
        g.quad(x, y, q, -2.6, -2.6, 5.2, 5.2, d);
        g.quad(x, y, q, -1.7, -1.7, 3.4, 3.4, back ? s : l);
        g.glow(x, y, 9, 0x9a6aff, 0.35);
      },
    );
  }

  /** from orbit: the line of the shot is burnt back, from its far end to the rifle */
  private satellite(gun: GunCtl, x: number, y: number, a: number, dmg: number) {
    const run = this.run, puppet = gun.puppet, L = this.reachOf(x, y, a, 420), ca = Math.cos(a), sa = Math.sin(a), WAIT = 0.24, T = 0.42, met = new Set<Enemy>();
    let u = L, lit = false;
    this.scene(WAIT + T, true, (g, _k, t) => {
      const f = t < WAIT ? t / WAIT : 1;
      for (let i = 12; i < L; i += 14) {
        const gone = i > u && t > WAIT, bx = x + ca * i, by = y + sa * i;
        if (gone) g.ellipse(bx, by, 7, 3.4, 0x0a1420, 0.5, true);
        else if (i < L * f) g.quad(bx, by, a, -2.5, -0.6, 5, 1.2, 0x6ae0ff, 0.7);
      }
    });
    this.actor(
      (_dt, t) => {
        if (t < WAIT) return;
        if (!lit) {
          lit = true;
          sfx.cue('aw_orbit');
        }
        const k = (t - WAIT) / T, was = u;
        u = L * (1 - k);
        const bx = x + ca * u, by = y + sa * u;
        this.along(x + ca * was, y + sa * was, bx, by, 11, dmg, 'gun', 0, -20, true, puppet, met);
        if (Math.random() < 0.5) run.fx.sparks(bx, by, -Math.PI / 2, 1, 1, 150, 0x8aeaff, 0xffffff, 0.24);
        if (Math.random() < 0.25) run.fx.smoke(bx, by, 1, 0x24303c, 3, 0.6);
        if (!puppet) run.shake(0.5);
        return k >= 1;
      },
      (g, t) => {
        if (t < WAIT) return;
        const k = (t - WAIT) / T, f = Math.min(1, k * 8, (1 - k) * 8), bx = x + ca * u, by = y + sa * u, top = run.camY - g.h / 2 - 10, w = (11 + Math.sin(t * 90) * 1.6) * f;
        g.rectBlend(bx - w * 0.9, top, w * 1.8, by - top, 0x2a8ac0, 0.35);
        g.rect(bx - w / 2, top, w, by - top, 0x6ae0ff);
        g.rect(bx - w * 0.24, top, Math.max(1, w * 0.48), by - top, 0xffffff);
        g.ellipse(bx, by, 13 * f, 5.4 * f, 0x6ae0ff);
        g.ellipse(bx, by, 7 * f, 3 * f, 0xffffff);
        g.glowLine(bx, top, bx, by, 22, 0x4ac8ff, 0.5 * f);
        g.glow(bx, by, 46, 0x6ae0ff, 0.9 * f);
      },
    );
  }

  /** the first barrel: caught in a block of ice */
  private freeze(gun: GunCtl, e: Enemy) {
    const run = this.run, ice = this.frozen.get(e);
    if (ice) {
      ice.until = run.clock + 1.9;
      return;
    }
    const f = { until: run.clock + 1.9 };
    this.frozen.set(e, f);
    // the frost creeps on to a king standing close by
    const king = run.boss;
    if (king && king !== e && !king.dead && !king.untouchable() && Math.hypot(king.x - e.x, king.y - e.y) < 95) this.freeze(gun, king);
    if (!gun.puppet && !e.dead && !e.boss) run.damageEnemy(e, 1, 0, 0, false, 'gun', 1.1);
    sfx.cue('aw_freeze');
    const w = [0, 1, 2, 3, 4].map((i) => ({ a: (i * TAU) / 5 + rand(-0.3, 0.3), l: rand(0.9, 1.5) }));
    this.actor(
      () => {
        if (!e.dead && run.clock < f.until) return;
        if (this.frozen.get(e) === f) this.frozen.delete(e);
        return true;
      },
      (g, t) => {
        const k = ease.outBack(Math.min(1, t / 0.12)), x = e.x, y = e.y - e.z, R = Math.min(20, e.r) + 4;
        for (const q of w) {
          const bx = x + Math.cos(q.a) * R * 0.75, by = y + Math.sin(q.a) * R * 0.75, X = new Xf(g, bx, by, q.a), L = 9 * q.l * k;
          X.tri(-3, -3.6, -3, 3.6, L, 0, 0x4ab0e0);
          X.tri(-3, -3.6, -3, 0, L, 0, 0xd8f6ff);
        }
        g.rectBlend(x - R, y - R, R * 2, R * 2, 0x9fe8ff, 0.3 * k);
        for (const s of [-1, 1]) {
          g.rect(x - R, y + s * R, R * 2, 1, 0xd8f6ff);
          g.rect(x + s * R, y - R, 1, R * 2, 0x9fe8ff);
        }
        g.line(x - R * 0.6, y + R * 0.2, x + R * 0.1, y - R * 0.6, 0xffffff, 0.8);
        g.glow(x, y, R * 1.8, 0x7ad8ff, 0.35);
      },
    );
  }
  /** the second barrel: whatever is frozen breaks, in fire */
  private shatter(gun: GunCtl, e: Enemy) {
    const f = this.frozen.get(e), run = this.run;
    if (!f) return;
    this.frozen.delete(e);
    f.until = 0;
    // and when anything breaks, a frozen king breaks with it
    const king = run.boss;
    if (king && king !== e && !king.dead && Math.hypot(king.x - e.x, king.y - e.y) < 130) this.shatter(gun, king);
    const x = e.x, y = e.y - e.z, fx = run.fx, R = 34 + Math.min(14, e.r * 0.5);
    this.area(x, y, R, gun.dmg() * 13.5, 'gun', 190, true, gun.puppet);
    fx.fireball(x, y, 15, Fuel.Fire, 0.5);
    fx.shards(x, y, 12, 0xbff0ff, 0x4ab0e0, 1.5);
    fx.ring(x, y, 3, R, 0.26, 0xffa050, 2.6);
    fx.ring(x, y, 3, R * 0.7, 0.2, 0xd8f6ff, 2);
    this.scene(0.3, false, (g, k) => {
      // six blades of ice thrown outward, lit from behind by the fire
      for (let i = 0; i < 6; i++) {
        const b = (i * TAU) / 6 + 0.3, u = 8 + ease.outCubic(k) * R, w = 4.4 * (1 - k), X = new Xf(g, x + Math.cos(b) * u, y + Math.sin(b) * u, b);
        X.tri(-9 * (1 - k), -w, -9 * (1 - k), w, 9, 0, 0xbff0ff);
        X.tri(-9 * (1 - k), -w * 0.4, -9 * (1 - k), w * 0.4, 7, 0, 0xffffff);
      }
    });
    fx.light(x, y, 80, 0xff9a4a, 1, 0.18);
    if (!gun.puppet) {
      run.shake(4);
      run.hitstop(0.03);
    }
    sfx.cue('aw_shatter');
  }

  /** all the heat at once: a beam as wide as the shooter, for as long as the core lasts */
  private critical(gun: GunCtl) {
    const run = this.run, puppet = gun.puppet, T = 0.95, C = [0x5ae8ff, 0xb48aff, 0xff6ad8];
    let next = 0.1, L = 100;
    gun.steady = T + 0.05;
    gun.buck(0.6);
    sfx.cue('aw_critical');
    this.actor(
      (_dt, t) => {
        const [mx, my] = gun.muzzle(), a = gun.aim, ca = Math.cos(a), sa = Math.sin(a);
        L = this.reachOf(mx, my, a);
        if (t >= next) {
          next += 0.06;
          this.along(mx, my, mx + ca * L, my + sa * L, 8, gun.dmg() * 1.5, 'gun', ca * 26, sa * 26, false, puppet);
          for (const e of run.enemies) if (!e.dead && Math.random() < 0.5 && segDist(e.x, e.y, mx, my, mx + ca * L, my + sa * L) < e.r + 8) run.fx.sparks(e.x, e.y - e.z, a, 1.2, 2, 200, C[Math.floor(rand(0, 3))], 0xffffff, 0.2);
          if (!puppet) {
            run.shake(1.6);
            run.camKick(a, 0.5);
          }
        }
        return t > T;
      },
      (g, t) => {
        const [mx, my] = gun.muzzle(), a = gun.aim, ca = Math.cos(a), sa = Math.sin(a), k = t / T;
        const f = Math.min(1, t / 0.08, (T - t) / 0.16), w = (15 + Math.sin(t * 70) * 1.8) * f, ex = mx + ca * L, ey = my + sa * L, sx = mx + ca * 7, sy = my + sa * 7;
        // three colours that slide over each other, and a white heart
        for (let i = 0; i < 3; i++) {
          const o = Math.sin(t * 24 + (i * TAU) / 3) * 3.4 * f;
          g.beam(sx - sa * o, sy + ca * o, ex - sa * o, ey + ca * o, w * 0.66, C[i], 0.8);
        }
        g.beam(sx, sy, ex, ey, w * 0.42, 0xffffff);
        for (let i = 0; i < 9; i++) {
          // bars of light running down the beam
          const u = ((i / 9 + t * 2.6) % 1) * L;
          g.quad(mx + ca * u, my + sa * u, a, -1, -w * 0.72, 2, w * 1.44, 0xffffff, 0.55 * f);
        }
        for (let i = 0; i < 2; i++) g.quad(sx, sy, a + t * (i ? 7 : -7) + i * 0.8, -7 * f, -7 * f, 14 * f, 14 * f, i ? 0xffffff : C[Math.floor(k * 12) % 3], 0.9);
        g.glowLine(mx, my, ex, ey, 26, mix(0xff6ad8, 0x5ae8ff, 0.5 + 0.5 * Math.sin(t * 12)), 0.6 * f);
        g.glow(sx, sy, 34, 0xff9ae8, 0.8 * f);
      },
    );
  }

  /** an iron ball: it rolls, it fattens on whoever it runs over, it goes off */
  private ball(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, met = new Set<Enemy>(), ca = Math.cos(a), sa = Math.sin(a);
    let r = 7.5, v = 380, roll = 0, king = false;
    const boom = () => {
      const R = 26 + r * 1.9, fx = run.fx;
      this.area(x, y, R, dmg * (0.75 + (r - 7.5) * 0.05), 'gun', 260, crit, puppet);
      fx.fireball(x, y, R * 0.7, Fuel.Fire, 0.8);
      fx.ring(x, y, 4, R + 8, 0.28, 0xffd08a, 3);
      for (let i = 0; i < 9; i++) fx.chunk(x, y, rand(-190, 190), rand(-190, 40), i % 2 ? m : d, rand(2, 5), rand(2, 4), 1.2);
      fx.light(x, y, R * 2.4, 0xffa050, 1.1, 0.24);
      if (!puppet) {
        run.shake(5);
        run.hitstop(0.035);
      }
      sfx.cue('aw_ball_burst', 1, 1.15 - r * 0.02);
    };
    this.actor(
      (dt, t) => {
        v *= Math.exp(-dt * 0.9);
        x += ca * v * dt;
        y += sa * v * dt;
        roll += (v * dt) / r;
        for (const e of run.enemies) {
          if (e.dead || e.untouchable() || met.has(e) || Math.hypot(e.x - x, e.y - y) > e.r + r) continue;
          met.add(e);
          if (!puppet) run.damageEnemy(e, dmg, ca * 330, sa * 330, crit, 'gun');
          r = Math.min(16, r + 1.7);
          king ||= e.boss;
          run.fx.sparks(x + ca * r, y + sa * r, a, 1.1, 5, 180, s, 0xffd08a, 0.2);
          sfx.cue('aw_ball', 0.9, 1.2 - r * 0.03);
        }
        if (Math.random() < 0.35) run.fx.dust(x - ca * r, y - sa * r + r * 0.6, 1);
        if (king || t > 0.85 || !this.seen(x, y, 10)) {
          boom();
          return true;
        }
      },
      (g) => {
        g.ellipse(x, y + r * 0.8, r * 1.1, r * 0.4, 0x000000, 0.4, true);
        g.disc(x, y, r + 1.2, 0xffb84a);
        g.disc(x, y, r, 0x22222e);
        g.disc(x - r * 0.12, y - r * 0.14, r * 0.8, 0x4a4a5e);
        // bands crossing the face are all it takes to see it roll
        for (let i = 0; i < 3; i++) {
          const q = Math.cos(roll + (i * TAU) / 3), z = Math.sin(roll + (i * TAU) / 3);
          if (z < 0) continue;
          const h = Math.sqrt(Math.max(0, 1 - q * q)) * r * 0.92;
          g.quad(x + ca * q * r, y + sa * q * r, a, -1.1 * z - 0.4, -h, 2.2 * z + 0.8, h * 2, i ? l : 0xffb84a);
        }
        g.disc(x - r * 0.32, y - r * 0.38, r * 0.24, s);
        g.glow(x, y, r * 2.4, 0xffa850, 0.08);
      },
    );
  }

  /** the regiment that carried it first still falls in behind, and fires on the same word */
  private volley(gun: GunCtl, dmg: number, crit: boolean) {
    const run = this.run, puppet = gun.puppet, a = gun.aim, ca = Math.cos(a), sa = Math.sin(a), fy = ca >= 0 ? 1 : -1;
    const foes = run.enemies.filter((e) => !e.dead && !e.untouchable() && this.seen(e.x, e.y, 0) && Math.abs(angDiff(a, Math.atan2(e.y - gun.hy, e.x - gun.hx))) < 1.1).sort((p, q) => Number(q.boss) - Number(p.boss) || Math.hypot(p.x - gun.hx, p.y - gun.hy) - Math.hypot(q.x - gun.hx, q.y - gun.hy));
    const def = { ...gun.def, awake: { ...gun.def.awake!, ramp: GHOST } };
    sfx.cue('aw_ranks');
    for (const [n, i] of [-1, 1, -2, 2, -3, 3].entries()) {
      const x = gun.hx - ca * (10 + Math.abs(i) * 5) - sa * i * 21, y = gun.hy - sa * (10 + Math.abs(i) * 5) + ca * i * 21;
      const FIRE = 0.24 + n * 0.035, e = foes.length ? foes[n % foes.length] : undefined, pose = blankPose();
      let b = a, shot = false, kick = 0;
      this.actor(
        (dt, t) => {
          kick *= Math.exp(-dt * 11);
          if (!shot && e && !e.dead) b = Math.atan2(e.y - e.z - y, e.x - x);
          if (!shot && t >= FIRE) {
            shot = true;
            kick = 1;
            const mx = x + Math.cos(b) * 26, my = y + Math.sin(b) * 26, L = this.reachOf(mx, my, b);
            this.along(mx, my, mx + Math.cos(b) * L, my + Math.sin(b) * L, 2, dmg, 'gun', Math.cos(b) * 90, Math.sin(b) * 90, crit, puppet);
            run.fx.tracer(mx, my, mx + Math.cos(b) * L, my + Math.sin(b) * L, 0x9af0e0, 2, 0.13);
            run.fx.flare(mx, my, 7, 0xc8fff4, 0.09);
            run.fx.smoke(mx, my, 3, 0x5a8a88, 3.4, 0.8);
            sfx.cue('aw_volley', 0.8, rand(0.92, 1.1));
          }
          return t > FIRE + 0.4;
        },
        (g, t) => {
          const f = Math.min(1, t / 0.12, (FIRE + 0.4 - t) / 0.2), w = 5.5 * f;
          if (f <= 0) return;
          // a soldier: a square, a crossbelt, a three-cornered hat
          const cx = x - Math.cos(b) * 9, cy = y + (1 - f) * 6;
          g.rect(cx - w - 1, cy - w - 1, w * 2 + 2, w * 2 + 2, 0xc8fff4);
          g.rect(cx - w, cy - w, w * 2, w * 2, 0x164448);
          g.line(cx - w, cy - w, cx + w - 1, cy + w - 1, 0x5ac8bc);
          g.tri(cx - w * 1.7, cy - w, cx + w * 1.7, cy - w, cx, cy - w * 2.1, 0x1e5a5c);
          g.rect(cx - w * 1.7, cy - w - 1, w * 3.4, 1.4, 0xf0fffc);
          if (f > 0.5) {
            pose.hammer = shot ? 0 : 1;
            drawGunOf(new Xf(g, x - Math.cos(b) * kick * 6, y - Math.sin(b) * kick * 6, b - fy * kick * 0.3, fy), def, pose, t);
          }
          g.glow(x, y, 20, 0x5af0d8, 0.32 * f);
        },
      );
    }
  }

  /** nailed foes become the pads of a circuit; every so often somebody closes the switch */
  private nail(gun: GunCtl, e: Enemy) {
    const run = this.run, puppet = gun.puppet;
    let N = this.nails.get(gun);
    if (!N) this.nails.set(gun, (N = { n: 0, on: new Map() }));
    N.on.set(e, run.clock);
    if (++N.n % 9) return;
    for (const [q, at] of N.on) if (q.dead || run.clock - at > 3) N.on.delete(q);
    // the run of the wire: always on to the nearest pad left
    const left = [...N.on.keys()].filter((q) => !q.dead && this.seen(q.x, q.y, 20)), P: { x: number; y: number }[] = [{ x: e.x, y: e.y }];
    let at: { x: number; y: number } = e;
    left.splice(left.indexOf(e), left.includes(e) ? 1 : 0);
    while (left.length && P.length < 6) {
      left.sort((p, q) => Math.hypot(p.x - at.x, p.y - at.y) - Math.hypot(q.x - at.x, q.y - at.y));
      if (Math.hypot(left[0].x - at.x, left[0].y - at.y) > 210) break;
      at = left.shift()!;
      P.push({ x: at.x, y: at.y });
    }
    // too few pads: the board grows its own round the first
    for (let i = 0; P.length < 5; i++) P.push({ x: e.x + [40, -34, 30, -42][i % 4], y: e.y + [-26, -32, 30, 24][i % 4] });
    // straight tracks with cut corners, the way a board is drawn
    const seg: [number, number, number, number][] = [];
    for (let i = 1; i < P.length; i++) {
      const p = P[i - 1], q = P[i], dx = q.x - p.x, dy = q.y - p.y, c = Math.min(Math.abs(dx), Math.abs(dy)), ax = q.x - Math.sign(dx) * c, ay = q.y - Math.sign(dy) * c;
      seg.push([p.x, p.y, ax, ay], [ax, ay, q.x, q.y]);
    }
    const dmg = gun.dmg() * 3.4;
    const pulse = (last: boolean) => {
      const met = new Set<Enemy>();
      for (const s of seg) this.along(s[0], s[1], s[2], s[3], 5, dmg, 'gun', 0, 0, last, puppet, met);
      for (const p of P) run.fx.sparks(p.x, p.y, 0, Math.PI, 4, 170, 0x8affb0, 0xffffff, 0.2);
      if (!puppet) run.shake(1.6);
      sfx.cue('aw_circuit', last ? 1 : 0.7, last ? 0.85 : 1.1);
    };
    this.after(0.1, () => pulse(false));
    this.after(0.26, () => pulse(true));
    this.scene(0.46, true, (g, _k, t) => {
      const f = t > 0.3 ? 1 - (t - 0.3) / 0.16 : 1, hot = Math.max(1 - Math.abs(t - 0.12) / 0.06, 1 - Math.abs(t - 0.28) / 0.08, 0), n = Math.ceil(Math.min(1, t / 0.1) * seg.length);
      for (let i = 0; i < n; i++) {
        const [x0, y0, x1, y1] = seg[i];
        g.beam(x0, y0, x1, y1, 4.4, 0x0c3a24, 0.9 * f);
        g.beam(x0, y0, x1, y1, 1.6 + hot * 1.6, mix(0xd88a3a, 0xeafff0, hot), f);
        g.glowLine(x0, y0, x1, y1, 7 + hot * 7, 0x4aff9a, (0.25 + hot * 0.6) * f);
        const k = (t * 5 + i * 0.37) % 1; // charge running along the track
        g.rect(x0 + (x1 - x0) * k - 1.5, y0 + (y1 - y0) * k - 1.5, 3, 3, 0xffffff, f);
      }
      for (const p of P) {
        g.disc(p.x, p.y, 5.4, 0x0c3a24, f);
        g.ring(p.x, p.y, 4.4, 1.6, mix(0xd88a3a, 0xffffff, hot), f);
      }
    });
  }

  /** where an arrow goes in, a thicket comes out */
  private thorns(gun: GunCtl, e: Enemy, x: number, y: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, R = 32 + e.r * 0.4, LIFE = 1, dmg = gun.dmg() * 0.42;
    const vines = Array.from({ length: 6 }, (_, i) => ({ a: (i * TAU) / 6 + rand(-0.35, 0.35), bend: rand(0.9, 1.7) * (i % 2 ? 1 : -1), len: rand(0.8, 1.15) }));
    let tick = 0;
    sfx.cue('aw_thorn');
    this.actor(
      (_dt, t) => {
        if (tick < 3 && t > 0.08 + tick * 0.26) {
          if (!puppet)
            for (const q of run.enemies) {
              const dx = x - q.x, dy = y - q.y, D = Math.hypot(dx, dy) || 1;
              if (q.dead || q.untouchable() || D - q.r > R) continue;
              // held fast the first time it closes
              run.damageEnemy(q, dmg, (dx / D) * 30, (dy / D) * 30, false, 'gun', tick === 0 && !q.boss ? 0.5 : 0);
            }
          tick++;
        }
        return t > LIFE;
      },
      (g, t) => {
        const grow = ease.outCubic(Math.min(1, t / 0.22)), f = t > LIFE - 0.22 ? (LIFE - t) / 0.22 : 1, snap = Math.max(0, 1 - ((t - 0.08) % 0.26) / 0.1);
        for (const v of vines) {
          let px = x, py = y, a = v.a;
          const n = 8;
          for (let i = 0; i < n; i++) {
            if (i / n > grow) break;
            const st = (R / n) * v.len * 1.25 * (1 - snap * 0.12), w = (1 - i / n) * 3.6 * f + 0.7;
            a += (v.bend / n) * (0.6 + i * 0.22);
            const qx = px + Math.cos(a) * st, qy = py + Math.sin(a) * st;
            g.beam(px, py, qx, qy, w + 1.4, d, f);
            g.beam(px, py, qx, qy, w, i % 2 ? m : l, f);
            const o = a + (i % 2 ? 1.9 : -1.9), h = 5 * f; // a thorn, first one side then the other
            g.tri(px + Math.cos(a) * 1.8, py + Math.sin(a) * 1.8, px - Math.cos(a) * 1.8, py - Math.sin(a) * 1.8, px + Math.cos(o) * h, py + Math.sin(o) * h, s, f);
            px = qx;
            py = qy;
          }
          if (grow >= 1) {
            g.quad(px, py, a + 0.8, -2.2 * f, -2.2 * f, 4.4 * f, 4.4 * f, 0xff6a8a);
            g.quad(px, py, a + 0.8, -1 * f, -1 * f, 2 * f, 2 * f, 0xffe0d0);
          }
        }
        g.glow(x, y, R, 0x7aff6a, 0.25 * f);
      },
    );
  }

  /** the sea comes in behind the harpoon */
  private tide(gun: GunCtl, x: number, y: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, ca = Math.cos(a), sa = Math.sin(a), LIFE = 0.95, met = new Set<Enemy>(), N = 13, ph = rand(0, 9);
    let u = -14;
    const wide = () => 26 + Math.min(1, (u + 14) / 110) * 40;
    sfx.cue('aw_tide');
    this.actor(
      (dt, t) => {
        u += (400 - t * 170) * dt;
        const w = wide(), cx = x + ca * u, cy = y + sa * u;
        this.along(cx - sa * w, cy + ca * w, cx + sa * w, cy - ca * w, 12, dmg, 'gun', ca * 420, sa * 420, false, puppet, met);
        if (Math.random() < 0.8) {
          const o = rand(-w, w);
          run.fx.spawn(PK.Mote, cx - sa * o + ca * 8, cy + ca * o + sa * 8, ca * rand(60, 160) + rand(-30, 30), sa * rand(60, 160) + rand(-60, 0), rand(0.25, 0.5), s, { c2: l, drag: 3 });
        }
        return t > LIFE;
      },
      (g, t) => {
        const w = wide(), f = Math.min(1, t / 0.1, (LIFE - t) / 0.3), step = (w * 2) / N;
        for (let i = 0; i < N; i++) {
          const o = -w + (i + 0.5) * step, e = 1 - Math.abs(i - (N - 1) / 2) / (N / 2), sw = Math.sin(t * 13 + i * 0.9 + ph) * 3;
          // the middle of the wave runs ahead of its ends
          const front = e * 17 + sw, X = new Xf(g, x + ca * u - sa * o, y + sa * u + ca * o, a), h = step / 2 + 0.6, len = (24 + e * 26) * f;
          X.q(front - len, -h, len, h * 2, d, 0.55 * f);
          X.q(front - len * 0.7, -h, len * 0.7, h * 2, m, 0.8 * f);
          X.q(front - len * 0.36, -h, len * 0.36, h * 2, l, f);
          X.q(front - 4 * f, -h, 5 * f, h * 2, s, f);
          if ((i + Math.floor(t * 16)) % 3 === 0) X.q(front + 3, -1.5, 3, 3, s, f);
        }
        g.glowLine(x + ca * u - sa * w, y + sa * u + ca * w, x + ca * u + sa * w, y + sa * u - ca * w, 26, 0x3aa0e0, 0.4 * f);
      },
    );
  }

  /** three notes of the last trumpet, each a wall of sound that opens as it goes */
  private doom(gun: GunCtl, x: number, y: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, HALF = 0.62;
    sfx.cue('aw_doom');
    for (let n = 0; n < 3; n++) {
      const met = new Set<Enemy>(), T = 0.5, at = n * 0.13;
      let r = 6;
      this.after(at, () => {
        if (!puppet) {
          run.camKick(a, 1.6);
          run.shake(2.2);
        }
        this.actor(
          (dt, t) => {
            r += (430 - t * 330) * dt;
            if (!puppet)
              for (const e of run.enemies) {
                const dx = e.x - x, dy = e.y - y, D = Math.hypot(dx, dy) || 1;
                if (e.dead || e.untouchable() || met.has(e) || D - e.r > r || Math.abs(angDiff(a, Math.atan2(dy, dx))) > HALF + Math.asin(Math.min(1, e.r / D))) continue;
                met.add(e);
                run.damageEnemy(e, dmg, (dx / D) * 200, (dy / D) * 200, n === 2, 'gun');
              }
            return t > T;
          },
          (g, t) => {
            const f = 1 - Math.pow(t / T, 2.2), w = 6.5 * f + 1;
            g.arc(x, y, r, w + 2, a - HALF, a + HALF, d, f);
            g.arc(x, y, r, w, a - HALF, a + HALF, n === 1 ? m : l, f);
            g.arc(x, y, r + w * 0.3, w * 0.36, a - HALF * 0.94, a + HALF * 0.94, s, f);
            g.arc(x, y, r - 8, 1.4, a - HALF * 0.8, a + HALF * 0.8, l, 0.6 * f);
            for (const e of [-1, 1]) {
              // the ends of the wall flare like the lip of the bell
              const b = a + HALF * e, X = new Xf(g, x + Math.cos(b) * r, y + Math.sin(b) * r, b, e);
              X.tri(-w, 0, w + 3, 0, w * 0.4, 9 * f, l, f);
            }
            for (let i = -2; i <= 2; i++) {
              const b = a + i * 0.24;
              g.glow(x + Math.cos(b) * r, y + Math.sin(b) * r, 20, 0xffb03a, 0.4 * f);
            }
          },
        );
      });
    }
  }

  /** each hit sets one more point of a crown over the foe; the fourth brings it down on its head */
  private crown(gun: GunCtl, e: Enemy, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet;
    let book = this.crowns.get(gun);
    if (!book) this.crowns.set(gun, (book = new Map()));
    let c = book.get(e);
    if (!c) {
      const mark = { n: 0, age: 0 }, B = book;
      c = mark;
      const up = this.actor(
        (dt) => {
          mark.age += dt;
          if (!e.dead && mark.n < 4 && mark.age < 7) return;
          if (B.get(e) === mark) B.delete(e);
          return true;
        },
        (g, t) => {
          const x = e.x, y = e.y - e.z - e.r - 13 + Math.sin(t * 3), w = 9 + Math.min(7, e.r * 0.25), pop = Math.max(0, 1 - mark.age / 0.18);
          for (let i = 0; i < 4; i++) {
            const u = x - w + (i + 0.5) * (w / 2), on = i < mark.n, h = i === 1 || i === 2 ? 9 : 7;
            g.tri(u - w / 4 + 0.5, y, u + w / 4 - 0.5, y, u, y - h - (i === mark.n - 1 ? pop * 6 : 0), on ? l : 0x3a2c3a);
            if (on) g.rect(u - 1, y - h - 1, 2, 2, s);
          }
          g.rect(x - w, y, w * 2, 3, m);
          g.rect(x - w, y, w * 2, 1, l);
          g.rect(x - 1, y, 2, 3, 0xff5a4a);
          g.glow(x, y - 4, 18, 0xffc84a, 0.2 + pop * 0.6);
        },
      );
      if (!up) return;
      book.set(e, c);
    }
    c.n++;
    c.age = 0;
    if (c.n < 4) return void sfx.cue('aw_crown', 0.8, 0.9 + c.n * 0.16);
    const x = e.x, y = e.y - e.z, R = e.r + 20;
    this.scene(0.42, false, (g, k) => {
      // it falls, and four lines close on the middle of the foe
      const f = 1 - k, q = ease.outCubic(Math.min(1, k * 3));
      for (let i = 0; i < 4; i++) {
        const b = Math.PI / 4 + (i * TAU) / 4, u0 = R * (2.7 - q * 2.2), u1 = u0 + 30 * f + 5;
        g.beam(x + Math.cos(b) * u0, y + Math.sin(b) * u0, x + Math.cos(b) * u1, y + Math.sin(b) * u1, 5 * f + 0.6, l, f);
        g.beam(x + Math.cos(b) * u0, y + Math.sin(b) * u0, x + Math.cos(b) * u1, y + Math.sin(b) * u1, 2 * f + 0.4, 0xffffff, f);
      }
      const w = R * (0.5 + q * 0.7);
      for (let i = 0; i < 4; i++) {
        const b = (i * TAU) / 4, n = ((i + 1) * TAU) / 4;
        g.beam(x + Math.cos(b) * w, y + Math.sin(b) * w, x + Math.cos(n) * w, y + Math.sin(n) * w, 2.6 * f + 0.4, i % 2 ? 0xff5a4a : s, f);
      }
      g.glow(x, y, R * 2, 0xffc84a, 0.8 * f);
    });
    if (!puppet) {
      run.damageEnemy(e, gun.dmg() * 2.2, 0, 0, true, 'gun');
      run.shake(5);
      run.hitstop(0.05);
    }
    for (let i = 0; i < 9; i++) run.fx.chunk(x, y - e.r - 10, rand(-150, 150), rand(-170, -30), i % 3 ? l : 0xff5a4a, 3, 3, 1);
    run.fx.shards(x, y, 5, m, d, 1.2);
    run.fx.light(x, y, 90, 0xffc84a, 1.1, 0.2);
    sfx.cue('aw_crown_fall');
  }

  // ====================================================================
  // blades
  // ====================================================================
  cut(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean): void {
    const r = sw.def.awake!.ramp;
    switch (sw.def.id) {
      case 's_katana': return this.afterMoon(sw, px, py, a, side, dmg * 1.05, fin, r);
      case 's_greatsword': return this.titan(sw, px, py, a, side, dmg * 1.15, r);
      case 's_nodachi': return this.spout(sw, px, py, a, dmg * 0.52, fin, r);
      case 's_twinblade': return this.orbit(sw, a, side, dmg * 1.1, r);
      case 's_whip': return this.stitch(sw, px, py, a, dmg, r);
      case 's_halberd': return this.pin(sw, px, py, a, dmg * 0.4, r);
      case 's_hammer': return this.quake(sw, px, py, a, dmg * 0.46, fin, r);
      case 's_flamberge': return this.phoenix(sw, px, py, a, dmg, fin, r);
      case 's_mace': return this.press(sw, px, py, a, dmg * 0.5, r);
    }
  }

  /** the cut stays in the air like the edge of an old moon, and opens a breath later */
  private afterMoon(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, WAIT = fin ? 0.34 : 0.42, lines = fin ? 3 : 1;
    const e = this.next(px + Math.cos(a) * 34, py + Math.sin(a) * 34, 40);
    let x = e?.x ?? px + Math.cos(a) * 36, y = e?.y ?? py + Math.sin(a) * 36;
    const follow = () => {
      if (e && !e.dead) {
        x = e.x;
        y = e.y - e.z;
      }
    };
    if (fin)
      this.scene(WAIT + 0.4, true, (g, _k, t) => {
        // the whole moon behind the last one, then cut in half
        const open = t < WAIT ? 0 : ease.outCubic((t - WAIT) / 0.4), f = t < WAIT ? Math.min(1, t / 0.2) : 1 - open, n = a + Math.PI / 2;
        for (const q of [1, -1]) {
          const ox = Math.cos(a) * open * 9 * q, oy = Math.sin(a) * open * 9 * q;
          g.arc(x + ox, y + oy, 24, 30 * f, (q > 0 ? a : a + Math.PI) - 1.55, (q > 0 ? a : a + Math.PI) + 1.55, m, 0.55 * f);
          g.line(x + ox - Math.cos(n) * 38, y + oy - Math.sin(n) * 38, x + ox + Math.cos(n) * 38, y + oy + Math.sin(n) * 38, l, 0.4 * f);
        }
        g.glow(x, y, 60, 0x9ab8ff, 0.35 * f);
      });
    for (let i = 0; i < lines; i++) {
      const b = a + (Math.PI / 2 - 0.35 * (1 - i)) * side, cb = Math.cos(b), sb = Math.sin(b), L = 36 + (fin ? 16 : 0), bow = 9 * side, at = WAIT + i * 0.05;
      const pts = (g: (x0: number, y0: number, x1: number, y1: number, k: number) => void) => {
        let qx = x - cb * L, qy = y - sb * L;
        for (let j = 1; j <= 10; j++) {
          const u = -1 + j / 5, o = (1 - u * u) * bow, nx = x + cb * L * u + sb * o, ny = y + sb * L * u - cb * o;
          g(qx, qy, nx, ny, 1 - Math.abs(u - 0.1));
          qx = nx;
          qy = ny;
        }
      };
      this.scene(at + 0.26, false, (g, _k, t) => {
        if (t < at) {
          follow();
          const f = Math.min(1, t / 0.08), near = clamp((t - at + 0.12) / 0.12, 0, 1);
          pts((x0, y0, x1, y1, k) => g.beam(x0, y0, x1, y1, 0.6 + k * (0.8 + near), near > 0 ? s : l, 0.55 * f + near * 0.45));
          return;
        }
        const f = 1 - (t - at) / 0.26, w = 8 * f;
        pts((x0, y0, x1, y1, k) => {
          g.beam(x0, y0, x1, y1, w * k + 2.4 * f, d, f);
          g.beam(x0, y0, x1, y1, w * k * 0.8 + 1, l, f);
          g.beam(x0, y0, x1, y1, w * k * 0.4 + 0.5, 0xffffff, f);
        });
        g.glowLine(x - cb * L, y - sb * L, x + cb * L, y + sb * L, 14, 0x9ab8ff, 0.7 * f);
      });
      this.after(at, () => {
        this.along(x - cb * L, y - sb * L, x + cb * L, y + sb * L, 8, dmg / (fin ? 2.2 : 1), 'shot', cb * 40, sb * 40, fin && i === lines - 1, puppet);
        run.fx.sparks(x, y, b, 0.3, 7, 260, l, 0xffffff, 0.22);
        run.fx.light(x, y, 60, 0x9ab8ff, 0.8, 0.14);
        if (!puppet) run.shake(fin ? 2.6 : 1.4);
        sfx.cue('aw_moon', 1, fin ? 0.86 + i * 0.1 : 1);
      });
    }
  }

  /** somebody far larger makes the same swing */
  private titan(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, WAIT = 0.1, SW = 0.2, HALF = 1.45, LEN = 124, met = new Set<Enemy>();
    let ang = a - HALF * side, going = false;
    this.actor(
      (_dt, t) => {
        const was = ang, k = clamp((t - WAIT) / SW, 0, 1);
        ang = a - HALF * side + ease.inOutCubic(k) * HALF * 2 * side;
        if (!going && t > WAIT) {
          going = true;
          sfx.cue('aw_titan');
        }
        if (!puppet && k > 0)
          for (const e of run.enemies) {
            const dx = e.x - px, dy = e.y - py, D = Math.hypot(dx, dy) || 1;
            if (e.dead || e.untouchable() || met.has(e) || D - e.r > LEN) continue;
            const b = Math.atan2(dy, dx), pad = Math.asin(Math.min(1, (e.r + 8) / D)), u = angDiff(was, b) * side, v = angDiff(ang, b) * side;
            if (u < -pad || v > pad) continue; // not reached yet, or already gone by
            met.add(e);
            run.damageEnemy(e, dmg, (dx / D) * 260 - Math.sin(b) * side * 160, (dy / D) * 260 + Math.cos(b) * side * 160, false, 'shot');
            run.shake(3);
          }
        return t > WAIT + SW + 0.2;
      },
      (g, t) => {
        const k = clamp((t - WAIT) / SW, 0, 1), f = t < WAIT ? t / WAIT : t > WAIT + SW ? 1 - (t - WAIT - SW) / 0.2 : 1, a0 = a - HALF * side;
        if (k > 0) {
          const lo = Math.min(a0, ang), hi = Math.max(a0, ang), from = side > 0 ? Math.max(lo, hi - 1.5) : lo, to = side > 0 ? hi : Math.min(hi, lo + 1.5);
          g.arc(px, py, LEN - 12, 24 * f, from, to, m, 0.4 * f);
          g.arc(px, py, LEN - 3, 6 * f, from, to, l, 0.7 * f);
          g.arc(px, py, LEN, 1.6, from, to, s, f);
        }
        const X = new Xf(g, px, py, ang, side), z = f;
        X.q(14, -3 * z, 17, 6 * z, d, f); // grip
        X.q(12, -4.5 * z, 4, 9 * z, m, f);
        X.q(30, -18 * z, 7, 36 * z, d, f); // guard
        X.q(31, -17 * z, 4, 34 * z, m, f);
        X.q(37, -10 * z, LEN - 58, 20 * z, d, f);
        X.q(37, -9 * z, LEN - 58, 18 * z, m, f);
        X.q(37, 1 * z, LEN - 58, 8 * z, l, f); // the edge that leads
        X.q(37, 7.4 * z, LEN - 58, 1.6 * z, s, f);
        X.tri(LEN - 21, -10 * z, LEN - 21, 9 * z, LEN, 1, l, f);
        X.q(42, -2 * z, LEN - 76, 1.8 * z, s, f);
        for (let i = 0; i < 4; i++) X.q(46 + i * 13, -6 * z, 4, 3 * z, 0xff9a4a, f);
        g.glowLine(px + Math.cos(ang) * 34, py + Math.sin(ang) * 34, px + Math.cos(ang) * LEN, py + Math.sin(ang) * LEN, 20, 0xffa860, 0.4 * f);
      },
    );
  }

  /** a waterspout of wind walks off from the end of the swing */
  private spout(sw: SwordCtl, px: number, py: number, a: number, dmg: number, fin: boolean, [, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, LIFE = fin ? 1.5 : 1.05, H = fin ? 62 : 46, R = fin ? 27 : 20, ph = rand(0, 9);
    let x = px + Math.cos(a) * 30, y = py + Math.sin(a) * 30, tick = 0.05, dir = a;
    sfx.cue('aw_gale', fin ? 1 : 0.8, fin ? 0.8 : 1);
    this.actor(
      (dt, t) => {
        // it leans toward a king if one is near
        const king = run.boss, e = king && !king.dead && !king.untouchable() && Math.hypot(king.x - x, king.y - y) < 170 ? king : this.next(x, y, 130);
        if (e) dir += clamp(angDiff(dir, Math.atan2(e.y - y, e.x - x)), -5 * dt, 5 * dt);
        const near = e && Math.hypot(e.x - x, e.y - y) < 8;
        x += Math.cos(dir) * (near ? 14 : 105) * dt;
        y += Math.sin(dir) * (near ? 14 : 105) * dt;
        if (t > tick) {
          tick += 0.2;
          this.area(x, y, R, dmg, 'shot', -85, false, puppet);
          run.fx.dust(x + rand(-R, R) * 0.6, y + 3, 1);
        }
        return t > LIFE;
      },
      (g, t) => {
        // a flat funnel: slats of wind sliding past each other, wider toward the top
        const f = Math.min(1, t / 0.12, (LIFE - t) / 0.25), n = Math.round(H / 4);
        g.ellipse(x, y + 2, R * 0.8 * f, R * 0.28 * f, 0x000000, 0.35, true);
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1), w = (3 + u * 7 + Math.pow(u, 2.4) * R) * f, o = Math.sin(t * 9 - i * 0.42 + ph) * (2 + u * 8), yy = y + 2 - i * 4, sl = ((t * 3.4 + i * 0.31) % 1) * 2 - 1;
          g.rect(x + o - w, yy - 4, w * 2, 4, i % 2 ? m : mix(m, l, 0.4), 0.85 * f);
          for (const e of [-1, 1]) g.rect(x + o + e * w - (e > 0 ? 2.5 : 0), yy - 4, 2.5, 4, l, f);
          const hw = w * 0.42;
          g.rect(clamp(x + o + sl * w - hw, x + o - w, x + o + w - hw), yy - 3, hw, 2, s, f);
        }
        g.glowLine(x, y, x, y - H, R, 0x8ad8ff, 0.22 * f);
      },
    );
  }

  /** the two blades come apart and circle their owner */
  private orbit(sw: SwordCtl, a: number, side: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, LIFE = 0.95, hit = new Map<Enemy, number>();
    const at = (i: number, t: number): [number, number, number] => {
      const k = t / LIFE, r = 20 + Math.sin(Math.min(1, k * 1.25) * Math.PI) * 42, b = a + i * Math.PI + side * t * 11.5;
      return [sw.hx0 + Math.cos(b) * r, sw.hy0 + Math.sin(b) * r, b];
    };
    sfx.cue('aw_binary');
    this.actor(
      (_dt, t) => {
        if (!puppet)
          for (let i = 0; i < 2; i++) {
            const [x, y, b] = at(i, t);
            for (const e of run.enemies) {
              if (e.dead || e.untouchable() || (hit.get(e) ?? -1) > t - 0.2 || Math.hypot(e.x - x, e.y - y) > e.r + 12) continue;
              hit.set(e, t);
              run.damageEnemy(e, dmg, Math.cos(b) * 60, Math.sin(b) * 60, false, 'shot');
              run.fx.sparks(x, y, b + (Math.PI / 2) * side, 0.7, 4, 170, i ? 0x7ac8ff : 0xffb070, 0xffffff, 0.2);
            }
          }
        return t > LIFE;
      },
      (g, t) => {
        const f = Math.min(1, t / 0.08, (LIFE - t) / 0.15);
        for (let i = 0; i < 2; i++) {
          const c = i ? 0x5ab0ff : 0xff9a4a;
          let [qx, qy] = at(i, t);
          for (let j = 1; j < 9; j++) {
            const [nx, ny] = at(i, Math.max(0, t - j * 0.016));
            g.beam(qx, qy, nx, ny, (1 - j / 9) * 8 * f, c, 0.28);
            qx = nx;
            qy = ny;
          }
          const [x, y] = at(i, t), X = new Xf(g, x, y, t * 34 * side + i, side);
          for (const v of [0, Math.PI]) {
            const Y = v ? new Xf(g, x, y, X.ang + Math.PI, side) : X;
            Y.tri(0, -3.4 * f, 0, 3.4 * f, 15 * f, 2.4 * f, d);
            Y.tri(0, -2.6 * f, 0, 2.6 * f, 13.6 * f, 2 * f, i ? 0x9ad8ff : l);
            Y.tri(0, 0, 0, 2.6 * f, 13.6 * f, 2 * f, s);
          }
          g.disc(x, y, 3 * f, m);
          g.disc(x, y, 1.6 * f, 0xffffff);
          g.glow(x, y, 20, c, 0.5 * f);
        }
      },
    );
  }

  /** the tip runs on alone, through one foe after another, and then the thread is pulled tight */
  private stitch(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>(), foes: Enemy[] = [];
    let cx = px + Math.cos(a) * 20, cy = py + Math.sin(a) * 20;
    while (foes.length < 6) {
      const e = this.next(cx, cy, foes.length ? 100 : 105, met);
      if (!e) break;
      met.add(e);
      foes.push(e);
      cx = e.x;
      cy = e.y;
    }
    if (!foes.length) return;
    const P: [number, number, Enemy | null][] = [[px, py, null]];
    foes.forEach((e, i) => {
      // in one side and out of the other, so the thread is seen to pass through
      const [bx, by] = P[P.length - 1], b = Math.atan2(e.y - by, e.x - bx), o = e.r + 9;
      P.push([e.x, e.y - e.z, e], [e.x + Math.cos(b + (i % 2 ? 0.5 : -0.5)) * o, e.y - e.z + Math.sin(b + (i % 2 ? 0.5 : -0.5)) * o, null]);
    });
    // a lone foe is sewn through three times
    for (let i = 0; foes.length < 3 && i < 3 - foes.length; i++) {
      const e = foes[0], [bx, by] = P[P.length - 1], b = Math.atan2(e.y - e.z - by, e.x - bx) + (i ? -0.5 : 0.5), o = e.r + 12;
      P.push([e.x, e.y - e.z, null], [e.x + Math.cos(b) * o, e.y - e.z + Math.sin(b) * o, null]);
    }
    const len = [0];
    for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const ALL = len[len.length - 1], T = Math.min(0.32, ALL / 950), mx = foes.reduce((q, e) => q + e.x, 0) / foes.length, my = foes.reduce((q, e) => q + e.y, 0) / foes.length;
    let i0 = 1;
    const spot = (u: number): [number, number, number] => {
      let i = 1;
      while (i < P.length - 1 && len[i] < u) i++;
      const k = clamp((u - len[i - 1]) / (len[i] - len[i - 1] || 1), 0, 1), p = P[i - 1], q = P[i];
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, Math.atan2(q[1] - p[1], q[0] - p[0])];
    };
    sfx.cue('aw_thread');
    this.actor(
      (_dt, t) => {
        const u = (t / T) * ALL;
        while (i0 < P.length && len[i0] <= u) {
          const [x, y, e] = P[i0++];
          if (!e || e.dead) continue;
          if (!puppet) run.damageEnemy(e, dmg * 0.55, 0, 0, false, 'shot', e.boss ? 0 : 0.35);
          run.fx.sparks(x, y, rand(0, TAU), 1, 4, 160, l, 0xffffff, 0.18);
        }
        return t >= T + 0.12;
      },
      (g, t) => {
        const u = Math.min(1, t / T) * ALL, tight = clamp((t - T) / 0.12, 0, 1);
        // the thread is the blade: plates on a wire
        for (let q = 0; q < u; q += 6.5) {
          const [x, y, b] = spot(q);
          g.quad(x, y, b, -3, -2.4, 5.6, 4.8, d);
          g.quad(x, y, b, -2.6, -1.8, 4.8, 3.6, tight ? mix(l, 0xffffff, tight) : m);
          g.quad(x, y, b, -2.6, -1.8, 4.8, 1.3, tight ? 0xffffff : l);
        }
        const [x, y, b] = spot(u), X = new Xf(g, x, y, b);
        X.tri(-2, -4, -2, 4, 11, 0, l);
        X.tri(-2, -4, -2, 0, 11, 0, s);
        for (let i = 1; i < P.length && len[i - 1] < u; i++) g.glowLine(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], 8, 0x5af0b0, 0.3 + tight * 0.5);
      },
    );
    this.after(T + 0.12, () => {
      for (const e of foes) {
        if (e.dead) continue;
        const dx = mx - e.x, dy = my - e.y, D = Math.hypot(dx, dy) || 1;
        if (!puppet) run.damageEnemy(e, dmg * (foes.length < 3 ? 1.3 : 1), (dx / D) * Math.min(300, D * 5), (dy / D) * Math.min(300, D * 5), true, 'shot');
        run.fx.light(e.x, e.y, 34, 0x5af0b0, 0.7, 0.12);
      }
      this.scene(0.24, false, (g, k) => {
        const f = 1 - k;
        for (let i = 1; i < P.length; i++) {
          const q = ease.outCubic(k) * 0.35, X = (v: number, c: number) => v + (c - v) * q;
          g.beam(X(P[i - 1][0], mx), X(P[i - 1][1], my), X(P[i][0], mx), X(P[i][1], my), 3 * f + 0.4, 0xffffff, f);
          g.glowLine(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], 9, 0x5af0b0, 0.6 * f);
        }
      });
      for (let q = 0; q < ALL; q += 26) {
        const [x, y] = spot(q);
        run.fx.chunk(x, y, rand(-70, 70), rand(-90, 0), l, 3, 2, 0.6);
      }
      if (!puppet) run.shake(3);
      sfx.cue('aw_tight');
    });
  }

  /** four of the guard, from the four quarters: nobody steps out of that */
  private pin(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, e = this.next(px + Math.cos(a) * 44, py + Math.sin(a) * 44, 58);
    let x = e?.x ?? px + Math.cos(a) * 50, y = e?.y ?? py + Math.sin(a) * 50;
    const IN = 0.1, STAY = 0.3, reach = 4 + (e?.r ?? 6) * 0.5;
    sfx.cue('aw_guard');
    for (let i = 0; i < 4; i++) {
      const b = (i * TAU) / 4, at = 0.05 + i * 0.035, cb = Math.cos(b), sb = Math.sin(b);
      let struck = false;
      this.actor(
        (_dt, t) => {
          if (!struck && e && !e.dead) {
            x = e.x;
            y = e.y - e.z;
          }
          if (!struck && t > at + IN) {
            struck = true;
            this.area(x, y, 13, dmg, 'shot', 0, i === 3, puppet);
            if (i === 0 && e && !e.dead && !e.boss && !puppet) run.damageEnemy(e, 1, 0, 0, false, 'shot', 0.6);
            run.fx.sparks(x + cb * reach, y + sb * reach, b, 0.6, 4, 170, l, 0xffffff, 0.2);
            if (!puppet) run.shake(1.2);
            sfx.cue('aw_guard_hit', 0.8, 0.9 + i * 0.09);
          }
          return t > at + IN + STAY;
        },
        (g, t) => {
          const k = clamp((t - at) / IN, 0, 1), out = clamp((t - at - IN - STAY + 0.12) / 0.12, 0, 1), f = Math.min(1, t / 0.06) * (1 - out);
          const u = reach + (1 - ease.inCubic(k)) * 44 + out * 14, X = new Xf(g, x + cb * u, y + sb * u, b + Math.PI, i % 2 ? 1 : -1);
          if (f <= 0) return;
          X.q(-46, -1.4, 40, 2.8, d, f);
          X.q(-46, -0.8, 40, 1.4, m, f);
          X.q(-13, -9, 8, 9, m, f); // axe face
          X.q(-13, -9, 8, 2.4, l, f);
          X.tri(-13, 1, -6, 1, -11, 6.4, m, f);
          X.tri(-6, -3, -6, 3, 6, 0, l, f);
          X.tri(-6, -3, -6, 0, 6, 0, s, f);
          X.q(-19, -3.4, 5, 6.8, 0xb83244, f); // the guard's ribbon
          X.q(-19, -3.4, 5, 1.6, 0xff7a84, f);
          g.glowLine(x + cb * u, y + sb * u, x + cb * (u + 40), y + sb * (u + 40), 9, 0x7a9aff, 0.3 * f);
        },
      );
    }
    this.scene(0.5, true, (g, k) => {
      const f = Math.min(1, k * 5) * (1 - k), w = 30;
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        g.line(x + sx * w, y, x, y + sy * w, 0x7a9aff, f);
      }
    });
  }

  /** the floor jumps, ring after ring */
  private quake(sw: SwordCtl, px: number, py: number, a: number, dmg: number, fin: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, x = px + Math.cos(a) * 30, y = py + Math.sin(a) * 30, N = fin ? 4 : 3, GAP = 23;
    this.after(0.08, () => {
      run.fx.dust(x, y, 7);
      run.fx.light(x, y, 80, 0x8ab8ff, 0.9, 0.2);
      if (!puppet) run.shake(fin ? 7 : 4);
      sfx.cue('aw_quake', 1, fin ? 0.82 : 1);
    });
    for (let i = 0; i < N; i++) {
      const R = 13 + i * GAP, n = 7 + i * 6, at = 0.08 + i * 0.075, off = rand(0, 1), met = new Set<Enemy>();
      this.after(at, () => {
        if (!puppet)
          for (const e of run.enemies) {
            const dx = e.x - x, dy = e.y - y, D = Math.hypot(dx, dy) || 1;
            if (e.dead || e.untouchable() || met.has(e) || D - e.r > R + 10 || D + e.r < R - 13) continue;
            met.add(e);
            run.damageEnemy(e, dmg, (dx / D) * 150, (dy / D) * 150, i === N - 1, 'shot', i === 0 && !e.boss ? 0.4 : 0);
          }
        const tiles = Array.from({ length: n }, (_, j) => ({ b: ((j + off) * TAU) / n, z: rand(7, 11), h: rand(0.8, 1.25), tw: rand(-0.4, 0.4) }));
        this.scene(0.46, false, (g, k) => {
          const f = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
          for (const q of tiles) {
            const cx = x + Math.cos(q.b) * R, cy = y + Math.sin(q.b) * R, up = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 17 * q.h, w = q.z * f;
            g.quad(cx, cy, q.b, -w * 0.62, -w * 0.62, w * 1.24, w * 1.24, 0x05060c, 0.75); // the hole it left
            g.quad(cx, cy - up, q.b + q.tw * k, -w / 2 - 0.8, -w / 2 - 0.8, w + 1.6, w + 1.6, d);
            g.quad(cx, cy - up, q.b + q.tw * k, -w / 2, -w / 2, w, w, m);
            g.quad(cx, cy - up, q.b + q.tw * k, -w / 2, -w / 2, w * 0.34, w, l);
            if (i === 0) g.quad(cx, cy - up, q.b + q.tw * k, -1, -1, 2, 2, s);
          }
          g.ring(x, y, R + k * 8, 2.4 * (1 - k) + 0.4, 0x8ab8ff, 0.8 * (1 - k));
          for (let j = 0; j < 6; j++) g.glow(x + Math.cos((j * TAU) / 6) * R, y + Math.sin((j * TAU) / 6) * R, 18, 0x6aa0ff, 0.35 * (1 - k));
        });
        for (let j = 0; j < 3 + i; j++) run.fx.dust(x + Math.cos(rand(0, TAU)) * R, y + Math.sin(rand(0, TAU)) * R, 1);
      });
    }
  }

  /** a bird of fire leaves the blade; whoever it brushes keeps burning */
  private phoenix(sw: SwordCtl, px: number, py: number, a: number, dmg: number, fin: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>(), z = fin ? 1.55 : 1, LIFE = 0.72;
    let x = px + Math.cos(a) * 22, y = py + Math.sin(a) * 22, dir = a, v = 150, puff = 0;
    const burn = (e: Enemy) => {
      for (let i = 1; i <= 3; i++)
        this.after(i * 0.22, () => {
          if (e.dead) return;
          if (!puppet) run.damageEnemy(e, dmg * 0.16, 0, 0, false, 'shot');
          for (let j = 0; j < 4; j++) run.fx.flame(e.x + rand(-e.r, e.r) * 0.7, e.y - e.z + rand(-e.r, e.r) * 0.5, rand(-8, 8), rand(-46, -18), rand(0.26, 0.42), rand(2.8, 4.4), Fuel.Fire, { heat: 1.1 });
        });
    };
    sfx.cue('aw_phoenix', fin ? 1 : 0.75, fin ? 0.82 : 1.05);
    this.actor(
      (dt, t) => {
        v = Math.min(400, v + 520 * dt);
        const e = this.next(x + Math.cos(dir) * 40, y + Math.sin(dir) * 40, 70, met);
        if (e) dir += clamp(angDiff(dir, Math.atan2(e.y - y, e.x - x)), -3 * dt, 3 * dt);
        x += Math.cos(dir) * v * dt;
        y += Math.sin(dir) * v * dt;
        for (const q of run.enemies) {
          if (q.dead || q.untouchable() || met.has(q) || Math.hypot(q.x - x, q.y - y) > q.r + 17 * z) continue;
          met.add(q);
          if (!puppet) run.damageEnemy(q, dmg * 0.75, Math.cos(dir) * 110, Math.sin(dir) * 110, false, 'shot');
          run.fx.sparks(q.x, q.y, dir, 0.9, 6, 190, 0xffa040, 0xffffff, 0.24);
          burn(q);
        }
        if ((puff += dt) > 0.014) {
          // the wings shed fire from tip to root
          puff = 0;
          const o = rand(-1, 1), n = dir + Math.PI / 2, back = 4 + Math.abs(o) * 13;
          run.fx.flame(x + Math.cos(n) * o * 24 * z - Math.cos(dir) * back, y + Math.sin(n) * o * 24 * z - Math.sin(dir) * back, Math.cos(dir) * 60, Math.sin(dir) * 60 - 14, rand(0.24, 0.44), rand(2.8, 4.8) * z, Fuel.Fire, { heat: 1.15 });
        }
        return t > LIFE;
      },
      (g, t) => {
        const f = Math.min(1, t / 0.1, (LIFE - t) / 0.16), flap = Math.sin(t * 17) * 0.28, X = new Xf(g, x, y, dir), k = z * f;
        for (const e of [1, -1])
          for (let i = 0; i < 4; i++) {
            // four long feathers a side, the front one the longest
            const b = 1.28 + i * 0.36 + flap, L = (30 - i * 5) * k, ux = -Math.cos(b - 1.28) * 2 * k, tx = Math.cos(b) * L - 6 * k, ty = Math.sin(b) * L * e;
            X.tri(ux + 5 * k, e * 2 * k, ux - 6 * k, e * 3 * k, tx, ty, i ? (i === 1 ? l : m) : s);
            X.tri(ux + 1 * k, e * 2 * k, ux - 6 * k, e * 3 * k, tx, ty, i > 1 ? d : m);
          }
        X.tri(-7 * k, -4.4 * k, -7 * k, 4.4 * k, 15 * k, 0, l);
        X.tri(-5 * k, -2 * k, -5 * k, 2 * k, 11 * k, 0, 0xffffff);
        for (let i = -1; i <= 1; i++) X.tri(-5 * k, i * 2.6 * k - 1.6 * k, -5 * k, i * 2.6 * k + 1.6 * k, (-23 + Math.abs(i) * 5) * k, i * 8 * k + Math.sin(t * 15 + i) * 2, i ? m : l); // tail
        g.glow(x, y, 46 * z, 0xff7a2a, 0.65 * f);
      },
    );
  }

  /** two slabs, one foe between them */
  private press(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, e = this.next(px + Math.cos(a) * 30, py + Math.sin(a) * 30, 52);
    let x = e?.x ?? px + Math.cos(a) * 36, y = e?.y ?? py + Math.sin(a) * 36;
    const T = 0.15, r = Math.min(26, e?.r ?? 8), B = 10 + r * 0.22, rows = 3;
    this.scene(T + 0.16, false, (g, _k, t) => {
      if (t < T && e && !e.dead) {
        x = e.x;
        y = e.y - e.z;
      }
      const k = ease.inCubic(Math.min(1, t / T)), f = t < T ? 1 : 1 - (t - T) / 0.16, gap = (1 - k) * 58 + r * 0.62 * (t < T ? 1 : 0.75);
      for (const e of [-1, 1])
        for (let i = 0; i < rows * 2; i++) {
          // a wall of six blocks a side, one pushed out ahead like a tooth
          const col = i % 2, row = Math.floor(i / 2), bx = x + e * (gap + col * B + (row === 1 ? 0 : 3)) - (e < 0 ? B : 0), by = y + (row - rows / 2) * B;
          g.rect(bx, by, B, B, d, f);
          g.rect(bx + 1, by + 1, B - 2, B - 2, m, f);
          g.rect(bx + 1, by + 1, B - 2, 2, l, f);
          g.rect(e > 0 ? bx + 1 : bx + B - 3, by + 1, 2, B - 2, col ? l : s, f);
        }
      if (t < T) for (const e of [-1, 1]) g.beam(x + e * (gap + 2 * B), y, x + e * (gap + 2 * B + 34), y, B * 1.6, m, 0.25);
      else {
        const q = 1 - f;
        g.beam(x, y - 20 - q * 34, x, y + 20 + q * 34, 5 * f, 0xffffff, f);
        g.glowLine(x, y - 40, x, y + 40, 14, 0xffc860, 0.7 * f);
      }
    });
    this.after(T, () => {
      this.area(x, y, r + 14, dmg, 'shot', 30, true, puppet);
      for (let i = 0; i < 10; i++) run.fx.chunk(x + rand(-6, 6), y + rand(-B, B), rand(-60, 60), rand(-190, 120), i % 3 ? m : l, rand(3, 6), rand(3, 5), 1.1);
      run.fx.sparks(x, y, -Math.PI / 2, 0.5, 6, 230, 0xffd080, 0xffffff, 0.24);
      run.fx.sparks(x, y, Math.PI / 2, 0.5, 6, 230, 0xffd080, 0xffffff, 0.24);
      run.fx.light(x, y, 60, 0xffc860, 0.9, 0.14);
      if (!puppet) {
        run.shake(4);
        run.hitstop(0.03);
      }
      sfx.cue('aw_press');
    });
  }
}
