// What the foes and bosses of heaven's gate look like: marble, gilt and stained glass in flat shapes.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { crack, paint, pulse, shown, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { FULL, HUE, SWINGS, SWING_T, TINT, heavenWind, owed } from './heavens';
import { stance } from './kingsArt';
import { AWAKE } from './kings';

const GILT = 0xffcf6a, Q = Math.PI / 2;

// ---------------- the lesser foes ----------------
export function drawHeaven(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const wink = k > 0 && Math.sin(time * 30) > 0.3, f = r / e.spec.r, col = (c: number) => shown(wink ? mix(c, 0xffffff, 0.5) : c, look);
  const a = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk, live = e.state === 'strike';
  const q = (rot: number, u: number, v: number, w: number, h: number, c: number, X = x, Y = y) => g.quad(X, Y, rot, u * f, v * f, w * f, h * f, c);
  switch (e.type) {
    case 'mote': {
      // a spark in a square of light: it folds up small before it dives
      const rot = e.bob * 0.25, s = 1 - k * 0.25, c = TINT.mote;
      g.glow(x, y, 20, c, 0.55 + k * 0.4);
      if (live) for (let i = 1; i < 4; i++) g.quad(x - Math.cos(a) * i * 7, y - Math.sin(a) * i * 7, a, -4 + i, -4 + i, 8 - i * 2, 8 - i * 2, c, 0.6 - i * 0.14);
      q(rot, -5.6 * s, -5.6 * s, 11.2 * s, 11.2 * s, look.outline);
      q(rot, -4.4 * s, -4.4 * s, 8.8 * s, 8.8 * s, col(0xf0b848));
      q(rot + TAU / 8, -4.4 * s, -4.4 * s, 8.8 * s, 8.8 * s, col(c));
      q(rot, -2 * s, -2 * s, 4 * s, 4 * s, shown(0xffffff, look));
      break;
    }
    case 'plume': {
      // a quill: it lies across its fall and rocks from side to side
      const rock = live ? Math.cos((e.t / SWING_T) * Math.PI) * 0.7 * (Math.sin(e.face) >= 0 ? 1 : -1) : Math.sin(e.bob * 0.35) * 0.25, w = a + rock, u = Math.cos(w), v = Math.sin(w), s = 1.02 * f;
      const P = (m: number, o: number) => [x + (u * m - v * o) * s, y + (v * m + u * o) * s];
      if (live && e.t < SWINGS * SWING_T) g.glow(x, y, 20, 0xffffff, 0.4);
      g.poly([...P(-11, 0), ...P(-7, -6.5), ...P(4, -6.2), ...P(13, 0), ...P(4, 6.2), ...P(-7, 6.5)], look.outline);
      g.poly([...P(-9, 0), ...P(-6, -5), ...P(4, -4.7), ...P(11, 0)], col(0xffffff));
      g.poly([...P(-9, 0), ...P(11, 0), ...P(4, 4.7), ...P(-6, 5)], col(0xa8bcf4));
      for (const m of [-4, 0.5, 5]) g.beam(...(P(m, 0) as [number, number]), ...(P(m - 3, 4.2) as [number, number]), 1, shown(0x6a86d8, look));
      g.beam(...(P(-14, 0) as [number, number]), ...(P(9, 0) as [number, number]), 1.6, shown(GILT, look));
      break;
    }
    case 'halo': {
      // a ring of eight plates round a green cross
      const c = TINT.halo, t0 = e.bob * 0.08, o = 8 * f + (live ? 3 * (1 - clamp(e.t / 0.3, 0, 1)) : k * 1.5);
      g.glow(x, y, 26, c, 0.35 + k * 0.5 + (live ? 0.4 : 0));
      for (const p of [1, 0]) for (let i = 0; i < 8; i++) { const w = t0 + (i * TAU) / 8, X = x + Math.cos(w) * o, Y = y + Math.sin(w) * o; g.quad(X, Y, w, -2 - p * 1.4, -2.8 - p * 1.4, 4 + p * 2.8, 5.6 + p * 2.8, p ? look.outline : col(i & 1 ? GILT : 0xfff4d8)); }
      for (const p of [1, 0]) for (const w of [0, Q]) q(w, -5 - p * 1.3, -1.8 - p * 1.3, 10 + p * 2.6, 3.6 + p * 2.6, p ? look.outline : col(c));
      q(0, -1.8, -1.8, 3.6, 3.6, shown(0xffffff, look));
      break;
    }
    case 'hymn': {
      // a small lyre of gold: the strings shiver as it sings
      const c = TINT.hymn, hum = live || k > 0 ? Math.sin(time * 70) * 0.8 : 0;
      if (k > 0) g.glow(x, y - 2, 30, c, k * 0.7);
      for (const p of [1.4, 0]) {
        const C = p ? look.outline : col(GILT);
        q(0, -8 - p, -8 - p, 3.4 + p * 2, 13 + p * 2, C);
        q(0, 4.6 - p, -8 - p, 3.4 + p * 2, 13 + p * 2, C);
        q(0, -10 - p, -8.6 - p, 5 + p * 2, 3 + p * 2, C);
        q(0, 5 - p, -8.6 - p, 5 + p * 2, 3 + p * 2, C);
        q(0, -6.5 - p, 3.5 - p, 13 + p * 2, 5 + p * 2, C);
      }
      q(0, -4.6, -8, 9.2, 11.5, look.outline);
      q(0, -4.6, -7, 9.2, 1.6, shown(0xfff0c0, look));
      for (let i = -1; i <= 1; i++) q(0, i * 2.6 - 0.5 + hum * (i & 1 ? 1 : -1), -5.4, 1, 9, shown(k > 0 ? 0xffffff : c, look));
      q(0, -3, 5, 6, 2, shown(c, look));
      break;
    }
    case 'ray': {
      // four gilt wedges about a white square; the one that will fire draws back
      const c = TINT.ray, rot = e.state === 'chase' ? Math.round(a / Q) * Q : a;
      g.glow(x, y, 24, c, 0.35 + k * 0.7);
      for (const p of [1, 0]) for (let i = 0; i < 4; i++) {
        const w = rot + i * Q, u = Math.cos(w), v = Math.sin(w), out = (i === 0 || e.elite ? -k * 2.4 + (live ? 4 : 0) : 0) * f, P = (m: number, o: number) => [x + u * (m * f + out) - v * o * f, y + v * (m * f + out) + u * o * f];
        g.poly(p ? [...P(2, -6.4), ...P(8, -5.6), ...P(12.5, 0), ...P(8, 5.6), ...P(2, 6.4)] : [...P(3.4, -4.6), ...P(7.4, -4), ...P(10.4, 0), ...P(7.4, 4), ...P(3.4, 4.6)], p ? look.outline : col(i ? 0xe09a34 : c));
        if (!p) g.poly([...P(3.4, -4.6), ...P(7.4, -4), ...P(10.4, 0), ...P(3.4, 0)], col(i ? c : 0xfff0c0));
      }
      q(TAU / 8, -4, -4, 8, 8, look.outline);
      q(TAU / 8, -2.8, -2.8, 5.6, 5.6, shown(0xffffff, look));
      break;
    }
    case 'keystone': {
      // the wedge that locks an arch: marble, bound in gold
      const lift = live ? 5 * (1 - clamp(e.t / 0.2, 0, 1)) : k * 5, Y = y - lift, P = (w0: number, w1: number, h0: number, h1: number) => [x - w0 * f, Y + h0 * f, x + w0 * f, Y + h0 * f, x + w1 * f, Y + h1 * f, x - w1 * f, Y + h1 * f];
      if (lift > 1) g.disc(x, y + r - 1, r * 0.8, 0x000000, 0.25, true);
      g.poly(P(14.8, 10, -11.6, 12.4), look.outline);
      g.poly(P(13, 8.6, -10, 10.8), col(0x8c9cdc));
      g.poly([x - 13 * f, Y - 10 * f, x + 10.5 * f, Y - 10 * f, x + 6.4 * f, Y + 10.8 * f, x - 8.6 * f, Y + 10.8 * f], col(0xe6ecff));
      g.poly(P(13, 12.3, -10, -7), col(GILT));
      g.poly(P(9.4, 8.6, 7, 10.8), col(GILT));
      q(TAU / 8, -4.4, -4.4, 8.8, 8.8, look.outline, x, Y);
      q(TAU / 8, -3.2, -3.2, 6.4, 6.4, shown(k > 0.6 && wink ? 0xffffff : 0x6ab0ff, look), x, Y);
      q(TAU / 8, -3.2, -3.2, 6.4, 2, shown(0xe0f4ff, look), x, Y);
    }
  }
}

// ---------------- the bosses ----------------
const waking = (e: Enemy) => (e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0);

/** the coat of light: eight plates round the body, shut while it acts, flung wide and dull while it stands open. The cuts it has
 *  taken in glow in its lamps */
function coat(g: Gfx, e: Enemy, x: number, y: number, o: number, time: number, look: Look) {
  const hue = HUE[e.type as 'porta'], open = e.opened, back = e.state === 'recover' && !e.scene() ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0;
  const away = open ? 1 - ease.outCubic(back) : 0, n = 8, spin = time * (e.phase ? 0.5 : 0.3), debt = owed(e), beat = pulse(time, 6);
  if (away > 0.98) {
    // nothing left of it: a ring that says now
    g.ring(x, y, o + 2 + beat * 3, 2, 0x8affc0, 0.5 + beat * 0.4);
    return;
  }
  for (const p of [1, 0]) for (let i = 0; i < n; i++) {
    const w = spin + (i * TAU) / n, R = o + away * 30, X = x + Math.cos(w) * R, Y = y + Math.sin(w) * R, half = o * 0.33 * (1 - away * 0.6);
    g.quad(X, Y, w, -2 - p * 1.4, -half - p * 1.4, 4 + p * 2.8, half * 2 + p * 2.8, p ? look.outline : shown(i & 1 ? hue : 0xffffff, look), 1 - away * 0.7);
  }
  if (away > 0) return;
  g.ring(x, y, o - 3, 1, hue, 0.35 + beat * 0.25);
  for (let i = 0; i < FULL; i++) {
    const w = -Q + ((i - (FULL - 1) / 2) * TAU) / 14, X = x + Math.cos(w) * (o + 8), Y = y + Math.sin(w) * (o + 8), lit = i < debt;
    if (!debt) break;
    g.quad(X, Y, w + TAU / 8, -3.4, -3.4, 6.8, 6.8, look.outline);
    g.quad(X, Y, w + TAU / 8, -2.2, -2.2, 4.4, 4.4, lit ? (debt >= 3 && Math.sin(time * 16) > 0 ? 0xffffff : 0xff5a5a) : 0x4a3a5a);
    if (lit) g.glow(X, Y, 11, 0xff5a5a, 0.6);
  }
}

/** 1. Porta: the gate itself. Courses of marble bound in gold, and an arch in the middle full of light */
export const porta: Body = (g, e, { x, y, r, time }, look, hurt) => {
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const W = Math.round(r * 0.94), H = Math.round(r * 1.02), X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y), hue = woke ? 0xff9ab8 : HUE.porta;
  const aw = Math.round(W * 0.46), base = H - 5, spring = -Math.round(H * 0.12), wide = clamp((live ? 1 : k) + wake, 0, 1);
  g.glow(x, y, r * 3, hue, (open ? 0.12 : 0.26) + beat * 0.08 + k * 0.4 + wake * 0.5);
  coat(g, e, x, y, r + 16 + k * 3, time, look);
  solid(g, X, Y, (W + H) * 0.95, 0, look, (u, v) => {
    const au = Math.abs(u), av = Math.abs(v), sill = v > H - 5, cap = v < -H + 7, w = sill || cap ? W + 3 : W, d = Math.min(w - au, H - av);
    if (d < 0) return Math.min(w + 1.8 - au, H + 1.8 - av) > 0 ? paint(look.outline) : false;
    // the arch: a doorway under a half circle, with steps of light inside it
    const e0 = v > spring ? au - aw : Math.hypot(u, v - spring) - aw;
    if (v < base && e0 < 3.2) {
      if (e0 > 0) return e0 < 1 ? paint(0x8a5a1c) : paint(e0 > 2.4 ? 0xfff0b8 : GILT, 0.1, hue);
      if (e0 > -1) return paint(0x5a3410);
      if (open) return paint((Math.floor(v / 4) & 1) ? 0x2a2c60 : 0x20224e);
      const s = Math.floor((-e0 + time * (live ? 16 : 6)) / 3), core = -e0 > aw * 0.55;
      // two leaves that swing wide as it acts
      if (!core || wide > 0.4) return paint((s & 1) ? 0xffffff : mix(hue, 0xffffff, 0.5), 0.5 + k * 0.5, hue);
      return paint(au < 0.6 ? 0xc8964a : mix(hue, 0xffffff, 0.7), 0.4, hue);
    }
    if (crack(u, v, hurt)) return paint(hue, 0.3, hue);
    if (cap) return paint(v < -H + 1 ? 0xfff6d8 : v < -H + 5 ? GILT : 0x9a6a2a);
    if (sill) return paint(v < H - 4 ? 0xfff6d8 : GILT);
    // courses of stone, every other one set off
    const row = Math.floor((v + H) / 7), jx = (((u + 100 + (row & 1) * 6) % 12) + 12) % 12, jy = (((v + H) % 7) + 7) % 7;
    if (jy < 1 || jx < 1) return paint(woke ? 0xb890c0 : 0x98a6dc);
    if (d < 1) return paint(0xffffff);
    return paint(jy < 2 ? 0xffffff : (row * 5 + Math.floor((u + 100 + (row & 1) * 6) / 12) * 3) % 4 === 0 ? (woke ? 0xf0d4ec : 0xd4ddff) : 0xeef2ff);
  });
  // a small lamp set in the crown of the arch
  const ly = Y + spring - aw - 5;
  g.quad(X, ly, TAU / 8, -3.6, -3.6, 7.2, 7.2, look.outline);
  g.quad(X, ly, TAU / 8, -2.6, -2.6, 5.2, 5.2, shown(open ? 0x5a5a88 : k > 0.6 && Math.sin(time * 40) > 0 ? 0xffffff : hue, look));
  stance(g, e, x, y, r + 40);
};

/** 2. Aureola: a rose window. A gilt band, a ring of glass petals lit in turn, and a many-pointed star of white in the middle */
export const aureola: Body = (g, e, { x, y, r, time }, look, hurt) => {
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const R = r + 4 + beat * 0.8 + k * 2 + wake * 4, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y), N = 12, turn = time * (woke ? 0.34 : 0.2), hue = woke ? 0xffb070 : HUE.aureola;
  const GLASS = woke ? [0xff6a8a, 0xffa84a, 0xff8ad0] : [0x5a9cff, 0xffb84a, 0xff8ab4], step = Math.floor(time * (live ? 12 : 5));
  g.glow(x, y, r * 3, hue, (open ? 0.12 : 0.28) + beat * 0.08 + k * 0.4 + wake * 0.5);
  coat(g, e, x, y, R + 13 + k * 3, time, look);
  solid(g, X, Y, R + 5, 0, look, (u, v) => {
    const d = Math.hypot(u, v), a = Math.atan2(v, u) - turn, i = Math.round((a / TAU) * N), off = a - (i * TAU) / N, id = ((i % N) + N) % N;
    // the band, with a square boss at the head of every petal
    const knob = Math.max(Math.abs(d * Math.cos(off) - R - 0.5), Math.abs(d * Math.sin(off)));
    if (knob < 2.4) return paint(knob < 1.4 ? 0xffffff : GILT, 0.1, hue);
    if (d > R) return d < R + 1.8 || knob < 4 ? paint(look.outline) : false;
    if (d > R - 5) return paint(d > R - 1 ? 0xfff6d8 : d > R - 4 ? GILT : 0x9a6420);
    if (crack(u, v, hurt)) return paint(0xffffff, 0.2, hue);
    // the star
    const b = -turn * 1.6, sa = Math.atan2(v, u) - b, si = Math.round((sa / TAU) * 8), so = Math.abs(sa - (si * TAU) / 8) / (TAU / 16), edge = R * 0.44 - R * 0.2 * so;
    if (d < edge) return paint(sa - (si * TAU) / 8 > 0 ? 0xffffff : woke ? 0xffd8b8 : 0xe0e6ff, open ? 0 : 0.25 + k * 0.5, hue);
    if (d < edge + 1.6) return paint(0x6a4418);
    // the petals: glass between leads
    const pr = (d - R * 0.62) / (R * 0.24), pw = (d * Math.sin(off)) / (R * 0.16), inP = pr * pr + pw * pw;
    if (inP < 1) {
      const c = GLASS[id % 3], on = !open && ((id + step) % 4 === 0 || k > 0.6);
      return paint(on ? mix(c, 0xffffff, 0.6) : off > 0 ? c : mix(c, 0xffffff, 0.25), on ? 0.4 : 0.05, c);
    }
    if (inP < 1.4) return paint(0xffe4a0);
    // small lights between the petals
    const m = ((a / TAU) * N + 0.5) % 1, mo = (m < 0 ? m + 1 : m) * (TAU / N) - 0, h = Math.hypot(d - R * 0.76, d * Math.sin(Math.min(mo, TAU / N - mo)));
    if (h < 1.7) return paint(0xffffff, 0.1, hue);
    return paint(woke ? 0x5a1c3c : 0x26346e);
  });
  stance(g, e, x, y, r + 42);
};
