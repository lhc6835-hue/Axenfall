// Heaven's gate at dusk: terraces of blue marble inlaid with gold, great mosaics of the sun laid into them, banks of cloud
// lying over the edges, and where the terraces end a sea of evening clouds far below.
import { ln, noise, pack, rnd, S, sD, sKey, sLit, slab, toChunk, wander, type Chunk } from './common';

const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));
export type RGB = [number, number, number];
export type Spot = [number, number, number, number];
const TAU = Math.PI * 2;
export const mod = (v: number, m: number) => ((v % m) + m) % m;
export const GOLD: RGB = [176, 132, 62], PALE: RGB = [104, 120, 186], LAPIS: RGB = [28, 42, 104], ROSE: RGB = [98, 58, 104], NIGHT: RGB = [18, 24, 62];

// ---------------- the sea of clouds ----------------
export const VAULT = 512;
/** clouds in flat steps of light, low sun from the upper left; the gaps between them are deep and blue */
export function bakeVault() {
  const N = VAULT, d = new Uint32Array(N * N);
  // heaped cloud: big rounds with small ones on them
  const heap = (x: number, y: number) => 0.5 + noise(x / 128, y / 96, 1301, 4) * 0.9 + (0.5 - Math.abs(noise(x / 64, y / 51.2, 1302, 8))) * 0.34 + (0.5 - Math.abs(noise(x / 25.6, y / 23.27, 1303, 20))) * 0.2 - 0.27 + noise(x / 8, y / 8, 1304, 64) * 0.05;
  const STEPS: RGB[] = [[26, 34, 92], [44, 44, 112], [84, 62, 136], [138, 82, 146], [190, 108, 142], [218, 146, 136], [220, 188, 156], [220, 212, 192]];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const h = heap(x, y), lit = (h - heap(x - 6, y - 8)) * 5.5, dot = ((x & 1) * 2 + (y & 1) * 3) % 4 / 4;
      let k = h < 0.4 ? h * 1.6 : 2.2 + (h - 0.4) * 5.4 + lit * 3;
      k = Math.max(0, Math.min(7, Math.floor(k + dot * 0.7)));
      const c = STEPS[k], far = 0.86 + noise(x / 256, y / 256, 1305, 2) * 0.3;
      // here and there a star is already out in the blue
      const star = k < 1 && rnd(x, y, 1306) > 0.9965;
      d[y * N + x] = star ? pack(220, 214, 190, 0) : pack(Math.min(220, c[0] * far), Math.min(220, c[1] * far), Math.min(220, c[2] * far), 0);
    }
  return d;
}

// ---------------- the mosaics ----------------
export const SUN = 110;
export function sunAt(i: number, j: number): [number, number, number] | null {
  if (!i && !j) return [0, 0, 0];
  if (rnd(i, j, 1310) > 0.72) return null;
  return [Math.round((i + (rnd(i, j, 1311) - 0.5) * 0.4) * 540), Math.round((j + (rnd(i, j, 1312) - 0.5) * 0.4) * 460), 1 + Math.floor(rnd(i, j, 1313) * 3)];
}
/** a star of n points in two tones: brightness (0 outside), and how far from its edge */
export function star(x: number, y: number, n: number, R: number, r: number, turn = 0): [number, number] {
  const l = Math.hypot(x, y), t = mod(((Math.atan2(y, x) - turn) / TAU) * n + 0.5, 1) - 0.5, e = R - (R - r) * Math.abs(t) * 2;
  return l > e ? [0, l - e] : [t > 0 ? 1.22 : 0.74, e - l];
}
/** cloud scallops running round a circle: how far inside the wreath (x, y) lies */
function wreath(l: number, a: number, R: number, n: number) {
  const q = (mod((a / TAU) * n, 1) - 0.5) * ((TAU * R) / n);
  return R + Math.sqrt(Math.max(0, ((Math.PI * R) / n) ** 2 - q * q)) - l;
}
export const gild = (x: number, y: number, l: number, k: number): Spot => { const f = k * (0.86 - ((x * 0.6 + y * 0.8) / (l || 1)) * 0.34); return [GOLD[0] * f, GOLD[1] * f, GOLD[2] * f, 0]; };
function mosaic(x: number, y: number, kind: number): Spot {
  const l = Math.hypot(x, y), a = Math.atan2(y, x), at = rnd(Math.floor(x / 3), Math.floor(y / 3), 1320 + kind), tile = 0.9 + at * 0.2, c = (q: RGB, k: number, g = 0): Spot => [q[0] * k * tile, q[1] * k * tile, q[2] * k * tile, g];
  if (l > SUN - 2) return [12, 15, 42, 0];
  if (l > SUN - 6) return gild(x, y, l, l > SUN - 3.2 ? 0.55 : 1);
  if (l > SUN - 22) {
    // round the rim: sixteen small stars on night blue
    const n = 16, q = Math.round((a / TAU) * n), w = (q * TAU) / n, cx = Math.cos(w) * (SUN - 14), cy = Math.sin(w) * (SUN - 14), [s, e] = star(x - cx, y - cy, q & 1 ? 4 : 8, q & 1 ? 5 : 7.4, q & 1 ? 1.8 : 3.4, w);
    if (s) return q & 1 ? c(PALE, 1.25 * s, 0) : e < 0 ? c(GOLD, 1) : [GOLD[0] * s, GOLD[1] * s, GOLD[2] * s, GLOW(0.2)];
    return c(NIGHT, 1);
  }
  if (l > SUN - 25) return gild(x, y, l, 0.8);
  // a wreath of cloud lies against the inside of it, two banks deep
  const out = SUN - 25, w1 = wreath(out * 2 - 16 - l, a, out - 8, 22), w2 = wreath(out * 2 - 30 - l, a + 0.14, out - 15, 22);
  if (w1 > 0 && l > out - 17) return c(w1 < 1.4 ? [148, 168, 224] : PALE, w1 < 1.4 ? 0.95 : 0.84);
  if (w2 > 0 && l > out - 26) return c(w2 < 1.3 ? [128, 128, 198] : [70, 78, 146], w2 < 1.3 ? 0.9 : 0.92);
  // the sun: long rays, straight and waved in turn
  const n = 12, t = mod((a / TAU) * n * 2 + 0.5, 1) - 0.5, id = mod(Math.round((a / TAU) * n * 2), n * 2), wave = id & 1 ? Math.sin(l * 0.26) * 0.13 : 0, R0 = 26, R1 = id & 1 ? 54 : 63;
  if (l < R0 + 1.5) {
    if (l > R0 - 1.5) return gild(x, y, l, 0.95);
    const [s, e] = star(x, y, 8, 21, 9, kind ? 0 : TAU / 16);
    if (s) return e < 1 ? c(GOLD, 0.95) : l < 5 ? [150, 128, 96, GLOW(0.2)] : c(kind === 1 ? ROSE : kind === 2 ? PALE : [120, 92, 60], s, 0);
    return c(LAPIS, 0.85);
  }
  if (l < R1) {
    const f = (l - R0) / (R1 - R0), wide = 0.42 * (1 - f) + 0.02, o = Math.abs(t - wave * f);
    if (o < wide) return wide - o < 0.05 + 0.02 * f ? c(GOLD, 0.62) : t - wave * f > 0 ? c([150, 110, 56], 0.9) : c([112, 78, 52], 0.9);
  }
  return c(kind === 1 ? [46, 36, 96] : kind === 2 ? [24, 52, 104] : LAPIS, 0.92 + 0.2 * Math.sin(l * 0.12));
}

// ---------------- paving ----------------
/** scales of cloud, row upon row, each with a pale rim */
function scales(x: number, y: number): [RGB, number] {
  const R = 22, H = 12;
  for (let j = Math.floor(y / H) + 2; j >= Math.floor(y / H) - 1; j--) {
    const off = mod(j, 2) * R, i = Math.round((x - off) / (R * 2)), dx = x - i * R * 2 - off, dy = y - j * H, l = Math.hypot(dx, dy);
    if (l > R || dy > 0.5) continue;
    const q = rnd(i, j, 1330);
    if (l > R - 1.3) return [PALE, 0.86];
    if (l > R - 4) return [LAPIS, 1.5];
    if (l > R - 5 || (l > 9 && l < 10)) return [PALE, 0.5];
    return [q > 0.9 ? ROSE : LAPIS, (q > 0.9 ? 0.85 : 1.05) + (1 - l / R) * 0.28 + q * 0.14];
  }
  return [LAPIS, 1];
}
/** lozenges of lapis and rose with gold studs where they meet */
function lozenge(x: number, y: number): [RGB, number] {
  const u = x / 44 + y / 44, v = x / 44 - y / 44, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, e = Math.min(fu, 1 - fu, fv, 1 - fv), n = Math.hypot(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv)) * 31;
  if (n < 3.6) return [GOLD, n < 2.2 ? 0.95 : 0.5];
  if (e < 0.022) return [PALE, 0.72];
  if (e > 0.12 && e < 0.145) return [PALE, 0.42];
  const q = rnd(i, j, 1331);
  return [(i + j) & 1 ? [44, 52, 118] : q > 0.72 ? ROSE : LAPIS, ((i + j) & 1 ? 0.95 : q > 0.72 ? 0.72 : 1.1) + q * 0.12];
}
/** laid slabs of veined marble */
function marble(x: number, y: number): [RGB, number] {
  slab(x, y, 1332, 58, 44);
  const q = rnd(sKey, 1, 1333), v = Math.abs(noise(x / 26 + q * 9, y / 19, 1334) + 0.4 * noise(x / 9, y / 9, 1335));
  if (sD < 1) return [NIGHT, 0.8];
  if (sD < 2) return [PALE, sLit ? 0.74 : 0.34];
  if (v < 0.02) return [GOLD, 0.5];
  return [q > 0.86 ? [70, 84, 150] : LAPIS, 1.02 + q * 0.34 + (v < 0.07 ? 0.24 : 0)];
}

export function bakeHeaven(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S, art: [number, number, number][] = [];
  for (let j = Math.round(Y / 460) - 1; j <= Math.round(Y / 460) + 1; j++)
    for (let i = Math.round(X / 540) - 1; i <= Math.round(X / 540) + 1; i++) {
      const q = sunAt(i, j);
      if (q && Math.abs(q[0] - X - 32) < SUN + 32 && Math.abs(q[1] - Y - 32) < SUN + 32) art.push(q);
    }
  const small: [number, number, number][] = [];
  for (let j = Math.floor((Y - 30) / 112); j <= Math.floor((Y + S + 30) / 112); j++)
    for (let i = Math.floor((X - 30) / 112); i <= Math.floor((X + S + 30) / 112); i++) {
      const q = rnd(i, j, 1340);
      if (q < 0.4) small.push([Math.round((i + 0.3 + rnd(i, j, 1341) * 0.4) * 112), Math.round((j + 0.3 + rnd(i, j, 1342) * 0.4) * 112), q]);
    }
  /** where the terrace ends: above 0.2 there is nothing underfoot (rounded like cloud, not ragged) */
  const open = (x: number, y: number) => noise(x / 170 + 5, y / 130, 1343) + (0.5 - Math.abs(noise(x / 34, y / 28, 1344))) * 0.16 - 0.06;
  // billows heaped along that edge, the nearer ones before the farther
  const puffs: [number, number, number, number][] = [], C = 17;
  for (let j = Math.floor((Y - 34) / C); j <= Math.floor((Y + S + 34) / C); j++)
    for (let i = Math.floor((X - 34) / C); i <= Math.floor((X + S + 34) / C); i++) {
      const u = (i + 0.2 + rnd(i, j, 1361) * 0.6) * C, v = (j + 0.2 + rnd(i, j, 1362) * 0.6) * C, h = open(u, v), f = Math.abs(h - 0.165) / 0.075;
      if (f < 1) puffs.push([u, v, (rnd(i, j, 1363) < 0.35 ? 25 : 14) * (1.08 - f * 0.5), rnd(i, j, 1364)]);
    }
  puffs.sort((a, b) => b[1] + b[2] - a[1] - a[2]);
  const BANK: RGB[] = [[72, 70, 132], [92, 86, 152], [108, 98, 164], [134, 118, 178], [178, 152, 188]];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 1345), on = art.find(([a, b]) => Math.hypot(wx - a + 0.5, wy - b + 0.5) < SUN);
      if (on) {
        const [r, g, b, a] = mosaic(wx - on[0] + 0.5, wy - on[1] + 0.5, on[2]), t = 0.86 + (dot - 0.5) * 0.05;
        px[i] = pack(r * t, g * t, b * t, a);
        if (a >= GLOW(0.2)) veins.push(i, Math.atan2(wy - on[1], wx - on[0]) * 3);
        continue;
      }
      let t = 1 + noise(wx / 120, wy / 90, 1346) * 0.36 + 0.18 * Math.max(0, noise((wx + wy) / 70, (wx - wy) / 260, 1347)) + (dot - 0.5) * 0.05, r: number, g: number, b: number, a = 0;
      const H = open(wx, wy), badge = small.find(([sx, sy]) => Math.hypot(wx - sx, wy - sy) < 19);
      const puff = puffs.find(([u, v, w]) => (wx - u) ** 2 + ((wy - v) * 1.12) ** 2 < w * w);
      if (puff) {
        // flat steps of light on a round billow: bright on its brow, deep under its belly, a thin rim where the sun catches it
        const [u, v, w, q] = puff, dx = (wx - u) / w, dy = ((wy - v) * 1.12) / w, l = Math.hypot(dx, dy), up = -(dx * 0.5 + dy * 0.87);
        // (only the brow is lit: below it one billow runs into the next, as cloud does)
        const under = puffs.some(([U, V, W]) => (wx - U) ** 2 + ((wy + 9 - V) * 1.12) ** 2 < W * W), e = up + (dot - 0.5) * 0.1 + (q - 0.5) * 0.12;
        const k = l > 1 - 1.4 / w && up > 0.3 ? 4 : e > 0.5 ? 3 : !under ? (e < -0.45 ? 0 : 1) : e > 0.05 ? 2 : 1;
        [r, g, b] = BANK[k];
        t = 1;
      } else if (H > 0.165) {
        // the sea below, seen through thin air; near the edge the marble throws its shadow on it
        const k = Math.min(1, (H - 0.165) * 11);
        [r, g, b] = [4, 5, 14];
        t = 1;
        a = GLASS(0.5 + 0.44 * k);
      } else {
        const line = wander(wx, wy, 1348, 230), D = Math.abs(line), part = noise(wx / 210, wy / 190, 1349), near = Math.min(Math.abs(part - 0.11), Math.abs(part + 0.11)) / 0.0046;
        if (badge) {
          // a small star in a round of night
          const dx = wx - badge[0] + 0.5, dy = wy - badge[1] + 0.5, l = Math.hypot(dx, dy), [s, e] = star(dx, dy, badge[2] < 0.16 ? 6 : 8, 14, 6);
          t = 1;
          if (l > 17.6) [r, g, b] = [10, 13, 38];
          else if (l > 15.6) [r, g, b] = gild(dx, dy, l, 0.86);
          else if (s) { const k = e < 1 ? 0.95 : 0.7 * s; [r, g, b] = badge[2] < 0.16 && e >= 1 ? [ROSE[0] * s * 1.2, ROSE[1] * s * 1.2, ROSE[2] * s * 1.2] : [GOLD[0] * k, GOLD[1] * k, GOLD[2] * k]; if (l < 4) a = GLOW(0.2); }
          else [r, g, b] = NIGHT;
        } else if (D < 7.5) {
          // a channel of gold with light running down its middle, laurel to either side
          const s = wx * 0.7 + wy, leaf = mod(s, 9), side = D - 1.6;
          t = 1;
          if (D > 6.4) [r, g, b] = [GOLD[0] * 0.55, GOLD[1] * 0.55, GOLD[2] * 0.55];
          else if (D < 1.3) { const k = 0.85 * ln(D, 1); [r, g, b] = [20 + 190 * k, 22 + 160 * k, 50 + 80 * k]; a = GLOW(0.3); veins.push(i, s * 0.05); }
          else if (side > 0.8 && side < 4 && leaf > side * 0.9 && leaf < 4.4 + side * 0.5) [r, g, b] = [GOLD[0] * 0.72, GOLD[1] * 0.72, GOLD[2] * 0.66];
          else [r, g, b] = NIGHT;
        } else if (near < 4.6) {
          const k = near < 1.1 ? 0.92 : near < 2.1 ? 0.3 : near > 3.6 ? 0.6 : 0.16;
          [r, g, b] = [GOLD[0] * k, GOLD[1] * k, GOLD[2] * (k + 0.05)];
          t = 1;
        } else {
          const [c, k] = part > 0.11 ? scales(wx, wy) : part < -0.11 ? lozenge(wx, wy) : marble(wx, wy);
          [r, g, b] = [c[0] * k * 0.84, c[1] * k * 0.84, c[2] * k * 0.84];
          if (dot > 0.9993) grain.push(wx, wy, dot * 9999);
          // the cloud's own shadow on the stone
          if (H > 0.035) t *= H > 0.06 ? 0.55 : 0.74;
        }
      }
      px[i] = pack(r * t, g * t, b * t, a);
    }
  return toChunk(px, veins, grain);
}
