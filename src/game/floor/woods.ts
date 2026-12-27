// The goblin wood: moss in the green shade of great trees, sun let through in warm patches, roots as thick as a man
// running over the ground, still pools with lilies, and the goblins' own path of flat stones with their lamps beside it.
import { S, ln, noise, pack, plate, eCell, eD, eLit, rnd, step, toChunk, wander, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const MOSS: RGB[] = [[18, 56, 56], [24, 74, 62], [36, 96, 66], [58, 122, 68], [92, 150, 74]];
const LITTER: RGB[] = [[58, 54, 46], [92, 72, 48], [130, 94, 52], [172, 124, 62]];
const SUN: RGB = [214, 226, 112];
const POOL: RGB[] = [[14, 58, 82], [22, 82, 104], [40, 116, 128], [92, 172, 160]];
const STONE: RGB[] = [[62, 84, 92], [92, 114, 116], [128, 146, 140], [170, 182, 166]];
const BARK: RGB[] = [[60, 42, 44], [96, 66, 52], [136, 96, 66], [178, 134, 88]];
const PATH = 1901, ROOT = 1911, ROOT2 = 1921;
const PATH_W = 15;

const pathAt = (x: number, y: number) => Math.abs(wander(x, y, PATH, 430));
/** over 0 inside a pool, in pixels or thereabouts; none where the path runs, none where one begins */
function poolAt(x: number, y: number) {
  const n = noise(x / 175, y / 130, 1931) + noise(x / 40, y / 30, 1932) * 0.16 + noise(x / 15, y / 12, 1936) * 0.05 - 0.36, d = n * 150;
  if (d < -14) return d;
  const p = pathAt(x, y);
  return Math.min(d, p - PATH_W - 14, Math.hypot(x, y) - 120);
}
/** a great root: how far its middle is and how thick it is here (it thins out and dives under the moss) */
function rootAt(x: number, y: number): { d: number; w: number; o: number } | null {
  let best: { d: number; w: number; o: number } | null = null;
  for (const [seed, s, big] of [[ROOT, 250, 5.4], [ROOT2, 330, 7]] as const) {
    const o = wander(x, y, seed, s), n = noise(x / 90, y / 90, seed + 5) + 0.12, w = big * Math.min(1, n * 3.2);
    if (w > 1 && Math.abs(o) < w + 5 && (!best || Math.abs(o) - w < best.d - best.w)) best = { d: Math.abs(o), w, o };
  }
  return best;
}
/** how much sun gets through: broad patches with leafy, broken edges */
const sunAt = (x: number, y: number) => noise(x / 120 + 7, y / 86, 1941) + noise(x / 26, y / 20, 1942) * 0.42 + noise(x / 8, y / 7, 1943) * 0.24 - 0.2;

function soil(x: number, y: number): [RGB, number] {
  const roll = noise(x / 140, y / 104, 1902) * 1.5 + noise(x / 38, y / 28, 1903) * 0.8 + noise(x / 10, y / 7, 1904) * 0.42, tuft = noise(x / 2.4, y / 4.6, 1908);
  let t = Math.max(0, Math.min(3.98, 1.6 + roll * 1.9 + (rnd(x, y, 1905) - 0.5) * 0.4 + (tuft > 0.22 ? 0.55 : tuft < -0.26 ? -0.45 : 0))), i = Math.floor(t);
  let c = mix3(MOSS[i], MOSS[i + 1], Math.round((t - i) * 3) / 3), a = 255;
  // last year's leaves lie together in the hollows
  const lit = noise(x / 64, y / 52, 1906) + noise(x / 13, y / 11, 1907) * 0.32;
  if (lit > 0.2) {
    const q = Math.max(0, Math.min(2.98, 1.1 + noise(x / 4.2, y / 3.4, 1909) * 3 + (rnd(x >> 1, y >> 1, 1910) - 0.5) * 1.5)), n = Math.floor(q);
    c = mix3(c, LITTER[Math.round(q) > n ? n + 1 : n], Math.min(0.72, (lit - 0.2) * 5));
  }
  const sun = sunAt(x, y), p = pathAt(x, y) + noise(x / 11, y / 9, 1912) * 5, w = poolAt(x, y);
  if (p < PATH_W + 4) {
    // trodden earth with flat stones let into it, moss in the joints
    const e = Math.max(0, Math.min(2.98, 1.1 + noise(x / 15, y / 12, 1913) * 1.7 + (rnd(x, y, 1914) - 0.5) * 0.6)), n = Math.floor(e);
    if (p < PATH_W) {
      c = mix3(mix3(LITTER[n], LITTER[n + 1], e - n), [84, 74, 66], 0.35);
      plate(x / 13, y / 10.5, 1915);
      const key = eCell, d = eD * 11.5;
      if (key > 0.3 && d > 1.7) {
        const g = 1.2 + key * 1.1 + noise(x / 5, y / 4, 1916) * 0.8;
        c = d < 3 ? (eLit < 0 ? STONE[3] : STONE[0]) : mix3(STONE[1], STONE[2], Math.max(0, Math.min(1, g - 0.8)));
        if (noise(x / 9, y / 8, 1917) > 0.26) c = mix3(c, MOSS[3], 0.55);
      } else if (key > 0.3 && d > 0.6) c = mix3(c, [26, 40, 44], 0.55);
    } else c = mix3(c, LITTER[0], 0.5);
  }
  if (w > -7) {
    if (w > 0) {
      const deep = step(w, 0, 16), q = Math.max(0, Math.min(2.98, 2.7 - deep * 2.4 + noise(x / 12, y / 7, 1933) * 0.8)), n = Math.floor(q);
      c = mix3(POOL[n], POOL[n + 1], Math.round((q - n) * 3) / 3);
      a = 30 + Math.round(deep * 80);
      if (w < 1.4) c = [150, 214, 190];
    } else c = w > -1.2 ? [34, 66, 60] : w > -3.6 ? mix3(LITTER[1], STONE[1], 0.45) : mix3(c, [92, 158, 84], 0.4);
  }
  // sunlight last, over everything that lies flat
  if (sun > 0) { const k = sun > 0.16 ? 0.34 : sun > 0.07 ? 0.25 : 0.14; c = a < 200 ? mix3(c, [190, 240, 200], k * 0.6) : mix3(c, SUN, k); }
  else if (sun < -0.46) c = mix3(c, [12, 32, 58], 0.2);
  return [c, a];
}

// ---------------- what grows: small pictures, one letter a pixel ----------------
const HUES: Record<string, RGB> = {
  d: [14, 50, 48], g: [40, 112, 66], l: [82, 158, 76], L: [150, 206, 92], w: [250, 246, 232], y: [255, 214, 92], r: [232, 82, 70], R: [172, 42, 58], b: [122, 158, 246], B: [76, 104, 206],
  p: [244, 160, 206], v: [176, 128, 232], V: [120, 84, 184], c: [90, 226, 214], C: [196, 255, 240], s: [226, 212, 184], S: [170, 148, 124], o: [240, 156, 64], n: [122, 84, 54], N: [80, 56, 48],
};
const SHAPES: Record<string, string[]> = {
  fern: ['..L.....L..', 'l..l...l..l', '.lL.l.l.Ll.', 'l..llgll..l', '.llg.g.gll.', '...ggdgg...', '....ddd....'],
  fern2: ['....L....', '.l..l..l.', 'l.l.l.l.l', '.l.lgl.l.', '..lgdgl..', '...gdg...', '...ddd...'],
  blade: ['.L...l.', '.l..l..', 'Ll.lg.l', '.lglgl.', '..gdg..'],
  blade2: ['l...L', '.l.l.', 'g.lgl', '.gdg.'],
  bells: ['.b...b.', 'bBb.bBb', 'b.bg..b', '..gg.g.', '..g.gg.', '...dd..'],
  star: ['.w.', 'wyw', '.w.', '.g.'],
  star2: ['.w..w.', 'wywwyw', '.w..w.', '.g.gg.', '..dg..'],
  pink: ['.p.p.', 'pwpwp', '.p.p.', '.gpg.', '..g..'],
  toad: ['..rrrr..', '.rwrrrr.', 'rrrrrwrr', 'RrwrrrrR', '..ssSs..', '..ssS...', '..dddd..'],
  toad2: ['.rr..', 'rwrr.', 'RrrR.', '.sS..', '.sd..'],
  glow: ['..CC....', '.CccC...', 'CccccC..', '..ss.CC.', '..sSCccC', '..sS.sS.', '..dd.dd.'],
  glow2: ['.CC.', 'CccC', '.sS.', '.dd.'],
  shelf: ['.oooo..', 'oyyyyo.', '.nnnnoo', '..nnyyo', '...NNN.'],
  leaf: ['.o.', 'oyo', '.on'],
  leaf2: ['oo.', '.yo', '..n'],
  clover: ['.l.l.', 'lLlLl', '.lgl.', '..g..'],
};
type Dot = { u: number; v: number; c: RGB };
const stamps: Record<string, Dot[]> = Object.fromEntries(Object.entries(SHAPES).map(([k, rows]) => [k, rows.flatMap((r, v) => [...r].map((c, u) => (c === '.' ? null : { u, v, c: HUES[c] }))).filter((q): q is Dot => q !== null)]));

const CELL = 8;
function growth(i: number, j: number): { name: string; x: number; y: number } | null {
  const x = i * CELL + Math.floor(rnd(i, j, 1950) * CELL), y = j * CELL + Math.floor(rnd(i, j, 1951) * CELL), q = rnd(i, j, 1952), p = pathAt(x, y), w = poolAt(x, y);
  if (p < PATH_W + 1 || w > -4) return null;
  const r = rootAt(x, y);
  if (r && r.d < r.w) return q < 0.16 ? { name: 'shelf', x, y } : null;
  // everything keeps to its own company
  const m = noise(x / 62, y / 50, 1953), n = noise(x / 56, y / 64, 1954), o = noise(x / 76, y / 60, 1955), sun = sunAt(x, y);
  if (w > -16 && q < 0.4) return { name: q < 0.2 ? 'blade' : 'fern2', x, y };
  if (r && q < 0.5) return { name: q < 0.12 ? 'glow' : q < 0.26 ? 'glow2' : q < 0.4 ? 'fern2' : 'blade2', x, y };
  if (p < PATH_W + 12 && q < 0.4) return { name: q < 0.14 ? 'star2' : q < 0.28 ? 'star' : 'clover', x, y };
  if (m > 0.2 && q < 0.44) return { name: 'bells', x, y };
  if (n > 0.24 && q < 0.42) return { name: q < 0.12 ? 'fern' : q < 0.3 ? 'fern2' : 'blade', x, y };
  if (o > 0.26 && q < 0.3) return { name: q < 0.07 ? 'toad' : q < 0.16 ? 'toad2' : 'clover', x, y };
  if (sun > 0.06 && q < 0.34) return { name: q < 0.16 ? 'pink' : 'star', x, y };
  if (m < -0.28 && q < 0.4) return { name: q < 0.2 ? 'leaf' : 'leaf2', x, y };
  return q < 0.4 ? { name: q < 0.03 ? 'fern' : q < 0.2 ? 'blade2' : q < 0.23 ? 'leaf' : 'blade', x, y } : null;
}

export function bakeWoods(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, veins: number[] = [], grain: number[] = [], lamps: number[] = [];
  const put = (x: number, y: number, c: RGB, k = 1, wet = false) => {
    const u = x - X, v = y - Y;
    if (u < 0 || v < 0 || u >= S || v >= S) return;
    const o = px[v * S + u];
    if (o >>> 24 < 200 && !wet) return;
    px[v * S + u] = pack(((o >> 16) & 255) * (1 - k) + c[0] * k, ((o >> 8) & 255) * (1 - k) + c[1] * k, (o & 255) * (1 - k) + c[2] * k, 255);
  };
  for (let v = 0; v < S; v++)
    for (let u = 0; u < S; u++) {
      const x = X + u, y = Y + v;
      let [c, a] = soil(x, y);
      const r = rootAt(x, y);
      if (r) {
        // round on top: lit along one side, a shadow along the other, grain running the way it grows
        const f = r.d / r.w, side = r.o / r.w;
        if (f < 1) {
          const g = 1.7 - side * 1.15 + noise(x / 3, y / 3, 1922) * 0.7 + (Math.abs(noise(r.o * 0.9, (x + y) / 26, 1923)) < 0.06 ? -0.8 : 0), q = Math.max(0, Math.min(2.98, g)), n = Math.floor(q);
          c = f > 0.84 ? BARK[0] : mix3(BARK[n], BARK[n + 1], Math.round((q - n) * 2) / 2);
          if (noise(x / 12, y / 10, 1924) > 0.2 && side < 0.2) c = mix3(c, [96, 164, 82], 0.6);
          if (sunAt(x, y) > 0) c = mix3(c, SUN, 0.16);
          a = 255;
        } else if (r.o > 0 && r.d < r.w + 4) { c = mix3(c, [8, 28, 40], 0.5 - (r.d - r.w) * 0.1); }
      }
      px[v * S + u] = pack(c[0], c[1], c[2], a);
      if (a < 128 && rnd(x, y, 1934) > 0.988) grain.push(x, y, rnd(x, y, 1935) * 6.28);
    }
  // lilies: a round leaf with a slice out of it, some in flower
  const P = 15;
  for (let j = Math.floor(Y / P) - 1; j <= (Y + S) / P; j++)
    for (let i = Math.floor(X / P) - 1; i <= (X + S) / P; i++) {
      const x = Math.round(i * P + rnd(i, j, 1960) * P), y = Math.round(j * P + rnd(i, j, 1961) * P), q = rnd(i, j, 1962);
      if (q > 0.62 || poolAt(x, y) < 7) continue;
      const rx = 3.4 + rnd(i, j, 1963) * 2.6, ry = rx * 0.72, cut = rnd(i, j, 1964) * 6.28;
      for (let b = -5; b <= 6; b++) for (let e = -7; e <= 7; e++) {
        const d = Math.hypot(e / rx, b / ry), an = Math.abs(((Math.atan2(b, e) - cut + 9.42) % 6.28) - 3.14);
        if (d < 1 && !(an < 0.34 && d > 0.2)) put(x + e, y + b, d > 0.78 ? [34, 104, 72] : b < -ry * 0.2 ? [132, 206, 104] : [76, 164, 86], 1, true);
        else if (Math.hypot(e / rx, (b - 1.6) / ry) < 1.02) put(x + e, y + b, [8, 42, 66], 0.5, true);
      }
      if (q < 0.2) for (const [e, b, c] of [[0, -3, 'p'], [-2, -2, 'p'], [2, -2, 'p'], [-1, -2, 'w'], [0, -2, 'y'], [1, -2, 'w'], [-2, -1, 'p'], [-1, -1, 'p'], [0, -1, 'w'], [1, -1, 'p'], [2, -1, 'p'], [0, 0, 'p']] as const) put(x + e, y + b, HUES[c], 1, true);
    }
  for (let j = Math.floor(Y / CELL) - 2; j <= (Y + S) / CELL; j++)
    for (let i = Math.floor(X / CELL) - 2; i <= (X + S) / CELL; i++) {
      const s = growth(i, j);
      if (!s) continue;
      const flip = rnd(i, j, 1956) > 0.5, w = SHAPES[s.name][0].length, h = SHAPES[s.name].length;
      if (s.name.startsWith('glow')) for (let b = -6; b < h + 5; b++) for (let e = -7; e < w + 7; e++) { const d = Math.hypot((e - w / 2) / (w / 2 + 6), (b - h / 2) / (h / 2 + 5)); if (d < 1) put(s.x + e, s.y + b, [96, 232, 214], (1 - d) * 0.3); }
      for (let q = 0; q < w; q++) put(s.x + q + 1, s.y + h, [10, 40, 44], 0.4);
      for (const p of stamps[s.name]) put(s.x + (flip ? w - 1 - p.u : p.u), s.y + p.v, p.c);
      if (s.name === 'glow') grain.push(s.x + 3, s.y + 1, rnd(i, j, 1957) * 6.28);
    }
  // stumps with rings in them, where the goblins have been at work, and boulders under moss
  const G = 74;
  for (let j = Math.floor(Y / G) - 1; j <= (Y + S) / G; j++)
    for (let i = Math.floor(X / G) - 1; i <= (X + S) / G; i++) {
      const x = i * G + 14 + rnd(i, j, 1970) * (G - 28), y = j * G + 14 + rnd(i, j, 1971) * (G - 28), q = rnd(i, j, 1972), p = pathAt(x, y);
      if (q > 0.44 || p < PATH_W + 13 || poolAt(x, y) > -14 || Math.hypot(x, y) < 60) continue;
      const ro = rootAt(x, y); if (ro && ro.d < ro.w + 9) continue;
      const wood = q < 0.2, rx = wood ? 8 + rnd(i, j, 1973) * 3 : 7 + rnd(i, j, 1973) * 6, ry = rx * 0.76;
      for (let b = -14; b <= 17; b++) for (let e = -17; e <= 18; e++) {
        const qx = Math.floor(x) + e, qy = Math.floor(y) + b, dx = (qx - x) / rx, dy = (qy - y) / ry, an = Math.atan2(dy, dx), bump = 1 + 0.1 * Math.sin(an * 5 + i) + 0.05 * Math.sin(an * 9 + j), d = Math.hypot(dx, dy) / bump;
        if (d < 1) {
          if (wood) {
            const ring = (d * rx + noise(qx / 6, qy / 6, 1974) * 1.4) % 2.6;
            put(qx, qy, d > 0.86 ? BARK[d > 0.94 ? 0 : 1] : noise(qx / 6, qy / 5, 1977) > 0.12 ? MOSS[3] : ring < 0.9 ? [104, 76, 60] : [142, 108, 78]);
          } else {
            const g = 1.7 - dy * 0.9 - dx * 0.5 + noise(qx / 5, qy / 4, 1975) * 1.3, n = Math.max(0, Math.min(3, Math.round(g)));
            put(qx, qy, noise(qx / 7, qy / 6, 1976) - dy * 0.24 > 0.1 ? mix3(MOSS[3], MOSS[4], g > 1.9 ? 1 : 0.2) : STONE[n]);
          }
        } else if (Math.hypot((qx - x - 2) / rx, (qy - y - 3) / ry) < 1.08) put(qx, qy, [8, 32, 42], 0.5);
      }
    }
  // small stones along path and pools
  const K = 14;
  for (let j = Math.floor(Y / K) - 1; j <= (Y + S) / K; j++)
    for (let i = Math.floor(X / K) - 1; i <= (X + S) / K; i++) {
      const x = i * K + rnd(i, j, 1980) * K, y = j * K + rnd(i, j, 1981) * K, p = pathAt(x, y), w = poolAt(x, y), side = (p > PATH_W - 1 && p < PATH_W + 6) || (w > -6 && w < 1);
      if (rnd(i, j, 1982) > (side ? 0.7 : 0.02)) continue;
      const rx = 1.7 + rnd(i, j, 1983) * 2.6, ry = rx * 0.74;
      for (let b = -4; b <= 5; b++) for (let e = -5; e <= 6; e++) {
        const qx = Math.floor(x) + e, qy = Math.floor(y) + b, d = Math.hypot((qx - x) / rx, (qy - y) / ry);
        if (d < 1) put(qx, qy, STONE[b < -ry * 0.25 ? 3 : b < ry * 0.3 ? 2 : 1], 1, true); else if (Math.hypot((qx - x - 1) / rx, (qy - y - 1.6) / ry) < 1.05) put(qx, qy, [10, 38, 44], 0.45);
      }
    }
  // the goblins' lamps: a short post by the path, a round glass on it
  const L = 96;
  for (let j = Math.floor(Y / L) - 1; j <= (Y + S) / L + 1; j++)
    for (let i = Math.floor(X / L) - 1; i <= (X + S) / L + 1; i++) {
      let bx = 0, by = 0, best = 3;
      for (let q = 0; q < 26; q++) { const x = Math.floor((i + rnd(i * 31 + q, j, 1990)) * L), y = Math.floor((j + rnd(i * 31 + q, j, 1991)) * L), d = Math.abs(pathAt(x, y) - PATH_W - 5); if (d < best && poolAt(x, y) < -9) { best = d; bx = x; by = y; } }
      if (best >= 3) continue;
      for (let e = -2; e <= 3; e++) put(bx + e, by + 1, [10, 34, 40], 0.5);
      for (let b = -8; b <= 0; b++) { put(bx - 1, by + b, BARK[1]); put(bx, by + b, BARK[3]); put(bx + 1, by + b, BARK[1]); }
      for (let b = -14; b <= -8; b++) for (let e = -3; e <= 3; e++) { const d = Math.hypot(e, b + 11); if (d < 3.5) put(bx + e, by + b, d > 2.6 ? [150, 86, 40] : d > 1.4 ? [255, 190, 84] : [255, 244, 190]); }
      put(bx, by - 15, BARK[2]); put(bx - 1, by - 15, BARK[1]); put(bx + 1, by - 15, BARK[1]);
      if (bx >= X && bx < X + S && by - 11 >= Y && by - 11 < Y + S) lamps.push(bx, by - 11, Math.floor(rnd(i, j, 1992) * 1000));
    }
  const out = toChunk(px, veins, grain);
  out.lamps = lamps;
  return out;
}
