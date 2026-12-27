// 현성현성건: a gun cut out of a photograph, edged in black and yellow, that says everything twice.
import type { Gfx, Xf } from '../engine/gfx';
import { TAU, ease } from '../engine/math';
import type { GunPose } from './art';

export const HY = { ink: 0x0c0b10, black: 0x1f1e27, soft: 0x3b3a47, gold: 0xffd21e, pale: 0xfff3a6, white: 0xffffff };
/** hits a foe takes before the smile comes out */
export const CHARM = 8;
/** seconds the two of them stay after a PERFECT */
export const DUO_T = 4;

// ---------------- the cut-outs ----------------
type Sheet = 'gun' | 'mag' | 'face';
/** each picture at full, half and quarter size, so that shrinking it stays smooth */
const sheets: Partial<Record<Sheet, HTMLCanvasElement[]>> = {};
let asked = false;
/** fetched the first time anything wants to show one: most players never carry this gun */
function load() {
  if (asked || typeof Image === 'undefined') return;
  asked = true;
  for (const id of ['gun', 'mag', 'face'] as const) {
    const im = new Image();
    im.onload = () => {
      let src: CanvasImageSource = im;
      sheets[id] = [1, 2, 4].map((q) => {
        const c = document.createElement('canvas');
        c.width = Math.round(im.width / q);
        c.height = Math.round(im.height / q);
        const x = c.getContext('2d')!;
        x.imageSmoothingQuality = 'high';
        x.drawImage(src, 0, 0, c.width, c.height);
        src = c;
        return c;
      });
    };
    im.src = `${import.meta.env.BASE_URL}img/emblem-${id}.png`;
  }
}

/** the face, `h` units tall, round (x, y); `lift` 0..1 is a flash of light on it */
export function face(g: Gfx, x: number, y: number, h: number, ang = 0, lift = 0) {
  load();
  const w = (h * 153) / 192;
  if (h > 1) g.photos.push({ id: 'face', x: x + g.ox, y: y + g.oy, ang, fy: 1, u: -w / 2, v: -h / 2, w, h, lift });
}
/** the hand has to go over the cut-out it holds */
export function gripHand(x: Xf, u: number, v: number, c: number) {
  x.g.photos.push({ id: 'hand', x: x.x + x.g.ox, y: x.y + x.g.oy, ang: x.ang, fy: x.fy, u: u - 2.5, v: v - 2.5, w: 5, h: 5, lift: 0, c });
}

/** draw what was asked for onto a sharp canvas, `k` of its pixels to a unit */
export function drawPhotos(c: CanvasRenderingContext2D, g: Gfx, k: number) {
  if (!g.photos.length) return;
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  for (const p of g.photos) {
    c.setTransform(k, 0, 0, k, p.x * k, p.y * k);
    c.rotate(p.ang);
    c.scale(1, p.fy);
    if (p.id === 'hand') {
      c.fillStyle = '#0c0a14';
      c.fillRect(p.u, p.v, p.w, p.h);
      c.fillStyle = `#${p.c!.toString(16).padStart(6, '0')}`;
      c.fillRect(p.u + 0.6, p.v + 0.6, p.w - 1.2, p.h - 1.2);
      continue;
    }
    const m = sheets[p.id];
    if (!m) continue;
    const pic = p.h * k <= m[2].height ? m[2] : p.h * k <= m[1].height ? m[1] : m[0];
    if (p.lift > 0) c.filter = `brightness(${1 + p.lift})`;
    c.drawImage(pic, p.u, p.v, p.w, p.h);
    if (p.lift > 0) c.filter = 'none';
  }
  c.restore();
}

// ---------------- the gun ----------------
/** the sheet is drawn at 50 x 31 units; held, it is a little smaller, so that the cube behind it still shows */
const Z = 0.8;
/** all of it is cut out of one photograph; until that has arrived, a plain black and yellow one stands in */
/** while set, the drawn stand-in is used: a photograph is never cut in two */
export const drawn = { on: false };
export function drawHyeonGun(x: Xf, p: GunPose) {
  load();
  const at = { x: x.x + x.g.ox, y: x.y + x.g.oy, ang: x.ang, fy: x.fy, u: -19 * Z + 5.5, w: 50 * Z, h: 31 * Z, lift: 0 };
  if (drawn.on || !sheets.gun || !sheets.mag) {
    x.q(0, -4, 4, 7, HY.ink);
    x.q(-1.4, -17.6, 15, 14.8, HY.ink);
    x.q(-0.6, -16.8, 13.4, 13.2, HY.black);
    x.q(-0.6, -16.8, 13.4, 1.4, HY.gold);
    x.q(13, -12.2, 14.6, 3.6, HY.gold);
    x.q(13, -8, 14.6, 3.6, HY.soft);
    return;
  }
  if (p.mag >= 0) x.g.photos.push({ id: 'mag', v: -21 * Z - 2.4 + p.mag, ...at });
  x.g.photos.push({ id: 'gun', v: -21 * Z - 2.4, ...at });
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
