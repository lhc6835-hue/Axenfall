// Skills of the advanced storm callers (thunder, magnetism) and necromancers (the host, the reaper). See advSkills.ts
// for the rules.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, angDiff, clamp, ease, hash2, mix, rand } from '../engine/math';
import { INK, crescent, front, horn, inOut, rays, strike } from './advArt';
import type { Cast } from './advSkills';
import type { Enemy } from './enemies';
import { Fuel, flameTongue, tileNoise, flowNoise } from './fire';
import { arcBolt } from './aura';
import { PK } from './fx';
import type { JobCtl } from './jobs';
import { boltLine, scorched, wake } from './skillArt';

const { cos, sin, PI, hypot } = Math;

const view = (g: Gfx, x: number, y: number, rx: number, up: number, down = up): [number, number, number, number] => [
  Math.max(Math.floor(x - rx), Math.ceil(-g.ox)), Math.min(Math.ceil(x + rx), Math.floor(g.w - g.ox) - 1),
  Math.max(Math.floor(y - up), Math.ceil(-g.oy)), Math.min(Math.ceil(y + down), Math.floor(g.h - g.oy) - 1),
];

// ---------------- storm caller → thunder emperor ----------------
const VOLT = [0x1c1450, 0x5a3cf0, 0xa08cff, 0xe6e0ff];

/** a bolt held still: one path that keeps its shape for a few frames, thick at the root and forked on the way */
function heldBolt(g: Gfx, x0: number, y0: number, x1: number, y1: number, w: number, seed: number, c: number, k: number) {
  const d = hypot(x1 - x0, y1 - y0) || 1, n = Math.max(4, Math.round(d / 13)), nx = -(y1 - y0) / d, ny = (x1 - x0) / d, P: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, o = i && i < n ? (hash2(i, seed) - 0.5) * d * 0.2 * (0.4 + 0.6 * sin(u * PI)) * (d > 60 ? 0.6 : 1) : 0;
    P.push([x0 + (x1 - x0) * u + nx * o, y0 + (y1 - y0) * u + ny * o]);
  }
  for (const [q, col, a] of [[2.1, VOLT[0], 0.5], [1.35, c, 0.9], [0.6, 0xffffff, 1]] as const)
    for (let i = 0; i < n; i++) g.beam(...P[i], ...P[i + 1], Math.max(0.8, w * q * (1 - (i / n) * 0.45)), col, a * k);
  for (let i = 1; i < n; i++) {
    if (hash2(seed, i) > 0.4) continue;
    let a = Math.atan2(y1 - y0, x1 - x0) + (hash2(i, seed + 5) > 0.5 ? 0.8 : -0.8), [bx, by] = P[i];
    for (let j = 0; j < 3; j++) {
      const L = 7 + 9 * hash2(i + j, seed), ex = bx + cos(a) * L, ey = by + sin(a) * L;
      g.beam(bx, by, ex, ey, w * (0.5 - j * 0.13), j ? c : 0xffffff, 0.9 * k);
      bx = ex;
      by = ey;
      a += (hash2(j + 3, seed + i) - 0.5) * 1.4;
    }
  }
  g.glowLine(x0, y0, x1, y1, w * 5, c, 0.34 * k);
}
/** lightning comes down on a point: the bolt, the flash and a burnt, still crackling mark */
function smite(c: JobCtl, x: number, y: number, r: number, mul: number, w: number, from?: [number, number], stun = 0.3) {
  const fx = c.run.fx, seed = Math.floor(rand(0, 999)), col = c.def.a, [sx, sy] = from ?? [x + rand(-26, 26), y - 210];
  c.add(0.26, {
    over: (g, e) => {
      const q = e.t / e.dur;
      // it strikes, dies, and strikes again down the same channel
      if (q > 0.34 && q < 0.46) return;
      heldBolt(g, sx, sy, x, y, w * (1 - q * 0.6), seed + (q > 0.4 ? 1 : 0), col, 1 - q * q);
      if (q < 0.5) rays(g, x, y, r * 0.9, 9, seed, col, 1 - q * 2, 0.14);
    },
  });
  c.add(1.1, {
    floor: (g, e) => {
      const k = 1 - e.t / e.dur;
      scorched(g, x, y, r * 0.8, k * k * 1.3, Math.min(1, k * 1.6), e.t, col);
      if (e.t < 0.6 && Math.random() < 0.5) {
        const a = rand(0, TAU);
        boltLine(g, x, y, x + cos(a) * r * 0.8, y + sin(a) * r * 0.6, 3, col, k, false);
      }
    },
  });
  fx.light(x, y, r * 3.4, col, 0.85, 0.16);
  fx.sparks(x, y, -PI / 2, 1.5, Math.round(5 + w), 210, col, 0xffffff, 0.3);
  if (mul) c.area(x, y, r, mul, 60, { stun });
}

/** the spear of thunder: two slivers set off from each other, so it reads as a bolt; its point is at (x, y) */
function thunderSpear(g: Gfx, x: number, y: number, a: number, L: number, w: number, k: number, t: number) {
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
  const lay = (e: number, col: number, q: number) => {
    g.poly([...P(e * 2.4, 0), ...P(-L * 0.6, -w * q - e), ...P(-L * 0.42 + e, w * 0.45 * q + e)], col, k);
    g.poly([...P(-L * 0.36 + e * 2, -w * 0.45 * q - e), ...P(-L * 0.54, w * q + e), ...P(-L - e * 2, w * 0.2)], col, k);
  };
  lay(1.6, VOLT[0], 1);
  lay(0, VOLT[2], 1);
  lay(-0.2, 0xffffff, 0.5);
  g.glowLine(x, y, ...P(-L, 0), 13, VOLT[1], 0.5 * k);
  // sparks run along it
  const s = Math.floor(t * 24);
  for (let i = 0; i < 3; i++) {
    const u = -L * hash2(s, i), v = (hash2(i, s) > 0.5 ? 1 : -1) * (w + 3), [ax, ay] = P(u, v * 0.4), [bx, by] = P(u - 7, v * 1.5);
    g.beam(ax, ay, bx, by, 1.2, VOLT[3], 0.9 * k);
  }
}
/** he hurls it into the crowd, and the sky answers the metal */
const spear: Cast = (c) => {
  const p = c.p, fx = c.run.fx, HOLD = 0.34, FLY = 0.13, [x, y] = c.mark, sx = p.x, sy = p.y - 34, a = Math.atan2(y - sy, x - sx), L = 78, stand = cos(a) >= 0 ? PI / 2 - 0.32 : PI / 2 + 0.32;
  sfx.cue('j_thunder_hold');
  c.add(HOLD, {
    over: (g, e) => {
      const k = e.t / HOLD, r = 40 * (1 - k);
      // it is drawn together out of the air
      for (let i = 0; i < 5; i++) {
        const b = i * 1.26 + Math.floor(e.t * 30);
        g.beam(sx + cos(b) * r, sy + sin(b) * r, sx + cos(b + 0.4) * r * 0.5, sy + sin(b + 0.4) * r * 0.5, 1.4, i % 2 ? VOLT[2] : 0xffffff, k);
      }
      const back = 10 * ease.outCubic(k);
      thunderSpear(g, sx + cos(a) * (L * 0.5 - back), sy + sin(a) * (L * 0.5 - back), a, L * ease.outBack(k), 7.5, 1, e.t);
      g.glow(sx, sy, 46, VOLT[1], 0.5 * k);
    },
  });
  c.later(HOLD, () => {
    sfx.cue('j_thunder_throw');
    c.shake(3);
    c.add(FLY, {
      over: (g, e) => {
        const u = ease.inQuad(e.t / FLY), hx = sx + (x - sx) * u, hy = sy + (y - sy) * u;
        g.poly([hx, hy, sx - sin(a) * 1, sy + cos(a) * 1, sx + sin(a) * 1, sy - cos(a) * 1], VOLT[2], 0.6, true);
        g.beam(sx, sy, hx, hy, 3, VOLT[1], 0.6);
        thunderSpear(g, hx, hy, a, L, 7.5, 1, e.t);
      },
      end: () => {
        // everything along its flight is grazed
        for (const q of c.foes(sx, sy, 190)) {
          const u = clamp(((q.x - sx) * (x - sx) + (q.y - sy) * (y - sy)) / ((x - sx) ** 2 + (y - sy) ** 2 || 1), 0, 1);
          if (hypot(q.x - sx - (x - sx) * u, q.y - sy - (y - sy) * u) < 9 + q.r) c.hit(q, 1.4, cos(a) * 90, sin(a) * 90);
        }
        strike(c, x, y, 60, VOLT[2], 0.4, 14);
        fx.light(x, y, 140, VOLT[1], 1, 0.3);
        fx.shards(x, y, 12, VOLT[3], VOLT[1], 1.3);
        c.shake(7);
        c.area(x, y, 40, 2.8, 120, { stun: 0.8 });
        sfx.cue('j_thunder_land');
        const N = 5, GAP = 0.2, seed = rand(0, 99);
        c.add(0.3 + N * GAP + 0.25, {
          floor: (g, e) => {
            const k = inOut(e, 0.1, 0.2), s = Math.floor(e.t * 14);
            g.glow(x, y, 70, VOLT[1], 0.4 * k);
            // current crawls out over the ground from the foot
            for (let i = 0; i < 5; i++) {
              const b = seed + i * 1.257 + hash2(i, s) * 0.8, r = 28 + 22 * hash2(s, i);
              heldBolt(g, x, y, x + cos(b) * r, y + sin(b) * r * 0.75, 1.1, s * 7 + i, VOLT[2], 0.9 * k);
            }
          },
          over: (g, e) => thunderSpear(g, x + cos(stand) * 7, y + sin(stand) * 7, stand, L * 1.1, 6, clamp((e.dur - e.t) * 6, 0, 1), e.t),
        });
        const tx = x - cos(stand) * L, ty = y - sin(stand) * L;
        for (let i = 0; i < N; i++)
          c.later(0.3 + i * GAP, () => {
            const last = i === N - 1;
            // down the shaft and into the ground
            smite(c, tx, ty, 6, 0, last ? 7 : 4, [tx + rand(-34, 34), ty - 190]);
            c.area(x, y, last ? 58 : 46, last ? 2.6 : 1, last ? 200 : 30, { stun: last ? 0.8 : 0.2 });
            strike(c, x, y, last ? 80 : 48, VOLT[2], last ? 0.42 : 0.28, last ? 16 : 0);
            fx.light(x, y, last ? 170 : 100, VOLT[1], 1, 0.2);
            c.shake(last ? 8 : 3);
            sfx.cue(last ? 'j_thunder_end' : 'j_storm_strike');
          });
      },
    });
  });
};

/** a thunderhead, W wide, hanging with its base at (x, y); lit = how brightly it is flashing inside */
function thunderhead(g: Gfx, x: number, y: number, W: number, t: number, k: number, lit: number, seed: number) {
  const H = W * 0.36, [x0, x1, y0, y1] = view(g, x, y - H * 0.4, W * 1.1, H * 1.1), puffs: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    // a broad base, and heads piled on it
    const u = (i / 8) * 2 - 1, q = 1 - u * u;
    puffs.push([u * W * 0.8, -H * 0.24 + sin(t * 1.4 + i) * 1.1, H * (0.27 + 0.13 * q)]);
    if (i % 2) puffs.push([u * W * 0.62 + (hash2(i, 6) - 0.5) * 9, -H * (0.5 + 0.34 * q * (0.6 + 0.6 * hash2(i, 4))) + sin(t * 1.1 + i * 2) * 1.4, H * (0.26 + 0.2 * q)]);
  }
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y;
      let f = 0, up = 0;
      for (const [px, py, r] of puffs) {
        const q = 1 - ((dx - px) ** 2 + (dy - py) ** 2) / (r * r * 1.45);
        if (q > 0) {
          f += q * q;
          up += q * q * ((dy - py) / r);
        }
      }
      const n = flowNoise(ix * 0.55 + t * 5, iy * 0.7 + seed), e = f - 0.12 - 0.3 * n;
      if (e < 0) continue;
      const s = up / f + (n - 0.5) * 0.9, flash = lit * clamp(1.1 - Math.abs(dx) / W, 0, 1);
      // lit from above by the sky, from below by its own fire
      const base = s < -0.45 ? 0x6a62a0 : s < -0.05 ? 0x443c78 : s < 0.35 ? 0x2c2656 : 0x1c183c, under = s > 0.2 ? 0.75 : 0.45;
      g.blend(ix, iy, mix(base, s > 0.2 ? 0xd8ccff : 0xa08cff, flash * under), (e < 0.08 ? 0.6 : 0.96) * k);
      if (flash > 0.05) g.lit(ix, iy, VOLT[1], flash * 0.3 * k);
    }
}
/** a thunderhead gathers over the crowd and does not stop */
const tempest: Cast = (c) => {
  const [x, y] = c.mark, fx = c.run.fx, R = 76, DUR = 4.4, UP = 84, W = 80, seed = rand(0, 99);
  const used = new Map<Enemy, number>();
  let next = 0.5, lit = 0;
  sfx.cue('j_thunder_cloud');
  c.add(DUR, {
    upd: (dt, e) => {
      lit = Math.max(0, lit - dt * 7);
      next -= dt;
      if (next > 0 || e.t > DUR - 0.35) return;
      next = 0.24;
      const q = c.pick(x, y, R, 20, used), a = rand(0, TAU), d = Math.sqrt(Math.random()) * R * 0.9, tx = q ? q.x : x + cos(a) * d, ty = q ? q.y : y + sin(a) * d * 0.8;
      lit = 1;
      smite(c, tx, ty, 20, 1.7, 4.2, [clamp(tx, x - W * 0.6, x + W * 0.6) + rand(-8, 8), y - UP + 2]);
      c.shake(2.4);
      sfx.cue('j_storm_strike');
    },
    floor: (g, e) => {
      const k = inOut(e, 0.5, 0.3);
      g.ellipse(x, y, R * k, R * 0.72 * k, 0x05030f, 0.42 * k, true);
      g.glow(x, y, R, VOLT[1], (0.08 + 0.3 * lit) * k);
      // rain lands
      for (let i = 0; i < 14; i++) {
        const q = e.t * 3 + hash2(i, 5) * 7, n = Math.floor(q), u = q % 1, a = hash2(i, n) * TAU, d = Math.sqrt(hash2(n, i)) * R * 0.92, rx = x + cos(a) * d, ry = y + sin(a) * d * 0.72;
        if (u > 0.6) g.ellipse(rx, ry, (u - 0.6) * 9, (u - 0.6) * 4, VOLT[2], (1 - u) * 1.2 * k, true);
      }
    },
    over: (g, e) => {
      const k = inOut(e, 0.5, 0.18), go = ease.outCubic(clamp(e.t / 0.5, 0, 1)), end = clamp((e.t - DUR + 0.35) / 0.35, 0, 1);
      for (let i = 0; i < 26; i++) {
        const q = e.t * 3.2 + hash2(i, 9) * 7, n = Math.floor(q), u = q % 1, rx = x + (hash2(i, n) * 2 - 1) * W * 0.85, ry = y - UP + u * (UP + 24 * (hash2(n, i) - 0.3));
        g.beam(rx, ry - 9, rx, ry, 0.9, VOLT[2], 0.45 * k);
      }
      thunderhead(g, x, y - UP, W * (0.5 + 0.5 * go) * (1 - end * 0.35), e.t, k, Math.max(lit, end), seed);
    },
    end: () => {
      sfx.cue('j_thunder_end');
      strike(c, x, y, 104, VOLT[2], 0.5, 20);
      fx.light(x, y, 210, VOLT[1], 1, 0.4);
      fx.flare(x, y, 26, 0xffffff, 0.1);
      c.shake(10);
      if (!c.puppet) c.run.flash(0.18, VOLT[3]);
      c.area(x, y, R + 8, 3.6, 200, { stun: 0.9 });
      const s = Math.floor(rand(0, 999));
      c.add(0.42, {
        over: (g, e) => {
          const q = e.t / e.dur, w = 1 - q * q, f = Math.floor(e.t * 18);
          g.beam(x, y - 220, x, y, 30 * w, VOLT[1], 0.5 * w);
          g.beam(x, y - 220, x, y, 15 * w, VOLT[3], 0.8 * w);
          for (let i = 0; i < 3; i++) heldBolt(g, x + (i - 1) * 16, y - 215, x + (i - 1) * 7, y, 6 * w, s + f * 3 + i, VOLT[2], w);
          g.glowLine(x, y - 210, x, y, 44, VOLT[1], 0.6 * w);
        },
      });
      c.scar(x, y, 44, VOLT[1]);
    },
  });
};

// ---------------- storm caller → lord of magnetism ----------------
const PLASMA = [0x06324a, 0x0e8ac0, 0x3ae0ff, 0xc8fbff];
const IRON = [0x23283a, 0x4c566e, 0x7c88a4, 0xc4d0e4];

/** ball lightning: white hot, boiling outward into threads */
function plasma(g: Gfx, x: number, y: number, r: number, t: number, k: number) {
  const R = r * 1.45, [x0, x1, y0, y1] = view(g, x, y, R, R);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = hypot(dx, dy) / r;
      if (d > 1.45) continue;
      const n = flowNoise(ix * 0.5 - t * 15, iy * 0.5 + t * 11), skin = d + (n - 0.5) * 0.3;
      if (skin > 1.06) continue;
      const vein = Math.abs(flowNoise(ix * 0.42 + t * 9 + 60, iy * 0.42 - t * 13) - 0.5);
      const v = skin > 0.94 ? 0.6 : skin > 0.82 ? 1 : d < 0.34 + n * 0.12 ? 1 : vein < 0.03 ? 0.95 : vein < 0.075 ? 0.6 : skin > 0.68 ? 0.4 : 0.12;
      g.blend(ix, iy, v > 0.9 ? 0xffffff : v > 0.5 ? PLASMA[2] : v > 0.3 ? PLASMA[1] : PLASMA[0], (v > 0.5 ? 1 : 0.88) * k);
      g.lit(ix, iy, PLASMA[2], (0.04 + v * 0.1) * k);
    }
  g.glow(x, y, r * 4, PLASMA[1], 0.42 * k);
  // threads leap off the skin and come back to it
  const n = Math.floor(t * 18);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + hash2(i, n) * 1.4;
    arcBolt(g, x, y, a, a + 0.9, r * (1.12 + 0.2 * hash2(n, i)), n * 3 + i, PLASMA[2], 0xffffff);
  }
}
/** a ball of lightning drifts through them, tied to everyone it passes */
const orb: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, s = { x: p.x + cos(aim) * 16, y: p.y + sin(aim) * 16 }, DUR = 3.4, seek = c.seeker(150, 58);
  let tk = 0.2, ties: Enemy[] = [], a = aim, r = 6;
  sfx.cue('j_orb_cast');
  c.add(DUR, {
    upd: (dt, e) => {
      const q = seek(dt, s.x, s.y), far = q ? hypot(q[0] - s.x, q[1] - s.y) : 99;
      // it bends toward the thickest of them, and slows down in their middle
      if (q && far > 8) a += clamp(angDiff(a, Math.atan2(q[1] - s.y, q[0] - s.x)), -2.6 * dt, 2.6 * dt);
      const v = e.t < 0.25 ? 120 : far < 34 ? 22 : 74;
      s.x += cos(a) * v * dt;
      s.y += sin(a) * v * dt;
      r = (6 + 13 * ease.outCubic(clamp(e.t / 0.5, 0, 1))) * (e.t > DUR - 0.3 ? 1 - 0.65 * ease.inQuad((e.t - DUR + 0.3) / 0.3) : 1 + 0.05 * sin(e.t * 26));
      ties = ties.filter((t) => !t.dead && hypot(t.x - s.x, t.y - s.y) < 84);
      tk -= dt;
      if (tk <= 0) {
        tk = c.tick;
        const m = tk / 0.2;
        ties = c.foes(s.x, s.y, 70).slice(0, 6);
        for (const t of ties) {
          const d = hypot(t.x - s.x, t.y - s.y) || 1;
          c.hit(t, 0.62 * m, (-(t.x - s.x) / d) * 42, (-(t.y - s.y) / d) * 42);
        }
        c.area(s.x, s.y, 20, 0.5 * m, 0, { stun: 0.15 });
        if (ties.length) sfx.cue('j_storm_arc');
      }
      if (Math.random() < dt * 30) {
        const b = rand(0, TAU);
        fx.spawn(PK.Mote, s.x + cos(b) * 26, s.y + sin(b) * 26, -cos(b) * 60, -sin(b) * 60, 0.35, PLASMA[2], { c2: 0xffffff });
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.2, 0.1);
      g.ellipse(s.x, s.y + r * 0.9, r * 1.3, r * 0.5, 0x000000, 0.4 * k, true);
      g.glow(s.x, s.y + 8, 80, PLASMA[1], 0.3 * k);
      const n = Math.floor(e.t * 13);
      for (let i = 0; i < 3; i++) {
        const b = i * 2.1 + hash2(i, n) * 1.6;
        heldBolt(g, s.x, s.y + 6, s.x + cos(b) * 34, s.y + 8 + sin(b) * 22, 0.9, n * 5 + i, PLASMA[2], 0.8 * k);
      }
    },
    over: (g, e) => {
      const n = Math.floor(e.t * 20);
      for (let i = 0; i < ties.length; i++) heldBolt(g, s.x, s.y, ties[i].x, ties[i].y - ties[i].z, 1.9, n * 3 + i * 17, PLASMA[2], 0.95);
      plasma(g, s.x, s.y, r, e.t, inOut(e, 0.12, 0.05));
    },
    end: () => {
      strike(c, s.x, s.y, 82, PLASMA[2], 0.45, 16);
      fx.light(s.x, s.y, 170, PLASMA[1], 1, 0.4);
      fx.flare(s.x, s.y, 22, 0xffffff, 0.1);
      fx.sparks(s.x, s.y, 0, PI, 24, 300, PLASMA[2], 0xffffff, 0.45);
      const hit = c.foes(s.x, s.y, 66);
      c.area(s.x, s.y, 66, 3.2, 210, { stun: 0.8 });
      for (const q of hit.slice(0, 7)) c.bolt(s.x, s.y, q.x, q.y, 8, 0.2);
      c.scar(s.x, s.y, 34, PLASMA[1]);
      c.shake(9);
      sfx.cue('j_orb_burst');
    },
  });
};

/** the four pieces of a square of sixteen: each a T, each the last one turned a quarter */
const TEE: [number, number][] = [[-1.5, -1.5], [-0.5, -1.5], [0.5, -1.5], [-0.5, -0.5]];
const CELL = 11;
/** iron pieces round (x, y): `out` = how far each has been pulled from its place in the square */
function press(g: Gfx, x: number, y: number, rot: number, out: number, hot: number, k = 1) {
  const s = CELL;
  for (const pass of [0, 1])
    for (let i = 0; i < 4; i++) {
      const b = rot + (i * PI) / 2, cb = cos(b), sb = sin(b);
      // a piece leaves along the diagonal it belongs to, and hangs over its own shadow
      const ox = -out * 0.35, oy = -out, wx = x + cb * ox - sb * oy, wy = y + sb * ox + cb * oy;
      for (const [u, v] of TEE) {
        const cx = wx + (cb * u - sb * v) * s, cy = wy + (sb * u + cb * v) * s;
        if (!pass) {
          g.quad(cx + 2, cy + 4, b, -s / 2, -s / 2, s, s, 0x000000, 0.35 * k);
          g.quad(cx, cy, b, -s / 2 - 1.2, -s / 2 - 1.2, s + 2.4, s + 2.4, INK, k);
          continue;
        }
        g.quad(cx, cy, b, -s / 2, -s / 2, s, s, mix(IRON[2], 0xffffff, hot), k);
        g.quad(cx, cy, b, -s / 2, -s / 2, s, 2, mix(IRON[3], 0xffffff, hot), k);
        g.quad(cx, cy, b, -s / 2, s / 2 - 2, s, 2, IRON[1], k);
        g.quad(cx, cy, b, -s / 2 + 3, -s / 2 + 3, s - 6, s - 6, mix(IRON[1], PLASMA[2], 0.35 + 0.4 * hot), k);
      }
    }
}
/** four pieces of iron are torn up round the crowd, spun, and slammed into one solid block with everyone in it */
const crush: Cast = (c) => {
  const [x, y] = c.mark, fx = c.run.fx, R = 70, UP = 0.3, SPIN = 1.35, SLAM = 0.11, HOLD = 0.42, seed = rand(0, 9);
  let tk = 0.3;
  sfx.cue('j_mag_pull');
  c.shake(3);
  const place = (t: number): [number, number] => {
    // whole quarter turns, so the pieces meet square to the world
    const u = clamp(t / (UP + SPIN), 0, 1);
    return [PI * 2.5 * (u * u * (1.6 - 0.6 * u)), t < UP ? 40 + 22 * ease.outBack(t / UP) : t < UP + SPIN ? 62 - 14 * ((t - UP) / SPIN) : 48 * (1 - ease.inQuad(clamp((t - UP - SPIN) / SLAM, 0, 1)))];
  };
  c.add(UP + SPIN + SLAM + HOLD, {
    upd: (dt, e) => {
      if (e.t > UP + SPIN) return;
      tk -= dt;
      if (tk <= 0) {
        tk = c.tick;
        for (const q of c.foes(x, y, R + 22)) {
          const d = hypot(q.x - x, q.y - y) || 1;
          c.hit(q, 0.4 * (tk / 0.2), (-(q.x - x) / d) * Math.min(150, d * 3.4), (-(q.y - y) / d) * Math.min(150, d * 3.4), { stun: 0.2 });
        }
        sfx.cue('j_mag_hum');
      }
      // scrap flies in along the field
      if (Math.random() < dt * 40) {
        const a = rand(0, TAU);
        fx.spawn(PK.Mote, x + cos(a) * R * 1.3, y + sin(a) * R * 1.1, -cos(a) * 130, -sin(a) * 110, 0.45, Math.random() < 0.5 ? IRON[3] : PLASMA[2], { c2: 0xffffff });
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.25, 0.25);
      if (e.t < UP + SPIN) {
        // rings of force run inward
        for (let i = 0; i < 2; i++) {
          const u = (e.t * 1.5 + i / 2) % 1, r = (R + 24) * (1 - u);
          front(g, x, y, r, 9, PLASMA[1], 0.75 * sin(u * PI) * k);
        }
      }
      g.glow(x, y, R * 1.3, PLASMA[1], 0.28 * k);
    },
    over: (g, e) => {
      const [rot, out] = place(e.t), n = Math.floor(e.t * 18), hot = clamp((e.t - UP - SPIN * 0.55) / (SPIN * 0.45), 0, 1) * 0.4 + (e.t > UP + SPIN + SLAM ? 0.6 * clamp(1 - (e.t - UP - SPIN - SLAM) * 5, 0, 1) : 0);
      const j = e.t > UP + SPIN + SLAM + HOLD - 0.2 ? rand(-1.2, 1.2) : 0;
      press(g, x + j, y, rot, out, hot, clamp(e.t / 0.12, 0, 1));
      if (out > 8)
        for (let i = 0; i < 4; i++) {
          // current jumps from piece to piece
          const a = rot + (i * PI) / 2 - 1.9, b = a + PI / 2, d = out + CELL;
          heldBolt(g, x + cos(a) * d, y + sin(a) * d, x + cos(b) * d, y + sin(b) * d, 1.6, n * 3 + i + seed, PLASMA[2], 0.9);
        }
    },
    end: () => {
      // and bursts apart again
      strike(c, x, y, 96, PLASMA[2], 0.42, 0);
      fx.shards(x, y, 34, IRON[3], IRON[0], 2);
      fx.sparks(x, y, 0, PI, 20, 300, PLASMA[2], 0xffffff, 0.4);
      c.area(x, y, 76, 1.9, 280);
      c.shake(6);
      sfx.cue('j_mag_burst');
    },
  });
  c.later(UP + SPIN + SLAM, () => {
    strike(c, x, y, 70, PLASMA[3], 0.36, 12);
    fx.light(x, y, 160, PLASMA[1], 1, 0.3);
    fx.dust(x, y + 16, 16);
    c.shake(10);
    c.area(x, y, 46, 5, 0, { stun: 1.2 });
    sfx.cue('j_mag_slam');
  });
};

export const STORM: [[Cast, Cast], [Cast, Cast]] = [[spear, tempest], [orb, crush]];

// ---------------- necromancer → lord of the dead ----------------
const GRAVE = [0x0a2a1c, 0x1c8a5a, 0x5affa8, 0xdcffec];
const BONE = [0x5a5444, 0xa8a48c, 0xdcd8c4, 0xfaf8ec];

/** ground light welling up through a split in the earth */
function openGrave(c: JobCtl, x: number, y: number, R: number, dur: number) {
  c.add(dur, {
    floor: (g, e) => {
      const k = inOut(e, 0.18, 0.3), r = R * ease.outCubic(k), [x0, x1, y0, y1] = view(g, x, y, r, r * 0.8);
      for (let iy = y0; iy <= y1; iy++)
        for (let ix = x0; ix <= x1; ix++) {
          const d = hypot(ix + 0.5 - x, (iy + 0.5 - y) / 0.78) / r, n = tileNoise(ix * 0.8 + 9, iy * 1.1), m = tileNoise(ix * 0.7, iy * 0.9 - e.t * 26), v = 1.12 - d - n * 0.5;
          if (v < 0) continue;
          const c = v < 0.05 ? GRAVE[3] : v < 0.12 ? GRAVE[2] : m > 0.6 ? GRAVE[1] : GRAVE[0];
          g.blend(ix, iy, c, 0.92 * k);
          g.lit(ix, iy, GRAVE[2], (v < 0.12 ? 0.25 : m > 0.6 ? 0.12 : 0.03) * k);
        }
      for (let i = 0; i < 9; i++) {
        const a = PI + (i / 8) * PI * 0.999;
        flameTongue(g, x + cos(a) * r * 0.62, y + sin(a) * r * 0.45, 9, (16 + 10 * hash2(i, 3)) * k, e.t, i, Fuel.Soul);
      }
      g.glow(x, y, r * 1.5, GRAVE[2], 0.34 * k);
    },
  });
}
/** the giant: a cube of bone plates with a slab of a sword */
function giant(c: JobCtl, x: number, y: number, dur: number) {
  const p = c.p, fx = c.run.fx, s = { x, y, a: 0, cd: 0.7, t: 9, hop: 0, tx: x, ty: y };
  c.add(dur, {
    upd: (dt, e) => {
      if (e.t < 0.5) return;
      const was = s.t;
      s.t += dt;
      s.cd -= dt;
      // the blow lands late in the swing
      if (was < 0.42 && s.t >= 0.42) {
        const hx = s.x + cos(s.a) * 30, hy = s.y + sin(s.a) * 30;
        c.area(hx, hy, 34, 3.2, 170, { stun: 0.6 });
        strike(c, hx, hy, 46, GRAVE[2], 0.34, 10);
        fx.dust(hx, hy, 9);
        fx.shards(hx, hy, 7, 0x6a6456, 0x2a2620, 1.1);
        c.shake(5);
        sfx.cue('j_host_slam');
      }
      if (s.t < 0.75) return;
      const q = c.foes(p.x, p.y, 170).sort((u, v) => hypot(u.x - s.x, u.y - s.y) - (u.boss ? 60 : 0) - hypot(v.x - s.x, v.y - s.y) + (v.boss ? 60 : 0))[0], gx = q ? q.x : p.x - 26, gy = q ? q.y : p.y, d = hypot(gx - s.x, gy - s.y) || 1, stop = q ? q.r + 26 : 8;
      if (d > stop) {
        s.x += ((gx - s.x) / d) * 84 * dt;
        s.y += ((gy - s.y) / d) * 84 * dt;
        s.hop += dt * 7;
      }
      if (q || d > stop) s.a = Math.atan2(gy - s.y, gx - s.x);
      if (q && d <= stop + 6 && s.cd <= 0) {
        s.cd = 1.25;
        s.t = 0;
      }
      if (Math.random() < dt * 10) fx.spawn(PK.Mote, s.x + rand(-12, 12), s.y + rand(-14, 8), 0, rand(-34, -14), 0.6, GRAVE[2], { c2: 0xffffff });
    },
    over: (g, e) => {
      const up = ease.outCubic(clamp(e.t / 0.5, 0, 1)), f = Math.min(1, (e.dur - e.t) * 3), T = s.t, d = cos(s.a) < 0 ? -1 : 1;
      const lean = T < 0.75 ? (T < 0.34 ? -0.2 * ease.outQuad(T / 0.34) : 0.26 * (1 - (T - 0.34) / 0.41)) * d : sin(s.hop) * 0.07, bx = s.x + (T > 0.34 && T < 0.6 ? cos(s.a) * 6 : 0), by = s.y - 5 - Math.abs(sin(s.hop)) * 3 + (1 - up) * 22, h = 26 * up;
      g.ellipse(s.x, s.y + 10, 15, 5, 0, 0.45 * f, true);
      g.glow(bx, by, 32, GRAVE[2], 0.42 * f);
      const sword = () => {
        // over the shoulder, then down through the target
        const sw = T < 0.34 ? -2.1 * d * ease.outQuad(T / 0.34) : T < 0.44 ? (-2.1 + 2.3 * ease.outCubic((T - 0.34) / 0.1)) * d : T < 0.75 ? 0.2 * d : -1.25 * d, b = (T < 0.75 ? s.a : d > 0 ? 0 : PI) + sw;
        if (T > 0.34 && T < 0.6) crescent(g, bx, by, 45, b - (T < 0.44 ? 1.9 : 1.2) * d, b, 13, GRAVE[2], 1 - (T - 0.34) / 0.26, 0xffffff);
        const cb = cos(b), sb = sin(b), P = (u: number, v: number): [number, number] => [bx + cb * u - sb * v, by + sb * u + cb * v];
        g.poly([...P(9, -6.4), ...P(43, -7.4), ...P(56, 0.6), ...P(43, 7.4), ...P(9, 6.4)], INK, f);
        g.poly([...P(10, -5.2), ...P(42.6, -6), ...P(54, 0.6), ...P(42.6, 6), ...P(10, 5.2)], BONE[1], f);
        g.poly([...P(10, -5.2), ...P(42.6, -6), ...P(54, 0.6), ...P(10, 0)], BONE[3], f);
        for (let i = 0; i < 3; i++) g.quad(bx, by, b, 17 + i * 10, -1, 5, 2, GRAVE[2], f);
        g.quad(bx, by, b, 8, -8, 5, 16, INK, f);
        g.quad(bx, by, b, 9, -7, 3, 14, BONE[2], f);
      };
      const far = sin(s.a) < -0.2 && T >= 0.75;
      if (far) sword();
      g.quad(bx, by, lean, -14, 13 - h, 28, h + 1, INK, f);
      g.quad(bx, by, lean, -13, 14 - h, 26, h - 1, BONE[2], f);
      if (up > 0.8) {
        // four plates bolted over the grave light that moves it
        g.quad(bx, by, lean, -13, -12, 26, 2, BONE[3], f);
        g.quad(bx, by, lean, 6, -10, 7, 23, BONE[1], f);
        g.quad(bx, by, lean, -1.5, -12, 3, 25, GRAVE[0], f);
        g.quad(bx, by, lean, -13, -1.5, 26, 3, GRAVE[0], f);
        const b = 0.6 + 0.4 * sin(e.t * 5);
        g.quad(bx, by, lean, -0.8, -12, 1.6, 25, mix(GRAVE[1], GRAVE[2], b), f);
        g.quad(bx, by, lean, -13, -0.8, 26, 1.6, mix(GRAVE[1], GRAVE[2], b), f);
        g.quad(bx, by, lean + PI / 4, -5, -5, 10, 10, INK, f);
        g.quad(bx, by, lean + PI / 4, -4, -4, 8, 8, GRAVE[2], f);
        g.quad(bx, by, lean + PI / 4, -4, -4, 5, 5, 0xffffff, f);
        for (const [u, v] of [[-10, -9], [8, -9], [-10, 9], [8, 9]]) g.quad(bx, by, lean, u, v, 2, 2, BONE[0], f);
      }
      if (!far) sword();
    },
    end: () => {
      fx.shards(s.x, s.y, 26, BONE[2], BONE[0], 1.5);
      for (let q = 0; q < 14; q++) fx.flame(s.x + rand(-12, 12), s.y + rand(-10, 8), rand(-24, 24), rand(-90, -30), rand(0.4, 0.8), rand(3, 6), Fuel.Soul, { heat: 1.2 });
      fx.light(s.x, s.y, 60, GRAVE[2], 0.8, 0.3);
    },
  });
  c.later(0.3, () => {
    fx.dust(x, y + 8, 14);
    fx.shards(x, y, 10, 0x4a4438, 0x2a2620, 1.2);
    c.shake(6);
  });
}
/** a grave opens and the host climbs out, a giant at its head */
const host: Cast = (c, aim) => {
  const p = c.p, x = p.x + cos(aim) * 34, y = p.y + sin(aim) * 26 + 6, n = 3 + Math.floor((c.puppet ? 4 : c.souls) / 4);
  sfx.cue('j_host_rise');
  c.shake(4);
  openGrave(c, x, y, 54, 1.3);
  c.area(x, y, 60, 1.6, 160, { stun: 0.4 });
  for (let i = 0; i < n; i++) {
    const a = 0.5 + (i / Math.max(1, n - 1)) * (PI - 1);
    c.later(0.18 + i * 0.07, () => c.bone(x + cos(a) * 36, y + sin(a) * 24, 12, i, 1.3));
  }
  c.later(0.3, () => giant(c, x + cos(aim) * 14, y - 4 + sin(aim) * 14, 12));
};

/** ribs close over the crowd like a trap, grind, and snap shut */
const ribs: Cast = (c) => {
  const [x, y] = c.mark, fx = c.run.fx, R = 56, N = 12, RISE = 0.22, GRIND = 1.25, SNAP = 0.1, seed = rand(0, 9), T1 = RISE + GRIND, T2 = T1 + SNAP;
  let tk = 0.32;
  sfx.cue('j_ribs_rise');
  c.shake(5);
  const list = Array.from({ length: N }, (_, i) => ({ a: ((i + 0.5) / N) * TAU, len: 50 + 12 * hash2(i, 3), at: hash2(i, 8) * 0.08 })).sort((a, b) => sin(a.a) - sin(b.a));
  for (const q of list) if (hash2(q.len, 2) > 0.3) fx.shards(x + cos(q.a) * R, y + sin(q.a) * R * 0.8, 3, 0x4a4438, 0x2a2620, 0.9);
  const draw = (g: Gfx, t: number, back: boolean) => {
    const shut = clamp((t - T1) / SNAP, 0, 1), sq = t > RISE && t < T1 ? 0.5 + 0.5 * sin(t * 13) : 0, k = clamp((T2 + 0.3 - t) / 0.12, 0, 1), rr = R * (1 - 0.1 * sq - 0.42 * shut);
    for (const q of list) {
      if (sin(q.a) < 0 !== back) continue;
      const u = clamp((t - q.at) / RISE, 0, 1), bx = x + cos(q.a) * rr, by = y + sin(q.a) * rr * 0.78, side = cos(q.a);
      // each leans out as it comes up and bends over toward the middle
      const lean = -PI / 2 + side * (0.42 - 0.5 * shut), bend = -side * (1.25 + 0.25 * sq + 0.7 * shut) + (Math.abs(side) < 0.3 ? (side < 0 ? 1 : -1) * 0.25 : 0);
      g.ellipse(bx, by + 1, 6, 3, 0x05100a, 0.8 * k, true);
      horn(g, bx, by + 2, lean, q.len * ease.outBack(u) * (1 - 0.12 * shut), 9, bend, BONE[3], BONE[1], k);
      g.glow(bx, by, 14, GRAVE[2], 0.4 * k);
    }
  };
  c.add(T2 + 0.3, {
    upd: (dt, e) => {
      tk -= dt;
      if (tk <= 0 && e.t < T1) {
        tk = c.tick;
        for (const q of c.foes(x, y, R + 14)) {
          const d = hypot(q.x - x, q.y - y) || 1;
          c.hit(q, 0.6 * (tk / 0.2), (-(q.x - x) / d) * Math.min(120, d * 3), (-(q.y - y) / d) * Math.min(120, d * 3), { stun: 0.25 });
        }
        sfx.cue('j_ribs_grind');
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.15, 0.3), r = R * 1.05 * k, [x0, x1, y0, y1] = view(g, x, y, r, r * 0.8);
      for (let iy = y0; iy <= y1; iy++)
        for (let ix = x0; ix <= x1; ix++) {
          const d = hypot(ix + 0.5 - x, (iy + 0.5 - y) / 0.78) / r, n = tileNoise(ix * 0.7 + seed * 9, iy * 0.9), v = 1.1 - d - n * 0.34;
          if (v < 0) continue;
          const m = tileNoise(ix * 0.6 + e.t * 9, iy * 0.8 - e.t * 14);
          g.blend(ix, iy, v < 0.06 ? GRAVE[2] : m > 0.62 ? 0x145a3c : GRAVE[0], (v < 0.06 ? 0.9 : 0.68) * k);
          if (v < 0.06 || m > 0.62) g.lit(ix, iy, GRAVE[2], 0.13 * k);
        }
      g.glow(x, y, R, GRAVE[2], 0.25 * k);
      draw(g, e.t, true);
    },
    over: (g, e) => {
      if (e.t < T1) for (let i = 0; i < 5; i++) flameTongue(g, x + (i - 2) * 17, y + 10 + 9 * hash2(i, 2), 10, 24 * inOut(e, 0.2, 0.5), e.t, i, Fuel.Soul, 0, 0.6);
      draw(g, e.t, false);
    },
    end: () => {
      for (const q of list) fx.shards(x + cos(q.a) * R * 0.5, y + sin(q.a) * R * 0.4 - 16, 5, BONE[2], BONE[0], 1.4);
    },
  });
  c.later(T2, () => {
    strike(c, x, y, 84, GRAVE[2], 0.45, 0);
    fx.light(x, y, 150, GRAVE[2], 1, 0.35);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      fx.flame(x + cos(a) * 8, y + sin(a) * 6, cos(a) * rand(90, 170), sin(a) * rand(70, 120) - 20, rand(0.35, 0.65), rand(3.5, 6), Fuel.Soul, { heat: 1.3, drag: 4 });
    }
    c.shake(9);
    c.area(x, y, 54, 4.6, 40, { stun: 1 });
    sfx.cue('j_ribs_snap');
  });
};

// ---------------- necromancer → reaper ----------------
const SOUL = [0x1c1a4a, 0x4a4ad8, 0x9aa8ff, 0xeef0ff];

/** the great scythe: haft from the hand out along `a`, the blade bent back along its sweep (dir) */
function scythe(g: Gfx, x: number, y: number, a: number, L: number, dir: number, k: number) {
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): [number, number] => [x + ca * u - sa * v * dir, y + sa * u + ca * v * dir];
  g.beam(...P(-14, 0), ...P(L, 0), 5.4, INK, k);
  g.beam(...P(-13, 0), ...P(L - 1, 0), 3, 0x3a3668, k);
  g.beam(...P(-13, -0.8), ...P(L - 1, -0.8), 1, SOUL[2], 0.8 * k);
  // the blade leads the sweep: root at the head of the haft, point far ahead and curled in
  const n = 12, O: [number, number][] = [], I: [number, number][] = [], M: [number, number][] = [], blade = (e: number) => {
    O.length = I.length = M.length = 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n, b = u * 1.35, r = L * 0.8, w = 15 * Math.pow(1 - u, 0.8) * (0.55 + 0.45 * Math.min(1, u * 6)), ox = L - r + cos(b) * (r + 3 + e), oy = sin(b) * (r + 3) + (i === n ? e * 2 : -e * (i ? 0 : 1)), ix = L - r + cos(b) * (r + 3 - w - e), iy = sin(b) * (r + 3 - w * 0.4);
      O.push(P(ox, oy));
      I.push(P(ix, iy));
      M.push(P((ox + ix) / 2 + 1, (oy + iy) / 2));
    }
  };
  const strip = (A: [number, number][], B: [number, number][], c: number, q = k) => {
    for (let i = 0; i < n; i++) g.poly([...A[i], ...A[i + 1], ...B[i + 1], ...B[i]], c, q);
  };
  blade(1.5);
  strip(O, I, INK);
  blade(0);
  strip(O, M, SOUL[2]);
  strip(M, I, 0xffffff);
  for (let i = 0; i < n; i++) g.glowLine(...M[i], ...M[i + 1], 9, SOUL[1], 0.35 * k);
  g.quad(...P(L, 0), a, -5, -5, 10, 10, INK, k);
  g.quad(...P(L, 0), a, -4, -4, 8, 8, 0x5a56a0, k);
  g.quad(...P(L, 0), a + PI / 4, -2, -2, 4, 4, SOUL[3], k);
}
/** two full turns of the scythe; whatever is nearly dead dies, and the souls come home */
const reap: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, L = 78, R = 96, UP = 0.24, S1 = 0.4, GAP = 0.12, S2 = 0.36, T = UP + S1 + GAP + S2;
  let head = aim - 2.4, dir = 1, span = 0, back = 0;
  const cut = [new Set<Enemy>(), new Set<Enemy>()];
  sfx.cue('j_reap_raise');
  const start = aim - 2.4, turn = TAU + 0.5;
  c.add(T + 0.28, {
    upd: (_dt, e) => {
      const t = e.t, was = head;
      let blow = -1;
      if (t < UP) head = start - 0.35 * ease.outQuad(t / UP);
      else if (t < UP + S1) {
        blow = 0;
        dir = 1;
        head = start - 0.35 + (turn + 0.35) * ease.inOutSine((t - UP) / S1);
      } else if (t < UP + S1 + GAP) head = start + turn + 0.2 * ((t - UP - S1) / GAP);
      else if (t < T) {
        blow = 1;
        dir = -1;
        head = start + turn + 0.2 - (turn + 0.2) * ease.inOutSine((t - UP - S1 - GAP) / S2);
      }
      span = blow >= 0 ? Math.min(2.3, Math.abs(head - (blow ? start + turn + 0.2 : start - 0.35))) : Math.max(0, span - _dt * 14);
      back = Math.max(0, back - _dt);
      if (blow < 0) return;
      for (const q of c.foes(p.x, p.y, R)) {
        // struck as the blade goes over them
        const a = Math.atan2(q.y - p.y, q.x - p.x), lead = head + dir * 0.7, u = ((lead - a) * dir) % TAU, gone = (u + TAU) % TAU;
        if (cut[blow].has(q) || gone > Math.abs(head - was) + 0.5) continue;
        cut[blow].add(q);
        const low = !q.boss && q.hp < q.max * 0.35;
        c.hit(q, (blow ? 3.4 : 2.7) * (low ? 2.5 : 1), -cos(a) * 95 - sin(a) * dir * 90, -sin(a) * 95 + cos(a) * dir * 90, { stun: 0.35 });
        for (let i = 0; i < 4; i++) fx.flame(q.x, q.y, -sin(a) * dir * rand(40, 130), cos(a) * dir * rand(40, 130) - 20, rand(0.25, 0.5), rand(2.4, 4.4), Fuel.Star, { heat: 1, drag: 3 });
        wisp(c, q.x, q.y, 0.18 + 0.08 * cut[blow].size);
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.2, 0.25);
      g.ellipse(p.x, p.y + 3, R * 0.95 * k, R * 0.82 * k, 0x0a0826, 0.4 * k, true);
      g.glow(p.x, p.y, R, SOUL[1], 0.22 * k);
    },
    over: (g, e) => {
      const k = clamp((T + 0.28 - e.t) / 0.22, 0, 1), y = p.y - p.lift;
      if (span > 0.05) {
        wake(g, p.x, y, L * 0.5, R, head + dir * 0.95, span, SOUL[2], SOUL[1], k, dir);
        crescent(g, p.x, y, R, head + dir * (0.95 - Math.min(span, 1.7)), head + dir * 0.95, 9, SOUL[2], 0.9 * k);
      }
      scythe(g, p.x, y, head, L * ease.outBack(clamp(e.t / UP, 0, 1)), dir, k);
    },
  });
  c.later(UP, () => {
    sfx.cue('j_reap_swing');
    c.shake(5);
  });
  c.later(UP + S1 + GAP, () => {
    sfx.cue('j_reap_swing');
    c.shake(6);
  });
  c.later(T, () => {
    front1(c, p.x, p.y);
    sfx.cue('j_reap_end');
  });
};
const front1 = (c: JobCtl, x: number, y: number) => {
  strike(c, x, y, 108, SOUL[2], 0.4, 0);
  c.run.fx.light(x, y, 130, SOUL[1], 0.8, 0.3);
};
/** a sliver of soul is torn out and flies back to him, healing a little */
function wisp(c: JobCtl, x: number, y: number, wait: number) {
  const p = c.p, side = Math.random() < 0.5 ? 1 : -1, tail: [number, number][] = [];
  c.later(Math.min(wait, 1.2), () =>
    c.add(0.5, {
      over: (g, e) => {
        const u = e.t / e.dur, q = ease.inQuad(u), dx = p.x - x, dy = p.y - y, sx = x + dx * q - dy * 0.28 * side * sin(u * PI), sy = y + dy * q + dx * 0.28 * side * sin(u * PI) - 6 * sin(u * PI);
        tail.unshift([sx, sy]);
        tail.length = Math.min(tail.length, 10);
        soulHead(g, tail, 2.6, 1);
      },
      end: () => {
        c.heal(0.7);
        c.gather(0.35);
      },
    }),
  );
}
/** a soul: a bright head drawn out into a thinning tail */
function soulHead(g: Gfx, tail: [number, number][], r: number, k: number) {
  for (let i = tail.length - 1; i > 0; i--) {
    const u = i / tail.length;
    g.beam(...tail[i], ...tail[i - 1], r * 2 * (1 - u) + 0.5, u > 0.55 ? SOUL[1] : SOUL[2], k * (1 - u * 0.7));
  }
  if (!tail.length) return;
  g.disc(...tail[0], r, SOUL[3], k);
  g.glow(...tail[0], r * 4.5, SOUL[1], 0.6 * k);
}

/** the gate stands open and the river of the dead runs out of it */
const river: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, ca = cos(aim), sa = sin(aim), gx = p.x + ca * 22, gy = p.y + sa * 22 + 4, DUR = 2.9, FAR = 215, n = c.puppet ? 8 : Math.round(c.souls), more = 1 + 0.035 * n, H = 50, W = 40;
  c.souls = 0;
  type S = { t0: number; v: number; amp: number; w: number; sp: number };
  const souls: S[] = Array.from({ length: 12 + n }, (_, i) => ({ t0: 0.3 + (i / (12 + n)) * (DUR - 1.05), v: rand(-1, 1), amp: rand(3, 8), w: rand(3, 6), sp: rand(150, 215) }));
  let tk = 0.35;
  sfx.cue('j_styx_open');
  c.shake(4);
  const reach = (t: number) => FAR * ease.outCubic(clamp((t - 0.25) / 0.6, 0, 1)), tail = (t: number) => FAR * ease.inQuad(clamp((t - DUR + 0.45) / 0.45, 0, 1));
  c.add(DUR, {
    upd: (dt, e) => {
      tk -= dt;
      if (tk <= 0 && e.t < DUR - 0.3) {
        tk = c.tick;
        const far = reach(e.t);
        for (const q of c.foes(gx + ca * far * 0.5, gy + sa * far * 0.5, far * 0.5 + 30)) {
          const dx = q.x - gx, dy = q.y - gy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          if (u < -8 || u > far || Math.abs(v) > 24 + u * 0.07 + q.r) continue;
          c.hit(q, 0.72 * more * (tk / 0.2), ca * 70, sa * 70, { stun: 0.1 });
        }
        c.shake(1.5);
      }
      if (Math.random() < dt * 30) {
        const u = rand(0, reach(e.t)), v = rand(-1, 1) * 24;
        fx.spawn(PK.Mote, gx + ca * u - sa * v, gy + sa * u + ca * v, ca * 60, sa * 60 - 24, 0.6, SOUL[2], { c2: 0xffffff });
      }
    },
    floor: (g, e) => {
      const f = reach(e.t), b = tail(e.t), mx = gx + (ca * (f + b)) / 2, my = gy + (sa * (f + b)) / 2, half = (f - b) / 2 + 4, V = 42, [x0, x1, y0, y1] = view(g, mx, my, Math.abs(ca) * half + Math.abs(sa) * V, Math.abs(sa) * half + Math.abs(ca) * V);
      for (let iy = y0; iy <= y1; iy++)
        for (let ix = x0; ix <= x1; ix++) {
          const dx = ix + 0.5 - gx, dy = iy + 0.5 - gy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          if (u < b - 6 || u > f) continue;
          const wide = (15 + Math.min(u, 40) * 0.24 + u * 0.05) * Math.min(1, Math.sqrt(Math.max(0, f - u) / 30)) * (b > 1 ? Math.min(1, Math.sqrt(Math.max(0, u - b) / 46)) : 1), bank = wide + (tileNoise(u * 0.6 - e.t * 60, 30 + Math.sign(v) * 9) - 0.5) * 8 - Math.abs(v);
          if (bank < 0 || (u < b && tileNoise(ix * 2, iy * 2) > (u - b + 6) / 6)) continue;
          // the current: long threads that run with it, fastest in the middle
          const wob = sin(u * 0.045 - e.t * 5) * 4, n = tileNoise(u * 0.42 - e.t * (95 - Math.abs(v)), (v + wob) * 2.1 + 50);
          const col = bank < 1.6 ? SOUL[2] : n > 0.66 ? SOUL[3] : n > 0.55 ? SOUL[2] : n > 0.4 ? SOUL[1] : SOUL[0];
          g.blend(ix, iy, col, (bank < 4 ? 0.8 : 0.9) * Math.min(1, e.t * 6));
          if (n > 0.55 || bank < 1.6) g.lit(ix, iy, SOUL[1], 0.16);
        }
      gate(g, e.t);
    },
    over: (g, e) => {
      for (const s of souls) {
        const u = (e.t - s.t0) * s.sp;
        if (u < 0 || u > FAR * 1.02) continue;
        const pts: [number, number][] = [];
        for (let i = 0; i < 9; i++) {
          const q = Math.max(0, u - i * 4.5), v = s.v * (10 + Math.min(q, 60) * 0.26) + sin(q * 0.06 + s.v * 9) * s.amp;
          pts.push([gx + ca * q - sa * v, gy + sa * q + ca * v - 5 - 5 * sin(q * 0.05 + s.w)]);
        }
        soulHead(g, pts, s.w * 0.62, clamp((FAR - u) / 40, 0, 1) * Math.min(1, u / 14));
      }
      // seen from behind, the gate stands in front of its own river
      if (sa < -0.5) gate(g, e.t);
    },
    end: () => {
      fx.shards(gx, gy - 20, 18, 0x5a56a0, SOUL[0], 1.3);
      fx.light(gx, gy, 80, SOUL[1], 0.8, 0.3);
      sfx.cue('j_styx_shut');
    },
  });
  function gate(g: Gfx, t: number) {
    const k = clamp(t / 0.25, 0, 1), sink = (1 - ease.outBack(k)) * H, open = ease.outCubic(clamp((t - 0.12) / 0.25, 0, 1)) * (1 - ease.inQuad(clamp((t - DUR + 0.22) / 0.22, 0, 1))), h = H - sink;
    if (h < 3) return;
    const l = Math.round(gx - W / 2), y1 = Math.round(gy + 3), top = Math.round(y1 - h), in0 = l + 7, w = W - 14;
    g.ellipse(gx, y1, W * 0.75, 7, 0x000000, 0.5, true);
    g.glow(gx, gy - h * 0.5, 60, SOUL[1], 0.5 * open);
    g.rect(l - 1, top - 1, W + 2, h + 2, INK);
    // what is on the other side
    const gap = Math.round((w * open) / 2);
    for (let iy = top + 7; iy < y1; iy++)
      for (let ix = -gap; ix < gap; ix++) {
        const n = tileNoise(ix * 1.3 + 40, iy * 0.8 + t * 60), v = 1 - Math.abs(ix) / (w / 2 + 2);
        g.px(gx + ix, iy, v * 0.8 + n * 0.7 > 1 ? SOUL[3] : v * 0.8 + n * 0.7 > 0.72 ? SOUL[2] : SOUL[1]);
        g.lit(gx + ix, iy, SOUL[1], 0.3);
      }
    // two leaves drawn aside
    for (const d of [-1, 1]) {
      const x0 = d < 0 ? in0 : gx + gap, lw = w / 2 - gap;
      if (lw > 0) {
        g.rect(x0, top + 7, lw, h - 7, 0x2c2858);
        g.rect(d < 0 ? x0 + lw - 1 : x0, top + 7, 1, h - 7, SOUL[2]);
      }
    }
    // posts and lintel in stepped stone
    for (const bx of [l, l + W - 7]) {
      g.rect(bx, top, 7, h, 0x4a467e);
      g.rect(bx, top, 2, h, 0x8a88c8);
      for (let q = top + 12; q < y1 - 2; q += 10) g.rect(bx, q, 7, 1, SOUL[0]);
      g.rect(bx - 2, y1 - 5, 11, 5, 0x4a467e);
      g.rect(bx - 2, y1 - 5, 11, 1, 0x8a88c8);
    }
    g.rect(l - 5, top - 5, W + 10, 9, INK);
    g.rect(l - 4, top - 4, W + 8, 7, 0x5a56a0);
    g.rect(l - 4, top - 4, W + 8, 2, 0xa8a8e0);
    g.rect(l + 4, top - 9, W - 8, 5, INK);
    g.rect(l + 5, top - 8, W - 10, 4, 0x4a467e);
    g.rect(l + 5, top - 8, W - 10, 1, 0xa8a8e0);
    g.quad(gx, top - 0.5, PI / 4, -2.5, -2.5, 5, 5, mix(SOUL[1], 0xffffff, open));
    for (const bx of [l - 2, l + W + 2]) flameTongue(g, bx, top - 4, 7, 15 * k, t, bx, Fuel.Star);
  }
};

export const NECRO: [[Cast, Cast], [Cast, Cast]] = [[host, ribs], [reap, river]];
