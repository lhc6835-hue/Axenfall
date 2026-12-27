// How the games of blooms.ts look: petals, leaves, soil and starlight in flat shapes. Red is where it hurts, green where to be.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import {
  BLAST, BLOOM, BOLAS, CREEP, DAISY, DEW, FALL, FIGURE, FIG_R, GAZE, HEDGE, INVERT, LURE, MIRROR, PC, PLOT, PR, REACH, RIM, RIPE, ROOM, SEEK, SWEEP, TUMBLE, TUMBLE_LEAD, TWIN_R,
  beats, bolasAt, budAt, driftAt, drops, figure, fruitAt, haloAt, hedgeAt, hidden, isBed, missingOne, pathWay, petalAt, petals, plotAt, ripeness, says, shadowAt, turns, twins, warmer,
  beadAt, beadK, BOLAS_SEEN,
} from './blooms';
import { GOLD, GREEN, LIGHT, NEAR, RED, ROSE, SKY, at } from './graces';
import { band, bar, corners } from './gracesArt';
import type { Zone } from './zones';

const INK = 0x0c1026, Q = Math.PI / 2, R = Math.round, LEAF = 0x3cb888, LEAFD = 0x1c6a60, WINE = 0xb02c5c;

/** a cut star of four long points, in two tones */
export function gem(g: Gfx, x: number, y: number, r: number, c: number, rot = 0, k = 1, ink = INK) {
  const pts = (L: number, s: number) => { const o: number[] = []; for (let i = 0; i < 8; i++) { const a = rot + (i * TAU) / 8, l = i & 1 ? L * s : L; o.push(x + Math.cos(a) * l, y + Math.sin(a) * l); } return o; };
  g.poly(pts(r + 2.2, 0.46), ink, k);
  g.poly(pts(r, 0.36), c, k);
  for (let i = 0; i < 4; i++) { const a = rot + (i * TAU) / 4, b = a + TAU / 8; g.tri(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r * 0.36, y + Math.sin(b) * r * 0.36, mix(c, 0xffffff, 0.55), k); }
  g.rect(R(x) - 1, R(y) - 1, 2, 2, 0xffffff, k);
}
/** a petal from (x, y) outward along a */
function petal(g: Gfx, x: number, y: number, a: number, r0: number, r1: number, w: number, c: number, k = 1, line = INK) {
  const u = Math.cos(a), v = Math.sin(a), P = (f: number, o: number) => [x + u * f - v * o, y + v * f + u * o], m = r0 + (r1 - r0) * 0.62;
  g.poly([...P(r0 - 1, 0), ...P(m, -w - 1.3), ...P(r1 - 1, -w * 0.5), ...P(r1 + 1.6, 0), ...P(r1 - 1, w * 0.5), ...P(m, w + 1.3)], line, k);
  g.poly([...P(r0, 0), ...P(m, -w), ...P(r1 - 1.4, -w * 0.42), ...P(r1, 0)], mix(c, 0xffffff, 0.4), k);
  g.poly([...P(r0, 0), ...P(r1, 0), ...P(r1 - 1.4, w * 0.42), ...P(m, w)], c, k);
}
/** a flower seen from above */
export function flower(g: Gfx, x: number, y: number, r: number, n: number, c: number, rot = 0, k = 1) {
  for (let i = 0; i < n; i++) petal(g, x, y, rot + (i * TAU) / n, 1, r, (r * 2.1) / n, c, k);
  g.disc(x, y, r * 0.34 + 1.2, INK, k);
  g.disc(x, y, r * 0.34, GOLD, k);
  g.rect(R(x) - 1, R(y) - 1, 2, 2, 0xffffff, k);
}
/** a leaf */
function leaf(g: Gfx, x: number, y: number, a: number, L: number, w: number, c: number, k = 1) {
  const u = Math.cos(a), v = Math.sin(a), P = (f: number, o: number) => [x + u * f - v * o, y + v * f + u * o];
  g.poly([...P(-1, 0), ...P(L * 0.45, -w - 1.2), ...P(L + 1.6, 0), ...P(L * 0.45, w + 1.2)], INK, k);
  g.poly([...P(0, 0), ...P(L * 0.45, -w), ...P(L, 0)], mix(c, 0xffffff, 0.3), k);
  g.poly([...P(0, 0), ...P(L * 0.45, w), ...P(L, 0)], c, k);
}
/** a mark where something will fall */
function mark(g: Gfx, x: number, y: number, r: number, q: number, blink: boolean) {
  g.disc(x, y, r, RED, 0.12 + q * 0.22, true);
  g.disc(x, y, r * q, RED, 0.18, true);
  g.ring(x, y, r, 1.5, q > 0.7 && blink ? 0xffffff : 0xff5464, 0.95);
}
/** a star on its way down to (x, y), f 0..1 */
function falling(g: Gfx, x: number, y: number, f: number, c: number) {
  const h = (1 - f) * 210, X = x + h * 0.34, Y = y - h;
  g.beam(X + 16, Y - 46, X, Y, 5, c, 0.4);
  g.beam(X + 9, Y - 27, X, Y, 3, 0xffffff, 0.55);
  g.glow(X, Y, 24, c, 0.7);
  gem(g, X, Y, 9, c, f * 5);
}
const dark = (g: Gfx, px: number, py: number, c: number, k: number) => g.rectBlend(R(px) - 240, R(py) - 130, 480, 260, c, k);
const dotted = (g: Gfx, x0: number, y0: number, x1: number, y1: number, c: number, k: number, clock: number) => {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / 7), s = (clock * 1.6) % 1;
  for (let i = 0; i < n; i++) { const f = ((i + s) * 7) / L; if (f < 1) g.rect(R(x0 + (x1 - x0) * f) - 1, R(y0 + (y1 - y0) * f) - 1, 2, 2, c, k); }
};

export function drawBloom(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  switch (z.k) {
    case DAISY: {
      const r = clamp(Math.floor(t / z.v), 0, turns(z) - 1), f = t - r * z.v, n = petals(z, r), grow = t < 0 ? 0 : ease.outCubic(clamp(f / 0.3, 0, 1));
      if (t > z.d) return;
      let gone = 0;
      while (gone < n && t >= 0 && f >= petalAt(z, r, gone)) gone++;
      const word = gone ? says(z, r, gone - 1) : -1, left = n - gone, since = gone ? f - petalAt(z, r, gone - 1) : 9;
      if (!top) {
        g.disc(z.x, z.y, RIM * ease.outCubic(k), 0x3a2a08, 0.34, true);
        // the side that was called last lights up
        const lit = clamp(1 - since / 0.4, 0, 1) * 0.2 + (left ? 0.05 : 0.26);
        if (word === 1) g.disc(z.x, z.y, RIM, left ? GOLD : GREEN, lit, true);
        if (word === 0) { g.rectBlend(R(px) - 240, R(py) - 130, 480, 260, left ? 0x7a9aff : GREEN, lit * 0.8); g.disc(z.x, z.y, RIM, left ? 0x14102c : 0x7a1030, lit * 2.4, true); }
        g.ring(z.x, z.y, RIM * ease.outCubic(k), 3, INK, 0.8 * k);
        g.ring(z.x, z.y, RIM * ease.outCubic(k), 1.5, GOLD, k);
        if (t < 0) return;
        for (let i = gone; i < n; i++) {
          const a = (i * TAU) / n - Q, w = Math.min(10, (RIM * 1.7) / n), next = i === gone && left > 0;
          if (next) g.glow(z.x + Math.cos(a) * (RIM + 16), z.y + Math.sin(a) * (RIM + 16), 22, LIGHT, 0.5);
          petal(g, z.x, z.y, a + (next ? Math.sin(clock * 24) * 0.03 : 0), RIM + 2, RIM + 4 + 32 * grow, w * grow, left === 1 ? ROSE : 0xaebcf4);
        }
        return;
      }
      if (t >= 0) bar(g, px, py - 22, 30, 1 - f / z.v, left ? GOLD : blink ? 0xffffff : RED);
      return;
    }
    case LURE: {
      if (!m || t > z.d) return;
      const o = 1 + z.n;
      if (!top) {
        for (let i = 0; i < z.n; i++) {
          const [x, y] = budAt(z, i);
          if (m[1 + i]) { g.disc(x, y, 11, 0x0c0a18, 0.6, true); g.glow(x, y, 16, 0xff7a3a, 0.25); continue; }
          g.disc(x, y, BLAST + 4, GREEN, 0.1 * k, true);
          g.ring(x, y, BLAST + 4, 1, GREEN, 0.65 * k);
        }
        for (let i = 0; i < drops(z); i++) { const q = (t - 0.45 - i * z.v) / FALL; if (q >= 0 && q < 1) mark(g, m[o + i * 2], m[o + 1 + i * 2], BLAST, q, blink); }
        return;
      }
      const late = z.d - t < 2;
      for (let i = 0; i < z.n; i++) {
        if (m[1 + i]) continue;
        // a bud bound in thorn, swelling
        const [x, y] = budAt(z, i), s = (k + clamp(t / z.d, 0, 1) * 0.35) * (1 + Math.sin(clock * (late ? 22 : 5) + i) * 0.05);
        g.glow(x, y, 26, late ? RED : ROSE, 0.5);
        for (const q of [-1, 1]) leaf(g, x + q * 3, y + 6, q > 0 ? -0.35 : Math.PI + 0.35, 13 * s, 3.4, LEAF);
        for (const [a, c] of [[-Q - 0.62, WINE], [-Q + 0.62, WINE], [-Q, 0xe84c88]] as const) petal(g, x, y + 8, a, 0, 21 * s, 5.4 * s, late && blink ? 0xffb0c0 : c);
      }
      for (let i = 0; i < drops(z); i++) { const q = (t - 0.45 - i * z.v) / FALL; if (q >= 0.35 && q < 1) falling(g, m[o + i * 2], m[o + 1 + i * 2], (q - 0.35) / 0.65, GOLD); }
      if (t > 0) bar(g, px, py - 22, 30, 1 - t / z.d, late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case MIRROR: {
      if (t > z.d) return;
      const r = clamp(Math.floor(t / z.v), 0, turns(z) - 1), f = t < 0 ? 0 : (t - r * z.v) / z.v, late = f > 0.7, a = pathWay(z, r), c = Math.cos(a), s = Math.sin(a), [x, y, u, v] = twins(z, r);
      if (!top) {
        dark(g, px, py, 0x0a0c2c, 0.24 * k);
        // the path the garden folds on
        const L = 190 * ease.outCubic(t < 0 ? k : clamp(f * 6, 0, 1));
        g.quad(z.x, z.y, a, -L, -6, L * 2, 12, INK, 0.75);
        g.quad(z.x, z.y, a, -L, -4.5, L * 2, 9, 0x9aa8dc, 0.9);
        for (let i = -11; i <= 11; i++) if (Math.abs(i * 16) < L - 6) g.quad(z.x + c * i * 16, z.y + s * i * 16, a, -6.5, -3, 13, 6, i & 1 ? 0xd8e0ff : 0xb8c4f0, 0.95);
        for (const o of [-6, 6]) g.quad(z.x, z.y, a, -L, o - 0.75, L * 2, 1.5, GOLD, 0.9);
        return;
      }
      if (t < 0) return;
      {
        // straight from the flower to the path: as far again lies the answer
        const n = Math.hypot(u - x, v - y) || 1, hx = (x + u) / 2, hy = (y + v) / 2;
        dotted(g, x + ((u - x) / n) * 16, y + ((v - y) / n) * 16, hx, hy, ROSE, 0.9, clock);
        g.disc(x, y, TWIN_R, ROSE, 0.2, true);
        g.ring(x, y, TWIN_R, 1.5, ROSE, 0.9);
        // the first one is shown, so that everyone sees how it is meant
        if (!r && f > 0.45) { g.ring(u, v, TWIN_R, 2, blink ? 0xffffff : GREEN, 0.8); g.disc(u, v, TWIN_R, GREEN, 0.16, true); }
      }
      flower(g, x, y, 15 * ease.outCubic(clamp(f * 5, 0, 1)), 6, 0xff7ab4, clock * 0.3);
      g.glow(x, y, 34, ROSE, 0.5);
      bar(g, px, py - 22, 30, 1 - f, late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case RIPE: {
      if (!m || t > z.d) return;
      for (let i = 0; i < z.n; i++) {
        if (m[2 + i]) continue;
        const [x, y] = fruitAt(z, i), q = ripeness(z, i), ripe = q === 2, s = (t < 0 ? k * 0.55 : ripe ? 1.12 : 0.55 + q * 0.4), rr = 12 * s;
        if (!top) {
          g.ellipse(x, y + 12, 11 * s, 3.5, 0x000000, 0.3, true);
          if (ripe) { g.disc(x, y, 30, GOLD, 0.14, true); g.ring(x, y, 22 + (1 - clamp((t - (1.3 + i * z.v)) / 0.95, 0, 1)) * 16, 2, blink ? 0xffffff : GREEN); }
          continue;
        }
        const c = ripe ? 0xffc838 : q > 0.8 ? 0xb8d850 : 0x3a9a70, hi = mix(c, 0xffffff, 0.5), lo = mix(c, ripe ? 0xd85a18 : 0x103848, 0.45);
        g.glow(x, y, ripe ? 40 : 18, ripe ? GOLD : LEAF, ripe ? 0.8 : 0.25);
        // a cut fruit of six sides on a stalk with two leaves
        g.rect(R(x) - 1, R(y - rr) - 6, 3, 7, INK);
        for (const w of [-1, 1]) leaf(g, x, y - rr - 1, w > 0 ? -0.4 : Math.PI + 0.4, 10, 3, LEAF);
        const hex = (L: number) => Array.from({ length: 6 }, (_, j) => { const a = (j * TAU) / 6 - Q; return [x + Math.cos(a) * L, y + Math.sin(a) * L]; }), H = hex(rr);
        g.poly(hex(rr + 1.8).flat(), INK);
        g.poly(H.flat(), c);
        g.tri(x, y, H[5][0], H[5][1], H[0][0], H[0][1], hi);
        g.tri(x, y, H[2][0], H[2][1], H[3][0], H[3][1], lo);
        g.tri(x, y, H[3][0], H[3][1], H[4][0], H[4][1], mix(c, lo, 0.5));
        if (ripe) { gem(g, x, y, 6, 0xffffff, clock * 2, 1, 0xd87818); corners(g, x, y, 20, 0xffffff, 0.9); }
        else if (q < 1 && t > 0) { const n = Math.floor(q * 6); for (let j = 0; j < 6; j++) g.rect(R(x) - 11 + j * 4, R(y) + 17, 3, 2, j < n ? GOLD : 0x2a3058); }
      }
      return;
    }
    case BLOOM: {
      if (!m || t > z.d) return;
      const late = z.d - t < 1.7;
      if (!top) {
        const f = ease.outCubic(k);
        for (let i = 0; i < PC * PR; i++) {
          if (!isBed(i)) continue;
          const [x, y] = plotAt(z, i), h = R(12 * f), X = R(x), Y = R(y), bl = m[2 + i];
          g.rect(X - h, Y - h, h * 2, h * 2, bl ? 0x2a6a58 : 0x2c2038);
          g.rect(X - h + 1, Y - h + 1, h * 2 - 2, h * 2 - 2, bl ? 0x164a44 : 0x4a3448);
          if (!bl) { for (let j = 0; j < 3; j++) g.rect(X - h + 3, Y - h + 5 + j * 7, h * 2 - 6, 2, 0x38283c); g.rect(X - h, Y - h, h * 2, 1, late && blink ? RED : 0x7a6488); }
          else { g.glow(x, y, 18, ROSE, 0.3); flower(g, x, y, 10, 5, i % 3 === 0 ? 0xff8ac0 : i % 3 === 1 ? 0xffc05a : 0x8aa8ff, i * 1.3); }
        }
        return;
      }
      // how many are in bloom, how many it takes
      const w = 46, X = R(px - w / 2), Y = R(py - 33);
      g.rect(X - 2, Y - 2, w + 4, 9, INK);
      g.rect(X, Y, w, 5, 0x3a3058);
      g.rect(X, Y, R((w * Math.min(m[0], z.n)) / z.n), 5, ROSE);
      for (let i = 1; i < z.n; i++) g.rect(X + R((w * i) / z.n), Y, 1, 5, INK, 0.7);
      if (t > 0) bar(g, px, py - 22, w, 1 - t / z.d, late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case FIGURE: {
      if (t > z.d) return;
      const r = clamp(Math.floor(t / z.v), 0, turns(z) - 1), f = t < 0 ? 0 : (t - r * z.v) / z.v, late = f > 0.72, F = figure(z, r), q = missingOne(z, r);
      if (!top) {
        dark(g, px, py, 0x060a28, 0.42 * k);
        return;
      }
      if (t < 0) return;
      {
        const on = clamp(f * 7, 0, 1);
        for (let i = 0; i + 1 < F.length; i++) if (i !== q && i + 1 !== q) { g.beam(z.x + F[i][0], z.y + F[i][1], z.x + F[i + 1][0], z.y + F[i + 1][1], 3.5, INK, on); g.line(z.x + F[i][0], z.y + F[i][1], z.x + F[i + 1][0], z.y + F[i + 1][1], 0xa8c4ff, on); }
        F.forEach(([x, y], i) => { if (i === q) return; g.glow(z.x + x, z.y + y, 26, SKY, 0.6 * on); gem(g, z.x + x, z.y + y, 10 * on, 0x8ac8ff, i); });
        if (!r && f > 0.5) { g.ring(z.x + F[q][0], z.y + F[q][1], FIG_R, 2, blink ? 0xffffff : GREEN, 0.8); }
      }
      // the whole of it, on a small chart over the cube
      const W = 74, H = 56, X = R(px - W / 2), Y = R(py - 84);
      g.rect(X - 2, Y - 2, W + 4, H + 4, GOLD);
      g.rect(X - 1, Y - 1, W + 2, H + 2, INK);
      g.rect(X, Y, W, H, 0x182258);
      const P = (i: number): [number, number] => [X + W / 2 + F[i][0] * 0.34, Y + H / 2 + F[i][1] * 0.33];
      for (let i = 0; i + 1 < F.length; i++) g.line(...P(i), ...P(i + 1), 0x8aa4f0);
      g.rect(R(X + W / 2) - 2, R(Y + H / 2) - 2, 4, 4, 0x3a4a90);
      F.forEach((_, i) => { const [x, y] = P(i), hot = i === q; if (hot) g.rect(R(x) - 4, R(y) - 4, 9, 9, blink || !late ? GREEN : 0xffffff, 0.35 + 0.35 * Math.sin(clock * 9) ** 2); g.rect(R(x) - 1, R(y) - 1, 3, 3, hot ? GREEN : 0xffffff); });
      bar(g, px, py - 22, 30, 1 - f, late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case INVERT: {
      if (!m) return;
      if (!top) {
        const a = t < 0 ? k * 0.3 : 0.3 * clamp((z.d - t) / 0.3, 0, 1);
        if (t > z.d) return;
        dark(g, px, py, 0x0a3a6a, a);
        // rings on the water that the world hangs from
        for (let i = 0; i < 4; i++) g.ring(px, py + 6, 14 + ((clock * 0.5 + i / 4) % 1) * 90, 1, SKY, (1 - ((clock * 0.5 + i / 4) % 1)) * a * 2, 0.5);
        for (let i = 0; i < z.n; i++) { const q = (t - 0.5 - i * z.v) / TUMBLE_LEAD; if (q >= 0 && q < 1) for (const o of [0, 2]) mark(g, m[2 + i * 4 + o], m[3 + i * 4 + o], TUMBLE, q, blink); }
        return;
      }
      if (t > z.d) return;
      for (let i = 0; i < z.n; i++) { const q = (t - 0.5 - i * z.v) / TUMBLE_LEAD; if (q >= 0.5 && q < 1) for (const o of [0, 2]) falling(g, m[2 + i * 4 + o], m[3 + i * 4 + o], (q - 0.5) * 2, SKY); }
      // two arrows that point opposite ways
      const X = R(px), Y = R(py - 25), c = t < 0 && blink ? 0xffffff : SKY;
      for (const s of [-1, 1]) {
        g.rect(X - 11, Y + s * 3 - 2, 22, 4, INK);
        g.tri(X + s * 15, Y + s * 3, X + s * 7, Y + s * 3 - 5, X + s * 7, Y + s * 3 + 5, INK);
        g.rect(X - 9, Y + s * 3 - 1, 18, 2, s > 0 ? c : ROSE);
        g.tri(X + s * 13, Y + s * 3, X + s * 8, Y + s * 3 - 3.4, X + s * 8, Y + s * 3 + 3.4, s > 0 ? c : ROSE);
      }
      return;
    }
    case GAZE: {
      if (!m || t > z.d || Math.hypot(px - z.x, py - z.y) > NEAR + 30) return;
      if (!top) { dark(g, px, py, 0x080a26, 0.32 * k); return; }
      for (let i = 0; i < z.n; i++) {
        const o = 1 + i * 4, x = m[o], y = m[o + 1], held = m[o + 3] > 0, d = Math.hypot(px - x, py - y), c = held ? 0x7a88b0 : 0xff6a8a;
        g.ellipse(x, y + 12, 9, 3, 0x000000, 0.3, true);
        if (!held && t > 0) { g.glow(x, y, 30, 0xff4a70, 0.55 + 0.2 * Math.sin(clock * 12 + i)); const a = Math.atan2(py - y, px - x); for (let j = 1; j < 4; j++) gem(g, x - Math.cos(a) * j * 8, y - Math.sin(a) * j * 8, 7 - j * 1.6, 0xff6a8a, clock * 3, 0.5 - j * 0.12); }
        gem(g, x, y, 12 * k, c, held ? 0.4 : clock * 3);
        if (held) { g.ring(x, y, 13, 1.5, 0xc8dcff, 0.9); if (d < 60) g.rect(R(x) - 3, R(y) - 20, 2, 5, 0xffffff), g.rect(R(x) + 1, R(y) - 20, 2, 5, 0xffffff); }
      }
      return;
    }
    case ROOM: {
      if (!m || t > z.d) return;
      const i = clamp(Math.floor(t / z.v), 0, beats(z) - 1), f = t < 0 ? 0 : clamp((t - i * z.v) / z.v, 0, 1), H = haloAt(z, i) * (t < 0 ? k : 1), late = f > 0.65;
      let bad = false;
      for (let j = 0; j < z.n; j++) { const [x, y] = driftAt(z, j); if (Math.hypot(x - px, y - py) < H) bad = true; }
      if (!top) {
        dark(g, px, py, 0x080a28, 0.3 * k);
        g.disc(px, py, H, bad ? RED : GREEN, 0.16, true);
        g.ring(px, py, H * f, 1, bad ? RED : GREEN, 0.7);
        g.ring(px, py, H, 2, late && blink ? 0xffffff : bad ? 0xff5464 : GREEN);
        if (i + 1 < beats(z) && t > 0) g.ring(px, py, haloAt(z, i + 1), 1, 0xc8d8ff, 0.25);
        return;
      }
      for (let j = 0; j < z.n; j++) {
        const [x, y] = driftAt(z, j), [u, v] = driftAt(z, j, t + 0.7), inn = Math.hypot(x - px, y - py) < H, c = inn ? 0xff5a78 : 0xffd878;
        dotted(g, x, y, x + (u - x) * 1.6, y + (v - y) * 1.6, c, 0.6, clock);
        g.glow(x, y, 24, c, 0.6);
        gem(g, x, y, 9 * k, c, clock * 0.8 + j);
      }
      return;
    }
    case SEEK: {
      if (!m || t > z.d) return;
      const r = clamp(Math.floor(t / z.v), 0, turns(z) - 1), f = t < 0 ? 0 : (t - r * z.v) / z.v, [x, y] = hidden(z, r), w = t < 0 ? 0 : warmer(Math.hypot(px - x, py - y)), got = m[1] === r, late = f > 0.65, c = w > 0.8 ? 0xffffff : w > 0.55 ? GOLD : w > 0.3 ? 0xff9a6a : 0x6a8aff;
      if (!top) {
        dark(g, px, py, 0x04061c, 0.62 * k);
        if (got) { g.glow(x, y, 50, GOLD, 0.8); gem(g, x, y, 13, GOLD, clock); return; }
        g.glow(px, py, 30 + w * 70, c, 0.35 + w * 0.7);
        g.disc(px, py, 16 + w * 26, c, 0.05 + w * 0.14, true);
        g.ring(px, py, 16 + ((clock * (1 + w * 4)) % 1) * (14 + w * 34), 1.5, c, 0.7);
        return;
      }
      if (got || t < 0) return;
      const n = 8, X = R(px - n * 2.5), Y = R(py - 32);
      g.rect(X - 2, Y - 2, n * 5 + 3, 9, INK);
      for (let i = 0; i < n; i++) g.rect(X + i * 5, Y, 4, 5, i < Math.ceil(w * n) ? c : 0x2a3058);
      bar(g, px, py - 22, n * 5 - 1, 1 - f, late ? (blink ? 0xffffff : RED) : SKY);
      return;
    }
    // ---- the lesser foes' ----
    case DEW: {
      const q = k;
      if (!top) {
        if (t < 0) {
          mark(g, z.x, z.y, 14, q, blink);
          for (let i = 0; i < 4; i++) { const a = Q / 2 + i * Q; g.line(z.x + Math.cos(a) * 14, z.y + Math.sin(a) * 14, z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v, RED, 0.35 + q * 0.4); }
        }
        return;
      }
      if (t < 0) { const h = Math.sin(q * Math.PI) * 54, x = z.x + Math.cos(z.a) * z.n * (1 - q), y = z.y + Math.sin(z.a) * z.n * (1 - q) - h; g.glow(x, y, 18, z.c, 0.6); g.disc(x, y, 6.5, INK); g.disc(x, y, 5, z.c); g.disc(x - 1.4, y - 1.6, 1.8, 0xffffff); return; }
      if (t > z.d || !m) return;
      for (let i = 0; i < 4; i++) if (!m[1 + i]) { const a = Q / 2 + i * Q, s = beadK(z), x = z.x + Math.cos(a) * beadAt(z), y = z.y + Math.sin(a) * beadAt(z); g.glow(x, y, 12, z.c, 0.6 * s); if (s < 1) g.ellipse(x, y + 2, 4 + 3 * (1 - s), 2, z.c, 0.35 * s, true); g.disc(x, y, 5 * s, INK); g.disc(x, y, 3.6 * s, z.c); if (s > 0.6) g.disc(x - 1, y - 1, 1.2, 0xffffff); }
      return;
    }
    case CREEP: {
      if (!m || top) return;
      const f = clamp(t / 0.12, 0, 1), away = clamp((t - z.d) / 0.3, 0, 1), n = m.length, soon = z.t > z.w - 0.3;
      for (let i = 2; i + 3 < n; i += 2) {
        const w = 5 - (i / n) * 2;
        g.beam(m[i], m[i + 1], m[i + 2], m[i + 3], w + 3, INK, 1 - away);
        if (t < 0) g.beam(m[i], m[i + 1], m[i + 2], m[i + 3], 22, RED, soon ? 0.26 : 0.13);
      }
      for (let i = 2; i + 3 < n; i += 2) {
        const w = 5 - (i / n) * 2, a = Math.atan2(m[i + 3] - m[i + 1], m[i + 2] - m[i]), s = i & 2 ? 1 : -1;
        g.beam(m[i], m[i + 1], m[i + 2], m[i + 3], w, soon && blink && t < 0 ? 0xffffff : (i >> 1) & 1 ? LEAF : 0x2c9a78, 1 - away);
        if (t >= 0) leaf(g, m[i + 2], m[i + 3], a + s * 1.25, 14 * f * (1 - away), 3.4, 0xff6a9a);
        else if (i % 4 === 0) leaf(g, m[i + 2], m[i + 3], a + s * 0.9, 7, 2.2, LEAF);
      }
      if (t < 0) { g.glow(m[n - 2], m[n - 1], 16, z.c, 0.7); gem(g, m[n - 2], m[n - 1], 6, z.c, clock * 4); }
      return;
    }
    case BOLAS: {
      if (!m || m[0]) return;
      if (!top) { if (t < 0) band(g, z.x, z.y, z.a, 8, BOLAS_SEEN, SPAN_W, k, blink); return; }
      if (t > z.d) return;
      const [ax, ay, bx, by] = bolasAt(z);
      g.beam(ax, ay, bx, by, 3.5, INK);
      g.beam(ax, ay, bx, by, 1.5, 0xffffff);
      g.glowLine(ax, ay, bx, by, 10, z.c, 0.5);
      gem(g, ax, ay, 7, z.c, clock * 6);
      gem(g, bx, by, 7, SKY, -clock * 6);
      return;
    }
    case SWEEP: {
      if (top) return;
      const s = z.n < 0 ? -1 : 1, a0 = z.a - s * 0.95, n = 12;
      if (t < 0) {
        const pts = [z.x, z.y];
        for (let i = 0; i <= n; i++) { const a = a0 + (s * 1.9 * i) / n; pts.push(z.x + Math.cos(a) * REACH, z.y + Math.sin(a) * REACH); }
        g.poly(pts, RED, 0.1 + k * 0.2, true);
        const hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
        for (let i = 1; i < n + 1; i++) g.line(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], hot, 0.9);
        for (const a of [a0, a0 + s * 1.9]) g.line(z.x, z.y, z.x + Math.cos(a) * REACH, z.y + Math.sin(a) * REACH, hot, 0.6);
        // where it begins
        g.quad(z.x, z.y, a0, 0, -2, REACH * k, 4, 0xffffff, 0.6);
        return;
      }
      const A = shadowAt(z), fade = 1 - clamp((t - z.d) / 0.2, 0, 1);
      // the shadow itself, long and drawn to a point, and two paler ones behind it
      for (let i = 2; i >= 0; i--) {
        const a = A - s * i * 0.2, c = Math.cos(a), v = Math.sin(a), L = REACH * (1 - i * 0.05), o = 8 - i * 1.5;
        g.poly([z.x, z.y, z.x + c * L * 0.7 - v * o, z.y + v * L * 0.7 + c * o, z.x + c * L, z.y + v * L, z.x + c * L * 0.7 + v * o, z.y + v * L * 0.7 - c * o], i ? z.c : 0xe8dcff, (i ? 0.42 - i * 0.12 : 0.95) * fade, true);
      }
      return;
    }
    case HEDGE: {
      if (!m || m[0] > 1) return;
      const c = Math.cos(z.a), s = Math.sin(z.a);
      if (!top) {
        if (t < 0) { band(g, z.x, z.y, z.a, 0, z.v * z.d, z.n, k, blink); for (let i = 1; i < 4; i++) { const q = i * z.v * z.d * 0.27; g.tri(z.x + c * (q + 6), z.y + s * (q + 6), z.x + c * q - s * 6, z.y + s * q + c * 6, z.x + c * q + s * 6, z.y + s * q - c * 6, 0xff5464, 0.7); } }
        return;
      }
      if (t > z.d + 0.2) return;
      // a row of clipped blocks, each with a flower in it
      const [x, y] = hedgeAt(z, t), up = t < 0 ? k : 1 - clamp((t - z.d) / 0.2, 0, 1), n = Math.max(3, Math.round(z.n / 7)), w = (z.n * 2) / n, h = 17 * up;
      const cells = Array.from({ length: n }, (_, i) => { const o = (i + 0.5) * w - z.n; return [x - s * o, y + c * o, i]; }).sort((p, q) => p[1] - q[1]);
      for (const [u, v] of cells) g.rect(R(u - w / 2) - 2, R(v - h) - 1, R(w) + 4, R(h) + 8, INK);
      for (const [u, v, i] of cells) {
        const X = R(u - w / 2), Y = R(v - h), W = R(w), H = R(h) + 6;
        g.rect(X, Y, W, H, LEAFD);
        g.rect(X, Y, W, Math.min(H, 7), LEAF);
        g.rect(X, Y, W, 1, 0x8af0c0);
        for (let j = 0; j < 4; j++) g.rect(X + ((j * 5 + i * 3) % (W - 2)), Y + 3 + j * 4, 2, 2, j & 1 ? 0x2c9a78 : 0x5cd0a0);
        if (h > 9) { const fx = R(u), fy = R(v - h + 9), fc = i % 3 === 0 ? 0xff8ac0 : i % 3 === 1 ? 0xffd070 : 0xc8d8ff; g.rect(fx - 1, fy - 3, 2, 6, fc); g.rect(fx - 3, fy - 1, 6, 2, fc); g.rect(fx - 1, fy - 1, 2, 2, 0xffffff); }
      }
    }
  }
}
const SPAN_W = 20;
