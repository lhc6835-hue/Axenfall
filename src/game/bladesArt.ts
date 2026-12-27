// How the exchanges of blades.ts look: white for a cut to be met, gold for one to be dashed through, red where it hurts and
// green where to be. What lies on the ground is drawn under everybody, signals round the cube on top.
import type { Gfx } from '../engine/gfx';
import { clamp, ease, mix } from '../engine/math';
import {
  BACK, BEHIND, DISARM, FLY_T, FREE_SIDE, GIANT, GRIP, HALF, HELD, LEAD, looksGold, LOCK, PASS, PASS_T, REACH_FOR, SKY, SPLIT, SWORD_SIDE, SWEEP_T, TRADE, across, behind, blowAt, facing, isGold, isHeld, landsAt, passAt, roundsIn, seat, swordAt,
} from './blades';
import { longsword } from './duelArt';
import { GOLD, GREEN, RED } from './graces';
import { bar, corners } from './gracesArt';
import type { Zone } from './zones';

const INK = 0x0e1230, Q = Math.PI / 2, R = Math.round;

/** a cut on its way: a square closing on the cube, and over it what to do about it */
function signal(g: Gfx, x: number, y: number, left: number, gold: boolean, wait: number, blink: boolean) {
  const f = clamp(1 - left / LEAD, 0, 1), c = gold ? GOLD : 0xffffff, s = 12 + (1 - f) * 34 + (wait > 0 ? Math.sin(wait * 90) * 1.2 : 0), hot = left < 0.16, w = hot ? 3 : 2, X = R(x), Y = R(y), S = R(s);
  for (const [o, q, h] of [[1, INK, w + 2], [0, hot && blink ? 0xffffff : c, w]] as const) {
    const A = S + o, k = 0.35 + f * 0.65;
    if (gold) {
      // gold stands on its corner: not to be stopped
      const D = R(s * 1.34) + o;
      for (const [ax, ay, bx, by] of [[0, -D, D, 0], [D, 0, 0, D], [0, D, -D, 0], [-D, 0, 0, -D]]) g.beam(X + ax, Y + ay, X + bx, Y + by, h, q, k);
    } else { g.rect(X - A, Y - A, A * 2, h, q, k); g.rect(X - A, Y + A - h, A * 2, h, q, k); g.rect(X - A, Y - A, h, A * 2, q, k); g.rect(X + A - h, Y - A, h, A * 2, q, k); }
  }
  g.glow(X, Y, 26 + f * 14, c, 0.12 + f * 0.3);
  const top = Y - 27;
  if (gold) for (const o of [-4, 2]) for (const [q, h] of [[INK, 4.4], [GOLD, 2.2]] as const) { g.beam(X + o - 2, top - 5, X + o + 3, top, h, q); g.beam(X + o + 3, top, X + o - 2, top + 5, h, q); }
  else for (const [q, h] of [[INK, 4.4], [0xffffff, 2.2]] as const) { g.beam(X - 5, top + 5, X + 5, top - 5, h, q); g.beam(X - 5, top + 0.5, X - 0.5, top + 5, h * 0.9, q); }
}
/** which way to go, right beside the cube */
function hint(g: Gfx, x: number, y: number, a: number, clock: number) {
  const q = 17 + Math.sin(clock * 12) * 2, u = Math.cos(a), v = Math.sin(a), ax = x + u * q, ay = y + v * q;
  g.tri(ax + u * 9, ay + v * 9, ax - v * 7, ay + u * 7, ax + v * 7, ay - u * 7, INK);
  g.tri(ax + u * 6.5, ay + v * 6.5, ax + u - v * 4.5, ay + v + u * 4.5, ax + u + v * 4.5, ay + v - u * 4.5, GREEN);
}
/** a sword standing in the ground, its point below (x, y) */
function planted(g: Gfx, x: number, y: number, s: number, lit: number, clock: number, tilt: number) {
  const a = Q + tilt;
  g.ellipse(x, y + 2, 9 * s, 3 * s, 0x080c20, 0.6, true);
  g.glow(x, y - 14 * s, 26 * s + lit * 8, lit ? GREEN : 0xbcd4ff, 0.35 + lit * 0.35 + Math.sin(clock * 5 + x) * 0.05);
  longsword(g, x - Math.cos(a) * 30 * s, y - Math.sin(a) * 30 * s, a, s, lit * 0.7, 0.62);
  g.quad(x, y + 1, 0, -5 * s, -1, 10 * s, 3, INK);
  g.quad(x, y + 1, 0, -4 * s, 0, 8 * s, 1, 0xa8b8f0);
}
/** every visible pixel of the ground, with its place in the world */
function ground(g: Gfx, at: (x: number, y: number, i: number, ix: number, iy: number) => void) {
  for (let iy = 0, i = 0; iy < g.h; iy++) for (let ix = 0; ix < g.w; ix++, i++) at(ix + 0.5 - g.ox, iy + 0.5 - g.oy, i, ix, iy);
}
const lay = (g: Gfx, i: number, c: number, k: number) => { g.col[i] = mix(g.col[i], c, k); };
const dark = (g: Gfx, i: number, k: number) => { const L = g.L, j = i * 3; L[j] *= k; L[j + 1] *= k; L[j + 2] *= k; };

export function drawBlade(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem, o = seat(z), near = Math.hypot(px - o.x, py - o.y) < 180;
  switch (z.k) {
    case TRADE: {
      if (!m || !near || !top) return;
      const i = m[1];
      if (i >= z.n) return;
      const T = blowAt(z, i), h = isHeld(z, i) ? HELD : 0, left = T - t;
      // what is still to come, in order, small above the cube
      for (let j = i; j < Math.min(z.n, i + 4); j++) { const X = R(px) - 13 + (j - i) * 8, Y = R(py) - 42, c = looksGold(z, j, blowAt(z, j) - t) ? GOLD : 0xffffff, s = j === i ? 2 : 1; g.rect(X - s - 1, Y - s - 1, s * 2 + 3, s * 2 + 3, INK, 0.9); g.rect(X - s, Y - s, s * 2 + 1, s * 2 + 1, c, j === i ? 1 : 0.75); }
      if (left < LEAD + h && left > -0.05) signal(g, px, py, h && left > LEAD ? LEAD : left, looksGold(z, i, left), h && left > LEAD ? clock : 0, blink);
      return;
    }
    case PASS: {
      const u = Math.cos(z.a), v = Math.sin(z.a), P = (f: number, o: number): [number, number] => [z.x + u * f - v * o * z.n, z.y + v * f + u * o * z.n], L = z.v + 10;
      if (t > 0) {
        if (top) { const f = 1 - clamp(t / (PASS_T + 0.2), 0, 1); g.beam(...P(0, 14), ...P(z.v * passAt(t / PASS_T), 14), 7 * f, 0xffffff, f); g.glowLine(...P(0, 14), ...P(z.v * passAt(t / PASS_T), 14), 20, 0x9cc0ff, f); }
        return;
      }
      if (top) {
        if (!near) return;
        // the way out, right beside the cube
        const s = -(px - z.x) * v + (py - z.y) * u, o = s * z.n;
        if (o > -FREE_SIDE && o < SWORD_SIDE) hint(g, px, py, z.a - Q * z.n, clock);
        return;
      }
      g.poly([...P(-6, -FREE_SIDE), ...P(L, -FREE_SIDE), ...P(L, SWORD_SIDE), ...P(-6, SWORD_SIDE)], RED, 0.14 + k * 0.2, true);
      g.poly([...P(-6, -FREE_SIDE), ...P(L, -FREE_SIDE), ...P(L, -FREE_SIDE - 34), ...P(-6, -FREE_SIDE - 34)], GREEN, 0.1 + k * 0.08, true);
      g.beam(...P(-6, -FREE_SIDE), ...P(L, -FREE_SIDE), 2, k > 0.7 && blink ? 0xffffff : 0xbff0ff, 0.95);
      g.line(...P(-6, SWORD_SIDE), ...P(L, SWORD_SIDE), 0xff5464, 0.9);
      // cuts drawn across the side that hurts, running the way he will go
      for (let i = 0; i * 26 < L; i++) { const f = i * 26 + ((clock * 90) % 26); if (f < L - 8) g.beam(...P(f, 6), ...P(f + 10, SWORD_SIDE - 6), 2, 0xff7a88, 0.3 + k * 0.4); }
      return;
    }
    case LOCK: {
      if (t < 0) {
        if (top || !near) return;
        g.ring(px, py + 2, 16 + (1 - k) * 40, 2, blink ? 0xffffff : 0xbcd4ff, 0.8);
        return;
      }
      if (!top || !m || Number.isNaN(m[2]) || m[3]) return;
      const a = m[2], lean = (m[0] - 0.5) * 16, X = z.x + Math.cos(a) * (GRIP * 0.52 - lean), Y = z.y + Math.sin(a) * (GRIP * 0.52 - lean), pl = 1 + Math.sin(clock * 40) * 0.2;
      g.glow(X, Y, 9 * pl, 0xffffff, 0.3);
      for (let i = 0; i < 4; i++) { const b = i * Q + Q / 2 + clock * 0.6, q = (5 + (i & 1) * 4) * pl; g.tri(X + Math.cos(b) * q, Y + Math.sin(b) * q, X - Math.sin(b) * 2.4, Y + Math.cos(b) * 2.4, X + Math.sin(b) * 2.4, Y - Math.cos(b) * 2.4, 0xffffff, 0.9); }
      // whose ground it is: white is the cube's, red his
      const W = 78, bx = R((px + z.x) / 2 - W / 2), by = R(Math.min(py, z.y) - 46), f = R(W * clamp(m[0], 0, 1));
      g.rect(bx - 2, by - 2, W + 4, 10, INK); g.rect(bx, by, W, 6, 0xd83a50); g.rect(bx, by, f, 6, 0xe8f2ff); g.rect(bx, by, f, 2, 0xffffff); g.rect(bx + f - 1, by - 4, 3, 14, INK); g.rect(bx + f, by - 3, 1, 12, blink ? 0xffffff : GOLD);
      // press, press, press
      const d = Math.sin(clock * 26) > 0 ? 2 : 0, kx = bx + W / 2 - 6, ky = by + 14;
      g.rect(kx - 1, ky - 1 + d, 14, 13 - d, INK); g.rect(kx, ky + d, 12, 8, 0xffffff); g.rect(kx, ky + 8 + d, 12, 3 - d, 0x8a9cd8);
      for (const [q, h] of [[0x3a4a90, 1.8]] as const) { g.beam(kx + 3, ky + d + 6, kx + 9, ky + d + 1.5, h, q); }
      return;
    }
    case SPLIT: {
      const u = Math.cos(z.a), v = Math.sin(z.a);
      if (top) {
        if (t < 0) { const s = (-(px - z.x) * v + (py - z.y) * u) * z.n; if (s < 8 && near) hint(g, px, py, z.a + Q * z.n, clock); }
        return;
      }
      const open = t < 0 ? 0 : ease.outCubic(clamp(t / 0.28, 0, 1)) * clamp((z.d + 0.28 - t) / 0.28, 0, 1), far = open * 420;
      ground(g, (x, y, i, ix, iy) => {
        const s = -(-(x - z.x) * v + (y - z.y) * u) * z.n;
        if (s < 0) { if (t < 0 && s > -2) lay(g, i, 0xffffff, 0.5 + k * 0.5); return; }
        if (t < 0) { const h = (ix + iy + ((clock * 24) | 0)) % 12; lay(g, i, h < 3 ? 0xff5464 : RED, h < 3 ? 0.16 + k * 0.34 : 0.1 + k * 0.16); return; }
        // broken off in blocks, not along a ruler
        const q = s - far + (((ix >> 3) * 7 + (iy >> 3) * 13) & 15);
        if (q > 0) { lay(g, i, 0x0a1030, 0.35); return; }
        if (s < 9) { g.col[i] = s < 2 ? 0xffffff : s < 5 ? 0x8ea4e4 : 0x4c5ca4; dark(g, i, 0.3); return; }
        const n = (Math.sin(x * 0.021 + clock * 0.12) + Math.sin(y * 0.034 - x * 0.012)) * 0.5, st = (((x * 0.5) | 0) * 92821 ^ ((y * 0.5) | 0) * 68917) & 1023;
        g.col[i] = st === 7 ? 0xdfe8ff : mix(mix(0x070b24, 0x1c2a68, clamp(0.5 - (iy - g.h / 2) / 300, 0, 1)), 0x3a56a8, n > 0.35 ? (n - 0.35) * 0.8 : 0);
        dark(g, i, 0.12);
      });
      if (t >= 0 && t < 0.3) g.glowLine(z.x - u * 300, z.y - v * 300, z.x + u * 300, z.y + v * 300, 26, 0xdfeaff, 1 - t / 0.3);
      return;
    }
    case DISARM: {
      if (!m || !near) return;
      const r = Math.max(0, Math.floor(t / z.v)), T = r * z.v + z.v - 0.4;
      if (t < 0) { if (top) signal(g, px, py, (1 - k) * LEAD, false, 0, blink); return; }
      if (m[1] !== r) return;
      const u = t - r * z.v, [x, y] = landsAt(z, r);
      if (!top) {
        if (m[0] === 1 || m[0] === 2) { corners(g, x, y - 4, 13 + Math.sin(clock * 9) * 1.5, GREEN); g.disc(x, y, 15, GREEN, 0.16, true); if (m[0] === 2) planted(g, x, y + 4, 0.62, 1, clock, 0.18); }
        return;
      }
      if (m[0] === 1) {
        const f = clamp(u / FLY_T, 0, 1), X = z.x + (x - z.x) * f, Y = z.y + (y - z.y) * f - Math.sin(f * Math.PI) * 46;
        longsword(g, X, Y, u * 26, 0.62, 0.6, 0.7);
      }
      if (m[0] === 1 || m[0] === 2) {
        // the way to it, in steps
        const a = Math.atan2(y - py, x - px), d = Math.hypot(x - px, y - py);
        for (let f = 16 + ((clock * 40) % 12); f < d - 14; f += 12) { const X = px + Math.cos(a) * f, Y = py + Math.sin(a) * f; g.quad(X, Y, a, -2.5, -2.5, 5, 5, INK); g.quad(X, Y, a, -1.5, -1.5, 3, 3, GREEN); }
        bar(g, px, py + 14, 26, (T - u - (t - u - r * z.v)) / (z.v - 0.4), T - t < 0.9 && blink ? 0xffffff : 0xff6a7a);
      }
      if (T - t < LEAD && T - t > -0.05) signal(g, px, py, T - t, false, 0, blink);
      return;
    }
    case SKY: {
      const thrown = m?.[0] ?? 0;
      for (let i = 0; i < z.n; i++) {
        const [x, y] = swordAt(z, i);
        if (t < 0) { if (!top) { g.ring(x, y, 4 + (1 - k) * 16, 1, 0xbcd4ff, 0.9); g.disc(x, y, 10, 0xbcd4ff, 0.08 + k * 0.14, true); } continue; }
        if (m?.[2 + i] || thrown >= z.v || t > z.d) continue;
        const at = Math.hypot(px - x, py - y) < REACH_FOR, drop = 1 - clamp(t / 0.18 + 0.05 - i * 0.05, 0, 1);
        if (!top) { if (at) { corners(g, x, y - 3, 14, 0xffffff); } g.disc(x, y, REACH_FOR - 2, at ? GREEN : 0xbcd4ff, at ? 0.24 : 0.1, true); if (y <= py + 4) planted(g, x, y - drop * 120, 0.66, at ? 1 : 0, clock, ((i * 37) % 7 - 3) * 0.05); }
        else if (y > py + 4) planted(g, x, y - drop * 120, 0.66, at ? 1 : 0, clock, ((i * 37) % 7 - 3) * 0.05);
      }
      if (t < 0 || t > z.d || !top) return;
      const left = z.d - t;
      // swords still wanted
      for (let i = 0; i < z.v; i++) { const X = R(z.x) - (z.v * 9) / 2 + i * 9, Y = R(z.y) - 6; g.rect(X, Y, 8, 8, INK); g.rect(X + 1, Y + 1, 6, 6, i < thrown ? GREEN : 0x46548c); if (i < thrown) g.rect(X + 1, Y + 1, 6, 1, 0xffffff); }
      bar(g, z.x, z.y + 6, z.v * 9 - 2, left / z.d, left < 2 && blink ? 0xffffff : 0xffc860);
      if (left < 1.4 && thrown < z.v && near) g.ring(px, py + 2, 12 + (left / 1.4) * 50, 2, blink ? 0xffffff : 0xff5464, 0.9);
      return;
    }
    case BEHIND: {
      const r = clamp(Math.floor(t / z.v), 0, roundsIn(z) - 1), u = clamp(t - r * z.v, 0, z.v), a = facing(z, r, t < 0 ? 0 : u), f = t < 0 ? k * 0.3 : 0.3 + (u / (z.v - SWEEP_T)) * 0.7;
      if (t > z.d) return;
      if (top) {
        if (t < 0 || !near) return;
        const ok = behind(a, z.x, z.y, px, py);
        // round which way: an arrow along the shorter arc
        if (!ok) { const from = Math.atan2(py - z.y, px - z.x), d = Math.atan2(Math.sin(a + Math.PI - from), Math.cos(a + Math.PI - from)), s = Math.sign(d); hint(g, px, py, from + s * Q, clock); }
        return;
      }
      const bx = Math.cos(a + Math.PI), by = Math.sin(a + Math.PI), cb = Math.cos(BACK), hot = f > 0.8 && blink;
      ground(g, (x, y, i) => {
        const dx = x - z.x, dy = y - z.y, d = Math.sqrt(dx * dx + dy * dy), q = dx * bx + dy * by - d * cb;
        if (q > 0) { lay(g, i, q < 1.4 ? 0xffffff : GREEN, q < 1.4 ? 0.85 : d > NEARLY ? 0.06 : 0.17); return; }
        const e = ((d - clock * 60) % 26 + 26) % 26;
        lay(g, i, e < 2 ? 0xff7080 : RED, e < 2 ? 0.2 + f * 0.3 : (hot ? 0.32 : 0.1 + f * 0.2));
      });
      return;
    }
    case GIANT: {
      const u = Math.cos(z.a), v = Math.sin(z.a), h = m?.[0] ?? 1, L = 330, P = (f: number, o: number, up = 0): [number, number] => [z.x + u * f - v * o, z.y + v * f + u * o - up], down = m?.[2] === 2;
      if (!top) {
        if (down) { const q = clamp((z.d + 0.2 - t) / 0.3, 0, 1); g.poly([...P(-L, -HALF), ...P(L, -HALF), ...P(L, HALF), ...P(-L, HALF)], 0x050818, 0.5 * q, true); return; }
        const f = t < 0 ? k : 1, w = HALF * f, hot = 1 - h;
        g.poly([...P(-L, -w), ...P(L, -w), ...P(L, w), ...P(-L, w)], 0x060a1e, 0.26 + hot * 0.24, true);
        g.poly([...P(-L, -w), ...P(L, -w), ...P(L, w), ...P(-L, w)], RED, 0.1 + hot * 0.24, true);
        for (const s of [-1, 1]) { g.beam(...P(-L, s * w), ...P(L, s * w), 2, hot > 0.6 && blink ? 0xffffff : 0xff6474, 0.9); for (let i = -9; i < 9; i++) { const b = i * 36 + 12; g.tri(...P(b, s * (w + 5)), ...P(b + 12, s * (w + 5)), ...P(b + 6, s * (w + 12)), GREEN, 0.75); } }
        return;
      }
      const up = down ? 0 : t < 0 ? 210 - ease.outCubic(k) * 80 : 14 + h * 116, a = down ? clamp((z.d + 0.2 - t) / 0.3, 0, 1) : t < 0 ? k * 0.75 : 0.5 + h * 0.3, w = HALF - 4;
      g.poly([...P(-L, -w - 2, up), ...P(120, -w - 2, up), ...P(175, 0, up), ...P(120, w + 2, up), ...P(-L, w + 2, up)], 0x4a5aa4, a);
      g.poly([...P(-L, -w, up), ...P(119, -w, up), ...P(172, 0, up), ...P(-L, 0, up)], 0xf4f8ff, a);
      g.poly([...P(-L, 0, up), ...P(172, 0, up), ...P(119, w, up), ...P(-L, w, up)], 0xaabdf6, a);
      g.poly([...P(-L, -5, up), ...P(96, -5, up), ...P(112, 0, up), ...P(96, 5, up), ...P(-L, 5, up)], 0xdce8ff, a);
      g.glowLine(...P(-L, 0, up), ...P(150, 0, up), 60, 0xbcd4ff, 0.22 + (1 - h) * 0.2);
      if (t >= 0 && !down && near && Math.abs(across(z, px, py)) < HALF) { bar(g, px, py - 22, 30, h, h < 0.35 && blink ? 0xffffff : h < 0.35 ? 0xff6a7a : 0x9ce8ff); hint(g, px, py, z.a + (across(z, px, py) >= 0 ? Q : -Q), clock); }
    }
  }
}
const NEARLY = 170;
