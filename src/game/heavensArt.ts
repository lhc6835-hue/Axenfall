// What the foes and bosses of heaven's gate look like: white marble, gilt and stained glass in flat shapes.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { crack, paint, pulse, shown, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { FULL, HUE, SWINGS, SWING_T, TINT, heavenWind, owed } from './heavens';
import { stance } from './kingsArt';
import { AWAKE } from './kings';

export const Q = TAU / 4, PALE = 0xfff2c4, GILT = 0xffc850, DEEP = 0xb87420, LEAD = 0x1c1a48, NOW = 0x8affc0;
/** (stands for the outline, whatever colour that is just now) */
export const INK = 0x1000000;
export const smooth = (x: number) => x * x * (3 - 2 * x);

// ---------------- the lesser foes ----------------
export function drawHeaven(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const wink = k > 0 && Math.sin(time * 30) > 0.3, f = r / e.spec.r, X = Math.round(x), Y = Math.round(y);
  const a = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk, live = e.state === 'strike';
  /** a body worked out in its own small frame; hot parts light up as it winds up */
  const body = (R: number, rot: number, at: (u: number, v: number) => number, light = 0, lc = 0xffffff, ox = 0, oy = 0) =>
    solid(g, X + ox, Y + oy, R * f + 2, rot, look, (u, v) => {
      const c = at(u / f, v / f);
      return c < 0 ? false : c === INK ? paint(look.outline) : paint(wink ? mix(c, 0xffffff, 0.45) : c, light + k * 0.25, lc);
    });
  switch (e.type) {
    case 'mote': {
      // a spark: a star of four long points, cut like a stone, with a smaller one crossed behind it
      const c = TINT.mote, rot = e.bob * 0.12, L = 10.5 - k * 2.5 + (live ? 1.5 : 0);
      g.glow(x, y, 20, c, 0.45 + k * 0.5);
      if (live) for (let i = 1; i < 5; i++) { const s = 6 - i; g.quad(x - Math.cos(a) * i * 6, y - Math.sin(a) * i * 6, a + Q / 2, -s / 2, -s / 2, s, s, i & 1 ? PALE : GILT, 0.75 - i * 0.14); }
      body(13, rot, (u, v) => {
        const au = Math.abs(u), av = Math.abs(v), s = Math.sqrt(au) + Math.sqrt(av), n = Math.sqrt(L), pu = Math.abs(u + v) * 0.707, pv = Math.abs(u - v) * 0.707, s2 = Math.sqrt(pu) + Math.sqrt(pv);
        if (au + av < 2.6) return 0xffffff;
        if (s < n) return au + av < 4.2 ? PALE : (u * v > 0) === au > av ? 0xffe89a : 0xf4b43c;
        if (s2 < n * 0.8) return 0xd88a28;
        return s < n + 0.55 || s2 < n * 0.8 + 0.5 || au + av < 5.4 ? INK : -1;
      }, 0.1, c);
      break;
    }
    case 'plume': {
      // a quill: white barbs that darken to sapphire at the tip, a gilt shaft, a bead at the nib
      const rock = live ? Math.cos((e.t / SWING_T) * Math.PI) * 0.7 * (Math.sin(e.face) >= 0 ? 1 : -1) : Math.sin(e.bob * 0.35) * 0.25;
      if (live && e.t < SWINGS * SWING_T) g.glow(x, y, 20, 0xc8dcff, 0.45);
      const vane = (m: number, up: boolean) => {
        if (m < -7 || m > 13) return 0;
        const t = (m + 7) / 20, w = 6.6 * Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.62) * (up ? 1 : 0.82);
        // the barbs part here and there
        const n = up ? Math.abs(m - 1.5) : Math.abs(m - 5.5);
        return Math.max(0, w - Math.max(0, 1.6 - n) * 2.2);
      };
      body(16, a + rock, (u, v) => {
        const up = v < 0, av = Math.abs(v), slant = u + av * 0.8, w = vane(slant, up);
        if (av < 0.75 && u > -14 && u < 9) return u < -8 ? 0xffe08a : GILT;
        if (Math.hypot(u + 13, v) < 2) return 0x5aa8ff;
        if (av < w - 0.2) return slant > 9.5 ? 0x2c56c8 : slant > 6.4 ? 0x5c92f4 : slant > 3.6 ? 0xa8c8ff : av > w - 1.6 ? 0xdce8ff : up ? 0xffffff : (Math.floor(slant + 40) % 3 ? 0xe6eeff : 0xb4c4f0);
        const near = Math.max(w, vane(slant - 1.2, up), vane(slant + 1.2, up));
        return (near > 0 && av < near + 0.9 && u > -9) || (av < 2 && u > -15.5 && u < 0) || Math.hypot(u + 13, v) < 3.3 ? INK : -1;
      });
      break;
    }
    case 'halo': {
      // a gilt ring, chased and bevelled, with four emeralds set in it and a cut stone afloat in the middle
      const c = TINT.halo, rot = e.bob * 0.06, R = 11 + (live ? 2.4 * (1 - clamp(e.t / 0.3, 0, 1)) : k), beat = pulse(time, 4);
      g.glow(x, y, 28, c, 0.3 + beat * 0.08 + k * 0.5 + (live ? 0.4 : 0));
      body(16, rot, (u, v) => {
        const d = Math.hypot(u, v), au = Math.abs(u), av = Math.abs(v), hi = Math.max(au, av), lo = Math.min(au, av), gem = Math.abs(hi - R + 1.7) + lo, core = au + av;
        if (gem < 2.6) return gem < 1.1 ? 0xe0ffee : u * v > 0 ? 0x2cc888 : 0x64f0b0;
        if (gem < 4) return gem < 3.4 ? PALE : INK;
        if (d < R && d > R - 3.4) return d > R - 1.1 ? PALE : d < R - 2.5 ? DEEP : Math.abs(hi - lo) < 1.6 ? 0xffffff : GILT;
        if (core < 3) return core < 1.2 ? 0xffffff : u + v > 0 ? 0x2cc888 : 0x8affc8;
        return (d < R + 1.3 && d > R - 4.5) || core < 4.2 || gem < 5.2 ? INK : -1;
      }, 0.05, c);
      break;
    }
    case 'hymn': {
      // a lyre: two arms that swell and turn out, a yoke across them, a round box with a rose stone
      const c = TINT.hymn, hum = live || k > 0 ? Math.sin(time * 70) * 0.7 : 0, sway = Math.sin(e.bob * 0.3) * 0.07;
      if (k > 0 || live) g.glow(x, y - 2, 30, c, 0.3 + k * 0.5);
      body(17, sway, (u, v) => {
        const au = Math.abs(u), arm = 6 + 2.1 * Math.cos((v - 3.5) * 0.36), da = v > -12 && v < 5 ? Math.abs(au - arm) : 9, curl = Math.hypot(au - 8.3, v + 11), box = (u * u) / 72 + ((v - 7) * (v - 7)) / 24;
        const gem = au + Math.abs(v - 7.2), yoke = v > -9.4 && v < -6.6 && au < 7;
        if (gem < 3) return gem < 1.2 ? 0xffffff : u > 0 ? 0xf05a9c : 0xff9ccc;
        if (gem < 4) return 0x7a3a14;
        if (curl < 2.1) return curl < 0.9 ? 0xff9ccc : GILT;
        if (box < 1) return v > 10 ? DEEP : v < 4.4 ? PALE : GILT;
        if (da < 1.5) return au < arm - 0.4 ? PALE : au > arm + 0.7 ? DEEP : GILT;
        if (yoke) return v < -8 ? PALE : DEEP;
        if (v > -7 && v < 4) for (let i = -1; i <= 1; i++) if (Math.abs(u - i * 2.4 - hum * (i & 1 ? 1 : -1)) < 0.5) return k > 0 || live ? 0xffffff : 0xffc4e2;
        return curl < 3.4 || box < 1.42 || da < 2.8 || (v > -10.6 && v < 4 && au < arm) ? INK : -1;
      }, 0, c);
      break;
    }
    case 'ray': {
      // a compass of light: four long gilt points and four short white ones round a white disc; the point that fires grows
      const c = TINT.ray, rot = e.state === 'chase' ? Math.round(a / Q) * Q : a, F = e.elite;
      g.glow(x, y, 24, c, 0.3 + k * 0.6);
      const tip = (i: number) => (i & 1 ? 8.6 : 12 + ((i === 0 || F) ? k * 3.5 + (live ? 4 : 0) : -k * 1.5));
      body(20, rot, (u, v) => {
        const d = Math.hypot(u, v), q = Math.atan2(v, u) / (TAU / 8), i = Math.round(q), id = ((i % 8) + 8) % 8, off = q - i, T = tip(id);
        const al = d * Math.cos((off * TAU) / 8), ac = Math.abs(d * Math.sin((off * TAU) / 8)), w = (id & 1 ? 2.6 : 3.4) * (1 - (al - 4) / (T - 4));
        if (d < 2.6) return k > 0.5 ? 0xffffff : u + v < 0 ? 0xffb860 : 0xf07a28;
        if (d < 4.6) return d < 3.4 ? 0x7a3c10 : 0xffffff;
        if (al < T && ac < w) return id & 1 ? (off > 0 ? 0xc4d0f8 : 0xffffff) : off > 0 ? 0xe8942c : k > 0.6 && !id ? 0xffffff : 0xffdc7a;
        return d < 6.4 || (al < T + 2 && ac < w + 1.5) ? INK : -1;
      }, 0.05, c);
      break;
    }
    case 'keystone': {
      // a column: a gilt slab on two scrolls, a fluted shaft with a sapphire in it. The drums part before it drives its fellows up
      const p = live ? 5 * (1 - clamp(e.t / 0.2, 0, 1)) : k * 5;
      g.ellipse(x, y + 14 * f, 13 * f, 4 * f, 0x000000, 0.28, true);
      if (k > 0) g.glow(x, y - p, 34, 0x6ab0ff, k * 0.6);
      const at = (u: number, v: number): number => {
        const au = Math.abs(u), lit = u < 0, roll = Math.hypot(au - 8.8, v + 9.4), gem = au * 1.2 + Math.abs(v + 1) * 0.85;
        if (v < -12 && v >= -16) return au > 12.6 ? -1 : v < -14.8 ? PALE : v < -13 ? GILT : DEEP;
        if (roll < 3.6) return roll < 1.1 ? 0x5aa8ff : roll < 1.9 ? DEEP : roll < 2.8 ? GILT : PALE;
        if (v < -7 && v >= -12) return au > 8.4 ? -1 : v < -8.2 ? (lit ? 0xffffff : 0xd4dcff) : GILT;
        if (v < 10 && v >= -7) {
          if (au > 7.4) return -1;
          if (gem < 4) return gem < 1.3 ? 0xffffff : v < -1 ? (lit ? 0xc4ecff : 0x7ac4ff) : lit ? 0x4a94f4 : 0x2a5cd0;
          if (gem < 5.3) return gem < 4.7 ? DEEP : PALE;
          const fl = (((u + 30) % 3.7) + 3.7) % 3.7;
          return fl < 1 ? (lit ? 0xa4b2ec : 0x7888d0) : lit ? 0xffffff : 0xd4dcff;
        }
        if (v < 12.4 && v >= 10) return au > 9.6 ? -1 : v < 11.2 ? PALE : GILT;
        if (v < 16 && v >= 12.4) return au > 12 ? -1 : v > 14.8 ? 0x8c9ade : lit ? 0xffffff : 0xd4dcff;
        return -1;
      };
      // (the shaft is cut in two just under the stone)
      const col = (u: number, v: number) => (v < 5 - p ? at(u, v + p) : v >= 5 ? at(u, v) : -1);
      body(24, 0, (u, v) => {
        const c = col(u, v);
        if (c >= 0) return c;
        if (p > 1.2 && v >= 5 - p && v < 5 && Math.abs(u) < 5) return 0xe4f4ff;
        return col(u - 1.2, v) >= 0 || col(u + 1.2, v) >= 0 || col(u, v - 1.2) >= 0 || col(u, v + 1.2) >= 0 ? INK : -1;
      }, 0, 0x9ac8ff);
    }
  }
}

// ---------------- the bosses ----------------
export const waking = (e: Enemy) => (e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0);
export const grain = (u: number, v: number) => { const s = Math.sin(Math.floor(u) * 12.99 + Math.floor(v) * 78.23) * 43758.5; return s - Math.floor(s); };

/** the coat of light: a gilt nimbus behind the body, whole while it acts. When it stands open the plate bursts outward and
 *  crumbles, and closes again at the end. The cuts it has taken in burn in the lamps on top */
export function nimbus(g: Gfx, e: Enemy, x: number, y: number, R: number, n: number, time: number, look: Look) {
  const hue = HUE[e.type as 'porta'], open = e.opened, back = e.state === 'recover' && !e.scene() ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0;
  const away = open ? Math.min(ease.outCubic(clamp(e.t / 0.4, 0, 1)), 1 - ease.outCubic(back)) : 0, debt = owed(e), beat = pulse(time, 6), turn = time * (e.phase ? 0.34 : 0.18), step = Math.floor(time * 7), S = (R * TAU) / n / 2 + 0.2;
  if (open) g.ring(x, y, R - 2 + beat * 3, 2, NOW, 0.45 + beat * 0.4);
  if (away < 0.96)
    solid(g, x, y, R + 16 + away * 26, turn, look, (u, v) => {
      if (away > 0 && grain(u, v) < away * 1.05) return false;
      const d = Math.hypot(u, v) - away * 24, q = (Math.atan2(v, u) / TAU) * n, i = Math.round(q), off = ((q - i) * TAU) / n, id = ((i % n) + n) % n, big = id % (n / 8) === 0;
      // scallops on the rim, every other one drawn out to a point and holding a light
      const al = d * Math.cos(off) - R, ac = Math.abs(d * Math.sin(off)), long = e.phase && !e.scene() ? 0.44 : 0.54, lobe = big ? Math.min(Math.max(0, al) * long + ac * 1.15, Math.hypot(al, ac)) : Math.hypot(al, ac);
      const lit = (id + step) % n < 2, bead = big ? Math.abs(al - 1) * 0.7 + ac : Math.hypot(al, ac) + 0.5;
      if (d < R - 6.4) return false;
      if (d < R - 5) return paint(PALE, 0.25, hue);
      if (d < R - 3.2) return away > 0 || Math.abs(q - Math.round(q)) > 0.1 ? false : paint(GILT);
      if (bead < 2.2) return paint(lit ? 0xffffff : big ? 0x8accff : 0xfff6d8, lit ? 0.6 : 0.1, hue);
      if (lobe < S || d < R) return paint(d < R - 2 ? DEEP : lobe > S - 1.2 && d > R ? PALE : bead < 3.3 ? DEEP : GILT, 0.06, hue);
      return lobe < S + 1.5 || d < R + 1.4 ? paint(look.outline) : false;
    });
  if (open || !debt) return;
  for (let i = 0; i < FULL; i++) {
    const w = -Q + ((i - (FULL - 1) / 2) * TAU) / 17, X = x + Math.cos(w) * (R + 12), Y = y + Math.sin(w) * (R + 12), lit = i < debt, hot = debt >= 3 && Math.sin(time * 16) > 0;
    if (lit) g.glow(X, Y, 12, 0xff5a5a, 0.6);
    g.quad(X, Y, w + TAU / 8, -4, -4, 8, 8, look.outline);
    g.quad(X, Y, w + TAU / 8, -2.8, -2.8, 5.6, 5.6, lit ? (hot ? 0xffffff : 0xff4a5a) : 0x3c3054);
    if (lit) g.quad(X, Y, w + TAU / 8, -1.2, -1.2, 2.4, 2.4, 0xffe0d0);
  }
}
/** they are hit without a pause, so a blow only lights the rim: a body gone white all over would hide all of this */
export const struck = (l: Look): Look => (l.flash ? { ...l, flash: false, outline: 0xffffff } : l);
/** what stands bare while it is open: a cut stone the colour of "now" */
export const heart = (u: number, v: number, s: number, time: number) => {
  const m = Math.abs(u) + Math.abs(v) * 0.72, S = s + pulse(time, 9) * 0.8;
  if (m > S + 1.4) return 0;
  paint(m > S ? 0x0a4a3a : m < S * 0.3 ? 0xffffff : v < 0 ? (u < 0 ? 0xe4fff2 : 0xa0ffd2) : u < 0 ? 0x5cf0ac : 0x24b880, 0.5, NOW);
  return 1;
};

/** 1. Porta: the gate itself. A gabled nave between two towers, and doors of sapphire glass that only swing back when it is spent */
export const porta: Body = (g, e, { x, y, r, time }, worn, hurt) => {
  const look = struck(worn);
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const s = r / 27, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y), hue = woke ? 0xff9ab8 : HUE.porta;
  // awake, the towers stand off from the nave and light comes through the joint
  const gap = (woke ? 2.4 + beat * 0.8 : 0) + wake * 2.4 + k * 0.8, seam = open ? 0 : clamp((live ? 0.75 + beat * 0.25 : k) + wake, 0, 1) * 4.2;
  const back = e.state === 'recover' ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0, wide = open ? Math.min(ease.outCubic(clamp(e.t / 0.35, 0, 1)), 1 - smooth(back)) * 8.4 : 0;
  const GLASS = woke ? [0xc02c6c, 0xf0608c, 0xffa0b0, 0x8a1c5c] : [0x2850d0, 0x4a8cf4, 0x8accff, 0x1c3498], M = woke ? [0xfff4f4, 0xf4d4e4, 0xc88cb4] : [0xffffff, 0xdce4ff, 0x98a6e4];
  g.glow(x, y, r * 3, hue, (open ? 0.1 : 0.24) + beat * 0.08 + k * 0.4 + wake * 0.5);
  nimbus(g, e, x, y - 3, r + 18 + k * 2, 32, time, look);
  const rows = (u: number, v: number, lit: boolean) => {
    // courses of stone, cut flat: a pale line above each, a cool one between
    const row = Math.floor((v + 80) / 6), jy = (((v + 80) % 6) + 6) % 6, jx = (((u + 90 + (row & 1) * 5) % 10) + 10) % 10;
    return jy < 1 || jx < 1 ? M[2] : lit ? M[0] : M[1];
  };
  /** how far inside the stonework: nave with its stepped gable, towers with their stepped spires, the plinth */
  const nave = (au: number, v: number) => (v > 21 ? -9 : v > -25 ? Math.min(17 - au, 21 - v) : Math.min(17 - Math.floor((-25 - v) / 3 + 1) * 2.6 - au, v + 46));
  const tower = (at: number, v: number) => { const c = Math.abs(at - 23.5); return v > 21 || at < 17 ? -9 : v > -11 ? 6.5 - c : v > -15 ? 7.8 - c : Math.min(6 - Math.floor((-15 - v) / 3 + 1) * 1.6 - c, v + 27); };
  const sill = (au: number, v: number) => (v < 21 || v > 32 ? -9 : v < 26 ? 31.5 + gap - au : 35 + gap - au);
  solid(g, X, Y, 52 * s, 0, look, (u0, v0) => {
    const u = u0 / s, v = v0 / s, au = Math.abs(u), at = au - gap, lit = u < 0, n = nave(au, v), t = tower(at, v), b = sill(au, v);
    if (n < 0 && t < 0 && b < 0) {
      if (gap > 1 && at < 17 && au >= 17 && v > -11 && v < 21) return paint(mix(hue, 0xffffff, 0.6), 0.8, hue);
      const near = Math.max(n, t, b, nave(au, v + 1.6), tower(at, v + 1.6), nave(au - 1.6, v), tower(at + 1.6, v), tower(at - 1.6, v), sill(au - 1.6, v), sill(au, v - 1.6), sill(au, v + 1.6));
      return near >= 0 ? paint(look.outline) : false;
    }
    if (b >= 0) {
      if (v < 22.4 || (v >= 26 && v < 27.4)) return paint(PALE);
      if (v < 26) { const m = ((au + 3) % 6) - 3; return paint(Math.abs(m) + Math.abs(v - 24.2) < 1.6 ? 0xffffff : v < 25 ? GILT : DEEP); }
      return paint(v > 30.6 ? M[2] : lit ? M[0] : M[1]);
    }
    if (n < 0) {
      // a tower: gilt collar, a lancet of glass, a spire of steps
      const c = Math.abs(at - 23.5), sl = v > -4 ? c - 2.6 : Math.hypot(c + 2.6, v + 4) - 5.2;
      if (v <= -15) return paint(v < -24.6 ? 0xffffff : t < 1 ? PALE : (((v % 3) + 3) % 3) < 1 ? DEEP : GILT);
      if (v < -11) return paint(v < -13.8 ? PALE : v < -12 ? GILT : DEEP);
      if (v < 13 && sl < 0) return paint(GLASS[(Math.floor((v + 40) / 4) + (lit ? 0 : 1)) % 3], (open ? 0 : 0.22 + k * 0.5), GLASS[1]);
      if (v < 14.2 && sl < 1.2) return paint(DEEP);
      if (crack(u, v, hurt)) return paint(hue, 0.4, hue);
      return paint(t < 1 ? (at < 23.5 === lit ? M[2] : M[0]) : rows(u, v, lit));
    }
    // the doorway, a pointed arch in three gilt mouldings
    const arch = v > -5 ? au - 11 : Math.hypot(au + 11, v + 5) - 22;
    if (arch < 0) {
      if (open && au < wide) {
        if (heart(u, v - 6, 7, time)) return true;
        return paint(((Math.floor(au / 2) + Math.floor((v + 60) / 2)) & 1) ? 0x141238 : 0x1c1a4a);
      }
      if (au < seam) return paint(0xffffff, 1, hue);
      if (au < seam + 1) return paint(seam > 0.5 ? mix(hue, 0xffffff, 0.5) : PALE, 0.3, hue);
      // the leaves: a lattice of glass in gilt leads
      const p = au - wide + 40, l1 = (((p + v) % 6) + 6) % 6, l2 = (((p - v + 60) % 6) + 6) % 6;
      if (arch > -1.2) return paint(LEAD);
      if (l1 < 0.9 || l2 < 0.9) return paint(0xe8b048);
      return paint(GLASS[(Math.floor((p + v + 60) / 6) + Math.floor((p - v + 60) / 6) * 2) & 3], open ? 0 : 0.16 + k * 0.4, GLASS[1]);
    }
    if (arch < 4) return paint(arch < 1 ? 0x6a3c10 : arch < 2 ? PALE : arch < 3 ? GILT : DEEP, 0.04, hue);
    // the gable: gilt steps, and a round light under the point
    const eye = Math.abs(u) + Math.abs(v + 34.5);
    if (eye < 3.4) return paint(open ? 0x4a4a78 : eye < 1.3 || (k > 0.6 && Math.sin(time * 40) > 0) ? 0xffffff : lit ? GLASS[2] : GLASS[1], open ? 0 : 0.4, GLASS[1]);
    if (v < -25 && (n < 1.5 || nave(au, v - 1.4) < 0)) return paint(n < 0.8 || nave(au, v - 1) < 0 ? PALE : GILT);
    if (crack(u, v, hurt)) return paint(hue, 0.4, hue);
    if (au > 14.4 && v > -25) return paint(v < -21 ? GILT : au > 16 ? M[2] : lit ? M[0] : M[1]);
    return paint(rows(u, v, lit));
  });
  stance(g, e, x, y, r + 40);
};

/** 2. Aureola: a rose window. Four lobes of marble bound in gilt, and a wheel of jewel glass that turns inside them */
export const aureola: Body = (g, e, { x, y, r, time }, worn, hurt) => {
  const look = struck(worn);
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const s = r / 28, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y), N = 12, turn = time * (woke ? 0.3 : 0.16) + (live ? Math.sin(e.t * 2) * 0.1 : 0), hue = woke ? 0xffa088 : HUE.aureola;
  const G = woke ? [0xd82c5c, 0xff8a3c, 0x8a2cc0] : [0x2a5ce4, 0xe4406c, 0x18a0b8], M = woke ? [0xfff4f0, 0xf4d4dc, 0xcc8ca8] : [0xffffff, 0xdce4ff, 0x98a6e4], step = Math.floor(time * (live ? 14 : 5));
  const gap = (woke ? 2.6 + beat : 0) + wake * 2.6 + k * 0.8, LB = 31 + gap, back = e.state === 'recover' ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0, bare = open ? Math.min(ease.outCubic(clamp(e.t / 0.35, 0, 1)), 1 - smooth(back)) : 0;
  g.glow(x, y, r * 3, hue, (open ? 0.1 : 0.26) + beat * 0.08 + k * 0.4 + wake * 0.5);
  nimbus(g, e, x, y, r + 21 + k * 2, 32, time, look);
  const lobe = (au: number, av: number) => 11.5 - Math.hypot(Math.max(au, av) - LB, Math.min(au, av)), barb = (au: number, av: number) => 27.5 - Math.max(au, av);
  solid(g, X, Y, 50 * s, 0, look, (u0, v0) => {
    const u = u0 / s, v = v0 / s, au = Math.abs(u), av = Math.abs(v), d = Math.hypot(u, v), lit = u + v < 0, L = lobe(au, av), B = barb(au, av), W = 27 - d;
    if (W < 0) {
      const m = Math.max(L, B);
      if (m < 0) return m > -1.8 ? paint(look.outline) : gap > 1 && Math.min(au, av) < 7 && Math.max(au, av) < LB ? paint(mix(hue, 0xffffff, 0.6), 0.8, hue) : false;
      if (L > 0) {
        // a small round light in every lobe
        const h = 11.5 - L, id = au > av ? (u > 0 ? 0 : 2) : v > 0 ? 1 : 3, on = !open && (step >> 1) % 4 === id, q = (Math.atan2(au > av ? v : u, Math.max(au, av) - LB) / TAU) * 6, z = Math.abs(q - Math.round(q));
        if (d < 28.6) return paint(DEEP);
        if (h < 1.6) return paint(0xffffff, 0.3, hue);
        if (h < 6) return paint(z > 0.42 ? (on || k > 0.6 ? 0xa8c8ff : LEAD) : on || k > 0.6 ? mix(G[0], 0xffffff, 0.6) : (Math.round(q) + 6) & 1 ? mix(G[0], 0xffffff, 0.3) : G[0], on ? 0.5 : 0.1, G[0]);
        if (h < 7.6) return paint(h < 6.8 ? DEEP : GILT);
        return paint(L < 1.2 ? PALE : L < 2.4 ? GILT : crack(u, v, hurt) ? hue : lit ? M[0] : M[1]);
      }
      // the four corners between the lobes: marble with a gilt edge and a stud
      const st = Math.hypot(au - 22.5, av - 22.5);
      if (d < 28.6) return paint(DEEP);
      return paint(st < 1.8 ? (open ? 0x8a8ab0 : 0xffffff) : B < 1.2 ? PALE : B < 2.4 ? GILT : crack(u, v, hurt) ? hue : lit ? M[0] : M[1]);
    }
    if (W < 3) return paint(W < 1 ? PALE : W < 2 ? GILT : DEEP);
    // the wheel
    const a = Math.atan2(v, u) - turn, q = (a / TAU) * N, i = Math.round(q), off = ((q - i) * TAU) / N, id = ((i % N) + N) % N, ac = Math.abs(d * Math.sin(off)), al = d * Math.cos(off);
    if (d < 8.6 + bare * 1.4) {
      if (bare > 0.3) return heart(u, v, 6.4 * bare, time) ? true : paint(d > 8.6 ? PALE : 0x141238);
      const sa = (Math.atan2(v, u) + turn * 1.6) / (TAU / 8), so = sa - Math.round(sa), edge = 8 - 9 * Math.abs(so);
      if (d < 1.8) return paint(0xffffff, 0.8, hue);
      return d < edge ? paint(so > 0 ? 0xffe8a0 : 0xffffff, 0.3 + k * 0.6, hue) : paint(d > 7.6 ? PALE : woke ? 0xa02c4c : 0x3a48b0);
    }
    if (d < 10) return paint(d < 9.2 ? GILT : DEEP);
    // twelve lancets that point outward, each in two panes with a bright tip
    const w = al < 18 ? (al - 9) * 0.2 + 1.3 : 3.1 - Math.max(0, al - 18) * Math.max(0, al - 18) * 0.13, on = !open && ((id + step) % 6 === 0 || k > 0.6);
    if (al > 10.6 && ac < w) {
      const c = al > 19 ? 0xffc840 : G[id % 3], tone = off > 0 ? c : mix(c, 0xffffff, 0.34);
      return paint(al < 12.2 ? mix(c, 0xffffff, 0.6) : on ? mix(c, 0xffffff, 0.65) : tone, on ? 0.5 : open ? 0 : 0.1, c);
    }
    if (al > 9.8 && ac < w + 1) return paint(0xf0c060);
    // round lights between their heads
    const m = q - Math.floor(q) - 0.5, h = Math.hypot(d * Math.cos((m * TAU) / N) - 21.4, d * Math.sin((m * TAU) / N));
    if (h < 1.7) return paint(on ? 0xffffff : 0x9ae4ff, 0.2, hue);
    return paint(LEAD);
  });
  stance(g, e, x, y, r + 48);
};
