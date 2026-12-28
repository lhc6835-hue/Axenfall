// What the heart looks like: in its cage, hung on the arteries it broke out of the floor; in the body those arteries wove for
// it, four arms and a breast of bare ribs that open on it; and at the last as light, with the heart itself a small sun in it.
// No face at any time: where a head would be there is what is left of the cage.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { doing, type P2 } from './blows';
import type { Body } from './boss';
import type { Enemy } from './enemies';
import { coat, rigOf, stars } from './figures';
import { BEAM, BEATS, BLINK, FIST, JET, MAW, NOVA, SCYTHE, SPEAR, SPLIT, turnAt } from './fission';
import { BIRTH, FALL, FLAT, GONE, LASTS, LIGHT, OPENS, RISES, SHIFT, STANDS, WEAVE } from './kardia';
import { curve, line, piece, sideOf, toned, type Tone } from './ruinsBoss';
import { thump } from './thump';

const Q = Math.PI / 2;
interface Pal { flesh: number; dark: number; bone: number; steel: number; steelD: number; lit: number; core: number; heart: number; heartL: number; heartD: number }
const RAW: Pal = { flesh: 0xc83a56, dark: 0x8a2450, bone: 0xf4e4cc, steel: 0x8e9ac4, steelD: 0x5a6694, lit: 0xff9a7a, core: 0xffe0a0, heart: 0xe83c58, heartL: 0xff8a92, heartD: 0xa01e54 };
const PURE: Pal = { flesh: 0x56b4f0, dark: 0x2a62d0, bone: 0xe4f6ff, steel: 0xffb060, steelD: 0xe07040, lit: 0xffffff, core: 0xffffff, heart: 0xff6a4a, heartL: 0xffe090, heartD: 0xe03a50 };
const blend = (f: number): Pal => { const o = {} as Pal; for (const k in RAW) o[k as keyof Pal] = mix(RAW[k as keyof Pal], PURE[k as keyof Pal], f); return o; };

/** the heart itself: flat facets, a seam of light, the great vessels cut off short at the top */
function heart(g: Gfx, x: number, y: number, s: number, a: number, b: number, q: Tone, P: Pal, open = 0, glow = 1) {
  const X = new Xf(g, x, y, a), S = (p: number[]) => p.map((n) => n * s);
  g.glow(x, y, 46 * s, P.heart, (0.4 + 0.4 * b) * glow);
  for (const [u, v, u1, v1, w] of [[-8, -11, -13, -23, 6.6], [1, -13, 2, -28, 8.4], [9, -11, 15, -21, 6]] as const) { const o = X.pt(u * s, v * s), t = X.pt(u1 * s, v1 * s); g.beam(...o, ...t, w * s + 3, line(q(P.heartD))); g.beam(...o, ...t, w * s, q(P.heartD)); g.beam(o[0] - s, o[1], t[0] - s, t[1], w * s * 0.4, q(P.heart)); const T = new Xf(g, ...t, a + (u1 - u) * 0.05); T.q(-w * s * 0.6, -1.6 * s, w * s * 1.2, 3 * s, line(q(P.heartL))); T.q(-w * s * 0.5, -s, w * s, 1.8 * s, q(P.heartL)); }
  piece(X, S([-17, -6, -13, -14, -4, -15.4, 6, -14.6, 14, -12, 18, -3, 15, 9, 7, 19, -1, 24, -8, 17, -15, 6]), q(P.heart), 2.2 * s);
  X.poly2(S([-16, -5, -12.4, -13, -4, -14.4, -1, -6, -7, 4, -14, 5]), q(P.heartL)); X.poly2(S([17, -3, 14.4, 8.4, 7, 18, -1, 23, 1, 10, 8, -1]), q(P.heartD)); X.poly2(S([-14, 6, -7, 4, 1, 10, -1, 22, -8, 16]), q(mix(P.heart, P.heartD, 0.4)));
  X.q(-13 * s, -10 * s, 4.6 * s, 2.6 * s, q(0xffffff), 0.85); X.q(-14.4 * s, -6.6 * s, 2.2 * s, 2.2 * s, q(0xffffff), 0.6);
  // vessels over it
  const seam = [[-3, -14], [-1, -6], [4, -1], [1, 8], [3, 14], [-1, 22]] as P2[]; for (let i = 0; i < 5; i++) { const o = X.pt(seam[i][0] * s, seam[i][1] * s), t = X.pt(seam[i + 1][0] * s, seam[i + 1][1] * s); g.beam(...o, ...t, (2.2 + b * 1.6 + open * 7) * s, q(P.core)); }
  for (const [u0, v0, u1, v1] of [[4, -1, 11, 2], [11, 2, 13, 8], [1, 8, -6, 10], [-1, -6, -9, -3], [3, 14, 8, 12]]) g.beam(...X.pt(u0 * s, v0 * s), ...X.pt(u1 * s, v1 * s), (1.3 + b * 0.6 + open * 3) * s, q(mix(P.lit, P.core, b)));
  if (open > 0.3) g.glow(x, y, 60 * s * open, P.core, open * glow);
}
/** a plate off the pressure vessel, with its bolts and its warning stripe */
function plate(X: Xf, w: number, h: number, q: Tone, P: Pal) {
  piece(X, [-w, -h + 2, -w + 4, -h, w - 4, -h, w, -h + 2, w - 2, h, -w + 2, h], q(P.steel), 1.8); X.q(-w + 3, -h, w * 2 - 6, 1.6, q(mix(P.steel, 0xffffff, 0.55))); X.q(-w + 3, h - 5, w * 2 - 6, 4, q(mix(0xffc040, P.steel, P === RAW ? 0 : 0.3)));
  for (let u = -w + 4; u < w - 6; u += 9) X.poly2([u, h - 1, u + 4, h - 1, u + 7, h - 5, u + 3, h - 5], q(P.steelD)); for (let u = -w + 6; u < w - 3; u += 10) X.q(u, -h + 4, 2.6, 2.6, q(P.steelD));
}
/** hands follow after: every body keeps its own four, so an arm never jumps to where it is wanted */
interface Hand { x: number; y: number; a: number }
const HANDS = new WeakMap<Enemy, { t: number; h: Hand[] }>();
function follow(e: Enemy, time: number, want: Hand[], stiff: number[]) {
  let m = HANDS.get(e); const dt = m ? clamp(time - m.t, 0, 0.1) : 0;
  if (!m || time - m.t > 0.4 || time < m.t) { m = { t: time, h: want.map((w) => ({ ...w })) }; HANDS.set(e, m); return m.h; }
  m.t = time; m.h.forEach((h, i) => { const f = 1 - Math.exp(-dt * stiff[i]), w = want[i]; h.x += (w.x - h.x) * f; h.y += (w.y - h.y) * f; h.a += angDiff(h.a, w.a) * f; });
  return m.h;
}
/** a rib as long as a tree, and the blade it ends in: gripped at 0, 0, the edge towards way */
function scythe(g: Gfx, x: number, y: number, a: number, L: number, way: number, q: Tone, P: Pal, glow: number) {
  const X = new Xf(g, x, y, a, way), n = 7, pt = (i: number): P2 => X.pt(lerp(-26, L - 8, i / n), Math.sin((i / n) * Math.PI) * -5);
  g.glowLine(...X.pt(L - 40, 0), ...X.pt(L, 0), 34, P.lit, 0.4 + glow * 0.5);
  for (let i = 0; i < n; i++) g.beam(...pt(i), ...pt(i + 1), 9.6, line(q(P.bone))); for (let i = 0; i < n; i++) g.beam(...pt(i), ...pt(i + 1), 6.4, q(P.bone)); for (let i = 1; i < n; i++) { const o = pt(i); g.disc(...o, 4.6, line(q(P.bone))); g.disc(...o, 3.4, q(mix(P.bone, 0xffffff, 0.4))); }
  const B = [L - 14, -7, L + 1, -5, L + 2, 10, L - 5, 27, L - 20, 43, L - 40, 52, L - 25, 35, L - 16, 19, L - 13, 6]; X.poly2(B.map((v, i) => v + (i & 1 ? (i > 8 ? 2.4 : i < 3 ? -2.4 : 0.6) : i > 1 && i < 9 ? 2.4 : -1.6)), line(q(P.bone)));
  X.poly2([L - 13, -5, L, -4, L + 1, 10, L - 6, 26, L - 14, 18, L - 12, 6], q(P.bone)); X.poly2([L - 6, 26, L - 20, 42, L - 38, 50.6, L - 24, 34, L - 14, 18], q(P.bone)); X.poly2([L - 13, 6, L - 9, 6, L - 11, 19, L - 21, 34, L - 38, 50.6, L - 24, 34, L - 15, 19], q(mix(0xffffff, P.lit, 0.25)));
  piece(X, [L - 17, -8, L - 6, -9, L - 5, 6, L - 16, 7], q(P.steel), 1.4);
}
function claw(g: Gfx, x: number, y: number, a: number, s: number, shut: number, q: Tone, P: Pal, pure: number) {
  const X = new Xf(g, x, y, a, Math.cos(a) >= 0 ? 1 : -1), S = (p: number[]) => p.map((n) => n * s);
  piece(X, S([-10, -10, 5, -11, 11, -6, 11, 7, 5, 11, -9, 9]), q(P.flesh), 2); X.poly2(S([-8, -8.6, 4, -9.6, 8, -5, -6, -3]), q(mix(P.flesh, 0xffffff, 0.3)));
  for (let i = 0; i < 4; i++) { const v = -8.4 + i * 5.4, L = lerp(17 + pure * 9, 6.4, shut); piece(X, S([7, v - 2.6, 9 + L * 0.6, v - 2.4 + shut, 9 + L, v + 1.6 + shut * 2, 8 + L * 0.5, v + 2.8, 7, v + 2.6]), q(P.bone), 1.2); }
  piece(X, S([-7, 7, 2, 8, 9 - shut * 2, 14, 1, 13, -7, 11]), q(P.bone), 1.1);
}

/** the cage: act one, and what bursts at the start of act two */
function caged(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, q: Tone, o: { grow: number; brk: number; beat: number; open: boolean; hurt: number }) {
  const P = RAW, live = e.state === 'strike' && !e.scene(), A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 0, n = A ? Math.sin(A.a) : 0, { grow, brk, beat } = o;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: o.open ? 0.24 : k * 0.12 }), sway = Math.sin(time * 1.7) * 0.03 + m.tilt * 0.5 + (o.open ? 0.12 : 0), squeeze = A?.k === BEATS ? (T < 0 ? K * 0.24 : -0.22 * Math.exp(-T * 9)) : A?.k === JET ? (T < 0 ? -0.14 * K + 0.03 * Math.sin(time * 40) * K : 0.12) : 0;
  const cx = x, cy = y - 20 - Math.sin(time * 2.2) * 1.6 + m.sq * 18 + (1 - grow) * 30 + (o.open ? 6 : 0), X = new Xf(g, cx, cy, sway), hs = (1.06 + beat * 0.1 + squeeze) * grow, W = 27 * (1 + Math.max(0, squeeze) * 0.7) * grow, H = 31 * grow;
  g.ellipse(x, y + 26, 40 * grow, 12 * grow, 0x140616, 0.45, true); g.glow(cx, cy, 80 * grow, P.heart, 0.24 + 0.16 * beat);
  // it hangs on arteries: up into the dark, and down into the floor, where they feel their way
  for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, ph = time * 2.4 + i * 1.8 + m.walk * 0.6, lash = A?.k === SPEAR && T > -0.14 && T < 0.16 ? 1 : 0, f: P2 = [x + u * 50 * grow - m.vx * 0.12 + Math.sin(ph) * 5, y + 24 - Math.abs(u) * 7 + Math.cos(ph) * 2 + lash * 6]; curve(g, X.pt(u * 17 * grow, H - 4), f, (i < 3 ? 1 : -1) * (9 + 3 * Math.sin(ph * 0.7)), (8.6 - Math.abs(u) * 2) * grow, 4.6 * grow, q(i % 2 ? P.flesh : P.dark), 8, 1, time, 1.6); g.ellipse(f[0], f[1] + 1, 6 * grow, 2.6 * grow, 0x2a0a20, 0.8); }
  // four more, free, that do its hitting: they rear when it is about to
  for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1, hi = i > 1 ? 1 : 0, up = A?.k === SPEAR ? (T < -0.08 ? K : -0.6) : k * 0.7, a0 = -Q + d * (0.75 + hi * 0.55 - up * 0.42) + Math.sin(time * 1.9 + i * 1.7) * 0.12, L = (50 - hi * 8 + up * 9) * grow, b: P2 = X.pt(d * 20 * grow, (-20 + hi * 18) * grow), t: P2 = [b[0] + Math.cos(a0) * L, b[1] + Math.sin(a0) * L - (up < 0 ? up * 24 : 0)]; curve(g, b, t, d * (13 + Math.sin(time * 2.3 + i) * 4), 7.6 * grow, 4 * grow, q(P.flesh), 9, 1.4, time, 1.5); const z = Math.atan2(t[1] - b[1], t[0] - b[0]) + d * 0.7, Y = new Xf(g, ...t, z); piece(Y, [-4 * grow, -4 * grow, 13 * grow, 0, -4 * grow, 4 * grow], q(P.bone), 1.3); }
  // back of the cage, the heart, the front of it
  const bar = (u: number, bulge: number, w: number, C: number) => { const j = brk * (u < 0 ? -1 : 1) * 40, p: P2[] = [X.pt(u * W * 0.72 + j * 0.6, -H + 4), X.pt(u * W * bulge + j, 0), X.pt(u * W * 0.72 + j * 0.7, H - 4)]; g.beam(...p[0], ...p[1], w + 3, line(q(C))); g.beam(...p[1], ...p[2], w + 3, line(q(C))); g.beam(...p[0], ...p[1], w, q(C)); g.beam(...p[1], ...p[2], w, q(C)); g.beam(p[0][0] - w * 0.2, p[0][1], p[1][0] - w * 0.2, p[1][1], w * 0.3, q(mix(C, 0xffffff, 0.5))); };
  if (brk < 0.9) for (const u of [-0.5, 0, 0.5]) bar(u, 1, 4 * grow, P.steelD);
  heart(g, ...X.pt(0, -1 * grow), hs, sway + 0.12 + Math.sin(time * 1.3) * 0.04, beat, q, P, brk);
  if (A?.k === JET) { // its great vessel comes round between the bars and points
    const a = T < 0 ? A.a : turnAt(A), r = (T < 0 ? 18 + 8 * K : 25), o0 = X.pt(2, -26), t: P2 = [x + Math.cos(a) * r, y + Math.sin(a) * r - 4]; curve(g, o0, t, Math.cos(a) >= 0 ? 12 : -12, 10, 11 + 3 * K, q(P.heart), 8, 0.6, time, 1.7); const Y = new Xf(g, ...t, a); piece(Y, [-3, -8, 4, -9, 4, 9, -3, 8], q(P.heartL), 1.4); Y.q(3, -5, 2.6, 10, q(P.dark)); }
  if (brk < 0.9) { for (const u of [-1, 1, -0.28, 0.34]) bar(u, Math.abs(u) === 1 ? 1.2 : 1.06, (Math.abs(u) === 1 ? 6 : 4.6) * grow, P.steel); }
  { const Y = new Xf(g, ...X.pt(0, -H - brk * 60), sway + brk * 0.9), Z = new Xf(g, ...X.pt(0, H + brk * 14), sway - brk * 0.3); if (brk < 1) { plate(Y, 25 * grow, 6 * grow, q, P); piece(Y, [-9 * grow, -13 * grow, 9 * grow, -13 * grow, 12 * grow, -6 * grow, -12 * grow, -6 * grow], q(P.steelD), 1.6); Y.q(-6 * grow, -12 * grow, 12 * grow, 2 * grow, q(P.steel)); } plate(Z, 25 * grow, 6 * grow, q, P); }
  const cut = Math.floor(o.hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-9, -4], [8, 3], [-4, 10], [10, -8], [2, -10]][i], Z = new Xf(g, ...X.pt(u, w), 0.8 + i); Z.poly2([-7, 0, -1, -2.4, 7, -0.6, 1, 2.2], q(P.core)); }
  void c; void n;
}

/** the body its arteries wove, and what is left of it when all of that has burnt off */
function titan(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, q: Tone, o: { grow: number; pure: number; beat: number; open: boolean; hurt: number; kneel: number; arms: number; crack: number }) {
  const { grow, pure, beat } = o, P = blend(pure), live = e.state === 'strike' && !e.scene(), A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: o.open ? 0.26 : k * 0.12 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), hover = pure * (8 + Math.sin(time * 2) * 3) * (1 - o.kneel), down = o.kneel * 12;
  let lean = m.tilt * 0.6 + Math.sin(time * 1.5) * 0.02 + (o.open ? side * 0.16 : 0);
  // where the four hands are: two above, two below. On the way to hit something they are where it is
  const X0 = x, Y0 = y - 40 - hover + down + m.sq * 20 + (o.open ? 8 : 0) + (1 - grow) * 34, br = Math.sin(time * 2.1) * 2;
  const rest = (i: number): Hand => { const d = i & 1 ? 1 : -1, lo = i > 1, w = Math.sin(m.walk + (lo ? 1.6 : 0)) * 5 * v; return o.open || o.kneel ? { x: X0 + d * (lo ? 36 : 54), y: y + (lo ? 18 : 12), a: Q + d * -0.3 } : { x: X0 + d * ((lo ? 40 : 56) + k * 6) + w, y: Y0 + (lo ? 34 : 6) + (lo ? -br : br) - k * (lo ? 6 : 30) - pure * 6, a: lo ? Q - d * 0.5 : Q - d * (0.9 + k * 1.2) }; };
  const W = [0, 1, 2, 3].map(rest), st = [13, 13, 12, 12], fist = [0.4 + k * 0.4, 0.4 + k * 0.4, 0.5, 0.5]; let sc: [number, number, number, number, number] | null = null, open = clamp(k * 0.2, 0, 0.3);
  if (A?.k === FIST) {
    const four = A.n === 4, list = four ? [0, 1, 2, 3] : [[0, 1, 2, 3][(A.n + (s > 0 ? 1 : 0)) % 2 + (A.n > 1 ? 2 : 0)]], up = clamp(K * 1.6, 0, 1), f = T < -0.1 ? 0 : clamp((T + 0.1) / 0.1, 0, 1) ** 2;
    for (const i of list) { const d = i & 1 ? 1 : -1, ox = four ? (i & 1 ? 20 : -20) : 0, oy = four ? (i > 1 ? 12 : -8) : 0; W[i] = { x: lerp(lerp(X0 + d * 34, A.x, 0.42), A.x + ox, f), y: lerp(Y0 - 62 * up - (i > 1 ? 0 : 8), A.y + oy - 6, f), a: lerp(-Q, Q, f) }; st[i] = f > 0 ? 90 : 17; fist[i] = 1; }
    lean += Math.cos(A.a) * (f ? 0.16 : -0.08 * up);
  } else if (A?.k === MAW) { open = T < -0.09 ? ease.outCubic(K) : 1 - clamp((T + 0.09) / 0.09, 0, 1); const c = Math.cos(A.a), n = Math.sin(A.a), f = T < -0.09 ? 0 : 1; for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1, r = i > 1 ? 40 : 58; W[i] = { x: X0 + c * lerp(8, 44, f) - n * d * lerp(r, 10, f), y: Y0 + 14 + n * lerp(8, 40, f) + c * d * lerp(r, 10, f) * 0.7, a: A.a + d * lerp(-0.7, 0.2, f) }; st[i] = f ? 70 : 14; fist[i] = 0; } lean += c * (f ? 0.2 : -0.12 * K); }
  else if (A?.k === SCYTHE || A?.k === SPLIT) {
    const cut = A.k === SPLIT, g0 = cut ? s : Math.sign(A.n), a = cut ? (T < -0.1 ? -Q - Math.cos(A.a) * 0.6 * K : lerp(-Q, 0, 0)) : T < 0 ? A.a - g0 * 0.5 * ease.outCubic(K) : turnAt(A) + g0 * 0.35 * clamp((T - A.d) / 0.2, 0, 1), f = cut ? clamp((T + 0.1) / 0.1, 0, 1) ** 2 : 0, aim = cut ? (T < -0.1 ? a : -Q + angDiff(-Q, A.a) * f) : a, r = 22, gx = X0 + Math.cos(aim) * r, gy = lerp(Y0 + 12, y - 8, cut ? f : 0.5) + Math.sin(aim) * r * 0.8, L = cut ? lerp(96, 118, f) : A.v - r - 4;
    sc = [gx, gy, aim, L, g0]; const H = (u: number): P2 => [gx + Math.cos(aim) * u, gy + Math.sin(aim) * u]; const at = g0 > 0 ? [30, 4, 46, -14] : [4, 30, -14, 46]; for (let i = 0; i < 4; i++) { const [hx, hy] = H(at[i]); W[i] = { x: hx, y: hy, a: aim + Q * g0 }; st[i] = 60; fist[i] = 1; } lean += Math.cos(aim) * 0.12; open = 0.12;
  } else if (A?.k === BLINK) { const f = clamp((T + 0.06) / 0.1, 0, 1); for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1, b = A.a + (T < -0.06 ? d * (2.2 + (i > 1 ? 0.5 : 0)) : d * lerp(2, -0.5 - (i > 1 ? 0.4 : 0), f)); W[i] = { x: X0 + Math.cos(b) * 56, y: Y0 + 12 + Math.sin(b) * 44, a: b + (T < -0.06 ? 0 : d * -0.6) }; st[i] = T < -0.06 ? 18 : 80; fist[i] = 0; } lean += Math.cos(A.a) * (f ? 0.4 : -0.2 * K); }
  else if (A?.k === NOVA) { const f = T < 0 ? ease.inOutSine(K) : 0, go = T < 0 ? 0 : 1; for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1; W[i] = go ? { x: X0 + d * (i > 1 ? 62 : 74), y: Y0 + (i > 1 ? 30 : -26), a: d > 0 ? (i > 1 ? 0.4 : -0.6) : Math.PI - (i > 1 ? 0.4 : -0.6) } : { x: X0 + d * lerp(52, 24, f), y: Y0 + (i > 1 ? 30 : 2) + 12 * f, a: d > 0 ? Math.PI : 0 }; st[i] = go ? 60 : 9; fist[i] = go ? 0 : 0.3; } open = go; }
  else if (A?.k === BEAM) { open = T < 0 ? K : 1 - clamp((T - A.d) / 0.2, 0, 1); for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1; W[i] = { x: X0 + d * (i > 1 ? 40 : 50) + (T > 0 ? Math.sin(time * 60 + i) * 1.4 : 0), y: Y0 + (i > 1 ? 34 : -20) - 10 * open, a: d > 0 ? -0.9 : Math.PI + 0.9 }; st[i] = 14; fist[i] = 0.1; } lean += -Math.cos(T < 0 ? A.a : turnAt(A)) * 0.1; }
  else if (A?.k === BEATS) { open = T < 0 ? 0.5 * K : 0.7 * Math.exp(-T * 6); }
  if (e.state === 'chase' || e.state === 'windup') for (const i of [0, 1, 2, 3]) st[i] = 11;
  const H = follow(e, time, W, st), X = new Xf(g, X0, Y0, lean), S = (p: number[]) => p.map((n) => n * grow), hue = mix(0xff5a6a, 0x8ae8ff, pure);
  g.ellipse(x, y + 24, 44 * grow, 13 * grow, 0x140616, 0.45, true); g.glow(X0, Y0 + 8, 100 * grow, hue, 0.22 + 0.14 * beat - pure * 0.04);
  // behind it, once it is light: what is left of the vessel's rim, broken in three
  if (pure > 0.1 && o.arms > 0.2) for (let i = 0; i < 3; i++) { const a = time * 0.35 + i * (TAU / 3), r = 58 + i * 3; g.arc(X0, Y0 - 6, r, 7 * pure, a, a + 1.5, line(q(P.steel)), pure); g.arc(X0, Y0 - 6, r, 4.4 * pure, a + 0.03, a + 1.47, q(P.steel), pure); g.arc(X0, Y0 - 6, r + 1, 1.4, a + 0.03, a + 1.47, 0xfff4d0, pure); }
  // it stands on what it is made of
  for (let i = 0; i < 8; i++) { const u = (i - 3.5) / 3.5, ph = time * 2 + i * 1.7, f: P2 = [x + u * 42 * grow * (1 - pure * 0.42) - m.vx * (0.1 + pure * 0.16) + Math.sin(ph) * (4 + pure * 4), y + 22 - Math.abs(u) * 6 - hover * 0.4 + Math.sin(m.walk * 1.4 + i * 2.1) * -4 * v]; curve(g, X.pt(u * 13 * grow, 30 * grow), f, (i < 4 ? 1 : -1) * (7 + 2 * Math.sin(ph)), 10 * grow, (pure > 0.5 ? 2 : 5) * grow, q(i % 2 ? P.flesh : P.dark), 8, 1, time, 1.6); }
  const arm = (i: number) => {
    const d = i & 1 ? 1 : -1, lo = i > 1, gone = clamp(o.arms * 4 - (3 - i), 0, 1); if (gone <= 0.02) return;
    const h = H[i], b = X.pt(d * (lo ? 23 : 31) * grow, (lo ? 9 : -17) * grow), t: P2 = [lerp(b[0], h.x, grow * gone), lerp(b[1], h.y, grow * gone)], D = Math.hypot(t[0] - b[0], t[1] - b[1]), bend = d * (Math.max(6, 34 - D * 0.24)) * (t[1] < b[1] - 10 ? 1 : -1), w = (lo ? 11 : 13.6) * grow * (1 - pure * 0.24), E = curve(g, b, t, bend, w, w * 0.7, q(P.flesh), 9, 0.6, time, 1.8);
    // fibres, and a clamp off some pipe round the forearm
    for (const f of [-0.24, 0.24]) for (let j = 0; j < 8; j++) g.line(E[j][0], E[j][1] + f * w, E[j + 1][0], E[j + 1][1] + f * w * 0.8, q(f > 0 ? P.dark : mix(P.flesh, 0xffffff, 0.3)), 0.8);
    { const z = Math.atan2(E[7][1] - E[6][1], E[7][0] - E[6][0]), Y = new Xf(g, E[6][0], E[6][1], z); piece(Y, [-5 * grow, -w * 0.62, 6 * grow, -w * 0.56, 6 * grow, w * 0.56, -5 * grow, w * 0.62], q(P.steel), 1.5); Y.q(-4 * grow, -w * 0.6, 9 * grow, 1.8, q(mix(P.steel, 0xffffff, 0.6))); Y.q(-1, -w * 0.5, 2.6, w, q(P.steelD)); }
    if (sc && !lo) return; claw(g, t[0], t[1], h.a, (lo ? 0.86 : 1.04) * grow * gone, fist[i], q, P, pure);
  };
  arm(2); arm(3); arm(s > 0 ? 0 : 1);
  // shoulders to waist, bundled
  piece(X, S([-15, 34, -25, 12, -37, -10, -32, -26, -12, -31, 12, -31, 32, -26, 37, -10, 25, 12, 15, 34]), q(P.dark), 2.6);
  for (const d of [-1, 1]) { X.poly2(S([d * 14, 33, d * 23, 12, d * 35, -10, d * 30, -24, d * 20, -26, d * 19, -4, d * 15, 14]), q(P.flesh)); for (let i = 0; i < 4; i++) X.g.beam(...X.pt(d * (33 - i * 4) * grow, (-13 + i * 2) * grow), ...X.pt(d * (15 - i * 2.4) * grow, (28 - i) * grow), 1.8 * grow, q(i & 1 ? P.dark : mix(P.flesh, 0xffffff, 0.34))); }
  X.poly2(S([-11, -29, 11, -29, 17, -18, 15, 8, 0, 22, -15, 8, -17, -18]), q(mix(0x3a0c2c, 0x2a5ac0, pure))); g.glow(...X.pt(0, -5 * grow), 40 * grow, P.heart, (0.5 + 0.4 * beat) * (1 - pure * 0.72));
  heart(g, ...X.pt(0, -5 * grow), (0.74 + beat * 0.1 + open * 0.1) * grow, lean + 0.1, beat, q, P, Math.max(o.crack, open > 0.6 && pure > 0.5 ? open * 0.7 : 0), 1 - pure * 0.7);
  // the ribs: shut over it like fingers, or swung wide
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const v0 = (-22 + i * 10) * grow, a0 = lerp(0.28 + i * 0.1, -0.7 + i * 0.34, open), L = (21 - i * 1.6) * grow * (1 + open * 0.34), b = X.pt(d * (22 - i * 2) * grow, v0), z = d > 0 ? Math.PI + lean - a0 * 0.3 - open * 2.1 : lean + a0 * 0.3 + open * 2.1, mid: P2 = [b[0] + Math.cos(z) * L * 0.6, b[1] + Math.sin(z) * L * 0.6 - 2 * (1 - open)], t: P2 = [b[0] + Math.cos(z) * L, b[1] + Math.sin(z) * L + 4 * (1 - open)]; g.beam(...b, ...mid, 7.4 * grow, line(q(P.bone))); g.tri(mid[0] - Math.sin(z) * 3.7 * grow, mid[1] + Math.cos(z) * 3.7 * grow, mid[0] + Math.sin(z) * 3.7 * grow, mid[1] - Math.cos(z) * 3.7 * grow, t[0] + Math.cos(z) * 3, t[1] + Math.sin(z) * 3, line(q(P.bone))); g.beam(...b, ...mid, 4.6 * grow, q(P.bone)); g.tri(mid[0] - Math.sin(z) * 2.3 * grow, mid[1] + Math.cos(z) * 2.3 * grow, mid[0] + Math.sin(z) * 2.3 * grow, mid[1] - Math.cos(z) * 2.3 * grow, ...t, q(P.bone)); g.line(b[0], b[1] - 1.6 * grow, mid[0], mid[1] - 1.6 * grow, 0xffffff, 0.9); }
  // the cage, worn: a collar over the shoulders, bars bent up out of it, no two alike
  for (const [u, h, b] of [[-15, 24, -7], [-6, 34, -2], [5, 29, 3], [15, 20, 8]] as const) { const p0 = X.pt(u * grow, -31 * grow), p1 = X.pt((u + b * 0.4) * grow, (-31 - h * 0.6) * grow), p2 = X.pt((u + b) * grow, (-31 - h) * grow); g.beam(...p0, ...p1, 7.4 * grow, line(q(P.steel))); g.beam(...p1, ...p2, 6.4 * grow, line(q(P.steel))); g.beam(...p0, ...p1, 4.6 * grow, q(P.steel)); g.beam(...p1, ...p2, 3.8 * grow, q(P.steel)); g.line(p0[0] - 1, p0[1], p1[0] - 1, p1[1], q(mix(P.steel, 0xffffff, 0.6)), 0.9); }
  if (o.arms > 0.3) { const [fx, fy] = X.pt(0, -44 * grow); g.glow(fx, fy, 20 * grow, P.lit, 0.4 + 0.4 * beat); for (let i = 0; i < 4; i++) { const u = (time * 1.1 + i * 0.25) % 1; g.disc(fx + Math.sin(i * 5 + time * 3) * 5, fy + 8 - u * 22, 2.8 * (1 - u) * grow, i & 1 ? P.core : P.lit, 1 - u); } }
  plate(new Xf(g, ...X.pt(0, -31 * grow), lean), 29 * grow, 6.4 * grow, q, P);
  for (const d of [-1, 1]) { const Y = new Xf(g, ...X.pt(d * 33 * grow, -23 * grow), lean + d * 0.42); plate(Y, 13 * grow, 8 * grow, q, P); }
  piece(X, S([-15, 26, 15, 26, 13, 34, -13, 34]), q(P.steelD), 1.6); X.q(-13 * grow, 27 * grow, 26 * grow, 1.8 * grow, q(P.steel));
  const cut = Math.floor(o.hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-27, -8], [25, -2], [-20, 14], [20, 20], [28, -16]][i], Z = new Xf(g, ...X.pt(u * grow, w * grow), 0.8 + i); Z.poly2([-8, 0, -1, -2.6, 8, -0.6, 1, 2.4], q(P.core)); }
  if (sc) scythe(g, sc[0], sc[1], sc[2], sc[3], sc[4], q, P, T > 0 ? 1 : K * 0.5);
  arm(s > 0 ? 1 : 0);
  if (sc) for (const i of [0, 1]) claw(g, H[i].x, H[i].y, H[i].a, 0.95 * grow, 1, q, P, 0);
  if (pure > 0.4 && o.arms > 0.4) for (let i = 0; i < 5; i++) { const u = (time * 0.6 + i * 0.2) % 1, a = i * 2.3 + Math.floor(time * 0.6 + i * 0.2); g.rect(Math.round(X0 + Math.cos(a) * 30), Math.round(Y0 + 20 - u * 66), 2, 2, i & 1 ? 0xffffff : 0xffd890, 1 - u); }
}

export const kardia: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const sc = e.scene(), t = e.t, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), open = e.opened, fast = 1 + e.phase * 0.25;
  let beat = thump(time * fast);
  if (sc === BIRTH) { if (t < RISES) return; const f = ease.outBack(clamp((t - RISES) / 0.8, 0, 1)); beat = t < OPENS ? 0.1 : Math.exp(-(t - OPENS) * 3); return caged(g, e, x, y, 0, time, t < RISES + 0.12 ? (n) => mix(n, 0xffffff, 0.8) : q, { grow: Math.max(0.05, f), brk: 0, beat, open: false, hurt: 0 }); }
  if (sc === SHIFT && e.phase === 1) {
    const jit = t < STANDS ? Math.sin(time * 62) * 1.6 : 0, f = clamp((t - WEAVE - 0.3) / (STANDS - WEAVE - 0.3), 0, 1);
    if (f < 0.12) { caged(g, e, x + jit, y, 0, time, q, { grow: 1, brk: ease.outCubic(clamp((t - 0.3) / 0.7, 0, 1)), beat: 1, open: false, hurt: 0.9 }); }
    else titan(g, e, x + jit, y, 0, time, t > STANDS && t < STANDS + 0.1 ? (n) => mix(n, 0xffffff, 0.8) : q, { grow: 0.5 + 0.5 * ease.outBack(clamp(f, 0, 1)), pure: 0, beat, open: false, hurt: 0, kneel: 1 - f, arms: clamp(f * 1.3, 0, 1), crack: 0 });
    // threads of it, thrown round and pulled tight
    if (t > WEAVE && t < STANDS) for (let i = 0; i < 9; i++) { const a = i * 0.7 + t * 5, r = 96 * (1 - f) + 14, u = clamp((t - WEAVE) * 2.4 - i * 0.12, 0, 1); if (u > 0) curve(g, [x + Math.cos(a) * r, y - 26 + Math.sin(a) * r * 0.7], [x + Math.cos(a + 1.5 * u) * r * 0.5, y - 26 + Math.sin(a + 1.5 * u) * r * 0.5], 16, 5, 3, 0xe8405a, 7, 1, time, 1.2); }
    return;
  }
  if (sc === SHIFT) { const f = clamp((t - WEAVE) / (STANDS - WEAVE), 0, 1), jit = t < STANDS ? Math.sin(time * 66) * (1 + f * 2) : 0; return titan(g, e, x + jit, y, 0, time, t > STANDS && t < STANDS + 0.12 ? () => 0xffffff : (n) => mix(q(n), 0xffffff, t < STANDS ? f * 0.55 : 0), { grow: 1 + 0.06 * Math.sin(f * Math.PI), pure: t < STANDS ? f * 0.6 : 1, beat: Math.max(beat, f), open: false, hurt: 0.9 * (1 - f), kneel: t < STANDS ? 1 - f * 0.4 : 0, arms: 1, crack: f * 0.8 * (t < STANDS ? 1 : 0) }); }
  if (sc === FALL) {
    if (t > GONE) return;
    let b = 0; for (const T of LASTS) if (t >= T) b = Math.max(b, Math.exp(-(t - T) * 5) * (1 - LASTS.indexOf(T) * 0.16)); const dim = clamp(t / FLAT, 0, 1), away = clamp((t - LIGHT) / (GONE - LIGHT), 0, 1), cr = t > LIGHT - 0.4 ? clamp((t - LIGHT + 0.4) / 0.5, 0, 1) : 0;
    if (away < 0.4) titan(g, e, x, y, 0, time, (n) => mix(mix(q(n), 0x7a88b0, dim * 0.4 * (1 - cr)), 0xffffff, away * 2), { grow: 1 - away * 0.3, pure: 1 - dim * 0.25, beat: b, open: true, hurt: 1, kneel: clamp(t / 0.6, 0, 1), arms: 1 - clamp((t - 0.9) / 3, 0, 1), crack: cr });
    if (away > 0) { const r = 60 * ease.outCubic(away); g.glow(x, y - 30, 160, 0xd8f8ff, 1 - away); g.disc(x, y - 30, r * (1 - away), 0xffffff, 1 - away); }
    return;
  }
  if (!e.phase) caged(g, e, x, y, k, time, q, { grow: 1, brk: 0, beat, open, hurt }); else titan(g, e, x, y, k, time, q, { grow: 1, pure: e.phase > 1 ? 1 : 0, beat, open, hurt, kneel: 0, arms: 1, crack: 0 });
  coat(g, e, x, y - (e.phase ? 28 : 18), e.phase ? 80 : 60, e.phase > 1 ? 0xffb060 : 0xff8a9a, time, open);
  if (open) stars(g, x, y - (e.phase ? 96 : 66), time);
};
