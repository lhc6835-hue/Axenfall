// The two that get out of the reactor before its heart does: a giant of melted core with a lid grown into its breast and the
// control rods still stuck in its back; and a hand, torn off something that must have been far larger, walking on its fingers.
// What they do with their limbs is read off the blow that is on its way (blows.ts, fission.ts).
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { doing, type P2 } from './blows';
import type { Body } from './boss';
import { coat, rigOf, stars } from './figures';
import { CHOP, CLENCH, FLICK, MELT, PALM_L, PUNCH, PUNCH_T, SLAB, SLIDE, SLIDE_T, SNAPS, STAFF, STAFF_A, STAFF_R, TOPPLE, UPPER, VAULT, VENT } from './fission';
import { molten } from './reactors';
import { curve, line, piece, sideOf, toned, type Tone } from './ruinsBoss';
import { thump } from './thump';

const Q = Math.PI / 2;
export const CRUST = 0x6a4a62, CRUSTL = 0x8c6a80, MELTC = 0xff8a30, HOT = 0xffd060, STEEL = 0x8e9ac4;
const CAPS = [0x8a94b8, 0xe0a850, 0x4aa890, 0xc05a70, 0x4aa0c8];

/** a rod as tall as a house: from the butt at -b to the end at L */
export function bigRod(g: Gfx, x: number, y: number, a: number, b: number, L: number, q: Tone, hot = 0) {
  const X = new Xf(g, x, y, a), G = L - 40; X.g.glowLine(...X.pt(G, 0), ...X.pt(L, 0), 16, 0x5ad0ff, 0.5 + hot * 0.4);
  piece(X, [-b, -3, L - 42, -3, L - 42, 3, -b, 3], q(0x9aa6cc), 1.2); X.q(-b, -3, L - 42 + b, 1.4, q(0xe0e8ff)); for (let u = -b + 8; u < L - 50; u += 14) X.q(u, -3, 3, 6, q(0x4a5480));
  piece(X, [L - 44, -5.4, L - 36, -5.4, L - 36, 5.4, L - 44, 5.4], q(0xffc040), 1.2); piece(X, [L - 36, -4, L - 4, -4, L, 0, L - 4, 4, L - 36, 4], q(mix(0x5ad0ff, 0xffffff, hot * 0.6)), 1.4); X.q(L - 35, -1.4, 31, 2.4, q(0xf0fdff)); for (let i = 0; i < 3; i++) X.q(L - 30 + i * 8, -4, 1.8, 8, q(0x3a4468));
}
/** a round lid of caps, seen flat on; fy squeezes it */
export function lidDisc(g: Gfx, x: number, y: number, r: number, a: number, fy: number, q: Tone, heat = 0) {
  g.ellipse(x, y, r + 2, (r + 2) * fy, line(q(STEEL))); g.ellipse(x, y, r, r * fy, q(STEEL)); g.ellipse(x, y, r - 2.4, (r - 2.4) * fy, q(0x3a3a5a));
  const C = r > 30 ? 9 : 5.4, n = Math.floor((r - 4) / C), c = Math.cos(a), s = Math.sin(a);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { if (Math.hypot(i, j) * C > r - 5) continue; const u = i * C, v = j * C, px = x + u * c - v * s, py = y + (u * s + v * c) * fy, k = (Math.abs(i * 7 + j * 13) + Math.abs(i * j)) % 9, col = k < 5 ? CAPS[0] : CAPS[k - 4]; const w = C * 0.42; g.poly([px - w * c + w * s, py - (w * s + w * c) * fy, px + w * c + w * s, py + (w * s - w * c) * fy, px + w * c - w * s, py + (w * s + w * c) * fy, px - w * c - w * s, py + (-w * s + w * c) * fy], q(mix(col, HOT, heat * ((k % 3) / 2)))); }
}
/** a fist of melt and crust: knuckles forward */
export function moltenFist(g: Gfx, x: number, y: number, a: number, s: number, q: Tone, hot: number) {
  const X = new Xf(g, x, y, a, Math.cos(a) >= 0 ? 1 : -1), S = (p: number[]) => p.map((n) => n * s); g.glow(x, y, 26 * s, MELTC, 0.4);
  piece(X, S([-13, -11, 6, -13, 13, -9, 14, 9, 7, 13, -12, 11]), q(mix(MELTC, HOT, hot)), 2);
  for (let i = 0; i < 4; i++) piece(X, S([5, -12 + i * 6.2, 14.6, -11 + i * 6, 15.4, -7 + i * 6, 6, -6.6 + i * 6.2]), q(i & 1 ? CRUST : CRUSTL), 0.8);
  piece(X, S([-12, -10, 2, -11.6, 3, -2, -11, -1]), q(CRUST), 0.9); piece(X, S([-11, 2, 2, 1, 2, 10, -10, 9.6]), q(CRUSTL), 0.9); piece(X, S([-4, 4, 9, 7, 7, 12, -6, 11]), q(CRUST), 0.9);
}
export const corium: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 1, n = A ? Math.sin(A.a) : 0, away = molten(e), lava = hot ? 0xffa040 : MELTC, core = hot ? 0xfff0b0 : HOT;
  const beat = Math.sin(time * 2.2);
  if (away > 0.02) {
    // run to a puddle: crust adrift on it, and a ripple towards where it is going
    const r = 44 * Math.min(1, away), v = Math.hypot(e.tx - x, e.ty - y);
    g.glow(x, y + 14, 70, lava, 0.5 * away); g.ellipse(x, y + 16, r + 2, (r + 2) * 0.46, line(q(lava))); g.ellipse(x, y + 16, r, r * 0.46, q(lava)); g.ellipse(x + Math.sin(time * 4) * 3, y + 15, r * 0.7, r * 0.3, q(core));
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + time * 0.8, X = new Xf(g, x + Math.cos(a) * r * 0.66, y + 15 + Math.sin(a) * r * 0.28, a + time); piece(X, [-5, -3, 4, -4, 6, 2, -3, 4], q(i & 1 ? CRUST : CRUSTL), 0.9); }
    for (let i = 0; i < 4; i++) { const u = (time * 1.2 + i * 0.27) % 1; g.disc(x + Math.sin(i * 5 + Math.floor(time * 1.2 + i * 0.27)) * r * 0.6, y + 15 - u * 7, 1 + 3 * Math.sin(u * Math.PI), q(core)); }
    void v; if (away > 0.98) return;
  }
  const grow = 1 - clamp(away, 0, 1), swing = A && (A.k === STAFF || A.k === VAULT), slide = A?.k === SLIDE ? A : null, vent = A?.k === VENT ? A : null, vault = A?.k === VAULT ? A : null, slab = A?.k === SLAB ? A : null;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.26 : k * 0.16 + (vault && T < -0.42 ? 0.2 * K : 0) + (slide && T < 0 ? 0.3 * K : 0) }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1);
  const fly = vault && T > -0.42 && T < 0 ? Math.sin(((T + 0.42) / 0.42) * Math.PI) * 52 : 0, prone = slide ? (T < 0 ? ease.inCubic(clamp((T + 0.12) / 0.12, 0, 1)) : 1 - clamp((T - SLIDE_T - 0.02) / 0.18, 0, 1)) : 0;
  const swell = vent ? (T < 0 ? K * 0.12 : 0.12 * Math.exp(-T * 6)) : 0, bx = x + (vent && T < 0 ? Math.sin(time * 60) * K * 1.4 : 0), by = y - 12 - Math.abs(Math.sin(m.walk)) * 3 * v + m.sq * 20 - fly + (1 - grow) * 26 + prone * 12;
  const lean = m.tilt * 0.6 + (open ? side * 0.16 : 0) + (prone ? (c >= 0 ? 1 : -1) * 1.2 * prone : 0) + (slab ? (c >= 0 ? 1 : -1) * (T < -0.3 ? -0.16 * K : 0.24) : 0) + (fly ? s * 0.4 : 0), X = new Xf(g, bx, by, lean), S = (p: number[]) => p.map((w) => w * grow * (1 + swell));
  g.ellipse(x, y + 28, 38 - fly * 0.2, 12, 0x1a0a14, 0.42, true); g.glow(bx, by, 64, lava, 0.24 + 0.05 * beat + swell * 3 + k * 0.2);
  // the rods in its back, each stuck in at its own angle
  for (const [u, w, a, L] of [[-16, -20, -2.2, 34], [6, -26, -1.45, 40], [20, -16, -0.7, 30]] as const) { if (swing && u === 6) continue; const [rx, ry] = X.pt(u * grow, w * grow); bigRod(g, rx, ry, a + lean + Math.sin(time * 2 + u) * 0.02, 2, (L + 14) * grow, q, hot * 0.4 + swell * 4); }
  // legs
  for (const d of [-1, 1]) { const ph = m.walk * 1.2 + (d > 0 ? Math.PI : 0), f: P2 = [x + d * 17 + Math.sin(ph) * 9 * v - (prone ? c * 34 * prone : 0), y + 26 - Math.max(0, Math.cos(ph)) * 8 * v - fly * 0.85 + (prone ? 2 : 0)]; curve(g, X.pt(d * 13 * grow, 14 * grow), f, d * -4, 17 * grow, 14 * grow, q(lava), 6, 0.6, time, 1.6); const F = new Xf(g, f[0], f[1], 0); piece(F, S([-10, -7, 7, -8, 12, -1, 11, 5, -11, 5]), q(CRUST), 1.6); piece(F, S([-7, -6, 4, -7, 5, -2, -8, -1]), q(CRUSTL), 0.7); }
  // arms: where the hands are
  const sh = (d: number): P2 => X.pt(d * 27 * grow, -13 * grow); let H: [P2, P2] = [[bx - 38 + Math.sin(m.walk) * 6 * v, by + 18 + Math.sin(time * 2) * 2], [bx + 38 + Math.sin(m.walk) * 6 * v, by + 18 - Math.sin(time * 2) * 2]], ang: P2 = [Math.PI * 0.6, Math.PI * 0.4], bend = 9, ends = true;
  if (open) { H = [[bx - 36, y + 24], [bx + 36, y + 24]]; } else if (k > 0) H = H.map(([a, b], i) => [a + (i ? 4 : -4) * k, b - 28 * k]) as [P2, P2];
  let staff: [number, number, number] | null = null;
  if (A?.k === STAFF) { const g0 = A.n, w = T < -0.12 ? 0 : clamp((T + 0.12) / 0.2, 0, 1), f = ease.inOutSine(w), spin = T < -0.12 ? -g0 * (1 - K) * 5 : 0, a = A.a + g0 * lerp(-STAFF_A - 0.5, STAFF_A + 0.45, f) + spin, r = 15; staff = [bx + Math.cos(a) * r, by + 4 + Math.sin(a) * r, a]; H = [-1, 1].map((d) => [staff![0] + Math.cos(a) * d * 11, staff![1] + Math.sin(a) * d * 11] as P2) as [P2, P2]; bend = 5; }
  else if (vault) { const a = -Q + s * 0.12; if (T < -0.42) { const u = clamp((T + vault.w) / 0.3, 0, 1); staff = [bx + c * 26, by - 6 - 20 * u, lerp(0.4, Q, u)]; } else { const px = lerp(vault.n, vault.x, 0.5), py = lerp(vault.v, vault.y, 0.5); staff = [px + (bx - px) * 0.7, py + (by + 14 - py) * 0.7, Math.atan2(py - by - 14, px - bx)]; } void a; H = [[staff[0] - 3, staff[1] - 6], [staff[0] + 3, staff[1] + 4]]; }
  else if (slab) { const u = T < -0.3 ? ease.outCubic(K) : 1, p = T < -0.3 ? 0 : clamp((T + 0.3) / 0.3, 0, 1); H = [-1, 1].map((d) => [bx + c * (26 + p * 20) - n * d * 15, by + 24 - 34 * u + 24 * p * p + n * (18 + p * 12) + c * d * 5] as P2) as [P2, P2]; ang = [slab.a, slab.a]; }
  else if (slide) { const b = T < 0 ? K : 0; H = [-1, 1].map((d) => (prone > 0.5 ? [bx + c * 42 - n * d * 16, by + 8 + n * 30 + c * d * 12] : [bx + d * 36 - c * 12 * b, by + 26 * b + 6])) as [P2, P2]; if (prone > 0.5) ang = [slide.a, slide.a]; }
  else if (vent) { const f = T < 0 ? K : 0; H = [[bx - lerp(46, 15, f), by - (T < 0 ? 4 + 6 * Math.sin(time * 34) * f : 26)], [bx + lerp(46, 15, f), by - (T < 0 ? 4 - 6 * Math.sin(time * 34) * f : 26)]]; }
  else if (A?.k === MELT) { ends = grow > 0.4; }
  if (grow < 0.98) H = H.map(([a, b]) => [lerp(x, a, grow), lerp(y + 14, b, grow)]) as [P2, P2];
  const arm = (i: 0 | 1) => {
    const d = i ? 1 : -1, P = curve(g, sh(d), H[i], d * bend, 15 * grow, 13 * grow, q(lava), 8, 0.8, time, 1.8), a = Math.atan2(P[5][1] - P[4][1], P[5][0] - P[4][0]);
    for (const [u, L] of [[2, 6.5], [5, 6]] as const) { const Y = new Xf(g, P[u][0], P[u][1], Math.atan2(P[u + 1][1] - P[u][1], P[u + 1][0] - P[u][0])); piece(Y, S([-L, -8.4, L - 1, -7.6, L, 1, -L + 1, 2]), q(u === 2 ? CRUSTL : CRUST), 1); }
    void a; if (ends) moltenFist(g, H[i][0], H[i][1], open ? Q : staff ? staff[2] + Q : ang[i], 0.92 * grow, q, hot);
  };
  const front = staff && Math.sin(staff[2]) > -0.3;
  if (staff && !front) bigRod(g, staff[0], staff[1], staff[2], 34, STAFF_R - 15, q, K);
  arm(s > 0 ? 0 : 1);
  // the trunk: light underneath, cold plates over it that never quite meet
  piece(X, S([-24, 20, -33, -4, -30, -24, -12, -34, 13, -34, 30, -25, 34, -4, 23, 21, 0, 26]), q(lava), 2.4); X.poly2(S([-19, 15, -26, -4, -20, -20, 0, -27, 20, -20, 26, -4, 18, 16, 0, 20]), q(mix(lava, core, 0.55 + 0.25 * beat + swell * 2)));
  const pl = (p: number[], C: number, dx: number, dy: number) => piece(new Xf(g, ...X.pt(dx * (Math.sin(time * 2.2 + dx) * 0.6 + swell * 40), dy * (Math.sin(time * 2.2 + dy) * 0.5 + swell * 40)), lean), S(p), q(C), 1.4);
  pl([-32, -6, -29, -23, -14, -32, -9, -21, -18, -7], CRUSTL, -1, -1); pl([-7, -33, 11, -33, 27, -25, 18, -17, -4, -20], CRUST, 0.3, -1); pl([30, -21, 33, -4, 27, 6, 17, -2, 20, -15], CRUSTL, 1, -0.4); pl([-31, -1, -19, -3, -15, 9, -23, 18], CRUST, -1, 0.5); pl([25, 9, 21, 20, 4, 25, 6, 15], CRUSTL, 0.8, 1); pl([-19, 20, -11, 13, 1, 17, 0, 25], CRUST, -0.4, 1);
  // the lid that grew into its breast
  { const [lx, ly] = X.pt(2 * grow, -3 * grow); g.glow(lx, ly, 34, core, 0.4 + swell * 4); lidDisc(g, lx, ly, 14.5 * grow, lean + 0.3, 0.96, q, 0.3 + 0.3 * beat + hot * 0.3); }
  // what stands in for a head: an open throat of a chimney
  { const Y = new Xf(g, ...X.pt(0, -33 * grow), lean); piece(Y, S([-11, 4, -9, -7, -3, -4, 2, -8, 8, -5, 12, 4]), q(CRUST), 1.6); Y.poly2(S([-6, 2, -5, -3, 0, -1, 6, -3, 7, 2]), q(core)); if (!open) for (let i = 0; i < 4; i++) { const u = (time * (1.1 + swell * 6) + i * 0.25) % 1, [fx, fy] = Y.pt(Math.sin(i * 4 + time * 3) * 4, -6 - u * (16 + k * 12 + swell * 80)); g.disc(fx, fy, 3.6 * (1 - u) * grow, i & 1 ? core : lava, 0.9 * (1 - u)); } }
  const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-24, -14], [22, -10], [-22, 8], [20, 14], [8, -28]][i], Z = new Xf(g, ...X.pt(u * grow, w * grow), 0.7 + i); Z.poly2([-8, 0, -1, -2.6, 8, -0.6, 1, 2.4], q(core)); }
  if (staff && front) bigRod(g, staff[0], staff[1], staff[2], 34, STAFF_R - 15, q, K);
  arm(s > 0 ? 1 : 0);
  if (!open) for (let i = 0; i < 4; i++) { const u = (time * 0.7 + i * 0.27) % 1, [dx, dy] = X.pt([-26, 24, -12, 14][i] * grow, 16 * grow); g.beam(dx, dy + u * 16, dx, dy + u * 16 + 3, 2.4 * (1 - u * 0.4) * grow, core); }
  if (away <= 0.02) coat(g, e, x, y - 12 - fly, 72, hot ? 0xffd070 : 0xffa040, time, open);
  if (open) stars(g, x, y - 62, time);
};

// ---------------- the hand ----------------
const SKIN = 0xe0a494, SKIND = 0xb06e74, NAIL = 0xf6e6d8;
export interface Grip { curl: number[]; spread: number; /** how far the thumb stands off, 0..1 */ thumb: number; /** length of the first finger */ long?: number }
/** a hand lying along a: seen from its back. fy under 1 turns it on edge */
export function hand(g: Gfx, x: number, y: number, a: number, s: number, H: Grip, q: Tone, time: number, hot: number, flip = 1, thin = 1) {
  const X = new Xf(g, x, y, a, flip), P = (p: number[]) => p.map((n, i) => (i & 1 ? n * s * thin : n * s)), w = (n: number) => n * s;
  // the wrist: bone, and vessels that still look for something to feed
  for (let i = 0; i < 4; i++) { const v = (i - 1.5) * 8 * thin, o = X.pt(w(-24), w(v)), t = X.pt(w(-42 - (i % 2) * 7), w(v * 1.5 + Math.sin(time * 3 + i * 1.7) * 5)); curve(g, o, t, Math.sin(time * 2.6 + i) * 5 * s, w(4.6), w(2.2), q(i & 1 ? 0xe04a5c : 0x9a2a58), 6, 1, time, 1); }
  piece(X, P([-34, -6, -31, -8, -22, -7, -22, 7, -30, 8, -33, 3, -31, 0]), q(NAIL), 1.4);
  const finger = (bx: number, by: number, ang: number, L: number, curl: number, wd: number) => {
    // seen from above a bent finger is a short one, with its knuckle high
    let p: P2 = [bx, by]; const seg = [0.42, 0.33, 0.25], f = [1 - curl * 0.5, 1 - curl * 0.86, 1 - curl * 0.95], J: P2[] = [p];
    for (let i = 0; i < 3; i++) { const b = ang * (1 - i * 0.24); p = [p[0] + Math.cos(b) * L * seg[i] * f[i], p[1] + Math.sin(b) * L * seg[i] * f[i]]; J.push(p); }
    const W = J.map(([u, v]) => X.pt(w(u), w(v * thin))), wt = [wd, wd * 0.94, wd * 0.8];
    for (let i = 0; i < 3; i++) g.beam(...W[i], ...W[i + 1], w(wt[i]) * (0.55 + thin * 0.45) + 3.2, line(q(SKIN)));
    for (let i = 2; i >= 0; i--) { g.beam(...W[i], ...W[i + 1], w(wt[i]) * (0.55 + thin * 0.45), q(i === 1 ? mix(SKIN, SKIND, 0.35) : SKIN)); }
    for (let i = 1; i < 3; i++) if (curl < 0.6 || i === 1) { const K = new Xf(g, ...W[i], X.ang + ang * flip); K.q(-1.8 * s, -wd * 0.4 * s * thin, 3.6 * s, wd * 0.8 * s * thin, q(mix(SKIN, 0xffffff, 0.35))); }
    if (curl < 0.6) { const b = Math.atan2(W[3][1] - W[2][1], W[3][0] - W[2][0]), N = new Xf(g, ...W[3], b); piece(N, [-3 * s, -wd * 0.36 * s * thin, 3 * s, -wd * 0.34 * s * thin, 7.6 * s, 0, 3 * s, wd * 0.34 * s * thin, -3 * s, wd * 0.36 * s * thin], q(NAIL), 0.9); }
  };
  const T = lerp(0.25, 1.05, H.thumb); if (thin > 0.4) finger(-6, -17, -T, 38 - 14 * (H.curl[4] ?? 0), (H.curl[4] ?? 0) * 0.5, 11);
  const base: P2[] = [[17, -14], [20, -4.6], [19, 5], [14, 13.6]], len = [38 * (H.long ?? 1), 43, 40, 31];
  for (let i = 3; i >= 0; i--) finger(base[i][0], base[i][1], (i - 1.4) * H.spread, len[i], H.curl[i], i === 3 ? 8.4 : 9.8);
  piece(X, P([-25, -12, -10, -20, 12, -19.6, 21, -14, 23, 4, 17, 17, -8, 19, -25, 12]), q(SKIN), 2.2); X.poly2(P([-24, 4, 20, 6, 16, 16, -8, 18, -24, 11]), q(mix(SKIN, SKIND, 0.6))); X.poly2(P([-22, -11, -9, -18.6, 11, -18.2, 18, -14, -20, -7]), q(mix(SKIN, 0xffffff, 0.34)));
  // tendons over the back of it, with light in the cracks between
  for (let i = 0; i < 4; i++) { X.g.beam(...X.pt(w(-17), w((i - 1.5) * 4 * thin)), ...X.pt(w(15), w((i - 1.5) * 9 * thin)), 2.2 * s, q(mix(SKIN, 0xffffff, 0.28))); }
  const lit = hot ? 0xffe070 : 0xff9a50; for (const p of [[-14, -4, -6, -7, 0, -3, 6, -6], [-8, 8, -1, 5, 6, 9, 13, 5]]) for (let i = 0; i + 3 < p.length; i += 2) X.g.beam(...X.pt(w(p[i]), w(p[i + 1] * thin)), ...X.pt(w(p[i + 2]), w(p[i + 3] * thin)), 1.6 * s, q(lit));
  for (let i = 0; i < 4; i++) { const K = new Xf(g, ...X.pt(w(base[i][0]), w(base[i][1] * thin)), a), r = w(4.6) * (1 + H.curl[i] * 0.2); K.q(-r - 1, (-r - 1) * thin, r * 2 + 2, (r * 2 + 2) * thin, line(q(SKIN))); K.q(-r, -r * thin, r * 2, r * 2 * thin, q(mix(SKIN, 0xffffff, 0.24))); K.q(-r, -r * thin, r * 2, 1.4 * s, q(0xfff0e4)); }
  // a cuff off some machine, bolted round the wrist
  piece(X, P([-28, -14, -19, -16, -19, 16, -28, 14]), q(STEEL), 1.6); X.q(w(-28), w(-14 * thin), w(9), 1.6 * s, q(0xe0e8ff)); for (let i = 0; i < 4; i++) X.q(w(-26), w((-11 + i * 6.4) * thin), w(4.4), w(4 * thin), q(CAPS[(i + 1) % 5]));
}
const FIST: Grip = { curl: [1, 1, 1, 1, 0.8], spread: 0.02, thumb: 0.05 };
export const manus: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 1, n = A ? Math.sin(A.a) : 0, F = c >= 0 ? 1 : -1;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.3 : k * 0.18 }), v = clamp(Math.hypot(m.vx, m.vy) / 50, 0, 1);
  g.ellipse(x, y + 24, 38, 12, 0x140a18, 0.42, true); g.glow(x, y - 8, 60, 0xff8a7a, 0.16 + k * 0.2);
  const shine = () => { coat(g, e, x, y - 8, 70, hot ? 0xffc070 : 0xff9a8a, time, open); };
  if (A && A.k === FLICK) {
    const f = T < 0 ? ease.outCubic(clamp(K * 1.5, 0, 1)) : 1, go = T < 0 ? 0 : Math.exp(-T * 5), jit = T < 0 && K > 0.5 ? Math.sin(time * 70) * 1.2 : 0, big = A.v > 20 ? 1 : 0;
    hand(g, x - c * 14 * f + c * 16 * go + jit, y - 12 - n * 8, A.a, 1.18, { curl: T < 0 ? [f, big ? f : 0.25, 0.75, 0.85, 0.9] : [0, big ? 0 : 0.2, 0.7, 0.8, 0.1], spread: 0.1, thumb: T < 0 ? 0.04 : 0.6, long: T < 0 ? 1 : 1 + go * 1.1 }, q, time, hot, F); return shine();
  }
  if (A && (A.k === PUNCH || A.k === UPPER)) {
    if (A.k === PUNCH) { const f = T < 0 ? ease.outCubic(K) : 0; for (let i = 3; i > 0 && T >= 0 && T < PUNCH_T; i--) { const X = new Xf(g, x - c * i * 22, y - 8 - n * i * 22, A.a); X.q(-26, -20, 52, 40, 0xffb0a0, 0.3 - i * 0.07); } hand(g, x - c * 24 * f + (T < 0 && K > 0.5 ? Math.sin(time * 70) * 1.2 : 0), y - 9 - n * 20 * f, A.a, 1.24, FIST, q, time, hot, F); }
    else { const up = T < 0 ? 0 : ease.outCubic(clamp(T / 0.1, 0, 1)) * (1 - ease.inOutSine(clamp((T - 0.16) / 0.3, 0, 1))), f = ease.inOutSine(clamp(K * 1.8, 0, 1)), X0 = T < 0 ? lerp(x, A.x, f) : lerp(A.x, x, clamp((T - 0.2) / 0.3, 0, 1)), Y0 = T < 0 ? lerp(y, A.y, f) : lerp(A.y, y, clamp((T - 0.2) / 0.3, 0, 1)); hand(g, X0, Y0 + 14 * f - 58 * up, -Q + F * 0.12, 1.24, FIST, q, time, hot, F); }
    return shine();
  }
  if (A && (A.k === CHOP || A.k === TOPPLE)) {
    const z = 1.62, u = 34;
    if (A.k === CHOP) { const f = ease.outCubic(clamp(K * 1.5, 0, 1)), go = T < 0 ? ease.inCubic(clamp((T + 0.1) / 0.1, 0, 1)) : 1, h = 56 * f * (1 - go), r = A.a - F * 0.5 * f * (1 - go), back = clamp((T - 0.62) / 0.3, 0, 1); hand(g, x + Math.cos(r) * u * lerp(0.4, 1, go) * (1 - back), y - 6 - h + Math.sin(r) * u * lerp(0.4, 1, go) * (1 - back), r, lerp(1.2, z, Math.max(f, go)) - back * 0.4, { curl: [0, 0, 0, 0, 0.3], spread: 0.015, thumb: 0 }, q, time, hot, F, 0.42); }
    else { const f = T < 0 ? ease.inCubic(K) : 1, b = clamp((T - 0.14) / 0.24, 0, 1), o = 30 * f * A.n, lift = T < 0 ? Math.sin(K * Math.PI) * 10 : 0; hand(g, x + c * u - n * o, y - 6 - lift + n * u + c * o, A.a, z - b * 0.4, { curl: [0, 0, 0, 0, 0], spread: 0.05 + 0.14 * f, thumb: 0.7 * f }, q, time, hot, A.n * -1, lerp(0.42, 1.28, f)); void PALM_L; }
    return shine();
  }
  if (A?.k === SNAPS) {
    const f = Math.exp(-A.t * 6), a = -Q + F * (0.3 + 0.2 * f); hand(g, x + F * 4, y - 22 - f * 8, a, 1.18, { curl: [0.05, 0.1 + 0.85 * f, 0.9, 0.95, 0.5 * f], spread: 0.16, thumb: 0.1 + 0.5 * (1 - f), long: 1.05 }, q, time, hot, F);
    if (f > 0.4) { const X = new Xf(g, x + F * 4, y - 22, a, F), o = X.pt(48, -14); g.glow(o[0], o[1], 26 * f, 0xffe0a0, 0.9 * f); for (let i = 0; i < 4; i++) { const b = i * Q + 0.6; g.beam(o[0] + Math.cos(b) * 5, o[1] + Math.sin(b) * 5, o[0] + Math.cos(b) * 14 * f, o[1] + Math.sin(b) * 14 * f, 2, 0xffffff, f); } }
    return shine();
  }
  if (A?.k === CLENCH) {
    // up on its fingertips over its prey; they dig in, and it makes a fist
    const f = ease.inOutSine(clamp((A.t - 0.1) / 0.34, 0, 1)), shut = T < -0.1 ? 0 : clamp((T + 0.1) / 0.1, 0, 1) ** 2, away = clamp((T - 0.12) / 0.2, 0, 1), X0 = lerp(x, A.x, f), Y0 = lerp(y, A.y, f), top = Y0 - 58 + shut * 24, D: { p: P2; a: number }[] = [];
    // never one straight down the front: what is under it must be seen
    for (const a of [-1.66, 3.5, -0.32, 2.26, 0.92]) { const r = lerp(lerp(30, A.n, f), 16, shut); D.push({ a, p: [X0 + Math.cos(a) * r, Y0 + Math.sin(a) * r * 0.86 - away * 20] }); }
    const one = ({ p, a }: { p: P2; a: number }) => {
      // four bones to a finger, thick at the root; the knuckle stands high and out, the tip digs straight down
      const cs = Math.cos(a), sn = Math.sin(a), o: P2 = [X0 + cs * 19, top + 4 + sn * 9], h = lerp(12, 20, f) * (1 - shut * 0.5), kn: P2 = [lerp(o[0], p[0], 0.62) + cs * (15 - shut * 8), top - h * 0.5 + sn * 22], md: P2 = [lerp(kn[0], p[0], 0.46) + cs * 7, lerp(kn[1], p[1], 0.5)], S: [P2, P2, number][] = [[o, kn, 15], [kn, md, 13], [md, p, 10]];
      for (const [u, w, z] of S) g.beam(...u, ...w, z + 3.4, line(q(SKIN)));
      for (const [u, w, z] of S) { g.beam(...u, ...w, z, q(z === 13 ? mix(SKIN, SKIND, 0.3) : SKIN)); g.beam(u[0] - 1.6, u[1] - z * 0.24, w[0] - 1.6, w[1] - z * 0.24, z * 0.3, q(mix(SKIN, 0xffffff, 0.3)), 0.8); }
      for (const [w, z] of [[kn, 7.4], [md, 5.4]] as const) { const N = new Xf(g, ...w, Math.atan2(p[1] - w[1], p[0] - w[0])); N.q(-z * 0.6 - 1, -z - 1, z * 1.2 + 2, z * 2 + 2, line(q(SKIN))); N.q(-z * 0.6, -z, z * 1.2, z * 2, q(mix(SKIN, 0xffffff, 0.3))); }
      const b = Math.atan2(p[1] - md[1], p[0] - md[0]), N = new Xf(g, ...p, b); piece(N, [-7, -4.4, 2, -4, 9, 0, 2, 4, -7, 4.4], q(NAIL), 1.2); g.ellipse(p[0], p[1] + 5, 8, 3, 0x140a18, 0.5, true);
    };
    D.sort((u, w) => u.p[1] - w.p[1]); for (const d of D) if (Math.sin(d.a) < 0) one(d);
    const X = new Xf(g, X0, top, 0), lit = hot ? 0xffe070 : 0xff9a50; piece(X, [-28, 8, -31, -6, -18, -18, 18, -18, 31, -6, 28, 8, 12, 15, -12, 15], q(SKIN), 2.4); X.poly2([-27, 7, 27, 7, 12, 13.6, -12, 13.6], q(mix(SKIN, SKIND, 0.75))); X.poly2([-28, -6, -17, -16.4, 17, -16.4, 28, -6], q(mix(SKIN, 0xffffff, 0.34)));
    for (const p of [[-20, -3, -10, -8, -2, -2, 8, -7, 19, -2], [-12, 7, -3, 2, 6, 8, 15, 3]]) for (let i = 0; i + 3 < p.length; i += 2) g.beam(...X.pt(p[i], p[i + 1]), ...X.pt(p[i + 2], p[i + 3]), 2, q(lit));
    for (let i = 0; i < 4; i++) { const o = X.pt((i - 1.5) * 7, -27), t = X.pt((i - 1.5) * 13 + Math.sin(time * 3 + i) * 5, -42 - (i % 2) * 6); curve(g, o, t, Math.sin(time * 2.6 + i) * 5, 5, 2.2, q(i & 1 ? 0xe04a5c : 0x9a2a58), 6, 1, time, 1); }
    piece(X, [-8, -20, 8, -20, 7, -33, 1, -29, -7, -34], q(NAIL), 1.2); piece(X, [-16, -15, 16, -15, 15, -25, -15, -25], q(STEEL), 1.6); X.q(-14, -24.4, 28, 2, q(0xe0e8ff)); for (let i = 0; i < 4; i++) X.q(-12.4 + i * 6.6, -21, 4.6, 4.4, q(CAPS[(i + 1) % 5]));
    for (const d of D) if (Math.sin(d.a) >= 0) one(d);
    return;
  }
  // walking: a spider with five legs. The wrist stands up behind
  const up = open ? 6 : 26 + k * 8 + Math.sin(time * 2.4) * 1.6 - m.sq * 10, px = x - side * 4 + (k > 0.5 ? Math.sin(time * 60) * k : 0), py = y - up + 4 - Math.abs(Math.sin(m.walk)) * 2 * v, X = new Xf(g, px, py, m.tilt * 0.8 - side * 0.12 + (open ? side * 0.3 : 0) - side * k * 0.24);
  const L = [[34, 20, 0], [21, 27, 1], [3, 30, 2], [-16, 27, 3], [-33, 13, 4]] as const;
  const legF = ([u, w, i]: readonly [number, number, number]) => { const ph = m.walk * 1.5 + i * 2.4, d = s, t: P2 = [x + d * u * (open ? 1.36 : 1.12) + Math.sin(ph) * 7 * v, y + w - Math.max(0, Math.cos(ph)) * 9 * v - (k > 0 && i < 2 ? 22 * k : 0)], o = X.pt(d * u * 0.62, 6), kn: P2 = open ? [(o[0] + t[0]) / 2, Math.max(o[1], t[1]) - 6] : [x + d * u * 1.16, py - 8 + w * 0.3 - (k > 0 && i < 2 ? 14 * k : 0)], z = i === 4 ? 12 : 10.4;
    g.beam(...o, ...kn, z + 3.4, line(q(SKIN))); g.beam(...kn, ...t, z * 0.86 + 3.4, line(q(SKIN))); g.beam(...o, ...kn, z, q(mix(SKIN, 0xffffff, 0.12))); g.beam(...kn, ...t, z * 0.86, q(SKIN)); g.disc(...kn, z * 0.58, q(mix(SKIN, 0xffffff, 0.34))); const b = Math.atan2(t[1] - kn[1], t[0] - kn[0]), N = new Xf(g, ...t, b); piece(N, [-5, -3.6, 2, -3.4, 8, 0, 2, 3.4, -5, 3.6], q(NAIL), 1); };
  legF(L[2]); legF(L[3]);
  // wrist
  { const o = X.pt(-s * 20, -8), a = -Q - s * 0.7 + Math.sin(time * 1.6) * 0.05, W = new Xf(g, ...o, a, s); for (let i = 0; i < 4; i++) { const r = W.pt(20, (i - 1.5) * 6), t = W.pt(36 + (i % 2) * 6, (i - 1.5) * 9 + Math.sin(time * 3 + i * 1.7) * 6); curve(g, r, t, Math.sin(time * 2.6 + i) * 5, 5, 2.2, q(i & 1 ? 0xe04a5c : 0x9a2a58), 6, 1, time, 1); } piece(W, [12, -6, 26, -7, 30, -3, 27, 0, 31, 4, 25, 7, 12, 6], q(NAIL), 1.4); piece(W, [-8, -15, 14, -13, 14, 13, -8, 15], q(SKIN), 2.2); piece(W, [8, -15, 17, -14, 17, 14, 8, 15], q(STEEL), 1.6); for (let i = 0; i < 4; i++) W.q(10, -11 + i * 6.2, 4.6, 4, q(CAPS[(i + 1) % 5])); }
  piece(X, [-s * 30, 4, -s * 26, -12, -s * 6, -18, s * 18, -15, s * 28, -4, s * 27, 8, s * 6, 15, -s * 20, 13], q(SKIN), 2.4); X.poly2([-s * 28, 4, s * 26, 7, s * 6, 13.6, -s * 20, 12], q(mix(SKIN, SKIND, 0.75))); X.poly2([-s * 24, -11, -s * 6, -16.6, s * 17, -13.6, s * 24, -5, -s * 24, -5], q(mix(SKIN, 0xffffff, 0.34)));
  { const lit = hot ? 0xffe070 : 0xff9a50, b = 0.7 + 0.3 * thump(time); for (const p of [[-18, -2, -9, -6, -2, -1, 6, -5, 14, -1], [-10, 6, -2, 3, 5, 8, 13, 4]]) for (let i = 0; i + 3 < p.length; i += 2) g.beam(...X.pt(s * p[i], p[i + 1]), ...X.pt(s * p[i + 2], p[i + 3]), 2.2 * b + hot, q(lit)); }
  const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-16, -9], [12, -8], [-6, 8], [18, 3], [0, -13]][i], Z = new Xf(g, ...X.pt(u, w), 0.7 + i); piece(Z, [-7, 0, -1, -2.4, 7, -0.6, 1, 2.2], q(0x7a2048), 0.7); }
  legF(L[4]); legF(L[1]); legF(L[0]);
  shine();
  if (open) stars(g, x, y - 46, time);
};
