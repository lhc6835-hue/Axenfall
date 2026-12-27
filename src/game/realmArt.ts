// The arms of World Heaven and World Legacy as they are held, and the shapes their powers are made of: glass, wings,
// the leaves of a book, and a sword that grows up.
import { Xf, type Gfx } from '../engine/gfx';
import { angDiff, clamp, hash2, lerp, mix } from '../engine/math';
import type { GunPose } from './art';

const { cos, sin, PI } = Math;
const NAVY = 0x1c2454, INK = 0x0c0a14, WHITE = 0xffffff, PALE = 0xbcd0ff, GOLD = 0xffd070, GOLD_L = 0xfff0b8, GOLD_D = 0xb07a28;
/** fire, ice, lightning, stone: deep, body, light */
export const RUNES: readonly [number, number, number][] = [[0x8a2410, 0xff7a2a, 0xffe08a], [0x1c5a9a, 0x7ad8ff, 0xffffff], [0x5a3aa8, 0xffe860, 0xffffff], [0x4a3420, 0xb08a58, 0xf0d8a0]];

// ---------------- glass ----------------
/** a splinter: three or four uneven corners, one half of it catching the light */
export function splinter(g: Gfx, x: number, y: number, a: number, s: number, seed: number, k = 1, hot = 0) {
  const w = 0.34 + 0.22 * ((seed * 7.3) % 1), t = 0.18 + 0.4 * ((seed * 3.1) % 1), ca = cos(a), sa = sin(a);
  const P = (u: number, v: number): [number, number] => [x + (ca * u - sa * v) * s, y + (sa * u + ca * v) * s];
  const o = 1 + 1.1 / s;
  g.poly([...P(o, 0), ...P(-t * 0.4, w * o + 0.06), ...P(-0.8 * o, t * 0.5), ...P(-t, -w * o - 0.06)], mix(0x7a8ad8, GOLD, 0.35 + hot * 0.65), k);
  g.poly([...P(1, 0), ...P(-t * 0.4, w), ...P(-0.8, t * 0.5)], mix(PALE, GOLD_L, hot), k);
  g.poly([...P(1, 0), ...P(-0.8, t * 0.5), ...P(-t, -w)], WHITE, k);
}
/** the broken gun: each piece's corners, and the way it drifts when the light lets go */
const PIECES: [number[], number, number][] = [
  [[-3.2, -1, 0.6, -1, -0.4, 4.9, -3.9, 4.4], -0.4, 1],
  [[-6.4, -6.8, 0, -7.6, 1.5, -1.6, -5.4, -1], -1, -0.2],
  [[1.1, -7.6, 7.2, -7.2, 5.6, -3.9, 2.5, -1.8], 0.1, -1],
  [[7.4, -4, 7, -0.8, 3.2, -1.2], 0.3, 1.1],
  [[8.2, -7.1, 13.6, -6.6, 12.2, -2.1, 8, -2.9], 0.7, -0.7],
  [[14.6, -6.4, 19.4, -5.8, 19, -2.6, 13.4, -2.2], 1.3, 0.3],
  [[-2.6, -10, 3.6, -9.5, 1.8, -8.4, -1.8, -8.5], -0.3, -1.5],
];
/** how much nearer the breech each piece sits when the gun is whole and huge */
const CLOSE = [0, 0, 0.3, 0.2, 0.7, 1.4, 0];
/** s: size; part(i): how far piece i is from its place (0 home), and how solid it is */
export function glassGun(X: Xf, s: number, part: (i: number) => [number, number], time: number, light = 0) {
  // full size the pieces close up on each other, leaving a gold seam as thin as in the hand
  const g = X.g, big = s > 2, fill = big ? 0.42 : 0, rim = big ? 0.8 : 1.15;
  // what holds it together
  for (const [u0, u1, v] of [[-4, 18, -4.3], [-1.6, -2.2, 3]] as const) {
    const [ax, ay] = X.pt(u0 * s, (v === 3 ? -1 : v) * s), [bx, by] = X.pt(u1 * s, v * s), k = part(1)[1], w = big ? 0.55 : 1;
    g.beam(ax, ay, bx, by, 2.2 * s * w, GOLD, k);
    g.beam(ax, ay, bx, by, 1 * s * w, WHITE, k);
    g.glowLine(ax, ay, bx, by, 7 * s * w, GOLD, (big ? 0.1 + light * 0.12 : 0.22 + light * 0.4) * k);
  }
  PIECES.forEach(([p, du, dv], i) => {
    const [d, k] = part(i);
    if (k <= 0) return;
    let cu = 0, cv = 0;
    const n = p.length / 2, sway = d * 0.5 * sin(time * 9 + i * 2), c = cos(sway), q = sin(sway);
    for (let j = 0; j < n; j++) { cu += p[j * 2] / n; cv += p[j * 2 + 1] / n; }
    const at = (grow: number, half = 0): number[] => p.flatMap((_, j) => {
      if (j % 2) return [];
      let u = p[j] - cu, v = p[j + 1] - cv;
      if (half) v = v > 0 ? v : v * 0.05;
      const L = Math.hypot(u, v) || 1;
      u += (u / L) * grow; v += (v / L) * grow;
      return [(cu + u * c - v * q + du * d * 6 - (big ? CLOSE[i] : 0)) * s, (cv + u * q + v * c + dv * d * 6) * s];
    });
    X.poly2(at(rim), big ? mix(NAVY, GOLD, light * 0.75) : NAVY, k);
    X.poly2(at(fill), i % 3 === 0 ? PALE : WHITE, k);
    X.poly2(at(fill, 1), i % 3 === 0 ? 0x8aa4ee : PALE, k);
    // big enough to have facets of its own
    if (big) {
      const f = at(-1.1).slice(0, 6);
      X.poly2(f, i % 3 === 0 ? 0xe4ecff : 0xb4c6fa, k * 0.75);
    }
  });
}
export function heldGlass(x: Xf, p: GunPose, time: number) {
  const d = p.gap;
  glassGun(x, 1, (i) => [d * (0.7 + 0.3 * sin(i * 2.4)) + (i === 5 ? p.slide * 0.25 : 0), 1], time, p.slide + d);
  x.glow(19.5, -4.2, 6, GOLD, 0.2 + 0.5 * p.slide);
}

// ---------------- the spell book ----------------
/** a leaf of paper, bent; a line or two of writing and one rune in ink of its own colour */
export function leaf(g: Gfx, x: number, y: number, a: number, s: number, bend: number, kind: number, k = 1, burn = 0) {
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): [number, number] => [x + (ca * u - sa * (v + bend * (u * u - 0.5))) * s, y + (sa * u + ca * (v + bend * (u * u - 0.5))) * s];
  const c = mix(0xf6ead0, RUNES[kind][1], burn * 0.8);
  for (const [o, col] of [[0.16, mix(0x6a4a30, RUNES[kind][0], burn)], [0, c]] as const)
    for (const h of [-1, 1]) g.poly([...P(0, -0.7 - o), ...P(h * (1 + o), -0.7 - o), ...P(h * (1 + o), 0.7 + o), ...P(0, 0.7 + o)], h < 0 && !o ? mix(c, 0xb89a70, 0.35) : col, k);
  if (s < 4) return;
  const R = P(0.35, 0);
  g.quad(R[0], R[1], a + PI / 4, -s * 0.2, -s * 0.2, s * 0.4, s * 0.4, RUNES[kind][1], k);
  for (const v of [-0.35, 0, 0.35]) g.line(...P(-0.75, v), ...P(-0.2, v), 0x8a6a4a, k * 0.8);
}
export function heldTome(x: Xf, p: GunPose, time: number) {
  const sl = -p.slide * 2, V = 0x4a2f7a, VL = 0x7a5ac0, VD = 0x281848, open = 1 - p.brk;
  x.q(-3.6, -1.4, 4, 6.8, INK); // grip in cord, a brass cap
  x.q(-3.2, -1, 3.2, 5.6, 0x6a3a24);
  for (let i = 0; i < 3; i++) x.q(-3.2, 0 + i * 1.7, 3.2, 0.7, 0x9a5a38);
  x.q(-3.6, 4.2, 4, 1.4, GOLD);
  x.q(0.8, -1, 4.4, 1, GOLD_D); // guard
  x.q(4.4, -1, 0.9, 2.8, GOLD_D);
  x.q(0.8, 1.4, 4.4, 0.8, GOLD);
  x.q(-5.4, -6.2, 15, 5.4, INK); // body
  x.q(-5, -5.8, 14.2, 4.6, V);
  x.q(-5, -5.8, 14.2, 1.2, VL);
  x.q(-5, -2.2, 14.2, 1, VD);
  x.q(-1.6, -4.6, 2.2, 2.2, GOLD);
  x.q(8.8 + sl, -7, 8.4, 6.6, INK); // a thick mouth with two bands
  x.q(9.2 + sl, -6.6, 7.6, 5.8, VD);
  x.q(9.2 + sl, -6.6, 7.6, 1.4, V);
  x.q(10 + sl, -7.4, 1.8, 7.4, GOLD);
  x.q(15.4 + sl, -7.8, 2.4, 8.2, INK);
  x.q(15.8 + sl, -7.4, 1.8, 7.4, GOLD);
  x.q(15.8 + sl, -7.4, 1.8, 1.4, GOLD_L);
  const [, c, l] = RUNES[Math.floor(p.cell) & 3];
  x.q(16.6 + sl, -5.4, 1.4, 3.4, l);
  x.glow(18, -3.8, 6, c, 0.3 + p.slide * 0.4);
  // the book lies open along the top: two boards, two blocks of paper, and the leaf that is turning
  const cx = 1.8 + sl * 0.5, cy = -7.2, wing = (h: number, L: number, lift: number, t: number, col: number) => {
    const eu = cx + h * L * cos(lift), ev = cy - L * sin(lift);
    x.poly2([cx, cy, eu, ev, eu - h * sin(lift) * t * 0.4, ev - t, cx, cy - t * 0.7], col);
  };
  const up = 0.2 + p.brk * 1.05;
  for (const h of [-1, 1]) {
    wing(h, 9.4, up, -1.5, INK);
    wing(h, 9, up, -1, h < 0 ? 0xa02840 : 0xc83a50);
    wing(h, 8.4, up, 2.2, h < 0 ? 0xd8c49c : 0xf8eed4);
    wing(h, 8.4, up, 0.8, 0xb89a70);
  }
  if (p.box > 0 && open > 0.2)
    for (let i = 0; i < 3; i++) {
      const f = (p.box * 7 + i * 0.33) % 1, a = -0.3 - f * (PI - 0.6), bx = cos(a) * 8.2, by = sin(a) * 6.6;
      x.poly2([cx, cy - 1.4, cx + bx, cy - 1.4 + by, cx + bx * 0.94 + 0.9, cy - 2.2 + by * 0.9, cx + 0.8, cy - 1.8], i ? 0xe8d8b0 : WHITE);
    }
  else x.poly2([cx, cy - 1.6, cx + 6 * cos(-0.9 + sin(time * 2.2) * 0.12), cy - 1.6 - 2.4 - sin(time * 2.2) * 0.4, cx + 7.4, cy - 3.6], 0xe8d8b0);
  x.glow(cx, cy - 4, 8, c, 0.18 + (p.box > 0 ? 0.3 : 0));
}

// ---------------- feathers ----------------
export function feather(g: Gfx, x: number, y: number, a: number, L: number, w: number, c: number, k = 1, bend = 0.1, rim = 0x8a9ade) {
  const u = cos(a), v = sin(a), P = (f: number, o: number): [number, number] => { const b = bend * L * f * f; return [x + u * L * f - v * (o + b), y + v * L * f + u * (o + b)]; };
  g.poly([...P(-0.03, 0), ...P(0.28, -w * 0.8 - 0.7), ...P(0.72, -w - 0.7), ...P(1.03, 0), ...P(0.72, w + 0.7), ...P(0.28, w * 0.8 + 0.7)], rim, k);
  g.poly([...P(0, 0), ...P(0.28, -w * 0.8), ...P(0.72, -w), ...P(1, 0)], c, k);
  g.poly([...P(0, 0), ...P(1, 0), ...P(0.72, w), ...P(0.28, w * 0.8)], mix(c, 0xa8bcf4, 0.5), k);
}
/** a wing that bends: `pose(l)` is where its arm points, `l` telling how far behind the shoulder's motion a part is
 *  (0 at the shoulder, 1 at the tip, more for the ends of the feathers). Feathers lean to side `s` of the arm.
 *  From `gone` seconds after 0 on it comes apart, the tip first, and the feathers go on with the wind `wx, wy`. */
export function flexWing(g: Gfx, x: number, y: number, s: number, size: number, pose: (l: number) => number, open: number, k: number, warm = 0, gone = -1, wx = 0, wy = 0, seed = 0, dusk = 0) {
  if (k <= 0) return;
  const N = 12, X: number[] = [x], Y: number[] = [y], rim = mix(mix(0x7a8ce0, 0xe0a040, warm), 0x3a4a9c, dusk), shade = mix(0xc8d6ff, 0xffe2a4, warm);
  // the arm: it bows forward to the wrist, then back
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), a = pose(f) - s * (0.62 - 1.25 * f) * (0.45 + 0.55 * open);
    X.push(X[i] + cos(a) * 5.7 * size);
    Y.push(Y[i] + sin(a) * 5.7 * size);
  }
  const at = (f: number): [number, number] => {
    const q = clamp(f, 0, 1) * N, i = Math.min(N - 1, Math.floor(q)), t = q - i;
    return [lerp(X[i], X[i + 1], t), lerp(Y[i], Y[i + 1], t)];
  };
  const row = (n: number, f0: number, f1: number, L0: number, L1: number, w: number, a0: number, a1: number, c0: number, c1: number) => {
    for (let i = 0; i < n; i++) {
      const h = i / (n - 1), f = lerp(f0, f1, h), u = gone - (1 - f) * 0.13 - hash2(i + seed, n) * 0.07;
      const root = pose(f + 0.28), lag = clamp(angDiff(root, pose(f + 0.75)), -0.9, 0.9);
      let [px, py] = at(f), b = root + s * lerp(a0, a1, h) * open, m = k, L = lerp(L0, L1, h) * size;
      if (u > 0) {
        // let go: it keeps the speed it had, rocks, and thins out
        const d = (1 - Math.exp(-3.2 * u)) / 3.2, z = 0.6 + 0.8 * hash2(i, seed + 3);
        px += wx * d * z + (hash2(i, 7 + seed) - 0.5) * 60 * d;
        py += wy * d * z + (hash2(i, 9 + seed) - 0.5) * 60 * d + 26 * u * u;
        b += (hash2(i, 5 + seed) - 0.5) * 7 * u;
        m *= clamp(1 - u / 0.28, 0, 1);
        L *= 1 - 0.55 * clamp(u / 0.28, 0, 1);
      }
      if (m > 0.02) feather(g, px, py, b, L, w * size * (0.7 + 0.3 * open), mix(mix(mix(c0, c1, h), 0xffe0a0, warm), 0x7088d8, dusk), m, 0.13 * s + lag * 0.6, rim);
    }
  };
  // short ones near the body, long fingers of light spread wide at the tip, and one soft row over their roots
  row(6, 0.08, 0.5, 19, 32, 4.6, 1.95, 1.3, shade, 0xe4ecff);
  row(7, 0.58, 1, 42, 56, 4, 1.16, 0.02, 0xeef3ff, WHITE);
  row(7, 0.06, 0.88, 12, 20, 4.4, 1.6, 0.4, 0xf4f7ff, WHITE);
  // the down along the arm, one soft shape
  const m = k * clamp(1 - gone / 0.2, 0, 1);
  if (m > 0) for (const [w, c] of [[5.6, rim], [4, mix(WHITE, 0x8a9ee0, dusk)]] as const) for (let i = 0; i < N; i++) g.beam(X[i], Y[i], X[i + 1], Y[i + 1], w * size * (1 - 0.6 * (i / N)), c, m);
}
/** air dragged along an arc: fullest just behind its head, pointed at both ends. Drawn as light */
export function draught(g: Gfx, x: number, y: number, r: number, head: number, tail: number, w: number, c: number, k: number, sy = 1) {
  if (k <= 0.01 || Math.abs(head - tail) < 0.02) return;
  const n = Math.max(9, Math.ceil(Math.abs(head - tail) * 11)), W = (f: number) => w * 1.5 * f ** 1.5 * Math.sqrt(Math.max(0, 1 - f ** 3));
  for (let i = 0; i < n; i++) {
    const f = i / n, e = (i + 1) / n, a = lerp(tail, head, f), b = lerp(tail, head, e), p = W(f), q = W(e);
    g.poly([x + cos(a) * r, y + sin(a) * r * sy, x + cos(b) * r, y + sin(b) * r * sy, x + cos(b) * (r - q), y + sin(b) * (r - q) * sy, x + cos(a) * (r - p), y + sin(a) * (r - p) * sy], c, k * e, true);
  }
}
export function heldWing(x: Xf, time: number, sheathed: boolean) {
  x.q(-7.2, -1.6, 7.2, 3.2, NAVY); // grip bound in white, a gold ball
  x.q(-6.8, -1.1, 6.6, 2.2, 0x8ea2ea);
  for (let i = 0; i < 3; i++) x.q(-6 + i * 2.1, -1.1, 0.9, 2.2, WHITE);
  x.disc(-8.2, 0, 2.1, NAVY);
  x.disc(-8.2, 0, 1.5, GOLD);
  // the blade is one long feather: shaft, two vanes, slits where the vane has parted
  x.poly2([1, -2.6, 12, -4.2, 22, -3.6, 31, 0.6, 22, 3, 12, 3.4, 1, 2.6], NAVY);
  x.poly2([1.6, -1.8, 12, -3.4, 22, -2.8, 29.6, 0.5, 1.6, 0.2], WHITE);
  x.poly2([1.6, 0.2, 29.6, 0.5, 22, 2.2, 12, 2.6, 1.6, 1.8], PALE);
  for (const [u, h] of [[9, -1], [16, -1], [22, -1], [12.5, 1], [19.5, 1]] as const) x.tri(u, h * 0.5, u + 3, h * 3.6, u + 4.4, h * 3.4, NAVY);
  x.q(1.6, -0.3, 25, 0.8, GOLD_L);
  // a small pair of wings for a guard
  for (const h of [-1, 1])
    for (const [i, L] of [[2, 5], [1, 7.6], [0, 10]] as const) {
      const a = h * (1.9 - i * 0.2), u = cos(a), v = sin(a);
      x.poly2([0.2 + i * 1.7 - v * 1.5, u * 1.5, 0.2 + i * 1.7 + u * L * 0.7 - v * 1.7, v * L * 0.7 + u * 1.7, 0.2 + i * 1.7 + u * (L + 1), v * (L + 1), 0.2 + i * 1.7 + u * L * 0.7 + v * 1.7, v * L * 0.7 - u * 1.7, 0.2 + i * 1.7 + v * 1.5, -u * 1.5], NAVY);
      x.poly2([0.2 + i * 1.7 - v * 0.8, u * 0.8, 0.2 + i * 1.7 + u * L * 0.7 - v, v * L * 0.7 + u, 0.2 + i * 1.7 + u * L, v * L, 0.2 + i * 1.7 + u * L * 0.7 + v, v * L * 0.7 - u, 0.2 + i * 1.7 + v * 0.8, -u * 0.8], i === 1 ? WHITE : GOLD_L);
    }
  x.disc(0.8, 0, 2, NAVY);
  x.disc(0.8, 0, 1.4, GOLD);
  if (!sheathed) x.glow(17, 0, 13, 0x9ab8ff, 0.16 + 0.05 * sin(time * 3));
}

// ---------------- the sword that grows ----------------
/** which sword it is by now: wood, steel, silver, the holy one */
export const FORMS = [1, 6, 12, 20] as const;
export const formOf = (level: number) => (level >= FORMS[3] ? 3 : level >= FORMS[2] ? 2 : level >= FORMS[1] ? 1 : 0);
export const FORM_MUL = [0.8, 1, 1.22, 1.5] as const;
export const FORM_NAME = ['목검', '강철 검', '은빛 검', '성검'] as const;
/** the stage being drawn; shop windows show it full grown */
let drawn = 3;
export function asForm(f: number, draw: () => void) {
  drawn = f;
  draw();
  drawn = 3;
}
export function heldHero(x: Xf, time: number, sheathed: boolean) {
  const f = drawn;
  if (f === 0) {
    // a practice sword cut from a branch
    x.q(-6, -1.5, 6.4, 3, INK);
    x.q(-5.6, -1, 5.6, 2, 0xb08a60);
    x.q(-4.6, -1, 1, 2, 0xe8dcc0);
    x.q(-2.4, -1, 1, 2, 0xe8dcc0);
    x.q(-0.6, -4.4, 2.6, 8.8, INK);
    x.q(-0.2, -4, 1.8, 8, 0x8a5a30);
    x.poly2([1.6, -2.4, 19, -2.2, 22, -0.4, 19.6, 2.2, 1.6, 2.4], INK);
    x.poly2([1.6, -1.7, 18.8, -1.5, 21, -0.4, 1.6, 0], 0xd8a868);
    x.poly2([1.6, 0, 21, -0.4, 19.2, 1.5, 1.6, 1.7], 0xa87440);
    x.q(7, -0.9, 5, 0.6, 0xa87440);
    x.q(13, 0.5, 4, 0.6, 0x7a4c26);
    return;
  }
  const holy = f === 3, L = f === 1 ? 25 : f === 2 ? 27.5 : 31, w = f === 1 ? 2.3 : f === 2 ? 2.5 : 3;
  const metal = f === 1 ? [0xe4ecf4, 0x8a9ab4] : f === 2 ? [WHITE, 0xa4c0ec] : [WHITE, 0x8adcff], trim = f === 1 ? 0xb08040 : f === 2 ? 0xc8d8f0 : GOLD, trimL = f === 1 ? 0xe0b060 : f === 2 ? WHITE : GOLD_L;
  x.q(-7, -1.6, 7.4, 3.2, INK);
  x.q(-6.6, -1.1, 6.6, 2.2, f === 1 ? 0x6a3a24 : 0x2a4aa8);
  for (let i = 0; i < 3; i++) x.q(-5.8 + i * 2, -1.1, 0.8, 2.2, f === 1 ? 0x9a5a38 : 0x5a80e0);
  x.q(-9, -2, 2.6, 4, INK);
  x.q(-8.6, -1.6, 1.8, 3.2, trim);
  // blade: two flats, a groove down the middle in the better ones
  x.poly2([2, -w - 0.8, L - 5, -w - 0.4, L + 1.4, 0, L - 5, w + 0.4, 2, w + 0.8], INK);
  x.poly2([2, -w, L - 5.2, -w + 0.3, L, 0, 2, 0], metal[0]);
  x.poly2([2, 0, L, 0, L - 5.2, w - 0.3, 2, w], metal[1]);
  if (f > 1) x.q(3, -0.5, L - 11, 1, holy ? 0x4ab8ff : 0x7a9ad8);
  // guard: a bar, then a bar with raised ends, then two gold wings round a blue stone
  const G = f === 1 ? 5.2 : f === 2 ? 6.4 : 7.4;
  x.q(-0.8, -G - 0.4, 3.8, G * 2 + 0.8, INK);
  x.q(-0.4, -G, 3, G * 2, trim);
  x.q(-0.4, -G, 3, 1.4, trimL);
  if (f > 1)
    for (const h of [-1, 1]) {
      x.poly2([1, h * (G - 3.4), 7, h * (G + 1.6), 1, h * (G + 1)], INK);
      x.poly2([1.4, h * (G - 2.4), 5.6, h * (G + 0.9), 1.4, h * (G + 0.4)], trimL);
    }
  if (f > 1) {
    const r = holy ? 2.8 : 2.2;
    x.poly2([1.1 - r - 0.7, 0, 1.1, -r - 0.7, 1.8 + r, 0, 1.1, r + 0.7], INK);
    x.poly2([1.1 - r, 0, 1.1, -r, 1.1 + r, 0, 1.1, r], 0x2a6aff);
    x.poly2([1.1 - r * 0.6, -r * 0.2, 1.1, -r * 0.8, 1.1 + r * 0.4, -r * 0.3], 0x9ad8ff);
  }
  if (!sheathed && holy) {
    x.glow(17, 0, 14, 0x6ac8ff, 0.2 + 0.06 * sin(time * 4));
    x.glow(1, 0, 7, GOLD, 0.25);
  }
}
/** a sword made of light, flying or falling: tip at (x, y), pointing along `a`; cols: rim, body, edge */
export function lightSword(g: Gfx, x: number, y: number, a: number, L: number, cols: readonly [number, number, number], k = 1, glow = 1) {
  const u = cos(a), v = sin(a), w = L * 0.085, P = (f: number, o: number): [number, number] => [x + u * f - v * o, y + v * f + u * o];
  const S = (o: number, c: number, kk: number) => {
    g.poly([...P(o, 0), ...P(-L * 0.17, -w - o), ...P(-L * 0.74, -w * 0.86 - o), ...P(-L * 0.74, w * 0.86 + o), ...P(-L * 0.17, w + o)], c, kk);
    g.poly([...P(-L * 0.7 + o, -L * 0.2 - o), ...P(-L * 0.76 - o, -L * 0.17 - o), ...P(-L * 0.79 - o, 0), ...P(-L * 0.76 - o, L * 0.17 + o), ...P(-L * 0.7 + o, L * 0.2 + o)], c, kk);
    g.poly([...P(-L * 0.76, -w * 0.4 - o), ...P(-L - o, -w * 0.4 - o), ...P(-L - o, w * 0.4 + o), ...P(-L * 0.76, w * 0.4 + o)], c, kk);
  };
  if (glow) g.glowLine(...P(0, 0), ...P(-L, 0), L * 0.22 + 4, cols[0], 0.4 * k * glow);
  S(Math.max(1, L * 0.025), cols[0], k);
  S(0, cols[1], k);
  g.poly([...P(-L * 0.03, 0), ...P(-L * 0.18, -w * 0.5), ...P(-L * 0.72, -w * 0.4), ...P(-L * 0.72, 0)], cols[2], k);
  g.poly([...P(-L * 0.71, -L * 0.03), ...P(-L * 0.74, 0), ...P(-L * 0.71, L * 0.03), ...P(-L * 0.68, 0)], cols[2], k);
}
