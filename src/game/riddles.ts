// The neon maze's own dangers, each with a rule of its own: stand still while the light is red, gather the keys in time,
// hide behind a post, keep ahead of your own footsteps, stay out of the searchlights, find the way out of a maze.
// Like the dangers in zones.ts they have no body, and every screen judges its own cube against them.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { sfx } from '../engine/audio';
import { rnd } from './floor/common';
import { PK } from './fx';
import type { Run } from './run';
import type { Zone } from './zones';

export const SIGNAL = 12, KEYS = 13, TRAIL = 14, COVER = 15, MIRROR = 16, ECHO = 17, SEARCH = 18, MAZE = 19, RUNNER = 20, FENCE = 21, QUARTER = 22;

const RED = 0xff4a5e, GREEN = 0x6affa8, GOLD = 0xffd84a, PINK = 0xff6ad0, INK = 0x0a0a18;
/** how far from its middle a riddle still concerns a cube (in co-op the others may be elsewhere) */
const NEAR = 170;
/** the spark: its pace, how far past the corner its way is marked, and how far it really goes (out of sight) */
export const RUN_V = 165, RUN_ON = 130, RUN_OUT = 330;
const SHADE = 11, TICK = 60, LIGHT_R = 19;

/** seconds it stays after its warning is over */
export const staysFor = (z: Zone) => z.d + (z.k === COVER || z.k === MAZE ? 0.35 : z.k === MIRROR || z.k === QUARTER ? 0.2 : 0.05);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
const at = (z: Zone, n: number) => rnd(Math.round(z.x * 10), Math.round(z.y * 10), 900 + n);
const toSeg = (px: number, py: number, ax: number, ay: number, bx: number, by: number): [number, number, number] => {
  const dx = bx - ax, dy = by - ay, k = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), x = ax + dx * k, y = ay + dy * k;
  return [Math.hypot(px - x, py - y), x, y];
};

// ---------------- where things stand ----------------
export const keyAt = (z: Zone, i: number): [number, number] => {
  const a = z.a + (i * TAU) / z.n + (at(z, i) - 0.5) * 0.5, R = z.v * (0.86 + at(z, i + 9) * 0.28);
  return [Math.round(z.x + Math.cos(a) * R * 1.15), Math.round(z.y + Math.sin(a) * R * 0.88)];
};
const sourceOf = (z: Zone): [number, number] => [z.x + Math.cos(z.a) * z.v, z.y + Math.sin(z.a) * z.v];
/** posts to hide behind: all round the middle, but none right in front of the light */
const postAt = (z: Zone, i: number): [number, number] => {
  const a = z.a + 1.15 + ((i + 0.2 + at(z, i) * 0.6) / z.n) * (TAU - 2.3), R = 30 + at(z, i + 9) * 24;
  return [Math.round(z.x + Math.cos(a) * R * 1.2), Math.round(z.y + Math.sin(a) * R)];
};
/** is a spot in the shade of one of the posts */
export function shaded(z: Zone, x: number, y: number) {
  const [sx, sy] = sourceOf(z);
  for (let i = 0; i < z.n; i++) {
    const [px, py] = postAt(z, i), l = Math.hypot(px - sx, py - sy) || 1, ux = (px - sx) / l, uy = (py - sy) / l, f = (x - sx) * ux + (y - sy) * uy, s = Math.abs((x - sx) * uy - (y - sy) * ux);
    if (f > l && s < (SHADE * f) / l) return true;
  }
  return false;
}
/** the way of a beam from mirror to mirror; it crosses the marked spot first */
function wayOf(z: Zone) {
  const tx = z.x + Math.cos(z.a) * z.v, ty = z.y + Math.sin(z.a) * z.v, s = at(z, 1) > 0.5 ? 1 : -1, pts = [z.x, z.y];
  for (let i = 0; i < z.n; i++) {
    const a = z.a + i * (Math.PI - (0.62 + at(z, i + 2) * 0.4) * s), R = i === z.n - 1 ? 190 : 58 + at(z, i + 9) * 16;
    pts.push(tx + Math.cos(a) * R, ty + Math.sin(a) * R);
  }
  return pts;
}
/** a runner's light: straight on, then round one corner */
function runnerAt(z: Zone, t: number): [number, number] {
  const s = Math.max(0, t) * RUN_V, u = Math.min(s, z.v), w = Math.max(0, s - z.v) * z.n, c = Math.cos(z.a), q = Math.sin(z.a);
  return [z.x + u * c - w * q, z.y + u * q + w * c];
}

/** a maze of n by n rooms with one way between any two, open at one side; what mem holds: time to the way out, walls, the way */
function dig(z: Zone) {
  const n = z.n, N = n * n, link = new Uint8Array(N), D = [1, n, -1, -n], seen = new Uint8Array(N), from = new Int16Array(N).fill(-1);
  let q = 20;
  const can = (i: number, d: number) => (d === 0 ? i % n < n - 1 : d === 1 ? i < N - n : d === 2 ? i % n > 0 : i >= n);
  const mid = (N - 1) / 2, stack = [mid];
  seen[mid] = 1;
  while (stack.length) {
    const i = stack[stack.length - 1], ways = [0, 1, 2, 3].filter((d) => can(i, d) && !seen[i + D[d]]);
    if (!ways.length) { stack.pop(); continue; }
    const d = ways[Math.floor(at(z, q++) * ways.length)], j = i + D[d];
    link[i] |= 1 << d;
    link[j] |= 1 << ((d + 2) % 4);
    seen[j] = 1;
    from[j] = i;
    stack.push(j);
  }
  const far = (i: number) => { let k = 0; for (let j = i; from[j] >= 0; j = from[j]) k++; return k; };
  // out by a room at the rim that is neither next door nor at the end of a long walk
  let best = 0, bd = -1, score = 99;
  for (let i = 0; i < N; i++) for (let d = 0; d < 4; d++) if (!can(i, d)) { const s = Math.abs(far(i) - 4.4) + at(z, q++) * 0.9; if (s < score) { score = s; best = i; bd = d; } }
  link[best] |= 1 << bd;
  const segs: number[] = [], h = (n * z.v) / 2, X = (i: number) => (i % n) * z.v - h, Y = (i: number) => Math.floor(i / n) * z.v - h, v = z.v;
  for (let i = 0; i < N; i++) {
    const x = X(i), y = Y(i);
    if (!(link[i] & 1)) segs.push(x + v, y, x + v, y + v);
    if (!(link[i] & 2)) segs.push(x, y + v, x + v, y + v);
    if (i % n === 0 && !(link[i] & 4)) segs.push(x, y, x, y + v);
    if (i < n && !(link[i] & 8)) segs.push(x, y, x + v, y);
  }
  const path: number[] = [];
  for (let j = best; j >= 0; j = from[j]) path.unshift(X(j) + v / 2, Y(j) + v / 2);
  path.push(X(best) + v / 2 + [v, 0, -v, 0][bd], Y(best) + v / 2 + [0, v, 0, -v][bd]);
  return [segs.length, ...segs, ...path];
}

// ---------------- a step ----------------
export function stepRiddle(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  switch (z.k) {
    case SIGNAL: {
      if (first) {
        z.mem = [0];
        sfx.cue('rd_go');
      }
      for (const q of [0.62, 0.31]) if (was < -q && t >= -q) sfx.cue('rd_go', 0.8, 1.2);
      if (on) sfx.cue('rd_stop');
      if (t < 0.12 || t > z.d || !can || z.hit) return;
      if (Math.hypot(p.vx, p.vy) < 30 || p.inv > 0) return;
      z.hit = true;
      run.hurtPlayer(z.dmg, Math.atan2(p.vy, p.vx));
      return;
    }
    case KEYS: {
      if (first) z.mem = [Math.hypot(p.x - z.x, p.y - z.y) > NEAR ? -1 : 0];
      const m = z.mem!;
      if (m[0] < 0 || t < 0 || !can) return;
      for (let i = 0; i < z.n; i++) {
        const [x, y] = keyAt(z, i);
        if (m[0] & (1 << i) || Math.hypot(p.x - x, p.y - y) > 13) continue;
        m[0] |= 1 << i;
        let got = 0;
        for (let j = 0; j < z.n; j++) got += (m[0] >> j) & 1;
        fx.ring(x, y, 3, 20, 0.25, GOLD, 2);
        fx.sparks(x, y, 0, Math.PI, 8, 120, GOLD, 0xffffff, 0.3);
        sfx.cue('rd_key', 1, 0.9 + got * 0.12);
        if (got < z.n) continue;
        fx.pop(p.x, p.y - 16, '해제', '#8affc0', 1.4, true);
        fx.ring(p.x, p.y, 6, 60, 0.35, GREEN, 3);
        sfx.cue('rd_open');
        return over(z);
      }
      if (t < z.d) return;
      run.flash(0.25, 0xff5060);
      run.shake(7, true);
      sfx.cue('slam_lock');
      fx.ring(p.x, p.y, 40, 6, 0.25, RED, 3);
      run.hurtPlayer(z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      return over(z);
    }
    case TRAIL: {
      const L = Math.min(z.n, t * z.v), c = Math.cos(z.a), s = Math.sin(z.a);
      if (Math.random() < 0.5) { const u = Math.random() * L; fx.spawn(PK.Spark, z.x + c * u, z.y + s * u, 0, -12, 0.3, z.c, { s: 1 }); }
      if (!can || z.cd > 0 || L < 12 || t > z.d - 0.12) return;
      const [d, x, y] = toSeg(p.x, p.y, z.x, z.y, z.x + c * (L - 10), z.y + s * (L - 10));
      if (d < 7) { z.cd = 0.6; run.hazard(z.dmg, Math.atan2(y - p.y, x - p.x)); }
      return;
    }
    case COVER: {
      if (first) z.mem = [0];
      if (!on) return;
      const [sx, sy] = sourceOf(z);
      run.flash(0.5, 0xf4ffd0);
      run.shake(8, true);
      sfx.cue('rd_flash');
      fx.light(sx, sy, 260, 0xf0ffb0, 1.6, 0.4);
      for (let i = 0; i < z.n; i++) { const [x, y] = postAt(z, i); fx.sparks(x, y, Math.atan2(sy - y, sx - x), 1, 7, 150, 0xf0ffb0, 0xffffff, 0.3); }
      if (!can || Math.hypot(p.x - z.x, p.y - z.y) > NEAR) return;
      if (shaded(z, p.x, p.y)) fx.pop(p.x, p.y - 14, '엄폐', '#8affc0', 1.1);
      else run.hazard(z.dmg, Math.atan2(sy - p.y, sx - p.x));
      return;
    }
    case MIRROR: {
      const w = (z.mem ??= wayOf(z));
      if (on) {
        sfx.cue('rd_beam');
        run.shake(3.5, true);
        for (let i = 2; i < w.length - 2; i += 2) { fx.flare(w[i], w[i + 1], 8, 0xffffff, 0.12); fx.sparks(w[i], w[i + 1], 0, Math.PI, 5, 130, z.c, 0xffffff, 0.25); }
      }
      if (t < 0 || t > z.d || !can || z.hit) return;
      for (let i = 0; i < w.length - 2; i += 2) {
        const [d, x, y] = toSeg(p.x, p.y, w[i], w[i + 1], w[i + 2], w[i + 3]);
        if (d > 7) continue;
        z.hit = true;
        run.hazard(z.dmg, d > 1 ? Math.atan2(y - p.y, x - p.x) : Math.atan2(w[i + 1] - p.y, w[i] - p.x));
        return;
      }
      return;
    }
    case ECHO: {
      const m = (z.mem ??= []), now = Math.max(0, Math.floor(z.t * TICK));
      while (m.length <= now * 2) m.push(p.x, p.y);
      for (let i = 0; i < z.n; i++) if (was < z.v * (i + 1) && t >= z.v * (i + 1)) sfx.cue('rd_wake', 0.8, 1 + i * 0.12);
      if (!can || z.cd > 0 || t > z.d) return;
      for (let i = 0; i < z.n; i++) {
        const q = echoAt(z, i);
        if (!q || Math.hypot(q[0] - p.x, q[1] - p.y) > 10) continue;
        z.cd = 0.9;
        fx.shards(q[0], q[1], 8, z.c, 0xffffff, 1);
        run.hazard(z.dmg, Math.atan2(q[1] - p.y, q[0] - p.x));
        return;
      }
      return;
    }
    case SEARCH: {
      // each light walks the lanes after the cube on this screen: along one axis, and it may turn only at a corner
      const m = (z.mem ??= Array.from({ length: z.n }, (_, i) => { const a = z.a + (i * TAU) / z.n; return [p.x + Math.cos(a) * 128, p.y + Math.sin(a) * 96, 0, 0]; }).flat().concat(0));
      if (first) sfx.cue('rd_dark');
      if (t < 0 || t > z.d) return;
      let lit = false;
      for (let i = 0; i < z.n; i++) {
        const o = i * 4;
        if (m[o + 3] <= 0) {
          const lead = i % 2 ? 0.55 : 0, dx = p.x + p.vx * lead - m[o], dy = p.y + p.vy * lead - m[o + 1], wide = Math.abs(dx) > Math.abs(dy), other = Math.random() < 0.24;
          m[o + 2] = wide !== other ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
          m[o + 3] = 22 + Math.floor(Math.random() * 3) * 11;
        }
        const s = z.v * dt;
        m[o + 3] -= s;
        m[o] += [s, 0, -s, 0][m[o + 2]];
        m[o + 1] += [0, s, 0, -s][m[o + 2]];
        if (Math.hypot(m[o] - p.x, m[o + 1] - p.y) < LIGHT_R) lit = true;
      }
      const g = z.n * 4;
      if (!can) return;
      if (lit && !m[g]) sfx.cue('rd_spot');
      m[g] = clamp(m[g] + (lit ? dt / 0.44 : -dt / 0.5), 0, 1);
      if (m[g] < 1) return;
      m[g] = 0;
      fx.light(p.x, p.y, 70, 0xffe080, 1.2, 0.2);
      for (let q = 0; q < 6; q++) fx.spawn(PK.Spark, p.x, p.y - q * 14, 0, 60, 0.16, 0xffe9a0, { s: 3 });
      sfx.cue('rd_beam', 0.8, 1.3);
      run.hazard(z.dmg, p.sword.aim);
      return;
    }
    case MAZE: {
      const m = (z.mem ??= dig(z)), h = (z.n * z.v) / 2, inside = Math.max(Math.abs(p.x - z.x), Math.abs(p.y - z.y)) < h;
      if (first) sfx.cue('rd_maze');
      if (on) { sfx.cue('slam_laby', 0.7, 1.2); run.shake(4, true); z.a = inside ? 1 : 0; }
      if (t < 0 || !can || t > z.d + 0.05) return;
      if (t < z.d) {
        if (z.a === 1 && Math.max(Math.abs(p.x - z.x), Math.abs(p.y - z.y)) > h + 7) {
          z.a = 2;
          fx.pop(p.x, p.y - 16, '탈출', '#8affc0', 1.4, true);
          fx.ring(p.x, p.y, 6, 50, 0.3, GREEN, 3);
          sfx.cue('rd_open');
        }
        // out already: the walls sink soon after
        if (z.a !== 1) z.d = Math.min(z.d, t + 0.5);
        if (z.cd > 0) return;
        for (let i = 1; i <= m[0]; i += 4) {
          const [d, x, y] = toSeg(p.x - z.x, p.y - z.y, m[i], m[i + 1], m[i + 2], m[i + 3]);
          if (d > 5.5) continue;
          z.cd = 0.7;
          run.hazard(z.dmg * 0.4, Math.atan2(y + z.y - p.y, x + z.x - p.x));
          return;
        }
        return;
      }
      if (was >= z.d || z.a !== 1) return;
      run.flash(0.35, 0xff70c0);
      run.shake(9, true);
      sfx.cue('slam_laby');
      for (let i = 0; i < 26; i++) fx.shards(z.x + (Math.random() * 2 - 1) * h, z.y + (Math.random() * 2 - 1) * h, 1, PINK, 0xffffff, 1.4);
      if (inside) run.hazard(z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      return;
    }
    case RUNNER: {
      if (on) sfx.cue('foe_lamp');
      if (t < 0 || !can || z.hit) return;
      const [x, y] = runnerAt(z, t);
      if (Math.random() < 0.8) fx.spawn(PK.Spark, x, y, 0, 0, 0.26, z.c, { s: 2 });
      if (Math.hypot(x - p.x, y - p.y) > 10) return;
      z.hit = true;
      if (run.hazard(z.dmg, Math.atan2(y - p.y, x - p.x)) === 'parry') fx.sparks(x, y, 0, Math.PI, 8, 160, z.c, 0xffffff, 0.3);
      return over(z);
    }
    case FENCE: {
      if (on) sfx.cue('foe_post');
      if (t < 0 || t > z.d || !can || z.cd > 0) return;
      const [d, x, y] = toSeg(p.x, p.y, z.x, z.y, z.x + Math.cos(z.a) * z.v, z.y + Math.sin(z.a) * z.v);
      if (d > 6) return;
      z.cd = 0.8;
      run.hazard(z.dmg, d > 1 ? Math.atan2(y - p.y, x - p.x) : z.a);
      return;
    }
    case QUARTER: {
      if (!on) return;
      sfx.cue('foe_vault', 1, z.n ? 1.12 : 1);
      run.shake(2.5, true);
      const dx = p.x - z.x, dy = p.y - z.y;
      if (can && Math.max(Math.abs(dx), Math.abs(dy)) < z.v + 2 && dx * dy > 0 === (z.n === 0)) run.hazard(z.dmg, Math.atan2(-dy, -dx));
    }
  }
}

const echoAt = (z: Zone, i: number): [number, number] | null => {
  const m = z.mem!, q = Math.floor((z.t - z.v * (i + 1)) * TICK) * 2;
  return q < 0 || q + 1 >= m.length ? null : [m[q], m[q + 1]];
};

// ---------------- pictures ----------------
const box = (g: Gfx, x: number, y: number, h: number, c: number, a = 1, w = 1) => {
  const X = Math.round(x), Y = Math.round(y), H = Math.round(h);
  g.rect(X - H, Y - H, H * 2 + 1, w, c, a);
  g.rect(X - H, Y + H - w + 1, H * 2 + 1, w, c, a);
  g.rect(X - H, Y - H, w, H * 2 + 1, c, a);
  g.rect(X + H - w + 1, Y - H, w, H * 2 + 1, c, a);
};
const dashed = (g: Gfx, x0: number, y0: number, x1: number, y1: number, c: number, a: number, run: number, k = 1) => {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / (L || 1), uy = (y1 - y0) / (L || 1);
  for (let s = -(((-run % 10) + 10) % 10); s < L * k; s += 10) {
    const a0 = Math.max(0, s), a1 = Math.min(L * k, s + 6);
    if (a1 > a0) g.line(x0 + ux * a0, y0 + uy * a0, x0 + ux * a1, y0 + uy * a1, c, a);
  }
};
/** a key lying flat: a square ring, a stem, two teeth */
function drawKey(g: Gfx, x: number, y: number, c: number, white: boolean) {
  const X = Math.round(x), Y = Math.round(y), q = (dx: number, dy: number, w: number, h: number, k: number) => g.rect(X + dx, Y + dy, w, h, k), f = white ? 0xffffff : c;
  q(-9, -5, 9, 10, INK); q(-1, -2, 11, 4, INK); q(3, 0, 7, 6, INK);
  q(-8, -4, 7, 8, f); q(-6, -2, 3, 4, INK); q(-1, -1, 10, 2, f); q(4, 1, 2, 4, f); q(7, 1, 2, 3, f);
  q(-8, -4, 7, 1, 0xffffff);
}

/** `top`: the parts that stand above the bodies; px, py: where this screen's cube is */
export function drawRiddle(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0;
  switch (z.k) {
    case SIGNAL: {
      if (!top || t > z.d) return;
      const red = t >= 0, c = red ? RED : t > -0.31 ? GOLD : GREEN, X = Math.round(px), Y = Math.round(py) - 24, l = -Math.round(g.ox), u = -Math.round(g.oy);
      // the edge of the whole picture takes the colour of the light
      const w = red ? 3 : 1, a = red ? 0.9 : 0.55;
      g.rect(l, u, g.w, w, c, a); g.rect(l, u + g.h - w, g.w, w, c, a); g.rect(l, u, w, g.h, c, a); g.rect(l + g.w - w, u, w, g.h, c, a);
      g.rect(X - 12, Y - 4, 25, 9, INK);
      for (let i = 0; i < 3; i++) {
        const lit = red || t < -0.31 * (2 - i) + 0.0001 === false;
        g.rect(X - 10 + i * 7, Y - 2, 5, 5, red ? (blink ? 0xffffff : RED) : lit ? c : 0x2a2c48);
      }
      if (red) {
        const q = 11 + Math.max(0, 1 - t * 6) * 8;
        box(g, px, py, q, INK, 0.8, 3);
        box(g, px, py, q, blink ? 0xffffff : RED, 1, 1);
        g.rect(X - 12, Y + 9, Math.round(25 * clamp(1 - t / z.d, 0, 1)), 1, RED);
      }
      return;
    }
    case KEYS: {
      if (!z.mem || z.mem[0] < 0) return;
      const left = clamp(1 - Math.max(0, t) / z.d, 0, 1);
      if (!top) {
        let bx = 0, by = 0, bd = 999;
        for (let i = 0; i < z.n; i++) {
          if (z.mem[0] & (1 << i)) continue;
          const [x, y] = keyAt(z, i), d = Math.hypot(x - px, y - py);
          g.glow(x, y, 26, GOLD, 0.3 * k);
          box(g, x, y, 13 + Math.sin(clock * 5 + i) * 1.5, GOLD, 0.7 * k);
          if (d < bd) { bd = d; bx = x; by = y; }
        }
        if (bd > 20 && t > 0) dashed(g, px, py, bx, by, GOLD, 0.45, clock * 30);
        return;
      }
      for (let i = 0; i < z.n; i++) {
        if (z.mem[0] & (1 << i)) continue;
        const [x, y] = keyAt(z, i);
        drawKey(g, x, y - (1 - ease.outCubic(k)) * 40 + Math.sin(clock * 4 + i * 2) * 1.5, GOLD, left < 0.3 && blink);
      }
      if (t < 0) return;
      // the lock closing round the cube is the clock
      const c = left < 0.35 ? (blink ? 0xffffff : RED) : GOLD;
      box(g, px, py, 10 + left * 22, INK, 0.7, 3);
      box(g, px, py, 10 + left * 22, c, 1);
      for (let i = 0; i < z.n; i++) g.rect(Math.round(px) - z.n * 3 + i * 6, Math.round(py) - 20, 4, 4, z.mem[0] & (1 << i) ? GREEN : 0x3a3a58);
      return;
    }
    case TRAIL: {
      if (top) return;
      const L = clamp(t * z.v, 0, z.n), c = Math.cos(z.a), s = Math.sin(z.a), f = clamp((z.d - t) / 0.3, 0, 1);
      if (L < z.n) dashed(g, z.x + c * L, z.y + s * L, z.x + c * z.n, z.y + s * z.n, RED, 0.8, clock * 60);
      if (t < 0) return g.beam(z.x, z.y, z.x + c * z.n, z.y + s * z.n, 34, RED, 0.26);
      g.beam(z.x, z.y, z.x + c * L, z.y + s * L, 7, mix(z.c, 0x000000, 0.55), 0.8 * f);
      g.beam(z.x, z.y, z.x + c * L, z.y + s * L, 5, z.c, f);
      g.beam(z.x, z.y, z.x + c * L, z.y + s * L, 1.5, 0xffffff, f);
      g.glowLine(z.x, z.y, z.x + c * L, z.y + s * L, 13, z.c, 0.4 * f);
      return;
    }
    case COVER: {
      const [sx, sy] = sourceOf(z);
      if (!top) {
        const f = t < 0 ? 1 : clamp(1 - t / 0.35, 0, 1);
        for (let i = 0; i < z.n; i++) {
          const [x, y] = postAt(z, i), l = Math.hypot(x - sx, y - sy) || 1, ux = (x - sx) / l, uy = (y - sy) / l, L = l + 74, w0 = SHADE, w1 = (SHADE * L) / l;
          const q = [x - uy * w0, y + ux * w0, x + uy * w0, y - ux * w0, sx + ux * L + uy * w1, sy + uy * L - ux * w1, sx + ux * L - uy * w1, sy + uy * L + ux * w1];
          const v = Math.min(1, k * 2.5) * f;
          g.poly(q, 0x04140e, 0.7 * v, true);
          g.poly(q, GREEN, (0.2 + 0.06 * Math.sin(clock * 8)) * v, true);
          g.line(q[0], q[1], q[6], q[7], GREEN, v);
          g.line(q[2], q[3], q[4], q[5], GREEN, v);
        }
        if (t < 0) {
          // light gathers where the flash will come from
          for (let i = 0; i < 12; i++) {
            const a = (i * TAU) / 12 + 0.26, r0 = 30 + ((clock * 90 + i * 17) % 40);
            g.line(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0, sx + Math.cos(a) * (r0 + 6 + k * 10), sy + Math.sin(a) * (r0 + 6 + k * 10), k > 0.7 && blink ? 0xffffff : 0xe8ff9a, 0.75);
          }
          g.glow(sx, sy, 60 + k * 110, 0xe8ff8a, 0.3 + k * 0.7);
        }
        return;
      }
      for (let i = 0; i < z.n; i++) {
        const [x, y] = postAt(z, i), up = Math.round((1 - ease.outCubic(clamp(z.t / 0.25, 0, 1))) * 14);
        if (t > 0.2) continue;
        g.rect(x - 7, y - 7 + up, 15, 15, INK);
        g.rect(x - 6, y - 6 + up, 13, 13, 0x9aa4d8);
        g.rect(x - 4, y - 4 + up, 9, 9, 0x4a5288);
        g.rect(x - 1, y - 1 + up, 3, 3, GREEN);
      }
      return;
    }
    case MIRROR: {
      const w = z.mem;
      if (!w) return;
      let total = 0;
      for (let i = 0; i < w.length - 2; i += 2) total += Math.hypot(w[i + 2] - w[i], w[i + 3] - w[i + 1]);
      if (!top) {
        let left = total * clamp(k * 1.7, 0, 1);
        for (let i = 0; i < w.length - 2 && left > 0; i += 2) {
          const L = Math.hypot(w[i + 2] - w[i], w[i + 3] - w[i + 1]), f = Math.min(1, left / L), x1 = w[i] + (w[i + 2] - w[i]) * f, y1 = w[i + 1] + (w[i + 3] - w[i + 1]) * f;
          left -= L;
          if (t < 0) {
            g.beam(w[i], w[i + 1], x1, y1, 9, RED, 0.16 + k * 0.12);
            g.line(w[i], w[i + 1], x1, y1, k > 0.75 && blink ? 0xffffff : RED, 0.9);
          } else {
            const q = clamp(1 - t / (z.d + 0.2), 0, 1);
            g.beam(w[i], w[i + 1], x1, y1, 9 * q, z.c, 0.85);
            g.beam(w[i], w[i + 1], x1, y1, 4 * q, 0xffffff);
            g.glowLine(w[i], w[i + 1], x1, y1, 22, z.c, 0.8 * q);
          }
        }
        return;
      }
      for (let i = 2; i < w.length - 2; i += 2) {
        const a = Math.atan2(w[i - 1] - w[i + 1], w[i - 2] - w[i]), b = Math.atan2(w[i + 3] - w[i + 1], w[i + 2] - w[i]);
        const n = Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b)), s = ease.outCubic(clamp(z.t / 0.2, 0, 1));
        g.quad(w[i], w[i + 1], n, -4, -10 * s, 5, 20 * s, INK);
        g.quad(w[i], w[i + 1], n, -3, -9 * s, 3, 18 * s, 0x8ad8ff);
        g.quad(w[i], w[i + 1], n, -1, -9 * s, 1, 18 * s, 0xffffff);
      }
      return;
    }
    case ECHO: {
      if (!z.mem || t > z.d) return;
      const m = z.mem, f = clamp((z.d - t) / 0.4, 0, 1);
      if (!top) {
        // the footsteps still to be walked
        const from = Math.max(0, Math.floor((z.t - z.v * z.n) * TICK) * 2);
        for (let q = from; q + 1 < m.length; q += 16) g.rect(Math.round(m[q]) - 1, Math.round(m[q + 1]) - 1, 2, 2, z.c, 0.6 * f);
        return;
      }
      for (let i = 0; i < z.n; i++) {
        const q = echoAt(z, i), wait = clamp(z.t / (z.v * (i + 1)), 0, 1), [x, y] = q ?? [m[0], m[1]];
        if (!q && i) continue;
        const h = q ? 6 : 6 + (1 - wait) * 12, c = q ? z.c : mix(z.c, 0x000000, 0.3);
        if (q) {
          g.rect(Math.round(x) - 7, Math.round(y) - 7, 15, 15, INK, 0.8 * f);
          g.rect(Math.round(x) - 5, Math.round(y) - 5, 11, 11, mix(z.c, 0x000000, 0.62), f);
          g.rect(Math.round(x) - 2, Math.round(y) - 2, 5, 5, mix(z.c, 0x000000, blink ? 0.2 : 0.45), f);
          g.glow(x, y, 22, z.c, 0.35 * f);
        }
        box(g, x, y, h, q ? 0xffffff : c, f);
        if (q) box(g, x, y, 5, z.c, f);
      }
      return;
    }
    case SEARCH: {
      if (!z.mem) return;
      const f = Math.min(k, clamp((z.d - t) / 0.4, 0, 1)), m = z.mem;
      if (!top) {
        g.rectBlend(-g.ox, -g.oy, g.w, g.h, 0x030310, 0.56 * f);
        for (let i = 0; i < z.n; i++) {
          const x = m[i * 4], y = m[i * 4 + 1];
          g.disc(x, y, LIGHT_R, 0xffe9a0, (0.26 + 0.05 * Math.sin(clock * 9 + i)) * f, true);
          g.ring(x, y, LIGHT_R, 1.5, 0xfff2c0, 0.95 * f);
          g.glow(x, y, 44, 0xffd060, 0.42 * f);
          // the way it is going
          const c = [1, 0, -1, 0][m[i * 4 + 2]], s = [0, 1, 0, -1][m[i * 4 + 2]];
          for (let q = 0; q < 2; q++) g.line(x + c * (24 + q * 5) - s * 4, y + s * (24 + q * 5) + c * 4, x + c * (28 + q * 5), y + s * (28 + q * 5), 0xffe080, f), g.line(x + c * (24 + q * 5) + s * 4, y + s * (24 + q * 5) - c * 4, x + c * (28 + q * 5), y + s * (28 + q * 5), 0xffe080, f);
        }
        return;
      }
      const v = m[z.n * 4];
      if (v > 0) {
        g.rect(Math.round(px) - 10, Math.round(py) - 21, 21, 5, INK);
        g.rect(Math.round(px) - 9, Math.round(py) - 20, Math.round(19 * v), 3, blink ? 0xffffff : RED);
      }
      return;
    }
    case MAZE: {
      const m = z.mem;
      if (!m) return;
      const n = m[0], h = (z.n * z.v) / 2, f = t > z.d ? clamp(1 - (t - z.d) / 0.35, 0, 1) : 1, left = clamp(1 - Math.max(0, t) / z.d, 0, 1), up = ease.outCubic(k);
      if (top) return;
      g.rectBlend(z.x - h, z.y - h, h * 2, h * 2, 0x05040f, 0.62 * up * f);
      if (t >= 0 && t < z.d) {
        // the floor heats up from the rim inwards
        const s = h * left, hot = left < 0.35 && blink ? 0.3 : 0.17;
        g.rectBlend(z.x - h, z.y - h, h * 2, h - s, RED, hot); g.rectBlend(z.x - h, z.y + s, h * 2, h - s, RED, hot);
        g.rectBlend(z.x - h, z.y - s, h - s, s * 2, RED, hot); g.rectBlend(z.x + s, z.y - s, h - s, s * 2, RED, hot);
      }
      // the way out shows for a moment, the gate stays lit
      const show = clamp(1.5 - Math.max(0, t) * 1.1, 0, 1) * up * f, P = n + 1;
      for (let i = P; i + 3 < m.length; i += 2) dashed(g, z.x + m[i], z.y + m[i + 1], z.x + m[i + 2], z.y + m[i + 3], GREEN, show, clock * 40);
      const ex = z.x + (m[m.length - 4] + m[m.length - 2]) / 2, ey = z.y + (m[m.length - 3] + m[m.length - 1]) / 2, side = Math.abs(m[m.length - 4] - m[m.length - 2]) > 1;
      g.glow(ex, ey, 34, GREEN, 0.7 * f);
      for (const s of [-1, 1]) g.rect(Math.round(ex) + (side ? -3 : s * (z.v / 2 - 4) - 1), Math.round(ey) + (side ? s * (z.v / 2 - 4) - 1 : -3), side ? 7 : 3, side ? 3 : 7, blink ? 0xffffff : GREEN, f);
      for (let i = 1; i <= n; i += 4) {
        const mx = (m[i] + m[i + 2]) / 2, my = (m[i + 1] + m[i + 3]) / 2, x0 = z.x + mx + (m[i] - mx) * up, y0 = z.y + my + (m[i + 1] - my) * up, x1 = z.x + mx + (m[i + 2] - mx) * up, y1 = z.y + my + (m[i + 3] - my) * up;
        g.beam(x0, y0, x1, y1, 7, INK, 0.9 * f);
        g.beam(x0, y0, x1, y1, 5, t < 0 ? mix(z.c, 0x000000, 0.5) : z.c, f);
        if (t >= 0) g.beam(x0, y0, x1, y1, 1.5, 0xffffff, f);
      }
      return;
    }
    case RUNNER: {
      const [x, y] = runnerAt(z, t), [ax, ay] = runnerAt(z, z.v / RUN_V), [bx, by] = runnerAt(z, 9), L = Math.hypot(bx - ax, by - ay) || 1, ex = ax + ((bx - ax) / L) * RUN_ON, ey = ay + ((by - ay) / L) * RUN_ON;
      if (!top) {
        const a = t < 0 ? 0.35 + k * 0.5 : 0.35 * clamp(1.4 - t / (z.d * 0.6), 0, 1);
        dashed(g, z.x, z.y, ax, ay, RED, a, clock * 50, t < 0 ? clamp(k * 2, 0, 1) : 1);
        dashed(g, ax, ay, ex, ey, RED, a, clock * 50, t < 0 ? clamp(k * 2 - 1, 0, 1) : 1);
        if (t >= 0 || k > 0.9) dashed(g, ex, ey, ax + ((bx - ax) / L) * RUN_OUT, ay + ((by - ay) / L) * RUN_OUT, RED, a * 0.4, clock * 50, 1);
        return;
      }
      if (t < 0) return;
      for (let i = 1; i < 6; i++) { const [u, v] = runnerAt(z, t - i * 0.02); if (t > i * 0.02) g.rectBlend(u - 2, v - 2, 5, 5, z.c, 0.5 - i * 0.08); }
      g.rect(Math.round(x) - 5, Math.round(y) - 5, 11, 11, INK);
      g.rect(Math.round(x) - 4, Math.round(y) - 4, 9, 9, z.c);
      g.rect(Math.round(x) - 2, Math.round(y) - 2, 5, 5, 0xffffff);
      g.glow(x, y, 24, z.c, 0.6);
      return;
    }
    case FENCE: {
      const x1 = z.x + Math.cos(z.a) * z.v, y1 = z.y + Math.sin(z.a) * z.v;
      if (top) {
        // its twin, flung across
        const f = ease.outCubic(clamp(z.t / (z.w * 0.6), 0, 1)), x = Math.round(z.x + (x1 - z.x) * f), y = Math.round(z.y + (y1 - z.y) * f - Math.sin(f * Math.PI) * 16);
        g.rect(x - 4, y - 7, 9, 14, INK);
        g.rect(x - 3, y - 6, 7, 12, z.c);
        g.rect(x - 1, y - 4, 3, 8, t > 0 ? 0xffffff : 0x4a3a78);
        return;
      }
      if (t < 0) return dashed(g, z.x, z.y, x1, y1, k > 0.7 && blink ? 0xffffff : RED, 0.4 + k * 0.5, clock * 40);
      const f = clamp((z.d - t) / 0.2, 0, 1);
      for (const o of [-3, 0, 3]) g.beam(z.x, z.y + o, x1, y1 + o, o ? 1 : 2, o ? z.c : 0xffffff, f * (blink || !o ? 1 : 0.6));
      g.glowLine(z.x, z.y, x1, y1, 12, z.c, 0.5 * f);
      return;
    }
    case QUARTER: {
      if (top) return;
      for (const s of [-1, 1]) {
        const w = Math.round(z.v), x = Math.round(z.x) + (s < 0 ? -w : 0), y = Math.round(z.y) + (s * (z.n ? -1 : 1) < 0 ? -w : 0);
        // the pair whose turn has not come yet only has its corners marked
        if (t < -0.52 && z.w > 1.1) for (const [u, v] of [[0, 0], [w - 7, 0], [0, w - 1], [w - 7, w - 1]]) { g.rect(x + u, y + v, 7, 1, RED, 0.5); g.rect(x + (u ? w - 1 : 0), y + (v ? w - 7 : 0), 1, 7, RED, 0.5); }
        else if (t < 0) {
          const f = clamp(1 + t / (z.w > 1.1 ? 0.52 : z.w), 0, 1), q = Math.round(w * f);
          g.rectBlend(x, y, w, w, RED, 0.12 + f * 0.2);
          g.rectBlend(s < 0 ? x + w - q : x, y < z.y - 1 ? y + w - q : y, q, q, RED, 0.16);
          box(g, x + w / 2, y + w / 2, w / 2 - 1, k > 0.7 && blink ? 0xffffff : RED, 0.9);
        } else g.rectBlend(x, y, w, w, t < 0.08 ? 0xffffff : z.c, 0.8 * clamp(1 - t / 0.35, 0, 1));
      }
    }
  }
}
