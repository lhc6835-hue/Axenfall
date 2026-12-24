// Skills of the advanced alchemists (poison, gold) and paladins (judgement, the wall). See advSkills.ts for the rules.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, clamp, ease, hash2, mix, rand } from '../engine/math';
import { INK, brackets, cracks, front, inOut, rays, strike, zone } from './advArt';
import type { Cast } from './advSkills';
import type { Enemy } from './enemies';
import { Fuel, flameTongue, tileNoise, flowNoise } from './fire';
import { PK } from './fx';
import type { JobCtl } from './jobs';
import { gon } from './skillArt';

const { cos, sin, PI, hypot } = Math;

/** what part of a box round (x, y) is on screen */
const view = (g: Gfx, x: number, y: number, rx: number, up: number, down = up): [number, number, number, number] => [
  Math.max(Math.floor(x - rx), Math.ceil(-g.ox)), Math.min(Math.ceil(x + rx), Math.floor(g.w - g.ox) - 1),
  Math.max(Math.floor(y - up), Math.ceil(-g.oy)), Math.min(Math.ceil(y + down), Math.floor(g.h - g.oy) - 1),
];

// ---------------- alchemist → plague master ----------------
/** poison, deep to foam */
const VENOM = [0x16340c, 0x2e6a12, 0x5cae1e, 0x9ae83a, 0xeaffb0];

type Well = { x: number; y: number; r: number };
/** standing poison: however many wells feed it, it is one body with one shore */
function slime(g: Gfx, wells: Well[], t: number, k: number) {
  const on = wells.filter((w) => w.r > 1);
  if (!on.length || k <= 0.01) return;
  const a0 = Math.min(...on.map((w) => w.x - w.r * 1.5)), a1 = Math.max(...on.map((w) => w.x + w.r * 1.5)), b0 = Math.min(...on.map((w) => w.y - w.r * 1.4)), b1 = Math.max(...on.map((w) => w.y + w.r * 1.4));
  const [x0, x1, y0, y1] = view(g, (a0 + a1) / 2, (b0 + b1) / 2, (a1 - a0) / 2, (b1 - b0) / 2);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      let f = 0;
      for (const w of on) {
        const dx = ix + 0.5 - w.x, dy = (iy + 0.5 - w.y) * 1.16, q = 1 - (dx * dx + dy * dy) / (w.r * w.r * 2.2);
        if (q > 0) f += q * q;
      }
      const e = f - 0.3 - 0.16 * flowNoise(ix * 0.5 + 20, iy * 0.6 + t * 2);
      if (e < -0.05) continue;
      if (e < 0) {
        g.blend(ix, iy, 0x0a1406, 0.7 * k);
        continue;
      }
      // slow folds of lighter fluid drift through it; the shore catches the light on its upper side only
      const m = (flowNoise(ix * 0.22 + 40, iy * 0.3 - t * 2) - 0.5) * 9, n = flowNoise(ix * 0.3 + m + t * 2.4, iy * 0.46 + m * 0.6), v = Math.abs(n - 0.5);
      const c = e < 0.05 ? VENOM[3] : e < 0.12 ? VENOM[1] : v < 0.012 ? VENOM[3] : v < 0.034 ? VENOM[2] : n > 0.6 ? VENOM[1] : mix(VENOM[0], VENOM[1], n > 0.42 ? 0.55 : 0.2);
      g.blend(ix, iy, c, 0.9 * k);
      g.lit(ix, iy, VENOM[3], (v < 0.034 ? 0.14 : 0.04) * k);
    }
}
/** drops thrown clear of it; each falls back on its own */
function spatter(c: JobCtl, x: number, y: number, n: number, v: number, a = 0, spread = PI) {
  const drops = Array.from({ length: n }, () => {
    const b = a + rand(-spread, spread), s = v * rand(0.35, 1);
    return { vx: cos(b) * s, vy: sin(b) * s * 0.7, up: rand(60, 150), r: rand(0.9, 2.3) };
  });
  c.add(0.75, {
    over: (g, e) => {
      for (const d of drops) {
        const z = d.up * e.t - 260 * e.t * e.t, px = x + d.vx * e.t, py = y + d.vy * e.t;
        if (z < 0) {
          // where it fell it lies for a moment
          g.ellipse(px, py, d.r * 1.7, d.r * 0.9, VENOM[2], clamp((0.75 - e.t) * 4, 0, 1));
          continue;
        }
        const fall = (d.up - 520 * e.t) * 0.018;
        g.beam(px, py - z + fall, px, py - z, d.r * 1.3, VENOM[2]);
        g.disc(px, py - z, d.r, VENOM[3]);
        if (d.r > 1.5) g.px(px - 0.6, py - z - 0.8, VENOM[4]);
      }
    },
  });
}

/** a tide of poison rolls out of the flask and over everything in its way */
const tide: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, x = p.x, y = p.y, ca = cos(aim), sa = sin(aim), FAR = 200, W = 62, hit = new Set<Enemy>(), wells: Well[] = [];
  let F = 0, wet = 0, spray = 0, tk = 0;
  sfx.cue('j_plague_tide');
  c.shake(4);
  c.add(1.15, {
    upd: (dt, e) => {
      F = FAR * ease.outQuad(clamp(e.t / 0.95, 0, 1));
      const live = e.t < 0.95;
      if (live)
        for (const q of c.foes(x + ca * F, y + sa * F, W + 20)) {
          const dx = q.x - x, dy = q.y - y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          if (hit.has(q) || Math.abs(v) > W * 0.95 + q.r || u > F - v * v * 0.007 + q.r || u < F - 44) continue;
          hit.add(q);
          c.hit(q, 3, ca * 300, sa * 300, { stun: 0.35 });
          c.venom(q, 3);
          spatter(c, q.x, q.y, 5, 90, aim, 1);
        }
      if (F > wet && wells.length < 6) {
        // it leaves a film behind, one pool after another
        wells.push({ x: x + ca * (wet + 14), y: y + sa * (wet + 14), r: 0 });
        wet += 36;
      }
      spray -= dt;
      if (live && spray <= 0) {
        spray = 0.05;
        const v = rand(-W, W) * 0.85, u = F - v * v * 0.007;
        spatter(c, x + ca * u - sa * v, y + sa * u + ca * v, 2, 110, aim, 0.7);
      }
    },
    over: (g, e) => {
      const k = clamp((1.15 - e.t) / 0.3, 0, 1), mx = x + ca * (F - 26), my = y + sa * (F - 26), R = Math.max(Math.abs(ca) * 34 + Math.abs(sa) * W, 1) + 8, U = Math.max(Math.abs(sa) * 34 + Math.abs(ca) * W, 1) + 8;
      const [x0, x1, y0, y1] = view(g, mx, my, R, U), grow = clamp(e.t / 0.18, 0, 1), wide = W * (0.35 + 0.65 * grow), L = 50 * grow;
      for (let iy = y0; iy <= y1; iy++)
        for (let ix = x0; ix <= x1; ix++) {
          const dx = ix + 0.5 - x, dy = iy + 0.5 - y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca, s = Math.abs(v) / wide;
          if (s > 1 || u < 0) continue;
          // the crest leads in the middle and breaks unevenly
          const d = F - v * v * 0.007 * (W / wide) + (tileNoise(v * 1.5 + 30, e.t * 40) - 0.5) * 9 - u, len = L * Math.sqrt(1 - s * s) * (0.65 + 0.6 * tileNoise(v * 2.2, 7));
          if (d < -3 || d > len) continue;
          if (d < 0) {
            g.blend(ix, iy, 0x050a04, 0.45 * k);
            continue;
          }
          const q = d / len, n = tileNoise(v * 2.3 + 9, d * 0.7 + e.t * 60), foam = tileNoise(ix * 2.2, iy * 2.2 + e.t * 30);
          const col = d < 2.5 || (d < 9 && foam > 0.56) ? VENOM[4] : d < 6 ? VENOM[3] : q < 0.42 ? (n > 0.56 ? VENOM[3] : VENOM[2]) : n > 0.6 ? VENOM[2] : VENOM[1];
          g.blend(ix, iy, col, k * (q < 0.5 ? 0.96 : 0.96 * (1 - (q - 0.5) * 1.7)));
          g.lit(ix, iy, VENOM[3], 0.2 * (1 - q) * k);
        }
    },
  });
  c.add(3.4, {
    upd: (dt, e) => {
      for (let i = 0; i < wells.length; i++) wells[i].r += ((i % 2 ? 23 : 27) - wells[i].r) * Math.min(1, dt * 6);
      tk -= dt;
      if (tk <= 0 && e.t > 1) {
        tk = c.tick * 2;
        const list = new Set<Enemy>();
        for (const w of wells) for (const q of c.foes(w.x, w.y, 24)) list.add(q);
        for (const q of list) c.hit(q, 0.7 * (tk / 0.4), 0, 0);
      }
      if (wells.length && Math.random() < dt * 14) {
        const w = wells[Math.floor(rand(0, wells.length))];
        fx.spawn(PK.Mote, w.x + rand(-18, 18), w.y + rand(-14, 14), 0, rand(-26, -10), rand(0.4, 0.8), VENOM[3], { c2: VENOM[4] });
      }
    },
    floor: (g, e) => slime(g, wells, e.t, Math.min(1, (e.dur - e.t) * 1.6)),
  });
};

/** a column of poison thrown up out of the ground: wide foot, torn crown */
function geyser(g: Gfx, x: number, y: number, w: number, h: number, t: number, seed: number, k: number) {
  if (h < 2) return;
  const [x0, x1, y0, y1] = view(g, x, y, w * 1.9, h, 3);
  for (let iy = y0; iy <= y1; iy++) {
    const v = clamp((y - iy) / h, 0, 1), sway = (tileNoise(seed * 31, iy * 0.9 + t * 70) - 0.5) * 5, half = w * (0.42 + 0.95 * Math.pow(1 - v, 5) + 0.55 * Math.pow(v, 3)) * (v > 0.86 ? Math.sqrt((1 - v) / 0.14) : 1);
    for (let ix = x0; ix <= x1; ix++) {
      const d = (ix + 0.5 - x - sway * v) / half, n = tileNoise(ix * 1.7 + seed * 19, iy * 0.55 + t * 95);
      if (Math.abs(d) > 1 || (v > 0.62 && n < (v - 0.62) * 1.5)) continue;
      const c = Math.abs(d) > 0.82 ? VENOM[1] : d < -0.25 && d > -0.5 ? VENOM[4] : n > 0.55 ? VENOM[3] : d > 0.4 ? VENOM[1] : VENOM[2];
      g.blend(ix, iy, c, 0.94 * k);
      g.lit(ix, iy, VENOM[3], 0.14 * k);
    }
  }
}

/** the ground turns to swamp, swells in blisters and goes up in columns */
const swamp: Cast = (c) => {
  const [x, y] = c.crowd(130, 55), R = 68, DUR = 4.6, seed = rand(0, 99);
  const lobes = Array.from({ length: 7 }, (_, i) => {
    const a = seed + (i / 6) * TAU;
    return { x: i ? x + cos(a) * R * 0.6 : x, y: i ? y + sin(a) * R * 0.48 : y, r: 0, max: i ? R * (0.36 + 0.12 * hash2(i, 3)) : R * 0.56, at: i ? 0.12 + i * 0.05 : 0 };
  });
  let tk = 0.3, blob = 0.5;
  sfx.cue('j_plague_swamp');
  c.shake(3);
  spatter(c, x, y, 16, 130);
  c.add(DUR + 0.55, {
    upd: (dt, e) => {
      for (const l of lobes) if (e.t > l.at) l.r += (l.max * (e.t > DUR ? 0.5 : 1) - l.r) * Math.min(1, dt * 7);
      if (e.t > DUR) return;
      tk -= dt;
      blob -= dt;
      if (tk <= 0) {
        tk = c.tick * 2;
        // it drags at whoever stands in it
        for (const q of c.foes(x, y, R)) {
          const d = hypot(q.x - x, q.y - y) || 1;
          c.hit(q, 0.75 * (tk / 0.4), (-(q.x - x) / d) * 45, (-(q.y - y) / d) * 45);
          c.venom(q, 2);
        }
      }
      if (blob <= 0 && e.t < DUR - 0.6) {
        blob = 0.42;
        const near = c.foes(x, y, R * 0.8), q = near.length ? near[Math.floor(rand(0, near.length))] : null, a = rand(0, TAU), d = rand(0, R * 0.7);
        blister(c, q ? q.x : x + cos(a) * d, q ? q.y : y + sin(a) * d * 0.8);
      }
    },
    floor: (g, e) => {
      slime(g, lobes, e.t, Math.min(1, (e.dur - e.t) * 3));
      g.glow(x, y, R * 1.3, VENOM[3], 0.16 * inOut(e, 0.3, 0.4));
    },
  });
  // the end: five columns, the tallest in the middle
  c.later(DUR, () => {
    strike(c, x, y, R + 16, VENOM[3], 0.42, 0);
    c.run.fx.light(x, y, 130, VENOM[3], 0.8, 0.4);
    c.shake(8);
    c.area(x, y, R + 6, 3.4, 170, { stun: 0.5 });
    sfx.cue('j_plague_geyser');
    spatter(c, x, y, 26, 190);
    const cols = [0, 1, 2, 3, 4].map((i) => ({ x: i ? x + cos(seed + i * 1.57) * R * 0.52 : x, y: i ? y + sin(seed + i * 1.57) * R * 0.4 : y, w: i ? 7 : 12, h: i ? 46 + 16 * hash2(i, 9) : 96, at: i * 0.035 })).sort((a, b) => a.y - b.y);
    c.add(0.75, {
      over: (g, e) => {
        for (const q of cols) {
          const u = (e.t - q.at) / 0.6;
          if (u > 0 && u < 1) geyser(g, q.x, q.y, q.w * (1 - u * 0.45), q.h * (u < 0.3 ? ease.outCubic(u / 0.3) : 1 - ease.inQuad((u - 0.3) / 0.7)), e.t, q.w + q.h, 1);
        }
      },
    });
  });
};
function blister(c: JobCtl, x: number, y: number) {
  const r = rand(8, 12);
  c.add(0.5, {
    over: (g, e) => {
      const u = e.t / e.dur, s = r * ease.outCubic(u), sq = 0.86 + 0.05 * sin(e.t * 34);
      g.ellipse(x, y - s * 0.35, s + 1, s * sq + 1, VENOM[0]);
      g.ellipse(x, y - s * 0.35, s, s * sq, VENOM[2]);
      g.ellipse(x - s * 0.1, y - s * 0.45, s * 0.78, s * 0.74 * sq, VENOM[3], 0.75);
      g.arc(x, y - s * 0.35, s * 0.68, 1.6, PI * 1.05, PI * 1.45, VENOM[4], 1);
    },
    end: () => {
      c.area(x, y, 19, 1.15, 70);
      c.run.fx.ring(x, y, r * 0.7, r + 13, 0.24, VENOM[4], 2);
      c.run.fx.light(x, y, 40, VENOM[3], 0.5, 0.2);
      spatter(c, x, y, 9, 95);
      sfx.cue('j_plague_pop');
    },
  });
}

// ---------------- alchemist → golden king ----------------
const GOLD = [0x6a3c08, 0xb8760e, 0xf0b02a, 0xffdc6a, 0xfffae0];

/** a bar of gold standing on (x, y): one flat face, a lit top and a lit left edge */
function ingot(g: Gfx, x: number, y: number, w: number, h: number, shine: number, k = 1) {
  if (h < 1) return;
  const l = Math.round(x - w / 2), t = Math.round(y - h), W = Math.round(w), H = Math.round(h), cap = Math.min(H, Math.max(3, Math.round(w * 0.26)));
  g.ellipse(x, y + 1, w * 0.72, w * 0.2, 0x000000, 0.45 * k, true);
  g.rect(l - 1, t - 1, W + 2, H + 2, INK, k);
  g.rect(l, t, W, H, GOLD[2], k);
  g.rect(l + Math.round(W * 0.66), t, W - Math.round(W * 0.66), H, GOLD[1], k);
  g.rect(l, t, W, cap, GOLD[3], k);
  g.rect(l, t, W, 1, GOLD[4], k);
  g.rect(l, t, 1, H, GOLD[4], k);
  if (H > cap + 8) {
    // a stamped square, sunk into the face
    const s = Math.max(3, Math.round(W * 0.36)), q = l + Math.round((W - s) / 2), v = t + cap + 3;
    g.rect(q, v, s, s, GOLD[1], k);
    g.rect(q + 1, v + 1, s - 1, s - 1, GOLD[3], k);
  }
  // a sheen climbs the face
  const v = y - ((shine % 1) * (h + 14) - 7);
  if (shine > 0) for (let i = 0; i < W; i++) for (let j = 0; j < 3; j++) {
    const yy = v - i * 0.5 + j;
    if (yy > t && yy < y) g.blend(l + i, yy, 0xffffff, 0.65 * k);
  }
  g.glow(x, y - h * 0.6, w * 1.3, GOLD[2], 0.16 * k);
}
function coins(c: JobCtl, x: number, y: number, n: number) {
  if (!c.puppet) for (let i = 0; i < n; i++) c.run.drop(x + rand(-18, 18), y + rand(-12, 12), 'gold', 1);
  sfx.coin();
}

/** whoever falls to the golden king may turn to gold on the spot (his trait) */
export function midas(c: JobCtl, e: Enemy) {
  const { x, y, r } = e, h = r * 2 + 6;
  c.later(0.05, () =>
    c.add(0.4, {
      over: (g, q) => ingot(g, x, y + r, r * 1.7, h * ease.outBack(clamp(q.t / 0.1, 0, 1)), clamp(q.t / 0.38, 0, 0.999)),
      end: () => {
        c.run.fx.shards(x, y, 9, GOLD[3], GOLD[1], 1.2);
        c.run.fx.ring(x, y, 4, 26, 0.25, GOLD[3], 2);
        c.area(x, y, 26, 1.3, 90);
        coins(c, x, y, 1);
        sfx.cue('j_gold_break', 0.6, 1.25);
      },
    }),
  );
}

/** a circle is drawn, and bars of gold stamp up through it one after another */
const transmute: Cast = (c) => {
  const [x, y] = c.crowd(135, 50), fx = c.run.fx, R = 64, N = 10, bars: { x: number; y: number; w: number; h: number; at: number }[] = [];
  for (let i = 0; i < N; i++) {
    // a spiral from the rim to the heart
    const a = -PI / 2 + i * 2.4, d = R * 0.82 * Math.sqrt(1 - i / N);
    bars.push({ x: x + cos(a) * d, y: y + sin(a) * d * 0.82 + 4, w: 13, h: 30 + 10 * hash2(i, 5), at: 0.42 + i * 0.055 });
  }
  const END = 0.42 + N * 0.055 + 0.16, BREAK = END + 0.62;
  bars.push({ x, y: y + 8, w: 30, h: 72, at: END });
  bars.sort((a, b) => a.y - b.y);
  sfx.cue('j_gold_draw');
  c.add(BREAK + 0.25, {
    floor: (g, e) => {
      const d = clamp(e.t / 0.4, 0, 1), k = Math.min(1, (e.dur - e.t) * 4), rot = PI / 4 + e.t * 0.5, hot = clamp(1 - Math.abs(e.t - END) * 5, 0, 1);
      if (d >= 1) zone(g, x, y, R, GOLD[2], GOLD[3], (0.75 + 0.25 * hot) * k);
      // the line runs round, then the squares close inside it
      else g.arc(x, y, R - 1, 3, -PI / 2, -PI / 2 + TAU * ease.inOutSine(d), GOLD[4], 1);
      for (const [q, s] of [[0.95, 1], [0.66, -1]] as const) {
        const P = gon(x, y, R * q, 4, rot * s), u = clamp(d * 1.6 - 0.6, 0, 1);
        for (let i = 0; i < 4; i++) {
          const ax = P[i * 2], ay = P[i * 2 + 1], bx = P[(i * 2 + 2) % 8], by = P[(i * 2 + 3) % 8];
          g.beam(ax, ay, ax + (bx - ax) * u, ay + (by - ay) * u, 2, s > 0 ? GOLD[3] : GOLD[2], 0.95 * k);
        }
      }
      g.glow(x, y, R * 1.3, GOLD[2], (0.2 + 0.4 * hot) * k);
    },
    over: (g, e) => {
      for (const b of bars) {
        const u = e.t - b.at;
        if (u < 0 || e.t > BREAK) continue;
        // up past its height, and settled back
        const s = u < 0.07 ? 1.18 * (u / 0.07) : 1 + 0.18 * Math.exp(-(u - 0.07) * 22);
        const shake = e.t > BREAK - 0.18 ? rand(-1, 1) : 0;
        ingot(g, b.x + shake, b.y, b.w, b.h * s, clamp((u - 0.1) / 0.4, 0, 0.999));
        if (u < 0.12) g.glow(b.x, b.y, b.w * 2.4, 0xffffff, 0.8 * (1 - u / 0.12));
      }
    },
  });
  for (const b of bars) {
    const big = b.w > 20;
    c.later(b.at, () => {
      fx.shards(b.x, b.y, big ? 16 : 5, GOLD[3], GOLD[1], big ? 1.6 : 1);
      fx.sparks(b.x, b.y, -PI / 2, 1.1, big ? 22 : 7, big ? 300 : 190, GOLD[3], 0xffffff, 0.3);
      fx.light(b.x, b.y, big ? 130 : 44, GOLD[2], big ? 0.9 : 0.5, 0.22);
      if (big) {
        strike(c, x, y, R + 14, GOLD[3], 0.42, 12);
        c.shake(8);
        c.area(x, y, R, 3.2, 130, { stun: 1.4 });
        sfx.cue('j_gold_crown');
      } else {
        c.shake(2);
        c.area(b.x, b.y, 19, 1.5, 30, { stun: 0.9 });
        sfx.cue('j_gold_bar');
      }
    });
  }
  c.later(BREAK, () => {
    for (const b of bars) fx.shards(b.x, b.y - b.h * 0.5, b.w > 20 ? 22 : 6, GOLD[3], GOLD[1], b.w > 20 ? 1.7 : 1.1);
    c.area(x, y, R, 0.9, 150);
    coins(c, x, y, 7);
    sfx.cue('j_gold_break');
  });
};

/** the red stone, cut in flat facets; s = size */
function stone(g: Gfx, x: number, y: number, s: number, t: number, hot: number) {
  const P: [number, number][] = [[0, -1.25], [0.82, -0.42], [0.58, 0.62], [0, 1.25], [-0.58, 0.62], [-0.82, -0.42]], C = [0xff8a90, 0xe03048, 0x9a1432, 0xc02040, 0xff5a68, 0xffc0c0];
  g.poly(P.flatMap(([u, v]) => [x + u * (s + 1.4), y + v * (s + 1.4)]), INK);
  const turn = (Math.floor(t * 5) % 6 + 6) % 6;
  for (let i = 0; i < 6; i++) {
    const a = P[i], b = P[(i + 1) % 6];
    g.tri(x + a[0] * s, y + a[1] * s, x + b[0] * s, y + b[1] * s, x - s * 0.12, y - s * 0.2, mix(C[(i + (turn > 3 ? 1 : 0)) % 6], 0xffffff, hot * 0.7));
  }
  g.tri(x - s * 0.12, y - s * 0.2, x - s * 0.5, y - s * 0.38, x, y - s * 0.95, 0xffe8e8, 0.9);
  g.glow(x, y, s * 4, 0xff3a50, 0.42 + 0.4 * hot);
}
/** the philosopher's stone hangs over him, its light melting whoever is near, and shatters at the end */
const philosopher: Cast = (c) => {
  const p = c.p, fx = c.run.fx, DUR = 6, R = 118, beams: { e: Enemy; t: number }[] = [];
  let tk = 0.45, pulse = 9, spent = 0;
  const at = (t: number): [number, number] => [p.x, p.y - p.lift - 42 - sin(t * 2.6) * 2.5];
  sfx.cue('j_stone_rise');
  c.add(DUR, {
    upd: (dt, e) => {
      pulse += dt;
      tk -= dt;
      c.heal(2 * dt);
      for (const b of beams) b.t += dt;
      while (beams.length && beams[0].t > 0.36) beams.shift();
      if (tk > 0 || e.t > DUR - 0.35) return;
      tk += 0.5;
      const list = c.foes(p.x, p.y, R).slice(0, 5);
      if (!list.length) return;
      pulse = 0;
      sfx.cue('j_stone_beam');
      for (const q of list) {
        beams.push({ e: q, t: 0 });
        c.hit(q, 1.15, 0, 0, { stun: 0.25 });
        fx.sparks(q.x, q.y, 0, PI, 5, 120, GOLD[3], 0xffffff, 0.25);
        if (spent < 8 && Math.random() < 0.14) {
          spent++;
          coins(c, q.x, q.y, 1);
        }
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.4, 0.3);
      g.glow(p.x, p.y, 70, 0xff3a50, 0.2 * k);
      // broad shafts wheel round the stone, three long and three short, each dying away before its end
      const [sx, sy] = at(e.t), hot = clamp(1 - pulse * 4, 0, 1);
      for (let i = 0; i < 6; i++) {
        const a = e.t * 0.55 + (i * PI) / 3, L = (i % 2 ? 66 : 112) * k * (1 + 0.2 * hot), w = i % 2 ? 0.11 : 0.17;
        for (let j = 0; j < 6; j++) {
          const u = (L * j) / 6, v = (L * (j + 1)) / 6;
          for (const [ww, col, al] of [[w, 0xff3a50, 0.2], [w * 0.45, 0xffa898, 0.2]] as const)
            g.poly([sx + cos(a - ww) * u, sy + sin(a - ww) * u, sx + cos(a - ww) * v, sy + sin(a - ww) * v, sx + cos(a + ww) * v, sy + sin(a + ww) * v, sx + cos(a + ww) * u, sy + sin(a + ww) * u], col, al * (1 + hot) * (1 - (j + 0.5) / 6) ** 1.3, true);
        }
      }
      if (pulse < 0.4) front(g, p.x, p.y + 2, 12 + 60 * ease.outCubic(pulse / 0.4), 12, 0xff5a68, (1 - pulse / 0.4) * 0.6);
    },
    over: (g, e) => {
      const [sx, sy] = at(e.t), s = 13 * ease.outBack(clamp(e.t / 0.35, 0, 1)) * (e.t > DUR - 0.35 ? 1 + (e.t - DUR + 0.35) * 2.4 : 1), hot = Math.max(clamp(1 - pulse * 5, 0, 1), clamp((e.t - DUR + 0.35) / 0.35, 0, 1));
      const kk = inOut(e, 0.5, 0.2);
      for (const b of beams) {
        // a shaft of light, narrow at the stone and opening onto the foe, whose skin turns to gold under it
        const k = 1 - (b.t / 0.36) ** 2, ex = b.e.x, ey = b.e.y - b.e.z, d = hypot(ex - sx, ey - sy) || 1, nx = (-(ey - sy) / d) * b.e.r, ny = ((ex - sx) / d) * b.e.r;
        g.poly([sx, sy, ex + nx, ey + ny, ex - nx, ey - ny], 0xff4a5a, 0.5 * k, true);
        g.poly([sx, sy, ex + nx * 0.4, ey + ny * 0.4, ex - nx * 0.4, ey - ny * 0.4], 0xfff0e0, 0.9 * k, true);
        g.glowLine(sx, sy, ex, ey, 9, 0xff4a5a, 0.35 * k);
        g.poly(gon(ex, ey, b.e.r + 2, 8, 0.4), GOLD[3], 0.75 * k, true);
      }
      stone(g, sx, sy, s, e.t, hot);
      for (let i = 0; i < 4; i++) {
        // splinters of it keep their place round the whole
        const a = -e.t * 1.6 + (i * PI) / 2, r = (s + 8) * kk + 5 * hot, x = sx + cos(a) * r, y = sy + sin(a) * r;
        g.quad(x, y, a + PI / 4, -3.2, -3.2, 6.4, 6.4, INK);
        g.quad(x, y, a + PI / 4, -2.2, -2.2, 4.4, 4.4, i % 2 ? 0xff5a68 : 0xffc0c0);
      }
    },
    end: () => {
      const [sx, sy] = at(DUR);
      strike(c, p.x, p.y, 92, 0xff5a68, 0.45, 16);
      fx.shards(sx, sy, 20, 0xff6a78, 0x9a1432, 1.6);
      fx.flare(sx, sy, 24, 0xffffff, 0.1);
      fx.light(p.x, p.y, 150, 0xff4a5a, 1, 0.4);
      c.shake(8);
      if (c.area(p.x, p.y, 84, 3.6, 190, { stun: 1.2 })) coins(c, p.x, p.y, 4);
      sfx.cue('j_stone_break');
    },
  });
};

export const ALCHEMIST: [[Cast, Cast], [Cast, Cast]] = [[tide, swamp], [transmute, philosopher]];

// ---------------- paladin → judge ----------------
const HOLY = [0x8a5410, 0xf0b030, 0xffdc80, 0xfff6d0, 0xffffff];

/** a sword of light, point down at (x, y); L = its length, w = how broad the blade is */
export function lightSword(g: Gfx, x: number, y: number, L: number, w: number, k: number, sunk = 0) {
  const y1 = y - sunk, B = y - L * 0.7, h = w / 2, tip = L * 0.12;
  const blade = (e: number) => (sunk ? [x - h - e, y1, x - h - e, B, x + h + e, B, x + h + e, y1] : [x, y + e * 1.5, x - h - e, y - tip, x - h - e, B, x + h + e, B, x + h + e, y - tip]);
  g.poly(blade(1.4), HOLY[0], k);
  g.poly(blade(0), HOLY[3], k);
  g.rect(x - 0.5, B, h + 0.5, y1 - B - (sunk ? 0 : tip), HOLY[2], k);
  g.rect(x - Math.max(1, w * 0.09), B, Math.max(2, w * 0.18), (y1 - B) * 0.8, 0xffffff, k);
  // the guard, stepped like the rest of the world, then grip and pommel
  const G = w * 1.35, t = Math.max(3, w * 0.34);
  g.rect(x - G - 1, B - t - 1, G * 2 + 2, t + 2, HOLY[0], k);
  g.rect(x - G, B - t, G * 2, t, HOLY[1], k);
  g.rect(x - G, B - t, G * 2, 1, HOLY[3], k);
  g.rect(x - w * 0.62, B - t * 1.7, w * 1.24, t * 2.4, HOLY[1], k);
  g.rect(x - w * 0.62, B - t * 1.7, w * 1.24, 1, HOLY[3], k);
  const s = Math.max(2, w * 0.28), top = y - L + s * 1.6;
  g.rect(x - s / 2 - 1, top, s + 2, B - t * 1.7 - top, HOLY[0], k);
  g.rect(x - s / 2, top, s, B - t * 1.7 - top, HOLY[2], k);
  g.quad(x, top, PI / 4, -s, -s, s * 2, s * 2, HOLY[0], k);
  g.quad(x, top, PI / 4, -s + 1, -s + 1, s * 2 - 2, s * 2 - 2, HOLY[3], k);
  g.glowLine(x, y, x, y - L, w * 1.5, HOLY[1], 0.3 * k);
}
function ascend(c: JobCtl, x: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) c.run.fx.spawn(PK.Mote, x + rand(-w, w), y - rand(0, h), rand(-10, 10), rand(-90, -25), rand(0.4, 1), HOLY[1], { c2: 0xffffff });
}

/** one great sword out of the sky, and a cross of light where it stands */
const skySword: Cast = (c) => {
  const [x, y] = c.crowd(150, 44), run = c.run, fx = run.fx, FALL = 0.42, L = 128, ARM = 92, seed = rand(0, 99);
  sfx.cue('j_judge_call');
  c.add(FALL, {
    floor: (g, e) => {
      const k = e.t / FALL;
      brackets(g, x, y, 34 - 12 * k, 0, HOLY[2], k);
      g.ellipse(x, y, 24 * k, 11 * k, 0x000000, 0.5, true);
    },
    over: (g, e) => {
      const q = clamp((e.t - 0.2) / (FALL - 0.2), 0, 1), z = (1 - q * q) * 230;
      g.poly([x - 1, y - 230, x + 1, y - 230, x + 16 * (e.t / FALL), y, x - 16 * (e.t / FALL), y], HOLY[2], 0.24, true);
      if (e.t > 0.2) {
        g.poly([x - 10, y - z - L * 0.6, x, y - z - L - 120, x + 10, y - z - L * 0.6], HOLY[2], 0.55, true);
        lightSword(g, x, y - z, L, 19, 1);
      }
    },
    end: () => {
      strike(c, x, y, 78, HOLY[2], 0.45, 16);
      fx.light(x, y, 160, HOLY[1], 1, 0.45);
      fx.dust(x, y, 18);
      fx.shards(x, y, 14, HOLY[3], HOLY[0], 1.4);
      c.shake(10);
      sfx.cue('j_judge_fall');
      c.area(x, y, 40, 5, 190, { stun: 1.1 });
      const arms = new Set<Enemy>();
      c.add(1.5, {
        upd: (_dt, e) => {
          // the arms of the cross run out over the ground and strike once
          const r = ARM * ease.outCubic(clamp(e.t / 0.26, 0, 1));
          if (e.t < 0.32)
            for (const q of c.foes(x, y, r)) {
              const dx = Math.abs(q.x - x), dy = Math.abs(q.y - y);
              if (arms.has(q) || Math.min(dx, dy) > 11 + q.r) continue;
              arms.add(q);
              c.hit(q, 2.2, (q.x - x) * 1.4, (q.y - y) * 1.4);
              for (let i = 0; i < 6; i++) fx.flame(q.x + rand(-4, 4), q.y + 3, rand(-14, 14), rand(-110, -50), rand(0.3, 0.5), rand(2.6, 4.4), Fuel.Holy, { heat: 1.2 });
            }
          if (Math.random() < 0.5) ascend(c, x, y - 10, 10, 90, 1);
        },
        floor: (g, e) => {
          const r = ARM * ease.outCubic(clamp(e.t / 0.26, 0, 1)), k = 1 - clamp((e.t - 0.5) / 0.9, 0, 1), w = 9 * (0.35 + 0.65 * k);
          cracks(g, x, y, 34, 7, seed, 1, k, HOLY[1], Math.min(1, k * 2));
          for (const [q, col, a] of [[1, HOLY[1], 0.7], [0.6, HOLY[2], 0.9], [0.28, 0xffffff, 1]] as const) {
            g.poly([x - r, y, x, y - w * q, x + r, y, x, y + w * q], col, a * k, true);
            g.poly([x, y - r, x + w * q, y, x, y + r, x - w * q, y], col, a * k, true);
          }
          g.glow(x, y, 80, HOLY[1], 0.4 * k);
        },
        over: (g, e) => {
          // it stands, then goes up in light from the point
          const k = clamp((1.5 - e.t) / 0.5, 0, 1), j = e.t < 0.2 ? sin(e.t * 90) * (0.2 - e.t) * 9 : 0;
          lightSword(g, x + j, y + 8, L, 19 * (0.3 + 0.7 * k), k, 8);
        },
        end: () => ascend(c, x, y, 8, 110, 16),
      });
    },
  });
};

/** a shaft of heaven's light at (x, y): streaks pour down it, brightest in the middle */
function shaft(g: Gfx, x: number, y: number, w: number, t: number, k: number) {
  const [x0, x1, y0] = view(g, x, y, w, 230, 0);
  for (let ix = x0; ix <= x1; ix++) {
    const d = Math.abs(ix + 0.5 - x) / w, foot = y + Math.sqrt(Math.max(0, 1 - d * d)) * w * 0.34;
    for (let iy = y0; iy < foot && iy < g.h - g.oy; iy++) {
      const n = tileNoise(ix * 2.6 + 11, iy * 0.22 - t * 85), v = (1 - d) * 1.25 + (n - 0.5) * 0.75;
      if (v < 0.12) continue;
      const c = v > 0.82 ? 0xffffff : v > 0.55 ? HOLY[3] : v > 0.32 ? HOLY[2] : HOLY[1];
      g.blend(ix, iy, c, Math.min(1, 0.3 + v * 0.8) * k);
      g.lit(ix, iy, HOLY[1], v * 0.16 * k);
    }
  }
  g.glow(x, y, w * 4, HOLY[1], 0.5 * k);
}
/** a shaft of light that walks from foe to foe and burns the ground it crosses */
const gaze: Cast = (c) => {
  const [x0, y0] = c.crowd(140, 40), fx = c.run.fx, s = { x: x0, y: y0, vx: 0, vy: 0 }, path: { x: number; y: number; t: number }[] = [], DUR = 3.6;
  let tk = 0, step = 0;
  sfx.cue('j_judge_gaze');
  c.add(DUR, {
    upd: (dt, e) => {
      const near = c.foes(s.x, s.y, 130), q = near.find((v) => hypot(v.x - s.x, v.y - s.y) > 12) ?? near[0];
      if (q && e.t > 0.25) {
        const d = hypot(q.x - s.x, q.y - s.y) || 1;
        s.vx += ((q.x - s.x) / d) * 520 * dt;
        s.vy += ((q.y - s.y) / d) * 520 * dt;
      }
      const v = hypot(s.vx, s.vy), lim = v > 105 ? 105 / v : 1;
      s.vx *= lim;
      s.vy *= lim;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      step -= dt;
      if (step <= 0) {
        step = 0.07;
        path.push({ x: s.x, y: s.y, t: e.t });
        c.shake(1.2);
      }
      tk -= dt;
      if (tk <= 0) {
        tk = c.tick;
        c.area(s.x, s.y, 25, 1 * (tk / 0.2), 26, { stun: 0.12 });
      }
      for (let i = 0; i < 2; i++) {
        const a = rand(0, TAU);
        if (Math.random() < dt * 40) fx.flame(s.x + cos(a) * 14, s.y + sin(a) * 7, cos(a) * 70, sin(a) * 40 - 30, rand(0.25, 0.5), rand(2.6, 4.6), Fuel.Holy, { heat: 1.2, drag: 3 });
      }
    },
    floor: (g, e) => {
      // the track glows and cools behind it
      const tr = path.filter((q) => e.t - q.t < 1.9);
      if (tr.length > 1) {
        const a0 = Math.min(...tr.map((q) => q.x)), a1 = Math.max(...tr.map((q) => q.x)), b0 = Math.min(...tr.map((q) => q.y)), b1 = Math.max(...tr.map((q) => q.y));
        const [vx0, vx1, vy0, vy1] = view(g, (a0 + a1) / 2, (b0 + b1) / 2, (a1 - a0) / 2 + 14, (b1 - b0) / 2 + 14);
        for (let iy = vy0; iy <= vy1; iy++)
          for (let ix = vx0; ix <= vx1; ix++) {
            let v = 0;
            for (const q of tr) {
              const dx = ix + 0.5 - q.x, dy = iy + 0.5 - q.y, dd = dx * dx + dy * dy;
              if (dd < 150) v = Math.max(v, (1 - dd / 150) * (1 - (e.t - q.t) / 1.9));
            }
            if (v < 0.05) continue;
            const n = flowNoise(ix * 0.6, iy * 0.6), h = v * 1.5 - n * 0.9;
            g.blend(ix, iy, 0x120a08, Math.min(0.7, v * 2.2));
            if (h > 0.02) g.blend(ix, iy, h > 0.62 ? HOLY[3] : h > 0.36 ? HOLY[1] : h > 0.16 ? 0xc8641a : 0x6a2c10, 0.9);
            if (h > 0.16) g.lit(ix, iy, HOLY[1], h * 0.25);
          }
      }
      const k = inOut(e, 0.2, 0.25);
      g.ellipse(s.x, s.y, 27 * k, 13 * k, HOLY[1], 0.6 * k, true);
      g.ellipse(s.x, s.y, 20 * k, 9 * k, HOLY[3], 0.9 * k, true);
    },
    over: (g, e) => {
      const k = inOut(e, 0.2, 0.25);
      shaft(g, s.x, s.y, 17 * (0.25 + 0.75 * k) + sin(e.t * 30), e.t, k);
      for (let i = 0; i < 5; i++) {
        const a = 0.35 + (i / 4) * (PI - 0.7);
        flameTongue(g, s.x + cos(a) * 19 * k, s.y + sin(a) * 9, 7, 14 * k, e.t, i, Fuel.Holy);
      }
    },
    end: () => {
      const { x, y } = s;
      strike(c, x, y, 74, HOLY[2], 0.45, 18);
      fx.fireball(x, y, 34, Fuel.Holy, 1);
      fx.light(x, y, 150, HOLY[1], 1, 0.4);
      ascend(c, x, y, 26, 60, 18);
      c.shake(8);
      c.area(x, y, 60, 3.4, 190, { stun: 0.8 });
      sfx.cue('j_judge_end');
    },
  });
};
/** a small sword of light that answers a parry (the judge's trait) */
export function verdict(c: JobCtl, q: Enemy) {
  c.add(0.6, {
    over: (g, e) => {
      const u = clamp(e.t / 0.16, 0, 1), k = clamp((0.6 - e.t) * 4, 0, 1);
      lightSword(g, q.x, q.y - (1 - u * u) * 120 + 4, 58, 8, k, u < 1 ? 0 : 4);
    },
  });
  c.later(0.16, () => {
    c.hit(q, 2.6, 0, 0, { stun: 0.5 });
    c.run.fx.ring(q.x, q.y, 3, 24, 0.28, HOLY[3], 2);
    c.run.fx.sparks(q.x, q.y, -PI / 2, 1.2, 8, 180, HOLY[2], 0xffffff, 0.3);
    sfx.cue('j_judge_verdict');
  });
}

// ---------------- paladin → bulwark ----------------
const WARD = [0x16305e, 0x3a78d8, 0x86c8ff, 0xe4f6ff, 0xffdc80];

/** a kite shield of light, flat to the eye; s = 1 is 46 tall */
function aegis(g: Gfx, x: number, y: number, s: number, k: number, hot = 0) {
  const P: [number, number][] = [[0, -23], [18, -19], [19, 2], [11, 15], [0, 25], [-11, 15], [-19, 2], [-18, -19]];
  const at = (e: number, f = 1) => P.flatMap(([u, v]) => [x + (u * f + Math.sign(u) * e) * s, y + (v * f + Math.sign(v) * e) * s]);
  const half = (f: number, d: number) => P.filter(([u]) => u * d >= 0).sort((a, b) => a[1] - b[1]).flatMap(([u, v]) => [x + u * f * s, y + v * f * s]);
  g.poly(at(1.4), WARD[0], k);
  g.poly(at(0), WARD[4], k);
  g.poly(at(0, 0.86), WARD[0], k);
  g.poly(half(0.8, -1), mix(WARD[2], 0xffffff, hot), k);
  g.poly(half(0.8, 1), mix(WARD[1], 0xffffff, hot), k);
  // the cross on it
  g.poly([x - 3 * s, y - 16 * s, x + 3 * s, y - 16 * s, x + 3 * s, y + 16 * s, x - 3 * s, y + 16 * s], WARD[3], k);
  g.poly([x - 13 * s, y - 7 * s, x + 13 * s, y - 7 * s, x + 13 * s, y - 1 * s, x - 13 * s, y - 1 * s], WARD[3], k);
  g.glow(x, y, 44 * s, WARD[1], 0.35 * k);
}
/** a shield as tall as three men drives forward and carries everyone with it */
const ram: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, x = p.x, y = p.y, ca = cos(aim), sa = sin(aim), FAR = 128, GO = 0.22, RUN = 0.46, S = 1.35, hit = new Set<Enemy>(), was: [number, number][] = [];
  let sx = x + ca * 24, sy = y + sa * 24;
  sfx.cue('j_ward_raise');
  c.later(GO, () => {
    sfx.cue('j_ward_ram');
    c.shake(4);
    fx.dust(sx, sy + 20, 12, aim + PI, 0.7);
  });
  c.add(GO + RUN, {
    upd: (_dt, e) => {
      const u = clamp((e.t - GO) / RUN, 0, 1), d = 24 - 9 * sin(clamp(e.t / GO, 0, 1) * PI) + FAR * ease.inQuad(u);
      sx = x + ca * d;
      sy = y + sa * d;
      if (u <= 0) return;
      was.unshift([sx, sy]);
      was.length = Math.min(was.length, 12);
      c.sweepShots(sx, sy, 34);
      for (const q of c.foes(sx, sy, 31)) {
        if (!hit.has(q)) {
          hit.add(q);
          c.hit(q, 2.6, ca * 330, sa * 330, { stun: 0.7 });
          fx.sparks(q.x, q.y, aim, 0.9, 7, 220, WARD[2], 0xffffff, 0.25);
        }
      }
    },
    over: (g, e) => {
      const s = S * ease.outBack(clamp(e.t / GO, 0, 1)), run = e.t > GO;
      for (let i = 9; i >= 3; i -= 3) if (was[i]) aegis(g, was[i][0], was[i][1], s, 0.26 - i * 0.02);
      if (run) {
        // the air piles up in front of it
        const R = 40 * S, u = (e.t - GO) / RUN;
        front2(g, sx - ca * 14, sy - sa * 14, R, aim, 1.05, WARD[2], 0.5 + 0.5 * u);
      }
      aegis(g, sx, sy, s, 1, clamp(1 - e.t / 0.14, 0, 1));
    },
    end: () => {
      const hx = sx + ca * 8, hy = sy + sa * 8;
      strike(c, hx, hy, 76, WARD[2], 0.42, 14);
      fx.light(hx, hy, 150, WARD[1], 1, 0.35);
      fx.shards(sx, sy, 22, WARD[3], WARD[1], 1.6);
      fx.shards(sx, sy, 8, WARD[4], 0x8a5410, 1.4);
      c.shake(9);
      c.area(hx, hy, 56, 3.6, 260, { stun: 1.1 });
      c.sweepShots(hx, hy, 64);
      sfx.cue('j_ward_slam');
    },
  });
};
/** a bow wave: a solid arc that thins toward its ends */
function front2(g: Gfx, x: number, y: number, R: number, a: number, half: number, c: number, k: number) {
  const n = 12, O: number[] = [], I: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1, b = a + u * half, w = 7 * (1 - u * u) + 0.4;
    O.push(x + cos(b) * R, y + sin(b) * R);
    I.push(x + cos(b) * (R - w), y + sin(b) * (R - w));
  }
  for (let i = 0; i < n; i++) g.poly([O[i * 2], O[i * 2 + 1], O[i * 2 + 2], O[i * 2 + 3], I[i * 2 + 2], I[i * 2 + 3], I[i * 2], I[i * 2 + 1]], i > 2 && i < n - 3 ? 0xffffff : c, k, true);
  g.glow(x + cos(a) * R, y + sin(a) * R, R * 0.7, c, 0.4 * k);
}

/** one block of the wall */
function brick(g: Gfx, x: number, y: number, s: number, k: number, hot: number) {
  const l = Math.round(x - s / 2), t = Math.round(y - s);
  g.rect(l - 1, t - 1, s + 2, s + 2, WARD[0], k);
  g.rect(l, t, s, s, mix(WARD[1], 0xffffff, hot), k);
  g.rect(l, t, s, 2, WARD[3], k);
  g.rect(l, t, 2, s, WARD[2], k);
  g.rect(l + 3, t + 4, s - 6, s - 7, mix(WARD[2], 0xffffff, hot), k * 0.75);
}
/** blocks of light drop into a ring and make a wall; when its time is up the wall itself is thrown outward */
const fortress: Cast = (c) => {
  const p = c.p, fx = c.run.fx, x = p.x, y = p.y, R = 54, N = 22, DUR = 6.5, S = 13;
  const bricks: { x: number; y: number; row: number; at: number; a: number; hit: number }[] = [];
  for (let i = 0; i < N; i++) {
    const a = -PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TAU / N), q = { x: x + cos(a) * R, y: y + sin(a) * R * 0.86 + 5, a, hit: 0 };
    bricks.push({ ...q, row: 0, at: 0.1 + i * 0.016 });
    // every other one carries a merlon
    if (Math.round((a + PI / 2) / (TAU / N)) % 2 === 0) bricks.push({ ...q, row: 1, at: 0.3 + i * 0.014 });
  }
  bricks.sort((a, b) => a.y - b.y || a.row - b.row);
  let tk = 0.5, thud = 0;
  sfx.cue('j_ward_build');
  c.add(DUR, {
    upd: (dt, e) => {
      const inside = hypot(p.x - x, (p.y - y) / 0.9) < R;
      c.warded = inside && !c.puppet && e.t < DUR - 0.05;
      if (inside) c.heal(5 * dt);
      if (e.t > 0.2) c.sweepShots(x, y, R + 4);
      while (thud < bricks.length && e.t > 0.24 + thud * 0.011) {
        if (thud % 6 === 0) {
          const b = bricks[thud];
          fx.dust(b.x, b.y, 3);
          c.shake(1.5);
          sfx.cue('j_ward_brick');
        }
        thud++;
      }
      tk -= dt;
      if (tk <= 0) {
        tk = c.tick * 2;
        for (const q of c.foes(x, y, R + 8)) {
          const d = hypot(q.x - x, q.y - y) || 1;
          c.hit(q, 0.6 * (tk / 0.4), ((q.x - x) / d) * 130, ((q.y - y) / d) * 130);
          // the block it ran into lights up
          let near = bricks[0];
          for (const b of bricks) if (hypot(b.x - q.x, b.y - q.y) < hypot(near.x - q.x, near.y - q.y)) near = b;
          near.hit = 1;
        }
      }
      for (const b of bricks) b.hit = Math.max(0, b.hit - dt * 4);
      if (Math.random() < dt * 16) {
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R * 0.85;
        fx.spawn(PK.Mote, x + cos(a) * r, y + sin(a) * r, 0, rand(-34, -14), rand(0.5, 1), WARD[2], { c2: 0xffffff });
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.35, 0.2);
      zone(g, x, y, (R - 5) * ease.outCubic(k), WARD[1], WARD[2], 0.8 * k);
      g.rectBlend(Math.round(x - 2), Math.round(y - 22), 5, 45, WARD[2], 0.3 * k);
      g.rectBlend(Math.round(x - 22), Math.round(y - 2), 45, 5, WARD[2], 0.3 * k);
      wall(g, e.t, true);
    },
    over: (g, e) => wall(g, e.t, false),
    end: () => {
      c.warded = false;
      strike(c, x, y, R + 58, WARD[2], 0.45, 0);
      fx.light(x, y, 170, WARD[1], 1, 0.4);
      c.shake(9);
      c.area(x, y, R + 44, 4, 300, { stun: 0.9 });
      sfx.cue('j_ward_burst');
      c.add(0.42, {
        over: (g, q) => {
          const u = q.t / q.dur, d = 62 * ease.outCubic(u);
          for (const b of bricks) {
            const bx = b.x + cos(b.a) * d, by = b.y + sin(b.a) * d - b.row * S - sin(u * PI) * 12, s = (S / 2) * (1 - u * 0.5), k = 1 - u * u;
            g.quad(bx, by - S / 2, b.a + u * 5, -s - 1, -s - 1, s * 2 + 2, s * 2 + 2, WARD[0], k);
            g.quad(bx, by - S / 2, b.a + u * 5, -s, -s, s * 2, s * 2, u < 0.3 ? WARD[3] : WARD[2], k);
          }
        },
      });
    },
  });
  function wall(g: Gfx, t: number, back: boolean) {
    const warn = t > DUR - 0.4 ? 0.5 + 0.5 * sin(t * 50) : 0;
    for (const b of bricks) {
      if (b.y < y + 5 !== back) continue;
      const u = clamp((t - b.at) / 0.14, 0, 1);
      if (u <= 0) continue;
      brick(g, b.x, b.y - b.row * (S - 1) - (1 - u * u) * 90, S, 0.3 + 0.7 * u, Math.max(b.hit, warn, clamp(1 - (t - b.at - 0.14) * 6, 0, 1) * u));
    }
  }
};

export const PALADIN: [[Cast, Cast], [Cast, Cast]] = [[skySword, gaze], [ram, fortress]];
