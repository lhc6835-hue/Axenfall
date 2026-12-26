// What the pinball palace's foes and bosses look like: lamps, steel, rubber and gilt in flat shapes.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { crack, paint, pulse, shown, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { stance } from './kingsArt';
import { AWAKE } from './kings';
import { CHERRY, GILT, REACH, TINT, pinWind, sprung, thrown } from './pinballers';
import { SIGN_HUE, drawSign } from './tricks';

const INK = 0x0c0812;
/** pips of a die, on a three by three grid */
const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]]];

// ---------------- the lesser foes ----------------
export function drawPinball(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const wink = k > 0 && Math.sin(time * 30) > 0.3, f = r / e.spec.r, col = (c: number) => shown(wink ? mix(c, 0xffffff, 0.5) : c, look);
  const a = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk, ca = Math.cos(a), sa = Math.sin(a), live = e.state === 'strike';
  const q = (rot: number, u: number, v: number, w: number, h: number, c: number) => g.quad(x, y, rot, u * f, v * f, w * f, h * f, c);
  switch (e.type) {
    case 'marble': {
      // glass with a twist of colour in it that turns as it rolls
      const roll = e.bob * 0.35 + (live ? time * 16 : 0), tw = [0xff5a74, 0x5ae0ff, 0xffd24a][e.id % 3], b = -k * 3;
      const X = x + ca * b, Y = y + sa * b;
      g.disc(X, Y, r + 1.6, look.outline);
      g.disc(X, Y, r, col(0x8a94b8));
      g.disc(X - 0.6, Y - 0.6, r - 1.2, col(TINT.marble));
      for (const s of [-1, 0, 1]) g.quad(X, Y, roll, s * 2.6 * f - 0.8, -(r - 1.8 - Math.abs(s) * 1.2), 1.8 * f, (r - 1.8 - Math.abs(s) * 1.2) * 2, col(s ? mix(tw, 0xffffff, 0.35) : tw));
      g.rect(Math.round(X - r * 0.55), Math.round(Y - r * 0.6), 2, 2, 0xffffff);
      break;
    }
    case 'flipper': {
      // a bat on a pivot: drawn back while it winds up, then right through
      const s = Math.sin(e.face - e.atk) < 0 ? 1 : -1, sw = live ? -1.15 + 2.3 * ease.outCubic(clamp(e.t / 0.1, 0, 1)) : e.state === 'windup' ? -1.15 : 0.5 + Math.sin(e.bob * 0.3) * 0.12;
      const rot = e.state === 'chase' || e.state === 'recover' ? a + sw : e.atk + sw * s, c = Math.cos(rot), n = Math.sin(rot), L = (live ? 32 : 17) * f;
      if (live && e.t < 0.16) for (let i = 1; i < 6; i++) { const z = rot - i * 0.16 * s; g.line(x + Math.cos(z) * 12, y + Math.sin(z) * 12, x + Math.cos(z) * L, y + Math.sin(z) * L, 0xffffff, 0.6 - i * 0.1); }
      for (const o of [1.6, 0]) {
        const w0 = 7 * f + o, w1 = 3.4 * f + o, h = o ? look.outline : col(TINT.flipper);
        g.poly([x - n * w0, y + c * w0, x + n * w0, y - c * w0, x + c * L + n * w1, y + n * L - c * w1, x + c * L - n * w1, y + n * L + c * w1], h);
        g.disc(x, y, w0, h);
        g.disc(x + c * L, y + n * L, w1, h);
      }
      g.line(x + c * 5 + n * 1, y + n * 5 - c * 1, x + c * (L - 2) + n * 1, y + n * (L - 2) - c * 1, col(0xffd8c8));
      g.disc(x, y, 4 * f, look.outline);
      q(TAU / 8, -2, -2, 4, 4, shown(0xffffff, look));
      break;
    }
    case 'popper': {
      // a bumper: a skirt of alternating wedges under a lit cap
      const c = TINT.popper, up = live ? 3 * (1 - clamp(e.t / 0.2, 0, 1)) : -k * 1.4, R = r + up;
      if (k > 0 || live) g.glow(x, y, 34, c, live ? 0.9 : k * 0.6);
      g.disc(x, y, R + 1.6, look.outline);
      g.disc(x, y, R, col(0xe04a5a));
      for (let i = 0; i < 6; i++) { const w = (i * TAU) / 6 + e.bob * 0.04; g.tri(x, y, x + Math.cos(w - 0.26) * R, y + Math.sin(w - 0.26) * R, x + Math.cos(w + 0.26) * R, y + Math.sin(w + 0.26) * R, col(0xfff0dc)); }
      g.ring(x, y, R, 1, shown(mix(c, 0xffffff, 0.3), look));
      q(TAU / 8, -5.4, -5.4, 10.8, 10.8, look.outline);
      q(TAU / 8, -4.4, -4.4, 8.8, 8.8, shown(k > 0.6 && wink ? 0xffffff : c, look));
      q(TAU / 8, -4.4, -4.4, 8.8, 2, shown(0xfff4c0, look));
      break;
    }
    case 'spring': {
      // a boxed coil with a square fist: out and back
      const c = TINT.spring, out = sprung(e) * REACH, head = 9 * f + out - k * 4, n = 5;
      for (const o of [1, 0]) for (let i = 0; i < n; i++) {
        const u0 = (head * i) / n, u1 = (head * (i + 1)) / n, v = (i & 1 ? 1 : -1) * 4 * f;
        g.beam(x + ca * u0 - sa * v, y + sa * u0 + ca * v, x + ca * u1 + sa * v, y + sa * u1 - ca * v, o ? 5 : 2.4, o ? look.outline : shown(i & 1 ? 0xffffff : mix(c, 0x103020, 0.2), look));
      }
      q(a, -8.5, -8, 11, 16, look.outline);
      q(a, -7.5, -7, 9, 14, col(mix(c, 0x0a2a2a, 0.45)));
      q(a, -7.5, -7, 2, 14, col(c));
      const X = x + ca * head, Y = y + sa * head, w = (p: number, C: number) => g.quad(X, Y, a, -4.5 * f - p, -6.5 * f - p, 10 * f + p * 2, 13 * f + p * 2, C);
      w(1.5, look.outline);
      w(0, col(c));
      g.quad(X, Y, a, 2.5 * f, -6.5 * f, 3 * f, 13 * f, shown(0xffffff, look));
      break;
    }
    case 'dicer': {
      // a die; it tumbles over its corner, and shows what it has thrown
      const n = e.state === 'windup' && e.t < 0.22 ? 1 + (Math.floor(time * 22) % 3) : e.state === 'windup' || live ? thrown(e) : 1 + (Math.floor(e.bob * 0.12 + e.id) % 3);
      const T = 0.3, u = live ? clamp((e.t % T) / (T * 0.7), 0, 1) : clamp(((e.bob * 0.12) % 1) * 3, 0, 1), rot = ease.outCubic(u) * (TAU / 4), hop = Math.sin(u * Math.PI) * (live ? 9 : 2), Y = y - hop;
      const b = (h: number, C: number) => g.quad(x, Y, rot, -h * f, -h * f, h * 2 * f, h * 2 * f, C);
      b(10.5, look.outline);
      b(9, col(0xb89ac0));
      g.quad(x, Y, rot, -9 * f, -9 * f, 17 * f, 17 * f, col(TINT.dicer));
      for (const [i, j] of PIPS[n]) g.quad(x, Y, rot, (i * 5 - 1.8) * f, (j * 5 - 1.8) * f, 3.6 * f, 3.6 * f, shown(n === 3 ? 0xe0304a : 0x3a1a4a, look));
      break;
    }
    case 'coiner': {
      // a stack of coins; the top one is flicked away
      const c = TINT.coiner, n = 4;
      for (let i = 0; i < n; i++) {
        const v = 8 - i * 5, w = 10 - (i === 3 ? 0 : (i & 1)), up = i === 3 && k > 0 ? k * 5 : 0;
        q(0, -w - 1.5, v - 3.5 - up, w * 2 + 3, 7, look.outline);
        q(0, -w, v - 2 - up, w * 2, 4, col(i & 1 ? mix(c, 0xffffff, 0.35) : c));
        q(0, -w, v + 1 - up, w * 2, 1, col(mix(c, 0x6a2000, 0.5)));
        for (const s of [-6, -2, 2, 6]) q(0, s - 0.5, v - 2 - up, 1, 3, col(mix(c, 0x6a2000, 0.35)));
      }
      if (k > 0) g.glow(x, y - 8, 24, c, k * 0.6);
    }
  }
}

// ---------------- the bosses ----------------
const waking = (e: Enemy) => (e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0);

/** 1. Chrome: a great bumper. A steel band, a skirt of lamps lit in turn, and a many-pointed star of enamel on top */
export const chrome: Body = (g, e, { x, y, r, time }, look, hurt) => {
  const k = pinWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 7 : 4), live = e.state === 'strike';
  const hue = woke ? 0xff9a3a : CHERRY, R = r + 4 + beat + k * 2 + wake * 4, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.2), Y = Math.round(y), N = 12, turn = time * (woke ? 0.5 : 0.28), step = Math.floor(time * (live ? 16 : 9));
  g.glow(x, y, r * 2.8, hue, 0.2 + beat * 0.08 + k * 0.35 + wake * 0.5);
  const pts = 8, sa = (TAU / pts) / 2;
  solid(g, X, Y, R + 3, 0, look, (u, v) => {
    const d = Math.hypot(u, v);
    if (d > R) return d < R + 1.8 ? paint(look.outline) : false;
    const a = Math.atan2(v, u);
    if (d > R - 4) {
      // the steel band: broad flat glints that stay put
      if (d < R - 3) return paint(0x3a3c5c);
      const q = Math.sin(a * 2 + 0.9) + 0.4 * Math.sin(a * 5 + 1);
      return paint(q > 0.75 ? 0xffffff : q > 0 ? 0xc4cce4 : 0x7a84ac);
    }
    const b = u * Math.cos(turn) + v * Math.sin(turn), c = v * Math.cos(turn) - u * Math.sin(turn);
    // the star: two rows of points, every point split light and dark down its middle
    const t = Math.atan2(c, b), i = Math.round(t / (sa * 2)), o = Math.abs(t - i * sa * 2) / sa, tip = R * 0.66, inn = R * 0.33, edge = tip - (tip - inn) * o;
    if (d < edge) {
      if (crack(u, v, hurt)) return paint(0xffffff, 0.2, hue);
      if (d < R * 0.2) return paint(Math.abs(b) + Math.abs(c) < R * 0.15 ? (k > 0.6 && Math.sin(time * 40) > 0 ? 0xffffff : 0xffe890) : 0x5a1430, 0.3 + k * 0.4, hue);
      return t - i * sa * 2 > 0 ? paint(mix(hue, 0xffffff, 0.42)) : paint(hue);
    }
    if (d < edge + 1.4) return paint(0x3a0c24);
    if (crack(u + 13, v, hurt)) return paint(0xffffff, 0.2, hue);
    // lamps in the skirt
    const l = Math.round((a / TAU) * N), la = (l * TAU) / N, dl = Math.hypot(u - Math.cos(la) * R * 0.76, v - Math.sin(la) * R * 0.76), on = (((l + step) % 4) + 4) % 4 === 0 || k > 0.6;
    if (dl < 2.4) return on ? paint(0xfff4c0, 0.5, 0xffd070) : paint(woke ? 0xc84a20 : 0x8a4060);
    return paint(d > R * 0.86 || dl < 3.6 ? 0x2a1030 : woke ? 0x6a1c20 : 0x4a1840);
  });
  // steel balls on the same table, going round it
  const n = woke ? 6 : 3;
  for (let i = 0; i < n; i++) {
    const a = -time * (woke ? 1.5 : 1.1) + (i * TAU) / n, o = R + 10 + k * 4 + wake * 16, cx = x + Math.cos(a) * o, cy = y + Math.sin(a) * o, s = i % 2 && woke ? 3.4 : 4.6;
    g.disc(cx, cy, s + 1.5, look.outline);
    g.disc(cx, cy, s, shown(0x8a94b8, look));
    g.disc(cx - 0.6, cy - 0.6, s - 1.1, shown(i % 2 && woke ? 0xffc070 : 0xdce4f8, look));
    g.rect(Math.round(cx - s * 0.5), Math.round(cy - s * 0.5), 2, 1, 0xffffff);
  }
  stance(g, e, x, y, r + 30);
};

/** 2. Jackpot: a gilded cabinet with three reels, bulbs running round its frame, and coins going round it */
export const jackpot: Body = (g, e, { x, y, r, time }, look, hurt) => {
  const k = pinWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 7 : 4), live = e.state === 'strike';
  const W = Math.round(r * 1.28 + k * 1.5 + wake * 3), H = Math.round(r * 1.08 + k * 1.5 + wake * 3), hue = GILT, felt = woke ? 0x8a1238 : 0x3a1a6a, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.2), Y = Math.round(y), step = Math.floor(time * (live || k ? 16 : 8));
  g.glow(x, y, r * 3, woke ? 0xff7a4a : hue, 0.2 + beat * 0.08 + k * 0.35 + wake * 0.5);
  // the cabinet: a frame cut at its corners, stepped once above and once below
  solid(g, X, Y, W + H, 0, look, (u, v) => {
    const au = Math.abs(u), av = Math.abs(v), top = av > H, w = top ? W * 0.56 : W, h = top ? H + 6 : H, d = Math.min(w - au, h - av, top ? 99 : (W + H - 6 - au - av) * 0.707);
    if (d < 0) {
      // (the outline follows the steps)
      const e1 = Math.min(W + 1.8 - au, H + 1.8 - av, (W + H - 3.5 - au - av) * 0.707), e2 = Math.min(W * 0.56 + 1.8 - au, H + 7.8 - av);
      return Math.max(e1, e2) > 0 ? paint(look.outline) : false;
    }
    if (crack(u, v, hurt)) return paint(0xffffff, 0.2, hue);
    if (top) return d < 1 ? paint(0xfff0b0) : paint(au < 3 ? (k > 0.5 && Math.sin(time * 40) > 0 ? 0xffffff : woke ? 0xff5a4a : 0x5ae0ff) : mix(hue, 0x8a3a00, au > W * 0.4 ? 0.35 : 0.1), au < 3 ? 0.4 : 0, 0x5ae0ff);
    if (d < 1) return paint(0xfff0b0, 0.06, hue);
    if (d < 5.5) {
      // bulbs along the frame, chasing one another
      const side = H - av < W - au, s = side ? u * Math.sign(v || 1) : -v * Math.sign(u || 1) + W + H, q = (((s + 200) % 6) + 6) % 6, n = Math.floor((s + 200) / 6);
      if (d > 1.6 && d < 4.6 && q > 1.4 && q < 4.6) return (((n + step) % 3) + 3) % 3 === 0 || k > 0.7 ? paint(0xfffbe0, 0.5, 0xffd070) : paint(woke ? 0xd8442a : 0xb0602a);
      return paint(mix(hue, 0x6a2a00, 0.3));
    }
    return paint(d < 6.5 ? 0x4a1c10 : felt);
  });
  // the reels
  const bw = Math.floor((W * 2 - 16) / 3), sp = bw + 1, roll = live ? 13 : k > 0 ? 9 : 0;
  for (let i = 0; i < 3; i++) {
    const cx = X + (i - 1) * sp, hh = Math.round(H * 0.5), v = roll ? time * roll + i * 0.7 : Math.floor(time * 0.45 + i / 3), s = ((Math.floor(v) % 3) + 3) % 3, dy = roll ? Math.round(((v % 1) - 0.5) * 9) : 0, bx = cx - (bw >> 1);
    g.rect(bx - 1, Y - hh - 1, bw + 2, hh * 2 + 2, look.outline);
    g.rect(bx, Y - hh, bw, hh * 2, shown(0xfff6e2, look));
    g.rect(bx, Y - hh, bw, 2, shown(0xc8a890, look));
    g.rect(bx, Y + hh - 2, bw, 2, shown(0xc8a890, look));
    drawSign(g, cx + 0.5, Y + dy, woke && !roll ? 0 : s, 1.6 > 1 && bw >= 13 ? 2 : 1, shown(mix(SIGN_HUE[woke && !roll ? 0 : s], 0x200010, 0.25), look));
  }
  // coins on the same table, turning over as they go
  const n = woke ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const a = time * (woke ? 1.3 : 0.9) + (i * TAU) / n, o = 14 + k * 4 + wake * 16, cx = x + Math.cos(a) * (W + o), cy = y + Math.sin(a) * (H + o + 2), w = Math.max(0.16, Math.abs(Math.cos(time * 3.2 + i * 1.1)));
    g.ellipse(cx, cy, 4.4 * w + 1.5, 5.9, look.outline);
    g.ellipse(cx, cy, 4.4 * w, 4.4, shown(woke && i & 1 ? 0xff7a5a : hue, look));
    if (w > 0.5) g.quad(cx, cy, TAU / 8, -1.4, -1.4, 2.8, 2.8, shown(0x9a4a10, look));
  }
  void INK;
  stance(g, e, x, y, r + 34);
};
