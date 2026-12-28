// The goblins of the wood, and two that are no goblins at all: a mushroom and an old maple. Those with hands are the
// player's cube again and move on the same springs as the folk of the open country (folkArt.ts). No faces, no black lines.
import { Gfx, Xf } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { belt, block, blow, carry, coat, dagger, ears, edge, figure, hew, palm, rigOf, rigs, spentPose, stars, type Arm, type Fig, type Pose } from './figures';
import { doing } from './blows';
import { BACK, BAT, BREW, CAPE, CROWS, PINS, POUND, PULL, PULL_D, SACK, SERPENT, TOPPLE, TREE, WHIP, WHIP_HALF, sackAt, treeAt, whipAt } from './wilds';
import { DARTS, DART_T, PIKE_L, ROLL_T, ROOTS, THRUSTS, TURN_T, rootAt } from './woods';

const Q = Math.PI / 2, IRON = 0x8a94a8, STEEL = 0xd4dcec, WOOD = 0x8a5a34, WOODL = 0xb8824a, GOLD = 0xffcc50, LEATHER = 0x7a4a30, BONE = 0xfff0d0;
type Tone = (n: number) => number;
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
/** a flat leaf along the way it points */
export function leaf(X: Xf, u: number, v: number, L: number, w: number, a: number, c: number, q: Tone) {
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
export const club: Arm = (X, c) => {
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
/** a living branch: it bends and thins from one end to the other, lit from above */
type Limb = [number, number, number, number, number, number, number, number];
function limb(g: Gfx, [x0, y0, x1, y1, x2, y2, w0, w1]: Limb, c: number, q: Tone, part = 0) {
  const n = Math.max(3, Math.ceil((Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1)) / Math.max(1.8, (w0 + w1) * 0.42)));
  const go = (grow: number, sc: number, dx: number, dy: number, col: number) => { for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; g.disc(u * u * x0 + 2 * u * t * x1 + t * t * x2 + dx, u * u * y0 + 2 * u * t * y1 + t * t * y2 + dy, Math.max(0.7, lerp(w0, w1, t) * sc + grow), col); } };
  if (part !== 2) go(1.1, 1, 0, 0, edge(q(c)));
  if (part !== 1) { go(0, 1, 0, 0, q(c)); if (w0 > 2.6) go(-0.2, 0.34, -w0 * 0.36, -w0 * 0.3, q(mix(c, 0xffe0b0, 0.34))); }
}
const BARK = 0x9a6842, BARKD = 0x744a34, FALL = [0xb8502e, 0xdc7a34, 0xf4a844, 0xffd67a];
/** the clumps of its crown: where, how big. They overlap, wider than tall, heavier to one side */
const CLUMPS: [number, number, number][] = [[-17, 0, 5.8], [16, -4, 6.2], [-7, -9, 7.4], [6, -11, 7.6], [-1, -17, 5.6], [-22, 5, 3.4], [22, 1, 3.2]];
/** the crown is drawn once for every way it can lean and stir, and kept: there may be many of these about */
interface Crown { w: number; h: number; ox: number; oy: number; px: Uint32Array }
const crowns = new Map<number, Crown>();
function crownOf(z: number, lean: number, stir: number): Crown {
  const key = z * 1000 + (lean + 4) * 10 + stir, had = crowns.get(key);
  if (had) return had;
  if (crowns.size > 240) crowns.clear();
  const Z = z / 20, w = Math.ceil(62 * Z) + 12, h = Math.ceil(44 * Z) + 8, t = new Gfx(w, h), ox = w >> 1, oy = Math.ceil(28 * Z) + 4, X = new Xf(t, 0, 0, 0);
  t.clear(0); t.ox = ox; t.oy = oy;
  const at = (i: number): [number, number, number] => { const [u, v, r] = CLUMPS[i]; return [u * Z + lean * (0.5 - v * 0.04) + Math.sin((stir * TAU) / 6 + i * 1.9) * 0.5, v * Z + Math.abs(lean) * 0.2 * (i & 1), r * Z]; };
  const rim = (i: number, extra: number, c: number) => { const [u, v, r] = at(i); X.disc(u, v, r + extra, c); for (let n = 0; n < 9; n++) { const a = (n * TAU) / 9 + i * 0.7, R = r * (0.86 + ((n * 7 + i * 3) % 5) * 0.045); X.disc(u + Math.cos(a) * R, v + Math.sin(a) * R * 0.9, 2 * Z + extra, c); } };
  for (let i = 0; i < CLUMPS.length; i++) rim(i, 1.1, edge(FALL[0]));
  for (let i = 0; i < CLUMPS.length; i++) rim(i, 0, FALL[0]);
  for (let i = 0; i < CLUMPS.length; i++) { const [u, v, r] = at(i); X.disc(u - r * 0.14, v - r * 0.24, r * 0.82, FALL[1]); for (let n = 0; n < 4; n++) { const a = Math.PI * (0.05 + n * 0.3) + i; X.disc(u - r * 0.14 + Math.cos(a) * r * 0.74, v - r * 0.24 + Math.sin(a) * r * 0.66, 1.5 * Z, FALL[n & 1]); } }
  // light on the upper leaves: small strokes, not round spots
  for (let i = 0; i < 5; i++) { const [u, v, r] = at(i); for (let n = 0; n < 7; n++) { const a = -Math.PI * (0.18 + ((n * 0.37 + i * 0.21) % 0.72)), R = r * (0.25 + ((n * 5 + i) % 4) * 0.16), X0 = u - r * 0.2 + Math.cos(a) * R, Y0 = v - r * 0.2 + Math.sin(a) * R; X.q(X0, Y0, 3 * Z, 1.5 * Z, FALL[2]); X.q(X0 + 1, Y0 - 1.2, 1.7 * Z, 1.3 * Z, n % 3 ? FALL[2] : FALL[3]); } }
  const c = { w, h, ox, oy, px: Uint32Array.from(t.col) };
  crowns.set(key, c);
  return c;
}
function crown(g: Gfx, [x, y]: number[], grow: number, lean: number, time: number, q: Tone) {
  const c = crownOf(Math.max(4, Math.round(grow * 20)), Math.round(lean), Math.floor(time * 1.5) % 6), x0 = Math.round(x + g.ox) - c.ox, y0 = Math.round(y + g.oy) - c.oy;
  let was = 0, now = 0;
  for (let v = Math.max(0, -y0); v < Math.min(c.h, g.h - y0); v++) for (let u = Math.max(0, -x0); u < Math.min(c.w, g.w - x0); u++) {
    const p = c.px[v * c.w + u];
    if (!p) continue;
    if (p !== was) { was = p; now = q(p); }
    g.col[(y0 + v) * g.w + x0 + u] = now;
  }
}
function ent(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  // an old maple that has pulled its roots out and walks on them; its arms are boughs
  const live = e.state === 'strike', F = live || k > 0 ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, up = k > 0 ? ease.outCubic(k) : live ? 1 - ease.outCubic(clamp((e.t + 0.02) / 0.1, 0, 1)) : 0, sunk = live ? clamp((e.t - 0.02) / 0.08, 0, 1) * (1 - ease.inOutCubic(clamp((e.t - 0.5) / 0.25, 0, 1))) : 0;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: live ? 0.16 : -0.08 * k, lean: live ? s * 0.16 : -s * 0.1 * k }), q = toned(look, wink), v = clamp(Math.hypot(m.vx, m.vy) / 26, 0, 1), step = m.walk * 1.6, sway = Math.sin(step) * v, Z = grow;
  const X = new Xf(g, x, y + 2 - Math.abs(sway) * 1.4, m.tilt + sway * 0.05), breath = Math.sin(time * 1.7 + e.id) * 0.5, foot = y + 17 * Z;
  // roots for feet: each is lifted, set down further on and drags the rest along
  const root = (i: number) => {
    const o = [-1, 1, -0.5, 0.56][i], lift = Math.max(0, Math.sin(step + [0, Math.PI, Math.PI * 1.2, 0.5][i])) * v, reach = Math.cos(step + [0, Math.PI, Math.PI * 1.2, 0.5][i]) * 3 * v, [a, b] = X.pt(o * 5 * Z, 7 * Z), ex = x + o * 18 * Z + reach * s, ey = foot + (i > 1 ? 2.4 : -2) - lift * 4;
    limb(g, [a, b, x + o * 9 * Z + reach * s * 0.4, foot - 1.5 * Z - lift * 3, ex, ey, 4 * Z, 1], i < 2 ? BARKD : BARK, q);
    limb(g, [lerp(a, ex, 0.62), lerp(b, ey, 0.72), ex - o * 3, ey - 1, ex - o * 4.5, ey + 2, 1.9 * Z, 0.7], i < 2 ? BARKD : BARK, q);
  };
  const arm = (o: number, front: boolean) => {
    // shoulder, elbow and wrist; the bough always bends outward at the elbow
    const [sx, sy] = X.pt(o * 4.5 * Z, -5 * Z), c = front ? BARK : BARKD, sw = sway * o * 2.4, R = sunk > 0 ? 1 : up;
    const rest = [x + o * 23 * Z, y + (o === s ? 4 : 1) * Z + sw + breath], high = [x + o * 11 * Z, y - 27 * Z], hit = [x + Math.cos(F) * 21 * Z + o * 5 * Math.abs(Math.sin(F)) , y + Math.sin(F) * 17 * Z + 9 * Z + (o === s ? 1 : -3)];
    const T = sunk > 0 ? [lerp(high[0], hit[0], sunk), lerp(high[1], hit[1], sunk)] : [lerp(rest[0], high[0], up), lerp(rest[1], high[1], up)];
    const bend = sunk > 0 ? [lerp(sx, T[0], 0.55) + o * 5 * (1 - Math.abs(Math.cos(F))), Math.min(sy, T[1]) - 5 * Z] : [x + o * lerp(15, 20, R) * Z, y + lerp(-10, -9, R) * Z + sw * 0.5];
    const f = Math.atan2(T[1] - bend[1], T[0] - bend[0]), curl = sunk > 0 ? 0.1 : 0.3 - up * 0.12;
    limb(g, [sx, sy, bend[0], bend[1], T[0], T[1], 3.3 * Z, 1.5 * Z], c, q);
    // a side shoot with leaves on it, then the twigs it has for fingers
    const mx = lerp(bend[0], T[0], 0.18), my = lerp(bend[1], T[1], 0.18) - 1;
    limb(g, [mx, my, mx + o * 3, my - 3, mx + o * 4, my - 6, 1.4, 0.7], c, q);
    { const L = new Xf(g, mx + o * 4, my - 6, 0); leaf(L, 0, 0, 7, 2.6, -Q + o * 0.9, FALL[2], q); leaf(L, 0, 0, 6, 2.4, -Q - o * 0.3, FALL[1], q); }
    const twigs = [-1, 1, 0].map((n): Limb => { const a = f + n * 0.85, b = a - n * curl * 1.4, l = (n ? 8 : 9.5) * Z; return [T[0], T[1], T[0] + Math.cos(a) * l * 0.6, T[1] + Math.sin(a) * l * 0.6, T[0] + Math.cos(b) * l, T[1] + Math.sin(b) * l, 1.1 * Z, 0.6]; });
    for (const w of twigs) limb(g, w, c, q, 1); for (const w of twigs) limb(g, w, mix(c, 0xffe0b0, 0.16), q, 2);
  };
  // leaves at the back, in the shade of the rest
  for (const [u, w, r0] of [[-9, -19, 6], [0, -20, 7], [9, -21, 6]] as const) { X.disc(u * Z, w * Z, r0 * Z + 1.1, edge(q(0x8e3e2c))); } for (const [u, w, r0] of [[-9, -19, 6], [0, -20, 7], [9, -21, 6]] as const) X.disc(u * Z, w * Z, r0 * Z, q(0x8e3e2c));
  root(0); root(1);
  arm(-s, false);
  // the trunk leans a little, broad at the foot, and forks into boughs that vanish in the leaves
  const [bx, by] = X.pt(0, 8 * Z), [cx, cy] = X.pt(-2.5 * Z, -1 * Z), [tx, ty] = X.pt(1 * Z, -13 * Z), forks: Limb[] = [[...X.pt(0, -8 * Z), ...X.pt(-6 * Z, -14 * Z), ...X.pt(-15 * Z, -19 * Z), 3.2 * Z, 1.6 * Z] as Limb, [...X.pt(1 * Z, -8 * Z), ...X.pt(6 * Z, -14 * Z), ...X.pt(15 * Z, -22 * Z), 3 * Z, 1.5 * Z] as Limb];
  const trunk: Limb = [bx, by, cx, cy, tx, ty, 7.6 * Z, 4 * Z];
  for (const part of [1, 2]) { for (const f of forks) limb(g, f, BARK, q, part); limb(g, trunk, BARK, q, part); }
  root(2); root(3);
  for (const [u, a, b, c] of [[3.4, -9, -3, 3], [5.6, -2, 2, 8], [0.4, 0, 4, 9]] as const) { const P = [u * 0.8, a, u * 0.62, b, u * 1.15, c].map((n) => n * Z); limb(g, [...X.pt(P[0], P[1]), ...X.pt(P[2], P[3]), ...X.pt(P[4], P[5]), 0.8, 0.8], BARKD, q, 2); }
  // the crown follows a moment behind the trunk
  const J = clamp(m.sqv * 0.7 + sway * 1.6 - (live ? s * 2 * sunk : 0), -4, 4);
  crown(g, X.pt(0, -20 * Z), Z, J, time + e.id * 0.7, q);
  arm(s, true);
  // a leaf or two comes loose
  if (!look.flash) for (let i = 0; i < 2; i++) { const u = (time * 0.42 + i * 0.5 + e.id * 0.37) % 1, fx = x + (i ? 13 : -12) * Z + Math.sin(u * 9 + i) * 4, fy = y - 14 * Z + u * 30 * Z; leaf(new Xf(g, fx, fy, 0), 0, 0, 4 * (1 - u * 0.4), 1.5, u * 7 + i, FALL[1 + i], q); }
  // roots break the ground, one after another: three of them, twisting up out of loose earth
  if (live) for (let i = 0; i < ROOTS.length; i++) {
    const f = rootUp(e, i), [rx, ry] = rootAt(e, i), ox = rx - e.x + x, oy = ry - e.y + y;
    if (f <= 0.02) continue;
    g.ellipse(ox, oy + 3, 14 * Math.min(1, f), 7 * Math.min(1, f), 0x4a3226, 0.85, true);
    for (const [u, b, l, L, w] of [[-7, -7, -3, 17, 2.8], [7, 8, 2, 20, 2.8], [0, -5, 5, 29, 4]] as const) limb(g, [ox + u, oy + 4, ox + u + b, oy + 3 - L * f * 0.55, ox + u + l, oy + 4 - L * f, w * Math.min(1, f + 0.2), 0.8], BARK, look.flash ? (n) => n : q);
    for (const [u, r] of [[-10, 2.4], [-3, 3], [5, 2.6], [11, 2]] as const) { g.disc(ox + u, oy + 5, r * Math.min(1, f), 0x3a2620); g.disc(ox + u, oy + 4.4, r * 0.7 * Math.min(1, f), 0x7a5238); }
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
const UGA_BARE: Fig = { ...UGA, arm: undefined, len: undefined }, WARG_BARE: Fig = { ...WARG, arm: undefined, len: undefined };
export const uga: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 21, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0, d = z ? (Math.cos(z.a) >= 0 ? 1 : -1) : s;
  const stand: Pose = { ...carry(F, R, m?.walk ?? 0), a: -Q + s * 0.12 }, high: Pose = { a: -Q + s * 0.15 + Math.sin(time * 3) * 0.08, ha: -Q + s * 0.75, hr: R + 7, oa: -Q - s * 0.8 + Math.sin(time * 5) * 0.15, or: R + 6, low: -0.05 };
  let p = stand, lit = 0.25, fig = UGA, jx = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) { p = high; lit = 1; }
  else if (k > 0) { p = blow(F, 1, k, 0, R); lit = k; }
  else if (z && z.k === WHIP) {
    lit = 0.4 + 0.6 * u;
    if (!z.n) p = hew(z.a, u, clamp((t + 0.08) / 0.1, 0, 1), R);
    else { const n = Math.sign(z.n), a = t < 0 ? z.a - n * (WHIP_HALF + 0.5 * ease.outCubic(u)) : whipAt(z); p = { a: a + n * 0.12, ha: a, hr: R + (t < 0 ? 1 : 10), oa: z.a + n * 2, or: R, lean: Math.cos(z.a) * (t < 0 ? -0.14 * u : 0.18), low: 0.1, sharp: t > -0.05, trail: t > 0 && t < 0.2 }; }
  } else if (z && z.k === BREW && t < 0.35) {
    // both arms round the cauldron, a heave, and a foot against it
    const f = ease.outCubic(clamp((t + 0.06) / 0.14, 0, 1)); jx = t < 0 ? Math.sin(time * 46) * 0.8 * u : 0; p = { a: -Q - d * (0.5 - f * 0.2), ha: z.a + d * 0.5, hr: R + 4 + f * 11, oa: z.a - d * 0.35, or: R + 4 + f * 13, lean: Math.cos(z.a) * lerp(-0.16 * u, 0.3, f), low: lerp(0.12 * u, -0.04, f) };
  } else if (z && z.k === CROWS) {
    // the staff goes round overhead, and points out the way
    const f = clamp((t + 0.25) / 0.2, 0, 1), a = Math.atan2(z.y - y, z.x - x); p = f > 0 ? { a: -Q + angDiff(-Q, a) * ease.outCubic(f), ha: a, hr: R + 9, oa: -Q - s, or: R + 3, lean: Math.cos(a) * 0.16 * f, sharp: false } : { ...high, a: -Q + Math.sin(time * 9) * 0.55, ha: -Q + s * 0.5 + Math.sin(time * 9) * 0.2 }; lit = 0.9;
  } else if (z && z.k === PINS) {
    const a = Math.atan2(z.y - y, z.x - x), f = clamp((u - 0.42) / 0.14, 0, 1), yank = t > PULL - 0.32 ? clamp((t - PULL + 0.32) / 0.32, 0, 1) : 0, go = clamp((t - PULL) / PULL_D, 0, 1);
    p = { ...stand, oa: yank ? a + Math.PI * 0.75 * go * d : f > 0 ? -Q + angDiff(-Q, a) * f : -Q - s * 0.4, or: yank ? R + 9 - yank * 5 : R + 5 + f * 8, lean: Math.cos(a) * (yank ? -0.22 * yank : lerp(-0.14, 0.2, f)), low: yank * 0.1 }; lit = 0.6;
  } else if (z && z.k === SERPENT) {
    const f = ease.outCubic(clamp((t + 0.06) / 0.1, 0, 1)); fig = t > -0.05 ? UGA_BARE : UGA; p = { a: z.a, ha: z.a, hr: R - 8 * u + f * 22, oa: z.a + Math.PI * 0.75 * d, or: R, lean: Math.cos(z.a) * lerp(-0.18 * u, 0.26, f), low: 0.1, sharp: t > -0.05 && t < 0.1 }; lit = 0.5 + u * 0.5; jx = t < 0 ? Math.sin(time * 40) * 0.7 * u : 0;
  }
  const M = figure(g, e, Math.round(x + jx), y, time, fig, p, look, 1, wink);
  void hurt;
  if (fig === UGA) {
    const hx = x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * 42, hy = y + Math.sin(M.ha) * M.hr * 0.9 + Math.sin(M.a) * 42;
    g.glow(hx, hy, 16 + lit * 18, 0xc48aff, 0.25 + lit * 0.6);
    if (!open) for (let i = 0; i < 5; i++) { const a = time * 1.7 + (i * TAU) / 5, r = 10 + 3 * Math.sin(time * 3 + i); g.rect(Math.round(hx + Math.cos(a) * r) - 1, Math.round(hy + Math.sin(a) * r) - 1, 2, 2, i & 1 ? 0x8affc0 : 0xf0dcff, 0.4 + lit * 0.6); }
  }
  coat(g, e, x, y, 46, 0xc48aff, time, open);
  if (open) stars(g, x, y - 46, time);
};
export const warg: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 30, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0, d = z ? (Math.cos(z.a) >= 0 ? 1 : -1) : s;
  let p: Pose = carry(F, R, m?.walk ?? 0), fig = WARG, jx = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) p = { a: -Q + s * 0.25, ha: -Q + s * 0.7, hr: R + 8, oa: -Q - s * 0.7, or: R + 4, low: -0.06 };
  else if (k > 0) p = blow(F, 1, k, 0, R);
  else if (z && z.k === SACK) {
    // he turns with it, on his heels
    const [X, Y] = sackAt(z, clamp(t / z.d, 0, 1)), a = t < 0 ? z.a - z.n * (1 - u) * 5 : Math.atan2(Y - z.y, X - z.x); p = { a: Q - s * 0.5, ha: a + Math.PI, hr: R - 2, oa: a, or: R + 7, lean: -Math.cos(a) * 0.2, low: 0.1 };
  } else if (z && z.k === TOPPLE) {
    const f = clamp(u / 0.2, 0, 1); fig = f >= 1 ? WARG_BARE : WARG; p = f < 1 ? { a: Q, ha: Q - s * 0.4, hr: R, oa: Q + s * 0.4, or: R, low: 0.2 * f } : { a: -Q, ha: -Q + s * (0.5 + 0.7 * clamp(t * 2, 0, 1)), hr: R + 9, oa: -Q - s * (0.5 + 0.7 * clamp(t * 2, 0, 1)), or: R + 9, low: -0.08, lean: Math.cos(z.a) * 0.08 };
  } else if (z && z.k === BAT) p = blow(z.a, d, u, clamp((t + 0.07) / 0.17, 0, 1), R, 1.05);
  else if (z && z.k === TREE && t < BACK + 0.4) {
    const a = t < 0 ? z.a - z.n * (1.35 + 0.3 * u) : treeAt(z); fig = WARG_BARE; jx = t < 0 && u < 0.75 ? Math.sin(time * 44) * 1.2 : 0; p = { a, ha: a + 0.22, hr: R + 2, oa: a - 0.3, or: R - 3, lean: Math.cos(a) * -0.16, low: t < 0 ? 0.16 * (1 - u) : 0.08, sharp: t > -0.05 };
  } else if (z && z.k === CAPE && t < 0.36) {
    const n = z.n || 1, a = t < 0 ? z.a - n * (1 + 0.7 * u) : z.a + n * lerp(-1, 1.3, ease.outCubic(clamp(t / 0.16, 0, 1))); p = { ...carry(F, R, 0), oa: a, or: R + 10, lean: Math.cos(z.a) * (t < 0 ? -0.14 * u : 0.16), low: 0.08 };
  } else if (z && z.k === POUND) p = hew(z.a, u, clamp((t + 0.08) / 0.11, 0, 1), R);
  figure(g, e, Math.round(x + jx), y, time, fig, p, look, 1, wink);
  void hurt;
  g.glow(x, y - 34, 30, 0xffd870, 0.12 + pulse(time, 2.4) * 0.12);
  coat(g, e, x, y, 56, 0xffb840, time, open);
  if (open) stars(g, x, y - 50, time);
};
