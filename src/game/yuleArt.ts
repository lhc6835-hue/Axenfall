// What the Christmas world's foes and bosses look like: flat pieces in plain colour, like everything else that moves
// here. Wrapped squares, a stepped tree, a bell cut out of tiles, striped bars. No faces, nothing round for its own sake.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, mix } from '../engine/math';
import { block, crack, inDiamond, paint, pulse, rhomb, shown, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { halo, rays, stance } from './kingsArt';
import { AWAKE } from './kings';
import { LIGHTS, yuleWind } from './yule';

const DARK = 0x0c0a14, RED = 0xd8283c, WHITE = 0xfff4f0, GOLD = 0xffd04a, GREEN = 0x2f9a50;

/** a candy cane: a striped bar with its end bent over; `s` its size, `rot` its lean */
export function drawCane(g: Gfx, x: number, y: number, s = 1, rot = 0, look: Look = { flash: false, stun: false, outline: DARK }) {
  solid(g, x, y, 9 * s, rot, look, (u, v) => {
    u = u / s - 1.5, v /= s;
    // along the bar, or round the bend
    const bend = v < -2, q = bend ? Math.hypot(u + 2.4, v + 2) : 0, d = bend ? 1.35 - Math.abs(q - 2.4) : v > 6 || (u < -1.6 && v > -0.9) ? -9 : u < -1.6 ? 1.35 - Math.abs(u + 4.8) : 1.35 - Math.abs(u);
    if (d < 0) return d < -1.15 / s ? false : paint(look.outline);
    const along = bend ? 2 + Math.atan2(-(v + 2), u + 2.4) * 2.4 : u < -1.6 ? 9.5 + v + 2 : -v;
    return paint(((along + u * 0.6) % 3.2 + 3.2) % 3.2 < 1.6 ? RED : WHITE);
  });
}

/** a wrapped present: a square with a ribbon crossed over it and a bow of two leaves */
export function drawGift(g: Gfx, x: number, y: number, r: number, rot: number, paper: number, ribbon: number, look: Look, bow = true) {
  const w = r * 0.24, lite = mix(paper, 0xffffff, 0.28), deep = mix(paper, 0x000000, 0.3);
  solid(g, x, y, r * 1.6 + 2, rot, look, (u, v) => {
    const d = r - Math.max(Math.abs(u), Math.abs(v));
    if (d < 0) return d < -1.4 ? false : paint(look.outline);
    if (Math.abs(u) < w || Math.abs(v + r * 0.1) < w) return paint(Math.abs(u) < w && u < -w + 1 ? mix(ribbon, 0xffffff, 0.4) : ribbon);
    // the lid is a shade lighter and ends in a line
    const lid = v < -r * 0.42;
    return paint(d < 1 ? (u < 0 || v < 0 ? lite : deep) : lid ? lite : Math.abs(v + r * 0.42) < 0.8 ? deep : paper);
  });
  if (!bow) return;
  const cs = Math.cos(rot), sn = Math.sin(rot), bx = x + sn * r, by = y - cs * r;
  for (const pass of [0, 1])
    for (const o of [-1, 1]) {
      const a = rot + (o < 0 ? Math.PI + 0.5 : -0.5), cx = bx + Math.cos(a) * r * 0.36, cy = by + Math.sin(a) * r * 0.36;
      g.poly(rhomb(cx, cy, r * 0.42 + (pass ? 0 : 1.2), r * 0.24 + (pass ? 0 : 1.2), r * 0.36 + (pass ? 0 : 1), a), pass ? shown(o < 0 ? mix(ribbon, 0xffffff, 0.3) : ribbon, look) : look.outline);
    }
  g.rect(Math.round(bx) - 1, Math.round(by) - 1, 2, 2, shown(mix(ribbon, 0x000000, 0.25), look));
}

/** how far inside a bell of half-height r this spot is; stepped, as if laid from tiles */
function bellAt(u: number, v: number, r: number) {
  const q = (v + r) / (2 * r);
  const w = q < 0 ? -9 : q < 0.12 ? r * 0.3 : q < 0.26 ? r * 0.52 : q < 0.66 ? r * 0.62 : q < 0.8 ? r * 0.74 : r * 0.94;
  return Math.min(w - Math.abs(u), r - Math.abs(v));
}

// ---------------- the lesser foes ----------------
export function drawYule(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const a = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk, wink = k > 0 && Math.sin(time * 30) > 0.3, col = (c: number) => shown(wink ? mix(c, 0xffffff, 0.4) : c, look);
  switch (e.type) {
    case 'snow': {
      // packed snow, eight-sided, turning as it rolls
      const roll = e.state === 'strike' ? e.t * 16 * (Math.cos(a) < 0 ? -1 : 1) : e.spin * 0.7, n = 8;
      solid(g, x, y, r + 3, roll, look, (u, v) => {
        let d = r;
        for (let i = 0; i < n / 2; i++) d = Math.min(d, r - Math.abs(u * Math.cos((i * TAU) / n) + v * Math.sin((i * TAU) / n)));
        if (d < 0) return d < -1.4 ? false : paint(look.outline);
// pressed flat on one side, with two dents left by the hands that made it
        const dent = Math.max(Math.abs(u - r * 0.3), Math.abs(v - r * 0.15)) < 1.1 || Math.max(Math.abs(u + r * 0.35), Math.abs(v + r * 0.3)) < 0.8;
        return paint(wink || d < 1 ? 0xffffff : dent ? 0x8ab4dc : u + v > r * 0.7 ? 0xa8cce8 : 0xd4e8fa);
      });
      break;
    }
    case 'cookie': {
      // a slab of gingerbread edged with icing, a sugar star on it
      const lean = e.state === 'strike' && e.t < 0.12 ? 0.2 : Math.sin(e.bob * 0.5) * 0.06;
      solid(g, x, y, r * 1.5 + 3, lean, look, (u, v) => {
        const d = r - Math.max(Math.abs(u), Math.abs(v)), corner = r * 1.72 - Math.abs(u) - Math.abs(v), q = Math.min(d, corner);
        if (q < 0) return q < -1.4 ? false : paint(look.outline);
        const wave = 1.9 + Math.sin((Math.abs(u) > Math.abs(v) ? v : u) * 1.9) * 0.7;
        if (Math.abs(q - wave) < 0.65) return paint(0xfff6ea);
        const star = Math.min(inDiamond(u, v, r * 0.46, TAU / 8), 99), arm = Math.min(r * 0.52 - Math.abs(u) - Math.abs(v) * 3, 99), arm2 = r * 0.52 - Math.abs(v) - Math.abs(u) * 3;
        if (arm > 0 || arm2 > 0 || star > r * 0.3) return paint(wink ? 0xffffff : 0xff6a6a);
        return paint(wink ? 0xe8b070 : (Math.floor(u * 0.5 + 40) * 7 + Math.floor(v * 0.5 + 40) * 5) % 9 === 0 ? 0x9a5c2c : 0xc07c40);
      });
      break;
    }
    case 'cane': {
      // a striped diamond with a cane at its side, until it throws it
      solid(g, x, y, r * 1.4 + 2, 0, look, (u, v) => {
        const d = r * 1.2 - Math.abs(u) * 1.15 - Math.abs(v);
        if (d < 0) return d < -1.8 ? false : paint(look.outline);
        return paint(d < 1.4 ? (v < 0 ? 0xffffff : 0xe8c8cc) : ((u + v + time * 3) % 4 + 4) % 4 < 2 ? (wink ? 0xff8a90 : RED) : WHITE);
      });
      if (e.sawOut <= 0) drawCane(g, x + Math.cos(a) * (r + 5 - k * 6), y + Math.sin(a) * (r + 4 - k * 6), 0.9, k > 0 ? time * 14 : a + 0.4, look);
      break;
    }
    case 'box': {
      const paper = [RED, GREEN, 0x3a6ad8, 0x8a4ad0][e.id & 3];
      const rot = e.state === 'air' ? Math.sin(clamp(e.t / 0.46, 0, 1) * Math.PI) * 0.7 * (Math.cos(a) < 0 ? -1 : 1) : k > 0 ? Math.sin(time * 34) * 0.12 * k : 0;
      drawGift(g, x, y, r, rot, wink ? mix(paper, 0xffffff, 0.4) : paper, e.id & 4 ? WHITE : GOLD, look);
      break;
    }
    case 'bell': {
      const swing = e.state === 'strike' ? Math.sin(e.t * 15) * 0.55 : Math.sin(e.bob * 0.5) * 0.14 + k * Math.sin(time * 26) * 0.15, h = r * 1.15;
      const px = x + Math.sin(swing) * h * 0.2;
      // the clapper swings the other way
      g.rect(Math.round(px + Math.sin(-swing * 1.6) * 5) - 2, Math.round(y + h) - 1, 4, 5, look.outline);
      g.rect(Math.round(px + Math.sin(-swing * 1.6) * 5) - 1, Math.round(y + h), 2, 3, col(0xc87a20));
      solid(g, px, y, h * 1.5 + 2, swing, look, (u, v) => {
        const d = bellAt(u, v, h);
        if (d < 0) return d < -1.4 ? false : paint(look.outline);
        const q = (v + h) / (2 * h);
        if (q > 0.6 && q < 0.74) return paint(RED);
        return paint(wink ? 0xfff0b0 : d < 1 && u < 0 ? 0xfff0b0 : u < -h * 0.12 ? 0xffd860 : 0xf0b030);
      });
      break;
    }
    case 'bulb': {
      // one lamp off the string: a diamond of glass in a dark cap, the colours running through it
      const n = Math.floor(time * (k > 0 ? 12 : 1.6) + e.id), c = LIGHTS[n % 5];
      g.glow(x, y, r * 2.6, c, look.stun ? 0.08 : 0.3 + k * 0.4);
      g.quad(x, y - r * 1.1, 0, -2.6, -2.4, 5.2, 4.4, look.outline);
      g.quad(x, y - r * 1.1, 0, -1.6, -1.4, 3.2, 3, col(0x4a7a58));
      solid(g, x, y + 1, r * 1.5 + 2, 0, look, (u, v) => {
        const d = r * 1.15 - Math.abs(u) * 1.25 - Math.abs(v);
        if (d < 0) return d < -1.8 ? false : paint(look.outline);
        return paint(d > r * 0.72 ? 0xffffff : u < 0 && v < 0 ? mix(c, 0xffffff, 0.45) : c, 0.12 + k * 0.3, c);
      });
      break;
    }
    case 'sled': {
      // a long red wedge on two runners, whichever way it is headed
      solid(g, x, y, r * 1.9 + 3, a, look, (u, v) => {
        const av = Math.abs(v), run = Math.min(r * 1.5 - Math.abs(u + 0.5), 0.9 - Math.abs(av - r * 0.86)), w = u > r * 0.5 ? r * 0.62 - (u - r * 0.5) * 0.62 : r * 0.62, body = Math.min(u + r * 1.25, r * 1.5 - u, w - av);
        const d = Math.max(run, body);
        if (d < 0) return d < -1.4 ? false : paint(look.outline);
        if (body < 0) return paint(GOLD);
        if (u < -r * 0.2) {
          // what it carries: two wrapped squares
          const top = v < 0, m = Math.max(Math.abs(u + r * 0.72), Math.abs(av - r * 0.3));
          if (m < r * 0.27) return paint(Math.abs(u + r * 0.72) < 0.8 ? GOLD : top ? 0x3a8ae0 : GREEN);
        }
        return paint(wink ? 0xff9a90 : body < 1.1 ? 0xff7a70 : av < 0.8 ? GOLD : RED);
      });
      if (e.state === 'strike') g.glow(x, y, r * 2.4, 0xffb060, 0.35);
      break;
    }
    default:
      break;
  }
}

// ---------------- the bosses ----------------
const waking = (e: Enemy) => (e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0);

/** 1. the present nobody has opened: when it wakes, the lid comes off and light stands in it */
export const bigbox: Body = (g, e, { x, y, r, time }, look, hurt) => {
  const k = yuleWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 6 : 3.6), air = e.z > 2;
  const rot = air ? Math.sin(time * 9) * 0.16 : k > 0 || wake > 0 ? Math.sin(time * 36) * (0.03 + k * 0.05 + wake * 0.09) : Math.sin(time * 1.7) * 0.03;
  g.glow(x, y, r * 2.4, woke ? 0xffc060 : 0xff5a50, 0.16 + beat * 0.06 + k * 0.3 + wake * 0.5);
  if (woke) rays(g, x, y, 12, time * 0.22, r * 1.24, 15 + beat * 2 + k * 4, 8, 3.4, GOLD, 0xff8a5a, look);
  // small ones circle it in the same plane
  for (let i = 0; i < (woke ? 8 : 5); i++) {
    const q = -time * 0.5 + (i * TAU) / (woke ? 8 : 5), R = r + (woke ? 30 : 17), cx = x + Math.cos(q) * R, cy = y + Math.sin(q) * R;
    block(g, cx, cy, 3, LIGHTS[i % 5], i % 5 === 1 ? RED : GOLD, look);
  }
  const lift = r * (woke ? 0.42 + beat * 0.05 : k * 0.12 + (e.state === 'strike' && e.pattern === 1 ? 0.3 : 0)), edge = -r * 0.44, rib = r * 0.17;
  solid(g, x, y, r * 1.9 + 4, rot, look, (u, v) => {
    const au = Math.abs(u), hw = r;
    // the body below, the lid above it, light in between
    const body = Math.min(hw - au, v - edge, r - v), lv = v + lift, lid = Math.min(r * 1.12 - au, edge + 1 - lv, lv + r * 1.0);
    const d = Math.max(body, lid);
    if (d < 0) {
      if (lift > 1.5 && au < hw - 2 && v < edge && v > edge - lift) return paint(v > edge - 1.5 ? 0xffffff : (Math.floor(u / 3 + time * 7) & 1 ? 0xffe89a : 0xffc850), 0.5, 0xffc860);
      return d < -2 ? false : paint(look.outline);
    }
    const inLid = lid >= 0, dd = inLid ? lid : body;
    if (au < rib) return paint(au > rib - 1 ? 0xb87a20 : u < 0 ? 0xffe89a : GOLD);
    if (!inLid && Math.abs(v - r * 0.28) < rib) return paint(Math.abs(v - r * 0.28) > rib - 1 ? 0xb87a20 : GOLD);
    if (dd > 1.5 && crack(u, v, hurt)) return paint(0xffc860, 0.12, 0xffa040);
    if (dd < 1.6) return paint(inLid ? 0xff8a80 : u < 0 ? 0xf0606a : 0x8a1428);
    // paper printed with little crosses of snow, set like tiles
    const cu = ((u + 60) % 9) - 4.5, cv = ((v + (Math.floor((u + 60) / 9) & 1) * 4.5 + 60) % 9) - 4.5, m = Math.abs(cu) + Math.abs(cv);
    if (m < 2.4 && (Math.abs(cu) < 0.7 || Math.abs(cv) < 0.7)) return paint(inLid ? WHITE : 0xffb8b0);
    return paint(inLid ? 0xe8404e : woke ? 0xc4283a : RED);
  });
  // the bow, on the lid
  const cs = Math.cos(rot), sn = Math.sin(rot), h = r + lift - 1, bx = x + sn * h, by = y - cs * h;
  for (const pass of [0, 1])
    for (const [a, L, W] of [[-0.35, 0.72, 0.34], [Math.PI + 0.35, 0.72, 0.34], [-1.05, 0.5, 0.22], [Math.PI + 1.05, 0.5, 0.22]]) {
      const q = a + rot + Math.sin(time * 3 + a) * 0.05, cx = bx + Math.cos(q) * r * L * 0.5, cy = by + Math.sin(q) * r * L * 0.5, o = pass ? 0 : 1.6;
      g.poly(rhomb(cx, cy, r * L * 0.5 + o, r * W * 0.72 + o, r * L * 0.46 + o, q), pass ? shown(L < 0.6 ? 0xe09a28 : GOLD, look) : look.outline);
      if (pass) g.poly(rhomb(cx, cy, r * L * 0.3, r * W * 0.3, r * L * 0.2, q), shown(0xfff0a8, look));
    }
  g.quad(bx, by, rot, -4, -4, 8, 8, look.outline);
  g.quad(bx, by, rot, -3, -3, 6, 6, shown(0xd08a20, look));
  stance(g, e, x, y, r * 1.5 + 22 + lift);
};

/** 2. the bell of midnight, the twelve hours standing round it and lighting up one by one */
export const bigbell: Body = (g, e, { x, y, r, time }, look, hurt) => {
  const k = yuleWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5 : 3), toll = e.state === 'strike' && e.pattern === 0;
  let sw = Math.sin(time * 1.8) * 0.12;
  if (toll) sw = Math.sin((e.t / 0.58) * Math.PI) * 0.45;
  else if (e.state === 'strike' && e.pattern === 1) sw = (e.sub & 1 ? 1 : -1) * (0.55 - k * 1.1);
  else if (k > 0 || wake > 0) sw = Math.sin(time * 30) * (0.05 + (k + wake) * 0.08);
  g.glow(x, y, r * 2.6, 0xffc050, 0.16 + beat * 0.06 + k * 0.3 + wake * 0.5);
  const H = r * 1.95, lit = Math.floor((time * 1.6) % 13);
  halo(g, x, y, H, 0, 12, woke ? 0xffd878 : 0x8a7a9a, look, 0.55);
  for (let i = 0; i < 12; i++) {
    const a = -TAU / 4 + (i * TAU) / 12, on = woke || i < lit || wake > i / 12, cx = x + Math.cos(a) * H, cy = y + Math.sin(a) * H, big = i % 3 === 0;
    block(g, cx, cy, big ? 3 : 2, on ? (big ? 0xfff0b0 : GOLD) : 0x3a3050, on ? (big ? 0xffffff : 0xffe89a) : 0x5a5078, look);
    if (on) g.glow(cx, cy, big ? 10 : 7, 0xffc860, 0.22);
  }
  // the hands behind it: both at twelve until it wakes
  for (const [q, L, w] of [[woke ? time * 0.9 : 0, H - 8, 1.5], [woke ? time * 0.075 : 0, H - 15, 2.4]]) {
    const a = -TAU / 4 + q;
    g.poly(rhomb(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.5, L * 0.5 + 1.5, w + 1.4, L * 0.5, a), look.outline);
    g.poly(rhomb(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.5, L * 0.5, w, L * 0.5, a), shown(0xffe9b0, look));
  }
  const h = r * 1.18, px = x + Math.sin(sw) * r * 0.35, cl = Math.sin(-sw * 1.5), kx = px + cl * 11, ky = y + h + 1;
  g.quad(kx, ky, sw, -5, -4, 10, 10, look.outline);
  g.quad(kx, ky, sw, -3.6, -3, 7.2, 7.6, shown(0xb86a1c, look));
  solid(g, px, y, h * 1.5 + 3, sw, look, (u, v) => {
    const d = bellAt(u, v, h), q = (v + h) / (2 * h);
    if (d < 0) return d < -2 ? false : paint(look.outline);
    if (d > 1.5 && crack(u, v, hurt)) return paint(0xfff0b0, 0.15, 0xffb040);
    // bands of tile: red, then gold, with a star cut in the middle
    if (q > 0.665 && q < 0.8) return paint(Math.abs(((u + 40) % 6) - 3) < 1.1 ? WHITE : woke ? 0xe8404e : RED);
    if (q < 0.12) return paint(0xd08a20);
    const sv = v - h * -0.08, au = Math.abs(u), av = Math.abs(sv), S = h * 0.4 + beat * 0.8;
    if (Math.max(S - au * 2.6 - av, S - av * 2.6 - au, S * 0.66 - au - av) > 0) return paint(woke || k > 0.5 ? 0xffffff : 0xfff0b8, 0.06 + k * 0.3 + (woke ? 0.2 : 0), 0xffd070);
    if (d < 1.6) return paint(u < 0 || q < 0.2 ? 0xffeca0 : 0x9a5c1c);
    const tile = Math.floor((u + 60) / 6) + Math.floor((v + 60) / 6);
    return paint(u < -h * 0.18 ? (tile & 1 ? 0xffd458 : 0xffcc48) : u > h * 0.28 ? (tile & 1 ? 0xd8942a : 0xce8a24) : tile & 1 ? 0xf4b83c : 0xecae34);
  });
  stance(g, e, x, y, H + 14);
};

/** the outline of the tree: four tiers, each a flight of steps; the trunk below */
function treeAt(u: number, v: number, r: number) {
  const top = -r * 1.75, bot = r * 1.05, au = Math.abs(u), step = r / 7;
  if (v > bot) return Math.min(r * 0.24 - au, r * 1.45 - v);
  if (v < top) return -9;
  const q = (v - top) / (bot - top), tier = Math.min(3, Math.floor(q * 4)), f = q * 4 - tier;
  const w = r * (0.1 + tier * 0.2 + f * 0.56);
  return Math.min(Math.max(step, Math.ceil(w / step) * step) - au, v - top + 1, bot - v + (au < r * 0.24 ? 9 : 0));
}

/** 3. the great tree: a stack of steps hung with lights; when it wakes every light burns and a circle of stars stands round it */
export const xtree: Body = (g, e, { x, y, r, time }, look, hurt) => {
  const k = yuleWind(e), woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 5.5 : 2.8), dim = wake > 0 ? 0.85 - wake * 0.3 : 0;
  const swing = e.state === 'strike' && e.pattern === 4 ? (e.sub & 1 ? 1 : -1) * (0.3 - k * 0.6) : Math.sin(time * 1.3) * 0.025 + (k > 0 ? Math.sin(time * 32) * 0.02 * k : 0);
  const cy = y - r * 0.2;
  g.glow(x, cy, r * 3, woke ? 0xffd070 : 0x4ad870, 0.15 + beat * 0.06 + k * 0.28 + wake * 0.3);
  if (woke) {
    halo(g, x, cy, r * 2.35, time * 0.3, 36, GOLD, look, 0.6);
    for (let i = 0; i < 10; i++) {
      const a = time * 0.35 + (i * TAU) / 10, bx = x + Math.cos(a) * r * 2.35, by = cy + Math.sin(a) * r * 2.35;
      star4(g, bx, by, i & 1 ? 5 : 7, i & 1 ? LIGHTS[i % 5] : 0xffe89a, look);
      g.glow(bx, by, 10, i & 1 ? LIGHTS[i % 5] : 0xffd070, 0.25);
    }
  }
  solid(g, x, cy, r * 2.2, swing, look, (u, v) => {
    const d = treeAt(u, v, r);
    if (d < 0) return d < -2 ? false : paint(look.outline);
    if (v > r * 1.05) return paint(Math.abs(u) > r * 0.24 - 1.4 ? 0x4a2a18 : Math.floor(v / 3) & 1 ? 0x8a5430 : 0x7a4826);
    if (d > 1.5 && crack(u, v, hurt)) return paint(0xffe08a, 0.14, 0xffc050);
    // garlands: slanting lines of lamps that light in turn
    const G = v - u * 0.34 + r * 4, row = Math.floor(G / (r * 0.52)), into = G - row * r * 0.52, along = Math.floor((u + 120) / 5);
    if (into < 3.2) {
      const lamp = ((u + 120) % 5) < 3 && into > 0.4, i = along + row * 2, on = woke || (Math.floor(time * 2.6) + i) % 3 !== 0;
      if (lamp) return paint(on ? mix(LIGHTS[((i % 5) + 5) % 5], 0x101820, dim) : mix(LIGHTS[((i % 5) + 5) % 5], 0x0c2018, 0.6), on && !dim ? 0.16 + k * 0.25 + (woke ? 0.12 : 0) : 0, LIGHTS[((i % 5) + 5) % 5]);
      return paint(mix(woke ? 0xffd878 : 0xe0b048, 0x101820, dim));
    }
    // snow lying on the edge of each step, tiles of green below it
    if (d < 1.7) return paint(mix(woke ? 0xffe9a0 : 0xe8f8ff, 0x101820, dim));
    const cu = Math.floor((u + 119) / 7), cv = Math.floor((v + 119) / 7), pu = (u + 119) - cu * 7, pv = (v + 119) - cv * 7;
    const h = (cu * 13 + cv * 29 + cu * cv * 7) % 11;
    if (h === 0 && Math.max(Math.abs(pu - 3.5), Math.abs(pv - 3.5)) < 2.2) return paint(mix(LIGHTS[(cu + cv) % 5], 0x101820, dim), dim ? 0 : 0.1, LIGHTS[(cu + cv) % 5]);
    if (pu < 1 || pv < 1) return paint(mix(woke ? 0x1a6a4a : 0x175a34, 0x08101a, dim));
    return paint(mix(h < 4 ? 0x2f9a50 : h < 8 ? 0x278544 : 0x3cae5e, 0x08101a, dim));
  });
  // the star on its tip
  const T = r * 1.75 + 5, sx = x + Math.sin(swing) * T, sy = cy - Math.cos(swing) * T, S = r * (woke ? 0.62 : 0.46) + beat + k * 3;
  g.glow(sx, sy, S * 3, 0xffe08a, 0.35 + k * 0.4 + (woke ? 0.2 : 0));
  star4(g, sx, sy, S * 0.72, woke ? 0xffa050 : 0xffc040, look, TAU / 8);
  star4(g, sx, sy, S, 0xffe89a, look);
  g.rect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3, 0xffffff);
  stance(g, e, x, y, r * 2.75);
};

/** a flat star of four points */
export function star4(g: Gfx, x: number, y: number, r: number, c: number, look: Look, rot = 0) {
  for (const [o, col] of [[1.5, look.outline], [0, shown(c, look)]] as const)
    for (const a of [rot, rot + TAU / 4]) g.poly(rhomb(x, y, r + o, r * 0.3 + o * 0.7, r + o, a), col);
}
