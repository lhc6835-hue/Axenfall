// The mutants of the drowned station: people who stayed under the city until the water had its way with them. One carries a
// lamp on a stalk and opens in the middle, one has a crab's claw, one has grown a tail as long as the platform, one is all
// spines, one drifts inside a bell, one has a pipe for an arm. Same springs as everybody (figures.ts), no faces.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import type { Look } from './boss';
import type { Enemy } from './enemies';
import { block, carry, edge, figure, legs, palm, rigOf, rigs, type Arm, type Pose, type Rig } from './figures';
import { limb } from './mutateArt';
import { lump, patches, rag } from './ruinsArt';
import { CUTS, FIELDS, FIELD_R, GULP_T, JETS, SWIM_T, TUNNELS, swimAt } from './tunnels';
import { claw } from './tunnelsBoss';

const Q = Math.PI / 2, BONE = 0xffeedd;
type Tone = (n: number) => number;
type P2 = [number, number];
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
const beat1 = (t: number, T: number, w = 0.2) => (t < T ? 0 : Math.max(0, 1 - (t - T) / w));

/** the cube is hinged halfway up: all of it opens */
function gulper(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 0, oa: F, or: 0, low: k * 0.3 - (live ? 0.16 * Math.exp(-t * 5) : 0) }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), hop = live && t < GULP_T ? Math.sin((t / GULP_T) * Math.PI) * 13 : 0, Y = y - hop, w = 9.6 * (1 + m.sq * 0.6), h = 5.6;
  const gape = live ? (t < GULP_T * 0.72 ? 1 : clamp(1 - (t - GULP_T * 0.72) / 0.07, 0.06, 1)) : k > 0 ? 0.14 + 0.5 * k + Math.sin(time * 34) * 0.05 * k : 0.1 + Math.max(0, Math.sin(time * 1.7 + e.id)) * 0.08;
  const X = new Xf(g, x, Y + 2, s > 0 ? m.tilt * 0.7 : Math.PI + m.tilt * 0.7, s);
  // a tail fin, going from side to side
  const wag = Math.sin(time * (5 + v * 6) + e.id) * 0.4; { const b = X.pt(-w, 0), Z = new Xf(g, b[0], b[1], (s > 0 ? Math.PI : 0) + wag * s, s); Z.poly2([-2, -3, 7, -7, 12, -9, 9, 0, 12, 7, 7, 6, -2, 3], edge(q(0x2a7a94))); Z.poly2([-1, -2, 7, -5.6, 10.4, -7.2, 7.6, 0, 10.4, 5.4, 7, 4.6, -1, 2], q(0x46b0c4)); }
  legs(X, [-5, 4], h + 1, 5 - Math.min(3, hop * 0.3), 3, m, v, 0x24506c, q);
  // below: a pale crate with a red lining
  X.q(-w, 0, w * 2, h + 2, edge(q(0x2c6a88))); X.q(-w + 1, 0, w * 2 - 2, h + 1, q(0x3e93b0)); X.q(-w + 1, h - 1.4, w * 2 - 2, 2.4, q(0xbfe8dc));
  const up = new Xf(g, ...X.pt(-w + 1, 0), (s > 0 ? m.tilt * 0.7 : Math.PI + m.tilt * 0.7) - gape * 0.95 * s, s);
  // its inside
  X.poly2([-w + 2, 0, w - 1, 0, w - 4, -9 * gape, -w + 2, -3 * gape], q(0x7a1c46)); if (gape > 0.3) X.poly2([-w + 5, 0, w - 4, 0, w - 7, -3 * gape, -w + 6, -1.4 * gape], q(0xff7a94));
  for (let i = 0; i < 5; i++) { X.tri(w - 3 - i * 3.6, 0.6, w - 4.6 - i * 3.6, -3.6, w - 6.2 - i * 3.6, 0.6, q(BONE)); }
  // the lid
  up.q(-1, -h - 5, w * 2, h + 5, edge(q(0x2c6a88))); up.q(0, -h - 4, w * 2 - 2, h + 4, q(0x4aa6c0)); up.q(0, -h - 4, w * 2 - 2, 2.2, q(0x9ae4e8)); up.q(0, -2.4, w * 2 - 2, 2.4, q(0x2a7a94));
  for (const [u, z, r] of [[4, -6, 2.4], [9, -4, 1.8], [12, -7.4, 1.8]] as const) up.q(u, z, r, r, q(0x236080));
  for (let i = 0; i < 5; i++) up.tri(w * 2 - 3 - i * 3.6, -0.6, w * 2 - 4.6 - i * 3.6, 3.8, w * 2 - 6.2 - i * 3.6, -0.6, q(BONE));
  // the lamp on its stalk: it hangs in front, and it is what one sees first
  const o = up.pt(w * 0.9, -h - 4), L: P2 = [x + s * (15 + k * 4 - (live ? 9 : 0)) - m.vx * 0.06 + Math.sin(time * 2 + e.id) * 2, Y - 21 + Math.cos(time * 2.6 + e.id) * 1.6 + clamp(m.sqv * 0.4, -3, 3)], on = k > 0 ? (Math.sin(time * (14 + k * 30)) > -0.2 ? 1 : 0.25) : live ? 1 : 0.55 + 0.2 * Math.sin(time * 3);
  limb(g, o, L, s * -7, 2.6, 1.4, q(0x2c6a88), 7); g.glow(L[0], L[1], 20 + on * 14, TUNNELS.gulper, 0.3 + on * 0.55);
  { const Z = new Xf(g, L[0], L[1], time * 0.8); Z.q(-3.6, -3.6, 7.2, 7.2, edge(q(0xc07020))); Z.q(-2.8, -2.8, 5.6, 5.6, q(mix(0xffb04a, 0xffffff, on * 0.7))); }
}

function pincer(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face, i = live ? Math.floor(e.sub) : 0;
  // cocked back, thrown forward, brought back for the second
  const cut = live ? Math.max(beat1(t, CUTS[0] - 0.05, 0.26), beat1(t, CUTS[1] - 0.05, 0.28)) : 0, shut = live && (t >= CUTS[i ? Math.min(1, i - 1) : 0]) && cut > 0.2, open = live ? (shut ? 0 : 0.8) : 0.25 + k * 0.75 + Math.sin(time * 3 + e.id) * 0.06, r = 12 - k * 5 + ease.outCubic(cut) * 20;
  const m = rigOf(e, x, y, time, { a: F, ha: F + (k > 0 ? -0.5 * k : 0), hr: r, oa: F + 2.2, or: 10, low: k * 0.24 - cut * 0.1 }), v = clamp(Math.hypot(m.vx, m.vy) / 50, 0, 1), w = 8.6 * (1 + m.sq * 0.6), h = 6.6 * (1 - m.sq * 0.6), Y = y - 3 - Math.abs(Math.sin(m.walk * 1.8)) * v * 1.4;
  g.ellipse(x, y + 7, 13, 5, 0x0a0614, 0.35, true);
  for (let j = 0; j < 6; j++) { const d = j < 3 ? -1 : 1, n = j % 3, ph = m.walk * 2.2 + j * 2, st = Math.max(0, Math.cos(ph)) * 3 * v; const a: P2 = [x + d * w * 0.6, Y + 2], b: P2 = [x + d * (12 + n * 3) + Math.sin(ph) * 3 * v, y + 9 - n * 3.4 - st], K: P2 = [lerp(a[0], b[0], 0.55) + d, Math.min(a[1], b[1]) - 5 - n], c = q(0xd84a5a); for (const [z, C] of [[2.2, edge(c)], [0, c]] as const) { g.beam(...a, ...K, 3.2 + z, C); g.beam(...K, ...b, 2 + z, C); } }
  const X = new Xf(g, x, Y, m.tilt), c = Math.cos(m.ha), sn = Math.sin(m.ha), hand: P2 = [x + c * m.hr, Y + sn * m.hr * 0.9], over = sn > -0.2, arm = () => { limb(g, [x + c * 5, Y + sn * 3], hand, c >= 0 ? -5 : 5, 6, 5, q(0xe0506a), 6); claw(g, hand[0] + c * 4, hand[1] + sn * 4, m.ha, 0.5, open, 0xff6a5a, q, false, c >= 0 ? 1 : -1); };
  if (!over) arm();
  block(X, w + 1, h + 1, q(0xa8b8d0), q(0x5c6a8c)); rag(X, w, h, 0x34508a, q); patches(X, w, h, e.id & 3, 7, 0xff7a6a, q);
  // plates of shell growing over its back
  X.poly2([-w - 1, -h + 2, -w + 2, -h - 3, w - 2, -h - 3, w + 1, -h + 2, w - 3, -h + 4.6, -w + 3, -h + 4.6], edge(q(0xe0506a))); X.poly2([-w, -h + 2, -w + 2.6, -h - 2, w - 2.6, -h - 2, w, -h + 2, w - 3.4, -h + 3.6, -w + 3.4, -h + 3.6], q(0xff7a6a)); X.poly2([-w + 1.6, -h, -w + 3, -h - 2, w - 3, -h - 2, w - 1.6, -h], q(0xffc0a8));
  const p = X.pt(-(c >= 0 ? 1 : -1) * (w + 2), 2 + Math.sin(m.walk) * 2 * v); palm(new Xf(g, p[0], p[1], 0), 2.4, q(0xc8d4e4));
  if (over) arm();
}

function elver(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', F = e.state === 'windup' || live ? e.atk : e.face, c = Math.cos(F), s = Math.sin(F), d = c >= 0 ? 1 : -1;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 8, oa: F, or: 8, low: k * 0.2 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), n = 12, P: P2[] = [];
  // the whole of it: in the water it follows the head's own way; standing, it lies coiled behind
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (live && e.t < SWIM_T + 0.1) { const f = e.t / SWIM_T - u * 0.3, [px, py] = f > 0 ? swimAt(e, Math.min(1, f)) : [e.homeX + c * f * 190, e.homeY + s * f * 190]; P.push([px, py + 3]); }
    else { const L = 52 - k * 24, w = Math.sin(u * 7 - time * (4 + v * 6) + e.id) * (4 + u * 5) * (1 - k * 0.3) + k * u * 12 * d; P.push([x - c * u * L - s * w, y + 3 - s * u * L * 0.7 + c * w * 0.8]); }
  }
  const W = (i: number) => lerp(11, 2.4, (i / n) ** 1.3), C = 0x5ac84a, hot = k > 0 || live;
  for (let i = 0; i < n; i++) g.beam(P[i][0], P[i][1] + 3, P[i + 1][0], P[i + 1][1] + 3, W(i), 0x0a0614, 0.28);
  for (let i = 0; i < n; i++) g.beam(...P[i], ...P[i + 1], W(i) + 2, edge(q(C)));
  for (let i = 0; i < n; i++) g.beam(...P[i], ...P[i + 1], W(i), q(i % 3 === 2 ? 0x3a9a48 : C));
  for (let i = 0; i < n; i++) g.beam(P[i][0], P[i][1] - W(i) * 0.22, P[i + 1][0], P[i + 1][1] - W(i + 1) * 0.22, W(i) * 0.3, q(0xc0ff8a));
  // light running from the tail to the head before it goes
  for (let i = 1; i < n; i += 2) { const on = Math.max(0, Math.sin(time * (hot ? 22 : 5) + i * 0.9)); g.rect(Math.round(P[i][0] - 1), Math.round(P[i][1] - 1), 2, 2, q(mix(0xf0ff9a, 0xffffff, on))); if (hot) g.glow(P[i][0], P[i][1], 12, 0xd0ff6a, 0.3 * on + 0.1); }
  const X = new Xf(g, x, y - 1 - Math.abs(Math.sin(m.walk)) * v, live ? Math.atan2(P[0][1] - P[1][1], P[0][0] - P[1][0]) * 0.25 * (Math.abs(F) < Q ? 1 : 0) + m.tilt : m.tilt), w = 7.4 * (1 + m.sq * 0.6), h = 7.4 * (1 - m.sq);
  // fins where the arms were
  for (const o of [-1, 1]) { const b = X.pt(o * w, 1), a = Math.sin(time * 9 + o) * 0.3 + (live ? 0.8 : 0.2), Z = new Xf(g, b[0], b[1], o > 0 ? a : Math.PI - a, o); Z.poly2([-1, -3, 7, -5, 10, 1, 5, 4, -1, 3], edge(q(0x3a9a48))); Z.poly2([-1, -2, 6.6, -3.8, 8.6, 0.8, 4.6, 2.9, -1, 2], q(0x9af06a)); }
  block(X, w + 1, h + 1, q(0x9cc0b0), q(0x4c7a74)); rag(X, w, h, 0x6a4a8a, q); patches(X, w, h, e.id & 3, 7, 0x8af05a, q);
  const crest = X.pt(0, -h); for (let i = -1; i <= 1; i++) { const Z = new Xf(g, crest[0] + i * 4, crest[1], i * 0.35 + Math.sin(time * 6 + i) * 0.1); Z.tri(-2.6, 1, 2.6, 1, 0, -6 + Math.abs(i) * 1.6, edge(q(0x3a9a48))); Z.tri(-1.7, 1, 1.7, 1, 0, -4.6 + Math.abs(i) * 1.6, q(0xc0ff8a)); }
}

function urchin(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', F = e.state === 'windup' || live ? e.atk : e.face, gone = live ? 0.25 : e.state === 'recover' ? lerp(0.25, 0.8, clamp(e.t / 0.7, 0, 1)) : 1, puff = 1 + k * 0.24 + (live ? 0.24 * Math.exp(-e.t * 9) : 0);
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 9, oa: F, or: 9, low: k * 0.05 }), v = clamp(Math.hypot(m.vx, m.vy) / 50, 0, 1), roll = m.walk * 0.32 * (m.vx >= 0 ? 1 : -1) * (k > 0 || live ? 0 : 1), S = 8 * puff, n = e.elite ? 12 : 8;
  g.ellipse(x, y + 9, 12, 4, 0x0a0614, 0.35, true);
  const X = new Xf(g, x, y + 1 - Math.abs(Math.sin(m.walk)) * v * 1.4 + Math.sin(time * 50) * k * 0.8, roll);
  // the spines: long ones where they will be let go, short ones between
  for (let i = 0; i < n * 2; i++) {
    const a = (k > 0 || live ? F : Math.floor(F * 2) / 2) + (i / (n * 2)) * TAU, big = i % 2 === 0, L = (big ? 19 + k * 6 : 13) * (big ? gone : 1) + Math.sin(time * 3 + i * 2.1) * 0.8, b = Q, c = Math.cos(a), s = Math.sin(a); void b;
    const p = X.pt(0, 0); g.tri(p[0] + c * S * 0.7 - s * 3, p[1] + s * S * 0.7 + c * 3, p[0] + c * S * 0.7 + s * 3, p[1] + s * S * 0.7 - c * 3, p[0] + c * (L + 1.4), p[1] + s * (L + 1.4), edge(q(0x6a3cc0))); g.tri(p[0] + c * S * 0.7 - s * 2, p[1] + s * S * 0.7 + c * 2, p[0] + c * S * 0.7 + s * 2, p[1] + s * S * 0.7 - c * 2, p[0] + c * L, p[1] + s * L, q(big ? mix(0xb07aff, 0xffffff, 0.3 + k * 0.4) : 0x8a5ae0));
  }
  block(X, S + 1, S + 1, q(0xa8a0d4), q(0x5a4c94)); patches(X, S, S, e.id & 3, 9, 0xb07aff, q); X.q(-S, S * 0.4, S * 2, S * 0.6, q(0x54407c)); X.q(-S, S * 0.4, S * 2, 1, q(0x9a80d0));
  if (k > 0) g.glow(x, y, 30, TUNNELS.urchin, 0.5 * k);
}

function medusa(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', F = e.face, beat = 0.5 + 0.5 * Math.sin(e.bob * 0.36 + e.id), pump = live ? Math.max(beat1(e.t, FIELDS[0], 0.3), beat1(e.t, FIELDS[1], 0.3)) : 0;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 8, oa: F, or: 8, low: 0 }), Y = y - 9 - beat * 4 - k * 5, W = 15 - beat * 2 + k * 3 + pump * 5, H = 13 + beat * 2 - pump * 3;
  g.ellipse(x, y + 9, 11 + pump * 4, 4, 0x0a0614, 0.35, true);
  // threads: they stream after it, and go straight out when it lets go
  for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5, out = pump * 16 + k * 3, b: P2 = [x + u * (W * 0.7 + out) - m.vx * 0.16 + Math.sin(time * 3 + i) * 2, Y + 20 - pump * 7 + Math.cos(time * 2.4 + i * 1.7) * 2 - Math.abs(u) * 2]; limb(g, [x + u * W * 0.7, Y + 3], b, Math.sin(time * 3 + i * 1.3) * 5 * (1 - pump), 2.6, 1.2, q(i & 1 ? 0xa0f0ff : 0x5ab8e8), 7); if (k > 0.2 || pump > 0) g.glow(b[0], b[1], 8, 0xc0ffff, 0.4 * Math.max(k, pump * 0.6)); }
  // somebody inside
  const X = new Xf(g, x, Y - 2, m.tilt + Math.sin(time * 1.4 + e.id) * 0.14); X.q(-6, -6.5, 12, 13, edge(q(0x7a90b0))); X.q(-5, -5.5, 10, 11, q(0xb8c8dc)); X.q(-5, -5.5, 10, 2, q(0xe4eef8)); X.q(-5, 1.6, 10, 4, q(0x8a4a6a)); X.q(-5, 1.6, 10, 1, q(0xd08aa0));
  // the bell over it: flat, see-through, a rim of squares
  const B = new Xf(g, x, Y, m.tilt * 0.8), D = [-W, 4, -W * 0.94, -H * 0.4, -W * 0.6, -H * 0.86, -W * 0.2, -H, W * 0.2, -H, W * 0.6, -H * 0.86, W * 0.94, -H * 0.4, W, 4];
  B.poly2(D, q(0x4ab8f0), 0.42); for (let i = 0; i + 3 < D.length; i += 2) g.beam(...B.pt(D[i], D[i + 1]), ...B.pt(D[i + 2], D[i + 3]), 2.2, q(0x3a90d0)); g.beam(...B.pt(-W * 0.7, -H * 0.5), ...B.pt(-W * 0.36, -H * 0.8), 2, 0xffffff, 0.9);
  for (let i = -2; i <= 2; i++) { const p = B.pt(i * W * 0.42, 4 + Math.sin(time * 5 + i) * 0.8); const Z = new Xf(g, p[0], p[1], 0); Z.q(-W * 0.2, -2, W * 0.4, 4.6, q(0x3a90d0)); Z.q(-W * 0.2 + 0.8, -1.2, W * 0.4 - 1.6, 3, q(mix(0x9ae8ff, 0xffffff, Math.max(k, pump)))); }
  g.glow(x, Y, 28 + k * 14 + pump * 20, TUNNELS.medusa, 0.22 + k * 0.3 + pump * 0.12);
  if (pump > 0) for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.floor(time * 24), r0 = 12, r1 = FIELD_R * (1.1 - pump * 0.3), mid: P2 = [x + Math.cos(a + 0.3) * (r0 + r1) * 0.5, y + 4 + Math.sin(a + 0.3) * (r0 + r1) * 0.42]; g.beam(x + Math.cos(a) * r0, y + Math.sin(a) * r0, ...mid, 2.4 * pump, 0xc0f8ff); g.beam(...mid, x + Math.cos(a) * r1, y + 4 + Math.sin(a) * r1 * 0.86, 1.8 * pump, 0xffffff); }
}

/** a pipe of flesh with a brass mouth of bone */
const pipe: Arm = (X, c) => {
  X.poly2([-10, -3, 2, -4, 12, -5.6, 17, -7.4, 17, 7.4, 12, 5.6, 2, 4, -10, 3], edge(c(0xe06aa8))); X.poly2([-10, -2, 2, -3, 12, -4.6, 16, -6.2, 16, 6.2, 12, 4.6, 2, 3, -10, 2], c(0xff8ac8)); X.poly2([-10, -2, 2, -3, 12, -4.6, 16, -6.2, 16, -3.6, 2, -1.4, -10, -0.8], c(0xffd0ea));
  for (const u of [-5, 0, 5, 10]) X.q(u, -4 - (u > 4 ? 1 : 0), 1.6, 8 + (u > 4 ? 2 : 0), c(0xb84a88)); X.q(15.6, -7.4, 2.6, 14.8, c(BONE)); X.q(16.6, -4.6, 1.8, 9.2, c(0x5a1a48));
};
function gill(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', F = e.state === 'windup' || live ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, m0 = rigs.get(e), shots = e.elite ? 5 : 3;
  let kick = 0; if (live) for (let i = 0; i < shots; i++) kick = Math.max(kick, beat1(e.t, i * JETS[1], 0.13));
  const p: Pose = k > 0 || live ? { a: F, ha: F, hr: 13 - kick * 6 - k * 2, oa: F + s * 0.5, or: 11 - kick * 5, lean: -s * (0.1 * k + 0.2 * kick), low: 0.12 * k } : { ...carry(F, 9, m0?.walk ?? 0), a: Q - s * 0.9, ha: Q - s * 0.7, hr: 11 };
  const back = (X: Xf, w: number, h: number, c: Tone, m: Rig) => {
    // gills: soft fronds off both shoulders, opening as it draws its breath
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -Q + d * (0.5 + i * 0.36 + k * 0.2) + Math.sin(time * 3 + i + d) * 0.09, b = X.pt(d * w * 0.8, -h * 0.5 + i * 2.4), L = (12 - i * 1.4) * (1 + k * 0.4), t: P2 = [b[0] + Math.cos(a) * L - m.vx * 0.05, b[1] + Math.sin(a) * L]; limb(g, b, t, d * 3, 4, 2.4, c(i & 1 ? 0xff5a9a : 0xff8ac8), 5); lump(new Xf(g, t[0], t[1], 0), 0, 0, 2, 0xffc0e0, c); }
    const R = 5 + k * 4 - kick * 2; lump(X, -s * w * 0.9, 1, R, 0x7ad0e0, c); X.glow(-s * w * 0.9, 1, R * 2.4, 0x9af0ff, 0.2 + k * 0.4);
  };
  figure(g, e, x, y, time, { s: 12.5, sx: 1, sy: 1.05, a: 0x9ab8c8, b: 0x527088, h: 0xff9ad0, back, arm: pipe, len: [6, 22], front: (X, w, h, c) => { rag(X, w, h, 0xd07a4a, c); patches(X, w, h, e.id & 3, 7, 0xff8ac8, c); } }, p, look, grow, wink);
  if (kick > 0.4) { const c = Math.cos(F), n = Math.sin(F); g.glow(x + c * 26, y + n * 26, 18, 0xc0ffff, kick); }
}

/** the lesser mutants of the drowned station */
export function drawTunnels(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  switch (e.type) {
    case 'gulper': return gulper(g, e, x, y, k, time, look, wink);
    case 'pincer': return pincer(g, e, x, y, k, time, look, wink);
    case 'elver': return elver(g, e, x, y, k, time, look, wink);
    case 'urchin': return urchin(g, e, x, y, k, time, look, wink);
    case 'medusa': return medusa(g, e, x, y, k, time, look, wink);
    default: return gill(g, e, x, y, k, time, look, wink, grow);
  }
}
