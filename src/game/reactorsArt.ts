// The lesser ones of the reactor: a stoker who still holds the rod he pulled out, a lump of melt with something in it, a cell
// that cannot stop dividing and the ones that bud off it, a loader whose back grew round his canisters, an artery out of the
// floor, and one in lead behind the door he tore from the control room. Same springs as everybody (figures.ts), no faces.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import type { Look } from './boss';
import type { Enemy } from './enemies';
import { beat, block, blow, carry, edge, figure, legs, palm, rigOf, rigs, spentPose, type Arm, type Pose, type Rig } from './figures';
import { limb } from './mutateArt';
import { lump, patches } from './ruinsArt';
import { BASH_T, DOOR_T, FLOP_T, LASHED, MEET_T, REACTORS, RODS, SKIPS, SKIP_D, TEAR_L, TEAR_T, TEAR_W, VEIN_A, VEIN_R } from './reactors';

const Q = Math.PI / 2;
type Tone = (n: number) => number;
type P2 = [number, number];
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
const after = (t: number, T: number, w = 0.2) => (t < T ? 0 : Math.max(0, 1 - (t - T) / w));

/** a control rod: a grip, a collar, and the part that glows */
const rod: Arm = (X, c) => {
  X.q(-9, -2, 15, 4, edge(c(0x6a7090))); X.q(-8, -1, 13, 2, c(0xb0b8d0)); X.q(5, -3.6, 4, 7.2, edge(c(0xe0a030))); X.q(5.8, -2.8, 2.4, 5.6, c(0xffd060));
  X.q(9, -2.8, 28, 5.6, edge(c(0x3ab0e0))); X.q(9, -2, 27, 4, c(0x5ad0ff)); X.q(9, -1, 27, 1.8, c(0xe8fcff)); for (let i = 0; i < 3; i++) X.q(15 + i * 7, -2.8, 1.6, 5.6, c(0x3a4468)); X.q(35, -3.4, 3, 6.8, edge(c(0x6a7090))); X.q(35.6, -2.6, 1.8, 5.2, c(0xb0b8d0));
  X.glow(23, 0, 24, 0x5ad0ff, 0.4);
};
function rodder(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', F = e.state === 'windup' || live ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, m0 = rigs.get(e);
  const p: Pose = live ? beat(F, e.t, RODS, 11, 0.42) : k > 0 ? blow(F, s, k, 0, 11) : e.state === 'recover' ? spentPose(F, 10, time) : { ...carry(F, 10, m0?.walk ?? 0), a: -Q + s * 0.5 };
  figure(g, e, x, y, time, {
    s: 13, sx: 1, sy: 1.12, a: 0xf0e8d0, b: 0xa89a88, h: 0x5a6a98, arm: rod, len: [14, 38], smear: 0x8ae8ff, both: -6,
    // a filter pack, and what has come out through it
    back: (X, w, h, c) => { X.q(-s * (w + 2) - 4, -h * 0.5, 8, 11, edge(c(0x5a6a98))); X.q(-s * (w + 2) - 3, -h * 0.5 + 1, 6, 9, c(0x7a8ab8)); for (let i = 0; i < 2; i++) { const o = X.pt(-s * (w + 3), -h * 0.4 + i * 4); limb(g, o, [o[0] - s * (6 + i * 2) - (m0?.vx ?? 0) * 0.05, o[1] - 7 + Math.sin(time * 4 + i) * 2], s * 4, 3, 1.4, c(0x7ae0c0), 6, 0.8, time); } },
    front: (X, w, h, c) => { X.q(-w, h * 0.3, w * 2, 2.6, c(0x5a6a98)); X.q(-w, -h * 0.55, w * 2, 3.4, c(0xffc040)); for (let i = 0; i < 3; i++) X.q(-w + 1.4 + i * 4.4, -h * 0.55, 2, 3.4, c(0x3a3450)); patches(X, w, h, e.id & 3, 4, 0x7ae0c0, c); X.q(-w, h - 2, w * 2, 2.4, c(0x5a6a98)); },
  }, p, look, grow, wink);
}

/** crust over light: thick where it is cold */
function slagger(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', f = live ? clamp(e.t / FLOP_T, 0, 1) : 1, air = live && f < 1, z = air ? Math.sin(f * Math.PI) * 34 : 0, flat = live && !air ? Math.exp(-(e.t - FLOP_T) * 5) : 0;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: k * 0.3 + flat * 0.36 - (air ? 0.22 * Math.cos(f * Math.PI) : 0) + Math.sin(time * 3 + e.id) * 0.03 }), v = clamp(Math.hypot(m.vx, m.vy) / 50, 0, 1), w = 12.5 * (1 + m.sq * 1.1), h = 10 * (1 - m.sq * 1.1), X = new Xf(g, x, y + 3 - z - h * 0.2, m.tilt * 0.8 + (air ? (Math.cos(e.atk) >= 0 ? 1 : -1) * f * 0.5 : 0));
  g.ellipse(x, y + 10, 13 - z * 0.15, 5, 0x1a0a14, 0.4, true); g.glow(x, y + 6, 30, 0xff8a30, 0.3 + k * 0.3);
  // it sags out at the foot
  if (!air) for (let i = -2; i <= 2; i++) { const o = x + i * w * 0.44 + Math.sin(m.walk + i) * 2 * v; g.ellipse(o, y + 9 - Math.abs(i), 4.6, 3 + Math.sin(time * 5 + i * 2) * 0.6, q(0xff7a2a)); }
  const P = [-w * 0.94, h * 0.7, -w, -h * 0.1, -w * 0.62, -h * 0.82, -w * 0.1, -h, w * 0.5, -h * 0.86, w * 0.96, -h * 0.2, w, h * 0.66, w * 0.4, h, -w * 0.5, h], S = (r: number) => P.map((n) => n * r);
  X.poly2(S(1.12), edge(q(0xe0501c))); X.poly2(P, q(0xff8a30)); X.poly2(S(0.72), q(0xffc850)); X.disc(-w * 0.1, h * 0.1, h * 0.42, q(0xfff0b0));
  // slabs of crust on it, sliding as it breathes
  for (const [u, r, a, L] of [[-0.62, -0.5, -0.5, 7.4], [0.12, -0.78, 0.1, 8.6], [0.72, -0.34, 0.8, 6.6], [-0.78, 0.36, 1.4, 5.6], [0.5, 0.52, 0.3, 7]] as const) { const o = X.pt(u * w * (1 + Math.sin(time * 2.4 + u * 5) * 0.05), r * h), Y = new Xf(g, o[0], o[1], X.ang + a); Y.q(-L / 2 - 0.8, -3.2, L + 1.6, 6.2, edge(q(0x4a2c40))); Y.q(-L / 2, -2.4, L, 4.6, q(0x6a4456)); Y.q(-L / 2, -2.4, L, 1.2, q(0xa87a80)); }
  // somebody's arm is still in there
  { const o = X.pt(w * 0.3, -h * 0.7), wv = Math.sin(time * 3.4 + e.id) * 4; limb(g, o, [o[0] + 5 + wv - m.vx * 0.05, o[1] - 11 - k * 4], 4, 4, 3, q(0x8a5060), 6); palm(new Xf(g, o[0] + 5 + wv - m.vx * 0.05, o[1] - 12 - k * 4, 0.4), 2.4, q(0xb07078)); }
  for (let i = 0; i < 2; i++) { const u = (time * 0.8 + i * 0.5 + e.id * 0.3) % 1; g.disc(x - w * 0.6 + i * w * 1.2, y - z + h * 0.4 + u * 9, 1.6 * (1 - u * 0.5), 0xffc850); }
}

/** half a cell, or all of one: gel, and the little rods it is always sorting */
function cell(g: Gfx, x: number, y: number, w: number, h: number, tilt: number, time: number, q: Tone, id: number, n: number) {
  const X = new Xf(g, x, y, tilt);
  X.q(-w - 1, -h - 1, w * 2 + 2, h * 2 + 2, edge(q(0x4aa858))); X.q(-w, -h, w * 2, h * 2, q(0x7ad86a)); X.q(-w + 1.6, -h + 1.6, w * 2 - 3.2, h * 2 - 3.2, q(0xa8f088)); X.q(-w, -h, w * 2, 1.4, q(0xf0ffd0)); X.q(-w + 2, -h + 2.6, 3, 2, q(0xffffff));
  for (let i = 0; i < n; i++) { const a = time * 0.8 + id + (i / n) * TAU, o = X.pt(Math.cos(a) * w * 0.42, Math.sin(a) * h * 0.4), Y = new Xf(g, o[0], o[1], a * 2 + time); Y.q(-3.4, -0.9, 6.8, 1.8, q(0x8a3a9a)); Y.q(-0.9, -3.4, 1.8, 6.8, q(0xb85ac0)); }
}
function mitote(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: k * 0.12 }), F = live || e.state === 'windup' ? e.atk : e.face, c = Math.cos(F), s = Math.sin(F), hop = Math.abs(Math.sin(m.walk)) * 2 * clamp(Math.hypot(m.vx, m.vy) / 50, 0, 1);
  if (live && e.t < MEET_T + 0.02) {
    const f = clamp(e.t / MEET_T, 0, 1), o = TEAR_W * Math.sin(Math.min(1, e.t / TEAR_T) * Q) * (1 - ease.inCubic(f) * 0.9), X0 = lerp(e.homeX, e.tx, f), Y0 = lerp(e.homeY, e.ty, f), H = [-1, 1].map((d): P2 => [X0 - s * o * d, Y0 + c * o * d - 2]);
    for (let i = 0; i < 4; i++) limb(g, [H[0][0] + (i - 1.5) * 2, H[0][1] + (i - 1.5) * 3], [H[1][0] + (i - 1.5) * 2, H[1][1] + (i - 1.5) * 3], Math.sin(time * 20 + i) * 3, 2, 2, q(0xa8f088), 6);
    for (const p of H) { g.ellipse(p[0], p[1] + 9, 8, 3, 0x0a0614, 0.35, true); cell(g, p[0], p[1], 6, 7.4, c * 0.4, time, q, e.id, 2); }
    return;
  }
  // it is always about to: a waist that pinches and lets go
  const p = 0.5 + 0.5 * Math.sin(time * 3 + e.id), o = (2.4 + p * 1.6) * (1 + k * 1.7), jit = k * Math.sin(time * 50) * 0.8;
  g.ellipse(x, y + 10, 12 + k * 4, 4, 0x0a0614, 0.35, true);
  for (const d of [-1, 1]) cell(g, x - s * o * d * (k > 0 ? 1 : 0) + (k > 0 ? 0 : o * d) + jit * d, y - 2 - hop + c * o * d * (k > 0 ? 1 : 0), 7.4 * (1 + m.sq), 8.2 * (1 - m.sq), m.tilt + d * 0.05, time * (d > 0 ? 1 : 1.1), q, e.id + d, 2);
  if (k < 0.3) { const X = new Xf(g, x, y - 2 - hop, m.tilt); X.q(-0.8, -7.6, 1.6, 15, q(0x5ab858)); }
  void TEAR_L;
}
function bud(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: k * 0.3 - (e.state === 'strike' ? 0.2 : 0) });
  g.ellipse(x, y + 6, 6, 2.4, 0x0a0614, 0.35, true);
  cell(g, x, y - 1 - Math.abs(Math.sin(m.walk)) * 3, 5 * (1 + m.sq), 5 * (1 - m.sq), m.tilt, time * 1.4, q, e.id, 1);
}

export function canister(g: Gfx, x: number, y: number, a: number, r: number, q: Tone, hot = 0) {
  const X = new Xf(g, x, y, a); X.glow(0, 0, r * 2.6, REACTORS.tosser, 0.12 + hot * 0.22);
  X.q(-r - 1, -r * 0.7 - 1, r * 2 + 2, r * 1.4 + 2, edge(q(0xc08a20))); X.q(-r, -r * 0.7, r * 2, r * 1.4, q(0xffc83a)); X.q(-r, -r * 0.7, r * 2, r * 0.36, q(0xfff0a0)); X.q(-r * 0.42, -r * 0.7, r * 0.84, r * 1.4, q(0x3a3450)); X.q(-r * 0.2, -r * 0.7, r * 0.4, r * 1.4, q(mix(0x9aff7a, 0xffffff, hot))); for (const d of [-1, 1]) X.q(d * r - 1.2, -r * 0.8, 2.4, r * 1.6, q(0x8a94b8));
}
function tosser(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const q = toned(look, wink), live = e.state === 'strike', F = live || e.state === 'windup' ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, c = Math.cos(F), n = Math.sin(F), fling = live ? after(e.t, 0, 0.3) : 0, m0 = rigs.get(e);
  const up = k > 0 ? k : 0, p: Pose = up || fling ? { a: F, ha: live ? F : -Q - s * 0.5 * up, hr: live ? 15 : 9 + up * 5, oa: live ? F + s * 0.4 : -Q + s * 0.3, or: live ? 12 : 8 + up * 5, lean: live ? s * 0.3 * fling : -s * 0.22 * up, low: up * 0.12, sharp: live } : { ...carry(F, 9, m0?.walk ?? 0), a: 0 };
  const m = figure(g, e, x, y, time, {
    s: 14, sx: 1.05, sy: 1.02, a: 0xd89a70, b: 0x9a5a58, h: 0xf0b090,
    back: (X, w, h, C, r: Rig) => {
      // three more on its back, grown fast
      for (let i = 0; i < 3; i++) { const o = X.pt(-s * (w + 1 - i * 3.4), -h - 1 - i * 1.6 + Math.sin(r.walk + i) * 0.6); canister(g, o[0], o[1], X.ang + 1.3 - i * 0.24 * s, 5.4, C); }
      const o = X.pt(-s * w * 0.8, h * 0.2), t = X.pt(-s * w * 0.1, -h - 6); limb(g, o, t, -s * 9, 5, 3.4, C(0xe08a80), 7);
    },
    front: (X, w, h, C) => { X.q(-w, h * 0.1, w * 2, 3, C(0x5a4468)); X.q(-w, h * 0.5, w * 2, h * 0.5, C(0x6a7aa8)); X.q(-w, h * 0.5, w * 2, 1.2, C(0xa8b8e0)); patches(X, w, h, e.id & 3, 6, 0xffd84a, C); },
  }, p, look, grow, wink);
  if (up) { const hx = x + Math.cos(m.ha) * m.hr, hy = y - 2 + Math.sin(m.ha) * m.hr * 0.9; canister(g, hx + s * 2, hy - 5, 0.3 * s + Math.sin(time * 40) * 0.05 * k, 7, q, k); }
  if (!live) return;
  // on its way over the floor
  let i = 0; while (i < 3 && e.t >= SKIPS[i]) i++;
  if (i > 2) return;
  const t0 = i ? SKIPS[i - 1] : 0, f = (e.t - t0) / (SKIPS[i] - t0), d0 = i ? 18 + i * SKIP_D : 10, d1 = 18 + (i + 1) * SKIP_D, d = lerp(d0, d1, f), h = Math.sin(f * Math.PI) * [26, 21, 25][i] + (i ? 0 : 14 * (1 - f));
  g.ellipse(x + c * d, y + n * d + 3, 6 - h * 0.08, 2.6, 0x0a0614, 0.4, true); canister(g, x + c * d, y + n * d - h - 3, time * 11 * s, 7, q, i / 3);
}

/** as thick as a man, ringed, open at the end */
function artery(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', F = live || e.state === 'windup' ? e.atk : e.face, m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0 }), v = clamp(Math.hypot(m.vx, m.vy) / 40, 0, 1);
  // caps pushed up all round it
  g.ellipse(x, y + 7, 14, 6, 0x120814, 0.5, true);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + e.id, X = new Xf(g, x + Math.cos(a) * 11, y + 6 + Math.sin(a) * 4.6, a * 0.7 + Math.sin(time * 9 + i) * 0.12 * v); X.q(-3.4, -3, 6.8, 5.6, edge(q(0x5a6288))); X.q(-2.6, -2.2, 5.2, 4, q(i % 3 ? 0x8a94b8 : 0xc89a58)); X.q(-2.6, -2.2, 5.2, 1, q(0xd0d8f0)); }
  let tip: P2, bend: number;
  const o: P2 = [x, y + 5];
  if (live) {
    const i = e.t < LASHED[0] + 0.2 ? 0 : 1, T = LASHED[i], d = i ? -1 : 1, f = clamp((e.t - T + 0.1) / 0.14, 0, 1), back = after(e.t, T + 0.08, 0.26), wait = e.t < T - 0.1, a = F + d * lerp(1.7, -VEIN_A, f * f), L = wait ? 34 : lerp(40, VEIN_R - 3, f) * (e.t > T + 0.08 ? 0.6 + 0.4 * back : 1);
    tip = [x + Math.cos(a) * L, y + Math.sin(a) * L * 0.92 - (1 - f) * 14]; bend = d * 24 * (1 - f) - d * 8 * f;
  } else { const a = k > 0 ? F + Math.PI * 0.75 * k : 0; tip = [x + (k > 0 ? Math.cos(a) * 22 * k : Math.sin(time * 2 + e.id) * 7 + Math.cos(F) * 8) - m.vx * 0.1, y - 27 - k * 9 + Math.sin(time * 3 + e.id) * 2]; bend = Math.sin(time * 2.4 + e.id) * 8 * (1 - k) + k * 16; }
  const P = limb(g, o, tip, bend, 11, 6.4, q(0xe04a5c), 12, live ? 0 : 1.4, time);
  // a pulse going up it, and its rings
  for (let i = 1; i < 12; i++) { const b = Math.atan2(P[i + 1 > 12 ? 12 : i + 1][1] - P[i][1], P[i + 1 > 12 ? 12 : i + 1][0] - P[i][0]), w = lerp(11, 6.4, i / 12), X = new Xf(g, P[i][0], P[i][1], b), on = (time * 9 + e.id) % 14; X.q(-0.8, -w / 2, 1.6, w, q(0x9a2448)); if (Math.abs(on - i) < 1.2) { X.q(-2.4, -w / 2 - 1.4, 4.8, w + 2.8, q(0xff8a8a)); X.q(-2.4, -w / 2 - 1.4, 4.8, 1.4, q(0xffe0d8)); } }
  const b = Math.atan2(tip[1] - P[10][1], tip[0] - P[10][0]), X = new Xf(g, tip[0], tip[1], b);
  X.poly2([-3, -4, 4, -6.6, 6.4, -5, 5, 0, 6.4, 5, 4, 6.6, -3, 4], edge(q(0xe04a5c))); X.poly2([-2, -3, 3.6, -5.4, 4.6, 0, 3.6, 5.4, -2, 3], q(0xff7a80)); X.poly2([2.4, -3.6, 5.2, -4.4, 4.2, 0, 5.2, 4.4, 2.4, 3.6], q(0x4a1030));
  if (k > 0.2) for (let i = 0; i < 2; i++) { const u = (time * 1.7 + i * 0.5) % 1; g.disc(tip[0] + Math.sin(i * 9) * 3, tip[1] + 4 + u * 12, 1.5, 0xff5a6a); }
}

/** the door: wheel, hinges, a yellow sign rubbed blank */
export function door(X: Xf, c: Tone, w = 13, h = 18) {
  X.q(-w - 1, -h - 1, w * 2 + 2, h * 2 + 2, edge(c(0x5a6690))); X.q(-w, -h, w * 2, h * 2, c(0x8492bc)); X.q(-w, -h, w * 2, 2, c(0xd0daf4)); X.q(-w, -h, 2, h * 2, c(0xb0bcdc)); X.q(-w + 3, -h + 4, w * 2 - 6, h * 2 - 8, c(0x6c7aa6)); X.q(-w + 4, -h + 5, w * 2 - 8, 7, c(0xffcc48)); for (let i = 0; i < 3; i++) X.poly2([-w + 6 + i * 6, -h + 12, -w + 9 + i * 6, -h + 12, -w + 11 + i * 6, -h + 5, -w + 8 + i * 6, -h + 5], c(0x3a3450));
  X.g.ring(...X.pt(0, 4), 5.4, 2.4, edge(c(0xb0bcdc))); X.g.ring(...X.pt(0, 4), 5, 1.4, c(0xe8eeff)); X.q(-0.8, -1, 1.6, 10, c(0xe8eeff)); X.q(-5, 3.2, 10, 1.6, c(0xe8eeff)); for (const v of [-h + 5, h - 8]) X.q(w - 1, v, 4, 5, c(0xb0bcdc));
}
function leadman(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', F = live || e.state === 'windup' ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, c = Math.cos(F), n = Math.sin(F), bash = live && e.t < BASH_T + 0.05, lift = live && e.t > BASH_T ? clamp((e.t - BASH_T) / (DOOR_T - BASH_T - 0.1), 0, 1) : 0, down = live ? clamp((e.t - DOOR_T + 0.1) / 0.1, 0, 1) : 0, m0 = rigs.get(e);
  const p: Pose = { a: F, ha: F, hr: 14, oa: F + s * 0.5, or: 12, lean: bash ? s * 0.26 : -s * 0.16 * k + (lift ? (down ? s * 0.3 : -s * 0.2) : 0), low: k * 0.2 + down * 0.2 * Math.exp(-(e.t - DOOR_T) * 4), sharp: live };
  const put = () => { const q = toned(look, wink), u = bash ? 17 : 14 - k * 5 + (lift ? 6 * down + 4 : 0), up = lift * 26 * (1 - down * down), X = new Xf(g, x + c * u, y + n * u * 0.8 - 1 - up + Math.sin(m0?.walk ?? 0) * 0.8, lift ? (down ? c * 0.5 * down : -s * 0.24 * lift) : c * 0.08); if (down) { X.fy = 1; door(X, q, 14, 16 - down * 5); } else door(X, q, Math.max(6, 13 * (0.55 + Math.abs(n) * 0.45)), 17); };
  if (n < -0.3) put();
  figure(g, e, x, y, time, {
    s: 20, sx: 1.05, sy: 1.12, a: 0x9aa4c8, b: 0x5c668c, h: 0x4a5480, big: 1.6,
    back: (X, w, h, C, r: Rig) => { legs(X, [-w * 0.5, w * 0.5], h, 5, 5, r, 1, 0x4a5480, C); for (const d of [-1, 1]) { const o = X.pt(d * w, -h * 0.4); lump(new Xf(g, o[0], o[1], 0), 0, 0, 5.4, 0xc87a88, C); } },
    front: (X, w, h, C) => { for (let i = 0; i < 3; i++) { X.q(-w, -h + 3 + i * h * 0.6, w * 2, h * 0.46, C([0xb0bada, 0x98a2c8, 0x808ab4][i])); X.q(-w, -h + 3 + i * h * 0.6, w * 2, 1.2, C(0xe0e8ff)); for (const d of [-1, 1]) X.q(d * (w - 3) - 1, -h + 6 + i * h * 0.6, 2, 2, C(0x4a5480)); } X.q(-w * 0.4, -h * 0.3, w * 0.8, 3, C(0xff8a60)); patches(X, w, h, e.id & 3, 5, 0xc87a88, C); },
  }, p, look, grow, wink);
  if (n >= -0.3) put();
}

export function drawReactors(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  switch (e.type) {
    case 'rodder': return rodder(g, e, x, y, k, time, look, wink, grow);
    case 'slagger': return slagger(g, e, x, y, k, time, look, wink);
    case 'mitote': return mitote(g, e, x, y, k, time, look, wink);
    case 'bud': return bud(g, e, x, y, k, time, look, wink);
    case 'tosser': return tosser(g, e, x, y, k, time, look, wink, grow);
    case 'artery': return artery(g, e, x, y, k, time, look, wink);
    default: return leadman(g, e, x, y, k, time, look, wink, grow);
  }
}
void block;
