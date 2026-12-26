// The last screen: a deck of midnight glass stones where the three halls run together, inlaid with counters and lit
// traces that all lead somewhere else, and worn through to what lies behind the picture: a sky made of squares.
import { ln, noise, pack, rnd, S, toChunk, wander, type Chunk } from './common';

const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));
type RGB = [number, number, number];
const TAU = Math.PI * 2;
const mod = (v: number, m: number) => ((v % m) + m) % m;
/** the lights of the block factory, the maze and the palace, and the last machine's own */
const HUES: RGB[] = [[74, 228, 255], [255, 74, 208], [255, 200, 80], [90, 240, 192], [138, 106, 255]];
const STEEL: RGB = [112, 104, 176];

// ---------------- behind the picture ----------------
export const SKY = 512;
/** a sky in squares of four: two arms of a galaxy, a banded planet, stars; the top 8 bits make some of them twinkle */
export function bakeSky() {
  const N = SKY, d = new Uint32Array(N * N), C = 4, near = (v: number) => mod(v + N / 2, N) - N / 2;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const qx = Math.floor(x / C), qy = Math.floor(y / C), X = qx * C + 2, Y = qy * C + 2, n = N / C;
      const u = near(X - 180), v = near(Y - 200), l = Math.hypot(u, v), a = Math.atan2(v, u);
      const arm = Math.max(0, Math.cos(2 * a - l * 0.036 + noise(qx / 16, qy / 16, 1101, 8) * 2.4)) ** 2 * Math.exp(-l / 130), core = Math.exp(-((l / 34) ** 2));
      const cloud = 0.5 + noise(qx / 16, qy / 16, 1102, 8) * 0.9 + noise(qx / 4, qy / 4, 1103, 32) * 0.35, dust = 0.5 + noise(qx / 32, qy / 32, 1104, 4);
      let r = 12 + 26 * cloud * dust, g = 8 + 10 * cloud * (1 - dust), b = 30 + 44 * cloud, ph = 0;
      const w = arm * (0.6 + cloud * 0.8), hue = 0.5 + 0.5 * Math.sin(l * 0.03 + a);
      r += w * (200 * hue + 40); g += w * (90 + 70 * (1 - hue)); b += w * 210;
      r += core * 200; g += core * 170; b += core * 190;
      // the planet, in bands, half of it in shadow
      const px = near(X - 412), py = near(Y - 390), pr = Math.hypot(px, py);
      if (pr < 62) {
        const band = Math.floor((py + px * 0.25 + 90) / 9), lit = Math.max(0.12, Math.min(1, 0.75 - (px * 0.7 + py * 0.7) / 74)), c = band % 3 === 0 ? [255, 120, 150] : band % 3 === 1 ? [180, 84, 214] : [104, 62, 190];
        r = c[0] * lit; g = c[1] * lit; b = c[2] * lit;
      } else {
        const q = Math.hypot(px * 0.92 + py * 0.39, (py * 0.92 - px * 0.39) * 3.4);
        if (q > 84 && q < 112 && Math.floor(q / 5) % 3) { r = 214; g = 172; b = 120; if (py > 0 && pr < 70) { r *= 0.5; g *= 0.5; b *= 0.5; } }
        else {
          const s = rnd(mod(qx, n), mod(qy, n), 1105);
          if (s > 0.972) { const k = 0.5 + rnd(qx, qy, 1106) * 0.5, c = HUES[Math.floor(rnd(qx, qy, 1107) * 5)]; r = 110 + c[0] * 0.5 * k; g = 110 + c[1] * 0.5 * k; b = 130 + c[2] * 0.4 * k; if (s > 0.988) ph = 1 + Math.floor(rnd(qx, qy, 1108) * 254); }
        }
      }
      // each square a little darker at its edge
      const e = x % C === C - 1 || y % C === C - 1 ? 0.8 : 1;
      d[y * N + x] = pack(Math.min(220, r * e), Math.min(220, g * e), Math.min(220, b * e), ph);
    }
  return d;
}

// ---------------- the great counters ----------------
export const DIAL = 112;
/** seven bars: middle, and whether it lies */
const BARS: [number, number, boolean][] = [[0, -1, true], [0.5, -0.5, false], [0.5, 0.5, false], [0, 1, true], [-0.5, 0.5, false], [-0.5, -0.5, false], [0, 0, true]];
const LIT = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
/** distance inside the nearest bar of number n (negative outside), and whether that bar is lit */
function seven(x: number, y: number, n: number, L: number, th: number): [number, boolean] {
  let best = -99, on = false;
  for (let i = 0; i < 7; i++) {
    const [u, v, flat] = BARS[i], dx = Math.abs(x - u * L), dy = Math.abs(y - v * L), a = flat ? dx : dy, b = flat ? dy : dx, d = Math.min(th - b, (L / 2 - 0.8 - a - b) * 0.72);
    if (d > best) (best = d), (on = !!((LIT[n] >> i) & 1));
  }
  return [best, on];
}
export function dialAt(i: number, j: number): [number, number, number] | null {
  if (!i && !j) return [0, 0, 0];
  if (rnd(i, j, 1110) > 0.72) return null;
  return [Math.round((i + (rnd(i, j, 1111) - 0.5) * 0.4) * 560), Math.round((j + (rnd(i, j, 1112) - 0.5) * 0.4) * 470), 1 + Math.floor(rnd(i, j, 1113) * 9)];
}
function dial(x: number, y: number, n: number): [number, number, number, number] {
  const l = Math.hypot(x, y), a = Math.atan2(y, x), hue = HUES[n % 5], two = HUES[(n + 1) % 5];
  if (l > DIAL - 2) return [6, 5, 16, 0];
  if (l > DIAL - 6) { const k = l > DIAL - 3.2 ? 0.55 : 0.9 - ((x * 0.6 + y * 0.8) / l) * 0.4; return [STEEL[0] * k, STEEL[1] * k, STEEL[2] * k, 0]; }
  if (l > DIAL - 26) {
    // sixty marks, every fifth a long one
    const q = mod((a / TAU) * 60 + 0.5, 1) - 0.5, i = mod(Math.floor((a / TAU) * 60 + 0.5), 60), big = i % 5 === 0, wide = Math.abs((q * TAU * l) / 60), len = big ? 14 : 7;
    if (wide < (big ? 1.7 : 0.9) && l > DIAL - 10 - len && l < DIAL - 9.5) { const c = big ? hue : two, k = big ? 0.42 : 0.26; return [c[0] * k, c[1] * k, c[2] * k, GLOW(big ? 0.34 : 0.12)]; }
    return [13, 10, 30, 0];
  }
  if (l > DIAL - 28.5) return [STEEL[0] * 0.6, STEEL[1] * 0.6, STEEL[2] * 0.6, 0];
  // three rings of squares like the picture they came from
  const [d, on] = seven(x, y, n, 44, 8.5);
  if (d > -2.6) {
    if (d < 0) return [5, 4, 14, 0];
    if (!on) return d < 1.1 ? [34, 28, 66, 0] : [20, 16, 44, 0];
    const k = d < 1.2 ? 0.5 : d > 4.6 ? 0.42 : 0.3;
    return [hue[0] * k + 6, hue[1] * k + 4, hue[2] * k + 10, GLOW(0.2)];
  }
  if (l > 78) { const s = (Math.floor((a / TAU) * 72) + Math.floor(l / 3)) & 1; return s ? [24, 18, 52, 0] : [17, 13, 40, 0]; }
  if (l > 76.4) return [STEEL[0] * 0.5, STEEL[1] * 0.5, STEEL[2] * 0.5, 0];
  return [9, 7, 22, GLASS(0.42)];
}

// ---------------- the deck ----------------
/** three kinds of paving, each a memory of a hall: fitted pieces, lanes, harlequin */
function block(x: number, y: number): [number, number, number] {
  // bricks of four squares, laid in steps
  const C = 16, i = Math.floor(x / C), j = Math.floor(y / C), m = mod(i + j * 2, 4), id = rnd(i - m + j, j, 1121), fx = mod(x, C), fy = mod(y, C);
  const e = fy < 1.2 || (m === 0 && fx < 1.2) ? 1.6 : fy > C - 2 || (m === 3 && fx > C - 2) ? 0.5 : 1;
  return [e, id, fx > 5 && fx < 10 && fy > 5 && fy < 10 ? 1.25 : 1];
}
function lanes(x: number, y: number): [number, number, number] {
  const C = 24, i = Math.floor(x / C), j = Math.floor(y / C), fx = mod(x, C), fy = mod(y, C), k = rnd(i, j, 1122) > 0.5, d = k ? Math.abs(fx - fy) : Math.abs(fx + fy - C), e = Math.min(fx, fy, C - fx, C - fy);
  return [d < 1.4 ? 1.9 : d < 4.5 ? 0.55 : e < 1 ? 0.6 : 1, rnd(i, j, 1123), 1];
}
function lozenge(x: number, y: number): [number, number, number] {
  const u = x / 28 + y / 40, v = x / 28 - y / 40, i = Math.floor(u), j = Math.floor(v), e = Math.min(u - i, 1 - u + i, v - j, 1 - v + j);
  return [e < 0.035 ? 1.9 : (i + j) & 1 ? 1.15 : 0.82, rnd(i, j, 1124), 1];
}
const BASE: RGB[] = [[27, 25, 66], [16, 34, 56], [44, 20, 58]];

export function bakeOvertime(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], X = cx * S, Y = cy * S, art: [number, number, number][] = [];
  for (let j = Math.round(Y / 470) - 1; j <= Math.round(Y / 470) + 1; j++)
    for (let i = Math.round(X / 560) - 1; i <= Math.round(X / 560) + 1; i++) {
      const q = dialAt(i, j);
      if (q && Math.abs(q[0] - X - 32) < DIAL + 32 && Math.abs(q[1] - Y - 32) < DIAL + 32) art.push(q);
    }
  // small counters let into the paving
  const small: [number, number, number, RGB, number][] = [];
  for (let j = Math.floor((Y - 40) / 128); j <= Math.floor((Y + S + 40) / 128); j++)
    for (let i = Math.floor((X - 60) / 128); i <= Math.floor((X + S + 60) / 128); i++) {
      const q = rnd(i, j, 1130);
      if (q < 0.42) small.push([Math.round((i + 0.3 + rnd(i, j, 1131) * 0.4) * 128), Math.round((j + 0.3 + rnd(i, j, 1132) * 0.4) * 128), Math.floor(rnd(i, j, 1133) * 1000), HUES[Math.floor(q * 97) % 5], q]);
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 1120), on = art.find(([a, b]) => Math.hypot(wx - a + 0.5, wy - b + 0.5) < DIAL);
      if (on) {
        const [r, g, b, a] = dial(wx - on[0] + 0.5, wy - on[1] + 0.5, on[2]), t = 1 + (dot - 0.5) * 0.05;
        px[i] = pack(r * t, g * t, b * t, a);
        if (a >= GLOW(0.3)) veins.push(i, Math.atan2(wy - on[1], wx - on[0]) * 3);
        continue;
      }
      let t = 1 + noise(wx / 110, wy / 90, 1134) * 0.34 + (dot - 0.5) * 0.06, r = 0, g = 0, b = 0, a = 0;
      t += 0.2 * Math.max(0, noise((wx + wy) / 60, (wx - wy) / 260, 1135));
      const part = noise(wx / 230, wy / 200, 1136), kind = part > 0.12 ? 0 : part < -0.12 ? 2 : 1, near = Math.min(Math.abs(part - 0.12), Math.abs(part + 0.12)) / 0.0042;
      // worn through: the hole's edge goes in squares of eight, smaller and smaller
      const holeAt = (c: number, s: number) => noise((Math.floor(wx / c) + 0.5) * c / 150 + 7, (Math.floor(wy / c) + 0.5) * c / 130, 1137) + (rnd(Math.floor(wx / c), Math.floor(wy / c), s) - 0.5) * 0.12, H = holeAt(8, 1138);
      const line = wander(wx, wy, 1140, 250), D = Math.abs(line);
      const badge = small.find(([sx, sy, , , q]) => Math.abs(wx - sx) < (q < 0.2 ? 32 : 19) && Math.abs(wy - sy) < 17);
      if (badge) {
        // a counter in a steel frame: one number or two
        const [sx, sy, n, hue, q] = badge, W = q < 0.2 ? 32 : 19, e = Math.min(W - Math.abs(wx - sx), 17 - Math.abs(wy - sy));
        t = 1;
        if (Math.abs(wx - sx) > W - 4 && Math.abs(wy - sy) > 13) [r, g, b] = [8, 6, 20];
        else if (e < 2) { const k = wx - sx + (wy - sy) < 0 ? 0.85 : 0.45; [r, g, b] = [STEEL[0] * k, STEEL[1] * k, STEEL[2] * k]; }
        else {
          const [d, lit] = q < 0.2 ? seven(wx - sx - (wx < sx ? -13 : 13), wy - sy, wx < sx ? Math.floor(n / 10) % 10 : n % 10, 9.5, 1.8) : seven(wx - sx, wy - sy, n % 10, 9.5, 1.8);
          [r, g, b] = [9, 7, 22];
          if (d > 0) { const k = lit ? 0.5 : 0.09; [r, g, b] = [9 + hue[0] * k, 7 + hue[1] * k, 22 + hue[2] * k]; if (lit) a = GLOW(0.24); }
        }
      } else if (D < 6.5) {
        // a trace: a dark channel, a lit core, squares set along it
        const hue = HUES[part > 0.12 ? 0 : part < -0.12 ? 1 : 4], c = ln(D, 1.1);
        t = 1;
        if (D > 5) [r, g, b] = [52, 46, 96];
        else [r, g, b] = [8 + hue[0] * 0.38 * c, 7 + hue[1] * 0.38 * c, 20 + hue[2] * 0.38 * c];
        if (c > 0.5) { a = GLOW(0.34); veins.push(i, (wx * 0.7 + wy) * 0.05); }
      } else if (H > 0.2) {
        // the sky; right at the edge lie a few squares that have not let go yet
        const lone = H < 0.29 && rnd(Math.floor(wx / 8), Math.floor(wy / 8), 1139) > 0.72;
        if (lone) { const q = Math.min(mod(wx, 8), mod(wy, 8)), hue = HUES[Math.floor(rnd(Math.floor(wx / 8), Math.floor(wy / 8), 1141) * 5)], k = q === 0 ? 0.34 : 0.15; [r, g, b] = [18 + hue[0] * k, 14 + hue[1] * k, 34 + hue[2] * k]; t = 1; }
        else { const s = noise((wx + wy) / 26, (wx - wy) / 190, 1142), k = s > 0.22 ? Math.min(1, (s - 0.22) * 9) : 0; [r, g, b] = [5 + 10 * k, 4 + 8 * k, 10 + 14 * k]; t = 1; a = GLASS(0.8); }
      } else if (H > 0.165) {
        // the lit rim of the hole
        const hue = HUES[Math.floor(noise(wx / 300, wy / 300, 1143) * 2.4 + 2.5) % 5], k = H > 0.185 ? 0.4 : 0.2;
        [r, g, b] = [14 + hue[0] * k, 11 + hue[1] * k, 26 + hue[2] * k];
        t = 1;
        if (H > 0.185) a = GLOW(0.16);
      } else if (near < 5) {
        const k = near < 1.2 ? 0.9 : near < 2.2 ? 0.4 : near > 4 ? 0.55 : 0.12;
        [r, g, b] = [STEEL[0] * k, STEEL[1] * k, STEEL[2] * k];
        t = 1;
      } else {
        const [e, id, core] = kind === 0 ? block(wx, wy) : kind === 1 ? lanes(wx, wy) : lozenge(wx, wy), c = BASE[kind], k = e * core * (0.82 + id * 0.36);
        [r, g, b] = [c[0] * k, c[1] * k, c[2] * k];
        // now and then a stone keeps the colour of the hall it came from
        if (id > 0.93 && e <= 1.25) { const hue = HUES[kind === 0 ? 0 : kind === 1 ? 3 : 2], m = core > 1 ? 0.3 : 0.11; r += hue[0] * m; g += hue[1] * m; b += hue[2] * m; if (core > 1) a = GLOW(0.18); }
      }
      px[i] = pack(r * t, g * t, b * t, a);
    }
  return toChunk(px, veins, []);
}
