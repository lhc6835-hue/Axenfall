// What the counter looks like. First a cabinet: a stepped frame of neon with lamps down its sides and one big number.
// Then the frame is in pieces and the number is torn in two colours. In the end only the bars are left, white-hot, in
// front of rings made of their own kind. Everything lies and turns in one plane.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { shown, type Look } from './boss';
import { SEG, bar, digit, isLit } from './digits';
import type { Enemy } from './enemies';
import { drawSign } from './tricks';
import {
  BARS, BIRTH, CLOSE, CYAN, FALL, GOLD, HOT, LAST, OPENS, PINK, POPS, ROLL, SHIFT, SHUT, VIOLET, hueAt, numberOf, windUp,
} from './zero';

const INK = 0x07060e, L = 23, TH = 4;

/** the marks of the three that guarded it: a piece, a way in, a seven */
export const MARK_C = [0xb08aff, 0x5af0c0, 0xffc840];
export function drawMark(g: Gfx, i: number, x: number, y: number, r: number, turn = 0, lit = 0) {
  const s = Math.max(1, Math.round(r / 3.5)), X = Math.round(x), Y = Math.round(y), c = MARK_C[i];
  if (lit) g.glow(x, y, r * 2.4, c, lit);
  g.quad(x, y, turn, -r - 2, -r - 2, r * 2 + 4, r * 2 + 4, INK);
  g.quad(x, y, turn, -r - 1, -r - 1, r * 2 + 2, r * 2 + 2, mix(c, 0x000000, 0.55));
  if (i === 2) return drawSign(g, x, y, 0, s, 0xfff0b0);
  const A = i ? ['#######', '......#', '#####.#', '#...#.#', '#.###.#', '#.....#', '#######'] : ['.......', '..###..', '..###..', '#######', '#######', '#######', '.......'];
  A.forEach((row, v) => { for (let u = 0; u < 7; u++) if (row[u] === '#') g.rect(X + Math.round((u - 3.5) * s), Y + Math.round((v - 3.5) * s), s, s, c); });
}

/** where bar i is and how it lies, from the middle of the body; null while it is not there */
function pose(e: Enemy, i: number, time: number, k: number): [number, number, number] | null {
  const [u, v, flat] = SEG[i], sc = e.scene(), t = e.t, a = flat ? 0 : TAU / 4;
  let x = u * L, y = v * L;
  if (sc === BIRTH) {
    const f = clamp((BARS[i] - t) / 0.32, 0, 1);
    if (f >= 1) return null;
    const q = f * f * 230, d = Math.hypot(u, v) || 1;
    return [x + (u / d) * q, y + (v / d) * q - (i === 6 ? q : 0), a + f * 3];
  }
  const apart = e.phase === 0 ? 0 : e.phase === 1 ? 1.5 + Math.sin(time * 2 + i) * 0.8 : 2.5 + Math.sin(time * 3 + i * 0.9) * 1.2;
  x += u * (apart * 2 + k * 5);
  y += v * (apart + k * 5);
  if (sc === SHIFT) {
    // everything flies out, hangs, and comes back
    const f = t < POPS ? 0 : Math.sin(clamp((t - POPS) / 1.3, 0, 1) * Math.PI);
    if (t < POPS) return [x + Math.sin(time * 70 + i * 2) * 2.5, y + Math.cos(time * 83 + i) * 1.5, a];
    const d = Math.hypot(u, v) || 1;
    return [x + (u / d) * f * 46, y + ((i === 6 ? 0.01 : v) / d) * f * 40, a + f * (i & 1 ? 2.4 : -2.4)];
  }
  if (sc === FALL) {
    const q = clamp((t - LAST[3] - 0.15 - i * 0.07) / 0.5, 0, 1);
    if (t > CLOSE) return null;
    return [x * (1 + q * 0.1), y, a];
  }
  if (e.state === 'strike' && e.pattern === 0) { const b = Math.max(0, Math.sin(time * 7.4)) ** 4; return [x * (1 + b * 0.12), y * (1 + b * 0.1), a]; }
  return [x, y, a];
}

/** a ring of marks like those of a clock; `f` of them lit */
function ticks(g: Gfx, x: number, y: number, R: number, n: number, len: number, f: number, turn: number, c: number, off: number, a = 1) {
  for (let i = 0; i < n; i++) {
    const q = -TAU / 4 + turn + (i * TAU) / n, l = i % 5 ? len : len * 1.9, on = i / n < f, cs = Math.cos(q), s = Math.sin(q);
    g.line(x + cs * R, y + s * R, x + cs * (R + l), y + s * (R + l), on ? c : off, a);
    if (!(i % 5)) g.line(x + cs * R - s, y + s * R + cs, x + cs * (R + l) - s, y + s * (R + l) + cs, on ? c : off, a);
  }
}

/** the cabinet's outline: stepped at every corner; d is how far it is pushed out */
function plate(g: Gfx, x: number, y: number, w: number, h: number, c: number) {
  const X = Math.round(x), Y = Math.round(y), W = Math.round(w), H = Math.round(h);
  g.rect(X - W, Y - H + 8, W * 2, H * 2 - 16, c);
  g.rect(X - W + 4, Y - H + 4, W * 2 - 8, H * 2 - 8, c);
  g.rect(X - W + 8, Y - H, W * 2 - 16, H * 2, c);
}

export function drawZero(g: Gfx, e: Enemy, time: number) {
  const sc = e.scene(), t = e.t, ph = e.phase, k = windUp(e), n = numberOf(e, time), look: Look = { flash: e.flash > 0, stun: e.state === 'stun', outline: INK };
  if (sc === FALL && t > CLOSE) return;
  const jolt = sc === FALL ? 1.5 : sc === SHIFT && t < POPS ? 3 : k * 1.5 + (e.jolt > 0 ? e.jolt : 0);
  const x = e.x + (jolt ? Math.sin(time * 91) * jolt : 0), y = e.y - 6 + (jolt ? Math.cos(time * 77) * jolt * 0.6 : 0) + (sc ? 0 : Math.sin(time * 1.7) * 2);
  // the look belongs to the act before until it has burst
  const act = sc === SHIFT && t < POPS ? ph - 1 : ph, hue = hueAt(act), beat = 0.5 + 0.5 * Math.sin(time * 4.6);
  const frac = clamp((e.hp / e.max) * 10 - (Math.ceil((e.hp / e.max) * 10) - 1), 0, 1);
  const born = sc === BIRTH ? clamp((t - SHUT + 0.3) / 0.3, 0, 1) : 1, open = sc === BIRTH ? ease.outCubic(clamp((t - ROLL) / (OPENS - ROLL), 0, 1)) : 1;
  const col = (c: number) => shown(c, look);
  if (sc !== BIRTH || t > SHUT) g.glow(x, y, 96, hue, (0.16 + beat * 0.05 + k * 0.3) * open);

  // ---- behind the number
  if (act < 2) {
    ticks(g, x, y, 57, 60, 3, sc === BIRTH ? open : frac, 0, col(hue), 0x2a2352, born);
    ticks(g, x, y, 50, 30, 1.4, 1, -time * 0.12, col(mix(hue, 0x201850, 0.45)), 0, born);
  } else {
    // two rings of bars laid end to end, turning against each other like the works of a clock
    const f = sc === SHIFT ? ease.outCubic(clamp((t - POPS) / 1.4, 0, 1)) : 1;
    for (const [m, R0, th, dir, c] of [[12, 66, 4.2, 1, HOT], [8, 49, 3, -1, GOLD]] as const) {
      const R = R0 + (1 - f) * 70 + k * 6 + Math.sin(time * 2.2 + m) * 1.2, half = (Math.tan(Math.PI / m) * R) * (0.9 - k * 0.12);
      for (let i = 0; i < m; i++) {
        const a = dir * time * 0.2 + (i * TAU) / m, run = Math.max(0, Math.cos((i / m) * TAU * 2 - time * 3 * dir)) ** 4, cx = x + Math.cos(a) * R, cy = y + Math.sin(a) * R;
        bar(g, cx, cy, a + TAU / 4, half + 1.5, th + 1.6, INK);
        bar(g, cx, cy, a + TAU / 4, half, th, col(mix(c, 0xffffff, run * 0.75)));
        bar(g, cx, cy, a + TAU / 4, half - 4, th * 0.35, col(mix(c, 0xffffff, 0.65)));
        g.glow(cx, cy, 16, c, 0.12 + run * 0.35);
      }
    }
    ticks(g, x, y, 78 + (1 - f) * 60, 60, 3, frac, 0, col(GOLD), 0x4a2030);
  }

  // ---- the cabinet
  if (act === 0 && born > 0) {
    const out = (1 - born) * 60, W = 29, H = 42;
    for (const s of out > 0.5 ? [-1, 1] : [0]) {
      const X = x + s * out;
      plate(g, X, y, W + 6, H + 6, look.outline);
      plate(g, X, y, W + 5, H + 5, col(0xf4f0ff));
      plate(g, X, y, W + 4, H + 4, col(VIOLET));
      plate(g, X, y, W + 1, H + 1, col(0x2c1c7a));
      plate(g, X, y, W, H, col(0x0d0a24));
    }
    // steps above and below, a jewel in each
    for (const s of [-1, 1]) {
      const Y = y + s * (H + 10 + out);
      g.rect(Math.round(x - 15), Math.round(Y - 5), 30, 10, INK); g.rect(Math.round(x - 14), Math.round(Y - 4), 28, 8, col(VIOLET)); g.rect(Math.round(x - 14), Math.round(Y - 4), 28, 1, col(0xf4f0ff));
      g.quad(x, Y + s * 5, TAU / 8, -6.5, -6.5, 13, 13, INK); g.quad(x, Y + s * 5, TAU / 8, -5, -5, 10, 10, col(GOLD)); g.quad(x, Y + s * 5, TAU / 8, -2, -2, 4, 4, 0xffffff);
      g.glow(x, Y + s * 5, 18, GOLD, 0.35 + beat * 0.2);
    }
    // lamps running up both sides
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const on = (((i + Math.floor(time * 7)) % 4) + 4) % 4 === 0 || k > 0.6, X = Math.round(x + s * (W + 13 + out)), Y = Math.round(y + (i - 3) * 10);
      g.rect(X - 3, Y - 4, 6, 8, INK);
      g.rect(X - 2, Y - 3, 4, 6, col(on ? 0xffffff : i & 1 ? 0x6a2a7a : 0x24507a));
      if (on) g.glow(X, Y, 11, i & 1 ? PINK : CYAN, 0.5);
    }
  } else if (act === 1) {
    // its corners, adrift
    const f = sc === SHIFT ? ease.outCubic(clamp((t - POPS) / 1.6, 0, 1)) : 1, o = 6 + Math.sin(time * 1.6) * 2 + k * 4;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const X = x + sx * (30 + o * f), Y = y + sy * (40 + o * f), r = Math.sin(time * 1.1 + sx + sy * 2) * 0.12 * f;
      g.quad(X, Y, r, sx < 0 ? -5 : -15, sy < 0 ? -5 : -3, 20, 8, INK); g.quad(X, Y, r, sx < 0 ? -5 : -3, sy < 0 ? -5 : -19, 8, 24, INK);
      g.quad(X, Y, r, sx < 0 ? -4 : -14, sy < 0 ? -4 : -2, 18, 6, col(VIOLET)); g.quad(X, Y, r, sx < 0 ? -4 : -2, sy < 0 ? -4 : -18, 6, 22, col(VIOLET));
      g.quad(X, Y, r, sx < 0 ? -4 : -14, sy < 0 ? -4 : -2, 18, 1, col(0xf4f0ff));
    }
    // small counters that lost their machine
    for (let i = 0; i < 6; i++) {
      const a = time * 0.55 + (i * TAU) / 6, R = 76 * f + k * 5, X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R * 0.94, c = i & 1 ? CYAN : PINK;
      g.rect(Math.round(X) - 7, Math.round(Y) - 9, 14, 18, INK); g.rect(Math.round(X) - 6, Math.round(Y) - 8, 12, 16, col(mix(c, 0x100828, 0.4))); g.rect(Math.round(X) - 5, Math.round(Y) - 7, 10, 14, 0x0d0a24);
      digit(g, Math.round(X), Math.round(Y), (Math.floor(time * 3 + i * 3.7) % 10 + 10) % 10, 5, 0.9, col(c));
      g.glow(X, Y, 14, c, 0.25);
    }
  }

  // ---- the number
  const hot = act === 2 ? 0xfff4d8 : 0xffffff, white = Math.max(k * 0.6, sc === SHIFT && t > POPS ? clamp(1 - (t - POPS) * 1.4, 0, 1) : 0, sc === FALL ? Math.max(...LAST.map((T) => clamp(1 - Math.abs(t - T - 0.06) / 0.16, 0, 1))) : 0);
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < 7; i++) {
      const q = pose(e, i, time, k);
      if (!q) continue;
      const on = isLit(n, i), X = x + q[0], Y = y + q[1], c = mix(hue, hot, 0.28 + white * 0.72), half = L / 2 - 0.5;
      if (pass === 0) {
        bar(g, X, Y, q[2], half + 2, TH + 1.8, INK);
        // torn: one colour to the left, one to the right
        if (act === 1 && on) { const o = 2.5 + Math.max(0, Math.sin(time * 9)) ** 8 * 6; bar(g, X - o, Y, q[2], half, TH, CYAN, 0.55, true); bar(g, X + o, Y, q[2], half, TH, HOT, 0.45, true); }
      } else if (pass === 1) bar(g, X, Y, q[2], half, TH, col(on ? c : act === 2 ? 0x4a1c28 : 0x241c4e));
      else if (on) {
        bar(g, X, Y, q[2], half - 4, 1.4, col(0xffffff));
        g.glow(X, Y, 17, hue, 0.3 + white * 0.4 + beat * 0.08);
      }
    }
}
