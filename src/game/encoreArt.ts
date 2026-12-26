// The masters of the three machines as they come back in World Arcade's last stage. This time each brings its cabinet
// along: a square lit bezel round the body it had, a sign on top, a deck below. All of it in one piece, straight and flat.
import type { Gfx } from '../engine/gfx';
import { clamp, mix } from '../engine/math';
import { shown, type Body } from './boss';
import { AWAKE } from './kings';
import { laby } from './mazersArt';
import { jackpot } from './pinballArt';
import { tetra } from './arcadeArt';

const INK = 0x07060e, GOLD = 0xffd060;
/** EX, on the sign */
const EX = ['1110101', '1000101', '1100010', '1000101', '1110101'];

const crowned = (body: Body, hue: number, hot: number): Body => (g, e, p, look, hurt) => {
  const woke = e.phase > 0 && !e.scene(), wake = e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0, c = woke ? hot : hue;
  const R = Math.round(p.r + 12 + p.k * 2 + wake * 6), x = Math.round(p.x), y = Math.round(p.y), t = p.time, B = 6;
  const col = (q: number) => shown(q, look), dark = mix(c, 0x05040c, 0.6), pale = mix(c, 0xffffff, 0.6);
  g.glow(x, y, R * 2.1, c, 0.2 + p.k * 0.25 + wake * 0.4);
  // the screen it stands in
  g.rectBlend(x - R, y - R, R * 2, R * 2, mix(c, 0x05040c, 0.86), 0.72);
  for (let v = -R + 2; v < R; v += 4) g.rectBlend(x - R, y + v, R * 2, 1, c, 0.1);
  // the bezel, and lamps running round it
  const O = R + B, side = (X: number, Y: number, w: number, h: number) => { g.rect(X - 1, Y - 1, w + 2, h + 2, INK); g.rect(X, Y, w, h, col(dark)); };
  side(x - O, y - O, O * 2, B); side(x - O, y + R, O * 2, B); side(x - O, y - R, B, R * 2); side(x + R, y - R, B, R * 2);
  g.rect(x - O, y - O, O * 2, 1, col(pale)); g.rect(x - O, y - O, 1, O * 2, col(c)); g.rect(x + O - 1, y - O, 1, O * 2, col(c)); g.rect(x - O, y + O - 1, O * 2, 1, col(c));
  const n = Math.floor((R * 2) / 9), gap = (R * 2) / n, L = R + B / 2;
  for (let i = 0; i < n * 4; i++) {
    const f = -R + ((i % n) + 0.5) * gap, q = Math.floor(i / n), X = Math.round(x + [f, L, -f, -L][q]), Y = Math.round(y + [-L, f, L, -f][q]), on = (i + 400 - Math.floor(t * (woke ? 14 : 9))) % 4 === 0 || p.k > 0.7;
    g.rect(X - 1, Y - 1, 3, 3, col(on ? 0xffffff : i & 1 ? GOLD : c));
    if (on) g.glow(X, Y, 8, c, 0.4);
  }
  // corners: a block each, two once it is awake
  for (const u of [-1, 1]) for (const v of [-1, 1]) for (let i = woke ? 1 : 0; i >= 0; i--) {
    const s = 5 - i, X = x + u * (O - 2 + i * 7), Y = y + v * (O - 2 + i * 7);
    g.rect(X - s - 1, Y - s - 1, s * 2 + 2, s * 2 + 2, INK); g.rect(X - s, Y - s, s * 2, s * 2, col(i ? c : GOLD)); g.rect(X - s, Y - s, s * 2, 1, col(0xfff8d8)); g.rect(X - 1, Y - 1, 2, 2, col(0xffffff));
  }
  // the sign, stepping up to its middle
  const T = y - O - 1;
  for (const [w, h] of [[38, 5], [30, 10], [20, 18]]) { g.rect(x - w - 1, T - h - 1, w * 2 + 2, h + 2, INK); g.rect(x - w, T - h, w * 2, h, col(w === 20 ? c : dark)); g.rect(x - w, T - h, w * 2, 1, col(pale)); }
  g.rect(x - 17, T - 15, 34, 12, INK);
  EX.forEach((row, v) => { for (let u = 0; u < 7; u++) if (row[u] === '1') g.rect(x - 14 + u * 4, T - 14 + v * 2, 4, 2, col(p.k > 0.6 && Math.sin(t * 30) > 0 ? 0xffffff : woke ? 0xffe0a0 : 0xffffff)); });
  for (const s of [-1, 1]) for (const [u, h] of [[25, 6], [34, 2]]) { const on = Math.sin(t * 6 + u + s) > 0; g.rect(x + s * u - 1, T - h, 3, 2, col(on ? 0xffffff : GOLD)); }
  // the deck
  const D = y + O + 1;
  g.rect(x - 25, D - 1, 50, 9, INK); g.rect(x - 24, D, 48, 7, col(dark)); g.rect(x - 24, D, 48, 1, col(pale));
  g.rect(x - 14, D + 2, 3, 3, col(0xff5a6a)); g.rect(x - 3, D + 2, 6, 3, INK); g.rect(x - 2, D + 3, 4, 1, col(GOLD)); g.rect(x + 11, D + 2, 3, 3, col(0x6affa8));
  body(g, e, p, look, hurt);
};

export const ENCORE: Partial<Record<string, Body>> = {
  get tetra() { return (cache.tetra ??= crowned(tetra, 0xb08aff, 0xff7a5a)); },
  get laby() { return (cache.laby ??= crowned(laby, 0x5af0c0, 0xff6ab0)); },
  get jackpot() { return (cache.jackpot ??= crowned(jackpot, 0xffa83a, 0xff5a4a)); },
};
const cache: Partial<Record<string, Body>> = {};
