// The three kings in the last world: the shapes they had, grown and dressed for the throne. Still flat pieces in one
// plane: gold frames, rays that lie round the body and turn with it, small blocks in a circle. When they wake, the gold
// comes apart and what was under it shows.
import { near, soft } from './supple';
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, mix } from '../engine/math';
import { block, crack, fD, fK, fold, inDiamond, ngonRing, paint, pulse, rhomb, shown, sliver, solid, type Body, type Look } from './boss';
import { BERRY, HOLLY, SNOW, XMAS, bulb, candy } from './costume';
import type { Enemy } from './enemies';
import { AWAKE, comboTimes, cutStep, hueOf, kingWind, poiseOf } from './kings';

const GOLD = 0xf0b848, DEEP = 0x9a5c1c, PALE = 0xffe8a8;

/** a fan of flat rays round (x, y): long and short in turn */
export function rays(g: Gfx, x: number, y: number, n: number, rot: number, R: number, long: number, short: number, half: number, ca: number, cb: number, look: Look) {
  for (const odd of [1, 0])
    for (let i = odd; i < n; i += 2) {
      const a = rot + (i * TAU) / n, len = odd ? short : long, bx = x + Math.cos(a) * R, by = y + Math.sin(a) * R, h = odd ? half * 0.75 : half;
      g.poly(rhomb(bx, by, len + 1.6, h + 1.2, 6, a), look.outline);
      g.poly(rhomb(bx, by, len, h, 5, a), shown(odd ? cb : ca, look));
      if (!odd) g.poly(rhomb(bx, by, len * 0.62, h * 0.4, 1, a), shown(mix(ca, 0xffffff, 0.55), look));
    }
}
/** a thin ring set with ticks */
export function halo(g: Gfx, x: number, y: number, R: number, rot: number, n: number, c: number, look: Look, a = 1) {
  const m = Math.ceil(R * TAU);
  for (let i = 0; i < m; i++) {
    const q = (i / m) * TAU;
    g.blend(x + Math.cos(q) * R, y + Math.sin(q) * R, shown(c, look), a);
  }
  for (let i = 0; i < n; i++) {
    const q = rot + (i * TAU) / n, l = i % 3 ? 2 : 4;
    g.line(x + Math.cos(q) * (R + 1), y + Math.sin(q) * (R + 1), x + Math.cos(q) * (R + 1 + l), y + Math.sin(q) * (R + 1 + l), shown(c, look), a);
  }
}
const isMachine = (t: string) => t === 'tetra' || t === 'laby' || t === 'jackpot';
/** what is left of its stance, over its head */
export function stance(g: Gfx, e: Enemy, x: number, y: number, up: number) {
  if (e.scene()) return;
  // the machines come back with a sign on top
  if (e.risen && isMachine(e.type)) up = Math.max(up, Math.round(e.r) + 47);
  const n = poiseOf(e.phase), w = n * 6 - 1, x0 = Math.round(x - w / 2), y0 = Math.round(y - up);
  for (let i = 0; i < n; i++) {
    g.rect(x0 + i * 6 - 1, y0 - 1, 6, 6, 0x0c0a14);
    g.rect(x0 + i * 6, y0, 4, 4, i < e.poise && e.state !== 'stun' ? 0xffd878 : 0x3a3044);
    if (i < e.poise && e.state !== 'stun') g.px(x0 + i * 6 + 1, y0 + 1, 0xffffff);
  }
}

// ---- the red overlord: twenty-five tiles in a battlement of gold, before a sun of red rays ----
const overlord: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const woke = e.phase > 0, waking = e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0, beat = pulse(time, woke ? 6 : 4.2), hue = hueOf(e);
  const rot = e.spin * 0.16, busy = e.state === 'strike' || e.state === 'air', open = (woke ? 1.1 : 0) + k * k * 1.3 + (busy ? 0.4 : 0) + waking;
  const F = 3.2, cell = (r - F) / 2.5;
  g.glow(x, y, r * 2.4, hue, 0.2 + beat * 0.07 + k * 0.35 + waking * 0.4);
  rays(g, x, y, 16, -rot * 0.8 + TAU / 32, r * 1.18, 15 + k * 5 + (woke ? 6 : 0) + beat, 8 + (woke ? 3 : 0), 3.4, woke ? 0xff7a30 : 0xc42a48, woke ? 0xffc050 : GOLD, look);
  solid(g, x, y, (r + 9) * 1.45, rot, look, (u, v) => {
    const au = Math.abs(u), av = Math.abs(v), m = Math.max(au, av), side = Math.min(au, av), d = r - m;
    // the battlement: a tall step in the middle of each side, a low one either side of it
    const step = woke ? 0 : side < 3.6 ? 5 : side > 8.4 && side < 13 ? 2.6 : 0;
    if (d < 0) {
      const over = -d;
      if (over <= step) return paint(over > step - 1.2 ? PALE : side < 1.2 ? 0xc42a48 : GOLD);
      const near = woke ? 0 : side < 5.6 ? 5 : side > 6.4 && side < 15 ? 2.6 : 0;
      return over <= Math.max(near, 0) + 2 ? paint(look.outline) : false;
    }
    if (d < F) {
      // awake, only the corners of the frame still hold
      if (woke && side < r - 11) return d < 1.4 ? paint(look.outline) : paint(mix(0xb02418, 0xffb048, beat * 0.5 + k * 0.5), 0.12 + k * 0.2, 0xff6a30);
      return paint(XMAS && d < 2.4 ? candy(u + v + 90) : d < 1 ? PALE : d < 2.2 ? GOLD : DEEP);
    }
    const cu = Math.round(u / cell), cv = Math.round(v / cell), pu = Math.abs(u - cu * cell), pv = Math.abs(v - cv * cell);
    const far = Math.max(Math.abs(cu), Math.abs(cv));
    if (m < cell * 1.5) {
      // the well: a stone turning in the dark, in a ring of small gold
      const q = inDiamond(u, v, cell * 1.32 + beat * 0.7 + k * 1.6, Math.PI / 4 - rot * 4);
      if (q > 0) return paint(q > 5 ? 0xffffff : q > 2 ? mix(hue, 0xffffff, 0.45) : hue, 0.08 + k * 0.35 + waking * 0.4, hue);
      return paint(cell * 1.5 - m < 1.2 ? GOLD : 0x2c0612);
    }
    const pd = cell / 2 - Math.max(pu, pv) - 0.4 - open * 0.6;
    if (pd < 0) return paint(woke ? mix(0xd84018, 0xffd060, beat * 0.4 + k * 0.6) : mix(0x4a0a1c, 0xff7a70, k), woke ? 0.14 + k * 0.2 : k * 0.2, 0xff5a30);
    if (crack(u + 9, v - 5, hurt * 0.8)) return paint(woke ? 0xffd870 : 0x4a0a1c, woke ? 0.15 : 0, 0xff8030);
    const corner = Math.abs(cu) === 2 && Math.abs(cv) === 2, turn = Math.max(0, Math.cos(Math.atan2(cv, cu) - time * 2.6)) ** 6;
    if (corner) return paint(pu + pv < 1.6 ? 0xffffff : pu + pv < 3 ? PALE : XMAS ? 0x1f9a58 : 0x8a1428);
    if (!cu || !cv) return paint(Math.max(pu, pv) < 1 ? PALE : mix(0xf05468, 0xffb0a0, turn * 0.6));
    if (XMAS && !((cu + cv) & 1) && Math.max(pu, pv) < 1) return paint(SNOW);
    return paint(mix((cu + cv + far) & 1 ? 0xc42a48 : 0xa01c38, 0xff8a94, turn * 0.6));
  });
  const n = woke ? 8 : 6, R = r * 1.42 + 14 + (busy ? 3 : 0) - k * 3;
  for (let i = 0; i < n; i++) {
    const a = time * (woke ? 1.3 : 0.8) + (i * TAU) / n, cx = x + Math.cos(a) * R, cy = y + Math.sin(a) * R;
    block(g, cx, cy, 3, i & 1 ? 0xf0b848 : 0xe84460, i & 1 ? 0xfff0c0 : 0xffa8b4, look);
    g.glow(cx, cy, 9, hue, 0.16 + k * 0.35);
  }
  stance(g, e, x, y, r * 1.42 + 27);
};

// ---- the dusk duelist: a long blade of blades, six more fanned behind it, the setting sun round it all ----
const duelist: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const woke = e.phase > 0, waking = e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0, guard = e.guarding(), hue = hueOf(e);
  let a = soft(e, 'turn', near(e, 'turn', e.state === 'chase' ? e.face : e.atk), time, e.state === 'strike' ? 40 : 13), swing = 0;
  if (e.state === 'strike' && e.pattern === 0 && e.sub > 0) {
    const since = e.t - comboTimes(e)[e.sub - 1], side = (e.sub - 1) % 2 ? -1 : 1;
    if (since >= 0 && since < 0.13) {
      swing = side * (1 - since / 0.13);
      a += swing * 1.3;
    }
  }
  const F = r * 2, W = r * 0.94, B = r * 1.3, beat = pulse(time, 4), H = F + 9, frame = woke ? 0xffa0bc : 0xd4bcff;
  g.glow(x, y, r * 3, hue, 0.18 + k * 0.35 + Math.abs(swing) * 0.3 + waking * 0.4);
  // the sun it carries: a band of dusk that has half gone down
  const sun = -Math.PI / 2 + Math.sin(time * 0.5) * 0.3;
  g.arc(x, y, H, 4.6, sun - 1.15, sun + 1.15, look.outline);
  for (let i = 0; i < 9; i++) g.arc(x, y, H, 2.8, sun - 1.05 + i * 0.233, sun - 1.05 + (i + 0.72) * 0.233, shown(mix(woke ? 0xff5a7a : 0x7a4ae0, woke ? 0xffc060 : 0xffa070, 1 - Math.abs(i - 4) / 4), look));
  halo(g, x, y, H - 4, -time * 0.4, 24, frame, look, 0.55);
  // the shadow that fights beside it once it has woken
  if (woke && !swing) {
    const o = 12 + Math.sin(time * 3) * 3, sx = x - Math.cos(a) * 6 - Math.sin(a) * o, sy = y - Math.sin(a) * 6 + Math.cos(a) * o;
    g.poly(rhomb(sx, sy, F * 0.94, W * 0.9, B * 0.9, a), 0x3c1034, 0.55);
    g.poly(rhomb(sx, sy, F * 0.6, W * 0.45, B * 0.55, a), hue, 0.4, true);
  }
  if (swing) for (let i = 4; i > 0; i--) g.poly(rhomb(x, y, F, W, B, a + swing * i * 0.28), hue, 0.36 - i * 0.07, true);
  // the fan opens as it winds up and closes on the cut
  const n = woke ? 4 : 3, wide = 0.3 + k * 0.14 + soft(e, 'wide', guard ? 0.2 : 0, time, 16) - Math.abs(swing) * 0.16;
  for (let i = n; i > 0; i--)
    for (const s of [-1, 1]) {
      const b = a + Math.PI + s * i * wide, len = r * (2.0 - i * 0.17) + k * 3, bx = x + Math.cos(b) * r * 0.5, by = y + Math.sin(b) * r * 0.5;
      g.poly(rhomb(bx, by, len + 1.8, 4.2, 5, b), look.outline);
      g.poly(rhomb(bx, by, len, 2.9, 4, b), shown(i & 1 ? (woke ? 0xb03a6c : 0x6a4cc0) : GOLD, look));
      g.line(bx, by, bx + Math.cos(b) * len * 0.85, by + Math.sin(b) * len * 0.85, shown(i & 1 ? frame : PALE, look));
    }
  const lf = Math.hypot(F, W), lb = Math.hypot(B, W);
  solid(g, x, y, F + 4, a, look, (u, v) => {
    const av = Math.abs(v), fore = u > 0, d = fore ? (W * F - W * u - F * av) / lf : (W * B + W * u - B * av) / lb;
    if (d < 0) return d < -1.8 ? false : paint(look.outline);
    if (d < 1.6) return paint(PALE, k * 0.2 + Math.abs(swing) * 0.4, hue);
    if (d < 2.6) return paint(GOLD);
    if (d < 3.4) return paint(0x1c1236);
    if (crack(u + 13, v + 3, hurt * 0.7)) return paint(woke ? 0xffc0d0 : frame, 0.16, hue);
    // a bright spine, and chevrons that run along it to the point
    if (av < 0.9 + beat * 0.3 + k * 0.8) return paint(0xffffff, 0.12 + k * 0.4, hue);
    const run = (u + av * 1.5) * 0.115 - time * (1.1 + k * 2), on = run - Math.floor(run);
    if (on < 0.16) return paint(GOLD);
    if (XMAS && on < 0.5) return paint(on < 0.33 ? SNOW : BERRY);
    return paint(on < 0.55 ? (woke ? 0xd04a80 : 0x9470ea) : woke ? 0x6a2058 : 0x4a34a0, k * 0.1, hue);
  });
  const q = woke ? 6 : 4;
  for (let i = 0; i < q; i++) {
    const oa = time * (woke ? 2.6 : 1.7) + (i * TAU) / q;
    sliver(g, x + Math.cos(oa) * (H + 7), y + Math.sin(oa) * (H + 7), 6, 2, 4, oa + Math.PI / 2, i & 1 ? GOLD : frame, look);
  }
  if (e.state === 'strike' && !guard) g.glowLine(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * F, y + Math.sin(a) * F, 4, hue, 0.3);
  const up = soft(e, 'ward', guard ? 1 : 0, time, 16);
  if (up > 0.05) {
    const R = (r + 16) * (0.45 + 0.55 * up), rot = a + Math.PI / 6;
    for (let i = 0; i < 6; i++) {
      const a0 = rot + (i * TAU) / 6, a1 = a0 + TAU / 6, sh = Math.max(0, Math.sin(time * 6 - i * 1.05)), low = R * 0.76;
      const pt = (b: number, z: number) => [x + Math.cos(b) * z, y + Math.sin(b) * z];
      g.poly([...pt(a0, R), ...pt(a1, R), ...pt(a1, low), ...pt(a0, low)], hue, (0.18 + sh * 0.32) * up, true);
    }
    ngonRing(g, x, y, R, 6, rot, 0xfff4e0, up);
    ngonRing(g, x, y, R + 2, 6, rot, GOLD, up);
    ngonRing(g, x, y, R * 0.76, 6, rot, hue, 0.8 * up);
    g.glow(x + Math.cos(a) * R, y + Math.sin(a) * R, 15, hue, (0.35 + e.guardCd * 2) * up);
  }
  // blades that wait round the player, before they close
  if (e.pattern === 3 && (e.state === 'windup' || e.state === 'strike')) blades(g, e, time, frame, hue, look);
  stance(g, e, x, y, H + 17);
};

function blades(g: Gfx, e: Enemy, time: number, c: number, hue: number, look: Look) {
  for (let i = 0; i < e.marks.length; i += 2) {
    const mx = e.marks[i], my = e.marks[i + 1] - 4 + Math.sin(time * 8 + i) * 1.2, a = Math.atan2(e.ty - my, e.tx - mx), l = { ...look, flash: false };
    sliver(g, mx, my, 10, 2.6, 5, a, i & 2 ? GOLD : c, l);
    g.glow(mx, my, 9, hue, 0.5);
  }
}

// ---- the crown of ice: a star in a star, eight tall points set in gold, two circles of blocks ----
const crown: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const woke = e.phase > 0, waking = e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0, beat = pulse(time, 3.4), hue = hueOf(e), rot = e.spin * 0.06;
  // it narrows to a glint as it steps from place to place, and goes without its circles so the cut can be read
  const near = e.state === 'strike' && e.pattern === 2;
  if (near) {
    const step = cutStep(e), q = (e.t - e.sub * step) / (step * 0.36);
    if (q < 1) r *= Math.max(0.2, 1 - Math.max(0, q));
    else r *= clamp(0.4 + (q - 1) * 2, 0, 1);
  }
  const inr = r * Math.cos(Math.PI / 8), star = (inr - 3) * 0.7, D = r + 24, ice = woke ? 0xffc4e2 : 0xd0ecff;
  g.glow(x, y, r * 2.8, hue, 0.17 + beat * 0.05 + k * 0.32 + waking * 0.4);
  if (r > 12) {
    const grow = woke ? 5 : 0;
    // the points of the crown: tall ice, gold between
    rays(g, x, y, 16, rot, r * 0.92, near ? 11 : 19 + grow + k * 5 + beat, near ? 6 : 9 + grow * 0.5, 4.2, ice, GOLD, look);
    if (!near) halo(g, x, y, D, time * 0.3, 32, hue, look, 0.5);
  }
  solid(g, x, y, r + 4, rot, look, (u, v) => {
    fold(u, v, 8, inr);
    const d = fD, id = fK;
    if (d < 0) return d < -2 ? false : paint(look.outline);
    const c = inDiamond(u, v, r * 0.34 + beat * 0.6 + k * 2, -rot * 3 - time * 0.5);
    if (c > 0) return paint(c > 4 ? 0xffffff : c > 1.4 ? ice : hue, 0.08 + k * 0.35, hue);
    if (c > -1.3) return paint(0x141a38);
    if (d < 1.4) return paint(0xffffff);
    if (d < 2.6) return paint(GOLD);
    if (d < 3.4) return paint(0x1a2048);
    if (crack(u - 17, v + 13, hurt * 0.85)) return paint(ice, 0.16, hue);
    // two stars, one inside the other, turned by a sixteenth
    const oct = (p: number, q: number) => Math.min(Math.max(Math.abs(p), Math.abs(q)), (Math.abs(p) + Math.abs(q)) * Math.SQRT1_2);
    const far = oct(u, v) - star, cs = Math.cos(TAU / 16), sn = Math.sin(TAU / 16), in2 = oct(u * cs - v * sn, u * sn + v * cs) - star * 0.72;
    if (Math.abs(far) < 0.7) return paint(ice, 0.05 + k * 0.25, hue);
    if (Math.abs(in2) < 0.6) return paint(GOLD);
    if (in2 < 0) return paint(woke ? 0x5a1c50 : 0x2a3a78);
    if (far < 0) return paint(woke ? 0x34123c : 0x1c2450);
    const on = Math.max(0, Math.cos((id * TAU) / 8 - time * 3.4)) ** 8;
    if (XMAS) return paint(bulb(id, Math.min(1, on + k * 0.4)), on * 0.15);
    return paint(mix(woke ? 0x8a3a74 : 0x5064a8, 0xffffff, on * 0.6 + k * 0.3), on * 0.08, hue);
  });
  if (r > 12 && !near) {
    // the outer circle turns one way, a wider, sparser one the other
    const n = woke ? 8 : 6, out = e.state === 'strike' && e.pattern === 0 && e.t < 1.4 ? n / 2 : 0;
    for (let i = out; i < n; i++) {
      const oa = time * (woke ? 1.6 : 1.05) + (i * TAU) / n, cx = x + Math.cos(oa) * D, cy = y + Math.sin(oa) * D;
      block(g, cx, cy, 3, XMAS ? (i & 1 ? HOLLY : BERRY) : woke ? 0xe070b0 : 0x7a98e8, i & 1 ? PALE : ice, look);
      g.glow(cx, cy, 9, hue, 0.18 + k * 0.3);
    }
    for (let i = 0; i < 4; i++) {
      const oa = -time * 0.8 + (i * TAU) / 4;
      sliver(g, x + Math.cos(oa) * (D + 11), y + Math.sin(oa) * (D + 11), 5.5, 3, 5.5, oa, i & 1 ? GOLD : ice, look);
    }
  }
  if (e.pattern === 3 && (e.state === 'windup' || e.state === 'strike')) blades(g, e, time, ice, hue, look);
  stance(g, e, x, y, D + 24);
};

export const RISEN: Partial<Record<Enemy['type'], Body>> = { overlord, duelist, crown };
