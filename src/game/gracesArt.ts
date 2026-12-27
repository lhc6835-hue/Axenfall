// How the games of graces.ts look: marble, gilt, cloud and light in flat shapes. Red is where it hurts, green where to be.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import {
  ANSWER, BALANCE, BLOCK, BURN_AT, CH, CLOUDS, CM, CN, COILS, CUT_LEAD, CUT_T, CW, DART, DISC, EXACT, FLOAT, GAP, GOLD, GRAZE, GREEN, HARP, LANCE, LANES, LIGHT, LONG, MARK, MEETING, NEAR, ORBIT, PILLARS, PLACE, PUFF, RAY,
  RAY_LEAD, RED, REEL, RETORT, ROSE, SCAR, SHADE, SKY, SPEAR, SPEAR_LEAD, STRIKE, STRUNG, THREAD, WALL_IN, WALL_OUT, at, backs, carried, cloudAt, cloudLeft, cutAt, discAt, gateAt, gates, openLane, poolAt, quillAt, quills,
  rounds, shadeWay, skyAt,
} from './graces';
import type { Zone } from './zones';

const INK = 0x0e1230, Q = Math.PI / 2, R = Math.round;

/** a bar that runs out */
export function bar(g: Gfx, x: number, y: number, w: number, f: number, c: number) {
  g.rect(R(x - w / 2) - 1, R(y) - 1, w + 2, 5, INK);
  g.rect(R(x - w / 2), R(y), R(w * clamp(f, 0, 1)), 3, c);
}
/** four corner marks round a place to be */
export function corners(g: Gfx, x: number, y: number, h: number, c: number, a = 1) {
  for (const u of [-1, 1]) for (const v of [-1, 1]) {
    g.rect(R(x + u * h) - (u > 0 ? 6 : 0), R(y + v * h) - (v > 0 ? 2 : 0), 6, 2, c, a);
    g.rect(R(x + u * h) - (u > 0 ? 2 : 0), R(y + v * h) - (v > 0 ? 6 : 0), 2, 6, c, a);
  }
}
/** a flat feather: vane, notch and quill */
export function feather(g: Gfx, x: number, y: number, a: number, s: number, c: number, line = INK, k = 1) {
  const u = Math.cos(a), v = Math.sin(a), P = (f: number, o: number) => [x + (u * f - v * o) * s, y + (v * f + u * o) * s];
  g.poly([...P(-10, 0), ...P(-5, -5), ...P(4, -4.6), ...P(10.5, 0), ...P(4, 4.6), ...P(-5, 5)], line, k);
  g.poly([...P(-8, 0), ...P(-4, -3.4), ...P(4, -3), ...P(8.5, 0)], c, k);
  g.poly([...P(-8, 0), ...P(8.5, 0), ...P(4, 3), ...P(-4, 3.4)], mix(c, 0x5a78d0, 0.4), k);
  g.beam(...(P(-12, 0) as [number, number]), ...(P(6, 0) as [number, number]), 1, GOLD, k);
}
/** a cloud: a flat bank of three lobes, lit from above */
function cloud(g: Gfx, x: number, y: number, f: number, seed: number, shaky: number, clock: number) {
  if (f <= 0) return;
  const s = 0.55 + 0.45 * f, X = x + (shaky ? Math.sin(clock * 60 + seed) * shaky : 0), w = PUFF * s, d = (seed % 3) - 1;
  for (const p of [0, 1, 2]) {
    const c = p === 0 ? 0x1c2a62 : p === 1 ? (shaky ? 0xa85a78 : 0x5464a8) : shaky ? 0xe098a0 : 0x8c9cd8, o = p === 0 ? 1.6 : p === 1 ? 0 : -1.6, up = p === 2 ? -2 : p === 0 ? 1 : 0;
    g.ellipse(X, y + 2 + up, w + o, (w * 0.56 + o), c);
    g.disc(X - w * 0.45, y - 1 + up + d, w * 0.46 + o, c);
    g.disc(X + w * 0.36, y - 3 + up - d, w * 0.54 + o, c);
  }
}
/** a pair of open shears about to close on (x, y) */
function shears(g: Gfx, x: number, y: number, a: number, open: number, c: number, k: number) {
  for (const s of [-1, 1]) {
    const w = a + s * open, u = Math.cos(w), v = Math.sin(w), P = (f: number, o: number) => [x + u * f - v * o * s, y + v * f + u * o * s];
    g.poly([...P(-9, -2), ...P(9, -2.4), ...P(21, 1), ...P(9, 3), ...P(-9, 2)], INK, k);
    g.poly([...P(-8, -1), ...P(9, -1.4), ...P(18, 0.8), ...P(9, 1.8), ...P(-8, 1)], c, k);
    g.quad(x, y, w, -14, -3, 6, 6, INK, k);
    g.quad(x, y, w, -13, -2, 4, 4, GOLD, k);
  }
  g.rect(R(x) - 1, R(y) - 1, 3, 3, GOLD, k);
}
/** a ray of danger along a line through (x, y): a band with its edges marked */
export function band(g: Gfx, x: number, y: number, a: number, L0: number, L1: number, h: number, f: number, blink: boolean) {
  const hot = f > 0.7 && blink ? 0xffffff : 0xff5464;
  g.quad(x, y, a, L0, -h, L1 - L0, h * 2, RED, 0.1 + f * 0.24, 1, true);
  const u = Math.cos(a), v = Math.sin(a);
  for (const s of [-h, h]) g.line(x + u * L0 - v * s, y + v * L0 + u * s, x + u * L1 - v * s, y + v * L1 + u * s, hot, 0.85);
}

export function drawGrace(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  switch (z.k) {
    case SCAR: {
      if (!m || t < 0) {
        // the storm draws together over everyone
        if (!top) for (let i = 0; i < 3; i++) g.ring(px, py, 130 - ((k * 1.6 + i / 3) % 1) * 90, 1, GOLD, 0.45 * k);
        return;
      }
      const r = Math.floor(t / z.v), f = t - r * z.v;
      if (r >= z.n) return;
      const struck = f >= STRIKE, sky = skyAt(z), s = clamp((f - STRIKE) / (sky - STRIKE), 0, 1);
      if (!top) {
        if (struck && f < sky) g.rectBlend(R(px) - 240, R(py) - 130, 480, 260, 0x8a1838, 0.08 + s * 0.2);
        for (let i = 0; i < 3; i++) {
          const x = m[i * 2], y = m[i * 2 + 1];
          if (!struck) {
            const q = f / STRIKE;
            g.disc(x, y, MARK, RED, 0.12 + q * 0.2, true);
            g.disc(x, y, MARK * q, RED, 0.16, true);
            g.ring(x, y, MARK, 2, q > 0.7 && blink ? 0xffffff : 0xff5464, 0.95);
          } else if (f < sky + 0.12) {
            // scorched: the only ground the next one spares
            g.disc(x, y, MARK + 1, 0x0c1024, 0.75, true);
            g.glow(x, y, MARK * 1.7, GREEN, 0.4 + s * 0.4);
            for (let q = 0; q < 6; q++) { const a = q * 1.05 + i, L = MARK * (0.6 + at(z, 80 + q + i * 7) * 0.4); g.line(x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a + 0.3) * L, y + Math.sin(a + 0.3) * L, GOLD, 0.8); }
            g.ring(x, y, MARK + 1, 2, s > 0.7 && blink ? 0xffffff : GREEN);
          }
        }
        return;
      }
      if (struck && f < sky) {
        bar(g, px, py - 25, 30, 1 - s, s > 0.65 ? (blink ? 0xffffff : RED) : GOLD);
        for (let i = 0; i < 3; i++) { const b = Math.abs(Math.sin(clock * 6)) * 3; g.tri(m[i * 2] - 5, m[i * 2 + 1] - 30 - b, m[i * 2] + 5, m[i * 2 + 1] - 30 - b, m[i * 2], m[i * 2 + 1] - 23 - b, GREEN); }
      }
      return;
    }
    case CLOUDS: {
      if (top || !m) return;
      const left = clamp((z.d - t) / 0.35, 0, 1), a = t < 0 ? k * 0.4 : ease.outCubic(clamp(t / 0.25, 0, 1)) * left;
      const X = R(z.x), Y = R(z.y);
      // the ground is gone: sky far below, with bands of evening in it
      if (t >= 0) {
        g.rectBlend(X - 260, Y - 190, 520, 380, 0x141e58, a * 0.94);
        for (let i = 0; i < 9; i++) {
          const y = Y - 170 + i * 42, w = 90 + at(z, 400 + i) * 130, x = X - 250 + ((at(z, 420 + i) * 500 + clock * (6 + i * 2)) % 500);
          g.rectBlend(R(x - w / 2), R(y), R(w), 4, i % 3 ? 0x4a4aa0 : 0xc8708c, a * 0.34);
          g.rectBlend(R(x - w / 3), R(y) + 4, R(w * 0.6), 2, i % 3 ? 0x5a68c0 : 0xffa890, a * 0.26);
        }
      }
      for (let i = 0; i < CN * CM; i++) {
        const [x, y] = cloudAt(z, i);
        if (Math.abs(x + g.ox - g.w / 2) > g.w / 2 + 24 || Math.abs(y + g.oy - g.h / 2) > g.h / 2 + 20) continue;
        if (t < 0) {
          // where there will be a cloud, and where there will be none
          if (m[2 + i] === -2) { if (blink || k < 0.6) g.disc(x, y, 9 * k, RED, 0.22, true); } else g.ring(x, y, PUFF * k, 1, 0xdce8ff, 0.55 * k);
          continue;
        }
        const f = cloudLeft(z, i, m), on = m[2 + i] >= 0 && f > 0 && f < 1;
        cloud(g, x, y, f * left, i, on ? (1 - f) * 1.6 : 0, clock);
      }
      return;
    }
    case EXACT: {
      if (!m) return;
      if (!top) { g.ring(z.x, z.y, NEAR - 12, 1, GOLD, 0.4 * k); return; }
      const N = quills(z), full = m[0] >= z.n;
      if (t > 0) for (let i = 0; i < N; i++) {
        if (m[1 + i]) continue;
        const q = quillAt(z, i);
        if (!q || t > z.d) continue;
        g.disc(q[0], q[1] + 5, 6, 0x000000, 0.22, true);
        g.glow(q[0], q[1], 17, full ? RED : GOLD, 0.5);
        feather(g, q[0], q[1], q[2], 1, full ? 0xff9aa4 : 0xffffff, full ? 0x6a0c28 : INK);
      }
      if (t > z.d) return;
      // how many it wants, how many it has
      const bw = z.n * 9 + 5, X = R(px - bw / 2), Y = R(py - 34), late = z.d - t < 1.6;
      g.rect(X - 1, Y - 1, bw + 2, 13, INK);
      g.rect(X, Y, bw, 11, full ? 0x1c5a44 : late && blink ? 0x7a1838 : 0x2a3a7c);
      for (let i = 0; i < z.n; i++) feather(g, X + 7 + i * 9, Y + 5.5, -Q, 0.42, i < m[0] ? GOLD : 0x4a5ca8, INK);
      if (t >= 0) bar(g, px, py - 21, bw, 1 - t / z.d, late ? RED : full ? GREEN : GOLD);
      return;
    }
    case THREAD: {
      if (t > z.d || !m || (t >= 0 && !m[0]) || Math.hypot(px - z.x, py - z.y) > NEAR + 30) return;
      if (!top) {
        g.ring(z.x, z.y, REEL + 7, 1, ROSE, 0.5 * k);
        g.disc(z.x, z.y, COILS - 6, RED, 0.12 * k, true);
        for (let i = 0; i < z.n; i++) {
          const q = (t - (cutAt(z, i) - CUT_LEAD)) / CUT_LEAD;
          if (q < 0 || q >= 1) continue;
          // the blade will pass here, right across: the thread must not lie over it
          for (const a of [m[2 + i * 2], m[3 + i * 2]]) if (!Number.isNaN(a)) {
            const u = Math.cos(a), v = Math.sin(a);
            g.quad(z.x, z.y, a, GRAZE, -150, 130, 300, RED, 0.06 + q * 0.12, 1, true);
            g.quad(z.x, z.y, a, GRAZE - 1.5, -150, 3, 300, q > 0.7 && blink ? 0xffffff : 0xff5464, 0.9);
           
          }
        }
        return;
      }
      // the thread, humming
      const dx = px - z.x, dy = py - z.y, d = Math.hypot(dx, dy) || 1, u = dx / d, v = dy / d, n = 14;
      let ox = z.x + u * 22, oy = z.y + v * 22;
      for (let i = 1; i <= n; i++) {
        const f = i / n, s = 22 + (d - 28) * f, w = Math.sin(f * Math.PI) * Math.sin(clock * 40 + f * 9) * 1.4, x = z.x + u * s - v * w, y = z.y + v * s + u * w;
        g.beam(ox, oy, x, y, 3, INK, k);
        g.beam(ox, oy, x, y, 1.4, i & 1 ? 0xffffff : ROSE, k);
        ox = x; oy = y;
      }
      g.glowLine(z.x + u * 22, z.y + v * 22, px, py, 9, ROSE, 0.5 * k);
      g.ring(px, py, 10, 1.5, ROSE, k);
      for (let i = 0; i < z.n; i++) {
        const q = t - (cutAt(z, i) - CUT_LEAD);
        if (q < 0 || q > CUT_LEAD + CUT_T) continue;
        const f = clamp(q / CUT_LEAD, 0, 1), shut = q > CUT_LEAD ? 0 : 0.75 - f * 0.25;
        for (const a of [m[2 + i * 2], m[3 + i * 2]]) if (!Number.isNaN(a)) shears(g, z.x + Math.cos(a) * (GRAZE + 26), z.y + Math.sin(a) * (GRAZE + 26), a + Math.PI, shut, f > 0.8 && blink ? 0xffffff : 0xdce8ff, f);
      }
      return;
    }
    case SHADE: {
      if (!m || t > z.d) return;
      const w = shadeWay(z), c = Math.cos(w), s = Math.sin(w), sx = px + c * LONG, sy = py + s * LONG;
      if (!top) {
        // the shadow: long and dark, ending in the shape that is hurt
        const L = LONG * ease.outCubic(k);
        g.quad(px, py, w, 0, -5, L, 10, 0x0a0a2c, 0.62 * k, 1, true);
        g.glow(sx, sy, 20, 0x8a7aff, 0.5 * k);
        g.quad(px + c * L, py + s * L, w, -8, -8, 16, 16, 0xc8b8ff, 0.9 * k);
        g.quad(px + c * L, py + s * L, w, -7, -7, 14, 14, 0x15103c, 0.95 * k);
        for (let i = 0; i < z.n; i++) {
          const q = (t - 0.35 - i * Math.abs(z.v)) / SPEAR_LEAD;
          if (q < 0 || q >= 1) continue;
          for (let j = 0; j < 3; j++) {
            const x = m[1 + i * 6 + j * 2], y = m[2 + i * 6 + j * 2];
            g.disc(x, y, SPEAR, RED, 0.14 + q * 0.22, true);
            g.disc(x, y, SPEAR * q, RED, 0.18, true);
            g.ring(x, y, SPEAR, 1.5, q > 0.7 && blink ? 0xffffff : 0xff5464, 0.95);
          }
        }
        return;
      }
      // the sun that casts it stands on the far side
      const X = px - c * 62, Y = py - s * 56;
      g.glow(X, Y, 40, GOLD, 0.8 * k);
      for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + clock * 0.4, i0 = 10 + (i & 1 ? 2 : 0), i1 = i & 1 ? 14 : 18; g.poly([X + Math.cos(a - 0.2) * i0, Y + Math.sin(a - 0.2) * i0, X + Math.cos(a) * i1, Y + Math.sin(a) * i1, X + Math.cos(a + 0.2) * i0, Y + Math.sin(a + 0.2) * i0], GOLD, k); }
      g.disc(X, Y, 9, INK, k);
      g.disc(X, Y, 8, GOLD, k);
      g.disc(X, Y, 5.5, 0xfffbe8, k);
      for (let i = 0; i < z.n; i++) {
        const q = (t - 0.35 - i * Math.abs(z.v)) / SPEAR_LEAD;
        if (q < 0.55 || q >= 1) continue;
        const h = (1 - q) * 330;
        for (let j = 0; j < 3; j++) { const x = m[1 + i * 6 + j * 2], y = m[2 + i * 6 + j * 2] - h; g.poly([x - 5, y - 40, x + 5, y - 40, x + 5, y - 9, x, y + 2, x - 5, y - 9], INK); g.poly([x - 3, y - 40, x + 3, y - 40, x + 3, y - 9, x, y - 1, x - 3, y - 9], GOLD); g.rect(R(x) - 1, R(y) - 40, 2, 32, 0xffffff); }
      }
      return;
    }
    case ORBIT: {
      if (!m) return;
      if (t > z.d) return;
      const a0 = Math.atan2(py - z.y, px - z.x), A0 = t < 0 ? a0 : m[1], n = gates(z), now = carried(z, Math.max(0, t));
      if (!top) {
        g.disc(z.x, z.y, WALL_OUT, 0x1c1450, 0.42 * k, true);
        for (const L of LANES) g.ring(z.x, z.y, L, 1, LIGHT, 0.32 * k);
        g.ring(z.x, z.y, WALL_OUT, 2, GOLD, 0.8 * k);
        g.ring(z.x, z.y, WALL_IN, 2, GOLD, 0.8 * k);
        // which way it goes round
        const dir = (z.a >= 0 ? 1 : -1) * (z.n >= 10 && t > z.d / 2 ? -1 : 1);
        for (let i = 0; i < 9; i++) for (const L of [LANES[0], LANES[2]]) {
          const a = (i * TAU) / 9 + clock * 1.2 * dir, x = z.x + Math.cos(a) * L, y = z.y + Math.sin(a) * L, u = -Math.sin(a) * dir, v = Math.cos(a) * dir;
          g.tri(x + u * 4, y + v * 4, x - u * 2 - v * 3, y - v * 2 + u * 3, x - u * 2 + v * 3, y - v * 2 - u * 3, GOLD, 0.45 * k);
        }
        return;
      }
      // the gates that are still to come: walls of light, each with one way through
      for (let i = n - 1; i >= 0; i--) {
        const T = gateAt(z, i), to = T - Math.max(t, -0.4);
        if (to < -0.1 || to > 2.1) continue;
        const a = A0 + carried(z, T), u = Math.cos(a), v = Math.sin(a), f = clamp((2.1 - to) / 0.4, 0, 1) * k, o = LANES[openLane(z, i)], next = i === 0 || t > gateAt(z, i - 1), c = to < 0.35 && blink ? 0xffffff : next ? 0xff6a7a : 0xb878a8;
        for (const [r0, r1] of [[WALL_IN + 2, o - GAP], [o + GAP, WALL_OUT - 1]]) {
          if (r1 - r0 < 3) continue;
          g.beam(z.x + u * r0, z.y + v * r0, z.x + u * r1, z.y + v * r1, next ? 7 : 5, INK, f);
          g.beam(z.x + u * r0, z.y + v * r0, z.x + u * r1, z.y + v * r1, next ? 4.5 : 3, c, f);
          g.beam(z.x + u * r0, z.y + v * r0, z.x + u * r1, z.y + v * r1, 1, 0xffffff, f);
        }
        const x = z.x + u * o, y = z.y + v * o;
        if (next) g.glow(x, y, 20, GREEN, 0.7 * f);
        for (const s of [-1, 1]) g.quad(z.x + u * (o + s * GAP), z.y + v * (o + s * GAP), a, -1.5, -4.5, 3, 9, next ? GREEN : 0x7ab89c, f);
      }
      void now;
      return;
    }
    case MEETING: {
      const T = clamp(t, 0, z.d - 0.051), r = Math.min(rounds(z) - 1, Math.floor(T / z.v)), q = t < 0 ? 0 : (t - r * z.v) / z.v, late = q > 0.72, gone = t > z.d;
      if (gone) return;
      const ds = Array.from({ length: z.n }, (_, i) => discAt(z, i, T));
      if (!top) {
        g.rectBlend(R(px) - 240, R(py) - 130, 480, 260, 0x080a28, 0.34 * k);
        ds.forEach(([x, y], i) => {
          g.disc(x, y, DISC * ease.outCubic(k), [GOLD, SKY, ROSE, 0xc8a8ff][i], 0.2, true);
          g.glow(x, y, DISC * 1.1, [GOLD, SKY, ROSE, 0xc8a8ff][i], 0.35 * k);
        });
        // where two of them lie over each other
        if (t >= 0) for (let i = 0; i < z.n; i++) for (let j = i + 1; j < z.n; j++) {
          const [ax, ay] = ds[i], [bx, by] = ds[j], d = Math.hypot(ax - bx, ay - by);
          if (d > DISC * 2 - 6) continue;
          const cx = (ax + bx) / 2, cy = (ay + by) / 2, hx = DISC - d / 2, hy = Math.sqrt(DISC * DISC - (d * d) / 4), a = Math.atan2(by - ay, bx - ax), pts: number[] = [];
          for (let s = 0; s < 16; s++) { const w = (s * TAU) / 16, u = Math.cos(w) * hx * (1 - 0.35 * Math.abs(Math.sin(w)) ** 6), v = Math.sin(w) * hy; pts.push(cx + Math.cos(a) * u - Math.sin(a) * v, cy + Math.sin(a) * u + Math.cos(a) * v); }
          g.poly(pts, late && blink ? 0xffffff : GREEN, late ? 0.55 : 0.3, true);
        }
        ds.forEach(([x, y], i) => g.ring(x, y, DISC * ease.outCubic(k), 2, mix([GOLD, SKY, ROSE, 0xc8a8ff][i], 0xffffff, 0.35), 0.95));
        return;
      }
      if (t > 0) bar(g, px, py - 25, 30, 1 - q, late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case HARP: {
      if (!m || t > z.d) return;
      const c = Math.cos(z.a), s = Math.sin(z.a), P = (u: number, v: number): [number, number] => [z.x + c * u - s * v, z.y + s * u + c * v];
      const beat = Math.floor(t / z.v), f = t - beat * z.v, q = clamp(f / BURN_AT, 0, 1);
      if (!top) {
        if (t >= 0 && f < BURN_AT + 0.12) for (const cell of [m[1], m[2]]) {
          if (Number.isNaN(cell)) continue;
          const live = f >= BURN_AT;
          g.quad(z.x, z.y, z.a, cell * STRUNG + 1, -210, STRUNG - 2, 420, live ? 0xffe8a0 : RED, live ? 0.75 : 0.1 + q * 0.26, 1, true);
          if (!live) g.quad(z.x, z.y, z.a, cell * STRUNG + 1 + (STRUNG / 2 - 1) * (1 - q), -210, (STRUNG - 2) * q, 420, RED, 0.12, 1, true);
        }
        return;
      }
      for (let i = -7; i <= 7; i++) {
        let hum = 0, hot = 0;
        for (let j = 4; j < 14; j += 2) if (m[j] === i) { const w = t - m[j + 1]; if (w >= 0 && w < ANSWER + 0.12) { hum = 1 - w / 0.9; hot = Math.max(hot, w >= ANSWER ? 2 : w / ANSWER); } }
        const [ax, ay] = P(i * STRUNG, -190), [bx, by] = P(i * STRUNG, 190), col = hot >= 2 ? 0xffffff : hot ? (hot > 0.6 && blink ? 0xffffff : RED) : GOLD;
        if (hot) {
          // it is about to answer
          g.quad(z.x, z.y, z.a, i * STRUNG - 7, -190, 14, 380, RED, hot >= 2 ? 0.7 : 0.16 + hot * 0.24, 1, true);
          const n = 24;
          let [ox, oy] = [ax, ay];
          for (let j = 1; j <= n; j++) { const v = -190 + (380 * j) / n, [x, y] = P(i * STRUNG + Math.sin(j * 1.9 + clock * 70) * 3 * hum, v); g.beam(ox, oy, x, y, hot >= 2 ? 6 : 2, col, 0.95); ox = x; oy = y; }
        } else {
          g.beam(ax, ay, bx, by, 3, INK, 0.55 * k);
          g.line(ax, ay, bx, by, i & 1 ? LIGHT : col, 0.95 * k);
        }
      }
      return;
    }
    case BALANCE: {
      if (!m || t > z.d) return;
      const T = Math.max(0, t);
      if (!top) {
        g.rectBlend(R(px) - 240, R(py) - 130, 480, 260, 0x0a0c34, 0.4 * k);
        for (let i = 0; i < z.n; i++) { const [x, y, r] = poolAt(z, i, T); g.disc(x, y, r * k, 0xffe08a, 0.42, true); g.disc(x, y, r * k * 0.62, 0xfff4c8, 0.3, true); g.ring(x, y, r * k, 1.5, 0xfff0b8, 0.9); g.glow(x, y, r * 1.5, GOLD, 0.45 * k); }
        const every = z.a > 0 ? 1.5 : 2;
        for (let i = 0; (i + 1) * every < z.d; i++) {
          const q = (t - 0.7 - i * every) / RAY_LEAD;
          if (q >= 0 && q < 1) band(g, m[1], m[2], m[3], -220, 220, RAY, q, blink);
        }
        return;
      }
      // the balance itself, over the cube: gold to the right, blue to the left, and the middle is well
      const W = 44, X = R(px - W / 2), Y = R(py - 30), v = m[0], bad = v > 0.78 || v < 0.22;
      g.rect(X - 2, Y - 2, W + 4, 10, bad && blink ? 0xffffff : INK);
      for (let i = 0; i < W; i++) { const f = i / (W - 1); g.rect(X + i, Y, 1, 6, f < 0.22 ? 0x4a8aff : f > 0.78 ? 0xff9a3a : 0x3aa878); }
      g.rect(X, Y, W, 1, 0xffffff, 0.35);
      const h = X + R(v * (W - 1));
      g.rect(h - 2, Y - 4, 5, 14, INK);
      g.rect(h - 1, Y - 3, 3, 12, 0xffffff);
      return;
    }
    case FLOAT: {
      if (!m) return;
      if (t < 0) { if (!top) for (let i = 0; i < 3; i++) g.ring(px, py, 10 + ((k * 1.5 + i / 3) % 1) * 34, 1, SKY, 0.6); return; }
      if (t > z.d || !m[7]) return;
      const i = Math.floor(t / z.v), q = clamp((t - i * z.v) / (z.v - 0.05), 0, 1), x = m[4], y = m[5];
      if (!top) {
        g.rectBlend(R(px) - 240, R(py) - 130, 480, 260, 0x1a2a78, 0.24);
        g.glow(x, y, 40, GREEN, 0.6);
        g.disc(x, y, PLACE + 5, GREEN, 0.28, true);
        g.ring(x, y, PLACE + 5, 2, q > 0.7 && blink ? 0xffffff : GREEN);
        g.ring(x, y, PLACE + 5 + (1 - q) * 60, 2, q > 0.7 ? 0xff8a8a : LIGHT, 0.85);
        corners(g, x, y, PLACE + 10, 0xffffff, 0.9);
        return;
      }
      // where it is drifting to
      const v = Math.hypot(m[2], m[3]);
      if (v > 14) { const u = m[2] / v, w = m[3] / v; for (let j = 1; j <= 4; j++) g.disc(px + u * (10 + (j * v) / 7), py + w * (10 + (j * v) / 7), 2.6 - j * 0.4, SKY, 0.95 - j * 0.16); }
      bar(g, px, py - 24, 30, 1 - q, q > 0.7 ? (blink ? 0xffffff : RED) : SKY);
      return;
    }
    case RETORT: {
      if (!top) { if (t < 0) g.ring(z.x, z.y, 34 + (1 - k) * 30, 3, z.c, k); return; }
      for (const [x, y, a] of backs(z)) {
        // a crescent of the player's own cut, coming home
        const u = Math.cos(a), v = Math.sin(a), P = (f: number, o: number) => [x + u * f - v * o, y + v * f + u * o];
        g.glow(x, y, 26, 0xff7a6a, 0.8);
        g.poly([...P(9, 0), ...P(3, -10), ...P(-7, -16), ...P(0, -6), ...P(2, 0), ...P(0, 6), ...P(-7, 16), ...P(3, 10)], INK);
        g.poly([...P(7.5, 0), ...P(2, -9), ...P(-4, -13), ...P(1.5, -5), ...P(3, 0), ...P(1.5, 5), ...P(-4, 13), ...P(2, 9)], 0xff8a72);
        g.poly([...P(7.5, 0), ...P(3, -7), ...P(5, 0), ...P(3, 7)], 0xffffff);
      }
      return;
    }
    case DART: {
      if (!m || m[3]) return;
      const [x, y] = m, a = m[2];
      if (!top) {
        if (t < 0) { const q = clamp(1 + t / 0.6, 0, 1); if (q > 0) g.line(x, y, x + Math.cos(a) * 150 * q, y + Math.sin(a) * 150 * q, q > 0.7 && blink ? 0xffffff : RED, 0.7); }
        g.disc(x, y + 5, 5, 0x000000, 0.25, true);
        return;
      }
      // a note, upright as it was written
      const f = ease.outCubic(clamp(z.t / 0.3, 0, 1)), X = R(x), Y = R(y + (t < 0 ? Math.sin(clock * 7 + z.n) * 1.5 : 0)), c = t > -0.25 && t < 0.1 && blink ? 0xffffff : z.c, P = (h: number, o: number) => {
        g.ellipse(X - 1, Y + 3, (4.6 + o) * f, (3.4 + o) * f, h);
        g.rect(X + 2 - o, Y - R(8 * f) - o, 2 + o * 2, R(11 * f) + o * 2, h);
        g.rect(X + 3, Y - R(8 * f) - o, 5 + o, 3 + o * 2, h);
        g.rect(X + 6 - o, Y - R(8 * f) + 2, 2 + o * 2, 3 + o, h);
      };
      g.glow(x, y, 16, z.c, 0.5);
      if (t >= 0) g.beam(x - Math.cos(a) * 18, y - Math.sin(a) * 18, x, y, 4, z.c, 0.6);
      P(INK, 1.5);
      P(c, 0);
      g.rect(X - 3, Y + 1, 2, 1, 0xffffff);
      return;
    }
    case LANCE: {
      if (top || t > 0) return;
      for (let i = 0; i < z.n; i++) band(g, z.x, z.y, z.a + i * Q, 9, z.v, 7, k, blink);
      return;
    }
    case PILLARS: {
      if (!m) return;
      const q = t < 0 ? k : (t % z.v) / z.v, done = t > (z.n - 1) * z.v;
      if (!top) {
        if (done) return;
        g.rectBlend(m[0] - BLOCK, m[1] - BLOCK, BLOCK * 2, BLOCK * 2, RED, 0.14 + q * 0.22);
        corners(g, m[0], m[1], BLOCK + 1, q > 0.65 && blink ? 0xffffff : 0xff5464);
        return;
      }
      if (t < 0) return;
      const f = done ? clamp((t - (z.n - 1) * z.v) / 0.45, 0, 1) : q, h = 30 * Math.sin(clamp(f * 1.5 + 0.12, 0, 1) * Math.PI) ** 0.6, x = R(m[2]), y = R(m[3]) + 10;
      if (h < 2 || f > 0.6) return;
      // a fluted column of marble
      g.rect(x - 11, y - h - 4, 22, h + 6, INK);
      g.rect(x - 9, y - h, 18, h, 0xb8c4f0);
      for (let i = 0; i < 4; i++) g.rect(x - 8 + i * 5, y - h, 2, h, 0xf6f8ff);
      g.rect(x - 10, y - h - 3, 20, 4, z.c);
      g.rect(x - 10, y - h - 3, 20, 1, 0xffffff);
      g.rect(x - 10, y - 2, 20, 3, GOLD);
    }
  }
}
