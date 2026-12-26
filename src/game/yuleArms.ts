// The two limited weapons of the Christmas event: a gun that posts wrapped presents, and a blade that rings a carol.
// Their awakened powers (the sleigh, the clock at midnight) are in awakenYule.ts.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy } from './enemies';
import { PK } from './fx';
import { ArcadeArms } from './arcadeArms';
import type { GunCtl } from './weapons';
import { drawGift, star4 } from './yuleArt';

const INK = 0x0c0a14;
export const PLAIN = { flash: false, stun: false, outline: INK };
/** paper and ribbon */
export const WRAPS: [number, number][] = [[0xd8283c, 0xffd04a], [0x2f9a50, 0xfff4f0], [0x3a78d8, 0xffd04a], [0xf4ece4, 0xd8283c]];
export const LAMPS = [0xff5a4a, 0xffd04a, 0x6ae88a, 0x6ac8ff, 0xff9ad8];

/** a quaver: a square head, a stem, a flag */
export function note(g: Gfx, x: number, y: number, s: number, c: number, f = 1, two = false) {
  g.quad(x, y, -0.3, -2 * s, -1.4 * s, 4 * s, 2.8 * s, c, f);
  g.quad(x, y, 0, 1.1 * s, -8 * s, 1.2 * s, 8 * s, c, f);
  if (two) {
    g.quad(x + 6 * s, y, -0.3, -2 * s, -1.4 * s, 4 * s, 2.8 * s, c, f);
    g.quad(x + 6 * s, y, 0, 1.1 * s, -8 * s, 1.2 * s, 8 * s, c, f);
    g.quad(x, y, 0, 1.1 * s, -9 * s, 7.2 * s, 2 * s, c, f);
  } else g.quad(x + 1.1 * s, y - 8 * s, 0.7, 0, 0, 4 * s, 1.5 * s, c, f);
}

export class YuleArms extends ArcadeArms {
  private posted = 0;
  private bars = new WeakMap<object, number>();

  // ---------------- the gun ----------------
  /** a present flies off tumbling and opens on whoever it reaches */
  protected post(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, extra: number) {
    const run = this.run, puppet = gun.puppet, V = 430, [paper, ribbon] = WRAPS[this.posted++ % WRAPS.length];
    const P = { x, y, rot: rand(-0.4, 0.4) }, dx = Math.cos(a), dy = Math.sin(a);
    let trail = 0;
    this.actor(
      (dt, t) => {
        P.x += dx * V * dt;
        P.y += dy * V * dt;
        P.rot += dt * 11 * (dx < 0 ? -1 : 1);
        trail -= dt;
        if (trail <= 0) {
          trail = 0.022;
          run.fx.spawn(PK.Star, P.x - dx * 6 + rand(-2, 2), P.y - dy * 6 + rand(-2, 2), -dx * 40, -dy * 40, rand(0.18, 0.34), LAMPS[Math.floor(rand(0, 5))], { s: 1.6 });
        }
        let on = false;
        for (const e of run.enemies) if (!e.dead && Math.hypot(e.x - P.x, e.y - P.y) < e.r + 6) on = true;
        if (!on && t * V < gun.def.range) return;
        this.open(gun, P.x, P.y, dmg, crit, extra, paper, ribbon, puppet);
        return true;
      },
      (g) => {
        g.beam(P.x - dx * 20, P.y - dy * 20, P.x, P.y, 5, ribbon, 0.35);
        g.glow(P.x, P.y, 18, 0xffd8a0, 0.35);
        drawGift(g, P.x, P.y, 5, P.rot, paper, ribbon, PLAIN);
      },
    );
  }

  /** the paper tears four ways and the stars inside go looking for somebody */
  private open(gun: GunCtl, x: number, y: number, dmg: number, crit: boolean, extra: number, paper: number, ribbon: number, puppet: boolean) {
    const run = this.run, R = 30, first = new Set<Enemy>();
    this.area(x, y, R, dmg, 'shot', gun.def.knock, crit, puppet, first);
    sfx.cue('boom_gift');
    this.scene(0.34, false, (g, k) => {
      const o = ease.outCubic(k), f = 1 - k;
      // four walls of the box fall open, the ribbon lies crossed between them
      for (let i = 0; i < 4; i++) {
        const b = (i * TAU) / 4 + 0.2, w = 9 * (1 - k * 0.6), d = 5 + o * 17;
        g.quad(x + Math.cos(b) * d, y + Math.sin(b) * d, b + o * 1.4, -w / 2, -w / 2, w, w, INK, f);
        g.quad(x + Math.cos(b) * d, y + Math.sin(b) * d, b + o * 1.4, -w / 2 + 1, -w / 2 + 1, w - 2, w - 2, paper, f);
        g.quad(x + Math.cos(b) * d, y + Math.sin(b) * d, b + o * 1.4, -1, -w / 2 + 1, 2, w - 2, ribbon, f);
      }
      const s = (1 - ease.outCubic(k)) * 19;
      if (s > 2) star4(g, x, y, s, k < 0.3 ? 0xffffff : 0xffe49a, { ...PLAIN, outline: 0xffb040 }, 0.4 + o * 0.5);
      g.arc(x, y, R * o, 2.5 * f + 0.4, 0, TAU, mix(ribbon, 0xffffff, 0.4), f);
    });
    run.fx.light(x, y, 80, 0xffd890, 0.9, 0.16);
    for (let i = 0; i < 9; i++) {
      const b = rand(0, TAU), v = rand(50, 170);
      run.fx.chunk(x, y, Math.cos(b) * v, Math.sin(b) * v - 40, i % 2 ? paper : LAMPS[i % 5], 2, 3, rand(0.4, 0.8));
    }
    if (!puppet) {
      run.shake(3.5);
      run.hitstop(0.03);
    }
    const n = 5 + extra;
    for (let i = 0; i < n; i++) this.star(x, y, rand(-0.3, 0.3) + (i * TAU) / n, dmg * 0.34, LAMPS[i % 5], puppet);
    if (gun.def.awake) run.awake.burst(gun, x, y);
  }

  /** a coloured star: out of the box in an arc, then straight at a foe */
  protected star(x: number, y: number, a: number, dmg: number, c: number, puppet: boolean) {
    const run = this.run, S = { x, y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, spin: rand(0, 3) }, past: [number, number][] = [];
    let to: Enemy | undefined;
    this.actor(
      (dt, t) => {
        past.push([S.x, S.y]);
        if (past.length > 7) past.shift();
        S.spin += dt * 9;
        if (t < 0.13) {
          S.vx *= 1 - 3.4 * dt;
          S.vy *= 1 - 3.4 * dt;
        } else {
          if (!to || to.dead) {
            // each star picks one of the nearest few, not all of them the same foe
            const met = new Set<Enemy>();
            for (let i = 0; i < 3; i++) {
              const e = this.next(S.x, S.y, 150, met);
              if (!e) break;
              met.add(e);
            }
            to = [...met][Math.floor(rand(0, met.size))];
          }
          if (to) {
            const b = Math.atan2(to.y - S.y, to.x - S.x), h = Math.atan2(S.vy, S.vx), v = Math.min(430, Math.hypot(S.vx, S.vy) + 1100 * dt);
            const q = h + clamp(angDiff(h, b), -17 * dt, 17 * dt);
            S.vx = Math.cos(q) * v;
            S.vy = Math.sin(q) * v;
            if (Math.hypot(to.x - S.x, to.y - S.y) < to.r + 5) {
              if (!puppet) run.damageEnemy(to, dmg, S.vx * 0.12, S.vy * 0.12, false, 'shot');
              run.fx.sparks(S.x, S.y, q + Math.PI, 0.9, 4, 150, c, 0xffffff, 0.2);
              run.fx.light(S.x, S.y, 26, c, 0.6, 0.08);
              sfx.cue('land_arc', 0.8, rand(1.3, 1.7));
              return true;
            }
          }
        }
        S.x += S.vx * dt;
        S.y += S.vy * dt;
        return t > 1.1;
      },
      (g, t) => {
        const f = clamp((1.1 - t) / 0.2, 0, 1);
        for (let i = 1; i < past.length; i++) g.beam(past[i - 1][0], past[i - 1][1], past[i][0], past[i][1], (i / past.length) * 3, c, 0.5 * f);
        g.glow(S.x, S.y, 13, c, 0.5 * f);
        star4(g, S.x, S.y, 4.6 * f + 0.6, mix(c, 0xffffff, 0.45), { ...PLAIN, outline: c }, S.spin);
      },
    );
  }

  // ---------------- the blade ----------------
  /** a cut sends its note out as arcs of sound; the fourth is the bell */
  protected carol(px: number, py: number, a: number, dmg: number, c: number, puppet: boolean, who: object) {
    const run = this.run, n = this.bars.get(who) ?? 0, toll = n % 4 === 3, met = new Set<Enemy>();
    this.bars.set(who, n + 1);
    if (toll) {
      // the whole circle, struck once
      const R = 78, T = 0.4, m = dmg * 1.9;
      sfx.cue('carol_toll');
      this.actor(
        (_dt, t) => {
          this.area(px, py, R * ease.outCubic(Math.min(1, t / T)), m, 'shot', 240, true, puppet, met);
          return t > T + 0.1;
        },
        (g, t) => {
          const k = Math.min(1, t / T), f = 1 - clamp((t - T * 0.5) / (T * 0.5 + 0.1), 0, 1);
          for (let i = 0; i < 3; i++) {
            const r = R * ease.outCubic(k) - i * 9;
            if (r > 3) g.arc(px, py, r, (3 - i) * 1.2 * f + 0.5, 0, TAU, [0xffffff, 0xffd04a, 0xff5a4a][i], (0.95 - i * 0.25) * f);
          }
          // eight small bells of light ride the front
          for (let i = 0; i < 8; i++) {
            const b = (i * TAU) / 8 + 0.2 + k * 0.5, r = R * ease.outCubic(k);
            star4(g, px + Math.cos(b) * r, py + Math.sin(b) * r, 5 * f + 0.5, 0xffe49a, { ...PLAIN, outline: 0xe08a2a }, b);
          }
          g.glow(px, py, R, 0xffd070, 0.3 * f);
        },
      );
      run.fx.light(px, py, 120, 0xffd890, 0.6, 0.16);
      if (!puppet) {
        run.shake(5);
        run.hitstop(0.04);
      }
      return;
    }
    const R = 118, T = 0.34, W = 0.62, x = px + Math.cos(a) * 8, y = py + Math.sin(a) * 8;
    const cs = [0xffffff, c, 0xff6a5a];
    this.actor(
      (_dt, t) => {
        const r = 14 + (R - 14) * ease.outQuad(Math.min(1, t / T));
        if (t < T)
          for (const e of run.enemies) {
            if (e.dead || met.has(e)) continue;
            const d = Math.hypot(e.x - x, e.y - y);
            if (d - e.r > r || Math.abs(angDiff(a, Math.atan2(e.y - y, e.x - x))) > W + e.r / Math.max(d, 8)) continue;
            met.add(e);
            if (!puppet) run.damageEnemy(e, dmg, Math.cos(a) * 120, Math.sin(a) * 120, false, 'shot');
            run.fx.sparks(e.x, e.y, a, 0.8, 4, 150, c, 0xffffff, 0.18);
          }
        return t > T + 0.12;
      },
      (g, t) => {
        const f = 1 - clamp((t - T * 0.45) / (T * 0.55 + 0.12), 0, 1), r = 14 + (R - 14) * ease.outQuad(Math.min(1, t / T));
        // the arcs stand apart like the lines of a stave
        for (let i = 0; i < 3; i++) {
          const q = r - i * 11;
          if (q > 8) g.arc(x, y, q, (i ? 1.5 : 2.6) * f + 0.5, a - W * (1 - i * 0.08), a + W * (1 - i * 0.08), cs[i], (0.95 - i * 0.2) * f);
        }
        // and the notes sit on them
        for (let i = 0; i < 3; i++) {
          const b = a + (i - 1) * W * 0.72, q = r - 6 - i * 8;
          if (q > 14) note(g, x + Math.cos(b) * q, y + Math.sin(b) * q + 3, 1, [0xffe49a, 0xffffff, 0xffb0a0][(i + n) % 3], f, (i + n) % 3 === 0);
        }
      },
    );
  }
}
