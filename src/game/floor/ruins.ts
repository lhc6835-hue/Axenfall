// The fallen city, seen from above. It was drawn first as a whole town on a straight grid: avenues with their lanes and
// arrows, crossings, pavements, and on every lot something else (a car park, a ball court, a square with a dry fountain,
// the bare floors of a house that is gone, a scorched green). Then the ground gave way: the town lies in great slabs, each
// slipped and turned a little on its own, so that no line meets its other half, and out of the gaps grows something alive.
import { S, eCell, eD, eId, eLit, noise, pack, plate, rnd, toChunk, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const TAR: RGB[] = [[40, 44, 62], [54, 60, 80], [68, 76, 98], [86, 96, 120]];
const KERB: RGB[] = [[52, 54, 74], [92, 98, 120], [124, 132, 152], [160, 168, 184]];
const PAVE: RGB[] = [[62, 62, 84], [92, 92, 114], [116, 116, 136], [144, 144, 160]];
const COURT: RGB[] = [[70, 48, 66], [116, 72, 80], [138, 88, 88], [160, 110, 100]];
const KEY: RGB[] = [[40, 68, 92], [52, 92, 116], [68, 112, 134], [92, 138, 156]];
const TILE: RGB[] = [[62, 74, 92], [96, 116, 128], [128, 148, 154], [160, 176, 176]];
const PARQ: RGB[] = [[62, 48, 62], [98, 74, 78], [124, 96, 88], [148, 120, 104]];
const WALLS: RGB[] = [[56, 54, 74], [110, 104, 118], [146, 138, 146], [180, 172, 174]];
const GRASS: RGB[] = [[42, 56, 66], [56, 78, 76], [74, 98, 82], [98, 122, 92]];
const PLAZA: RGB[] = [[66, 60, 84], [100, 90, 112], [126, 114, 130], [152, 140, 148]];
const FLESH: RGB[] = [[66, 26, 62], [118, 40, 84], [176, 62, 104], [230, 108, 130]];
const PAINT: RGB = [206, 210, 214], YELLOW: RGB = [222, 176, 84], INK: RGB = [22, 20, 36];
const tone = (P: RGB[], k: number): RGB => { const q = Math.max(0, Math.min(P.length - 1.02, k)), n = Math.floor(q); return mix3(P[n], P[n + 1], Math.round((q - n) * 3) / 3); };
const md = (a: number, n: number) => ((a % n) + n) % n;

// ---------------- the town as it was ----------------
const BX = 430, BY = 350, ROAD = 58, WALK = 17;
const LOT = { park: 0, ball: 1, square: 2, house: 3, green: 4 };
const lotOf = (i: number, j: number) => { if (i === 0 && j === 0) return LOT.square; const q = rnd(i, j, 2401); return q < 0.24 ? LOT.park : q < 0.4 ? LOT.ball : q < 0.54 ? LOT.square : q < 0.84 ? LOT.house : LOT.green; };
/** paint that traffic has worn away */
const worn = (x: number, y: number) => rnd(Math.floor(x / 2), Math.floor(y / 2), 2402) > 0.2 && noise(x / 9, y / 9, 2403) > -0.3;
function arrow(u: number, v: number, turn: boolean) {
  // pointing up, 11 wide, 30 long
  if (v < -15 || v > 15) return false;
  if (turn) return (Math.abs(u + 1) < 1.8 && v > -7) || (Math.abs(v + 6) < 1.8 && u > -2.6 && u < 5) || (u >= 4 && u < 10 && Math.abs(v + 6) < (10 - u) * 0.95);
  return (Math.abs(u) < 1.8 && v > -5) || (v <= -5 && Math.abs(u) < (v + 15) * 0.55);
}
function road(a: number, l: number, L: number, x: number, y: number, k0: number): RGB {
  // a: across from the middle, l: along from the crossing, L: how long this stretch is
  const A = Math.abs(a), e = Math.min(l, L - l);
  let c = tone(TAR, 0.95 + noise(x / 40, y / 40, 2404) * 0.9 + (rnd(x, y, 2405) - 0.5) * 0.5 + (A > 11 && A < 18 ? -0.18 : 0) + k0);
  const paint = (p: RGB) => { if (worn(x, y)) c = mix3(p, c, 0.16 + rnd(x, y, 2406) * 0.14); };
  if (e > 8 && e < 30) { if (md(a + 4, 12) < 7 && A < ROAD - 5) paint(PAINT); }
  else if (e > 34 && e < 38) { if ((l < L / 2) === a < 0 && A < ROAD - 5) paint(PAINT); }
  else if (e >= 38) {
    if (A < 3.6 && A > 1.4) paint(YELLOW);
    else if (Math.abs(A - 29) < 1.2 && md(l, 30) < 17) paint(PAINT);
    else if (Math.abs(A - ROAD + 6) < 0.9) paint(PAINT);
    const s = l < L / 2 ? 1 : -1, near = l < L / 2 ? l : L - l;
    if ((s > 0) === a < 0 && near > 44 && near < 78) { const q = s > 0 ? -a : a; for (const m of [15.5, 43]) if (arrow((q - m) * (s > 0 ? -1 : 1) * -1, near - 61, m > 20)) paint(PAINT); }
  }
  return c;
}
/** the town's colour at a spot */
function city(x: number, y: number): RGB {
  const X = x + BX / 2, Y = y + BY / 2, i = Math.floor(X / BX), j = Math.floor(Y / BY), u = X - i * BX, v = Y - j * BY;
  // (the streets run along the edges of every block)
  const du = Math.min(u, BX - u), dv = Math.min(v, BY - v), H = ROAD / 1;
  const stain = noise(x / 34, y / 28, 2407), grit = (rnd(x, y, 2408) - 0.5) * 0.35;
  if (du < H && dv < H) {
    let c = tone(TAR, 1 + stain * 0.8 + grit);
    // a manhole in the middle of the crossing
    const a = u < BX / 2 ? u : u - BX, b = v < BY / 2 ? v : v - BY, d = Math.hypot(a - 17, b + 12);
    if (d < 9) c = d > 7.6 ? TAR[0] : d > 6.4 ? KERB[2] : md(Math.floor(a), 3) === 0 && md(Math.floor(b), 3) !== 0 ? TAR[0] : KERB[1];
    return c;
  }
  if (du < H) return road(u < BX / 2 ? u : u - BX, v - H, BY - H * 2, x, y, 0);
  if (dv < H) return road(v < BY / 2 ? -v : BY - v, u - H, BX - H * 2, x, y, 0);
  const p = u - H, q = v - H, w = BX - H * 2, h = BY - H * 2, e = Math.min(p, q, w - p, h - q);
  if (e < 3) return e < 1 ? KERB[0] : tone(KERB, 2.3 + stain * 0.6 + grit);
  if (e < WALK + 3) {
    const a = md(Math.floor(p), 12), b = md(Math.floor(q), 12);
    if (a === 0 || b === 0) return PAVE[0];
    let c = tone(PAVE, 1.05 + rnd(Math.floor(p / 12) + i * 91, Math.floor(q / 12) + j * 57, 2409) * 0.55 + stain * 0.7 + grit);
    if (a === 1 || b === 1) c = mix3(c, PAVE[3], 0.3);
    return c;
  }
  const s = p - WALK - 3, t = q - WALK - 3, W = w - (WALK + 3) * 2, V = h - (WALK + 3) * 2, k = Math.min(s, t, W - s, V - t), cx = s - W / 2, cy = t - V / 2;
  switch (lotOf(i, j)) {
    case LOT.park: {
      let c = tone(TAR, 1.35 + stain * 0.9 + grit);
      const row = V / 2 - Math.abs(cy), bay = md(s + 6, 27);
      if (row < 48 && row > 4 && bay < 1.8 && worn(x, y)) c = mix3(PAINT, c, 0.2);
      if (row >= 47 && row < 49 && worn(x, y)) c = mix3(PAINT, c, 0.25);
      if (row > 6 && row < 10 && bay > 7 && bay < 22) c = row < 7 ? INK : tone(KERB, 2.2 + grit);
      // oil where they stood
      const o = Math.hypot(bay - 14, (row - 26) * 0.7), n = Math.floor((s + 6) / 27) + (cy < 0 ? 40 : 0); if (rnd(n, i * 7 + j, 2410) < 0.5 && o < 6 + stain * 5) c = mix3(c, INK, 0.45);
      if (row > 52 && Math.abs(cy) < 9 && Math.abs(Math.abs(cx) - 34) < 16 && arrow(cy, cx < 0 ? -(cx + 34) : cx - 34, false) && worn(x, y)) c = mix3(PAINT, c, 0.25);
      return c;
    }
    case LOT.ball: {
      const A = Math.abs(cx), M = W / 2 - 14, N = V / 2 - 12, r = Math.hypot(cx, cy), g = Math.hypot(A - M + 6, cy);
      let c = tone(A > M - 52 && Math.abs(cy) < 24 ? KEY : r < 24 ? KEY : COURT, 1.2 + stain * 0.8 + grit);
      if (A > M + 1 || Math.abs(cy) > N + 1) return tone(TAR, 1.7 + stain * 0.8 + grit);
      const on = A > M - 1.5 || Math.abs(cy) > N - 1.5 || A < 1 || Math.abs(r - 24) < 1 || (A > M - 52 && Math.abs(Math.abs(cy) - 24) < 1) || (Math.abs(A - M + 52) < 1 && Math.abs(cy) < 24) || Math.abs(Math.hypot(A - M + 52, cy) - 17) < 0.9 || (Math.abs(g - 82) < 1 && A < M);
      if (on && worn(x, y)) c = mix3(PAINT, c, 0.18);
      return c;
    }
    case LOT.square: {
      const r = Math.hypot(cx, cy), a = Math.atan2(cy, cx), R = Math.floor(r / 15), seg = Math.max(8, R * 6), z = ((a + Math.PI) / (Math.PI * 2)) * seg + (R & 1) * 0.5, f = md(r, 15), n = z - Math.floor(z);
      if (r < 40) {
        // the basin, dry
        if (r > 34) return r > 39 || r < 35 ? KERB[0] : tone(KERB, 2 + (r > 37.5 ? 0.6 : 0) + stain * 0.6 + grit);
        if (r < 9) return r > 8 ? KERB[0] : tone(KERB, 1.6 + (cx + cy < 0 ? 0.7 : 0) + grit);
        return tone(KEY, 0.8 + (md(Math.floor(cx), 7) === 0 || md(Math.floor(cy), 7) === 0 ? -0.6 : 0.5) + stain * 0.7 + grit);
      }
      if (f < 1 || n * r * ((Math.PI * 2) / seg) < 1) return PLAZA[0];
      return tone(R % 3 === 0 ? TILE : PLAZA, 1 + rnd(R, Math.floor(z) + i * 31, 2411 + j) * 0.7 + stain * 0.7 + grit + (f < 2 ? 0.5 : 0));
    }
    case LOT.house: {
      // walls broken down to a hand's breadth, and each room's own floor
      const vx = Math.round(W * (0.36 + rnd(i, j, 2412) * 0.28)), hy = Math.round(V * (0.38 + rnd(i, j, 2413) * 0.24)), hy2 = Math.round(V * (0.38 + rnd(i, j, 2414) * 0.24)), left = s < vx, hh = left ? hy : hy2, room = (left ? 0 : 1) + (t < hh ? 0 : 2);
      const wall = Math.min(k, Math.abs(s - vx), Math.abs(t - hh)), along = k < 5 ? (s < 5 || W - s < 5 ? t : s) : Math.abs(s - vx) < 5 ? t : s, gone = noise(along / 21 + i * 7, room + j * 3, 2415) > 0.12 || Math.abs(md(along, 92) - 46) < 11;
      if (wall < 4.5 && !gone) return wall > 3.4 ? INK : tone(WALLS, 1.7 + (md(Math.floor(along), 11) === 0 ? -1 : 0) + rnd(Math.floor(along / 11), room, 2416) * 0.5 + grit);
      const kd = Math.floor(rnd(i * 5 + room, j, 2417) * 4), a = Math.floor(s), b = Math.floor(t);
      if (kd === 0) { const m = md(a, 14), n = md(b, 14); return m === 0 || n === 0 ? TILE[0] : tone(TILE, ((Math.floor(a / 14) + Math.floor(b / 14)) & 1 ? 1.5 : 0.7) + stain * 0.7 + grit); }
      if (kd === 1) { const n = Math.floor(b / 7), m = md(a + rnd(n, i, 2418) * 60, 46); return md(b, 7) === 0 || m < 1 ? PARQ[0] : tone(PARQ, 0.9 + rnd(n, Math.floor((a + rnd(n, i, 2418) * 60) / 46), 2419) * 0.9 + stain * 0.5 + grit); }
      if (kd === 2) { const o = Math.abs(md(a, 26) - 13) + Math.abs(md(b, 26) - 13); return tone([[52, 48, 88], [76, 72, 118], [98, 94, 140], [126, 122, 160]], 0.9 + stain * 0.6 + (o < 4 ? 0.9 : o > 12 && o < 14 ? -0.7 : 0) + ((a + b) & 1) * 0.15); }
      return tone(WALLS, 0.75 + stain * 1.1 + (rnd(a >> 1, b >> 1, 2420) - 0.5) * 0.9);
    }
    default: {
      // a green burnt pale, two paths crossing it, stumps of trees in their rings
      const P = Math.min(Math.abs(cx), Math.abs(cy));
      if (P < 9) { const a = md(Math.floor(cx), 9), b = md(Math.floor(cy), 9); return P > 7.6 ? PAVE[0] : a === 0 || b === 0 ? PAVE[0] : tone(PAVE, 1.3 + rnd(Math.floor(cx / 9), Math.floor(cy / 9), 2421) * 0.6 + grit); }
      const d = Math.hypot(Math.abs(cx) - W * 0.26, Math.abs(cy) - V * 0.27);
      if (d < 13) return d > 12 ? KERB[0] : d > 9.6 ? tone(KERB, 2 + grit) : d < 5 ? (Math.floor(d * 1.2) & 1 ? PARQ[2] : PARQ[1]) : PARQ[0];
      return tone(GRASS, 1 + stain * 1.4 + (rnd(x >> 1, y >> 1, 2422) - 0.5) * 1.1);
    }
  }
}

// ---------------- the town as it is ----------------
const PW = 210, PH = 176;
/** where on the old plan this spot of ground came from, once the slab under it has slipped */
function slab(x: number, y: number) {
  const bend = noise(x / 23, y / 23, 2430) * 7 + noise(x / 8, y / 8, 2431) * 2;
  plate((x + bend) / PW + 0.5, (y - bend) / PH + 0.5, 2432);
}

const HUES: Record<string, RGB> = {
  k: INK, a: [70, 80, 104], b: [96, 110, 134], c: [130, 146, 166], w: [196, 206, 212], r: [150, 62, 70], R: [190, 92, 90], t: [48, 110, 118], T: [78, 148, 150], y: [178, 132, 66], Y: [216, 172, 92], g: [52, 58, 82], G: [104, 146, 160], h: [148, 190, 196], f: [196, 72, 112],
};
/** seen from above: wrecks and what fell with them */
const SHAPES: Record<string, string[]> = {
  carR: ['..kkkkkkkkkkkkkkkkkk..', '.kRRRRRRRRRRRRRRRRRRk.', 'kwRrrkGGkrrrrrkGGkrrRk', 'kRrrrkhGkrrrrrkGhkrrrk', 'kRrrrkhGkrRRRrkGhkrrrk', 'kRrrrkhGkrRRRrkGhkrrrk', 'kRrrrkhGkrRRRrkGhkrrrk', 'kRrrrkhGkrrrrrkGhkrrrk', 'kwRrrkGGkrrrrrkGGkrrRk', '.krrrrrrrrrrrrrrrrrrk.', '..kkkkkkkkkkkkkkkkkk..'],
  taxi: ['..kkkkkkkkkkkkkkkkkk..', '.kYYYYYYYYYYYYYYYYYYk.', 'kwYyykGGkyyyyykGGkyyYk', 'kYyyykhGkyyyyykGhkyyyk', 'kYyyykhGkykwkykGhkyyyk', 'kYyyykhGkykwkykGhkyyyk', 'kYyyykhGkykwkykGhkyyyk', 'kYyyykhGkyyyyykGhkyyyk', 'kwYyykGGkyyyyykGGkyyYk', '.kyyyyyyyyyyyyyyyyyyk.', '..kkkkkkkkkkkkkkkkkk..'],
  bus: ['.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.', 'kTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTk', 'kTttkkkkkttttkkkkkttttkkkkkttttkkkkktkGGGk', 'kTttkgggkttttkgggkttttkgggkttttkgggktkhGGk', 'kTttkgggkttttkgggkttttkgggkttttkgggktkhGGk', 'kTttkkkkkttttkkkkkttttkkkkkttttkkkkktkhGGk', 'kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwkhGGk', 'kTttttttttttttttttttttttttttttttttttkkhGGk', 'kTttkkkkkttttkkkkkttttkkkkkttttkkkkktkhGGk', 'kTttkgggkttttkgggkttttkgggkttttkgggktkhGGk', 'kTttkkkkkttttkkkkkttttkkkkkttttkkkkktkGGGk', 'kttttttttttttttttttttttttttttttttttttttttk', '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.'],
  cone: ['.kkkkk.', 'kfffffk', 'kfwwwfk', 'kfwRwfk', 'kfwwwfk', 'kfffffk', '.kkkkk.'],
  block: ['..kkkkk..', '.kcccbbk.', 'kwcbbbaak', 'kcbbbaaak', 'kcbbaaagk', 'kbbaaaggk', '.kaaaggk.', '..kkkkk..'],
  beam: ['kkkkkkkkkkkkkkkkkkkkk', 'kcwcccccwccccccwccckk', 'kbbabbbabbbbabbbabbak', 'kaaaaaaaaaaaaaaaaaagk', 'kkkkkkkkkkkkkkkkkkkkk'],
  sign: ['kkkkkkkkkkkkk', 'kTTTTTTTTTTTk', 'kTtttwttttttk', 'kTttwwwwwwttk', 'kTtttwttttttk', 'ktttttttttttk', 'kkkkkkkkkkkkk', '.....kak.....', '.....kbk.....', '.....kak.....', '.....kkk.....'],
};
const WHAT = ['carR', 'taxi', 'bus', 'block', 'beam', 'cone', 'sign', 'block', 'carR'];

export function bakeRuins(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, veins: number[] = [], grain: number[] = [], lamps: number[] = [];
  for (let v = 0; v < S; v++)
    for (let u = 0; u < S; u++) {
      const x = X + u, y = Y + v;
      slab(x, y);
      const d = eD * 190, wide = eId < 0.52, lit = eLit, id = eCell, gap = wide ? 5 + eId * 9 + noise(x / 17, y / 17, 2433) * 7 : 1.1 + noise(x / 11, y / 11, 2434) * 1.6;
      let c: RGB, a = 255;
      if (d < gap) {
        if (!wide) c = mix3(INK, TAR[0], 0.25);
        else {
          // living stuff wells up between the slabs: strands along the gap, knots of it, lighter toward the middle
          const f = d / gap, n = noise(x / 7, y / 7, 2435), m = noise(x / 3.2, y / 3.2, 2436);
          c = tone(FLESH, 2.5 - f * 2.1 + n * 1.5 + m * 0.5);
          a = f < 0.72 ? 40 : 90;
          if (f > 0.86) c = mix3(c, INK, 0.55);
          if (f < 0.4 && rnd(x, y, 2437) > 0.985) grain.push(x, y, rnd(x, y, 2438) * 6.28);
          if (f < 0.3 && md(x, 9) === 4 && md(y, 9) === 4 && rnd(x, y, 2439) < 0.5) lamps.push(x, y, Math.floor(rnd(x, y, 2440) * 1000));
        }
      } else {
        // turned and shifted on its own; the first slab lies as it always has
        const turn = (id - 0.5) * 0.5, sx = (rnd(Math.floor(id * 1e6), 1, 2441) - 0.5) * 46, sy = (rnd(Math.floor(id * 1e6), 2, 2441) - 0.5) * 40, ca = Math.cos(turn), sa = Math.sin(turn);
        c = city(Math.round(x * ca - y * sa + sx), Math.round(x * sa + y * ca + sy));
        const e = d - gap, tilt = (rnd(Math.floor(id * 1e6), 3, 2441) - 0.5) * 0.24;
        c = tilt > 0 ? mix3(c, [150, 160, 190], tilt * 0.55) : mix3(c, [26, 24, 48], -tilt * 1.3);
        // the broken edge: the side that faces the light, the side that does not, and what has flaked off
        if (e < 2.2) c = lit < 0 ? mix3(c, [196, 202, 214], wide ? 0.55 : 0.3) : mix3(c, INK, 0.6);
        else if (e < 9 && wide) { if (lit > 0) c = mix3(c, INK, 0.3 * (1 - e / 9)); c = mix3(c, FLESH[2], 0.13 * (1 - e / 9)); }
        // roots of it creeping out over the slab
        if (wide && e < 34) { const r = Math.abs(noise(x / 21, y / 21, 2442) + 0.16 * noise(x / 9, y / 9, 2443)) * (1 + e * 0.13); if (noise(x / 40, y / 40, 2449) > -0.05) { if (r < 0.03) c = tone(FLESH, 2 - e * 0.045); else if (r < 0.085) c = mix3(c, FLESH[0], 0.5 - e * 0.008); } }
        // hairline cracks and dust
        const h = Math.abs(noise(x / 46, y / 40, 2444) + 0.3 * noise(x / 13, y / 13, 2445));
        if (h < 0.0075 && noise(x / 70, y / 70, 2446) > 0) c = mix3(c, INK, 0.55);
        const dust = noise(x / 60, y / 48, 2447); if (dust > 0.26) c = mix3(c, [128, 122, 138], (dust - 0.26) * 0.9);
      }
      px[v * S + u] = pack(c[0], c[1], c[2], a);
    }
  // what lies about: one spot to every square of a loose grid
  const G = 92;
  for (let j = Math.floor((Y - 50) / G); j * G < Y + S + 50; j++) for (let i = Math.floor((X - 50) / G); i * G < X + S + 50; i++) {
    if (rnd(i, j, 2450) > 0.5) continue;
    const s = SHAPES[WHAT[Math.floor(rnd(i, j, 2451) * WHAT.length)]], w = s[0].length, h = s.length, up = rnd(i, j, 2452) < 0.4, a = (rnd(i, j, 2453) - 0.5) * 0.9 + (up ? Math.PI / 2 : 0), ca = Math.cos(a), sa = Math.sin(a), mx = Math.round((i + 0.2 + rnd(i, j, 2454) * 0.6) * G), my = Math.round((j + 0.2 + rnd(i, j, 2455) * 0.6) * G), R = Math.ceil(Math.hypot(w, h) / 2) + 3;
    if (mx + R < X || mx - R >= X + S || my + R < Y || my - R >= Y + S || Math.hypot(mx, my) < 60) continue;
    slab(mx, my);
    if (eD * 190 < h / 2 + 12) continue;
    const read = (x: number, y: number) => { const p = Math.floor(x * ca + y * sa + w / 2), q = Math.floor(y * ca - x * sa + h / 2); return p < 0 || q < 0 || p >= w || q >= h || s[q][p] === '.' ? '' : s[q][p]; };
    for (let y = Math.max(-R, Y - my); y <= R && my + y < Y + S; y++) for (let x = Math.max(-R, X - mx); x <= R && mx + x < X + S; x++) {
      const n = (my + y - Y) * S + (mx + x - X), o = px[n];
      if (o >>> 24 < 200) continue;
      const q = read(x, y), old: RGB = [(o >> 16) & 255, (o >> 8) & 255, o & 255];
      let c: RGB | null = null;
      if (q) { c = HUES[q]; if (rnd(mx + x, my + y, 2456) > 0.9) c = mix3(c, INK, 0.25); if (noise((mx + x) / 7, (my + y) / 7, 2457) > 0.33) c = mix3(c, FLESH[2], 0.55); c = mix3(c, old, 0.12); }
      else if (read(x - 2, y - 3) || read(x - 1, y - 1)) c = mix3(old, INK, 0.45);
      if (c) px[n] = pack(c[0], c[1], c[2], 255);
    }
  }
  const out = toChunk(px, veins, grain);
  out.lamps = lamps;
  return out;
}
