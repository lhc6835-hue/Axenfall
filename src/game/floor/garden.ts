// The garden of stars at night: a deep lawn sown with flowers that shine, paths of moonlit marble edged in gilt, round
// parterres laid out like the sky, and ponds so still that a whole other heaven lies in them.
import { GOLD, gild, mod, star, type RGB, type Spot } from './heaven';
import { eCell, eD, noise, pack, plate, rnd, S, toChunk, wander, type Chunk } from './common';

const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));
const TAU = Math.PI * 2;
const NIGHT: RGB = [16, 26, 62], MOON: RGB = [112, 124, 184], ROSE: RGB = [150, 58, 108], VIOLET: RGB = [88, 66, 160], SEA: RGB = [30, 104, 118];
const LAWN: RGB[] = [[13, 40, 54], [16, 50, 62], [20, 61, 69], [27, 74, 78], [40, 94, 90]];
const PETAL: RGB[] = [[214, 214, 244], [220, 124, 176], [232, 184, 96], [128, 168, 240], [176, 136, 236]];

// ---------------- the sky in the water ----------------
/** a river of stars in violet and blue, stepped like cloth, with single bright ones on it */
export function bakeNebula() {
  const N = 512, d = new Uint32Array(N * N);
  const STEPS: RGB[] = [[8, 14, 46], [12, 24, 70], [24, 36, 100], [52, 46, 134], [92, 58, 156], [146, 82, 168], [198, 124, 176], [216, 178, 196]];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const band = 0.5 + 0.5 * Math.sin(((x + y * 2) / N) * TAU * 2 + noise(x / 128, y / 128, 1401, 4) * 3.4), fold = noise(x / 64, y / 64, 1402, 8) + noise(x / 25.6, y / 25.6, 1403, 20) * 0.5 + noise(x / 10.24, y / 10.24, 1404, 50) * 0.24;
      const dot = (((x & 1) * 2 + (y & 1) * 3) % 4) / 4, k = Math.max(0, Math.min(7, Math.floor(band * 3.6 + fold * 5.2 + dot * 0.7)));
      let [r, g, b] = STEPS[k];
      // one star to a cell, a few of them large enough to have points
      const ci = x >> 4, cj = y >> 4, q = rnd(ci, cj, 1405), dx = (x & 15) - 3 - Math.floor(rnd(ci, cj, 1406) * 10), dy = (y & 15) - 3 - Math.floor(rnd(ci, cj, 1407) * 10), m = Math.abs(dx) + Math.abs(dy);
      if (q < 0.5 && !m) r = g = b = 210;
      else if (q < 0.14 && m < 4 && (!dx || !dy)) { const f = 1 - m * 0.24; r += (214 - r) * f; g += (208 - g) * f; b += (220 - b) * f; }
      d[y * N + x] = pack(Math.min(220, r), Math.min(220, g), Math.min(220, b), 0);
    }
  return d;
}

// ---------------- parterres ----------------
const ROUND = 112;
function roundAt(i: number, j: number): [number, number, number] | null {
  if (!i && !j) return [0, 0, 0];
  if (rnd(i, j, 1410) > 0.74) return null;
  return [Math.round((i + (rnd(i, j, 1411) - 0.5) * 0.42) * 520), Math.round((j + (rnd(i, j, 1412) - 0.5) * 0.42) * 450), Math.floor(rnd(i, j, 1413) * 3)];
}
/** a clipped bush, lit from the upper left: (x, y) from its middle */
const bush = (x: number, y: number, r: number, key: number): Spot => {
  const l = Math.hypot(x, y), up = -(x * 0.6 + y * 0.8) / r, t = l > r - 1.3 ? (up > 0.35 ? 1.5 : 0.42) : up > 0.4 ? 1.28 : up > -0.15 ? 1 : 0.72, n = rnd(Math.floor(x), Math.floor(y), key) > 0.86 ? 1.25 : 1;
  return [30 * t * n, 98 * t * n, 88 * t * n, 0];
};
/** a bed full of blossom, row on row */
function bed(x: number, y: number, c: RGB, seed: number): Spot {
  const C = 7, j = Math.floor(y / C), ox = (j & 1) * 3.5, i = Math.floor((x - ox) / C), dx = Math.floor(x - ox - i * C) - 3, dy = Math.floor(y - j * C) - 3, m = Math.abs(dx) + Math.abs(dy), q = rnd(i, j, seed);
  if (!m) return [GOLD[0] * 1.1, GOLD[1] * 1.1, GOLD[2], 0];
  if (m < 3 && Math.max(Math.abs(dx), Math.abs(dy)) < 3) { const t = (dy < 0 || (!dy && dx < 0) ? 1.16 : 0.84) * (0.86 + q * 0.28); return [c[0] * t, c[1] * t, c[2] * t, 0]; }
  return dx + dy > 2 ? [12, 44, 50, 0] : [18, 62, 62, 0];
}
function parterre(x: number, y: number, kind: number): Spot {
  const l = Math.hypot(x, y), a = Math.atan2(y, x), grit = 0.92 + rnd(Math.floor(x / 2), Math.floor(y / 2), 1414) * 0.16, c = (q: RGB, k: number, g = 0): Spot => [q[0] * k * grit, q[1] * k * grit, q[2] * k * grit, g];
  if (l > ROUND - 2) return [9, 18, 40, 0];
  if (l > ROUND - 16) {
    // round the outside, a ring of clipped bushes
    const n = 34, w = (Math.round((a / TAU) * n) * TAU) / n, X = x - Math.cos(w) * (ROUND - 9.5), Y = y - Math.sin(w) * (ROUND - 9.5);
    return Math.hypot(X, Y) < 8.6 ? bush(X, Y, 8.6, 1415) : [10, 28, 42, 0];
  }
  if (l > ROUND - 19) return gild(x, y, l, 0.86);
  if (l > ROUND - 31) {
    // a walk of pale stone about it
    const n = 40, q = mod((a / TAU) * n, 1), id = Math.floor(mod((a / TAU) * n, n));
    return q < 0.06 || l > ROUND - 20.2 || l < ROUND - 29.8 ? c(NIGHT, 0.9) : c(MOON, id & 1 ? 0.72 : 0.86);
  }
  if (l > ROUND - 33) return gild(x, y, l, 0.7);
  const L = ROUND - 33;
  if (kind === 0) {
    // the great star: eight beds of rose and gold between eight of blue, a small star in the middle
    const [s, e] = star(x, y, 8, L - 3, 34), [s2] = star(x, y, 8, L - 3, 30, TAU / 16);
    if (l < 17) { const [t, d] = star(x, y, 8, 15, 6.5, TAU / 16); return l > 15.2 ? gild(x, y, l, 0.95) : t ? (d < 1 ? c(GOLD, 0.95) : [206 * t * 0.8, 196 * t * 0.8, 226 * t * 0.8, GLOW(0.2)]) : c(NIGHT, 1.1); }
    if (l < 21) return c(MOON, l < 18.4 ? 0.5 : 0.8);
    if (s) return e < 1.6 ? c(GOLD, 0.85) : e < 3 ? [10, 36, 46, 0] : bed(x, y, l < 46 ? [214, 164, 92] : ROSE.map((v) => v * 1.25) as RGB, 1416);
    if (s2) return bed(x, y, [84, 122, 206], 1417);
    return c([18, 58, 66], 1);
  }
  if (kind === 1) {
    // moons in all their phases round a full one
    const n = 8, w = (Math.round((a / TAU) * n) * TAU) / n, id = mod(Math.round((a / TAU) * n), n), X = x - Math.cos(w) * 54, Y = y - Math.sin(w) * 54, d = Math.hypot(X, Y);
    if (l < 29) {
      if (l > 26.6) return gild(x, y, l, 0.95);
      const pit = Math.hypot(x + 7, y + 5) < 5 || Math.hypot(x - 9, y - 4) < 6.5 || Math.hypot(x + 2, y - 13) < 4;
      return [168 * (pit ? 0.72 : 0.9), 168 * (pit ? 0.74 : 0.9), 204 * (pit ? 0.86 : 0.94), GLOW(0.1)];
    }
    if (d < 17) {
      if (d > 14.8) return gild(X, Y, d, 0.8);
      const shut = id === 0 ? 2 : id < 4 ? (Math.hypot(X - (4 - id) * -6.5, Y) < 14.8 ? 1 : 0) : id === 4 ? 0 : Math.hypot(X - (id - 4) * 6.5, Y) < 14.8 ? 1 : 0;
      return shut ? c(NIGHT, 0.95) : [150, 152, 196, GLOW(0.06)];
    }
    const g2 = noise(x / 9, y / 9, 1418);
    return g2 > 0.2 ? bed(x, y, VIOLET.map((v) => v * 1.3) as RGB, 1419) : c([16, 54, 64], 1 + g2 * 0.3);
  }
  // two squares laid through each other, hedge over hedge, a bed in every field
  const q1 = Math.max(Math.abs(x), Math.abs(y)), q2 = (Math.abs(x) + Math.abs(y)) * 0.7071, R1 = 50, h1 = Math.abs(q1 - R1), h2 = Math.abs(q2 - R1), h3 = Math.abs(l - 27);
  const over1 = mod(Math.floor((a / TAU) * 16 + 0.5), 2) === 0, rib = (d: number, k: number): Spot => (d > 3.4 ? [10, 30, 40, 0] : d < 0.9 ? [66 * k, 158 * k, 132 * k, 0] : [30 * k, 104 * k, 92 * k, 0]);
  if (h1 < 4.4 && (over1 || h2 >= 4.4)) return rib(h1, x + y < 0 ? 1.15 : 0.9);
  if (h2 < 4.4) return rib(h2, x + y < 0 ? 1.15 : 0.9);
  if (h3 < 4.4) return rib(h3, x + y < 0 ? 1.15 : 0.9);
  if (l < 23) { const [t, d] = star(x, y, 6, 20, 10); return t ? (d < 1.2 ? c(GOLD, 0.95) : bed(x, y, [222, 210, 244], 1420)) : c(NIGHT, 1.05); }
  if (q1 < R1 && q2 < R1) return bed(x, y, [206, 156, 90], 1421);
  if (q1 < R1 || q2 < R1) return bed(x, y, ROSE.map((v) => v * 1.2) as RGB, 1422);
  return c([18, 58, 66], 1);
}

export function bakeGarden(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S, art: [number, number, number][] = [];
  for (let j = Math.round(Y / 450) - 1; j <= Math.round(Y / 450) + 1; j++)
    for (let i = Math.round(X / 520) - 1; i <= Math.round(X / 520) + 1; i++) {
      const q = roundAt(i, j);
      if (q && Math.abs(q[0] - X - 32) < ROUND + 33 && Math.abs(q[1] - Y - 32) < ROUND + 33) art.push(q);
    }
  /** above 0.2 there is water; how near a parterre lies keeps it off */
  const far = (x: number, y: number) => { let m = 1; for (const [a, b] of art) m = Math.min(m, Math.max(0, (Math.hypot(x - a, y - b) - ROUND) / 34)); return m; };
  const pond = (x: number, y: number) => noise(x / 150 + 9, y / 104, 1430) + noise(x / 46, y / 40, 1431) * 0.1 - 0.06 - (1 - far(x, y)) * 0.4;
  // what stands on the lawn and floats on the water: a thing to a cell
  const pads: [number, number, number, number][] = [], shrubs: [number, number, number, number][] = [], B = 26;
  for (let j = Math.floor((Y - 30) / B); j <= Math.floor((Y + S + 30) / B); j++)
    for (let i = Math.floor((X - 30) / B); i <= Math.floor((X + S + 30) / B); i++) {
      const u = (i + 0.2 + rnd(i, j, 1432) * 0.6) * B, v = (j + 0.2 + rnd(i, j, 1433) * 0.6) * B, q = rnd(i, j, 1434), h = pond(u, v);
      if (h > 0.235 && q < 0.42) pads.push([u, v, 5.5 + rnd(i, j, 1435) * 4, q / 0.42]);
      else if (h > 0.09 && h < 0.15 && q < 0.6 && Math.abs(wander(u, v, 1436, 250)) > 22) shrubs.push([u, v, 6 + rnd(i, j, 1435) * 6, q / 0.6]);
    }
  shrubs.sort((a, b) => b[1] - a[1]);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 1437), on = art.find(([a, b]) => Math.hypot(wx - a + 0.5, wy - b + 0.5) < ROUND);
      if (on) {
        const [r, g, b, a] = parterre(wx - on[0] + 0.5, wy - on[1] + 0.5, on[2]), t = 0.84;
        px[i] = pack(r * t, g * t, b * t, a);
        continue;
      }
      let r = 0, g = 0, b = 0, a = 0;
      const H = pond(wx, wy), path = Math.abs(wander(wx, wy, 1436, 250)), bushy = shrubs.find(([u, v, w]) => Math.hypot(wx - u, wy - v) < w);
      const put = (c: RGB, k: number) => { r = c[0] * k; g = c[1] * k; b = c[2] * k; };
      if (path < 13 && H < 0.215) {
        // flags of marble with moss between them, gilt to either side
        if (path > 11.6) put(NIGHT, 0.6);
        else if (path > 9.8) put(GOLD, path > 10.8 ? 0.52 : 0.84);
        else {
          plate(wx / 11, wy / 10, 1438);
          const q = eCell, e = eD * 10.5;
          if (e < 0.75) put([24, 62, 74], 0.9);
          else put(q > 0.86 ? [118, 92, 158] : MOON, (0.6 + q * 0.2) * (e < 1.7 ? 1.16 : 1) + (dot - 0.5) * 0.04);
          if (q > 0.94 && e > 2 && dot > 0.96) grain.push(wx, wy, dot * 9999);
        }
      } else if (H > 0.2) {
        const pad = pads.find(([u, v, w]) => Math.hypot(wx - u, (wy - v) * 1.25) < w);
        if (pad) {
          // a lily pad with its notch, some of them in flower
          const dx = wx - pad[0], dy = (wy - pad[1]) * 1.25, l = Math.hypot(dx, dy), w = Math.atan2(dy, dx), cutAt = pad[3] * TAU * 3, open = Math.abs(mod(w - cutAt + Math.PI, TAU) - Math.PI) < 0.26 && l > 1.5;
          if (open) { put([4, 8, 22], 1); a = GLASS(0.75); }
          else if (pad[3] < 0.42 && l < pad[2] * 0.62) { const [s] = star(dx, dy, 6, pad[2] * 0.62, pad[2] * 0.34); if (l < 1.5) put(GOLD, 1.25); else if (s) { put(pad[3] < 0.2 ? [226, 142, 188] : [222, 220, 246], s * 0.86); a = GLOW(0.16); } else put(SEA, 0.8); }
          else put(l > pad[2] - 1.2 ? [70, 170, 150] : SEA, l > pad[2] - 1.2 ? 0.86 : dx + dy < 0 ? 1.06 : 0.82);
        } else {
          // still water; near the bank it darkens, and a few fine lines of light lie on it
          const k = Math.min(1, (H - 0.2) * 16), line = mod(wy + noise(wx / 30, wy / 14, 1439) * 9, 17);
          put([3, 7, 20], 1);
          a = GLASS(0.42 + 0.52 * k);
          if (line < 1 && noise(wx / 16, wy / 40, 1440) > 0.2) { put([54, 84, 150], 1); a = 0; }
        }
      } else if (H > 0.176) {
        // the bank: round stones, a gilt line at the water
        if (H > 0.194) put(GOLD, 0.6);
        else { plate(wx / 8, wy / 7, 1441); put(MOON, eD * 7.5 < 0.8 ? 0.22 : 0.46 + eCell * 0.3); }
      } else if (bushy) {
        const [u, v, w, q] = bushy, c = bush(wx - u, wy - v, w, 1442), e = rnd(Math.floor((wx - u) / 3), Math.floor((wy - v) / 3), Math.floor(q * 999));
        [r, g, b] = c;
        if (e > 0.8 && Math.hypot(wx - u, wy - v) < w - 2) put(PETAL[Math.floor(q * 5)], (mod(wx - u, 3) < 2 && mod(wy - v, 3) < 2 ? 0.86 : 0.4));
      } else {
        // the lawn, in flat tones, with blades of grass drawn on it
        const w = noise(wx / 74, wy / 60, 1443) * 1.5 + noise(wx / 21, wy / 17, 1444) * 0.8 + 0.9 + (((wx & 1) * 2 + (wy & 1) * 3) % 4) * 0.12;
        let k = Math.max(0, Math.min(3, Math.floor(w * 1.7)));
        const ti = Math.floor(wx / 5), tj = Math.floor(wy / 6), tq = rnd(ti, tj, 1445), tx = mod(wx, 5), ty = mod(wy, 6);
        if (tq < 0.3 && ((tx === 1 && ty > 1) || (tx === 3 && ty > 2 && tq < 0.18) || (tx === 2 && ty > 3))) k = Math.min(4, k + 1);
        put(LAWN[k], 1);
        if (H > 0.158 || path < 15.5) put(LAWN[0], 0.8);
        // flowers come in drifts
        const C = 9, ci = Math.floor(wx / C), cj = Math.floor(wy / C), q = rnd(ci, cj, 1446), drift = noise(ci / 5.2, cj / 4.6, 1447), hue = Math.floor(mod((noise(ci / 11, cj / 10, 1448) + 0.7) * 6 + rnd(ci, cj, 1449) * 0.9, 5));
        if (q < 0.1 + Math.max(0, drift) * 1.9 && path > 17 && H < 0.15) {
          const dx = mod(wx, C) - 2 - Math.floor(rnd(ci, cj, 1450) * 5), dy = mod(wy, C) - 2 - Math.floor(rnd(ci, cj, 1451) * 5), m = Math.abs(dx) + Math.abs(dy), big = q < 0.12;
          if (!m) { put(GOLD, 1.3); a = big ? GLOW(0.35) : 0; if (big) veins.push(i, q * 90); }
          else if (big ? m < 3 && (!dx || !dy || m < 2) : m === 1) { put(PETAL[hue], (dy < 0 || dx < 0 ? 0.98 : 0.74)); if (big) a = GLOW(0.3); }
          else if (m === 2 && dy > 0) put(LAWN[0], 0.75);
        } else if (dot > 0.9992) grain.push(wx, wy, dot * 9999);
      }
      px[i] = pack(r, g, b, a);
    }
  return toChunk(px, veins, grain);
}
