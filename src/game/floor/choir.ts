// The choir of light: a cathedral floor of dark marble in lozenges, ribbons of stained glass let into it, great rose windows,
// a tune written across it in gold, and over it all the light that tall windows throw down in long coloured shapes.
import { GOLD, gild, mod, star, type RGB, type Spot } from './heaven';
import { eCell, eD, noise, pack, plate, rnd, S, toChunk, wander, type Chunk } from './common';

const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));
const TAU = Math.PI * 2;
/** (glass leaves room for the light that will be added behind it: see overGlass) */
const seen = (r: number, g: number, b: number, a: number) => (a && a < 128 ? pack(Math.min(150, r), Math.min(150, g), Math.min(150, b), a) : pack(r, g, b, a));
const LEAD: RGB = [10, 8, 26], NIGHT: RGB = [20, 16, 46], PLUM: RGB = [58, 34, 82], SLATE: RGB = [42, 42, 92], PEARL: RGB = [112, 100, 158];
/** the jewels of the glass: ruby, rose, amber, green, cyan, blue, violet */
const JEWEL: RGB[] = [[132, 22, 48], [138, 42, 92], [140, 82, 24], [22, 98, 76], [22, 92, 132], [32, 52, 142], [84, 38, 140]];

// ---------------- the light behind the glass ----------------
/** broad sheets of light, warm and cold, folded like cloth */
export function bakeDawn() {
  const N = 512, d = new Uint32Array(N * N), WARM: RGB = [214, 168, 112], COLD: RGB = [112, 160, 214], RED: RGB = [206, 104, 144];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const f = noise(x / 128, y / 128, 1501, 4), g = noise(x / 51.2, y / 51.2, 1502, 10), ray = 0.5 + 0.5 * Math.sin(((x * 2 - y) / N) * TAU * 3 + f * 5), dot = (((x & 1) * 2 + (y & 1) * 3) % 4) / 4;
      const k = Math.floor((0.24 + ray * 0.5 + g * 0.5) * 6 + dot * 0.8) / 6, w = Math.max(0, Math.min(1, 0.5 + f * 1.4)), q = Math.max(0, g) * 0.8, l = Math.max(0.1, Math.min(1, k));
      const c = [0, 1, 2].map((i) => (COLD[i] + (WARM[i] - COLD[i]) * w) * (1 - q) + RED[i] * q);
      d[y * N + x] = pack(Math.min(220, c[0] * l), Math.min(220, c[1] * l), Math.min(220, c[2] * l), 0);
    }
  return d;
}

// ---------------- the rose windows ----------------
const ROUND = 116;
function roseAt(i: number, j: number): [number, number, number] | null {
  if (!i && !j) return [0, 0, 0];
  if (rnd(i, j, 1510) > 0.76) return null;
  return [Math.round((i + (rnd(i, j, 1511) - 0.5) * 0.4) * 540), Math.round((j + (rnd(i, j, 1512) - 0.5) * 0.4) * 470), 1 + Math.floor(rnd(i, j, 1513) * 3)];
}
/** a pane: its jewel, how bright, how near its lead. The light comes through strongest in its middle */
const pane = (c: RGB, k: number, edge: number): Spot => (edge < 1.1 ? [...LEAD, 0] : [c[0] * k * (edge < 2.4 ? 1.35 : 1), c[1] * k * (edge < 2.4 ? 1.35 : 1), c[2] * k * (edge < 2.4 ? 1.35 : 1), GLASS(0.2 + Math.min(0.2, edge * 0.02))]);
function rose(x: number, y: number, kind: number): Spot {
  const l = Math.hypot(x, y), a = Math.atan2(y, x), lit = -(x * 0.6 + y * 0.8) / (l || 1);
  /** sectors: which of n, how far across it (-0.5..0.5), and how many pixels that is to its edge */
  const cut = (n: number, off = 0): [number, number, number] => { const q = mod((a / TAU) * n + off, n), i = Math.floor(q), o = q - i - 0.5; return [i, o, ((0.5 - Math.abs(o)) * TAU * l) / n]; };
  const stone = (k: number): Spot => [PEARL[0] * k, PEARL[1] * k, PEARL[2] * k, 0];
  if (l > ROUND - 2) return [...LEAD, 0];
  // a rim of pale stone, carved, between two lines of gold
  if (l > ROUND - 4.5) return gild(x, y, l, 0.95);
  if (l > ROUND - 15) {
    const [i, , e] = cut(48), m = l - (ROUND - 9.7);
    if (e < 0.8) return stone(0.34);
    const [s] = star((mod((a / TAU) * 48, 1) - 0.5) * 14, m, 4, 4.4, 1.7);
    return s ? [GOLD[0] * s * 0.95, GOLD[1] * s * 0.95, GOLD[2] * s, 0] : stone((i & 1 ? 0.7 : 0.86) * (1 + lit * 0.18));
  }
  if (l > ROUND - 17.5) return gild(x, y, l, 0.8);
  const L = ROUND - 17.5;
  /** a round light let in at (r, w): distance from its middle */
  const orb = (n: number, r: number, off = 0): [number, number] => { const w = ((Math.round((a / TAU) * n - off) + off) * TAU) / n; return [Math.hypot(x - Math.cos(w) * r, y - Math.sin(w) * r), mod(Math.round((a / TAU) * n - off), n)]; };
  const eye = (R: number, n: number): Spot => {
    if (l > R - 2) return gild(x, y, l, 1);
    const [s, e] = star(x, y, n, R - 3, R * 0.42, TAU / 4);
    return s ? (e < 1 ? [...LEAD, 0] : [190 * s, 156 * s, 96 * s, GLOW(0.2)]) : pane(JEWEL[5], 1.1, Math.min(e, R - 2 - l) + 1);
  };
  if (kind === 0) {
    // twelve long petals in the seven colours, a round light at the end of each, small ones between
    if (l < 20) return eye(20, 8);
    const [d, i] = orb(12, L - 14, 0.5);
    if (d < 12.4) return d > 10.8 ? gild(x, y, d + l, 0.85) : d < 4 ? [178, 150, 92, GLOW(0.16)] : pane(JEWEL[(i + 3) % 7], 1.15, Math.min(10.8 - d, d - 4));
    const [p, o, e] = cut(12), w = Math.sin(Math.min(1, (l - 20) / 58) * Math.PI) * 0.36 + 0.1, q = w - Math.abs(o), qe = (q * TAU * l) / 12;
    if (l < 78 && q > 0) return qe < 1.6 ? gild(x, y, l, 0.72) : l > 47 && l < 49 ? [...LEAD, 0] : pane(JEWEL[p % 7], l > 48 ? 1.2 : 0.9, Math.min(qe - 1.4, Math.abs(l - 48)));
    return pane(l > 60 ? JEWEL[5] : JEWEL[6], 0.72, Math.min(e + 2, L - l, 9));
  }
  if (kind === 1) {
    // a wheel: sixteen spokes with pointed arches between, two rings of quatrefoils
    if (l < 17) return eye(17, 6);
    if (l < 34) { const [d, i] = orb(8, 25.5); return d < 6.6 ? pane(i & 1 ? JEWEL[2] : JEWEL[0], 1.25, 6.6 - d) : [PEARL[0] * 0.5, PEARL[1] * 0.5, PEARL[2] * 0.52, 0]; }
    if (l < 36.5) return gild(x, y, l, 0.8);
    const [p, o, e] = cut(16), top = 88 - Math.abs(o) ** 1.6 * 46;
    if (e < 1.7) return gild(x, y, l, 0.66);
    if (l < top) { const f = Math.floor((l - 36) / 13); return pane(JEWEL[(p + f * 2) % 7], 0.78 + f * 0.14, Math.min(e - 1.4, top - l, mod(l - 36, 13), 13 - mod(l - 36, 13))); }
    if (l < top + 2) return gild(x, y, l, 0.8);
    return pane(JEWEL[4], 0.85, Math.min(e, l - top - 1, L - l));
  }
  if (kind === 2) {
    // an eight-pointed star of small panes on blue, ringed with music
    if (l > L - 17) {
      const m = l - (L - 9), g = [-6, -3, 0, 3, 6].some((v) => Math.abs(m - v) < 0.5), n = 26, w = (Math.round((a / TAU) * n) * TAU) / n, h = (Math.floor(rnd(mod(Math.round((a / TAU) * n), n), 3, 1514) * 5) - 2) * 3, X = l * (mod(a - w + Math.PI, TAU) - Math.PI), Y = m - h;
      if (Math.abs(X) * 0.8 + Math.abs(Y) < 2.8 || (Math.abs(X - 2.2) < 0.7 && Y > 0 && Y < 9)) return [GOLD[0] * 1.15, GOLD[1] * 1.15, GOLD[2], GLOW(0.1)];
      return g ? [96, 78, 66, 0] : [NIGHT[0] * 1.3, NIGHT[1] * 1.2, NIGHT[2] * 1.3, 0];
    }
    if (l > L - 19) return gild(x, y, l, 0.85);
    if (l < 15) return eye(15, 5);
    const [s, e] = star(x, y, 8, L - 21, 40), k = Math.floor((x + y + 400) / 13), j = Math.floor((x - y + 400) / 13), ed = Math.min(mod(x + y, 13), 13 - mod(x + y, 13), mod(x - y, 13), 13 - mod(x - y, 13)) * 0.75;
    if (s) return e < 2 ? gild(x, y, l, 0.9) : pane(JEWEL[l < 34 ? 2 : l < 54 ? 1 : 0], 0.86 + ((k + j) & 1) * 0.36, Math.min(e - 1.6, ed + 0.4));
    return pane((k + j) % 3 ? JEWEL[5] : JEWEL[4], 0.8 + rnd(k, j, 1515) * 0.4, ed + 0.4);
  }
  // knots of light: three rings of rounds laid through each other
  if (l < 14) return eye(14, 6);
  for (const [n, r, R, c] of [[6, 30, 14.6, 1], [12, 58, 14, 4], [18, 85, 13, 6]] as const) {
    const [d, i] = orb(n, r, n === 12 ? 0.5 : 0);
    if (d > R) continue;
    if (d > R - 2) return gild(x, y, d + l, 0.82);
    const [s, e] = star(x - Math.cos(((i + (n === 12 ? 0.5 : 0)) * TAU) / n) * r, y - Math.sin(((i + (n === 12 ? 0.5 : 0)) * TAU) / n) * r, 4, R - 3, (R - 3) * 0.44, (i * TAU) / n);
    return s ? pane(JEWEL[(c + 1 + (i & 1)) % 7], 1.35 * s, e + 0.6) : pane(JEWEL[c], 0.9, Math.min(e + 0.6, R - 2 - d + 0.6));
  }
  return pane(JEWEL[5], 0.62, 5);
}

/** light thrown down by a tall window: a pointed shape on the slant, barred and coloured. 0 = none */
function thrown(x: number, y: number): [number, RGB] | null {
  const W = 250, H = 210, i0 = Math.floor(x / W), j0 = Math.floor(y / H);
  for (let j = j0 - 1; j <= j0 + 1; j++)
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      if (rnd(i, j, 1520) > 0.62) continue;
      // (sheared: the sun stands low to the left)
      const dy = y - (j + 0.5 + (rnd(i, j, 1521) - 0.5) * 0.5) * H, dx = x - (i + 0.5 + (rnd(i, j, 1522) - 0.5) * 0.5) * W - dy * 0.62, wide = 27, tall = 78, v = dy + tall;
      if (Math.abs(dx) > wide || v < 0 || v > tall * 2) continue;
      if (v < 46 && Math.hypot(Math.abs(dx) + 22, v - 46) > wide + 22) continue;
      const m = Math.min(Math.abs(dx), Math.abs(Math.abs(dx) - wide)), bar = Math.min(mod(v - 10, 24), 24 - mod(v - 10, 24));
      if (m < 1.6 || bar < 1.4) continue;
      const r = Math.floor((v - 10) / 24), s = dx < 0 ? 0 : 1, fade = Math.min(1, (tall * 2 - v) / 60);
      return [(0.55 + rnd(r, s, 1523) * 0.45) * fade, JEWEL[Math.floor(rnd(i * 7 + r, j * 5 + s, 1524) * 7)]];
    }
  return null;
}

export function bakeChoir(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S, art: [number, number, number][] = [];
  for (let j = Math.round(Y / 470) - 1; j <= Math.round(Y / 470) + 1; j++)
    for (let i = Math.round(X / 540) - 1; i <= Math.round(X / 540) + 1; i++) {
      const q = roseAt(i, j);
      if (q && Math.abs(q[0] - X - 32) < ROUND + 33 && Math.abs(q[1] - Y - 32) < ROUND + 33) art.push(q);
    }
  // the notes of the tune, one to a cell where the lines pass
  const notes: [number, number, number][] = [], B = 30, tune = (x: number, y: number) => wander(x, y, 1530, 270);
  for (let j = Math.floor((Y - 20) / B); j <= Math.floor((Y + S + 20) / B); j++)
    for (let i = Math.floor((X - 20) / B); i <= Math.floor((X + S + 20) / B); i++) {
      const u = (i + 0.25 + rnd(i, j, 1531) * 0.5) * B, v = (j + 0.25 + rnd(i, j, 1532) * 0.5) * B;
      if (Math.abs(tune(u, v)) < 13 && rnd(i, j, 1533) < 0.85) notes.push([Math.round(u), Math.round(v), rnd(i, j, 1534)]);
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 1537), on = art.find(([a, b]) => Math.hypot(wx - a + 0.5, wy - b + 0.5) < ROUND);
      if (on) {
        const [r, g, b, a] = rose(wx - on[0] + 0.5, wy - on[1] + 0.5, on[2]), t = 0.86;
        px[i] = seen(r * t, g * t, b * t, a);
        if (a > 128 && dot > 0.99) grain.push(wx, wy, dot * 9999);
        continue;
      }
      let r = 0, g = 0, b = 0, a = 0;
      const put = (c: RGB, k: number) => { r = c[0] * k; g = c[1] * k; b = c[2] * k; };
      const river = Math.abs(wander(wx, wy, 1536, 330)), T = tune(wx, wy);
      if (river < 22.4) {
        // a ribbon of stained glass, pane by pane, its colours running into each other along the way
        if (river > 20) put(GOLD, river > 21.4 ? 0.5 : 0.86);
        else if (river > 18.6) put(LEAD, 1);
        else {
          plate(wx / 13, wy / 13, 1538);
          const e = eD * 13, hue = mod(noise(wx / 210, wy / 190, 1539) * 9 + eCell * 1.7 + 14, 7), c = JEWEL[Math.floor(hue)], k = 0.72 + eCell * 0.5;
          if (e < 0.85) put(LEAD, 1);
          else { put(c, k * (e < 1.9 ? 1.4 : 1)); a = GLASS(0.24 + eCell * 0.16); }
          if (eCell > 0.9 && e > 3 && dot > 0.985) grain.push(wx, wy, dot * 9999);
        }
      } else {
        // marble in lozenges, a small square of gold where four of them meet
        const C = 27, p = (wx + wy * 1.5) / C, q = (wx - wy * 1.5) / C, pi = Math.floor(p), qi = Math.floor(q), fp = p - pi, fq = q - qi, e = Math.min(fp, 1 - fp, fq, 1 - fq) * C * 0.66;
        const kx = Math.min(fp, 1 - fp), ky = Math.min(fq, 1 - fq), stud = kx + ky, n = rnd(pi, qi, 1540), dark = (pi + qi) & 1;
        const vein = Math.abs(noise(wx / 26 + n * 40, wy / 20 + n * 30, 1541)), far = 0.92 + noise(wx / 150, wy / 130, 1542) * 0.34;
        if (stud < 0.15) put(dark ? GOLD : PEARL, (stud < 0.1 ? 0.62 : 0.3) * far);
        else if (e < 0.8) put(LEAD, 1.2);
        else {
          const face = dark ? PLUM : SLATE, up = fp < fq ? fp < 0.5 : fq > 0.5;
          put(n > 0.93 ? [84, 46, 84] : face, (0.84 + n * 0.22 + (e < 1.8 ? (up ? 0.24 : -0.18) : 0)) * far);
          if (river < 24.6) { r *= 0.5; g *= 0.5; b *= 0.6; }
          if (vein < 0.03 && e > 1.8) { r += 14; g += 12; b += 24; }
          if (n > 0.965 && e > 2.5) { const [s] = star((fp + fq - 1) * C * 0.5, (fp - fq) * C * 0.34, 4, 6.5, 2); if (s) put(GOLD, s * 0.8 * far); }
        }
        const A = Math.abs(T);
        if (A < 19) {
          // the tune: five lines of gold, and its notes
          const near = notes.find(([u, v]) => Math.abs(wx - u) < 8 && wy - v < 5 && wy - v > -14);
          let h = 0;
          if (near) { const dx = wx - near[0], dy = wy - near[1]; h = Math.hypot(dx * 0.85 - dy * 0.3, dy * 1.2) < 3.6 ? 1 : (dx === 3 && dy < 1 && dy > -13) || (near[2] > 0.5 && dy < -9 && dy > -13 + (dx - 3) * 0.6 && dx > 3 && dx < 8 && dy < -9 + (dx - 3) * 0.6) ? 0.85 : 0; }
          if (h) { put([206, 160, 84], h); a = GLOW(0.12); if (dot > 0.97) veins.push(i, wx * 0.03 + wy * 0.02); }
          else {
            r *= 0.72; g *= 0.7; b *= 0.86;
            if ([-13, -6.5, 0, 6.5, 13].some((v) => Math.abs(T - v) < 0.62) && Math.abs(tune(wx + 1, wy) - T) + Math.abs(tune(wx, wy + 1) - T) > 0.5) { put(GOLD, 0.66); if (mod(wx + wy, 2) < 1) veins.push(i, wx * 0.03 + wy * 0.02); }
            else if (A > 17.6) put(GOLD, 0.42);
          }
        }
        const L = thrown(wx, wy);
        if (L) {
          const [k, c] = L;
          r = r * (1 + k * 0.3) + c[0] * k * 0.42;
          g = g * (1 + k * 0.3) + c[1] * k * 0.42;
          b = b * (1 + k * 0.3) + c[2] * k * 0.42;
          a = a || GLOW(k * 0.16);
        }
        if (dot > 0.9993) grain.push(wx, wy, dot * 9999);
      }
      px[i] = seen(r, g, b, a);
    }
  return toChunk(px, veins, grain);
}
