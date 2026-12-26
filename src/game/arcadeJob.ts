// World Arcade's job: the king of the arcade, and the two he can become, the pinball maestro and the maze architect.
// Same rules as the other skills (advSkills.ts): small entities that draw and strike; nothing is worn.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, angDiff, clamp, ease, hash2, mix, rand } from '../engine/math';
import { INK, dusk, inOut, strike } from './advArt';
import type { Cast } from './advSkills';
import { CY, MG, VI, YL, count, glyph, pixels, sight } from './arcadeArms';
import type { Enemy } from './enemies';
import type { JobCtl } from './jobs';
import { coin, steel } from './tricks';

const { cos, sin, PI, hypot } = Math;
const HUE = [CY, MG, YL, 0x7affa0];

/** a square of light tubing: colour outside, white inside */
export function tube(g: Gfx, x0: number, y0: number, x1: number, y1: number, c: number, k: number, w = 3) {
  if (k <= 0.02) return;
  g.beam(x0, y0, x1, y1, w + 2, INK, 0.55 * k);
  g.beam(x0, y0, x1, y1, w, c, k);
  g.beam(x0, y0, x1, y1, Math.max(1, w * 0.35), 0xffffff, 0.9 * k);
  g.glowLine(x0, y0, x1, y1, w * 3, c, 0.32 * k);
}

// ---------------- steel ----------------
interface Bump { x: number; y: number; r: number; lit: number; gone: boolean; pop: () => void }
interface BallOpt { dur: number; r: number; mul: number; v: number; c: number; quiet?: boolean; bumps?: Bump[]; end?: (x: number, y: number) => void }
/** a steel ball let loose: it springs off foes, bumpers and the edges of the screen, a little faster every time */
function ball(c: JobCtl, x: number, y: number, a: number, o: BallOpt) {
  const run = c.run, B = { x, y, vx: cos(a) * o.v, vy: sin(a) * o.v }, last = new Map<object, number>(), past: [number, number][] = [];
  let hits = 0, shown = -9;
  const bounce = (nx: number, ny: number, gain: number) => {
    const d = B.vx * nx + B.vy * ny;
    if (d < 0) {
      B.vx -= 2 * d * nx;
      B.vy -= 2 * d * ny;
    }
    const v = Math.min(520, hypot(B.vx, B.vy) * gain), h = Math.atan2(B.vy, B.vx);
    B.vx = cos(h) * v;
    B.vy = sin(h) * v;
  };
  /** after a bounce it leans toward somebody it has not just met */
  const lean = (t: number, most: number) => {
    let to: Enemy | null = null, bd = 340;
    for (const e of run.enemies) {
      if (e.dead || e.untouchable() || (last.get(e) ?? -1) > t) continue;
      const d = hypot(e.x - B.x, e.y - B.y);
      if (d < bd) {
        bd = d;
        to = e;
      }
    }
    if (!to) return;
    const v = hypot(B.vx, B.vy), h = Math.atan2(B.vy, B.vx), q = h + clamp(angDiff(h, Math.atan2(to.y - B.y, to.x - B.x)), -most, most);
    B.vx = cos(q) * v;
    B.vy = sin(q) * v;
  };
  const ring = (bx: number, by: number, col: number) => c.add(0.22, { over: (g, e) => pixels(g, bx, by, 13 + o.r, e.t / e.dur, col, hits, 9) });
  c.add(o.dur, {
    upd: (dt, e) => {
      past.push([B.x, B.y]);
      if (past.length > 9) past.shift();
      B.x += B.vx * dt;
      B.y += B.vy * dt;
      const X = run.g.w / 2 - o.r - 2, Y = run.g.h / 2 - o.r - 2, dx = B.x - run.camX, dy = B.y - run.camY;
      const nx = dx > X && B.vx > 0 ? -1 : dx < -X && B.vx < 0 ? 1 : 0, ny = dy > Y && B.vy > 0 ? -1 : dy < -Y && B.vy < 0 ? 1 : 0;
      if (nx || ny) {
        if (nx) bounce(nx, 0, 1.02);
        if (ny) bounce(0, ny, 1.02);
        B.x = run.camX + clamp(dx, -X, X);
        B.y = run.camY + clamp(dy, -Y, Y);
        lean(e.t, 2.4);
        ring(B.x, B.y, 0xb8c8ff);
        sfx.cue('arc_ball', o.quiet ? 0.35 : 0.6, 0.8);
      }
      for (const b of o.bumps ?? []) {
        const d = hypot(B.x - b.x, B.y - b.y) || 1;
        if (b.gone || d > b.r + o.r || (last.get(b) ?? -1) > e.t) continue;
        last.set(b, e.t + 0.25);
        bounce((B.x - b.x) / d, (B.y - b.y) / d, 1.2);
        lean(e.t, 0.5);
        b.pop();
      }
      for (const q of c.foes(B.x, B.y, o.r + 2)) {
        if ((last.get(q) ?? -1) > e.t) continue;
        last.set(q, e.t + 0.32);
        const d = hypot(B.x - q.x, B.y - q.y) || 1, wx = B.vx, wy = B.vy, v = hypot(wx, wy) || 1;
        hits++;
        c.hit(q, o.mul, (wx / v) * 150, (wy / v) * 150);
        bounce((B.x - q.x) / d, (B.y - q.y) / d, 1.05);
        lean(e.t, 1.2);
        ring(B.x, B.y, o.c);
        shown = e.t;
        sfx.cue('arc_ball', o.quiet ? 0.45 : 0.85, 0.95 + Math.min(12, hits) * 0.04);
        break;
      }
    },
    over: (g, e) => {
      const k = Math.min(1, (o.dur - e.t) / 0.12);
      for (let i = 1; i < past.length; i++) {
        const u = i / past.length;
        g.beam(past[i - 1][0], past[i - 1][1], past[i][0], past[i][1], o.r * 1.5 * u, o.c, 0.45 * u * k);
      }
      g.glow(B.x, B.y, o.r * 3, o.c, 0.45);
      steel(g, B.x, B.y, o.r, 0xd8e4f8);
      if (!o.quiet && hits > 1 && e.t - shown < 0.5) count(g, B.x, B.y - o.r - 10, hits, 4, YL, clamp((0.5 - (e.t - shown)) * 5, 0, 1));
    },
    end: () => o.end?.(B.x, B.y),
  });
}
/** where a ball goes out: a hollow square of light and whatever was near it */
function burst(c: JobCtl, x: number, y: number, r: number, mul: number, col: number) {
  const seed = rand(0, 99);
  sfx.cue('arc_burst', 0.9);
  c.add(0.42, { over: (g, e) => pixels(g, x, y, r * 1.15, e.t / e.dur, col, seed, 24) });
  strike(c, x, y, r * 1.1, col, 0.34, 0);
  c.run.fx.light(x, y, r * 2.4, col, 0.8, 0.18);
  c.shake(4.5);
  c.area(x, y, r, mul, 190, { crit: true });
}

/** one heavy ball down the lane */
const steelBall: Cast = (c, aim) => {
  sfx.cue('arc_launch');
  ball(c, c.p.x + cos(aim) * 12, c.p.y + sin(aim) * 12, aim, { dur: 5, r: 10, mul: 2.6, v: 285, c: CY, end: (x, y) => burst(c, x, y, 46, 2.6, CY) });
};

/** three balls, and three bumpers that rise where the crowd is */
const multiBall: Cast = (c, aim) => {
  const p = c.p, T = 6, bumps: Bump[] = [], at = c.spread(3, p.x, p.y, 150, 38, 56, 0.3).map((m): [number, number] => [m.x, m.y]);
  for (let i = at.length; i < 3; i++) at.push([p.x + cos(aim + (i - 1) * 1.3) * 82, p.y + sin(aim + (i - 1) * 1.3) * 66]);
  sfx.cue('arc_launch', 1, 0.9);
  at.forEach(([x, y], i) => {
    const col = [MG, YL, CY][i], b: Bump = { x, y, r: 13, lit: 0, gone: false, pop: () => {
      b.lit = 1;
      sfx.cue('arc_bump', 0.9, 0.9 + i * 0.12);
      c.run.fx.light(x, y, 80, col, 0.7, 0.14);
      const seed = rand(0, 99);
      c.add(0.26, { over: (g, e) => pixels(g, x, y, 40, e.t / e.dur, col, seed, 14) });
      c.area(x, y, 38, 1.15, 150);
    } };
    bumps.push(b);
    let idle = 0.25 + i * 0.12;
    c.add(T, {
      upd: (dt) => {
        b.lit = Math.max(0, b.lit - dt * 5);
        // left alone it still goes off when somebody leans on it
        if ((idle -= dt) <= 0) {
          idle = 0.3;
          if (c.foes(x, y, 20).length) {
            idle = 1.1;
            b.pop();
          }
        }
      },
      over: (g, e) => {
        const k = inOut(e, 0.14, 0.14), r = b.r * (0.4 + 0.6 * ease.outCubic(k)) * (1 + 0.22 * b.lit);
        g.disc(x, y + 2, r + 3, 0x000000, 0.35 * k, true);
        g.disc(x, y, r + 2, INK, k);
        g.disc(x, y, r, mix(col, 0x1a1030, 0.45), k);
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * TAU + e.t, on = b.lit > 0.1 || (j + Math.floor(e.t * 8)) % 4 === 0;
          g.rect(Math.round(x + cos(a) * r * 0.8) - 1, Math.round(y + sin(a) * r * 0.8) - 1, 2, 2, on ? 0xffffff : mix(col, INK, 0.3), k);
        }
        g.disc(x, y, r * 0.56, b.lit > 0.3 ? 0xffffff : col, k);
        g.disc(x, y, r * 0.3, b.lit > 0.3 ? col : mix(col, 0xffffff, 0.6), k);
        g.glow(x, y, 30 + 20 * b.lit, col, (0.3 + 0.5 * b.lit) * k);
      },
      end: () => (b.gone = true),
    });
  });
  for (let i = 0; i < 3; i++)
    c.later(i * 0.12, () => ball(c, p.x + cos(aim) * 10, p.y + sin(aim) * 10, aim + (i - 1) * 0.6, { dur: T - 0.3 - i * 0.12, r: 7, mul: 1, v: 300, c: [CY, MG, YL][i], bumps, end: (x, y) => burst(c, x, y, 34, 1.7, [CY, MG, YL][i]) }));
};

const SIGNS = ['7', 'bell', 'cherry'] as const;
function sign(g: Gfx, s: (typeof SIGNS)[number], x: number, y: number, k: number) {
  const X = Math.round(x), Y = Math.round(y), q = (u: number, v: number, w: number, h: number, c: number) => g.rect(X + u, Y + v, w, h, c, k);
  if (s === '7') return glyph(g, '7', x, y, 3, 0xff3a4a, k, 0xffffff);
  if (s === 'bell') {
    q(-2, -8, 4, 2, 0x8a5a10); q(-4, -6, 8, 5, 0xffc83a); q(-6, -1, 12, 5, 0xffc83a); q(-8, 4, 16, 2, 0xd8922a); q(-2, 6, 4, 2, 0x8a5a10); q(-3, -5, 2, 8, 0xfff0b0);
    return;
  }
  q(0, -8, 2, 2, 0x2f8a40); q(-2, -6, 3, 2, 0x2f8a40); q(-4, -4, 2, 3, 0x2f8a40); q(2, -6, 2, 5, 0x2f8a40);
  q(-8, -1, 7, 7, 0xe02a4a); q(1, 0, 7, 7, 0xe02a4a); q(-7, 0, 2, 2, 0xffb0b8); q(2, 1, 2, 2, 0xffb0b8);
}
/** three reels stop one after the other, always on the same sign; which one decides what comes with the coins */
const jackpotSkill: Cast = (c) => {
  const p = c.p, run = c.run, T = 1.0, got = c.puppet ? 0 : Math.floor(rand(0, 3)), stop = [0.42, 0.66, 0.92];
  let n = 0;
  sfx.cue('arc_reel');
  c.add(T + 0.35, {
    upd: (_dt, e) => {
      while (n < 3 && e.t >= stop[n]) sfx.cue('arc_stop', 1, 0.9 + 0.14 * n++);
    },
    over: (g, e) => {
      const k = inOut(e, 0.1, 0.15), x = Math.round(p.x), y = Math.round(p.y - 46 - 8 * (1 - k)), won = e.t > stop[2];
      g.rect(x - 44, y - 17, 88, 34, INK, k);
      g.rect(x - 42, y - 15, 84, 30, won && Math.floor(e.t * 18) % 2 ? 0xffffff : 0xe8a83a, k);
      g.rect(x - 39, y - 12, 78, 24, 0x3a1450, k);
      for (let i = 0; i < 3; i++) {
        const X = x - 25 + i * 25, on = e.t >= stop[i];
        g.rect(X - 11, y - 11, 22, 22, 0xfff4e0, k);
        if (on) sign(g, SIGNS[got], X, y - Math.round(3 * Math.max(0, 1 - (e.t - stop[i]) / 0.1)), k);
        else for (let j = 0; j < 5; j++) g.rect(X - 8, Math.round(y - 10 + ((j * 5 + e.t * 210 + i * 7) % 19)), 16, 2, [0xff3a4a, 0xffc83a, 0x2f8a40][(j + i) % 3], 0.75 * k);
      }
      for (let i = 0; i < 12; i++) g.rect(x - 42 + i * 7, y - 15 + (i % 2 ? 0 : 28), 3, 2, (i + Math.floor(e.t * 12)) % 3 ? 0xffe9a0 : 0xff5a4a, k);
      g.glow(x, y, 60, YL, (won ? 0.55 : 0.25) * k);
    },
  });
  c.later(T, () => {
    if (!c.puppet) run.fx.pop(p.x, p.y - 70, ['777! 피해 +50%', '종! 모두 기절', '체리! 체력 회복'][got], '#ffe04a', 1.3, true);
    sfx.cue('arc_jackpot');
    if (got === 2) c.heal(30);
    const mul = got === 0 ? 1.5 : 1, o = got === 1 ? { stun: 1.8 } : {}, used = new Map<Enemy, number>(), N = 26;
    for (let i = 0; i < N; i++)
      c.later(i * 0.038, () => {
        const m = c.pick(run.camX, run.camY, 250, 26, used, 0.3), a = rand(0, TAU), d = m ? rand(0, 7) : 30 + 120 * Math.random();
        const x = (m ? m.x : p.x) + cos(a) * d, y = (m ? m.y : p.y) + sin(a) * d * 0.7, F = 0.32, big = i % 9 === 8, R = big ? 38 : 24;
        c.add(F, {
          floor: (g, e) => {
            const k = e.t / F;
            sight(g, x, y, R * (1.25 - 0.65 * k), YL, 0.75 * k, 4);
          },
          over: (g, e) => {
            const k = ease.inQuad(e.t / F), h = 210 * (1 - k);
            g.beam(x, y - h - 34, x, y - h, big ? 9 : 5, YL, 0.35);
            coin(g, x, y - h, big ? 13 : 7, Math.abs(cos(e.t * 22 + i)));
          },
          end: () => {
            const seed = rand(0, 99);
            sfx.cue('arc_coin', big ? 1 : 0.7, rand(0.92, 1.12) * (big ? 0.8 : 1));
            c.add(0.3, { over: (g, e) => pixels(g, x, y, R, e.t / e.dur, i % 3 ? YL : 0xff9a3a, seed, big ? 20 : 11) });
            run.fx.light(x, y, R * 2, 0xffb040, 0.3, 0.1);
            c.shake(big ? 4 : 1.8);
            c.area(x, y, R, (big ? 3 : 1.7) * mul, 110, o);
          },
        });
      });
  });
};
/** the maestro's trait: a fallen foe comes back as a small ball */
const loose = new WeakMap<JobCtl, number>();
export function extraBall(c: JobCtl, x: number, y: number) {
  const n = loose.get(c) ?? 0;
  if (n >= 4) return;
  loose.set(c, n + 1);
  ball(c, x, y, rand(0, TAU), { dur: 1.7, r: 4, mul: 0.85, v: 320, c: MG, quiet: true, end: () => void loose.set(c, loose.get(c)! - 1) });
}

// ---------------- walls of light ----------------
/** a point of the outline of a square of half-side r, u from 0 to 1 round it */
const rim = (r: number, u: number): [number, number] => {
  const q = ((((u % 1) + 1) % 1) * 4), i = Math.floor(q), f = (q - i) * 2 - 1;
  return i === 0 ? [f * r, -r] : i === 1 ? [r, f * r] : i === 2 ? [-f * r, r] : [-r, -f * r];
};
/** one square wall with a way through it: `open` where the gap is, `on` how far it has been drawn */
function wall(g: Gfx, x: number, y: number, r: number, open: number, on: number, c: number, k: number, w = 3) {
  const gap = 9 / (r * 8), from = open + gap, len = (1 - 2 * gap) * on;
  // side by side, so that the corners stay square
  let u = from;
  const end = from + len;
  while (u < end - 1e-6) {
    const v = Math.min(end, (Math.floor(u * 4 + 1e-6) + 1) / 4), [ax, ay] = rim(r, u + 1e-6), [bx, by] = rim(r, v - 1e-6);
    tube(g, x + ax, y + ay, x + bx, y + by, c, k, w);
    u = v;
  }
}
const RINGS: [number, number, number][] = [[62, 0.125, CY], [42, 0.625, MG], [22, 0.375, YL]];
/** three walls close round the crowd; light runs along them, and then they shut */
const neonMaze: Cast = (c) => {
  const [x, y] = c.mark, T = 3.1, R = 66, run = c.run, step = Math.max(0.4, c.tick);
  let next = 0.35;
  sfx.cue('arc_maze');
  c.add(T, {
    upd: (_dt, e) => {
      if (e.t < next) return;
      next += step;
      sfx.cue('arc_hum', 0.7, 0.9 + e.t * 0.1);
      // nobody finds the way out: they stagger, and are drawn in
      c.area(x, y, R, 0.95 * (step / 0.4), -70, { stun: 0.35 });
    },
    floor: (g, e) => {
      const k = inOut(e, 0.2, 0.1);
      g.rectBlend(Math.round(x - 62), Math.round(y - 62), 124, 124, 0x120a3a, 0.5 * k);
      for (let i = -2; i <= 2; i++) {
        g.rectBlend(Math.round(x + i * 20), Math.round(y - 62), 1, 124, VI, 0.35 * k);
        g.rectBlend(Math.round(x - 62), Math.round(y + i * 20), 124, 1, VI, 0.35 * k);
      }
    },
    over: (g, e) => {
      RINGS.forEach(([r, open, col], i) => {
        const on = ease.outCubic(clamp((e.t - i * 0.08) / 0.32, 0, 1)), flash = clamp(1 - ((e.t - 0.35 + 9) % step) / 0.14, 0, 1) * (e.t > 0.35 ? 1 : 0);
        wall(g, x, y, r, open, on, mix(col, 0xffffff, 0.5 * flash), 1, 3 + flash);
        // the light that runs the walls
        const u = open + 0.05 + (((e.t * (i % 2 ? -0.55 : 0.55) + i * 0.3) % 0.9) + 0.9) % 0.9, [ax, ay] = rim(r, u);
        g.rect(Math.round(x + ax) - 3, Math.round(y + ay) - 3, 6, 6, 0xffffff, on);
        g.glow(x + ax, y + ay, 16, col, 0.8 * on);
      });
    },
    end: () => {
      // one wall after the other falls in on the middle
      RINGS.forEach(([r, open, col], i) =>
        c.add(0.1 + i * 0.05, { over: (g, e) => wall(g, x, y, Math.max(2, r * (1 - ease.inQuad(e.t / e.dur))), open, 1, mix(col, 0xffffff, e.t / e.dur), 1, 4) }));
      c.later(0.19, () => {
        const seed = rand(0, 99);
        sfx.cue('arc_burst', 1.1, 0.85);
        c.add(0.45, { over: (g, e) => pixels(g, x, y, 84, e.t / e.dur, MG, seed, 30) });
        strike(c, x, y, 78, CY, 0.4, 0);
        run.fx.light(x, y, 170, MG, 0.8, 0.2);
        c.shake(7);
        c.area(x, y, R + 6, 4.2, 240, { stun: 0.7, crit: true });
      });
    },
  });
};

/** distance from (x, y) to a run of legs */
const toLegs = (legs: [number, number][], n: number, x: number, y: number) => {
  let d = 1e9;
  for (let i = 1; i <= n && i < legs.length; i++) {
    const [ax, ay] = legs[i - 1], [bx, by] = legs[i], L = (bx - ax) ** 2 + (by - ay) ** 2, u = L ? clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L, 0, 1) : 0;
    d = Math.min(d, hypot(x - ax - (bx - ax) * u, y - ay - (by - ay) * u));
  }
  return d;
};
/** a runner of light turns square corners from foe to foe; its wall stands behind it, and goes up all at once */
const lightRun: Cast = (c, aim) => {
  const p = c.p, run = c.run, legs: [number, number][] = [[p.x, p.y]], foes = c.chain(9, 150, 105), V = 640;
  const to = foes.length ? foes.map((e): [number, number] => [e.x, e.y]) : [1, 2, 3].map((i): [number, number] => [p.x + cos(aim) * 55 * i, p.y + sin(aim) * 55 * i + (i % 2 ? 26 : -26)]);
  to.forEach(([x, y], i) => {
    const [ax, ay] = legs[legs.length - 1];
    if (Math.abs(x - ax) > 5 && Math.abs(y - ay) > 5) legs.push(i % 2 ? [ax, y] : [x, ay]);
    legs.push([x, y]);
  });
  const len = legs.slice(1).map(([x, y], i) => hypot(x - legs[i][0], y - legs[i][1])), all = len.reduce((a, b) => a + b, 0), RUN = all / V, STAY = 1.7, met = new Set<Enemy>(), step = Math.max(0.4, c.tick);
  /** the leg it is on after going s, and where */
  const at = (s: number): [number, number, number] => {
    for (let i = 0; i < len.length; i++) {
      if (s <= len[i] || i === len.length - 1) {
        const u = len[i] ? Math.min(1, s / len[i]) : 1;
        return [i + 1, legs[i][0] + (legs[i + 1][0] - legs[i][0]) * u, legs[i][1] + (legs[i + 1][1] - legs[i][1]) * u];
      }
      s -= len[i];
    }
    return [1, p.x, p.y];
  };
  let next = RUN + 0.2, turn = 0, lamp = 0;
  sfx.cue('arc_run');
  c.add(RUN + STAY, {
    upd: (_dt, e) => {
      const [n, x, y] = at(e.t * V);
      if (e.t < RUN) {
        if (n > turn) {
          turn = n;
          sfx.cue('arc_lock', 0.5, 0.8 + n * 0.05);
        }
        c.sweepShots(x, y, 22);
        for (const q of c.foes(x, y, 16)) {
          if (met.has(q)) continue;
          met.add(q);
          c.hit(q, 3.2, cos(aim) * 40, sin(aim) * 40, { stun: 0.4 });
        }
        if (e.t >= lamp) {
          lamp = e.t + 0.06;
          run.fx.light(x, y, 40, CY, 0.25, 0.08);
        }
      } else if (e.t >= next) {
        next += step;
        for (const q of c.foes(p.x, p.y, 330)) if (toLegs(legs, legs.length, q.x, q.y) < q.r + 7) c.hit(q, 0.75 * (step / 0.4), 0, 0, { stun: 0.2 });
      }
    },
    over: (g, e) => {
      const [n, x, y] = at(e.t * V), hot = clamp((e.t - RUN - STAY + 0.25) / 0.25, 0, 1);
      for (let i = 1; i <= n; i++) {
        const [ax, ay] = legs[i - 1], [bx, by] = i === n && e.t < RUN ? [x, y] : legs[i];
        // the wall stands up from the floor: its foot, its face and its bright rim
        g.poly([ax, ay + 2, bx, by + 2, bx, by - 14, ax, ay - 14], [CY, MG][i % 2], 0.32 + 0.3 * hot, true);
        tube(g, ax, ay - 14, bx, by - 14, mix([CY, MG][i % 2], 0xffffff, hot), 1, 2 + 2 * hot);
        g.beam(ax, ay + 2, bx, by + 2, 1, [CY, MG][i % 2], 0.8);
      }
      if (e.t < RUN) {
        g.rect(Math.round(x) - 7, Math.round(y) - 13, 14, 14, INK);
        g.rect(Math.round(x) - 6, Math.round(y) - 12, 12, 12, 0xffffff);
        g.glow(x, y - 6, 30, CY, 0.5);
      }
    },
    end: () => {
      sfx.cue('arc_burst', 1.1, 1.05);
      c.shake(6);
      const n = Math.max(2, Math.min(16, Math.round(all / 30)));
      for (let i = 0; i <= n; i++) {
        const [, x, y] = at((all * i) / n), seed = rand(0, 99), col = HUE[i % 3];
        c.later(i * 0.012, () => {
          c.add(0.34, { over: (g, e) => pixels(g, x, y - 4, 32, e.t / e.dur, col, seed, 12) });
          run.fx.light(x, y, 60, col, 0.5, 0.14);
        });
      }
      for (const q of c.foes(p.x, p.y, 360)) if (toLegs(legs, legs.length, q.x, q.y) < q.r + 24) c.hit(q, 5.2, rand(-90, 90), rand(-90, 90), { crit: true, stun: 0.4 });
    },
  });
};

const CELL = 28;
/** one light across the whole floor: cyan on one side, violet in the middle, magenta on the other */
const tint = (u: number) => (u < 0 ? mix(VI, CY, Math.min(1, -u * 1.3)) : mix(VI, MG, Math.min(1, u * 1.3)));
/** the whole floor becomes his maze: it grows out from under him, waves of light run through it, and it all goes up */
const grandMaze: Cast = (c) => {
  const run = c.run, x0 = Math.round(c.p.x / CELL) * CELL, y0 = Math.round(c.p.y / CELL) * CELL, seed = Math.floor(rand(0, 999)), T = 3.9, WAVE = 0.72, FAR = 215;
  let n = 0;
  sfx.cue('arc_maze', 1.1, 0.8);
  // every post grows one wall, right or down: always a proper maze
  const walls: [number, number, number, number, number, number][] = [];
  for (let i = -9; i <= 9; i++)
    for (let j = -5; j <= 5; j++) {
      const X = x0 + i * CELL, Y = y0 + j * CELL, r = hash2(i + seed, j) < 0.5, X1 = r ? X + CELL : X, Y1 = r ? Y : Y + CELL;
      walls.push([X, Y, X1, Y1, hypot((X + X1) / 2 - x0, (Y + Y1) / 2 - y0), tint((i + j * 0.6) / 8)]);
    }
  c.add(T, {
    upd: (_dt, e) => {
      if (e.t < 0.5 + n * WAVE || n > 3) return;
      n++;
      sfx.cue('arc_hum', 1, 0.8 + n * 0.12);
      const met = new Set<Enemy>();
      c.add(0.42, {
        upd: (_d, w) => {
          const r = FAR * (w.t / w.dur);
          for (const q of c.foes(x0, y0, r)) {
            if (met.has(q)) continue;
            met.add(q);
            c.hit(q, 1.7, 0, 0, { stun: 0.55 });
          }
        },
      });
    },
    floor: (g, e) => {
      const k = inOut(e, 0.25, 0.15), on = 260 * ease.outCubic(Math.min(1, e.t / 0.6)), wave = n ? ((e.t - 0.5 - (n - 1) * WAVE) / 0.42) * FAR : -99;
      dusk(c, g, 0x0c0630, 0.42 * k);
      for (const [ax, ay, bx, by, d, col] of walls) {
        if (d > on) continue;
        const f = clamp(1 - Math.abs(d - wave) / 34, 0, 1), end = clamp((e.t - T + 0.3) / 0.3, 0, 1);
        g.beam(ax, ay, bx, by, 5, INK, 0.5 * k);
        g.beam(ax, ay, bx, by, 3 + f * 2, mix(col, 0xffffff, Math.max(f, end) * 0.8), (0.72 + 0.28 * f) * k);
        if (f > 0.05 || end) g.glowLine(ax, ay, bx, by, 11, col, 0.45 * Math.max(f, end));
        g.rect(ax - 2, ay - 2, 4, 4, f > 0.3 ? 0xffffff : mix(col, 0xffffff, 0.4), k);
      }
    },
    end: () => {
      sfx.cue('arc_burst', 1.2, 0.75);
      c.shake(9);
      run.fx.light(x0, y0, 240, VI, 0.8, 0.25);
      for (const [ax, ay, bx, by, d, col] of walls) {
        if (d > 230 || hash2(ax, by + seed) > 0.6) continue;
        const x = (ax + bx) / 2, y = (ay + by) / 2;
        c.later(d / 1500, () => c.add(0.34, { over: (g, e) => pixels(g, x, y, 24, e.t / e.dur, col, d, 7) }));
      }
      c.area(x0, y0, FAR, 5.2, 160, { crit: true, stun: 0.8 });
    },
  });
};
/** the architect's trait: a dash leaves a wall standing where it went */
export function dashWall(c: JobCtl) {
  const p = c.p, legs: [number, number][] = [[p.x, p.y], [p.x, p.y]], T = 2.2, step = Math.max(0.4, c.tick);
  let next = 0.1;
  c.add(T, {
    upd: (_dt, e) => {
      if (e.t < 0.2) legs[1] = [p.x, p.y];
      const [[ax, ay], [bx, by]] = legs;
      for (let i = 0; i <= 4; i++) c.sweepShots(ax + ((bx - ax) * i) / 4, ay + ((by - ay) * i) / 4, 9);
      if (e.t < next) return;
      next += step;
      for (const q of c.foes((ax + bx) / 2, (ay + by) / 2, 70)) if (toLegs(legs, 2, q.x, q.y) < q.r + 6) c.hit(q, 0.6 * (step / 0.4), 0, 0, { stun: 0.15 });
    },
    over: (g, e) => {
      const k = inOut(e, 0.05, 0.3), [[ax, ay], [bx, by]] = legs;
      g.poly([ax, ay + 3, bx, by + 3, bx, by - 10, ax, ay - 10], MG, 0.3 * k, true);
      tube(g, ax, ay - 10, bx, by - 10, MG, k, 2);
      tube(g, ax, ay + 3, bx, by + 3, CY, k * 0.8, 1);
    },
  });
}

/** struck down for the first time: another coin goes in */
export function resume(c: JobCtl) {
  const p = c.p, run = c.run;
  sfx.cue('arc_resume');
  run.fx.pop(p.x, p.y - 40, '한 판 더!', '#ffe04a', 1.6, true);
  c.add(0.9, {
    over: (g, e) => {
      const k = Math.min(1, e.t / 0.3), y = p.y - 60 * (1 - ease.outCubic(k)) - 10;
      if (e.t < 0.32) coin(g, p.x, y, 9, Math.abs(cos(e.t * 20)));
      const f = clamp((0.9 - e.t) / 0.4, 0, 1), s = Math.round(14 + 60 * ease.outCubic(e.t / 0.9));
      for (const [u, v, w, h] of [[-s, -s, s * 2, 2], [-s, s - 2, s * 2, 2], [-s, -s, 2, s * 2], [s - 2, -s, 2, s * 2]]) g.rect(Math.round(p.x + u), Math.round(p.y + v), w, h, YL, f);
    },
  });
  c.later(0.3, () => {
    const seed = rand(0, 99), { x, y } = p;
    c.add(0.5, { over: (g, e) => pixels(g, x, y, 90, e.t / e.dur, YL, seed, 32) });
    c.sweepShots(x, y, 120);
    c.shake(8);
    c.area(x, y, 95, 3.5, 320, { stun: 1.2 });
  });
}

export const ARCADE_BASE: [Cast, Cast] = [steelBall, neonMaze];
export const ARCADE: [Cast, Cast][] = [[multiBall, jackpotSkill], [lightRun, grandMaze]];

// ---------------- what it looks like ----------------
/** the same wall worn as an aura: one line of its own colour, no glare */
function frame(g: Gfx, x: number, y: number, r: number, open: number, c: number, k: number) {
  const gap = 0.05, end = open + 1 - gap;
  for (let u = open + gap; u < end - 1e-6; ) {
    const v = Math.min(end, (Math.floor(u * 4 + 1e-6) + 1) / 4), [ax, ay] = rim(r, u + 1e-6), [bx, by] = rim(r, v - 1e-6), X = Math.round(x + Math.min(ax, bx)), Y = Math.round(y + Math.min(ay, by));
    const w = Math.max(2, Math.round(Math.abs(bx - ax))), h = Math.max(2, Math.round(Math.abs(by - ay)));
    g.rect(X - 1, Y - 1, w + 2, h + 2, INK, 0.35 * k);
    g.rect(X, Y, w, h, mix(c, INK, 0.18), k);
    g.glowLine(x + ax, y + ay, x + bx, y + by, 6, c, 0.2 * k);
    u = v;
  }
}
/** the marquee: a square of lamps chasing each other round the cube */
export function marquee(g: Gfx, x: number, y: number, r: number, n: number, t: number, cols: number[], dir = 1) {
  for (let i = 0; i < n; i++) {
    const [u, v] = rim(r, i / n), on = (i - dir * Math.floor(t * 9)) % 4, lit = ((on % 4) + 4) % 4 === 0, c = cols[Math.floor((i / n) * cols.length) % cols.length];
    g.rect(Math.round(x + u) - 1, Math.round(y + v) - 1, 3, 3, lit ? 0xffffff : mix(c, 0x1a1030, 0.25));
    if (lit) g.glow(x + u, y + v, 7, c, 0.6);
  }
}
export function kingAura(g: Gfx, x: number, y: number, t: number) {
  const b = 0.5 + 0.5 * sin(t * 3);
  g.glow(x, y, 30, VI, 0.3 + 0.08 * b);
  frame(g, x, y, 18, 0.125 + Math.floor(t * 0.5) * 0.25, CY, 0.8);
  marquee(g, x, y, 14, 20, t, [MG, YL, CY, MG]);
  // a coin forever dropping into the slot
  const q = (t * 0.55) % 1;
  if (q < 0.62) coin(g, x, y - 34 + 14 * ease.inQuad(q / 0.62), 4.4, Math.abs(cos(t * 6)));
}
export function maestroAura(g: Gfx, x: number, y: number, t: number) {
  g.glow(x, y, 44, 0xff9a3a, 0.3);
  // the rail the balls run on, and lamps between
  g.ring(x, y, 29, 4, 0x3a1a50, 0.9);
  g.ring(x, y, 30, 1, 0xffd27a, 0.95);
  g.ring(x, y, 26, 1, MG, 0.8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - t * 0.3, on = (i + Math.floor(t * 8)) % 3 === 0, c = [YL, MG, CY][i % 3];
    g.rect(Math.round(x + cos(a) * 21) - 1, Math.round(y + sin(a) * 21) - 1, 3, 3, on ? 0xffffff : c);
    if (on) g.glow(x + cos(a) * 21, y + sin(a) * 21, 9, c, 0.6);
  }
  for (let i = 0; i < 3; i++) {
    const a = t * (2.1 + 0.25 * sin(t * 0.7 + i)) + (i * TAU) / 3;
    for (let j = 5; j > 0; j--) g.disc(x + cos(a - j * 0.1) * 28, y + sin(a - j * 0.1) * 28, 3.4 - j * 0.45, [CY, MG, YL][i], 0.5 - j * 0.07, true);
    steel(g, x + cos(a) * 28, y + sin(a) * 28, 3.8, 0xe0ecff);
  }
}
export function architectAura(g: Gfx, x: number, y: number, t: number) {
  g.glow(x, y, 48, VI, 0.36);
  // three walls that turn a quarter at a time, one after the other
  ([[29, CY], [22, MG], [15, 0x7affa0]] as const).forEach(([r, c], i) => {
    const q = t * 0.6 + i / 3, turn = Math.floor(q) + ease.inOutCubic(clamp((q % 1) * 2.4, 0, 1)), open = 0.125 + (i % 2 ? -1 : 1) * turn * 0.25;
    frame(g, x, y, r, open, c, 0.85);
    const u = open + 0.08 + ((t * 0.35 * (i % 2 ? -1 : 1) + 9) % 0.84), [ax, ay] = rim(r, u);
    g.rect(Math.round(x + ax) - 2, Math.round(y + ay) - 2, 4, 4, 0xffffff);
    g.glow(x + ax, y + ay, 11, c, 0.8);
  });
  void PI;
}
