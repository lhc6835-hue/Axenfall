// What the foes of worlds 1-4 put on for Christmas. Nobody changes shape, outline or main colour, so everyone can
// still be told apart at a glance: a pattern is printed inside the body, on the pixels that carry its colours.
// Mostly white and gold, which the floors under them do not have.
import type { Gfx } from '../engine/gfx';
import { TAU, mix } from '../engine/math';
import type { EType } from './enemies';

/** is everyone dressed up right now; the run says so before it draws */
export let XMAS = false;
export const setXmas = (on: boolean) => void (XMAS = on);

export const SNOW = 0xfff4f0, HOLLY = 0x35b86a, BERRY = 0xf0384e, STAR = 0xffd04a, BULBS = [BERRY, STAR, HOLLY, 0x5ab4ff];
const mod = (v: number, m: number) => ((v % m) + m) % m;
/** red and white along a candy cane */
export const candy = (t: number, w = 6) => (mod(t, w) < w / 2 ? BERRY : SNOW);

/** print over the pixels round (x, y) that have one of the colours `on`; (u, v) turns with `a`; -1 leaves a pixel */
function over(g: Gfx, x: number, y: number, R: number, a: number, on: number[], f: (u: number, v: number) => number) {
  const { w, h, col } = g, cs = Math.cos(a), sn = Math.sin(a), cx = x + g.ox, cy = y + g.oy;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(w - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(h - 1, Math.ceil(cy + R));
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const i = iy * w + ix, p = col[i];
      if (p !== on[0] && p !== on[1]) continue;
      const dx = ix + 0.5 - cx, dy = iy + 0.5 - cy, c = f(dx * cs + dy * sn, -dx * sn + dy * cs);
      if (c >= 0) col[i] = c;
    }
}
/** is this spot on one of the arms of a six-armed crystal */
const flake = (u: number, v: number, R: number) => {
  const q = Math.hypot(u, v), s = TAU / 6, a = mod(Math.atan2(v, u) + s / 2, s) - s / 2;
  return q < R && Math.abs(q * Math.sin(a)) < 0.75;
};

export interface Wear {
  /** the colours the body was just painted in */
  body: number;
  lite: number;
  dark: number;
  /** where it points, how far it has turned */
  a: number;
  spin: number;
  /** a printed colour as it looks at this moment */
  tone: (c: number) => number;
}
const W = 0xfff4f0;
export function dress(g: Gfx, type: EType, x: number, y: number, r: number, { body, lite, dark, a, spin, tone }: Wear) {
  const both = [body, lite], fill = [body], T = tone, R = r * 1.7 + 1;
  switch (type) {
    // a red cap: white fur along the back, a white ball on the tip
    case 'grunt': return over(g, x, y, R, a, both, (u) => (u < 1.9 - r * 0.5 || u > r * 0.52 ? T(W) : -1));
    // baubles: a white belt, a gold cap
    case 'runner': return over(g, x, y, R, 0, both, (_, v) => (v < -r * 0.72 ? T(STAR) : Math.abs(v) < 1.1 ? T(W) : -1));
    case 'archer':
      over(g, x, y, R, 0, fill, (u, v) => (Math.abs(v - Math.sin(u * 1.6) * 0.6) < 1.1 ? T(W) : -1));
      return g.rect(x - 1, y - r - 2, 2, 2, T(STAR));
    // white chevrons that point where it will go
    case 'dasher': return over(g, x, y, R, a, both, (u, v) => (mod(u + Math.abs(v) * 0.9, 4) < 1.7 ? T(W) : -1));
    // gingerbread: a rim of icing, a sweet in each corner
    case 'brute': return over(g, x, y, R, spin * 0.1, both, (u, v) => {
      const s = TAU / 6, n = Math.round(Math.atan2(v, u) / s), q = Math.hypot(u - Math.cos(n * s) * r * 0.66, v - Math.sin(n * s) * r * 0.66);
      if (q < 1.5) return T(BULBS[mod(n, 3)]);
      const k = Math.round((Math.atan2(v, u) - s / 2) / s) * s + s / 2, d = r * 0.866 - u * Math.cos(k) - v * Math.sin(k);
      return d < 2 ? T(W) : -1;
    });
    // the star off the top of the tree
    case 'caster': return over(g, x, y, R, 0, fill, (u, v) => (Math.hypot(u, v) > r * 0.58 ? T(W) : -1));
    // presents: ribbon both ways, a knot
    case 'lancer': return over(g, x, y, R, a, [body, lite], (u, v) => (Math.abs(u) < 0.9 || Math.abs(v) < 0.9 ? T(W) : -1)), over(g, x, y, 3, a, [dark], () => T(BERRY));
    case 'shield': return over(g, x, y, R, a, [body, dark], (u, v) => (flake(u, v, r * 0.8) ? T(W) : -1));
    case 'orbiter': return over(g, x, y, R, spin * 0.3, [body, dark], (u, v) => (flake(u, v, r * 0.85) ? T(W) : -1));
    // a fir under snow, with a gold tip
    case 'sniper': return over(g, x, y, R, a, both, (u) => (u > r * 0.55 ? T(STAR) : mod(u + r, 3) < 1.2 ? T(W) : -1));
    // a chimney with snow on it
    case 'mortar': return over(g, x, y, R, 0, both, (u, v) => {
      if (v < -r * 0.7 + 2 + Math.sin(u * 1.4) * 0.7) return T(W);
      const row = Math.floor(v / 2.4);
      return mod(v, 2.4) < 0.9 || mod(u + (row & 1) * 2, 4.4) < 0.9 ? T(0xffc0a0) : T(0xc8403a);
    });
    // a twisted sweet
    case 'splitter': return over(g, x, y, R, 0, fill, (u, v) => (mod(u + v, 4.2) < 1.6 ? T(W) : -1));
    // a gingerbread house: snow on the roof, a lit window
    case 'sawyer': return over(g, x, y, R, 0, both, (u, v) => (v < Math.abs(u) * 0.73 - r + 2.6 ? T(W) : -1));
    case 'shard': return over(g, x, y, R, 0, both, (_, v) => (v > 0 ? T(W) : -1));
    // an icicle, striped
    case 'blinker': return over(g, x, y, R, a, fill, (u, v) => (u < -r * 0.6 ? T(STAR) : mod(u + v * 0.8, 4) < 1.6 ? T(W) : -1));
    // a tree with three lamps
    case 'prism': return over(g, x, y, R, a, fill, (u, v) => {
      for (let i = 0; i < 3; i++) if (Math.hypot(u - Math.cos((i * TAU) / 3) * r * 0.62, v - Math.sin((i * TAU) / 3) * r * 0.62) < 1.5) return T(BULBS[i]);
      return u < 1.3 - r * 0.5 ? T(W) : -1;
    });
    // a wreath of candy
    case 'frost': return over(g, x, y, R, spin * 0.05, fill, (u, v) => (mod(Math.atan2(v, u) * 8 / TAU + Math.hypot(u, v) * 0.12, 1) < 0.5 ? T(BERRY) : T(W)));
    // the practice target wears a wreath
    case 'dummy': return over(g, x, y, R, 0, fill, (u, v) => (Math.hypot(u, v) > r * 0.62 ? T(mod(Math.atan2(v, u) * 6 / TAU, 1) < 0.24 ? BERRY : HOLLY) : -1));
  }
}
/** a striped stick */
export function stick(g: Gfx, x0: number, y0: number, x1: number, y1: number, w: number, tone: (c: number) => number) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.4)), at = (t: number) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
  for (let i = 0; i < n; i++) g.beam(...at(i / n), ...at((i + 1) / n), w, tone(i & 1 ? SNOW : BERRY));
}
/** a striped bow, or a striped shield */
export function hoop(g: Gfx, x: number, y: number, r: number, w: number, a0: number, a1: number, tone: (c: number) => number) {
  const n = Math.max(3, Math.round(((a1 - a0) * r) / 2.6)) | 1;
  for (let i = 0; i < n; i++) g.arc(x, y, r, w, a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n, tone(i & 1 ? BERRY : SNOW));
}
/** the face of a saw as a peppermint */
export function mint(g: Gfx, x: number, y: number, r: number, rot: number, c: number) {
  over(g, x, y, r + 0.5, rot, [c], (u, v) => (mod((Math.atan2(v, u) * 4) / TAU + Math.hypot(u, v) * 0.06, 1) < 0.5 ? BERRY : SNOW));
}
/** two colours unmixed: what a light does as its turn comes */
export const bulb = (i: number, on: number) => mix(mix(BULBS[mod(i, 4)], 0x000000, 0.35), mix(BULBS[mod(i, 4)], 0xffffff, 0.45), on);
