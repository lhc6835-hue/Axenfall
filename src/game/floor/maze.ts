// The neon maze: hedges of light that never repeat, dark lanes strewn with crumbs of light, smoked glass with
// another maze far below it, and round clearings where a picture is set in coloured glass.
import { ln, noise, pack, rnd, S, toChunk, type Chunk } from './common';

const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));

type RGB = [number, number, number];
/** posts of the maze stand this far apart; each one holds a single wall to one of its neighbours, so no lane is ever shut */
const C = 44, HALF = 8;
const HUE: RGB[] = [[62, 116, 255], [40, 206, 255], [178, 84, 255], [255, 72, 176], [44, 222, 164]];
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

// ---------------- the maze below ----------------
export const WARREN = 512;
/** another maze seen from high above: colour in the low 24 bits, a phase for the lights that run through it in the top 8 */
export function bakeWarren() {
  const N = WARREN, d = new Uint32Array(N * N), G = 32, M = N / G, m = (v: number) => ((v % M) + M) % M;
  const way = (i: number, j: number) => Math.floor(rnd(m(i), m(j), 801) * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i0 = Math.floor(x / G), j0 = Math.floor(y / G);
      let best = 99, bi = 0, bj = 0;
      for (let j = j0 - 1; j <= j0 + 2; j++)
        for (let i = i0 - 1; i <= i0 + 2; i++) {
          const q = way(i, j), u = (x - i * G) * DX[q] + (y - j * G) * DY[q], v = Math.abs((x - i * G) * DY[q] - (y - j * G) * DX[q]), e = Math.max(v, u < 0 ? -u : u > G ? u - G : 0);
          if (e < best) { best = e; bi = i; bj = j; }
        }
      const f = 0.5 + noise(x / 128, y / 128, 803, 4), h = HUE[Math.floor(rnd(m(bi), m(bj), 802) * 2 + (f > 0.55 ? 2 : 0))];
      let r = 12 + 22 * f, g = 11 + 8 * (1 - f), b = 36 + 24 * f, a = 0;
      if (best < 4) {
        // roofs of the walls, some of them with lit windows
        const lamp = (x % 4) === 1 && (y % 4) === 2 && rnd(x, y, 804) > 0.45;
        [r, g, b] = lamp ? [h[0] * 0.5, h[1] * 0.5, h[2] * 0.5] : [20 + h[0] * 0.07, 17 + h[1] * 0.07, 44 + h[2] * 0.07];
      } else if (best < 5) [r, g, b] = [h[0] * 0.78, h[1] * 0.78, h[2] * 0.78];
      else {
        const k = Math.max(0, 0.26 - (best - 5) * 0.045);
        r += h[0] * k; g += h[1] * k; b += h[2] * k;
        // a line down the middle of the lane, with lights running along it
        const u = ((x % G) + G) % G, v = ((y % G) + G) % G;
        if (best > 9 && (u === 16 || v === 16)) {
          [r, g, b] = [255, 206, 116];
          a = ((u === 16 ? y : x) * 4 + Math.floor(rnd(u === 16 ? x : 0, u === 16 ? 0 : y, 805) * 8) * 32) & 255 || 1;
        }
      }
      d[y * N + x] = pack(r, g, b, a);
    }
  return d;
}

// ---------------- clearings ----------------
export const RING = 106;
/** pictures of nine squares by nine: key, padlock, gem, star, hourglass; a letter is a colour */
const ART = [
  ['..OOO....', '.OLLLO...', '.OL.LO...', '.OLLLO...', '..OOO....', '...O.....', '...OOL...', '...O.....', '...OOL...'],
  ['...III...', '..I...I..', '..I...I..', '.OOOOOOO.', '.OLLLLLO.', '.OLLJLLO.', '.OLLJLLO.', '.OLLLLLO.', '.OOOOOOO.'],
  ['..TTTTT..', '.TIITIIT.', 'TIIITIIIT', 'TTTTTTTTT', '.TIITIIT.', '..TIIIT..', '...TIT...', '....T....', '.........'],
  ['....O....', '...OOO...', '...OLO...', 'OOOOLOOOO', '.OLLLLLO.', '..OOLOO..', '..OOOOO..', '.OOO.OOO.', '.O.....O.'],
  ['ZZZZZZZZZ', '.ZOOOOOZ.', '..ZOOOZ..', '...ZOZ...', '....Z....', '...Z.Z...', '..Z.O.Z..', '.ZOOOOOZ.', 'ZZZZZZZZZ'],
];
const INK: Record<string, RGB> = { O: [255, 200, 70], L: [255, 142, 60], I: [70, 214, 255], J: [90, 110, 255], T: [184, 96, 255], Z: [255, 84, 150] };
export function clearingAt(i: number, j: number): [number, number, number] | null {
  if (!i && !j) return [0, 0, -1];
  if (rnd(i, j, 810) > 0.66) return null;
  return [Math.round((i + (rnd(i, j, 811) - 0.5) * 0.4) * 600), Math.round((j + (rnd(i, j, 812) - 0.5) * 0.4) * 480), Math.floor(rnd(i, j, 813) * ART.length)];
}
type Spot = [number, number, number, number];
/** the square at the heart of it all: a small old labyrinth let into the floor, quiet enough to fight on */
const YARD = 96;
function yard(x: number, y: number): Spot {
  const ax = Math.abs(x), ay = Math.abs(y), m = Math.max(ax, ay), W = 21, h0 = HUE[1], h1 = HUE[2];
  if (m > YARD - 2) return [8, 8, 20, 0];
  if (m > YARD - 5) return [58, 64, 114, 0];
  if (m > YARD - 11) {
    // studs along the rim
    const t = ax > ay ? y : x;
    return ((t % 12) + 12) % 12 < 2 && m > YARD - 9 && m < YARD - 6 ? [96, 92, 150, 0] : [16, 16, 38, 0];
  }
  if (m < 9) return m > 7 ? [20, 18, 42, 0] : m > 5 ? [104, 82, 60, GLOW(0.1)] : [40, 32, 58, 0];
  const n = Math.floor((m - 1) / W), inn = m - 1 - n * W, side = ax > ay ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3, t = ax > ay ? y : x, f = 0.5 + 0.5 * Math.sin((x + y) / 60), h: RGB = [h0[0] + (h1[0] - h0[0]) * f, h0[1] + (h1[1] - h0[1]) * f, h0[2] + (h1[2] - h0[2]) * f];
  const open = n > 0 && side === (n * 3 + 1) % 4 && Math.abs(t - ((n * 37) % 23) + 11) < 10;
  if (n > 0 && inn < 2 && !open) return inn < 1 ? [h[0] * 0.44, h[1] * 0.44, h[2] * 0.44, GLOW(0.34)] : [h[0] * 0.16, h[1] * 0.16, h[2] * 0.16, 0];
  // the lanes are laid with tiles, a few of them faintly coloured
  const u = Math.floor((x + 420) / 10.5), v = Math.floor((y + 420) / 10.5), q = rnd(u, v, 815), eu = ((x + 420) / 10.5) % 1, ev = ((y + 420) / 10.5) % 1, k = 0.12 * Math.max(0, 1 - Math.min(inn, W - inn) / 5) * +(n > 0) + (q > 0.8 ? 0.1 : 0.035);
  const e = eu < 0.1 || ev < 0.1 ? 0.6 : eu < 0.2 || ev < 0.2 ? 1.2 : 0.92 + q * 0.16;
  return [(13 + h[0] * k) * e, (13 + h[1] * k) * e, (31 + h[2] * k) * e, 0];
}
function clearing(x: number, y: number, kind: number): Spot {
  if (kind < 0) return yard(x + 0.5, y + 0.5);
  const r = Math.hypot(x + 0.5, y + 0.5), hue = HUE[(kind * 2 + 1) % 5], two = HUE[(kind * 2 + 3) % 5];
  if (r > RING - 2) return [8, 8, 20, 0];
  if (r > RING - 5) return [66, 72, 126, 0];
  const line = (at: number, h: RGB, w: number): Spot | null => {
    const q = Math.abs(r - at);
    if (q < w) return [h[0] * 0.46, h[1] * 0.46, h[2] * 0.46, GLOW(0.5)];
    if (q < w + 5) { const k = 0.2 * (1 - (q - w) / 5); return [15 + h[0] * k, 14 + h[1] * k, 32 + h[2] * k, 0]; }
    return null;
  };
  const rim = line(RING - 11, two, 1) ?? line(RING - 24, hue, 0.8);
  if (rim) return rim;
  if (r > RING - 24) {
    // a round of marks like those on a dial
    const u = (((Math.atan2(y, x) / 6.2832) * 48) % 1 + 1) % 1, big = Math.round((Math.atan2(y, x) / 6.2832) * 48) % 4 === 0;
    return Math.abs(u - 0.5) > (big ? 0.34 : 0.43) && r < RING - 14 && r > RING - (big ? 22 : 19) ? [96, 92, 150, 0] : [17, 16, 38, 0];
  }
  const w = 12, i = Math.floor((x + 54) / w), j = Math.floor((y + 54) / w), lx = x + 54 - i * w, ly = y + 54 - j * w, me = ART[kind][j]?.[i] ?? '.';
  if (me === '.') return lx === 0 || ly === 0 ? [26, 27, 56, 0] : [11, 11, 28, GLASS(0.36)];
  const h = INK[me], edge = Math.min(lx, ly, w - 1 - lx, w - 1 - ly);
  let k = 0.25 - j * 0.008;
  if (edge < 1) k = lx < 1 || ly < 1 ? 0.44 : 0.12;
  else if (lx + ly < 8) k *= 1.22;
  return [h[0] * k, h[1] * k, h[2] * k, GLOW(0.16)];
}

export function bakeMaze(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], X = cx * S, Y = cy * S, art: [number, number, number][] = [];
  for (let j = Math.round(Y / 480) - 1; j <= Math.round(Y / 480) + 1; j++)
    for (let i = Math.round(X / 600) - 1; i <= Math.round(X / 600) + 1; i++) {
      const q = clearingAt(i, j);
      if (q && Math.abs(q[0] - X - 32) < RING + 32 && Math.abs(q[1] - Y - 32) < RING + 32) art.push(q);
    }
  const way = (i: number, j: number) => Math.floor(rnd(i, j, 820) * 4);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 821);
      const on = art.find(([a, b, k]) => (k < 0 ? Math.max(Math.abs(wx - a + 0.5), Math.abs(wy - b + 0.5)) < YARD : Math.hypot(wx - a + 0.5, wy - b + 0.5) < RING));
      if (on) {
        const [r, g, b, a] = clearing(wx - on[0], wy - on[1], on[2]), t = 1 + (dot - 0.5) * 0.05;
        px[i] = pack(r * t, g * t, b * t, a);
        continue;
      }
      // the nearest wall: how far it is, and whose
      const i0 = Math.floor(wx / C), j0 = Math.floor(wy / C);
      let d = 99, wi = 0, wj = 0, along = 0;
      for (let n = j0 - 1; n <= j0 + 2; n++)
        for (let m = i0 - 1; m <= i0 + 2; m++) {
          const q = way(m, n), u = (wx - m * C) * DX[q] + (wy - n * C) * DY[q], v = (wx - m * C) * DY[q] - (wy - n * C) * DX[q], e = Math.hypot(v, u < 0 ? u : u > C ? u - C : 0);
          if (e < d) { d = e; wi = m; wj = n; along = u; }
        }
      const area = noise(wx / 210, wy / 180, 822), hue = HUE[Math.floor(((area * 1.5 + 0.75) % 1 + 1) % 1 * 5)];
      let t = 1 + noise(wx / 90, wy / 80, 823) * 0.24 + noise(wx / 6, wy / 5, 824) * 0.06 + (dot - 0.5) * 0.05, r = 0, g = 0, b = 0, a = 0;
      const id = rnd(wi, wj, 825);
      if (d < HALF - 1.6) {
        // the body of the hedge: one of four fillings, each worn for a stretch
        const kind = Math.floor(rnd(Math.floor(wx / 176), Math.floor(wy / 176), 826) * 4);
        [r, g, b] = [15 + hue[0] * 0.06, 14 + hue[1] * 0.06, 36 + hue[2] * 0.08];
        const u = ((wx % 6) + 6) % 6, v = ((wy % 6) + 6) % 6;
        if (kind === 0) {
          // little blocks of glass, some of them lit
          const q = rnd(Math.floor(wx / 6), Math.floor(wy / 6), 827), k = u === 0 || v === 0 ? 0 : q > 0.7 ? 0.3 : q > 0.4 ? 0.13 : 0.05;
          r += hue[0] * k; g += hue[1] * k; b += hue[2] * k;
          if (u === 0 || v === 0) t *= 0.5;
        } else if (kind === 1) {
          if (d < 1) { const k = 0.4; r += hue[0] * k; g += hue[1] * k; b += hue[2] * k; veins.push(i, along * 0.14 + id * 40); }
        } else if (kind === 2) {
          if ((((wx + wy) % 7) + 7) % 7 < 2) { r += hue[0] * 0.14; g += hue[1] * 0.14; b += hue[2] * 0.14; }
        } else if (u === 2 && v === 2) { r += hue[0] * 0.4; g += hue[1] * 0.4; b += hue[2] * 0.4; }
        if (d > HALF - 3) t *= 0.72;
      } else if (d < HALF) {
        // the tube that runs all round it
        const k = 0.52;
        [r, g, b] = [hue[0] * k, hue[1] * k, hue[2] * k];
        a = GLOW(0.62);
        t = 1;
        if (id > 0.4) veins.push(i, (wx + wy) * 0.05 + id * 40);
      } else {
        // the lane
        const lx = ((wx % C) + C) % C, ly = ((wy % C) + C) % C, room = rnd(Math.floor(wx / (C * 2)), Math.floor(wy / (C * 2)), 828), glassy = room < 0.42;
        const mid = Math.abs(lx - 22) < 1 || Math.abs(ly - 22) < 1, near = Math.max(0, 0.2 - (d - HALF) * 0.028);
        if (glassy && d > HALF + 3) {
          const s = noise((wx + wy) / 26, (wx - wy) / 190, 829), k = s > 0.22 ? Math.min(1, (s - 0.22) * 9) : 0;
          [r, g, b] = [8 + 9 * k, 8 + 11 * k, 21 + 16 * k];
          a = GLASS(0.88 * (1 - k * 0.25));
          if (lx === 0 || ly === 0) { [r, g, b] = [34, 36, 68]; a = 0; }
        } else {
          const q = rnd(Math.floor(wx / 11), Math.floor(wy / 11), 830), u = ((wx % 11) + 11) % 11, v = ((wy % 11) + 11) % 11;
          [r, g, b] = [17, 17, 38];
          t *= 0.88 + q * 0.3;
          if (glassy) [r, g, b] = d < HALF + 2 ? [44, 47, 84] : [26, 28, 54];
          else if (u === 0 || v === 0) t *= 0.58;
          else if (u === 1 || v === 1) t *= 1.26;
          else if (room > 0.86 && q > 0.72) { r += hue[0] * 0.09; g += hue[1] * 0.09; b += hue[2] * 0.09; }
          r += hue[0] * near; g += hue[1] * near; b += hue[2] * near;
        }
        // crumbs of light down the middle, and here and there a great one
        const ci = Math.floor(wx / C), cj = Math.floor(wy / C), big = rnd(ci, cj, 831) > 0.94, R = Math.max(Math.abs(lx - 21.5), Math.abs(ly - 21.5));
        if (big && R < 13) {
          // (dull squares: nobody should take them for something flying)
          const k = R < 6 ? (R > 4 ? 0.4 : R > 2 ? 0.1 : 0.26) : 0.08 * Math.max(0, 1 - (R - 6) / 7);
          if (R < 6) { [r, g, b] = [20 + 255 * k, 18 + 190 * k, 34 + 90 * k]; a = 0; t = 1; }
          else { if (a) { r += 8; g += 8; b += 20; a = 0; } r += 255 * k; g += 190 * k; b += 100 * k; }
        } else if (mid && rnd(ci, cj, 832) > 0.24) {
          const s = Math.abs(ly - 22) < 1 && Math.abs(lx - 22) >= 1 ? wx : wy;
          if ((((s % 11) + 11) % 11) < 2 && !big) { [r, g, b] = [112, 94, 74]; a = 0; t = 1; }
        }
        // arrows let into the floor of some lanes
        const go = rnd(ci, cj, 833);
        if (go > 0.82 && !big && !glassy) {
          const q = way(ci, cj), f = (lx - 22) * DX[q] + (ly - 22) * DY[q], s = Math.abs((lx - 22) * DY[q] - (ly - 22) * DX[q]), k = ln(f + s - 5, 0.6) * +(s < 9) * 0.3;
          if (k) { r += hue[0] * k; g += hue[1] * k; b += hue[2] * k; veins.push(i, f * 0.2 + go * 60); }
        }
      }
      px[i] = pack(r * t, g * t, b * t, a);
    }
  return toChunk(px, veins, []);
}
