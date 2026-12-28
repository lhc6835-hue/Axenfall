// The two great mutants of the quarantine ward.
//   집도의 세룸: it hangs in the middle of its own arms, eight of them, each ending in something sharp. The gown still fits.
//     Down the front it has opened itself and never quite closed the seam: it is held by clamps, and somebody is feeling
//     about from inside. Jars of what it took hang under its shoulders, and tubes lead from them back into it.
//   실험체 오메가: two that were grown in one tank. One half is flesh and bone, the other clear jelly with people adrift in it,
//     and where they meet there are teeth from top to bottom. One arm that is whatever is needed, one long sting.
// Flat colour, a dark line of its own hue round every part, no faces.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Body } from './boss';
import { doing, type P2 } from './blows';
import { coat, rigOf, stars } from './figures';
import type { Enemy } from './enemies';
import { curve, line, piece, reach, sideOf, taken, toned, type Tone } from './ruinsBoss';
import { CAGE, CLEAVE, CLV_A, CLV_R, DRAG_T, DRUM, GULP, HALVES, HAMMER, KNIFE, LANCE, LAN_L, RAKE, SHUT_T, SPIKES, STAB, STING, footAt, halfAt } from './surgery';
import { climbed } from './wards';

const Q = Math.PI / 2, INK = 0x180a24, BONE = 0xf4e6cc, STEEL = 0xc4d4e4, MEAT = 0xd84a68;


// ---------------- the surgeon's arms ----------------
/** 0 a knife, 1 a hook, 2 a needle, 3 a clamp */
export function tool(g: Gfx, x: number, y: number, a: number, kind: number, s: number, q: Tone, fy = 1) {
  const X = new Xf(g, x, y, a, fy), S = (p: number[]) => p.map((n) => n * s);
  X.q(-5 * s, -2.6 * s, 7 * s, 5.2 * s, line(q(0x2fa89c))); X.q(-4 * s, -1.6 * s, 6 * s, 3.2 * s, q(0x5ae0c8));
  if (kind === 0) { piece(X, S([1, -2.4, 8, -4.6, 20, 1.6, 9, 2.8, 1, 2.2]), q(STEEL), 1.3); X.poly2(S([2, -1.6, 8, -3.6, 17, 0.8, 8, -0.8]), q(0xffffff)); X.g.line(...X.pt(7 * s, 2 * s), ...X.pt(18 * s, 1.5 * s), q(MEAT), 0.9); }
  else if (kind === 1) { for (const [p, c] of [[S([1, -2, 11, -2.6, 17, 3, 14, 11, 12, 10, 13, 4, 9, 1.4, 1, 2]), line(q(STEEL))], [S([1, -1, 10.4, -1.6, 15.6, 3.2, 13.4, 9, 13.9, 3.8, 9.4, 0.6, 1, 1]), q(STEEL)]] as const) { X.poly2(p.slice(0, 8).concat(p.slice(10, 16)), c); X.poly2([p[4], p[5], p[6], p[7], p[8], p[9], p[10], p[11]], c); } }
  else if (kind === 2) { X.q(1 * s, -3.4 * s, 9 * s, 6.8 * s, line(q(0x8a9ab8))); X.q(2 * s, -2.4 * s, 7 * s, 4.8 * s, q(0xffc060)); X.q(2 * s, -2.4 * s, 7 * s, 1.4 * s, q(0xfff0b0)); X.tri(10 * s, -1.6 * s, 26 * s, 0, 10 * s, 1.6 * s, q(0xffffff)); }
  else for (const d of [-1, 1]) piece(X, S([1, d * 0.6, 7, d * 5, 16, d * 3.6, 18, d * 0.8, 14, d * 1.4, 7, d * 2]), q(STEEL), 1.2);
}
/** one arm: shoulder a, tip b, the elbow `up` over them */
export function surgeon(g: Gfx, a: P2, b: P2, up: number, w: number, kind: number, q: Tone, side = 0) {
  const K: P2 = [lerp(a[0], b[0], 0.46) + side, Math.min(a[1], b[1]) * 0.6 + Math.max(a[1], b[1]) * 0.4 - up], r = Math.atan2(b[1] - K[1], b[0] - K[0]), L = kind === 2 ? 22 : 15, W: P2 = [b[0] - Math.cos(r) * L, b[1] - Math.sin(r) * L];
  curve(g, a, K, side * 0.3, w, w * 0.82, q(0xe8d4c8), 5, 0, 0, 1.6);
  // the tendon that works it, running outside the bone
  g.beam(a[0], a[1] + w * 0.5, K[0], K[1] + w * 0.9, 1.6, q(MEAT));
  curve(g, K, W, side * -0.2, w * 0.82, w * 0.5, q(0xe8d4c8), 5, 0, 0, 1.6); g.beam(K[0], K[1] + w * 0.8, W[0], W[1], 1.3, q(MEAT));
  g.disc(K[0], K[1], w * 0.78, line(q(0x2fa89c))); g.disc(K[0], K[1], w * 0.56, q(0x5ae0c8)); g.rect(Math.round(K[0] - 1), Math.round(K[1] - 2), 2, 1, q(0xffffff));
  tool(g, W[0], W[1], r, kind, 1, q, Math.cos(r) >= 0 ? 1 : -1);
  return W;
}
/** where each tip stands: it stays put until the body has gone on without it, and then steps */
interface Step { P: P2[]; F: P2[]; G: P2[]; t: number[]; at: number }
const steps = new WeakMap<Enemy, Step>();
const HOME: P2[] = [[-66, 2], [-50, 28], [-24, 41], [-70, -24], [70, -24], [24, 41], [50, 28], [66, 2]];
const TOOLS = [0, 1, 2, 3, 0, 2, 1, 0];
function stepped(e: Enemy, x: number, y: number, vx: number, vy: number, time: number) {
  let s = steps.get(e);
  if (!s || time < s.at || time - s.at > 0.5) { const P = HOME.map(([u, v]) => [x + u, y + v] as P2); steps.set(e, (s = { P, F: P.map((p) => [...p] as P2), G: P.map((p) => [...p] as P2), t: P.map(() => 1), at: time })); }
  const dt = time - s.at; s.at = time;
  for (let i = 0; i < 8; i++) {
    if (s.t[i] < 1) { s.t[i] = Math.min(1, s.t[i] + dt / 0.17); const f = ease.inOutSine(s.t[i]); s.P[i] = [lerp(s.F[i][0], s.G[i][0], f), lerp(s.F[i][1], s.G[i][1], f)]; continue; }
    const X = x + HOME[i][0] + clamp(vx, -120, 120) * 0.16, Y = y + HOME[i][1] + clamp(vy, -120, 120) * 0.12, d = Math.hypot(X - s.P[i][0], Y - s.P[i][1]);
    if (d > 20 && (d > 60 || (s.t[(i + 1) % 8] >= 0.5 && s.t[(i + 7) % 8] >= 0.5))) { s.F[i] = [...s.P[i]]; s.G[i] = [X, Y]; s.t[i] = 0; }
  }
  return s;
}
/** a jar with something in it, on its hook */
function jar(g: Gfx, x: number, y: number, a: number, c: number, q: Tone, time: number, n: number) {
  const X = new Xf(g, x, y, a); X.q(-0.8, -5, 1.6, 6, q(0x8a9ab8)); X.q(-6, 0, 12, 17, line(q(c))); X.q(-5, 1, 10, 15, q(mix(c, INK, 0.45))); X.q(-5, 5, 10, 11, q(c)); X.q(-5, 5, 10, 1.4, q(mix(c, 0xffffff, 0.6)));
  const b = Math.sin(time * 1.7 + n) * 1.2; X.q(-2.6, 8 + b, 5.2, 5, q(mix(c, INK, 0.5))); X.g.beam(...X.pt(-2, 10 + b), ...X.pt(-4, 13 + b), 1.4, q(mix(c, INK, 0.5))); X.q(-4, 2, 1.6, 12, q(0xffffff), 0.6); X.q(-6.4, -1, 12.8, 2.6, q(STEEL));
}
export const serum: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time);
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, cage = A?.k === CAGE ? A : null, up = climbed(e), GOWN = hot ? 0x3ad0a8 : 0x2fb8b0;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.2 : k * 0.12 }), S = stepped(e, x, y, m.vx, m.vy, time);
  const lift = open ? 2 : cage ? 14 + up * 62 : 24 + Math.sin(time * 1.9) * 2 + k * 8, Y = y - lift + m.sq * 18, tilt = m.tilt * 0.7 + (open ? side * 0.22 : 0), X = new Xf(g, x, Y, tilt);
  g.ellipse(x, y + 24, 30 - up * 8, 11 - up * 3, 0x0a0614, 0.42, true);
  // arms that are busy with a blow are drawn with it (surgeryArt.ts); the rest carry the body
  const busy = !A || cage || A.k === KNIFE ? [] : A.k === DRUM ? [1, 2, 5, 6] : A.k === STAB ? [side > 0 ? 6 : 1] : A.k === RAKE ? [side > 0 ? 6 : 1, side > 0 ? 5 : 2] : [];
  const shoulder = (i: number): P2 => X.pt(HOME[i][0] * 0.26, -12 + HOME[i][1] * 0.12), arms = (front: boolean) => {
    for (const i of [3, 4, 0, 7, 1, 6, 2, 5]) {
      if ((HOME[i][1] > 10) !== front || busy.includes(i)) continue;
      let b: P2 = [S.P[i][0], S.P[i][1] - Math.sin(S.t[i] * Math.PI) * 17], u = 34 + Math.abs(HOME[i][0]) * 0.1, a = shoulder(i);
      if (cage) {
        const n = [3, 2, 1, 4, 5, 0, 0, 5][i]; if (i === 5 || i === 4) { b = X.pt(HOME[i][0] * 0.7, -44 - up * 6 + Math.sin(time * 5 + i) * 3); u = 14; }
        else { const f = footAt(cage, n), land = T < 0 ? clamp((T + 0.16) / 0.16, 0, 1) : 1, shut = T < SHUT_T - 0.09 ? 0 : T < SHUT_T + 0.1 ? clamp((T - SHUT_T + 0.09) / 0.09, 0, 1) : 1 - clamp((T - SHUT_T - 0.1) / 0.2, 0, 1), rest = 1 - shut * 0.72; b = [cage.x + (f[0] - cage.x) * rest, cage.y + (f[1] - cage.y) * rest]; const from: P2 = [S.P[i][0], S.P[i][1] - 46 * ease.outCubic(clamp(K * 2, 0, 1))]; if (T < 0) b = [lerp(from[0], b[0], land * land * 0.999), lerp(from[1], b[1], land * land)]; u = 30 + up * 10; }
      } else if (open) { b = [x + HOME[i][0] * 1.12, y + HOME[i][1] * 0.8 + 16]; u = 4; }
      else if (e.scene()) { b = X.pt(HOME[i][0] * 1.05, -34 - Math.abs(HOME[i][1]) * 0.6 + Math.sin(time * 7 + i) * 4); u = 20; }
      else if (k > 0 && front) { b = [lerp(b[0], x + HOME[i][0] * 0.9, k), lerp(b[1], y - 30, k)]; b[0] += Math.sin(time * 40 + i) * k; }
      else if (A?.k === KNIFE && (i === 1 || i === 6)) { b = X.pt(HOME[i][0] * 0.9, -30 + Math.sin(time * 16 + i) * 5); }
      surgeon(g, a, b, u, 6.4, TOOLS[i], q, HOME[i][0] < 0 ? -9 : 9);
    }
  };
  arms(false);
  // tubes from the jars, the jars, and its long back
  for (const d of [-1, 1]) { const o = X.pt(d * 22, -20), j = X.pt(d * 31, -6 + Math.sin(time * 1.4 + d) * 1.4); curve(g, X.pt(d * 10, -22), o, d * -6, 5, 4, q(0xe8d4c8), 5); jar(g, o[0] + d * 7, o[1] + 4, -m.tilt * 1.6 + Math.sin(time * 1.6 + d) * 0.09, d < 0 ? 0x7af0a0 : 0xc07aff, q, time, d); curve(g, [j[0], j[1] + 16], X.pt(d * 9, 8), d * 9, 2.4, 2.4, q(d < 0 ? 0x7af0a0 : 0xc07aff), 7, 0, 0, 1); }
  // the gown: wide at the shoulder, torn to strips below, and what comes out under it
  for (let i = -2; i <= 2; i++) { const b = X.pt(i * 5, 22), w = Math.sin(time * 2.2 + i * 1.4) * 3; curve(g, b, [b[0] + i * 2.4 + w - m.vx * 0.05, b[1] + 17 - Math.abs(i) * 3], w, 5 - Math.abs(i) * 0.7, 1.6, q(i & 1 ? MEAT : 0xf09aa0), 6, 0.6, time); }
  piece(X, [-22, -19, -15, -25, 15, -25, 22, -19, 19, 4, 23, 20, 15, 26, 8, 21, 2, 28, -6, 21, -13, 27, -23, 19, -19, 3], q(GOWN), 2);
  X.poly2([-20, -18, -14, -23.4, 14, -23.4, 20, -18, 18, -14, -18, -14], q(mix(GOWN, 0xffffff, 0.42))); X.poly2([11, -14, 18, -14, 17, 4, 21, 19, 15, 23, 11, 18], q(mix(GOWN, INK, 0.26)));
  for (const [u, v, w, h] of [[-15, 4, 6, 3], [-12, 7, 4, 7], [8, 12, 5, 4]] as const) X.q(u, v, w, h, q(mix(MEAT, INK, 0.25)), 0.8);
  // the seam down the front: open as wide as it breathes, clamps across it, and hands
  { const wd = 4.4 + Math.sin(time * 2.4) * 0.9 + k * 2.6 + (open ? 4 : 0) + hot, gap = [-1, -14, -wd, -6, -wd * 0.8, 6, 0, 17, wd * 0.9, 7, wd, -5]; piece(X, gap, q(0x5a1030), 1.5); X.poly2([-0.6, -11, -wd * 0.6, -5, -wd * 0.45, 5, 0, 13, wd * 0.5, 6, wd * 0.6, -4], q(0x2a061c)); g.glow(...X.pt(0, 1), 22, hot ? 0xff6a7a : 0xff8aa0, 0.3 + pulse(time, 2.4) * 0.2 + k * 0.4);
    reach(g, X.pt(0, 4), Q + (side > 0 ? -0.7 : 0.7) + Math.sin(time * 2.7) * 0.3, 15 + k * 5 + (open ? 6 : 0), 0.7 * (side > 0 ? 1 : -1), 0.5 + 0.4 * Math.sin(time * 4), 0xf0c0b0, q, 2.6); reach(g, X.pt(-1, -4), (side > 0 ? Math.PI : 0) + 0.3 + Math.sin(time * 2.1 + 1) * 0.3, 11 + k * 4, -0.6 * (side > 0 ? 1 : -1), 0.4 + 0.4 * Math.sin(time * 3.4 + 2), 0xd8a8b0, q, 2.2);
    for (const v of [-10, 0, 10]) { const w = wd * (1 - Math.abs(v) / 26) + 3; X.g.beam(...X.pt(-w, v), ...X.pt(w, v - 1), 3.4, line(q(STEEL))); X.g.beam(...X.pt(-w, v), ...X.pt(w, v - 1), 1.5, q(0xffffff)); } }
  // up on its shoulders: a plain cube wrapped in gauze, and one square lamp on a bent neck over it
  { const n = X.pt(side * 2, -30 + Math.sin(time * 2.1) * 1), a = tilt + Math.sin(time * 1.3) * 0.06 + side * 0.1, C = new Xf(g, n[0], n[1], a); g.beam(...X.pt(0, -22), ...n, 7, line(q(MEAT))); C.q(-11, -10, 22, 20, line(q(0xe8dcd0))); C.q(-9.4, -8.4, 18.8, 16.8, q(0xf0e6da)); C.q(-9.4, -8.4, 18.8, 2.4, q(0xffffff)); C.q(5, -6, 4.4, 14.4, q(0xc8b4b4)); for (const v of [-4, 0.4, 4.8]) C.g.line(...C.pt(-9.4, v + 1.4), ...C.pt(9.4, v - 1), q(0xb8a0a8), 1); C.q(-9.4, 3.4, 6, 5, q(mix(MEAT, 0xffffff, 0.15)), 0.75);
    const h = C.pt(side * 5, -9), l: P2 = [h[0] + side * 15 - m.vx * 0.03, h[1] - 11 + Math.sin(time * 2.4)]; curve(g, h, l, side * -7, 3, 2.4, q(STEEL), 6, 0, 0, 1.2); const P = new Xf(g, l[0], l[1], side * 0.5 + tilt); P.q(-7, -2, 14, 6, line(q(STEEL))); P.q(-6, -1, 12, 4, q(STEEL)); P.q(-5, 2.4, 10, 2, q(0xfff6c8)); P.glow(0, 5, 26, 0xfff0b0, 0.42 + k * 0.4); }
  const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, v] = [[-14, -8], [14, 8], [-16, 14], [13, -17], [8, -1]][i], Z = new Xf(g, ...X.pt(u, v), 0.6 + i); piece(Z, [-7, 0, -1, -2.4, 7, -0.4, 1, 2.2], q(0x7a1434), 0.7); }
  arms(true);
  coat(g, e, x, y - 18 - up * 40, 76, hot ? 0xff7a8a : 0x5af0d8, time, open);
  if (open) stars(g, x, y - 66, time);
};

// ---------------- the last experiment ----------------
const FLESH = [0xa85ae0, 0xc24ad0], JELLY = 0x4ad890, HH = 33;
/** one half of it, its flat side at 0, outward along +x. d: -1 flesh, 1 jelly. gape: how far the teeth stand out */
function half(g: Gfx, x: number, y: number, a: number, d: number, fy: number, gape: number, q: Tone, time: number, hot: number, k: number) {
  const X = new Xf(g, x, y, a, fy), c = d < 0 ? FLESH[hot] : JELLY, w = Math.sin(time * 2.2 + d) * 1.2;
  if (d < 0) {
    // bone that came through at the shoulder, then the bulk of it, then what is raw on the inside
    for (const [u, v, r, L] of [[20, -26, -0.9, 21], [29, -16, -0.5, 17], [34, -3, -0.1, 12]] as const) { const o = X.pt(u, v), z = new Xf(g, o[0], o[1], a + r * fy, fy); piece(z, [-4, -5, L * 0.6, -3.4, L, 0.6, L * 0.5, 3, -4, 5], q(BONE), 1.4); z.q(0, -3, L * 0.5, 1.4, q(0xffffff)); }
    piece(X, [0, -HH, 13, -HH - 2 + w, 27, -25, 36, -10, 37 + w, 9, 30, 24, 17, HH - 1, 0, HH], q(c), 2.2);
    X.poly2([1, -HH + 1.5, 12, -HH + w, 26, -23.6, 33, -11, 25, -15, 13, -22, 1, -23], q(mix(c, 0xffffff, 0.36))); X.poly2([35, 9, 29, 22.6, 17, HH - 2.6, 1, HH - 1.6, 1, 25, 15, 24, 27, 13], q(mix(c, INK, 0.3)));
    // muscle laid bare in bands
    for (const [u, v, L] of [[9, -10, 19], [8, -2, 22], [9, 6, 19]] as const) { X.poly2([u, v - 2.6, u + L * 0.5, v - 4, u + L, v, u + L * 0.5, v + 3, u, v + 2.6], q(mix(MEAT, INK, 0.2))); X.g.beam(...X.pt(u + 2, v - 0.4), ...X.pt(u + L - 4, v - 0.4), 2, q(mix(MEAT, 0xffc0a0, 0.3 + k * 0.5))); }
    for (const [u, v, r] of [[22, 17, 4], [14, 19, 2.6], [27, 10, 2.4]] as const) { X.disc(u, v, r + 1.2, line(q(0xffa0c8))); X.disc(u, v, r, q(0xffa0c8)); X.disc(u - r * 0.3, v - r * 0.3, r * 0.35, q(0xffffff)); }
  } else {
    const P = [0, -HH, 15 + w, -HH + 1, 29, -22, 37 + w, -6, 35, 12, 27 - w, 27, 14, HH + 1, 0, HH];
    piece(X, P, q(mix(c, INK, 0.36)), 2.2); X.poly2([1, -HH + 2, 14 + w, -HH + 3, 27, -20, 34 + w, -6, 32, 11, 25, 24, 13, HH - 2, 1, HH - 2], q(mix(c, INK, 0.12)));
    // people adrift in it, and bubbles
    for (const [u, v, s, col, n] of [[14, -14, 5.6, 0xd8c0e8, 0], [23, 3, 6.4, 0xc0d8f0, 1], [12, 17, 5, 0xf0d0c0, 2]] as const) { const b = Math.sin(time * 1.3 + n * 2), p = X.pt(u + b, v + Math.cos(time * 1.1 + n) * 1.6); for (const h of [-1, 1]) g.beam(p[0], p[1], p[0] + h * s * 1.7, p[1] + Math.sin(time * 2 + n + h) * 4 + 3, 2.2, q(mix(col, c, 0.45))); taken(g, p[0], p[1], b * 0.5 + n, s, mix(col, c, 0.28), q); }
    X.poly2([1, -HH + 2, 14 + w, -HH + 3, 27, -20, 34 + w, -6, 32, 11, 25, 24, 13, HH - 2, 1, HH - 2], q(c), 0.3);
    for (let i = 0; i < 6; i++) { const f = (time * (0.3 + (i % 3) * 0.1) + i * 0.37) % 1; X.disc(6 + ((i * 7) % 26), 26 - f * 52, 1.2 + (i % 3) * 0.7, q(0xd8ffe0), 0.8 * Math.sin(f * Math.PI)); }
    X.poly2([4, -HH + 4, 14, -HH + 5, 25, -19, 22, -17, 13, -26, 4, -27], q(0xe0ffe8), 0.85); X.g.beam(...X.pt(31, -8), ...X.pt(31, 6), 2, q(0xc0ffd0), 0.7);
    for (const v of [-20, 4, 22]) { const o = X.pt(30 - Math.abs(v) * 0.3, v), f = (time * 0.6 + v) % 1; g.disc(o[0] + 2, o[1] + 4 + f * 12, 2.4 * (1 - f), q(c)); }
  }
  // the inside: a red wall, and teeth along the whole of it
  X.q(-2.4, -HH + 1, 5.6, HH * 2 - 2, line(q(MEAT))); X.q(-1.2, -HH + 2, 3.6, HH * 2 - 4, q(MEAT)); X.q(-1.2, -HH + 2, 1.2, HH * 2 - 4, q(0xffa0a0));
  const L = 5 + gape * 8; for (let i = 0; i < 8; i++) { const v = -HH + 4.5 + i * 8.1 + (d < 0 ? 0 : 4), n = L * (0.75 + 0.25 * Math.sin(i * 2.7)); if (v > HH - 3) continue; X.tri(0, v - 3.4, -n - 1.6, v + 0.6, 0, v + 3.8, line(q(BONE))); X.tri(0, v - 2.4, -n, v + 0.4, 0, v + 2.6, q(BONE)); }
}
/** a foot of flesh that spreads where it is put down */
function stump(g: Gfx, a: P2, b: P2, c: number, q: Tone) { curve(g, a, b, (b[0] - a[0]) * 0.2, 13, 9, q(c), 5); const X = new Xf(g, b[0], b[1], 0); piece(X, [-8, -3, 6, -4, 9, 3, 0, 5, -9, 3], q(mix(c, INK, 0.1)), 1.4); }
/** the arm that is whatever it has to be: 0 a hand of hooks, 1 hammer, 2 blade, 3 lance. f: how far it has turned into it */
function morph(g: Gfx, a: P2, b: P2, r: number, kind: number, f: number, L: number, hot: number, q: Tone, time: number) {
  const c = FLESH[hot], fy = Math.cos(r) >= 0 ? 1 : -1, bend = (b[0] >= a[0] ? 1 : -1) * 9;
  curve(g, a, b, bend, 15, 11, q(c), 9, 1.2, time); { const P = curve(g, a, b, bend, 4, 3, q(MEAT), 9, 1.2, time, 0.4); void P; }
  const X = new Xf(g, b[0], b[1], r, fy);
  if (kind === 1) {
    const s = 0.5 + f * 0.62; piece(X, [-9, -8, 2, -19, 25, -21, 32, -12, 32, 12, 25, 21, 2, 19, -9, 8].map((n) => n * s), q(BONE), 2); X.poly2([2, -17, 24, -19, 30, -11, 4, -9].map((n) => n * s), q(0xffffff)); X.poly2([2, 17, 24, 19, 30, 11, 6, 9].map((n) => n * s), q(0xc0a498));
    for (const v of [-13, 0, 13]) piece(X, [30, v - 5, 40, v, 30, v + 5].map((n) => n * s), q(BONE), 1.4); for (const [u, v] of [[8, -4], [17, 6], [12, 12]] as const) X.g.beam(...X.pt(u * s, v * s), ...X.pt((u + 7) * s, (v - 4) * s), 2, q(MEAT));
  } else if (kind === 2) {
    const l = lerp(20, L, f); piece(X, [-6, -5, 6, -10, l * 0.55, -13, l, 5, l * 0.6, 3, l * 0.2, 7, -6, 6], q(BONE), 2); X.poly2([5, 4.6, l * 0.2, 6, l * 0.6, 2, l * 0.97, 4.6, l * 0.55, -1.4, l * 0.2, 1.4], q(0xffffff)); X.poly2([2, -8, l * 0.54, -11.4, l * 0.8, -4, l * 0.5, -6, 4, -4], q(MEAT)); for (let i = 1; i < 4; i++) X.tri(l * 0.14 * i, -10 - i * 0.6, l * 0.14 * i + 3, -17, l * 0.14 * i + 7, -11 - i * 0.6, q(BONE));
  } else if (kind === 3) {
    const l = lerp(22, L, f); piece(X, [-6, -6, l * 0.3, -6.4, l, 0, l * 0.3, 6.4, -6, 6], q(BONE), 1.8); X.poly2([0, -4, l * 0.3, -4.4, l * 0.94, -0.4, l * 0.3, -1], q(0xffffff)); for (let i = 0; i < 4; i++) { const u = l * (0.1 + i * 0.14); X.g.beam(...X.pt(u, -5), ...X.pt(u + 6, 5), 2.4, q(MEAT)); }
  } else for (const d of [-1, 0, 1]) { const o = d * 0.5 + Math.sin(time * 3 + d) * 0.12, Z = new Xf(g, ...X.pt(3, d * 4), r + o * fy, fy); piece(Z, [-3, -3.6, 8, -4, 19, 2 - d, 8, 2.6, -3, 3.4], q(BONE), 1.4); Z.q(0, -2.6, 8, 1.2, q(0xffffff)); }
}
export const omega: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 1, z = A ? Math.sin(A.a) : 0;
  if (A?.k === HALVES) {
    // apart: each half goes its own way, strings of flesh still between them, and then together
    const f = ease.inOutSine(clamp(K * 2.6, 0, 1)), a = A.a, done = T > 0.12 ? ease.inOutSine(clamp((T - 0.12) / 0.26, 0, 1)) : 0, C: P2[] = [];
    for (const d of [-1, 1]) { const [hx, hy] = halfAt(A, d), n = 19, fx0 = x + d * 3, fy0 = y - 8; C.push([lerp(fx0, hx - Math.cos(a) * d * n, T < 0 ? f : 1), lerp(fy0, hy - Math.sin(a) * d * n - 6, T < 0 ? f : 1)]); }
    const r = a * (T < 0 ? f : 1 - done);
    for (const p of C) g.ellipse(p[0], p[1] + 34, 26, 9, 0x0a0614, 0.4, true);
    const D = Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]); if (D > 12) for (let i = 0; i < 5; i++) { const v = (i - 2) * 11, w = Math.sin(time * 9 + i * 2) * 5, o = (n: number): P2 => [C[n][0] - Math.sin(r) * v, C[n][1] + Math.cos(r) * v]; curve(g, o(0), o(1), w + (i - 2) * 3, 3.4, 3.4 * clamp(1.4 - D / 260, 0.3, 1), q(i & 1 ? MEAT : 0xffa0b0), 9, 1, time, 1); }
    for (const [i, d] of [[0, -1], [1, 1]] as const) { const shake = T > -0.45 && T < -0.2 ? Math.sin(time * 70) * 1.6 : 0; half(g, C[i][0] + shake, C[i][1] + shake * 0.4, d < 0 ? r + Math.PI : r, d, d < 0 ? -1 : 1, T < 0 ? 1 : 0.1, q, time, hot, k); }
    return;
  }
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.24 : k * 0.16 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), gulp = A?.k === GULP ? A : null, breathe = Math.sin(time * 2.1);
  const drag = A?.k === STING && T > DRAG_T - 0.16 && T < DRAG_T + 0.1, lean = drag ? Math.cos(A!.a) * 0.4 : 0;
  let gape = 0.12 + breathe * 0.05 + k * 0.4 + (open ? 0.6 : 0) + (e.scene() ? 0.7 : 0), bx = x, by = y - 9 - Math.abs(Math.sin(m.walk)) * 2.4 * v + m.sq * 16;
  if (gulp) { gape = T < 0 ? ease.outBack(clamp(K * 1.7, 0, 1)) * 1.5 : 1.5 * Math.exp(-T * 40); const f = T < 0 ? -9 * K : 26 * Math.exp(-T * 5); bx += c * f; by += z * f; if (T < 0) bx += Math.sin(time * 50) * K; }
  if (A && A.k === SPIKES) { const f = T < 0 ? K : Math.exp(-T * 8); by += T < 0 ? 5 * K : -8 * f; bx += T < 0 ? Math.sin(time * 60) * K * 1.6 : 0; }
  const X = new Xf(g, bx, by, m.tilt * 0.6 + lean + (open ? side * 0.12 : 0));
  g.ellipse(x, y + 27, 40, 13, 0x0a0614, 0.42, true);
  // the sting: up over its back, or gone into the ground
  { const o = X.pt(-side * 12, 12), st = A?.k === STING ? A : null; let E: P2 = [bx - side * 40 + Math.sin(time * 1.7) * 5, by - 47 + Math.cos(time * 2.1) * 4], bend = -side * 26, r = side > 0 ? -0.2 : Math.PI + 0.2;
    if (open) { E = [bx - side * 56, y + 24]; bend = -side * 8; r = side > 0 ? Math.PI : 0; }
    else if (st) { const f = T < 0 ? ease.inCubic(clamp((T + 0.13) / 0.13, 0, 1)) : 1; const up: P2 = [bx + c * 10, by - 74 - 12 * K]; E = [lerp(lerp(E[0], up[0], Math.min(1, K * 2)), st.x, f), lerp(lerp(E[1], up[1], Math.min(1, K * 2)), st.y - 3, f)]; bend = (c >= 0 ? -1 : 1) * lerp(30, 26 * clamp((DRAG_T - T) / DRAG_T, 0, 1), f); r = lerp(r, 0, 0); r = T < -0.13 ? Math.atan2(st.y - E[1], st.x - E[0]) : st.a + (c >= 0 ? 0.6 : -0.6); if (T < -0.13) { E[0] += Math.sin(time * 60) * K * 1.4; g.glow(E[0], E[1], 22 * K + 8, 0xa0ffb0, 0.7 * K); } }
    const P = curve(g, o, E, bend, 15, 6, q(FLESH[hot]), 13, open ? 0 : 1, time); for (let i = 2; i < 13; i += 2) { const w = lerp(15, 6, i / 13), b = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), Z = new Xf(g, P[i][0], P[i][1], b); Z.q(-1.6, -w / 2 - 1.4, 3.2, w + 2.8, q(BONE)); }
    const Z = new Xf(g, E[0], E[1], r, Math.cos(r) >= 0 ? 1 : -1); piece(Z, [-9, -4, -4, -9, 4, -9, 10, -4, 25, 2, 10, 5, 3, 9, -5, 8], q(JELLY), 1.8); Z.poly2([-6, -5, -2, -7.6, 4, -7.6, 8, -4, 0, -4], q(0xd8ffe0)); Z.tri(10, -3, 24, 1.8, 10, 4, q(BONE)); }
  // it stands on whatever it can put down
  for (const [u, w] of [[-26, 20], [-9, 27], [10, 27], [27, 20]] as const) { const ph = m.walk * 1.4 + u, f: P2 = [x + u * (open ? 1.2 : 1.06) + Math.sin(ph) * 6 * v, y + w + 4 - Math.max(0, Math.cos(ph)) * 6 * v]; stump(g, X.pt(u * 0.7, 18), f, u < 0 ? FLESH[hot] : JELLY, q); }
  // people's arms out of the seam at the back of it
  const o = gape * 11;
  // what is between the two halves: throat, tongue
  if (gape > 0.1) { piece(X, [-o - 2, -HH + 2, o + 2, -HH + 2, o + 3, HH - 2, -o - 3, HH - 2], q(0x5a1030), 1.4); X.q(-o * 0.7, -HH + 6, o * 1.4, HH * 2 - 12, q(0x240418)); g.glow(bx, by, 20 + gape * 26, hot ? 0xff6a8a : 0xd070ff, 0.25 + gape * 0.3);
    if (gape > 0.45) { const n = gulp && T < 0 ? 26 : 12, a = gulp ? A!.a : Q; curve(g, X.pt(0, 8), [bx + Math.cos(a) * n + Math.sin(time * 9) * 4, by + 8 + Math.sin(a) * n], Math.sin(time * 7) * 6, 9, 5, q(0xff7a94), 7, 1, time); }
    for (let i = 0; i < 4; i++) { const h = -20 + i * 14, w = Math.sin(time * 5 + i) * 2; curve(g, X.pt(-o, h), X.pt(o, h + 4), w + 2, 2.4, 2.4, q(i & 1 ? 0xffa0b0 : MEAT), 5, 0, 0, 0.9); } }
  half(g, ...X.pt(-o, 0), X.ang + Math.PI - gape * 0.1, -1, -1, gape, q, time, hot, k); half(g, ...X.pt(o, 0), X.ang + gape * 0.1, 1, 1, gape, q, time, hot, k);
  const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-22, -6], [20, -14], [-16, 14], [24, 14], [-28, 4]][i], Z = new Xf(g, ...X.pt(u, w), 0.7 + i); piece(Z, [-8, 0, -1, -2.8, 8, -0.6, 1, 2.6], q(0x5a1040), 0.7); }
  // spikes out of its own hide, just before the ground gives them
  if (A?.k === SPIKES) { const f = T < 0 ? K * 0.4 : Math.exp(-T * 4); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.2, p = [bx + Math.cos(a) * 33, by + Math.sin(a) * 31], L = 26 * f; g.tri(p[0] - Math.sin(a) * 5, p[1] + Math.cos(a) * 5, p[0] + Math.sin(a) * 5, p[1] - Math.cos(a) * 5, p[0] + Math.cos(a) * (L + 2), p[1] + Math.sin(a) * (L + 2), line(q(BONE))); g.tri(p[0] - Math.sin(a) * 3.4, p[1] + Math.cos(a) * 3.4, p[0] + Math.sin(a) * 3.4, p[1] - Math.cos(a) * 3.4, p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L, q(BONE)); } }
  // the arm
  { const S0 = X.pt(s * 27, -13); let E: P2 = [bx + side * 48 - m.vx * 0.04, by + 7 + Math.sin(time * 2) * 3], r = side > 0 ? 0.5 : Math.PI - 0.5, kind = 0, f = 1, L = 40;
    if (open) { E = [bx + side * 46, y + 22]; r = side > 0 ? 0.2 : Math.PI - 0.2; } else if (k > 0) { E = [E[0], E[1] - 26 * k]; r -= side * k * 0.8; }
    if (A?.k === HAMMER) { kind = 1; f = clamp(K * 1.8, 0, 1); const go = T < 0 ? ease.inCubic(clamp((T + 0.12) / 0.12, 0, 1)) : 1, up: P2 = [bx - c * 12, by - 58 - 10 * f], b: P2 = [A.x - c * 16, A.y - 6]; E = T < 0 ? [lerp(lerp(E[0], up[0], f), b[0], go), lerp(lerp(E[1], up[1], f), b[1], go)] : b; r = lerp(-Q - (c >= 0 ? 0.5 : -0.5), c >= 0 ? 0.7 : Math.PI * -1 - 0.7, go); }
    else if (A?.k === LANCE) { kind = 3; const go = T < 0 ? 0 : Math.exp(-Math.max(0, T - 0.06) * 9), b = T < 0 ? -16 * ease.outCubic(K) : 20 * go; E = [bx + c * (26 + b) - z * 8, by + 4 + z * (26 + b) + c * 8]; r = A.a; f = T < 0 ? K * 0.12 : go; L = LAN_L - 40; }
    else if (A?.k === CLEAVE) { kind = 2; f = clamp(K * 1.6, 0, 1); const go = T < 0 ? ease.inCubic(clamp((T + 0.1) / 0.1, 0, 1)) : 1, w = A.n * (CLV_A + 0.35), h = A.a + lerp(-w, w, go) + (T < 0 ? -A.n * 0.3 * K : 0); E = [bx + Math.cos(h) * 34, by + 2 + Math.sin(h) * 30]; r = h; L = CLV_R - 34; }
    morph(g, S0, E, r, kind, f, L, hot, q, time); }
  coat(g, e, x, y - 10, 74, hot ? 0xff7ac0 : 0xc07aff, time, open);
  if (open) stars(g, x, y - 58, time);

};
