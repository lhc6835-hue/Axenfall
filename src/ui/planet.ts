// The worlds as planets: a turning globe in the middle of its own sky, all of it in whole pixels.
// The surface is painted once per world on a flat map, then wrapped round the ball every frame.
import { REALMS, type Realm } from '../game/realms';

type Key = Realm['key'];
const TAU = Math.PI * 2;
const rgb = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const mix = (a: number, b: number, t: number) => {
  const f = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
/** ordered dither, 0..1 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dith = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const hash = (x: number, y: number, z = 0) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const at = (i: number, j: number, k: number) => hash(X + i, Y + j, Z + k);
  return l(l(l(at(0, 0, 0), at(1, 0, 0), u), l(at(0, 1, 0), at(1, 1, 0), u), v), l(l(at(0, 0, 1), at(1, 0, 1), u), l(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.29 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.16;

// ---------------- the surfaces ----------------
const TW = 320, TH = 160;
interface Skin {
  /** colour, and how much of it shines by itself (0..255) */
  c: Uint32Array;
  lit: Uint8Array;
  cloud: Uint8Array | null;
}
const skins: Partial<Record<Key, Skin>> = {};

const paint: Record<Key, (u: number, v: number, x: number, y: number, z: number) => [number, number]> = {
  // four lands under one night: violet stone, a furnace, ice, and gold on black
  classic(u, v, x, y, z) {
    const h = fbm(x * 2.3 + 9, y * 2.3 + 4, z * 2.3 + 7), pole = Math.abs(y) + (h - 0.5) * 0.3;
    if (pole > 0.9) return [h > 0.52 ? 0xe4eeff : 0xb4c8f0, 0];
    const far = (u / TW) * 4 + (noise(x * 3 + 40, y * 3, z * 3) - 0.5) * 0.7, land = ((Math.floor(far) % 4) + 4) % 4;
    if (h < 0.49) return [h < 0.4 ? 0x1a1a4e : h < 0.455 ? 0x242668 : 0x35388c, 0];
    const up = h > 0.6 ? 2 : h > 0.53 ? 1 : 0, spark = hash(u >> 1, v >> 1, 3);
    if (land === 0) return spark > 0.93 && up < 2 ? [0xffe6a0, 255] : [[0x4c3f8c, 0x6654b0, 0x8f7cdc][up], 0];
    if (land === 1) {
      const vein = Math.abs(noise(x * 7, y * 7, z * 7) - 0.5);
      return vein < 0.045 ? [vein < 0.02 ? 0xffd070 : 0xff7a2a, 255] : [[0x4a2c28, 0x6a3a2c, 0x8c5038][up], 0];
    }
    if (land === 2) return [[0x6aa4d8, 0x9ad0f0, 0xe2f6ff][up], up === 2 ? 40 : 0];
    return spark > 0.9 ? [0xffd070, 255] : [[0x3c3040, 0x57455a, 0xc09a50][up], 0];
  },
  // everything here is laid from blocks: a factory, a maze, a pinball table and a dead screen
  arcade(u, v, x, y, z) {
    const S = 8, cu = Math.floor(u / S), cv = Math.floor(v / S), iu = u % S, iv = v % S;
    // (the noise is read once per block, on the ball, so the coast is square and the seam is closed)
    const a = ((cu + 0.5) * S / TW) * TAU, b = ((cv + 0.5) * S / TH - 0.5) * Math.PI;
    const h = fbm(Math.cos(a) * Math.cos(b) * 2 + 21, Math.sin(b) * 2 + 5, Math.sin(a) * Math.cos(b) * 2 + 3);
    const line = iu === 0 || iv === 0;
    if (h < 0.47) return line ? [0x3a3cc0, 150] : [h < 0.4 ? 0x120c38 : 0x1a124c, 0];
    const land = Math.floor((u / TW) * 4), r = hash(cu, cv, 8);
    const hi = iu <= 1 || iv <= 1, lo = iu >= 6 || iv >= 6;
    if (land === 0) {
      const c = [0x38d8f0, 0xffc83a, 0xb45cf0, 0x4ae07a, 0xff5a6e, 0xff9a3a, 0x4a7aff][Math.floor(hash(cu >> 1, cv, 2) * 7)];
      return [hi ? mix(c, 0xffffff, 0.45) : lo ? mix(c, 0x100828, 0.45) : c, 50];
    }
    if (land === 1) {
      // walls of light round dark corridors
      const wall = r < 0.5 ? iv >= 3 && iv <= 4 : iu >= 3 && iu <= 4;
      const dot = iu >= 3 && iu <= 4 && iv >= 3 && iv <= 4;
      return wall ? [0x3aa8ff, 230] : dot ? [0xffe08a, 230] : [0x101848, 0];
    }
    if (land === 2) {
      const d = Math.hypot(iu - 3.5, iv - 3.5);
      return r > 0.4 ? (d < 1.6 ? [0xffffff, 200] : d < 3.1 ? [r > 0.7 ? 0xff4a8a : 0xffc83a, 120] : [0x5a1c56, 0]) : [(iu + iv) % 4 < 2 ? 0x7a2a6e : 0x5a1c56, 0];
    }
    return hash(u >> 1, v >> 1, 5) > 0.86 ? [0xff4a4a, 230] : line ? [0x0c0a14, 0] : [r > 0.6 ? 0x3c3846 : 0x2a2734, 0];
  },
  // a ball of evening cloud with islands of blue marble in it, laid with gold
  heaven(u, v, x, y, z) {
    const h = fbm(x * 2.1 + 31, y * 2.4 + 12, z * 2.1 + 17), band = fbm(x * 1.6 + 5, y * 6 + 3, z * 1.6 + 8);
    if (h < 0.51) {
      const k = Math.max(0, Math.min(4, Math.floor((band * 1.5 + (0.51 - h) * 1.2 - 0.32) * 5 + dith(u, v) * 0.8)));
      return [[0x8a5a98, 0xc87a9c, 0xf0a898, 0xffd0a4, 0xfff0d4][k], k > 2 ? 60 : 0];
    }
    if (h < 0.528) return [0xffffff, 60];
    if (h < 0.542) return [0xffd070, 200];
    const S = 10, iu = u % S, iv = v % S, r = hash(Math.floor(u / S), Math.floor(v / S), 4), d = Math.abs(iu - 4.5) + Math.abs(iv - 4.5);
    if (r > 0.8 && d < 3) return [d < 1.5 ? 0xffffff : 0xffd070, 220];
    return [iu === 0 || iv === 0 ? 0xa8bcf8 : h > 0.62 ? 0x6a86e0 : h > 0.58 ? 0x4a62c4 : 0x3a4ca8, iu === 0 || iv === 0 ? 50 : 0];
  },
  // the map in the front of an old book: meadows, deep woods, red hills, and the black land in a corner
  legacy(u, v, x, y, z) {
    const h = fbm(x * 2 + 71, y * 2.2 + 33, z * 2 + 52), pole = Math.abs(y) + (h - 0.5) * 0.25;
    if (pole > 0.92) return [h > 0.5 ? 0xffffff : 0xc8e4f4, 30];
    if (h < 0.47) return [h < 0.39 ? 0x1c62b0 : h < 0.44 ? 0x2a84cc : 0x52b4e4, 0];
    if (h < 0.485) return [0xf0dc9a, 0];
    const far = (u / TW) * 4 + (noise(x * 3 + 12, y * 3, z * 3) - 0.5) * 0.6, land = ((Math.floor(far) % 4) + 4) % 4, up = h > 0.6 ? 2 : h > 0.54 ? 1 : 0, dot = hash(u >> 1, v >> 1, 6), m = (u + (v >> 2) * 3) % 6, peak = up === 2 && Math.abs(m - 2.5) < (v & 3) * 0.8 + 0.5;
    if (land === 0) return dot > 0.93 ? [0xffe070, 30] : [[0x6cc050, 0x54a848, 0x8cd45c][up], 0];
    if (land === 1) return peak || dot > 0.62 ? [0x1c5c3a, 0] : [[0x3c8c48, 0x2c7440, 0x4a9c50][up], 0];
    if (land === 2) return peak ? [(v & 3) < 2 ? 0xfff0e0 : 0x8a4a34, 0] : dot > 0.965 ? [0xffb040, 220] : [[0xd89858, 0xb87444, 0xe0a868][up], 0];
    const vein = Math.abs(noise(x * 6 + 8, y * 6, z * 6) - 0.5);
    return vein < 0.03 ? [0xff4a5a, 240] : [[0x3c2a48, 0x2c1e38, 0x584068][up], 0];
  },
  // cities burnt out over grey land, a poisoned sea, and what spreads over all of it
  ruin(u, v, x, y, z) {
    const h = fbm(x * 2.2 + 91, y * 2.2 + 43, z * 2.2 + 62), f = fbm(x * 2.6 + 15, y * 2.6 + 7, z * 2.6 + 80), v1 = Math.abs(noise(x * 5 + 3, y * 5, z * 5) - 0.5);
    // the growth: veins of light where it is thickest
    if (f > 0.56) return v1 < 0.045 ? [0xffd0c0, 235] : [f > 0.63 ? 0xff6a90 : f > 0.59 ? 0xd84a84 : 0x8a2c68, f > 0.63 ? 130 : 60];
    if (h < 0.47) return h < 0.4 ? [0x2c6a4a, 20] : h < 0.45 ? [0x5a9a3c, 40] : [0xb8e04a, 120];
    const cu = u >> 2, cv = v >> 2, iu = u & 3, iv = v & 3, q = hash(cu, cv, 9);
    if (q > 0.42) return iu === 3 || iv === 3 ? [0x2c2c48, 0] : hash(u, v, 5) > 0.93 ? [0xffc060, 220] : [q > 0.8 ? 0x9298b4 : q > 0.6 ? 0x6c7294 : 0x545a7c, 0];
    return [h > 0.6 ? 0x7a7488 : h > 0.54 ? 0x5c586e : 0x46445c, 0];
  },
};

function skinOf(k: Key): Skin {
  const had = skins[k];
  if (had) return had;
  const c = new Uint32Array(TW * TH), lit = new Uint8Array(TW * TH), cloud = k !== 'arcade' ? new Uint8Array(TW * TH) : null;
  for (let v = 0; v < TH; v++) {
    const la = ((v + 0.5) / TH - 0.5) * Math.PI, y = Math.sin(la), cl = Math.cos(la);
    for (let u = 0; u < TW; u++) {
      const lo = (u / TW) * TAU, x = Math.cos(lo) * cl, z = Math.sin(lo) * cl, i = v * TW + u;
      const [col, l] = paint[k](u, v, x, y, z);
      c[i] = col;
      lit[i] = l;
      if (cloud) cloud[i] = Math.max(0, Math.min(255, (fbm(x * 2.6 + 60, y * 5 + 2, z * 2.6 + 30) - 0.56) * 1900));
    }
  }
  return (skins[k] = { c, lit, cloud });
}

// ---------------- the ball ----------------
interface Ball {
  r: number;
  /** per pixel of the square round it: row of the map, longitude (in map columns), light 0..1; -1 outside */
  row: Int16Array;
  lon: Float32Array;
  sun: Float32Array;
}
const balls = new Map<number, Ball>();
const TILT = -0.36, LX = -0.52, LY = -0.5, LZ = 0.69;
function ballOf(r: number): Ball {
  const had = balls.get(r);
  if (had) return had;
  const n = r * 2, row = new Int16Array(n * n).fill(-1), lon = new Float32Array(n * n), sun = new Float32Array(n * n);
  const ct = Math.cos(TILT), st = Math.sin(TILT);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - r) / r, y = (j + 0.5 - r) / r, q = 1 - x * x - y * y;
      if (q < 0) continue;
      const z = Math.sqrt(q), X = x * ct - y * st, Y = x * st + y * ct, k = j * n + i;
      row[k] = Math.max(0, Math.min(TH - 1, Math.floor((Math.asin(Y) / Math.PI + 0.5) * TH)));
      lon[k] = (Math.atan2(X, z) / TAU) * TW;
      sun[k] = x * LX + y * LY + z * LZ;
    }
  const b = { r, row, lon, sun };
  balls.set(r, b);
  return b;
}

export interface Pin { lon: number; lat: number; state: 'on' | 'open' | 'done' | 'shut'; color: number }
/** where stage i of a world lies on its map */
export const spotOf = (i: number) => ({ lon: ((i + 0.5) / 4) * TAU, lat: [-0.28, 0.24, -0.2, 0.3][i] ?? 0 });
const HALO: Record<Key, number> = { classic: 0x7a6aff, arcade: 0xff4ac8, heaven: 0xffc890, legacy: 0x8ae0ff, ruin: 0xff7aa0 };

function putPx(px: Uint32Array, w: number, h: number, x: number, y: number, c: number) {
  if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c;
}
function rect(px: Uint32Array, w: number, h: number, x: number, y: number, a: number, b: number, c: number) {
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) putPx(px, w, h, x + i, y + j, c);
}

/** what circles the planet; `front` false: the half that passes behind it */
function ring(px: Uint32Array, w: number, h: number, k: Key, cx: number, cy: number, r: number, t: number, front: boolean, dim: number) {
  const ct = Math.cos(-TILT * 0.9), st = Math.sin(-TILT * 0.9);
  const at = (a: number, R: number) => {
    const x = Math.cos(a) * R, y = Math.sin(a) * R * 0.24;
    return [cx + x * ct + y * st, cy - x * st + y * ct] as const;
  };
  const shade = (c: number) => rgb(mix(c, 0x0a0818, dim));
  if (k === 'arcade') {
    // a belt of blocks, a few of them lit in turn
    const N = Math.max(18, Math.round(r * 1.1)), s = r > 40 ? 3 : r > 20 ? 2 : 1;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + t * 0.22;
      if (Math.sin(a) > 0 !== front || i % 9 === 8) continue;
      const [x, y] = at(a, r * 1.42), on = (i + Math.floor(t * 6)) % 7 === 0;
      const c = on ? 0xffffff : [0x38d8f0, 0xffc83a, 0xff4ac8, 0x4ae07a][i % 4];
      rect(px, w, h, Math.round(x), Math.round(y), s, s, shade(front ? c : mix(c, 0x140a30, 0.55)));
      if (r > 40 && i % 3 === 0) {
        const [X, Y] = at(a + 0.03, r * 1.55);
        rect(px, w, h, Math.round(X), Math.round(Y), 1, 1, shade(mix(c, 0x140a30, front ? 0.35 : 0.7)));
      }
    }
    return;
  }
  if (k === 'heaven') {
    // two halos of gold plates, the outer one set with lamps
    const N = Math.max(24, Math.round(r * 1.5)), s = r > 40 ? 2 : 1;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + t * 0.16;
      if (Math.sin(a) > 0 !== front) continue;
      const lamp = i % 8 === 0, [x, y] = at(a, r * 1.36), [X, Y] = at(a, r * 1.5), c = front ? 0xffd070 : 0x8a6a68;
      rect(px, w, h, Math.round(x), Math.round(y), s + (r > 40 ? 1 : 0), s, shade(c));
      if (i % 2 === 0) rect(px, w, h, Math.round(X), Math.round(Y), lamp ? s + 1 : s, lamp ? s + 1 : 1, shade(lamp ? ((i >> 3) + Math.floor(t * 3)) % 3 ? 0xffffff : 0x9ad8ff : mix(c, 0xffffff, front ? 0.45 : 0.1)));
    }
    return;
  }
  if (k === 'ruin') {
    // what was once put up round it: a broken belt of station and hull, tumbling, a lamp still going here and there
    const N = Math.max(16, Math.round(r * 0.62)), z = r > 40 ? 1 : r > 20 ? 0.6 : 0.34;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + t * 0.13 + hash(i, 4) * 0.14;
      if (Math.sin(a) > 0 !== front || hash(i, 5) < 0.14) continue;
      const [x, y] = at(a, r * (1.36 + hash(i, 6) * 0.24)), L = (2 + hash(i, 7) * 7) * z, W = (1.2 + hash(i, 8) * 2) * z, b = t * (0.4 + hash(i, 9)) + i, ca = Math.cos(b), sa = Math.sin(b), c = front ? [0x9aa4c4, 0xc8a890, 0x7a84a8][i % 3] : [0x4c5078, 0x6a5470, 0x40446a][i % 3];
      for (let q = Math.floor(-L); q <= L; q++) for (let e = Math.floor(-L); e <= L; e++) { const p = q * ca + e * sa, o = e * ca - q * sa; if (Math.abs(p) <= L && Math.abs(o) <= W) putPx(px, w, h, Math.round(x) + q, Math.round(y) + e, shade(o < -W * 0.2 ? mix(c, 0xffffff, 0.3) : c)); }
      if (i % 4 === 0 && Math.sin(t * 5 + i) > 0) rect(px, w, h, Math.round(x), Math.round(y), z === 1 ? 2 : 1, z === 1 ? 2 : 1, shade(i % 8 ? 0xff5a7a : 0xd8ff7a));
    }
    return;
  }
  if (k === 'legacy') {
    // a long dragon on its way round the world, wings beating slowly
    const N = 26, big = r > 40 ? 3 : r > 20 ? 2 : 1, a0 = t * 0.34, flap = Math.sin(t * 5);
    for (let i = N - 1; i >= 0; i--) {
      const a = a0 - i * 0.05, wave = Math.sin(t * 3 - i * 0.55) * r * 0.035;
      if (Math.sin(a) > 0 !== front) continue;
      const [x, y0] = at(a, r * 1.46), y = y0 + wave, s = i === 0 ? big + 2 : Math.max(1, Math.round(big + 1 - (i / N) * big)), X = Math.round(x), Y = Math.round(y), c = front ? (i & 1 ? 0xe04848 : 0xc03040) : 0x7a2c4c;
      rect(px, w, h, X - (s >> 1), Y - (s >> 1), s, s, shade(c));
      if (r > 20 && i === 7) for (let q = 1; q < 6 + big * 2; q++) for (const e of [-1, 1]) for (let b = 0; b < Math.max(1, 5 - q * 0.4); b++) putPx(px, w, h, X + b - Math.round(q * 0.5), Y + e * q - (e < 0 ? 1 : -1) * Math.round(flap * q * 0.4), shade(b ? 0xff8a5a : 0x9a2438));
      if (i === 0 && r > 20) { putPx(px, w, h, X, Y - 1, rgb(0xffe070)); rect(px, w, h, X - 2, Y - (s >> 1) - 2, 1, 2, shade(0xffe0b0)); rect(px, w, h, X + 1, Y - (s >> 1) - 2, 1, 2, shade(0xffe0b0)); }
    }
    return;
  }
  // a small moon with a clock's face, stopped at midnight
  const a = t * 0.3 + 0.6;
  if (Math.sin(a) > 0 !== front) return;
  const [mx, my] = at(a, r * 1.6), m = Math.max(2, Math.round(r * 0.15)), X = Math.round(mx), Y = Math.round(my);
  for (let j = -m; j <= m; j++)
    for (let i = -m; i <= m; i++) {
      const d = Math.hypot(i, j);
      if (d > m + 0.3) continue;
      const hand = m > 4 && i === 0 && j <= 0 && j > -m + 2, mark = m > 6 && (i === 0 || j === 0) && Math.round(d) === m - 2;
      putPx(px, w, h, X + i, Y + j, shade(hand || mark ? 0x3a2e6a : d > m - 0.8 ? 0x9a8ae0 : i + j > m * 0.5 ? 0xb8aef0 : 0xe8e2ff));
    }
}

/** one planet; `dim` 0..1 darkens it (a world that is still closed) */
export function drawPlanet(px: Uint32Array, w: number, h: number, k: Key, cx: number, cy: number, r: number, rot: number, t: number, dim = 0, pins: Pin[] = []) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  const { row, lon, sun } = ballOf(r), { c, lit, cloud } = skinOf(k), n = r * 2, halo = HALO[k];
  if (cx + r * 1.7 < 0 || cx - r * 1.7 > w) return;
  ring(px, w, h, k, cx, cy, r, t, false, dim);
  // a thin glow of air round the ball, in dithered steps
  if (r > 14) {
    const R = Math.round(r * 1.14);
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const d = Math.hypot(i + 0.5, j + 0.5);
        if (d < r - 1 || d > R) continue;
        const side = ((i * LX + j * LY) / d + 1) / 2, f = (1 - (d - r) / (R - r)) * (0.25 + side * 0.75) * (1 - dim * 0.8);
        if (f > dith(cx + i, cy + j) * 1.15) putPx(px, w, h, cx + i, cy + j, rgb(mix(halo, 0x0a0818, 0.35 + (1 - f) * 0.4)));
      }
  }
  const turn = (rot / TAU) * TW, drift = turn + t * 1.6;
  for (let j = 0; j < n; j++) {
    const y = cy - r + j;
    if (y < 0 || y >= h) continue;
    for (let i = 0; i < n; i++) {
      const x = cx - r + i, q = j * n + i;
      if (row[q] < 0 || x < 0 || x >= w) continue;
      const m = row[q] * TW + ((((Math.floor(lon[q] + turn) % TW) + TW) % TW) | 0);
      let col = c[m], own = lit[m] / 255;
      if (cloud) {
        const cm = row[q] * TW + ((((Math.floor(lon[q] + drift) % TW) + TW) % TW) | 0);
        if (cloud[cm] / 255 > 0.25 + dith(x, y) * 0.6) {
          col = k === 'heaven' ? 0xfff6ec : k === 'ruin' ? 0xb49ac0 : k === 'legacy' ? 0xffffff : 0xcfc8f4;
          own = 0;
        }
      }
      // light in five flat steps, dithered where they meet
      const s = Math.max(0, Math.min(4, Math.floor((sun[q] * 0.95 + 0.28) * 4.2 + (dith(x, y) - 0.5) * 0.7)));
      const L = Math.max([0.16, 0.34, 0.6, 0.86, 1.08][s], own * 0.95) * (1 - dim * 0.72);
      const R = Math.min(255, ((col >> 16) & 255) * L + 8), G = Math.min(255, ((col >> 8) & 255) * L + 5), B = Math.min(255, (col & 255) * L + 20);
      px[y * w + x] = (0xff000000 | (B << 16) | (G << 8) | R) >>> 0;
    }
  }
  // the stages, as marks on the ground
  const ct = Math.cos(-TILT), st = Math.sin(-TILT);
  for (const p of pins) {
    const a = p.lon - rot, cl = Math.cos(p.lat), X = Math.sin(a) * cl, Y = Math.sin(p.lat), z = Math.cos(a) * cl;
    if (z < 0.12) continue;
    const x = Math.round(cx + (X * ct - Y * st) * r), y = Math.round(cy + (X * st + Y * ct) * r), on = p.state === 'on', col = rgb(p.state === 'shut' ? 0x6a6488 : p.color);
    const s = on ? 3 : 2;
    for (let j = -s - 1; j <= s + 1; j++) for (let i = -s - 1; i <= s + 1; i++) if (Math.abs(i) + Math.abs(j) <= s + 1) putPx(px, w, h, x + i, y + j, Math.abs(i) + Math.abs(j) <= s ? col : 0xff140a10);
    if (on) {
      putPx(px, w, h, x, y, 0xffffffff);
      // a square ring that keeps widening
      const f = (t * 0.9) % 1, R = Math.round(5 + f * 9);
      if (f < 0.85) for (let i = -R; i <= R; i++) for (const [u, v] of [[i, -R], [i, R], [-R, i], [R, i]]) if (Math.abs(i) > R * 0.35 && dith(x + u, y + v) > f) putPx(px, w, h, x + u, y + v, col);
    }
  }
  ring(px, w, h, k, cx, cy, r, t, true, dim);
}

// ---------------- the skies ----------------
const backs = new Map<string, Uint32Array>();
/** the still part of a sky */
function backOf(k: Key, w: number, h: number) {
  const id = `${k}|${w}|${h}`, had = backs.get(id);
  if (had) return had;
  const px = new Uint32Array(w * h), H = h * 0.74;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = dith(x, y);
      let c: number;
      if (k === 'classic') {
        const ramp = [0x07060f, 0x0b0918, 0x110d26, 0x191236], f = y / h + (fbm(x / 70, y / 46, 2) - 0.5) * 1.5;
        c = ramp[Math.max(0, Math.min(3, Math.floor(f * 3 + d)))];
        const neb = fbm(x / 58 + 4, y / 30 + x / 160, 9);
        if (neb > 0.58 + d * 0.13) c = mix(c, neb > 0.69 ? 0x5a3f9a : 0x33287a, 0.5);
      } else if (k === 'heaven') {
        // dusk from deep blue down to gold, and a floor of heaped cloud
        const ramp = [0x141c50, 0x1e2a6a, 0x34388a, 0x5c4a9a, 0x9a62a0, 0xd88498, 0xffb890], f = y / h;
        c = ramp[Math.max(0, Math.min(6, Math.floor(f ** 1.25 * 7 + d * 0.9 - 0.2)))];
        const ray = Math.atan2(y - h * 0.41, x - w / 2), beam = Math.sin(ray * 12) > 0.35 && y < h * 0.82;
        if (beam) c = mix(c, 0xffd8a0, 0.07 + (Math.floor(d * 3) / 3) * 0.06);
        for (let i = 0; i < 4; i++) {
          const L = 30 + i * 16, top = h * (0.7 + i * 0.08) - Math.abs(Math.sin(x / L + i * 1.7)) * (9 + i * 3) - Math.abs(Math.sin(x / (L * 0.43) + i)) * 5;
          if (y > top) c = y < top + 1.5 ? [0xffe8d0, 0xf0b8b8, 0xc088b0, 0x9068a0][i] : mix([0xb06a9c, 0x94588e, 0x6c4684, 0x4c3874][i], [0x6e4888, 0x583c7c, 0x40306c, 0x2c2458][i], Math.max(0, Math.min(1, Math.floor((y - top) / (h * 0.13) * 4 + d) / 4)));
        }
      } else if (k === 'ruin') {
        // a sick dawn behind towers with their tops gone, some of them leaning on the next
        const ramp = [0x161230, 0x261a44, 0x40244e, 0x683250, 0x9c4852, 0xd87858, 0xf8bc78], f = y / h;
        c = ramp[Math.max(0, Math.min(6, Math.floor(f ** 1.25 * 8 + d * 0.9 - 0.3)))];
        const sm = fbm(x / 48 + 7, y / 20 + x / 90, 21);
        if (sm > 0.55 + d * 0.08 && y < h * 0.8) c = mix(c, sm > 0.66 ? 0x2a2040 : 0x54304c, 0.55);
        for (let i = 0; i < 3; i++) {
          const W = [17, 24, 34][i], lean = (y - h) * (hash(Math.floor((x + i * 11) / W), i, 31) - 0.5) * 0.16, X = x + i * 11 + lean, n = Math.floor(X / W), u = X - n * W, H = h * ([0.5, 0.62, 0.76][i] + hash(n, i, 32) * 0.2), bite = Math.abs(((u * 7 + n * 13) % 11) - 5) * (0.6 + i * 0.5) + (hash(Math.floor(u / 3), n, 33) > 0.6 ? 5 : 0), wall = u < W * (0.72 + hash(n, i, 34) * 0.24);
          if (!wall || y < H + bite) continue;
          const base = [0x6a3a58, 0x44284c, 0x221a38][i], win = u > 2 && Math.floor(u) % 4 < 2 && Math.floor(y - H) % 6 < 3 && y > H + bite + 4, r = hash(Math.floor(u / 4) + n * 9, Math.floor((y - H) / 6), 35 + i);
          c = u < 1.2 ? mix(base, 0xffb48a, 0.35) : win ? (r > 0.95 ? 0xffd080 : r > 0.91 ? 0xff6a90 : mix(base, 0x100c20, 0.5)) : base;
          // it has climbed the nearest ones
          if (i === 2 && y > H + bite + 10 && Math.abs(noise(x / 9, y / 13, 41) - 0.5) < 0.035) c = 0xd84a84;
        }
      } else if (k === 'legacy') {
        // a clear morning over blue hills, the nearest already green, and a castle on the last of them
        const ramp = [0x123a78, 0x1a549a, 0x2a76bc, 0x4a9cd4, 0x7ec4e4, 0xbce4e8, 0xfff0c4], f = y / h;
        c = ramp[Math.max(0, Math.min(6, Math.floor(f ** 1.1 * 8.6 + d * 0.9 - 0.3)))];
        const cl = fbm(x / 60 + 3, y / 17, 14);
        if (cl > 0.56 + d * 0.05 && y < h * 0.7) c = mix(c, cl > 0.63 ? 0xffffff : 0xd8ecf8, 0.4 + f * 0.4);
        for (let i = 0; i < 4; i++) {
          const top = h * (0.72 + i * 0.075) - (fbm(x / (74 - i * 9) + i * 9, 3, i) - 0.5) * h * (0.3 - i * 0.03);
          const cx = w * 0.84, X = Math.round(x - cx), T = i === 0 ? h * 0.7 - (Math.abs(X) < 3 ? 26 : Math.abs(Math.abs(X) - 9) < 3 ? 17 : Math.abs(X) < 12 ? 9 + ((X + 20) % 4 < 2 ? 2 : 0) : -99) : 1e9;
          if (i === 0 && y > T && y < top + 4) c = Math.abs(X) < 2 && y > T + 5 && y < T + 9 ? 0xff5a6a : 0x3a4a88;
          if (y > top) c = y < top + 1.4 ? [0x8ab8dc, 0x7ac8b0, 0x9ce080, 0xd0f088][i] : mix([0x5a90c4, 0x48a08c, 0x4c9c54, 0x3c8440][i], [0x3a6aa8, 0x2c7a74, 0x2c7444, 0x1c5434][i], Math.max(0, Math.min(1, Math.floor((y - top) / (h * 0.12) * 4 + d) / 4)));
        }
      } else if (y < H) {
        const ramp = [0x0a0720, 0x120a30, 0x1f0e46, 0x34125a, 0x561868, 0x7c1f6c];
        c = ramp[Math.max(0, Math.min(5, Math.floor((y / H) ** 1.5 * 5.3 + d * 0.9)))];
        // a sun cut into stripes, going down behind the planet
        const R = h * 0.4, sy = H - h * 0.1, q = Math.hypot(x - w / 2, y - sy), cut = y > sy - R * 0.25 && (y - Math.round(sy - R * 0.25)) % 7 < 1 + (y - sy + R * 0.25) / R * 4;
        if (q < R && !cut) c = mix(0xffc45a, 0xf0307a, Math.max(0, Math.min(1, Math.floor(((y - sy + R) / R) * 5 + d) / 5)));
      } else c = [0x1a0a38, 0x12082a, 0x0c061e][Math.min(2, Math.floor(((y - H) / (h - H)) * 2.4 + d * 0.8))];
      px[y * w + x] = rgb(c);
    }
  backs.set(id, px);
  if (backs.size > 6) backs.delete(backs.keys().next().value!);
  return px;
}
const T4 = [[0, 0, 1, 0, 2, 0, 3, 0], [0, 0, 1, 0, 0, 1, 1, 1], [0, 0, 1, 0, 2, 0, 1, 1], [0, 0, 0, 1, 0, 2, 1, 2], [1, 0, 2, 0, 0, 1, 1, 1]];

function drawSky(px: Uint32Array, w: number, h: number, k: Key, t: number) {
  px.set(backOf(k, w, h));
  const n = Math.round((w * h) / 620), H = Math.round(h * 0.74);
  if (k === 'heaven') {
    // stars over the dusk, and motes of light going up through it
    for (let i = 0; i < n; i++) {
      const b = hash(i, 3), x = Math.floor(hash(i, 1) * w);
      if (i % 3) {
        const y = Math.floor(hash(i, 2) * h * 0.55), tw = Math.sin(t * (0.8 + b * 2) + i) * 0.5 + 0.5;
        if (tw > 0.25) putPx(px, w, h, x, y, rgb(mix(0x34388a, 0xffffff, 0.2 + tw * 0.7 * (1 - y / (h * 0.75)))));
        if (b > 0.94 && tw > 0.5) for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) putPx(px, w, h, x + a, y + e, rgb(0x8a88d8));
      } else {
        const y = Math.round(h - ((hash(i, 2) * h + t * (4 + b * 8)) % h));
        if (Math.sin(t * 2 + i) > -0.3) putPx(px, w, h, Math.round(x + Math.sin(t * 0.6 + i) * 5), y, rgb(b > 0.5 ? 0xffe8b8 : 0xffffff));
      }
    }
    return;
  }
  if (k === 'ruin') {
    // ash coming down slantwise, embers and spores going up, a searchlight that nobody holds
    for (let i = 0; i < n * 0.8; i++) { const b = hash(i, 3), x = Math.floor((((hash(i, 1) * w - t * (9 + b * 14)) % w) + w) % w), y = Math.floor((hash(i, 2) * h + t * (5 + b * 7)) % h); putPx(px, w, h, x, y, rgb(b > 0.6 ? 0xc8b0b8 : 0x8a7488)); }
    for (let i = 0; i < n * 0.3; i++) { const b = hash(i, 13), y = Math.round(h - ((hash(i, 12) * h + t * (7 + b * 9)) % h)), x = Math.round(hash(i, 11) * w + Math.sin(t * 0.8 + i) * 7); if (Math.sin(t * 3 + i) > -0.4) rect(px, w, h, x, y, b > 0.8 ? 2 : 1, b > 0.8 ? 2 : 1, rgb(i % 3 ? 0xff8a9a : 0xd8f07a)); }
    return;
  }
  if (k === 'legacy') {
    // birds in loose lines, and down from the meadows
    for (let q = 0; q < 3; q++) for (let i = 0; i < 5; i++) {
      const x = Math.round((((hash(q, 21) * w + t * (7 + q * 2)) % (w + 60)) + w + 60) % (w + 60)) - 30 - Math.abs(i - 2) * 5, y = Math.round(h * (0.14 + q * 0.11) + (i - 2) * 4 + Math.sin(t + q) * 3), up = Math.sin(t * 6 + i + q * 2) > 0 ? 1 : 0, c = rgb(0x1c3c6c);
      putPx(px, w, h, x, y, c); for (const e of [-1, 1]) { putPx(px, w, h, x + e, y - up, c); putPx(px, w, h, x + e * 2, y - up * 2 + (up ? 0 : 1), c); }
    }
    for (let i = 0; i < n / 5; i++) putPx(px, w, h, Math.floor((hash(i, 1) * w + t * (5 + (i % 5) * 2)) % w), Math.floor((hash(i, 2) * h + Math.sin(t * 0.7 + i) * 8 + h) % h), rgb(i % 3 ? 0xffffff : 0xfff0b0));
    return;
  }
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, 1) * w), y = Math.floor(hash(i, 2) * (k === 'arcade' ? H * 0.72 : h)), b = hash(i, 3), tw = Math.sin(t * (0.8 + b * 2) + i) * 0.5 + 0.5;
    if (k === 'classic') {
      const c = rgb(mix(0x2a2450, b > 0.8 ? 0xffe8c0 : 0xd8d0ff, 0.25 + tw * 0.6 * (0.4 + b * 0.6)));
      putPx(px, w, h, x, y, c);
      if (b > 0.93 && tw > 0.45) for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) putPx(px, w, h, x + a, y + e, rgb(0x6a60a8));
    } else if (tw > 0.35) rect(px, w, h, x, y, b > 0.85 ? 2 : 1, b > 0.85 ? 2 : 1, rgb(mix(0x2a1450, [0x8ff3ff, 0xff8ad8, 0xffffff][i % 3], 0.3 + tw * 0.4)));
  }
  if (k === 'classic') {
    // now and then something falls
    const f = (t * 0.16) % 1, q = Math.floor(t * 0.16);
    if (f < 0.12) {
      const s = f / 0.12, x = hash(q, 5) * w * 0.7 + s * 90, y = hash(q, 6) * h * 0.35 + s * 38;
      for (let i = 0; i < 16; i++) putPx(px, w, h, Math.round(x - i * 1.6), Math.round(y - i * 0.68), rgb(mix(0xffffff, 0x2a2450, i / 16)));
    }
    return;
  }
  // blocks sinking slowly through the sky, far off
  for (let i = 0; i < 9; i++) {
    const s = 3 + (i % 3), side = i % 2 ? 0.72 + hash(i, 7) * 0.26 : hash(i, 7) * 0.24, sp = 5 + s * 2, x = Math.round(side * w), y = Math.floor(((hash(i, 8) * H + t * sp) % (H + 40)) / s) * s - 24;
    const c = [0x38d8f0, 0xffc83a, 0xff4ac8, 0x4ae07a, 0xb45cf0][i % 5], b = T4[i % 5];
    for (let j = 0; j < 8; j += 2) if (y + b[j + 1] * s + s <= H) {
      rect(px, w, h, x + b[j] * s, y + b[j + 1] * s, s, s, rgb(mix(0x1a0c40, c, 0.18 + s * 0.05)));
      rect(px, w, h, x + b[j] * s, y + b[j + 1] * s, s, 1, rgb(mix(0x1a0c40, c, 0.5)));
    }
  }
  // the floor of light runs towards you
  const line = (f: number) => rgb(mix(0x2a0f50, 0xff4ac8, f));
  for (let i = 0; i < 9; i++) {
    const z = (i + ((t * 0.7) % 1)) / 9, y = H + Math.round(z ** 2.4 * (h - H));
    for (let x = 0; x < w; x++) putPx(px, w, h, x, y, line(0.2 + z * 0.55));
  }
  for (let y = H; y < h; y++) {
    const z = (y - H) / (h - H), sp = 9 + z * 46;
    for (let i = -Math.ceil(w / 2 / sp); i <= Math.ceil(w / 2 / sp); i++) putPx(px, w, h, Math.round(w / 2 + i * sp), y, line(0.15 + z * 0.5));
  }
  for (let x = 0; x < w; x++) putPx(px, w, h, x, H, rgb(0xff8ad8));
}

// ---------------- on the page ----------------
const locked = (cv: HTMLCanvasElement, tick: (t: number, dt: number) => void, fail?: (e: unknown) => void) => {
  let last = 0, seen = false, dead = false;
  const f = (now: number) => {
    if (dead || (seen && !cv.isConnected)) return;
    if (cv.isConnected) seen = true;
    requestAnimationFrame(f);
    // thirty pictures a second are plenty for something this slow
    if (now - last < 30) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    try {
      tick(now / 1000, dt);
    } catch (e) {
      // a picture that can't be drawn must not take the buttons round it along
      dead = true;
      fail?.(e);
    }
  };
  requestAnimationFrame(f);
};

/** a small turning planet for a button or a list */
export function miniPlanet(k: Key, size: number, dim = 0) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(size * 1.5);
  cv.height = size;
  cv.className = 'mini-planet';
  const ctx = cv.getContext('2d')!, img = ctx.createImageData(cv.width, cv.height), px = new Uint32Array(img.data.buffer);
  const r = Math.round(size * 0.4);
  locked(cv, (t) => {
    px.fill(0);
    drawPlanet(px, cv.width, cv.height, k, cv.width / 2, size / 2, r, t * 0.4, t, dim);
    ctx.putImageData(img, 0, 0);
  });
  return cv;
}

export interface PlanetView {
  /** travel to world i, coming from the right (1) or the left (-1) */
  go(i: number, way: number): void;
  /** the marks of the world in sight; the picked one is turned to the front */
  pins(list: Pin[], pick: number): void;
}
/** the whole screen: sky, planet, and the way from one to the next; `fail` hears of it when it can't be drawn */
export function mountPlanets(cv: HTMLCanvasElement, first: number, shut: (i: number) => boolean, fail: (e: unknown) => void): PlanetView {
  const N = REALMS.length, ctx = cv.getContext('2d')!;
  let img: ImageData | null = null, px = new Uint32Array(0), px2 = new Uint32Array(0), goal = first, p = first, rot = 0, turn = 0, marks: Pin[] = [];
  const mod = (i: number) => ((i % N) + N) % N;
  const fit = () => {
    const b = cv.getBoundingClientRect(), s = Math.max(2, Math.round(b.height / 230)), w = Math.max(64, Math.ceil(b.width / s)), h = Math.max(64, Math.ceil(b.height / s));
    if (img && img.width === w && img.height === h) return;
    cv.width = w;
    cv.height = h;
    img = ctx.createImageData(w, h);
    px = new Uint32Array(img.data.buffer);
    px2 = new Uint32Array(w * h);
  };
  locked(cv, (t, dt) => {
    fit();
    const w = img!.width, h = img!.height, r = Math.round(Math.min(h * 0.27, w * 0.2)), cy = h * 0.41;
    p += (goal - p) * Math.min(1, dt * 5.5);
    if (Math.abs(goal - p) < 0.002) p = goal;
    const step = turn * Math.min(1, dt * 4);
    turn -= step;
    rot += step + dt * 0.16;
    const a = Math.floor(p), f = p - a;
    drawSky(px, w, h, REALMS[mod(a)].key, t);
    if (f > 0) {
      // the next sky takes over in a ragged edge of pixels
      drawSky(px2, w, h, REALMS[mod(a + 1)].key, t);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (x / w - 1 + f * 1.5 > dith(x >> 1, y >> 1) * 0.5) px[i] = px2[i];
    }
    for (const i of f > 0 ? [a, a + 1] : [a]) drawPlanet(px, w, h, REALMS[mod(i)].key, w / 2 + (i - p) * w * 0.95, cy, r, rot, t, shut(mod(i)) ? 0.75 : 0, i === goal && f === 0 ? marks : []);
    ctx.putImageData(img!, 0, 0);
  }, fail);
  return {
    go(i, way) {
      const from = mod(goal);
      goal += way > 0 ? mod(i - from) : -mod(from - i);
      marks = [];
    },
    pins(list, pick) {
      marks = list;
      const q = list[pick];
      if (!q) return;
      let d = (q.lon - rot + 0.25) % TAU;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      turn = d;
    },
  };
}
