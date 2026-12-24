// What Christmas brings to the four worlds, laid over their own floors: each keeps its look and gets something that
// could only have happened there. The corridor has let the snow in, the furnace is melting it, the ice has frozen the
// presents, and somebody has hung garlands in the throne room.
import { castsNear, gone0, MOLTEN } from './forge';
import { noise, pack, rnd, S, sD, sH, sKey, slab, step, strung, sW, wander, type Chunk } from './common';
import { CLOCK, clockAt } from './stone';
import { C, piece } from './throne';

type RGB = readonly number[];
/** change one pixel towards a colour, leaving how it takes the light, or setting that too */
function tint(px: Uint32Array, i: number, c: RGB, k: number, top = -1) {
  const p = px[i], r = (p >> 16) & 255, g = (p >> 8) & 255, b = p & 255;
  px[i] = pack(r + (c[0] - r) * k, g + (c[1] - g) * k, b + (c[2] - b) * k, top < 0 ? p >>> 24 : top);
}
const shade = (px: Uint32Array, i: number, k: number) => tint(px, i, [0, 0, 0], 1 - k);
/** things scattered on a grid of their own: every one within `reach` of the square at (X, Y) */
function spots(X: number, Y: number, cell: number, seed: number, p: number, reach: number) {
  const out: [number, number, number][] = [];
  for (let j = Math.floor((Y - reach) / cell); j <= Math.floor((Y + S + reach) / cell); j++)
    for (let i = Math.floor((X - reach) / cell); i <= Math.floor((X + S + reach) / cell); i++)
      if (rnd(i, j, seed) < p) out.push([Math.round((i + 0.2 + rnd(i, j, seed + 1) * 0.6) * cell), Math.round((j + 0.2 + rnd(i, j, seed + 2) * 0.6) * cell), Math.floor(rnd(i, j, seed + 3) * 9999)]);
  return out;
}
/** snow with a lit rim, a shaded one and soft hollows; returns how it covers the spot: >0 snow, 0 bare, <0 its shadow */
function drift(px: Uint32Array, i: number, x: number, y: number, at: (x: number, y: number) => number, c: RGB[], top = -1) {
  const lie = at(x, y);
  if (lie < -0.16) return 0;
  const dot = rnd(x, y, 500);
  if (lie <= 0) {
    if (at(x - 2.4, y - 3) > 0) shade(px, i, 0.68);
    else if (dot < step(lie, -0.16, 0.01) * 0.24) tint(px, i, c[1], 0.7);
    return 0;
  }
  let f = 1.1 + (lie - at(x - 5, y - 6)) * 4 + step(lie, 0.02, 0.3) * 0.8;
  if (at(x - 1.6, y - 2) < 0) f = 2.9;
  else if (at(x + 1.4, y + 1.8) < 0) f = 0.2;
  tint(px, i, c[Math.max(0, Math.min(3, Math.floor(f + (dot - 0.5) * 0.36)))], lie < 0.04 && dot > 0.7 ? 0.4 : 0.94, top);
  return 1;
}
const heap = (x: number, y: number, s: number) => noise(x / 118, y / 88, s) + 0.42 * noise(x / 35, y / 28, s + 1) + 0.13 * noise(x / 8, y / 7, s + 2);
function each(X: number, Y: number, f: (i: number, x: number, y: number) => void) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) f(y * S + x, X + x, Y + y);
}

// ---------------- the corridor: snow through the tall windows, a string of lamps along it ----------------
const NIGHT = [[42, 44, 80], [58, 64, 106], [76, 88, 134], [112, 126, 172]];
function dressStone(c: Chunk, X: number, Y: number): Chunk {
  const clocks: [number, number, number][] = [], px = c.px;
  for (let j = Math.round(Y / 470) - 1; j <= Math.round(Y / 470) + 1; j++)
    for (let i = Math.round(X / 620) - 1; i <= Math.round(X / 620) + 1; i++) {
      const q = clockAt(i, j);
      if (q) clocks.push(q);
    }
  const at = (x: number, y: number) => {
    let v = heap(x, y, 510) - 0.16;
    for (const [kx, ky] of clocks) v -= 0.8 * step(CLOCK + 14 - Math.hypot(x - kx, y - ky), 0, 26);
    return v;
  };
  const buried = new Uint8Array(S * S);
  each(X, Y, (i, x, y) => {
    buried[i] = drift(px, i, x, y, at, NIGHT);
    // the hours of the clock have been painted in red and green
    for (const [kx, ky, turn] of clocks) {
      const dx = x - kx, dy = y - ky, r = Math.hypot(dx, dy);
      if (r < 70.5 || r > 75.5) continue;
      const n = Math.floor(((Math.atan2(dy, dx) + turn) / (Math.PI * 2) + 2) * 24), wear = 0.42 + noise(x / 11, y / 11, 513) * 0.7;
      tint(px, i, n & 1 ? [134, 34, 52] : [30, 104, 74], Math.max(0.12, Math.min(0.66, wear)));
    }
    const d = Math.abs(wander(x, y, 520, 250));
    if (d < 0.8) tint(px, i, [12, 32, 28], 0.95);
    else if (d < 1.8) shade(px, i, 0.76);
  });
  // light runs in the silver of the clock, not in the snow on it
  const vein: number[] = [], phase: number[] = [];
  c.vein.forEach((v, q) => { if (!buried[v]) vein.push(v), phase.push(c.phase[q]); });
  return { ...c, vein: Uint16Array.from(vein), phase: Float32Array.from(phase), lamps: strung(X, Y, 520, 250, 12, 2) };
}

// ---------------- the furnace: snow on the cold plates, thawing towards the metal; candy stripes in the old paint ----------------
const SLUSH = [[56, 58, 78], [80, 84, 106], [110, 116, 138], [164, 170, 188]];
const RED = [142, 30, 34], CREAM = [170, 160, 152];
function dressForge(c: Chunk, X: number, Y: number): Chunk {
  const px = c.px, casts = castsNear(X, Y);
  const at = (x: number, y: number) => {
    let v = heap(x, y, 530) - 0.06 - 0.9 * step(gone0(x, y, casts), -0.42, -0.12);
    for (const [kx, ky] of casts) v -= 0.8 * step(96 - Math.hypot(x - kx, y - ky), 0, 26);
    return v;
  };
  each(X, Y, (i, x, y) => {
    const heat = px[i] >>> 24, gone = gone0(x, y, casts);
    if (gone > 0 || heat >= MOLTEN) return;
    let inside = false, grate = false;
    for (const [kx, ky] of casts) {
      const dx = x - kx, dy = y - ky, r = Math.hypot(dx, dy);
      if (r < 84) inside = true;
      if (r < 59 || r > 64.5) continue;
      const q = (((Math.atan2(dy, dx) * 15) / Math.PI + r * 0.12) % 1 + 1) % 1, wear = 0.6 + noise(x / 9, y / 9, 533) * 0.9;
      tint(px, i, q < 0.5 ? RED : CREAM, Math.max(0.1, Math.min(0.78, wear)));
    }
    if (!inside) {
      slab(x, y, 216, 88, 62);
      grate = rnd(sKey, 0, 217) < 0.2 && sW > 20 && sH > 20 && sD >= 3;
      if (rnd(sKey, 5, 534) < 0.2 && sW > 26 && sH > 26 && sD >= 3 && sD < 7) {
        const wear = 0.5 + noise(x / 9, y / 8, 535) * 1.1, on = (((x + y) % 10) + 10) % 10 < 5;
        if (wear > 0.1) tint(px, i, on ? RED : CREAM, Math.min(0.78, wear) * (sD === 3 || sD === 6 ? 0.8 : 1));
      }
    }
    // what has thawed leaves the iron dark and wet
    const lie = at(x, y);
    if (lie < 0 && lie > -0.2) shade(px, i, 1 - 0.3 * step(lie, -0.2, -0.02));
    // it falls straight through a grate
    if (heat < 24 && !grate) drift(px, i, x, y, at, SLUSH);
  });
  return c;
}

// ---------------- the ice: presents and lamps that went through before it closed ----------------
const WRAP = [[[176, 44, 58], [240, 214, 150]], [[36, 128, 84], [236, 226, 214]], [[196, 150, 60], [170, 40, 54]], [[70, 110, 190], [240, 236, 226]]];
/** a present seen from above, a little turned: its colour and how solid it is, or null */
function present(dx: number, dy: number, n: number): [RGB, number] | null {
  const a = ((n % 7) - 3) * 0.13, x = dx * Math.cos(a) + dy * Math.sin(a), y = dy * Math.cos(a) - dx * Math.sin(a), w = 8 + (n % 4), h = 6 + ((n >> 3) % 4);
  const [box, tie] = WRAP[(n >> 5) % 4];
  // the bow: two loops on top of the knot
  const bx = Math.abs(x), loop = Math.hypot((bx - 3.6) * 0.9, (y + h + 1.8 - bx * 0.12) * 1.5);
  if (loop < 3 && y < -h + 1.4) return loop > 1.5 ? [tie, 1] : null;
  if (bx > w || Math.abs(y) > h) return null;
  if (bx < 1.5 || Math.abs(y + 0.5) < 1.3) return [tie, 1];
  if (bx > w - 1 || Math.abs(y) > h - 1) return [[box[0] * 0.55, box[1] * 0.55, box[2] * 0.6], 1];
  return [y < -h + 2.5 ? [box[0] * 1.15, box[1] * 1.15, box[2] * 1.15] : box, 1];
}
/** a glass ball with a band round it */
function ball(dx: number, dy: number, n: number): [RGB, number] | null {
  const R = 4.5 + (n % 3), r = Math.hypot(dx, dy), [col, band] = WRAP[(n >> 4) % 4];
  if (Math.abs(dx) < 1.6 && dy < -R + 0.4 && dy > -R - 2.2) return [[200, 170, 96], 1];
  if (r > R) return null;
  if (r > R - 1) return [[col[0] * 0.6, col[1] * 0.6, col[2] * 0.6], 1];
  return [Math.abs(dy - Math.sin(dx * 1.1) * 0.8) < 1 ? band : col, 1];
}
/** the top byte of settled snow in ice.ts */
const SNOWY = 40;
function dressIce(c: Chunk, X: number, Y: number): Chunk {
  const px = c.px, near = spots(X, Y, 92, 540, 0.62, 20);
  const seen = (i: number) => px[i] >>> 24 >= SNOWY;
  each(X, Y, (i, x, y) => {
    if (!seen(i)) return;
    const d = Math.abs(wander(x, y, 550, 230));
    if (d < 1) tint(px, i, [8, 40, 44], 0.55);
    for (const [sx, sy, n] of near) {
      const f = n % 5 < 3 ? present : ball, q = f(x - sx, y - sy, n);
      if (q) {
        // cracks and frost over it stay visible, and the ice takes some of the colour
        const l = ((px[i] >> 8) & 255) / 255, k = 0.62 + rnd(n, 1, 541) * 0.16 - Math.max(0, l - 0.3) * 0.9;
        tint(px, i, [q[0][0] * 0.72, q[0][1] * 0.8 + 10, q[0][2] * 0.86 + 20], Math.max(0.1, k));
      } else if (f(x - sx - 3, y - sy - 3, n)) shade(px, i, 0.66);
    }
  });
  const l = strung(X, Y, 550, 230, 14, 0), lamps: number[] = [];
  // the ones under a drift are gone from sight
  for (let q = 0; q < l.length; q += 3) if (l[q] >= X && l[q + 1] >= Y && l[q] < X + S && l[q + 1] < Y + S && seen((l[q + 1] - Y) * S + l[q] - X)) lamps.push(l[q], l[q + 1], l[q + 2]);
  return { ...c, lamps };
}

// ---------------- the throne room: garlands of fir across the marble, snow crystals in the gold ----------------
/** strength of the gold line of a six-armed crystal of radius R */
function crystal(dx: number, dy: number, R: number) {
  const r = Math.hypot(dx, dy);
  if (r > R + 1) return 0;
  const an = Math.atan2(dy, dx) + Math.PI / 2, q = (an * 6) / (Math.PI * 2), a = Math.abs(q - Math.round(q)) * (Math.PI / 3), u = r * Math.cos(a), v = r * Math.sin(a);
  if (v < 0.95 && u < R) return 1;
  for (const [at, len] of [[0.42, 0.3], [0.7, 0.24]]) {
    const along = (u - at * R) * 0.6 + v * 0.8, off = Math.abs((u - at * R) * 0.8 - v * 0.6);
    if (off < 0.85 && along > 0 && along < len * R) return 1;
  }
  return Math.abs(u - 0.24 * R + v * 0.58) < 0.8 ? 0.8 : 0;
}
const FIR = [[10, 26, 24], [18, 48, 38], [28, 72, 50], [52, 104, 66]];
function dressThrone(c: Chunk, X: number, Y: number): Chunk {
  const px = c.px, near = spots(X, Y, 150, 560, 0.7, 30), buried = new Uint8Array(S * S);
  each(X, Y, (i, x, y) => {
    const me = piece(Math.floor(x / C), Math.floor(y / C)), home = Math.hypot(x, y);
    // nothing lies where the floor itself is missing
    if (rnd(me, 0, 421) < 0.05 && home > 120) return void (buried[i] = 2);
    if (home > 110)
      for (const [sx, sy, n] of near) {
        const R = 17 + (n % 9), k = crystal(x - sx, y - sy, R), wear = 0.75 + noise(x / 12, y / 12, 563) * 0.6;
        if (k) tint(px, i, [196, 148, 74], k * Math.max(0.2, Math.min(0.9, wear)));
        else if (crystal(x - sx - 1, y - sy - 1, R)) shade(px, i, 0.6);
      }
    const t = wander(x, y, 570, 300), a = Math.abs(t);
    if (a > 9) return;
    // needles: short strokes leaning away from the stem, in tufts
    const tuft = noise(x / 6, y / 6, 572), lean = noise((x + t * 1.6) / 1.5, (y - t * 1.1) / 1.5, 573), reach = 4.2 + tuft * 3.2 + lean * 2.6;
    if (a < reach) {
      const lv = a < 0.8 ? 0 : Math.max(0, Math.min(3, Math.floor(1.5 + lean * 2.6 - t * 0.14)));
      tint(px, i, FIR[lv], 0.96, 30);
      buried[i] = 1;
    } else if (wander(x - 2, y - 2, 570, 300) < 5 && a < 7.4) shade(px, i, 0.62);
  });
  const l = strung(X, Y, 570, 300, 13, 2), lamps: number[] = [];
  for (let q = 0; q < l.length; q += 3) {
    const lx = l[q] - X, ly = l[q + 1] - Y, n = l[q + 2];
    if (lx < 0 || ly < 0 || lx >= S || ly >= S || buried[ly * S + lx] !== 1) continue;
    if (n % 3 === 0) {
      lamps.push(l[q], l[q + 1], n);
      continue;
    }
    // berries in threes, a gold ball now and then
    const dab = (x: number, y: number, k: RGB) => { if (x >= 0 && y >= 0 && x < S && y < S) tint(px, y * S + x, k, 1, 60); };
    if (n % 3 === 1) for (const [a, b] of [[0, 0], [2, 1], [0, 2]]) { dab(lx + a, ly + b, [214, 48, 58]); dab(lx + a + 1, ly + b, [140, 22, 38]); }
    else for (let v = -1; v <= 2; v++) for (let u = -1; u <= 2; u++) if ((u === -1 || u === 2 ? 1 : 0) + (v === -1 || v === 2 ? 1 : 0) < 2) dab(lx + u, ly + v, u + v < 0 ? [255, 236, 170] : u + v > 2 ? [140, 92, 36] : [216, 164, 70]);
  }
  const vein: number[] = [], phase: number[] = [];
  c.vein.forEach((v, q) => { if (buried[v] !== 1) vein.push(v), phase.push(c.phase[q]); });
  return { ...c, vein: Uint16Array.from(vein), phase: Float32Array.from(phase), lamps };
}

/** by world id */
export const dress: Record<number, (c: Chunk, X: number, Y: number) => Chunk> = { 1: dressStone, 2: dressForge, 3: dressIce, 4: dressThrone };
