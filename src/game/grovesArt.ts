// How the games of groves.ts look: rune stones, stumps and dancers, footprints, a ladder of vines, curses; the king's
// minefield, his board and die, three in a row, treasure on the head, the boar. Red is where it hurts, green where to be.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { block, ears, edge, palm, type Rig } from './figures';
import { GOLD, GREEN, RED } from './graces';
import { bar, corners } from './gracesArt';
import {
  BLAST_R, BOARD, CELL_W, CELL_X, FIRST, FUSE, GUST, HEX, HEX_R, LADDER, LANE, LEFT, MC, MEET, MERGE, MINES, OPEN, PAIRS, PRINTS, RACE, RIGHT, RODEO, RUNE_R, RUNS, SEAT, SHOVE_R, SPORE, SPORE_R, STAB, STACK, STUMPS, TC, TICTAC, TILE, TILES, TUMBLE, WARNS,
  boardAt, cellAt, cellIn, dancers, gateAt, goodCell, gustOf, hexAt, kindLane, laneY, mineAt, mineCols, mineRows, powder, rollOf, rungX, rungs, runeAt, runeOf, seatAt, seatsIn, stopAt, tracksOf, wants, wayOf,
} from './groves';
import type { Zone } from './zones';

const R = Math.round, WOOD = 0x8a5a34, WOODL = 0xc08a50;
const shade = (g: Gfx, x: number, y: number, w: number, a = 0.4) => g.ellipse(x, y, w, w * 0.36, 0x0a201c, a, true);
/** eased by the clock on this screen, so that a stone turns over instead of having been turned */
const turned = new WeakMap<Zone, { clock: number; v: number[] }>();
function eased(z: Zone, clock: number, n: number, want: (i: number) => number, speed: number) {
  let s = turned.get(z);
  if (!s) turned.set(z, (s = { clock, v: Array.from({ length: n }, (_, i) => want(i)) }));
  const dt = clamp(clock - s.clock, 0, 0.1);
  s.clock = clock;
  for (let i = 0; i < n; i++) { const w = want(i), d = w - (s.v[i] ?? w); s.v[i] = (s.v[i] ?? w) + clamp(d, -speed * dt, speed * dt); }
  return s.v;
}
/** a small goblin, for the dance */
function imp(g: Gfx, x: number, y: number, time: number, i: number, run: boolean, a: number, sits: boolean) {
  const hop = run ? Math.abs(Math.sin(time * 11 + i)) * 4 : 0, lean = run ? Math.cos(a) * 0.2 + Math.sin(time * 11 + i) * 0.12 : Math.sin(time * 5 + i) * 0.04, Y = y - hop - (sits ? 7 : 0), X = new Xf(g, x, Y, lean), c = [0xacdc4c, 0x9cd058, 0xbce45c, 0x94c850][i & 3], m = { sqv: Math.sin(time * 22 + i) * (run ? 5 : 1), walk: 0 } as Rig, q = (n: number) => n;
  if (!sits) shade(g, x, y + 8, 8);
  ears(8, mix(c, 0x3a7a2a, 0.15))(X, 5.6, 6, q, m);
  block(X, 6.6, 7, c, 0x5e9034);
  X.q(-5.6, -6, 11.2, 2.6, [0xff7a5a, 0x5ac8ff, 0xffd04a, 0xe08aff][i & 3]); X.q(-5.6, 2.4, 11.2, 3.6, 0x7a4a30);
  for (const o of [-1, 1]) palm(new Xf(g, ...X.pt(o * 8.4, run ? -3 + Math.sin(time * 11 + i + o) * 4 : 3), lean), 2.2, mix(c, 0xffffff, 0.25));
}
/** what is cut into the stones: four signs that differ in shape as well as colour */
const SIGN = [0xffd04a, 0x5ae08a, 0x5ac8ff, 0xff7ab0];
function sign(X: Xf, i: number) {
  const c = SIGN[i & 3];
  if (i === 0) { X.disc(0, 0, 4.6, c); for (let j = 0; j < 8; j++) { const a = (j * TAU) / 8; X.q(Math.cos(a) * 7.4 - 1, Math.sin(a) * 7.4 - 1, 2.2, 2.2, c); } }
  else if (i === 1) { X.poly2([-6, 6, -5, -2, 6, -7, 3, 4], c); X.line2(-7, 7, 3, -4, 0x1c6a48); }
  else if (i === 2) { X.tri(-5, 1, 5, 1, 0, -8, c); X.disc(0, 2.4, 5, c); X.q(-2.6, 2, 2, 3, 0xffffff); }
  else { X.q(-6.4, -2, 12.8, 4, c); X.q(-2, -6.4, 4, 12.8, c); X.q(-4.6, -4.6, 9.2, 9.2, c); X.q(-1.6, -1.6, 3.2, 3.2, 0xffffff); }
}
function runeStone(g: Gfx, x: number, y: number, open: number, i: number, state: number, clock: number) {
  // open: 0 lies on its face, 1 shows its sign
  const w = Math.abs(Math.cos(open * Math.PI)) * RUNE_R + 1, up = Math.sin(open * Math.PI) * 7, face = open > 0.5, X = new Xf(g, x, y - up, 0), c = state === 2 ? 0x3fae74 : state === 3 ? 0xb03a64 : face ? 0xe8ecf4 : 0x6a5a9c, h = RUNE_R - 1;
  shade(g, x, y + h - 1, w + 2, 0.45);
  const P = (k: number) => [-w + k, -h + 4, -w * 0.7, -h + k, w * 0.7, -h + k, w - k, -h + 4, w - k, h - 4, w * 0.7, h - k, -w * 0.7, h - k, -w + k, h - 4];
  X.poly2(P(-1).map((v, q) => (q & 1 ? v + 2 : v)), edge(mix(c, 0x20204a, 0.3))); X.poly2(P(0), edge(c)); X.poly2(P(1.2), c); X.q(-w * 0.66, -h + 1.4, w * 1.32, 1.6, mix(c, 0xffffff, 0.45));
  if (w < 6) return;
  if (face) { const Y = new Xf(g, x, y - up, 0); if (state === 2) Y.disc(0, 0, 9.6, 0x1f7a50); sign(Y, i); }
  else { X.q(-1, -6, 2, 12, 0x9484cc); X.poly2([0, -5, 5, -1, 0, 3, -5, -1], 0x8474bc); X.poly2([0, -3, 2.6, -1, 0, 1, -2.6, -1], 0xc4b4f4); }
  if (state === 2) g.ring(x, y - up, RUNE_R + 3 + Math.sin(clock * 5), 1.4, GREEN, 0.8);
}
function stump(g: Gfx, x: number, y: number, r = 11) {
  shade(g, x, y + 7, r + 4, 0.45);
  for (const o of [-1, 0, 1]) g.poly([x + o * 7 - 3, y + 2, x + o * 7 + 3, y + 2, x + o * 9 + 4, y + 9, x + o * 9 - 4, y + 9], edge(WOOD));
  g.rect(R(x - r), R(y - 2), r * 2 + 1, 8, edge(WOOD)); g.rect(R(x - r + 1), R(y - 2), r * 2 - 1, 7, WOOD); g.rect(R(x - r + 2), R(y - 1), 3, 6, WOODL);
  g.ellipse(x, y - 2, r + 1, 6.4, edge(0xf0cc90)); g.ellipse(x, y - 2.4, r, 5.4, 0xf0cc90); g.ellipse(x, y - 2.4, r * 0.62, 3.2, 0xd0a066); g.ellipse(x, y - 2.4, r * 0.4, 2, 0xf0cc90);
}
/** one bare foot */
function print(g: Gfx, x: number, y: number, a: number, s: number, k: number, c = 0xfff0c0) {
  const X = new Xf(g, x, y, a);
  X.q(-3.4, -2, 5.6, 4, 0x12302a, k); X.q(-2.6, -1.6, 4.4, 3.2, c, k); for (const o of [-1.6, 0, 1.6]) X.q(2.6 + (1 - Math.abs(o * s) * 0.3), o - 0.6, 1.6, 1.4, c, k);
}
const chevron = (g: Gfx, x: number, y: number, a: number, s: number, c: number, k = 1) => { const X = new Xf(g, x, y, a); X.poly2([-s, -s, 0, -s, s, 0, 0, 0], c, k); X.poly2([0, 0, s, 0, 0, s, -s, s], c, k); };
function die(g: Gfx, x: number, y: number, n: number, a: number, s: number, c: number) {
  const X = new Xf(g, x, y, a);
  X.q(-s - 1, -s - 1, s * 2 + 2, s * 2 + 3, edge(mix(c, 0x20204a, 0.2))); X.q(-s, -s, s * 2, s * 2, c); X.q(-s, -s, s * 2, 2, 0xffffff);
  const o = s * 0.55, P = [[0, 0], [-o, -o], [o, o], [o, -o], [-o, o], [-o, 0], [o, 0]], on = n % 2 ? [0] : [];
  if (n > 1) on.push(1, 2); if (n > 3) on.push(3, 4); if (n > 5) on.push(5, 6);
  for (const i of on) X.q(P[i][0] - 1.6, P[i][1] - 1.6, 3.2, 3.2, n === 1 ? 0xe04050 : 0x3a2a50);
}
function sack(g: Gfx, x: number, y: number, clock: number) {
  const X = new Xf(g, x, y + Math.sin(clock * 4 + x) * 0.8, 0);
  X.poly2([-4, -3, 4, -3, 8, 3, 6, 8, -6, 8, -8, 3], edge(0xe0b070)); X.poly2([-3.4, -2, 3.4, -2, 6.8, 3, 5.2, 7, -5.2, 7, -6.8, 3], 0xe0b070); X.poly2([-3.4, -2, 0, -2, -2, 7, -5.2, 7, -6.8, 3], 0xf8d49c);
  X.q(-4.4, -4, 8.8, 2.4, 0xc8484a); X.poly2([-4, -8, 4, -8, 2.4, -4, -2.4, -4], edge(0xe0b070)); X.poly2([-3, -7.2, 3, -7.2, 2, -4, -2, -4], 0xf0c488); X.q(-2, 0.6, 4, 4.4, GOLD); X.q(-1, 1.6, 2, 2.4, 0xfff4b8);
}
function boar(g: Gfx, x: number, y: number, a: number, t: number, k = 1) {
  // broad enough to be ridden: the same beast as on the open country, twice the size
  const s = Math.cos(a) >= 0 ? 1 : -1, b = Math.abs(Math.sin(t * 13)) * 3, X = new Xf(g, x, y - b + 5, (s < 0 ? Math.PI : 0) + s * (Math.sin(t * 13) * 0.07 + Math.sin(a) * 0.3), s), c = 0xb06a44;
  shade(g, x, y + 20, 24);
  for (const [u, o] of [[-13, 0], [-7, 2.4], [9, 3.4], [15, 1]] as const) { const q = Math.sin(t * 13 + o) * 7; X.q(u + q - 3.6, 8, 7.2, 11 - Math.max(0, Math.cos(t * 13 + o)) * 5, edge(0x7a4630)); X.q(u + q - 2.6, 8, 5.2, 10 - Math.max(0, Math.cos(t * 13 + o)) * 5, 0x7a4630); }
  for (let i = 0; i < 7; i++) { const u = -20 + i * 5; X.tri(u - 4, -9, u + 4, -9, u - 5, -18 + Math.sin(t * 13 + i) * 1.4, edge(0x5a3428)); X.tri(u - 2.8, -8.6, u + 2.8, -8.6, u - 4.2, -15.6 + Math.sin(t * 13 + i) * 1.4, 0x5a3428); }
  X.q(-23, -11, 41, 23, edge(c)); X.q(-22, -10, 39, 21, c); X.q(-22, -10, 39, 4, 0xd08c5c); X.q(-22, 6, 39, 5, 0x8a4c34);
  X.q(13, -8, 17, 18, edge(0xc07a50)); X.q(14, -7, 15, 16, 0xc07a50); X.q(14, -7, 15, 3, 0xe09a68); X.q(27, -1, 7, 9, edge(0xf0a898)); X.q(27, 0, 6, 7, 0xf0a898); X.tri(14, -7, 21, -7, 15, -16, edge(0x8a4c34)); X.tri(15, -7, 20, -7, 15.6, -13.6, 0x8a4c34);
  X.tri(20, 7, 28, 7, 32, -7, edge(0xfff0d0)); X.tri(21.6, 6, 26.6, 6, 30.6, -4.6, 0xfff0d0);
  X.q(-9, -12, 15, 6, edge(0xc83a4a)); X.q(-8, -11, 13, 4, 0xe05060); X.q(-8, -7, 13, 1.6, GOLD); X.line2(5, -8, 24, -3, 0xf0d0a0);
  if (k > 0) for (let i = 0; i < 3; i++) { const o = (i - 1) * 9, d = 28 + i * 5; g.line(x - Math.cos(a) * d - Math.sin(a) * o, y + 5 - Math.sin(a) * d + Math.cos(a) * o, x - Math.cos(a) * (d + 16) - Math.sin(a) * o, y + 5 - Math.sin(a) * (d + 16) + Math.cos(a) * o, 0xffffff, 0.45); }
}
function post(g: Gfx, x: number, y: number, c: number) {
  g.rect(R(x) - 3, R(y) - 24, 6, 26, edge(WOODL)); g.rect(R(x) - 2, R(y) - 23, 4, 24, WOODL); g.rect(R(x) - 2, R(y) - 23, 1, 24, 0xf0c488); for (const o of [-18, -10, -2]) g.rect(R(x) - 2, R(y) + o, 4, 3, c); g.disc(x, y - 25, 4, edge(c)); g.disc(x, y - 25, 3, c); g.px(R(x) - 1, R(y) - 26, 0xffffff);
}

/** a number painted on a board: five by seven, each dot a pixel and a half, set on its own shade */
const NUM = ['', '..1.. .11.. ..1.. ..1.. ..1.. ..1.. .111.', '.111. 1...1 ....1 ...1. ..1.. .1... 11111', '.111. 1...1 ....1 ..11. ....1 1...1 .111.', '...1. ..11. .1.1. 1..1. 11111 ...1. ...1.', '11111 1.... 1111. ....1 ....1 1...1 .111.', '.111. 1.... 1.... 1111. 1...1 1...1 .111.', '11111 ....1 ...1. ..1.. ..1.. .1... .1...', '.111. 1...1 1...1 .111. 1...1 1...1 .111.'].map((q) => q.split(' '));
function number(g: Gfx, x: number, y: number, n: number, c: number) {
  for (const o of [1, 0]) NUM[Math.min(8, n)].forEach((row, v) => { for (let u = 0; u < 5; u++) if (row[u] === '1') { g.rect(x + u * 1.6 + o * 0.9, y + v * 1.7 + o, 2, 2, o ? mix(c, 0xe8c890, 0.62) : c); } });
}
export function drawGrove(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  if (z.k !== SPORE && z.k !== HEX && (t > z.d || !m)) return;
  const left = (y: number, f: number, w = 60) => bar(g, z.x, y, w, f, f < 0.25 && blink ? 0xffffff : f < 0.25 ? RED : GREEN);
  switch (z.k) {
    case PAIRS: {
      if (top) { if (t > 0) left(z.y + 80, 1 - t / z.d); return; }
      const o = eased(z, clock, z.n * 2, (i) => (z.t < 0.12 + i * 0.05 ? 0 : t < -0.35 + i * 0.03 || m![0] === i + 1 || m![2] === i + 1 || m![3] === i + 1 || m![1] & (1 << runeOf(z, i)) ? 1 : 0), 5);
      for (let i = 0; i < z.n * 2; i++) {
        const [x, y] = runeAt(z, i), pop = ease.outBack(clamp((z.t - i * 0.04) / 0.2, 0, 1)), found = m![1] & (1 << runeOf(z, i)), wrong = m![2] === i + 1 || m![3] === i + 1;
        if (pop <= 0.05) continue;
        if (t > 0 && !found && !wrong && m![0] !== i + 1) g.ring(x, y + 2, RUNE_R + 4 + Math.sin(clock * 4 + i) * 1.2, 1.2, m![0] ? GREEN : 0xe4dcff, 0.55);
        if (m![0] === i + 1) { g.ring(x, y, RUNE_R + 4, 2, 0xffffff, 0.9); g.glow(x, y, 30, SIGN[runeOf(z, i)], 0.4); }
        runeStone(g, x, y + (1 - pop) * 8, o[i], runeOf(z, i), found ? 2 : wrong ? 3 : 0, clock);
      }
      return;
    }
    case STUMPS: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), stop = stopAt(z, r), u = t - r * z.v, go = t < stop, end = stop + RACE[z.a], D = dancers(z, r, Math.max(t, 0)), rise = clamp(t < 0 ? k * 1.4 : u / 0.25, 0, 1), sink = clamp((t - end) / 0.12, 0, 1);
      if (!top) {
        for (let i = 0; i < seatsIn(z); i++) {
          const [x, y] = seatAt(z, r, i), taken = !go && t >= 0 && D.some((q) => q.seat === i && t >= q.there), mine = m![1] === r + 1 && m![2] === i;
          if (!go && t < end) { const c = taken && !mine ? 0x8a94a8 : GREEN; g.ellipse(x, y + 2, SEAT + 5, SEAT + 1, c, taken ? 0.12 : 0.22, true); g.ring(x, y + 2, SEAT + 5 + (taken ? 0 : Math.sin(clock * 16) * 1.4), 1.6, c, taken ? 0.4 : 1, 0.82); }
          if (rise > 0.1) stump(g, x, y + (1 - rise) * 6 + sink * 2, 11 * rise);
        }
        // the beat, seen
        if (go) { const b = (Math.max(0, u) % 0.24) / 0.24; g.ring(z.x, z.y, 26 + b * 30, 2, 0xffd890, 0.55 * (1 - b), 0.86); }
        return;
      }
      D.forEach((q, i) => { const sits = !go && t >= q.there; imp(g, q.x, q.y - (sits ? 3 : 0), clock, i, t >= 0 && !sits && (go || q.run), q.a, sits); });
      if (!go && t < end) left(z.y + 78, (end - t) / RACE[z.a]);
      else if (t >= 0) for (let i = 0; i < 3; i++) { const f = (clock * 0.9 + i / 3) % 1, x = R(z.x - 34 + i * 34 + Math.sin(clock * 4 + i) * 4), y = R(z.y - 40 - f * 16); g.rect(x, y, 3, 3, 0xffe890, 1 - f); g.rect(x + 2, y - 7, 1, 8, 0xffe890, 1 - f); g.rect(x + 2, y - 7, 4, 2, 0xffe890, 1 - f); }
      return;
    }
    case PRINTS: {
      const T = tracksOf(z);
      if (!T) return;
      if (!top) {
        for (const q of T.prints) print(g, q.x, q.y, q.a, q.s, clamp((1.3 - (t - q.t)) / 0.9, 0, 1));
        for (const o of T.who) if (o.s === 1) { const f = clamp(o.t / STAB, 0, 1); g.ellipse(o.x, o.y, 26, 22, 0xff3040, 0.14 + f * 0.22, true); g.ring(o.x, o.y, 26, 1.6, f > 0.6 && blink ? 0xffffff : 0xff5464, 0.95, 0.86); g.ring(o.x, o.y, 26 * f, 1, 0xffffff, 0.7, 0.86); }
        return;
      }
      for (const o of T.who) {
        if (o.s === 2) continue;
        // the air bends a little where somebody stands; a blade shows when it is about to be used
        const a = 0.1 + 0.05 * Math.sin(clock * 7 + o.a), X = new Xf(g, o.x, o.y - 2, 0);
        X.q(-6, -7, 12, 14, 0xffffff, a); X.q(-6, -7, 12, 1.4, 0xffffff, a * 2);
        if (o.s === 1) { const b = Math.atan2(py - o.y, px - o.x), f = clamp(o.t / STAB, 0, 1), B = new Xf(g, o.x + Math.cos(b) * (4 - f * 8), o.y - 2 + Math.sin(b) * (4 - f * 8), b); B.q(-3, -1.4, 5, 3, 0x7a4a30); B.q(2, -3, 2, 6, GOLD); B.tri(4, -2.6, 16, 0, 4, 2.6, 0xffffff); g.glow(o.x, o.y, 16, 0xffffff, 0.3 + f * 0.4); }
        else { const w = Math.sin(clock * 9 + o.walk) * 4; g.rect(R(o.x + w), R(o.y - 10), 1, 3, 0xffffff, 0.5); g.rect(R(o.x + w) - 1, R(o.y - 9), 3, 1, 0xffffff, 0.5); }
      }
      return;
    }
    case LADDER: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t < 0 ? 0 : t - r * z.v, end = z.v - 0.05, runs = clamp((u - end + RUNS) / RUNS, 0, 1), grow = t < 0 ? 0 : ease.outCubic(clamp(u / 0.35, 0, 1)), L = rungs(z, r), home = kindLane(z, r), good = goodCell(z, r), h = (z.a * LANE) / 2, after = u >= end;
      if (top) {
        // the sparks run every lane at once; only the last moment tells
        if (t >= 0 && runs > 0) for (let s = 0; s < z.a; s++) {
          const X = z.x + LEFT + (RIGHT - LEFT) * ease.inOutCubic(runs); let q = s, y = laneY(z, s);
          for (let j = 0; j < L.length; j++) { const x = rungX(z, j), n = L[j] === q ? q + 1 : L[j] === q - 1 ? q - 1 : q; if (X >= x + 3) { q = n; y = laneY(z, q); } else if (X > x - 3) { y = laneY(z, q) + (laneY(z, n) - laneY(z, q)) * ((X - x + 3) / 6); break; } else break; }
          const c = s === home ? GREEN : 0xff8a3a; g.glow(X, y, 16, c, 0.9); g.disc(X, y, 3.4, c); g.disc(X, y, 1.6, 0xffffff);
        }
        if (t >= 0) left(z.y + h + 12, 1 - u / end);
        return;
      }
      g.rect(R(z.x + LEFT - 22), R(z.y - h - 5), RIGHT - LEFT + 108 - 22 - 1, R(h * 2 + 10), 0x0e3a34, 0.62 * k);
      for (let i = 0; i < z.a; i++) {
        const y = laneY(z, i), X = z.x + CELL_X, W = (RIGHT - LEFT) * k;
        // the lane: two strands wound about each other
        g.rect(R(z.x + LEFT), y - 2, R(W), 5, edge(0x4a9a52)); g.rect(R(z.x + LEFT), y - 1, R(W), 3, 0x5cb85a);
        for (let q = 0; q < W; q += 6) { g.rect(R(z.x + LEFT + q), y - 1 + ((q / 6) & 1), 3, 1, 0xa4e87a); if (q % 24 === 12) { g.tri(z.x + LEFT + q, y - 2, z.x + LEFT + q + 5, y - 2, z.x + LEFT + q + 4, y - 6, 0x78cc62); } }
        // where it ends
        const on = Math.abs(px - X) < CELL_W + 1 && Math.abs(py - y) < LANE / 2, c = after ? (i === good ? GREEN : RED) : on ? 0xffffff : 0xd8c8a0;
        g.rect(R(X - CELL_W), y - LANE / 2 + 1, CELL_W * 2, LANE - 2, after ? (i === good ? 0x2a9a60 : 0xb03038) : 0x6a4c34, k); g.rect(R(X - CELL_W) + 1, y - LANE / 2 + 2, CELL_W * 2 - 2, LANE - 4, after ? (i === good ? 0x48d088 : 0xe05048) : on ? 0xb08a5c : 0x8a6644, k);
        for (const v of [-1, 1]) g.rect(R(X - CELL_W), y + v * (LANE / 2 - 2) - (v > 0 ? 0 : 1), CELL_W * 2, 2, c, k);
        for (const v of [0, 1]) g.rect(R(X - CELL_W) + v * (CELL_W * 2 - 2), y - LANE / 2 + 1, 2, LANE - 2, c, k);
        // where it begins: one flower, the rest are thorns
        const F = new Xf(g, z.x + LEFT - 9, y, Math.sin(clock * 3 + i) * 0.12), s = t < 0 ? 0 : ease.outBack(clamp(u / 0.3, 0, 1));
        if (s <= 0.05) continue;
        if (i === home) { g.glow(z.x + LEFT - 9, y, 22, GREEN, 0.5 + 0.2 * Math.sin(clock * 8)); for (let j = 0; j < 5; j++) { const a = (j * TAU) / 5 - 0.3; F.disc(Math.cos(a) * 6 * s, Math.sin(a) * 6 * s, 4.6 * s, edge(0xff8ac0)); } for (let j = 0; j < 5; j++) { const a = (j * TAU) / 5 - 0.3; F.disc(Math.cos(a) * 6 * s, Math.sin(a) * 6 * s, 3.6 * s, 0xffa8d4); } F.disc(0, 0, 3.6 * s, 0xffe060); }
        else { F.q(-6 * s, -6 * s, 12 * s, 12 * s, edge(0x5a4a70)); F.q(-5 * s, -5 * s, 10 * s, 10 * s, 0x5a4a70); F.q(-5 * s, -5 * s, 10 * s, 2, 0x8a78a8); for (const b of [0.785, -0.785]) new Xf(g, z.x + LEFT - 9, y, b).q(-5 * s, -1, 10 * s, 2, 0xff8a5a); }
      }
      if (t >= 0) L.forEach((q, j) => { const x = rungX(z, j), y0 = laneY(z, q), H = LANE * clamp(grow * 1.6 - j * 0.12, 0, 1); if (H <= 0) return; g.rect(x - 3, y0, 6, R(H), edge(0xe0a84a)); g.rect(x - 2, y0, 4, R(H), 0xf0c060); g.rect(x - 2, y0, 1, R(H), 0xfff0b0); g.rect(x - 4, y0 - 2, 8, 4, 0xf0c060); if (H >= LANE) g.rect(x - 4, y0 + LANE - 2, 8, 4, 0xf0c060); });
      return;
    }
    case MERGE: {
      if (top && t > 0) left(z.y + 98, 1 - t / z.d);
      const P: [number, number][] = [];
      for (let i = FIRST; i < m!.length; i += 5) if (m![i + 4]) P.push([m![i], m![i + 1]]);
      if (!top) {
        g.ring(z.x, z.y, 112, 1.2, 0xc48aff, 0.45 * k, 0.86);
        // whoever they long for
        for (const [x, y] of P) {
          let D = 1e9, b: [number, number] | null = null;
          for (const q of P) { const d = Math.hypot(q[0] - x, q[1] - y); if (d > 0 && d < D) { D = d; b = q; } }
          if (b) { const hot = D < 46, n = Math.floor(D / 7); for (let j = 1; j < n; j++) { const f = ((j + (clock * 2) % 1) / n) * 0.5; g.rect(R(x + (b[0] - x) * f) - 1, R(y + (b[1] - y) * f) - 1, 2, 2, hot ? (blink ? 0xffffff : 0xff5464) : 0xe0c0ff, hot ? 1 : 0.6); } if (hot) g.ring(x, y, MEET + 2, 1.4, blink ? 0xffffff : 0xff5464, 0.9); }
          shade(g, x, y + 10, 10);
        }
        return;
      }
      P.forEach(([x, y], i) => {
        const s = ease.outBack(k), w = Math.sin(clock * 7 + i * 2) * 1, X = new Xf(g, x, y, 0), near = Math.hypot(x - px, y - py) < SHOVE_R;
        g.glow(x, y, 24, 0xb060ff, 0.5);
        const O = (r: number) => [-r, -r * 0.4 + w * 0.3, -r * 0.4, -r - w * 0.4, r * 0.4, -r - w * 0.4, r, -r * 0.4 + w * 0.3, r, r * 0.4, r * 0.4, r + w * 0.4, -r * 0.4, r + w * 0.4, -r, r * 0.4];
        X.poly2(O(11.4 * s), edge(0x9a4ae0)); X.poly2(O(10 * s), 0x9a4ae0); X.poly2(O(7 * s), 0x6a2ab0); g.arc(x, y, 5.4 * s, 2, clock * 4 + i, clock * 4 + i + 3.6, 0xe4b8ff); X.q(-6.4 * s, -7.4 * s, 4 * s, 2 * s, 0xf4e0ff);
        if (near && t > 0) { const a = Math.atan2(y - py, x - px); for (const o of [0, 1]) chevron(g, x + Math.cos(a) * (17 + o * 7 + ((clock * 14) % 5)), y + Math.sin(a) * (17 + o * 7 + ((clock * 14) % 5)), a, 3, GREEN, 0.9 - o * 0.3); }
      });
      return;
    }
    case MINES: {
      const C = mineCols(z), Rr = mineRows(z), N = C * Rr, A = OPEN + N, B = A + N, x0 = R(z.x - (C * MC) / 2), y0 = R(z.y - (Rr * MC) / 2), W = C * MC, H = Rr * MC;
      if (top) {
        for (let i = 0; i < N; i++) if (m![B + i]) { const [x, y] = mineAt(z, i); sack(g, x, y - 2 - (1 - k) * 10, clock); }
        if (m![1]) { const [x, y] = mineAt(z, m![1] - 1), f = clamp((t - m![2]) / FUSE, 0, 1); g.ring(x, y, BLAST_R, 1.6, blink ? 0xffffff : 0xff5464); g.ring(x, y, BLAST_R * (1 - f) + 2, 1, 0xffffff, 0.8); }
        if (t > 0) left(z.y + H / 2 + 8, 1 - t / z.d, 90);
        return;
      }
      g.rect(x0 - 4, y0 - 4, W + 8, H + 8, edge(WOODL), k); g.rect(x0 - 3, y0 - 3, W + 6, H + 6, WOODL, k); g.rect(x0 - 3, y0 - 3, W + 6, 1, 0xf0c488, k); g.rect(x0 - 1, y0 - 1, W + 2, H + 2, 0x4a3226, k);
      for (let i = 0; i < N; i++) {
        const [x, y] = mineAt(z, i), X = R(x - MC / 2), Y = R(y - MC / 2), o = m![OPEN + i], odd = ((i % C) + Math.floor(i / C)) & 1;
        if ((i % C) + Math.floor(i / C) > k * (C + Rr) * 1.2) continue;
        if (o === 2) { g.rect(X, Y, MC, MC, 0x3a2824); g.disc(x, y, 8, 0x1c1418); g.ring(x, y, 9, 1.4, 0xff8a3a, 0.6 + 0.2 * Math.sin(clock * 9)); continue; }
        if (o) {
          g.rect(X, Y, MC, MC, odd ? 0xd4b080 : 0xc8a272); g.rect(X, Y, MC, 1, 0xa07c54); g.rect(X, Y, 1, MC, 0xa07c54);
          const n = powder(z, m!, i);
          if (n) number(g, X + 8, Y + 6, n, [0, 0x2468d0, 0x1c8a4c, 0xd02c3c, 0x7a30b8, 0xb05a10][Math.min(5, n)]);
          continue;
        }
        const live = m![1] === i + 1, c = live ? (blink ? 0xffffff : 0xff5a4a) : odd ? 0x5a8c4a : 0x4c7c44;
        g.rect(X, Y, MC, MC, edge(mix(c, 0x20402a, 0.3))); g.rect(X, Y, MC - 1, MC - 2, c); g.rect(X, Y, MC - 1, 2, mix(c, 0xffffff, 0.3)); g.rect(X, Y, 1, MC - 2, mix(c, 0xffffff, 0.2));
        g.rect(X + 5, Y + 8, 1, 3, mix(c, 0xffffff, 0.28)); g.rect(X + 7, Y + 7, 1, 4, mix(c, 0xffffff, 0.28)); g.rect(X + 15, Y + 15, 1, 3, mix(c, 0x0c2a1c, 0.3));
        if (m![A + i] === 2) { g.rect(X + 10, Y + 4, 2, 15, 0xf4e8d0); g.tri(X + 12, Y + 4, X + 20, Y + 8, X + 12, Y + 12, edge(0xff4a5a)); g.tri(X + 12, Y + 5, X + 18, Y + 8, X + 12, Y + 11, 0xff4a5a); g.rect(X + 7, Y + 18, 8, 2, 0x3a2824); }
      }
      return;
    }
    case BOARD: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t < 0 ? 0 : t - r * z.v, end = z.v - 0.06, n = rollOf(z, r), way = wayOf(z, r), done = u >= end, TINT = [0xff9a6a, 0xffd860, 0x7ad87a, 0x6ac0ff, 0xc89aff];
      if (top) {
        const [x, y] = boardAt(z, m![0]), H = R(y - 24 + Math.sin(clock * 5) * 1);
        // the flag stands where one counts from
        g.rect(R(x) - 1, H, 3, R(y) - H, edge(0xf4e8d0)); g.rect(R(x), H, 1, R(y) - H, 0xffffff); g.tri(x + 1, H, x + 14, H + 5, x + 1, H + 10, edge(GREEN)); g.tri(x + 1, H + 1, x + 11.6, H + 5, x + 1, H + 9, GREEN);
        if (t >= 0) {
          const roll = u < TUMBLE, f = clamp(u / TUMBLE, 0, 1), X = z.x, Y = z.y + 34 - Math.sin(f * Math.PI) * 22;
          die(g, X, Y, roll ? 1 + (Math.floor(clock * 26) % 6) : n, roll ? clock * 17 : 0, 11, way > 0 ? 0xf4f0ff : 0xffd0d8);
          if (!roll && !done) left(z.y + 52, 1 - (u - TUMBLE) / (end - TUMBLE), 40);
        }
        return;
      }
      for (let i = 0; i < TILES; i++) {
        const [x, y] = boardAt(z, i), s = ease.outBack(clamp(k * 1.7 - i * 0.07, 0, 1)), on = Math.hypot(x - px, y - py) < TILE + 1, hit = done && i === m![0], c = done ? (hit ? 0x4ad890 : 0xc03a48) : TINT[i % 5], w = TILE * s;
        if (s <= 0.05) continue;
        g.poly([x - w, y - w * 0.5 + 3, x - w * 0.5, y - w + 3, x + w * 0.5, y - w + 3, x + w, y - w * 0.5 + 3, x + w, y + w * 0.5 + 3, x + w * 0.5, y + w + 3, x - w * 0.5, y + w + 3, x - w, y + w * 0.5 + 3], edge(mix(c, 0x20204a, 0.4)));
        const O = (q: number) => [x - q, y - q * 0.5, x - q * 0.5, y - q, x + q * 0.5, y - q, x + q, y - q * 0.5, x + q, y + q * 0.5, x + q * 0.5, y + q, x - q * 0.5, y + q, x - q, y + q * 0.5];
        g.poly(O(w), on ? 0xffffff : edge(c)); g.poly(O(w - 1.8), c); g.poly(O(w * 0.6), mix(c, 0xffffff, on ? 0.6 : 0.32));
      }
      // which way to count
      if (t >= 0 && !done) for (let i = 0; i < TILES; i++) { const f = (clock * 1.3) % 1, a = ((i + 0.5 + way * (f - 0.5) * 0.4) * TAU) / TILES - TAU / 4, x = z.x + Math.cos(a) * 72, y = z.y + Math.sin(a) * 62; chevron(g, x, y, a + (way * Math.PI) / 2, 4, way > 0 ? 0xffffff : 0xff8a9a, 0.9); }
      return;
    }
    case TICTAC: {
      const h = TC * 1.5, all = m![0] | m![1], hint = !z.a && !m![2] && t > 0, r = Math.floor(t / z.v), u = t - r * z.v;
      if (top) { if (t > 0 && !m![2]) left(z.y + h + 9, 1 - u / z.v, 80); return; }
      const X0 = R(z.x - h), Y0 = R(z.y - h), here = t > 0 && !m![2] ? cellIn(z, px, py) : -1, win = hint ? wants(m![1], m![0]) : -1, risk = hint ? wants(m![0], m![1]) : -1;
      g.rect(X0 - 5, Y0 - 5, TC * 3 + 10, TC * 3 + 10, edge(WOODL), k); g.rect(X0 - 4, Y0 - 4, TC * 3 + 8, TC * 3 + 8, WOODL, k); g.rect(X0 - 4, Y0 - 4, TC * 3 + 8, 1, 0xf0c488, k); g.rect(X0 - 1, Y0 - 1, TC * 3 + 2, TC * 3 + 2, 0x5a3c2c, k);
      for (let i = 0; i < 9; i++) {
        const [x, y] = cellAt(z, i), X = R(x - TC / 2) + 1, Y = R(y - TC / 2) + 1, w = TC - 2, his = m![0] & (1 << i), mine = m![1] & (1 << i), row = m![3] & (1 << i), s = clamp(k * 1.6 - i * 0.07, 0, 1);
        if (s <= 0) continue;
        const c = row ? (m![2] === 1 ? 0x3cc880 : 0xe04a50) : his ? 0xa04a48 : mine ? 0x3a8a68 : i === here ? 0xc8a878 : 0x9a7450;
        g.rect(X, Y, w, w, edge(c), s); g.rect(X, Y, w - 1, w - 2, c, s); g.rect(X, Y, w - 1, 1, mix(c, 0xffffff, 0.35), s); g.rect(X + 4, Y + 9, w - 14, 1, mix(c, 0x20102a, 0.16), s); g.rect(X + 11, Y + 22, w - 17, 1, mix(c, 0x20102a, 0.16), s);
        if (i === risk && i !== win) g.rect(X + 2, Y + 2, w - 5, w - 6, blink ? 0xff7a7a : 0xd04a50, 0.5);
        if (i === win) g.rect(X + 2, Y + 2, w - 5, w - 6, GREEN, 0.3 + 0.2 * Math.sin(clock * 10));
        if (his) for (const a of [0.785, -0.785]) { const B = new Xf(g, x, y, a); B.q(-13, -3.4, 26, 6.8, edge(0xffb0a0)); B.q(-12, -2.4, 24, 4.8, 0xffb0a0); B.q(-12, -2.4, 24, 1.4, 0xffffff); }
        if (mine) { g.ring(x, y, 11, 5.4, edge(0x9affc8)); g.ring(x, y, 11, 3.4, 0x9affc8); }
        if (i === here && !(all & (1 << i))) corners(g, x, y, TC / 2 - 3, GREEN);
      }
      return;
    }
    case STACK: {
      if (t < 0) { if (top) for (let i = 0; i < 4; i++) loot(g, px, py - 130 * (1 - ease.inCubic(clamp(k * 1.5 - i * 0.16, 0, 1))) - 15 - i * 8, i, 0, clock); return; }
      const lx = m![0], ly = m![1], l = Math.hypot(lx, ly), fell = t < m![3], a = Math.atan2(ly, lx), hot = l > 0.6;
      const next = Math.floor((t + WARNS) / GUST[z.a]), T = next * GUST[z.a], gust = next > 0 && t < T && t > T - WARNS && T < z.d - 0.4;
      if (!top) {
        // a dial round the feet: which way it leans, and how far there is to go
        g.ellipse(px, py + 6, 27, 23, 0x0a201c, 0.34, true); g.ring(px, py + 6, 27, 1.6, hot && blink ? 0xffffff : hot ? RED : 0xfff0c0, 0.95, 0.86); g.ring(px, py + 6, 16, 1, GREEN, 0.5, 0.86);
        if (!fell && l > 0.08) { const X = px + lx * 26, Y = py + 6 + ly * 22; g.line(px, py + 6, X, Y, hot ? RED : GREEN); g.disc(X, Y, 4, edge(hot ? RED : GREEN)); g.disc(X, Y, 3, hot ? RED : GREEN); if (l > 0.25) for (let j = 0; j < 2; j++) { const d = 33 + j * 8 + ((clock * 18) % 6); chevron(g, px + Math.cos(a) * d, py + 6 + Math.sin(a) * d * 0.86, a, 4, hot ? 0xffffff : GREEN, 0.95 - j * 0.35); } }
        return;
      }
      if (fell) return;
      const w = Math.sin(clock * 11) * (0.3 + l);
      for (let i = 0; i < 4; i++) { const f = (i + 0.4) * (0.7 + i * 0.32); loot(g, px + lx * f * 6.4 + w * i * 0.5, py - 15 - i * 8 + ly * f * 2.4 + Math.abs(lx) * f * 1.1, i, lx * (0.24 + i * 0.1), clock); }
      if (gust) { const b = gustOf(z, next - 1), f = 1 - (T - t) / WARNS; for (let i = 0; i < 6; i++) { const o = (i - 2.5) * 9, d = -46 + ((f * 60 + i * 17) % 44), X = px + Math.cos(b) * d - Math.sin(b) * o, Y = py - 14 + Math.sin(b) * d + Math.cos(b) * o; g.line(X, Y, X + Math.cos(b) * 13, Y + Math.sin(b) * 13, 0xe8f8ff, 0.8); } chevron(g, px - Math.cos(b) * 40, py - 14 - Math.sin(b) * 34, b, 6, blink ? 0xffffff : 0x9adcff); }
      left(z.y + 60, 1 - t / z.d);
      return;
    }
    case RODEO: {
      if (t < 0) { if (!top) { const f = ease.outCubic(k), a = Math.atan2(py - z.y, px - z.x) + Math.PI / 2; boar(g, px - Math.cos(a) * 190 * (1 - f), py + 6 - Math.sin(a) * 190 * (1 - f), a, clock); } return; }
      if (!m![6]) return;
      for (let q = 1; q >= 0; q--) {
        const i = m![3] + q;
        if (i >= z.n) continue;
        const [x, y] = gateAt(z, m![7], i), a = Math.atan2(y - z.y, x - z.x), f = q ? 0 : clamp(1 - (t - m![5]) / z.v, 0, 1), ux = Math.cos(a) * 21, uy = Math.sin(a) * 18, c = q ? 0x8a94a8 : f < 0.3 && blink ? 0xffffff : GREEN;
        if (!top) { g.ellipse(x, y, 21, 18, c, q ? 0.08 : 0.2, true); g.ring(x, y, 21, 1.6, c, q ? 0.4 : 1, 0.86); if (!q) { g.ring(x, y, 21 + f * 26, 1.4, c, 0.8, 0.86); const b = Math.atan2(y - py, x - px); for (let j = 1; j < 4; j++) { const d = 24 + j * 11 + ((clock * 26) % 11); if (d < Math.hypot(x - px, y - py) - 14) chevron(g, px + Math.cos(b) * d, py + Math.sin(b) * d, b, 3.4, GREEN, 0.8); } } }
        else if (!q) { const lo = uy > 0 ? 1 : -1; post(g, x - ux * lo, y - uy * lo, 0xff6a7a); for (let j = 0; j <= 12; j++) { const w = j / 12, X = x - ux * lo + ux * lo * 2 * w, Y = y - uy * lo + uy * lo * 2 * w - 24 + Math.sin(w * Math.PI) * 5; if (j < 12) g.quad(X, Y, Math.atan2(uy * lo, ux * lo), 0, -1.6, 5, 3.2, j & 1 ? 0xffffff : GREEN); } post(g, x + ux * lo, y + uy * lo, 0xff6a7a); }
      }
      if (!top) boar(g, px, py + 6, m![2], clock);
      else bar(g, px, py + 34, 40, clamp(1 - (t - m![5]) / z.v, 0, 1), GREEN);
      return;
    }
    case HEX: {
      const u = clamp(t / 0.4, 0, 1);
      for (let i = 0; i < z.n; i++) {
        const [x, y] = hexAt(z, i);
        if (t < 0) {
          if (top) continue;
          g.ellipse(x, y, HEX_R, HEX_R * 0.86, 0xff3040, 0.12 + k * 0.22, true); g.ring(x, y, HEX_R, 1.6, k > 0.72 && blink ? 0xffffff : 0xff5464, 0.95, 0.86); g.ring(x, y, HEX_R * k, 1, 0xffffff, 0.6, 0.86);
          const a = clock * 1.6; for (const o of [0, Math.PI]) { const P = [0, 1, 2].map((j) => [x + Math.cos(a + o + (j * TAU) / 3) * HEX_R * 0.8, y + Math.sin(a + o + (j * TAU) / 3) * HEX_R * 0.69]); for (let j = 0; j < 3; j++) g.line(P[j][0], P[j][1], P[(j + 1) % 3][0], P[(j + 1) % 3][1], 0x9affb4, 0.75); }
        } else if (t < 0.4 && top) {
          // a tongue of green fire: broad at the foot, gone from below
          const H = 40 * ease.outCubic(clamp(u * 2.4, 0, 1)), W = HEX_R * (1 - u * 0.75);
          g.glow(x, y - 10, 34, 0x5aff8a, 0.9 * (1 - u));
          for (const [w, h, c] of [[1, 1, 0x2fbf6a], [0.68, 0.76, 0x7affa0], [0.36, 0.5, 0xf0fff4]] as const) { const s = Math.sin(clock * 30 + i) * 3, lift = u * 16; g.poly([x - W * w, y - lift, x - W * w * 0.7, y - H * h * 0.5 - lift, x + s, y - H * h - lift, x + W * w * 0.7, y - H * h * 0.5 - lift, x + W * w, y - lift, x, y + 5 * w - lift], c, 1 - u * 0.5); }
        }
      }
      return;
    }
    case SPORE: {
      if (top || t < 0) return;
      const a = clamp(t / 0.25, 0, 1) * clamp((z.d - t) / 0.7, 0, 1), s = 0.75 + 0.25 * ease.outCubic(clamp(t / 0.4, 0, 1));
      g.ellipse(z.x, z.y, SPORE_R * s, SPORE_R * 0.86 * s, 0xb040c0, 0.26 * a, true);
      for (let i = 0; i < 7; i++) { const b = (i * TAU) / 7 + clock * 0.25, d = SPORE_R * 0.62 * s; g.disc(z.x + Math.cos(b) * d, z.y + Math.sin(b) * d * 0.86, 9 + Math.sin(clock * 2 + i) * 1.6, 0xe08af0, 0.24 * a, true); }
      g.ring(z.x, z.y, SPORE_R * s, 1.4, 0xf4b0ff, 0.8 * a, 0.86);
      return;
    }
  }
}
/** what lies on the head, from the bottom up: a chest, coins, a goblet, a jewel */
function loot(g: Gfx, x: number, y: number, i: number, a: number, clock: number) {
  const X = new Xf(g, x, y, a);
  if (i === 0) { X.q(-12, -5, 24, 11, edge(0xb8703a)); X.q(-11, -4, 22, 9, 0xb8703a); X.q(-11, -4, 22, 2, 0xe0a064); for (const u of [-9, 6]) X.q(u, -4, 3, 9, GOLD); X.q(-2, -2, 4, 5, 0xfff0a0); }
  else if (i === 1) { for (const [u, v] of [[-7, 1], [0, 1], [7, 1], [-3.6, -2.4], [3.6, -2.4]]) { X.q(u - 4, v - 2, 8, 4, edge(GOLD)); X.q(u - 3, v - 1.4, 6, 2.6, GOLD); X.q(u - 3, v - 1.4, 6, 1, 0xfff4b0); } }
  else if (i === 2) { X.poly2([-6, -6, 6, -6, 4, 1, -4, 1], edge(0x5ac8ff)); X.poly2([-5, -5, 5, -5, 3.2, 0, -3.2, 0], 0x5ac8ff); X.q(-1.4, 0, 2.8, 3, 0x5ac8ff); X.q(-4, 2.4, 8, 2.4, edge(0x5ac8ff)); X.q(-3.4, 2.4, 6.8, 1.6, 0xb4ecff); X.q(-4.4, -4.6, 2, 3.4, 0xffffff); }
  else { X.poly2([-6, -2, 0, -7, 6, -2, 0, 6], edge(0xff5a8a)); X.poly2([-4.6, -2, 0, -5.6, 4.6, -2, 0, 4.4], 0xff5a8a); X.poly2([-4.6, -2, 0, -5.6, 0, -2], 0xffc0d8); if (Math.sin(clock * 5) > 0.7) { g.rect(R(x) - 6, R(y) - 6, 5, 1, 0xffffff); g.rect(R(x) - 4, R(y) - 8, 1, 5, 0xffffff); } }
}
