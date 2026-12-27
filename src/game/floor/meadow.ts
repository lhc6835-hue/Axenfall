// The open country where the legend begins: rolling grass in the morning sun, a cart road with a brook running beside it,
// fields of young wheat, and flowers wherever nobody has walked.
import { S, ln, noise, pack, rnd, step, toChunk, wander, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const GRASS: RGB[] = [[40, 110, 66], [54, 134, 68], [76, 156, 68], [106, 178, 70], [146, 200, 80]];
const EARTH: RGB[] = [[104, 72, 46], [128, 90, 56], [150, 110, 68], [172, 132, 84]];
const WATER: RGB[] = [[26, 92, 128], [36, 118, 152], [60, 150, 176], [120, 196, 204]];
const STONE: RGB[] = [[84, 92, 104], [118, 126, 136], [156, 162, 166], [194, 196, 190]];
const ROAD = 1801, BROOK = 1811;
/** how wide the road and the brook are (from their middles) */
const ROAD_W = 13, BROOK_W = 10;

const roadAt = (x: number, y: number) => Math.abs(wander(x, y, ROAD, 400));
const brookAt = (x: number, y: number) => Math.abs(wander(x, y, BROOK, 520));
const raw = (x: number, y: number, seed: number, s: number) => noise(x / s, y / (s * 0.8), seed) + 0.12 * noise(x / (s * 0.3), y / (s * 0.3), seed + 1);
/** the bridge that belongs to this spot: walked to from wherever one stands, so that every square finds the same one */
function bridgeAt(x: number, y: number) {
  let u = x, v = y, det = 0, a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < 9; i++) {
    const r = raw(u, v, ROAD, 400), q = raw(u, v, BROOK, 520);
    a = raw(u + 1, v, ROAD, 400) - r; b = raw(u, v + 1, ROAD, 400) - r; c = raw(u + 1, v, BROOK, 520) - q; d = raw(u, v + 1, BROOK, 520) - q;
    det = a * d - b * c;
    if (Math.abs(det) < 1e-9) return null;
    const mx = (r * d - q * b) / det, my = (q * a - r * c) / det, m = Math.min(1, 24 / (Math.hypot(mx, my) || 1));
    u -= mx * m; v -= my * m;
  }
  const g = Math.hypot(a, b), h = Math.hypot(c, d), sin = Math.abs(det) / (g * h);
  if (Math.hypot(u - x, v - y) > 46 || sin < 0.55 || Math.abs(raw(u, v, ROAD, 400)) > 1e-3) return null;
  return { x: u, y: v, c: -b / g, s: a / g, l: Math.min(30, BROOK_W / sin) + 8 };
}
/** 0..1: how much of a wheat field this is; the fields have straight-ish hedged sides */
const FIELD_W = 300, FIELD_H = 230;
const plots = new Map<string, boolean>();
/** a plot that road and brook leave only scraps of is not worth sowing */
function cutUp(i: number, j: number) {
  const k = `${i},${j}`;
  let bad = plots.get(k);
  if (bad === undefined) {
    let n = 0;
    for (let b = 0; b < 5; b++) for (let a = 0; a < 6; a++) { const x = (i + 0.2 + a * 0.12) * FIELD_W, y = (j + 0.2 + b * 0.15) * FIELD_H; if (roadAt(x, y) < ROAD_W + 8 || brookAt(x, y) < BROOK_W + 14) n++; }
    plots.set(k, (bad = n > 5));
  }
  return bad;
}
function fieldAt(x: number, y: number) {
  const wx = x + noise(x / 60, y / 60, 1821) * 9, wy = y + noise(x / 60, y / 60, 1822) * 9, i = Math.floor(wx / FIELD_W), j = Math.floor(wy / FIELD_H);
  if (rnd(i, j, 1823) > 0.36 || (i === 0 && j === 0) || (i === -1 && j === -1)) return null;
  const u = wx - i * FIELD_W, v = wy - j * FIELD_H, x0 = 40 + rnd(i, j, 1824) * 40, y0 = 36 + rnd(i, j, 1825) * 30, x1 = FIELD_W - 40 - rnd(i, j, 1826) * 50, y1 = FIELD_H - 36 - rnd(i, j, 1827) * 34;
  if (cutUp(i, j)) return null;
  const d = Math.min(u - x0, x1 - u, v - y0, y1 - v);
  return d < -5 ? null : { d, u: u - x0, v: v - y0, across: rnd(i, j, 1828) > 0.5 };
}

// ---------------- what grows: small pictures, one letter a pixel ----------------
const HUES: Record<string, RGB> = {
  d: [24, 74, 52], g: [44, 116, 60], l: [96, 164, 72], L: [142, 194, 84], w: [246, 246, 236], y: [250, 206, 72], r: [226, 74, 62], R: [168, 40, 50],
  b: [104, 142, 238], B: [66, 92, 190], p: [236, 150, 196], v: [166, 116, 220], s: [16, 58, 46], o: [240, 150, 60], c: [214, 222, 216], n: [112, 82, 54],
};
const SHAPES: Record<string, string[]> = {
  tuft: ['l...l', '.l.g.', 'g.lg.', '.ggd.'],
  tuft2: ['..L..', 'l.l.g', 'gll.g', '.ggd.'],
  tuft3: ['l..', '.lg', '.gd'],
  tall: ['.L...l', '.l..l.', 'L.l.g.', '.lglg.', '.ggdg.', '..dds.'],
  daisy: ['.w.', 'wyw', '.ws'],
  daisy2: ['.w.w.', 'wywyw', '.wsw.', '.wyw.', '..w.s'],
  poppy: ['.rr.', 'rrRr', 'rRrr', '.rRs', '..g.'],
  poppy2: ['rr...', 'rR.rr', '.g.rR', '.gdg.'],
  corn: ['b.b', '.B.', 'b.b', '.gs'],
  butter: ['yy', 'yo', '.s'],
  lilac: ['.v.', 'vpv', '.v.', '.g.', 'lgs'],
  clover: ['.ll..', 'llgll', '.lgl.', '..d..'],
  mush: ['.rr.', 'rwrr', '.cc.', '.cs.'],
};
const stamps = Object.fromEntries(Object.entries(SHAPES).map(([k, rows]) => [k, rows.flatMap((r, v) => [...r].map((c, u) => (c === '.' ? null : { u, v, c: HUES[c] }))).filter((q) => q !== null) as { u: number; v: number; c: RGB }[]]));

function soil(wx: number, wy: number): [RGB, number] {
  // the lie of the land: broad light and dark, with the edges of each tone broken up like brushwork
  const roll = noise(wx / 150, wy / 110, 1802) * 1.5 + noise(wx / 46, wy / 34, 1803) * 0.7 + noise(wx / 12, wy / 8, 1804) * 0.34, fine = (rnd(wx, wy, 1805) - 0.5) * 0.34;
  let t = Math.max(0, Math.min(3.98, 1.75 + roll * 1.9 + fine));
  const f = fieldAt(wx, wy), rd = roadAt(wx, wy) + noise(wx / 9, wy / 9, 1806) * 4, br = brookAt(wx, wy) + noise(wx / 14, wy / 14, 1807) * 3;
  // blades: every pixel leans on the ones below it
  const blade = noise(wx / 2.1, wy / 5.5, 1808);
  t += blade > 0.2 ? 0.5 : blade < -0.28 ? -0.45 : 0;
  t = Math.max(0, Math.min(3.98, t));
  const i = Math.floor(t);
  let c = mix3(GRASS[i], GRASS[i + 1], Math.round((t - i) * 3) / 3), a = 255;
  if (f && br > BROOK_W + 12 && rd > ROAD_W + 6) {
    // rows of young wheat between ditches
    const s = f.across ? f.u : f.v, q = f.across ? f.v : f.u, row = ((s % 9) + 9) % 9, ear = rnd(Math.floor(q / 2), Math.floor(s / 9), 1830), sway = noise(wx / 40, wy / 40, 1831);
    if (f.d < 0) c = mix3(EARTH[0], GRASS[0], 0.45);
    else if (f.d < 2.4) c = mix3(EARTH[1], GRASS[1], 0.35);
    else if (row < 2) c = row < 1 ? [98, 78, 42] : [122, 98, 50];
    else {
      // the ears lie like braids: grain by grain to either side of the stalk
      const o = Math.abs(row - 5), g = (((Math.floor(q) + Math.floor(o) + Math.floor(rnd(Math.floor(s / 9), 3, 1832) * 4)) % 4) + 4) % 4;
      c = o < 0.8 ? [168, 122, 44] : g === 0 ? [122, 96, 44] : g === 1 ? [252, 222, 128] : g === 2 ? [236, 190, 84] : [204, 154, 62];
      if (ear > 0.9 && o < 2) c = [255, 238, 168];
      c = mix3(c, sway > 0 ? [255, 236, 150] : [134, 128, 52], Math.min(0.34, Math.abs(sway) * 0.8));
    }
  }
  if (rd < ROAD_W + 3) {
    // two ruts, trodden earth, a fringe of grass down the middle
    const rut = Math.abs(Math.abs(wander(wx, wy, ROAD, 400)) - 6.4), k = 1.5 + noise(wx / 20, wy / 16, 1809) * 1.8 + (rnd(wx, wy, 1810) - 0.5) * 0.5 - ln(rut, 1.7) * 1.25, q = Math.max(0, Math.min(2.98, k)), n = Math.floor(q);
    const e = mix3(EARTH[n], EARTH[n + 1], Math.round((q - n) * 2) / 2);
    if (rd < ROAD_W) c = Math.abs(wander(wx, wy, ROAD, 400)) < 2.6 && noise(wx / 7, wy / 7, 1812) > -0.05 ? mix3(c, e, 0.35) : e;
    else c = mix3(c, EARTH[0], 0.55);
  }
  if (br < BROOK_W + 6) {
    if (br < BROOK_W) {
      const deep = step(BROOK_W - br, 0, 8), q = Math.max(0, Math.min(2.98, 2.6 - deep * 2.3 + noise(wx / 9, wy / 6, 1813) * 0.8)), n = Math.floor(q);
      c = mix3(WATER[n], WATER[n + 1], Math.round((q - n) * 3) / 3);
      // the bed shows through where it is shallow
      if (rnd(Math.floor(wx / 3), Math.floor(wy / 2), 1814) > 0.86) c = mix3(c, STONE[2], 0.2);
      a = 20 + Math.round(deep * 90);
      if (br > BROOK_W - 1.5) { c = mix3(c, [214, 240, 232], 0.55); }
    } else if (rd > ROAD_W) c = br < BROOK_W + 2 ? mix3(EARTH[1], STONE[1], 0.3) : br < BROOK_W + 3.4 ? [30, 78, 52] : mix3(c, [120, 180, 84], 0.3);
  }
  // a bridge of planks carries the road over; where the two only run into each other, the carts splash through
  const deck = rd < 34 && br < 34 ? bridgeAt(wx, wy) : null;
  if (deck) {
    const u = (wx - deck.x) * deck.c + (wy - deck.y) * deck.s, w = Math.abs((wy - deck.y) * deck.c - (wx - deck.x) * deck.s), l = Math.abs(u) - deck.l, post = l > -4 && w > ROAD_W - 1.5;
    if (l < 0 && w < ROAD_W + 2) {
      const n = Math.floor((u + 90) / 5), f = u + 90 - n * 5, v = rnd(n, 7, 1833 + Math.round(deck.x));
      a = 255;
      if (post) c = w > ROAD_W + 1 || l > -1 ? [48, 32, 32] : [206, 158, 98];
      else if (w > ROAD_W - 1) c = w > ROAD_W + 1 ? [48, 32, 32] : w > ROAD_W ? [122, 84, 54] : [172, 126, 78];
      else if (f < 1 || l > -1) c = [66, 44, 38];
      else {
        c = mix3([142, 98, 60], [186, 138, 86], v);
        if (f < 2) c = mix3(c, [228, 186, 126], 0.5);
        if (rnd(Math.floor(w / 3), n, 1834) > 0.86) c = mix3(c, [104, 70, 46], 0.45);
        if (w > ROAD_W - 5 && w < ROAD_W - 3.8 && f > 2 && f < 3.2) c = [74, 62, 66];
      }
    } else if (l < 2 && w < ROAD_W + 4 && br > BROOK_W) c = mix3(c, [16, 40, 36], 0.4);
    else if (br < BROOK_W && w < ROAD_W + 7 && (wy - deck.y) * deck.c - (wx - deck.x) * deck.s > 0) { c = mix3(c, [14, 42, 70], 0.55); a = Math.max(a, 150); }
  }
  return [c, a];
}

/** what stands on a spot, if anything: laid out in cells so that neighbouring squares agree */
const CELL = 7;
function growth(i: number, j: number): { name: string; x: number; y: number } | null {
  const x = i * CELL + Math.floor(rnd(i, j, 1840) * CELL), y = j * CELL + Math.floor(rnd(i, j, 1841) * CELL), q = rnd(i, j, 1842);
  const rd = roadAt(x, y), br = brookAt(x, y);
  if (rd < ROAD_W + 2 || br < BROOK_W + 2) return null;
  const f = fieldAt(x, y);
  if (f && f.d > -4) return null;
  // flowers keep company: each kind has its own drifts
  const m = noise(x / 58, y / 48, 1843), n = noise(x / 52, y / 60, 1844), o = noise(x / 70, y / 56, 1845);
  if (br < BROOK_W + 9 && q < 0.5) return { name: q < 0.2 ? 'lilac' : 'tall', x, y };
  if (m > 0.2 && q < 0.44) return { name: q < 0.14 ? 'daisy2' : 'daisy', x, y };
  if (n > 0.24 && q < 0.4) return { name: q < 0.2 ? 'poppy' : 'poppy2', x, y };
  if (o > 0.25 && q < 0.42) return { name: q < 0.2 ? 'corn' : 'butter', x, y };
  if (m < -0.3 && q < 0.3) return { name: 'clover', x, y };
  if (q > 0.996) return { name: 'mush', x, y };
  return q < 0.5 ? { name: q < 0.14 ? 'tuft' : q < 0.28 ? 'tuft2' : q < 0.42 ? 'tuft3' : 'tall', x, y } : null;
}

export function bakeMeadow(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, veins: number[] = [], grain: number[] = [];
  const put = (x: number, y: number, c: RGB, k = 1) => {
    const u = x - X, v = y - Y;
    if (u < 0 || v < 0 || u >= S || v >= S) return;
    const o = px[v * S + u];
    if (o >>> 24 < 200) return;
    px[v * S + u] = pack(((o >> 16) & 255) * (1 - k) + c[0] * k, ((o >> 8) & 255) * (1 - k) + c[1] * k, (o & 255) * (1 - k) + c[2] * k, 255);
  };
  for (let v = 0; v < S; v++)
    for (let u = 0; u < S; u++) {
      const [c, a] = soil(X + u, Y + v);
      px[v * S + u] = pack(c[0], c[1], c[2], a);
      if (a < 128 && rnd(X + u, Y + v, 1815) > 0.985) grain.push(X + u, Y + v, rnd(X + u, Y + v, 1816) * 6.28);
    }
  for (let j = Math.floor(Y / CELL) - 1; j <= (Y + S) / CELL; j++)
    for (let i = Math.floor(X / CELL) - 1; i <= (X + S) / CELL; i++) {
      const s = growth(i, j);
      if (!s) continue;
      const flip = rnd(i, j, 1846) > 0.5, w = SHAPES[s.name][0].length, h = SHAPES[s.name].length;
      // each stands in its own small shade
      for (let q = 0; q < w; q++) put(s.x + q + 1, s.y + h, [14, 54, 44], 0.42);
      for (const p of stamps[s.name]) put(s.x + (flip ? w - 1 - p.u : p.u), s.y + p.v, p.c);
      if (s.name === 'daisy2' && rnd(i, j, 1847) > 0.6) grain.push(s.x + 1, s.y + 1, rnd(i, j, 1848) * 6.28);
    }
  // stones: along the road and the brook, and the odd one in the grass
  const G = 13;
  for (let j = Math.floor(Y / G) - 1; j <= (Y + S) / G; j++)
    for (let i = Math.floor(X / G) - 1; i <= (X + S) / G; i++) {
      const x = i * G + rnd(i, j, 1850) * G, y = j * G + rnd(i, j, 1851) * G, rd = roadAt(x, y), br = brookAt(x, y), side = (rd > ROAD_W - 3 && rd < ROAD_W + 5) || (br > BROOK_W - 1 && br < BROOK_W + 5);
      if (rnd(i, j, 1852) > (side ? 0.62 : 0.03)) continue;
      if (rd < 34 && br < 34) { const d = bridgeAt(x, y); if (d && Math.hypot(x - d.x, y - d.y) < d.l + 8) continue; }
      const rx = 1.8 + rnd(i, j, 1853) * (side ? 2.4 : 3.4), ry = rx * 0.72;
      for (let b = -5; b <= 6; b++)
        for (let a = -6; a <= 7; a++) {
          const qx = Math.floor(x) + a, qy = Math.floor(y) + b, d = Math.hypot((qx - x) / rx, (qy - y) / ry), sh = Math.hypot((qx - x - 1) / rx, (qy - y - 1.6) / ry);
          if (d < 1) put(qx, qy, STONE[b < -ry * 0.25 ? 3 : b < ry * 0.3 ? 2 : 1]);
          else if (sh < 1.05) put(qx, qy, [16, 50, 44], 0.5);
        }
    }
  return toChunk(px, veins, grain);
}
