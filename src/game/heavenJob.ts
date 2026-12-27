// World Heaven's job: the herald of the sky, and the two it can become, the seraph and the conductor of heaven.
// Same rules as the other skills (advSkills.ts): small entities that draw and strike; nothing is worn.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, angDiff, clamp, ease, hash2, lerp, mix, rand } from '../engine/math';
import { crescent, dusk, front, inOut, rays, strike } from './advArt';
import type { Cast } from './advSkills';
import { wings } from './duelArt';
import type { Enemy } from './enemies';
import { PK } from './fx';
import type { JobCtl } from './jobs';
import { feather } from './realmArt';

const { cos, sin, PI, hypot } = Math;
const WHITE = 0xffffff, GOLD = 0xffd070, PALE = 0xbcd0ff;
const BOW = [0xff5a6a, 0xff9a3a, 0xffe04a, 0x6ae87a, 0x4ac8ff, 0x6a7aff, 0xc87aff];

// ---------------- feathers ----------------
interface Quill { x: number; y: number; a: number; hang: number; mul: number; to?: Enemy | null; r?: number }
/** a feather that hangs a moment, chooses somebody, and goes */
function quill(c: JobCtl, o: Quill, used: Map<Enemy, number>) {
  const run = c.run, x0 = o.x, y0 = o.y, seed = rand(0, 6), P = { x: c.p.x, y: c.p.y - 6, a: o.a };
  let to: Enemy | null = o.to ?? null, hit = 0;
  const choose = () => {
    if (to && !to.dead) return;
    to = c.pick(P.x, P.y, 270, 20, used)?.e ?? null;
  };
  c.add(o.hang + 2.4, {
    upd: (dt, e) => {
      if (hit) {
        if ((hit += dt) > 0.24) e.t = e.dur;
        return;
      }
      if (e.t < o.hang) {
        const f = Math.min(1, dt * 11);
        P.x += (x0 - P.x) * f;
        P.y += (y0 + sin(e.t * 6 + seed) * 3 - P.y) * f;
        if (e.t > o.hang - 0.14) {
          choose();
          if (to) P.a += angDiff(P.a, Math.atan2(to.y - to.z - P.y, to.x - P.x)) * Math.min(1, dt * 24);
        }
        return;
      }
      choose();
      if (to) P.a += angDiff(P.a, Math.atan2(to.y - to.z - P.y, to.x - P.x)) * Math.min(1, dt * 18);
      P.x += cos(P.a) * 540 * dt;
      P.y += sin(P.a) * 540 * dt;
      if (to && hypot(to.x - P.x, to.y - to.z - P.y) < to.r + 9) {
        hit = 0.01;
        c.area(P.x, P.y, o.r ?? 13, o.mul, 24);
        run.fx.sparks(P.x, P.y, P.a, 0.7, 5, 170, WHITE, PALE, 0.2);
        run.fx.flare(P.x, P.y, 6, WHITE, 0.06);
        sfx.cue('hvn_quill', 0.7, rand(0.9, 1.15));
      }
    },
    over: (g, e) => {
      const k = hit ? 1 - hit / 0.24 : clamp(Math.min(e.t * 9, (e.dur - e.t) * 5), 0, 1);
      if (!hit && e.t > o.hang) g.beam(P.x - cos(P.a) * 36, P.y - sin(P.a) * 36, P.x, P.y, 1.6, PALE, 0.7 * k);
      feather(g, P.x - cos(P.a) * 10, P.y - sin(P.a) * 10, P.a, 21, 3.4, WHITE, k, 0.08);
    },
  });
}
/** the light step: feathers left in the air where a dash began */
export function shed(c: JobCtl, n: number) {
  const used = new Map<Enemy, number>(), { x, y } = c.p;
  for (let i = 0; i < n; i++) {
    const a = -PI / 2 + (i - (n - 1) / 2) * 0.55;
    quill(c, { x: x + cos(a) * 24, y: y - 6 + sin(a) * 18, a, hang: 0.2 + i * 0.04, mul: 0.75 }, used);
  }
}

// ---------------- the herald ----------------
/** seven colours leap from the hand to the crowd; then each colour in turn slides down the arch and bursts at its foot */
const rainbow: Cast = (c) => {
  const p = c.p, run = c.run, [x1, y1] = c.mark, x0 = p.x, y0 = p.y - 4, D = hypot(x1 - x0, y1 - y0), H = 34 + D * 0.42, UP = 0.32, STAY = 0.3, STEP = 0.09, W = 3.6;
  const at = (u: number, band: number): [number, number] => {
    const h = sin(u * PI) * (H + band * W);
    return [lerp(x0, x1, u) + (u - 0.5) * 2 * band * W * 0.9 * Math.sign(x1 - x0 || 1), lerp(y0, y1, u) - h];
  };
  const feet = c.spread(7, x1, y1, 74, 32, 24, 0.3).map((m) => [m.x, m.y] as [number, number]);
  while (feet.length < 7) {
    const a = feet.length * 2.4;
    feet.push([x1 + cos(a) * 26, y1 + sin(a) * 18]);
  }
  sfx.cue('hvn_bow');
  c.add(UP + STAY + STEP * 7 + 0.3, {
    floor: (g, e) => {
      // its light on the ground
      const q = ease.outCubic(clamp(e.t / UP, 0, 1)), k = inOut(e, 0.1, 0.3);
      g.glowLine(x0, y0, lerp(x0, x1, q), lerp(y0, y1, q), 24, 0xd8e0ff, 0.24 * k);
    },
    over: (g, e) => {
      const q = ease.outCubic(clamp(e.t / UP, 0, 1)), n = 20;
      for (let b = 0; b < 7; b++) {
        // once its turn comes a band runs out at its foot
        const s = ease.inQuad(clamp((e.t - UP - STAY - (6 - b) * STEP) / 0.26, 0, 1));
        if (s >= 1) continue;
        for (let i = 0; i < n; i++) {
          const u0 = Math.max(s, i / n), u1 = Math.min(q, (i + 1) / n);
          if (u1 <= u0) continue;
          g.beam(...at(u0, b), ...at(u1 + 0.012, b), W + 0.8, BOW[6 - b], 0.94);
        }
        if (b === 6 && s <= 0) for (let i = 0; i < n * q; i++) g.beam(...at(i / n, 6.5), ...at(Math.min(q, (i + 1) / n) + 0.01, 6.5), 1.2, WHITE, 0.9);
      }
      if (q < 1) {
        const [hx, hy] = at(q, 3);
        g.glow(hx, hy, 32, WHITE, 0.8);
        g.disc(hx, hy, 7, WHITE);
      }
    },
  });
  c.later(UP, () => {
    run.fx.light(x1, y1, 90, WHITE, 0.7, 0.2);
    strike(c, x1, y1, 46, PALE, 0.32, 0);
    c.area(x1, y1, 44, 2.1, 120, { stun: 0.5 });
    // whoever stands under the arch is caught in its light
    for (const e of run.enemies) {
      if (e.dead) continue;
      const u = clamp(((e.x - x0) * (x1 - x0) + (e.y - y0) * (y1 - y0)) / (D * D || 1), 0, 1);
      if (u < 0.8 && hypot(e.x - lerp(x0, x1, u), e.y - lerp(y0, y1, u)) < 22 + e.r) c.hit(e, 1.8, 0, -60);
    }
    c.shake(4);
    sfx.cue('hvn_bow_land');
  });
  feet.forEach(([x, y], i) => {
    const col = BOW[i], t0 = UP + STAY + i * STEP + 0.24;
    c.later(t0, () => {
      c.area(x, y, 32, 1.25, 90);
      run.fx.light(x, y, 60, col, 0.8, 0.18);
      run.fx.sparks(x, y - 4, -PI / 2, 1.3, 9, 210, col, WHITE, 0.36);
      sfx.cue('hvn_note', 0.9, 0.84 * Math.pow(2, [0, 2, 4, 5, 7, 9, 12][i] / 12));
      if (i % 2) c.shake(2.4);
      c.add(0.34, {
        floor: (g, e) => {
          const q = e.t / e.dur;
          g.ring(x, y, 8 + 26 * ease.outCubic(q), 5 * (1 - q) + 0.5, col, 1 - q);
        },
        over: (g, e) => {
          // a splash of the one colour
          const q = e.t / e.dur, r = 15 * ease.outCubic(Math.min(1, q * 2.4)) * (1 - ease.inQuad(q));
          for (let j = 0; j < 6; j++) {
            const a = (j / 6) * TAU + i, d = 8 + 24 * ease.outCubic(q);
            g.disc(x + cos(a) * d, y + sin(a) * d * 0.8 - 12 * sin(q * PI), 3.6 * (1 - q), col);
          }
          g.disc(x, y - 3, r, col);
          g.disc(x, y - 3, r * 0.55, WHITE);
        },
      });
    });
  });
};

/** a round of light opens under them, they are carried up in it, and it lets go */
const ascend: Cast = (c) => {
  const [x, y] = c.mark, run = c.run, R = 62, UP = 1.25, FALL = 0.16, up = new Set<Enemy>();
  let next = 0.15;
  const height = (t: number) => (t < UP ? 58 * ease.inOutSine(clamp(t / 0.9, 0, 1)) + 2 * sin(t * 9) : 58 * (1 - ease.inQuad(clamp((t - UP) / FALL, 0, 1))));
  sfx.cue('hvn_rise');
  c.add(UP + FALL + 0.4, {
    upd: (dt, e) => {
      if (e.t < UP) {
        for (const q of c.foes(x, y, R)) if (!q.boss && !q.untouchable()) up.add(q);
        if ((next -= dt) <= 0) {
          next = 0.3;
          c.area(x, y, R, 0.75, -30, { stun: 0.45, quiet: true });
        }
        if (Math.random() < dt * 40) {
          const a = rand(0, TAU), d = R * Math.sqrt(Math.random());
          run.fx.spawn(PK.Mote, x + cos(a) * d, y + sin(a) * d * 0.9, 0, rand(-130, -70), rand(0.5, 0.8), Math.random() < 0.5 ? GOLD : WHITE, { c2: PALE });
        }
      }
      const z = Math.max(0, height(e.t));
      for (const q of up) if (!q.dead && (q.state === 'stun' || e.t > UP)) q.z = e.t > UP + FALL ? 0 : Math.max(q.z * (e.t < UP ? 1 : 0), z);
      if (e.t >= UP + FALL && up.size >= 0 && next < 9) {
        next = 99;
        for (const q of up) q.z = 0;
        c.area(x, y, R + 6, 5.4, 210, { stun: 0.7 });
        c.shake(9);
        run.fx.light(x, y, 130, WHITE, 0.9, 0.2);
        run.fx.dust(x, y + 4, 14);
        run.fx.shards(x, y, 10, WHITE, 0x8aa4ee, 1.3);
        strike(c, x, y, R + 22, GOLD, 0.4, 16);
        sfx.cue('hvn_fall');
      }
    },
    end: () => up.forEach((q) => (q.z = 0)),
    floor: (g, e) => {
      const o = ease.outBack(clamp(e.t / 0.22, 0, 1)), k = inOut(e, 0.1, 0.35), r = R * o;
      g.ellipse(x, y, r, r, 0xfff4d0, 0.2 * k, true);
      g.ring(x, y, r, 3, GOLD, k);
      g.ring(x, y, r - 6, 1, WHITE, 0.8 * k);
      // twelve marks of a sundial go round between two lines
      g.ring(x, y, r * 0.62, 1, GOLD, 0.7 * k);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + e.t * 0.9, d = r * 0.77, L = i % 3 ? 4 : 8;
        g.poly([x + cos(a) * (d + L), y + sin(a) * (d + L), x - sin(a) * 2.6 + cos(a) * d, y + cos(a) * 2.6 + sin(a) * d, x + cos(a) * (d - L), y + sin(a) * (d - L), x + sin(a) * 2.6 + cos(a) * d, y - cos(a) * 2.6 + sin(a) * d], i % 3 ? GOLD : WHITE, k);
      }
    },
    over: (g, e) => {
      // the shaft they rise in: light thinning upward in flat steps, bright at the rims
      const k = (e.t < UP ? clamp(e.t / 0.25, 0, 1) : clamp(1 - (e.t - UP) / 0.14, 0, 1)) * 0.9, w = R * 0.92;
      for (let i = 0; i < 9; i++) {
        const v = y - i * 13, f = (1 - i / 9) * k;
        g.rectBlend(x - w, v - 13, w * 2, 13, 0xfff0c0, 0.13 * f);
        for (const h of [-1, 1]) g.rectBlend(x + h * w - 1.5, v - 13, 3, 13, WHITE, 0.6 * f);
      }
      for (let i = 0; i < 7; i++) {
        const q = (e.t * 1.5 + hash2(i, 5)) % 1, u = (hash2(i, 9) - 0.5) * w * 1.8;
        g.beam(x + u, y - q * 108, x + u, y - q * 108 - 16, 1.6, WHITE, 0.7 * sin(q * PI) * k);
      }
    },
  });
};

// ---------------- the seraph ----------------
/** three halos come down over the crowd, each inside the last, and lock; then the middle gives out light */
const halos: Cast = (c) => {
  const [x, y] = c.mark, run = c.run, RS = [74, 52, 31], T = [0.34, 0.58, 0.82], BURST = 1.18, seed = rand(0, 99);
  sfx.cue('hvn_halo');
  RS.forEach((R, i) =>
    c.later(T[i], () => {
      c.area(x, y, R + 4, 1.25, -70, { stun: 0.6 });
      c.shake(3 + i);
      run.fx.sparks(x, y, 0, PI, 10, 190, GOLD, WHITE, 0.3);
      c.add(0.26, { floor: (g, e) => front(g, x, y, R + 16 * ease.outCubic(e.t / 0.26), 12, GOLD, 1 - e.t / 0.26) });
      sfx.cue('hvn_note', 1, 0.75 + i * 0.25);
    }),
  );
  c.later(BURST, () => {
    c.area(x, y, 82, 4.3, 260, { stun: 0.4 });
    c.sweepShots(x, y, 96);
    c.shake(11);
    if (!c.puppet) run.flash(0.14, 0xfff4d8);
    run.fx.light(x, y, 190, 0xfff0c0, 1, 0.26);
    strike(c, x, y, 104, GOLD, 0.45, 18);
    sfx.cue('hvn_nova');
    for (let i = 0; i < 12; i++) run.fx.spawn(PK.Star, x, y - 10, cos(i * 0.524) * 190, sin(i * 0.524) * 150, rand(0.5, 0.8), i % 2 ? GOLD : WHITE, { drag: 2.5 });
  });
  c.add(BURST + 0.5, {
    floor: (g, e) => {
      const k = inOut(e, 0.12, 0.3);
      g.ellipse(x, y, RS[0], RS[0], 0xfff4d0, 0.13 * k, true);
      RS.forEach((R) => g.ring(x, y, R, 1, GOLD, 0.4 * k));
    },
    over: (g, e) => {
      const out = clamp((e.t - BURST) / 0.4, 0, 1);
      RS.forEach((R, i) => {
        const q = ease.inCubic(clamp((e.t - T[i] + 0.3) / 0.3, 0, 1));
        if (q <= 0) return;
        // falls from above, wide, and closes to its size; after it has locked it breathes, and at the end it is thrown out
        const v = y - (1 - q) * 120, r = R * (1.5 - 0.5 * q) + (e.t > T[i] ? 2 * sin((e.t - T[i]) * 18) * Math.exp(-(e.t - T[i]) * 5) : 0) + ease.outCubic(out) * (60 + i * 14), k = clamp(q * 3, 0, 1) * (1 - out), w = 7 - i;
        g.ring(x, v, r + 1.5, w + 3, 0xa86a1a, 0.55 * k);
        g.ring(x, v, r, w, GOLD, k);
        g.ring(x, v, r - w * 0.3, w * 0.4, WHITE, k);
        g.ring(x, v, r, 1, 0xfff0c0, k);
        // beads of light travel each way round
        for (let j = 0; j < 4 + i; j++) {
          const a = (j / (4 + i)) * TAU + e.t * (i % 2 ? -2.6 : 2.2) + seed, bx = x + cos(a) * (r - w / 2), by = v + sin(a) * (r - w / 2);
          g.disc(bx, by, 3.2, WHITE, k);
          g.glow(bx, by, 11, GOLD, 0.6 * k);
        }
      });
      // light gathers in the middle before it goes
      const m = clamp((e.t - T[2]) / (BURST - T[2]), 0, 1);
      if (m > 0 && !out) {
        g.glow(x, y, 26 + 40 * m, GOLD, 0.7 * m);
        g.disc(x, y, 4 + 13 * ease.inQuad(m), WHITE);
      }
      if (out > 0 && out < 1) rays(g, x, y, 90 + 40 * out, 12, seed, 0xfff0c0, 1 - out, 0.12 * (1 - out));
    },
  });
};

/** great wings open; feathers leave them wave after wave, and the last wave goes all at once to where they stand thickest */
const plumage: Cast = (c) => {
  const p = c.p, D = 3.1;
  sfx.cue('hvn_unfold');
  c.buff(D, 0.12, 0);
  [0.42, 1.05, 1.68].forEach((t, w) =>
    c.later(t, () => {
      const used = new Map<Enemy, number>();
      sfx.cue('hvn_beat', 0.7, 1.1 + w * 0.08);
      c.shake(3);
      c.area(p.x, p.y, 52, 0.9, 170);
      for (let i = 0; i < 12; i++) {
        const s = i % 2 ? 1 : -1, j = i >> 1, a = -0.15 - j * 0.24;
        quill(c, { x: p.x + s * (34 + 44 * cos(a) * (0.7 + 0.1 * (j % 3))), y: p.y - 12 + 62 * sin(a), a: s > 0 ? a : PI - a, hang: 0.16 + j * 0.05, mul: 0.7 }, used);
      }
    }),
  );
  c.later(2.35, () => {
    const m = c.thick(p.x, p.y, 200, 46, 0.4), [x, y] = m?.at ?? [p.x + cos(c.facing.a) * 80, p.y + sin(c.facing.a) * 80], N = 18, T = 0.42;
    sfx.cue('hvn_beat', 1, 0.8);
    c.add(T + 0.35, {
      floor: (g, e) => g.ring(x, y, 50 - 8 * clamp(e.t / T, 0, 1), 1.6, GOLD, 0.8 * inOut(e, 0.1, 0.3)),
      over: (g, e) => {
        for (let i = 0; i < N; i++) {
          const a = (i / N) * TAU, t0 = i * 0.006, q = ease.inQuad(clamp((e.t - t0) / (T - t0), 0, 1)), d = 128 * (1 - q) + 9, k = Math.min(1, e.t * 8) * clamp((T + 0.35 - e.t) / 0.3, 0, 1), h = a + PI;
          const fx = x + cos(a) * d, fy = y + sin(a) * d * 0.92;
          if (q < 1) g.beam(fx - cos(h) * 40 * q, fy - sin(h) * 40 * q, fx, fy, 1.6, PALE, 0.6 * k);
          feather(g, fx - cos(h) * 12, fy - sin(h) * 12, h, 25, 4, i % 3 ? WHITE : 0xfff0c8, k, 0);
        }
      },
    });
    c.later(T, () => {
      c.area(x, y, 50, 4.6, 200, { stun: 0.6 });
      c.shake(9);
      c.run.fx.light(x, y, 130, WHITE, 1, 0.2);
      strike(c, x, y, 72, PALE, 0.4, 14);
      sfx.cue('hvn_nova', 0.9, 1.15);
    });
  });
  c.add(D, {
    floor: (g, e) => {
      const o = ease.outBack(clamp(e.t / 0.4, 0, 1)), k = inOut(e, 0.15, 0.4);
      let beat = 0;
      for (const t of [0.42, 1.05, 1.68, 2.35]) if (e.t > t - 0.12) beat = Math.max(beat, Math.exp(-Math.max(0, e.t - t) * 7) * clamp((e.t - t + 0.12) / 0.12, 0, 1));
      g.glow(p.x, p.y - 8, 80, PALE, 0.3 * k);
      wings(g, p.x, p.y + 6, 0.62 * o, o, -0.45 - 0.2 * beat, beat * 0.5, 0.62 * k, 0, 0xf0f4ff);
      wings(g, p.x, p.y - 6, 0.96 * o, o, 0.62 - 0.8 * beat, beat * 0.7 - 0.1, 0.72 * k);
    },
  });
};

// ---------------- the conductor ----------------
/** a note: a slanted head, a stem and a flag, all one colour */
export function note(g: Gfx, x: number, y: number, s: number, c: number, k: number, kind = 0) {
  if (k <= 0.02) return;
  const head = (hx: number) => {
    for (const [o, col] of [[1.2, 0x1c2454], [0, c]] as const) g.poly([hx - s - o, y + s * 0.3, hx - s * 0.5, y - s * 0.75 - o, hx + s * 0.8 + o, y - s * 0.55 - o, hx + s + o, y + s * 0.2, hx + s * 0.4, y + s * 0.8 + o, hx - s * 0.7, y + s * 0.8 + o], col, k);
  };
  const H = s * 3.6, w = Math.max(1.2, s * 0.34);
  if (kind) {
    head(x - s * 1.5);
    head(x + s * 1.5);
    for (const d of [-0.6, 2.4]) g.beam(x + d * s, y - s * 0.3, x + d * s, y - H, w, c, k);
    g.poly([x - 0.75 * s, y - H, x + 2.55 * s, y - H - s * 0.5, x + 2.55 * s, y - H + s * 0.5, x - 0.75 * s, y - H + s], c, k);
  } else {
    head(x);
    g.beam(x + s * 0.8, y - s * 0.3, x + s * 0.8, y - H, w, c, k);
    g.poly([x + s * 0.8, y - H, x + s * 2.2, y - H + s * 1.5, x + s * 1.8, y - H + s * 2.3, x + s * 0.8, y - H + s * 1.2], c, k);
  }
}
/** what the conductor does before anything else: the air rings, and shots fall out of it */
function resound(c: JobCtl) {
  const { x, y } = c.p;
  c.sweepShots(x, y, 74);
  c.area(x, y, 62, 1.3, 190);
  c.add(0.42, {
    floor: (g, e) => {
      const q = e.t / 0.42;
      for (const d of [0, 0.16, 0.32]) {
        const u = clamp((q - d) / (1 - d), 0, 1);
        if (u > 0) g.ring(x, y, 10 + 66 * ease.outCubic(u), 3 * (1 - u) + 0.6, d ? GOLD : WHITE, 1 - u);
      }
    },
  });
}

/** five lines of light run out through the crowd and hold it; the tune is played along them, and the last bar closes */
const staff: Cast = (c) => {
  const p = c.p, run = c.run, a = c.facing.a, ca = cos(a), sa = sin(a), x0 = p.x, y0 = p.y - 2, L = 205, GAP = 13, T = 0.36, N = 8, STEP = 0.13, END = T + 0.12 + N * STEP + 0.12, flip = ca < -0.02 ? -1 : 1;
  const at = (u: number, v: number, t: number): [number, number] => {
    const w = v + sin(u * 0.035 - t * 5) * 4 * Math.min(1, u / 60);
    return [x0 + ca * u - sa * w, y0 + sa * u + ca * w];
  };
  const inside = (e: Enemy) => {
    const u = (e.x - x0) * ca + (e.y - y0) * sa, v = (e.y - y0) * ca - (e.x - x0) * sa;
    return u > -6 && u < L + e.r && Math.abs(v) < GAP * 2 + 10 + e.r;
  };
  resound(c);
  sfx.cue('hvn_strings');
  const caught = new Set<Enemy>();
  let held = 0;
  c.add(END + 0.4, {
    upd: (dt, e) => {
      const far = (L * clamp(e.t / T, 0, 1));
      for (const q of run.enemies) if (!q.dead && !caught.has(q) && e.t < T + 0.1 && inside(q) && (q.x - x0) * ca + (q.y - y0) * sa < far) {
        caught.add(q);
        c.hit(q, 1.3, ca * 30, sa * 30, { stun: 0.7 });
      }
      if (e.t > T && e.t < END && (held -= dt) <= 0) {
        held = 0.35;
        for (const q of run.enemies) if (!q.dead && inside(q)) c.hit(q, 0.32, 0, 0, { stun: 0.45, quiet: true });
      }
    },
    over: (g, e) => {
      const q = ease.outCubic(clamp(e.t / T, 0, 1)), shut = clamp((e.t - END) / 0.1, 0, 1), k = inOut(e, 0.08, 0.34);
      for (let i = -2; i <= 2; i++) {
        const v = i * GAP * (1 - 0.85 * shut), n = 26;
        for (let j = 0; j < n; j++) {
          const u0 = (j / n) * L, u1 = Math.min(((j + 1) / n) * L + 1, L * q);
          if (u1 <= u0) break;
          const A = at(u0, v, e.t), B = at(u1, v, e.t);
          g.beam(...A, ...B, 3.4, 0xb8862a, 0.5 * k);
          g.beam(...A, ...B, 1.7, i ? 0xfff0c0 : WHITE, k);
        }
        g.glowLine(...at(0, v, e.t), ...at(L * q, v, e.t), 8, GOLD, 0.14 * k);
      }
      // the bar lines
      for (const u of [L * q, L * q - 5]) g.beam(...at(u, -GAP * 2 * (1 - 0.85 * shut), e.t), ...at(u, GAP * 2 * (1 - 0.85 * shut), e.t), u === L * q ? 3.4 : 1.4, WHITE, k);
    },
  });
  // the tune: each note is struck where somebody stands, if anybody does
  const used = new Map<Enemy, number>(), TUNE = [0, 2, 1, -1, 0, 1, 2, -2];
  for (let i = 0; i < N; i++)
    c.later(T + 0.12 + i * STEP, () => {
      const u0 = ((i + 0.6) / N) * L;
      let e: Enemy | null = null, bd = 999;
      for (const q of run.enemies) {
        if (q.dead || !inside(q)) continue;
        const d = Math.abs((q.x - x0) * ca + (q.y - y0) * sa - u0) + 60 * (used.get(q) ?? 0);
        if (d < bd) { bd = d; e = q; }
      }
      if (e) used.set(e, (used.get(e) ?? 0) + 1);
      const [x, y] = e ? [e.x, e.y] : at(u0, TUNE[i] * GAP, T), s = 5.4;
      c.area(x, y, 27, 1.2, 70);
      sfx.cue('hvn_note', 1, 0.8 * Math.pow(2, [0, 4, 7, 5, 9, 7, 11, 12][i] / 12));
      run.fx.light(x, y, 50, GOLD, 0.7, 0.14);
      c.add(0.55, {
        over: (g, q) => {
          const f = q.t / q.dur, z = 16 + 20 * ease.outCubic(f), r = 27 * ease.outCubic(Math.min(1, f * 2.2));
          g.ring(x, y, r, 3.4 * (1 - f) + 0.4, i % 2 ? GOLD : WHITE, 1 - f);
          note(g, x + flip * 2, y - z, s * (f < 0.16 ? ease.outBack(f / 0.16) : 1), i % 2 ? WHITE : 0xffe490, clamp((1 - f) * 2.4, 0, 1), i % 3 === 2 ? 1 : 0);
        },
      });
    });
  c.later(END, () => {
    const met = run.enemies.filter((q) => !q.dead && inside(q));
    for (const q of met) c.hit(q, 3.1, -sa * 60, ca * 60, { stun: 0.4 });
    c.shake(8);
    sfx.cue('hvn_chord');
    if (!c.puppet) run.hitstop(met.length ? 0.05 : 0);
    c.add(0.36, {
      over: (g, e) => {
        const f = 1 - e.t / 0.36, w = 30 * ease.outCubic(Math.min(1, e.t * 12)) * f, [ax, ay] = at(0, 0, 0), [bx, by] = [x0 + ca * L, y0 + sa * L];
        for (const [m, col] of [[1, GOLD], [0.55, WHITE]] as const) g.poly([ax, ay, ax + ca * 40 - sa * w * m, ay + sa * 40 + ca * w * m, bx - ca * 30 - sa * w * m, by - sa * 30 + ca * w * m, bx, by, bx - ca * 30 + sa * w * m, by - sa * 30 - ca * w * m, ax + ca * 40 + sa * w * m, ay + sa * 40 - ca * w * m], col, 0.9 * f);
        g.glowLine(ax, ay, bx, by, 50, GOLD, 0.5 * f);
      },
    });
  });
};

/** four movements: strings, winds, drums, and then everybody */
const symphony: Cast = (c) => {
  const p = c.p, run = c.run, B = [0.4, 1.2, 2.0, 3.05], D = 3.7;
  resound(c);
  sfx.cue('hvn_baton');
  c.add(D, {
    floor: (g, e) => dusk(c, g, 0x140e2a, 0.34 * inOut(e, 0.4, 0.5)),
    over: (g, e) => {
      // the stroke of the baton: down, left, right, up
      B.forEach((b, i) => {
        const q = (e.t - b + 0.16) / 0.4;
        if (q <= 0 || q >= 1) return;
        const m = [PI / 2, PI, 0, -PI / 2][i], h = ease.outCubic(Math.min(1, q * 1.8));
        crescent(g, p.x, p.y - 4, i === 3 ? 44 : 32, m - 1.5, m - 1.5 + 3 * h, 8, GOLD, 1 - ease.inQuad(q));
      });
    },
  });
  // I. strings: five lines snap tight across the whole field
  c.later(B[0], () => {
    const ms = c.spread(5, p.x, p.y, 190, 26, 30, 0.2), ys = ms.map((m) => m.y);
    while (ys.length < 5) ys.push(p.y + (ys.length - 2) * 34);
    const X = run.camX, W = run.g.w / 2 + 10, met = new Set<Enemy>();
    for (const y of ys) for (const e of run.enemies) if (!e.dead && !met.has(e) && Math.abs(e.y - y) < 11 + e.r && Math.abs(e.x - X) < W) {
      met.add(e);
      c.hit(e, 2.3, 0, 0, { stun: 0.45 });
    }
    c.shake(5);
    sfx.cue('hvn_strings', 1, 1.12);
    c.add(0.6, {
      over: (g, e) => {
        const q = e.t / 0.6, amp = 11 * Math.exp(-q * 5) * cos(e.t * 74), n = 22, k = 1 - ease.inQuad(q);
        for (const y of ys) {
          for (let j = 0; j < n; j++) {
            const f = (u: number): [number, number] => [X - W + u * W * 2, y + sin(u * PI) * amp];
            g.beam(...f(j / n), ...f((j + 1) / n + 0.003), 4.6, 0xb8862a, 0.5 * k);
            g.beam(...f(j / n), ...f((j + 1) / n + 0.003), 2, 0xfff4d0, k);
          }
          g.glowLine(X - W, y, X + W, y, 12, GOLD, 0.24 * k);
        }
      },
    });
  });
  // II. winds: three ribbons of air sweep round and outward
  c.later(B[1], () => {
    const { x, y } = p, met = new Set<Enemy>(), R = 150;
    sfx.cue('hvn_winds');
    c.add(0.75, {
      upd: (_dt, e) => {
        const r = 20 + R * ease.outQuad(e.t / 0.75);
        for (const q of run.enemies) if (!q.dead && !met.has(q) && hypot(q.x - x, q.y - y) < r + q.r) {
          met.add(q);
          const h = Math.atan2(q.y - y, q.x - x);
          c.hit(q, 2.2, cos(h) * 190 - sin(h) * 120, sin(h) * 190 + cos(h) * 120);
        }
      },
      over: (g, e) => {
        const q = e.t / 0.75, r = 20 + R * ease.outQuad(q), k = 1 - ease.inQuad(q);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU + e.t * 6;
          crescent(g, x, y, r, a, a + 1.7, 15 * (1 - q * 0.4), 0x7ae0d8, k, 0xeaffff);
          crescent(g, x, y, r * 0.74, a + 0.7, a + 2.1, 8, PALE, 0.8 * k);
        }
      },
    });
  });
  // III. drums: six blows, each where the crowd is
  c.later(B[2], () => {
    const ms = c.spread(6, p.x, p.y, 200, 42, 40, 0.3), pts = ms.map((m) => [m.x, m.y] as [number, number]);
    while (pts.length < 6) {
      const a = pts.length * 1.05 + 0.4;
      pts.push([p.x + cos(a) * 95, p.y + sin(a) * 68]);
    }
    pts.forEach(([x, y], i) => c.later(i * 0.12, () => {
      c.area(x, y, 42, 1.95, 130, { stun: 0.35 });
      c.shake(5);
      sfx.cue('hvn_drum', 1, i === 5 ? 0.8 : 0.95 + (i % 2) * 0.12);
      run.fx.dust(x, y, 6);
      c.add(0.4, {
        floor: (g, e) => {
          // the skin of the drum: rings that shiver, and a wave
          const q = e.t / 0.4, k = 1 - q;
          g.ellipse(x, y, 40, 40, 0xfff0d0, 0.42 * k * k, true);
          for (const r of [40, 27, 14]) g.ring(x, y, r + 3 * sin(e.t * 60 + r) * k, 2.4 * k + 0.6, r === 40 ? GOLD : WHITE, k);
          front(g, x, y, 42 + 18 * ease.outCubic(q), 12, GOLD, 0.7 * k);
        },
        over: (g, e) => rays(g, x, y, 36, 10, i, 0xffe490, clamp(1 - e.t / 0.18, 0, 1), 0.14),
      });
    }));
  });
  // IV. everybody
  c.later(B[3], () => {
    const { x, y } = p;
    c.area(x, y, 215, 3.6, 230, { stun: 0.6 });
    c.sweepShots(x, y, 215);
    c.shake(12);
    sfx.cue('hvn_tutti');
    if (!c.puppet) {
      run.flash(0.2, 0xfff0d0);
      run.hitstop(0.08);
    }
    run.fx.light(x, y, 240, 0xffe8b0, 1, 0.3);
    const ns = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * TAU + rand(-0.12, 0.12), v: rand(0.75, 1.1), s: rand(3.6, 6), c: i % 3 ? (i % 2 ? WHITE : 0xffe490) : 0x9af0e8 }));
    c.add(0.65, {
      floor: (g, e) => {
        const q = e.t / 0.65;
        front(g, x, y, 24 + 200 * ease.outCubic(q), 44 * (1 - q * 0.5), GOLD, 1 - q);
        front(g, x, y, 12 + 130 * ease.outCubic(q), 24, WHITE, (1 - q) * 0.8);
      },
      over: (g, e) => {
        const q = e.t / 0.65;
        for (const n of ns) note(g, x + cos(n.a) * 170 * n.v * ease.outCubic(q), y - 10 + sin(n.a) * 125 * n.v * ease.outCubic(q), n.s, n.c, clamp((1 - q) * 2, 0, 1), n.s > 5 ? 1 : 0);
        rays(g, x, y - 4, 80, 16, 5, 0xfff0c0, clamp(1 - q * 2.2, 0, 1), 0.12);
      },
    });
  });
};

export const HEAVEN_BASE: [Cast, Cast] = [rainbow, ascend];
export const HEAVEN: [Cast, Cast][] = [[halos, plumage], [staff, symphony]];

// ---------------- what it looks like ----------------
/** a soft ring of daylight with a rainbow caught in one side of it, and now and then a feather coming down */
export function heraldAura(g: Gfx, x: number, y: number, t: number) {
  g.glow(x, y, 30, 0xc8d8ff, 0.32 + 0.05 * sin(t * 2.4));
  for (let i = 0; i < 5; i++) {
    const r = 21.5 - i * 1.5, n = 13, a0 = -PI * 0.94 + sin(t * 0.8) * 0.1;
    for (let j = 0; j < n; j++) {
      const a = a0 + (j / n) * PI * 0.88, b = a0 + ((j + 1) / n) * PI * 0.88, k = sin(((j + 0.5) / n) * PI) ** 0.6;
      g.beam(x + cos(a) * r, y + sin(a) * r, x + cos(b) * r, y + sin(b) * r, 1.7, BOW[[0, 1, 2, 4, 6][i]], 0.85 * k);
    }
  }
  for (let i = 0; i < 2; i++) {
    const q = (t * 0.42 + i * 0.5) % 1, s = i ? 1 : -1;
    feather(g, x + s * (14 + 3 * i) + sin(q * 9 + i) * 4, y - 14 + q * 28, 1.2 + sin(q * 9 + i) * 0.7, 8, 1.6, WHITE, sin(q * PI), 0.2);
  }
}
/** six wings of light, slowly beating */
export function seraphAura(g: Gfx, x: number, y: number, t: number) {
  const b = sin(t * 2.2);
  g.glow(x, y, 46, 0xffe8b0, 0.34);
  g.ring(x, y - 2, 25, 1.6, GOLD, 0.75);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + t * 0.5;
    g.quad(x + cos(a) * 25, y - 2 + sin(a) * 25, a + PI / 4, -1.6, -1.6, 3.2, 3.2, i % 2 ? WHITE : GOLD);
  }
  // three pairs on each side, one above another, each a small wing of a few broad feathers
  for (const [dy, L, up, n] of [[7, 21, -0.5, 4], [1, 26, 0.02, 5], [-5, 32, 0.6, 6]] as const)
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), a = -(up + 0.1 * b) + f * 0.62, h = s > 0 ? a : PI - a, r0 = 9;
        feather(g, x + cos(h) * r0, y + dy + sin(h) * r0 * 0.6 + f * 3, h, (L - r0) * (1 - f * 0.4), 3.1, dy > 5 ? 0xffe9b8 : dy > 0 ? 0xeef4ff : WHITE, 0.96, -s * 0.16, 0x8a9ad8);
      }
}
/** a staff wound round into a ring, its notes walking along it, and the air ringing once a bar */
export function conductorAura(g: Gfx, x: number, y: number, t: number) {
  g.glow(x, y, 46, 0xffd070, 0.3);
  const bar = (t * 0.7) % 1;
  g.ring(x, y, 22 + 18 * ease.outCubic(bar), 1.6 * (1 - bar) + 0.3, 0x9af0e8, 0.8 * (1 - bar));
  const n = 34;
  for (let l = 0; l < 4; l++)
    for (let i = 0; i < n; i++) {
      const f = (j: number): [number, number] => {
        const a = (j / n) * TAU, r = 21 + l * 3 + sin(a * 6 - t * 2) * 0.9;
        return [x + cos(a) * r, y + sin(a) * r];
      };
      g.beam(...f(i), ...f(i + 1), 1.1, l === 3 ? 0xfff0c0 : mix(GOLD, 0xb8862a, l === 0 ? 0.4 : 0), 0.85);
    }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + t * 0.55, r = 25 + [0, 3, -2, 4, 1][i], hop = Math.abs(sin(t * 4.4 + i * 1.3)) * 2;
    note(g, x + cos(a) * r, y + sin(a) * r - hop, 2, i % 2 ? WHITE : 0xffe490, 1, i === 2 ? 1 : 0);
  }
}
