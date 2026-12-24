// Shapes the advanced skills are drawn with. Few, large and solid: a gradient to a crisp edge instead of thin
// circles, curved blades instead of straight strokes, one body instead of many blobs.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, mix, rand } from '../engine/math';
import { Fuel, flameTongue, flowNoise, tileNoise } from './fire';
import type { Ent, JobCtl } from './jobs';
import { scorched } from './skillArt';

const { cos, sin, PI } = Math;
export const INK = 0x0c0a14;
type Pt = [number, number];

/** visible pixels of a box round (x, y) */
export function span(g: Gfx, x: number, y: number, rx: number, ry: number) {
  return [Math.max(Math.floor(x - rx), Math.ceil(-g.ox)), Math.min(Math.ceil(x + rx), Math.floor(g.w - g.ox) - 1), Math.max(Math.floor(y - ry), Math.ceil(-g.oy)), Math.min(Math.ceil(y + ry), Math.floor(g.h - g.oy) - 1)];
}

/** held ground, flat as a tile: an even tint, a solid border and a second line inside it */
export function zone(g: Gfx, x: number, y: number, R: number, c: number, edge: number, k: number) {
  if (R < 2 || k <= 0.01) return;
  const [x0, x1, y0, y1] = span(g, x, y, R, R);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const d = R - Math.hypot(ix + 0.5 - x, iy + 0.5 - y);
      if (d < 0) continue;
      if (d < 2) {
        g.blend(ix, iy, edge, 0.95 * k);
        g.lit(ix, iy, c, 0.3 * k);
      } else if (d >= 5 && d < 6) g.blend(ix, iy, c, 0.6 * k);
      else g.blend(ix, iy, c, (d < 5 ? 0.2 : 0.11) * k);
    }
}

/** a wave running outward over the floor: a hard front, torn into streaks behind */
export function front(g: Gfx, x: number, y: number, r: number, w: number, c: number, k: number) {
  if (r < 1 || k <= 0.01) return;
  w = Math.min(w, r * 0.6);
  const [x0, x1, y0, y1] = span(g, x, y, r, r), r2 = r * r, in2 = Math.max(0, r - w) ** 2, edge = mix(c, 0xffffff, clamp(k * 0.8, 0, 0.8));
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, q = dx * dx + dy * dy;
      if (q > r2 || q < in2) continue;
      // every streak has its own length
      const s = Math.floor(((Math.atan2(dy, dx) + PI) / TAU) * 56), u = (r - Math.sqrt(q)) / w, far = 0.14 + 0.86 * Math.pow(hash2(s, 31), 1.7);
      if (u > far) continue;
      const v = 1 - u / far;
      g.blend(ix, iy, v > 0.72 ? edge : c, Math.min(1, k * (0.25 + 0.75 * v)));
      g.lit(ix, iy, c, v * 0.25 * k);
    }
}

/** light torn out of a point: long thin spikes, no two alike */
export function rays(g: Gfx, x: number, y: number, r: number, n: number, seed: number, c: number, k: number, w = 0.11) {
  if (k <= 0.01) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (hash2(i, seed) - 0.5) * (TAU / n) * 0.8, L = r * (0.45 + 0.55 * hash2(seed, i)), h = L * w * (0.7 + 0.6 * hash2(i + 9, seed));
    for (const [q, col] of [[1, c], [0.45, 0xffffff]] as const) g.poly([x + cos(a) * L, y + sin(a) * L, x - sin(a) * h * q, y + cos(a) * h * q, x - cos(a) * h, y - sin(a) * h, x + sin(a) * h * q, y - cos(a) * h * q], col, k, true);
  }
}

/** a blade of air or light bent along a circle: thick in the middle, nothing at the ends */
export function crescent(g: Gfx, x: number, y: number, r: number, a0: number, a1: number, w: number, c: number, k: number, core = 0xffffff) {
  if (k <= 0.01 || r < 1) return;
  const n = Math.max(6, Math.ceil((Math.abs(a1 - a0) * r) / 5));
  for (const [q, col] of [[1, c], [0.42, core]] as const) {
    let px = 0, py = 0, pr = 0, qy = 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = a0 + (a1 - a0) * u, h = Math.max(0.35, w * q * Math.pow(sin(u * PI), 0.75)), ca = cos(a), sa = sin(a), ox = x + ca * r, oy = y + sa * r, inr = Math.max(0, r - h);
      if (i) g.poly([px, py, ox, oy, x + ca * inr, y + sa * inr, pr, qy], col, k, true);
      px = ox;
      py = oy;
      pr = x + ca * inr;
      qy = y + sa * inr;
    }
  }
  const m = (a0 + a1) / 2;
  g.glow(x + cos(m) * r, y + sin(m) * r, r * 0.7, c, 0.22 * k);
}

/** one curved horn: thorn, claw, tooth of a star or a sabre. It leaves its root along `a` and turns by `bend` on the way */
export function horn(g: Gfx, x: number, y: number, a: number, len: number, w: number, bend: number, light: number, dark: number, k = 1, rim = 0) {
  if (len < 2 || w < 0.6) return;
  const n = 9, L: Pt[] = [], M: Pt[] = [], R: Pt[] = [], O: Pt[] = [], P: Pt[] = [];
  let px = x, py = y;
  for (let i = 0; i <= n; i++) {
    const u = i / n, b = a + bend * u * u, h = (w / 2) * Math.pow(1 - u, 0.72), nx = -sin(b), ny = cos(b), e = i === n ? 0 : 1.3;
    L.push([px + nx * h, py + ny * h]);
    R.push([px - nx * h, py - ny * h]);
    M.push([px, py]);
    O.push([px + nx * (h + e) + (i === n ? cos(b) * 1.6 : 0), py + ny * (h + e) + (i === n ? sin(b) * 1.6 : 0)]);
    P.push([px - nx * (h + e) + (i === n ? cos(b) * 1.6 : 0), py - ny * (h + e) + (i === n ? sin(b) * 1.6 : 0)]);
    px += (cos(b) * len) / n;
    py += (sin(b) * len) / n;
  }
  const strip = (A: Pt[], B: Pt[], c: number) => {
    for (let i = 0; i < n; i++) g.poly([...A[i], ...A[i + 1], ...B[i + 1], ...B[i]], c, k);
  };
  strip(O, P, INK);
  // the side that looks up and left catches the light
  const up = -sin(a + bend * 0.4) + -cos(a + bend * 0.4) < 0;
  strip(L, M, up ? light : dark);
  strip(M, R, up ? dark : light);
  if (rim) for (let i = 0; i < n; i++) g.line(...(up ? L : R)[i], ...(up ? L : R)[i + 1], rim, k);
}

/** cracks that wander out from a point; f = how far they have run, hot = how much they still glow */
export function cracks(g: Gfx, x: number, y: number, R: number, n: number, seed: number, f: number, hot: number, c: number, k: number) {
  const S = 8;
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + hash2(i, seed) * 0.5, px = x, py = y;
    const far = R * (0.65 + 0.45 * hash2(seed, i + 3));
    for (let q = 0; q < S * f; q++) {
      a += (hash2(i * 7 + q, seed) - 0.5) * 0.9;
      const L = (far / S) * (0.7 + 0.6 * hash2(q, i + seed)), qx = px + cos(a) * L, qy = py + sin(a) * L * 0.92, w = 4.4 * (1 - q / S) + 0.8;
      g.beam(px, py, qx, qy, w, 0x0a0608, 0.85 * k);
      if (hot > 0.02) {
        g.beam(px, py, qx, qy, Math.max(0.8, w * 0.45), c, hot * k);
        g.glowLine(px, py, qx, qy, 6, c, 0.22 * hot * k);
      }
      if (q === 3) {
        const b = a + (hash2(i, 77) > 0.5 ? 0.9 : -0.9);
        g.beam(qx, qy, qx + cos(b) * L * 1.2, qy + sin(b) * L * 1.2, 1.4, hot > 0.3 ? c : 0x0a0608, 0.8 * k);
      }
      px = qx;
      py = qy;
    }
  }
}

/** where a blow will land: four heavy corners closing on the spot */
export function brackets(g: Gfx, x: number, y: number, r: number, rot: number, c: number, k: number) {
  for (let i = 0; i < 4; i++) {
    const a = rot + PI / 4 + (i * PI) / 2, q = r * 1.25, bx = x + cos(a) * q, by = y + sin(a) * q, L = r * 0.45;
    for (const b of [a + PI * 0.75, a - PI * 0.75]) {
      g.beam(bx, by, bx + cos(b) * L, by + sin(b) * L, 4.4, INK, 0.8 * k);
      g.beam(bx, by, bx + cos(b) * L, by + sin(b) * L, 2.4, c, k);
    }
  }
}

/** an arrow of light with a solid head and swept vanes; the tip is at (x, y) */
export function arrow(g: Gfx, x: number, y: number, a: number, L: number, w: number, k: number, tail = 0) {
  const ca = cos(a), sa = sin(a), p = (u: number, v: number): Pt => [x + ca * u - sa * v, y + sa * u + ca * v];
  if (tail > 0) {
    // the light it drags behind it
    g.poly([...p(-L * 0.3, w * 0.5), ...p(-L - tail, 0), ...p(-L * 0.3, -w * 0.5)], 0xb8f04a, 0.45 * k, true);
    g.glowLine(...p(0, 0), ...p(-L - tail * 0.7, 0), 5 + w * 1.6, 0xb8f04a, 0.35 * k);
  }
  const s = Math.max(1, w * 0.34);
  if (w > 2) {
    g.beam(...p(-L, 0), ...p(-w * 2, 0), s + 2.4, 0x2a4a0c, 0.9 * k);
    g.poly([...p(3, 0), ...p(-w * 3.4, w * 1.5 + 1.4), ...p(-w * 2 - 1.4, 0), ...p(-w * 3.4, -w * 1.5 - 1.4)], 0x2a4a0c, 0.9 * k);
  }
  g.beam(...p(-L, 0), ...p(-w * 2, 0), s, 0xf4ffc8, k);
  g.poly([...p(0, 0), ...p(-w * 3.2, w * 1.4), ...p(-w * 2, 0)], 0x9ad42a, k);
  g.poly([...p(0, 0), ...p(-w * 3.2, -w * 1.4), ...p(-w * 2, 0)], 0xffffff, k);
  // two vanes, each one solid piece
  for (const d of [-1, 1]) {
    const q = [...p(-L + w * 3.6, d * s * 0.5), ...p(-L + w * 1.6, d * w * 1.35), ...p(-L - w * 1.8, d * w * 1.35), ...p(-L, d * s * 0.5)];
    g.poly(q, d < 0 ? 0xe8ffa0 : 0x8ac82a, k);
  }
  g.glowLine(...p(-L, 0), ...p(0, 0), 5 + w * 1.4, 0xb8f04a, 0.35 * k);
}

/** a sheet of lava under a breaking crust, one body however many wells feed it */
export function lava(g: Gfx, wells: { x: number; y: number; r: number }[], t: number, cool: number, k: number) {
  const on = wells.filter((w) => w.r > 1);
  if (!on.length || k <= 0.01) return;
  const bx0 = Math.min(...on.map((w) => w.x - w.r * 1.7)), bx1 = Math.max(...on.map((w) => w.x + w.r * 1.7)), by0 = Math.min(...on.map((w) => w.y - w.r * 1.7)), by1 = Math.max(...on.map((w) => w.y + w.r * 1.7));
  const [x0, x1, y0, y1] = span(g, (bx0 + bx1) / 2, (by0 + by1) / 2, (bx1 - bx0) / 2, (by1 - by0) / 2);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      let f = 0;
      for (const w of on) {
        const dx = ix + 0.5 - w.x, dy = (iy + 0.5 - w.y) * 1.12, q = 1 - (dx * dx + dy * dy) / (w.r * w.r * 2.6);
        if (q > 0) f += q * q;
      }
      if (f < 0.12) continue;
      const e = f - 0.24 - 0.62 * tileNoise(ix * 1.3 + 70, iy * 1.3 + 20);
      if (e < -0.07) continue;
      if (e < 0) {
        // scorched lip
        g.blend(ix, iy, 0x120608, 0.8 * k);
        continue;
      }
      // plates of crust ride on it; the seams between them stay hot longest
      const n = tileNoise(ix * 0.55 + t * 1.6, iy * 0.62 - t * 0.9), m = tileNoise(ix * 0.95 - t * 1.2 + 40, iy * 1.05 + 90), seam = Math.abs(n - 0.5 + (m - 0.5) * 0.35), wide = 0.2 * (1 - cool * 0.78);
      const hot = clamp(1 - seam / wide, 0, 1), deep = clamp(e / 0.5, 0, 1), v = hot * (0.45 + 0.55 * deep) * (1 - cool * 0.45);
      const c = v > 0.78 ? 0xffe890 : v > 0.5 ? 0xffb030 : v > 0.22 ? 0xf0601a : mix(mix(0x5a160c, 0x34100c, m), 0x1c0e10, clamp(cool * 1.1, 0, 0.9));
      g.blend(ix, iy, c, k);
      g.lit(ix, iy, 0xff6a1e, (0.05 + v * 0.3) * (1 - cool * 0.7) * k);
    }
}

/** a crag thrown up out of the floor: broken top, one lit face; foot at (x, y) */
export function crag(g: Gfx, x: number, y: number, w: number, h: number, lean: number, seed: number) {
  if (h < 2) return;
  g.ellipse(x, y + 1, w * 1.35, w * 0.62, 0x0a0608, 0.75, true);
  const j = (i: number) => hash2(i, seed) - 0.5, tx = x + lean, ty = y - h;
  // silhouette, clockwise from the left foot
  const A: Pt = [x - w, y], B: Pt = [x - w * 0.86 + lean * 0.35 + j(1) * 3, y - h * (0.5 + 0.16 * j(2))], C: Pt = [tx - w * 0.34, ty + h * 0.1 * hash2(seed, 5)], D: Pt = [tx + w * 0.1, ty], E: Pt = [tx + w * 0.42, ty + h * 0.2], F: Pt = [x + w * 0.9 + lean * 0.4 + j(3) * 3, y - h * (0.36 + 0.16 * j(4))], G: Pt = [x + w, y];
  const M: Pt = [x + w * 0.12, y + w * 0.32], N: Pt = [x + w * 0.2 + lean * 0.45, y - h * 0.48];
  const grow = (p: Pt): Pt => [p[0] + Math.sign(p[0] - x - lean * 0.4) * 1.3, p[1] - (p[1] < y - 2 ? 1.3 : -1.3)];
  g.poly([M, A, B, C, D, E, F, G].flatMap(grow), INK);
  g.poly([M, A, B, C, D, N].flat(), 0x86664e);
  g.poly([M, N, D, E, F, G].flat(), 0x3e2b28);
  g.poly([N, C, D, E].flat(), 0x5e463a);
  // the lit edge, and a chipped face
  g.poly([B[0], B[1], C[0], C[1], D[0], D[1], C[0] + w * 0.16, C[1] + h * 0.12, B[0] + w * 0.26, B[1] + h * 0.03], 0xf0d0a0);
  g.line(...D, ...N, 0xf0d0a0, 0.7);
  g.line(...N, ...M, 0x2a1c1a);
  // it is still hot where it left the ground
  g.glow(x, y + 2, w * 1.7, 0xff8a2a, 0.28);
}

/** how strongly a thing that lives dur seconds shows: in over `a`, out over `b` */
export const inOut = (e: Ent, a: number, b: number) => clamp(Math.min(e.t / a, (e.dur - e.t) / b), 0, 1);

/** the moment of a blow: torn light over it and one wave under it */
export function strike(c: JobCtl, x: number, y: number, r: number, col: number, dur = 0.38, spikes = 14) {
  const seed = rand(0, 99);
  c.add(dur, {
    floor: (g, e) => {
      const q = e.t / dur;
      front(g, x, y, r * (0.25 + 0.75 * ease.outCubic(q)), r * 0.24 * (1 - q * 0.6), col, (1 - q) * 0.95);
    },
    over: (g, e) => {
      const q = e.t / (dur * 0.6);
      if (q < 1 && spikes) rays(g, x, y, r * (0.7 + 0.5 * ease.outCubic(q)), spikes, seed, col, (1 - q) * 0.95, 0.09 * (1 - q * 0.6));
    },
  });
}

/** a river of light or fire pouring out of (x, y) along `a`; cols run from its torn edge to its heart */
export function torrent(g: Gfx, x: number, y: number, a: number, L: number, w: number, t: number, k: number, cols: [number, number, number, number], tear = 0.6) {
  if (w < 0.8 || k <= 0.01) return;
  const ca = cos(a), sa = sin(a), m = w * 1.4, mx = x + (ca * L) / 2, my = y + (sa * L) / 2, [x0, x1, y0, y1] = span(g, mx, my, Math.abs((ca * L) / 2) + m, Math.abs((sa * L) / 2) + m);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, v = -dx * sa + dy * ca;
      if (Math.abs(v) > m) continue;
      const u = dx * ca + dy * sa;
      if (u < -w * 0.5 || u > L) continue;
      // it swells out of the mouth, pulses on its way and frays at the far end
      const half = w * (u < 0 ? Math.sqrt(1 - ((u / w) * 2) ** 2) * 0.55 : Math.min(1, 0.55 + u / 46)) * (1 + 0.09 * sin(u * 0.13 - t * 34)), end = Math.min(1, (L - u) / 26);
      const n = flowNoise(u * 0.2 - t * 62, v * 0.55 + 40), f = flowNoise(u * 0.42 - t * 96, v * 1.1 + 90), s = 1 - Math.abs(v) / half + (n - 0.5) * tear - (1 - end) * (0.5 + f * 0.6);
      if (s < 0.03) continue;
      const q = s + (f - 0.5) * 0.24, c = q > 0.7 ? cols[3] : q > 0.44 ? cols[2] : q > 0.2 ? cols[1] : cols[0];
      g.blend(ix, iy, c, (s < 0.1 ? 0.6 : 1) * k);
      g.lit(ix, iy, cols[1], (0.06 + Math.min(1, s) * 0.16) * k);
    }
}

// ---------------- berserker → inferno ----------------
/** fire standing straight up out of the ground */
export function firePillar(c: JobCtl, x: number, y: number, H: number) {
  const fx = c.run.fx, seed = rand(0, 99);
  fx.light(x, y, 60, 0xff6a1e, 0.9, 0.35);
  fx.sparks(x, y, -PI / 2, 0.6, 9, 260, 0xff9a3a, 0xffffff, 0.45);
  for (let i = 0; i < 9; i++) fx.flame(x + rand(-7, 7), y + rand(-3, 3), rand(-24, 24), rand(-190, -70), rand(0.35, 0.65), rand(3.5, 6), Fuel.Fire, { heat: 1.2, drag: 2.4 });
  c.add(0.65, {
    floor: (g, e) => scorched(g, x, y + 2, 18, (1 - e.t / e.dur) * 1.5, inOut(e, 0.05, 0.3), e.t, 0xff5a1a),
    over: (g, e) => {
      const k = e.t < 0.1 ? ease.outCubic(e.t / 0.1) : 1 - ease.inQuad(clamp((e.t - 0.25) / 0.4, 0, 1));
      for (const [dx, w, h] of [[-7, 11, 0.6], [7, 11, 0.66], [0, 19, 1]]) flameTongue(g, x + dx, y + 4, w * (0.4 + 0.6 * k), H * h * k, e.t, seed + dx, Fuel.Fire);
      g.glow(x, y - H * 0.4 * k, H * 0.7, 0xff6a1e, 0.45 * k);
    },
  });
}

/** night falls on the floor, but only for the one whose skill it is: a teammate must still see what is coming */
export function dusk(c: JobCtl, g: Gfx, col: number, k: number) {
  if (!c.puppet) g.rectBlend(-g.ox, -g.oy, g.w, g.h, col, k);
}
