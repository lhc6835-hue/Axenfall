// Fire: hot puffs are added into a heat field, licked away by rising noise and only then coloured, so
// neighbouring flames melt together, burn white where they pile up and tear into red tongues at the edge.
import type { Gfx } from '../engine/gfx';
import { clamp, hash2 } from '../engine/math';

/** which fuel burns */
export const enum Fuel {
  Fire,
  Soul,
  Star,
  Holy,
  Acid,
  Blood,
  /** the demon lord's: black at the edge, violet, rose at the heart */
  Night,
}

const RAMPS: number[][] = [
  [0x4a0e0a, 0x8a1a0a, 0xc8300c, 0xf25a12, 0xff8a1e, 0xffb838, 0xffe078, 0xfff6cc, 0xffffff],
  [0x06281e, 0x0c4a34, 0x127a50, 0x22b074, 0x4ae89a, 0x8affc0, 0xc4ffde, 0xeafff4, 0xffffff],
  [0x1a1248, 0x3a22a0, 0x6a3ae0, 0xa058f4, 0xd87aea, 0xff9ac0, 0xffcf9a, 0xfff0d0, 0xffffff],
  [0x4a2c08, 0x8a5410, 0xc8841c, 0xf0b030, 0xffd050, 0xffe684, 0xfff4bc, 0xfffce6, 0xffffff],
  [0x123a10, 0x1e6a18, 0x34a022, 0x5cd034, 0x92f04c, 0xc4ff72, 0xe6ffa4, 0xf8ffd8, 0xffffff],
  [0x28040c, 0x560814, 0x8e0c20, 0xc4142e, 0xf02c44, 0xff5a68, 0xff98a0, 0xffd2d4, 0xffffff],
  [0x12061e, 0x2a0c48, 0x4a1680, 0x7826c0, 0xa83ef0, 0xd468ff, 0xf49aff, 0xffd2f4, 0xffffff],
];
const N = RAMPS[0].length;

// a tile of smooth two-octave noise
const TN = 128;
const TILE = new Float32Array(TN * TN);
{
  const lay = (cell: number, amp: number, seed: number) => {
    const n = TN / cell;
    for (let y = 0; y < TN; y++)
      for (let x = 0; x < TN; x++) {
        const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
        let u = fx - ix, v = fy - iy;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        const h = (a: number, b: number) => hash2((a % n) + seed, (b % n) + seed * 3);
        TILE[y * TN + x] += amp * ((h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v) + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v);
      }
  };
  lay(8, 0.62, 11);
  lay(4, 0.38, 47);
}
/** smooth noise 0..1 at a world pixel */
export const tileNoise = (x: number, y: number) => TILE[(Math.floor(y) & (TN - 1)) * TN + (Math.floor(x) & (TN - 1))];
/** the same noise without its steps: for anything that should run like a liquid */
export function flowNoise(x: number, y: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0, a = tileNoise(x0, y0), b = tileNoise(x0, y0 + 1);
  const t = a + (tileNoise(x0 + 1, y0) - a) * u;
  return t + (b + (tileNoise(x0 + 1, y0 + 1) - b) * u - t) * v;
}

/** paint one pixel of burning gas; v is how hot it is, 0..1 */
function burn(g: Gfx, x: number, y: number, v: number, ramp: number[], light = 1) {
  const i = Math.min(N - 1, Math.floor(v * N)), c = ramp[i];
  g.blend(x, y, c, i === 0 ? 0.5 : i === 1 ? 0.82 : 1);
  if (light > 0) g.lit(x, y, c, (0.03 + v * 0.13) * light);
}

export class HeatField {
  private buf: (Float32Array | null)[] = RAMPS.map(() => null);
  private box = RAMPS.map(() => [1e9, 1e9, -1, -1]);
  private w = 0;
  private h = 0;

  private fit(g: Gfx) {
    if (this.w === g.w && this.h === g.h) return;
    this.w = g.w;
    this.h = g.h;
    this.buf = RAMPS.map(() => null);
    for (const b of this.box) [b[0], b[1], b[2], b[3]] = [1e9, 1e9, -1, -1];
  }

  /** add a round puff of heat */
  splat(g: Gfx, x: number, y: number, r: number, temp: number, fuel: Fuel) {
    if (r < 0.5 || temp <= 0) return;
    this.fit(g);
    const cx = x + g.ox, cy = y + g.oy;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(g.w - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(g.h - 1, Math.ceil(cy + r));
    if (x1 < x0 || y1 < y0) return;
    const b = (this.buf[fuel] ??= new Float32Array(g.w * g.h)), q = this.box[fuel], ir = 1 / (r * r);
    if (x0 < q[0]) q[0] = x0;
    if (y0 < q[1]) q[1] = y0;
    if (x1 > q[2]) q[2] = x1;
    if (y1 > q[3]) q[3] = y1;
    for (let iy = y0; iy <= y1; iy++) {
      const dy = iy + 0.5 - cy;
      for (let ix = x0; ix <= x1; ix++) {
        const dx = ix + 0.5 - cx, f = 1 - (dx * dx + dy * dy) * ir;
        if (f > 0) b[iy * g.w + ix] += temp * f * f;
      }
    }
  }

  /** colour everything gathered since the last call, and start over */
  resolve(g: Gfx, t: number) {
    for (let k = 0; k < RAMPS.length; k++) {
      const q = this.box[k], b = this.buf[k];
      if (!b || q[2] < 0) continue;
      const ramp = RAMPS[k], up = t * 62;
      for (let iy = q[1]; iy <= q[3]; iy++)
        for (let ix = q[0]; ix <= q[2]; ix++) {
          const i = iy * g.w + ix, h = b[i];
          if (h === 0) continue;
          b[i] = 0;
          if (h < 0.1) continue;
          const x = ix - g.ox, y = iy - g.oy;
          // the noise is read at a slant and bent by itself, so no grid shows through
          const m = (tileNoise(x * 0.5 - y * 0.35 + 31, x * 0.35 + y * 0.5 + up * 0.5) - 0.5) * 16;
          const yy = y + up, n = tileNoise(x * 0.8 + yy * 0.52 + m, yy * 0.72 - x * 0.46 + m * 0.6);
          // piled-up heat saturates; cool gas is eaten into holes, hot gas hardly notices
          const v = (1 - Math.exp(-h * 0.72)) * (0.62 + 0.62 * n) - (1 - n) * 0.26;
          if (v > 0.02) burn(g, x, y, clamp(v, 0, 0.999), ramp);
        }
      q[0] = q[1] = 1e9;
      q[2] = q[3] = -1;
    }
  }
}

/** one standing flame, w wide and h tall, burning from its base at (x, y) */
export function flameTongue(g: Gfx, x: number, y: number, w: number, h: number, t: number, seed: number, fuel: Fuel, leanX = 0, light = 1) {
  if (h < 1.5 || w < 1) return;
  const ramp = RAMPS[fuel], s = seed * 37.7;
  h *= 0.82 + 0.36 * tileNoise(s, t * 34);
  for (let iy = 0; iy <= h; iy++) {
    const v = iy / h;
    const sway = (tileNoise(s + 40, t * 46 - iy * 1.3) - 0.5) * w * 1.5 * v + leanX * v * v;
    const half = w * 0.5 * Math.min(1, 0.72 + v * 1.5) * Math.pow(1 - v, 0.62) + 0.35;
    for (let ix = Math.floor(sway - half); ix <= sway + half; ix++) {
      const d = (ix + 0.5 - sway) / (half + 0.3), n = tileNoise(x + ix + s, iy * -0.9 + t * 74 + s);
      const q = (1 - d * d) * (1.05 - v * 0.72) * (0.55 + 0.75 * n) - 0.13;
      if (q > 0.02) burn(g, x + ix, y - iy, clamp(q, 0, 0.999), ramp, light);
    }
  }
}

/** the fuel that matches an effect's colour */
export function fuelOf(c: number): Fuel {
  const r = (c >> 16) & 255, gr = (c >> 8) & 255, b = c & 255;
  if (gr > r && gr > b) return b > 130 ? Fuel.Soul : Fuel.Acid;
  if (b > r * 0.9) return Fuel.Star;
  return gr < 70 && b > 35 ? Fuel.Blood : Fuel.Fire;
}
