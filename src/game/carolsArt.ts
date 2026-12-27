// How the Christmas games of carols.ts look: flat tiles and ribbons, red where it hurts, green where to stand.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import {
  ALARM, ARC, BAND_W, BLINK, BOB, CANDLE, COLS, CRATE, DIAL, DRIFT, FLIP, FOLD, FROM, FUSE, GOLD, GREEN, GX, GY, HEAP, HOT, HOUR, ICE, MEET, ODD, PAD, PENDULUM, POISE, PUSH, RED, ROWS, SHEATH, SNOW,
  STEP, TAPE, TOLLS, TOLL_AT, UNTIE, WARM, along, blinkAt, bobAt, candleAt, clockAt, coneOf, cord, handsAt, heapAt, hourAngle, hourOf, isLit, leash, oddOne, padOf, rank, ringAt, rounds, sheets, sparkAt, spot,
  stringAt, untieWay, warmth, type Sheet,
} from './carols';
import { digit } from './digits';
import { rnd } from './floor/common';
import type { Zone } from './zones';

const INK = 0x120a14, Q = Math.PI / 2, LAMPS = [0xff4a4a, 0xffd04a, 0x5ae07a, 0x5ab8ff, 0xff8ad8];
const R = Math.round;

/** a small present: paper, ribbon, bow */
function gift(g: Gfx, x: number, y: number, r: number, c: number, rib: number, rot = 0, a = 1) {
  g.quad(x, y, rot, -r - 1, -r - 1, r * 2 + 2, r * 2 + 2, INK, a);
  g.quad(x, y, rot, -r, -r, r * 2, r * 2, c, a);
  g.quad(x, y, rot, r - 2, -r, 2, r * 2, mix(c, 0x000000, 0.35), a);
  g.quad(x, y, rot, -r, r - 2, r * 2, 2, mix(c, 0x000000, 0.35), a);
  g.quad(x, y, rot, -r, -r, r * 2, 1, mix(c, 0xffffff, 0.5), a);
  g.quad(x, y, rot, -1.5, -r, 3, r * 2, rib, a);
  g.quad(x, y, rot, -r, -1.5, r * 2, 3, rib, a);
  for (const s of [-1, 1]) g.quad(x, y, rot + s * 0.5, s < 0 ? -5 : 0, -r - 4, 5, 4, rib, a);
}
/** a number of one or two figures */
function number(g: Gfx, x: number, y: number, n: number, L: number, th: number, c: number, a = 1) {
  if (n < 10) return digit(g, x, y, n, L, th, c, a);
  digit(g, x - L * 0.75, y, Math.floor(n / 10), L, th, c, a);
  digit(g, x + L * 0.75, y, n % 10, L, th, c, a);
}
/** a hand of a clock: a flat blade from the middle */
function hand(g: Gfx, x: number, y: number, a: number, L: number, w: number, c: number, k = 1) {
  const u = Math.cos(a), v = Math.sin(a), P = (s: number, o: number) => [x + u * s - v * o, y + v * s + u * o];
  g.poly([...P(-10, -w - 1), ...P(L * 0.72, -w - 1.5), ...P(L + 3, 0), ...P(L * 0.72, w + 1.5), ...P(-10, w + 1)], INK, k);
  g.poly([...P(-9, -w), ...P(L * 0.72, -w), ...P(L, 0), ...P(L * 0.72, w), ...P(-9, w)], c, k);
  g.poly([...P(-9, -w), ...P(L * 0.72, -w), ...P(L, 0), ...P(-9, 0)], mix(c, 0xffffff, 0.45), k);
}
/** a flat wedge */
function wedge(g: Gfx, x: number, y: number, r0: number, r1: number, a0: number, a1: number, c: number, k: number) {
  const n = Math.max(2, Math.ceil(((a1 - a0) * r1) / 14)), pts: number[] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(x + Math.cos(a) * r1, y + Math.sin(a) * r1); }
  for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; pts.push(x + Math.cos(a) * r0, y + Math.sin(a) * r0); }
  for (let i = 0; i < n; i++) {
    const p = [i, i + 1, 2 * n - i, 2 * n + 1 - i].flatMap((q) => [pts[q * 2], pts[q * 2 + 1]]);
    g.poly(p, c, k, true);
  }
}
/** a bar that runs out over something's head */
function bar(g: Gfx, x: number, y: number, w: number, f: number, c: number) {
  g.rect(R(x - w / 2) - 1, R(y) - 1, w + 2, 5, INK);
  g.rect(R(x - w / 2), R(y), R(w * clamp(f, 0, 1)), 3, c);
}
/** a small dial that empties */
function dial(g: Gfx, x: number, y: number, r: number, f: number, c: number) {
  g.disc(x, y, r + 2, INK);
  g.disc(x, y, r + 1, c);
  g.disc(x, y, r - 1, 0xfff6e0);
  if (f > 0.02) wedge(g, x, y, 0, r - 2, -Q, -Q + TAU * f, c, 0.85);
  const a = -Q + TAU * f;
  g.line(x, y, x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1), INK);
}
/** the ornaments of the game of the odd one, seven squares each way */
const SHAPES = ['..###../.#####./#######/#######/#######/.#####./..###..', '...#.../...#.../.#####./#######/.#####./..#.#../.#...#.', '...#.../..###../..###../.#####./.#####./#######/...#...', '...#.../..###../.#####./#######/.#####./..###../...#...', '.##.##./#######/#######/.#####./..###../...#.../.......'];
function trinket(g: Gfx, x: number, y: number, i: number, s: number, c: number, a = 1) {
  const X = R(x - 3.5 * s), Y = R(y - 3.5 * s), rows = SHAPES[i].split('/');
  for (const pass of [0, 1]) rows.forEach((row, v) => {
    for (let u = 0; u < 7; u++) if (row[u] === '#') pass ? g.rect(X + u * s, Y + v * s, s, s, v < 2 ? mix(c, 0xffffff, 0.45) : v > 4 ? mix(c, 0x000000, 0.25) : c, a) : g.rect(X + u * s - 1, Y + v * s - 1, s + 2, s + 2, INK, a);
  });
}

export function drawCarol(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  switch (z.k) {
    case UNTIE: {
      if (!m || t > z.d) return;
      const [cx, cy, , left] = m, Rm = leash(z), dir = untieWay(z, left);
      if (!top) {
        g.disc(cx, cy, Rm, 0x2a0a18, 0.34 * k, true);
        g.ring(cx, cy, Rm, 1.5, z.c, 0.85 * k);
        // arrows running the way to go
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6 + clock * 1.6 * dir, r = 26, u = Math.cos(a), v = Math.sin(a), tx = -v * dir, ty = u * dir, x = cx + u * r, y = cy + v * r;
          g.poly([x + tx * 6, y + ty * 6, x - tx * 3 + u * 5, y - ty * 3 + v * 5, x - tx * 3 - u * 5, y - ty * 3 - v * 5], GREEN, 0.85 * k);
        }
        return;
      }
      // the turns that are still on it, from the knot out to the cube
      const a0 = Math.atan2(py - cy, px - cx), d = Math.max(8, Math.hypot(px - cx, py - cy)), way = z.a >= 0 ? 1 : -1, n = Math.max(3, Math.ceil(left * 3.4));
      let ox = px, oy = py;
      for (let i = 1; i <= n; i++) {
        const f = i / n, a = a0 + way * left * f, r = 5 + (d - 5) * (1 - f) ** 0.8, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        g.beam(ox, oy, x, y, 2.6, mix(z.c, 0x000000, 0.45), k);
        g.beam(ox, oy, x, y, 1.4, i & 1 ? z.c : GOLD, k);
        ox = x;
        oy = y;
      }
      for (const s of [-1, 1]) { g.quad(cx, cy, s * 0.5, s < 0 ? -9 : 1, -3.5, 8, 7, INK, k); g.quad(cx, cy, s * 0.5, s < 0 ? -8 : 2, -2.5, 6, 5, z.c, k); }
      g.rect(R(cx) - 3, R(cy) - 3, 6, 6, INK, k);
      g.rect(R(cx) - 2, R(cy) - 2, 4, 4, GOLD, k);
      if (t > 0) bar(g, cx, cy - Rm - 9, 40, 1 - t / z.d, t / z.d > 0.65 && blink ? 0xffffff : t / z.d > 0.65 ? RED : GOLD);
      return;
    }
    case HOT: {
      if (!top || !m) return;
      const f = clamp(t < 0 ? 1 - k : 0, 0, 1);
      const x = px;
      let y = py - 17;
      if (t < 0) { y = py - 17 - f * 110; g.ring(px, py, 14 + f * 26, 2, RED, 0.9); }
      if (m[0] === 0 || t < 0) {
        const left = clamp((m[2] - Math.max(0, t)) / z.v, 0, 1), hot = left < 0.35 && blink, s = 7 + (hot ? 1 : 0);
        g.glow(x, y, 24, RED, 0.35 + (1 - left) * 0.5);
        gift(g, x, y, s, hot ? 0xffffff : RED, GOLD, Math.sin(clock * 30) * (1 - left) * 0.18);
        g.line(x + 4, y - s - 3, x + 7, y - s - 7, 0xd8c8a0);
        g.glow(x + 7, y - s - 7, 9, GOLD, 0.9);
        if (t >= 0) bar(g, x, y - s - 15, 26, left, left < 0.35 ? RED : GOLD);
      }
      return;
    }
    case PUSH: {
      if (!m) return;
      const [ux, uy] = padOf(z), gone = m[2] >= 0;
      if (!top) {
        const X = R(ux), Y = R(uy), S = PAD + 5, hot = blink ? 0xffffff : GREEN;
        // a chimney of bricks, seen from above
        g.rectBlend(X - S - 8, Y - S - 8, S * 2 + 16, S * 2 + 16, GREEN, 0.1 * k);
        g.rect(X - S - 1, Y - S - 1, S * 2 + 2, S * 2 + 2, INK, k);
        g.rect(X - S, Y - S, S * 2, S * 2, 0x7a2c24, k);
        for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) g.rect(X - S + i * 6 + (j & 1 ? 1 : 0), Y - S + j * 6, 5, 5, (i + j) % 3 ? 0xb84a38 : 0xd0604a, k);
        g.rect(X - PAD + 1, Y - PAD + 1, PAD * 2 - 2, PAD * 2 - 2, 0x0a0508, k);
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.rect(X + a * (S + 5) - (a > 0 ? 7 : 0), Y + b * (S + 5) - 1, 8, 2, hot, k); g.rect(X + a * (S + 5) - 1, Y + b * (S + 5) - (b > 0 ? 7 : 0), 2, 8, hot, k); }
        if (!gone) {
          // the way there
          const dx = ux - m[0], dy = uy - m[1], n = Math.floor((Math.abs(dx) + Math.abs(dy)) / 9), hx = Math.abs(dx);
          for (let i = 2; i < n; i++) { const s = i * 9 - ((clock * 18) % 9), a = Math.min(s, hx), b = s - a; g.rect(R(m[0] + Math.sign(dx) * a) - 1, R(m[1] + Math.sign(dy) * b) - 1, 3, 3, GREEN, 0.75 * k); }
        }
        return;
      }
      if (gone) {
        const f = clamp((t - m[2]) / 0.25, 0, 1);
        if (f < 1) gift(g, ux, uy, CRATE * (1 - f * 0.8), z.c, GOLD);
        return;
      }
      const drop = clamp(z.t / Math.max(0.1, z.w - 0.25), 0, 1), h = (1 - drop) * (1 - drop) * 120, left = clamp(1 - t / z.d, 0, 1), hot = left < 0.35 && blink;
      if (h > 1) g.rectBlend(R(m[0]) - CRATE, R(m[1]) - CRATE, CRATE * 2, CRATE * 2, 0x000000, 0.4);
      gift(g, m[0], m[1] - h, CRATE, hot ? 0xffffff : z.c, GOLD);
      g.glow(m[0], m[1] - h, 28, RED, 0.2 + (1 - left) * 0.5);
      if (t > 0) bar(g, m[0], m[1] - CRATE - 13, 30, left, left < 0.35 ? RED : GOLD);
      return;
    }
    case FOLD: {
      const S = sheets(z), i = clamp(Math.floor(Math.max(0, t) / z.v), 0, z.n), s = S[i], done = t >= z.n * z.v, fade = done ? clamp((z.d - t) / 0.3, 0, 1) : 1;
      if (top) return;
      // it rolls out from the middle
      const open = ease.outCubic(k), l = R(z.x + (s.l - z.x) * open), r = R(z.x + (s.r - z.x) * open), T = R(s.t), B = R(s.b), c = z.c;
      g.rectBlend(l, T, r - l, B - T, mix(c, 0x000000, 0.55), 0.55 * fade);
      for (let y = T + 8, j = 0; y < B - 3; y += 14, j++) for (let x = l + 8 + (j & 1) * 9; x < r - 3; x += 18) { g.rect(x - 2, y, 5, 1, mix(c, 0xffffff, 0.35), 0.4 * fade); g.rect(x, y - 2, 1, 5, mix(c, 0xffffff, 0.35), 0.4 * fade); }
      for (const [x, y, w, h] of [[l, T, r - l, 2], [l, B - 2, r - l, 2], [l, T, 2, B - T], [r - 2, T, 2, B - T]]) g.rect(x, y, w, h, GOLD, 0.95 * fade);
      if (t < 0 || done) return;
      const f = (t - i * z.v) / z.v, lift = clamp((t - (i + 1) * z.v + FLIP) / FLIP, 0, 1);
      const box = (q: Sheet, a: number, b: number): [number, number, number, number] => q.side === 0 ? [q.l + a, q.t, b - a, q.b - q.t] : q.side === 1 ? [q.r - b, q.t, b - a, q.b - q.t] : q.side === 2 ? [q.l, q.t + a, q.r - q.l, b - a] : [q.l, q.b - b, q.r - q.l, b - a];
      const put = (q: [number, number, number, number]) => q.map(R) as [number, number, number, number];
      const [x, y, w, h] = put(box(s, 0, s.f * 2));
      g.rectBlend(x, y, w, h, 0xff3040, 0.12 + f * 0.24 + (f > 0.6 && blink ? 0.1 : 0));
      // the crease, dashed, and which way it comes over
      const [cx, cy, cw, ch] = put(box(s, s.f - 1, s.f + 1)), hot = f > 0.6 && blink ? 0xffffff : 0xff6a78;
      for (let q = 0; q < Math.max(cw, ch); q += 8) g.rect(cw > ch ? cx + q : cx, cw > ch ? cy : cy + q, cw > ch ? 5 : 2, cw > ch ? 2 : 5, hot);
      const flat = s.side < 2, sg = s.side === 0 || s.side === 2 ? 1 : -1, mx = flat ? cx + 1 : (s.l + s.r) / 2, my = flat ? (s.t + s.b) / 2 : cy + 1;
      for (const o of [-34, 0, 34]) for (const q of [0, 6]) {
        const e = (q + ((clock * 14) % 6) - 8) * sg, X = flat ? mx + e : mx + o, Y = flat ? my + o : my + e;
        for (const j of [-1, 1]) g.line(X, Y, X - (flat ? 5 * sg : 5 * j), Y - (flat ? 5 * j : 5 * sg), hot);
      }
      if (lift <= 0) return;
      // the flap turns over: gone from its own side, then widening on the other
      const [fx, fy, fw, fh] = put(box(s, 0, s.f));
      g.rectBlend(fx, fy, fw, fh, 0x05030a, 0.75);
      const near0 = lift < 0.5 ? box(s, s.f * lift * 2, s.f) : box(s, s.f, s.f + s.f * (lift * 2 - 1)), [a, b, u, v] = put(near0), back = lift < 0.5 ? mix(c, 0xffffff, 0.15) : 0xf4e6c8;
      if (u < 1 || v < 1) return;
      g.rect(a - 1, b - 1, u + 2, v + 2, INK);
      g.rect(a, b, u, v, back);
      for (let q = 6; q < (flat ? v : u); q += 12) g.rect(flat ? a : a + q, flat ? b + q : b, flat ? u : 2, flat ? 2 : v, mix(back, lift < 0.5 ? 0xffffff : 0xc89a50, 0.45));
      return;
    }
    case TAPE: {
      if (!m || t > z.d) return;
      const left = m[0] / z.n, X = R(px), Y = R(py);
      if (!top) {
        g.disc(X, Y, 34, 0x20101c, 0.3 * k, true);
        g.ring(X, Y, 34, 1.5, z.c, 0.7 * k);
        return;
      }
      for (let i = 0; i < z.n; i++) {
        if (i >= m[0] && t >= 0) continue;
        const a = (i * TAU) / z.n + 0.3, pull = 34 + (1 - k) * 60, x0 = X + Math.cos(a) * pull, y0 = Y + Math.sin(a) * pull, w = Math.sin(clock * 20 + i) * 0.6;
        g.beam(x0, y0, X, Y + w, 4, INK, 0.9 * k);
        g.beam(x0, y0, X, Y + w, 2.8, mix(z.c, 0xffffff, 0.25), 0.85 * k);
        g.quad(x0, y0, a, -2, -5, 4, 10, 0xffffff, 0.8 * k);
      }
      // left, right, left
      const s = Math.sin(clock * 11) > 0 ? 1 : -1, y = Y - 27;
      if (t > -0.2) for (const q of [-1, 1]) {
        const c = q === s ? GREEN : 0x4a7a60, x = X + q * 15;
        g.poly([x + q * 8, y, x - q * 3, y - 6, x - q * 3, y + 6], INK);
        g.poly([x + q * 6, y, x - q * 2, y - 4, x - q * 2, y + 4], c);
      }
      if (t > 0) { bar(g, X, Y - 41, 34, 1 - t / z.d, t / z.d > 0.6 ? RED : GOLD); bar(g, X, Y + 13, 26, 1 - left, GREEN); }
      return;
    }
    case HOUR: {
      const i = clamp(Math.floor(Math.max(0, t) / z.v), 0, z.n - 1), f = clamp(t / z.v - i, 0, 1), end = clamp((z.d - t) / 0.3, 0, 1), after = t > z.v && f < 0.12, a0 = k * end;
      if (top || t > z.d) return;
      const x = R(z.x), y = R(z.y);
      g.disc(x, y, DIAL + 5, 0x120a1c, 0.55 * a0, true);
      g.ring(x, y, DIAL + 5, 3, GOLD, a0);
      g.ring(x, y, DIAL, 1, 0xa87a30, a0);
      for (let h = 1; h <= 12; h++) {
        const a = hourAngle(h), big = h % 3 === 0;
        g.quad(x + Math.cos(a) * (DIAL - 8), y + Math.sin(a) * (DIAL - 8), a, big ? -7 : -4, big ? -2 : -1, big ? 13 : 8, big ? 4 : 2, h === 12 ? 0xffffff : big ? 0xffe89a : 0xc89a50, a0);
      }
      if (k > 0.35) {
        number(g, x, y - 1, hourOf(z, i), 15, 3.5, INK, a0 * 0.9);
        number(g, x, y - 1, hourOf(z, i), 15, 2.6, f > 0.65 && blink ? 0xffffff : 0xffe07a, a0);
        g.glow(x, y, 34, GOLD, 0.35 * a0);
      }
      // the time left runs round the rim
      if (t > 0) g.arc(x, y, DIAL + 9, 3, -Q, -Q + TAU * (1 - f), f > 0.65 ? RED : ICE, end);
      if (after || (t >= z.n * z.v)) {
        const h = hourAngle(hourOf(z, after ? i - 1 : z.n - 1)), q = after ? 1 - f / 0.12 : end;
        wedge(g, x, y, 16, DIAL + 12, h + 0.3, h + TAU - 0.3, GOLD, 0.5 * q);
        wedge(g, x, y, 16, DIAL + 12, h - 0.3, h + 0.3, GREEN, 0.6 * q);
      }
      return;
    }
    case PENDULUM: {
      const i = Math.floor(Math.max(0, t) / z.v), T = Math.max(0, t) - i * z.v, L = m?.[i];
      const c = Math.cos(z.a), s = Math.sin(z.a);
      if (top) {
        // the pin it hangs from
        g.quad(z.x, z.y, z.a, -5, -9, 9, 18, INK, k);
        g.quad(z.x, z.y, z.a, -4, -8, 7, 16, 0xb87a30, k);
        g.quad(z.x, z.y, z.a, -2, -2, 4, 4, 0xffe89a, k);
      }
      if (t < 0) {
        if (!top) for (let q = 20; q < 200 * k; q += 9) g.px(z.x + c * q, z.y + s * q, 0xffb050, 0.6);
        return;
      }
      if (i >= z.n || L === undefined) return;
      const go = T >= POISE, f = go ? (T - POISE) / (z.v - POISE) : 0, [x, y] = bobAt(z, i, f, L), w = T / POISE;
      if (!top) {
        const a = 0.12 + Math.min(1, w) * 0.2, hot = w > 0.6 && blink ? 0xffffff : 0xff6070;
        wedge(g, z.x, z.y, L - BOB, L + BOB, z.a - ARC, z.a + ARC, 0xff3040, a * (go ? 1 - f * 0.6 : 1));
        for (const o of [-BOB, BOB]) g.arc(z.x, z.y, L + o, 1.5, z.a - ARC, z.a + ARC, hot, 0.85);
        // which end it starts from
        const d = i & 1 ? -1 : 1;
        if (!go) for (let q = 0; q < 5; q++) { const u = z.a + (i & 1 ? 1 : -1) * ARC * (1 - 2 * (((q / 5 + clock * 0.9) % 1))), X = z.x + Math.cos(u) * L, Y = z.y + Math.sin(u) * L; g.poly([X - Math.sin(u) * 6 * d, Y + Math.cos(u) * 6 * d, X + Math.cos(u) * 5, Y + Math.sin(u) * 5, X - Math.cos(u) * 5, Y - Math.sin(u) * 5], hot, 0.8); }
        return;
      }
      g.beam(z.x, z.y, x, y, 2.4, INK);
      g.beam(z.x, z.y, x, y, 1.2, 0xffd878);
      if (go) for (let q = 1; q < 5; q++) { const [u, v] = bobAt(z, i, f - q * 0.035, L); g.disc(u, v, BOB - q * 2, GOLD, 0.2 - q * 0.035, true); }
      g.glow(x, y, BOB * 2.2, GOLD, 0.6);
      g.disc(x, y, BOB + 1, INK);
      g.disc(x, y, BOB, 0xe0a030);
      g.disc(x, y, BOB - 3, 0xffd458);
      g.ring(x, y, BOB - 6, 2, 0xb87a20);
      g.quad(x, y, TAU / 8 + Math.atan2(y - z.y, x - z.x), -3, -3, 6, 6, 0xfff6d0);
      return;
    }
    case TOLLS: {
      if (top) return;
      const x = R(z.x), y = R(z.y), after = t > 0 ? Math.max(0, 1 - t / 0.45) : 1, heard = m?.[0] ?? 0;
      for (let i = 4; i >= 1; i--) {
        const r = i * BAND_W, safe = i === z.n;
        if (t < 0) {
          g.disc(x, y, r, [0, 0x5a2038, 0x262a60, 0x5a2038, 0x262a60][i], 0.72 * k);
          g.ring(x, y, r, 1.5, 0xffc860, 0.9 * k);
        }
        // the ring says how many tolls it stands for
        if (t < 0) for (let q = 0; q < 4; q++) {
          const a = (q * TAU) / 4 + TAU / 8, u = x + Math.cos(a) * (r - BAND_W / 2), v = y + Math.sin(a) * (r - BAND_W / 2), tx = -Math.sin(a), ty = Math.cos(a);
          if (i === 1 && q) break;
          for (let j = 0; j < i; j++) { const o = (j - (i - 1) / 2) * 8, X = i === 1 ? x : u + tx * o, Y = i === 1 ? y : v + ty * o; g.quad(X, Y, a, -3.5, -3.5, 7, 7, INK, k); g.quad(X, Y, a, -2.5, -2.5, 5, 5, 0xffe89a, k); }
        }
        if (t >= 0) wedge(g, x, y, r - BAND_W, r, 0, TAU, safe ? GREEN : GOLD, (safe ? 0.6 : 0.5) * after);
      }
      if (t >= 0) return;
      // each toll runs outward over the rings
      for (let i = 0; i < z.n; i++) { const q = (z.t - TOLL_AT - i * z.v) / 0.4; if (q > 0 && q < 1) g.ring(x, y, 6 + q * 96, 4 * (1 - q) + 1, 0xfff6d8, 1 - q); }
      const rest = z.t - TOLL_AT - (z.n - 1) * z.v, span = z.w - TOLL_AT - (z.n - 1) * z.v;
      if (heard >= z.n && rest > 0.25) bar(g, px, py - 20, 34, 1 - rest / span, rest / span > 0.6 ? RED : GOLD), g.arc(x, y, BAND_W * 4 + 5, 3, -Q, -Q + TAU * (1 - rest / span), rest / span > 0.6 && blink ? 0xffffff : RED, 1);
      return;
    }
    case ALARM: {
      for (let i = 0; i < z.n; i++) {
        if (m?.[2 + i]) continue;
        const [x, y] = clockAt(z, i), T = ringAt(z, i), f = clamp((T - Math.max(0, t)) / T, 0, 1), rest = T - Math.max(0, t), next = rest < 1, shake = next ? Math.sin(clock * 60) * 1.4 : 0, h = (1 - ease.outCubic(k)) * 90;
        if (!top) { g.disc(x, y + 10, 9, 0x000000, 0.35, true); if (next) g.ring(x, y, 13 + rest * 16, 2, blink ? 0xffffff : RED, 0.95); continue; }
        const X = x + shake, Y = y - h, c = next ? (blink ? 0xffffff : RED) : rest < 2.2 ? 0xff9a3a : 0x5ac8ff;
        for (const s of [-1, 1]) { g.quad(X, Y, s * 0.6, -5, -15, 10, 5, INK); g.quad(X, Y, s * 0.6, -4, -14, 8, 3, GOLD); g.line(X + s * 6, Y + 8, X + s * 9, Y + 12, INK); }
        dial(g, X, Y, 9, f, c);
        const n = rank(z, i) + 1;
        digit(g, R(X), R(Y) - 25, n, 6, 2.2, INK);
        digit(g, R(X), R(Y) - 25, n, 6, 1.3, c);
      }
      return;
    }
    case MEET: {
      const end = clamp((z.d - t) / 0.3, 0, 1), a = k * end, T = clamp(t, 0, rounds(z) * z.v), [q, s] = handsAt(z, T), i = Math.floor(T / z.v), f = T / z.v - i, x = R(z.x), y = R(z.y), C = coneOf(z);
      if (t > z.d) return;
      if (!top) {
        g.disc(x, y, 96, 0x120a1c, 0.42 * a, true);
        g.ring(x, y, 96, 2, GOLD, 0.9 * a);
        for (let h = 0; h < 12; h++) { const b = (h * TAU) / 12; g.quad(x + Math.cos(b) * 88, y + Math.sin(b) * 88, b, -4, -1.5, 8, 3, 0xc89a50, a); }
        // what they leave behind when they have met
        if (t > z.v * 0.9 && (f < 0.2 || t >= rounds(z) * z.v)) {
          const b = handsAt(z, (t >= rounds(z) * z.v ? rounds(z) - 1 : i - 1) * z.v + 0.01)[2], g0 = t >= rounds(z) * z.v ? end : 1 - f / 0.2;
          for (const o of z.n >= 10 ? [0, Math.PI] : [0]) wedge(g, x, y, 4, 190, b + o - C, b + o + C, GOLD, 0.65 * g0);
        }
        // nearly there: the ground between them glows
        if (f > 0.55 && t > 0 && t < rounds(z) * z.v) {
          const b = handsAt(z, T)[2], h = (f - 0.55) / 0.45;
          for (const o of z.n >= 10 ? [0, Math.PI] : [0]) { wedge(g, x, y, 4, 150, b + o - C, b + o + C, 0xff3040, 0.08 + h * 0.24); for (const e of [-C, C]) g.line(x, y, x + Math.cos(b + o + e) * 150, y + Math.sin(b + o + e) * 150, blink && h > 0.5 ? 0xffffff : 0xff6070, 0.4 + h * 0.5); }
        }
        return;
      }
      hand(g, x, y, s, 58, 4, 0xe08a30, a);
      hand(g, x, y, q, 84, 2.4, 0xffe07a, a);
      g.disc(x, y, 6, INK, a);
      g.disc(x, y, 4.5, RED, a);
      return;
    }
    case FUSE: {
      const X = R(z.x), Y = R(z.y), gone = m?.slice(2).every((q) => q) ?? false;
      for (let i = 0; i < z.n; i++) {
        const pts = cord(z, i), cutAt = m?.[2 + i] ?? 0, s = t < 0 ? 0 : clamp(sparkAt(z, i), 0, 1), live = !cutAt && t > 0, c = LAMPS[i % 5];
        if (cutAt < 0) continue;
        const N = 44;
        for (let q = 0; q < N * k; q++) {
          const f = q / N, [x, y] = along(pts, f), [u, v] = along(pts, (q + 1) / N);
          if (f < s && !cutAt) { if (!top) g.beam(x, y, u, v, 1.4, 0x2a1a20, 0.8); continue; }
          if (cutAt && Math.abs(f - cutAt) < 0.06) continue;
          if (f > SHEATH) { if (!top) { g.beam(x, y, u, v, 3.4, INK); g.beam(x, y, u, v, 2.2, q & 1 ? 0x8a94a8 : 0xc4ccdc); } continue; }
          if (!top) { g.beam(x, y, u, v, 2.4, INK); g.beam(x, y, u, v, 1.1, cutAt ? 0x5a5060 : 0x3aa060); } else if (q % 4 === 2) { g.rect(R(x) - 2, R(y) - 2, 5, 5, INK); g.rect(R(x) - 1, R(y) - 1, 3, 3, cutAt ? 0x6a6070 : c); if (!cutAt) g.glow(x, y, 7, c, 0.35); }
        }
        if (top && live && s > 0) {
          const [x, y] = along(pts, s);
          g.glow(x, y, 26, WARM, 1);
          g.quad(x, y, clock * 9, -5, -5, 10, 10, 0xffa030);
          g.quad(x, y, -clock * 12, -3, -3, 6, 6, 0xffffff);
          for (let q = 0; q < 5; q++) { const a = rnd(q, Math.floor(clock * 20), 7) * TAU, r = 5 + rnd(q, Math.floor(clock * 20), 8) * 8; g.rect(R(x + Math.cos(a) * r), R(y + Math.sin(a) * r), 2, 2, 0xffe07a); }
        }
      }
      if (!top || (gone && t > 0)) return;
      // the bulb it all runs to
      const s = m ? Math.max(0, ...Array.from({ length: z.n }, (_, i) => (m[2 + i] ? 0 : sparkAt(z, i)))) : 0, hot = s > 0.7 && blink;
      g.glow(X, Y - 3, 34, WARM, 0.25 + clamp(s, 0, 1) * 0.6);
      g.rect(X - 5, Y + 6, 10, 7, INK, k);
      g.rect(X - 4, Y + 7, 8, 2, 0xc89a50, k);
      g.rect(X - 4, Y + 10, 8, 2, 0xc89a50, k);
      g.disc(X, Y - 3, 11, INK, k);
      g.disc(X, Y - 3, 10, hot ? 0xffffff : mix(0x7a3a30, 0xffb040, clamp(s, 0, 1)), k);
      g.rect(X - 6, Y - 9, 3, 4, 0xfff0d0, 0.8 * k);
      return;
    }
    case CANDLE: {
      const fade = t < 0 ? k : clamp((z.d + 0.3 - t) / 0.3, 0, 1);
      if (!top) {
        // the cold: everything pales but the light
        g.rectBlend(px - 260, py - 170, 520, 340, 0x5a90d0, 0.13 * fade);
        for (let i = 0; i < z.n; i++) {
          const r = warmth(z, i), [x, y] = candleAt(z, i), soon = t < 0 && i === 0;
          if (!r && !soon) continue;
          const q = soon ? 36 * k : r, dying = !soon && (i + 1) * z.v - t < 0.9;
          g.disc(x, y, q, 0xffa040, 0.26 + 0.05 * Math.sin(clock * 13));
          g.disc(x, y, q * 0.6, 0xffc060, 0.2, true);
          g.ring(x, y, q, 2, dying && blink ? 0xffffff : GOLD, 0.95);
        }
        return;
      }
      for (let i = 0; i < z.n; i++) {
        const r = warmth(z, i), [x, y] = candleAt(z, i), soon = t < 0 && i === 0;
        if (!r && !soon) continue;
        const h = soon ? 13 : 5 + clamp((r - 17) / 19, 0, 1) * 9, X = R(x), Y = R(y), fl = Math.sin(clock * 17 + i) * 1.2;
        g.rect(X - 7, Y + 3, 14, 4, INK); g.rect(X - 6, Y + 4, 12, 2, GOLD);
        g.rect(X - 4, R(Y + 4 - h), 8, R(h), INK); g.rect(X - 3, R(Y + 4 - h), 6, R(h), 0xfff0e0); g.rect(X + 1, R(Y + 4 - h), 2, R(h), 0xe8b8b0);
        g.glow(x, y - h, 40, WARM, 0.7);
        g.poly([x - 4, y + 2 - h, x + fl, y - 11 - h, x + 4, y + 2 - h], 0xff8a30);
        g.poly([x - 2, y + 2 - h, x + fl * 0.6, y - 5 - h, x + 2, y + 2 - h], 0xfff0a0);
      }
      // driven snow
      for (let i = 0; i < 46; i++) {
        const q = rnd(i, 1, 9), v = 150 + rnd(i, 2, 9) * 130, x = px + ((((q * 520 - clock * v) % 520) + 520) % 520) - 260, y = py + ((((rnd(i, 3, 9) * 340 + clock * v * 0.35) % 340) + 340) % 340) - 170;
        g.line(x, y, x + 7, y - 2.4, 0xffffff, 0.5 * fade);
      }
      if (!m || t < 0 || m[0] <= 0.02) return;
      const c = m[0] > 0.7 && blink ? 0xffffff : ICE;
      g.arc(px, py, 15, 4.5, -Q, -Q + TAU, INK, 0.8);
      g.arc(px, py, 15, 3, -Q, -Q + TAU * m[0], c, 1);
      g.rectBlend(R(px) - 6, R(py + 6 - 12 * m[0]), 12, R(12 * m[0]), ICE, 0.5);
      return;
    }
    case ODD: {
      const o = oddOne(z), base = Math.floor(rnd(R(z.x), R(z.y), 71) * SHAPES.length), diff = (base + 1 + Math.floor(rnd(R(z.x), R(z.y), 72) * (SHAPES.length - 1))) % SHAPES.length, f = clamp(z.t / z.w, 0, 1);
      if (!top) {
        if (t >= 0) { const q = Math.max(0, 1 - t / 0.45); for (let i = 0; i < COLS * ROWS; i++) { const [x, y] = spot(z, i); g.rectBlend(R(x) - 20, R(y) - 19, 40, 38, i === o ? GREEN : z.c, (i === o ? 0.6 : 0.5) * q); } return; }
        const a = clamp(z.t / 0.3, 0, 1);
        for (let i = 0; i < COLS * ROWS; i++) {
          const [x, y] = spot(z, i), X = R(x), Y = R(y);
          g.rectBlend(X - 20, Y - 19, 40, 38, 0x0c0814, 0.45 * a);
          g.rectBlend(X - 20, Y - 19, 40, 38, 0xff3040, f * f * 0.22);
          for (const [u, v] of [[-20, -19], [14, -19], [-20, 17], [14, 17]]) g.rect(X + u, Y + v, 6, 2, f > 0.7 && blink ? 0xffffff : 0xb88a5a, a);
        }
        const W = COLS * GX, y = R(z.y + (ROWS * GY) / 2 + 5);
        g.rect(R(z.x - W / 2) - 1, y - 1, W + 2, 5, INK, a);
        g.rect(R(z.x - W / 2), y, R(W * (1 - f)), 3, f > 0.65 ? RED : GOLD, a);
        return;
      }
      if (t >= 0) return;
      for (let i = 0; i < COLS * ROWS; i++) {
        const [x, y] = spot(z, i), q = clamp((z.t - i * 0.02) / 0.25, 0, 1), sw = Math.sin(clock * 2 + i) * 1.2;
        if (q <= 0) continue;
        const Y = y - (1 - ease.outCubic(q)) * 60;
        g.line(x + sw, Y - 11, x, Y - 18, 0xd8b060, q);
        trinket(g, x + sw, Y, i === o ? diff : base, 3, LAMPS[(i * 7 + base) % 5], q);
      }
      return;
    }
    case DRIFT: {
      const fade = t < 0 ? k : clamp((z.d + 0.3 - t) / 0.3, 0, 1);
      if (!top) {
        for (let i = 0; i < z.n; i++) {
          // a flat heap of three steps, laid like tiles
          const [x, y] = heapAt(z, i), r = HEAP * ease.outCubic(k), X = R(x), Y = R(y), o = i & 1 ? 2 : -2;
          const step = [[r, 5, 9, 0], [r * 0.76, -4, 9, o], [r * 0.42, -11, 7, o * 2]];
          for (const [w, v, h, s] of step) g.rect(R(X - w + s) - 1, Y + v - 1, R(w * 2) + 2, h + 2, 0x1c3258, fade);
          for (const [w, v, h, s] of step) {
            g.rect(R(X - w + s), Y + v, R(w * 2), h, 0xa8ccee, fade);
            g.rect(R(X - w + s), Y + v, R(w * 2), 4, 0xffffff, fade);
            for (let q = 3; q < w * 2 - 3; q += 7) g.rect(R(X - w + s + q), Y + v + 4, 3, 1 + ((q + i) % 2), 0xffffff, fade);
          }
        }
        return;
      }
      for (let i = 0; i < 40; i++) {
        const v = 34 + rnd(i, 2, 11) * 40, x = px + ((((rnd(i, 1, 11) * 520 + Math.sin(clock + i) * 12) % 520) + 520) % 520) - 260, y = py + ((((rnd(i, 3, 11) * 340 + clock * v) % 340) + 340) % 340) - 170, s = i % 3 ? 2 : 3;
        g.rect(R(x), R(y), s, s, 0xffffff, 0.75 * fade);
      }
      if (!m || t < 0) return;
      const q = m[0], X = R(px), Y = R(py), h = R(17 * q);
      if (h > 0) {
        // it piles up round the cube
        for (let u = -11; u < 11; u += 2) { const e = Math.max(0, h - Math.abs(u) * 0.5 + (u & 2 ? 1 : 0)); if (e < 1) continue; g.rect(X + u, R(Y + 9 - e), 2, R(e), u < 2 ? SNOW : 0xb8d8f4, 0.92); g.rect(X + u, R(Y + 9 - e), 2, 1, 0xffffff); }
      }
      if (q > 0.05) bar(g, X, Y - 22, 28, q, q > 0.65 && blink ? 0xffffff : q > 0.65 ? RED : ICE);
      return;
    }
    case BLINK: {
      const c = Math.cos(z.a), s = Math.sin(z.a), at2 = (u: number, v: number): [number, number] => [z.x + u * c - v * s, z.y + u * s + v * c];
      if (t < 0) {
        if (top) return;
        for (let i = 0; i < 5; i++) for (const v of [-70, 0, 70]) { const u = -FROM + 30 + ((i * 26 + clock * 50) % 130), [x, y] = at2(u, v); for (const o of [-1, 1]) { const [X, Y] = at2(u - 7, v + 7 * o); g.beam(x, y, X, Y, 1.6, blink ? 0xffffff : RED, 0.9 * k); } }
        return;
      }
      for (let i = 0; i < z.n; i++) {
        const u = stringAt(z, i);
        if (t < i * STEP(z) || u > FROM) continue;
        const lit = isLit(z, i), q = blinkAt(z, i), f = clamp((t - i * STEP(z)) / 0.25, 0, 1) * clamp((FROM - u) / 14, 0, 1), soon = !lit && q > 0.86, [x0, y0] = at2(u, -190), [x1, y1] = at2(u, 190);
        if (!top) {
          g.beam(x0, y0, x1, y1, 2, INK, 0.9 * f);
          g.beam(x0, y0, x1, y1, 0.8, lit ? 0x3aa060 : 0x3a4a44, f);
          if (!lit) g.glowLine(x0, y0, x1, y1, 9, GREEN, 0.22 * f);
          continue;
        }
        if (lit) g.glowLine(x0, y0, x1, y1, 13, RED, 0.55 * f);
        for (let v = -182, j = 0; v <= 182; v += 14, j++) {
          const [x, y] = at2(u + (j & 1 ? 1.5 : -1.5), v), h = LAMPS[(j + i) % 5];
          g.rect(R(x) - 3, R(y) - 3, 7, 7, INK, f);
          g.rect(R(x) - 2, R(y) - 2, 5, 5, lit ? h : soon ? mix(h, 0x101018, 0.45) : mix(h, 0x14141c, 0.8), f);
          if (lit) { g.rect(R(x) - 1, R(y) - 1, 2, 2, 0xffffff, f); if (j % 2 === 0) g.glow(x, y, 9, h, 0.45 * f); }
        }
      }
      return;
    }
  }
}
