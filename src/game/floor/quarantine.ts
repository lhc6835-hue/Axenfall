// The quarantine ward. Its floor is a honeycomb of six-sided plates, each with its own number, bolted over what the place
// was built to hold: under every fifth plate there is a pane instead, and under the pane a tank, lit from below, with
// somebody floating in it. Cables run in the joints from tank to tank. In a few places seven plates make way for one great
// tank with something far bigger inside. Where a pane has gone, what was under it has spread, and grown.
import { S, noise, pack, rnd, step, toChunk, type Chunk } from './common';

type RGB = [number, number, number];
const mix3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const md = (a: number, n: number) => ((a % n) + n) % n;
const tone = (P: RGB[], k: number): RGB => { const q = Math.max(0, Math.min(P.length - 1.02, k)), n = Math.floor(q); return mix3(P[n], P[n + 1], Math.round((q - n) * 3) / 3); };
const INK: RGB = [20, 18, 38], WHITE: RGB = [204, 212, 222];
const PLATES: RGB[][] = [[[44, 50, 76], [72, 82, 110], [90, 102, 130], [116, 130, 154]], [[40, 54, 74], [64, 88, 108], [82, 110, 128], [108, 138, 152]], [[52, 48, 78], [84, 78, 112], [104, 98, 132], [132, 126, 156]]];
const DARK: RGB[] = [[34, 36, 60], [52, 58, 86], [66, 74, 102], [86, 96, 122]];
const STEEL: RGB[] = [[50, 58, 84], [96, 108, 138], [142, 156, 180], [190, 204, 218]];
const WARN: RGB[] = [[92, 62, 46], [164, 118, 52], [206, 156, 66], [236, 196, 104]];
const FLESH: RGB[] = [[74, 26, 62], [136, 48, 86], [196, 84, 104], [240, 146, 140]];
/** what the tanks are filled with: green, violet, amber */
const JUICE: RGB[][] = [[[8, 40, 48], [18, 92, 82], [52, 164, 108], [156, 240, 150]], [[34, 16, 66], [84, 42, 134], [150, 84, 204], [226, 164, 255]], [[54, 26, 38], [106, 58, 50], [162, 104, 58], [236, 190, 112]]];

const W = 92, H = W * 0.8660254;
/** the plate a point lies on: its numbers, where in it, how far from its edge, and which edge that is */
let hi = 0, hj = 0, hx = 0, hy = 0, hE = 0, hN = 0;
function hex(x: number, y: number) {
  const i0 = Math.round(x / W), j0 = Math.round(y / (2 * H)), ax = x - i0 * W, ay = y - j0 * 2 * H;
  const i1 = Math.floor(x / W), j1 = Math.floor(y / (2 * H)), bx = x - (i1 + 0.5) * W, by = y - (j1 + 0.5) * 2 * H;
  if (ax * ax + ay * ay < bx * bx + by * by) { hi = i0; hj = j0 * 2; hx = ax; hy = ay; } else { hi = i1; hj = j1 * 2 + 1; hx = bx; hy = by; }
  const p = hx, q = hx * 0.5 + hy * 0.8660254, r = hx * 0.5 - hy * 0.8660254, P = Math.abs(p), Q = Math.abs(q), R = Math.abs(r), m = Math.max(P, Q, R);
  hE = W / 2 - m;
  // the same number for an edge from either side: the middle of it, in half steps
  const n = m === P ? 0 : m === Q ? 1 : 2, s = (n === 0 ? p : n === 1 ? q : r) > 0 ? 1 : -1, cx = hi * 2 + (hj & 1), cy = hj * 2;
  hN = n === 0 ? (cx + s) * 7919 + cy * 104 : n === 1 ? (cx + s * 0.5) * 7919 + (cy + s) * 104 + 1 : (cx + s * 0.5) * 7919 + (cy - s) * 104 + 2;
}
/** the great tanks: far apart, one to a field */
const GX = 660, GY = 540, GR = 118;
function great(x: number, y: number): [number, number, number, number] {
  let best: [number, number, number, number] = [0, 0, 1e9, 0];
  const i0 = Math.floor(x / GX), j0 = Math.floor(y / GY);
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    const cx = (i + 0.3 + rnd(i, j, 2701) * 0.4) * GX, cy = (j + 0.3 + rnd(i, j, 2702) * 0.4) * GY, dx = x - Math.round(cx), dy = y - Math.round(cy);
    // turned a sixth against the plates round it
    const m = Math.max(Math.abs(dy), Math.abs(dy * 0.5 + dx * 0.8660254), Math.abs(dy * 0.5 - dx * 0.8660254));
    if (m < best[2]) best = [dx, dy, m, i * 57 + j * 131];
  }
  return best;
}

// ---------------- who is in there ----------------
type Seg = [number, number, number, number, number];
const bodies = new Map<number, { a: number; s: number; L: Seg[] }>();
/** a cube curled up, and more arms than it ought to have */
function body(key: number, big: number) {
  let b = bodies.get(key * 2 + (big > 1 ? 1 : 0));
  if (b) return b;
  const n = big > 1 ? 7 : 2 + Math.floor(rnd(key, 1, 2710) * 4), L: Seg[] = [], s = (big > 1 ? 30 : 7.5 + rnd(key, 2, 2710) * 2);
  for (let i = 0; i < n; i++) {
    const a = rnd(key, 3, 2710) * 6 + (i / n) * 6.28 + (rnd(key, i, 2711) - 0.5) * 0.7, l = s * (1.35 + rnd(key, i, 2712) * 0.5), r = a + (rnd(key, i, 2713) > 0.5 ? 1.25 : -1.25), x1 = Math.cos(a) * l, y1 = Math.sin(a) * l, w = s * (0.2 + rnd(key, i, 2714) * 0.14), l2 = s * (0.7 + rnd(key, i, 2715) * 0.4), x2 = x1 + Math.cos(r) * l2, y2 = y1 + Math.sin(r) * l2;
    L.push([0, 0, x1, y1, w], [x1, y1, x2, y2, w * 0.74]);
    for (const f of [-0.5, 0.1, 0.7]) L.push([x2, y2, x2 + Math.cos(r + f) * s * 0.36, y2 + Math.sin(r + f) * s * 0.36, w * 0.4]);
  }
  bodies.set(key * 2 + (big > 1 ? 1 : 0), (b = { a: rnd(key, 4, 2710) * 1.2 - 0.6, s, L }));
  if (bodies.size > 600) bodies.clear();
  return b;
}
/** 0 nothing, 1 its rim, 2 the body, 3 the lit top of it */
function shape(x: number, y: number, key: number, big: number) {
  const b = body(key, big), c = Math.cos(b.a), s = Math.sin(b.a), u = Math.abs(x * c + y * s), v = y * c - x * s, d = Math.max(u, Math.abs(v)) - b.s, o = big > 1 ? 2.4 : 1.2;
  if (d < 0) return v < -b.s * 0.55 ? 3 : 2;
  let e = d;
  for (const [ax, ay, bx, by, w] of b.L) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(x - ax - dx * t, y - ay - dy * t) - w; if (q < e) e = q; }
  return e < 0 ? 2 : e < o ? 1 : 0;
}
/** looking down through a pane, r from its middle to its rim */
function tank(x: number, y: number, e: number, R: number, key: number, big: number): RGB {
  const J = JUICE[Math.floor(rnd(key, 5, 2720) * 3)], wx = x + noise(x / 9, y / 9 + key, 2721) * 2.2, k = shape(wx, y, key, big), n = noise(x / (13 * big) + key, y / (11 * big), 2722), far = 1 - e / R;
  let c = tone(J, 1.95 + n * 1.1 - far * 1.15);
  if (k) c = k === 1 ? mix3(J[0], INK, 0.3) : k === 2 ? mix3(J[1], INK, 0.34) : mix3(J[1], J[2], 0.4);
  // bubbles, and the light of the tubes along the wall of it
  if (!k && rnd(Math.floor(x / 3), Math.floor(y / 3) + key * 31, 2723) > 0.975) c = J[3];
  if (e < 3 * big) c = mix3(c, J[3], e < 1.4 * big ? 0.55 : 0.28);
  // the pane itself: two slanted streaks
  const g = md(x + y * 0.7 + key * 7, 62 * big); if (g < 5 * big || (g > 9 * big && g < 11 * big)) c = mix3(c, WHITE, 0.16);
  return c;
}
/** yellow and black, slanting */
const stripes = (x: number, y: number, k: number): RGB => (md(x + y, 14) < 7 ? tone(WARN, 1.3 + k) : tone(DARK, 0.3 + k * 0.5));

/** three wide, five high, a bit to a pixel */
const GLYPH = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7], [2, 5, 7, 5, 5], [6, 5, 6, 5, 6], [7, 4, 4, 4, 7]];
const written = (u: number, v: number, code: number[], z: number) => { const q = Math.floor(u / z), r = Math.floor(v / z), n = Math.floor(q / 4); return r >= 0 && r < 5 && q >= 0 && n < code.length && q % 4 < 3 && ((GLYPH[code[n]][r] >> (2 - (q % 4))) & 1) === 1; };

/** which plates are panes, grates, or broken open */
const kindOf = (i: number, j: number) => { const r = rnd(i, j, 2730); return !i && !j ? 0 : r < 0.16 ? 1 : r < 0.21 ? 2 : r < 0.28 ? 3 : 0; };

function plate(x: number, y: number, e: number, i: number, j: number, wx: number, wy: number): RGB {
  const key = i * 71 + j * 193, zone = Math.floor((noise(i / 4.3, j / 4.3, 2731) + 0.7) * 2.1), P = PLATES[Math.max(0, Math.min(2, zone))], stain = noise(wx / 34, wy / 28, 2732), grit = (rnd(wx, wy, 2733) - 0.5) * 0.3, what = Math.floor(rnd(i, j, 2734) * 12);
  // the frame, and a bolt in every corner
  const cr = Math.hypot(Math.abs(x) - 35, Math.abs(y) - 20), ct = Math.hypot(x, Math.abs(y) - 41);
  if (e < 11) {
    if (e < 9.6) { const b = Math.min(cr, ct); if (b < 2.6) return b > 1.8 ? P[0] : tone(STEEL, 1.6 + (y < 0 ? 0.6 : 0)); return tone(P, 1 + stain * 0.7 + grit + (e < 5.4 ? (y < 0 ? 0.75 : 0.1) : 0)); }
    return y < 0 ? P[0] : P[3];
  }
  let c = tone(rnd(i, j, 2735) > 0.72 ? DARK : P, 1.35 + rnd(i, j, 2736) * 0.4 + stain * 0.8 + grit);
  if (what < 4) {
    // its number, stencilled on
    const code = [10 + Math.max(0, Math.min(2, zone)), Math.floor(rnd(key, 1, 2737) * 10), Math.floor(rnd(key, 2, 2737) * 10)];
    if (written(x + 16, y + 7, code, 3) && noise(wx / 6, wy / 6, 2738) < 0.3) c = mix3(c, what === 0 ? WARN[3] : WHITE, 0.5);
    else if (Math.abs(y - 15) < 1.2 && Math.abs(x) < 17) c = mix3(c, WHITE, 0.4);
  } else if (what === 4) { // a pad with a cross
    const a = Math.abs(x), b = Math.abs(y), m = Math.max(a, b);
    if ((a < 6 && b < 17) || (b < 6 && a < 17)) c = mix3(c, WHITE, 0.55); else if (m < 24 && m > 21.6) c = mix3(c, WHITE, 0.4);
  } else if (what === 5) { // a drain
    const m = Math.max(Math.abs(x), Math.abs(y)); if (m < 15) c = m > 13 ? P[0] : m > 11.6 ? tone(STEEL, 1.4) : md(Math.floor(x), 5) < 2 ? tone(STEEL, 1 + grit) : INK;
  } else if (what === 6) { // taped shut
    for (const d of [-1, 1]) { const v = Math.abs(x * 0.7071 + d * y * 0.7071), u = x * 0.7071 - d * y * 0.7071; if (v < 4.5 && Math.abs(u) < 36) c = v > 3.6 ? P[0] : md(Math.floor(u + d * v), 12) < 6 ? tone(WARN, 1.7 + grit) : tone(DARK, 0.5); }
  } else if (what === 7) { // ribs to keep the feet from slipping
    if (e > 15 && md(Math.floor(y), 7) < 3) c = md(Math.floor(y), 7) === 0 ? mix3(c, P[3], 0.55) : mix3(c, P[0], md(Math.floor(y), 7) === 2 ? 0.5 : 0.1);
  } else if (what === 8) { // this way out
    const v = Math.abs(x), u = md(y + v * 0.8, 15); if (u < 5.4 && v < 17 && Math.abs(y) < 22) c = mix3(c, zone > 1 ? WARN[3] : [120, 220, 180], 0.46);
  } else if (what === 9) { // three quarters of a pressed-in triangle grid
    const u = md(x + y * 0.577, 12), v = md(x - y * 0.577, 12); if (u < 1 || v < 1) c = mix3(c, P[0], 0.55); else if (u < 2 || v < 2) c = mix3(c, P[3], 0.35);
  }
  return c;
}
/** a grate over the pipes */
function grate(x: number, y: number, e: number, key: number, wx: number, wy: number): RGB {
  if (e < 13) return e < 11 ? tone(STEEL, 0.9 + noise(wx / 20, wy / 20, 2740) * 0.6 + (e < 6.5 ? 0.5 : 0)) : INK;
  if (md(x + y * 0.577, 9) < 2.1 || md(x - y * 0.577, 9) < 2.1) return tone(STEEL, 1 + (md(x + y * 0.577, 9) < 1 ? 0.7 : 0));
  for (let n = 0; n < 3; n++) { const v = Math.abs(md(y * 0.94 + x * (n - 1) * 0.3 + n * 17 + key, 34) - 17); if (v < 5.5) return mix3(tone(n === 1 ? FLESH : n ? JUICE[0] : WARN, 2.2 - v * 0.34), INK, 0.35); }
  return [22, 20, 40];
}

export function bakeQuarantine(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), X = cx * S, Y = cy * S, veins: number[] = [], grain: number[] = [], lamps: number[] = [];
  for (let r = 0; r < S; r++) for (let u = 0; u < S; u++) {
    const x = X + u, y = Y + r;
    hex(x, y);
    const i = hi, j = hj, lx = hx, ly = hy, e = hE, N = hN, key = md(i * 71 + j * 193, 9973), what = kindOf(i, j), [gx, gy, gm, gk] = great(x, y);
    let c: RGB, a = 255;
    if (gm < GR) {
      // a great tank: a stepped collar, a ring of yellow and black, and the pane
      const q = GR - gm, stain = noise(x / 34, y / 28, 2750), grit = (rnd(x, y, 2751) - 0.5) * 0.3;
      if (q < 1.6) c = INK;
      else if (q < 8) c = tone(STEEL, (gy < 0 ? 1.9 : 1) + stain + grit);
      else if (q < 9.4) c = INK;
      else if (q < 19) c = noise(x / 11, y / 11, 2752) > 0.36 ? tone(DARK, 1 + grit) : stripes(gx, gy, stain * 0.8 + grit);
      else if (q < 20.4) c = INK;
      else if (q < 27) c = tone(STEEL, (gy < 0 ? 0.8 : 1.9) + stain + grit);
      else if (q < 28.4) c = INK;
      else { c = tank(gx, gy, q - 28.4, GR - 28.4, md(gk, 997), 3.2); a = 60 + Math.floor(rnd(md(gk, 997), 5, 2720) * 3); }
      if (q > 9.4 && q < 27 && md(Math.round(Math.atan2(gy, gx) * 57.3 + 15), 60) < 2) c = tone(STEEL, 1.4);
    } else if (gm < GR + 4) c = mix3(DARK[0], INK, 0.5);
    else {
      // the joint: a dark groove, and in some a cable with light running along it
      const wired = rnd(Math.round(N), 7, 2753) > 0.56;
      if (e < (wired ? 4.6 : 2)) {
        c = e < (wired ? 3.2 : 1.2) ? INK : DARK[0];
        if (wired && e < 1.7) { const n = Math.floor(rnd(Math.round(N), 8, 2753) * 3), P = JUICE[n]; c = mix3(P[1], P[2], md(x + y, 9) < 2 ? 0 : 0.5); if (e < 1) veins.push(r * S + u, (x * 0.8 + y) * 0.045 + n * 2); }
        else if (wired && md(x * 0.8 + y, 23) < 3) c = STEEL[1];
      } else if (what === 1 || what === 3) {
        if (e < 5.6) c = tone(STEEL, (ly < 0 ? 1.8 : 0.9) + (rnd(x, y, 2754) - 0.5) * 0.3);
        else if (e < 6.6) c = INK;
        else if (e < 13) c = stripes(lx, ly, noise(x / 20, y / 18, 2755) * 0.8);
        else if (e < 14.2) c = INK;
        else if (what === 1) { c = tank(lx, ly, e - 14.2, W / 2 - 14.2, key, 1); a = 60 + Math.floor(rnd(key, 5, 2720) * 3); if (!(Math.round(lx)) && !(Math.round(ly))) lamps.push(x, y, Math.floor(rnd(key, 5, 2720) * 3) + key * 4); }
        else {
          // gone: the pit, splinters round the edge, and what climbed out
          const jag = noise(Math.atan2(ly, lx) * 3.2 + key, 1, 2756) * 9 + noise(Math.atan2(ly, lx) * 9 + key, 2, 2757) * 5, q = e - 17 - jag;
          if (q < 0) c = q > -1.6 ? WHITE : mix3(JUICE[Math.floor(rnd(key, 5, 2720) * 3)][2], STEEL[2], 0.5);
          else { const f = noise(x / 8, y / 7, 2758) + 0.5 * noise(x / 4, y / 4, 2759); c = f + q * 0.006 > 0.05 ? tone(FLESH, 0.2 + f * 2.2 - q * 0.02) : tone(JUICE[Math.floor(rnd(key, 5, 2720) * 3)], 0.5 + f); if (q < 3) c = mix3(c, INK, 0.6); if (f > 0.5 && rnd(x, y, 2760) > 0.9) grain.push(x, y, rnd(x, y, 2761) * 6.28); }
        }
      } else if (what === 2) c = grate(lx, ly, e, key, x, y);
      else c = plate(lx, ly, e, i, j, x, y);
      // it has run out of the broken ones and over the plates
      let near = 1e9, whose = 0;
      for (const [di, dj] of j & 1 ? [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[0, 0], [1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]]) if (kindOf(i + di, j + dj) === 3) { const mx = (i + di + ((j + dj) & 1) * 0.5) * W, my = (j + dj) * H, d = Math.hypot(x - mx, (y - my) * 1.12); if (d < near) { near = d; whose = md((i + di) * 71 + (j + dj) * 193, 9973); } }
      if (near < 110 && !(what === 3 && e > 14.2) && what !== 1) {
        const f = noise(x / 27, y / 23, 2762) * 34 + noise(x / 9, y / 9, 2763) * 9, q = 62 + f - near, n = Math.floor(rnd(whose, 5, 2720) * 3), J = JUICE[n];
        if (q > 0) { c = q < 1.4 ? mix3(c, INK, 0.5) : q < 3.4 ? mix3(c, J[3], 0.5) : mix3(mix3(c, J[2], 0.5), J[1], step(q, 3, 24) * 0.5); a = 100 + n; }
        // and here it has taken root
        const v = noise(x / 15, y / 13, 2764) + 0.4 * noise(x / 5, y / 5, 2765) - near * 0.004; if (v > 0.03) { c = v < 0.06 ? mix3(c, INK, 0.6) : tone(FLESH, 0.7 + v * 5 + (rnd(x, y, 2766) - 0.5) * 0.6); a = 255; if (v > 0.24 && rnd(x, y, 2767) > 0.95) grain.push(x, y, rnd(x, y, 2768) * 6.28); }
      }
    }
    px[r * S + u] = pack(c[0], c[1], c[2], a);
  }
  // a lamp for the middle of a great tank
  { const i0 = Math.floor(X / GX), j0 = Math.floor(Y / GY); for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const x = Math.round((i + 0.3 + rnd(i, j, 2701) * 0.4) * GX), y = Math.round((j + 0.3 + rnd(i, j, 2702) * 0.4) * GY); if (x >= X && x < X + S && y >= Y && y < Y + S) lamps.push(x, y, -1 - Math.floor(rnd(md(i * 57 + j * 131, 997), 5, 2720) * 3)); } }
  const out = toChunk(px, veins, grain);
  out.lamps = lamps;
  return out;
}
