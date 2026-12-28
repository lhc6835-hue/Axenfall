// How the blows of brawls.ts look: their marks on the ground, and whatever has left the hands of the chief and the hero (a
// goblin, a cleaver, a strip of turf, a shield, friends, lightning). Their own bodies are moved in folkArt.ts.
import { Xf, type Gfx } from '../engine/gfx';
import { clamp, ease, hash2, lerp, mix } from '../engine/math';
import { noted, type P2 } from './blows';
import { VIOLET, marks, sweep } from './blowsArt';
import {
  AIMED, ALLY, BASH, BASH_L, BASH_W, BOLT, BOLT_R, BOLT_T, CHOP, CHOP_W, HANG, HELD, ICE_R, LEAP_D, LEAP_L, LOOP, LOOP_BACK, LOW, LOW_D, POUNCE, RICO, RIP, RIP_HALF, RIP_MORE, RUSH_D, SHOT_D, SLASH, SLASH_HALF, SOD, SOD_STEP, SOD_W, STABS, STAB_FAN, STAB_GAP, STAB_W, TOSS, TOSS_R,
  boltAt, loopAt, lowAt, sodAt, stabA,
} from './brawls';
import { block, edge, palm } from './figures';
import { cleaver, crest } from './folkArt';
import type { Zone } from './zones';

const Q = Math.PI / 2, WOOD = 0x8a5a34, STEEL = 0xd4dcec, GOLD = 0xffcc50, same = (q: number) => q;
const shade = (g: Gfx, x: number, y: number, w: number, a = 0.38) => g.ellipse(x, y, w, w * 0.4, 0x0c2018, a, true);

export function drawBrawl(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const M = marks(g, z, clock), { k, t, c, s } = M, m = z.mem;
  if (!top && z.k !== ALLY && z.k !== SLASH) noted(z, clock, px, py);
  if (!top && z.k === SLASH) noted(z, clock, px, py, 0.16);
  switch (z.k) {
    case CHOP: {
      if (top) return;
      if (t < 0) return M.lane(z.x, z.y, z.a, 16, z.v, CHOP_W);
      // the cut it left in the ground
      const f = clamp((z.d + 0.3 - t) / 0.4, 0, 1); g.beam(z.x + c * 26, z.y + s * 26 + 3, z.x + c * z.v, z.y + s * z.v + 3, 5, 0x3c2a1c, f); g.beam(z.x + c * 32, z.y + s * 32 + 3, z.x + c * (z.v - 6), z.y + s * (z.v - 6) + 3, 2, 0x140e0c, f);
      if (!z.n) return;
      if (t < RIP) return M.fan(z.x, z.y, z.a, 24, z.v + RIP_MORE, RIP_HALF, t / RIP);
      const q = (t - RIP) / 0.24; if (q < 1) for (const d of [0, 1, 2]) g.arc(z.x, z.y, 40 + (z.v + RIP_MORE - 40) * ease.outCubic(clamp(q * 1.2 - d * 0.12, 0, 1)), 9 - d * 2, z.a - RIP_HALF, z.a + RIP_HALF, [0xfff4c8, 0xa8d860, 0x9a7048][d], (1 - q) * 0.8);
      return;
    }
    case TOSS: {
      const ox = z.n, oy = z.v, up = clamp(z.t / (z.w * HELD * 0.6), 0, 1), f = clamp((k - HELD) / (1 - HELD), 0, 1);
      if (!top) {
        if (t < 0) { M.spot(z.x, z.y, TOSS_R); shade(g, lerp(ox, z.x, f), lerp(oy, z.y, f) + 6, 7); }
        else if (m && !m[0] && t > POUNCE - AIMED && t < POUNCE) M.lane(z.x, z.y, m[1], 6, LEAP_L + 10, 9, (t - POUNCE + AIMED) / AIMED);
        else if (m && !m[0]) shade(g, m[2], m[3] + 7, 7);
        return;
      }
      if (t < 0) { const h = lerp(46 * ease.outBack(up), 0, f) + Math.sin(f * Math.PI) * 40; return imp(g, lerp(ox, z.x, f), lerp(oy, z.y, f) - h, f > 0 ? f * 12 * (c >= 0 ? 1 : -1) : Math.sin(clock * 22) * 0.35, clock, c >= 0 ? 1 : -1, f > 0 ? 0 : 1); }
      if (!m) return;
      if (m[0]) { // home again, head over heels
        const q = clamp((t - m[0]) / 0.42, 0, 1); if (q < 1) imp(g, lerp(m[2], ox, q), lerp(m[3], oy, q) - Math.sin(q * Math.PI) * 50, q * 16, clock, 1, 1); return;
      }
      const S = Math.cos(m[1]) >= 0 ? 1 : -1, leap = t > POUNCE && t < POUNCE + LEAP_D, gone = clamp((t - POUNCE - LEAP_D - 0.15) / 0.3, 0, 1);
      if (leap) for (const o of [-5, 0, 5]) g.beam(m[2] - Math.cos(m[1]) * 40 - Math.sin(m[1]) * o, m[3] - Math.sin(m[1]) * 40 + Math.cos(m[1]) * o, m[2] - Math.sin(m[1]) * o, m[3] - Math.sin(m[1]) * -o, 2, 0xf4ffd0, 0.5);
      if (gone < 1) imp(g, m[2] + (gone ? Math.cos(m[1]) * gone * 60 : 0), m[3] - (leap ? 5 : Math.sin(gone * Math.PI * 3) * 6), leap ? 0.5 * S : t < 0.2 ? Math.sin(t * 40) * 0.2 : 0, clock, S, leap ? 2 : t > POUNCE - AIMED && t < POUNCE ? 3 : 0, m[1]);
      return;
    }
    case LOW: {
      if (top) return;
      if (t < 0) { M.round(z.x, z.y, 14, z.v, k, VIOLET); const g0 = Math.sign(z.n); for (let i = 0; i < 4; i++) { const a = clock * 2.4 * g0 + i * Q, x = z.x + Math.cos(a) * z.v * 0.72, y = z.y + Math.sin(a) * z.v * 0.72, w = a + g0 * Q; for (const h of [-1, 1]) g.beam(x, y, x - Math.cos(w + h * 0.75) * 9, y - Math.sin(w + h * 0.75) * 9, 2.4, 0xf0d8ff, 0.8); } }
      else if (t < LOW_D + 0.14) { const a = lowAt(z), f = clamp(1 - (t - LOW_D) / 0.14, 0, 1); sweep(g, z.x, z.y + 4, 34, z.v, Math.sign(z.n) > 0 ? Math.max(z.a - Math.PI, a - 2.6) : Math.min(z.a + Math.PI, a + 2.6), a, 0xd8a8ff, f); }
      return;
    }
    case LOOP: {
      if (!top) {
        const n = 26;
        if (t < z.d && !m?.[0]) for (let i = 0; i < n; i++) {
          const f0 = i / n, f1 = (i + 1) / n, home = f0 >= LOOP_BACK; if (t > 0 && f1 < t / z.d) continue;
          const [ax, ay] = loopAt(z, f0), [bx, by] = loopAt(z, f1), on = f0 < k || t > 0;
          g.beam(ax, ay, bx, by, home ? 22 : 13, 0x000000, 0.14); if (on) g.beam(ax, ay, bx, by, home ? 20 : 11, 0xff3040, home ? 0.32 : 0.2); if ((i + Math.floor(clock * 16)) % 3) g.line(ax, ay, bx, by, M.hot(k), 0.9);
        }
        if (t > 0 && t < z.d && !m?.[0]) { const [x, y] = loopAt(z, t / z.d); shade(g, x, y + 12, 15); }
        return;
      }
      if (t < 0 || t > z.d) return;
      const f = t / z.d;
      if (m?.[0]) { const q = clamp((t - m[0]) / 0.3, 0, 1); return blade(lerp(m[1], z.x, q), lerp(m[2], z.y, q), t * 34, 1); }
      for (let i = 4; i; i--) { const [x, y] = loopAt(z, Math.max(0, f - i * 0.022)); g.disc(x, y, 17 - i * 2, 0xf4ffd8, 0.13, true); }
      const [x, y] = loopAt(z, f); g.ring(x, y, 20, 2, 0xffffff, 0.5); g.glow(x, y, 32, 0xffe8a0, 0.35);
      return blade(x, y, t * 26 * z.n, 0);
    }
    case SOD: {
      const at = (u: number, v: number, h = 0): P2 => [z.x + c * u - s * v, z.y + s * u + c * v - h], done = m?.[0];
      if (!top) {
        // bare earth where it was torn up, and where it will fall next
        const bare = clamp((z.d + 0.3 - t) / 0.5, 0, 1); g.poly([...at(sodAt(z, 0) - z.v, -SOD_W), ...at(sodAt(z, 0), -SOD_W), ...at(sodAt(z, 0), SOD_W), ...at(sodAt(z, 0) - z.v, SOD_W)], 0x5c4030, 0.85 * bare * k, true);
        if (!done) for (let i = 0; i < z.n; i++) { const T = i * SOD_STEP; if (t < T) M.lane(z.x, z.y, z.a, sodAt(z, i), sodAt(z, i + 1), SOD_W, clamp(1 - (T - t) / (i ? SOD_STEP * 2 : z.w), 0, 1)); }
        return;
      }
      if (done) return;
      // it goes over end by end: grass on one face, roots and earth on the other
      const i = t < 0 ? -1 : Math.floor(t / SOD_STEP), last = i >= z.n - 1, q = t < 0 ? ease.inQuad(k) : (t / SOD_STEP) % 1, f = last ? 0 : t < 0 ? q : ease.inOutSine(clamp((q - 0.12) / 0.88, 0, 1)), sink = last ? clamp((t - (z.n - 1) * SOD_STEP - 0.15) / 0.35, 0, 1) : 0;
      if (sink >= 1) return;
      const hinge = sodAt(z, i + 1), th = f * Math.PI, u = hinge - Math.cos(th) * z.v, h = Math.sin(th) * z.v * 0.95 + 3, W = SOD_W - 1, green = (i & 1) === (f < 0.5 ? 1 : 0), A = at(hinge, -W, 3), B = at(hinge, W, 3), C = at(u, W, h), D = at(u, -W, h), G = 0x6cc24a, E = 0x8a5c38;
      if (f > 0) g.poly([...at(hinge, -W), ...at(hinge, W), ...at(u, W), ...at(u, -W)], 0x0c2018, 0.35, true);
      const main = green ? G : E, al = 1 - sink;
      g.poly([A[0], A[1] + 5, B[0], B[1] + 5, C[0], C[1] + 5, D[0], D[1] + 5], edge(green ? E : G), al, al < 1); g.poly([...A, ...B, ...C, ...D], edge(main), al, al < 1);
      const inn = (p: P2): P2 => { const mx = (A[0] + C[0]) / 2, my = (A[1] + C[1]) / 2; return [lerp(p[0], mx, 0.07), lerp(p[1], my, 0.07)]; }; g.poly([...inn(A), ...inn(B), ...inn(C), ...inn(D)], main, al, al < 1);
      for (let j = 0; j < 14; j++) { const a = hash2(j, 3), b = hash2(j, 7), x = lerp(lerp(A[0], B[0], a), lerp(D[0], C[0], a), b), y = lerp(lerp(A[1], B[1], a), lerp(D[1], C[1], a), b); if (green) { g.rect(Math.round(x), Math.round(y) - 3, 1, 4, 0xb4ec7c, al); g.rect(Math.round(x) + 2, Math.round(y) - 2, 1, 3, 0x4a9a3a, al); } else g.disc(x, y, 1 + hash2(j, 1) * 1.6, j % 3 ? 0x6a4428 : 0xc09868, al); }
      if (!green) for (let j = 0; j < 5; j++) { const a = (j + 0.5) / 5, x = lerp(D[0], C[0], a), y = lerp(D[1], C[1], a); g.beam(x, y, x + Math.sin(clock * 9 + j) * 2, y + 7, 1.4, 0xd8b888, al); }
      return;
    }
    case RICO: {
      if (!m) return;
      if (!top) {
        if (t < 0) { M.lane(z.x, z.y, z.a, 18, 210, 9); return; }
        if (m[6]) return;
        if (t < m[5] && m[7] < z.n) M.lane(m[0], m[1], m[4], 12, m[8] ?? 120, 9, clamp(1 - (m[5] - t) / HANG, 0, 1));
        shade(g, m[0], m[1] + 10, 9);
        return;
      }
      if (t < 0 || m[6]) return;
      if (t >= m[5]) for (let i = 1; i < 5; i++) g.disc(m[0] - Math.cos(m[4]) * i * 9, m[1] - Math.sin(m[4]) * i * 9, 11 - i * 1.6, 0xffe890, 0.26 - i * 0.04, true);
      g.glow(m[0], m[1], 30, 0xffe070, 0.5); crest(new Xf(g, m[0], m[1], clock * 17, 1), same); g.ring(m[0], m[1], 15, 1.6, 0xffffff, 0.5 + 0.3 * Math.sin(clock * 30));
      return;
    }
    case STABS: {
      const n = Math.abs(z.n), deep = n < 2;
      if (!top) {
        if (t < 0) { if (deep) M.lane(z.x, z.y, z.a, 18, z.v, 13); else { M.fan(z.x, z.y, z.a, 20, z.v, STAB_FAN / 2 + 0.09); for (let i = 0; i < n; i++) if (k * n > i) { const a = stabA(z, i); g.line(z.x + Math.cos(a) * 26, z.y + Math.sin(a) * 26, z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v, 0xffb0b8, 0.75); } } }
        return;
      }
      for (let i = 0; i < n; i++) {
        const q = (t - i * STAB_GAP + 0.03) / (deep ? 0.26 : 0.15); if (q < 0 || q > 1) continue;
        const a = stabA(z, i), C = Math.cos(a), S = Math.sin(a), w = (deep ? 13 : STAB_W) * (1 - q), r0 = 26 + q * 30, r1 = z.v + (deep ? 26 : 8) * q, mid = lerp(r0, r1, 0.72);
        for (const [ww, col, al] of [[w + 2, 0xffd050, 0.7], [w * 0.6, 0xffffff, 1]] as const) g.poly([z.x + C * r0, z.y + S * r0, z.x + C * mid - S * ww, z.y + S * mid + C * ww, z.x + C * r1, z.y + S * r1, z.x + C * mid + S * ww, z.y + S * mid - C * ww], col, al * (1 - q * 0.5), true);
        g.glowLine(z.x + C * r0, z.y + S * r0, z.x + C * r1, z.y + S * r1, deep ? 26 : 12, 0xffe070, 0.7 * (1 - q));
      }
      return;
    }
    case BASH: {
      if (!top && t < 0) M.lane(z.x, z.y, z.a, 8, BASH_L, BASH_W, k, VIOLET);
      if (top && t >= -0.02 && t < 0.2) { const q = clamp(t / 0.2, 0, 1), r = 34 + 52 * ease.outCubic(q); for (const [w, col, al] of [[9, 0xd8b0ff, 0.6], [4, 0xffffff, 0.9]] as const) g.arc(z.x, z.y, r, w * (1 - q), z.a - 0.62, z.a + 0.62, col, al); }
      return;
    }
    case SLASH: {
      if (!top) { if (t < 0) M.fan(z.x, z.y, z.a, 18, z.v, SLASH_HALF); return; }
      const q = (t + 0.05) / 0.24; if (q < 0 || q > 1) return;
      const f = ease.outCubic(q), d = z.n || 1; sweep(g, z.x, z.y, 30, z.v + 6 * f, z.a - d * SLASH_HALF, z.a - d * SLASH_HALF + d * SLASH_HALF * 2.1 * clamp(f * 1.4, 0, 1), 0xffd860, 1 - q * q);
      return;
    }
    case ALLY: {
      const D = z.n ? RUSH_D : SHOT_D, L = z.v * (z.n === 2 ? 1.75 : 2.6), x = z.x - c * z.v, y = z.y - s * z.v, f = clamp(t / D, 0, 1), away = clamp((t - (z.n === 2 ? D + 0.1 : 0.3)) / 0.25, 0, 1);
      const X = z.n === 2 ? x + c * L * f : x, Y = z.n === 2 ? y + s * L * f : y;
      if (!top) {
        if (t < 0) { if (z.n === 1) M.spot(z.x, z.y, ICE_R, k, VIOLET); else M.lane(x, y, z.a, 14, L, z.n ? 16 : 7); }
        if (z.n === 1 && t >= 0) { const a = clamp((z.d + 0.3 - t) / 0.4, 0, 1); g.ellipse(z.x, z.y + 2, ICE_R, ICE_R * 0.8, 0xc8f0ff, 0.5 * a, true); }
        if (away < 1) shade(g, X, Y + 10, 9);
        return;
      }
      if (z.n === 1) {
        if (t < 0) { const h = 74 * (1 - ease.inCubic(clamp((k - 0.35) / 0.65, 0, 1))) + 6; if (k > 0.1) ice(z.x, z.y - h, 15 * clamp(k * 2.4, 0, 1), 0); }
        else { const out = ease.outBack(clamp(t / 0.12, 0, 1)), a = 1 - clamp((t - 0.35) / 0.3, 0, 1); if (a > 0) for (let i = 0; i < 9; i++) { const b = (i / 9) * Math.PI * 2 + 0.3, r = i % 3 ? ICE_R * 0.72 : ICE_R * 0.3, h = (i % 3 ? 20 : 36) * out * a, u = z.x + Math.cos(b) * r, v = z.y + Math.sin(b) * r * 0.8; g.tri(u - 6, v + 2, u + 6, v + 2, u + Math.cos(b) * 7, v - h, edge(0x7cc4f0)); g.tri(u - 4.6, v + 1, u + 4.6, v + 1, u + Math.cos(b) * 6, v - h + 2.5, 0xb4e4ff); g.tri(u - 3, v + 1, u, v + 1, u + Math.cos(b) * 5.6, v - h + 4, 0xffffff); } }
      } else if (z.n === 0 && t >= 0 && t < D && !m?.[0]) {
        const u = L * f, ax = x + c * u, ay = y + s * u; g.beam(ax - c * 46, ay - s * 46, ax, ay, 3, 0xfff4c8, 0.5); const A = new Xf(g, ax, ay, z.a); A.q(-20, -1.6, 22, 3.2, edge(WOOD)); A.q(-20, -0.8, 22, 1.6, 0xc08a50); A.tri(0, -4.4, 9, 0, 0, 4.4, edge(STEEL)); A.tri(1, -3, 7.4, 0, 1, 3, STEEL); for (const v of [-1, 1]) A.poly2([-20, 0, -15, 0, -18, v * 4, -23, v * 4], 0xff6a7a);
      }
      if (away < 1) friend(X, Y - Math.sin(away * Math.PI * 0.5) * 34, z.n, 1 - away * away, f);
      return;
    }
    case BOLT: {
      const all: P2[] = [[z.x + c * 20, z.y + s * 20], ...Array.from({ length: z.n }, (_, i) => boltAt(z, i))];
      if (!top) {
        if (t < z.n * BOLT_T) for (let i = 1; i <= z.n; i++) { if (t > (i - 1) * BOLT_T) continue; const on = k * z.n > i - 1; g.beam(...all[i - 1], ...all[i], BOLT_R * 1.7, 0x000000, 0.16); if (on) g.beam(...all[i - 1], ...all[i], BOLT_R * 1.5, 0xff3040, 0.3); g.line(...all[i - 1], ...all[i], M.hot(k), 0.95); }
        // scorched behind it
        const a = clamp((z.d + 0.3 - t) / 0.5, 0, 1); for (let i = 1; i <= z.n; i++) if (t > (i - 1) * BOLT_T) { g.beam(...all[i - 1], ...all[i], 6, 0x2c2030, 0.6 * a); g.beam(...all[i - 1], ...all[i], 2, 0xffa040, 0.8 * a); }
        return;
      }
      for (let i = 1; i <= z.n; i++) {
        const q = (t - (i - 1) * BOLT_T) / 0.2; if (q < 0 || q > 1) continue;
        const [ax, ay] = all[i - 1], [bx, by] = all[i], j = Math.floor(clock * 30) + i, mx = (ax + bx) / 2 + (hash2(j, 1) - 0.5) * 16, my = (ay + by) / 2 + (hash2(j, 2) - 0.5) * 12, w = 1 - q;
        for (const [ww, col] of [[9, 0xffb030], [5, 0xffe890], [2.4, 0xffffff]] as const) { g.beam(ax, ay, mx, my, ww * w, col, 0.9); g.beam(mx, my, bx, by, ww * w, col, 0.9); }
        // it stands up out of the ground at every step
        const h = 40 * (1 - q * 0.5), nx = bx + (hash2(j, 3) - 0.5) * 14; for (const [ww, col] of [[7, 0xffb030], [3, 0xffffff]] as const) { g.beam(bx, by, nx, by - h * 0.5, ww * w, col, 0.85); g.beam(nx, by - h * 0.5, bx + (hash2(j, 4) - 0.5) * 12, by - h, ww * w * 0.6, col, 0.8); }
        g.glow(bx, by, 34, 0xffd050, 0.7 * w); g.ring(bx, by, BOLT_R * (0.5 + q), 2, 0xffe890, w, 0.8);
      }
      return;
    }
  }

  // ---------------- pieces of it ----------------
  function blade(x: number, y: number, a: number, k0: number) { const A = new Xf(g, x, y, a); A.x -= Math.cos(a) * 15; A.y -= Math.sin(a) * 15; cleaver(A, k0 ? (q) => mix(q, 0xffffff, 0.3) : same); }
  function ice(x: number, y: number, r: number, a: number) { const X = new Xf(g, x, y, a); X.poly2([0, -r * 1.3, r * 0.7, -r * 0.4, 0, r * 1.5, -r * 0.7, -r * 0.4], edge(0x7cc4f0)); X.poly2([0, -r * 1.1, r * 0.55, -r * 0.35, 0, r * 1.25, -r * 0.55, -r * 0.35], 0xa8dcff); X.poly2([0, -r * 1.1, 0, r * 1.25, -r * 0.55, -r * 0.35], 0xe4f8ff); g.glow(x, y, r * 2.2, 0xa0dcff, 0.4); }
  /** one of the hero's party: a cube with its own hat and its own tool */
  function friend(x: number, y: number, who: number, al: number, run: number) {
    if (al < 0.15) return;
    const d = c >= 0 ? 1 : -1, bob = run > 0 && run < 1 ? -4 : 0, b = clamp(z.t / 0.12, 0, 1), X = new Xf(g, x, y + bob + (1 - ease.outBack(b)) * -16, who === 2 && run > 0 && run < 1 ? d * 0.3 : 0), w = who === 2 ? 9 : 7.4, h = 9;
    const [col, dark, coat, hat] = [[0xf4d0a4, 0xb88a5c, 0x3e9a54, 0x56c46a], [0xf0d4e4, 0xa8809c, 0x6a4ac0, 0x8a6cf0], [0xe8b088, 0xa86c48, 0xb8483c, 0xc4ccdc]][who];
    block(X, w, h, col, dark); X.q(-w, h * 0.05, w * 2 - 1, h * 0.9, coat); X.q(-w, h * 0.05, w * 2 - 1, 1.4, mix(coat, 0xffffff, 0.4));
    if (who === 0) { X.poly2([-w - 1, -h + 5, -w, -h - 3, w - 1, -h - 4, w + 1, -h + 5], edge(hat)); X.poly2([-w, -h + 4, -w + 1, -h - 2, w - 2, -h - 3, w, -h + 4], hat); X.tri(-d * w, -h + 2, -d * (w + 7), -h - 1, -d * (w - 1), -h - 3, hat); }
    if (who === 1) { X.poly2([-w - 5, -h + 3, w + 5, -h + 3, w, -h, -w, -h], edge(hat)); X.poly2([-w, -h + 1, w, -h + 1, w * 0.3 - d * 5, -h - 14], edge(hat)); X.poly2([-w + 1.4, -h + 0.6, w - 1.4, -h + 0.6, w * 0.3 - d * 4.6, -h - 12], hat); X.q(-w, -h - 1.4, w * 2 - 1, 2, GOLD); }
    if (who === 2) { X.q(-w - 1, -h - 2, w * 2 + 2, 7, edge(hat)); X.q(-w, -h - 1, w * 2, 5, hat); X.q(-w, -h - 1, w * 2, 1.4, 0xffffff); for (const o of [-1, 1]) X.tri(o * w, -h + 2, o * (w + 6), -h - 6, o * (w - 3), -h - 1, 0xfff0d0); }
    const hx = x + c * 11, hy = y + bob + s * 8 + 1;
    if (who === 0) {
      // the bow bends with the wait and snaps straight when it is let go
      const pull = t < 0 ? ease.outCubic(k) * 9 : 0, B = new Xf(g, hx, hy, z.a), P: P2[] = [-13, -9, 0, 9, 13].map((v, i) => B.pt([-2 - pull * 0.35, 2, 4, 2, -2 - pull * 0.35][i], v)); for (let i = 1; i < 5; i++) g.beam(...P[i - 1], ...P[i], 3.4, edge(WOOD)); for (let i = 1; i < 5; i++) g.beam(...P[i - 1], ...P[i], 1.8, 0xc08a50);
      const G = B.pt(-3 - pull, 0); g.line(...P[0], ...G, 0xffffff, 0.9); g.line(...P[4], ...G, 0xffffff, 0.9); if (t < 0) { g.beam(...G, ...B.pt(12, 0), 1.6, 0xfff0d0); B.tri(11, -3, 17, 0, 11, 3, STEEL); } palm(B, 2.4, col); palm(new Xf(g, G[0], G[1], z.a), 2.2, col);
    } else if (who === 1) {
      const a = -Q + d * (t < 0 ? -0.25 : 0.7), S = new Xf(g, x + d * 10, y - 2, a); S.q(-12, -1.6, 28, 3.2, edge(WOOD)); S.q(-12, -0.8, 28, 1.6, 0xb07a4a); S.poly2([14, 0, 19, -4, 24, 0, 19, 4], edge(0x7cc4f0)); S.poly2([15.4, 0, 19, -2.8, 22.6, 0, 19, 2.8], 0xe0f6ff); S.glow(19, 0, 16 + 10 * k, 0xa0dcff, 0.7); palm(S, 2.4, col);
    } else {
      const sw = t < 0 ? z.a - d * lerp(0.8, 2.5, ease.outCubic(k)) : z.a + d * lerp(-2.4, 2.2, ease.outCubic(clamp(run * 1.5, 0, 1))), A = new Xf(g, x + Math.cos(sw + d * 0.4) * 11, y + bob + Math.sin(sw + d * 0.4) * 9, sw, d); if (run > 0.02 && run < 1) sweep(g, x, y + bob, 14, 31, sw - d * 2.2, sw, 0xffc890, 0.9);
      A.q(-6, -1.6, 24, 3.2, edge(WOOD)); A.q(-6, -0.8, 24, 1.6, 0xb07a4a); A.poly2([10, 0, 8, 9, 14, 11, 20, 8, 18, 0], edge(STEEL)); A.poly2([11.2, 0, 9.4, 7.8, 14, 9.6, 18.6, 7, 16.8, 0], STEEL); palm(A, 2.6, col);
    }
  }
}

/** one of the chief's lads: 0 as he comes, 1 kicking his legs, 2 blade out, 3 crouched for the leap */
function imp(g: Gfx, x: number, y: number, a: number, clock: number, d: number, how: number, aim = 0) {
  const low = how === 3 ? 0.24 : 0, w = 6.6 * (1 + low * 0.7), h = 6.8 * (1 - low), X = new Xf(g, x, y + low * 8, a), kick = how === 1 ? Math.sin(clock * 26) * 4 : 0, flap = Math.sin(clock * 15) * 1.6;
  for (const o of [-1, 1]) { X.poly2([o * (w - 1), -4, o * (w + 11), -6 + flap, o * (w - 1), 1.6], edge(0x9ccc42)); X.poly2([o * (w - 1), -3, o * (w + 8.6), -5 + flap, o * (w - 1), 0.4], 0xb4e05a); X.q(o * 3.4 - 1.6 + kick * o * 0.3, h - 1, 3.2, 4 + kick * o * 0.4, 0x6c9c34); }
  block(X, w, h, 0xacdc4c, 0x6c9c34); X.q(-w, h * 0.3, w * 2 - 1, 2.4, 0x7a4a30); X.q(-1.4, h * 0.24, 2.8, 3.4, GOLD); X.q(-w, -h, w * 2 - 1, 2.6, 0xc83a3a);
  const b = how === 2 ? aim : how === 3 ? aim + Math.PI * 0.85 * d : how === 1 ? -Q + Math.sin(clock * 20) * 0.8 : a + (d > 0 ? -0.5 : Math.PI + 0.5), D = new Xf(g, x + Math.cos(b) * 9, y + Math.sin(b) * 8, b);
  D.q(1, -2.6, 2, 5.2, GOLD); D.tri(3, -2.4, 14, 0, 3, 2.4, edge(STEEL)); D.tri(3.4, -1.4, 12.4, 0, 3.4, 1.4, 0xffffff); palm(D, 2.4, 0xc4ec6a);
}
