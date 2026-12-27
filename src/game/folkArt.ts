// The folk of World Legacy. Goblins, orcs and the hero are the player's own cube, made small, broad or tall: a flat block,
// two little square hands and something to hit with. Nobody has a face; one knows them by ears, hoods and helmets.
// They move as the player does. Nothing is put in its place: hands and blades travel there on springs, a run leans the
// body, a stop squashes it, and a blow is drawn back, let go, and followed through. All of it is kept per screen.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { paint, pulse, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { BLOWS, CAUGHT, FOLK, HIT, LEAP_T, SWING, folkWind } from './legacy';
import { STOPS, landsAt } from './quests';

const Q = Math.PI / 2, IRON = 0x8a94a8, STEEL = 0xd4dcec, WOOD = 0x8a5a34, WOODL = 0xb8824a, BONE = 0xfff0d0, GOLD = 0xffcc50, LEATHER = 0x7a4a30;
/** nothing here is drawn round in black: the rim of a thing is its own colour, a little deeper */
export const edge = (c: number) => mix(c, 0x1c1440, 0.24);
/** a body: one flat block, lit along the top, and nothing on it that could pass for a face */
function block(X: Xf, w: number, h: number, a: number, b: number) {
  X.q(-w, -h, w * 2, h * 2, edge(b)); X.q(-w, -h, w * 2 - 1, h * 2 - 1, a); X.q(-w, -h, w * 2 - 1, 1.6, mix(a, 0xffffff, 0.5)); X.q(-w, -h, 1.4, h * 2 - 1, mix(a, 0xffffff, 0.28)); X.q(w - 3, -h + 1.6, 2, h * 2 - 2.6, mix(a, b, 0.55));
}
function palm(H: Xf, s: number, c: number) {
  H.q(-s, -s, s * 2, s * 2, edge(mix(c, 0x000000, 0.12))); H.q(-s, -s, s * 2 - 1, s * 2 - 1, c); H.q(-s, -s, s * 2 - 1, 1.2, mix(c, 0xffffff, 0.45));
}

// ---------------- how they move ----------------
interface Rig {
  clock: number; x: number; y: number; vx: number; vy: number; walk: number; tilt: number;
  /** the sprung squash: over 0 it is wide, under 0 tall */
  sq: number; sqv: number;
  /** weapon: which way it points, which way the hand lies and how far; the other hand */
  a: number; ha: number; hr: number; oa: number; or: number; cape: number;
  state: string;
  trail: { x: number; y: number; a: number; t: number }[];
}
/** where a body wants its hands to be. sharp: no spring, the blow itself says where they are */
interface Pose { a: number; ha: number; hr: number; oa: number; or: number; lean?: number; low?: number; sharp?: boolean; trail?: boolean }
const rigs = new WeakMap<Enemy, Rig>();
function rigOf(e: Enemy, x: number, y: number, time: number, p: Pose): Rig {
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
function blow(A: number, s: number, k: number, f: number, r: number, wide = 1): Pose {
  const back = ease.outCubic(k);
  if (f > 0) { const q = ease.outCubic(f); return { a: A + s * lerp(-2.35, 1.55, q) * wide, ha: A + s * lerp(-1.35, 0.75, q), hr: r + Math.sin(f * Math.PI) * 6, oa: A - s * 1.9, or: r * 0.8, lean: Math.cos(A) * 0.16 * Math.sin(f * Math.PI), low: 0.08, sharp: true, trail: f < 1 }; }
  return { a: A - s * lerp(0.9, 2.35, back) * wide, ha: A - s * lerp(0.7, 1.35, back), hr: r, oa: A + s * lerp(1.2, 0.5, back), or: r * 0.95, lean: -Math.cos(A) * 0.17 * back, low: 0.13 * back };
}
/** blows that fall at set times: the one that is due, or the one just gone */
function beat(A: number, t: number, at: number[], r: number, draw = 0.42, wide = 1): Pose {
  let i = at.findIndex((T) => t < T + 0.12);
  if (i < 0) i = at.length - 1;
  const T = at[i], s = i & 1 ? -1 : 1;
  return blow(A, s, clamp(1 - (T - t) / draw, 0, 1), clamp((t - T + 0.07) / 0.16, 0, 1), r, wide);
}
/** weapon over the shoulder, arms swinging with the walk */
const carry = (F: number, r: number, w: number): Pose => { const s = Math.cos(F) >= 0 ? 1 : -1; return { a: s > 0 ? -0.95 : Math.PI + 0.95, ha: Q - s * (0.85 + Math.sin(w) * 0.18), hr: r, oa: Q + s * (0.95 + Math.sin(w) * 0.25), or: r }; };
/** done in: the weapon hangs to the ground */
const spentPose = (F: number, r: number, time: number): Pose => { const s = Math.cos(F) >= 0 ? 1 : -1; return { a: s > 0 ? 0.62 : Math.PI - 0.62, ha: Q - s * 0.9, hr: r, oa: Q + s * 0.6, or: r * 0.9, lean: s * 0.12, low: 0.16 + Math.sin(time * 7) * 0.05 }; };

// ---------------- what they carry (grip at 0, pointing along +x) ----------------
type Arm = (X: Xf, c: (q: number) => number) => void;
const dagger: Arm = (X, c) => { X.q(-3, -1.5, 6, 3, edge(c(LEATHER))); X.q(-2, -1, 4, 2, c(LEATHER)); X.q(2, -3, 2, 6, c(GOLD)); X.tri(3.4, -2.6, 13.5, 0.6, 3.4, 2.6, edge(c(STEEL))); X.tri(4, -1.7, 12, 0.3, 4, 1.7, c(STEEL)); X.q(4, -0.2, 5, 1, c(0xffffff)); };
const cleaver: Arm = (X, c) => {
  X.q(-7, -2.5, 16, 5, edge(c(WOOD))); X.q(-6, -1.5, 14, 3, c(WOOD)); X.q(-3, -1.5, 2, 3, c(WOODL)); X.q(1, -1.5, 2, 3, c(WOODL)); X.q(-9, -3, 4, 6, edge(c(GOLD))); X.q(-8, -2, 2, 4, c(GOLD));
  X.q(8, -5, 27, 14, edge(c(0x9aa6bc))); X.tri(34, -5, 39, 2, 34, 9, edge(c(0x9aa6bc))); X.q(9, -4, 25, 12, c(0x9aa6bc)); X.q(9, -4, 25, 3, c(0x6a748c)); X.q(9, 5, 25, 3, c(0xf0f6ff)); X.tri(34, -4, 37.4, 2, 34, 8, c(0xc4cedf));
};
const axe: Arm = (X, c) => {
  X.q(-15, -2, 42, 4, edge(c(WOODL))); X.q(-14, -1, 40, 2, c(WOODL)); X.q(4, -1, 5, 2, c(LEATHER));
  X.poly2([15, 1, 13, 12, 20, 15, 29, 11, 25, 1], edge(c(0x98a2b6))); X.poly2([16.4, 1, 14.6, 10.6, 20, 13.2, 27, 10, 23.6, 1], c(0x98a2b6)); X.poly2([14.6, 10.2, 20, 12.8, 27, 9.6, 26, 8, 20, 10.4, 15, 8.4], c(0xf4f8ff));
  X.tri(16, -1, 24, -1, 20, -8, edge(c(0x98a2b6))); X.tri(17.6, -1.4, 22.4, -1.4, 20, -6, c(0x98a2b6)); X.q(16, -3, 8, 6, edge(c(0x5c667c))); X.q(17, -2, 6, 4, c(0x5c667c));
};
const sword: Arm = (X, c) => {
  X.q(-7, -2, 10, 4, edge(c(0x3a58c8))); X.q(-6, -1, 8, 2, c(0x3a58c8)); X.q(-9, -2.5, 4, 5, edge(c(GOLD))); X.q(-8, -1.5, 2, 3, c(GOLD));
  X.q(2, -7, 4.4, 14, edge(c(GOLD))); X.q(3, -6, 2.4, 12, c(GOLD)); X.q(3, -1.5, 2.4, 3, c(0xff5a6a));
  X.q(6, -3.6, 25, 7.2, edge(c(0xffffff))); X.tri(30.6, -3.6, 37, 0, 30.6, 3.6, edge(c(0xffffff))); X.q(6, -2.6, 25, 2.6, c(0xffffff)); X.q(6, 0, 25, 2.6, c(0xa8bce4)); X.tri(31, -2.6, 35.4, 0, 31, 0, c(0xffffff)); X.tri(31, 0, 35.4, 0, 31, 2.6, c(0xa8bce4));
};

/** the smear a blade leaves: a crescent, broad by the blade and gone to nothing where it began */
function smear(g: Gfx, m: Rig, r0: number, r1: number, c: number, time: number) {
  const T = m.trail, P: { h: number; d: number; a: number; k: number }[] = [];
  for (let i = 1; i < T.length; i++) { const p = T[i - 1], q = T[i], n = Math.max(1, Math.ceil(Math.abs(angDiff(p.a, q.a)) / 0.14)); for (let j = 0; j < n; j++) { const f = j / n; P.push({ h: p.x + angDiff(p.x, q.x) * f, d: lerp(p.y, q.y, f), a: p.a + angDiff(p.a, q.a) * f, k: clamp(1 - (time - lerp(p.t, q.t, f)) / 0.13, 0, 1) }); } }
  const at = (o: (typeof P)[0], r: number): [number, number] => [m.x + Math.cos(o.h) * o.d + Math.cos(o.a) * r, m.y + Math.sin(o.h) * o.d + Math.sin(o.a) * r];
  for (let i = 1; i < P.length; i++) for (const [w, col, al] of [[1, c, 0.5], [0.42, 0xffffff, 0.75]] as const) {
    const f0 = ((i - 1) / P.length) * w * P[i - 1].k, f1 = (i / P.length) * w * P[i].k, [ax, ay] = at(P[i - 1], r1 - (r1 - r0) * 0.8 * f0), [bx, by] = at(P[i - 1], r1), [cx, cy] = at(P[i], r1), [dx, dy] = at(P[i], r1 - (r1 - r0) * 0.8 * f1);
    g.tri(ax, ay, bx, by, cx, cy, col, al, true); g.tri(ax, ay, cx, cy, dx, dy, col, al, true);
  }
}

// ---------------- one of them, put together ----------------
interface Fig {
  /** the cube: size, breadth and height, its two colours, the hands */
  s: number; sx: number; sy: number; a: number; b: number; h: number; arm?: Arm; len?: [number, number]; both?: number; big?: number;
  back?: (X: Xf, w: number, h: number, c: (q: number) => number, m: Rig) => void;
  front?: (X: Xf, w: number, h: number, c: (q: number) => number, m: Rig) => void;
  smear?: number;
  /** drawn in the other hand */
  off?: Arm; offA?: number;
}
function figure(g: Gfx, e: Enemy, x: number, y: number, time: number, F: Fig, p: Pose, look: Look, grow = 1, wink = false) {
  const m = rigOf(e, x, y, time, p), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), hop = Math.abs(Math.sin(m.walk)) * 2.4 * v * (F.s > 16 ? 0.8 : 1);
  const w = F.s * F.sx * (1 + m.sq * 0.8) * grow, h = F.s * F.sy * (1 - m.sq) * grow, foot = (F.s * F.sy) / 2, Y = y + foot - h / 2 - hop, tilt = m.tilt;
  const gray = (q: number) => (look.flash ? mix(q, 0xffffff, 0.85) : look.stun ? mix(q, 0x7a7a88, 0.5) : wink ? mix(q, 0xffffff, 0.45) : q);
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
const ears = (L: number, c: number, ring = false) => (X: Xf, w: number, h: number, q: (n: number) => number, m: Rig) => {
  const flap = clamp(m.sqv * 0.5 + Math.sin(m.walk * 2) * 1.2, -4, 4);
  for (const s of [-1, 1]) {
    const tip = s * (w + L), ty = -h * 0.55 - L * 0.12 + flap, t = Math.max(3, L * 0.34);
    X.poly2([s * (w - 1), ty - t * 0.4, s * (w + L * 0.4), ty - t - 1, tip + s * 2, ty - 1.4, s * (w + L * 0.5), ty + t + 1.4, s * (w - 1), ty + t + 2.4], edge(q(c)));
    X.poly2([s * (w - 1), ty + 0.4, s * (w + L * 0.4), ty - t + 0.2, tip, ty - 0.6, s * (w + L * 0.48), ty + t + 0.2, s * (w - 1), ty + t + 1], q(c));
    X.poly2([s * w, ty + 1.2, s * (w + L * 0.4), ty - t * 0.3 + 0.6, s * (w + L * 0.72), ty, s * (w + L * 0.42), ty + t * 0.55 + 0.4, s * w, ty + t * 0.6 + 0.6], q(mix(c, 0xff7a6a, 0.5)));
    if (ring) { const u = s * (w + L * 0.5), v = ty + t + 4; X.disc(u, v, 3.6, edge(q(GOLD))); X.disc(u, v, 2.6, q(GOLD)); }
  }
};
const belt = (c: number, buckle: number) => (X: Xf, w: number, h: number, q: (n: number) => number) => { X.q(-w, h * 0.36, w * 2, Math.max(2, h * 0.24), q(c)); const b = Math.max(1.5, h * 0.17); X.q(-b, h * 0.32, b * 2, b * 2, q(buckle)); };

const GOBLIN: Fig = { s: 12, sx: 1.06, sy: 1.1, a: 0xacdc4c, b: 0x6c9c34, h: 0xc4ec6a, arm: dagger, len: [5, 15], back: ears(8, 0x9ccc42), front: (X, w, h, q, m) => { belt(LEATHER, GOLD)(X, w, h, q); void m; X.q(-w, -h, w * 2, 2.4, q(0xc83a3a)); } };
const ORC: Fig = {
  s: 20, sx: 1.1, sy: 1.14, a: 0x9cc4a4, b: 0x547c70, h: 0xb8dcbc, arm: axe, len: [14, 32], both: -10, big: 0.5, smear: 0xffe8c8, back: ears(5, 0x84b090),
  front: (X, w, h, q) => {
    X.q(-w, h * 0.44, w * 2, h * 0.56, q(0x6a4030)); belt(0x4a2c22, IRON)(X, w, h, q);
 X.q(-w * 0.62, -h - 3, w * 1.24, 5, edge(q(0x4a3440))); for (let i = 0; i < 5; i++) X.q(-w * 0.62 + i * w * 0.25, -h - 7 + Math.abs(i - 2) * 1.5, w * 0.24, 6, q(i & 1 ? 0x4a3440 : 0x5e4450));
    X.q(w - 6, -h * 0.72, 11, 9, edge(q(IRON))); X.q(w - 5, -h * 0.72 + 1, 9, 7, q(IRON)); X.q(w - 5, -h * 0.72 + 1, 9, 2, q(STEEL)); X.tri(w, -h * 0.72, w + 4, -h * 0.72 + 1, w + 5, -h * 0.72 - 7, edge(q(BONE))); X.tri(w + 1, -h * 0.72, w + 3.4, -h * 0.72 + 1, w + 4.2, -h * 0.72 - 5, q(BONE));
  },
};
const HOOD: Fig = {
  s: 12, sx: 1.02, sy: 1.1, a: 0xbcdc5c, b: 0x7aa03c, h: 0xcdec78, back: ears(7, 0xa8cc4c),
  front: (X, w, h, q, m) => {
    X.q(-w, h * 0.24, w * 2, h * 0.76, q(0xa0623a)); X.q(-w, h * 0.6, w * 2, 1.4, q(0xe0b070));
    const f = m.cape * 4;
    X.poly2([-w - 1.6, -h * 0.3, -w - 1.6, -h * 0.9, -2, -h - 5, 3, -h - 5, w + 1.6, -h * 0.9, w + 1.6, -h * 0.3], edge(q(0xb8703e))); X.poly2([-w - 0.6, -h * 0.4, -w - 0.6, -h * 0.84, -1.4, -h - 4, 2.4, -h - 4, w + 0.6, -h * 0.84, w + 0.6, -h * 0.4], q(0xb8703e)); X.q(-w - 0.6, -h * 0.44, w * 2 + 1.2, 1.4, q(0xe0b070));
    X.tri(0, -h - 4, 4, -h - 3, 5 + f, -h - 8, edge(q(0xb8703e))); X.tri(1, -h - 3.6, 3, -h - 3, 4.4 + f, -h - 6.6, q(0xb8703e));
  },
};

// ---------------- beasts, seen from the side ----------------
/** four legs at a gallop */
function legs(X: Xf, u: number[], v: number, L: number, wd: number, m: Rig, fast: number, c: number, q: (n: number) => number) {
  u.forEach((x, i) => { const a = m.walk * 1.5 + (i > 1 ? 2.4 : 0) + (i & 1) * 0.7, s = Math.sin(a) * 4.4 * fast, up = Math.max(0, Math.cos(a)) * 3 * fast; X.q(x + s - wd / 2 - 1, v - 1, wd + 2, L - up + 2, edge(q(i & 1 ? mix(c, 0x000000, 0.28) : c))); X.q(x + s - wd / 2, v, wd, L - up, q(i & 1 ? mix(c, 0x000000, 0.28) : c)); });
}
function boarBody(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const F = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk, live = e.state === 'strike', m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: k * 0.2 }), s = Math.cos(F) >= 0 ? 1 : -1, fast = clamp(Math.hypot(m.vx, m.vy) / 70, 0, 1);
  const paw = k > 0 ? Math.sin(time * 22) * k : 0, X = new Xf(g, x - s * k * 4 + s * Math.sin(m.walk * 3) * fast, y - 2 - Math.abs(Math.sin(m.walk * 1.5)) * 2 * fast, (s < 0 ? Math.PI : 0) + s * (live ? 0.08 + Math.sin(F) * 0.25 : k * 0.16 + Math.sin(m.walk * 1.5) * 0.07 * fast), s);
  const q = (n: number) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.4) : n), sq = m.sq * 4;
  legs(X, [-7, -4, 6 + paw * 3, 9], 5, 6, 3.4, m, fast, 0x7a4630, q);
  X.q(-13, -9 + sq, 24, 16 - sq, edge(q(0xb06a44))); X.q(-12, -8 + sq, 22, 14 - sq, q(0xb06a44)); X.q(-12, -8 + sq, 22, 3, q(0xd08c5c)); X.q(-12, 3, 22, 3, q(0x8a4c34));
  for (let i = 0; i < 6; i++) { const u = -11 + i * 3.6, f = Math.sin(time * 9 + i) * 0.6; X.tri(u - 2.4, -8 + sq, u + 2.4, -8 + sq, u - 2 - fast * 2, -14 + sq + f, edge(q(0x5a3428))); X.tri(u - 1.4, -7.4 + sq, u + 1.4, -7.4 + sq, u - 1.8 - fast * 2, -12.4 + sq + f, q(0x5a3428)); }
  X.q(7, -7, 11, 12, edge(q(0xc07a50))); X.q(8, -6, 9, 10, q(0xc07a50)); X.q(8, -6, 9, 2, q(0xe09a68)); X.q(16, -2, 5, 6, edge(q(0xf0a898))); X.q(16, -1, 4, 4, q(0xf0a898));
  X.tri(8, -6, 12, -6, 8.4, -11.5, edge(q(0x8a4c34))); X.tri(9, -6, 11.4, -6, 9, -9.6, q(0x8a4c34));
  X.tri(12, 3.6, 17, 3.6, 19.5, -5, edge(q(BONE))); X.tri(13.2, 3, 16, 3, 18.4, -3.2, q(BONE));
  X.line2(-12, -3, -17, -6 + Math.sin(time * 14) * 2, q(0x7a4630));
  if (live) for (let i = 0; i < 3; i++) g.line(x - Math.cos(F) * (18 + i * 5) - Math.sin(F) * (i - 1) * 6, y - Math.sin(F) * (18 + i * 5) + Math.cos(F) * (i - 1) * 6, x - Math.cos(F) * (32 + i * 7) - Math.sin(F) * (i - 1) * 6, y - Math.sin(F) * (32 + i * 7) + Math.cos(F) * (i - 1) * 6, 0xffffff, 0.6);
}
function wolfRider(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const F = e.state === 'windup' ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1, live = e.state === 'strike', f = live ? clamp(e.t / 0.95, 0, 1) : 0;
  // the blade is let go as he passes his prey
  const P = live ? blow(Math.PI / 2 - s * 0.35, -s, clamp(f / 0.36, 0, 1), clamp((f - 0.38) / 0.18, 0, 1), 9) : k > 0 ? blow(F, -s, k, 0, 9) : carry(F, 8, time * 4);
  const m = rigOf(e, x, y, time, { ...P, low: k * 0.12 }), fast = clamp(Math.hypot(m.vx, m.vy) / 70, 0, 1), bob = Math.sin(m.walk * 1.5) * 2 * fast;
  const q = (n: number) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.4) : n);
  const X = new Xf(g, x, y + 2 + bob * 0.5, (s < 0 ? Math.PI : 0) + s * Math.sin(m.walk * 1.5 + 0.6) * 0.1 * fast, s), tail = Math.sin(time * 6 + e.id) * 2;
  X.poly2([-10, -3, -22, -8 + tail - fast * 2, -20, -1 + tail, -10, 2], edge(q(0xa8b2cc))); X.poly2([-10, -2, -20, -6.6 + tail - fast * 2, -18.6, -2 + tail, -10, 1], q(0xa8b2cc));
  legs(X, [-9, -6, 6, 9], 3, 8, 3, m, fast + k * 0.2, 0x6a7490, q);
  X.q(-13, -6, 25, 11, edge(q(0x8a94b0))); X.q(-12, -5, 23, 9, q(0x8a94b0)); X.q(-12, -5, 23, 2, q(0xb4bed8)); X.q(-12, 2, 23, 2, q(0xd8deee));
  X.q(8, -13, 11, 11, edge(q(0x98a2be))); X.q(9, -12, 9, 9, q(0x98a2be)); X.q(9, -12, 9, 2, q(0xc4cce2)); X.q(17, -8, 7, 6, edge(q(0xd8deee))); X.q(17, -7, 6, 4, q(0xd8deee));
  X.tri(9, -12, 13, -12, 9.6, -18, edge(q(0x6a7490))); X.tri(10, -12, 12.4, -12, 10, -16, q(0x6a7490)); X.tri(14, -12, 18, -12, 15, -18, edge(q(0x6a7490))); X.tri(15, -12, 17.2, -12, 15.4, -16, q(0x6a7490));
  X.q(-5, -7, 10, 4, q(0xc83a3a)); X.q(-5, -4, 10, 1, q(GOLD));
  // and he on top of it, holding on
  const B = { ...GOBLIN, s: 9.5, arm: dagger }, bx = x - s * 1, by = y - 11 + bob, R = new Xf(g, bx, by, m.tilt * 0.7), w = 5, h = 4.6;
  const hx = bx + Math.cos(m.ha) * m.hr, hy = by + Math.sin(m.ha) * m.hr * 0.9;
  B.back!(R, w, h, q, m);
  block(R, w + 1, h + 1, q(B.a), q(B.b));
  R.q(-w, -h, w * 2, 2.4, q(0xc83a3a));
  palm(new Xf(g, bx + s * 6, by + 4, 0), 2.4, q(B.h));
  if (m.trail.length) { const keep = [m.x, m.y]; m.x = bx; m.y = by; smear(g, m, 5, 26, 0xffffff, time); [m.x, m.y] = keep; }
  const W = new Xf(g, hx, hy, m.a, Math.cos(m.a) >= 0 ? 1 : -1);
  W.q(-4, -2, 7, 4, edge(q(LEATHER))); W.q(-3, -1, 5, 2, q(LEATHER)); W.q(3, -4, 2, 8, q(GOLD)); W.poly2([4, -2.6, 17, -4.4, 24, 1.6, 15, 2.6, 4, 2.4], edge(q(STEEL))); W.poly2([5, -1.6, 16.4, -3.2, 22, 1, 14.6, 1.4, 5, 1.2], q(STEEL));
  palm(W, 2.4, q(B.h));
}
function slimeBody(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  // a cube of jelly with a smaller one inside; it gathers itself, stretches in the air and splashes flat
  const beatN = Math.max(0, Math.sin(e.bob * 0.62 + e.id)), live = e.state === 'strike', f = live ? clamp(e.t / LEAP_T, 0, 1) : 0, land = e.state === 'recover' ? Math.exp(-e.t * 7) * Math.cos(e.t * 22) : 0;
  const up = live ? 0 : e.state === 'chase' ? beatN * 4 : 0, q = clamp(k * 0.42 + land * 0.4 - (live ? Math.cos(f * Math.PI) * 0.26 * (f < 0.5 ? 1 : 0.4) : 0) - (e.state === 'chase' ? beatN * 0.16 - 0.06 : 0), -0.35, 0.5);
  const s = e.r * 1.02, w = s * (1 + q * 0.7), h = s * (1 - q), Y = y + s - h - up, wob = Math.sin(time * 8 + e.id) * 0.7, c = FOLK.slime;
  g.glow(x, Y, s * 2, c, 0.12);
  solid(g, x, Y, s * 1.7 + 2, 0, look, (u, v) => {
    // straight sides, soft corners
    const W = w + (v / h) * 1.3 + Math.sin(v * 0.6 + time * 6) * 0.5, du = Math.abs(u) - W + 2.6, dv = Math.abs(v) - h + 2.6, d = Math.min(Math.max(du, dv), 0) + Math.hypot(Math.max(du, 0), Math.max(dv, 0)) - 2.6;
    if (d > 0) return false;
    if (wink && d > -6) return paint(0xd8f6ff, 0.1, c);
    const cu = Math.abs(u - wob * 0.6), cv = Math.abs(v - h * 0.12 + wob * 0.4), core = Math.max(cu, cv), K = s * 0.42;
    if (core < K) return paint(core > K - 1.1 ? 0x2c7ad0 : u + v < -1 ? 0xb8f0ff : 0x3a98e8, 0.12, c);
    if (d > -1.5) return paint(v < 0 ? 0xc0f2ff : 0x3a9ae0, 0.05, c);
    if (u < -w * 0.45 && u > -w * 0.72 && v < -h * 0.36 && v > -h * 0.72) return paint(0xffffff, 0.2, c);
    return paint(v > h * 0.5 ? 0x4ab0f0 : 0x6ad0ff, 0.05, c);
  });
}

/** the lesser folk */
export function drawFolk(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const wink = k > 0 && Math.sin(time * 30) > 0.3, grow = r / e.spec.r, F = e.face, live = e.state === 'strike', m = rigs.get(e), walk = m ? m.walk : 0, tired = e.state === 'recover' || e.state === 'stun';
  switch (e.type) {
    case 'slime': return slimeBody(g, e, x, y, k, time, look, wink);
    case 'boar': return boarBody(g, e, x, y, k, time, look, wink);
    case 'rider': return wolfRider(g, e, x, y, k, time, look, wink);
    case 'goblin': case 'orc': {
      const B = e.type === 'orc' ? ORC : GOBLIN, R = (B.s * B.sx) / 2 + (B === ORC ? 4 : 3), h = BLOWS[e.type]!;
      const p = live ? beat(e.atk, e.t, h.at, R, 0.24, B === ORC ? 1.08 : 1) : k > 0 ? blow(e.atk, 1, k, 0, R, B === ORC ? 1.08 : 1) : tired && e.state === 'stun' ? spentPose(F, R, time) : carry(F, R, walk);
      figure(g, e, x, y, time, B, p, look, grow, wink);
      return;
    }
    case 'slinger': {
      // the sling goes round overhead, faster and faster, and is let go
      const s = Math.cos(e.atk) >= 0 ? 1 : -1, w = folkWind(e), spin = k > 0 ? e.t * (9 + 13 * (e.t / w)) : 0, R = 9;
      const p: Pose = k > 0 ? { a: 0, ha: -Q + s * 0.45, hr: R + 5, oa: e.atk, or: R, low: -0.05, lean: -s * 0.08 } : live ? { a: 0, ha: e.atk - s * 0.1, hr: R + 6, oa: Q + s, or: R, lean: s * 0.24, sharp: e.t < 0.05 } : { ...carry(F, R, walk) };
      const M = figure(g, e, x, y, time, HOOD, p, look, grow, wink), hx = x + Math.cos(M.ha) * M.hr, hy = y + Math.sin(M.ha) * M.hr * 0.9 - 1;
      const L = 13, a = k > 0 ? spin * s : live ? e.atk : Q + Math.sin(walk) * 0.4, sy = k > 0 ? 0.42 : 1, tx = hx + Math.cos(a) * L, ty = hy + Math.sin(a) * L * sy - (k > 0 ? 3 : 0);
      if (k > 0.2) g.ring(hx, hy - 3, L, 1.4, 0xfff4d8, 0.3 * k, 0.42);
      g.line(hx, hy, tx, ty, 0xd8b890); g.line(hx, hy + 1, tx, ty + 1, 0x5a3a28);
      if (!live) { g.disc(tx, ty, 3.6, edge(0xd8ccb4)); g.disc(tx, ty, 2.6, 0xd8ccb4); g.px(tx - 1, ty - 1, 0xffffff); }
      return;
    }
  }
}

// ---------------- the goblin chief ----------------
const CHIEF: Fig = {
  s: 34, sx: 1.06, sy: 1.12, a: 0xa4d840, b: 0x528428, h: 0xbcea5c, arm: cleaver, len: [14, 40], big: 2.6, smear: 0xf4ffd8, back: ears(19, 0x8cc038, true),
  front: (X, w, h, q) => {
    // an iron cap with a gold ridge and two horns, one broken off; the rest of the head is bare
    X.poly2([w - 6, -h - 1, w + 4, -h + 1, w + 12, -h - 15, w + 3, -h - 9, w - 8, -h - 6], edge(q(BONE))); X.poly2([w - 5, -h - 2, w + 3, -h, w + 10, -h - 12, w + 2.6, -h - 7.6, w - 6, -h - 5], q(BONE)); X.q(w - 4, -h - 4, 6, 2, q(0xd0a870));
    X.poly2([-w + 6, -h - 1, -w - 4, -h + 1, -w - 7, -h - 6, -w - 3, -h - 4, -w - 1, -h - 8, -w + 7, -h - 5], edge(q(BONE))); X.poly2([-w + 5, -h - 2, -w - 3, -h, -w - 5, -h - 4.4, -w - 2.4, -h - 3, -w - 0.6, -h - 6.4, -w + 6, -h - 4], q(BONE));
    X.poly2([-w - 2, -h + 9, -w - 2, -h - 1, -w + 5, -h - 6, w - 5, -h - 6, w + 2, -h - 1, w + 2, -h + 9], edge(q(IRON))); X.poly2([-w - 1, -h + 8, -w - 1, -h - 0.4, -w + 5.4, -h - 5, w - 5.4, -h - 5, w + 1, -h - 0.4, w + 1, -h + 8], q(IRON)); X.q(-w + 5, -h - 5, w * 2 - 10, 2, q(STEEL)); X.q(-w - 1, -h + 5, w * 2 + 2, 3, q(0x5c667c));
    X.q(-3, -h - 8, 6, 17, edge(q(GOLD))); X.q(-2, -h - 7, 4, 15, q(GOLD));
    // a leather apron, a rope for a belt, one fur shoulder
    X.q(-w, h * 0.5, w * 2, h * 0.5, q(0x8a5236)); X.q(-w, h * 0.5 + 1, w * 2, 3, q(0xd8a860)); for (let i = 0; i < 8; i++) X.q(-w + i * (w / 4) + 1, h * 0.5 + 1, 1.4, 3, q(0xa07038)); X.q(-3, h * 0.44, 6, 7, edge(q(GOLD))); X.q(-2, h * 0.44 + 1, 4, 5, q(GOLD));
  },
};
/** the chief's head and shoulders, up out of a hole: everything below `floor` is left out */
export function peeping(g: Gfx, x: number, y: number, up: number, time: number, flash: boolean, doll = false) {
  if (up <= 0) return;
  const was = g.h, look: Look = { flash, stun: false, outline: 0x14121e }, c = (q: number) => (flash ? mix(q, 0xffffff, 0.8) : q);
  g.h = clamp(Math.round(y + 3 + g.oy), 0, was);
  const Y = y + 22 - up * 26, X = new Xf(g, x + Math.sin(time * 9) * 0.6, Y, Math.sin(time * 7) * 0.05), m = { sqv: Math.sin(time * 12) * 3, walk: 0 } as Rig;
  if (doll) {
    // a turnip with a paper helmet on it
    X.disc(0, 0, 14, edge(c(0xf4e8f0))); X.disc(0, 0, 12.8, c(0xf4e8f0)); X.q(-12, -7, 24, 5, c(0xe08ac0)); X.q(-10, -10, 20, 3, c(0xc85aa0)); X.q(-5, -4, 3, 6, c(0xffffff));
    for (const u of [-1, 0, 1]) { X.tri(u * 3 - 2.6, -11, u * 3 + 2.6, -11, u * 9, -25, edge(c(u ? 0x4aa84a : 0x6ad05a))); X.tri(u * 3 - 1.6, -11, u * 3 + 1.6, -11, u * 8.4, -23, c(u ? 0x4aa84a : 0x6ad05a)); }
  } else {
    const F = CHIEF, w = 17, h = 15;
    F.back!(X, w, h, c, m);
    block(X, w + 1, h + 1, c(F.a), c(F.b));
    F.front!(X, w, h, c, m);
  }
  g.h = was;
}

export const grab: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), P = e.pattern, t = e.t, F = e.face, R = 23, open = e.opened, m = rigs.get(e), walk = m ? m.walk : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4;
  if (live && P === 0 && t > 0.3) return;
  let p: Pose = carry(F, R, walk), fig = CHIEF, jx = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) p = { a: -Q, ha: -Q + 0.5, hr: R + 8, oa: -Q - 0.7, or: R + 6, low: -0.08 };
  else if (k > 0) p = blow(F, 1, k, 0, R);
  else if (live && P === 1) {
    const c = e.guardCd;
    if (c > CAUGHT) { p = { ...spentPose(F, R, time), lean: Math.sin(time * 26) * 0.12 }; jx = Math.sin(time * 40) * 1.4; }
    else if (c > 0) p = blow(e.atk, Math.floor(t * 0.8) & 1 ? 1 : -1, clamp((SWING - c) / (SWING - HIT) * 1.3, 0, 1), clamp((HIT + 0.07 - c) / 0.17, 0, 1), R, 1.08);
  } else if (live && (P === 2 || P === 3)) {
    // he throws: javelins, or stones
    const gap = P === 2 ? 0.6 : 1.05, at = Array.from({ length: 16 }, (_, j) => landsAt(j, gap) + (P === 2 ? 0.9 : 0.7) - 0.6), s = Math.cos(F) >= 0 ? 1 : -1;
    const q = beat(F, t, at, R, gap * 0.7); p = { ...q, a: P === 2 ? q.a : -Q + s * 0.4 };
  } else if (live && P === 4) p = { a: time * 9, ha: -Q + Math.sin(time * 9) * 0.5, hr: R + 8, oa: Q + 1, or: R, low: Math.sin(time * 9) * 0.05 };
  else if (live) p = beat(F, t, Array.from({ length: 8 }, (_, j) => 0.6 + j * 0.56), R);
  const X = Math.round(x + jx), M = figure(g, e, X, y, time, fig, p, look, 1, wink);
  void hurt;
  coat(g, e, x, y, 44, 0xb8e84a, time, open);
  if (open) stars(g, x, y - 34, time);
  void M;
};
/** the coat: square plates of light that go round it in one flat ring. They burst when it is spent */
function coat(g: Gfx, e: Enemy, x: number, y: number, R: number, c: number, time: number, open: boolean) {
  const n = 10, away = open ? ease.outCubic(clamp(e.t / 0.4, 0, 1)) : 0, owed = Math.min(6, e.marks[0] ?? 0);
  if (open) g.ring(x, y, R - 4 + pulse(time, 6) * 3, 2, 0x6affa8, 0.5 + pulse(time, 6) * 0.4);
  if (away >= 0.96) return;
  for (let i = 0; i < n; i++) {
    const a = time * 0.8 + (i / n) * TAU, X = x + Math.cos(a) * (R + away * 26), Y = y + Math.sin(a) * (R + away * 26), on = i < owed, B = new Xf(g, X, Y, a);
    B.q(-2, -6, 4, 12, edge(on ? 0xff5a6a : mix(c, 0xffffff, 0.35)), 0.8 * (1 - away)); B.q(-1, -5, 2, 10, on ? 0xff5a6a : mix(c, 0xffffff, 0.35), 1 - away); B.glow(0, 0, 11, on ? 0xff5a6a : c, 0.4 * (1 - away));
  }
}
function stars(g: Gfx, x: number, y: number, time: number) {
  for (let i = 0; i < 4; i++) { const u = ((time * 0.7 + i / 4) % 1) * 2 - 1, X = Math.round(x + u * 20), Y = Math.round(y - Math.sin((u + 1) * Q) * 5), s = Math.abs(u) > 0.8 ? 1 : 2; g.rect(X - s, Y, s * 2 + 1, 1, 0xffe870); g.rect(X, Y - s, 1, s * 2 + 1, 0xffe870); }
}

// ---------------- the hero ----------------
const shieldArm: Arm = (X, c) => {
  const P = (k: number) => [-9 * k, -11 * k, 9 * k, -11 * k, 9 * k, 3 * k, 0, 13 * k, -9 * k, 3 * k];
  X.poly2(P(0.98), edge(c(GOLD))); X.poly2(P(0.86), c(GOLD)); X.poly2(P(0.66), c(0x3a6ae0)); X.poly2([0, -7.2, 5.9, -7.2, 5.9, 2, 0, 8.6], c(0x2c4cb0)); X.q(-1.2, -5.6, 2.4, 11.4, c(0xffffff)); X.q(-4, -3, 8, 2.4, c(0xffffff));
};
const HERO: Fig = {
  s: 24, sx: 1, sy: 1.16, a: 0xf4c89c, b: 0xb87a54, h: 0xffdcb4, arm: sword, len: [9, 39], big: 1.8, off: shieldArm, offA: 0,
  back: (X, w, h, q, m) => {
    // a red cape: it hangs, and streams out behind him when he runs
    const c = m.cape * 13, f = Math.sin(m.clock * 5) * 2 + Math.abs(m.cape) * Math.sin(m.clock * 16) * 3, L = h + 9 - Math.abs(m.cape) * 9;
    X.poly2([-w - 2, -h * 0.3, w + 2, -h * 0.3, w + 5 + c * 1.6, L + f, c * 1.5, L + 3 - f * 0.5, -w - 5 + c * 1.6, L - f], edge(q(0xd8344a)));
    X.poly2([-w - 1, -h * 0.3, w + 1, -h * 0.3, w + 3.6 + c * 1.6, L - 1.4 + f, c * 1.5, L + 1.4 - f * 0.5, -w - 3.6 + c * 1.6, L - 1.4 - f], q(0xd8344a)); X.poly2([-3, -h * 0.3, 3, -h * 0.3, c * 1.5 + 4, L + f * 0.4, c * 1.5 - 4, L + f * 0.4], q(0xa82038));
  },
  front: (X, w, h, q, m) => {
    // blue tunic, gold hem, a scarf, brown hair under a golden circlet with a red stone
    X.q(-w, h * 0.08, w * 2, h * 0.92, q(0x3a6ae0)); X.q(-w, h - 3, w * 2, 2, q(GOLD)); X.q(-1.5, h * 0.12, 3, h * 0.8, q(0xffffff)); belt(LEATHER, GOLD)(X, w, h, q);
    X.q(-w - 1, h * 0.08, w * 2 + 2, 4, q(0xd8344a));
    X.q(-w - 1, -h - 3, w * 2 + 2, h * 0.5, edge(q(0x9a5a2c))); X.q(-w, -h - 2, w * 2, h * 0.42, q(0x9a5a2c)); X.q(-w, -h - 2, w * 2, 2, q(0xc8803c));
    for (let i = 0; i < 5; i++) { const u = -w + (i + 0.5) * ((w * 2) / 5), f = m.cape * 2 + Math.sin(m.clock * 4 + i) * 0.4; X.tri(u - 3.4, -h - 2, u + 3.4, -h - 2, u + 2 + f, -h - 8.5, edge(q(i & 1 ? 0xc8803c : 0x9a5a2c))); X.tri(u - 2.2, -h - 1.6, u + 2.2, -h - 1.6, u + 1.6 + f, -h - 6.6, q(i & 1 ? 0xc8803c : 0x9a5a2c)); }
    X.q(-w - 1, -h * 0.7, w * 2 + 2, 4, edge(q(GOLD))); X.q(-w - 1, -h * 0.7 + 1, w * 2 + 2, 2, q(GOLD)); X.q(-2.6, -h * 0.7 - 1, 5.2, 6, edge(q(0xff4a62))); X.q(-1.6, -h * 0.7, 3.2, 4, q(0xff4a62));
  },
};
/** what he does in a round of so many seconds: how far through it he is, and how long it lasts */
const bottleN = (e: Enemy) => (e.phase ? 2.05 : 2.3);
export const hero: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), P = e.pattern, t = e.t, F = e.face, R = 16, open = e.opened, m = rigs.get(e), walk = m ? m.walk : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, s = Math.cos(F) >= 0 ? 1 : -1;
  const guard = { oa: F, or: R + 1 }, up: Pose = { a: -Q, ha: -Q + s * 0.35, hr: R + 7, oa: Q + s * 1.1, or: R };
  let p: Pose = { ...carry(F, R, walk), a: s > 0 ? 0.5 : Math.PI - 0.5, oa: Q + s * 0.75, or: R }, light = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) { p = up; light = 1; }
  else if (k > 0) p = { ...blow(F, -1, k, 0, R), ...guard };
  else if (live && P === 0) { const v = [2.35, 1.85][e.phase ? 1 : 0], T = 0.9 + v * (Math.floor(Math.max(0, t - 0.9) / v) + 1) - 0.06; p = beat(F, t, [T - v, T], R, v * 0.6); light = clamp(1 - (T - t) / v, 0, 1); }
  else if (live && P === 1) { const v = bottleN(e), u = ((t - 0.7) % v + v) % v; if (t > 0.7 && u > v - STOPS) p = { ...p, oa: -Q + s * 0.3, or: R + 2, lean: -s * 0.15 }; else p = { ...p, a: s > 0 ? 2.6 : 0.54, ha: Q + s * 0.4 }; }
  else if (live && P === 2) { const v = e.phase ? 1.15 : 1.5; p = { ...beat(F, t, Array.from({ length: 9 }, (_, j) => landsAt(j, v) + 0.7), R, 0.7), oa: F, or: R + 2 }; light = 0.6; }
  else if (live && P === 3) p = { a: Q, ha: Q - s * 0.9, hr: R + 3, oa: F, or: R + 5 };
  else if (live && P === 4) { p = up; light = 0.6 + pulse(time, 6) * 0.4; }
  else if (live) p = { ...beat(F, t, Array.from({ length: 8 }, (_, j) => 0.6 + j * 0.56), R), ...guard };
  const M = figure(g, e, Math.round(x), y, time, HERO, p, look, 1, wink);
  void hurt;
  if (light > 0) { const hx = x + Math.cos(M.ha) * M.hr, hy = y + Math.sin(M.ha) * M.hr; g.glowLine(hx + Math.cos(M.a) * 8, hy + Math.sin(M.a) * 8, hx + Math.cos(M.a) * 36, hy + Math.sin(M.a) * 36, 13, 0xffe890, 0.8 * light); }
  coat(g, e, x, y, 36, 0xffd860, time, open);
  if (open) stars(g, x, y - 26, time);
};
