// The reactor hall, seen from the gallery: great round lids lie in a pool that glows blue from below. Each lid is made of
// hundreds of square caps, one over every channel, coloured like the map in the control room, the same to all four sides.
// Straight gangways lead from lid to lid. Where a cap has been lifted out, light stands in the hole; and out of some of
// the holes something has grown that has a pulse.
import { S, noise, pack, rnd, step, toChunk, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const md = (a: number, n: number) => ((a % n) + n) % n;
const tone = (P: RGB[], k: number): RGB => { const q = Math.max(0, Math.min(P.length - 1.02, k)), n = Math.floor(q); return mix3(P[n], P[n + 1], Math.round((q - n) * 3) / 3); };
const INK: RGB = [18, 16, 36];
const STEEL: RGB[] = [[44, 48, 74], [78, 86, 116], [116, 126, 154], [168, 180, 200]];
const DECK: RGB[] = [[38, 40, 66], [58, 62, 92], [74, 80, 110], [98, 106, 136]];
const WARN: RGB[] = [[96, 58, 44], [170, 112, 50], [214, 160, 66], [244, 204, 116]];
const FLESH: RGB[] = [[76, 20, 52], [142, 40, 72], [208, 74, 90], [252, 146, 130]];
/** the caps: grey, slate, green, ochre, red, teal */
const CAPS: RGB[][] = [
  [[52, 54, 78], [82, 86, 112], [102, 106, 132], [134, 140, 162]], [[42, 46, 74], [62, 70, 102], [78, 88, 122], [106, 118, 150]], [[30, 58, 66], [42, 92, 88], [56, 116, 102], [92, 154, 130]],
  [[82, 58, 58], [130, 98, 66], [156, 122, 74], [192, 162, 104]], [[78, 32, 58], [122, 50, 74], [150, 66, 82], [190, 104, 108]], [[30, 60, 84], [42, 94, 122], [54, 118, 146], [94, 158, 178]],
];
const POOL: RGB[] = [[8, 18, 54], [12, 38, 92], [22, 78, 142], [70, 158, 206], [176, 236, 246]];

/** the lids lie like the cells of a comb, each as far from its six neighbours */
export const LID_X = 452, LID_Y = 392, LID_R = 178;
const CAP = 15, IN = LID_R - 27;
let li = 0, lj = 0, lx = 0, ly = 0;
function lid(x: number, y: number) {
  let best = 1e18; const j0 = Math.round(y / LID_Y);
  for (let j = j0 - 1; j <= j0 + 1; j++) { const o = (j & 1) * LID_X * 0.5, i = Math.round((x - o) / LID_X), dx = x - i * LID_X - o, dy = y - j * LID_Y, d = dx * dx + dy * dy; if (d < best) { best = d; li = i; lj = j; lx = dx; ly = dy; } }
  return Math.sqrt(best);
}
/** what is over a channel: 0..5 a cap of that colour, 6 nothing: light in the hole, 7 nothing: something growing */
function channel(a: number, b: number, key: number) {
  const s = Math.floor(rnd(key, 1, 3101) * 5), u = Math.abs(a), v = Math.abs(b), p = Math.min(u, v), q = Math.max(u, v), r = rnd(a, b, 3110 + key);
  if (r > 0.972 && q > 1) return r > 0.989 ? 7 : 6;
  // the map: rings and spokes, a different one on every lid
  const n = rnd(p * 7 + s, q * 3 + key, 3103);
  if ((p + q * 2 + s) % 7 === 0) return 3;
  if ((q - p) % 5 === s % 5 && n > 0.25) return 5;
  if (q % 4 === s % 4 && p % 2 === 0) return 2;
  if ((p * q + s) % 11 === 5) return 4;
  return n > 0.62 ? 1 : 0;
}

/** down through the water: the racks where the spent rods stand, a light in every one */
function pool(x: number, y: number, near: number): [RGB, number] {
  const wx = x + noise(x / 26, y / 20, 3121) * 7, wy = y + noise(x / 22, y / 24, 3122) * 6, C = 21, a = Math.floor(wx / C), b = Math.floor(wy / C), u = md(wx, C) - C / 2, v = md(wy, C) - C / 2, m = Math.max(Math.abs(u), Math.abs(v)), full = rnd(a, b, 3123) > 0.3;
  const big = noise(x / 90, y / 80, 3124);
  let k = 1.1 + big * 1.5;
  if (m > 8.4) k -= 0.65; else if (full) { const d = Math.hypot(u, v); k += d < 3.4 ? 2.1 : 1.15 * Math.exp(-(d - 3.4) * 0.34); } else k -= 0.3;
  // caustics on top of it
  const w = Math.abs(noise(x / 19, y / 15, 3125) + 0.4 * noise(x / 8, y / 7, 3126)); if (w < 0.03) k += 0.7;
  k -= step(near, 13, 0) * 0.9;
  return [tone(POOL, k), 100];
}

export function bakeReactor(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, veins: number[] = [], grain: number[] = [], lamps: number[] = [];
  for (let r = 0; r < S; r++) for (let u = 0; u < S; u++) {
    const x = X + u, y = Y + r, d = lid(x, y), i = li, j = lj, dx = lx, dy = ly, key = md(i * 71 + j * 193, 997), grit = (rnd(x, y, 3131) - 0.5) * 0.28, stain = noise(x / 36, y / 30, 3132);
    // the nearest gangway: along one of the three lines that join the lids
    let walk = 1e9, along = 0, side = 0;
    for (const [ax, ay] of [[1, 0], [LID_X / 2 / 452.5, LID_Y / 452.5], [-LID_X / 2 / 452.5, LID_Y / 452.5]]) {
      const v = -dx * ay + dy * ax, w = dx * ax + dy * ay;
      // (some were never built, or have fallen in: the same answer from either end)
      const s = w > 0 ? 1 : -1, ex = Math.round(i * 2 + (j & 1) + s * (ax === 1 ? 1 : ax > 0 ? 0.5 : -0.5) * 1), ey = j * 2 + s * (ax === 1 ? 0 : 1);
      if (rnd(ex, ey, 3133) < 0.18) continue;
      if (Math.abs(v) < walk) { walk = Math.abs(v); along = w; side = v; }
    }
    let c: RGB, a = 255;
    const q = LID_R - d;
    if (q > 0) {
      const lit = dy < 0 ? 1 : 0, deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (q < 2) c = INK;
      else if (q < 11) { c = tone(STEEL, 0.9 + lit * 0.9 + stain + grit); if (md(deg, 10) < 1.1 && q > 4 && q < 9) c = INK; else if (md(deg + 1.2, 10) < 1.1 && q > 4 && q < 9) c = STEEL[3]; }
      else if (q < 12.4) c = INK;
      else if (q < 22) c = md(deg * 3.1 + q * 1.1, 27) < 13.5 ? tone(WARN, 1.3 + stain + grit) : tone(DECK, 0.3 + grit);
      else if (q < 23.6) c = INK;
      else if (q < 27) c = tone(STEEL, (lit ? 0.5 : 1.8) + grit);
      else {
        const p0 = Math.floor((dx + CAP / 2) / CAP), p1 = Math.floor((dy + CAP / 2) / CAP), U = md(dx + CAP / 2, CAP), V = md(dy + CAP / 2, CAP), full = Math.hypot(Math.abs(p0 * CAP) + 7, Math.abs(p1 * CAP) + 7) < IN, k = channel(p0, p1, key), wall = Math.min(U, V, CAP - 1 - U, CAP - 1 - V);
        if (!full) { c = tone(DECK, 0.7 + stain * 0.8 + grit); if (md(Math.floor(dx) + Math.floor(dy) * 2, 9) === 0) c = tone(DECK, 1.7); }
        else if (wall < 0.5) c = INK;
        else if (k >= 6) {
          // open: light standing in it, or a wet red mouth
          if (wall < 1.5) c = tone(STEEL, V < 3 ? 1 : 2.4); else { const e = Math.hypot(U - 7, V - 7); c = k === 6 ? tone(POOL, 4.4 - e * 0.36) : e < 2.6 ? FLESH[0] : tone(FLESH, 3 - e * 0.2 + noise(x / 3, y / 3, 3134)); a = k === 6 ? 60 : 255; }
          if (Math.floor(U) === 7 && Math.floor(V) === 7) lamps.push(x, y, k === 6 ? key * 2 : key * 2 + 1);
        } else {
          const P = CAPS[k], up = rnd(p0, p1, 3140 + key) > 0.93 ? 0.7 : 0, wear = noise(x / 9, y / 8, 3135);
          c = tone(P, 1.15 + up + stain * 0.9 + grit + (wear > 0.38 ? -0.5 : 0));
          if (V < 2 || U < 2) c = tone(P, 2.5 + up + stain * 0.6); else if (V > CAP - 3 || U > CAP - 3) c = tone(P, 0.35);
          // a square boss in the middle with a slot to lift it by
          const m = Math.max(Math.abs(U - 7), Math.abs(V - 7)); if (m < 3.6 && m >= 2.6) c = tone(P, V < 7 ? 0.5 : 2.2); else if (m < 2.6) c = Math.abs(V - 7) < 0.8 ? P[0] : tone(P, 1.7);
        }
      }
    } else if (walk < 25) {
      // a gangway: treads across it, a lit edge, and a yellow line either side
      const e = 25 - walk;
      if (e < 1.5) c = INK; else if (e < 5) c = tone(STEEL, (side < 0 ? 2 : 1.1) + grit); else if (e < 6.2) c = INK;
      else if (e < 8.6) c = md(along, 22) < 15 ? tone(WARN, 1.5 + stain + grit) : tone(DECK, 0.6);
      else { const t = md(along, 26); c = t < 1.2 ? INK : t < 2.6 ? tone(DECK, 2.6) : tone(DECK, 1.2 + stain * 0.9 + grit); const n = md(Math.floor(along) + Math.floor(side) * (md(Math.floor(along / 26), 2) ? 1 : -1), 8); if (t > 4 && t < 24 && n < 2) c = tone(DECK, n ? 0.8 : 2.3); }
    } else {
      [c, a] = pool(x, y, Math.min(-q, walk - 25));
      // the shadow of what lies above it, down to the south
      if (Math.min(-q, walk - 25) < 7) { c = mix3(c, INK, 0.45); a = 255; }
    }
    // it has crept out of the holes, over caps and rails alike
    if (a !== 100) {
      const g = noise(x / 150, y / 130, 3151) + 0.14, n = Math.abs(noise(x / 44, y / 38, 3152) + 0.42 * noise(x / 17, y / 15, 3153)), v = g * 0.13 - n;
      if (g > 0.1 && v > 0) {
        const k = v / (g * 0.13);
        if (k > 0.12) { c = tone(FLESH, 0.5 + k * 2.1 + noise(x / 5, y / 4, 3154) * 0.8 + grit); if (md(x * 0.7 + y + noise(x / 12, y / 12, 3156) * 9, 11) < 1.4) c = mix3(c, FLESH[0], 0.4); a = 255; if (k > 0.8) veins.push(r * S + u, noise(x / 170, y / 150, 3155) * 1.6); if (k > 0.74 && rnd(x, y, 3157) > 0.985) grain.push(x, y, rnd(x, y, 3158) * 6.28); }
        else c = mix3(c, INK, 0.65);
      }
    }
    px[r * S + u] = pack(c[0], c[1], c[2], a);
  }
  const out = toChunk(px, veins, grain);
  out.lamps = lamps;
  return out;
}
