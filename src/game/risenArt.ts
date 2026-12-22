// The lesser foes as they return in the last world: the same shapes, set in gold, with pieces of their own round them.
// Flat like everything else: what stands out from a body lies in its plane and turns with it.
import type { Gfx } from '../engine/gfx';
import { TAU, mix } from '../engine/math';
import { rhomb } from './boss';
import type { Enemy, EType } from './enemies';

const DARK = 0x0c0a14, GOLD = 0xf0b848, PALE = 0xfff0c0;

const poly = (x: number, y: number, r: number, n: number, rot: number, sy = 1) => {
  const pts: number[] = [];
  for (let i = 0; i < n; i++) pts.push(x + Math.cos(rot + (i * TAU) / n) * r, y + Math.sin(rot + (i * TAU) / n) * r * sy);
  return pts;
};

/** which way a body points right now */
const aim = (e: Enemy) => (e.state === 'windup' || e.state === 'strike' ? e.atk : e.face);

/** the outline of a body, r wide, as the plain foe draws it */
function shape(g: Gfx, e: Enemy, x: number, y: number, r: number, c: number) {
  const a = aim(e);
  switch (e.type) {
    case 'grunt': case 'sniper': case 'prism': return g.poly(poly(x, y, r * 1.12, 3, a), c);
    case 'runner': case 'shard': return g.poly(rhomb(x, y, r * 1.2, r, r * 1.2, Math.PI / 2), c);
    case 'dasher': {
      const cs = Math.cos(a), sn = Math.sin(a), P = (u: number, v: number) => [x + u * cs - v * sn, y + u * sn + v * cs];
      return g.poly([...P(r * 1.45, 0), ...P(-r, r * 1.05), ...P(-r * 0.4, 0), ...P(-r, -r * 1.05)], c);
    }
    case 'brute': return g.poly(poly(x, y, r, 6, e.spin * 0.1), c);
    case 'shield': return g.poly(poly(x, y, r, 6, a), c);
    case 'orbiter': return g.poly(poly(x, y, r, 6, e.spin * 0.3), c);
    case 'sawyer': return g.poly(poly(x, y, r, 5, -Math.PI / 2), c);
    case 'frost': return g.poly(poly(x, y, r, 8, e.spin * 0.05), c);
    case 'lancer': return g.quad(x, y, a, -r, -r, r * 2, r * 2, c);
    case 'mortar': return g.quad(x, y, 0, -r, -r * 0.8, r * 2, r * 1.6, c);
    case 'blinker': return g.poly(rhomb(x, y, r * 1.6, r * 0.8, r * 1.15, a), c);
    case 'splitter':
      g.disc(x - 2, y, r * 0.88, c);
      return g.disc(x + 2, y, r * 0.88, c);
    case 'caster': return; // its points are its frame
    default: return g.disc(x, y, r, c);
  }
}

/** pieces that stand out from the body: bearings, how far out, front and half width; 0 aim, 1 slow turn, 2 upright */
type Fin = [ref: 0 | 1 | 2, at: number[], R: number, f: number, h: number, gold?: boolean];
const ring = (n: number, off = 0) => Array.from({ length: n }, (_, i) => off + (i * TAU) / n);
const FINS: Partial<Record<EType, Fin[]>> = {
  grunt: [[0, [2.35, -2.35], 0.75, 5, 1.7], [0, [Math.PI], 0.5, 5, 1.4, true]],
  runner: [[0, [2.7, -2.7], 0.8, 6, 1.3, true]],
  archer: [[0, [2.5, Math.PI, -2.5], 0.95, 5, 1.3, true]],
  dasher: [[0, [2.0, -2.0], 0.8, 6, 1.7], [0, [2.6, -2.6], 0.9, 6, 1.2, true]],
  brute: [[1, ring(6), 1, 5, 2.4, true]],
  caster: [[1, ring(5, TAU / 10), 0.75, 5, 1.6, true]],
  lancer: [[0, [0.55, -0.55], 1.1, 6, 1.3, true], [0, [2.6, -2.6], 1.1, 4, 1.5]],
  shield: [[0, [2.1, Math.PI, -2.1], 1, 5, 2, true]],
  sniper: [[0, [1.9, -1.9], 0.7, 6, 1.3, true], [0, [2.7, -2.7], 0.8, 5, 1.2]],
  mortar: [[2, [0.6, Math.PI - 0.6], 1, 4, 2, true]],
  sawyer: [[2, ring(5, -Math.PI / 2 + TAU / 10), 0.85, 5, 1.8, true]],
  splitter: [[2, [-Math.PI / 2 - 0.55, -Math.PI / 2, -Math.PI / 2 + 0.55], 0.85, 4.5, 1.4, true]],
  blinker: [[0, [1.45, -1.45], 1.1, 5, 1.3, true], [0, [2.3, -2.3], 1.1, 5, 1.2]],
  orbiter: [[1, ring(3, 0.5), 1, 4, 1.7, true]],
  prism: [[0, [TAU / 6, Math.PI, -TAU / 6], 0.65, 5, 1.8, true]],
  frost: [[1, ring(8, TAU / 16), 0.95, 5, 1.7], [1, ring(8), 1, 3.4, 1.5, true]],
};

/** under the body: the gold it is set in, and what stands out of it */
export function risenBack(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number) {
  const flash = e.flash > 0, stun = e.state === 'stun', col = (c: number) => (flash ? 0xffffff : stun ? mix(c, 0x6a6a7a, 0.6) : c);
  const c = e.spec.color, a = aim(e);
  g.glow(x, y, r * 2.4, mix(c, GOLD, 0.5), 0.16 + k * 0.3 + (e.elite ? 0.1 : 0));
  if (e.elite) {
    // the chosen ones carry a halo: a square of light, turning
    const R = r + 9 + Math.sin(time * 3) * 0.8, rot = time * 0.7;
    const p = poly(x, y, R, 4, rot);
    for (let i = 0; i < 4; i++) g.line(p[i * 2], p[i * 2 + 1], p[(i * 2 + 2) % 8], p[(i * 2 + 3) % 8], GOLD, 0.9);
    for (let i = 0; i < 4; i++) g.rect(p[i * 2] - 1, p[i * 2 + 1] - 1, 3, 3, col(PALE));
  }
  const S = r / e.spec.r;
  for (const pass of [0, 1])
    for (const [ref, at, R, f, h, gold] of FINS[e.type] ?? []) {
      const base = ref === 0 ? a : ref === 1 ? (e.type === 'caster' ? e.spin : e.type === 'orbiter' ? e.spin * 0.3 : e.spin * (e.type === 'brute' ? 0.1 : 0.05)) : 0;
      for (const q of at) {
        const b = base + q, len = f * S + k * 1.6, cx = x + Math.cos(b) * r * R, cy = y + Math.sin(b) * r * R;
        if (pass === 0) g.poly(rhomb(cx, cy, len + 1.6, h * S + 1.2, 3, b), DARK);
        else g.poly(rhomb(cx, cy, len, h * S, 2, b), col(gold ? GOLD : mix(c, 0x000000, 0.25)));
      }
    }
  shape(g, e, x, y, r + 3.6, DARK);
  shape(g, e, x, y, r + 2.6, col(e.elite ? PALE : GOLD));
}
