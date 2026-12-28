// The orcs of the fortress and their iron-backed wolf. Those with hands are the player's cube again, broad and heavy, and
// move on the same springs as the folk of the open country (folkArt.ts). No faces, no black lines: one knows them by
// their shoulders, their topknots and what they carry.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { belt, blow, carry, coat, ears, edge, figure, hew, legs, rigOf, rigs, spentPose, stars, type Arm, type Fig, type Pose } from './figures';
import { BALL_AT, BALL_L, CHOP, DRAG, LEAPS, LEAP_T, RAM_T, SHOTS, WHIRL_T, ballOut } from './forts';
import { ANVIL, BRAND, CAST, HAUL, DRAG_RUN, FETCH, GUST, KNOCK, LUNGE, POLE, POLE_D, REAP, REAP_HALF, RIP, RUSH, RUSH_D, SMELT, SMELT_HALF, SPLIT, STEAM, poleA, poleAt, reapAt, smeltAt } from './forges';
import { doing } from './blows';

const Q = Math.PI / 2, IRON = 0x7c879e, STEEL = 0xd4dcec, DARK = 0x4a5268, WOOD = 0x7a4a2c, WOODL = 0xb07a44, GOLD = 0xffc850, LEATHER = 0x6e4028, BONE = 0xfff0d0, RED = 0xd23a3e, HOT = 0xff9a3a;
const SKIN = 0x9cc4a4, SHADE = 0x547c70, HAND = 0xb8dcbc, EAR = 0x84b090;
type Tone = (n: number) => number;
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
/** a block of iron: rim, face, light along the top */
const plate = (X: Xf, u: number, v: number, w: number, h: number, c: number, q: Tone) => { X.q(u, v, w, h, edge(q(c))); X.q(u + 1, v + 1, w - 2, h - 2, q(c)); X.q(u + 1, v + 1, w - 2, Math.max(1, h * 0.22), q(mix(c, 0xffffff, 0.5))); };
/** a shoulder of iron with a spike to it; o: which side */
const pauldron = (X: Xf, w: number, h: number, o: number, s: number, c: number, q: Tone, spike = BONE) => {
  const u = o * (w - 1), v = -h * 0.7;
  X.poly2([u + o * s * 0.2, v - s * 0.2, u + o * s * 0.72, v + s * 0.1, u + o * s * 1.05, v - s * 0.95], edge(q(spike))); X.poly2([u + o * s * 0.32, v - s * 0.16, u + o * s * 0.64, v, u + o * s * 0.95, v - s * 0.72], q(spike));
  X.poly2([u - o * s * 0.55, v - s * 0.32, u + o * s * 0.4, v - s * 0.32, u + o * s * 0.85, v + s * 0.2, u + o * s * 0.85, v + s * 0.72, u - o * s * 0.55, v + s * 0.72], edge(q(c)));
  X.poly2([u - o * s * 0.42, v - s * 0.2, u + o * s * 0.34, v - s * 0.2, u + o * s * 0.71, v + s * 0.24, u + o * s * 0.71, v + s * 0.58, u - o * s * 0.42, v + s * 0.58], q(c));
  X.poly2([u - o * s * 0.42, v - s * 0.2, u + o * s * 0.34, v - s * 0.2, u + o * s * 0.56, v + s * 0.04, u - o * s * 0.42, v + s * 0.04], q(mix(c, 0xffffff, 0.45)));
};
/** hair tied up on top: it whips about after the head */
const topknot = (X: Xf, h: number, L: number, m: { cape: number; sqv: number; clock: number }, c: number, q: Tone) => {
  const f = m.cape * 9 + Math.sin(m.clock * 5) * 0.8, up = clamp(m.sqv * 0.6, -3, 3);
  X.poly2([-3, -h - 3, 3, -h - 3, f + 3, -h - L + up, f - 2, -h - L - 2 + up], edge(q(c))); X.poly2([-2, -h - 3, 2, -h - 3, f + 1.6, -h - L + 1.4 + up, f - 1, -h - L + up], q(c)); X.q(-3.4, -h - 4, 6.8, 3, q(GOLD));
};
const strap = (X: Xf, w: number, h: number, c: number, q: Tone) => { X.poly2([-w, -h * 0.5, -w + 5, -h * 0.62, w, h * 0.3, w - 4, h * 0.42], q(c)); };

// ---------------- what they carry ----------------
const chopper: Arm = (X, c) => {
  X.q(-6, -2, 11, 4, edge(c(WOOD))); X.q(-5, -1, 9, 2, c(WOODL)); X.q(4, -4.6, 3, 9.2, edge(c(DARK))); X.q(4.6, -4, 1.8, 8, c(IRON));
  X.poly2([7, -3.4, 24, -5, 31, -1, 27, 5, 7, 3.4], edge(c(0xa8b2c6))); X.poly2([7, -2.4, 23.6, -3.8, 29.4, -0.8, 26.4, 4, 7, 2.4], c(0xa8b2c6)); X.poly2([7, 1, 26, 1.6, 26.4, 4, 7, 2.4], c(0xffffff)); X.q(10, -1.8, 3, 2, c(0x7a849a));
};
/** a door of a shield, held out to the front along +x */
const tower: Arm = (X, c) => {
  X.poly2([-3, -12, 4, -13, 7, -8, 7, 8, 4, 13, -3, 12], edge(c(0x5a7ab0))); X.poly2([-2, -11, 3.6, -12, 6, -7.6, 6, 7.6, 3.6, 12, -2, 11], c(0x5a7ab0)); X.poly2([2.4, -11.6, 3.6, -12, 6, -7.6, 6, 7.6, 3.6, 12, 2.4, 11.6], c(0xa8c8f0));
  for (const v of [-9, 7]) X.q(-2.6, v, 8.8, 2.4, c(IRON)); X.q(-2, -2.6, 5.6, 5.2, edge(c(GOLD))); X.q(-1, -1.6, 3.6, 3.2, c(GOLD));
};
const hatchet: Arm = (X, c) => {
  X.q(-6, -1.8, 24, 3.6, edge(c(WOODL))); X.q(-5, -0.9, 22, 1.8, c(WOODL)); X.q(-3, -0.9, 5, 1.8, c(RED));
  X.poly2([10, 0, 8.6, 9, 14, 12, 21, 8.4, 18, 0], edge(c(0xa8b2c6))); X.poly2([11.2, 0, 10, 8.2, 14, 10.4, 19.4, 7.6, 16.8, 0], c(0xa8b2c6)); X.poly2([10, 7.6, 14, 9.8, 19.4, 7, 18.8, 5.4, 14, 7.6, 10.4, 5.6], c(0xffffff)); X.q(10, -3.4, 8, 5, edge(c(DARK))); X.q(11, -2.4, 6, 3, c(DARK));
};
const crossbow: Arm = (X, c) => {
  X.q(-13, -2.4, 31, 4.8, edge(c(WOOD))); X.q(-12, -1.4, 29, 2.8, c(WOODL)); X.q(-12, -1.4, 29, 1, c(0xe0b070)); X.poly2([-12, 0, -6, 0, -8, 6, -13, 5], edge(c(WOOD)));
  for (const o of [-1, 1]) { X.poly2([13, 0, 17, 0, 12, o * 9, 6, o * 14, 5, o * 11.6, 10, o * 7], edge(c(DARK))); X.poly2([13.8, 0, 16, 0, 11.2, o * 8.6, 6.4, o * 12.4, 10, o * 7.2], c(IRON)); X.line2(6, o * 12.4, 0, 0, c(BONE)); }
  X.q(0, -0.8, 19, 1.6, c(STEEL)); X.tri(18, -2.6, 23, 0, 18, 2.6, c(GOLD));
};
const ladle: Arm = (X, c) => {
  X.q(-14, -1.8, 32, 3.6, edge(c(DARK))); X.q(-13, -0.9, 30, 1.8, c(IRON)); X.q(-6, -0.9, 5, 1.8, c(LEATHER));
  X.poly2([16, -6.4, 30, -6.4, 28, 5.6, 18, 5.6], edge(c(DARK))); X.poly2([17.2, -5.4, 28.8, -5.4, 27, 4.6, 19, 4.6], c(IRON)); X.q(17.4, -7, 11.2, 3, c(HOT)); X.q(18.4, -7, 9.2, 1.4, c(0xfff0a0));
};
const haft: Arm = (X, c) => { X.q(-9, -2.2, 24, 4.4, edge(c(WOOD))); X.q(-8, -1.2, 22, 2.4, c(WOODL)); X.q(-4, -1.2, 3, 2.4, c(LEATHER)); X.q(2, -1.2, 3, 2.4, c(LEATHER)); X.q(12, -3, 5, 6, edge(c(DARK))); X.q(13, -2, 3, 4, c(IRON)); };
/** the smith's hammer: its head comes straight out of the fire */
const sledge: Arm = (X, c) => {
  X.q(-15, -2.6, 46, 5.2, edge(c(WOOD))); X.q(-14, -1.6, 44, 3.2, c(WOODL)); X.q(-14, -1.6, 44, 1, c(0xe0b070)); for (const u of [-9, -3, 3]) X.q(u, -2, 3, 4, c(LEATHER));
  X.q(25, -17, 19, 34, edge(c(DARK))); X.q(26, -16, 17, 32, c(IRON)); X.q(26, -16, 5, 32, c(0xa8b2c6)); X.q(24, -4, 21, 8, edge(c(GOLD))); X.q(25, -3, 19, 6, c(GOLD));
  for (const o of [-1, 1]) { const v = o < 0 ? -17 : 9; X.q(25, v, 19, 8, edge(c(0xe0602a))); X.q(26, v + 1, 17, 6, c(HOT)); X.q(26, o < 0 ? v + 1 : v + 4, 17, 3, c(0xfff0a0)); }
};
/** the warchief's axe: two blades as broad as a door */
export const greataxe: Arm = (X, c) => {
  X.q(-22, -3, 82, 6, edge(c(WOOD))); X.q(-21, -2, 80, 4, c(WOODL)); X.q(-21, -2, 80, 1.2, c(0xe0b070)); for (const u of [-14, -7, 0, 7]) X.q(u, -2.4, 3.4, 4.8, c(RED)); X.q(-26, -4.4, 7, 8.8, edge(c(GOLD))); X.q(-25, -3.4, 5, 6.8, c(GOLD));
  for (const o of [-1, 1]) {
    X.poly2([34, 0, 28, o * 17, 21, o * 23, 40, o * 30, 60, o * 22, 53, o * 16, 50, 0], edge(c(0x98a4bc))); X.poly2([36, 0, 30.4, o * 17, 25, o * 22.4, 40, o * 28, 56.4, o * 21.4, 51, o * 15.6, 48.4, 0], c(0x98a4bc));
    X.poly2([25, o * 22.4, 40, o * 28, 56.4, o * 21.4, 54, o * 18.6, 40, o * 23, 28.4, o * 19], c(0xffffff)); X.poly2([36, o * 6, 48, o * 6, 47, o * 9, 34.6, o * 9], c(0xd23a3e)); X.poly2([34.6, o * 11, 47.4, o * 11, 47.8, o * 13, 33.6, o * 13], c(0x6a748c));
  }
  X.q(35, -6, 14, 12, edge(c(GOLD))); X.q(36, -5, 12, 10, c(GOLD)); X.poly2([42, -4, 46, 0, 42, 4, 38, 0], c(0xff5a5a)); X.poly2([59, -4, 71, 0, 59, 4], edge(c(STEEL))); X.poly2([59, -2.6, 68, 0, 59, 2.6], c(STEEL));
};

// ---------------- the figures ----------------
const BULWARK: Fig = {
  s: 17, sx: 1.12, sy: 1.12, a: SKIN, b: SHADE, h: HAND, arm: chopper, len: [8, 30], off: tower, offA: 0, smear: 0xe8f0ff, back: ears(4.4, EAR),
  front: (X, w, h, q) => {
    X.q(-w, h * 0.02, w * 2, h * 0.98, q(0x3e5a88)); X.q(-w, h * 0.02, w * 2, 1.6, q(0x7ab0e8)); belt(LEATHER, IRON)(X, w, h, q);
    X.poly2([-w - 1.6, -h * 0.42, -w - 1.6, -h * 0.9, -w + 3, -h - 4.6, w - 3, -h - 4.6, w + 1.6, -h * 0.9, w + 1.6, -h * 0.42], edge(q(IRON))); X.poly2([-w - 0.6, -h * 0.5, -w - 0.6, -h * 0.86, -w + 3.4, -h - 3.6, w - 3.4, -h - 3.6, w + 0.6, -h * 0.86, w + 0.6, -h * 0.5], q(IRON)); X.q(-w + 3.4, -h - 3.6, w * 2 - 6.8, 1.8, q(STEEL));
    X.poly2([-1.6, -h - 3, 1.6, -h - 3, 2.6, -h - 10, -2.6, -h - 10], edge(q(0x7ab0e8))); X.q(-1.6, -h - 9.4, 3.2, 6.4, q(0x7ab0e8));
  },
};
const AXER: Fig = {
  s: 17.4, sx: 1.08, sy: 1.18, a: SKIN, b: SHADE, h: HAND, arm: hatchet, off: hatchet, len: [6, 22], big: 0.3, smear: 0xffd8c8, back: ears(5, EAR),
  front: (X, w, h, q, m) => { X.q(-w, h * 0.4, w * 2, h * 0.6, q(0x7a3034)); strap(X, w, h, LEATHER, q); belt(0x4a2c22, GOLD)(X, w, h, q); X.q(-w, -h * 0.32, w * 2, 2.6, q(RED)); topknot(X, h, 13, m, 0xe0503a, q); },
};
const BOLTER: Fig = {
  s: 15.4, sx: 1.02, sy: 1.22, a: SKIN, b: SHADE, h: HAND, arm: crossbow, both: 9,
  back: (X, w, h, q, m) => { ears(4.6, EAR)(X, w, h, q, m); const o = w * 0.5; X.q(o - 3, -h - 7, 8, 16, edge(q(LEATHER))); X.q(o - 2, -h - 6, 6, 14, q(0x9a5e38)); X.q(o - 3, -h - 4, 8, 2, q(GOLD)); for (let i = 0; i < 2; i++) X.poly2([o - 1.6 + i * 3.4, -h - 6, o - 0.2 + i * 3.4, -h - 6, o + 1 + i * 3.4, -h - 13 + i * 2.6, o - 1.6 + i * 3.4, -h - 12 + i * 2.6], q(0xffe0a0)); },
  front: (X, w, h, q) => {
    X.q(-w, h * 0.1, w * 2, h * 0.9, q(0x8a6a30)); X.q(-w, h * 0.1, w * 2, 1.4, q(0xffd060)); strap(X, w, h, LEATHER, q); belt(LEATHER, GOLD)(X, w, h, q);
    X.poly2([-w - 4, -h * 0.62, -w + 2, -h - 3, w - 2, -h - 3, w + 4, -h * 0.62], edge(q(0x9a5e38))); X.poly2([-w - 2.4, -h * 0.68, -w + 2.6, -h - 2, w - 2.6, -h - 2, w + 2.4, -h * 0.68], q(0x9a5e38)); X.q(-w + 2.6, -h - 2, w * 2 - 5.2, 1.6, q(0xd89458));
  },
};
const FOUNDER: Fig = {
  s: 16.4, sx: 1.08, sy: 1.16, a: SKIN, b: SHADE, h: 0x9a5e38, arm: ladle, both: -9, back: (X, w, h, q, m) => {
    ears(4.6, EAR)(X, w, h, q, m);
    // a crucible carried on the back, always on the simmer
    X.q(-w * 0.8, -h - 9, w * 1.6, 13, edge(q(DARK))); X.q(-w * 0.8 + 1, -h - 8, w * 1.6 - 2, 11, q(IRON)); X.q(-w * 0.8 + 1, -h - 9 + Math.sin(m.clock * 7) * 0.6, w * 1.6 - 2, 3.4, q(HOT)); X.q(-w * 0.8 + 3, -h - 9, w * 0.8, 1.4, q(0xfff0a0));
  },
  front: (X, w, h, q) => { X.poly2([-w * 0.72, -h * 0.02, w * 0.72, -h * 0.02, w * 0.86, h, -w * 0.86, h], edge(q(0x9a5a34))); X.poly2([-w * 0.64, h * 0.04, w * 0.64, h * 0.04, w * 0.76, h - 1, -w * 0.76, h - 1], q(0xb87044)); X.q(-w * 0.64, h * 0.04, w * 1.28, 1.6, q(0xe0a068)); X.q(-w * 0.4, h * 0.44, w * 0.8, h * 0.3, q(0x8a4e30)); X.poly2([-w * 0.6, -h * 0.02, -w * 0.6 + 3, -h * 0.02, w, -h * 0.74, w - 3.4, -h * 0.74], q(0x9a5a34)); },
};
const FLAIL: Fig = {
  s: 22, sx: 1.16, sy: 1.08, a: 0x8cb898, b: 0x4a7068, h: HAND, arm: haft, big: 1, back: ears(5.4, 0x78a486),
  front: (X, w, h, q, m) => {
    X.q(-w, h * 0.34, w * 2, h * 0.66, q(0x5a3e78)); X.q(-w, h * 0.34, w * 2, 1.8, q(0xc89ae8)); belt(LEATHER, GOLD)(X, w, h, q);
    for (const o of [-1, 1]) pauldron(X, w, h, o, 10, IRON, q);
    X.q(-w * 0.8, -h - 4, w * 1.6, 7, edge(q(DARK))); X.q(-w * 0.8 + 1, -h - 3, w * 1.6 - 2, 5, q(IRON)); X.q(-w * 0.8 + 1, -h - 3, w * 1.6 - 2, 1.4, q(STEEL)); for (let i = -1; i < 2; i++) { X.tri(i * w * 0.5 - 3, -h - 3, i * w * 0.5 + 3, -h - 3, i * w * 0.5, -h - 10, edge(q(BONE))); X.tri(i * w * 0.5 - 1.8, -h - 3, i * w * 0.5 + 1.8, -h - 3, i * w * 0.5, -h - 8, q(BONE)); } void m;
  },
};
const DURGAN: Fig = {
  s: 33, sx: 1.12, sy: 1.1, a: SKIN, b: SHADE, h: 0xa8683e, arm: sledge, len: [22, 44], big: 2.2, smear: 0xffc070,
  back: (X, w, h, q, m) => {
    ears(9, EAR, true)(X, w, h, q, m);
    // his forge goes with him: a firebox between two chimneys
    for (const o of [-1, 1]) { const u = o * w * 0.66; X.q(u - 5, -h - 25, 10, 28, edge(q(DARK))); X.q(u - 4, -h - 24, 8, 26, q(IRON)); X.q(u - 4, -h - 24, 2, 26, q(0xb0bacc)); X.q(u - 6, -h - 27, 12, 5, edge(q(DARK))); X.q(u - 5, -h - 26, 10, 3, q(0x9aa6bc)); X.q(u - 4, -h - 14, 8, 2, q(GOLD)); }
    X.q(-w * 0.44, -h - 15, w * 0.88, 18, edge(q(DARK))); X.q(-w * 0.44 + 1, -h - 14, w * 0.88 - 2, 16, q(0x5c667c)); X.q(-w * 0.32, -h - 11, w * 0.64, 9, q(0xe0502a)); for (let i = 0; i < 4; i++) { const f = 4 + Math.sin(m.clock * 9 + i * 2) * 2; X.tri(-w * 0.3 + i * w * 0.16, -h - 2, -w * 0.3 + (i + 1) * w * 0.16, -h - 2, -w * 0.22 + i * w * 0.16, -h - 4 - f, q(i & 1 ? 0xffe070 : HOT)); } for (let i = 1; i < 4; i++) X.q(-w * 0.32 + i * w * 0.16, -h - 11, 1.4, 9, q(DARK));
  },
  front: (X, w, h, q) => {
    X.poly2([-w * 0.8, -h * 0.1, w * 0.8, -h * 0.1, w * 0.98, h + 1, -w * 0.98, h + 1], edge(q(0x8a4e30))); X.poly2([-w * 0.74, -h * 0.04, w * 0.74, -h * 0.04, w * 0.9, h, -w * 0.9, h], q(0xa8623a)); X.q(-w * 0.74, -h * 0.04, w * 1.48, 2.6, q(0xe0a068)); X.q(-w * 0.46, h * 0.44, w * 0.92, h * 0.3, edge(q(0x8a4e30))); X.q(-w * 0.46 + 1, h * 0.44 + 1, w * 0.92 - 2, h * 0.3 - 2, q(0x94522f));
    // a small hammer in the pocket
    X.q(-1.4, h * 0.2, 2.8, 9, q(WOODL)); X.q(-5, h * 0.12, 10, 5, edge(q(IRON))); X.q(-4, h * 0.12 + 1, 8, 3, q(STEEL));
    for (const o of [-1, 1]) { X.q(o * w * 0.6 - 2, -h * 0.62, 4, h * 0.62, q(0x8a4e30)); pauldron(X, w, h, o, 14, IRON, q, HOT); }
    X.q(-w - 1, -h * 0.86, w * 2 + 2, 6, edge(q(RED))); X.q(-w, -h * 0.86 + 1, w * 2, 4, q(RED)); X.q(-w, -h * 0.86 + 1, w * 2, 1.4, q(0xff8a78));
  },
};
const KROM: Fig = {
  s: 42, sx: 1.12, sy: 1.06, a: 0x90bc9a, b: 0x446a62, h: 0xaed4b4, arm: greataxe, len: [26, 62], both: -12, big: 3.2, smear: 0xffd0c0,
  back: (X, w, h, q, m) => {
    // two standards of the horde behind him, and a mantle of grey fur
    const f = Math.sin(m.clock * 4) * 2, c = m.cape * 12;
    for (const o of [-1, 1]) {
      const u = o * w * 0.74, T = -h - 40; X.line2(u * 0.6, 0, u, T, edge(q(WOODL))); X.poly2([u * 0.6 - 2, 0, u * 0.6 + 2, 0, u + 2, T, u - 2, T], q(WOODL)); X.poly2([u, T - 9, u + 4, T - 1, u, T + 3, u - 4, T - 1], edge(q(STEEL))); X.poly2([u, T - 7, u + 2.6, T - 1, u, T + 1.4, u - 2.6, T - 1], q(STEEL));
      const L = o * 21, y = T + 5; X.poly2([u, y - 1, u + L + c, y + 1 + f * o, u + L * 0.84 + c, y + 11, u + L + c, y + 21 + f * o, u, y + 21], edge(q(RED))); X.poly2([u, y, u + L * 0.94 + c, y + 2 + f * o, u + L * 0.8 + c, y + 11, u, y + 11], q(0xe8504a)); X.poly2([u, y + 11, u + L * 0.8 + c, y + 11, u + L * 0.94 + c, y + 20 + f * o, u, y + 20], q(RED));
      { const b = u + o * 9 + c * 0.4; X.poly2([b, y + 4.4, b + 4.4, y + 10.6, b, y + 16.8, b - 4.4, y + 10.6], q(GOLD)); X.poly2([b, y + 7.6, b + 2, y + 10.6, b, y + 13.6, b - 2, y + 10.6], q(RED)); }
    }
    X.poly2([-w - 4, -h * 0.4, w + 4, -h * 0.4, w + 12 + c, h + 3, -w - 12 + c, h + 3], edge(q(0x5a4a58))); X.poly2([-w - 3, -h * 0.4, w + 3, -h * 0.4, w + 10.4 + c, h + 1.6, -w - 10.4 + c, h + 1.6], q(0x6e5c6a)); for (let i = 0; i < 9; i++) { const u = lerp(-w - 9, w + 9, i / 8) + c; X.tri(u - 5, h, u + 5, h, u + 1, h + 7 + (i & 1) * 2, q(0x6e5c6a)); }
    ears(10, 0x7ca888, true)(X, w, h, q, m);
  },
  front: (X, w, h, q) => {
    // fur round the neck, a chest plate, a skirt of iron
    X.q(-w, h * 0.5, w * 2, h * 0.5, q(0x4a3440)); for (let i = 0; i < 5; i++) plate(X, -w + 1 + i * ((w * 2 - 2) / 5), h * 0.52, (w * 2 - 2) / 5, h * 0.44, i & 1 ? 0x5c667c : IRON, q);
    plate(X, -w * 0.72, h * 0.02, w * 1.44, h * 0.42, IRON, q); X.q(-3, h * 0.02, 6, h * 0.42, q(RED)); X.q(-3, h * 0.02, 1.6, h * 0.42, q(0xff8a78)); X.q(-w, h * 0.42, w * 2, 5, q(LEATHER)); for (let i = 0; i < 8; i++) X.q(-w + 3 + i * (w * 0.25), h * 0.42 + 1.4, 2, 2, q(GOLD));
    X.poly2([-w - 5, -h * 0.36, w + 5, -h * 0.36, w + 1, -h * 0.02, -w - 1, -h * 0.02], edge(q(0x8a7684))); X.poly2([-w - 4, -h * 0.34, w + 4, -h * 0.34, w, -h * 0.06, -w, -h * 0.06], q(0xa8949c)); X.q(-w - 4, -h * 0.34, w * 2 + 8, 2.6, q(0xd8c6c8)); for (let i = 0; i < 7; i++) X.q(-w + 3 + i * (w * 0.29), -h * 0.24 + (i & 1) * 2.4, 5, 1.6, q(0x8a7684));
    for (const o of [-1, 1]) pauldron(X, w + 3, h, o, 18, 0x6a748c, q);
    // the helm: iron, a red ridge, two great horns
    for (const o of [-1, 1]) { X.poly2([o * (w - 7), -h - 1, o * (w + 5), -h + 1, o * (w + 15), -h - 9, o * (w + 8), -h - 13], edge(q(BONE))); X.poly2([o * (w + 6), -h - 13, o * (w + 16), -h - 9, o * (w + 13), -h - 29], edge(q(BONE))); X.poly2([o * (w - 6), -h - 2, o * (w + 4.6), -h - 0.4, o * (w + 13), -h - 9, o * (w + 8), -h - 11.6], q(0xe0c8a0)); X.poly2([o * (w + 7.4), -h - 12, o * (w + 14.4), -h - 9, o * (w + 12.8), -h - 26], q(BONE)); }
    X.poly2([-w - 1, -h * 0.7, -w - 1, -h - 1, -w + 7, -h - 9, w - 7, -h - 9, w + 1, -h - 1, w + 1, -h * 0.7], edge(q(IRON))); X.poly2([-w, -h * 0.74, -w, -h - 0.4, -w + 7.6, -h - 8, w - 7.6, -h - 8, w, -h - 0.4, w, -h * 0.74], q(IRON)); X.q(-w + 7.6, -h - 8, w * 2 - 15.2, 2.6, q(STEEL)); X.q(-w, -h * 0.74 - 4, w * 2, 3.4, q(GOLD));
    X.poly2([-4, -h * 0.76, 4, -h * 0.76, 5, -h - 14, 0, -h - 19, -5, -h - 14], edge(q(RED))); X.poly2([-2.8, -h * 0.78, 2.8, -h * 0.78, 3.8, -h - 13.4, 0, -h - 17, -3.8, -h - 13.4], q(0xe8504a));
  },
};

// ---------------- the lesser foes ----------------
function ball(g: Gfx, x: number, y: number, r: number, a: number, q: Tone) {
  for (let i = 0; i < 8; i++) { const b = a + (i * TAU) / 8, X = new Xf(g, x, y, b); X.tri(r - 2, -3.4, r - 2, 3.4, r + 5, 0, edge(q(STEEL))); X.tri(r - 2, -2.2, r - 2, 2.2, r + 3.4, 0, q(STEEL)); }
  g.disc(x, y, r + 1, edge(q(0x5c667c))); g.disc(x, y, r, q(0x5c667c)); g.disc(x - r * 0.24, y - r * 0.28, r * 0.6, q(IRON)); g.rect(Math.round(x - r * 0.5), Math.round(y - r * 0.6), 3, 2, q(STEEL));
}
function chain(g: Gfx, x: number, y: number, u: number, v: number, sag: number, q: Tone) {
  const L = Math.hypot(u - x, v - y), n = Math.max(2, Math.round(L / 5));
  for (let i = 0; i <= n; i++) { const f = i / n, X = x + (u - x) * f, Y = y + (v - y) * f + Math.sin(f * Math.PI) * sag; g.rect(Math.round(X) - 2, Math.round(Y) - 1, 4, 3, edge(q(DARK))); g.rect(Math.round(X) - 1, Math.round(Y) - 1, i & 1 ? 2 : 3, 2, q(i & 1 ? IRON : STEEL)); }
}
function flail(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const m = rigs.get(e), F = e.face, s = Math.cos(e.atk) >= 0 ? 1 : -1, live = e.state === 'strike', R = 14, q = toned(look, wink), t = e.t;
  const spin = time * 1 + e.t * (5 + 9 * k);
  let p: Pose = carry(F, R, m?.walk ?? 0);
  if (k > 0) p = { a: -Q + Math.cos(spin * s) * 0.3, ha: -Q + s * 0.5, hr: R + 5, oa: e.atk, or: R, low: 0.08 * k, lean: -s * 0.12 * k };
  else if (live) { const f = clamp(t / BALL_AT, 0, 1), b = clamp((t - DRAG) / 0.3, 0, 1); p = { a: e.atk, ha: e.atk, hr: R + 7 - b * 6, oa: e.atk + 0.5 * s, or: R - 2 + (1 - b) * 4, low: 0.16, lean: s * (0.3 * f - 0.44 * b), sharp: t < BALL_AT + 0.05 }; }
  const M = figure(g, e, x, y, time, FLAIL, p, look, grow, wink), hx = x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * 15, hy = y + Math.sin(M.ha) * M.hr * 0.9 + Math.sin(M.a) * 15 - 2, r = 7.6 * grow;
  if (k > 0) {
    // round overhead, a flat circle that widens
    const L = 14 + 12 * k, bx = hx + Math.cos(spin * s) * L, by = hy - 4 + Math.sin(spin * s) * L * 0.42;
    g.ring(hx, hy - 4, L, 2, 0xf0e4ff, 0.35 * k, 0.42);
    chain(g, hx, hy, bx, by, 0, q); ball(g, bx, by, r, spin, q);
  } else if (live) {
    const o = ballOut(t), bx = x + Math.cos(e.atk) * BALL_L * o, by = y + Math.sin(e.atk) * BALL_L * o, up = t < BALL_AT ? Math.sin((t / BALL_AT) * Math.PI) * 20 : 0;
    if (t < BALL_AT) for (let i = 1; i < 4; i++) { const w = Math.max(0, ballOut(t - i * 0.025)); g.disc(x + Math.cos(e.atk) * BALL_L * w, y + Math.sin(e.atk) * BALL_L * w - up, r * (1 - i * 0.2), 0xe8d8ff, 0.4 - i * 0.1); }
    else if (t < DRAG + 0.2) { g.ellipse(bx, by + 4, 17, 8, 0x3a2620, 0.6 * (1 - clamp((t - DRAG) / 0.2, 0, 1)), true); }
    chain(g, hx, hy, bx, by - up, t > BALL_AT && t < DRAG ? 7 : 0, q); ball(g, bx, by - up, r, e.atk + (t < BALL_AT ? t * 20 : t > DRAG ? -t * 8 : 0.4), q);
  } else {
    const sw = Math.sin(M.walk * 1.2) * 4 + M.cape * 6, bx = hx + sw, by = hy + 15;
    chain(g, hx, hy, bx, by, 0, q); ball(g, bx, by, r, sw * 0.1, q);
  }
}
function direwolf(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', F = live || k > 0 ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, j = Math.floor(e.sub), u = live ? clamp((e.t - LEAPS[j]) / LEAP_T, 0, 1) : 0, air = live && u > 0 && u < 1, up = air ? Math.sin(u * Math.PI) * 24 : 0, crouch = k > 0 ? k : live && e.t < LEAPS[j] ? 0.8 : 0;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: crouch * 0.2 }), q = toned(look, wink), fast = air ? 0 : clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), bob = Math.abs(Math.sin(m.walk * 1.5)) * 2 * fast;
  const tilt = (s < 0 ? Math.PI : 0) + s * (air ? (u - 0.5) * 1.1 + Math.sin(F) * 0.2 : crouch * 0.14 + Math.sin(m.walk * 1.5) * 0.05 * fast), X = new Xf(g, x, y - up - bob + crouch * 2.4, tilt, s), fur = 0x7484a8, deep = 0x4c5878, pale = 0xb4c4e4, z = grow;
  if (up > 0) g.ellipse(x, y + 9, 13 - up * 0.16, 4.4 - up * 0.05, 0x1c1018, 0.4, true);
  const wag = Math.sin(time * (k > 0 ? 24 : 7)) * (k > 0 ? 1.4 : 2.4) + m.cape * 3;
  X.poly2([-11 * z, -4, -22 * z, -9 + wag, -25 * z, -5 + wag, -11 * z, 2], edge(q(deep))); X.poly2([-11 * z, -3, -21 * z, -7.6 + wag, -23 * z, -5 + wag, -11 * z, 1], q(fur));
  if (air) for (const [a, b, c] of [[9, 4, 1], [6, 4, 0.8], [-8, 4, -1], [-10, 3, -0.9]] as const) { const d = c * (12 - u * 14); X.poly2([a - 2.4, b, a + 2.4, b, a + d + 2, b + 8, a + d - 2, b + 8], edge(q(deep))); X.poly2([a - 1.4, b, a + 1.4, b, a + d + 1, b + 7, a + d - 1, b + 7], q(deep)); }
  else legs(X, [-9 * z, -6 * z, 7 * z, 10 * z], 3, 8 - crouch * 2, 4, m, fast, deep, q);
  X.poly2([-13 * z, -5, 6 * z, -7, 13 * z, -4, 12 * z, 5, -11 * z, 6], edge(q(fur))); X.poly2([-12 * z, -4.2, 6 * z, -6, 12 * z, -3.4, 11 * z, 4, -10.4 * z, 5], q(fur)); X.poly2([-10 * z, 2.4, 10 * z, 1.6, 11 * z, 4, -10.4 * z, 5], q(deep));
  // iron on its back, three spikes to it
  X.poly2([-10 * z, -5, 5 * z, -7.4, 6 * z, -1, -9 * z, 0.6], edge(q(IRON))); X.poly2([-9 * z, -4.2, 4.4 * z, -6.4, 5 * z, -1.8, -8.2 * z, -0.4], q(IRON)); X.poly2([-9 * z, -4.2, 4.4 * z, -6.4, 4.6 * z, -4.8, -8.8 * z, -2.8], q(STEEL));
  for (const a of [-7, -2, 3]) { X.tri((a - 2.4) * z, -4.6 - (a + 7) * 0.16, (a + 2.4) * z, -4.8 - (a + 7) * 0.16, (a - 1) * z, -12.4, edge(q(BONE))); X.tri((a - 1.4) * z, -4.8 - (a + 7) * 0.16, (a + 1.4) * z, -5 - (a + 7) * 0.16, (a - 0.8) * z, -10.6, q(BONE)); }
  // the head: a wedge, two ears, a red collar
  const hy = -5 + crouch * 3, H = 11 * z;
  X.q(H - 4, hy - 1, 4, 9, edge(q(RED))); X.q(H - 3, hy, 2, 7, q(0xff7a6a));
  X.poly2([H - 1, hy - 5, H + 8, hy - 4, H + 17, hy + 1, H + 16, hy + 5, H + 1, hy + 6], edge(q(pale))); X.poly2([H, hy - 4, H + 7.6, hy - 3, H + 15.6, hy + 1.6, H + 15, hy + 4, H + 1.4, hy + 5], q(fur)); X.poly2([H + 6, hy + 1, H + 15.6, hy + 1.6, H + 15, hy + 4, H + 4, hy + 4.6], q(pale)); X.q(H + 14, hy + 0.6, 3, 2.4, q(0x2c3048));
  for (const o of [0, 4]) { X.tri(H + o - 1, hy - 3, H + o + 4, hy - 3, H + o - 2, hy - 11 + crouch * 3, edge(q(o ? fur : deep))); X.tri(H + o, hy - 3, H + o + 3, hy - 3, H + o - 1.2, hy - 9 + crouch * 3, q(o ? pale : deep)); }
}
export function drawForts(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const m = rigs.get(e), F = e.face, live = e.state === 'strike', t = e.t, tired = e.state === 'recover' || e.state === 'stun', s = Math.cos(e.atk) >= 0 ? 1 : -1, walk = m?.walk ?? 0;
  switch (e.type) {
    case 'bulwark': {
      const R = 12, C = Math.cos(e.atk);
      let p: Pose = { ...carry(F, R, walk), oa: F, or: R + 1 }, A = F;
      if (k > 0) { p = { a: e.atk - s * 2.4, ha: e.atk - s * 1.9, hr: R, oa: e.atk, or: R - 3 * k, lean: -C * 0.18 * k, low: 0.14 * k }; A = e.atk; }
      else if (live) {
        A = e.atk;
        if (t < RAM_T + 0.08) p = { a: e.atk - s * 2.4, ha: e.atk - s * 1.9, hr: R, oa: e.atk, or: R + 8 * Math.sin(clamp(t / RAM_T, 0, 1) * Q), lean: C * 0.3, low: -0.06, sharp: true };
        else { const b = blow(e.atk, s, clamp((t - RAM_T) / (CHOP - RAM_T - 0.09), 0, 1), clamp((t - CHOP + 0.08) / 0.17, 0, 1), R + 1); p = { ...b, oa: e.atk - s * 0.9, or: R }; }
      } else if (e.state === 'stun') p = { ...spentPose(F, R, time), oa: Q, or: R };
      figure(g, e, x, y, time, { ...BULWARK, offA: m?.oa ?? A }, p, look, grow, wink);
      return;
    }
    case 'axer': {
      const R = 12.6, spin = live ? (t * 15 - t * t * 3.2) * s : 0, still = live && t > WHIRL_T * 0.94;
      let p: Pose = carry(F, R, walk), oA = Math.cos(F) >= 0 ? Math.PI + 0.95 : -0.95;
      if (k > 0) { p = { a: e.atk - s * (0.8 + 1.4 * k), ha: e.atk - s * (0.6 + 0.8 * k), hr: R, oa: e.atk - s * (0.6 + 0.8 * k) + Math.PI * 0.8, or: R, low: 0.2 * k, lean: -s * 0.14 * k }; oA = p.oa; }
      else if (live && !still) { const a = e.atk + spin; p = { a, ha: a, hr: R + 4, oa: a + Math.PI, or: R + 4, low: 0.08, lean: Math.sin(a) * 0.12, sharp: true, trail: true }; oA = a + Math.PI; }
      else if (tired) { p = { ...spentPose(F, R, time), lean: Math.sin(time * 5) * 0.16 }; oA = Math.PI - 0.6; }
      if (live) { const f = 1 - clamp(t / WHIRL_T, 0, 1); for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) { const a = e.atk + spin + i * Math.PI - s * j * 0.2, b = a - s * 0.2, r = 30, w = (1 - j / 7) * 0.75 * Math.min(1, f * 2.4); const X0 = x + Math.cos(a) * (r - 8), Y0 = y + Math.sin(a) * (r - 8) * 0.86, X1 = x + Math.cos(b) * r, Y1 = y + Math.sin(b) * r * 0.86, h = i ? 0xffb0a0 : 0xfff0e8; g.tri(X0, Y0, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86, X1, Y1, h, w, true); g.tri(X0, Y0, X1, Y1, x + Math.cos(b) * (r - 8), y + Math.sin(b) * (r - 8) * 0.86, h, w, true); } }
      // the second axe lies along its own hand
      const M = figure(g, e, x, y, time, { ...AXER, offA: oA - (m?.tilt ?? 0), len: live ? undefined : AXER.len }, p, look, grow, wink); void M;
      return;
    }
    case 'bolter': {
      const R = 10, back = live ? SHOTS.reduce((v, T) => Math.max(v, t >= T ? 1 - clamp((t - T) / 0.2, 0, 1) : 0), 0) : 0, aim = k > 0 || live;
      const p: Pose = aim ? { a: e.atk, ha: e.atk + 0.12 * s, hr: R + 2 - back * 7, oa: e.atk, or: R, lean: -Math.cos(e.atk) * (0.06 + back * 0.16), low: 0.08, sharp: back > 0.5 } : { ...carry(F, R, walk), a: Math.cos(F) >= 0 ? 0.5 : Math.PI - 0.5, ha: Q - (Math.cos(F) >= 0 ? 1 : -1) * 0.5 };
      figure(g, e, x, y, time, BOLTER, p, look, grow, wink);
      if (k > 0) g.glow(x + Math.cos(e.atk) * 30, y + Math.sin(e.atk) * 30, 6 + k * 10, 0xffd060, 0.3 + k * 0.5);
      return;
    }
    case 'founder': {
      // dipped into the crucible behind, brought over the shoulder, let go
      const R = 11, w = clamp(t / 0.22, 0, 1), sc = clamp(k * 2, 0, 1), sw = clamp(k * 2 - 1, 0, 1);
      const p: Pose = k > 0 ? { a: k < 0.5 ? lerp(-Q - s * 0.4, -Q + s * 0.1, sc) : lerp(-Q + s * 0.1, -Q - s * 1.1, ease.outCubic(sw)), ha: -Q - s * 0.3 * sc, hr: R + 3, oa: Q, or: R, lean: -s * 0.16 * k, low: 0.1 * k } : live ? { a: lerp(-Q - s * 1.1, e.atk, ease.outCubic(w)), ha: lerp(-Q - s * 0.3, e.atk, ease.outCubic(w)), hr: R + 4, oa: Q, or: R, lean: s * 0.24 * Math.sin(w * Math.PI), sharp: true } : carry(F, R, walk);
      const M = figure(g, e, x, y, time, FOUNDER, p, look, grow, wink), hx = x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * 23, hy = y + Math.sin(M.ha) * M.hr + Math.sin(M.a) * 23;
      g.glow(x, y - 20, 22, HOT, 0.3 + pulse(time, 7) * 0.12); g.glow(hx, hy, 12 + k * 12, HOT, 0.25 + k * 0.5);
      return;
    }
    case 'direwolf': return direwolf(g, e, x, y, k, time, look, wink, grow);
    case 'flail': return flail(g, e, x, y, k, time, look, wink, grow);
  }
}

// ---------------- the two that count ----------------
const KROM_BARE: Fig = { ...KROM, arm: undefined, both: undefined, len: undefined };
/** a blade already on its way: the hands follow it */
const along = (a: number, n: number, A: number, r: number, live: boolean): Pose => ({ a: a + n * 0.1, ha: a, hr: r, oa: A - n * 1.9, or: r * 0.8, lean: Math.cos(A) * 0.18, low: 0.09, sharp: true, trail: live });
const wind = (A: number, n: number, half: number, u: number, r: number): Pose => { const b = ease.outCubic(u); return { a: A - n * lerp(0.5, half + 0.55, b), ha: A - n * lerp(0.4, half, b), hr: r, oa: A + n * lerp(1.2, 0.5, b), or: r * 0.95, lean: -Math.cos(A) * 0.17 * b, low: 0.13 * b }; };
export const durgan: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 25, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0;
  const up: Pose = { a: -Q + s * 0.3, ha: -Q + s * 0.75, hr: R + 7, oa: -Q - s * 0.9, or: R + 3, low: -0.05 };
  let p: Pose = carry(F, R, m?.walk ?? 0), lit = 0.3, jx = 0;
  if (open) { p = spentPose(F, R, time); lit = 0.1; }
  else if (e.scene()) { p = up; lit = 1; }
  else if (k > 0) { p = blow(F, 1, k, 0, R); lit = k; }
  else if (z && z.k === SMELT) { p = t < 0 ? wind(z.a, z.n, SMELT_HALF, u, R) : along(smeltAt(z), z.n, z.a, R + 5, t < 0.24); lit = 0.4 + 0.6 * u; }
  else if (z && z.k === BRAND) { p = hew(z.a, clamp(u * 1.3, 0, 1), clamp((t + 0.09) / 0.1, 0, 1), R); lit = 0.7; }
  else if (z && z.k === STEAM) {
    // the hot head into the water at his belt: he folds over it, then bursts upright
    const f = clamp(t / 0.1, 0, 1); p = { a: Q - s * lerp(0.5, 0.1, u), ha: Q - s * 0.5, hr: R - 3 * u, oa: Q + s * 0.6, or: R, low: lerp(0.24 * ease.outCubic(u), -0.12, f), lean: s * 0.06 * u }; jx = t < 0 ? Math.sin(time * 50) * 1.1 * u : 0; lit = 1 - u;
  } else if (z && z.k === LUNGE) { p = hew(z.a, u, clamp((t + 0.1) / 0.11, 0, 1), R + 2); lit = 0.8; }
  else if (z && z.k === ANVIL && t < KNOCK + 0.25) {
    const T = t - KNOCK, A = act0(z), n = Math.cos(A) >= 0 ? 1 : -1;
    if (u < 0.34) p = { a: Q + s * 0.5, ha: -Q + s * 0.6, hr: lerp(R, R + 11, u / 0.34), oa: -Q - s * 0.6, or: lerp(R, R + 11, u / 0.34), low: lerp(0.2, -0.14, u / 0.34) };
    else if (T > -0.6) p = blow(A, n, clamp((T + 0.6) / 0.5, 0, 1), clamp((T + 0.07) / 0.18, 0, 1), R, 1.05);
    lit = 0.6;
  } else if (z && z.k === CAST) { p = hew(z.a, clamp(u * 1.4, 0, 1), clamp((t + 0.1) / 0.11, 0, 1), R); if (t < 0) { p.low = 0.05 + u * 0.12; jx = Math.sin(time * 40) * u; } lit = 1; }
  const M = figure(g, e, Math.round(x + jx), y, time, DURGAN, p, look, 1, wink);
  void hurt;
  const hx = x + Math.cos(M.ha) * M.hr + Math.cos(M.a) * 35, hy = y + Math.sin(M.ha) * M.hr * 0.9 + Math.sin(M.a) * 35;
  g.glow(hx, hy, 20 + lit * 14, HOT, 0.3 + lit * 0.45); g.glow(x, y - 26, 26, 0xff7a2a, 0.24 + pulse(time, 5) * 0.12);
  // smoke from both chimneys
  if (!open) for (const o of [-1, 1]) for (let i = 0; i < 4; i++) { const f = (time * 0.55 + i / 4 + (o > 0 ? 0.13 : 0)) % 1; g.disc(x + o * 13 + Math.sin(time * 2 + i + o) * 3 * f - M.vx * 0.12 * f, y - 46 - f * 24, 2 + f * 5, 0xb8aeb4, 0.42 * (1 - f)); }
  coat(g, e, x, y, 50, HOT, time, open);
  if (open) stars(g, x, y - 48, time);
};
/** the way an anvil will fly, as this screen sees it */
const act0 = (z: { a: number; mem?: number[] }) => z.mem?.[0] ?? z.a;
export const krom: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 31, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0;
  let p: Pose = carry(F, R, m?.walk ?? 0), fig = KROM, jx = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) p = { a: -Q + s * 0.2, ha: -Q + s * 0.6, hr: R + 9, oa: -Q - s * 0.7, or: R + 4, low: -0.06 };
  else if (k > 0) p = blow(F, 1, k, 0, R);
  else if (z && z.k === REAP) {
    // he starts, thinks better of it, and then it comes
    const w = u < 0.42 ? u / 0.42 : u < 0.78 ? 1 - Math.sin(((u - 0.42) / 0.36) * Math.PI) * 0.4 : 1; p = t < 0 ? wind(z.a, z.n, REAP_HALF, w, R) : along(reapAt(z), z.n, z.a, R + 5, t < 0.26);
  } else if (z && z.k === SPLIT) p = hew(z.a, u, clamp((t + 0.09) / 0.1, 0, 1), R + 2);
  else if (z && z.k === FETCH && t < RIP + 0.3) {
    const c1 = Math.cos(z.a), T = t - RUSH;
    if (t < 0) { p = hew(z.a, u, clamp((t + 0.16) / 0.14, 0, 1), R); if (t > -0.12) fig = KROM_BARE; }
    else if (T < -0.02) { const f = clamp(t / (RUSH - 0.1), 0, 1); fig = KROM_BARE; p = { a: z.a, ha: z.a + 1.9, hr: R, oa: z.a - 0.5, or: R - 6, lean: c1 * lerp(0.05, -0.2, f), low: 0.18 * f }; jx = f > 0.6 ? Math.sin(time * 50) * 1.2 : 0; }
    else if (t < RIP - 0.22) { fig = KROM_BARE; const f = clamp((t - RUSH - RUSH_D) / 0.12, 0, 1); p = { a: z.a, ha: z.a + lerp(2.2, 0.2, f), hr: R + 6, oa: z.a - lerp(0.35, 0.2, f), or: R + 8 * f, lean: c1 * lerp(0.4, 0.1, f), low: 0.12, sharp: true }; }
    else { const f = clamp((t - RIP + 0.06) / 0.26, 0, 1), a = z.a + 0.5 + (f * (2 - f)) * TAU * 1.05 - 0.6 * (1 - f); p = { a: a + 0.1, ha: a, hr: R + 6, oa: a - 0.4, or: R, lean: Math.cos(a) * 0.14, low: t < RIP - 0.06 ? 0.16 : 0.02, sharp: true, trail: f > 0 && f < 1 }; }
  } else if (z && z.k === GUST) p = blow(z.a, z.n, clamp(u * 1.2, 0, 1), clamp((t + 0.07) / 0.18, 0, 1), R, 1.1);
  else if (z && z.k === POLE) {
    if (t < -0.28) p = { a: -Q + s * 0.4 * (1 - u), ha: -Q + s * 0.7, hr: R + 10 * u, oa: -Q - s * 0.4, or: R + 8 * u, low: -0.12 * u };
    else {
      // both hands on the haft, both feet in the air
      fig = KROM_BARE; const f = clamp((t + 0.28) / 0.26, 0, 1), a = poleA(z) + Math.PI, live = t > 0 && t < POLE_D; [x, y] = t > -0.02 && t < POLE_D + 0.05 ? poleAt(z).map(Math.round) : [x, y];
      if (live) { for (let j = 5; j; j--) { const [X, Y] = poleAt(z, t - j * 0.03); if (t - j * 0.03 > 0) g.disc(X, Y - 4, 26 - j * 2, 0xff8a7a, 0.13, true); } y -= Math.round(Math.sin((t / POLE_D) * Math.PI) * 6); }
      p = { a, ha: a + 0.18, hr: R + 12 * f, oa: a - 0.18, or: R + 12 * f, lean: live ? -Math.cos(a) * 0.5 - Math.sin(a) * 0.12 : Math.cos(a) * 0.12 * f, low: live ? -0.06 : 0.12 * f, sharp: true };
    }
  } else if (z && z.k === HAUL) {
    const f = clamp((t + 0.05) / 0.16, 0, 1), n = Math.cos(z.a) >= 0 ? 1 : -1, run = clamp((t + DRAG_RUN + 0.1) / 0.12, 0, 1);
    // behind him along the ground; then up through everything
    p = f > 0 ? { a: z.a + n * lerp(2.5, -1.35, ease.outCubic(f)), ha: z.a + n * lerp(1.7, -0.8, ease.outCubic(f)), hr: R + 7, oa: z.a - n * 1.6, or: R, lean: Math.cos(z.a) * 0.1 - n * 0.14 * f, low: lerp(0.16, -0.12, f), sharp: true, trail: f < 1 } : { a: z.a + n * lerp(1.6, 2.5, u), ha: z.a + n * lerp(1, 1.7, u), hr: R, oa: z.a - n * 0.8, or: R, lean: Math.cos(z.a) * lerp(-0.1 * u, 0.3, run), low: 0.12 * u };
    y -= run && t < 0 ? Math.round(Math.abs(Math.sin(t * 24)) * 5) : 0;
  }
  figure(g, e, Math.round(x + jx), y, time, fig, p, look, 1, wink);
  void hurt;
  g.glow(x, y - 30, 34, 0xff5a4a, 0.1 + pulse(time, 2.4) * 0.1);
  coat(g, e, x, y, 58, 0xff6a5a, time, open);
  if (open) stars(g, x, y - 56, time);
};
