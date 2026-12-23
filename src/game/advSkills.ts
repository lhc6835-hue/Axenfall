// The skills of the advanced classes. Each is a function on the job's controller, two per class, and stands beside
// the base skill it grew out of rather than changing it. Same rule as in jobs.ts: damage only through hit / area.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, angDiff, clamp, ease, hash2, mix, rand } from '../engine/math';
import type { Enemy } from './enemies';
import { Fuel, flameTongue, tileNoise } from './fire';
import { PK } from './fx';
import type { Ent, JobCtl } from './jobs';
import { liquid, scorched, slash, wake } from './skillArt';

type Cast = (c: JobCtl, aim: number) => void;
const { cos, sin, PI } = Math;
const INK = 0x0c0a14;

/** how strongly a thing that lives dur seconds shows: in over `a`, out over `b` */
const inOut = (e: Ent, a: number, b: number) => clamp(Math.min(e.t / a, (e.dur - e.t) / b), 0, 1);

// ---------------- mercenary → bombardier ----------------
/** a finned bomb, nose along ang */
function bomb(g: Gfx, x: number, y: number, ang: number, s: number) {
  g.quad(x, y, ang, -6 * s, -4 * s, 3 * s, 8 * s, INK);
  g.quad(x, y, ang, -5.4 * s, -3.2 * s, 2 * s, 6.4 * s, 0xc83a22);
  g.quad(x, y, ang, -4 * s, -3.4 * s, 8 * s, 6.8 * s, INK);
  g.quad(x, y, ang, -3.2 * s, -2.5 * s, 6.6 * s, 5 * s, 0x5a5662);
  g.quad(x, y, ang, -3.2 * s, -2.5 * s, 6.6 * s, 1.6 * s, 0x8a8694);
  g.quad(x, y, ang, 1 * s, -2.5 * s, 1.5 * s, 5 * s, 0xffd27a);
}
/** heat round the body for as long as a cry lasts */
function fervour(c: JobCtl, dur: number, a: number, b: number) {
  const p = c.p, fx = c.run.fx;
  c.add(dur, {
    upd: (dt) => {
      if (Math.random() < dt * 26) fx.spawn(PK.Ember, p.x + rand(-10, 10), p.y + 5, rand(-4, 4), rand(-80, -34), 0.6, a, { c2: b });
    },
    floor: (g, e) => {
      const k = Math.min(1, (e.dur - e.t) * 2);
      for (let q = 0; q < 2; q++) {
        const u = (e.t * 1.2 + q / 2) % 1;
        g.ring(p.x, p.y + 4, 9 + u * 18, 1.6, a, 0.75 * (1 - u) * k, 0.7);
      }
      g.glow(p.x, p.y, 30, a, 0.3 * k);
    },
  });
}

const cluster: Cast = (c) => {
  const p = c.p, fx = c.run.fx, sx = p.x, sy = p.y, [tx, ty] = c.crowd(155, 46), R = 48;
  sfx.cue('j_merc_pin');
  c.add(0.5, {
    floor: (g, e) => {
      const k = e.t / e.dur;
      g.disc(tx, ty, R, 0xff4a1a, 0.06 + 0.13 * k, true);
      g.ring(tx, ty, R, 1, 0xff8a4a, 0.5 + k * 0.5);
      g.ring(tx, ty, R * (1 - k), 2, 0xffd27a, 0.8);
      // a sight closes on the spot
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2 + (1 - k) * 1.4, r0 = R * 1.25 - k * 12;
        g.beam(tx + cos(a) * r0, ty + sin(a) * r0, tx + cos(a) * (r0 - 14), ty + sin(a) * (r0 - 14), 2, 0xffd27a, k);
      }
    },
    over: (g, e) => {
      const k = e.t / e.dur, h = sin(k * PI) * 58, x = sx + (tx - sx) * k, y = sy + (ty - sy) * k - h, a = Math.atan2(ty - sy - cos(k * PI) * 150, tx - sx);
      bomb(g, x, y, a, 1.25);
      g.glow(x - cos(a) * 8, y - sin(a) * 8, 13, 0xff8a3a, 0.9);
      fx.flame(x - cos(a) * 8, y - sin(a) * 8, -cos(a) * 40, -sin(a) * 40, 0.25, 2.6);
    },
    end: () => {
      c.boom(tx, ty, R, 0xff5a1a, 0xffe0a0, 1.2);
      sfx.cue('j_merc_boom');
      c.run.hitstop(c.puppet ? 0 : 0.06);
      c.area(tx, ty, R, 3.3, 200);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + rand(-0.25, 0.25), d = rand(32, 62), x = tx + cos(a) * d, y = ty + sin(a) * d * 0.88, dur = 0.34 + i * 0.055;
        c.add(dur, {
          floor: (g, e) => g.ring(x, y, 20 * (1.3 - (0.3 * e.t) / dur), 1, 0xff8a4a, e.t / dur),
          over: (g, e) => {
            const k = e.t / dur, bx = tx + (x - tx) * k, by = ty + (y - ty) * k - sin(k * PI) * 30;
            bomb(g, bx, by, e.t * 15 + i, 0.62);
            g.glow(bx, by, 8, 0xff8a3a, 0.7);
          },
          end: () => {
            c.boom(x, y, 21, 0xff5a1a, 0xffe0a0, 0.45);
            sfx.cue('j_merc_pop');
            c.area(x, y, 21, 1.3, 110);
          },
        });
      }
    },
  });
};

const carpet: Cast = (c, aim) => {
  const p = c.p, ox = p.x, oy = p.y, ca = cos(aim), sa = sin(aim), N = 14;
  sfx.cue('j_merc_plane');
  c.buff(6, 0, 0.35);
  fervour(c, 6, 0xff6a2a, 0xffd27a);
  // the shadow of something large and square passes over the ground
  c.add(1.35, {
    floor: (g, e) => {
      const d = -190 + (e.t / e.dur) * 480, x = ox + ca * d, y = oy + sa * d, a = 0.42 * inOut(e, 0.2, 0.3);
      for (const [lx, ly, w, h] of [[-34, -6, 72, 12], [-6, -50, 20, 100], [-34, -18, 11, 36], [38, -3, 7, 6]]) g.quad(x, y, aim, lx, ly, w, h, 0x000000, a, 1, true);
    },
  });
  for (let i = 0; i < N; i++) {
    const d = 24 + Math.floor(i / 2) * 27 + (i % 2) * 9, side = (i % 2 ? 1 : -1) * 17 + rand(-4, 4), x = ox + ca * d - sa * side, y = oy + sa * d + ca * side;
    c.later(0.34 + i * 0.05, () =>
      c.add(0.36, {
        floor: (g, e) => {
          const k = e.t / e.dur;
          g.disc(x, y, 27, 0xff4a1a, 0.13 * k, true);
          g.ring(x, y, 27, 1, 0xff8a4a, 0.3 + 0.6 * k);
          g.ellipse(x, y, 2 + 5 * k, 1.4 + 3 * k, 0x000000, 0.5 * k, true);
        },
        over: (g, e) => {
          const k = ease.inQuad(e.t / e.dur), z = (1 - k) * 170;
          bomb(g, x - ca * z * 0.3, y - z, Math.atan2(1, ca * 0.3), 1.05);
          g.glowLine(x - ca * z * 0.3, y - z - 6, x - ca * (z + 30) * 0.3, y - z - 34, 5, 0xffa05a, 0.5);
        },
        end: () => {
          c.boom(x, y, 27, 0xff5a1a, 0xffe0a0, 0.6);
          sfx.cue('j_merc_pop');
          c.area(x, y, 27, 1.75, 130, { stun: 0.4 });
        },
      }),
    );
  }
};

// ---------------- mercenary → warlord ----------------
/** a war flag: a pole and a cloth that ripples in columns */
function banner(g: Gfx, x: number, y: number, t: number, H: number, a: number) {
  g.beam(x, y, x, y - H, 3.4, INK, a);
  g.line(x, y, x, y - H, 0xd8a03a, a);
  g.quad(x, y - H - 2, PI / 4, -3, -3, 6, 6, INK, a);
  g.quad(x, y - H - 2, PI / 4, -2, -2, 4, 4, 0xfff2c0, a);
  const W = 27, top = -H + 2, tall = 22;
  for (let i = 0; i < W; i++) {
    const u = i / W, f = sin(t * 7 - i * 0.34), dy = Math.round(f * 3.2 * u), cut = i > W - 9 ? Math.abs(tall / 2 - 0) * ((i - (W - 9)) / 9) : 0;
    const lit = cos(t * 7 - i * 0.34);
    for (let j = 0; j < tall; j++) {
      // swallow-tailed: the middle of the free end is cut away
      if (cut && Math.abs(j - tall / 2) < cut * 0.75) continue;
      const rim = j < 2 || j >= tall - 2 || i < 2, em = Math.abs(i - 11) + Math.abs(j - tall / 2) < 6, hole = Math.abs(i - 11) + Math.abs(j - tall / 2) < 3;
      const col = rim || (em && !hole) ? 0xffd45a : 0xb8261e;
      g.blend(x + 2 + i, y + top + j + dy, mix(col, lit > 0 ? 0xffffff : 0x000000, Math.abs(lit) * 0.2), a);
    }
  }
}

const standard: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, m = run.mods, [x, y] = c.crowd(95, 50), R = 64;
  sfx.cue('j_lord_call');
  let on = false, tk = 0.9, beat = 9;
  const lift = (to: boolean) => {
    if (on === to || c.puppet) return;
    on = to;
    m.fireRate += to ? 0.4 : -0.4;
  };
  c.add(0.28, {
    floor: (g, e) => g.ellipse(x, y, 12 * (e.t / e.dur), 6 * (e.t / e.dur), 0x000000, 0.5, true),
    over: (g, e) => {
      const z = (1 - ease.inQuad(e.t / e.dur)) * 190;
      g.beam(x, y - z, x, y - z - 120, 9, 0xffb82a, 0.35);
      banner(g, x, y - z, 0, 44, 1);
    },
    end: () => {
      fx.ring(x, y, 6, R + 14, 0.4, 0xffe08a, 4);
      fx.light(x, y, 110, 0xffb82a, 1, 0.4);
      fx.dust(x, y, 22);
      fx.shards(x, y, 12, 0xffd45a, 0x8a5a1a, 1.3);
      fx.sparks(x, y, -PI / 2, 1.3, 22, 260, 0xffc84a, 0xffffff, 0.45);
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
          if (Math.random() < dt * 22) {
            const a = rand(0, TAU);
            fx.spawn(PK.Mote, x + cos(a) * R, y + sin(a) * R * 0.9, 0, rand(-40, -16), rand(0.5, 0.9), 0xffb82a, { c2: 0xfff2c0 });
          }
        },
        floor: (g, e) => {
          const k = inOut(e, 0.25, 0.5), w = ease.outCubic(Math.min(1, beat * 1.6));
          g.disc(x, y, R, 0xffb82a, 0.08 * k, true);
          if (w < 1) {
            g.ring(x, y, R * w - 7, 12, 0xffb82a, 0.24 * (1 - w) * k);
            g.ring(x, y, R * w, 2, 0xfff2c0, (1 - w) * k);
          }
          // the edge of the held ground is marked in blocks
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * TAU + e.t * 0.22, big = i % 3 === 0;
            g.quad(x + cos(a) * R, y + sin(a) * R, a, -2, big ? -5 : -3, big ? 4 : 2.4, big ? 10 : 6, big ? 0xfff2c0 : 0xffb82a, 0.9 * k);
          }
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU - e.t * 0.3, b = a + PI / 4;
            g.line(x + cos(a) * R * 0.6, y + sin(a) * R * 0.6, x + cos(b) * R * 0.6, y + sin(b) * R * 0.6, 0xffb82a, 0.55 * k);
            g.tri(x + cos(a) * R * 0.86, y + sin(a) * R * 0.86, x + cos(a - 0.09) * R * 0.63, y + sin(a - 0.09) * R * 0.63, x + cos(a + 0.09) * R * 0.63, y + sin(a + 0.09) * R * 0.63, 0xffb82a, 0.4 * k, true);
          }
          g.ellipse(x, y + 1, 9, 4, 0x000000, 0.45 * k, true);
          g.glow(x, y, R * 1.1, 0xffa82a, 0.2 * k);
        },
        over: (g, e) => {
          banner(g, x, y, e.t, 44, Math.min(1, (e.dur - e.t) * 3));
          g.glow(x + 12, y - 32, 26, 0xffa82a, 0.3 * inOut(e, 0.1, 0.4));
        },
        end: () => lift(false),
      });
    },
  });
};

const charge: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, ca = cos(aim), sa = sin(aim), ox = p.x, oy = p.y, T = 0.95;
  sfx.cue('j_lord_charge');
  c.shake(6);
  c.buff(6, 0.2, 0.35);
  fervour(c, 6, 0xffb82a, 0xfff2c0);
  for (let i = 0; i < 7; i++) {
    const side = (i - 3) * 20, lag = Math.abs(i - 3) * 0.05, seen = new Set<Enemy>();
    const at = (t: number): [number, number] => {
      const q = clamp((t - lag) / T, 0, 1), d = -34 + 285 * (q * q * 0.55 + q * 0.45);
      return [ox + ca * d - sa * side, oy + sa * d + ca * side];
    };
    let dust = 0;
    c.add(T + lag + 0.2, {
      upd: (dt, e) => {
        const [x, y] = at(e.t);
        if (e.t < lag || e.t > T + lag) return;
        dust += dt * 26;
        if (dust > 1) {
          dust = 0;
          fx.dust(x - ca * 6, y + 6, 1);
          fx.sparks(x, y, aim + PI, 0.5, 1, 120, 0xffc84a, 0xffffff, 0.25);
        }
        for (const v of c.foes(x, y, 12)) {
          if (seen.has(v)) continue;
          seen.add(v);
          c.hit(v, 2.5, ca * 230, sa * 230, { stun: 0.5 });
          fx.ring(v.x, v.y, 3, 20, 0.22, 0xffe08a, 2);
          fx.sparks(v.x, v.y, aim, 0.8, 7, 220, 0xffc84a, 0xffffff, 0.3);
          sfx.cue('j_lord_trample');
        }
      },
      over: (g, e) => {
        const f = inOut(e, 0.12, 0.25);
        const [x, y] = at(e.t);
        for (let q = 5; q > 0; q--) {
          const [tx, ty] = at(e.t - q * 0.028);
          g.quad(tx, ty, aim, -6, -6, 12, 12, 0xff9a1a, f * (0.34 - q * 0.055), 1, true);
        }
        // a flat golden cube behind a levelled lance
        g.quad(x, y, aim, -7, -7, 14, 14, 0x6a3a08, f);
        g.quad(x, y, aim, -6, -6, 12, 12, 0xffb82a, f);
        g.quad(x, y, aim, -6, -6, 12, 3, 0xfff2c0, f);
        g.quad(x, y, aim, -3, -1, 6, 4, 0xd8861a, f);
        g.tri(x + ca * 34, y + sa * 34, x + ca * 9 - sa * 4, y + sa * 9 + ca * 4, x + ca * 9 + sa * 4, y + sa * 9 - ca * 4, 0xffe08a, f);
        g.tri(x + ca * 32, y + sa * 32, x + ca * 10 - sa * 1.4, y + sa * 10 + ca * 1.4, x + ca * 10 + sa * 1.4, y + sa * 10 - ca * 1.4, 0xffffff, f);
        g.glow(x, y, 24, 0xffa82a, 0.55 * f);
      },
    });
  }
};

// ---------------- hunter → divine archer ----------------
/** a great bow of light: limbs, string and the arrow lying on it */
function lightBow(g: Gfx, x: number, y: number, a: number, r: number, draw: number, k: number) {
  const ca = cos(a), sa = sin(a), nock = -draw * r * 0.62;
  let px = 0, py = 0;
  for (let i = -8; i <= 8; i++) {
    // the limbs bend back as the string is drawn, and curl forward at the tips
    const u = i / 8, bx = r * 0.42 * (1 - u * u * (1.25 + draw * 0.35)) + (Math.abs(u) > 0.8 ? (Math.abs(u) - 0.8) * r * 0.9 : 0), by = u * r;
    const qx = x + ca * bx - sa * by, qy = y + sa * bx + ca * by;
    if (i > -8) {
      const w = 4.4 - Math.abs(u) * 2.8;
      g.beam(px, py, qx, qy, w + 2, 0x6a9a1a, 0.5 * k);
      g.beam(px, py, qx, qy, w, 0xd8ff6a, k);
      g.line(px, py, qx, qy, 0xffffff, k);
      g.glowLine(px, py, qx, qy, 7, 0xb8f04a, 0.3 * k);
    }
    px = qx;
    py = qy;
  }
  const end = (s: number): [number, number] => {
    const bx = r * 0.42 * (1 - 1.25 - draw * 0.35) + 0.2 * r * 0.9, by = s * r;
    return [x + ca * bx - sa * by, y + sa * bx + ca * by];
  };
  const nx = x + ca * nock, ny = y + sa * nock;
  for (const s of [-1, 1]) g.line(...end(s), nx, ny, 0xfaffe0, 0.9 * k);
  return [nx, ny] as const;
}
function lightArrow(g: Gfx, x: number, y: number, a: number, L: number, w: number, k: number) {
  const ca = cos(a), sa = sin(a), pt = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
  g.beam(...pt(-L, 0), ...pt(-w * 2, 0), w * 0.8 + 1.4, 0x9ad02a, 0.6 * k);
  g.beam(...pt(-L, 0), ...pt(-w * 2, 0), Math.max(1, w * 0.4), 0xffffff, k);
  g.tri(...pt(0, 0), ...pt(-w * 3.6, w * 1.5), ...pt(-w * 2.4, 0), 0xd8ff6a, k);
  g.tri(...pt(0, 0), ...pt(-w * 3.6, -w * 1.5), ...pt(-w * 2.4, 0), 0xffffff, k);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.beam(...pt(-L + i * w * 1.2, 0), ...pt(-L - w * 1.6 + i * w * 1.2, s * w * 1.5), Math.max(1, w * 0.45), 0xd8ff6a, k);
  g.glowLine(...pt(-L, 0), ...pt(0, 0), 5 + w * 2, 0xb8f04a, 0.5 * k);
}

const lightShot: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, T = 0.55;
  sfx.cue('j_bow_draw');
  c.add(T, {
    upd: () => {
      // light runs in to the arrowhead
      const a = p.swordAim, b = rand(0, TAU), d = rand(24, 46), x = p.x + cos(a) * 12, y = p.y + sin(a) * 12;
      fx.spawn(PK.Mote, x + cos(b) * d, y + sin(b) * d, -cos(b) * d * 3, -sin(b) * d * 3, 0.3, 0xb8f04a, { c2: 0xffffff, drag: 0 });
    },
    floor: (g, e) => {
      const a = p.swordAim, k = e.t / T;
      g.beam(p.x + cos(a) * 20, p.y + sin(a) * 20, p.x + cos(a) * 420, p.y + sin(a) * 420, 1 + 9 * k, 0xb8f04a, 0.05 + 0.12 * k);
      g.line(p.x + cos(a) * 20, p.y + sin(a) * 20, p.x + cos(a) * 420, p.y + sin(a) * 420, 0xfaffe0, 0.3 + 0.4 * k);
    },
    over: (g, e) => {
      const k = ease.outCubic(e.t / T), a = p.swordAim, x = p.x + cos(a) * 11, y = p.y + sin(a) * 11 - 1;
      const [nx, ny] = lightBow(g, x, y, a, 17 + 13 * k, k, Math.min(1, e.t * 9));
      const L = 30;
      lightArrow(g, nx + cos(a) * L, ny + sin(a) * L, a, L, 2.4, k);
      g.glow(nx + cos(a) * L, ny + sin(a) * L, 12 + 14 * k, 0xd8ff6a, 0.8 * k);
    },
    end: () => {
      const a = p.swordAim, ca = cos(a), sa = sin(a), x = p.x + ca * 12, y = p.y + sa * 12, L = 440;
      sfx.cue('j_bow_loose');
      if (!c.puppet) {
        run.camKick(a, 9);
        run.hitstop(0.08);
        run.flash(0.12, 0xe8ffb0);
      }
      c.shake(9);
      fx.flare(x, y, 18, 0xe8ffb0, 0.12);
      for (const v of run.enemies) {
        if (v.dead || v.spawnT > 0.2) continue;
        const dx = v.x - x, dy = v.y - y, u = dx * ca + dy * sa;
        if (u < -8 || u > L || Math.abs(-dx * sa + dy * ca) > 13 + v.r) continue;
        c.hit(v, 8, ca * 210, sa * 210, { crit: true, stun: 0.4 });
        fx.sparks(v.x, v.y, a, 0.5, 10, 300, 0xc8f04a, 0xffffff, 0.35);
        fx.ring(v.x, v.y, 3, 22, 0.22, 0xe8ffb0, 2);
      }
      // the air closes behind it in rings
      for (let i = 0; i < 6; i++) c.later(i * 0.018, () => fx.ring(x + ca * (30 + i * 52), y + sa * (30 + i * 52), 3, 24 - i * 1.6, 0.3, 0xd8ff6a, 2));
      c.add(0.7, {
        over: (g, e) => {
          const q = e.t / e.dur, w = 17 * Math.pow(1 - q, 1.6), h = 60 + 380 * clamp(e.t / 0.09, 0, 1), ex = x + ca * h, ey = y + sa * h;
          g.beam(x, y, ex, ey, w + 6, 0x8ad02a, 0.3 * (1 - q));
          g.beam(x, y, ex, ey, w, 0xd8ff6a, 0.8 * (1 - q));
          g.beam(x, y, ex, ey, w * 0.5, 0xffffff, 1 - q * q);
          g.glowLine(x, y, ex, ey, 30, 0xb8f04a, 0.7 * (1 - q));
          // two ribbons wind round the path it took
          for (const s of [0, PI]) {
            let px = 0, py = 0;
            for (let i = 0; i <= 44; i++) {
              const u = i * 10, v = sin(u * 0.07 - e.t * 16 + s) * (7 + q * 16), rx = x + ca * u - sa * v, ry = y + sa * u + ca * v;
              if (i && u < h) g.line(px, py, rx, ry, s ? 0xc8f04a : 0xfaffe0, (1 - q) * 0.9);
              px = rx;
              py = ry;
            }
          }
          if (e.t < 0.12) lightArrow(g, ex, ey, a, 60, 5, 1);
        },
      });
      for (let i = 0; i < 46; i++) {
        const u = rand(10, L), v = rand(-9, 9);
        fx.spawn(PK.Mote, x + ca * u - sa * v, y + sa * u + ca * v, -sa * v * 5, ca * v * 5 - 14, rand(0.4, 1), 0xb8f04a, { c2: 0xffffff });
      }
    },
  });
};

const skyArrows: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, [cx, cy] = c.crowd(170, 60), R = 66, T = 2.5;
  let acc = 0, tk = 0;
  sfx.cue('j_hunt_volley');
  for (let i = 0; i < 16; i++)
    c.later(i * 0.014, () => {
      const x = p.x + rand(-9, 9), l = (cx - x) * 0.16 + rand(-12, 12);
      fx.tracer(x, p.y - 8, x + l, p.y - 200, 0xd8ff6a, 2, 0.18);
    });
  const falls: { x: number; y: number; t: number }[] = [];
  c.add(T, {
    upd: (dt, e) => {
      if (e.t < 0.2) return;
      if (e.t < T - 0.3) acc += dt * 58;
      while (acc > 1) {
        acc--;
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R;
        falls.push({ x: cx + cos(a) * r, y: cy + sin(a) * r, t: e.t });
      }
      while (falls.length && e.t - falls[0].t > 0.5) falls.shift();
      tk -= dt;
      if (tk <= 0) {
        tk = c.tick * 1.2;
        c.area(cx, cy, R, 3 * tk, 14);
        sfx.cue('j_hunt_rain');
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.2, 0.2);
      g.disc(cx, cy, R, 0x8ad02a, 0.13 * k, true);
      g.ring(cx, cy, R, 1.6, 0xfaffe0, 0.9 * k);
      g.ring(cx, cy, R * 0.72, 1, 0xc8f04a, 0.6 * k);
      // compass points turn round the target
      for (let q = 0; q < 8; q++) {
        const a = e.t * (q % 2 ? -0.9 : 0.9) + (q / 8) * TAU, r0 = q % 2 ? R * 0.72 : R, s = q % 2 ? 7 : 12;
        g.tri(cx + cos(a) * (r0 - s), cy + sin(a) * (r0 - s), cx + cos(a - 0.09) * r0, cy + sin(a - 0.09) * r0, cx + cos(a + 0.09) * r0, cy + sin(a + 0.09) * r0, 0xd8ff6a, 0.85 * k);
      }
      for (const f of falls) {
        const q = (e.t - f.t - 0.12) / 0.38;
        if (q > 0) g.ring(f.x, f.y, 2 + q * 10, 1, 0xfaffe0, 0.8 * (1 - q), 0.6);
      }
    },
    over: (g, e) => {
      for (const f of falls) {
        const q = (e.t - f.t) / 0.12, k = 1 - clamp((e.t - f.t - 0.12) / 0.38, 0, 1), up = Math.max(0, 1 - q) * 130;
        lightArrow(g, f.x - up * 0.2, f.y - up, PI / 2 - 0.2, q < 1 ? 30 : 13, 1, k);
        if (q >= 1 && q < 2) g.glow(f.x, f.y, 9, 0xe8ffb0, 0.6);
      }
      // the last one hangs in the sky while it gathers
      const w = clamp((e.t - (T - 0.75)) / 0.75, 0, 1);
      if (w > 0) {
        g.beam(cx, cy - 260, cx, cy, 2 + 12 * w, 0xb8f04a, 0.16 * w);
        g.line(cx, cy - 260, cx, cy, 0xfaffe0, 0.6 * w);
      }
    },
    end: () => {
      c.add(0.13, {
        over: (g, e) => {
          const up = (1 - e.t / e.dur) * 240;
          g.beam(cx, cy - up - 160, cx, cy - up, 22, 0xb8f04a, 0.3);
          lightArrow(g, cx, cy - up, PI / 2, 96, 9, 1);
        },
        end: () => {
          sfx.cue('j_bow_great');
          c.shake(10);
          if (!c.puppet) {
            run.hitstop(0.09);
            run.flash(0.16, 0xe8ffb0);
          }
          fx.light(cx, cy, 170, 0xb8f04a, 1, 0.5);
          for (let i = 0; i < 3; i++) fx.ring(cx, cy, 8, R + 6 + i * 16, 0.35 + i * 0.1, i ? 0xc8f04a : 0xffffff, 4 - i);
          fx.dust(cx, cy, 24);
          fx.sparks(cx, cy, -PI / 2, 1.5, 34, 320, 0xc8f04a, 0xffffff, 0.5);
          c.area(cx, cy, R + 4, 3.6, 260, { stun: 1, crit: true });
          c.add(0.9, {
            floor: (g, e) => {
              const k = 1 - e.t / e.dur;
              // the ground splits in rays from where it struck
              for (let i = 0; i < 12; i++) {
                const a = (i / 12) * TAU + 0.2, L = R * (0.6 + 0.5 * hash2(i, 5));
                g.tri(cx + cos(a) * L, cy + sin(a) * L, cx + cos(a + 1.5) * 4, cy + sin(a + 1.5) * 4, cx + cos(a - 1.5) * 4, cy + sin(a - 1.5) * 4, 0xe8ffb0, 0.8 * k);
              }
            },
            over: (g, e) => {
              const k = clamp((e.dur - e.t) * 2.2, 0, 1), sh = sin(e.t * 80) * 2 * Math.exp(-e.t * 9);
              g.beam(cx, cy - 200, cx, cy, 34 * k * (1 - e.t), 0xb8f04a, 0.26 * k);
              lightArrow(g, cx + sh, cy, PI / 2 + sh * 0.01, 96, 9, k);
            },
          });
          for (let i = 0; i < 34; i++) fx.spawn(PK.Mote, cx + rand(-R, R), cy + rand(-R, R) * 0.8, rand(-8, 8), rand(-70, -20), rand(0.6, 1.3), 0xb8f04a, { c2: 0xffffff });
        },
      });
    },
  });
};

// ---------------- hunter → king of thorns ----------------
/** one vine along a list of points, thick at the root, thorned on alternate sides */
function vine(g: Gfx, pts: [number, number][], n: number, w: number, k: number) {
  for (const [grow, col] of [[2.2, INK], [0, 0x1f6a34]] as const)
    for (let i = 1; i < n; i++) g.beam(...pts[i - 1], ...pts[i], w * (1 - (i / pts.length) * 0.75) + grow, col, k);
  for (let i = 1; i < n; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d, q = w * (1 - (i / pts.length) * 0.75);
    // light down one side
    g.line(ax - nx * q * 0.25, ay - ny * q * 0.25, bx - nx * q * 0.25, by - ny * q * 0.25, 0x5ae07a, k);
    if (i % 2) {
      const s = i % 4 === 1 ? 1 : -1, r = q * 0.5 + 3;
      g.tri(bx + nx * s * r, by + ny * s * r, bx + nx * s * q * 0.4 - (nx * 0 + (bx - ax) / d) * 1.7, by + ny * s * q * 0.4 - ((by - ay) / d) * 1.7, bx + nx * s * q * 0.4 + ((bx - ax) / d) * 1.7, by + ny * s * q * 0.4 + ((by - ay) / d) * 1.7, 0xd8ffc0, k);
    }
  }
}
/** a flat five-petalled flower */
function flower(g: Gfx, x: number, y: number, r: number, rot: number, k: number) {
  for (const [R, W, col] of [[1, 0.52, 0xff7ab8], [0.78, 0.36, 0xffc8e4]] as const)
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * TAU, L = r * R, w = r * W;
      g.poly([x, y, x + cos(a) * L * 0.55 - sin(a) * w, y + sin(a) * L * 0.55 + cos(a) * w, x + cos(a) * L, y + sin(a) * L, x + cos(a) * L * 0.55 + sin(a) * w, y + sin(a) * L * 0.55 - cos(a) * w], col, k);
    }
  g.disc(x, y, Math.max(1, r * 0.22), 0xffe86a, k);
}
const petals = (c: JobCtl, x: number, y: number, n: number, v = 1) => {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), s = rand(20, 110) * v;
    c.run.fx.spawn(PK.Shard, x, y, cos(a) * s, sin(a) * s, rand(0.7, 1.5), i % 3 ? 0xff9acc : 0xffe0f0, { c2: 0xd85a9a, vz: rand(30, 110), g: 150, va: rand(-9, 9), s: rand(2, 3.6), drag: 1.8, z: 4 });
  }
};

const thorns: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, list = c.foes(p.x, p.y, 165), picks: [number, number, Enemy | null][] = [];
  for (const v of list) {
    if (picks.length >= 5) break;
    if (picks.every(([x, y]) => Math.hypot(v.x - x, v.y - y) > 24)) picks.push([v.x, v.y, v]);
  }
  for (let i = picks.length; i < 5; i++) picks.push([p.x + cos(aim + (i - 2) * 0.5) * (50 + (i % 2) * 22), p.y + sin(aim + (i - 2) * 0.5) * (50 + (i % 2) * 22), null]);
  sfx.cue('j_thorn_sow');
  picks.forEach(([x, y, prey], i) =>
    c.later(0.12 + i * 0.07, () => {
      if (prey && !prey.dead) [x, y] = [prey.x, prey.y];
      const R = 25, D = 2.3, seed = rand(0, 99);
      let tk = 0;
      sfx.cue('j_thorn_burst');
      c.shake(3);
      fx.dust(x, y, 8);
      fx.shards(x, y, 6, 0x6a4a34, 0x3a281e, 1);
      c.area(x, y, R, 1.1, 0, { stun: 2 });
      // tendrils climb around the spot and close over it
      const arms = Array.from({ length: 6 }, (_, j) => {
        const a = (j / 6) * TAU + seed, turn = j % 2 ? 1 : -1, out: [number, number][] = [];
        for (let q = 0; q <= 13; q++) {
          const u = q / 13, b = a + turn * u * 2.5, r = R * (1 - u * 0.72), up = sin(u * PI * 0.62) * 25;
          out.push([x + cos(b) * r, y + 4 + sin(b) * r * 0.72 - up]);
        }
        return { out, back: sin(a) < 0 };
      });
      const grown = (e: Ent) => Math.round(14 * (e.t < 0.3 ? ease.outCubic(e.t / 0.3) : 1 - ease.inQuad(clamp((e.t - D + 0.25) / 0.25, 0, 1))));
      c.add(D, {
        upd: (dt) => {
          tk -= dt;
          if (tk <= 0) {
            tk = c.tick * 1.5;
            c.area(x, y, R, 0.7 * tk, 0);
          }
          if (Math.random() < dt * 9) fx.spawn(PK.Mote, x + rand(-R, R), y + rand(-14, 8), rand(-6, 6), rand(-26, -8), 0.7, 0x5ae07a, { c2: 0xffc8e4 });
        },
        floor: (g, e) => {
          const k = inOut(e, 0.15, 0.3);
          g.disc(x, y + 3, R + 3, 0x0e2a16, 0.5 * k, true);
          // roots in the ground round it
          for (let j = 0; j < 9; j++) {
            const a = (j / 9) * TAU + seed * 2, L = (R + 8 + 8 * hash2(j, 3)) * Math.min(1, e.t * 5);
            g.beam(x + cos(a) * 8, y + 3 + sin(a) * 6, x + cos(a + 0.22) * L, y + 3 + sin(a + 0.22) * L * 0.8, 2, 0x2a8a44, 0.9 * k);
          }
          g.glow(x, y, R * 1.6, 0x3ecf6a, 0.22 * k);
          for (const v of arms) if (v.back) vine(g, v.out, grown(e), 5, 1);
        },
        over: (g, e) => {
          for (const v of arms) if (!v.back) vine(g, v.out, grown(e), 5, 1);
          const b = ease.outBack(clamp((e.t - 0.9) / 0.5, 0, 1));
          if (b > 0) {
            for (let j = 0; j < 3; j++) flower(g, x + cos(seed + j * 2.1) * 13, y - 10 + sin(seed + j * 2.1) * 8, 5 * b, j + e.t * 0.5, 1);
            flower(g, x, y - 20, 9 * b + (e.t > D - 0.3 ? sin(e.t * 60) : 0), e.t * 0.6, 1);
          }
        },
        end: () => {
          petals(c, x, y - 12, 20, 1.2);
          fx.ring(x, y - 6, 5, 38, 0.35, 0xffc8e4, 3);
          fx.light(x, y - 8, 70, 0xff8ac0, 0.8, 0.35);
          sfx.cue('j_thorn_bloom');
          c.area(x, y, R + 7, 1.2, 130);
        },
      });
    }),
  );
};

const wrath: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, x = p.x, y = p.y, L = 132, N = 11, SEG = 15, D = 1.75, hit = new Set<Enemy>();
  sfx.cue('j_thorn_wrath');
  c.shake(9);
  fx.dust(x, y + 4, 26);
  fx.ring(x, y, 6, L, 0.55, 0x8affa0, 4);
  fx.light(x, y, 150, 0x3ecf6a, 0.9, 0.5);
  petals(c, x, y, 26, 1.6);
  const roots = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU + rand(-0.12, 0.12), len = L * rand(0.82, 1.08), pts: [number, number][] = [];
    for (let q = 0; q <= SEG; q++) {
      const u = q / SEG, b = sin(u * 7 + i * 2) * 11 * u;
      pts.push([x + cos(a) * (6 + len * u) - sin(a) * b, y + 3 + (sin(a) * (6 + len * u) + cos(a) * b) * 0.92]);
    }
    return { pts, a };
  });
  const front = (e: Ent) => ease.outQuad(clamp(e.t / 0.5, 0, 1));
  /** a thorn as tall as a cube, standing where a root has passed */
  const spike = (g: Gfx, sx: number, sy: number, h: number, lean: number) => {
    if (h < 2) return;
    g.poly([sx - 4.4, sy + 1.5, sx + lean, sy - h - 1.6, sx + 4.4, sy + 1.5], INK);
    g.poly([sx - 3.4, sy + 1, sx + lean, sy - h, sx, sy + 1], 0x7af08a);
    g.poly([sx, sy + 1, sx + lean, sy - h, sx + 3.4, sy + 1], 0x1f7a3a);
  };
  const thornsUp = roots
    .flatMap((r, i) => [4, 7, 10, 13].map((q) => ({ x: r.pts[q][0] + rand(-3, 3), y: r.pts[q][1] + rand(-2, 2), u: q / SEG, h: rand(15, 25) * (1.12 - (q / SEG) * 0.35), lean: cos(r.a) * 7, i })))
    .sort((u, v) => u.y - v.y);
  const tall = (e: Ent, u: number) => {
    const q = e.t - u * 0.5;
    return q <= 0 ? 0 : (q < 0.1 ? ease.outCubic(q / 0.1) * 1.2 : q < 0.2 ? 1.2 - 2 * (q - 0.1) : 1) * clamp((D - e.t - (1 - u) * 0.15) / 0.3, 0, 1);
  };
  c.add(D, {
    upd: (_dt, e) => {
      const r = 10 + L * front(e);
      if (e.t > 0.55) return;
      for (const v of c.foes(x, y, r)) {
        if (hit.has(v)) continue;
        hit.add(v);
        const d = Math.hypot(v.x - x, v.y - y) || 1;
        c.hit(v, 4.4, ((v.x - x) / d) * 250, ((v.y - y) / d) * 250, { stun: 1 });
        fx.sparks(v.x, v.y, -PI / 2, 1, 6, 170, 0x8affa0, 0xffffff, 0.3);
        sfx.cue('j_thorn_burst');
      }
      if (Math.random() < 0.6) {
        const a = rand(0, TAU);
        fx.dust(x + cos(a) * r, y + sin(a) * r * 0.92, 2);
      }
    },
    floor: (g, e) => {
      const f = front(e), k = clamp((D - e.t) / 0.35, 0, 1), n = Math.ceil(f * (SEG + 1));
      g.disc(x, y, L * f, 0x1a5a2a, 0.14 * k, true);
      for (const r of roots) vine(g, r.pts, n, 9, k);
      g.glow(x, y, L * f, 0x3ecf6a, 0.2 * k);
      for (const s of thornsUp) if (s.y <= p.y + 5) spike(g, s.x, s.y, s.h * tall(e, s.u), s.lean);
    },
    over: (g, e) => {
      for (const s of thornsUp) if (s.y > p.y + 5) spike(g, s.x, s.y, s.h * tall(e, s.u), s.lean);
      const k = clamp((D - e.t) / 0.3, 0, 1), b = ease.outBack(clamp((e.t - 0.45) / 0.35, 0, 1));
      if (b > 0) roots.forEach((r, i) => flower(g, r.pts[SEG][0], r.pts[SEG][1] - 3, (6 + (i % 3) * 1.6) * b * k, e.t + i, k));
    },
    end: () => roots.forEach((r) => petals(c, ...r.pts[SEG], 5, 0.7)),
  });
};

// ---------------- ninja → phantom ----------------
/** a cube of shadow */
function shade(g: Gfx, x: number, y: number, a: number, k: number) {
  g.quad(x, y, a, -7.5, -7.5, 15, 15, 0x9a5aff, 0.4 * k, 1, true);
  g.quad(x, y, a, -6, -6, 12, 12, 0xb07cff, k);
  g.quad(x, y, a, -5, -5, 10, 10, 0x3a1a78, k);
  g.quad(x, y, a, -5, -5, 10, 4, 0x5a2ab0, k);
  g.glow(x, y, 18, 0x9a5aff, 0.4 * k);
}
const puffAway = (c: JobCtl, x: number, y: number, n = 7) => {
  for (let q = 0; q < n; q++) c.run.fx.spawn(PK.Smoke, x + rand(-5, 5), y + rand(-5, 5), rand(-34, 34), rand(-36, 10), rand(0.35, 0.75), q % 2 ? 0x3a2070 : 0x1a1034, { s: rand(2.4, 4.6) });
};

/** what is left behind by a dash stands a moment and cuts */
export function husk(c: JobCtl) {
  const { x, y } = c.p;
  c.add(0.62, {
    over: (g, e) => {
      const k = e.t / e.dur;
      shade(g, x, y, 0, 1 - k * 0.5);
      if (k > 0.6) {
        const q = (k - 0.6) / 0.4;
        for (let i = 0; i < 3; i++) {
          const a = i * 1.05 + 0.4, r = 32;
          slash(g, x - cos(a) * r, y - sin(a) * r, x + cos(a) * r, y + sin(a) * r, 4 * (1 - q), 0x9a5aff, 1 - q);
        }
      }
    },
    end: () => puffAway(c, x, y),
  });
  c.later(0.38, () => {
    sfx.cue('j_shade_cut');
    c.area(x, y, 30, 1.7, 110);
  });
}

const clones: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx;
  sfx.cue('j_shade_split');
  puffAway(c, p.x, p.y, 18);
  fx.ring(p.x, p.y, 5, 40, 0.3, 0x9a5aff, 3);
  const taken = new Set<Enemy>();
  const pick = (x: number, y: number) => {
    const near = c.foes(x, y, 190), v = near.find((q) => !taken.has(q)) ?? near[0];
    if (v) taken.add(v);
    return v;
  };
  for (let i = 0; i < 5; i++) {
    const a0 = aim + ((i - 2) * TAU) / 5, me = { x: p.x, y: p.y, a: 0, cuts: 0, fx: p.x, fy: p.y, tx: p.x + cos(a0) * 34, ty: p.y + sin(a0) * 34, mt: 0 };
    let prey: Enemy | undefined, gap = 0.22 + i * 0.03;
    const marks: { ax: number; ay: number; bx: number; by: number; t: number }[] = [];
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
        marks.push({ ax: ox - cos(b) * 30, ay: oy - sin(b) * 30, bx: ox + cos(b) * 30, by: oy + sin(b) * 30, t: e.t });
        sfx.cue('j_shade_cut');
        if (prey) {
          c.hit(prey, 1.35, cos(b) * 26, sin(b) * 26, { crit: me.cuts === 5 });
          for (const o of c.foes(ox, oy, 18)) if (o !== prey) c.hit(o, 0.5, 0, 0);
          fx.sparks(ox, oy, b, 0.6, 5, 200, 0xc8a0ff, 0xffffff, 0.22);
        }
      },
      over: (g, e) => {
        for (const m of marks) {
          const q = (e.t - m.t) / 0.24;
          if (q < 1) slash(g, m.ax, m.ay, m.bx, m.by, 4.4 * (1 - q), 0x9a5aff, 1 - q * q);
        }
        const k = clamp(e.t * 8, 0, 1);
        for (let q = 3; q > 0; q--) {
          const u = clamp((me.mt - q * 0.022) / 0.11, 0, 1), s = ease.outCubic(u);
          g.quad(me.fx + (me.tx - me.fx) * s, me.fy + (me.ty - me.fy) * s, 0, -5.5, -5.5, 11, 11, 0x7a3aff, 0.3 - q * 0.07, 1, true);
        }
        shade(g, me.x, me.y, sin(me.a) * 0.16, k);
      },
      end: () => puffAway(c, me.x, me.y),
    });
  }
};

const thousandCuts: Cast = (c, aim) =>
  c.iai(aim, 14, 3.9, (x, y) => {
    const run = c.run, fx = run.fx;
    c.later(0.16, () => {
      sfx.cue('j_shade_cross');
      c.shake(11);
      if (!c.puppet) {
        run.hitstop(0.12);
        run.flash(0.2, 0xb890ff);
      }
      fx.light(x, y, 200, 0x9a5aff, 1, 0.5);
      fx.ring(x, y, 8, 120, 0.5, 0xc8a0ff, 4);
      c.area(x, y, 105, 2.5, 160, { stun: 0.7, crit: true });
      c.add(0.7, {
        over: (g, e) => {
          const q = e.t / e.dur, L = 150 + 26 * ease.outCubic(q), w = 15 * Math.pow(1 - q, 1.5);
          for (const a of [-0.62, 0.62]) slash(g, x - cos(a) * L, y - sin(a) * L, x + cos(a) * L, y + sin(a) * L, w, 0x8a3aff, 1 - q * q);
          // finer cuts splinter off the two great ones
          for (let i = 0; i < 9; i++) {
            const a = hash2(i, 3) * PI, d = (hash2(i, 9) - 0.5) * 130, l = 40 + 45 * hash2(i, 5), sx = x + d, sy = y + (hash2(i, 13) - 0.5) * 90, k = clamp(1 - Math.abs(q * 1.6 - 0.2 - i * 0.05) * 3, 0, 1);
            if (k > 0) slash(g, sx - cos(a) * l, sy - sin(a) * l, sx + cos(a) * l, sy + sin(a) * l, 3 * k, 0xa86aff, k);
          }
        },
      });
      for (let i = 0; i < 40; i++) {
        const a = rand(0, TAU), v = rand(30, 190);
        fx.spawn(PK.Mote, x + cos(a) * 20, y + sin(a) * 20, cos(a) * v, sin(a) * v, rand(0.4, 0.9), 0x9a5aff, { c2: 0xffffff });
      }
    });
  });

// ---------------- ninja → wind demon ----------------
/** the great shuriken: four hooked blades round an open hub */
function greatStar(g: Gfx, x: number, y: number, R: number, rot: number, k: number) {
  for (const [s, c0, c1] of [[1.1, INK, INK], [1, 0xd0f0ea, 0x3aa89c]] as const)
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * PI) / 2, tip = R * s, hip = R * 0.3 * s + (s > 1 ? 1 : 0);
      const T = [x + cos(a) * tip, y + sin(a) * tip] as const, A = [x + cos(a + 0.86) * hip * 1.25, y + sin(a + 0.86) * hip * 1.25] as const, B = [x + cos(a - 0.7) * hip, y + sin(a - 0.7) * hip] as const;
      // light on the leading half of each blade, dark on the trailing one
      g.tri(...T, ...A, x, y, c0, k);
      g.tri(...T, ...B, x, y, c1, k);
      if (s === 1) g.line(...T, ...A, 0xffffff, k);
    }
  g.disc(x, y, R * 0.2, INK, k);
  g.ring(x, y, R * 0.2, 1.4, 0x3fe0cc, k);
}
const gust = (g: Gfx, x: number, y: number, r: number, a: number, span: number, w: number, c: number, k: number) => {
  // a streak of wind: thick at the head, gone at the tail
  const n = Math.max(6, Math.round((r * span) / 4));
  for (let i = 0; i < n; i++) {
    const u = i / n, b = a - u * span, b2 = a - ((i + 1) / n) * span;
    g.beam(x + cos(b) * r, y + sin(b) * r, x + cos(b2) * r, y + sin(b2) * r, Math.max(1, w * (1 - u)), c, k * (1 - u * 0.8));
  }
};

const demonStar: Cast = (c, aim) => {
  const p = c.p, run = c.run, fx = run.fx, [tx, ty] = c.crowd(170, 50), sx = p.x, sy = p.y, R = 27, OUT = 0.26, GRIND = 1.7;
  const s = { x: sx, y: sy };
  let tk = 0, snd = 0, home = false;
  const a0 = Math.atan2(ty - sy, tx - sx);
  sfx.cue('j_wind_throw');
  if (!c.puppet) run.camKick(aim, 5);
  const trail: number[] = [], passed = new Set<Enemy>();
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
          fx.ring(p.x, p.y, 4, 26, 0.25, 0x9affee, 2);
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
        fx.sparks(s.x + cos(a) * R, s.y + sin(a) * R, a + PI / 2, 0.3, 2, 240, 0x8affea, 0xffffff, 0.25);
      } else {
        for (const v of c.foes(s.x, s.y, R * 0.8)) {
          if (passed.has(v)) continue;
          passed.add(v);
          c.hit(v, 1.6, cos(a0) * 90 * (home ? -1 : 1), sin(a0) * 90 * (home ? -1 : 1));
        }
      }
      trail.push(s.x, s.y);
      if (trail.length > 22) trail.splice(0, 2);
    },
    floor: (g, e) => {
      g.ellipse(s.x, s.y + 9, R * 0.9, R * 0.6, 0x000000, 0.28, true);
      if (e.t > OUT && e.t < OUT + GRIND) {
        const k = clamp(Math.min(e.t - OUT, OUT + GRIND - e.t) * 5, 0, 1);
        for (let i = 0; i < 5; i++) gust(g, s.x, s.y + 3, R + 8 + i * 5 + sin(e.t * 6 + i) * 3, e.t * (9 - i) + i * 1.9, 1.7, 3, i % 2 ? 0x9affee : 0x3fe0cc, 0.5 * k);
        g.ring(s.x, s.y + 3, R + 6, 1, 0x3fe0cc, 0.5 * k);
      }
    },
    over: (g, e) => {
      for (let q = 2; q < trail.length; q += 2) {
        const u = q / trail.length;
        g.beam(trail[q - 2], trail[q - 1], trail[q], trail[q + 1], 3 + u * 20, 0x3fe0cc, u * 0.14);
      }
      const rot = e.t * 27;
      wake(g, s.x, s.y, R * 0.35, R * 1.12, rot, 1.4, 0xeafffa, 0x2ab8a8, 0.8);
      wake(g, s.x, s.y, R * 0.35, R * 1.12, rot + PI, 1.4, 0xeafffa, 0x2ab8a8, 0.8);
      greatStar(g, s.x, s.y, R, rot, 1);
      g.glow(s.x, s.y, R * 1.7, 0x3fe0cc, 0.4);
    },
  });
};

const twister: Cast = (c) => {
  const run = c.run, fx = run.fx, p = c.p, [x0, y0] = c.crowd(155, 60), D = 3, R = 88, H = 104, solo = !run.coop;
  let tk = 0, snd = 0;
  sfx.cue('j_wind_rise');
  fx.ring(p.x, p.y, 4, 34, 0.3, 0x9affee, 2);
  const at = (e: Ent): [number, number] => [x0 + sin(e.t * 1.7) * 12, y0 + sin(e.t * 2.3) * 7];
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
      // dust and scraps are drawn in and flung round
      if (Math.random() < dt * 60) {
        const a = rand(0, TAU), r = rand(40, R);
        fx.spawn(PK.Mote, x + cos(a) * r, y + sin(a) * r * 0.8, -cos(a) * 90 - sin(a) * 130, -sin(a) * 70 + cos(a) * 100, 0.5, 0x3fe0cc, { c2: 0xffffff, drag: 1 });
      }
      if (Math.random() < dt * 14) fx.dust(x + rand(-14, 14), y + 4, 2);
    },
    floor: (g, e) => {
      const [x, y] = at(e), k = inOut(e, 0.3, 0.3);
      g.disc(x, y, R * 0.55, 0x0e3a38, 0.3 * k, true);
      for (let i = 0; i < 7; i++) {
        const r = 22 + i * 10;
        gust(g, x, y, r, e.t * (7.5 - i * 0.6) + i * 1.3, 1.5, 3.6 - i * 0.3, i % 2 ? 0x9affee : 0x3fe0cc, (0.75 - i * 0.07) * k);
      }
      g.glow(x, y, R, 0x3fe0cc, 0.16 * k);
    },
    over: (g, e) => {
      const [x, y] = at(e), k = inOut(e, 0.35, 0.25), h = H * k;
      // the funnel, as a stack of flat bands that widen upward, each sliding at its own pace
      for (let iy = 0; iy < h; iy++) {
        const u = iy / H, w = (7 + 34 * Math.pow(u, 1.25)) * (0.9 + 0.1 * sin(e.t * 9 + iy * 0.14)), cx = x + sin(e.t * 4.2 - u * 4) * 9 * u, row = y + 4 - iy;
        for (let ix = Math.floor(-w); ix <= w; ix++) {
          const q = ix / w, n = tileNoise(ix * 0.55 + (e.t * 150) / (0.6 + u) + iy * 2.4, iy * 2.1 - e.t * 26), rim = Math.abs(q) > 0.86;
          const v = n * 1.25 + (rim ? 0.32 : 0) - q * 0.12;
          if (v < 0.5) continue;
          g.blend(cx + ix, row, v > 1.02 ? 0xffffff : v > 0.84 ? 0xb8fff2 : v > 0.66 ? 0x4ad8c8 : 0x1a7a74, (v > 0.84 ? 0.9 : 0.6) * (1 - u * 0.35));
          if ((ix & 1) === 0) g.lit(cx + ix, row, 0x3fe0cc, 0.1);
        }
      }
      // blades of wind come round its middle
      for (let i = 0; i < 4; i++) {
        const u = 0.2 + i * 0.2, a = e.t * (13 - i * 1.5) + i * 2, w = 14 + 34 * u, cy = y + 4 - h * u, cx = x + sin(e.t * 4.2 - u * 4) * 9 * u, q = cos(a);
        if (sin(a) > 0) slash(g, cx + q * w - 13, cy + 4, cx + q * w + 13, cy - 4, 3, 0x3fe0cc, k * sin(a));
      }
    },
    end: () => {
      const x = x0 + sin(D * 1.7) * 12, y = y0 + sin(D * 2.3) * 7;
      sfx.cue('j_wind_burst');
      c.shake(8);
      fx.light(x, y, 150, 0x3fe0cc, 0.9, 0.4);
      for (let i = 0; i < 3; i++) fx.ring(x, y, 8, 60 + i * 20, 0.3 + i * 0.1, i ? 0x3fe0cc : 0xffffff, 4 - i);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        fx.crescent(x + cos(a) * 18, y + sin(a) * 18, 38, a - 0.7, a + 0.7, 5, 0x9affee, 0.32);
      }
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
  fx.ring(x, y, 3, 26, 0.28, 0xffc060, 2);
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
  const p = c.p, run = c.run, fx = run.fx, R = 50, D = 2.8;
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
      const a = e.t * 15;
      fire += dt * 170;
      while (fire > 1) {
        fire--;
        const b = a - rand(0, 0.4) + (Math.floor(rand(0, 3)) * TAU) / 3, r = R * rand(0.5, 1.05);
        fx.flame(p.x + cos(b) * r, p.y + sin(b) * r, -sin(b) * 100 + cos(b) * 34, cos(b) * 100 + sin(b) * 34, rand(0.2, 0.42), rand(2.8, 5), Fuel.Fire, { heat: 1.1, drag: 3.6 });
      }
      if (Math.random() < 0.5) fx.spawn(PK.Ember, p.x + cos(a) * R, p.y + sin(a) * R, -sin(a) * 140, cos(a) * 140 - 30, 0.6, 0xff6a1e, { c2: 0xffe48a });
    },
    floor: (g, e) => {
      const k = inOut(e, 0.15, 0.2);
      scorched(g, p.x, p.y + 2, R * 0.8, 0.9 * k, 0.8 * k, e.t, 0xff5a1a);
      g.ring(p.x, p.y, R, 2, 0xff8a3a, 0.6 * k);
      g.glow(p.x, p.y, R * 1.6, 0xff4a1a, 0.42 * k);
      // tongues stand all round the rim
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU - e.t * 1.3;
        if (sin(a) < 0) flameTongue(g, p.x + cos(a) * R, p.y + sin(a) * R * 0.92 + 4, 9, 20 * k, e.t, i + 3, Fuel.Fire);
      }
    },
    over: (g, e) => {
      const k = inOut(e, 0.15, 0.2), a = e.t * 15, L = R * k;
      for (let s = 0; s < 3; s++) {
        const b = a + (s * TAU) / 3;
        wake(g, p.x, p.y, 10, L, b, 1.75, 0xffe8a0, 0xf0420e, k);
        // a blade red at the hilt and white at the edge
        g.quad(p.x, p.y, b, 10, -4, L - 10, 8, INK);
        g.quad(p.x, p.y, b, 11, -3, L - 13, 6, 0xe8501a);
        g.quad(p.x, p.y, b, 11, -0.5, L - 13, 3.5, 0xffb838);
        g.quad(p.x, p.y, b, 11, 1.4, L - 12, 1.6, 0xffffff);
        g.glow(p.x + cos(b) * L * 0.8, p.y + sin(b) * L * 0.8, 18, 0xff7a1e, 0.4 * k);
      }
      for (let i = 0; i < 14; i++) {
        const q = (i / 14) * TAU - e.t * 1.3;
        if (sin(q) >= 0) flameTongue(g, p.x + cos(q) * R, p.y + sin(q) * R * 0.92 + 4, 9, 20 * k, e.t, i + 3, Fuel.Fire);
      }
    },
    end: () => {
      sfx.cue('j_hell_end');
      c.shake(9);
      run.hitstop(c.puppet ? 0 : 0.05);
      c.fireRing(p.x, p.y, 82);
      fx.ring(p.x, p.y, 8, 92, 0.4, 0xffe48a, 4);
      c.area(p.x, p.y, 84, 2.6, 250, { stun: 0.5 });
    },
  });
};

const eruption: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, ox = p.x, oy = p.y, ca = cos(aim), sa = sin(aim), N = 8;
  fx.ring(ox, oy, 4, 34, 0.3, 0xffc060, 3);
  c.shake(8);
  sfx.cue('j_zerk_smash');
  const LAVA = [0xb02a0a, 0xd8480e, 0xff8a1e, 0xffe078];
  for (let i = 0; i < N; i++) {
    const d = 20 + i * 19, side = (i % 2 ? 1 : -1) * (5 + i * 0.6), x = ox + ca * d - sa * side, y = oy + sa * d + ca * side, R = 15 + i * 0.7, seed = rand(0, 99);
    c.later(0.08 + i * 0.07, () => {
      let tk = 0.35;
      sfx.cue(i % 2 ? 'j_zerk_split' : 'j_zerk_pillar');
      firePillar(c, x, y, 52 + i * 4);
      fx.shards(x, y, 7, 0x8a5a44, 0x3a2420, 1.4);
      c.shake(5);
      c.area(x, y, 21, 2.9, 110, { stun: 0.8 });
      c.add(3.2, {
        upd: (dt) => {
          tk -= dt;
          if (tk <= 0) {
            tk = c.tick * 2;
            c.area(x, y, R, 1.05 * tk, 0);
          }
          if (Math.random() < dt * 5) fx.flame(x + rand(-R, R) * 0.7, y + rand(-R, R) * 0.5, rand(-6, 6), rand(-60, -30), rand(0.3, 0.5), rand(2, 3.4), Fuel.Fire, { floor: true });
          if (Math.random() < dt * 5) fx.spawn(PK.Ember, x + rand(-R, R) * 0.8, y, rand(-8, 8), rand(-60, -20), rand(0.6, 1), 0xff7a1a, { c2: 0xffe48a });
        },
        floor: (g, e) => {
          // it glows, crusts over from the edge and goes dark
          const k = inOut(e, 0.2, 0.7), cool = clamp((e.t - 1.7) / 1.5, 0, 1);
          scorched(g, x, y, R * 1.5, k, k, e.t, 0xff5a1a);
          liquid(g, x, y, R * (0.4 + 0.6 * ease.outCubic(Math.min(1, e.t * 4))) * (1 - cool * 0.35), seed, e.t * 0.6, k, LAVA.map((q) => mix(q, 0x2a0c0a, cool * 0.6)));
          g.glow(x, y, R * 1.9, 0xff5a1a, 0.3 * k * (1 - cool * 0.7));
        },
      });
    });
  }
};

// ---------------- berserker → titan ----------------
/** a slab of rock with one lit face, foot at (x, y) */
function slab(g: Gfx, x: number, y: number, w: number, h: number, lean: number) {
  if (h < 2) return;
  const tx = x + lean, ty = y - h, mx = x + lean * 0.35 + w * 0.15, my = y - h * 0.45;
  g.poly([x - w - 1, y + 2, x + w + 1, y + 2, x + w * 0.8 + lean * 0.5 + 1, y - h * 0.55, tx + 1.4, ty - 1.6, tx - 1.4, ty - 0.8, x - w * 0.8 + lean * 0.4 - 1, y - h * 0.45], INK);
  g.poly([x - w, y + 1, mx, y + 1, mx, my, tx, ty, x - w * 0.8 + lean * 0.4, y - h * 0.45], 0xc89a6a);
  g.poly([mx, y + 1, x + w, y + 1, x + w * 0.8 + lean * 0.5, y - h * 0.55, tx, ty, mx, my], 0x6a4a36);
  g.line(x - w * 0.8 + lean * 0.4, y - h * 0.45, tx, ty, 0xfff0d2);
}
/** the titan's axe: haft along ang, a double head of pale stone */
function greatAxe(g: Gfx, x: number, y: number, a: number, L: number, k: number) {
  g.quad(x, y, a, 6, -2.5, L - 6, 5, INK, k);
  g.quad(x, y, a, 7, -1.5, L - 8, 3, 0x9a6a42, k);
  g.quad(x, y, a, 7, -1.5, L - 8, 1, 0xe0a868, k);
  const ca = cos(a), sa = sin(a), pt = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
  for (const s of [-1, 1])
    for (const [o, c0, c1] of [[2, INK, INK], [0, 0xd8b890, 0x9a7452]] as const) {
      const u0 = L - 25, u1 = L + 1;
      g.poly([...pt(u0 + 8, 0), ...pt(u0 - 3 - o, s * (17 + o)), ...pt(L - 12, s * (27 + o)), ...pt(u1 + 3 + o, s * (17 + o)), ...pt(u1 - 8, 0)], c0, k);
      if (!o) {
        g.poly([...pt(u0 + 8, 0), ...pt(u0 + 1, s * 12), ...pt(L - 12, s * 17), ...pt(u1 - 1, s * 12), ...pt(u1 - 8, 0)], c1, k);
        g.beam(...pt(u0 - 3, s * 17), ...pt(L - 12, s * 27), 1.6, 0xffffff, k);
        g.beam(...pt(L - 12, s * 27), ...pt(u1 + 3, s * 17), 1.6, 0xffffff, k);
      }
    }
  g.quad(x, y, a, L - 17, -3, 10, 6, 0xfff0d2, k);
}

const titanAxe: Cast = (c, aim) => {
  const p = c.p, run = c.run, fx = run.fx, R = 80;
  // left, right, then all the way round
  const blows = [{ at: 0.1, d: 0.26, from: -2, to: 2, mul: 2.7 }, { at: 0.46, d: 0.26, from: 2, to: -2, mul: 2.7 }, { at: 0.86, d: 0.42, from: -1.4, to: TAU - 1, mul: 4.3 }];
  const T = 1.5, done = blows.map(() => new Set<Enemy>()), begun = blows.map(() => false);
  const pose = (t: number) => {
    let i = 0;
    while (i < 2 && t > blows[i].at + blows[i].d + 0.05) i++;
    const b = blows[i], q = clamp((t - b.at) / b.d, 0, 1), k = q * q * (3 - 2 * q);
    return { i, k, q, a: aim + b.from + (b.to - b.from) * k, dir: Math.sign(b.to - b.from) };
  };
  c.add(T, {
    upd: (_dt, e) => {
      const s = pose(e.t), b = blows[s.i];
      if (s.q <= 0 || s.q >= 1) return;
      if (!begun[s.i]) {
        begun[s.i] = true;
        sfx.cue('j_titan_swing', 1, s.i === 2 ? 0.85 : 1);
        aim = s.i < 2 ? aim : p.swordAim;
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
        fx.sparks(v.x, v.y, a, 0.9, 9, 250, 0xffd8a0, 0xffffff, 0.35);
        fx.shards(v.x, v.y, 3, 0xc89a6a, 0x5a4030, 1.1);
        c.shake(last ? 9 : 5);
        sfx.cue('j_titan_hit');
        run.hitstop(c.puppet ? 0 : last ? 0.07 : 0.035);
      }
      fx.dust(p.x + cos(s.a) * (R - 8), p.y + sin(s.a) * (R - 8), 2);
    },
    floor: (g, e) => {
      const k = inOut(e, 0.1, 0.2);
      g.ring(p.x, p.y, R, 1, 0xe0a868, 0.5 * k);
      g.glow(p.x, p.y, R, 0xe0a868, 0.2 * k);
    },
    over: (g, e) => {
      const s = pose(e.t), f = inOut(e, 0.1, 0.18), rev = s.dir < 0;
      if (s.q > 0 && s.q < 1.0001) {
        const span = Math.min(2.6, Math.abs(blows[s.i].to - blows[s.i].from) * s.k), fade = s.q < 1 ? 1 : 0;
        if (!rev) wake(g, p.x, p.y, 22, R + 4, s.a, span, 0xfff0d2, 0xb87a42, fade);
        else {
          // the same streaks, mirrored for the backswing
          const n = 64;
          for (let i = 0; i < n; i++) {
            const u = i / n, b = s.a + u * span, b2 = s.a + ((i + 1) / n) * span;
            for (const [r0, r1, col, al] of [[24, 48, 0xb87a42, 0.3], [48, 70, 0xe0a868, 0.45], [70, R + 4, 0xfff0d2, 0.75]] as const)
              g.poly([p.x + cos(b) * r0, p.y + sin(b) * r0, p.x + cos(b) * r1, p.y + sin(b) * r1, p.x + cos(b2) * r1, p.y + sin(b2) * r1, p.x + cos(b2) * r0, p.y + sin(b2) * r0], col, al * (1 - u) * fade, true);
          }
        }
      }
      greatAxe(g, p.x, p.y, s.a, R - 4, f);
      g.glow(p.x + cos(s.a) * (R - 14), p.y + sin(s.a) * (R - 14), 30, 0xffc888, 0.35 * f);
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
      for (let i = 1; i <= 3; i++) g.ring(tx, ty, i * 31, 1.4, 0xe0a868, clamp(k * 3 - i * 0.5, 0, 0.85));
      g.disc(tx, ty, 93 * k, 0xe0a868, 0.1, true);
      g.ellipse(tx, ty, 8 + 18 * k, 5 + 12 * k, 0x000000, 0.42 * k, true);
    },
    over: (g, e) => {
      // the axe goes up with it and comes down first
      const k = e.t / T, a = k < 0.78 ? -PI / 2 + 0.5 * sin(k * 4) : -PI / 2 + ease.inQuad((k - 0.78) / 0.22) * PI;
      greatAxe(g, p.x, p.y - p.lift, a, 46, Math.min(1, k * 6));
    },
    end: () => {
      p.lift = 0;
      const x = c.puppet ? tx : p.x, y = c.puppet ? ty : p.y;
      if (!c.puppet) {
        p.inv = Math.max(p.inv, 0.6);
        run.hitstop(0.12);
        run.flash(0.14, 0xffe0b0);
      }
      sfx.cue('j_titan_land');
      c.shake(12);
      fx.light(x, y, 170, 0xffb060, 0.8, 0.4);
      fx.flare(x, y, 20, 0xffe0b0, 0.1);
      fx.dust(x, y, 34);
      fx.shards(x, y, 26, 0xc89a6a, 0x4a3428, 1.8);
      fx.ring(x, y, 8, 118, 0.5, 0xffe0b0, 5);
      const seed = rand(0, 99), hit = new Set<Enemy>();
      // cracks run out ahead of the rock
      c.add(2.2, {
        floor: (g, e) => {
          const f = ease.outCubic(clamp(e.t / 0.35, 0, 1)), k = clamp((e.dur - e.t) * 1.6, 0, 1);
          for (let i = 0; i < 13; i++) {
            let a = (i / 13) * TAU + hash2(i, seed) * 0.3, px = x, py = y;
            const n = 7;
            for (let q = 1; q <= n; q++) {
              if (q / n > f + 0.01) break;
              a += (hash2(i * 7 + q, seed) - 0.5) * 0.7;
              const L = 11 + hash2(q, i) * 7, qx = px + cos(a) * L, qy = py + sin(a) * L * 0.9;
              g.beam(px, py, qx, qy, 4 * (1 - q / (n + 1)) + 1, 0x140a08, 0.85 * k);
              g.line(px, py, qx, qy, 0xffb060, 0.9 * k * clamp(1.2 - e.t, 0, 1));
              px = qx;
              py = qy;
            }
          }
          g.glow(x, y, 90, 0xe0a868, 0.24 * k);
        },
      });
      for (let i = 0; i < 3; i++)
        c.later(0.05 + i * 0.13, () => {
          const r = 24 + i * 32, n = 7 + i * 5, rocks = Array.from({ length: n }, (_, j) => {
            const a = (j / n) * TAU + i * 0.4 + rand(-0.1, 0.1);
            return { a, x: x + cos(a) * r, y: y + sin(a) * r * 0.88 + 3, w: rand(5, 7.4), h: rand(17, 26) + i * 3, d: rand(0, 0.05) };
          }).sort((u, v) => u.y - v.y);
          sfx.cue('j_zerk_split');
          c.shake(6);
          for (const q of rocks) {
            fx.dust(q.x, q.y, 2);
            if (Math.random() < 0.5) fx.shards(q.x, q.y, 2, 0xc89a6a, 0x4a3428, 1.2);
          }
          for (const v of c.foes(x, y, r + 16)) {
            if (hit.has(v)) continue;
            hit.add(v);
            const d = Math.hypot(v.x - x, v.y - y) || 1;
            c.hit(v, 5.2 - i * 0.7, ((v.x - x) / d) * 240, ((v.y - y) / d) * 240, { stun: 1.2 });
          }
          const draw = (g: Gfx, e: Ent, front: boolean) => {
            for (const b of rocks) {
              if (b.y > p.y + 5 !== front) continue;
              const q = e.t - b.d, up = q <= 0 ? 0 : q < 0.09 ? ease.outCubic(q / 0.09) * 1.18 : q < 0.2 ? 1.18 - 0.18 * ((q - 0.09) / 0.11) : 1 - ease.inQuad(clamp((q - 0.9) / 0.45, 0, 1));
              slab(g, b.x, b.y, b.w, b.h * up, cos(b.a) * 9);
            }
          };
          c.add(1.5, { floor: (g, e) => draw(g, e, false), over: (g, e) => draw(g, e, true) });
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
