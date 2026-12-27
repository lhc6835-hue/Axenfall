// What grows in the garden of stars: petals and leaves of jewel glass, marble and gilt, cut in flat shapes.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { crack, paint, pulse, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { LEAFY } from './garden';
import { HUE, heavenWind } from './heavens';
import { DEEP, GILT, INK, LEAD, NOW, PALE, Q, heart, nimbus, smooth, struck, waking } from './heavensArt';
import { stance } from './kingsArt';

const wrap = (v: number, m: number) => ((v % m) + m) % m;

// ---------------- the lesser foes ----------------
export function drawGarden(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const wink = k > 0 && Math.sin(time * 30) > 0.3, f = r / e.spec.r, X = Math.round(x), Y = Math.round(y), live = e.state === 'strike';
  const a = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk;
  const body = (R: number, rot: number, at: (u: number, v: number) => number, light = 0, lc = 0xffffff) =>
    solid(g, X, Y, R * f + 2, rot, look, (u, v) => {
      const c = at(u / f, v / f);
      return c < 0 ? false : c === INK ? paint(look.outline) : paint(wink ? mix(c, 0xffffff, 0.45) : c, light + k * 0.25, lc);
    });
  switch (e.type) {
    case 'glim': {
      // a star flower: five broad petals in two tones round a gilt heart; it folds up before it leaps
      const c = LEAFY.glim, rot = e.bob * 0.16, L = 11.5 - k * 3 + (live ? 1 : 0);
      g.glow(x, y, 20, c, 0.35 + k * 0.5);
      if (live) for (let i = 1; i < 4; i++) g.disc(x - Math.cos(a) * i * 6, y - Math.sin(a) * i * 6, 4.5 - i, i & 1 ? c : 0xffffff, 0.6 - i * 0.14);
      body(14, rot, (u, v) => {
        const d = Math.hypot(u, v), q = (Math.atan2(v, u) / TAU) * 5, off = q - Math.round(q), s = Math.abs(off) * 2, edge = L * (1 - Math.pow(s, 2.2) * 0.56);
        if (d < 2) return 0xffffff;
        if (d < 3.6) return d < 3 ? GILT : DEEP;
        if (d < edge) return d < 5.4 ? 0xfff0c0 : d > edge - 1.4 ? 0xffe4f2 : s < 0.09 ? 0xffffff : off > 0 ? 0xf0689c : 0xff9cc4;
        return d < edge + 1.6 ? INK : -1;
      }, 0.06, c);
      break;
    }
    case 'dewdrop': {
      // a drop of dew in a gilt cup with two leaves
      const c = LEAFY.dewdrop, sway = Math.sin(e.bob * 0.3) * 0.12, up = k * 2.5, spent = live || e.state === 'recover' ? 0.66 : 1;
      g.glow(x, y - 3, 24, c, 0.35 + k * 0.6);
      body(18, sway, (u, v0) => {
        const v = v0 + up, au = Math.abs(u), w = v > -1 ? Math.sqrt(Math.max(0, 49 * spent - (v + 1) * (v + 1))) : Math.max(0, (v + 14 * spent) / (13 * spent)) ** 1.35 * 7 * Math.sqrt(spent);
        if (v < 4 && au < w - 0.2) {
          if (Math.hypot(u + 2.4, v + 1.6) < 1.9) return 0xffffff;
          return au > w - 1.5 ? (u < 0 ? 0xe0faff : 0x48a4e8) : u + v * 0.5 > 2.2 ? 0x2c7cd8 : u + v * 0.5 > -1.5 ? 0x4cb8f4 : 0x94e4ff;
        }
        // the cup, and a leaf to either side of it
        const cup = v0 >= 3 && v0 < 10 ? 8.4 - (v0 - 3) * 0.72 : -1, lx = au - 4, ly = v0 - 8 + lx * 0.55, lf = lx > 0 && lx < 11 ? 3.3 * Math.sin((lx / 11) * Math.PI) ** 0.8 - Math.abs(ly) : -9;
        if (cup > 0 && au < cup) return v0 < 4.4 ? PALE : v0 < 6 ? DEEP : u < 0 ? GILT : 0xe0a038;
        if (lf > 0) return Math.abs(ly) < 0.6 ? 0xc8ffe0 : ly < 0 ? 0x4cd8a0 : 0x28a07c;
        return (v < 5 && au < w + 1.3 && v > -15 * spent) || (cup > 0 && au < cup + 1.4) || lf > -1.4 && lx > -1 && lx < 12 || (v0 >= 10 && v0 < 11.4 && au < 5) ? INK : -1;
      }, 0.05, c);
      break;
    }
    case 'briar': {
      // a leaf of three lobes, veined in gilt, a rose stone where they meet
      const c = LEAFY.briar, rot = e.state === 'chase' ? Math.sin(e.bob * 0.2) * 0.2 : 0, T = k * 1.4 + (live ? 1.5 : 0);
      g.glow(x, y, 24, c, 0.28 + k * 0.6);
      body(18, rot, (u, v0) => {
        const v = v0 - 1;
        let best = -9, seam = 9, side = 0;
        for (const [w, L, W] of [[-Q, 14.5 + T, 5.8], [-Q + 1.75, 13 + T, 5.4], [-Q - 1.75, 13 + T, 5.4]] as const) {
          const l = u * Math.cos(w) + v * Math.sin(w), o = -u * Math.sin(w) + v * Math.cos(w), q = clamp(l / L, 0, 1), m = l > -3 && l < L ? W * Math.sin(Math.pow(q * 0.94 + 0.06, 0.7) * Math.PI) ** 0.75 + (Math.sin(l * 1.9) > 0.2 ? 0.7 : 0) - Math.abs(o) : -Math.hypot(l < 0 ? l + 3 : l - L, o);
          if (m > best) { best = m; seam = Math.abs(o); side = o; }
        }
        const gm = Math.abs(u) + Math.abs(v), stem = Math.abs(u) < 1 && v > 3 && v < 12;
        if (gm < 3.4) return gm < 1.2 ? 0xffffff : u < 0 ? 0xff8ab8 : 0xe0387c;
        if (gm < 4.8) return GILT;
        if (stem) return DEEP;
        if (best > 0) return seam < 0.62 ? PALE : best < 1.2 ? 0xa8ffd4 : side > 0 ? 0x1f9870 : 0x3cd098;
        return best > -1.5 || (Math.abs(u) < 2.4 && v > 3 && v < 13.4) ? INK : -1;
      }, 0.04, c);
      break;
    }
    case 'gemini': {
      // two stars on one gilt rod, a gold and a blue one
      const c = LEAFY.gemini, rot = e.bob * 0.1 + (k > 0 ? time * 9 * k : 0), S = 8.6 - k * 1.6 + (live ? 2 : 0), wan = live || e.state === 'recover';
      const cs = Math.cos(rot) * S, sn = Math.sin(rot) * S;
      g.glow(x + cs, y + sn, 17, c, wan ? 0.15 : 0.5 + k * 0.4);
      g.glow(x - cs, y - sn, 17, 0x6ab8ff, wan ? 0.15 : 0.5 + k * 0.4);
      body(20, rot, (u, v) => {
        const s = u > 0, du = Math.abs(u) - S, m = Math.sqrt(Math.abs(du)) + Math.sqrt(Math.abs(v)), n = Math.sqrt(9.4), dd = Math.abs(du) + Math.abs(v);
        if (dd < 1.8) return 0xffffff;
        if (m < n || dd < 4) return (du * v > 0) === Math.abs(du) > Math.abs(v) ? (s ? 0xffe89a : 0xa8dcff) : s ? 0xf0a83c : 0x3c80e8;
        if (Math.abs(v) < 1.3 && du < 0) return v < 0 ? PALE : GILT;
        return m < n + 0.52 || dd < 5.6 || (Math.abs(v) < 2.8 && du < 0) ? INK : -1;
      }, 0.06, 0xffffff);
      break;
    }
    case 'dial': {
      // a sundial: marble, twelve hours in gilt, and the hand whose shadow cuts
      const c = LEAFY.dial, way = e.id & 1 ? 1 : -1, hand = k > 0 ? a - way * 0.95 * k : live ? a - way * 0.95 + way * 1.9 * clamp(e.t / 0.42, 0, 1) : a;
      g.glow(x, y, 26, c, 0.25 + k * 0.6);
      body(17, 0, (u, v) => {
        const d = Math.hypot(u, v), an = Math.atan2(v, u), h = (an / TAU) * 12, off = Math.abs(h - Math.round(h)), l = u * Math.cos(hand) + v * Math.sin(hand), o = -u * Math.sin(hand) + v * Math.cos(hand), w = 3.4 * (1 - (l - 0) / 15);
        if (l > 0 && l < 14.5 && Math.abs(o) < w) return o > 0 ? 0x6a48e0 : 0xb8a4ff;
        if (d < 3) return d < 1.4 ? 0xffffff : GILT;
        if (l > 0 && l < 15.5 && Math.abs(o) < w + 1.3) return INK;
        if (d < 13.5) return d > 12.2 ? PALE : d > 10.8 ? GILT : d > 10 ? DEEP : d > 6.6 && off < 0.16 * (Math.round(wrap(h, 12)) % 3 === 0 ? 1.7 : 1) ? (Math.round(wrap(h, 12)) % 3 === 0 ? 0x8a6ae8 : 0xb4bcec) : u + v < 0 ? 0xffffff : 0xdce2ff;
        return d < 15 ? INK : -1;
      }, 0, c);
      break;
    }
    case 'topiary': {
      // a hedge clipped in three steps, in a marble urn with a gilt band; it draws itself up before it sends a hedge out
      const p = live ? 3.5 * (1 - clamp(e.t / 0.2, 0, 1)) : k * 3.5;
      g.ellipse(x, y + 16 * f, 13 * f, 4 * f, 0x000000, 0.28, true);
      if (k > 0) g.glow(x, y - 4, 34, LEAFY.topiary, k * 0.6);
      const at = (u: number, v0: number): number => {
        const au = Math.abs(u), v = v0 + p, lit = u < 0;
        // the steps
        const w = v < -20 ? -1 : v < -13.5 ? 5.6 : v < -5 ? 9.6 : v < 4 ? 13.4 : -1, top = v < -13.5 ? -20 : v < -5 ? -13.5 : -5;
        if (w > 0 && au < w) {
          for (const [bx, by, bc] of [[-7, -0.5, 0xff8ac0], [5.5, -1.5, 0xffffff], [-3, -9.5, 0xffd070], [4.5, -9, 0xff8ac0], [0, -17, 0xffffff]] as const) { const m = Math.abs(u - bx) + Math.abs(v - by); if (m < 2.6) return m < 1 ? GILT : bc; if (m < 3.4) return 0x12564c; }
          const n = (Math.floor(u + 40) * 7 + Math.floor(v + 40) * 13) % 11;
          return v < top + 1.3 ? 0x9affd0 : au > w - 1.3 ? (lit ? 0x5ce0ac : 0x146058) : n < 2 ? 0x1c8068 : n > 8 ? 0x4cd8a4 : lit ? 0x34b88c : 0x259a78;
        }
        if (v0 < 4 && v0 > 1 && au < 6) return 0x6a4a2c;
        if (v0 >= 4 && v0 < 7) return au < 11.5 ? (v0 < 5 ? PALE : v0 < 6.2 ? GILT : DEEP) : -1;
        if (v0 >= 7 && v0 < 14.5) {
          const q = 10 - ((v0 - 7) / 7.5) ** 2 * 5.4, gm = au * 0.9 + Math.abs(v0 - 10.2);
          if (au > q) return -1;
          return gm < 1.2 ? 0xffffff : gm < 2.7 ? 0x4a94f4 : gm < 3.6 ? DEEP : au > q - 1.4 && !lit ? 0x98a6e4 : lit ? 0xffffff : 0xd4dcff;
        }
        if (v0 >= 14.5 && v0 < 18) return au < 8 ? (v0 < 15.7 ? GILT : lit ? 0xffffff : 0xc4ccf8) : -1;
        return -1;
      };
      body(26, 0, (u, v) => {
        const c = at(u, v);
        return c >= 0 ? c : at(u - 1.3, v) >= 0 || at(u + 1.3, v) >= 0 || at(u, v - 1.3) >= 0 || at(u, v + 1.3) >= 0 ? INK : -1;
      }, 0, 0x8affc8);
    }
  }
}

// ---------------- the bosses ----------------
/** its petals, the nearest first: how far it leans, how long, how wide, which glass */
const PETALS: [number, number, number, number][] = [
  [0, 43, 14.5, 0], [-0.62, 44, 13.5, 1], [0.62, 44, 13.5, 1], [-1.16, 41, 11.5, 0], [1.16, 41, 11.5, 0],
  [-0.32, 57, 12.5, 2], [0.32, 57, 12.5, 2], [-0.92, 54, 11.5, 2], [0.92, 54, 11.5, 2], [-1.55, 36, 9, 3], [1.55, 36, 9, 3],
];
const SWELL = Float32Array.from({ length: 257 }, (_, i) => Math.sin(Math.min(1, Math.pow(i / 256, 1.05)) * Math.PI) ** 0.62 || 0);
/** how broad a petal is, q of the way along it */
const swell = (q: number) => SWELL[Math.round(q * 256)];
/** 3. Flora: a great lily of glass standing in a marble bowl. It keeps itself half closed; spent, it falls open to the heart */
export const flora: Body = (g, e, { x, y, r, time }, worn, hurt) => {
  const look = struck(worn);
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const s = (r / 27) * 0.84, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y), hue = woke ? 0xff8a6a : HUE.flora;
  const back = e.state === 'recover' ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0, bare = open ? Math.min(ease.outCubic(clamp(e.t / 0.35, 0, 1)), 1 - smooth(back)) : 0;
  const lean = 0.9 - k * 0.22 + bare * 0.26 + (live ? 0.1 + beat * 0.03 : Math.sin(time * 1.6) * 0.02) + wake * 0.14 + (woke ? 0.05 : 0), M = woke ? [0xfff4f0, 0xf4d8d4, 0xcc9098] : [0xffffff, 0xdce4ff, 0x98a6e4];
  // [edge of the pane, body, shade]
  const GLASS = woke ? [[0xffc0a0, 0xf04848, 0xa81840], [0xffd8b0, 0xff7a48, 0xc83038], [0xe880a8, 0xa02868, 0x641450], [0xffe8d8, 0xf0b8b0, 0xb87888]] : [[0xffd0e6, 0xf4629c, 0xb82c78], [0xffe4f0, 0xff92bc, 0xd8508c], [0xb8a8ff, 0x7450e0, 0x44289c], [0xf4fff8, 0x74dcb0, 0x2c9880]];
  g.glow(x, y, r * 3, hue, (open ? 0.1 : 0.24) + beat * 0.08 + k * 0.4 + wake * 0.5);
  nimbus(g, e, x, y - 2, r + 12 + k * 2, 24, time, look);
  const BY = 24, P = PETALS.map(([w, L0, W, c], i) => { const a = w * lean; return { sn: Math.sin(a), cs: Math.cos(a), L: L0 * (i < 3 ? 1 - bare * (i ? 0.2 : 0.5) : 1), W, c: GLASS[c] }; });
  solid(g, X, Y, 62 * s, 0, look, (u0, v0) => {
    const u = u0 / s, v = v0 / s, au = Math.abs(u), lit = u < 0;
    // the bowl: lip, body with a frieze, foot
    const bowl = v < 17 || v > 38 ? -1 : v < 21 ? 24 : v < 32 ? 21.5 - ((v - 21) / 11) ** 2 * 12 : v < 34 ? 9 : 15;
    if (bowl > 0 && au < bowl) {
      if (v < 21) return paint(v < 18.4 ? PALE : v < 19.8 ? GILT : DEEP, 0.05, hue);
      if (v >= 34) return paint(v < 35.4 ? PALE : v > 36.8 ? DEEP : GILT);
      if (v >= 32) return paint(lit ? M[0] : M[2]);
      const m = wrap(u + 4.5, 9) - 4.5, gm = Math.abs(m) + Math.abs(v - 25.4);
      if (gm < 3.2 && au < 14) return paint(gm < 1.2 ? 0xffffff : m < 0 ? GLASS[2][0] : GLASS[2][1], 0.15 + k * 0.4, hue);
      if (gm < 4.2 && au < 15) return paint(GILT);
      if (crack(u, v, hurt)) return paint(hue, 0.4, hue);
      return paint(au > bowl - 1.6 ? (lit ? M[0] : M[2]) : lit ? M[0] : M[1]);
    }
    if (bare > 0.2 && heart(u, v - 1, 10 * bare, time)) return true;
    // the stamens
    if (bare < 0.5) for (const i of [-1, 0, 1]) { const m = Math.hypot(u - i * 7 * lean, v + 29 - Math.abs(i) * 3 - k * 3); if (m < 1.5 && k > 0) return paint(0xffffff, 0.8, hue); }
    let near = -9;
    for (let i = 0; i < P.length; i++) {
      const { sn, cs, L, W, c } = P[i], dy = BY - v, o = u * cs - dy * sn, ao = Math.abs(o), l = u * sn + dy * cs, q = l / L;
      if (ao > W + 1.7 || l < -1.7 || l > L + 1.7) continue;
      // broad past the middle, then drawn in to a point
      const m = q <= 0 || q >= 1 ? -Math.hypot(q <= 0 ? l : l - L, o) : W * swell(q) - ao;
      if (m > near) near = m;
      if (m < -1.1) continue;
      // each petal is leaded round, so that it stands off from the one behind
      if (m < 0) { if (q > 0.12) return paint(look.outline); continue; }
      const on = !open && (live || k > 0.4) && wrap(Math.floor(q * 6 - time * 7), 6) === 0;
      if (m < 1.5) return paint(i < 5 ? (m < 0.8 ? PALE : GILT) : m < 1 ? GILT : DEEP, 0.04, hue);
      if (ao < 0.8 && q < 0.86) return paint(i < 5 ? GILT : DEEP, k * 0.3, hue);
      // a second, smaller petal drawn in lead within it: pale without, deep within
      const inner = (q < 0.76 ? W * 0.6 * swell(q / 0.76) : 0) - ao, deep = q < 0.76 && inner > 0;
      if (q < 0.8 && q > 0.1 && Math.abs(inner) < 0.55) return paint(i < 5 ? mix(LEAD, c[2], 0.45) : LEAD);
      if (crack(u, v, hurt)) return paint(0xffffff, 0.5, hue);
      const tone = !deep ? (o < 0 ? c[0] : mix(c[1], c[0], 0.45)) : o < 0 ? c[1] : mix(c[1], c[2], 0.75);
      return paint(on ? mix(tone, 0xffffff, 0.6) : tone, on ? 0.5 : open ? 0 : 0.08 + k * 0.3, c[1]);
    }
    if (near > -1.7) return paint(look.outline);
    return bowl > 0 && au < bowl + 1.6 || v > 15.4 && v <= 17 && au < 25.4 || v > 38 && v < 39.6 && au < 16.4 ? paint(look.outline) : false;
  });
  stance(g, e, x, y, r + 37);
};

/** 4. Selene: the crescent, marble and night-blue glass, with a cut star hanging between its horns */
export const selene: Body = (g, e, { x, y, r, time }, worn, hurt) => {
  const look = struck(worn);
  const k = heavenWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), live = e.state === 'strike', open = e.opened;
  const s = (r / 28) * 0.84, X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.1), Y = Math.round(y), hue = woke ? 0xff8a9a : HUE.selene, rock = -0.5 + Math.sin(time * 0.9) * 0.05 + k * 0.12 + (live ? Math.sin(e.t * 3) * 0.08 : 0);
  const back = e.state === 'recover' ? clamp((e.t - e.sub + 0.45) / 0.45, 0, 1) : 0, bare = open ? Math.min(ease.outCubic(clamp(e.t / 0.35, 0, 1)), 1 - smooth(back)) : 0;
  const G = woke ? [0xffc8b8, 0xe84860, 0x8c1c50] : [0xb8dcff, 0x4a80f0, 0x2440a8], M = woke ? [0xfff4f0, 0xf4d4d8, 0xcc8ca4] : [0xffffff, 0xdce4ff, 0x98a6e4], step = Math.floor(time * (live ? 14 : 5));
  g.glow(x, y, r * 3, hue, (open ? 0.1 : 0.26) + beat * 0.08 + k * 0.4 + wake * 0.5);
  nimbus(g, e, x, y, r + 11 + k * 2, 24, time, look);
  /** the crescent lies on its back, turned a little: how far inside its outer round, and outside its inner one */
  const RO = 41, RI = 31.5, OFF = 15 + (woke ? 1.5 : 0);
  solid(g, X, Y, 46 * s, rock, look, (u0, v0) => {
    const u = u0 / s, v = v0 / s, d = Math.hypot(u, v), h = Math.hypot(u, v + OFF), out = RO - d, inn = h - RI, m = Math.min(out, inn), a = Math.atan2(v, u);
    if (m < 0) return m > -1.8 ? paint(look.outline) : false;
    if (m < 1.3) return paint(PALE, 0.05, hue);
    if (m < 2.8) return paint(GILT);
    if (m < 3.6) return paint(DEEP);
    // the thick of it: a band of marble without, panes of night glass within
    const band2 = out < 9.5 && inn > 6.5, w = (a - Q) / (TAU / 26), i = Math.round(w), off = Math.abs(w - i);
    if (band2) {
      // moons in all their phases along the band, small towards the horns
      const n = (a - Q) / 0.36, j = Math.round(n), rr = 3.7 - Math.abs(j) * 0.28, al = (n - j) * 0.36 * (RO - 6.2), ac = d - (RO - 6.2), l = Math.hypot(al, ac);
      if (Math.abs(j) < 5 && l < rr) {
        const dark = j ? Math.hypot(al - Math.sign(j) * (5.5 - Math.abs(j) * 1.15), ac) < rr : false, on = !open && (wrap(step, 9) === j + 4 || k > 0.6);
        return paint(on ? 0xffffff : dark ? G[2] : l < rr - 1 ? 0xfff6d8 : GILT, on ? 0.6 : 0.12, hue);
      }
      if (Math.abs(j) < 5 && l < rr + 1) return paint(DEEP);
      if (crack(u, v, hurt)) return paint(hue, 0.4, hue);
      return paint(out < 4.6 ? M[0] : u < 0 ? M[0] : M[1]);
    }
    if (inn <= 6.5 && out > 9.5 && inn > 3.6) return paint(GILT);
    if (out >= 9.5 && out < 10.7) return paint(GILT);
    if (off > 0.44 || Math.abs(inn - 12) < 0.55) return paint(LEAD);
    const on = !open && (wrap(i + step, 7) === 0 || k > 0.7), c = inn > 12 ? (i & 1 ? G[1] : G[2]) : i & 1 ? G[0] : G[1];
    return paint(on ? mix(c, 0xffffff, 0.6) : w - i < 0 ? mix(c, 0xffffff, 0.2) : c, on ? 0.5 : open ? 0 : 0.1, G[1]);
  });
  // the star between the horns, on a gilt thread
  const cx = -Math.sin(rock) * -OFF * s * 0.72, cy = -Math.cos(rock) * OFF * s * 0.72 + Math.sin(time * 1.7) * 1.2, sx = Math.round(X + cx), sy = Math.round(Y + cy), turn = Math.sin(time * 0.8) * 0.16 + (live ? Math.sin(time * 5) * 0.08 : 0), P = 17.5 + k * 2 + (live ? beat * 1.5 : 0), gap = wake * 2;
  g.glow(sx, sy, 38, open ? NOW : woke ? 0xffb080 : 0xfff0b8, 0.5 + k * 0.5);
  solid(g, sx, sy, 24 * s, bare > 0.3 ? 0 : turn, look, (u0, v0) => {
    const u = u0 / s, v = v0 / s;
    if (bare > 0.3) return heart(u, v, 10.5 * bare, time) ? true : Math.abs(u) + Math.abs(v) * 0.72 < 14.5 * bare ? paint(look.outline) : false;
    const d = Math.hypot(u, v), q = Math.atan2(v, u) / (TAU / 8), i = Math.round(q), id = wrap(i, 8), off = q - i, T = id & 1 ? P * 0.66 : P, al = d * Math.cos((off * TAU) / 8) - gap, ac = Math.abs(d * Math.sin((off * TAU) / 8)), w = 6.2 * (1 - al / T);
    if (d < 4.4) return paint(d < 2.6 ? 0xffffff : d < 3.4 ? G[0] : GILT, 0.6 + k * 0.4, hue);
    if (al < T && al > 0 && ac < w) return paint(ac > w - 1.2 ? (id & 1 ? DEEP : PALE) : id & 1 ? (off > 0 ? G[2] : G[1]) : off > 0 ? 0xf0a030 : 0xffe48a, 0.15 + k * 0.4, hue);
    return d < 7 || (al < T + 2.2 && al > 0 && ac < w + 1.5) ? paint(look.outline) : false;
  });
  stance(g, e, x, y, r + 37);
};
