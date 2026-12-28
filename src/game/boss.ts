// The six bosses, drawn like the pieces of a falling-block game: plain shapes in flat colour, a frame of one tone
// and a mosaic of flat tiles inside. No lighting, no perspective: everything lies and turns in the same plane.
// What moves is colour: seams that light up, tiles that blink in turn, cracks that open as the body takes damage.
import { swordsman } from './duelArt';
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, mix } from '../engine/math';
import { BERRY, BULBS, HOLLY, SNOW, STAR, XMAS, bulb, candy } from './costume';
import { SLAM_AT, type Enemy } from './enemies';
import { eD, eId, noise, plate } from './floor/common';
import { RISEN } from './kingsArt';
import { ENCORE } from './encoreArt';
import { press, tetra } from './arcadeArt';
import { laby, lock } from './mazersArt';
import { chrome, jackpot } from './pinballArt';
import { flora, selene } from './gardenArt';
import { cantor, prisma } from './choirArt';
import { grab, hero } from './folkArt';
import { uga, warg } from './woodsArt';
import { durgan, krom } from './fortsArt';
import { izak, mortis, valzer } from './keepArt';
import { goliath, matron } from './ruinsBoss';
import { karka, moray } from './tunnelsBoss';
import { omega, serum } from './wardsBoss';
import { corium, manus } from './reactorsBoss';
import { kardia } from './kardiaArt';
import { glide, near, soft } from './supple';
import { aureola, porta } from './heavensArt';
import { bigbell, bigbox, xtree } from './yuleArt';

// ---------------- shapes shared with the lesser foes ----------------
export function ngonRing(g: Gfx, x: number, y: number, r: number, n: number, rot: number, c: number, a = 1) {
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i * TAU) / n, a1 = rot + ((i + 1) * TAU) / n;
    g.line(x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r, c, a);
  }
}
/** a rhombus: front tip, half width, back tip */
export function rhomb(x: number, y: number, front: number, half: number, back: number, a: number) {
  const cs = Math.cos(a), sn = Math.sin(a);
  const P = (u: number, v: number) => [x + u * cs - v * sn, y + u * sn + v * cs];
  return [...P(front, 0), ...P(0, half), ...P(-back, 0), ...P(0, -half)];
}

/** a flashing danger fan on the floor */
export function sector(g: Gfx, x: number, y: number, R: number, a: number, half: number, k: number, blink: boolean) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = a - half + (i / n) * half * 2, a1 = a - half + ((i + 1) / n) * half * 2;
    g.tri(x, y, x + Math.cos(a0) * R, y + Math.sin(a0) * R, x + Math.cos(a1) * R, y + Math.sin(a1) * R, 0xff3040, 0.11 + k * 0.16, true);
  }
  g.arc(x, y, R * Math.max(0.15, k), 1, a - half, a + half, 0xff7080, 0.9);
  g.arc(x, y, R + 1.5, 1, a - half, a + half, 0x100406, 0.6);
  g.arc(x, y, R, 1, a - half, a + half, blink ? 0xffa0ac : 0xe03a4c, 1);
}

// ---------------- the pixel being worked out ----------------
let O = 0; // colour
let glow = 0; // light it gives off, 0..1
let glowC = 0;
export function paint(c: number, light = 0, lightC = c) {
  O = c;
  glow = light;
  glowC = lightC;
  return true;
}

export interface Look {
  flash: boolean;
  stun: boolean;
  outline: number;
}
/** a colour as it looks right now: white when hit, washed out when stunned */
export function shown(c: number, look: Look) {
  if (look.flash) return mix(c, 0xffffff, 0.86);
  if (!look.stun) return c;
  const m = (((c >> 16) & 255) * 3 + ((c >> 8) & 255) * 5 + (c & 255) * 2) / 10 | 0;
  return mix(c, (m << 16) | (m << 8) | Math.min(255, m + 12), 0.72);
}
/** paint a body: `at` works out the pixel at (u, v) in the body's frame, or returns false where there is none */
export function solid(g: Gfx, x: number, y: number, R: number, rot: number, look: Look, at: (u: number, v: number) => boolean) {
  const cs = Math.cos(rot), sn = Math.sin(rot), { w, h, col, L } = g, cx = x + g.ox, cy = y + g.oy;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(w - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(h - 1, Math.ceil(cy + R));
  for (let iy = y0; iy <= y1; iy++)
    for (let ix = x0; ix <= x1; ix++) {
      const dx = ix + 0.5 - cx, dy = iy + 0.5 - cy;
      if (!at(dx * cs + dy * sn, -dx * sn + dy * cs)) continue;
      const i = iy * w + ix, i3 = i * 3, k = look.stun ? glow * 0.15 : glow;
      col[i] = O === look.outline ? O : shown(O, look);
      // a body hides whatever light lay on the ground under it
      L[i3] = (((glowC >> 16) & 255) / 255) * k;
      L[i3 + 1] = (((glowC >> 8) & 255) / 255) * k;
      L[i3 + 2] = ((glowC & 255) / 255) * k;
    }
}

// ---------------- cracks, worked out once ----------------
const CN = 64;
let crackD: Float32Array | null = null, crackAt = new Float32Array(0);
export function wear() {
  if (crackD) return;
  crackD = new Float32Array(CN * CN);
  crackAt = new Float32Array(CN * CN);
  for (let y = 0; y < CN; y++)
    for (let x = 0; x < CN; x++) {
      const i = y * CN + x, j = noise(x / 5, y / 5, 300) * 2.2;
      plate((x + j) / 13, (y - j) / 12, 301);
      crackD[i] = eD * 12.5;
      // each crack opens at its own moment, starting from one end
      crackAt[i] = 0.12 + eId * 0.62 + noise(x / 9, y / 9, 302) * 0.45;
    }
}
/** is this spot cracked open; hurt is how much life is gone, 0..1 */
export function crack(u: number, v: number, hurt: number) {
  const i = ((Math.floor(v) + 32) & 63) * CN + ((Math.floor(u) + 32) & 63);
  return crackAt[i] <= hurt && crackD![i] < 0.62;
}

/** last fold(): distance inward from the nearest side, place along it, which side */
export let fD = 0, fT = 0, fK = 0;
/** fold a regular n-gon with corners at angle 0 onto one side */
export function fold(u: number, v: number, n: number, inr: number) {
  const s = TAU / n, k = Math.round((Math.atan2(v, u) - s / 2) / s), a = (k + 0.5) * s, c = Math.cos(a), q = Math.sin(a);
  fD = inr - (u * c + v * q);
  fT = -u * q + v * c;
  fK = ((k % n) + n) % n;
}
/** how far inside a square of half-diagonal R, turned by `a`, this spot is (corner to corner measure) */
export const inDiamond = (u: number, v: number, R: number, a: number) => {
  const c = Math.cos(a), s = Math.sin(a);
  return R - Math.abs(u * c + v * s) - Math.abs(-u * s + v * c);
};

// ---------------- small companions: they circle in the same plane as the body ----------------
/** a single upright block */
export function block(g: Gfx, x: number, y: number, half: number, fill: number, frame: number, look: Look) {
  const x0 = Math.round(x), y0 = Math.round(y);
  for (let v = -half - 1; v <= half + 1; v++)
    for (let u = -half - 1; u <= half + 1; u++) {
      const m = Math.max(Math.abs(u), Math.abs(v));
      g.px(x0 + u, y0 + v, m > half ? look.outline : shown(m === half || m === 0 || (XMAS && (!u || !v)) ? frame : fill, look));
    }
}
/** a flat sliver */
export function sliver(g: Gfx, x: number, y: number, f: number, h: number, b: number, a: number, c: number, look: Look) {
  g.poly(rhomb(x, y, f + 1.4, h + 1.1, b + 1.4, a), look.outline);
  g.poly(rhomb(x, y, f, h, b, a), shown(c, look));
}

// ---------------- the bosses ----------------
export interface Pose {
  x: number;
  y: number;
  r: number;
  /** windup progress 0..1 */
  k: number;
  time: number;
  outline: number;
}

const LIMBED: string[] = ['goliath', 'matron', 'karka', 'moray', 'serum', 'omega', 'corium', 'manus', 'kardia', 'grab', 'hero', 'uga', 'warg', 'durgan', 'krom', 'mortis', 'izak', 'valzer', 'herald', 'rival', 'seraph'];
const limbed = (e: Enemy) => LIMBED.includes(e.type);
export function drawBoss(g: Gfx, e: Enemy, p: Pose) {
  wear();
  const body = (e.risen && (RISEN[e.type] ?? ENCORE[e.type])) || BODY[e.type] || YULE_BODY[e.type]!;
  const look: Look = { flash: e.flash > 0, stun: e.state === 'stun', outline: p.outline };
  // what it had drawn itself up to is let go, not dropped: the old shapes know no more of their pose than this number.
  // (those that keep a pose of their own, limb by limb, see to it themselves)
  if (!limbed(e)) p.k = clamp(glide(e, 'k', `${e.state}${e.pattern}${e.scene()}`, p.time, [p.k * 60])[0] / 60, 0, 1);
  body(g, e, p, look, clamp(1 - e.hp / e.max, 0, 1));
}

export type Body = (g: Gfx, e: Enemy, p: Pose, look: Look, hurt: number) => void;
export const pulse = (t: number, s: number) => 0.5 + 0.5 * Math.sin(t * s);

// ---- 1. the warden: four blue blocks locked round a turning square ----
const warden: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const rot = e.spin * 0.25, inner = -rot * 2.6, wind = e.state === 'windup', open = wind ? k * k * 2.6 : e.state === 'strike' ? 1.2 : 0;
  const ci = Math.cos(inner), si = Math.sin(inner), well = r * 0.47, beat = pulse(time, 5);
  g.glow(x, y, r * 2, 0x4a90ff, 0.14 + beat * 0.06 + k * 0.35);
  solid(g, x, y, (r + open + 2) * 1.45, rot, look, (u, v) => {
    const P = Math.abs(u) - open, Q = Math.abs(v) - open, out = Math.max(P, Q) - r;
    const w = well - Math.max(Math.abs(u * ci + v * si), Math.abs(-u * si + v * ci));
    if (w > 0) {
      const d = inDiamond(u, v, r * 0.36 + beat * 0.5 + open * 0.4, inner);
      if (d > 0) return paint(d > 2.6 ? 0xffffff : 0x8fe0ff, 0.06 + k * 0.3, 0x6ac0ff);
      return paint(w < 1.4 ? 0xa8d0ff : 0x142a5c);
    }
    if (P < 0 || Q < 0) return out > -1.5 ? false : paint(0x9ae4ff, 0.1 + k * 0.35, 0x6ac0ff);
    if (out > 0) return out > 2 ? false : paint(look.outline);
    const d = -out, lit4 = (u < 0 ? 0 : 1) ^ (v < 0 ? 0 : 1);
    if (d > 1.5 && crack(u, v, hurt)) return paint(0x8fe0ff, 0.12, 0x5ab8ff);
    if (Math.min(P, Q) < 0.6) return paint(0x1c3a78);
    if (d < 2) return paint(0xa8d0ff);
    // a small square set in each corner
    const m = Math.max(Math.abs(P - r + 5.6), Math.abs(Q - r + 5.6));
    if (m < 1.6) return paint(XMAS ? BERRY : 0xd8ecff);
    if (m < 2.6) return paint(XMAS ? SNOW : 0x2450a0);
    // at Christmas each block is a present, tied both ways
    if (XMAS && Math.min(Math.abs(P - r + 5.6), Math.abs(Q - r + 5.6)) < 1.2) return paint(SNOW);
    return paint(lit4 ? 0x4a88e8 : 0x3a72d0);
  });
};

// ---- 2. the red overlord: nine tiles in a gold frame ----
const overlord: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const rot = e.spin * 0.25, wind = e.state === 'windup', beat = pulse(time, 4.2), open = wind ? k * k * 1.6 : e.state === 'strike' || e.state === 'air' ? 0.8 : 0;
  const cell = (r - 2.4) / 1.5;
  g.glow(x, y, r * 2.1, 0xff3048, 0.15 + beat * 0.06 + k * 0.35);
  solid(g, x, y, (r + 2) * 1.45, rot, look, (u, v) => {
    const au = Math.abs(u), av = Math.abs(v), d = r - Math.max(au, av);
    if (d < 0) return d < -2 ? false : paint(look.outline);
    if (d < 2.4 && XMAS) return paint(candy(u + v + 60));
    if (d < 2.4) return paint(Math.abs((au > av ? av : au) - cell / 2) < 0.7 ? 0x9a5c1c : 0xf0b848);
    const cu = Math.round(u / cell), cv = Math.round(v / cell), pu = Math.abs(u - cu * cell), pv = Math.abs(v - cv * cell);
    const pd = cell / 2 - Math.max(pu, pv) - 0.5 - open;
    if (!cu && !cv) {
      const q = inDiamond(u, v, cell * 0.68 + beat * 0.4 + k * 0.8, Math.PI / 4 - rot * 3);
      return q > 0 ? paint(q > 2.8 ? 0xffffff : 0xff9aa0, 0.05 + k * 0.25, 0xff4a5a) : paint(0x4a0a1c);
    }
    if (pd < 0) return paint(mix(0x5c0c20, 0xff7a70, k), k * 0.2, 0xff3a40);
    if (crack(u + 9, v - 5, hurt)) return paint(0x5c0c20);
    // the tiles take turns to brighten, once round the heart
    const corner = !!(cu && cv), turn = Math.max(0, Math.cos(Math.atan2(cv, cu) - time * 2.4)) ** 6;
    if (corner && pu + pv < 2.6) return paint(0xffd878);
    if (!corner && Math.max(pu, pv) < 1.3) return paint(XMAS ? SNOW : 0x8a1830);
    return paint(mix(corner ? (XMAS ? 0x1f9a58 : 0xc42a48) : 0xe84460, 0xff8a94, turn * 0.5));
  });
  for (let i = 0; i < 4; i++) {
    const a = rot * 2 + (i * TAU) / 4 + time * 0.35, R = r + 14 - k * 2, cx = x + Math.cos(a) * R, cy = y + Math.sin(a) * R;
    block(g, cx, cy, 3, 0xe84460, 0xff9aa8, look);
    g.glow(cx, cy, 8, 0xff4a5a, 0.12 + k * 0.35);
  }
};

// ---- 3. the furnace golem: an octagon of eight iron plates, molten seams between them ----
const golem: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const enr = hurt > 0.5, wind = e.state === 'windup', charge = e.pattern === 0 ? k : 0, beat = pulse(time, enr ? 6 : 3.4);
  // the sweep winds the whole body back, then spins it through
  let rot = e.spin * 0.04;
  if (e.pattern === 1 && wind) rot += -k * 0.9;
  else if (e.pattern === 1 && e.state === 'strike') rot += -0.9 + clamp(e.t / 0.15, 0, 1) * 3.2;
  const inr = r * Math.cos(Math.PI / 8), tan = Math.tan(Math.PI / 8), cos8 = Math.cos(Math.PI / 8), out = charge * 2.2 + (enr ? 0.5 : 0), well = r * 0.5;
  const lava = mix(0xe8641a, 0xffc048, clamp(beat * 0.35 + charge * 0.6 + (enr ? 0.25 : 0), 0, 1));
  g.glow(x, y, r * 2, 0xff6a20, 0.18 + beat * 0.04 + charge * 0.2);
  if (enr)
    // square sparks leave through the seams
    for (let i = 0; i < 8; i++) {
      const t = (time * 1.5 + i * 0.37) % 1, a = rot + (i * TAU) / 8, R = r + 1 + t * 9, s = t < 0.4 ? 3 : t < 0.75 ? 2 : 1;
      g.rect(x + Math.cos(a) * R - s / 2, y + Math.sin(a) * R - s / 2, s, s, shown(t < 0.35 ? 0xffd870 : t < 0.7 ? 0xff8a2a : 0xb83c14, look));
    }
  const spin = -time * (0.5 + charge * 2) - rot;
  const cs = Math.cos(spin), sn = Math.sin(spin);
  solid(g, x, y, r + out + 4, rot, look, (u, v) => {
    fold(u, v, 8, inr + out);
    const d = fD, rho = inr + out - d, id = fK;
    if (d < 0) return d < -2 ? false : paint(look.outline);
    if (rho < well + out * 0.6) {
      // one flat pool of heat with a square in it, turning against the body
      const e2 = well + out * 0.6 - rho, m = Math.max(Math.abs(u * cs + v * sn), Math.abs(-u * sn + v * cs));
      if (m < 2.4 + charge * 1.4 + beat * 0.4) return paint(0xfff6d0, 0.1 + charge * 0.3, 0xffd080);
      if (e2 < 1.5) return paint(0x2a1c1a);
      return paint(m < 3.8 + charge * 1.4 + beat * 0.4 ? 0xc04c14 : lava, 0.03 + charge * 0.12, 0xff8a30);
    }
    const seam = ((rho - out) * tan - Math.abs(fT)) * cos8;
    if (seam < 0.6 + charge * 0.9 + (enr ? 0.3 : 0)) return d < 1.6 && !charge ? paint(0x2a1c1a) : paint(lava, 0.05 + charge * 0.12, 0xff7a20);
    if (d > 0.8 && crack(u - 4, v + 7, hurt * 1.1)) return paint(lava, 0.08, 0xff6a18);
    if (XMAS) {
      // icing run along the edge, a sweet pressed into each plate
      if (d < 2.2 + Math.abs(Math.sin(fT * 0.75)) * 1.5) return paint(SNOW);
      const q = Math.hypot(fT, d - 6.2);
      if (q < 2.1) return paint(BULBS[id & 3]);
      if (q < 2.9) return paint(0x2a1c1a);
      return paint(id & 1 ? 0x6c6078 : 0x585068);
    }
    if (d < 1.8) return paint(0xa08872);
    if (Math.max(Math.abs(fT), Math.abs(d - 4.8)) < 1.2) return paint(0xc8b090);
    return paint(id & 1 ? 0x6a564c : 0x594840);
  });
};

// ---- 4. the dusk duelist: a rhombus with a long point, rhombus inside rhombus ----
const duelist: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const enr = hurt > 0.5, guard = e.guarding(), wind = e.state === 'windup', hue = enr ? 0xff6a8a : 0xb08aff;
  let a = soft(e, 'turn', near(e, 'turn', e.state === 'chase' ? e.face : e.atk), time, e.state === 'strike' ? 40 : 13), swing = 0;
  // every cut of the combo whips the body across
  if (e.state === 'strike' && e.pattern === 0) {
    const since = e.t - e.comboAt(Math.max(0, e.sub - 1)), side = (e.sub - 1) % 2 ? -1 : 1;
    if (e.sub > 0 && since < 0.12) {
      swing = side * (1 - since / 0.12);
      a += swing * 1.2;
    }
  }
  const F = r * 2, W = r * 0.92, B = r * 1.3;
  if (swing) for (let i = 3; i > 0; i--) g.poly(rhomb(x, y, F, W, B, a + swing * i * 0.3), hue, 0.34 - i * 0.08, true);
  g.glow(x, y, r * 2.4, hue, 0.13 + k * 0.35 + Math.abs(swing) * 0.3);
  const lf = Math.hypot(F, W), lb = Math.hypot(B, W), beat = pulse(time, 4), frame = XMAS ? STAR : enr ? 0xff8aa4 : 0xc8acff;
  solid(g, x, y, F + 4, a, look, (u, v) => {
    const av = Math.abs(v), fore = u > 0, d = fore ? (W * F - W * u - F * av) / lf : (W * B + W * u - B * av) / lb;
    if (d < 0) return d < -1.7 ? false : paint(look.outline);
    if (d < 1.7) return paint(frame, k * 0.2 + Math.abs(swing) * 0.35, hue);
    if (d > 2.4 && crack(u + 13, v + 3, hurt * 0.7)) return paint(frame, 0.14, hue);
    const m = (fore ? u / F : -u / B) + av / W;
    if (m < 0.27 + beat * 0.03 + k * 0.06) return paint(0xffffff, 0.08 + k * 0.3, hue);
    if (m < 0.42) return paint(0x241844);
    // the same shape again and again, a brighter one growing outward
    const band = m * 1.6 - time * 0.7;
    if (XMAS) return paint(band - Math.floor(band) < 0.36 ? (Math.floor(band) & 1 ? BERRY : SNOW) : enr ? 0x8a3a78 : 0x6248b4);
    return paint(band - Math.floor(band) < 0.3 ? (enr ? 0xb84878 : 0x8a68d8) : 0x5640a0);
  });
  const n = enr ? 3 : 2, D = F + 5;
  for (let i = 0; i < n; i++) {
    const oa = time * (enr ? 3 : 2) + (i * TAU) / n;
    sliver(g, x + Math.cos(oa) * D, y + Math.sin(oa) * D, 5, 1.7, 3, oa + Math.PI / 2, frame, look);
  }
  if (e.state === 'strike' && !guard) g.glowLine(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * F, y + Math.sin(a) * F, 3, hue, 0.3);
  const up = soft(e, 'ward', guard ? 1 : 0, time, 16);
  if (up > 0.05) {
    // a hexagonal ward, opening out from its point and closing on it again: panes that light one after another
    const R = (r + 12) * (0.45 + 0.55 * up), rot = a + Math.PI / 6;
    for (let i = 0; i < 6; i++) {
      const a0 = rot + (i * TAU) / 6, a1 = a0 + TAU / 6, sh = Math.max(0, Math.sin(time * 6 - i * 1.05)), low = R * 0.8;
      const pt = (b: number, q: number) => [x + Math.cos(b) * q, y + Math.sin(b) * q];
      g.poly([...pt(a0, R), ...pt(a1, R), ...pt(a1, low), ...pt(a0, low)], 0xa88cff, (0.16 + sh * 0.3) * up, true);
    }
    ngonRing(g, x, y, R, 6, rot, 0xf0e8ff, up);
    ngonRing(g, x, y, R * 0.8, 6, rot, 0x8a6ae0, 0.8 * up);
    g.glow(x + Math.cos(a) * R, y + Math.sin(a) * R, 15, 0xb08aff, (0.35 + e.guardCd * 2) * up);
  }
  if (wind && e.pattern === 3)
    for (let i = 0; i < e.marks.length; i += 2) {
      const mx = e.marks[i], my = e.marks[i + 1] - 6 + Math.sin(time * 8 + i) * 1.5;
      sliver(g, mx, my, 8, 2.1, 4.5, Math.atan2(e.ty - my - 6, e.tx - mx), 0xc8acff, { ...look, flash: false });
      g.glow(mx, my, 8, 0xb08aff, 0.5);
    }
};

// ---- 5. the frost crystal: a tall diamond laid out in sixteen small ones ----
const crystal: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const enr = hurt > 0.5, wind = e.state === 'windup';
  let rr = r;
  if (e.state === 'strike' && e.pattern === 1) {
    // it shrinks to a glint when it blinks
    const step = e.blinkStep(), ph = (e.t - e.sub * step) / step;
    rr = ph < SLAM_AT ? r * Math.max(0.12, 1 - ph / 0.4) : r * Math.min(1, 0.3 + (ph - SLAM_AT) * 5);
  }
  g.glow(x, y, rr * 2.2, enr ? 0xbff8ff : 0x6adcff, 0.14 + k * 0.35 + (enr ? 0.08 : 0));
  const W = rr * 0.9, H = rr * 1.28, side = (W * H) / Math.hypot(W, H);
  solid(g, x, y, H + 3, Math.sin(time * 0.8) * 0.12, look, (u, v) => {
    const p = u / W + v / H, q = u / W - v / H, d = (1 - Math.max(Math.abs(p), Math.abs(q))) * side;
    if (d < 0) return d < -1.8 ? false : paint(look.outline);
    if (d < 1.6) return paint(0xc8f8ff);
    if (d > 2 && crack(u + 20, v - 11, hurt)) return paint(0xffffff, 0.16, 0xa0ecff);
    const heart = Math.max(Math.abs(p), Math.abs(q));
    if (heart < 0.25 + k * 0.12) return paint(0xffffff, 0.06 + k * 0.3, 0x9aecff);
    // tile lines, then the tiles: two blues, with a gleam that steps across them
    const P = (p + 1) * 2, Q = (q + 1) * 2, ip = Math.floor(P), iq = Math.floor(Q);
    if (Math.min(P - ip, Q - iq) * side * 0.5 < 0.8 || heart < 0.33) return paint(0x1c5a80);
    const wave = Math.max(0, Math.sin((ip - iq) * 0.8 - time * 3.2)) ** 4;
    return paint(mix((ip + iq) & 1 ? 0x3a9cc4 : XMAS ? (ip & 1 ? BERRY : 0xf0faff) : 0x5cc4e4, 0xd8fbff, wave * 0.5 + k * 0.3));
  });
  const n = enr ? 6 : 4, D = H + 8 - k * 2;
  for (let i = 0; i < n; i++) {
    const oa = time * (enr ? 1.6 : 1.1) + (i * TAU) / n;
    sliver(g, x + Math.cos(oa) * D, y + Math.sin(oa) * D, 4.6, 2.6, 4.6, -Math.PI / 2, 0x9aecff, look);
  }
};

// ---- 6. the crown of ice: a dark octagon with a star let into it, six blocks in its orbit ----
const crown: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const enr = hurt > 0.5, wind = e.state === 'windup', hue = enr ? 0xffb0d8 : 0xc0d0ff, rot = e.spin * 0.06, beat = pulse(time, 3.4);
  const inr = r * Math.cos(Math.PI / 8), star = (inr - 1.6) * 0.72, D = r + 12;
  g.glow(x, y, r * 2.3, hue, 0.12 + beat * 0.04 + k * 0.32);
  solid(g, x, y, r + 4, rot, look, (u, v) => {
    fold(u, v, 8, inr);
    const d = fD, id = fK;
    if (d < 0) return d < -2 ? false : paint(look.outline);
    const c = inDiamond(u, v, r * 0.36 + beat * 0.4 + k * 1.4, -rot * 3 - time * 0.4);
    if (c > 0) return paint(c > 3 ? 0xffffff : enr ? 0xffa8d4 : 0xb8c8f8, 0.05 + k * 0.3, hue);
    if (d < 2) return paint(enr ? 0xffd0e8 : 0xe0e8ff);
    if (crack(u - 17, v + 13, hurt)) return paint(hue, 0.14);
    // an eight-pointed star: two squares, one turned by an eighth
    const far = Math.min(Math.max(Math.abs(u), Math.abs(v)), (Math.abs(u) + Math.abs(v)) * Math.SQRT1_2) - star;
    if (Math.abs(far) < (XMAS ? 0.9 : 0.6)) return paint(XMAS ? STAR : enr ? 0xffa8d4 : 0xb8c8f8, k * 0.25, hue);
    if (far < 0) return paint(enr ? 0x3c1c48 : 0x232a54);
    // the points of the star blink one after another
    const on = Math.max(0, Math.cos((id * TAU) / 8 - time * 3)) ** 8;
    if (XMAS) return paint(bulb(id, Math.min(1, on + k * 0.4)), on * 0.15);
    return paint(mix(enr ? 0x7a3468 : 0x46528e, hue, on * 0.6 + k * 0.3));
  });
  const n = 40, spin = time * (enr ? 1.5 : 1);
  for (let i = 0; i < n; i++) g.blend(x + Math.cos((i / n) * TAU) * D, y + Math.sin((i / n) * TAU) * D, hue, 0.22);
  // fewer blocks while they are out as saws
  for (let i = e.state === 'strike' && e.pattern === 0 && e.t < 1.4 ? (enr ? 5 : 3) : 0; i < 6; i++) {
    const oa = spin + (i * TAU) / 6, cx = x + Math.cos(oa) * D, cy = y + Math.sin(oa) * D;
    block(g, cx, cy, XMAS ? 3 : 2, XMAS ? (i & 1 ? HOLLY : BERRY) : enr ? 0xf08cc4 : 0x93a4e0, XMAS ? SNOW : enr ? 0xffd0e8 : 0xe0e8ff, look);
    g.glow(cx, cy, 7, hue, 0.12 + k * 0.3);
  }
  if (e.state === 'strike' && e.pattern === 2 && e.struck) g.glowLine(x, y, x + Math.cos(e.atk) * r * 2, y + Math.sin(e.atk) * r * 2, 3, hue, 0.4);
};

const BODY: Partial<Record<Enemy['type'], Body>> = { warden, overlord, golem, duelist, crystal, crown };
const YULE_BODY: Partial<Record<Enemy['type'], Body>> = {
  get bigbox() { return bigbox; },
  get bigbell() { return bigbell; },
  get xtree() { return xtree; },
  get press() { return press; },
  get tetra() { return tetra; },
  get lock() { return lock; },
  get laby() { return laby; },
  get chrome() { return chrome; },
  get jackpot() { return jackpot; },
  get porta() { return porta; },
  get aureola() { return aureola; },
  get flora() { return flora; },
  get selene() { return selene; },
  get prisma() { return prisma; },
  get cantor() { return cantor; },
  get grab() { return grab; },
  get hero() { return hero; },
  get uga() { return uga; },
  get warg() { return warg; },
  get durgan() { return durgan; },
  get krom() { return krom; },
  get mortis() { return mortis; },
  get izak() { return izak; },
  get valzer() { return valzer; },
  get goliath() { return goliath; },
  get matron() { return matron; },
  get karka() { return karka; },
  get moray() { return moray; },
  get serum() { return serum; },
  get omega() { return omega; },
  get corium() { return corium; },
  get manus() { return manus; },
  get kardia() { return kardia; },
  get herald() { return swordsman; },
  get rival() { return swordsman; },
  get seraph() { return swordsman; },
};
