// World Arcade's own two weapons: a light gun that locks on, fires and counts its hits, and a blade that takes
// fighting-game commands. Their awakened powers (the bonus stage, the super) are in awakenArcade.ts.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy } from './enemies';
import { Stage } from './stage';
import type { GunCtl } from './weapons';

const INK = 0x0c0a14, { cos, sin, hypot } = Math;
export const CY = 0x5ae8ff, MG = 0xff5ad0, YL = 0xffe04a, VI = 0x8a5aff;

/** four square corners round a spot */
export function sight(g: Gfx, x: number, y: number, r: number, c: number, k: number, L = Math.max(3, r * 0.45)) {
  const X = Math.round(x), Y = Math.round(y), R = Math.round(r), l = Math.round(L);
  for (const [w, col, o] of [[4, INK, 1], [2, c, 0]] as const)
    for (const s of [-1, 1])
      for (const v of [-1, 1]) {
        g.rect(X + (s < 0 ? -R - o : R - l - 1 + o - (w - 2) + 2), Y + (v < 0 ? -R - o : R - 2 + o - (w - 2) + 2), l + (w - 2), w, col, k);
        g.rect(X + (s < 0 ? -R - o : R - 2 + o - (w - 2) + 2), Y + (v < 0 ? -R - o : R - l - 1 + o - (w - 2) + 2), w, l + (w - 2), col, k);
      }
}
/** a blast made of square pixels: a hollow square opening, bits flying off its corners and sides */
export function pixels(g: Gfx, x: number, y: number, r: number, q: number, c: number, seed: number, n = 12) {
  const o = ease.outCubic(q), f = 1 - q;
  if (q < 0.4) {
    // a small hard square in the middle, and square rims running out from it
    const h = 1 - q / 0.4, s = Math.round(Math.min(13, r * 0.42) * (0.7 + 0.3 * o));
    g.rect(Math.round(x - s), Math.round(y - s), s * 2, s * 2, c, 0.7 * h);
    g.rect(Math.round(x - s * 0.6), Math.round(y - s * 0.6), Math.round(s * 1.2), Math.round(s * 1.2), 0xffffff, h);
  }
  if (r > 30) for (const [u, th] of [[1, 3], [0.62, 2]] as const) {
    const s = Math.round(r * 0.86 * u * o), w = Math.max(1, Math.round(th * f * (r > 40 ? 1.7 : 1))), X = Math.round(x), Y = Math.round(y), k = f * (u === 1 ? 0.95 : 0.6), col = u === 1 ? mix(0xffffff, c, Math.min(1, q * 2)) : c;
    g.rect(X - s, Y - s, s * 2, w, col, k);
    g.rect(X - s, Y + s - w, s * 2, w, col, k);
    g.rect(X - s, Y - s, w, s * 2, col, k);
    g.rect(X + s - w, Y - s, w, s * 2, col, k);
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (hash2(i, seed) - 0.5) * 0.4, sq = 1 / Math.max(Math.abs(cos(a)), Math.abs(sin(a))), d = r * o * (0.6 + 0.5 * hash2(seed, i)) * Math.min(1.3, sq);
    const s = Math.max(1, Math.round((2 + 3 * hash2(i, seed + 5)) * f + 0.4)), px = Math.round((x + cos(a) * d) / 2) * 2, py = Math.round((y + sin(a) * d) / 2) * 2;
    g.rect(px - (s >> 1), py - (s >> 1), s, s, i % 3 ? c : 0xffffff, Math.min(1, f * 1.8));
  }
  g.glow(x, y, r * 1.4, c, 0.3 * f);
}
const FIG = ['####.##.##.####', '.#.##..#..#.###', '###..#####..###', '###..####..####', '#.##.####..#..#', '####..###..####', '####..####.####', '###..#.#..#..#.', '####.#####.####', '####.####..####'];
/** a number in square dots, drawn from its middle; `L` is about half its height */
export function count(g: Gfx, x: number, y: number, n: number, L: number, c: number, k: number) {
  const t = String(n), s = Math.max(1, Math.round(L * 0.42)), x0 = Math.round(x - ((t.length * 4 - 1) * s) / 2), y0 = Math.round(y - 2.5 * s);
  for (const pass of [0, 1])
    for (let i = 0; i < t.length; i++)
      for (let q = 0; q < 15; q++) {
        if (FIG[+t[i]][q] !== '#') continue;
        const X = x0 + (i * 4 + (q % 3)) * s, Y = y0 + Math.floor(q / 3) * s;
        if (pass) g.rect(X, Y, s, s, c, k);
        else g.rect(X - 1, Y - 1, s + 2, s + 2, INK, k);
      }
}
/** block letters and arrows, one square a dot */
const GLYPH: Record<string, string[]> = {
  K: ['#..##', '#.##.', '###..', '####.', '#..##'], O: ['.###.', '##.##', '#...#', '##.##', '.###.'], '!': ['.##.', '.##.', '.##.', '....', '.##.'],
  '7': ['#####', '...##', '..##.', '.##..', '.##..'],
  d: ['..#..', '..#..', '#.#.#', '.###.', '..#..'], u: ['..#..', '.###.', '#.#.#', '..#..', '..#..'], r: ['..#..', '...#.', '#####', '...#.', '..#..'], l: ['..#..', '.#...', '#####', '.#...', '..#..'],
};
export function glyph(g: Gfx, ch: string, x: number, y: number, s: number, c: number, k = 1, rim = INK) {
  const G = GLYPH[ch];
  if (!G) return;
  const w = G[0].length, x0 = Math.round(x - (w * s) / 2), y0 = Math.round(y - (G.length * s) / 2), S = Math.max(1, Math.round(s));
  for (const pass of [0, 1])
    G.forEach((row, j) => {
      for (let i = 0; i < w; i++) {
        if (row[i] !== '#') continue;
        const X = x0 + Math.round(i * s), Y = y0 + Math.round(j * s);
        if (!pass) g.rect(X - 1, Y - 1, S + 2, S + 2, rim, k);
        else {
          g.rect(X, Y, S, S, c, k);
          if (S > 2) g.rect(X, Y, S, 1, mix(c, 0xffffff, 0.6), k);
        }
      }
    });
}
/** a pillar of light standing in steps, like the bars of an old equaliser */
export function tower(g: Gfx, x: number, y: number, w: number, h: number, t: number, k: number) {
  const n = Math.floor(h / 5);
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n), W = Math.round(w * (1 - u * 0.35) * (0.82 + 0.18 * sin(t * 40 + i * 1.7)) / 2) * 2, c = u < 0.4 ? mix(0xffffff, YL, u / 0.4) : mix(YL, MG, (u - 0.4) / 0.6);
    g.rect(Math.round(x - W / 2) - 1, Math.round(y - i * 5 - 4), W + 2, 4, mix(c, 0x3a0a5a, 0.6), 0.75 * k);
    g.rect(Math.round(x - W / 2), Math.round(y - i * 5 - 4), W, 3, c, k);
  }
  g.glowLine(x, y, x, y - h, w, MG, 0.4 * k);
}

export class ArcadeArms extends Stage {
  /** the light gun's run of hits: how many, when the last one was, where it shows */
  private streak = new WeakMap<object, { n: number; at: number }>();
  /** the blade's commands entered so far */
  private typed = new WeakMap<object, { n: number; sp: number }>();

  // ---------------- the light gun ----------------
  /** no round flies: the sight closes on whoever is in the line of fire and the shot is already there */
  protected snap(gun: GunCtl, x: number, y: number, a: number, dmg: number, crit: boolean, extra: number) {
    const run = this.run, puppet = gun.puppet, dx = cos(a), dy = sin(a), line: { e: Enemy; u: number }[] = [];
    for (const e of run.enemies) {
      if (e.dead || e.untouchable() || !this.seen(e.x, e.y, 6)) continue;
      const u = (e.x - x) * dx + (e.y - y) * dy;
      if (u > -4 && Math.abs((e.x - x) * -dy + (e.y - y) * dx) < e.r + 6) line.push({ e, u });
    }
    line.sort((p, q) => p.u - q.u);
    const got = line.slice(0, 1 + gun.def.pierce + run.mods.pierce).map((o) => o.e);
    if (!got.length) {
      const X = x + dx * 150, Y = y + dy * 150;
      this.scan(x, y, X, Y, 0.35);
      this.scene(0.14, false, (g, k) => sight(g, X, Y, 7 + 3 * k, 0x6a7a9a, 1 - k));
      return;
    }
    const s = this.streak.get(gun) ?? { n: 0, at: -9 };
    this.streak.set(gun, s);
    s.n = run.clock - s.at < 1.6 ? s.n + 1 : 1;
    s.at = run.clock;
    const bonus = s.n % 10 === 0, met = new Set<Enemy>();
    got.forEach((e, i) => this.zap(gun, i ? got[i - 1].x : x, i ? got[i - 1].y : y, e, dmg * (i ? 0.7 : 1) * (bonus && !i ? 2.6 : 1), crit, puppet, met, i ? 0 : s.n, bonus && !i));
    // rounds that would rebound lock on to others nearby instead
    let from = got[0];
    for (let i = 0; i < Math.min(5, extra); i++) {
      const e = this.next(from.x, from.y, 96, new Set([...met, ...got]));
      if (!e) break;
      this.zap(gun, from.x, from.y, e, dmg * 0.5, false, puppet, met, 0, false);
      from = e;
    }
    if (gun.def.awake) run.awake.burst(gun, got[0].x, got[0].y);
  }
  /** the line the screen draws from the gun to the spot: a row of squares, bright at the far end */
  scan(x0: number, y0: number, x1: number, y1: number, k0 = 1, c = CY) {
    const L = hypot(x1 - x0, y1 - y0) || 1, n = Math.max(2, Math.floor(L / 8));
    this.scene(0.1, false, (g, k) => {
      const f = (1 - k) * k0;
      g.beam(x0, y0, x1, y1, 1, 0xffffff, 0.55 * f);
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        if (u < k * 0.9) continue;
        const X = Math.round(x0 + (x1 - x0) * u), Y = Math.round(y0 + (y1 - y0) * u);
        g.rect(X - 1, Y - 1, 3, 3, u > 0.8 ? 0xffffff : c, f);
      }
      g.glowLine(x0, y0, x1, y1, 6, c, 0.35 * f);
    });
  }
  private zap(gun: GunCtl, x0: number, y0: number, e: Enemy, dmg: number, crit: boolean, puppet: boolean, met: Set<Enemy>, n: number, bonus: boolean) {
    const run = this.run, x = e.x, y = e.y - e.z, r = e.r, seed = rand(0, 99), c = bonus ? YL : n % 2 ? CY : MG, R = bonus ? 42 : 17 + Math.min(12, n * 0.6);
    this.scan(x0, y0, x, y, 1, c);
    met.add(e);
    if (!puppet) run.damageEnemy(e, dmg, cos(gun.aim) * gun.def.knock, sin(gun.aim) * gun.def.knock, crit || bonus, 'shot');
    // whoever stands inside the frame is in the picture too
    this.area(x, y, R, dmg * (bonus ? 0.6 : 0.42), 'shot', gun.def.knock * 0.6, false, puppet, met);
    this.scene(bonus ? 0.34 : 0.2, false, (g, k) => {
      const f = 1 - k;
      pixels(g, x, y, R + 4, k, c, seed, bonus ? 20 : 11);
      sight(g, x, y, r + 3 + (1 - ease.outCubic(Math.min(1, k * 3))) * 14, bonus ? 0xffffff : c, Math.min(1, f * 2));
    });
    if (n > 1) {
      const own = this.streak.get(gun)!;
      this.scene(0.55, false, (g, k) => {
        // only the latest count is on show
        if (own.n !== n) return;
        const up = ease.outCubic(Math.min(1, k * 5)), L = (bonus ? 8 : 5) * (1.5 - 0.5 * up);
        count(g, x, y - r - 17 - (bonus ? 6 : 0) - k * 4, n, L, bonus ? YL : 0xffffff, clamp((1 - k) * 3, 0, 1));
      });
    }
    run.fx.light(x, y, R * 2.2, c, bonus ? 0.55 : 0.3, 0.12);
    if (bonus) {
      sfx.cue('arc_bonus');
      if (!puppet) {
        run.shake(4);
        run.hitstop(0.035);
      }
    } else sfx.cue('arc_hit', n ? 1 : 0.6, 0.9 + Math.min(10, n % 10) * 0.05);
  }

  // ---------------- the command blade ----------------
  /** every cut enters a direction; the last cut of the combo lets the move go, a different one each time */
  protected command(px: number, py: number, a: number, dmg: number, puppet: boolean, who: object, fin: boolean) {
    const run = this.run, T = this.typed.get(who) ?? { n: 0, sp: 0 };
    this.typed.set(who, T);
    if (!fin) {
      const ch = [['d', 'r', 'u'], ['r', 'd', 'r'], ['l', 'u', 'l']][T.sp % 3][T.n++ % 3];
      this.scene(0.5, false, (g, k) => glyph(g, ch, px + ((T.n - 1) % 3) * 9 - 9, py - 21 - 5 * ease.outCubic(k), 1.5, [CY, YL, MG][T.sp % 3], clamp((1 - k) * 2.5, 0, 1)));
      this.shards(px, py, a, dmg * 0.8, puppet);
      sfx.cue('arc_key', 0.7, 0.9 + (T.n % 3) * 0.12);
      return;
    }
    T.n = 0;
    const m = T.sp++ % 3;
    if (!puppet) run.fx.pop(px, py - 24, ['파동!', '승천!', '선풍!'][m], ['#5ae8ff', '#ffe04a', '#ff8ae0'][m], 1.15, true);
    if (m === 0) this.surge(px, py, a, dmg * 1.9, puppet);
    else if (m === 1) this.rise(px, py, a, dmg * 1.75, puppet);
    else this.whirl(px, py, dmg * 0.8, puppet);
  }
  /** a plain cut throws a fan of squares a short way */
  private shards(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    const run = this.run, met = new Set<Enemy>(), T = 0.22, R = 84, c = [CY, MG][Math.floor(rand(0, 2))];
    this.actor(
      (_dt, t) => {
        const r = 18 + (R - 18) * ease.outCubic(Math.min(1, t / T));
        if (!puppet && t < T)
          for (const e of run.enemies) {
            if (e.dead || met.has(e)) continue;
            const dx = e.x - px, dy = e.y - py, d = hypot(dx, dy) || 1;
            if (d - e.r > r || (dx * cos(a) + dy * sin(a)) / d < 0.74 - e.r / Math.max(20, d)) continue;
            met.add(e);
            run.damageEnemy(e, dmg, cos(a) * 90, sin(a) * 90, false, 'shot');
          }
        return t > T + 0.1;
      },
      (g, t) => {
        const f = clamp((T + 0.1 - t) / 0.16, 0, 1);
        for (let i = 0; i < 7; i++)
          for (let j = 0; j < 4; j++) {
            const b = a + (i - 3) * 0.19, q = t - j * 0.022;
            if (q <= 0) continue;
            const r = 18 + (R - 18 - Math.abs(i - 3) * 7) * ease.outCubic(Math.min(1, q / T)), s = 5 - j - Math.abs(i - 3) * 0.5;
            if (s > 0.8) g.quad(px + cos(b) * r, py + sin(b) * r, a, -s / 2, -s / 2, s, s, j ? c : 0xffffff, f * (1 - j * 0.22));
          }
      },
    );
  }
  /** a square ball of force: it goes through everyone and leaves its own outline behind */
  private surge(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    const run = this.run, V = 330, L = 290, met = new Set<Enemy>(), dx = cos(a), dy = sin(a), P = { x: px + dx * 16, y: py + dy * 16 };
    let puff = 0;
    sfx.cue('arc_surge');
    this.actor(
      (dt, t) => {
        P.x += dx * V * dt;
        P.y += dy * V * dt;
        if ((puff -= dt) <= 0) {
          puff = 0.045;
          const { x, y } = P;
          this.scene(0.28, false, (g, k) => {
            const s = 13 * (1 - k * 0.5), f = 1 - k;
            for (const [u, w] of [[-s, s * 2], [0, 0]] as const) if (w) {
              g.quad(x, y, a, u, -s, w, 2, mix(CY, VI, k), f);
              g.quad(x, y, a, u, s - 2, w, 2, mix(CY, VI, k), f);
              g.quad(x, y, a, -s, -s, 2, s * 2, mix(CY, VI, k), f);
            }
          });
        }
        if (this.area(P.x, P.y, 17, dmg, 'shot', 200, true, puppet, met) && !puppet) run.hitstop(0.02);
        return t * V > L;
      },
      (g, t) => {
        const s = 13 * Math.min(1, t / 0.07), b = a + (Math.floor(t * 24) % 2) * 0.12;
        g.glow(P.x, P.y, 34, CY, 0.7);
        g.quad(P.x, P.y, b, -s - 2, -s - 2, s * 2 + 4, s * 2 + 4, 0x10306a);
        g.quad(P.x, P.y, b, -s, -s, s * 2, s * 2, 0x2a8af0);
        g.quad(P.x, P.y, b, -s * 0.72, -s * 0.72, s * 1.5, s * 1.44, CY);
        g.quad(P.x, P.y, b, -s * 0.3, -s * 0.42, s * 0.95, s * 0.84, 0xffffff);
      },
    );
  }
  /** three pillars climb out of the floor, each a step further on and a step higher */
  private rise(px: number, py: number, a: number, dmg: number, puppet: boolean) {
    const run = this.run, met = new Set<Enemy>();
    for (let i = 0; i < 3; i++)
      this.after(i * 0.08, () => {
        const x = px + cos(a) * (30 + i * 31), y = py + sin(a) * (30 + i * 31), H = 48 + i * 16, seed = rand(0, 9);
        sfx.cue('arc_rise', 0.8, 0.9 + i * 0.14);
        this.scene(0.4, false, (g, k) => tower(g, x, y + 6, 20 * (1 - ease.inQuad(Math.max(0, (k - 0.5) * 2))) + 2, H * ease.outCubic(Math.min(1, k * 3.4)), k * 0.4 + seed, clamp((1 - k) * 3, 0, 1)));
        this.scene(0.3, true, (g, k) => {
          const s = Math.round(24 * ease.outCubic(k));
          g.rectBlend(Math.round(x - s), Math.round(y - s * 0.7), s * 2, Math.round(s * 1.4), YL, 0.4 * (1 - k));
        });
        this.area(x, y, 27, dmg, 'shot', 150, true, puppet, met);
        run.fx.light(x, y - 10, 70, MG, 0.7, 0.16);
        for (let j = 0; j < 5; j++) run.fx.chunk(x, y, rand(-70, 70), rand(-190, -80), [YL, MG, 0xffffff][j % 3], 2, 2, rand(0.35, 0.7));
        if (!puppet) run.shake(2.6);
      });
  }
  /** a wall of squares wheels round the wielder and out again */
  private whirl(px: number, py: number, dmg: number, puppet: boolean) {
    const run = this.run, T = 0.52, R = 68;
    let next = 0;
    const at = (): [number, number] => (puppet ? [px, py] : [run.player.x, run.player.y]), rad = (t: number) => 20 + (R - 20) * ease.outCubic(Math.min(1, t / T));
    sfx.cue('arc_whirl');
    this.actor(
      (_dt, t) => {
        if (t >= next && next < T - 0.05) {
          next += 0.13;
          const [x, y] = at();
          this.area(x, y, rad(t) + 6, dmg, 'shot', 110, false, puppet);
        }
        return t > T + 0.12;
      },
      (g, t) => {
        const [x, y] = at(), f = clamp((T + 0.12 - t) / 0.2, 0, 1), r = rad(t);
        for (let ring = 0; ring < 2; ring++) {
          const q = r * (1 - ring * 0.34), n = ring ? 10 : 16, w = (ring ? -1 : 1) * t * 15;
          for (let i = 0; i < n; i++) {
            const b = w + (i / n) * TAU, s = (ring ? 4 : 6) * (0.7 + 0.3 * (i % 2));
            g.quad(x + cos(b) * q, y + sin(b) * q, b, -s / 2, -s, s, s * 2, i % 2 ? MG : CY, f);
            if (i % 2) g.quad(x + cos(b) * q, y + sin(b) * q, b, -s / 4, -s / 2, s / 2, s, 0xffffff, f);
          }
        }
        g.arc(x, y, r + 4, 1.4, 0, TAU, 0xffffff, 0.55 * f);
        g.glow(x, y, r, MG, 0.22 * f);
      },
    );
  }
}
