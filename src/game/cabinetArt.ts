// The three machines as they stand in the hall: a cabinet seen straight on, its own game running on the screen, the
// mark of its master on top, and a lit pad before it to stand on.
import type { Gfx } from '../engine/gfx';
import { clamp, mix } from '../engine/math';
import { MARK_C } from './zeroArt';
import { drawSign } from './tricks';

const INK = 0x07060e;
const FALLS = [[0x38dcff, 0, 0, 1, 0, 2, 0, 3, 0], [0xffcc3c, 0, 0, 1, 0, 0, 1, 1, 1], [0xb45cff, 0, 0, 1, 0, 2, 0, 1, 1], [0xff4c6c, 0, 0, 0, 1, 1, 1, 2, 1]];
const MAZE = ['#############', '#...#.....#.#', '#.#.#.###.#.#', '#.#...#.....#', '#.#####.###.#', '#.......#...#', '#############'];
const TOUR = [[1, 1], [1, 5], [7, 5], [7, 3], [11, 3], [11, 5], [11, 3], [9, 3], [9, 1], [5, 1], [5, 3], [3, 3], [3, 1], [1, 1]];

/** the game on the screen, 26 by 20, its top left corner at X, Y */
function picture(g: Gfx, i: number, X: number, Y: number, t: number) {
  if (i === 0) {
    const n = Math.floor(t / 1.6), f = (t / 1.6) % 1, P = FALLS[n % 4], x = 1 + ((n * 7) % 4) * 2, y = Math.min(4, Math.floor(f * 7));
    for (let q = 1; q < 9; q += 2) g.rect(X + 1 + (x + P[q]) * 2, Y + 1 + (y + P[q + 1]) * 2, 2, 2, P[0]);
    for (let u = 0; u < 12; u++) for (let v = 0; v < 3; v++) if ((u * 5 + v * 3 + n) % 7 && (u + v * 2) % 5) g.rect(X + 1 + u * 2, Y + 13 + v * 2, 2, 2, mix(FALLS[(u + v) % 4][0], 0x000000, 0.35));
  } else if (i === 1) {
    MAZE.forEach((row, v) => { for (let u = 0; u < 13; u++) if (row[u] === '#') g.rect(X + u * 2, Y + 3 + v * 2, 2, 2, 0x2a5aa8); else if ((u + v) & 1) g.rect(X + u * 2 + 1, Y + 4 + v * 2, 1, 1, 0x9affd8); });
    const len = TOUR.slice(1).map(([a, b], k) => Math.abs(a - TOUR[k][0]) + Math.abs(b - TOUR[k][1])), all = len.reduce((a, b) => a + b, 0);
    for (const [lag, c] of [[0, 0xffe46a], [4, 0xff5a8a]]) {
      let s = ((t * 6 - lag) % all + all) % all, k = 0;
      while (s > len[k]) s -= len[k++];
      const [a, b] = TOUR[k], [e, h] = TOUR[k + 1];
      g.rect(X + Math.round((a + (Math.sign(e - a)) * s) * 2), Y + 3 + Math.round((b + Math.sign(h - b) * s) * 2), 2, 2, c);
    }
  } else {
    const tri = (v: number, m: number) => Math.abs((v % (m * 2)) - m);
    for (const [u, v, c] of [[7, 5, 0xff5a78], [17, 5, 0x4ab8ff], [12, 10, 0xffc840]]) { g.rect(X + u - 2, Y + v - 1, 5, 3, c); g.rect(X + u - 1, Y + v - 2, 3, 5, c); g.rect(X + u, Y + v, 1, 1, 0xffffff); }
    const up = Math.sin(t * 7) > 0.4 ? 1 : 0;
    g.rect(X + 6, Y + 17 - up, 5, 1, 0xffffff); g.rect(X + 15, Y + 17 - up, 5, 1, 0xffffff);
    g.rect(X + 1 + Math.round(tri(t * 21, 23)), Y + 1 + Math.round(tri(t * 15 + 5, 14)), 2, 2, 0xffffff);
  }
}

/** x, y: the middle of its foot; held: how far a coin is in (-1 nobody there); k: how solid it stands */
export function cabinet(g: Gfx, i: number, x: number, y: number, t: number, done: boolean, held: number, k: number) {
  const X = Math.round(x), c = done ? 0x4a4668 : MARK_C[i], dark = mix(c, 0x05040c, 0.62), pale = mix(c, 0xffffff, 0.55), on = held >= 0, beat = 0.5 + 0.5 * Math.sin(t * 3 + i * 2);
  // going, it sinks into the floor
  const H = 56, cut = Math.round((1 - k) * (H + 8)), Y = Math.round(y) + cut, end = Math.round(y);
  const R = (u: number, v: number, w: number, h: number, q: number) => { const top = Y - H + v, hh = Math.min(h, end - top); if (hh > 0) g.rect(X + u, top, w, hh, q); };
  g.ellipse(X, end, 25, 5, 0x000000, 0.5 * k, true);
  if (!done) {
    // the pad to stand on
    const P = end + 12, w = 19, a = (on ? 0.95 : 0.4 + beat * 0.3) * k;
    g.rectBlend(X - w, P - 8, w * 2, 17, c, a * 0.22);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.rect(X + sx * w - (sx > 0 ? 7 : 0), P + sy * 8, 7, 1, on ? 0xffffff : c, a); g.rect(X + sx * w - (sx > 0 ? 1 : 0), P + sy * 8 - (sy > 0 ? 4 : 0), 1, 5, on ? 0xffffff : c, a); }
    if (on) g.rect(X - w + 2, P + 5, Math.round((w * 2 - 4) * clamp(held, 0, 1)), 2, 0xffffff);
    g.glow(X, end - 30, 46, c, (0.3 + beat * 0.12 + (on ? 0.3 : 0)) * k);
  }
  // body
  R(-20, 3, 40, H - 3, INK); R(-18, 0, 36, 4, INK);
  R(-19, 4, 38, H - 5, dark); R(-19, 4, 3, H - 5, c); R(16, 4, 3, H - 5, c); R(-19, 4, 1, H - 5, pale);
  // the lit sign on top
  R(-17, 1, 34, 11, done ? 0x2a2740 : c); R(-17, 1, 34, 1, pale); R(-15, 3, 30, 7, INK);
  if (Y - H + 11 < end) {
    if (i === 2 && !done) drawSign(g, X, Y - H + 6, 0, 1, 0xfff0b0);
    else for (let q = -5; q <= 5; q++) if (!done && ((q + Math.floor(t * 5)) % 3)) R(q * 2 + (q > 0 ? 1 : 0), 6, 1, 1, i ? 0x9affd8 : 0xe0d0ff);
    if (i === 0 && !done) { R(-1, 4, 2, 2, pale); R(-3, 6, 6, 2, pale); }
    if (i === 1 && !done) { R(-3, 4, 6, 1, pale); R(2, 4, 1, 5, pale); R(-3, 8, 6, 1, pale); R(-3, 6, 1, 3, pale); }
  }
  // the screen in its hood
  R(-15, 13, 30, 23, INK); R(-14, 14, 28, 22, done ? 0x14121f : mix(c, 0x05040c, 0.78));
  if (!done && Y - H + 36 <= end) picture(g, i, X - 13, Y - H + 15, t);
  else if (done) { for (let q = 0; q < 6; q++) R(-9 + q * 3, 21 + (q < 2 ? q * 3 : 6 - (q - 2) * 3 + 0), 3, 3, 0x6affa8); }
  // the deck: a stick and two buttons
  R(-18, 37, 36, 6, INK); R(-17, 37, 34, 5, mix(c, 0x05040c, 0.35)); R(-17, 37, 34, 1, pale);
  R(-9, 35, 2, 4, 0x8a86a8); R(-10, 33, 4, 3, done ? 0x6a6688 : 0xff5a6a); R(3, 38, 3, 2, done ? 0x6a6688 : 0xffe46a); R(8, 38, 3, 2, done ? 0x6a6688 : 0x6affa8);
  // the coin door
  R(-8, 45, 16, 9, INK); R(-7, 46, 14, 7, mix(dark, 0x000000, 0.3)); R(-4, 48, 2, 3, on ? 0xffffff : done ? 0x4a4668 : 0xffd060); R(2, 48, 2, 3, on ? 0xffffff : done ? 0x4a4668 : 0xffd060);
}
