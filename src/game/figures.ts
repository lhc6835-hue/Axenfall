// What every small folk of World Legacy is put together from: a cube with two square hands, sprung joints, the ways a blow
// is drawn back and let go, ears and belts. folkArt.ts and woodsArt.ts dress it.
import { soft } from './supple';
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { pulse, type Look } from './boss';
import type { Enemy } from './enemies';

const Q = Math.PI / 2, STEEL = 0xd4dcec, GOLD = 0xffcc50, LEATHER = 0x7a4a30;
/** nothing here is drawn round in black: the rim of a thing is its own colour, a little deeper */
/** how dark the line round a part is; the mutants wear a heavier one */
export const inked = { k: 0.24 };
export const edge = (c: number) => mix(c, 0x1c1440, inked.k);
/** a body: one flat block, lit along the top, and nothing on it that could pass for a face */
export function block(X: Xf, w: number, h: number, a: number, b: number) {
  X.q(-w, -h, w * 2, h * 2, edge(b)); X.q(-w, -h, w * 2 - 1, h * 2 - 1, a); X.q(-w, -h, w * 2 - 1, 1.6, mix(a, 0xffffff, 0.5)); X.q(-w, -h, 1.4, h * 2 - 1, mix(a, 0xffffff, 0.28)); X.q(w - 3, -h + 1.6, 2, h * 2 - 2.6, mix(a, b, 0.55));
}
export function palm(H: Xf, s: number, c: number) {
  H.q(-s, -s, s * 2, s * 2, edge(mix(c, 0x000000, 0.12))); H.q(-s, -s, s * 2 - 1, s * 2 - 1, c); H.q(-s, -s, s * 2 - 1, 1.2, mix(c, 0xffffff, 0.45));
}

// ---------------- how they move ----------------
export interface Rig {
  clock: number; x: number; y: number; vx: number; vy: number; walk: number; tilt: number;
  /** the sprung squash: over 0 it is wide, under 0 tall */
  sq: number; sqv: number;
  /** weapon: which way it points, which way the hand lies and how far; the other hand */
  a: number; ha: number; hr: number; oa: number; or: number; cape: number;
  state: string;
  trail: { x: number; y: number; a: number; t: number }[];
}
/** where a body wants its hands to be. sharp: no spring, the blow itself says where they are */
export interface Pose { a: number; ha: number; hr: number; oa: number; or: number; lean?: number; low?: number; sharp?: boolean; trail?: boolean }
export const rigs = new WeakMap<Enemy, Rig>();
export function rigOf(e: Enemy, x: number, y: number, time: number, p: Pose): Rig {
  let m = rigs.get(e);
  if (!m || time < m.clock || time - m.clock > 0.5) {
    rigs.set(e, (m = { clock: time, x, y, vx: 0, vy: 0, walk: e.id * 1.3, tilt: 0, sq: 0, sqv: 0, a: p.a, ha: p.ha, hr: p.hr, oa: p.oa, or: p.or, cape: 0, state: e.state, trail: [] }));
    return m;
  }
  const dt = Math.min(0.05, time - m.clock);
  m.clock = time;
  if (dt <= 0) return m;
  const vx = (x - m.x) / dt, vy = (y - m.y) / dt, g = Math.min(1, dt * 14), was = Math.hypot(m.vx, m.vy);
  m.x = x; m.y = y;
  m.vx += (vx - m.vx) * g; m.vy += (vy - m.vy) * g;
  const v = Math.hypot(m.vx, m.vy);
  m.walk += Math.min(v, 160) * dt * 0.17;
  m.tilt += (clamp(m.vx * 0.0034, -0.34, 0.34) + (p.lean ?? 0) + Math.sin(m.walk) * clamp(v / 60, 0, 1) * 0.075 - m.tilt) * Math.min(1, dt * 13);
  if (e.state !== m.state) { m.sqv += e.state === 'strike' ? -3 : e.state === 'recover' || e.state === 'stun' ? 4 : 0; m.state = e.state; }
  m.sqv += clamp((was - v) * 0.02, -0.6, 0.8);
  m.sqv += (((p.low ?? 0) - m.sq) * 300 - m.sqv * 21) * dt;
  m.sq = clamp(m.sq + m.sqv * dt, -0.3, 0.38);
  const r = p.sharp ? 1 : Math.min(1, dt * 15);
  m.a += angDiff(m.a, p.a) * r;
  m.ha += angDiff(m.ha, p.ha) * r;
  m.hr += (p.hr - m.hr) * r;
  m.oa += angDiff(m.oa, p.oa) * Math.min(1, dt * 15);
  m.or += (p.or - m.or) * Math.min(1, dt * 15);
  m.cape += (clamp(-m.vx * 0.012, -1.1, 1.1) - m.cape) * Math.min(1, dt * 7);
  while (m.trail.length && time - m.trail[0].t > 0.13) m.trail.shift();
  if (p.trail) m.trail.push({ x: m.ha, y: m.hr, a: m.a, t: time });
  return m;
}

/** a blow aimed along A from side s: k drawn back 0..1, f let go 0..1 */
export function blow(A: number, s: number, k: number, f: number, r: number, wide = 1): Pose {
  const back = ease.outCubic(k);
  if (f > 0) { const q = ease.outCubic(f); return { a: A + s * lerp(-2.35, 1.55, q) * wide, ha: A + s * lerp(-1.35, 0.75, q), hr: r + Math.sin(f * Math.PI) * 6, oa: A - s * 1.9, or: r * 0.8, lean: Math.cos(A) * 0.16 * Math.sin(f * Math.PI), low: 0.08, sharp: true, trail: f < 1 }; }
  return { a: A - s * lerp(0.9, 2.35, back) * wide, ha: A - s * lerp(0.7, 1.35, back), hr: r, oa: A + s * lerp(1.2, 0.5, back), or: r * 0.95, lean: -Math.cos(A) * 0.17 * back, low: 0.13 * back };
}
/** straight down: k swung up over the head and back, f let fall along A */
export function hew(A: number, k: number, f: number, r: number): Pose {
  const s = Math.cos(A) >= 0 ? 1 : -1, b = ease.outBack(clamp(k * 1.25, 0, 1)), a0 = -Q - s * 0.95 * b, h0 = -Q + s * (0.5 - 0.4 * b);
  if (f <= 0) return { a: a0, ha: h0, hr: r + 6 * b, oa: h0 - s * 0.7, or: r + 4 * b, lean: -s * 0.14 * b, low: -0.1 * b };
  const q = f * f, from = (u: number) => { let d = angDiff(u, A); if (d * s < -0.2) d += s * TAU; return u + d * q; };
  return { a: from(a0), ha: from(h0), hr: lerp(r + 6, r + 13, q), oa: A - s * 0.5, or: r + 3, lean: Math.cos(A) * 0.22 * q, low: 0.16 * q, sharp: true, trail: true };
}
/** blows that fall at set times: the one that is due, or the one just gone */
export function beat(A: number, t: number, at: number[], r: number, draw = 0.42, wide = 1): Pose {
  let i = at.findIndex((T) => t < T + 0.12);
  if (i < 0) i = at.length - 1;
  const T = at[i], s = i & 1 ? -1 : 1;
  return blow(A, s, clamp(1 - (T - t) / draw, 0, 1), clamp((t - T + 0.07) / 0.16, 0, 1), r, wide);
}
/** weapon over the shoulder, arms swinging with the walk */
export const carry = (F: number, r: number, w: number): Pose => { const s = Math.cos(F) >= 0 ? 1 : -1; return { a: s > 0 ? -0.95 : Math.PI + 0.95, ha: Q - s * (0.85 + Math.sin(w) * 0.18), hr: r, oa: Q + s * (0.95 + Math.sin(w) * 0.25), or: r }; };
/** done in: the weapon hangs to the ground */
export const spentPose = (F: number, r: number, time: number): Pose => { const s = Math.cos(F) >= 0 ? 1 : -1; return { a: s > 0 ? 0.62 : Math.PI - 0.62, ha: Q - s * 0.9, hr: r, oa: Q + s * 0.6, or: r * 0.9, lean: s * 0.12, low: 0.16 + Math.sin(time * 7) * 0.05 }; };

// ---------------- what they carry (grip at 0, pointing along +x) ----------------
export type Arm = (X: Xf, c: (q: number) => number) => void;
export const dagger: Arm = (X, c) => { X.q(-3, -1.5, 6, 3, edge(c(LEATHER))); X.q(-2, -1, 4, 2, c(LEATHER)); X.q(2, -3, 2, 6, c(GOLD)); X.tri(3.4, -2.6, 13.5, 0.6, 3.4, 2.6, edge(c(STEEL))); X.tri(4, -1.7, 12, 0.3, 4, 1.7, c(STEEL)); X.q(4, -0.2, 5, 1, c(0xffffff)); };

/** the smear a blade leaves: a crescent, broad by the blade and gone to nothing where it began */
export function smear(g: Gfx, m: Rig, r0: number, r1: number, c: number, time: number) {
  const T = m.trail, P: { h: number; d: number; a: number; k: number }[] = [];
  for (let i = 1; i < T.length; i++) { const p = T[i - 1], q = T[i], n = Math.max(1, Math.ceil(Math.abs(angDiff(p.a, q.a)) / 0.14)); for (let j = 0; j < n; j++) { const f = j / n; P.push({ h: p.x + angDiff(p.x, q.x) * f, d: lerp(p.y, q.y, f), a: p.a + angDiff(p.a, q.a) * f, k: clamp(1 - (time - lerp(p.t, q.t, f)) / 0.13, 0, 1) }); } }
  const at = (o: (typeof P)[0], r: number): [number, number] => [m.x + Math.cos(o.h) * o.d + Math.cos(o.a) * r, m.y + Math.sin(o.h) * o.d + Math.sin(o.a) * r];
  for (let i = 1; i < P.length; i++) for (const [w, col, al] of [[1, c, 0.5], [0.42, 0xffffff, 0.75]] as const) {
    const f0 = ((i - 1) / P.length) * w * P[i - 1].k, f1 = (i / P.length) * w * P[i].k, [ax, ay] = at(P[i - 1], r1 - (r1 - r0) * 0.8 * f0), [bx, by] = at(P[i - 1], r1), [cx, cy] = at(P[i], r1), [dx, dy] = at(P[i], r1 - (r1 - r0) * 0.8 * f1);
    g.tri(ax, ay, bx, by, cx, cy, col, al, true); g.tri(ax, ay, cx, cy, dx, dy, col, al, true);
  }
}

// ---------------- one of them, put together ----------------
export interface Fig {
  /** the cube: size, breadth and height, its two colours, the hands */
  s: number; sx: number; sy: number; a: number; b: number; h: number; arm?: Arm; len?: [number, number]; both?: number; big?: number;
  back?: (X: Xf, w: number, h: number, c: (q: number) => number, m: Rig) => void;
  front?: (X: Xf, w: number, h: number, c: (q: number) => number, m: Rig) => void;
  smear?: number;
  /** drawn in the other hand */
  off?: Arm; offA?: number;
}
export function figure(g: Gfx, e: Enemy, x: number, y: number, time: number, F: Fig, p: Pose, look: Look, grow = 1, wink = false) {
  const m = rigOf(e, x, y, time, p), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), hop = Math.abs(Math.sin(m.walk)) * 2.4 * v * (F.s > 16 ? 0.8 : 1);
  const w = F.s * F.sx * (1 + m.sq * 0.8) * grow, h = F.s * F.sy * (1 - m.sq) * grow, foot = (F.s * F.sy) / 2, Y = y + foot - h / 2 - hop, tilt = m.tilt;
  const gray = (q: number) => (look.flash ? mix(q, 0xffffff, e.boss ? 0.5 : 0.85) : look.stun ? mix(q, 0x7a7a88, 0.5) : wink ? mix(q, 0xffffff, 0.45) : q);
  const X = new Xf(g, x, Y, tilt), hx = x + Math.cos(m.ha) * m.hr, hy = Y + Math.sin(m.ha) * m.hr * 0.9, ox = x + Math.cos(m.oa) * m.or, oy = Y + Math.sin(m.oa) * m.or * 0.9;
  const far = Math.sin(m.ha) < -0.25, big = F.big ?? 1;
  const fist = (px: number, py: number, a: number) => { const H = new Xf(g, px, py, a); palm(H, big === 1 ? 2.6 : 2.6 + big, gray(F.h)); };
  const armed = () => {
    if (F.len) smear(g, m, F.len[0], F.len[1], F.smear ?? 0xe8f4ff, time);
    if (!F.arm) return fist(hx, hy, tilt);
    const W = new Xf(g, hx, hy, m.a, Math.cos(m.a) >= 0 ? 1 : -1);
    F.arm(W, gray);
    if (F.both) { const [bx, by] = W.pt(F.both, 0); fist(bx, by, m.a); }
    fist(hx, hy, m.a);
  };
  const offhand = () => { if (F.both) return; if (F.off) F.off(new Xf(g, ox, oy, (F.offA ?? 0) + tilt, 1), gray); else fist(ox, oy, tilt); };
  F.back?.(X, w / 2, h / 2, gray, m);
  if (far) armed();
  block(X, w / 2 + 1, h / 2 + 1, gray(F.a), gray(F.b));
  F.front?.(X, w / 2, h / 2, gray, m);
  offhand();
  if (!far) armed();
  return m;
}

/** long flat ears: they lag behind the head */
export const ears = (L: number, c: number, ring = false) => (X: Xf, w: number, h: number, q: (n: number) => number, m: Rig) => {
  const flap = clamp(m.sqv * 0.5 + Math.sin(m.walk * 2) * 1.2, -4, 4);
  for (const s of [-1, 1]) {
    const tip = s * (w + L), ty = -h * 0.55 - L * 0.12 + flap, t = Math.max(3, L * 0.34);
    X.poly2([s * (w - 1), ty - t * 0.4, s * (w + L * 0.4), ty - t - 1, tip + s * 2, ty - 1.4, s * (w + L * 0.5), ty + t + 1.4, s * (w - 1), ty + t + 2.4], edge(q(c)));
    X.poly2([s * (w - 1), ty + 0.4, s * (w + L * 0.4), ty - t + 0.2, tip, ty - 0.6, s * (w + L * 0.48), ty + t + 0.2, s * (w - 1), ty + t + 1], q(c));
    X.poly2([s * w, ty + 1.2, s * (w + L * 0.4), ty - t * 0.3 + 0.6, s * (w + L * 0.72), ty, s * (w + L * 0.42), ty + t * 0.55 + 0.4, s * w, ty + t * 0.6 + 0.6], q(mix(c, 0xff7a6a, 0.5)));
    if (ring) { const u = s * (w + L * 0.5), v = ty + t + 4; X.disc(u, v, 3.6, edge(q(GOLD))); X.disc(u, v, 2.6, q(GOLD)); }
  }
};
export const belt = (c: number, buckle: number) => (X: Xf, w: number, h: number, q: (n: number) => number) => { X.q(-w, h * 0.36, w * 2, Math.max(2, h * 0.24), q(c)); const b = Math.max(1.5, h * 0.17); X.q(-b, h * 0.32, b * 2, b * 2, q(buckle)); };

// ---------------- shared by beasts and by the great ones ----------------
/** four legs at a gallop */
export function legs(X: Xf, u: number[], v: number, L: number, wd: number, m: Rig, fast: number, c: number, q: (n: number) => number) {
  u.forEach((x, i) => { const a = m.walk * 1.5 + (i > 1 ? 2.4 : 0) + (i & 1) * 0.7, s = Math.sin(a) * 4.4 * fast, up = Math.max(0, Math.cos(a)) * 3 * fast; X.q(x + s - wd / 2 - 1, v - 1, wd + 2, L - up + 2, edge(q(i & 1 ? mix(c, 0x000000, 0.28) : c))); X.q(x + s - wd / 2, v, wd, L - up, q(i & 1 ? mix(c, 0x000000, 0.28) : c)); });
}

/** the coat: square plates of light that go round it in one flat ring. They burst when it is spent */
export function coat(g: Gfx, e: Enemy, x: number, y: number, R: number, c: number, time: number, open: boolean) {
  const n = 10, on = clamp(soft(e, 'coat', open ? 0 : 1, time, 11), 0, 1), away = open ? ease.outCubic(clamp(e.t / 0.4, 0, 1)) : 1 - on, owed = Math.min(6, e.marks[0] ?? 0);
  // thrown off outward when it is spent, drawn in again from outside when it gets up
  if (on < 0.96) g.ring(x, y, R - 4 + pulse(time, 6) * 3 - on * 8, 2, 0x6affa8, (0.5 + pulse(time, 6) * 0.4) * (1 - on));
  if (away >= 0.96) return;
  for (let i = 0; i < n; i++) {
    const a = time * 0.8 + (i / n) * TAU, X = x + Math.cos(a) * (R + away * 26), Y = y + Math.sin(a) * (R + away * 26), due = i < owed, B = new Xf(g, X, Y, a);
    B.q(-2, -6, 4, 12, edge(due ? 0xff5a6a : mix(c, 0xffffff, 0.35)), 0.8 * (1 - away)); B.q(-1, -5, 2, 10, due ? 0xff5a6a : mix(c, 0xffffff, 0.35), 1 - away); B.glow(0, 0, 11, due ? 0xff5a6a : c, 0.4 * (1 - away));
  }
}

export function stars(g: Gfx, x: number, y: number, time: number) {
  for (let i = 0; i < 4; i++) { const u = ((time * 0.7 + i / 4) % 1) * 2 - 1, X = Math.round(x + u * 20), Y = Math.round(y - Math.sin((u + 1) * Q) * 5), s = Math.abs(u) > 0.8 ? 1 : 2; g.rect(X - s, Y, s * 2 + 1, 1, 0xffe870); g.rect(X, Y - s, 1, s * 2 + 1, 0xffe870); }
}
