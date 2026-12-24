// Skills of the advanced blood lords (the first vampire, the eclipse) and star guides (constellations, the end of
// everything). See advSkills.ts for the rules.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, clamp, ease, hash2, mix, rand } from '../engine/math';
import { INK, crescent, dusk, front, inOut, span, strike, torrent } from './advArt';
import type { Cast } from './advSkills';
import { spark4 } from './aura';
import type { Enemy } from './enemies';
import { Fuel, flowNoise } from './fire';
import { PK } from './fx';
import type { JobCtl } from './jobs';

const { cos, sin, PI, hypot } = Math;
type Pt = [number, number];
const GORE = [0x2a0410, 0x7c0a1e, 0xd01a34, 0xff7a84];

// ---------------- blood lord → the first vampire ----------------
/** a bat as a paper cut-out: two hooked wings on a sliver of a body; f = where the beat is, -1…1 */
export function bat(g: Gfx, x: number, y: number, s: number, f: number, face: number, k = 1) {
  // two passes: a dark edge, then the red itself, so it reads on any floor
  for (const [e, c] of [[1.1, 0x1c0208], [0, 0xd81c38]] as const) {
    for (const d of [-1, 1]) {
      const w = d * s * (d === face ? 1.05 : 0.95), up = -5.4 * f * s, E = e * d;
      // shoulder, elbow, tip, then the scalloped trailing edge back to the hip
      g.poly([x, y - 1.6 * s - e, x + w * 4.4, y - 3.4 * s + up * 0.75 - e, x + w * 11 + E * 1.4, y + 1.2 * s + up * 0.4 + e * 0.4, x + w * 7.4, y - 0.2 * s + up * 0.45 + e, x + w * 6 + E * 0.3, y + 3.6 * s + up * 0.25 + e * 1.4, x + w * 3.4, y + 1.2 * s + up * 0.1 + e, x + w * 1.6, y + 3.8 * s + e, x, y + 1.8 * s + e], c, k);
    }
    g.poly([x - 1.5 * s - e, y - 4.2 * s - e, x - 0.2 * s, y - 2.6 * s - e, x + 0.2 * s, y - 2.6 * s - e, x + 1.5 * s + e, y - 4.2 * s - e, x + 1.5 * s + e, y + 1.4 * s, x, y + 4.4 * s + e, x - 1.5 * s - e, y + 1.4 * s], e ? c : 0x6a0a1a, k);
  }
}
/** he comes apart into bats; they pour through the crowd and bring back what they took */
const swarm: Cast = (c) => {
  const p = c.p, fx = c.run.fx, [x, y] = c.mark, N = 26, OUT = 0.42, FEAST = 1.35, BACK = 0.45, T = OUT + FEAST + BACK, R = 46;
  const flock = Array.from({ length: N }, (_, i) => ({ a: (i / N) * TAU * 3 + rand(-0.3, 0.3), r: 10 + 40 * Math.sqrt(hash2(i, 3)), s: rand(0.8, 1.2), ph: rand(0, 9), late: hash2(i, 8) * 0.2, w: (hash2(i, 5) > 0.24 ? 1 : -1) * rand(4, 6.4), x: p.x, y: p.y, face: 1 }));
  let tk = OUT * 0.8, fed = 0, bite = 0;
  sfx.cue('j_bat_out');
  c.shake(3);
  for (let i = 0; i < 12; i++) fx.flame(p.x + rand(-7, 7), p.y + rand(-6, 6), rand(-60, 60), rand(-60, 30), rand(0.3, 0.5), rand(4, 7), Fuel.Blood, { heat: 0.9, drag: 3 });
  c.add(T, {
    upd: (dt, e) => {
      for (const b of flock) {
        const t = e.t - b.late, wx = x + cos(b.a + t * b.w) * b.r * (1 + 0.2 * sin(t * 7 + b.ph)), wy = y - 6 + sin(b.a + t * b.w) * b.r * 0.86;
        let nx: number, ny: number;
        if (t < OUT) {
          const u = ease.inOutSine(clamp(t / OUT, 0, 1)), o = sin(u * PI) * (hash2(b.ph * 10, 1) - 0.5) * 70, d = Math.atan2(y - p.y, x - p.x);
          nx = p.x + (wx - p.x) * u - sin(d) * o;
          ny = p.y + (wy - p.y) * u + cos(d) * o;
        } else if (t < OUT + FEAST - 0.2) {
          nx = wx;
          ny = wy;
        } else {
          const u = ease.inQuad(clamp((t - OUT - FEAST + 0.2) / BACK, 0, 1));
          nx = wx + (p.x - wx) * u;
          ny = wy + (p.y - 2 - wy) * u;
        }
        if (Math.abs(nx - b.x) > 0.3) b.face = nx > b.x ? 1 : -1;
        b.x = nx;
        b.y = ny;
      }
      if (e.t > OUT && e.t < OUT + FEAST && Math.random() < dt * 34) {
        const a = rand(0, TAU), r = rand(8, R);
        fx.flame(x + cos(a) * r, y + sin(a) * r * 0.86, -sin(a) * 80, cos(a) * 70, rand(0.3, 0.55), rand(3, 5.4), Fuel.Blood, { heat: 0.8, drag: 2, floor: true });
      }
      tk -= dt;
      if (tk > 0 || e.t > OUT + FEAST) return;
      tk = c.tick;
      bite ^= 1;
      const m = tk / 0.2, list = c.foes(x, y, R + 4);
      for (const q of list) {
        const d = hypot(x - q.x, y - q.y) || 1;
        c.hit(q, 1.05 * m, ((x - q.x) / d) * 46 - ((y - q.y) / d) * 40, ((y - q.y) / d) * 46 + ((x - q.x) / d) * 40, { stun: 0.1, quiet: bite === 0 });
      }
      fed += list.length;
      if (list.length) {
        sfx.cue('j_bat_bite');
        c.shake(1.8);
      }
    },
    floor: (g, e) => {
      const k = inOut(e, OUT, BACK);
      g.ellipse(x, y + 4, R * k, R * 0.8 * k, 0x1a0208, 0.4 * k, true);
      g.glow(x, y, R * 1.4, 0xd01a34, 0.34 * k);
    },
    over: (g, e) => {
      const k = e.t > OUT && e.t < OUT + FEAST ? inOut({ ...e, t: e.t - OUT, dur: FEAST }, 0.2, 0.2) : 0;
      // the wind of so many wings: long hooked streaks, not a ring
      if (k > 0) for (let i = 0; i < 4; i++) crescent(g, x, y, R * (0.55 + 0.17 * i), e.t * (7 - i) + i * 1.9, e.t * (7 - i) + i * 1.9 + 1.7, 5, GORE[2], 0.7 * k, GORE[3]);
      for (const b of flock) {
        const t = e.t - b.late, f = sin(t * 24 + b.ph);
        if (t < 0) continue;
        bat(g, b.x, b.y, b.s * clamp(t * 8, 0.3, 1), f, b.face, clamp((T - e.t) * 9, 0, 1));
      }
    },
    end: () => {
      sfx.cue('j_bat_home');
      strike(c, p.x, p.y, 40, GORE[2], 0.35, 8);
      fx.light(p.x, p.y, 60, GORE[2], 0.9, 0.3);
      const n = Math.min(12, Math.round(fed * 0.5));
      if (!c.puppet && n > 0) {
        c.heal(n);
        fx.pop(p.x, p.y - 16, '+' + n, '#ff7a84', 1.1);
      }
    },
  });
  c.later(OUT + FEAST - 0.12, () => {
    c.area(x, y, R + 6, 2.6, 170, { stun: 0.4 });
    strike(c, x, y, 66, GORE[2], 0.4, 10);
    fx.fireball(x, y, 24, Fuel.Blood, 0.8);
    c.shake(6);
    sfx.cue('j_gore_burst', 0.7, 1.2);
  });
};

/** a body of blood hanging in the air: heavy, never still, bright where it folds */
export function bloodOrb(g: Gfx, x: number, y: number, r: number, t: number, k: number, boil: number) {
  if (r < 1.5) return;
  const M = r * 1.35, [x0, x1, y0, y1] = span(g, x, y, M, M);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = hypot(dx, dy);
      if (d > M) continue;
      const ux = dx / (d || 1), uy = dy / (d || 1), R = r * (0.92 + (0.16 + 0.22 * boil) * (flowNoise(ux * 7 + 40 + t * 3, uy * 7 + 40 - t * 4) - 0.35)), e = R - d;
      if (e < 0) continue;
      const m = (flowNoise(ix * 0.24 + t * 4, iy * 0.24 - t * 3) - 0.5) * 12, n = flowNoise(ix * 0.4 + m - t * 6, iy * 0.4 + m * 0.7 + t * 5), fold = Math.abs(n - 0.5);
      const v = e < 1.3 ? GORE[2] : e < 2.8 ? GORE[0] : fold < 0.025 ? GORE[3] : fold < 0.07 ? GORE[2] : n > 0.6 ? GORE[1] : mix(GORE[0], GORE[1], 0.5);
      g.blend(ix, iy, v, k);
      g.lit(ix, iy, GORE[2], (fold < 0.07 ? 0.2 : 0.04) * k);
    }
  // one wet highlight, upper left
  g.ellipse(x - r * 0.36, y - r * 0.5, r * 0.2, r * 0.1, 0xffd8d8, 0.85 * k, true);
  g.glow(x, y, r * 2.6, GORE[2], 0.36 * k);
}
/** a string of blood from a wound to the orb: thick where it leaves, a bead at its head */
function vein(g: Gfx, x0: number, y0: number, x1: number, y1: number, q: number, bend: number) {
  // one drop, pulled long by its own speed: never a line from end to end
  const d = hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, u = ease.inQuad(clamp(q, 0, 1)), at = (v: number): Pt => {
    const o = sin(v * PI) * bend;
    return [x0 + (x1 - x0) * v + nx * o, y0 + (y1 - y0) * v + ny * o];
  };
  const L = Math.min(26, 5 + 40 * u) / d, r = 3.3, pts: Pt[] = [];
  for (let i = 0; i <= 6; i++) pts.push(at(Math.max(0, u - (L * i) / 6)));
  for (const [e, c] of [[1.2, GORE[0]], [0, GORE[2]]] as const)
    for (let i = 6; i >= 0; i--) g.disc(pts[i][0], pts[i][1], r * Math.pow(1 - i / 7, 0.8) + e, c);
  g.disc(pts[0][0] - 1, pts[0][1] - 1, 1.1, 0xffc8cc);
  g.glow(pts[0][0], pts[0][1], 10, GORE[2], 0.35);
}
/** blood is drawn out of everyone in sight into one great drop over his head, and then it is given back */
const chalice: Cast = (c) => {
  const p = c.p, fx = c.run.fx, DRINK = 2.5, HANG = 0.32, s = { x: p.x, y: p.y - 52, r: 0 };
  let tk = 0.25, took = 0;
  const veins: { x: number; y: number; t: number; b: number }[] = [];
  sfx.cue('j_gore_rise');
  if (!c.puppet) c.run.flash(0.25, GORE[2]);
  c.add(DRINK + HANG, {
    upd: (dt, e) => {
      s.x += (p.x - s.x) * Math.min(1, dt * 5);
      s.y += (p.y - 46 - s.r * 0.4 - s.y) * Math.min(1, dt * 5);
      const want = 5 + 23 * ease.outQuad(clamp(e.t / DRINK, 0, 1)) * (0.6 + 0.4 * Math.min(1, took / 40));
      // it draws itself in before it bursts
      s.r += ((e.t > DRINK ? want * 0.62 : want) - s.r) * Math.min(1, dt * 9);
      for (const v of veins) v.t += dt * 2.1;
      while (veins.length && veins[0].t > 1) veins.shift();
      tk -= dt;
      if (tk > 0 || e.t > DRINK - 0.1) return;
      tk = c.tick * 1.5;
      const m = tk / 0.3, list = c.foes(p.x, p.y, 210).slice(0, 22);
      for (const q of list) {
        c.hit(q, 0.55 * m, 0, -8, { stun: 0.12, quiet: true });
        if (veins.length < 40) veins.push({ x: q.x, y: q.y - q.z, t: -rand(0, 0.3), b: rand(-26, 26) });
      }
      took += list.length;
      if (list.length) {
        c.heal(0.5);
        sfx.cue('j_gore_drink');
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.5, 0.25);
      dusk(c, g, 0x3a0010, 0.34 * k);
      g.ellipse(s.x, p.y + 6, s.r * 1.1, s.r * 0.45, 0x000000, 0.45 * k, true);
      g.glow(s.x, p.y, 70, GORE[2], 0.4 * k);
    },
    over: (g, e) => {
      for (const v of veins) if (v.t > 0) vein(g, v.x, v.y, s.x, s.y, v.t, v.b);
      const j = e.t > DRINK ? rand(-1.4, 1.4) : 0;
      bloodOrb(g, s.x + j, s.y, s.r, e.t, 1, e.t > DRINK ? 1 : 0.25);
    },
    end: () => {
      const { x, y } = s, list = c.foes(p.x, p.y, 215), N = 20;
      sfx.cue('j_gore_burst');
      strike(c, x, y, 92, GORE[2], 0.5, 14);
      fx.fireball(x, y, 34, Fuel.Blood, 1.2);
      fx.light(x, y, 190, GORE[2], 1, 0.4);
      fx.sparks(x, y, 0, PI, 26, 320, GORE[2], GORE[3], 0.5);
      if (!c.puppet) c.run.flash(0.28, GORE[2]);
      c.shake(9);
      c.area(p.x, p.y, 70, 2, 200, { stun: 0.4 });
      for (let i = 0; i < N; i++) {
        // it comes back down as heavy drops, each on somebody
        const q = list.length ? list[i % list.length] : null, a = rand(0, TAU), d = rand(30, 120), o = q ? rand(0, 9) : 0, tx = (q ? q.x : p.x + cos(a) * d) + cos(a) * o, ty = (q ? q.y : p.y + sin(a) * d * 0.8) + sin(a) * o, F = 0.34 + rand(0, 0.08);
        c.later(i * 0.035, () => {
          c.add(F, {
            floor: (g, e) => g.ellipse(tx, ty, 9 * (e.t / F), 5 * (e.t / F), 0x000000, 0.45 * (e.t / F), true),
            over: (g, e) => {
              const at = (u: number): Pt => [x + (tx - x) * u, y + (ty - y) * u - sin(u * PI) * 58], u = ease.inQuad(e.t / F), [hx, hy] = at(u);
              let px = hx, py = hy;
              // a drop pulled long by its fall
              for (let j = 1; j <= 7; j++) {
                const [ax, ay] = at(Math.max(0, u - j * 0.03)), w = 7.4 * (1 - j / 8);
                g.beam(px, py, ax, ay, w + 2, GORE[0], 0.9);
                g.beam(px, py, ax, ay, w, GORE[2]);
                px = ax;
                py = ay;
              }
              g.disc(hx, hy, 4.6, GORE[0]);
              g.disc(hx, hy, 3.7, GORE[2]);
              g.disc(hx - 1.2, hy - 1.2, 1.3, 0xffd8d8);
              g.glow(hx, hy, 16, GORE[2], 0.6);
            },
            end: () => {
              c.area(tx, ty, 21, 1.6, 60, { stun: 0.3 });
              strike(c, tx, ty, 26, GORE[2], 0.28, 0);
              // a crown of blood jumps up and falls back
              for (let j = 0; j < 9; j++) fx.spawn(PK.Shard, tx, ty, cos((j / 9) * TAU) * rand(30, 70), sin((j / 9) * TAU) * rand(22, 50), rand(0.4, 0.7), GORE[2], { c2: GORE[1], z: 2, vz: rand(60, 130), g: 420, s: rand(1.4, 2.6) });
              c.add(1.1, { floor: (g, e) => g.ellipse(tx, ty, 11, 6, GORE[1], 0.7 * (1 - e.t / 1.1), true) });
              c.shake(1.6);
              sfx.cue('j_gore_drop');
            },
          });
        });
      }
    },
  });
};

// ---------------- blood lord → the eclipse ----------------
/** the black sun: a dead disc in a torn corona, one thin edge of light left; r = radius */
export function eclipse(g: Gfx, x: number, y: number, r: number, t: number, k: number, power = 1) {
  if (r < 2 || k <= 0.01) return;
  const M = r * (1.5 + 0.3 * power), [x0, x1, y0, y1] = span(g, x, y, M, M);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = hypot(dx, dy);
      if (d > M) continue;
      if (d < r) {
        const e = r - d, rim = e < 1.8 && dx - dy * 0.4 < -r * 0.2;
        // the face is not quite empty: old seas show in it
        const n = flowNoise(ix * 0.3 - x * 0.3 + 30, iy * 0.3 - y * 0.3 + 12);
        g.blend(ix, iy, rim ? 0xffffff : e < 1.4 ? 0x5a0a1c : n > 0.62 ? 0x240812 : 0x12040a, k);
        if (rim) g.lit(ix, iy, 0xffb0b8, 0.3 * k);
        continue;
      }
      // tongues of every length, leaning as they rise; the longer the thinner
      const u = (d - r) / (M - r), a = Math.atan2(dy, dx) + u * 0.7, n = flowNoise(cos(a) * 9 + 50 + t * 0.8, sin(a) * 9 + 50 - t * 0.6), f = flowNoise(cos(a) * 24 + 90 - t * 1.6, sin(a) * 24 + 40 + t), reach = 0.1 + 1.5 * Math.pow(clamp(n * 0.75 + f * 0.35, 0, 1), 2.6), v = 1 - u / reach;
      if (v < 0) continue;
      const c = u < 0.07 || v > 0.86 ? 0xfff0ea : v > 0.62 ? 0xff7a72 : v > 0.28 ? 0xe0284a : 0x8c0e2c;
      g.blend(ix, iy, c, (v < 0.28 ? 0.7 : 0.95) * k);
      g.lit(ix, iy, 0xe0284a, (0.04 + v * 0.16) * k);
    }
  g.glow(x, y, r * 3, 0xe0284a, 0.3 * k);
}
/** a blade cut from the moon: red outside, black through the middle, white along the edge */
function moonBlade(g: Gfx, x: number, y: number, a: number, r: number, k: number, half = 1.25) {
  const cx = x - cos(a) * r * 0.72, cy = y - sin(a) * r * 0.72;
  for (const [o, w, c] of [[1.6, 0.52, 0xe0284a], [0, 0.4, 0x16040c], [0.4, 0.13, 0xffffff]] as const) {
    const n = 14, W = r * w + (o > 1 ? 2.6 : 0), R = r + o;
    let px = 0, py = 0, qx = 0, qy = 0;
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, b = a + u * (half + (o > 1 ? 0.07 : 0)), h = W * (1 - u * u) ** 0.8, ax = cx + cos(b) * R, ay = cy + sin(b) * R, bx = cx + cos(b) * (R - h), by = cy + sin(b) * (R - h);
      if (i) g.poly([px, py, ax, ay, bx, by, qx, qy], c, k);
      px = ax;
      py = ay;
      qx = bx;
      qy = by;
    }
  }
  g.glow(x, y, r * 1.2, 0xe0284a, 0.4 * k);
}
/** five blades, each larger than the last */
const phases: Cast = (c) => {
  const p = c.p, fx = c.run.fx, N = 5, GAP = 0.17, face = c.facing;
  for (let i = 0; i < N; i++)
    c.later(0.03 + i * GAP + (i === N - 1 ? 0.12 : 0), () => {
      const last = i === N - 1, a = face.a, r = 15 + i * 5.5 + (last ? 11 : 0), v = last ? 270 : 320, d = i % 2 ? -1 : 1, s = { x: p.x + cos(a) * 14, y: p.y + sin(a) * 14 }, seen = new Set<Enemy>(), LIFE = last ? 0.72 : 0.5;
      sfx.cue('j_ecl_slash', last ? 1.2 : 0.9, last ? 0.76 : 1.1 - i * 0.05);
      c.run.camKick(a, last ? 6 : 2);
      c.shake(last ? 5 : 1.8);
      // the stroke that let it go
      c.add(0.2, { over: (g, e) => crescent(g, p.x, p.y, r + 9, a - 1.5 * d + e.t * 4 * d, a + 1.4 * d, 10, 0xe0284a, 1 - e.t / 0.2) });
      c.add(LIFE, {
        upd: (dt) => {
          s.x += cos(a) * v * dt;
          s.y += sin(a) * v * dt;
          for (const q of c.foes(s.x, s.y, r * 1.1)) {
            const u = (q.x - s.x) * cos(a) + (q.y - s.y) * sin(a);
            if (seen.has(q) || u < -r * 0.6 - q.r) continue;
            seen.add(q);
            c.hit(q, last ? 4.6 : 1.55 + i * 0.15, cos(a) * (last ? 210 : 70), sin(a) * (last ? 210 : 70), { stun: last ? 0.6 : 0.12 });
          }
          if (Math.random() < 0.9) {
            const u = rand(-1.1, 1.1);
            fx.flame(s.x + cos(a + u) * r * 0.5 - cos(a) * r * 0.5, s.y + sin(a + u) * r * 0.9 - sin(a) * r * 0.3, cos(a) * 60, sin(a) * 60, rand(0.18, 0.34), rand(2.6, 4.4), Fuel.Blood, { heat: 0.8, drag: 3 });
          }
        },
        over: (g, e) => {
          const q = e.t / LIFE, k = clamp((1 - q) * 4, 0, 1), z = r * ease.outCubic(clamp(e.t / 0.08, 0, 1));
          for (let j = 3; j > 0; j--) crescent(g, s.x - cos(a) * (r * 0.72 + j * 9), s.y - sin(a) * (r * 0.72 + j * 9), z, a - 1.2, a + 1.2, z * 0.26, 0xb01434, 0.36 * k * (1 - j / 4), 0xe0284a);
          moonBlade(g, s.x, s.y, a, z, k, 1.25);
        },
      });
    });
};

/** the light goes out; the moon that put it out comes down */
const moonfall: Cast = (c) => {
  const [x, y] = c.mark, fx = c.run.fx, HANG = 1.9, DROP = 0.3, T = HANG + DROP, R = 80, r = 36;
  let tk = 0.4;
  sfx.cue('j_ecl_rise');
  c.shake(3);
  const height = (t: number) => (t < HANG ? 84 + 70 * (1 - ease.outCubic(clamp(t / 0.7, 0, 1))) + 8 * ease.inQuad(clamp((t - HANG + 0.4) / 0.4, 0, 1)) : 92 * (1 - ease.inQuad((t - HANG) / DROP)));
  c.add(T, {
    upd: (dt, e) => {
      // its weight is felt before it lands
      if (Math.random() < dt * 40) {
        const a = rand(0, TAU), d = rand(30, R);
        fx.spawn(PK.Mote, x + cos(a) * d, y + sin(a) * d * 0.8, -cos(a) * 20, rand(-110, -50), rand(0.4, 0.8), 0xe0284a, { c2: 0xffb0b8 });
      }
      tk -= dt;
      if (tk > 0 || e.t > HANG) return;
      tk = c.tick * 1.5;
      const m = tk / 0.3;
      for (const q of c.foes(x, y, R + 24)) {
        const dx = x - q.x, dy = y - q.y, d = hypot(dx, dy) || 1, f = Math.min(130, d * 3);
        c.hit(q, 0.5 * m, (dx / d) * f, (dy / d) * f, { stun: 0.22 });
      }
      c.shake(1.4 + e.t);
      sfx.cue('j_ecl_pull');
    },
    floor: (g, e) => {
      const k = clamp(e.t / 0.6, 0, 1), q = e.t / T;
      dusk(c, g, 0x0a0208, 0.52 * k);
      g.ellipse(x, y, R * (0.5 + 0.5 * q), R * 0.74 * (0.5 + 0.5 * q), 0x000000, 0.62 * k, true);
      front(g, x, y, R * (1.05 - 0.1 * q), 9, 0xe0284a, (0.4 + 0.5 * q) * k);
      for (let i = 0; i < 2; i++) {
        const u = (e.t * 0.9 + i / 2) % 1;
        front(g, x, y, R * (1.35 - 0.9 * u), 10, 0x9a1430, sin(u * PI) * 0.7 * k);
      }
    },
    over: (g, e) => {
      const h = height(e.t), k = clamp(e.t / 0.4, 0, 1), fall = e.t > HANG;
      if (fall) for (let i = -2; i <= 2; i++) g.poly([x + i * 17 - 5, y - h, x + i * 17 + 5, y - h, x + i * 14, y - h - 110], i % 2 ? 0xe0284a : 0xff9a9a, 0.6, true);
      eclipse(g, x, y - h, r * (0.6 + 0.4 * ease.outCubic(clamp(e.t / 0.7, 0, 1))), e.t, k, 1 + 0.4 * sin(e.t * 9) * clamp(e.t - 1, 0, 1));
    },
    end: () => {
      sfx.cue('j_ecl_crash');
      sfx.duckMusic(0.5, 0.6);
      strike(c, x, y, R * 1.6, 0xe0284a, 0.6, 18);
      fx.light(x, y, 240, 0xff4a5a, 1, 0.5);
      fx.flare(x, y, 28, 0xffffff, 0.12);
      fx.fireball(x, y, 46, Fuel.Blood, 1.3);
      fx.dust(x, y, 26);
      if (!c.puppet) c.run.flash(0.4, 0xffb0b0);
      c.shake(14);
      c.area(x, y, R, 9, 300, { stun: 1.1 });
      c.scar(x, y, 60, 0xe0284a);
      // the shell of it, in slabs
      for (let i = 0; i < 22; i++) {
        const a = rand(0, TAU), v = rand(70, 240);
        fx.chunk(x + cos(a) * 18, y + sin(a) * 14, cos(a) * v, sin(a) * v, i % 3 ? 0x240812 : 0x7c0a26, rand(4, 9), rand(3, 7), 1.1);
      }
      for (let i = 0; i < 6; i++) {
        // and six blades of the light it was holding back
        const a = (i / 6) * TAU + 0.26, seen = new Set<Enemy>(), s = { x: x + cos(a) * 24, y: y + sin(a) * 24 };
        c.add(0.55, {
          upd: (dt) => {
            s.x += cos(a) * 250 * dt;
            s.y += sin(a) * 250 * dt;
            for (const q of c.foes(s.x, s.y, 19)) {
              if (seen.has(q)) continue;
              seen.add(q);
              c.hit(q, 1.8, cos(a) * 110, sin(a) * 110, { stun: 0.2 });
            }
          },
          over: (g, e) => moonBlade(g, s.x, s.y, a, 19, clamp((0.55 - e.t) * 6, 0, 1)),
        });
      }
    },
  });
};

export const BLOOD: [[Cast, Cast], [Cast, Cast]] = [[swarm, chalice], [phases, moonfall]];

// ---------------- star guide → lord of the constellations ----------------
const SKY = [0x101a48, 0x2a6ad8, 0x7ac8ff, 0xf4fbff], GOLD = 0xffe08a;

/** a star pinned to the sky: four long points, four short ones */
function pin(g: Gfx, x: number, y: number, r: number, c: number, k: number, rot = 0) {
  for (const [q, col] of [[1, c], [0.55, 0xffffff]] as const)
    for (let i = 0; i < 8; i++) {
      const a = rot + (i / 8) * TAU, L = r * (i % 2 ? 0.45 : 1) * (q === 1 ? 1 : 0.8), h = r * 0.16 * q;
      g.poly([x + cos(a) * L, y + sin(a) * L, x - sin(a) * h, y + cos(a) * h, x + sin(a) * h, y - cos(a) * h], col, k, true);
    }
  g.disc(x, y, r * 0.22, 0xffffff, k);
  g.glow(x, y, r * 2.2, c, 0.5 * k);
}
/** he names the ones who will fall; the lines between them do the rest */
const zodiac: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, MAX = 8, STEP = 0.075;
  type Star = { x: number; y: number; e: Enemy | null };
  const all = c.foresee(p.x, p.y, 185);
  // drawn like a constellation: always on to the nearest one left
  const string = (st: Star[]) => {
    const way = [st.shift()!];
    while (st.length) {
      const l = way[way.length - 1];
      st.sort((u, v) => hypot(u.x - l.x, u.y - l.y) - hypot(v.x - l.x, v.y - l.y));
      way.push(st.shift()!);
    }
    return way;
  };
  let path: Star[] = [], most = -1;
  // of a few ways to spread the stars over them, the one whose lines run through the most
  for (const [r, gap] of [[14, 28], [20, 34], [26, 40], [32, 48], [10, 58]]) {
    const st: Star[] = c.spread(MAX, p.x, p.y, 185, r, gap).map((q) => ({ x: q.x, y: q.y, e: q.e }));
    for (let i = 0; st.length < 6 && i < 12; i++) {
      const a = aim + (hash2(i, 3) - 0.5) * 2, d = 45 + 70 * hash2(5, i), x = p.x + cos(a) * d, y = p.y + sin(a) * d;
      if (st.every((s) => hypot(s.x - x, s.y - y) > 26)) st.push({ x, y, e: null });
    }
    const w = string(st);
    let v = 0;
    for (const m of all)
      for (let i = 1; i < w.length; i++) {
        const A = w[i - 1], B = w[i], L = hypot(B.x - A.x, B.y - A.y) || 1, u = clamp(((m.x - A.x) * (B.x - A.x) + (m.y - A.y) * (B.y - A.y)) / (L * L), 0, 1);
        if (hypot(m.x - A.x - (B.x - A.x) * u, m.y - A.y - (B.y - A.y) * u) > 8 + m.r) continue;
        v += m.w;
        break;
      }
    if (v > most) {
      most = v;
      path = w;
    }
  }
  const n = path.length, SET = 0.08 + n * STEP, HOLD = 1.15, T = SET + HOLD;
  sfx.cue('j_cons_call');
  path.forEach((s, i) =>
    c.later(0.06 + i * STEP, () => {
      if (s.e) c.hit(s.e, 1.4, 0, 0, { stun: T - i * STEP });
      fx.sparks(s.x, s.y, 0, PI, 6, 130, SKY[2], 0xffffff, 0.3);
      fx.light(s.x, s.y, 34, SKY[1], 0.8, 0.2);
      c.shake(1);
      sfx.cue('j_cons_pin', 1, [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888, 2, 2.24][i]);
    }),
  );
  let tk = SET;
  c.add(T, {
    upd: (dt, e) => {
      for (const s of path)
        if (s.e && !s.e.dead) {
          s.x = s.e.x;
          s.y = s.e.y;
        }
      if (e.t < SET) return;
      tk -= dt;
      if (tk - SET > 0) return;
      tk = SET + c.tick;
      const m = c.tick / 0.2, seen = new Set<Enemy>();
      for (let i = 1; i < n; i++) {
        const A = path[i - 1], B = path[i], L = hypot(B.x - A.x, B.y - A.y) || 1, ux = (B.x - A.x) / L, uy = (B.y - A.y) / L;
        for (const q of c.foes((A.x + B.x) / 2, (A.y + B.y) / 2, L / 2 + 8)) {
          const u = (q.x - A.x) * ux + (q.y - A.y) * uy;
          if (seen.has(q) || u < -8 || u > L + 8 || Math.abs(-(q.x - A.x) * uy + (q.y - A.y) * ux) > 8 + q.r) continue;
          seen.add(q);
          c.hit(q, 0.48 * m, 0, 0, { stun: 0.2, quiet: true });
        }
      }
      sfx.cue('j_cons_hum');
    },
    floor: (g, e) => {
      const k = inOut(e, 0.2, 0.15);
      dusk(c, g, 0x060a24, 0.46 * k);
      for (let i = 0; i < 46; i++) g.px(hash2(i, 31) * g.w - g.ox, hash2(31, i) * g.h - g.oy, i % 5 ? 0xffffff : GOLD, (0.35 + 0.35 * sin(e.t * 6 + i)) * k);
    },
    over: (g, e) => {
      const k = clamp((T - e.t) * 8, 0, 1), hot = clamp((e.t - T + 0.35) / 0.35, 0, 1);
      for (let i = 1; i < n; i++) {
        // the line runs on to a star as soon as it is set
        const u = ease.outCubic(clamp((e.t - 0.06 - i * STEP) / 0.12, 0, 1));
        if (u <= 0) continue;
        const A = path[i - 1], B = path[i], bx = A.x + (B.x - A.x) * u, by = A.y + (B.y - A.y) * u, w = 1.6 + 2.6 * hot + (e.t > SET ? 0.5 * sin(e.t * 22 + i) : 0);
        g.beam(A.x, A.y, bx, by, w + 2.6, SKY[1], 0.75 * k);
        g.beam(A.x, A.y, bx, by, w, SKY[3], k);
        g.glowLine(A.x, A.y, bx, by, 10, SKY[1], (0.35 + 0.3 * hot) * k);
        const q = (e.t * 1.6 + i * 0.3) % 1;
        if (u === 1) g.disc(A.x + (B.x - A.x) * q, A.y + (B.y - A.y) * q, 2.2, GOLD, k);
      }
      path.forEach((s, i) => {
        const u = clamp((e.t - 0.06 - i * STEP) / 0.12, 0, 1);
        if (u > 0) pin(g, s.x, s.y, (13 + 5 * hot + 1.5 * sin(e.t * 9 + i)) * ease.outBack(u), i % 3 ? SKY[2] : GOLD, k, hot * 0.6);
      });
    },
    end: () => {
      sfx.cue('j_cons_flare');
      if (!c.puppet) c.run.flash(0.22, SKY[3]);
      c.shake(7);
      path.forEach((s, i) =>
        c.later(i * 0.03, () => {
          strike(c, s.x, s.y, 42, i % 3 ? SKY[2] : GOLD, 0.4, 8);
          fx.light(s.x, s.y, 70, SKY[1], 0.9, 0.3);
          for (let j = 0; j < 6; j++) fx.spawn(PK.Star, s.x, s.y, rand(-120, 120), rand(-120, 120), rand(0.4, 0.8), j % 2 ? GOLD : SKY[2], { s: rand(1, 2.4) });
          c.area(s.x, s.y, 30, 2.2, 90, { stun: 0.3 });
        }),
      );
    },
  });
};

/** his seven planets, as flat as stamps: colours from dark to light, bands, and a ring for some */
const WORLDS = [
  { r: 7, c: [0x4a2a1e, 0x9a5a3a, 0xd89a6a], ring: 0 },
  { r: 9.5, c: [0x6a4418, 0xd8983a, 0xffe0a0], ring: 0 },
  { r: 9, c: [0x123a6a, 0x2a86d8, 0x8ae8c8], ring: 0 },
  { r: 15, c: [0x6a3024, 0xd0805a, 0xffd8b0], ring: 0 },
  { r: 12.5, c: [0x5a4a28, 0xc8a45a, 0xfff0c0], ring: 1 },
  { r: 11, c: [0x1a2a7a, 0x4a6af0, 0xa8d8ff], ring: 0 },
] as const;
export function planet(g: Gfx, x: number, y: number, i: number, z: number, t: number, k = 1) {
  const W = WORLDS[i], r = W.r * z;
  if (r < 1) return;
  if (W.ring) {
    g.beam(x - r * 1.9, y + r * 0.62, x + r * 1.9, y - r * 0.62, 6, INK, k);
    g.beam(x - r * 1.8, y + r * 0.59, x + r * 1.8, y - r * 0.59, 3.6, 0xffe6a8, k);
  }
  const [x0, x1, y0, y1] = span(g, x, y, r + 2, r + 2);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = hypot(dx, dy);
      if (d > r + 1.3) continue;
      const n = flowNoise(dx * (i === 2 ? 0.7 : 0.25) + t * 5 + i * 20, dy * (i === 2 ? 0.7 : 1.3) + i * 9);
      const v = d > r ? INK : n > 0.6 ? W.c[2] : n > 0.42 ? W.c[1] : mix(W.c[0], W.c[1], 0.4);
      g.blend(ix, iy, d <= r && d > r - 1.4 && dx + dy < 0 ? 0xffffff : v, k);
    }
  g.glow(x, y, r * 2.6, W.c[1], 0.34 * k);
}
/** the planets fall into line, one after another, and the light behind them comes through all at once */
const syzygy: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, N = 6, STEP = 0.13, SET = 0.2 + N * STEP, HOLD = 0.32, BEAM = 1.05, T = SET + HOLD + BEAM, L = 235;
  const ox = p.x, oy = p.y - 2;
  const at = [30, 58, 88, 124, 166, 202].map((d): Pt => [ox + cos(aim) * d, oy + sin(aim) * d]);
  let tk = 0, on = false;
  sfx.cue('j_star_call');
  c.add(T, {
    upd: (dt, e) => {
      const t = e.t - SET - HOLD;
      if (t < 0) return;
      if (!on) {
        on = true;
        sfx.cue('j_plan_beam');
        fx.flare(ox, oy, 20, 0xffffff, 0.1);
        c.run.camKick(aim, 9);
        if (!c.puppet) c.run.flash(0.18, SKY[3]);
        at.forEach(([x, y], i) =>
          c.later(i * 0.035, () => {
            strike(c, x, y, WORLDS[i].r * 3.4, WORLDS[i].c[2], 0.4, 8);
            for (let j = 0; j < 9; j++) {
              const b = aim + rand(-1.3, 1.3), v = rand(90, 260);
              fx.chunk(x + rand(-4, 4), y + rand(-4, 4), cos(b) * v, sin(b) * v, WORLDS[i].c[j % 3], rand(2, 3 + WORLDS[i].r * 0.35), 5, 1);
            }
            c.area(x, y, WORLDS[i].r + 16, 1.4, 120, { stun: 0.3 });
            c.shake(3);
            sfx.cue('j_plan_end', 0.5, 1.5 - i * 0.08);
          }),
        );
      }
      if (t > BEAM - 0.12) return;
      const d = rand(10, L), o = rand(-20, 20);
      fx.spawn(PK.Star, ox + cos(aim) * d - sin(aim) * o, oy + sin(aim) * d + cos(aim) * o, cos(aim) * 160 + rand(-50, 50), sin(aim) * 160 + rand(-50, 50), rand(0.3, 0.6), Math.random() < 0.4 ? GOLD : SKY[2], { s: rand(1, 2.6) });
      c.shake(3.4);
      tk -= dt;
      if (tk > 0) return;
      tk = c.tick / 2;
      const m = tk / 0.1;
      for (const q of c.foes(ox + (cos(aim) * L) / 2, oy + (sin(aim) * L) / 2, L / 2 + 30)) {
        const dx = q.x - ox, dy = q.y - oy, u = dx * cos(aim) + dy * sin(aim), v = -dx * sin(aim) + dy * cos(aim);
        if (u > -6 && u < L + q.r && Math.abs(v) < 26 + q.r) c.hit(q, 1.3 * m, cos(aim) * 70, sin(aim) * 70, { stun: 0.2 });
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.3, 0.25), b = e.t > SET + HOLD ? 1 : 0;
      dusk(c, g, 0x04071c, 0.55 * k);
      for (let i = 0; i < 60; i++) g.px(hash2(i, 41) * g.w - g.ox, hash2(41, i) * g.h - g.oy, i % 5 ? 0xffffff : GOLD, (0.35 + 0.35 * sin(e.t * 6 + i)) * k);
      // the orbits they are leaving
      if (!b) for (let i = 0; i < N; i++) g.ring(ox, oy, [30, 58, 88, 124, 166, 202][i], 1, SKY[1], 0.45 * k * clamp((e.t - i * STEP) * 5, 0, 1));
      else for (let i = 0; i < 5; i++) g.glow(ox + cos(aim) * i * 48, oy + sin(aim) * i * 48, 62, SKY[1], 0.5 * k);
    },
    over: (g, e) => {
      const t = e.t - SET - HOLD, k = clamp((T - e.t) * 6, 0, 1), shot = t >= 0;
      if (shot) torrent(g, ox, oy, aim, L * clamp(t / 0.22, 0, 1), 21 * ease.outBack(clamp(t / 0.14, 0, 1)) * clamp((BEAM - t) / 0.22, 0, 1), e.t, 1, [0x2438b8, 0x4a90ff, 0xa8e4ff, 0xffffff], 0.62);
      else if (e.t > SET) {
        const u = (e.t - SET) / HOLD;
        g.beam(ox, oy, ox + cos(aim) * L * u, oy + sin(aim) * L * u, 1.4, 0xffffff, 0.9);
        pin(g, ox + cos(aim) * 12, oy + sin(aim) * 12, 8 + 16 * u, GOLD, u, e.t * 3);
      }
      for (let i = 0; i < N; i++) {
        const u = clamp((e.t - i * STEP) / (0.2 + STEP), 0, 1);
        if (u <= 0) continue;
        // round its own orbit into line
        const d = [30, 58, 88, 124, 166, 202][i], a = aim - (1 - ease.outCubic(u)) * 2.6 * (i % 2 ? -1 : 1);
        if (t < i * 0.035) planet(g, ox + cos(a) * d, oy + sin(a) * d, i, ease.outBack(u), e.t, k);
      }
    },
    end: () => {
      at.forEach(([x, y], i) => i % 2 && strike(c, x, y, 44, SKY[2], 0.42, 8));
      for (const q of c.foes(ox + (cos(aim) * L) / 2, oy + (sin(aim) * L) / 2, L / 2 + 40)) {
        const v = -(q.x - ox) * sin(aim) + (q.y - oy) * cos(aim), u = (q.x - ox) * cos(aim) + (q.y - oy) * sin(aim);
        if (u > -10 && Math.abs(v) < 40 + q.r) c.hit(q, 4, -sin(aim) * Math.sign(v || 1) * 200, cos(aim) * Math.sign(v || 1) * 200, { stun: 0.6 });
      }
      c.shake(9);
      sfx.cue('j_plan_end');
    },
  });
  for (let i = 0; i < N; i++)
    c.later(i * STEP + 0.2 + STEP, () => {
      const [x, y] = at[i];
      strike(c, x, y, WORLDS[i].r * 2.6, WORLDS[i].c[2], 0.3, 0);
      c.area(x, y, WORLDS[i].r + 13, 1.5, 60, { stun: 0.6 });
      c.shake(2.4);
      sfx.cue('j_plan_set', 1, 1.2 - WORLDS[i].r * 0.03);
    });
};
/** the trait of the constellations: every skill leaves small stars about him, and they find someone */
export function wisps(c: JobCtl) {
  const p = c.p, fx = c.run.fx, N = 6;
  for (let i = 0; i < N; i++) {
    const s = { x: p.x, y: p.y, vx: 0, vy: 0 }, WAIT = 0.7 + i * 0.13, a0 = (i / N) * TAU;
    let hit = false;
    const tr: Pt[] = [];
    c.add(WAIT + 1.4, {
      upd: (dt, e) => {
        if (hit) return;
        if (e.t < WAIT) {
          const a = a0 + e.t * 4.4, r = 22 * ease.outBack(clamp(e.t / 0.35, 0, 1));
          s.vx = -sin(a) * 90;
          s.vy = cos(a) * 90;
          s.x = p.x + cos(a) * r;
          s.y = p.y + sin(a) * r;
        } else {
          const q = c.foes(s.x, s.y, 210)[0];
          if (q) {
            const d = hypot(q.x - s.x, q.y - s.y) || 1, k = Math.min(1, dt * 9);
            s.vx += (((q.x - s.x) / d) * 330 - s.vx) * k;
            s.vy += (((q.y - s.y) / d) * 330 - s.vy) * k;
            if (d < q.r + 7) {
              hit = true;
              e.t = e.dur;
              c.hit(q, 1.15, s.vx * 0.2, s.vy * 0.2);
              fx.light(s.x, s.y, 34, SKY[2], 0.9, 0.15);
              for (let j = 0; j < 4; j++) fx.spawn(PK.Star, s.x, s.y, rand(-90, 90), rand(-90, 90), 0.4, j % 2 ? GOLD : SKY[2], { s: 1.6 });
              sfx.cue('j_star_home');
            }
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
        }
        tr.push([s.x, s.y]);
        if (tr.length > 10) tr.shift();
      },
      over: (g, e) => {
        const k = clamp((e.dur - e.t) * 5, 0, 1);
        for (let j = 1; j < tr.length; j++) g.beam(...tr[j - 1], ...tr[j], (j / tr.length) * 2.6, SKY[2], (j / tr.length) * 0.8 * k);
        spark4(g, s.x, s.y, 5, i % 2 ? GOLD : SKY[2], k);
      },
    });
  }
}

// ---------------- star guide → the last star ----------------
const VOID = [0x07040f, 0x3a1470, 0xa050ff, 0xffd6ff];

/** a wound in space along `a`: black glass with other stars in it, its lips white hot; open 0…1 */
export function tear(g: Gfx, x: number, y: number, a: number, L: number, w: number, open: number, t: number, seed: number, k = 1) {
  if (open <= 0.02 || k <= 0.01) return;
  const ca = cos(a), sa = sin(a), H = L / 2, Z = w * 0.62, m = w * open + Z + 8, [x0, x1, y0, y1] = span(g, x, y, Math.abs(ca) * H + Math.abs(sa) * m, Math.abs(sa) * H + Math.abs(ca) * m), n = Math.max(5, Math.round(L / 13));
  // it runs like a crack in glass: the middle steps from side to side, each lip on its own, both ends come to a point
  const run = (u: number, s: number) => {
    const q = (u / L + 0.5) * n + 0.37 * s, i = Math.floor(q), f = q - i;
    return hash2(i, seed + s) * (1 - f) + hash2(i + 1, seed + s) * f;
  };
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, u = dx * ca + dy * sa, p = 1 - Math.abs(u) / H;
      if (p <= 0) continue;
      const v = -dx * sa + dy * ca - (run(u, 5) - 0.5) * 2 * Z * Math.min(1, p * 3), e = w * open * Math.pow(p, 0.75) * (0.3 + 1.15 * run(u, v < 0 ? 1 : 2)) - Math.abs(v);
      if (e < -5) continue;
      if (e < 0) {
        g.blend(ix, iy, VOID[2], (1 + e / 5) ** 2 * 0.55 * k);
        g.lit(ix, iy, VOID[2], (1 + e / 5) * 0.16 * k);
        continue;
      }
      // the sky on the other side stands still while the edges shake
      const s = hash2(ix + Math.round(t * 5), iy), neb = flowNoise(ix * 0.22 + t * 3, iy * 0.22 - t * 2);
      const c = e < 1 ? 0xffffff : e < 2 ? VOID[3] : e < 3 ? VOID[2] : s > 0.975 ? 0xffffff : s > 0.955 ? 0xb090ff : neb > 0.7 ? 0x32126a : neb > 0.56 ? 0x1c0a40 : VOID[0];
      g.blend(ix, iy, c, k);
      if (e < 3) g.lit(ix, iy, VOID[2], 0.2 * k);
    }
}
/** space is cut open across them, takes a breath in, and shuts */
const rend: Cast = (c, aim) => {
  const [x, y] = c.mark, p = c.p, fx = c.run.fx, a = aim, L = 168, CUT = 0.12, PULL = 1.35, SHUT = 0.13, T = CUT + PULL + SHUT, seed = Math.floor(rand(0, 99)), ca = cos(a), sa = sin(a);
  let tk = 0.05;
  sfx.cue('j_rift_open');
  c.shake(6);
  c.run.camKick(a, 5);
  const near = (R: number) =>
    c.foes(x, y, L / 2 + R).filter((q) => {
      const u = (q.x - x) * ca + (q.y - y) * sa;
      return Math.abs(u) < L / 2 + q.r && Math.abs(-(q.x - x) * sa + (q.y - y) * ca) < R + q.r;
    });
  for (const q of near(16)) c.hit(q, 2, -sa * 30, ca * 30, { stun: 0.4 });
  c.add(T, {
    upd: (dt, e) => {
      if (Math.random() < dt * 80 && e.t < CUT + PULL) {
        // loose things fall toward it from both sides
        const u = rand(-L / 2, L / 2) * 0.8, s = Math.random() < 0.5 ? 1 : -1, d = rand(30, 64);
        fx.spawn(PK.Star, x + ca * u - sa * s * d, y + sa * u + ca * s * d, sa * s * d * 2.4, -ca * s * d * 2.4, 0.4, Math.random() < 0.4 ? VOID[3] : VOID[2], { s: rand(1, 2.2), drag: 0.3 });
      }
      tk -= dt;
      if (tk > 0 || e.t > CUT + PULL) return;
      tk = c.tick;
      const m = tk / 0.2;
      for (const q of near(66)) {
        const v = -(q.x - x) * sa + (q.y - y) * ca, f = -clamp(v * 4, -170, 170);
        c.hit(q, Math.abs(v) < 20 ? 0.62 * m : 0.26 * m, -sa * f, ca * f, { stun: 0.2 });
      }
      c.shake(2);
      sfx.cue('j_rift_hum');
    },
    floor: (g, e) => {
      const k = inOut(e, 0.15, 0.15);
      dusk(c, g, 0x06020f, 0.42 * k);
      for (let i = -2; i <= 2; i++) g.glow(x + ca * i * 34, y + sa * i * 34, 58, VOID[2], 0.34 * k);
      // streaks lean in along the floor
      for (let i = 0; i < 26; i++) {
        const u = (hash2(i, 5) - 0.5) * L * 0.9, s = i % 2 ? 1 : -1, q = (e.t * 1.5 + hash2(5, i)) % 1, d = 70 * (1 - q * q) + 12, l = 6 + 16 * q;
        g.beam(x + ca * u - sa * s * d, y + sa * u + ca * s * d, x + ca * u - sa * s * (d + l), y + sa * u + ca * s * (d + l), 1.4, VOID[2], sin(q * PI) * 0.8 * k);
      }
    },
    over: (g, e) => {
      const shut = clamp((e.t - CUT - PULL) / SHUT, 0, 1);
      if (e.t < CUT) {
        // first only the cut
        const q = e.t / CUT, l = L * ease.outCubic(q);
        g.poly([x - ca * L * 0.5, y - sa * L * 0.5, x - ca * L * 0.5 + (ca * l) / 2 - sa * 2.4, y - sa * L * 0.5 + (sa * l) / 2 + ca * 2.4, x - ca * L * 0.5 + ca * l, y - sa * L * 0.5 + sa * l, x - ca * L * 0.5 + (ca * l) / 2 + sa * 2.4, y - sa * L * 0.5 + (sa * l) / 2 - ca * 2.4], 0xffffff);
        g.glowLine(x - ca * L * 0.5, y - sa * L * 0.5, x + ca * L * 0.5, y + sa * L * 0.5, 14, VOID[2], 0.7);
        return;
      }
      g.warp(x, y, 74, (d, o) => {
        const f = 1 - d / 74;
        o[0] = d + 7 * f * f * (1 - shut);
      });
      tear(g, x, y, a, L * (1 + 0.1 * shut), 19, ease.outBack(clamp((e.t - CUT) / 0.2, 0, 1)) * (1 + 0.06 * sin(e.t * 31)) * (1 - shut), e.t, seed);
    },
    end: () => {
      sfx.cue('j_rift_shut');
      if (!c.puppet) c.run.flash(0.26, VOID[3]);
      c.shake(10);
      fx.light(x, y, 190, VOID[2], 1, 0.35);
      for (const q of near(40)) c.hit(q, 3.6, -sa * rand(-220, 220), ca * rand(-220, 220), { stun: 0.8, crit: true });
      const s2 = rand(0, 99);
      c.add(0.42, {
        floor: (g, e) => front(g, x, y, 40 + 60 * ease.outCubic(e.t / 0.42), 26, VOID[2], 1 - e.t / 0.42),
        over: (g, e) => {
          const q = e.t / 0.42, w = 13 * (1 - q) ** 2;
          for (const [h, col] of [[1, VOID[2]], [0.45, 0xffffff]] as const) g.poly([x - ca * L * 0.62, y - sa * L * 0.62, x - sa * w * h, y + ca * w * h, x + ca * L * 0.62, y + sa * L * 0.62, x + sa * w * h, y - ca * w * h], col, 1 - q, true);
          // the glass of it goes everywhere
          for (let i = 0; i < 14; i++) {
            const u = (hash2(i, s2) - 0.5) * L * 0.9, s = i % 2 ? 1 : -1, d = (14 + 74 * hash2(s2, i)) * ease.outCubic(q), z = (3 + 5 * hash2(i, 2)) * (1 - q), px = x + ca * u - sa * s * d, py = y + sa * u + ca * s * d, b = i + q * 4;
            g.poly([px + cos(b) * z * 1.6, py + sin(b) * z * 1.6, px + cos(b + 2.2) * z, py + sin(b + 2.2) * z, px + cos(b + 3.9) * z, py + sin(b + 3.9) * z], i % 3 ? VOID[2] : VOID[3], 1);
          }
        },
      });
    },
  });
};

/** the floor itself is taken up block by block and pressed into one, and then there is light */
const bang: Cast = (c) => {
  const [x0, y0] = c.mark, S = 12, x = Math.round(x0 / S) * S, y = Math.round(y0 / S) * S, fx = c.run.fx, R = 118, PULL = 1.7, HUSH = 0.34, T = PULL + HUSH;
  let tk = 0.2;
  // every block knows when it leaves: from the edge inward
  const blocks: { bx: number; by: number; at: number; s: number; c: number }[] = [];
  for (let i = -10; i <= 10; i++)
    for (let j = -10; j <= 10; j++) {
      const d = hypot(i, j) * S;
      if (d > R || d < 8) continue;
      const s = hash2(i + 20, j + 20);
      blocks.push({ bx: i * S, by: j * S, at: (d / R) * 0.95 + s * 0.28, s, c: [0x3a2a5c, 0x4a3a78, 0x2a1e48, 0x5a3a90][Math.floor(s * 4)] });
    }
  sfx.cue('j_bang_pull');
  c.shake(4);
  const core = (t: number) => 4 + 15 * ease.outQuad(clamp(t / PULL, 0, 1));
  c.add(T, {
    upd: (dt, e) => {
      if (e.t < PULL) {
        if (Math.random() < dt * 50) {
          const a = rand(0, TAU), d = rand(60, 150);
          fx.spawn(PK.Star, x + cos(a) * d, y + sin(a) * d, -cos(a) * d * 2, -sin(a) * d * 2, 0.45, Math.random() < 0.4 ? VOID[3] : VOID[2], { s: rand(1, 2.4), drag: 0.2 });
        }
        c.sweepShots(x, y, 60);
      }
      tk -= dt;
      if (tk > 0 || e.t > PULL) return;
      tk = c.tick * 1.5;
      const m = tk / 0.3;
      for (const q of c.foes(x, y, R + 30)) {
        const dx = x - q.x, dy = y - q.y, d = hypot(dx, dy) || 1, f = Math.min(230, d * 4);
        c.hit(q, 0.45 * m, (dx / d) * f - (dy / d) * 40, (dy / d) * f + (dx / d) * 40, { stun: 0.25 });
      }
      c.shake(1.4 + e.t * 1.6);
      sfx.cue('j_bang_grind', 1, 0.9 + e.t * 0.2);
    },
    floor: (g, e) => {
      const hush = clamp((e.t - PULL) / 0.12, 0, 1);
      dusk(c, g, 0x04020a, 0.4 * clamp(e.t * 3, 0, 1) + 0.45 * hush);
      // under every block that has gone there is nothing but sky
      for (const b of blocks) {
        if (e.t < b.at) continue;
        const px = x + b.bx - S / 2, py = y + b.by - S / 2, k = clamp((e.t - b.at) * 12, 0, 1);
        g.rect(px, py, S, S, 0x05030d, k);
        if (b.s > 0.5) g.px(px + 2 + b.s * 8, py + 11 - b.s * 9, b.s > 0.8 ? 0xffffff : 0x9a7ae0, k);
      }
      g.glow(x, y, 90, VOID[2], 0.4 * (1 - hush));
      for (const b of blocks) {
        const u = (e.t - b.at) / 0.5;
        if (u <= 0 || u >= 1) continue;
        // it lifts, turns, and is gone into the middle
        const q = u * u, a = Math.atan2(b.by, b.bx) + q * 1.1, d = hypot(b.bx, b.by) * (1 - q), px = x + cos(a) * d, py = y + sin(a) * d - sin(Math.min(1, u * 2.4) * PI) * 6, z = S * (1 - 0.45 * q), t = u * (3 + b.s * 5);
        g.quad(px, py, t, -z / 2 - 1, -z / 2 - 1, z + 2, z + 2, INK);
        g.quad(px, py, t, -z / 2, -z / 2, z, z, mix(b.c, VOID[2], q));
        g.quad(px, py, t, -z / 2, -z / 2, z, 2, mix(0x8a7ab8, 0xffffff, q));
      }
    },
    over: (g, e) => {
      const r = core(e.t), hush = clamp((e.t - PULL) / HUSH, 0, 1);
      if (hush < 1) {
        // all of it, packed into one cube
        const z = hush > 0 ? r * (1 - ease.inQuad(hush)) : r + sin(e.t * 40) * clamp(e.t - 0.8, 0, 1), rot = e.t * e.t * 1.8;
        g.warp(x, y, 70, (d, o) => {
          const f = 1 - d / 70;
          o[0] = d + 9 * f * f * (1 - hush);
          o[1] = -0.5 * f * f * (1 - hush);
        });
        for (const [w, col] of [[4, VOID[2]], [2, 0xffffff], [0, VOID[0]]] as const) if (z + w > 0.5) g.quad(x, y, rot, -z - w, -z - w, (z + w) * 2, (z + w) * 2, col);
        if (z > 5) for (let i = -1; i <= 1; i++) {
          g.quad(x, y, rot, -z, i * z * 0.5 - 0.6, z * 2, 1.2, VOID[2], 0.8);
          g.quad(x, y, rot, i * z * 0.5 - 0.6, -z, 1.2, z * 2, VOID[2], 0.8);
        }
        g.glow(x, y, z * 3.6 + 8, VOID[2], 0.7);
        if (hush > 0.5) {
          const l = 90 * (hush - 0.5) * 2;
          g.poly([x - l, y, x, y - 1.4, x + l, y, x, y + 1.4], 0xffffff);
          g.disc(x, y, 2, 0xffffff);
        }
      }
    },
    end: () => dawn(c, x, y, R, blocks),
  });
  c.later(PULL, () => sfx.cue('j_bang_hush'));
};
/** and there is light: a square front runs out, everything is thrown after it, and new galaxies turn where it was */
function dawn(c: JobCtl, x: number, y: number, R: number, blocks: { bx: number; by: number; s: number; c: number }[]) {
  const fx = c.run.fx, D = 1.5, seed = rand(0, 99);
  sfx.cue('j_bang_big');
  sfx.duckMusic(0.7, 0.9);
  if (!c.puppet) {
    c.run.flash(0.75, 0xffffff);
    c.run.hitstop(0.12);
  }
  c.shake(15);
  fx.light(x, y, 300, VOID[3], 1, 0.6);
  c.area(x, y, R + 6, 8, 330, { stun: 1, crit: true });
  for (let i = 0; i < 46; i++) {
    const a = rand(0, TAU), v = rand(80, 330);
    fx.spawn(PK.Star, x, y, cos(a) * v, sin(a) * v, rand(0.5, 1.2), [0xffffff, VOID[3], VOID[2], GOLD][i % 4], { s: rand(1, 3) });
  }
  const gal = Array.from({ length: 5 }, (_, i) => ({ a: (i / 5) * TAU + seed, d: rand(48, 84), r: rand(13, 20), w: i % 2 ? 1 : -1, c: [GOLD, 0x9af6ff, 0xff9ad8, VOID[3], 0xc8a0ff][i] }));
  c.add(D, {
    floor: (g, e) => {
      const q = e.t / D, k = 1 - q;
      dusk(c, g, 0x080414, 0.6 * k);
      // the floor comes back a block at a time, still glowing
      for (const b of blocks) {
        const back = 0.25 + b.s * 0.75, px = x + b.bx - 6, py = y + b.by - 6;
        if (q < back) {
          g.rect(px, py, 12, 12, 0x05030d);
          if (b.s > 0.5) g.px(px + 2 + b.s * 8, py + 11 - b.s * 9, 0xffffff);
        } else if (q < back + 0.1) g.rect(px + 1, py + 1, 10, 10, VOID[2], (1 - (q - back) / 0.1) * 0.8);
      }
      for (const w of gal) {
        const z = ease.outCubic(clamp(e.t * 2.2, 0, 1)), gx = x + cos(w.a) * w.d * z, gy = y + sin(w.a) * w.d * z, f = Math.min(1, e.t * 5, k * 2.4);
        for (let i = 0; i < 64; i++) {
          const u = i / 64, b = (i % 2) * PI + u * 5.4 * w.w + e.t * 3 * w.w, d = w.r * u * z;
          g.px(gx + cos(b) * d, gy + sin(b) * d, u < 0.2 ? 0xffffff : mix(w.c, VOID[2], u * 0.7), f);
          if (u < 0.6) g.px(gx + cos(b) * d + 1, gy + sin(b) * d, w.c, f * 0.8);
        }
        g.disc(gx, gy, 2.4, 0xffffff, f);
        g.glow(gx, gy, w.r * 1.6, w.c, 0.4 * f);
      }
    },
    over: (g, e) => {
      const u = clamp(e.t / 0.55, 0, 1), s = 170 * ease.outCubic(u), amp = 12 * (1 - u);
      if (amp > 0.4) g.warp(x, y, 175, (d, o) => {
        const z = (d - s) / 12;
        o[0] = d - amp * Math.exp(-z * z);
      });
      if (u < 1) {
        // the front is square, like everything here
        for (const [o, w, col] of [[0, 12, VOID[2]], [3, 5, 0xffffff], [-16, 4, VOID[3]]] as const) {
          const h = s * 0.86 + o, th = w * (1 - u) + 0.6;
          if (h < 4) continue;
          for (let i = 0; i < 4; i++) g.quad(x, y, 0.5 + (i * PI) / 2, -h, -h, h * 2, th, col, (1 - u) * 0.95, 1, true);
        }
        const f = (1 - u) ** 2;
        for (let i = 0; i < 4; i++) g.quad(x, y, 0.5 + (i * PI) / 4, -34 * f - 6 * f, -34 * f, 80 * f, 68 * f, i % 2 ? 0xffffff : VOID[3], f);
        for (const [l, h] of [[210, 5], [5, 120]]) g.poly([x - l, y, x, y - h * (1 - u), x + l, y, x, y + h * (1 - u)], VOID[3], 1 - u, true);
      }
    },
  });
  for (let i = 0; i < 5; i++)
    c.later(0.3 + i * 0.14, () => {
      const w = gal[i], gx = x + cos(w.a) * w.d, gy = y + sin(w.a) * w.d;
      strike(c, gx, gy, 38, w.c, 0.34, 7);
      c.area(gx, gy, 32, 1.3, 90, { stun: 0.3 });
      c.shake(2.6);
      sfx.cue('j_sing_pop', 0.9, 1.2 - i * 0.06);
    });
}
/** the last star's trait: what dies becomes a point that drags the rest in */
export function collapse(c: JobCtl, x: number, y: number) {
  c.add(0.55, {
    upd: (_dt, e) => {
      if (Math.floor(e.t * 8) !== Math.floor((e.t - _dt) * 8)) for (const q of c.foes(x, y, 46)) {
        const d = hypot(x - q.x, y - q.y) || 1;
        c.hit(q, 0.12, ((x - q.x) / d) * 90, ((y - q.y) / d) * 90, { quiet: true, crit: false });
      }
    },
    over: (g, e) => {
      const q = e.t / 0.55, r = 7 * ease.outBack(clamp(q * 3, 0, 1)) * (q > 0.8 ? (1 - q) * 5 : 1);
      g.warp(x, y, 30, (d, o) => {
        const f = 1 - d / 30;
        o[0] = d + 6 * f * f;
        o[1] = -1.4 * f * f;
      });
      for (let i = 0; i < 3; i++) crescent(g, x, y, r + 5 + i * 3, e.t * (13 - i * 2) + i * 2.1, e.t * (13 - i * 2) + i * 2.1 + 1.8, 2.6, VOID[2], 0.9, VOID[3]);
      g.disc(x, y, r + 1.4, VOID[3]);
      g.hole(x, y, r);
      g.glow(x, y, 26, VOID[2], 0.5);
    },
    end: () => {
      strike(c, x, y, 40, VOID[2], 0.34, 8);
      c.run.fx.light(x, y, 70, VOID[2], 0.9, 0.25);
      c.area(x, y, 34, 1.8, 120, { stun: 0.3 });
      sfx.cue('j_sing_pop');
    },
  });
}

export const STAR: [[Cast, Cast], [Cast, Cast]] = [[zodiac, syzygy], [rend, bang]];
