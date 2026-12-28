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
import { BONE as OS, GEL, Flesh, MEAT, SHELL, SKIN, along, girth, mass, type Pt } from './flesh';
import { depth } from './ruins';
import { glide, poseKey, soft } from './supple';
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

/** the same reaching arm, grown out of a body (flesh.ts): the skin pales towards the fingers */
export function limb(F: Flesh, a: P2, ang: number, L: number, bend: number, grip: number, c0: number, c1: number, w = 4.4, over = 0) {
  const e1: P2 = [a[0] + Math.cos(ang) * L * 0.42, a[1] + Math.sin(ang) * L * 0.42], a2 = ang + bend, e2: P2 = [e1[0] + Math.cos(a2) * L * 0.36, e1[1] + Math.sin(a2) * L * 0.36], a3 = a2 - bend * 1.5, h: P2 = [e2[0] + Math.cos(a3) * L * 0.26, e2[1] + Math.sin(a3) * L * 0.26];
  F.tube([a, [(a[0] + e1[0]) / 2, (a[1] + e1[1]) / 2], e1, [(e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2], e2, h], [w * 0.95, w * 0.56, w * 0.62, w * 0.5, w * 0.42, w * 0.5], [c0, c1], { k: 5, over, root: 5 });
  for (const f of [-1, 0, 1]) { const b = a3 + f * (0.3 + grip * 0.55), k: P2 = [h[0] + Math.cos(b) * w, h[1] + Math.sin(b) * w], d = b - f * 0.7 * (1 - grip) + 0.2; F.tube([h, k, [k[0] + Math.cos(d) * w * 1.1, k[1] + Math.sin(d) * w * 1.1]], [w * 0.36, w * 0.26, w * 0.12], c1, { k: 1.6 }); }
}
/** a cube that has all but sunk into a body: its corners still show */
export function sunken(F: Flesh, x: number, y: number, a: number, s: number, c: number, under: number) {
  F.slab(x, y, a, [-s, -s, s, -s, s, s, -s, s], c, { k: 6, rd: 1.6, bev: 3, dome: 0.3, over: 0.94 });
  const X = (u: number, v: number): Pt => [x + (u * Math.cos(a) - v * Math.sin(a)) * s, y + (u * Math.sin(a) + v * Math.cos(a)) * s];
  // skin has begun to grow over it
  F.tube([X(-1.5, 0.9), X(-0.5, 0.55), X(0.4, 0.95), X(1.5, 0.7)], [s * 0.4, s * 0.34, s * 0.3, s * 0.42], under, { k: 4 }); F.vein([X(-1.3, -0.5), X(-0.5, -0.1), X(-0.3, 0.6)], [1, 0.8, 0.6], under, 0.8); F.vein([X(1.2, -0.7), X(0.6, 0), X(0.7, 0.7)], [1, 0.8, 0.6], under, 0.8);
}
/** sewn shut with wire: a slit and the stitches over it */
export function seam(F: Flesh, P: P2[], q: number, gap = 1.1) {
  F.gash(P, P.map((_, i) => (i === 0 || i === P.length - 1 ? 0.5 : gap)), 0x3a1430, 2.2);
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L; for (let u = 2.5; u < L; u += 5.6) { const x = a[0] + dx * u, y = a[1] + dy * u; F.vein([[x - dy * 3 - dx, y + dx * 3 - dy], [x + dy * 3 + dx, y - dx * 3 + dy]], [0.7, 0.7], q, 1); } }
}

// ---------------- the giant ----------------
const ARM = 0xd8505a, RAW = 0x8a1f3c, HOLE = 0x2c0a22;
/** the great fist, wrist at 0, knuckles along a: too much flesh over too little bone, and the claws grow straight out of it */
function maul(F: Flesh, x: number, y: number, a: number, s: number, c: number, hot: number) {
  const z = Math.abs(s), fy = s < 0 ? -1 : 1, cs = Math.cos(a), sn = Math.sin(a), P = (u: number, v: number): P2 => [x + (u * cs - v * fy * sn) * z, y + (u * sn + v * fy * cs) * z], o = { m: MEAT, k: 6 };
  F.blob(...P(4, 0), 17 * z, 14 * z, a, c, o); F.blob(...P(13, -4), 10 * z, 9 * z, a, mix(c, 0xffffff, 0.06), { k: 7 });
  for (let i = 3; i >= 0; i--) { const v = -9.6 + i * 6.5, L = i === 2 ? 0.6 : 1 - Math.abs(i - 1) * 0.1; F.tube([P(9, v), P(19, v * 1.08), P(25, v * 1.06 + 0.8)], [4.4 * z, 4.8 * z, 4 * z], mix(c, 0xffffff, 0.05), { m: SKIN, k: 3, over: 0.8, root: 4 }); F.tube([P(23, v * 1.06 + 0.6), P(30, v * 1.04 + 1.8), P(27 + 13 * L, v + 5)], [3.6 * z, 2.7 * z, 0.4], [mix(c, BONE, 0.45), BONE], { m: OS, k: 2.4 }); }
  F.tube([P(-3, 11), P(8, 15), P(17, 12)], [5 * z, 4.6 * z, 3.4 * z], c, { k: 5 }); F.tube([P(15, 12.6), P(24, 9)], [3 * z, 0.5], [mix(c, BONE, 0.45), BONE], { m: OS, k: 2 });
  // three long tears across the back of it, raw underneath
  for (const [u, w, L] of [[-6, -7, 13], [-3, -0.5, 16], [-7, 5.6, 12]] as const) F.gash([P(u, w), P(u + L * 0.5, w - 1.4), P(u + L, w + 1)], [0.5, 1.9 * z, 0.4], mix(RAW, 0xff8a50, hot * 0.7), 2, hot);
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

  const root = (d: number): P2 => at(d * 25, -14), key = poseKey(e, live ? A : null, s);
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
  const HIDE = hot ? 0xa04858 : 0x8c4a70, PALLID = 0x9aa8a4, busy = live && A && (A.k === SLAM || A.k === SWING || A.k === CAR), size0 = Math.cos(fa) >= 0 ? size : -size;
  const great = (F: Flesh, front: boolean) => {
    const r = root(side), P = along(r, [hx, hy], bend, 10, 0.6, time * 0.6), W = girth(10, 15, 13.5, 10, 12.4, 13, 9.6).map((w) => w * thick);
    F.tube(P, W, [mix(HIDE, arm, 0.6), arm], { m: MEAT, k: 9, over: front ? 1 : 0, root: 13 });
    maul(F, hx, hy, fa, size0, arm, hot);
    // the vessel that feeds it, and one long wound that never closed
    F.vein(P.slice(1, 10).map(([u, w], i) => [u + side * 3 * Math.sin(i * 1.3), w - 3 + Math.sin(i * 0.9) * 2] as P2), girth(8, 1.7, 1.5, 1.1), mix(RAW, core, beat * 0.4), 0.75);
    F.gash([P[5], P[6], P[7]].map(([u, w]) => [u + 3 * side, w + 3] as P2), [0.5, 2.1, 0.5], mix(RAW, 0xff9a50, hot * 0.8), 2.4, hot);
  };
  if (!A) smear(g, m, 14, 50, hot ? 0xffc890 : 0xffb0a8, time); void busy;
  g.ellipse(x, y + 29, 36, 10, 0x0a0614, 0.36, true);
  const heart = at(6, -3), step = (i: number) => { const a = m.walk * 1.5 + i * 2.1; return [Math.sin(a) * 5 * v, Math.max(0, Math.cos(a)) * 4 * v]; };
  mass(g, q, (B) => {
    // what still reaches out of its back
    const want = k > 0 || live ? 1 : 0;
    [[-15, -22, -2.35, 41, 0.7, 0x9ab0a8], [1, -26, -1.75, 38, -0.8, 0xb09ac0], [15, -23, -0.95, 42, -0.65, 0xc0a486], [24, -16, -0.3, 34, 0.8, 0x92a4c0]].forEach(([u, w, a, L, b, c], i) => {
      const sway = Math.sin(time * 1.7 + i * 1.9) * 0.2 + (open ? Math.sin(time * 13 + i) * 0.06 : 0), droop = open ? (a < -Q ? -1 : 1) * 0.55 : 0;
      limb(B, at(u, w), a + sway + droop + m.tilt, L * (1 + want * 0.14), b + Math.sin(time * 2.3 + i * 2.4) * 0.35, 0.35 + want * 0.5 + Math.sin(time * 3.1 + i * 2) * 0.25, mix(HIDE, INK, 0.2), mix(c, INK, 0.12), 5.6);
    });
    // its spine has come out through the skin along the hump, bent over to one side
    for (const [u, w, a, L, b] of [[-26, -17, -2.62, 23, -4], [-17, -24, -2.3, 15, -3], [-6, -27, -2.0, 27, -5], [9, -26, -1.3, 22, 4], [20, -20, -0.9, 13, 3]] as const) { const o = at(u, w), t = a + m.tilt * 0.6; B.tube(along(o, [o[0] + Math.cos(t) * L, o[1] + Math.sin(t) * L], b, 6), girth(6, 5.4, 3.4, 2, 0.4), [mix(HIDE, BONE, 0.2), BONE], { m: OS, k: 6 }); }
    // three legs, no two alike
    for (const [i, u, w] of [[0, -20, 7.6], [2, 21, 6.8]] as const) { const [d, up] = step(i), o = at(u * 0.8, 8), f: P2 = [x + u * 1.1 + d, Y + 32 - up]; B.tube([o, [(o[0] + f[0]) / 2 + Math.sign(u) * 2, (o[1] + f[1]) / 2], [f[0], f[1] - 3]], [w + 3, w, w * 0.9], [HIDE, mix(HIDE, INK, 0.2)], { m: MEAT, k: 4 }); B.blob(f[0] + Math.sign(u) * 2, f[1], w * 1.3, 4.6, 0, mix(HIDE, INK, 0.16), { k: 4 }); for (const n of [-0.8, 0, 0.8]) B.tube([[f[0] + n * w, f[1] + 0.6], [f[0] + n * w * 1.35, f[1] + 5]], [2.4, 0.5], [mix(HIDE, BONE, 0.5), BONE], { m: OS, k: 2 }); }
    if (far) great(B, false);
    // the body: a hill of what it has taken in, one skin flowing into the next
    B.blob(...at(0, -3), 32 * sx, 23 * sy, m.tilt * 0.5, HIDE, { k: 10 }); B.blob(...at(-16, -15), 19 * sx, 16 * sy, m.tilt - 0.35, mix(HIDE, 0x6a94ac, 0.55), { k: 12 }); B.blob(...at(15, -15), 19 * sx, 15 * sy, m.tilt + 0.3, mix(HIDE, 0xc88460, 0.5), { k: 12 });
    B.blob(...at(-13, 6), 17 * sx, 12 * sy, m.tilt + 0.3, mix(HIDE, 0x7a66a8, 0.45), { k: 12 }); B.blob(...at(13, 6), 18 * sx, 12 * sy, m.tilt - 0.2, mix(HIDE, 0x6a7ab0, 0.36), { k: 12 });
    B.blob(...root(side), 15, 14, m.tilt, mix(HIDE, arm, 0.7), { m: MEAT, k: 13 });
    // those it has taken: one at the neck, one at the hip, still moving
    { const a = at(-21, -24), w = Math.sin(time * 5.2) * 0.06; limb(B, [a[0] - 5, a[1] + 3], 2.5 + Math.sin(time * 2.1) * 0.25, 22, -0.9, 0.3, HIDE, 0xa8c4d0, 4.4, 0.6); sunken(B, a[0], a[1], -0.5 + m.tilt + w, 7, mix(0xa8c4d0, HIDE, 0.22), mix(HIDE, 0x7a9aa8, 0.4)); }
    { const a = at(23, 12), w = Math.sin(time * 4.4 + 2) * 0.07; limb(B, a, 0.7 + Math.sin(time * 1.9) * 0.3, 21, 0.8, 0.5, HIDE, 0xd8b890, 4.4, 0.6); sunken(B, a[0], a[1], 0.55 + m.tilt + w, 6, mix(0xd8b890, HIDE, 0.22), mix(HIDE, 0x6a7ab0, 0.3)); }
    // rot spreads from the shoulder in vessels that beat with the thing inside
    [[27, -10, 20, -17, 12, -23, 1, -25], [20, -17, 17, -8], [26, -10, 30, -2, 25, 7], [-25, -12, -18, -16, -11, -24], [-18, -16, -14, -7, -21, 2, -18, 12]].forEach((L, j) => { const P: P2[] = []; for (let i = 0; i < L.length; i += 2) P.push(at(L[i], L[i + 1])); B.vein(P, P.map((_, i) => 1.7 - i * 0.3), mix(RAW, core, clamp(Math.sin(time * 5 - j) * 0.5 + 0.3, 0, 1) * 0.7), 0.8); });
    seam(B, [at(-7, -24), at(-10, -14), at(-9, -4)], 0xe4d8c4); seam(B, [at(-31, -1), at(-20, 1), at(-9, -1)], 0xe4d8c4); seam(B, [at(24, 0), at(20, 8), at(10, 17)], 0xe4d8c4);
    // the chest never closed
    B.gash([at(4, -19), at(6, -10), at(7, 0), at(5, 11)], [4.5 + gape * 2, 10.5 + gape * 2, 11 + gape * 2, 4], HOLE, 4.6, 0, mix(arm, 0xffa0a0, 0.4));
    { // what beats in there: a knot of muscle hung on three cords
      const z = 1 + beat * 0.16 + hot * 0.12, C = mix(core, 0x8a1440, 0.3); for (const [u, w] of [[-8, -11], [3, -15], [9, -10]] as const) B.vein([heart, at(6 + u * 0.6, -3 + w * 0.6), at(6 + u, -3 + w)], [2.6, 1.6, 1.2], mix(core, INK, 0.45), 1);
      B.blob(heart[0] - 1, heart[1] - 1, 7.4 * z, 8 * z, 0.3, C, { m: MEAT, k: 1, over: 1 }); B.blob(heart[0] + 2, heart[1] + 4, 5.4 * z, 7 * z, -0.4, mix(C, INK, 0.14), { m: MEAT, k: 4, over: 0.8 }); B.blob(heart[0] + 4, heart[1] - 4, 4 * z, 4.4 * z, 0.5, mix(C, 0xffffff, 0.1), { m: MEAT, k: 3 }); for (const V of [[-4, -4, -1, 0, -3, 5], [-1, 0, 3, 2, 3, 7], [3, 2, 6, -2]]) { const P: P2[] = []; for (let i = 0; i < V.length; i += 2) P.push([heart[0] + V[i], heart[1] + V[i + 1]]); B.vein(P, P.map(() => 0.7), mix(core, 0xffffff, 0.2 + beat * 0.5), 0.9); }
    }
    // ribs out of the lips of it: shut like a cage as it gathers itself, flung wide when it is spent. They snap off one by one
    const lost = Math.floor(hurt * 5);
    for (let i = 0; i < 4; i++) for (const d of [-1, 1]) {
      const w = -14 + i * 7, nth = i * 2 + (d > 0 ? 1 : 0), cut = [3, 6, 0, 5, 2].indexOf(nth), short = cut >= 0 && cut < lost ? 0.42 : 1, u0 = d < 0 ? -6 : 18, a = at(u0, w), tu = d < 0 ? lerp(5, -19, gape) : lerp(7.6, 31, gape), tv = w + lerp(4, -8, gape);
      B.tube(along(a, at(lerp(u0, tu, short), lerp(w, tv, short)), d * (short < 1 ? 1.6 : 4), 6), girth(6, 3.8, 2.5, 2, short < 1 ? 1.6 : 0.5), [mix(arm, BONE, 0.3), BONE], { m: OS, k: 4, over: 0.9, root: 2.4 });
    }
    // the other arm withered as this one grew: bone and string, with three talons
    { const r = root(-side), ang = Math.atan2(oy - r[1], ox - r[0]) + (open ? 0.2 : 0), P = along(r, [ox, oy], side * 5, 8); B.tube(P, girth(8, 10, 6, 4, 5.4, 3.6), [HIDE, PALLID], { m: MEAT, k: 8, over: 0.9, root: 8 }); B.tube([P[3], P[4], [P[5][0] + side * -2, P[5][1] - 2]], [0.8, 2, 0.6], BONE, { m: OS, k: 2 });
      for (const f of [-1, 0, 1]) { const c = ang + f * (0.62 + k * 0.3), t: P2 = [ox + Math.cos(c) * 18, oy + Math.sin(c) * 18]; B.tube(along([ox, oy], t, f * -4 - 2, 5), girth(5, 3.4, 2.4, 1.6, 0.4), [PALLID, BONE], { m: OS, k: 3 }); } }
    if (!far) great(B, true);
  }, { rim: hot ? 0xff9a50 : 0xc070b0 }, { e, key, t: time, x, y });
  g.glow(heart[0], heart[1], 26 + beat * 8, core, 0.3 + beat * 0.26 + gape * 0.16);
  if (live && A?.k === GRAB) {
    const held = (A.mem?.[0] ?? 0) > 0, o = at(6, -10), C = Math.cos(A.a), S = Math.sin(A.a), L = A.v * handOut(A), cock = ease.outBack(clamp(K * 1.5, 0, 1));
    const h: P2 = held ? [act.px, act.py - 3] : T < 0 ? [o[0] - C * 26 * cock + Math.sin(time * 50) * K, o[1] - 14 - 30 * cock] : [x + C * Math.max(18, L), y + S * Math.max(18, L)], w = held ? 1 : T < 0 ? 0 : clamp(T / GRAB_T, 0, 1), c = 0x9a5ac8, a = T < 0 ? A.a : held ? Math.atan2(h[1] - o[1], h[0] - o[0]) : A.a;
    mass(g, q, (B) => {
      const P = along(o, h, held ? 20 : T < 0 ? -14 * cock : 6, 12, T < 0 ? 3 : 1, time * 2); B.tube(P, girth(12, 6, 7.4, 5, 6.6, 5.4), [0x5a1a4a, c], { m: MEAT, k: 4 }); B.blob(h[0], h[1], 10, 9, a, c, { k: 6 });
      // five long fingers: wide open, then shut
      for (let i = -2; i <= 2; i++) { const b = a + i * lerp(0.62, 0.42, w), k1: P2 = [h[0] + Math.cos(b) * 13, h[1] + Math.sin(b) * 13], d = b - i * lerp(-0.05, 0.75, w), k2: P2 = [k1[0] + Math.cos(d) * 13, k1[1] + Math.sin(d) * 13]; B.tube([h, k1, [(k1[0] + k2[0]) / 2, (k1[1] + k2[1]) / 2], k2], [4, 3.4, 2.4, 0.4], [c, BONE], { k: 3 }); }
      B.vein(P.slice(2, 12), girth(9, 1.4, 1), 0xe0a0ff, 0.6);
    }, { rim: 0xff90ff }, { e, id: 1, key: key + held, t: time, x, y });
    g.glow(h[0], h[1], 26, 0xc080ff, 0.4); void HOLD_T;
  }
  coat(g, e, x, y - 4, 68, hot ? 0xffa050 : 0xe86a6a, time, open);
  if (open) stars(g, x, y - 66, time);
};

// ---------------- the mother ----------------
/** where the sacs hang: across, down, size, how it leans, which growing thing is inside */
const SACS: [number, number, number, number, number][] = [[-29, 13, 8.5, 0.3, 0], [29, 12, 9, -0.25, 1], [-16, 19, 11, 0.14, 2], [17, 20, 11.5, -0.12, 0], [0, 24, 13.5, 0, 1]];
/** somebody grows in it, curled up: a cube with the wrong number of limbs. It kicks */
function sac(F: Flesh, x: number, y: number, r: number, a: number, kind: number, c: number, stem: P2, stemC: number, time: number, hotK: number, seed: number) {
  const b = 1 + Math.sin(time * 3 + seed * 1.7) * 0.03, R = r * b, up: P2 = [x + Math.sin(a) * R * 1.1, y - Math.cos(a) * R * 1.1];
  F.tube([stem, [(stem[0] + up[0]) / 2, (stem[1] + up[1]) / 2], up], [4.6, 3, 3.4], stemC, { m: MEAT, k: 5 });
  F.blob(x, y, R * 0.98, R * 1.08, a, mix(c, 0x6a3a10, 0.12), { m: GEL, k: 4, over: 0.9 }); F.paint([[x, y + R * 0.5], [x + 0.1, y + R * 0.5]], [R * 0.62, R * 0.62], mix(c, 0xffffff, 0.4), 0.3 + hotK * 0.3);
  const D = mix(c, INK, 0.82), kick = Math.max(0, Math.sin(time * 2.3 + seed * 2.1)) ** 6, t = a + 0.3 + Math.sin(time * 1.1 + seed) * 0.16 + kick * 0.2, cs = Math.cos(t), sn = Math.sin(t), P = (u: number, v: number): P2 => [x + (u * cs - v * sn) * r, y + (u * sn + v * cs) * r];
  F.vein([P(-0.1, -0.16), P(0.12, -0.1)], [r * 0.3, r * 0.32], D, 0.85); F.vein([P(0.05, 0), P(-0.18, 0.34), P(0.1, 0.52)], [r * 0.24, r * 0.2, r * 0.12], D, 0.85);
  for (const [u, v] of kind === 1 ? [[0.56, -0.1], [0.5, 0.3], [-0.5, 0.2]] : [[0.52, 0.05], [-0.52, 0.1]]) F.vein([P(u * 0.3, v * 0.4), P(u, v - 0.12 - kick * 0.1), P(u * 0.8, v + 0.24)], [r * 0.12, r * 0.09, r * 0.07], D, 0.85);
  // the skin of it is thin, and full of threads
  for (const d of [-1, 1]) F.vein([up, [x + d * R * 0.5, y - R * 0.4], [x + d * R * 0.74, y + R * 0.3]], [1.2, 0.8, 0.5], stemC, 0.6);
}
/** an empty one: a rag of skin, still dripping */
function husked(F: Flesh, x: number, y: number, r: number, stem: P2, stemC: number, time: number, seed: number) {
  const w = Math.sin(time * 1.6 + seed) * 2; F.tube([stem, [x, y - r * 0.8], [x + w * 0.4, y - r * 0.1]], [4.6, 3, 4], [stemC, 0x7a4a5c], { m: MEAT, k: 5 });
  for (const [u, L] of [[-0.55, 0.7], [0.05, 1.1], [0.5, 0.5]] as const) F.tube([[x + w * 0.4, y - r * 0.3], [x + u * r, y + r * L * 0.4], [x + u * r * 1.1 + w, y + r * L]], [4, 3, 0.5], 0x7a4a5c, { k: 4 });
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
  const m: Rig = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.12 : k * 0.12 }), key = poseKey(e, A, 0), up0 = open ? 0 : k > 0 ? ease.outCubic(k) : cutting ? K : live ? 0.45 + Math.sin(time * 3) * 0.1 : 0, up = glide(e, 'up', key, time, [up0 * 50])[0] / 50, bob = Math.sin(time * 1.8) * 2, tilt = m.tilt * 0.6 + Math.sin(time * 0.9) * 0.03; let Y = y - 6 + bob + m.sq * 16 + soft(e, 'sag', open ? 5 : 0, time);
  // under the road: only the ground that heaves above her is seen
  const heap = soft(e, 'heap', sunk >= 1 ? 1 : sunk > 0 ? 2.1 : 0, time, sunk >= 1 ? 9 : sunk > 0 ? 34 : 24), low = soft(e, 'low', sunk >= 1 ? 8 : 40, time, sunk >= 1 ? 9 : 60), y0 = y;
  if (sunk >= 1) return heave(g, x, y + low, time, heap);
  const kept = sunk > 0 ? g.keep(x - 110, y + 42, 220, 130) : null;
  if (sunk > 0) { y += sunk * 116; Y += sunk * 116; }
  const FL = hot ? 0xa82a48 : 0x8a3a74, SAC = hot ? 0xff8a3a : 0xa6d83c, ROOT = hot ? 0xc8445a : 0xb8548c, split = soft(e, 'split', open ? 0.92 : 0, time) + up * 0.05 + pulse(time, 1.8) * 0.03;
  const X = new Xf(g, x, Y, tilt), DEEP = mix(FL, INK, 0.3), at = (u: number, v: number) => X.pt(u, v);
  g.glow(x, Y + 12, 70, SAC, 0.2 + up * 0.22); g.ellipse(x, y + 40, 50, 14, 0x0a0614, 0.36, true);
  const arm = (F: Flesh, d: number) => {
    if (cutting) {
      // the whole length of them, from the shoulder to the point: open, shut, open
      const Z = cutting, off = (T < 0 ? WIDE + 0.24 * ease.outCubic(K) : shearAt(Z)) * d, a = Z.a + off, out = T < 0 ? 0.5 + 0.4 * ease.outCubic(K) : T > FLING + 0.3 ? lerp(1, 0.55, clamp((T - FLING - 0.3) / 0.35, 0, 1)) : 1;
      const o = at((Math.sin(off) * Math.cos(Z.a + Q) + Math.cos(Z.a) * 0.6 >= 0 ? 1 : -1) * 26, -8), L = Z.v * out, b = a + d * 0.42, E: P2 = [x + Math.cos(b) * L * 0.42, y - 14 + Math.sin(b) * L * 0.42], P: P2 = [x + Math.cos(a) * L, y + Math.sin(a) * L];
      F.tube(along(o, E, d * 5, 6), girth(6, 11, 6.4, 7.6), [FL, ROOT], { m: MEAT, k: 9, over: 1, root: 12 });
      const B = along(E, P, d * 13, 12); F.tube(B, girth(12, 7.4, 6.4, 5, 0.6), [mix(ROOT, BONE, 0.4), BONE], { m: OS, k: 6 });
      // teeth along the inner edge
      for (const i of [3, 5, 7, 9]) { const p = B[i], n = B[i + 1], l = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, dx = (n[0] - p[0]) / l, dy = (n[1] - p[1]) / l; F.tube([p, [p[0] + dy * d * 13 + dx * 5, p[1] - dx * d * 13 + dy * 5]], [3.6, 0.4], BONE, { m: OS, k: 3 }); }
      return;
    }
    const o = at(d * 32, -10), lift = open ? -0.5 : up, sn = Math.sin(time * 1.6 + d) * 0.06, a1 = -Q + d * (0.95 - lift * 0.45 + sn) + (open ? d * 0.7 : 0), E: P2 = [o[0] + Math.cos(a1) * 31, o[1] + Math.sin(a1) * 31], a2 = thr ? Q + d * 0.1 : Q + d * (-0.1 - lift * 1.5 + sn * 2) + (open ? d * -0.1 : 0), T1: P2 = [E[0] + Math.cos(a2) * 40, E[1] + Math.sin(a2) * 40];
    F.tube(along(o, E, d * -4, 5), girth(5, 9.4, 5, 5.6), [FL, ROOT], { m: MEAT, k: 9 }); const B = along(E, T1, d * 9, 9); F.tube(B, girth(9, 5.6, 4.6, 3.4, 0.4), [mix(ROOT, BONE, 0.35), BONE], { m: OS, k: 5 });
    for (const i of [3, 5]) F.tube([B[i], [B[i][0] - d * 8, B[i][1] + 4]], [2.6, 0.4], BONE, { m: OS, k: 2.6 });
  };
  mass(g, q, (F) => {
    // roots: they feel their way over the ground, and lift as she draws herself up
    for (let i = 0; i < 8; i++) {
      const u = -26 + i * 7.4, d = (i - 3.5) / 3.5, a = at(u, 0), lift = up * (8 + Math.abs(d) * 16), creep = Math.sin(time * 1.5 + i * 2.2) * 4;
      const b: P2 = [x + d * (58 - up * 4) + creep - m.vx * 0.1, y + 47 - Math.abs(d) * 17 + Math.cos(time * 1.5 + i * 2.2) * 2 - lift - m.vy * 0.06], P = along(a, b, d * -11 + Math.sin(time * 1.2 + i) * 4, 9, 2.4, time + i), c = d >= 0 ? 1 : -1;
      P.push([b[0] + c * 5, b[1] - 4 - up * 3]); F.tube(P, girth(10, 7, 4.6, 3.4, 0.8), [DEEP, i % 3 === 1 ? mix(ROOT, INK, 0.2) : ROOT], { m: MEAT, k: 6 });
    }
    // the brood hangs under the rim. They empty one by one as she is worn down
    const gone = Math.floor(hurt * 5.2), order = [0, 1, 3, 2, 4];
    SACS.forEach(([u, w, r, a, kind], i) => { const sway = Math.sin(time * 1.7 + i * 1.4) * 0.07 - m.tilt * 0.5, root = at(u * 0.8, -4), P: P2 = [root[0] + Math.sin(a + sway) * w * 0.2 + u * 0.2, root[1] + w + 6 + Math.sin(time * 2.1 + i)], grown = r * (1.06 + up * 0.1); if (order.indexOf(i) < gone) husked(F, P[0], P[1], r, root, DEEP, time, i); else sac(F, P[0], P[1], grown, a + sway, kind, SAC, root, DEEP, time * (1 + up), up, i); });
    // antlers of bone out of the crown, no two alike
    const horn = (u: number, w: number, a: number, L: number, bend: number, W: number, forks: [number, number, number][]) => { const o = at(u, w), A1 = a + tilt - Math.sign(u) * -split * 0.24, P = along(o, [o[0] + Math.cos(A1) * L, o[1] + Math.sin(A1) * L], bend, 9); F.tube(P, girth(9, W, W * 0.5, W * 0.36, 0.4), [mix(FL, BONE, 0.3), BONE], { m: OS, k: 7 }); for (const [i, b, l] of forks) F.tube(along(P[i], [P[i][0] + Math.cos(A1 + b) * l, P[i][1] + Math.sin(A1 + b) * l], bend * 0.3, 4), girth(4, W * 0.4, 0.4), BONE, { m: OS, k: 3 }); };
    horn(-14, -27, -2.1, 40, -8, 6.6, [[3, -0.95, 14], [5, 0.8, 13], [7, -0.7, 8]]); horn(13, -28, -0.95, 32, 7, 6, [[3, 0.9, 13], [6, -0.8, 9]]); horn(1, -32, -1.62, 17, 2, 4.8, []);
    if (!cutting) for (const d of [-1, 1]) arm(F, d);
    // the back of the hood, and what she was: a plain cube, tied up in cords. Seen only when the hood falls open
    F.blob(...at(0, -14), 30, 24, tilt, DEEP, { k: 10 });
    if (split > 0.5) { const c = at(0, -8); F.gash([at(0, -26), at(0, -12), at(0, 6)], [5, 17, 13], 0x2a0a26, 4, 0, mix(FL, 0xffb0c0, 0.4)); for (const [a, b] of [[0.5, 4], [1.9, -3], [2.7, 5], [3.9, -5], [5.3, 4]] as const) F.vein(along(c, [c[0] + Math.cos(a) * 19, c[1] + Math.sin(a) * 18], b, 5), girth(5, 2.6, 1.5, 2.2), mix(ROOT, INK, 0.1), 1); sunken(F, c[0], c[1], tilt + Math.sin(time * 9) * 0.05, 8.4, 0xffd0de, ROOT); }
    // the hood: folds that run from the crown and end past the rim in hooks. They part down the middle when she is spent
    for (const d of [-1, 1]) {
      const o = at(0, -33), Z = new Xf(g, o[0] + d * split * 9, o[1] + split * 2, tilt + d * -split * 0.42), M = (u: number, v: number) => Z.pt(u * d, v + 33);
      const fold = (p: [number, number][], w: number[], c: number, hook: [number, number]) => { const P = p.map(([u, v]) => M(u, v)); F.tube(P, w, [mix(FL, 0xffffff, 0.06), c], { k: 6, over: 0.8, root: 16 }); F.tube([P[P.length - 1], M((p[p.length - 1][0] + hook[0]) / 2 + 2, (p[p.length - 1][1] + hook[1]) / 2), M(...hook)], [5, 3.4, 0.4], [mix(c, BONE, 0.4), BONE], { m: OS, k: 4 }); };
      fold([[8, -29], [26, -25], [38, -13], [44, -2]], [9, 11, 9.6, 6], mix(FL, INK, 0.12), [59, 10]);
      fold([[7, -30], [20, -25], [29, -10], [31, 5]], [9, 12, 11.4, 7], mix(FL, 0xffa0a0, 0.12), [40, 19]);
      fold([[4, -31], [9, -25], [12, -8], [11, 8]], [8, 10, 10.4, 7.4], mix(FL, INK, 0.05), [15, 23]);
      // light runs down the veins of it
      for (const V of [[5, -30, 9, -18, 6, -8, 10, 6], [16, -26, 24, -15, 25, -3, 29, 6], [26, -24, 36, -12, 41, 0]]) { const P: P2[] = []; for (let i = 0; i < V.length; i += 2) P.push(M(V[i], V[i + 1])); F.vein(P, P.map((_, i) => 1.5 - i * 0.25), mix(ROOT, SAC, Math.max(0, Math.sin(time * (3 + up * 4) - V[0] * 0.2)) ** 2), 0.75); }
      for (let i = 0; i < 6; i++) F.spot(...M(10 + ((i * 13) % 29), -22 + ((i * 7) % 24)), 1.6 + (i % 3) * 0.7, mix(FL, INK, 0.5), 0.45);
    }
    if (split <= 0.5) seam(F, [at(0, -36), at(1 - split * 4, -20), at(-1, -6), at(0, 12)], BONE, 1.4 + up * 1.6);
    if (cutting) for (const d of [-1, 1]) arm(F, d);
  }, { rim: SAC }, { e, key, t: time, x, y });
  // slime under the rim, and the light in the sacs
  for (let i = 0; i < 5; i++) { const u = -30 + i * 15.5, b = at(u, 13 - Math.abs(u) * 0.2), L = 5 + ((i * 7) % 5) * 2.4 + Math.sin(time * 2 + i) * 1.6; g.beam(b[0], b[1], b[0] + Math.sin(time * 1.3 + i), b[1] + L, 1.6, q(mix(SAC, INK, 0.2)), 0.7); g.rect(Math.round(b[0] - 1), Math.round(b[1] + L), 2, 2, q(mix(SAC, 0xffffff, 0.4))); }
  g.glow(x, Y + 20, 44, SAC, 0.16 + up * 0.3);
  if (kept) { g.lay(kept); heave(g, x, y0 + low, time, heap); return; }
  if (heap > 0.15) heave(g, x, y0 + low, time, heap);
  coat(g, e, x, y, 72, hot ? 0xff9a50 : 0xb8e85a, time, open);
  if (open) stars(g, x, y - 66, time);
};

