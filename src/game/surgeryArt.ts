// How the blows of the quarantine ward look: their marks on the ground, and what has left the body: arms of the surgeon on
// their way down or home, its needle and thread, its knives; the smear of the blade, bone coming up through the floor.
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import type { Gfx } from '../engine/gfx';
import { noted, type P2 } from './blows';
import { VIOLET, marks, sweep } from './blowsArt';
import { line } from './ruinsBoss';
import { CAGE, CLEAVE, CLV_A, CLV_R, DRAG_T, DRAG_W, DRUM, FALL_R, FALL_T, FOOT_R, GULP, GULP_A, GULP_R, HALF_L, HALF_W, HALVES, HAMMER, HAM_R, HOME_T, KNIFE, LANCE, LAN_L, LAN_W, RAKE, RAKE_IN, RAKE_T, SHUT_T, SPIKES, STAB, STING, STING_R, YANK, footAt, knifeAt, rakeAt } from './surgery';
import { surgeon, tool } from './wardsBoss';
import type { Zone } from './zones';

const BONE = 0xf4e6cc, same = (n: number) => n;
/** one spike of bone, foot at x, y, leaning along a */
export function spike(g: Gfx, x: number, y: number, a: number, L: number, w: number, c = BONE) {
  if (L < 2) return; const tx = x + Math.cos(a) * L * 0.5, ty = y - L + Math.sin(a) * L * 0.3;
  const C = line(c), sd = Math.cos(a) >= 0 ? 1 : -1, N = 6, at = (u: number): P2 => { const e = u * u; return [lerp(x, tx, u * 0.55 + e * 0.45), lerp(y, ty, u * 1.12 - e * 0.12)]; };
  // a bent thorn: flesh round its foot, one side in shade
  g.ellipse(x, y + 1.4, w + 4, w * 0.5 + 2, 0x140a20, 0.6); g.ellipse(x, y + 0.6, w + 2.6, w * 0.5 + 1.4, 0x6a2a6a); g.ellipse(x - 0.8, y, w + 1.2, w * 0.4 + 0.8, 0xa8509a);
  for (const [o, col, z] of [[0, C, 2.8], [0, mix(c, 0x9a6a8a, 0.4), 0], [-0.24 * sd, c, -0.36], [-0.3 * sd, 0xffffff, -0.74]] as const) for (let i = 0; i < N; i++) { const p = at(i / N), q = at((i + 1) / N), v = w * 2 * (1 - (i + 0.4) / N), W = z > 0 ? v + z : v * (1 + z); if (W > 0.7) g.beam(p[0] + o * v, p[1], q[0] + o * v * 0.8, q[1], W, col); }
}
export function drawSurgery(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const M = marks(g, z, clock), { k, t, c, s } = M;
  if (!top) noted(z, clock, px, py, z.k === CAGE || z.k === HALVES || z.k === STING ? z.d : z.k === HAMMER || z.k === CLEAVE || z.k === LANCE || z.k === GULP ? 0.24 : 0.1);
  switch (z.k) {
    case DRUM: {
      if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 14, z.n, z.v); else g.beam(z.x + c * 30, z.y + s * 30, z.x + c * z.n, z.y + s * z.n, 3, 0x120c24, 0.5 * (1 - clamp(t / 0.5, 0, 1))); return; }
      // held up over its row, and let fall
      const rise = ease.outCubic(clamp(z.t / 0.3, 0, 1)), f = t < 0 ? clamp((t + 0.09) / 0.09, 0, 1) ** 2 : 1, away = clamp((t - 0.14) / 0.3, 0, 1);
      if (away >= 1) return;
      const L = lerp(40, z.n, Math.max(0.55, f)) * (1 - away * 0.6), h = (62 + 10 * Math.sin(z.a * 5)) * rise * (1 - f) + away * 34, sh: P2 = [z.x + c * 14, z.y - 26 + s * 6];
      surgeon(g, sh, [z.x + c * L, z.y + s * L - h], 34 + h * 0.2, 6, Math.abs(Math.round(z.a * 7)) % 2 ? 0 : 1, same, c >= 0 ? 8 : -8);
      if (t >= 0 && t < 0.12) g.beam(z.x + c * 30, z.y + s * 30, z.x + c * z.n, z.y + s * z.n, 13 * (1 - t / 0.12), 0xffffff, 0.75);
      return;
    }
    case RAKE: {
      const h = rakeAt(z), out = clamp((t + z.w) / (z.w * 0.55), 0, 1), down = clamp((t + 0.28) / 0.12, 0, 1), away = clamp((t - RAKE_T) / 0.2, 0, 1);
      if (!top) {
        if (t < 0) { M.lane(z.x, z.y, z.a, RAKE_IN, z.n, z.v, 0.02); // it fills from the far end: that is where it comes from
          const e = lerp(z.n, RAKE_IN, k), at = (u: number, v: number): P2 => [z.x + c * u - s * v, z.y + s * u + c * v]; g.poly([...at(e, -z.v), ...at(z.n, -z.v), ...at(z.n, z.v), ...at(e, z.v)], 0xff3040, 0.34, true);
          for (let i = 0; i < 4; i++) { const u = z.n - ((clock * 120 + i * 34) % (z.n - RAKE_IN)), [x, y] = at(u, 0); for (const d of [-1, 1]) g.beam(x, y, x + c * 9 - s * d * 8, y + s * 9 + c * d * 8, 2.4, 0xffd8dc, 0.9); } }
        else for (const o of [-0.7, 0, 0.7]) g.beam(z.x + c * h - s * o * z.v, z.y + s * h + c * o * z.v, z.x + c * z.n - s * o * z.v, z.y + s * z.n + c * o * z.v, 2.4, 0x140c26, 0.7 * (1 - away));
        return;
      }
      if (away >= 1) return;
      for (const o of [-0.7, 0.7, 0]) { const u = lerp(30, h, ease.outCubic(out)), b: P2 = [z.x + c * u - s * o * z.v, z.y + s * u + c * o * z.v - 44 * (1 - down) * out - away * 20]; surgeon(g, [z.x + c * 10 - s * o * 10, z.y - 26 + c * o * 6], b, 34 + 16 * (1 - down), 5.6, 1, same, c >= 0 ? 6 : -6); }
      if (t >= 0 && t < RAKE_T) for (const o of [-0.7, 0, 0.7]) g.beam(z.x + c * h - s * o * z.v, z.y + s * h + c * o * z.v, z.x + c * Math.min(z.n, h + 44) - s * o * z.v, z.y + s * Math.min(z.n, h + 44) + c * o * z.v, 4, 0xffffff, 0.6);
      return;
    }
    case STAB: {
      if (!top) { if (t < 0) M.spot(z.x, z.y, 17); return; }
      const f = t < 0 ? clamp((t + 0.08) / 0.08, 0, 1) : 1, away = clamp((t - 0.06) / 0.22, 0, 1); if (away >= 1) return;
      surgeon(g, [z.n + (z.x > z.n ? 12 : -12), z.v - 34], [z.x, z.y - 46 * (1 - f * f) * Math.min(1, z.t / 0.15) - away * 40], 42, 5.4, 2, same, z.x > z.n ? 8 : -8);
      if (t >= 0 && t < 0.1) g.beam(z.x, z.y - 60, z.x, z.y, 6 * (1 - t / 0.1), 0xfff0c0, 0.9);
      return;
    }
    case YANK: {
      const go = clamp(t / 0.12, 0, 1), rest = clamp((t - 0.1) / 0.22, 0, 1), sag = t < 0 ? (1 - k) * 9 : 0, mid: P2 = [(z.x + z.n) / 2, (z.y + z.v) / 2 + sag];
      if (!top) { if (t < 0) { const a = Math.atan2(z.v - z.y, z.n - z.x); M.lane(z.x, z.y, a, 0, Math.hypot(z.n - z.x, z.v - z.y), 6, k, VIOLET); } return; }
      const c1 = t < 0 ? mix(0xd8b0ff, 0xffffff, k > 0.7 && M.blink ? 1 : 0) : 0xffffff; if (rest < 1) { for (const [p, r] of [[[z.x, z.y], mid], [mid, [z.n, z.v]]] as [P2, P2][]) { g.beam(...p, ...r, 3.4 * (1 - rest) + go * (1 - rest) * 4, 0x9a50f0, 0.9); g.beam(...p, ...r, 1.6 * (1 - rest) + go * (1 - rest) * 2, c1); } for (const p of [[z.x, z.y], [z.n, z.v]] as P2[]) { g.rect(Math.round(p[0] - 2), Math.round(p[1] - 2), 5, 5, 0x3a1a60); g.rect(Math.round(p[0] - 1), Math.round(p[1] - 1), 3, 3, 0xffe8b0); } }
      if (t >= 0 && t < 0.16) g.glowLine(z.x, z.y, z.n, z.v, 18, VIOLET, 0.8 * (1 - t / 0.16));
      return;
    }
    case KNIFE: {
      const L = Math.hypot(z.n - z.x, z.v - z.y), a = Math.atan2(z.v - z.y, z.n - z.x), out = clamp(z.t / 0.24, 0, 1), w = clamp((z.t - 0.24) / Math.max(0.1, z.w - 0.24), 0, 1);
      if (!top) { if (t < 0 && out >= 1) { const e = lerp(L, 10, w), at = (u: number, v: number): P2 => [z.x + c * u - s * v, z.y + s * u + c * v]; void a; g.poly([...at(10, -7), ...at(L, -7), ...at(L, 7), ...at(10, 7)], 0x000000, 0.16, true); g.poly([...at(e, -7), ...at(L, -7), ...at(L, 7), ...at(e, 7)], 0xff3040, 0.36, true); for (const v of [-7, 7]) g.line(...at(10, v), ...at(L, v), M.hot(w), 0.9); } return; }
      if (t > HOME_T + 0.02) return;
      const spin = clock * 26, p: P2 = z.t < 0.24 ? [lerp(z.x, z.n, out), lerp(z.y, z.v, out)] : t < 0 ? [z.n, z.v] : knifeAt(z), r = z.t < 0.24 ? a : t < 0 ? a + (w > 0.6 ? Math.sin(clock * 60) * 0.2 : 0.35) : spin;
      g.ellipse(p[0], p[1] + 7, 9, 3, 0x0a0614, 0.4, true); g.glow(p[0], p[1], 16, 0xa0ffe0, 0.3 + w * 0.4); if (t >= 0) { const [bx, by] = knifeAt(z, Math.max(0, t - 0.07)); g.beam(bx, by, ...p, 7, 0xc8fff0, 0.6); g.beam(bx, by, ...p, 3, 0xffffff, 0.9); }
      tool(g, p[0], p[1] - 3, r, 0, 1.15, same); return;
    }
    case CAGE: {
      if (top) { if (t >= SHUT_T && t < SHUT_T + 0.14) { const f = (t - SHUT_T) / 0.14; for (let i = 0; i < 6; i++) { const [x, y] = footAt(z, i); g.beam(x, y, lerp(x, z.x, 0.75), lerp(y, z.y, 0.75), 8 * (1 - f), 0xffffff, 0.8); } } return; }
      if (t < 0) for (let i = 0; i < 6; i++) M.spot(...footAt(z, i), FOOT_R);
      if (t < FALL_T) M.spot(z.x, z.y, FALL_R, clamp((t + 0.4) / (FALL_T + 0.4), 0, 1));
      if (t > FALL_T && t < SHUT_T) { const q = clamp((t - FALL_T) / (SHUT_T - FALL_T), 0, 1), e = lerp(z.n, 22, q); g.ellipse(z.x, z.y, z.n, z.n * 0.82, 0xff3040, 0.16 + q * 0.16, true); g.ring(z.x, z.y, z.n + 4, 1.8, M.hot(q), 0.95, 0.82); g.ring(z.x, z.y, e, 3, 0xffb0b8, 0.8, 0.82); }
      return;
    }
    case HALVES: {
      if (!top) { if (t < 0) { M.lane(z.x, z.y, z.a, -HALF_L, HALF_L, HALF_W, 0.02); for (const d of [-1, 1]) { const a = d > 0 ? z.a : z.a + Math.PI, at = (u: number, v: number): P2 => [z.x + Math.cos(a) * u - Math.sin(a) * v, z.y + Math.sin(a) * u + Math.cos(a) * v], e = lerp(HALF_L, 0, k); g.poly([...at(e, -HALF_W), ...at(HALF_L, -HALF_W), ...at(HALF_L, HALF_W), ...at(e, HALF_W)], 0xff3040, 0.34, true); const [x, y] = at(lerp(46, 20, (clock * 1.6) % 1), 0); for (const h of [-1, 1]) g.beam(x, y, x + Math.cos(a) * 8 - Math.sin(a) * h * 8, y + Math.sin(a) * 8 + Math.cos(a) * h * 8, 2.6, 0xffe0e4, 0.9); } } return; }
      if (t >= 0 && t < 0.16) { const f = t / 0.16, L = 60 * (1 + f * 0.6); g.beam(z.x + s * L, z.y - c * L, z.x - s * L, z.y + c * L, 12 * (1 - f), 0xffffff, 0.9); g.glow(z.x, z.y, 70, 0xe0a0ff, 0.8 * (1 - f)); }
      return;
    }
    case HAMMER: if (!top) { if (t < 0) M.spot(z.x, z.y, HAM_R); else { const a = 1 - clamp(t / 0.55, 0, 1); for (let i = 0; i < 9; i++) { const b = i * 0.7 + z.a, r = HAM_R * (0.7 + (i % 3) * 0.2); g.beam(z.x + Math.cos(b) * 8, z.y + Math.sin(b) * 7, z.x + Math.cos(b) * r, z.y + Math.sin(b) * r * 0.86, 2.6, 0x140c26, a); } } } return;
    case CLEAVE: if (!top) { if (t < 0) M.fan(z.x, z.y, z.a, 16, CLV_R, CLV_A); } else if (t > -0.08 && t < 0.2) { const f = clamp((t + 0.08) / 0.1, 0, 1), A = (CLV_A + 0.2) * z.n; sweep(g, z.x, z.y, 40, CLV_R, z.a - A, lerp(z.a - A, z.a + A, f), 0xd090ff, clamp((0.2 - t) / 0.12, 0, 1)); } return;
    case LANCE: if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 16, LAN_L, LAN_W); } else if (t >= 0 && t < 0.16) { const f = t / 0.16; for (const d of [-9, 9]) g.beam(z.x + c * 60 - s * d, z.y + s * 60 + c * d, z.x + c * (LAN_L + 16 * f) - s * d * (1 - f), z.y + s * (LAN_L + 16 * f) + c * d * (1 - f), 5 * (1 - f), 0xf0d8ff); g.ring(z.x + c * LAN_L, z.y + s * LAN_L, 6 + f * 22, 3 * (1 - f), 0xffffff); } return;
    case STING: {
      const a = Math.atan2(z.y - z.v, z.x - z.n), L = Math.hypot(z.x - z.n, z.y - z.v);
      if (!top) { if (t < 0) M.spot(z.x, z.y, STING_R); if (t < DRAG_T) { M.lane(z.n, z.v, a, 0, L, DRAG_W, t < 0 ? 0.02 : clamp(t / DRAG_T, 0, 1)); if (t >= 0) M.spot(z.x, z.y, 31, clamp(t / DRAG_T, 0, 1)); } return; }
      if (t > DRAG_T && t < DRAG_T + 0.14) { const f = (t - DRAG_T) / 0.14; for (const d of [-16, 0, 16]) g.beam(z.n - s * d, z.v + c * d, lerp(z.n, z.x, 0.9) - s * d, lerp(z.v, z.y, 0.9) + c * d, 6 * (1 - f), 0xf0d8ff, 0.7); }
      return;
    }
    case SPIKES: {
      if (!top) { if (t < 0) M.round(z.x, z.y, z.n, z.v); return; }
      if (t < 0) { if (k > 0.55) for (let i = 0; i < 10; i++) { const a = i * 0.63 + z.a, r = lerp(z.n || 34, z.v, ((i * 0.37) % 1)); g.tri(z.x + Math.cos(a) * r - 3, z.y + Math.sin(a) * r, z.x + Math.cos(a) * r + 3, z.y + Math.sin(a) * r, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r - 7 * (k - 0.55) * 2, BONE); } return; }
      const f = t < 0.05 ? t / 0.05 : 1 - ease.inCubic(clamp((t - 0.18) / 0.32, 0, 1)), R0 = Math.max(z.n + 8, 38), rows = z.v - R0 > 60 ? 4 : z.v - R0 > 36 ? 3 : 2, S: [number, number, number, number, number][] = [];
      for (let j = 0; j < rows; j++) { const r = lerp(R0, z.v - 6, rows > 1 ? j / (rows - 1) : 1), n = Math.max(9, Math.round(r / 6.4)); for (let i = 0; i < n; i++) { const a = z.a + j * 0.5 + (i / n) * TAU; S.push([z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, a, (20 + ((i * 7 + j * 3) % 5) * 3.4) * f, 3.4 + ((i + j) % 3) * 0.8]); } }
      S.sort((a, b) => a[1] - b[1]); for (const p of S) spike(g, ...p);
      return;
    }
    case GULP: {
      if (!top) { if (t < 0) M.fan(z.x, z.y, z.a, 14, GULP_R, GULP_A, k, VIOLET); return; }
      if (t < 0) for (let i = 0; i < 9; i++) { const f = (clock * 1.5 + i / 9) % 1, a = z.a + ((i * 0.618) % 1 - 0.5) * 2, r0 = lerp(165, 34, f), r1 = r0 + 26 * (1 - f * 0.5), o = Math.sin(f * Math.PI) * Math.min(1, z.t / 0.3); g.beam(z.x + Math.cos(a) * r0, z.y + Math.sin(a) * r0, z.x + Math.cos(a + 0.05) * r1, z.y + Math.sin(a + 0.05) * r1, 2, i & 1 ? 0xe0c0ff : 0xc0ffe0, 0.8 * o); }
      else if (t < 0.14) { const f = t / 0.14; for (const d of [-1, 1]) g.arc(z.x, z.y, GULP_R - 6, 9 * (1 - f), Math.min(z.a, z.a + d * GULP_A * (1 - f)), Math.max(z.a, z.a + d * GULP_A * (1 - f)) + 0.02, 0xffffff, 0.9); }
    }
  }
}
