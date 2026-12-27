// The choir of light: wax, gilt, glass and organ metal, cut in flat shapes.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { crack, paint, pulse, solid, type Body, type Look } from './boss';
import { SUNG } from './choir';
import type { Enemy } from './enemies';
import { HUE, heavenWind } from './heavens';
import { DEEP, GILT, INK, LEAD, NOW, PALE, heart, nimbus, smooth, struck, waking } from './heavensArt';
import { stance } from './kingsArt';

const wrap = (v: number, m: number) => ((v % m) + m) % m;
/** the seven colours a ray falls into */
export const BOW = [0xff6a7a, 0xff9a5a, 0xffdc6a, 0x7af0a0, 0x6ae0ff, 0x6a9aff, 0xb07aff];

// ---------------- the lesser foes ----------------
export function drawChoir(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const wink = k > 0 && Math.sin(time * 30) > 0.3, f = r / e.spec.r, X = Math.round(x), Y = Math.round(y), live = e.state === 'strike', spent = e.state === 'recover';
  const a = e.state === 'chase' || spent ? e.face : e.atk;
  const body = (R: number, rot: number, at: (u: number, v: number) => number, light = 0, lc = 0xffffff) =>
    solid(g, X, Y, R * f + 2, rot, look, (u, v) => {
      const c = at(u / f, v / f);
      return c < 0 ? false : c === INK ? paint(look.outline) : paint(wink ? mix(c, 0xffffff, 0.45) : c, light + k * 0.25, lc);
    });
  /** the outline of a shape that only knows its own inside */
  const inked = (at: (u: number, v: number) => number) => (u: number, v: number) => { const c = at(u, v); return c >= 0 ? c : at(u - 1.3, v) >= 0 || at(u + 1.3, v) >= 0 || at(u, v - 1.3) >= 0 || at(u, v + 1.3) >= 0 ? INK : -1; };
  switch (e.type) {
    case 'taper': {
      // a candle in a gilt dish; its flame leans back as it runs
      const c = SUNG.taper, lean = live ? -Math.cos(a) * 0.5 : Math.sin(e.bob * 0.3) * 0.16, tall = 9.5 + k * 4 + (live ? 2 : 0) + Math.sin(time * 17 + e.id) * 0.7, dim = spent ? 0.7 : 1;
      g.glow(x, y - 9, 24 + k * 10, c, 0.5 + k * 0.5);
      if (live) for (let i = 1; i < 4; i++) g.disc(x - Math.cos(a) * i * 7, y - 8 - Math.sin(a) * i * 7, 4.4 - i, i & 1 ? c : 0xfff4c0, 0.6 - i * 0.14);
      body(21, 0, inked((u, v) => {
        // the flame: gold without, white within
        const h = -5.5 - v, q = h / (tall * dim), o = u - lean * h * 0.8, w = q < 0 || q > 1 ? -1 : 4.1 * dim * Math.sin(Math.pow(1 - q, 0.72) * Math.PI * 0.94 + 0.12);
        if (Math.abs(o) < w) return Math.abs(o) < w * 0.45 && q < 0.6 ? 0xffffff : q > 0.72 ? 0xff8a3a : o < 0 ? 0xffe27a : 0xffb83c;
        const au = Math.abs(u);
        if (v > -5.5 && v < 6.4 && au < 4.4) return v < -4.2 ? 0xfff8e4 : u > 1.2 && u < 3 && v < 0.5 ? 0xffffff : u < -2.8 ? 0xffffff : u > 2.6 ? 0xd0bca4 : 0xf4e6cc;
        if (v >= 6.4 && v < 11 && au < 9.4 - (v - 6.4) * 1.1) return v < 7.6 ? PALE : v < 9.4 ? (u < 0 ? GILT : 0xe0a038) : DEEP;
        return -1;
      }), 0.05, c);
      break;
    }
    case 'chime': {
      // a hand bell, gilt, with a band of blue enamel round it
      const c = SUNG.chime, sway = live ? Math.sin(e.t * 30) * 0.4 * (1 - clamp(e.t / 0.45, 0, 1)) : k > 0 ? Math.sin(time * 26) * 0.28 * k : Math.sin(e.bob * 0.22) * 0.14;
      g.glow(x, y, 25, c, 0.3 + k * 0.6);
      body(18, sway, inked((u, v) => {
        const au = Math.abs(u), ring = Math.hypot(u, v + 12.2);
        if (ring < 4 && ring > 1.7) return u < 0 ? PALE : GILT;
        const w = v < -9 || v > 8.4 ? -1 : v < -6 ? 3.2 + (v + 9) * 1.1 : v < 3 ? 6.6 + (v + 6) * 0.24 : 8.8 + ((v - 3) / 5.4) ** 1.5 * 4;
        if (au < w) {
          if (v > 6.6) return u < 0 ? PALE : GILT;
          if (v > -0.4 && v < 3.6) { const m = wrap(u + 2.5, 5) - 2.5, d = Math.abs(m) + Math.abs(v - 1.6); return d < 1.6 ? 0xffffff : 0x3868e0; }
          if ((v > -1.6 && v <= -0.4) || (v >= 3.6 && v < 4.6)) return DEEP;
          return au > w - 1.4 ? (u < 0 ? PALE : DEEP) : u < -w * 0.35 ? 0xffe69a : u < w * 0.35 ? GILT : 0xe0982c;
        }
        return Math.hypot(u - sway * 7, v - 10.4) < 2.6 ? (u < sway * 7 ? 0xffffff : 0x98a6e4) : -1;
      }), 0.04, c);
      break;
    }
    case 'quaver': {
      // two notes on one beam, cut from violet glass
      const c = SUNG.quaver, hop = Math.sin(e.bob * 0.35) * 1.5, wide = 6.6 + k * 1.4 - (live ? 1.6 : 0);
      g.glow(x, y, 24, c, 0.35 + k * 0.6);
      body(18, Math.sin(e.bob * 0.2) * 0.1, inked((u, v0) => {
        for (const s of [-1, 1]) {
          const v = v0 - s * hop * 0.8, hx = u - s * wide + 2.6, hy = v - 7.4, m = Math.abs(hx * 0.92 + hy * 0.38) * 0.78 + Math.abs(hy * 0.92 - hx * 0.38);
          if (m < 4.6) return m < 1.4 ? 0xffffff : m > 3.6 ? PALE : hx + hy < 0 ? 0xb8c0ff : 0x6a62f0;
          if (Math.abs(u - s * wide) < 1.35 && v > -11 && v < 7.4) return u < s * wide ? PALE : GILT;
        }
        const top = -11.5 - (u / wide) * 1.6;
        if (Math.abs(u) < wide + 1.35 && v0 > top && v0 < top + 5) return v0 < top + 1.2 ? 0xe4e6ff : v0 < top + 3.4 ? 0x8a88ff : 0x5448d8;
        return -1;
      }), 0.06, c);
      break;
    }
    case 'psalter': {
      // a psalter lying open: rose covers, cream leaves, gilt letters; it half shuts before it claps
      const c = SUNG.psalter, shut = k * 0.45 + (live ? 0.75 * (1 - clamp(e.t / 0.3, 0, 1)) : 0), W = 13.5 * (1 - shut * 0.72), up = shut * 4.5;
      g.glow(x, y, 26, c, 0.3 + k * 0.6);
      body(19, Math.sin(e.bob * 0.15) * 0.08, inked((u, v0) => {
        const au = Math.abs(u), q = au / W, rise = -q * up + Math.sin(Math.min(1, q) * Math.PI) * -1.6, v = v0 - rise;
        if (au < W - 1.4 && v > -9 && v < 6.6) {
          if (au < 0.7) return 0xc8b4a0;
          if (au > W - 2.6) return 0xe0d0bc;
          const l = Math.floor(v + 9);
          if (u < 0 && au > W * 0.52 && au < W * 0.84 && v < -2.4 && v > -7) return l & 1 ? 0xffd070 : 0xe04878;
          return l % 3 === 1 && au > 2.4 && au < W - 4 + ((l * 5) % 3) && !(u < 0 && v < -2) ? (l % 2 ? 0x8a78b8 : 0xb890a8) : u < 0 ? 0xfffaf0 : 0xf2e6d4;
        }
        if (au < W && v > -10.4 && v < 9) return v > 7.6 ? 0x8c1c50 : au > W - 1 || v < -9.4 ? 0xff88a8 : u < 0 ? 0xe03c70 : 0xb82858;
        // a ribbon hangs from the spine
        return Math.abs(u - 1.6) < 1.3 && v0 >= 8 && v0 < 14 - Math.abs(u - 1.6) ? GILT : -1;
      }), 0.04, c);
      break;
    }
    case 'lens': {
      // a cut glass of six sides in a gilt mount
      const c = SUNG.lens, rot = e.bob * 0.05 + (k > 0 ? time * 2.4 * k : 0), S = 11 + k * 1 - (live ? 1 : 0);
      g.glow(x, y, 26, c, 0.35 + k * 0.7);
      body(18, rot, inked((u, v) => {
        const w = Math.atan2(v, u), d = Math.hypot(u, v), n = (w / TAU) * 6, i = Math.floor(n), mid = ((i + 0.5) * TAU) / 6, h = d * Math.cos(w - mid), off = n - i, hx = 0.866 * S;
        // a broad gilt rim, a pearl let into it at every corner
        const ca = (Math.round(n) * TAU) / 6, al = d * Math.cos(w - ca), ac = Math.abs(d * Math.sin(w - ca));
        if (h > hx + 2) return -1;
        if (h > hx - 1.6) return al > S - 1.8 && ac < 1.5 ? 0xffffff : h > hx + 0.8 ? (i < 3 ? DEEP : GILT) : h > hx - 0.6 ? (i < 3 ? GILT : PALE) : DEEP;
        if (h > hx * 0.5) return off < 0.07 || off > 0.93 ? 0xffffff : [0x3cb4f0, 0x2878d8, 0x3c9cf0, 0x9cecff, 0xd8fbff, 0x74d8ff][wrap(i, 6)];
        // the table of the stone, with one slant of light
        return h > hx * 0.42 ? 0xffffff : Math.abs(u - v * 0.4) < 1.2 ? 0xffffff : u < v * 0.4 ? 0xb0f0ff : 0x64c8fa;
      }), 0.06, c);
      break;
    }
    case 'pipe': {
      // three organ pipes on a marble foot; they swell with air before they blow
      const c = SUNG.pipe, puff = k * 1.2 + (live ? Math.sin(time * 50) * 0.5 : 0);
      g.ellipse(x, y + 15 * f, 14 * f, 4 * f, 0x000000, 0.28, true);
      if (k > 0) g.glow(x, y - 6, 34, c, k * 0.6);
      body(27, 0, inked((u, v) => {
        const i = u < -5 ? -1 : u > 5 ? 1 : 0, o = u - i * 9, W = 4 + puff * (i ? 0.7 : 1), top = (i ? -14 : -21) - puff, ao = Math.abs(o);
        // the foot: gilt lip, marble, gilt lip
        if (v > 9 && v < 17 && Math.abs(u) < (v < 11 ? 14.5 : v > 15 ? 15.5 : 13)) return v < 10 ? PALE : v < 11 ? GILT : v > 15 ? (v < 16 ? GILT : DEEP) : Math.abs(u) + Math.abs(v - 13) * 1.2 < 2.6 ? 0x4a94f4 : u < 0 ? 0xffffff : 0xd4dcff;
        if (v <= 9 && v > 3.6) { const w = 1.6 + ((9 - v) / 5.4) * (W - 1.6); return ao < w ? (o < 0 ? (i ? 0xd8e0ff : PALE) : i ? 0x8c9ae0 : DEEP) : -1; }
        if (v <= top || v > 3.6 || ao > W) return -1;
        if (v < top + 1.6) return i ? 0xffffff : PALE;
        // the mouth, lit from inside while it blows
        if (v > -2 && v < 2.4 && ao < W - 1.2 - Math.max(0, 0 - v) * 0.9) return live || k > 0.75 ? 0xffffff : 0x241c44;
        if (Math.abs(v + 8) < 1) return i ? 0x6a78c8 : DEEP;
        return i ? (o < -W * 0.3 ? 0xffffff : o < W * 0.4 ? 0xc8d2fc : 0x8c9ae0) : o < -W * 0.3 ? 0xffeeb0 : o < W * 0.4 ? GILT : 0xd08c28;
      }), 0, c);
    }
  }
}

// ---------------- the bosses ----------------
const H3 = Math.sqrt(3);
/** how far inside a triangle standing on its base, its middle at (0, 0) and its corners R away */
const tri = (u: number, v: number, R: number) => Math.min(R / 2 - v, R / 2 + v / 2 - (Math.abs(u) * H3) / 2);

/** 5. Prisma: a great prism in a marble frame. White light goes in at one side, and seven colours come out at the other */
export const prisma: Body = (g, e, { x, y, r, time }, worn, hurt) => {
  const look = struck(worn);
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const s = (r / 27) * 0.88, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y + 5), hue = woke ? 0xff8a9a : HUE.prisma;
  const back = e.state === 'recover' ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0, bare = open ? Math.min(ease.outCubic(clamp(e.t / 0.35, 0, 1)), 1 - smooth(back)) : 0;
  const M = woke ? [0xfff4f0, 0xf4d4d8, 0xcc8ca4] : [0xffffff, 0xdce4ff, 0x98a6e4], step = time * (live ? 7 : 2.2), RO = 54, RI = 40, T = 15;
  g.glow(x, y, r * 3, hue, (open ? 0.1 : 0.26) + beat * 0.08 + k * 0.4 + wake * 0.5);
  nimbus(g, e, x, y, r + 15 + k * 2, 24, time, look);
  // the light that passes through it: white from the left, in colours to the right
  if (!open) {
    const on = 0.35 + k * 0.4 + (live ? 0.25 : 0), L = 30 + k * 12 + (live ? 8 + beat * 6 : 0);
    g.beam(X - 26 * s - L, Y - 14, X - 14 * s, Y + 1, 5, 0xffffff, on * 0.8);
    BOW.forEach((c, i) => g.beam(X + 14 * s, Y + 1 + (i - 3) * 1.4, X + 26 * s + L, Y + 4 + (i - 3) * 5.4, 3.4, c, on));
  }
  const corner = (u: number, v: number, a: number): [number, number] => { const cx = Math.cos(a) * 45, cy = Math.sin(a) * 45; return [u - cx, v - cy]; };
  const C = [-TAU / 4, TAU / 12, TAU / 4 + TAU / 6];
  solid(g, X, Y, 68 * s, 0, look, (u0, v0) => {
    const u = u0 / s, v = v0 / s, lit = u < 0;
    // a cut stone at every corner
    for (const a of C) {
      const [cu, cv] = corner(u, v, a), m = Math.max(Math.abs(cu), Math.abs(cv), (Math.abs(cu) + Math.abs(cv)) * 0.74);
      if (m > 10.6) continue;
      if (m > 9) return paint(look.outline);
      if (m > 7.8) return paint(PALE, 0.05, hue);
      if (m > 6.4) return paint(cv < 0 ? GILT : DEEP);
      const d = Math.abs(cu) + Math.abs(cv);
      if (d < 2) return paint(0xffffff, 0.4 + k * 0.5, hue);
      return paint(woke ? (cu * cv > 0 ? 0xf05a78 : cu < 0 ? 0xffb0b8 : 0xb02458) : cu * cv > 0 ? 0x4aa0f8 : cu < 0 ? 0xb0e4ff : 0x2458d0, open ? 0 : 0.15 + k * 0.4, hue);
    }
    const o = tri(u, v, RO);
    if (o < 0) return o > -1.8 ? paint(look.outline) : false;
    if (o < 1.4) return paint(PALE, 0.05, hue);
    if (o < 2.6) return paint(GILT);
    const n = tri(u, v, RI);
    if (n < -2.4) {
      // the frame, with a line of studs along it
      if (crack(u, v, hurt)) return paint(hue, 0.4, hue);
      const mid = Math.abs(o - 4.9) < 0.6;
      return paint(mid ? M[2] : v > 16 ? M[1] : lit ? M[0] : M[1]);
    }
    if (n < -1.2) return paint(GILT);
    if (n < 0) return paint(DEEP);
    if (bare > 0.2 && heart(u, v - 1, 12 * bare, time)) return true;
    if (bare > 0.2 && Math.abs(u) + Math.abs(v - 1) * 0.72 < 15 * bare) return paint(look.outline);
    // within: small panes, three ways of lead, and the colours run across them
    const p = u / T + v / (T * H3), q = u / T - v / (T * H3), w = (2 * v) / (T * H3), ed = Math.min(Math.abs(p - Math.round(p)), Math.abs(q - Math.round(q)), Math.abs(w - Math.round(w)));
    if (ed < 0.052) return paint(LEAD);
    const id = Math.floor(p) * 3 + Math.floor(q) * 5 + Math.floor(w) * 7, pale = wrap(Math.floor(p) + Math.floor(-q) + Math.floor(w), 2);
    const band = clamp(Math.floor((u + 27) / 54 * 7 + (pale - 0.5) * 0.5), 0, 6), base = woke ? mix(BOW[band], 0xff3858, 0.45) : BOW[band], flash = !open && wrap(Math.floor(step) + id, 9) === 0;
    const tilt = p - Math.floor(p) + (q - Math.floor(q)), c = tilt > 1 ? mix(base, 0xffffff, pale ? 0.5 : 0.2) : pale ? mix(base, 0xffffff, 0.14) : mix(base, 0x182080, 0.22);
    if (crack(u, v, hurt)) return paint(0xffffff, 0.5, hue);
    return paint(flash ? mix(c, 0xffffff, 0.65) : c, flash ? 0.5 : open ? 0 : 0.1 + k * 0.35, base);
  });
  stance(g, e, x, y, r + 44);
};

/** where each pipe stands and how tall it is, from the middle outward: a tower, a dip, a tower at the end */
const PIPES = [54, 47, 41, 36, 41, 50];
/** 6. Cantor: the great organ. Ranks of gilt and silver over a case of night-blue lacquer, and a mouth in every pipe */
export const cantor: Body = (g, e, { x, y, r, time }, worn, hurt) => {
  const look = struck(worn);
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const s = (r / 29) * 0.9, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y + 4), hue = woke ? 0xff8a6a : HUE.cantor;
  const back = e.state === 'recover' ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0, bare = open ? Math.min(ease.outCubic(clamp(e.t / 0.35, 0, 1)), 1 - smooth(back)) : 0;
  const M = woke ? [0xfff4f0, 0xf4d8d0, 0xcc9088] : [0xffffff, 0xdce4ff, 0x98a6e4], B = woke ? [0x7a1c40, 0x9c2c50, 0x501030] : [0x24307c, 0x3444a0, 0x181e54], J = woke ? [0xffb090, 0xf04848] : [0xff9ab8, 0xe03c78];
  const PW = 7.2, FOOT = 8, TOP = PIPES.map((h, i) => h + (live ? Math.max(0, Math.sin(time * 9 + i * 2.1)) * 3.4 : 0) + k * 2 * (i & 1 ? 1 : -1) * Math.sin(time * 30) + wake * 3 - bare * 5);
  g.glow(x, y, r * 3, hue, (open ? 0.1 : 0.24) + beat * 0.08 + k * 0.4 + wake * 0.5);
  nimbus(g, e, x, y - 3, r + 18 + k * 2, 32, time, look);
  const at = (u: number, v: number): boolean => {
    const au = Math.abs(u), lit = u < 0;
    // the pipes: the foot of each tapers into the case
    const i = Math.floor(au / PW + 0.5), o = lit ? -(au - i * PW) : au - i * PW, ao = Math.abs(o);
    if (i < 6 && v < FOOT + 5 && v > FOOT - TOP[i]) {
      const top = FOOT - TOP[i], gilt = !(i & 1), w = v > FOOT - 5 ? 3.5 - ((v - FOOT + 5) / 10) * 2.2 : 3.5;
      if (ao < w) {
        if (v < top + 1.7) return paint(gilt ? PALE : 0xffffff, 0.05, hue);
        if (v < top + 4 && v > top + 3) return paint(gilt ? DEEP : M[2]);
        const m = v - (FOOT - 11 - (i % 3) * 1.5), sung = !open && (live ? Math.sin(time * 9 + i * 2.1) > 0.1 : k > 0.5);
        // each mouth: an arched lip over a dark slit, alight while it sounds
        if (m > -4 && m < 3 && ao < 2.3 - Math.max(0, -m) * 0.5) return paint(sung ? 0xffffff : 0x1c1640, sung ? 0.8 : 0, hue);
        if (crack(u, v, hurt)) return paint(hue, 0.4, hue);
        return paint(gilt ? (o < -1.2 ? 0xffeeb0 : o < 1.4 ? GILT : 0xcc8828) : o < -1.2 ? 0xffffff : o < 1.4 ? 0xccd6fc : 0x8c9ae0);
      }
      if (v > top + 1.5 && au < 40) return paint(0x141036);
    }
    // the case: a gilt cornice, lacquer in panels, the keys, a marble step
    if (v < FOOT + 3 || v > 38) return false;
    const w = v < FOOT + 7 ? 44 : v < 23 ? 41 : v < 29 ? 44 : v < 32 ? 38 : 46;
    if (au > w) return false;
    if (v < FOOT + 7) return paint(v < FOOT + 4.4 ? PALE : v < FOOT + 6 ? GILT : DEEP, 0.04, hue);
    if (bare > 0.2 && heart(u, v - 17, 12 * bare, time)) return true;
    if (bare > 0.2 && au + Math.abs(v - 17) * 0.72 < 15 * bare) return paint(look.outline);
    if (v < 23) {
      const m = wrap(u + 7, 14) - 7, d = Math.abs(m) + Math.abs(v - 18.8) * 1.15;
      if (d < 3.6) return paint(d < 1.2 ? 0xffffff : m < 0 ? J[0] : J[1], open ? 0 : 0.2 + k * 0.4, J[1]);
      if (d < 4.8) return paint(GILT);
      if (Math.abs(Math.abs(m) - 7) < 0.8) return paint(GILT);
      if (crack(u, v, hurt)) return paint(hue, 0.4, hue);
      return paint(v < 16.4 ? B[1] : lit ? B[0] : mix(B[0], B[2], 0.5));
    }
    if (v < 29) {
      if (v < 24) return paint(PALE);
      if (au > 41) return paint(GILT);
      // two rows of keys, some of them down
      const n = Math.floor((u + 60) / 3.4), f = wrap(u + 60, 3.4), down = live && wrap(n * 5 + Math.floor(time * 8), 7) === 0;
      return paint(f < 0.7 ? 0x5a5a8c : v < 26.6 && n % 7 !== 2 && n % 7 !== 6 && f > 1.7 ? 0x181438 : down ? hue : v > 27.8 ? M[2] : 0xfffaf0, down ? 0.5 : 0, hue);
    }
    if (v < 32) return paint(v < 30 ? DEEP : lit ? B[0] : B[2]);
    return paint(v < 33.4 ? PALE : v < 34.6 ? GILT : v > 37 ? M[2] : lit ? M[0] : M[1]);
  };
  solid(g, X, Y, 68 * s, 0, look, (u0, v0) => {
    const u = u0 / s, v = v0 / s;
    if (at(u, v)) return true;
    // (leaded round where the case or a pipe is a step away)
    if (Math.abs(u) < 48 && v > -54 && v < 40 && (at(u - 1.7, v) || at(u + 1.7, v) || at(u, v - 1.7) || at(u, v + 1.7))) return paint(look.outline);
    return false;
  });
  if (open) g.glow(x, y + 16, 40, NOW, 0.3 + beat * 0.2);
  stance(g, e, x, y, r + 44);
};
