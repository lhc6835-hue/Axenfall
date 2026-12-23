// Briars: a thin woody stem on a smooth curve, with everything that grows on one. Nothing here wriggles; a vine
// moves by growing, its leaves opening a little way behind the tip.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, lerp } from '../engine/math';

const { cos, sin, PI } = Math;
type P2 = [number, number];
const EDGE = 0x08140d, BARK = 0x1d5230, STEM = 0x35843f, LIT = 0x8fd45e;
/** length of one piece of stem */
export const STEP = 3;

/** a stem that sets out along `a` and turns by `bend(u)` radians per unit on its way */
export function runner(x: number, y: number, a: number, len: number, bend: (u: number) => number): P2[] {
  const n = Math.max(2, Math.round(len / STEP)), out: P2[] = [[x, y]];
  for (let i = 0; i < n; i++) {
    a += bend(i / n) * STEP;
    x += cos(a) * STEP;
    y += sin(a) * STEP;
    out.push([x, y]);
  }
  return out;
}

/** the same line again in even steps */
export function even(src: P2[]): P2[] {
  const out: P2[] = [src[0]];
  let need = STEP;
  for (let i = 1; i < src.length; i++) {
    let [ax, ay] = src[i - 1];
    const [bx, by] = src[i];
    let d = Math.hypot(bx - ax, by - ay);
    while (d >= need) {
      ax += ((bx - ax) / d) * need;
      ay += ((by - ay) / d) * need;
      out.push([ax, ay]);
      d = Math.hypot(bx - ax, by - ay);
      need = STEP;
    }
    need -= d;
  }
  return out;
}

/** a pointed leaf, one half in the light */
export function leaf(g: Gfx, x: number, y: number, a: number, L: number, c = STEM, lit = LIT) {
  if (L < 2) return;
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): P2 => [x + ca * u - sa * v, y + sa * u + ca * v], w = L * 0.36;
  // the light always comes from above
  const s = ca > 0 ? -1 : 1;
  g.poly([...P(-1, 0), ...P(L * 0.34, w + 1), ...P(L * 0.68, w * 0.72 + 1), ...P(L + 1.6, 0), ...P(L * 0.68, -w * 0.72 - 1), ...P(L * 0.34, -w - 1)], EDGE);
  g.poly([...P(0, 0), ...P(L * 0.34, w * -s), ...P(L * 0.68, w * 0.72 * -s), ...P(L, 0)], c);
  g.poly([...P(0, 0), ...P(L * 0.34, w * s), ...P(L * 0.68, w * 0.72 * s), ...P(L, 0)], lit);
  if (L > 7) g.line(...P(0.5, 0), ...P(L * 0.8, 0), BARK);
}

export interface Stem {
  pts: P2[];
  /** thickness at the root and at the tip */
  w0: number;
  w1: number;
  seed: number;
  /** leaf length; 0 for a bare stem */
  leaf?: number;
  /** from this piece on it is wound about something: it crosses over itself, and leaves only outward (1 or -1) */
  knot?: number;
  out?: number;
}
/** draws the stem between the pieces `from` and `to` (its growing tip) */
export function briar(g: Gfx, s: Stem, to: number, from = 0) {
  const { pts, seed } = s, N = pts.length - 1, L = s.leaf ?? 9, end = Math.min(N, to), first = Math.max(0, Math.floor(from));
  if (end - from < 1) return;
  const knot = s.knot ?? 1e9;
  const wide = (i: number) => lerp(s.w0, s.w1, i / N) * clamp((to - i) / 7, 0.3, 1) * (from > 0 ? clamp((i - from) / 4 + 0.35, 0, 1) : 1);
  const dir = (i: number) => {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(N, i + 1)];
    return Math.atan2(by - ay, bx - ax);
  };
  const run = (grow: number, up: number, c: number, on: ((i: number) => boolean) | null, i0: number, i1: number) => {
    for (let i = i0; i < i1; i++) {
      if (on && !on(i)) continue;
      const f = Math.min(1, end - i), [ax, ay] = pts[i], [bx, by] = pts[i + 1], w = wide(i) + grow;
      if (w > 0.3) g.beam(ax, ay + up, ax + (bx - ax) * f, ay + (by - ay) * f + up, w, c);
    }
  };
  // leaves lie under the stem, now on one side, now on the other
  if (L)
    for (let i = 5, j = 0; i < end - 1; i += 7, j++) {
      if (i < first) continue;
      const open = ease.outBack(clamp((to - i) / 9, 0, 1)) * clamp((i - from) / 5, from > 0 ? 0 : 1, 1), side = i >= knot && s.out ? s.out : j % 2 ? 1 : -1, [x, y] = pts[i];
      const h = hash2(i, seed), size = L * (0.75 + 0.5 * h) * (1 - 0.3 * (i / N)) * open;
      leaf(g, x, y, dir(i) + side * (0.75 + 0.4 * h), size, h > 0.5 ? STEM : 0x2c7340, h > 0.72 ? 0xb4e46a : LIT);
    }
  run(2.2, 0, EDGE, null, first, end);
  // prickles hook back toward the root
  for (let i = 3, j = 0; i < end - 2; i += 4, j++) {
    if (i < first) continue;
    const side = (j + (hash2(j, seed + 7) > 0.7 ? 1 : 0)) % 2 ? 1 : -1, a = dir(i), b = a + side * 1.85, [x, y] = pts[i], w = wide(i) * 0.4;
    const q = clamp((to - i) / 6, 0, 1), T = (3.4 + s.w0 * 0.55) * q, px = x - sin(a) * side * w, py = y + cos(a) * side * w, ca = cos(a) * 1.7, sa = sin(a) * 1.7;
    g.tri(px - ca * 1.4, py - sa * 1.4, px + ca * 1.4, py + sa * 1.4, px + cos(b) * (T + 1.8), py + sin(b) * (T + 1.8), EDGE);
    g.tri(px - ca, py - sa, px + ca, py + sa, px + cos(b) * T, py + sin(b) * T, 0xf0688a);
  }
  const coat = (i0: number, i1: number) => {
    run(0, 0, BARK, null, i0, i1);
    run(-1.3, -0.5, STEM, null, i0, i1);
    run(-3 * (s.w0 > 4.4 ? 1 : 0.8), -1.1, LIT, (i) => (i + Math.floor(seed)) % 5 < 3, i0, i1);
  };
  coat(first, Math.min(end, knot));
  // wound part: piece by piece, each with its own dark edge, so the later turn lies on top of the earlier
  for (let i = Math.max(first, knot); i < end; i += 6) {
    const to_ = Math.min(end, i + 6);
    run(2.4, 0, EDGE, null, Math.min(i + 2, to_), to_);
    coat(Math.max(first, i - 1), to_);
  }
  // the tip is this minute's growth
  if (to < N + 5) for (let i = Math.max(first, Math.floor(end) - 4); i < end; i++) g.beam(...pts[i], ...pts[i + 1 > N ? N : i + 1], Math.max(1, wide(i) * 0.7), 0xd8ff9a);
}

/** a curl no thicker than a thread */
export function tendril(g: Gfx, x: number, y: number, a: number, r: number, side: number, q: number) {
  let px = x, py = y;
  const n = Math.round(22 * clamp(q, 0, 1));
  for (let i = 0; i < n; i++) {
    a += side * (0.08 + (i / 22) * 0.62);
    const s = (r * 0.42) * (1 - i / 30), qx = px + cos(a) * s, qy = py + sin(a) * s;
    g.line(px, py, qx, qy, i % 6 < 4 ? 0x6fbf4e : 0x3f9447);
    px = qx;
    py = qy;
  }
}
export const HALF = PI / 2;
