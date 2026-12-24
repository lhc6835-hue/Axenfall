// The Christmas event's job: the courier of the holy night, and what it becomes, the lord of the winter night.
// Same rules as the other skills (advSkills.ts): small entities that draw and strike; nothing is worn.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, angDiff, clamp, ease, hash2, mix, rand } from '../engine/math';
import { INK, dusk, front, inOut, rays, strike } from './advArt';
import type { Cast } from './advSkills';
import { spark4 } from './aura';
import type { Enemy } from './enemies';
import { PK } from './fx';
import type { JobCtl } from './jobs';
import { drawSled } from './awakenYule';
import { LAMPS, PLAIN, WRAPS } from './yuleArms';
import { drawGift, star4 } from './yuleArt';

const { cos, sin, PI, hypot } = Math;

/** a six-armed crystal drawn in straight lines */
export function flake(g: Gfx, x: number, y: number, r: number, rot: number, c: number, k = 1) {
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * TAU) / 6, ca = cos(a), sa = sin(a);
    g.beam(x, y, x + ca * r, y + sa * r, r > 14 ? 2 : 1, c, k);
    for (const s of [-1, 1]) {
      const b = a + s * 0.8, m = r * 0.55, L = r * 0.32;
      g.line(x + ca * m, y + sa * m, x + ca * m + cos(b) * L, y + sa * m + sin(b) * L, c, k);
    }
  }
}
/** a bell cut from flat steps, seen from the front; `sway` leans it from its top */
function bell(g: Gfx, x: number, y: number, s: number, sway: number, k: number) {
  for (const [o, c0, c1] of [[1.4, 0x5a3408, 0x5a3408], [0, 0xffd860, 0xd8922a]] as const)
    for (const [v, h, w] of [[-10, 3, 3], [-7, 4, 7], [-3, 9, 9], [6, 3, 11.5], [9, 3, 14]] as const) {
      g.quad(x, y, sway, (-w - o) * s, (v + 10 - o) * s, (w * 2 + o * 2) * s, (h + o * 2) * s, c1, k);
      g.quad(x, y, sway, (-w - o) * s, (v + 10 - o) * s, (w * 1.1 + o) * s, (h + o * 2) * s, c0, k);
    }
  g.quad(x, y, sway * 1.7, -2.4 * s, 22 * s, 4.8 * s, 4 * s, 0xfff0b8, k);
}

/** paper, ribbon and light where a present opened */
function unwrap(c: JobCtl, x: number, y: number, r: number, paper: number, ribbon: number) {
  const fx = c.run.fx, rot = rand(0, 1);
  c.add(0.34, {
    floor: (g, e) => front(g, x, y, r * (0.3 + 0.7 * ease.outCubic(e.t / e.dur)), r * 0.22, ribbon, 1 - e.t / e.dur),
    over: (g, e) => {
      const q = e.t / e.dur, o = ease.outCubic(q), f = 1 - q, w = r * 0.34 * (1 - q * 0.5);
      for (let i = 0; i < 4; i++) {
        const b = rot + (i * TAU) / 4, d = r * (0.2 + 0.6 * o);
        g.quad(x + cos(b) * d, y + sin(b) * d, b + o, -w / 2 - 1, -w / 2 - 1, w + 2, w + 2, INK, f);
        g.quad(x + cos(b) * d, y + sin(b) * d, b + o, -w / 2, -w / 2, w, w, paper, f);
        g.quad(x + cos(b) * d, y + sin(b) * d, b + o, -1, -w / 2, 2, w, ribbon, f);
      }
      star4(g, x, y, r * 0.62 * (1 - o) + 1, q < 0.3 ? 0xffffff : ribbon, { ...PLAIN, outline: paper }, rot);
    },
  });
  fx.light(x, y, r * 2.2, ribbon, 0.8, 0.18);
  for (let i = 0; i < 6; i++) fx.chunk(x, y, rand(-r, r) * 4, rand(-160, -40), LAMPS[i % 5], 2, 2, rand(0.4, 0.8));
}

// ---------------- the courier ----------------
/** a present comes down on (x, y) after F seconds */
function deliver(c: JobCtl, x: number, y: number, F: number, r: number, size: number, i: number, land: () => void) {
  const [paper, ribbon] = WRAPS[i % WRAPS.length], from = 170 + size * 3, spin = (i % 2 ? 1 : -1) * 4;
  c.add(F, {
    floor: (g, e) => {
      const k = e.t / F;
      g.disc(x, y, r * k, ribbon, 0.13, true);
      g.ring(x, y, r, 1, ribbon, 0.3 + 0.5 * k);
    },
    over: (g, e) => {
      const k = ease.inQuad(e.t / F), h = from * (1 - k), rot = spin * (1 - k);
      g.beam(x, y - h - 30, x, y - h, size * 1.3, ribbon, 0.3);
      drawGift(g, x, y - h, size, rot, paper, ribbon, PLAIN);
    },
    end: () => {
      unwrap(c, x, y, r, paper, ribbon);
      land();
    },
  });
}

/** the sack is turned out over the crowd: ten presents, and the big one last */
const sack: Cast = (c) => {
  const [mx, my] = c.mark, used = new Map<Enemy, number>(), N = 10;
  sfx.cue('j_xmas_sack');
  for (let i = 0; i < N; i++)
    c.later(i * 0.1, () => {
      const t = c.pick(mx, my, 78, 20, used, 0.34), a = rand(0, TAU), d = t ? rand(0, 5) : 14 + 44 * Math.random();
      const x = (t ? t.x : mx) + cos(a) * d, y = (t ? t.y : my) + sin(a) * d;
      deliver(c, x, y, 0.34, 20, 6, i, () => {
        sfx.cue('boom_gift', 0.55, rand(0.95, 1.25));
        c.shake(2.2);
        c.area(x, y, 21, 1.5, 90);
      });
    });
  c.later(N * 0.1 + 0.05, () => {
    const s = c.thick(mx, my, 40, 50, 0.45), [x, y] = s ? s.at : [mx, my];
    deliver(c, x, y, 0.45, 54, 19, 0, () => {
      sfx.cue('boom_gift', 1.1, 0.7);
      c.shake(8);
      strike(c, x, y, 60, 0xffd04a, 0.42, 12);
      c.area(x, y, 54, 4.6, 230, { stun: 0.8, crit: true });
      // what was in it goes up: five fireworks
      for (let i = 0; i < 5; i++) c.later(0.08 + i * 0.07, () => firework(c, x + (i - 2) * 22, y - 46 - (i % 2) * 16, 17, LAMPS[i]));
    });
  });
};
/** a burst of straight coloured rays in the air, for the eye only */
export function firework(c: JobCtl, x: number, y: number, r: number, col: number) {
  const n = 9, rot = rand(0, 1);
  c.run.fx.light(x, y, r * 3, col, 0.6, 0.16);
  c.add(0.42, {
    over: (g, e) => {
      const q = e.t / e.dur, o = ease.outCubic(q), f = 1 - q;
      for (let i = 0; i < n; i++) {
        const a = rot + (i * TAU) / n, d = r * o;
        g.beam(x + cos(a) * d * 0.55, y + sin(a) * d * 0.55 + q * 4, x + cos(a) * d, y + sin(a) * d + q * 6, 1.6 * f + 0.6, i % 3 ? col : 0xffffff, f);
      }
      g.glow(x, y, r, col, 0.5 * f);
    },
  });
}

/** aboard the sled: straight through them, a wake of light behind, and round once at the end */
const ride: Cast = (c) => {
  const p = c.p, run = c.run, f = c.facing, T = 0.72, V = 330, past: [number, number][] = [], last = new Map<Enemy, number>();
  let s = cos(f.a) < 0 ? -1 : 1;
  sfx.cue('j_xmas_ride');
  c.add(T, {
    upd: (dt, e) => {
      const v = V * (e.t < 0.1 ? e.t / 0.1 : e.t > T - 0.14 ? 0.4 + ((T - e.t) / 0.14) * 0.6 : 1);
      if (!c.puppet) {
        p.x += cos(f.a) * v * dt;
        p.y += sin(f.a) * v * dt;
        p.vx = p.vy = 0;
        p.inv = Math.max(p.inv, 0.25);
      }
      if (Math.abs(cos(f.a)) > 0.12) s = cos(f.a) < 0 ? -1 : 1;
      p.lift = 5 * Math.min(1, e.t / 0.1, (T - e.t) / 0.1);
      past.push([p.x, p.y]);
      if (past.length > 16) past.shift();
      for (const q of c.foes(p.x, p.y, 34)) {
        if ((last.get(q) ?? -1) > e.t) continue;
        last.set(q, e.t + 0.3);
        // thrown to whichever side of the sled they are on
        const side = angDiff(f.a, Math.atan2(q.y - p.y, q.x - p.x)) < 0 ? -1 : 1, b = f.a + side * 1.1;
        c.hit(q, 3.1, cos(b) * 260, sin(b) * 260, { stun: 0.5 });
      }
      for (let i = 0; i < 2; i++) run.fx.spawn(PK.Star, p.x - cos(f.a) * 14 + rand(-6, 6), p.y + rand(-2, 9), -cos(f.a) * rand(10, 60), -sin(f.a) * rand(10, 60) + rand(-10, 20), rand(0.3, 0.7), LAMPS[Math.floor(rand(0, 5))], { s: rand(1.2, 2.4), drag: 2 });
      run.fx.dust(p.x, p.y + 8, 1);
    },
    floor: (g, e) => {
      const k = inOut(e, 0.08, 0.12);
      for (let i = 1; i < past.length; i++) {
        const u = i / past.length, [ax, ay] = past[i - 1], [bx, by] = past[i], nx = -sin(f.a), ny = cos(f.a);
        for (const [o, col] of [[-6, 0xff5a4a], [0, 0xffd04a], [6, 0x6ae88a]] as const) g.beam(ax + nx * o, ay + ny * o + 5, bx + nx * o, by + ny * o + 5, 4 * u, col, 0.7 * u * k);
      }
      g.ellipse(p.x, p.y + 9, 26, 5, 0x000000, 0.3 * k, true);
    },
    over: (g, e) => drawSled(g, p.x - s * 2, p.y - p.lift + 5, s, e.t, inOut(e, 0.06, 0.08), 3),
    end: () => {
      p.lift = 0;
      if (!c.puppet) p.inv = Math.max(p.inv, 0.4);
      const { x, y } = p;
      strike(c, x, y, 52, 0xffd04a, 0.4, 14);
      run.fx.light(x, y, 90, 0xffe0a0, 0.9, 0.2);
      for (let i = 0; i < 4; i++) c.later(i * 0.05, () => firework(c, x + (i - 1.5) * 26, y - 24 - (i % 2) * 14, 14, LAMPS[i]));
      sfx.cue('boom_gift', 0.8, 0.85);
      c.shake(6);
      c.area(x, y, 48, 2.8, 240, { stun: 0.4 });
    },
  });
};

/** the trait: a foe leaves a present behind; walk over it. `rich`: some are gold */
export function boon(c: JobCtl, x: number, y: number, rich: boolean) {
  const gold = rich && Math.random() < 0.3, [paper, ribbon] = gold ? [0xffc83a, 0xffffff] : WRAPS[Math.floor(rand(0, WRAPS.length))], p = c.p;
  const S = { x, y, got: false };
  c.boons++;
  c.add(9, {
    upd: (dt, e) => {
      const d = hypot(p.x - S.x, p.y - S.y);
      if (e.t > 0.35 && d < 46) {
        S.x += ((p.x - S.x) / (d || 1)) * 220 * dt;
        S.y += ((p.y - S.y) / (d || 1)) * 220 * dt;
      }
      if (e.t > 0.35 && d < 13 && !S.got) {
        S.got = true;
        e.t = e.dur;
      }
    },
    over: (g, e) => {
      const up = e.t < 0.35 ? sin((e.t / 0.35) * PI) * 16 : Math.abs(sin(e.t * 3)) * 2, k = e.t > 7.5 && sin(e.t * 26) < 0 ? 0 : 1;
      if (!k) return;
      g.glow(S.x, S.y - up, gold ? 24 : 15, ribbon, 0.4);
      drawGift(g, S.x, S.y - up, gold ? 6 : 5, sin(e.t * 2) * 0.12, paper, ribbon, PLAIN);
    },
    end: () => {
      c.boons--;
      if (!S.got) return;
      sfx.cue('j_xmas_bonus', gold ? 1 : 0.8, gold ? 0.85 : 1);
      c.heal(gold ? 10 : 4);
      if (gold && !c.puppet) {
        c.cds[0] -= 2;
        c.cds[1] -= 2;
        c.run.fx.pop(p.x, p.y - 18, '쿨타임 -2초', '#ffe08a', 0.9);
      }
      const R = gold ? 52 : 36;
      unwrap(c, S.x, S.y, R * 0.7, paper, ribbon);
      for (let i = 0; i < 3; i++) c.later(i * 0.05, () => firework(c, S.x + (i - 1) * 20, S.y - 18 - (i % 2) * 12, 12, LAMPS[(i * 2) % 5]));
      c.area(S.x, S.y, R, gold ? 2.6 : 1.4, 140);
    },
  });
}

// ---------------- the lord of the winter night ----------------
const TIERS: [number, number, number][] = [[0, 34, 24], [20, 27, 22], [38, 20, 20], [54, 12, 17]];
/** the tree as flat steps; `grown` tiers of it stand (fractions rise), lamps blink on the edges */
export function lightTree(g: Gfx, x: number, y: number, s: number, grown: number, t: number, k = 1, white = 0) {
  const base = y + 4 * s;
  g.quad(x, base, 0, -4 * s - 1, -8 * s - 1, 8 * s + 2, 9 * s + 2, 0x1a0c08, k);
  g.quad(x, base, 0, -4 * s, -8 * s, 8 * s, 8 * s, mix(0x8a5230, 0xffffff, white), k);
  TIERS.forEach(([v, w, h], i) => {
    const q = clamp(grown - i, 0, 1);
    if (q <= 0) return;
    const e = ease.outBack(q), W = w * s * e, H = h * s * e, y0 = base - (8 + v) * s, rows = 4;
    // each tier in four steps, wide at the foot
    for (const pass of [0, 1])
      for (let r = 0; r < rows; r++) {
        const rw = W * (1 - r / (rows + 0.6)), ry = y0 - ((r + 1) * H) / rows, rh = H / rows + 0.6;
        if (!pass) g.rect(Math.round(x - rw) - 1, Math.round(ry) - 1, Math.round(rw * 2) + 2, Math.ceil(rh) + 2, 0x06281a, k);
        else {
          g.rect(Math.round(x - rw), Math.round(ry), Math.round(rw * 2), Math.ceil(rh), mix(mix(0x1f8a4a, 0x6af0a0, i / 5 + r / 14), 0xffffff, white), k);
          g.rect(Math.round(x - rw), Math.round(ry), Math.round(rw * 0.8), 1, mix(0xb8ffd0, 0xffffff, white), k * 0.8);
        }
      }
    // a chain of lamps hangs across the foot of the tier
    const n = 7 - i;
    for (let j = 0; j < n; j++) {
      const u = (j / (n - 1)) * 2 - 1, lx = x + u * (W - 2 * s), ly = y0 - 3 * s + (1 - u * u) * 2.4 * s - H * 0.12, on = (j + i + Math.floor(t * 6)) % 3 > 0, c = LAMPS[(j + i * 2) % 5];
      g.rect(Math.round(lx) - 1, Math.round(ly) - 1, 3, 3, on ? mix(c, 0xffffff, 0.4) : mix(c, 0x000000, 0.4), k);
      if (on) g.glow(lx, ly, 8 * s + 3, c, 0.4 * k);
    }
  });
}

/** a giant tree of light grows out of the crowd, tier by tier, and its star comes down */
const evergreen: Cast = (c) => {
  const [x, y] = c.mark, run = c.run, GROW = 0.22, N = 4, TOP = N * GROW, FALL = TOP + 0.62, T = FALL + 0.4, S = 1.12, R0 = 40, by = y + 12;
  let tier = 0, lit = false, down = false;
  c.add(T, {
    upd: (_dt, e) => {
      while (tier < N && e.t >= tier * GROW + 0.06) {
        const r = R0 + tier * 13;
        sfx.cue('j_eve_grow', 0.8 + tier * 0.08, 0.86 + tier * 0.13);
        c.shake(3 + tier);
        c.area(x, y, r, 1.7, tier === 3 ? -60 : -110, { stun: 0.5 });
        c.add(0.36, { floor: (g, q) => front(g, x, y, r * (0.4 + 0.6 * ease.outCubic(q.t / q.dur)), 14, 0x5af0a0, 1 - q.t / q.dur) });
        for (let i = 0; i < 9; i++) run.fx.chunk(x + rand(-30, 30), y - tier * 21, rand(-90, 90), rand(-150, -40), i % 2 ? 0xffffff : 0x4ac87a, 2, 2, rand(0.4, 0.8));
        tier++;
      }
      if (!lit && e.t >= TOP + 0.1) {
        lit = true;
        sfx.cue('j_eve_star');
        run.fx.light(x, by - 86, 70, 0xffd880, 0.6, 0.3);
      }
      if (!down && e.t >= FALL) {
        down = true;
        sfx.cue('boom_gift', 1.2, 0.6);
        c.shake(12);
        if (!c.puppet) run.flash(0.07, 0xffe0a0);
        run.fx.light(x, y, 120, 0xffd070, 0.6, 0.22);
        strike(c, x, y, 100, 0xffc040, 0.46, 12);
        c.area(x, y, 88, 6.6, 280, { stun: 1, crit: true });
        for (let i = 0; i < 9; i++) c.later(i * 0.035, () => firework(c, x + cos(i * 2.4) * (24 + i * 6), y - 20 + sin(i * 2.4) * (14 + i * 4), 17, LAMPS[i % 5]));
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.15, 0.3);
      g.disc(x, y, 88 * clamp(e.t / TOP, 0, 1), 0x0a3a24, 0.4 * k);
      g.ring(x, y, 88, 1, 0xffe08a, 0.6 * k);
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24 + e.t * 0.4;
        g.rect(Math.round(x + cos(a) * 88) - 1, Math.round(y + sin(a) * 88) - 1, 2, 2, LAMPS[i % 5], (Math.floor(e.t * 7 + i) % 3 ? 1 : 0.3) * k);
      }
    },
    over: (g, e) => {
      const out = clamp((e.t - FALL) / 0.22, 0, 1), top = by - 86;
      if (out < 1) {
        if (e.t < FALL) lightTree(g, x, by, S, (e.t - 0.02) / GROW, e.t, 1, clamp((e.t - FALL + 0.12) / 0.12, 0, 0.4));
        else lightTree(g, x, by, S * (1 + out * 0.15), 4, e.t, 1 - out, 0.5);
      }
      if (e.t > TOP + 0.05) {
        // the star: swells on the tip, then drops through the middle of the tree
        const q = clamp((e.t - TOP - 0.05) / 0.3, 0, 1), d = ease.inCubic(clamp((e.t - FALL + 0.17) / 0.17, 0, 1)), sy = top + (y - top) * d, f = 1 - out;
        if (f > 0) {
          rays(g, x, sy, (34 + 10 * sin(e.t * 20)) * q * f, 8, 3, 0xffe08a, 0.8 * f);
          star4(g, x, sy, (19 + 4 * sin(e.t * 14)) * ease.outBack(q) * f + 0.5, 0xfffbe0, { ...PLAIN, outline: 0xffb83a }, d * 3);
          g.glow(x, sy, 38 * f, 0xffb83a, 0.4 * f);
        }
      }
    },
  });
};

/** silent night: everything on the screen stops where it is; when the bell rings, the ice lets go of them all at once */
const hush: Cast = (c) => {
  const p = c.p, run = c.run, { x, y } = p, HOLD = 2.5, T = HOLD + 0.7, W = 460, held = new Map<Enemy, number>();
  let rung = false;
  const flakes = Array.from({ length: 46 }, (_, i) => ({ u: hash2(i, 4), v: hash2(4, i), r: 1 + 3.4 * hash2(i, 9) ** 2, w: hash2(9, i) * 6 }));
  sfx.cue('j_eve_hush');
  sfx.duckMusic(0.85, HOLD);
  c.add(T, {
    upd: (_dt, e) => {
      if (e.t < HOLD - 0.3)
        for (const q of c.foes(x, y, Math.min(240, e.t * W))) {
          if (held.has(q)) continue;
          held.set(q, e.t);
          c.hit(q, 0.5, 0, 0, { stun: HOLD - e.t, quiet: true });
        }
      if (!rung && e.t >= HOLD) {
        rung = true;
        sfx.cue('j_eve_toll');
        c.shake(10);
        if (!c.puppet) run.flash(0.1, 0xc8e0ff);
        run.fx.light(p.x, p.y, 130, 0xffd890, 0.5, 0.3);
        for (const q of held.keys()) {
          if (q.dead) continue;
          const a = Math.atan2(q.y - p.y, q.x - p.x);
          for (let i = 0; i < 5; i++) run.fx.chunk(q.x, q.y, cos(a) * 60 + rand(-110, 110), sin(a) * 60 + rand(-130, 20), i % 2 ? 0xffffff : 0x9ad8ff, 3, 3, rand(0.4, 0.8));
          c.hit(q, 6.4, cos(a) * 200, sin(a) * 200, { crit: true });
        }
      }
    },
    floor: (g, e) => {
      const k = inOut(e, 0.35, 0.5), w = e.t * W;
      dusk(c, g, 0x0a1a3c, 0.5 * k);
      if (w < 280) {
        g.ring(x, y, w, 4, 0xd8f0ff, 1 - w / 280);
        g.ring(x, y, w * 0.86, 1, 0x8ac8ff, 1 - w / 280);
      }
      flake(g, x, y + 2, 58 * ease.outCubic(clamp(e.t / 0.5, 0, 1)), 0.26, 0xa8dcff, 0.6 * k);
      flake(g, x, y + 2, 30 * ease.outCubic(clamp(e.t / 0.4, 0, 1)), 0, 0xffffff, 0.5 * k);
    },
    over: (g, e) => {
      const k = inOut(e, 0.4, 0.4), go = e.t > HOLD ? e.t - HOLD : 0;
      // the snow hangs in the air until the bell
      for (const q of flakes) {
        const fx = q.u * g.w - g.ox, fy = ((q.v * g.h + go * 160) % g.h) - g.oy + sin(q.w) * 2;
        if (q.r < 2) g.rect(Math.round(fx), Math.round(fy), 2, 2, 0xffffff, 0.8 * k);
        else flake(g, fx, fy, q.r + 1, q.w, 0xe8f6ff, 0.85 * k);
      }
      if (e.t < HOLD)
        for (const [q, t0] of held) {
          if (q.dead) continue;
          // a block of ice closes round each of them
          const u = ease.outBack(clamp((e.t - t0) / 0.2, 0, 1)), r = (q.r + 5) * u, ey = q.y - q.z;
          g.quad(q.x, ey, 0, -r, -r, r * 2, r * 2, 0x8ad0ff, 0.34);
          for (const [a, b, w2, h2] of [[-r, -r, r * 2, 1.4], [-r, r - 1.4, r * 2, 1.4], [-r, -r, 1.4, r * 2], [r - 1.4, -r, 1.4, r * 2]]) g.quad(q.x, ey, 0, a, b, w2, h2, 0xe8f8ff, 0.95);
          g.beam(q.x - r * 0.5, ey - r * 0.1, q.x - r * 0.05, ey - r * 0.6, 1.4, 0xffffff, 0.9);
        }
      // the bell comes out of the dark above and strikes once
      const on = clamp((e.t - HOLD + 0.7) / 0.35, 0, 1);
      if (on > 0) {
        const q = clamp(go / 0.7, 0, 1), sway = go ? sin(go * 17) * 0.34 * (1 - q) : -0.36 * ease.outCubic(clamp((e.t - HOLD + 0.35) / 0.3, 0, 1)) * (e.t > HOLD - 0.05 ? 0.2 : 1), f = Math.min(on, 1 - clamp((go - 0.45) / 0.25, 0, 1)), by = p.y - 84;
        g.glow(p.x, by + 14, 46, 0xffd86a, 0.5 * f);
        bell(g, p.x, by, 1.35, sway, f);
        if (go)
          for (let i = 0; i < 3; i++) {
            const r = (go - i * 0.07) * 480;
            if (r > 4 && r < 300) g.arc(p.x, by + 18, r, 4 * (1 - r / 300) + 0.6, 0, TAU, [0xffffff, 0xffe49a, 0x9ad8ff][i], 0.9 * (1 - r / 300));
          }
      }
    },
  });
};

export const YULE: [Cast, Cast][] = [[evergreen, hush]];
export const YULE_BASE: [Cast, Cast] = [sack, ride];

// ---------------- auras ----------------
/** the courier's: lamps on a sagging cord turn round it, and it snows a little wherever it goes */
export function snowing(g: Gfx, x: number, y: number, t: number, n: number, w: number, h: number, wx: number) {
  for (let i = 0; i < n; i++) {
    const q = t / (1.6 + hash2(i, 5)) + hash2(i, 7) * 9, k = q % 1, m = Math.floor(q), sx = (hash2(i, m) - 0.5) * w * 2 + sin(t * 2 + i) * 3 + wx * k * 6, f = sin(k * PI);
    if (i % 3) g.blend(x + sx, y - h + k * h * 1.5, 0xffffff, 0.9 * f);
    else spark4(g, x + sx, y - h + k * h * 1.5, 2.4, 0xe8f6ff, f);
  }
}
