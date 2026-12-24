// The last boss: the cube every piece was cut from. Eight four-square pieces locked round a turning heart, a
// flat ring of gold behind it, and the emblems of the three kings on that ring. As it loses strength the pieces come
// apart, then leave it altogether. This file is what it does and what it looks like; finale.ts stages it.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, mix, rand } from '../engine/math';
import { crack, inDiamond, rhomb, shown, wear, type Look } from './boss';
import { SNOW, STAR, XMAS, bulb } from './costume';
import type { Enemy } from './enemies';
import type { Run } from './run';
import { DROP, LINE, SWEEP } from './zones';

// ---------------- scenes: played as a long 'recover', so they reach every screen by themselves ----------------
export const BIRTH = 10, SHIFT = 11, FALL = 12;
export const LENGTH: Record<number, number> = { [BIRTH]: 6.8, [SHIFT]: 2.6, [FALL]: 3.9 };
/** birth: when each emblem drops into the seal, when they meet, when the pieces lock, when it opens */
export const SOCKET = [0.9, 1.35, 1.8], MEET = 2.8, OPEN = 4.95;
const ORDER = [3, 6, 2, 7, 5, 0, 4, 1], LOCKS = [3.05, 3.4, 3.7, 3.94, 4.14, 4.3, 4.43, 4.54];
export const lockAt = (i: number) => LOCKS[ORDER.indexOf(i)];
export const POP = 0.6;
/** fall: when each piece breaks, when the heart starts to go out */
export const BREAK = [0.6, 1.02, 1.4, 1.73, 2.0, 2.22, 2.4, 2.54], OUT = 2.75;

export const KINGS = ['overlord', 'duelist', 'crown'] as const;
export const KING_C = [0xff5a6e, 0xb08aff, 0x8ad8ff];
const GOLD = 0xf0b848;

// ---------------- the pieces ----------------
const C = 9;
const PLAN = '004111' + '044451' + '07..55' + '77..52' + '376662' + '333622';
const at = (x: number, y: number) => (x < 0 || y < 0 || x > 5 || y > 5 ? '.' : PLAN[y * 6 + x]);
interface Piece {
  cells: [number, number][];
  /** its middle, seen from the heart */
  mx: number;
  my: number;
}
export const PIECES: Piece[] = [];
for (let i = 0; i < 8; i++) {
  const cells: [number, number][] = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if (at(x, y) === String(i)) cells.push([x, y]);
  PIECES.push({ cells, mx: (cells.reduce((a, c) => a + c[0], 0) / 4 - 2.5) * C, my: (cells.reduce((a, c) => a + c[1], 0) / 4 - 2.5) * C });
}

/** its bearing from the heart, and its place in the circle by that bearing, so none has to cross another */
const BEAR = PIECES.map((p) => Math.atan2(p.my, p.mx));
const SLOT = BEAR.map((b) => BEAR.filter((q) => q < b).length);

/** where the middle of piece i is, from the middle of the body; null while it is not there */
export function pieceAt(e: Enemy, i: number, k: number, time: number): [number, number] | null {
  const p = PIECES[i], sc = e.scene(), t = e.t, d = Math.hypot(p.mx, p.my) || 1, ux = p.mx / d, uy = p.my / d;
  if (sc === BIRTH) {
    const f = (lockAt(i) - t) / 0.34;
    if (f > 1) return null;
    return [p.mx, p.my - (f > 0 ? (1 - (1 - f) * (1 - f)) * 190 : 0)];
  }
  if (sc === FALL && t >= BREAK[i]) return null;
  if (e.phase === 0) return [p.mx, p.my];
  let apart = 3.4 + Math.sin(time * 2.2) * 0.8 + k * 2.4;
  const popped = sc === SHIFT ? t - POP : 9;
  if (e.phase === 1) {
    if (popped < 0) apart = Math.max(0, Math.sin(t * 90) * 0.8);
    else if (popped < 1.4) apart = mix2(3.4, 17, Math.sin(Math.min(1, popped / 1.4) * Math.PI) ** 0.7);
    return [p.mx + ux * apart, p.my + uy * apart];
  }
  // broken off: they circle the bare heart, upright, all in one plane
  const a = time * 0.9 + (SLOT[i] * TAU) / 8, R = 40 - k * 5 + Math.sin(time * 1.7) * 1.5;
  if (popped < 0) return [p.mx + ux * (3.4 + Math.sin(t * 90)), p.my + uy * 3.4];
  // thrown outward, then swept round into the circle together
  const f = clamp(popped / 1.7, 0, 1), q = ease.inOutSine(f), r = mix2(d, R, ease.outCubic(f)) + Math.sin(f * Math.PI) * 22;
  const first = SLOT.indexOf(0), all = angDiff(BEAR[first], time * 0.9), b = BEAR[i] + (all + angDiff(BEAR[i] + all, a)) * q;
  return [Math.cos(b) * r, Math.sin(b) * r];
}
const mix2 = (a: number, b: number, f: number) => a + (b - a) * f;

/** a pixel of the body: it hides the light lying on the ground behind it */
function dot(g: Gfx, x: number, y: number, c: number, light = 0) {
  const ix = x + g.ox, iy = y + g.oy;
  if (ix < 0 || iy < 0 || ix >= g.w || iy >= g.h) return;
  const i = iy * g.w + ix;
  g.col[i] = c;
  g.L[i * 3] = (((c >> 16) & 255) / 255) * light;
  g.L[i * 3 + 1] = (((c >> 8) & 255) / 255) * light;
  g.L[i * 3 + 2] = ((c & 255) / 255) * light;
}

const PALE = [0xff8a98, 0xc4a4ff, 0xa4e4ff];
const DEEPC = [0x7e1c34, 0x46308e, 0x255a8c];
/** the colours of piece i: fill, edge, inset */
export function paletteOf(phase: number, i: number, lit: number): [number, number, number] {
  // at Christmas the dark ones come wrapped: red, green
  if (phase === 0 && XMAS) return [mix(i & 1 ? 0x176a44 : 0x96203a, 0xffe0a0, lit * 0.6), mix(i & 1 ? 0x44b07c : 0xe0566c, 0xffffff, lit), STAR];
  if (phase === 0) return [mix(i & 1 ? 0x231c38 : 0x1a1530, 0xd89a34, lit * 0.8), mix(0x5a4a80, 0xffe6a0, lit), mix(0x342a52, 0xfff0c0, lit)];
  if (phase === 1) {
    const q = i % 3;
    return [mix(DEEPC[q], PALE[q], lit * 0.6), PALE[q], mix(DEEPC[q], PALE[q], 0.35 + lit * 0.5)];
  }
  return [mix(0xd8922c, 0xfff0c0, lit * 0.7), 0xffe8a8, mix(0xa8661c, 0xffffff, lit)];
}

/** piece i with its middle at (x, y) */
export function drawPiece(g: Gfx, i: number, x: number, y: number, pal: [number, number, number], look: Look, hurt = 0, light = 0) {
  const p = PIECES[i], id = String(i), bx = Math.round(x - p.mx - 3 * C), by = Math.round(y - p.my - 3 * C);
  for (const [cx, cy] of p.cells)
    for (let v = -1; v <= C; v++)
      for (let u = -1; u <= C; u++) {
        const px = bx + cx * C + u, py = by + cy * C + v;
        if (u < 0 || v < 0 || u === C || v === C) {
          // the dark outline, only where the piece ends
          const nx = cx + (u < 0 ? -1 : u === C ? 1 : 0), ny = cy + (v < 0 ? -1 : v === C ? 1 : 0);
          if (at(nx, ny) !== id) dot(g, px, py, look.outline);
          continue;
        }
        const edge = (u === 0 && at(cx - 1, cy) !== id) || (v === 0 && at(cx, cy - 1) !== id) || (u === C - 1 && at(cx + 1, cy) !== id) || (v === C - 1 && at(cx, cy + 1) !== id);
        const m = Math.max(Math.abs(u - 4), Math.abs(v - 4));
        if (!edge && hurt && crack(cx * C + u - 27, cy * C + v - 27, hurt)) dot(g, px, py, 0xffd878, 0.1);
        else if (XMAS && !edge) {
          // a ribbon along the piece, knotted where it turns
          const lr = at(cx - 1, cy) === id || at(cx + 1, cy) === id, ud = at(cx, cy - 1) === id || at(cx, cy + 1) === id, a = Math.abs(v - 4), b = Math.abs(u - 4), wrapped = pal[2] === STAR, tie = wrapped ? STAR : SNOW, w = wrapped ? 2 : 1;
          const on = (lr && a < w) || (ud && b < w), knot = lr && ud && m < w + 1;
          dot(g, px, py, shown(knot ? (m < w ? SNOW : mix(pal[0], 0x000000, 0.35)) : on ? tie : pal[0], look), light);
        } else dot(g, px, py, shown(edge ? pal[1] : m === 2 ? pal[2] : pal[0], look), light);
      }
}

/** the emblem of a fallen king: red tiles in gold, a violet rhombus, a star of ice */
export function drawEmblem(g: Gfx, kind: number, x: number, y: number, s: number, a: number, light = 0.3) {
  const c = KING_C[kind], O = 0x0c0a14;
  g.glow(x, y, s * 3, c, light);
  if (kind === 0) {
    const h = Math.round(s * 0.85);
    for (let v = -h - 1; v <= h + 1; v++)
      for (let u = -h - 1; u <= h + 1; u++) {
        const m = Math.max(Math.abs(u), Math.abs(v));
        dot(g, Math.round(x) + u, Math.round(y) + v, m > h ? O : m === h ? GOLD : !u || !v ? 0x5c0c20 : 0xf04a62);
      }
  } else if (kind === 1) {
    g.poly(rhomb(x, y, s * 1.5 + 1.6, s * 0.75 + 1.4, s * 1.5 + 1.6, a), O);
    g.poly(rhomb(x, y, s * 1.5, s * 0.75, s * 1.5, a), 0xc8acff);
    g.poly(rhomb(x, y, s * 0.9, s * 0.42, s * 0.9, a), 0x4a3490);
    g.poly(rhomb(x, y, s * 0.45, s * 0.25, s * 0.45, a), 0xffffff);
  } else {
    const sq = (r: number, rot: number) => [0, 1, 2, 3].flatMap((q) => [x + Math.cos(rot + (q * TAU) / 4) * r, y + Math.sin(rot + (q * TAU) / 4) * r]);
    for (const [r, col] of [[s * 1.25 + 1.4, O], [s * 1.25, 0xd8f0ff], [s * 0.72, 0x34508e]] as const) {
      g.poly(sq(r, a), col);
      g.poly(sq(r, a + TAU / 8), col);
    }
    g.disc(x, y, s * 0.3, 0xffffff);
  }
}

// ---------------- the body ----------------
export function drawOrigin(g: Gfx, e: Enemy, k: number, time: number, outline: number) {
  wear();
  const sc = e.scene(), t = e.t, look: Look = { flash: e.flash > 0, stun: e.state === 'stun', outline }, ph = e.phase;
  const x = Math.round(e.x + (sc === SHIFT && t < POP ? Math.sin(t * 95) * 2 : 0)), y = Math.round(e.y - e.z + (sc ? 0 : Math.sin(time * 1.6) * 1.5));
  if (sc === BIRTH && t < MEET) return;
  const beat = 0.5 + 0.5 * Math.sin(time * (3 + ph));
  // how much of the ring stands: it unfolds at the end of the birth and goes out with the pieces
  const ring = sc === BIRTH ? ease.outCubic(clamp((t - OPEN) / 0.7, 0, 1)) : sc === FALL ? clamp(1 - (t - 0.4) / 2.2, 0, 1) : 1;
  const going = sc === FALL ? clamp((t - OUT) / 0.8, 0, 1) : 0;
  const span = e.max * (ph === 2 ? 0.34 : 0.33), hurt = clamp((e.max * [1, 0.67, 0.34][ph] - e.hp) / span, 0, 1) * 0.8;

  if (ring > 0) {
    const R = (ph === 2 ? 58 : 48) + k * 3, rot = time * 0.12 * (1 + ph * 0.6), n = 16;
    g.glow(x, y, R * 1.9 * ring, ph === 2 ? 0xffd070 : 0xd89a3a, 0.2 + beat * 0.05 + k * 0.2);
    for (let i = 0; i < n; i++) {
      const a = rot + (i * TAU) / n, long = i % 2 === 0, len = (long ? 15 : 8) * ring + (long ? k * 4 + ph * 2 : 0), r0 = R + 4;
      const bx = x + Math.cos(a) * r0, by = y + Math.sin(a) * r0;
      g.poly(rhomb(bx, by, len + 1.4, long ? 3.4 : 2.7, 4.4, a), outline);
      g.poly(rhomb(bx, by, len, long ? 2.2 : 1.5, 3, a), shown(long ? GOLD : 0xa87830, look));
    }
    const m = Math.ceil(R * TAU);
    for (let i = 0; i < m * ring; i++) {
      const a = rot + (i / m) * TAU, c = Math.cos(a), s = Math.sin(a);
      dot(g, Math.round(x + c * (R + 1)), Math.round(y + s * (R + 1)), shown(GOLD, look), 0.06);
      dot(g, Math.round(x + c * R), Math.round(y + s * R), shown(XMAS ? (i % 12 < 4 ? bulb(Math.floor(i / 12), Math.max(0, Math.sin(time * 3 + Math.floor(i / 12) * 1.7))) : 0x1f7a4a) : i % 12 < 6 ? 0xffe2a0 : 0xa87830, look));
    }
    // three emblems on the ring
    if (ring > 0.6)
      for (let i = 0; i < 3; i++) {
        const a = -time * 0.5 + (i * TAU) / 3, on = e.pattern === 1 && e.state !== 'recover' && e.marks.includes(i);
        drawEmblem(g, i, x + Math.cos(a) * R, y + Math.sin(a) * R, on ? 6 + k * 1.5 : 5, a, on ? 0.35 + k * 0.4 : 0.16);
      }
  }

  // the heart
  const born = sc === BIRTH ? clamp((t - 4.54) / 0.4, 0, 1) : 1, power = Math.max(k, sc === BIRTH ? clamp(1 - Math.abs(t - OPEN) / 0.5, 0, 1) : 0);
  const ci = time * (0.7 + ph * 0.3) + k * k * 1.6;
  if (ph < 2 || (sc === SHIFT && t < POP)) {
    const H = C + 1, r = (C * 0.95 + beat * 0.6 + power * 2) * born, wide = ph ? 5 : 0;
    g.glow(x, y, 26 + power * 40, 0xffd078, 0.25 + power * 0.7);
    for (let v = -H - wide; v < H + wide; v++)
      for (let u = -H - wide; u < H + wide; u++) {
        const d = inDiamond(u + 0.5, v + 0.5, r, ci);
        if (d > 0) dot(g, x + u, y + v, shown(d > 3.4 ? 0xffffff : 0xffd478, look), 0.08 + power * 0.4);
        else if (Math.max(Math.abs(u + 0.5), Math.abs(v + 0.5)) < H) dot(g, x + u, y + v, shown(d > -1.3 ? 0x7a4e18 : 0x0e0b18, look));
      }
  } else {
    // laid bare: a black square with fire standing round its edge
    const r = (19 + beat + k * 3) * (1 - ease.inCubic(going)), R = Math.ceil(r) + 14;
    if (r > 0.5) {
      const lit = 1 - going;
      g.glow(x, y, 60 + k * 30, 0xffc860, (0.5 + beat * 0.12 + k * 0.3) * lit);
      for (let v = -R; v <= R; v++)
        for (let u = -R; u <= R; u++) {
          const d = inDiamond(u, v, r, ci);
          if (d > 3.2) dot(g, x + u, y + v, shown(d > 6.4 && d < 7.6 ? 0x6a4418 : 0x05040a, look));
          else if (d > 1.2) dot(g, x + u, y + v, 0xffffff, 0.35 * lit);
          else if (d > 0) dot(g, x + u, y + v, 0xffd060, 0.2 * lit);
          else if (d > -13) {
            // tongues of light, square and flat like everything else about it
            const a = Math.floor(((Math.atan2(v, u) + time * 0.25) / TAU) * 28), h = 3 + 9 * Math.abs(Math.sin(a * 12.9 + Math.floor(time * 9) * 1.7)) * (0.5 + k * 0.6);
            if (-d < h * lit) dot(g, x + u, y + v, -d < h * 0.45 ? 0xffd870 : 0xe08a2a, 0.12);
          }
        }
    }
  }

  // the pieces, each taking its turn to light up
  for (let i = 0; i < 8; i++) {
    const q = pieceAt(e, i, k, time);
    if (!q) continue;
    let lit = Math.max(0, Math.cos((i * TAU) / 8 - time * (1.6 + ph * 0.5))) ** 6;
    lit = Math.max(lit, k * (0.4 + 0.4 * Math.sin(time * 26 + i)));
    let palPh = ph, white = 0;
    if (sc === BIRTH) {
      const since = t - lockAt(i);
      lit = since > 0 ? Math.max(0, 1 - since * 3) : 0;
      // the last row closes: everything flashes at once
      if (t > 4.6) white = clamp(1 - Math.abs(t - OPEN) / 0.35, 0, 1);
    } else if (sc === SHIFT) {
      if (t < POP) {
        palPh = ph - 1;
        lit = 0.5 + 0.5 * Math.sin(t * 60 + i);
      } else white = clamp(1 - (t - POP) * 2, 0, 1);
    } else if (sc === FALL) white = clamp(1 - (BREAK[i] - t) / 0.22, 0, 1);
    const pal = paletteOf(palPh, i, lit).map((c) => mix(c, 0xffffff, white)) as [number, number, number];
    drawPiece(g, i, x + q[0], y + q[1], pal, look, hurt, lit * 0.12 + white * 0.4);
    if (ph === 2 && sc !== FALL) g.glow(x + q[0], y + q[1], 13, 0xffc050, 0.14 + lit * 0.2);
  }

  // the gold that held it together: a whole frame, then only its corners
  if (ph < 2 && (sc !== BIRTH || t > 4.54) && !(ph === 1 && sc === SHIFT && t < POP)) {
    const shut = sc === BIRTH ? ease.outCubic(clamp((t - 4.54) / 0.32, 0, 1)) : 1, h = ph ? 31 + Math.round(6 + k * 3) : 27, len = ph ? 13 : h * shut;
    for (let q = -h - 3; q < h + 3; q++) {
      const near = h + 3 - Math.abs(q + 0.5);
      if (ph ? near > len : near > len + 3) continue;
      for (let w = 0; w < 4; w++) {
        const c = w === 3 ? outline : w === 0 || w === 2 || !((q + h) % C) ? 0xa87428 : 0xffd070, o = h + w;
        if (w < 3 && near < 3 - w) continue;
        dot(g, x + q, y - o - 1, shown(c, look));
        dot(g, x + q, y + o, shown(c, look));
        dot(g, x - o - 1, y + q, shown(c, look));
        dot(g, x + o, y + q, shown(c, look));
      }
    }
  }
  if (e.state === 'strike' && e.pattern === 5) g.glow(x, y, 60, 0xffc860, 0.35);
}

// ---------------- warnings that belong to its own body ----------------
const WIND = [0.5, 0.7, 0.35, 0.4, 0.4, 0.8];
export const windOf = (e: Enemy) => (e.state === 'windup' ? clamp(e.t / WIND[e.pattern], 0, 1) : e.state === 'strike' && e.pattern === 5 ? clamp((e.t - e.sub * RUSH - DASH) / AIM, 0, 1) : 0);
const DASH = 0.4, AIM = 0.6, RUSH = DASH + AIM;

export function originFloor(g: Gfx, e: Enemy, time: number) {
  const k = windOf(e), blink = Math.sin(time * 40) > 0;
  if (e.pattern === 5 && k > 0) {
    // the lane of the next charge
    const c = Math.cos(e.atk), s = Math.sin(e.atk), L = 190, h = e.r * 0.8;
    const P = (u: number, v: number) => [e.x + u * c - v * s, e.y + u * s + v * c] as const;
    g.poly([...P(0, -h), ...P(L, -h), ...P(L, h), ...P(0, h)], 0xff3040, 0.1 + k * 0.16, true);
    for (const v of [-h, h]) g.line(...P(0, v), ...P(L, v), blink && k > 0.6 ? 0xffffff : 0xff5464, 0.9);
    for (let i = 0; i < 4; i++) {
      const u = ((i / 4 + time * 1.4) % 1) * L * k;
      g.line(...P(u, -h * 0.5), ...P(u + 9, 0), 0xff8a96, 0.8);
      g.line(...P(u, h * 0.5), ...P(u + 9, 0), 0xff8a96, 0.8);
    }
  }
  if (e.state === 'air') {
    const f = clamp(e.t / (UP + HANG), 0, 1);
    g.disc(e.tx, e.ty, SLAM, 0xff3040, 0.1 + f * 0.16, true);
    g.ring(e.tx, e.ty, SLAM * f, 1, 0xff8a96, 0.9);
    g.ring(e.tx, e.ty, SLAM, 1, blink && f > 0.6 ? 0xffffff : 0xff5464, 1);
  }
}

// ---------------- what it does ----------------
const UP = 0.6, HANG = 0.4, DOWN = 0.13, SLAM = 52;
const RADIUS = [30, 31, 24];
export const radiusOf = (phase: number) => RADIUS[phase];

/** the scenes come before everything else; true while one is playing */
export function originScene(e: Enemy, run: Run) {
  const sc = e.scene();
  if (sc) {
    if (e.t < LENGTH[sc]) return true;
    if (sc === FALL) {
      run.bossFell(e);
      return true;
    }
    e.state = 'chase';
    e.t = 0;
    e.pattern = 0;
    e.cd = sc === BIRTH ? 0.7 : 0.4;
    return false;
  }
  if (e.hp > e.least() + 0.01) return false;
  // a third of its strength is gone: it changes, or it falls
  if (e.phase < 2) {
    e.phase++;
    e.pattern = SHIFT;
  } else e.pattern = FALL;
  e.r = radiusOf(e.phase);
  e.state = 'recover';
  e.sub = LENGTH[e.pattern];
  e.t = e.stun = e.z = e.kx = e.ky = 0;
  e.marks = [];
  run.clearSky();
  return true;
}

export function originUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const p = run.player, ph = e.phase;
  const drop = (x: number, y: number, w: number) => {
    const s = Math.floor(rand(0, 28));
    run.zone({ k: DROP, x, y, a: s, n: 0, v: 0, w, d: 0, dmg: e.dmg * 0.6, c: ph === 2 ? GOLD : [0xe04a62, 0x8a68e0, 0x4a9ad8, GOLD][s % 4] });
  };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const mv = d > 80 ? 1 : d < 55 ? -0.5 : 0, strafe = Math.sin(e.bob * 0.12) * 0.6, sp = e.spec.spd * (1 + ph * 0.18);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      let k = e.pickPattern(ph === 0 ? [0, 1, 1, 2, 3, 5] : ph === 1 ? [0, 1, 2, 3, 4, 4, 5] : [0, 1, 2, 2, 3, 4, 5]);
      if (d > 170 && k === 2) k = 5;
      e.startWindup(k, toP, run);
      // which kings it calls on: one, two, then all three
      e.marks = k === 1 ? [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, ph + 1) : [];
      break;
    }
    case 'windup': {
      const wu = WIND[e.pattern];
      if (e.pattern === 5) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * (e.t < wu * 0.72 ? 7 : 0));
      if (e.t < wu) break;
      e.state = e.pattern === 3 ? 'air' : 'strike';
      e.t = 0;
      e.sub = 0;
      e.struck = false;
      break;
    }
    case 'strike': {
      if (e.pattern === 0) {
        // pieces rain down where you stand and where you are going
        const n = [5, 7, 9][ph], gap = [0.34, 0.28, 0.24][ph];
        if (e.sub < n && e.t >= e.sub * gap) {
          const lead = e.sub % 2 ? 0.55 : 0, off = e.sub % 3 === 2 ? 46 : 8;
          drop(p.x + p.vx * lead + rand(-off, off), p.y + p.vy * lead + rand(-off, off), 0.9);
          e.sub++;
        }
        if (e.sub >= n && e.t > n * gap + 0.8) e.toRecover(0.6);
      } else if (e.pattern === 1) {
        // the kings answer, one after another
        if (e.sub < e.marks.length && e.t >= e.sub * 0.85) {
          const who = e.marks[e.sub];
          if (who === 0)
            for (let i = 0; i < 28; i++) {
              const a = ((i % 14) / 14) * TAU + (i > 13 ? TAU / 28 : 0), v = i > 13 ? 62 : 92;
              run.enemyShot(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, e.dmg * 0.35, 3, KING_C[0], undefined, true);
            }
          else if (who === 1)
            for (let i = -3; i <= 3; i++) {
              const a = toP + i * 0.2, b = toP + i * 0.42;
              run.enemyShot(e.x + Math.cos(b) * 40, e.y + Math.sin(b) * 40, Math.cos(a) * 185, Math.sin(a) * 185, e.dmg * 0.4, 3, KING_C[1], 'blade', true);
            }
          else for (let i = 0; i < 2; i++) run.wave(e.x, e.y, 20 - i * 34, 125, 190, e.dmg * 0.55, 0xa8e0ff);
          e.sub++;
        }
        if (e.sub >= e.marks.length && e.t > e.marks.length * 0.85 + 0.3) e.toRecover(0.7);
      } else if (e.pattern === 2) {
        // four beams turn about it; later they turn back again, and pieces fall between them
        const turns = ph ? 2 : 1, len = ph === 2 ? 2.6 : 3;
        if (e.sub < turns && e.t >= e.sub * (len + 1)) {
          run.zone({ k: SWEEP, x: e.x, y: e.y, a: toP + TAU / 8, n: 4, v: (e.sub % 2 ? -1 : 1) * [0.62, 0.72, 0.82][ph], w: 0.9, d: len, dmg: e.dmg * 0.55, c: 0xffc860 });
          e.sub++;
        }
        const total = turns * (len + 1);
        if (ph === 2 && Math.floor(e.t / 0.8) !== Math.floor((e.t - dt) / 0.8) && e.t < total - 1) drop(p.x + rand(-26, 26), p.y + rand(-26, 26), 1.0);
        if (e.t > total) e.toRecover(0.8);
      } else if (e.pattern === 3) {
        // the shocks that follow its landing
        if (e.sub <= ph && e.t >= e.sub * 0.42) {
          run.wave(e.x, e.y, e.r, 135, 180, e.dmg * 0.55, 0xffd078);
          e.sub++;
        }
        if (e.sub > ph && e.t > ph * 0.42 + 0.5) e.toRecover(0.9);
      } else if (e.pattern === 4) {
        // rows, then columns, then both ways aslant: stand between them
        const sets = ph + 1;
        if (e.sub < sets && e.t >= e.sub * 1.15) {
          const a = [0, Math.PI / 2, Math.PI / 4][e.sub], gap = 50, off = rand(-10, 10);
          for (let i = -3; i <= 3; i++) {
            const v = i * gap + off;
            run.zone({ k: LINE, x: p.x - Math.sin(a) * v, y: p.y + Math.cos(a) * v, a, n: 0, v: 9, w: 0.95, d: 0, dmg: e.dmg * 0.6, c: [KING_C[0], KING_C[2], GOLD][e.sub] });
          }
          e.sub++;
        }
        if (e.sub >= sets && e.t > sets * 1.15 + 0.2) e.toRecover(0.7);
      } else {
        // three charges in a row, each aimed anew: any of them can be turned
        const k = e.t - e.sub * RUSH;
        if (k < DASH) {
          e.x += Math.cos(e.atk) * 410 * dt;
          e.y += Math.sin(e.atk) * 410 * dt;
          if (!e.struck && d < e.r + 9) {
            e.struck = true;
            run.meleeStrike(e, e.dmg, e.x + Math.cos(e.atk) * e.r, e.y + Math.sin(e.atk) * e.r);
          }
        } else if (e.sub >= 2) e.toRecover(1.1);
        else if (k < RUSH) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * (k < RUSH - 0.2 ? 8 : 0));
        else {
          e.sub++;
          e.struck = false;
        }
      }
      break;
    }
    case 'air': {
      if (e.t < UP) {
        e.z = ease.outCubic(e.t / UP) * 130;
        e.x += (p.x - e.x) * Math.min(1, dt * 5);
        e.y += (p.y - e.y) * Math.min(1, dt * 5);
        e.tx = e.x;
        e.ty = e.y;
      } else if (e.t < UP + HANG) e.z = 130;
      else if (e.t < UP + HANG + DOWN) e.z = 130 * (1 - ease.inQuad((e.t - UP - HANG) / DOWN));
      else {
        e.z = 0;
        e.state = 'strike';
        e.t = 0;
        e.sub = 0;
        if (Math.hypot(p.x - e.x, p.y - e.y) < SLAM) run.meleeStrike(e, e.dmg, e.x, e.y);
      }
      break;
    }
    case 'recover':
      if (e.t >= e.sub) {
        e.state = 'chase';
        e.t = 0;
        e.cd = rand(...([[0.9, 1.4], [0.6, 1], [0.35, 0.7]] as [number, number][])[ph]);
      }
      break;
    default:
      break;
  }
}
