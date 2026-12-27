// World Legacy's job: the hero, and the two he can become, the hero of legend and the demon lord.
// Same rules as the other skills (advSkills.ts): small entities that draw and strike; nothing is worn.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, angDiff, clamp, ease, hash2, lerp, mix, rand } from '../engine/math';
import { INK, cracks, crescent, dusk, front, inOut, strike } from './advArt';
import type { Cast } from './advSkills';
import type { Enemy } from './enemies';
import { Fuel, flameTongue } from './fire';
import { PK } from './fx';
import type { JobCtl } from './jobs';
import { RUNES } from './realmArt';

const { cos, sin, PI, hypot } = Math;
const WHITE = 0xffffff, GOLD = 0xffd070, SKY = 0x7ac8ff;
const VIO = 0xb04aff, CRIM = 0xff4a7a, NIGHT = 0x1a0a26;

// ---------------- the party ----------------
type Role = 0 | 1 | 2 | 3;
const COAT = [[0xd8503a, 0xffa07a], [0x6a4ad8, 0xc0a0ff], [0x3a9a4a, 0xa0f08a], [0xe0b84a, 0xfff4c8]];
/** a companion: a cube of light in the colour of the trade, and the one thing they carry */
function friend(g: Gfx, x: number, y: number, who: Role, face: number, act: number, k: number, t: number) {
  if (k <= 0.02) return;
  const [c, l] = COAT[who], s = 13, hop = Math.abs(sin(t * 7 + who * 1.7)) * 1.6, Y = y - s / 2 - hop, D = mix(c, NIGHT, 0.5);
  g.ellipse(x, y + 1, 8, 3, 0x0a0a14, 0.4 * k, true);
  g.glow(x, Y, 19, c, 0.34 * k);
  g.quad(x, Y, 0, -s / 2 - 1, -s / 2 - 1, s + 2, s + 2, D, k);
  g.quad(x, Y, 0, -s / 2, -s / 2, s, s, c, k);
  g.quad(x, Y, 0, -s / 2, -s / 2, s, 3, l, k);
  g.quad(x, Y, 0, face > 0 ? -s / 2 : s / 2 - 3, -s / 2 + 3, 3, s - 3, mix(c, NIGHT, 0.25), k);
  const hx = x + face * 8.5, hy = Y + 2;
  if (who === 0) {
    // a shield held low and an axe brought over the top
    const a = (face > 0 ? 0 : PI) + face * lerp(-1.9, 0.9, act), P = (u: number, v: number): [number, number] => [hx + cos(a) * u - sin(a) * v * face, hy + sin(a) * u + cos(a) * v * face];
    g.beam(...P(-3, 0), ...P(13, 0), 2, 0x7a4a2a, k);
    g.poly([...P(8, -1), ...P(7, 6), ...P(15, 7), ...P(14, -1)], D, k);
    g.poly([...P(9, 0), ...P(8.4, 5), ...P(14, 5.8), ...P(13, 0)], 0xe8eef8, k);
    const u = x - face * 7;
    g.poly([u - 4, Y - 3, u + 4, Y - 3, u + 4, Y + 3, u, Y + 7, u - 4, Y + 3], D, k);
    g.poly([u - 3, Y - 2, u + 3, Y - 2, u + 3, Y + 2.6, u, Y + 5.6, u - 3, Y + 2.6], l, k);
  } else if (who === 1) {
    g.beam(hx, Y + 8, hx, Y - 9, 2, 0x7a4a2a, k);
    g.quad(hx, Y - 11, PI / 4 + t, -2.8, -2.8, 5.6, 5.6, WHITE, k);
    g.glow(hx, Y - 11, 9 + 10 * act, l, 0.8 * k);
    g.poly([x - 10, Y - 5.5, x + 10, Y - 5.5, x, Y - 8], D, k);
    g.poly([x - 6, Y - 7, x + 6, Y - 7, x - face * 4, Y - 18], c, k);
    g.poly([x - 6, Y - 7, x + 0.5, Y - 7, x - face * 4, Y - 18], l, k);
  } else if (who === 2) {
    const a = face > 0 ? 0 : PI, pull = 6 * (1 - act), B = (b: number): [number, number] => [hx + cos(a + b) * 9 - cos(a) * 4, hy + sin(a + b) * 9];
    for (let i = -4; i < 4; i++) g.beam(...B(i * 0.27), ...B((i + 1) * 0.27), 2, 0xc89a5a, k);
    const [ax, ay] = B(-1.08), [bx, by] = B(1.08), nx = hx - face * pull * 0.6;
    g.line(ax, ay, nx, hy, WHITE, k);
    g.line(nx, hy, bx, by, WHITE, k);
  } else {
    g.beam(hx, Y + 8, hx, Y - 8, 2, 0xfff4c8, k);
    g.beam(hx - 3.5, Y - 6, hx + 3.5, Y - 6, 2, GOLD, k);
    g.glow(hx, Y - 7, 10 + 12 * act, 0xfff0c0, 0.7 * k);
  }
}
function arrive(c: JobCtl, x: number, y: number, who: Role) {
  const [q, l] = COAT[who];
  c.run.fx.light(x, y - 6, 36, q, 0.7, 0.16);
  c.run.fx.sparks(x, y - 6, -PI / 2, PI, 8, 100, l, WHITE, 0.3);
}
/** an arrow loosed by the archer: it goes where the foe is and through whoever stands behind */
function loose(c: JobCtl, x: number, y: number, e: Enemy, mul: number) {
  const a = Math.atan2(e.y - e.z - y, e.x - x), met = new Set<Enemy>(), P = { x, y };
  sfx.cue('lgc_arrow', 0.8);
  c.add(0.62, {
    upd: (dt) => {
      for (let i = 0; i < 2; i++) {
        P.x += cos(a) * 290 * dt;
        P.y += sin(a) * 290 * dt;
        for (const q of c.run.enemies) if (!q.dead && !met.has(q) && hypot(q.x - P.x, q.y - q.z - P.y) < q.r + 7) {
          met.add(q);
          c.hit(q, mul, cos(a) * 60, sin(a) * 60);
        }
      }
    },
    over: (g, e2) => {
      const k = clamp((0.62 - e2.t) * 6, 0, 1), p = (u: number, v: number): [number, number] => [P.x + cos(a) * u - sin(a) * v, P.y + sin(a) * u + cos(a) * v];
      g.beam(...p(-46, 0), ...p(-10, 0), 2, 0x8af07a, 0.55 * k);
      g.beam(...p(-13, 0), ...p(0, 0), 1.8, 0xf4ffe0, k);
      g.poly([...p(7, 0), ...p(-1, 3.4), ...p(1, 0), ...p(-1, -3.4)], WHITE, k);
      g.glowLine(...p(-30, 0), ...p(4, 0), 7, 0x6ae05a, 0.4 * k);
    },
  });
}
/** a spell of the mage's: the mark, then fire or ice out of the air on to it */
function spell(c: JobCtl, x: number, y: number, r: number, mul: number, fire: boolean) {
  const T = 0.3, seed = rand(0, 9), R = RUNES[fire ? 0 : 1];
  c.add(T + 0.5, {
    floor: (g, e) => {
      const k = inOut(e, 0.08, 0.35), q = clamp(e.t / T, 0, 1);
      g.ring(x, y, r * (1.2 - 0.2 * q), 2, R[1], k);
      for (const o of [0, PI / 4]) g.quad(x, y, o + e.t * (o ? 1.4 : -1.4), -r * 0.5, -r * 0.5, r, r, R[1], 0.14 * k);
    },
    over: (g, e) => {
      if (e.t < T) {
        const q = ease.inQuad(e.t / T), X = x - 46 * (1 - q), Y = y - 150 * (1 - q);
        g.glowLine(X - 16, Y - 52, X, Y, 14, R[1], 0.6);
        g.poly([X - 13, Y - 44, X + 7, Y - 3, X - 3, Y + 7], R[1], 0.7);
        if (fire) {
          g.disc(X, Y, 8.5, R[1]);
          g.disc(X + 1, Y + 1, 5.4, 0xfff0a0);
        } else {
          g.poly([X + 4, Y + 13, X + 7, Y - 4, X - 5, Y - 15, X - 5, Y + 2], R[1]);
          g.poly([X + 4, Y + 13, X + 1, Y - 3, X - 5, Y - 15, X - 5, Y + 2], WHITE);
        }
      } else if (!fire) {
        // a flower of ice where it struck
        const q = (e.t - T) / 0.5, k = clamp((1 - q) * 2.4, 0, 1), L = r * 0.8 * ease.outBack(clamp(q * 5, 0, 1));
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + seed, w = 5;
          g.poly([x + cos(a) * L, y + sin(a) * L, x - sin(a) * w + cos(a) * L * 0.35, y + cos(a) * w + sin(a) * L * 0.35, x, y], R[2], k);
          g.poly([x + cos(a) * L, y + sin(a) * L, x + sin(a) * w + cos(a) * L * 0.35, y - cos(a) * w + sin(a) * L * 0.35, x, y], R[1], k);
        }
      }
    },
  });
  c.later(T, () => {
    c.area(x, y, r, mul, 130, { stun: fire ? 0 : 0.8 });
    c.shake(3.5);
    if (fire) c.run.fx.fireball(x, y, r * 0.8, 0, 0.9);
    c.run.fx.light(x, y, r * 2.2, R[1], 0.8, 0.2);
    sfx.cue(fire ? 'lgc_burst' : 'lgc_chill');
  });
}

// ---------------- the hero ----------------
/** the sword in the stone, except that it comes up on its own, the size of a tower, under all of them */
const drawSword: Cast = (c) => {
  const [x, y] = c.mark, run = c.run, T = 0.32, OUT = 1.02, L = 118, seed = rand(0, 99) | 0;
  sfx.cue('lgc_crack');
  c.later(T, () => {
    c.area(x, y, 52, 5.4, 230, { stun: 1 });
    c.shake(10);
    run.fx.light(x, y, 150, 0xffe8a0, 1, 0.24);
    run.fx.shards(x, y, 14, 0xb8a890, 0x5a4a44, 1.8);
    run.fx.dust(x, y + 5, 14);
    strike(c, x, y, 72, GOLD, 0.4, 0);
    sfx.cue('lgc_draw');
  });
  c.later(OUT, () => {
    c.area(x, y, 68, 2, 170);
    c.shake(6);
    sfx.cue('lgc_holy');
    for (let i = 0; i < 26; i++) run.fx.spawn(PK.Star, x + rand(-9, 9), y - rand(0, L), rand(-110, 110), rand(-60, 60), rand(0.4, 0.9), i % 3 ? 0xffe490 : WHITE, { drag: 2.4 });
    c.add(0.36, { floor: (g, e) => front(g, x, y, 20 + 54 * ease.outCubic(e.t / 0.36), 22, 0xfff0c0, 1 - e.t / 0.36) });
  });
  c.add(OUT + 0.4, {
    floor: (g, e) => {
      const k = inOut(e, 0.05, 0.4);
      cracks(g, x, y, 58, 9, seed, clamp(e.t / T, 0, 1), clamp(1.4 - e.t, 0, 1), 0xffc040, k);
      g.glow(x, y, 66, GOLD, 0.4 * k);
    },
    over: (g, e) => {
      if (e.t < T) {
        g.glow(x, y, 20 + 40 * (e.t / T), 0xffe490, 0.7);
        return;
      }
      const q = ease.outBack(clamp((e.t - T) / 0.16, 0, 1)), k = clamp((OUT + 0.16 - e.t) / 0.16, 0, 1), top = y + 6 - (L - 20) * q;
      // point first, straight up; the hilt never leaves the ground
      if (e.t < T + 0.2) g.glowLine(x, y, x, top - 30, 22, 0xffe490, 0.7);
      for (const [w, d, l, m] of [[11, 0x9a5a14, 0xb87020, 0], [9.4, 0xffc040, 0xfff0b0, 3], [4.2, 0xf0a838, 0xffe08a, 9]] as const) {
        g.poly([x - w, y + 6, x - w * 0.86, top + 26, x, top + m, x, y + 9], l, k);
        g.poly([x + w, y + 6, x + w * 0.86, top + 26, x, top + m, x, y + 9], d, k);
      }
      g.beam(x, y + 5, x, top + 30, 1.6, WHITE, 0.9 * k);
      const s = ((e.t - T) * 2.2) % 1;
      g.poly([x - 8, y - s * L, x + 8, y - 9 - s * L, x + 8, y - 16 - s * L, x - 8, y - 7 - s * L], WHITE, (s * L < L * 0.72 ? 0.9 : 0) * k);
      g.glowLine(x, y, x, top, 26, GOLD, 0.13 * k);
      // the lip of broken floor it came through
      for (let i = 0; i < 7; i++) {
        const u = (i - 3) * 4.6, h = 5 + 5 * hash2(i, seed);
        g.poly([x + u - 4, y + 9, x + u - 1, y + 7 - h, x + u + 3, y + 9], i % 2 ? 0x6a5a54 : 0x8a7868, k);
      }
    },
  });
};

/** the others come when they are called: the warrior first, then the mage, then a volley */
const call: Cast = (c) => {
  const p = c.p, [x, y] = c.mark, side = x < p.x ? -1 : 1, W = { x: x - side * 30, y: y + 6 };
  sfx.cue('lgc_party');
  arrive(c, W.x, W.y, 0);
  // the warrior turns once in the middle of them
  c.add(1.05, {
    upd: (dt, e) => {
      const q = clamp((e.t - 0.22) / 0.12, 0, 1);
      W.x += (x - W.x) * q * Math.min(1, dt * 14);
      W.y += (y - W.y) * q * Math.min(1, dt * 14);
    },
    over: (g, e) => {
      const q = clamp((e.t - 0.32) / 0.3, 0, 1), k = inOut(e, 0.1, 0.25);
      friend(g, W.x, W.y + 7, 0, q > 0 && q < 1 ? (Math.floor(q * 8) % 2 ? -side : side) : side, q > 0 ? 1 : 0, k, e.t);
      if (q > 0 && e.t < 0.86) crescent(g, W.x, W.y, 48, -PI + side * (q * 7 - 3.4), -PI + side * q * 7, 17, 0xff9a6a, 1 - ease.inQuad(clamp((e.t - 0.42) / 0.44, 0, 1)));
    },
  });
  c.later(0.4, () => {
    c.area(x, y, 50, 2.5, 160, { stun: 0.5 });
    c.shake(6);
    strike(c, x, y, 50, 0xff8a5a, 0.3, 0);
    sfx.cue('lgc_cleave');
  });
  // the mage, over the caller's shoulder
  const M = { x: p.x - side * 20, y: p.y - 14 };
  c.later(0.38, () => {
    arrive(c, M.x, M.y, 1);
    c.add(1.15, { over: (g, e) => friend(g, M.x, M.y + 7, 1, side, clamp((e.t - 0.1) / 0.2, 0, 1), inOut(e, 0.1, 0.25), e.t + 1) });
    const at = c.spread(3, x, y, 100, 34, 34, 0.5).map((m) => [m.x, m.y] as [number, number]);
    while (at.length < 3) at.push([x + cos(at.length * 2.1) * 38, y + sin(at.length * 2.1) * 26]);
    at.forEach(([u, v], i) => c.later(0.1 + i * 0.12, () => spell(c, u, v, 34, 1.75, i !== 1)));
  });
  // and the archer
  const A = { x: p.x - side * 8, y: p.y + 20 };
  c.later(0.85, () => {
    arrive(c, A.x, A.y, 2);
    const used = new Map<Enemy, number>();
    c.add(1.1, { over: (g, e) => friend(g, A.x, A.y + 7, 2, side, (e.t * 9) % 1, inOut(e, 0.1, 0.25), e.t + 2) });
    for (let i = 0; i < 7; i++)
      c.later(0.14 + i * 0.1, () => {
        const m = c.pick(A.x, A.y, 260, 24, used);
        if (m) loose(c, A.x + side * 9, A.y - 5, m.e, 0.85);
      });
  });
};

// ---------------- the hero of legend ----------------
/** all four, for eight seconds, each at their own trade */
const party: Cast = (c) => {
  const shot = new Map<Enemy, number>();
  const p = c.p, D = 8.2, run = c.run;
  sfx.cue('lgc_party');
  const M = ([0, 1, 2, 3] as Role[]).map((who) => ({ who, x: p.x + [30, -26, -10, 14][who], y: p.y + [6, -16, 22, -24][who], cd: 0.4 + who * 0.22, act: 0, face: 1, to: null as Enemy | null }));
  M.forEach((m) => arrive(c, m.x, m.y, m.who));
  c.add(D, {
    upd: (dt, e) => {
      const on = e.t < D - 0.6;
      for (const m of M) {
        m.act = Math.max(0, m.act - dt * 3.4);
        m.cd -= dt;
        let hx = p.x + [30, -26, -10, 14][m.who], hy = p.y + [6, -16, 22, -24][m.who], v = 5;
        if (m.who === 0) {
          // he goes out to them and comes back
          if (!m.to || m.to.dead) m.to = c.foes(p.x, p.y, 130)[0] ?? null;
          if (m.to && on) {
            const a = Math.atan2(m.y - m.to.y, m.x - m.to.x);
            hx = m.to.x + cos(a) * (m.to.r + 13);
            hy = m.to.y + sin(a) * (m.to.r + 13);
            v = 11;
            m.face = m.to.x < m.x ? -1 : 1;
            if (m.cd <= 0 && hypot(hx - m.x, hy - m.y) < 16) {
              m.cd = 0.72;
              m.act = 1;
              const { x, y } = m.to, h = Math.atan2(y - m.y, x - m.x), ox = m.x, oy = m.y;
              c.area(x, y, 33, 1.65, 130, { stun: 0.25 });
              c.shake(2.6);
              sfx.cue('lgc_cleave', 0.8);
              c.add(0.24, { over: (g, q) => crescent(g, ox, oy, 38, h - 1.5 + q.t * 4, h - 0.4 + q.t * 9, 12, 0xff9a6a, 1 - ease.inQuad(q.t / 0.24)) });
              m.to = null;
            }
          }
        }
        m.x += (hx - m.x) * Math.min(1, dt * v);
        m.y += (hy - m.y) * Math.min(1, dt * v);
        if (!on || m.cd > 0) continue;
        if (m.who === 1) {
          m.cd = 1.25;
          m.act = 1;
          const at = c.spread(2, p.x, p.y, 190, 36, 60, 0.4);
          at.forEach((q, i) => spell(c, q.x, q.y, 36, 1.7, (Math.floor(e.t) + i) % 2 === 0));
          if (at[0]) m.face = at[0].x < m.x ? -1 : 1;
        } else if (m.who === 2) {
          const q = c.pick(m.x, m.y, 250, 24, shot);
          m.cd = 0.36;
          if (q) {
            m.act = 1;
            m.face = q.x < m.x ? -1 : 1;
            loose(c, m.x + m.face * 8, m.y - 5, q.e, 0.85);
          }
        } else if (m.who === 3) {
          m.cd = 1.5;
          m.act = 1;
          c.heal(3);
          c.sweepShots(p.x, p.y, 34);
          c.area(p.x, p.y, 46, 0.8, 90);
          sfx.cue('lgc_heal');
          for (let i = 0; i < 6; i++) run.fx.spawn(PK.Mote, p.x + rand(-10, 10), p.y + rand(-4, 8), 0, rand(-46, -24), rand(0.5, 0.8), 0xfff0a0, { c2: WHITE });
          c.add(0.4, { floor: (g, q) => g.ring(p.x, p.y, 10 + 38 * ease.outCubic(q.t / 0.4), 3 * (1 - q.t / 0.4) + 0.5, 0xfff0a0, 1 - q.t / 0.4) });
        }
      }
    },
    over: (g, e) => {
      const k = inOut(e, 0.25, 0.5);
      for (const m of M) friend(g, m.x, m.y + 7, m.who, m.face, m.who === 0 ? 1 - m.act : m.act, k, e.t + m.who);
    },
  });
};

/** the holy sword at its full length: the hilt stays in the hand however far the blade runs */
function greatBeam(g: Gfx, x: number, y: number, a: number, len: number, k: number) {
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
  for (const [m, w, col] of [[0, 25, 0xc87818], [1, 22, 0xffc040], [2, 14, 0xffec9a], [3, 6, WHITE]] as const) g.poly([...P(24, -w), ...P(len - 30, -w * 0.92), ...P(len - m * 3, 0), ...P(len - 30, w * 0.92), ...P(24, w)], col, k);
  // the guard: two swept arms and a blue stone
  for (const s of [-1, 1]) {
    g.poly([...P(13, 0), ...P(14, s * 32), ...P(27, s * 46), ...P(31, s * 41), ...P(29, s * 14), ...P(30, 0)], 0x9a5a14, k);
    g.poly([...P(15.4, 0), ...P(16.4, s * 31), ...P(27, s * 42.5), ...P(26.6, s * 13), ...P(27.4, 0)], s < 0 ? 0xfff0c0 : 0xffc858, k);
  }
  g.beam(...P(2, 0), ...P(17, 0), 6, 0x7a4a18, k);
  g.beam(...P(3, 0), ...P(16, 0), 3.4, 0xffd880, k);
  g.quad(...P(21.5, 0), a + PI / 4, -5, -5, 10, 10, 0x1a4a9a, k);
  g.quad(...P(21.5, 0), a + PI / 4, -3.4, -3.4, 6.8, 6.8, 0x9ae0ff, k);
}
/** the holy sword let out to its full length, held up, and brought down once */
const unsealed: Cast = (c) => {
  const p = c.p, run = c.run, UP = 0.62, FALL = 0.14, L = 262, W = 30, dir = () => c.facing.a;
  let a = dir(), down = false;
  sfx.cue('lgc_unseal');
  c.add(UP + FALL + 0.62, {
    upd: (dt, e) => {
      if (e.t < UP) {
        a = dir();
        if (Math.random() < dt * 60) {
          const b = rand(0, TAU), d = rand(26, 60);
          run.fx.spawn(PK.Mote, p.x + cos(b) * d, p.y - 20 + sin(b) * d, -cos(b) * d * 2.4, -sin(b) * d * 2.4, 0.38, Math.random() < 0.5 ? GOLD : WHITE);
        }
      }
      if (!down && e.t >= UP + FALL) {
        down = true;
        const x = p.x, y = p.y, ca = cos(a), sa = sin(a);
        for (const q of run.enemies) {
          if (q.dead) continue;
          const u = (q.x - x) * ca + (q.y - y) * sa, v = (q.y - y) * ca - (q.x - x) * sa;
          if (u > -8 && u < L + q.r && Math.abs(v) < W + q.r) c.hit(q, 8.6, -sa * Math.sign(v) * 190, ca * Math.sign(v) * 190, { stun: 0.7 });
        }
        c.shake(14);
        if (!c.puppet) {
          run.flash(0.16, 0xfff4d0);
          run.hitstop(0.07);
        }
        sfx.cue('lgc_smite');
        // the ground splits along it, from the hand outward
        for (let i = 0; i < 7; i++)
          c.later(0.05 + i * 0.035, () => {
            const X = x + ca * (30 + i * 36), Y = y + sa * (30 + i * 36);
            c.area(X, Y, 34, 1.6, 120);
            run.fx.light(X, Y, 70, 0xffe490, 0.8, 0.16);
            run.fx.shards(X, Y, 4, 0xffe490, 0x8a6a4a, 1.4);
            c.add(0.4, {
              over: (g, q) => {
                const f = q.t / 0.4, h = 58 * ease.outCubic(Math.min(1, f * 3)) * (1 - ease.inQuad(f)), w = 13 * (1 - f * 0.5);
                g.poly([X - w, Y, X, Y - h, X + w, Y, X, Y + 5], GOLD);
                g.poly([X - w * 0.5, Y, X, Y - h * 0.86, X + w * 0.5, Y, X, Y + 3], WHITE);
                g.glow(X, Y - h * 0.3, 34, GOLD, 0.5 * (1 - f));
              },
            });
          });
      }
    },
    floor: (g, e) => {
      const ca = cos(a), sa = sin(a), k = inOut(e, 0.15, 0.45), x = p.x, y = p.y;
      dusk(c, g, 0x1a1408, 0.3 * k * (e.t < UP ? 1 : 0.5));
      const q = clamp(e.t / UP, 0, 1), l = L * ease.outCubic(q), P = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
      if (e.t < UP + FALL) {
        g.poly([...P(8, -W), ...P(l, -W), ...P(l, W), ...P(8, W)], GOLD, 0.16 * k, true);
        for (const s of [-1, 1]) g.beam(...P(8, s * W), ...P(l, s * W), 1.6, GOLD, 0.8 * k);
      } else {
        const f = 1 - clamp((e.t - UP - FALL) / 0.6, 0, 1);
        for (const [m, col] of [[1, 0x2a1a0a], [0.6, 0xffb040], [0.25, WHITE]] as const) g.poly([...P(4, 0), ...P(26, -10 * m), ...P(L * 0.8, -7 * m), ...P(L, 0), ...P(L * 0.8, 7 * m), ...P(26, 10 * m)], col, f);
      }
    },
    over: (g, e) => {
      // raised over the head, then the whole length of it comes round in a blink
      const rise = ease.outCubic(clamp(e.t / 0.45, 0, 1)), f = ease.inQuad(clamp((e.t - UP) / FALL, 0, 1)), lift = -PI / 2, turn = angDiff(lift, a), b = lift + turn * f, len = L * (0.25 + 0.45 * rise + 0.3 * f), k = clamp((UP + FALL + 0.34 - e.t) / 0.3, 0, 1) * clamp(e.t * 10, 0, 1), ox = p.x, oy = p.y - 6;
      if (e.t > UP && e.t < UP + FALL + 0.06) {
        const s = lift + turn * Math.max(0, f - 0.45);
        for (let i = 0; i < 9; i++) {
          const b0 = lerp(s, b, i / 9), b1 = lerp(s, b, (i + 1) / 9);
          g.poly([ox + cos(b0) * 30, oy + sin(b0) * 30, ox + cos(b0) * len, oy + sin(b0) * len, ox + cos(b1) * len, oy + sin(b1) * len, ox + cos(b1) * 30, oy + sin(b1) * 30], GOLD, 0.1 + (0.45 * i) / 9, true);
        }
      }
      if (k > 0) {
        g.glowLine(ox, oy, ox + cos(b) * len, oy + sin(b) * len, 34, GOLD, 0.45 * k);
        greatBeam(g, ox, oy, b, len, k);
      }
      if (e.t < UP) g.glow(ox, oy, 40 * rise, 0xfff0c0, 0.6);
    },
  });
};

// ---------------- the demon lord ----------------
/** a gauntlet comes up behind them, open, as high as a house, and makes a fist */
const grasp: Cast = (c) => {
  const [x, y] = c.mark, run = c.run, R = 62, T = 0.78;
  let pull = 0.22, shut = false;
  sfx.cue('lgc_grasp');
  const fold = (t: number) => ease.inCubic(clamp((t - 0.44) / (T - 0.44), 0, 1)), up = (t: number, dur: number) => ease.outBack(clamp(t / 0.34, 0, 1)) * (1 - ease.inQuad(clamp((t - dur + 0.26) / 0.26, 0, 1)));
  /** one plate of the armour, flat: rim, body, a lit edge above and a crimson seam below */
  const plate = (g: Gfx, u: number, v: number, w: number, h: number, k: number, seam = true) => {
    if (h < 1.5) return;
    g.rectBlend(u - w / 2 - 1.5, v - 1.5, w + 3, h + 3, 0x08040e, k);
    g.rectBlend(u - w / 2, v, w, h, 0x3a1c54, k);
    g.rectBlend(u + w * 0.14, v, w * 0.36, h, 0x281040, k);
    g.rectBlend(u - w / 2, v, w, Math.min(3, h), 0x8a4ac0, k);
    if (seam && h > 7) g.rectBlend(u - w / 2, v + h - 2, w, 2, CRIM, 0.9 * k);
  };
  const LEN = [44, 54, 52, 42];
  c.add(T + 0.62, {
    upd: (dt, e) => {
      if (e.t < T && (pull -= dt) <= 0) {
        pull = 0.17;
        c.area(x, y, R + 8, 0.65, -130, { stun: 0.3, quiet: true });
      }
      if (!shut && e.t >= T) {
        shut = true;
        c.area(x, y, 56, 7.4, 60, { stun: 0.9 });
        c.shake(11);
        run.fx.light(x, y, 120, VIO, 1, 0.24);
        run.fx.shards(x, y, 12, 0x8a3ad0, NIGHT, 1.6);
        strike(c, x, y, 82, CRIM, 0.42, 0);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU;
          run.fx.flame(x + cos(a) * 34, y + 4 + sin(a) * 24, cos(a) * rand(60, 140), sin(a) * rand(40, 90) - 30, rand(0.3, 0.55), rand(3, 5.5), Fuel.Night, { heat: 1.1, drag: 3.6 });
        }
        sfx.cue('lgc_crush');
      }
    },
    floor: (g, e) => {
      const o = up(e.t, e.dur), k = inOut(e, 0.08, 0.2), q = fold(e.t), dy = (1 - o) * 60;
      g.ellipse(x, y + 46, 46, 13, 0x08040e, 0.7 * k, true);
      g.glow(x, y, 80, VIO, 0.34 * k);
      g.ring(x, y, R, 1.6, CRIM, 0.6 * k * (1 - q));
      // the open palm, behind them; its fingers stand straight up until they fold
      for (let i = 0; i < 4; i++) {
        const u = x - 28.5 + i * 19, L = lerp(LEN[i], 15, q), top = y - 14 - L + dy;
        for (let j = 0; j < 3; j++) {
          const h = L / 3;
          plate(g, u, top + j * h, 15 - (2 - j) * 1.2, h - 1, k, j < 2);
        }
        if (q < 0.6) g.poly([u - 6, top + 1, u, top - 11, u + 6, top + 1], 0xffa0c0, k);
      }
      plate(g, x, y - 14 + dy, 76, 48, k, false);
      g.rectBlend(x - 27, y - 4 + dy, 54, 28, 0x1a0a2a, k);
      g.glow(x, y + 10 + dy, 40, VIO, 0.4 * k);
      plate(g, x, y + 34 + dy, 56, 13, k);
      plate(g, x, y + 46 + dy, 64, 9, k);
    },
    over: (g, e) => {
      const o = up(e.t, e.dur), q = fold(e.t), k = inOut(e, 0.08, 0.2), dy = (1 - o) * 60, j = q >= 1 ? sin(e.t * 80) * 1.6 * Math.exp(-(e.t - T) * 8) : 0;
      // the fingers come down in front of them
      if (q > 0) for (let i = 0; i < 4; i++) {
        const u = x - 28.5 + i * 19 + j, L = 40 * q, y0 = y - 28 + dy;
        plate(g, u, y0, 16, L * 0.55, k);
        plate(g, u, y0 + L * 0.55, 15.4, L * 0.45, k);
        g.poly([u - 6, y0 + L, u, y0 + L + 8 * q, u + 6, y0 + L], 0xffa0c0, k);
      }
      // and the thumb goes across them
      const a = lerp(-2.35, 0.04, q), px = x - 40 + 6 * q + j, py = y + 18 + dy + 2 * q;
      for (let i = 0; i < 2; i++) {
        const L = 24, bx = px + cos(a) * i * L, by = py + sin(a) * i * L;
        g.quad(bx, by, a, -1.5, -8.5, L + 3, 17, 0x08040e, k);
        g.quad(bx, by, a, 0, -7, L, 14, 0x3a1c54, k);
        g.quad(bx, by, a, 0, -7, L, 3, 0x8a4ac0, k);
        g.quad(bx, by, a, L - 2, -7, 2, 14, CRIM, 0.9 * k);
      }
      const tx = px + cos(a) * 49, ty = py + sin(a) * 49;
      g.poly([tx - sin(a) * 6, ty + cos(a) * 6, tx + cos(a) * 11, ty + sin(a) * 11, tx + sin(a) * 6, ty - cos(a) * 6], 0xffa0c0, k);
      if (q >= 1 && e.t < T + 0.1) g.disc(x, y, 24 * (1 - (e.t - T) / 0.1), WHITE);
    },
  });
};

/** a black flame: it flies to somebody and bites; `more` lets it go on once from there */
export function wisp(c: JobCtl, x: number, y: number, mul: number, more = 0) {
  const run = c.run, P = { x, y, a: rand(0, TAU) };
  let to: Enemy | null = null, hit = false;
  sfx.cue('lgc_wisp', 0.6);
  c.add(1.6, {
    upd: (dt, e) => {
      if (hit) return;
      if (!to || to.dead) {
        to = null;
        let bd = 190;
        for (const q of run.enemies) {
          const d = hypot(q.x - P.x, q.y - P.y);
          if (!q.dead && !q.untouchable() && d < bd) { bd = d; to = q; }
        }
      }
      if (to) P.a += angDiff(P.a, Math.atan2(to.y - to.z - P.y, to.x - P.x)) * Math.min(1, dt * (4 + e.t * 22));
      const v = 130 + e.t * 260;
      P.x += cos(P.a) * v * dt;
      P.y += sin(P.a) * v * dt;
      if (Math.random() < dt * 60) run.fx.spawn(PK.Ember, P.x, P.y, rand(-14, 14), rand(-40, -10), rand(0.25, 0.5), Math.random() < 0.5 ? VIO : 0x4a1a7a, { c2: NIGHT });
      if (to && hypot(to.x - P.x, to.y - to.z - P.y) < to.r + 6) {
        hit = true;
        e.t = e.dur;
        c.area(P.x, P.y, 24, mul, 70);
        flareUp(c, P.x, P.y, 24);
        if (more > 0) wisp(c, P.x, P.y, mul * 0.7, more - 1);
      }
    },
    over: (g, e) => {
      const k = clamp((e.dur - e.t) * 4, 0, 1), ca = cos(P.a), sa = sin(P.a);
      for (const [r, col] of [[6.4, NIGHT], [5.2, VIO], [2.8, 0xf0c0ff]] as const) {
        g.poly([P.x - sa * r, P.y + ca * r, P.x - ca * r * 3.2 + sin(e.t * 30) * 2, P.y - sa * r * 3.2, P.x + sa * r, P.y - ca * r], col, k);
        g.disc(P.x, P.y, r, col, k);
      }
      g.glow(P.x, P.y, 18, VIO, 0.5 * k);
    },
  });
}
/** violet fire opening and going out */
function flareUp(c: JobCtl, x: number, y: number, r: number) {
  const seed = rand(0, 99), fx = c.run.fx;
  fx.light(x, y, r * 2, VIO, 0.9, 0.18);
  fx.fireball(x, y, r * 0.72, Fuel.Night, 0.7);
  sfx.cue('lgc_black', 0.8);
  c.add(0.42, {
    floor: (g, e) => front(g, x, y, r * (0.4 + 0.8 * ease.outCubic(e.t / 0.42)), r * 0.35, VIO, 1 - e.t / 0.42),
    over: (g, e) => {
      const q = e.t / 0.42, h = ease.outCubic(Math.min(1, q * 3.4)) * (1 - ease.inQuad(q));
      flameTongue(g, x, y + 5, r * 0.95, r * 1.9 * h, e.t, seed, Fuel.Night);
    },
  });
}

/** his castle comes up out of the floor round him; its towers fire until it falls */
const castle: Cast = (c) => {
  const p = c.p, run = c.run, x = p.x, y = p.y, D = 7, IN = 0.55, DOWN = 6.1;
  const TW = [[-92, 4, 0.86, 34], [92, 4, 0.86, 34], [-46, -20, 0.92, 36], [46, -20, 0.92, 36], [0, -30, 1.2, 42]] as const;
  const cd = TW.map((_, i) => IN + 0.25 + i * 0.16), used = new Map<Enemy, number>(), lit = TW.map(() => 0);
  sfx.cue('lgc_castle');
  c.shake(8);
  TW.forEach(([u, v], i) => c.later(0.1 + i * 0.07, () => {
    run.fx.dust(x + u, y + v, 6);
    c.area(x + u, y + v, 34, 1.7, 150, { stun: 0.4 });
  }));
  const rise = (e: { t: number }, i: number) => ease.outBack(clamp((e.t - i * 0.06) / IN, 0, 1)) * (1 - ease.inQuad(clamp((e.t - DOWN - i * 0.05) / 0.5, 0, 1)));
  c.add(D, {
    upd: (dt, e) => {
      if (e.t > DOWN - 0.1) return;
      TW.forEach(([u, v, , h], i) => {
        lit[i] = Math.max(0, lit[i] - dt * 3);
        if ((cd[i] -= dt) > 0) return;
        cd[i] = i === 4 ? 0.62 : 0.86;
        const X = x + u, Y = y + v - h * 0.86, m = c.pick(p.x, p.y, 230, 26, used, 0.4);
        if (!m) return;
        lit[i] = 1;
        const T = 0.4, tx = m.x, ty = m.y, r = i === 4 ? 33 : 26;
        sfx.cue('lgc_wisp', 0.8);
        c.add(T, {
          over: (g, q) => {
            const f = q.t / T, bx = lerp(X, tx, f), by = lerp(Y, ty, f) - sin(f * PI) * 26, f0 = Math.max(0, f - 0.2), cx = lerp(X, tx, f0), cy = lerp(Y, ty, f0) - sin(f0 * PI) * 26, R = i === 4 ? 7.5 : 5.6;
            g.glowLine(cx, cy, bx, by, 14, VIO, 0.6);
            g.beam(cx, cy, bx, by, R * 0.9, 0x6a1ab0, 0.8);
            for (const [s, col] of [[1.25, NIGHT], [1, VIO], [0.5, 0xf4d0ff]] as const) g.disc(bx, by, R * s, col);
          },
          floor: (g, q) => g.ring(tx, ty, r * (1.3 - 0.3 * (q.t / T)), 1.6, CRIM, q.t / T),
          end: () => {
            c.area(tx, ty, r, i === 4 ? 1.75 : 1.2, 90);
            flareUp(c, tx, ty, r);
            c.shake(i === 4 ? 3.4 : 1.8);
          },
        });
      });
    },
    floor: (g, e) => {
      const k = inOut(e, 0.3, 0.5);
      dusk(c, g, 0x1a0628, 0.3 * k);
      g.glow(x, y - 20, 150, 0x8a2ae0, 0.2 * k);
      // the wall between the towers, then the towers, farthest first
      const w = rise(e, 2);
      const wall = (x0: number, y0: number, x1: number, y1: number, h: number) => {
        const H = h * w;
        if (H < 2) return;
        g.poly([x + x0, y + y0, x + x0, y + y0 - H, x + x1, y + y1 - H, x + x1, y + y1], 0x241038, k);
        for (let j = 0; j < 5; j++) {
          const f = (j + 0.5) / 5, u = lerp(x0, x1, f), v = lerp(y0, y1, f) - H;
          g.rectBlend(x + u - 3, y + v - 5, 6, 6, 0x241038, k);
        }
        g.beam(x + x0, y + y0 - H, x + x1, y + y1 - H, 1.6, 0x7a3ab0, k);
      };
      wall(-46, -20, 0, -30, 20);
      wall(46, -20, 0, -30, 20);
      wall(-92, 4, -46, -20, 17);
      wall(92, 4, 46, -20, 17);
      for (const i of [4, 2, 3, 0, 1]) {
        const [u, v, s, h] = TW[i], q = rise(e, i), H = h * q, W = 13 * s, X = x + u, Y = y + v, side = u > 0 ? -1 : 1;
        if (H < 2) continue;
        g.ellipse(X, Y + 1, W * 1.5, 5 * s, 0x08040e, 0.6 * k, true);
        g.rectBlend(X - W - 1, Y - H, W * 2 + 2, H, 0x08040e, k);
        g.rectBlend(X - W, Y - H, W * 2, H, 0x34184a, k);
        g.rectBlend(side > 0 ? X - W : X + W * 0.4, Y - H, W * 0.6, H, 0x241038, k);
        g.rectBlend(side > 0 ? X + W - 3 : X - W, Y - H, 3, H, 0x6a349a, k);
        // the crown of it, and the roof on the keep
        g.rectBlend(X - W - 4, Y - H - 6, W * 2 + 8, 7, 0x08040e, k);
        g.rectBlend(X - W - 3, Y - H - 5, W * 2 + 6, 5, 0x5a2a80, k);
        for (let j = 0; j < 3; j++) g.rectBlend(X - W - 3 + j * (W + 0.4), Y - H - 10, W * 0.62, 5, 0x5a2a80, k);
        g.poly([X - W * 0.86, Y - H - 9, X, Y - H - 9 - 26 * s * q, X + W * 0.86, Y - H - 9], 0x1a0a26, k);
        g.poly([X, Y - H - 9, X, Y - H - 9 - 26 * s * q, X + W * 0.86 * side, Y - H - 9], 0x4a2068, k);
        // one tall window, lit from inside
        const wy = Y - H * 0.86, l = 0.65 + 0.35 * sin(e.t * 9 + i) + lit[i];
        g.poly([X - 3.4 * s, wy + 9 * s, X - 3.4 * s, wy, X, wy - 6 * s, X + 3.4 * s, wy, X + 3.4 * s, wy + 9 * s], mix(CRIM, 0xffd0e8, clamp(lit[i], 0, 1)), k);
        g.glow(X, wy + 2, 17 * s + 16 * lit[i], CRIM, 0.4 * Math.min(1.6, l) * k);
      }
    },
  });
  c.later(DOWN + 0.25, () => {
    sfx.cue('lgc_fall');
    c.shake(10);
    TW.forEach(([u, v], i) => c.later(i * 0.05, () => {
      c.area(x + u, y + v, 52, 2.1, 190, { stun: 0.4 });
      flareUp(c, x + u, y + v, 38);
      run.fx.shards(x + u, y + v - 20, 9, 0x6a349a, NIGHT, 1.7);
      run.fx.dust(x + u, y + v, 7);
    }));
    c.area(x, y, 70, 2.1, 190);
  });
};

export const LEGACY_BASE: [Cast, Cast] = [drawSword, call];
export const LEGACY: [Cast, Cast][] = [[party, unsealed], [grasp, castle]];

// ---------------- the trait ----------------
/** every level gained: a wave, some health, and the numbers of an old game going up */
export function levelUp(c: JobCtl) {
  const p = c.p, run = c.run, adv = c.def.adv, R = adv === 1 ? 118 : 82, col = adv === 2 ? VIO : GOLD;
  if (p.dead) return;
  c.heal(adv === 1 ? 20 : 12);
  c.area(p.x, p.y, R, adv === 1 ? 3.4 : 2.1, 200, { stun: 0.4 });
  c.sweepShots(p.x, p.y, R);
  sfx.cue('lgc_level');
  run.fx.pop(p.x, p.y - 30, '레벨 업!', adv === 2 ? '#f0b0ff' : '#ffe490', 1.2, true);
  c.add(0.6, {
    floor: (g, e) => {
      const q = e.t / 0.6;
      front(g, p.x, p.y, 12 + (R - 12) * ease.outCubic(q), 26, col, 1 - q);
    },
    over: (g, e) => {
      // the column of light every hero knows
      const q = e.t / 0.6, w = 15 * ease.outBack(clamp(q * 4, 0, 1)) * (1 - ease.inQuad(q));
      for (let i = 0; i < 7; i++) g.rectBlend(p.x - w, p.y + 8 - (i + 1) * 13, w * 2, 13, col, 0.36 * (1 - i / 7) * (1 - q));
      for (let i = 0; i < 6; i++) {
        const u = (hash2(i, 3) - 0.5) * 30, h = ((e.t * 1.9 + hash2(i, 8)) % 1) * 62;
        g.poly([p.x + u - 3.4, p.y + 2 - h, p.x + u, p.y - 3 - h, p.x + u + 3.4, p.y + 2 - h, p.x + u, p.y - h], WHITE, 1 - q);
      }
    },
  });
}

// ---------------- what it looks like ----------------
/** a circle of courage on the ground, and the arrows of a level gained climbing either side of him */
export function heroAura(g: Gfx, x: number, y: number, t: number) {
  g.glow(x, y, 32, SKY, 0.34 + 0.06 * sin(t * 3));
  g.ellipse(x, y + 9, 23, 8.5, 0x1a3a7a, 0.45, true);
  for (const [r, c] of [[23, 0x3a7ad0], [18.5, 0xc8ecff]] as const)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU, b = ((i + 1) / 28) * TAU;
      g.beam(x + cos(a) * r, y + 9 + sin(a) * r * 0.37, x + cos(b) * r, y + 9 + sin(b) * r * 0.37, 1.5, c, 0.95);
    }
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const q = (t * 0.7 + i / 3 + (s > 0 ? 0.16 : 0)) % 1, X = x + s * 19, Y = y + 8 - q * 27, k = sin(q * PI) ** 0.7, w = 4.6;
      g.poly([X - w, Y + 2.4, X, Y - 2.6, X, Y + 1, X - w, Y + 6], i % 2 ? 0xffe08a : 0xc8ecff, k);
      g.poly([X + w, Y + 2.4, X, Y - 2.6, X, Y + 1, X + w, Y + 6], i % 2 ? GOLD : SKY, k);
    }
}
/** the sword of legend stands in light behind him, and the four companions' colours go round */
export function legendAura(g: Gfx, x: number, y: number, t: number) {
  const b = 0.5 + 0.5 * sin(t * 2.4), top = y - 47 + sin(t * 1.6) * 1.2, foot = y + 6;
  g.glow(x, y - 8, 46, GOLD, 0.34 + 0.06 * b);
  g.glowLine(x, y + 4, x, y - 44, 15, GOLD, 0.2 + 0.08 * b);
  for (const [w, l, d, m] of [[8, 0xb87020, 0x9a5a14, 0], [6.6, 0xfff0b0, 0xffc040, 2], [2.4, WHITE, 0xffe08a, 6]] as const) {
    g.poly([x - w, foot, x - w * 0.86, top + 13, x, top + m, x, foot], l);
    g.poly([x + w, foot, x + w * 0.86, top + 13, x, top + m, x, foot], d);
  }
  const s = (t * 0.5) % 1.8;
  if (s < 1) g.poly([x - 6, foot - s * 40, x + 6, foot - 6 - s * 40, x + 6, foot - 10 - s * 40, x - 6, foot - 4 - s * 40], WHITE, 0.85);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU, c = ((i + 1) / 30) * TAU;
    g.beam(x + cos(a) * 27, y + 9 + sin(a) * 10, x + cos(c) * 27, y + 9 + sin(c) * 10, 2, i % 5 ? 0xffc858 : WHITE, 0.95);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + t * 0.9, X = x + cos(a) * 31, Y = y - 2 + sin(a) * 25, [c, l] = COAT[i];
    for (let j = 4; j > 0; j--) g.disc(x + cos(a - j * 0.12) * 31, y - 2 + sin(a - j * 0.12) * 25, 2.8 - j * 0.45, c, 0.5 - j * 0.09, true);
    g.quad(X, Y, 0, -3.6, -3.6, 7.2, 7.2, mix(c, NIGHT, 0.45));
    g.quad(X, Y, 0, -2.6, -2.6, 5.2, 5.2, c);
    g.quad(X, Y, 0, -2.6, -2.6, 5.2, 1.8, l);
    g.glow(X, Y, 10, c, 0.55);
  }
}
/** black fire standing round him, and a broken crown of it overhead */
export function lordAura(g: Gfx, x: number, y: number, t: number) {
  g.glow(x, y, 50, VIO, 0.36);
  g.ellipse(x, y + 9, 27, 11, 0x12061c, 0.6, true);
  // fire all round the foot of him, the near side of it low
  for (const far of [true, false])
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) / 3, X = x + u * 23, Y = y + 9 + (far ? -1 : 1) * 7 * Math.sqrt(1 - u * u * 0.96), H = far ? 20 + 9 * hash2(i, 5) : 8 + 3 * hash2(i, 9);
      flameTongue(g, X, Y + 1, far ? 9 : 7, H, t * 0.7, i + (far ? 3 : 40), Fuel.Night, 0, 0.35);
    }
  // the crown: five separate points hanging in the air
  const cy = y - 23 + sin(t * 2.2);
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * 6, h = [7, 9, 13, 9, 7][i], d = Math.abs(i - 2) * -1.4;
    g.poly([x + u - 3.2, cy + d + 3, x + u, cy + d - h - 1.4, x + u + 3.2, cy + d + 3, x + u, cy + d + 5], INK);
    g.poly([x + u - 2.1, cy + d + 2.4, x + u, cy + d - h, x + u, cy + d + 3.6], 0xff8ab0);
    g.poly([x + u + 2.1, cy + d + 2.4, x + u, cy + d - h, x + u, cy + d + 3.6], 0xa03ad0);
  }
  g.glow(x, cy, 18, CRIM, 0.3);
  for (let i = 0; i < 3; i++) {
    const q = (t * 0.6 + i / 3) % 1;
    g.quad(x + (hash2(i, 6) - 0.5) * 44, y + 6 - q * 38, t * 3, -1.4, -1.4, 2.8, 2.8, i % 2 ? CRIM : VIO, sin(q * PI));
  }
}
