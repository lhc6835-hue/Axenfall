// Skills of the advanced dragoons (the dragon king, the azure lancer) and chronomancers (eternity, clockwork). See
// advSkills.ts for the rules.
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { TAU, angDiff, clamp, ease, hash2, rand } from '../engine/math';
import { INK, firePillar, front, inOut, rays, span, strike, torrent } from './advArt';
import type { Cast } from './advSkills';
import type { Enemy } from './enemies';
import { Fuel } from './fire';
import { PK } from './fx';
import type { JobCtl } from './jobs';

const { cos, sin, PI, hypot } = Math;
type Pt = [number, number];

// ---------------- dragoon → the dragon king ----------------
const SCALE = { rim: 0x3a0a08, dark: 0xb82c10, mid: 0xf2641a, hot: 0xffc04a, core: 0xfff4c4 };

/** its head: a blade of a skull with two horns swept back, all of it cut from flat pieces */
export function dragonHead(g: Gfx, x: number, y: number, a: number, s: number, k = 1) {
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): Pt => [x + ca * u * s - sa * v * s, y + sa * u * s + ca * v * s];
  for (const d of [-1, 1]) {
    g.poly([...P(-1, 4 * d), ...P(-7, 8.4 * d), ...P(-19, 10.4 * d), ...P(-8, 4 * d)], SCALE.rim, k);
    g.poly([...P(-2, 4.6 * d), ...P(-7, 7.4 * d), ...P(-16, 9.4 * d), ...P(-7.6, 5 * d)], d < 0 ? SCALE.core : SCALE.hot, k);
  }
  g.poly([...P(15, 0), ...P(5, 5.6), ...P(-2, 8), ...P(-10, 4.4), ...P(-10, -4.4), ...P(-2, -8), ...P(5, -5.6)], SCALE.rim, k);
  g.poly([...P(13, 0), ...P(4.6, 4.2), ...P(-1.8, 6.4), ...P(-9, 3.4), ...P(-6, 0)], SCALE.dark, k);
  g.poly([...P(13, 0), ...P(4.6, -4.2), ...P(-1.8, -6.4), ...P(-9, -3.4), ...P(-6, 0)], SCALE.mid, k);
  // a ridge of light down the middle
  g.poly([...P(13, 0), ...P(-1, 1.7), ...P(-8, 0), ...P(-1, -1.7)], SCALE.core, k);
}
/** the dragon: a head and the plates that follow exactly where it has been */
export function dragonBody(g: Gfx, tr: Pt[], from: number, len: number, k: number, z = 1, crest = 1) {
  const GAP = 2.2;
  // walk back along the trail; discs this close together read as one smooth body
  const at: { x: number; y: number; a: number }[] = [], n = Math.max(1, Math.floor(len / GAP));
  let need = from, i = tr.length - 1;
  while (i > 0 && at.length < n) {
    const [ax, ay] = tr[i], [bx, by] = tr[i - 1], d = hypot(ax - bx, ay - by);
    let o = need;
    while (o <= d && at.length < n) {
      at.push({ x: ax + ((bx - ax) * o) / d, y: ay + ((by - ay) * o) / d, a: Math.atan2(ay - by, ax - bx) });
      o += GAP;
    }
    need = o - d;
    i--;
  }
  const wide = (j: number) => (0.8 + 7.4 * Math.pow(1 - j / n, 0.65) * (0.78 + 0.22 * Math.min(1, j / 8))) * z;
  // a mane of flame over the shoulders only: along the whole back it would read as legs
  for (let j = Math.min(at.length - 1, Math.floor(n * 0.2)); j >= 0; j -= 3) {
    const q = at[j], w = wide(j), nx = -sin(q.a) * crest, ny = cos(q.a) * crest, bx = -cos(q.a), by = -sin(q.a), h = w * 1.05 + 1.5 * z;
    g.poly([q.x + nx * w * 0.5 - bx * 3 * z, q.y + ny * w * 0.5 - by * 3 * z, q.x + nx * (w + h * 0.7) + bx * h * 1.2, q.y + ny * (w + h * 0.7) + by * h * 1.2, q.x + nx * w * 0.5 + bx * 3.4 * z, q.y + ny * w * 0.5 + by * 3.4 * z], j % 2 ? SCALE.mid : SCALE.hot, k);
  }
  for (let j = at.length - 1; j >= 0; j--) g.disc(at[j].x, at[j].y, wide(j) + 1.4, SCALE.rim, k);
  for (let j = at.length - 1; j >= 0; j--) g.disc(at[j].x, at[j].y, wide(j), SCALE.dark, k);
  // the lit half, then scales as shallow arrowheads
  for (let j = at.length - 1; j >= 0; j--) {
    const w = wide(j);
    if (w > 1.6) g.disc(at[j].x + sin(at[j].a) * crest * -w * 0.24, at[j].y + cos(at[j].a) * crest * w * 0.24, w * 0.66, SCALE.mid, k);
  }
  for (let j = at.length - 1; j >= 1; j--) {
    if (j % 3) continue;
    const q = at[j], w = wide(j), ca = cos(q.a), sa = sin(q.a);
    if (w < 2.4) continue;
    for (const d of [-1, 1]) g.beam(q.x + ca * 2 * z, q.y + sa * 2 * z, q.x - ca * 1.6 * z - sa * d * w * 0.8, q.y - sa * 1.6 * z + ca * d * w * 0.8, 1.2, SCALE.hot, 0.9 * k);
    if (j % 9 === 0) g.glow(q.x, q.y, 20 * z, 0xff6a1e, 0.3 * k);
  }
}
/** a dragon leaves his hands, winds round the crowd and goes down its middle */
const drake: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, [x, y] = c.mark, sx = p.x, sy = p.y, a0 = Math.atan2(y - sy, x - sx), D = hypot(x - sx, y - sy), IN = 0.34, WIND = 1.15, DIVE = 0.24, T = IN + WIND + DIVE, side = Math.abs(angDiff(aim, a0)) > 0.02 && angDiff(aim, a0) < 0 ? -1 : 1, R = 42;
  const b0 = a0 + PI, tr: Pt[] = [[sx - cos(a0) * 4, sy - sin(a0) * 4], [sx, sy]];
  let tk = 0, acc = 0;
  sfx.cue('j_drake_call');
  c.shake(4);
  fx.fireball(sx, sy, 16, Fuel.Fire, 0.7);
  const head = (t: number): Pt => {
    if (t < IN) {
      // out in one long wave, arriving on the circle it is going to wind
      const u = t / IN, m = u * u * (3 - 2 * u), ex = x + cos(b0) * R, ey = y + sin(b0) * R, o = sin(u * PI) * -side * Math.min(26, D * 0.3);
      return [sx + (ex - sx) * m - sin(a0) * o, sy + (ey - sy) * m + cos(a0) * o];
    }
    if (t < IN + WIND) {
      const u = (t - IN) / WIND, b = b0 + side * u * TAU * 1.75, r = R - 14 * u + 4 * sin(u * 14);
      return [x + cos(b) * r, y + sin(b) * r];
    }
    const u = clamp((t - IN - WIND) / DIVE, 0, 1), b = b0 + side * (TAU * 1.75 + u * 1.5), r = (R - 14 + 4 * sin(14)) * (1 - ease.inQuad(u));
    return [x + cos(b) * r, y + sin(b) * r];
  };
  c.add(T + 0.3, {
    upd: (dt, e) => {
      if (e.t < T) {
        // small steps, so a slow frame doesn't cut its corners
        for (let i = 1; i <= 3; i++) tr.push(head(e.t - dt + (dt * i) / 3));
        if (tr.length > 400) tr.splice(0, 60);
      }
      const [hx, hy] = tr[tr.length - 1];
      acc += dt * 90;
      while (acc > 1) {
        acc--;
        const q = tr[Math.max(0, tr.length - 1 - Math.floor(rand(0, 60)))];
        fx.flame(q[0] + rand(-4, 4), q[1] + rand(-4, 4), rand(-26, 26), rand(-54, -10), rand(0.26, 0.5), rand(3, 5.4), Fuel.Fire, { heat: 1, drag: 2 });
      }
      if (Math.random() < dt * 40) fx.spawn(PK.Ember, hx, hy, rand(-60, 60), rand(-70, 10), rand(0.4, 0.8), 0xff7a1a, { c2: 0xffe8a0 });
      tk -= dt;
      if (tk > 0 || e.t > T) return;
      tk = c.tick;
      const m = tk / 0.2, seen = new Set<Enemy>();
      for (let i = tr.length - 1; i > Math.max(0, tr.length - 90); i -= 6)
        for (const q of c.foes(tr[i][0], tr[i][1], 11)) {
          if (seen.has(q)) continue;
          seen.add(q);
          // drawn in toward the middle it is winding
          const d = hypot(x - q.x, y - q.y) || 1;
          c.hit(q, 0.95 * m, ((x - q.x) / d) * 60, ((y - q.y) / d) * 60);
        }
      sfx.cue('j_drake_wind');
      c.shake(1.6);
    },
    floor: (g, e) => {
      const k = inOut(e, 0.3, 0.3);
      g.glow(x, y, 72, 0xff5a14, 0.4 * k);
      for (let i = Math.max(0, tr.length - 110); i < tr.length; i += 7) g.ellipse(tr[i][0], tr[i][1] + 8, 7, 4, 0x000000, 0.22, true);
    },
    over: (g, e) => {
      const gone = Math.max(0, e.t - T), n = Math.min(168, 26 + e.t * 300), f = 1 - gone / 0.3;
      // once the head is in the ground the rest follows it down
      dragonBody(g, tr, 9, n * f, 1, 1.12, -side);
      if (gone) return;
      const [hx, hy] = tr[tr.length - 1], [bx, by] = tr[Math.max(0, tr.length - 5)], a = Math.atan2(hy - by, hx - bx);
      dragonHead(g, hx, hy, a, 1.6);
      g.glow(hx + cos(a) * 10, hy + sin(a) * 10, 26, 0xffa030, 0.6);
    },
  });
  c.later(T, () => {
    c.boom(x, y, 60, 0xff6a1a, 0xffe6a0, 1.5);
    strike(c, x, y, 82, 0xffb040, 0.42, 14);
    fx.shards(x, y, 20, SCALE.mid, SCALE.rim, 1.6);
    if (!c.puppet) c.run.flash(0.16, 0xffc080);
    c.shake(10);
    c.area(x, y, 62, 4.6, 240, { stun: 0.9 });
    sfx.cue('j_drake_burst');
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + 0.4;
      c.later(0.1 + i * 0.05, () => firePillar(c, x + cos(a) * 44, y + sin(a) * 36, 40));
    }
  });
};

/** he plants his feet and breathes a river of fire from one side to the other; the ground it crossed blows up after it */
const hellbreath: Cast = (c) => {
  const p = c.p, fx = c.run.fx, HOLD = 0.42, POUR = 1.75, L = 215, ARC = 1.5, side = rand(0, 1) < 0.5 ? -1 : 1;
  let base = c.facing.a, tk = 0, next = 0, n = 0;
  sfx.cue('j_hell_charge');
  const dir = (t: number) => base + side * ARC * (ease.inOutSine(clamp((t - HOLD) / POUR, 0, 1)) - 0.5);
  c.add(HOLD + POUR + 0.2, {
    upd: (dt, e) => {
      const a = dir(e.t), mx = p.x + cos(a) * 14, my = p.y + sin(a) * 14;
      if (e.t < HOLD) {
        // everything warm is drawn into the breath
        for (let i = 0; i < 2; i++) {
          const b = rand(0, TAU), d = rand(26, 54);
          fx.spawn(PK.Ember, mx + cos(b) * d, my + sin(b) * d, -cos(b) * d * 4.4, -sin(b) * d * 4.4, 0.22, 0xff8a2a, { c2: 0xffe8a0, drag: 0.4 });
        }
        return;
      }
      if (e.t > HOLD + POUR) return;
      if (n === 0) {
        n = 1;
        sfx.cue('j_hell_pour');
        if (!c.puppet) c.run.flash(0.2, 0xffb060);
        c.run.camKick(a, 5);
      }
      for (let i = 0; i < 2; i++) {
        const d = rand(20, L), o = rand(-15, 15);
        fx.flame(p.x + cos(a) * d - sin(a) * o, p.y + sin(a) * d + cos(a) * o, cos(a) * 120 + rand(-30, 30), sin(a) * 120 + rand(-70, 0), rand(0.24, 0.5), rand(4, 7), Fuel.Fire, { heat: 1, drag: 2.4 });
      }
      next -= dt;
      if (next <= 0) {
        // the ground remembers
        next = 0.17;
        const i = n++, d = [62, 116, 168][i % 3] + rand(-12, 12), qx = p.x + cos(a) * d, qy = p.y + sin(a) * d;
        c.scar(qx, qy, 20, 0xff6a1a);
        c.later(0.5, () => {
          firePillar(c, qx, qy, 50);
          fx.fireball(qx, qy, 16, Fuel.Fire, 0.8);
          c.shake(2.6);
          sfx.cue('j_zerk_pillar');
          c.area(qx, qy, 27, 1.7, 90, { stun: 0.2 });
        });
      }
      tk -= dt;
      if (tk <= 0) {
        tk = c.tick / 2;
        const m = tk / 0.1;
        for (const q of c.foes(p.x, p.y, L)) {
          const dx = q.x - p.x, dy = q.y - p.y, u = dx * cos(a) + dy * sin(a), v = Math.abs(-dx * sin(a) + dy * cos(a));
          if (u > 0 && v < 15 + q.r) c.hit(q, 0.85 * m, cos(a) * 55, sin(a) * 55);
        }
        c.shake(2.6);
      }
    },
    floor: (g, e) => {
      const a = dir(e.t), k = inOut(e, HOLD, 0.2);
      g.glow(p.x, p.y + 4, 46, 0xff5a14, 0.5 * k);
      if (e.t > HOLD) for (let i = 1; i <= 4; i++) g.glow(p.x + cos(a) * i * 46, p.y + sin(a) * i * 46 + 4, 50, 0xff5a14, 0.42 * k);
      else front(g, p.x, p.y + 3, 46 * (1 - ease.inQuad(e.t / HOLD)) + 8, 14, 0xff7a2a, e.t / HOLD);
    },
    over: (g, e) => {
      const a = dir(e.t), mx = p.x + cos(a) * 14, my = p.y + sin(a) * 14, q = e.t / HOLD;
      if (q < 1) {
        // a small sun in front of him, white by the end
        const r = 2 + 8 * ease.outCubic(q);
        g.disc(mx, my, r + 1.6 + rand(0, 0.7), 0xff6a1a);
        g.disc(mx, my, r, 0xffc04a);
        g.disc(mx, my, r * 0.66, 0xffffff);
        g.glow(mx, my, r * 4.4, 0xff8a2a, 0.8);
        return;
      }
      const pour = e.t - HOLD, w = 15 * ease.outBack(clamp(pour / 0.12, 0, 1)) * clamp((HOLD + POUR + 0.2 - e.t) / 0.2, 0, 1);
      torrent(g, mx, my, a, L * ease.outCubic(clamp(pour / 0.16, 0, 1)), w, e.t, 1, [0xc4260c, 0xff7a1e, 0xffd056, 0xffffff]);
      dragonHead(g, mx - cos(a) * 3, my - sin(a) * 3, a, 0.92);
    },
    end: () => fx.smoke(p.x, p.y - 4, 5, 0x2a2226, 4, 0.9),
  });
};

// ---------------- dragoon → the azure lancer ----------------
const AZURE = [0x0c2a5c, 0x2a7ae0, 0x7ac8ff, 0xf0fbff];

/** the great lance, its point at (x, y): a long flat blade in two halves, a winged guard, a shaft */
export function lance(g: Gfx, x: number, y: number, a: number, L: number, w: number, k = 1) {
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): Pt => [x + ca * u - sa * v, y + sa * u + ca * v], B = L * 0.52, e = 1.3;
  g.beam(...P(-L, 0), ...P(-B, 0), Math.max(1.6, w * 0.3) + 2.4, INK, k);
  g.beam(...P(-L, 0), ...P(-B, 0), Math.max(1.6, w * 0.3), 0xd8b45a, k);
  g.poly([...P(e * 2, 0), ...P(-B * 0.55, w / 2 + e), ...P(-B - e, w * 0.26 + e), ...P(-B - e, -w * 0.26 - e), ...P(-B * 0.55, -w / 2 - e)], AZURE[0], k);
  g.poly([...P(0, 0), ...P(-B * 0.55, w / 2), ...P(-B, w * 0.24), ...P(-B, 0)], AZURE[1], k);
  g.poly([...P(0, 0), ...P(-B * 0.55, -w / 2), ...P(-B, -w * 0.24), ...P(-B, 0)], AZURE[2], k);
  g.beam(...P(-2, 0), ...P(-B * 0.9, 0), Math.max(0.8, w * 0.14), AZURE[3], k);
  for (const d of [-1, 1]) {
    // the guard: two short wings
    g.poly([...P(-B + 2, d * w * 0.2), ...P(-B + w * 0.7, d * w * 0.95), ...P(-B - w * 0.5, d * w * 0.55), ...P(-B - w * 0.35, d * w * 0.14)], AZURE[0], k);
    g.poly([...P(-B + 1, d * w * 0.26), ...P(-B + w * 0.4, d * w * 0.74), ...P(-B - w * 0.34, d * w * 0.44)], 0xffe08a, k);
  }
  g.glowLine(x, y, ...P(-L, 0), 6 + w * 0.8, AZURE[1], 0.34 * k);
}
/** everything on a line from (x, y) */
function pierced(c: JobCtl, x: number, y: number, a: number, L: number, w: number) {
  return c.foes(x + (cos(a) * L) / 2, y + (sin(a) * L) / 2, L / 2 + w).filter((q) => {
    const dx = q.x - x, dy = q.y - y, u = dx * cos(a) + dy * sin(a);
    return u > -4 && u < L + q.r && Math.abs(-dx * sin(a) + dy * cos(a)) < w + q.r;
  });
}
/** a thrust that has just gone through the air: a sliver of light and the cone of wind round its point */
function lunge(c: JobCtl, a: number, L: number, w: number, o: number, dur: number, big = false) {
  const p = c.p, x = p.x - sin(a) * o, y = p.y - 1 + cos(a) * o;
  c.add(dur, {
    over: (g, e) => {
      const q = e.t / dur, out = q < 0.3 ? ease.outCubic(q / 0.3) : 1 - 0.22 * ease.inQuad((q - 0.3) / 0.7), k = q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45, tx = x + cos(a) * L * out, ty = y + sin(a) * L * out;
      // the hole it leaves in the air
      const h = w * (big ? 1.5 : 0.8) * (1 - q);
      g.poly([x, y, x + cos(a) * L * 0.6 - sin(a) * h, y + sin(a) * L * 0.6 + cos(a) * h, x + cos(a) * L * 1.12, y + sin(a) * L * 1.12, x + cos(a) * L * 0.6 + sin(a) * h, y + sin(a) * L * 0.6 - cos(a) * h], AZURE[2], 0.5 * (1 - q), true);
      lance(g, tx, ty, a, big ? L * 0.95 : 62, w, k);
      if (q < 0.6) {
        const n = big ? 3 : 1;
        for (let i = 0; i < n; i++) {
          // bow waves peel back from the point
          const u = clamp(q / 0.6 - i * 0.12, 0, 1), r = (big ? 26 : 9) * (0.4 + u) * (1 - i * 0.2), bx = tx - cos(a) * (6 + (big ? 26 : 10) * (u + i * 0.5)), by = ty - sin(a) * (6 + (big ? 26 : 10) * (u + i * 0.5));
          for (const d of [-1, 1]) g.poly([bx + cos(a) * r * 0.7, by + sin(a) * r * 0.7, bx - sin(a) * r * d, by + cos(a) * r * d, bx - cos(a) * r * 0.5 - sin(a) * r * 1.15 * d, by - sin(a) * r * 0.5 + cos(a) * r * 1.15 * d, bx + cos(a) * r * 0.25 - sin(a) * r * 0.5 * d, by + sin(a) * r * 0.25 + cos(a) * r * 0.5 * d], i ? AZURE[2] : AZURE[3], 0.85 * (1 - u), true);
        }
        if (q < 0.3) rays(g, tx, ty, big ? 40 : 15, big ? 9 : 5, o + L, AZURE[2], 1 - q / 0.3, 0.16);
      }
    },
  });
}
/** a dozen thrusts quicker than the eye, then one that goes through everything */
const flurry: Cast = (c) => {
  const p = c.p, fx = c.run.fx, N = 12, GAP = 0.078, face = c.facing;
  sfx.cue('j_lance_ready');
  for (let i = 0; i < N; i++)
    c.later(0.06 + i * GAP, () => {
      // high, low, high, low, and never twice in one place
      const s = i % 2 ? 1 : -1, a = face.a + s * (0.06 + 0.32 * hash2(i, 5)), L = 74 + 26 * hash2(7, i), o = s * (3 + 7 * hash2(i, 9));
      lunge(c, a, L, 8.5, o, 0.2);
      for (const q of pierced(c, p.x, p.y, a, L + 6, 9)) c.hit(q, 0.95, cos(a) * 34, sin(a) * 34, { stun: 0.12 });
      fx.sparks(p.x + cos(a) * L, p.y + sin(a) * L, a, 0.4, 3, 170, AZURE[2], 0xffffff, 0.2);
      c.run.camKick(a, 1);
      sfx.cue('j_lance_thrust', 1, 0.94 + i * 0.022);
    });
  const T = 0.06 + N * GAP;
  c.add(T + 0.16, {
    floor: (g, e) => {
      const k = inOut(e, 0.15, 0.1), a = face.a;
      g.glow(p.x + cos(a) * 42, p.y + sin(a) * 42, 74, AZURE[1], 0.4 * k);
    },
    over: (g, e) => {
      // the last one is drawn back behind him first
      const u = clamp((e.t - T + 0.12) / 0.28, 0, 1), a = face.a;
      if (u > 0) {
        lance(g, p.x + cos(a) * (28 - 24 * ease.outCubic(u)), p.y - 1 + sin(a) * (28 - 24 * ease.outCubic(u)), a, 92, 13, u);
        for (let i = 0; i < 5; i++) {
          const b = i * 1.257 + e.t * 9, r = 34 * (1 - u) + 6;
          g.beam(p.x + cos(b) * r, p.y + sin(b) * r, p.x + cos(b + 0.5) * r * 0.6, p.y + sin(b + 0.5) * r * 0.6, 1.4, AZURE[3], u);
        }
      }
    },
  });
  c.later(T + 0.16, () => {
    const a = face.a, L = 158;
    lunge(c, a, L, 19, 0, 0.5, true);
    for (const q of pierced(c, p.x, p.y, a, L, 22)) c.hit(q, 5.4, cos(a) * 300, sin(a) * 300, { stun: 0.8 });
    fx.light(p.x + cos(a) * 80, p.y + sin(a) * 80, 150, AZURE[1], 1, 0.3);
    fx.sparks(p.x + cos(a) * L, p.y + sin(a) * L, a, 0.5, 22, 380, AZURE[2], 0xffffff, 0.4);
    for (let i = 1; i < 6; i++) fx.dust(p.x + cos(a) * i * 26, p.y + sin(a) * i * 26 + 4, 4, a + PI, 0.8);
    c.run.camKick(a, 8);
    c.shake(8);
    if (!c.puppet) c.run.flash(0.14, AZURE[3]);
    sfx.cue('j_lance_final');
  });
};

/** up, and down on them; up, and down on them; up out of sight, and down with the whole sky behind him */
const skydive: Cast = (c) => {
  const p = c.p, fx = c.run.fx, HOP = [0.42, 0.4, 0.62], RISE = [54, 58, 132], RAD = [42, 44, 74], MUL = [2.5, 2.5, 5.6];
  const jump = (i: number) => {
    const sx = p.x, sy = p.y, [tx, ty] = (i ? c.thick(p.x, p.y, 185, RAD[i], HOP[i])?.at : c.mark) ?? [p.x, p.y], T = HOP[i], R = RAD[i], last = i === 2, H = RISE[i];
    let hx = sx, hy = sy;
    fx.dust(sx, sy + 4, 10);
    front1(sx, sy, 34);
    sfx.cue('j_lance_leap', 1, last ? 0.86 : 1 + i * 0.05);
    c.add(T, {
      upd: (_dt, e) => {
        const k = e.t / T, m = ease.inOutSine(clamp(k / 0.72, 0, 1));
        hx = sx + (tx - sx) * m;
        hy = sy + (ty - sy) * m;
        if (!c.puppet) {
          p.x = hx;
          p.y = hy;
          p.vx = p.vy = 0;
          p.inv = Math.max(p.inv, 0.35);
        }
        p.lift = k < 0.72 ? ease.outCubic(k / 0.72) * H : H * (1 - ease.inQuad((k - 0.72) / 0.28));
        if (Math.random() < 0.8) fx.spawn(PK.Mote, p.x + rand(-5, 5), p.y - p.lift + rand(-4, 6), rand(-10, 10), k < 0.72 ? rand(30, 90) : rand(-140, -60), 0.35, AZURE[2], { c2: 0xffffff });
      },
      floor: (g, e) => {
        const k = e.t / T;
        front(g, tx, ty, R * (1.35 - 0.35 * k), 10, AZURE[1], 0.35 + 0.55 * k);
        g.ellipse(tx, ty, (last ? 24 : 13) * k, (last ? 15 : 8) * k, 0x000000, 0.4 * k, true);
      },
      over: (g, e) => {
        const k = e.t / T, x = p.x, y = p.y - p.lift, s = last ? 1.7 : 1;
        if (k < 0.72) {
          // the updraught that carries him
          for (let j = 0; j < 3; j++) {
            const ox = (j - 1) * 7;
            g.poly([x + ox - 1.6, y + 9, x + ox + 1.6, y + 9, x + ox, y + 9 + 34 * (1 - k)], AZURE[2], 0.7 * (1 - k), true);
          }
          lance(g, x + 8, y + 26 * s, PI / 2, 50 * s, 9 * s, clamp(k * 5, 0, 1));
        } else {
          // the fall: a comet with the lance for its head
          const q = (k - 0.72) / 0.28, top = y - H * (0.6 + 0.6 * q), w = 9 * s;
          g.poly([x - w, y + 6, x, top, x + w, y + 6], AZURE[1], 0.6, true);
          g.poly([x - w * 0.5, y + 8, x, top + H * 0.2, x + w * 0.5, y + 8], AZURE[3], 0.85, true);
          lance(g, x, y + 34 * s, PI / 2, 66 * s, 12 * s);
          for (const d of [-1, 1]) g.poly([x, y + 38 * s, x + d * w * 2.1, y + 2, x + d * w * 1.7, y - 16 * s, x + d * w * 0.8, y + 4], AZURE[2], 0.8, true);
          g.glow(x, y + 14, 40 * s, AZURE[1], 0.7);
        }
      },
      end: () => {
        p.lift = 0;
        const x = c.puppet ? tx : p.x, y = c.puppet ? ty : p.y;
        strike(c, x, y, R * 1.35, AZURE[2], last ? 0.5 : 0.36, last ? 16 : 11);
        fx.light(x, y, R * 2.2, AZURE[1], 0.9, 0.3);
        fx.dust(x, y + 4, last ? 20 : 10);
        fx.shards(x, y, last ? 20 : 9, 0x5a6a8a, 0x1a2438, last ? 1.7 : 1.2);
        fx.sparks(x, y, -PI / 2, 1.4, last ? 24 : 10, 300, AZURE[2], 0xffffff, 0.4);
        c.area(x, y, R, MUL[i], last ? 260 : 80, { stun: last ? 1 : 0.6 });
        c.shake(last ? 11 : 5);
        sfx.cue(last ? 'j_lance_crash' : 'j_lance_land', 1, 1 + i * 0.05);
        if (!last) {
          standing(x, y, 0.5, 11, 58);
          c.later(0.09, () => jump(i + 1));
          return;
        }
        if (!c.puppet) {
          p.inv = Math.max(p.inv, 0.6);
          c.run.flash(0.2, AZURE[3]);
        }
        standing(x, y, 1.1, 20, 104);
        c.scar(x, y, 46, AZURE[1]);
        // seven more come down in a ring after him, one after another
        for (let j = 0; j < 7; j++) {
          const a = -PI / 2 + (j / 7) * TAU, lx = x + cos(a) * 58, ly = y + sin(a) * 46;
          c.later(0.12 + j * 0.055, () => {
            standing(lx, ly, 0.9, 11, 60);
            strike(c, lx, ly, 26, AZURE[2], 0.26, 0);
            fx.sparks(lx, ly, -PI / 2, 1, 5, 190, AZURE[2], 0xffffff, 0.25);
            c.area(lx, ly, 20, 1.3, 40, { stun: 0.2 });
            c.shake(1.6);
            sfx.cue('j_lance_thrust', 0.8, 0.8 + j * 0.05);
          });
        }
      },
    });
  };
  const front1 = (x: number, y: number, r: number) => c.add(0.28, { floor: (g, e) => front(g, x, y, r * (0.3 + 0.7 * ease.outCubic(e.t / 0.28)), 10, AZURE[2], 1 - e.t / 0.28) });
  /** a lance left standing in the ground, quivering */
  const standing = (x: number, y: number, dur: number, w: number, L: number) =>
    c.add(dur, {
      over: (g, e) => {
        const fall = clamp(e.t / 0.07, 0, 1), k = clamp((e.dur - e.t) * 5, 0, 1), sw = sin(e.t * 70) * 0.09 * Math.exp(-e.t * 9);
        g.ellipse(x, y + 1, w * 0.8, w * 0.36, 0x000000, 0.4 * k, true);
        lance(g, x, y + 3 - (1 - fall) * 70, PI / 2 + sw, L, w, k);
      },
      end: () => {
        for (let q = 0; q < 6; q++) fx.spawn(PK.Mote, x + rand(-3, 3), y - (q * L) / 6, rand(-14, 14), rand(-30, -8), 0.5, AZURE[2], { c2: 0xffffff });
      },
    });
  jump(0);
};
/** the azure lancer's trait: a second point follows the sword through the same wound */
export function fang(c: JobCtl, e: Enemy) {
  const a = Math.atan2(e.y - c.p.y, e.x - c.p.x), x = e.x - cos(a) * 26, y = e.y - sin(a) * 26;
  c.add(0.24, {
    over: (g, q) => {
      const u = q.t / 0.24, o = 62 * ease.outCubic(Math.min(1, u * 2.4)), k = u < 0.5 ? 1 : 2 - u * 2;
      g.poly([x, y, x + cos(a) * 40 - sin(a) * 5 * k, y + sin(a) * 40 + cos(a) * 5 * k, x + cos(a) * 74, y + sin(a) * 74, x + cos(a) * 40 + sin(a) * 5 * k, y + sin(a) * 40 - cos(a) * 5 * k], AZURE[2], 0.55 * k, true);
      lance(g, x + cos(a) * o, y + sin(a) * o, a, 40, 6.5, k);
    },
  });
  sfx.cue('j_lance_thrust', 0.8, 1.15);
  for (const q of pierced(c, x, y, a, 64, 8)) c.hit(q, 1.3, cos(a) * 60, sin(a) * 60);
}

export const DRAGOON: [[Cast, Cast], [Cast, Cast]] = [[drake, hellbreath], [flurry, skydive]];

// ---------------- chronomancer → lord of eternity ----------------
const HOUR = [0x0c2c38, 0x1a7a82, 0x4aeedd, 0xe4fffa];
const SAND = [0x6a4a18, 0xd8a03a, 0xffe08a, 0xfffbe6];

/** the face of the great clock: a dark dial, a double rim and twelve hours, `lit` of them burning */
export function dial(g: Gfx, x: number, y: number, R: number, k: number, lit: number, spin: number) {
  if (R < 4 || k <= 0.01) return;
  const [x0, x1, y0, y1] = span(g, x, y, R + 1, R + 1);
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = hypot(dx, dy), q = R - d;
      if (q < 0) continue;
      // only the minute track needs an angle
      const seg = q >= 4.6 && q < 7.6 ? ((((Math.atan2(dy, dx) + TAU + spin) % TAU) / TAU) * 60) % 1 : 1;
      // rim, a track of sixty minutes, then the glass
      const c = q < 1.6 ? HOUR[3] : q < 3.4 ? HOUR[2] : q < 4.6 ? HOUR[0] : q < 7.6 && seg < 0.38 ? HOUR[2] : q < 8.6 && q >= 7.6 ? HOUR[1] : Math.abs(d - R * 0.46) < 0.8 ? HOUR[1] : 0;
      if (c) {
        g.blend(ix, iy, c, 0.95 * k);
        g.lit(ix, iy, HOUR[2], 0.16 * k);
      } else g.blend(ix, iy, HOUR[0], 0.5 * k);
    }
  for (let i = 0; i < 12; i++) {
    const a = -PI / 2 + (i / 12) * TAU, on = i < lit, big = i % 3 === 0, r = R - 15, s = big ? 4.4 : 2.8;
    const px = x + cos(a) * r, py = y + sin(a) * r;
    // an hour is a block; the quarters are double ones
    g.quad(px, py, a, -s * (big ? 1.5 : 1) - 1, -s / 1.4 - 1, s * (big ? 3 : 2) + 2, s * 1.42 + 2, INK, 0.8 * k);
    g.quad(px, py, a, -s * (big ? 1.5 : 1), -s / 1.4, s * (big ? 3 : 2), s * 1.42, on ? SAND[3] : HOUR[1], k);
    if (on) g.glow(px, py, 15, SAND[2], 0.6 * k);
  }
}
/** a hand of the clock, shaped like a blade */
function hand(g: Gfx, x: number, y: number, a: number, L: number, w: number, c: number, k: number) {
  const ca = cos(a), sa = sin(a), P = (u: number, v: number): Pt => [x + ca * u - sa * v, y + sa * u + ca * v];
  g.poly([...P(L + 2.4, 0), ...P(L * 0.72, w + 1.3), ...P(-L * 0.16, w * 0.4 + 1.3), ...P(-L * 0.16, -w * 0.4 - 1.3), ...P(L * 0.72, -w - 1.3)], INK, k);
  g.poly([...P(L, 0), ...P(L * 0.72, w), ...P(-L * 0.14, w * 0.36), ...P(-L * 0.14, 0)], c, k);
  g.poly([...P(L, 0), ...P(L * 0.72, -w), ...P(-L * 0.14, -w * 0.36), ...P(-L * 0.14, 0)], 0xffffff, k);
}
/** a clock opens under the crowd; its hand is a blade, and at midnight every hour is owed at once */
const midnight: Cast = (c) => {
  const [x, y] = c.mark, fx = c.run.fx, R = 76, OPEN = 0.26, SWEEP = 1.6, T = OPEN + SWEEP, END = 0.34;
  let was = -PI / 2, hours = 0;
  const at = (t: number) => -PI / 2 + TAU * clamp((t - OPEN) / SWEEP, 0, 1);
  sfx.cue('j_clock_open');
  c.add(T + END, {
    upd: (_dt, e) => {
      if (e.t < OPEN || e.t > T + 0.05) return;
      const now = at(e.t);
      // whatever the hand has crossed since the last frame is cut
      if (now > was) {
        for (const q of c.foes(x, y, R)) {
          let d = (Math.atan2(q.y - y, q.x - x) - was) % TAU;
          if (d < 0) d += TAU;
          if (d <= now - was) c.hit(q, 1.55, -sin(now) * 40, cos(now) * 40, { stun: 0.5 });
        }
        was = now;
      }
      const h = Math.floor(((now + PI / 2) / TAU) * 12 + 0.001);
      if (h > hours) {
        hours = h;
        const a = -PI / 2 + (h / 12) * TAU;
        fx.sparks(x + cos(a) * (R - 12), y + sin(a) * (R - 12), a + PI / 2, 0.6, 4, 150, SAND[2], 0xffffff, 0.25);
        c.area(x, y, R, 0.34, -30, { stun: 0.2 });
        c.shake(1.4);
        sfx.cue('j_clock_slice', 1, 0.92 + h * 0.02);
      }
    },
    floor: (g, e) => {
      const k = clamp(Math.min(e.t / 0.12, (e.dur - e.t) / 0.2), 0, 1), r = R * ease.outBack(clamp(e.t / OPEN, 0, 1));
      dial(g, x, y, r, k, hours, -e.t * 0.5);
      g.glow(x, y, R * 1.2, HOUR[1], 0.35 * k);
    },
    over: (g, e) => {
      if (e.t < OPEN * 0.6) return;
      const k = clamp((e.dur - e.t) / 0.2, 0, 1), a = at(e.t), go = clamp((e.t - OPEN * 0.6) / 0.14, 0, 1);
      if (e.t < T) {
        // light it drags round with it
        const n = 12;
        for (let i = 0; i < n; i++) {
          const b0 = Math.max(-PI / 2, a - (i / n) * 0.95), b1 = Math.max(-PI / 2, a - ((i + 1) / n) * 0.95);
          if (b0 > b1) g.poly([x, y, x + cos(b0) * (R - 8), y + sin(b0) * (R - 8), x + cos(b1) * (R - 8), y + sin(b1) * (R - 8)], i < 2 ? HOUR[3] : HOUR[2], 0.62 * (1 - i / n) ** 1.6, true);
        }
      }
      hand(g, x, y, -PI / 2 + (TAU / 12) * (11 + clamp((e.t - OPEN) / SWEEP, 0, 1)), 38 * go, 4.6, SAND[1], k);
      hand(g, x, y, a, (R - 9) * go, 5.4, HOUR[2], k);
      g.disc(x, y, 5.4, INK, k);
      g.disc(x, y, 4, SAND[2], k);
      g.disc(x, y, 1.8, 0xffffff, k);
      g.glowLine(x, y, x + cos(a) * R, y + sin(a) * R, 11, HOUR[2], 0.5 * k);
    },
  });
  c.later(T, () => {
    sfx.cue('j_clock_midnight');
    strike(c, x, y, R * 1.25, SAND[2], 0.5, 12);
    fx.light(x, y, 170, SAND[2], 1, 0.4);
    if (!c.puppet) c.run.flash(0.2, SAND[3]);
    fx.shards(x, y, 26, HOUR[3], HOUR[1], 1.8);
    c.shake(9);
    c.area(x, y, R, 4.2, 200, { stun: 1 });
    // the light of all twelve hours stands up in one stroke
    c.add(0.45, {
      over: (g, e) => {
        const q = e.t / 0.45, w = 13 * (1 - q) ** 1.5;
        g.poly([x, y - 210, x + w, y - 10, x, y + 8, x - w, y - 10], SAND[2], 0.8 * (1 - q), true);
        g.poly([x, y - 180, x + w * 0.45, y - 10, x, y + 4, x - w * 0.45, y - 10], 0xffffff, 1 - q, true);
      },
    });
  });
};

/** the great hourglass; `run` 0…1 is how much has run out of the top, `rot` how far it has been turned over */
export function hourglass(g: Gfx, x: number, y: number, H: number, run: number, rot: number, k: number, t: number) {
  const h = H / 2, W = H * 0.3, ca = cos(rot), sa = sin(rot), P = (u: number, v: number): Pt => [x + ca * u - sa * v, y + sa * u + ca * v];
  const wide = (v: number) => 1.6 + (W - 3) * Math.pow(Math.abs(v) / (h - 6), 0.62);
  // glass and sand, row by row, in the glass's own frame
  const N = Math.round(H);
  for (let i = 5; i < N - 5; i++) {
    const v = i - h, w = wide(v), up = v < 0, full = up ? -v < (h - 6) * (1 - run) * 0.94 : v > (h - 6) * (1 - run * 0.9);
    g.poly([...P(-w - 1.6, v), ...P(w + 1.6, v), ...P(w + 1.6, v + 1.2), ...P(-w - 1.6, v + 1.2)], HOUR[3], k);
    g.poly([...P(-w, v), ...P(w, v), ...P(w, v + 1.2), ...P(-w, v + 1.2)], full ? SAND[1] : HOUR[0], k);
    if (full) {
      const n = (i * 7 + Math.floor(t * 20)) % 5;
      g.quad(x, y, rot, -w + ((i * 13) % Math.max(1, Math.floor(w * 2))), v, 1.6 + n * 0.4, 1.2, SAND[2], k);
    } else g.quad(x, y, rot, -w + 1.5, v, 1.6, 1.2, HOUR[2], 0.7 * k);
  }
  if (run > 0.01 && run < 0.99) g.beam(...P(0, -2), ...P(0, h - 8), 1.8, SAND[3], k);
  for (const d of [-1, 1]) {
    // two flat lids and the posts between them
    g.quad(x, y, rot, -W - 5, d * h - (d > 0 ? 6 : 0) - 1.2, W * 2 + 10, 8.4, INK, k);
    g.quad(x, y, rot, -W - 4, d * h - (d > 0 ? 6 : 0), W * 2 + 8, 6, SAND[1], k);
    g.quad(x, y, rot, -W - 4, d * h - (d > 0 ? 6 : 0), W * 2 + 8, 2, SAND[2], k);
    g.quad(x, y, rot, d * (W + 1) - 1.5, -h + 6, 3, H - 12, SAND[0], k);
    g.quad(x, y, rot, d * (W + 1) - 1.5, -h + 6, 1.2, H - 12, SAND[2], k);
  }
  g.glow(x, y, H * 0.75, SAND[2], 0.26 * k);
}
/** the world stops while the sand runs; what is done to them in that time is done to them twice */
const eternity: Cast = (c) => {
  const p = c.p, run = c.run, fx = run.fx, x = p.x, y = p.y, D = 3.4, TURN = 0.42, gx = x, gy = y - 56;
  sfx.cue('j_glass_stop');
  if (!c.puppet) {
    run.flash(0.4, SAND[3]);
    run.timeStop = Math.max(run.timeStop, D);
    c.tally = new Map();
  }
  const owed = c.tally, held = c.foes(x, y, 250), seed = rand(0, 99);
  for (const e of held) c.hit(e, 0.5, 0, 0, { stun: run.coop ? D : 0.6 });
  c.add(D, {
    upd: (dt, e) => {
      if (Math.floor(e.t * 2) !== Math.floor((e.t - dt) * 2)) sfx.cue('j_time_tick', 1, 0.9 + (e.t / D) * 0.5);
      // grains hang in the air and drift up to the glass
      if (Math.random() < dt * 40) {
        const a = rand(0, TAU), r = rand(20, 120), sx = x + cos(a) * r, sy = y + sin(a) * r * 0.8;
        fx.spawn(PK.Mote, sx, sy, (gx - sx) * 0.7, (gy - sy) * 0.7, rand(0.7, 1.1), SAND[2], { c2: 0xffffff, drag: 0.2 });
      }
    },
    floor: (g, e) => {
      const k = Math.min(1, e.t * 5, (D - e.t) * 5), w = e.t * 520;
      dial(g, x, y, 60 * ease.outCubic(k), 0.7 * k, Math.floor((e.t / D) * 12), 0);
      if (w < 320) front(g, x, y, w, 40, SAND[2], 1 - w / 320);
    },
    over: (g, e) => {
      if (!c.puppet) run.g.mono = Math.max(run.g.mono, Math.min(0.72, (D - e.t) * 3));
      const k = Math.min(1, e.t * 6);
      for (const v of held) {
        if (v.dead) continue;
        // how much each of them will owe
        const vy = v.y - v.z - v.r - 7, n = Math.min(1, (owed?.get(v) ?? 0) / (c.power * 12));
        g.rect(v.x - 5, vy - 1, 10, 3, INK, 0.8 * k);
        g.rect(v.x - 4, vy, 8, 1, HOUR[1], k);
        if (n > 0) g.rect(v.x - 4, vy, Math.max(1, 8 * n), 1, SAND[2], k);
      }
      const turn = clamp((e.t - D + TURN) / TURN, 0, 1), drop = 1 - ease.outBack(clamp(e.t / 0.3, 0, 1));
      hourglass(g, gx, gy - drop * 60, 62, clamp((e.t - 0.2) / (D - TURN - 0.2), 0, 1), PI * ease.inOutSine(turn), k * 0.96, e.t);
    },
    end: () => {
      if (c.tally === owed) c.tally = null;
      sfx.cue('j_glass_turn');
      strike(c, x, y, 190, SAND[2], 0.55, 0);
      fx.light(gx, gy, 200, SAND[2], 1, 0.4);
      fx.shards(gx, gy, 24, HOUR[3], SAND[1], 1.6);
      if (!c.puppet) run.flash(0.35, SAND[3]);
      c.shake(8);
      let i = 0;
      for (const v of held) {
        if (v.dead) continue;
        const m = 2.4 + Math.min(14, (0.4 * (owed?.get(v) ?? 0)) / c.power);
        c.later(0.03 + (i++ % 12) * 0.025, () => {
          const vx = v.x, vy = v.y - v.z;
          // a stroke of sand falls on each account
          c.add(0.3, {
            over: (g, e) => {
              const q = e.t / 0.3, w = 5.5 * (1 - q);
              g.poly([vx, vy - 90, vx + w, vy - 6, vx, vy + 6, vx - w, vy - 6], SAND[2], 1 - q, true);
              g.poly([vx, vy - 70, vx + w * 0.4, vy - 6, vx, vy + 3, vx - w * 0.4, vy - 6], 0xffffff, 1 - q, true);
              rays(g, vx, vy, 24 * (0.5 + q), 6, seed, SAND[2], 1 - q, 0.16);
            },
          });
          c.hit(v, m, 0, -30, { crit: true, stun: 0.4 });
        });
      }
    },
  });
};
/** the lord of eternity's trait: the moment of death is taken back */
export function undone(c: JobCtl, x0: number, y0: number) {
  const p = c.p, fx = c.run.fx;
  sfx.cue('j_time_save');
  c.run.flash(0.5, SAND[3]);
  c.run.timeStop = Math.max(c.run.timeStop, 1.2);
  fx.pop(p.x, p.y - 22, '되돌린 죽음', '#ffe08a', 1.3, true);
  strike(c, p.x, p.y, 70, SAND[2], 0.5, 12);
  c.add(1, {
    floor: (g, e) => dial(g, p.x, p.y + 2, 40 * ease.outBack(clamp(e.t * 4, 0, 1)), clamp((1 - e.t) * 3, 0, 1), 12 - Math.floor(e.t * 12), e.t * 6),
    over: (g, e) => {
      const q = clamp(e.t * 2.4, 0, 1);
      if (q < 1) g.poly([x0, y0 - 4 * (1 - q), p.x, p.y, x0, y0 + 4 * (1 - q)], SAND[2], 0.8 * (1 - q), true);
      hand(g, p.x, p.y + 2, -PI / 2 - e.t * 13, 30, 3, HOUR[2], clamp((1 - e.t) * 3, 0, 1));
    },
  });
  for (const q of c.foes(p.x, p.y, 80)) c.hit(q, 1.5, 0, 0, { stun: 1.2 });
}

// ---------------- chronomancer → the clockwright ----------------
const BRASS = [0x3a2210, 0x8a5420, 0xd8963a, 0xffdc8a];
const STEEL = [0x1c2230, 0x465068, 0x8a98b4, 0xdce6f6];

/** a cog, flat and heavy: square teeth, a bevelled rim, spokes and a hub */
export function cog(g: Gfx, x: number, y: number, r: number, teeth: number, rot: number, c: number[], k = 1, spokes = 5) {
  if (r < 3 || k <= 0.01) return;
  const [x0, x1, y0, y1] = span(g, x, y, r + 2, r + 2), tooth = r * 0.17 + 1, root = r - tooth;
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - x, dy = iy + 0.5 - y, d = hypot(dx, dy);
      if (d > r + 1.4) continue;
      const a = (((Math.atan2(dy, dx) - rot) / TAU) % 1 + 1) % 1, f = Math.abs(((a * teeth) % 1) - 0.5) * 2;
      // how far inside the outline: teeth stand on the outer half of every pitch
      const side = ((0.56 - f) * PI * d) / teeth, out = d > root ? Math.min(r - d, side) : Math.max(root - d, Math.min(r - d, side));
      if (out < -1.3) continue;
      let v: number;
      if (out < 0) v = INK;
      else {
        const s = Math.abs(((a * spokes) % 1) - 0.5) * 2, bar = ((1 - s) * PI * d) / spokes, inner = root * 0.72, hub = r * 0.3;
        // light comes from the upper left, as on every block here
        const lit = -dx - dy;
        if (d > inner) v = d > root - 1 && d < root ? c[1] : d < inner + 1.2 ? c[0] : out < 1.6 ? (lit > 0 ? c[3] : c[1]) : c[2];
        else if (d < hub) v = d < hub * 0.45 ? INK : d < hub * 0.62 ? c[1] : d > hub - 1.2 ? (lit > 0 ? c[3] : c[1]) : c[2];
        else if (bar > (PI * d) / spokes - r * 0.11) v = c[2];
        else if (d > inner - 1.2) v = c[0];
        else {
          // through the gaps you see the dark behind it
          g.blend(ix, iy, INK, 0.62 * k);
          continue;
        }
      }
      g.blend(ix, iy, v, k);
    }
}
/** three cogs locked together roll over everything in front of him */
const gears: Cast = (c, aim) => {
  const p = c.p, fx = c.run.fx, R = 31, r2 = 18, DUR = 1.8, seek = c.seeker(130, 42), s = { x: p.x + cos(aim) * 26, y: p.y + sin(aim) * 26, a: aim }, D = R + r2 - 5;
  let tk = 0, rot = 0, snd = 0;
  sfx.cue('j_gear_start');
  c.shake(3);
  const small = (d: number): Pt => [s.x + cos(s.a + d * 1.35) * D, s.y + sin(s.a + d * 1.35) * D];
  c.add(DUR, {
    upd: (dt, e) => {
      const q = seek(dt, s.x, s.y);
      if (q && hypot(q[0] - s.x, q[1] - s.y) > 14) s.a += clamp(angDiff(s.a, Math.atan2(q[1] - s.y, q[0] - s.x)), -1.3 * dt, 1.3 * dt);
      const v = 92 * ease.outCubic(clamp(e.t / 0.3, 0, 1));
      s.x += cos(s.a) * v * dt;
      s.y += sin(s.a) * v * dt;
      rot += dt * 6.4 * clamp(e.t / 0.3, 0, 1);
      // sparks where the teeth meet
      for (const d of [-1, 1]) if (Math.random() < dt * 24) fx.sparks(s.x + cos(s.a + d * 1.35) * R, s.y + sin(s.a + d * 1.35) * R, s.a + PI + d * 0.4, 0.6, 3, 220, BRASS[3], 0xffffff, 0.25);
      if (Math.random() < dt * 20) fx.dust(s.x - cos(s.a) * 20 + rand(-20, 20), s.y - sin(s.a) * 20 + rand(-20, 20), 1, s.a + PI, 0.7);
      tk -= dt;
      if (tk > 0) return;
      tk = c.tick;
      const m = tk / 0.2, seen = new Set<Enemy>();
      let hit = false;
      for (const [gx, gy, r] of [[s.x, s.y, R + 2], [...small(-1), r2 + 2], [...small(1), r2 + 2]] as const)
        for (const f of c.foes(gx, gy, r)) {
          if (seen.has(f)) continue;
          seen.add(f);
          hit = true;
          // caught on the teeth and carried along
          c.hit(f, 0.95 * m, cos(s.a) * 105 + (s.x - f.x) * 1.4, sin(s.a) * 105 + (s.y - f.y) * 1.4, { stun: 0.25 });
        }
      if (hit) c.shake(2);
      if ((snd ^= 1) || hit) sfx.cue('j_gear_grind');
    },
    floor: (g, e) => {
      const k = inOut(e, 0.15, 0.1);
      g.ellipse(s.x + 3, s.y + 6, R, R, 0x000000, 0.34 * k, true);
      for (const d of [-1, 1]) g.ellipse(small(d)[0] + 3, small(d)[1] + 6, r2, r2, 0x000000, 0.3 * k, true);
      g.glow(s.x, s.y, 74, BRASS[2], 0.3 * k);
    },
    over: (g, e) => {
      const k = clamp(e.t / 0.1, 0, 1), z = ease.outBack(clamp(e.t / 0.22, 0, 1)), n = 16, m = 9;
      for (const d of [-1, 1]) {
        const [gx, gy] = small(d);
        cog(g, gx, gy, r2 * z, m, -rot * (n / m) + (s.a + d * 1.35) * (1 + n / m) + PI + PI / m, STEEL, k, 4);
      }
      cog(g, s.x, s.y, R * z, n, rot, BRASS, k, 6);
    },
    end: () => {
      strike(c, s.x, s.y, 78, BRASS[3], 0.42, 10);
      fx.light(s.x, s.y, 130, BRASS[2], 0.9, 0.3);
      fx.sparks(s.x, s.y, 0, PI, 22, 300, BRASS[3], 0xffffff, 0.4);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + rot;
        fx.chunk(s.x + cos(a) * 20, s.y + sin(a) * 20, cos(a) * rand(90, 190), sin(a) * rand(90, 190), i % 3 ? BRASS[2] : STEEL[2], 5, 4, 0.9);
      }
      c.shake(8);
      c.area(s.x, s.y, 58, 3.4, 240, { stun: 0.6 });
      sfx.cue('j_gear_burst');
    },
  });
};

/** the clock tower, its foot at (x, y): a stack of courses, a dial, a bell in the arch, a stepped roof */
function tower(g: Gfx, x: number, y: number, t: number, hours: number, ring: number, k: number) {
  const W = 19, box = (u: number, v: number, w: number, h: number, c: number[], e = 1) => {
    g.rect(x + u - e, y + v - e, w + e * 2, h + e * 2, INK, k);
    g.rect(x + u, y + v, w, h, c[2], k);
    g.rect(x + u, y + v, w, 2, c[3], k);
    g.rect(x + u, y + v, 2, h, c[3], k);
    g.rect(x + u + w - 2, y + v, 2, h, c[1], k);
    g.rect(x + u, y + v + h - 2, w, 2, c[1], k);
  }, WALL = [0x241c30, 0x3a3048, 0x5c5070, 0x8a7ea0];
  // plinth, shaft, belfry
  box(-W - 5, -9, W * 2 + 10, 10, WALL);
  box(-W, -44, W * 2, 35, WALL);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.rect(x - W + 3 + j * 9, y - 41 + i * 10, 7, 6, WALL[1], k);
  g.rect(x - 6, y - 25, 12, 16, INK, k);
  // the pendulum shows through the door
  const sw = sin(t * 5.2) * 0.5;
  g.beam(x, y - 26, x + sin(sw) * 12, y - 26 + cos(sw) * 12, 1.2, BRASS[3], k);
  g.disc(x + sin(sw) * 12, y - 26 + cos(sw) * 12, 2.6, BRASS[2], k);
  box(-W - 3, -88, W * 2 + 6, 44, BRASS);
  box(-W + 1, -110, W * 2 - 2, 22, WALL);
  g.rect(x - 11, y - 108, 22, 19, INK, k);
  const b = ring * sin(t * 26) * 0.5, bx = x + sin(b) * 5, by = y - 106;
  g.poly([bx - 3, by + 1, bx + 3, by + 1, bx + sin(b) * 6 + 7, by + 13, bx + sin(b) * 6 - 7, by + 13], BRASS[2], k);
  g.poly([bx - 3, by + 1, bx, by + 1, bx + sin(b) * 6 - 2, by + 13, bx + sin(b) * 6 - 7, by + 13], BRASS[3], k);
  g.rect(bx + sin(b) * 6 - 8, by + 12, 16, 2, BRASS[1], k);
  for (let i = 0; i < 4; i++) box(-W - 1 + i * 5, -115 - i * 5, (W + 1 - i * 5) * 2, 5, [INK, 0x6a2430, 0xa83a44, 0xf07a70], 0.8);
  g.rect(x - 1, y - 142, 2, 11, BRASS[3], k);
  // the dial faces everyone
  const cy = y - 66;
  g.disc(x, cy, 18, INK, k);
  g.disc(x, cy, 16.6, BRASS[1], k);
  g.disc(x, cy, 14.6, ring > 0.1 ? 0xffffff : 0xfff2d0, k);
  for (let i = 0; i < 12; i++) {
    const a = -PI / 2 + (i / 12) * TAU;
    g.rect(x + cos(a) * 12 - 1, cy + sin(a) * 12 - 1, 2, 2, i < hours * 2 ? 0xc83a2a : BRASS[1], k);
  }
  const h = -PI / 2 + ((hours * 2) / 12) * TAU;
  g.beam(x, cy, x + cos(h) * 7, cy + sin(h) * 7, 2.6, INK, k);
  g.beam(x, cy, x, cy - 11, 1.8, INK, k);
  g.glow(x, cy, 34, BRASS[3], (0.3 + 0.5 * ring) * k);
}
/** a clock tower comes down on them and strikes six */
const belfry: Cast = (c) => {
  const [x, y0] = c.mark, y = y0 + 6, p = c.p, fx = c.run.fx, FALL = 0.46, GAP = 0.52, N = 6, D = FALL + 0.35 + GAP * N, R = 88;
  let ring = 0, hours = 0;
  sfx.cue('j_tower_fall');
  c.add(D, {
    upd: (dt) => {
      ring = Math.max(0, ring - dt * 2.6);
    },
    floor: (g, e) => {
      const q = clamp(e.t / FALL, 0, 1), k = inOut(e, 0.1, 0.3);
      if (q < 1) {
        front(g, x, y0, 50 * (1.4 - 0.4 * q), 12, BRASS[2], 0.4 + 0.5 * q);
        g.rectBlend(x - 26 * q, y - 5 * q, 52 * q, 12 * q, 0x000000, 0.5 * q);
      } else {
        g.rectBlend(x - 27, y - 4, 56, 12, 0x000000, 0.45 * k);
        g.glow(x, y0 - 10, R, BRASS[2], (0.16 + 0.4 * ring) * k);
      }
    },
    over: (g, e) => {
      const q = clamp(e.t / FALL, 0, 1), up = q < 1 ? 230 * (1 - ease.inQuad(q)) : 0;
      // see-through while he stands behind it
      const behind = !c.puppet && Math.abs(p.x - x) < 30 && p.y < y && p.y > y - 130, k = behind ? 0.45 : 1;
      if (q < 1) for (const d of [-1, 0, 1]) g.poly([x + d * 17 - 3, y - up - 100, x + d * 17 + 3, y - up - 100, x + d * 17, y - up - 200], BRASS[3], 0.6, true);
      tower(g, x, y - up, e.t, hours, ring, k);
    },
    end: () => {
      // it comes apart into its works
      fx.dust(x, y, 18);
      for (let i = 0; i < 22; i++) fx.chunk(x + rand(-20, 20), y - rand(0, 110), rand(-120, 120), rand(-130, 20), [0x5c5070, BRASS[2], BRASS[3], 0xa83a44][i % 4], rand(4, 8), rand(3, 6), 1.1);
      const cs = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * TAU + 0.3, r: rand(7, 13), v: rand(70, 130) }));
      c.add(0.7, {
        over: (g, e) => {
          for (const q of cs) cog(g, x + cos(q.a) * q.v * e.t, y - 50 + sin(q.a) * q.v * 0.6 * e.t + e.t * e.t * 150, q.r, 8, e.t * 9, q.r > 10 ? BRASS : STEEL, clamp((0.7 - e.t) * 4, 0, 1), 4);
        },
      });
    },
  });
  c.later(FALL, () => {
    strike(c, x, y0, 84, BRASS[3], 0.45, 0);
    fx.dust(x - 20, y, 12);
    fx.dust(x + 20, y, 12);
    fx.shards(x, y, 18, 0x6a6080, 0x241c30, 1.6);
    c.shake(11);
    c.area(x, y0, 52, 4, 130, { stun: 1 });
    sfx.cue('j_tower_land');
    for (let i = 0; i < N; i++)
      c.later(0.35 + i * GAP, () => {
        const last = i === N - 1, r = last ? R * 1.3 : R;
        ring = 1;
        hours = i + 1;
        // the stroke goes out as three rings, one inside the other
        c.add(last ? 0.62 : 0.5, {
          floor: (g, e) => {
            const q = e.t / e.dur;
            for (let j = 0; j < 3; j++) {
              const u = ease.outCubic(clamp(q * 1.25 - j * 0.12, 0, 1));
              if (u > 0) front(g, x, y0, r * u * (1 - j * 0.1), 11, j ? BRASS[2] : BRASS[3], (1 - q) * (1 - j * 0.25));
            }
          },
        });
        fx.light(x, y - 66, last ? 170 : 110, BRASS[3], 0.8, 0.25);
        c.area(x, y0, r, last ? 4.2 : 1.45, last ? 190 : 24, { stun: last ? 0.9 : 0.3 });
        c.shake(last ? 9 : 3);
        sfx.cue('j_tower_toll', last ? 1.2 : 0.9, last ? 0.84 : 1);
        if (last && !c.puppet) c.run.flash(0.18, BRASS[3]);
      });
  });
};

export const CHRONO: [[Cast, Cast], [Cast, Cast]] = [[midnight, eternity], [gears, belfry]];
