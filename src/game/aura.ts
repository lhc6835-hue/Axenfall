// What a job looks like: an aura round the cube, each with a motion of its own. Hardly anything is worn on the body,
// so the skin underneath stays in plain sight; only the ninja's scarf and the paladin's halo remain.
import { kingAura } from './arcadeJob';
import { heraldAura } from './heavenJob';
import { heroAura } from './legacyJob';
import { snowing } from './yuleJob';
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, mix } from '../engine/math';
import type { JobDef } from './data';
import { drawAdvanced } from './auraAdv';
import { Fuel, flameTongue, tileNoise } from './fire';

const { sin, cos, PI } = Math;

/** how the cube stands right now, for everything that follows it */
export interface Pose {
  ang: number;
  sx: number;
  sy: number;
  /** -1 left … 1 right, passing through 0 on a turn */
  face: number;
  /** softened velocity: auras stream against it */
  vx: number;
  vy: number;
  /** wing beat phase and size */
  ph: number;
  wing: number;
  /** 0..1 how worked up it is (the berserker's lost health) */
  rage: number;
  /** the divine archer's bow while a skill holds it: where it points, how far it is drawn, how large it is */
  bow?: { a: number; draw: number; s: number } | null;
}

/** faint edge to bright heart */
export type Tones = [number, number, number, number];
const STEP = [0.1, 0.3, 0.52, 0.76], VEIL = [0.26, 0.44, 0.64, 0.85];

/** paint a patch of light in four flat tones; `f` says how strong it is at an offset from (x, y) */
export function field(g: Gfx, x: number, y: number, rx: number, up: number, down: number, tones: Tones, f: (dx: number, dy: number) => number, power = 1, light = 0.1) {
  for (let iy = Math.floor(-up); iy <= down; iy++)
    for (let ix = Math.floor(-rx); ix <= rx; ix++) {
      const v = f(ix + 0.5, iy + 0.5);
      if (v < STEP[0]) continue;
      const i = v < STEP[1] ? 0 : v < STEP[2] ? 1 : v < STEP[3] ? 2 : 3;
      g.blend(x + ix, y + iy, tones[i], VEIL[i] * power);
      if (light) g.lit(x + ix, y + iy, tones[i], v * light * power);
    }
}
/** distance from the cube's sides */
export const off = (dx: number, dy: number) => Math.hypot(Math.max(0, Math.abs(dx) - 4.5), Math.max(0, Math.abs(dy) - 4.5));

/** a rising mantle: `side` wide, `top` tall, torn by noise that climbs at `spd` */
export function mantle(g: Gfx, x: number, y: number, t: number, w: Pose, tones: Tones, side: number, top: number, spd: number, tear: number, power = 1, grain = 1) {
  field(
    g, x, y, side + 11, top + 7, 8, tones,
    (dx, dy) => {
      const h = Math.max(0, 5 - dy) / (top + 5);
      // it leans away from the motion, the more the higher it reaches
      const u = dx + clamp(w.vx * 0.075, -6, 6) * h, d = off(u, dy) * 0.6 + off(dx, dy) * 0.4, R = dy < 0 ? side + (top - side) * clamp(1 - Math.abs(u) / (side + 6), 0, 1) : side;
      const n = tileNoise(u * grain + 60, dy * 0.8 * grain + t * spd);
      return (1 - d / R) * (1 - tear + tear * 1.7 * n) - tear * 0.22 - (dy > 5 ? (dy - 5) * 0.25 : 0);
    },
    power,
  );
}

/** one tongue of flame pointing any way */
export function plume(g: Gfx, x: number, y: number, a: number, L: number, wide: number, t: number, seed: number, tones: Tones) {
  const ca = cos(a), sa = sin(a), R = L + 2, s = seed * 31;
  field(
    g, x, y, R, R, R, tones,
    (dx, dy) => {
      const u = dx * ca + dy * sa;
      if (u < 0 || u > L) return 0;
      const k = u / L, v = -dx * sa + dy * ca + (tileNoise(s, u * 1.2 - t * 40) - 0.5) * 4 * k, half = wide * Math.min(1, 0.55 + k * 2.4) * Math.pow(1 - k, 0.7) + 0.3;
      const q = 1 - Math.abs(v) / half;
      return q <= 0 ? 0 : 0.26 + q * (1.1 - k * 0.8) * (0.6 + 0.6 * tileNoise(u - t * 52 + s, v * 1.4 + s));
    },
    1,
    0.13,
  );
}

/** a jagged spark from angle a to angle b round the body */
export function arcBolt(g: Gfx, x: number, y: number, a: number, b: number, r: number, seed: number, c: number, core: number) {
  const N = 6;
  let px = 0, py = 0;
  for (let i = 0; i <= N; i++) {
    const k = i / N, q = a + (b - a) * k, rr = r + (hash2(seed + i, seed * 3) - 0.5) * 7 * (i && i < N ? 1 : 0.3), nx = x + cos(q) * rr, ny = y + sin(q) * rr;
    if (i) {
      g.beam(px, py, nx, ny, 2.2, c, 0.55);
      g.line(px, py, nx, ny, core);
      g.glowLine(px, py, nx, ny, 5, c, 0.3);
    }
    px = nx;
    py = ny;
  }
}

export const spark4 = (g: Gfx, x: number, y: number, r: number, c: number, k: number) => {
  // a four-pointed twinkle on the pixel grid
  const n = Math.round(r * k);
  x = Math.floor(x) + 0.5;
  y = Math.floor(y) + 0.5;
  for (let i = -n; i <= n; i++) {
    const a = 1 - Math.abs(i) / (n + 1);
    g.blend(x + i, y, c, a);
    g.blend(x, y + i, c, a);
  }
  if (k > 0.3) g.blend(x, y, 0xffffff, 1);
  g.glow(x, y, r * 2.6, c, 0.4 * k);
};

/** the ninja's two scarf tails, streaming against the motion */
export function scarf(g: Gfx, at: (u: number, v: number) => [number, number], hind: number, t: number, w: Pose, c: [number, number, number, number], long = 1) {
  const spdK = clamp(Math.hypot(w.vx, w.vy) / 80, 0, 1);
  for (const [v0, n0, th, c0, c1, seed] of [[1.6, 9, 3.2, c[0], c[1], 0], [2.4, 7, 2.4, c[2], c[3], 2.1]] as const) {
    let [px, py] = at(hind * 4, v0);
    const n = Math.round(n0 * long);
    for (let i = 1; i <= n; i++) {
      // the breeze of standing still, blended into the wind of running
      const u = i / n;
      let dx = hind * (0.95 - u * 0.35) * (1 - spdK) - w.vx * 0.0125, dy = (0.35 + u * 0.6) * (1 - spdK) - w.vy * 0.0125 + 0.12 * spdK;
      const L = Math.hypot(dx, dy) || 1;
      dx /= L;
      dy /= L;
      const wob = sin(t * (4 + spdK * 8) - i * 0.95 + seed) * (0.25 + 0.3 * spdK) * u, qx = px + (dx - dy * wob) * 2.6, qy = py + (dy + dx * wob) * 2.6;
      g.beam(px, py, qx, qy, th * (1 - u * 0.55), mix(c0, c1, u));
      px = qx;
      py = qy;
    }
  }
}

/** the face of the moon the blood lord calls up, worked out once: seas as overlapping pools, craters with a lit lip. 0 is off the disc */
const MOON_R = 40;
let face: Uint32Array | null = null;
function moonFace() {
  if (face) return face;
  const R = MOON_R, N = R * 2, px = new Uint32Array(N * N);
  const seas = [[-16, -15, 12], [-3, -21, 8.5], [-23, 1, 9], [9, -12, 8], [20, -3, 7], [19, 11, 6], [-8, 11, 8], [3, 3, 4]];
  const pits = [[24, -20, 3.4], [-28, -13, 2.6], [8, 21, 4.2], [-22, 20, 3], [6, -31, 2.4], [31, 4, 2.6], [-2, -5, 2.2], [-12, 29, 2], [22, 24, 2.2]];
  for (let iy = 0; iy < N; iy++)
    for (let ix = 0; ix < N; ix++) {
      const dx = ix + 0.5 - R, dy = iy + 0.5 - R, r = Math.hypot(dx, dy);
      if (r > R) continue;
      let d = 30;
      for (const [a, b, q] of seas) d = Math.min(d, Math.hypot(dx - a, dy - b) - q);
      d += (tileNoise(dx * 0.75 + 9, dy * 0.75 + 33) - 0.5) * 11 + (tileNoise(dx * 1.9 + 70, dy * 1.9 + 5) - 0.5) * 4;
      let c = d < -5 ? 0x4c0716 : d < -1 ? 0x680c1e : d < 1.5 ? 0x8a1424 : d < 5 ? 0xac1c2c : 0xc4262e;
      for (const [a, b, q] of pits) {
        const w = Math.hypot(dx - a, dy - b);
        // sunk floor, one bright lip facing the light
        if (w < q) c = mix(c, 0x3a0612, 0.55);
        else if (w < q + 1.1) c = dx - a + (dy - b) > 0 ? 0xf0584a : mix(c, 0x3a0612, 0.3);
      }
      // moonlight along the upper edge, dusk in two steps along the lower
      const e = dy + dx * 0.4;
      if (r > R - 1.3) c = e < -8 ? 0xffc4a8 : e < 12 ? 0xec4c3c : 0x8a1424;
      else {
        const dusk = e + (tileNoise(dx * 0.9 + 25, dy * 0.9 + 88) - 0.5) * 16;
        if (dusk > 28) c = mix(c, 0x2a040e, 0.5);
        else if (dusk > 17) c = mix(c, 0x2a040e, 0.25);
      }
      px[iy * N + ix] = c;
    }
  return (face = px);
}

/** where the moon runs: x, half width at the root, full length, seconds a cycle takes, head start */
const RUNS = [[-27, 4.5, 11, 4.6, 0.3], [-17, 6, 24, 5.4, 0.62], [-7.5, 4.5, 13, 3.9, 0.05], [3, 7, 33, 6.2, 0.4], [13, 4.5, 16, 4.3, 0.8], [22, 6, 21, 5, 0.18], [30, 3.5, 8, 4.1, 0.5]] as const;
const sag = new Float32Array(MOON_R * 2);

/** a flat full moon whose lower face melts: it sags, gathers into heavy drops and lets them fall. `t` counts from its rising, `a` fades it, `melt` 0..1 is how far it has gone */
export function bloodMoon(g: Gfx, x: number, y: number, t: number, a: number, melt: number) {
  const R = MOON_R, px = moonFace(), mx = Math.round(x), my = Math.round(y), pulse = 0.5 + 0.5 * sin(t * 1.8);
  const edge = (u: number) => Math.sqrt(Math.max(0, R * R - u * u));
  sag.fill(0);
  const runs = RUNS.map(([cx, W, most, dur, off0]) => {
    const q = ((t + 3) / dur + off0) % 1, PINCH = 0.66;
    // slow to gather, quick to stretch; once the drop is gone the rest draws back up
    const u = q < PINCH ? q / PINCH : 0, back = q >= PINCH ? 1 - ease.outCubic((q - PINCH) / (1 - PINCH)) : 0;
    const len = most * melt * (q < PINCH ? 0.3 + 0.7 * Math.pow(u, 1.9) : 0.3 + 0.42 * back);
    const bulb = q < PINCH ? 1.3 + W * 0.36 * Math.sqrt(u) : 1.3, neck = q < PINCH ? W * 0.34 * (1 - u * 0.62) + 0.35 : 0.5 + W * 0.2 * (1 - back);
    for (let ix = -R; ix < R; ix++) sag[ix + R] += Math.exp(-(((ix + 0.5 - cx) / (W * 1.25)) ** 2)) * (3 + len * 0.55);
    return { cx, W, len, bulb, neck, y0: edge(cx), q, PINCH, most, left: t - (q - PINCH) * dur };
  });
  for (let ix = -R; ix < R; ix++) {
    const h = Math.floor(edge(ix + 0.5));
    for (let iy = -h; iy < h; iy++) {
      // the lower face is dragged down towards the drops, markings and all
      const k = clamp((iy / R - 0.1) / 0.9, 0, 1), c = px[Math.floor(iy - sag[ix + R] * k * k * melt + R) * R * 2 + ix + R];
      if (!c) continue;
      g.blend(mx + ix, my + iy, c, a);
      // light lying on the floor doesn't shine through it
      g.shade(mx + ix, my + iy, 1 - a);
    }
  }
  for (const r of runs) {
    if (r.len < 0.5) continue;
    const top = -5, end = r.y0 + r.len, by = end - r.bulb, X = Math.ceil(r.W * 2);
    for (let iy = Math.floor(r.y0 + top); iy <= end; iy++) {
      const v = iy + 0.5 - r.y0;
      // a wide root narrowing to the neck, and a round weight hanging from it
      let w = v < r.len - r.bulb ? r.neck + r.W * 0.95 * Math.exp(-Math.max(0, v + 1.5) / (1.6 + r.len * 0.13)) : 0;
      const dy = iy + 0.5 - by;
      if (Math.abs(dy) < r.bulb) w = Math.max(w, Math.sqrt(r.bulb * r.bulb - dy * dy));
      else if (dy < 0 && dy > -r.bulb * 2.2) w = Math.max(w, r.bulb * 0.8 * (1 + dy / (r.bulb * 2.2)));
      for (let ix = -X; ix <= X; ix++) {
        const dx = ix + 0.5, gx = Math.floor(r.cx) + ix, d = Math.abs(dx);
        if (d > w || iy < Math.floor(edge(gx + 0.5))) continue;
        // lit down the left side, shaded down the right; the colour of the melting face at the root
        const s1 = dx / Math.max(1, w), c = s1 < -0.45 ? 0xd62c38 : s1 > 0.5 ? 0x6a0c1c : 0xa01828;
        g.shade(mx + gx, my + iy, 1 - a);
        g.blend(mx + gx, my + iy, v < 1 ? mix(0x7e1222, c, clamp((v + 4) / 5, 0, 1)) : c, a);
      }
    }
    if (r.bulb > 2) {
      g.blend(mx + Math.floor(r.cx) - 1, my + by - 1, 0xffb0a0, a);
      g.blend(mx + Math.floor(r.cx) - 1, my + by, 0xff6a60, a);
    }
    if (r.q > r.PINCH && r.left > 0.9) {
      // the drop: a teardrop drawn out by its fall
      const f = (r.q - r.PINCH) / (1 - r.PINCH), rb = 1.2 + r.W * 0.34, cy = r.y0 + r.most * melt + f * f * 95, tail = rb * (1.6 + f * 3), al = a * clamp((1 - f) * 2.5, 0, 1), cx = Math.floor(r.cx) + 0.5;
      for (let iy = Math.floor(-tail); iy <= rb; iy++) {
        const dy = iy + 0.5, w = dy > 0 ? Math.sqrt(Math.max(0, rb * rb - dy * dy)) : rb * Math.pow(1 + dy / (tail + 1), 1.4);
        for (let ix = -4; ix <= 4; ix++) if (Math.abs(ix) <= w) g.blend(mx + cx + ix, my + cy + iy, ix < -w * 0.4 ? 0xe23a44 : ix > w * 0.5 ? 0x7a0e20 : 0xb01c2c, al);
      }
      g.blend(mx + cx - 1, my + cy - 1, 0xffb0a0, al);
    }
  }
  for (let i = 0; i < 9; i++) {
    // the light is shed from the rim, so the face keeps its darks
    const b = PI * 0.9 + (i / 8) * PI * 1.2;
    g.glow(mx + cos(b) * (R + 3), my + sin(b) * (R + 3), 30, 0xff1c30, (0.15 + 0.06 * pulse) * a);
  }
}

/** drawn behind the cube (`back`) and in front of it, in the lobby, the shop and the run alike */
export function drawWorn(g: Gfx, def: JobDef, x: number, y: number, t: number, back: boolean, w: Pose, souls = 3) {
  const cs = cos(w.ang), sn = sin(w.ang);
  /** a point on the body: u, v in unsquashed cube pixels (the cube is ±5.5) */
  const at = (u: number, v: number): [number, number] => {
    u *= w.sx;
    v *= w.sy;
    return [x + u * cs - v * sn, y + u * sn + v * cs];
  };
  const hind = w.face >= 0 ? -1 : 1, wx = -w.vx * 0.02, wy = -w.vy * 0.02;
  /** life of the i-th of many motes, each on its own clock: 0..1, and which round it is on */
  const life = (i: number, dur: number): [number, number] => {
    const q = t / dur + hash2(i, 7) * 9;
    return [q % 1, Math.floor(q)];
  };

  if (!back) {
    if (def.id === 'j_ninja') {
      // the scarf's wrap, so that what streams behind is tied to something
      const p = [at(-5.7, 1), at(5.7, 1), at(5.7, 3.4), at(-5.7, 3.4)];
      g.poly(p.flat(), def.adv === 2 ? 0x24948a : def.adv ? 0x7a3ae0 : 0x6a44c8);
    }
    return;
  }

  if (def.adv && drawAdvanced(g, def, x, y, t, w, souls, at, hind)) return;

  switch (def.id) {
    case 'j_merc': {
      // the heat of the fight: a short, ragged mantle and sparks off the whetstone
      mantle(g, x, y, t, w, [0x9a3a14, 0xd8641e, 0xff9a4a, 0xffe6b0], 7, 16, 46, 0.6);
      for (let i = 0; i < 8; i++) {
        const [k, n] = life(i, 0.9), sx = (hash2(i, n) - 0.5) * 22, c = k < 0.5 ? 0xffe6b0 : 0xff9a4a;
        g.blend(x + sx + wx * 6 * k, y + 5 - k * 24, c, 1 - k);
        g.blend(x + sx + wx * 6 * k, y + 6 - k * 24, c, (1 - k) * 0.6);
      }
      break;
    }
    case 'j_hunter': {
      // a forest wind going round, leaves caught in it
      const cx = x + wx * 2, cy = y - 1 + wy * 2;
      g.glow(cx, cy, 20, 0x6ac04a, 0.14);
      for (let i = 0; i < 3; i++) {
        const a = t * 2.6 + (i * TAU) / 3, R = 11.5 + i * 1.7;
        for (let q = 0; q < 26; q++) {
          const k = q / 26, b = a - k * 1.7, r = R + sin(k * 5 + t * 3 + i) * 0.7;
          g.disc(cx + cos(b) * r, cy + sin(b) * r, (1.25 * (1 - k) + 0.3) * Math.min(1, 0.35 + q * 0.13), q < 6 ? 0xf0ffd0 : q < 14 ? 0xa8e070 : 0x5aa03c, 1 - k * 0.8);
        }
      }
      for (let i = 0; i < 5; i++) {
        const a = t * 1.9 + (i * TAU) / 5 + hash2(i, 3), r = 13 + sin(t * 2.2 + i * 2) * 2.4, lx = cx + cos(a) * r, ly = cy + sin(a) * r, b = a + PI / 2 + sin(t * 5 + i) * 0.6;
        const X = [cos(b), sin(b)], c = i % 2 ? 0x8ad05a : 0x4f9030;
        // a pointed leaf, light along one half
        g.poly([lx - X[0] * 3.2, ly - X[1] * 3.2, lx - X[1] * 1.7, ly + X[0] * 1.7, lx + X[0] * 3.2, ly + X[1] * 3.2, lx + X[1] * 1.7, ly - X[0] * 1.7], c);
        g.tri(lx - X[0] * 2.6, ly - X[1] * 2.6, lx - X[1] * 1.3, ly + X[0] * 1.3, lx + X[0] * 2.6, ly + X[1] * 2.6, 0xd8f090);
      }
      break;
    }
    case 'j_ninja': {
      // shadow that pours off it and is left behind
      const spd = Math.hypot(w.vx, w.vy), sl = clamp(spd / 90, 0, 1);
      field(
        g, x, y, 25, 24, 22, [0x2a1a58, 0x3c2684, 0x5a3cb8, 0x8a68e8],
        (dx, dy) => {
          // stretched out against the motion
          const s = spd > 1 ? Math.max(0, -(dx * w.vx + dy * w.vy) / spd) : 0, d = off(dx, dy) - s * 0.45 * sl;
          const n = tileNoise(dx * 1.1 + w.vx * t * 0.35 + 20, dy * 1.1 + t * 15 + w.vy * t * 0.35);
          return (1 - d / (11 + sl)) * (0.3 + 1.15 * n) - 0.12 - sl * 0.08;
        },
        1.15,
        0.05,
      );
      scarf(g, at, hind, t, w, [0xa884ff, 0x4a2a9a, 0x7a58d0, 0x3a2080]);
      break;
    }
    case 'j_berserker': {
      // it beats like a heart, and the more it bleeds the higher it burns
      const rage = clamp((w.rage - 0.15) / 0.65, 0, 1), q = (t * (1.3 + rage * 1.4)) % 1, beat = Math.max(0, 1 - q * 5) + 0.7 * Math.max(0, 1 - Math.abs(q - 0.24) * 7);
      if (rage > 0.05)
        for (let i = 0; i < 7; i++) {
          const u = i / 3 - 1;
          flameTongue(g, x + u * 9, y + 7 - u * u * 4, 6.5, (6 + 18 * rage) * (1 - u * u * 0.4), t, i + 1, Fuel.Fire, -w.vx * 0.05, 0.15);
        }
      mantle(g, x, y, t, w, [0x7a1014, 0xb81e1e, 0xf23c2c, 0xffa070], 7 + beat * 3 + rage * 2, 13 + beat * 4 + rage * 5, 58, 0.55);
      if (q < 0.5) g.ring(x, y, 8 + q * 22, 1, 0xff4a3a, 0.55 * (1 - q * 2));
      break;
    }
    case 'j_alchemist': {
      // fumes that curl round it, and bubbles, some of them already gold
      field(g, x, y, 17, 16, 9, [0x1c4a22, 0x2f8a34, 0x7aff6a, 0xe8ffb0], (dx, dy) => {
        const d = off(dx, dy + 1), a = Math.atan2(dy, dx) + d * 0.16 - t * 0.7, n = tileNoise(cos(a) * 11 + 40, sin(a) * 11 + t * 9);
        return (1 - d / 10.5) * (0.18 + 1.15 * n) - 0.14;
      });
      for (let i = 0; i < 7; i++) {
        const [k, n] = life(i, 1.7), bx = x + (hash2(i, n) - 0.5) * 24 + sin(t * 3 + i * 2) * 1.5, by = y + 6 - k * 23, r = 1 + hash2(n, i) * 1.5, gold = i % 3 === 0;
        if (k < 0.88) {
          g.ring(bx, by, r, 1, gold ? 0xffd84a : 0x8aff7a, Math.min(1, k * 6));
          g.blend(bx - 0.6, by - 0.6, 0xffffff, 0.9);
        } else for (let j = 0; j < 3; j++) g.blend(bx + cos((j * TAU) / 3 + i) * (r + (k - 0.88) * 14), by + sin((j * TAU) / 3 + i) * (r + (k - 0.88) * 14), gold ? 0xffe89a : 0xd0ffb8, (1 - k) * 7);
      }
      break;
    }
    case 'j_paladin': {
      // light standing up from the ground in shafts, under a halo
      field(
        g, x, y + 7, 13, 30, 4, [0xe0a030, 0xffc850, 0xffe88a, 0xfffbe0],
        (dx, dy) => {
          const s = dx + w.vx * 0.05 * (dy / 30), col = clamp((tileNoise(s * 2.3 + 9, t * 5) - 0.22) * 1.8, 0, 1), h = 13 + 18 * col, e = 1 - Math.abs(s) / 13;
          // the shafts end on a rounded foot
          const foot = 3.4 * Math.sqrt(Math.max(0, 1 - (s / 13) ** 2));
          return e <= 0 || dy > foot ? 0 : (1 + Math.min(0, dy) / h) * (0.3 + 0.85 * col) * Math.min(1, e * 2.4);
        },
        0.6,
        0.3,
      );
      for (let i = 0; i < 5; i++) {
        const [k, n] = life(i, 1.6);
        g.blend(x + (hash2(i, n) - 0.5) * 22, y + 6 - k * 28, 0xfffbe0, sin(k * PI));
      }
      g.ring(x + wx * 0.6, y - 5 + wy * 0.4, 10.5, 3, 0xb87a20, 0.6);
      g.ring(x + wx * 0.6, y - 5 + wy * 0.4, 10.5, 1.3, 0xfff0b0);
      break;
    }
    case 'j_storm': {
      // charge crawling over it, never twice the same way
      mantle(g, x, y, t, w, [0x14306a, 0x2a60b8, 0x6ac8ff, 0xf0faff], 5.5, 7, 30, 0.5, 0.85);
      for (let i = 0; i < 2; i++) {
        const q = t * 6.5 + i * 0.37, n = Math.floor(q), k = q - n;
        if ((i && hash2(n, i + 5) < 0.45) || k > 0.85) continue;
        const a = hash2(n, i) * TAU, b = a + (0.9 + hash2(i, n) * 1.3) * (n % 2 ? 1 : -1);
        arcBolt(g, x + wx, y - 1 + wy, a, b, 11 + hash2(n + 3, i) * 4, n * 7 + i, 0x4aa8ff, k < 0.4 ? 0xffffff : 0xa8e4ff);
      }
      g.glow(x, y, 24, 0x4aa8ff, 0.16 + 0.12 * hash2(Math.floor(t * 12), 3));
      break;
    }
    case 'j_necro': {
      // grave light seeping up from the ground, and the souls it has gathered circling in it
      for (let i = 0; i < 5; i++) {
        const u = i / 2 - 1;
        flameTongue(g, x + u * 10.5, y + 8 - u * u * 3, 6, 11 + 6 * (1 - u * u) + 3 * sin(t * 2 + i * 2), t * 0.55, i + 11, Fuel.Soul, -w.vx * 0.05, 0.3);
      }
      field(g, x, y + 7, 15, 3, 3, [0x0c3a2a, 0x14583e, 0x2f9a6c, 0x8affc0], (dx, dy) => (1 - Math.hypot(dx / 15, dy / 3.4)) * (0.3 + 0.9 * tileNoise(dx + t * 9, dy * 3 + 30)), 1, 0.06);
      for (let i = 0; i < souls; i++) {
        const a = t * 1.3 + (i / Math.max(1, souls)) * TAU, ox = x + wx, oy = y - 2 + wy;
        for (let j = 6; j >= 0; j--) {
          const q = a - j * 0.085, r = 15 + sin(t * 3 + i * 2 - j * 0.3) * 1.4;
          g.disc(ox + cos(q) * r, oy + sin(q) * r, 1.8 - j * 0.2, j > 3 ? 0x1e8a5a : j ? 0x5affa8 : 0xeafff4, 1 - j * 0.12);
        }
        g.glow(ox + cos(a) * 15, oy + sin(a) * 15, 6, 0x5affa8, 0.35);
      }
      break;
    }
    case 'j_dragoon': {
      // wings, but of nothing except fire
      const spd = clamp(Math.hypot(w.vx, w.vy) / 110, 0, 1), beat = sin(w.ph), open = 0.75 + spd * 0.15 + (w.wing - 1) * 0.5;
      const T: Tones = [0x7a1c0c, 0xd8481a, 0xff9a2e, 0xfff0b0];
      for (const q of [-1, 1])
        for (let i = 3; i >= 0; i--) {
          // four pinions to a side, the longest on top
          const el = (0.95 - i * 0.44) * open + beat * (0.12 + spd * 0.14) * (1 - i * 0.15), L = (19 - i * 3) * (0.8 + w.wing * 0.2);
          const ex = q * cos(el) - w.vx * 0.0035, ey = -sin(el) - w.vy * 0.0035;
          plume(g, x + q * 3.5, y - 1 + i * 1.2, Math.atan2(ey, ex), L, 4.6 - i * 0.35, t, i * 2 + (q > 0 ? 9 : 1), T);
        }
      mantle(g, x, y, t, w, T, 3.5, 5, 50, 0.6, 0.9);
      break;
    }
    case 'j_chrono': {
      // the hours lit one after another by a sweeping beam; the moments just gone still hang behind it
      const spd = Math.hypot(w.vx, w.vy);
      if (spd > 25)
        for (let i = 3; i > 0; i--) {
          const gx = x - w.vx * 0.055 * i, gy = y - w.vy * 0.055 * i;
          g.quad(gx, gy, w.ang, -5.5, -5.5, 11, 11, 0x7ae8e0, 0.34 - i * 0.08);
        }
      const cx = x + wx * 0.5, cy = y - 1 + wy * 0.5, sweep = (t * 1.5) % TAU, R = 14;
      field(
        g, cx, cy, 16, 16, 16, [0x1a5c66, 0x2a8c92, 0x5ae0d6, 0xd8fff8],
        (dx, dy) => {
          const r = Math.hypot(dx, dy);
          if (r > R + 1) return 0;
          let lag = (sweep - PI / 2 - Math.atan2(dy, dx)) % TAU;
          if (lag < 0) lag += TAU;
          return Math.max(r > R ? 0.32 : 0.13, 0.72 * (1 - lag / 2.2)) * (r < 13 ? 0.4 + 0.6 * (r / 13) : 1);
        },
        0.8,
        0.08,
      );
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        let lag = (sweep - a) % TAU;
        if (lag < 0) lag += TAU;
        const k = Math.max(0, 1 - lag / 2.6), big = i % 3 === 0, r0 = big ? 15 : 16, ax = sin(a), ay = -cos(a);
        g.beam(cx + ax * r0, cy + ay * r0, cx + ax * (18 + k * 1.5), cy + ay * (18 + k * 1.5), big ? 2 : 1, mix(0x6ac8bc, 0xfff0b8, k), 0.75 + 0.25 * k);
        if (k > 0.5) g.glow(cx + ax * 17, cy + ay * 17, 7, 0xfff0b8, (k - 0.5) * 0.7);
      }
      break;
    }
    case 'j_blood': {
      // a red moon at its back; blood falls upward to it
      const mx = x + wx * 0.6, my = y - 4 + wy * 0.5, R = 14, pulse = 0.5 + 0.5 * sin(t * 1.8);
      g.glow(mx, my, 27, 0xff2a4a, 0.17 + 0.08 * pulse);
      field(
        g, mx, my, 16, 16, 16, [0x4a0816, 0x8a1024, 0xd01e3c, 0xff5a6e],
        (dx, dy) => {
          const r = Math.hypot(dx, dy);
          if (r > R) return 0;
          // bright along one limb, darker seas across the rest
          const limb = clamp((Math.hypot(dx - 3.5, dy - 4) - 9.5) / 6, 0, 1);
          return 0.2 + limb * 0.72 + (tileNoise(dx * 0.7 + 10, dy * 0.7 + 90) - 0.5) * 0.34;
        },
        1,
        0.05,
      );
      for (let i = 0; i < 8; i++) {
        const [k, n] = life(i, 1.5), px = x + (hash2(i, n) - 0.5) * 32 * (1 - k * 0.5), py = y + 9 - k * k * 27, L = 1 + k * 4;
        g.beam(px, py, px, py + L, 1.4, k > 0.75 ? 0xff8a98 : 0xe0203c, Math.min(1, k * 5) * (1 - k * 0.6));
      }
      break;
    }
    case 'j_heaven':
      heraldAura(g, x + wx, y - 1 + wy, t);
      break;
    case 'j_legacy':
      heroAura(g, x + wx, y - 1 + wy, t);
      break;
    case 'j_arcade':
      kingAura(g, x + wx, y - 1 + wy, t);
      break;
    case 'j_xmas': {
      // a warm glow, a sagging ring of coloured lamps, and snow of its own
      const cx = x + wx, cy = y - 1 + wy;
      mantle(g, x, y, t, w, [0x7a1a24, 0xc83a3a, 0xff9a5a, 0xfff0d0], 6, 14, 26, 0.6, 0.85);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + t * 0.7, b = ((i + 1) / 10) * TAU + t * 0.7, r = 18 + sin(a * 5 - t * 3.5) * 1.2;
        g.beam(cx + cos(a) * r, cy + sin(a) * r, cx + cos(b) * r, cy + sin(b) * r, 1, 0x2f8a50, 0.9);
        const c = [0xff5a4a, 0xffd04a, 0x6ae88a, 0x6ac8ff, 0xff9ad8][i % 5], on = (i + Math.floor(t * 3)) % 3 > 0;
        g.rect(Math.round(cx + cos(a) * r) - 1, Math.round(cy + sin(a) * r) - 1, 3, 3, on ? mix(c, 0xffffff, 0.35) : mix(c, 0x000000, 0.35));
        if (on) g.glow(cx + cos(a) * r, cy + sin(a) * r, 8, c, 0.45);
      }
      snowing(g, x, y, t, 12, 22, 24, wx);
      break;
    }
    case 'j_star': {
      // a small galaxy turning about it
      const cx = x + wx, cy = y - 1 + wy;
      field(g, cx, cy, 19, 19, 19, [0x2a1c6a, 0x5a42c8, 0x9a8aff, 0xc8f8ff], (dx, dy) => {
        const r = Math.hypot(dx, dy);
        if (r > 19) return 0;
        const arm = 0.5 + 0.5 * cos(2 * (Math.atan2(dy, dx) - t * 0.9 + r * 0.2)), n = tileNoise(dx * 1.3 + 50, dy * 1.3 + t * 3);
        return (1 - r / 19) * (0.2 + 1.25 * arm * arm) * (0.45 + 0.9 * n) + (r < 9 ? 0.12 : 0);
      });
      for (let i = 0; i < 9; i++) {
        const [k, n] = life(i, 1.8), a = hash2(i, n) * TAU + t * 0.5, r = 9 + hash2(n, i + 2) * 10, z = sin(k * PI);
        spark4(g, cx + cos(a) * r, cy + sin(a) * r, i % 3 ? 1.6 : 3.2, i % 2 ? 0x9af6ff : 0xe0d0ff, z);
      }
      break;
    }
  }
}
