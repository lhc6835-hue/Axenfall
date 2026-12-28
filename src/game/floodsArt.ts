// How the blows of the drowned station look: their marks on the ground, and all that has left the hand: the shock of the
// claw, the falling car, the hump in the rail, arms out of the doors, beads and the current between them, a tail.
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { Xf, type Gfx } from '../engine/gfx';
import { noted, type P2 } from './blows';
import { VIOLET, marks, sweep } from './blowsArt';
import { BITE, BREACH, CARFALL, FOOT, HANDS, INNER_T, INNER_W, JAW_A, JAW_R, LAND_R, LENGTH_T, LENGTH_W, NET, NET_BEAT, NET_LIVE, NET_ON, OUT_T, POKE, POP_T, RAIL, RAIL_W, SHOCK_L, SHOCK_W, SNAP, STILL_T, TAIL, TAIL_T, beadAt, bubbleAt, humpAt, joined, tailAt } from './floods';
import { SKIN, along, girth, mass } from './flesh';
import { limb, line } from './ruinsBoss';
import { eel, pool, wagon } from './tunnelsBoss';
import type { Zone } from './zones';

const INK = 0x180a24, Q = Math.PI / 2, CYAN = 0x8af4ff, same = (n: number) => n;
export function drawFlood(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const M = marks(g, z, clock), { k, t, c, s, blink } = M;
  if (!top && z.k !== CARFALL && z.k !== TAIL) noted(z, clock, px, py, z.k === BITE ? z.d : z.k === BREACH ? z.d : z.k === RAIL ? z.d : z.k === SNAP ? 0.3 : 0.1);
  switch (z.k) {
    case SNAP: {
      const [bx, by] = bubbleAt(z);
      if (!top) {
        if (t < 0) M.lane(z.x, z.y, z.a, 26, SHOCK_L, SHOCK_W);
        if (t < POP_T) { const f = t < 0 ? k * 0.35 : t / POP_T; M.spot(bx, by, z.v, f); }
        return;
      }
      if (t >= 0 && t < 0.2) {
        const f = t / 0.2, L = SHOCK_L * Math.min(1, f * 5 + 0.3);
        g.glowLine(z.x + c * 34, z.y + s * 34, z.x + c * L, z.y + s * L, 22, CYAN, 0.9 * (1 - f)); g.beam(z.x + c * 34, z.y + s * 34, z.x + c * L, z.y + s * L, 11 * (1 - f), CYAN, 0.85); g.beam(z.x + c * 34, z.y + s * 34, z.x + c * L, z.y + s * L, 5 * (1 - f), 0xffffff);
        // cones of pressed water stand along it
        for (let i = 1; i < 6; i++) { const u = i * 52, w = (7 + f * 15) * (1 - f * 0.4), x = z.x + c * u, y = z.y + s * u; for (const d of [-1, 1]) g.beam(x, y, x - c * w * 0.6 - s * d * w, y - s * w * 0.6 + c * d * w, 2.2 * (1 - f), 0xe8ffff, 0.9); }
      }
      if (t > 0.02 && t < POP_T + 0.14) {
        const f = t / POP_T, r = t < POP_T ? z.v * (0.25 + 0.75 * Math.sin(Math.min(1, f * 1.25) * Q)) * (f > 0.88 ? 1 - (f - 0.88) * 7 : 1) : z.v * (0.5 + (t - POP_T) * 6);
        if (t < POP_T) { g.disc(bx, by, r, 0x1a5a78, 0.5, true); g.ring(bx, by, r, 2, f > 0.6 && blink ? 0xffffff : 0xb8faff); g.arc(bx, by, r - 4, 2.4, 3.5, 4.5, 0xffffff, 0.9); for (let i = 0; i < 6; i++) { const a = i * 1.05 + clock * 7, q = r * (1.25 - ((clock * 2 + i / 6) % 1) * 0.8); g.beam(bx + Math.cos(a) * q, by + Math.sin(a) * q, bx + Math.cos(a + 0.4) * q * 0.86, by + Math.sin(a + 0.4) * q * 0.86, 1.6, 0xd8ffff, 0.7); } g.glow(bx, by, r * 1.6, CYAN, 0.3 + f * 0.4); }
        else { const a = 1 - (t - POP_T) / 0.14; g.disc(bx, by, z.v * 0.7 * a, 0xffffff, a); g.ring(bx, by, r, 4 * a, CYAN); }
      }
      return;
    }
    case CARFALL: {
      if (!top) { if (t < 0) { const u = z.n, w = z.v; g.ellipse(z.x, z.y, u * (0.5 + k * 0.6), w * (0.6 + k * 0.6), 0x0a0614, 0.2 + k * 0.3, true); M.lane(z.x, z.y, z.a, -u, u, w); } else g.ellipse(z.x, z.y + 10, z.n + 8, z.v * 0.8, 0x0a0614, 0.5, true); return; }
      const f = clamp((t + 0.34) / 0.34, 0, 1), gone = clamp((t - z.d) / 0.3, 0, 1);
      if (f <= 0 || gone >= 1) return;
      const bump = t > 0 ? Math.exp(-t * 9) * Math.abs(Math.sin(t * 26)) * 7 : 0, y = z.y - 10 - (1 - f * f) * 260 - bump;
      if (t < 0) for (const u of [-40, -14, 14, 40]) g.beam(z.x + u, y - 90, z.x + u, y - 24, 3, 0xe8f0ff, 0.5);
      // (once it lies there its owner climbs back in under it)
      if (!gone) wagon(g, z.x, y, z.a * 0.6 + (t < 0 ? (1 - f) * 0.5 : 0), same, clock, 1, 0.5);
      return;
    }
    case POKE: if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 14, z.n, z.v); } else if (t >= 0 && t < 0.14) { const f = t / 0.14; for (const d of [-7, 7]) g.beam(z.x + c * (z.n - 60) - s * d, z.y + s * (z.n - 60) + c * d, z.x + c * (z.n + 12 * f) - s * d * (1 - f), z.y + s * (z.n + 12 * f) + c * d * (1 - f), 6 * (1 - f), 0xffe8d8); } return;
    case FOOT: {
      if (top) return;
      if (t < 0) { M.spot(z.x, z.y, z.v); g.ellipse(z.x, z.y, z.v * (0.3 + k * 0.4), z.v * (0.24 + k * 0.32), 0x0a0614, 0.5, true); }
      else { const a = clamp((z.d + 0.3 - t) / 0.4, 0, 1); g.ellipse(z.x, z.y, z.v * 0.7, z.v * 0.56, 0x10243a, 0.7 * a, true); for (let i = 0; i < 7; i++) { const b = i * 0.9 + z.n, r = z.v * (1 + (i % 3) * 0.2); g.beam(z.x + Math.cos(b) * z.v * 0.4, z.y + Math.sin(b) * z.v * 0.34, z.x + Math.cos(b + 0.1) * r, z.y + Math.sin(b + 0.1) * r * 0.86, 2, 0x10243a, a); } }
      return;
    }
    case RAIL: {
      const h = humpAt(z), rest = t > z.d ? clamp((t - z.d) / 0.3, 0, 1) : 0, at = (u: number): P2 => { const e = t < 0 ? Math.sin(u * 0.3 - clock * 40) * k * 1.6 * (1 - u / z.n) : 0, w = Math.abs(u - h) < 34 && t >= 0 && !(t > OUT_T && t < OUT_T + STILL_T) ? (0.5 + 0.5 * Math.cos(((u - h) / 34) * Math.PI)) * 34 : 0; return [z.x + c * u - s * e, z.y + s * u + c * e + 8 - w]; };
      if (!top) {
        if (t < 0) M.lane(z.x, z.y + 4, z.a, 26, z.n, RAIL_W); else if (t < z.d) M.lane(z.x, z.y + 4, z.a, 26, z.n, RAIL_W, clamp(t < OUT_T ? t / OUT_T : t < OUT_T + STILL_T ? (t - OUT_T) / STILL_T : 1, 0, 1));
        // which way it is coming
        if (t > OUT_T * 0.8 && t < OUT_T + STILL_T) for (let i = 0; i < 6; i++) { const u = z.n - ((clock * 190 + i * 45) % z.n), x = z.x + c * u, y = z.y + s * u + 4; for (const d of [-1, 1]) g.beam(x, y, x + c * 9 - s * d * 7, y + s * 9 + c * d * 7, 2.2, 0xffe0e0, 0.9); }
        return;
      }
      const n = 34, A = 1 - rest;
      for (let i = 0; i < n; i++) { const a = at(24 + (i / n) * (z.n - 24)), b = at(24 + ((i + 1) / n) * (z.n - 24)); g.beam(a[0], a[1], b[0], b[1], 7 * A, line(0x9aa8bc)); }
      for (let i = 0; i < n; i++) { const a = at(24 + (i / n) * (z.n - 24)), b = at(24 + ((i + 1) / n) * (z.n - 24)); g.beam(a[0], a[1], b[0], b[1], 4.4 * A, 0x8c9ab2); g.beam(a[0], a[1] - 1, b[0], b[1] - 1, 1.6 * A, t < 0 && k > 0.75 && blink ? 0xffffff : 0xdce6f0); if (i % 4 === 2) g.beam(a[0] - s * 9 * A, a[1] + c * 9 * A + 2, a[0] + s * 9 * A, a[1] - c * 9 * A + 2, 4 * A, 0x6a5a50); }
      if (t >= 0 && h > 0 && h < z.n) { const p = at(h); g.glow(p[0], p[1], 26, 0xffd890, 0.55); }
      return;
    }
    case HANDS: {
      if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 22, z.n, z.v); return; }
      const f = t < 0 ? clamp((t + 0.07) / 0.07, 0, 1) : 1 - ease.inOutSine(clamp((t - 0.12) / 0.3, 0, 1)), peek = t < 0 ? 0.14 * k : 0, L = z.n * Math.max(f, peek);
      if (L < 8) return;
      const HUES = [0x8ab0a8, 0xb890a8, 0xc0a47c];
      for (let i = 0; i < 3; i++) { const v = (i - 1) * 7, l = L * (1 - (i === 1 ? 0 : 0.12)), w = Math.sin(clock * 9 + i * 2 + z.y) * 2.4, o: P2 = [z.x + c * 10 - s * v * 0.6, z.y + s * 10 + c * v * 0.6 - 6]; const m: P2 = [z.x + c * l * 0.72 - s * (v + w), z.y + s * l * 0.72 + c * (v + w) - 6 * (1 - f)]; const C = HUES[(i + (z.y & 1)) % 3]; mass(g, (q) => q, (F) => { F.tube(along(o, m, w * 2, 7), girth(7, 3.8, 2.6, 2.9), [mix(C, 0x4a1c5a, 0.4), C], { m: SKIN, k: 4 }); limb(F, m, z.a + w * 0.02, l * 0.3 + 6, (i - 1) * 0.16 + w * 0.03, t < 0 ? 1 : 0.35, C, mix(C, 0xffffff, 0.12), 4.6); }); }
      if (t >= 0 && t < 0.12) g.beam(z.x + c * 30, z.y + s * 30, z.x + c * z.n, z.y + s * z.n, 18 * (1 - t / 0.12), 0xffe8e0, 0.45);
      return;
    }
    case BITE: {
      if (!top) {
        if (t < 0) M.fan(z.x, z.y, z.a, 16, JAW_R, JAW_A);
        if (z.n && t < INNER_T) M.lane(z.x, z.y, z.a, t < 0 ? JAW_R : 20, z.n, INNER_W, t < 0 ? 0.02 : clamp(t / INNER_T, 0, 1));
        return;
      }
      if (t >= 0 && t < 0.12) { const f = t / 0.12; for (const d of [-1, 1]) g.arc(z.x, z.y, JAW_R - 7, 9 * (1 - f), Math.min(z.a, z.a + d * JAW_A * (1 - f)), Math.max(z.a, z.a + d * JAW_A * (1 - f)) + 0.02, 0xffffff, 0.9); }
      if (z.n && t >= INNER_T && t < INNER_T + 0.12) { const f = (t - INNER_T) / 0.12; for (const d of [-9, 9]) g.beam(z.x + c * 50 - s * d, z.y + s * 50 + c * d, z.x + c * (z.n + 10) - s * d * (1 - f), z.y + s * (z.n + 10) + c * d * (1 - f), 4 * (1 - f), 0xffe0e8); }
      return;
    }
    case BREACH: {
      if (top) return;
      const L = Math.hypot(z.x - z.n, z.y - z.v), a = Math.atan2(z.y - z.v, z.x - z.n);
      if (t < 0) { M.spot(z.x, z.y, LAND_R); g.ellipse(lerp(z.n, z.x, clamp((t + 0.42) / 0.42, 0, 1)), lerp(z.v, z.y, clamp((t + 0.42) / 0.42, 0, 1)), 20, 11, 0x0a0614, 0.5, true); }
      if (t < LENGTH_T) M.lane(z.n, z.v, a, 0, L, LENGTH_W, t < 0 ? 0.02 : clamp(t / LENGTH_T, 0, 1));
      return;
    }
    case NET: {
      const gone = clamp((t - z.d + 0.1) / 0.3, 0, 1); if (gone >= 1) return;
      const i = t < 0 ? 0 : Math.min(z.n - 1, Math.floor(t / NET_BEAT)), f = t < 0 ? -1 : t - i * NET_BEAT, on = f >= NET_ON && f < NET_ON + NET_LIVE, q = clamp(f / NET_ON, 0, 1);
      if (t >= 0 && t < z.n * NET_BEAT) for (const [a, b] of joined(i)) {
        const A = beadAt(z, a), B = beadAt(z, b);
        if (!on) { if (!top && f < NET_ON) { g.beam(...A, ...B, 10, VIOLET, 0.1 + q * 0.18); g.beam(...A, ...B, 1.6, M.hot(q, VIOLET), 0.4 + q * 0.5); } }
        else if (top) {
          // it never takes the same way twice
          const n = 7, P: P2[] = []; for (let j = 0; j <= n; j++) { const u = j / n, w = j && j < n ? Math.sin(j * 12.9 + Math.floor(clock * 30) * 7.7 + a) * 6 : 0, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; P.push([lerp(A[0], B[0], u) - ((B[1] - A[1]) / l) * w, lerp(A[1], B[1], u) + ((B[0] - A[0]) / l) * w]); }
          g.glowLine(...A, ...B, 13, 0xa060ff, 0.55); for (let j = 0; j < n; j++) g.beam(...P[j], ...P[j + 1], 4.4, 0x9a6aff); for (let j = 0; j < n; j++) g.beam(...P[j], ...P[j + 1], 1.8, 0xf0fbff);
        }
      }
      if (top) for (let j = 0; j < 6; j++) { const [x, y] = beadAt(z, j), up = t < 0 ? Math.sin(k * Math.PI) * 60 * (1 - k * 0.3) : 0, X0 = lerp(z.x, x, t < 0 ? k : 1), Y0 = lerp(z.y, y, t < 0 ? k : 1) - up, r = (4.4 + Math.sin(clock * 6 + j) * 0.6 + (on ? 1.6 : 0)) * (1 - gone), X = new Xf(g, X0, Y0, clock * 1.4 + j); if (t >= 0) g.ellipse(x, y + 5, 6, 3, 0x0a0614, 0.4, true); X.q(-r - 1.4, -r - 1.4, r * 2 + 2.8, r * 2 + 2.8, 0x2a2468); X.q(-r, -r, r * 2, r * 2, on ? 0xffffff : mix(0x7ae8ff, 0xc0a0ff, q)); X.q(-r, -r, r * 2, r * 0.7, 0xe8ffff); g.glow(X0, Y0, on ? 26 : 17, 0x9ad8ff, on ? 0.9 : 0.5); }
      return;
    }
    case TAIL: {
      const n = Math.sign(z.n), from = z.a, out = ease.outCubic(clamp(z.t / (z.w * 0.7), 0, 1)), gone = ease.inOutSine(clamp((t - TAIL_T - 0.1) / 0.3, 0, 1)), a = t < 0 ? from - n * 0.35 * ease.outCubic(k) * (1 - ease.inCubic(clamp((t + 0.12) / 0.12, 0, 1))) : tailAt(z);
      if (!top) {
        if (t < 0) { const lo = Math.min(from, from + z.n), hi = Math.max(from, from + z.n); M.fan(z.x, z.y, (lo + hi) / 2, 16, z.v, (hi - lo) / 2); for (let i = 0; i < 4; i++) { const u = (clock * 1.1 + i / 4) % 1, b = from + z.n * u, x = z.x + Math.cos(b) * 78, y = z.y + Math.sin(b) * 78, w = b + n * Q; for (const h of [-1, 1]) g.beam(x, y, x - Math.cos(w + h * 0.75) * 10, y - Math.sin(w + h * 0.75) * 10, 2.4, 0xffc0c8, Math.sin(u * Math.PI)); } }
        pool(g, z.x, z.y + 6, 24, clock, Math.min(1, z.t / 0.25) * (1 - gone));
        return;
      }
      if (gone >= 1 || out < 0.05) return;
      if (t > 0 && t < TAIL_T + 0.1) sweep(g, z.x, z.y, 40, z.v, tailAt(z, Math.max(0, t - 0.1)), a, 0xffb060, 0.8 * clamp((TAIL_T + 0.1 - t) / 0.1, 0, 1));
      // it stands up out of the water before it comes round
      const up = t < 0 ? 1 - ease.inCubic(clamp((t + 0.12) / 0.12, 0, 1)) : 0, L = (z.v - 16) * out * (1 - gone), E: P2 = [z.x + Math.cos(a) * L * lerp(1, 0.45, up), z.y + Math.sin(a) * L * lerp(1, 0.45, up) - 62 * up * out], bend = n * (t >= 0 ? -20 : 8), l = Math.hypot(E[0] - z.x, E[1] - z.y) || 1, P: P2[] = [];
      for (let i = 0; i <= 11; i++) { const u = i / 11, w = Math.sin(u * Math.PI) * bend + (t < 0 ? Math.sin(clock * 7 + u * 4) * 4 * u : 0); P.push([lerp(z.x, E[0], u) - ((E[1] - z.y) / l) * w, lerp(z.y + 4, E[1], u) + ((E[0] - z.x) / l) * w]); }
      eel(g, P, 22, 8, Math.cos(a) >= 0 ? 1 : -1, same, clock, 0, 0.8, 0.4);
      // the blade at the end of it
      const h = P[11], b = P[10], r = Math.atan2(h[1] - b[1], h[0] - b[0]), X = new Xf(g, h[0], h[1], r), F = (p: number[], col: number) => X.poly2(p, col);
      F([-5, 0, 6, -15, 25, -18, 17, 0, 25, 18, 6, 15], line(0xff5a86)); F([-3, 0, 7, -13, 21, -15.4, 14, 0, 21, 15.4, 7, 13], 0xff5a86); for (const v of [-11, -5, 5, 11]) g.beam(...X.pt(0, v * 0.2), ...X.pt(17, v), 1.5, 0xffb0c4);
      void TAU; void INK;
    }
  }
}
