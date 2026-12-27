// How the games of rites.ts look: chessmen on their board, bones that will not lie still, pins; books, ink and ice; the
// two circles of an offer, a march, a tower, turrets along a road, numbered souls, and the flight of a bat between stakes.
// Red hurts, green is where to be. Numbers and words are written by the HUD (castle.ts, `labels`).
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { block, edge, palm } from './figures';
import { GOLD, GREEN, RED } from './graces';
import { bar, corners } from './gracesArt';
import {
  BAT, BAT_H, BAT_X, BC, BOOK, BOWL, BR, BREW, BREW_R, CHESS, CUTS, DEFEND, DOWN, DRAW, FILE, HOLE, IC, IF, INK, INKS, IR, IS, LIES, MARCH_X, MOVES, PAD, PAD_AT, PIN, RANK, RANKS, REACH, RISE, SF, SHOOT, SKULL, SLAB, SLIDE, SLOT_N, SORT, SQ, STRIKE, SWALLOW, SWING, TEMPT, TF, TOWER, TROOPS, UNDEAD, WIDE,
  blot, boardsOf, bonesOf, bookX, booksIn, brewAt, feastOf, filesAt, gapAt, groundY, guardOf, holeAt, iceAt, inkAt, inkCell, inkGrid, laneOf, onRoad, rankV, rankY, rinkOf, roadOf, slabX, slide, slotAt, soulR, squareAt, teeOf, wallX, yesSide,
} from './rites';
import type { Zone } from './zones';

const R = Math.round, Q = Math.PI / 2, BONE = 0xf0e6d4, BONED = 0xb8a48e, IRON = 0x7c86a4, STEEL = 0xd4dcf0, DARK = 0x2e2846, MARBLE = 0x4c4468, MARBLEL = 0x6e6492, VIOLET = 0xb07aff, WOOD = 0x6a3c38, WOODL = 0xa8685a, BLOOD = 0xd0384e, ICE = 0xbfe6ff;
const shade = (g: Gfx, x: number, y: number, w: number, a = 0.42) => g.ellipse(x, y, w, w * 0.38, 0x120c1c, a, true);
/** a framed slab of floor: rim of gold, a dark field */
const slab = (g: Gfx, x: number, y: number, w: number, h: number, c: number, rim: number, a: number) => { const X = R(x - w / 2), Y = R(y - h / 2); g.rect(X - 4, Y - 4, w + 8, h + 8, edge(rim), a); g.rect(X - 3, Y - 3, w + 6, h + 6, rim, a); g.rect(X - 1, Y - 1, w + 2, h + 2, edge(c), a); g.rect(X, Y, w, h, c, a); };

/** a chessman, flat, standing on its foot */
function man(X: Xf, kind: number, c: number, a: number) {
  const q = (u: number, v: number, w: number, h: number, k: number) => X.q(u, v, w, h, k, a), p = (P: number[], k: number) => X.poly2(P, k, a), d = edge(c), l = mix(c, 0xffffff, 0.5);
  q(-8, 5, 16, 4, d); q(-7, 6, 14, 2, c); q(-7, 6, 14, 1, l);
  if (kind === 0) { p([-6, 6, 6, 6, 5, -5, -5, -5], d); p([-5, 5, 5, 5, 4, -5, -4, -5], c); q(-7, -11, 14, 7, d); q(-6, -7, 12, 2.4, c); for (const u of [-6, -1.6, 2.8]) q(u, -10, 3.2, 4, c); q(-5, -5, 2, 10, l); }
  else if (kind === 1) { p([-6, 6, 6, 6, 3, -3, -3, -3], d); p([-5, 5, 5, 5, 2, -3, -2, -3], c); p([0, -15, 6, -7, 3, -2, -3, -2, -6, -7], d); p([0, -13, 4.6, -7, 2.4, -3, -2.4, -3, -4.6, -7], c); p([1, -10, 3.6, -7, 0, -5], d); q(-1.4, -17, 2.8, 3, l); }
  else if (kind === 2) { p([-6, 6, 6, 6, 5, -4, -2, -6], d); p([-5, 5, 5, 5, 4, -4, -2, -5], c); p([-9, -4, -6, -10, 1, -15, 7, -9, 6, -1, 0, -1, -1, -5, -7, -1], d); p([-7.6, -4.4, -5, -9.4, 1, -13.4, 5.8, -8.6, 5, -2, 1, -2, 0, -6.4, -6.6, -2.6], c); p([1, -13.4, 4, -10.6, 5.8, -8.6, 5, -2, 3.4, -2, 3.4, -8], d); X.tri(-1, -12, 3, -13, 0.6, -17, d, a); }
  else { p([-6, 6, 6, 6, 4, -4, -4, -4], d); p([-5, 5, 5, 5, 3, -4, -3, -4], c); p([-6, -4, -9, -13, -4, -9, 0, -15, 4, -9, 9, -13, 6, -4], d); p([-5, -5, -7, -11, -3.6, -7.6, 0, -13, 3.6, -7.6, 7, -11, 5, -5], c); q(-5, -5.6, 10, 2, GOLD); for (const u of [-8.4, 0, 8.4]) q(u - 1.2, u ? -14.6 : -17, 2.4, 2.4, GOLD); }
}
/** a soldier of bones: the player's cube, thin as a rake */
function rattler(g: Gfx, x: number, y: number, a: number, s: number, t: number, walk: number, up: number) {
  const f = Math.cos(a) >= 0 ? 1 : -1, hop = Math.abs(Math.sin(walk)) * 1.6 * +(s === 1), X = new Xf(g, x, y - hop, Math.sin(walk) * 0.08 * +(s === 1) - (s === 2 ? f * 0.16 * clamp(t / DRAW, 0, 1) : 0)), h = 7.4 * up;
  shade(g, x, y + 9, 9);
  // the blade is drawn back, then falls
  const k = s === 2 ? clamp(t / DRAW, 0, 1) : 0, q = s === 3 ? ease.outCubic(clamp(t / CUTS, 0, 1)) : 0, w = s === 3 ? a + f * lerp(-2, 1.4, q) : s === 2 ? a - f * lerp(0.8, 2, k) : f > 0 ? -0.9 : Math.PI + 0.9, H = new Xf(g, x + Math.cos(w) * 9, y - hop + Math.sin(w) * 8, w);
  if (s === 3) for (let i = 0; i < 7; i++) { const b = w - f * i * 0.17 * q, c = b - f * 0.17 * q, r0 = 12, r1 = 24; g.tri(x + Math.cos(b) * r0, y + Math.sin(b) * r0, x + Math.cos(b) * r1, y + Math.sin(b) * r1, x + Math.cos(c) * r1, y + Math.sin(c) * r1, 0xf4ecff, (1 - i / 7) * 0.6 * (1 - clamp((t - CUTS) / 0.2, 0, 1)), true); }
  block(X, 6.6, h, BONE, BONED);
  // a sash of old cloth, a dented cap; two ribs low down on the side
  X.q(-6.6, h * 0.3, 13.2, 3, 0x6a4a8a); X.q(-6.6, h * 0.3, 13.2, 1, VIOLET); X.poly2([-7.6, -h * 0.6, -6, -h - 3, 6, -h - 3, 7.6, -h * 0.6], edge(IRON)); X.poly2([-6.4, -h * 0.66, -5.2, -h - 2, 5.2, -h - 2, 6.4, -h * 0.66], IRON); X.q(-5.2, -h - 2, 10.4, 1.2, STEEL);
  H.q(-2, -1.4, 4, 2.8, edge(WOOD)); H.q(2, -3, 2, 6, IRON); H.poly2([4, -1.8, 15, -1.4, 17, 0.4, 4, 1.8], edge(STEEL)); H.poly2([4, -1, 14.6, -0.6, 4, 0.8], STEEL); palm(H, 2.1, BONE);
  const O = new Xf(g, x - f * 8.6, y - hop + 2, 0); palm(O, 2.1, BONE);
}
function heap(g: Gfx, x: number, y: number, a: number, shake: number, k: number) {
  shade(g, x, y + 6, 11);
  const X = new Xf(g, x + shake, y + 3, 0), D = 9 * k;
  for (const [b, u, v] of [[0.5, -3, 0], [-0.7, 4, 1], [0.1, 0, 3]] as const) { const B = new Xf(g, x + shake + u * k, y + 3 + v, b + Math.sin(a) * 0.2); B.q(-D, -1.4, D * 2, 2.8, edge(BONED)); B.q(-D, -0.8, D * 2, 1.6, BONE); for (const o of [-1, 1]) { B.q(o * D - 1.8, -2.4, 3.6, 2.2, BONE); B.q(o * D - 1.8, 0.2, 3.6, 2.2, BONE); } }
  X.poly2([-5, -3, -3.6, -7, 5, -6, 6, -2], edge(IRON)); X.poly2([-4, -3.2, -2.8, -6, 4.4, -5.2, 5, -2.6], IRON);
}
/** a small guardsman of the march: helm, coat, spear at the slope */
function guard(g: Gfx, x: number, y: number, f: number, walk: number) {
  const hop = Math.abs(Math.sin(walk)) * 1.8, X = new Xf(g, x, y - hop, 0, f);
  X.line2(-5, 6, 5, -15, edge(WOODL)); X.line2(-4, 6, 6, -15, WOODL); X.poly2([4, -14, 7.4, -13, 7, -20], STEEL);
  X.q(-5.6, -5, 11.2, 12, edge(0x5a3a7a)); X.q(-4.8, -4, 9.6, 10, 0x7a50a4); X.q(-4.8, 2, 9.6, 1.6, GOLD); X.q(-4.8, -4, 1.4, 10, 0xa67ad0);
  X.poly2([-6, -2, -5, -8, 5, -8, 6, -2], edge(IRON)); X.poly2([-5, -2.6, -4, -7, 4, -7, 5, -2.6], IRON); X.q(-4, -7, 8, 1.2, STEEL); X.q(-1, -11, 2, 4, BLOOD);
  X.poly2([3, -1, 8, -1, 8, 4, 5.5, 7, 3, 4], edge(BLOOD)); X.poly2([3.8, 0, 7.2, 0, 7.2, 3.6, 5.5, 5.6, 3.8, 3.6], BLOOD);
}
/** a soul: a round flame that stands upright, flat, lit within */
export function soulOrb(g: Gfx, x: number, y: number, r: number, c: number, clock: number, i: number, a = 1) {
  const w = Math.sin(clock * 5 + i) * r * 0.16, X = new Xf(g, x, y, 0);
  g.glow(x, y, r * 2.4, c, 0.42 * a);
  X.poly2([-r * 0.9, -r * 0.3, w - r * 0.1, -r * 1.75, r * 0.9, -r * 0.3], mix(c, 0x1c1440, 0.3), a); g.disc(x, y, r + 1, mix(c, 0x1c1440, 0.3), a); g.disc(x, y, r, c, a); X.poly2([-r * 0.62, -r * 0.4, w - r * 0.1, -r * 1.35, r * 0.62, -r * 0.4], c, a); g.disc(x - r * 0.14, y + r * 0.08, r * 0.66, mix(c, 0xffffff, 0.35), a);
}
/** the bat a cube is turned into */
export function bat(g: Gfx, x: number, y: number, way: number, clock: number, k: number) {
  const f = Math.sin(clock * 17), X = new Xf(g, x, y, way * 0.16);
  g.glow(x, y, 30, VIOLET, 0.4 * k);
  for (const s of [-1, 1]) {
    const u = (n: number) => s * n * k, e = -5 + f * 6;
    X.poly2([u(5), -3, u(14), -8 + f * 4, u(23), e, u(17), 1 + f * 2, u(5), 4], edge(0x5a3a8a)); X.poly2([u(5), 3, u(17), 0 + f * 2, u(16), 6 + f * 3, u(10), 3 + f, u(8), 8], edge(0x5a3a8a));
    X.poly2([u(5), -2, u(14), -6.6 + f * 4, u(21), e + 0.4, u(16), 0.4 + f * 2, u(5), 3], 0x8a5ad0); X.poly2([u(5), -2, u(14), -6.6 + f * 4, u(21), e + 0.4, u(14), -4.6 + f * 4], 0xc8a0ff);
    X.poly2([u(1.4), -6, u(6), -6, u(5.4), -12], edge(0x5a3a8a)); X.poly2([u(2.4), -6, u(5.2), -6, u(5), -10], 0xc8a0ff);
  }
  block(X, 6.4 * k, 6.4 * k, 0x9a6ae0, 0x5a3a8a); X.q(-6 * k, 2.4, 12 * k, 2, GOLD);
}

export function drawRite(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  if (z.k !== BREW && (t > z.d + 0.35 || !m)) return;
  const gone = t > z.d ? clamp(1 - (t - z.d) / 0.35, 0, 1) : 1, left = (y: number, f: number, w = 60) => bar(g, z.x, y, w, f, f < 0.25 && blink ? 0xffffff : f < 0.25 ? RED : GREEN);
  const pop = (i: number, d = 0.03) => ease.outBack(clamp((z.t - i * d) / 0.22, 0, 1)) * gone;
  switch (z.k) {
    case CHESS: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t - r * z.v, B = boardsOf(z)[r], warn = z.v - STRIKE - [0.95, 0.6][z.a], hot = t >= 0 && u > warn && u < z.v - STRIKE, struck = u >= z.v - STRIKE && u < z.v - STRIKE + 0.2, W = BC * SQ, H = BR * SQ;
      if (!top) {
        slab(g, z.x, z.y, W, R(H * k), DARK, 0xc89a4a, gone);
        for (let i = 0; i < BC * BR; i++) {
          const [x, y] = squareAt(z, i), s = pop(i, 0.012), h = (SQ / 2) * Math.min(1, s), pale = (i + Math.floor(i / BC)) & 1, on = Math.abs(px - x) < SQ / 2 && Math.abs(py - y) < SQ / 2;
          if (s < 0.1) continue;
          const c = struck ? (B.hit[i] ? 0xffe0e4 : pale ? 0x8a80b4 : 0x5c5484) : hot && B.hit[i] ? mix(pale ? 0x8a80b4 : 0x5c5484, 0xff3a50, 0.35 + 0.35 * +blink) : pale ? 0x8a80b4 : 0x5c5484;
          g.rect(R(x - h), R(y - h), R(h * 2), R(h * 2), c, gone); g.rect(R(x - h), R(y - h), R(h * 2), 1, mix(c, 0xffffff, 0.25), gone); g.rect(R(x - h), R(y + h) - 1, R(h * 2), 1, mix(c, 0x000000, 0.25), gone);
          if (on && t > 0) corners(g, x, y, SQ / 2 - 1, B.hit[i] && hot ? 0xff6a7a : 0xffffff, gone);
        }
        if (t < 0 || u < DOWN * 0.8) return;
        // how each of them strikes, marked on the floor about it
        for (const [i, kind] of B.men) {
          const [x, y] = squareAt(z, i), c = 0xffb0ba;
          if (kind === 2) { for (const [a, b] of MOVES.leap) { const X = (i % BC) + a, Y = Math.floor(i / BC) + b; if (X < 0 || Y < 0 || X >= BC || Y >= BR) continue; const [v, w] = squareAt(z, Y * BC + X); g.quad(v, w, TAU / 8, -3, -3, 6, 6, c, 0.85 * gone); } continue; }
          for (const [a, b] of kind === 0 ? MOVES.line : kind === 1 ? MOVES.slant : [...MOVES.line, ...MOVES.slant]) { const A = new Xf(g, x + a * 15, y + b * 15, Math.atan2(b, a)); A.tri(-3, -4, 4, 0, -3, 4, c, 0.9 * gone); }
        }
        return;
      }
      if (t < 0) return;
      for (const [n, [i, kind]] of B.men.entries()) {
        const [x, y] = squareAt(z, i), f = clamp((u - n * 0.04) / DOWN, 0, 1), up = (1 - ease.inQuad(f)) * 60, off = clamp((u - (z.v - STRIKE + 0.18)) / 0.2, 0, 1), jump = struck ? Math.sin(((u - z.v + STRIKE) / 0.2) * Math.PI) * 7 : 0;
        shade(g, x, y + 8, 9 * f, 0.5 * (1 - off));
        man(new Xf(g, x, y - up - jump, 0), kind, hot && blink ? 0xff8a96 : 0xd04058, Math.min(1, f * 3) * (1 - off) * gone);
      }
      left(z.y - H / 2 - 13, 1 - u / (z.v - STRIKE), 70);
      return;
    }
    case UNDEAD: {
      const L = bonesOf(z);
      if (!L) return;
      if (!top) {
        for (const b of L) {
          if (b.s === 0 || t < 0) { const f = clamp(1 - (b.t > 0 ? b.t / RISE : 0), 0, 1); g.ellipse(b.x, b.y + 7, 12, 5, 0x120c1c, 0.6 * gone, true); g.ring(b.x, b.y + 6, 13, 1.4, VIOLET, 0.8 * gone, 0.42); void f; }
          if (b.s === 2) { const q = clamp(b.t / DRAW, 0, 1); g.ellipse(b.x + Math.cos(b.a) * 13, b.y + Math.sin(b.a) * 11, REACH * 0.62, REACH * 0.54, 0xff3040, (0.12 + q * 0.22) * gone, true); g.ring(b.x + Math.cos(b.a) * 13, b.y + Math.sin(b.a) * 11, REACH * 0.62, 1.3, q > 0.65 && blink ? 0xffffff : 0xff5464, 0.9 * gone, 0.86); }
        }
        return;
      }
      for (const b of [...L].sort((p, q) => p.y - q.y)) {
        if (b.s === 4) {
          const f = clamp(b.t / z.v, 0, 1), late = f > 0.78, fly = clamp(b.t / 0.22, 0, 1), up = Math.sin(fly * Math.PI) * 9;
          heap(g, b.x + Math.cos(b.a) * fly * 3, b.y - up, b.a, late ? Math.sin(clock * 50) * 1.2 : 0, 1);
          // how long it will lie
          if (m![0] !== 1) { g.ring(b.x, b.y - 14, 5.4, 2.4, 0x1c1440, 0.8 * gone); g.arc(b.x, b.y - 14, 5.4, 2, -Q, -Q + TAU * (1 - f), late && blink ? 0xffffff : late ? RED : 0x8affc0, gone); }
          else if (Math.random() < 0.02) g.px(b.x, b.y, 0xffffff);
        } else if (b.s === 0) { const f = clamp(b.t / RISE, 0, 1); if (f > 0) rattler(g, b.x + Math.sin(clock * 40) * (1 - f) * 2, b.y + (1 - ease.outBack(f)) * 9, b.a, 0, 0, 0, Math.max(0.15, f)); }
        else rattler(g, b.x, b.y, b.a, b.s, b.t, b.walk, gone);
      }
      if (t > 0 && !m![0]) left(z.y - 92, 1 - t / z.d);
      return;
    }
    case BOWL: {
      const L = laneOf(z), [X, Y] = teeOf(z);
      if (!L) return;
      if (!top) {
        const w = 104, h = 132, y0 = z.y - 14;
        slab(g, z.x, y0, w, R(h * k), 0x40385e, 0xc89a4a, gone);
        for (let i = 0; i < 8; i++) g.rect(R(z.x - w / 2 + i * 13), R(y0 - (h * k) / 2), 12, R(h * k), i & 1 ? 0x4a4270 : 0x544a7c, gone);
        // where the pins stand, and the arrows of the lane
        g.ellipse(X, Y + 2, 15, 12, edge(VIOLET), gone); g.ellipse(X, Y + 2, 13, 10, 0x6a4aa8, gone);
        for (let i = -2; i < 3; i++) { const A = new Xf(g, X + i * 13, Y - 20 - (2 - Math.abs(i)) * 3, -Q); A.tri(-3, -3, 4, 0, -3, 3, 0xc8b0ff, 0.6 * gone); }
        // the way it would run
        if (!L.go && L.left > 0 && t > L.wait) { const a = Math.atan2(L.y - py, L.x - px), d = Math.hypot(L.x - px, L.y - py); if (d < 47) for (let i = 2; i < 13; i++) g.rect(R(L.x + Math.cos(a) * i * 9 - 1), R(L.y + Math.sin(a) * i * 9 - 1), 2, 2, 0x8affc0, (0.95 - i * 0.05) * gone); }
        return;
      }
      for (const [i, q] of [...L.pins].sort((a, b) => a.y - b.y).entries()) {
        const f = q.down ? clamp((t - q.down) / 0.5, 0, 1) : 0, s = Math.min(1, pop(i, 0.05));
        if (f >= 1 || s <= 0) continue;
        shade(g, q.x, q.y + 6, 6 * s, 0.4 * (1 - f));
        const P = new Xf(g, q.x, q.y - Math.sin(f * Math.PI) * 14, f * (q.vx > 0 ? 1 : -1) * 4), c = 1 - f * f;
        P.poly2([-4 * s, 7, 4 * s, 7, 5.4 * s, 1, 2.6 * s, -6, 3.6 * s, -11, 0, -13.4, -3.6 * s, -11, -2.6 * s, -6, -5.4 * s, 1], edge(BONED), c); P.poly2([-3.2 * s, 6, 3.2 * s, 6, 4.4 * s, 1, 1.8 * s, -6, 2.6 * s, -10.6, 0, -12.2, -2.6 * s, -10.6, -1.8 * s, -6, -4.4 * s, 1], BONE, c); P.q(-2.2 * s, -7, 4.4 * s, 1.6, BLOOD, c); P.q(-2.6 * s, -4, 5.2 * s, 1.2, BLOOD, c); P.q(-2.6 * s, 0, 1.6, 5, 0xffffff, c);
      }
      if ((L.left > 0 || L.go) && k > 0.5) {
        const s = L.go ? 1 : clamp((t - L.wait) / 0.2 + 1, 0, 1), r = SKULL * s, a = L.go ? (t - L.go) * 14 : clock * 0.6;
        shade(g, L.x, L.y + r, r);
        if (L.go) for (let i = 1; i < 4; i++) g.disc(L.x - L.vx * i * 0.018, L.y - L.vy * i * 0.018, r * (1 - i * 0.18), VIOLET, 0.34 - i * 0.08);
        g.disc(L.x, L.y, r + 1, edge(0x3a2c66), gone); g.disc(L.x, L.y, r, 0x5a469a, gone); g.disc(L.x - 1.6, L.y - 1.8, r * 0.62, 0x7e68c8, gone);
        const S = new Xf(g, L.x, L.y, a); S.poly2([-6, -1.6, 6, -1.6, 6, 1.6, -6, 1.6], GOLD, gone); S.q(-1.6, -6, 3.2, 12, GOLD, gone); g.disc(L.x, L.y, 2.4, 0xfff0c0, gone); g.glow(L.x, L.y, 24, VIOLET, 0.5 * gone);
      }
      for (let i = 0; i < L.left - +!L.go; i++) { g.disc(z.x + 62, z.y + 52 - i * 13, 5, edge(0x3a2c66), gone); g.disc(z.x + 62, z.y + 52 - i * 13, 4, 0x7e68c8, gone); }
      if (t > 0 && !m![0]) left(z.y - 95, 1 - t / z.d);
      return;
    }
    case SORT: {
      const N = booksIn(z), w = N * BOOK + 14, base = z.y + 6;
      if (top) {
        const g0 = t > -0.2 && !m![0] ? gapAt(z, px, py) : -1;
        if (g0 >= 0) { const x = (bookX(z, g0) + bookX(z, g0 + 1)) / 2, y = base + 11 + Math.sin(clock * 9) * 1.4; g.rect(R(x) - BOOK + 3, R(base) + 6, BOOK * 2 - 6, 2, 0x8affc0, gone); for (const o of [-1, 1]) { g.rect(R(x + o * (BOOK - 4)) - 1, R(base) + 2, 2, 5, 0x8affc0, gone); const A = new Xf(g, x + o * 7, y, o > 0 ? 0 : Math.PI); A.tri(0, -4, 6, 0, 0, 4, 0x8affc0, gone); A.q(-5, -1, 6, 2, 0x8affc0, gone); } }
        if (t > 0 && !m![0]) left(z.y - 88, 1 - t / z.d, 80);
        return;
      }
      const H = R(88 * k);
      shade(g, z.x, base + 10, w / 2 + 8);
      g.rect(R(z.x - w / 2) - 5, R(base) - H, w + 10, H + 9, edge(WOOD), gone); g.rect(R(z.x - w / 2) - 4, R(base) - H + 1, w + 8, H + 7, WOOD, gone); g.rect(R(z.x - w / 2) - 4, R(base) - H + 1, w + 8, 2, WOODL, gone); g.rect(R(z.x - w / 2), R(base) - H + 5, w, H - 5, 0x2c1a30, gone);
      g.rect(R(z.x - w / 2) - 7, R(base), w + 14, 9, edge(WOOD), gone); g.rect(R(z.x - w / 2) - 6, R(base) + 1, w + 12, 7, 0x8a5048, gone); g.rect(R(z.x - w / 2) - 6, R(base) + 1, w + 12, 2, WOODL, gone);
      const f = clamp((t - m![3]) / 0.16, 0, 1), won = m![0] === 1;
      for (let i = 0; i < N; i++) {
        const v = m![SF + i], h = (30 + v * 9) * pop(i, 0.05), swap = f < 1 && (i === m![2] || i === m![2] + 1), from = i === m![2] ? 1 : -1, x = bookX(z, i) + (swap ? from * BOOK * (1 - ease.inOutSine(f)) : 0), y = base - (swap ? Math.sin(f * Math.PI) * (from > 0 ? 12 : 4) : 0) - (won ? Math.abs(Math.sin(clock * 5 + i * 0.7)) * 3 : 0), c = [0x4a78d8, 0x3aa08a, 0x8a5ad0, 0xc05a3a, 0xd0405a, 0xd09a3a][v];
        // where a book of its height belongs
        const goal = base - (30 + i * 9); g.rect(R(bookX(z, i) - 9), R(goal) - 1, 18, 1, won || v === i ? 0x8affc0 : 0xffe0a0, 0.45 * gone);
        g.rect(R(x - 10), R(y - h), 20, R(h), edge(c), gone); g.rect(R(x - 9), R(y - h) + 1, 18, R(h) - 1, c, gone); g.rect(R(x - 9), R(y - h) + 1, 18, 2, mix(c, 0xffffff, 0.45), gone); g.rect(R(x - 9), R(y - h) + 1, 2, R(h) - 1, mix(c, 0xffffff, 0.3), gone); g.rect(R(x + 7), R(y - h) + 1, 2, R(h) - 1, mix(c, 0x000000, 0.25), gone);
        for (let j = 0; j <= v; j++) g.rect(R(x - 5), R(y - 6 - j * 5), 10, 2, GOLD, gone);
        if (won) g.glow(x, y - h / 2, 26, GOLD, 0.4 * gone);
      }
      g.glow(z.x, z.y - 30, 90, VIOLET, 0.16 * gone);
      return;
    }
    case INK: {
      const [C, Rw, S] = inkGrid(z), N = C * Rw, L = blot(z, m!), i0 = inkCell(z, px, py), f = clamp((t - m![2]) / 0.25, 0, 1), mine = m![IF + (N - 1) / 2];
      if (top) { if (t > 0 && !m![0]) left(z.y - (Rw * S) / 2 - 14, 1 - t / z.d); return; }
      slab(g, z.x, z.y, C * S, R(Rw * S * k), 0x1c1430, 0x8a5ad0, gone);
      for (let i = 0; i < N; i++) {
        const [x, y] = inkAt(z, i), on = L.has(i), c = INKS[m![IF + i]], s = Math.min(1, pop(i, 0.014)), h = (S / 2 - (on ? 0 : 2.4)) * s;
        if (s < 0.1) continue;
        const wave = on ? 0.12 + 0.12 * Math.sin(clock * 5 - Math.hypot(x - z.x, y - z.y) * 0.09) + (1 - f) * 0.5 : 0, q = on ? mix(c, 0xffffff, wave) : mix(c, 0x241a3c, 0.38);
        g.rect(R(x - h), R(y - h), R(h * 2), R(h * 2), q, gone);
        if (!on) { g.rect(R(x - h), R(y - h), R(h * 2), 1, mix(c, 0xffffff, 0.2), gone); g.rect(R(x - h), R(y + h) - 1, R(h * 2), 1, mix(c, 0x100a20, 0.7), gone); continue; }
        // the blot is one piece: only its shore is drawn
        const u = i % C, v = Math.floor(i / C);
        if (u === 0 || !L.has(i - 1)) g.rect(R(x - h), R(y - h), 2, S, 0xffffff, gone); if (u === C - 1 || !L.has(i + 1)) g.rect(R(x + h) - 2, R(y - h), 2, S, 0xffffff, gone);
        if (v === 0 || !L.has(i - C)) g.rect(R(x - h), R(y - h), S, 2, 0xffffff, gone); if (v === Rw - 1 || !L.has(i + C)) g.rect(R(x - h), R(y + h) - 2, S, 2, 0xffffff, gone);
      }
      g.glow(z.x, z.y, 60, INKS[mine], 0.25 * gone);
      if (i0 >= 0 && t > -0.2 && !m![0]) { const [x, y] = inkAt(z, i0); corners(g, x, y, S / 2 + 2, L.has(i0) ? 0xa0a0b8 : 0xffffff, gone); }
      return;
    }
    case SLIDE: {
      const K = rinkOf(z), W = IC * IS, H = IR * IS;
      if (top) { if (t > 0 && !m![0]) left(z.y - H / 2 - 14, 1 - t / z.d); return; }
      slab(g, z.x, z.y, W, R(H * k), 0x7ab8e8, 0xd8f0ff, gone);
      for (let i = 0; i < IC * IR; i++) { const [x, y] = iceAt(z, i % IC, Math.floor(i / IC)), h = IS / 2, c = (i + Math.floor(i / IC)) & 1 ? 0x86c4f0 : 0x78b6e6; if (Math.abs(y - z.y) > (H / 2) * k) continue; g.rect(R(x - h), R(y - h), IS, IS, c, gone); const q = (i * 37) % 11; if (q < 4) { g.rect(R(x - 6 + q), R(y - 5 + q), 7, 1, 0xd4f0ff, 0.7 * gone); g.rect(R(x - 4 + q), R(y - 3 + q), 4, 1, 0xd4f0ff, 0.5 * gone); } }
      const [ox, oy] = iceAt(z, K.out % IC, Math.floor(K.out / IC)), q = 0.5 + 0.5 * Math.sin(clock * 6);
      g.rect(R(ox) - 10, R(oy) - 10, 20, 20, edge(0x2a9a68), gone); g.rect(R(ox) - 9, R(oy) - 9, 18, 18, 0x3ad08a, gone); g.rect(R(ox) - 6, R(oy) - 6, 12, 12, mix(0x8affc0, 0xffffff, q * 0.6), gone); g.glow(ox, oy, 30, GREEN, (0.4 + q * 0.3) * gone); corners(g, ox, oy, 12 + q * 2, 0xffffff, gone);
      // where each of the four ways would end
      if (t > 0 && m![6] && !m![0] && m![3] < 0) { const i = Math.round(m![2]) * IC + Math.round(m![1]); for (let d = 0; d < 4; d++) { const { end, past } = slide(K.block, i, d); if (!past.length) continue; for (const j of past) { const [x, y] = iceAt(z, j % IC, Math.floor(j / IC)); g.rect(R(x) - 1, R(y) - 1, 3, 3, 0xffffff, 0.55 * gone); } const [x, y] = iceAt(z, end % IC, Math.floor(end / IC)); g.ring(x, y, 7, 1.4, 0xffffff, 0.75 * gone); } }
      K.block.forEach((b, i) => {
        const s = pop(i, 0.012);
        if (!b || s < 0.1) return;
        const [x, y] = iceAt(z, i % IC, Math.floor(i / IC)), X = new Xf(g, x, y, 0), h = 9.6 * s;
        X.q(-h - 0.4, -h - 0.4, h * 2 + 1, h * 2 + 1, edge(0x5a78b8), gone); X.q(-h + 0.6, -h + 0.6, h * 2 - 1, h * 2 - 1, 0xa8d4f8, gone); X.poly2([-h + 1, -h + 1, h - 1, -h + 1, -h + 1, h - 1], 0xe4f6ff, gone); X.poly2([-h + 4, -h + 4, h - 5, -h + 4, -h + 4, h - 5], 0xbfe2fc, gone); X.q(h - 4, h - 4, 3, 3, 0x7aaee0, gone);
      });
      return;
    }
    case TEMPT: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t - r * z.v, s = yesSide(z, r), f = clamp(u / 0.25, 0, 1), end = u > z.v - 0.3;
      if (top) { if (t > 0 && !end) left(z.y + 64, 1 - u / (z.v - 0.3), 80); return; }
      for (const o of [-1, 1]) {
        const x = z.x + o * PAD_AT, y = z.y, yes = o === s, c = yes ? 0x6ab4ff : 0xff9ad8, e = clamp((Math.abs(px - x) < PAD && Math.hypot(px - x, (py - y) / 0.8) < PAD ? 1 : 0) + 0, 0, 1), S = PAD * ease.outBack(clamp((z.t - 0.1) / 0.3, 0, 1)) * gone * (t > 0 && r ? 0.9 + 0.1 * f : 1);
        if (S < 2) continue;
        g.ellipse(x, y, S + 2, (S + 2) * 0.8, edge(c)); g.ellipse(x, y, S, S * 0.8, mix(c, 0x1c1440, 0.62)); g.ellipse(x, y, S * 0.86, S * 0.86 * 0.8, mix(c, 0x1c1440, e ? 0.3 : 0.5)); g.ring(x, y, S * 0.93, 2, c, 1, 0.8);
        // runes that go round the rim
        for (let i = 0; i < 8; i++) { const a = clock * 0.5 * o + (i * TAU) / 8, B = new Xf(g, x + Math.cos(a) * S * 0.78, y + Math.sin(a) * S * 0.62, a); B.q(-2, -2, 4, 4, mix(c, 0xffffff, 0.4), 0.9); }
        g.glow(x, y, S * 1.5, c, 0.2 + e * 0.25);
        if (e) corners(g, x, y, PAD + 3, 0xffffff, gone);
      }
      // the scroll his words are written on
      if (t > -0.1) { const w = R(196 * f), y = z.y + 47; g.rect(R(z.x - w / 2) - 1, y - 10, w + 2, 20, edge(0x8a5a3a), gone); g.rect(R(z.x - w / 2), y - 9, w, 18, 0x2a1a34, gone); g.rect(R(z.x - w / 2), y - 9, w, 1, GOLD, gone); g.rect(R(z.x - w / 2), y + 8, w, 1, GOLD, gone); for (const o of [-1, 1]) { g.rect(R(z.x + (o * w) / 2) - 3, y - 12, 6, 24, edge(GOLD), gone); g.rect(R(z.x + (o * w) / 2) - 2, y - 11, 4, 22, GOLD, gone); g.rect(R(z.x + (o * w) / 2) - 2, y - 11, 1, 22, 0xfff0c0, gone); } }
      return;
    }
    case TROOPS: {
      const E = (RANKS / 2) * RANK, W = MARCH_X;
      if (top) {
        if (k < 0.3) return;
        for (let i = 0; i < RANKS; i++) { const y = rankY(z, i), s = Math.sign(rankV(z, i)); for (const x of filesAt(z, i, t)) { const a = clamp((W - Math.abs(x - z.x)) / 24, 0, 1) * gone * clamp(k * 1.6 - 0.5, 0, 1); if (a < 0.35) continue; for (let j = -1; j < 2; j++) guard(g, x + j * 15.4, y - 1, s, clock * 8 + j + i); } }
        if (t > 0 && !m![0]) left(z.y - E - 30, 1 - t / z.d);
        return;
      }
      for (let i = 0; i < RANKS; i++) {
        const y = rankY(z, i), w = W * ease.outCubic(k), s = Math.sign(rankV(z, i));
        g.rectBlend(R(z.x - w), R(y - RANK / 2), R(w * 2), RANK, i & 1 ? 0x5a2a44 : 0x6e3450, 0.72 * gone); g.rect(R(z.x - w), R(y - RANK / 2), R(w * 2), 1, 0xc89a4a, 0.6 * gone);
        for (let j = -4; j < 5; j++) { const x = z.x + ((j * 48 + clock * 26 * s + 480) % 384) - 192; if (Math.abs(x - z.x) < w) { const A = new Xf(g, x, y, s > 0 ? 0 : Math.PI); A.tri(-3, -4, 3, 0, -3, 4, 0xffb0a0, 0.28 * gone); } }
        // the room each block takes up
        for (const x of filesAt(z, i, t)) { const a = clamp((W - Math.abs(x - z.x)) / 24, 0, 1); g.rectBlend(R(x - FILE / 2), R(y - RANK / 2) + 1, FILE, RANK - 1, 0xff3040, 0.26 * a * gone); }
      }
      for (const o of [-1, 1]) {
        const y = z.y + o * (E + 11), aim = m![2] ? m![2] === -o : 0.5, a = (aim ? 1 : 0.4) * gone;
        g.rectBlend(R(z.x - 100 * k), R(y) - 11, R(200 * k), 22, GREEN, 0.12 * a + (aim ? 0.08 * Math.sin(clock * 6) : 0)); g.rect(R(z.x - 100 * k), R(y + o * 11) - +(o > 0), R(200 * k), 1, GREEN, 0.8 * a);
        for (const u of [-70, 0, 70]) { const X = new Xf(g, z.x + u * k, y + 5, 0), fl = Math.sin(clock * 5 + u) * 1.4; X.q(-1, -17, 2, 19, edge(WOODL), a); X.poly2([1, -17, 12, -14 + fl, 1, -9], aim ? 0x3ad08a : 0x5a5478, a); X.poly2([1, -17, 12, -14 + fl, 1, -13], aim ? 0x8affc0 : 0x7a7498, a); }
      }
      return;
    }
    case TOWER: {
      const gy = groundY(z), n = m![2], w = 176, h = 142, y0 = z.y - 4;
      if (!top) {
        slab(g, z.x, y0, w, R(h * k), 0x241c44, 0xc89a4a, gone);
        // the sky over the battlements: a moon, a few stars
        if (k > 0.9) { g.disc(z.x + 58, y0 - 44, 13, 0x6a5ca8, gone); g.disc(z.x + 58, y0 - 44, 11, 0xc8c0f4, gone); g.disc(z.x + 54, y0 - 47, 4, 0xa89ce0, gone); for (let i = 0; i < 14; i++) g.rect(R(z.x - 82 + ((i * 47) % 164)), R(y0 - 66 + ((i * 31) % 92)), 1 + +(i % 5 === 0), 1, 0xb0a4e8, (0.5 + 0.4 * Math.sin(clock * 2 + i)) * gone); g.rect(R(z.x - w / 2), R(gy), w, R(y0 + h / 2 - gy), 0x4a3c74, gone); for (let i = 0; i < 9; i++) g.rect(R(z.x - w / 2 + i * 20), R(gy) - 3, 11, 4, 0x4a3c74, gone); g.rect(R(z.x - w / 2), R(gy) + 1, w, 1, 0x7a68b0, gone); }
        return;
      }
      if (k < 0.8) return;
      const lay = (x: number, y: number, b: number, c: number, a = 1) => { const X = R(z.x + x - b / 2), Y = R(y), B = Math.max(2, R(b)); g.rect(X, Y, B, SLAB - 1, edge(c), a); g.rect(X + 1, Y + 1, B - 2, SLAB - 3, c, a); g.rect(X + 1, Y + 1, B - 2, 2, mix(c, 0xffffff, 0.45), a); if (B > 14) { g.rect(X + 3, Y + 5, B - 6, 1, mix(c, 0xffd060, 0.7), a); } };
      // how high it has to be
      const goal = gy - z.n * SLAB;
      for (let x = -80; x < 80; x += 8) g.rect(R(z.x + x), R(goal), 5, 1, GREEN, 0.8 * gone);
      { const X = new Xf(g, z.x - 72, goal, 0), fl = Math.sin(clock * 5); X.q(-1, -14, 2, 14, edge(WOODL), gone); X.poly2([1, -14, 12, -11 + fl, 1, -7], 0x3ad08a, gone); }
      for (let i = 0; i < n; i++) { const x = m![TF + i * 2], b = m![TF + i * 2 + 1], new0 = i === n - 1 ? clamp((t - m![3] + 0.2) / 0.12, 0, 1) : 1; lay(x + (m![0] === 2 ? Math.sin(clock * 40 + i) * 2 : 0), gy - (i + 1) * SLAB - (1 - new0) * 9, b, [0x7a68b8, 0x9080d0][i & 1], gone); }
      if (!m![0] && t > -0.2 && n < z.n) {
        const x = t > m![3] ? slabX(z, m!, t) : slabX(z, m!, m![3] + 0.001), b = n ? m![TF + (n - 1) * 2 + 1] : WIDE, y = gy - (n + 1) * SLAB - 8;
        for (const o of [-1, 1]) g.rect(R(z.x + x + o * (b / 2 - 4)), R(z.y - 74), 1, R(y - z.y + 74), 0x8a86b0, 0.7 * gone);
        g.rect(R(z.x - SWING - 30), R(z.y - 74), SWING * 2 + 60, 3, edge(IRON), gone); g.rect(R(z.x - SWING - 30), R(z.y - 74), SWING * 2 + 60, 1, STEEL, gone); g.rect(R(z.x + x - b / 2), R(z.y - 76), R(b), 6, IRON, gone);
        lay(x, y, b, 0xffc860, gone);
        // where it would come to lie
        for (const o of [-1, 1]) for (let q = 0; q < 2; q++) g.rect(R(z.x + x + o * (b / 2)) - +(o > 0), R(y + SLAB + 1 + q * 4), 1, 2, 0xfff0c0, 0.8 * gone);
      }
      if (t > 0 && !m![0]) left(z.y - 88, 1 - t / z.d);
      return;
    }
    case DEFEND: {
      const G = guardOf(z), P = roadOf(z), [ex, ey] = P[P.length - 1];
      if (!G) return;
      if (!top) {
        for (const [w, c] of [[17, 0x2a1e44], [15, 0x9a7ac0], [13, 0x4c3a72]] as const) for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [u, v] = P[i], f = clamp(k * 1.4 - i * 0.12, 0, 1), U = a + (u - a) * f, V = b + (v - b) * f; g.rect(R(Math.min(a, U)) - (w >> 1), R(Math.min(b, V)) - (w >> 1), R(Math.abs(U - a)) + w, R(Math.abs(V - b)) + w, c, gone); }
        for (let s = (clock * 22) % 20; s < 420; s += 20) { const [x, y] = onRoad(z, s), [u, v] = onRoad(z, s + 2), A = new Xf(g, x, y, Math.atan2(v - y, u - x)); A.tri(-2.6, -3.6, 2.6, 0, -2.6, 3.6, 0xc8a0f0, 0.55 * gone * k); }
        for (let i = 0; i < SLOT_N; i++) {
          const [x, y] = slotAt(z, i), s = pop(i, 0.05), can = !G.built[i], d = Math.hypot(x - px, y - py) < 41;
          if (s < 0.1) continue;
          g.ellipse(x, y + 1, 13 * s, 10.6 * s, edge(0x3a6a9a)); g.ellipse(x, y, 12 * s, 9.6 * s, can ? 0x3a6a9a : 0x34507a); g.ellipse(x, y, 8.6 * s, 6.8 * s, can ? mix(0x5ab0e8, 0xffffff, d && blink ? 0.6 : 0.1) : 0x4a78a8);
          if (can && G.have > 0) { g.rect(R(x) - 4, R(y) - 1, 9, 2, 0xffffff, gone); g.rect(R(x) - 1, R(y) - 4, 2, 9, 0xffffff, gone); if (d) corners(g, x, y, 15, 0x8affc0, gone); }
          if (d) g.ring(x, y, SHOOT, 1, 0x8ad8ff, 0.4 * gone);
        }
        return;
      }
      // the crystal
      { const y = ey - 9 + Math.sin(clock * 2.4) * 1.4, X = new Xf(g, ex, y, 0), c = G.lost ? mix(0x5ae0ff, RED, Math.min(0.7, G.lost * 0.2)) : 0x5ae0ff; shade(g, ex, ey + 6, 11); g.glow(ex, y, 46, c, 0.55 * gone); X.poly2([0, -17, 9, -5, 0, 12, -9, -5], edge(c), gone); X.poly2([0, -15, 7.4, -5, 0, 9.6, -7.4, -5], c, gone); X.poly2([0, -15, 0, 9.6, -7.4, -5], mix(c, 0xffffff, 0.5), gone); X.poly2([0, -5, 7.4, -5, 0, 9.6], mix(c, 0x1c1440, 0.2), gone); }
      const all: [number, () => void][] = [];
      G.built.forEach((b, i) => {
        if (!b) return;
        const [x, y] = slotAt(z, i), s = ease.outBack(clamp((t - b.t) / 0.25, 0, 1)), kick = clamp(1 - (0.5 - b.cd) / 0.12, 0, 1);
        all.push([y, () => {
          const X = new Xf(g, x, y, 0);
          shade(g, x, y + 4, 10 * s); X.poly2([-6 * s, 3, 6 * s, 3, 4 * s, -10 * s, -4 * s, -10 * s], edge(MARBLEL), gone); X.poly2([-5 * s, 2, 5 * s, 2, 3.2 * s, -10 * s, -3.2 * s, -10 * s], MARBLEL, gone); X.q(-5 * s, -3 * s, 10 * s, 2, GOLD, gone);
          const T = new Xf(g, x, y - 13 * s, b.a); T.q(-5 - kick * 2, -4.6, 9, 9.2, edge(0x3a7ac0), gone); T.q(-4 - kick * 2, -3.6, 7, 7.2, 0x5ab0f0, gone); T.q(2 - kick * 3, -2.4, 9, 4.8, edge(GOLD), gone); T.q(3 - kick * 3, -1.4, 7, 2.8, 0xffe49a, gone); g.glow(x, y - 13 * s, 18, 0x6ac0ff, 0.4 * gone);
        }]);
      });
      G.wisps.forEach((w, i) => { const [x, y] = onRoad(z, w.s), hit = t - w.hit < 0.08; all.push([y, () => { soulOrb(g, x, y - 6, 5.4, hit ? 0xffffff : 0xc070ff, clock, i, gone); for (let j = 0; j < w.max; j++) g.rect(R(x - w.max * 1.5 + j * 3), R(y) - 19, 2, 2, j < w.hp ? 0xffa0c8 : 0x3a2450, gone); }]); });
      for (const [, f] of all.sort((a, b) => a[0] - b[0])) f();
      for (const b of G.bolts) { g.glow(b.x, b.y, 10, 0x8ad8ff, 0.8); g.rect(R(b.x) - 2, R(b.y) - 2, 4, 4, 0xd8f4ff); }
      if (t > -0.3 && !m![0]) { for (let i = 0; i < Math.max(1, G.have); i++) { const x = z.x - 118 + i * 9, y = z.y + 62; g.quad(x, y, TAU / 8, -3.6, -3.6, 7.2, 7.2, edge(0x3a7ac0), gone); g.quad(x, y, TAU / 8, -2.6, -2.6, 5.2, 5.2, i < G.have ? 0x8ad8ff : 0x2a2444, gone); } }
      if (t > 0 && !m![0]) left(z.y - 88, 1 - t / z.d);
      return;
    }
    case SWALLOW: {
      const F = feastOf(z);
      if (!F) return;
      if (!top) { g.ring(z.x, z.y, 126 * ease.outCubic(k), 2, VIOLET, 0.5 * gone, 0.78); g.ring(z.x, z.y, 122 * ease.outCubic(k), 1, 0xe0c8ff, 0.4 * gone, 0.78); for (let i = 0; i < 16; i++) { const a = (i * TAU) / 16 + clock * 0.12, x = z.x + Math.cos(a) * 126 * k, y = z.y + Math.sin(a) * 98 * k; g.quad(x, y, a, -3, -3, 6, 6, 0xc8a0ff, 0.6 * gone); } return; }
      F.souls.forEach((s, i) => { if (s.gone) return; const q = pop(i, 0.06), food = s.v <= F.power, r = soulR(s.v, s.big) * q; if (r < 2) return; shade(g, s.x, s.y + r + 5, r); soulOrb(g, s.x, s.y, r, food ? 0x3ac88a : 0xe0486a, clock, i); if (s.big) { const X = new Xf(g, s.x, s.y - r * 1.05, 0); X.poly2([-9, 0, -11, -9, -5, -4, 0, -12, 5, -4, 11, -9, 9, 0], edge(GOLD)); X.poly2([-8, -1, -9.4, -7, -5, -3, 0, -10, 5, -3, 9.4, -7, 8, -1], GOLD); } });
      if (t > 0 && !m![0]) left(z.y - 104, 1 - t / z.d);
      return;
    }
    case BAT: {
      const H = BAT_H + 13, W = 300, a = gone * k;
      if (!top) {
        const n = R(W * ease.outCubic(k)), x0 = R(z.x - n / 2), y0 = R(z.y - H);
        g.rect(x0, y0, n, H * 2, 0x1c1638, 0.94 * gone);
        if (k > 0.9) { g.disc(z.x + 96, z.y - 30, 15, 0x4a3c86, gone); g.disc(z.x + 96, z.y - 30, 13, 0x9a8ae0, gone); for (let i = 0; i < 22; i++) { const x = z.x - 148 + ((((i * 61 - clock * (8 + (i % 3) * 7)) % 296) + 296) % 296); g.rect(R(x), R(z.y - H + 8 + ((i * 37) % (H * 2 - 20))), 1 + +(i % 6 === 0), 1, 0xa89ce0, 0.6 * gone); } }
        for (const o of [-1, 1]) { const y = o < 0 ? y0 - 7 : R(z.y + H); g.rect(x0, y, n, 7, edge(MARBLE), gone); g.rect(x0, y + 1, n, 5, MARBLE, gone); g.rect(x0, y + (o < 0 ? 5 : 1), n, 1, 0xc89a4a, gone); for (let i = 0; i < n; i += 22) { const x = x0 + ((((i - clock * 40) % n) + n) % n); if (x < x0 + n - 6) g.rect(R(x), y + 2, 6, 3, MARBLEL, gone); } }
        return;
      }
      if (t > -0.2) for (let i = 0; i < z.n; i++) {
        const x = wallX(z, i, Math.max(t, 0)), h = holeAt(z, i), o = HOLE[z.a], f = clamp((W / 2 - 4 - Math.abs(x - z.x)) / 18, 0, 1) * a;
        if (f <= 0.05) continue;
        const col = (ya: number, yb: number, s: number) => {
          if (yb - ya < 2) return;
          const X = new Xf(g, x, 0, 0), c = 0x9a5a7a; X.q(-8, ya, 16, yb - ya, edge(c), f); X.q(-7, ya, 14, yb - ya, c, f); X.q(-7, ya, 3, yb - ya, 0xe0a0b8, f); for (let y = ya + 8; y < yb - 6; y += 14) X.q(-7, y, 14, 1, edge(c), f);
          // stakes about the opening
          const y = s < 0 ? yb : ya; X.q(-10, y - (s < 0 ? 6 : 0), 20, 6, edge(BLOOD), f); X.q(-9, y - (s < 0 ? 5 : -1), 18, 4, BLOOD, f); for (const u of [-7, 0, 7]) X.tri(u - 3, y, u + 3, y, u, y - s * 6, 0xffd0d8, f);
        };
        col(z.y - H, z.y + h - o, -1); col(z.y + h + o, z.y + H, 1);
      }
      if (m![4] && !m![0] && gone === 1) { bat(g, z.x + BAT_X, z.y + m![2], m![3], clock, 1); const A = new Xf(g, z.x + BAT_X, z.y + m![2] + m![3] * 17, m![3] > 0 ? Q : -Q); A.tri(-2, -4, 4, 0, -2, 4, 0xd0a8ff, 0.8); }
      else if (t < 0 && Math.abs(px - z.x) < 160) g.ring(z.x + BAT_X, z.y, 12 + (1 - k) * 20, 1.6, 0xd0a8ff, 0.9);
      return;
    }
    case BREW: {
      for (let i = 0; i < z.n; i++) {
        const [x, y] = brewAt(z, i), LIT = 0xa8f05a;
        if (t < 0) {
          if (!top) { g.ellipse(x, y, BREW_R, BREW_R * 0.82, 0xff3040, 0.12 + k * 0.2, true); g.ring(x, y, BREW_R, 1.4, k > 0.7 && blink ? 0xffffff : 0xff5464, 0.9, 0.82); g.ring(x, y, BREW_R * k, 1, 0xffffff, 0.5, 0.82); }
          else if (t > -0.5) { const f = 1 + t / 0.5, Y = y - (1 - f * f) * 78, X = new Xf(g, x, Y, clock * 11 + i); X.poly2([-4, 6, 4, 6, 6, 1, 2, -4, -2, -4, -6, 1], edge(0x6a9a3a)); X.poly2([-3, 5, 3, 5, 4.6, 1, 1.4, -3, -1.4, -3, -4.6, 1], LIT); X.q(-1.8, -8, 3.6, 5, 0xe8f4ff); X.q(-2.2, -9.6, 4.4, 2.4, WOODL); g.glow(x, Y, 22, LIT, 0.6); }
          continue;
        }
        if (top || t > z.d) continue;
        const f = t / z.d, out = clamp((1 - f) / 0.3, 0, 1), r = BREW_R * (0.6 + 0.4 * ease.outCubic(clamp(t / 0.12, 0, 1))) * (0.6 + 0.4 * out);
        g.ellipse(x, y + 1, r + 1.6, (r + 1.6) * 0.8, 0x24401c, out); g.ellipse(x, y, r, r * 0.78, 0x4a8a30, out); g.ellipse(x - 1, y - 1, r * 0.76, r * 0.56, LIT, out * 0.9); g.ellipse(x - 3, y - 2, r * 0.34, r * 0.22, 0xe8ffc0, out); g.glow(x, y, 28, LIT, 0.35 * out);
        for (let j = 0; j < 3; j++) { const u = (clock * 1.1 + j / 3 + i * 0.3) % 1; g.ring(x + Math.cos(j * 2.4 + i) * r * 0.5, y + Math.sin(j * 2.4) * r * 0.3 - u * 5, 1 + u * 2, 1, 0xf0ffd0, (1 - u) * out); }
      }
    }
  }
}
void BOWL; void LIES; void PIN; void RISE;
