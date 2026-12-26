// What World Arcade's two weapons can do once awakened: the bonus stage and the super.
import { TAU, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { CY, MG, VI, YL, count, glyph, pixels, sight } from './arcadeArms';
import { YuleAwakening } from './awakenYule';
import type { Enemy } from './enemies';
import type { GunCtl, SwordCtl } from './weapons';

const { cos, sin, hypot } = Math;
/** hits to a bonus stage, targets in it; finished moves to a super */
const HITS = 18, TARGETS = 12, MOVES = 3;

export class ArcadeAwakening extends YuleAwakening {
  private rounds18 = new WeakMap<GunCtl, number>();
  private gauges = new Map<SwordCtl, { n: number; shown: number; idle: number; fire: number }>();

  burst(gun: GunCtl, x: number, y: number) {
    if (gun.def.id !== 'g_arcade') return super.burst(gun, x, y);
    const n = (this.rounds18.get(gun) ?? 0) + 1;
    this.rounds18.set(gun, n);
    if (n % HITS === 0) this.bonusStage(gun, gun.dmg() * 1.9);
  }

  /** a line sweeps the screen, sights close on everybody it finds, and then all of them are shot at once */
  private bonusStage(gun: GunCtl, dmg: number) {
    const run = this.run, puppet = gun.puppet, SWEEP = 0.42;
    const all = run.enemies.filter((e) => !e.dead && !e.untouchable() && this.seen(e.x, e.y, -4)).sort((p, q) => Number(q.boss) - Number(p.boss) || Number(q.elite) - Number(p.elite) || hypot(p.x - gun.hx, p.y - gun.hy) - hypot(q.x - gun.hx, q.y - gun.hy));
    if (!all.length) return;
    // few targets: the same ones come up again
    const marks: { e: Enemy; ox: number; oy: number; on: number }[] = Array.from({ length: TARGETS }, (_, i) => ({ e: all[i % all.length], ox: i < all.length ? 0 : rand(-9, 9), oy: i < all.length ? 0 : rand(-9, 9), on: 0 }));
    const w = run.g.w, x0 = () => run.camX - w / 2;
    marks.forEach((m) => (m.on = clamp((m.e.x + m.ox - x0()) / w, 0, 1) * SWEEP));
    sfx.cue('arc_stage');
    if (!puppet) run.fx.pop(run.player.x, run.player.y - 30, '보너스 스테이지', '#ffe04a', 1.25, true);
    let seenN = 0;
    this.actor(
      (_dt, t) => {
        const n = marks.filter((m) => m.on <= t).length;
        if (n > seenN) sfx.cue('arc_lock', 0.7, 0.9 + n * 0.06);
        seenN = n;
        return t > SWEEP + 0.1;
      },
      (g, t) => {
        const f = clamp((SWEEP + 0.1 - t) / 0.1, 0, 1), X = x0() + (w * Math.min(1, t / SWEEP)), top = run.camY - g.h / 2;
        if (!puppet) {
          // the picture tube shows its lines
          for (let y = Math.floor(top); y < top + g.h; y += 4) g.rectBlend(x0(), y, w, 1, 0x000000, 0.22 * f);
          g.rectBlend(X - 18, top, 18, g.h, CY, 0.12 * f);
          g.rect(X - 1, top, 2, g.h, 0xffffff, 0.8 * f);
          g.glowLine(X, top, X, top + g.h, 14, CY, 0.4 * f);
        }
        for (const m of marks) {
          const q = t - m.on;
          if (q < 0 || m.e.dead) continue;
          sight(g, m.e.x + m.ox, m.e.y - m.e.z + m.oy, m.e.r + 4 + 18 * (1 - ease.outCubic(Math.min(1, q / 0.12))), q < 0.08 ? 0xffffff : YL, 1);
        }
      },
    );
    this.after(SWEEP + 0.1, () => {
      sfx.cue('arc_salvo');
      if (!puppet) {
        run.shake(7);
        run.hitstop(0.06);
      }
      marks.forEach((m, i) =>
        this.after(i * 0.022, () => {
          const x = m.e.x + m.ox, y = m.e.y - m.e.z + m.oy, c = [YL, CY, MG][i % 3], seed = rand(0, 99);
          run.arms.scan(gun.hx, gun.hy, x, y, 1, c);
          this.area(m.e.x + m.ox, m.e.y + m.oy, 26, dmg, 'shot', 150, true, puppet);
          this.scene(0.36, false, (g, k) => pixels(g, x, y, 32, k, c, seed, 18));
          run.fx.light(x, y, 50, c, 0.22, 0.12);
          for (let j = 0; j < 3; j++) run.fx.chunk(x, y, rand(-120, 120), rand(-150, -20), [c, 0xffffff][j % 2], 2, 2, rand(0.3, 0.6));
        }),
      );
    });
  }

  cut(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean) {
    if (sw.def.id !== 's_arcade') return super.cut(sw, px, py, a, side, dmg, fin);
    let G = this.gauges.get(sw);
    if (!G) {
      this.gauges.set(sw, (G = { n: 0, shown: 0, idle: 0, fire: 0 }));
      this.gauge(sw, G);
    }
    G.idle = 0;
    if (!fin || G.fire > 0) return;
    if (++G.n < MOVES) return void sfx.cue('arc_lock', 0.8, 0.8 + G.n * 0.2);
    G.n = 0;
    G.fire = 0.5;
    this.after(0.1, () => this.superMove(px, py, a, dmg, sw.puppet));
  }
  /** three cells under the feet, one for each finished move */
  private gauge(sw: SwordCtl, G: { n: number; shown: number; idle: number; fire: number }) {
    const run = this.run;
    this.actor(
      (dt) => {
        G.idle += dt;
        G.fire = Math.max(0, G.fire - dt);
        G.shown += (G.n - G.shown) * Math.min(1, dt * 14);
        if (G.idle < 6) return;
        this.gauges.delete(sw);
        return true;
      },
      (g, t) => {
        if (sw.puppet) return;
        const x = Math.round(run.player.x), y = Math.round(run.player.y + 14), f = clamp((6 - G.idle) / 0.5, 0, 1), hot = G.fire > 0;
        g.rect(x - 17, y - 1, 34, 6, 0x0c0a14, 0.85 * f);
        for (let i = 0; i < MOVES; i++) {
          const k = hot ? 1 : clamp(G.shown - i, 0, 1);
          g.rect(x - 16 + i * 11, y, 10, 4, 0x2a2044, f);
          if (k > 0) g.rect(x - 16 + i * 11, y, Math.round(10 * k), 4, hot && Math.floor(t * 20) % 2 ? 0xffffff : [CY, YL, MG][i], f);
        }
      },
    );
  }

  /** nine blows where they stand thickest, counted out loud, and then the letters */
  private superMove(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    const run = this.run, HIT = 9, STEP = 0.058, near = run.enemies.filter((e) => !e.dead && !e.untouchable() && hypot(e.x - px, e.y - py) < 175 && this.seen(e.x, e.y, 0));
    let to: Enemy | undefined, best = 0;
    for (const e of near) {
      let v = 0;
      for (const o of near) if (hypot(o.x - e.x, o.y - e.y) < 52 + o.r) v += o.boss ? 6 : o.elite ? 2.5 : 1;
      if (v > best) {
        best = v;
        to = e;
      }
    }
    const S = { x: to?.x ?? px + cos(a) * 70, y: to?.y ?? py + sin(a) * 70 }, all = HIT * STEP;
    sfx.cue('arc_super');
    if (!puppet) {
      run.fx.pop(px, py - 32, '초필살기', '#ffffff', 1.35, true);
      run.hitstop(0.09);
    }
    // the stage goes dark behind the blow
    this.scene(all + 0.5, true, (g, k, t) => {
      const f = Math.min(1, t / 0.05, (all + 0.5 - t) / 0.3);
      if (!puppet) g.rectBlend(-g.ox, -g.oy, g.w, g.h, 0x12062e, 0.62 * f);
      for (let i = 0; i < 3; i++) {
        const s = Math.round(58 - i * 16 + 3 * sin(t * 30 + i));
        for (const [u, v, w, h] of [[-s, -s, s * 2, 2], [-s, s - 2, s * 2, 2], [-s, -s, 2, s * 2], [s - 2, -s, 2, s * 2]]) g.rectBlend(Math.round(S.x + u), Math.round(S.y + v), w, h, [MG, VI, CY][i], 0.8 * f);
      }
      void k;
    });
    let hit = 0;
    for (let i = 0; i < HIT; i++)
      this.after(0.05 + i * STEP, () => {
        hit = i + 1;
        if (to && !to.dead) {
          S.x = to.x;
          S.y = to.y;
        }
        const b = (i * 2.4) % TAU, x = S.x + cos(b) * 20, y = S.y + sin(b) * 16, c = [CY, MG, YL][i % 3], seed = rand(0, 99), d = b + 0.7;
        this.area(S.x, S.y, 56, dmg * 0.62, 'shot', 0, i % 3 === 0, puppet);
        this.scene(0.2, false, (g, k) => {
          const f = 1 - k, L = 46 * (0.6 + 0.4 * ease.outCubic(k));
          pixels(g, x, y, 28, k, c, seed, 12);
          // one hard straight stroke through it
          for (const [w, col] of [[7, c], [3, 0xffffff]] as const) g.poly([x - cos(d) * L, y - sin(d) * L, x - sin(d) * w * f, y + cos(d) * w * f, x + cos(d) * L, y + sin(d) * L, x + sin(d) * w * f, y - cos(d) * w * f], col, f);
        });
        sfx.cue('arc_blow', 0.9, 0.9 + i * 0.05);
        if (!puppet) {
          run.shake(2.4);
          run.hitstop(0.012);
        }
      });
    this.scene(0.05 + all + 0.12, false, (g, _k, t) => {
      if (hit) count(g, S.x, S.y - 62, hit, 10 + 4 * clamp(1 - ((t - 0.05) % STEP) / 0.05, 0, 1), YL, 1);
    });
    this.after(0.05 + all + 0.09, () => {
      const { x, y } = S;
      sfx.cue('arc_ko');
      this.area(x, y, 82, dmg * 4.6, 'shot', 300, true, puppet);
      run.fx.light(x, y, 190, 0xffe0f8, 0.9, 0.22);
      if (!puppet) {
        run.shake(11);
        run.hitstop(0.1);
      }
      const seed = rand(0, 99);
      this.scene(0.5, false, (g, k) => {
        pixels(g, x, y, 92, k, MG, seed, 34);
        const o = ease.outCubic(k), f = 1 - k;
        for (let i = 0; i < 3; i++) {
          const s = Math.round((90 - i * 14) * o), th = Math.max(1, Math.round(6 * f) - i);
          for (const [u, v, w, h] of [[-s, -s, s * 2, th], [-s, s - th, s * 2, th], [-s, -s, th, s * 2], [s - th, -s, th, s * 2]]) g.rect(Math.round(x + u), Math.round(y + v), w, h, [0xffffff, YL, MG][i], 0.9 * f);
        }
      });
      if (puppet) return;
      this.scene(0.85, false, (g, k) => {
        const s = 6 + 8 * (1 - ease.outCubic(Math.min(1, k * 6))), f = clamp((1 - k) * 4, 0, 1), c = k < 0.12 ? 0xffffff : mix(YL, 0xff7a3a, 0.25);
        glyph(g, 'K', x - 3.4 * s, y - 6, s, c, f, 0x5a0a4a);
        glyph(g, 'O', x + 2.6 * s, y - 6, s, c, f, 0x5a0a4a);
        glyph(g, '!', x + 7.4 * s, y - 6, s, c, f, 0x5a0a4a);
      });
      for (let i = 0; i < 22; i++) {
        const b = rand(0, TAU), v = rand(80, 260);
        run.fx.chunk(x, y, cos(b) * v, sin(b) * v - 60, [CY, MG, YL, 0xffffff][i % 4], 3, 3, rand(0.5, 1));
      }
    });
  }
}
