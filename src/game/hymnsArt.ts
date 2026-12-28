// How the games of hymns.ts look: rays, candles, notes and keys in flat shapes. Red is where it hurts, green where to be.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { gem } from './bloomsArt';
import { BOW } from './choirArt';
import { GOLD, GREEN, LIGHT, NEAR, RED, SKY } from './graces';
import { band, bar } from './gracesArt';
import {
  BEARS, BEND, BLOW, BRAID, BREATH, CELL, CENSER, CHORD, CLAP, CLAP_L, CLAP_W, FAN, FOCUS, GALE, GLARE, GLARE_LEAD, HOP, KEYS, KEY_R, LANDS, LINE, LUNGS, ON_PITCH, RAY_ON, SEAL, SHIELD, SIGH, SIGH_R, SLIDE, SPOT, STAFF, TEND,
  TRACE, TRAIL, VIGIL, WAVE, aimed, away, beatT, bendHits, bent, braidAt, BRAID_SEEN, burns, candleAt, flashAt, hasty, inRay, keyAt, lampAt, lineY, noteT, pitch, roundsOf, sealAt, sighs, thornAt, traceAt, triad, voiceAt, waveR,
} from './hymns';
import type { Zone } from './zones';

const INK = 0x34407e, R = Math.round, ROSE = 0xff8ab0;
const dark = (g: Gfx, px: number, py: number, c: number, k: number) => g.rectBlend(R(px) - 240, R(py) - 130, 480, 260, c, k);
/** a box with a gilt edge */
function box(g: Gfx, x: number, y: number, w: number, h: number, c: number, edge = GOLD) {
  g.rect(R(x - w / 2) - 2, R(y - h / 2) - 2, w + 4, h + 4, INK);
  g.rect(R(x - w / 2) - 1, R(y - h / 2) - 1, w + 2, h + 2, edge);
  g.rect(R(x - w / 2), R(y - h / 2), w, h, c);
}
/** a lamp of glass on a gilt foot */
function lamp(g: Gfx, x: number, y: number, c: number, on: number, shake = 0) {
  const X = R(x + shake), Y = R(y);
  g.ellipse(x, y + 11, 10, 3.5, 0x000000, 0.3, true);
  g.glow(x, y - 3, 30, c, 0.25 + on * 0.6);
  g.rect(X - 7, Y + 7, 14, 5, INK); g.rect(X - 6, Y + 8, 12, 3, GOLD);
  g.poly([X, Y - 15, X + 9, Y - 4, X + 6, Y + 8, X - 6, Y + 8, X - 9, Y - 4], INK);
  g.poly([X, Y - 13, X + 7.4, Y - 4, X + 4.8, Y + 7, X - 4.8, Y + 7, X - 7.4, Y - 4], mix(0x2c3878, c, 0.35 + on * 0.65));
  g.tri(X, Y - 13, X - 7.4, Y - 4, X, Y - 2, mix(c, 0xffffff, 0.3 + on * 0.4));
  g.rect(X - 1, Y - 5, 2, 9, 0xffffff, 0.5 + on * 0.5);
}
/** a note with a square head */
function note(g: Gfx, x: number, y: number, c: number, k = 1) {
  const X = R(x), Y = R(y);
  g.glow(x, y, 18, c, 0.6 * k);
  g.rect(X - 6, Y - 5, 12, 10, INK, k); g.rect(X + 2, Y - 18, 4, 16, INK, k); g.rect(X + 4, Y - 18, 7, 7, INK, k);
  g.rect(X - 5, Y - 4, 10, 8, c, k); g.rect(X + 3, Y - 17, 2, 14, c, k); g.rect(X + 5, Y - 17, 5, 3, c, k); g.rect(X + 8, Y - 14, 2, 2, c, k);
  g.rect(X - 4, Y - 3, 4, 2, 0xffffff, k);
}

export function drawHymn(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  if (z.k < TRAIL && t > z.d) return;
  switch (z.k) {
    case SHIELD: {
      if (!m) return;
      if (!top) { dark(g, px, py, 0x0a0e30, 0.3 * k); return; }
      const r = clamp(Math.floor(t / z.v), 0, roundsOf(z) - 1), u = t - r * z.v, c = aimed(z, r), lost = m[2] === r;
      const [x, y] = lampAt(z, c), a = Math.atan2(y - z.y, x - z.x), L = Math.hypot(x - z.x, y - z.y), hot = t >= 0 && u >= RAY_ON && !lost, f = hot || t >= 0 ? inRay(z, x, y, px, py) : -1;
      if (t > -0.6 && !lost) {
        const reach = hot && f > 0 ? L * f - 6 : L - 8;
        if (hot) {
          g.quad(z.x, z.y, a, 26, -7, reach - 26, 14, GOLD, 0.5, 1, true);
          g.quad(z.x, z.y, a, 26, -4, reach - 26, 8, 0xffffff, 0.9, 1, true);
          g.glowLine(z.x + Math.cos(a) * 26, z.y + Math.sin(a) * 26, z.x + Math.cos(a) * reach, z.y + Math.sin(a) * reach, 20, GOLD, 0.7);
        } else {
          // where it will run, and that this is the place to stand
          const q = t < 0 ? 0 : u / RAY_ON;
          g.quad(z.x, z.y, a, 26, -11, L - 34, 22, GREEN, 0.12 + q * 0.12, 1, true);
          for (const o of [-11, 11]) g.line(z.x + Math.cos(a) * 26 - Math.sin(a) * o, z.y + Math.sin(a) * 26 + Math.cos(a) * o, z.x + Math.cos(a) * (L - 8) - Math.sin(a) * o, z.y + Math.sin(a) * (L - 8) + Math.cos(a) * o, q > 0.7 && blink ? 0xffffff : GREEN, 0.85);
          g.quad(z.x, z.y, a, 26, -1.5, (L - 34) * q, 3, 0xffffff, 0.9);
        }
      }
      for (let i = 0; i < 4; i++) {
        const [X, Y] = lampAt(z, i), it = i === c && t > -0.6, bad = it && hot ? clamp(m[1] / BEARS, 0, 1) : 0;
        lamp(g, X, Y, it && lost ? 0x5a4050 : bad > 0 && f < 0 ? RED : SKY, it ? 0.8 : 0.35, bad > 0 && f < 0 ? Math.sin(clock * 60) * 1.4 : 0);
        if (bad > 0 && !lost) bar(g, X, Y - 24, 20, 1 - bad, blink ? 0xffffff : RED);
      }
      return;
    }
    case GLARE: {
      if (!m) return;
      if (!top) { dark(g, px, py, 0x0c0c2a, 0.26 * k); return; }
      let soon = -1;
      for (let i = 0; i < z.n; i++) {
        const q = (t - flashAt(z, i) + GLARE_LEAD) / GLARE_LEAD;
        if (q < 0 || q >= 1.12) continue;
        if (q < 1 && soon < 0) soon = i;
        for (const o of [0, 2]) {
          const x = m[1 + i * 4 + o], y = m[2 + i * 4 + o];
          if (x !== x) continue;
          if (q >= 1) { g.glow(x, y, 150, 0xfff4d0, 1.4 * (1.12 - q) * 8); g.disc(x, y, 22, 0xffffff, (1.12 - q) * 7); continue; }
          // a cut jewel that gathers light, and rings that run in upon it
          g.glow(x, y, 26 + q * 34, GOLD, 0.4 + q * 0.7);
          g.ring(x, y, 34 * (1 - q) + 13, 2, q > 0.7 && blink ? 0xffffff : GOLD, 0.95);
          gem(g, x, y, 8 + q * 6, q > 0.7 && blink ? 0xffffff : 0xffe08a, clock * (1 + q * 3));
        }
      }
      if (soon < 0) return;
      // which way the cube is turned: green while its back is to the light. Its own hand is not needed to see it
      const o = 1 + soon * 4, a = lastWay, good = [0, 2].every((q) => m[o + q] !== m[o + q] || away(a, m[o + q], m[o + 1 + q], px, py)), c = good ? GREEN : blink ? 0xffffff : RED, X = px + Math.cos(a) * 21, Y = py + Math.sin(a) * 21, ca = Math.cos(a), sa = Math.sin(a);
      g.tri(X + ca * 9, Y + sa * 9, X - ca * 5 - sa * 8, Y - sa * 5 + ca * 8, X - ca * 5 + sa * 8, Y - sa * 5 - ca * 8, INK);
      g.tri(X + ca * 6.5, Y + sa * 6.5, X - ca * 3.4 - sa * 5.4, Y - sa * 3.4 + ca * 5.4, X - ca * 3.4 + sa * 5.4, Y - sa * 3.4 - ca * 5.4, c);
      bar(g, px, py - 22, 30, 1 - clamp((t - flashAt(z, soon) + GLARE_LEAD) / GLARE_LEAD, 0, 1), c);
      return;
    }
    case BEND: {
      if (!top) { dark(g, px, py, 0x0a0e30, 0.32 * k); return; }
      if (t < 0) return;
      const r = clamp(Math.floor(t / z.v), 0, roundsOf(z) - 1), f = (t - r * z.v) / z.v, [x, y] = sealAt(z, r), [a] = bent(z, r, px, py), ok = bendHits(z, r, px, py), q = clamp((f - 0.75) / 0.25, 0, 1);
      // in as white light, out in colours, from where the cube stands
      g.beam(z.x, z.y, px, py, 5 + q * 4, GOLD, 0.35 + q * 0.3);
      g.beam(z.x, z.y, px, py, 2 + q * 2, 0xffffff, 0.8);
      BOW.forEach((c, i) => g.quad(px, py, a, 9, (i - 3) * 2.2 - 1.1, 181, 2.3, ok ? c : mix(c, 0x384068, 0.35), ok ? 0.9 : 0.55));
      g.glowLine(px, py, px + Math.cos(a) * 180, py + Math.sin(a) * 180, 26, ok ? GREEN : 0xb0c0ff, ok ? 0.5 : 0.2);
      // the seal: six sides, bound in red until the light lies on it
      const hex = (L: number) => Array.from({ length: 6 }, (_, j) => { const w = (j * TAU) / 6 + clock * 0.4; return [x + Math.cos(w) * L, y + Math.sin(w) * L]; }).flat(), late = f > 0.7;
      g.glow(x, y, 40, ok ? GREEN : RED, 0.7);
      g.poly(hex(SEAL + 5), INK); g.poly(hex(SEAL + 3), ok ? GREEN : late && blink ? 0xffffff : RED); g.poly(hex(SEAL), INK); g.poly(hex(SEAL - 1.5), ok ? 0x2a8a68 : 0x5c1c44);
      gem(g, x, y, 9, ok ? 0xa8ffd0 : ROSE, 0);
      bar(g, px, py - 22, 30, 1 - f, ok ? GREEN : late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case VIGIL: {
      if (!m) return;
      if (!top) {
        dark(g, px, py, 0x080a24, 0.36 * k);
        for (let i = 0; i < z.n; i++) { const [x, y] = candleAt(z, i), l = clamp(m[1 + i] / z.v, 0, 1), low = l < 0.33; g.disc(x, y, TEND, low ? RED : GOLD, 0.16, true); g.ring(x, y, TEND, 1.5, low ? (blink ? 0xffffff : 0xff5464) : GOLD, 0.8 * k); }
        return;
      }
      for (let i = 0; i < z.n; i++) {
        const [x, y] = candleAt(z, i), l = clamp(m[1 + i] / z.v, 0, 1), low = l < 0.33, H = R(6 + l * 15), X = R(x), Y = R(y), fast = hasty(z, i), w = Math.sin(clock * (low ? 26 : 9) + i) * (low ? 1.6 : 0.7), fl = (low ? 6 + (blink ? 2 : 0) : 9.5) * k;
        g.ellipse(x, y + 8, 10, 3.4, 0x000000, 0.3, true);
        g.rect(X - 9, Y + 4, 18, 6, INK); g.rect(X - 8, Y + 5, 16, 2, 0xfff2c4); g.rect(X - 8, Y + 7, 16, 2, GOLD);
        g.rect(X - 5, Y + 5 - H, 10, H, INK); g.rect(X - 4, Y + 6 - H, 8, H - 1, fast ? 0xff8a9a : 0xf4e6cc); g.rect(X - 4, Y + 6 - H, 3, H - 1, fast ? 0xffc0c8 : 0xffffff);
        const F = Y + 4 - H;
        g.glow(x, F - 4, 20 + l * 26, low ? RED : 0xffc870, 0.35 + l * 0.6);
        g.poly([X - 4, F, X - 4.4, F - fl * 0.5, X + w, F - fl - 3, X + 4.4, F - fl * 0.5, X + 4, F], INK);
        g.poly([X - 3, F, X - 3.2, F - fl * 0.5, X + w, F - fl - 1, X + 3.2, F - fl * 0.5, X + 3, F], low ? 0xff7a4a : 0xffc040);
        g.rect(X - 1, F - R(fl * 0.4), 2, R(fl * 0.4), 0xffffff);
        if (low) { const ax = Math.atan2(y - py, x - px), d = Math.hypot(x - px, y - py); if (d > 34) { const u = px + Math.cos(ax) * 22, v = py + Math.sin(ax) * 22; g.quad(u, v, ax, -3, -3, 8, 6, INK); g.quad(u, v, ax, -2, -2, 6, 4, blink ? 0xffffff : RED); } }
      }
      if (t > 0) bar(g, px, py - 22, 30, 1 - t / z.d, GOLD);
      return;
    }
    case TRACE: {
      if (!m) return;
      const dir = z.a < 0 ? -1 : 1, pt = (s: number) => traceAt(z, m[0] + dir * s), N = 96, shown = t < 0 ? ease.inOutSine(k) : 1;
      if (!top) {
        dark(g, px, py, 0x0a0a2c, 0.3 * k);
        let [ax, ay] = pt(0);
        const seg: [number, number, number, number, number][] = [];
        for (let i = 1; i <= N * shown; i++) { const [bx, by] = pt(i / N); seg.push([ax, ay, bx, by, i / N]); [ax, ay] = [bx, by]; }
        for (const [a, b, c, d] of seg) g.beam(a, b, c, d, 15, INK, 0.75);
        for (const [a, b, c, d, s] of seg) g.beam(a, b, c, d, 11, s <= m[1] ? 0x8a6420 : 0x2c3a84);
        for (const [a, b, c, d, s] of seg) g.beam(a, b, c, d, 3, s <= m[1] ? 0xffe6a0 : R(s * N - clock * 14) % 6 === 0 ? 0xffffff : 0x7a94f0);
        return;
      }
      const [x, y] = pt(m[1]), [u, v] = pt(m[1] + 0.03), a = Math.atan2(v - y, u - x), far = Math.hypot(x - px, y - py) > 18, c = far ? (blink ? 0xffffff : RED) : GREEN;
      g.glow(x, y, 26, c, 0.7);
      for (const [s, q] of [[2.6, INK], [0, c]] as const) { const L = 9 + s, w = 6.5 + s; g.tri(x + Math.cos(a) * L, y + Math.sin(a) * L, x - Math.cos(a) * 5 - Math.sin(a) * w, y - Math.sin(a) * 5 + Math.cos(a) * w, x - Math.cos(a) * 5 + Math.sin(a) * w, y - Math.sin(a) * 5 - Math.cos(a) * w, q); }
      if (t > 0) { const late = z.d - t < 1.8; bar(g, px, py - 27, 34, m[1], GREEN); bar(g, px, py - 21, 34, 1 - t / z.d, late ? (blink ? 0xffffff : RED) : GOLD); }
      return;
    }
    case STAFF: {
      if (!top) {
        dark(g, px, py, 0x0c0c30, 0.34 * k);
        let near = 9;
        for (let i = 0; i < z.n; i++) if (noteT(z, i) > t) { near = noteT(z, i) - t < 1.25 ? pitch(z, i) : 9; break; }
        for (let l = 0; l < 5; l++) {
          const y = R(lineY(z, l)), W = 240 * ease.outCubic(k);
          if (l === near) g.rectBlend(R(px - 240), y - ON_PITCH, 480, ON_PITCH * 2, GREEN, 0.14);
          g.rect(R(px - W), y - 2, R(W * 2), 4, INK, 0.7);
          g.rect(R(px - W), y - 1, R(W * 2), 2, l === near ? GREEN : 0xaab6f0, l === near ? 0.95 : 0.6);
        }
        return;
      }
      if (t < -0.3) return;
      // the bar the notes run into stands where the cube is
      g.rect(R(px) - 1, R(lineY(z, 4)) - 8, 2, LINE * 4 + 16, GOLD, 0.55);
      let next = true;
      for (let i = 0; i < z.n; i++) {
        const s = noteT(z, i) - t;
        if (s < 0 || s > SLIDE) continue;
        const y = lineY(z, pitch(z, i)), x = px + s * 104, ok = Math.abs(py - y) < ON_PITCH, c = next ? (ok ? GREEN : s < 0.4 ? RED : GOLD) : 0xa8b4ff;
        if (next && !ok) { const w = y > py ? 1 : -1, Y = py + w * 20; g.tri(px, Y + w * 9, px - 9, Y - w * 4, px + 9, Y - w * 4, INK); g.tri(px, Y + w * 6, px - 6, Y - w * 2.4, px + 6, Y - w * 2.4, s < 0.4 && blink ? 0xffffff : c); }
        note(g, x, y, c, clamp((SLIDE - s) * 4, 0, 1));
        next = false;
      }
      return;
    }
    case HOP: {
      if (!m) return;
      const c0 = t < 0 ? R((px - z.x) / CELL) : m[2], r0 = t < 0 ? R((py - z.y) / CELL) : m[3];
      let i = 0;
      while (i < z.n - 1 && t > beatT(z, i) + LANDS) i++;
      const f = clamp((t - (i ? beatT(z, i - 1) + LANDS : -0.2)) / (i ? z.v : 0.75 + LANDS), 0, 1), h = CELL - 2;
      if (!top) {
        dark(g, px, py, 0x080a28, 0.34 * k);
        for (let r = r0 - 5; r <= r0 + 5; r++) for (let c = c0 - 9; c <= c0 + 9; c++) {
          const x = R(z.x + (c - 0.5) * CELL) + 1, y = R(z.y + (r - 0.5) * CELL) + 1, bad = t > -0.2 && burns(z, i, c, r), d = Math.max(Math.abs(c - c0), Math.abs(r - r0));
          const K = k * clamp(1.25 - Math.hypot((c - c0) / 9, (r - r0) / 6), 0, 1);
          g.rectBlend(x, y, h, h, bad ? RED : 0x3a4aa0, (bad ? 0.2 + f * 0.36 : 0.3) * K);
          for (const [X, Y, W, H] of [[x, y, h, 1], [x, y + h - 1, h, 1], [x, y, 1, h], [x + h - 1, y, 1, h]]) g.rectBlend(X, Y, W, H, bad ? (f > 0.7 && blink ? 0xffffff : 0xff6a78) : d < 2 ? GREEN : 0x8a9af0, (bad ? 0.9 : d < 2 ? 0.85 : 0.4) * K);
        }
        return;
      }
      if (t < 0) return;
      // the beat closes in upon the cube
      const n = beatT(z, i), s = clamp((n - t) / z.v, 0, 1), S = R(9 + s * 14), now = Math.abs(t - n) < 0.08, X = R(px), Y = R(py), c = now ? 0xffffff : GOLD;
      if (t <= n + 0.08) for (const u of [-1, 1]) for (const v of [-1, 1]) { g.rect(X + u * S - (u > 0 ? 6 : 0), Y + v * S - (v > 0 ? 2 : 0), 6, 2, c); g.rect(X + u * S - (u > 0 ? 2 : 0), Y + v * S - (v > 0 ? 6 : 0), 2, 6, c); }
      return;
    }
    case CHORD: {
      if (!m) return;
      const r = clamp(Math.floor(t / z.v), 0, roundsOf(z) - 1), f = t < 0 ? 0 : (t - r * z.v) / z.v, want = triad(z, r), done = m[2] === r, late = f > 0.7;
      if (!top) {
        dark(g, px, py, 0x0a0a2a, 0.32 * k);
        for (let i = 0; i < KEYS; i++) {
          const [x, y] = keyAt(z, i), j = t < 0 ? -1 : want.indexOf(i), left = j < 0 ? 0 : clamp(1 - (t - m[3 + i]) / z.a, 0, 1), down = left > 0 || (done && j >= 0), X = R(x), Y = R(y) + (down ? 2 : 0), W = R(KEY_R * k), c = j < 0 ? 0xc4ccf0 : done || down ? GREEN : GOLD;
          // an ivory key in a dark bed; the three that are asked for are gilt
          g.rect(X - W - 2, R(y) - W - 2, W * 2 + 4, W * 2 + 8, INK);
          g.rect(X - W, Y - W, W * 2, W * 2, j < 0 ? 0x4a5288 : c, 1);
          g.rect(X - W + 2, Y - W + 2, W * 2 - 4, W * 2 - 6, j < 0 ? 0x5c66a4 : down || done ? 0xc8ffe0 : 0xfff2c8);
          if (!down) g.rect(X - W, Y + W, W * 2, 3, j < 0 ? 0x2a3060 : 0xa86a20);
          if (j >= 0) { g.glow(x, y, 30, c, 0.55); if (!down && !done) for (let q = 0; q <= j; q++) g.rect(X - 1 - j * 2 + q * 4, Y - 2, 3, 5, 0x8a4c10); }
        }
        return;
      }
      if (t < 0) return;
      // how long each still sounds
      if (!done) for (const i of want) { const [x, y] = keyAt(z, i), l = 1 - (t - m[3 + i]) / z.a; if (l > 0) bar(g, x, y - KEY_R - 8, 26, l, l < 0.3 && blink ? 0xffffff : GREEN); else if (l <= 0 && blink) g.ring(x, y, KEY_R + 6, 1.5, GOLD, 0.8); }
      bar(g, px, py - 22, 30, 1 - f, done ? GREEN : late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case CENSER: {
      if (!m || Math.hypot(px - z.x, py - z.y) > NEAR + 30) return;
      const late = z.d - t < 2;
      if (!top) {
        dark(g, px, py, 0x0a0c2a, 0.28 * k);
        for (let i = 0; i < z.n; i++) { const [x, y] = thornAt(z, i); if (m[6 + i]) { g.disc(x, y, 9, INK, 0.5, true); continue; } g.disc(x, y, 18, RED, 0.16, true); g.ring(x, y, 18, 1.5, late && blink ? 0xffffff : 0xff5464, 0.8 * k); }
        g.ellipse(m[1], m[2] + 9, 8, 3, 0x000000, 0.35, true);
        return;
      }
      for (let i = 0; i < z.n; i++) {
        if (m[6 + i]) continue;
        // black glass, thorned all round, a red light inside
        const [x, y] = thornAt(z, i), s = k * (1 + Math.sin(clock * (late ? 20 : 4) + i) * 0.04), T = 8;
        g.glow(x, y, 28, RED, 0.5);
        for (const [e, c] of [[2, INK], [0, 0x8a2450]] as const) for (let j = 0; j < T; j++) { const a = (j * TAU) / T + 0.2, L = (j & 1 ? 13 : 17) * s + e; g.tri(x + Math.cos(a) * L, y + Math.sin(a) * L, x + Math.cos(a + 0.42) * (8 + e), y + Math.sin(a + 0.42) * (8 + e), x + Math.cos(a - 0.42) * (8 + e), y + Math.sin(a - 0.42) * (8 + e), c); }
        g.disc(x, y, 9.5 * s, INK); g.disc(x, y, 8 * s, 0x3a1440);
        gem(g, x, y, 6.5 * s, late && blink ? 0xffffff : 0xff6a8a, 0);
      }
      {
        // the chain, link by link, and the censer: a gilt pot with a lid, smoke rising from it
        const x = m[1], y = m[2], d = Math.hypot(x - px, y - py), n = Math.max(2, Math.round(d / 5)), slack = clamp((42 - d) / 42, 0, 1) * 9;
        for (let i = 1; i < n; i++) { const f = i / n, X = R(px + (x - px) * f), Y = R(py + (y - py) * f + Math.sin(f * Math.PI) * slack); g.rect(X - 2, Y - 2, 4, 4, INK); g.rect(X - 1, Y - 1, 2, 2, i & 1 ? 0xffe6a0 : 0xd8983a); }
        const a = Math.atan2(y - py, x - px), P = (f: number, o: number) => [x + Math.cos(a) * f - Math.sin(a) * o, y + Math.sin(a) * f + Math.cos(a) * o];
        g.glow(x, y, 26, 0xff9a4a, 0.6);
        g.poly([...P(-10, -2.5), ...P(-3, -9), ...P(4, -9), ...P(11, -4), ...P(11, 4), ...P(4, 9), ...P(-3, 9), ...P(-10, 2.5)], INK);
        g.poly([...P(-8, -1.5), ...P(-2.5, -7), ...P(-2.5, 7), ...P(-8, 1.5)], 0xffe08a);
        g.poly([...P(-1, -7.4), ...P(3.4, -7.4), ...P(9, -3), ...P(9, 3), ...P(3.4, 7.4), ...P(-1, 7.4)], 0xf0a83c);
        g.quad(x, y, a, -1.2, -7.4, 2.4, 14.8, 0xff5a3a);
        g.quad(x, y, a, 4, -2, 3, 4, 0xfff2c4);
      }
      if (t > 0) bar(g, px, py - 22, 30, 1 - t / z.d, late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    case BREATH: {
      if (!m) return;
      if (!top) {
        dark(g, px, py, 0x0a0c2e, 0.32 * k);
        for (let i = 0; i < sighs(z); i++) { const q = (t - 0.4 - i * z.v) / SIGH, x = m[5 + z.n + i * 2], y = m[6 + z.n + i * 2]; if (q < 0 || q >= 1) continue; g.disc(x, y, SIGH_R, RED, 0.12 + q * 0.22, true); g.disc(x, y, SIGH_R * q, RED, 0.18, true); g.ring(x, y, SIGH_R, 1.5, q > 0.7 && blink ? 0xffffff : 0xff5464, 0.95); }
        return;
      }
      for (let i = 0; i < z.n; i++) if (!m[5 + i]) { const [x, y] = voiceAt(z, i), v = y + Math.sin(clock * 3 + i) * 2; g.ellipse(x, y + 11, 8, 3, 0x000000, 0.3, true); g.ring(x, y, 14, 1, GOLD, 0.7 * k); note(g, x, v, [0xffe08a, 0xffb0d0, 0xa8e8ff][i % 3], k); }
      if (t < 0) return;
      // the breath itself, over the cube: it empties while it walks
      const l = clamp(m[1] / LUNGS, 0, 1), gasp = t < m[2], c = gasp ? RED : l < 0.35 ? (blink ? 0xffffff : RED) : l < 0.65 ? GOLD : SKY, W = 40, X = R(px - W / 2), Y = R(py - 34), late = z.d - t < 2;
      g.rect(X - 2, Y - 2, W + 4, 10, INK); g.rect(X - 1, Y - 1, W + 2, 8, gasp ? RED : 0xe0e8ff); g.rect(X, Y, W, 6, 0x1c2454); g.rect(X, Y, R(W * l), 6, c); g.rect(X, Y, R(W * l), 2, 0xffffff, 0.45);
      bar(g, px, py - 22, W, 1 - t / z.d, late ? (blink ? 0xffffff : RED) : GOLD);
      return;
    }
    // ---- the lesser foes' ----
    case TRAIL: {
      if (top || t < 0) return;
      // five lines of light along the way it ran, still trembling, and the notes it dropped on them
      const f = clamp((z.d + 0.2 - t) / 0.3, 0, 1), c = Math.cos(z.a), s = Math.sin(z.a), at = (u: number, v: number): [number, number] => [z.x + c * u - s * v, z.y + s * u + c * v];
      g.quad(z.x, z.y, z.a, 0, -7, z.n, 14, 0xe04828, 0.42 * f, 1, true);
      for (let i = -2; i <= 2; i++) for (let j = 0; j < 9; j++) { const q = (w: number) => i * 3 + Math.sin(clock * 22 + w * 1.4 + i) * 0.9 * f, u = (z.n * j) / 9, w = (z.n * (j + 1)) / 9; g.beam(...at(u, q(j)), ...at(w, q(j + 1)), 1.2, i ? 0xffc070 : 0xfff0c8, 0.85 * f); }
      for (let i = 0; i < Math.round(z.n / 17); i++) { const [x, y] = at(9 + i * 17, ((i * 5) % 7) - 3), h = Math.sin(clock * 12 + i * 2) * 1.5; g.disc(x, y + h, 2.6, 0xff9a48, f); g.disc(x - 0.5, y + h - 0.5, 1.5, 0xfff4cc, f); g.beam(x + 2, y + h, x + 2, y + h - 8, 1.2, 0xffd890, f); }
      return;
    }
    case WAVE: {
      if (!top) {
        if (t >= 0) return;
        const L = waveR(z, 0, 1.02), n = 8, pts = [z.x, z.y], hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
        for (let i = 0; i <= n; i++) { const a = z.a - FAN + (2 * FAN * i) / n; pts.push(z.x + Math.cos(a) * L, z.y + Math.sin(a) * L); }
        g.poly(pts, RED, 0.08 + k * 0.18, true);
        for (const s of [-FAN, FAN]) g.line(z.x, z.y, z.x + Math.cos(z.a + s) * L, z.y + Math.sin(z.a + s) * L, hot, 0.8);
        return;
      }
      if (t < 0) return;
      for (let i = 0; i < z.n; i++) {
        const Rr = waveR(z, i), f = clamp((150 - Rr) / 40, 0, 1);
        if (Rr < 12 || f <= 0) continue;
        for (const [o, w, c, q] of [[0, 5, 0xffffff, 1], [-6, 3, z.c, 0.7], [-11, 2, z.c, 0.4]] as const) {
          const n = 7, X = Rr + o; if (X < 8) continue;
          for (let j = 0; j < n; j++) { const a = z.a - FAN + (2 * FAN * j) / n, b = a + (2 * FAN) / n; g.beam(z.x + Math.cos(a) * X, z.y + Math.sin(a) * X, z.x + Math.cos(b) * X, z.y + Math.sin(b) * X, w, c, q * f); }
        }
        g.glow(z.x + Math.cos(z.a) * Rr, z.y + Math.sin(z.a) * Rr, 34, z.c, 0.6 * f);
      }
      return;
    }
    case BRAID: {
      if (!top) {
        if (t >= 0) return;
        const hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
        for (const s of [-1, 1]) { let [ax, ay] = braidAt(z, s, 0); for (let i = 1; i <= 22; i++) { const [bx, by] = braidAt(z, s, (i / 22) * BRAID_SEEN); g.beam(ax, ay, bx, by, 9, RED, 0.1 + k * 0.16); g.line(ax, ay, bx, by, hot, 0.7); [ax, ay] = [bx, by]; } }
        return;
      }
      if (t < 0 || t > z.d) return;
      for (const s of [-1, 1]) {
        for (let i = 4; i > 0; i--) { const [x, y] = braidAt(z, s, t - i * 0.03); g.disc(x, y, 4.4 - i * 0.7, s > 0 ? z.c : ROSE, 0.55 - i * 0.1); }
        const [x, y] = braidAt(z, s);
        note(g, x, y, s > 0 ? 0xc0c8ff : 0xffb0cc);
      }
      return;
    }
    case CLAP: {
      const c = Math.cos(z.a), s = Math.sin(z.a), hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
      if (!top) {
        if (t >= 0) return;
        g.quad(z.x, z.y, z.a, -CLAP_W, -CLAP_L, CLAP_W * 2, CLAP_L * 2, RED, 0.1 + k * 0.24, 1, true);
        for (const o of [-1, 1]) { g.line(z.x + c * CLAP_W * o - s * -CLAP_L, z.y + s * CLAP_W * o + c * -CLAP_L, z.x + c * CLAP_W * o - s * CLAP_L, z.y + s * CLAP_W * o + c * CLAP_L, hot, 0.9); g.line(z.x - c * CLAP_W - s * CLAP_L * o, z.y - s * CLAP_W + c * CLAP_L * o, z.x + c * CLAP_W - s * CLAP_L * o, z.y + s * CLAP_W + c * CLAP_L * o, hot, 0.9); }
        return;
      }
      // two leaves of the book, one from either side
      const q = t < 0 ? 1 - ease.inOutSine(clamp((k - 0.72) / 0.28, 0, 1)) : 0, fade = 1 - clamp(t / 0.35, 0, 1), show = clamp(k * 3, 0, 1) * fade;
      for (const o of [-1, 1]) {
        const e = (CLAP_L * 0.5 + 1 + q * 26) * o, h = 7 + (1 - q) * 8;
        g.quad(z.x, z.y, z.a, -CLAP_W - 2, e - h - 2, CLAP_W * 2 + 4, h * 2 + 4, INK, show);
        g.quad(z.x, z.y, z.a, -CLAP_W, e - h, CLAP_W * 2, h * 2, 0xe03c70, show);
        g.quad(z.x, z.y, z.a, -CLAP_W + 2, e - h + 2, CLAP_W * 2 - 4, h * 2 - 4, 0xfff4e0, show);
        for (let i = -1; i <= 1; i++) g.quad(z.x, z.y, z.a, -CLAP_W + 5, e + i * (h * 0.5) - 1, CLAP_W * 2 - 14 + i * 3, 2, 0xb8a0b8, show);
      }
      return;
    }
    case FOCUS: {
      if (!m) return;
      const [x, y] = m, still = t > -0.42, rr = SPOT + (1 - ease.inOutSine(k)) * 36;
      if (t >= 0) { if (top) g.glow(x, y, 50, LIGHT, (1 - t / 0.5) * 1.2); return; }
      if (!top) { g.disc(x, y, rr, still ? RED : 0xfff0b0, still ? 0.3 : 0.1 + k * 0.12, true); return; }
      // light through a glass: it draws together to a point
      g.ring(x, y, rr, 2, still ? (blink ? 0xffffff : 0xff5464) : z.c, 0.95);
      for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6 + clock * 1.4, L = rr + 7; g.line(x + Math.cos(a) * L, y + Math.sin(a) * L, x + Math.cos(a) * (rr - 5), y + Math.sin(a) * (rr - 5), still ? 0xff5464 : 0xffffff, 0.9); }
      return;
    }
    case GALE: {
      const c = Math.cos(z.a), s = Math.sin(z.a);
      if (!top) {
        if (t < 0) { band(g, z.x, z.y, z.a, 0, z.n, BLOW, k, blink); for (let i = 0; i < 3; i++) { const q = ((i / 3 + clock * 1.2) % 1) * (z.n - 16) + 4; g.tri(z.x + c * (q + 9), z.y + s * (q + 9), z.x + c * q - s * 7, z.y + s * q + c * 7, z.x + c * q + s * 7, z.y + s * q - c * 7, 0xff5464, 0.3 + k * 0.4); } }
        return;
      }
      if (t < 0 || t > z.d + 0.2) return;
      const f = clamp(t / 0.1, 0, 1) * clamp((z.d + 0.2 - t) / 0.25, 0, 1);
      g.quad(z.x, z.y, z.a, 0, -BLOW, z.n, BLOW * 2, z.c, 0.26 * f, 1, true);
      for (let i = 0; i < 9; i++) { const q = (i * 0.37 + clock * 2.6) % 1, o = ((i * 5) % 9) * 3 - 12, L = 26; g.quad(z.x, z.y, z.a, q * (z.n - L), o - 1, L, 2, i & 1 ? 0xffffff : LIGHT, 0.85 * f * Math.sin(q * Math.PI)); }
    }
  }
}
/** which way the cube last walked (the drawing knows only where it stands) */
let lastWay = 0;
export const setWay = (a: number) => { lastWay = a; };
