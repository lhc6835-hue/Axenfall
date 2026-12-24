// What every world's floor is made from: noise with no visible repeat, broken sheets, laid slabs.

export const S = 64;
export const DEEP = 256;

export interface Chunk {
  /** colour in the low 24 bits, how the light takes the spot in the top 8 (each floor reads it its own way) */
  px: Uint32Array;
  /** pixels that light runs along: index, phase */
  vein: Uint16Array;
  phase: Float32Array;
  /** single spots that glint or spark: x, y, phase */
  grain: number[];
  /** small coloured lamps on a string: x, y, number */
  lamps?: number[];
}

// ---------------- noise ----------------
export const h32 = (x: number, y: number, s: number) => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(s, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};
export const rnd = (x: number, y: number, s: number) => h32(x, y, s) / 4294967296;
const GX = [1, 0.7071, 0, -0.7071, -1, -0.7071, 0, 0.7071], GY = [0, 0.7071, 1, 0.7071, 0, -0.7071, -1, -0.7071];

/** gradient noise, about -0.7..0.7; `wrap` makes it repeat every that many cells */
export function noise(x: number, y: number, s: number, wrap = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const m = (v: number) => (wrap ? ((v % wrap) + wrap) % wrap : v);
  const x0 = m(ix), x1 = m(ix + 1), y0 = m(iy), y1 = m(iy + 1);
  const a = h32(x0, y0, s) & 7, b = h32(x1, y0, s) & 7, c = h32(x0, y1, s) & 7, d = h32(x1, y1, s) & 7;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const p = GX[a] * fx + GY[a] * fy, q = GX[b] * (fx - 1) + GY[b] * fy;
  const r = GX[c] * fx + GY[c] * (fy - 1), t = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  const top = p + (q - p) * u;
  return top + (r + (t - r) * u - top) * v;
}
export const step = (v: number, a: number, b: number) => {
  const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  return t * t * (3 - 2 * t);
};

// ---------------- broken sheets ----------------
/** result of the last plate() call: distance to the edge, the edge's own number, which side of it, how it faces the light, the piece's number */
export let eD = 0, eId = 0, eSide = 0, eLit = 0, eCell = 0;
/** which broken piece this is, how far its nearest edge lies, and which edge that is */
export function plate(x: number, y: number, seed: number) {
  const cx = Math.floor(x), cy = Math.floor(y);
  let best = 1e9, bx = 0, by = 0, bi = 0, bj = 0;
  for (let j = cy - 1; j <= cy + 1; j++)
    for (let i = cx - 1; i <= cx + 1; i++) {
      const px = i + 0.08 + rnd(i, j, seed) * 0.84 - x, py = j + 0.08 + rnd(i, j, seed + 1) * 0.84 - y, d = px * px + py * py;
      if (d < best) { best = d; bx = px; by = py; bi = i; bj = j; }
    }
  let ed = 1e9, ei = 0, ej = 0, nx = 0, ny = 0;
  for (let j = bj - 2; j <= bj + 2; j++)
    for (let i = bi - 2; i <= bi + 2; i++) {
      if (i === bi && j === bj) continue;
      const px = i + 0.08 + rnd(i, j, seed) * 0.84 - x, py = j + 0.08 + rnd(i, j, seed + 1) * 0.84 - y;
      const dx = px - bx, dy = py - by, l = Math.sqrt(dx * dx + dy * dy) || 1;
      const d = ((bx + px) * dx + (by + py) * dy) / (2 * l);
      if (d < ed) { ed = d; ei = i; ej = j; nx = dx / l; ny = dy / l; }
    }
  const a = h32(bi, bj, seed + 2), b = h32(ei, ej, seed + 2);
  eD = ed;
  eCell = a / 4294967296;
  // the same number from either side of the edge
  eId = ((a ^ b) >>> 0) / 4294967296;
  eSide = a < b ? 1 : 0;
  eLit = nx * 0.6 + ny * 0.8;
}

// ---------------- laid slabs ----------------
/** result of the last slab() call: distance to the edge, 1 where that edge faces the light, the slab's number, place in it and its size */
export let sD = 0, sLit = 0, sKey = 0, sU = 0, sV = 0, sW = 0, sH = 0;
/** uneven paving without a repeat: courses of differing height, cut into stones, some of them cut again */
export function slab(x: number, y: number, seed: number, W: number, H: number) {
  const row = (j: number) => Math.round(j * H + (rnd(j, 5, seed) - 0.5) * H * 0.36);
  let j = Math.floor(y / H);
  if (y < row(j)) j--;
  else if (y >= row(j + 1)) j++;
  const off = rnd(j, 6, seed) * W, col = (i: number) => Math.round(off + i * W + (rnd(i, j, seed + 1) - 0.5) * W * 0.5);
  let i = Math.floor((x - off) / W);
  if (x < col(i)) i--;
  else if (x >= col(i + 1)) i++;
  let x0 = col(i), x1 = col(i + 1), y0 = row(j), y1 = row(j + 1), key = h32(i, j, seed + 2);
  for (let q = 0; q < 3; q++) {
    const w = x1 - x0, h = y1 - y0, r = rnd(key, q, seed + 3);
    if (r < 0.26 || Math.max(w, h) < 34) break;
    const f = 0.34 + rnd(key, q, seed + 4) * 0.32;
    if (w * (0.75 + rnd(key, q, seed + 5) * 0.5) > h) {
      const m = Math.round(x0 + w * f);
      if (x < m) { x1 = m; key = h32(key, 1, q); } else { x0 = m; key = h32(key, 2, q); }
    } else {
      const m = Math.round(y0 + h * f);
      if (y < m) { y1 = m; key = h32(key, 3, q); } else { y0 = m; key = h32(key, 4, q); }
    }
  }
  sU = x - x0;
  sV = y - y0;
  sW = x1 - x0;
  sH = y1 - y0;
  sKey = key;
  const near = Math.min(sU, sV), far = Math.min(x1 - x, y1 - y);
  sD = Math.min(near, far);
  sLit = near < far ? 1 : 0;
}

// ---------------- packing ----------------
const c8 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const pack = (r: number, g: number, b: number, a: number) => ((c8(a) << 24) | (c8(r) << 16) | (c8(g) << 8) | c8(b)) >>> 0;
export function toChunk(px: Uint32Array, veins: number[], grain: number[]): Chunk {
  const n = veins.length / 2, vein = new Uint16Array(n), phase = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    vein[i] = veins[i * 2];
    phase[i] = veins[i * 2 + 1];
  }
  return { px, vein, phase, grain };
}
/** signed distance in pixels to a line that wanders without end, 99 where it is far off */
export function wander(x: number, y: number, seed: number, s: number) {
  const f = (a: number, b: number) => noise(a / s, b / (s * 0.8), seed) + 0.12 * noise(a / (s * 0.3), b / (s * 0.3), seed + 1), v = f(x, y);
  if (Math.abs(v) > 0.12) return 99;
  const gx = f(x + 1, y) - v, gy = f(x, y + 1) - v;
  return v / Math.max(0.0022, Math.hypot(gx, gy));
}
/** one lamp to every short stretch of such a line, for the square that starts at (X, Y) */
export function strung(X: number, Y: number, seed: number, s: number, gap: number, side: number) {
  const out: number[] = [];
  for (let j = Math.ceil(Y / gap); j * gap < Y + S; j++)
    for (let i = Math.ceil(X / gap); i * gap < X + S; i++) {
      let best = 1.2, bx = 0, by = 0;
      for (let v = 1; v < gap; v += 2)
        for (let u = 1; u < gap; u += 2) {
          const d = Math.abs(wander(i * gap + u, j * gap + v, seed, s));
          if (d < best) (best = d), (bx = i * gap + u), (by = j * gap + v);
        }
      if (best < 1.2) out.push(bx, by + (rnd(i, j, seed + 2) > 0.5 ? side : -side), Math.floor(rnd(i, j, seed + 3) * 1000));
    }
  return out;
}
/** how much of a pixel a stroke of half-width w covers at distance d */
export const ln = (d: number, w: number) => Math.max(0, Math.min(1, w + 0.5 - Math.abs(d)));
