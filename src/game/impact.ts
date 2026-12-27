// What a skill does to whatever it strikes: the blow is drawn on the victim, not on the skill. Each class strikes
// in its own way, and a blow that has just landed on the same foe (a grinding skill) is drawn smaller.
import type { Gfx } from '../engine/gfx';
import type { Cue } from '../engine/sounds';
import { TAU, clamp, ease, mix, rand } from '../engine/math';
import { rays } from './advArt';
import type { Enemy } from './enemies';
import { Fuel } from './fire';
import type { FX } from './fx';

export type Blow = 'cut' | 'blunt' | 'burn' | 'pierce' | 'arc';
const { cos, sin, PI } = Math;

/** job id → how it strikes, for the base class and for its two ways */
const BLOWS: Record<string, [Blow, Blow, Blow]> = {
  j_merc: ['burn', 'burn', 'blunt'],
  j_hunter: ['pierce', 'pierce', 'pierce'],
  j_ninja: ['cut', 'cut', 'cut'],
  j_berserker: ['blunt', 'burn', 'blunt'],
  j_alchemist: ['burn', 'burn', 'blunt'],
  j_paladin: ['blunt', 'cut', 'blunt'],
  j_storm: ['arc', 'arc', 'arc'],
  j_necro: ['arc', 'blunt', 'cut'],
  j_dragoon: ['burn', 'burn', 'pierce'],
  j_chrono: ['arc', 'cut', 'blunt'],
  j_blood: ['pierce', 'pierce', 'cut'],
  j_star: ['blunt', 'arc', 'blunt'],
  j_arcade: ['blunt', 'blunt', 'arc'],
  j_heaven: ['pierce', 'pierce', 'blunt'],
  j_legacy: ['cut', 'cut', 'burn'],
  j_xmas: ['blunt', 'blunt', 'blunt'],
};
export const blowOf = (id: string, adv = 0): Blow => BLOWS[id]?.[adv] ?? 'blunt';
export const BLOW_CUE: Record<Blow, Cue> = { cut: 'sk_cut', blunt: 'sk_blunt', burn: 'sk_burn', pierce: 'sk_pierce', arc: 'sk_arc' };

export interface Hit { x: number; y: number; a: number; r: number; k: number; how: Blow; c: number; seed: number }

/** the pieces that fly: k is the weight of the blow, 0.4 (a graze) … 1.6 (the heaviest) */
export function burst(fx: FX, e: Enemy, h: Hit, full: boolean) {
  const { x, y, a, k, c, how } = h, body = e.spec.color, n = Math.round((3 + 5 * k) * (full ? 1 : 0.4));
  fx.sparks(x, y, a, how === 'pierce' ? 0.25 : 0.75, n, 190 + 130 * k, c, 0xffffff, 0.2 + 0.12 * k);
  if (k < 0.6) return;
  // chips of the thing itself are knocked out of its far side
  fx.shards(x, y, Math.round((2 + 3 * k) * (full ? 1 : 0.6)), body, mix(body, 0x000000, 0.55), 0.8 + 0.6 * k, a, 0.8);
  if (!full) return;
  fx.light(x, y, 18 + 16 * k, c, 0.28 * Math.min(1, k), 0.14);
  if (how === 'burn') for (let i = 0; i < 2 + 3 * k; i++) fx.flame(x, y, cos(a) * rand(30, 130) + rand(-30, 30), sin(a) * rand(30, 130) - rand(10, 60), rand(0.2, 0.42), rand(2.4, 4.4), ((c >> 8) & 255) > (c >> 16) ? Fuel.Acid : Fuel.Fire, { heat: 1.1, drag: 3 });
  if (how === 'blunt') fx.dust(e.x, e.y + e.r * 0.7, Math.round(2 + 3 * k));
}

/** the mark of the blow itself: q runs 0 → 1 */
export function drawBlow(g: Gfx, h: Hit, q: number) {
  const { x, y, a, c, how, seed } = h, L = (11 + 13 * h.k) * (0.75 + h.r * 0.03), k = 1 - q * q, open = ease.outCubic(clamp(q * 3.4, 0, 1));
  const blade = (b: number, len: number, w: number, off = 0) => {
    // a lozenge of light, white inside; it thins as it goes
    const ca = cos(b), sa = sin(b), l = len * (0.5 + 0.5 * open), t = w * (1 - q), mx = x + ca * off, my = y + sa * off;
    for (const [s, col] of [[1, c], [0.45, 0xffffff]] as const) if (t * s > 0.3) g.poly([mx - ca * l, my - sa * l, mx - sa * t * s, my + ca * t * s, mx + ca * l, my + sa * l, mx + sa * t * s, my - ca * t * s], col, k, true);
    g.glowLine(mx - ca * l * 0.7, my - sa * l * 0.7, mx + ca * l * 0.7, my + sa * l * 0.7, 6, c, 0.2 * k);
  };
  if (how === 'cut') {
    blade(a + PI / 2 + (seed % 1 - 0.5) * 1.3, L * 1.35, 3.2);
    if (h.k > 0.95) blade(a + (seed % 1 - 0.5) * 0.9, L * 0.95, 2.2);
  } else if (how === 'pierce') {
    blade(a, L * 1.5, 3.4, L * 0.55);
    if (q < 0.55) rays(g, x, y, L * 0.75, 4, seed, c, 1 - q / 0.55, 0.2);
  } else if (how === 'arc') {
    // forks jump off the wound, redrawn as they flicker
    if (q < 0.5) rays(g, x, y, L * 0.8, 4, seed, c, 1 - q * 2, 0.2);
    const f = Math.floor(q * 5);
    for (let i = 0; i < 3; i++) {
      let b = seed + (i / 3) * TAU, px = x, py = y;
      for (let s = 0; s < 4; s++) {
        b += sin(seed * 7 + i * 5 + s * 3 + f * 11) * 0.9;
        const nx = px + cos(b) * L * 0.36, ny = py + sin(b) * L * 0.36;
        g.beam(px, py, nx, ny, 2 - s * 0.35, s < 2 ? 0xffffff : c, k);
        g.glowLine(px, py, nx, ny, 5, c, 0.3 * k);
        px = nx;
        py = ny;
      }
    }
  } else {
    if (q < 0.7) rays(g, x, y, L * (0.7 + 0.45 * open), how === 'blunt' ? 7 : 6, seed, c, 1 - q / 0.7, how === 'blunt' ? 0.2 : 0.15);
    // a blunt blow also shoves the air out of the far side
    if (how === 'blunt' && h.k > 0.9) {
      const r = L * (0.5 + 0.7 * open), w = 5 * (1 - q);
      if (w > 0.5) g.arc(x, y, r, w, a - 0.9, a + 0.9, q < 0.35 ? 0xffffff : c, k);
    }
  }
}
