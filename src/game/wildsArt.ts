// How the blows of wilds.ts look: their marks on the ground, and all that has left the hands of the shaman and the king (a
// vine, a flood of brew, crows, needles, a snake; a sack, a club, stones, a tree, a mantle). Bodies are moved in woodsArt.ts.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, lerp, mix } from '../engine/math';
import { noted, type P2 } from './blows';
import { VIOLET, marks } from './blowsArt';
import { edge } from './figures';
import {
  BACK, BAT, BITE_W, BREW, BREW_FROM, BREW_HALF, CAPE, CAPE_HALF, CAPE_R, CLUB_R, COIL, COIL_FROM, COIL_R, CRACK_W, CROWN, CROWS, CROW_L, CROW_V, CROW_W, FALL, FALL_AIM, FALL_L, FALL_W, HEX, HEX_R, PINS, PIN_R, POUND, POUND_AT, POUND_R,
  PULL, PULL_D, PULL_W, SACK, SACK_R, SERPENT, SPORE, SPORE_R, STONE_R, STONE_V, TOPPLE, TREE, TREE_D, TREE_HALF, TRUNK, WHIP, WHIP_D, WHIP_HALF, brewAt, crowAt, hexAt, sackAt, stoneA, treeAt, whipAt,
} from './wilds';
import { club, leaf } from './woodsArt';
import type { Zone } from './zones';

const Q = Math.PI / 2, GOLD = 0xffcc50, BONE = 0xfff0d0, same = (q: number) => q;
const shade = (g: Gfx, x: number, y: number, w: number, a = 0.4) => g.ellipse(x, y, w, w * 0.4, 0x0a1418, a, true);
/** something long and living: broad where it begins, thin at the tip, its rim in its own dark hue */
function limb(g: Gfx, P: P2[], w0: number, w1: number, c: number, al = 1) {
  const n = P.length - 1, w = (i: number) => lerp(w0, w1, i / n);
  for (const [o, col] of [[2.6, edge(c)], [0, c]] as const) for (let i = 0; i < n; i++) { g.beam(...P[i], ...P[i + 1], w(i) + o, col, al); g.disc(P[i + 1][0], P[i + 1][1], (w(i + 1) + o) / 2, col, al); }
  for (let i = 0; i < n; i++) g.beam(P[i][0], P[i][1] - w(i) * 0.2, P[i + 1][0], P[i + 1][1] - w(i + 1) * 0.2, w(i) * 0.24, mix(c, 0xffffff, 0.4), al);
}

export function drawWild(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const M = marks(g, z, clock), { k, t, c, s, blink } = M, m = z.mem;
  if (!top && z.k <= POUND) noted(z, clock, px, py, z.k === CAPE ? 0.2 : 0.14);
  switch (z.k) {
    case WHIP: {
      const n = Math.sign(z.n), out = clamp((z.d + 0.25 - t) / 0.3, 0, 1);
      if (!top) {
        if (t < 0) { if (n) M.fan(z.x, z.y, z.a, 18, z.v, WHIP_HALF); else M.lane(z.x, z.y, z.a, 18, z.v, CRACK_W); }
        else if (!n) { g.beam(z.x + c * 30, z.y + s * 30 + 2, z.x + c * z.v, z.y + s * z.v + 2, 5, 0x2c2018, out); }
        return;
      }
      if (out <= 0) return;
      // it hangs back like a fishing rod, and its tip is always the last to arrive
      const N = 13, L = z.v * (t < 0 ? 0.35 + 0.5 * ease.outCubic(k) : 1) * (t > 0 ? ease.inOutSine(out) : 1), P: P2[] = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N;
        if (!n) {
          // straight up over her head, then all of it down along the ground
          const q = clamp((t + 0.08) / 0.09, 0, 1), up: P2 = [z.x + 14 + Math.sin(f * 4 + clock * 5) * 7 * f - c * f * f * 26, z.y - 14 - f * L * 0.72], dn: P2 = [z.x + c * (20 + f * (L - 20)), z.y + s * (20 + f * (L - 20)) + Math.sin(f * Math.PI) * -26 * (1 - q)];
          P.push([lerp(up[0], dn[0], q), lerp(up[1], dn[1], q)]); continue;
        }
        const lead = t < 0 ? z.a - n * (WHIP_HALF + 0.35 * k) : whipAt(z, t - f * f * 0.05), lag = t < 0 ? n * -0.55 * f * f * (0.5 + 0.5 * k) + Math.sin(clock * 6 + f * 5) * 0.07 * f : t < WHIP_D + 0.05 ? 0 : Math.sin(f * 5 + t * 14) * 0.12 * f, r = 20 + (L - 20) * f;
        P.push([z.x + Math.cos(lead + lag) * r, z.y + Math.sin(lead + lag) * r]);
      }
      if (t > 0 && t < WHIP_D + 0.08 && n) for (let j = 1; j < 9; j++) { const a = whipAt(z, t - j * 0.012), b = whipAt(z, t - (j - 1) * 0.012), lo = Math.min(a, b), hi = Math.max(a, b); g.arc(z.x, z.y, z.v - 9, 26 - j * 2, lo, hi, 0xc8ff9a, 0.42 * (1 - j / 9)); g.arc(z.x, z.y, z.v - 2, 5, lo, hi, 0xffffff, 0.7 * (1 - j / 9)); }
      if (t > 0 && t < 0.16 && !n) g.glowLine(P[2][0], P[2][1], P[N][0], P[N][1], 26, 0x9aff7a, 0.8 * (1 - t / 0.16));
      for (let i = 2; i < N; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], a = Math.atan2(by - ay, bx - ax), o = i & 1 ? 1 : -1; if (i % 3) g.tri(bx + Math.sin(a) * o * -1 - Math.cos(a) * 3, by + Math.cos(a) * o - Math.sin(a) * 3, bx - Math.sin(a) * o * 7, by + Math.cos(a) * o * 7, bx + Math.cos(a) * 3, by + Math.sin(a) * 3, 0xd8f0a0); else leaf(new Xf(g, bx, by, 0), 0, 0, 12 - i * 0.4, 3.8, a + o * 1.1, 0x4fc064, same); }
      limb(g, P, 9, 2.6, 0x3a9a52);
      g.glow(...P[N], 14, 0xc8ff9a, 0.6);
      return;
    }
    case BREW: {
      const x = z.x + c * BREW_FROM * 0.9, y = z.y + s * BREW_FROM * 0.8 + 6, tip = ease.outBack(clamp((t + 0.05) / 0.14, 0, 1));
      if (!top) {
        const far = z.v * z.d;
        if (t < 0) return M.fan(z.x, z.y, z.a, BREW_FROM, Math.min(150, far), BREW_HALF, k, VIOLET);
        // the flood: a scalloped front, darker behind it, thinner and thinner
        const r = brewAt(z), dry = clamp((z.d + 0.3 - t) / 0.4, 0, 1), N = 22, E = (R: number, j: number): P2 => { const u = j / N, a = z.a + (u - 0.5) * 2 * BREW_HALF, w = Math.sin(j * 1.9 + clock * 5) * 3 + Math.sin(j * 0.8 - clock * 3) * 3 - Math.abs(u - 0.5) ** 3 * 90; return [z.x + Math.cos(a) * (R + w), z.y + Math.sin(a) * (R + w)]; };
        for (const [o, i0, col, al] of [[4, 74, 0x4a1c80, 0.85], [0, 62, 0x8a3ae0, 0.9], [-5, 34, 0xb468ff, 0.9], [-1, 7, 0xf4dcff, 0.95]] as const) { const R1 = r + o, R0 = Math.max(20, r - i0); if (R1 <= R0) continue; for (let j = 0; j < N; j++) { const A = E(R0, j), B = E(R1, j), C = E(R1, j + 1), D = E(R0, j + 1); g.poly([...A, ...B, ...C, ...D], col, al * dry, true); } }
        for (let j = 0; j < 12; j++) { const h = hash2(j, 5), a = z.a + (h - 0.5) * 1.8 * BREW_HALF, q = (clock * 1.7 + hash2(j, 9)) % 1, R = r - 8 - hash2(j, 2) * 44; if (R > 24) g.ring(z.x + Math.cos(a) * R, z.y + Math.sin(a) * R, 1.5 + q * 4, 1.2, 0xf0c8ff, (1 - q) * dry); }
        return;
      }
      if (t > 0.5) return;
      // the cauldron itself, kicked over
      const al = 1 - clamp((t - 0.3) / 0.2, 0, 1), d = c >= 0 ? 1 : -1, up = ease.outBack(clamp(k * 3, 0, 1)), X = new Xf(g, x, y - 4 + (1 - up) * 10 + (t < 0 ? Math.sin(clock * 40) * k * 0.8 : 0), d * tip * 1.5), P = (e: number) => [-15 - e, -9, 15 + e, -9, 18 + e, 2, 12 + e, 12 + e, -12 - e, 12 + e, -18 - e, 2].map((q) => q * up);
      if (al < 1 && blink) return;
      shade(g, x, y + 10, 20); X.poly2(P(1.4), edge(0x50607c)); X.poly2(P(0), 0x50607c); X.poly2([-15, -9, -8, -9, -10, 11, -12, 12, -18, 2].map((q) => q * up), 0x7a8cac); X.q(-18 * up, -13 * up, 36 * up, 5 * up, edge(0x7a8cac)); X.q(-17 * up, -12 * up, 34 * up, 3 * up, 0xa4b4d0); X.q(-14 * up, -14.5 * up, 28 * up, 3 * up, 0xb468ff); X.q(-10 * up, -16 * up, 9 * up, 3 * up, 0xe0b4ff); X.q(2 * up, -15.6 * up, 6 * up, 2 * up, 0xe0b4ff);
      g.glow(x, y - 16, 26, 0xb060ff, 0.5 * k * al);
      return;
    }
    case CROWS: {
      const u0 = CROW_V * t;
      if (!top) {
        if (u0 > CROW_L || m?.[0]) return;
        const N = 22, at = (i: number) => -CROW_L * 0.72 + (i / N) * CROW_L * 1.44;
        for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1); if (b < u0 - 30) continue; const A = crowAt(z, a), B = crowAt(z, b), f = 1 - Math.abs((a + b) / 2) / (CROW_L * 0.74); g.beam(...A, ...B, CROW_W * 2, 0x000000, 0.16 * f + 0.04); g.beam(...A, ...B, CROW_W * 2 * k, 0xff3040, (0.12 + 0.24 * k) * f); const h = Math.atan2(B[1] - A[1], B[0] - A[0]) + Q; for (const o of [-1, 1]) g.line(A[0] + Math.cos(h) * o * CROW_W, A[1] + Math.sin(h) * o * CROW_W, B[0] + Math.cos(h) * o * CROW_W, B[1] + Math.sin(h) * o * CROW_W, M.hot(k), 0.9 * Math.sqrt(f)); }
        return;
      }
      for (let i = 0; i < 13; i++) {
        const o = (hash2(i, 1) - 0.5) * CROW_W * 2.1, back = i ? hash2(i, 2) * 74 : 0, u = u0 - back; if (Math.abs(u) > CROW_L + 80) continue;
        let [x, y] = crowAt(z, u); const [nx, ny] = crowAt(z, u + 5); let a = Math.atan2(ny - y, nx - x); x -= Math.sin(a) * o; y += Math.cos(a) * o - 9;
        let al = 1; if (m?.[1]) { const q = t - m[1], b = hash2(i, 4) * TAU; const [hx, hy] = crowAt(z, m[2] - back); x = hx + Math.cos(b) * q * 260; y = hy - 9 + Math.sin(b) * q * 200 - q * 80; a = b; al = 1 - clamp(q / 0.5, 0, 1); }
        if (al > 0) crow(x, y, a, Math.sin(clock * 26 + i * 1.7), 0.85 + hash2(i, 6) * 0.4, al);
      }
      return;
    }
    case PINS: {
      const hx = m?.[1] ?? z.n, hy = m?.[2] ?? z.v, f = clamp((t - PULL) / PULL_D, 0, 1), f0 = clamp((k - 0.5) / 0.5, 0, 1), a = Math.atan2(hy - z.y, hx - z.x), broke = m?.[0] && m[3] !== undefined;
      if (!top) {
        if (t < 0) { M.spot(z.x, z.y, PIN_R); shade(g, z.x, z.y + 2, 6 * f0 + 2); }
        else if (t < PULL + PULL_D && !broke) { if (t > PULL - 0.5) M.lane(z.x, z.y, a, -8, Math.hypot(hx - z.x, hy - z.y) - 20, PULL_W, clamp((t - PULL + 0.5) / 0.5, 0, 1)); g.ellipse(z.x, z.y + 2, 9, 5, 0x2c2018, 0.8, true); }
        return;
      }
      if (t > PULL + PULL_D) return;
      if (broke) { const q = (t - m![0]) / 0.35; if (q < 1) for (const o of [-1, 1]) needle(m![3] + o * q * 26, m![4] - Math.sin(q * Math.PI) * 24, a + o * q * 7, 0.5, 1 - q); return; }
      // it leans back the way it was thrown from, and the thread runs to her hand
      const lean = -Q + clamp((hx - z.x) / 260, -0.5, 0.5), L = 52, pull = clamp((t - PULL + 0.25) / 0.25, 0, 1);
      let x = z.x, y = z.y, b = lean;
      if (t < 0) { if (f0 <= 0) return; const h = 170 * (1 - f0 * f0); x += Math.cos(lean) * h; y += Math.sin(lean) * h; } else if (f > 0) { x = lerp(z.x, hx, f); y = lerp(z.y, hy, f); b = a; } else if (t > PULL - 0.3) b += Math.sin(clock * 50) * 0.05 * pull;
      const ex = x + Math.cos(b) * L, ey = y + Math.sin(b) * L; let ox = ex, oy = ey;
      if (f < 1) for (let i = 1; i <= 10; i++) { const u = i / 10, nx = lerp(ex, hx, u), ny = lerp(ey, hy, u) + Math.sin(u * Math.PI) * 26 * (1 - pull) * (t < 0 ? 0.3 : 1); g.beam(ox, oy, nx, ny, 2.4, 0x7a2a50, 0.9); g.beam(ox, oy, nx, ny, 1.2, 0xff8ab8, 1); ox = nx; oy = ny; }
      if (f > 0) g.glowLine(x, y, x - Math.cos(a) * 50, y - Math.sin(a) * 50, 16, 0xfff0d0, 0.6);
      return needle(x, y, b, 1, 1);
    }
    case SERPENT: {
      const x1 = m?.[1] ?? 0, y1 = m?.[2] ?? 0, T = t - COIL_FROM, q = clamp(T / COIL, 0, 1);
      if (!top) {
        if (t < 0) return M.lane(z.x, z.y, z.a, 18, z.v, BITE_W);
        if (m?.[0]) return;
        if (T > 0 && q < 1) M.spot(x1, y1, COIL_R, q, VIOLET);
        return;
      }
      const G = 0x4fc06a, G2 = 0x9a5ae0;
      if (t < -0.05) return;
      if (t < COIL_FROM || m?.[0]) {
        const f = m?.[0] ? 1 - ease.inOutSine(clamp((t - 0.05) / 0.3, 0, 1)) : ease.outCubic(clamp((t + 0.05) / 0.09, 0, 1)); if (f <= 0.02) return;
        const N = 16, P: P2[] = Array.from({ length: N + 1 }, (_, i) => { const u = i / N, L = 16 + (z.v - 16) * f * u, v = Math.sin(u * 9 - clock * 20) * 7 * (1 - u) * Math.sin(Math.min(1, u * 3) * Q); return [z.x + c * L - s * v, z.y + s * L + c * v]; });
        snake(P, G, G2, 1); return;
      }
      // round and round its prey, tighter every moment
      const gone = clamp((T - COIL - 0.05) / 0.3, 0, 1); if (gone >= 1) return;
      const R = q < 1 ? lerp(66, COIL_R - 6, ease.outCubic(q * 1.6 > 1 ? 1 : q * 1.6)) : lerp(COIL_R - 6, 13, ease.outCubic(clamp((T - COIL) / 0.07, 0, 1))), N = 40, w0 = clock * 7, P: P2[] = Array.from({ length: N + 1 }, (_, i) => { const u = i / N, a = w0 + u * TAU * 1.3, r = R + (q < 1 ? 25 : 12) * (0.6 - u) + Math.sin(u * 19 - clock * 8) * 1.6; return [x1 + Math.cos(a) * r, y1 + Math.sin(a) * r * 0.9]; });
      snake(P, G, G2, 1 - gone); return;
    }
    case SACK: {
      const f = clamp(t / z.d, 0, 1);
      if (!top) {
        // the way it will take in the next moment
        if (t >= z.d) return; const T0 = Math.max(0, t), N = 12, D = 0.62;
        for (let i = 0; i < N; i++) { const a = T0 + (i / N) * D, b = T0 + ((i + 1) / N) * D; if (b > z.d) break; const A = sackAt(z, a / z.d), B = sackAt(z, b / z.d), q = 1 - i / N; g.beam(...A, ...B, SACK_R * 1.7, 0xff3040, 0.34 * q * (t < 0 ? k : 1)); if (i & 1) g.line(...A, ...B, M.hot(k), q); }
        const E = sackAt(z, 1); if (t > z.d - 0.8) M.spot(...E, SACK_R + 5, clamp(1 - (z.d - t) / 0.8, 0, 1));
        if (t > 0) { const [x, y] = sackAt(z, f); shade(g, x, y + 14, 15); }
        return;
      }
      const r0 = 26 + 20 * k, a0 = z.a - z.n * (1 - k) * 5, [x, y] = t < 0 ? [z.x + Math.cos(a0) * r0, z.y + Math.sin(a0) * r0 * 0.92 - 8 * (1 - k)] : sackAt(z, f), gone = clamp((t - z.d) / 0.3, 0, 1);
      if (gone >= 1) return;
      if (t > 0 && !gone) for (let j = 6; j; j--) { const [ax, ay] = sackAt(z, Math.max(0, (t - j * 0.018) / z.d)); g.disc(ax, ay, SACK_R - j * 1.4, 0xffd880, 0.16, true); }
      const hx = z.x + Math.cos(t < 0 ? a0 : z.a + z.n * f * TAU * 3) * 25, hy = z.y + Math.sin(t < 0 ? a0 : z.a + z.n * f * TAU * 3) * 22; if (!gone) { g.beam(hx, hy, x, y, 3.6, edge(0xd8a860)); g.beam(hx, hy, x, y, 2, 0xd8a860); }
      const X = new Xf(g, x, y, Math.atan2(y - hy, x - hx) - Q), w = 1 + gone * 0.35, al = 1 - gone, P = (e: number) => [-4 - e, -13 - e, 4 + e, -13 - e, 15 * w + e, 1, 13 * w + e, 11 + e, 5, 14 + e, -5, 14 + e, -13 * w - e, 11 + e, -15 * w - e, 1];
      if (al < 0.4) return;
      X.poly2(P(1.3), edge(0xc08a50)); X.poly2(P(0), 0xc08a50); X.poly2([-4, -13, 0, -13, -4, 13, -13 * w, 11, -15 * w, 1], 0xe0b070); X.poly2([-7, -19, 0, -14, 7, -19, 5, -11, -5, -11], edge(0xe0b070)); X.poly2([-5.4, -17.4, 0, -13, 5.4, -17.4, 4, -12, -4, -12], 0xe0b070); X.q(-5.5, -13.5, 11, 3.4, 0xd8344a);
      X.disc(1, 4, 6.4, edge(GOLD)); X.disc(1, 4, 5.2, GOLD); X.q(-0.4, 0.8, 2.8, 6.4, 0xfff0a8);
      return;
    }
    case TOPPLE: {
      const a = m?.[0] ?? z.a, f0 = clamp((k - 0.52) / 0.48, 0, 1), q = clamp((t - FALL + 0.17) / 0.17, 0, 1), lie = q * q;
      if (!top) {
        if (t < 0) { M.spot(z.x, z.y, CLUB_R); shade(g, z.x, z.y, 8 + 12 * f0, 0.5); return; }
        g.ellipse(z.x, z.y + 3, 24, 12, 0x2c2018, 0.75 * clamp((z.d + 0.3 - t) / 0.3, 0, 1), true);
        if (t < FALL && t > FALL - FALL_AIM - 0.25) M.lane(z.x, z.y, a, 14, FALL_L, FALL_W, clamp((t - FALL + FALL_AIM + 0.1) / (FALL_AIM + 0.1), 0, 1));
        return;
      }
      if (t < 0) {
        // up out of sight, then down on its head
        const up = clamp(k / 0.42, 0, 1); if (up < 1) { const [ox, oy] = [z.n, z.v]; return bat(ox + (z.x - ox) * up * 0.3, oy - 20 - up * up * 260, clock * 24, 1); }
        if (f0 > 0) { const h = 230 * (1 - f0 * f0); if (h > 20) for (const o of [-9, 0, 9]) g.beam(z.x + o, z.y - h - 110, z.x + o, z.y - h - 50, 2, 0xffe8b0, 0.5); bat(z.x, z.y - h - 52, Q, 1); }
        return;
      }
      const gone = clamp((t - z.d) / 0.28, 0, 1); if (gone >= 1) return;
      if (gone > 0) return bat(z.x + Math.cos(a) * 55 * (1 - gone), z.y + Math.sin(a) * 55 - Math.sin(gone * Math.PI) * 40, a + Math.PI + gone * 9, 1 - gone * 0.4);
      const rock = t < FALL - 0.17 ? Math.sin(t * 30) * 0.12 * Math.max(0, 1 - t * 3) + clamp((t - FALL + FALL_AIM) / FALL_AIM, 0, 1) * Math.sin(clock * 34) * 0.05 : 0; let d = ((a + Q + Math.PI) % TAU + TAU) % TAU - Math.PI; if (Math.abs(d) > 3) d = 3 * Math.sign(d);
      const b = -Q + d * lie + rock, L = 54 * (1 - 0.0 * lie);
      return bat(z.x + Math.cos(b) * L, z.y + Math.sin(b) * L, b + Math.PI, 1);
    }
    case BAT: {
      if (!top) { if (t < 0) for (let i = 0; i < z.n; i++) M.lane(z.x, z.y, stoneA(z, i), 48, 215, STONE_R); else for (let i = 0; i < z.n; i++) { const r = 40 + STONE_V * t; if (!((m?.[1] ?? 0) & (1 << i)) && r < 330) shade(g, z.x + Math.cos(stoneA(z, i)) * r, z.y + Math.sin(stoneA(z, i)) * r + 9, 9); } return; }
      if (t < 0) {
        // tossed up in front of him, and hanging there for the club
        const f = clamp((k - 0.2) / 0.8, 0, 1), h = Math.sin(f * Math.PI) * 44, q = clamp(k * 4, 0, 1); rock(z.x + c * 42, z.y + s * 36 - h + 4, 19 * q, f * 5, 1); return;
      }
      const r = 40 + STONE_V * t;
      for (let i = 0; i < z.n; i++) if (!((m?.[1] ?? 0) & (1 << i)) && r < 360) { const a = stoneA(z, i), x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r; for (const o of [-4, 4]) g.beam(x - Math.cos(a) * 36 - Math.sin(a) * o, y - Math.sin(a) * 36 + Math.cos(a) * o, x - Math.sin(a) * o, y + Math.cos(a) * o, 2, 0xfff0d0, 0.45); rock(x, y, STONE_R + 1, t * 14 + i, 1); }
      if (m?.[2] && t - m[2] < 0.3) { const q = (t - m[2]) / 0.3; rock(lerp(m[3], z.x, q), lerp(m[4], z.y, q) - Math.sin(q * Math.PI) * 14, STONE_R, -t * 20, 1); }
      return;
    }
    case TREE: {
      const back = clamp((t - TREE_D - 0.05) / 0.35, 0, 1), done = clamp((t - BACK - TREE_D - 0.1) / 0.3, 0, 1);
      if (!top) {
        if (t < 0) { M.fan(z.x, z.y, z.a, CROWN[0], CROWN[1], TREE_HALF); const a = z.a - z.n * TREE_HALF; g.ellipse(z.x + Math.cos(a) * 34, z.y + Math.sin(a) * 34 + 3, 16, 8, 0x2c2018, 0.8 * k, true); }
        else if (t > TREE_D && t < BACK) M.fan(z.x, z.y, z.a, 16, TRUNK, TREE_HALF, clamp((t - TREE_D) / (BACK - TREE_D), 0, 1));
        return;
      }
      if (done >= 1) return;
      const T = t > BACK - 0.3 ? t - BACK : t, r = back > 0 ? TRUNK : CROWN[1], lo = back > 0 ? 30 : CROWN[0];
      if (T > 0 && T < TREE_D + 0.1) for (let j = 1; j < 11; j++) { const a = treeAt(z, t - j * 0.012), b = treeAt(z, t - (j - 1) * 0.012); g.arc(z.x, z.y, (r + lo) / 2, (r - lo) * (1 - j / 14), Math.min(a, b), Math.max(a, b), j & 1 ? 0xa8f088 : 0xe8ffc8, 0.36 * (1 - j / 11)); }
      const up = ease.outBack(clamp(k * 1.4, 0, 1)), a = (t < 0 ? z.a - z.n * (TREE_HALF + 0.3 * k) + Math.sin(clock * 44) * 0.03 * k : treeAt(z)) + (done ? z.n * -0.5 * done : 0);
      return tree(a, lerp(lerp(58, 112, up), 56, back), lerp(0.55, 1, up) * (1 - done * 0.9) * (1 - back * 0.2), done ? 1 - done : 1);
    }
    case CAPE: {
      if (!top) { if (t < 0) M.fan(z.x, z.y, z.a, 14, CAPE_R, CAPE_HALF, k, VIOLET); return; }
      const f = ease.outCubic(clamp((t + 0.07) / 0.15, 0, 1)), q = clamp((t - 0.14) / 0.2, 0, 1); if (f <= 0 || q >= 1) return;
      // the whole mantle thrown open, white border last
      // the whole mantle thrown round: held at his shoulder, its hem far behind the hand that swings it
      const n = z.n || 1, lead = z.a - n * CAPE_HALF + n * CAPE_HALF * 2.1 * f, N = 16, span = CAPE_HALF * 2 * f * (1 - q), gone = 1 - q * 0.35;
      const E = (v: number, j: number): P2 => { const u = j / N, b = lead - n * (span * (1 - u) + 0.5 * (1 - v) * (1 - v) * (1 - q)), R = lerp(24, CAPE_R, v) * gone * (0.86 + 0.14 * Math.sin(u * Math.PI)) + v * 5 * Math.sin(u * 7.5 + clock * 16); return [z.x + Math.cos(b) * R, z.y - 6 + Math.sin(b) * R]; };
      for (const [v0, v1, col] of [[0, 1.03, edge(0xf4ecf0)], [0, 1, 0xf4ecf0], [0, 0.89, 0xc4304c]] as const) for (let j = 0; j < N; j++) for (let h = 0; h < 4; h++) { const a = lerp(v0, v1, h / 4), b = lerp(v0, v1, (h + 1) / 4); g.poly([...E(a, j), ...E(b, j), ...E(b, j + 1), ...E(a, j + 1)], col); }
      // three deep folds that run with the swing
      for (const [u, w, col] of [[3, 1.6, 0x9a1f3a], [8.5, 2, 0x9a1f3a], [13, 1.4, 0x9a1f3a], [5.4, 0.9, 0xe8506a], [11, 1, 0xe8506a]] as const) for (let h = 1; h < 7; h++) { const a = (h / 7) * 0.88, b = ((h + 1) / 7) * 0.88; g.poly([...E(a, u - w * a), ...E(b, u - w * b), ...E(b, u + w * b * 0.6), ...E(a, u + w * a * 0.6)], col); }
      for (let j = 0; j < N; j += 2) { const [x, y] = E(0.945, j + 0.5); g.rect(Math.round(x), Math.round(y), 2, 3, 0x7a5a78); }
      return;
    }
    case POUND: { if (!top && t < 0) M.spot(z.x + c * POUND_AT, z.y + s * POUND_AT, POUND_R); return; }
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
          for (const [w, h, col] of [[1, 1, 0x2fbf6a], [0.68, 0.76, 0x7affa0], [0.36, 0.5, 0xf0fff4]] as const) { const q = Math.sin(clock * 30 + i) * 3, lift = u * 16; g.poly([x - W * w, y - lift, x - W * w * 0.7, y - H * h * 0.5 - lift, x + q, y - H * h - lift, x + W * w * 0.7, y - H * h * 0.5 - lift, x + W * w, y - lift, x, y + 5 * w - lift], col, 1 - u * 0.5); }
        }
      }
      return;
    }
    case SPORE: {
      if (top || t < 0) return;
      const a = clamp(t / 0.25, 0, 1) * clamp((z.d - t) / 0.7, 0, 1), r = 0.75 + 0.25 * ease.outCubic(clamp(t / 0.4, 0, 1));
      g.ellipse(z.x, z.y, SPORE_R * r, SPORE_R * 0.86 * r, 0xb040c0, 0.26 * a, true);
      for (let i = 0; i < 7; i++) { const b = (i * TAU) / 7 + clock * 0.25, d = SPORE_R * 0.62 * r; g.disc(z.x + Math.cos(b) * d, z.y + Math.sin(b) * d * 0.86, 9 + Math.sin(clock * 2 + i) * 1.6, 0xe08af0, 0.24 * a, true); }
      g.ring(z.x, z.y, SPORE_R * r, 1.4, 0xf4b0ff, 0.8 * a, 0.86);
      return;
    }
  }

  // ---------------- pieces of it ----------------
  function crow(x: number, y: number, a: number, flap: number, f: number, al: number) {
    const X = new Xf(g, x, y, a), B = 0x6a50b0, w = 11 * f, tip = flap * 5 * f;
    for (const o of [-1, 1]) { X.poly2([4 * f, 0, 1 * f, o * (w * 0.6), -5 * f - tip, o * (w + 1.5), -3.6 * f, 0], edge(B), al); X.poly2([3 * f, 0, 0.4 * f, o * w * 0.55, -4 * f - tip, o * w, -2.8 * f, 0], o < 0 ? 0x9a84e0 : B, al); }
    X.poly2([8 * f, 0, 1, -3.4 * f, -9 * f, -1.4 * f, -11 * f, 0, -9 * f, 1.4 * f, 1, 3.4 * f], edge(0x44327a), al); X.poly2([7 * f, 0, 1, -2.2 * f, -8 * f, 0, 1, 2.2 * f], 0x44327a, al); X.tri(6 * f, -1.6 * f, 11 * f, 0, 6 * f, 1.6 * f, GOLD, al);
  }
  function needle(x: number, y: number, a: number, f: number, al: number) {
    const X = new Xf(g, x, y, a), L = 56 * f; X.poly2([-4, 0, 12 * f, -4.6, L, -3, L + 2, 0, L, 3, 12 * f, 4.6], edge(BONE), al); X.poly2([-2, 0, 12 * f, -3.2, L - 1, -1.8, L - 1, 1.8, 12 * f, 3.2], BONE, al); X.poly2([-2, 0, 12 * f, -3.2, L - 1, -1.8, L - 1, -0.4], 0xffffff, al);
    for (const u of [0.72, 0.8, 0.88]) X.q(L * u, -3.4, 2.4, 6.8, 0xff8ab8, al);
  }
  function snake(P: P2[], a: number, b: number, al: number) {
    const n = P.length - 1, w = (i: number) => (i < n * 0.34 ? lerp(2, 10.5, Math.sqrt(i / (n * 0.34))) : 10.5);
    for (const [o, col] of [[2.8, edge(a)], [0, a]] as const) for (let i = 0; i < n; i++) { g.beam(...P[i], ...P[i + 1], w(i) + o, col, al); g.disc(...P[i + 1], (w(i + 1) + o) / 2, col, al); }
    // a chain of lozenges down its back
    for (let i = 2; i < n - 1; i += n > 20 ? 3 : 2) { const [x, y] = P[i], h = Math.atan2(P[i + 1][1] - y, P[i + 1][0] - x), X = new Xf(g, x, y, h); X.poly2([-5, 0, 0, -3.4, 5, 0, 0, 3.4], b, al); X.poly2([-3, 0, 0, -2, 0, 0], 0xe4c8ff, al); }
    const [hx, hy] = P[n], h = Math.atan2(hy - P[n - 1][1], hx - P[n - 1][0]), X = new Xf(g, hx, hy, h), tg = Math.sin(clock * 24) > 0 ? 6 : 2;
    X.line2(12, 0, 15 + tg, -2, 0xff5a7a); X.line2(12, 0, 15 + tg, 2, 0xff5a7a);
    X.poly2([-6, -5, 2, -10, 15, -3, 15, 3, 2, 10, -6, 5], edge(a), al); X.poly2([-5, -4, 2, -8.4, 13.4, -2.2, 13.4, 2.2, 2, 8.4, -5, 4], a, al); X.poly2([-5, -4, 2, -8.4, 13.4, -2.2, 3, -1], mix(a, 0xffffff, 0.4), al); X.poly2([-3, 0, 2, -3.4, 9, 0, 2, 3.4], b, al);
  }
  function bat(x: number, y: number, a: number, f: number) { const X = new Xf(g, x, y, a); void f; club(X, same); }
  function rock(x: number, y: number, r: number, a: number, al: number) {
    if (r < 2) return; const X = new Xf(g, x, y, a), P = (f: number) => [-1, -0.3, -0.45, -0.95, 0.4, -0.9, 1, -0.2, 0.75, 0.7, -0.1, 1, -0.85, 0.6].map((q) => q * r * f);
    X.poly2(P(1.12), edge(0x98a2b8), al); X.poly2(P(0.96), 0x98a2b8, al); X.poly2([-0.9, -0.28, -0.42, -0.88, 0.38, -0.84, 0.1, -0.2].map((q) => q * r), 0xd4dcec, al); X.poly2([0.9, -0.18, 0.7, 0.64, -0.08, 0.9, 0.1, -0.2].map((q) => q * r), 0x6c7690, al);
  }
  function tree(a: number, r: number, f: number, al: number) {
    const C = Math.cos(a), S = Math.sin(a), X = new Xf(g, z.x, z.y, a), B = 0x9a6438;
    // roots at his fist, still full of earth
    for (const o of [-1, 0, 1]) limb(g, [X.pt(22, o * 3), X.pt(12, o * 9), X.pt(4, o * 15)] as P2[], 6 * f, 2, B, al);
    limb(g, [[z.x + C * 20, z.y + S * 20], [z.x + C * r * 0.6, z.y + S * r * 0.6], [z.x + C * r, z.y + S * r]], 15 * f, 9 * f, B, al);
    const sway = Math.sin(clock * 9) * 2, D: [number, number, number][] = [[-30, -18, 18], [-30, 18, 18], [-6, -30, 20], [-6, 30, 20], [20, -20, 20], [20, 20, 20], [34, 0, 17], [0, 0, 27]];
    for (const [o, col] of [[2, edge(0x2f8a54)], [0, 0x2f8a54]] as const) for (const [u, v, q] of D) g.disc(z.x + C * (r + u * f) - S * v * f, z.y + S * (r + u * f) + C * v * f, (q + o) * f, col, al, al < 1);
    for (const [u, v, q] of D) g.disc(z.x + C * (r + u * f * 0.9) - S * v * 0.9 * f - 2, z.y + S * (r + u * f * 0.9) + C * v * 0.9 * f - 4 + sway * 0.3, q * 0.7 * f, 0x46ac5c, al, al < 1);
    for (let i = 0; i < 22; i++) { const b = hash2(i, 3) * TAU, d = Math.sqrt(hash2(i, 8)) * 42 * f; leaf(new Xf(g, z.x + C * r + Math.cos(b) * d, z.y + S * r + Math.sin(b) * d, 0), 0, 0, 10 * f, 3.4 * f, b + sway * 0.1, i % 3 ? 0x7ad468 : 0xb4f08a, same); }
  }
}
