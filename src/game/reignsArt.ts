// How the blows of reigns.ts look: their marks on the ground, a shade that does it again, cold fire on its way home, ink that
// writes and strikes, a tome, shelves, and all that burns in the demon lord's hall. The bodies are moved in keepArt.ts.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, lerp, mix } from '../engine/math';
import { noted, type P2 } from './blows';
import { RED, VIOLET, marks, sweep } from './blowsArt';
import { blow, edge } from './figures';
import {
  BREW, BREW_R, BURST, BURST_R, CURTAIN, DIVE, DOMINO, DOT_R, DRAKE, DRAKE_T, DRAKE_W, ECHO, ECHO_AT, ECHO_D, ECHO_HALF, EMBER, FLIPS, HAND, HAND_R, HARVEST, HEAVE, HEAVE_A, HEAVE_D, HEAVE_R, HELL, HELL_R, HELL_R0, HOME_D, JUDGE, JUDGE_W, LOCK, PARTS, PIKE, PIKE_W, PRESS, PRESS_D, PRESS_HALF, PRESS_R,
  REEL, REEL_R, RIDE, RIDE_D, RIDE_W, RIP, RIP_HALF, RIP_R, SCOOP, SCOOP_L, SCOOP_W, SHELF_W, STROKE, STROKE_D, STROKE_W, SUN, SUN_R, SUN_W, SURGE_D, SURGE_V, TEAR_R, TOME, TOME_H, TOME_W, VEIL_FROM, VEIL_W, brewAt, drakeAt, echoAt, echoDir, emberAt, flipSide, heaveAt, homeAt, pressAt, rideA, shelfT, tearT, veilAt,
} from './reigns';
import type { Zone } from './zones';

const Q = Math.PI / 2, COLD = 0xb07aff, PALE = 0xf0e4ff, JADE = 0x5af0c8, INK = 0x123a44, INKL = 0x2a8a8c, GOLD = 0xffc850, WOOD = 0x7a4a3c, WOODL = 0xb07a58, BRIGHT = 0xfff0c0;
const shade = (g: Gfx, x: number, y: number, w: number, a = 0.4) => g.ellipse(x, y, w, w * 0.4, 0x120a18, a, true);
/** a tongue of fire: broad at its foot, its tip never still */
export function tongue(g: Gfx, x: number, y: number, h: number, w: number, i: number, clock: number, c: number, al = 1, hot = BRIGHT) {
  if (h < 1.5 || al <= 0) return;
  for (const [k, v, col] of [[1, 1, c], [0.64, 0.72, mix(c, hot, 0.6)], [0.3, 0.44, hot]] as const) {
    const q = Math.sin(clock * 13 + i * 2.3 + k * 2) * w * 0.34, W = w * k, H = h * v * (0.88 + 0.12 * Math.sin(clock * 19 + i * 1.7));
    g.poly([x - W, y, x - W * 0.78 + q * 0.3, y - H * 0.4, x + q, y - H, x + W * 0.72 + q * 0.4, y - H * 0.46, x + W, y, x, y + W * 0.4], col, al);
  }
}

/** many tongues that are one fire: all their rims first, then their bodies, then their hearts */
type Lick = [x: number, y: number, h: number, w: number, i: number];
function blaze(g: Gfx, L: Lick[], clock: number, c: number, al = 1, hot = BRIGHT) {
  const deep = mix(c, 0x3a0a28, 0.45), mid = mix(c, 0xffa050, 0.35);
  for (const [k, v, col, q] of [[1.25, 1.06, deep, 1], [1, 0.9, c, 1], [0.74, 0.62, mid, 1], [0.5, 0.34, hot, 0.85]] as const)
    for (const [x, y, h, w, i] of L) {
      if (h < 2) continue;
      const W = w * k, H = h * v * (0.86 + 0.14 * Math.sin(clock * 17 + i * 1.7)), b = Math.sin(clock * 12 + i * 2.3) * w * 0.5;
      g.poly([x - W, y, x - W * 0.94 + b * 0.2, y - H * 0.42, x - W * 0.3 + b * 0.7, y - H * 0.78, x + b, y - H, x + W * 0.42 + b * 0.6, y - H * 0.7, x + W * 0.95 + b * 0.2, y - H * 0.36, x + W, y, x, y + W * 0.42], col, al * q);
    }
}

export function drawReign(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const M = marks(g, z, clock), { k, t, c, s, blink } = M, m = z.mem, hue = z.c, out = clamp((z.d + 0.3 - t) / 0.35, 0, 1);
  if (!top && z.k <= DRAKE) noted(z, clock, px, py, z.k === ECHO ? 0.24 : z.k === RIDE ? RIDE_D : z.k === PIKE ? HEAVE + 0.25 : z.k === HARVEST ? REEL + 0.2 : z.k === TOME || z.k === HAND ? 0.3 : z.k === CURTAIN ? RIP + 0.25 : z.k === EMBER || z.k === HELL ? z.d : z.k === JUDGE ? 0.5 : z.k === SUN ? 0.35 : 0.2);
  const along = (u: number, v: number): P2 => [z.x + c * u - s * v, z.y + s * u + c * v];
  switch (z.k) {
    case ECHO: {
      const N = Math.abs(z.n);
      if (!top) {
        if (t < 0) return M.fan(z.x, z.y, z.a, 16, z.v, ECHO_HALF);
        const i = Math.floor(t / ECHO_AT) + 1; if (i <= N) M.fan(z.x, z.y, z.a, 16, z.v, ECHO_HALF, clamp((t - (i - 1) * ECHO_AT) / ECHO_AT, 0, 1));
        if (t > 0.05) knight(z.x, z.y, t);
      } else for (let i = 1; i <= N; i++) { const T = t - i * ECHO_AT; if (T > 0 && T < ECHO_D + 0.1) sweep(g, z.x, z.y, z.v * 0.42, z.v, echoAt(z, i, t - 0.09), echoAt(z, i), COLD, clamp((ECHO_D + 0.1 - T) / 0.1, 0, 1)); }
      return;
    }
    case RIDE: {
      if (top || t > RIDE_D) return;
      // a bow across the floor, chevrons running the way he will come
      const lo = Math.min(z.a, z.a + z.n), hi = Math.max(z.a, z.a + z.n), f = t < 0 ? k : 1, from = t > 0 ? rideA(z, t) : z.a, a1 = z.a + z.n, way = Math.sign(z.n);
      if (t < 0) g.arc(z.x, z.y, z.v, RIDE_W * 2, lo, hi, 0x000000, 0.2);
      const e = t < 0 ? z.a + z.n * f : a1; g.arc(z.x, z.y, z.v, RIDE_W * 2, Math.min(from, e), Math.max(from, e), RED, 0.24 + k * 0.16);
      for (const o of [-RIDE_W, RIDE_W]) g.arc(z.x, z.y, z.v + o, 1.8, Math.min(from, a1), Math.max(from, a1), M.hot(k), 0.95);
      const n = Math.max(2, Math.floor((Math.abs(z.n) * z.v) / 34)); for (let i = 0; i < n; i++) { const a = z.a + z.n * (((i + clock * 1.6) % n) / n); if ((a - from) * way < 0) continue; const d = a - (way * 9) / z.v, P = (b: number, r: number): P2 => [z.x + Math.cos(b) * r, z.y + Math.sin(b) * r]; g.poly([...P(d, z.v - 10), ...P(a, z.v), ...P(d, z.v + 10), ...P(d + (way * 5) / z.v, z.v)], 0xffd0d8, 0.65 * k); }
      return;
    }
    case PIKE: {
      if (!top) {
        if (t < 0) return M.lane(z.x, z.y, z.a, 18, z.v, PIKE_W);
        if (t < HEAVE) M.fan(z.x, z.y, z.a + (z.n * HEAVE_A) / 2, 20, HEAVE_R, HEAVE_A / 2, clamp(t / HEAVE, 0, 1));
        return;
      }
      if (t > -0.02 && t < 0.16) { const q = 1 - clamp(t / 0.16, 0, 1); for (const o of [-8, 0, 8]) g.glowLine(...along(40, o), ...along(z.v - Math.abs(o) * 2, o * 0.4), o ? 5 * q : 12 * q, o ? COLD : PALE, 0.7 * q); }
      const T = t - HEAVE; if (T > 0 && T < HEAVE_D + 0.12) { const q = clamp((HEAVE_D + 0.12 - T) / 0.12, 0, 1); sweep(g, z.x, z.y, HEAVE_R * 0.4, HEAVE_R, heaveAt(z, t - 0.1), heaveAt(z), COLD, q); }
      return;
    }
    case HARVEST: {
      const r = homeAt(z), Y = 0.9;
      if (!top) {
        if (t < 0) { g.arc(z.x, z.y, z.v - 10, 20, 0, TAU, VIOLET, 0.12 + k * 0.16); g.ring(z.x, z.y, z.v, 1.8, M.hot(k, VIOLET), 0.95, Y); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, q = (clock * 1.3) % 1, R = z.v - 14 - q * 34, P = (b: number, d: number): P2 => [z.x + Math.cos(b) * d, z.y + Math.sin(b) * d * Y]; g.poly([...P(a - 0.05, R + 8), ...P(a, R), ...P(a + 0.05, R + 8), ...P(a, R + 4)], 0xe0a0ff, k * (1 - q)); } return; }
        if (t < HOME_D) g.ring(z.x, z.y, r, 7, VIOLET, 0.5, Y);
        if (t < REEL && t > 0.2) M.spot(z.x, z.y, REEL_R, clamp((t - 0.2) / (REEL - 0.2), 0, 1));
        return;
      }
      if (t < 0) { for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, u = clamp(k * 1.4 - hash2(i, 3) * 0.4, 0, 1); tongue(g, z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v * Y, 26 * u, 5, i, clock, COLD, 0.9, PALE); } return; }
      if (t < HOME_D && r > 18) {
        const N = Math.max(14, Math.round((r * TAU) / 9)), L: Lick[] = [];
        for (let i = 0; i < N; i++) { const a = -Q + (i / N) * TAU, x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r * Y; if (i % 3 === 0) for (const [d, al] of [[28, 0.2], [14, 0.35]] as const) g.line(x + Math.cos(a) * d, y + Math.sin(a) * d * Y, x, y, COLD, al); L.push([x, y + 3, (17 + 13 * (r / z.v)) * (0.8 + hash2(i, 7) * 0.5 + Math.sin(clock * 6 + i * 0.8) * 0.16), 8, i]); }
        L.sort((a, b) => a[1] - b[1]); blaze(g, L, clock, COLD, 0.95, PALE);
        return;
      }
      if (t > REEL - 0.04 && t < REEL + 0.22) { const q = clamp((t - REEL + 0.04) / 0.18, 0, 1), a = z.a + z.n * TAU * ease.outCubic(q); sweep(g, z.x, z.y, REEL_R * 0.45, REEL_R + 4, a - z.n * 4.6 * (1 - q * 0.6), a, COLD, 1 - q * q); }
      return;
    }

    case STROKE: {
      if (!z.v) {
        if (!top) { if (t < 0) M.spot(z.x, z.y, DOT_R); else blot(z.x, z.y, DOT_R * 0.94 * ease.outBack(clamp(t / 0.12, 0, 1)), 5, out); return; }
        if (t < 0.02) { const f = clamp((t + 0.16) / 0.16, 0, 1), H = 96 - Math.sin(k * 3) * 4; shade(g, z.x, z.y, 10 + 14 * f); brush(z.x + 6 * (1 - f), z.y - H * (1 - f * f) - 4, 0.16 * (1 - f), 1.9, clamp(k * 3, 0, 1)); }
        else if (t < 0.4) brush(z.x + t * 40, z.y - 4 - t * 240, 0.2, 1.9, 1 - t / 0.4);
        return;
      }
      const f = clamp((t + 0.05) / STROKE_D, 0, 1), tip = lerp(-z.v, z.v, f) * z.n;
      if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, -z.v, z.v, STROKE_W); if (f > 0) ink(tip); return; }
      if (t < 0.3) { const [x, y] = along(f > 0 ? tip : -z.v * z.n * 0.8, 0), up = f > 0 ? clamp(t / 0.3, 0, 1) * 50 : 14 + Math.sin(clock * 9) * 3; brush(x, y - up, (c * z.n > 0 ? 1 : -1) * 0.5, 1.25, t > 0 ? 1 - t / 0.3 : clamp(k * 3, 0, 1)); }
      return;
    }
    case HAND: {
      const X0 = z.n, Y0 = z.v;
      if (!top) {
        blot(X0, Y0, 27 * ease.outCubic(clamp(z.t / 0.3, 0, 1)), 2, out);
        if (t < 0) M.spot(z.x, z.y, HAND_R); else if (t < SCOOP) M.lane(z.x, z.y, z.a, -26, SCOOP_L, SCOOP_W, clamp(t / SCOOP, 0, 1), VIOLET);
        else { for (let i = 0; i < 9; i++) blot(...along(-10 + i * 18, (hash2(i, 4) - 0.5) * 30), 7 + hash2(i, 6) * 9, i, out); }
        return;
      }
      // up out of the pool, over, down; back a little; and away along the floor
      const rise = ease.outBack(clamp(z.t / 0.42, 0, 1)), f = clamp((t + 0.13) / 0.13, 0, 1), back = clamp((t - 0.22) / 0.26, 0, 1), go = clamp((t - SCOOP + 0.02) / 0.15, 0, 1), melt = clamp((t - SCOOP - 0.16) / 0.26, 0, 1), H = 78 * rise;
      if (melt >= 1) return;
      const u = -20 * back + (SCOOP_L - 10) * ease.outCubic(go), [hx, hy] = t < 0 ? [lerp(X0 - c * 10, z.x, f * f), lerp(Y0 - H, z.y, f * f)] : along(u, 0), a = t < 0 ? lerp(-Q + c * 0.3, angNear(z.a, -Q), f) : z.a, curl = t < 0 ? 0.25 * (1 - f) + 0.12 : t < 0.2 ? 0 : lerp(0.5 * back, 0.75, go), S = (1.16 + (1 - f) * 0.12) * (1 - melt * 0.4);
      if (t < 0) shade(g, z.x, z.y, 12 + 16 * f);
      // the arm: a rope of ink from the pool to the wrist
      const [wx, wy] = [hx - Math.cos(a) * 17 * S, hy - Math.sin(a) * 17 * S], bx = t < 0 ? X0 : lerp(X0, wx, go * 0.75), by = t < 0 ? Y0 : lerp(Y0, wy, go * 0.75), n = 12, mx = (bx + wx) / 2 + Math.sin(clock * 5) * 4, my = (by + wy) / 2 - (t < 0 ? 18 * (1 - f) : 12 * (1 - go));
      const at = (q: number): P2 => [lerp(lerp(bx, mx, q), lerp(mx, wx, q), q), lerp(lerp(by, my, q), lerp(my, wy, q), q)];
      for (const [e, col] of [[2, edge(INK)], [0, INK], [-4.5, INKL]] as const) for (let i = 0; i <= n; i++) { const q = i / n, [x, y] = at(q), r = lerp(15, 9, q) * (1 - melt) + e + Math.sin(clock * 8 - i) * 0.8; if (r > 0.5) g.disc(x - (e < -1 ? 2 : 0), y - (e < -1 ? 2 : 0), r, col); }
      return palm(hx, hy, a, S, curl, 1 - melt);
    }
    case TOME: {
      const lie = t >= 0, f = clamp((k - 0.3) / 0.7, 0, 1);
      if (!top) {
        if (!lie) { M.lane(z.x, z.y, 0, -TOME_W, TOME_W, TOME_H); shade(g, z.x, z.y, 14 + 34 * f, 0.4); return; }
        FLIPS.forEach((T, i) => { const T0 = i ? FLIPS[i - 1] : 0; if (t > T0 && t < T) { const o = flipSide(z, i); M.lane(z.x, z.y, o > 0 ? 0 : Math.PI, TOME_W, TOME_W * 3, TOME_H, clamp((t - T0) / (T - T0), 0, 1), VIOLET); } });
        // the pages lie open under everybody's feet
        const f0 = clamp((t - FLIPS[0] + 0.02) * 50, 0, 1), f1 = clamp((t - FLIPS[1] + 0.02) * 50, 0, 1);
        cover(z.x, 0, 1, out); if (f0 > 0 || f1 > 0) sheet(z.x, 0, out); if (f0 > 0) { cover(z.x + flipSide(z, 0) * TOME_W * 2, 0, 1, out); sheet(z.x + flipSide(z, 0) * TOME_W * 2, 1, out); } if (f1 > 0) sheet(z.x + flipSide(z, 1) * TOME_W * 2, 2, out);
        if (!f0 && lie) closed(z.x, z.y - 5 * 1, 1, out);
        return;
      }
      if (!lie) { const h = 200 * (1 - f * f) + 2; if (f <= 0) return; for (const o of [-34, -12, 12, 34]) g.beam(z.x + o, z.y - h - 66, z.x + o, z.y - h - 30, 2.4, JADE, 0.5); return closed(z.x, z.y - h, 1, 1, Math.sin(k * 14) * 0.08 * (1 - f)); }
      // a cover, or a leaf, on its way over
      FLIPS.forEach((T, i) => {
        const q = clamp((t - T + 0.2) / 0.2, 0, 1); if (q <= 0 || q >= 1) return;
        const o = flipSide(z, i), hinge = z.x + o * TOME_W, a = ease.inQuad(q) * Math.PI, w = -Math.cos(a) * TOME_W * 2 * o, h = Math.sin(a) * 46, y0 = z.y - TOME_H, y1 = z.y + TOME_H, X = hinge + w;
        g.poly([hinge, y0, X, y0 - h, X, y1 - h, hinge, y1], edge(i ? 0xe8dcb8 : 0x1f7a78)); g.poly([hinge, y0 + 2, X - Math.sign(w) * 2, y0 - h + 2, X - Math.sign(w) * 2, y1 - h - 2, hinge, y1 - 2], i ? 0xfff6dc : q > 0.5 ? 0xf0e4c0 : 0x2f9e98);
        if (i) for (let j = 1; j < 6; j++) { const v = lerp(y0, y1, j / 6); g.line(hinge + w * 0.14, v - h * 0.14, hinge + w * 0.84, v - h * 0.84, 0xc8a888, 0.9); }
      });
      return;
    }
    case DOMINO: {
      if (!top) {
        const L = z.n * z.v; if (t < 0) return M.lane(z.x, z.y, z.a, 0, L + 18, SHELF_W);
        const T = clamp(t / shelfT(z.n), 0, 1); if (T < 1) M.lane(z.x, z.y, z.a, L * T, L + 18, SHELF_W, 1);
      }
      // drawn on the floor once they lie, over everybody as they stand and fall
      const order = Array.from({ length: z.n }, (_, i) => i); if (s < 0) order.reverse();
      for (const i of order) { const T = t - shelfT(i), f = ease.inQuad(clamp((T + 0.16) / 0.16, 0, 1)); if (f >= 1 !== top) shelf(i, clamp(k * 1.7 - i * 0.1, 0, 1), f, f >= 1 ? out : 1, T); }
      return;
    }

    case CURTAIN: {
      const r = veilAt(z), R = veilAt(z, RIP) - 24, [X, Y] = along(R, 0), T = t - RIP;
      if (!top) {
        if (t < 0) { M.lane(z.x, z.y, z.a, VEIL_FROM - 9, VEIL_FROM + 9, VEIL_W, k, VIOLET); chevrons(VEIL_FROM + 14, VEIL_W, 1, k); return; }
        if (T < 0) { chevrons(r + 16, VEIL_W, 1, 0.8); if (T > -0.62) M.fan(X, Y, z.a, 12, RIP_R, RIP_HALF, clamp((T + 0.62) / 0.62, 0, 1)); }
        return;
      }
      // the curtain; when he comes through, it is torn from the middle
      const gap = T > -0.06 ? VEIL_W * ease.outCubic(clamp((T + 0.06) / 0.34, 0, 1)) : 0, u = clamp(t < 0 ? k * 0.45 : 0.45 + t * 5, 0, 1), N = 46, L: [number, number, number][] = [];
      if (gap >= VEIL_W) return;
      for (let i = 0; i <= N; i++) { const o = lerp(-VEIL_W, VEIL_W, i / N); if (Math.abs(o) >= gap) { const bow = -(o * o) / 1100, [x, y] = along(r + bow + (hash2(i, 8) - 0.5) * 5, o); L.push([x, y, i]); } }
      L.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of L) g.glow(x, y - 12, 26, hue, 0.12 * u);
      blaze(g, L.map(([x, y, i]) => [x, y + 4, (40 + hash2(i, 5) * 26 + Math.sin(clock * 5 + i * 0.7) * 7) * u * (T > 0 ? 1 - T : 1), 10.5, i]), clock, hue, 0.95);
      if (T > -0.04 && T < 0.2) { const q = clamp((T + 0.04) / 0.2, 0, 1); sweep(g, X, Y, RIP_R * 0.4, RIP_R, z.a + z.n * lerp(-1.3, 0.2, q), z.a + z.n * lerp(-0.9, 1.3, ease.outCubic(q)), hue, 1 - q * q); }
      return;
    }
    case EMBER: {
      for (let i = 0; i < z.n; i++) {
        const T = t - i * z.v; if (T > 0.02) continue;
        const due = T > -z.v && t > -LOCK - 0.1, fly = clamp((T + DIVE) / DIVE, 0, 1), tx = m?.[0] ?? z.x, ty = m?.[1] ?? z.y, aimed = T > -LOCK;
        if (!top) { if (aimed) { M.spot(tx, ty, 21, clamp((T + LOCK) / LOCK, 0, 1)); for (let j = 0; j < 3; j++) { const [x, y] = emberAt(z, i, j); g.line(x, y, tx, ty, blink ? 0xffffff : 0xff5464, 0.75); } } continue; }
        for (let j = 0; j < 3; j++) {
          const [x, y] = emberAt(z, i, j), u = ease.outBack(clamp(k * 2.2 - i * 0.12 - j * 0.05, 0, 1)); if (u <= 0) continue;
          const f = fly * fly, bob = Math.sin(clock * 4 + i * 2 + j) * 3 * (1 - fly), X = lerp(lerp(z.x, x, u), tx, f), Y = lerp(lerp(z.y, y, u), ty, f) + bob - 8 * (1 - f), S = (due ? 1.25 : 0.85) * u, a = Math.atan2(ty - y, tx - x);
          if (f > 0) for (const [w, L, col] of [[6, 1, hue], [3, 0.7, BRIGHT]] as const) g.tri(X - Math.sin(a) * w, Y + Math.cos(a) * w, X + Math.sin(a) * w, Y - Math.cos(a) * w, X - Math.cos(a) * 60 * L * fly, Y - Math.sin(a) * 60 * L * fly, col, 0.8);
          g.glow(X, Y, due ? 26 : 16, hue, due ? 0.7 : 0.4); tongue(g, X, Y + 5 * S, 16 * S, 5.4 * S, i * 3 + j, clock, hue); 
        }
      }
      return;
    }
    case JUDGE: {
      const hx = z.x + (c >= 0 ? 8 : -8), hy = z.y - 27, f = clamp((t + 0.12) / 0.13, 0, 1);
      if (!top) {
        if (t < 0) { M.lane(z.x, z.y, z.a, 0, z.v, JUDGE_W, k, VIOLET); if (k > 0.4) for (const o of [-1, 1]) chevrons(JUDGE_W + 12, z.v, o, (k - 0.4) * 1.2, true); return; }
        // the floor stands open and glows
        const N = 13, w = (i: number) => (i === 0 || i === N ? 0 : 6 + hash2(i, 3) * 7) * out, P = (i: number, o: number, q: number): P2 => along(lerp(10, z.v, i / N), (hash2(i, 9) - 0.5) * 9 + o * w(i) * q); for (const [q, col] of [[1.8, 0x3a2438], [1, mix(hue, 0x401020, 0.4)], [0.5, mix(hue, BRIGHT, 0.5)]] as const) for (let i = 0; i < N; i++) g.poly([...P(i, -1, q), ...P(i + 1, -1, q), ...P(i + 1, 1, q), ...P(i, 1, q)], col, out, true);
        if (t < SURGE_D) for (const o of [-1, 1]) { const r = JUDGE_W * 0.4 + SURGE_V * t; g.poly([...along(12, o * (r - 9)), ...along(z.v, o * (r - 9)), ...along(z.v, o * (r + 7)), ...along(12, o * (r + 7))], VIOLET, 0.4, true); chevrons(r + 16, z.v, o, 0.7, true); }
        return;
      }
      if (t < 0.3) {
        // raised it goes through the roof; and then it comes down
        const grow = ease.outCubic(clamp((k - 0.12) / 0.6, 0, 1)), dir = c >= 0 ? 1 : -1, a0 = -Q - dir * 0.12, a1 = angNear(z.a, a0), a = lerp(a0, a1, f * f), L = lerp(40, 285, grow), q = clamp(t / 0.3, 0, 1);
        if (f > 0 && f < 1) for (let i = 1; i < 7; i++) blade(lerp(hx, z.x, f), lerp(hy, z.y, f), lerp(a0, a1, Math.max(0, f - i * 0.09) ** 2), L, 15, 0.14);
        blade(lerp(hx, z.x, f), lerp(hy, z.y, f), a, L, (12 + 7 * grow) * (1 - q), 1 - q * q);
      }
      if (t > 0 && t < SURGE_D) for (const o of [-1, 1]) { const r = JUDGE_W * 0.4 + SURGE_V * t, N = 40, L: [number, number, number][] = []; for (let i = 0; i <= N; i++) { const [x, y] = along(lerp(14, z.v - 6, i / N), o * (r - 3 + hash2(i, o + 4) * 6)); L.push([x, y, i]); } L.sort((a, b) => a[1] - b[1]); blaze(g, L.map(([x, y, i]) => [x, y + 3, (24 + hash2(i, 5) * 17 + Math.sin(clock * 6 + i * 0.8) * 5) * clamp((SURGE_D - t) / 0.24, 0, 1) * clamp(t / 0.1, 0.3, 1), 12, i]), clock, hue, 0.95); }
      return;
    }
    case SUN: {
      const D = Math.hypot(z.x - z.n, z.y - z.v), Y = z.y - 12;
      if (!top) {
        if (t < 0) {
          shade(g, z.x, z.y + 8, 24 * k, 0.5); for (let j = 0; j < 7; j++) { const q = (clock * 0.7 + j / 7) % 1, r = lerp(150, 26, q), a = j * 2.4 + q * 2.6; g.arc(z.x, z.y, r, 2.6, a, a + 0.9, hue, 0.5 * Math.sin(q * Math.PI) * k); }
          if (t > -0.75) M.lane(z.n, z.v, z.a, 14, D * 2 + 10, SUN_W, clamp((t + 0.75) / 0.75, 0, 1));
        } else if (t < BURST) M.spot(z.x, z.y, BURST_R, clamp(t / BURST, 0, 1), VIOLET);
        if (t < BURST) sun();
        return;
      }
      const T = t - BURST; if (T > 0) { if (T < 0.3) for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + 0.2, r = BURST_R * ease.outCubic(clamp(T / 0.2, 0, 1)) * (0.6 + hash2(i, 3) * 0.35); tongue(g, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.86 + 6, (34 + hash2(i, 5) * 22) * (1 - T / 0.3), 9, i, clock, hue); } return; }
      if (t > 0 && t < 0.18) g.glowLine(z.x - c * D, Y - s * D, z.x + c * D, Y + s * D, 14 * (1 - t / 0.18), 0xffffff, 1 - t / 0.18);
      return;
    }
    case PRESS: {
      if (!top) { if (t < 0) { M.fan(z.x, z.y, z.a, 18, z.v, PRESS_HALF); g.ring(z.x, z.y, PRESS_R * ease.outCubic(k), 1.4, hue, 0.4); } return; }
      if (t < 0) { for (let i = 0; i < 20; i++) { const a = hash2(i, 2) * TAU, r = Math.sqrt(hash2(i, 5)) * PRESS_R * 0.9, q = (clock * 1.7 + hash2(i, 8)) % 1, x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r * 0.9 - 40 * (1 - q); g.beam(x, y - 16 * Math.sin(q * Math.PI), x, y, 1.8, i & 1 ? hue : 0x2a1038, 0.6 * k * Math.sin(q * Math.PI)); } return; }
      if (t < PRESS_D + 0.14) sweep(g, z.x, z.y, z.v * 0.36, z.v + 4, pressAt(z, t - 0.1), pressAt(z), hue, clamp((PRESS_D + 0.14 - t) / 0.14, 0, 1));
      return;
    }
    case HELL: {
      const i = Math.max(0, Math.ceil(t / z.v)), T = tearT(z), w = TAU / PARTS;
      if (!top) {
        if (i < z.n) { const q = i ? clamp((t - (i - 1) * z.v) / z.v, 0, 1) : k; for (let j = 0; j < PARTS; j += 2) M.fan(z.x, z.y, z.a + (j + (i & 1)) * w, HELL_R0, HELL_R, w / 2 - 0.02, q, VIOLET); }
        else if (t < T) M.spot(z.x, z.y, TEAR_R, clamp((t - (z.n - 1) * z.v) / (T - (z.n - 1) * z.v), 0, 1));
        for (let n = 0; n < z.n; n++) { const u = t - n * z.v; if (u >= 0 && u < 0.45) for (let j = 0; j < PARTS; j += 2) { const b = z.a + (j + (n & 1)) * w; g.arc(z.x, z.y, (HELL_R0 + HELL_R) / 2, HELL_R - HELL_R0, b - w / 2 + 0.03, b + w / 2 - 0.03, mix(hue, 0x5a1060, 0.45), 0.7 * (1 - u / 0.45)); } }
        if (t > -0.5 && t < T) for (let j = 0; j < PARTS; j++) { const a = z.a + (j + 0.5) * w; let [x, y] = [z.x, z.y]; for (let q = 1; q < 8; q++) { const r = lerp(8, HELL_R, q / 7) * ease.outCubic(clamp((t + 0.5) / 0.3, 0, 1)), b = a + (hash2(j * 9 + q, 3) - 0.5) * 0.1, X = z.x + Math.cos(b) * r, Y = z.y + Math.sin(b) * r; g.beam(x, y, X, Y, 4.4, 0x1c0c18, 0.85); g.beam(x, y, X, Y, 1.6, hue, 0.95); [x, y] = [X, Y]; } }
        return;
      }
      // walls of it, one behind the other, across each part that burns
      for (let n = 0; n < z.n; n++) {
        const u = t - n * z.v; if (u < 0 || u > 0.36) continue; const arcs: [number, Lick[]][] = [];
        for (let j = 0; j < PARTS; j += 2) for (let q = 0; q < 3; q++) {
          const r = lerp(HELL_R0 + 38, HELL_R - 10, q / 2), b = z.a + (j + (n & 1)) * w, hw = w / 2 - 6 / r, N = Math.ceil((hw * 2 * r) / 11), T0 = u - q * 0.018, h = T0 < 0.05 ? clamp(T0 / 0.05, 0, 1) : clamp(1 - (T0 - 0.05) / 0.25, 0, 1), L: Lick[] = [];
          for (let v = 0; v <= N; v++) { const a = b - hw + (v / N) * hw * 2, id = j * 90 + q * 23 + v; L.push([z.x + Math.cos(a) * r, z.y + Math.sin(a) * r + 5, (36 + hash2(id, 5) * 28 + Math.sin(clock * 6 + v * 0.8) * 6) * h * (0.7 + 0.3 * Math.sin((v / N) * Math.PI)), 13, id]); }
          L.sort((a, c) => a[1] - c[1]); arcs.push([z.y + Math.sin(b) * r, L]);
        }
        arcs.sort((a, b) => a[0] - b[0]); for (const [, L] of arcs) blaze(g, L, clock, hue, clamp((0.36 - u) / 0.12, 0, 0.94), 0xffe4ff);
      }
      if (t > T - 0.05 && t < T + 0.2) { const q = clamp((t - T + 0.05) / 0.2, 0, 1), a = z.a + TAU * ease.outCubic(q); sweep(g, z.x, z.y, TEAR_R * 0.42, TEAR_R + 6, a - 4.6 * (1 - q * 0.6), a, hue, 1 - q * q); }
      return;
    }
    case DRAKE: {
      const T = m?.[0] === 2 ? m[1] : 9;
      if (!top) {
        if (t < 0.1) { M.lane(z.x, z.y, z.a, -70, 110, DRAKE_W); for (let i = 1; i < 16; i++) { const u = -DRAKE_T + (i / 16) * (DRAKE_T - 0.16); if (u > t) g.disc(...drakeAt(z, u), 1.8, 0xff8a94, 0.8 * k); } }
        return;
      }
      if (t < -DRAKE_T || t > T + 0.22 || t > 0.95) return;
      return drake(Math.min(t, T), clamp((t - T) / 0.22, 0, 1));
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
        const f = t / z.d, dry = clamp((1 - f) / 0.3, 0, 1), r = BREW_R * (0.6 + 0.4 * ease.outCubic(clamp(t / 0.12, 0, 1))) * (0.6 + 0.4 * dry);
        g.ellipse(x, y + 1, r + 1.6, (r + 1.6) * 0.8, 0x24401c, dry); g.ellipse(x, y, r, r * 0.78, 0x4a8a30, dry); g.ellipse(x - 1, y - 1, r * 0.76, r * 0.56, LIT, dry * 0.9); g.ellipse(x - 3, y - 2, r * 0.34, r * 0.22, 0xe8ffc0, dry); g.glow(x, y, 28, LIT, 0.35 * dry);
        for (let j = 0; j < 3; j++) { const u = (clock * 1.1 + j / 3 + i * 0.3) % 1; g.ring(x + Math.cos(j * 2.4 + i) * r * 0.5, y + Math.sin(j * 2.4) * r * 0.3 - u * 5, 1 + u * 2, 1, 0xf0ffd0, (1 - u) * dry); }
      }
    }
  }

  // ---------------- pieces of it ----------------
  /** black, with a burning rim; once cut, two halves that drift apart */
  function sun() {
      const S = SUN_R * ease.outBack(clamp(k * 1.5, 0, 1)) * (t > 0 ? 1 + 0.12 * Math.sin(t * 40) : 1), part = t > 0 ? 5 + 20 * ease.outCubic(clamp(t / 0.3, 0, 1)) : 0; for (let i = 0; i < 8; i++) g.glow(z.x + Math.cos((i / 8) * TAU + clock) * (S * 1.5 + part), z.y - 12 + Math.sin((i / 8) * TAU + clock) * (S * 1.5 + part), S * 0.9, hue, 0.4);
      for (const o of part ? [-1, 1] : [0]) {
        const X = z.x - s * o * part, V = z.y - 12 + c * o * part, half = (r: number) => { const P: number[] = []; const n = o ? 12 : 24; for (let i = 0; i <= n; i++) { const a = o ? z.a + o * (i / n) * Math.PI : (i / n) * TAU; P.push(X + Math.cos(a) * r, V + Math.sin(a) * r); } return P; };
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + clock * 0.8; if (o && Math.sin(a - z.a) * o < 0.05) continue; const L = S * (1.32 + 0.2 * Math.sin(clock * 9 + i * 2)); g.tri(X + Math.cos(a - 0.2) * S * 0.98, V + Math.sin(a - 0.2) * S * 0.98, X + Math.cos(a + 0.2) * S * 0.98, V + Math.sin(a + 0.2) * S * 0.98, X + Math.cos(a - 0.22) * L, V + Math.sin(a - 0.22) * L, i & 1 ? hue : mix(hue, BRIGHT, 0.5)); }
        g.poly(half(S + 2), mix(hue, BRIGHT, 0.55)); g.poly(half(S), hue); g.poly(half(S - 2.4), 0x2c1236); g.poly(half(S * 0.7), 0x1c0a28);
        if (o) g.line(X + c * S, V + s * S, X - c * S, V - s * S, BRIGHT, 1);
      }
  }
  /** the angle a, written the way that is nearest to b */
  function angNear(a: number, b: number) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return b + d; }
  /** a row of small arrows on the ground, going forward (or, across: away to the side o) */
  function chevrons(u: number, W: number, o: number, al: number, across = false) {
    const q = (clock * 2) % 1, n = across ? 9 : 7;
    for (let i = 0; i < n; i++) { const v = across ? lerp(26, W - 14, i / (n - 1)) : lerp(-W + 16, W - 16, i / (n - 1)), P = (a: number, b: number): P2 => (across ? along(v + b, o * (u + q * 9 + a)) : along(u + q * 9 + a, v + b)); g.poly([...P(0, -6), ...P(7, 0), ...P(0, 6), ...P(3, 0)], 0xe0a0ff, al * (1 - q)); }
  }
  /** what stays of the knight where he stood: his outline in cold fire, and his sword */
  function knight(x: number, y: number, T: number) {
    const N = Math.abs(z.n), i = Math.min(N, Math.floor((T + 0.22) / ECHO_AT) || 1), u = T - i * ECHO_AT, gone = clamp((T - N * ECHO_AT - 0.16) / 0.2, 0, 1), al = clamp(T / 0.12, 0, 1) * (1 - gone) * 0.85; if (al <= 0) return;
    const p = blow(z.a, echoDir(z, i), clamp(1 + u / (ECHO_AT - 0.1), 0, 1), clamp((u + 0.06) / 0.18, 0, 1), 25), w = 18, h = 20, X = new Xf(g, x, y - 2, p.lean ?? 0), D = 0x6a3ad0, f = Math.sin(clock * 9) * 2;
    g.glow(x, y, 50, COLD, 0.5 * al);
    X.poly2([-w * 0.9, -h * 0.6, w * 0.9, -h * 0.6, w + 9 + f, h + 9, w * 0.4 + f, h + 3, f, h + 12, -w * 0.5 + f, h + 3, -w - 8 + f, h + 9], D, al * 0.6);
    for (const [e, col] of [[1.6, PALE], [0, D]] as const) { X.q(-w - e, -h - e, (w + e) * 2, (h + e) * 2, col, al); for (const o of [-1, 1]) { X.poly2([o * (w - 2), -h * 0.86, o * (w + 5 + e), -h * 0.98, o * (w + 9 + e), -h - 17 - e, o * (w + 1 - e), -h - 5], col, al); X.poly2([o * (w - 7), -h * 0.56, o * (w + 6 + e), -h * 0.5 - e, o * (w + 12 + e), -h * 0.14, o * (w + 9), h * 0.02 + e, o * (w - 7), h * 0.02 + e], col, al); } }
    X.poly2([-w + 2, -h + 2, w - 2, -h + 2, w - 2, h * 0.1, -w + 2, h * 0.5], 0x9a6af0, al); for (let j = 0; j < 4; j++) tongue(g, x - 12 + j * 8, y - 18, 16 + 6 * hash2(j, 3), 5, j, clock, COLD, al, PALE);
    const hx = x + Math.cos(p.ha) * p.hr, hy = y + Math.sin(p.ha) * p.hr * 0.9, W = new Xf(g, hx, hy, p.a); W.q(-16, -2, 20, 4, PALE, al); W.q(3, -11, 4, 22, PALE, al); W.poly2([7, -7, 46, -6, 68, 0, 46, 6, 7, 7], PALE, al); W.poly2([9, -5, 45, -4, 62, 0, 45, 4, 9, 5], 0xa070ff, al); W.poly2([9, -1.4, 50, 0, 9, 1.4], 0xffffff, al); W.glow(36, 0, 30, COLD, 0.5 * al);
  }
  /** a brush as long as a man, its hair full of ink; it points down */
  function brush(x: number, y: number, a: number, S: number, al: number) {
    if (al <= 0) return;
    const X = new Xf(g, x, y, a), P = (p: number[]) => p.map((v) => v * S);
    g.glow(x, y - 10 * S, 30 * S, JADE, 0.4 * al);
    X.poly2(P([-3, -52, 3, -52, 4, -20, -4, -20]), edge(0xc05a5a), al); X.poly2(P([-2, -51, 2, -51, 3, -20, -3, -20]), 0xe0706a, al); X.poly2(P([-2, -51, -0.4, -51, -0.8, -20, -3, -20]), 0xffb0a0, al);
    X.q(-5 * S, -22 * S, 10 * S, 6 * S, edge(GOLD), al); X.q(-4 * S, -21 * S, 8 * S, 4 * S, GOLD, al);
    X.poly2(P([-5, -16, 5, -16, 7, -8, 3, -1, 0, 4, -3, -1, -7, -8]), JADE, al); X.poly2(P([-4, -15, 4, -15, 5.6, -8, 2, -1, 0, 2, -2, -1, -5.6, -8]), INK, al); X.poly2(P([-4, -15, -1, -15, -2, -5, -4.6, -8]), 0xe8f8f0, al);
  }
  /** a stroke of it, as far as `tip`: full where it began, torn to hairs where it ends */
  function ink(tip: number) {
    const N = 20, from = -z.v * z.n, end = clamp((t - z.d + 0.35) / 0.55, 0, 1); if (end >= 1) return;
    const P = (j: number, o: number, w: number): P2 => { const q = j / N, u = lerp(from, tip, q), W = STROKE_W * 0.92 * w * (0.72 + 0.28 * Math.sin(q * Math.PI)) * (1 - end * (0.4 + hash2(j, 2) * 0.6)) * (j === 0 ? 0.55 : 1); return along(u, o * W + (hash2(j * 2 + (o > 0 ? 1 : 0), 7) - 0.5) * 4.4 * w + Math.sin(q * 5) * 2); };
    for (const [w, col, al] of [[1.16, JADE, 0.85], [1, INK, 1], [0.5, 0x1c5a64, 1]] as const) for (let j = 0; j < N; j++) g.poly([...P(j, -1, w), ...P(j + 1, -1, w), ...P(j + 1, 1, w), ...P(j, 1, w)], col, al * (1 - end), true);
    // where the brush ran dry
    for (let i = 0; i < 6; i++) { const v = (i - 2.5) * 3.6, u0 = lerp(from, tip, 0.45 + hash2(i, 5) * 0.2), u1 = lerp(from, tip, 0.9 + hash2(i, 6) * 0.1); g.beam(...along(u0, v), ...along(u1, v), 1.2, 0x8ae8dc, 0.55 * (1 - end)); }
    if (t < 0.12) g.glowLine(...along(from, 0), ...along(tip, 0), 14 * (1 - t / 0.12), 0xc8fff0, 0.7 * clamp(1 - t / 0.12, 0, 1));
  }
  /** a blot: never round, never still */
  function blot(x: number, y: number, r: number, seed: number, al: number) {
    if (r < 1 || al <= 0) return;
    const n = 18, P = (e: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, R = (r + e) * (0.86 + (hash2(i, seed + 3) - 0.3) * 0.3 * (i & 1 ? 1 : 0.3) + Math.sin(clock * 3 + i * 1.3) * 0.02); return [x + Math.cos(a) * R, y + Math.sin(a) * R * 0.84]; }).flat();
    g.poly(P(1.8), JADE, 0.85 * al); g.poly(P(0), INK, al); g.poly(P(-r * 0.4), 0x1c5a64, al); g.beam(x - r * 0.4, y - r * 0.3, x - r * 0.05, y - r * 0.42, 2, 0x9af0e4, 0.8 * al);
  }
  /** a hand of ink, seen from above: a the way its fingers point, curl 0 flat .. 1 a fist */
  function palm(x: number, y: number, a: number, S: number, curl: number, al: number) {
    const X = new Xf(g, x, y, a, Math.cos(a) >= 0 ? 1 : -1);
    for (const [e, col] of [[2, JADE], [0, INK]] as const) {
      X.poly2([-19 * S - e, -9 * S - e, -8 * S, -16 * S - e, 11 * S + e, -17 * S - e, 14 * S + e, 0, 11 * S + e, 16 * S + e, -10 * S, 15 * S + e, -19 * S - e, 9 * S + e], col, al);
      for (let i = 0; i < 4; i++) { const v = (-12.6 + i * 8.4) * S, L = [19, 24, 23, 17][i] * S * (1 - curl * 0.72), sp = (i - 1.5) * 0.12 * (1 - curl), u0 = 9 * S, u1 = u0 + L, v1 = v + sp * L, w = 3.5 * S; X.poly2([u0, v - w - e, u1, v1 - w * 0.86 - e, u1 + 5 * S + e, v1, u1, v1 + w * 0.86 + e, u0, v + w + e], col, al); }
      const tv = lerp(24, 13, curl) * S; X.poly2([-11 * S, 9 * S, -2 * S, 13 * S, 9 * S + e, tv - 2 * S, 12 * S + e, tv + 2.6 * S + e, 5 * S, tv + 4 * S + e, -13 * S - e, 16 * S + e], col, al);
    }
    X.poly2([-13 * S, -9 * S, -5 * S, -12 * S, 7 * S, -12.6 * S, 5 * S, -7 * S, -10 * S, -4 * S], INKL, al); for (let i = 0; i < 4; i++) { const v = (-12.6 + i * 8.4) * S; X.q(12 * S, v - 2 * S, [10, 14, 13, 8][i] * S * (1 - curl * 0.8), 2 * S, INKL, al); }
    for (let i = 0; i < 4; i++) { const q = (clock * 0.9 + i / 4) % 1, [dx, dy] = X.pt((i - 1.5) * 12 * S, 12 * S); g.disc(dx, dy + q * q * 26, 2.4 * (1 - q), INK, al); }
  }
  /** the tome: its cover, a leaf of it, and the whole of it shut */
  function cover(x: number, a: number, S: number, al: number) { const w = TOME_W * S, h = TOME_H * S; void a; g.rect(x - w - 1, z.y - h - 1, w * 2 + 2, h * 2 + 2, edge(0x1f7a78), al); g.rect(x - w, z.y - h, w * 2, h * 2, 0x2f9e98, al); }
  function sheet(x: number, i: number, al: number) {
    const w = TOME_W - 4, h = TOME_H - 4, y = z.y; g.rect(x - w, y - h, w * 2, h * 2, 0xe0cfa4, al); g.rect(x - w + 1, y - h, w * 2 - 2, h * 2 - 3, 0xf8ecca, al); if (al < 0.7) return;
    // a sign on one leaf, lines on the others
    if (i === 1) { for (const [r, col] of [[20, 0x2a8a86], [17, 0xf8ecca]] as const) g.poly(Array.from({ length: 8 }, (_, j) => [x + Math.cos((j / 8) * TAU) * r, y + Math.sin((j / 8) * TAU) * r]).flat(), col); g.poly([x, y - 14, x + 12, y + 8, x - 12, y + 8], 0x3ab8a8); g.poly([x, y - 7, x + 6.6, y + 5, x - 6.6, y + 5], 0xf8ecca); }
    else for (let j = 0; j < 7; j++) g.rect(x - w + 9, y - h + 8 + j * 8, j === 6 ? w : w * 2 - 18, 2, j ? 0xb89a78 : 0xc05a5a);
  }
  function closed(x: number, y: number, S: number, al: number, a = 0) {
    const X = new Xf(g, x, y, a), w = TOME_W * S, h = TOME_H * S;
    X.q(-w - 1, -h - 1 + 8, w * 2 + 2, h * 2 + 2, edge(0x18605e), al); X.q(-w + 3, h - 3, w * 2 - 6, 8, 0xf0e4c0, al); for (let j = 0; j < 3; j++) X.q(-w + 3, h - 1 + j * 2.4, w * 2 - 6, 0.8, 0xc0a888, al);
    X.q(-w - 1, -h - 1, w * 2 + 2, h * 2 + 1, edge(0x2f9e98), al); X.q(-w, -h, w * 2, h * 2 - 1, 0x2f9e98, al); X.q(-w, -h, w * 2, 3, 0x7ae0d0, al); X.q(-w + 6, -h + 6, w * 2 - 12, 2, GOLD, al); X.q(-w + 6, h - 9, w * 2 - 12, 2, GOLD, al); X.q(-w + 6, -h + 6, 2, h * 2 - 15, GOLD, al); X.q(w - 8, -h + 6, 2, h * 2 - 15, GOLD, al);
    for (const o of [-1, 1]) for (const v of [-1, 1]) X.poly2([o * w, v * h, o * (w - 13), v * h, o * w, v * (h - 13)], GOLD, al);
    X.poly2([0, -20, 17, 0, 0, 20, -17, 0], edge(GOLD), al); X.poly2([0, -17, 14.4, 0, 0, 17, -14.4, 0], 0x1f6a6c, al); X.poly2([0, -11, 9, 0, 0, 11, -9, 0], JADE, al); X.poly2([0, -11, 9, 0, 0, 0, -9, 0], 0xc8fff0, al); X.glow(0, 0, 40, JADE, 0.5 * al);
  }
  /** shelf i: u how far it has come up out of the floor, f how far it has fallen */
  function shelf(i: number, u: number, f: number, al: number, T: number) {
    if (u <= 0 || al <= 0) return;
    const e = ease.outBack(u), [bx, by] = along(i * z.v + 5, 0), H = 52 * e, shake = f <= 0 && t > -0.3 && !i ? Math.sin(clock * 50) * 1.2 : 0, ux = lerp(0, c * z.v * 1.12, f) + shake, uy = lerp(-H, s * z.v * 1.12, f) - Math.sin(f * Math.PI) * 14 * (s > 0 ? 0.4 : 1), W = SHELF_W * (0.6 + 0.4 * u), P = (v: number, h: number, d: number): P2 => [bx - s * v * W + ux * h - c * d, by + c * v * W * 0.92 + uy * h - s * d * 0.8 + (T > 0 ? Math.sin(Math.min(1, T * 8) * Math.PI) * -2 : 0)], face = (v0: number, h0: number, v1: number, h1: number, d: number, col: number, a = al) => g.poly([...P(v0, h0, d), ...P(v1, h0, d), ...P(v1, h1, d), ...P(v0, h1, d)], col, a);
    if (f < 1) shade(g, bx, by + 2, W * (Math.abs(s) * 0.8 + 0.3), 0.35);
    const back = c > 0.1 || (Math.abs(c) <= 0.1 && s > 0) ? 1 : -1;
    // its depth, then its face
    for (let d = 5; d >= -5; d -= 2.5) face(-1.05, 0, 1.05, 1.03, d * back, d === 5 ? edge(WOOD) : d === -5 ? WOODL : WOOD);
    face(-0.95, 0.05, 0.95, 0.97, -5 * back, edge(0x4a2c34));
    for (let r = 0; r < 3; r++) for (let j = 0; j < 7; j++) { const v0 = -0.93 + j * 0.266, h0 = 0.07 + r * 0.3, hh = 0.2 + hash2(i * 21 + r * 7 + j, 4) * 0.06, col = [0xe8605a, 0x3ab8a8, 0xf0c050, 0x6a7ae0, 0xc070d0, 0xf0e4c0][Math.floor(hash2(i * 21 + r * 7 + j, 9) * 6)]; face(v0, h0, v0 + 0.22, h0 + hh, -5 * back, col); face(v0, h0 + hh * 0.7, v0 + 0.22, h0 + hh * 0.8, -5 * back, mix(col, 0xffffff, 0.5)); }
    for (let r = 1; r < 3; r++) face(-0.95, r * 0.3 + 0.02, 0.95, r * 0.3 + 0.06, -5 * back, WOODL);
  }
  /** the blade of flame: its edges ragged, its heart white */
  function blade(x: number, y: number, a: number, L: number, w: number, al: number) {
    if (w < 0.6 || al <= 0) return;
    const X = new Xf(g, x, y, a), N = 13;
    if (al > 0.5) for (let i = 1; i < 6; i++) X.glow((L * i) / 6, 0, 46, hue, 0.34 * al);
    for (const [q, col, l] of [[1, hue, 1], [0.7, mix(hue, 0xffb040, 0.6), 0.97], [0.42, BRIGHT, 0.93], [0.18, 0xffffff, 0.88]] as const) {
      const P: number[] = [], R: number[] = []; for (let i = 0; i <= N; i++) { const u = i / N, W = w * q * (i === 0 ? 0.5 : 1 - u ** 3) * (1 + (q > 0.6 ? 0.32 * Math.sin(clock * 24 + i * 2.1) * (i & 1 ? 1 : 0.4) : 0)), U = L * l * u; P.push(U, -W); R.unshift(U, W); }
      X.poly2([...P, ...R], col, al);
    }
  }
  /** a drake of fire: a head with horns, wings that beat, and all the rest of it flame */
  function drake(T: number, gone: number) {
    const N = 17, al = 1 - gone, B = Array.from({ length: N + 1 }, (_, i) => drakeAt(z, Math.max(-DRAKE_T, T - i * 0.021))), A = B.map((p, i) => { const q = B[Math.max(0, i - 1)], r = B[Math.min(N, i + 1)]; return Math.atan2(q[1] - r[1], q[0] - r[0]); });
    if (Math.hypot(B[0][0] - B[4][0], B[0][1] - B[4][1]) < 6) { g.glow(...B[0], 40, hue, 0.8); return; }
    const wave = (i: number) => Math.sin(clock * 16 - i * 0.8) * i * 0.35, W = (i: number) => (i < 2 ? 8 : 12.5 * (1 - ((i - 2) / (N - 2)) ** 1.3)) * al, P = (i: number, o: number, q: number): P2 => [B[i][0] - Math.sin(A[i]) * (o * W(i) * q + wave(i)), B[i][1] + Math.cos(A[i]) * (o * W(i) * q + wave(i)) - 6];
    for (let i = 0; i < N; i += 5) g.glow(...P(i, 0, 0), 40, hue, 0.2 * al);
    shade(g, B[2][0], B[2][1] + 16, 16, 0.3 * al);
    // wings: a joint, three fingers, a skin between them
    const X = new Xf(g, ...P(5, 0, 0), A[5]), beat = 0.55 + 0.45 * Math.sin(clock * 15);
    for (const o of [-1, 1]) { const S = (34 + 22 * beat) * al; for (const [q, col] of [[1, mix(hue, 0x40102a, 0.35)], [0.78, mix(hue, 0xffa040, 0.45)]] as const) X.poly2([9, 0, 4 + 8 * q, o * S * 0.5 * q, -8, o * S * q, -16, o * S * 0.66 * q, -24, o * S * 0.72 * q, -24, o * S * 0.36 * q, -32, o * S * 0.34 * q, -16, 0], col, al * 0.95); X.line2(9, 0, 8, o * S * 0.5, BRIGHT); X.line2(8, o * S * 0.5, -8, o * S, BRIGHT); }
    for (const [q, col] of [[1.24, mix(hue, 0x40102a, 0.4)], [1, hue], [0.6, mix(hue, 0xffa0b0, 0.5)], [0.2, BRIGHT]] as const) for (let i = 1; i < N; i++) g.poly([...P(i, -1, q), ...P(i + 1, -1, q), ...P(i + 1, 1, q), ...P(i, 1, q)], col, al);
    for (let i = 3; i < N; i += 2) { const a = A[i] + Math.PI, L = 11 * (1 - i / N) + 5; for (const o of [-1, 1]) { const [x, y] = P(i, o, 0.9); g.tri(x - Math.cos(a) * 4, y - Math.sin(a) * 4, x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a - o * 0.5) * L, y + Math.sin(a - o * 0.5) * L, mix(hue, 0xffb040, 0.4), al); } }
    const [hx, hy] = P(0, 0, 0), H = new Xf(g, hx, hy, A[1]), D = mix(hue, 0x40102a, 0.4), jaw = 0.5 + 0.5 * clamp((T + 0.4) / 0.3, 0, 1);
    for (const o of [-1, 1]) { H.poly2([-2, o * 5, -7, o * 10, -25, o * 15, -11, o * 5], D, al); H.poly2([-4, o * 5.6, -8, o * 9, -20, o * 13, -11, o * 6], BRIGHT, al); H.poly2([-10, o * 1, -8, o * 10, 4, o * 10.5, 23, o * (3 + 7 * jaw), 11, o * (0.6 + 2 * jaw), -2, 0], D, al); H.poly2([-8, o * 1, -7, o * 8, 4, o * 8.4, 18, o * (3.4 + 5.6 * jaw), 9, o * (1.8 + 2 * jaw), -2, o * 0.6], mix(hue, 0xffb040, 0.35), al); }
    H.poly2([-9, -4, 0, -5, 9, 0, 0, 5, -9, 4], BRIGHT, al); 
  }
}
