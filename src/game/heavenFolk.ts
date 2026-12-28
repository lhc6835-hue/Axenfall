// The people of World Heaven: cubes like the player's in soft colours, a thin ring of light over their heads, and whatever
// they work with in their hands. Nothing man-made goes about on its own here; somebody always holds it.
// What they do is in heavens.ts, garden.ts, choir.ts and duel.ts. They move on the springs of figures.ts.
import type { Gfx, Xf } from '../engine/gfx';
import { clamp, ease, lerp, mix } from '../engine/math';
import type { Look } from './boss';
import { ARMS, BEATS, FEINT, LUNGE_T, WARD } from './duel';
import type { Enemy, EType } from './enemies';
import { beat, blow, carry, edge, figure, rigs, spentPose, type Arm, type Fig, type Pose } from './figures';
import { LEAFY } from './garden';
import { SWINGS, SWING_T, TINT } from './heavens';
import { SUNG } from './choir';

const Q = Math.PI / 2, WHITE = 0xffffff, GOLD = 0xffcc58, GOLD_L = 0xfff0b4, GOLD_D = 0xd8923a, PALE = 0xe4ecff, BLUE = 0x4a7cf0;
type Tint = (q: number) => number;
type Folk = 'plume' | 'hymn' | 'keystone' | 'dial' | 'chime' | 'psalter' | 'pipe' | 'foil' | 'sabre' | 'crest' | 'pennon';
/** the cube: size, breadth, height, light and dark, the hem of the robe */
const BODY: Record<Folk, [number, number, number, number, number, number]> = {
  plume: [13, 1, 1.12, 0x9cb4fc, 0x5c78d8, 0x3450b8], hymn: [13.5, 1, 1.14, 0xffa0d0, 0xd05c9c, 0xb83878], keystone: [19, 1.12, 1.1, 0x8ca0ec, 0x4c62bc, 0x34489c],
  dial: [14, 1, 1.18, 0xb498ff, 0x7450cc, 0x5434ac], chime: [14, 1.04, 1.1, 0xf8b850, 0xc87c30, 0x3460cc], psalter: [14, 1.02, 1.14, 0xff94ac, 0xc84c70, 0x9c2c54],
  pipe: [17, 1.12, 1.08, 0xf0a868, 0xb86c3c, 0x3c64cc], foil: [12.5, 1, 1.12, 0x7cd4f8, 0x3c88cc, 0x2c60b4], sabre: [13.5, 1.02, 1.12, 0xff8cac, 0xd05078, 0xa82c5c],
  crest: [18, 1.08, 1.12, 0x7ca4f8, 0x3c60cc, 0x2c48ac], pennon: [14, 1, 1.18, 0xf8c864, 0xc88830, 0xb06424],
};
export const isPeople = (t: EType): t is Folk => t in BODY;

// ---------------- what they hold (grip at 0, pointing along +x) ----------------
const rapier: Arm = (X, c) => {
  X.q(-6, -1.5, 8, 3, edge(c(BLUE))); X.q(-5, -0.8, 6, 1.6, c(0x7aa4ff)); X.disc(-6.4, 0, 1.8, c(GOLD));
  X.poly2([4, -1.7, 24, -0.8, 27, 0, 24, 0.8, 4, 1.7], edge(c(0xc8e4ff))); X.poly2([4, -1, 25, 0, 4, 0], c(WHITE)); X.poly2([4, 0, 25, 0, 4, 1], c(0xa4d0f8));
  X.poly2([1.6, -4.4, 4, -3.6, 5, 0, 4, 3.6, 1.6, 4.4, 2.6, 0], edge(c(GOLD))); X.poly2([2.2, -3.4, 3.6, -2.8, 4.2, 0, 3.6, 2.8, 2.2, 3.4, 3, 0], c(GOLD));
};
const curved: Arm = (X, c) => {
  X.q(-7, -1.7, 9, 3.4, edge(c(0xd85c84))); X.q(-6, -1, 7, 2, c(0xf08cac)); X.q(-3.6, -1, 1.2, 2, c(WHITE)); X.disc(-7.4, 0, 1.9, c(GOLD));
  // back and edge, bent along the same curve
  const up = (u: number) => -(((u - 3) / 9.4) ** 2), P: number[] = [], B: number[] = [], W: number[] = [];
  const wide = (f: number) => 2.1 + 1.5 * Math.sin(Math.min(1, f * 1.15) * Math.PI) * f;
  for (let i = 0; i < 7; i++) {
    const f = i / 7, e = (i + 1) / 7, u0 = 3 + f * 24, u1 = 3 + e * 24, a = i === 6 ? 0 : wide(e);
    P.length = B.length = W.length = 0;
    X.poly2([u0, up(u0) - wide(f) - 0.9, u1 + (i === 6 ? 1.6 : 0), up(u1) - a - 0.9, u1 + (i === 6 ? 1.6 : 0), up(u1) + a * 0.7 + 0.9, u0, up(u0) + wide(f) * 0.7 + 0.9], edge(c(0xd4ccf4)));
  }
  for (let i = 0; i < 7; i++) {
    const f = i / 7, e = (i + 1) / 7, u0 = 3 + f * 24, u1 = 3 + e * 24, a = i === 6 ? 0 : wide(e);
    X.poly2([u0, up(u0) - wide(f), u1, up(u1) - a, u1, up(u1), u0, up(u0)], c(0xc4c8f0)); X.poly2([u0, up(u0), u1, up(u1), u1, up(u1) + a * 0.7, u0, up(u0) + wide(f) * 0.7], c(WHITE));
  }
  X.q(1.6, -4.6, 2.6, 9.2, edge(c(GOLD))); X.q(2.2, -3.8, 1.5, 7.6, c(GOLD));
};
const shortSword: Arm = (X, c) => {
  X.q(-5, -1.6, 7, 3.2, edge(c(BLUE))); X.q(-4, -0.9, 5, 1.8, c(0x7aa4ff)); X.q(1.6, -4.4, 2.6, 8.8, edge(c(GOLD))); X.q(2.2, -3.6, 1.5, 7.2, c(GOLD));
  X.poly2([4, -2.6, 16, -2.4, 20, 0, 16, 2.4, 4, 2.6], edge(c(0xd4e0ff))); X.poly2([4, -1.7, 16, -1.5, 18.6, 0, 4, 0], c(WHITE)); X.poly2([4, 0, 18.6, 0, 16, 1.5, 4, 1.7], c(0xa8bcf0));
};
/** one long feather, stiff enough to cut with */
const featherBlade: Arm = (X, c) => {
  X.q(-7, -1.4, 12, 2.8, edge(c(GOLD))); X.q(-6, -0.7, 11, 1.4, c(GOLD_L));
  X.poly2([3, -1.4, 9, -5.4, 20, -5.2, 28, -2.6, 33, 1.4, 25, 4, 12, 4.4, 5, 2.4], edge(c(0xb4c8ff)));
  X.poly2([4.4, -1, 9.4, -4.4, 20, -4.2, 27.4, -2, 31, 1, 4.4, 0.4], c(WHITE)); X.poly2([4.4, 0.4, 31, 1, 24.6, 3, 12, 3.4, 5.6, 1.8], c(0xccdaff));
  X.poly2([22, -3.8, 27.4, -2, 31, 1, 24.6, 3, 20.4, 3.2], c(0x7aa8ff)); X.poly2([26, -2.6, 27.4, -2, 31, 1, 26.6, 2.4], c(0x4a78e8));
  X.tri(12, -4.4, 14.6, -4.4, 11, -1.4, edge(c(0xb4c8ff))); X.tri(15.6, 3.3, 18, 3.2, 14.2, 1, edge(c(0xb4c8ff)));
  X.q(4, -0.1, 22, 0.8, c(GOLD));
};
const maul: Arm = (X, c) => {
  X.q(-14, -1.8, 34, 3.6, edge(c(GOLD_D))); X.q(-13, -1, 32, 2, c(GOLD)); X.q(-13, -1, 32, 0.8, c(GOLD_L)); X.disc(-14, 0, 2.6, edge(c(BLUE))); X.disc(-14, 0, 1.7, c(0x8ab8ff));
  X.q(14, -10.6, 14, 21.2, edge(c(0xc4d0f8))); X.q(15, -9.6, 12, 19.2, c(PALE)); X.q(15, -9.6, 4, 19.2, c(WHITE)); X.q(24.6, -9.6, 2.4, 19.2, c(0xb0c0f0));
  for (const v of [-7.6, 5]) { X.q(14, v, 14, 2.6, c(GOLD)); X.q(14, v, 14, 0.9, c(GOLD_L)); }
  X.poly2([21, -4, 24.4, 0, 21, 4, 17.6, 0], edge(c(BLUE))); X.poly2([21, -2.8, 23.2, 0, 21, 2.8, 18.8, 0], c(0x8ac4ff));
};
/** a moon three days old on a long pole; `s`, the side it cuts toward */
const moonScythe = (s: number): Arm => (X, c) => {
  X.q(-16, -1.7, 42, 3.4, edge(c(0x8a6cdc))); X.q(-15, -0.9, 40, 1.8, c(0xb49cf4)); X.q(-2, -1, 2, 2, c(GOLD)); X.q(6, -1, 2, 2, c(GOLD));
  const at = (a: number, r: number, o: number): [number, number] => [21 + Math.cos(a) * r + o, s * (8 + Math.sin(a) * r)];
  for (const [r, o, r1, col] of [[14.2, 0, 11.6, 0], [13, 0, 12, 1]] as const) {
    // the outer rim of the crescent, and an inner one set a little off
    for (let i = 0; i < 8; i++) {
      const a0 = -1.9 + (i / 8) * 3.3, a1 = -1.9 + ((i + 1) / 8) * 3.3, w = (f: number) => 1 - Math.sin(clamp(f, 0, 1) * Math.PI) * (r1 === 12 ? 0.36 : 0.45);
      const [ax, ay] = at(a0, r, o), [bx, by] = at(a1, r, o), [cx, cy] = at(a1, r * w((i + 1) / 8), o), [dx, dy] = at(a0, r * w(i / 8), o);
      X.poly2([ax, ay, bx, by, cx, cy, dx, dy], col ? c(i > 2 ? WHITE : 0xf4ecff) : edge(c(0xc0a8ff)));
    }
  }
  X.disc(24, 0, 2.6, edge(c(GOLD))); X.disc(24, 0, 1.7, c(GOLD_L));
};
const handBell: Arm = (X, c) => {
  X.q(-5, -1.7, 11, 3.4, edge(c(0x3c70e0))); X.q(-4, -1, 9, 2, c(0x7aa4ff)); X.disc(-5.4, 0, 2, c(GOLD));
  X.disc(18.6, 0, 3, edge(c(PALE))); X.disc(18.6, 0, 2.1, c(WHITE));
  X.poly2([5, -3, 8, -5.4, 14, -6.6, 18.6, -10, 18.6, 10, 14, 6.6, 8, 5.4, 5, 3], edge(c(GOLD)));
  X.poly2([6, -2.4, 8.4, -4.4, 14, -5.6, 17.6, -8.4, 17.6, 0, 6, 0], c(GOLD_L)); X.poly2([6, 0, 17.6, 0, 17.6, 8.4, 14, 5.6, 8.4, 4.4, 6, 2.4], c(0xf0b040));
  X.poly2([10.4, -4.9, 13, -5.4, 13, 5.4, 10.4, 4.9], c(BLUE)); X.poly2([16.4, -7.2, 17.6, -8.4, 17.6, 8.4, 16.4, 7.2], c(GOLD));
};
/** a long horn; `t`, for the little flag that hangs from it */
const longHorn = (t: number): Arm => (X, c) => {
  const w = (i: number) => Math.sin(t * 6 + i) * 0.8;
  X.poly2([6, 1, 17, 1, 17 + w(1), 10, 11.5 + w(2), 7.6, 6 + w(0), 10.6], edge(c(PALE))); X.poly2([7, 1.6, 16, 1.6, 16 + w(1), 8.6, 11.5 + w(2), 6.4, 7 + w(0), 9.2], c(WHITE)); X.q(10.5, 1.6, 2, 4.4, c(BLUE));
  X.q(-7, -2, 31, 4, edge(c(GOLD))); X.q(-6, -1.2, 29, 2.4, c(GOLD)); X.q(-6, -1.2, 29, 0.9, c(GOLD_L)); X.q(-8.6, -2.8, 3, 5.6, c(GOLD_L)); X.q(3, -2, 1.6, 4, c(GOLD_L)); X.q(18, -2, 1.6, 4, c(GOLD_L));
  X.poly2([22, -2.4, 28, -4.4, 33.4, -9.6, 33.4, 9.6, 28, 4.4, 22, 2.4], edge(c(GOLD))); X.poly2([22, -1.5, 28.4, -3.4, 32.4, -7.8, 32.4, 0, 22, 0], c(GOLD_L)); X.poly2([22, 0, 32.4, 0, 32.4, 7.8, 28.4, 3.4, 22, 1.5], c(0xf0b040)); X.q(31, -7.6, 1.5, 15.2, c(WHITE));
};
/** a banner; it streams out to side `s` of its pole */
const banner = (t: number, s: number, call: number): Arm => (X, c) => {
  const N = 7, wv = (i: number) => Math.sin(i * 0.95 - t * (6 + call * 6)) * i * (0.34 + call * 0.12), v = (i: number) => s * (1 + i * 2.9);
  for (const [o, top, low, hi] of [[1, 24.6, 7.4, 1], [0, 23.6, 8.4, 0]] as const)
    for (let i = 0; i < N; i++) {
      // cut in two at its end
      const cut = (j: number) => (j > N - 2.5 ? ((j - (N - 2.5)) / 2.5) * 6.4 : 0), mid = (top + low) / 2, lit = Math.cos(i * 0.95 - t * (6 + call * 6)) * 0.5 + 0.5;
      const a = wv(i), b = wv(i + 1), col = o ? edge(c(GOLD)) : c(mix(0xccd8ff, WHITE, lit)), p = i === 0 ? 0 : v(i) - s * (o ? 0 : 0.4), q = v(i + 1) + (o && i === N - 1 ? s : 0);
      X.poly2([top + a, p, top + b, q, mid + cut(i + 1) + b, q, mid + cut(i) + a, p], col); X.poly2([mid - cut(i) + a, p, mid - cut(i + 1) + b, q, low + b, q, low + a, p], col);
      if (!hi) { X.poly2([top + a, p, top + b, q, top - 1.6 + b, q, top - 1.6 + a, p], c(GOLD)); X.poly2([low + 1.6 + a, p, low + 1.6 + b, q, low + b, q, low + a, p], c(GOLD)); if (i > 0 && i < 4) X.poly2([mid + 1 + a, p, mid + 1 + b, q, mid - 1 + b, q, mid - 1 + a, p], c(GOLD_D)); if (i === 2) X.poly2([mid + 4 + a, p, mid + 4 + b, q, mid - 4 + b, q, mid - 4 + a, p], c(GOLD_D)); }
    }
  X.q(-17, -1.7, 44, 3.4, edge(c(GOLD))); X.q(-16, -0.9, 42, 1.8, c(GOLD)); X.q(-16, -0.9, 42, 0.8, c(GOLD_L)); X.poly2([26, -2.6, 33, 0, 26, 2.6, 24.6, 0], edge(c(PALE))); X.poly2([26.4, -1.6, 31.4, 0, 26.4, 1.6, 25.6, 0], c(WHITE));
};
const kite = (up: number): Arm => (X, c) => {
  const f = c(mix(BLUE, WHITE, up * 0.3));
  X.poly2([-9, -11, 0, -12.6, 9, -11, 9.4, 0, 6, 7.6, 0, 13, -6, 7.6, -9.4, 0], edge(c(GOLD))); X.poly2([-8, -10, 0, -11.5, 8, -10, 8.4, -0.2, 5.4, 7, 0, 11.6, -5.4, 7, -8.4, -0.2], c(GOLD));
  X.poly2([-6.4, -8.6, 0, -9.8, 6.4, -8.6, 6.6, -0.4, 4.4, 5.8, 0, 9.6, -4.4, 5.8, -6.6, -0.4], c(PALE));
  X.poly2([-6.4, -8.6, 0, -9.8, 0, -2, -6.6, -2], f); X.poly2([0, -2, 6.6, -2, 6.5, -0.4, 4.4, 5.8, 0, 9.6], f);
  X.q(-1.1, -9.4, 2.2, 18, c(WHITE)); X.q(-6.4, -3.1, 12.8, 2.2, c(WHITE));
};
/** lyre and book lie in front of the body, between the hands */
const lyre = (X: Xf, c: Tint, u: number, v: number, hum: number, hot: boolean) => {
  // two arms that bow out and turn away at the top, a crossbar, and four strings with the body showing between them
  const arm: [number, number][] = [[3, 8], [6.6, 4], [7.4, -1], [5.6, -7], [8, -12]];
  for (const [w, q] of [[3.4, edge(c(GOLD))], [1.7, c(GOLD)]] as const)
    for (const s of [-1, 1]) for (let i = 1; i < arm.length; i++) X.g.beam(...X.pt(u + s * arm[i - 1][0], v + arm[i - 1][1]), ...X.pt(u + s * arm[i][0], v + arm[i][1]), w, q);
  for (let i = 0; i < 4; i++) X.q(u - 3.9 + i * 2.4 + hum * (i & 1 ? 1 : -1), v - 6, 0.8, 13, c(hot ? WHITE : 0xffe8f4));
  X.q(u - 7, v - 7.6, 14, 2.6, edge(c(GOLD))); X.q(u - 6.4, v - 7, 12.8, 1.3, c(GOLD_L));
  X.poly2([u - 5, v + 6.4, u + 5, v + 6.4, u + 3.4, v + 11.6, u - 3.4, v + 11.6], edge(c(GOLD))); X.poly2([u - 4.2, v + 7, u + 4.2, v + 7, u + 2.8, v + 10.8, u - 2.8, v + 10.8], c(0xf0b040)); X.q(u - 4, v + 7, 8, 1.2, c(GOLD_L));
};
const book = (X: Xf, c: Tint, v: number, W: number) => {
  const lift = (1 - W / 10) * 4;
  for (const s of [-1, 1]) {
    X.poly2([0, v - 6, s * (W + 1.4), v - 7 - lift, s * (W + 1.4), v + 6 - lift, 0, v + 7.4], edge(c(0xe04878))); X.poly2([0, v - 5.4, s * (W + 0.6), v - 6.2 - lift, s * (W + 0.6), v + 5.2 - lift, 0, v + 6.4], c(0xe04878));
    X.poly2([0, v - 5, s * W, v - 5.6 - lift, s * W, v + 4 - lift, 0, v + 5], c(s < 0 ? 0xfffaf0 : 0xf4e8da));
    for (let i = 0; i < 3; i++) X.poly2([s * W * 0.24, v - 2.8 + i * 2.6 - lift * 0.24, s * W * (0.84 - (i === 2 ? 0.24 : 0)), v - 3 + i * 2.6 - lift * 0.84, s * W * (0.84 - (i === 2 ? 0.24 : 0)), v - 2 + i * 2.6 - lift * 0.84, s * W * 0.24, v - 1.8 + i * 2.6 - lift * 0.24], c(i === 0 && s < 0 ? 0xf0a040 : 0xc09cc0));
  }
};

/** `k`: how far the blow is wound up */
export function drawPeople(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const T = e.type as Folk, [s0, sx, sy, a0, b0, hem] = BODY[T], wink = k > 0 && Math.sin(time * 30) > 0.3, grow = r / e.spec.r, live = e.state === 'strike', stun = e.state === 'stun', F = e.face, A = e.atk, t = e.t;
  const rig = rigs.get(e), walk = rig ? rig.walk : 0, R = (s0 * sx) / 2 + 3, on = k > 0 || live, D = on ? A : F, s = Math.cos(D) >= 0 ? 1 : -1, tone = ({ ...TINT, ...LEAFY, ...SUNG, ...ARMS } as Record<string, number>)[T];
  g.glow(x, y, 20 + s0 * 0.4 + k * 8, tone, 0.2 + k * 0.2);
  let front: ((X: Xf, w: number, h: number, c: Tint) => void) | undefined;
  const fig: Fig = {
    s: s0, sx, sy, a: a0, b: b0, h: mix(a0, WHITE, 0.55), smear: mix(tone, WHITE, 0.4),
    back: (X, _w, h) => { const [hx, hy] = X.pt(0, -h - 4.6); g.glow(hx, hy, 11, 0xffe49a, 0.3); g.ring(hx, hy, s0 * 0.36, 2.2, GOLD_D, 0.9, 0.42); g.ring(hx, hy, s0 * 0.36, 1.2, 0xfff4c0, 1, 0.42); },
    // a robe: a coloured hem with a gold line over it, and a sash
    front: (X, w, h, c) => {
      X.q(-w, h * 0.3, w * 2, h * 0.7, c(hem)); X.q(-w, h * 0.3, w * 2, 1.4, c(GOLD)); X.q(-1.4, h * 0.3, 2.8, h * 0.7, c(mix(hem, WHITE, 0.45)));
      front?.(X, w, h, c);
    },
  };
  let p: Pose = stun ? spentPose(F, R, time) : carry(F, R, walk);
  switch (T) {
    case 'foil': {
      fig.arm = rapier; fig.len = [8, 26];
      const back = D + Math.PI - s * 0.5;
      if (!stun) p = { a: D, ha: D + s * 0.2, hr: R + Math.sin(walk) * 0.8, oa: back, or: R + 1 };
      if (k > 0) p = { a: A, ha: A + s * 0.25 * (1 - k), hr: R - 4 * k, oa: back, or: R + 2, lean: -Math.cos(A) * 0.16 * k, low: 0.12 * k };
      if (live) {
        const go = t > FEINT && t < FEINT + LUNGE_T + 0.06;
        p = { a: A, ha: A, hr: t < 0.1 ? R + 5 : t < FEINT ? R - 3 : go ? R + 9 : R + 3, oa: back, or: R + 3, lean: Math.cos(A) * (go ? 0.3 : t < 0.1 ? 0.12 : -0.12), low: go ? -0.12 : 0.08, sharp: go || t < 0.1 };
        if (go) for (let i = 1; i < 4; i++) g.quad(x - Math.cos(A) * i * 9, y - Math.sin(A) * i * 9, A, -8, -1, 26, 2, i & 1 ? tone : WHITE, 0.5 - i * 0.12, 1, true);
      }
      break;
    }
    case 'sabre':
      fig.arm = curved; fig.len = [8, 28];
      if (live) p = beat(A, t, BEATS as unknown as number[], R, 0.28, 1.05);
      else if (k > 0) p = blow(A, 1, k, 0, R);
      break;
    case 'plume':
      fig.arm = featherBlade; fig.len = [8, 32];
      // one cut to every swing of the fall
      if (live) p = beat(A, t, Array.from({ length: SWINGS }, (_, i) => (i + 0.5) * SWING_T), R, SWING_T * 0.5, 1.05);
      else if (k > 0) p = blow(A, 1, k, 0, R);
      break;
    case 'keystone':
      fig.arm = maul; fig.len = [14, 27]; fig.both = -10; fig.big = 0.4;
      if (live) p = blow(A, s, 1, clamp(t / 0.17, 0, 1), R + 2, 0.8);
      else if (k > 0) p = blow(A, s, k, 0, R + 2);
      break;
    case 'dial': {
      const way = e.id & 1 ? 1 : -1, h = k > 0 ? A - way * 0.95 * ease.outCubic(k) : A - way * 0.95 + way * 1.9 * clamp(t / 0.42, 0, 1);
      fig.arm = moonScythe(way * (Math.cos(on ? h : F) >= 0 ? 1 : -1)); fig.len = [16, 36]; fig.both = -10;
      if (on) p = { a: h, ha: h, hr: R + (live ? 4 : 0), oa: h + Math.PI, or: R, lean: Math.cos(h) * 0.14, low: k * 0.12, sharp: live, trail: live };
      break;
    }
    case 'crest': {
      const up = live && t < WARD, lit = up ? 0.5 + 0.5 * Math.sin(time * 16) : 0;
      fig.arm = shortSword; fig.off = kite(lit); fig.len = [6, 20];
      p = { ...p, oa: D, or: R + 1 };
      if (k > 0) p = { ...p, oa: A, or: R + 3 * k, low: 0.1 * k };
      if (up) p = { a: -Q - s * 0.5, ha: A + Math.PI - s * 0.7, hr: R, oa: A, or: R + 4, low: 0.13 };
      else if (live) { const q = ((t - WARD) % 0.16) / 0.16; p = { a: A, ha: A, hr: R + (q < 0.5 ? 8 : 1), oa: A + s * 1.7, or: R, lean: Math.cos(A) * 0.16, sharp: true }; }
      if (up) {
        const o = 22 * grow;
        g.arc(x, y, o, 3, A - 1.05, A + 1.05, tone, 0.55 + lit * 0.4); g.arc(x, y, o + 2, 1, A - 1.05, A + 1.05, WHITE, 0.9);
        for (let i = -2; i <= 2; i++) g.glow(x + Math.cos(A + i * 0.42) * o, y + Math.sin(A + i * 0.42) * o, 9, tone, 0.4);
        // how much longer it stays up
        g.arc(x, y, o - 4, 1, A - 1.05, A - 1.05 + 2.1 * (1 - t / WARD), WHITE, 0.9);
      }
      break;
    }
    case 'pennon': {
      const call = live ? clamp(1 - t / 0.5, 0, 1) : k;
      fig.arm = banner(time + e.id, -s, call); fig.both = -9;
      p = { a: -Q + s * (0.1 + Math.sin(walk) * 0.05) - s * call * 0.24 + Math.sin(time * 14) * 0.05 * call, ha: Q - s * (1.1 + call * 0.9), hr: R + 1, oa: Q, or: R, low: -0.1 * call };
      if (call > 0) g.glow(x + s * 8, y - 26, 16 + call * 16, 0xffe49a, call);
      break;
    }
    case 'hymn': {
      const u = s * 11, hum = on ? Math.sin(time * 70) * 0.6 : 0, pick = on ? Math.sin(time * 22) * 3 : Math.sin(time * 2.4 + e.id) * 1.2;
      front = (X, _w, _h, c) => lyre(X, c, u, 1, hum, on);
      // one hand holds it from below, the other runs over the strings
      const at = (a: number, b: number): [number, number] => [Math.atan2(b, a), Math.hypot(a, b)], [ha, hr] = at(u - s * 1, -1 + pick), [oa, or] = at(u, 11);
      if (!stun) p = { a: 0, ha, hr, oa, or, lean: s * 0.06 + Math.sin(time * 2.4 + e.id) * 0.05, low: k * 0.08 };
      break;
    }
    case 'psalter': {
      const shut = clamp(k * 0.4 + (live ? 0.95 * (1 - clamp((t - 0.12) / 0.3, 0, 1)) : 0), 0, 0.95), W = 10 * (1 - shut * 0.8);
      front = (X, _w, _h, c) => book(X, c, 3, W);
      if (!stun) p = { a: 0, ha: 0.42, hr: W + 2, oa: Math.PI - 0.42, or: W + 2, low: k * 0.08, sharp: live && t < 0.1 };
      break;
    }
    case 'chime': {
      fig.arm = handBell; fig.len = [8, 20];
      if (!stun) p = { a: Q - s * (0.35 + Math.sin(walk) * 0.2), ha: Q - s * 0.9, hr: R + 2, oa: Q + s * 0.9, or: R };
      if (k > 0) p = { a: lerp(Q - s * 0.35, -Q - s * 0.35, ease.inOutSine(k)) + Math.sin(time * 26) * 0.14 * k, ha: lerp(Q - s * 0.9, -Q + s * 0.7, ease.inOutSine(k)), hr: R + 3, oa: Q + s, or: R, lean: -s * 0.12 * k };
      if (live) p = { a: A + Math.sin(t * 30) * 0.55 * (1 - clamp(t / 0.45, 0, 1)), ha: A, hr: R + 5, oa: A + Math.PI - s * 0.5, or: R + 1, lean: Math.cos(A) * 0.2, sharp: true };
      break;
    }
    case 'pipe':
      fig.arm = longHorn(time + e.id); fig.both = 9;
      if (!stun) p = { a: s > 0 ? 0.5 : Math.PI - 0.5, ha: Q - s * 0.7, hr: R - 1, oa: Q, or: R };
      if (k > 0) p = { a: A - s * 0.35 * (1 - k * 0.6), ha: A - s * 0.25, hr: R - 2 * k, oa: A, or: R, lean: -Math.cos(A) * 0.2 * k, low: -0.14 * k };
      if (live) p = { a: A + Math.sin(time * 46) * 0.03, ha: A, hr: R + 3, oa: A, or: R, lean: Math.cos(A) * 0.18, low: 0.1 };
  }
  figure(g, e, x, y, time, fig, p, look, grow, wink);
}
