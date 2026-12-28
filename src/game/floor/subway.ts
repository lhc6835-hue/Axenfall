// The drowned station, seen from above. Everything here runs straight: long platforms of tile with their studded yellow
// strips and the coloured line that names the route, and between them the track beds, deep in water, where sleepers and
// rails still show below the surface. Trains stand where they stopped, roofs out of the water. Now and then a concourse
// with its row of gates crosses over from platform to platform. On everything the water has touched, something grows.
import { S, noise, pack, rnd, step, toChunk, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const md = (a: number, n: number) => ((a % n) + n) % n;
const TILE: RGB[] = [[40, 52, 66], [74, 92, 104], [94, 114, 122], [118, 140, 144]];
const DARK: RGB[] = [[34, 44, 60], [54, 70, 86], [68, 86, 100], [88, 108, 118]];
const HALL: RGB[] = [[54, 50, 64], [92, 86, 98], [114, 106, 112], [140, 130, 132]];
const BARE: RGB[] = [[42, 46, 60], [64, 70, 84], [82, 90, 102], [104, 112, 120]];
const STUD: RGB[] = [[92, 70, 44], [150, 116, 56], [186, 146, 66], [218, 180, 92]];
const STONE: RGB[] = [[54, 62, 78], [104, 118, 130], [138, 154, 160], [176, 190, 190]];
const BED: RGB[] = [[14, 30, 42], [24, 48, 58], [36, 66, 74], [52, 86, 90]];
const STEEL: RGB[] = [[46, 58, 78], [92, 110, 130], [138, 158, 172], [190, 208, 214]];
const WEED: RGB[] = [[28, 66, 66], [44, 104, 88], [84, 150, 108], [156, 206, 136]];
const CORAL: RGB[] = [[88, 34, 66], [150, 56, 84], [208, 92, 96], [246, 156, 130]];
const ROUTE: RGB[] = [[196, 84, 104], [84, 168, 120], [214, 138, 70], [112, 124, 206]];
const DEEP: RGB = [10, 38, 54], SHOAL: RGB = [30, 104, 112], INK: RGB = [18, 20, 36], WHITE: RGB = [206, 218, 214];
const tone = (P: RGB[], k: number): RGB => { const q = Math.max(0, Math.min(P.length - 1.02, k)), n = Math.floor(q); return mix3(P[n], P[n + 1], Math.round((q - n) * 3) / 3); };

/** one platform and the bed beside it; half a platform lies above the middle of the world */
const PER = 262, PLAT = 138, BEDH = PER - PLAT, HALL_X = 820, HALL_W = 168;
/** the two tracks: how far down the bed their middle lies */
const TRACK = [33, BEDH - 33], CAR = 156, CAR_H = 37;

/** the concourse that crosses the bed below platform j, nearest to x: how far from its middle */
const hallAt = (x: number, j: number) => { const i = Math.round((x - 300 - rnd(j, 3, 2601) * 400) / HALL_X); return x - (i * HALL_X + 300 + rnd(j, 3, 2601) * 400); };

/** the roof of a stalled train, or null where there is none */
function train(x: number, v: number, j: number): RGB | null {
  for (let n = 0; n < 2; n++) {
    const off = rnd(j, n, 2602) * 900, run = Math.floor((x + off) / 700);
    if (rnd(run, j * 2 + n, 2603) > 0.62) continue;
    const u0 = x + off - run * 700 - 40, len = 2 + Math.floor(rnd(run, j * 2 + n, 2604) * 3), i = Math.floor(u0 / (CAR + 7));
    if (u0 < 0 || i >= len) continue;
    // each car has settled on its own: a little askew
    const u = u0 - i * (CAR + 7), key = run * 11 + i, w = v - TRACK[n] - (rnd(key, j + n, 2605) - 0.5) * 9 - (u - CAR / 2) * (rnd(key, j + n, 2606) - 0.5) * 0.1, a = Math.abs(w), H = CAR_H / 2;
    if (u >= CAR) { if (u < CAR + 7 && a < 7) return md(Math.floor(u), 2) ? INK : STEEL[0]; continue; }
    if (a > H) continue;
    const e = Math.min(H - a, u, CAR - u), stain = noise(x / 17, v / 9, 2607), route = ROUTE[(j * 2 + n + 40) % 4], grit = (rnd(x, v + j * 999, 2608) - 0.5) * 0.3;
    if (e < 1.4) return INK;
    if (e < 3) return w < 0 ? STEEL[3] : STEEL[1];
    // the caved-in place: one looks down into the dark, seats and all
    const hx = u - 30 - rnd(key, j, 2609) * 90, hole = Math.hypot(hx * 0.62, w * 1.05) + noise(x / 7, v / 7, 2610) * 6;
    if (rnd(key, j, 2611) < 0.55 && hole < 15) return hole > 13 ? STEEL[3] : hole > 11.6 ? INK : a > 6 && md(Math.floor(u), 11) < 8 ? mix3(route, INK, 0.62) : md(Math.floor(u), 22) < 1 ? STEEL[1] : [20, 26, 42];
    let c = tone(STEEL, 1.35 + stain * 0.7 + grit + (md(Math.floor(u), 4) === 0 ? -0.5 : 0) + (w < 0 ? 0.25 : -0.15));
    if (a > H - 7 && a < H - 3.6) c = mix3(route, INK, w < 0 ? 0.12 : 0.34);
    // the units on the roof
    const b = md(u - 14, 46);
    if (a < 8 && b < 25) c = a > 7 || b < 1 || b > 24 ? INK : a > 6 || b < 2 ? STEEL[w < 0 ? 3 : 1] : md(Math.floor(b), 3) === 0 ? STEEL[0] : STEEL[1];
    const g = noise(x / 12, v / 12, 2612);
    if (g + (a / H) * 0.3 > 0.42) c = tone(WEED, 1 + g * 2 + grit);
    return c;
  }
  return null;
}

/** the platform: v down from its upper edge. e: how far to the nearest edge that drops to the water */
function deck(x: number, v: number, j: number, e: number): RGB {
  const y = v + j * PER, stain = noise(x / 38, y / 30, 2620), grit = (rnd(x, y, 2621) - 0.5) * 0.32, route = ROUTE[(j * 2 + 40) % 4];
  if (e < 1.5) return INK;
  if (e < 8) return md(x, 58) === 0 ? STONE[0] : tone(STONE, (e < 3 ? 2.5 : 1.5) + stain * 0.7 + grit);
  if (e < 9) return STONE[0];
  if (e < 19) {
    // studs, five by five to a slab
    const a = md(x, 12), b = Math.floor(e - 9);
    if (a === 0) return STUD[0];
    if (rnd(Math.floor(x / 12), j * 2 + (v < PLAT / 2 ? 0 : 1), 2622) > 0.93) return tone(BARE, 1 + stain + grit);
    return tone(STUD, 1.15 + stain * 0.8 + grit + (a % 3 === 1 && b % 3 === 1 ? 1 : a % 3 === 2 && b % 3 === 2 ? -0.6 : 0));
  }
  const m = v - PLAT / 2, am = Math.abs(m);
  // where the tiles have come away
  const bare = noise(x / 47, y / 41, 2623) + 0.35 * noise(x / 11, y / 11, 2624);
  if (bare > 0.33) {
    if (bare < 0.36) return TILE[0];
    let c = tone(BARE, 1.2 + noise(x / 9, y / 9, 2625) * 1.1 + grit);
    if (md(x, 12) < 1 || md(y, 12) < 1) c = mix3(c, BARE[0], 0.3);
    return c;
  }
  if (am < 9) {
    // the route, inlaid: a coloured line, and a white ring for every stop
    const s = md(x, 74) - 37, r = Math.hypot(s, m);
    if (r < 8.5) return r > 7.4 ? INK : r > 4.6 ? tone([STONE[1], STONE[3], WHITE], 1.2 + stain * 0.8 + grit) : mix3(route, INK, 0.3);
    if (am < 3.6) return am > 2.6 ? INK : tone([mix3(route, INK, 0.5), mix3(route, INK, 0.22), mix3(route, WHITE, 0.15)], 1 + stain + grit);
    if (am > 8) return TILE[0];
    return md(x + (m < 0 ? 0 : 4), 8) === 0 ? DARK[0] : tone(DARK, 1.2 + stain * 0.7 + grit);
  }
  const t = 9, a = md(x, t), b = md(Math.floor(am - 9), t), ix = Math.floor(x / t), iy = Math.floor((am - 9) / t) * (m < 0 ? -1 : 1) + j * 31, lay = md(j, 3);
  if (a === 0 || b === 0) return TILE[0];
  const dark = lay === 0 ? iy % 3 === 0 : lay === 1 ? md(ix + iy, 4) === 0 : md(ix, 4) === 0 && iy & 1;
  if (rnd(ix, iy, 2626) > 0.965) return tone(BARE, 0.8 + grit);
  return tone(dark ? DARK : TILE, 1.15 + rnd(ix, iy, 2627) * 0.45 + stain * 0.7 + grit + (a === 1 || b === 1 ? 0.55 : 0));
}

/** the concourse: h across from its middle, y along it */
function hall(x: number, y: number, h: number, v: number): RGB {
  const A = Math.abs(h), e = HALL_W / 2 - A, stain = noise(x / 40, y / 32, 2630), grit = (rnd(x, y, 2631) - 0.5) * 0.3;
  if (e < 1.5) return INK;
  if (e < 6) return md(y, 40) === 0 ? STONE[0] : tone(STONE, (h < 0 ? 2.2 : 1.4) + stain * 0.7 + grit);
  if (e < 7) return STONE[0];
  // gates, eight in a row, half of them forced
  const g = v - PLAT - BEDH / 2;
  if (Math.abs(g) < 13) {
    const s = md(h + 77, 22) - 11, n = Math.floor((h + 77) / 22);
    if (Math.abs(s) < 4.5) return Math.abs(s) > 3.4 || Math.abs(g) > 11.8 ? INK : g < -7 ? mix3(n & 1 ? ROUTE[0] : ROUTE[1], WHITE, 0.2) : tone(STEEL, (s < -1 ? 2.3 : 1.5) + grit);
    if (Math.abs(g) < 1.4 && rnd(n, Math.floor(y / PER), 2632) < 0.5) return Math.abs(g) < 0.6 ? STUD[3] : STUD[1];
  }
  const p = 23, a = md(x, p), b = md(y, p), d = Math.abs(a - p / 2) + Math.abs(b - p / 2), ix = Math.floor(x / p), iy = Math.floor(y / p);
  if (a === 0 || b === 0) return HALL[0];
  if (d < 6) return d > 5 ? HALL[0] : tone(TILE, 1.8 + stain + grit);
  if (noise(x / 40, y / 40, 2633) > 0.38) return tone(BARE, 1 + stain + grit);
  return tone(HALL, 1.05 + rnd(ix, iy, 2634) * 0.5 + stain * 0.8 + grit + (a === 1 || b === 1 ? 0.5 : 0));
}

/** what lies at the bottom: gravel, sleepers, rails */
function bed(x: number, v: number, y: number): RGB {
  const n = v < BEDH / 2 ? 0 : 1, a = Math.abs(v - TRACK[n]), grit = rnd(x >> 1, y >> 1, 2640), s = md(x, 17);
  let c = tone(BED, 0.7 + noise(x / 19, y / 15, 2641) * 1.1 + (grit - 0.5) * 1.5);
  if (a < 23 && s < 7 && rnd(Math.floor(x / 17), n, 2642) > 0.06) c = s < 1 || s > 5.4 || a > 21.6 ? INK : tone([[34, 44, 50], [70, 74, 72], [102, 100, 90]], 0.8 + noise(x / 3, y / 12, 2643) * 0.9 + (a > 19 ? 0.3 : 0));
  const r = Math.abs(a - 13.5);
  if (r < 2.4) c = r > 1.4 ? INK : tone(STEEL, 1.9 + noise(x / 30, n, 2644) * 1.2);
  return c;
}

const BITS: Record<string, string[]> = {
  bench: ['kkkkkkkkkkkkkkkkkkkkkkkkkkkk', 'kwrrrrkwrrrrkwrrrrkwrrrrkbkk', 'krrrrdkrrrrdkrrrrdkrrrrdkakk', 'krrrddkrrrddkrrrddkrrrddkakk', 'kkkkkkkkkkkkkkkkkkkkkkkkkkkk', 'kakkkkkkakkkkkkkakkkkkkkakkk'],
  bin: ['.kkkkkk.', 'kwbbbbak', 'kbkkkkak', 'kbkddkak', 'kbkkkkak', 'kaaaaaak', '.kkkkkk.'],
  post: ['.kkkkkkkkkkkkkkkk.', 'kwwwwwwwwwwwwwwwwk', 'kwccccccccccccccbk', 'kwckkkkkkkkkkkkcbk', 'kwckggggggggggkcbk', 'kwckgkkkkkkkkgkcbk', 'kwckgkbbbbbbkgkcbk', 'kwckgkbccccbkgkcbk', 'kwckgkbccccbkgkcbk', 'kwckgkbbbbbbkgkcbk', 'kwckgkkkkkkkkgkcbk', 'kwckggggggggggkcbk', 'kwckkkkkkkkkkkkcbk', 'kwccccccccccccccbk', 'kbbbbbbbbbbbbbbbak', '.kkkkkkkkkkkkkkkk.'],
  vend: ['kkkkkkkkkkkkkkkkkkkkkk', 'kTTTTTTTTTTkRRRRRRRRRk', 'kTttttttttTkRrrrrrrrRk', 'kTtkkkkkkttkrrkkkkkrrk', 'kTtkGGGGkttkrrkyyykrrk', 'kTtkkkkkkttkrrkkkkkrrk', 'kttttttttttkrrrrrrrrrk', 'kkkkkkkkkkkkkkkkkkkkkk'],
};
const HUES: Record<string, RGB> = { k: INK, a: [70, 84, 104], b: [98, 114, 132], c: [132, 150, 162], w: [186, 202, 204], r: [176, 84, 84], R: [206, 116, 104], d: [116, 52, 72], g: [70, 158, 150], G: [150, 206, 186], t: [54, 124, 136], T: [92, 166, 166], y: [214, 176, 96] };
const WHAT = ['bench', 'bench', 'bin', 'vend', 'bench'];

export function bakeSubway(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, veins: number[] = [], grain: number[] = [], lamps: number[] = [];
  for (let r = 0; r < S; r++) for (let u = 0; u < S; u++) {
    const x = X + u, y = Y + r, j = Math.floor((y + PLAT / 2) / PER), v = y + PLAT / 2 - j * PER, h = hallAt(x, v < PLAT ? j - (v < PLAT / 2 ? 1 : 0) : j), over = Math.abs(h) < HALL_W / 2;
    let c: RGB, a = 255;
    const wet = noise(x / 52, y / 38, 2650) + 0.3 * noise(x / 15, y / 13, 2651);
    if (v < PLAT) {
      // (where the concourse comes in, there is no edge to stand back from)
      const e = over ? 99 : Math.min(v, PLAT - 1 - v), near = Math.min(v, PLAT - 1 - v);
      c = over && near < 19 ? hall(x, y, h, v) : deck(x, v, j, e);
      if (over && near < 19 && HALL_W / 2 - Math.abs(h) < 7) c = deck(x, v, j, 30);
      // water stands in the low places
      const low = wet - 0.2 + (e < 30 ? (30 - e) * 0.005 : 0);
      if (low > 0 && e > 8) {
        if (low < 0.022) c = mix3(c, INK, 0.45);
        else { const q = step(low, 0.02, 0.24); c = mix3(mix3(c, SHOAL, 0.36 + q * 0.2), DEEP, q * 0.34); a = 150; }
      }
    } else if (over) c = hall(x, y, h, v);
    else {
      const w = v - PLAT, t = train(x, w, j);
      if (t) c = t;
      else {
        // the bed under water: the deeper, the less of it is left to see
        const deepK = 0.44 + noise(x / 90, y / 70, 2652) * 0.5, side = Math.min(w, BEDH - 1 - w, HALL_W / -2 + Math.abs(h));
        c = mix3(mix3(bed(x, w, y), SHOAL, 0.3), DEEP, Math.max(0.12, Math.min(0.72, deepK)));
        // under the lip of the platform it is dark
        if (w < 13) c = mix3(c, INK, 0.62 * (1 - w / 13));
        a = deepK > 0.5 ? 40 : 80;
        // rust and wood that still stand out of it
        if (deepK < 0.2) { const b = bed(x, w, y); c = mix3(b, SHOAL, 0.22); a = 120; }
        // what grows along the foot of the walls
        const g = noise(x / 13, y / 9, 2653) + 0.5 * noise(x / 5, y / 5, 2654) - side * 0.034;
        if (g > 0.02 && side < 24) { c = tone(noise(x / 60, y / 60, 2655) > 0.06 ? CORAL : WEED, 0.7 + g * 4 + (rnd(x, y, 2656) - 0.5) * 0.6); a = 255; if (g < 0.05) c = mix3(c, INK, 0.5); if (g > 0.22 && rnd(x, y, 2657) > 0.95) grain.push(x, y, rnd(x, y, 2658) * 6.28); if (g > 0.2 && md(x, 13) === 6 && md(y, 11) === 5) lamps.push(x, y, Math.floor(rnd(x, y, 2659) * 400) * 2); }
        // the foam where a train stands in it
        else if (train(x, w - 2, j) || train(x, w - 3, j)) c = mix3(c, INK, 0.55);
        else if (train(x, w + 1, j) || train(x - 1, w, j) || train(x + 1, w, j)) c = mix3(c, [150, 214, 206], 0.4);
        else if (side < 2.2) c = mix3(c, [150, 214, 206], 0.34);
      }
    }
    px[r * S + u] = pack(c[0], c[1], c[2], a);
  }
  // what stands on the platforms: pillars in two rows, and seats, bins and machines between them
  const stamp = (s: string[], mx: number, my: number, lift: number) => {
    const w = s[0].length, hh = s.length, x0 = mx - (w >> 1), y0 = my - (hh >> 1);
    if (x0 + w + 10 < X || x0 - 4 >= X + S || y0 + hh + 10 < Y || y0 - 4 >= Y + S) return;
    const read = (x: number, y: number) => { const p = x - x0, q = y - y0; return p < 0 || q < 0 || p >= w || q >= hh || s[q][p] === '.' ? '' : s[q][p]; };
    for (let y = Math.max(Y, y0 - 2); y < Math.min(Y + S, y0 + hh + lift + 2); y++) for (let x = Math.max(X, x0 - 2); x < Math.min(X + S, x0 + w + lift + 2); x++) {
      const n = (y - Y) * S + x - X, o = px[n], old: RGB = [(o >> 16) & 255, (o >> 8) & 255, o & 255], q = read(x, y);
      if (q) { let c = HUES[q]; const g = noise(x / 8, y / 8, 2660); if (g > 0.34) c = mix3(c, WEED[2], 0.6); if (rnd(x, y, 2661) > 0.92) c = mix3(c, INK, 0.2); px[n] = pack(c[0], c[1], c[2], 255); }
      else { let sh = false; for (let i = 1; i <= lift && !sh; i++) sh = !!read(x - i, y - i); if (sh) { const c = mix3(old, INK, 0.5); px[n] = pack(c[0], c[1], c[2], o >>> 24); } }
    }
  };
  for (let j = Math.floor((Y - 40) / PER) - 1; j * PER - PLAT / 2 < Y + S + 40; j++) for (const d of [-1, 1]) {
    const y = j * PER + d * 36;
    if (y < Y - 40 || y > Y + S + 40) continue;
    for (let i = Math.floor((X - 60) / 116); i * 116 < X + S + 60; i++) {
      const x = i * 116 + 58;
      if (Math.abs(x) < 40 && !j) continue;
      if (Math.abs(hallAt(x, d < 0 ? j - 1 : j)) < HALL_W / 2 + 14) continue;
      if (rnd(i, j * 2 + d, 2662) > 0.12) { stamp(BITS.post, x, y, 7); if (rnd(i, j * 2 + d, 2664) < 0.6 && x >= X && x < X + S && y >= Y && y < Y + S) lamps.push(x, y, Math.floor(rnd(i, j, 2665) * 400) * 2 + 1); }
      const k = Math.floor(rnd(i, j * 2 + d, 2663) * WHAT.length * 1.7);
      if (k < WHAT.length) stamp(BITS[WHAT[k]], x + 58, y - 2, 3);
    }
  }
  const out = toChunk(px, veins, grain);
  out.lamps = lamps;
  return out;
}
