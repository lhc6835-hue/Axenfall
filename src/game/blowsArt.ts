// How a blow is announced on the ground, the same for every boss that fights with its body: red can be met with the blade,
// violet can only be dashed through. Each mark fills up until the moment it lands.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, lerp } from '../engine/math';
import type { P2 } from './blows';
import type { Zone } from './zones';

export const RED = 0xff3040, VIOLET = 0xb060ff;
export function marks(g: Gfx, z: Zone, clock: number) {
  const blink = Math.sin(clock * 34) > 0, k = clamp(z.t / z.w, 0, 1), rim = (c: number) => (c === VIOLET ? 0xe0a0ff : 0xff5464);
  const M = {
    k, blink, t: z.t - z.w, c: Math.cos(z.a), s: Math.sin(z.a),
    hot: (q: number, c = RED) => (q > 0.7 && blink ? 0xffffff : rim(c)),
    spot(x: number, y: number, r: number, q = k, c = RED) { g.ellipse(x, y, r, r * 0.9, 0x000000, 0.2, true); g.ellipse(x, y, r * q, r * 0.9 * q, c, 0.22 + q * 0.2, true); g.ring(x, y, r, 1.8, M.hot(q, c), 0.95, 0.9); },
    lane(x: number, y: number, a: number, u0: number, u1: number, w: number, q = k, c = RED) {
      const C = Math.cos(a), S = Math.sin(a), at = (u: number, v: number): P2 => [x + C * u - S * v, y + S * u + C * v], e = lerp(u0, u1, q);
      g.poly([...at(u0, -w), ...at(u1, -w), ...at(u1, w), ...at(u0, w)], 0x000000, 0.2, true); g.poly([...at(u0, -w), ...at(e, -w), ...at(e, w), ...at(u0, w)], c, 0.22 + q * 0.18, true);
      for (const v of [-w, w]) g.line(...at(u0, v), ...at(u1, v), M.hot(q, c), 0.95);
      g.line(...at(u1, -w), ...at(u1, w), M.hot(q, c), 0.95);
    },
    fan(x: number, y: number, a: number, r0: number, r1: number, half: number, q = k, c = RED) {
      const e = lerp(r0, r1, q);
      g.arc(x, y, (r0 + r1) / 2, r1 - r0, a - half, a + half, 0x000000, 0.2); if (e > r0 + 1) g.arc(x, y, (r0 + e) / 2, e - r0, a - half, a + half, c, 0.2 + q * 0.18);
      g.arc(x, y, r1, 1.8, a - half, a + half, M.hot(q, c), 0.95); for (const d of [-half, half]) g.line(x + Math.cos(a + d) * r0, y + Math.sin(a + d) * r0, x + Math.cos(a + d) * r1, y + Math.sin(a + d) * r1, M.hot(q, c), 0.9);
    },
    round(x: number, y: number, r0: number, r1: number, q = k, c = RED) {
      const e = lerp(r0, r1, q);
      g.arc(x, y, (r0 + r1) / 2, r1 - r0, 0, TAU, 0x000000, 0.18); if (e > r0 + 1) g.arc(x, y, (r0 + e) / 2, e - r0, 0, TAU, c, 0.2 + q * 0.16); g.ring(x, y, r1, 1.8, M.hot(q, c), 0.95);
    },
  };
  return M;
}
/** what a blade leaves in the air: broad at the edge that leads, gone where it began */
export function sweep(g: Gfx, x: number, y: number, r0: number, r1: number, from: number, to: number, c: number, k = 1) {
  const n = Math.max(3, Math.ceil(Math.abs(to - from) / 0.06));
  for (let i = 0; i < n; i++) {
    const f = (i + 1) / n, a = lerp(from, to, i / n), b = lerp(from, to, f), w = (r1 - r0) * f, lo = Math.min(a, b), hi = Math.max(a, b);
    g.arc(x, y, r1 - w / 2, w, lo, hi, c, 0.5 * f * k); g.arc(x, y, r1 - w * 0.2, w * 0.4, lo, hi, 0xffffff, 0.8 * f * k);
  }
}
