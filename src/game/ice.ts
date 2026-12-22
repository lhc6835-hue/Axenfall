// Draws the frost spire's floor from squares baked by iceBake.ts, and lights them every frame.
import type { Gfx } from '../engine/gfx';
import { bake, bakeDeep, DEEP, rnd, S, type Chunk } from './iceBake';

const KEEP = 320;

// ---------------- drawing ----------------
const chunks = new Map<number, Chunk>();
const asked = new Set<number>();
const keyOf = (cx: number, cy: number) => (cx + 32768) * 65536 + (cy + 32768);
/** clear ice, shown for the moment before a square is ready */
const blank: Chunk = { px: new Uint32Array(S * S).fill(((150 << 24) | 0x132036) >>> 0), vein: new Uint16Array(0), phase: new Float32Array(0), grain: [] };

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
      worker = new Worker(new URL('./ice.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => keep(keyOf(e.data.cx, e.data.cy), e.data.chunk);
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
function want(cx: number, cy: number) {
  const k = keyOf(cx, cy);
  if (chunks.has(k) || asked.has(k)) return false;
  const w = baker();
  if (w) {
    asked.add(k);
    w.postMessage([cx, cy]);
    return false;
  }
  keep(k, bake(cx, cy));
  return true;
}

let deep: Uint8Array | null = null;
let sky = new Float32Array(0);

export function drawIce(g: Gfx, clock: number) {
  deep ??= bakeDeep();
  const { w, h, ox, oy, col, L } = g;
  const x0 = Math.floor(-ox / S), x1 = Math.floor((w - 1 - ox) / S), y0 = Math.floor(-oy / S), y1 = Math.floor((h - 1 - oy) / S);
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
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const c = chunks.get(keyOf(cx, cy)) ?? blank, bx = cx * S + ox, by = cy * S + oy;
      const ax = Math.max(0, bx), ex = Math.min(w, bx + S), ay = Math.max(0, by), ey = Math.min(h, by + S);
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
          const p = c.px[src + x], gl = p >>> 24, k = (deep[dr + ((x - dx) & M)] * gl) >> 8, i = row + x;
          // gloss never lets the sum pass 255 per channel: the ice is dark where it is clear
          col[i] = (p & 0xffffff) + (((k * 40) >> 8) << 16) + (((k * 88) >> 8) << 8) + ((k * 118) >> 8);
          if (gn + vi > 0.02) {
            const m = gl * 0.0004, i3 = i * 3;
            L[i3] += (gn * 0.12 + vi * 0.62) * m;
            L[i3 + 1] += (gn + vi * 0.32) * m;
            L[i3 + 2] += (gn * 0.72 + vi) * m;
          }
          gn += dg;
          vi += dv;
        }
      }
      // light runs along the fractures in slow pulses
      for (let q = 0; q < c.vein.length; q++) {
        const s = Math.sin(c.phase[q] - clock * 1.1);
        if (s < 0.55) continue;
        const v = c.vein[q], x = bx + (v & 63), y = by + (v >> 6);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const k = (s - 0.55) * 0.95, i = (y * w + x) * 3;
        L[i] += k * 0.3;
        L[i + 1] += k * 0.78;
        L[i + 2] += k;
      }
      for (let q = 0; q < c.grain.length; q += 3) {
        const s = Math.sin(clock * 1.7 + c.grain[q + 2] + (ox + oy) * 0.03);
        if (s < 0.9) continue;
        const x = c.grain[q], y = c.grain[q + 1], k = (s - 0.9) * 9;
        g.px(x, y, 0xe8fbff, k);
        if (k > 0.55) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.blend(x + a, y + b, 0x9adcf0, k * 0.4);
      }
    }
  // what is in sight first, then the ring around it, so walking never outruns the floor
  let done = false;
  for (let ring = 0; ring <= 2 && !done; ring++)
    for (let cy = y0 - ring; cy <= y1 + ring && !done; cy++)
      for (let cx = x0 - ring; cx <= x1 + ring && !done; cx++) {
        if (ring && cy > y0 - ring && cy < y1 + ring && cx > x0 - ring && cx < x1 + ring) continue;
        done = want(cx, cy);
      }
}

/** snow in the air: three depths of flakes, and powder the wind drags over the floor */
export function drawSnow(g: Gfx, clock: number) {
  const W = g.w + 60, H = g.h + 40, wrap = (v: number, m: number) => ((v % m) + m) % m;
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
