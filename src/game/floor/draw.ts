// Draws the ground of each world from squares baked by bakers.ts, and lights them every frame.
import type { Gfx } from '../../engine/gfx';
import { TAU, mix } from '../../engine/math';
import type { Mood } from '../finale';
import { thump } from '../thump';
import { bakers, YULE } from './bakers';
import { DEEP, noise, rnd, S, type Chunk } from './common';
import { bakeCity, CITY } from './factory';
import { bakeMelt, MOLTEN } from './forge';
import { bakeDawn } from './choir';
import { bakeHeights } from './duel';
import { bakeNebula } from './garden';
import { bakeVault } from './heaven';
import { bakeDeep } from './ice';
import { bakeWarren } from './maze';
import { bakeSky } from './overtime';
import { bakeWorks } from './palace';

const KEEP = 320;

/** the worlds wear their Christmas floors: from the event's opening on */
let yule = 0;

// ---------------- squares ----------------
const chunks = new Map<number, Chunk>();
const asked = new Set<number>();
const keyOf = (world: number, cx: number, cy: number) => ((cx + 32768) * 65536 + (cy + 32768)) * 64 + world;
/** bare ground, shown for the moment before a square is ready */
const bare = (c: number): Chunk => ({ px: new Uint32Array(S * S).fill(c >>> 0), vein: new Uint16Array(0), phase: new Float32Array(0), grain: [] });
const blank: Record<number, Chunk> = { 1: bare(0x1a1830), 2: bare(0x1d1816), 3: bare((150 << 24) | 0x132036), 4: bare(0x15121d), 5: bare(0x1e2740), 6: bare(0x14182c), 7: bare(0x111128), 8: bare(0x22102a), 9: bare(0x261420), 10: bare(0x2e180c), 11: bare((150 << 24) | 0x08262a), 12: bare(0x24121f), 13: bare(0x15122e), 14: bare(0x222c62), 15: bare(0x103240), 16: bare(0x2c2450), 17: bare(0x242d62), 18: bare(0x33704a), 19: bare(0x1f4a3c), 20: bare(0x7a4c3c), 21: bare(0x1c1e3a), 22: bare(0x18283a), 23: bare(0x241632), 24: bare(0x3a4058), 25: bare(0x1c3040), 26: bare(0x2c3452), 27: bare(0x1c2c50) };

function keep(k: number, c: Chunk) {
  asked.delete(k);
  chunks.set(k, c);
  if (chunks.size > KEEP) chunks.delete(chunks.keys().next().value!);
}

// the floor is baked off the main thread; where that is not possible, one square a frame here
let worker: Worker | null | undefined;
function baker() {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => keep(keyOf(e.data.world, e.data.cx, e.data.cy), e.data.chunk);
      worker.onerror = () => {
        worker = null;
        asked.clear();
      };
    } catch {
      worker = null;
    }
  }
  return worker;
}
function want(world: number, cx: number, cy: number) {
  const k = keyOf(world, cx, cy);
  if (chunks.has(k) || asked.has(k)) return false;
  const w = baker();
  if (w) {
    asked.add(k);
    w.postMessage([world, cx, cy]);
    return false;
  }
  keep(k, bakers[world](cx, cy));
  return true;
}

/** every square in sight, with where it starts on screen */
function squares(g: Gfx, world: number, draw: (c: Chunk, bx: number, by: number, ax: number, ay: number, ex: number, ey: number) => void) {
  const { w, h, ox, oy } = g, id = yule && world < 5 ? world + YULE : world;
  // a camera that has lost its place draws nothing, instead of counting squares for ever
  if (!(Math.abs(ox) < 1e7 && Math.abs(oy) < 1e7)) return;
  const x0 = Math.floor(-ox / S), x1 = Math.floor((w - 1 - ox) / S), y0 = Math.floor(-oy / S), y1 = Math.floor((h - 1 - oy) / S);
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const bx = cx * S + ox, by = cy * S + oy;
      draw(chunks.get(keyOf(id, cx, cy)) ?? chunks.get(keyOf(world, cx, cy)) ?? blank[id], bx, by, Math.max(0, bx), Math.max(0, by), Math.min(w, bx + S), Math.min(h, by + S));
    }
  // what is in sight first, then the ring around it, so walking never outruns the floor
  let done = false;
  for (let ring = 0; ring <= 2 && !done; ring++)
    for (let cy = y0 - ring; cy <= y1 + ring && !done; cy++)
      for (let cx = x0 - ring; cx <= x1 + ring && !done; cx++) {
        if (ring && cy > y0 - ring && cy < y1 + ring && cx > x0 - ring && cx < x1 + ring) continue;
        done = want(id, cx, cy);
      }
}

/** light running along marked pixels in slow pulses */
function runLight(g: Gfx, c: Chunk, bx: number, by: number, t: number, r: number, gr: number, b: number) {
  const { w, h, L } = g;
  for (let q = 0; q < c.vein.length; q++) {
    const s = Math.sin(c.phase[q] - t);
    if (s < 0.55) continue;
    const v = c.vein[q], x = bx + (v & 63), y = by + (v >> 6);
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const k = (s - 0.55) * 0.95, i = (y * w + x) * 3;
    L[i] += k * r;
    L[i + 1] += k * gr;
    L[i + 2] += k * b;
  }
}
/** grains that catch the light as you move past them */
function glints(g: Gfx, c: Chunk, clock: number, bright: number, soft: number) {
  for (let q = 0; q < c.grain.length; q += 3) {
    const s = Math.sin(clock * 1.7 + c.grain[q + 2] + (g.ox + g.oy) * 0.03);
    if (s < 0.9) continue;
    const x = c.grain[q], y = c.grain[q + 1], k = (s - 0.9) * 9;
    g.px(x, y, bright, k);
    if (k > 0.55) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.blend(x + a, y + b, soft, k * 0.4);
  }
}
const wrap = (v: number, m: number) => ((v % m) + m) % m;

// ---------------- what the event adds to every floor ----------------
const LAMPS = [0xff4a4a, 0xffd04a, 0x5ae07a, 0x5ab8ff, 0xff8ad8];
/** the string of coloured lamps, blinking in turn; `sunk`: seen through ice */
function drawLamps(g: Gfx, world: number, clock: number, sunk = false) {
  squares(g, world, (c) => {
    const l = c.lamps;
    if (!l) return;
    for (let q = 0; q < l.length; q += 3) {
      const x = l[q], y = l[q + 1], n = l[q + 2], sx = x + g.ox, sy = y + g.oy;
      if (sx < -6 || sy < -6 || sx > g.w + 6 || sy > g.h + 6) continue;
      const on = (Math.floor(clock * 1.3) + n) % 4 !== 0, lamp = LAMPS[n % 5];
      if (sunk) {
        if (on) g.glow(x + 0.5, y + 0.5, 16, lamp, 0.17);
        g.rectBlend(x, y, 2, 2, on ? lamp : 0x1c3040, on ? 0.5 : 0.5);
        continue;
      }
      // small points in wide pools of their colour: a sharp bright dot would pass for a bullet
      g.rectBlend(x, y, 2, 2, on ? lamp : 0x24242c, on ? 0.6 : 0.7);
      if (on) g.glow(x + 1, y + 1, 17, lamp, 0.15);
    }
  });
}
/** the light of a room at Christmas: wide, faint, slowly breathing pools, too soft to have an edge */
const CANDLES: Record<number, number[]> = { 1: [0xffa050, 0xff7a60, 0xffb860], 2: [0xffa040, 0xff8a50, 0xffc070], 3: [0x50ffc0, 0x60b0ff, 0xff8a90], 4: [0xffb050, 0xff7080, 0xffc880], 5: [0xffb060, 0xff9a60, 0x80b8ff] };
function drawCandles(g: Gfx, world: number, clock: number) {
  const C = 170, R = 105, hue = CANDLES[world];
  for (let j = Math.floor((-g.oy - R) / C); j <= Math.floor((g.h - g.oy + R) / C); j++)
    for (let i = Math.floor((-g.ox - R) / C); i <= Math.floor((g.w - g.ox + R) / C); i++) {
      const q = rnd(i, j, 700);
      if (q > 0.72) continue;
      g.glow((i + 0.2 + rnd(i, j, 701) * 0.6) * C, (j + 0.2 + rnd(i, j, 702) * 0.6) * C, R * (0.75 + q * 0.35), hue[Math.floor(q * 97) % 3], 0.17 + 0.025 * Math.sin(clock * (0.7 + q) + q * 40));
    }
}
/** a light fall of snow over the worlds that have none of their own; `melt`: it does not last down to the ground */
function drawFlurry(g: Gfx, clock: number, n: number, a: number, b: number, melt = false) {
  const W = g.w + 60, H = g.h + 40;
  for (let i = 0; i < n; i++) {
    const near = i % 6 === 0, par = near ? 1.2 : 1, t = clock * ((near ? 22 : 12) + rnd(i, 5, 60) * 7);
    const x = wrap(rnd(i, 6, 60) * W + t * 0.35 + Math.sin(clock * 0.8 + i) * 6 + g.ox * par, W) - 30 - g.ox;
    const fall = clock * 0.22 + rnd(i, 8, 60), k = melt ? Math.min(1, (1 - (fall % 1)) * 1.8) : 1;
    const y = wrap(rnd(i, 7, 60) * H + t + g.oy * par, H) - 20 - g.oy;
    if (near) {
      g.blend(x, y, a, 0.42 * k);
      g.blend(x + 1, y, b, 0.24 * k);
      g.blend(x, y + 1, b, 0.24 * k);
    } else g.blend(x, y, i % 2 ? a : b, 0.32 * k);
  }
}

// ---------------- world 1: moonlight on stone ----------------
/** moonlight; through stained glass the floor under each pane carries the colour */
const BEAMS = [[0.72, 1, 0.98], [1.15, 1.05, 1]];
function drawStone(g: Gfx, clock: number) {
  const BEAM = BEAMS[yule];
  const { w, ox, oy, col, L } = g;
  squares(g, 1, (c, bx, by, ax, ay, ex, ey) => {
    // clouds pass in front of the moon
    const at = (x: number, y: number) => 0.72 + 0.28 * Math.sin((x - ox) * 0.008 + (y - oy) * 0.005 - clock * 0.33) * Math.sin((x - ox) * 0.003 - (y - oy) * 0.007 + clock * 0.21 + 1);
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w, m0 = at(ax, y), dm = (at(ex, y) - m0) / Math.max(1, ex - ax);
      for (let x = ax; x < ex; x++) {
        const p = c.px[src + x], i = row + x, gl = p >>> 24;
        col[i] = p & 0xffffff;
        if (gl) {
          const k = gl * (m0 + dm * (x - ax)) * 0.0000315, i3 = i * 3;
          L[i3] += (((p >> 16) & 255) + 4) * k * BEAM[0];
          L[i3 + 1] += (((p >> 8) & 255) + 6) * k * BEAM[1];
          L[i3 + 2] += ((p & 255) + 8) * k * BEAM[2];
        }
      }
    }
    runLight(g, c, bx, by, clock * 0.9, 0.42, 0.34, 0.85);
    glints(g, c, clock, 0xe6e0ff, 0x9a90d8);
  });
}
/** dust hanging in the still air, brighter where it drifts through the light */
function drawDust(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 46; i++) {
    const par = i % 5 ? 1 : 1.2, v = 2 + rnd(i, 1, 150) * 4;
    const x = wrap(rnd(i, 2, 150) * W + clock * v + Math.sin(clock * 0.4 + i) * 9 + g.ox * par, W) - 20;
    const y = wrap(rnd(i, 3, 150) * H - clock * v * 0.5 + Math.cos(clock * 0.33 + i * 2) * 7 + g.oy * par, H) - 20;
    const sx = Math.floor(x), sy = Math.floor(y), here = sx >= 0 && sy >= 0 && sx < g.w && sy < g.h ? g.L[(sy * g.w + sx) * 3 + 2] : 0;
    const k = 0.5 + 0.5 * Math.sin(clock * 0.9 + i * 1.7);
    g.blend(x - g.ox, y - g.oy, i % 5 ? 0x9c94cc : 0xc8c4f0, Math.min(0.85, 0.12 + k * 0.2 + here * 2.4));
  }
}

// ---------------- world 2: metal under iron ----------------
let melt: Uint8Array | null = null;
/** the colour of metal, and of caramel, by temperature */
const HOTS = [
  [[0, 34, 12, 12], [60, 84, 20, 12], [120, 158, 42, 12], [180, 222, 92, 22], [225, 250, 158, 52], [255, 255, 208, 112]],
  [[0, 34, 13, 8], [60, 62, 25, 9], [120, 98, 42, 11], [180, 138, 68, 16], [225, 172, 98, 30], [255, 196, 128, 56]],
].map((stops) =>
  Uint32Array.from({ length: 256 }, (_, i) => {
    let q = 1;
    while (i > stops[q][0]) q++;
    const a = stops[q - 1], b = stops[q], f = (i - a[0]) / (b[0] - a[0]), m = (n: number) => (a[n] + (b[n] - a[n]) * f) | 0;
    return (m(1) << 16) | (m(2) << 8) | m(3);
  }),
);
function drawForge(g: Gfx, clock: number) {
  const HOT = HOTS[yule];
  const tex = (melt ??= bakeMelt());
  const { w, ox, oy, col, L } = g, M = DEEP - 1;
  // two currents sliding over each other
  const ax1 = Math.floor(clock * 5) - ox, ay1 = Math.floor(clock * 3) - oy, ax2 = -Math.floor(clock * 4) - ox + 91, ay2 = Math.floor(clock * 6) - oy + 37;
  squares(g, 2, (c, bx, by, ax, ay, ex, ey) => {
    const breath = 0.8 + 0.2 * Math.sin(clock * 0.9 + (bx - ox) * 0.011 + (by - oy) * 0.017);
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w, r1 = ((y + ay1) & M) * DEEP, r2 = ((y + ay2) & M) * DEEP;
      for (let x = ax; x < ex; x++) {
        const p = c.px[src + x], i = row + x, gl = p >>> 24;
        if (gl >= MOLTEN) {
          const f = tex[r1 + ((x + ax1) & M)] + tex[r2 + ((x + ax2) & M)], t = ((gl - MOLTEN) * (108 + f * 0.36)) >> 8;
          col[i] = HOT[t > 255 ? 255 : t];
          if (t > 90) {
            const k = (t - 90) * (yule ? 0.0005 : 0.0011);
            L[i * 3] += k;
            L[i * 3 + 1] += k * (yule ? 0.62 : 0.4);
            L[i * 3 + 2] += k * (yule ? 0.2 : 0.1);
          }
        } else {
          col[i] = p & 0xffffff;
          if (gl) {
            const k = gl * breath * 0.00019, i3 = i * 3;
            L[i3] += (((p >> 16) & 255) + 8) * k * 1.5;
            L[i3 + 1] += (((p >> 8) & 255) + 4) * k * 0.62;
            L[i3 + 2] += (p & 255) * k * 0.16;
          }
        }
      }
    }
    // now and then the metal spits
    for (let q = 0; q < c.grain.length; q += 3) {
      const n = clock * 0.32 + c.grain[q + 2], life = (n - Math.floor(n)) * 4.4;
      if (life > 1 || rnd(q, Math.floor(n), 251) > 0.4) continue;
      const side = rnd(q, Math.floor(n), 252) - 0.5, x = c.grain[q] + side * 16 * life, y = c.grain[q + 1] - Math.sin(life * Math.PI * 0.8) * 9;
      g.px(x, y, life < 0.4 ? 0xffd080 : 0xe06a20, 1 - life * life);
      g.glow(x, y, 3, 0xff7a2a, 0.3 * (1 - life));
    }
  });
}
/** embers riding the hot air up, ash coming down through them */
function drawEmbers(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 22; i++) {
    const v = 9 + rnd(i, 1, 260) * 16, x = wrap(rnd(i, 2, 260) * W + Math.sin(clock * 0.9 + i * 2.1) * 8 + clock * 3 + g.ox, W) - 20 - g.ox;
    const rise = wrap(rnd(i, 3, 260) * H - clock * v + g.oy, H), y = rise - 20 - g.oy, k = 0.45 + 0.55 * Math.sin(clock * (2 + rnd(i, 4, 260) * 3) + i);
    if (k < 0.1) continue;
    g.px(x, y, k > 0.7 ? 0xffb45a : 0xc8501c, k * 0.8);
    if (i % 3 === 0) g.glow(x, y, 4, 0xff6a20, 0.16 * k);
  }
  for (let i = 0; i < 26; i++) {
    const x = wrap(rnd(i, 5, 260) * W + clock * (2 + rnd(i, 6, 260) * 4) + Math.sin(clock * 0.7 + i) * 7 + g.ox, W) - 20 - g.ox;
    const y = wrap(rnd(i, 7, 260) * H + clock * (4 + rnd(i, 8, 260) * 5) + g.oy, H) - 20 - g.oy;
    g.blend(x, y, 0x8a807c, 0.34);
  }
}

// ---------------- world 3: sky on ice ----------------
let deep: Uint8Array | null = null;
let sky = new Float32Array(0);
/** the colour of the clouds under the ice */
const CLEARS = [[40, 88, 118], [30, 100, 88]];
/** its two bands: green and violet, or green and red for the event */
const AURORAS = [[0.12, 1, 0.72, 0.62, 0.32, 1], [0.14, 1, 0.42, 1.15, 0.24, 0.36]];

function drawIce(g: Gfx, clock: number) {
  const CLEAR = CLEARS[yule], AURORA = AURORAS[yule];
  const under = (deep ??= bakeDeep());
  const { w, h, ox, oy, col, L } = g;
  // sky glow: worked out on a coarse grid, smoothed in between
  const G = 16, gw = Math.ceil(w / G) + 2, gh = Math.ceil(h / G) + 1;
  if (sky.length < gw * gh * 2) sky = new Float32Array(gw * gh * 2);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      // the reflection lies far away, so it follows the camera more than the floor does
      const x = i * G - ox * 0.45, y = j * G - oy * 0.45;
      const bend = Math.sin(x * 0.011 + clock * 0.21) * 34 + Math.sin(x * 0.027 - clock * 0.13) * 13;
      const u = Math.sin((y + bend) * 0.021 + clock * 0.07), v = Math.sin((y + bend * 1.3) * 0.017 - clock * 0.05 + 2);
      const ray = 0.7 + 0.3 * Math.sin(x * 0.09 + clock * 0.5 + bend * 0.05);
      sky[(j * gw + i) * 2] = Math.max(0, u) ** 3 * ray;
      sky[(j * gw + i) * 2 + 1] = Math.max(0, v) ** 4 * ray;
    }
  const dx = Math.round(ox * 0.8), dy = Math.round(oy * 0.8), M = DEEP - 1;
  squares(g, 3, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w, dr = ((y - dy) & M) * DEEP;
      const gy = (y / G) | 0, fy = y / G - gy, r0 = gy * gw * 2, r1 = r0 + gw * 2;
      let left = 0, gn = 0, vi = 0, dg = 0, dv = 0, gx = (ax / G) | 0;
      for (let x = ax; x < ex; x++) {
        if (left === 0) {
          const at = x - gx * G, a = gx * 2, g0 = sky[r0 + a] + (sky[r1 + a] - sky[r0 + a]) * fy, v0 = sky[r0 + a + 1] + (sky[r1 + a + 1] - sky[r0 + a + 1]) * fy;
          dg = (sky[r0 + a + 2] + (sky[r1 + a + 2] - sky[r0 + a + 2]) * fy - g0) / G;
          dv = (sky[r0 + a + 3] + (sky[r1 + a + 3] - sky[r0 + a + 3]) * fy - v0) / G;
          gn = g0 + dg * at;
          vi = v0 + dv * at;
          left = G - at;
          gx++;
        }
        left--;
        const p = c.px[src + x], gl = p >>> 24, k = (under[dr + ((x - dx) & M)] * gl) >> 8, i = row + x;
        // gloss never lets the sum pass 255 per channel: the ice is dark where it is clear
        col[i] = (p & 0xffffff) + (((k * CLEAR[0]) >> 8) << 16) + (((k * CLEAR[1]) >> 8) << 8) + ((k * CLEAR[2]) >> 8);
        if (gn + vi > 0.02) {
          const m = gl * 0.0004, i3 = i * 3;
          L[i3] += (gn * AURORA[0] + vi * AURORA[3]) * m;
          L[i3 + 1] += (gn * AURORA[1] + vi * AURORA[4]) * m;
          L[i3 + 2] += (gn * AURORA[2] + vi * AURORA[5]) * m;
        }
        gn += dg;
        vi += dv;
      }
    }
    runLight(g, c, bx, by, clock * 1.1, 0.3, 0.78, 1);
    glints(g, c, clock, 0xe8fbff, 0x9adcf0);
  });
}

/** snow in the air: three depths of flakes, and powder the wind drags over the floor */
export function drawSnow(g: Gfx, clock: number) {
  const W = g.w + 60, H = g.h + 40;
  const gust = 0.5 + 0.5 * Math.sin(clock * 0.31) * Math.sin(clock * 0.17 + 1);
  for (let i = 0; i < 8; i++) {
    const v = 46 + rnd(i, 1, 50) * 40, len = 26 + rnd(i, 2, 50) * 34;
    const x = wrap(rnd(i, 3, 50) * W + clock * v + g.ox, W) - 30, y0 = wrap(rnd(i, 4, 50) * H + clock * v * 0.22 + g.oy, H) - 20;
    for (let q = 0; q < 30; q++) {
      const u = (rnd(i, q, 52) + clock * (0.1 + rnd(i, q, 53) * 0.25)) % 1, d = u * len;
      const y = y0 + d * 0.22 + Math.sin(d * 0.13 + clock * 1.7 + i) * 2.4 + (rnd(i, q, 54) - 0.5) * 6 * u;
      g.blend(x + d - g.ox, y - g.oy, 0xb8d8ec, Math.sin(u * Math.PI) * (0.12 + 0.3 * gust));
    }
  }
  for (let i = 0; i < 60; i++) {
    const z = i % 10 < 6 ? 0 : i % 10 < 9 ? 1 : 2, par = [0.8, 1, 1.25][z], t = clock * ([9, 15, 26][z] + rnd(i, 5, 50) * 8);
    const x = wrap(rnd(i, 6, 50) * W + t * (0.5 + gust * 0.7) + Math.sin(clock * 0.8 + i) * 6 + g.ox * par, W) - 30 - g.ox;
    const y = wrap(rnd(i, 7, 50) * H + t + g.oy * par, H) - 20 - g.oy;
    if (z === 2) {
      g.blend(x, y, 0xeaf8ff, 0.75);
      g.blend(x + 1, y, 0xc4e2f2, 0.4);
      g.blend(x, y + 1, 0xc4e2f2, 0.4);
    } else g.blend(x, y, z ? 0xc8e4f4 : 0x7fa8c4, z ? 0.6 : 0.42);
  }
}

// ---------------- the Christmas world: lamplight on snow ----------------
function drawSquare(g: Gfx, clock: number) {
  const { w, ox, oy, col, L } = g;
  squares(g, 5, (c, bx, by, ax, ay, ex, ey) => {
    // a fire burns somewhere behind each window
    const at = 0.86 + 0.09 * Math.sin(clock * 2.3 + (bx - ox) * 0.004) + 0.05 * Math.sin(clock * 7.1 + (by - oy) * 0.01);
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w;
      for (let x = ax; x < ex; x++) {
        const p = c.px[src + x], i = row + x, gl = p >>> 24;
        col[i] = p & 0xffffff;
        if (gl) {
          const k = gl * at * 0.000019, i3 = i * 3;
          L[i3] += (((p >> 16) & 255) + 14) * k * 1.7;
          L[i3 + 1] += (((p >> 8) & 255) + 8) * k * 1.0;
          L[i3 + 2] += (p & 255) * k * 0.34;
        }
      }
    }
  });
  drawLamps(g, 5, clock);
}

// ---------------- world 4: an eclipse in black marble ----------------
const CALM: Mood = { act: 0, dark: 0, dawn: 0, heat: 0 };
/** for every spot of the screen: how strongly the ring of fire stands there, and in which direction it lies */
let sunK = new Uint8Array(0), sunA = new Uint8Array(0), sunW = 0;
const flare = new Float32Array(256);
function drawThrone(g: Gfx, clock: number, mood: Mood = CALM) {
  const { w, h, col, L } = g;
  if (sunK.length !== w * h || sunW !== w) {
    // so far away that it never moves, however far you walk
    sunK = new Uint8Array(w * h);
    sunA = new Uint8Array(w * h);
    sunW = w;
    const R = h * 0.37;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x - w / 2, dy = y - h * 0.5, r = Math.hypot(dx, dy) - R;
        sunK[y * w + x] = r < 0 ? 255 * 0.55 * Math.exp(r / 3) : 255 * Math.min(1, 0.5 * Math.exp(-r / 2.6) + 0.5 * Math.exp(-r / 40));
        sunA[y * w + x] = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1.25) * 256) & 255;
      }
  }
  for (let i = 0; i < 256; i++) {
    const a = (i / 256) * Math.PI * 2;
    const ray = 0.5 + 0.22 * Math.sin(a * 7 + clock * 0.21) + 0.16 * Math.sin(a * 13 - clock * 0.33) + 0.12 * Math.sin(a * 29 + clock * 0.5);
    // a third of the ring lights for each king that falls
    const f = Math.max(0, Math.min(1, mood.act * (256 / 3) * 0.08 - i * 0.08 + 0.5 * Math.min(1, mood.act)));
    flare[i] = Math.max(0, ray) ** 1.4 * (0.24 + 0.76 * f) * (1 + mood.heat * 0.5) * (1 - mood.dawn * 0.7);
  }
  const red = 1, gr = 0.72 - mood.heat * 0.2, bl = 0.34 - mood.heat * 0.18, dawn = mood.dawn;
  squares(g, 4, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w;
      for (let x = ax; x < ex; x++) {
        const p = c.px[src + x], i = row + x, gl = p >>> 24;
        col[i] = p & 0xffffff;
        const k = gl * sunK[i] * flare[sunA[i]] * 0.00002;
        if (k > 0.002) {
          L[i * 3] += k * red;
          L[i * 3 + 1] += k * gr;
          L[i * 3 + 2] += k * bl;
        }
        if (dawn > 0.01) {
          // light comes in low from above and washes over everything
          const q = dawn * (0.1 + 0.26 * (1 - y / h) + gl * 0.0005);
          L[i * 3] += q;
          L[i * 3 + 1] += q * 0.76;
          L[i * 3 + 2] += q * 0.42;
        }
      }
    }
    const v = 1 + mood.heat * 0.6 + dawn;
    runLight(g, c, bx, by, clock * (0.8 + mood.heat * 0.9), 0.72 * v, 0.46 * v, 0.16 * v);
    glints(g, c, clock, 0xfff2d0, 0xc8a860);
  });
}
const BITS = [[0, 0, 1, 0, 2, 0, 1, 1], [0, 0, 1, 0, 1, 1, 2, 1], [0, 0, 0, 1, 1, 1, 2, 1], [0, 0, 1, 0, 0, 1, 1, 1], [0, 0, 1, 0, 2, 0, 3, 0]];
/** gold dust and small lost pieces, all of it drawn upward */
function drawRise(g: Gfx, clock: number, mood: Mood = CALM) {
  const W = g.w + 40, H = g.h + 40, fast = 1 + mood.heat * 1.6;
  for (let i = 0; i < 38; i++) {
    const par = i % 4 ? 1 : 1.2, v = (4 + rnd(i, 1, 450) * 9) * fast;
    const x = wrap(rnd(i, 2, 450) * W + Math.sin(clock * 0.5 + i) * 8 + g.ox * par, W) - 20 - g.ox, y = wrap(rnd(i, 3, 450) * H - clock * v + g.oy * par, H) - 20 - g.oy;
    const k = 0.35 + 0.35 * Math.sin(clock * 1.3 + i * 1.9);
    g.blend(x, y, i % 3 ? 0xd0a050 : 0xfff0c8, k * (1 - mood.dark * 0.5));
  }
  for (let i = 0; i < 7; i++) {
    const x = wrap(rnd(i, 4, 450) * W + g.ox * 1.1, W) - 20 - g.ox, y = wrap(rnd(i, 5, 450) * H - clock * (5 + rnd(i, 6, 450) * 5) * fast + g.oy * 1.1, H) - 20 - g.oy, b = BITS[i % 5];
    for (let q = 0; q < 8; q += 2) g.rectBlend(x + b[q] * 4, y + b[q + 1] * 4, 3, 3, 0xb08a4a, 0.22 + mood.dawn * 0.4);
  }
}

// ---------------- World Arcade, stage 1: the factory's grid ----------------
/** which ground a stage lies on; the numbers from 9 to 12 are the classic four at Christmas */
export const floorOf = (stage: number) => ({ 11: 6, 12: 7, 13: 8, 14: 13, 21: 14, 22: 15, 23: 16, 24: 17, 31: 18, 32: 19, 33: 20, 34: 21, 35: 22, 36: 23, 41: 24, 42: 25, 43: 26, 44: 27 } as Record<number, number>)[stage] ?? stage;
const PIPES = [0x3ad8f4, 0xc06aff, 0x5a8cff, 0xff5a9a];
let city: Uint32Array | null = null, warren: Uint32Array | null = null, works: Uint32Array | null = null, beyond: Uint32Array | null = null, vault: Uint32Array | null = null, nebula: Uint32Array | null = null, dawn: Uint32Array | null = null, heights: Uint32Array | null = null;
/** where the glass is this frame and how clear, so that what falls beneath it can be drawn after it */
let clear = new Uint8Array(0);
/** traffic: a soft line with bright spots that run along it */
const CARS = Uint8Array.from({ length: 256 }, (_, i) => (i === 0 ? 255 : 74 + 181 * Math.max(0, 1 - Math.min(i, 256 - i) / 26)));
const FALL = [[0, 0, 1, 0, 2, 0, 3, 0], [0, 0, 1, 0, 0, 1, 1, 1], [0, 0, 1, 0, 2, 0, 1, 1], [1, 0, 2, 0, 0, 1, 1, 1], [0, 0, 1, 0, 1, 1, 2, 1], [0, 0, 0, 1, 1, 1, 2, 1], [2, 0, 0, 1, 1, 1, 2, 1]];
const FALL_HUE = [0x38dcff, 0xffcc3c, 0xb45cff, 0x54ec80, 0xff4c6c, 0x5c84ff, 0xff9636];
/** a floor partly of glass, with another place moving far below it */
function overGlass(g: Gfx, world: number, under: Uint32Array, clock: number, run: [number, number, number]) {
  const { w, h, ox, oy, col, L } = g, M = CITY - 1;
  if (clear.length < w * h) clear = new Uint8Array(w * h);
  // what is below lies far down, so it moves less than the floor
  const dx = Math.round(ox * 0.62), dy = Math.round(oy * 0.62), t = Math.floor(clock * 46);
  squares(g, world, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w, dr = ((y - dy) & M) * CITY;
      for (let x = ax; x < ex; x++) {
        const p = c.px[src + x], i = row + x, a = p >>> 24;
        if (a === 0) {
          col[i] = p;
          clear[i] = 0;
        } else if (a < 128) {
          const d = under[dr + ((x - dx) & M)], ph = d >>> 24, k = (a * (ph ? CARS[(ph - t) & 255] : 255)) >> 7;
          clear[i] = a;
          // what is below stops at 220 and the glass itself at 26: no channel can run over
          col[i] = (p & 0xffffff) + (((((d & 0xff00ff) * k) >>> 8) & 0xff00ff) | ((((d & 0xff00) * k) >>> 8) & 0xff00));
        } else {
          col[i] = p & 0xffffff;
          clear[i] = 0;
          // tubes and coloured glass breathe in broad waves that cross the hall
          const k = (a - 128) * 0.000027 * (0.8 + 0.3 * Math.sin((x - ox) * 0.021 + (y - oy) * 0.015 - clock * 1.3));
          L[i * 3] += ((p >> 16) & 255) * k;
          L[i * 3 + 1] += ((p >> 8) & 255) * k;
          L[i * 3 + 2] += (p & 255) * k;
        }
      }
    }
    runLight(g, c, bx, by, clock * 4.2, ...run);
  });
}
/** wide pools of coloured light from signs somewhere above */
function pools(g: Gfx, clock: number, hues: number[], k: number) {
  const { w, h, ox, oy } = g, C = 180, R = 130;
  for (let j = Math.floor((-oy - R) / C); j <= Math.floor((h - oy + R) / C); j++)
    for (let i = Math.floor((-ox - R) / C); i <= Math.floor((w - ox + R) / C); i++) {
      const q = rnd(i, j, 720);
      if (q > 0.8) continue;
      g.glow((i + 0.2 + rnd(i, j, 721) * 0.6) * C, (j + 0.2 + rnd(i, j, 722) * 0.6) * C, R * (0.75 + q * 0.35), hues[Math.floor(q * 97) % hues.length], k + 0.04 * Math.sin(clock * (0.7 + q) + q * 40));
    }
}
function drawFactory(g: Gfx, clock: number) {
  overGlass(g, 6, (city ??= bakeCity()), clock, [0.3, 0.5, 0.78]);
  const { w, h, ox, oy, col } = g;
  // pieces dropped from the hall sink towards the city and are lost in its haze
  for (let n = 0; n < 16; n++) {
    const life = clock * (0.07 + rnd(n, 1, 735) * 0.05) + rnd(n, 2, 735), at = life % 1, turn = Math.floor(life), q = Math.floor(rnd(n, turn, 736) * 7), cell = Math.round(15 - at * 11), k = Math.min(1, at * 6) * (1 - at) * 0.62;
    const par = 0.96 - at * 0.32, W = w + 120, H = h + 120, x0 = Math.round(wrap(rnd(n, turn, 737) * W + ox * par, W)) - 60, y0 = Math.round(wrap(rnd(n, turn, 738) * H + oy * par, H)) - 60;
    const hue = FALL_HUE[q], r = (hue >> 16) * k, gr = ((hue >> 8) & 255) * k, b = (hue & 255) * k, f = FALL[q], flip = rnd(n, turn, 739) > 0.5;
    for (let e = 0; e < 8; e += 2) {
      const X = x0 + f[e + (flip ? 1 : 0)] * cell, Y = y0 + f[e + (flip ? 0 : 1)] * cell;
      for (let y = Math.max(0, Y); y < Math.min(h, Y + cell - 1); y++)
        for (let x = Math.max(0, X); x < Math.min(w, X + cell - 1); x++) {
          const i = y * w + x, a = clear[i];
          if (!a) continue;
          const rim = x === X || y === Y || x === X + cell - 2 || y === Y + cell - 2, m = (a / 127) * (rim ? 0.8 : 0.42), o = col[i], z = 1 - (a / 127) * (1 - at) * 0.8;
          col[i] = (Math.min(255, ((o >> 16) & 255) * z + r * m) << 16) | (Math.min(255, ((o >> 8) & 255) * z + gr * m) << 8) | Math.min(255, (o & 255) * z + b * m);
        }
    }
  }
  pools(g, clock, PIPES, 0.2);
}
// ---------------- World Arcade, stage 2: the maze ----------------
const TUBES = [0x4a7cff, 0x30c8ff, 0xa85aff, 0xff50a8];
function drawMaze(g: Gfx, clock: number) {
  overGlass(g, 7, (warren ??= bakeWarren()), clock, [0.42, 0.5, 0.8]);
  pools(g, clock, TUBES, 0.17);
}
/** sparks that wander the lanes: straight on, then round a corner */
function drawStray(g: Gfx, clock: number) {
  const W = g.w + 60, H = g.h + 60;
  for (let i = 0; i < 22; i++) {
    const v = 16 + rnd(i, 1, 840) * 22, t = clock * v + rnd(i, 2, 840) * 500, leg = 40 + Math.floor(rnd(i, 3, 840) * 3) * 22, n = Math.floor(t / (leg * 2)), q = t - n * leg * 2, f = rnd(i, 4, 840) > 0.5 ? 1 : -1;
    for (let k = 0; k < 5; k++) {
      const u = q - k * 2, along = Math.min(Math.max(u, 0), leg), across = Math.max(u - leg, 0);
      const x = wrap(rnd(i, 5, 840) * W + (n * leg + along) * f + g.ox, W) - 30 - g.ox, y = wrap(rnd(i, 6, 840) * H + n * leg + across + g.oy, H) - 30 - g.oy;
      g.blend(x, y, TUBES[i % 4], 0.55 - k * 0.1);
    }
  }
}
// ---------------- World Arcade, stage 3: the pinball palace ----------------
const CHANDELIERS = [0xffa040, 0xff5a70, 0xffc060, 0xc060ff];
function drawPalace(g: Gfx, clock: number) {
  overGlass(g, 8, (works ??= bakeWorks()), clock, [0.8, 0.62, 0.42]);
  pools(g, clock, CHANDELIERS, 0.17);
}
// ---------------- World Arcade, stage 4: the last screen ----------------
const SIGNS = [0x4a8cff, 0xb050ff, 0x30d8ff, 0xff4ab0], ALARM = [0xff5a3a, 0xffa040, 0xff3a70, 0xffd060];
function drawLast(g: Gfx, clock: number, mood: Mood = CALM) {
  overGlass(g, 13, (beyond ??= bakeSky()), clock, [0.5 + mood.heat * 0.4, 0.55, 0.85 - mood.heat * 0.35]);
  // the nearer the end, the warmer the light over the deck; when it is over, every colour at once
  pools(g, clock, mood.dawn > 0.5 ? [...SIGNS, ...ALARM] : mood.heat > 0.8 ? ALARM : mood.heat > 0.5 ? [SIGNS[1], SIGNS[3], ALARM[2], SIGNS[0]] : SIGNS, 0.17 + mood.dawn * 0.22);
}
/** squares that have come loose from the picture, rising; faster and warmer towards the end */
function drawSquares(g: Gfx, clock: number, mood: Mood = CALM) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 40; i++) {
    const v = (5 + rnd(i, 1, 1160) * 12), x = wrap(rnd(i, 2, 1160) * W + g.ox, W) - 20 - g.ox, y = wrap(rnd(i, 3, 1160) * H - Math.floor(clock * v / 2) * 2 + g.oy, H) - 20 - g.oy, s = i % 9 === 0 ? 4 : i % 3 === 0 ? 2 : 1;
    g.rectBlend(x, y, s, s, (i % 10) / 10 < mood.heat ? ALARM[i % 4] : SIGNS[i % 4], (0.24 + 0.2 * Math.sin(clock * 1.7 + i * 1.9)) * (1 - mood.dark * 0.6) + mood.dawn * 0.3);
  }
}
/** gilt dust and slips of foil, turning as they sink */
function drawFoil(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 40; i++) {
    const v = 5 + rnd(i, 1, 960) * 9, x = wrap(rnd(i, 2, 960) * W + Math.sin(clock * 0.8 + i * 1.7) * 9 + g.ox, W) - 20 - g.ox, y = wrap(rnd(i, 3, 960) * H + clock * v + g.oy, H) - 20 - g.oy, k = Math.abs(Math.sin(clock * (1.4 + rnd(i, 4, 960) * 2) + i));
    g.blend(x, y, i % 4 ? 0xe0a850 : CHANDELIERS[i % 3 + 1], 0.16 + k * 0.4);
    if (i % 5 === 0 && k > 0.5) g.blend(x + 1, y, 0xffe0a0, k * 0.4);
  }
}
/** single lost pixels drifting up in steps, never bright */
function drawBits(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 30; i++) {
    const t = Math.floor(clock * (5 + rnd(i, 1, 730) * 8)) * 1.6, x = wrap(rnd(i, 2, 730) * W + g.ox, W) - 20 - g.ox, y = wrap(rnd(i, 3, 730) * H - t + g.oy, H) - 20 - g.oy;
    g.rectBlend(x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2, PIPES[i % 4], 0.3 + 0.2 * Math.sin(clock * 2 + i * 1.9));
  }
}

// ---------------- World Heaven, stage 1: terraces over the evening clouds ----------------
function drawHeaven(g: Gfx, clock: number) {
  overGlass(g, 14, (vault ??= bakeVault()), clock, [0.75, 0.55, 0.28]);
  squares(g, 14, (c) => glints(g, c, clock, 0xfff4d0, 0xc8b8f0));
  pools(g, clock, [0xffb070, 0xff90a8, 0x90a8ff], 0.17);
  // broad shafts of evening light that lie across everything and slowly wander
  const { w, h, ox, oy, L } = g, P = 300;
  for (let y = 0; y < h; y++) {
    const s0 = -ox + (y - oy) * 0.62 + clock * 3;
    for (let x = 0; x < w; x++) {
      const u = wrap(x + s0, P) / P, q = u < 0.2 ? 1 - Math.abs(u - 0.1) * 10 : u > 0.52 && u < 0.62 ? 0.6 - Math.abs(u - 0.57) * 12 : 0;
      if (q <= 0) continue;
      const i = (y * w + x) * 3, k = q * 0.13;
      L[i] += k;
      L[i + 1] += k * 0.8;
      L[i + 2] += k * 0.55;
    }
  }
}
/** motes of light rising, and now and then a feather rocking down */
function drawMotes(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 34; i++) {
    const v = 5 + rnd(i, 1, 1360) * 9, par = i % 5 ? 1 : 1.2, k = 0.4 + 0.6 * Math.sin(clock * (1 + rnd(i, 4, 1360) * 2) + i);
    if (k < 0.1) continue;
    const x = wrap(rnd(i, 2, 1360) * W + Math.sin(clock * 0.7 + i * 2.1) * 9 + g.ox * par, W) - 20 - g.ox, y = wrap(rnd(i, 3, 1360) * H - clock * v + g.oy * par, H) - 20 - g.oy;
    g.blend(x, y, i % 3 ? 0xffe8b0 : 0xc8d4ff, k * 0.75);
    if (i % 4 === 0) g.glow(x, y, 5, 0xffd890, 0.2 * k);
  }
  for (let i = 0; i < 7; i++) {
    const t = clock * (0.75 + rnd(i, 5, 1360) * 0.4) + i * 3, sw = Math.sin(t), x = wrap(rnd(i, 6, 1360) * W + sw * 13 + g.ox * 1.1, W) - 20 - g.ox, y = wrap(rnd(i, 7, 1360) * H + clock * (7 + i) - Math.abs(sw) * 5 + g.oy * 1.1, H) - 20 - g.oy, a = Math.cos(t) * 0.7;
    // three pixels long, lying along its swing: far too small and dim for a foe's
    for (let q = -2; q <= 2; q++) g.blend(x + q, y + q * a, q === 2 ? 0xc0a878 : 0xdce4ff, 0.5 - Math.abs(q) * 0.06);
  }
}

// ---------------- World Heaven, stage 2: the garden of stars ----------------
function drawGarden(g: Gfx, clock: number) {
  overGlass(g, 15, (nebula ??= bakeNebula()), clock, [0.62, 0.5, 0.42]);
  squares(g, 15, (c) => glints(g, c, clock, 0xffffff, 0xb8c8ff));
  // moonlight in wide pools, cool and rose by turns
  pools(g, clock, [0x7aa8ff, 0xff90c8, 0x60e0d0, 0xa890ff], 0.19);
}
/** fireflies that wander and blink, and petals carried by on the night wind */
function drawFireflies(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 26; i++) {
    const s = 0.4 + rnd(i, 1, 1460) * 0.5, k = Math.max(0, Math.sin(clock * (0.9 + rnd(i, 4, 1460)) + i * 2.3));
    if (k < 0.12) continue;
    const x = wrap(rnd(i, 2, 1460) * W + Math.sin(clock * s + i) * 26 + Math.sin(clock * s * 2.3 + i * 3) * 8 + g.ox, W) - 20 - g.ox, y = wrap(rnd(i, 3, 1460) * H + Math.cos(clock * s * 0.8 + i * 1.7) * 20 + g.oy, H) - 20 - g.oy;
    g.blend(x, y, i % 3 ? 0xf0ffb0 : 0xc8e8ff, k * 0.85);
    g.glow(x, y, 7, i % 3 ? 0xd8ff80 : 0x90c8ff, 0.32 * k);
  }
  for (let i = 0; i < 12; i++) {
    const t = clock * (0.9 + rnd(i, 5, 1460) * 0.6) + i * 2, x = wrap(rnd(i, 6, 1460) * W + clock * (9 + i) + Math.sin(t) * 8 + g.ox * 1.1, W) - 20 - g.ox, y = wrap(rnd(i, 7, 1460) * H + clock * (5 + (i % 4) * 2) + Math.cos(t) * 5 + g.oy * 1.1, H) - 20 - g.oy, w = Math.abs(Math.cos(t)) > 0.4;
    g.blend(x, y, i % 2 ? 0xd890b8 : 0xb8a8e0, 0.5);
    g.blend(x + 1, y + (w ? 0 : 1), i % 2 ? 0xa86090 : 0x8878c0, 0.45);
  }
}

// ---------------- World Heaven, stage 4: the white duelling ground ----------------
function drawDuel(g: Gfx, clock: number, mood: Mood = CALM) {
  const under = (heights ??= bakeHeights());
  overGlass(g, 17, under, clock, [0.5, 0.62, 0.9]);
  const { w, h, ox, oy, col } = g, M = CITY - 1, k = mood.heat, up = mood.dawn;
  if (k > 0.004) {
    // slab by slab the ground lets go, until only a few of them drift in the open sky
    const C = 44, dx = Math.round(ox * 0.8 + clock * 9), dy = Math.round(oy * 0.8), ux = Math.round(ox * 0.62 + clock * 5), uy = Math.round(oy * 0.62);
    for (let y = 0; y < h; y++) {
      const wy = y - oy, v = Math.floor(wy / C), fy = wy - v * C, lift = Math.sin(clock * 0.8 + v) * 1.5;
      for (let x = 0; x < w; x++) {
        const wx = x - ox, u = Math.floor(wx / C), fx = wx - u * C, n = rnd(u, v, 1630), stay = n > 0.87, go = stay ? 2 : k * 1.25 - n * 0.24;
        if (go <= 0) continue;
        // each slab shrinks toward its own middle as it falls
        const e = Math.min(fx, C - fx, fy + lift, C - fy - lift), gone = stay ? k * 5 : Math.min(1, go) * 23, i = y * w + x;
        if (e > gone) { if (e < gone + 1.2) col[i] = 0x9cb4f0; else if (!stay && k > 0.05) col[i] = tone(col[i], 1 - Math.min(0.5, go * 0.5)); continue; }
        const a = under[((y - dy) & M) * CITY + ((x - dx) & M)], b = under[((y * 2 - uy) & M) * CITY + ((x * 2 - ux + 77) & M)];
        const q = 0.5 + 0.2 * (1 - y / h), r = ((a >> 16) & 255) * q + ((b >> 16) & 255) * 0.16, gr = ((a >> 8) & 255) * q + ((b >> 8) & 255) * 0.16, bl = (a & 255) * q + (b & 255) * 0.18 + 12;
        // under a slab that stays there is its own dark side
        const side = stay && fy + lift > C - gone - 1 && fy + lift < C - gone + 5 && fx > gone && fx < C - gone;
        col[i] = side ? 0x141c48 : (Math.min(255, r) << 16) | (Math.min(255, gr) << 8) | Math.min(255, bl);
      }
    }
  }
  if (k < 0.6) squares(g, 17, (c) => glints(g, c, clock, 0xffffff, 0xbcd0ff));
  pools(g, clock, up > 0.4 ? [0xffd890, 0xfff0c8, 0xffc8a0, 0xffe8b0] : [0x8ab0ff, 0xc8d8ff, 0x9a90ff, 0x7ad0ff], 0.17 + up * 0.26);
  if (up > 0.01) g.rectBlend(-Math.round(ox), -Math.round(oy), w, h, 0xffd8a0, up * 0.12);
}
const tone = (c: number, k: number) => (((c >> 16) & 255) * k << 16) | (((c >> 8) & 255) * k << 8) | ((c & 255) * k);
/** down and small feathers that never quite come to rest, and long thin veils of high cloud */
function drawPlumes(g: Gfx, clock: number, mood: Mood = CALM) {
  const W = g.w + 60, H = g.h + 40;
  for (let i = 0; i < 26; i++) {
    const t = clock * (0.7 + rnd(i, 1, 1640) * 0.6) + i * 1.9, v = 5 + rnd(i, 2, 1640) * 9, x = wrap(rnd(i, 3, 1640) * W + Math.sin(t) * 13 + clock * 5 + g.ox, W) - 30 - g.ox, y = wrap(rnd(i, 4, 1640) * H + clock * v + Math.cos(t * 2) * 3 + g.oy, H) - 20 - g.oy;
    const a = Math.cos(t) * 0.8, k = 0.42 + 0.2 * Math.sin(t * 1.3), big = i % 4 === 0 ? 4 : 2;
    for (let q = -big; q <= big; q++) { const X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q; g.blend(X, Y, 0xe8f0ff, k); if (big > 2 && Math.abs(q) < 3) g.blend(X - Math.sin(a), Y + Math.cos(a), 0xa8bcf4, k * 0.8); }
  }
  for (let i = 0; i < 3; i++) {
    const y0 = wrap(rnd(i, 5, 1640) * (H + 80) + g.oy * 1.15 + clock * (1 + i), H + 80) - 60 - g.oy, s = clock * (9 + i * 4) + i * 200;
    for (let x = 0; x < g.w; x += 2) { const f = Math.sin((x + s) * 0.013) * Math.sin((x - s) * 0.007 + i); if (f > 0.1) g.rectBlend(x - g.ox, y0 + Math.sin((x + s) * 0.02) * 9, 2, 3 + f * 9, 0xb8c8ff, (f - 0.1) * 0.12 * (1 + mood.heat)); }
  }
}
// ---------------- World Heaven, stage 3: the choir of light ----------------
function drawChoirFloor(g: Gfx, clock: number) {
  overGlass(g, 16, (dawn ??= bakeDawn()), clock, [0.62, 0.46, 0.24]);
  squares(g, 16, (c) => glints(g, c, clock, 0xffffff, 0xffe0b0));
  // the light of windows far above, passing over
  pools(g, clock, [0xffc070, 0xff80a8, 0x78b8ff, 0xb088ff], 0.17);
}
/** gold dust that turns in the light, and slow threads of incense */
function drawIncense(g: Gfx, clock: number) {
  const W = g.w + 60, H = g.h + 60;
  for (let i = 0; i < 40; i++) {
    const near = i % 6 === 0, par = near ? 1.15 : 1, k = 0.5 + 0.5 * Math.sin(clock * (0.8 + rnd(i, 4, 1550)) + i * 1.9);
    const x = wrap(rnd(i, 2, 1550) * W + Math.sin(clock * 0.35 + i) * 12 + clock * 3 + g.ox * par, W) - 30 - g.ox, y = wrap(rnd(i, 3, 1550) * H - clock * (4 + rnd(i, 1, 1550) * 6) + g.oy * par, H) - 30 - g.oy;
    g.blend(x, y, i % 3 ? 0xe8c890 : 0xc8c0f0, 0.16 + k * 0.4);
    if (near && k > 0.7) { g.blend(x + 1, y, 0xd8b070, 0.3); g.blend(x, y + 1, 0xd8b070, 0.3); }
  }
  for (let i = 0; i < 4; i++) {
    const x0 = wrap(rnd(i, 5, 1550) * W + clock * 2 + g.ox, W) - 30 - g.ox, y0 = wrap(rnd(i, 6, 1550) * H - clock * 5 + g.oy, H) - 30 - g.oy;
    for (let q = 0; q < 44; q++) { const f = q / 44; g.blend(x0 + Math.sin(q * 0.16 + clock * 0.7 + i) * (2 + f * 8), y0 - q, 0xb0a8dc, Math.sin(f * Math.PI) * 0.17); }
  }
}

// ---------------- World Legacy, stage 1: the open country ----------------
/** cloud shadows with clean edges, drifting over the land */
function clouds(g: Gfx, clock: number) {
  const { w, h, ox, oy, col } = g, Z = 2, dx = clock * 7, dy = clock * 2.2;
  for (let y = 0; y < h; y += Z) {
    const wy = Math.floor((y - oy) / Z) * Z - dy;
    for (let x = 0; x < w; x += Z) {
      const wx = Math.floor((x - ox) / Z) * Z - dx, n = noise(wx / 170, wy / 120, 1860) + noise(wx / 44, wy / 34, 1861) * 0.28 + noise(wx / 15, wy / 12, 1862) * 0.08;
      if (n < 0.17) continue;
      const k = n > 0.23 ? 0.76 : 0.88;
      for (let v = y; v < y + Z && v < h; v++) for (let u = x; u < x + Z && u < w; u++) { const i = v * w + u, c = col[i]; col[i] = (((c >> 16) & 255) * k << 16) | (((c >> 8) & 255) * (k + 0.03) << 8) | ((c & 255) * (k + 0.1)); }
    }
  }
}
/** ground with water in it: whatever is less than solid has light sliding over it */
function overWater(g: Gfx, id: number, clock: number, swift: number) {
  const { w, col } = g, t = clock * 9 * swift;
  squares(g, id, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w, wy = y - Math.round(g.oy);
      for (let x = ax; x < ex; x++) {
        const p = c.px[src + x], a = p >>> 24;
        if (a > 200) { col[row + x] = p & 0xffffff; continue; }
        // light broken into short bars that slide down the stream
        const wx = x - Math.round(g.ox), s = Math.sin(wx * 0.23 + Math.sin(wy * 0.31 + clock * 1.1) * 1.6 + t * 0.35) + Math.sin(wy * 0.55 - wx * 0.11 + t * 0.22), k = s > 1.45 ? 0.62 : s > 1.05 ? 0.26 : s < -1.4 ? -0.16 : 0;
        const r = (p >> 16) & 255, q = (p >> 8) & 255, b = p & 255;
        col[row + x] = k >= 0 ? ((r + (226 - r) * k) << 16) | ((q + (248 - q) * k) << 8) | (b + (244 - b) * k) : ((r * (1 + k)) << 16) | ((q * (1 + k)) << 8) | (b * (1 + k));
      }
    }
  });
}
function drawMeadow(g: Gfx, clock: number) {
  overWater(g, 18, clock, 1);
  clouds(g, clock);
  squares(g, 18, (c) => glints(g, c, clock, 0xffffff, 0xd8f4e8));
  pools(g, clock, [0xffe890, 0xffd070, 0xfff4b0, 0xc8f090], 0.1);
}
/** butterflies in pairs, and dandelion down on the wind */
function drawWoods(g: Gfx, clock: number) {
  overWater(g, 19, clock, 0.35);
  squares(g, 19, (c) => {
    glints(g, c, clock, 0xffffff, 0x9af4e0);
    const L = c.lamps ?? [];
    for (let i = 0; i < L.length; i += 3) g.glow(L[i], L[i + 1], 40, 0xffb050, 0.5 + 0.07 * Math.sin(clock * 6 + L[i + 2]) + 0.04 * Math.sin(clock * 15 + L[i + 2]));
  });
  pools(g, clock, [0xd8f080, 0xffe890, 0x8af0a0, 0xe8f0a0], 0.13);
}
/** light that falls between the trees: wide slanting bands, slow to move, and what drifts through them */
function drawCanopy(g: Gfx, clock: number) {
  const { w, h, col } = g, bands: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) { const W = w + 260, x = wrap(rnd(i, 1, 1995) * W + i * 90 + g.ox * 0.92 + Math.sin(clock * 0.13 + i) * 12, W) - 60; bands.push([x, 9 + rnd(i, 2, 1995) * 22, 0.09 + 0.045 * Math.sin(clock * 0.5 + i * 2)]); }
  for (let y = 0; y < h; y++) {
    const fade = 1 - (y / h) * 0.55;
    for (const [x, b, k] of bands) {
      const x0 = Math.round(x - y * 0.52);
      for (let q = Math.max(0, x0); q < Math.min(w, x0 + b); q++) { const e = Math.min(q - x0, x0 + b - q), a = k * fade * (e < 2 ? 0.45 : e < 4 ? 0.75 : 1), i = y * w + q, c = col[i], r = (c >> 16) & 255, gr = (c >> 8) & 255, bl = c & 255; col[i] = ((r + (255 - r) * a) << 16) | ((gr + (246 - gr) * a) << 8) | (bl + (172 - bl) * a); }
    }
  }
  const W = g.w + 40, H = g.h + 40, HUE = [0xe8b84a, 0xb8d850, 0xe88a4a, 0x8cc85a];
  for (let i = 0; i < 16; i++) {
    const t = clock * (0.9 + rnd(i, 3, 1995) * 0.6) + i * 2, x = wrap(rnd(i, 4, 1995) * W - clock * (7 + (i % 4) * 2) + Math.sin(t) * 13 + g.ox * 1.12, W) - 20 - g.ox, y = wrap(rnd(i, 5, 1995) * H + clock * (11 + (i % 5) * 2) + Math.cos(t * 1.3) * 4 + g.oy * 1.12, H) - 20 - g.oy, c = HUE[i & 3], f = Math.cos(t * 1.7);
    g.blend(x + 2, y + 6, 0x08201c, 0.3);
    g.px(x, y, c); g.px(x + 1, y, c); if (f > 0) { g.px(x - 1, y + 1, c); g.px(x, y + 1, c); g.px(x + 2, y - 1, c); } else { g.px(x + 1, y + 1, c); g.px(x + 2, y + 1, c); }
  }
  drawFireflies(g, clock);
}
/** the melt under the grates is alive: brighter patches drift through it; fire baskets stand in the corners */
function drawFort(g: Gfx, clock: number) {
  const { w, col } = g, t = clock * 1.7;
  squares(g, 20, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) for (let x = ax; x < ex; x++) {
      const p = c.px[(y - by) * S + (x - bx)];
      if (p >>> 24 > 200) { col[y * w + x] = p & 0xffffff; continue; }
      const u = x - g.ox, v = y - g.oy, k = Math.sin(u * 0.11 + v * 0.07 - t * 1.3) + Math.sin(v * 0.13 - u * 0.05 - t) + Math.sin((u + v) * 0.31 - t * 2.4) * 0.5, f = k > 1.1 ? 1.16 : k > 0.3 ? 1.05 : k < -1.2 ? 0.8 : 0.93;
      col[y * w + x] = (Math.min(255, ((p >> 16) & 255) * f) << 16) | (Math.min(255, ((p >> 8) & 255) * f * (k > 1.1 ? 1.12 : 1)) << 8) | Math.min(255, (p & 255) * f);
    }
  });
  squares(g, 20, (c) => {
    for (let i = 0; i < c.grain.length; i += 3) { const k = Math.sin(clock * 2.6 + c.grain[i + 2]); if (k > 0.72) g.px(c.grain[i], c.grain[i + 1] - Math.round((k - 0.72) * 14), 0xffe890, 0.9); if (i % 9 === 0) g.glow(c.grain[i], c.grain[i + 1], 26, 0xff8a3a, 0.24 + 0.05 * Math.sin(clock * 3 + c.grain[i + 2])); }
    const L = c.lamps ?? [];
    for (let i = 0; i < L.length; i += 3) {
      const x = L[i], y = L[i + 1], q = L[i + 2];
      for (let j = -1; j < 2; j++) { const f = 5 + Math.sin(clock * 11 + q + j * 2) * 2 - Math.abs(j) * 2; g.tri(x + j * 2.4 - 2, y - 1, x + j * 2.4 + 2, y - 1, x + j * 2 + Math.sin(clock * 8 + q + j) * 1.2, y - 2 - f, j ? 0xff8a34 : 0xffd866); }
      g.glow(x, y - 3, 36, 0xffa048, 0.26 + 0.05 * Math.sin(clock * 6 + q) + 0.04 * Math.sin(clock * 15 + q));
    }
  });
  pools(g, clock, [0xffb868, 0xffd890, 0xff9a70, 0xffc880], 0.12);
}
/** thin smoke drawn over the yard by the wind, sparks rising through it */
function drawSmoke(g: Gfx, clock: number) {
  const W = g.w + 160, H = g.h + 60;
  for (let i = 0; i < 5; i++) {
    const x = wrap(rnd(i, 1, 2090) * W + clock * (7 + i * 1.6) + g.ox * 1.08, W) - 80 - g.ox, y = wrap(rnd(i, 2, 2090) * H + i * 41 - clock * 2 + g.oy * 1.08, H) - 30 - g.oy;
    for (let j = 0; j < 4; j++) g.ellipse(x + (j - 1.5) * 24 + Math.sin(clock * 0.4 + i + j) * 5, y + Math.sin(j * 2.1 + i) * 5, 22 - Math.abs(j - 1.5) * 5, 6 - Math.abs(j - 1.5), 0xf4dcc4, 0.055, true);
  }
  drawEmbers(g, clock);
}
function drawButterflies(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40, HUE = [0xfff2c0, 0xffb84a, 0x9ad0ff, 0xffa0c0];
  for (let i = 0; i < 9; i++) {
    const t = clock * (0.5 + rnd(i, 1, 1870) * 0.3) + i * 3, x = wrap(rnd(i, 2, 1870) * W + Math.sin(t) * 34 + Math.sin(t * 2.7) * 11 + g.ox, W) - 20 - g.ox, y = wrap(rnd(i, 3, 1870) * H + Math.cos(t * 0.8) * 24 + Math.sin(t * 3.3) * 6 + g.oy, H) - 20 - g.oy;
    const f = Math.abs(Math.sin(clock * 11 + i * 2)), c = HUE[i % 4];
    g.blend(x + 1, y + 7, 0x0c2c24, 0.35);
    g.px(x, y, 0x3a2430); g.px(x, y + 1, 0x3a2430);
    for (const s of [-1, 1]) { g.px(x + s, y - (f > 0.5 ? 1 : 0), c); g.px(x + s, y + 1, c); if (f > 0.35) { g.px(x + s * 2, y - 1, c); g.px(x + s * 2, y, c); } }
  }
  for (let i = 0; i < 24; i++) {
    const t = clock * (0.8 + rnd(i, 4, 1870) * 0.5) + i * 2, x = wrap(rnd(i, 5, 1870) * W + clock * (12 + (i % 5) * 3) + Math.sin(t) * 7 + g.ox * 1.1, W) - 20 - g.ox, y = wrap(rnd(i, 6, 1870) * H + Math.cos(t * 0.9) * 9 + clock * 3 + g.oy * 1.1, H) - 20 - g.oy;
    g.blend(x, y, 0xffffff, 0.75);
    if (i % 3 === 0) { g.blend(x - 1, y - 1, 0xf4fff0, 0.5); g.blend(x + 1, y - 1, 0xf4fff0, 0.5); g.blend(x, y + 1, 0xd0e0c0, 0.5); }
  }
}

// ---------------- World Legacy, stage 4: the demon lord's castle ----------------
const SEAMS = [0xff5a6a, 0xff8a3a, 0xb060ff];
/** the windows' light comes and goes as clouds cross the moon; on the last floor the seams take fire as he does, and the
 *  sun at the end warms it all */
function drawCastle(g: Gfx, world: number, clock: number, mood: Mood = CALM) {
  const { w, h, ox, oy, col, L } = g, top = world === 23, heat = top ? mood.heat : 0, dawn = top ? mood.dawn : 0;
  const a0 = Math.min(1, Math.floor(mood.act)), hue = mix(SEAMS[a0], SEAMS[a0 + 1], Math.min(1, mood.act - a0)), hr = (hue >> 16) & 255, hg = (hue >> 8) & 255, hb = hue & 255;
  const dim = new Float32Array(256);
  // (one row of the drifting cloud at a time is plenty)
  squares(g, world, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const src = (y - by) * S - bx, row = y * w, Y = y - oy;
      for (let x = ax; x < ex; x++) {
        const p = c.px[src + x], a = p >>> 24, i = row + x;
        if (a === 255) { col[i] = p & 0xffffff; continue; }
        if (a > 127) {
          const q = (x - ox + (Y >> 1) + (clock * 13)) & 255, f = dim[q] || (dim[q] = 0.88 + 0.16 * Math.sin((q / 256) * TAU));
          col[i] = (Math.min(255, ((p >> 16) & 255) * (f + dawn * 0.2)) << 16) | (Math.min(255, ((p >> 8) & 255) * (f + dawn * 0.14)) << 8) | Math.min(255, (p & 255) * f);
          continue;
        }
        if (heat < 0.02) { col[i] = p & 0xffffff; continue; }
        const k = heat * (0.42 + 0.4 * Math.sin(clock * 2.2 + a * 0.057 + (x - ox) * 0.02)) * (1 - dawn);
        col[i] = (Math.min(255, ((p >> 16) & 255) + hr * k) << 16) | (Math.min(255, ((p >> 8) & 255) + hg * k) << 8) | Math.min(255, (p & 255) + hb * k);
      }
    }
  });
  const T = [[0xcfe0ff, 0x8098e8], [0xffe0a0, 0xc09060], [0xffd0d8, 0xe080a0]][world - 21];
  squares(g, world, (c) => {
    glints(g, c, clock, T[0], T[1]);
    const l = c.lamps ?? [];
    for (let i = 0; i < l.length; i += 3) {
      const x = l[i], y = l[i + 1], f = Math.sin(clock * 9 + l[i + 2]) * 0.5;
      g.rect(x - 4, y + 4, 9, 2, 0x5a3a44); g.rect(x - 1, y - 1, 3, 6, 0xf0e4d0); g.rect(x - 4, y + 4, 9, 1, 0xc8985a);
      g.tri(x - 1.6, y - 1, x + 2.6, y - 1, x + 0.5 + f, y - 8, 0x4ae0b0); g.tri(x - 0.4, y - 1, x + 1.4, y - 1, x + 0.5 + f * 0.6, y - 5, 0xe0fff0);
      g.glow(x, y - 3, 46, 0x40d8a8, 0.3 + 0.04 * Math.sin(clock * 6 + l[i + 2]));
    }
  });
  pools(g, clock, [[0x7090ff, 0x9070ff, 0x60b0f0], [0x40c0a0, 0xffb060, 0x5080d0], [0xff5070, 0xc050ff, 0xff9050]][world - 21], 0.17);
  // shafts of that light standing in the air, thin and slow
  if (world !== 22 || dawn) {
    const P = 210, r = [0.5, 0, 0.9 + dawn * 0.4][world - 21], gr = [0.68, 0, 0.5 + dawn * 0.5][world - 21], b = [1.1, 0, 0.72 - dawn * 0.2][world - 21], K = 0.1 + dawn * 0.2;
    for (let y = 0; y < h; y++) {
      const s0 = -ox + (y - oy) * 0.42 + clock * 2;
      for (let x = 0; x < w; x++) {
        const u = wrap(x + s0, P) / P, q = u < 0.24 ? 1 - Math.abs(u - 0.12) / 0.12 : u > 0.5 && u < 0.6 ? 0.6 - Math.abs(u - 0.55) * 12 : 0;
        if (q <= 0) continue;
        const i = (y * w + x) * 3, k = q * K;
        L[i] += k * r; L[i + 1] += k * gr; L[i + 2] += k * b;
      }
    }
  }
}
/** dust in the moonlight; loose pages; embers off the throne, that turn to gold in the morning */
function drawCastleAir(g: Gfx, world: number, clock: number, mood: Mood = CALM) {
  const W = g.w + 40, H = g.h + 40, n = world === 23 ? 40 : 30;
  for (let i = 0; i < n; i++) {
    const up = world === 23 ? -(8 + rnd(i, 1, 2360) * 16) * (1 + mood.heat) : 3 + rnd(i, 1, 2360) * 5, par = i % 5 ? 1 : 1.2, k = 0.4 + 0.5 * Math.sin(clock * (0.8 + rnd(i, 4, 2360)) + i * 1.7);
    if (k < 0.1) continue;
    const x = wrap(rnd(i, 2, 2360) * W + Math.sin(clock * 0.6 + i * 2.1) * 8 + g.ox * par, W) - 20 - g.ox, y = wrap(rnd(i, 3, 2360) * H + clock * up + g.oy * par, H) - 20 - g.oy;
    g.blend(x, y, world === 21 ? (i % 3 ? 0xb8ccff : 0xd8c0ff) : world === 22 ? (i % 3 ? 0xa8f0d8 : 0xffe0a8) : mood.dawn > 0.5 ? 0xffe0a0 : i % 3 ? SEAMS[Math.round(mood.act)] : 0xffd0b0, k * 0.7);
  }
  if (world === 22) for (let i = 0; i < 6; i++) {
    const t = clock * (0.6 + rnd(i, 5, 2361) * 0.4) + i * 2.6, x = wrap(rnd(i, 6, 2361) * W + Math.sin(t) * 14 + clock * 5 + g.ox * 1.1, W) - 20 - g.ox, y = wrap(rnd(i, 7, 2361) * H + clock * (5 + i) + Math.cos(t * 2) * 3 + g.oy * 1.1, H) - 20 - g.oy;
    g.quad(x, y, Math.sin(t) * 0.5, -3, -2.2 * Math.abs(Math.cos(t * 0.7)) - 0.6, 6, 4.4 * Math.abs(Math.cos(t * 0.7)) + 1.2, 0xe8dcc0, 0.32);
  }
}

// ---------------- World Apocalypse, stage 1: the fallen city ----------------
/** what grows between the slabs breathes: a slow swell runs along it, and it gives off light */
function drawRuins(g: Gfx, clock: number) {
  const { w, col } = g;
  squares(g, 24, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) for (let x = ax; x < ex; x++) {
      const p = c.px[(y - by) * S + (x - bx)];
      if (p >>> 24 > 200) { col[y * w + x] = p & 0xffffff; continue; }
      const u = x - g.ox, v = y - g.oy, k = Math.sin(u * 0.045 + v * 0.03 - clock * 2.1) + Math.sin(v * 0.06 - u * 0.02 - clock * 1.3) * 0.7, f = p >>> 24 > 60 ? 1 : k > 1.1 ? 1.22 : k > 0.5 ? 1.1 : k < -1 ? 0.84 : 1;
      col[y * w + x] = (Math.min(255, ((p >> 16) & 255) * f) << 16) | (Math.min(255, ((p >> 8) & 255) * f) << 8) | Math.min(255, (p & 255) * f);
    }
  });
  squares(g, 24, (c) => {
    for (let i = 0; i < c.grain.length; i += 3) { const k = Math.sin(clock * 1.9 + c.grain[i + 2]); if (k > 0.5) g.disc(c.grain[i], c.grain[i + 1], 0.6 + k, 0xffb0c4, 0.7 * k, true); }
    const L = c.lamps ?? [];
    for (let i = 0; i < L.length; i += 3) g.glow(L[i], L[i + 1], 30, L[i + 2] % 3 ? 0xff5a8a : 0xc8f05a, 0.2 + 0.09 * Math.sin(clock * 2 + L[i + 2]));
  });
  pools(g, clock, [0xff9ab0, 0xa8c0ff, 0xd8f090, 0xc0a0ff], 0.11);
}
/** ash and torn paper on the wind, and a spore here and there going up */
function drawAsh(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 26; i++) {
    const t = clock * (0.7 + rnd(i, 1, 2470) * 0.5) + i * 2, x = wrap(rnd(i, 2, 2470) * W - clock * (15 + (i % 5) * 4) + Math.sin(t) * 9 + g.ox * 1.1, W) - 20 - g.ox, y = wrap(rnd(i, 3, 2470) * H + clock * (6 + (i % 4) * 2) + g.oy * 1.1, H) - 20 - g.oy;
    if (i % 9 === 0) { const f = Math.cos(t * 1.7); g.quad(x + 2, y + 6, t * 0.4, -3, -2 * Math.abs(f) - 0.5, 6, 4 * Math.abs(f) + 1, 0x141426, 0.3); g.quad(x, y, t * 0.4, -3, -2 * Math.abs(f) - 0.5, 6, 4 * Math.abs(f) + 1, f > 0 ? 0xd8dce0 : 0xa8acbc, 0.85); }
    else { g.blend(x, y, i & 1 ? 0xb8bcd0 : 0x8a90aa, 0.7); if (i % 3 === 0) g.blend(x + 1, y, 0x9aa0b8, 0.5); }
  }
  for (let i = 0; i < 9; i++) {
    const t = clock * 0.8 + i * 3, x = wrap(rnd(i, 4, 2470) * W + Math.sin(t) * 12 + g.ox, W) - 20 - g.ox, y = wrap(rnd(i, 5, 2470) * H - clock * (8 + (i % 3) * 3) + g.oy, H) - 20 - g.oy, c = i % 3 ? 0xff9ac0 : 0xd8f07a;
    g.glow(x, y, 9, c, 0.3 + 0.12 * Math.sin(t * 2)); g.px(x, y, c, 0.9);
  }
}

/** the drowned station: light plays on the water in a slow net, over whatever lies at the bottom */
function drawSubway(g: Gfx, clock: number) {
  const { w, col, ox, oy } = g, a = clock * 0.9, b = clock * 0.7;
  squares(g, 25, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const v = y - oy, s1 = Math.sin(v * 0.19 + a) * 1.1, s2 = Math.sin(v * 0.14 - b) * 1.3;
      for (let x = ax; x < ex; x++) {
        const p = c.px[(y - by) * S + (x - bx)], o = p >>> 24;
        if (o > 200) { col[y * w + x] = p & 0xffffff; continue; }
        // two sets of ripples cross; where their crests meet, a thread of light
        const u = x - ox, k = Math.sin(u * 0.17 + s2 + b * 1.3) + Math.sin(u * 0.11 - v * 0.21 + s1 - a * 0.8), n = Math.abs(k), sh = o < 60 ? 1 : o < 100 ? 0.8 : 0.5;
        const f = 1 + (n < 0.11 ? 0.3 : n < 0.24 ? 0.13 : k < -1.4 ? -0.1 : 0) * sh, e = n < 0.11 ? 5 * sh : 0;
        col[y * w + x] = (Math.min(255, ((p >> 16) & 255) * f + e * 0.6) << 16) | (Math.min(255, ((p >> 8) & 255) * f + e) << 8) | Math.min(255, (p & 255) * f + e);
      }
    }
  });
  squares(g, 25, (c) => {
    for (let i = 0; i < c.grain.length; i += 3) { const k = Math.sin(clock * 1.6 + c.grain[i + 2]); if (k > 0.4) g.disc(c.grain[i], c.grain[i + 1], 0.5 + k * 0.8, 0xffd0b0, 0.7 * k, true); }
    const L = c.lamps ?? [];
    for (let i = 0; i < L.length; i += 3) {
      const n = L[i + 2];
      if (!(n & 1)) { g.glow(L[i], L[i + 1], 26, n % 3 ? 0xff7a70 : 0x5affc0, 0.24 + 0.1 * Math.sin(clock * 1.7 + n)); continue; }
      // tubes on the pillars: most burn, some stutter
      const bad = n % 5 === 0, on = !bad || Math.sin(clock * 31 + n) + Math.sin(clock * 7.3 + n * 2) > 0.2;
      g.glow(L[i], L[i + 1], 84, n % 4 === 1 ? 0xffe0a8 : 0xa8f0ea, on ? 0.27 : 0.06);
    }
  });
  // drops from the roof: rings where they fall
  for (let i = 0; i < 16; i++) {
    const T = clock * 0.55 + i * 0.37, n = Math.floor(T), f = T - n, x = wrap(rnd(i, n, 2672) * 520 + ox, g.w + 40) - 20 - ox, y = wrap(rnd(i, n, 2673) * 320 + oy, g.h + 40) - 20 - oy;
    if (f < 0.7) { g.ring(x, y, 1 + f * 13, 1, 0xb8f0ec, 0.5 * (1 - f / 0.7), 0.7); if (f > 0.12) g.ring(x, y, (f - 0.12) * 11, 1, 0xb8f0ec, 0.3 * (1 - f / 0.7), 0.7); }
  }
}
/** the ward: the tanks breathe light, it runs along the cables, and whatever was spilled shimmers */
const VATS = [0x6affa0, 0xc07aff, 0xffc060];
function drawWard(g: Gfx, clock: number) {
  const { w, h, col, ox, oy } = g;
  squares(g, 26, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const v = y - oy, s1 = Math.sin(v * 0.11 + clock * 1.1) * 1.4;
      for (let x = ax; x < ex; x++) {
        const p = c.px[(y - by) * S + (x - bx)], o = p >>> 24;
        if (o > 200) { col[y * w + x] = p & 0xffffff; continue; }
        const u = x - ox, k = Math.sin(u * 0.09 + s1 + clock * 0.7) + Math.sin(u * 0.05 - v * 0.13 - clock * 0.9), n = Math.abs(k);
        const f = o < 90 ? 0.98 + 0.1 * Math.sin(clock * 1.3 + (o - 60) * 2) + (n < 0.12 ? 0.18 : 0) : 1 + (n < 0.14 ? 0.22 : 0);
        col[y * w + x] = (Math.min(255, ((p >> 16) & 255) * f) << 16) | (Math.min(255, ((p >> 8) & 255) * f) << 8) | Math.min(255, (p & 255) * f);
      }
    }
    for (let i = 0; i < c.vein.length; i++) {
      const x = bx + (c.vein[i] & (S - 1)), y = by + Math.floor(c.vein[i] / S);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const f = (((c.phase[i] - clock * 0.55) % 1) + 1) % 1;
      if (f < 0.3) { const q = y * w + x, p = col[q], k = 1 + (1 - f / 0.3) * 1.1, e = 60 * (1 - f / 0.3); col[q] = (Math.min(255, ((p >> 16) & 255) * k + e) << 16) | (Math.min(255, ((p >> 8) & 255) * k + e) << 8) | Math.min(255, (p & 255) * k + e); }
    }
  });
  squares(g, 26, (c) => {
    for (let i = 0; i < c.grain.length; i += 3) { const k = Math.sin(clock * 1.6 + c.grain[i + 2]); if (k > 0.4) g.disc(c.grain[i], c.grain[i + 1], 0.5 + k * 0.8, 0xffd0b0, 0.7 * k, true); }
    const L = c.lamps ?? [];
    for (let i = 0; i < L.length; i += 3) { const n = L[i + 2], big = n < 0, hue = VATS[big ? -1 - n : n % 4]; g.glow(L[i], L[i + 1], big ? 132 : 62, hue, (big ? 0.26 : 0.24) + 0.05 * Math.sin(clock * 1.3 + n)); }
  });
  // bubbles rising in the tanks, seen against the pane
  squares(g, 26, (c) => { const L = c.lamps ?? []; for (let i = 0; i < L.length; i += 3) { const n = L[i + 2], big = n < 0, R = big ? 70 : 24, hue = VATS[big ? -1 - n : n % 4]; for (let j = 0; j < (big ? 9 : 4); j++) { const f = (clock * (0.16 + (j % 3) * 0.05) + rnd(j, n, 2770)) % 1, x = L[i] + (rnd(j, n, 2771) - 0.5) * R * 1.5 + Math.sin(clock * 2 + j) * 2, y = L[i + 1] + R * (0.7 - f * 1.4); g.ring(x, y, 1 + (j % 3) * (big ? 1.2 : 0.6), 1, mix(hue, 0xffffff, 0.5), 0.7 * Math.sin(f * Math.PI)); } } });
}
/** a thin vapour of the stuff over everything, and motes in it */
function drawVapour(g: Gfx, clock: number) {
  const W = g.w + 60, H = g.h + 60;
  for (let i = 0; i < 18; i++) {
    const t = clock * 0.5 + i * 2.7, c = VATS[i % 3], x = wrap(rnd(i, 4, 2774) * W + Math.sin(t) * 16 + g.ox * 1.06, W) - 30 - g.ox, y = wrap(rnd(i, 5, 2774) * H - clock * (6 + (i % 4) * 3) + g.oy * 1.06, H) - 30 - g.oy, k = 0.5 + 0.5 * Math.sin(t * 2.3);
    g.glow(x, y, 9, c, 0.12 + 0.2 * k); g.px(x, y, mix(c, 0xffffff, 0.4), 0.5 + 0.5 * k);
  }
}
/** drops on their way down, and spores of light adrift over the water */
function drawDrip(g: Gfx, clock: number) {
  const W = g.w + 40, H = g.h + 40;
  for (let i = 0; i < 16; i++) {
    const T = clock * 0.55 + i * 0.37 + 0.12, n = Math.floor(T), f = T - n;
    if (f > 0.12 ) continue;
    const x = wrap(rnd(i, n, 2672) * 520 + g.ox, W) - 20 - g.ox, y = wrap(rnd(i, n, 2673) * 320 + g.oy, H) - 20 - g.oy, h = (1 - f / 0.12) * 70;
    g.line(x, y - h - 7, x, y - h, 0xd0fffa, 0.6);
  }
  for (let i = 0; i < 15; i++) {
    const t = clock * 0.6 + i * 3, x = wrap(rnd(i, 4, 2674) * W + Math.sin(t) * 14 + g.ox * 1.05, W) - 20 - g.ox, y = wrap(rnd(i, 5, 2674) * H - clock * (5 + (i % 4) * 2) + g.oy * 1.05, H) - 20 - g.oy, c = i % 4 === 0 ? 0xffb890 : i % 4 === 1 ? 0xb8ffc8 : 0x8af0f0, k = 0.5 + 0.5 * Math.sin(t * 2.1);
    g.glow(x, y, 9, c, 0.12 + 0.2 * k); g.px(x, y, c, 0.5 + 0.5 * k);
  }
}

/** the hall over the pool: the water shines from below, what grew out of the channels beats, and the hotter the heart runs, the
 *  more of the pool's blue turns to fire */
function drawReactor(g: Gfx, clock: number, mood: Mood = CALM) {
  const { w, h, col, ox, oy } = g, beat = thump(clock), heat = Math.min(1, mood.heat), dawn = mood.dawn, hot = heat * (1 - dawn);
  squares(g, 27, (c, bx, by, ax, ay, ex, ey) => {
    for (let y = ay; y < ey; y++) {
      const v = y - oy, s1 = Math.sin(v * 0.09 + clock * 1.2) * 1.6, s2 = v * 0.12 + clock * 0.8;
      for (let x = ax; x < ex; x++) {
        const p = c.px[(y - by) * S + (x - bx)], o = p >>> 24;
        if (o > 200) { col[y * w + x] = p & 0xffffff; continue; }
        const u = x - ox, n = Math.abs(Math.sin(u * 0.075 + s1 + clock * 0.6) + Math.sin(u * 0.045 - s2)), f = 1 + 0.08 * Math.sin(u * 0.02 + v * 0.025 - clock * 1.4) + (n < 0.11 ? 0.26 : 0);
        let R = ((p >> 16) & 255) * f, G = ((p >> 8) & 255) * f, B = (p & 255) * f;
        // the same light, gone from blue to fire
        if (hot > 0.02) { const l = B; R += (Math.min(255, l * 1.15) - R) * hot * 0.9; G += (l * 0.42 - G) * hot * 0.75; B += (l * 0.34 - B) * hot * 0.9; }
        if (dawn > 0.02) { R += (B * 0.9 - R) * dawn * 0.6; G += (B * 0.96 - G) * dawn * 0.5; }
        col[y * w + x] = (Math.min(255, R) << 16) | (Math.min(255, G) << 8) | Math.min(255, B);
      }
    }
    for (let i = 0; i < c.vein.length; i++) {
      const x = bx + (c.vein[i] & (S - 1)), y = by + (c.vein[i] >> 6);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const k = thump(clock - c.phase[i] * 0.22) * (1 - dawn) * (0.55 + hot * 0.5), q = y * w + x, z = col[q];
      col[q] = (Math.min(255, ((z >> 16) & 255) * (1 + k * 0.5) + 34 * k) << 16) | (Math.min(255, ((z >> 8) & 255) * (1 + k * 0.6) + 16 * k) << 8) | Math.min(255, (z & 255) * (1 + k * 0.4) + 14 * k);
    }
  });
  squares(g, 27, (c) => {
    for (let i = 0; i < c.grain.length; i += 3) { const k = thump(clock - 0.1 - c.grain[i + 2] * 0.02) * (1 - dawn); if (k > 0.15) g.disc(c.grain[i], c.grain[i + 1], 0.6 + k * 1.1, 0xffb09a, 0.75 * k, true); }
    const L = c.lamps ?? [];
    for (let i = 0; i < L.length; i += 3) { const n = L[i + 2], red = n & 1; if (red) g.glow(L[i], L[i + 1], 40, 0xff5a5a, (0.14 + 0.24 * beat) * (1 - dawn * 0.7)); else g.glow(L[i], L[i + 1], 54, hot > 0.5 ? 0xff8a4a : 0x5ac8ff, 0.3 + 0.05 * Math.sin(clock * 1.7 + n)); }
  });
  pools(g, clock, dawn > 0.5 ? [0xb0e8ff, 0xffffff, 0xc8ffe8] : hot > 0.4 ? [0xff5a3a, 0xff8a3a, 0xff3a5a] : [0x3a9aff, 0x40d0ff, 0x5a7aff], 0.17 + hot * 0.05 * beat + dawn * 0.12);
}
/** what the core gives off: motes of blue light rising, that turn to embers as it heats up */
function drawSparks(g: Gfx, clock: number, mood: Mood = CALM) {
  const W = g.w + 40, H = g.h + 40, hot = mood.heat * (1 - mood.dawn), n = 26 + Math.round(hot * 26);
  for (let i = 0; i < n; i++) {
    const t = clock * (0.5 + hot * 0.5) + i * 1.9, x = wrap(rnd(i, 4, 2784) * W + Math.sin(t) * 10 + g.ox * (i % 4 ? 1.05 : 1.2), W) - 20 - g.ox, y = wrap(rnd(i, 5, 2784) * H - clock * (7 + (i % 5) * 4) * (1 + hot * 1.4) + g.oy * (i % 4 ? 1.05 : 1.2), H) - 20 - g.oy, k = 0.5 + 0.5 * Math.sin(t * 2.7), c = rnd(i, 6, 2784) < hot ? (i & 1 ? 0xffa050 : 0xff6a4a) : i & 1 ? 0x8ae4ff : 0x5aa8ff;
    if (i % 3 === 0) g.glow(x, y, 8, c, 0.1 + 0.2 * k);
    g.line(x, y, x, y - 1 - hot * 2, mix(c, 0xffffff, 0.35), 0.35 + 0.5 * k);
  }
}

export function drawGround(g: Gfx, world: number, clock: number, festive: boolean, mood?: Mood) {
  yule = world < 6 ? +festive : 0;
  if (world === 6) return drawFactory(g, clock);
  if (world === 7) return drawMaze(g, clock);
  if (world === 8) return drawPalace(g, clock);
  if (world === 13) return drawLast(g, clock, mood);
  if (world === 14) return drawHeaven(g, clock);
  if (world === 15) return drawGarden(g, clock);
  if (world === 17) return drawDuel(g, clock, mood);
  if (world === 16) return drawChoirFloor(g, clock);
  if (world === 18) return drawMeadow(g, clock);
  if (world === 19) return drawWoods(g, clock);
  if (world === 20) return drawFort(g, clock);
  if (world === 24) return drawRuins(g, clock);
  if (world === 25) return drawSubway(g, clock);
  if (world === 26) return drawWard(g, clock);
  if (world === 27) return drawReactor(g, clock, mood);
  if (world > 20) return drawCastle(g, world, clock, mood);
  if (world === 4) {
    drawThrone(g, clock, mood);
    if (yule) drawCandles(g, 4, clock);
    return;
  }
  if (world === 5) {
    drawSquare(g, clock);
    drawCandles(g, 5, clock);
    return;
  }
  (world === 2 ? drawForge : world === 3 ? drawIce : drawStone)(g, clock);
  if (yule) drawCandles(g, world, clock);
  if (yule && world !== 2) drawLamps(g, world, clock, world === 3);
}
/** ask for the squares of a floor that is about to be stood on */
export function prewarm(g: Gfx, world: number) {
  squares(g, world, () => undefined);
}
/** what floats in the air just above it */
export function drawAir(g: Gfx, world: number, clock: number, mood?: Mood) {
  if (world === 6) return drawBits(g, clock);
  if (world === 7) return drawStray(g, clock);
  if (world === 8) return drawFoil(g, clock);
  if (world === 13) return drawSquares(g, clock, mood);
  if (world === 14) return drawMotes(g, clock);
  if (world === 15) return drawFireflies(g, clock);
  if (world === 17) return drawPlumes(g, clock, mood);
  if (world === 16) return drawIncense(g, clock);
  if (world === 18) return drawButterflies(g, clock);
  if (world === 19) return drawCanopy(g, clock);
  if (world === 20) return drawSmoke(g, clock);
  if (world === 24) return drawAsh(g, clock);
  if (world === 25) return drawDrip(g, clock);
  if (world === 26) return drawVapour(g, clock);
  if (world === 27) return drawSparks(g, clock, mood);
  if (world > 20) return drawCastleAir(g, world, clock, mood);
  if (yule) {
    if (world === 1) drawFlurry(g, clock, 44, 0xd8dcff, 0x8c92d0);
    else if (world === 2) drawFlurry(g, clock, 40, 0xf0e8e4, 0xa09aa4, true);
    else if (world === 4) drawFlurry(g, clock, 34, 0xfff0d0, 0xb8a4a8);
  }
  if (world === 4) return drawRise(g, clock, mood);
  (world === 2 ? drawEmbers : world === 3 || world === 5 ? drawSnow : drawDust)(g, clock);
}
