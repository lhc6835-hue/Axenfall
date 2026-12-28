// The two that get out of the reactor before its heart does: a giant of melted core with a lid grown into its breast and the
// control rods still stuck in its back; and a hand, torn off something that must have been far larger, walking on its fingers.
// What they do with their limbs is read off the blow that is on its way (blows.ts, fission.ts).
import type { Enemy } from './enemies';
import { glide, near, poseKey, soft } from './supple';
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { doing, type P2 } from './blows';
import type { Body } from './boss';
import { coat, rigOf, stars } from './figures';
import { BONE as OS, CRUST as ROCK, Flesh, MEAT, METAL, SKIN as HIDE, along, girth, mass, type Part } from './flesh';
import { CHOP, CLENCH, FLICK, MELT, PALM_L, PUNCH, PUNCH_T, SLAB, SLIDE, SLIDE_T, SNAPS, STAFF, STAFF_A, STAFF_R, TOPPLE, UPPER, VAULT, VENT } from './fission';
import { molten } from './reactors';
import { line, piece, sideOf, toned, type Tone } from './ruinsBoss';
import { thump } from './thump';

const Q = Math.PI / 2, INK = 0x180a24;
/** a body-part's own frame: how far along, how far across -> where that is */
const frame = (x: number, y: number, a: number, s = 1, fy = 1) => { const c = Math.cos(a), n = Math.sin(a); return (u: number, v: number): P2 => [x + (u * c - v * fy * n) * s, y + (u * n + v * fy * c) * s]; };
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
/** a fist of melt under a cracking crust: knuckles forward */
function slag(F: Flesh, x: number, y: number, a: number, s: number, hot: number, lava: number) {
  const P = frame(x, y, a, s, Math.cos(a) >= 0 ? 1 : -1), o: Part = { m: ROCK, k: 5 * s, lit: lava, hot: 0.25 + hot * 0.5 };
  F.blob(...P(0, 0), 15 * s, 13.4 * s, a, CRUST, o); for (let i = 3; i >= 0; i--) F.tube([P(4, -10 + i * 6.6), P(12, -10.4 + i * 6.8), P(15, -8 + i * 6)], [4.4 * s, 4.8 * s, 3.6 * s], i & 1 ? CRUST : CRUSTL, { ...o, k: 2, over: 0.8, root: 4 }); F.tube([P(-4, 10), P(5, 14), P(12, 9)], [5 * s, 4.6 * s, 3 * s], CRUSTL, { ...o, k: 3 });
}
export function moltenFist(g: Gfx, x: number, y: number, a: number, s: number, q: Tone, hot: number) { mass(g, q, (F) => slag(F, x, y, a, s, hot, MELTC), { rim: HOT }); g.glow(x, y, 26 * s, MELTC, 0.3); }
export const corium: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 1, n = A ? Math.sin(A.a) : 0, away = molten(e), lava = hot ? 0xffa040 : MELTC, core = hot ? 0xfff0b0 : HOT;
  const beat = Math.sin(time * 2.2), key = poseKey(e, A, s);
  if (away > 0.02) {
    // run to a puddle: crust adrift on it, and a ripple towards where it is going
    const r = 44 * Math.min(1, away), v = Math.hypot(e.tx - x, e.ty - y);
    g.glow(x, y + 14, 70, lava, 0.5 * away); g.ellipse(x, y + 16, r + 2, (r + 2) * 0.46, line(q(lava))); g.ellipse(x, y + 16, r, r * 0.46, q(lava)); g.ellipse(x + Math.sin(time * 4) * 3, y + 15, r * 0.7, r * 0.3, q(core));
    mass(g, q, (F) => { for (let i = 0; i < 7; i++) { const a = i * 0.9 + time * 0.8; F.blob(x + Math.cos(a) * r * 0.66, y + 15 + Math.sin(a) * r * 0.28, 7 + (i % 3) * 2, 4 + (i % 2), Math.sin(a + time) * 0.3, i & 1 ? CRUST : CRUSTL, { m: ROCK, k: 4, lit: lava, hot: 0.5 }); } }, { rim: core }, { e, id: 2, key: '', t: time, x, y });
    for (let i = 0; i < 4; i++) { const u = (time * 1.2 + i * 0.27) % 1; g.disc(x + Math.sin(i * 5 + Math.floor(time * 1.2 + i * 0.27)) * r * 0.6, y + 15 - u * 7, 1 + 3 * Math.sin(u * Math.PI), q(core)); }
    void v; if (away > 0.98) return;
  }
  const grow = 1 - clamp(away, 0, 1), swing = A && (A.k === STAFF || A.k === VAULT), slide = A?.k === SLIDE ? A : null, vent = A?.k === VENT ? A : null, vault = A?.k === VAULT ? A : null, slab = A?.k === SLAB ? A : null;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.26 : k * 0.16 + (vault && T < -0.42 ? 0.2 * K : 0) + (slide && T < 0 ? 0.3 * K : 0) }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1);
  const fly = vault && T > -0.42 && T < 0 ? Math.sin(((T + 0.42) / 0.42) * Math.PI) * 52 : 0, prone = slide ? (T < 0 ? ease.inCubic(clamp((T + 0.12) / 0.12, 0, 1)) : 1 - clamp((T - SLIDE_T - 0.02) / 0.18, 0, 1)) : 0;
  const swell = vent ? (T < 0 ? K * 0.12 : 0.12 * Math.exp(-T * 6)) : 0, bx = x + (vent && T < 0 ? Math.sin(time * 60) * K * 1.4 : 0), by = y - 12 - Math.abs(Math.sin(m.walk)) * 3 * v + m.sq * 20 - fly + (1 - grow) * 26 + prone * 12;
  const lean = glide(e, 'lean', key, time, [60 * (m.tilt * 0.6 + (open ? side * 0.16 : 0) + (prone ? (c >= 0 ? 1 : -1) * 1.2 * prone : 0) + (slab ? (c >= 0 ? 1 : -1) * (T < -0.3 ? -0.16 * K : 0.24) : 0) + (fly ? s * 0.4 : 0))])[0] / 60, X = new Xf(g, bx, by, lean), S = (p: number[]) => p.map((w) => w * grow * (1 + swell));
  g.ellipse(x, y + 28, 38 - fly * 0.2, 12, 0x1a0a14, 0.42, true); g.glow(bx, by, 64, lava, 0.24 + 0.05 * beat + swell * 3 + k * 0.2);
  // the rods in its back, each stuck in at its own angle
  for (const [u, w, a, L] of [[-16, -20, -2.2, 34], [6, -26, -1.45, 40], [20, -16, -0.7, 30]] as const) { if (u === 6) continue; const [rx, ry] = X.pt(u * grow, w * grow); bigRod(g, rx, ry, a + lean + Math.sin(time * 2 + u) * 0.02, 2, (L + 14) * grow, q, hot * 0.4 + swell * 4); }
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
  { const V = glide(e, 'fists', key, time, [H[0][0] - x, H[0][1] - y, H[1][0] - x, H[1][1] - y]); H = [[x + V[0], y + V[1]], [x + V[2], y + V[3]]]; }
  const heat = 0.14 + 0.08 * beat + hot * 0.14 + swell * 3 + (k > 0 ? k * 0.2 : 0), rock: Part = { m: ROCK, k: 9 * grow, lit: lava, hot: heat }, at = (u: number, w: number) => X.pt(u * grow * (1 + swell), w * grow * (1 + swell)), R = (n: number) => n * grow * (1 + swell);
  const arm = (F: Flesh, i: 0 | 1, over: number) => {
    const d = i ? 1 : -1, P = along(sh(d), H[i], d * bend, 8, 0.8, time); F.tube(P, girth(8, 13, 10, 7, 10.4, 9).map((w) => w * grow), [CRUST, CRUSTL], { ...rock, k: 8 * grow, over, root: 12, hot: heat + 0.14 });
    F.tube([P[4], P[4]].map(([u, w], j) => [u + d * 6 * j * grow, w - 9 * j * grow] as P2), [5 * grow, 0.6], CRUST, { ...rock, k: 4 });
    if (ends) slag(F, H[i][0], H[i][1], open ? Q : held ? staff![2] + Q : ang[i], 0.98 * grow, hot, lava);
  };
  // the middle rod: in its back, or in its hands, and on the way from one to the other
  const back = X.pt(6 * grow, -26 * grow), V = glide(e, 'staff', key, time, staff ? [staff[0] - x, staff[1] - y, near(e, 'staff', staff[2]) * 40, 34, STAFF_R - 15] : [back[0] - x, back[1] - y, near(e, 'staff', -1.45 + lean + Math.sin(time * 2 + 6) * 0.02) * 40, 2, 54 * grow]), held = !!staff; staff = [x + V[0], y + V[1], V[2] / 40];
  const front = held && Math.sin(staff[2]) > -0.3;
  if (!front && grow > 0.1) bigRod(g, staff[0], staff[1], staff[2], V[3], V[4], q, held ? K : hot * 0.4 + swell * 4);
  mass(g, q, (F) => {
    // legs like two pillars that ran and set again
    for (const d of [-1, 1]) { const ph = m.walk * 1.2 + (d > 0 ? Math.PI : 0), f: P2 = [x + d * 19 + Math.sin(ph) * 9 * v - (prone ? c * 34 * prone : 0), y + 26 - Math.max(0, Math.cos(ph)) * 8 * v - fly * 0.85 + (prone ? 2 : 0)]; F.tube(along(at(d * 13, 10), f, d * -4, 5), girth(5, 13, 9, 11).map(R), [CRUST, CRUSTL], { ...rock, k: 7 }); F.blob(f[0] + d * 2, f[1] + 1, R(14), R(6), 0, CRUST, { ...rock, k: 5 }); }
    arm(F, 0, 0);
    // the trunk: a slope of it, thick over the shoulders and hunched forward
    F.blob(...at(0, 8), R(24), R(19), lean, CRUST, rock); F.blob(...at(0, -12), R(31), R(20), lean, CRUSTL, rock);
    for (const [u, w, rx, ry, a] of [[-23, -19, 16, 14, -0.4], [24, -17, 15, 13, 0.4], [-6, -27, 14, 10, -0.1]] as const) F.blob(...at(u, w), R(rx), R(ry), lean + a, mix(CRUSTL, 0xffffff, 0.05), { ...rock, k: 7 });
    for (const [u, w, a, L] of [[-31, -26, -2.3, 16], [-22, -30, -1.95, 11], [30, -25, -0.8, 14], [36, -14, -0.3, 11], [14, -31, -1.25, 9]] as const) { const o = at(u * 0.86, w * 0.86), b = a + lean; F.tube([o, [o[0] + Math.cos(b) * L * grow, o[1] + Math.sin(b) * L * grow], [o[0] + Math.cos(b) * L * 1.7 * grow, o[1] + Math.sin(b) * L * 1.7 * grow]], [8 * grow, 5 * grow, 0.6], [CRUST, mix(CRUST, INK, 0.3)], { ...rock, k: 6 }); }
    // what stands in for a head: a throat of a chimney, sunk between the shoulders
    F.tube([at(0, -26), at(s * 3, -37)], [R(12), R(9.6)], CRUST, { ...rock, k: 7, over: 0.5 }); F.blob(...at(s * 3, -40), R(7), R(3.6), lean, core, { m: 8, k: 0.8, over: 1, round: 0 });
    // it has torn where it bends, and light stands in the tears
    { const w = grow * (1 + swell * 6); F.gash([at(-27, -8), at(-19, 1), at(-20, 10), at(-9, 20), at(-7, 27)], [0.5, 2.4, 3, 3.4, 0.5].map((n) => n * w), core, 3, 1, lava); F.gash([at(-19, 9), at(-28, 13)], [2 * w, 0.4], core, 2.4, 1, lava); F.gash([at(15, 9), at(17, 18), at(12, 25)], [0.5, 2.2 * w, 0.5], core, 2.4, 1, lava); F.gash([at(16, -34), at(19, -25), at(28, -18)], [0.4, 1.9 * w, 0.4], core, 2.4, 1, lava); }
    // the lid it lay under has grown into its breast: its caps glow with it
    { const n = 2, C = 5.2; F.blob(...at(2, -5), R(15), R(14), lean, STEEL, { m: METAL, k: 2, over: 1 }); F.blob(...at(2, -5), R(12), R(11), lean, 0x3a3a5a, { m: 8, k: 0.8, over: 1, round: 0.3 }); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) < 2.3) { const kk = (Math.abs(i * 7 + j * 13) + Math.abs(i * j)) % 9, [px, py] = at(2 + i * C, -5 + j * C * 0.94); F.slab(px, py, lean, [-1.9, -1.9, 1.9, -1.9, 1.9, 1.9, -1.9, 1.9].map((w) => w * grow), mix(CAPS[kk < 5 ? 0 : kk - 4], HOT, (0.3 + 0.3 * beat + hot * 0.3) * ((kk % 3) / 2)), { m: METAL, k: 0.6, rd: 0.2, bev: 1.2, over: 1 }); } }
    for (const [a, w] of [[0.9, 7], [2.5, 6], [3.9, 7.4], [5.6, 5]] as const) F.blob(...at(2 + Math.cos(a) * 16, -5 + Math.sin(a) * 15), R(w), R(w * 0.7), a + Q, CRUSTL, { ...rock, k: 3, over: 0.7 });
    arm(F, 1, 1);
    const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-27, -16], [25, -12], [-20, 8], [19, 14], [10, -27]][i]; F.gash([at(u - 6, w - 5), at(u, w), at(u + 6, w + 6)], [0.4, 2.6, 0.4], core, 2.4, 1, lava); }
  }, { rim: lava }, { e, key, t: time, x, y });
  g.glow(...at(2, -5), 30, core, 0.2 + swell * 4);
  if (!open) { const Y = new Xf(g, ...at(s * 3, -40), lean); for (let i = 0; i < 6; i++) { const u = (time * (1.1 + swell * 6) + i / 6) % 1, [fx, fy] = Y.pt(Math.sin(i * 4 + time * 3) * 5 * (1 - u), -u * (20 + k * 12 + swell * 80)); g.disc(fx, fy, 4.6 * (1 - u) * grow, i & 1 ? core : lava, 0.9 * (1 - u)); } }
  if (front) bigRod(g, staff[0], staff[1], staff[2], V[3], V[4], q, K);
  if (held) mass(g, q, (F) => arm(F, 1, 0), { rim: lava });
  if (!open) for (let i = 0; i < 4; i++) { const u = (time * 0.7 + i * 0.27) % 1, [dx, dy] = X.pt([-26, 24, -12, 14][i] * grow, 16 * grow); g.beam(dx, dy + u * 16, dx, dy + u * 16 + 3, 2.4 * (1 - u * 0.4) * grow, core); }
  if (away <= 0.02) coat(g, e, x, y - 12 - fly, 72, hot ? 0xffd070 : 0xffa040, time, open);
  if (open) stars(g, x, y - 62, time);
};

// ---------------- the hand ----------------
const SKIN = 0xe0a494, SKIND = 0xb06e74, NAIL = 0xf6e6d8;
export interface Grip { curl: number[]; spread: number; /** how far the thumb stands off, 0..1 */ thumb: number; /** length of the first finger */ long?: number }
const VEIN = 0x7a3a78;
/** vessels out of a torn wrist, still looking for something to feed */
function torn(F: Flesh, P: (u: number, v: number) => P2, s: number, time: number, thin = 1) {
  F.tube([P(-18, -3 * thin), P(-34, -4 * thin), P(-39, -2 * thin)], [6 * s * thin, 4 * s * thin, 3.4 * s * thin], BONEC, { m: OS, k: 2 }); F.tube([P(-18, 5 * thin), P(-32, 6 * thin)], [5 * s * thin, 2.8 * s * thin], BONEC, { m: OS, k: 2 });
  for (let i = 0; i < 5; i++) { const v = (i - 2) * 6.4 * thin; F.tube(along(P(-20, v), P(-41 - (i % 2) * 9, v * 1.6 + Math.sin(time * 3 + i * 1.7) * 5), Math.sin(time * 2.6 + i) * 5 * s, 6, 1, time), girth(6, 4 * s, 2.2 * s, 0.6), [0x9a2a50, i & 1 ? 0xe04a5c : 0xb83a5a], { m: MEAT, k: 3 }); }
  F.blob(...P(-20, 0), 9 * s, 14 * s * thin, Math.atan2(P(1, 0)[1] - P(0, 0)[1], P(1, 0)[0] - P(0, 0)[0]), 0xb84a5c, { m: MEAT, k: 5 });
}
const BONEC = 0xf0e0c8;
/** a cuff off some machine, that the flesh has swollen over on both sides */
function cuff(F: Flesh, P: (u: number, v: number) => P2, u: number, h: number, s: number, a: number) { const o = P(u, 0); F.slab(o[0], o[1], a, [-4 * s, -h, 4 * s, -h, 4 * s, h, -4 * s, h], STEEL, { m: METAL, k: 1, over: 1, bev: 3, rd: 0.6 }); for (const v of [-0.6, 0, 0.6]) F.spot(...P(u, (v * h) / s), 1.5 * s, 0x4a5480, 1); }
/** a hand lying along a: seen from its back. fy under 1 turns it on edge */
export function hand(g: Gfx, x: number, y: number, a: number, s: number, H: Grip, q: Tone, time: number, hot: number, flip = 1, thin = 1) {
  const P0 = frame(x, y, a, s, flip), P = (u: number, v: number) => P0(u, v * thin), th = 0.55 + thin * 0.45, lit = hot ? 0xffe070 : 0xff9a50;
  mass(g, q, (F) => {
    torn(F, P0, s, time, thin); F.tube([P0(-22, 0), P0(-8, 0)], [12.4 * s * thin, 14 * s * thin], SKIN, { k: 6 });
    F.blob(...P(-1, 0), 22 * s, 18.4 * s * thin, a, SKIN, { k: 8 }); F.blob(...P(-7, -10), 13 * s, 9 * s * thin, a - 0.5 * flip, mix(SKIN, 0xffffff, 0.06), { k: 7 }); F.blob(...P(-3, 13), 14 * s, 7 * s * thin, a, mix(SKIN, SKIND, 0.35), { k: 7 });
    const finger = (bx: number, by: number, an: number, L: number, curl: number, wd: number) => {
      // seen from above a bent finger is a short one, with its knuckle high
      let p: P2 = [bx, by]; const seg = [0.42, 0.33, 0.25], f = [1 - curl * 0.5, 1 - curl * 0.86, 1 - curl * 0.95], J: P2[] = [[bx - 9, by * 0.82], p], w = wd * 0.5 * s * th;
      for (let i = 0; i < 3; i++) { const b = an * (1 - i * 0.24), n: P2 = [p[0] + Math.cos(b) * L * seg[i] * f[i], p[1] + Math.sin(b) * L * seg[i] * f[i]]; if (f[i] > 0.4) J.push([(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]); J.push(n); p = n; }
      const W = J.map(([u, v]) => P(u, v)), G = J.map((_, i) => (i === 0 ? w * 0.9 : i === 1 ? w * 1.24 : i === J.length - 1 ? w * 0.82 : (J.length - i) % 2 ? w * 1.06 : w * 0.9)); F.tube(W, G, [SKIN, mix(SKIN, 0xd87a80, 0.4)], { k: 3, over: 0.9, root: 9 * s });
      const e = W[W.length - 1], q0 = W[W.length - 2], b = Math.atan2(e[1] - q0[1], e[0] - q0[0]); if (curl < 0.6) F.tube([e, [e[0] + Math.cos(b) * w * 1.1, e[1] + Math.sin(b) * w * 1.1], [e[0] + Math.cos(b) * w * 2.7, e[1] + Math.sin(b) * w * 2.7]], [w * 0.7, w * 0.62, 0.4], NAIL, { m: OS, k: 1.4, over: 0.8, root: 0.5 });
      for (let i = 3; i < W.length - 1; i += 2) { const n = W[i], z = W[i - 1], c = Math.atan2(n[1] - z[1], n[0] - z[0]) + Q; F.vein([[n[0] - Math.cos(c) * w * 0.6, n[1] - Math.sin(c) * w * 0.6], [n[0] + Math.cos(c) * w * 0.6, n[1] + Math.sin(c) * w * 0.6]], [0.6, 0.6], SKIND, 0.6); }
    };
    const T = lerp(0.25, 1.05, H.thumb); if (thin > 0.4) finger(-6, -15, -T, 40 - 14 * (H.curl[4] ?? 0), (H.curl[4] ?? 0) * 0.5, 12.6);
    const base: P2[] = [[16, -13], [19, -4.4], [18, 4.8], [13, 13]], len = [38 * (H.long ?? 1), 43, 40, 31];
    for (let i = 3; i >= 0; i--) finger(base[i][0], base[i][1], (i - 1.4) * H.spread, len[i], H.curl[i], i === 3 ? 9.4 : 11);
    // knuckles, the tendons that run up to them, and light in the cracks between
    for (let i = 0; i < 4; i++) { F.vein([P(-15, (i - 1.5) * 4), P(base[i][0] - 3, base[i][1])], [1.2 * s, 1.5 * s], mix(SKIN, 0xffffff, 0.24), 0.7); F.blob(...P(base[i][0], base[i][1]), 4.4 * s, 4.8 * s * thin, a, mix(SKIN, 0xffe0d0, 0.4), { k: 4, over: 0.5 }); }
    F.vein([P(-14, -12), P(-5, -7), P(1, -11), P(9, -8)], [1.6 * s, 1.2 * s, 0.8], VEIN, 0.6); F.vein([P(-5, -7), P(2, 0), P(10, 1)], [1.2 * s, 1 * s, 0.6], VEIN, 0.6);
    F.gash([P(-14, -3), P(-6, 2), P(0, 7), P(9, 9)], [0.4, 1.8 * s, 1.5 * s, 0.4], lit, 2.4, 1, 0xd05a60); F.gash([P(-4, 11), P(3, 14)], [1 * s, 0.4], lit, 2, 1, 0xd05a60);
    cuff(F, P0, -19, 13.4 * s * thin, s, a);
  }, { rim: 0xff9a80 });
}
const FIST: Grip = { curl: [1, 1, 1, 1, 0.8], spread: 0.02, thumb: 0.05 };
/** when it was last seen flat: it curls up before it stands on its fingers again */
const flats = new WeakMap<Enemy, number>();
export const manus: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, hot = e.phase ? 1 : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 1, n = A ? Math.sin(A.a) : 0, F = c >= 0 ? 1 : -1, key = poseKey(e, A, s);
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.3 : k * 0.18 }), v = clamp(Math.hypot(m.vx, m.vy) / 50, 0, 1);
  g.ellipse(x, y + 24, 38, 12, 0x140a18, 0.42, true); g.glow(x, y - 8, 60, 0xff8a7a, 0.16 + k * 0.2);
  // one hand in every shape: a fist, a chop, a spider on its fingertips. What it was last it turns out of, finger by finger
  const flat = (X: number, Y: number, a: number, z: number, G: Grip, turn: number, thin = 1, show = true) => {
    const N = [X - x, Y - y, near(e, 'hand', a) * 40, z * 50, ...[0, 1, 2, 3, 4].map((i) => (G.curl[i] ?? 0) * 40), G.spread * 60, G.thumb * 40, (G.long ?? 1) * 40, thin * 40], V = glide(e, 'hand', key, time, N); if (!show) return; glide(e, 'palm', stage, time, [V[0], 0, V[1]]);
    hand(g, x + V[0], y + V[1], V[2] / 40, V[3] / 50, { curl: V.slice(4, 9).map((w) => clamp(w / 40, 0, 1)), spread: V[9] / 60, thumb: V[10] / 40, long: V[11] / 40 }, q, time, hot, turn, V[12] / 40);
  };
  const isFlat = !!A && A.k !== CLENCH && [FLICK, PUNCH, UPPER, CHOP, TOPPLE, SNAPS].includes(A.k), ago = time - (flats.get(e) ?? -9), curls = !isFlat && A?.k !== CLENCH && ago >= 0 && ago < 0.17, stage = key + (curls ? 'c' : ''), form = glide(e, 'form', stage, time, [isFlat || curls ? 0 : 60])[0] / 60; if (isFlat) flats.set(e, time);
  if (!isFlat) flat(x + s * 2, y - 20, s > 0 ? 0.2 : Math.PI - 0.2, 1.02, { curl: [0.7, 0.74, 0.72, 0.7, 0.4], spread: 0.55, thumb: 0.9 }, s, 1, curls);
  const shine = () => { coat(g, e, x, y - 8, 70, hot ? 0xffc070 : 0xff9a8a, time, open); };
  if (curls) return shine();
  if (A && A.k === FLICK) {
    const f = T < 0 ? ease.outCubic(clamp(K * 1.5, 0, 1)) : 1, go = T < 0 ? 0 : Math.exp(-T * 5), jit = T < 0 && K > 0.5 ? Math.sin(time * 70) * 1.2 : 0, big = A.v > 20 ? 1 : 0;
    flat(x - c * 14 * f + c * 16 * go + jit, y - 12 - n * 8, A.a, 1.18, { curl: T < 0 ? [f, big ? f : 0.25, 0.75, 0.85, 0.9] : [0, big ? 0 : 0.2, 0.7, 0.8, 0.1], spread: 0.1, thumb: T < 0 ? 0.04 : 0.6, long: T < 0 ? 1 : 1 + go * 1.1 }, F); return shine();
  }
  if (A && (A.k === PUNCH || A.k === UPPER)) {
    if (A.k === PUNCH) { const f = T < 0 ? ease.outCubic(K) : 0; for (let i = 3; i > 0 && T >= 0 && T < PUNCH_T; i--) { const X = new Xf(g, x - c * i * 22, y - 8 - n * i * 22, A.a); X.q(-26, -20, 52, 40, 0xffb0a0, 0.3 - i * 0.07); } flat(x - c * 24 * f + (T < 0 && K > 0.5 ? Math.sin(time * 70) * 1.2 : 0), y - 9 - n * 20 * f, A.a, 1.24, FIST, F); }
    else { const up = T < 0 ? 0 : ease.outCubic(clamp(T / 0.1, 0, 1)) * (1 - ease.inOutSine(clamp((T - 0.16) / 0.3, 0, 1))), f = ease.inOutSine(clamp(K * 1.8, 0, 1)), X0 = T < 0 ? lerp(x, A.x, f) : lerp(A.x, x, clamp((T - 0.2) / 0.3, 0, 1)), Y0 = T < 0 ? lerp(y, A.y, f) : lerp(A.y, y, clamp((T - 0.2) / 0.3, 0, 1)); flat(X0, Y0 + 14 * f - 58 * up, -Q + F * 0.12, 1.24, FIST, F); }
    return shine();
  }
  if (A && (A.k === CHOP || A.k === TOPPLE)) {
    const z = 1.62, u = 34;
    if (A.k === CHOP) { const f = ease.outCubic(clamp(K * 1.5, 0, 1)), go = T < 0 ? ease.inCubic(clamp((T + 0.1) / 0.1, 0, 1)) : 1, h = 56 * f * (1 - go), r = A.a - F * 0.5 * f * (1 - go), back = clamp((T - 0.62) / 0.3, 0, 1); flat(x + Math.cos(r) * u * lerp(0.4, 1, go) * (1 - back), y - 6 - h + Math.sin(r) * u * lerp(0.4, 1, go) * (1 - back), r, lerp(1.2, z, Math.max(f, go)) - back * 0.4, { curl: [0, 0, 0, 0, 0.3], spread: 0.015, thumb: 0 }, F, 0.42); }
    else { const f = T < 0 ? ease.inCubic(K) : 1, b = clamp((T - 0.14) / 0.24, 0, 1), o = 30 * f * A.n, lift = T < 0 ? Math.sin(K * Math.PI) * 10 : 0; flat(x + c * u - n * o, y - 6 - lift + n * u + c * o, A.a, z - b * 0.4, { curl: [0, 0, 0, 0, 0], spread: 0.05 + 0.14 * f, thumb: 0.7 * f }, A.n * -1, lerp(0.42, 1.28, f)); void PALM_L; }
    return shine();
  }
  if (A?.k === SNAPS) {
    const f = Math.exp(-A.t * 6), a = -Q + F * (0.3 + 0.2 * f) + Math.sin(time * 1.9) * 0.07; flat(x + F * 4 + Math.sin(time * 1.3) * 2, y - 22 - f * 8 + Math.sin(time * 2.4) * 1.6, a, 1.18, { curl: [0.05, 0.1 + 0.85 * f, 0.9, 0.95, 0.5 * f], spread: 0.16, thumb: 0.1 + 0.5 * (1 - f), long: 1.05 }, F);
    if (f > 0.4) { const X = new Xf(g, x + F * 4, y - 22, a, F), o = X.pt(48, -14); g.glow(o[0], o[1], 26 * f, 0xffe0a0, 0.9 * f); for (let i = 0; i < 4; i++) { const b = i * Q + 0.6; g.beam(o[0] + Math.cos(b) * 5, o[1] + Math.sin(b) * 5, o[0] + Math.cos(b) * 14 * f, o[1] + Math.sin(b) * 14 * f, 2, 0xffffff, f); } }
    return shine();
  }
  if (A?.k === CLENCH) {
    // up on its fingertips over its prey; they dig in, and it makes a fist
    const f = ease.inOutSine(clamp((A.t - 0.1) / 0.34, 0, 1)), shut = T < -0.1 ? 0 : clamp((T + 0.1) / 0.1, 0, 1) ** 2, away = clamp((T - 0.12) / 0.2, 0, 1), H0 = glide(e, 'palm', stage, time, [lerp(x, A.x, f) - x, lerp(y, A.y, f) - y, lerp(y, A.y, f) - 58 + shut * 24 - y]), X0 = x + H0[0], Y0 = y + H0[1], top = y + H0[2], D: { p: P2; a: number }[] = [];
    // never one straight down the front: what is under it must be seen
    for (const a of [-1.66, 3.5, -0.32, 2.26, 0.92]) { const r = lerp(lerp(30, A.n, f), 16, shut); D.push({ a, p: [X0 + Math.cos(a) * r, Y0 + Math.sin(a) * r * 0.86 - away * 20] }); }
    const one = (F: Flesh, { p, a }: { p: P2; a: number }) => {
      // four bones to a finger, thick at the root; the knuckle stands high and out, the tip digs straight down
      const cs = Math.cos(a), sn = Math.sin(a), o: P2 = [X0 + cs * 19, top + 4 + sn * 9], h = lerp(12, 20, f) * (1 - shut * 0.5), kn: P2 = [lerp(o[0], p[0], 0.62) + cs * (15 - shut * 8), top - h * 0.5 + sn * 22], md: P2 = [lerp(kn[0], p[0], 0.46) + cs * 7, lerp(kn[1], p[1], 0.5)], mid = (u: P2, w: P2): P2 => [(u[0] + w[0]) / 2, (u[1] + w[1]) / 2];
      F.tube([o, mid(o, kn), kn, mid(kn, md), md, p], [9.4, 7, 8.4, 6, 6.6, 4], [SKIN, mix(SKIN, 0xd87a80, 0.4)], { k: 6, over: sn > 0 ? 1 : 0, root: 9 }); F.blob(kn[0], kn[1] - 1, 6.4, 6, 0, mix(SKIN, 0xffe0d0, 0.4), { k: 5, over: 0.5 }); F.vein([o, kn, md], [1.4, 1.6, 0.8], mix(SKIN, 0xffffff, 0.24), 0.6);
      const b = Math.atan2(p[1] - md[1], p[0] - md[0]); F.tube([p, [p[0] + Math.cos(b) * 5, p[1] + Math.sin(b) * 5], [p[0] + Math.cos(b) * 13, p[1] + Math.sin(b) * 13]], [3.6, 3, 0.4], NAIL, { m: OS, k: 1.4, over: 0.8, root: 0.5 });
    };
    for (const d of D) g.ellipse(d.p[0], d.p[1] + 5, 8, 3, 0x140a18, 0.5, true); D.sort((u, w) => u.p[1] - w.p[1]);
    const P = frame(X0, top, 0), lit = hot ? 0xffe070 : 0xff9a50;
    mass(g, q, (F) => {
      for (const d of D) if (Math.sin(d.a) < 0) one(F, d);
      torn(F, frame(X0, top - 4, Q), 1, time, 1); F.tube([P(0, -20), P(0, -8)], [12, 15], SKIN, { k: 6 });
      F.blob(...P(0, 0), 29, 17, 0, SKIN, { k: 9 }); F.blob(...P(-13, -6), 14, 9, -0.2, mix(SKIN, 0xffffff, 0.06), { k: 8 }); F.blob(...P(12, 6), 15, 8, 0.1, mix(SKIN, SKIND, 0.3), { k: 8 });
      for (const u of [-18, -7, 6, 18]) F.vein([P(u * 0.4, -12), P(u, 5)], [1.2, 1.7], mix(SKIN, 0xffffff, 0.24), 0.7); F.vein([P(-20, -4), P(-10, -9), P(0, -3)], [1.5, 1.2, 0.6], VEIN, 0.6);
      F.gash([P(-20, 1), P(-9, -3), P(2, 4), P(17, 1)], [0.4, 1.8, 1.9, 0.4], lit, 2.6, 1, 0xd05a60); cuff(F, frame(X0, top - 4, Q), -14, 13, 1, Q);
      for (const d of D) if (Math.sin(d.a) >= 0) one(F, d);
    }, { rim: 0xff9a80 }, { e, id: 2, key, t: time, x, y });
    return;
  }
  // walking: a spider with five legs. The wrist stands up behind
  const up = glide(e, 'up', stage, time, [isFlat ? 16 : open ? 6 : 26 + k * 8 + Math.sin(time * 2.4) * 1.6 - m.sq * 10])[0], px = x - side * 4 + (k > 0.5 ? Math.sin(time * 60) * k : 0), py = y - up + 4 - Math.abs(Math.sin(m.walk)) * 2 * v, PV = glide(e, 'palm', stage, time, [px - x, 0, py - y]), X = new Xf(g, x + PV[0], y + PV[2], m.tilt * 0.8 - side * 0.12 + soft(e, 'slump', open ? side * 0.3 : 0, time) - side * k * 0.24);
  const L = [[36, 20, 0], [21, 28, 1], [3, 31, 2], [-16, 28, 3], [-35, 14, 4]] as const;
  const at = (u: number, w: number) => X.pt(s * u, w), legF = (F: Flesh, [u, w, i]: readonly [number, number, number], over: number) => {
    const ph = m.walk * 1.5 + i * 2.4, d = s, t: P2 = [x + d * u * (open ? 1.36 : 1.5) + Math.sin(ph) * 7 * v, y + w - Math.max(0, Math.cos(ph)) * 9 * v - (k > 0 && i < 2 ? 22 * k : 0)], o = X.pt(d * u * 0.56, 4), kn: P2 = open ? [(o[0] + t[0]) / 2, Math.max(o[1], t[1]) - 6] : [x + d * u * 1.2 + d * Math.sign(u) * 2, py - 24 + w * 0.95 + Math.sin(ph) * 1.5 * v - (k > 0 && i < 2 ? 14 * k : 0)], z = i === 4 ? 1.16 : 1, mid = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], j = mid(kn, t), jt: P2 = [j[0] + d * Math.sign(u) * 4, j[1] - 1];
    if (form < 0.99) for (const p of [kn, jt, t]) { p[0] = lerp(o[0] + d * Math.sign(u) * 8, p[0], form); p[1] = lerp(o[1] + 6, p[1], form); }
    F.tube([o, mid(o, kn), kn, mid(kn, jt), jt, t], [8.4, 6, 7.2, 5, 5.6, 3.6].map((n) => n * z), [SKIN, mix(SKIN, 0xd87a80, 0.4)], { k: 6, over, root: 8 }); F.blob(kn[0], kn[1] - 1, 5.2 * z, 5 * z, 0, mix(SKIN, 0xffe0d0, 0.4), { k: 4, over: 0.5 }); F.vein([o, mid(o, kn), kn], [1.2, 1.2, 1.4], mix(SKIN, 0xffffff, 0.24), 0.6); F.vein([[jt[0] - 3, jt[1]], [jt[0] + 3, jt[1]]], [0.6, 0.6], SKIND, 0.6);
    const b = Math.atan2(t[1] - jt[1], t[0] - jt[0]); F.tube([t, [t[0] + Math.cos(b) * 4, t[1] + Math.sin(b) * 4], [t[0] + Math.cos(b) * 11, t[1] + Math.sin(b) * 11]], [3.2, 2.8, 0.4], NAIL, { m: OS, k: 1.4, over: 0.8, root: 0.5 });
  };
  const lit = hot ? 0xffe070 : 0xff9a50, b = 0.8 + 0.5 * thump(time);
  mass(g, q, (F) => {
    legF(F, L[2], 0); legF(F, L[3], 0);
    // the wrist stands up behind, torn off
    { const o = at(-17, -6), a = -Q - s * 0.7 + Math.sin(time * 1.6) * 0.05, W = frame(o[0], o[1], a + Math.PI, 1, s); torn(F, W, 1, time, 0.94); F.tube([W(-24, 0), W(-8, 0), W(4, 0)], [12, 13, 15], SKIN, { k: 7 }); cuff(F, W, -19, 13, 1, a); }
    F.blob(...at(0, -1), 30, 15.6, X.ang, SKIN, { k: 9 }); F.blob(...at(-12, -7), 15, 10, X.ang - 0.3 * s, mix(SKIN, 0xffffff, 0.06), { k: 8 }); F.blob(...at(12, 5), 16, 9, X.ang, mix(SKIN, SKIND, 0.3), { k: 8 });
    for (const u of [-15, -4, 8, 19]) F.vein([at(-17 + u * 0.1, -9), at(u, 3)], [1.1, 1.7], mix(SKIN, 0xffffff, 0.24), 0.65); F.vein([at(-20, -6), at(-8, -11), at(4, -7), at(14, -9)], [1.6, 1.3, 1, 0.5], VEIN, 0.6);
    F.gash([at(-17, 0), at(-7, -4), at(3, 3), at(16, 0)], [0.4, 1.7 * b, 1.9 * b, 0.4], lit, 2.6, 1, 0xd05a60); F.gash([at(-8, 8), at(2, 10), at(9, 7)], [0.4, 1.3 * b, 0.4], lit, 2, 1, 0xd05a60);
    const cut = Math.floor(hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-18, -9], [14, -8], [-10, 5], [21, 3], [1, -12]][i]; F.gash([X.pt(u - 5, w - 4), X.pt(u, w), X.pt(u + 5, w + 4)], [0.4, 2.2, 0.4], 0x7a2048, 2); }
    legF(F, L[4], 1); legF(F, L[1], 1); legF(F, L[0], 1);
  }, { rim: 0xff9a80 }, { e, key: stage, t: time, x, y });
  shine();
  if (open) stars(g, x, y - 46, time);
};
