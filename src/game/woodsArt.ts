// The goblins of the wood, and two that are no goblins at all: a mushroom and an old stump. Those with hands are the
// player's cube again and move on the same springs as the folk of the open country (folkArt.ts). No faces, no black lines.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { beat, belt, block, blow, carry, coat, dagger, ears, edge, figure, palm, rigOf, rigs, spentPose, stars, type Arm, type Fig, type Pose } from './figures';
import { DARTS, DART_T, PIKE_L, ROLL_T, ROOTS, THRUSTS, TURN_T, rootAt, throwGap } from './woods';

const Q = Math.PI / 2, IRON = 0x8a94a8, STEEL = 0xd4dcec, WOOD = 0x8a5a34, WOODL = 0xb8824a, GOLD = 0xffcc50, LEATHER = 0x7a4a30, BONE = 0xfff0d0;
type Tone = (n: number) => number;
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
/** a flat leaf along the way it points */
function leaf(X: Xf, u: number, v: number, L: number, w: number, a: number, c: number, q: Tone) {
  const C = Math.cos(a), S = Math.sin(a), P = (f: number, o: number) => [u + C * f - S * o, v + S * f + C * o];
  X.poly2([...P(-1, 0), ...P(L * 0.4, w + 1), ...P(L + 1.6, 0), ...P(L * 0.4, -w - 1)], edge(q(c)));
  X.poly2([...P(0, 0), ...P(L * 0.4, w), ...P(L, 0), ...P(L * 0.4, -w)], q(c));
  X.poly2([...P(0.6, 0), ...P(L * 0.4, -w), ...P(L * 0.92, 0)], q(mix(c, 0xffffff, 0.28)));
}

/** a bent piece of wood: straight lengths set end to end */
function bent(X: Xf, P: number[], w: number, c: number) {
  for (let i = 0; i + 3 < P.length; i += 2) { const dx = P[i + 2] - P[i], dy = P[i + 3] - P[i + 1], d = Math.hypot(dx, dy) || 1, ux = (dx / d) * w * 0.6, uy = (dy / d) * w * 0.6, nx = (-dy / d) * w, ny = (dx / d) * w; X.poly2([P[i] - ux + nx, P[i + 1] - uy + ny, P[i + 2] + ux + nx, P[i + 3] + uy + ny, P[i + 2] + ux - nx, P[i + 3] + uy - ny, P[i] - ux - nx, P[i + 1] - uy - ny], c); }
}

// ---------------- what they carry ----------------
const pikeArm: Arm = (X, c) => {
  X.q(-20, -1.8, 46, 3.6, edge(c(WOODL))); X.q(-19, -0.9, 45, 1.8, c(WOODL)); X.q(-2, -0.9, 4, 1.8, c(LEATHER)); X.q(22, -2.4, 4, 4.8, c(0xd8484a));
  X.poly2([25, -4.6, 41, 0, 25, 4.6, 28, 0], edge(c(STEEL))); X.poly2([26.4, -3.2, 38.6, 0, 26.4, 3.2, 28.6, 0], c(STEEL)); X.poly2([26.4, -3.2, 38.6, 0, 28.6, 0], c(0xffffff));
};
const wand: Arm = (X, c) => {
  X.q(-13, -1.8, 30, 3.6, edge(c(WOODL))); X.q(-12, -0.9, 28, 1.8, c(WOODL)); for (const [w, k] of [[2.4, 1], [1.4, 0]] as const) for (const o of [-1, 1]) bent(X, [15, 0, 19, o * 5.4, 25, o * 4.6], w, k ? edge(c(WOOD)) : c(0xa06c3e));
  X.disc(22, 0, 4.4, edge(c(0x5af08a))); X.disc(22, 0, 3.4, c(0x5af08a)); X.q(20.6, -2, 2, 2, c(0xffffff));
};
const staff: Arm = (X, c) => {
  X.q(-30, -2.6, 58, 5.2, edge(c(WOODL))); X.q(-29, -1.6, 56, 3.2, c(WOODL)); X.q(-29, -1.6, 56, 1, c(0xe0b070)); for (const u of [-16, -4, 14]) X.q(u, -2.2, 3, 4.4, c(0xd8484a));
  // a crook of living wood round a stone
  for (const [w, k] of [[3.4, 1], [2.2, 0]] as const) for (const o of [-1, 1]) bent(X, [27, 0, 34, o * 10, 44, o * 11.4, 51, o * 6], w, k ? edge(c(WOOD)) : c(0xa06c3e));
  X.poly2([36, 0, 42, -7, 49, 0, 42, 7], edge(c(0xc48aff))); X.poly2([37.6, 0, 42, -5.2, 47.4, 0, 42, 5.2], c(0xc48aff)); X.poly2([37.6, 0, 42, -5.2, 42, 0], c(0xffffff));
};
const club: Arm = (X, c) => {
  X.q(-10, -3, 26, 6, edge(c(WOOD))); X.q(-9, -2, 24, 4, c(WOOD)); X.q(-6, -2, 3, 4, c(WOODL)); X.q(1, -2, 3, 4, c(WOODL)); X.q(-13, -4, 5, 8, edge(c(GOLD))); X.q(-12, -3, 3, 6, c(GOLD));
  X.poly2([14, -5, 26, -11, 50, -13, 55, -8, 55, 8, 50, 13, 26, 11, 14, 5], edge(c(0xa06c3e))); X.poly2([15.4, -4, 26.6, -9.6, 49.4, -11.6, 53.6, -7.4, 53.6, 7.4, 49.4, 11.6, 26.6, 9.6, 15.4, 4], c(0xa06c3e)); X.poly2([17, -3.4, 26.8, -8, 49, -10, 52, -7, 27, -4.6], c(0xd09a5c));
  for (const u of [27, 42]) { X.q(u, -13, 6, 26, edge(c(IRON))); X.q(u + 1, -12, 4, 24, c(IRON)); X.q(u + 1, -12, 4, 4, c(STEEL)); X.q(u + 2, -1.4, 2, 2.8, c(GOLD)); }
};

// ---------------- the figures ----------------
const PIKE: Fig = {
  s: 12.4, sx: 1, sy: 1.2, a: 0xb4e052, b: 0x6c9c34, h: 0xcaf070, arm: pikeArm, both: -11, back: ears(8, 0xa0d044),
  front: (X, w, h, q, m) => {
    X.q(-w, h * 0.16, w * 2, h * 0.84, q(0x3f8a5c)); X.q(-w, h * 0.16, w * 2, 1.4, q(0x74c088)); belt(LEATHER, GOLD)(X, w, h, q);
    // a cap made of one big leaf, its stalk nodding
    const f = m.cape * 5;
    X.poly2([-w - 3, -h + 3, -w + 1, -h - 3, 1, -h - 8, w - 1, -h - 3, w + 3, -h + 3], edge(q(0x3fae5a))); X.poly2([-w - 1.4, -h + 2, -w + 1.6, -h - 2.4, 1, -h - 6.6, w - 1.6, -h - 2.4, w + 1.4, -h + 2], q(0x3fae5a)); X.poly2([-w - 1.4, -h + 2, -w + 1.6, -h - 2.4, 1, -h - 6.6, 1, -h + 2], q(0x72d878));
    X.line2(1, -h - 6, 4 + f, -h - 12, q(0x8a6a34)); X.line2(2, -h - 6, 5 + f, -h - 12, q(0x8a6a34));
  },
};
const THIEF: Fig = {
  s: 11.4, sx: 1.02, sy: 1.1, a: 0xa8d850, b: 0x5e8c34, h: 0xc0e868, arm: dagger, len: [5, 15], off: dagger, smear: 0xe0c0ff,
  back: (X, w, h, q, m) => {
    ears(7, 0x94c444)(X, w, h, q, m);
    // the tails of a scarf, always a little behind
    const c = m.cape * 13, f = Math.sin(m.clock * 13) * 1.4;
    for (const o of [-2.4, 1.4]) { X.poly2([-3, -h * 0.1 + o, 3, -h * 0.1 + o, c + 3, h * 0.5 + o * 2 + f, c - 3, h * 0.5 + 4 + o * 2 + f], edge(q(0xe05a8a))); X.poly2([-2, -h * 0.1 + o, 2, -h * 0.1 + o, c + 2, h * 0.5 + o * 2 + f, c - 2, h * 0.5 + 2.6 + o * 2 + f], q(0xe05a8a)); }
  },
  front: (X, w, h, q, m) => {
    const f = m.cape * 5;
    X.q(-w, h * 0.3, w * 2, h * 0.7, q(0x5c3e9c));
    X.poly2([-w - 2, h * 0.1, -w - 2, -h * 0.7, -w + 1, -h - 3, w - 1, -h - 3, w + 2, -h * 0.7, w + 2, h * 0.1], edge(q(0x7a54c8))); X.poly2([-w - 1, 0, -w - 1, -h * 0.66, -w + 1.6, -h - 2, w - 1.6, -h - 2, w + 1, -h * 0.66, w + 1, 0], q(0x7a54c8)); X.q(-w + 1.6, -h - 2, w * 2 - 3.2, 1.6, q(0xb494f0));
    X.tri(-2, -h - 2, 3, -h - 2, 4 + f, -h - 9, edge(q(0x7a54c8))); X.tri(-1, -h - 1.4, 2.4, -h - 1.4, 3.6 + f, -h - 7, q(0x7a54c8));
    X.q(-w - 2, -h * 0.02, w * 2 + 4, 3.4, edge(q(0xe05a8a))); X.q(-w - 1, -h * 0.02 + 0.6, w * 2 + 2, 2.2, q(0xe05a8a));
  },
};
const HEXER: Fig = {
  s: 11.6, sx: 1, sy: 1.24, a: 0xb0dc58, b: 0x6c9838, h: 0xc8ec74, arm: wand, back: ears(8, 0x9ccc48),
  front: (X, w, h, q, m) => {
    // a gown to the ground and a tall hat with a bent top
    const f = m.cape * 6;
    X.poly2([-w, -h * 0.1, w, -h * 0.1, w + 3, h + 1, -w - 3, h + 1], edge(q(0x2f7a6a))); X.poly2([-w + 1, 0, w - 1, 0, w + 1.6, h, -w - 1.6, h], q(0x2f7a6a)); X.q(-w - 1.4, h - 2.4, w * 2 + 2.8, 1.6, q(0x8af0b0)); X.q(-1, 1, 2, h - 3, q(0x58b094));
    X.q(-w - 5, -h - 1, w * 2 + 10, 4, edge(q(0x256a5e))); X.q(-w - 4, -h, w * 2 + 8, 2, q(0x3a9880));
    X.poly2([-w + 1, -h, w - 1, -h, 4 + f * 0.5, -h - 9, 9 + f, -h - 14, 0 + f * 0.6, -h - 13], edge(q(0x2f7a6a))); X.poly2([-w + 2.4, -h, w - 2.4, -h, 3 + f * 0.5, -h - 8.6, 6.6 + f, -h - 12.4, 0.6 + f * 0.6, -h - 11.8], q(0x2f7a6a)); X.q(-w + 2, -h - 2, w * 2 - 4, 2, q(GOLD));
  },
};
const UGA: Fig = {
  s: 29, sx: 1, sy: 1.26, a: 0xa8d44c, b: 0x567f30, h: 0xc4ea68, arm: staff, len: [30, 50], big: 1.8, smear: 0xe8c8ff, off: undefined,
  back: (X, w, h, q, m) => {
    ears(17, 0x90bf40, true)(X, w, h, q, m);
    // a cloak of leaves, laid row over row
    const c = m.cape * 10;
    for (let r = 2; r >= 0; r--) for (let i = 0; i < 7; i++) { const u = (i - 3) * (w * 0.4 + r * 1.6), v = -h * 0.1 + r * h * 0.36; leaf(X, u + (c * r) / 3, v, 15, 5.4, Q + (i - 3) * 0.07 + Math.sin(m.clock * 3 + i + r) * 0.06, [0x3a9a52, 0x2f8450, 0x276c4c][r], q); }
  },
  front: (X, w, h, q, m) => {
    X.poly2([-w, h * 0.02, w, h * 0.02, w + 3, h + 1, -w - 3, h + 1], edge(q(0x6a3fb0))); X.poly2([-w + 1, h * 0.02, w - 1, h * 0.02, w + 1.8, h, -w - 1.8, h], q(0x6a3fb0)); X.q(-w - 1.6, h - 4, w * 2 + 3.2, 2.4, q(GOLD)); X.q(-3, h * 0.08, 6, h * 0.84, q(0x8a5cd8)); for (let i = 0; i < 3; i++) X.poly2([0, h * 0.2 + i * 5, 2, h * 0.2 + i * 5 + 2, 0, h * 0.2 + i * 5 + 4, -2, h * 0.2 + i * 5 + 2], q(GOLD));
    // beads
    for (let i = 0; i < 9; i++) { const f = (i - 4) / 4, u = f * w * 0.9, v = h * 0.12 - f * f * 4 + 1; X.disc(u, v, 2.8, edge(q(i % 3 ? BONE : 0x5af0b0))); X.disc(u, v, 1.9, q(i % 3 ? BONE : 0x5af0b0)); }
    // the great hat: one broad leaf over another
    const n = m.cape * 6, H = (v: number, W: number, up: number, c: number) => { X.poly2([-W, -h + v, n * 0.4, -h + v - up, W, -h + v, W - 5, -h + v + 3.4, -W + 5, -h + v + 3.4], edge(q(c))); X.poly2([-W + 2.6, -h + v, n * 0.4, -h + v - up + 1.4, W - 2.6, -h + v, W - 6, -h + v + 2.2, -W + 6, -h + v + 2.2], q(c)); X.poly2([-W + 2.6, -h + v, n * 0.4, -h + v - up + 1.4, n * 0.2, -h + v + 1], q(mix(c, 0xffffff, 0.24))); };
    H(4, w + 14, 15, 0x2f8a54); H(-4, w + 5, 14, 0x46ac5c); H(-12, w - 4, 15, 0x7ad468);
    X.poly2([n * 0.4, -h - 34, n * 0.4 + 4, -h - 29, n * 0.4, -h - 24, n * 0.4 - 4, -h - 29], edge(q(0xc48aff))); X.poly2([n * 0.4, -h - 32.4, n * 0.4 + 2.8, -h - 29, n * 0.4, -h - 25.6, n * 0.4 - 2.8, -h - 29], q(0xe4c8ff));
    // charms that hang from the brim
    for (const s of [-1, 1]) { const u = s * (w + 9) + m.cape * 3, v = -h + 8; X.line2(s * (w + 9), v - 3, u, v + 6, q(BONE)); X.poly2([u, v + 5, u + 3, v + 9, u, v + 13, u - 3, v + 9], q(s > 0 ? 0x5af0b0 : 0xff9ac0)); }
  },
};
const WARG: Fig = {
  s: 41, sx: 1.12, sy: 1.06, a: 0x98cc3c, b: 0x4a7828, h: 0xb4e254, arm: club, len: [18, 55], big: 3.4, smear: 0xfff0c0,
  back: (X, w, h, q, m) => {
    // a king's mantle, red with a white border
    const c = m.cape * 14, f = Math.sin(m.clock * 4) * 1.6;
    X.poly2([-w - 3, -h * 0.5, w + 3, -h * 0.5, w + 12 + c, h + 5 + f, -w - 12 + c, h + 5 - f], edge(q(0xf4ecf0))); X.poly2([-w - 2, -h * 0.5, w + 2, -h * 0.5, w + 10.6 + c, h + 3.6 + f, -w - 10.6 + c, h + 3.6 - f], q(0xf4ecf0)); X.poly2([-w - 1, -h * 0.5, w + 1, -h * 0.5, w + 7.6 + c, h - 1.4 + f, -w - 7.6 + c, h - 1.4 - f], q(0xc4304c)); X.poly2([-w - 1, -h * 0.5, -w + 6, -h * 0.5, -w + 2 + c, h - 1.4, -w - 7.6 + c, h - 1.4 - f], q(0xe8506a));
    ears(21, 0x84b834, true)(X, w, h, q, m);
  },
  front: (X, w, h, q, m) => {
    // the ermine collar, the chain of office, a broad belt
    X.q(-w - 2, -h * 0.02, w * 2 + 4, 10, edge(q(0xf4ecf0))); X.q(-w - 1, -h * 0.02 + 1, w * 2 + 2, 8, q(0xf4ecf0)); X.q(-w - 1, -h * 0.02 + 7, w * 2 + 2, 2, q(0xccbccc)); for (let i = 0; i < 6; i++) X.q(-w + 4 + i * ((w * 2 - 10) / 5), -h * 0.02 + 3 + (i & 1) * 2, 2, 3, q(0x7a5a78));
    X.poly2([-12, h * 0.3, 12, h * 0.3, 4, h * 0.3 + 6, -4, h * 0.3 + 6], q(GOLD)); X.poly2([0, h * 0.3 + 2, 6, h * 0.3 + 8, 0, h * 0.3 + 14, -6, h * 0.3 + 8], edge(q(0x4ad890))); X.poly2([0, h * 0.3 + 3.6, 4.4, h * 0.3 + 8, 0, h * 0.3 + 12.4, -4.4, h * 0.3 + 8], q(0x4ad890)); X.poly2([0, h * 0.3 + 3.6, 0, h * 0.3 + 8, -4.4, h * 0.3 + 8], q(0xd0ffe8));
    X.q(-w, h - 7, w * 2, 6, q(0x6a3a28)); for (let i = 0; i < 9; i++) X.q(-w + 2 + i * (w * 0.225), h - 5, 2, 2, q(GOLD));
    // the crown: five broad points, a stone in every one
    const n = m.sqv * 0.6, T = -h - 1 + clamp(n, -2, 2), W = w * 0.82;
    const spike = (u: number, up: number, w0: number, lean: number, c: number) => { X.poly2([u - w0 - 1, T, u + lean, T - up - 2.6, u + w0 + 1, T], edge(q(GOLD))); X.poly2([u - w0, T, u + lean, T - up, u + w0, T], q(c)); X.poly2([u - w0, T, u + lean, T - up, u - w0 * 0.2, T], q(0xfff0a8)); };
    for (const o of [-1, 1]) { spike(o * W * 0.84, 15, W * 0.22, o * 5, GOLD); spike(o * W * 0.44, 18, W * 0.25, o * 2.4, GOLD); X.disc(o * (W * 0.84 + 5), T - 16.4, 2.4, q(0xffffff)); X.disc(o * (W * 0.44 + 2.4), T - 19.4, 2.4, q(0xffffff)); }
    spike(0, 23, W * 0.28, 0, GOLD);
    X.q(-W - 1, T - 5, W * 2 + 2, 8, edge(q(0xe89a30))); X.q(-W, T - 4, W * 2, 6, q(0xf0a83a)); X.q(-W, T - 4, W * 2, 1.6, q(0xfff0a8));
    [0xff5a7a, 0x5ad8ff, 0xff5a7a, 0x5ad8ff, 0xff5a7a].forEach((c, i) => { const u = (i - 2) * W * 0.42; X.poly2([u, T - 4, u + 3, T - 1, u, T + 2, u - 3, T - 1], q(c)); X.q(u - 1, T - 3, 1.4, 1.4, q(0xffffff)); });
    X.disc(0, T - 24, 3.6, edge(q(0xff5a7a))); X.disc(0, T - 24, 2.6, q(0xff5a7a)); X.q(-1.4, T - 25.4, 1.4, 1.4, q(0xffffff));
  },
};

// ---------------- the lesser foes ----------------
/** a spear held level: out: how far it has gone */
const level = (A: number, out: number, r: number, low = 0): Pose => ({ a: A, ha: A + 0.25 * Math.cos(A), hr: r + out, oa: A, or: r, lean: Math.cos(A) * clamp(out * 0.022, -0.2, 0.24), low, sharp: out > 2 });
function pikeman(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const m = rigs.get(e), F = e.face, R = 8, t = e.t;
  let p: Pose = carry(F, R, m?.walk ?? 0);
  p.a = Math.cos(F) >= 0 ? -1.15 : Math.PI + 1.15;
  if (k > 0) p = level(e.atk, -9 * ease.outCubic(k), R, 0.1 * k);
  else if (e.state === 'strike') {
    // drawn back, driven out, held a moment
    const i = t < THRUSTS[0] + 0.16 ? 0 : 1, T = THRUSTS[i], u = t - T, f = u < 0 ? lerp(-9, 21, ease.inCubic(clamp(1 + u / 0.09, 0, 1))) : 21 - 30 * ease.inOutCubic(clamp((u - 0.1) / 0.24, 0, 1)) * (i ? 0.5 : 1);
    p = level(e.atk, f, R, 0.06);
    if (u > -0.05 && u < 0.14) { const q = clamp(1 - u / 0.14, 0, 1), C = Math.cos(e.atk), S = Math.sin(e.atk); for (const o of [-1, 0, 1]) g.line(x + C * (24 - Math.abs(o) * 6) - S * o * 5, y + S * (24 - Math.abs(o) * 6) + C * o * 5, x + C * (PIKE_L - Math.abs(o) * 9) - S * o * 3, y + S * (PIKE_L - Math.abs(o) * 9) + C * o * 3, 0xffffff, 0.75 * q); }
  }
  figure(g, e, x, y, time, PIKE, p, look, grow, wink);
}
function thief(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const m = rigs.get(e), F = e.face, R = 8, live = e.state === 'strike', i = Math.floor(e.sub), u = live ? e.t - DARTS[i] : 0, run = live && u >= 0 && u < DART_T;
  let p: Pose = { ...carry(F, R, m?.walk ?? 0), a: Math.cos(F) >= 0 ? 0.5 : Math.PI - 0.5 };
  if (k > 0) p = { a: e.atk + 2.6, ha: e.atk + 1.5, hr: R, oa: e.atk - 1.5, or: R, low: 0.2 * k, lean: Math.cos(e.atk) * 0.2 * k };
  else if (live) p = i > 1 ? blow(e.atk, 1, 1, clamp((u + 0.02) / 0.2, 0, 1), R, 1.05) : { a: e.atk + 2.7, ha: e.atk + 1.7, hr: R, oa: e.atk - 1.7, or: R, lean: Math.cos(e.atk) * 0.34, low: u < 0 ? 0.2 : -0.14, sharp: true };
  // what the eye still holds of where it was
  if (run || (live && u < DART_T + 0.12 && u > 0)) for (let j = 3; j > 0; j--) { const d = j * 9 * clamp(u / 0.06, 0, 1), a = 0.4 - j * 0.1, X = new Xf(g, x - Math.cos(e.atk) * d, y - Math.sin(e.atk) * d, m?.tilt ?? 0); X.q(-6, -9, 12, 15, 0xa884f0, a); }
  figure(g, e, x, y, time, THIEF, p, look, grow, wink);
}
/** a barrel lying on its side, seen from there: its hoops go round with it */
function cask(g: Gfx, x: number, y: number, r: number, spin: number, tilt: number, q: Tone) {
  const X = new Xf(g, x, y, tilt), w = r * 1.25;
  X.poly2([-w, -r * 0.82, -w * 0.5, -r * 1.05, w * 0.5, -r * 1.05, w, -r * 0.82, w, r * 0.82, w * 0.5, r * 1.05, -w * 0.5, r * 1.05, -w, r * 0.82], edge(q(0xb87a42)));
  for (let i = 0; i < 6; i++) { const v = -Math.cos((((spin * 0.32 + i / 6) % 1) + 1) % 1 * Math.PI) * r * 0.94, nx = -Math.cos(Math.min(1, (((spin * 0.32 + i / 6) % 1) + 1) % 1 + 1 / 6) * Math.PI) * r * 0.94; X.q(-w + 1, v, w * 2 - 2, Math.max(1, nx - v - 0.8), q(mix(i & 1 ? 0xc88a4c : 0xb87a42, 0xffe0a8, clamp(-v / r, 0, 1) * 0.4))); }
  for (const u of [-w * 0.62, w * 0.62 - 3]) { X.q(u, -r * 1.02, 3.4, r * 2.04, edge(q(IRON))); X.q(u + 0.7, -r * 0.98, 2, r * 1.96, q(IRON)); X.q(u + 0.7, -r * 0.7, 2, 3, q(STEEL)); }
}
function barrel(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', F = live || k > 0 ? e.atk : e.face, q = toned(look, wink), s = Math.cos(F) >= 0 ? 1 : -1, m = rigOf(e, x, y, time, { a: 0, ha: Q, hr: 8, oa: Q, or: 8, low: 0 }), r = 9 * grow;
  const rolls = live && (e.t < ROLL_T + 0.05 || e.t > ROLL_T + TURN_T - 0.08), tuck = k > 0 ? clamp(k * 1.8, 0, 1) : live ? 1 : e.state === 'recover' ? 1 - clamp(e.t / 0.3, 0, 1) : 0;
  if (rolls) {
    const b = Math.abs(Math.sin(e.t * 17)) * 2;
    cask(g, x, y - b, r, e.t * 9 * s, Math.sin(e.t * 17) * 0.12 + (Math.abs(Math.cos(F)) < 0.5 ? 0.25 * s : 0), q);
    for (let i = 0; i < 3; i++) { const o = (i - 1) * 6, d = 16 + i * 4; g.line(x - Math.cos(F) * d - Math.sin(F) * o, y - Math.sin(F) * d + Math.cos(F) * o, x - Math.cos(F) * (d + 13) - Math.sin(F) * o, y - Math.sin(F) * (d + 13) + Math.cos(F) * o, 0xffffff, 0.55); }
    return;
  }
  // standing up: ears and the top of a head over the rim, feet under it, hands on the hoops
  const v = clamp(Math.hypot(m.vx, m.vy) / 40, 0, 1), hop = Math.abs(Math.sin(m.walk * 1.3)) * 2.4 * v, shake = k > 0.3 ? Math.sin(time * 46) * 0.8 * k : 0, X = new Xf(g, x + shake, y - hop, m.tilt + Math.sin(m.walk * 1.3) * 0.1 * v), w = r, h = r * 1.15 * (1 - m.sq * 0.6);
  for (const o of [-1, 1]) { const u = Math.max(0, Math.sin(m.walk * 1.3 + (o > 0 ? Math.PI : 0))) * 3 * v * (1 - tuck); X.q(o * 4.6 - 2.6, h - 2 - u, 5.2, 6 * (1 - tuck), edge(q(0x6c9c34))); X.q(o * 4.6 - 1.8, h - 2 - u, 3.8, 5 * (1 - tuck), q(0xacdc4c)); }
  if (tuck < 1) { const H = new Xf(g, x + shake, y - hop - h - 3 + tuck * 12, m.tilt); ears(7, 0x9ccc42)(H, 6, 5, q, m); block(H, 7, 6.6, q(0xacdc4c), q(0x6c9c34)); H.q(-6, -5.6, 12, 2.4, q(0xe0a83a)); }
  X.poly2([-w * 0.84, -h, w * 0.84, -h, w * 1.06, -h * 0.4, w * 1.06, h * 0.4, w * 0.84, h, -w * 0.84, h, -w * 1.06, h * 0.4, -w * 1.06, -h * 0.4], edge(q(0xb87a42)));
  X.poly2([-w * 0.76, -h + 1, w * 0.76, -h + 1, w * 0.96, -h * 0.4, w * 0.96, h * 0.4, w * 0.76, h - 1, -w * 0.76, h - 1, -w * 0.96, h * 0.4, -w * 0.96, -h * 0.4], q(0xb87a42)); X.q(-w * 0.72, -h + 2, w * 0.36, h * 2 - 4, q(0xdca468)); X.q(-w * 0.1, -h + 2, 1.2, h * 2 - 4, q(0x94602f)); X.q(w * 0.46, -h + 2, 1.2, h * 2 - 4, q(0x94602f));
  for (const o of [-0.62, 0.36]) { X.q(-w * 1.04, h * o, w * 2.08, 3.6, edge(q(IRON))); X.q(-w, h * o + 0.7, w * 2, 2.2, q(IRON)); X.q(-w * 0.7, h * o + 0.7, 4, 2.2, q(STEEL)); }
  X.q(-w * 0.86, -h - 0.6, w * 1.72, 2.4, q(0xe8b878));
  if (tuck < 0.6) for (const o of [-1, 1]) palm(new Xf(g, ...X.pt(o * (w + 1), -h * 0.1 + Math.sin(m.walk + o) * v), m.tilt), 2.6, q(0xc4ec6a));
}
function hexer(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const m = rigs.get(e), F = e.face, s = Math.cos(F) >= 0 ? 1 : -1, R = 8, live = e.state === 'strike';
  const p: Pose = k > 0 ? { a: -Q + s * 0.3 + Math.sin(time * 9) * 0.25, ha: -Q + s * 0.6, hr: R + 4, oa: -Q - s * 0.8, or: R + 2, low: -0.06 } : live ? { a: e.atk, ha: e.atk, hr: R + 5, oa: Q - s, or: R, lean: s * 0.2, low: 0.1 } : { ...carry(F, R, m?.walk ?? 0), a: -Q + s * 0.25 };
  const M = figure(g, e, x, y, time, HEXER, p, look, grow, wink), hx = x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * 22, hy = y + Math.sin(M.ha) * M.hr + Math.sin(M.a) * 22 - 2, L = k > 0 ? k : live ? 1 - clamp(e.t / 0.35, 0, 1) : 0.12;
  g.glow(hx, hy, 9 + L * 16, 0x5aff8a, 0.25 + L * 0.7);
  // sparks drawn in to the stone
  if (k > 0) for (let i = 0; i < 6; i++) { const f = (time * 1.6 + i / 6) % 1, a = i * 1.1 + time * 3, d = (1 - f) * 18; g.rect(Math.round(hx + Math.cos(a) * d), Math.round(hy + Math.sin(a) * d), f > 0.6 ? 1 : 2, f > 0.6 ? 1 : 2, i & 1 ? 0xffffff : 0x9affb8, f); }
}
function shroom(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0 }), q = toned(look, false), live = e.state === 'strike', beatN = Math.max(0, Math.sin(e.bob * 0.55 + e.id)), b = live ? ease.outBack(clamp(e.t / 0.16, 0, 1)) : 0;
  // it swells as it holds its breath, then lets everything out
  const fat = k > 0 ? 1 + k * 0.32 + (k > 0.6 ? Math.sin(time * 40) * 0.05 : 0) : live ? 1.3 - b * 0.55 + ease.outCubic(clamp((e.t - 0.16) / 0.3, 0, 1)) * 0.25 : 1, sq = m.sq * 0.7 + (live ? 0.22 * (1 - clamp(e.t / 0.4, 0, 1)) : 0) - (e.state === 'chase' ? beatN * 0.12 - 0.04 : 0);
  const r = 9.6 * grow, up = e.state === 'chase' ? beatN * 5 : 0, X = new Xf(g, x, y - up, m.tilt * 0.8), W = r * 1.18 * fat * (1 + sq), H = r * 0.98 * fat * (1 - sq), T = 4 - H * 0.12, c = 0xf0584e;
  X.q(-5.6, T - 3, 11.2, 12, edge(q(0xf4e0c0))); X.q(-4.6, T - 3, 9.2, 11, q(0xf4e0c0)); X.q(-4.6, T - 3, 3, 11, q(0xffffff)); X.q(-6.6, T + 6, 13.2, 3.4, edge(q(0xe0c49c))); X.q(-5.6, T + 6, 11.2, 2.4, q(0xe0c49c));
  const cap = (d: number) => [-W - d, T, -W * 0.94 - d, T - H * 0.62, -W * 0.52, T - H * 1.12 - d, W * 0.52, T - H * 1.12 - d, W * 0.94 + d, T - H * 0.62, W + d, T, W * 0.8 + d * 0.5, T + 3 + d, -W * 0.8 - d * 0.5, T + 3 + d];
  X.poly2(cap(1), edge(q(c))); X.poly2(cap(0), q(wink ? 0xff9a80 : c)); X.poly2([-W * 0.86, T - H * 0.6, -W * 0.48, T - H * 1.04, W * 0.4, T - H * 1.04, W * 0.2, T - H * 0.84, -W * 0.5, T - H * 0.76], q(0xff8a76)); X.q(-W * 0.8, T + 0.6, W * 1.6, 2.2, q(0xffd8c0));
  for (const [u, v, s] of [[-0.1, -0.72, 0.2], [0.58, -0.42, 0.15], [-0.66, -0.3, 0.13], [0.24, -0.24, 0.1], [0.42, -0.94, 0.09]] as const) X.disc(W * u, T + H * v, Math.max(1.4, r * s * fat), q(0xfff6ec));
  for (let i = 0; i < 3 && k > 0; i++) g.px(x + Math.sin(time * 7 + i * 2) * W, y - H - ((time * 14 + i * 6) % 12), 0xf4c0ff);
}
function ent(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  // an old stump with a young crown; its arms are roots
  const live = e.state === 'strike', F = live || k > 0 ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, up = k > 0 ? ease.outCubic(k) : live ? 1 - ease.outCubic(clamp((e.t + 0.02) / 0.1, 0, 1)) : 0, sunk = live ? clamp((e.t - 0.02) / 0.08, 0, 1) * (1 - ease.inOutCubic(clamp((e.t - 0.5) / 0.25, 0, 1))) : 0;
  const low = live ? 0.16 : -0.08 * k, m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low, lean: live ? s * 0.16 : -s * 0.1 * k }), q = toned(look, wink), v = clamp(Math.hypot(m.vx, m.vy) / 26, 0, 1), sway = Math.sin(m.walk * 1.6) * v;
  const w = 10.5 * grow * (1 + m.sq * 0.6), h = 14 * grow * (1 - m.sq * 0.8), X = new Xf(g, x, y + 2 - Math.abs(sway) * 1.6, m.tilt + sway * 0.05), bark = 0xa8744a;
  for (let i = -1; i < 2; i++) { const u = i * 7.4 + sway * (i ? i : 1) * 1.6; X.poly2([u - 4, h * 0.7, u + 4, h * 0.7, u + 6.4 + i * 3, h + 3.4, u - 6.4 + i * 3, h + 3.4], edge(q(0x8a5a3a))); X.poly2([u - 3, h * 0.7, u + 3, h * 0.7, u + 4.8 + i * 3, h + 2.4, u - 4.8 + i * 3, h + 2.4], q(0x8a5a3a)); }
  const arm = (o: number, front: boolean) => {
    const rest = Q - o * (0.75 + sway * 0.2), aim = -Q + o * (0.5 - (o === s ? 0.2 : 0)), a0 = up > 0 ? lerp(rest, o > 0 ? aim : aim, up) : rest, a = sunk > 0 ? F + o * 0.35 : a0, d = sunk > 0 ? 17 + sunk * 5 : 17 + up * 5, [sx, sy] = X.pt(o * (w - 1), -h * 0.15), ex = x + Math.cos(a) * d + (sunk > 0 ? 0 : o * 6), ey = y + Math.sin(a) * d * 0.95 + (sunk > 0 ? 7 : 0);
    const b = Math.atan2(ey - sy, ex - sx), L = Math.hypot(ex - sx, ey - sy), c = front ? bark : 0x8a5a3a;
    g.quad(sx, sy, b, -2, -4, L + 2, 8, edge(q(c))); g.quad(sx, sy, b, -1, -3, L, 6, q(c)); g.quad(sx, sy, b, -1, -3, L, 2, q(mix(c, 0xffffff, 0.3)));
    const H = new Xf(g, ex, ey, b); H.q(-4, -6, 11, 12, edge(q(c))); H.q(-3, -5, 9, 10, q(c)); H.q(-3, -5, 9, 2.4, q(mix(c, 0xffffff, 0.35))); for (const t of [-3.4, 0, 3.4]) { H.q(6, t - 1.7, 6, 3.4, edge(q(c))); H.q(6, t - 0.9, 5, 1.8, q(mix(c, 0xffffff, 0.12))); }
  };
  arm(-s, false);
  X.poly2([-w - 1, -h, w + 1, -h, w * 0.88, 0, w + 3, h + 1, -w - 3, h + 1, -w * 0.88, 0], edge(q(bark))); X.poly2([-w, -h + 1, w, -h + 1, w * 0.8, 0, w + 1.6, h, -w - 1.6, h, -w * 0.8, 0], q(bark)); X.poly2([-w, -h + 1, -w * 0.4, -h + 1, -w * 0.3, 0, -w * 0.5, h, -w - 1.6, h, -w * 0.8, 0], q(0xc89660));
  for (const [u, a, b] of [[-1, -0.7, 0.5], [3.6, -0.3, 0.9], [6.6, -0.8, 0.1]] as const) X.q(u * grow, h * a, 1.5, h * (b - a), q(0x7c4e34)); X.q(-w * 0.9, h * 0.35, w * 0.8, 3, q(0x6ab050)); X.q(-w * 0.7, h * 0.35 + 3, w * 0.36, 2, q(0x6ab050));
  // the crown shakes after every step
  const J = clamp(m.sqv * 0.7 + sway * 1.4, -4, 4);
  for (const [u, v0, r, c] of [[-10, -4, 8, 0x2f8a50], [10, -3, 8, 0x2f8a50], [0, -9, 11, 0x2f8a50]] as const) X.disc(u * grow + J * 0.4, -h + v0, r * grow + 1.2, edge(q(c)));
  for (const [u, v0, r, c] of [[-10, -4, 8, 0x3a9c52], [10, -3, 8, 0x3a9c52], [0, -9, 11, 0x3a9c52], [-11, -7, 4.6, 0x72cc5e], [-2, -13, 6.4, 0x72cc5e], [9, -6, 4, 0x72cc5e], [-4, -16, 2.8, 0xb4f080]] as const) X.disc(u * grow + J * (v0 < -8 ? 0.8 : 0.4), -h + v0, r * grow, q(c));
  leaf(X, 3 + J, -h - 17 * grow, 9, 3.4, -0.7 + J * 0.05, 0xa4e46a, q);
  arm(s, true);
  // roots break the ground, one after another
  if (live) for (let i = 0; i < ROOTS.length; i++) {
    const f = rootUp(e, i), [rx, ry] = rootAt(e, i), ox = rx - e.x + x, oy = ry - e.y + y;
    if (f <= 0.02) continue;
    g.ellipse(ox, oy + 2, 13 * f, 7 * f, 0x4a3226, 0.8, true);
    for (const [u, l, L] of [[-7, -3, 15], [7, 3, 17], [0, -1, 26]] as const) { g.tri(ox + u - 5, oy + 5, ox + u + 5, oy + 5, ox + u + l, oy + 4 - L * f - 2, edge(q(bark))); g.tri(ox + u - 3.8, oy + 4, ox + u + 3.8, oy + 4, ox + u + l, oy + 4 - L * f, q(bark)); g.tri(ox + u - 3.8, oy + 4, ox + u - 0.6, oy + 4, ox + u + l, oy + 4 - L * f, q(0xd0a070)); }
  }
}
export function drawWoods(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  switch (e.type) {
    case 'pike': return pikeman(g, e, x, y, k, time, look, wink, grow);
    case 'thief': return thief(g, e, x, y, k, time, look, wink, grow);
    case 'barrel': return barrel(g, e, x, y, k, time, look, wink, grow);
    case 'hexer': return hexer(g, e, x, y, k, time, look, wink, grow);
    case 'shroom': return shroom(g, e, x, y, k, time, look, wink, grow);
    case 'ent': return ent(g, e, x, y, k, time, look, wink, grow);
  }
}
/** how far a root is up */
const rootUp = (e: Enemy, i: number) => { const u = e.t - ROOTS[i]; return u < 0 ? 0 : ease.outBack(clamp(u / 0.09, 0, 1)) * (1 - ease.inCubic(clamp((u - 0.2) / 0.2, 0, 1))); };

// ---------------- the two that count ----------------
/** a throw while a game is on: the arm goes back and lets go as guardCd runs out */
function thrown(e: Enemy, F: number, R: number, p: Pose): Pose {
  const gap = throwGap(e), c = e.guardCd;
  if (!gap || e.t > e.tx - 0.9) return p;
  if (e.sub && gap - c < 0.2) return blow(F, 1, 1, clamp((gap - c + 0.05) / 0.2, 0, 1), R, 0.95);
  return c < 0.5 ? blow(F, 1, clamp(1 - c / 0.5, 0, 1), 0, R, 0.95) : p;
}
export const uga: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), P = e.pattern, t = e.t, F = e.face, R = 21, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4;
  const stand: Pose = { ...carry(F, R, m?.walk ?? 0), a: -Q + s * 0.12 }, high: Pose = { a: -Q + s * 0.15 + Math.sin(time * 3) * 0.08, ha: -Q + s * 0.75, hr: R + 7, oa: -Q - s * 0.8 + Math.sin(time * 5) * 0.15, or: R + 6, low: -0.05 };
  let p = stand, lit = 0.25;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) { p = high; lit = 1; }
  else if (k > 0) { p = blow(F, 1, k, 0, R); lit = k; }
  else if (live && P === 1) { const b = Math.sin((t / 0.24) * Math.PI); p = { a: -Q + s * 0.1, ha: Q - s * (0.6 + b * 0.3), hr: R + 2 + b * 3, oa: -Q - s * (0.9 + b * 0.5), or: R + 6, low: b * 0.1, lean: Math.sin((t / 0.48) * Math.PI) * 0.14 }; lit = 0.5; }
  else if (live && P === 2) { p = { a: -Q, ha: Q - s * 0.4, hr: R - 2, oa: Q + s * 0.5, or: R - 2 }; lit = 0.6; }
  else if (live) { p = thrown(e, F, R, high); lit = 0.75; }
  const M = figure(g, e, Math.round(x), y, time, UGA, p, look, 1, wink);
  void hurt;
  const hx = x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * 42, hy = y + Math.sin(M.ha) * M.hr * 0.9 + Math.sin(M.a) * 42;
  g.glow(hx, hy, 16 + lit * 18, 0xc48aff, 0.25 + lit * 0.6);
  if (!open) for (let i = 0; i < 5; i++) { const a = time * 1.7 + (i * TAU) / 5, d = 10 + 3 * Math.sin(time * 3 + i); g.rect(Math.round(hx + Math.cos(a) * d) - 1, Math.round(hy + Math.sin(a) * d) - 1, 2, 2, i & 1 ? 0x8affc0 : 0xf0dcff, 0.4 + lit * 0.6); }
  coat(g, e, x, y, 46, 0xc48aff, time, open);
  if (open) stars(g, x, y - 46, time);
};
export const warg: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), P = e.pattern, t = e.t, F = e.face, R = 30, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = e.phase ? 1 : 0;
  const up: Pose = { a: -Q + s * 0.25, ha: -Q + s * 0.7, hr: R + 8, oa: -Q - s * 0.7, or: R + 4, low: -0.06 };
  let p: Pose = carry(F, R, m?.walk ?? 0);
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) p = up;
  else if (k > 0) p = blow(F, 1, k, 0, R);
  else if (live && (P === 1 || P === 2)) {
    // every throw of the die, and every mark he makes, comes down with the club
    const v = P === 1 ? [2.7, 2.3][q] : [2, 1.65][q], lead = P === 1 ? 0.9 : 1, at = Array.from({ length: 6 }, (_, j) => lead + j * v + 0.04);
    p = thrown(e, F, R, beat(P === 1 ? Q - s * 0.4 : Q - s * 0.2, t, at, R, 0.6, 1.02));
  } else if (live && P === 4) p = { a: -Q + Math.sin(time * 7) * 0.5, ha: -Q + s * 0.6, hr: R + 6, oa: -Q - s * (0.7 + Math.sin(time * 14) * 0.25), or: R + 4, low: Math.sin(time * 14) * 0.05 };
  else if (live) p = thrown(e, F, R, { ...carry(F, R, m?.walk ?? 0), oa: Q + s * (0.6 + Math.sin(time * 5) * 0.4), or: R + 2 });
  figure(g, e, Math.round(x), y, time, WARG, p, look, 1, wink);
  void hurt;
  g.glow(x, y - 34, 30, 0xffd870, 0.12 + pulse(time, 2.4) * 0.12);
  coat(g, e, x, y, 56, 0xffb840, time, open);
  if (open) stars(g, x, y - 50, time);
};
