// The block factory hangs over a neon city: great falling pieces fitted together, some of them steel, some of them
// smoked glass with the streets far below, belts that run on for ever, and pictures set in coloured glass.
import { ln, noise, pack, rnd, S, toChunk, type Chunk } from './common';
import { piece } from './throne';

/** what the top 8 bits of a pixel mean here: 0 plain, 1..127 glass (how clear), 128..255 its own light */
const GLASS = (k: number) => Math.max(1, Math.min(127, k * 127));
const GLOW = (k: number) => 128 + Math.max(0, Math.min(127, k * 127));

const C = 32;
type RGB = [number, number, number];
const HUE: RGB[] = [[52, 214, 255], [255, 74, 168], [160, 96, 255], [255, 170, 60], [84, 124, 255], [64, 236, 170]];

/** is there a belt along this row (or column) of squares, and which way it runs: 0 none, 1, -1. Never two close together */
export function beltAt(i: number, down: number) {
  const n = Math.floor(i / 6), at = n * 6 + 1 + Math.floor(rnd(n, down, 740) * 4);
  if (i !== at || (i > -4 && i < 3) || rnd(n, down, 742) > 0.8) return 0;
  return rnd(n, down, 741) > 0.5 ? 1 : -1;
}

// ---------------- the city below ----------------
export const CITY = 512;
const AVE = [0, 58, 104, 170, 226, 262, 334, 388, 440], ROW = [0, 50, 112, 154, 218, 280, 322, 396, 456];
/** the city seen from high above: colour in the low 24 bits, and for its traffic a phase in the top 8 */
export function bakeCity() {
  const d = new Uint32Array(CITY * CITY);
  const put = (x: number, y: number, r: number, g: number, b: number, a = 0) => { d[(y & 511) * CITY + (x & 511)] = pack(r, g, b, a); };
  const fog = (x: number, y: number) => 0.5 + noise(x / 128, y / 128, 760, 4) + 0.4 * noise(x / 64, y / 64, 761, 8);
  for (let y = 0; y < CITY; y++)
    for (let x = 0; x < CITY; x++) {
      const f = Math.max(0, Math.min(1, fog(x, y)));
      put(x, y, 14 + 40 * f, 10 + 18 * (1 - f), 36 + 26 * f);
    }
  // streets with traffic on them
  const road = (at: number, down: boolean, n: number) => {
    const wide = n % 3 === 0 ? 4 : 2, [r, g, b] = n % 3 === 0 ? [255, 92, 180] : n % 2 ? [70, 210, 255] : [255, 170, 84];
    for (let u = 0; u < CITY; u++)
      for (let q = -wide - 5; q <= wide + 5; q++) {
        const far = Math.abs(q) - wide, on = far <= 0 && (wide === 2 ? q === -1 || q === 1 : q === -3 || q === 3 || q === 0);
        const x = down ? at + q : u, y = down ? u : at + q, way = q < 0 ? 1 : -1;
        if (on) put(x, y, r * 0.86, g * 0.86, b * 0.86, ((way * u * 4 + n * 37) & 255) || 1);
        else if (far <= 0) put(x, y, 18 + r * 0.2, 12 + g * 0.18, 34 + b * 0.2);
        else { const k = 0.2 - far * 0.036; put(x, y, 14 + r * k, 11 + g * k, 34 + b * k); }
      }
  };
  AVE.forEach((x, n) => road(x, true, n));
  ROW.forEach((y, n) => road(y, false, n + 4));
  // roofs, each with its lit front below it
  const house = (x0: number, y0: number, x1: number, y1: number, n: number) => {
    const w = x1 - x0, h = y1 - y0, q = rnd(x0, y0, 762);
    if (n < 4 && Math.max(w, h) > 22 && (Math.max(w, h) > 34 || q > 0.2)) {
      const f = 0.38 + q * 0.24;
      if (w > h) { const m = Math.round(x0 + w * f); house(x0, y0, m, y1, n + 1); house(m + 1, y0, x1, y1, n + 1); }
      else { const m = Math.round(y0 + h * f); house(x0, y0, x1, m, n + 1); house(x0, m + 1, x1, y1, n + 1); }
      return;
    }
    const tall = Math.min(h - 4, 5 + Math.floor(rnd(x0, y0, 763) * 15)), top = y1 - tall, hue = HUE[Math.floor(rnd(x0, y0, 764) * HUE.length)], sh = 0.75 + rnd(x0, y0, 765) * 0.6;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const rim = x === x0 || x === x1 - 1 || y === y0 || y === top - 1;
        if (y < top) {
          const k = rim ? 0.25 : 0.045, unit = x > x0 + 3 && x < x0 + 8 && y > y0 + 3 && y < y0 + 7 ? 10 : 0;
          put(x, y, (17 + unit) * sh + hue[0] * k, (14 + unit) * sh + hue[1] * k, (38 + unit) * sh + hue[2] * k);
        } else {
          const pane = (x - x0) % 4 === 2 && (y - top) % 3 === 1 && x < x1 - 1, on = pane && rnd(x, y, 766) > 0.5;
          if (on) put(x, y, 24 + hue[0] * 0.36, 20 + hue[1] * 0.36, 26 + hue[2] * 0.36);
          else put(x, y, 9 * sh, 7 * sh, 22 * sh);
        }
      }
    // a sign on some of the roofs
    if (rnd(x0, y0, 767) > 0.66 && w > 12 && top - y0 > 9) {
      const sx = x0 + (w >> 1) - 3, sy = y0 + ((top - y0) >> 1) - 2;
      for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) if (i === 0 || j === 0 || i === 6 || j === 4) put(sx + i, sy + j, hue[0] * 0.62, hue[1] * 0.62, hue[2] * 0.62);
    }
  };
  for (let j = 0; j < ROW.length; j++)
    for (let i = 0; i < AVE.length; i++) house(AVE[i] + (i % 3 ? 7 : 9), ROW[j] + ((j + 4) % 3 ? 7 : 9), (AVE[i + 1] ?? CITY) - ((i + 1) % 3 ? 7 : 9), (ROW[j + 1] ?? CITY) - ((j + 5) % 3 ? 7 : 9), 0);
  return d;
}

// ---------------- pictures in glass ----------------
const BIG = 104, CELL = 11;
/** a quarter of the flower at the middle of the hall, mirrored both ways */
const FLOWER = ['OOTIIII', 'OLLT.J.', 'TLL.ZJ.', 'IT.SS..', 'I.ZSS..', 'IJJ....', 'I......'];
const HUES: Record<string, RGB> = { O: [255, 206, 62], T: [178, 92, 255], I: [56, 218, 255], S: [80, 232, 124], Z: [255, 78, 104], L: [255, 146, 52], J: [82, 124, 255] };
/** half of each picture, mirrored: gem, star, crown, heart, trophy */
const ART = [
  ['....OOO', '..OOOII', '.OOIIII', 'OOIIIJJ', 'OIIIJJJ', '.JIIIJJ', '..JIIIJ', '...JIII', '....JII', '.....JI', '......J', '.......'],
  ['......O', '.....OO', '.....OO', 'OOOOOOO', '.OOOOOL', '..OOOLL', '...OOLL', '..OOOOL', '..OOOOO', '.OOOO..', '.OO....', '.......'],
  ['.......', 'Z.....I', 'OO...OO', 'OOO.OOO', 'OLOOOOO', 'OLLOOLL', 'OLLLLLL', 'OOOOOOO', 'LZLLSLL', 'OOOOOOO', '.......', '.......'],
  ['.......', '.ZZZ...', 'ZZTZZ..', 'ZTTZZZZ', 'ZTZZZZZ', 'ZZZZZZZ', '.ZZZZZZ', '..ZZZZZ', '...ZZZT', '....ZTT', '.....TT', '......T'],
  ['..OOOOO', 'OOOLLLL', 'O.OLOOO', 'O.OLOOO', 'OOOLOOO', '..OLLOO', '...OLLO', '....OOO', '.....OL', '.....OL', '...OOOO', '...LLLL'],
];
export function pictureAt(i: number, j: number): [number, number, number] | null {
  if (!i && !j) return [0, 6, -1];
  if (rnd(i, j, 770) > 0.62) return null;
  return [Math.round((i + (rnd(i, j, 771) - 0.5) * 0.4) * 620), Math.round((j + (rnd(i, j, 772) - 0.5) * 0.4) * 500), Math.floor(rnd(i, j, 773) * ART.length)];
}
/** the letter of the piece of glass at a square of the picture, '.' where there is none */
function glassAt(kind: number, i: number, j: number) {
  if (kind < 0) return FLOWER[j < 0 ? -1 - j : j]?.[i < 0 ? -1 - i : i] ?? '.';
  return ART[kind][j + 6]?.[i < 0 ? i + 7 : 6 - i] ?? '.';
}
/** one spot of a picture: its colour and what the light does with it */
function picture(x: number, y: number, kind: number): [number, number, number, number] {
  const ax = Math.abs(x + 0.5), ay = Math.abs(y + 0.5), r = Math.max(ax, ay, (ax + ay) * 0.72), hue = kind < 0 ? HUE[0] : HUE[(kind * 2 + 1) % HUE.length], two = kind < 0 ? HUE[1] : HUE[(kind * 2 + 4) % HUE.length];
  if (r > BIG - 3) return r > BIG - 1 ? [8, 8, 18, 0] : [74, 76, 122, 0];
  if (r > BIG - 8) return [34, 34, 62, 0];
  const line = (at: number, h: RGB, w: number): [number, number, number, number] | null => {
    const q = Math.abs(r - at);
    if (q < w) return [h[0] * 0.62, h[1] * 0.62, h[2] * 0.62, GLOW(0.8)];
    if (q < w + 5) { const k = 0.2 * (1 - (q - w) / 5); return [16 + h[0] * k, 15 + h[1] * k, 34 + h[2] * k, 0]; }
    return null;
  };
  const rim = line(BIG - 13, two, 1.1) ?? line(BIG - 25, hue, 0.8);
  if (rim) return rim;
  if (r > BIG - 25) {
    const u = ax > ay ? y : x;
    return ((u % 10) + 10) % 10 < 2 && r < BIG - 17 ? [66, 64, 112, 0] : [18, 17, 38, 0];
  }
  const w = kind < 0 ? CELL : 10, i = Math.floor(x / w), j = Math.floor(y / w), lx = x - i * w, ly = y - j * w, me = glassAt(kind, i, j);
  if (me === '.') return lx === 0 || ly === 0 ? [30, 30, 58, 0] : [13, 13, 30, GLASS(0.34)];
  const h = HUES[me], edge = Math.min(lx, ly, w - 1 - lx, w - 1 - ly);
  // deep and calm inside, light only along the leads: the foes here wear the same colours
  let k = 0.25 - (kind < 0 ? r * 0.0008 : (j + 6) * 0.007);
  if (edge < 1) k = lx < 1 || ly < 1 ? 0.44 : 0.12;
  else if (edge < 2) k *= 1.16;
  else if (lx + ly < 7) k *= 1.22;
  return [h[0] * k, h[1] * k, h[2] * k, GLOW(0.16)];
}

// ---------------- traces on the steel ----------------
/** thin lines laid between points eight apart, with a pad where one ends: 0 none, 1 line, 2 pad */
function trace(x: number, y: number) {
  const G = 8, i = Math.floor(x / G), j = Math.floor(y / G), lx = x - i * G, ly = y - j * G;
  const right = (a: number, b: number) => rnd(a, b, 780) < 0.42, below = (a: number, b: number) => rnd(a, b, 781) < 0.36;
  if (ly === 3 && ((lx >= 3 && right(i, j)) || (lx <= 3 && right(i - 1, j)))) return 1;
  if (lx === 3 && ((ly >= 3 && below(i, j)) || (ly <= 3 && below(i, j - 1)))) return 1;
  const ends = +right(i, j) + +right(i - 1, j) + +below(i, j) + +below(i, j - 1);
  return ends === 1 && Math.max(Math.abs(lx - 3), Math.abs(ly - 3)) < 2 ? 2 : 0;
}

export function bakeFactory(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], X = cx * S, Y = cy * S;
  const across = beltAt(cy, 0), down = beltAt(cx, 1), art: [number, number, number][] = [];
  for (let j = Math.round(Y / 500) - 1; j <= Math.round(Y / 500) + 1; j++)
    for (let i = Math.round(X / 620) - 1; i <= Math.round(X / 620) + 1; i++) {
      const q = pictureAt(i, j);
      if (q && Math.abs(q[0] - X - 32) < BIG + 32 && Math.abs(q[1] - Y - 32) < BIG + 32) art.push(q);
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 744);
      const on = art.find(([a, b]) => { const u = Math.abs(wx - a + 0.5), v = Math.abs(wy - b + 0.5); return Math.max(u, v, (u + v) * 0.72) < BIG; });
      if (on) {
        const [r, g, b, a] = picture(wx - on[0], wy - on[1], on[2]), t = 1 + (dot - 0.5) * 0.05;
        px[i] = pack(r * t, g * t, b * t, a);
        continue;
      }
      const hor = across && y >= 12 && y < 52, ver = !hor && down && x >= 12 && x < 52;
      let r = 0, g = 0, b = 0, a = 0;
      let t = 1 + noise(wx / 90, wy / 80, 746) * 0.24 + noise(wx / 6, wy / 5, 745) * 0.06 + (dot - 0.5) * 0.05;
      if (hor || ver) {
        // a belt: steel rails with a tube of light in them, dark ribs, and arrows the light runs along
        const q = hor ? y - 12 : x - 12, along = hor ? wx : wy, way = hor ? across : down, m = Math.min(q, 39 - q), hue = way > 0 ? HUE[0] : HUE[1];
        if (m < 6) {
          [r, g, b] = m === 0 ? [8, 8, 18] : m === 1 ? [84, 88, 136] : m === 5 ? [10, 10, 22] : [40, 42, 74];
          if (m === 3) {
            const k = ((along % 48) + 48) % 48 < 40 ? 0.55 : 0.1;
            [r, g, b] = [hue[0] * k, hue[1] * k, hue[2] * k];
            a = k > 0.3 ? GLOW(0.6) : 0;
            t = 1;
          }
        } else {
          [r, g, b] = ((along % 6) + 6) % 6 < 1 ? [9, 9, 20] : [19, 18, 38];
          const c = Math.abs(q - 19.5), u = (((way * along + c) % 40) + 40) % 40;
          if (c < 11 && u < 9) {
            const k = u < 3 ? 0.34 : 0.1;
            r += hue[0] * k; g += hue[1] * k; b += hue[2] * k;
            if (u < 3) veins.push(i, way * along * 0.0785);
          } else if (m < 11) { const k = (11 - m) * 0.012; r += hue[0] * k; g += hue[1] * k; b += hue[2] * k; }
        }
        px[i] = pack(r * t, g * t, b * t, a);
        continue;
      }
      const ci = Math.floor(wx / C), cj = Math.floor(wy / C), u = wx - ci * C, v = wy - cj * C, me = piece(ci, cj);
      // how far to where this piece ends, and whether that side faces the light
      let d = 99, lit = 0;
      const sx = u < C / 2 ? -1 : 1, sy = v < C / 2 ? -1 : 1, du = sx < 0 ? u : C - 1 - u, dv = sy < 0 ? v : C - 1 - v;
      const ex = piece(ci + sx, cj) !== me, ey = piece(ci, cj + sy) !== me;
      if (ex) { d = du; lit = sx < 0 ? 1 : 0; }
      if (ey && dv < d) { d = dv; lit = sy < 0 ? 1 : 0; }
      if (!ex && !ey && piece(ci + sx, cj + sy) !== me && Math.max(du, dv) < d) { d = Math.max(du, dv); lit = sx + sy < 0 ? 1 : 0; }
      const id = rnd(me, 0, 748), id2 = rnd(me, 1, 748), hue = HUE[Math.floor(rnd(me, 2, 748) * HUE.length)];
      if (id < 0.46) {
        // glass: a steel frame, the shade under its upper edge, and slanting streaks of reflected light
        if (d < 1) [r, g, b] = [9, 9, 20];
        else if (d < 3) [r, g, b] = lit ? [70, 74, 120] : [40, 41, 72];
        else {
          const s = noise((wx + wy) / 26, (wx - wy) / 190, 750), k = s > 0.2 ? Math.min(1, (s - 0.2) * 9) : 0;
          [r, g, b] = [9 + 9 * k, 9 + 12 * k, 22 + 17 * k];
          a = GLASS((d < 7 && lit ? 0.3 + (d - 3) * 0.13 : 0.86) * (1 - k * 0.25));
          // the joints between its panes
          if ((!ex || d !== du) && (!ey || d !== dv) && (u === 0 || v === 0)) { [r, g, b] = [36, 37, 66]; a = 0; }
        }
      } else {
        // steel: one long bevelled piece, finished in one of four ways
        [r, g, b] = id2 > 0.66 ? [32, 27, 60] : id2 > 0.33 ? [24, 29, 57] : [27, 25, 50];
        t *= 0.95 + ((id * 91) % 1) * 0.2;
        if (d < 1) { [r, g, b] = [8, 8, 18]; t = 1; }
        else if (d < 3) t *= lit ? 1.9 - d * 0.22 : 0.62;
        else if (id < 0.62) {
          // a tube of light let into it, following its shape
          const q = Math.abs(d - 8), k = q < 1 ? 0.62 : q < 6 ? 0.17 * (1 - q / 6) : 0;
          if (q < 1) { [r, g, b] = [0, 0, 0]; a = GLOW(0.75); t = 1; }
          r += hue[0] * k; g += hue[1] * k; b += hue[2] * k;
        } else if (id < 0.78) {
          const q = d > 5 ? trace(wx, wy) : 0;
          if (q) {
            const k = q === 2 ? 0.34 : 0.2;
            r += hue[0] * k; g += hue[1] * k; b += hue[2] * k;
            if (q === 1) veins.push(i, (wx + wy) * 0.05 + id * 50);
          }
        } else if (id < 0.9) {
          // its four squares, each a block of its own
          const m = Math.min(u, v, C - 1 - u, C - 1 - v);
          if (m === 5) t *= u === 5 || v === 5 ? 0.6 : 1.5;
          else if (m > 5) t *= 1.12;
          if (m > 11 && m < 14) { r += hue[0] * 0.13; g += hue[1] * 0.13; b += hue[2] * 0.13; }
        } else if (d > 6) {
          const m = (((wx + wy) % 12) + 12) % 12;
          if (d === 7) t *= lit ? 0.55 : 1.5;
          else if (m < 5) { r += 34; g += 20; b -= 6; }
        }
        // rivets at the corners
        if (d === 4 && ex && ey && du === dv) t *= 1.9;
        t *= 1 + 0.1 * ln(noise(wx / 40, wy / 7, 751) * 14, 0.2);
      }
      px[i] = pack(r * t, g * t, b * t, a);
    }
  return toChunk(px, veins, []);
}
