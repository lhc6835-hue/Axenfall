// The white duelling ground: great slabs of blue marble by night, long pale strips laid across them for those who fence,
// medallions of silver and gold let in where the strips meet, and panes through which clouds pass far below.
import { GOLD, gild, mod, star, type RGB, type Spot } from './heaven';
import { noise, pack, rnd, S, toChunk, type Chunk } from './common';

const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));
const TAU = Math.PI * 2;
const seen = (r: number, g: number, b: number, a: number) => (a && a < 128 ? pack(Math.min(150, r), Math.min(150, g), Math.min(150, b), a) : pack(r, g, b, a));
const GAP: RGB = [11, 13, 36], NAVY: RGB = [36, 45, 98], BLUE: RGB = [48, 61, 122], PALE: RGB = [88, 102, 164], SILVER: RGB = [150, 168, 220], DEEP: RGB = [20, 27, 70];

// ---------------- the sky under it ----------------
/** banks of cloud by moonlight, their tops silver and here and there still warm from the sun */
export function bakeHeights() {
  const N = 512, d = new Uint32Array(N * N);
  const cloud = (x: number, y: number) => noise(x / 128, y / 85.333, 1601, 4) * 0.62 + noise(x / 51.2, y / 42.667, 1602, 10) * 0.3 + noise(x / 21.333, y / 21.333, 1603, 24) * 0.14;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const f = cloud(x, y), up = cloud(x + 3, (y + N - 6) % N), dot = (((x & 1) * 2 + (y & 1) * 3) % 4) / 4, warm = Math.max(0, noise(x / 170.667, y / 170.667, 1604, 3));
      const body = Math.floor(Math.max(0, Math.min(1, (f + 0.24) * 1.7)) * 6 + dot * 0.9) / 6, rim = Math.max(0, Math.min(1, (f - up) * 7)) * body;
      let r = 9 + body * 50 + rim * 74, g = 14 + body * 66 + rim * 80, b = 46 + body * 92 + rim * 74;
      if (body > 0.2) { r += warm * body * 95; g += warm * body * 34; b -= warm * body * 6; }
      if (body < 0.12 && rnd(x >> 1, y >> 1, 1605) > 0.992) { r = 150; g = 170; b = 214; }
      d[y * N + x] = pack(Math.min(214, r), Math.min(214, g), Math.min(220, b), 0);
    }
  return d;
}

// ---------------- the medallions ----------------
const ROUND = 118;
/** a straight sword lying along +x from the middle: 0 none, else how light it is */
function sword(u: number, v: number, L: number) {
  const a = Math.abs(v);
  if (u > -L * 0.5 && u < L && a < (u > L - 9 ? (L - u) * 0.36 : 3.2)) return a < 0.6 ? 0.7 : v < 0 ? 1.12 : 0.84;
  if (Math.abs(u + L * 0.5) < 2.4 && a < 12) return 1.2;
  if (u > -L * 0.5 - 15 && u < -L * 0.5 && a < 1.9) return mod(u, 4) < 2 ? 0.95 : 0.6;
  return Math.hypot(u + L * 0.5 + 17, v) < 3.6 ? 1.2 : 0;
}
function medal(x: number, y: number, kind: number): Spot {
  const l = Math.hypot(x, y), a = Math.atan2(y, x), lit = -(x * 0.6 + y * 0.8) / (l || 1);
  const met = (c: RGB, k: number): Spot => [c[0] * k, c[1] * k, c[2] * k, 0];
  if (l > ROUND - 2) return met(GAP, 1);
  if (l > ROUND - 5) return met(SILVER, 0.86 + lit * 0.2);
  if (l > ROUND - 28) {
    // a wreath of feathers lying one over the next
    const n = 44, q = mod((a / TAU) * n + (ROUND - l) * 0.042, 1) - 0.5, m = (ROUND - 5 - l) / 23, w = 0.47 * Math.sqrt(Math.max(0, Math.sin(Math.min(1, m * 0.94 + 0.03) * Math.PI)));
    if (Math.abs(q) < 0.045 && m > 0.1) return met(DEEP, 1.4);
    if (Math.abs(q) < w) return met(q < 0 ? PALE : SILVER, (q < 0 ? 0.86 : 0.74) - m * 0.24 + lit * 0.12);
    return met(DEEP, 0.9);
  }
  if (l > ROUND - 31) return gild(x, y, l, 0.92);
  const L = ROUND - 31, C = Math.SQRT1_2;
  // the swords lie on top of everything
  for (const [cs, sn] of kind === 0 ? [[C, -C], [-C, -C]] : kind === 1 ? [[0, -1]] : [[1, 0], [-0.5, 0.866], [-0.5, -0.866]]) {
    const u = x * cs + y * sn, v = -x * sn + y * cs, off = kind === 2 ? 26 : 0, k = sword(u - off, v, kind === 2 ? 44 : 60);
    if (k) return met(PALE, 0.34 + k * 0.42);
    if (sword(u - off - 1.6, v - 1.6, kind === 2 ? 44 : 60)) return met(GAP, 1);
  }
  const [s, e] = star(x, y, kind === 1 ? 12 : 8, L - 6, L * (kind === 1 ? 0.62 : 0.5), TAU / 4);
  if (s) {
    if (e < 1.6) return gild(x, y, l, 0.8);
    const [t, f] = star(x, y, kind === 2 ? 6 : 4, L * 0.46, L * 0.2, TAU / 4);
    if (t) return f < 1.3 ? met(SILVER, 0.8) : [28 * t, 44 * t, 112 * t, GLASS(0.6)];
    return met(BLUE, (0.86 + s * 0.22) * (l > L * 0.5 && l < L * 0.5 + 1.5 ? 0.5 : 1));
  }
  return L - l < 3 ? met(GAP, 1) : [26, 40, 104, GLASS(0.52 + 0.2 * Math.sin(l * 0.24))];
}
const WX = 616, WY = 528;
function medalAt(i: number, j: number): number {
  if (!i && !j) return 0;
  return rnd(i, j, 1610) > 0.8 ? -1 : Math.floor(rnd(i, j, 1611) * 3);
}

export function bakeDuel(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S, C = 44;
  const mi = Math.round((X + 32) / WX), mj = Math.round((Y + 32) / WY), kind = medalAt(mi, mj), mx = mi * WX, my = mj * WY;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 1612), dx = wx - mx + 0.5, dy = wy - my + 0.5;
      if (kind >= 0 && Math.hypot(dx, dy) < ROUND) {
        const [r, g, b, a] = medal(dx, dy, kind);
        px[i] = seen(r * 0.82, g * 0.82, b * 0.86, a);
        if (dot > 0.9985) grain.push(wx, wy, dot * 9999);
        continue;
      }
      let r = 0, g = 0, b = 0, a = 0;
      const put = (c: RGB, k: number) => { r = c[0] * k; g = c[1] * k; b = c[2] * k; };
      const far = 0.9 + noise(wx / 170, wy / 150, 1613) * 0.36, vx = mod(wx + WX / 4, WX / 2) - WX / 4, vy = mod(wy + WY / 4, WY / 2) - WY / 4, ax = Math.abs(vx), ay = Math.abs(vy);
      const strip = Math.min(ax, ay), along = ax < ay ? wy : wx, over = ax < ay ? vx : vy;
      if (strip < 17) {
        // the pale strips: edged in gold, a chain of lozenges down the middle, ruled across where fencers stand
        const m = mod(along, 36) - 18, z = Math.abs(over) * 1.5 + Math.abs(m), n = Math.abs(noise(wx / 24, wy / 18, 1614));
        if (strip > 15.6) put(GAP, 1);
        else if (strip > 13.6) put(GOLD, strip > 14.8 ? 0.42 : 0.74);
        else if (Math.abs(z - 12) < 1.1) { put(SILVER, 0.86); if ((wx + wy) & 1) veins.push(i, along * 0.02); }
        else if (z < 4.4) put(GOLD, z < 2 ? 1 : 0.7);
        else if (z < 12) { put([24, 38, 100], 1); a = GLASS(0.42); }
        else if (Math.abs(Math.abs(m) - 17.6) < 0.7) put(NAVY, 0.9);
        else put(PALE, (0.7 + (n < 0.035 ? 0.2 : 0) + (over < 0 ? 0.05 : 0)) * far);
      } else {
        const p = wx / C, q = wy / C, u = Math.floor(p), v = Math.floor(q), fx = (p - u) * C, fy = (q - v) * C, e = Math.min(fx, C - fx, fy, C - fy), n = rnd(u, v, 1615), odd = (u + v) & 1, ex = fx - C / 2, ey = fy - C / 2;
        const corner = Math.min(fx, C - fx) + Math.min(fy, C - fy), vein = Math.abs(noise(wx / 30 + n * 50, wy / 19 + n * 40, 1616)), hair = Math.abs(noise(wx / 11 + n * 20, wy / 9, 1617));
        if (corner < 6.5) put(corner < 4.4 ? SILVER : GAP, corner < 4.4 ? 0.62 * far : 1);
        else if (e < 0.9) put(GAP, 1.1);
        else {
          put(odd ? NAVY : BLUE, (0.82 + n * 0.2 + (e < 2.2 ? (fx < 2.2 || fy < 2.2 ? 0.34 : -0.2) : 0)) * far);
          if (e > 2.2) {
            if (vein < 0.028) { r += 26; g += 30; b += 42; } else if (hair < 0.02) { r += 9; g += 10; b += 18; }
            if (n > 0.8) {
              // a pane let into the slab, eight-cornered, leaded like a compass
              const h = Math.max(Math.abs(ex), Math.abs(ey), (Math.abs(ex) + Math.abs(ey)) * Math.SQRT1_2);
              if (h < 16) {
                const [s, f] = star(ex, ey, 4, 14, 4.6, TAU / 4);
                if (h > 14.4) put(SILVER, 0.64 * far);
                else if (s) put(f < 0.9 ? GAP : GOLD, f < 0.9 ? 1 : s * 0.72);
                else { put([24, 38, 104], 1); a = GLASS(0.7); }
              }
            } else if (n > 0.62 && n < 0.7) {
              // or a feather in pale stone, lying whichever way it fell
              const w = rnd(u, v, 1618) * TAU, U = ex * Math.cos(w) + ey * Math.sin(w), V = -ex * Math.sin(w) + ey * Math.cos(w) + U * U * 0.012, k = (U + 15) / 30, wide = k > 0 && k < 1 ? 5 * Math.sqrt(Math.sin(Math.min(1, k * 0.8 + 0.12) * Math.PI)) : 0;
              if (Math.abs(V) < wide) put(Math.abs(V) < 0.6 ? DEEP : V < 0 ? SILVER : PALE, V < 0 ? 0.62 : 0.7);
              else if (Math.abs(V) < 0.6 && k > -0.14 && k <= 0) put(SILVER, 0.6);
            }
          }
        }
        if (strip < 20) { r *= 0.62; g *= 0.62; b *= 0.7; }
        if (dot > 0.9992) grain.push(wx, wy, dot * 9999);
      }
      px[i] = seen(r, g, b, a);
    }
  return toChunk(px, veins, grain);
}
