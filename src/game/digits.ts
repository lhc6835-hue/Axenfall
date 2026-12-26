// Seven bars that make every number: the last machine's body, and the count it lays on the floor.
import type { Gfx } from '../engine/gfx';

/** middle of each bar in bar lengths, and whether it lies flat: top, right upper, right lower, bottom, left lower, left upper, middle */
export const SEG: [number, number, boolean][] = [[0, -1, true], [0.5, -0.5, false], [0.5, 0.5, false], [0, 1, true], [-0.5, 0.5, false], [-0.5, -0.5, false], [0, 0, true]];
const LIT = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
export const isLit = (n: number, i: number) => LIT[n]?.[i] === '1';

/** one bar: a flat stick with a point at either end */
export function bar(g: Gfx, x: number, y: number, a: number, half: number, th: number, c: number, k = 1, blend = false) {
  const u = Math.cos(a), v = Math.sin(a), P = (s: number, t: number) => [x + s * u - t * v, y + s * v + t * u], q = Math.max(0, half - th);
  g.poly([...P(half, 0), ...P(q, th), ...P(-q, th), ...P(-half, 0), ...P(-q, -th), ...P(q, -th)], c, k, blend);
}
/** a whole number, L the length of a bar */
export function digit(g: Gfx, x: number, y: number, n: number, L: number, th: number, c: number, k = 1, off = 0, offK = 0) {
  SEG.forEach(([u, v, flat], i) => {
    const on = isLit(n, i);
    if (on || offK) bar(g, x + u * L, y + v * L, flat ? 0 : Math.PI / 2, L / 2 - 1, th, on ? c : off, on ? k : offK, (on ? k : offK) < 1);
  });
}
