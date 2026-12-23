// The skills of the advanced classes. Each is a function on the job's controller, two per class, and stands beside
// the base skill it grew out of rather than changing it. Same rule as in jobs.ts: damage only through hit / area.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, clamp, ease, hash2, mix, rand } from '../engine/math';
import { INK, arrow, brackets, crag, cracks, crescent, front, horn, lava, rays, zone } from './advArt';
import { HALF, type Stem, briar, even, runner, tendril } from './briar';
import type { Enemy } from './enemies';
import { Fuel, flameTongue, tileNoise } from './fire';
import { PK } from './fx';
import type { Ent, JobCtl } from './jobs';
import { scorched } from './skillArt';

type Cast = (c: JobCtl, aim: number) => void;
const { cos, sin, PI } = Math;

/** how strongly a thing that lives dur seconds shows: in over `a`, out over `b` */
const inOut = (e: Ent, a: number, b: number) => clamp(Math.min(e.t / a, (e.dur - e.t) / b), 0, 1);

/** the moment of a blow: torn light over it and one wave under it */
function strike(c: JobCtl, x: number, y: number, r: number, col: number, dur = 0.38, spikes = 14) {
  const seed = rand(0, 99);
  c.add(dur, {
    floor: (g, e) => {
      const q = e.t / dur;
      front(g, x, y, r * (0.25 + 0.75 * ease.outCubic(q)), r * 0.24 * (1 - q * 0.6), col, (1 - q) * 0.95);
    },
    over: (g, e) => {
      const q = e.t / (dur * 0.6);
      if (q < 1 && spikes) rays(g, x, y, r * (0.7 + 0.5 * ease.outCubic(q)), spikes, seed, col, (1 - q) * 0.95, 0.09 * (1 - q * 0.6));
    },
  });
}

// ---------------- mercenary → bombardier ----------------
/** an explosion: a white heart, a rolling ball, smoke and a burnt mark; only the big ones push a wave out */
function blast(c: JobCtl, x: number, y: number, r: number, k: number, wave = false) {
  const fx = c.run.fx, seed = rand(0, 99);
  fx.flare(x, y, 6 + r * 0.22, 0xffffff, 0.08);
  fx.light(x, y, r * 2.4, 0xff6a2a, 0.7 * Math.min(1, k + 0.2), 0.35);
  fx.fireball(x, y, r * 0.85, Fuel.Fire, Math.min(1.25, 0.5 + k * 0.5));
  // the ball rises as it rolls
  for (let i = 0; i < 5 * k + 3; i++) fx.flame(x + rand(-r, r) * 0.3, y, rand(-14, 14), -r * rand(2, 4.4), rand(0.35, 0.65), r * rand(0.16, 0.28), Fuel.Fire, { drag: 3.4, heat: 1.1 });
  fx.sparks(x, y, -PI / 2, 1.5, Math.round(8 + 10 * k), 270, 0xff8a3a, 0xffffff, 0.4);
  c.later(0.18, () => fx.smoke(x, y - r * 0.4, Math.round(5 + 5 * k), 0x2a2228, 3 + r * 0.1, 1.2));
  c.scar(x, y, r * 0.75, 0xff5a1a);
  c.shake(3 + 6 * k);
  if (wave) strike(c, x, y, r * 1.3, 0xffb060, 0.4, 16);
  else c.add(0.12, { over: (g, e) => rays(g, x, y, r * 1.15, 9, seed, 0xffb060, 1 - e.t / e.dur, 0.12) });
}
/** a finned shell, nose along ang */
function bomb(g: Gfx, x: number, y: number, ang: number, s: number) {
  const ca = cos(ang), sa = sin(ang), p = (u: number, v: number) => [x + (ca * u - sa * v) * s, y + (sa * u + ca * v) * s];
  g.poly([...p(7.4, 0), ...p(3.4, 4.2), ...p(-4.4, 3.4), ...p(-8, 5.4), ...p(-8, -5.4), ...p(-4.4, -3.4), ...p(3.4, -4.2)], INK);
  g.poly([...p(-4, 0), ...p(-7.2, 4.4), ...p(-7.2, -4.4)], 0xc83a22);
  g.poly([...p(-4.4, 2.4), ...p(3, 3.2), ...p(6.2, 0), ...p(-4.4, 0)], 0x4a4652);
  g.poly([...p(-4.4, -2.4), ...p(3, -3.2), ...p(6.2, 0), ...p(-4.4, 0)], 0x8a8694);
  g.poly([...p(0.2, 3), ...p(2, 3.1), ...p(2, -3.1), ...p(0.2, -3)], 0xffd27a);
}
/** a burning trail through the places it has been: at(q) for q from now back to `len` */
function trail(g: Gfx, at: (back: number) => [number, number], len: number, w: number, k: number) {
  const n = 9;
  let [px, py] = at(0);
  for (let i = 1; i <= n; i++) {
    const u = i / n, [x, y] = at(u * len);
    g.beam(px, py, x, y, w * (1 - u) + 0.6, u < 0.2 ? 0xfff0c0 : u < 0.45 ? 0xffa83a : u < 0.7 ? 0xd8481a : 0x5a2a24, k * (1 - u * 0.75));
    if (u < 0.5) g.glowLine(px, py, x, y, w * 1.6, 0xff7a2a, 0.3 * k * (1 - u));
    px = x;
    py = y;
  }
}
/** heat round the body for as long as a cry lasts */
function fervour(c: JobCtl, dur: number, a: number, b: number) {
  const p = c.p, fx = c.run.fx;
  c.add(dur, {
    upd: (dt) => {
      if (Math.random() < dt * 26) fx.spawn(PK.Ember, p.x + rand(-10, 10), p.y + 5, rand(-4, 4), rand(-80, -34), 0.6, a, { c2: b });
    },
    floor: (g, e) => {
      const k = Math.min(1, (e.dur - e.t) * 2), u = (e.t * 0.9) % 1;
      front(g, p.x, p.y + 2, 8 + u * 20, 9, a, 0.6 * (1 - u) * k);
      g.glow(p.x, p.y, 30, a, 0.3 * k);
    },
  });
}

const cluster: Cast = (c) => {
  const p = c.p, sx = p.x, sy = p.y, [tx, ty] = c.crowd(155, 46), R = 48, T = 0.5;
  sfx.cue('j_merc_pin');
  c.add(T, {
    floor: (g, e) => {
      const k = e.t / T;
      zone(g, tx, ty, R * (0.6 + 0.4 * ease.outCubic(k)), 0xff4a1a, 0xff8a4a, 0.5 + 0.4 * k);
      brackets(g, tx, ty, R * (1.25 - 0.55 * ease.outCubic(k)), (1 - ease.outCubic(k)) * 1.2, 0xffd27a, Math.min(1, k * 4));
      g.ellipse(sx + (tx - sx) * k, sy + (ty - sy) * k, 7, 4, 0x000000, 0.45, true);
    },
    over: (g, e) => {
      const at = (q: number): [number, number] => {
        const k = clamp((e.t - q) / T, 0, 1);
        return [sx + (tx - sx) * k, sy + (ty - sy) * k - sin(k * PI) * 66];
      };
      const [x, y] = at(0), [bx, by] = at(0.02);
      trail(g, at, 0.24, 7, 1);
      bomb(g, x, y, Math.atan2(y - by, x - bx), 1.6);
    },
    end: () => {
      blast(c, tx, ty, R, 1.1, true);
      sfx.cue('j_merc_boom');
      c.run.hitstop(c.puppet ? 0 : 0.06);
      c.area(tx, ty, R, 3.3, 200);
      // seven charges are thrown clear and go off one after another, round the clock
      const turn = rand(0, TAU);
      for (let i = 0; i < 7; i++) {
        const a = turn + (i / 7) * TAU, d = 50 + (i % 2) * 12, x = tx + cos(a) * d, y = ty + sin(a) * d * 0.88, dur = 0.42 + i * 0.065;
        const at = (t: number): [number, number] => {
          const k = clamp(t / dur, 0, 1), m = ease.outQuad(k);
          return [tx + (x - tx) * m, ty + (y - ty) * m - sin(k * PI) * 40];
        };
        c.add(dur, {
          floor: (g, e) => {
            const [bx] = at(e.t), m = ease.outQuad(e.t / dur);
            g.ellipse(bx, ty + (y - ty) * m, 4, 2.4, 0x000000, 0.45, true);
          },
          over: (g, e) => {
            const [bx, by] = at(e.t), [qx, qy] = at(e.t - 0.02);
            trail(g, (q) => at(e.t - q), 0.2, 4.4, 1);
            bomb(g, bx, by, Math.atan2(by - qy, bx - qx), 0.85);
          },
          end: () => {
            blast(c, x, y, 21, 0.4);
            sfx.cue('j_merc_pop');
            c.area(x, y, 21, 1.3, 110);
          },
        });
      }
    },
  });
};

const carpet: Cast = (c, aim) => {
  const p = c.p, ox = p.x, oy = p.y, ca = cos(aim), sa = sin(aim), N = 14, LEN = 222, HALF = 34;
  const at = (u: number, v: number): [number, number] => [ox + ca * u - sa * v, oy + sa * u + ca * v];
  sfx.cue('j_merc_plane');
  c.buff(6, 0, 0.35);
  fervour(c, 6, 0xff6a2a, 0xffd27a);
  // one marked lane, its chevrons running the way the bombs will
  c.add(1.15, {
    floor: (g, e) => {
      const k = inOut(e, 0.14, 0.25), L = LEN * ease.outCubic(Math.min(1, e.t / 0.3));
      g.poly([...at(10, -HALF), ...at(10 + L, -HALF), ...at(10 + L, HALF), ...at(10, HALF)], 0xff3a12, 0.15 * k, true);
      for (const s of [-1, 1]) {
        g.beam(...at(10, s * HALF), ...at(10 + L, s * HALF), 2.6, 0xff7a3a, 0.95 * k);
        g.glowLine(...at(10, s * HALF), ...at(10 + L, s * HALF), 9, 0xff4a1a, 0.4 * k);
      }
      for (let i = 0; i < 7; i++) {
        const u = 10 + ((i * 34 + e.t * 190) % (LEN + 10)), f = clamp(Math.min(u - 10, L - u + 10) / 24, 0, 1) * k * 0.85;
        if (f > 0) for (const s of [-1, 1]) g.poly([...at(u + 13, 0), ...at(u - 3, s * 19), ...at(u - 11, s * 19), ...at(u + 5, 0)], 0xffb060, f, true);
      }
    },
  });
  // the shadow of a flying wing, very large, goes over
  c.add(0.95, {
    floor: (g, e) => {
      const d = -210 + (e.t / e.dur) * 620, k = 0.62, P = (u: number, v: number): [number, number] => at(d + u, v);
      const N0 = P(52, 0), C = P(-16, 0);
      for (const s of [-1, 1]) {
        g.tri(...N0, ...P(-46, s * 92), ...P(-26, s * 40), 0x000000, k, true);
        g.tri(...N0, ...P(-26, s * 40), ...C, 0x000000, k, true);
        for (const v of [14, 27]) g.glow(...P(-22 - v * 0.2, s * v), 11, 0xff6a2a, 0.8);
      }
    },
  });
  for (let i = 0; i < N; i++) {
    const d = 24 + Math.floor(i / 2) * 28 + (i % 2) * 11, side = (i % 2 ? 1 : -1) * 17 + rand(-3, 3), [x, y] = at(d, side);
    c.later(0.34 + i * 0.05, () =>
      c.add(0.34, {
        floor: (g, e) => {
          const k = e.t / e.dur;
          g.ellipse(x, y, 3 + 6 * k, 2 + 4 * k, 0x000000, 0.55 * k, true);
        },
        over: (g, e) => {
          const pos = (q: number): [number, number] => {
            const z = (1 - ease.inQuad(clamp((e.t - q) / e.dur, 0, 1))) * 175;
            return [x - ca * z * 0.34, y - z];
          };
          trail(g, pos, 0.13, 5, 0.85);
          bomb(g, ...pos(0), Math.atan2(1, ca * 0.34), 1.35);
        },
        end: () => {
          blast(c, x, y, 27, 0.55);
          sfx.cue('j_merc_pop');
          c.area(x, y, 27, 1.75, 130, { stun: 0.4 });
        },
      }),
    );
  }
};

// ---------------- mercenary → warlord ----------------
/** a war banner hung from a crossbar: gold-edged, forked at the foot, a square crown on it; its pole stands at (x, y) */
function banner(g: Gfx, x: number, y: number, t: number, H: number, a: number) {
  const W = 34, tall = 44, top = y - H + 5, x0 = Math.round(x - W / 2);
  g.beam(x, y, x, y - H - 4, 4.4, INK, a);
  g.beam(x, y, x, y - H - 4, 2.2, 0x9a6a2a, a);
  g.line(x - 1, y, x - 1, y - H - 4, 0xe8b85a, a);
  for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W, m = Math.abs(u - 0.5) * 2, end = tall - (1 - m) * 13;
    for (let j = 0; j < end; j++) {
      const v = j / tall, sway = sin(t * 4.2 - v * 5 + u * 1.6), dx = Math.round(sway * 3.4 * v), lit = cos(t * 4.2 - v * 5 + u * 1.6 + u * 5);
      const px = i, py = j, rim = px < 2 || px >= W - 2 || j > end - 3 || j < 2, in2 = (px === 4 || px === W - 5) && j > 4 && j < end - 5;
      // the crest: a crown of three blocks over a bar
      const ex = px - W / 2 + 0.5, ey = j - 17, ax = Math.abs(ex);
      const crown = (ey >= 4 && ey <= 7 && ax < 8.6) || (ey >= -1 && ey < 4 && ((ax > 5.2 && ax < 8.6) || ax < 1.8)) || (ey >= -4 && ey < -1 && ax < 1.8);
      const col = rim || in2 ? 0xe8a83a : crown ? 0xffe9a8 : 0xa81e1a;
      g.blend(x0 + i + dx, top + j, mix(col, lit > 0 ? 0xffd0a0 : 0x1a0408, Math.abs(lit) * (lit > 0 ? 0.2 : 0.42)), a);
    }
  }
  g.beam(x - W / 2 - 4, top, x + W / 2 + 4, top, 5, INK, a);
  g.beam(x - W / 2 - 3, top, x + W / 2 + 3, top, 2.6, 0xe8b85a, a);
  for (const s of [-1, 1]) g.quad(x + s * (W / 2 + 4), top, PI / 4, -2.5, -2.5, 5, 5, 0xffe9a8, a);
  // spearhead on top
  g.poly([x - 5, y - H - 3, x, y - H - 17, x + 5, y - H - 3, x, y - H + 1], INK, a);
  g.poly([x - 3.6, y - H - 3.4, x, y - H - 15, x, y - H - 0.6], 0xffffff, a);
  g.poly([x + 3.6, y - H - 3.4, x, y - H - 15, x, y - H - 0.6], 0xe8a83a, a);
}

const standard: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, m = run.mods, [x, y] = c.crowd(95, 50), R = 64, H = 62, seed = rand(0, 99);
  sfx.cue('j_lord_call');
  let on = false, tk = 0.9, beat = 9;
  const lift = (to: boolean) => {
    if (on === to || c.puppet) return;
    on = to;
    m.fireRate += to ? 0.4 : -0.4;
  };
  c.add(0.28, {
    floor: (g, e) => g.ellipse(x, y, 20 * (e.t / e.dur), 11 * (e.t / e.dur), 0x000000, 0.55, true),
    over: (g, e) => {
      const z = (1 - ease.inQuad(e.t / e.dur)) * 210;
      g.poly([x - 9, y - z - 40, x, y - z - 210, x + 9, y - z - 40], 0xffc84a, 0.5, true);
      banner(g, x, y - z, 0, H, 1);
    },
    end: () => {
      strike(c, x, y, R + 22, 0xffc84a, 0.45, 18);
      fx.light(x, y, 120, 0xffb82a, 1, 0.4);
      fx.dust(x, y, 22);
      fx.shards(x, y, 14, 0xffd45a, 0x8a5a1a, 1.4);
      c.shake(8);
      run.hitstop(c.puppet ? 0 : 0.06);
      sfx.cue('j_lord_land');
      c.area(x, y, R, 2.8, 230, { stun: 0.8 });
      c.add(8, {
        upd: (dt, e) => {
          lift(!p.dead && Math.hypot(p.x - x, p.y - y) < R && e.t < e.dur - 0.05);
          beat += dt;
          tk -= dt;
          if (tk <= 0) {
            tk += 0.9;
            beat = 0;
            c.area(x, y, R, 0.95, 60);
            sfx.cue('j_lord_beat');
          }
          if (Math.random() < dt * 24) {
            const a = rand(0, TAU), r = R * rand(0.75, 1);
            fx.spawn(PK.Ember, x + cos(a) * r, y + sin(a) * r, 0, rand(-55, -22), rand(0.5, 0.95), 0xffa82a, { c2: 0xfff2c0 });
          }
        },
        floor: (g, e) => {
          const k = inOut(e, 0.25, 0.5), w = beat * 1.5;
          zone(g, x, y, R, 0xffa01e, 0xffd868, (0.85 + 0.15 * Math.max(0, 1 - beat * 3)) * k);
          cracks(g, x, y, 30, 7, seed, 1, 0.75 + 0.25 * Math.max(0, 1 - beat * 2), 0xffb82a, k);
          // each beat of the drum runs out to the edge
          if (w < 1) front(g, x, y, R * ease.outQuad(w), 12, 0xffc84a, (1 - w) * 0.95 * k);
          // light travels round the border
          for (let i = 0; i < 3; i++) crescent(g, x, y, R + 1, e.t * 1.1 + (i / 3) * TAU, e.t * 1.1 + (i / 3) * TAU + 1.05, 5, 0xffc84a, 0.95 * k, 0xfffbe0);
        },
        over: (g, e) => {
          const k = Math.min(1, (e.dur - e.t) * 3);
          banner(g, x, y, e.t, H, k);
          g.glow(x, y - 38, 42, 0xffa82a, (0.2 + 0.25 * Math.max(0, 1 - beat * 2.4)) * k);
        },
        end: () => lift(false),
      });
    },
  });
};

/** one knight of the charge: a square of red and gold behind a lance longer than itself */
function lancer(g: Gfx, x: number, y: number, a: number, s: number, f: number) {
  const ca = cos(a), sa = sin(a), p = (u: number, v: number): [number, number] => [x + (ca * u - sa * v) * s, y + (sa * u + ca * v) * s], up = ca >= 0 ? -1 : 1;
  // lance: butt, guard, long tapering cone
  g.poly([...p(49, 0), ...p(8, 5.4), ...p(-10, 2.4), ...p(-10, -2.4), ...p(8, -5.4)], INK, f);
  g.beam(...p(-9, 0), ...p(8, 0), 2.6 * s, 0x9a6a2a, f);
  g.tri(...p(46, 0), ...p(9, 0), ...p(9, up * 4), 0xfffbe0, f);
  g.tri(...p(46, 0), ...p(9, 0), ...p(9, -up * 4), 0xd8942a, f);
  g.quad(x, y, a, -8 * s, -8 * s, 16 * s, 16 * s, INK, f);
  g.quad(x, y, a, -7 * s, -7 * s, 14 * s, 14 * s, 0xffc84a, f);
  g.quad(x, y, a, -5.4 * s, -5.4 * s, 10.8 * s, 10.8 * s, 0xa81e1a, f);
  g.quad(x, y, a, -5.4 * s, (up < 0 ? -5.4 : 2.4) * s, 10.8 * s, 3 * s, 0xe0503a, f);
  g.quad(x, y, a, -2 * s, -2 * s, 4 * s, 4 * s, 0xffe9a8, f);
}

const charge: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, ca = cos(aim), sa = sin(aim), ox = p.x, oy = p.y, T = 0.95;
  sfx.cue('j_lord_charge');
  c.shake(6);
  c.buff(6, 0.2, 0.35);
  fervour(c, 6, 0xffb82a, 0xfff2c0);
  for (const i of [0, 6, 1, 5, 2, 4, 3]) {
    const o = Math.abs(i - 3), side = (i - 3) * 20, lag = o * 0.055, seen = new Set<Enemy>(), size = 1.15 - o * 0.09;
    const at = (t: number): [number, number] => {
      const q = clamp((t - lag) / T, 0, 1), d = -34 + 285 * (q * q * 0.55 + q * 0.45);
      return [ox + ca * d - sa * side, oy + sa * d + ca * side];
    };
    let dust = 0;
    c.add(T + lag + 0.2, {
      upd: (dt, e) => {
        const [x, y] = at(e.t);
        if (e.t < lag || e.t > T + lag) return;
        dust += dt * 30;
        if (dust > 1) {
          dust = 0;
          fx.dust(x - ca * 8, y + 6, 1);
          fx.spawn(PK.Ember, x - ca * 10 + rand(-4, 4), y - sa * 10 + rand(-4, 4), -ca * 60, -sa * 60 - 16, rand(0.3, 0.6), 0xffa82a, { c2: 0xfff2c0 });
        }
        for (const v of c.foes(x, y, 12)) {
          if (seen.has(v)) continue;
          seen.add(v);
          c.hit(v, 2.5, ca * 230, sa * 230, { stun: 0.5 });
          const vx = v.x, vy = v.y, seed = rand(0, 99);
          c.add(0.16, { over: (g, e2) => rays(g, vx, vy, 17, 4, seed, 0xffc84a, 1 - e2.t / 0.16, 0.13) });
          fx.sparks(v.x, v.y, aim, 0.6, 4, 280, 0xffc84a, 0xffffff, 0.3);
          sfx.cue('j_lord_trample');
        }
      },
      floor: (g, e) => {
        // a road of light behind each of them, narrowing to nothing
        const f = inOut(e, 0.1, 0.25), n = 10, L = 0.34;
        for (let q = 0; q < n; q++) {
          const [ax, ay] = at(e.t - (q / n) * L), [bx, by] = at(e.t - ((q + 1) / n) * L), w0 = 7.4 * (1 - q / n), w1 = 7.4 * (1 - (q + 1) / n);
          g.poly([ax - sa * w0, ay + ca * w0, bx - sa * w1, by + ca * w1, bx + sa * w1, by - ca * w1, ax + sa * w0, ay - ca * w0], mix(0xffc84a, 0xc82a1a, q / n), f * 0.75 * (1 - q / n), true);
        }
        const [x, y] = at(e.t), [bx, by] = at(e.t - L);
        g.glowLine(x, y, bx, by, 13, 0xffa82a, 0.3 * f);
      },
      over: (g, e) => {
        const f = inOut(e, 0.1, 0.2), [x, y] = at(e.t), v = clamp((e.t - lag) / 0.35, 0, 1) * f;
        lancer(g, x, y, aim, size, f);
        // one bow wave stands before the whole line, carried by the one who leads it
        if (i === 3)
          crescent(g, x - ca * 52, y - sa * 52, 122, aim - 0.95, aim + 0.95, 11, 0xffc84a, 0.85 * v);
        g.glow(x + ca * 30, y + sa * 30, 24, 0xffa82a, 0.4 * v);
      },
    });
  }
};

// ---------------- hunter → divine archer ----------------
const lightShot: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, T = 0.55;
  sfx.cue('j_bow_draw');
  c.add(T, {
    upd: (_dt, e) => {
      // his own bow swings round to the mark and is drawn
      const a = p.swordAim, q = e.t / T, b = rand(0, TAU), d = rand(26, 50), x = p.x + cos(a) * 24, y = p.y + sin(a) * 24;
      c.bow = { a, draw: ease.outCubic(q), s: 1 + 0.5 * ease.outBack(Math.min(1, q * 2.4)) };
      fx.spawn(PK.Mote, x + cos(b) * d, y + sin(b) * d, -cos(b) * d * 3, -sin(b) * d * 3, 0.3, 0xb8f04a, { c2: 0xffffff, drag: 0 });
    },
    floor: (g, e) => {
      // the line of the shot, widening out of nothing
      const a = p.swordAim, k = e.t / T, ca = cos(a), sa = sin(a), L = 420 * ease.outCubic(k), w = 7 * k;
      g.poly([p.x, p.y, p.x + ca * L - sa * w, p.y + sa * L + ca * w, p.x + ca * L + sa * w, p.y + sa * L - ca * w], 0xb8f04a, 0.1 + 0.2 * k, true);
      g.glow(p.x + ca * 30, p.y + sa * 30, 30 + 20 * k, 0xb8f04a, 0.5 * k);
    },
    end: () => {
      const a = p.swordAim, ca = cos(a), sa = sin(a), x = p.x + ca * 16, y = p.y + sa * 16, L = 440, seed = rand(0, 99);
      c.bow = { a, draw: 0, s: 1.5 };
      c.later(0.3, () => (c.bow = null));
      sfx.cue('j_bow_loose');
      if (!c.puppet) {
        run.camKick(a, 9);
        run.hitstop(0.08);
        run.flash(0.1, 0xe8ffb0);
      }
      c.shake(9);
      fx.light(x, y, 110, 0xb8f04a, 1, 0.3);
      for (const v of run.enemies) {
        if (v.dead || v.spawnT > 0.2) continue;
        const dx = v.x - x, dy = v.y - y, u = dx * ca + dy * sa;
        if (u < -8 || u > L || Math.abs(-dx * sa + dy * ca) > 13 + v.r) continue;
        c.hit(v, 8, ca * 210, sa * 210, { crit: true, stun: 0.4 });
        fx.sparks(v.x, v.y, a, 0.4, 12, 340, 0xc8f04a, 0xffffff, 0.35);
      }
      const P = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
      c.add(0.62, {
        over: (g, e) => {
          const q = e.t / e.dur, head = 70 + 420 * clamp(e.t / 0.12, 0, 1), k = Math.pow(1 - q, 1.4), tail = 460 * ease.inQuad(clamp((e.t - 0.1) / 0.5, 0, 1));
          // one long blade of light, broad behind the head and fine where it left the string
          const mid = tail + (head - tail) * 0.72;
          for (const [w, col, al] of [[15, 0x7ac81e, 0.5], [9.5, 0xc8f45a, 0.9], [4.6, 0xffffff, 1]] as const) {
            const h = w * k;
            g.poly([...P(tail, 0), ...P(mid, h), ...P(head, 0), ...P(mid, -h)], col, al * Math.min(1, k * 1.6), true);
          }
          g.glowLine(...P(tail, 0), ...P(head, 0), 26, 0xb8f04a, 0.55 * k);
          if (e.t < 0.16) arrow(g, ...P(head + 8, 0), a, 74, 8, 1);
          // the air bows out ahead of it, again and again down the line
          for (let i = 0; i < 4; i++) {
            const s = (e.t - 0.015 - i * 0.022) / 0.34;
            if (s <= 0 || s >= 1) continue;
            const r = (20 + 22 * ease.outCubic(s)) * (1 - i * 0.12);
            crescent(g, ...P(52 + i * 88 - r, 0), r, a - 1.05, a + 1.05, 6 * (1 - s) + 1, 0xb8f04a, (1 - s) * 0.95);
          }
          if (e.t < 0.12) rays(g, x + ca * 12, y + sa * 12, 40, 11, seed, 0xc8f45a, 1 - e.t / 0.12, 0.1);
        },
      });
      for (let i = 0; i < 46; i++) {
        const u = rand(10, L), v = rand(-9, 9);
        fx.spawn(PK.Mote, ...P(u, v), -sa * v * 5 + ca * 40, ca * v * 5 + sa * 40 - 14, rand(0.4, 1), 0xb8f04a, { c2: 0xffffff });
      }
    },
  });
};

const skyArrows: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, [cx, cy] = c.crowd(170, 60), R = 66, T = 2.5, LEAN = -0.24;
  let acc = 0, tk = 0;
  sfx.cue('j_hunt_volley');
  // a sheaf goes up from the bow
  c.add(0.34, {
    upd: () => (c.bow = { a: -PI / 2 + clamp((cx - p.x) * 0.002, -0.4, 0.4), draw: 0, s: 1.25 }),
    over: (g, e) => {
      for (let i = 0; i < 7; i++) {
        const q = (e.t - i * 0.014) / 0.24, a = -PI / 2 + (i - 3) * 0.1 + clamp((cx - p.x) * 0.002, -0.4, 0.4), d = 20 + 260 * ease.inQuad(clamp(q, 0, 1));
        if (q > 0 && q < 1) arrow(g, p.x + cos(a) * d, p.y - 6 + sin(a) * d, a, 24, 2.6, 1, 46);
      }
    },
    end: () => (c.bow = null),
  });
  const falls: { x: number; y: number; t: number; s: number }[] = [];
  c.add(T, {
    upd: (dt, e) => {
      if (e.t < 0.2) return;
      if (e.t < T - 0.3) acc += dt * 44;
      while (acc > 1) {
        acc--;
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R * 0.95;
        falls.push({ x: cx + cos(a) * r, y: cy + sin(a) * r, t: e.t, s: rand(0, 99) });
      }
      while (falls.length && e.t - falls[0].t > 0.62) falls.shift();
      tk -= dt;
      if (tk <= 0) {
        tk = c.tick * 1.2;
        c.area(cx, cy, R, 3 * tk, 14);
        sfx.cue('j_hunt_rain');
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.2, 0.2);
      zone(g, cx, cy, R, 0x8ad02a, 0xe8ffa0, 0.85 * k);
      for (let i = 0; i < 2; i++) crescent(g, cx, cy, R + 1, -e.t * 1.4 + i * PI, -e.t * 1.4 + i * PI + 1.3, 5, 0xc8f45a, 0.9 * k);
      for (const f of falls) {
        const q = (e.t - f.t - 0.13) / 0.2;
        if (q > 0 && q < 1) front(g, f.x, f.y, 3 + 10 * ease.outCubic(q), 6, 0xc8f45a, (1 - q) * 0.8);
      }
    },
    over: (g, e) => {
      for (const f of falls) {
        const q = (e.t - f.t) / 0.13, up = Math.max(0, 1 - q) * 190, k = 1 - clamp((e.t - f.t - 0.3) / 0.32, 0, 1);
        arrow(g, f.x + sin(LEAN) * up, f.y - up, PI / 2 + LEAN, 24, 2.8, k, q < 1 ? 60 : 0);
        if (q >= 1 && q < 1.9) rays(g, f.x, f.y, 13, 6, f.s, 0xc8f45a, 1.9 - q, 0.16);
      }
      // where the last one will come down, the sky opens
      const w = clamp((e.t - (T - 0.75)) / 0.75, 0, 1);
      if (w > 0) {
        const h = 2 + 15 * w * w;
        g.poly([cx - h * 1.8, cy - 270, cx + h * 1.8, cy - 270, cx + h, cy, cx - h, cy], 0xb8f04a, 0.3 * w, true);
        g.glowLine(cx, cy - 260, cx, cy, 14 + 14 * w, 0xb8f04a, 0.4 * w);
      }
    },
    end: () => {
      c.add(0.12, {
        over: (g, e) => arrow(g, cx, cy - (1 - e.t / e.dur) * 260, PI / 2, 104, 13, 1, 150),
        end: () => {
          const seed = rand(0, 99);
          sfx.cue('j_bow_great');
          c.shake(10);
          if (!c.puppet) {
            run.hitstop(0.09);
            run.flash(0.12, 0xe8ffb0);
          }
          fx.light(cx, cy, 170, 0xb8f04a, 1, 0.5);
          strike(c, cx, cy, R + 34, 0xc8f45a, 0.5, 20);
          fx.dust(cx, cy, 24);
          fx.sparks(cx, cy, -PI / 2, 1.5, 34, 330, 0xc8f04a, 0xffffff, 0.5);
          c.area(cx, cy, R + 4, 3.6, 260, { stun: 1, crit: true });
          c.add(1.15, {
            floor: (g, e) => {
              const k = clamp((e.dur - e.t) * 2, 0, 1);
              g.ellipse(cx, cy, 15, 9, 0x0a1406, 0.7 * k, true);
              cracks(g, cx, cy, R * 0.95, 11, seed, clamp(e.t / 0.16, 0, 1), 1 - e.t / e.dur, 0xc8f45a, k);
            },
            over: (g, e) => {
              const k = clamp((e.dur - e.t) * 2.6, 0, 1), sh = sin(e.t * 80) * 2.4 * Math.exp(-e.t * 9), b = Math.pow(clamp(1 - e.t / 0.6, 0, 1), 2);
              if (b > 0) g.poly([cx - 26 * b, cy - 260, cx + 26 * b, cy - 260, cx + 17 * b, cy + 3, cx - 17 * b, cy + 3], 0xc8f45a, 0.55 * b, true);
              arrow(g, cx + sh * 0.4, cy + 8, PI / 2 + sh * 0.012, 104, 13, k);
              if (k < 1) for (let i = 0; i < 2; i++) fx.spawn(PK.Mote, cx + rand(-13, 13), cy - rand(0, 104), rand(-12, 12), rand(-50, -10), rand(0.4, 0.8), 0xb8f04a, { c2: 0xffffff });
            },
          });
          for (let i = 0; i < 34; i++) fx.spawn(PK.Mote, cx + rand(-R, R), cy + rand(-R, R) * 0.8, rand(-8, 8), rand(-70, -20), rand(0.6, 1.3), 0xb8f04a, { c2: 0xffffff });
        },
      });
    },
  });
};

// ---------------- hunter → king of thorns ----------------
/** a flat rose: three rounds of petals, each turned against the last */
function rose(g: Gfx, x: number, y: number, r: number, rot: number, k: number) {
  if (r < 1.5) return;
  if (r > 6)
    for (let i = 0; i < 3; i++) {
      const a = rot * 0.4 + (i / 3) * TAU + 0.4, L = r * 1.45;
      g.poly([x, y, x + cos(a - 0.35) * L * 0.75, y + sin(a - 0.35) * L * 0.75, x + cos(a) * L, y + sin(a) * L, x + cos(a + 0.35) * L * 0.75, y + sin(a + 0.35) * L * 0.75], 0x1f7a3a, k);
    }
  for (const [R, off, dark, light] of [[1, 0, 0xc82a6a, 0xff6aa8], [0.68, 0.63, 0xe84a8a, 0xff9ac8], [0.38, 0.2, 0xff8abc, 0xffe0f0]] as const)
    for (let i = 0; i < 5; i++) {
      const a = rot + off + (i / 5) * TAU, L = r * R, w = L * 0.62, p = (u: number, v: number) => [x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v];
      g.poly([x, y, ...p(L * 0.55, w), ...p(L * 0.95, w * 0.5), ...p(L * 0.95, -w * 0.5), ...p(L * 0.55, -w)], dark, k);
      g.poly([...p(L * 0.2, 0), ...p(L * 0.55, w * 0.7), ...p(L * 0.86, w * 0.3), ...p(L * 0.86, -w * 0.4), ...p(L * 0.55, -w * 0.72)], light, k);
    }
  g.disc(x, y, Math.max(1, r * 0.16), 0xffe86a, k);
}
const petals = (c: JobCtl, x: number, y: number, n: number, v = 1) => {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), s = rand(20, 110) * v;
    c.run.fx.spawn(PK.Shard, x, y, cos(a) * s, sin(a) * s, rand(0.7, 1.5), i % 3 ? 0xff9acc : 0xffe0f0, { c2: 0xd85a9a, vz: rand(30, 110), g: 150, va: rand(-9, 9), s: rand(2, 3.6), drag: 1.8, z: 4 });
  }
};
/** a burst of torn leaves */
const leaves = (c: JobCtl, x: number, y: number, n: number, v = 1) => {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), s = rand(30, 120) * v;
    c.run.fx.spawn(PK.Shard, x, y, cos(a) * s, sin(a) * s, rand(0.5, 1), i % 3 ? 0x4aa84a : 0xb4e46a, { c2: 0x1d5230, vz: rand(20, 90), g: 170, va: rand(-10, 10), s: rand(1.8, 3.2), drag: 2, z: 3 });
  }
};

// One briar per victim. It runs out along the floor, winds twice round whatever stands there, and pulls tight.
const thorns: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, list = c.foes(p.x, p.y, 165), picks: [number, number, Enemy | null][] = [], SPACE = 42, ox = p.x, oy = p.y + 3;
  const free = (x: number, y: number) => picks.every(([a, b]) => Math.hypot(x - a, y - b) > SPACE);
  for (const v of list) if (picks.length < 5 && free(v.x, v.y)) picks.push([v.x, v.y, v]);
  for (let i = 0; i < 9 && picks.length < 5; i++) {
    const a = aim + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55, d = 54 + (i % 3) * 24, x = p.x + cos(a) * d, y = p.y + sin(a) * d;
    if (free(x, y)) picks.push([x, y, null]);
  }
  sfx.cue('j_thorn_sow');
  leaves(c, ox, oy, 12, 0.8);
  picks.forEach(([x, y, prey], i) =>
    c.later(0.03 + i * 0.05, () => {
      const R = 25, GO = 0.2, WIND = 0.2, SHUT = GO + WIND, D = GO + 2.3, OUT = 0.34, seed = rand(0, 99), side = i % 2 ? 1 : -1;
      const coil = Math.max(R + 1, prey ? prey.r + 11 : 0);
      let tk = 0, there = false, bit = false, stem: Stem = { pts: [[ox, oy]], w0: 5, w1: 3.8, seed, leaf: 13, out: -side }, lane = 0;
      const lay = (sq: number) => {
        const d = Math.hypot(x - ox, y - oy) || 1, a = Math.atan2(y - oy, x - ox), sx = ox + cos(a) * 9, sy = oy + sin(a) * 9;
        // it meets the ring edge-on, so the run and the winding are one line
        const r0 = coil * sq, f = a + PI - side * 1.15, tx = x + cos(f) * r0, ty = y + sin(f) * r0, h = f + side * HALF, pull = Math.min(46, d * 0.42);
        const b = a - side * 0.7, raw: [number, number][] = [];
        for (let q = 0; q <= 26; q++) {
          const u = q / 26, v = 1 - u, k0 = v * v * v, k1 = 3 * v * v * u, k2 = 3 * v * u * u, k3 = u * u * u;
          raw.push([k0 * sx + k1 * (sx + cos(b) * pull) + k2 * (tx - cos(h) * pull) + k3 * tx, k0 * sy + k1 * (sy + sin(b) * pull) + k2 * (ty - sin(h) * pull) + k3 * ty]);
        }
        lane = even(raw).length;
        for (let q = 1; q <= 80; q++) {
          // no two turns share a centre: the loops lean every way and cross
          const u = q / 80, r = r0 * (1 - 0.26 * u), w = f + side * u * TAU * 2.4, m = f - side * u * TAU * 0.9 + 1, o = r0 * 0.24 * Math.min(1, u * 4);
          raw.push([x + cos(w) * r + (cos(m) - cos(f + 1) * (1 - u)) * o, y + sin(w) * r * 0.94 + (sin(m) - sin(f + 1) * (1 - u)) * o]);
        }
        stem.pts = even(raw);
        stem.knot = lane;
      };
      lay(1);
      c.add(D, {
        upd: (dt, e) => {
          if (!there) {
            if (prey && !prey.dead) [x, y] = [prey.x, prey.y];
            lay(1);
            const at = stem.pts[Math.min(stem.pts.length - 1, Math.floor(lane * (e.t / GO)))];
            if (Math.random() < 0.6) fx.dust(at[0], at[1] + 2, 1);
            if (e.t < GO) return;
            there = true;
            sfx.cue('j_thorn_burst');
            c.shake(2);
            c.area(x, y, R, 1.45, 0, { stun: 2 });
          }
          const sq = 1 - 0.17 * ease.outBack(clamp((e.t - SHUT) / 0.12, 0, 1)) - 0.1 * ease.inQuad(clamp((e.t - D + 0.25) / 0.25, 0, 1));
          lay(sq);
          if (!bit && e.t > SHUT) {
            bit = true;
            c.shake(4);
            leaves(c, x, y, 9);
            fx.dust(x, y + 6, 6);
          }
          tk -= dt;
          if (tk <= 0) {
            tk = c.tick * 1.5;
            c.area(x, y, R, 0.95 * tk, 0);
          }
        },
        floor: (g, e) => {
          const k = clamp((e.t - GO) / 0.15, 0, 1) * clamp((D - e.t) / 0.2, 0, 1);
          g.disc(x, y, coil + 5, 0x07140a, 0.45 * k, true);
          g.glow(x, y, coil * 1.6, 0x3ecf6a, 0.22 * k);
          // the run along the floor lies under everyone's feet
          const to = e.t < GO ? lane * ease.inOutSine(e.t / GO) : lane, gone = clamp((e.t - D + OUT) / (OUT * 0.55), 0, 1);
          if (gone < 1) briar(g, stem, to + (e.t < GO ? 0 : 9), lane * gone);
        },
        over: (g, e) => {
          if (e.t < GO) return;
          const n = stem.pts.length - 1, gone = clamp((e.t - D + OUT * 0.45) / (OUT * 0.45), 0, 1), to = lane + (n + 8 - lane) * ease.outQuad(clamp((e.t - GO) / WIND, 0, 1));
          briar(g, stem, to, lane + (n - lane) * 0.8 * gone - (gone ? 0 : 0.01));
          // it flowers where it ends
          const b = ease.outBack(clamp((e.t - 0.75) / 0.4, 0, 1)), [fx_, fy] = stem.pts[n];
          if (b > 0.05) {
            rose(g, fx_, fy, 9.5 * b + 2.5 * gone, seed + sin(e.t * 1.6) * 0.1, 1);
            g.glow(fx_, fy, 20, 0xff6aa8, (0.3 + 0.5 * gone) * b);
          }
        },
        end: () => {
          petals(c, x, y - 4, 20, 1.25);
          leaves(c, x, y, 10, 1.2);
          strike(c, x, y, 40, 0xff8ac0, 0.34, 8);
          fx.light(x, y, 70, 0xff8ac0, 0.8, 0.35);
          sfx.cue('j_thorn_bloom');
          c.area(x, y, R + 7, 1.6, 130);
        },
      });
    }),
  );
};

// The whole forest in one breath: six briars sweep outward the same way round, each throws a branch, and every one
// of them ends in a curl with a rose at its heart.
const wrath: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, x = p.x, y = p.y, L = 132, N = 6, GROW = 0.55, D = 1.85, hit = new Set<Enemy>(), seed = rand(0, 99), a0 = rand(0, TAU), way = Math.random() < 0.5 ? 1 : -1;
  sfx.cue('j_thorn_wrath');
  c.shake(9);
  fx.dust(x, y + 4, 26);
  fx.light(x, y, 130, 0x3ecf6a, 0.6, 0.4);
  leaves(c, x, y, 34, 2);
  interface Arm { stem: Stem; at: number; r: number }
  const arms: Arm[] = [];
  for (let i = 0; i < N; i++) {
    const a = a0 + (i / N) * TAU, k = 0.94 + 0.12 * hash2(i, seed);
    // sweeps one way, then thinks better of it and curls up the other
    const main = runner(x + cos(a) * 9, y + sin(a) * 9, a - way * 0.5, 190 * k, (u) => way * (u < 0.42 ? 0.0145 : 0.0145 - 0.024 * Math.min(1, (u - 0.42) / 0.12)) - way * (u > 0.54 ? 0.145 * Math.pow((u - 0.54) / 0.46, 1.5) : 0));
    arms.push({ stem: { pts: main, w0: 7.6, w1: 3.2, seed: seed + i * 13, leaf: 12 }, at: 0, r: 10.5 });
    const q = Math.round(main.length * 0.3), [bx, by] = main[q], [cx, cy] = main[q + 1], b = Math.atan2(cy - by, cx - bx);
    const twig = runner(bx, by, b + way * 0.55, 98 * k, (u) => way * (0.004 + 0.19 * Math.pow(u, 1.7)));
    arms.push({ stem: { pts: twig, w0: 4.8, w1: 2.8, seed: seed + i * 13 + 5, leaf: 9 }, at: 0.3, r: 7 });
  }
  let shed = false;
  c.add(D, {
    upd: (_dt, e) => {
      if (!shed && e.t > D - 0.4) {
        shed = true;
        for (const m of arms) {
          const [ex, ey] = m.stem.pts[m.stem.pts.length - 1];
          petals(c, ex, ey, m.at ? 4 : 8, 0.9);
        }
      }
      if (e.t > 0.55) return;
      for (const v of c.foes(x, y, 10 + L * ease.outQuad(clamp(e.t / 0.5, 0, 1)))) {
        if (hit.has(v)) continue;
        hit.add(v);
        const d = Math.hypot(v.x - x, v.y - y) || 1;
        c.hit(v, 4.4, ((v.x - x) / d) * 250, ((v.y - y) / d) * 250, { stun: 1 });
        leaves(c, v.x, v.y, 3);
        sfx.cue('j_thorn_burst');
      }
    },
    floor: (g, e) => {
      const k = clamp((D - e.t) / 0.3, 0, 1), gone = ease.inQuad(clamp((e.t - D + 0.4) / 0.4, 0, 1)), all = ease.outQuad(clamp(e.t / GROW, 0, 1));
      cracks(g, x, y, 46, 9, seed, clamp(e.t / 0.15, 0, 1), 0.5 * k, 0x3ecf6a, k);
      g.glow(x, y, L * all, 0x3ecf6a, 0.2 * k);
      for (const pass of [1, 0])
        for (const m of arms) {
          if (m.at > 0 !== !!pass) continue;
          const n = m.stem.pts.length - 1, u = (all - m.at) / (1 - m.at);
          if (u > 0) briar(g, m.stem, (n + 8) * u, n * gone);
          const [tx, ty] = m.stem.pts[Math.round(n * 0.62)];
          if (!pass && gone < 0.6) tendril(g, tx, ty, Math.atan2(ty - y, tx - x) + way * 0.5, 7, way, (e.t - 0.4) / 0.3 - gone * 2);
        }
      for (const [i, m] of arms.entries()) {
        const b = ease.outBack(clamp((e.t - 0.46 - (i % 4) * 0.045) / 0.28, 0, 1)) * clamp((D - 0.28 - e.t) / 0.12, 0, 1), [ex, ey] = m.stem.pts[m.stem.pts.length - 1];
        if (b < 0.05) continue;
        rose(g, ex, ey, m.r * b, i + sin(e.t * 1.5 + i) * 0.12, 1);
        g.glow(ex, ey, m.r * 2, 0xff6aa8, 0.28 * b);
      }
    },
  });
};

// ---------------- ninja → phantom ----------------
/** a shadow of the ninja: black, edged in violet, its scarf streaming away from (dx, dy) */
function shade(g: Gfx, x: number, y: number, dx: number, dy: number, t: number, k: number) {
  const a = Math.atan2(-dy, -dx) || 0, L = 13 + 9 * Math.min(1, Math.hypot(dx, dy));
  for (const s of [0, 1]) {
    let px = x, py = y + 2, w = 2.6;
    for (let i = 1; i <= 6; i++) {
      const u = i / 6, b = a + (s - 0.5) * 0.5 + sin(t * 13 - i * 0.9 + s * 2) * 0.35 * u, qx = px + (cos(b) * L) / 6, qy = py + (sin(b) * L) / 6, w1 = 2.6 * (1 - u * 0.8);
      g.beam(px, py, qx, qy, (w + w1) * 0.9, s ? 0x7a3ae0 : 0xb88aff, k);
      px = qx;
      py = qy;
      w = w1;
    }
  }
  g.quad(x, y, 0, -7, -7, 14, 14, INK, k);
  g.quad(x, y, 0, -6, -6, 12, 12, 0x2c1260, k);
  g.quad(x, y, 0, -6, -6, 12, 2, 0x8a4ae8, k);
  g.quad(x, y, 0, -6, -6, 2, 12, 0x5a2ab8, k);
  g.glow(x, y, 18, 0x8a4aff, 0.3 * k);
}
const puffAway = (c: JobCtl, x: number, y: number, n = 7) => {
  for (let q = 0; q < n; q++) c.run.fx.spawn(PK.Smoke, x + rand(-5, 5), y + rand(-5, 5), rand(-34, 34), rand(-36, 10), rand(0.35, 0.75), q % 2 ? 0x3a2070 : 0x1a1034, { s: rand(2.4, 4.6) });
};
/** a cut that sweeps round: the arc opens from one end and closes after it */
function sweep(g: Gfx, x: number, y: number, r: number, a: number, dir: number, w: number, c: number, q: number) {
  if (q < 0 || q >= 1) return;
  const h = ease.outCubic(Math.min(1, q * 1.8)), t = ease.inQuad(clamp((q - 0.3) / 0.7, 0, 1)), S = 2.5;
  crescent(g, x, y, r, a + dir * S * (t - 0.5), a + dir * S * (h - 0.5), w * (1 - q * 0.5), c, Math.min(1, (1 - q) * 1.7));
}

/** what is left behind by a dash stands a moment and cuts */
export function husk(c: JobCtl) {
  const { x, y } = c.p, a = rand(0, TAU);
  c.add(0.66, {
    over: (g, e) => {
      if (e.t < 0.46) shade(g, x, y, 0.1, 0, e.t, 1 - clamp((e.t - 0.38) / 0.08, 0, 1));
      sweep(g, x, y, 32, a, 1, 10, 0x9a5aff, (e.t - 0.36) / 0.24);
      sweep(g, x, y, 26, a + PI, 1, 9, 0x9a5aff, (e.t - 0.42) / 0.24);
    },
  });
  c.later(0.38, () => {
    sfx.cue('j_shade_cut');
    puffAway(c, x, y);
    c.area(x, y, 30, 1.7, 110);
  });
}

const clones: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx;
  sfx.cue('j_shade_split');
  puffAway(c, p.x, p.y, 18);
  const taken = new Set<Enemy>();
  const pick = (x: number, y: number) => {
    const near = c.foes(x, y, 190), v = near.find((q) => !taken.has(q)) ?? near[0];
    if (v) taken.add(v);
    return v;
  };
  for (let i = 0; i < 5; i++) {
    const a0 = aim + ((i - 2) * TAU) / 5, me = { x: p.x, y: p.y, a: a0, cuts: 0, fx: p.x, fy: p.y, tx: p.x + cos(a0) * 34, ty: p.y + sin(a0) * 34, mt: 0 };
    let prey: Enemy | undefined, gap = 0.22 + i * 0.03;
    const marks: { x: number; y: number; a: number; d: number; t: number; r: number }[] = [];
    c.add(1.6, {
      upd: (dt, e) => {
        me.mt += dt;
        const k = ease.outCubic(clamp(me.mt / 0.11, 0, 1));
        me.x = me.fx + (me.tx - me.fx) * k;
        me.y = me.fy + (me.ty - me.fy) * k;
        gap -= dt;
        if (gap > 0 || me.cuts >= 5) {
          if (me.cuts >= 5 && gap < -0.16) e.t = e.dur;
          return;
        }
        gap = 0.135;
        me.cuts++;
        if (!prey || prey.dead) prey = pick(me.x, me.y);
        // each cut carries it out the other side
        const ox = prey ? prey.x : me.x + cos(a0) * 26, oy = prey ? prey.y : me.y + sin(a0) * 26, b = Math.atan2(oy - me.y, ox - me.x) + rand(-0.5, 0.5), far = (prey?.r ?? 5) + 21;
        Object.assign(me, { fx: me.x, fy: me.y, tx: ox + cos(b) * far, ty: oy + sin(b) * far, mt: 0, a: b });
        const last = me.cuts === 5;
        marks.push({ x: ox - cos(b) * 7, y: oy - sin(b) * 7, a: b, d: me.cuts % 2 ? 1 : -1, t: e.t, r: last ? 31 : 22 });
        sfx.cue('j_shade_cut');
        if (prey) {
          c.hit(prey, 1.35, cos(b) * 26, sin(b) * 26, { crit: last });
          for (const o of c.foes(ox, oy, 18)) if (o !== prey) c.hit(o, 0.5, 0, 0);
          fx.sparks(ox, oy, b, 0.4, 3, 220, 0xc8a0ff, 0xffffff, 0.2);
        }
      },
      over: (g, e) => {
        // the dash is one smear, broad at the body
        const q = me.mt / 0.2;
        if (q < 1) {
          const dx = me.x - me.fx, dy = me.y - me.fy, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, w = 6.5 * (1 - q);
          g.poly([me.fx + dx * q * 0.7, me.fy + dy * q * 0.7, me.x + nx * w, me.y + ny * w, me.x - nx * w, me.y - ny * w], 0x5a2ab8, 0.75 * (1 - q), true);
          g.poly([me.fx + dx * q, me.fy + dy * q, me.x + nx * w * 0.4, me.y + ny * w * 0.4, me.x - nx * w * 0.4, me.y - ny * w * 0.4], 0xd8c0ff, 0.8 * (1 - q), true);
        }
        for (const m of marks) sweep(g, m.x, m.y, m.r, m.a, m.d, m.r * 0.34, 0x9a5aff, (e.t - m.t) / 0.22);
        shade(g, me.x, me.y, cos(me.a), sin(me.a), e.t + i, clamp(e.t * 8, 0, 1));
      },
      end: () => puffAway(c, me.x, me.y),
    });
  }
};

/** a stroke of light through (x, y): broad where it crossed, nothing at its ends. `from`…`to` is the part drawn so far */
function stroke(g: Gfx, x: number, y: number, a: number, L: number, w: number, c: number, k: number, from = -1, to = 1) {
  if (to - from < 0.02 || k <= 0.01) return;
  const ca = cos(a), sa = sin(a), m = clamp(0, from, to), P = (u: number, v: number): [number, number] => [x + ca * u * L - sa * v, y + sa * u * L + ca * v];
  for (const [q, col] of [[1, c], [0.4, 0xffffff]] as const) {
    const h = Math.max(0.55, w * q);
    g.poly([...P(from, 0), ...P(m, h), ...P(to, 0), ...P(m, -h)], col, k, true);
  }
}

// He is gone before the light goes out. Fourteen strokes cross the dark, he stands on the far side with his back
// turned, nothing moves; then the blade clicks home and every one of them opens at once.
const thousandCuts: Cast = (c, aim) => {
  const p = c.p, run = c.run, fx = run.fx, sx = p.x, sy = p.y, N = 14;
  const prey: Enemy[] = [];
  for (let i = 0, x = sx, y = sy; i < N; i++) {
    const v = c.foes(x, y, i ? 90 : 130).find((q) => !prey.includes(q));
    if (!v) break;
    prey.push(v);
    x = v.x;
    y = v.y;
  }
  let mx = sx + cos(aim) * 62, my = sy + sin(aim) * 62;
  if (prey.length) {
    mx = prey.reduce((q, v) => q + v.x, 0) / prey.length;
    my = prey.reduce((q, v) => q + v.y, 0) / prey.length;
  }
  const a = Math.hypot(mx - sx, my - sy) > 8 ? Math.atan2(my - sy, mx - sx) : aim, ca = cos(a), sa = sin(a);
  // out beyond the last of them, on the line he left by
  const past = Math.max(48, ...prey.map((v) => (v.x - mx) * ca + (v.y - my) * sa + 24)), ex = mx + ca * Math.min(past, 92), ey = my + sa * Math.min(past, 92);
  const GO = 0.1, CUTS = 0.56, HUSH = GO + CUTS + 0.05, CLICK = HUSH + 0.24;
  const cuts = Array.from({ length: N }, (_, i) => {
    const v = prey[i % Math.max(1, prey.length)], again = i >= prey.length;
    return {
      // slow, then faster than can be followed
      t: GO + CUTS * (1 - Math.pow(1 - i / N, 1.9)), a: a + (i % 2 ? 1 : -1) * rand(0.22, 0.62), d: i % 4 < 2 ? 1 : -1, L: rand(150, 215),
      x: (v ? v.x : mx) + (again ? rand(-26, 26) : 0), y: (v ? v.y : my) + (again ? rand(-22, 22) : 0),
    };
  });
  // a teammate's night is theirs alone: ours would hide what is coming at us
  const dark = c.puppet ? 0 : 0.84;
  let made = 0, home = false;
  sfx.cue('j_ninja_dash');
  puffAway(c, sx, sy, 12);
  c.add(CLICK, {
    upd: (_dt, e) => {
      const k = ease.inOutCubic(clamp((e.t - GO * 0.5) / (HUSH - GO * 0.5), 0, 1));
      if (!c.puppet) {
        p.x = sx + (ex - sx) * k;
        p.y = sy + (ey - sy) * k;
        p.vx = p.vy = 0;
        p.inv = Math.max(p.inv, 0.35);
      }
      if (e.t > 0.04 && e.t < HUSH) p.goneT = run.clock + 0.05;
      while (made < N && e.t >= cuts[made].t) {
        const q = cuts[made++];
        sfx.cue('j_shade_cut', 0.8, 0.92 + made * 0.025);
        c.shake(1.6);
        fx.sparks(q.x, q.y, q.a + (q.d < 0 ? PI : 0), 0.12, 4, 330, 0xb890ff, 0xffffff, 0.2);
      }
      if (!home && e.t >= HUSH) {
        home = true;
        puffAway(c, ex, ey, 5);
      }
    },
    floor: (g, e) => g.dim(dark * ease.outCubic(clamp(e.t / 0.16, 0, 1)), 0x07030f),
    over: (g, e) => {
      for (const q of cuts) {
        const t = e.t - q.t;
        if (t < 0) continue;
        const run_ = ease.outQuad(clamp(t / 0.07, 0, 1)), tip = -1 + 2 * run_, cool = clamp((t - 0.05) / 0.16, 0, 1);
        // it burns while it is drawn, then hangs there as a hair of light
        if (cool < 1) stroke(g, q.x, q.y, q.a, q.L * q.d, 4.6 * (1 - cool), 0x8a4aff, 0.95, -1, tip);
        if (cool > 0) {
          const hx = cos(q.a) * q.L, hy = sin(q.a) * q.L;
          for (const [r, col] of [[1, 0x7a4ae0], [0.72, 0xd8c8ff]] as const) g.line(q.x - hx * r, q.y - hy * r, q.x + hx * r, q.y + hy * r, col, 0.9 * cool);
        }
        g.glowLine(q.x - cos(q.a) * q.L * 0.6, q.y - sin(q.a) * q.L * 0.6, q.x + cos(q.a) * q.L * 0.6, q.y + sin(q.a) * q.L * 0.6, 6, 0x8a4aff, 0.4 * (1 - cool * 0.6) * run_);
        // the shadow that made it, a blink ahead of the light
        const f = 1 - clamp((t - 0.05) / 0.07, 0, 1), u = Math.min(1, tip + 0.1) * q.L * q.d;
        if (f > 0) shade(g, q.x + cos(q.a) * u, q.y + sin(q.a) * u, cos(q.a) * q.d, sin(q.a) * q.d, e.t, f);
      }
      // the last thing to move is a point of light sliding down the scabbard
      const s = clamp((e.t - HUSH - 0.05) / (CLICK - HUSH - 0.05), 0, 1);
      if (s > 0 && s < 1) {
        const x = p.x + 9 - 15 * s, y = p.y - 2 + 6 * s, r = 4 + 9 * sin(s * PI);
        g.poly([x - r, y, x, y - 1.2, x + r, y, x, y + 1.2], 0xffffff, 1, true);
        g.poly([x, y - r, x + 1.2, y, x, y + r, x - 1.2, y], 0xffffff, 1, true);
        g.glow(x, y, 14, 0xb890ff, 0.8);
      }
    },
    end: () => {
      sfx.cue('j_ninja_iai');
      sfx.cue('j_shade_cross');
      c.shake(12);
      if (!c.puppet) {
        run.hitstop(0.13);
        run.g.mono = Math.max(run.g.mono, 0.85);
        run.flash(0.16, 0xc8a8ff);
      }
      fx.light(mx, my, 170, 0x8a4aff, 0.7, 0.4);
      for (const v of prey) c.hit(v, 3.9, ca * 70, sa * 70, { crit: true });
      // every stroke opens and closes
      c.add(0.2, {
        over: (g, e) => {
          const q = e.t / e.dur, w = 4.4 * Math.pow(1 - q, 1.4);
          for (const s of cuts) stroke(g, s.x, s.y, s.a, s.L * (1 + 0.25 * q), w, 0x8a4aff, 1 - q * q);
        },
      });
      c.later(0.07, () => c.area(mx, my, 105, 2.5, 160, { stun: 0.7, crit: true }));
      // and the dark itself comes apart along the way he went
      c.add(0.62, {
        floor: (g, e) => {
          const q = e.t / e.dur, gap = 300 * ease.inCubic(q) + 10 * ease.outCubic(clamp(q * 5, 0, 1));
          g.dim(dark * (1 - q * q), 0x07030f, mx, my, a, gap);
        },
        over: (g, e) => {
          const q = e.t / e.dur, open = Math.min(1, e.t / 0.04) * (1 - ease.inOutCubic(clamp((q - 0.15) / 0.6, 0, 1))), L = 330;
          if (!c.puppet) g.shear(mx, my, 230, a, 15 * open);
          stroke(g, mx, my, a, L, 11 * open, 0x7a34f0, open > 0.1 ? Math.min(1, (1 - q) * 2.4) : 0);
          g.glowLine(mx - ca * L * 0.8, my - sa * L * 0.8, mx + ca * L * 0.8, my + sa * L * 0.8, 24, 0x8a4aff, 0.55 * open);
        },
      });
      for (let i = 0; i < 40; i++) {
        const u = rand(-1, 1) * 190, s = i % 2 ? 1 : -1, v = rand(20, 120);
        fx.spawn(PK.Mote, mx + ca * u, my + sa * u, -sa * s * v, ca * s * v, rand(0.4, 0.9), 0x9a5aff, { c2: 0xffffff });
      }
    },
  });
};
// ---------------- ninja → wind demon ----------------
/** the great shuriken: four sickle blades swept back from an open hub */
function greatStar(g: Gfx, x: number, y: number, R: number, rot: number, k: number) {
  for (let i = 0; i < 4; i++) horn(g, x + cos(rot + (i * PI) / 2) * R * 0.12, y + sin(rot + (i * PI) / 2) * R * 0.12, rot + (i * PI) / 2 + 0.35, R * 1.02, R * 0.52, -1.25, 0xe8fffa, 0x2a9a90, k, 0xffffff);
  g.disc(x, y, R * 0.27, INK, k);
  g.disc(x, y, R * 0.21, 0x3fe0cc, k);
  g.disc(x, y, R * 0.11, INK, k);
}

const demonStar: Cast = (c, aim) => {
  const p = c.p, run = c.run, fx = run.fx, [tx, ty] = c.crowd(170, 50), sx = p.x, sy = p.y, R = 27, OUT = 0.26, GRIND = 1.7;
  const s = { x: sx, y: sy };
  let tk = 0, snd = 0, home = false;
  const a0 = Math.atan2(ty - sy, tx - sx);
  sfx.cue('j_wind_throw');
  if (!c.puppet) run.camKick(aim, 5);
  const past: number[] = [], passed = new Set<Enemy>();
  c.add(3.6, {
    upd: (dt, e) => {
      const spinning = e.t > OUT && e.t < OUT + GRIND;
      if (e.t <= OUT) {
        const k = ease.outQuad(e.t / OUT);
        s.x = sx + (tx - sx) * k;
        s.y = sy + (ty - sy) * k;
      } else if (spinning) {
        // it leans into whoever is thickest around it
        const v = c.foes(s.x, s.y, 80)[0];
        if (v) {
          const d = Math.hypot(v.x - s.x, v.y - s.y) || 1, q = Math.min(d, 78 * dt);
          s.x += ((v.x - s.x) / d) * q;
          s.y += ((v.y - s.y) / d) * q;
        }
      } else {
        if (!home) {
          home = true;
          passed.clear();
          sfx.cue('j_wind_throw', 0.7, 1.2);
        }
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1, v = 160 + (e.t - OUT - GRIND) * 900;
        s.x += (dx / d) * v * dt;
        s.y += (dy / d) * v * dt;
        if (d < 14) {
          e.t = e.dur;
          strike(c, p.x, p.y, 30, 0x5af0dc, 0.25, 8);
        }
      }
      c.sweepShots(s.x, s.y, R);
      if (spinning) {
        tk -= dt;
        snd -= dt;
        if (snd <= 0) {
          snd = 0.22;
          sfx.cue('j_wind_grind');
        }
        if (tk <= 0) {
          tk = c.tick * 0.8;
          if (c.area(s.x, s.y, R + 3, 3.4 * tk, -30)) c.shake(2.4);
        }
        const a = rand(0, TAU);
        fx.sparks(s.x + cos(a) * R, s.y + sin(a) * R, a + PI / 2, 0.25, 2, 260, 0x8affea, 0xffffff, 0.25);
      } else {
        for (const v of c.foes(s.x, s.y, R * 0.8)) {
          if (passed.has(v)) continue;
          passed.add(v);
          c.hit(v, 1.6, cos(a0) * 90 * (home ? -1 : 1), sin(a0) * 90 * (home ? -1 : 1));
        }
      }
      past.push(s.x, s.y);
      if (past.length > 20) past.splice(0, 2);
    },
    floor: (g, e) => {
      g.ellipse(s.x, s.y + 9, R * 0.95, R * 0.62, 0x000000, 0.34, true);
      const k = clamp(Math.min(e.t - OUT, OUT + GRIND - e.t) * 5, 0, 1);
      if (k > 0)
        for (let i = 0; i < 5; i++) {
          // sheets of wind thrown off as it grinds, each wider and slower than the last
          const u = (e.t * 1.7 + i / 5) % 1, a = i * 2.51 + e.t * 7;
          crescent(g, s.x, s.y, R + 6 + 30 * u, a, a + 1.9 - u * 0.5, 9 * (1 - u) + 2, 0x3fe0cc, 0.8 * sin(u * PI) * k, 0xc8fff6);
        }
    },
    over: (g, e) => {
      const n = past.length / 2;
      for (let q = 1; q < n; q++) {
        const u = q / n, ax = past[q * 2 - 2], ay = past[q * 2 - 1], bx = past[q * 2], by = past[q * 2 + 1];
        if (Math.hypot(bx - ax, by - ay) > 1.5) g.beam(ax, ay, bx, by, u * R * 1.1, 0x3fe0cc, u * 0.3);
      }
      const rot = e.t * 27;
      for (let i = 0; i < 4; i++) crescent(g, s.x, s.y, R * 1.02, rot + (i * PI) / 2 - 1.75, rot + (i * PI) / 2 - 0.35, 8, 0x3fe0cc, 0.75, 0xc8fff6);
      greatStar(g, s.x, s.y, R, rot, 1);
      g.glow(s.x, s.y, R * 1.8, 0x3fe0cc, 0.4);
    },
  });
};

const twister: Cast = (c) => {
  const run = c.run, fx = run.fx, [x0, y0] = c.crowd(155, 60), D = 3, R = 88, H = 122, solo = !run.coop;
  let tk = 0, snd = 0;
  sfx.cue('j_wind_rise');
  const at = (e: Ent): [number, number] => [x0 + sin(e.t * 1.7) * 12, y0 + sin(e.t * 2.3) * 7];
  /** the axis bends as it climbs */
  const axis = (t: number, u: number) => sin(t * 3.4 - u * 3.6) * 13 * u, wide = (t: number, u: number) => 7 + 40 * Math.pow(u, 1.35) + sin(t * 8 + u * 9) * 2.4 * u;
  c.add(D, {
    upd: (dt, e) => {
      const [x, y] = at(e);
      c.sweepShots(x, y, 34);
      const near = c.foes(x, y, R);
      if (solo && !c.puppet)
        for (const v of near) {
          if (v.boss || v.type === 'dummy') continue;
          const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy) || 1, k = (Math.min(1, e.t * 3) * dt) / Math.pow(v.spec.mass, 0.45);
          const fall = 95 * clamp((d - 9) / 14, 0, 1), spin = 80 + 90 * clamp(1 - d / R, 0, 1);
          v.x += ((dx / d) * fall - (dy / d) * spin) * k;
          v.y += ((dy / d) * fall + (dx / d) * spin) * k;
        }
      tk -= dt;
      if (tk <= 0) {
        tk = solo ? 0.25 : 0.4;
        for (const v of near) {
          const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy) || 1, f = solo ? 0 : Math.min(d, 30) * 7;
          c.hit(v, (d < 40 ? 1.9 : 0.8) * tk, (dx / d) * f, (dy / d) * f);
        }
      }
      snd -= dt;
      if (snd <= 0) {
        snd = 0.4;
        sfx.cue('j_wind_cut');
      }
      // scraps are drawn in along the ground, and stones thrown out of the top
      if (Math.random() < dt * 60) {
        const a = rand(0, TAU), r = rand(40, R);
        fx.spawn(PK.Mote, x + cos(a) * r, y + sin(a) * r * 0.8, -cos(a) * 90 - sin(a) * 130, -sin(a) * 70 + cos(a) * 100, 0.5, 0x3fe0cc, { c2: 0xffffff, drag: 1 });
      }
      if (Math.random() < dt * 16) fx.spawn(PK.Shard, x + rand(-10, 10), y, rand(-90, 90), rand(-20, 20), rand(0.7, 1.1), 0x8a84a8, { c2: 0x3a3650, vz: rand(150, 260), g: 300, va: rand(-9, 9), s: rand(2, 4), z: 6, drag: 1 });
      if (Math.random() < dt * 22) fx.dust(x + rand(-18, 18), y + 5, 2);
    },
    floor: (g, e) => {
      const [x, y] = at(e), k = inOut(e, 0.3, 0.3);
      g.ellipse(x, y + 4, 34, 21, 0x061a1c, 0.6 * k, true);
      for (let i = 0; i < 7; i++) {
        // wind pours in towards the foot
        const u = 1 - ((e.t * 0.95 + i / 7) % 1), a = i * 2.4 - u * 4.2 + e.t * 3;
        crescent(g, x, y, 14 + (R - 10) * u, a, a + 1.5, 3 + 6 * (1 - u), 0x3fe0cc, 0.75 * sin(u * PI) * k, 0xc8fff6);
      }
      g.glow(x, y, R, 0x3fe0cc, 0.18 * k);
    },
    over: (g, e) => {
      const [x, y] = at(e), k = inOut(e, 0.35, 0.25), h = H * k, t = e.t;
      for (let iy = 0; iy < h; iy++) {
        const u = iy / H, w = wide(t, u) * (0.5 + 0.5 * k), cx = x + axis(t, u), row = y + 6 - iy;
        for (let ix = Math.floor(-w); ix <= w; ix++) {
          const q = (ix + 0.5) / w;
          if (q < -1 || q > 1) continue;
          // bands wind round it and climb: read as one spiral, not as noise
          // every turn of it sags towards us, so the bands are bows and not stripes
          const sag = Math.sqrt(1 - q * q) * w * 0.34, lv = iy + sag, top = clamp((h - lv) / 40, 0, 1), uu = lv / H;
          if (lv < 0) continue;
          const th = Math.asin(q), n = tileNoise(th * 26 - t * 60, lv * 0.8 + 11), s = 0.5 + 0.5 * sin(th * 0.9 + 46 * Math.pow(uu + 0.1, 0.6) - t * 17 + (n - 0.5) * 1.5), rim = Math.abs(q) > 0.9 ? 0.16 : 0;
          const v = s + rim + (n - 0.5) * 0.35 - (1 - top) * (0.15 + 1.1 * tileNoise(ix * 1.5 - t * 50, iy * 0.6));
          if (v < 0.3) {
            if (top > 0.3 + 0.5 * n) g.blend(cx + ix, row, 0x0f4648, 0.78);
            continue;
          }
          g.blend(cx + ix, row, v > 1.02 ? 0xffffff : v > 0.86 ? 0x9af4e6 : v > 0.58 ? 0x3fc4b6 : 0x1e7f7c, 0.92);
          if ((ix & 1) === 0) g.lit(cx + ix, row, 0x3fe0cc, 0.12 * v);
        }
      }
      // its mouth throws off long blades of wind
      for (let i = 0; i < 4; i++) {
        const u = (t * 1.5 + i / 4) % 1, a = t * 5 + i * 1.9, hy = y + 6 - h * (0.5 + 0.14 * i);
        crescent(g, x + axis(t, 0.5 + 0.14 * i), hy, wide(t, 0.5 + 0.14 * i) + 5 + 13 * u, a, a + 1.25, 6 * (1 - u) + 1, 0x5af0dc, 0.9 * sin(u * PI) * k);
      }
    },
    end: () => {
      const x = x0 + sin(D * 1.7) * 12, y = y0 + sin(D * 2.3) * 7;
      sfx.cue('j_wind_burst');
      c.shake(8);
      fx.light(x, y, 150, 0x3fe0cc, 0.9, 0.4);
      strike(c, x, y, R + 14, 0x5af0dc, 0.45, 0);
      // it comes apart into a wheel of blades
      c.add(0.42, {
        over: (g, e) => {
          const q = e.t / e.dur, o = ease.outCubic(q);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + o * 1.6;
            crescent(g, x + cos(a) * 34 * o, y + sin(a) * 34 * o, 34 + 26 * o, a - 0.75, a + 0.75, 13 * (1 - q), 0x5af0dc, 1 - q * q);
          }
        },
      });
      fx.sparks(x, y, 0, PI, 30, 330, 0x8affea, 0xffffff, 0.45);
      c.area(x, y, R, 2, 300, { stun: 0.5 });
    },
  });
};

// ---------------- berserker → inferno ----------------
/** fire standing straight up out of the ground */
export function firePillar(c: JobCtl, x: number, y: number, H: number) {
  const fx = c.run.fx, seed = rand(0, 99);
  fx.light(x, y, 60, 0xff6a1e, 0.9, 0.35);
  fx.sparks(x, y, -PI / 2, 0.6, 9, 260, 0xff9a3a, 0xffffff, 0.45);
  for (let i = 0; i < 9; i++) fx.flame(x + rand(-7, 7), y + rand(-3, 3), rand(-24, 24), rand(-190, -70), rand(0.35, 0.65), rand(3.5, 6), Fuel.Fire, { heat: 1.2, drag: 2.4 });
  c.add(0.65, {
    floor: (g, e) => scorched(g, x, y + 2, 18, (1 - e.t / e.dur) * 1.5, inOut(e, 0.05, 0.3), e.t, 0xff5a1a),
    over: (g, e) => {
      const k = e.t < 0.1 ? ease.outCubic(e.t / 0.1) : 1 - ease.inQuad(clamp((e.t - 0.25) / 0.4, 0, 1));
      for (const [dx, w, h] of [[-7, 11, 0.6], [7, 11, 0.66], [0, 19, 1]]) flameTongue(g, x + dx, y + 4, w * (0.4 + 0.6 * k), H * h * k, e.t, seed + dx, Fuel.Fire);
      g.glow(x, y - H * 0.4 * k, H * 0.7, 0xff6a1e, 0.45 * k);
    },
  });
}

const hellWhirl: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, R = 50, D = 2.8, SPIN = 13;
  let tk = 0, snd = 0, fire = 0;
  c.buff(D, 0.3, 0);
  c.add(D, {
    upd: (dt, e) => {
      c.sweepShots(p.x, p.y, R);
      tk -= dt;
      snd -= dt;
      if (snd <= 0) {
        snd = 0.24;
        sfx.cue('j_hell_spin');
      }
      if (tk <= 0) {
        tk = c.tick;
        if (c.area(p.x, p.y, R, 3.5 * tk, 60)) {
          sfx.slashHit('axe');
          c.shake(2.8);
        }
      }
      // gouts leave the points of the blades and are carried round before they die
      fire += dt * 80;
      while (fire > 1) {
        fire--;
        const b = e.t * SPIN - 0.5 + (Math.floor(rand(0, 3)) * TAU) / 3, r = R * rand(0.85, 1.08);
        fx.flame(p.x + cos(b) * r, p.y + sin(b) * r, -sin(b) * 170 + cos(b) * 60, cos(b) * 170 + sin(b) * 60, rand(0.22, 0.42), rand(3, 5), Fuel.Fire, { heat: 1, drag: 4.4 });
      }
      if (Math.random() < 0.5) {
        const b = rand(0, TAU);
        fx.spawn(PK.Ember, p.x + cos(b) * R, p.y + sin(b) * R, -sin(b) * 140, cos(b) * 140 - 30, 0.6, 0xff6a1e, { c2: 0xffe48a });
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.15, 0.2);
      scorched(g, p.x, p.y + 2, R * 1.05, 0.9 * k, 0.85 * k, e.t, 0xff5a1a);
      g.glow(p.x, p.y, R * 1.7, 0xff4a1a, 0.45 * k);
    },
    over: (g, e) => {
      const k = inOut(e, 0.15, 0.2), a = e.t * SPIN, L = (R + 3) * k;
      for (let s = 0; s < 3; s++) {
        const b = a + (s * TAU) / 3;
        // the wake is fire itself: laid thick behind the edge and thinning as it is left behind
        for (let q = 0; q < 13; q++) {
          // a scythe of flame: as deep as the blade where it starts, a thread at the rim where it ends
          const u = q / 13, inner = 0.3 + 0.62 * Math.sqrt(u);
          for (let v = 1; v > inner; v -= 0.13) {
            const back = u * 1.75 + v * v * 0.34 - 0.06, r = L * v;
            fx.heat.splat(g, p.x + cos(b - back) * r, p.y + sin(b - back) * r, 7.4 * (1 - u * 0.5), 1.15 * (1 - u * 0.75) * k, Fuel.Fire);
          }
        }
      }
      for (let s = 0; s < 3; s++) {
        const b = a + (s * TAU) / 3;
        horn(g, p.x + cos(b) * 7, p.y + sin(b) * 7, b + 0.25, L, 13, -1.0, 0xffffff, 0xffa02a, k, 0xffffff);
        g.glow(p.x + cos(b - 0.25) * L * 0.8, p.y + sin(b - 0.25) * L * 0.8, 20, 0xff8a2a, 0.5 * k);
      }
    },
    end: () => {
      sfx.cue('j_hell_end');
      c.shake(9);
      run.hitstop(c.puppet ? 0 : 0.05);
      c.fireRing(p.x, p.y, 82);
      strike(c, p.x, p.y, 92, 0xffa84a, 0.42, 14);
      c.area(p.x, p.y, 84, 2.6, 250, { stun: 0.5 });
    },
  });
};

const eruption: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, ox = p.x, oy = p.y, ca = cos(aim), sa = sin(aim), N = 8, seed = rand(0, 99);
  strike(c, ox, oy, 42, 0xffa84a, 0.32, 10);
  c.shake(8);
  sfx.cue('j_zerk_smash');
  const wells = Array.from({ length: N }, (_, i) => {
    const d = 20 + i * 19, side = (i % 2 ? 1 : -1) * (3 + i * 0.9) + (hash2(i, seed) - 0.5) * 7;
    return { x: ox + ca * d - sa * side, y: oy + sa * d + ca * side, R: 15 + i * 0.7, at: 0.08 + i * 0.07, r: 0 };
  });
  // the whole rift is one sheet of lava, however many places it broke through
  c.add(3.9, {
    floor: (g, e) => {
      const k = clamp((e.dur - e.t) / 0.6, 0, 1), cool = clamp((e.t - 1.2) / 2.2, 0, 1);
      for (const w of wells) w.r = e.t < w.at ? 0 : w.R * (0.35 + 0.65 * ease.outCubic(clamp((e.t - w.at) / 0.3, 0, 1))) * (1 - 0.25 * cool);
      lava(g, wells, e.t, cool, k);
      for (const w of wells) if (w.r > 1) g.glow(w.x, w.y, w.R * 2, 0xff5a1a, 0.26 * k * (1 - cool * 0.8));
    },
  });
  wells.forEach((w, i) => {
    const { x, y, R } = w;
    c.later(w.at, () => {
      let tk = 0.35;
      sfx.cue(i % 2 ? 'j_zerk_split' : 'j_zerk_pillar');
      firePillar(c, x, y, 52 + i * 5);
      fx.shards(x, y, 7, 0x8a5a44, 0x3a2420, 1.4);
      c.shake(5);
      c.area(x, y, 21, 2.9, 110, { stun: 0.8 });
      c.add(3.2, {
        upd: (dt, e) => {
          tk -= dt;
          if (tk <= 0) {
            tk = c.tick * 2;
            c.area(x, y, R, 1.05 * tk, 0);
          }
          const live = 1 - e.t / e.dur;
          if (Math.random() < dt * 5 * live) fx.flame(x + rand(-R, R) * 0.6, y + rand(-R, R) * 0.4, rand(-6, 6), rand(-60, -30), rand(0.3, 0.5), rand(2, 3.6), Fuel.Fire, { heat: 1.1 });
          // gobs spit up out of it now and then
          if (Math.random() < dt * 2.4 * live) fx.spawn(PK.Shard, x, y, rand(-30, 30), rand(-14, 14), 0.8, 0xffc04a, { c2: 0xf0601a, vz: rand(60, 120), g: 260, s: rand(2, 3.4), z: 2, drag: 1 });
          if (Math.random() < dt * 5) fx.spawn(PK.Ember, x + rand(-R, R) * 0.8, y, rand(-8, 8), rand(-60, -20), rand(0.6, 1), 0xff7a1a, { c2: 0xffe48a });
        },
      });
    });
  });
};

// ---------------- berserker → titan ----------------
/** the titan's axe: a thick haft and two broad crescent blades of pale stone, gold at the socket */
function greatAxe(g: Gfx, x: number, y: number, a: number, L: number, k: number) {
  const ca = cos(a), sa = sin(a), pt = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
  const lit = ca - sa > 0 ? -1 : 1, H = L - 16;
  g.quad(x, y, a, 4, -3.4, L - 2, 6.8, INK, k);
  g.quad(x, y, a, 5, -2.2, L - 5, 4.4, 0x6a4430, k);
  g.quad(x, y, a, 5, lit < 0 ? -2.2 : 0.8, L - 5, 1.4, 0xc08a58, k);
  for (let i = 0; i < 4; i++) g.quad(x, y, a, 14 + i * 5, -2.8, 2, 5.6, 0xffc868, k);
  for (const s of [-1, 1]) {
    // one blade: narrow at the socket, its sides sweeping out in a curve to a long bowed edge with hooked ends
    const n = 7, side = (q: number, o: number, e: number): [number, number] => {
      const t = q / n;
      return pt(H + e * (5 + 24 * Math.pow(t, 2.3) + o), s * (3 + 23 * t));
    };
    const bow = (q: number, o: number): [number, number] => {
      const t = (q / 10) * 2 - 1;
      return pt(H + t * (29 + o), s * (26 + (1 - t * t) * 9 + o));
    };
    const fill = (o: number, c: number) => {
      for (let q = 0; q < n; q++) g.poly([...side(q, o, -1), ...side(q + 1, o, -1), ...side(q + 1, o, 1), ...side(q, o, 1)], c, k);
      for (let q = 0; q < 10; q++) g.poly([...pt(H + ((q / 10) * 2 - 1) * 29, s * 25), ...pt(H + (((q + 1) / 10) * 2 - 1) * 29, s * 25), ...bow(q + 1, o), ...bow(q, o)], c, k);
    };
    fill(1.8, INK);
    fill(0, s === lit ? 0x9a7860 : 0x5e443c);
    // the ground edge: a bevel and a white line
    for (let q = 0; q < 10; q++) {
      g.poly([...bow(q, -5), ...bow(q + 1, -5), ...bow(q + 1, 0), ...bow(q, 0)], s === lit ? 0xffe8c0 : 0xd0a878, k);
      g.line(...bow(q, -0.4), ...bow(q + 1, -0.4), 0xffffff, k);
    }
    // gold let into the face
    g.beam(...pt(H, s * 6), ...pt(H, s * 23), 2.4, 0xffc868, k);
    for (const e of [-1, 1]) g.beam(...pt(H, s * 13), ...pt(H + e * 9, s * 21), 1.6, 0xffc868, k);
  }
  g.quad(x, y, a, H - 6, -5.4, 12, 10.8, INK, k);
  g.quad(x, y, a, H - 5, -4.4, 10, 8.8, 0xffc868, k);
  g.quad(x, y, a, H - 2.4, -2.4, 4.8, 4.8, 0xfff8e0, k);
}

const titanAxe: Cast = (c, aim) => {
  const p = c.p, run = c.run, fx = run.fx, R = 80;
  // left, right, then all the way round
  const blows = [{ at: 0.1, d: 0.26, from: -2, to: 2, mul: 2.7 }, { at: 0.46, d: 0.26, from: 2, to: -2, mul: 2.7 }, { at: 0.86, d: 0.42, from: -1.4, to: TAU - 1, mul: 4.3 }];
  const T = 1.5, done = blows.map(() => new Set<Enemy>()), begun = blows.map(() => false);
  const pose = (t: number) => {
    let i = 0;
    while (i < 2 && t > blows[i].at + blows[i].d + 0.05) i++;
    // drawn back a little before each blow, carried a little past after it
    const b = blows[i], q = clamp((t - b.at) / b.d, 0, 1), dir = Math.sign(b.to - b.from), pre = t < b.at ? sin(clamp(1 - (b.at - t) / 0.1, 0, 1) * PI) * 0.35 : 0, post = q >= 1 ? 0.16 * (1 - Math.exp(-(t - b.at - b.d) * 14)) : 0;
    const k = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(2 - 2 * q, 3) / 2;
    return { i, k, q, a: aim + b.from + (b.to - b.from) * k - dir * pre + dir * post, dir, since: t - b.at - b.d };
  };
  c.add(T, {
    upd: (_dt, e) => {
      const s = pose(e.t), b = blows[s.i];
      if (s.q <= 0 || s.q >= 1) return;
      if (!begun[s.i]) {
        begun[s.i] = true;
        sfx.cue('j_titan_swing', 1, s.i === 2 ? 0.85 : 1);
        aim = s.i < 2 ? aim : p.swordAim;
        if (s.i === 2) c.later(b.d * 0.6, () => strike(c, p.x, p.y, R + 14, 0xffd090, 0.4, 0));
      }
      c.sweepShots(p.x, p.y, R);
      for (const v of c.foes(p.x, p.y, R)) {
        if (done[s.i].has(v)) continue;
        const a = Math.atan2(v.y - p.y, v.x - p.x), gone = (s.a - (aim + b.from)) * s.dir;
        let rel = ((a - (aim + b.from)) * s.dir) % TAU;
        if (rel < 0) rel += TAU;
        if (rel > gone && Math.hypot(v.x - p.x, v.y - p.y) > 16) continue;
        done[s.i].add(v);
        const last = s.i === 2;
        c.hit(v, b.mul, cos(a) * (last ? 330 : 190), sin(a) * (last ? 330 : 190), { stun: last ? 1 : 0.4, crit: last });
        fx.sparks(v.x, v.y, a, 0.7, 9, 280, 0xffd8a0, 0xffffff, 0.35);
        fx.shards(v.x, v.y, 3, 0xc89a6a, 0x5a4030, 1.1);
        sfx.cue('j_titan_hit');
      }
      fx.dust(p.x + cos(s.a) * (R - 8), p.y + sin(s.a) * (R - 8), 2);
    },
    floor: (g, e) => {
      const s = pose(e.t), k = inOut(e, 0.1, 0.2);
      g.ellipse(p.x + cos(s.a) * (R - 16), p.y + sin(s.a) * (R - 16) + 9, 26, 17, 0x000000, 0.3 * k, true);
      g.glow(p.x, p.y, R, 0xe0a868, 0.2 * k);
    },
    over: (g, e) => {
      const s = pose(e.t), f = inOut(e, 0.1, 0.18), b = blows[s.i];
      if (s.q > 0) {
        const fade = s.q < 1 ? 1 : clamp(1 - s.since / 0.12, 0, 1), sp = Math.min(2.9, Math.abs(b.to - b.from) * s.k);
        if (fade > 0 && sp > 0.05) {
          crescent(g, p.x, p.y, R + 11, s.a - s.dir * sp * 0.85, s.a, 40, 0x8a5a34, 0.4 * fade, 0xc89a64);
          // and the edge itself leaves one clean line of light
          crescent(g, p.x, p.y, R + 12, s.a - s.dir * sp, s.a, 13, 0xffc878, 0.9 * fade);
        }
      }
      greatAxe(g, p.x, p.y, s.a, R - 4, f);
      g.glow(p.x + cos(s.a) * (R - 14), p.y + sin(s.a) * (R - 14), 34, 0xffc888, 0.35 * f);
    },
  });
};

const crustfall: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, sx = p.x, sy = p.y, [tx, ty] = c.crowd(130, 60), T = 0.7;
  sfx.cue('j_titan_leap');
  fx.dust(sx, sy + 4, 20);
  c.shake(5);
  c.add(T, {
    upd: (_dt, e) => {
      const k = e.t / T, m = ease.inQuad(clamp(k / 0.88, 0, 1));
      if (!c.puppet) {
        p.x = sx + (tx - sx) * m;
        p.y = sy + (ty - sy) * m;
        p.vx = p.vy = 0;
        p.inv = Math.max(p.inv, 0.3);
      }
      p.lift = k < 0.78 ? ease.outCubic(k / 0.78) * 70 : 70 * (1 - ease.inQuad((k - 0.78) / 0.22));
      if (Math.random() < 0.7) fx.spawn(PK.Shard, p.x + rand(-8, 8), p.y - p.lift + 6, rand(-12, 12), rand(-6, 20), 0.6, 0xc89a6a, { c2: 0x5a4030, vz: 10, g: 300, s: rand(1.6, 3), z: 3 });
    },
    floor: (g, e) => {
      const k = e.t / T;
      zone(g, tx, ty, 93 * ease.outCubic(Math.min(1, k * 1.4)), 0xe0a050, 0xffd8a0, 0.35 + 0.4 * k);
      g.ellipse(tx, ty, 8 + 24 * k, 5 + 16 * k, 0x000000, 0.55 * k, true);
    },
    over: (g, e) => {
      // the axe goes up with it and comes down first
      const k = e.t / T, x = p.x, y = p.y - p.lift;
      if (k > 0.78) g.poly([x - 12, y - 10, x, y - 130, x + 12, y - 10], 0xffd090, 0.55, true);
      greatAxe(g, x, y, k < 0.78 ? -PI / 2 - 0.45 * sin(k * 3.4) : -PI / 2 - 0.2 + ease.inQuad((k - 0.78) / 0.22) * 3.1, 62, Math.min(1, k * 6));
    },
    end: () => {
      p.lift = 0;
      const x = c.puppet ? tx : p.x, y = c.puppet ? ty : p.y, seed = rand(0, 99), hit = new Set<Enemy>();
      if (!c.puppet) {
        p.inv = Math.max(p.inv, 0.6);
        run.hitstop(0.12);
        run.flash(0.1, 0xffe0b0);
      }
      sfx.cue('j_titan_land');
      c.shake(12);
      fx.light(x, y, 150, 0xffb060, 0.6, 0.35);
      strike(c, x, y, 122, 0xffd090, 0.5, 18);
      fx.dust(x, y, 34);
      fx.shards(x, y, 26, 0xc89a6a, 0x4a3428, 1.8);
      // the floor is broken before the rock comes through it
      c.add(2.3, {
        floor: (g, e) => {
          const k = clamp((e.dur - e.t) * 1.6, 0, 1);
          g.ellipse(x, y + 2, 26, 18, 0x0a0608, 0.75 * k, true);
          cracks(g, x, y, 112, 12, seed, ease.outCubic(clamp(e.t / 0.3, 0, 1)), clamp(1.25 - e.t * 0.8, 0, 1), 0xffa040, k);
          g.glow(x, y, 96, 0xffa040, 0.3 * k * clamp(1.4 - e.t, 0.2, 1));
        },
      });
      for (let i = 0; i < 3; i++)
        c.later(0.05 + i * 0.13, () => {
          // five, seven, nine clumps: a great crag and a lesser one leaning on it, all thrown outward
          const r = 28 + i * 33, n = 4 + i * 2, rocks = Array.from({ length: n * 2 }, (_, j) => {
            const big = j % 2 === 0, a = ((j >> 1) / n) * TAU + i * 0.5 + (big ? 0 : 0.2 + 0.1 * hash2(j, seed)) + (hash2(j, i + seed) - 0.5) * 0.16, d = r + (big ? 0 : 7), s = big ? 1 : 0.55;
            return { a, x: x + cos(a) * d, y: y + sin(a) * d * 0.88 + 4, w: (13 + 5 * hash2(j, 5)) * s, h: (27 + 20 * hash2(j, 8) + i * 4) * s, d: rand(0, 0.05), seed: j + i * 30 + seed };
          }).sort((u, v) => u.y - v.y);
          sfx.cue('j_zerk_split');
          c.shake(6);
          for (const q of rocks) {
            fx.dust(q.x, q.y, 2);
            if (Math.random() < 0.4) fx.shards(q.x, q.y, 2, 0xc89a6a, 0x4a3428, 1.2);
          }
          for (const v of c.foes(x, y, r + 16)) {
            if (hit.has(v)) continue;
            hit.add(v);
            const d = Math.hypot(v.x - x, v.y - y) || 1;
            c.hit(v, 5.2 - i * 0.7, ((v.x - x) / d) * 240, ((v.y - y) / d) * 240, { stun: 1.2 });
          }
          const LIFE = 1.25, draw = (g: Gfx, e: Ent, near: boolean) => {
            for (const b of rocks) {
              if (b.y > p.y + 5 !== near) continue;
              const q = e.t - b.d, up = q <= 0 ? 0 : q < 0.09 ? ease.outCubic(q / 0.09) * 1.18 : q < 0.2 ? 1.18 - 0.18 * ((q - 0.09) / 0.11) : 1;
              const sh = q > LIFE - 0.2 ? sin(q * 90) * 0.9 : 0;
              crag(g, b.x + sh, b.y, b.w, b.h * up, cos(b.a) * b.h * 0.42, b.seed);
            }
          };
          c.add(LIFE, {
            floor: (g, e) => draw(g, e, false),
            over: (g, e) => draw(g, e, true),
            // then it all breaks up at once
            end: () => {
              for (const b of rocks) {
                fx.shards(b.x + cos(b.a) * b.h * 0.2, b.y - b.h * 0.4, b.w > 8 ? 5 : 2, 0x86664e, 0x3e2b28, 0.9);
                fx.dust(b.x, b.y - 4, 2);
              }
            },
          });
        });
    },
  });
};

/** job id → for each way it can advance, its two skills */
export const ADV_SKILLS: Record<string, [[Cast, Cast], [Cast, Cast]]> = {
  j_merc: [[cluster, carpet], [standard, charge]],
  j_hunter: [[lightShot, skyArrows], [thorns, wrath]],
  j_ninja: [[clones, thousandCuts], [demonStar, twister]],
  j_berserker: [[hellWhirl, eruption], [titanAxe, crustfall]],
};
