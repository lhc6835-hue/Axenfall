// The pinball palace: lacquer in wine and plum laid out as fans and harlequin, gilt between them, steel ramps that wind
// through the halls with arrows lit along them, panes of glass over the clockwork that drives it all, and great round tables.
import { ln, noise, pack, rnd, S, toChunk, wander, type Chunk } from './common';

const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));
type RGB = [number, number, number];
type Spot = [number, number, number, number];
const TAU = Math.PI * 2;
const mod = (v: number, m: number) => ((v % m) + m) % m;

const GOLD: RGB = [150, 104, 44], WINE: RGB = [54, 16, 32], PLUM: RGB = [30, 15, 46], TEAL: RGB = [10, 40, 50];
/** coloured glass of the lamps let into the floor */
const LAMP: RGB[] = [[255, 84, 104], [255, 190, 70], [70, 210, 255], [110, 236, 140], [214, 110, 255]];

// ---------------- the works below ----------------
export const WORKS = 512;
/** wheels: where, how wide, how many teeth, which metal, how deep they lie */
const WHEELS = [[96, 104, 78, 26, 0, 0], [262, 60, 56, 18, 1, 0], [410, 150, 88, 30, 0, 0], [220, 236, 70, 22, 2, 0], [62, 330, 62, 20, 1, 0], [338, 352, 82, 28, 0, 0], [168, 438, 58, 18, 2, 0], [474, 420, 60, 20, 1, 0], [330, 214, 30, 11, 1, 1], [168, 160, 26, 10, 0, 1], [118, 252, 30, 11, 2, 1], [236, 356, 34, 12, 0, 1], [432, 288, 34, 12, 2, 1], [28, 206, 24, 9, 0, 1], [420, 40, 28, 10, 2, 1], [262, 494, 30, 11, 1, 1]];
const METAL: RGB[] = [[196, 132, 58], [168, 84, 52], [122, 118, 146]];
/** clockwork seen through the floor: colour in the low 24 bits, a phase for the lights that run round the wheels in the top 8 */
export function bakeWorks() {
  const N = WORKS, d = new Uint32Array(N * N), near = (v: number) => mod(v + N / 2, N) - N / 2;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const f = 0.5 + noise(x / 128, y / 128, 903, 4);
      let r = 20 + 16 * f, g = 9 + 6 * f, b = 26 + 14 * (1 - f), a = 0, sh = 1;
      // a frame of girders behind it all
      const u = mod(x + y, 64), v = mod(x - y, 64);
      if (u < 5 || v < 5) { const e = u < 5 ? u : v, k = e === 0 ? 0.26 : e === 4 ? 0.06 : 0.14; r += 150 * k; g += 84 * k; b += 70 * k; }
      for (const [cx, cy, R, n, m, up] of WHEELS) {
        const dx = near(x - cx), dy = near(y - cy), l = Math.hypot(dx, dy);
        if (l > R + 14) continue;
        // it throws its shadow down and to the right
        const sl = Math.hypot(dx - 5, dy - 7);
        if (sl < R + 3) sh = Math.min(sh, 0.55);
        const t = (Math.atan2(dy, dx) / TAU) * n, tooth = Math.abs(mod(t, 1) - 0.5) * 2, rim = R + (tooth > 0.55 ? 0 : tooth > 0.4 ? -3 : -6);
        if (l > rim) continue;
        const hub = R * 0.26, inn = R * 0.72, sp = R > 50 ? 6 : 4, w = (Math.abs(mod((Math.atan2(dy, dx) / TAU) * sp, 1) - 0.5) * TAU * l) / sp;
        const solid = l > inn || l < hub || w < R * 0.07 + 1.5;
        if (!solid) continue;
        const c = METAL[m], lit = -(dx * 0.6 + dy * 0.8) / (l || 1);
        let k = (up ? 0.6 : 0.42) + 0.1 * lit;
        if (l > rim - 1.4) k += 0.2 + 0.2 * lit;
        else if (Math.abs(l - inn) < 1 || Math.abs(l - hub) < 1) k -= 0.18;
        else if (l > inn + 4 && l < inn + 5.4) k += 0.16;
        else if (l < hub * 0.45) k = l < hub * 0.45 - 1.5 ? 0.12 : 0.7;
        r = c[0] * k; g = c[1] * k; b = c[2] * k;
        a = 0;
        sh = 1;
        // lamps round the rim, lit one after another
        const lamps = Math.round(R / 5), q = mod((Math.atan2(dy, dx) / TAU) * lamps, 1) - 0.5, on = Math.hypot((q * TAU * l) / lamps, l - (inn + R - 6) / 2);
        if (R > 50 && on < 2.3) {
          const h = LAMP[(m + 1) % 5];
          r = h[0] * 0.8; g = h[1] * 0.8; b = h[2] * 0.8;
          a = ((Math.floor((Math.atan2(dy, dx) / TAU) * 256) + (up ? 90 : 0)) & 255) || 1;
        }
      }
      if (!a) { r *= sh; g *= sh; b *= sh; }
      d[y * N + x] = pack(Math.min(220, r), Math.min(220, g), Math.min(220, b), a);
    }
  return d;
}

// ---------------- the round tables ----------------
export const TABLE = 108;
/** pictures of nine squares by nine: crown, cherries, bell, clover, seven */
const ART = [
  ['.........', 'O...O...O', 'OO.OOO.OO', 'OLOOLOOLO', 'OLLLLLLLO', 'OLLRLRLLO', 'OLLLLLLLO', 'OOOOOOOOO', '.........'],
  ['.....GGG.', '....GG...', '...G.G...', '..G...G..', '.RRR.G...', 'RRLRR.RR.', 'RRRRRRLRR', '.RRR.RRRR', '......RR.'],
  ['....O....', '...OOO...', '..OLLOO..', '..OLOOO..', '..OLOOO..', '.OOLOOOO.', '.OOOOOOO.', 'RRRRRRRRR', '....R....'],
  ['...GGG...', '..GGLGG..', '..GGGGG..', 'GGG.G.GGG', 'GLGGGGGLG', 'GGG.G.GGG', '....G....', '...GG....', '..GG.....'],
  ['RRRRRRRRR', 'RLLLLLLLR', 'RRRRRRLLR', '....RLLR.', '...RLLR..', '..RLLR...', '..RLLR...', '..RLLR...', '..RRRR...'],
];
const INK: Record<string, RGB> = { O: [255, 186, 62], L: [255, 236, 170], R: [255, 74, 96], G: [96, 226, 128] };
export function tableAt(i: number, j: number): [number, number, number] | null {
  if (!i && !j) return [0, 0, -1];
  if (rnd(i, j, 910) > 0.7) return null;
  return [Math.round((i + (rnd(i, j, 911) - 0.5) * 0.4) * 560), Math.round((j + (rnd(i, j, 912) - 0.5) * 0.4) * 460), Math.floor(rnd(i, j, 913) * ART.length)];
}
/** a star of n points inlaid in two tones: 0 outside, else how bright; `e`: how far inside its edge */
function star(x: number, y: number, n: number, R: number, r: number, turn = 0): [number, number] {
  const l = Math.hypot(x, y), t = mod((Math.atan2(y, x) - turn) / TAU * n + 0.5, 1) - 0.5, o = Math.abs(t) * 2, edge = R - (R - r) * o;
  return l > edge ? [0, l - edge] : [t > 0 ? 1.25 : 0.72, edge - l];
}
function table(x: number, y: number, kind: number): Spot {
  const l = Math.hypot(x, y), hue = LAMP[mod(kind * 2 + 1, 5)], two = LAMP[mod(kind + 3, 5)], home = kind < 0;
  const a = Math.atan2(y, x) / TAU;
  if (l > TABLE - 2) return [14, 6, 16, 0];
  if (l > TABLE - 7) {
    // a gilt rail: one bright line where it faces the light
    const f = -(x * 0.6 + y * 0.8) / l, k = l > TABLE - 3.4 ? 0.5 : l > TABLE - 5 ? 0.95 + f * 0.4 : 0.62 - f * 0.2;
    return [GOLD[0] * k, GOLD[1] * k, GOLD[2] * k, 0];
  }
  if (l > TABLE - 22) {
    // lamps in a dark channel, every fourth a great one
    const n = 36, q = mod(a * n, 1) - 0.5, i = Math.floor(mod(a * n, n)), big = i % 3 === 0, d = Math.hypot((q * TAU * l) / n, l - (TABLE - 14.5)), R = big ? 4 : 2.2, h = big ? hue : two;
    if (d < R) { const k = d > R - 1.1 ? 0.2 : 0.4; return [h[0] * k, h[1] * k, h[2] * k, GLOW(0.3)]; }
    return d < R + 1 ? [78, 54, 30, 0] : [21, 10, 24, 0];
  }
  if (l > TABLE - 24.5) return [GOLD[0] * 0.66, GOLD[1] * 0.66, GOLD[2] * 0.66, 0];
  if (l > 60) {
    // a wheel of wedges with a thin gilt line between them
    const n = 24, t = mod(a * n, 1), i = Math.floor(mod(a * n, n)), w = (Math.min(t, 1 - t) * TAU * l) / n, c = i % 6 === 0 ? TEAL : i & 1 ? WINE : PLUM, k = 1.02 + (l - 60) * 0.006;
    if (w < 0.6) return [GOLD[0] * 0.55, GOLD[1] * 0.55, GOLD[2] * 0.55, 0];
    // a point of the great star reaches out over every other wedge
    const [s, e] = star(x, y, 12, 80, 58);
    if (s) return e < 1.2 ? [GOLD[0] * 0.75, GOLD[1] * 0.75, GOLD[2] * 0.75, 0] : [(74 + hue[0] * 0.05) * s * 0.8, (32 + hue[1] * 0.05) * s * 0.8, (40 + hue[2] * 0.05) * s * 0.8, 0];
    return [c[0] * k, c[1] * k, c[2] * k, 0];
  }
  if (l > 57.6) return [GOLD[0] * 0.8, GOLD[1] * 0.8, GOLD[2] * 0.8, 0];
  if (home) {
    // the middle of the first table stays quiet: one star on dark lacquer
    const [s, e] = star(x, y, 8, 52, 21);
    if (s) return e < 1.1 ? [GOLD[0] * 0.7, GOLD[1] * 0.7, GOLD[2] * 0.7, 0] : l < 9 ? (l > 7.6 ? [GOLD[0] * 0.8, GOLD[1] * 0.8, GOLD[2] * 0.8, 0] : [92, 30, 44, GLOW(0.12)]) : [66 * s, 20 * s, 34 * s, 0];
    const [q, f] = star(x, y, 8, 40, 25, TAU / 16);
    if (q) return f < 1 ? [GOLD[0] * 0.45, GOLD[1] * 0.45, GOLD[2] * 0.45, 0] : [34 * q, 18 * q, 52 * q, 0];
    return [18, 9, 26, 0];
  }
  const w = 9, i = Math.floor((x + 40.5) / w), j = Math.floor((y + 40.5) / w), me = ART[kind][j]?.[i] ?? '.';
  if (me === '.') return [12, 6, 18, GLASS(0.62)];
  const c = INK[me], u = x + 40.5 - i * w, v = y + 40.5 - j * w, edge = Math.min(u, v, w - u, w - v);
  const k = edge < 1 ? (u < 1 || v < 1 ? 0.44 : 0.13) : u + v < 6 ? 0.32 : 0.25;
  return [c[0] * k, c[1] * k, c[2] * k, GLOW(0.16)];
}

// ---------------- lacquer ----------------
/** fans laid like the scales of a fish, each with its rays and its gilt rim */
function fans(x: number, y: number): [RGB, number] {
  const R = 30, H = 15;
  // rows further down lie over those above them: the lowest circle that reaches this spot is the one seen
  for (let j = Math.floor(y / H) + 2; j >= Math.floor(y / H) - 1; j--) {
    const off = mod(j, 2) * R, i = Math.round((x - off) / (R * 2)), cx = i * R * 2 + off, cy = j * H, dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy);
    if (l > R || dy > 0.5) continue;
    const c = rnd(i, j, 921) > 0.86 ? TEAL : mod(j, 2) ? WINE : PLUM;
    if (l > R - 1.2) return [GOLD, 0.62];
    if (l > R - 4) return [c, 0.55];
    if (l > R - 5) return [GOLD, 0.34];
    if (l < 7) return l > 6 ? [GOLD, 0.45] : [c, 0.6];
    const t = mod((Math.atan2(-dy, dx) / Math.PI) * 9, 1);
    return [c, Math.floor((Math.atan2(-dy, dx) / Math.PI) * 9) & 1 ? 1.3 - t * 0.12 : 0.84];
  }
  return [PLUM, 0.7];
}
/** harlequin: tall lozenges with a stud at every crossing */
function harlequin(x: number, y: number): [RGB, number] {
  const W = 26, H = 40, u = x / W + y / H, v = x / W - y / H, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, e = Math.min(fu, 1 - fu, fv, 1 - fv), c = rnd(i, j, 922) > 0.84 ? TEAL : (i + j) & 1 ? WINE : PLUM;
  const cu = Math.abs(u - Math.round(u)), cv = Math.abs(v - Math.round(v));
  if (cu + cv < 0.13) return [GOLD, cu + cv < 0.07 ? 0.9 : 0.5];
  if (e < 0.03) return [GOLD, 0.4];
  return [c, (fu < 0.09 || fv > 0.91 ? 1.35 : fu > 0.91 || fv < 0.09 ? 0.7 : 1) * (0.92 + rnd(i, j, 923) * 0.2)];
}

// ---------------- the ramps ----------------
const rail = (x: number, y: number) => noise(x / 210, y / 168, 940) + 0.12 * noise(x / 63, y / 63, 941);
const GAP = 26;
/** the one spot of a cell that lies on the middle of a ramp, and which way the ramp runs there */
function arrowOf(i: number, j: number): [number, number, number, number] | null {
  if (Math.abs(rail((i + 0.5) * GAP, (j + 0.5) * GAP)) > 0.24) return null;
  let best = 1.1, x = 0, y = 0;
  for (let v = 1; v < GAP; v += 2)
    for (let u = 1; u < GAP; u += 2) {
      const d = Math.abs(wander(i * GAP + u, j * GAP + v, 940, 210));
      if (d < best) (best = d), (x = i * GAP + u), (y = j * GAP + v);
    }
  if (best > 1) return null;
  const gx = rail(x + 5, y) - rail(x - 5, y), gy = rail(x, y + 5) - rail(x, y - 5), l = Math.hypot(gx, gy) || 1;
  return [x, y, -gy / l, gx / l];
}
/** the arrows near a square, none too close to another */
function arrows(X: number, Y: number) {
  const at = new Map<string, [number, number, number, number, number]>(), i0 = Math.floor((X - 10) / GAP), i1 = Math.floor((X + S + 10) / GAP), j0 = Math.floor((Y - 10) / GAP), j1 = Math.floor((Y + S + 10) / GAP);
  for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) { const q = arrowOf(i, j); if (q) at.set(`${i},${j}`, [...q, rnd(i, j, 951)]); }
  const all = [...at.values()];
  return all.filter((q) => !all.some((o) => o !== q && o[4] > q[4] && Math.hypot(o[0] - q[0], o[1] - q[1]) < 19));
}

export function bakePalace(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], X = cx * S, Y = cy * S, art: [number, number, number][] = [];
  for (let j = Math.round(Y / 460) - 1; j <= Math.round(Y / 460) + 1; j++)
    for (let i = Math.round(X / 560) - 1; i <= Math.round(X / 560) + 1; i++) {
      const q = tableAt(i, j);
      if (q && Math.abs(q[0] - X - 32) < TABLE + 32 && Math.abs(q[1] - Y - 32) < TABLE + 32) art.push(q);
    }
  const go = arrows(X, Y);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 930), on = art.find(([a, b]) => Math.hypot(wx - a + 0.5, wy - b + 0.5) < TABLE);
      if (on) {
        const [r, g, b, a] = table(wx - on[0] + 0.5, wy - on[1] + 0.5, on[2]), t = 1 + (dot - 0.5) * 0.05;
        px[i] = pack(r * t, g * t, b * t, a);
        if (a >= 128 + 30 && Math.hypot(wx - on[0], wy - on[1]) > TABLE - 22) veins.push(i, (Math.atan2(wy - on[1], wx - on[0]) * 3));
        continue;
      }
      let t = 1 + noise(wx / 90, wy / 80, 931) * 0.26 + noise(wx / 5, wy / 28, 932) * 0.07 + (dot - 0.5) * 0.05, r = 0, g = 0, b = 0, a = 0;
      // a long soft gloss across the lacquer
      t += 0.16 * Math.max(0, noise((wx + wy) / 70, (wx - wy) / 240, 933));
      const ramp = wander(wx, wy, 940, 210), D = Math.abs(ramp), part = noise(wx / 200 + 40, wy / 170, 942), line = part > 0.05 ? part - 0.05 : -(part - 0.05), pd = line / 0.0042;
      if (D < 15) {
        // the ramp: two steel rails, a dark bed, arrows down its middle
        if (D > 10.4) {
          const k = D > 13.6 ? 0.34 : D > 12.4 ? (ramp > 0 ? 1.15 : 0.7) : D > 11.4 ? 0.8 : 0.4;
          [r, g, b] = [104 * k, 104 * k, 136 * k];
          t = 1;
        } else {
          [r, g, b] = D > 8.6 ? [14, 7, 20] : [24, 12, 30];
          for (const [ax, ay, ux, uy] of go) {
            const f = (wx - ax) * ux + (wy - ay) * uy, v = Math.abs((wx - ax) * uy - (wy - ay) * ux), e = f + v * 0.9;
            if (v > 6.5 || e < -1 || e > 4.6) continue;
            const lit = LAMP[Math.floor(mod(noise(ax / 400, ay / 400, 943) * 2 + 0.5, 1) * 5)], k = v > 5.6 || e < 0 || e > 3.8 ? 0.17 : 0.4;
            [r, g, b] = [18 + lit[0] * k, 8 + lit[1] * k, 22 + lit[2] * k];
            a = GLOW(0.2);
            t = 1;
            veins.push(i, (ax * ux + ay * uy) * 0.045);
          }
        }
      } else if (pd < 7 && Math.abs(part) < 0.4) {
        // where two patterns meet: a double gilt line with small stones between
        const k = pd < 1 ? 0.95 : pd < 2 ? 0.55 : pd > 5.6 ? 0.6 : 0;
        if (k) [r, g, b] = [GOLD[0] * k, GOLD[1] * k, GOLD[2] * k];
        else { const s = mod(wx - wy, 9) < 2 && mod(wx + wy, 9) < 5; [r, g, b] = s ? [92, 34, 44] : [20, 9, 24]; }
        t = 1;
      } else {
        const glassy = noise(wx / 120 + 9, wy / 110, 944);
        if (glassy > 0.2) {
          // a pane in a gilt frame
          if (glassy < 0.215) [r, g, b] = [GOLD[0] * 0.8, GOLD[1] * 0.8, GOLD[2] * 0.8];
          else if (glassy < 0.23) [r, g, b] = [GOLD[0] * 0.34, GOLD[1] * 0.34, GOLD[2] * 0.34];
          else {
            const s = noise((wx + wy) / 26, (wx - wy) / 190, 945), k = s > 0.2 ? Math.min(1, (s - 0.2) * 9) : 0, bar = mod(wx + wy, 56), bar2 = mod(wx - wy, 56);
            [r, g, b] = [10 + 13 * k, 5 + 8 * k, 14 + 11 * k];
            a = GLASS(0.94 * (1 - k * 0.25));
            if (bar < 1 || bar2 < 1) { [r, g, b] = [GOLD[0] * 0.42, GOLD[1] * 0.42, GOLD[2] * 0.42]; a = 0; }
          }
        } else {
          const [c, k] = part > 0.05 ? fans(wx, wy) : harlequin(wx, wy);
          [r, g, b] = [c[0] * k, c[1] * k, c[2] * k];
          // lamps let into the lacquer: a round one, a triangle or a bar, in threes
          const G = 96, gi = Math.floor(wx / G), gj = Math.floor(wy / G), q = rnd(gi, gj, 946);
          if (q > 0.56) {
            const lx = wx - gi * G - 24 - rnd(gi, gj, 947) * 48, ly = wy - gj * G - 24 - rnd(gi, gj, 948) * 48, turn = Math.floor(rnd(gi, gj, 949) * 4) * (TAU / 8), hue = LAMP[Math.floor(q * 91) % 5], kind = Math.floor(q * 53) % 3;
            for (let n = -1; n <= 1; n++) {
              const u = (lx - n * 17 * Math.cos(turn)), v = (ly - n * 17 * Math.sin(turn)), e = kind === 0 ? Math.hypot(u, v) - 5.5 : kind === 1 ? Math.max(Math.abs(u) * 0.87 + v * 0.5, -v) - 4 : Math.max(Math.abs(u * Math.sin(turn) - v * Math.cos(turn)) - 7, Math.abs(u * Math.cos(turn) + v * Math.sin(turn)) - 2.6);
              if (e > 1.6) continue;
              t = 1;
              if (e > 0) [r, g, b] = [GOLD[0] * 0.72, GOLD[1] * 0.72, GOLD[2] * 0.72];
              else { const m = e > -1.2 ? 0.17 : 0.33; [r, g, b] = [14 + hue[0] * m, 8 + hue[1] * m, 14 + hue[2] * m]; a = GLOW(0.22); if (ln(e + 2, 0.5)) veins.push(i, n * 1.6 + q * 40); }
            }
          }
        }
      }
      px[i] = pack(r * t, g * t, b * t, a);
    }
  return toChunk(px, veins, []);
}
