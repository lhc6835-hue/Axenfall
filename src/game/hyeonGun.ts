// 현성현성건: a black and yellow gun that wears a portrait and says everything twice.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, ease } from '../engine/math';
import type { GunPose } from './art';

export const HY = { ink: 0x0c0b10, black: 0x1f1e27, soft: 0x3b3a47, edge: 0x6a6878, gold: 0xffd21e, pale: 0xfff3a6, deep: 0xa87a08, white: 0xffffff };
/** hits a foe takes before the smile comes out */
export const CHARM = 6;
/** seconds the two of them stay after a PERFECT */
export const DUO_T = 4;

// ---------------- the photograph ----------------
/** the picture as it is, at a few sizes so that shrinking it stays smooth */
let sizes: CanvasImageSource[] | null = null;
let asked = false;
/** fetched the first time anything wants to show it: most players never carry this gun */
function load() {
  if (asked || typeof Image === 'undefined') return;
  asked = true;
  const im = new Image();
  im.onload = () => {
    const half = (src: CanvasImageSource, n: number) => {
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const x = c.getContext('2d')!;
      x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, n, n);
      return c;
    };
    const a = half(im, 160);
    sizes = [half(a, 80), a, im];
  };
  im.src = `${import.meta.env.BASE_URL}img/emblem.jpg`;
}

/** ask for the square photograph, `size` units wide, round (x, y); `lift` 0..1 is a flash of white over it */
export function photo(g: Gfx, x: number, y: number, size: number, ang = 0, fy = 1, lift = 0) {
  load();
  if (size > 1) g.photos.push({ x: x + g.ox, y: y + g.oy, size, ang, fy, lift });
}

/** draw what was asked for onto a sharp canvas, `k` of its pixels to a unit */
export function drawPhotos(c: CanvasRenderingContext2D, g: Gfx, k: number) {
  if (!g.photos.length) return;
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  for (const p of g.photos) {
    const s = p.size, h = s / 2, px = s * k;
    c.setTransform(k, 0, 0, k, p.x * k, p.y * k);
    c.rotate(p.ang);
    c.scale(1, p.fy);
    // black, then yellow, then the picture
    c.fillStyle = '#0c0b10';
    c.fillRect(-h - 1.8, -h - 1.8, s + 3.6, s + 3.6);
    c.fillStyle = '#ffd21e';
    c.fillRect(-h - 1, -h - 1, s + 2, s + 2);
    if (sizes) c.drawImage(sizes[px <= 80 ? 0 : px <= 160 ? 1 : 2], -h, -h, s, s);
    if (p.lift > 0) {
      c.fillStyle = `rgba(255,255,255,${p.lift})`;
      c.fillRect(-h, -h, s, s);
    }
  }
  c.restore();
}

// ---------------- the gun ----------------
/** a square photograph for a body, and two barrels: the upper one says it, the lower one says it again */
export function drawHyeonGun(x: Xf, p: GunPose) {
  x.q(-4.6, -1.4, 4.4, 7, HY.ink); // grip
  x.q(-3.8, -1, 2.8, 6, HY.soft);
  x.q(-3.8, 2, 2.8, 1.2, HY.gold);
  if (p.mag >= 0) {
    const m = p.mag;
    x.q(3.2, -1.4 + m, 4.8, 8.6, HY.ink); // yellow magazine with black bands
    x.q(3.9, -1.4 + m, 3.4, 7.8, HY.gold);
    x.q(3.9, -1.4 + m, 1, 7.8, HY.pale);
    x.q(3.9, 1.4 + m, 3.4, 1.1, HY.ink);
    x.q(3.9, 4 + m, 3.4, 1.1, HY.ink);
  }
  x.q(-15.6, -11.6, 7, 9.4, HY.ink); // stock
  x.q(-15, -11, 6, 8.2, HY.black);
  x.q(-15, -11, 1.6, 8.2, HY.gold);
  x.q(16, -11.4, 11.6, 4.4, HY.ink); // upper barrel, yellow
  x.q(16, -10.8, 11, 3.2, HY.gold);
  x.q(16, -10.8, 11, 1.1, HY.pale);
  x.q(16, -6.8, 11.6, 4.4, HY.ink); // lower barrel, black
  x.q(16, -6.2, 11, 3.2, HY.soft);
  x.q(16, -6.2, 11, 1.1, HY.edge);
  x.q(24, -10.8, 1.4, 3.2, HY.ink); // the bands are swapped at the mouths
  x.q(24, -6.2, 1.4, 3.2, HY.gold);
  x.q(8, -13, 9.6, 12.2, HY.ink); // the block between them, taped off
  x.q(8, -12.4, 9, 11, HY.black);
  x.q(8, -12.4, 9, 1.2, HY.gold);
  x.q(8, -2.6, 9, 1.2, HY.gold);
  for (const u of [9.4, 13]) for (let k = 0; k < 6; k++) x.q(u + (5 - k) * 0.6, -10.4 + k * 1.2, 1.7, 1.25, HY.gold);
  const [hx, hy] = x.pt(0.6 - p.handle * 1.5, -9.4);
  photo(x.g, hx, hy, 16, x.ang, x.fy);
}

// ---------------- the smile ----------------
/** a flat sunburst turning slowly behind the portrait */
export function burst(g: Gfx, x: number, y: number, r: number, t: number, k: number) {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + t * 0.9, w = (TAU / n) * 0.27;
    g.tri(x, y, x + Math.cos(a - w) * r, y + Math.sin(a - w) * r, x + Math.cos(a + w) * r, y + Math.sin(a + w) * r, i % 2 ? HY.gold : HY.ink, k);
  }
}
export const pop = (q: number) => ease.outBack(Math.min(1, Math.max(0, q)));
