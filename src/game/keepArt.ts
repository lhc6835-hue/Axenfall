// Who lives in the demon lord's castle. Bones, imps, stone beasts, black knights, witches and chests that are none; the
// gates they come out of; and the three who command them. Those with hands are the player's cube again and move on the
// same springs as the folk of the open country (figures.ts). No faces, no black lines: one knows them by their helms,
// horns and hats and by what they carry.
import { soft } from './supple';
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { beat, belt, blow, carry, coat, edge, figure, hew, rigOf, rigs, spentPose, stars, type Arm, type Fig, type Pose, type Rig } from './figures';
import { EDGES, HACKS, HOPS, HOP_T, LUNGE_T, SPILL, stoneZ } from './keep';
import { BIRTH, BURNS, CALLS, CRACKS, EMBERS, FALL, GATHER, GONE, HUES, KNEEL, OPENS, PLANT, RISES, SHIFT, STANDS, SWINGS, TOPPLE } from './valzer';
import { doing } from './blows';
import { CURTAIN, DOMINO, DRAKE, ECHO, EMBER, HAND, HARVEST, HEAVE, HEAVE_D, HELL, HOME_D, JUDGE, PIKE, PRESS, PRESS_D, REEL, RIDE, RIDE_D, RIP, STROKE, SUN, TOME, heaveAt, pressAt, rideA, rideAt, tearT } from './reigns';
import { tongue } from './reignsArt';

const Q = Math.PI / 2, IRON = 0x7c87a6, STEEL = 0xd4dcf4, DARK = 0x3a3458, WOOD = 0x6a3c38, WOODL = 0xb07a58, GOLD = 0xffc850, BONE = 0xf0e6d4, BONED = 0xb8a48e, VIO = 0xb07aff, HOT = 0xff8a4a, BLOOD = 0xd0384e, NIGHT = 0x443a6c, NIGHTL = 0x6a5ca0;
type Tone = (n: number) => number;
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
/** a flat piece with a rim of its own colour */
const cutout = (X: Xf, out: number[], inn: number[], c: number, q: Tone, a = 1) => { X.poly2(out, edge(q(c)), a); X.poly2(inn, q(c), a); };
const plate = (X: Xf, u: number, v: number, w: number, h: number, c: number, q: Tone) => { X.q(u, v, w, h, edge(q(c))); X.q(u + 1, v + 1, w - 2, h - 2, q(c)); X.q(u + 1, v + 1, w - 2, Math.max(1, h * 0.2), q(mix(c, 0xffffff, 0.45))); };
/** a cloak that hangs behind and swings after the walk; torn into points along its hem */
const cloak = (X: Xf, w: number, h: number, L: number, m: Rig, c: number, lining: number, q: Tone, teeth = 5) => {
  const s = m.cape * L * 0.7, f = Math.sin(m.clock * 3.4) * 1.4, W = w + L * 0.34, y0 = -h * 0.66, y1 = h + L * 0.24;
  X.poly2([-w * 0.9, y0, w * 0.9, y0, W + s + f, y1, -W + s + f, y1], edge(q(c))); X.poly2([-w * 0.9 + 1, y0, w * 0.9 - 1, y0, W - 1.4 + s + f, y1, -W + 1.4 + s + f, y1], q(c));
  for (let i = 0; i < teeth; i++) { const a = lerp(-W, W, i / teeth) + s + f, b = lerp(-W, W, (i + 1) / teeth) + s + f, d = L * (0.2 + (i & 1) * 0.12) + Math.sin(m.clock * 5 + i) * 1.2; X.tri(a, y1 - 1, b, y1 - 1, (a + b) / 2 + s * 0.2, y1 + d, edge(q(c))); X.tri(a + 1.2, y1 - 1, b - 1.2, y1 - 1, (a + b) / 2 + s * 0.2, y1 + d - 1.6, q(i & 1 ? lining : c)); }
};
/** a horn that sweeps up: o which side, u v its root, L how long, b how far out it bends */
const horn = (X: Xf, o: number, u: number, v: number, L: number, b: number, t: number, c: number, q: Tone) => {
  const P = (f: number, k: number): [number, number] => { const x = u + o * (Math.sin(f * Math.PI * 0.62) * b), y = v - f * f * L * 0.35 - f * L * 0.65; return [x + o * k * t * (1 - f), y + k * t * 0.35 * (1 - f)]; };
  for (const [g, col] of [[1, edge(q(c))], [0.62, q(c)]] as const) for (let i = 0; i < 4; i++) { const a = i / 4, d = (i + 1) / 4; X.poly2([...P(a, -g), ...P(a, g), ...P(d, g), ...P(d, -g)], col); }
  for (let i = 1; i < 3; i++) { const [x0, y0] = P(i / 4, -0.62), [x1, y1] = P(i / 4, 0.62); X.line2(x0, y0, x1, y1, q(mix(c, 0x000000, 0.3))); }
};

// ---------------- what they carry ----------------
const rusty: Arm = (X, c) => { X.q(-5, -1.6, 8, 3.2, edge(c(WOOD))); X.q(-4, -0.8, 6, 1.6, c(WOODL)); X.q(3, -4, 2.4, 8, c(IRON)); X.poly2([5, -2.6, 22, -2, 26, 0.6, 5, 2.6], edge(c(0xa8b4d0))); X.poly2([5, -1.6, 21.6, -1.2, 24, 0.4, 5, 1.6], c(0xa8b4d0)); X.q(6, -1.6, 14, 1, c(0xffffff)); X.q(12, 0.6, 3, 1.4, c(0x8a6a6a)); };
const fork: Arm = (X, c) => {
  X.q(-16, -1.5, 34, 3, edge(c(DARK))); X.q(-15, -0.8, 32, 1.6, c(0x8a5a6a)); X.q(16, -7, 3, 14, edge(c(HOT))); X.q(16.6, -6.4, 1.8, 12.8, c(HOT));
  for (const o of [-6, 0, 6]) { X.tri(18, o - 2.2, 18, o + 2.2, 28 + (o ? 0 : 3), o, edge(c(HOT))); X.tri(18.6, o - 1.2, 18.6, o + 1.2, 26 + (o ? 0 : 3), o, c(0xffe0a0)); }
};
const broad: Arm = (X, c) => {
  X.q(-10, -2, 12, 4, edge(c(DARK))); X.q(-9, -1, 10, 2, c(NIGHTL)); X.q(-12, -2.6, 4, 5.2, c(GOLD)); X.q(2, -7, 3.6, 14, edge(c(GOLD))); X.q(2.8, -6.2, 2, 12.4, c(GOLD));
  X.poly2([6, -4, 32, -3.4, 39, 0, 32, 3.4, 6, 4], edge(c(0x9a8ed0))); X.poly2([6, -3, 31.6, -2.4, 37, 0, 31.6, 2.4, 6, 3], c(0x9a8ed0)); X.poly2([6, -3, 31.6, -2.4, 37, 0, 6, 0], c(0xd8ceff)); X.q(8, -0.7, 20, 1.4, c(VIO));
};
const kite: Arm = (X, c) => { X.poly2([-3, -10, 5, -10, 6, 0, 2, 11, -2, 9, -4, 0], edge(c(NIGHT))); X.poly2([-2, -9, 4.2, -9, 5, 0, 1.6, 9.6, -1.2, 8, -3, 0], c(NIGHTL)); X.q(-2, -2, 6, 3, c(VIO)); X.q(0, -8, 2, 15, c(VIO)); };
const vial: Arm = (X, c) => { X.poly2([-1, -4, 6, -4.6, 8, 0, 6, 4.6, -1, 4], edge(c(0x6a9a3a))); X.poly2([0, -3, 5.4, -3.4, 7, 0, 5.4, 3.4, 0, 3], c(0xa8f05a)); X.q(-4, -1.6, 4, 3.2, c(0xe8f4ff)); X.q(-6, -2, 2.4, 4, c(WOODL)); };
/** the knight's: as long as he is tall, a cold light down the middle */
const reaver: Arm = (X, c) => {
  X.q(-18, -3, 20, 6, edge(c(DARK))); X.q(-17, -2, 18, 4, c(0x5a4a86)); for (let i = 0; i < 4; i++) X.q(-16 + i * 4.4, -2, 2, 4, c(VIO)); X.q(-23, -4.4, 6, 8.8, edge(c(GOLD))); X.q(-22, -3.4, 4, 6.8, c(GOLD));
  X.poly2([1, -5, 5, -14, 8, -14, 9, -5, 9, 5, 8, 14, 5, 14, 1, 5], edge(c(GOLD))); X.poly2([2, -5, 5.6, -12.6, 7.2, -12.6, 8, -5, 8, 5, 7.2, 12.6, 5.6, 12.6, 2, 5], c(GOLD)); X.poly2([5, -3.6, 8, 0, 5, 3.6, 2, 0], c(0xff5a8a));
  X.poly2([9, -7, 46, -6, 66, 0, 46, 6, 9, 7], edge(c(0x8a80c4))); X.poly2([9, -6, 45.6, -5, 62.6, 0, 45.6, 5, 9, 6], c(0x8a80c4)); X.poly2([9, -6, 45.6, -5, 62.6, 0, 9, 0], c(0xdcd4ff)); X.poly2([10, -1.6, 48, -1.2, 54, 0, 48, 1.2, 10, 1.6], c(VIO)); X.poly2([13, -0.6, 44, -0.5, 44, 0.5, 13, 0.6], c(0xffffff)); X.glow(34, 0, 26, VIO, 0.35);
};
/** the keeper's staff: a ring that holds a small green flame */
const crook: Arm = (X, c) => {
  X.q(-26, -1.8, 62, 3.6, edge(c(WOOD))); X.q(-25, -0.9, 60, 1.8, c(WOODL)); for (const u of [-14, 0, 14]) { X.q(u, -2.4, 3, 4.8, c(GOLD)); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, u = 46, r0 = 7.4, r1 = 11.6; if (i === 5 || i === 6) continue; X.poly2([u + Math.cos(a) * r0, Math.sin(a) * r0, u + Math.cos(a) * r1, Math.sin(a) * r1, u + Math.cos(b) * r1, Math.sin(b) * r1, u + Math.cos(b) * r0, Math.sin(b) * r0], i % 3 ? c(GOLD) : c(0xffe8a0)); }
  X.disc(46, 0, 5.4, edge(c(0x3ac0a0))); X.disc(46, 0, 4.4, c(0x5af0c8)); X.disc(45.4, -0.8, 2.2, c(0xe8fff8)); X.glow(46, 0, 24, 0x5af0c8, 0.6);
};
/** the lord's: a slab of night with fire in the cracks; f: how far the fire has run along it */
const doom = (f: number, hue: number): Arm => (X, c) => {
  X.q(-24, -3.4, 26, 6.8, edge(c(DARK))); X.q(-23, -2.4, 24, 4.8, c(0x5a3a5e)); for (let i = 0; i < 5; i++) X.q(-22 + i * 4.6, -2.4, 2, 4.8, c(BLOOD)); X.poly2([-24, -5.4, -30, 0, -24, 5.4, -20, 0], edge(c(GOLD))); X.poly2([-24, -4, -28.4, 0, -24, 4, -21.4, 0], c(GOLD));
  for (const o of [-1, 1]) { X.poly2([1, 0, 1, o * 9, 6, o * 20, 11, o * 23, 9, o * 12, 11, 0], edge(c(GOLD))); X.poly2([2.2, 0, 2.2, o * 9, 6.8, o * 18.8, 9.4, o * 20.6, 7.8, o * 11.6, 9.8, 0], c(GOLD)); }
  X.disc(6, 0, 5, edge(c(BLOOD))); X.disc(6, 0, 4, c(0xff5a6a)); X.disc(5.2, -0.8, 1.6, c(0xffd0d4));
  for (const o of [-1, 1]) { X.poly2([11, 0, 11, o * 8, 30, o * 10.4, 34, o * 7.4, 52, o * 10, 56, o * 7, 70, o * 8, 86, 0], edge(c(0x4a3e74))); X.poly2([11, 0, 11, o * 7, 30, o * 9.2, 34, o * 6.2, 52, o * 8.8, 56, o * 5.8, 69.6, o * 6.8, 82.6, 0], c(o < 0 ? 0x7a6cb0 : 0x5a4e88)); }
  if (f > 0) { const e = 12 + 66 * f; X.poly2([12, -2.6, e, -2, e + 5, 0, e, 2, 12, 2.6], c(hue)); X.poly2([12, -1.1, e, -0.9, e + 2, 0, e, 0.9, 12, 1.1], c(0xfff4d8)); for (let i = 0; i < 6; i++) { const u = 20 + i * 10; if (u > e) break; X.line2(u, 0, u + 5, (i & 1 ? 1 : -1) * 6, c(hue)); } X.glow(12 + 33 * f, 0, 36, hue, 0.4 * f); X.glow(e, 0, 18, hue, 0.6 * f); }
};

// ---------------- the lesser ones ----------------
const BONES: Fig = {
  s: 13.6, sx: 0.98, sy: 1.12, a: BONE, b: BONED, h: BONE, arm: rusty, len: [7, 25], smear: 0xf4ecff,
  back: (X, w, h, q, m) => { const s = m.cape * 5; cutout(X, [-w * 0.7, -h * 0.4, w * 0.7, -h * 0.4, w + 2 + s, h + 3, -w - 2 + s, h + 3], [-w * 0.7 + 1, -h * 0.4, w * 0.7 - 1, -h * 0.4, w + 0.8 + s, h + 2, -w - 0.8 + s, h + 2], 0x6a4a8a, q); },
  front: (X, w, h, q) => {
    X.q(-w, h * 0.2, w * 2, h * 0.8, q(0x5a4a78)); X.q(-w, h * 0.2, w * 2, 1.2, q(VIO)); X.q(-w * 0.2, h * 0.2, w * 0.4, h * 0.8, q(0x7a66a0));
    cutout(X, [-w - 1.4, -h * 0.34, -w - 0.6, -h - 2.6, w + 0.6, -h - 2.6, w + 1.4, -h * 0.34], [-w - 0.4, -h * 0.42, -w + 0.4, -h - 1.6, w - 0.4, -h - 1.6, w + 0.4, -h * 0.42], IRON, q); X.q(-w + 0.4, -h - 1.6, w * 2 - 0.8, 1.4, q(STEEL)); X.poly2([-2, -h - 2.4, 2, -h - 2.4, 1, -h - 7.6], q(0x9aa6c4));
  },
};
const IMP: Fig = {
  s: 12.4, sx: 1.04, sy: 0.98, a: 0xe8604a, b: 0x9a3048, h: 0xff9a7a, arm: fork, both: -8,
  back: (X, w, h, q, m) => {
    const f = Math.sin(m.clock * 13), t = Math.sin(m.clock * 5) * 3 + m.cape * 5;
    for (const o of [-1, 1]) { X.poly2([o * w * 0.6, -h * 0.3, o * (w + 6), -h - 4 - f * 3, o * (w + 11), -h * 0.2 - f * 3, o * (w + 6), h * 0.1 - f, o * w * 0.6, h * 0.4], edge(q(0x7a2848))); X.poly2([o * w * 0.6, -h * 0.2, o * (w + 5.6), -h - 2.4 - f * 3, o * (w + 9), -h * 0.2 - f * 3, o * w * 0.6, h * 0.2], q(0xb03c58)); }
    X.line2(0, h * 0.8, -w - 3 + t, h + 3, q(0x9a3048)); X.line2(0, h * 0.8 + 1, -w - 3 + t, h + 4, q(0x9a3048)); X.poly2([-w - 3 + t, h, -w - 8 + t, h + 2.6, -w - 2 + t, h + 6.4], q(HOT));
  },
  front: (X, w, h, q) => { for (const o of [-1, 1]) horn(X, o, o * w * 0.55, -h, 8, 3, 2.2, BONE, q); X.q(-w, h * 0.42, w * 2, h * 0.58, q(0x7a2848)); X.q(-w, h * 0.42, w * 2, 1.4, q(GOLD)); },
};
const GARG: Fig = {
  s: 17, sx: 1.1, sy: 1.02, a: 0x94a4c8, b: 0x586690, h: 0xb0c0e0, big: 0.6,
  back: (X, w, h, q, m) => {
    // stone wings: folded on the ground, wide in the air (or: how far, carried in the pose)
    const u = clamp((m.or - 12) / 10, 0, 1), f = Math.sin(m.clock * 9) * 4 * u;
    for (const o of [-1, 1]) {
      const a = lerp(4, 16, u), t = -h - lerp(8, 13, u) - f;
      X.poly2([o * w * 0.4, -h * 0.4, o * (w + a * 0.5), t, o * (w + a + 5), t + 6 + f, o * (w + a + 2), h * 0.1, o * w * 0.6, h * 0.5], edge(q(0x56648c))); X.poly2([o * w * 0.5, -h * 0.34, o * (w + a * 0.5), t + 2, o * (w + a + 3), t + 7 + f, o * (w + a + 0.6), 0, o * w * 0.6, h * 0.36], q(0x74849f + 0x10)); X.line2(o * (w + a * 0.5), t + 2, o * (w + a), 0, q(0xb8c8e8)); X.line2(o * (w + a * 0.4), t + 3, o * (w + a * 0.4), h * 0.2, q(0x56648c));
    }
  },
  front: (X, w, h, q) => { for (const o of [-1, 1]) horn(X, o, o * w * 0.6, -h, 9, 5, 3, 0x7a8ab4, q); X.poly2([-w, -h * 0.2, -w * 0.2, -h * 0.5, -w * 0.4, 0], q(0x6a7aa4)); X.poly2([w * 0.3, h * 0.2, w, 0, w, h * 0.5], q(0x6a7aa4)); X.q(-w, h * 0.72, w * 2, h * 0.28, q(0x6e9a78)); X.q(-w * 0.4, h * 0.6, w * 0.5, h * 0.3, q(0x6e9a78)); },
};
const DREAD: Fig = {
  s: 19, sx: 1.06, sy: 1.16, a: NIGHTL, b: 0x342a58, h: 0x8a7cc0, arm: broad, len: [10, 38], off: kite, big: 1, smear: 0xd8c8ff,
  back: (X, w, h, q, m) => cloak(X, w, h, 13, m, 0x7a2c58, BLOOD, q, 4),
  front: (X, w, h, q, m) => {
    plate(X, -w * 0.7, -h * 0.02, w * 1.4, h * 0.5, 0x5a4e8c, q); X.poly2([0, h * 0.06, 3, h * 0.24, 0, h * 0.42, -3, h * 0.24], q(VIO)); belt(DARK, GOLD)(X, w, h, q);
    for (const o of [-1, 1]) cutout(X, [o * (w - 4), -h * 0.5, o * (w + 5), -h * 0.36, o * (w + 4), -h * 0.02, o * (w - 4), h * 0.02], [o * (w - 3), -h * 0.44, o * (w + 3.8), -h * 0.32, o * (w + 3), -h * 0.06, o * (w - 3), -h * 0.02], 0x7a6eb4, q);
    cutout(X, [-w - 1, -h * 0.42, -w - 1, -h * 0.9, -w * 0.5, -h - 5, w * 0.5, -h - 5, w + 1, -h * 0.9, w + 1, -h * 0.42], [-w, -h * 0.48, -w, -h * 0.88, -w * 0.46, -h - 4, w * 0.46, -h - 4, w, -h * 0.88, w, -h * 0.48], 0x6a5ea6, q); X.poly2([-w * 0.46, -h - 4, w * 0.46, -h - 4, w * 0.7, -h * 0.98, -w * 0.7, -h * 0.98], q(0x9a8ed4)); X.q(-1.4, -h - 4, 2.8, h * 0.62, q(VIO));
    { const f = m.cape * 8; X.poly2([-2, -h - 4, 2, -h - 4, 7 + f, -h - 15, -1 + f, -h - 13], edge(q(BLOOD))); X.poly2([-1, -h - 4.6, 1.4, -h - 4.6, 5 + f, -h - 13.4, 0.4 + f, -h - 12], q(0xff6a7a)); }
  },
};
const WITCH: Fig = {
  s: 14.4, sx: 1, sy: 1.14, a: 0xa8c89a, b: 0x5a7a68, h: 0xc4e0b4, arm: vial,
  back: (X, w, h, q, m) => cloak(X, w, h, 8, m, 0x5a3a80, 0x7a54a8, q, 4),
  front: (X, w, h, q, m) => {
    cutout(X, [-w - 0.6, h * 0.02, w + 0.6, h * 0.02, w + 3, h + 1, -w - 3, h + 1], [-w, h * 0.08, w, h * 0.08, w + 1.8, h, -w - 1.8, h], 0x6a4694, q); X.q(-w, h * 0.08, w * 2, 1.4, q(0xa07ad0)); X.q(-w, h * 0.42, w * 2, 2, q(0xe89a4a)); X.q(-2.4, h * 0.42 - 0.8, 4.8, 3.6, q(GOLD));
    // the hat: a broad brim, a tip that lags behind
    const f = m.cape * 9 + Math.sin(m.clock * 4) * 1.2, y = -h * 0.72;
    cutout(X, [-w - 7, y + 1, w + 7, y + 1, w + 2, y - 4.6, -w - 2, y - 4.6], [-w - 5, y, w + 5, y, w + 1.4, y - 3.6, -w - 1.4, y - 3.6], 0x5a3a80, q); cutout(X, [-w + 0.6, y - 4, w - 0.6, y - 4, 4 + f * 0.5, y - 14, f + 1, y - 21, -3 + f * 0.4, y - 13], [-w + 1.8, y - 4, w - 1.8, y - 4, 3 + f * 0.5, y - 13.4, f + 0.8, y - 19, -2 + f * 0.4, y - 12.6], 0x7250a4, q); X.q(-w + 0.8, y - 7, w * 2 - 1.6, 2.6, q(0xe89a4a)); X.q(-2.4, y - 7.8, 4.8, 4.2, q(GOLD)); X.q(-1, y - 6.6, 2, 1.8, q(0x5a3a80));
  },
};

function mimic(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', j = Math.min(2, Math.floor(e.sub)), u = live ? clamp((e.t - HOPS[j]) / HOP_T, 0, 1) : 0, spill = live && e.t > HOPS[2] + HOP_T, asleep = !e.chain && e.state === 'chase', walk = !asleep && e.state === 'chase' ? Math.abs(Math.sin(time * 7 + e.id)) : 0;
  const up = (live && !spill ? Math.sin(u * Math.PI) * 13 : walk * 5), open = asleep ? 0 : spill ? (e.t < SPILL ? 0.15 + Math.sin(time * 50) * 0.08 : 1 - clamp((e.t - SPILL - 0.3) / 0.4, 0, 1) * 0.7) : live ? 0.7 * Math.sin(u * Math.PI) : k > 0 ? 0.25 + 0.4 * k : 0.12 + walk * 0.3;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: spill ? 0.12 : k * 0.24 }), q = toned(look, wink), s = Math.cos(live || k ? e.atk : e.face) >= 0 ? 1 : -1, W = 11 * (1 + m.sq) * grow, H = 8 * (1 - m.sq) * grow, X = new Xf(g, x, y - up + 2, m.tilt);
  if (up > 1) g.ellipse(x, y + 10, 11 - up * 0.2, 4, 0x120c1c, 0.4, true);
  // the light inside, then the lid on its hinge
  if (open > 0.05) { X.poly2([-W + 2, -H * 0.4, W - 2, -H * 0.4, W - 1, -H * 0.4 - open * 11, -W + 1, -H * 0.4 - open * 11], q(0xffb030)); X.poly2([-W + 4, -H * 0.4, W - 4, -H * 0.4, W - 5, -H * 0.4 - open * 7, -W + 5, -H * 0.4 - open * 7], q(0xfff0a0)); X.glow(0, -H, 24 + open * 20, GOLD, open * 0.7); }
  X.q(-W, -H * 0.5, W * 2, H * 1.7, edge(q(WOOD))); X.q(-W + 1, -H * 0.5 + 1, W * 2 - 2, H * 1.7 - 2, q(0x9a5a48)); X.q(-W + 1, H * 0.3, W * 2 - 2, 1, q(WOOD)); X.q(-W + 1, -H * 0.5, W * 2 - 2, 2.4, q(GOLD)); for (const o of [-1, 1]) { X.q(o * W * 0.66 - 1.6, -H * 0.5, 3.2, H * 1.7, q(GOLD)); X.q(o * W * 0.66 - 1.6, -H * 0.5, 1, H * 1.7, q(0xffeeb0)); }
  const [lx, ly] = X.pt(-W * s, -H * 0.5), L = new Xf(g, lx, ly, m.tilt - s * open * 0.7 + (s < 0 ? Math.PI : 0), s);
  L.poly2([0, 0, 0, -6, 3, -10, W * 2 - 3, -10, W * 2, -6, W * 2, 0], edge(q(WOOD))); L.poly2([1, -1, 1, -5.6, 3.4, -9, W * 2 - 3.4, -9, W * 2 - 1, -5.6, W * 2 - 1, -1], q(0xb87058)); L.q(1, -2.6, W * 2 - 2, 2, q(GOLD)); for (const u2 of [W * 0.34, W * 1.66]) L.q(u2 - 1.6, -9.6, 3.2, 9, q(GOLD)); L.q(3.4, -9, W * 2 - 6.8, 1.2, q(0xe0a088)); L.q(W - 3, -4, 6, 6, edge(q(GOLD))); L.q(W - 2, -3, 4, 4, q(0xffe49a));
}
function gate(g: Gfx, e: Enemy, x: number, y: number, time: number, look: Look, grow: number) {
  const q = toned(look, false), hurt = 1 - e.hp / e.max, X = new Xf(g, x + (look.flash ? Math.sin(time * 90) : 0), y + 8, 0), s = grow, C = 0x5c5088, CL = 0x8478ba, w = 21 * s, h = 46 * s, p = 0.5 + 0.5 * Math.sin(time * 4);
  g.glow(x, y - 10, 62, 0xc070ff, 0.36 + p * 0.12);
  // what lies beyond: rings of light that run inward
  X.poly2([-w + 5, 6, -w + 5, -h * 0.62, -w * 0.5, -h * 0.9, 0, -h, w * 0.5, -h * 0.9, w - 5, -h * 0.62, w - 5, 6], q(0x2a1250));
  for (let i = 0; i < 5; i++) { const f = 1 - ((time * 0.55 + i / 5) % 1), a = Math.sin((1 - f) * Math.PI), W = (w - 6) * f, T = -h * 0.46; X.poly2([-W, T + 24 * f, -W, T - 10 * f, 0, T - 24 * f, W, T - 10 * f, W, T + 24 * f], q(mix(0x7a30c8, 0xffb0ff, 1 - f)), 0.5 * a); }
  X.poly2([-3, -h * 0.46 + 6, 0, -h * 0.46 - 8, 3, -h * 0.46 + 6, 0, -h * 0.46 + 10], q(0xffffff), 0.7 + p * 0.3);
  // the arch: two pillars, a pointed head, a stone at the top
  for (const o of [-1, 1]) {
    X.q(o * w - 5, -h * 0.62, 10, h * 0.62 + 9, edge(q(C))); X.q(o * w - 4, -h * 0.62, 8, h * 0.62 + 8, q(C)); X.q(o * w - 4, -h * 0.62, 2, h * 0.62 + 8, q(CL)); for (let i = 1; i < 4; i++) X.q(o * w - 4, 6 - i * 10, 8, 1, edge(q(C)));
    X.q(o * w - 7, 4, 14, 6, edge(q(C))); X.q(o * w - 6, 5, 12, 4, q(CL)); X.q(o * w - 7, -h * 0.64 - 2, 14, 5, edge(q(C))); X.q(o * w - 6, -h * 0.64 - 1, 12, 3, q(GOLD));
    X.poly2([o * (w + 5), -h * 0.62, o * (w - 5), -h * 0.62, 0, -h - 1, 0, -h - 12], edge(q(C))); X.poly2([o * (w + 3.6), -h * 0.63, o * (w - 3.6), -h * 0.63, 0, -h - 2.4, 0, -h - 10], q(C)); X.poly2([o * (w + 3.6), -h * 0.63, o * (w + 1), -h * 0.63, 0, -h - 8, 0, -h - 10], q(CL));
    X.poly2([o * (w - 1), -h * 0.72, o * (w + 5), -h * 0.72, o * (w + 8), -h - 6], edge(q(C))); X.poly2([o * w, -h * 0.72, o * (w + 4), -h * 0.72, o * (w + 7), -h - 3], q(CL));
  }
  X.poly2([0, -h - 15, 6, -h - 7, 0, -h + 1, -6, -h - 7], edge(q(0xc070ff))); X.poly2([0, -h - 13, 4.6, -h - 7, 0, -h - 0.4, -4.6, -h - 7], q(0xe8b0ff)); X.glow(0, -h - 7, 16, 0xe0a0ff, 0.6);
  // cracks run through it as it gives way
  if (hurt > 0.2) for (let i = 0; i < Math.floor(hurt * 7); i++) { const o = i & 1 ? 1 : -1, v = -h * 0.5 + (i * h * 0.5) / 4; X.line2(o * w - 4, v, o * w, v + 4, q(0xffd0ff)); X.line2(o * w, v + 4, o * w + 4, v + 2, q(0xffd0ff)); }
}

export function drawKeep(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const m = rigs.get(e), F = e.face, live = e.state === 'strike', t = e.t, tired = e.state === 'recover' || e.state === 'stun', s = Math.cos(e.atk) >= 0 ? 1 : -1, walk = m?.walk ?? 0;
  switch (e.type) {
    case 'bones': { const R = 10; figure(g, e, x, y, time, BONES, live ? beat(e.atk, t, HACKS.map((T) => T + 0.03), R + 1, 0.36) : k > 0 ? blow(e.atk, 1, k, 0, R) : e.state === 'stun' ? spentPose(F, R, time) : carry(F, R, walk), look, grow, wink); return; }
    case 'imp': {
      const R = 9, hover = Math.sin(time * 5 + e.id) * 2.4 + 5, thrown = (live && t > 0) || (e.state === 'recover' && t < 0.3), f = clamp(t / 0.16, 0, 1);
      const p: Pose = k > 0 ? { a: e.atk, ha: e.atk - s * 2.2 * k, hr: R + 2, oa: e.atk, or: R, lean: -Math.cos(e.atk) * 0.24 * k } : live ? { a: e.atk, ha: e.atk - s * 2.2 * (1 - f), hr: R + 6 * f, oa: e.atk + 1.6 * s, or: R, lean: Math.cos(e.atk) * 0.3 * (1 - clamp(t / 0.4, 0, 1)), sharp: true } : { a: Math.cos(F) >= 0 ? -1.1 : Math.PI + 1.1, ha: Q - s * 0.5, hr: R, oa: Q + s, or: R };
      figure(g, e, x, y - hover, time, thrown ? { ...IMP, arm: undefined, both: undefined } : IMP, p, look, grow, wink);
      if (k > 0) g.glow(x + Math.cos(m?.ha ?? 0) * R + Math.cos(e.atk) * 22, y - hover + Math.sin(e.atk) * 22, 10 + k * 8, HOT, 0.3 + k * 0.5);
      return;
    }
    case 'garg': {
      const z = live ? stoneZ(t) : 0, air = clamp(z / 30, 0, 1), dive = live && t > 1.5 && z > 0;
      const p: Pose = { a: 0, ha: air ? Q + 0.9 : Q + 0.5 + Math.sin(walk) * 0.2, hr: 11, oa: air ? Q - 0.9 : Q - 0.5 + Math.sin(walk) * 0.2, or: 12 + (dive ? 3 : air * 10) + (k > 0 ? 5 * k : 0), low: k > 0 ? 0.24 * k : dive ? -0.12 : live && z <= 0 ? 0.3 : 0 };
      figure(g, e, x, y - z, time, GARG, p, look, grow * (1 + air * 0.08), wink);
      if (dive) for (let i = 0; i < 3; i++) g.line(x - 8 + i * 8, y - z - 34, x - 8 + i * 8, y - z - 18, 0xffffff, 0.6);
      return;
    }
    case 'dread': {
      const R = 13, u = clamp((t - EDGES[2]) / LUNGE_T, 0, 1), w = clamp((t - EDGES[1] - 0.12) / (EDGES[2] - EDGES[1] - 0.12), 0, 1);
      let p: Pose = { ...carry(F, R, walk), oa: F, or: R };
      if (k > 0) p = { ...blow(e.atk, 1, k, 0, R), oa: e.atk, or: R - 3 };
      else if (live && t < EDGES[1] + 0.12) p = beat(e.atk, t, EDGES.slice(0, 2).map((T) => T + 0.03), R + 1, 0.4);
      // drawn back level, then straight through
      else if (live) p = u > 0 ? { a: e.atk, ha: e.atk, hr: R + 10 * ease.outCubic(u) - 6 * clamp((t - EDGES[2] - 0.3) / 0.2, 0, 1), oa: e.atk + Math.PI * 0.8, or: R, lean: Math.cos(e.atk) * 0.3 * (1 - clamp((t - EDGES[2] - 0.25) / 0.2, 0, 1)), sharp: true } : { a: e.atk, ha: e.atk + Math.PI * 0.9 * w, hr: R * (1 - 0.3 * w), oa: e.atk, or: R, lean: -Math.cos(e.atk) * 0.2 * w, low: 0.14 * w };
      else if (tired) p = spentPose(F, R, time);
      figure(g, e, x, y, time, DREAD, p, look, grow, wink);
      if (live && u > 0 && u < 1) for (let i = 1; i < 4; i++) g.line(x - Math.cos(e.atk) * (10 + i * 9) - Math.sin(e.atk) * (i - 2) * 7, y - Math.sin(e.atk) * (10 + i * 9) + Math.cos(e.atk) * (i - 2) * 7, x - Math.cos(e.atk) * i * 4, y - Math.sin(e.atk) * i * 4, 0xe0d0ff, 0.6);
      return;
    }
    case 'witch': {
      const R = 10, f = clamp(t / 0.2, 0, 1), gone = live || (e.state === 'recover' && t < 0.35), up: Pose = { a: -Q, ha: -Q - s * 0.3 * k, hr: R + 4 * k, oa: Q, or: R, lean: -s * 0.14 * k };
      figure(g, e, x, y, time, gone ? { ...WITCH, arm: undefined } : WITCH, k > 0 ? up : live ? { a: e.atk, ha: lerp(-Q - s * 0.3, -Q + s * 1.2, ease.outCubic(f)), hr: R + 5, oa: Q, or: R, lean: s * 0.22 * Math.sin(f * Math.PI), sharp: true } : { a: Math.cos(F) >= 0 ? 0 : Math.PI, ha: Q - s * 0.7 + Math.sin(walk) * 0.2, hr: R, oa: Q + s * 0.8, or: R }, look, grow, wink);
      if (k > 0) g.glow(x + Math.cos(m?.ha ?? 0) * R, y + Math.sin(m?.ha ?? 0) * R, 10 + k * 10, 0xa8f05a, 0.3 + k * 0.4);
      return;
    }
    case 'mimic': return mimic(g, e, x, y, k, time, look, wink, grow);
    case 'gate': return gate(g, e, x, y, time, look, grow);
  }
}

// ---------------- the three who command ----------------
let drawn = false;
/** the banner spear, in both hands: twice as long as he is, cold fire for a flag */
const standard: Arm = (X, c) => {
  const f = (i: number) => Math.sin(X.x * 0.05 + X.y * 0.07 + i * 1.1) * 2.6;
  X.poly2([72, 2, 112, 2, 110 + f(3), 20, 104 + f(4), 34, 98 + f(3), 26, 90 + f(2), 37, 84 + f(2), 27, 74 + f(1), 33], edge(c(VIO))); X.poly2([73, 2, 110.6, 2, 108.6 + f(3), 19, 103 + f(4), 31, 98 + f(3), 23, 90 + f(2), 34, 84 + f(2), 24, 75 + f(1), 30], c(VIO)); X.poly2([73, 2, 110.6, 2, 109 + f(3), 12, 74, 12], c(0xd0b0ff)); X.poly2([92, 10, 98, 17, 92, 24, 86, 17], c(PALE));
  X.q(-34, -2.2, 152, 4.4, edge(c(IRON))); X.q(-33, -1.2, 150, 2.4, c(0xa8b4d8)); for (const u of [-20, 10, 40, 66]) X.q(u, -2.8, 4, 5.6, c(GOLD));
  X.poly2([116, -5, 124, -9, 150, 0, 124, 9, 116, 5], edge(c(STEEL))); X.poly2([117, -4, 124.6, -7.4, 146, 0, 124.6, 7.4, 117, 4], c(STEEL)); X.poly2([117, -4, 124.6, -7.4, 146, 0, 117, 0], c(0xffffff)); X.glow(128, 0, 26, VIO, 0.6);
};
const PALE = 0xf0e4ff;
/** his horse died long before he did: a dark body, a mane, tail and hooves of cold fire. d which way it goes, run 0..1 */
function steed(g: Gfx, x: number, y: number, d: number, time: number, run: number, al: number) {
  if (al <= 0) return;
  const p = time * (run ? 25 : 5), b = run ? Math.sin(p) * 3 : 0, X = new Xf(g, x, y + b, run ? Math.sin(p + 0.7) * 0.07 * d : 0, 1.22), D = 0x6a58a8, L = 0x9a88dc, P = (v: number[], c: number) => X.poly2(v.map((q, i) => (i & 1 ? q : q * d)), c, al);
  g.ellipse(x, y + 34, 34, 8, 0x120a18, 0.4 * al, true); g.glow(x, y + 10, 60, VIO, 0.4 * al);
  for (let i = 0; i < 4; i++) { const front = i < 2, far = i & 1, u = (front ? 21 : -22) + (far ? 4 : 0), q = run ? Math.sin(p + (front ? 0 : 2.4) + far * 0.6) : front ? Math.max(0, Math.sin(time * 6 + i)) * 0.6 : 0, kx = u + q * 11, fx = u + q * 23 + (run ? -4 : 0), fy = 33 - Math.max(0, run ? Math.cos(p + (front ? 0 : 2.4) + far * 0.6) : q) * 10; P([u - 5, 8, u + 6, 8, kx + 4, 21, fx + 3, fy, fx - 3, fy, kx - 4, 21], far ? edge(D) : D); const [hx, hy] = X.pt(fx * d, fy); tongue(g, hx, hy + 3, run ? 13 : 8, 4.4, i, time, VIO, al, PALE); }
  // tail, body, neck and head, the barding over them
  for (let i = 0; i < 4; i++) { const w = Math.sin(time * 11 + i) * 3; P([-29, -8 + i * 3, -44 - (run ? 14 : 2) - i * 3, -8 + i * 5 + w, -30, -1 + i * 3], [0x7a3ad8, VIO, 0xd0b0ff, VIO][i]); }
  P([-32, -10, -20, -14, 18, -13, 30, -8, 30, 8, 16, 14, -22, 13, -32, 6], edge(D)); P([-30.6, -9, -20, -12.6, 18, -11.6, 28.6, -7, 28.6, 7, 16, 12.6, -22, 11.6, -30.6, 5], D);
  P([12, -10, 30, -4, 46, -26, 42, -38, 30, -34], edge(D)); P([14, -10, 29, -5, 44, -27, 41, -36, 31, -32], D); P([34, -40, 44, -42, 62, -27, 60, -19, 50, -19, 38, -28], edge(L)); P([35.6, -38.6, 44, -40.4, 60, -26.6, 58.6, -20.4, 50.6, -20.4, 39, -29], L); P([36, -38, 41, -50, 44, -39], edge(L)); P([37.6, -38, 41, -47, 43, -39], L); P([49, -34, 58, -46, 53, -30], 0xd4dcf4);
  for (let i = 0; i < 5; i++) { const [mx, my] = X.pt((38 - i * 6) * d, -37 + i * 6), w = run ? 17 : 6; g.poly([mx, my - 4, mx - d * w, my - 9 + Math.sin(time * 14 + i) * 3, mx - d * 2, my + 5], [0xffffff, 0xd0b0ff, VIO, 0x7a3ad8, VIO][i], al); }
  P([-20, -13, 14, -12, 18, 6, 12, 12, 4, 7, -4, 13, -12, 7, -20, 12, -25, 4], edge(0x8a3a6a)); P([-19, -12, 13, -11, 16.6, 5, 12, 9.6, 4, 4.6, -4, 10.6, -12, 4.6, -20, 9.6, -23.6, 3], 0xa84a80); P([-19, -12, 13, -11, 13.6, -8, -20, -9], GOLD);
}
const MORTIS: Fig = {
  s: 34, sx: 1.06, sy: 1.16, a: 0x5a4e8c, b: 0x2e2650, h: 0x8a7cc4, arm: reaver, len: [16, 64], both: -11, big: 2.2, smear: 0xd4c0ff,
  back: (X, w, h, q, m) => {
    cloak(X, w, h, 28, m, 0x5a2a5e, 0xa03a6a, q, 6);
    // a banner spear on his back with a tatter of cold fire
    if (drawn) return; const f = Math.sin(m.clock * 5) * 2 + m.cape * 10; X.line2(w * 0.5, 0, w * 0.86, -h - 32, edge(q(IRON))); X.poly2([w * 0.5 - 1.4, 0, w * 0.5 + 1.4, 0, w * 0.86 + 1.4, -h - 32, w * 0.86 - 1.4, -h - 32], q(IRON)); X.poly2([w * 0.86 - 4, -h - 32, w * 0.86, -h - 44, w * 0.86 + 4, -h - 32], q(STEEL));
    X.poly2([w * 0.86, -h - 30, w * 0.86 - 19 + f, -h - 27, w * 0.86 - 13 + f, -h - 20, w * 0.86 - 20 + f, -h - 12, w * 0.8, -h - 12], edge(q(VIO))); X.poly2([w * 0.86, -h - 28.6, w * 0.86 - 16 + f, -h - 26, w * 0.86 - 11 + f, -h - 20, w * 0.82, -h - 20], q(0xd0b0ff)); X.poly2([w * 0.82, -h - 20, w * 0.86 - 11 + f, -h - 20, w * 0.86 - 17 + f, -h - 13, w * 0.8, -h - 13], q(VIO));
  },
  front: (X, w, h, q, m) => {
    // tassets, a breastplate, a cold stone in it
    for (let i = 0; i < 4; i++) plate(X, -w + 1 + i * ((w * 2 - 2) / 4), h * 0.5, (w * 2 - 2) / 4, h * 0.5, i & 1 ? 0x6a5ea4 : 0x5a4e90, q); X.q(-w, h * 0.42, w * 2, 4.4, q(DARK)); X.q(-w, h * 0.42, w * 2, 1.2, q(GOLD));
    plate(X, -w * 0.76, -h * 0.12, w * 1.52, h * 0.54, 0x7468b0, q); X.poly2([0, h * 0.0, 5, h * 0.15, 0, h * 0.32, -5, h * 0.15], edge(q(VIO))); X.poly2([0, h * 0.03, 3.6, h * 0.15, 0, h * 0.28, -3.6, h * 0.15], q(0xe8d8ff)); X.glow(0, h * 0.15, 16, VIO, 0.4 + pulse(m.clock, 3) * 0.2);
    for (const o of [-1, 1]) {
      cutout(X, [o * (w - 7), -h * 0.56, o * (w + 6), -h * 0.5, o * (w + 12), -h * 0.14, o * (w + 9), h * 0.02, o * (w - 7), h * 0.02], [o * (w - 6), -h * 0.5, o * (w + 5), -h * 0.45, o * (w + 10.4), -h * 0.13, o * (w + 8), -h * 0.02, o * (w - 6), -h * 0.02], 0x7a6ebc, q); X.poly2([o * (w - 6), -h * 0.5, o * (w + 5), -h * 0.45, o * (w + 7), -h * 0.32, o * (w - 6), -h * 0.36], q(0xb0a4ec)); X.poly2([o * (w + 3), -h * 0.46, o * (w + 9), -h * 0.36, o * (w + 13), -h * 0.86], edge(q(STEEL))); X.poly2([o * (w + 4.4), -h * 0.46, o * (w + 8.4), -h * 0.38, o * (w + 11.6), -h * 0.76], q(STEEL));
    }
    // the helm: a tall ridge, two wings of steel, a plume of cold fire
    { const f = m.cape * 14; for (let i = 0; i < 4; i++) { const u = i * 0.25, b = Math.sin(m.clock * 9 + i * 1.7) * 2; X.poly2([-5 + i * 1.4, -h - 8, 5 - i * 1.2, -h - 8, 4 + f * (1 - u) + b, -h - 30 + i * 5], q([0x7a3ad8, VIO, 0xd0b0ff, 0xffffff][i])); } X.glow(f * 0.4, -h - 16, 20, VIO, 0.4); }
    cutout(X, [-w - 1, -h * 0.44, -w - 1, -h * 0.86, -w * 0.5, -h - 9, w * 0.5, -h - 9, w + 1, -h * 0.86, w + 1, -h * 0.44, 0, -h * 0.26], [-w + 0.2, -h * 0.5, -w + 0.2, -h * 0.84, -w * 0.46, -h - 7.8, w * 0.46, -h - 7.8, w - 0.2, -h * 0.84, w - 0.2, -h * 0.5, 0, -h * 0.33], 0x7a6ebc, q); X.poly2([-w * 0.46, -h - 7.8, w * 0.46, -h - 7.8, w * 0.72, -h * 0.94, -w * 0.72, -h * 0.94], q(0xb0a4ec)); X.poly2([-2.4, -h - 8, 2.4, -h - 8, 3.4, -h * 0.5, 0, -h * 0.32, -3.4, -h * 0.5], q(GOLD));
    for (const o of [-1, 1]) { X.poly2([o * (w - 2), -h * 0.86, o * (w + 5), -h * 0.98, o * (w + 9), -h - 17, o * (w + 1), -h - 5], edge(q(STEEL))); X.poly2([o * (w - 1), -h * 0.9, o * (w + 4), -h * 0.99, o * (w + 7.6), -h - 14, o * (w + 1.4), -h - 4], q(STEEL)); }
  },
};
const IZAK: Fig = {
  s: 32, sx: 1, sy: 1.16, a: BONE, b: BONED, h: BONE, arm: crook, big: 1.8,
  back: (X, w, h, q, m) => {
    cloak(X, w, h, 22, m, 0x1f6a6c, 0x3aa89c, q, 6);
    // a high collar behind the head
    for (const o of [-1, 1]) { X.poly2([o * 3, -h * 0.5, o * (w + 3), -h * 0.4, o * (w + 13), -h - 11, o * (w * 0.6), -h - 3], edge(q(0x2a8a86))); X.poly2([o * 4, -h * 0.5, o * (w + 2), -h * 0.44, o * (w + 11), -h - 8.6, o * (w * 0.6), -h - 1.6], q(0x3aa89c)); X.line2(o * (w + 2), -h * 0.44, o * (w + 11), -h - 8.6, q(GOLD)); }
  },
  front: (X, w, h, q, m) => {
    // robes, a stole with gold signs
    cutout(X, [-w - 1, -h * 0.12, w + 1, -h * 0.12, w + 5, h + 2, -w - 5, h + 2], [-w, -h * 0.08, w, -h * 0.08, w + 3.6, h + 1, -w - 3.6, h + 1], 0x2a7e80, q); X.q(-w, -h * 0.08, w * 2, 2, q(0x7ae0d0)); for (const o of [-1, 1]) { X.poly2([o * 4, -h * 0.1, o * 11, -h * 0.1, o * 13, h, o * 5.6, h], q(0xe8d8a8)); X.poly2([o * 4, -h * 0.1, o * 5.4, -h * 0.1, o * 7, h, o * 5.6, h], q(GOLD)); for (let i = 0; i < 3; i++) X.q(o * (8.6 + i * 0.5) - 1.6, h * (0.14 + i * 0.27), 3.2, 3.2, q(0x2a8a86)); }
    X.q(-w - 1, h * 0.94, w * 2 + 2, 2, q(GOLD));
    // a mitre of gold: tall, split, a green stone
    const b = Math.sin(m.clock * 3) * 0.6;
    cutout(X, [-w - 1.6, -h * 0.5, -w - 1.6, -h * 0.84, w + 1.6, -h * 0.84, w + 1.6, -h * 0.5], [-w - 0.6, -h * 0.55, -w - 0.6, -h * 0.8, w + 0.6, -h * 0.8, w + 0.6, -h * 0.55], GOLD, q); for (let i = 0; i < 5; i++) X.q(-w + 2 + i * ((w * 2 - 7) / 4), -h * 0.73, 3, 3, q(i === 2 ? 0x5af0c8 : 0xc05a7a));
    // one tall point, its back panel a shade darker behind it; a band of white and gold runs up the middle
    X.poly2([-w * 0.7, -h * 0.86, w * 0.7, -h * 0.86, w * 0.86, -h - 12 + b, 0, -h - 21 + b, -w * 0.86, -h - 12 + b], edge(q(0xb87a30)));
    cutout(X, [-w - 0.6, -h * 0.84, w + 0.6, -h * 0.84, w + 1.4, -h - 5 + b, 0, -h - 25 + b, -w - 1.4, -h - 5 + b], [-w + 0.6, -h * 0.86, w - 0.6, -h * 0.86, w + 0.2, -h - 4.6 + b, 0, -h - 23.2 + b, -w - 0.2, -h - 4.6 + b], 0xf0b84c, q);
    X.poly2([-w + 0.6, -h * 0.86, -2, -h * 0.86, -2, -h - 21.4 + b, -w - 0.2, -h - 4.6 + b], q(0xffdc88));
    X.q(-3, -h - 17 + b, 6, h * 0.14 + 17, q(0xe89a3c)); X.q(-2, -h - 18.5 + b, 4, h * 0.14 + 18.5, q(0xfff0d0));
    X.line2(-w * 0.62, -h - 7 + b, -4, -h - 7 + b, q(0xc87e34)); X.line2(4, -h - 7 + b, w * 0.62, -h - 7 + b, q(0xc87e34));
    X.poly2([0, -h - 14 + b, 6, -h - 7 + b, 0, -h + b, -6, -h - 7 + b], edge(q(0x2a9a86))); X.poly2([0, -h - 12 + b, 4.4, -h - 7 + b, 0, -h - 2 + b, -4.4, -h - 7 + b], q(0x8affe0)); X.glow(0, -h - 7 + b, 16, 0x5af0c8, 0.5);
  },
};
/** the lord as he comes (0), burning (1), as he truly is (2) */
const lord = (ph: number, fire: number, hue: number): Fig => ({
  s: [38, 40, 47][ph], sx: 1.02, sy: 1.18, a: [0x6a4a7e, 0x74405e, 0x4c3480][ph], b: [0x34244a, 0x40203a, 0x241644][ph], h: [0x8672b0, 0xa06c86, 0x7a60c0][ph], arm: doom(fire, hue), len: [24, 84], both: ph === 2 ? undefined : -12, big: 2.8 + ph * 0.3, smear: mix(hue, 0xffffff, 0.45),
  back: (X, w, h, q, m) => {
    cloak(X, w, h, 36 + ph * 8, m, [0x8a2444, 0xa82a34, 0x5a1c78][ph], [0xd0385a, 0xff6a3a, 0xb050f0][ph], q, 7);
    // once he burns, so does the cloak's hem
    if (ph) for (let i = 0; i < 9; i++) { const f = (m.clock * 1.4 + i * 0.37) % 1, u = lerp(-w - 18, w + 18, i / 8) + m.cape * 20, v = h + 10 - f * 12, r = (1 - f) * 5; X.disc(u, v, r, i & 1 ? hue : 0xffd080, (1 - f) * 0.8); }
    for (const o of [-1, 1]) { X.poly2([o * 4, -h * 0.4, o * (w + 5), -h * 0.24, o * (w + 17), -h - 13, o * (w * 0.7), -h - 2], edge(q(0x5a1c3a))); X.poly2([o * 5, -h * 0.4, o * (w + 4), -h * 0.28, o * (w + 14.6), -h - 10, o * (w * 0.7), -h - 0.6], q([0xb02c4e, 0xd8403a, 0x7a2ca8][ph])); X.line2(o * (w + 4), -h * 0.28, o * (w + 14.6), -h - 10, q(GOLD)); X.line2(o * (w + 5), -h * 0.28, o * (w + 15.6), -h - 10, q(GOLD)); }
  },
  front: (X, w, h, q, m) => {
    const A = [0x584880, 0x5c3a5c, 0x463278][ph], L = mix(A, 0xffffff, 0.34);
    for (let i = 0; i < 5; i++) { const u = -w + i * ((w * 2) / 5); X.poly2([u, h * 0.44, u + (w * 2) / 5, h * 0.44, u + (w * 2) / 5, h * 0.86, u + w / 5, h + 3, u, h * 0.86], edge(q(A))); X.poly2([u + 1, h * 0.44, u + (w * 2) / 5 - 1, h * 0.44, u + (w * 2) / 5 - 1, h * 0.82, u + w / 5, h + 1, u + 1, h * 0.82], q(i & 1 ? A : mix(A, 0xffffff, 0.14))); }
    X.q(-w, h * 0.36, w * 2, 5, q(DARK)); X.q(-w, h * 0.36, w * 2, 1.4, q(GOLD)); X.poly2([0, h * 0.28, 7, h * 0.44, 0, h * 0.62, -7, h * 0.44], edge(q(GOLD))); X.poly2([0, h * 0.32, 5, h * 0.44, 0, h * 0.57, -5, h * 0.44], q(hue));
    // the breast: two plates and the fire between them
    for (const o of [-1, 1]) { X.poly2([o * 1.6, -h * 0.18, o * w * 0.84, -h * 0.26, o * w * 0.7, h * 0.32, o * 1.6, h * 0.24], edge(q(A))); X.poly2([o * 2.8, -h * 0.13, o * w * 0.78, -h * 0.2, o * w * 0.66, h * 0.27, o * 2.8, h * 0.18], q(A)); X.poly2([o * 2.8, -h * 0.13, o * 6, -h * 0.14, o * 5, h * 0.19, o * 2.8, h * 0.18], q(L)); }
    X.q(-1.4, -h * 0.16, 2.8, h * 0.4, q(hue)); X.q(-0.6, -h * 0.12, 1.2, h * 0.32, q(0xfff0d0)); X.glow(0, h * 0.04, 20 + ph * 8, hue, 0.4 + pulse(m.clock, 3) * 0.2);
    if (ph) for (const [a, b, c, d] of [[0.74, -0.18, 0.44, -0.04], [0.44, -0.04, 0.52, 0.06], [0.52, 0.06, 0.06, 0.16], [-0.06, 0.16, -0.3, 0.24], [-0.3, 0.5, -0.42, 0.66], [-0.42, 0.66, -0.36, 0.8]]) X.line2(a * w, b * h, c * w, d * h, q(mix(hue, 0xffffff, 0.3)));
    for (const o of [-1, 1]) {
      const S = 1 + ph * 0.12;
      cutout(X, [o * (w - 9), -h * 0.6, o * (w + 5 * S), -h * 0.6, o * (w + 16 * S), -h * 0.2, o * (w + 10 * S), h * 0.06, o * (w - 9), h * 0.02], [o * (w - 8), -h * 0.55, o * (w + 4.4 * S), -h * 0.55, o * (w + 14 * S), -h * 0.2, o * (w + 9 * S), h * 0.01, o * (w - 8), -h * 0.03], A, q); X.poly2([o * (w - 8), -h * 0.55, o * (w + 4.4 * S), -h * 0.55, o * (w + 9 * S), -h * 0.38, o * (w - 8), -h * 0.38], q(L)); X.poly2([o * (w - 8), -h * 0.12, o * (w + 11 * S), -h * 0.1, o * (w + 9 * S), 0, o * (w - 8), -h * 0.03], q(GOLD));
      for (const [u, v, l] of [[3, -0.56, 12], [10, -0.36, 10]] as const) { X.poly2([o * (w + u - 3), h * v + 1, o * (w + u + 4), h * v + 4, o * (w + u + 6), h * v - l * S], edge(q(BONE))); X.poly2([o * (w + u - 1.6), h * v + 1, o * (w + u + 3), h * v + 3, o * (w + u + 5), h * v - l * S + 3], q(BONE)); }
    }
    // the crowned helm and its horns
    const H = [23, 27, 36][ph], B = [13, 15, 21][ph];
    for (const o of [-1, 1]) { horn(X, o, o * (w - 3), -h * 0.86, H, B, 6 + ph, ph === 2 ? 0x8a6ad0 : 0xd8c4b0, q); if (ph === 2) horn(X, o, o * (w - 2), -h * 0.6, 16, 13, 4.4, 0x8a6ad0, q); }
    cutout(X, [-w - 1, -h * 0.5, -w - 1, -h * 0.94, -w * 0.6, -h - 7, w * 0.6, -h - 7, w + 1, -h * 0.94, w + 1, -h * 0.5, 0, -h * 0.28], [-w + 0.2, -h * 0.55, -w + 0.2, -h * 0.92, -w * 0.57, -h - 5.8, w * 0.57, -h - 5.8, w - 0.2, -h * 0.92, w - 0.2, -h * 0.55, 0, -h * 0.35], A, q); X.poly2([-w * 0.57, -h - 5.8, w * 0.57, -h - 5.8, w * 0.8, -h * 0.98, -w * 0.8, -h * 0.98], q(L));
    X.q(-w - 1, -h * 0.84, w * 2 + 2, 5.6, edge(q(GOLD))); X.q(-w, -h * 0.84 + 1, w * 2, 3.6, q(GOLD)); X.q(-w, -h * 0.84 + 1, w * 2, 1.2, q(0xfff0b8)); for (let i = -2; i < 3; i++) { const u = i * w * 0.42, T = i ? (i & 1 ? 9 : 7) : 14; X.poly2([u - 4, -h * 0.84 + 1, u + 4, -h * 0.84 + 1, u, -h * 0.84 - T], edge(q(GOLD))); X.poly2([u - 2.6, -h * 0.84 + 1, u + 2.6, -h * 0.84 + 1, u, -h * 0.84 - T + 2.6], q(0xffdc78)); }
    X.poly2([0, -h * 0.98, 4, -h * 0.82, 0, -h * 0.64, -4, -h * 0.82], edge(q(hue))); X.poly2([0, -h * 0.94, 2.8, -h * 0.82, 0, -h * 0.68, -2.8, -h * 0.82], q(mix(hue, 0xffffff, 0.45)));
  },
});

// ---------------- how they stand ----------------
/** the angle a, written the way that is nearest to b */
const near = (a: number, b: number) => { const d = (a - b) % TAU; return b + (d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d); };
/** a turning blade that is at a, going n: the hand goes before it, the body leans into it */
const along = (a: number, n: number, A: number, R: number, live: boolean): Pose => ({ a: a + n * 0.1, ha: a - n * 0.12, hr: R, oa: a - n * 0.9, or: R * 0.8, lean: Math.cos(A) * 0.14, low: 0.08, sharp: true, trail: live });
const SPEAR: Fig = { ...MORTIS, arm: standard, len: undefined, both: -26 };
export const mortis: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 25, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0;
  let p: Pose = carry(F, R, m?.walk ?? 0), fig = MORTIS; drawn = false;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) p = { a: -Q, ha: -Q + s * 0.3, hr: R + 8, oa: -Q - s * 0.5, or: R, low: -0.06 };
  else if (k > 0) p = blow(F, 1, k, 0, R);
  else if (z && z.k === ECHO && t < 0.24) p = blow(z.a, Math.sign(z.n), u, clamp((t + 0.06) / 0.18, 0, 1), R);
  else if (z && z.k === RIDE && t < RIDE_D + 0.12) {
    // up he goes; the blade hangs out to the inside of the bow
    const live = t > 0 && t < RIDE_D, w = Math.sign(z.n), a = rideA(z, t) + (w * Math.PI) / 2, d = Math.cos(a) >= 0 ? 1 : -1, in0 = rideA(z, t) + Math.PI, f = clamp(z.t / 0.3, 0, 1), off = clamp((t - RIDE_D) / 0.12, 0, 1);
    if (live) [x, y] = rideAt(z, t).map(Math.round);
    if (live) for (let i = 5; i; i--) { const [X, Y] = rideAt(z, t - i * 0.03); if (t > i * 0.03) g.ellipse(X, Y + 4, 34 - i * 3, 22 - i * 2, VIO, 0.13, true); }
    steed(g, x + d * 6, y + 8, d, time, live ? 1 : 0, f * (1 - off)); y -= Math.round(22 * f * (1 - off)) - (live ? Math.round(Math.sin(time * 25) * 3) : 0);
    p = live ? { a: in0 - w * 0.75, ha: in0 - w * 0.3, hr: R + 6, oa: a, or: R, lean: Math.cos(a) * 0.24, sharp: true, trail: true } : { a: in0 + w * lerp(0.4, 1.9, u), ha: in0 + w * lerp(0.2, 1.1, u), hr: R + 3, oa: a, or: R, lean: -Math.cos(a) * 0.14 * u };
  } else if (z && z.k === PIKE && t < HEAVE + 0.4) {
    fig = SPEAR; drawn = true; const f = clamp((t + 0.07) / 0.09, 0, 1), T = t - HEAVE, C = Math.cos(z.a);
    if (t < 0.2) p = { a: z.a, ha: z.a - s * 0.2 * (1 - f), hr: lerp(R - 24 * u, R + 24, f), oa: z.a, or: R, lean: C * lerp(-0.2 * u, 0.3, f), low: 0.1 * u, sharp: f > 0 };
    else if (T < 0) { const q = clamp((t - 0.2) / (HEAVE - 0.24), 0, 1); p = { a: z.a - z.n * 0.3 * q, ha: z.a - z.n * 0.25 * q, hr: lerp(R + 24, R - 6, q), oa: z.a, or: R, lean: -C * 0.18 * q, low: 0.12 * q }; }
    else { const a = heaveAt(z); p = { ...along(a, z.n, z.a, R + 6, false), a, sharp: true }; if (T > HEAVE_D) p.sharp = false; }
  } else if (z && z.k === HARVEST) {
    const T = t - REEL, up: Pose = { a: -Q + s * 0.1, ha: -Q + s * 0.35, hr: R + 9, oa: -Q - s * 0.35, or: R + 9, low: -0.08 };
    if (T < -0.34) p = u < 0.4 ? { ...up, ha: lerp(Q - s, -Q + s * 0.35, u / 0.4), a: lerp(s > 0 ? 0 : -Math.PI, -Q + s * 0.1, u / 0.4) } : up;
    else if (T < -0.05) { const q = clamp((T + 0.34) / 0.26, 0, 1); p = { a: z.a - z.n * lerp(1.2, 2.2, q), ha: z.a - z.n * lerp(0.8, 1.4, q), hr: R, oa: z.a, or: R, low: 0.16 * q, lean: -Math.cos(z.a) * 0.12 * q }; }
    else { const f = clamp((T + 0.05) / 0.24, 0, 1); p = along(z.a + z.n * (f * (2 - f) * TAU - 1.4), z.n, z.a, R + 6, f < 1); }
    // what has come home sits along the blade
    if (t > 0) { const q = clamp(t / HOME_D, 0, 1); for (let i = 0; i < 6; i++) { const M = rigs.get(e); if (!M || T > 0.1) break; const d = 20 + i * 8; tongue(g, M.x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * d, M.y + Math.sin(M.ha) * M.hr * 0.9 + Math.sin(M.a) * d + 3, 22 * q, 6, i, time, VIO, 0.9, PALE); } }
  }
  figure(g, e, Math.round(x), y, time, fig, p, look, 1, wink); drawn = false;
  void hurt;
  coat(g, e, x, y, 52, VIO, time, open);
  if (open) stars(g, x, y - 50, time);
};
export const izak: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 24, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, up = soft(e, 'hover', open ? 0 : 5, time, 10) + (open ? 0 : Math.sin(time * 2.6) * 2.4), z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0;
  let p: Pose = { a: -Q + s * 0.12, ha: Q - s * 1.2, hr: R, oa: Q + s * 0.9, or: R }, lit = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) p = { a: -Q + s * 0.14, ha: -Q + s * 0.7, hr: R + 6, oa: -Q - s * 0.8 + Math.sin(time * 5) * 0.2, or: R + 5 };
  else if (k > 0) p = { a: -Q + s * 0.1, ha: lerp(Q - s * 1.2, -Q + s * 0.7, ease.outCubic(k)), hr: R + 6 * k, oa: lerp(Q + s * 0.9, -Q - s * 0.7, k), or: R + 4 * k, lean: -s * 0.1 * k };
  // he writes in the air what stands on the floor a moment later
  else if (z && z.k === STROKE) { p = z.v ? blow(F, z.n * s, u, clamp((t + 0.08) / 0.2, 0, 1), R, 0.8) : hew(F, u, clamp((t + 0.1) / 0.12, 0, 1), R); lit = u * (t > 0 ? clamp(1 - t / 0.3, 0.15, 1) : 1); }
  else if (z && z.k === HAND) {
    // the hand in the ink does as his own does
    const f = clamp((t + 0.13) / 0.14, 0, 1), g0 = clamp((t - 0.45) / 0.2, 0, 1), A = Math.atan2(z.y - y, z.x - x), n = Math.cos(A) >= 0 ? 1 : -1; p = { a: -Q + s * 0.12, ha: Q - s * 1.2, hr: R, oa: lerp(lerp(Q + n * -0.6, -Q + n * 0.3, ease.outCubic(u)), -Q + n * 1.9, f), or: R + 12 * u + 8 * g0, lean: Math.cos(A) * lerp(-0.12 * u, 0.2, f), low: 0.08 * f, sharp: f > 0 }; lit = u * (t > 0 ? clamp(1 - t / 0.3, 0.15, 1) : 1);
  } else if (z && z.k === TOME) { const f = clamp((t + 0.1) / 0.11, 0, 1); p = { a: lerp(-Q + s * 0.14, -Q + s * 0.9, f), ha: lerp(lerp(Q - s * 1.2, -Q + s * 0.45, ease.outCubic(u)), Q - s * 1.1, f), hr: R + 10 * u, oa: lerp(lerp(Q + s * 0.9, -Q - s * 0.45, ease.outCubic(u)), Q + s * 1.1, f), or: R + 10 * u, low: lerp(-0.12 * u, 0.2, f), sharp: f > 0 }; lit = u * (t > 0 ? clamp(1 - t / 0.3, 0.15, 1) : 1); }
  else if (z && z.k === DOMINO) { const f = clamp((t + 0.08) / 0.12, 0, 1), C = Math.cos(z.a); p = { a: lerp(-Q + s * 0.14, z.a, f), ha: lerp(z.a - s * 1.2 * u, z.a, f), hr: lerp(R - 8 * u, R + 16, f), oa: z.a + s * 0.5 * (1 - f), or: lerp(R - 8 * u, R + 14, f), lean: C * lerp(-0.18 * u, 0.28, f), low: 0.1 * u, sharp: f > 0 }; lit = u * (t > 0 ? clamp(1 - t / 0.3, 0.15, 1) : 1); }
  // pages go round him, flat, in one ring
  const sheets = clamp(soft(e, 'pages', open ? 0 : 1, time, 13), 0, 1), page = (i: number) => { const f = sheets, a = time * (0.9 + lit * 0.6) + (i * TAU) / 5, r = 41 + Math.sin(time * 2 + i) * 2 + lit * 5 - (1 - sheets) * 30, B = new Xf(g, x + Math.cos(a) * r, y - up + Math.sin(a) * r * 0.86, Math.sin(time * 1.6 + i) * 0.3); B.q(-6 * f, -7 * f, 12 * f, 14 * f, edge(0xe8d8a8)); B.q(-5 * f, -6 * f, 10 * f, 12 * f, 0xfff4d4); if (f > 0.8) for (let j = 0; j < 3; j++) B.q(-3.4, -4 + j * 3.4, j === 2 ? 4 : 6.8, 1.2, 0xc89a78); };
  if (sheets > 0.1) for (let i = 0; i < 5; i++) page(i);
  const M = figure(g, e, Math.round(x), y - up, time, IZAK, p, look, 1, wink);
  void hurt;
  if (lit > 0) g.glow(M.x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * 46, M.y + Math.sin(M.ha) * M.hr * 0.9 + Math.sin(M.a) * 46, 20 + lit * 24, 0x5af0c8, 0.4 + lit * 0.5);
  coat(g, e, x, y, 56, 0x5af0c8, time, open);
  if (open) stars(g, x, y - 52, time);
};

/** the lord's body, wherever a scene wants him */
export const valzer: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const sc = e.scene(), t = e.t, ph = sc === SHIFT && t < RISES ? e.phase - 1 : e.phase, hue = HUES[ph], z = sc ? null : doing(e, time), F = e.face, R = [28, 29, 34][ph], open = e.opened && !sc, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4;
  let p: Pose = carry(F, R, m?.walk ?? 0), fire = 1, grow = 1, Y = y, X0 = Math.round(x), armed = true, L = look, both = true;
  if (sc === BIRTH) {
    fire = clamp((t - BURNS) / 0.7, 0, 1);
    const sit = 1 - ease.inOutCubic(clamp((t - STANDS) / 0.8, 0, 1)), w = clamp((t - SWINGS) / 0.22, 0, 1), up = ease.outCubic(clamp((t - BURNS - 0.35) / 0.6, 0, 1));
    armed = t > CALLS; Y = y + sit * 7 - 6 * (1 - sit) * clamp((OPENS - t) / 0.4, 0, 1);
    p = t < CALLS ? { a: 0, ha: Q - 0.85 - (1 - sit) * 0.3, hr: R - sit * 4, oa: Q + 0.85, or: R - sit * 4, low: sit * 0.24 }
      : w > 0 ? { a: lerp(-Q - 0.2, Q - 0.35, ease.outCubic(w)), ha: lerp(-Q - 0.2, Q - 0.5, ease.outCubic(w)), hr: R + 6, oa: Q + 0.9, or: R, low: 0.18 * w, sharp: true, trail: w < 1 }
        : { a: lerp(Q, -Q - 0.2 + TAU, up) - (up >= 1 ? TAU : 0), ha: lerp(0.2, -Q - 0.2, up), hr: R + up * 9, oa: Q + 0.7, or: R, low: -0.06 * up };
    if (t < STANDS) L = { ...look, flash: false };
  } else if (sc === SHIFT) {
    const kn = clamp(t / KNEEL, 0, 1) * (1 - ease.outBack(clamp((t - RISES) / 0.5, 0, 1))), up = clamp((t - RISES) / 0.4, 0, 1), sh = t > GATHER && t < RISES ? Math.sin(time * 60) * 2 * ((t - GATHER) / (RISES - GATHER)) : 0;
    X0 = Math.round(x + sh); Y = y + kn * 6; if (up > 0 && up < 1) grow = 1 + Math.sin(up * Math.PI) * 0.16;
    p = up > 0 ? { a: -Q + 0.3, ha: -Q + 0.5, hr: R + 10, oa: -Q - 0.8, or: R + 8, low: -0.1 } : { a: Q, ha: Q - 0.3, hr: 12, oa: Q + 0.4, or: 12, low: 0.3 * kn, lean: 0.06 };
    if (t > GATHER && t < RISES) L = { ...look, flash: Math.sin(time * 40) > 0.75 - (t - GATHER) * 0.5 };
  } else if (sc === FALL) {
    const f = clamp(t / PLANT, 0, 1), sh = t > CRACKS[0] && t < EMBERS ? Math.sin(time * 50) * 1.4 : 0;
    X0 = Math.round(x + sh); Y = y + ease.inQuad(f) * 9; fire = 1 - clamp((t - PLANT) / 1.4, 0, 1);
    p = { a: Q, ha: Q - 0.24 * (1 - f), hr: lerp(R, 10, f), oa: Q + 0.3, or: lerp(R, 11, f), low: 0.32 * f, lean: Math.sin(time * 3) * 0.03 };
    armed = false;
  } else if (open) p = spentPose(F, R, time);
  else if (k > 0) p = ph === 2 ? { ...blow(F, 1, k, 0, R), oa: -Q - s * 0.8, or: R + 8 } : blow(F, 1, k, 0, R);
  else if (z) {
    const T = z.t - z.w, u = clamp(z.t / z.w, 0, 1), one: Pose = ph === 2 ? { a: 0, ha: 0, hr: 0, oa: -Q - s * 0.8, or: R + 8 } : { a: 0, ha: 0, hr: 0, oa: 0, or: 0 }, own = (q: Pose): Pose => (ph === 2 ? { ...q, oa: one.oa, or: one.or } : q), hand = (n: number, o: number): Pose => ({ ...carry(F, R, 0), oa: lerp(Q + s * 0.6, -Q - s * 0.5, n), or: R + o });
    if (z.k === CURTAIN) {
      // he draws it across the floor, walks behind it, and is through
      const f = clamp((T + 0.08) / 0.2, 0, 1), V = T - RIP; p = V > -0.5 ? blow(z.a, z.n, clamp((V + 0.5) / 0.38, 0, 1), clamp((V + 0.07) / 0.18, 0, 1), R + 3) : T < 0.35 ? blow(z.a, -z.n, u, f, R) : { ...carry(F, R, m?.walk ?? 0) };
    } else if (z.k === EMBER) {
      // the free hand opens, and shuts on every third of them
      const n = Math.floor((T + 0.3) / z.v), V = T - n * z.v, shut = T > -0.3 && n < z.n ? clamp(1 - Math.abs(V) / 0.13, 0, 1) : 0; p = hand(ease.outBack(clamp(u * 1.8, 0, 1)), 12 - shut * 9); p.low = shut * 0.1 - 0.04; p.lean = -s * 0.08 + s * 0.16 * shut; both = false;
      if (T < 0) { const c = u * TAU; X0 += Math.round(Math.sin(c) * 3); }
    } else if (z.k === JUDGE) { const f = clamp((T + 0.12) / 0.13, 0, 1); p = T > 0.3 ? { a: z.a, ha: z.a, hr: lerp(R + 13, R, clamp((T - 0.3) / 0.3, 0, 1)), oa: z.a - s * 0.5, or: R, low: 0.1 } : { a: lerp(-Q - s * 0.12, near(z.a, -Q), f * f), ha: lerp(-Q + s * 0.26, near(z.a, -Q), f * f), hr: lerp(lerp(R, R + 5, u), R + 13, f), oa: -Q, or: R, lean: s * lerp(-0.12 * u, 0.26, f), low: lerp(-0.1 * u, 0.12, f), sharp: true }; if (T < 0) X0 += Math.round(Math.sin(time * 46) * 1.4 * u); fire = 1; }
    else if (z.k === SUN) {
      const V = T; if (V < -0.5) { p = hand(ease.outBack(clamp(u * 2, 0, 1)), 14); both = false; } else p = blow(z.a, 1, clamp((V + 0.5) / 0.4, 0, 1), clamp((V + 0.06) / 0.2, 0, 1), R + 4, 1.05);
      if (V > -0.05 && V < 0.2) for (let i = 5; i; i--) g.ellipse(x - Math.cos(z.a) * i * 13, y - Math.sin(z.a) * i * 13, 26 - i * 2, 26 - i * 2, hue, 0.12, true);
    } else if (z.k === PRESS) { p = T > 0 && T < PRESS_D + 0.05 ? along(pressAt(z), z.n, z.a, R + 5, true) : T > 0 ? own(blow(z.a, z.n, 1, 1, R)) : own(blow(z.a, z.n, ease.inOutCubic(clamp(u * 1.15, 0, 1)), 0, R, 0.95)); }
    else if (z.k === HELL) {
      const V = T - tearT(z); if (V > -0.05) { const f = clamp((V + 0.05) / 0.26, 0, 1); p = along(z.a + f * (2 - f) * TAU, 1, z.a, R + 6, f < 1); }
      else { const f = clamp((T + 0.62) / 0.1, 0, 1), pull = clamp((V + 0.4) / 0.3, 0, 1); p = { a: Q, ha: Q - 0.02, hr: f < 1 ? lerp(-R * 0.9, -2, f * f) : -2 - pull * 3, oa: Q, or: 4, low: lerp(-0.12 * u, 0.12, f) + pull * 0.08, sharp: f > 0 }; if (pull > 0) X0 += Math.round(Math.sin(time * 60) * 1.5 * pull); }
    } else if (z.k === DRAKE) { const V = z.t - (z.w - 0.86); p = own(blow(F, e.sub & 1 ? 1 : -1, clamp(1 + V / 0.24, 0, 1), clamp((V + 0.04) / 0.2, 0, 1), R)); }
  }
    if (sc === FALL && t > EMBERS) {
    // he goes from the feet up; what is left of him is drawn above the line only
    const f = clamp((t - EMBERS) / (GONE - EMBERS), 0, 1);
    if (f < 1) { figure(g, e, X0, Y - f * 10, time, { ...lord(ph, 0, hue), arm: undefined, len: undefined, both: undefined }, p, { ...look, flash: Math.sin(time * 30) > 0.9 - f * 1.6 }, 1 - ease.inCubic(f), false); }
  } else {
    const fig = lord(ph, fire, hue);
    figure(g, e, X0, Y, time, armed ? (both ? fig : { ...fig, both: undefined }) : { ...fig, arm: undefined, len: undefined, both: undefined }, p, L, grow, wink);
  }
  void hurt;
  // his own blade, standing in the floor before him, until it falls over
  if (sc === FALL && t > PLANT * 0.6) { const f = clamp((t - PLANT * 0.6) / (PLANT * 0.4), 0, 1), fall = ease.inCubic(clamp((t - TOPPLE) / 0.5, 0, 1)), W = new Xf(g, x + 2, y - 30 - (1 - f) * 20 + fall * 38, Q + fall * 1.4); doom(fire, hue)(W, (c) => c); }
  if (sc === FALL && t < EMBERS + 0.8) { const n = CRACKS.filter((T) => t > T).length; for (let i = 0; i < n * 3; i++) { const a = i * 2.4 + 0.4 + time * 0.12, L0 = 74 + ((i * 37) % 5) * 13 + Math.sin(time * 9 + i) * 8, c = Math.cos(a), u = Math.sin(a), w = 7 - (i % 3); for (const [r, z, al] of [[1, w, 0.28], [0.72, w * 0.5, 0.5]] as const) g.tri(x - u * z, y - 6 + c * z, x + u * z, y - 6 - c * z, x + c * L0 * r, y - 6 + u * L0 * r, 0xffe0a0, al, true); } g.glow(x, y - 6, 40 + n * 16, 0xffd890, 0.5 + n * 0.1); }
  if (sc) return;
  coat(g, e, x, y, [60, 62, 72][ph], hue, time, open);
  if (open) stars(g, x, y - 60, time);
};
