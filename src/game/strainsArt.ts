// How the great mutants' blows look: where they will land, on the road, and whatever does not grow on the boss itself
// (cars, ribs, tentacles, bile). Their own arms are drawn with their bodies in ruinsBoss.ts, which looks up in `act` what
// they are reaching for. Red: can be met with the blade. Violet: can only be dashed through.
import { TAU, clamp, ease, hash2, lerp, mix } from '../engine/math';
import { Xf, type Gfx } from '../engine/gfx';
import { BONE as OS, MEAT, along, girth, limbTo, mass } from './flesh';
import { act, piece } from './ruinsBoss';
import {
  BILE, BILE_R, BURST, CAR, FLING, FLUNG, GRAB, LIES, PUDDLE, RIBS, RIB_IN, RIB_L, ROOTS_L, ROOTS_T, ROOTS_W, SHEARS, SHUT, SLAM, SPLIT_L, SPLIT_R, SPLIT_T, SPLIT_W, SPORE, STAB, STAB_FROM, STAB_W, SWING, TENTACLE, TENT_W, WIDE, WIDER,
  armAt, carAt, puddleR, shearAt, splitAt, stabSide,
} from './strains';
import type { Zone } from './zones';

/** the acid already drawn in this picture */
const flow: { t: number; of: { x: number; y: number; r: number; j: number; a: number; f: number }[] } = { t: -9, of: [] };
const LIME = 0xb8f04a, RED = 0xff3040, VIOLET = 0xb060ff, BONE = 0xf4e6cc, INK = 0x180a24, Q = Math.PI / 2, R = Math.round;
type P2 = [number, number];

export function drawStrain(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / z.w, 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem, c = Math.cos(z.a), s = Math.sin(z.a), late = t < 0 && t > -0.2;
  const hot = (q: number, col = 0xff5464) => (q > 0.7 && blink ? 0xffffff : col);
  if (!top && (z.k === SLAM || z.k === SWING || z.k === CAR || z.k === GRAB || z.k === SHEARS)) {
    // whose turn it is: the newest one, unless the arm is still busy with the one before
    if (act.t !== clock || !act.z || act.z.t > act.z.w + 0.1) act.z = z;
    act.t = clock; act.px = px; act.py = py;
  }
  /** a round mark that fills up until the blow lands */
  const spot = (x: number, y: number, r: number, q: number, col = RED) => { g.ellipse(x, y, r, r * 0.9, 0x000000, 0.22, true); g.ellipse(x, y, r * q, r * 0.9 * q, col, 0.2 + q * 0.2, true); g.ring(x, y, r, 1.8, hot(q), 0.95, 0.9); };
  /** a strip on the ground, from u0 to u1 along a */
  const lane = (x: number, y: number, a: number, u0: number, u1: number, w: number, q: number, col = RED, rim = 0xff5464) => {
    const C = Math.cos(a), S = Math.sin(a), at = (u: number, v: number): P2 => [x + C * u - S * v, y + S * u + C * v], e = lerp(u0, u1, q);
    g.poly([...at(u0, -w), ...at(u1, -w), ...at(u1, w), ...at(u0, w)], 0x000000, 0.24, true); g.poly([...at(u0, -w), ...at(e, -w), ...at(e, w), ...at(u0, w)], col, 0.2 + q * 0.18, true);
    for (const v of [-w, w]) g.line(...at(u0, v), ...at(u1, v), hot(q, rim), 0.95);
  };
  switch (z.k) {
    case SLAM: {
      if (top) return;
      if (t < 0) {
        spot(z.x, z.y, z.v, k);
        // the shadow of what hangs over it
        g.ellipse(z.x, z.y, z.v * (0.35 + k * 0.35), z.v * (0.26 + k * 0.26), 0x0a0614, 0.5, true);
      } else dent(z.x, z.y, z.v * 0.86, clamp((z.d + 0.3 - t) / 0.35, 0, 1));
      if (z.v === SPLIT_R) for (let i = 0; i < 3; i++) {
        const a = splitAt(z, i);
        if (t >= 0 && t < SPLIT_T) lane(z.x, z.y, a, 12, SPLIT_L, SPLIT_W, t / SPLIT_T);
        if (t >= SPLIT_T) crack(z.x, z.y, a, SPLIT_L, clamp((t - SPLIT_T) / 0.1, 0, 1), clamp((z.d + 0.3 - t) / 0.4, 0, 1), i);
      }
      return;
    }
    case SWING: {
      const g0 = Math.sign(z.n);
      if (!top) {
        if (t < 0) {
          // the whole ground it will pass over, and which way it goes
          const a1 = z.a + z.n, [lo, hi] = z.n > 0 ? [z.a, a1] : [a1, z.a];
          const full = hi - lo >= TAU - 0.02;
          g.arc(z.x, z.y, z.v / 2 + 14, z.v - 26, full ? 0 : lo, full ? TAU : hi, RED, 0.12 + k * 0.12);
          if (full) g.ring(z.x, z.y, z.v + 2, 1.6, hot(k), 0.9); else { g.arc(z.x, z.y, z.v + 1, 2, lo, hi, hot(k), 0.9); for (const a of [lo, hi]) g.line(z.x + Math.cos(a) * 26, z.y + Math.sin(a) * 26, z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v, hot(k), 0.8); }
          for (let i = 0; i < 6; i++) { const u = (clock * 0.9 + i / 6) % 1, a = z.a + z.n * u, x = z.x + Math.cos(a) * z.v * 0.66, y = z.y + Math.sin(a) * z.v * 0.66, w = a + g0 * Q; for (const h of [-1, 1]) g.beam(x, y, x - Math.cos(w + h * 0.75) * 11, y - Math.sin(w + h * 0.75) * 11, 2.4, 0xffc0b0, Math.sin(u * Math.PI)); }
        } else if (t < z.d + 0.12) {
          // the ground it has just torn over
          const a = armAt(z), n = 9;
          for (let i = 0; i < n; i++) { const b = a - g0 * i * 0.12, f = 1 - i / n; if ((b - z.a) * g0 < 0) break; g.arc(z.x, z.y, z.v - 14, 34, Math.min(b, b - g0 * 0.13), Math.max(b, b - g0 * 0.13), i < 2 ? 0xffd8c0 : 0xff8a6a, 0.34 * f); g.arc(z.x, z.y, z.v * 0.55, 60, Math.min(b, b - g0 * 0.13), Math.max(b, b - g0 * 0.13), 0xff8a6a, 0.12 * f); }
        }
      }
      return;
    }
    case CAR: {
      const [x, y] = carAt(z), big = z.n > 16;
      if (t < 0) {
        if (!top) { lane(z.x, z.y + 6, z.a, 30, 340, z.n * 0.72, k); return; }
        // up out of the road, over its head, and back for the throw
        const up = ease.outBack(clamp(k * 1.7, 0, 1)), pull = ease.inOutSine(clamp((k - 0.6) / 0.4, 0, 1));
        car(z.x - c * 12 * pull, z.y + 4 - 60 * up + Math.sin(clock * 40) * k * 0.8, z.a * 0 + lerp(0.25, -0.12, up) + pull * -0.2 * (c >= 0 ? 1 : -1), z.n, z.c, clock, big);
        return;
      }
      if (t > z.d) return;
      if (!m?.[0]) {
        const lift = Math.max(0, 1 - t / 0.16), hop = Math.abs(Math.sin(t * 9)) * 9 * Math.max(0, 1 - t * 0.9);
        if (!top) { g.ellipse(x, y + 7, z.n * 1.05, z.n * 0.45, 0x0a0614, 0.5, true); return; }
        for (let i = 1; i < 4; i++) g.beam(x - c * z.n * (0.8 + i * 0.5) - s * (i - 2) * 6, y - s * z.n * (0.8 + i * 0.5) + c * (i - 2) * 6, x - c * z.n * (1.6 + i * 0.7) - s * (i - 2) * 6, y - s * z.n * (1.6 + i * 0.7) + c * (i - 2) * 6, 2, 0xffe8c8, 0.4);
        car(x, y - lift * 46 - hop, z.a + t * (big ? 5 : 8.5) * (c >= 0 ? 1 : -1), z.n, z.c, clock, big);
      } else if (top) {
        // two halves go by on either side
        const f = t - m[0], [cx, cy] = carAt(z, m[0]), a = clamp(1 - (f - 0.4) / 0.35, 0, 1);
        if (a <= 0) return;
        for (const d of [-1, 1]) half(cx + c * z.v * 0.75 * f - s * d * (8 + 110 * f), cy + s * z.v * 0.75 * f + c * d * (8 + 110 * f) - Math.sin(Math.min(1, f * 1.8) * Math.PI) * 16, z.a + d * f * 7, z.n * (0.6 + a * 0.4), z.c, d);
      }
      return;
    }
    case GRAB: {
      if (top || t > 0.12) return;
      lane(z.x, z.y, z.a, 24, z.v + 12, 13, t < 0 ? k : 1, VIOLET, 0xe0a0ff);
      // an open hand at the far end closes as the time comes
      const x = z.x + c * z.v, y = z.y + s * z.v; for (let i = 0; i < 4; i++) { const a = z.a + Q / 2 + i * Q, r = 24 - k * 9; g.beam(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8), 2.4, hot(k, 0xe0a0ff)); }
      return;
    }
    case RIBS: {
      if (!top && t < 0) {
        const at = (u: number, v: number): P2 => [z.x + c * u - s * v, z.y + s * u + c * v], q = [...at(-RIB_IN, -RIB_L), ...at(RIB_IN, -RIB_L), ...at(RIB_IN, RIB_L), ...at(-RIB_IN, RIB_L)];
        g.poly(q, 0x000000, 0.24, true);
        for (const d of [-1, 1]) g.poly([...at(d * RIB_IN, -RIB_L), ...at(d * RIB_IN * (1 - k), -RIB_L), ...at(d * RIB_IN * (1 - k), RIB_L), ...at(d * RIB_IN, RIB_L)], RED, 0.2 + k * 0.2, true);
        for (let i = 0; i < 4; i++) g.line(q[i * 2], q[i * 2 + 1], q[(i * 2 + 2) % 8], q[(i * 2 + 3) % 8], hot(k), 0.95);
        return;
      }
      if (!top) return;
      // out of the road, leaning back, then shut
      const up = ease.outBack(clamp(z.t / 0.3, 0, 1)), shut = clamp((t + 0.07) / 0.07, 0, 1), gone = clamp((t - 0.22) / 0.28, 0, 1);
      if (gone >= 1) return;
      for (const d of [-1, 1]) for (let i = 0; i < 5; i++) {
        const v = -RIB_L + 4 + i * ((RIB_L * 2 - 8) / 4), rx = z.x + c * d * z.v - s * v, ry = z.y + s * d * z.v + c * v, L = (33 + (i === 2 ? 5 : 0)) * up * (1 - gone), cock = Math.sin(clock * 30 + i) * k * (1 - shut);
        const inn = lerp(-7 - k * 5, z.v + 5, shut) + cock, tip: P2 = [rx - c * d * inn, ry - s * d * inn - L * lerp(1, 0.42, shut)];
        g.ellipse(rx, ry + 1, 6 * up, 3 * up, 0x0a0614, 0.6, true);
        { const P = along([rx, ry], tip, (c * d >= 0 ? 1 : -1) * (Math.abs(c) > 0.3 ? 9 : 4) * (shut > 0.5 ? 1.3 : 1), 8), w = 1 - gone * 0.6, lit = late && blink; mass(g, (q) => (lit ? 0xffffff : q), (F) => { F.tube(P, girth(8, 4.6, 3.3, 3, 0.6).map((n) => n * w), [mix(BONE, 0x9a5a5a, 0.35), BONE], { m: OS, k: 3 }); F.tube([P[0], P[1], P[2], P[3]], [4.4 * w, 4 * w, 2.8 * w, 0.6], 0xb8405a, { m: MEAT, k: 3, over: 0.5 }); }); }
      }
      if (t >= 0 && t < 0.12) for (const d of [-1, 1]) g.beam(z.x - s * d * 8, z.y + c * d * 8, z.x - s * d * (RIB_L + 26 * (t / 0.12)), z.y + c * d * (RIB_L + 26 * (t / 0.12)), 5 * (1 - t / 0.12), 0xffffff, 0.9);
      return;
    }
    case SHEARS: {
      if (!top) {
        if (t < 0) {
          g.arc(z.x, z.y, z.v / 2 + 8, z.v - 16, z.a - WIDE, z.a + WIDE, 0x000000, 0.22);
          // red closes in from both edges, as the blades will
          for (const d of [-1, 1]) { const a = z.a + d * WIDE, b = z.a + d * WIDE * (1 - k); g.arc(z.x, z.y, z.v / 2 + 8, z.v - 16, Math.min(a, b), Math.max(a, b), RED, 0.16 + k * 0.14); g.line(z.x + Math.cos(a) * 18, z.y + Math.sin(a) * 18, z.x + Math.cos(a) * z.v, z.y + Math.sin(a) * z.v, hot(k), 0.95); }
          g.arc(z.x, z.y, z.v, 1.8, z.a - WIDE, z.a + WIDE, hot(k), 0.9);
        } else if (t > SHUT && t < FLING) { const q = (t - SHUT) / (FLING - SHUT); for (const d of [-1, 1]) { const b = z.a + d * WIDER * q; g.arc(z.x, z.y, z.v / 2 + 8, z.v - 16, Math.min(z.a, b), Math.max(z.a, b), RED, 0.2 + q * 0.14); } g.arc(z.x, z.y, z.v, 1.8, z.a - WIDER, z.a + WIDER, hot(q), 0.9); }
        return;
      }
      // light left along the edge
      const was = shearAt(z, t - 0.07), now = shearAt(z);
      if (t > 0 && Math.abs(was - now) > 0.02) for (const d of [-1, 1]) for (let i = 0; i < 9; i++) { const f = (i + 1) / 9, a = z.a + d * lerp(was, now, i / 9), b = z.a + d * lerp(was, now, f), W = z.v * 0.24 * f; g.arc(z.x, z.y, z.v - W / 2, W, Math.min(a, b), Math.max(a, b), mix(z.c, 0xffffff, f * 0.6), (0.06 + f * f * 0.5) * clamp(Math.abs(was - now) * 3, 0, 1)); }
      if (t > SHUT && t < SHUT + 0.14) { const f = (t - SHUT) / 0.14; g.beam(z.x + c * 40, z.y + s * 40, z.x + c * (z.v + 30 * f), z.y + s * (z.v + 30 * f), 7 * (1 - f), 0xffffff); g.glowLine(z.x + c * 40, z.y + s * 40, z.x + c * z.v, z.y + s * z.v, 20, z.c, 0.8 * (1 - f)); }
      return;
    }
    case TENTACLE: {
      const gone = clamp((t - Math.min(LIES, z.d - 0.2)) / 0.4, 0, 1);
      if (!top) {
        if (t < 0) lane(z.x, z.y, z.a, 8, z.v, TENT_W, k);
        hollow(z.x, z.y, 13 * clamp(z.t / 0.2, 0, 1) * (1 - gone * gone), z.t);
        return;
      }
      if (gone >= 1) return;
      const flesh = z.c === 0xffa050 ? 0xd0485e : 0xb8548c, up = ease.outCubic(clamp(z.t / (z.w * 0.55), 0, 1)), back = ease.inOutSine(clamp((k - 0.5) / 0.4, 0, 1)), fall = clamp((t + 0.09) / 0.09, 0, 1), f = fall * fall, H = 92 * up;
      const col = late && blink ? 0xffffff : flesh, cutAt = m?.[0] ?? 0, len = cutAt || z.v, slack = ease.inCubic(gone);
      const sway = Math.sin(clock * 5 + z.x) * 7 * (1 - f), stand: P2 = [z.x - c * 26 * back + sway, z.y - H], lie: P2 = [z.x + c * len, z.y + s * len], tip: P2 = [lerp(stand[0], lie[0], f), lerp(stand[1], lie[1], f) - Math.sin(f * Math.PI) * 30], end: P2 = [lerp(tip[0], z.x, slack), lerp(tip[1], z.y + 2, slack)];
      if (f > 0.5) g.beam(z.x + 2, z.y + 5, end[0] + 2, end[1] + 5, 15, 0x0a0614, 0.4);
      const P = along([z.x, z.y], end, (c >= 0 ? -1 : 1) * lerp(16 * up, 5, f), 13, f < 1 ? 5 : 3.5, clock + z.y), W = P.map((_, i) => Math.max(0.6, (lerp(18, cutAt ? 9 : 3, i / 13) * (1 - slack * 0.5)) / 2)), sd = c >= 0 ? 1 : -1;
      const off = (i: number, v: number): P2 => { const [ax, ay] = P[i], [bx, by] = P[Math.min(13, i + 1)], n = Math.hypot(bx - ax, by - ay) || 1; return [ax - ((by - ay) / n) * sd * v, ay + ((bx - ax) / n) * sd * v]; };
      mass(g, (q) => (col === 0xffffff ? 0xffffff : q), (F) => {
        F.tube(P, W, [mix(flesh, 0x4a1440, 0.3), flesh], { m: MEAT, k: 4 });
        if (cutAt) F.blob(...P[13], 4.6, 4.2, 0, 0x7a1c3c, { m: MEAT, k: 1.4, over: 0.8 });
        // a pale underside with suckers, and thorns along the back
        const U = [2, 4, 6, 8, 10, 12].map((i) => off(i, W[i] * 0.55)); F.paint(U, U.map((_, i) => W[2 + i * 2] * 0.5), mix(flesh, 0xffd8c8, 0.5), 0.75); for (let i = 2; i < 12; i++) F.spot(...off(i, W[i] * 0.55), W[i] * 0.24, mix(flesh, 0x4a1440, 0.45), 0.8);
        if (slack < 0.6) for (const i of [2, 5, 8, 10]) { const b = off(i, -W[i] * 0.7), e = off(i, -W[i] - 7), j = P[Math.min(13, i + 1)], h = P[i]; F.tube([b, [(b[0] + e[0]) / 2, (b[1] + e[1]) / 2], [e[0] + (j[0] - h[0]) * 0.8, e[1] + (j[1] - h[1]) * 0.8]], [2.8, 2, 0.4], [mix(flesh, BONE, 0.4), BONE], { m: OS, k: 2.4 }); }
      });
      // a pale underside, and thorns along the back
      for (let i = 2; i < 12; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1], n = Math.hypot(bx - ax, by - ay) || 1, w = lerp(17, 3.4, i / 13) * 0.5, sd = c >= 0 ? 1 : -1, ux = (-(by - ay) / n) * sd, uy = ((bx - ax) / n) * sd; g.beam(ax + ux * w * 0.5, ay + uy * w * 0.5, bx + ux * w * 0.46, by + uy * w * 0.46, w * 0.62, mix(flesh, 0xffd8c8, 0.42)); if (i % 3 === 2 && slack < 0.6) g.tri(ax - ux * w * 0.8, ay - uy * w * 0.8, bx - ux * w * 0.8, by - uy * w * 0.8, ax - ux * (w + 6) + (bx - ax) * 0.8, ay - uy * (w + 6) + (by - ay) * 0.8, BONE); }
      if (cutAt) { // the length that was cut off writhes and dries up
        const q = clamp((t - (z.d - 0.5)) / 0.7, 0, 1), a0: P2 = [z.x + c * (cutAt + 6 + q * 10), z.y + s * (cutAt + 6 + q * 10)], b0: P2 = [z.x + c * (z.v + q * 6) - s * Math.sin(clock * 30) * 9 * (1 - q), z.y + s * (z.v + q * 6) + c * Math.sin(clock * 30) * 9 * (1 - q)];
        if (z.v - cutAt > 14 && q < 0.95) limbTo(g, a0, b0, Math.sin(clock * 24) * 10 * (1 - q), 11 * (1 - q), 2.5 * (1 - q) + 0.5, mix(flesh, 0x5a4458, q), 7, 3, clock);
      }
      return;
    }
    case BILE: {
      const jag = hash2(z.x, z.y);
      if (t < 0) {
        if (!top) { g.ellipse(z.x, z.y + 2, BILE_R * k, BILE_R * 0.72 * k, 0x0a0614, 0.4, true); g.ring(z.x, z.y + 2, BILE_R, 1.4, LIME, 0.5 + k * 0.4, 0.74); return; }
        // one length of the stream: thick, uneven, breaking up at its end
        const at = (u: number): P2 => [lerp(z.n, z.x, u), lerp(z.v, z.y, u) - Math.sin(u * Math.PI) * 34], b = at(k), w = 8 + jag * 2.5, N = 7, P = Array.from({ length: N + 1 }, (_, i) => at(Math.max(0, k - 0.42 * (1 - i / N))));
        for (const [d, col] of [[3, 0x3c6018], [0, 0x9ad83a], [-4, 0xe4ff9a]] as const) { if (w + d < 1) continue; for (let i = 0; i < N; i++) g.beam(...P[i], ...P[i + 1], w + d + Math.sin(clock * 26 + i * 1.7) * 0.9, col); }
        g.glow(b[0], b[1], 18, LIME, 0.4);
        const e = at(Math.max(0, k - 0.1 - jag * 0.2)); g.disc(e[0] + (jag - 0.5) * 16, e[1] + 6 + jag * 5, 2, 0xb8f04a);
        return;
      }
      if (top || t > z.d) return;
      const f = clamp((z.d - t) / 0.5, 0, 1), r = BILE_R * (0.8 + 0.3 * ease.outCubic(clamp(t / 0.15, 0, 1))) * (0.4 + f * 0.6);
      if (flow.t !== clock) { flow.t = clock; flow.of = []; }
      const pool = (q: { x: number; y: number; r: number; j: number; a: number; f: number }, d: number, col: number, o: number) => { if (q.r + d < 2) return; g.ellipse(q.x, q.y + 3 + o, q.r + d, (q.r + d) * 0.72, col, q.f, q.f < 1); g.ellipse(q.x + (q.j - 0.5) * 22, q.y + 4 + o + (q.a - 0.5) * 14, (q.r + d) * 0.72, (q.r + d) * 0.52, col, q.f, q.f < 1); };
      const me = { x: z.x, y: z.y, r, j: jag, a: z.a, f };
      flow.of.push(me);
      // it runs together with what lies beside it: one edge around the lot
      const near = flow.of.slice(-6);
      pool(me, 2, 0x34541c, 0);
      for (const q of near) pool(q, 0, 0x7cb428, 0);
      for (const q of flow.of.slice(-11)) pool(q, -4, 0x98d038, -1);
      const q = (clock * 1.1 + jag) % 1; g.ring(z.x + (jag - 0.5) * 12, z.y + 2, 1 + q * 3.4, 1, 0xf4ffc0, (1 - q) * f, 0.8);
      if (z.a < 0.4) g.glow(z.x, z.y, r * 2, LIME, 0.22 * f);
      return;
    }
    case BURST: {
      const flesh = z.c === 0xffa050 ? 0xc8445a : 0xb8548c, fade = clamp((z.d + 0.3 - t) / 0.3, 0, 1);
      if (!top) {
        if (t < 0) { spot(z.x, z.y, z.v, k); for (let i = 0; i < 9; i++) { const a = i * 0.7 + z.x, r = z.v * k * (0.6 + hash2(i, z.y) * 0.5); jagged(z.x, z.y, a, r, 2.6, 0x0a0614, 1, i); jagged(z.x, z.y, a, r * 0.8, 1, mix(flesh, 0xffffff, 0.2), 1, i); } }
        else dent(z.x, z.y, z.v, fade);
        if (z.n && t >= 0 && t < ROOTS_T) for (let i = 0; i < z.n; i++) lane(z.x, z.y, z.a + (i / z.n) * TAU, 20, ROOTS_L, ROOTS_W, t / ROOTS_T);
        return;
      }
      if (z.n && t >= ROOTS_T - 0.03) for (let i = 0; i < z.n; i++) for (let j = 0; j < 3; j++) {
        const a = z.a + (i / z.n) * TAU, C = Math.cos(a), S = Math.sin(a), u = 26 + j * 26, q = clamp((t - ROOTS_T + 0.03 - j * 0.025) / 0.08, 0, 1), down = clamp((t - ROOTS_T - 0.3 - j * 0.03) / 0.3, 0, 1), h = (j === 2 ? 26 : 13) * ease.outBack(q) * (1 - down), x = z.x + C * u, y = z.y + S * u, w = 9 - j * 1.6;
        if (h <= 1) continue;
        // two humps of it, then the point
        if (j < 2) { const m: P2 = [x + C * 11, y + S * 11 - h]; g.ellipse(x + C * 11, y + S * 11 + 2, 13, 5, 0x0a0614, 0.4, true); mass(g, (q) => q, (F) => F.tube([[x, y], [x + C * 4, y + S * 4 - h * 0.7], m, [x + C * 18, y + S * 18 - h * 0.7], [x + C * 23, y + S * 23]], [w * 0.6, w * 0.62, w * 0.6, w * 0.52, w * 0.46], [mix(flesh, 0x4a1440, 0.3), flesh], { m: MEAT, k: 3 })); }
        else { g.ellipse(x, y + 1, 7, 3.4, 0x0a0614, 0.7, true); limbTo(g, [x, y + 1], [x + C * 14, y + S * 8 - h], C >= 0 ? -5 : 5, 9, 1, BONE, 7, 0, 0, OS); }
      }
      return;
    }
    case STAB: {
      const n = Math.max(1, z.n), out = clamp((t + 0.06) / 0.06, 0, 1), gone = clamp((t - 0.16) / 0.3, 0, 1), up = ease.outBack(clamp(z.t / (z.w * 0.6), 0, 1));
      for (let i = 0; i < n; i++) {
        const a = stabSide(z, i), C = Math.cos(a), S = Math.sin(a), bx = z.x + C * STAB_FROM, by = z.y + S * STAB_FROM * 0.94;
        if (!top) { if (t < 0) lane(z.x, z.y, a, STAB_FROM - 8, n > 1 ? 4 : -20, STAB_W * (n > 1 ? 0.7 : 0.8), k); hollow(bx, by, 9 * up * (1 - gone), z.t); continue; }
        if (gone >= 1) continue;
        // a jointed claw: elbow high, the blade drawn back, then through
        const col = z.c === 0xffa050 ? 0xc8445a : 0xb8548c, draw = ease.inOutSine(clamp((k - 0.45) / 0.45, 0, 1)), far = n > 1 ? 12 : -16, h = 46 * up * (1 - gone);
        const E: P2 = [bx + C * (6 + draw * 8) * (1 - out) - C * 16 * out, by - h * lerp(1, 0.8, out)], T: P2 = [lerp(bx - C * (20 - draw * 22), z.x + C * far, out), lerp(by - h * 0.72 - draw * 6, z.y + S * far, out)], B: P2 = [lerp(T[0], bx, gone), lerp(T[1], by, gone)];
        { const lit = late && blink; mass(g, (q) => (lit ? 0xffffff : q), (F) => { F.tube(along([bx, by], E, C >= 0 ? 4 : -4, 5), girth(5, 5.4, 3.8, 4.8), [mix(col, 0x4a1440, 0.3), col], { m: MEAT, k: 3 }); F.tube(along(E, B, C >= 0 ? -5 : 5, 8), girth(8, 4.6, 3.8, 2.8, 0.5), [mix(col, BONE, 0.4), BONE], { m: OS, k: 3 }); F.tube([E, [E[0] - C * 5, E[1] - 8]], [3, 0.4], BONE, { m: OS, k: 3 }); }); }
        if (out > 0.2 && t < 0.1) g.beam(lerp(E[0], T[0], 0.4), lerp(E[1], T[1], 0.4), T[0], T[1], 4 * (1 - clamp(t / 0.1, 0, 1)), 0xffffff, 0.8);
      }
      return;
    }
    case PUDDLE: {
      if (t < 0) {
        const u = k, x = lerp(z.n, z.x, u), y = lerp(z.v - 14, z.y, u), h = Math.sin(u * Math.PI) * 34;
        if (!top) { g.ellipse(z.x, z.y + 2, 14 * ease.outCubic(k), 10 * ease.outCubic(k), 0x8ac82a, 0.26, true); g.ring(z.x, z.y + 2, 14, 1.4, k > 0.7 && blink ? 0xffffff : LIME, 0.9, 0.74); g.ellipse(x, y + 6, 4, 2, 0x120e22, 0.4, true); }
        else { for (let i = 1; i < 5; i++) { const v = Math.max(0, u - i * 0.035); g.disc(lerp(z.n, z.x, v), lerp(z.v - 14, z.y, v) - Math.sin(v * Math.PI) * 34, 4.4 - i * 0.8, 0xa0dc3a, 0.7 - i * 0.13, true); } g.disc(x, y - h, 6, 0x4c7a1c); g.disc(x, y - h, 5, LIME); g.poly([x - 3, y - h - 1, x - 1, y - h - 4, x + 1.4, y - h - 3.6, x - 1.6, y - h], 0xffffff); g.glow(x, y - h, 18, LIME, 0.4); }
        return;
      }
      if (top) return;
      const r = puddleR(z), a = clamp((z.d - t) / 0.5, 0, 1);
      if (r <= 0 || a <= 0) return;
      for (const [d, c, q] of [[1.4, 0x34541c, 0.9], [0, 0x86c02c, 0.92], [-3, 0xb0e84a, 0.7]] as const) for (let i = 0; i < 6; i++) { const b = i * 1.05 + z.x, s = 0.5 + hash2(i, R(z.x)) * 0.2; g.ellipse(z.x + Math.cos(b) * r * 0.42, z.y + 3 + Math.sin(b) * r * 0.3, Math.max(0.5, r * s + d), Math.max(0.5, (r * s + d) * 0.7), c, q * a, a < 1); }
      for (let i = 0; i < 4; i++) { const f = (clock * 0.9 + i * 0.27) % 1, b = i * 2.3 + z.y; g.ring(z.x + Math.cos(b) * r * 0.5, z.y + 3 + Math.sin(b) * r * 0.36, 1 + f * 3, 1, 0xf4ffc0, (1 - f) * a, 0.8); }
      g.glow(z.x, z.y, r * 1.9, LIME, 0.2 * a);
      return;
    }
    case SPORE: {
      if (!top || !m || m[2]) return;
      const x = m[0], y = m[1] + Math.sin(clock * 4 + z.a * 3) * 1.6 - 4, s = 0.5 + 0.5 * k, left = z.d - t, soon = left < 0.9 && blink, r = 6 * s + Math.sin(clock * 9 + z.a) * 0.4;
      g.ellipse(m[0], m[1] + 7, 5 * s, 2 * s, 0x120e22, 0.4, true);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + clock * 0.7, l = r + 3.4 * s; g.beam(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, x + Math.cos(a) * l, y + Math.sin(a) * l, 1.2, 0xffd0f0); g.px(R(x + Math.cos(a) * l), R(y + Math.sin(a) * l), 0xffffff); }
      g.disc(x, y, r + 1, 0x8a3a80); g.disc(x, y, r, soon ? 0xffffff : 0xff9ad8); g.poly([x - r * 0.6, y - r * 0.3, x - r * 0.2, y - r * 0.7, x + r * 0.4, y - r * 0.6, x - r * 0.4, y], 0xffe0f4);
      g.glow(x, y, 20, 0xff9ad8, 0.35);
      return;
    }
  }

  // ---------------- pieces of it ----------------
  /** a line that runs over the ground in fits and starts */
  function jagged(x: number, y: number, a: number, L: number, w: number, col: number, al: number, seed: number) {
    let u = x, v = y;
    const n = Math.max(2, R(L / 15));
    for (let i = 1; i <= n; i++) { const d = (L * i) / n, o = i === n ? 0 : (hash2(seed * 7 + i, R(x)) - 0.5) * 11, X = x + Math.cos(a) * d - Math.sin(a) * o, Y = y + Math.sin(a) * d + Math.cos(a) * o; g.beam(u, v, X, Y, w * (1 - (i - 1) / (n * 1.5)), col, al); u = X; v = Y; }
  }
  function crack(x: number, y: number, a: number, L: number, q: number, al: number, seed: number) { jagged(x, y, a, L * q, 13, 0x4a4660, al, seed); jagged(x, y, a, L * q, 9, 0x0a0614, al, seed); jagged(x, y, a, L * q * 0.94, 3.4, 0xff7a50, al * 0.9, seed); g.glowLine(x, y, x + Math.cos(a) * L * q, y + Math.sin(a) * L * q, 13, 0xff6a40, 0.4 * al); }
  /** the road caved in under a blow */
  function dent(x: number, y: number, r: number, al: number) {
    if (al <= 0) return;
    for (let i = 0; i < 7; i++) jagged(x, y, i * 0.9 + x, r * (1 + hash2(i, R(y)) * 0.4), 3, 0x0a0614, al, i);
    const ring = (q: number, col: number, aa: number) => g.poly(Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU, d = r * q * (0.62 + hash2(i, R(x)) * 0.2); return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.86]; }).flat(), col, aa * al, true);
    ring(1, 0x0a0614, 0.55); ring(0.72, 0x0a0614, 0.5);
  }
  /** a torn hole something comes out of */
  function hollow(x: number, y: number, r: number, seed: number) {
    if (r < 1) return;
    void seed;
    for (let i = 0; i < 5; i++) jagged(x, y, i * 1.26 + x, r * 1.5, 2, 0x0a0614, 0.8, i);
    g.ellipse(x, y, r, r * 0.62, 0x5a5470, 1); g.ellipse(x, y + 1, r - 2, r * 0.62 - 1.6, 0x0a0614, 1);
  }
  /** a car from above: long along +x */
  function car(x: number, y: number, a: number, n: number, col: number, time: number, truck: boolean) {
    const X = new Xf(g, x, y, a), h = n * (truck ? 0.52 : 0.55), lo = mix(col, INK, 0.65), glass = 0x24344c;
    for (const [u, v] of [[-0.62, -1], [0.58, -1], [-0.62, 1], [0.58, 1]] as const) X.q(u * n - 3, v * h - (v > 0 ? 1 : 2.5), 6, 3.5, 0x14101e);
    X.q(-n - 1.5, -h - 1.5, n * 2 + 3, h * 2 + 3, lo); X.q(-n, -h, n * 2, h * 2, col); X.q(-n, -h, n * 2, 1.6, mix(col, 0xffffff, 0.45)); X.q(-n, h - 2, n * 2, 2, mix(col, INK, 0.3));
    if (truck) { X.q(-n + 2, -h + 2, n * 1.2, h * 2 - 4, mix(col, 0xffffff, 0.2)); for (let i = 0; i < 4; i++) X.q(-n + 5 + i * n * 0.28, -h + 2, 1.4, h * 2 - 4, mix(col, INK, 0.35)); X.q(n * 0.3, -h, 1.6, h * 2, lo); X.q(n * 0.5, -h + 2, 4, h * 2 - 4, glass); }
    else { X.q(-n * 0.55, -h + 2, n * 1.05, h * 2 - 4, glass); X.q(-n * 0.32, -h + 2, n * 0.56, h * 2 - 4, mix(col, 0xffffff, 0.24)); }
    for (const v of [-1, 1]) { X.q(n - 2, v * h * 0.62 - 1.5, 2.4, 3, 0xfff0a0); X.q(-n, v * h * 0.62 - 1.5, 1.8, 3, 0xff5050); }
    // dented, and trailing what it was torn from
    X.poly2([n * 0.1, -h, n * 0.34, -h, n * 0.22, -h * 0.5], lo); X.poly2([-n * 0.7, h, -n * 0.4, h, -n * 0.52, h * 0.55], lo);
    void time;
  }
  function half(x: number, y: number, a: number, n: number, col: number, d: number) {
    const X = new Xf(g, x, y, a), h = n * 0.55;
    piece(X, [-n, 0, -n * 0.3, d * 3, n * 0.2, -d * 1, n, d * 2, n, d * h, -n, d * h], col, 1.4);
    X.q(-n * 0.5, d > 0 ? 3 : -h + 2, n, h - 5, 0x24344c); g.beam(...X.pt(-n, 0), ...X.pt(-n * 0.3, d * 3), 1.6, 0xffb050); g.beam(...X.pt(-n * 0.3, d * 3), ...X.pt(n, d * 2), 1.6, 0xffe0a0);
  }
}
