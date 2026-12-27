// The demon lord's castle, three floors of it. What gives each its shape is the light that falls in from outside: tall
// pointed windows lie across the first floor's black marble, slanted, pane by pane, between rows of pillars; the second
// is a library, its shelves in rows with aisles between them and lamps on the desks; on the third a rose window
// lies in the middle of every bay, petal by petal, and the seams of the slabs wait to be lit from below.
import { S, noise, pack, rnd, toChunk, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const tone = (P: RGB[], k: number): RGB => { const q = Math.max(0, Math.min(P.length - 1.02, k)), n = Math.floor(q); return mix3(P[n], P[n + 1], Math.round((q - n) * 4) / 4); };
const md = (a: number, n: number) => ((a % n) + n) % n;
/** a pixel: its colour and how draw.ts treats it: 255 as it is; 128 to 250 lit by a window; 1 to 120 a seam */
type Spot = [RGB, number];

const NAVY: RGB[] = [[17, 18, 36], [32, 35, 64], [47, 53, 90], [72, 82, 126]];
const SLATE: RGB[] = [[22, 20, 40], [44, 40, 74], [64, 58, 100], [96, 88, 138]];
const TEAL: RGB[] = [[14, 26, 38], [24, 46, 60], [36, 64, 78], [58, 92, 104]];
const WINE: RGB[] = [[24, 12, 30], [48, 22, 48], [70, 32, 62], [104, 52, 84]];
const COAL: RGB[] = [[18, 14, 32], [34, 27, 52], [50, 40, 72], [78, 64, 106]];
const RUG: RGB[] = [[58, 16, 40], [96, 26, 52], [128, 38, 62], [160, 56, 74]];
const GOLD: RGB[] = [[92, 62, 56], [146, 104, 66], [196, 148, 82], [236, 196, 122]];
const WOOD: RGB[] = [[40, 24, 40], [70, 42, 52], [98, 62, 62], [134, 90, 76]];
/** marble has fine pale veins that break off */
const vein = (x: number, y: number, s: number) => { const v = Math.abs(noise(x / 46 + noise(x / 22, y / 22, s + 1) * 0.6, y / 38, s)); return v < 0.013 && noise(x / 60, y / 60, s + 2) > -0.05 ? 1 : v < 0.028 ? 0.3 : 0; };

/** a pillar's foot from above: a square plinth, eight round shafts bound together */
function pillar(u: number, v: number, P: RGB[], g: number): RGB | null {
  const a = Math.abs(u), b = Math.abs(v), m = Math.max(a, b);
  if (m > 21) return null;
  if (m > 19 || a + b > 36) return a + b > 38 ? null : P[0];
  const lit = (-u - v) / 40;
  let c = tone(P, 1.7 + lit + g);
  if (m > 17) c = tone(P, 2.3 + lit);
  const d = Math.hypot(u, v);
  if (d < 16.5) {
    c = P[0];
    for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2, x = u - Math.cos(t) * 10.5, y = v - Math.sin(t) * 10.5, r = Math.hypot(x, y); if (r < 5) c = r > 4 ? P[0] : tone(P, 2.2 + (-x - y) * 0.17); }
    if (d < 9.5) c = d > 8.6 ? P[0] : tone(P, 2.3 - (u + v) * 0.07); if (d < 4.6) c = d > 3.4 ? GOLD[1] : tone(GOLD, 2.2 - (u + v) * 0.2);
  }
  return c;
}

// ---------------- the first floor ----------------
const MOON: RGB[] = [[150, 190, 255], [120, 160, 250], [176, 214, 255], [142, 128, 246], [120, 214, 236]];
/** the pointed window whose light lies about (0, 0): its colour there and how strong, or null; u is already unslanted */
function lancet(u: number, v: number, w: number, H: number, key: number): [RGB, number] | null {
  const a = Math.abs(u);
  if (a > w || v < 0 || v > H) return null;
  // the point of the arch: two circles that meet
  const arch = w * 1.73, y = arch - v, e = y > 0 ? w * 2 - Math.hypot(a + w, y) : w - a, d = Math.min(e, H - v);
  if (d < 0) return null;
  if (d < 1.4) return [[120, 150, 220], 0.34];
  // lead between the panes: diamonds, and one bar down the middle
  const p = md(u + v * 0.62, 11), q = md(u - v * 0.62, 11), i = Math.floor((u + v * 0.62) / 11), j = Math.floor((u - v * 0.62) / 11);
  if (p < 1.1 || q < 1.1) return [[90, 110, 180], 0.2];
  if (d < 3.4) return [[190, 160, 255], 0.75];
  const r = rnd(i + (key & 511), j, 2301);
  return [MOON[r < 0.42 ? 0 : r < 0.66 ? 2 : r < 0.8 ? 1 : r < 0.92 ? 3 : 4], 0.72 + rnd(i, j + (key & 511), 2302) * 0.28];
}
function gallery(x: number, y: number): Spot {
  const W = 176, H = 208, grit = (rnd(x, y, 2303) - 0.5) * 0.2, worn = noise(x / 40, y / 32, 2304) * 0.6, Y = y + 104, J = Math.floor(Y / H), v = Y - J * H, X = x + 88 + (J & 1) * 88, I = Math.floor(X / W), u = X - I * W;
  // the course the pillars stand on
  if (v < 34) {
    const c0 = pillar(u < W / 2 ? u : u - W, v - 17, SLATE, worn * 0.4); if (c0) return [c0, 255];
    if (v < 2 || v > 31) return [v === 1 || v === 32 ? tone(GOLD, 1.2 + worn + grit) : NAVY[0], 255];
    const n = Math.floor(u / 22), p = md(u, 22), o = Math.abs(p - 11) + Math.abs(v - 17);
    let c = tone(SLATE, 0.9 + (n & 1) * 0.5 + worn + grit); if (p === 0) c = SLATE[0]; else if (p === 1) c = mix3(c, SLATE[3], 0.35); if (o < 8) c = o > 6 ? SLATE[0] : tone(GOLD, 0.7 + worn + (o < 3 ? 0.9 : 0) + grit);
    if (u < 24 && u > 20 || (W - u) < 24 && W - u > 20) c = mix3(c, NAVY[0], 0.4);
    return [c, 255];
  }
  // slabs laid cornerwise, a small stone let in where four of them meet
  const A = 34, a = x + y, b = x - y, i = Math.floor(a / A), j = Math.floor(b / A), p = md(a, A), q = md(b, A), e = Math.min(p, q, A - 1 - p, A - 1 - q), k = rnd(i, j, 2305);
  let c = tone((i + j) & 1 ? NAVY : SLATE, 1.05 + k * 0.45 + worn + grit);
  if (e < 1) c = NAVY[0]; else if (p < 2 || q < 2) c = mix3(c, NAVY[3], 0.28);
  const ve = vein(x + k * 300, y, 2306); if (ve && e > 1) c = mix3(c, [128, 140, 190], ve * 0.34);
  const cx = Math.min(p, A - p), cy = Math.min(q, A - q); if (Math.max(cx, cy) < 5) c = Math.max(cx, cy) > 3.6 ? NAVY[0] : tone(SLATE, 2.3 + worn + grit);
  // the wall of the course throws its shadow
  if (v < 41) c = mix3(c, [8, 8, 22], 0.5 - (v - 34) * 0.07);
  // a pair of windows in every bay, a round one above them; one bay in seven has gone dark
  const key = Math.floor(rnd(I, J, 2307) * 1e6), s = u - W / 2 + (v - 120) * 0.42, t = v - 44;
  if (rnd(I, J, 2308) > 0.13) {
    let L = lancet(s + 24, t - 22, 19, 118, key) ?? lancet(s - 24, t - 22, 19, 118, key + 77);
    const d = Math.hypot(s, (t - 15) * 1.05);
    if (d < 15) { const n = Math.floor((Math.atan2(t - 15, s) / (Math.PI * 2)) * 6 + 6.5) % 6, w = md((Math.atan2(t - 15, s) / (Math.PI * 2)) * 6 + 6.5, 1); L = d > 13.4 || (d > 5 && (w < 0.09 || w > 0.91)) || (d > 4 && d < 5.4) ? [[90, 110, 180], 0.25] : d < 4 ? [[255, 220, 170], 0.95] : [n & 1 ? [176, 140, 255] : [140, 196, 255], 0.9]; }
    if (L) { const [h, m] = L; return [[c[0] * (1 + m * 0.25) + h[0] * m * 0.32, c[1] * (1 + m * 0.25) + h[1] * m * 0.32, c[2] * (1 + m * 0.25) + h[2] * m * 0.34], 128 + Math.round(m * 120)]; }
  }
  return [c, 255];
}

// ---------------- the second floor ----------------
const SPINES: RGB[] = [[126, 46, 66], [58, 92, 118], [150, 108, 62], [74, 110, 84], [102, 68, 130], [160, 134, 106], [52, 62, 104]];
/** books standing in a row: u along it, v from the top of a shelf h high */
function books(u: number, v: number, h: number, key: number): RGB {
  // each a little wider or narrower: cut a stretch of 24 into five
  const n = Math.floor(u / 24), p = md(u, 24), cuts = [0, 4 + (rnd(n, key, 2320) > 0.5 ? 1 : 0), 9 + (rnd(n, key, 2321) > 0.5 ? 1 : 0), 14, 19 + (rnd(n, key, 2322) > 0.5 ? 1 : 0), 24];
  let i = 0; while (p >= cuts[i + 1]) i++;
  const q = p - cuts[i], w = cuts[i + 1] - cuts[i], r = rnd(n * 5 + i, key, 2323), top = Math.floor(rnd(n * 5 + i, key, 2324) * 4);
  if (r > 0.93 || v < top) return [26, 16, 34];
  const c = mix3(SPINES[Math.floor(rnd(n * 5 + i, key, 2325) * SPINES.length)], [34, 26, 50], 0.3);
  if (q === w - 1) return mix3(c, [16, 10, 28], 0.6);
  if (v === top) return mix3(c, [255, 240, 220], 0.3);
  if ((v === top + 2 || v === h - 3) && r < 0.6) return tone(GOLD, 1.7);
  return q === 0 ? mix3(c, [255, 240, 220], 0.2) : c;
}
const OPEN = ['.pppppp.pppppp.', 'pPPPPPPpPPPPPPp', 'pPiiiiPpPiiiiPp', 'pPPPPPPpPPPPPPp', 'pPiiiPPpPiiiiPp', 'pPPPPPPpPPPPPPp', 'pPiiiiPpPiiPPPp', 'pPPPPPPpPPPPPPp', 'cccccccmccccccc', '.ccccccmcccccc.'];
const INK: Record<string, RGB> = { p: [150, 134, 128], P: [198, 182, 160], i: [128, 104, 112], c: [104, 44, 64], m: [64, 26, 48] };
const BAY = 224, ROW = 172;
/** the shelves of a row: where each begins and how long it is */
const caseAt = (I: number, J: number, n: number): [number, number] => { const r = rnd(I, J * 7 + n, 2326); return n ? [122 + Math.floor(r * 3) * 4, 84 - Math.floor(r * 3) * 4] : [14 + Math.floor(r * 3) * 4, 92 - Math.floor(r * 4) * 4]; };
function library(x: number, y: number): Spot {
  const grit = (rnd(x, y, 2327) - 0.5) * 0.2, worn = noise(x / 40, y / 32, 2328) * 0.6, Y = y + 118, J = Math.floor(Y / ROW), v = Y - J * ROW, X = x + 112 + (J & 1) * 76, I = Math.floor(X / BAY), u = X - I * BAY, key = I * 31 + J * 17;
  for (let n = 0; n < 2; n++) {
    const [a, w] = caseAt(I, J, n), s = u - a;
    if (s < 0 || s >= w || rnd(I * 2 + n, J, 2329) > 0.9) continue;
    // the case seen from the front: a top board, two shelves of books, a plinth; its shadow lies before it
    if (v < 50) {
      if (s === 0 || s === w - 1 || v === 0 || v === 49) return [WOOD[0], 255];
      if (v < 8) return [v === 1 ? WOOD[3] : v === 7 ? WOOD[0] : tone(WOOD, 1.9 + noise(x / 20, y / 2, 2330) + grit), 255];
      if (s < 4 || s > w - 5) return [s === 1 || s === w - 4 ? WOOD[3] : tone(WOOD, 1.5 + grit), 255];
      if (v > 44) return [v === 45 ? WOOD[3] : tone(WOOD, 1.4 + grit), 255];
      const h = v < 26 ? v - 8 : v - 27; if (v === 26 || v === 25) return [v === 25 ? WOOD[3] : WOOD[0], 255];
      return [books(s, h, 17, key * 4 + n * 2 + (v < 26 ? 0 : 1)), 255];
    }
    if (v < 57) { const c = tone(TEAL, 0.8 + worn); return [mix3(c, [6, 10, 20], 0.6 - (v - 50) * 0.08), 255]; }
  }
  // a runner of cloth down the aisle, between two rows
  const m = Math.abs(v - 114), W2 = 27;
  if (m <= W2) {
    const wv = ((x + y) & 1) * 0.2, g = W2 - m;
    let c = tone([[24, 34, 62], [34, 52, 84], [48, 74, 104], [72, 104, 128]], 1.05 + worn + wv);
    if (g < 1) c = [12, 16, 32]; else if (g < 3 || g === 9) c = tone(GOLD, 1.2 + worn + grit); else if (g < 9) { if (Math.abs(md(x, 12) - 6) + Math.abs(g - 6) < 3) c = tone(GOLD, 1.5 + worn); }
    else { const p = Math.abs(md(x, 56) - 28), q = m, o = p + q; if (o < 13 && o > 10.4) c = tone(GOLD, 1.3 + worn); else if (o < 4) c = tone(GOLD, 2 + worn); else if (Math.abs(o - 7) < 1.2 && (p < 1 || q < 1)) c = tone(GOLD, 1.4); }
    // a book left lying here and there
    const n = Math.floor(x / 74), bx = md(x, 74) - 26, by = v - 104 - Math.floor(rnd(n, J, 2331) * 14);
    if (rnd(n, J, 2332) < 0.3 && by >= 0 && by < 10 && bx >= 0 && bx < 15) { const l = INK[OPEN[by][bx]]; if (l) c = l; }
    return [c, 255];
  }
  // checks of dark sea-green and slate, a brass line round every fourth
  const P = 22, i = Math.floor(x / P), j = Math.floor(v / P), p = md(x, P), q = md(v, P), k = rnd(i, j + J * 40, 2333);
  let c = tone((i + j) & 1 ? TEAL : SLATE, 1 + k * 0.4 + worn + grit);
  if (p === 0 || q === 0) c = TEAL[0]; else if (p === 1 || q === 1) c = mix3(c, TEAL[3], 0.3);
  if (k > 0.8) { const e = Math.min(p, q, P - p, P - q); if (e === 4) c = tone(GOLD, 0.9 + worn); else if (e > 4 && Math.abs(p - 11) + Math.abs(q - 11) < 4) c = tone(GOLD, 1.4 + worn); }
  const ve = vein(x + k * 200, y, 2334); if (ve && p > 1 && q > 1) c = mix3(c, [120, 170, 178], ve * 0.26);
  return [c, 255];
}

// ---------------- the third floor ----------------
const PETAL: RGB[] = [[255, 110, 140], [255, 176, 110], [196, 120, 255], [255, 86, 110], [130, 150, 255]];
function throne(x: number, y: number): Spot {
  const W = 352, H = 288, grit = (rnd(x, y, 2340) - 0.5) * 0.2, worn = noise(x / 44, y / 34, 2341) * 0.6, X = x + W / 2, Y = y + H / 2, I = Math.floor(X / W), J = Math.floor(Y / H), u = X - I * W - W / 2, v = Y - J * H - H / 2, ax = W / 2 - Math.abs(u), ay = H / 2 - Math.abs(v);
  const c0 = pillar(u > 0 ? -ax : ax, v > 0 ? -ay : ay, WINE, worn * 0.4); if (c0) return [c0, 255];
  // carpets run straight between the bays, from pillar to pillar
  if (ax < 25 || ay < 25) {
    const across = ay < 25 && !(ax < 25), g = 24 - (across ? ay : ax), s = across ? x : y;
    const both = ax < 25 && ay < 25;
    let c = tone(RUG, 1.15 + worn + ((x + y) & 1) * 0.2);
    if (!both) { if (g < 1) c = COAL[0]; else if (g < 3 || g === 8) c = tone(GOLD, 1.4 + worn + grit); else if (g < 8) { if (md(s, 8) < 4) c = RUG[0]; } else { const o = Math.abs(md(s, 34) - 17) + (24 - g) * 1.1; if (o < 13 && o > 10.6) c = tone(GOLD, 1.3 + worn); else if (o < 5) c = tone(GOLD, 1.7 + worn); } }
    return [c, 255];
  }
  // slabs of coal and wine, seams that can take fire
  const P = 40, a = u + 200, b = v + 200, i = Math.floor(a / P), j = Math.floor(b / P), p = md(a, P), q = md(b, P), k = rnd(i + I * 20, j + J * 20, 2342);
  let c = tone((i + j) & 1 ? COAL : WINE, 1.05 + k * 0.45 + worn + grit), al = 255;
  const cut = Math.abs(p - P / 2) + Math.abs(q - P / 2), ed = Math.min(p, q, P - 1 - p, P - 1 - q);
  if (p === 0 || q === 0) { c = COAL[0]; al = 1 + Math.floor(rnd(x >> 3, y >> 3, 2343) * 110); } else if (p === 1 || q === 1) c = mix3(c, COAL[3], 0.3);
  if (cut > P - 9) c = cut < P - 7.6 ? COAL[0] : p === 0 || q === 0 ? c : tone([COAL[0], [74, 48, 62], [104, 70, 76]], 1.1 + worn + grit);
  // cracks that wander from the seams, asleep until he wakes them
  const cr = Math.abs(noise(x / 58, y / 50, 2344)); if (cr < 0.012 && noise(x / 90, y / 90, 2345) > 0.02) { c = mix3(c, COAL[0], 0.85); al = 1 + Math.floor(rnd(x >> 3, y >> 3, 2346) * 110); }
  else { const ve = vein(x + k * 260, y, 2347); if (ve && ed > 1) c = mix3(c, [196, 130, 170], ve * 0.24); }
  if (ax < 31 || ay < 31) { if (al < 255) al = 255; c = mix3(c, [10, 6, 20], 0.35); }
  // the rose window: rings of petals round a heart, aslant
  const s = (u + v * 0.34), t = v * 1.12, d = Math.hypot(s, t), R = 96;
  if (d < R && rnd(I, J, 2348) > 0.12) {
    const A = Math.atan2(t, s) / (Math.PI * 2) + 1, ring = d < 13 ? 0 : d < 47 ? 1 : d < 80 ? 2 : 3, N = [1, 8, 16, 32][ring], w = md(A * N + (ring === 2 ? 0.5 : 0), 1), n = Math.floor(A * N + (ring === 2 ? 0.5 : 0)) % N, arc = Math.min(w, 1 - w) * (Math.PI * 2 * d) / N;
    let h: RGB = PETAL[Math.floor(rnd(n, ring + I * 5 + J * 11, 2349) * 5)], m = 0.8;
    const lead = d > R - 2 || (ring && arc < 1.1) || [13, 47, 80].some((r) => Math.abs(d - r) < 1.1);
    // each petal is rounded at its outer end
    if (ring === 1 || ring === 2) { const r0 = ring === 1 ? 47 : 80, half = (Math.PI * d) / N, z = r0 - d; if (z < half && Math.hypot(half - arc, half - z) > half) { h = [150, 90, 200]; m = 0.4; } h = ring === 1 ? (n & 1 ? PETAL[1] : PETAL[0]) : h; }
    if (ring === 0) { h = [255, 224, 160]; m = 1; } if (ring === 3) { h = n & 1 ? PETAL[2] : PETAL[3]; m = 0.62; }
    if (lead) { h = [150, 90, 150]; m = 0.16; }
    return [[c[0] * (1 + m * 0.2) + h[0] * m * 0.31, c[1] * (1 + m * 0.2) + h[1] * m * 0.27, c[2] * (1 + m * 0.2) + h[2] * m * 0.31], 128 + Math.round(m * 120)];
  }
  return [c, al];
}

const bake = (lay: (x: number, y: number) => Spot, extra?: (X: number, Y: number, lamps: number[], grain: number[]) => void) => (cx: number, cy: number): Chunk => {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, grain: number[] = [], lamps: number[] = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [c, a] = lay(X + x, Y + y); px[y * S + x] = pack(c[0], c[1], c[2], a); if (a > 236 && a < 255 && rnd(X + x, Y + y, 2350) > 0.997) grain.push(X + x, Y + y, rnd(X + x, Y + y, 2351) * 6.28); }
  extra?.(X, Y, lamps, grain);
  const c = toChunk(px, [], grain);
  if (lamps.length) c.lamps = lamps;
  return c;
};
export const bakeGallery = bake(gallery), bakeThroneRoom = bake(throne);
/** a small green-shaded lamp at the end of some of the cases */
export const bakeLibrary = bake(library, (X, Y, lamps) => {
  for (let J = Math.floor((Y + 118) / ROW) - 1; J <= Math.floor((Y + S + 118) / ROW) + 1; J++) for (let I = Math.floor(X / BAY) - 2; I <= Math.floor((X + S) / BAY) + 2; I++) for (let n = 0; n < 2; n++) {
    const [a, w] = caseAt(I, J, n), x = I * BAY - 112 - (J & 1) * 76 + a + w / 2, y = J * ROW - 118 + 60;
    if (x >= X && x < X + S && y >= Y && y < Y + S && rnd(I * 2 + n, J, 2329) <= 0.9 && rnd(I + n * 9, J, 2352) < 0.75) lamps.push(Math.round(x), y, Math.floor(rnd(I, J + n, 2353) * 100));
  }
});
