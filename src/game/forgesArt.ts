// How the blows of forges.ts look: their marks on the ground, molten metal, steam, an anvil that has been struck, an axe that
// has left its hands, wind and clods. The bodies of the smith and of the warchief are moved in fortsArt.ts.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, lerp, mix } from '../engine/math';
import { noted, type P2 } from './blows';
import { VIOLET, marks } from './blowsArt';
import { edge } from './figures';
import {
  ANVIL, ANVIL_R, ANVIL_V, ANVIL_W, BLAST_R, BRAND, BRAND_AT, BRAND_R, CAST, CAST_R, CLODS, CLOD_R, HAUL, DRAG_HALF, DRAG_R, DRAG_RUN, DROPS, DROP_AT, DROP_R, FETCH, FETCH_W, GUST, GUST_FROM, GUST_HALF, KNOCK, KNOCK_AIM, LUNGE, LUNGE_R, LUNGE_W, POLE, POLE_D, POLE_L, POLE_W,
  REAP, REAP_HALF, RIP, RIP_R, RUSH, RUSH_W, SLAG, SLAG_R, SMELT, SMELT_D, SMELT_HALF, SMELT_W, SPLIT, SPLIT_W, STEAM, STEAM_R, axeAt, clodAt, clodT, dropAt, gustAt, poleA, slagAt, smeltAt,
} from './forges';
import { greataxe } from './fortsArt';
import type { Zone } from './zones';

const Q = Math.PI / 2, HOT = 0xff9a3a, BRIGHT = 0xfff0a0, IRON = 0x7c879e, same = (q: number) => q;
const shade = (g: Gfx, x: number, y: number, w: number, a = 0.4) => g.ellipse(x, y, w, w * 0.4, 0x140c10, a, true);
/** metal as it cools: 1 white hot, 0 black */
const heat = (k: number) => (k > 0.66 ? mix(HOT, BRIGHT, Math.min(1, (k - 0.66) * 3)) : k > 0.33 ? mix(0xd0402c, HOT, (k - 0.33) * 3) : mix(0x4a3440, 0xd0402c, Math.max(0, k) * 3));

export function drawForge(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const M = marks(g, z, clock), { k, t, c, s, blink } = M, m = z.mem;
  if (!top && z.k <= HAUL) noted(z, clock, px, py, z.k === FETCH ? RIP + 0.3 : z.k === POLE ? POLE_D : z.k === ANVIL ? KNOCK + 0.2 : 0.16);
  switch (z.k) {
    case SMELT: {
      if (top) return;
      if (t < 0) return M.fan(z.x, z.y, z.a, 16, z.v, SMELT_HALF);
      // a crescent of metal, poured out along the edge of the swing
      const n = z.n, a1 = smeltAt(z), a0 = z.a - n * SMELT_HALF, f = clamp((t - SMELT_D) / (z.d - SMELT_D - 0.1), 0, 1), out = clamp((z.d + 0.1 - t) / 0.4, 0, 1), N = 22, span = a1 - a0;
      // a crisp inner edge, and tongues of it thrown outwards
      const P = (o: number, j: number, w: number): P2 => { const u = j / N, a = a0 + span * u, q = Math.sin(Math.min(1, Math.min(u + 0.04, 1.04 - u) * 5) * Q), lick = o ? 4 + 13 * hash2(j, 11) * (j & 1 ? 1 : 0.15) : 0, R = z.v - SMELT_W * 0.5 + (o ? SMELT_W * 0.3 * w + lick * w : -SMELT_W * 0.42 * w) * q; return [z.x + Math.cos(a) * R, z.y + Math.sin(a) * R]; };
      for (const [w, col, al] of [[1.14, 0x2c1a20, 0.9], [1, heat(0.62 - f * 0.6), 1], [0.7, heat(0.95 - f * 0.75), 1], [0.36, heat(1.2 - f * 1.1), 1]] as const) for (let j = 0; j < N; j++) g.poly([...P(0, j, w), ...P(1, j, w), ...P(1, j + 1, w), ...P(0, j + 1, w)], col, al * out, true);
      if (f < 0.8) for (let j = 1; j < N; j += 4) { const [x, y] = P(0, j, 0); g.glow(x, y, 26, HOT, 0.42 * (1 - f)); const q = (clock * 1.1 + hash2(j, 3)) % 1; g.disc(x + (hash2(j, 7) - 0.5) * 10, y, q * 3, BRIGHT, (1 - q) * out); }
      if (t < SMELT_D + 0.1) for (let j = 1; j < 11; j++) { const b0 = smeltAt(z, t - j * 0.012), b1 = smeltAt(z, t - (j - 1) * 0.012), q = 1 - j / 11; g.arc(z.x, z.y, z.v - 26 * q, 52 * q, Math.min(b0, b1), Math.max(b0, b1), j & 1 ? HOT : BRIGHT, 0.45 * q); }
      return;
    }
    case BRAND: {
      if (top) { if (t > BRAND_AT && t < BRAND_AT + 0.4) column(z.x, z.y, (t - BRAND_AT) / 0.4, 74, 24); return; }
      if (t < 0) return M.spot(z.x, z.y, BRAND_R);
      if (t > BRAND_AT + 0.1) return;
      // the print of the hammer's face, glowing brighter until it goes off
      const f = clamp(t / BRAND_AT, 0, 1); M.spot(z.x, z.y, BLAST_R, f, VIOLET);
      const w = 19, h = 13, q = 0.35 + f * 0.65 + (f > 0.7 && blink ? 0.2 : 0);
      g.poly([z.x - w - 2, z.y - h, z.x + w + 2, z.y - h, z.x + w + 2, z.y + h, z.x - w - 2, z.y + h], 0x2c1a20, 0.9, true); g.rect(z.x - w, z.y - h + 2, w * 2, h * 2 - 4, heat(q * 0.6)); g.rect(z.x - w + 3, z.y - h + 5, w * 2 - 6, h * 2 - 10, heat(q)); for (const o of [-1, 0, 1]) g.rect(z.x + o * 10 - 2, z.y - h + 5, 4, h * 2 - 10, heat(q * 1.2));
      g.glow(z.x, z.y, 40, HOT, 0.3 + f * 0.5);
      return;
    }
    case STEAM: {
      if (!top) { if (t < 0) M.spot(z.x, z.y, STEAM_R, k, VIOLET); return; }
      if (t > z.d) return;
      if (t < 0) { for (let i = 0; i < 7; i++) { const q = (clock * 1.8 + i / 7) % 1, a = hash2(i, 4) * TAU; g.disc(z.x + Math.cos(a) * (18 + q * 16), z.y + 22 - q * 20, 3 + q * 6, 0xf0f4ff, 0.5 * (1 - q) * k, true); } return; }
      // it bursts outwards as one rolling wall, tears into wisps, and is gone
      const f = ease.outCubic(clamp(t / 0.2, 0, 1)), thin = clamp((t - 0.12) / 0.3, 0, 1), N = 40;
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + hash2(i, 4) * 0.2, r1 = STEAM_R * f * (0.96 - hash2(i, 6) * 0.1), r0 = lerp(r1 * 0.45, r1, thin); g.beam(z.x + Math.cos(a) * r0, z.y + Math.sin(a) * r0 * 0.9, z.x + Math.cos(a) * r1, z.y + Math.sin(a) * r1 * 0.9, 7 * (1 - thin), i & 1 ? 0xf4f8ff : 0xd0dcf4, 0.8 * (1 - thin)); }
      const puffs = Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU + clock * 0.3, r = STEAM_R * f * (0.93 + hash2(i, 8) * 0.09), w = (10 + hash2(i, 2) * 7) * (0.45 + 0.55 * f) * (1 - clamp((t - 0.1 - hash2(Math.floor(i / 3), 9) * 0.13) / 0.12, 0, 1) ** 2); return [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.9 - thin * 14, w] as const; });
      for (const [dy, e, col] of [[1, 1.8, 0x8a98bc], [0, 0, 0xd4e0f6], [-2.5, -3, 0xffffff]] as const) for (const [X, Y, w] of puffs) if (w > 1.2 && w + e > 0.6) g.disc(X, Y + dy, w + e, col, 1);
      return;
    }
    case LUNGE: {
      const x = z.x + c * z.v, y = z.y + s * z.v;
      if (!top) { if (t < 0) { M.lane(z.x, z.y, z.a, 16, z.v - LUNGE_R * 0.7, LUNGE_W); M.spot(x, y, LUNGE_R); } else crater(x, y, 25, clamp((z.d + 0.3 - t) / 0.3, 0, 1)); return; }
      if (t > -0.12 && t < 0.18) { const q = 1 - clamp(t / 0.18, 0, 1); for (const o of [-14, -5, 5, 14]) g.beam(z.x - s * o, z.y + c * o, x - s * o * 0.6, y + c * o * 0.6, 3.4 * q, o * o < 40 ? 0xfff0d0 : HOT, 0.6 * q); }
      return;
    }
    case ANVIL: {
      const T = t - KNOCK, a = m?.[0] ?? z.a, f = clamp((k - 0.3) / 0.7, 0, 1);
      if (!top) {
        if (t < 0) { M.spot(z.x, z.y, ANVIL_R); shade(g, z.x, z.y, 6 + 12 * f, 0.5); return; }
        if (T < 0) { crater(z.x, z.y + 4, 24, 1); if (T > -KNOCK_AIM - 0.25) M.lane(z.x, z.y, a, 18, 250, ANVIL_W, clamp((T + KNOCK_AIM + 0.15) / (KNOCK_AIM + 0.15), 0, 1)); }
        return;
      }
      if (t < 0) {
        // up out of his hands, and down again
        const up = clamp(k / 0.34, 0, 1), h = f > 0 ? 210 * (1 - f * f) : 0;
        if (up < 1) return anvil(lerp(z.n, z.x, up * 0.3), z.v - 40 - up * up * 220, clock * 5, 1);
        if (h > 14) for (const o of [-11, 0, 11]) g.beam(z.x + o, z.y - h - 70, z.x + o, z.y - h - 16, 2, 0xffe0b0, 0.5);
        return anvil(z.x, z.y - h - 4, (1 - f) * 0.7, 1);
      }
      if (T < 0) { const q = clamp(1 - t * 5, 0, 1); return anvil(z.x, z.y - 4 + q * 3, 0, 1); }
      if (m?.[1]) { const q = (t - m[1]) / 0.4; if (q > 1) return; const r = m[2] * (1 - q); return anvil(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r - Math.sin(q * Math.PI) * 26, -q * 12, 1); }
      const r = ANVIL_V * T; if (r > 460) return; const x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r;
      for (const o of [-9, 0, 9]) g.beam(x - Math.cos(a) * Math.min(r, 74) - Math.sin(a) * o, y - Math.sin(a) * Math.min(r, 74) + Math.cos(a) * o, x - Math.sin(a) * o, y + Math.cos(a) * o, o ? 3 : 7, o ? HOT : BRIGHT, 0.55);
      shade(g, x, y + 13, 13); g.glow(x, y, 34, HOT, 0.6);
      return anvil(x, y, T * 13, 1, 0.5);
    }
    case CAST: {
      const hx = z.n, hy = z.v, dir = z.x >= hx ? 1 : -1;
      if (!top) {
        if (t < 0) { M.spot(z.x, z.y, CAST_R); return; }
        const f = clamp(t / z.d, 0, 1), out = clamp((z.d + 0.2 - t) / 0.35, 0, 1);
        blob(z.x, z.y, CAST_R * 0.86 * ease.outCubic(clamp(t / 0.1, 0, 1)), 1 - f * 0.8, out, 3);
        for (let i = 0; i < DROPS; i++) { const [x, y] = dropAt(z, i), u = clamp(t / DROP_AT, 0, 1); if (u < 1) M.spot(x, y, DROP_R, u, VIOLET); else blob(x, y, DROP_R * 0.95, 0.95 - (t - DROP_AT) * 1.2, out, i); }
        return;
      }
      if (t < 0.04) {
        // his hammer under a head of metal, bigger and bigger, until he can hardly hold it
        const up = clamp(k / 0.62, 0, 1), f = clamp((t + 0.1) / 0.11, 0, 1), a0 = -Q - dir * (0.3 + 0.35 * up), a1 = Math.atan2(z.y - hy, z.x - hx); let d = a1 - a0; while (d * dir < -0.3) d += dir * TAU;
        const a = a0 + d * f * f, L = lerp(66, Math.hypot(z.x - hx, z.y - hy), f * f), x = hx + Math.cos(a) * L, y = hy + Math.sin(a) * L, S = 10 + 26 * ease.outCubic(up) + Math.sin(clock * 24) * 1.2, X = new Xf(g, x, y, a);
        for (let i = 0; i < 4; i++) { const q = (clock * 1.4 + i / 4) % 1; g.disc(x + (hash2(i, 6) - 0.5) * S * 1.5, y + S * 0.4 + q * q * 46, 3.4 * (1 - q) + 1, heat(1 - q * 0.5), 1); }
        const P = (e: number) => [-S * 0.6 - e, -S - e, S * 0.55 + e, -S * 1.06 - e, S * 0.72 + e, -S * 0.2, S * 0.6 + e, S + e, -S * 0.5 - e, S * 1.04 + e, -S * 0.72 - e, S * 0.1];
        g.glow(x, y, S * 2.6, HOT, 0.7); X.poly2(P(2.4), edge(0xe0602a)); X.poly2(P(0), 0xe0602a); X.poly2(P(-3), HOT); X.poly2(P(-S * 0.3), BRIGHT); if (f > 0) for (const o of [-S * 0.8, 0, S * 0.8]) { const [ux, uy] = X.pt(0, o); g.beam(ux, uy, ux + Math.sin(a) * 40 * dir * -1, uy - Math.cos(a) * 40 * dir * -1 - 20, 6, HOT, 0.35); }
        return;
      }
      for (let i = 0; i < DROPS; i++) { const [x, y] = dropAt(z, i), u = t / DROP_AT; if (u > 1) continue; const X = lerp(z.x, x, u), Y = lerp(z.y, y, u) - Math.sin(u * Math.PI) * 78; for (let j = 3; j; j--) { const v = Math.max(0, u - j * 0.035); g.disc(lerp(z.x, x, v), lerp(z.y, y, v) - Math.sin(v * Math.PI) * 78, 7 - j * 1.6, HOT, 0.5); } g.glow(X, Y, 24, HOT, 0.6); g.disc(X, Y, 8, edge(0xe0602a)); g.disc(X, Y, 6.8, HOT); g.disc(X - 1.5, Y - 1.5, 3.6, BRIGHT); }
      return;
    }
    case REAP: { if (!top && t < 0) M.fan(z.x, z.y, z.a, 18, z.v, REAP_HALF); return; }
    case SPLIT: {
      if (!top) {
        if (t < 0) return M.lane(z.x, z.y, z.a, 18, z.v, SPLIT_W);
        // the ground stands open, jagged, for a moment
        const out = clamp((z.d + 0.3 - t) / 0.35, 0, 1), N = 9, w = (i: number) => (i === 0 || i === N ? 0 : 5 + hash2(i, 3) * 5) * out, P = (i: number, o: number, q: number): P2 => { const u = lerp(34, z.v, i / N), v = (hash2(i, 9) - 0.5) * 9 + o * w(i) * q; return [z.x + c * u - s * v, z.y + s * u + c * v]; };
        for (const [q, col] of [[1.7, 0x4a3a3a], [1, 0x140c14], [0.4, 0xff7a4a]] as const) for (let i = 0; i < N; i++) g.poly([...P(i, -1, q), ...P(i + 1, -1, q), ...P(i + 1, 1, q), ...P(i, 1, q)], col, out, true);
        return;
      }
      if (t > 0 && t < 0.16) g.glowLine(z.x + c * 30, z.y + s * 30, z.x + c * z.v, z.y + s * z.v, 30 * (1 - t / 0.16), 0xffe0d0, 0.9 * (1 - t / 0.16));
      return;
    }
    case FETCH: {
      const [x, y] = axeAt(z);
      if (!top) {
        if (t < 0) return M.lane(z.x, z.y, z.a, 18, z.v, FETCH_W);
        if (t < RIP) crater(x, y + 6, 22, 1);
        if (t < RUSH) return M.lane(z.x, z.y, z.a, 0, z.v, RUSH_W, clamp(t / RUSH, 0, 1), VIOLET);
        if (t < RIP) M.spot(x, y, RIP_R, clamp((t - RUSH) / (RIP - RUSH), 0, 1));
        return;
      }
      if (t > RIP - 0.22) return;
      if (t < 0.03) { if (t < -0.13) return; const f = clamp((t + 0.13) / 0.14, 0, 1), X = lerp(z.x + c * 30, x, f), Y = lerp(z.y + s * 30, y, f); for (let j = 1; j < 5; j++) g.disc(X - c * j * 14, Y - s * j * 14, 26 - j * 4, 0xffd8c8, 0.16, true); greataxe(new Xf(g, X, Y, clock * 40), same); return; }
      const q = Math.sin(t * 46) * 0.16 * Math.exp(-t * 7), X = new Xf(g, x - c * 30, y - 50, Math.atan2(56, c * 34) + q); shade(g, x, y + 8, 24); greataxe(X, same);
      return;
    }
    case GUST: {
      const r = gustAt(z), H = GUST_HALF;
      if (!top) { if (t < 0) M.fan(z.x, z.y, z.a, GUST_FROM * 0.6, 235, H); return; }
      if (t < 0) return;
      let R = r, a = z.a, al = 1, way = 1;
      if (m?.[0]) { const q = (t - m[0]) / 0.35; if (q > 1) return; R = lerp(m[1], 20, q); al = 1 - q * 0.6; way = -1; }
      if (R > 440) return;
      // a crescent: thick in the middle, sharp at its horns, its tail torn to streaks
      const N = 18, E = (j: number, o: number): P2 => { const u = (j / N) * 2 - 1, b = a + u * H, q = 1 - u * u, d = R - (1 - q) * 18 * way + o * q; return [z.x + Math.cos(b) * d, z.y + Math.sin(b) * d]; };
      for (const [o0, o1, col, w] of [[-30, 0, 0xff8a7a, 0.28], [-16, 3, 0xff8a7a, 0.6], [-9, 2, 0xffe4d8, 0.95], [-3, 2, 0xffffff, 1]] as const) for (let j = 0; j < N; j++) g.poly([...E(j, o0 * way), ...E(j, o1 * way), ...E(j + 1, o1 * way), ...E(j + 1, o0 * way)], col, w * al, true);
      for (let j = 2; j < N - 1; j += 3) { const L = 26 + hash2(j, 5) * 34, A = E(j, -14 * way), B = E(j, (-14 - L) * way); g.line(...A, ...B, 0xffd0c0, 0.5 * al); }
      return;
    }
    case POLE: {
      if (!top) {
        if (t < 0) { M.round(z.x, z.y, POLE_L - POLE_W, POLE_L + POLE_W); g.ring(z.x, z.y, POLE_L - POLE_W, 1.6, M.hot(k), 0.9); }
        // where he will be in a moment
        if (t < POLE_D) { const T0 = Math.max(0, t); for (let i = 0; i < 9; i++) { const a = poleA(z, T0 + i * 0.045), b = poleA(z, T0 + (i + 1) * 0.045); if (T0 + i * 0.045 < POLE_D) g.arc(z.x, z.y, POLE_L, POLE_W * 1.8, Math.min(a, b), Math.max(a, b), 0xff3040, 0.42 * (1 - i / 9) * (t < 0 ? k : 1)); } }
        if (t > -0.28) crater(z.x, z.y + 4, 17, clamp((z.d + 0.3 - t) / 0.3, 0, 1));
        return;
      }
      if (t < -0.3 || t > POLE_D + 0.1) return;
      const f = clamp((t + 0.3) / 0.06, 0, 1), a = poleA(z), tilt = t > 0 ? Math.cos(a) * 0.2 : 0; greataxe(new Xf(g, z.x + tilt * 60, z.y - 52 - (1 - f) * 60, Q + tilt), same);
      return;
    }
    case HAUL: {
      const x = z.x + c * z.v, y = z.y + s * z.v;
      if (!top) {
        if (t < 0) { if (z.v > 20) M.lane(z.x, z.y, z.a, 0, z.v, 9, clamp((t + z.w) / (z.w - DRAG_RUN), 0, 1)); M.fan(x, y, z.a, 14, DRAG_R, DRAG_HALF); const f = clamp(1 + t / DRAG_RUN, 0, 1); if (f > 0) { const L = z.v * f; g.beam(z.x - c * 30, z.y - s * 30 + 12, z.x + c * (L - 34), z.y + s * (L - 34) + 12, 5, 0x1c1216, 0.8); g.beam(z.x + c * (L - 90), z.y + s * (L - 90) + 12, z.x + c * (L - 34), z.y + s * (L - 34) + 12, 2, HOT, 0.9); } }
        else for (let i = 0; i < CLODS; i++) { const T = clodT(i), [X, Y] = clodAt(z, i); if (t < T) M.spot(X, Y, CLOD_R, clamp((t + 0.1) / (T + 0.1), 0, 1)); }
        return;
      }
      for (let i = 0; i < CLODS; i++) { const T = clodT(i), u = t / T; if (u < 0 || u > 1) continue; const [X, Y] = clodAt(z, i), X0 = x + c * 46, Y0 = y + s * 46, bx = lerp(X0, X, u), by = lerp(Y0, Y, u) - Math.sin(u * Math.PI) * (50 + i * 16); clod(bx, by, 12 + (i & 1) * 2, t * 7 + i * 2); }
      return;
    }
    case SLAG: {
      for (let i = 0; i < z.n; i++) {
        const [x, y] = slagAt(z, i);
        if (t < 0) {
          if (!top) { g.ellipse(x, y, SLAG_R, SLAG_R * 0.82, 0xff3040, 0.12 + k * 0.2, true); g.ring(x, y, SLAG_R, 1.4, k > 0.7 && blink ? 0xffffff : 0xff5464, 0.9, 0.82); g.ring(x, y, SLAG_R * k, 1, 0xffffff, 0.5, 0.82); }
          // it comes down in one glowing lump
          else if (t > -0.45) { const f = 1 + t / 0.45, Y = y - (1 - f * f) * 78; for (let j = 3; j > 0; j--) g.disc(x, Y - j * 6, 5 - j, HOT, 0.6 - j * 0.12); g.disc(x, Y, 6, edge(0xe0602a)); g.disc(x, Y, 5, HOT); g.disc(x - 1, Y - 1, 2.6, BRIGHT); g.glow(x, Y, 26, HOT, 0.7); }
          continue;
        }
        if (top || t > z.d) continue;
        blob(x, y, SLAG_R * (0.6 + 0.4 * ease.outCubic(clamp(t / 0.12, 0, 1))), 1 - (t / z.d) * 1.15, clamp((1 - t / z.d) / 0.2, 0, 1), i);
      }
    }
  }

  // ---------------- pieces of it ----------------
  /** a pool of metal, h how hot */
  function blob(x: number, y: number, r: number, h: number, al: number, i: number) {
    if (al <= 0) return;
    g.ellipse(x, y + 1, r + 1.8, (r + 1.8) * 0.8, 0x3a2430, al); g.ellipse(x, y, r, r * 0.78, heat(clamp(h - 0.3, 0, 1)), al); g.ellipse(x, y, r * 0.8 * (0.5 + h * 0.5), r * 0.6 * (0.5 + h * 0.5), heat(h), al);
    if (h > 0.4) { g.ellipse(x - r * 0.12, y - 1, r * 0.44 * h, r * 0.3 * h, BRIGHT, al); g.glow(x, y, r * 1.9, HOT, 0.5 * h * al); for (let j = 0; j < 2; j++) { const u = (clock * 1.3 + j / 2 + i * 0.3) % 1; g.disc(x + Math.cos(j * 3 + i) * r * 0.4, y + Math.sin(j * 3) * r * 0.24, u * 3, BRIGHT, (1 - u) * al); } }
  }
  /** fire that shoots up out of the ground: broad below, gone from the foot */
  function column(x: number, y: number, u: number, H: number, W: number) {
    const h = H * ease.outCubic(clamp(u * 2.6, 0, 1)), lift = u * u * 34;
    g.glow(x, y - 18, 56, HOT, 0.9 * (1 - u));
    for (const [w, v, col] of [[1, 1, 0xe0502a], [0.7, 0.8, HOT], [0.38, 0.56, BRIGHT]] as const) { const q = Math.sin(clock * 30 + w * 9) * 4, W1 = W * w * (1 - u * 0.7); g.poly([x - W1, y - lift, x - W1 * 0.62, y - h * v * 0.55 - lift, x + q, y - h * v - lift, x + W1 * 0.62, y - h * v * 0.5 - lift, x + W1, y - lift, x, y + 7 * w - lift], col, 1 - u * 0.6); }
  }
  function crater(x: number, y: number, r: number, al: number) {
    if (al <= 0) return;
    g.ellipse(x, y, r, r * 0.52, 0x1c1216, 0.75 * al, true); for (let i = 0; i < 7; i++) { const a = (i * TAU) / 7 + 0.4, L = r * (1.15 + hash2(i, 5) * 0.4); g.tri(x + Math.cos(a) * r * 0.7 - Math.sin(a) * 3, y + (Math.sin(a) * r * 0.7 + Math.cos(a) * 3) * 0.55, x + Math.cos(a) * r * 0.7 + Math.sin(a) * 3, y + (Math.sin(a) * r * 0.7 - Math.cos(a) * 3) * 0.55, x + Math.cos(a) * L, y + Math.sin(a) * L * 0.55, 0x1c1216, 0.75 * al, true); }
  }
  function anvil(x: number, y: number, a: number, f: number, hot = 0) {
    const X = new Xf(g, x, y, a), I = mix(IRON, HOT, hot), P = [-19, -11, 13, -11, 24, -7, 13, -2, 7, -1, 6, 5, 13, 11, -13, 11, -6, 5, -7, -1, -15, -3].map((q) => q * f);
    const wide = P.map((q, i) => q + (i & 1 ? Math.sign(q) * 1.5 : Math.sign(q) * 1.6)); X.poly2(wide, edge(I)); X.poly2(P, I); X.poly2([-19, -11, 13, -11, 22, -7.6, 13, -7.4, -18, -7.4].map((q) => q * f), mix(0xd4dcec, BRIGHT, hot)); X.poly2([-6, 5, 6, 5, 13, 11, -13, 11].map((q) => q * f), mix(0x565f76, HOT, hot * 0.6)); X.q(-4 * f, -5 * f, 7 * f, 2 * f, mix(0x565f76, HOT, hot * 0.6));
  }
  function clod(x: number, y: number, r: number, a: number) {
    const X = new Xf(g, x, y, a), P = (f: number) => [-1, -0.3, -0.4, -1, 0.5, -0.86, 1, 0, 0.6, 0.8, -0.3, 1, -0.9, 0.5].map((q) => q * r * f);
    X.poly2(P(1.14), edge(0x8a7462)); X.poly2(P(0.96), 0x8a7462); X.poly2([-0.9, -0.28, -0.36, -0.9, 0.46, -0.78, 0.1, -0.1].map((q) => q * r), 0xc0a890); X.poly2([0.9, 0, 0.54, 0.7, -0.26, 0.9, 0.1, -0.1].map((q) => q * r), 0x5a4a44);
  }
}
