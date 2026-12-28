// The folk of World Legacy. Goblins, orcs and the hero are the player's own cube, made small, broad or tall: a flat block,
// two little square hands and something to hit with. Nobody has a face; one knows them by ears, hoods and helmets.
// They move as the player does. Nothing is put in its place: hands and blades travel there on springs, a run leans the
// body, a stop squashes it, and a blow is drawn back, let go, and followed through. All of it is kept per screen.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { paint, pulse, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { beat, belt, block, blow, carry, coat, dagger, ears, edge, figure, hew, legs, palm, rigOf, rigs, smear, spentPose, stars, type Arm, type Fig, type Pose, type Rig, inked } from './figures';
import { BLOWS, FOLK, LEAP_T, folkWind } from './legacy';
import { doing } from './blows';
import { BASH, BOLT, CHOP, HELD, LOOP, LOW, LOW_D, RICO, RIP, SLASH, SOD, STABS, STAB_GAP, TOSS, lowAt, stabA } from './brawls';
import { isWoods } from './woods';
import { drawWoods } from './woodsArt';
import { isForts } from './forts';
import { drawForts } from './fortsArt';
import { isKeep } from './keep';
import { isRuins } from './ruins';
import { drawMutants } from './ruinsArt';
import { isTunnels } from './tunnels';
import { drawTunnels } from './tunnelsArt';
import { isWards } from './wards';
import { drawWards } from './wardsArt';
import { isReactors } from './reactors';
import { drawReactors } from './reactorsArt';
import { drawKeep } from './keepArt';

const Q = Math.PI / 2, IRON = 0x8a94a8, STEEL = 0xd4dcec, WOOD = 0x8a5a34, WOODL = 0xb8824a, BONE = 0xfff0d0, GOLD = 0xffcc50, LEATHER = 0x7a4a30;
export { edge };

export const cleaver: Arm = (X, c) => {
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

// ---------------- the lesser folk ----------------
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
  if (isWoods(e.type)) return drawWoods(g, e, x, y, k, time, look, wink, grow);
  if (isForts(e.type)) return drawForts(g, e, x, y, k, time, look, wink, grow);
  if (isKeep(e.type)) return drawKeep(g, e, x, y, k, time, look, wink, grow);
  if (isRuins(e.type)) { inked.k = 0.4; drawMutants(g, e, x, y, k, time, look, wink, grow); inked.k = 0.24; return; }
  if (isWards(e.type)) { inked.k = 0.4; drawWards(g, e, x, y, k, time, look, wink, grow); inked.k = 0.24; return; }
  if (isTunnels(e.type)) { inked.k = 0.4; drawTunnels(g, e, x, y, k, time, look, wink, grow); inked.k = 0.24; return; }
  if (isReactors(e.type)) { inked.k = 0.4; drawReactors(g, e, x, y, k, time, look, wink, grow); inked.k = 0.24; return; }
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
const BARE: Fig = { ...CHIEF, arm: undefined, len: undefined };
export const grab: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 23, open = e.opened, m = rigs.get(e), walk = m ? m.walk : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0;
  let p: Pose = carry(F, R, walk), fig = CHIEF, jx = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) p = { a: -Q, ha: -Q + 0.5, hr: R + 8, oa: -Q - 0.7, or: R + 6, low: -0.08 };
  else if (k > 0) p = blow(F, 1, k, 0, R);
  else if (z && z.k === CHOP) {
    const s = Math.cos(z.a) >= 0 ? 1 : -1;
    if (z.n && t > 0.12 && t < RIP - 0.02) {
      // stuck fast: he sets his feet, and heaves
      const h = clamp((t - 0.12) / (RIP - 0.3), 0, 1); jx = Math.sin(time * 52) * (0.6 + h * 1.4); p = { a: z.a, ha: z.a, hr: R + 13 - h * 6, oa: z.a - s * 0.5, or: R + 4 - h * 4, lean: -Math.cos(z.a) * 0.3 * h, low: 0.16 * h, sharp: true };
    } else if (z.n && t >= RIP - 0.02) { const f = ease.outCubic(clamp((t - RIP + 0.02) / 0.17, 0, 1)); p = { a: z.a - s * 2.9 * f, ha: z.a - s * 1.9 * f, hr: R + 13 - 4 * f, oa: Q + s, or: R, lean: -Math.cos(z.a) * 0.14, low: -0.12, sharp: true, trail: true }; }
    else p = hew(z.a, u, clamp((t + 0.07) / 0.1, 0, 1), R);
  } else if (z && z.k === LOW) {
    const a = t < 0 ? z.a - Math.sign(z.n) * (Math.PI + 0.7 * ease.outCubic(u)) : lowAt(z), g0 = Math.sign(z.n), spin = t > 0 && t < LOW_D;
    p = { a, ha: a, hr: R + (t < 0 ? 2 : 13), oa: a + Math.PI - g0 * 0.6, or: R, low: 0.26, lean: t < 0 ? 0 : Math.cos(a) * 0.12, sharp: t > -0.05, trail: spin };
  } else if (z && z.k === TOSS && t < 0.15) {
    // the lad goes up over his head, and off
    const s = Math.cos(z.a) >= 0 ? 1 : -1, f = clamp((u - HELD + 0.08) / 0.14, 0, 1); p = { a: s > 0 ? 2.3 : 0.84, ha: Q + s * 0.7, hr: R, oa: f > 0 ? -Q + angDiff(-Q, z.a) * f : -Q, or: R + 9 + f * 5, lean: Math.cos(z.a) * lerp(-0.12, 0.2, f), low: f > 0 ? 0.05 : -0.08 };
  } else if (z && z.k === LOOP) {
    if (t < 0) p = { ...blow(z.a, z.n, u, 0, R), lean: -Math.cos(z.a) * 0.2 * u };
    else { fig = BARE; const s = Math.cos(z.a) >= 0 ? 1 : -1, f = clamp(t / 0.16, 0, 1), back = clamp((t / z.d - 0.7) / 0.2, 0, 1); p = { a: z.a, ha: z.a - s * 0.5 * (1 - f) + s * 0.7 * f * (1 - back), hr: R + 9, oa: Q + s, or: R, lean: Math.cos(z.a) * 0.2 * (1 - back) }; }
  } else if (z && z.k === SOD && t < 0.5) {
    const s = Math.cos(z.a) >= 0 ? 1 : -1, f = ease.outCubic(clamp((t + 0.1) / 0.16, 0, 1)); jx = u > 0.35 && t < -0.1 ? Math.sin(time * 48) * u : 0;
    p = f > 0 ? { a: z.a - s * 2.7 * f, ha: z.a - s * 1.6 * f, hr: R + 10, oa: z.a - s * 0.6, or: R, low: -0.1, sharp: true, trail: true } : { a: z.a, ha: z.a + s * 0.25, hr: R + 11 * ease.outCubic(clamp(u * 2.4, 0, 1)), oa: z.a - s * 0.4, or: R + 4, lean: Math.cos(z.a) * 0.18, low: 0.2 * u };
  }
  figure(g, e, Math.round(x + jx), y, time, fig, p, look, 1, wink);
  void hurt;
  coat(g, e, x, y, 44, 0xb8e84a, time, open);
  if (open) stars(g, x, y - 34, time);
};

// ---------------- the hero ----------------
/** his shield: whoever draws it in flight borrows it from here */
export const crest: Arm = (X, c) => {
  const P = (k: number) => [-9 * k, -11 * k, 9 * k, -11 * k, 9 * k, 3 * k, 0, 13 * k, -9 * k, 3 * k];
  X.poly2(P(0.98), edge(c(GOLD))); X.poly2(P(0.86), c(GOLD)); X.poly2(P(0.66), c(0x3a6ae0)); X.poly2([0, -7.2, 5.9, -7.2, 5.9, 2, 0, 8.6], c(0x2c4cb0)); X.q(-1.2, -5.6, 2.4, 11.4, c(0xffffff)); X.q(-4, -3, 8, 2.4, c(0xffffff));
};
const HERO: Fig = {
  s: 24, sx: 1, sy: 1.16, a: 0xf4c89c, b: 0xb87a54, h: 0xffdcb4, arm: sword, len: [9, 39], big: 1.8, off: crest, offA: 0,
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
const LONE: Fig = { ...HERO, off: undefined };
export const hero: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const F = e.face, R = 16, open = e.opened, m = rigs.get(e), walk = m ? m.walk : 0, wink = k > 0.6 && Math.sin(time * 30) > 0.4, s = Math.cos(F) >= 0 ? 1 : -1, z = doing(e, time), t = z ? z.t - z.w : 0, u = z ? clamp(z.t / z.w, 0, 1) : 0;
  const up: Pose = { a: -Q, ha: -Q + s * 0.35, hr: R + 7, oa: Q + s * 1.1, or: R };
  let p: Pose = { ...carry(F, R, walk), a: s > 0 ? 0.5 : Math.PI - 0.5, oa: Q + s * 0.75, or: R }, light = 0, fig = HERO, jx = 0, jy = 0;
  if (open) p = spentPose(F, R, time);
  else if (e.scene()) { p = up; light = 1; }
  else if (k > 0) p = { ...blow(F, -1, k, 0, R), oa: F, or: R + 1 };
  else if (z && z.k === RICO) {
    // it goes from behind his shoulder; he stands with his sword up until it is back on his arm
    const S = Math.cos(z.a) >= 0 ? 1 : -1, home = z.mem?.[6];
    if (t < 0) p = { a: S > 0 ? 0.5 : Math.PI - 0.5, ha: Q + S * 0.5, hr: R, oa: z.a - S * lerp(0.4, 2.3, ease.outCubic(u)), or: R + 3, lean: -Math.cos(z.a) * 0.2 * u, low: 0.12 * u };
    else if (!home) { const f = clamp(t / 0.14, 0, 1); fig = LONE; p = { a: F - S * 0.9, ha: F - S * 0.5, hr: R, oa: z.a + S * 0.6 * f, or: R + 5 * (1 - clamp((t - 0.2) / 0.3, 0, 1)), lean: Math.cos(z.a) * 0.2 * (1 - clamp((t - 0.2) / 0.3, 0, 1)) }; }
  } else if (z && z.k === STABS) {
    const n = Math.abs(z.n), i = clamp(Math.round(t / STAB_GAP), 0, n - 1), a = t < -0.06 ? stabA(z, 0) : stabA(z, i), T = t - i * STAB_GAP, S = Math.cos(z.a) >= 0 ? 1 : -1, deep = n < 2;
    const out = t < -0.06 ? -0.55 * ease.outCubic(u) : deep ? 1 - clamp((t - 0.16) / 0.2, 0, 1) : t > (n - 1) * STAB_GAP + 0.06 ? 0 : 1 - Math.abs(T) / STAB_GAP;
    p = { a, ha: a + S * 0.12, hr: R + 13 * out, oa: a - S * 1.7, or: R, lean: Math.cos(a) * 0.24 * out, low: deep ? 0.12 : 0.06, sharp: t > -0.06, trail: false }; jx = Math.cos(a) * 5 * out; jy = Math.sin(a) * 4 * out; light = deep ? Math.max(u, out) : 0.45;
  } else if (z && z.k === BASH) {
    const f = clamp((t + 0.03) / 0.1, 0, 1), S = Math.cos(z.a) >= 0 ? 1 : -1;
    p = { a: z.a + S * 2.4, ha: z.a + S * 1.7, hr: R, oa: z.a, or: R + lerp(-5 * u, 8, f), lean: Math.cos(z.a) * lerp(-0.18 * u, 0.3, f), low: lerp(0.18 * u, 0.02, f), sharp: f > 0 };
  } else if (z && z.k === SLASH) { p = { ...blow(z.a, z.n, u, clamp((t + 0.06) / 0.16, 0, 1), R), oa: z.a + z.n * 1.3, or: R }; light = 0.7; }
  else if (z && z.k === BOLT) {
    // drawn up to the sky, and down into the ground
    const f = clamp((t + 0.1) / 0.1, 0, 1), S = Math.cos(z.a) >= 0 ? 1 : -1; light = 1;
    p = f > 0 ? { a: Q, ha: z.a + angDiff(z.a, Q) * 0.4, hr: R + 2, oa: z.a - S * 0.5, or: R, low: 0.22, sharp: true } : { ...up, hr: R + 7 + Math.sin(time * 40) * 0.6, low: -0.08 };
  } else if (e.state === 'strike' && e.pattern === 3) p = { ...up, a: -Q + s * 0.5, ha: -Q + s * 0.7 };
  const X = Math.round(x + jx), Y = y + jy, M = figure(g, e, X, Y, time, fig, p, look, 1, wink);
  void hurt;
  if (light > 0) { const hx = X + Math.cos(M.ha) * M.hr, hy = Y + Math.sin(M.ha) * M.hr; g.glowLine(hx + Math.cos(M.a) * 8, hy + Math.sin(M.a) * 8, hx + Math.cos(M.a) * 36, hy + Math.sin(M.a) * 36, 13, 0xffe890, 0.8 * light); }
  coat(g, e, x, y, 36, 0xffd860, time, open);
  if (open) stars(g, x, y - 26, time);
};
