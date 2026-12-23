// Drawing tools the job skills share: rune stars, bolts, cuts, wakes, puddles and burnt ground.
import type { Gfx } from '../engine/gfx';
import { TAU, hash2, mix, rand } from '../engine/math';
import { tileNoise } from './fire';

const cos = Math.cos, sin = Math.sin, PI = Math.PI;

/** a filled n-gon as a point list */
export function gon(x: number, y: number, r: number, n: number, rot: number, sy = 1) {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(x + cos(rot + (i / n) * TAU) * r, y + sin(rot + (i / n) * TAU) * r * sy);
  return out;
}
/** a star with n points */
export function starPts(x: number, y: number, r: number, inner: number, n: number, rot: number) {
  const out: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const R = i % 2 ? r * inner : r;
    out.push(x + cos(rot + (i / (n * 2)) * TAU) * R, y + sin(rot + (i / (n * 2)) * TAU) * R);
  }
  return out;
}
/** a {n/k} star drawn with lines: the bones of every rune circle */
export function starLines(g: Gfx, x: number, y: number, r: number, n: number, k: number, rot: number, c: number, a: number) {
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i / n) * TAU, a1 = rot + (((i + k) % n) / n) * TAU;
    g.line(x + cos(a0) * r, y + sin(a0) * r, x + cos(a1) * r, y + sin(a1) * r, c, a);
  }
}
/** a jagged bolt; it re-forks every frame it is drawn. Big ones carry a thick white core */
export function boltLine(g: Gfx, x0: number, y0: number, x1: number, y1: number, amp: number, c: number, k: number, fork = true) {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, big = amp >= 10 && fork;
  const n = Math.max(3, Math.round(d / 12));
  const nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const o = i === n ? 0 : rand(-amp, amp) * (big ? 0.45 + 0.55 * sin(t * PI) : 1);
    const qx = x0 + (x1 - x0) * t + nx * o, qy = y0 + (y1 - y0) * t + ny * o;
    if (big) {
      g.beam(px, py, qx, qy, 4.4 * k, c, 0.75 * k);
      g.beam(px, py, qx, qy, 2.4 * k, 0xffffff, 1);
    } else {
      g.line(px + 1, py, qx + 1, qy, c, k * 0.8);
      g.line(px, py, qx, qy, 0xffffff, k);
    }
    if (fork && i < n && Math.random() < (big ? 0.4 : 0.25)) {
      // a side branch wanders off and thins out
      let a = Math.atan2(y1 - y0, x1 - x0) + rand(-1, 1), bx = qx, by = qy;
      for (let j = 0; j < (big ? 4 : 1); j++) {
        const L = rand(6, 14), ex = bx + cos(a) * L, ey = by + sin(a) * L;
        g.line(bx, by, ex, ey, j < 2 && big ? 0xffffff : c, k * (0.8 - j * 0.18));
        bx = ex;
        by = ey;
        a += rand(-0.8, 0.8);
      }
    }
    px = qx;
    py = qy;
  }
  g.glowLine(x0, y0, x1, y1, big ? 16 : 9, c, 0.34 * k);
}
/** a cut that hangs in the air: pointed at both ends, white inside */
export function slash(g: Gfx, ax: number, ay: number, bx: number, by: number, w: number, c: number, k: number) {
  const d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d, mx = (ax + bx) / 2, my = (ay + by) / 2;
  for (const [q, col] of [[w, c], [w * 0.5, 0xffffff]] as const) {
    g.tri(ax, ay, bx, by, mx + nx * q, my + ny * q, col, k, true);
    g.tri(ax, ay, bx, by, mx - nx * q, my - ny * q, col, k, true);
  }
  g.line(ax, ay, bx, by, 0xffffff, k);
  g.glowLine(ax, ay, bx, by, w * 2 + 4, c, 0.22 * k);
}
/** the streaked wake behind a blade swinging round (x, y) */
export function wake(g: Gfx, x: number, y: number, r0: number, r1: number, head: number, span: number, hot: number, cool: number, k: number, dir = 1) {
  const X0 = Math.max(Math.floor(x - r1), Math.floor(-g.ox)), X1 = Math.min(Math.ceil(x + r1), g.w - Math.floor(g.ox));
  const Y0 = Math.max(Math.floor(y - r1), Math.floor(-g.oy)), Y1 = Math.min(Math.ceil(y + r1), g.h - Math.floor(g.oy));
  for (let iy = Y0; iy <= Y1; iy++)
    for (let ix = X0; ix <= X1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = Math.hypot(dx, dy);
      if (d < r0 || d > r1) continue;
      let q = ((head - Math.atan2(dy, dx)) * dir) % TAU;
      if (q < 0) q += TAU;
      if (q > span) continue;
      const u = q / span, v = (d - r0) / (r1 - r0);
      // long streaks along the swing, strongest out at the tip
      const st = tileNoise(d * 5, (head * dir - q) * 9 + d);
      const al = (1 - u) * (0.25 + 0.75 * v) * (0.4 + 1.1 * st) * k;
      if (al < 0.05) continue;
      const c = u < 0.08 && v > 0.55 ? 0xffffff : mix(hot, cool, Math.min(1, u * 1.5));
      g.blend(ix, iy, c, Math.min(1, al));
      g.lit(ix, iy, cool, al * 0.18);
    }
}
/** a puddle with a lit rim and slow currents; cols = deep, body, light, foam */
export function liquid(g: Gfx, x: number, y: number, R: number, seed: number, t: number, k: number, cols: number[]) {
  const M = R * 1.2;
  for (let iy = Math.floor(y - M * 0.82); iy <= y + M * 0.82; iy++)
    for (let ix = Math.floor(x - M); ix <= x + M; ix++) {
      const dx = ix + 0.5 - x, dy = (iy + 0.5 - y) / 0.82, d = Math.hypot(dx, dy);
      if (d > M) continue;
      const ux = dx / (d || 1), uy = dy / (d || 1);
      const edge = R * (0.8 + 0.36 * tileNoise(ux * 13 + seed * 9 + 40, uy * 13 + t * 1.5 + 40)) - d;
      if (edge < 0) continue;
      const n = tileNoise(ix + t * 7, iy * 1.4 - t * 5 + seed) + tileNoise(ix * 1.3 - t * 6, iy * 1.7 + t * 4 + 60);
      const c = edge < 1.2 ? cols[2] : edge < 3 ? cols[0] : n > 1.5 ? cols[3] : n > 1.34 ? cols[2] : n > 0.98 ? cols[1] : mix(cols[0], cols[1], 0.45);
      g.blend(ix, iy, c, (edge < 3 ? 0.85 : 0.72) * k);
      g.lit(ix, iy, cols[1], (n > 1.34 ? 0.14 : 0.04) * k);
    }
}
/** ground that burned: black in the middle, embers creeping along the noise */
export function scorched(g: Gfx, x: number, y: number, R: number, heat: number, k: number, t: number, hot = 0xff7a1e) {
  for (let iy = Math.floor(y - R * 0.84); iy <= y + R * 0.84; iy++)
    for (let ix = Math.floor(x - R); ix <= x + R; ix++) {
      const d = Math.hypot(ix + 0.5 - x, (iy + 0.5 - y) / 0.84) / R, n = tileNoise(ix * 1.2, iy * 1.4);
      const e = 1.08 - d - n * 0.42;
      if (e <= 0) continue;
      g.blend(ix, iy, 0x0a0608, Math.min(0.5, e * 1.2) * k);
      // veins glow where the noise folds
      const v = 1 - Math.abs(tileNoise(ix * 0.9 + 50, iy * 1.1 + 20) - 0.5) * 15;
      if (v > 0 && heat > 0.02) {
        const q = v * heat * Math.min(1, e * 2) * (0.6 + 0.6 * tileNoise(ix * 0.6, iy * 0.6 + t * 16));
        g.blend(ix, iy, q > 0.6 ? 0xffe08a : hot, Math.min(1, q * 1.3) * k);
        g.lit(ix, iy, hot, q * 0.35 * k);
      }
    }
}
