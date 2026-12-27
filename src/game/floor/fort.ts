// The orc fortress, seen as its builders drew it: no road and no stream, nothing that winds. Wall courses cut the ground
// into halls and yards of every size, with doorways between them, and each room is laid for what is done in it: a paved
// court with the horde's sign let into the middle, a forge with an iron grate over the melt, a hall of boards with its
// rug, a drill yard of raked sand, a store of square setts, a kitchen garden in beds.
import { S, noise, pack, rnd, toChunk, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const SAND: RGB[] = [[74, 56, 62], [106, 80, 74], [138, 108, 88], [178, 146, 112]];
const WALL: RGB[] = [[46, 40, 58], [82, 74, 92], [116, 106, 118], [160, 148, 150]];
const WOOD: RGB[] = [[56, 36, 42], [90, 58, 52], [120, 80, 58], [152, 106, 72]];
const IRON: RGB[] = [[38, 40, 56], [58, 63, 84], [82, 89, 114], [128, 137, 162]];
const YARD: RGB[] = [[104, 78, 62], [134, 104, 74], [160, 128, 88], [188, 156, 108]];
const SETT: RGB[] = [[48, 46, 60], [74, 70, 80], [98, 92, 98], [126, 120, 122]];
const SOIL: RGB[] = [[54, 40, 44], [78, 56, 48], [102, 74, 54]];
const LEAF: RGB[] = [[48, 58, 52], [72, 86, 58], [102, 112, 68]];
const RUG: RGB[] = [[36, 36, 70], [54, 60, 104], [78, 88, 138]];
const GOLD: RGB = [204, 158, 84];
const HOT: RGB[] = [[104, 38, 42], [172, 70, 42], [222, 140, 70]];
const tone = (P: RGB[], k: number): RGB => { const q = Math.max(0, Math.min(P.length - 1.02, k)), n = Math.floor(q); return mix3(P[n], P[n + 1], Math.round((q - n) * 3) / 3); };
const md = (a: number, n: number) => ((a % n) + n) % n;

// ---------------- the plan ----------------
const BW = 640, BH = 512, T = 6, DOOR = 15;
interface Spot { x0: number; y0: number; x1: number; y1: number; key: number; wall: number; along: number; door: number; up: boolean }
const at: Spot = { x0: 0, y0: 0, x1: 0, y1: 0, key: 0, wall: 99, along: 0, door: 99, up: false };
/** two doorways to every stretch of wall */
const doors = (s: number, a: number, b: number, k: number) => { const L = b - a, n = L > 260 ? 2 : 1; let d = 99; for (let i = 0; i < n; i++) d = Math.min(d, Math.abs(s - Math.round(a + L * ((i + 0.3 + rnd(k, i, 2202) * 0.4) / n)))); return d; };
/** which room this is, or how far from the middle of the wall it stands in */
function plan(x: number, y: number): Spot {
  const I = Math.floor(x / BW), J = Math.floor(y / BH);
  let x0 = I * BW, y0 = J * BH, x1 = x0 + BW, y1 = y0 + BH, k = Math.floor(rnd(I, J, 2200) * 1e9);
  const wall = (d: number, s: number, a: number, b: number, key: number, up: boolean) => { at.wall = d; at.along = s; at.door = doors(s, a, b, key); at.up = up; return at; };
  // the great court where everything begins
  if (Math.abs(x) < 146 && Math.abs(y) < 112) {
    if (Math.abs(x) >= 146 - T * 2 + 1) return wall(Math.abs(x) - 146 + T, y, -112, 112, x < 0 ? 11 : 12, true);
    if (Math.abs(y) >= 112 - T * 2 + 1) return wall(Math.abs(y) - 112 + T, x, -146, 146, y < 0 ? 13 : 14, false);
    at.x0 = -134; at.y0 = -100; at.x1 = 134; at.y1 = 100; at.key = -1; at.wall = 99;
    return at;
  }
  // the outer courses are shared with the blocks next door
  const ex = Math.round(x / BW), ey = Math.round(y / BH);
  if (Math.abs(x - ex * BW) < T) return wall(x - ex * BW, y, y0, y1, Math.floor(rnd(ex, J, 2203) * 1e9), true);
  if (Math.abs(y - ey * BH) < T) return wall(y - ey * BH, x, x0, x1, Math.floor(rnd(I, ey, 2204) * 1e9), false);
  for (let n = 0; n < 6; n++) {
    const w = x1 - x0, h = y1 - y0;
    if (w < 236 && h < 190 && (n > 2 || rnd(k, 1, 2201) < 0.8)) break;
    if (w < 170 && h < 170) break;
    const f = 0.36 + rnd(k, 2, 2201) * 0.28;
    if (w > h * 1.12) { const m = Math.round((x0 + w * f) / 8) * 8; if (Math.abs(x - m) < T) return wall(x - m, y, y0, y1, k, true); if (x < m) { x1 = m; k = Math.floor(rnd(k, 3, 2201) * 1e9); } else { x0 = m; k = Math.floor(rnd(k, 4, 2201) * 1e9); } }
    else { const m = Math.round((y0 + h * f) / 8) * 8; if (Math.abs(y - m) < T) return wall(y - m, x, x0, x1, k, false); if (y < m) { y1 = m; k = Math.floor(rnd(k, 5, 2201) * 1e9); } else { y0 = m; k = Math.floor(rnd(k, 6, 2201) * 1e9); } }
  }
  at.x0 = x0 + T; at.y0 = y0 + T; at.x1 = x1 - T; at.y1 = y1 - T; at.key = k; at.wall = 99;
  return at;
}
const COURT = 0, FORGE = 1, HALL = 2, DRILL = 3, STORE = 4, GARDEN = 5;
const kindOf = (r: Spot) => { if (r.key < 0) return COURT; const q = rnd(r.key, 9, 2205); return q < 0.24 ? COURT : q < 0.42 ? FORGE : q < 0.62 ? HALL : q < 0.8 ? DRILL : q < 0.94 ? STORE : GARDEN; };

/** what lies here; under 200 it is molten */
function lay(x: number, y: number): [RGB, number] {
  const r = plan(x, y), grit = (rnd(x, y, 2206) - 0.5) * 0.3, worn = noise(x / 30, y / 24, 2207);
  if (r.wall < 90) {
    const d = r.wall, s = r.along;
    if (r.door < DOOR) {
      // a doorway: boards laid across, an iron strip at either end
      if (r.door > DOOR - 2) return [WALL[0], 255];
      const b = md(s, 6); if (Math.abs(d) > T - 2) return [md(s, 5) === 2 ? IRON[3] : IRON[1], 255];
      return [b === 0 ? WOOD[0] : tone(WOOD, 1.3 + rnd(Math.floor(s / 6), r.up ? 1 : 0, 2208) * 0.9 + grit), 255];
    }
    // the course itself: blocks end to end, every other one standing a little prouder
    const n = Math.floor(s / 14), u = md(s, 14), high = n & 1;
    if (u === 0 || d === -T + 1 || d === T - 1) return [WALL[0], 255];
    let k = (high ? 1.9 : 1.2) + rnd(n, r.up ? 3 : 4, 2209) * 0.4 + worn * 0.6 + grit;
    if (d === -T + 2 || (u === 1 && r.up)) k += 0.8; if (d > T - 3) k -= 0.7;
    return [tone(WALL, k), 255];
  }
  const u = x - r.x0, v = y - r.y0, w = r.x1 - r.x0, h = r.y1 - r.y0, e = Math.min(u, v, w - 1 - u, h - 1 - v), cx = u - (w >> 1), cy = v - (h >> 1), kind = kindOf(r);
  let c: RGB, a = 255;
  if (kind === COURT) {
    // square slabs, two shades by turns; a darker course along the walls; the sign in the middle
    const P = 26, i = Math.floor(cx / P), j = Math.floor(cy / P), p = md(cx, P), q = md(cy, P), b = Math.min(p, q, P - 1 - p, P - 1 - q);
    c = tone(SAND, 1.25 + ((i + j) & 1) * 0.55 + rnd(i, j, r.key & 1023) * 0.35 + worn * 0.6 + grit);
    if (b === 0) c = SAND[0]; else if (p === 1 || q === 1) c = mix3(c, SAND[3], 0.4);
    if (e < 13) { const s = Math.floor((e === u || e === w - 1 - u ? v : u) / 18); c = tone(WALL, 1 + rnd(s, e === u ? 1 : e === v ? 2 : 3, 2210) * 0.6 + worn * 0.6 + grit); if (e === 12 || md(e === u || e === w - 1 - u ? v : u, 18) === 0) c = WALL[0]; }
    const R = Math.min(w, h) * 0.3, m = Math.abs(cx) + Math.abs(cy), X = Math.abs(cx), Y = cy;
    if (m < R + 6) {
      c = m > R + 4 ? WALL[0] : m > R ? tone([[126, 92, 58], GOLD, [232, 194, 122]], 1 + worn + grit) : m > R - 2 ? WALL[0] : tone(WALL, 1.1 + worn * 0.6 + grit);
      // two axes back to back on one haft
      const z = R / 40, ax = X / z, ay = Y / z; if (m < R - 3) { if (ax < 1.6 && ay > -20 && ay < 24) c = tone(WOOD, 2.6 + grit); if (ax > 2.4 && ax < 17 && Math.abs(ay + 7) < 3.4 + ax * 0.56 && ax * ax * 0.05 + Math.abs(ay + 7) * 0.4 < 15.5) c = ax > 13.4 ? [206, 200, 196] : tone(IRON, 2 + grit + worn); }
    }
  } else if (kind === FORGE) {
    // riveted plates, and in the middle a grate with the melt under it
    const P = 32, p = md(cx + 16, P), q = md(cy + 16, P), i = Math.floor((cx + 16) / P), j = Math.floor((cy + 16) / P);
    c = tone(IRON, 1.05 + rnd(i, j, r.key & 1023) * 0.6 + worn * 0.6 + grit);
    if (p === 0 || q === 0) c = IRON[0]; else if (p === 1 || q === 1) c = tone(IRON, 2.4); if ((p === 4 || p === P - 4) && (q === 4 || q === P - 4)) c = IRON[3]; else if ((p === 5 || p === P - 3) && (q === 5 || q === P - 3)) c = IRON[0];
    // tread marks, pairs of short strokes crossing
    if (md(cx + cy, 8) < 1 && md(cx - cy, 16) < 5 && p > 6 && q > 6 && p < P - 6 && q < P - 6) c = mix3(c, IRON[3], 0.4);
    const gw = Math.floor((w * 0.5 - 30) / 10) * 10, gh = Math.floor((h * 0.5 - 30) / 10) * 10, ix = gw - Math.abs(cx), iy = gh - Math.abs(cy), g = Math.min(ix, iy);
    if (g > -7) {
      if (g < 0) c = g < -5 ? IRON[0] : md(ix < iy ? cy : cx, 12) < 2 && g > -5 && g < -2 ? IRON[0] : tone([[96, 66, 50], [140, 100, 62], [176, 134, 80]], (g > -3 ? 0.7 : 1.3) + worn * 0.6 + grit);
      else if (md(cx, 10) < 3 || md(cy, 10) < 3) { const l = md(cx, 10) === 0 || md(cy, 10) === 0; c = l ? IRON[3] : mix3(IRON[1], HOT[0], 0.35); }
      else { c = tone(HOT, 0.75 + noise(x / 26, y / 20, 2211) * 1.9); if (md(cy, 10) === 3 || md(cx, 10) === 3) c = mix3(c, IRON[0], 0.45); a = 40; }
    } else if (g > -30) c = mix3(c, HOT[1], (1 + g / 30) * 0.16);
  } else if (kind === HALL) {
    // herringbone: short boards at right angles
    const B = 8, L = 4, p = Math.floor(x / B), q = Math.floor(y / B), t = md(p - q, L * 2), flat = t < L, id = flat ? [p - t, q] : [p, q - (md(q - p, L * 2) - 0)], su = flat ? md(x, B) : md(y, B), sv = flat ? md(y, B) : md(x, B);
    const end = flat ? (t === 0 && su === 0) : (md(q - p, L * 2) === 1 && su === 0);
    c = tone(WOOD, 1 + rnd(id[0], id[1], flat ? 2212 : 2213) * 1.2 + noise(flat ? x / 16 : x / 2.4, flat ? y / 2.4 : y / 16, 2214) * 0.9 + grit * 0.5);
    if (sv === 0 || end) c = WOOD[0]; else if (sv === 1) c = mix3(c, WOOD[3], 0.35);
    if (e < 9) { c = e === 0 || e === 8 ? WOOD[0] : tone(WOOD, 1.8 + worn * 0.6 + (e === 1 ? 0.7 : 0) + grit); }
    // the rug lies square in the room
    const rx = Math.floor(w * 0.5 - 26) - Math.abs(cx), ry = Math.floor(h * 0.5 - 24) - Math.abs(cy), g = Math.min(rx, ry);
    if (g >= -2 && g < 0) c = mix3(c, [30, 20, 34], 0.45);
    if (g >= 0) {
      const wv = ((x + y) & 1) * 0.22; c = tone(RUG, 0.95 + worn * 0.6 + wv);
      if (rx < 3 && md(cy, 3) === 0) c = mix3(c, GOLD, 0.7); else if (g === 3 || g === 13) c = GOLD; else if (g > 4 && g < 12) { const s = rx < ry ? cy : cx, o = Math.abs(md(s, 16) - 8), n = Math.abs(g - 8); c = o + n < 4 ? mix3(GOLD, RUG[1], 0.15) : o + n < 6 ? RUG[0] : tone([[84, 40, 62], [112, 54, 74]], 0.6 + wv); }
      else if (g > 18) { const o = Math.abs(md(cx, 36) - 18) + Math.abs(md(cy, 36) - 18); if (o < 3) c = mix3(GOLD, RUG[1], 0.35); else if (o > 9 && o < 11) c = RUG[2]; }
    }
  } else if (kind === DRILL) {
    // raked sand, each square combed the other way; chalk lines round the places where two stand to fight
    const P = 44, i = Math.floor(cx / P), j = Math.floor(cy / P), s = (i + j) & 1 ? cx : cy, f = md(s, 5);
    c = tone(YARD, 1.35 + worn * 0.9 + (f === 0 ? -0.55 : f === 1 ? 0.45 : 0) + grit);
    if (e < 7) c = e === 6 || md(e === u || e === w - 1 - u ? v : u, 30) === 0 ? WOOD[0] : tone(WOOD, 1.9 + (e === 1 ? 0.6 : 0) + worn * 0.6 + grit);
    const g = Math.min(w, h) * 0.5 - 24, m = Math.max(Math.abs(cx), Math.abs(cy)); if (Math.abs(m - g) < 1.2 && rnd(x >> 1, y >> 1, 2215) > 0.16) c = [214, 204, 184]; if (Math.abs(cy) < 9 && Math.abs(Math.abs(cx) - 14) < 1.2 && rnd(x >> 1, y >> 1, 2215) > 0.16) c = [214, 204, 184];
  } else if (kind === STORE) {
    // small square setts, laid in strips, a gutter down the middle
    const P = 9, j = Math.floor(v / P), o = (j & 1) * 4, i = Math.floor((u + o) / P), p = md(u + o, P), q = md(v, P);
    c = tone(SETT, 1 + rnd(i, j, r.key & 1023) * 1.3 + worn * 0.6 + grit); if (p === 0 || q === 0) c = SETT[0]; else if (q === 1) c = mix3(c, SETT[3], 0.45); else if (q === P - 1) c = mix3(c, SETT[0], 0.4);
    if (Math.abs(cx) < 4) c = Math.abs(cx) === 3 ? SETT[0] : tone(SETT, 0.6 + grit);
  } else {
    // beds with a kerb of brick, rows of cabbages, gravel between
    c = tone(SAND, 1.3 + rnd(x >> 1, y >> 1, 2216) * 0.9 + worn * 0.6);
    const nx = Math.max(1, Math.round((w - 14) / 70)), ny = Math.max(1, Math.round((h - 14) / 48)), bw = (w - 14) / nx, bh = (h - 14) / ny, p = md(u - 7, bw), q = md(v - 7, bh), g = Math.floor(Math.min(p - 7, q - 7, bw - 7 - p, bh - 7 - q));
    if (u > 6 && v > 6 && u < w - 7 && v < h - 7 && g >= 0) {
      if (g < 4) { const s = Math.floor(Math.min(p - 7, bw - 7 - p) < Math.min(q - 7, bh - 7 - q) ? q : p); c = g === 3 || md(s, 9) === 0 ? SAND[0] : tone([[108, 60, 54], [138, 80, 64], [166, 104, 80]], 1 + rnd(Math.floor(s / 9), g >> 2, 2217) * 0.8 + grit + (g === 0 ? 0.4 : 0)); }
      else { const sx = Math.floor(p - 11), sy = Math.floor(q - 11), dx = md(sx, 12) - 6, dy = md(sy, 11) - 5, d = Math.hypot(dx, dy * 1.15), id = rnd(Math.floor(sx / 12) + (r.key & 255), Math.floor(sy / 11) + Math.floor(v / bh) * 9, 2218); c = tone(SOIL, 1 + (dy > 3 ? -0.8 : 0) + worn + grit); if (id > 0.16 && d < 4.6) c = d > 3.8 ? LEAF[0] : dx + dy < -2 + ((dx * 5 + dy * 3) & 3) ? LEAF[2] : LEAF[1]; if (id > 0.16 && d < 1.2) c = [128, 134, 86]; }
    }
  }
  // the wall throws a short shadow into the room
  if (v < 5 || u < 3) c = mix3(c, [24, 16, 36], v < 5 ? 0.42 - v * 0.06 : 0.3);
  return [c, a];
}

// ---------------- what stands along the walls: small pictures, one letter a pixel ----------------
const HUES: Record<string, RGB> = {
  n: [56, 36, 42], w: [104, 68, 52], W: [146, 100, 68], l: [188, 142, 96], i: [54, 58, 78], I: [96, 102, 128], s: [156, 166, 190], S: [212, 220, 236], b: [54, 74, 120], B: [84, 112, 168], g: [204, 158, 84], y: [146, 122, 62], Y: [190, 164, 84], d: [98, 80, 48],
};
const SHAPES: Record<string, string[]> = {
  barrel: ['..WllW...', '.WwwwwW..', 'WwwwwwwW.', 'iIIsIIIi.', 'wWlWWWwn.', 'wWlWWWwn.', 'iIIsIIIi.', 'nwWWWwwn.', '.nwwwwn..'],
  crate: ['lllllllllll', 'lWwwwwwwwWn', 'lwWwwwwwWwn', 'lwwWwwwWwwn', 'lwwwWwWwwwn', 'lwwwwWwwwwn', 'lwwwWwWwwwn', 'lwwWwwwWwwn', 'lwWwwwwwWwn', 'lWwwwwwwwWn', 'nnnnnnnnnnn'],
  shield: ['sssssssss', 'sBBBgBBBi', 'sBBBgBBBi', 'sBBBgBBBi', 'sgggggggi', 'sBBBgBBbi', '.sBBgBbi.', '..sBgbi..', '...sgi...', '....i....'],
  rack: ['s...s...s..', 'S..sSs.sS..', 's...s...ss.', 'W...W...W..', 'WWWWWWWWWWW', 'wWwwWwwwWww', 'W...W...W..', 'W...W...W..', 'WWWWWWWWWWW', 'nwnnwnnnwnn'],
  hay: ['YYyYYYyYYYy', 'YyYYyYYyYYd', 'dddddddddddd', 'YYyYYYyYYYy', 'yYYyYYyYYyd', 'dddddddddddd', '.dd.ddd.dd.'],
  anvil: ['.SsssssIIIs', 'IIIIIIIIII.', '..iIIIIi...', '...IIII....', '..iIIIIi...', '.nnnnnnnn..', '.wWWWWWwn..', '.wWWWWWwn..'],
};
type Dot = { u: number; v: number; c: RGB };
const stamps: Record<string, Dot[]> = Object.fromEntries(Object.entries(SHAPES).map(([k, rows]) => [k, rows.flatMap((r, v) => [...r].map((c, u) => (c === '.' ? null : { u, v, c: HUES[c] }))).filter((q): q is Dot => q !== null)]));
/** things are put down in rows against the upper wall, and where they are in nobody's way */
const WARES: string[][] = [['shield', 'rack'], ['anvil', 'barrel'], ['shield', 'barrel'], ['rack', 'hay'], ['crate', 'barrel', 'crate', 'hay'], ['barrel']];

export function bakeFort(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, veins: number[] = [], grain: number[] = [], lamps: number[] = [], rooms = new Map<number, Spot>();
  const put = (x: number, y: number, c: RGB, k = 1) => {
    const u = x - X, v = y - Y;
    if (u < 0 || v < 0 || u >= S || v >= S) return;
    const o = px[v * S + u];
    if (o >>> 24 < 200) return;
    px[v * S + u] = pack(((o >> 16) & 255) * (1 - k) + c[0] * k, ((o >> 8) & 255) * (1 - k) + c[1] * k, (o & 255) * (1 - k) + c[2] * k, 255);
  };
  for (let v = 0; v < S; v++)
    for (let u = 0; u < S; u++) {
      const x = X + u, y = Y + v, [c, a] = lay(x, y);
      px[v * S + u] = pack(c[0], c[1], c[2], a);
      if (a < 128 && rnd(x, y, 2219) > 0.994) grain.push(x, y, rnd(x, y, 2220) * 6.28);
    }
  // every room that reaches into this square
  for (let v = -16; v <= S + 16; v += 8) for (let u = -16; u <= S + 16; u += 8) { const r = plan(X + u, Y + v); if (r.wall > 90) rooms.set(r.x0 * 7919 + r.y0, { ...r }); }
  for (const r of rooms.values()) {
    const kind = kindOf(r), w = r.x1 - r.x0, W = WARES[kind];
    for (let i = 0; i < Math.floor((w - 50) / 15); i++) {
      const x = r.x0 + 26 + i * 15, y = r.y0 + 2 + (i & 1), q = rnd(r.key, 20 + i, 2221);
      if (plan(x + 5, y + 5).key !== r.key || plan(x + 5, y + 5).wall < 90) continue;
      if (q > (kind === STORE ? 0.85 : kind === GARDEN ? 0.12 : 0.3) || plan(x + 5, r.y0 - T).door < DOOR + 10) continue;
      const s = W[Math.floor(rnd(r.key, 60 + i, 2221) * W.length)], H = SHAPES[s].length;
      for (let b = 0; b < SHAPES[s][0].length; b++) { put(x + b + 1, y + H, [24, 16, 36], 0.45); put(x + b + 1, y + H + 1, [24, 16, 36], 0.25); }
      for (const p of stamps[s]) put(x + p.u, y + p.v, p.c);
    }
    // a fire basket in each corner
    for (const [x, y] of [[r.x0 + 11, r.y0 + 19], [r.x1 - 12, r.y0 + 19], [r.x0 + 11, r.y1 - 9], [r.x1 - 12, r.y1 - 9]]) {
      { const o = plan(x, y); if (o.wall < 90 || o.key !== r.key) continue; }
      for (let e = -5; e <= 6; e++) put(x + e, y + 1, [24, 16, 36], 0.5);
      for (let b = -7; b <= 0; b++) for (const o of [-1, 1]) put(x + Math.round(o * (2 + (b + 7) * 0.4)), y + b, IRON[2]);
      for (let b = -11; b <= -7; b++) for (let e = -6 + Math.max(0, b + 9); e <= 6 - Math.max(0, b + 9); e++) put(x + e, y + b, b === -11 ? IRON[3] : e < -2 ? IRON[2] : IRON[1]);
      if (x >= X && x < X + S && y - 12 >= Y && y - 12 < Y + S) lamps.push(x, y - 12, Math.floor(rnd(x, y, 2222) * 1000));
    }
  }
  const out = toChunk(px, veins, grain);
  out.lamps = lamps;
  return out;
}
