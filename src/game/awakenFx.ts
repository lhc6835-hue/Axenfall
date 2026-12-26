// What awakened weapons do: one power each, none of them alike (rare and epic ones: awakenRare.ts, above that: awakenLegend.ts, relics: awakenRelic.ts). A teammate's weapon plays the same scenes with
// `puppet` set and hurts nothing on this screen.
import { Xf } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, mix, rand, segDist } from '../engine/math';
import { sfx } from '../engine/audio';
import { blankPose, type GunPose } from './art';
import { drawGunOf } from './awakenArt';
import type { Enemy } from './enemies';
import { Fuel } from './fire';
import { PK } from './fx';
import { ArcadeAwakening } from './awakenArcade';
import type { GunCtl, SwordCtl } from './weapons';

type Ramp = readonly [number, number, number, number];
interface Twin { x: number; y: number; a: number; idle: number; kick: number; pose: GunPose }

export class Awakening extends ArcadeAwakening {
  private counts = new WeakMap<GunCtl, number>();
  private bees = 0;
  private twins = new Map<GunCtl, Twin>();

  /** how many times this gun has done its thing */
  private tally(gun: GunCtl) {
    const n = (this.counts.get(gun) ?? 0) + 1;
    this.counts.set(gun, n);
    return n;
  }

  // ====================================================================
  // guns
  // ====================================================================
  /** a round leaves the muzzle; true: the power took its place */
  fire(gun: GunCtl, x: number, y: number, a: number, crit: boolean): boolean {
    const dmg = gun.dmg() * (crit ? 2 : 1), r = gun.def.awake!.ramp;
    switch (gun.def.id) {
      case 'g_pistol': this.gear(gun, x, y, a, dmg, crit, r); return true;
      case 'g_derringer': this.card(gun, x, y, a, dmg, crit, Math.floor(rand(0, 4)), true); return true;
      case 'g_revolver':
        if (gun.ammo > 0) return false;
        this.highNoon(gun);
        return true;
      case 'g_lever': this.sonic(gun, x, y, a, dmg * 0.55); return false;
      case 'g_rifle':
        if (this.tally(gun) % 3 === 0) this.triangle(gun, r);
        return false;
      case 'g_mpistol': this.twinShot(gun, dmg * 0.8, crit); return false;
    }
    return super.fire(gun, x, y, a, crit);
  }
  /** a bullet struck a foe */
  landed(gun: GunCtl, e: Enemy, x: number, y: number) {
    if (gun.def.id === 'g_smg' && this.tally(gun) % 5 === 0 && this.bees < 12) this.bee(gun, x, y, e);
    super.landed(gun, e, x, y);
  }
  /** a shell went off */
  burst(gun: GunCtl, x: number, y: number) {
    if (gun.def.id === 'g_flare') this.airstrike(gun, x, y);
    super.burst(gun, x, y);
  }

  /** a gear: through everyone, off the edges of the screen */
  private gear(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, met = new Set<Enemy>();
    let vx = Math.cos(a) * 340, vy = Math.sin(a) * 340, left = 3, spin = 0;
    const tail: [number, number][] = [];
    this.actor(
      (dt, t) => {
        x += vx * dt;
        y += vy * dt;
        spin += dt * 20 * (vx >= 0 ? 1 : -1);
        tail.push([x, y]);
        if (tail.length > 9) tail.shift();
        if (this.area(x, y, 6, dmg, 'gun', gun.def.knock, crit, puppet, met)) {
          run.fx.sparks(x, y, Math.atan2(vy, vx) + Math.PI, 0.7, 4, 150, l, s, 0.18);
          sfx.cue('aw_gear', 0.7, rand(1, 1.25));
        }
        const hw = run.g.w / 2 - 5, hh = run.g.h / 2 - 5, ox = x - run.camX, oy = y - run.camY;
        const bx = (ox > hw && vx > 0) || (ox < -hw && vx < 0), by = (oy > hh && vy > 0) || (oy < -hh && vy < 0);
        if (bx || by) {
          if (left-- <= 0) return true;
          if (bx) vx = -vx;
          if (by) vy = -vy;
          met.clear();
          // off the edge, it turns a little toward whoever is left
          const e = this.next(x, y, 420);
          if (e) {
            const b = Math.atan2(vy, vx), n = b + clamp(angDiff(b, Math.atan2(e.y - y, e.x - x)), -0.7, 0.7);
            vx = Math.cos(n) * 340;
            vy = Math.sin(n) * 340;
          }
          run.fx.sparks(x, y, Math.atan2(vy, vx), 0.9, 7, 170, l, s, 0.24);
          run.fx.ring(x, y, 1, 11, 0.16, l, 1.4);
          sfx.cue('aw_gear', 0.9, 0.8);
        }
        return t > 4.5;
      },
      (g) => {
        for (let i = 1; i < tail.length; i++) g.beam(tail[i - 1][0], tail[i - 1][1], tail[i][0], tail[i][1], (i / tail.length) * 3, m, 0.5 * (i / tail.length));
        for (let i = 0; i < 8; i++) {
          const b = spin + (i * TAU) / 8;
          g.quad(x + Math.cos(b) * 5, y + Math.sin(b) * 5, b, -1.4, -1.2, 2.8, 2.4, i % 2 ? l : m);
        }
        g.disc(x, y, 4.6, m);
        g.disc(x, y, 3.4, l);
        g.disc(x, y, 1.7, d);
        g.glow(x, y, 13, 0xffa648, 0.4);
      },
    );
  }

  /** the last bullet: everyone in sight is marked, one after another, and all of them fall at once */
  private highNoon(gun: GunCtl) {
    const run = this.run, puppet = gun.puppet, c = 0xff7a3a, dmg = gun.dmg() * 3.2;
    const all = run.enemies.filter((e) => !e.dead && !e.untouchable() && this.seen(e.x, e.y, -4)).sort((p, q) => Number(q.boss) - Number(p.boss) || Math.hypot(p.x - gun.hx, p.y - gun.hy) - Math.hypot(q.x - gun.hx, q.y - gun.hy));
    if (!all.length) return;
    const marks = Array.from({ length: 6 }, (_, i) => all[i % all.length]);
    const T = 0.4;
    gun.steady = T + 0.14;
    sfx.cue('aw_noon_mark');
    marks.forEach((e, i) => {
      const spot = Math.floor(i / all.length), ox = spot ? rand(-e.r, e.r) * 0.7 : 0, oy = spot ? rand(-e.r, e.r) * 0.7 : 0;
      this.after(i * 0.045, () =>
        this.scene(T - i * 0.045, false, (g, k) => {
          const x = e.x + ox, y = e.y + oy - e.z, w = 7 + (1 - ease.outCubic(Math.min(1, k * 2.4))) * 16;
          for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            g.rect(x + sx * w - (sx > 0 ? 3 : 0), y + sy * w, 4, 1, c);
            g.rect(x + sx * w, y + sy * w - (sy > 0 ? 3 : 0), 1, 4, c);
          }
          g.rect(x - 0.5, y - 0.5, 2, 2, k > 0.7 ? 0xffffff : 0xffd080);
          g.glow(x, y, 12, c, 0.25);
        }),
      );
      this.after(T + i * 0.012, () => {
        const [mx, my] = gun.muzzle(), x = e.x + ox, y = e.y + oy - e.z, a = Math.atan2(y - my, x - mx);
        run.fx.tracer(mx, my, x + Math.cos(a) * 14, y + Math.sin(a) * 14, 0xffb070, 3, 0.16);
        run.fx.sparks(x, y, a, 0.6, 9, 230, c, 0xffffff, 0.3);
        run.fx.ring(x, y, 2, 18, 0.2, c, 2);
        run.fx.light(x, y, 40, c, 0.9, 0.14);
        if (!puppet && !e.dead) run.damageEnemy(e, dmg, Math.cos(a) * 150, Math.sin(a) * 150, true, 'gun');
      });
    });
    this.after(T, () => {
      gun.buck(1.5);
      const [mx, my] = gun.muzzle();
      run.fx.flare(mx, my, 12, 0xffd08a, 0.12);
      run.fx.light(mx, my, 80, 0xffa050, 1.2, 0.16);
      if (!puppet) {
        run.shake(5);
        run.hitstop(0.05);
        run.flash(0.14, 0xffb070);
      }
      sfx.cue('aw_noon');
    });
  }

  /** spade 0, diamond 1, club 2, heart 3 */
  private card(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, suit: number, first: boolean) {
    const run = this.run, puppet = gun.puppet, met = new Set<Enemy>(), red = suit === 1 || suit === 3, ink = red ? 0xe83a58 : 0x2a2440;
    const v = suit === 0 ? 560 : 440, flip = rand(0, TAU);
    if (first) sfx.cue('aw_card', 0.9, [0.85, 1.05, 1, 1.2][suit]);
    this.actor(
      (dt, t) => {
        x += Math.cos(a) * v * dt;
        y += Math.sin(a) * v * dt;
        if (!this.seen(x, y, 20) || t > 1.6) return true;
        for (const e of run.enemies) {
          if (e.dead || e.untouchable() || met.has(e) || Math.hypot(e.x - x, e.y - y) > e.r + 5) continue;
          met.add(e);
          if (!puppet) run.damageEnemy(e, dmg * (first ? 1 : 0.55), Math.cos(a) * gun.def.knock, Math.sin(a) * gun.def.knock, crit, 'gun');
          run.fx.sparks(x, y, a + Math.PI, 1, 4, 130, red ? 0xff8aa0 : 0xc8c0f0, 0xffffff, 0.2);
          if (suit === 0) continue; // the spade goes on
          if (suit === 1) {
            this.area(x, y, 34, dmg * 0.8, 'gun', 130, crit, puppet, met);
            this.scene(0.28, false, (g, k) => {
              const w = 6 + ease.outCubic(k) * 30, f = 1 - k;
              for (const [q, c] of [[w, 0xe83a58], [w * 0.62, 0xffd0da]] as const) {
                g.beam(x, y - q, x + q, y, 2.4 * f + 0.6, c);
                g.beam(x + q, y, x, y + q, 2.4 * f + 0.6, c);
                g.beam(x, y + q, x - q, y, 2.4 * f + 0.6, c);
                g.beam(x - q, y, x, y - q, 2.4 * f + 0.6, c);
              }
              g.glow(x, y, 40, 0xff5a78, 0.7 * f);
            });
            for (let i = 0; i < 6; i++) run.fx.chunk(x, y, rand(-130, 130), rand(-150, -20), i % 2 ? 0xffffff : 0xe83a58, 3, 2, 0.8);
            sfx.cue('aw_card_burst');
          } else if (suit === 2 && first) {
            const skip = new Set<Enemy>([e]);
            for (let i = -1; i <= 1; i++) {
              const n = this.next(x, y, 170, skip);
              if (n) skip.add(n);
              this.card(gun, x, y, n ? Math.atan2(n.y - y, n.x - x) : a + i * 0.6, dmg, crit, 2, false);
            }
          } else if (suit === 3) {
            const P = run.player;
            if (!puppet && !P.dead && P.hp < run.mods.maxHp) {
              P.hp = Math.min(run.mods.maxHp, P.hp + 2);
              run.fx.pop(P.x, P.y - 14, '+2', '#ff9ab0', 0.8);
            }
            for (let i = 0; i < 5; i++) run.fx.spawn(PK.Mote, x, y, rand(-40, 40), rand(-60, -10), rand(0.3, 0.6), 0xff7a94, { c2: 0xffffff, drag: 3 });
          }
          return true;
        }
      },
      (g, t) => {
        const r = flip + t * 17, c = Math.cos(r) * 0.5 + 0.5, w = first ? 1 : 0.75;
        g.beam(x - Math.cos(a) * 18, y - Math.sin(a) * 18, x, y, 2.4, red ? 0xff5a78 : 0x9a90e0, 0.4);
        // a card turning end over end: it narrows and widens, and shows its suit when it faces you
        const W = (2 + c * 6) * w, H = 9 * w;
        g.quad(x, y, a + Math.PI / 2, -W / 2 - 0.7, -H / 2 - 0.7, W + 1.4, H + 1.4, 0x1c1a30);
        g.quad(x, y, a + Math.PI / 2, -W / 2, -H / 2, W, H, 0xffffff);
        if (c > 0.35) {
          const q = a + Math.PI / 2;
          if (suit === 1) g.quad(x, y, q + Math.PI / 4, -1.7, -1.7, 3.4, 3.4, ink);
          else if (suit === 3) {
            g.quad(x, y, q, -2, -1.8, 1.8, 2, ink);
            g.quad(x, y, q, 0.2, -1.8, 1.8, 2, ink);
            g.quad(x, y, q, -1.2, 0, 2.4, 1.6, ink);
          } else if (suit === 0) {
            g.quad(x, y, q, -1.2, -2.2, 2.4, 1.6, ink);
            g.quad(x, y, q, -2, -0.8, 4, 1.8, ink);
            g.quad(x, y, q, -0.5, 0.8, 1, 1.8, ink);
          } else {
            g.quad(x, y, q, -1, -2.4, 2, 2, ink);
            g.quad(x, y, q, -2.4, -0.6, 2, 2, ink);
            g.quad(x, y, q, 0.4, -0.6, 2, 2, ink);
            g.quad(x, y, q, -0.4, 0.6, 0.8, 2, ink);
          }
        }
        g.glow(x, y, 13, red ? 0xff5a78 : 0xb0a8ff, 0.35);
      },
    );
  }

  /** a bee wakes: it picks its own quarrel, stings, backs off and stings again */
  private bee(gun: GunCtl, x: number, y: number, e?: Enemy) {
    const run = this.run, puppet = gun.puppet, dmg = gun.dmg() * 1.1, ph = rand(0, TAU);
    let vx = rand(-120, 120), vy = rand(-160, -60), stings = 4, rest = 0.18, to = e;
    sfx.cue('aw_bee', 0.8);
    const woke = this.actor(
      (dt, t) => {
        rest -= dt;
        if (!to || to.dead || to.untouchable()) to = this.next(x, y, 260);
        const gx = to ? to.x : gun.hx + Math.cos(t * 3 + ph) * 24, gy = to ? to.y : gun.hy - 18 + Math.sin(t * 4 + ph) * 12;
        const a = Math.atan2(gy - y, gx - x) + Math.sin(t * 19 + ph) * 0.7, pull = rest > 0 ? 200 : 1500;
        vx += Math.cos(a) * pull * dt;
        vy += Math.sin(a) * pull * dt;
        const sp = Math.hypot(vx, vy), top = 270;
        if (sp > top) {
          vx *= top / sp;
          vy *= top / sp;
        }
        x += vx * dt;
        y += vy * dt;
        if (to && rest <= 0 && Math.hypot(to.x - x, to.y - y) < to.r + 4) {
          if (!puppet) run.damageEnemy(to, dmg, vx * 0.06, vy * 0.06, false, 'gun');
          run.fx.sparks(x, y, Math.atan2(-vy, -vx), 1, 3, 110, 0xffd84a, 0xffffff, 0.16);
          vx *= -0.8;
          vy = vy * -0.8 - 30;
          rest = 0.24;
          if (--stings <= 0) t = 9;
        }
        if (t > 5) {
          this.bees--;
          run.fx.spawn(PK.Mote, x, y, 0, -20, 0.4, 0xffd84a, {});
          return true;
        }
      },
      (g, t) => {
        const f = vx >= 0 ? 1 : -1;
        g.beam(x - vx * 0.05, y - vy * 0.05, x, y, 1.4, 0xffc83a, 0.35);
        g.rect(x - 3, y - 2, 6, 4, 0x2a1c08);
        g.rect(x - 2, y - 1, 4, 2, 0xffc83a);
        g.rect(x - 0.5, y - 1, 1, 2, 0x2a1c08);
        g.rect(x - f * 4, y, 1, 1, 0xfff2c0);
        const up = Math.floor(t * 40) % 2;
        g.rect(x - 1, y - (up ? 5 : 3), 3, up ? 2 : 1, 0xffffff, 0.8);
        g.glow(x, y, 8, 0xffc83a, 0.3);
      },
    );
    if (woke) this.bees++;
  }

  /** faster than its own sound: a wake opens on both sides of the bullet's path */
  private sonic(gun: GunCtl, x: number, y: number, a: number, dmg: number) {
    const run = this.run, ca = Math.cos(a), sa = Math.sin(a);
    let L = 30;
    while (L < 460 && this.seen(x + ca * L, y + sa * L, 0)) L += 20;
    if (!gun.puppet)
      for (const e of run.enemies) {
        if (e.dead || e.untouchable() || segDist(e.x, e.y, x, y, x + ca * L, y + sa * L) > e.r + 24) continue;
        const side = (e.x - x) * -sa + (e.y - y) * ca >= 0 ? 1 : -1;
        run.damageEnemy(e, dmg, -sa * side * 120, ca * side * 120, false, 'gun');
      }
    const n = Math.ceil(L / 24);
    this.scene(0.36, false, (g, _k, t) => {
      for (let i = 0; i < n; i++) {
        const q = (t - i * 0.006) / 0.26;
        if (q < 0 || q > 1) continue;
        const u = i * 24 + 6, w = 4 + ease.outCubic(q) * 22, f = 1 - q, bx = x + ca * u, by = y + sa * u;
        for (const s of [1, -1]) {
          // a chevron: the arms sweep back as they spread
          const tx = bx - sa * s * w - ca * w * 0.8, ty = by + ca * s * w - sa * w * 0.8;
          const ix = bx - sa * s * w * 0.45 - ca * w * 0.36, iy = by + ca * s * w * 0.45 - sa * w * 0.36;
          g.beam(ix, iy, tx, ty, 2 * f + 0.6, i % 2 ? 0x8ae4ff : 0xe8fbff, 0.85 * f);
        }
      }
      g.glowLine(x, y, x + ca * L, y + sa * L, 10, 0x8ae4ff, 0.3 * (1 - t / 0.36));
    });
    run.fx.light(x + ca * 30, y + sa * 30, 60, 0x8ae4ff, 0.6, 0.12);
    if (!gun.puppet) run.shake(1.6);
    sfx.cue('aw_sonic');
  }

  /** three shots, three corners: the triangle spins shut on whoever is inside */
  private triangle(gun: GunCtl, [, m, l, s]: Ramp) {
    const run = this.run, e = this.next(gun.targetX, gun.targetY, 40), R = 32 + (e ? e.r * 0.6 : 0), a0 = rand(0, TAU), dir = Math.random() < 0.5 ? 1 : -1;
    let x = e?.x ?? gun.targetX, y = e?.y ?? gun.targetY;
    const T = 0.2, dmg = gun.dmg() * 2.6;
    this.scene(T + 0.2, false, (g, _k, t) => {
      if (e && !e.dead && t < T) {
        x = e.x;
        y = e.y - e.z;
      }
      const grow = ease.outCubic(clamp(t / 0.1, 0, 1)), shut = ease.inCubic(clamp((t - 0.1) / (T - 0.1), 0, 1)), f = t < T ? 1 : 1 - (t - T) / 0.2;
      const r = t < T ? R * (1 - shut * 0.72) : R * (0.28 + ease.outCubic((t - T) / 0.2) * 0.9), rot = a0 + dir * (shut * 2.1 + (t < T ? 0 : 2.1));
      const P = [0, 1, 2].map((i) => [x + Math.cos(rot + (i * TAU) / 3) * r, y + Math.sin(rot + (i * TAU) / 3) * r]);
      for (let i = 0; i < 3; i++) {
        const p = P[i], q = P[(i + 1) % 3];
        const ex = p[0] + (q[0] - p[0]) * grow, ey = p[1] + (q[1] - p[1]) * grow;
        g.glowLine(p[0], p[1], ex, ey, 6, l, 0.4 * f);
        g.beam(p[0], p[1], ex, ey, 2.2 * f + 0.4, t < T ? l : s, f);
        g.quad(p[0], p[1], rot, -2, -2, 4, 4, m, f);
        g.quad(p[0], p[1], rot, -1, -1, 2, 2, s, f);
      }
    });
    this.after(T, () => {
      // pulled inward, not thrown out
      this.area(x, y, R, dmg, 'gun', -150, true, gun.puppet);
      run.fx.sparks(x, y, 0, Math.PI, 9, 190, l, 0xffffff, 0.25);
      run.fx.light(x, y, 60, l, 0.8, 0.14);
      sfx.cue('aw_tri');
    });
  }

  /** the second gun hangs over the shooter's head and picks another target */
  private twinShot(gun: GunCtl, dmg: number, crit: boolean) {
    const run = this.run;
    let T = this.twins.get(gun);
    if (!T) {
      T = { x: gun.hx, y: gun.hy - 10, a: gun.aim, idle: 0, kick: 0, pose: blankPose() };
      this.twins.set(gun, T);
      const w = T;
      this.actor(
        (dt) => {
          w.idle += dt;
          w.kick *= Math.exp(-dt * 16);
          const bx = gun.hx - Math.cos(gun.aim) * 10, by = gun.hy - 25 + Math.sin(w.idle * 3) * 1.5;
          w.x += (bx - w.x) * Math.min(1, dt * 12);
          w.y += (by - w.y) * Math.min(1, dt * 12);
          if (w.idle < 1.6) return false;
          this.twins.delete(gun);
          for (let i = 0; i < 5; i++) run.fx.spawn(PK.Mote, w.x + rand(-6, 6), w.y + rand(-3, 3), rand(-20, 20), rand(-30, 0), 0.5, 0xa090ff, { c2: 0xffffff, drag: 3 });
          return true;
        },
        (g) => {
          const fy = Math.cos(w.a) >= 0 ? 1 : -1, blink = w.idle > 1.2 && Math.floor(w.idle * 24) % 2;
          g.glow(w.x, w.y, 17, 0xa090ff, 0.35);
          if (blink) return;
          w.pose.slide = Math.min(1, w.kick);
          drawGunOf(new Xf(g, w.x - Math.cos(w.a) * w.kick * 3, w.y - Math.sin(w.a) * w.kick * 3, w.a, fy), gun.def, w.pose, w.idle);
        },
      );
    }
    const near = this.next(gun.targetX, gun.targetY, 30), king = run.boss;
    // a boss is always worth a second gun
    const e = king && !king.dead && !king.untouchable() && Math.hypot(king.x - T.x, king.y - T.y) < 300 ? king : this.next(T.x, T.y, 260, near ? new Set([near]) : undefined) ?? near;
    if (!e) return;
    T.idle = 0;
    T.kick = 1;
    T.a = Math.atan2(e.y - e.z - T.y, e.x - T.x);
    const mx = T.x + Math.cos(T.a) * 14, my = T.y + Math.sin(T.a) * 14;
    if (!gun.puppet) run.damageEnemy(e, dmg, Math.cos(T.a) * 18, Math.sin(T.a) * 18, crit, 'gun');
    run.fx.tracer(mx, my, e.x, e.y - e.z, 0xb0a0ff, 1.6, 0.09);
    run.fx.flare(mx, my, 4, 0xd0c8ff, 0.05);
    run.fx.sparks(e.x, e.y - e.z, T.a + Math.PI, 0.9, 2, 120, 0xb0a0ff, 0xffffff, 0.16);
    sfx.cue('aw_twin', 0.7);
  }

  /** the flare called something in: its shadow crosses the floor and leaves a row of bombs */
  private airstrike(gun: GunCtl, x: number, y: number) {
    const run = this.run, puppet = gun.puppet, dmg = gun.dmg() * 0.62;
    const right = Math.cos(gun.aim) >= 0 ? 1 : -1, a = (right > 0 ? 0 : Math.PI) - right * 0.3, ca = Math.cos(a), sa = Math.sin(a);
    const N = 5, gap = 25, PASS = 0.8;
    this.scene(0.62, true, (g, k) => {
      for (let i = 0; i < N; i++) {
        const o = (i - (N - 1) / 2) * gap, bx = x + ca * o, by = y + sa * o, on = Math.floor(k * 14) % 2 ? 0xff5a3a : 0xffb08a;
        g.rectBlend(bx - 5, by - 0.5, 11, 1, on, 0.8);
        g.rectBlend(bx - 0.5, by - 5, 1, 11, on, 0.8);
      }
    });
    this.scene(PASS, true, (g, k) => {
      // a flat shadow: nose, swept wings, tail
      const o = (k - 0.42) * 620, X = new Xf(g, x + ca * o, y + sa * o, a), tri = (u0: number, v0: number, u1: number, v1: number, u2: number, v2: number) => {
        const p = X.pt(u0, v0), q = X.pt(u1, v1), r = X.pt(u2, v2);
        g.tri(p[0], p[1], q[0], q[1], r[0], r[1], 0x000000, 0.5, true);
      };
      tri(40, 0, 10, -7, 10, 7);
      tri(10, -7, 10, 7, -32, 0);
      tri(12, -7, -14, -40, -10, -5);
      tri(12, 7, -14, 40, -10, 5);
      tri(-22, 0, -36, -15, -32, 0);
      tri(-22, 0, -36, 15, -32, 0);
      // the engines light its edges, or a shadow on a dark floor is nothing
      for (const s of [1, -1]) {
        const w = X.pt(-14, s * 40), r = X.pt(12, s * 7), n = X.pt(40, 0), h = X.pt(-9, s * 14);
        g.line(r[0], r[1], w[0], w[1], 0xff7038, 0.5);
        g.line(n[0], n[1], r[0], r[1], 0xff7038, 0.4);
        g.glow(h[0], h[1], 11, 0xff7038, 0.5);
        g.rect(w[0] - 1, w[1] - 1, 2, 2, Math.floor(k * 20) % 2 ? 0xffe08a : 0xff3a2a);
      }
    });
    sfx.cue('aw_plane');
    for (let i = 0; i < N; i++) {
      const o = (i - (N - 1) / 2) * gap, bx = x + ca * o, by = y + sa * o, at = 0.26 + i * 0.065, fall = 0.2;
      this.after(at, () =>
        this.scene(fall, false, (g, k) => {
          const h = (1 - k * k) * 90, px = bx - ca * h * 0.4, py = by - h;
          g.ellipse(bx, by, 2 + k * 6, 1 + k * 2.6, 0x000000, 0.45, true);
          const q = Math.PI / 2 - right * 0.35 * (1 - k);
          g.quad(px, py, q, -5, -2.5, 10, 5, 0x301010);
          g.quad(px, py, q, -4, -1.5, 8, 3, 0xa82a1a);
          g.quad(px, py, q, 2, -1.5, 2, 3, 0xffe08a);
          g.quad(px, py, q, -7, -3, 2.4, 6, 0xff7038);
        }),
      );
      this.after(at + fall, () => {
        const fx = run.fx;
        this.area(bx, by, 24, dmg, 'gun', 110, false, puppet);
        fx.fireball(bx, by, 17, Fuel.Fire, 0.65);
        fx.ring(bx, by, 3, 26, 0.24, 0xffa050, 2.4);
        fx.shards(bx, by, 4, 0x6a4a3a, 0x2a1c18, 1);
        fx.light(bx, by, 60, 0xff8a3a, 0.9, 0.18);
        if (!puppet) run.shake(2.6);
        sfx.cue('aw_bomb', 0.9, rand(0.9, 1.1));
      });
    }
  }

  // ====================================================================
  // blades
  // ====================================================================
  cut(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean): void {
    const r = sw.def.awake!.ramp;
    switch (sw.def.id) {
      case 's_dagger': return this.daggers(sw, a, dmg * 0.5, r);
      case 's_longsword': return this.skySword(sw, px, py, a, dmg * (fin ? 1.7 : 0.75), fin, r);
      case 's_saber': return this.charge(sw, px, py, a, dmg * 0.95, r);
      case 's_cleaver': return this.chop(sw, px, py, a, dmg * 1.25, r);
      case 's_tanto': return this.shades(sw, px, py, a, dmg * 0.75);
      case 's_gladius': return this.wall(sw, a, dmg * 0.7, r);
      case 's_rapier': return this.rose(sw, px, py, a, dmg * 0.55, r);
      case 's_katar': return this.claws(sw, px, py, a, side, dmg * 1.05, r);
      case 's_spear': return this.javelin(sw, px, py, a, dmg * 0.7, r);
      case 's_axe': return this.boomerang(sw, px, py, a, side, dmg * 0.7, r);
    }
    super.cut(sw, px, py, a, side, dmg, fin);
  }

  /** four daggers rise behind the back and leave one by one */
  private daggers(sw: SwordCtl, aim: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, taken = new Set<Enemy>();
    for (let i = 0; i < 4; i++) {
      const b = aim + Math.PI + (i - 1.5) * 0.62, go = 0.12 + i * 0.055;
      let x = sw.hx0, y = sw.hy0, a = aim, flying = false, to: Enemy | undefined, seenAt = 0;
      this.actor(
        (dt, t) => {
          if (!flying) {
            const k = ease.outBack(Math.min(1, t / 0.1)), R = 21 * k;
            x = sw.hx0 + Math.cos(b) * R;
            y = sw.hy0 + Math.sin(b) * R;
            to = this.next(sw.hx0, sw.hy0, 170, taken) ?? this.next(sw.hx0, sw.hy0, 170);
            a = to ? Math.atan2(to.y - y, to.x - x) : aim;
            if (t < go) return;
            flying = true;
            seenAt = t;
            if (to) taken.add(to);
            sfx.cue('aw_dagger', 0.75, 1 + i * 0.08);
          }
          if (to && !to.dead) a += clamp(angDiff(a, Math.atan2(to.y - y, to.x - x)), -7 * dt, 7 * dt);
          x += Math.cos(a) * 520 * dt;
          y += Math.sin(a) * 520 * dt;
          for (const e of run.enemies) {
            if (e.dead || e.untouchable() || Math.hypot(e.x - x, e.y - y) > e.r + 4) continue;
            if (!puppet) run.damageEnemy(e, dmg, Math.cos(a) * 45, Math.sin(a) * 45, false, 'shot');
            run.fx.sparks(x, y, a + Math.PI, 0.7, 4, 150, l, 0xffffff, 0.18);
            return true;
          }
          return t - seenAt > 0.55;
        },
        (g) => {
          const X = new Xf(g, x, y, a);
          if (flying) g.beam(x - Math.cos(a) * 24, y - Math.sin(a) * 24, x, y, 2, l, 0.5);
          X.q(-6, -1, 4, 2, d);
          X.q(-2.4, -2.6, 1.4, 5.2, m);
          X.tri(-1, -1.7, -1, 1.7, 8, 0, l);
          X.tri(-1, -1.7, -1, 0, 8, 0, s);
          g.glow(x, y, 11, 0x7af0d0, 0.35);
        },
      );
    }
  }

  /** a sword falls out of the sky and stands where it struck */
  private skySword(sw: SwordCtl, px: number, py: number, a: number, dmg: number, fin: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, e = this.next(px + Math.cos(a) * 40, py + Math.sin(a) * 40, fin ? 95 : 60);
    const x = e?.x ?? px + Math.cos(a) * 52, y = e ? e.y + 2 : py + Math.sin(a) * 52, z = fin ? 1 : 0.52, FALL = fin ? 0.16 : 0.11, STAND = fin ? 0.5 : 0.24;
    const H = 86 * z, W = 11 * z, R = fin ? 38 : 19;
    this.scene(FALL + STAND, true, (g, _k, t) => {
      // the mark it falls on, then the crack it leaves
      const f = t < FALL ? t / FALL : 1 - (t - FALL) / STAND;
      g.ellipse(x, y, R * (t < FALL ? 1.2 - f * 0.4 : 0.8), R * 0.42 * (t < FALL ? 1.2 - f * 0.4 : 0.8), t < FALL ? 0x6a8aff : 0x0a0c20, 0.4 * f, true);
    });
    this.scene(FALL + STAND, false, (g, _k, t) => {
      const down = t < FALL ? 1 - ease.inCubic(t / FALL) : 0, gone = clamp((t - FALL - STAND * 0.55) / (STAND * 0.45), 0, 1);
      const tip = y + 3 * z - down * 210, top = tip - H, w = W * (1 - gone);
      if (t < FALL) g.beam(x, top - 90, x, tip, W * 0.7, l, 0.3);
      if (w < 0.8) return;
      const guard = top + H * 0.24;
      g.tri(x - w / 2, tip - W, x + w / 2, tip - W, x, tip, l);
      g.rect(x - w / 2, guard, w, tip - W - guard, m);
      g.rect(x - w / 2, guard, w / 2, tip - W - guard, l);
      g.rect(x - w * 0.12, guard + 2, Math.max(1, w * 0.24), (tip - W - guard) * 0.8, s);
      g.rect(x - w * 1.6, guard - 2 * z, w * 3.2, 5 * z, 0xc8942c); // guard
      g.rect(x - w * 1.6, guard - 2 * z, w * 3.2, 2 * z, 0xffe08a);
      g.rect(x - w * 0.2, top + 3 * z, Math.max(1, w * 0.4), guard - top - 3 * z, d);
      g.disc(x, top + 2 * z, 3.4 * z * (1 - gone), 0xffd86a);
      g.glowLine(x, top, x, tip, 14 * z + 4, 0x9ab4ff, 0.4 * (1 - gone));
    });
    this.after(FALL, () => {
      const fx = run.fx;
      this.area(x, y, R, dmg, 'shot', fin ? 200 : 70, fin, puppet);
      fx.ring(x, y, 4, R + 8, 0.26, l, fin ? 3 : 1.6, 0.5);
      fx.shards(x, y, fin ? 8 : 3, 0x5a5470, 0x2a2638, fin ? 1.2 : 0.7);
      fx.dust(x, y, fin ? 7 : 3);
      fx.light(x, y - 10, fin ? 100 : 46, 0x9ab4ff, fin ? 1 : 0.6, 0.18);
      if (!puppet) {
        run.shake(fin ? 6 : 1.6);
        if (fin) run.hitstop(0.05);
      }
      sfx.cue(fin ? 'aw_sky_big' : 'aw_sky');
    });
  }

  /** three spearheads abreast, at a gallop */
  private charge(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>(), ca = Math.cos(a), sa = Math.sin(a);
    sfx.cue('aw_charge');
    for (const o of [0, 1, -1]) {
      let u = o ? 10 : 20;
      const LIFE = 0.42, ox = px - sa * o * 19, oy = py + ca * o * 19;
      this.actor(
        (dt, t) => {
          u += (460 - t * 500) * dt;
          const x = ox + ca * u, y = oy + sa * u;
          if (Math.random() < 0.3) run.fx.dust(x - ca * 8, y - sa * 8 + 4, 1);
          if (!puppet)
            for (const e of run.enemies) {
              if (e.dead || e.untouchable() || met.has(e) || Math.hypot(e.x - x, e.y - y) > e.r + 11) continue;
              met.add(e);
              run.damageEnemy(e, dmg, ca * 260, sa * 260, false, 'shot'); // swept along, not aside
            }
          return t > LIFE;
        },
        (g, t) => {
          const f = Math.min(1, (LIFE - t) / 0.14), x = ox + ca * u, y = oy + sa * u, X = new Xf(g, x, y, a);
          for (let i = 0; i < 3; i++) {
            // each head drags two fainter copies of itself
            const b = -i * 11, w = f * (1 - i * 0.28);
            X.tri(b + 12, 0, b - 5, -9 * w, b, 0, i ? m : l, f * (1 - i * 0.3));
            X.tri(b + 12, 0, b - 5, 9 * w, b, 0, i ? d : m, f * (1 - i * 0.3));
          }
          X.tri(12, 0, 0, -3 * f, 2, 0, s, f);
          g.glow(x, y, 20, 0x5aa4ff, 0.45 * f);
        },
      );
    }
  }

  /** a line to cut along, then the cut */
  private chop(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, e = this.next(px + Math.cos(a) * 30, py + Math.sin(a) * 30, 62);
    let x = e?.x ?? px + Math.cos(a) * 40, y = e?.y ?? py + Math.sin(a) * 40;
    const L = (e?.r ?? 8) + 13, T = 0.13, tilt = -0.22;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    this.scene(T + 0.24, false, (g, _k, t) => {
      if (e && !e.dead && t < T) {
        x = e.x;
        y = e.y - e.z;
      }
      if (t < T) {
        const n = Math.ceil((t / T) * 9);
        for (let i = 0; i < n; i++) {
          const u = -L + (i * 2 * L) / 9;
          g.beam(x + ct * u, y + st * u, x + ct * (u + L / 9), y + st * (u + L / 9), 1.6, 0xff5a5a);
        }
      }
      // the big blade comes down flat on the line
      const k = clamp((t - T * 0.5) / (T * 0.5), 0, 1), f = t < T ? k : 1 - (t - T) / 0.24, h = (1 - ease.inCubic(k)) * 60;
      if (k > 0 && f > 0) {
        const X = new Xf(g, x + st * h, y - h, tilt), W = L * 1.7, H = 24;
        X.q(-W / 2, -H, W, H, d, f);
        X.q(-W / 2 + 1, -H + 1, W - 2, H - 2, m, f);
        X.q(-W / 2 + 1, -H + 1, W - 2, 5, l, f);
        X.q(-W / 2, -2, W, 2.4, s, f);
        X.q(W / 2 - 8, -H + 5, 4, 4, 0x14080c, f);
        X.q(W / 2, -H + 2, 15, 4, 0x3a1a14, f);
      }
      if (t >= T) {
        const q = (t - T) / 0.24, w = L * (1.2 + q * 0.6);
        g.beam(x - ct * w, y - st * w, x + ct * w, y + st * w, 3.4 * (1 - q), 0xffffff, 1 - q);
        g.glowLine(x - ct * w, y - st * w, x + ct * w, y + st * w, 10, 0xff4a52, 0.6 * (1 - q));
      }
    });
    this.after(T, () => {
      const fx = run.fx, met = new Set<Enemy>();
      if (!puppet && e && !e.dead) {
        met.add(e);
        if (!e.boss && e.hp < e.max * 0.25) {
          fx.pop(e.x, e.y - e.r - 10, '토막!', '#ff6a6a', 1.3, true);
          run.damageEnemy(e, e.hp + 1, 0, 90, true, 'shot');
          run.hitstop(0.04);
        } else run.damageEnemy(e, dmg * (e.boss && e.hp < e.max * 0.25 ? 1.5 : 1), 0, 90, true, 'shot');
      }
      this.area(x, y, L * 0.8, dmg * 0.6, 'shot', 90, false, puppet, met);
      fx.sparks(x, y, 0, Math.PI, 10, 200, 0xff6a6a, 0xffffff, 0.24);
      fx.shards(x, y + 4, 4, 0xd85a5a, 0x5a1a22, 0.9);
      fx.light(x, y, 60, 0xff4a52, 0.8, 0.14);
      if (!puppet) run.shake(3.4);
      sfx.cue('aw_chop');
    });
  }

  /** two shadows step out from behind the foe and pass through it */
  private shades(sw: SwordCtl, px: number, py: number, a: number, dmg: number) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>();
    for (let i = 0; i < 2; i++) {
      const e = this.next(px + Math.cos(a) * 24, py + Math.sin(a) * 24, 110, met) ?? this.next(px, py, 130);
      if (!e) return;
      met.add(e);
      const b = Math.atan2(e.y - py, e.x - px) + (i ? -0.65 : 0.65), IN = 0.1 + i * 0.09, DASH = 0.09;
      const ca = Math.cos(b), sa = Math.sin(b);
      let cx = e.x, cy = e.y, hit = false;
      const R = e.r + 24;
      this.actor(
        (_dt, t) => {
          if (t < IN && !e.dead) {
            cx = e.x;
            cy = e.y - e.z;
          }
          if (!hit && t >= IN + DASH * 0.5) {
            hit = true;
            if (!puppet && !e.dead) run.damageEnemy(e, dmg, -ca * 40, -sa * 40, i === 1, 'shot');
            run.fx.sparks(cx, cy, b + Math.PI, 0.6, 6, 200, 0xc87aff, 0xffffff, 0.22);
            run.fx.light(cx, cy, 44, 0xb45aff, 0.7, 0.12);
            sfx.cue('aw_shade', 0.9, 1 + i * 0.14);
          }
          return t > IN + DASH + 0.22;
        },
        (g, t) => {
          const k = clamp((t - IN) / DASH, 0, 1), u = R * (1 - 2 * k), x = cx + ca * u, y = cy + sa * u, f = t < IN ? Math.min(1, t / 0.07) : t < IN + DASH ? 1 : 1 - (t - IN - DASH) / 0.22;
          if (k > 0) {
            // the cut it leaves: thin at both ends
            const L = R * Math.min(1, k * 1.2);
            g.tri(cx + ca * R, cy + sa * R, cx - sa * 2.6 * f, cy + ca * 2.6 * f, cx + sa * 2.6 * f, cy - ca * 2.6 * f, 0xe0a8ff, f);
            g.tri(cx + ca * R - ca * 2 * L, cy + sa * R - sa * 2 * L, cx - sa * 2.6 * f, cy + ca * 2.6 * f, cx + sa * 2.6 * f, cy - ca * 2.6 * f, 0xffffff, f);
            g.glowLine(cx + ca * R, cy + sa * R, cx - ca * R, cy - sa * R, 8, 0xb45aff, 0.5 * f);
          }
          // a cube with nothing inside it, and a short blade
          const h = 5.5 * f;
          g.rect(x - h - 1, y - h - 1, h * 2 + 2, h * 2 + 2, 0xa85ae0, f);
          g.rect(x - h, y - h, h * 2, h * 2, 0x120818, f);
          g.tri(x - ca * 5 - sa * 2, y - sa * 5 + ca * 2, x - ca * 5 + sa * 2, y - sa * 5 - ca * 2, x - ca * 15, y - sa * 15, 0xf0dcff, f);
          g.glow(x, y, 16, 0x8a3ad0, 0.4 * f);
        },
      );
    }
  }

  /** five shields, shoulder to shoulder: they shove, and nothing gets past them */
  private wall(sw: SwordCtl, a: number, dmg: number, [d, , l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>(), LIFE = 0.62, R = 35;
    let struck = 0;
    sfx.cue('aw_wall');
    this.actor(
      (dt, t) => {
        struck = Math.max(0, struck - dt * 5);
        if (t < 0.12) for (let i = -2; i <= 2; i++) this.area(sw.hx0 + Math.cos(a + i * 0.4) * R, sw.hy0 + Math.sin(a + i * 0.4) * R, 10, dmg, 'shot', 260, false, puppet, met);
        if (!puppet && t < LIFE - 0.08)
          for (const q of run.shots) {
            if (q.friendly || q.lob) continue;
            const dx = q.x - sw.hx0, dy = q.y - sw.hy0, D = Math.hypot(dx, dy);
            if (D > R + 9 || D < R - 14 || Math.abs(angDiff(a, Math.atan2(dy, dx))) > 1.05) continue;
            run.reflect(q, false);
            struck = 1;
            sfx.cue('aw_wall_block');
          }
        return t > LIFE;
      },
      (g, t) => {
        for (let i = -2; i <= 2; i++) {
          const k = clamp((t - Math.abs(i) * 0.02) / 0.08, 0, 1), f = t > LIFE - 0.12 ? (LIFE - t) / 0.12 : 1;
          if (k <= 0) continue;
          const b = a + i * 0.4, rr = R * (0.6 + 0.4 * ease.outBack(k)), X = new Xf(g, sw.hx0 + Math.cos(b) * rr, sw.hy0 + Math.sin(b) * rr, b), H = 7.4 * f;
          X.q(-3, -H, 6, H * 2, d);
          X.q(-2, -H + 1, 4, H * 2 - 2, mix(0xc8321e, 0xffffff, struck * 0.8));
          X.q(1, -H + 1, 1, H * 2 - 2, l); // rim toward the foe
          X.q(-2, -H + 1, 4, 1, l);
          X.q(-2, H - 2, 4, 1, l);
          X.q(0, -2, 3.4, 4, l);
          X.q(1.4, -1, 2, 2, s);
          g.glow(X.x, X.y, 13, 0xffb84a, 0.2 + struck * 0.4);
        }
      },
    );
  }

  /** a rose opens on the point of the thrust; its petals are what cuts */
  private rose(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, e = this.next(px + Math.cos(a) * 34, py + Math.sin(a) * 34, 34);
    const x = e?.x ?? px + Math.cos(a) * 46, y = e?.y ?? py + Math.sin(a) * 46, LIFE = 0.78, a0 = rand(0, TAU);
    let tick = 0;
    sfx.cue('aw_rose');
    this.actor(
      (_dt, t) => {
        if (tick < 4 && t > 0.06 + tick * 0.14) {
          tick++;
          this.area(x, y, 25, dmg, 'shot', tick < 4 ? 14 : 90, tick === 4, puppet);
          for (let i = 0; i < 3; i++) run.fx.spawn(PK.Mote, x + rand(-14, 14), y + rand(-14, 14), rand(-50, 50), rand(-50, 20), rand(0.3, 0.6), 0xff7aa4, { c2: 0xffeaf2, drag: 3 });
        }
        return t > LIFE;
      },
      (g, t) => {
        const open = ease.outBack(Math.min(1, t / 0.18)), f = t > LIFE - 0.2 ? (LIFE - t) / 0.2 : 1, rot = a0 + t * 1.6;
        // petals on the wind, each one a small flat leaf
        for (let i = 0; i < 10; i++) {
          const b = rot * 2.4 + (i * TAU) / 10 + t * 5, r = (10 + ((i * 7) % 5) * 3.6) * open + t * 8, qx = x + Math.cos(b) * r, qy = y + Math.sin(b) * r;
          g.tri(qx + Math.cos(b + 1.9) * 4.4 * f, qy + Math.sin(b + 1.9) * 4.4 * f, qx + Math.cos(b) * 2 * f, qy + Math.sin(b) * 2 * f, qx - Math.cos(b + 1.9) * 3 * f, qy - Math.sin(b + 1.9) * 3 * f, i % 3 ? l : s, f);
        }
        for (let ring = 2; ring >= 0; ring--) {
          const n = 5, r = [0, 3.6, 7][ring] * open * f, pr = [3, 3.4, 4.2][ring] * f;
          for (let i = 0; i < (ring ? n : 1); i++) {
            const b = rot * (ring % 2 ? 1 : -1) + (i * TAU) / n + ring * 0.6;
            g.disc(x + Math.cos(b) * r, y + Math.sin(b) * r, pr + 0.7, ring === 2 ? d : m);
            g.disc(x + Math.cos(b) * r, y + Math.sin(b) * r, pr - 0.3, ring === 2 ? m : ring ? 0xe83a70 : l);
          }
        }
        g.disc(x, y, 1.3 * f, s);
        g.glow(x, y, 30, 0xff5a90, 0.4 * f);
      },
    );
  }

  /** something enormous rakes the air in front */
  private claws(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, lean = side * 0.35, b = a + (Math.PI / 2 + lean) * side, cb = Math.cos(b), sb = Math.sin(b), LEN = 33;
    // the middle claw reaches for whoever is nearest
    const e0 = this.next(px + Math.cos(a) * 40, py + Math.sin(a) * 40, 34), mid = e0 ? clamp(Math.hypot(e0.x - px, e0.y - py), 36, 70) : 42;
    sfx.cue('aw_claw');
    for (let i = 0; i < 3; i++) {
      const u = mid + (i - 1) * 13, cx = px + Math.cos(a) * u, cy = py + Math.sin(a) * u, L = LEN - Math.abs(i - 1) * 5;
      this.after(0.03 + i * 0.03, () => {
        this.scene(0.3, false, (g, k) => {
          const grow = ease.outCubic(Math.min(1, k * 4)), f = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65, w = 4.6 * f;
          const x0 = cx - cb * L, y0 = cy - sb * L, x1 = x0 + cb * 2 * L * grow, y1 = y0 + sb * 2 * L * grow;
          // bowed a little, like a real swipe
          const mx = (x0 + x1) / 2 + Math.cos(a) * 5, my = (y0 + y1) / 2 + Math.sin(a) * 5, nx = -sb, ny = cb;
          for (const [ww, c] of [[w + 1.4, d], [w, m], [w * 0.62, l], [w * 0.26, s]] as const) {
            g.tri(x0, y0, mx + nx * ww, my + ny * ww, mx - nx * ww, my - ny * ww, c, f);
            g.tri(x1, y1, mx + nx * ww, my + ny * ww, mx - nx * ww, my - ny * ww, c, f);
          }
          g.glowLine(x0, y0, x1, y1, 8, 0xff9a2a, 0.35 * f);
        });
        if (!puppet)
          for (const e of run.enemies) {
            if (e.dead || e.untouchable() || segDist(e.x, e.y, cx - cb * L, cy - sb * L, cx + cb * L, cy + sb * L) > e.r + 5) continue;
            run.damageEnemy(e, dmg, cb * 60, sb * 60, i === 2, 'shot');
          }
        run.fx.sparks(cx + cb * L, cy + sb * L, b, 0.5, 4, 180, l, 0xffffff, 0.2);
        if (!puppet) run.shake(1.2);
      });
    }
    run.fx.light(px + Math.cos(a) * 42, py + Math.sin(a) * 42, 60, 0xff9a2a, 0.6, 0.16);
  }

  /** a spear of light: out through the whole line, and back through it into the hand */
  private javelin(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>();
    let x = px + Math.cos(a) * 30, y = py + Math.sin(a) * 30, back = false, face = a;
    sfx.cue('aw_javelin');
    this.actor(
      (dt, t) => {
        if (!back && t > 0.34) {
          back = true;
          met.clear();
          sfx.cue('aw_javelin', 0.6, 1.3);
        }
        const v = back ? Math.min(900, 200 + (t - 0.34) * 3200) : 760 * (1 - Math.max(0, t - 0.2) * 5);
        if (back) face = Math.atan2(sw.hy0 - y, sw.hx0 - x);
        x += Math.cos(face) * v * dt;
        y += Math.sin(face) * v * dt;
        if (this.area(x, y, 9, dmg, 'shot', 0, false, puppet, met)) run.fx.sparks(x, y, face, 0.5, 6, 220, l, 0xffffff, 0.22);
        if (Math.random() < 0.5) run.fx.spawn(PK.Mote, x - Math.cos(face) * rand(0, 26), y - Math.sin(face) * rand(0, 26), rand(-16, 16), rand(-16, 16), rand(0.2, 0.45), l, { c2: m, drag: 3 });
        return t > 1.2 || (back && Math.hypot(sw.hx0 - x, sw.hy0 - y) < 14);
      },
      (g) => {
        // it comes home butt first
        const X = new Xf(g, x, y, back ? face + Math.PI : face);
        g.glowLine(x - Math.cos(face) * 44, y - Math.sin(face) * 44, x, y, 12, 0x6aff8a, 0.45);
        X.q(-36, -1.2, 34, 2.4, d);
        X.q(-36, -0.7, 34, 1.4, l);
        X.tri(-4, -2, 3, -2, -9, -8, m);
        X.tri(-4, 2, 3, 2, -9, 8, m);
        X.tri(-3, -3.4, -3, 3.4, 13, 0, l);
        X.tri(-3, -3.4, -3, 0, 13, 0, s);
      },
    );
  }

  /** the axe's ghost swings wide and comes back to the hand */
  private boomerang(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>(), T = 0.72, ca = Math.cos(a), sa = Math.sin(a);
    let x = px, y = py, turned = false;
    const tail: [number, number][] = [];
    sfx.cue('aw_axe');
    this.actor(
      (_dt, t) => {
        const u = t / T, out = Math.sin(u * Math.PI) * 122, w = Math.sin(u * TAU) * 34 * side;
        // the far half of the loop leans home, wherever home has gone
        const hx = px + (sw.hx0 - px) * u, hy = py + (sw.hy0 - py) * u;
        x = hx + ca * (out + 12) - sa * w;
        y = hy + sa * (out + 12) + ca * w;
        tail.push([x, y]);
        if (tail.length > 14) tail.shift();
        if (!turned && u > 0.5) {
          turned = true;
          met.clear();
        }
        if (this.area(x, y, 13, dmg, 'shot', 70, false, puppet, met)) {
          run.fx.sparks(x, y, rand(0, TAU), 1.2, 5, 170, l, 0xffffff, 0.2);
          sfx.cue('aw_axe_bite', 0.8);
        }
        if (u >= 1) {
          run.fx.ring(x, y, 2, 13, 0.16, l, 1.6);
          return true;
        }
      },
      (g, t) => {
        for (let i = 1; i < tail.length; i++) g.beam(tail[i - 1][0], tail[i - 1][1], tail[i][0], tail[i][1], (i / tail.length) * 7, 0x8ad0f0, 0.22 * (i / tail.length));
        const X = new Xf(g, x, y, t * 27 * side, side);
        X.q(-12, -1.3, 22, 2.6, d);
        X.q(-12, -0.8, 22, 1.6, 0x8a5a34);
        for (const v of [-1, 1]) {
          X.tri(3, 0, 11, 0, 1.5, v * 10, m);
          X.tri(11, 0, 1.5, v * 10, 14, v * 9, l);
          X.tri(1.5, v * 10, 14, v * 9, 8, v * 11.6, s);
        }
        X.disc(7, 0, 2, s);
        g.arc(x, y, 14, 1.4, t * 27 * side - 1.4, t * 27 * side, 0xe8fbff, 0.6);
        g.glow(x, y, 22, 0x8ad0f0, 0.4);
      },
    );
  }
}
