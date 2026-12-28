// The lesser ones of the quarantine ward: a patient whose sleeves grew longer than its arms, a guard who has become one with
// the tank on its back, a nurse that is mostly needle, one in whom the medicine turned to crystal, a dog out of two dogs, and
// one whose own ribs come up through the floor. Same springs as everybody (figures.ts), no faces.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import type { Look } from './boss';
import type { Enemy } from './enemies';
import { block, carry, edge, figure, legs, palm, rigOf, rigs, type Arm, type Pose, type Rig } from './figures';
import { limb } from './mutateArt';
import { lump, patches } from './ruinsArt';
import { spike } from './surgeryArt';
import { DARTS, DART_L, DART_T, LASHES, LASH_A, LASH_R, LEAPT, LEAP_GAP, RAY_L, RAY_T, RIDGE, RIDGE_D, SPRAY_R, SPRAY_T, WARDS, WHIRL_R, sprayAt } from './wards';

const Q = Math.PI / 2, BONE = 0xf6e8cc;
type Tone = (n: number) => number;
type P2 = [number, number];
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
const after = (t: number, T: number, w = 0.2) => (t < T ? 0 : Math.max(0, 1 - (t - T) / w));

/** wrapped tight, and still the sleeves go where they like */
function sleeve(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1;
  const whirl = live && t > LASHES[1] - 0.12 && t < LASHES[1] + 0.3, spin = whirl ? ease.outCubic(clamp((t - LASHES[1] + 0.12) / 0.38, 0, 1)) * TAU * 1.25 : 0;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 0, oa: F, or: 0, low: k * 0.2 - (live ? 0.14 * after(t, LASHES[0]) : 0), lean: -s * 0.16 * k + (live && !whirl ? s * 0.2 * after(t, LASHES[0], 0.3) : 0) }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), w = 7.6 * (1 + m.sq * 0.8), h = 9 * (1 - m.sq), Y = y - 1 - Math.abs(Math.sin(m.walk)) * 2.4 * v, X = new Xf(g, x, Y, m.tilt + (whirl ? Math.sin(spin) * 0.2 : 0));
  g.ellipse(x, y + 10, 10, 3.6, 0x0a0614, 0.35, true);
  // a sleeve is cloth on something long: it trails, whips out, and wraps round again
  const arm = (d: number) => {
    const o = X.pt(d * w * 0.8, -1); let a: number, L: number, bend: number;
    if (whirl) { a = F + (d > 0 ? 0 : Math.PI) + spin; L = WHIRL_R - 3; bend = -12; }
    else if (live && t < LASHES[0] + 0.24) { const f = clamp(t / LASHES[0], 0, 1), g0 = f * f, r = 1 - clamp((t - LASHES[0] - 0.08) / 0.16, 0, 1); a = F + d * lerp(1.9, -LASH_A * 0.8, g0); L = lerp(30, LASH_R - 3, g0) * lerp(0.6, 1, r); bend = d * 14 * (1 - g0); }
    else if (k > 0) { a = F + d * lerp(1.2, 2.2, k); L = 24 + k * 8; bend = d * 9; }
    else { a = Q + d * (0.5 + Math.sin(time * 2 + d) * 0.12) - m.vx * 0.006; L = 23; bend = d * -5; }
    const b: P2 = [o[0] + Math.cos(a) * L, o[1] + Math.sin(a) * L * 0.92]; limb(g, o, b, bend, 6.4, 4.4, q(0xfff0d8), 9, whirl ? 0 : 1.4, time + d);
    // buckles along it, and the knot at the end
    for (const u of [0.35, 0.7]) { const n = Math.sin(u * Math.PI) * bend, X0 = lerp(o[0], b[0], u) - Math.sin(a) * n, Y0 = lerp(o[1], b[1], u) + Math.cos(a) * n; g.rect(Math.round(X0 - 1.5), Math.round(Y0 - 1.5), 3, 3, q(0xb06a3a)); }
    lump(new Xf(g, b[0], b[1], a), 0, 0, 3.8, 0xffd8a0, q); g.beam(b[0], b[1], b[0] + Math.cos(a + 0.5) * 7, b[1] + Math.sin(a + 0.5) * 7, 2.4, q(0xb06a3a));
    if (whirl || (live && t < LASHES[0] + 0.1)) g.arc(x, y, L - 4, 6, Math.min(a, a - (whirl ? 1 : -d)), Math.max(a, a - (whirl ? 1 : -d)), 0xfff0d0, 0.45);
  };
  arm(-s);
  for (const d of [-1, 1]) X.q(d * 3.6 - 2, h, 4, 3.4 + Math.sin(m.walk + d) * v, edge(q(0x9a8a90)));
  block(X, w + 1, h + 1, q(0xfff2e0), q(0xc0a49c)); patches(X, w, h, e.id & 3, 5, 0xff9a7a, q);
  // straps across, and the two arms that no longer do anything folded in front
  for (const u of [-0.42, 0.62]) { X.q(-w, h * u - 1.4, w * 2, 3, q(0x8a4a34)); X.q(-w, h * u - 1.4, w * 2, 1, q(0xd08a58)); X.q(-1.6, h * u - 2, 3.2, 4, q(0xf0d080)); }
  X.g.beam(...X.pt(-w + 1, 3), ...X.pt(w - 2, 0), 4.4, edge(q(0xe0ccc0))); X.g.beam(...X.pt(-w + 1, 3), ...X.pt(w - 2, 0), 2.8, q(0xe8d8cc));
  // wisps on top
  for (let i = -1; i <= 1; i++) { const b = X.pt(i * 3.4, -h); limb(g, b, [b[0] + i * 3 - m.vx * 0.05 + Math.sin(time * 4 + i) * 1.4, b[1] - 6 + Math.abs(i)], i, 2, 1, q(0xff9a7a), 3); }
  arm(s);
}

/** the hose and its brass mouth */
const hose: Arm = (X, c) => { X.q(-6, -2.8, 15, 5.6, edge(c(0x5a6a80))); X.q(-5, -1.8, 13, 3.6, c(0x90a4b8)); X.q(-5, -1.8, 13, 1.2, c(0xd0dce8)); X.poly2([8, -3, 14, -5.4, 14, 5.4, 8, 3], edge(c(0xc08a30))); X.poly2([9, -2, 13, -4, 13, 4, 9, 2], c(0xffcc50)); X.q(-1, 2, 3, 5, edge(c(0x5a6a80))); };
function sprayer(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike' && e.t < SPRAY_T, F = live ? sprayAt(e, e.t) : e.state === 'windup' ? sprayAt(e, 0) + (e.atk - sprayAt(e, 0)) * (1 - k) : e.face, s = Math.cos(F) >= 0 ? 1 : -1, m0 = rigs.get(e);
  const p: Pose = k > 0 || live ? { a: F, ha: F, hr: 12 - k * 3 + (live ? Math.sin(time * 50) * 0.8 : 0), oa: F + s * 0.7, or: 9, lean: -s * (0.12 * k + (live ? 0.14 : 0)), low: 0.14 * k, sharp: live } : { ...carry(F, 9, m0?.walk ?? 0), a: Q - s * 0.8, ha: Q - s * 0.8, hr: 10 };
  const back = (X: Xf, w: number, h: number, c: Tone, m: Rig) => {
    // the tank: it has grown round it, and somebody's spare arm steadies it
    const u = -s * (w + 5), sw = (k > 0 ? k * 1.4 * Math.sin(time * 40) : 0) + Math.sin(time * 3) * 0.4; X.q(u - 5.6, -h - 5 + sw, 11.2, 20, edge(c(0x3a9a6a))); X.q(u - 4.6, -h - 4 + sw, 9.2, 18, c(0x4ac888)); X.q(u - 4.6, -h - 4 + sw, 2.4, 18, c(0xc0ffd0)); X.q(u - 4.6, 0 + sw, 9.2, 3, c(0x2a6a58)); X.q(u - 2, -h - 8 + sw, 4, 4, c(0xb0c0d0)); X.glow(u, -h + 4, 20, WARDS.sprayer, 0.12 + k * 0.4);
    const a = X.pt(-s * w * 0.4, -h), b = X.pt(u, -h - 9 + sw); limb(g, a, b, s * -5, 4.4, 3, c(0xff9a8a), 6); palm(new Xf(g, b[0], b[1], 0.5), 2.2, c(0xff9a8a));
    const n = X.pt(u, 5), hx = m.x + Math.cos(m.ha) * m.hr, hy = m.y + Math.sin(m.ha) * m.hr; limb(g, n, [hx, hy], s * 9, 3.4, 3, c(0x5a6a80), 8);
  };
  figure(g, e, x, y, time, { s: 13.5, sx: 1.02, sy: 1.08, a: 0xffd23c, b: 0xc07a28, h: 0x4a5a78, back, arm: hose, len: [4, 14], front: (X, w, h, c) => { X.q(-w, h * 0.1, w * 2, 3.4, c(0x3a3450)); for (let i = -1; i < 1; i++) X.poly2([i * 5 + 2, h * 0.1 + 3.4, i * 5 + 4.4, h * 0.1 + 3.4, i * 5 + 6.4, h * 0.1, i * 5 + 4, h * 0.1], c(0xffe88a)); patches(X, w, h, e.id & 3, 7, 0x7af0a0, c); X.q(-w - 1, h - 3, w * 2 + 2, 4, c(0x4a5a78)); } }, p, look, grow, wink);
  if (!live) return;
  // the jet: broad, ragged, and brightest down the middle
  const c = Math.cos(F), n = Math.sin(F), f = clamp(e.t / 0.06, 0, 1) * clamp((SPRAY_T - e.t) / 0.06, 0, 1), L = SPRAY_R * f, at = (u: number, v: number): P2 => [x + c * u - n * v, y - 2 + n * u + c * v], d = e.id & 1 ? -1 : 1;
  for (const [w, col, al] of [[13, 0x2a9a6a, 0.75], [9, 0x6af0a0, 0.95], [4, 0xf0ffd8, 1]] as const) { const P: number[] = [...at(22, -2), ...at(22, 2)]; for (let i = 1; i <= 5; i++) { const u = 22 + ((L - 22) * i) / 5; P.push(...at(u, w * (i / 5) ** 0.7 + d * i * i * 0.6 + Math.sin(time * 40 + i * 2) * 1.6)); } for (let i = 5; i >= 1; i--) { const u = 22 + ((L - 22) * i) / 5; P.push(...at(u, -w * (i / 5) ** 0.7 + d * i * i * 0.6 + Math.cos(time * 44 + i * 2) * 1.6)); } for (let i = 2; i + 3 < P.length; i += 2) g.tri(P[0], P[1], P[i], P[i + 1], P[i + 2], P[i + 3], col, al, true); }
  g.glow(...at(L * 0.6, 0), 34, 0x7aff9a, 0.4 * f);
}

/** a syringe as long as itself, and two little hands to steer it */
function lancet(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', F = e.state === 'windup' || live ? e.atk : e.face, c = Math.cos(F), n = Math.sin(F), fy = c >= 0 ? 1 : -1, i = live ? Math.floor(e.sub) : 0, f = i ? (e.t - DARTS[i - 1]) / DART_T : 2, dash = f < 1 ? 1 : after(e.t, i ? DARTS[i - 1] + DART_T : 0, 0.12) * (live ? 1 : 0);
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 9, oa: F, or: 8, low: k * 0.16 - dash * 0.2, lean: c * (dash * 0.3 - k * 0.2) }), v = clamp(Math.hypot(m.vx, m.vy) / 70, 0, 1), Y = y - 6 + Math.sin(time * 3 + e.id) * 1.6, back = live ? 0 : k * 9, w = 7.4 * (1 + m.sq * 0.7), h = 7.8 * (1 - m.sq);
  g.ellipse(x, y + 11, 9, 3.4, 0x0a0614, 0.35, true);
  if (f < 1) for (let j = 1; j < 5; j++) { const u = -j * DART_L * 0.2 * f, X = new Xf(g, x + c * u, Y + n * u, m.tilt); X.q(-w, -h, w * 2, h * 2, WARDS.lancet, 0.34 - j * 0.07); }
  // no feet: it hangs from the tubes it was fed by
  for (const d of [-1, 0, 1]) limb(g, [x + d * 4, Y + h - 2], [x + d * 6 - m.vx * 0.12 + Math.sin(time * 3 + d) * 2, Y + h + 11 - Math.abs(d) * 2], d * 2, 3, 1.4, q(d ? 0x3aa8b8 : 0xff8aa0), 6, 1, time);
  const X = new Xf(g, x, Y, m.tilt); block(X, w + 1, h + 1, q(0x8af0e0), q(0x2a8a98)); X.q(-w, -h, w * 2, h * 0.7, q(0xf0fffa)); X.q(-w, -h * 0.34, w * 2, 1.4, q(0x2a8a98)); for (const [a, b, o, r] of [[-1.4, -h * 0.95, 2.8, h * 0.52], [-3.2, -h * 0.8, 6.4, 2.6]] as const) X.q(a, b, o, r, q(0xff5a7a)); patches(X, w, h * 0.6, e.id & 3, 5, 0xffa0a8, q);
  // the great needle
  const o: P2 = [x + c * (3 - back) - n * 2, Y + n * (3 - back) + 5], S = new Xf(g, o[0], o[1], F, fy), pump = live ? dash * 5 : -k * 4;
  S.q(-13 + pump, -1.2, 10, 2.4, q(0xb0c4d8)); S.q(-15 + pump, -4.4, 3, 8.8, edge(q(0x6a80a0))); S.q(-14.4 + pump, -3.6, 1.8, 7.2, q(0xe0ecf8)); S.q(-5, -5.6, 21, 11.2, edge(q(0x4a90a8))); S.q(-4, -4.6, 19, 9.2, q(0xd8fff8)); S.q(-3 + pump, -3.4, 17 - pump, 6.8, q(mix(0xff5a8a, 0xffd0a0, k))); S.q(-3 + pump, -3.4, 17 - pump, 1.8, q(0xffc0d0)); for (let j = 0; j < 4; j++) S.q(1 + j * 4, 2, 1, 2.6, q(0x2a7088)); S.q(15, -3, 3, 6, q(0x90a8c0)); S.tri(18, -1.9, 38, 0, 18, 1.9, edge(q(0x90a8c0))); S.tri(18, -1.2, 36, 0, 18, 1.2, q(0xffffff)); if (k > 0.3 || dash) S.glow(36, 0, 14, 0xffa0c0, 0.7 * Math.max(k, dash));
  for (const u of [-2, 9]) { const p = S.pt(u, 5); limb(g, X.pt(u > 0 ? c * 5 : -c * 3, 4), p, 2, 3.4, 2.8, q(0x8af0e0), 4); palm(new Xf(g, p[0], p[1], F), 2.4, q(0xf0fffa)); }
  void v;
}

/** the crystal took the arms first: they are two horns of it now, and what jumps between them goes a long way */
function glower(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face, c = Math.cos(F), n = Math.sin(F), fired = live && t >= RAY_T ? Math.exp(-(t - RAY_T) * 9) : 0;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 9, oa: F, or: 9, low: k * 0.16 - fired * 0.14, lean: -c * (k * 0.12 + fired * 0.26) }), v = clamp(Math.hypot(m.vx, m.vy) / 50, 0, 1), w = 8.4 * (1 + m.sq * 0.7), h = 8.6 * (1 - m.sq), Y = y - Math.abs(Math.sin(m.walk)) * 2 * v, X = new Xf(g, x, Y, m.tilt), on = Math.max(k, fired), C = 0x7aff9a;
  g.ellipse(x, y + 10, 11, 4, 0x0a0614, 0.35, true); g.glow(x, Y - 4, 26 + on * 16, C, 0.22 + on * 0.4 + 0.06 * Math.sin(time * 5));
  /** one shard: foot, direction, length, width */
  const shard = (px: number, py: number, a: number, L: number, W: number, hue = C) => { const Z = new Xf(g, px, py, a); Z.poly2([-2, -W - 1.2, L * 0.6, -W * 0.8 - 1.2, L + 2.4, 0, L * 0.6, W * 0.8 + 1.2, -2, W + 1.2], edge(q(mix(hue, 0x0a5a60, 0.5)))); Z.poly2([-1, -W, L * 0.6, -W * 0.8, L, 0, -1, 0], q(mix(hue, 0xffffff, 0.5 + on * 0.4))); Z.poly2([-1, 0, L, 0, L * 0.6, W * 0.8, -1, W], q(mix(hue, 0x1a8a7a, 0.35 - on * 0.3))); };
  for (const [u, a, L, W] of [[-5, -2.2, 15, 3.4], [5, -0.95, 14, 3.2], [0, -1.5, 20, 4], [-8, -2.8, 10, 2.8], [8, -0.35, 10, 2.8]] as const) { const p = X.pt(u, -h + (Math.abs(u) > 6 ? 5 : 2)); shard(p[0], p[1], a + m.tilt + Math.sin(time * 2 + u) * 0.03, L, W); }
  for (const d of [-1, 1]) X.q(d * 4.4 - 2.4, h - 1, 4.8, 4.4 + Math.sin(m.walk + d * Q) * v * 1.4, edge(q(0x5a6a9a)));
  block(X, w + 1, h + 1, q(0xb8c8ec), q(0x566a9c)); X.q(-w, h * 0.3, w * 2, h * 0.7, q(0x6a7ab0)); X.q(-w, h * 0.3, w * 2, 1.2, q(0xe0ecff));
  // it shows through its skin in cracks
  for (const [a, b, r, d] of [[-7, 5, -3, 3], [-3, 3, -1, -4], [-1, -4, 4, -7]] as const) { X.g.beam(...X.pt(a, b), ...X.pt(r, d), 2.6, q(0x2a7a7a)); X.g.beam(...X.pt(a, b), ...X.pt(r, d), 1.3, q(mix(C, 0xffffff, on))); }
  const H = [-1, 1].map((d) => { const a = k > 0 || live ? F + d * lerp(1.1, 0.42, Math.max(k, live ? 1 : 0)) : Q - d * (0.8 + Math.sin(m.walk) * 0.2 * v), o: P2 = [x + Math.cos(a) * 9, Y + 1 + Math.sin(a) * 8]; shard(o[0], o[1], k > 0 || live ? F + d * 0.16 : a, 16 + on * 3, 3.6, 0x5af0c8); return [o[0] + Math.cos(F) * 18, o[1] + Math.sin(F) * 18] as P2; });
  if (on > 0.05) { const o: P2 = [(H[0][0] + H[1][0]) / 2, (H[0][1] + H[1][1]) / 2], r = 2 + on * 4 + Math.sin(time * 40) * 0.8; g.glow(...o, 12 + on * 22, C, 0.8 * on); const Z = new Xf(g, o[0], o[1], time * 7); Z.q(-r, -r, r * 2, r * 2, q(0xf4fff0)); for (let i = 0; i < 4; i++) { const a = i * 1.57 + time * 5, R = 20 * (1 - ((time * 3 + i * 0.25) % 1)); g.beam(o[0] + Math.cos(a) * R, o[1] + Math.sin(a) * R, o[0] + Math.cos(a) * R * 0.6, o[1] + Math.sin(a) * R * 0.6, 1.6, 0xd0ffd8, k); }
    if (fired > 0.02) { const e1: P2 = [x + c * RAY_L, Y + n * RAY_L]; g.glowLine(...o, ...e1, 20, C, 0.9 * fired); g.beam(...o, ...e1, 13 * fired, 0x3ad088); g.beam(...o, ...e1, 8 * fired, 0xb0ffb8); g.beam(...o, ...e1, 4 * fired, 0xffffff); g.glow(...e1, 24, C, fired); } }
}

/** two dogs that were one litter too many: one long body, two square muzzles strapped shut, six legs */
function hound(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', T = LEAPT + LEAP_GAP, i = live ? Math.floor(e.sub) : 0, u = i ? clamp((e.t - (i - 1) * T) / LEAPT, 0, 1) : 1, air = live && u < 1 ? Math.sin(u * Math.PI) : 0, F = live || k > 0 ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 0, oa: F, or: 0, low: k * 0.34 + (live && u >= 1 ? 0.12 : 0) }), v = clamp(Math.hypot(m.vx, m.vy) / 70, 0, 1), Y = y - 3 - air * 15 - Math.abs(Math.sin(m.walk * 1.4)) * 1.6 * v + m.sq * 8, X = new Xf(g, x, Y, m.tilt * 0.5 + (air ? s * lerp(-0.4, 0.34, u) : 0), 1), c = 0xff8a6a;
  g.ellipse(x, y + 9, 15 - air * 4, 4.4 - air, 0x0a0614, 0.35, true);
  legs(X, [-9, -4, 6, 11].map((n) => n * s), 4, 8 - k * 3 - air * 2, 3.6, m, Math.max(v, air), c, q);
  // tail: bare bone, up like a whip
  limb(g, X.pt(-s * 12, -3), X.pt(-s * (22 - k * 3), -15 - air * 6 + Math.sin(time * 6) * 3), s * 6, 4, 1.4, q(BONE), 7);
  X.q(-13, -7, 26, 13, edge(q(0xa03a48))); X.q(-12, -6, 24, 11, q(c)); X.q(-12, -6, 24, 2, q(0xffd0a8)); X.q(-12, 1, 24, 4, q(0xc85060));
  // its back has split, and the ribs keep it open
  X.q(-8, -5, 14, 4.4, q(0x6a1438)); for (let j = -2; j <= 2; j++) { const p = X.pt(j * 3.4 - s, -5), L = 7 + (j & 1) * 2 + k * 3; const Z = new Xf(g, p[0], p[1], -Q - s * 0.5 + Math.sin(time * 3 + j) * 0.05); Z.tri(0, -2, 0, 2, L + 1, 0, edge(q(BONE))); Z.tri(0, -1.2, 0, 1.2, L, 0, q(BONE)); }
  // a collar with its number, two necks, two heads
  X.q(s * 9 - 2.4, -7.6, 4.8, 14, edge(q(0x4a5a78))); X.q(s * 9 - 1.4, -6.6, 2.8, 12, q(0x8a9cc0)); X.q(s * 9 - 1.4, 5, 2.8, 4, q(0xffd23c));
  for (const [j, dy] of [[1, -9], [0, 2]] as const) {
    const b: P2 = X.pt(s * (19 - k * 5 + (live ? 2 : 0) - j * 2), dy - 1 + Math.sin(time * 5 + j * 2) * 0.8 - k * 1.5), a = (s > 0 ? 0 : Math.PI) + (F - (s > 0 ? 0 : Math.PI)) * 0.4 + (j ? -0.16 : 0.1) * s, H = new Xf(g, b[0], b[1], a, s), bite = live ? (i === 3 && u > 0.8 ? 0 : 0.8) : k * 0.8 + 0.12;
    limb(g, X.pt(s * 10, dy * 0.4), b, j ? -3 : 2, 7, 6, q(c), 5);
    H.q(-6, -6, 11, 11, edge(q(0xa03a48))); H.q(-5, -5, 9, 9, q(c)); H.q(-5, -5, 9, 1.8, q(0xffd0a8));
    for (const o of [-4.4, 0]) H.tri(o, -5, o - 3.4, -11 + j, o + 3.4, -5, edge(q(0xa03a48)));
    const U = new Xf(g, ...H.pt(3, -1), a - bite * 0.4 * s, s), D = new Xf(g, ...H.pt(3, 1), a + bite * 0.6 * s, s); D.q(-1, 0, 11, 4, edge(q(0xa03a48))); D.q(0, 0, 9, 2.8, q(0xe06a5a)); U.q(-1, -4.6, 13, 5, edge(q(0xa03a48))); U.q(0, -3.6, 11, 3.6, q(0xffa884)); for (const o of [3, 6.4, 9.6]) { U.tri(o - 1.6, 0, o, 3.8, o + 1.6, 0, q(BONE)); D.tri(o - 2.6, 0.4, o - 1, -3, o + 0.6, 0.4, q(BONE)); }
    // what is left of the muzzle's strap
    H.q(3.4, -5.6, 1.8, 11, q(0x4a5a78));
  }
}

/** the largest: a hunch of plates; one hand is a spade of bone, and it drives it in */
function ridger(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face, c = Math.cos(F), n = Math.sin(F), s = c >= 0 ? 1 : -1, hit = live ? Math.exp(-t * 5) : 0;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 10, oa: F, or: 10, low: live ? 0.26 * hit : -0.1 * k, lean: live ? c * 0.3 * hit : -c * 0.2 * k }), v = clamp(Math.hypot(m.vx, m.vy) / 40, 0, 1), w = 11.4 * (1 + m.sq * 0.6), h = 10.4 * (1 - m.sq), Y = y - 2 - Math.abs(Math.sin(m.walk)) * 1.8 * v, X = new Xf(g, x, Y, m.tilt);
  // its bones, coming up in a row
  if (live) for (let i = 0; i < RIDGE.length; i++) { const f = t < RIDGE[i] ? 0 : t < RIDGE[i] + 0.05 ? (t - RIDGE[i]) / 0.05 : 1 - ease.inCubic(clamp((t - RIDGE[i] - 0.16) / 0.26, 0, 1)); if (f <= 0) continue; const u = 14 + (i + 1) * RIDGE_D, bx = x + Math.cos(e.atk) * u, by = y + Math.sin(e.atk) * u; for (const [a, b, L, W, r] of [[-7, -3, 17, 4, -2.4], [7, -2, 18, 4, -0.7], [0, 4, 27, 5.4, F]] as const) spike(g, bx + a, by + b, r, (L + i) * f, W); }
  g.ellipse(x, y + 12, 15, 5, 0x0a0614, 0.38, true);
  const arm = (d: number) => {
    const big = d === s, o = X.pt(d * w * 0.8, -3); let b: P2 = [o[0] + d * 7, y + 6 + Math.sin(m.walk + d) * 3 * v];
    if (big && k > 0) b = [lerp(b[0], x - c * 6 + d * 4, k), lerp(b[1], Y - 27, k)]; else if (big && live) b = [lerp(x + c * 17, b[0], clamp((t - 0.5) / 0.3, 0, 1)), lerp(y + 5 + n * 12, b[1], clamp((t - 0.5) / 0.3, 0, 1))];
    limb(g, o, b, d * 5, big ? 8 : 6, big ? 6.4 : 4.4, q(0xb08af0), 6); if (!big) return palm(new Xf(g, b[0], b[1], 0), 3.2, q(0xd8c0ff));
    const r = k > 0 ? lerp(Q, -Q, k) : live ? lerp(F * 0.3 + Q * 0.7, Q, clamp(t, 0, 1)) : Q, S = new Xf(g, b[0], b[1], s > 0 ? r : Math.PI - r, s); S.poly2([-5, -7, 6, -9, 18, 0, 6, 9, -5, 7], edge(q(BONE))); S.poly2([-4, -5.6, 6, -7.4, 15.6, 0, -4, 0], q(0xffffff)); S.poly2([-4, 0, 15.6, 0, 6, 7.4, -4, 5.6], q(0xe0ccb4)); for (const p of [-3, 1]) S.q(p, -6, 1.6, 12, q(0xb08a98));
  };
  arm(-s);
  // plates down its back, each over the next
  for (const [u, v0, L, a] of [[-9, -5, 15, -2.5], [-4, -9, 19, -1.95], [4, -9, 19, -1.2], [9, -5, 15, -0.64]] as const) { const p = X.pt(u, v0), Z = new Xf(g, p[0], p[1], a + m.tilt + Math.sin(time * 2 + u) * 0.04 * (1 + k * 2)); Z.poly2([-4, -5.4, L * 0.5, -5, L + k * 3 + 2, 0, L * 0.5, 5, -4, 5.4], edge(q(BONE))); Z.poly2([-3, -4.2, L * 0.5, -3.8, L + k * 3, 0, -3, 0], q(0xfff8e8)); Z.poly2([-3, 0, L + k * 3, 0, L * 0.5, 3.8, -3, 4.2], q(0xd8c0b4)); }
  for (const d of [-1, 1]) X.q(d * 6 - 3, h - 1, 6, 5 + Math.sin(m.walk + d * Q) * v * 1.6, edge(q(0x6a4aa8)));
  block(X, w + 1, h + 1, q(0xc8a0ff), q(0x6a4ab8)); X.q(-w, h * 0.34, w * 2, h * 0.66, q(0x5a6a98)); X.q(-w, h * 0.34, w * 2, 1.4, q(0xb0c0e8)); patches(X, w, h, e.id & 3, 11, 0xff8ac0, q);
  // the hospital's tag, still tied on
  { const p = X.pt(-s * 6, h * 0.3); g.line(p[0], p[1], p[0], p[1] + 4, q(0xfff0d8), 1); const Z = new Xf(g, p[0], p[1] + 4, -m.tilt * 2); Z.q(-2.6, 0, 5.2, 7, edge(q(0xc0a080))); Z.q(-1.8, 0.8, 3.6, 5.4, q(0xfff0d8)); }
  arm(s);
}

/** the lesser mutants of the quarantine ward */
export function drawWards(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  switch (e.type) {
    case 'sleeve': return sleeve(g, e, x, y, k, time, look, wink);
    case 'sprayer': return sprayer(g, e, x, y, k, time, look, wink, grow);
    case 'lancet': return lancet(g, e, x, y, k, time, look, wink);
    case 'glower': return glower(g, e, x, y, k, time, look, wink);
    case 'hound': return hound(g, e, x, y, k, time, look, wink);
    default: return ridger(g, e, x, y, k, time, look, wink);
  }
}
