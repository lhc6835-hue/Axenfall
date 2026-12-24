// The awakened powers of the Christmas event's two weapons.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { RelicAwakening } from './awakenRelic';
import type { Enemy } from './enemies';
import { PK } from './fx';
import type { GunCtl, SwordCtl } from './weapons';
import { LAMPS, PLAIN, WRAPS } from './yuleArms';
import { drawGift, star4 } from './yuleArt';

interface Dial { x: number; y: number; n: number; shown: number; idle: number; toll: number }

/** a sled of light and the team that draws it, seen from the side; `s` = 1 or -1, the way it goes */
export function drawSled(g: Gfx, x: number, y: number, s: number, t: number, f = 1, team = 3) {
  const q = (u: number, v: number, w: number, h: number, c: number, o = f) => g.rect(Math.round(x + (s > 0 ? u : -u - w)), Math.round(y + v), Math.round(w), Math.round(h), c, o);
  // runners, turned up at the front in steps
  q(-17, 8, 32, 2, 0xffd04a);
  q(15, 6, 2, 3, 0xffd04a);
  q(17, 3, 2, 4, 0xffe49a);
  q(-11, 5, 2, 3, 0xe0a030);
  q(7, 5, 2, 3, 0xe0a030);
  // the box, high at the back
  q(-16, -4, 26, 9, 0x5a0c18);
  q(-15, -3, 24, 7, 0xc8283c);
  q(-15, -3, 24, 1, 0xff6a6a);
  q(-18, -10, 6, 13, 0x5a0c18);
  q(-17, -9, 4, 11, 0xc8283c);
  q(-18, -11, 7, 2, 0xffe49a);
  q(-15, 2, 24, 1, 0xffd04a);
  // the load
  for (let i = 0; i < 3; i++) drawGift(g, x + s * (-8 + i * 7), y - 7 - (i === 1 ? 4 : 0), 4, (i - 1) * 0.2, WRAPS[i][0], WRAPS[i][1], PLAIN);
  // the team: running lights shaped like darts, one behind the other
  for (let i = 0; i < team; i++) {
    const u = 32 + i * 17, bob = Math.round(Math.sin(t * 16 + i * 1.7) * 2.4);
    q(u - 14, 2 + bob * 0.5, 13, 1, 0xffd04a, 0.7 * f);
    q(u, -2 + bob, 11, 5, 0xffe9b8);
    q(u + 9, -6 + bob, 4, 5, 0xffffff);
    q(u + 9, -10 + bob, 1, 4, 0xffd890);
    q(u + 12, -9 + bob, 1, 3, 0xffd890);
    const leg = Math.sin(t * 22 + i * 1.7) * 3;
    q(u + 1 - leg, 3 + bob, 1, 5, 0xffd890);
    q(u + 9 + leg, 3 + bob, 1, 5, 0xffd890);
    if (i === team - 1) {
      q(u + 13, -4 + bob, 2, 2, 0xff4a3a);
      g.glow(x + s * (u + 14), y - 3 + bob, 16, 0xff5a4a, 0.6 * f);
    }
  }
  g.glow(x, y, 46, 0xffd070, 0.35 * f);
}

export class YuleAwakening extends RelicAwakening {
  private loads = new WeakMap<GunCtl, number>();
  private dials = new Map<SwordCtl, Dial>();

  burst(gun: GunCtl, x: number, y: number) {
    if (gun.def.id !== 'g_xmas') return super.burst(gun, x, y);
    const n = (this.loads.get(gun) ?? 0) + 1;
    this.loads.set(gun, n);
    if (n % 5 === 0) this.sleigh(x, y, gun.dmg() * 1.7, gun.puppet);
  }

  /** across the screen over the spot, letting presents fall on whoever is under it */
  private sleigh(x: number, y: number, dmg: number, puppet: boolean) {
    const run = this.run, s = Math.cos(run.player.x < x ? 0 : Math.PI) > 0 ? 1 : -1, W = run.g.w / 2 + 90, T = 1.15, up = 46;
    const x0 = run.camX - s * W, x1 = run.camX + s * W, at = (t: number) => x0 + (x1 - x0) * (t / T), h = (t: number) => y - up - Math.sin((t / T) * Math.PI) * 16;
    let next = 0.2, i = 0;
    sfx.cue('aw_sleigh');
    this.actor(
      (_dt, t) => {
        const X = at(t), Y = h(t);
        for (let j = 0; j < 2; j++) run.fx.spawn(PK.Star, X - s * rand(10, 26), Y + rand(2, 12), -s * rand(20, 70), rand(10, 50), rand(0.4, 0.9), LAMPS[Math.floor(rand(0, 5))], { s: rand(1.2, 2.4), drag: 1.5 });
        if (t >= next && t < T - 0.12) {
          next += 0.085;
          // onto a foe below if there is one, else onto the snow
          let to: Enemy | undefined, bd = 60;
          for (const e of run.enemies) {
            const d = Math.abs(e.x - X) + Math.abs(e.y - y) * 0.45;
            if (!e.dead && !e.untouchable() && d < bd) {
              bd = d;
              to = e;
            }
          }
          this.drop(X, Y, to ? to.x + rand(-8, 8) : X + s * 14, to ? to.y : y + rand(-34, 34), dmg, i++, puppet);
        }
        return t > T;
      },
      (g, t) => {
        const X = at(t), Y = h(t);
        // the road of light behind it
        for (let k = 0; k < 9; k++) {
          const a = Math.max(0, t - k * 0.035), b = Math.max(0, t - (k + 1) * 0.035);
          for (const [o, c] of [[7, 0xff5a4a], [9, 0xffd04a], [11, 0x6ae88a]] as const) g.beam(at(a) - s * 16, h(a) + o, at(b) - s * 16, h(b) + o, 2, c, 0.6 * (1 - k / 9));
        }
        drawSled(g, X, Y, s, t);
      },
    );
  }
  private drop(x0: number, y0: number, x: number, y: number, dmg: number, i: number, puppet: boolean) {
    const run = this.run, [paper, ribbon] = WRAPS[i % WRAPS.length], T = 0.3;
    this.scene(T, true, (g, k) => g.arc(x, y, 24 * (1.2 - k * 0.2), 1.5, 0, TAU, ribbon, 0.6 * k));
    this.scene(T, false, (g, k) => drawGift(g, x0 + (x - x0) * k, y0 + (y - y0) * k * k, 6, k * 5 * (i % 2 ? 1 : -1), paper, ribbon, PLAIN));
    this.after(T, () => {
      this.area(x, y, 27, dmg, 'shot', 110, false, puppet);
      sfx.cue('boom_gift', 0.6, rand(0.9, 1.2));
      this.scene(0.3, false, (g, k) => {
        const f = 1 - k, r = 27 * ease.outCubic(k);
        star4(g, x, y, 20 * f + 1, k < 0.35 ? 0xffffff : ribbon, { ...PLAIN, outline: paper }, i + k);
        g.arc(x, y, r, 3 * f + 0.5, 0, TAU, mix(paper, 0xffffff, 0.35), f);
      });
      for (let j = 0; j < 6; j++) run.fx.chunk(x, y, rand(-130, 130), rand(-150, -30), LAMPS[(i + j) % 5], 2, 2, rand(0.4, 0.8));
      run.fx.light(x, y, 60, ribbon, 0.8, 0.14);
      if (!puppet) run.shake(2.5);
    });
  }

  // ---------------- midnight ----------------
  cut(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean) {
    if (sw.def.id !== 's_xmas') return super.cut(sw, px, py, a, side, dmg, fin);
    let d = this.dials.get(sw);
    if (!d) {
      d = { x: px, y: py, n: 0, shown: 0, idle: 0, toll: 0 };
      this.dials.set(sw, d);
      this.dial(sw, d);
    }
    if (d.toll > 0) return;
    d.idle = 0;
    d.n = Math.min(12, d.n + 2);
    if (sw.puppet) {
      d.x = px;
      d.y = py;
    }
    sfx.cue('aw_hour', 0.7, 0.8 + d.n * 0.05);
    if (d.n === 12) {
      d.toll = 0.001;
      const D = d;
      this.after(0.16, () => this.midnight(D.x, D.y, dmg * 5.4, sw.puppet));
    }
  }
  /** the clock face on the ground round the wielder */
  private dial(sw: SwordCtl, d: Dial) {
    const run = this.run, R = 44;
    const paint = (g: Gfx, t: number) => {
      const f = clamp((4 - d.idle) / 0.6, 0, 1) * (d.toll > 0 ? 1 - clamp((d.toll - 0.7) / 0.3, 0, 1) : 1) * Math.min(1, t / 0.2);
      if (f <= 0) return;
      const hot = d.toll > 0;
      g.arc(d.x, d.y, R, 1.6, 0, TAU, hot ? 0xfff0b0 : 0xb8862a, 0.75 * f);
      g.arc(d.x, d.y, R - 12, 1, 0, TAU, 0x8a5a2a, 0.5 * f);
      for (let i = 0; i < 12; i++) {
        const b = -TAU / 4 + ((i + 1) * TAU) / 12, on = i < d.shown, big = i % 3 === 2;
        const x = d.x + Math.cos(b) * (R - 6), y = d.y + Math.sin(b) * (R - 6);
        g.quad(x, y, b, -3, big ? -1.6 : -1, 6, big ? 3.2 : 2, on ? (hot ? 0xffffff : 0xffd86a) : 0x5a4a3a, (on ? 1 : 0.7) * f);
        if (on) g.glow(x, y, 10, 0xffc04a, 0.4 * f);
      }
      // the long hand runs, the short one follows the hour
      const h = -TAU / 4 + (d.shown * TAU) / 12, m = -TAU / 4 + d.shown * TAU;
      for (const [b, L, w, c] of [[h, 20, 3, 0xe04a4a], [m, 31, 1.8, 0xfff0d0]] as const) g.beam(d.x, d.y, d.x + Math.cos(b) * L, d.y + Math.sin(b) * L, w, c, 0.9 * f);
      star4(g, d.x, d.y, 4, 0xffd04a, { ...PLAIN, outline: 0x8a5a1a });
    };
    this.actor(
      (dt) => {
        d.idle += dt;
        d.shown = Math.min(d.n, d.shown + dt * 13);
        if (!sw.puppet) {
          d.x = run.player.x;
          d.y = run.player.y;
        }
        if (d.toll > 0) d.toll += dt;
        if (d.idle < 4 && d.toll < 1) return;
        this.dials.delete(sw);
        return true;
      },
      () => {},
    );
    this.under.push({ d, t: 0, paint });
  }
  /** faces are drawn beneath everybody's feet */
  private under: { d: Dial; t: number; paint: (g: Gfx, t: number) => void }[] = [];
  update(dt: number) {
    super.update(dt);
    if (!this.under.length) return;
    const live = new Set(this.dials.values());
    for (const u of this.under) u.t += dt;
    this.under = this.under.filter((u) => live.has(u.d));
  }
  drawFloor(g: Gfx) {
    super.drawFloor(g);
    for (const u of this.under) u.paint(g, u.t);
  }

  /** twelve: three rings go out, and whoever they pass stands still */
  private midnight(x: number, y: number, dmg: number, puppet: boolean) {
    const run = this.run, R = 128;
    sfx.cue('aw_midnight');
    run.fx.light(x, y, 120, 0xffc870, 0.55, 0.25);
    if (!puppet) {
      run.shake(9);
      run.hitstop(0.07);
    }
    // both hands stand upright: one stroke of light through the twelve
    this.scene(0.4, false, (g, k) => {
      const f = 1 - k, w = 15 * f * f + 1;
      g.quad(x, y, 0, -w / 2 - 2, -150, w + 4, 150, 0xffa83a, 0.4 * f, 1, true);
      g.quad(x, y, 0, -w / 2, -150, w, 150, 0xffe49a, 0.7 * f, 1, true);
      g.quad(x, y, 0, -w / 4, -150, w / 2, 150, 0xffffff, 0.7 * f, 1, true);
      star4(g, x, y, 34 * f + 2, 0xffffff, { ...PLAIN, outline: 0xffc04a }, 0);
    });
    for (let i = 0; i < 3; i++)
      this.after(i * 0.13, () => {
        const met = new Set<Enemy>(), T = 0.42, c = [0xffffff, 0xffd86a, 0xff6a5a][i];
        this.actor(
          (_dt, t) => {
            const r = R * ease.outCubic(Math.min(1, t / T));
            if (!puppet)
              for (const e of run.enemies) {
                if (e.dead || met.has(e)) continue;
                const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
                if (d - e.r > r) continue;
                met.add(e);
                run.damageEnemy(e, dmg / 3, (dx / d) * 90, (dy / d) * 90, i === 0, 'shot', e.boss ? 0 : 1);
              }
            return t > T;
          },
          (g, t) => {
            const k = Math.min(1, t / T), r = R * ease.outCubic(k), f = 1 - k * k;
            g.arc(x, y, r, 5 * f + 0.6, 0, TAU, c, 0.9 * f);
            g.arc(x, y, r - 5, 2, 0, TAU, mix(c, 0xe08a2a, 0.5), 0.5 * f);
            for (let j = 0; j < 12; j++) {
              // the hours fly outward with it
              const b = (j * TAU) / 12;
              g.quad(x + Math.cos(b) * r, y + Math.sin(b) * r, b, -5 * f, -1.2, 10 * f, 2.4, c, f);
            }
          },
        );
      });
    for (let i = 0; i < 20; i++) {
      const b = rand(0, TAU), v = rand(60, 220);
      run.fx.spawn(PK.Star, x, y, Math.cos(b) * v, Math.sin(b) * v, rand(0.4, 0.9), i % 2 ? 0xffe49a : 0xffffff, { s: rand(1.5, 3), drag: 2.5 });
    }
  }
}
