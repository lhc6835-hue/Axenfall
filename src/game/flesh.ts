// One body out of many parts. Limbs, lumps, bones and plates are not laid on top of each other here: each is melted into what
// is already there, so that a shoulder swells out of a back and a claw grows out of a finger. Only when all of it stands is it
// painted: one light over the whole, one line round the whole, and inside it the grain of whatever each spot is made of.
//   mass(g, tone, (F) => { F.tube(...); F.blob(...); F.gash(...); });
import { mix } from '../engine/math';
import type { Gfx } from '../engine/gfx';
import { carry, type Gap } from './supple';

export type Pt = [number, number];
export type Tone = (n: number) => number;
/** what a part is made of */
export const SKIN = 0, MEAT = 1, BONE = 2, SHELL = 3, METAL = 4, CRUST = 5, GEL = 6, CLOTH = 7, PLAIN = 8, SCALE = 9;
export interface Part {
  m?: number;
  /** how far it runs into its neighbours */
  k?: number;
  /** 1: past its root (a lump: all of it) it lies over what is behind it, and throws a little shade there */
  over?: number;
  /** how long that root is */
  root?: number;
  /** 0 flat .. 1 round */
  round?: number;
  /** light in the cracks of a crust, or the fold colour */
  lit?: number;
  /** 0..1 how brightly the cracks burn */
  hot?: number;
}

const EMPTY = -1e6, LINE = 1.75;
/** how far outside a part still matters, when it melts over k */
const reachOf = (k: number) => Math.max(3.4, k * 0.5 + 2);
/** on every row, from where to where the part being laid has touched */
let rowA = new Int16Array(0), rowB = new Int16Array(0);
let N = 0, W = 0, H = 0;
/** sixteen numbers to a pixel, side by side: 0 depth, 1-2 which way it faces, 3-5 colour, 6-7 where along and across its part, 8 shade, 9 heat, 10 what it is made of; 11-15 the part being laid */
let buf = new Float32Array(0);
/** colours that burn in the cracks: kept by number */
const lits: number[] = [];
function size(w: number, h: number) {
  if (w === W && h === H) return;
  W = w; H = h; rowA = new Int16Array(h).fill(9999); rowB = new Int16Array(h).fill(-1);
  if (w * h > N) { N = w * h; buf = new Float32Array(N * 16); }
  for (let i = 0; i < N * 16; i += 16) buf[i] = buf[i + 11] = EMPTY;
}

// a lattice of chance, smoothed: the blotches and the grain
const Z = 64, lattice = new Float32Array(Z * Z), CELLX = new Float32Array(Z * Z), CELLY = new Float32Array(Z * Z);
{ let s = 1234567; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < Z * Z; i++) { lattice[i] = r(); CELLX[i] = r(); CELLY[i] = r(); } }
function noise(x: number, y: number) {
  const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, i = a & 63, j = (b & 63) * Z, i1 = (a + 1) & 63, j1 = ((b + 1) & 63) * Z, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v);
  const p = lattice[j + i], q = lattice[j1 + i];
  return p + (lattice[j + i1] - p) * f + (q + (lattice[j1 + i1] - q) * f - p - (lattice[j + i1] - p) * f) * g;
}
/** how far from the crack between two plates of a crust, and which plate */
let plateId = 0;
function crack(x: number, y: number) {
  const a = Math.floor(x), b = Math.floor(y); let d1 = 9, d2 = 9;
  for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const n = (j & 63) * Z + (i & 63), dx = i + 0.12 + CELLX[n] * 0.76 - x, dy = j + 0.12 + CELLY[n] * 0.76 - y, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; plateId = lattice[n]; } else if (d < d2) d2 = d; }
  return Math.sqrt(d2) - Math.sqrt(d1);
}

/** whose body it is, which of its pieces (id), and a word that changes whenever its pose starts anew: then it goes over softly */
export interface Whose { e: object; id?: number; key: string; t: number; x: number; y: number }
interface Rec { s: number; g: Gap; /** how far it has grown, when it was not there before */ up: number }
interface Memo { t: number; key: string; x: number; y: number; parts: Rec[] }
const memos = new WeakMap<object, Map<number, Memo>>();

export class Flesh {
  private memo: Memo | null = null; private was: Memo | null = null; private at = 0; private fresh = false; private dt = 0; private dx = 0; private dy = 0; private up = 1;
  own(w: Whose) {
    let m = memos.get(w.e); if (!m) memos.set(w.e, (m = new Map())); const o = m.get(w.id ?? 0), gap = o ? w.t - o.t : 9;
    this.memo = { t: w.t, key: w.key, x: w.x, y: w.y, parts: [] }; this.at = 0; m.set(w.id ?? 0, this.memo);
    this.was = o && gap >= 0 && gap < 0.4 ? o : null; if (!this.was || !o) return;
    this.dt = Math.min(gap, 0.05); this.fresh = o.key !== w.key;
    // it has been put down somewhere else: the pose comes along
    const far = Math.hypot(w.x - o.x, w.y - o.y) > 40; this.dx = far ? w.x - o.x : 0; this.dy = far ? w.y - o.y : 0;
  }
  /** where a part is shown, given where it should be */
  private ease(s: number, p: number[]) {
    this.up = 1; if (!this.memo) return;
    let w: Rec | null = null; const L = this.was?.parts;
    if (L) for (let i = this.at; i < L.length && i < this.at + 48; i++) if (L[i].s === s) { w = L[i]; this.at = i + 1; break; }
    const up = w ? Math.min(1, w.up + this.dt * 6) : L && L.length ? 0.25 : 1; this.up = up;
    this.memo.parts.push({ s, up, g: carry(p, w ? w.g : null, this.fresh, this.dt, this.dx, this.dy) });
  }
  private line(kind: number, P: Pt[], R: number[]): [Pt[], number[]] {
    if (!this.memo) return [P, R];
    const f: number[] = []; for (const [x, y] of P) f.push(x, y); this.ease(kind + P.length, f); const u = this.up;
    return [P.map((_, i) => [f[i * 2], f[i * 2 + 1]]), u < 1 ? R.map((n) => n * u) : R];
  }
  private x0 = 1e9; private y0 = 1e9; private x1 = -1; private y1 = -1;
  // the part being laid, before it is melted in
  private a0 = 0; private b0 = 0; private a1 = -1; private b1 = -1;
  constructor(private g: Gfx) { size(g.w, g.h); }

  private box(x0: number, y0: number, x1: number, y1: number) {
    const { ox, oy } = this.g;
    this.a0 = Math.max(0, Math.floor(x0 + ox)); this.b0 = Math.max(0, Math.floor(y0 + oy)); this.a1 = Math.min(W - 1, Math.ceil(x1 + ox)); this.b1 = Math.min(H - 1, Math.ceil(y1 + oy));
  }
  private layTube(P: Pt[], R: number[], pad: number) {
    const A = buf, w0 = W, rA = rowA, rB = rowB;
    const { ox, oy } = this.g, n = P.length - 1;
    let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9, s0 = 0;
    for (let i = 0; i <= n; i++) { const r = R[i] + pad; ax = Math.min(ax, P[i][0] - r); bx = Math.max(bx, P[i][0] + r); ay = Math.min(ay, P[i][1] - r); by = Math.max(by, P[i][1] + r); }
    this.box(ax, ay, bx, by);
    for (let i = 0; i < n; i++) {
      const X = P[i][0] + ox, Y = P[i][1] + oy, dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l2 = dx * dx + dy * dy || 1e-6, L = Math.sqrt(l2), ra = R[i], dr = R[i + 1] - ra, r = Math.max(ra, ra + dr) + pad;
      const x0 = Math.max(this.a0, Math.floor(Math.min(X, X + dx) - r)), x1 = Math.min(this.a1, Math.ceil(Math.max(X, X + dx) + r)), y0 = Math.max(this.b0, Math.floor(Math.min(Y, Y + dy) - r)), y1 = Math.min(this.b1, Math.ceil(Math.max(Y, Y + dy) + r));
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5 - Y; let xa = x0, xb = x1;
        if (dy > 0.5 || dy < -0.5) { const m = X + (dx * py) / dy, z = (r * L) / Math.abs(dy); if (m - z > xa) xa = Math.floor(m - z); if (m + z < xb) xb = Math.ceil(m + z); }
        if (xa > xb) continue; if (xa < rA[y]) rA[y] = xa; if (xb > rB[y]) rB[y] = xb;
        for (let x = xa, j = (y * w0 + xa) * 16; x <= xb; x++, j += 16) {
          const px = x + 0.5 - X; let t = (px * dx + py * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = px - dx * t, ey = py - dy * t, q = ra + dr * t, e2 = ex * ex + ey * ey, z = q + pad; if (e2 > z * z) continue; const e = Math.sqrt(e2), d = q - e;
          if (d > A[j + 11]) { A[j + 11] = d; A[j + 12] = s0 + t * L; A[j + 13] = (dx * ey - dy * ex) / L; const w = q > 0.5 ? 1 / q : 2; A[j + 14] = ex * w; A[j + 15] = ey * w; }
        }
      }
      s0 += L;
    }
    return s0;
  }
  private seen() { this.x0 = Math.min(this.x0, this.a0); this.y0 = Math.min(this.y0, this.b0); this.x1 = Math.max(this.x1, this.a1); this.y1 = Math.max(this.y1, this.b1); }

  /** melt what has been laid into what is there. c0 at its root turns to c1 at its end */
  private melt(c0: number, c1: number, len: number, o: Part) {
    const A = buf, w0 = W, rA = rowA, rB = rowB;
    const m = o.m ?? SKIN, k = o.k ?? 5, over = o.over ?? 0, root = o.root ?? 8, round = o.round ?? 1, hot = o.hot ?? 0; let mm = m; if (o.lit !== undefined) { let z = lits.indexOf(o.lit); if (z < 0) z = lits.push(o.lit) - 1; mm = m + z * 16; }
    const r0 = (c0 >> 16) & 255, g0 = (c0 >> 8) & 255, b0 = c0 & 255, dr = ((c1 >> 16) & 255) - r0, dg = ((c1 >> 8) & 255) - g0, db = (c1 & 255) - b0;
    this.seen();
    for (let y = this.b0; y <= this.b1; y++) { const xa = rA[y], xb = rB[y]; rA[y] = 9999; rB[y] = -1; for (let x = xa, i = (y * w0 + xa) * 16; x <= xb; x++, i += 16) {
      const d = A[i + 11]; if (d === EMPTY) continue; A[i + 11] = EMPTY;
      const u = A[i + 12], t = len > 0 ? u / len : 0, r = r0 + dr * t, gg = g0 + dg * t, b = b0 + db * t, d0 = A[i];
      if (d0 === EMPTY) { A[i] = d; A[i + 1] = A[i + 14] * round; A[i + 2] = A[i + 15] * round; A[i + 3] = r; A[i + 4] = gg; A[i + 5] = b; A[i + 6] = u; A[i + 7] = A[i + 13]; A[i + 10] = mm; A[i + 8] = 0;  A[i + 9] = hot; continue; }
      let s = 0;
      if (over > 0) { if (len > 0) { s = (u - root) / root; s = (s < 0 ? 0 : s > 1 ? 1 : s) * over; } else s = over; }
      const kk = Math.max(0.6, k * (1 - s)); let f = 0.5 + (0.5 * (d - d0)) / kk; f = f < 0 ? 0 : f > 1 ? 1 : f;
      const du = d0 + (d - d0) * f + kk * f * (1 - f);
      if (d > 0) { if (s > 0) f += (1 - f) * s; } else if (s > 0) { if (d0 > 0 && d > -3.4) { const z = s * (1 + d / 3.4) * (A[i + 15] > 0 ? 1 : 0.55); if (z > A[i + 8]) A[i + 8] = z; } f *= 1 - s; }
      A[i] = du > d0 ? du : d0;
      if (f <= 0) continue;
      A[i + 1] += (A[i + 14] * round - A[i + 1]) * f; A[i + 2] += (A[i + 15] * round - A[i + 2]) * f; A[i + 3] += (r - A[i + 3]) * f; A[i + 4] += (gg - A[i + 4]) * f; A[i + 5] += (b - A[i + 5]) * f; A[i + 8] *= 1 - f;
      if (f > 0.5) { A[i + 10] = mm; A[i + 6] = u; A[i + 7] = A[i + 13];  } A[i + 9] += (hot - A[i + 9]) * f;
    } }
  }

  /** a limb through the points P, R thick (half) at each */
  tube(P: Pt[], R: number[], c: number | [number, number], o: Part = {}) { [P, R] = this.line(1000 + (o.m ?? 0) * 100, P, R); const L = this.layTube(P, R, reachOf(o.k ?? 5)); Array.isArray(c) ? this.melt(c[0], c[1], L, o) : this.melt(c, c, L, o); return this; }
  /** a lump: half as wide as rx, half as high as ry, leaning at a */
  blob(x: number, y: number, rx: number, ry: number, a: number, c: number, o: Part = {}) {
    if (this.memo) { const f = [x, y]; this.ease(3000 + (o.m ?? 0) * 100, f); [x, y] = f; rx *= this.up; ry *= this.up; }
    const A = buf, w0 = W, rA = rowA, rB = rowB;
    const pad = reachOf(o.k ?? 5), r = Math.max(rx, ry) + pad, cs = Math.cos(a), sn = Math.sin(a), { ox, oy } = this.g, lo = Math.min(rx, ry);
    this.box(x - r, y - r, x + r, y + r);
    const ea = (rx + pad) * (rx + pad), eb = (ry + pad) * (ry + pad), qa = (cs * cs) / ea + (sn * sn) / eb, qb = cs * sn * (1 / ea - 1 / eb), qc = (sn * sn) / ea + (cs * cs) / eb;
    for (let iy = this.b0; iy <= this.b1; iy++) { const py = iy + 0.5 - oy - y, disc = qb * qb * py * py - qa * (qc * py * py - 1); if (disc < 0) continue; const mid = x + ox - (qb * py) / qa, hw = Math.sqrt(disc) / qa, xa = Math.max(this.a0, Math.floor(mid - hw)), xb = Math.min(this.a1, Math.ceil(mid + hw)); if (xa > xb) continue; rA[iy] = xa; rB[iy] = xb; for (let ix = xa, i = (iy * w0 + xa) * 16; ix <= xb; ix++, i += 16) {
      const px = ix + 0.5 - ox - x, u = px * cs + py * sn, v = -px * sn + py * cs, a1 = u / rx, b1 = v / ry, q = Math.sqrt(a1 * a1 + b1 * b1), a2 = a1 / rx, b2 = b1 / ry, gr = Math.sqrt(a2 * a2 + b2 * b2);
      const d = q < 1e-3 ? lo : ((1 - q) * q) / (gr || 1e-6); if (d < -pad) continue;
      A[i + 11] = Math.min(d, lo); A[i + 12] = u; A[i + 13] = v; A[i + 14] = a1 * cs - b1 * sn; A[i + 15] = a1 * sn + b1 * cs;
    } }
    this.melt(c, c, 0, o); return this;
  }
  /** a plate with corners p, in the frame at x, y turned by a; rd rounds them off, bev is how wide its edge slopes */
  slab(x: number, y: number, a: number, p: number[], c: number, o: Part & { rd?: number; bev?: number; fy?: number; dome?: number } = {}) {
    const A = buf, w0 = W, rA = rowA, rB = rowB;
    const rd = o.rd ?? 1, bev = o.bev ?? 4, fy = o.fy ?? 1, dome = o.dome ?? 0, pad = reachOf(o.k ?? 1) + rd, cs = Math.cos(a), sn = Math.sin(a), { ox, oy } = this.g, n = p.length >> 1, X: number[] = [], Y: number[] = [];
    let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9;
    if (this.memo) { const f = [x, y]; for (let i = 0; i < n; i++) f.push(x + p[i * 2] * cs - p[i * 2 + 1] * fy * sn, y + p[i * 2] * sn + p[i * 2 + 1] * fy * cs); this.ease(5000 + n + (o.m ?? 0) * 100, f); const U = this.up; [x, y] = f; for (let i = 0; i < n; i++) { X.push(x + (f[i * 2 + 2] - x) * U); Y.push(y + (f[i * 2 + 3] - y) * U); } }
    else for (let i = 0; i < n; i++) { const u = p[i * 2], v = p[i * 2 + 1] * fy; X.push(x + u * cs - v * sn); Y.push(y + u * sn + v * cs); }
    for (let i = 0; i < n; i++) { ax = Math.min(ax, X[i]); bx = Math.max(bx, X[i]); ay = Math.min(ay, Y[i]); by = Math.max(by, Y[i]); }
    const mx = (ax + bx) / 2, my = (ay + by) / 2, hw = (bx - ax) / 2 || 1, hh = (by - ay) / 2 || 1; this.box(ax - pad, ay - pad, bx + pad, by + pad);
    for (let iy = this.b0; iy <= this.b1; iy++) { rA[iy] = this.a0; rB[iy] = this.a1; for (let ix = this.a0, i = (iy * w0 + ix) * 16; ix <= this.a1; ix++, i += 16) {
      const px = ix + 0.5 - ox, py = iy + 0.5 - oy; let best = 1e9, nx = 0, ny = 0, inside = false;
      for (let j = 0, q = n - 1; j < n; q = j++) {
        const ex = X[q] - X[j], ey = Y[q] - Y[j], wx = px - X[j], wy = py - Y[j]; let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-6); t = t < 0 ? 0 : t > 1 ? 1 : t;
        const rx = wx - ex * t, ry = wy - ey * t, d = rx * rx + ry * ry; if (d < best) { best = d; nx = rx; ny = ry; }
        if (Y[j] > py !== Y[q] > py && px < (ex * (py - Y[j])) / ey + X[j]) inside = !inside;
      }
      const e = Math.sqrt(best), d = (inside ? e : -e) + rd; if (d < -pad) continue;
      const w = e > 1e-3 ? (inside ? -1 : 1) / e : 0, f = d < 0 ? 1 : d < bev ? 1 - d / bev : 0, dx = px - x, dy = py - y;
      A[i + 11] = d; A[i + 12] = dx * cs + dy * sn; A[i + 13] = (-dx * sn + dy * cs) * fy; A[i + 14] = nx * w * f + ((px - mx) / hw) * dome * (1 - f); A[i + 15] = ny * w * f + ((py - my) / hh) * dome * (1 - f);
    } }
    this.melt(c, c, 0, { k: 1, ...o }); return this;
  }
  /** a wound: cut into what is there, never past its edge. lip: how swollen it is round it */
  gash(P: Pt[], R: number[], c: number, lip = 1.6, glow = 0, lipC = 0xffb0a0) {
    [P, R] = this.line(7000, P, R); this.layTube(P, R, lip + 1);
    const A = buf, w0 = W, rA = rowA, rB = rowB;
    const r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255, lr = (lipC >> 16) & 255, lg = (lipC >> 8) & 255, lb = lipC & 255;
    for (let y = this.b0; y <= this.b1; y++) { const xa = rA[y], xb = rB[y]; rA[y] = 9999; rB[y] = -1; for (let x = xa, i = (y * w0 + xa) * 16; x <= xb; x++, i += 16) {
      const d = A[i + 11]; if (d === EMPTY) continue; A[i + 11] = EMPTY; if (A[i] < 0.8) continue;
      if (d > 0) { A[i + 3] = r; A[i + 4] = gg; A[i + 5] = b; A[i + 10] = PLAIN; A[i + 1] = -A[i + 14] * 0.8; A[i + 2] = -A[i + 15] * 0.8; A[i + 8] = glow ? 0 : Math.max(A[i + 8], d < 1.6 && A[i + 15] < 0 ? 0.5 : 0); }
      else if (d > -lip) { const f = 0.42 * (1 + d / lip); A[i + 3] += (lr - A[i + 3]) * f; A[i + 4] += (lg - A[i + 4]) * f; A[i + 5] += (lb - A[i + 5]) * f; A[i + 1] = A[i + 1] * 0.4 + A[i + 14] * 0.4; A[i + 2] = A[i + 2] * 0.4 + A[i + 15] * 0.4; }
    } }
    return this;
  }
  /** something just under the skin, or lying in it: a vein, a tendon, a rib */
  vein(P: Pt[], R: number[], c: number, a = 0.7) {
    [P, R] = this.line(8000, P, R);
    const A = buf, w0 = W, rA = rowA, rB = rowB;
    this.layTube(P, R, 1); const r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255;
    for (let y = this.b0; y <= this.b1; y++) { const xa = rA[y], xb = rB[y]; rA[y] = 9999; rB[y] = -1; for (let x = xa, i = (y * w0 + xa) * 16; x <= xb; x++, i += 16) {
      const d = A[i + 11]; if (d === EMPTY) continue; A[i + 11] = EMPTY; if (d < -0.4 || A[i] < 0.5) continue;
      const f = d > 0.3 ? a : a * 0.5; A[i + 3] += (r - A[i + 3]) * f; A[i + 4] += (gg - A[i + 4]) * f; A[i + 5] += (b - A[i + 5]) * f; A[i + 1] = A[i + 1] * 0.45 + A[i + 14] * 0.75; A[i + 2] = A[i + 2] * 0.45 + A[i + 15] * 0.75; if (f > 0.5) A[i + 10] = PLAIN;
    } }
    return this;
  }

  /** colour alone, soft at its edge: blotches, a pale belly, blood under the skin */
  paint(P: Pt[], R: number[], c: number, a = 0.7) {
    [P, R] = this.line(9000, P, R); const A = buf, w0 = W, rA = rowA, rB = rowB; this.layTube(P, R, 1); const r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255;
    for (let y = this.b0; y <= this.b1; y++) { const xa = rA[y], xb = rB[y]; rA[y] = 9999; rB[y] = -1; for (let x = xa, i = (y * w0 + xa) * 16; x <= xb; x++, i += 16) {
      const d = A[i + 11]; if (d === EMPTY) continue; A[i + 11] = EMPTY; if (d < -0.6 || A[i] < 0.5) continue;
      const f = d > 1 ? a : a * 0.55; A[i + 3] += (r - A[i + 3]) * f; A[i + 4] += (gg - A[i + 4]) * f; A[i + 5] += (b - A[i + 5]) * f;
    } }
    return this;
  }
  spot(x: number, y: number, r: number, c: number, a = 0.7) { return this.paint([[x, y], [x + 0.1, y]], [r, r], c, a); }

  /** paint it, and wipe the slate */
  done(q: Tone, o: { ink?: number; rim?: number; back?: number; alpha?: number } = {}) {
    const A = buf, w0 = W;
    const g = this.g, col = g.col, ink = o.ink ?? 0x180a24, ir = (ink >> 16) & 255, ig = (ink >> 8) & 255, ib = ink & 255, rim = o.rim ?? 0xc070a0, rr = (rim >> 16) & 255, rg = (rim >> 8) & 255, rb = rim & 255, back = o.back ?? 0, al = o.alpha ?? 1;
    let was = -1, qd = 0;
    for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0, i = (y * w0 + x) * 16; x <= this.x1; x++, i += 16) {
      const d = A[i]; if (d === EMPTY) continue; A[i] = EMPTY; if (d <= -LINE) continue;
      let r = A[i + 3], gg = A[i + 4], b = A[i + 5], a = al, light = 0; const m = A[i + 10] & 15;
      if (d <= 0) { const f = 0.74 + back * 0.1; r += (ir - r) * f; gg += (ig - gg) * f; b += (ib - b) * f; if (d < -LINE + 0.6) a *= 0.82; }
      else {
        const u = A[i + 6], v = A[i + 7]; let s = -(A[i + 1] * 0.42 + A[i + 2] * 0.9), t = 0; // t: lighter (+) or darker (-) by the grain
        if (m === SKIN) { const n = noise(u * 0.13 + 7, v * 0.13 + 3); if (n > 0.62) t -= 0.1; else if (n < 0.3) t += 0.05; s += (noise(u * 0.4, v * 0.4) - 0.5) * 0.34; }
        else if (m === MEAT) { const w = Math.sin(v * 1.45 + noise(u * 0.09, v * 0.05) * 7); if (w > 0.72) t -= 0.17; else if (w < -0.8) t += 0.13; s += w * 0.1; }
        else if (m === BONE) { if (noise(u * 0.3, v * 0.9) > 0.74) t -= 0.13; s *= 1.1; }
        else if (m === SHELL) { const w = u / 7 + noise(v * 0.12, 9) * 0.8, f = w - Math.floor(w); if (f < 0.13) t -= 0.24; else if (f < 0.3) t += 0.14; if (noise(u * 0.5, v * 0.5) > 0.76) t += 0.12; }
        else if (m === METAL) { const n = noise(u * 0.16 + 21, v * 0.22 + 5); if (n > 0.68) { r += (150 - r) * 0.45; gg += (78 - gg) * 0.45; b += (70 - b) * 0.45; } if (((Math.floor(v * 1.1) & 3) === 0)) t += 0.05; s *= 1.25; }
        else if (m === CLOTH) { const w = Math.sin(u * 0.5 + noise(v * 0.07, u * 0.03) * 5); s += w * 0.4; if (w > 0.86) t -= 0.12; }
        else if (m === SCALE) { const e = Math.floor(u / 4.4), z = u / 4.4 - e, w = v / 4.4 + (e & 1) * 0.5, c = w - Math.floor(w) - 0.5; if (z + c * c * 2.4 > 0.94) t -= 0.17; else if (z < 0.34) t += 0.07; }
        else if (m === CRUST) {
          const c = crack(u * 0.066 + 5, v * 0.078 + 2), n = plateId, h = A[i + 9], L = lits[A[i + 10] >> 4];
          if (c < 0.07 + h * 0.13) { const f = c < 0.03 + h * 0.1 ? 0.96 : 0.5, e = c < h * 0.075 - 0.01 ? 0.5 : 0; r += (((L >> 16) & 255) - r) * f; gg += (((L >> 8) & 255) - gg) * f; b += ((L & 255) - b) * f; r += (255 - r) * e; gg += (244 - gg) * e; b += (190 - b) * e; light = f; s = 0; }
          else { t += (n - 0.5) * 0.26 - 0.06; if (c < 0.17 + h * 0.13) t += 0.09; s += (noise(u * 0.5, v * 0.5) - 0.5) * 0.3; }
        }
        // the light falls in four flat steps, not in a gradient
        if (!light) { if (s > 0.64) t += m === METAL || m === GEL || m === SHELL ? 0.38 : 0.22; else if (s > 0.28) t += 0.1; else if (s < -0.7) t -= 0.42; else if (s < -0.3) t -= 0.22; }
        t -= A[i + 8] * 0.5 + back;
        if (t > 0) { r += (255 - r) * t; gg += (244 - gg) * t; b += (228 - b) * t; } else if (t < 0) { const f = t < -0.8 ? 0.8 : -t; r += (ir - r) * f; gg += (ig - gg) * f; b += (ib - b) * f; }
        // a thread of the other light along its lower edge
        if (d < 1.9 && s < -0.55 && !light) { r += (rr - r) * 0.4; gg += (rg - gg) * 0.4; b += (rb - b) * 0.4; }
        if (m === GEL) { a *= d < 2.6 ? 0.92 : s > 0.64 ? 0.9 : 0.56; }
      }
      let c = ((r | 0) << 16) | ((gg | 0) << 8) | (b | 0); if (c !== was) { was = c; qd = q(c); } c = qd;
      if (a >= 1) col[i >> 4] = c; else { const p = col[i >> 4], pr = (p >> 16) & 255, pg = (p >> 8) & 255, pb = p & 255; col[i >> 4] = ((pr + (((c >> 16) & 255) - pr) * a) << 16) | ((pg + (((c >> 8) & 255) - pg) * a) << 8) | (pb + ((c & 255) - pb) * a); }
    }
    this.x0 = this.y0 = 1e9; this.x1 = this.y1 = -1;
  }
}
export function mass(g: Gfx, q: Tone, f: (F: Flesh) => void, o: Parameters<Flesh['done']>[1] = {}, whose?: Whose) { const F = new Flesh(g); if (whose) F.own(whose); f(F); F.done(q, o); }

/** a limb's line from a to b, belly thrown out by bend, n steps, wavering by wave */
export function along(a: Pt, b: Pt, bend: number, n = 8, wave = 0, t = 0): Pt[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, P: Pt[] = [];
  for (let i = 0; i <= n; i++) { const u = i / n, q = Math.sin(u * Math.PI) * bend + Math.sin(u * 5 - t * 5) * wave * u; P.push([a[0] + dx * u + nx * q, a[1] + dy * u + ny * q]); }
  return P;
}
/** thickness along a limb, given at a few places and smoothed between them */
export function girth(n: number, ...w: number[]): number[] { const o: number[] = []; for (let i = 0; i <= n; i++) { const u = (i / n) * (w.length - 1), a = Math.min(w.length - 2, Math.floor(u)), f = u - a; o.push(w[a] + (w[a + 1] - w[a]) * f * f * (3 - 2 * f)); } return o; }
/** one limb by itself, reaching from a to b: w0 and w1 are its whole widths. Gives back its line */
export function limbTo(g: Gfx, a: Pt, b: Pt, bend: number, w0: number, w1: number, c: number, n = 10, wave = 0, t = 0, m = MEAT): Pt[] {
  const P = along(a, b, bend, n, wave, t); if (w0 < 1.2 && w1 < 1.2) return P;
  mass(g, (q) => q, (F) => F.tube(P, P.map((_, i) => Math.max(0.4, (w0 + (w1 - w0) * (i / n)) / 2)), c === 0xffffff ? c : [mix(c, 0x3a0a3a, 0.18), c], { m: c === 0xffffff ? PLAIN : m, k: 3 }), {}); return P;
}
