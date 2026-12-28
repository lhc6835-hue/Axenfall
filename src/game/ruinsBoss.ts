// The two great mutants of the fallen city, drawn apart from the lesser ones.
//   누더기 골리앗: a hunched hill of sewn skins. Its chest never closed: ribs stand open over the thing that beats inside.
//     Smaller cubes are sunk in its flesh, and their arms still reach out of its back.
//   모체: a hood of plated flesh on trailing roots. Under it hang the sacs, and in each sac somebody is growing.
// All of it is flat colour with a dark line of its own hue round every part. No faces.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { blow, coat, rigOf, rigs, smear, spentPose, stars, type Pose, type Rig } from './figures';
import { depth } from './ruins';
import { CAR, FLING, GRAB, GRAB_T, HOLD_T, SHEARS, SLAM, SWING, WIDE, armAt, handOut, shearAt } from './strains';
import type { Zone } from './zones';

type P2 = [number, number];
/** what a great one is reaching for just now, and where the cube is (strainsArt.ts notes it down before the bodies are drawn) */
export const act: { t: number; z: Zone | null; px: number; py: number } = { t: -9, z: null, px: 0, py: 0 };
const doing = (e: Enemy, time: number) => (act.z && Math.abs(time - act.t) < 0.05 && e.state === 'strike' ? act.z : null);
export type Tone = (n: number) => number;
const Q = Math.PI / 2, INK = 0x180a24, BONE = 0xf4e6cc;
/** the line round a part: its own colour, gone dark */
export const line = (c: number) => mix(c, INK, 0.6 + (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255)) / 765 * 0.24);
export const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.3) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.4) : n);

/** a flat piece of any shape, with its line round it */
export function piece(X: Xf, p: number[], c: number, w = 1.5) {
  const o: P2[] = [];
  for (let i = 0; i < p.length; i += 2) o.push(X.pt(p[i], p[i + 1]));
  for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; X.g.beam(a[0], a[1], b[0], b[1], w * 2, line(c)); }
  X.g.poly(o.flat(), c);
}
/** a curved, tapering length of anything: flesh, bone, root. Its points come back so that something can sit on them */
export function curve(g: Gfx, a: P2, b: P2, bend: number, w0: number, w1: number, c: number, n = 10, wave = 0, t = 0, dark = 1.6) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, P: P2[] = [];
  for (let i = 0; i <= n; i++) { const u = i / n, q = Math.sin(u * Math.PI) * bend + Math.sin(u * 5 - t * 5) * wave * u; P.push([a[0] + dx * u + nx * q, a[1] + dy * u + ny * q]); }
  const w = (i: number) => lerp(w0, w1, i / n), lo = line(c), hi = mix(c, 0xffffff, 0.3), sh = mix(c, INK, 0.28);
  for (let i = 0; i < n; i++) g.beam(...P[i], ...P[i + 1], w(i) + dark * 2, lo);
  for (let i = 0; i < n; i++) g.beam(...P[i], ...P[i + 1], w(i), sh);
  // lit from above: the lower third stays in shade
  for (let i = 0; i < n; i++) if (w(i) > 2) g.beam(P[i][0], P[i][1] - w(i) * 0.16, P[i + 1][0], P[i + 1][1] - w(i + 1) * 0.16, w(i) * 0.66, c);
  for (let i = 0; i < n; i++) if (w(i) > 3) g.line(P[i][0], P[i][1] - w(i) * 0.36, P[i + 1][0], P[i + 1][1] - w(i + 1) * 0.36, hi, 0.8);
  return P;
}
/** a thin human arm with an elbow too many, and three fingers that open and close */
export function reach(g: Gfx, a: P2, ang: number, L: number, bend: number, grip: number, c: number, q: Tone, w = 4.4) {
  const e1: P2 = [a[0] + Math.cos(ang) * L * 0.42, a[1] + Math.sin(ang) * L * 0.42], a2 = ang + bend, e2: P2 = [e1[0] + Math.cos(a2) * L * 0.36, e1[1] + Math.sin(a2) * L * 0.36], a3 = a2 - bend * 1.5, h: P2 = [e2[0] + Math.cos(a3) * L * 0.26, e2[1] + Math.sin(a3) * L * 0.26];
  const lo = line(q(c)), C = q(c), hi = q(mix(c, 0xffffff, 0.32));
  for (const f of [-1, 0, 1]) { const b = a3 + f * (0.3 + grip * 0.55), k: P2 = [h[0] + Math.cos(b) * 4, h[1] + Math.sin(b) * 4], d = b - f * 0.7 * (1 - grip) + 0.2, t: P2 = [k[0] + Math.cos(d) * 4, k[1] + Math.sin(d) * 4]; g.beam(...h, ...k, 3.8, lo); g.beam(...k, ...t, 3.2, lo); g.beam(...h, ...k, 1.8, C); g.beam(...k, ...t, 1.3, hi); }
  for (const [u, v, z] of [[a, e1, w], [e1, e2, w * 0.82], [e2, h, w * 0.7]] as const) g.beam(...u, ...v, z + 2.8, lo);
  for (const [u, v, z] of [[a, e1, w], [e1, e2, w * 0.82], [e2, h, w * 0.7]] as const) { g.beam(...u, ...v, z, C); g.line(u[0], u[1] - z * 0.3, v[0], v[1] - z * 0.3, hi, 0.8); }
}
/** one of those it has taken: a plain cube, sunk askew */
export function taken(g: Gfx, x: number, y: number, a: number, s: number, c: number, q: Tone) {
  const X = new Xf(g, x, y, a);
  X.q(-s - 1.5, -s - 1.5, s * 2 + 3, s * 2 + 3, line(q(c))); X.q(-s, -s, s * 2, s * 2, q(c)); X.q(-s, -s, s * 2, 1.6, q(mix(c, 0xffffff, 0.5))); X.q(s * 0.4, -s + 1.6, s * 0.6, s * 2 - 1.6, q(mix(c, INK, 0.26)));
}
/** which side a limb hangs on, eased so that it never jumps across */
const sides = new WeakMap<Enemy, { s: number; t: number }>();
export function sideOf(e: Enemy, s: number, time: number) {
  let o = sides.get(e);
  if (!o || time < o.t || time - o.t > 0.5) sides.set(e, (o = { s, t: time }));
  o.s += (s - o.s) * Math.min(1, (time - o.t) * 7); o.t = time;
  return o.s;
}

// ---------------- the giant ----------------
const ARM = 0xd8505a, RAW = 0x8a1f3c, HOLE = 0x2c0a22;
/** the great fist, wrist at 0, knuckles along +x: too much flesh over too little bone */
function maul(g: Gfx, x: number, y: number, a: number, s: number, c: number, hot: number, q: Tone, time: number) {
  const X = new Xf(g, x, y, a, s);
  // a bent bar through the wrist
  X.g.beam(...X.pt(-5, -19), ...X.pt(1, 18), 5, line(q(0x8a94ac))); X.g.beam(...X.pt(-5, -19), ...X.pt(1, 18), 2.4, q(0xa4aec4));
  piece(X, [-15, -8, 1, -14, 20, -14, 27, -7, 28, 7, 20, 15, 1, 14, -14, 8], q(c));
  X.poly2([1, -14, 20, -14, 26, -7, 2, -7], q(mix(c, 0xffffff, 0.24)));
  X.poly2([-13, 7, 0, 7, 24, 9, 20, 15, 1, 14], q(mix(c, INK, 0.28)));
  // three long tears across the back of it, raw underneath
  for (const [u, w, L] of [[-2, -8, 15], [2, -1.5, 19], [-3, 5, 14]] as const) { X.poly2([u, w, u + L * 0.5, w - 1.6, u + L, w + 1.4, u + L * 0.45, w + 2.4], q(mix(RAW, INK, 0.45))); X.g.line(...X.pt(u + 2, w + 0.4), ...X.pt(u + L - 3, w + 0.6), q(mix(RAW, 0xff8a60, 0.3 + hot * 0.6)), 1); }
  // four claws of bone, one of them broken
  for (let i = 0; i < 4; i++) { const v = -10.5 + i * 6.6, L = i === 2 ? 5 : 11 - Math.abs(i - 1) * 1.6; piece(X, [22, v - 2.6, 27 + L * 0.5, v - 2, 27 + L, v + (i - 1) * 0.8, 27 + L * 0.4, v + 2.4, 22, v + 2.6], q(BONE), 1.2); X.q(23, v - 2, 4 + L * 0.4, 1.2, q(0xffffff)); }
  void time;
}
/** the other hand is scrap: a girder wired to the stump, and three hooks */
function hook(g: Gfx, a: P2, b: P2, ang: number, k: number, q: Tone) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, X = new Xf(g, a[0], a[1], Math.atan2(dy, dx));
  X.q(-1, -4.6, L + 2, 9.2, line(q(0x6c7690))); X.q(0, -3.2, L, 6.4, q(0x6c7690)); X.q(0, -3.2, L, 1.8, q(0xa8b2c8));
  for (let i = 1; i * 6 < L; i++) X.g.beam(...X.pt(i * 6 - 3, -2.4), ...X.pt(i * 6 + 1.5, 2.8), 1.4, q(0x3c4460));
  X.q(0, -5, 4, 10, line(q(ARM))); X.q(0.6, -4, 2.6, 8, q(ARM));
  for (const f of [-1, 0, 1]) { const c = ang + f * (0.62 + k * 0.3), t: P2 = [b[0] + Math.cos(c) * 15, b[1] + Math.sin(c) * 15]; curve(g, b, t, f * -4 - 2, 4.6, 1.2, q(0xb8c2d4), 6, 0, 0, 1.3); }
  g.disc(b[0], b[1], 5.4, line(q(0x6c7690))); g.disc(b[0], b[1], 3.9, q(0x7c86a0));
}
const dragged = (F: number, w: number): Pose => { const s = Math.cos(F) >= 0 ? 1 : -1; return { a: Q + s * 0.1 + Math.sin(w) * 0.1, ha: Q - s * (0.86 + Math.sin(w) * 0.1), hr: 47, oa: Q + s * (0.95 + Math.sin(w) * 0.2), or: 38, lean: s * 0.06 }; };

export const goliath: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), F = e.face, R = 46, open = e.opened, rig = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4, hot = e.phase ? 1 : 0;
  let p: Pose = dragged(F, rig?.walk ?? 0), gape = 0.18 + pulse(time, 2.2) * 0.1;
  if (open) { p = { ...spentPose(F, R, time), a: Q, ha: Q - s * 1, oa: Q + s * 0.9, or: 38 }; gape = 1; }
  else if (e.scene()) { p = { a: -Q + s * 0.5, ha: -Q + s * 0.9, hr: R, oa: -Q - s * 0.9, or: 40, low: -0.05 }; gape = 0.9; }
  else if (k > 0) { p = blow(F, 1, k, 0, R); gape = 0.18 * (1 - k); }
  const A = doing(e, time), T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0;
  if (live && !A) p = { a: Q - s * 0.2, ha: Q - s * 0.86, hr: R + 2, oa: Q + s * 1.05, or: 38, low: 0.04 };
  else if (live && A) {
    const hit = T >= 0 && T < 0.25, lean = Math.cos(A.a);
    p = { a: Q - s * 0.2, ha: Q - s * 0.86, hr: R, oa: Q + s * 1.05, or: 38, low: hit ? 0.16 : -0.1 * K, lean: hit ? lean * 0.2 : -lean * 0.16 * K };
    // both hands over its head
    if (A.k === CAR) p = T < 0 ? { ...p, a: -Q, ha: -Q + 0.5, hr: 50, oa: -Q - 0.5, or: 48 } : { ...p, a: A.a, ha: A.a, hr: 58, oa: A.a - s * 0.5, or: 52, sharp: T < 0.1 };
    gape = A.k === GRAB ? 0.7 : 0.12 + (hit ? 0.5 : 0);
  }
  const m = rigOf(e, x, y, time, p), q = toned(look, wink), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), hop = Math.abs(Math.sin(m.walk)) * 2 * v, breath = Math.sin(time * 2.2) * 0.015, side = sideOf(e, s, time);
  const sx = 1 + m.sq * 0.8 + breath, sy = 1 - m.sq - breath, Y = y - 4 - hop + m.sq * 20, X = new Xf(g, x, Y, m.tilt * 0.55), at = (u: number, w: number) => X.pt(u * sx, w * sy), pl = (p: number[]) => p.map((n, i) => (i & 1 ? n * sy : n * sx));
  const arm = hot ? mix(ARM, 0xff7a3a, 0.35) : ARM, core = hot ? 0xffb03a : 0xff5a6a, beat = Math.max(0, Math.sin(time * (live || k > 0 ? 7 : 4))) ** 3;

  // what still reaches out of its back
  const want = k > 0 || live ? 1 : 0;
  [[-15, -27, -2.35, 34, 0.7, 0x8aa4a8], [1, -31, -1.75, 31, -0.8, 0xa488b8], [15, -28, -0.95, 35, -0.65, 0xb89c74], [25, -20, -0.3, 27, 0.8, 0x7c94b8]].forEach(([u, w, a, L, b, c], i) => {
    const sway = Math.sin(time * 1.7 + i * 1.9) * 0.2 + (open ? Math.sin(time * 13 + i) * 0.06 : 0), droop = open ? (a < -Q ? -1 : 1) * 0.55 : 0;
    reach(g, at(u, w), a + sway + droop + m.tilt, L * (1 + want * 0.14), b + Math.sin(time * 2.3 + i * 2.4) * 0.35, 0.35 + want * 0.5 + Math.sin(time * 3.1 + i * 2) * 0.25, c, q);
  });
  // spine: it has come out through the skin along the hump, bent over to one side
  for (const [u, w, a, L, b] of [[-25, -21, -2.62, 17, -4], [-7, -31, -2.0, 21, -5], [9, -30, -1.3, 17, 4]] as const) { const o = at(u, w), t = a + m.tilt * 0.6; curve(g, o, [o[0] + Math.cos(t) * L, o[1] + Math.sin(t) * L], b, 7.5, 1.4, q(BONE), 7); }

  // legs: one its own, one a stump of raw flesh, one a pipe
  const step = (i: number) => { const a = m.walk * 1.5 + i * 2.1; return [Math.sin(a) * 5 * v, Math.max(0, Math.cos(a)) * 4 * v]; };
  { const [d, u] = step(0), L = at(-15, 14); const Z = new Xf(g, L[0] + d, Y + 28 - u, 0); Z.q(-8.5, -13, 17, 17.5, line(q(0x4a5a78))); Z.q(-7, -12, 14, 11, q(0x4a5a78)); Z.q(-7, -12, 4, 11, q(0x6a7c9c)); Z.q(-8, -1, 16, 4, q(0x2c3450)); Z.q(-8, -1, 16, 1.3, q(0x505c80)); }
  { const [d, u] = step(1), L = at(3, 14); const Z = new Xf(g, L[0] + d, Y + 29 - u, 0); piece(Z, [-7, -14, 7, -14, 9, 1, 4, 4, -5, 4, -10, 1], q(mix(arm, INK, 0.25))); for (const [f, d] of [[-8, -3], [7, 3]] as const) curve(g, Z.pt(f, 1), Z.pt(f + d, 7), 0, 4, 1.2, q(BONE), 3, 0, 0, 1.2); }
  { const [d, u] = step(2), L = at(17, 12); const Z = new Xf(g, L[0] + d, Y + 27 - u, 0); Z.q(-4.5, -14, 9, 15, line(q(0x6c7690))); Z.q(-3, -13, 6, 13, q(0x7c86a0)); Z.q(-3, -13, 1.8, 13, q(0xb0bace)); piece(Z, [-7, 0, 7, 0, 9, 4, -8, 4], q(0x5a6480), 1.2); }

  const root = (d: number): P2 => at(d * 25, -14);
  let hx = x + Math.cos(m.ha) * m.hr, hy = Y + Math.sin(m.ha) * m.hr * 0.86, fa = m.a, bend = side * -9, thick = 1, size = 1;
  const ox = x + Math.cos(m.oa) * m.or, oy = Y + 2 + Math.sin(m.oa) * m.or * 0.8;
  if (live && A?.k === SLAM) {
    // up over its head, hanging there, then down; it stays in the hole a moment
    const big = A.v > 45, up = ease.outCubic(clamp(K / 0.5, 0, 1)), top: P2 = [lerp(x, A.x, 0.5), Math.min(y, A.y) - (big ? 72 : 54)], shake = K > 0.6 && T < 0 ? Math.sin(time * 60) * 1.5 : 0, down = clamp((T + 0.09) / 0.09, 0, 1), back = ease.inOutSine(clamp((T - A.d) / 0.3, 0, 1)), f = down * down;
    const rest: P2 = [hx, hy], hang: P2 = [lerp(rest[0], top[0], up) + shake, lerp(rest[1], top[1], up)], land: P2 = [lerp(hang[0], A.x, f), lerp(hang[1], A.y - 9, f)];
    hx = lerp(land[0], rest[0], back); hy = lerp(land[1], rest[1], back); fa = back > 0.5 ? m.a : lerp(-Q + s * 0.6, Q - s * 0.25, f); bend = side * -lerp(24 * up, 12, f); thick = big ? 1.25 : 1.08; size = big ? 1.55 : 1.2;
    if (f > 0.1 && T < 0.06) for (const o of [-9, 0, 9]) g.beam(hang[0] + o, hang[1], hx + o, hy, 2.6, 0xffe0d0, 0.55);
  } else if (live && A?.k === SWING) {
    // along the ground, knuckles first
    const a = T < 0 ? A.a - Math.sign(A.n) * 0.3 * ease.outCubic(K) : armAt(A), out = T < 0 ? lerp(0.45, 0.72, K) : lerp(0.72, 1, clamp(T / 0.1, 0, 1)) * (1 - 0.6 * clamp((T - A.d) / 0.28, 0, 1)), L = (A.v - 22) * out;
    hx = x + Math.cos(a) * L; hy = y + 4 + Math.sin(a) * L - (T < 0 ? 16 * K : 0); fa = a; bend = Math.sign(A.n) * (T < 0 ? 10 : 24 * clamp(1 - (T - A.d) / 0.2, 0, 1)); thick = 1.15; size = 1.3;
  } else if (live && A?.k === CAR && T < 0) { hx = A.x + 15; hy = A.y - 52 * ease.outBack(clamp(K * 1.7, 0, 1)) + 10; fa = -Q; size = 0.9; }
  const far = hy < Y - 12;
  const great = () => {
    if (!A) smear(g, m, 14, 50, hot ? 0xffc890 : 0xffb0a8, time);
    const r = root(side), P = curve(g, r, [hx, hy], bend, 19 * thick, 14 * thick, q(arm), 9);
    // cords of muscle down the length of it, and a wound that never closed
    for (const d of [-0.22, 0.24]) for (let i = 1; i < 8; i++) { const w = lerp(19, 14, i / 9) * d, nx = P[i + 1][1] - P[i][1], ny = P[i][0] - P[i + 1][0], n = Math.hypot(nx, ny) || 1; g.line(P[i][0] + (nx / n) * w, P[i][1] + (ny / n) * w, P[i + 1][0] + (nx / n) * w, P[i + 1][1] + (ny / n) * w, q(mix(arm, INK, 0.36)), 0.9); }
    maul(g, hx, hy, fa, Math.cos(fa) >= 0 ? size : -size, arm, hot, q, time);
    // the shoulder it grows from
    const Z = new Xf(g, r[0], r[1], m.tilt * 0.5, side >= 0 ? 1 : -1), f = side >= 0 ? 1 : -1;
    piece(Z, [-12 * f, 3, -10 * f, -9, 0, -14, 10 * f, -10, 14 * f, 1, 8 * f, 11, -5 * f, 12], q(arm));
    Z.poly2([-9 * f, -8, 0, -12.6, 9 * f, -9, 3 * f, -5, -7 * f, -3], q(mix(arm, 0xffffff, 0.26)));
    Z.poly2([-9 * f, 5, 12 * f, 3, 8 * f, 10, -4 * f, 11], q(mix(arm, INK, 0.28)));
    for (const [u, w, a] of [[8, -8, -0.75], [12, 0, -0.1]] as const) { const o = Z.pt(u * f, w * f), t = f > 0 ? a : Math.PI - a; curve(g, o, [o[0] + Math.cos(t) * 11, o[1] + Math.sin(t) * 11], 1.5 * f, 5, 1.2, q(BONE), 5, 0, 0, 1.3); }
  };
  const lesser = () => { const r = root(-side); hook(g, r, [ox, oy], Math.atan2(oy - r[1], ox - r[0]) + (open ? 0.2 : 0), k, q); };
  if (far) great();

  // the body: one hunched outline, and inside it the skins it was made from
  const hull = pl([-36, -8, -30, -23, -14, -32, 8, -33, 26, -25, 36, -9, 31, 8, 18, 21, -14, 22, -29, 9]);
  piece(X, hull, q(0x5a5468), 2);
  const skins: [number[], number][] = [
    [[-36, -8, -30, -23, -14, -32, -6, -32.4, -9, -6, -34, -3], 0x86a0a4], [[-6, -32.4, 8, -33, 26, -25, 30, -18, 14, -10, -9, -6], 0xb4707a], [[30, -18, 36, -9, 31, 8, 22, 4, 14, -10], 0xb49a72],
    [[-34, -3, -9, -6, -6, 8, -10, 22, -14, 22, -29, 9], 0x7c6a9c], [[-9, -6, 14, -10, 22, 4, 31, 8, 18, 21, -10, 22, -6, 8], 0x6480a8],
  ];
  for (const [p, c] of skins) X.poly2(pl(p), q(c));
  // light on the hump, shade under the belly, grime between
  X.poly2(pl([-30, -23, -14, -32, 8, -33, 26, -25, 24, -22, 8, -29, -13, -28, -28, -20]), q(0xffffff), 0.28);
  X.poly2(pl([-29, 9, -26, 6, -12, 16, 17, 15, 29, 4, 31, 8, 18, 21, -14, 22]), q(INK), 0.3);
  for (const [u, w, a, b] of [[-27, -14, 6, 2], [-22, -10, 3, 3], [20, -20, 5, 2], [24, -4, 3, 5], [-20, 8, 5, 2], [14, 14, 6, 2]] as const) X.q(u * sx, w * sy, a, b, q(INK), 0.26);
  // rot spreads from the shoulder in veins, and they pulse with the thing inside
  const veins: number[][] = [[25, -14, 18, -18, 11, -25, 1, -28], [18, -18, 15, -8], [25, -14, 30, -4, 25, 6, 27, 9], [-25, -14, -18, -17, -13, -26], [-18, -17, -16, -7, -22, 2, -19, 11]];
  veins.forEach((V, j) => { for (let i = 0; i + 3 < V.length; i += 2) { const a = at(V[i], V[i + 1]), b = at(V[i + 2], V[i + 3]); g.beam(...a, ...b, 2.6 - i * 0.2, q(mix(RAW, INK, 0.2))); g.line(...a, ...b, q(mix(arm, core, clamp(Math.sin(time * 5 - i * 0.9 - j) * 0.5 + 0.5, 0, 1) * 0.8)), 1); } });
  // seams, sewn with wire
  for (const S of [[-6, -32, -9, -6], [-9, -6, -34, -3], [-9, -6, 30, -18], [22, 4, 14, -10], [-9, -6, -6, 8], [-6, 8, -10, 22]]) {
    const L = Math.hypot(S[2] - S[0], S[3] - S[1]), dx = (S[2] - S[0]) / L, dy = (S[3] - S[1]) / L;
    g.beam(...at(S[0], S[1]), ...at(S[2], S[3]), 2.2, q(0x34182e));
    for (let i = 4; i < L - 2; i += 6) { const u = S[0] + dx * i, w = S[1] + dy * i, z = 2.8; g.beam(...at(u - dy * z - dx, w + dx * z - dy), ...at(u + dy * z + dx, w - dx * z + dy), 1.3, q(0xd8ccb8)); }
  }

  // the open chest
  piece(X, pl([-7, -17, 2, -23, 12, -21, 19, -11, 19, 4, 12, 14, 1, 14, -7, 5]), q(RAW), 1.6);
  X.poly2(pl([-4.6, -15, 2.6, -20, 11, -18, 16, -10, 16, 3, 10.6, 11, 2, 11, -4.6, 4]), q(HOLE));
  const H = at(6, -3), z = 1 + beat * 0.16 + hot * 0.12;
  g.glow(H[0], H[1], 26 + beat * 8, core, 0.42 + beat * 0.3 + gape * 0.2);
  { // what beats in there: a knot of muscle hung on three cords
    const C = new Xf(g, H[0], H[1], m.tilt * 0.5 + 0.12), sc = (p: number[]) => p.map((n) => n * z);
    for (const [u, w] of [[-8, -11], [3, -14], [9, -9]] as const) g.beam(...C.pt(u * 0.5, w * 0.35), ...C.pt(u, w), 2.4, q(mix(core, INK, 0.45)));
    piece(C, sc([-6, -4, -1, -7, 5, -6, 7, -1, 3, 7, -1, 9, -6, 3]), q(mix(core, INK, 0.12)), 1.2);
    C.poly2(sc([-6, -4, -1, -7, 1, -1, -5, 2]), q(mix(core, 0xffffff, 0.34 + beat * 0.3))); C.poly2(sc([1, -1, 7, -1, 3, 7, -1, 9]), q(mix(core, INK, 0.34)));
  }
  // ribs: shut like a cage as it gathers itself, flung wide when it is spent. They snap off one by one
  const lost = Math.floor(hurt * 5);
  for (let i = 0; i < 4; i++) for (const d of [-1, 1]) {
    const w = -14 + i * 7.4, nth = i * 2 + (d > 0 ? 1 : 0), cut = [3, 6, 0, 5, 2].indexOf(nth), broken = cut >= 0 && cut < lost, a = at(d < 0 ? -7 : 19, w), tipU = d < 0 ? lerp(4.6, -17, gape) : lerp(7.4, 29, gape), tipV = w + lerp(3.4, -7, gape);
    const b = at(broken ? lerp(d < 0 ? -7 : 19, tipU, 0.42) : tipU, broken ? lerp(w, tipV, 0.42) : tipV);
    curve(g, a, b, d * (broken ? 1.6 : 3.4), 4, broken ? 3 : 1.6, q(BONE), 6, 0, 0, 1.3);
  }

  // those it has taken: one at the neck, one at the hip, still moving
  { const a = at(-20, -27), w = Math.sin(time * 5.2) * 0.06; reach(g, [a[0] - 4, a[1] + 3], 2.5 + Math.sin(time * 2.1) * 0.25, 19, -0.9, 0.3, 0x9cc0d8, q, 3); taken(g, a[0], a[1], -0.5 + m.tilt + w, 7, 0x9cc0d8, q); const Z = new Xf(g, a[0], a[1], -0.32 + m.tilt); piece(Z, [-10, 9, -9, 3, -3, 5, 2, 1, 7, 4, 11, 2, 10, 10], q(0x86a0a4), 1); }
  { const a = at(23, 13), w = Math.sin(time * 4.4 + 2) * 0.07; reach(g, a, 0.7 + Math.sin(time * 1.9) * 0.3, 18, 0.8, 0.5, 0xd8b078, q, 3); taken(g, a[0], a[1], 0.55 + m.tilt + w, 6, 0xd8b078, q); const Z = new Xf(g, a[0], a[1], 0.4 + m.tilt); piece(Z, [-9, -8, 8, -8, 8, -2, 3, 0, -2, -3, -6, 1, -9, -1], q(0x6480a8), 1); }

  lesser();
  if (!far) great();
  if (live && A?.k === GRAB) {
    const held = (A.mem?.[0] ?? 0) > 0, o = at(6, -24), C = Math.cos(A.a), S = Math.sin(A.a), L = A.v * handOut(A), cock = ease.outBack(clamp(K * 1.5, 0, 1));
    const h: P2 = held ? [act.px, act.py - 3] : T < 0 ? [o[0] - C * 26 * cock + Math.sin(time * 50) * K, o[1] - 30 * cock] : [x + C * Math.max(18, L), y + S * Math.max(18, L)], w = held ? 1 : T < 0 ? 0 : clamp(T / GRAB_T, 0, 1), c = 0x9a5ac8;
    curve(g, o, h, held ? 20 : T < 0 ? -14 * cock : 6, 13, 10, q(c), 11, T < 0 ? 3 : 1, time * 2, 1.8);
    const a = T < 0 ? A.a : held ? Math.atan2(h[1] - o[1], h[0] - o[0]) : A.a;
    // five long fingers: wide open, then shut
    for (let i = -2; i <= 2; i++) { const b = a + i * lerp(0.62, 0.42, w), k1: P2 = [h[0] + Math.cos(b) * 12, h[1] + Math.sin(b) * 12], d = b - i * lerp(-0.05, 0.75, w), k2: P2 = [k1[0] + Math.cos(d) * 12, k1[1] + Math.sin(d) * 12]; curve(g, h, k1, 0, 6.4, 5, q(c), 3, 0, 0, 1.4); curve(g, k1, k2, 0, 4.6, 1.4, q(BONE), 4, 0, 0, 1.4); }
    piece(new Xf(g, h[0], h[1], a), [-8, -6, 3, -9, 8, -4, 8, 4, 3, 9, -8, 6], q(c)); g.glow(h[0], h[1], 26, 0xc080ff, 0.4);
    void HOLD_T;
  }
  coat(g, e, x, y - 4, 68, hot ? 0xffa050 : 0xe86a6a, time, open);
  if (open) stars(g, x, y - 66, time);
};

// ---------------- the mother ----------------
/** where the sacs hang: across, down, size, how it leans, which growing thing is inside */
const SACS: [number, number, number, number, number][] = [[-29, 13, 8.5, 0.3, 0], [29, 12, 9, -0.25, 1], [-16, 19, 11, 0.14, 2], [17, 20, 11.5, -0.12, 0], [0, 24, 13.5, 0, 1]];
function sac(g: Gfx, x: number, y: number, r: number, a: number, kind: number, c: number, q: Tone, time: number, hotK: number, seed: number) {
  const X = new Xf(g, x, y, a), b = 1 + Math.sin(time * 3 + seed * 1.7) * 0.03, R = r * b;
  g.glow(x, y, r * 2, c, 0.24 + hotK * 0.3);
  piece(X, [-R * 0.3, -R * 1.22, R * 0.3, -R * 1.22, R * 0.76, -R * 0.62, R * 0.98, R * 0.16, R * 0.8, R * 0.76, R * 0.3, R * 1.06, -R * 0.3, R * 1.06, -R * 0.8, R * 0.76, -R * 0.98, R * 0.16, -R * 0.76, -R * 0.62], q(mix(c, INK, 0.2)));
  X.poly2([R * 0.98, R * 0.16, R * 0.8, R * 0.76, R * 0.3, R * 1.06, -R * 0.3, R * 1.06, -R * 0.8, R * 0.76, 0, R * 0.8, R * 0.6, R * 0.5], q(mix(c, INK, 0.38)));
  X.poly2([-R * 0.3, -R * 1.22, R * 0.1, -R * 1.22, -R * 0.44, -R * 0.4, -R * 0.74, R * 0.3, -R * 0.98, R * 0.16, -R * 0.76, -R * 0.62], q(mix(c, 0xffffff, 0.3)));
  // somebody, curled up: a cube with the wrong number of limbs. It kicks
  const D = q(mix(c, INK, 0.84)), kick = Math.max(0, Math.sin(time * 2.3 + seed * 2.1)) ** 6, Z = new Xf(g, ...X.pt(R * 0.06, R * 0.02), a + 0.3 + Math.sin(time * 1.1 + seed) * 0.16 + kick * 0.2), u = Math.max(2.4, r * 0.32), th = r > 10 ? 2 : 1.5;
  Z.q(-u, -u, u * 2, u * 2, D); Z.q(-u, -u, u * 2, 1, q(mix(c, INK, 0.5)));
  const L = kind === 1 ? [[1, -0.7], [1, 0.4], [-1, 0.6]] : kind === 2 ? [[1, -0.1], [-1, -0.6], [-1, 0.6]] : [[1, 0.1], [-1, 0.5]];
  for (const [d, w] of L) { const p0 = Z.pt(d * u, w * u), p1 = Z.pt(d * (u + r * 0.24 + kick * 2), w * u - r * 0.08), p2 = Z.pt(d * (u + r * 0.2), w * u + r * (0.3 + kick * 0.12)); g.beam(...p0, ...p1, th, D); g.beam(...p1, ...p2, th, D); }
  for (const d of [-0.5, 0.5]) g.beam(...Z.pt(d * u, u), ...Z.pt(d * u * 1.7, u + r * 0.34 + kick * d * 2), th, D);
}
/** an empty one: a rag of skin, still dripping */
function husked(g: Gfx, x: number, y: number, r: number, a: number, q: Tone, time: number, seed: number) {
  const X = new Xf(g, x, y, a + Math.sin(time * 1.6 + seed) * 0.08), c = 0x6a5468;
  piece(X, [-r * 0.32, -r * 1.18, r * 0.32, -r * 1.18, r * 0.6, -r * 0.1, r * 0.3, r * 0.5, r * 0.12, -r * 0.1, -r * 0.1, r * 0.72, -r * 0.3, 0, -r * 0.6, r * 0.3, -r * 0.55, -r * 0.4], q(c), 1.2);
  X.poly2([-r * 0.32, -r * 1.18, 0, -r * 1.18, -r * 0.16, -r * 0.2, -r * 0.5, -r * 0.2], q(mix(c, 0xffffff, 0.24)));
  const d = (time * 0.9 + seed * 0.37) % 1; g.rect(Math.round(x - 1), Math.round(y + r * 0.6 + d * d * 16), 2, 3, q(0xa8d84a), 1 - d);
}
/** broken paving, pushed up from below and still sliding off */
function heave(g: Gfx, x: number, y: number, time: number, wide = 1) {
  g.ellipse(x, y + 4, 36 * wide, 17, 0x0a0614, 0.5, true);
  for (let i = 0; i < 9 * wide; i++) {
    const a = i * 2.4 + Math.floor(time * 7 + i * 0.37) * 0.9, d = 8 + ((i * 11) % 22), u = x + Math.cos(a) * d * wide, v = y + Math.sin(a) * d * 0.45, h = (12 - d * 0.28) * (0.8 + 0.3 * Math.sin(time * 22 + i)), X = new Xf(g, u, v - h, a * 0.3 + Math.sin(time * 14 + i) * 0.2), z = 6 + (i % 3) * 2;
    piece(X, [-z, -z * 0.5, z * 0.6, -z * 0.7, z, z * 0.3, -z * 0.4, z * 0.6], i & 1 ? 0x6a667e : 0x565270, 1.2); X.poly2([-z, -z * 0.5, z * 0.6, -z * 0.7, z * 0.4, -z * 0.3, -z * 0.6, -z * 0.1], 0x9a96ae);
  }
}
export const matron: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), A = live ? doing(e, time) : null, cutting = A?.k === SHEARS ? A : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, thr = !!cutting && T >= 0, sunk = depth(e);
  const m: Rig = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.12 : k * 0.12 }), up = open ? 0 : k > 0 ? ease.outCubic(k) : cutting ? K : live ? 0.45 + Math.sin(time * 3) * 0.1 : 0, bob = Math.sin(time * 1.8) * 2, Y = y - 6 + bob + m.sq * 16 + (open ? 5 : 0), tilt = m.tilt * 0.6 + Math.sin(time * 0.9) * 0.03;
  // under the road: only the ground that heaves above her is seen
  if (sunk >= 1) return heave(g, x, y + 8, time);
  const kept = sunk > 0 ? g.keep(x - 110, y + 42, 220, 130) : null;
  if (sunk > 0) y += sunk * 116;
  const FL = hot ? 0xa82a48 : 0x8a3a74, SAC = hot ? 0xff8a3a : 0xa6d83c, ROOT = hot ? 0xc8445a : 0xb8548c, split = open ? 1 : up * 0.05 + pulse(time, 1.8) * 0.03;
  const X = new Xf(g, x, Y, tilt);
  g.glow(x, Y + 12, 70, SAC, 0.2 + up * 0.22);

  // roots: they feel their way over the ground, and lift as she draws herself up
  for (let i = 0; i < 8; i++) {
    const u = -28 + i * 8, d = (i - 3.5) / 3.5, a = X.pt(u, 6), lift = up * (8 + Math.abs(d) * 16), creep = Math.sin(time * 1.5 + i * 2.2) * 4;
    const b: P2 = [x + d * (56 - up * 4) + creep - m.vx * 0.1, y + 46 - Math.abs(d) * 17 + Math.cos(time * 1.5 + i * 2.2) * 2 - lift - m.vy * 0.06];
    const P = curve(g, a, b, d * -11 + Math.sin(time * 1.2 + i) * 4, 7, 1.4, q(i % 3 === 1 ? mix(ROOT, INK, 0.24) : ROOT), 11, 2.4, time + i);
    // the tip curls over
    const [ex, ey] = P[11], c = d >= 0 ? 1 : -1; g.beam(ex, ey, ex + c * 4, ey - 3 - up * 3, 2.6, line(q(ROOT))); g.beam(ex, ey, ex + c * 4, ey - 3 - up * 3, 1.2, q(mix(ROOT, 0xffffff, 0.3)));
  }
  // what she was: a plain cube, tied up in cords under it all. Seen only when the hood falls open
  if (split > 0.5) {
    const [cx, cy] = X.pt(0, -10); g.glow(cx, cy, 34, 0xff9ac0, 0.3);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; g.beam(cx, cy, cx + Math.cos(a) * 21, cy + Math.sin(a) * 17, 3.4, line(q(ROOT))); g.beam(cx, cy, cx + Math.cos(a) * 21, cy + Math.sin(a) * 17, 1.7, q(mix(ROOT, 0xffffff, 0.2))); }
    taken(g, cx, cy, tilt + Math.sin(time * 9) * 0.05, 9, 0xffd0de, q);
    g.beam(...X.pt(-10, -14), ...X.pt(10, -5), 2.4, q(ROOT)); g.beam(...X.pt(9, -17), ...X.pt(-8, -2), 2, q(mix(ROOT, INK, 0.3)));
  }
  // the brood. They empty one by one as she is worn down
  const gone = Math.floor(hurt * 5.2), order = [0, 1, 3, 2, 4];
  SACS.forEach(([u, w, r, a, kind], i) => {
    const sway = Math.sin(time * 1.7 + i * 1.4) * 0.07 - m.tilt * 0.5, root = X.pt(u * 0.86, -2), P: P2 = [root[0] + Math.sin(-(a + sway)) * -w * 0.2 + (u * 0.14), root[1] + w + 3 + Math.sin(time * 2.1 + i) * 1], grown = r * (1 + up * 0.1);
    curve(g, root, [P[0], P[1] - grown], 0, 5, 3, q(mix(ROOT, INK, 0.2)), 4);
    if (order.indexOf(i) < gone) husked(g, P[0], P[1], r, a + sway, q, time, i); else sac(g, P[0], P[1], grown, a + sway, kind, SAC, q, time * (1 + up), up, i);
  });

  // antlers of bone out of the crown, no two alike
  const horn = (u: number, w: number, a: number, L: number, bend: number, W: number, forks: [number, number, number][]) => { const o = X.pt(u, w), A = a + tilt - Math.sign(u) * -split * 0.24, P = curve(g, o, [o[0] + Math.cos(A) * L, o[1] + Math.sin(A) * L], bend, W, 1.4, q(BONE), 9); for (const [i, b, l] of forks) curve(g, P[i], [P[i][0] + Math.cos(A + b) * l, P[i][1] + Math.sin(A + b) * l], bend * 0.2, W * 0.55, 1.1, q(BONE), 5, 0, 0, 1.3); };
  horn(-13, -30, -2.05, 31, -7, 6.4, [[4, -0.95, 12], [6, 0.8, 9]]); horn(12, -31, -0.95, 24, 6, 5.6, [[4, 0.9, 11]]); horn(1, -34, -1.62, 13, 2, 4.6, []);

  // the hood: two halves of plated flesh. They part when she is spent
  for (const d of [-1, 1]) {
    const o = X.pt(0, -33), Z = new Xf(g, o[0] + d * split * 9, o[1] + split * 2, tilt + d * -split * 0.42), M = (p: number[]) => p.map((n, i) => (i & 1 ? n + 33 : n * d));
    // slime under the rim
    for (let i = 0; i < 5; i++) { const b = Z.pt(d * (6 + i * 8.4), 40 - i * 2.6), L = 4 + ((i * 7 + (d > 0 ? 3 : 0)) % 5) * 2 + Math.sin(time * 2 + i) * 1.6; g.beam(b[0], b[1], b[0] + Math.sin(time * 1.3 + i) * 1, b[1] + L, 1.8, q(mix(SAC, INK, 0.3)), 0.85); g.rect(Math.round(b[0] - 1), Math.round(b[1] + L), 2, 2, q(mix(SAC, 0xffffff, 0.3))); }
    const plates: [number[], number, number[]][] = [
      [[27, -28, 40, -17, 49, 2, 43, 8, 32, 4], 0, [27, -28, 40, -17, 45, -7, 40, -9, 30, -21]],
      [[13, -36, 27, -28, 35, 6, 26, 12, 14, 8], 1, [13, -36, 27, -28, 30, -17, 24, -23, 14, -29]],
      [[0, -37, 13, -36, 17, 9, 8, 14, 0, 10], 2, [0, -37, 13, -36, 14, -28, 7, -31, 0, -31]],
    ];
    for (const [p, i, lit] of plates) { const c = mix(FL, i === 1 ? 0xffffff : INK, i === 1 ? 0.08 : 0.06 + i * 0.05); piece(Z, M(p), q(c)); Z.poly2(M(lit), q(mix(c, 0xffffff, 0.3))); }
    // veins run from the crown to the rim, and light runs down them
    for (const V of [[4, -30, 6, -18, 3, -8, 7, 4], [6, -18, 11, -9, 10, 2], [18, -26, 21, -13, 19, -3, 24, 6], [21, -13, 27, -6, 28, 3], [31, -20, 36, -9, 40, 2]]) for (let i = 0; i + 3 < V.length; i += 2) { const a = Z.pt(V[i] * d, V[i + 1] + 33), b = Z.pt(V[i + 2] * d, V[i + 3] + 33), f = Math.max(0, Math.sin(time * (3 + up * 4) - i * 0.9 - V[0] * 0.2)) ** 3; g.beam(...a, ...b, 2.2, q(mix(FL, INK, 0.42))); g.line(...a, ...b, q(mix(ROOT, SAC, f)), 1); }
    // ribs hold it up and end in hooks past the rim
    for (const [u0, w0, u1, w1, b] of [[13, -36, 18, 20, -3], [27, -28, 40, 17, -5], [40, -17, 58, 9, -5]] as const) curve(g, Z.pt(u0 * d, w0 + 33), Z.pt(u1 * d, w1 + 33), b * d, 4.4, 1.2, q(BONE), 9, 0, 0, 1.3);
  }
  if (split <= 0.5) { // sewn shut down the middle
    g.beam(...X.pt(0, -36), ...X.pt(0, 11), 3, q(INK)); g.beam(...X.pt(0, -34), ...X.pt(0, 9), 1.4, q(mix(INK, SAC, up * (0.6 + Math.sin(time * 20) * 0.3)))); for (let i = 0; i < 6; i++) g.beam(...X.pt(-4 - split * 8, -31 + i * 7.4 + (i & 1)), ...X.pt(4 + split * 8, -29 + i * 7.4), 1.4, q(BONE));
  }
  // two long arms, folded like a mantis: they rise as she gathers herself and stab when she lets go
  if (cutting) for (const d of [-1, 1]) {
    // the whole length of them, from the shoulder to the point: open, shut, open
    const Z = cutting, off = (T < 0 ? WIDE + 0.24 * ease.outCubic(K) : shearAt(Z)) * d, a = Z.a + off, out = T < 0 ? 0.5 + 0.4 * ease.outCubic(K) : T > FLING + 0.3 ? lerp(1, 0.55, clamp((T - FLING - 0.3) / 0.35, 0, 1)) : 1;
    const o = X.pt((Math.sin(off) * Math.cos(Z.a + Q) + Math.cos(Z.a) * 0.6 >= 0 ? 1 : -1) * 26, -4), L = Z.v * out, b = a + d * 0.42, E: P2 = [x + Math.cos(b) * L * 0.42, y - 14 + Math.sin(b) * L * 0.42], P: P2 = [x + Math.cos(a) * L, y + Math.sin(a) * L];
    curve(g, o, E, d * 5, 11, 7.5, q(ROOT), 7);
    curve(g, E, P, d * 13, 13, 1.4, q(BONE), 14, 0, 0, 2);
    // teeth along the inner edge
    for (const u of [0.22, 0.4, 0.58, 0.74]) { const n = Math.sin(u * Math.PI) * d * 13, dx = P[0] - E[0], dy = P[1] - E[1], l = Math.hypot(dx, dy) || 1, p0: P2 = [E[0] + dx * u - (dy / l) * n, E[1] + dy * u + (dx / l) * n]; curve(g, p0, [p0[0] + (dy / l) * d * 11 + (dx / l) * 4, p0[1] - (dx / l) * d * 11 + (dy / l) * 4], 0, 4.4, 1, q(BONE), 3, 0, 0, 1.2); }
    g.disc(E[0], E[1], 7, line(q(ROOT))); g.disc(E[0], E[1], 5.4, q(ROOT));
  } else for (const d of [-1, 1]) {
    const o = X.pt(d * 36, -4), lift = open ? -0.5 : up, sn = Math.sin(time * 1.6 + d) * 0.06, a1 = -Q + d * (0.95 - lift * 0.45 + sn) + (open ? d * 0.7 : 0), E: P2 = [o[0] + Math.cos(a1) * 27, o[1] + Math.sin(a1) * 27], a2 = thr ? Q + d * 0.1 : Q + d * (-0.1 - lift * 1.5 + sn * 2) + (open ? d * -0.1 : 0), T: P2 = [E[0] + Math.cos(a2) * (36 + (thr ? 8 : 0)), E[1] + Math.sin(a2) * (36 + (thr ? 8 : 0))];
    curve(g, o, E, d * -3, 7, 5, q(ROOT), 6);
    curve(g, E, T, d * 7, 7.5, 1.2, q(BONE), 10);
    for (const u of [0.3, 0.52]) { const p0: P2 = [lerp(E[0], T[0], u) - d * 5.4 * Math.sin(u * Math.PI) * Math.sin(a2), lerp(E[1], T[1], u)]; curve(g, p0, [p0[0] - d * 6, p0[1] + 3], 0, 2.6, 0.9, q(BONE), 3, 0, 0, 1.1); }
    g.disc(E[0], E[1], 5, line(q(ROOT))); g.disc(E[0], E[1], 3.6, q(ROOT));
  }
  if (kept) { g.lay(kept); heave(g, x, y - sunk * 116 + 40, time, 2.1); return; }
  coat(g, e, x, y, 72, hot ? 0xff9a50 : 0xb8e85a, time, open);
  if (open) stars(g, x, y - 66, time);
};

