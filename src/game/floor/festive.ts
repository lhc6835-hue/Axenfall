// The four worlds as they are at Christmas. Not their own floors with things laid on top: other floors, in the same
// places. The corridor is the nave of a church under stained glass, the furnace an oven full of gingerbread over
// boiling caramel, the spire's ice a rink of green glass, and the throne room is paved with presents.
import { eCell, eD, eId, eLit, ln, noise, pack, plate, rnd, S, sD, sH, sKey, slab, sLit, step, strung, sU, sV, sW, toChunk, wander, type Chunk } from './common';
import { castsNear, gone0, MOLTEN } from './forge';
import { sealAt as rinkAt } from './ice';
import { CLOCK, clock, clockAt, moon, windowAt } from './stone';
import { C, piece, SEAL, seal, sealAt } from './throne';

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
/** those of a world's great marks that reach into the square at (X, Y) */
function marks(at: (i: number, j: number) => [number, number, number] | null, X: number, Y: number, W: number, H: number, reach: number) {
  const out: [number, number, number][] = [];
  for (let j = Math.round(Y / H) - 1; j <= Math.round(Y / H) + 1; j++)
    for (let i = Math.round(X / W) - 1; i <= Math.round(X / W) + 1; i++) {
      const q = at(i, j);
      if (q && q[0] > X - reach && q[0] < X + S + reach && q[1] > Y - reach && q[1] < Y + S + reach) out.push(q);
    }
  return out;
}
const mod = (v: number, m: number) => ((v % m) + m) % m;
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
/** a colour being worked out: mixed towards others, then scaled */
let r = 0, g = 0, b = 0;
const set = (c: RGB) => { r = c[0]; g = c[1]; b = c[2]; };
const mix = (c: RGB, k: number) => { r += (c[0] - r) * k; g += (c[1] - g) * k; b += (c[2] - b) * k; };
const mul = (k: number) => { r *= k; g *= k; b *= k; };

// ---------------- world 1: the nave, stars and crosses of glazed tile under stained glass ----------------
const NIGHT = [[46, 46, 78], [64, 66, 104], [84, 90, 132], [122, 130, 168]];
const GLASS = [[230, 60, 70], [250, 190, 70], [70, 200, 120], [90, 150, 250], [220, 110, 200]];
const PT = 46, PA = PT / (2 * Math.SQRT2);
/** a sprig of holly */
function holly(x: number, y: number): RGB | null {
  if (Math.hypot(x, y + 1) < 1.5 || Math.hypot(x - 2.6, y - 0.8) < 1.4 || Math.hypot(x + 2.4, y - 1) < 1.4) return y < 0 ? [206, 62, 66] : [156, 32, 46];
  for (const s of [-1, 1]) {
    const u = x * s * 0.88 - y * 0.47 - 6, v = x * s * 0.47 + y * 0.88 + 1.5, w = 2.7 * (1 - (u / 5.4) ** 2) + (Math.abs(u % 3) < 1 ? 0.5 : -0.3);
    if (Math.abs(u) < 5.4 && Math.abs(v) < w) return Math.abs(v) < 0.5 ? [96, 140, 92] : [40, 98, 62];
  }
  return null;
}
function bakeNave(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S;
  const wins: [number, number, number, number][] = [], clocks = marks(clockAt, X, Y, 620, 470, CLOCK + 30);
  for (let j = Math.floor(Y / 210) - 1; j <= Math.floor(Y / 210) + 1; j++)
    for (let i = Math.floor(X / 270) - 1; i <= Math.floor(X / 270) + 1; i++) {
      const q = windowAt(i, j);
      if (q) wins.push(q);
    }
  const at = (x: number, y: number) => {
    let v = heap(x, y, 510) - 0.24;
    for (const [kx, ky] of clocks) v -= 0.8 * step(CLOCK + 14 - Math.hypot(x - kx, y - ky), 0, 26);
    return v;
  };
  each(X, Y, (i, x, y) => {
    const dot = rnd(x, y, 600), stain = noise(x / 116, y / 94, 601) + 0.5 * noise(x / 40, y / 36, 602), rough = noise(x / 5, y / 4, 603);
    const ti = Math.round(x / PT), tj = Math.round(y / PT), u = x - ti * PT, v = y - tj * PT;
    const star = Math.min(Math.max(Math.abs(u), Math.abs(v)), (Math.abs(u) + Math.abs(v)) * Math.SQRT1_2) - PA;
    let t = 1 + stain * 0.3 + rough * 0.1 + (dot - 0.5) * 0.06, run = -1, wet = 1;
    if (star < 0) {
      const id = rnd(ti, tj, 604), n = rnd(ti, tj, 605);
      set(id < 0.16 ? [46, 40, 62] : [62, 21, 35]);
      t *= 0.88 + id * 0.26;
      if (Math.abs(star + 4) < 0.55) mix([128, 98, 60], 0.55);
      else if (star < -5 && n < 0.34) {
        const k = crystal(u, v, 10);
        if (k) mix([150, 142, 150], 0.72 * k);
      } else if (star < -5 && n > 0.62) {
        // a small gold star of eight points in the middle of the large one
        const s = Math.min(Math.max(Math.abs(u), Math.abs(v)), (Math.abs(u) + Math.abs(v)) * Math.SQRT1_2);
        if (s < 5) mix(u + v < 0 ? [172, 130, 66] : [118, 84, 42], 0.85);
        if (s < 1.8) mix([62, 21, 35], 0.9);
      }
    } else {
      // the crosses between them
      const qi = Math.floor(x / PT), qj = Math.floor(y / PT), hx = x - (qi + 0.5) * PT, hy = y - (qj + 0.5) * PT, n = rnd(qi, qj, 606);
      set([19, 47, 41]);
      t *= 0.9 + rnd(qi, qj, 607) * 0.24;
      if (Math.abs(star - 3.6) < 0.5) mix([56, 92, 70], 0.6);
      const q = n < 0.5 ? holly(hx, hy) : null;
      if (q) mix(q, 0.78);
      else if (n >= 0.5 && n < 0.72 && Math.abs(hx) + Math.abs(hy) < 5) mix(Math.abs(hx) + Math.abs(hy) < 2.6 ? [58, 22, 34] : [146, 112, 62], 0.8);
    }
    const e = Math.abs(star);
    if (e < 0.75) { set([122, 92, 54]); t = 0.8 + rough * 0.3 + stain * 0.2; }
    else if (e < 1.7) t *= u + v < 0 === star < 0 ? 0.62 : 1.24;
    // here and there one has cracked
    if (rnd(ti, tj, 608) > 0.7 && star < -1) {
      plate(x / 27, y / 24, 609);
      if (eD * 25 < 0.5 && eId > 0.4) t *= 0.5;
    }
    for (const [kx, ky, turn] of clocks) {
      const dx = x - kx, dy = y - ky, rr = Math.hypot(dx, dy);
      if (rr > CLOCK) continue;
      // the great clock, on a ground of its own: green, red, and all its lines in gold
      set(rr > 69 ? [92, 26, 38] : rr > 49 ? [20, 54, 46] : [48, 20, 40]);
      if (rr > 70 && rr < 76) {
        const n = Math.floor(mod((Math.atan2(dy, dx) + turn) / (Math.PI * 2), 1) * 24);
        set(n & 1 ? [126, 32, 46] : [150, 138, 130]);
      }
      t = 0.95 + stain * 0.25 + rough * 0.1;
      const k = clock(dx, dy, turn), wear = 0.75 + 0.6 * noise(x / 15, y / 15, 610);
      t *= 1 - 0.45 * Math.max(0, clock(dx - 1, dy - 1, turn) - k);
      mix([204, 158, 82], Math.min(0.95, k * Math.max(0.3, Math.min(1, wear))));
      if (k > 0.75 && wear > 0.55) run = rr * 0.1 + Math.atan2(dy, dx) * 2;
    }
    mul(t);
    let light = 0, pane: RGB = GLASS[0];
    for (const [qx, qy, k, s] of wins) {
      const dx = (x - qx) / s, dy = (y - qy) / s, m = moon(dx, dy) * k;
      if (m > light) {
        const n = Math.round((dx - dy * 0.52) / 30), a = dx - dy * 0.52 - n * 30, row = Math.floor((dy + 50) / 19);
        light = m;
        pane = GLASS[mod(n * 2 + row * 3 + (a > 0 ? 1 : 0) + Math.floor(rnd(Math.round(qx), Math.round(qy), 611) * 5), 5)];
      }
    }
    const d = Math.abs(wander(x, y, 520, 250));
    px[i] = pack(r, g, b, 0);
    if (drift(px, i, x, y, at, NIGHT)) (wet = 1.1), (run = -1);
    if (d < 0.8) tint(px, i, [12, 32, 28], 0.95);
    else if (d < 1.8) shade(px, i, 0.76);
    // the light takes its colour from the pane, so what it falls on has to give it back
    if (light > 0) tint(px, i, [pane[0] * 0.42, pane[1] * 0.42, pane[2] * 0.42], Math.min(1, light) * 0.72);
    tint(px, i, [0, 0, 0], 0, Math.min(1, light * (0.9 + rough * 0.2) * wet) * 255);
    if (run >= 0) veins.push(i, run);
    if (dot > 0.9993) grain.push(x, y, rnd(x, y, 612) * 6.28);
  });
  return { ...toChunk(px, veins, grain), lamps: strung(X, Y, 520, 250, 12, 2) };
}

// ---------------- world 2: the oven, gingerbread on boiling caramel ----------------
const SUGAR = [[104, 92, 98], [134, 122, 124], [162, 150, 148], [200, 188, 180]], ICING = [178, 164, 152];
const DROPS = [[176, 36, 50], [42, 132, 74], [210, 150, 44], [70, 112, 186]];
/** a picture piped in icing in the middle of a biscuit */
function piped(x: number, y: number, n: number) {
  const a = Math.abs(x);
  if (n === 0) return crystal(x, y, 12);
  if (n === 1) {
    // a fir: three tiers and a stump
    for (const [top, h, w] of [[-12, 7, 5], [-6, 7, 7], [0, 8, 9]]) {
      const q = (y - top) / h;
      if (q >= 0 && q <= 1 && (Math.abs(a - q * w) < 0.8 || (q > 0.88 && a < w))) return 1;
    }
    return a < 1.6 && y > 8 && y < 11.5 ? 1 : 0;
  }
  if (n === 2) {
    // a five-pointed star
    const an = Math.atan2(x, -y), f = Math.abs(an / (Math.PI * 0.4) - Math.round(an / (Math.PI * 0.4))) * 2, R = 11 - f * 6.2;
    return Math.abs(Math.hypot(x, y) - R) < 0.85 ? 1 : 0;
  }
  // a candy cane
  if (y > -4) return Math.abs(x - 3) < 1.6 && y < 11 ? 1 : 0;
  return Math.abs(Math.hypot(x + 1.5, y + 4) - 4.5) < 1.6 ? 1 : 0;
}
function bakeOven(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), grain: number[] = [], X = cx * S, Y = cy * S, casts = castsNear(X, Y);
  const goneAt = (x: number, y: number) => gone0(x, y, casts);
  const at = (x: number, y: number) => {
    let v = heap(x, y, 530) - 0.14 - 0.9 * step(goneAt(x, y), -0.42, -0.12);
    for (const [kx, ky] of casts) v -= 0.8 * step(96 - Math.hypot(x - kx, y - ky), 0, 26);
    return v;
  };
  each(X, Y, (i, x, y) => {
    const dot = rnd(x, y, 620), gone = goneAt(x, y), soot = noise(x / 88, y / 70, 621) + 0.5 * noise(x / 27, y / 23, 622), crumb = noise(x / 3.2, y / 3, 623);
    let heat = 0, t = 1, solid = false;
    if (gone > 0) {
      // caramel: brittle has set on top of it in shards, the rest still boils
      const jx = noise(x / 17, y / 17, 624) * 8, jy = noise(x / 17, y / 17, 625) * 8;
      plate((x + jx) / 34, (y + jy) / 28, 626);
      const d = eD * 30 - crumb * 0.4, open = eId < 0.2 ? 0 : 0.5 + (eId - 0.2) * 1.8, pool = step(noise(x / 58, y / 50, 627), 0.06, 0.42), w = open * (1 + pool * 2.8) * step(gone, 0.01, 0.1), e = d - w;
      set([82, 42, 16]);
      t = 0.8 + eCell * 0.34 + noise(x / 12, y / 10, 628) * 0.34 + (dot - 0.5) * 0.08;
      if (w > 0.25 && e < 0) {
        heat = MOLTEN + 66 + 118 * step(-e, 0, 2.4);
        if (dot > 0.985) grain.push(x, y, rnd(x, y, 629) * 9);
      } else {
        if (open > 0) heat = 42 * Math.exp(-e / 4) * Math.min(1, w * 1.4);
        if (e < 1.2) t *= eLit > 0 ? 0.72 : 1.6;
        else if (e < 2.4 && eLit < 0) t *= 1.24;
        // set sugar is clear: a glint across each shard
        if (mod(x + y * 0.6 + eCell * 40, 31) < 1.6) t *= 1.3;
      }
      if (goneAt(x - 2, y - 3) < 0) t *= 0.45;
      mul(t);
    } else {
      slab(x, y, 216, 88, 62);
      const id = rnd(sKey, 0, 217), id2 = rnd(sKey, 1, 217), id3 = rnd(sKey, 2, 217), u = sU, v = sV, W = sW, H = sH, d = sD, side = Math.min(u, W - 1 - u) <= Math.min(v, H - 1 - v), along = side ? v : u;
      const cast = casts.find(([qx, qy]) => Math.hypot(x - qx, y - qy) < 83);
      if (cast) {
        // a peppermint as wide as a room, on a scalloped bed of icing
        const dx = x - cast[0], dy = y - cast[1], rr = Math.hypot(dx, dy), an = Math.atan2(dy, dx) + cast[2], lip = 76 + 4 * Math.abs(Math.sin(an * 11));
        if (rr < 62) {
          const q = mod((an * 7) / (Math.PI * 2) + rr * 0.0125, 1);
          set(q < 0.5 ? [128, 26, 36] : [172, 156, 146]);
          t = 0.94 + noise(x / 30, y / 30, 630) * 0.24 - (rr / 62) ** 6 * 0.3;
          if (Math.abs(q - 0.5) < 0.6 / Math.max(6, rr) || q < 0.6 / Math.max(6, rr)) t *= 0.8;
          if (rr < 7) set([172, 156, 146]);
          if (Math.abs(rr - 54) < 0.9 && mod(an * 3, 2) > 0.7) t *= 1.25;
        } else if (rr < 64) set([34, 14, 14]);
        else if (rr < lip) {
          set(ICING);
          t = rr > lip - 1.2 ? 0.66 : 0.88 + crumb * 0.1 + (dy < 0 ? 0.06 : 0);
          const n = Math.round((an * 20) / (Math.PI * 2)), a0 = (n * Math.PI * 2) / 20, bd = Math.hypot(rr * Math.cos(an) - 70 * Math.cos(a0), rr * Math.sin(an) - 70 * Math.sin(a0));
          if (bd < 2.7) { set(DROPS[mod(n, 4)]); t = bd > 1.9 ? 0.7 : 1.05; }
        } else { set([84, 48, 28]); t = 0.66; }
      } else if (d < 1) { set([26, 13, 12]); solid = true; }
      else if (id < 0.17 && W > 20 && H > 20) {
        // a waffle, some of its pockets full of what boils below
        const p = mod(u - 2, 9), q = mod(v - 2, 9), rib = p < 2 || q < 2 || d < 3, lit = noise(x / 66, y / 58, 221) + (id2 - 0.5) * 0.5;
        set([118, 74, 32]);
        t = rib ? (p === 0 || q === 0 ? 1.12 : 0.9) + crumb * 0.12 : 0.46;
        if (!rib && lit > -0.04 && p > 2 && q > 2) heat = MOLTEN + 34 + 60 * step(lit, -0.04, 0.4);
        else if (lit > 0.06) heat = 18;
        solid = true;
      } else if (id < 0.34) {
        // a bar of chocolate
        const nx = Math.max(1, Math.round((W - 4) / 14)), ny = Math.max(1, Math.round((H - 4) / 12)), a = (W - 4) / nx, c = (H - 4) / ny, p = mod(u - 2, a), q = mod(v - 2, c), m = Math.min(p, q, a - 1 - p, c - 1 - q);
        const white = id2 > 0.74;
        set(white ? [146, 128, 108] : [58, 32, 26]);
        t = 0.95 + (id3 - 0.5) * 0.2 + soot * 0.08;
        if (d < 2 || m < 0.8) t *= 0.62;
        else if (m < 2) t *= Math.min(p, q) < 2 ? 1.42 : 0.76;
      } else {
        // gingerbread, browner towards its edge, spiced, iced
        set([88 + id3 * 12, 50 + id3 * 7, 27]);
        t = 0.96 + (id - 0.6) * 0.3 + soot * 0.12 + crumb * 0.16 - Math.max(0, 6 - d) * 0.05;
        if (dot > 0.985) t *= 0.6;
        else if (dot < 0.012) t *= 1.35;
        if (d < 2) t *= sLit ? 1.3 : 0.7;
        const line = (q: number) => 4.6 + Math.sin(q * 0.72) * 1.3, a = Math.abs(d - line(along)), room = W > 24 && H > 24;
        let ice = room && id2 < 0.72 && a < 0.95 ? 1 : 0;
        const mx = u - (W - 1) / 2, my = v - (H - 1) / 2;
        if (W > 36 && H > 34 && id3 < 0.62) ice = Math.max(ice, piped(mx, my, Math.floor(id2 * 97) % 4));
        if (ice) { set(id3 > 0.5 && id2 > 0.5 && a < 0.95 ? [170, 60, 62] : ICING); t = 0.94 + crumb * 0.12; }
        else if (room && id2 < 0.72 && Math.abs(d - 1 - line(along)) < 0.9 && sLit) t *= 0.72;
        // sweets pressed into the corners
        if (room && id2 >= 0.5) {
          const kx = Math.min(u, W - 1 - u) - 8, ky = Math.min(v, H - 1 - v) - 8, q = Math.hypot(kx, ky);
          if (q < 3.2) { set(DROPS[Math.floor(id3 * 53) % 4]); t = q > 2.3 ? 0.62 : u % 2 && kx + ky < -1 ? 1.5 : 1; }
        }
      }
      // where the caramel has eaten it: burnt, with a pale bite along the rim
      const edge = -gone;
      if (edge < 0.12) {
        const k = 1 - edge / 0.12;
        t *= 1 - 0.46 * k;
        heat = Math.max(heat, 26 * k * k);
        if (goneAt(x + 1.3, y + 1.8) > 0) mix([150, 96, 50], 0.35);
        else if (goneAt(x - 1.3, y - 1.8) > 0) mix([196, 140, 76], 0.5);
      }
      mul(t);
    }
    px[i] = pack(r, g, b, heat);
    // icing sugar, sifted over the lot
    if (gone <= 0 && heat < 24 && !solid) drift(px, i, x, y, at, SUGAR);
  });
  return toChunk(px, [], grain);
}

// ---------------- world 3: the rink, green ice with everything that went through it ----------------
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
const BANK = [[56, 84, 98], [76, 110, 122], [100, 138, 148], [156, 186, 192]];
function bakeRink(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S;
  const rinks = marks(rinkAt, X, Y, 560, 420, 96), near = spots(X, Y, 88, 540, 0.62, 20), stars = spots(X, Y, 132, 640, 0.6, 46), loops = spots(X, Y, 96, 650, 0.8, 74);
  const at = (x: number, y: number) => {
    let v = heap(x, y, 645) - 0.14;
    for (const [kx, ky] of rinks) v -= 0.8 * step(104 - Math.hypot(x - kx, y - ky), 0, 24);
    return v;
  };
  each(X, Y, (i, x, y) => {
    const dot = rnd(x, y, 641), big = noise(x / 190, y / 150, 642) + 0.5 * noise(x / 66, y / 56, 643), thin = step(noise(x / 140, y / 120, 644), -0.1, 0.45);
    const t = 0.5 + big * 0.62;
    let gloss = 160, add = 0, vein = -1;
    r = 7 + 9 * t;
    g = 32 + 30 * t + 13 * thin;
    b = 38 + 27 * t;
    // cords and presents, a hand's breadth down
    if (Math.abs(wander(x, y, 550, 230)) < 1) mix([6, 30, 30], 0.6);
    for (const [sx, sy, n] of near) {
      const f = n % 5 < 3 ? present : ball, q = f(x - sx, y - sy, n);
      if (q) mix([q[0][0] * 0.74, q[0][1] * 0.8 + 10, q[0][2] * 0.84 + 12], 0.72);
      else if (f(x - sx - 3, y - sy - 3, n)) mul(0.62);
    }
    // great crystals grown in the ice, light running through their arms
    for (const [sx, sy, n] of stars) {
      const R = 20 + (n % 21), a = (n % 11) * 0.095, dx = x - sx, dy = y - sy, k = crystal(dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a), R);
      if (!k) continue;
      add = Math.max(add, k * (0.5 - 0.22 * (Math.hypot(dx, dy) / R)));
      if (n % 3 === 0) vein = Math.hypot(dx, dy) * 0.1 + n;
    }
    // one long break here and there
    const jx = noise(x / 26, y / 26, 646) * 9 + noise(x / 6, y / 6, 647) * 2, jy = noise(x / 26, y / 26, 648) * 9 + noise(x / 6, y / 6, 649) * 2;
    plate((x + jx) / 170, (y + jy) / 140, 10);
    if (eId > 0.62) {
      const d = eD * 150, w = 0.3 + (eId - 0.62) * 2.2;
      if (d < w) { mul(0.36); vein = eId * 40; add = 0; } else if (d < w + 1) add = Math.max(add, eLit > 0 ? 0.26 : 0.5);
    }
    // what the skates have left: circles, and circles met by circles
    for (const [sx, sy, n] of loops) {
      const R = 16 + (n % 44), dx = x - sx, dy = y - sy, a = Math.atan2(dy, dx) + n, from = mod(a, Math.PI * 2) / (Math.PI * 2);
      const d1 = Math.abs(Math.hypot(dx, dy) - R), q = R * 0.72, d2 = n & 1 ? Math.abs(Math.hypot(dx - (R + q) * Math.cos(n), dy - (R + q) * Math.sin(n)) - q) : 9;
      const fade = 0.5 + noise(x / 14, y / 14, 651);
      if (d1 < 0.5 && from < 0.82) add = Math.max(add, 0.3 * fade);
      else if (d2 < 0.5 && Math.hypot(dx, dy) < R * 2.44) add = Math.max(add, 0.24 * fade);
      if (Math.abs(d1 - 2.4) < 0.5 && from > 0.1 && from < 0.5) add = Math.max(add, 0.17 * fade);
    }
    for (const [kx, ky, turn] of rinks) {
      const dx = x - kx, dy = y - ky, rr = Math.hypot(dx, dy);
      if (rr > 92) continue;
      const a = Math.atan2(dy, dx) + turn;
      if (rr > 82) {
        // the barrier round the rink, striped like candy and capped with snow
        set(mod((a * 18) / Math.PI + rr * 0.14, 2) < 1 ? [138, 34, 46] : [168, 166, 160]);
        mul(rr > 90.5 || rr < 83.5 ? 0.6 : dy < 0 === rr > 87 ? 1.08 : 0.88);
        add = 0;
        vein = -1;
        gloss = 60;
      } else {
        mix([22, 74, 76], 0.45);
        const k = crystal(dx * Math.cos(turn) + dy * Math.sin(turn), dy * Math.cos(turn) - dx * Math.sin(turn), 62);
        add = Math.max(add * 0.6, k * 0.7, ln(rr - 72, 0.6) * 0.5, ln(rr - 18, 0.5) * 0.5);
        if (k > 0.7) vein = 40 + rr * 0.09;
      }
    }
    mix([172, 224, 214], add * 0.7);
    px[i] = pack(r, g, b, gloss);
    if (drift(px, i, x, y, at, BANK, 28)) vein = -1;
    if (vein >= 0) veins.push(i, vein + x * 0.045 + y * 0.03);
    if (dot > 0.999) grain.push(x, y, rnd(x, y, 652) * 6.28);
  });
  const l = strung(X, Y, 550, 230, 14, 0), lamps: number[] = [];
  // the ones under a bank are gone from sight
  for (let q = 0; q < l.length; q += 3) if (l[q] >= X && l[q + 1] >= Y && l[q] < X + S && l[q + 1] < Y + S && px[(l[q + 1] - Y) * S + l[q] - X] >>> 24 >= 40) lamps.push(l[q], l[q + 1], l[q + 2]);
  return { ...toChunk(px, veins, grain), lamps };
}

// ---------------- world 4: the last floor, presents fitted to one another ----------------
/** paper, its pattern, ribbon */
const PAPER = [
  [[82, 18, 32], [112, 34, 44], [190, 146, 74]], [[14, 54, 42], [26, 78, 56], [178, 48, 58]], [[26, 30, 74], [44, 52, 108], [182, 178, 190]],
  [[58, 22, 62], [86, 40, 88], [196, 152, 80]], [[104, 74, 34], [134, 98, 48], [146, 30, 44]], [[104, 98, 104], [130, 122, 124], [150, 34, 48]],
];
/** which cell of its piece carries the bow, and in which directions the ribbon runs from this one */
function ribbon(ci: number, cj: number, me: number) {
  const on = (a: number, c: number) => piece(ci + a, cj + c) === me;
  let bi = ci, bj = cj, most = -1;
  for (let c = -3; c <= 3; c++)
    for (let a = -3; a <= 3; a++) {
      if (!on(a, c)) continue;
      const deg = (on(a - 1, c) || on(a + 1, c) ? 2 : 0) + (on(a, c - 1) || on(a, c + 1) ? 2 : 0) + (on(a - 1, c) && on(a + 1, c) ? 1 : 0) + (on(a, c - 1) && on(a, c + 1) ? 1 : 0);
      if (deg > most) (most = deg), (bi = ci + a), (bj = cj + c);
    }
  return { bow: bi === ci && bj === cj, across: on(-1, 0) || on(1, 0), down: on(0, -1) || on(0, 1) };
}
/** a pattern printed on the paper: 0..1 */
function print(kind: number, x: number, y: number) {
  if (kind === 1) return mod(x + y, 8) < 4 ? 1 : 0;
  if (kind === 2) return Math.hypot(mod(x + (Math.floor(y / 6) & 1) * 4, 8) - 3.5, mod(y, 6) - 2.5) < 1.5 ? 1 : 0;
  if (kind === 3) return (mod(x, 9) < 3 ? 0.55 : 0) + (mod(y, 9) < 3 ? 0.55 : 0);
  if (kind === 4) return crystal(mod(x + (Math.floor(y / 13) & 1) * 6, 13) - 6, mod(y, 13) - 6, 5) * 1.2;
  if (kind === 5) return mod(y + Math.abs(mod(x, 10) - 5), 7) < 2 ? 1 : 0;
  return 0;
}
function bakePresents(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S, seals = marks(sealAt, X, Y, 760, 600, SEAL);
  const cells = new Map<number, ReturnType<typeof ribbon>>(), at = (x: number, y: number) => heap(x, y, 665) - 0.3 - 0.9 * step(130 - Math.hypot(x, y), 0, 30);
  each(X, Y, (i, x, y) => {
    const dot = rnd(x, y, 420), ci = Math.floor(x / C), cj = Math.floor(y / C), u = x - ci * C, v = y - cj * C, me = piece(ci, cj);
    let d = 99, lit = 0;
    const sx = u < C / 2 ? -1 : 1, sy = v < C / 2 ? -1 : 1, du = sx < 0 ? u : C - 1 - u, dv = sy < 0 ? v : C - 1 - v, ex = piece(ci + sx, cj) !== me, ey = piece(ci, cj + sy) !== me;
    if (ex) (d = du), (lit = sx < 0 ? 1 : 0);
    if (ey && dv < d) (d = dv), (lit = sy < 0 ? 1 : 0);
    if (!ex && !ey && piece(ci + sx, cj + sy) !== me && Math.max(du, dv) < d) (d = Math.max(du, dv)), (lit = sx + sy < 0 ? 1 : 0);
    const seal0 = seals.find(([kx, ky]) => Math.hypot(x - kx, y - ky) <= SEAL), id = rnd(me, 0, 421), fine = noise(x / 6, y / 6, 424), cloud = noise(x / 150, y / 130, 422) + 0.5 * noise(x / 52, y / 47, 423);
    if (id < 0.05 && Math.hypot(x, y) > 120) {
      // one has been taken away already: night below
      const neb = Math.max(0, noise(x / 46, y / 40, 425) + 0.35 * noise(x / 15, y / 15, 426));
      set([6 + neb * 46, 6 + neb * 26, 16 + neb * 74]);
      let a = 0;
      if (dot > 0.985) { const s = (dot - 0.985) * 66; r += 170 * s; g += 165 * s; b += 190 * s; a = 90 * s; }
      if (d < 1) set([122, 90, 44]);
      else if (d < 5 && lit) mul(0.35 + d * 0.13);
      px[i] = pack(r, g, b, a);
      if (dot > 0.9975 && d > 4) grain.push(x, y, rnd(x, y, 427) * 6.28);
      return;
    }
    let t = 0.72 + cloud * 0.2 + fine * 0.05, gloss = 130 + cloud * 50, run = -1;
    if (seal0) {
      // the great seal is the lid of the largest of them all
      const ax = x - seal0[0], ay = y - seal0[1], cs = Math.cos(seal0[2]), sn = Math.sin(seal0[2]), rr = Math.hypot(ax, ay), k = seal(ax * cs + ay * sn, ay * cs - ax * sn);
      set(rr > 72 ? [18, 58, 46] : [76, 18, 32]);
      if (rr <= 72 && print(4, x, y)) mix([102, 34, 46], 0.7);
      t = 0.78 + cloud * 0.2;
      t *= 1 - 0.45 * Math.max(0, seal((ax - 1) * cs + (ay - 1) * sn, (ay - 1) * cs - (ax - 1) * sn) - k);
      if (rr > SEAL - 1.2) t *= 0.5;
      mul(t);
      mix([210, 158, 74], k * 0.92);
      if (k > 0.7) run = rr * 0.07 + Math.atan2(ay, ax) * 2;
    } else {
      const [paper, ink, tie] = PAPER[Math.floor(rnd(me, 1, 421) * 6)], key = (ci - Math.floor(X / C)) * 16 + cj - Math.floor(Y / C);
      let q = cells.get(key);
      if (!q) cells.set(key, (q = ribbon(ci, cj, me)));
      set(paper);
      t *= 0.88 + rnd(me, 2, 421) * 0.3;
      mix(ink, Math.min(1, print(Math.floor(rnd(me, 3, 421) * 6), x, y)) * 0.8);
      const m = (C - 1) / 2, hu = Math.abs(u - m), hv = Math.abs(v - m), on = (q.across && hv < 2.1) || (q.down && hu < 2.1), by = (q.across && Math.abs(hv - 2.6) < 0.6) || (q.down && Math.abs(hu - 2.6) < 0.6);
      if (on) { set(tie); t *= q.across && hv < 0.6 ? 1.12 : q.down && hu < 0.6 ? 1.12 : 0.92; gloss += 60; }
      else if (by) t *= 0.66;
      if (q.bow) {
        // two loops, a knot and two tails
        const bx = Math.abs(u - m), dy = v - m, loop = Math.hypot((bx - 5) / 1.25, dy + 1.6 + bx * 0.1), tail = Math.abs(bx - 1 - (dy - 1) * 0.75);
        if (loop < 3.9) { set(tie); t = loop < 2 ? 0.52 : dy < -1.6 ? 1.12 : 0.88; }
        else if (dy > 1 && dy < 7.6 && tail < 1.3) { set(tie); t = 0.84; }
        else if (loop < 5.2 && dy > 0) t *= 0.72;
        if (bx < 2 && Math.abs(dy) < 2) { set(tie); t = dy < 0 ? 1.2 : 0.96; }
      }
      if (d < 1) { t *= 0.3; gloss = 20; }
      else if (d < 2) t *= lit ? 1.5 : 0.66;
      else if (d < 3 && lit) t *= 1.14;
      mul(t);
      if (on && dot > 0.9975) grain.push(x, y, rnd(x, y, 436) * 6.28);
    }
    px[i] = pack(r, g, b, Math.max(0, Math.min(255, gloss)));
    if (!seal0 && drift(px, i, x, y, at, NIGHT, 40)) run = -1;
    if (run >= 0) veins.push(i, run);
  });
  return toChunk(px, veins, grain);
}

// ---------------- all of them, held back ----------------
/**
 * A floor is what the fight is seen against. What is bright in it comes down much further than what is dark, so
 * nothing on the ground is as light as a bullet; the patterns are told apart by hue instead, which is made fuller
 * for it, and greys lean towards the colour of the place, or they would only look dirty.
 */
export function rest(bake: (cx: number, cy: number) => Chunk, level: number, full: number, lean: RGB) {
  const curve = Float32Array.from({ length: 256 }, (_, y) => level * Math.pow(y / 60, 0.56));
  return (cx: number, cy: number) => {
    const c = bake(cx, cy), px = c.px;
    for (let i = 0; i < px.length; i++) {
      const p = px[i], a = (p >> 16) & 255, d = (p >> 8) & 255, e = p & 255, y = 0.3 * a + 0.59 * d + 0.11 * e;
      if (y < 1) continue;
      const k = curve[y | 0], m = Math.max(a, d, e), grey = 1 - Math.min(1, ((m - Math.min(a, d, e)) / m) * 2.2), q = (v: number, n: number) => Math.min(255, k * Math.max(0, 1 + (v / y - 1) * full) * (1 + (lean[n] - 1) * grey));
      px[i] = pack(q(a, 0), q(d, 1), q(e, 2), p >>> 24);
    }
    return c;
  };
}

/** by world id */
export const festive: Record<number, (cx: number, cy: number) => Chunk> = {
  1: rest(bakeNave, 32, 1.22, [1.04, 0.94, 1.3]),
  2: rest(bakeOven, 35, 1.18, [1.38, 0.88, 0.78]),
  3: rest(bakeRink, 33, 1.12, [0.78, 1.06, 1.26]),
  4: rest(bakePresents, 34, 1.2, [1.16, 0.93, 1.06]),
};
